'use strict';

export enum ProjectType {
  Example,
  Template,
}

export type ProjectOptionKind = 'template' | 'example' | 'snippet';

export interface IBaseOption {
  label: string;
  displayLabel?: string;
  description: string;
  tags: string[];
  kind?: ProjectOptionKind;
}

export interface ISnippetOption {
  label?: string;
  name?: string;
  displayLabel?: string;
  description: string;
  tags: string[];
  kind?: ProjectOptionKind;
}

export interface IProjectIPCData {
  base: string;
  desktop: boolean;
  projectType: ProjectType;
  language: string;
  toFolder: string;
  projectName: string;
  newFolder: boolean;
  teamNumber: string;
}

export interface IProjectIPCReceive {
  type: string;
  data?: IProjectIPCData;
  requestId?: number;
}

export interface IProjectIPCSend {
  type: string;
  data: string | boolean | ProjectType | string[] | IBaseOption[] | ISnippetOption[];
  requestId?: number;
}
