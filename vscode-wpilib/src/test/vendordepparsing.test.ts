'use strict';

import * as assert from 'assert';
import { mkdtemp, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import * as path from 'path';
import {
  getDependencyInstallDecision,
  getRequiredDependency,
  IJsonDependency,
  IJsonRequires,
  isJsonDependency,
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

  test('Resolves required vendordeps from local copies when no URL is available', async () => {
    const required: IJsonRequires = {
      uuid: '11111111-2222-3333-4444-555555555555',
      errorMessage: 'WPILib dependency is required',
      offlineFileName: 'WPILib.json',
    };
    const localDependency: IJsonDependency = {
      name: 'WPILib Dependency',
      version: '2027.1-1.0',
      uuid: required.uuid,
      jsonUrl: '',
      fileName: 'WPILib.json',
    };

    assert.strictEqual(await getRequiredDependency(required, [localDependency]), localDependency);
    assert.strictEqual(await getRequiredDependency(required, []), undefined);
  });

  test('Classifies installed versions as duplicates or updates according to install policy', () => {
    const installed = makeDependency('2027.1-1.0');
    const sameVersion = makeDependency('2027.1-1.0');
    const update = makeDependency('2027.1-2.0');

    assert.deepStrictEqual(getDependencyInstallDecision(sameVersion, [installed], 'replace'), {
      type: 'already-installed',
    });
    assert.deepStrictEqual(getDependencyInstallDecision(update, [installed], 'reject'), {
      type: 'duplicate',
    });
    assert.deepStrictEqual(getDependencyInstallDecision(update, [installed], 'confirm'), {
      type: 'confirm-update',
      existing: installed,
    });
    assert.deepStrictEqual(getDependencyInstallDecision(update, [installed], 'replace'), {
      type: 'install',
    });
  });

  test('Rejects conflicting dependencies only when the conflicting UUID is installed', () => {
    const conflict = {
      uuid: '66666666-7777-8888-9999-000000000000',
      errorMessage: 'These libraries cannot be used together',
      offlineFileName: 'Conflicting.json',
    };
    const dependency = { ...makeDependency('2027.1-1.0'), conflictsWith: [conflict] };
    const existing = makeDependency('2027.1-1.0', dependency.uuid);
    const conflictingDependency = makeDependency('2027.1-1.0', conflict.uuid);

    assert.deepStrictEqual(
      getDependencyInstallDecision(dependency, [conflictingDependency], 'replace'),
      { type: 'conflict', conflict }
    );
    assert.deepStrictEqual(
      getDependencyInstallDecision(
        { ...makeDependency('2027.1-2.0', dependency.uuid), conflictsWith: [conflict] },
        [existing, conflictingDependency],
        'confirm'
      ),
      { type: 'confirm-update', existing, conflict }
    );
    assert.deepStrictEqual(getDependencyInstallDecision(dependency, [], 'replace'), {
      type: 'install',
    });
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

  function makeDependency(version: string, uuid = '11111111-2222-3333-4444-555555555555') {
    return {
      name: 'Test Library',
      version,
      uuid,
      jsonUrl: 'https://example.com/Test.json',
      fileName: 'Test.json',
    };
  }
});
