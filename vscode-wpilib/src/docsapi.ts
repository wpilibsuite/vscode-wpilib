'use strict';

import extract from 'extract-zip';
import { mkdir, unlink } from 'fs/promises';
import * as path from 'path';
import * as vscode from 'vscode';
import { downloadFileToStream } from './fetchhelpers';
import {
  constructDownloadUrl,
  getMavenMetadata,
  getMavenMetadataContents,
  getMavenVersions,
  getNewestMavenVersion,
} from './mavenapi';

export async function downloadDocs(
  repoRoot: string,
  ext: string,
  rootFolder: string,
  innerFolder: string
): Promise<string | undefined> {
  let disposable: vscode.Disposable | undefined;
  try {
    const answer = await vscode.window.showInformationMessage(
      vscode.l10n.t('Documentation not installed locally. Would you like to download it?'),
      { modal: true },
      { title: vscode.l10n.t('Yes') },
      { title: vscode.l10n.t('No'), isCloseAffordance: true }
    );

    if (answer?.title === vscode.l10n.t('Yes')) {
      disposable = vscode.window.setStatusBarMessage(vscode.l10n.t('Downloading Maven MetaData'));
      const metaDataFile = await getMavenMetadataContents(repoRoot);
      const metaData = await getMavenMetadata(metaDataFile);
      const versions = getMavenVersions(metaData);
      const newestVersion = getNewestMavenVersion(versions);
      if (!newestVersion) {
        throw new Error('No version found');
      }

      const downloadUrl = constructDownloadUrl(metaData, repoRoot, newestVersion, ext);
      const tmpFolder = path.join(rootFolder, 'tmp');
      await mkdir(tmpFolder, { recursive: true });
      const outputFile = path.join(tmpFolder, 'download' + ext);

      try {
        await unlink(outputFile);
      } catch {
        // Ignore
      }

      disposable.dispose();
      disposable = vscode.window.setStatusBarMessage(vscode.l10n.t('Downloading API Docs'));

      await downloadFileToStream(downloadUrl, outputFile);

      const outputDir = path.join(rootFolder, innerFolder);
      await mkdir(outputDir, { recursive: true });

      disposable.dispose();
      disposable = vscode.window.setStatusBarMessage(vscode.l10n.t('Extracting API Docs'));

      await extract(outputFile, {
        dir: outputDir,
      });
      return outputDir;
    }
    return undefined;
  } catch (err) {
    disposable?.dispose();
    vscode.window.setStatusBarMessage(vscode.l10n.t('Error Downloading Docs'), 5000);
    throw err;
  } finally {
    disposable?.dispose();
  }
}
