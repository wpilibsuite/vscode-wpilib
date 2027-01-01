'use strict';

import { mkdir, readFile, writeFile } from 'fs/promises';
import * as path from 'path';
import * as vscode from 'vscode';
import { ICreatorQuickPick, IExampleTemplateAPI, IExampleTemplateCreator } from '../api';
import { localize as i18n } from '../locale';
import { IPreferencesJson } from './preferencesjson';

export class ExampleTemplateAPI implements IExampleTemplateAPI {
  private templates: ICreatorQuickPick[] = [];
  private examples: ICreatorQuickPick[] = [];

  public addTemplateProvider(provider: IExampleTemplateCreator): void {
    const lp: ICreatorQuickPick = {
      creator: provider,
      description: provider.getDescription(),
      label: provider.getDisplayName(),
      tags: provider.getTags?.() ?? [],
      projectKind: provider.getProjectKind?.() ?? 'template',
    };
    this.templates.push(lp);
  }
  public addExampleProvider(provider: IExampleTemplateCreator): void {
    const lp: ICreatorQuickPick = {
      creator: provider,
      description: provider.getDescription(),
      label: provider.getDisplayName(),
      tags: provider.getTags?.() ?? [],
      projectKind: provider.getProjectKind?.() ?? 'example',
    };
    this.examples.push(lp);
  }

  public getLanguages(template: boolean): string[] {
    const retSet: Set<string> = new Set();
    if (template) {
      for (const t of this.templates) {
        retSet.add(t.creator.getLanguage());
      }
    } else {
      for (const t of this.examples) {
        retSet.add(t.creator.getLanguage());
      }
    }
    return Array.from(retSet);
  }

  public getBases(template: boolean, language: string): ICreatorQuickPick[] {
    const ret: ICreatorQuickPick[] = [];
    if (template) {
      for (const t of this.templates) {
        if (t.creator.getLanguage() === language) {
          ret.push(t);
        }
      }
    } else {
      for (const t of this.examples) {
        if (t.creator.getLanguage() === language) {
          ret.push(t);
        }
      }
    }
    return ret;
  }

  public dispose() {
    //
  }

  public async createProject(
    template: boolean,
    language: string,
    base: string,
    toFolder: string,
    newFolder: boolean,
    projectName: string,
    teamNumber: number
  ): Promise<boolean> {
    if (template) {
      for (const t of this.templates) {
        if (t.creator.getLanguage() === language && t.label === base) {
          return this.handleGenerate(t.creator, toFolder, newFolder, projectName, teamNumber);
        }
      }
    } else {
      for (const t of this.examples) {
        if (t.creator.getLanguage() === language && t.label === base) {
          return this.handleGenerate(t.creator, toFolder, newFolder, projectName, teamNumber);
        }
      }
    }
    vscode.window.showErrorMessage(
      i18n('message', 'Please select project type, language, and base.')
    );
    return false;
  }

  private async handleGenerate(
    creator: IExampleTemplateCreator,
    toFolderOrig: string,
    newFolder: boolean,
    projectName: string,
    teamNumber: number
  ): Promise<boolean> {
    let toFolder = toFolderOrig;

    if (newFolder) {
      toFolder = path.join(toFolderOrig, projectName);
    }

    try {
      await mkdir(toFolder, { recursive: true });
    } catch {
      //
    }
    const toFolderUri = vscode.Uri.file(toFolder);

    const success = await creator.generate(toFolderUri);

    if (!success) {
      return false;
    }

    const jsonFilePath = path.join(toFolder, '.wpilib', 'wpilib_preferences.json');

    const parsed = JSON.parse(await readFile(jsonFilePath, 'utf8')) as IPreferencesJson;
    parsed.teamNumber = teamNumber;
    await writeFile(jsonFilePath, JSON.stringify(parsed, null, 4));

    return true;
  }
}
