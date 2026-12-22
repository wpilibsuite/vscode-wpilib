'use strict';

import { randomBytes } from 'crypto';
import {
  access,
  lstat,
  mkdir,
  readdir,
  readFile,
  realpath,
  rename,
  stat,
  unlink,
  writeFile,
} from 'fs/promises';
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
  onlineUrl: string;
}

export interface IJsonConflicts {
  uuid: string;
  errorMessage: string;
  offlineFileName: string;
}

const windowsReservedFileNames = new Set([
  'con',
  'prn',
  'aux',
  'nul',
  'com1',
  'com2',
  'com3',
  'com4',
  'com5',
  'com6',
  'com7',
  'com8',
  'com9',
  'lpt1',
  'lpt2',
  'lpt3',
  'lpt4',
  'lpt5',
  'lpt6',
  'lpt7',
  'lpt8',
  'lpt9',
]);

/**
 * A safe vendordep fileName is a single conservative basename ending in `.json`:
 * no path separators (either platform's, on every platform), drive/UNC colons,
 * control characters, URL-encoded separators, leading/trailing dots or spaces,
 * or Windows reserved device names. Anything else is rejected outright rather
 * than sanitized, keeping the install destination a single file inside the
 * vendordeps directory.
 */
export function isSafeVendordepFileName(fileName: unknown): fileName is string {
  if (typeof fileName !== 'string' || fileName.length === 0 || fileName.length > 255) {
    return false;
  }
  if (fileName !== fileName.trim() || fileName.startsWith('.') || fileName.endsWith('.')) {
    return false;
  }
  if (/[/\\:\u0000-\u001f\u007f]/.test(fileName)) {
    return false;
  }
  if (/%(2f|5c|00)/i.test(fileName)) {
    return false;
  }
  if (path.posix.basename(fileName) !== fileName || path.win32.basename(fileName) !== fileName) {
    return false;
  }
  if (!/\.json$/i.test(fileName)) {
    return false;
  }
  const stem = fileName.slice(0, -'.json'.length);
  if (stem.length === 0 || stem.endsWith(' ') || stem.endsWith('.')) {
    return false;
  }
  if (windowsReservedFileNames.has(stem.split('.')[0].toLowerCase())) {
    return false;
  }
  return true;
}

/**
 * Names matching the staging pattern used by writeDependencyFile. Discovery
 * scans skip these entries so they are not reported as installed dependencies.
 */
export function isVendordepStagingFileName(fileName: string): boolean {
  return /^\.vendordep-\d+-[0-9a-f]+\.tmp$/i.test(fileName);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

export function isJsonDependency(arg: unknown): arg is IJsonDependency {
  if (!isRecord(arg)) {
    return false;
  }
  // jsonUrl may legitimately be '' for bundled/offline deps (see
  // resources/vendordeps/*.json); online-update code already skips deps
  // without a URL. Unknown extra properties are allowed and preserved:
  // the Gradle plugin needs fields such as javaDependencies/cppDependencies.
  if (
    !isNonEmptyString(arg.name) ||
    !isNonEmptyString(arg.version) ||
    !isNonEmptyString(arg.uuid)
  ) {
    return false;
  }
  if (!isString(arg.jsonUrl)) {
    return false;
  }
  if (!isSafeVendordepFileName(arg.fileName)) {
    return false;
  }
  if (
    arg.mavenUrls !== undefined &&
    !(Array.isArray(arg.mavenUrls) && arg.mavenUrls.every(isString))
  ) {
    return false;
  }
  if (
    arg.conflictsWith !== undefined &&
    !(
      Array.isArray(arg.conflictsWith) &&
      arg.conflictsWith.every(
        (conflict) =>
          isRecord(conflict) &&
          isNonEmptyString(conflict.uuid) &&
          isString(conflict.errorMessage) &&
          isNonEmptyString(conflict.offlineFileName)
      )
    )
  ) {
    return false;
  }
  if (
    arg.requires !== undefined &&
    !(
      Array.isArray(arg.requires) &&
      arg.requires.every(
        (required) =>
          isRecord(required) &&
          isNonEmptyString(required.uuid) &&
          isString(required.errorMessage) &&
          isNonEmptyString(required.offlineFileName) &&
          // onlineUrl is absent for offline-only requirements (e.g. bundled
          // CommandsV2/V3 requirements in vendor-json-repo); when present it
          // must be a usable URL string.
          (required.onlineUrl === undefined || isNonEmptyString(required.onlineUrl))
      )
    )
  ) {
    return false;
  }
  return true;
}

export async function findForUUIDs(uuid: string[]): Promise<IJsonDependency[]> {
  const homeDirDeps = await getHomeDirDeps();
  const foundDeps = homeDirDeps.filter((value) => {
    return uuid.indexOf(value.uuid) >= 0;
  });
  return foundDeps;
}

/**
 * Write a vendordep descriptor into the vendordeps directory. This is the
 * single write path for all installers: it re-validates the fileName,
 * requires the canonical destination to be a direct child of the canonical
 * vendordeps directory, refuses to replace symlinks or non-regular files,
 * and replaces the destination atomically via a temp file in the same dir.
 */
async function writeDependencyFile(rootDir: string, dep: IJsonDependency): Promise<void> {
  if (!isSafeVendordepFileName(dep.fileName)) {
    throw new Error(
      `Invalid vendordep fileName (expected a plain .json file name): ${String(dep.fileName)}`
    );
  }
  await mkdir(rootDir, { recursive: true });
  const resolvedRoot = path.resolve(rootDir);
  const destination = path.resolve(resolvedRoot, dep.fileName);
  if (path.relative(resolvedRoot, destination) !== dep.fileName) {
    throw new Error(
      `Vendordep fileName does not resolve inside the vendordeps directory: ${dep.fileName}`
    );
  }
  const realRoot = await realpath(resolvedRoot);
  const canonicalDestination = path.join(realRoot, dep.fileName);
  if (path.relative(realRoot, canonicalDestination) !== dep.fileName) {
    throw new Error(
      `Vendordep fileName does not resolve inside the vendordeps directory: ${dep.fileName}`
    );
  }
  try {
    const existing = await lstat(destination);
    if (existing.isSymbolicLink() || !existing.isFile()) {
      throw new Error(`Vendordep destination is not a regular file: ${dep.fileName}`);
    }
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw err;
    }
  }
  // Bounded staging name, independent of dep.fileName, so long destination
  // names stay within filename limits.
  const tempPath = path.join(
    resolvedRoot,
    `.vendordep-${process.pid}-${randomBytes(8).toString('hex')}.tmp`
  );
  try {
    await writeFile(tempPath, JSON.stringify(dep, null, 4), { flag: 'wx' });
    await rename(tempPath, destination);
  } catch (err) {
    await unlink(tempPath).catch(() => undefined);
    throw err;
  }
}

/**
 * Whether two paths refer to the same file, based on filesystem identity
 * (device + inode) when available. This also covers names that differ only
 * by case on case-insensitive filesystems, where both spellings resolve to
 * the same file; on case-sensitive filesystems such names are distinct
 * files with distinct inodes.
 */
async function refersToSameFile(first: string, second: string): Promise<boolean> {
  const resolvedFirst = path.resolve(first);
  const resolvedSecond = path.resolve(second);
  if (resolvedFirst === resolvedSecond) {
    return true;
  }
  try {
    const [firstStats, secondStats] = await Promise.all([
      stat(resolvedFirst),
      stat(resolvedSecond),
    ]);
    if (firstStats.ino !== 0 && secondStats.ino !== 0) {
      return firstStats.dev === secondStats.dev && firstStats.ino === secondStats.ino;
    }
  } catch {
    return false;
  }
  // File identity unavailable on this filesystem; fall back to comparing
  // names using the host platform's case sensitivity.
  return (
    (process.platform === 'win32' || process.platform === 'darwin') &&
    resolvedFirst.toLowerCase() === resolvedSecond.toLowerCase()
  );
}

export async function installDependency(
  dep: IJsonDependency,
  url: string,
  override: boolean
): Promise<boolean> {
  try {
    // Check the fileName before any filesystem changes (no mkdir or unlink
    // when the name does not pass validation).
    if (!isSafeVendordepFileName(dep?.fileName)) {
      logger.error(
        `Skipping install of dependency ${dep?.name ?? '(unknown)'}: invalid fileName ${String(dep?.fileName)} (expected a plain .json file name)`
      );
      return false;
    }
    try {
      await access(url);
    } catch {
      // Directory doesn't exist yet, directly write file
      await writeDependencyFile(url, dep);
      return true;
    }
    const files = await readdir(url);

    let existingPath: string | undefined;
    for (const file of files) {
      if (isVendordepStagingFileName(file)) {
        continue;
      }
      const fullPath = path.join(url, file);
      const result = await parseVendordepJson(fullPath);
      if (result?.uuid === dep.uuid) {
        if (!override) {
          return false;
        }
        existingPath = fullPath;
        break;
      }
    }

    // Write the new descriptor first; only remove the previous file after
    // the new one is in place, so a failed update leaves the installed
    // dependency intact. Skip cleanup when both names refer to the same
    // file (for example a case-only rename on a case-insensitive
    // filesystem), since the rename already replaced its contents.
    await writeDependencyFile(url, dep);
    const destinationPath = path.resolve(url, dep.fileName);
    if (existingPath !== undefined && !(await refersToSameFile(existingPath, destinationPath))) {
      try {
        await unlink(existingPath);
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
          logger.error(`Failed to remove previous vendor dependency file ${existingPath}:`, err);
          // Keep only the previous version installed: remove the newly
          // written descriptor and report the update as failed, rather
          // than leaving two descriptors for the same dependency. If that
          // removal also fails, log it so both files remaining is visible
          // in the diagnostics instead of failing silently.
          await unlink(destinationPath).catch((rollbackErr) =>
            logger.error(
              `Rollback incomplete: failed to remove newly written vendor dependency file ${destinationPath} (previous file ${existingPath} also remains):`,
              rollbackErr
            )
          );
          return false;
        }
      }
    }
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
      if (isVendordepStagingFileName(file)) {
        continue;
      }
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
