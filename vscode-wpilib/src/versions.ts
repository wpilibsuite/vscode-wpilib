'use strict';

interface IVersion {
  major: number;
  minor: number;
  patch: number;
  else?: string;
  version: string;
}

/** Converts a version string to its corresponding Version object. */
function parseVersion(version: string): IVersion {
  const dashIndex = version.indexOf('-');
  const dashParts: string[] = [];
  if (dashIndex >= 0) {
    // has a dash.
    dashParts.push(version.substring(0, dashIndex));
    dashParts.push(version.substring(dashIndex + 1));
  } else {
    dashParts.push(version);
  }
  // const dashParts: string[] = version.split('-', 2);
  const parts: string[] = version.split('.');

  return {
    else: dashParts.length === 2 ? dashParts[1] : undefined,
    major: parseInt(parts[0], 10),
    minor: parts.length > 1 ? parseInt(parts[1], 10) : -1,
    patch: parts.length > 2 ? parseInt(parts[2], 10) : -1,
    version,
  };
}

/** Checks to see if version1 is newer than version2. */
export function isNewerVersion(version1: IVersion | string, version2: IVersion | string): boolean {
  if (typeof version1 === 'string') {
    version1 = parseVersion(version1);
  }

  if (typeof version2 === 'string') {
    version2 = parseVersion(version2);
  }

  if (version1.version === version2.version) {
    return false;
  }

  if (version1.major > version2.major) {
    return true;
  } else if (version1.major < version2.major) {
    return false;
  }

  if (version1.minor > version2.minor) {
    return true;
  } else if (version1.minor < version2.minor) {
    return false;
  }

  if (version1.patch > version2.patch) {
    return true;
  } else if (version1.patch < version2.patch) {
    return false;
  }

  // At this point, major, minor and patch are equal.
  // If a has no extra data, it is greater.
  // If b has no extra data, it is not greater

  if (version1.else === undefined) {
    return true;
  } else if (version2.else === undefined) {
    return false;
  }

  // If both have extra data, check for pre,
  // then go alphanumeric
  const version1Pre = version1.else.indexOf('pre') >= 0;
  const version2Pre = version2.else.indexOf('pre') >= 0;

  if (version1Pre && version2Pre) {
    // Both pre, return greatest
    return version1.else > version2.else;
  } else if (version1Pre) {
    // False if 1 has pre
    return false;
  } else if (version2Pre) {
    // True is 2 has pre
    return true;
  } else {
    // Neither has pre, return greatest.
    return version1.else > version2.else;
  }
}

/**
 * A WPILib version using the scheme:
 * <year>.<imageBreaking>-<WPILibBreaking>.<WPILibNonBreaking>
 *
 * The first three fields are compared like semver major/minor/patch. The
 * WPILibNonBreaking field is kept for reporting, but is intentionally not
 * used when deciding whether a project needs to be imported.
 */
export interface IProjectVersion {
  year: number;
  imageBreaking: number;
  wpilibBreaking: number;
  wpilibNonBreaking?: number;
  version: string;
}

/** Parses a version in the WPILib project version scheme. */
export function parseProjectVersion(version: string): IProjectVersion | undefined {
  // Semver numeric identifiers must not have leading zeroes.
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)-(0|[1-9]\d*)(?:\.(0|[1-9]\d*))?$/.exec(version.trim());
  if (!match) {
    return undefined;
  }

  return {
    imageBreaking: parseInt(match[2], 10),
    version: version.trim(),
    wpilibBreaking: parseInt(match[3], 10),
    ...(match[4] === undefined ? {} : { wpilibNonBreaking: parseInt(match[4], 10) }),
    year: parseInt(match[1], 10),
  };
}

/** Removes the optional WPILibNonBreaking field from a project version. */
export function stripProjectVersionNonBreaking(version: string): string {
  const parsed = parseProjectVersion(version);
  if (!parsed || parsed.wpilibNonBreaking === undefined) {
    return version;
  }

  return `${parsed.year}.${parsed.imageBreaking}-${parsed.wpilibBreaking}`;
}

/**
 * Checks whether version1 is newer than version2 in the first three fields
 * (year, imageBreaking, WPILibBreaking). Changes to WPILibNonBreaking are
 * ignored, as are unparseable versions.
 */
export function isNewerProjectVersion(
  version1: IProjectVersion | string,
  version2: IProjectVersion | string
): boolean {
  const parsed1 = typeof version1 === 'string' ? parseProjectVersion(version1) : version1;
  const parsed2 = typeof version2 === 'string' ? parseProjectVersion(version2) : version2;
  if (!parsed1 || !parsed2) {
    return false;
  }

  if (parsed1.year !== parsed2.year) {
    return parsed1.year > parsed2.year;
  }
  if (parsed1.imageBreaking !== parsed2.imageBreaking) {
    return parsed1.imageBreaking > parsed2.imageBreaking;
  }
  return parsed1.wpilibBreaking > parsed2.wpilibBreaking;
}
