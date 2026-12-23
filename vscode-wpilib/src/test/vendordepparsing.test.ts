'use strict';

import * as assert from 'assert';
import {
  access,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  symlink,
  unlink,
  writeFile,
} from 'fs/promises';
import { createRequire } from 'module';
import { tmpdir } from 'os';
import * as path from 'path';
import {
  getDependencies,
  IJsonDependency,
  installDependency,
  isJsonDependency,
  isValidVendordepFileName,
  parseVendordepJson,
} from '../shared/vendorlibrariesbase';
import { isNewerProjectVersion } from '../versions';

suite('Vendordep Parsing Tests', () => {
  let tempDir: string;

  setup(async () => {
    tempDir = await mkdtemp(path.join(tmpdir(), 'wpilib-vendordep-'));
  });

  teardown(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  async function writeVendordep(contents: string): Promise<string> {
    const file = path.join(tempDir, 'vendordep.json');
    await writeFile(file, contents);
    return file;
  }

  test('Parses a valid vendordep with a project version', async () => {
    const file = await writeVendordep(
      JSON.stringify({
        fileName: 'Test.json',
        jsonUrl: 'https://example.com/Test.json',
        name: 'Test Library',
        uuid: '11111111-2222-3333-4444-555555555555',
        version: '2027.1-1.0',
      })
    );

    const dep = await parseVendordepJson(file);
    assert.ok(dep);
    assert.strictEqual(isJsonDependency(dep), true);
    assert.strictEqual(dep.name, 'Test Library');
    assert.strictEqual(dep.version, '2027.1-1.0');
  });

  test('Returns undefined for malformed JSON', async () => {
    const file = await writeVendordep('{ not json');
    assert.strictEqual(await parseVendordepJson(file), undefined);
  });

  test('Returns undefined when required fields are missing', async () => {
    const file = await writeVendordep(JSON.stringify({ name: 'Incomplete Library' }));
    assert.strictEqual(await parseVendordepJson(file), undefined);
  });

  test('Compares parsed vendordep versions by the first three fields only', async () => {
    const oldFile = await writeVendordep(
      JSON.stringify({
        fileName: 'Old.json',
        jsonUrl: 'https://example.com/Old.json',
        name: 'Old Library',
        uuid: '11111111-2222-3333-4444-555555555555',
        version: '2027.1-1.0',
      })
    );
    const oldDep = await parseVendordepJson(oldFile);
    assert.ok(oldDep);

    // A WPILibNonBreaking-only update is not newer.
    assert.strictEqual(isNewerProjectVersion('2027.1-1.1', oldDep.version), false);

    const newFile = await writeVendordep(
      JSON.stringify({
        fileName: 'New.json',
        jsonUrl: 'https://example.com/New.json',
        name: 'New Library',
        uuid: '66666666-7777-8888-9999-000000000000',
        version: '2027.1-2.0',
      })
    );
    const newDep = await parseVendordepJson(newFile);
    assert.ok(newDep);

    assert.strictEqual(isNewerProjectVersion(newDep.version, oldDep.version), true);
    assert.strictEqual(isNewerProjectVersion(oldDep.version, newDep.version), false);
  });

  const validDep = {
    fileName: 'Test.json',
    jsonUrl: 'https://example.com/Test.json',
    name: 'Test Library',
    uuid: '11111111-2222-3333-4444-555555555555',
    version: '2027.1-1.0',
  };

  test('Rejects non-objects, wrong types, and missing required fields', () => {
    const invalid: unknown[] = [
      null,
      undefined,
      'Test.json',
      42,
      [],
      { ...validDep, name: 123 },
      { ...validDep, name: null },
      { ...validDep, version: '' },
      { ...validDep, uuid: undefined },
      { ...validDep, jsonUrl: 42 },
      { ...validDep, fileName: 42 },
      { ...validDep, fileName: undefined },
      { ...validDep, mavenUrls: 'https://example.com' },
      { ...validDep, mavenUrls: [42] },
      { ...validDep, conflictsWith: [{ uuid: '11111111-2222-3333-4444-555555555555' }] },
      {
        ...validDep,
        requires: [{ uuid: '11111111-2222-3333-4444-555555555555', errorMessage: 'required' }],
      },
      {
        ...validDep,
        requires: [{ uuid: 42, errorMessage: 'required', offlineFileName: 'X.json' }],
      },
    ];
    for (const dep of invalid) {
      assert.strictEqual(isJsonDependency(dep), false, `should reject: ${JSON.stringify(dep)}`);
    }
  });

  test('Accepts empty jsonUrl, extra Gradle fields, and offline-only requirements', () => {
    // Bundled deps (resources/vendordeps/*.json) use jsonUrl: '' and carry
    // extra Gradle-specific fields that must be preserved.
    assert.strictEqual(isJsonDependency({ ...validDep, jsonUrl: '' }), true);
    assert.strictEqual(
      isJsonDependency({ ...validDep, javaDependencies: [{ groupId: 'org.example' }] }),
      true
    );
    // Real vendor-json-repo descriptors include requirements without onlineUrl.
    assert.strictEqual(
      isJsonDependency({
        ...validDep,
        requires: [
          {
            uuid: '111e20f7-815e-48f8-9dd6-e675ce75b266',
            errorMessage: 'Commands V2 is required!',
            offlineFileName: 'CommandsV2.json',
          },
        ],
      }),
      true
    );
    assert.strictEqual(
      isJsonDependency({
        ...validDep,
        conflictsWith: [
          {
            uuid: '66666666-7777-8888-9999-000000000000',
            errorMessage: 'conflicts',
            offlineFileName: 'Other.json',
          },
        ],
      }),
      true
    );
  });

  test('Safe fileName validation accepts ordinary names and rejects traversal', () => {
    for (const ok of ['CommandsV2.json', 'Phoenix 6.json', 'my-lib_v2.JSON', 'a..b.json']) {
      assert.strictEqual(isValidVendordepFileName(ok), true, `should accept: ${ok}`);
    }
    const unsafe = [
      '../gradlew',
      '..\\gradlew.bat',
      '../../evil.json',
      'sub/evil.json',
      'sub\\evil.json',
      '/abs/evil.json',
      'C:\\evil.json',
      '\\\\unc\\share\\evil.json',
      'evil%5c..%5cgradlew.json',
      '',
      '.',
      '..',
      'noext',
      'file.txt',
      'CON.json',
      'aux.JSON',
      'NUL.json',
      'lpt1.json',
      'trailingdot..json',
      'space .json',
      ' leading.json',
    ];
    for (const bad of unsafe) {
      assert.strictEqual(isValidVendordepFileName(bad), false, `should reject: ${bad}`);
    }
  });
});

suite('Vendordep Install Tests', () => {
  const sentinelGradlew = 'SENTINEL_GRADLEW_ORIGINAL\n';
  const sentinelBat = '@echo off\r\necho SENTINEL_GRADLEW_BAT_ORIGINAL\r\n';
  let ws: string;
  let vendorDir: string;

  async function exists(p: string): Promise<boolean> {
    try {
      await access(p);
      return true;
    } catch {
      return false;
    }
  }

  async function assertSentinelsIntact(): Promise<void> {
    assert.strictEqual(await readFile(path.join(ws, 'gradlew'), 'utf8'), sentinelGradlew);
    assert.strictEqual(await readFile(path.join(ws, 'gradlew.bat'), 'utf8'), sentinelBat);
  }

  function makeDep(fileName: string, overrides: Partial<IJsonDependency> = {}): IJsonDependency {
    return {
      fileName,
      name: 'Test Library',
      version: '1.0.0',
      uuid: '11111111-2222-3333-4444-555555555555',
      jsonUrl: 'https://example.com/Test.json',
      ...overrides,
    };
  }

  setup(async () => {
    ws = await mkdtemp(path.join(tmpdir(), 'wpilib-vendordep-install-'));
    vendorDir = path.join(ws, 'vendordeps');
    await mkdir(vendorDir, { recursive: true });
    await writeFile(path.join(ws, 'gradlew'), sentinelGradlew);
    await writeFile(path.join(ws, 'gradlew.bat'), sentinelBat);
  });

  teardown(async () => {
    await rm(ws, { recursive: true, force: true });
  });

  test('Traversal fileName cannot overwrite gradlew in an existing vendordeps dir', async () => {
    assert.strictEqual(await installDependency(makeDep('../gradlew'), vendorDir, true), false);
    await assertSentinelsIntact();
    assert.deepStrictEqual(await readdir(vendorDir), []);
  });

  test('Traversal fileName cannot overwrite gradlew on first install', async () => {
    await rm(vendorDir, { recursive: true, force: true });
    assert.strictEqual(await installDependency(makeDep('../gradlew'), vendorDir, true), false);
    await assertSentinelsIntact();
    // Validation happens before any filesystem mutation.
    assert.strictEqual(await exists(vendorDir), false);
  });

  test('All unsafe fileName forms are rejected without writing', async () => {
    const unsafe = [
      '../gradlew',
      '..\\gradlew.bat',
      '../../evil.json',
      'sub/evil.json',
      'sub\\evil.json',
      '/abs/evil.json',
      'C:\\evil.json',
      '\\\\unc\\share\\evil.json',
      'evil%2f..%2fgradlew.json',
      'file.txt',
      'CON.json',
    ];
    for (const bad of unsafe) {
      assert.strictEqual(
        await installDependency(makeDep(bad), vendorDir, true),
        false,
        `should reject: ${bad}`
      );
    }
    await assertSentinelsIntact();
    assert.deepStrictEqual(await readdir(vendorDir), []);
  });

  test('Legitimate install succeeds in existing and new vendordeps dirs', async () => {
    assert.strictEqual(await installDependency(makeDep('Smoke.json'), vendorDir, true), true);
    const written = JSON.parse(await readFile(path.join(vendorDir, 'Smoke.json'), 'utf8'));
    assert.strictEqual(written.uuid, '11111111-2222-3333-4444-555555555555');

    await rm(vendorDir, { recursive: true, force: true });
    assert.strictEqual(await installDependency(makeDep('Smoke.json'), vendorDir, true), true);
    assert.strictEqual(await exists(path.join(vendorDir, 'Smoke.json')), true);
  });

  test('Override semantics are preserved', async () => {
    assert.strictEqual(await installDependency(makeDep('Smoke.json'), vendorDir, true), true);

    const noOverride = makeDep('Smoke.json', { version: '2.0.0' });
    assert.strictEqual(await installDependency(noOverride, vendorDir, false), false);
    let written = JSON.parse(await readFile(path.join(vendorDir, 'Smoke.json'), 'utf8'));
    assert.strictEqual(written.version, '1.0.0');

    assert.strictEqual(await installDependency(noOverride, vendorDir, true), true);
    written = JSON.parse(await readFile(path.join(vendorDir, 'Smoke.json'), 'utf8'));
    assert.strictEqual(written.version, '2.0.0');
    assert.deepStrictEqual(await readdir(vendorDir), ['Smoke.json']);
  });

  test('Directory destination is rejected', async () => {
    await mkdir(path.join(vendorDir, 'DirDest.json'));
    assert.strictEqual(await installDependency(makeDep('DirDest.json'), vendorDir, true), false);
    assert.strictEqual((await stat(path.join(vendorDir, 'DirDest.json'))).isDirectory(), true);
  });

  test('Symlink destination is rejected and its target untouched', async () => {
    const target = path.join(ws, 'target.txt');
    await writeFile(target, 'TARGET_ORIGINAL\n');
    try {
      await symlink(target, path.join(vendorDir, 'Link.json'), 'file');
    } catch {
      // Symlink creation may require privilege (e.g. Windows Developer Mode off).
      return;
    }
    assert.strictEqual(await installDependency(makeDep('Link.json'), vendorDir, true), false);
    assert.strictEqual(await readFile(target, 'utf8'), 'TARGET_ORIGINAL\n');
  });

  test('Long fileName installs via a bounded staging name', async () => {
    const longName = `${'a'.repeat(240)}.json`;
    assert.strictEqual(await installDependency(makeDep(longName), vendorDir, true), true);
    assert.deepStrictEqual(await readdir(vendorDir), [longName]);
  });

  test('Failed update leaves the previously installed descriptor intact', async () => {
    assert.strictEqual(await installDependency(makeDep('Smoke.json'), vendorDir, true), true);
    // The update targets a name whose destination is a directory, so the
    // write fails after the previous descriptor was found.
    await mkdir(path.join(vendorDir, 'DirDest.json'));
    assert.strictEqual(
      await installDependency(makeDep('DirDest.json', { version: '2.0.0' }), vendorDir, true),
      false
    );
    const written = JSON.parse(await readFile(path.join(vendorDir, 'Smoke.json'), 'utf8'));
    assert.strictEqual(written.version, '1.0.0');
  });

  test('Override with a different fileName removes the previous file after success', async () => {
    assert.strictEqual(await installDependency(makeDep('Old.json'), vendorDir, true), true);
    assert.strictEqual(
      await installDependency(makeDep('New.json', { version: '2.0.0' }), vendorDir, true),
      true
    );
    assert.deepStrictEqual(await readdir(vendorDir), ['New.json']);
  });

  test('Staging files are ignored during discovery and duplicate checks', async () => {
    const stagingPath = path.join(vendorDir, '.vendordep-1234-deadbeef.tmp');
    await writeFile(stagingPath, JSON.stringify(makeDep('Staged.json'), null, 4));

    assert.deepStrictEqual(await getDependencies(vendorDir), []);
    // Not treated as an already-installed duplicate, even with override off.
    assert.strictEqual(await installDependency(makeDep('Real.json'), vendorDir, false), true);

    const deps = await getDependencies(vendorDir);
    assert.strictEqual(deps.length, 1);
    assert.strictEqual(deps[0].fileName, 'Real.json');
  });

  test('Case-only rename update keeps the new descriptor', async () => {
    assert.strictEqual(await installDependency(makeDep('Example.json'), vendorDir, true), true);
    assert.strictEqual(
      await installDependency(makeDep('example.json', { version: '2.0.0' }), vendorDir, true),
      true
    );
    // On case-insensitive filesystems both spellings refer to the same file
    // and the stored casing may be either; on case-sensitive filesystems
    // the old file is removed. Either way exactly one descriptor remains.
    assert.strictEqual((await readdir(vendorDir)).length, 1);
    const deps = await getDependencies(vendorDir);
    assert.strictEqual(deps.length, 1);
    assert.strictEqual(deps[0].version, '2.0.0');
  });

  test('Update rolls back new descriptor when removing the old file fails', async () => {
    assert.strictEqual(await installDependency(makeDep('Old.json'), vendorDir, true), true);
    const oldPath = path.join(vendorDir, 'Old.json');

    // Force unlink of the previous file to fail with EBUSY, as the reviewer
    // simulated, by patching the shared fs/promises module object.
    const fsPromisesModule = createRequire(__filename)('fs/promises') as {
      unlink: typeof unlink;
    };
    const originalUnlink = fsPromisesModule.unlink;
    const failingUnlink = (async (target: string | URL) => {
      if (path.resolve(String(target)) === path.resolve(oldPath)) {
        const err = new Error('EBUSY: resource busy or locked') as NodeJS.ErrnoException;
        err.code = 'EBUSY';
        throw err;
      }
      return originalUnlink(target);
    }) as typeof unlink;
    fsPromisesModule.unlink = failingUnlink;
    assert.strictEqual(fsPromisesModule.unlink, failingUnlink);

    let result: boolean;
    try {
      result = await installDependency(makeDep('New.json', { version: '2.0.0' }), vendorDir, true);
    } finally {
      fsPromisesModule.unlink = originalUnlink;
    }

    assert.strictEqual(result, false);
    assert.deepStrictEqual(await readdir(vendorDir), ['Old.json']);
    const deps = await getDependencies(vendorDir);
    assert.strictEqual(deps.length, 1);
    assert.strictEqual(deps[0].version, '1.0.0');
  });

  test('Failed rollback is reported as failure when both removals fail', async () => {
    assert.strictEqual(await installDependency(makeDep('Old.json'), vendorDir, true), true);
    const oldPath = path.join(vendorDir, 'Old.json');
    const newPath = path.join(vendorDir, 'New.json');

    const fsPromisesModule = createRequire(__filename)('fs/promises') as {
      unlink: typeof unlink;
    };
    const originalUnlink = fsPromisesModule.unlink;
    const failingUnlink = (async (target: string | URL) => {
      const resolved = path.resolve(String(target));
      if (resolved === path.resolve(oldPath) || resolved === path.resolve(newPath)) {
        const err = new Error('EBUSY: resource busy or locked') as NodeJS.ErrnoException;
        err.code = 'EBUSY';
        throw err;
      }
      return originalUnlink(target);
    }) as typeof unlink;
    fsPromisesModule.unlink = failingUnlink;
    assert.strictEqual(fsPromisesModule.unlink, failingUnlink);

    let result: boolean;
    try {
      result = await installDependency(makeDep('New.json', { version: '2.0.0' }), vendorDir, true);
    } finally {
      fsPromisesModule.unlink = originalUnlink;
    }

    // The update reports failure (and logs the rollback problem); both
    // descriptors remain for the user to sort out manually.
    assert.strictEqual(result, false);
    assert.deepStrictEqual((await readdir(vendorDir)).sort(), ['New.json', 'Old.json']);
    assert.strictEqual((await getDependencies(vendorDir)).length, 2);
  });
});
