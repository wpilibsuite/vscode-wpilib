'use strict';

import * as assert from 'assert';
import { DependencyViewProvider } from '../dependencyView';
import * as vendorLibrariesBase from '../shared/vendorlibrariesbase';

suite('Dependency View Tests', () => {
  const local = {
    fileName: 'Test.json',
    jsonUrl: 'https://example.com/Test-latest.json',
    name: 'Test Library',
    uuid: '11111111-2222-3333-4444-555555555555',
    version: '1.0.0',
  };
  const base = vendorLibrariesBase as { getHomeDirDeps: unknown };
  const getHomeDirDeps = base.getHomeDirDeps;

  teardown(() => {
    base.getHomeDirDeps = getHomeDirDeps;
  });

  test('Installs the local copy instead of the json at its jsonUrl', async () => {
    base.getHomeDirDeps = async () => [local];
    const provider = Object.create(DependencyViewProvider.prototype);
    provider.wp = {};
    provider.externalApi = {
      getPreferencesAPI: () => ({ getPreferences: () => ({ getProjectVersion: () => '2027' }) }),
    };
    provider.loadFileFromUrl = async () => [];
    provider.vendorLibraries = {
      getJsonDepURL: async () => ({ ...local, version: '2.0.0' }),
    };

    const [available] = await provider.getAvailableDependencies();
    const dep = await provider.listToDependency(available);

    assert.strictEqual(dep.version, '1.0.0');
  });
});
