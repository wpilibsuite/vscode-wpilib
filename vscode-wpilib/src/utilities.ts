'use strict';
import { CopyOptions } from 'fs';
import { readFile, cp } from 'fs/promises';
import * as path from 'path';
import * as vscode from 'vscode';
import { IExecuteAPI, IPreferences } from './api';
import { setExecutePermissions, setWritableRecursive } from './shared/permissions';

// General utilities usable by multiple classes

export function getIsWindows(): boolean {
  return process.platform === 'win32';
}

export function getIsMac(): boolean {
  return process.platform === 'darwin';
}

export function getIsLinux(): boolean {
  return process.platform === 'linux';
}

export async function getClassName(): Promise<string | undefined> {
  const promptString = vscode.l10n.t('Please enter a class name');
  const className = await vscode.window.showInputBox({
    prompt: promptString,
    validateInput: (s) => {
      const match = s.match('^([a-zA-Z_]{1}[a-zA-Z0-9_]*)$');
      if (match === null || match.length === 0) {
        return vscode.l10n.t('Invalid Classname');
      }
      return undefined;
    },
  });
  return className;
}

export async function getPackageName(): Promise<string | undefined> {
  const promptString = vscode.l10n.t('Please enter a package name');
  const packageName = await vscode.window.showInputBox({
    prompt: promptString,
    validateInput: (s) => {
      const match = s.match('^([a-zA-Z_]{1}[a-zA-Z0-9_]*(\\.[a-zA-Z_]{1}[a-zA-Z0-9_]*)*)$');

      if (match === null || match.length === 0) {
        return vscode.l10n.t('Invalid Package Name');
      }

      return undefined;
    },
  });
  return packageName;
}

export let javaHome: string | undefined;
export function setJavaHome(jhome: string): void {
  javaHome = jhome;
}

export async function gradleRun(
  args: string,
  rootDir: string,
  workspace: vscode.WorkspaceFolder,
  name: string,
  executeApi: IExecuteAPI,
  preferences: IPreferences
): Promise<number> {
  let COMMAND = './gradlew ' + args + ' ' + preferences.getAdditionalGradleArguments();
  if (preferences.getOffline()) {
    COMMAND += ' --offline';
  }

  let varCommands;

  if (javaHome) {
    COMMAND += ` -Dorg.gradle.java.home="${javaHome}"`;
    varCommands = {
      ['JAVA_HOME']: javaHome,
    };
  }

  await setExecutePermissions(path.join(workspace.uri.fsPath, 'gradlew'));
  return executeApi.executeCommand(COMMAND, name, rootDir, workspace, varCommands);
}

export let extensionContext: vscode.ExtensionContext;
export function setExtensionContext(context: vscode.ExtensionContext): void {
  extensionContext = context;
}

export async function getDesktopEnabled(buildgradle: string): Promise<boolean | undefined> {
  try {
    const dataIn = await readFile(buildgradle, 'utf8');
    const dataOut = dataIn.match(/def\s+includeDesktopSupport\s*=\s*(true|false)/m);
    if (dataOut !== null) {
      return dataOut[1] === 'true';
    }
  } catch {
    // See return
  }
  return undefined;
}

export async function promptForProjectOpen(toFolder: vscode.Uri): Promise<boolean> {
  const openSelection = await vscode.window.showInformationMessage(
    vscode.l10n.t('Project successfully created. Would you like to open the folder?'),
    {
      modal: true,
    },
    { title: vscode.l10n.t('Yes (Current Window)') },
    { title: vscode.l10n.t('Yes (New Window)') },
    { title: vscode.l10n.t('No'), isCloseAffordance: true }
  );
  if (!openSelection) {
    return true;
  } else if (openSelection.title === vscode.l10n.t('Yes (Current Window)')) {
    await vscode.commands.executeCommand('vscode.openFolder', toFolder, false);
  } else if (openSelection.title === vscode.l10n.t('Yes (New Window)')) {
    await vscode.commands.executeCommand('vscode.openFolder', toFolder, true);
  }
  return true;
}

export async function cpWithWritePermsissions(
  source: string | URL,
  destination: string,
  opts?: CopyOptions
): Promise<void> {
  await cp(source, destination, opts);
  await setWritableRecursive(destination);
}
