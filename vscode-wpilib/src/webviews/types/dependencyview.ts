export type InstalledDependency = {
  name: string;
  currentVersion: string;
  versionInfo: { version: string; buttonText: string }[];
};

export type AvailableDependency = {
  path: string;
  name: string;
  version: string;
  uuid: string;
  description: string;
  website: string;
  instructions?: string;
};
