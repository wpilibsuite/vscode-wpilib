type VsCodeApi<TMessage> = {
  postMessage: (message: TMessage) => void;
  setState: <T>(state: T) => void;
  getState: <T>() => T | undefined;
};

declare function acquireVsCodeApi<TMessage = unknown>(): VsCodeApi<TMessage>;
