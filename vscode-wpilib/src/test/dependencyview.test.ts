'use strict';

import * as assert from 'assert';
import { DependencyViewProvider } from '../dependencyView';

suite('Dependency View Tests', () => {
  const local = {
    fileName: 'Test.json',
    jsonUrl: 'https://example.com/Test-latest.json',
    name: 'Test Library',
    uuid: '11111111-2222-3333-4444-555555555555',
    version: '1.0.0',
  };

  test('Installs the local copy instead of the json at its jsonUrl', async () => {
    const provider = Object.create(DependencyViewProvider.prototype);
    provider.wp = {};
    provider.homeDeps = [local];
    provider.vendorLibraries = {
      getJsonDepURL: async () => ({ ...local, version: '2.0.0' }),
    };

    const dep = await provider.listToDependency({ ...local, path: local.jsonUrl });

    assert.strictEqual(dep.version, '1.0.0');
  });
});
