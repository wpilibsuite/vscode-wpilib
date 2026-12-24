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
  isLocal?: boolean; // Loaded from the local copy rather than the marketplace
};

export type DependencyViewRequest =
  | { type: 'loaded' | 'updateall' | 'blur' }
  | { type: 'install' | 'uninstall'; index: number }
  | { type: 'update'; index: number; version: string }
  | { type: 'installFromUrl'; url: string };

export type DependencyViewResponse = {
  type: 'updateDependencies';
  installed: InstalledDependency[];
  available: AvailableDependency[];
};
