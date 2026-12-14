/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { execFile } from 'child_process';
import { globSync } from 'fs';
import { rm } from 'fs/promises';
import { createRequire } from 'module';
import * as path from 'path';
import { promisify } from 'util';
import gulp from 'gulp';

const execFileAsync = promisify(execFile);

// Resolve the @vscode/l10n-dev CLI entry point so it can be run with the
// current Node executable, without going through a platform-specific
// npx/bin shim.
const require = createRequire(import.meta.url);
const l10nDevCli = path.join(
  path.dirname(require.resolve('@vscode/l10n-dev/package.json')),
  'dist',
  'cli.js'
);

gulp.task('l10n-extract', async () => {
  await execFileAsync(process.execPath, [l10nDevCli, 'export', '--outDir', './l10n', './src'], {
    stdio: 'inherit',
  });
});

gulp.task('clean', async () => {
  await rm('out/', { force: true, recursive: true });
  // Note: package.nls.*.json files are source files now (translations are
  // committed as JSON bundles), so they must not be deleted here.
  await Promise.all(globSync(['*.vsix']).map(async (file) => await rm(file)));
});

gulp.task('build', gulp.series('clean', 'l10n-extract'));

gulp.task('default', gulp.series('build'));
