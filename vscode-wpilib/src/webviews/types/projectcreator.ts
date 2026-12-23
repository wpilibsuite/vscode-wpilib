export enum ProjectType {
  Example,
  Template,
}

export type ProjectOptionKind = 'template' | 'example' | 'snippet';

export type ExampleContent = 'examples' | 'snippets';

export function getLanguageDisplayName(lang: string): string {
  if (lang === 'java') {
    return 'Java';
  }
  if (lang === 'cpp') {
    return 'C++';
  }
  return lang;
}

export type ProjectBaseOption = {
  label: string;
  displayLabel: string;
  description: string;
  tags: string[];
  kind: ProjectOptionKind;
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

export type SnippetProjectsRequest = {
  type: 'snippets';
  language: string;
  requestId: number;
};

export type ProjectCreatorRequest =
  | CreateProjectRequest
  | NewProjectFolderRequest
  | ProjectLanguagesRequest
  | BaseProjectsRequest
  | SnippetProjectsRequest;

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

export type SnippetProjectsResponse = {
  type: 'snippets';
  snippetOptions: ProjectBaseOption[];
  requestId: number;
};

export type ProjectCreatorResponse =
  | NewProjectFolderResponse
  | ProjectLanguagesResponse
  | BaseProjectsResponse
  | SnippetProjectsResponse;
