export enum ProjectType {
  Example,
  Template,
}

export type ProjectBaseOption = {
  label: string;
  description: string;
};

export type ProjectCreationData = {
  base: string;
  desktop: boolean;
  toFolder: string;
  projectName: string;
  newFolder: boolean;
  teamNumber: string;
} & ProjectBaseData;

export type ProjectBaseData = {
  projectType: ProjectType;
  language: string;
};

export type ProjectCreatorRequest =
  | CreateProjectRequest
  | NewProjectFolderRequest
  | ProjectLanguagesRequest
  | BaseProjectsRequest;

export type CreateProjectRequest = {
  type: 'createproject';
  data: ProjectCreationData;
};

export type NewProjectFolderRequest = {
  type: 'newproject';
  toFolder: string;
};

export type ProjectLanguagesRequest = {
  type: 'language';
  projectType: ProjectType;
};

export type BaseProjectsRequest = {
  type: 'base';
  data: ProjectBaseData;
};

export type ProjectCreatorResponse =
  | NewProjectFolderResponse
  | ProjectLanguagesResponse
  | BaseProjectsResponse;

export type NewProjectFolderResponse = {
  type: 'newproject';
  destination: string;
};

export type ProjectLanguagesResponse = {
  type: 'language';
  languages: string[];
};

export type BaseProjectsResponse = {
  type: 'base';
  baseOptions: ProjectBaseOption[];
};
