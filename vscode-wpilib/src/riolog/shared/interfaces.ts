'use strict';

import type { EventEmitter } from 'events';
import type { IErrorMessage, IPrintMessage } from './message';

export enum SendTypes {
  Batch,
  ConnectionChanged,
  PauseUpdate,
  New,
}

export type BatchMessage = {
  type: SendTypes.Batch;
  message: (IPrintMessage | IErrorMessage)[];
};

export type ConnectionChangedMessage = {
  type: SendTypes.ConnectionChanged;
  message: boolean;
};

export type PauseCountMessage = {
  type: SendTypes.PauseUpdate;
  message: number;
};

export type NewMessage = {
  type: SendTypes.New;
  message: IPrintMessage | IErrorMessage;
};

export type IIPCSendMessage =
  | BatchMessage
  | ConnectionChangedMessage
  | PauseCountMessage
  | NewMessage;

export enum ReceiveTypes {
  Discard,
  Pause,
  Save,
  Reconnect,
  ChangeNumber,
}

export type SaveRequest = {
  type: ReceiveTypes.Save;
  message: string[];
};

export type ChangeTeamNumberRequest = {
  type: ReceiveTypes.ChangeNumber;
  message: number;
};

export type IIPCReceiveMessage =
  | {
      type: ReceiveTypes.Pause | ReceiveTypes.Reconnect | ReceiveTypes.Discard;
      message: boolean;
    }
  | SaveRequest
  | ChangeTeamNumberRequest;

export interface IDisposable {
  dispose(): unknown;
}

export interface IRioConsole extends EventEmitter, IDisposable {
  connected: boolean;
  discard: boolean;
  stop(): void;
  startListening(): void;
  setAutoReconnect(autoReconnect: boolean): void;
  getAutoReconnect(): boolean;
  setTeamNumber(teamNumber: number): void;

  addListener(event: string, listener: (...args: unknown[]) => void): this;
  addListener(event: 'message', listener: (message: IIPCSendMessage) => void): this;
  addListener(event: 'connectionChanged', listener: (connected: boolean) => void): this;

  on(event: string, listener: (...args: unknown[]) => void): this;
  on(event: 'message', listener: (message: IPrintMessage | IErrorMessage) => void): this;
  on(event: 'connectionChanged', listener: (connected: boolean) => void): this;

  emit(event: string | symbol, ...args: unknown[]): boolean;
  emit(event: 'message', message: IPrintMessage | IErrorMessage): boolean;
  emit(event: 'connectionChanged', connected: boolean): boolean;

  disconnect(): void;
}
