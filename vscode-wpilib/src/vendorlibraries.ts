'use strict';

import { readdir, unlink } from 'fs/promises';
import * as path from 'path';
import * as vscode from 'vscode';
import { IExternalAPI } from './api';
import { localize as i18n } from './locale';
import { logger } from './logger';
import {
  getDependencies,
  getDependencyInstallDecision,
  getHomeDirDeps,
  getRequiredDependency,
  ExistingDependencyBehavior,
  IJsonDependency,
  installDependency,
  loadFileFromUrl,
  parseVendordepJson,
} from './shared/vendorlibrariesbase';
import { isNewerVersion } from './versions';

class OptionQuickPick implements vscode.QuickPickItem {
  public label: string;
  public func: (workspace: vscode.WorkspaceFolder) => Promise<void>;

  constructor(name: string, func: (workspace: vscode.WorkspaceFolder) => Promise<void>) {
    this.label = name;
    this.func = func;
  }
}

class LibraryQuickPick implements vscode.QuickPickItem {
  public label: string;
  public dep: IJsonDependency;
  public description: string;

  constructor(dep: IJsonDependency, oldVersion?: string) {
    this.label = dep.name;
    this.description = dep.version;
    if (oldVersion) {
      this.description += ` (${i18n('ui', 'Old Version: {0}', oldVersion)})`;
    }
    this.dep = dep;
  }
}

export class VendorLibraries {
  private disposables: vscode.Disposable[] = [];
  private externalApi: IExternalAPI;
  private lastBuildTime = 1;

  constructor(externalApi: IExternalAPI) {
    this.externalApi = externalApi;

    this.disposables.push(
      vscode.commands.registerCommand(
        'wpilibcore.manageVendorLibs',
        (uri: vscode.Uri | undefined) => {
          return this.manageVendorLibraries(uri);
        },
        this
      )
    );
  }

  public dispose() {
    for (const d of this.disposables) {
      d.dispose();
    }
  }

  public async manageVendorLibraries(uri: vscode.Uri | undefined): Promise<void> {
    let workspace: vscode.WorkspaceFolder | undefined;
    if (uri) {
      workspace = vscode.workspace.getWorkspaceFolder(uri);
    }

    if (!workspace) {
      const prefsApi = this.externalApi.getPreferencesAPI();
      workspace = await prefsApi.getFirstOrSelectedWorkspace();
      if (!workspace || !prefsApi.getPreferences(workspace).getIsWPILibProject()) {
        vscode.window.showInformationMessage(
          i18n('message', 'Cannot install vendor libraries since this is not a WPILib project')
        );
        return;
      }
    }

    const qpArr: OptionQuickPick[] = [];

    qpArr.push(
      new OptionQuickPick(i18n('message', 'Manage current libraries'), async (wp) => {
        await this.manageCurrentLibraries(wp);
      })
    );
    qpArr.push(
      new OptionQuickPick(i18n('message', 'Check for updates (offline)'), async (wp) => {
        await this.offlineUpdates(wp);
      })
    );
    qpArr.push(
      new OptionQuickPick(i18n('message', 'Check for updates (online)'), async (wp) => {
        await this.onlineUpdates(wp);
      })
    );
    qpArr.push(
      new OptionQuickPick(i18n('message', 'Install new libraries (offline)'), async (wp) => {
        await this.offlineNew(wp);
      })
    );
    qpArr.push(
      new OptionQuickPick(i18n('message', 'Install new libraries (online)'), async (wp) => {
        await this.onlineNew(wp);
      })
    );

    const result = await vscode.window.showQuickPick(qpArr, {
      placeHolder: i18n('ui', 'Select an option'),
    });

    if (result) {
      await result.func(workspace);
    }
  }

  public async getCurrentlyInstalledLibraries(
    workspace: vscode.WorkspaceFolder
  ): Promise<IJsonDependency[]> {
    return this.getInstalledDependencies(workspace);
  }

  public async getJsonDepURL(url: string): Promise<IJsonDependency> {
    return loadFileFromUrl(url);
  }

  public async installVendorDependency(
    workspace: vscode.WorkspaceFolder,
    dependency: IJsonDependency,
    existingBehavior: ExistingDependencyBehavior = 'reject'
  ): Promise<boolean> {
    const installed = await this.getInstalledDependencies(workspace);
    const decision = getDependencyInstallDecision(dependency, installed, existingBehavior);
    switch (decision.type) {
      case 'already-installed':
        vscode.window.showInformationMessage(
          i18n(
            'message',
            '{0} version {1} is already installed.',
            dependency.name,
            dependency.version
          )
        );
        return false;
      case 'duplicate':
        vscode.window.showWarningMessage(i18n('message', 'Library already installed'));
        return false;
      case 'confirm-update': {
        const result = await vscode.window.showWarningMessage(
          i18n(
            'message',
            '{0} version {1} is already installed. Would you like to update to {2}?',
            dependency.name,
            decision.existing.version,
            dependency.version
          ),
          { modal: true },
          i18n('ui', 'Yes'),
          i18n('ui', 'No')
        );
        if (result !== i18n('ui', 'Yes')) {
          return false;
        }
        if (decision.conflict) {
          vscode.window.showErrorMessage(i18n('message', '{0}', decision.conflict.errorMessage), {
            modal: true,
          });
          return false;
        }
        break;
      }
      case 'conflict':
        vscode.window.showErrorMessage(i18n('message', '{0}', decision.conflict.errorMessage), {
          modal: true,
        });
        return false;
      case 'install':
        break;
    }

    const success = await installDependency(dependency, this.getWpVendorFolder(workspace), true);
    if (!success) {
      vscode.window.showErrorMessage(i18n('message', 'Failed to install {0}', dependency.name));
      return false;
    }

    await this.installRequiredDependencies(workspace, dependency, installed);
    return true;
  }

  public async installVendorDependencyFromUrl(
    workspace: vscode.WorkspaceFolder,
    url: string | undefined,
    existingBehavior: ExistingDependencyBehavior = 'reject'
  ): Promise<boolean> {
    if (!url?.trim()) {
      vscode.window.showErrorMessage(i18n('message', 'Please enter a valid URL'));
      return false;
    }

    let dependency: IJsonDependency;
    try {
      dependency = await this.getJsonDepURL(url.trim());
    } catch (error) {
      logger.error('Failed to load vendor file from URL', { url, error });
      vscode.window.showErrorMessage(i18n('message', 'Failed to load vendor file from URL.'));
      return false;
    }
    return this.installVendorDependency(workspace, dependency, existingBehavior);
  }

  private async installRequiredDependencies(
    workspace: vscode.WorkspaceFolder,
    dependency: IJsonDependency,
    installed: IJsonDependency[]
  ): Promise<void> {
    if (!dependency.requires?.length) {
      return;
    }

    const localDependencies = await getHomeDirDeps();
    for (const required of dependency.requires) {
      if (installed.some((dep) => dep.uuid === required.uuid)) {
        continue;
      }

      const requiredDependency = await getRequiredDependency(required, localDependencies);
      if (
        !requiredDependency ||
        !(await installDependency(requiredDependency, this.getWpVendorFolder(workspace), true))
      ) {
        vscode.window.showWarningMessage(
          i18n('message', 'Failed to install required dependency: {0}', required.errorMessage)
        );
        continue;
      }

      installed.push(requiredDependency);
    }
  }

  private async manageCurrentLibraries(workspace: vscode.WorkspaceFolder): Promise<void> {
    const installedDeps = await this.getInstalledDependencies(workspace);
    const deps: IJsonDependency[] = [];

    if (installedDeps.length !== 0) {
      const arr = installedDeps.map((jdep) => {
        return new LibraryQuickPick(jdep);
      });
      const toRemove = await vscode.window.showQuickPick(arr, {
        canPickMany: true,
        placeHolder: i18n('message', 'Check to uninstall libraries'),
      });

      if (toRemove) {
        for (const ti of toRemove) {
          deps.push(ti.dep);
        }
      }

      void this.uninstallVendorLibraries(deps, workspace);
    } else {
      vscode.window.showInformationMessage(i18n('message', 'No dependencies installed'));
    }
  }

  public async uninstallVendorLibraries(
    toRemove: IJsonDependency[] | undefined,
    workspace: vscode.WorkspaceFolder
  ): Promise<boolean> {
    let anySucceeded = false;
    if (toRemove && toRemove.length > 0) {
      const url = this.getWpVendorFolder(workspace);
      const files = await readdir(url);
      for (const file of files) {
        const fullPath = path.join(url, file);
        const result = await parseVendordepJson(fullPath);
        if (result) {
          for (const ti of toRemove) {
            if (result.uuid === ti.uuid) {
              try {
                await unlink(fullPath);
                anySucceeded = true;
                // Found and deleted, break from inner loop
                break;
              } catch (err) {
                logger.error('Failed to delete vendor dependency file', {
                  file: fullPath,
                  error: err,
                });
              }
            }
          }
        }
      }
    }
    return anySucceeded;
  }

  private async offlineUpdates(workspace: vscode.WorkspaceFolder): Promise<void> {
    const installedDeps = await this.getInstalledDependencies(workspace);

    if (installedDeps.length !== 0) {
      const availableDeps = await getHomeDirDeps();
      const updatableDeps = [];
      for (const ad of availableDeps) {
        for (const id of installedDeps) {
          if (id.uuid === ad.uuid) {
            // Maybe update available
            if (isNewerVersion(ad.version, id.version)) {
              updatableDeps.push(new LibraryQuickPick(ad));
            }
            continue;
          }
        }
      }
      if (updatableDeps.length !== 0) {
        const toUpdate = await vscode.window.showQuickPick(updatableDeps, {
          canPickMany: true,
          placeHolder: i18n('message', 'Check to update libraries'),
        });

        if (toUpdate) {
          let anySucceeded = false;
          for (const ti of toUpdate) {
            if (await this.installVendorDependency(workspace, ti.dep, 'replace')) {
              anySucceeded = true;
            }
          }
          if (anySucceeded) {
            await this.offerBuild(workspace, true);
          }
        }
      } else {
        vscode.window.showInformationMessage(i18n('message', 'No updates available'));
      }
    } else {
      vscode.window.showInformationMessage(i18n('message', 'No dependencies installed'));
    }
  }

  private async onlineUpdates(workspace: vscode.WorkspaceFolder): Promise<void> {
    const installedDeps = await this.getInstalledDependencies(workspace);

    if (installedDeps.length !== 0) {
      const promises = installedDeps.map(async (dep) => {
        if (!dep.jsonUrl) {
          return undefined;
        }
        try {
          return await loadFileFromUrl(dep.jsonUrl);
        } catch (err) {
          logger.log('Error fetching file', err);
          return undefined;
        }
      });
      const results = (await Promise.all(promises)).filter((x) => x !== undefined);
      const updatable = [];
      for (const newDep of results) {
        for (const oldDep of installedDeps) {
          if (newDep.uuid === oldDep.uuid) {
            if (isNewerVersion(newDep.version, oldDep.version)) {
              updatable.push(new LibraryQuickPick(newDep, oldDep.version));
            }
            break;
          }
        }
      }

      if (updatable.length !== 0) {
        const toUpdate = await vscode.window.showQuickPick(updatable, {
          canPickMany: true,
          placeHolder: i18n('message', 'Check to update libraries'),
        });

        if (toUpdate) {
          let anySucceeded = false;
          for (const ti of toUpdate) {
            if (await this.installVendorDependency(workspace, ti.dep, 'replace')) {
              anySucceeded = true;
            }
          }
          if (anySucceeded) {
            await this.offerBuild(workspace, true);
          }
        }
      } else {
        vscode.window.showInformationMessage(i18n('message', 'No updates available'));
      }
    } else {
      vscode.window.showInformationMessage(i18n('message', 'No dependencies installed'));
    }
  }

  private async offlineNew(workspace: vscode.WorkspaceFolder): Promise<void> {
    const installedDeps = await this.getInstalledDependencies(workspace);

    const availableDeps = await getHomeDirDeps();
    const updatableDeps = [];
    for (const ad of availableDeps) {
      let foundDep = false;
      for (const id of installedDeps) {
        if (id.uuid === ad.uuid) {
          foundDep = true;
          continue;
        }
      }
      if (!foundDep) {
        updatableDeps.push(new LibraryQuickPick(ad));
      }
    }
    if (updatableDeps.length !== 0) {
      const toInstall = await vscode.window.showQuickPick(updatableDeps, {
        canPickMany: true,
        placeHolder: i18n('message', 'Check to install libraries'),
      });

      if (toInstall) {
        let anySucceeded = false;
        for (const ti of toInstall) {
          if (await this.installVendorDependency(workspace, ti.dep, 'replace')) {
            anySucceeded = true;
          }
        }
        if (anySucceeded) {
          await this.offerBuild(workspace, true);
        }
      }
    } else {
      vscode.window.showInformationMessage(i18n('message', 'No new dependencies available'));
    }
  }

  private async onlineNew(workspace: vscode.WorkspaceFolder): Promise<void> {
    const result = await vscode.window.showInputBox({
      ignoreFocusOut: true,
      placeHolder: i18n('message', 'Enter a vendor file URL (get from vendor)'),
      prompt: i18n('message', 'Enter a vendor file URL (get from vendor)'),
    });

    if (result) {
      const success = await this.installVendorDependencyFromUrl(workspace, result);
      if (success) {
        await this.offerBuild(workspace, true);
      }
    }
  }

  public getWpVendorFolder(workspace: vscode.WorkspaceFolder): string {
    return path.join(workspace.uri.fsPath, 'vendordeps');
  }

  private getInstalledDependencies(workspace: vscode.WorkspaceFolder): Promise<IJsonDependency[]> {
    return getDependencies(this.getWpVendorFolder(workspace));
  }

  public async offerBuild(workspace: vscode.WorkspaceFolder, modal = false): Promise<boolean> {
    const buildRes = await vscode.window.showInformationMessage(
      i18n(
        'message',
        'It is recommended to run a "Build" after a vendor update. ' +
          'Would you like to do this now?'
      ),
      {
        modal: modal,
      },
      { title: i18n('ui', 'Yes') },
      { title: i18n('ui', 'No'), isCloseAffordance: true }
    );
    if (buildRes?.title === i18n('ui', 'Yes')) {
      await this.externalApi.getBuildTestAPI().buildCode(workspace, undefined);
      this.lastBuildTime = Date.now();
      return true;
    }
    return false;
  }

  public getLastBuild(): number {
    return this.lastBuildTime;
  }
}

const eventListener: vscode.EventEmitter<vscode.WorkspaceFolder> =
  new vscode.EventEmitter<vscode.WorkspaceFolder>();
export const onVendorDepsChanged: vscode.Event<vscode.WorkspaceFolder> = eventListener.event;
export function fireVendorDepsChanged(workspace: vscode.WorkspaceFolder): void {
  eventListener.fire(workspace);
}
