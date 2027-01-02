'use strict';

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
    return currentLanguage === 'none' || currentLanguage === 'cpp';
  }

  public async runBuilder(
    workspace: vscode.WorkspaceFolder,
    _: vscode.Uri | undefined,
    ...args: string[]
  ): Promise<boolean> {
    const COMMAND = 'build generateVsCodeConfig ' + args.join(' ');
    const prefs = this.preferences.getPreferences(workspace);
    const result = await gradleRun(
      COMMAND,
      workspace.uri.fsPath,
      workspace,
      vscode.l10n.t('C++ Build'),
      this.executeApi,
      prefs
    );
    logger.log(result.toString());
    return true;
  }

  public getDisplayName(): string {
    return 'cpp';
  }

  public getDescription(): string {
    return vscode.l10n.t('C++ Build');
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
    return currentLanguage === 'none' || currentLanguage === 'cpp';
  }

  public async runBuilder(
    workspace: vscode.WorkspaceFolder,
    _: vscode.Uri | undefined,
    ...args: string[]
  ): Promise<boolean> {
    const COMMAND = 'check ' + args.join(' ');
    const prefs = this.preferences.getPreferences(workspace);
    const result = await gradleRun(
      COMMAND,
      workspace.uri.fsPath,
      workspace,
      vscode.l10n.t('C++ Test'),
      this.executeApi,
      prefs
    );

    logger.log(result.toString());
    return true;
  }

  public getDisplayName(): string {
    return 'cpp';
  }

  public getDescription(): string {
    return vscode.l10n.t('C++ Test');
  }
}

export function registerCodeBuilderAndTester(externalApi: IExternalAPI) {
  const buildTestApi = externalApi.getBuildTestAPI();

  buildTestApi.addLanguageChoice('cpp');

  buildTestApi.registerCodeBuild(new CodeBuilder(externalApi));
  buildTestApi.registerCodeTest(new CodeTester(externalApi));
}
