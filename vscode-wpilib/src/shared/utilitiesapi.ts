'use strict';

import { readFile } from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { IUtilitiesAPI } from '../api';
import { logger } from '../logger';

export function getWPILibYear(): string {
  return '2027_beta1';
}

/** Reads the WPILib version used by this extension from resources/gradle/version.txt. */
export async function getProjectVersion(resourceRoot: string): Promise<string> {
  try {
    const versionFile = path.join(resourceRoot, 'gradle', 'version.txt');
    return (await readFile(versionFile, 'utf8')).trim();
  } catch (err) {
    logger.error('Failed to read WPILib project version', err);
    return 'none';
  }
}

let wpilibHome: string | undefined;

export function getWPILibHomeDirForPlatform(
  platform: NodeJS.Platform,
  homeDir: string,
  env: NodeJS.ProcessEnv
): string {
  const year = getWPILibYear();
  if (platform === 'win32') {
    let publicFolder = env.PUBLIC;
    if (!publicFolder) {
      publicFolder = 'C:\\Users\\Public';
    }
    return path.join(publicFolder, 'wpilib', year);
  }

  if (platform === 'linux') {
    const dataHome = env.XDG_DATA_HOME;
    if (dataHome && dataHome.trim().length > 0 && path.isAbsolute(dataHome)) {
      return path.join(dataHome, 'wpilib', year);
    }
    return path.join(homeDir, '.local', 'share', 'wpilib', year);
  }

  return path.join(homeDir, '.wpilib', year);
}

export function getWPILibHomeDir(): string {
  if (wpilibHome) {
    return wpilibHome;
  }
  wpilibHome = getWPILibHomeDirForPlatform(process.platform, os.homedir(), process.env);
  return wpilibHome;
}

export class UtilitiesAPI implements IUtilitiesAPI {
  public static async Create(resourceRoot: string): Promise<UtilitiesAPI> {
    return new UtilitiesAPI(await getProjectVersion(resourceRoot));
  }

  private readonly projectVersion: string;

  public constructor(projectVersion: string) {
    this.projectVersion = projectVersion;
  }

  public getWPILibYear(): string {
    return getWPILibYear();
  }
  public getWPILibHomeDir(): string {
    return getWPILibHomeDir();
  }
  public getProjectVersion(): string {
    return this.projectVersion;
  }
}
