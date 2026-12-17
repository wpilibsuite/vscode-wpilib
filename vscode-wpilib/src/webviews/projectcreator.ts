'use strict';

import * as path from 'path';
import * as vscode from 'vscode';
import { IExampleTemplateAPI } from '../api';
import { localize as i18n } from '../locale';
import { setDesktopEnabled } from '../shared/generator';
import { promptForProjectOpen } from '../utilities';
import {
  ProjectBaseData,
  ProjectCreationData,
  ProjectCreatorRequest,
  ProjectCreatorResponse,
  ProjectType,
} from './types/projectcreator';
import { WebViewBase } from './webviewbase';

export class ProjectCreator extends WebViewBase<ProjectCreatorRequest> {
  private exampleTemplateApi: IExampleTemplateAPI;

  constructor(exampleTemplateApi: IExampleTemplateAPI, resourceRoot: string) {
    super(
      'wpilibprojectcreator',
      i18n('projectcreator', 'WPILib Project Creator'),
      resourceRoot,
      'projectcreator',
      ['projectcreator']
    );
    this.exampleTemplateApi = exampleTemplateApi;

    this.disposables.push(
      vscode.commands.registerCommand('wpilibcore.createNewProject', () => {
        this.displayWebView(vscode.ViewColumn.Active, true, {
          enableScripts: true,
          retainContextWhenHidden: true,
        });
      })
    );
  }

  protected override async onMessage(data: ProjectCreatorRequest) {
    switch (data.type) {
      case 'newproject':
        await this.handleNewProjectLoc(data.toFolder);
        break;
      case 'language':
        await this.handleLanguage(data.projectType);
        break;
      case 'base':
        await this.handleBase(data.data);
        break;
      case 'snippets':
        await this.handleSnippets(data.language, data.requestId);
        break;
      case 'createproject':
        await this.createProject(data.data);
        break;
      default:
        break;
    }
  }

  private async postMessage(data: ProjectCreatorResponse): Promise<boolean> {
    if (this.webview) {
      return this.webview.webview.postMessage(data);
    } else {
      return false;
    }
  }

  private async createProject(data: ProjectCreationData) {
    if (!path.isAbsolute(data.toFolder)) {
      vscode.window.showErrorMessage(i18n('message', 'Can only extract to absolute path'));
      return;
    }
    const successful = await this.exampleTemplateApi.createProject(
      data.projectType === ProjectType.Template,
      data.language,
      data.base,
      data.toFolder,
      data.newFolder,
      data.projectName,
      parseInt(data.teamNumber, 10)
    );

    if (!successful) {
      return;
    }

    const toFolder = data.newFolder ? path.join(data.toFolder, data.projectName) : data.toFolder;

    if (data.desktop) {
      const buildgradle = path.join(toFolder, 'build.gradle');

      await setDesktopEnabled(buildgradle, true);
    }

    await promptForProjectOpen(vscode.Uri.file(toFolder));
  }

  private async handleLanguage(projectType: ProjectType) {
    // Get languages for the selected project type
    const languages = this.exampleTemplateApi.getLanguages(projectType === ProjectType.Template);

    // Return the list of languages to the UI
    await this.postMessage({
      type: 'language',
      languages,
    });
  }

  private async handleBase(data: ProjectBaseData) {
    // Get bases for the selected language and project type
    const bases = this.exampleTemplateApi
      .getBases(data.projectType === ProjectType.Template, data.language)
      .filter(
        (item) =>
          (item.projectKind ??
            (data.projectType === ProjectType.Template ? 'template' : 'example')) !== 'snippet'
      );

    // Only send the fields the webview needs to avoid structured clone issues
    const fallbackKind = data.projectType === ProjectType.Template ? 'template' : 'example';
    const baseOptions = bases.map((base) => ({
      label: base.label,
      displayLabel: base.label,
      description: base.description ?? '',
      tags: base.tags ?? [],
      kind: base.projectKind ?? fallbackKind,
    }));
    await this.postMessage({
      type: 'base',
      baseOptions,
    });
  }

  private async handleSnippets(language: string, requestId: number) {
    if (language !== 'java' && language !== 'cpp') {
      await this.postMessage({ type: 'snippets', snippetOptions: [], requestId });
      return;
    }

    const snippets = this.exampleTemplateApi
      .getBases(false, language)
      .filter((item) => (item.projectKind ?? 'example') === 'snippet');

    await this.postMessage({
      type: 'snippets',
      snippetOptions: snippets.map((item) => ({
        label: item.label,
        displayLabel: item.label.endsWith(' (Snippet)')
          ? item.label.slice(0, -' (Snippet)'.length)
          : item.label,
        description: item.description ?? '',
        tags: item.tags ?? [],
        kind: 'snippet' as const,
      })),
      requestId,
    });
  }

  private async handleNewProjectLoc(toFolder: string) {
    const open: vscode.OpenDialogOptions = {
      canSelectFiles: false,
      canSelectFolders: true,
      canSelectMany: false,
      openLabel: i18n('ui', 'Select Folder'),
      defaultUri: toFolder.length > 0 ? vscode.Uri.file(toFolder) : undefined,
    };
    const result = await vscode.window.showOpenDialog(open);

    if (!result) {
      return;
    }

    await this.postMessage({
      type: 'newproject',
      destination: result[0].fsPath,
    });
  }
}
