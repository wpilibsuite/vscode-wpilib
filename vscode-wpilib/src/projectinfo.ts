'use strict';

import { readFile } from 'fs/promises';
import * as json from 'jsonc-parser';
import * as path from 'path';
import * as vscode from 'vscode';
import { IExternalAPI } from './api';
import { findJdkPath, getJavaVersion } from './jdkdetector';
import { logger } from './logger';
import { extensionContext } from './utilities';
import { VendorLibraries } from './vendorlibraries';
import { getGradleRIOVersion } from './wpilibupdates';

export interface IVendorLibraryPair {
  name: string;
  version: string;
}

export interface IVscodeExtension {
  id: string;
  version: string;
}

export interface IProjectInfo {
  wpilibGradleRioVersion: string;
  wpilibProjectVersion: string;
  wpilibExtensionVersion: string;
  vendorLibraries: IVendorLibraryPair[];
  vscodeExtensions: IVscodeExtension[];
  mavenRepositories: Set<string>;
  wpilibLanguage: string;
}

const wpilibExtensionIds = {
  cpp: 'ms-vscode.cpptools',
  java: 'redhat.java',
  javaDebug: 'vscjava.vscode-java-debug',
  javaDependencies: 'vscjava.vscode-java-dependency',
  wpilib: 'wpilibsuite.vscode-wpilib',
};

const excludedExtensionIds: ReadonlySet<string> = new Set(Object.values(wpilibExtensionIds));
const builtInRepositories = new Set([
  'https://plugins.gradle.org/',
  'https://frcmaven.wpi.edu/artifactory',
]);

function extensionVersion(id: string): string {
  const extension = vscode.extensions.getExtension(id);
  if (!extension) {
    return vscode.l10n.t('Not Installed');
  }
  return extension.packageJSON.version;
}

export class ProjectInfoGatherer {
  private vendorLibraries: VendorLibraries;
  private externalApi: IExternalAPI;
  private disposables: vscode.Disposable[] = [];
  private statusBar: vscode.StatusBarItem;

  public constructor(vendorLibraries: VendorLibraries, externalApi: IExternalAPI) {
    this.vendorLibraries = vendorLibraries;
    this.externalApi = externalApi;

    this.statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 0);
    this.statusBar.text = vscode.l10n.t('WPILib');
    this.statusBar.tooltip = vscode.l10n.t('Open WPILib Project Information');
    this.statusBar.command = 'wpilibcore.getProjectInformation';
    this.disposables.push(this.statusBar);

    const workspaces = vscode.workspace.workspaceFolders;
    if (workspaces) {
      for (const wp of workspaces) {
        const prefs = this.externalApi.getPreferencesAPI().getPreferences(wp);
        if (prefs.getIsWPILibProject()) {
          this.statusBar.show();
          break;
        }
      }
    }

    this.disposables.push(
      vscode.commands.registerCommand('wpilibcore.getProjectInformation', async () => {
        await this.displayProjectInfo();
      })
    );
  }

  public dispose() {
    for (const d of this.disposables) {
      d.dispose();
    }
  }

  public async displayProjectInfo(): Promise<void> {
    const wp = await this.externalApi.getPreferencesAPI().getFirstOrSelectedWorkspace();
    if (!wp) {
      logger.warn('no workspace');
      return;
    }
    const projectInfo = await this.getProjectInfo(wp);
    const jdkLoc = await findJdkPath(this.externalApi);
    const jdkVer = !jdkLoc ? vscode.l10n.t('unknown') : (await getJavaVersion(jdkLoc)).full;
    const debugExt = extensionVersion(wpilibExtensionIds.javaDebug);
    const depViewer = extensionVersion(wpilibExtensionIds.javaDependencies);
    const javaExt = extensionVersion(wpilibExtensionIds.java);
    const cppExt = extensionVersion(wpilibExtensionIds.cpp);
    let vendorLibs = '\n';
    let extensionList = '\n';
    for (const lib of projectInfo.vendorLibraries) {
      vendorLibs += `    ${lib.name} (${lib.version})\n`;
    }
    for (const extension of projectInfo.vscodeExtensions) {
      if (excludedExtensionIds.has(extension.id) || extension.id.startsWith('vscode.')) {
        continue;
      }
      extensionList += `    ${extension.id} (${extension.version})\n`;
    }

    const infoString = vscode.l10n.t(
      'WPILib Information:\nProject Version: {0}\nGradleRIO Version: {1}\nVS Code Version: {2}\nWPILib Extension Version: {3}\nLanguage: {4}\nC++ Extension Version: {5}\nJava Extension Version: {6}\nJava Debug Extension Version: {7}\nJava Dependencies Extension Version: {8}\nJava Version: {9}\nJava Location: {10}\nVendor Libraries: {11}\nVS Code Extensions: {12}\n',
      projectInfo.wpilibProjectVersion,
      projectInfo.wpilibGradleRioVersion,
      vscode.version,
      projectInfo.wpilibExtensionVersion,
      projectInfo.wpilibLanguage,
      cppExt,
      javaExt,
      debugExt,
      depViewer,
      jdkVer,
      String(jdkLoc),
      vendorLibs,
      extensionList
    );

    const action = await vscode.window.showInformationMessage(
      infoString,
      {
        modal: true,
      },
      vscode.l10n.t('Show Dependency URLs'),
      vscode.l10n.t('Copy')
    );

    if (action === vscode.l10n.t('Copy')) {
      await vscode.env.clipboard.writeText(infoString);
    } else if (action === vscode.l10n.t('Show Dependency URLs')) {
      const repositories = Array.from(
        new Set([...builtInRepositories, ...projectInfo.mavenRepositories])
      ).join('\n');
      const repositoryAction = await vscode.window.showInformationMessage(
        vscode.l10n.t(
          'Dependency URLs used by project:\n{0}\n\nNote: URLs are based on standard WPILib build.gradle and vendordeps used in the project. Non-standard changes to build.gradle files will not be reflected in this list.',
          repositories
        ),
        {
          modal: true,
        },
        vscode.l10n.t('Copy')
      );
      if (repositoryAction === vscode.l10n.t('Copy')) {
        await vscode.env.clipboard.writeText(repositories);
      }
    }
  }

  public async getViewInfo(): Promise<IProjectInfo | undefined> {
    const wp = await this.externalApi.getPreferencesAPI().getFirstOrSelectedWorkspace();
    if (!wp) {
      return wp;
    }
    return this.getProjectInfo(wp);
  }

  private async getProjectInfo(workspace: vscode.WorkspaceFolder): Promise<IProjectInfo> {
    const vendorLibs = await this.vendorLibraries.getCurrentlyInstalledLibraries(workspace);
    const prefs = this.externalApi.getPreferencesAPI().getPreferences(workspace);

    let currentGradleVersion = await getGradleRIOVersion(workspace);

    if (!currentGradleVersion) {
      currentGradleVersion = vscode.l10n.t('unknown');
    }

    const extensionPackageJson = path.join(extensionContext.extensionPath, 'package.json');
    const packageJson = await readFile(extensionPackageJson, 'utf8');
    const currentVsCodeVersion: string = json.parse(packageJson).version as string;
    const currentProjectVersion: string = prefs.getProjectVersion();
    const currentLanguage: string = prefs.getCurrentLanguage();
    const vscodeExtensions = vscode.extensions.all
      .map((extension) => ({
        id: extension.id,
        version: extension.packageJSON.version as string,
      }))
      .sort((a, b) => a.id.localeCompare(b.id));

    const projectInfo: IProjectInfo = {
      vendorLibraries: [],
      vscodeExtensions,
      mavenRepositories: new Set(vendorLibs.flatMap((lib) => lib.mavenUrls ?? [])),
      wpilibExtensionVersion: currentVsCodeVersion,
      wpilibGradleRioVersion: currentGradleVersion,
      wpilibProjectVersion: currentProjectVersion,
      wpilibLanguage: currentLanguage,
    };

    for (const lib of vendorLibs) {
      projectInfo.vendorLibraries.push({
        name: lib.name,
        version: lib.version,
      });
    }

    return projectInfo;
  }
}
