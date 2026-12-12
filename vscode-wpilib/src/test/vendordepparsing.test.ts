'use strict';

import * as assert from 'assert';
import { mkdtemp, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import * as path from 'path';
import { isJsonDependency, parseVendordepJson } from '../shared/vendorlibrariesbase';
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
});
