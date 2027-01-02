'use strict';

import * as path from 'path';
import * as vscode from 'vscode';
import { getWebviewHtml, getWebviewLocalResourceRoots } from '../webviews/webviewHtml';
import { IDisposable } from './shared/interfaces';
import { IErrorMessage, IPrintMessage } from './shared/message';

export function createRioLogWindowView(resourceRoot: string, disposables: IDisposable[]) {
  const webview = vscode.window.createWebviewPanel(
    'wpilib:riologlive',
    'RioLog',
    vscode.ViewColumn.Three,
    {
      enableCommandUris: true,
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots: getWebviewLocalResourceRoots([
        vscode.Uri.file(path.join(resourceRoot, 'media')),
        vscode.Uri.file(path.join(resourceRoot, 'dist')),
      ]),
    }
  );

  webview.webview.html = getWebviewHtml(webview.webview, vscode.Uri.file(resourceRoot), 'riolog', [
    'vscode-elements.css',
    'riolog.css',
  ]);
  disposables.push(webview);
  return webview;
}

export async function handleSave(saveData: (IPrintMessage | IErrorMessage)[]): Promise<boolean> {
  const uri = await vscode.window.showSaveDialog({
    defaultUri: vscode.Uri.file('riolog.json'),
    filters: { [vscode.l10n.t('JSON Files')]: ['json'] },
    saveLabel: vscode.l10n.t('Save RioLog'),
  });

  if (!uri) {
    return false;
  }

  try {
    await vscode.workspace.fs.writeFile(uri, Buffer.from(JSON.stringify(saveData, null, 2)));

    vscode.window.showInformationMessage(vscode.l10n.t('RioLog saved to {0}', uri.fsPath));
    return true;
  } catch (err) {
    vscode.window.showErrorMessage(vscode.l10n.t('Failed to save RioLog: {0}', String(err)));
    return false;
  }
}
