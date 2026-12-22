export type Gradle2025ImportData = {
  desktop: boolean;
  romi: boolean;
  xrp: boolean;
  fromProps: string;
  toFolder: string;
  projectName: string;
  newFolder: boolean;
  teamNumber: string;
};

export type Gradle2025ProjectImportRequest = {
  type: 'importproject';
  data: Gradle2025ImportData;
};

export type Gradle2025Request =
  | {
      type: 'loaded' | 'gradle2025' | 'newproject';
    }
  | Gradle2025ProjectImportRequest;

export type Gradle2025Response =
  | {
      type: 'gradle2025' | 'projectname' | 'newproject' | 'teamnumber';
      data: string;
    }
  | { type: 'importfinished' };
