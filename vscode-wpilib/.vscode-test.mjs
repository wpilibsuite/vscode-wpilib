import { defineConfig } from '@vscode/test-cli';

export default defineConfig({
  files: 'out/test/**/*.js',
  version: '1.151.1',
  mocha: {
    timeout: 10000,
  },
});
