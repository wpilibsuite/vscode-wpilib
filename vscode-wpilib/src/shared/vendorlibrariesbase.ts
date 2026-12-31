'use strict';

import { access, mkdir, readdir, readFile, unlink, writeFile } from 'fs/promises';
import * as path from 'path';
import { logger } from '../logger';
import { getWPILibHomeDir } from './utilitiesapi';

export interface IJsonDependency {
  name: string;
  version: string;
  uuid: string;
  jsonUrl: string;
  fileName: string;
  mavenUrls?: string[];
  conflictsWith?: IJsonConflicts[];
  requires?: IJsonRequires[];
}

export interface IJsonRequires {
  uuid: string;
  errorMessage: string;
  offlineFileName: string;
  onlineUrl?: string;
}

export interface IJsonConflicts {
  uuid: string;
  errorMessage: string;
  offlineFileName: string;
}

export type ExistingDependencyBehavior = 'reject' | 'confirm' | 'replace';

export type DependencyInstallDecision =
  | { type: 'install' }
  | { type: 'already-installed' }
  | { type: 'duplicate' }
  | { type: 'confirm-update'; existing: IJsonDependency; conflict?: IJsonConflicts }
  | { type: 'conflict'; conflict: IJsonConflicts };

export function getDependencyInstallDecision(
  dependency: IJsonDependency,
  installed: IJsonDependency[],
  existingBehavior: ExistingDependencyBehavior
): DependencyInstallDecision {
  const existing = installed.find((dep) => dep.uuid === dependency.uuid);
  const conflict = dependency.conflictsWith?.find((item) =>
    installed.some((dep) => dep.uuid === item.uuid)
  );

  if (existing) {
    if (existing.version === dependency.version) {
      return { type: 'already-installed' };
    }
    if (existingBehavior === 'reject') {
      return { type: 'duplicate' };
    }
    if (existingBehavior === 'confirm') {
      return conflict
        ? { type: 'confirm-update', existing, conflict }
        : { type: 'confirm-update', existing };
    }
  }

  return conflict ? { type: 'conflict', conflict } : { type: 'install' };
}

export function isJsonDependency(arg: unknown): arg is IJsonDependency {
  const jsonDep = arg as IJsonDependency;

  return (
    jsonDep.jsonUrl !== undefined &&
    jsonDep.name !== undefined &&
    jsonDep.uuid !== undefined &&
    jsonDep.version !== undefined
  );
}

export async function findForUUIDs(uuid: string[]): Promise<IJsonDependency[]> {
  const homeDirDeps = await getHomeDirDeps();
  const foundDeps = homeDirDeps.filter((value) => {
    return uuid.indexOf(value.uuid) >= 0;
  });
  return foundDeps;
}

export async function installDependency(
  dep: IJsonDependency,
  url: string,
  override: boolean
): Promise<boolean> {
  try {
    try {
      await access(url);
    } catch {
      // File doesn't exist, directly write file
      await mkdir(url, { recursive: true });
      await writeFile(path.join(url, dep.fileName), JSON.stringify(dep, null, 4));
      return true;
    }
    const files = await readdir(url);

    for (const file of files) {
      const fullPath = path.join(url, file);
      const result = await parseVendordepJson(fullPath);
      if (result?.uuid === dep.uuid) {
        if (override) {
          await unlink(fullPath);
          break;
        } else {
          return false;
        }
      }
    }

    await writeFile(path.join(url, dep.fileName), JSON.stringify(dep, null, 4));
    return true;
  } catch (error) {
    logger.error(`Failed to install dependency ${dep.name}:`, error);
    return false;
  }
}

export function getHomeDirDeps(): Promise<IJsonDependency[]> {
  return getDependencies(path.join(getWPILibHomeDir(), 'vendordeps'));
}

export async function parseVendordepJson(file: string): Promise<IJsonDependency | undefined> {
  try {
    const jsonContents = await readFile(file, 'utf8');
    const dep = JSON.parse(jsonContents);

    if (isJsonDependency(dep)) {
      return dep;
    }

    return undefined;
  } catch (err) {
    logger.warn('JSON parse error', err);
    return undefined;
  }
}

export async function getDependencies(dir: string): Promise<IJsonDependency[]> {
  try {
    const files = await readdir(dir);

    const promises: Promise<IJsonDependency | undefined>[] = [];

    for (const file of files) {
      promises.push(parseVendordepJson(path.join(dir, file)));
    }

    const results = await Promise.all(promises);

    return results.filter((x) => x !== undefined);
  } catch (err) {
    return [];
  }
}

export async function loadFileFromUrl(url: string): Promise<IJsonDependency> {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(5000),
    });
    if (response.ok) {
      const json = await response.json();
      if (isJsonDependency(json)) {
        return json;
      } else {
        throw new Error('Incorrect JSON format');
      }
    } else {
      throw new Error(`Bad status ${response.status}`);
    }
  } catch (error) {
    logger.error(`Failed to load file from URL: ${url}`, error);
    throw error;
  }
}

export async function getRequiredDependency(
  required: IJsonRequires,
  localDependencies: IJsonDependency[]
): Promise<IJsonDependency | undefined> {
  if (required.onlineUrl) {
    try {
      const dependency = await loadFileFromUrl(required.onlineUrl);
      if (dependency.uuid === required.uuid) {
        return dependency;
      }
      logger.warn('Required dependency URL returned an unexpected vendordep', {
        url: required.onlineUrl,
        expectedUUID: required.uuid,
        actualUUID: dependency.uuid,
      });
    } catch (error) {
      logger.warn('Failed to load required dependency from URL', {
        url: required.onlineUrl,
        error,
      });
    }
  }

  return localDependencies.find((dependency) => dependency.uuid === required.uuid);
}
