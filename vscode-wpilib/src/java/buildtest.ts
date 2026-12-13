'use strict';

import * as path from 'path';
import * as vscode from 'vscode';
import { ICodeBuilder, IExecuteAPI, IExternalAPI, IPreferencesAPI } from '../api';
import { logger } from '../logger';
import { gradleRun } from '../utilities';

class CodeBuilder implements ICodeBuilder {
  private preferences: IPreferencesAPI;
  private executeApi: IExecuteAPI;

  constructor(externalApi: IExternalAPI) {
    this.preferences = externalApi.getPreferencesAPI();
    this.executeApi = externalApi.getExecuteAPI();
  }

  public async getIsCurrentlyValid(workspace: vscode.WorkspaceFolder): Promise<boolean> {
    const prefs = this.preferences.getPreferences(workspace);
    const currentLanguage = prefs.getCurrentLanguage();
    return currentLanguage === 'none' || currentLanguage === 'java';
  }

  public async runBuilder(
    workspace: vscode.WorkspaceFolder,
    _: vscode.Uri | undefined,
    ...args: string[]
  ): Promise<boolean> {
    const COMMAND = 'build ' + args.join(' ');
    const prefs = this.preferences.getPreferences(workspace);
    const result = await gradleRun(
      COMMAND,
      workspace.uri.fsPath,
      workspace,
      vscode.l10n.t('Java Build'),
      this.executeApi,
      prefs
    );
    vscode.commands.executeCommand(
      'java.projectConfiguration.update',
      vscode.Uri.file(path.join(workspace.uri.fsPath, 'build.gradle'))
    );
    logger.log(result.toString());
    return true;
  }

  public getDisplayName(): string {
    return 'java';
  }

  public getDescription(): string {
    return vscode.l10n.t('Java Build');
  }
}

class CodeTester implements ICodeBuilder {
  private preferences: IPreferencesAPI;
  private executeApi: IExecuteAPI;

  constructor(externalApi: IExternalAPI) {
    this.preferences = externalApi.getPreferencesAPI();
    this.executeApi = externalApi.getExecuteAPI();
  }

  public async getIsCurrentlyValid(workspace: vscode.WorkspaceFolder): Promise<boolean> {
    const prefs = this.preferences.getPreferences(workspace);
    const currentLanguage = prefs.getCurrentLanguage();
    return currentLanguage === 'none' || currentLanguage === 'java';
  }

  public async runBuilder(
    workspace: vscode.WorkspaceFolder,
    _: vscode.Uri | undefined,
    ...args: string[]
  ): Promise<boolean> {
    const COMMAND = 'test ' + args.join(' ');
    const prefs = this.preferences.getPreferences(workspace);
    const result = await gradleRun(
      COMMAND,
      workspace.uri.fsPath,
      workspace,
      vscode.l10n.t('Java Test'),
      this.executeApi,
      prefs
    );
    vscode.commands.executeCommand(
      'java.projectConfiguration.update',
      vscode.Uri.file(path.join(workspace.uri.fsPath, 'build.gradle'))
    );
    logger.log(result.toString());
    return true;
  }

  public getDisplayName(): string {
    return 'java';
  }

  public getDescription(): string {
    return vscode.l10n.t('Java Test');
  }
}

export function registerCodeBuilderAndTester(externalApi: IExternalAPI) {
  const buildTestApi = externalApi.getBuildTestAPI();

  buildTestApi.addLanguageChoice('java');

  buildTestApi.registerCodeBuild(new CodeBuilder(externalApi));
  buildTestApi.registerCodeTest(new CodeTester(externalApi));
}
