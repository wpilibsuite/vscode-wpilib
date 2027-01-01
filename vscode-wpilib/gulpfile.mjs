/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { globSync, readFileSync, writeFileSync } from 'fs';
import { rm } from 'fs/promises';
import * as path from 'path';
import { getL10nJson } from '@vscode/l10n-dev';
import gulp from 'gulp';

function decodeStringLiteral(literal) {
  const body = literal.slice(1, -1);
  return body.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|.)/g, (match, esc) => {
    if (esc.startsWith('u{')) {
      return String.fromCodePoint(Number.parseInt(esc.slice(2, -1), 16));
    }
    if (esc.startsWith('u')) {
      return String.fromCharCode(Number.parseInt(esc.slice(1), 16));
    }
    if (esc.startsWith('x')) {
      return String.fromCharCode(Number.parseInt(esc.slice(1), 16));
    }
    switch (esc) {
      case 'n':
        return '\n';
      case 't':
        return '\t';
      case 'r':
        return '\r';
      case 'b':
        return '\b';
      case 'f':
        return '\f';
      case 'v':
        return '\v';
      case '0':
        return '\0';
      default:
        return esc;
    }
  });
}

function extractSvelteStrings() {
  const keys = [];
  const seen = new Set();
  const pattern = /l10n\.t\(\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g;
  for (const file of globSync('src/**/*.svelte').sort()) {
    const text = readFileSync(file, 'utf8');
    for (const match of text.matchAll(pattern)) {
      const key = decodeStringLiteral(match[1]);
      if (!seen.has(key)) {
        seen.add(key);
        keys.push(key);
      }
    }
  }
  return keys;
}

gulp.task('l10n-extract', async () => {
  const sourceFiles = globSync('src/**/*.{ts,tsx,js,jsx}')
    .sort()
    .map((file) => ({
      extension: path.extname(file),
      contents: readFileSync(file, 'utf8'),
    }));
  const extractedBundle = await getL10nJson(sourceFiles);
  const bundlePath = './l10n/bundle.l10n.json';
  if (Object.keys(extractedBundle).length > 0) {
    writeFileSync(bundlePath, JSON.stringify(extractedBundle, null, 2));
  }

  const bundle = JSON.parse(readFileSync(bundlePath, 'utf8'));
  let added = 0;
  for (const key of extractSvelteStrings()) {
    if (!(key in bundle)) {
      bundle[key] = key;
      added++;
    }
  }
  if (added > 0) {
    writeFileSync(bundlePath, JSON.stringify(bundle, null, 2) + '\n');
  }
  console.log(`Merged ${added} additional string(s) from .svelte files`);
});

gulp.task('clean', async () => {
  await rm('out/', { force: true, recursive: true });
  await rm('resources/dist/', { force: true, recursive: true });
  // package.nls.*.json are committed sources, not generated files.
  await Promise.all(globSync(['*.vsix']).map(async (file) => await rm(file)));
});

gulp.task('build', gulp.series('clean', 'l10n-extract'));

gulp.task('default', gulp.series('build'));
