'use strict';

import * as assert from 'assert';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'fs/promises';
import { before } from 'mocha';
import { tmpdir } from 'os';
import * as path from 'path';
import { applyReplacements } from '../shared/fileUtils';
import { ImportUpdate } from '../shared/importupdater';
import {
  configs,
  generateCorpus,
  getCorpusPath,
  getExtensionPath,
  IReplaceGroup,
  IToUpdate,
  loadGroups,
  makeFromContext,
  makeToContext,
} from './replacementCorpus';

function applyGroups(content: string, groupsToApply: IToUpdate[]): string {
  let updated = content;
  for (const group of groupsToApply) {
    updated = applyReplacements(
      updated,
      group.replacements.map((entry) => [new RegExp(entry.from, group.flags), entry.to]),
      group.skipStrings
    );
  }
  return updated;
}

function applyEntry(content: string, entry: IReplaceGroup, flags: string): string {
  const pattern = new RegExp(entry.from, flags);
  return content.replace(pattern, entry.to);
}

suite('Replacement idempotence', () => {
  test('literal parentheses are preserved in from-samples', () => {
    const cases: Array<[IReplaceGroup, string]> = [
      [
        { from: 'DriverStation.getAlliance\\(\\)', to: 'MatchState.getAlliance()' },
        'DriverStation.getAlliance()',
      ],
      [{ from: 'MathUtil.clamp\\(', to: 'Math.clamp(' }, 'MathUtil.clamp('],
      [{ from: '([ \\b{<!\\(])Pose2d(\\b)', to: '$1wpi::math::Pose2d$2' }, '(Pose2d'],
    ];

    for (const [entry, expected] of cases) {
      const context = makeFromContext(entry);
      assert.ok(context, `${entry.from} should generate a from-sample`);
      assert.ok(
        context.includes(expected),
        `${entry.from} should generate a sample containing ${expected}`
      );
    }
  });

  for (const config of configs) {
    suite(config.label, () => {
      let groups: IToUpdate[];

      before(async () => {
        groups = await loadGroups(config.replacementsFile);
        await mkdir(path.dirname(getCorpusPath(config)), { recursive: true });
        await writeFile(getCorpusPath(config), generateCorpus(groups, config.label), 'utf8');
      });

      test(`running importer ${config.label} replacements twice does not change files on second run`, async function () {
        this.timeout(60000);
        const corpus = await readFile(getCorpusPath(config), 'utf8');
        const tmp = await mkdtemp(path.join(tmpdir(), 'wpilib-replacement-idempotence-'));
        try {
          const srcDir = path.join(tmp, 'src');
          await mkdir(srcDir, { recursive: true });

          const filePath = path.join(srcDir, config.corpusFileName);
          await writeFile(filePath, corpus, 'utf8');

          const replacementsPath = path.join(
            getExtensionPath(),
            'resources',
            config.replacementsFile
          );

          assert.ok(
            await ImportUpdate(srcDir, replacementsPath),
            'First ImportUpdate should succeed'
          );
          const afterFirst = await readFile(filePath, 'utf8');
          assert.ok(
            await ImportUpdate(srcDir, replacementsPath),
            'Second ImportUpdate should succeed'
          );
          const afterSecond = await readFile(filePath, 'utf8');

          assert.strictEqual(
            afterSecond,
            afterFirst,
            `${config.label} replacements must be idempotent when ImportUpdate is run twice`
          );
        } finally {
          await rm(tmp, { recursive: true, force: true });
        }
      });

      test(`each ${config.label} replacement statement is idempotent`, () => {
        const failures: string[] = [];
        let checked = 0;

        for (let gi = 0; gi < groups.length; gi++) {
          const group = groups[gi];
          for (let ri = 0; ri < group.replacements.length; ri++) {
            const entry = group.replacements[ri];
            const label = `group ${gi} replacement ${ri} (${entry.from} -> ${JSON.stringify(entry.to)})`;

            try {
              // Case 1: already-converted/target context must remain stable under this statement.
              const toCtx = makeToContext(entry);
              const onceTo = applyEntry(toCtx, entry, group.flags);
              const twiceTo = applyEntry(onceTo, entry, group.flags);
              if (onceTo !== twiceTo) {
                failures.push(
                  `${label}: not idempotent on target-context\n--- once ---\n${onceTo}\n--- twice ---\n${twiceTo}`
                );
              }
              checked++;

              // Case 2: if we can synthesize a from-sample, applying this statement twice must be stable.
              const fromCtx = makeFromContext(entry);
              if (fromCtx) {
                const onceFrom = applyEntry(fromCtx, entry, group.flags);
                const twiceFrom = applyEntry(onceFrom, entry, group.flags);
                if (onceFrom !== twiceFrom) {
                  failures.push(
                    `${label}: not idempotent on from-sample\nFROM:\n${fromCtx}\n--- once ---\n${onceFrom}\n--- twice ---\n${twiceFrom}`
                  );
                }
                checked++;
              }
            } catch (e) {
              failures.push(`${label}: error evaluating statement: ${(e as Error).message}`);
            }
          }
        }

        assert.ok(checked > 0, 'Should check at least one replacement case');
        assert.deepStrictEqual(
          failures,
          [],
          `Found non-idempotent ${config.label} replacement statements:\n${failures.join('\n\n')}`
        );
      });

      test(`applying all ${config.label} replacements twice is idempotent in-memory`, () => {
        const corpus = generateCorpus(groups, config.label);
        const once = applyGroups(corpus, groups);
        const twice = applyGroups(once, groups);
        assert.strictEqual(
          twice,
          once,
          `Applying all ${config.label} replacement groups twice must be stable`
        );
      });
    });
  }
});

suite('Replacement results', () => {
  // Each case is 2026 code and what every rule together should turn it into.
  const cases: Record<string, Array<[name: string, from: string, to: string]>> = {
    Java: [
      [
        'text in strings',
        'log("Drive/ChassisSpeeds", new ChassisSpeeds()); log("SwerveModuleState");',
        'log("Drive/ChassisSpeeds", new ChassisVelocities()); log("SwerveModuleState");',
      ],
      [
        'strings with quotes, text blocks and quotes outside strings',
        'log("a \\" Timer.getFPGATimestamp()", \'"\', new ChassisSpeeds()); // don\'t "\nf("""\nChassisSpeeds "x"\n""", new ChassisSpeeds());',
        'log("a \\" Timer.getFPGATimestamp()", \'"\', new ChassisVelocities()); // don\'t "\nf("""\nChassisSpeeds "x"\n""", new ChassisVelocities());',
      ],
    ],
    'C++': [
      [
        'text in strings',
        'Log("Pigeon Rotation2d", frc::Rotation2d{}); // Rotation2d',
        'Log("Pigeon Rotation2d", wpi::math::Rotation2d{}); // wpi::math::Rotation2d',
      ],
      [
        'raw strings, and includes are still updated',
        '#include "frc/Timer.h"\nLog(R"(frc::Timer "Pose2d")", 1\'000, frc::Timer{});',
        '#include "wpi/system/Timer.hpp"\nLog(R"(frc::Timer "Pose2d")", 1\'000, wpi::Timer{});',
      ],
    ],
  };

  for (const config of configs) {
    suite(config.label, () => {
      let groups: IToUpdate[];

      before(async () => {
        groups = await loadGroups(config.replacementsFile);
      });

      for (const [name, from, to] of cases[config.label]) {
        test(name, () => {
          assert.strictEqual(applyGroups(from, groups), to);
          assert.strictEqual(applyGroups(to, groups), to, 'a second run must not change anything');
        });
      }
    });
  }
});
