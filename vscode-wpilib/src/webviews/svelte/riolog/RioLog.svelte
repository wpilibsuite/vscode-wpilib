<script lang="ts">
  import { tick } from 'svelte';
  import { parseAnsiString } from '../../../riolog/ansi/ansiparser';
  import type { IIPCSendMessage } from '../../../riolog/shared/interfaces';
  import { ReceiveTypes, SendTypes } from '../../../riolog/shared/interfaces';
  import type { IErrorMessage, IPrintMessage } from '../../../riolog/shared/message';
  import { MessageType } from '../../../riolog/shared/message';
  import RioLogEntryView from './RioLogEntry.svelte';
  import RioLogToolbar from './RioLogToolbar.svelte';
  import { messageTypeToKind, type RioLogEntry } from './types';

  const vscode = acquireVsCodeApi();

  let entries = $state<RioLogEntry[]>([]);
  let nextId = 1;

  let connected = $state(false);
  let pausedCount = $state(0);
  let showWarnings = $state(true);
  let showPrints = $state(true);
  let showTimestamps = $state(false);
  let autoScroll = $state(true);
  let filterText = $state('');

  const maxLogEntries = 2000;

  let logContainer: HTMLDivElement | null = null;

  const effectiveFilter = $derived(filterText.trim().toLowerCase());

  const visibleEntries = $derived(
    entries.filter((entry) => {
      if (entry.kind === 'warning' && !showWarnings) return false;
      if (entry.kind === 'print' && !showPrints) return false;
      if (effectiveFilter === '') return true;
      return entry.searchText.includes(effectiveFilter);
    })
  );

  const buildEntry = (message: IPrintMessage | IErrorMessage): RioLogEntry => {
    const baseText =
      message.messageType === MessageType.Print
        ? (message as IPrintMessage).line
        : (message as IErrorMessage).details;

    const lines = baseText
      .split('\n')
      .filter((line) => line.trim() !== '')
      .map((line) =>
        line.includes('\u001b[') ? parseAnsiString(line) : [{ text: line, state: {} }]
      );
    const searchLines = lines.map((line) => line.map((segment) => segment.text).join(''));
    if (message.messageType !== MessageType.Print) {
      const err = message as IErrorMessage;
      searchLines.push(err.details, err.location, err.callStack);
    }
    return {
      id: nextId++,
      kind: messageTypeToKind(message.messageType),
      message,
      lines,
      searchText: searchLines.join('\n').toLowerCase(),
      expanded: false,
    };
  };

  const scrollToLatest = async () => {
    await tick();
    if (autoScroll && logContainer) {
      logContainer.scrollTo({ top: logContainer.scrollHeight });
    }
  };

  const trimEntries = () => {
    if (entries.length > maxLogEntries) {
      entries.splice(0, entries.length - maxLogEntries);
    }
  };

  const addMessage = (message: IPrintMessage | IErrorMessage) => {
    entries.push(buildEntry(message));
    trimEntries();
    void scrollToLatest();
  };

  const addWelcomeMessageOnce = () => {
    if (entries.length > 0) return;
    const welcomeMessage: IPrintMessage = {
      messageType: MessageType.Print,
      line: `\u001b[1m\u001b[36m=== WPILib RioLog Started ===\u001b[0m
\u001b[32mWaiting for robot connection...\u001b[0m
\u001b[33mTIPS:\u001b[0m
• \u001b[0mUse \u001b[1mSet\u001b[0m button to change team number
• \u001b[0mClick on errors/warnings to expand details
• \u001b[0mUse search box to filter messages
• \u001b[0mToggle auto-scrolling for viewing older logs
• \u001b[0mSave logs to file for later analysis`,
      timestamp: Date.now() / 1000,
      seqNumber: 0,
    };
    addMessage(welcomeMessage);
  };

  const sendReceiveMessage = (message: unknown, type: ReceiveTypes) =>
    vscode.postMessage({ type, message });

  const clearLog = () => {
    entries.length = 0;
    pausedCount = 0;
  };

  const toggleAutoScroll = () => {
    autoScroll = !autoScroll;
    if (autoScroll) {
      void scrollToLatest();
    }
  };

  const togglePrints = () => (showPrints = !showPrints);
  const toggleWarnings = () => (showWarnings = !showWarnings);
  const toggleTimestamps = () => (showTimestamps = !showTimestamps);

  const saveLog = () => {
    const logs = entries.map((entry) => JSON.stringify(entry.message));
    sendReceiveMessage(logs, ReceiveTypes.Save);
  };

  const toggleExpanded = (id: number) => {
    const entry = entries.find((candidate) => candidate.id === id);
    if (entry) {
      entry.expanded = !entry.expanded;
    }
  };

  const addConnectionMessage = (isConnected: boolean) => {
    const message: IPrintMessage = {
      line: isConnected
        ? '\u001b[32mRobot connection established\u001b[0m'
        : '\u001b[31mRobot connection lost\u001b[0m',
      messageType: MessageType.Print,
      seqNumber: 0,
      timestamp: Date.now() / 1000,
    };
    addMessage(message);
  };

  const onHostMessage = (event: MessageEvent<IIPCSendMessage>) => {
    const data = event.data;
    if (!data) {
      return;
    }

    switch (data.type) {
      case SendTypes.New:
        addMessage(data.message);
        break;
      case SendTypes.Batch:
        if (data.message.length > maxLogEntries) {
          data.message.splice(0, data.message.length - maxLogEntries);
          entries = data.message.map((msg) => buildEntry(msg));
        } else {
          for (const message of data.message) {
            entries.push(buildEntry(message));
          }
          trimEntries();
        }
        void scrollToLatest();
        break;
      case SendTypes.PauseUpdate:
        pausedCount = data.message;
        break;
      case SendTypes.ConnectionChanged: {
        const nextState = data.message;
        connected = nextState;
        addConnectionMessage(nextState);
        break;
      }
      default:
    }
  };

  addWelcomeMessageOnce();
</script>

<svelte:window onmessage={onHostMessage} />

<div id="mainDiv">
  <div id="log-container" bind:this={logContainer}>
    {#each visibleEntries as entry (entry.id)}
      <RioLogEntryView {entry} {showTimestamps} onToggleExpanded={toggleExpanded} />
    {/each}
  </div>

  <RioLogToolbar
    {connected}
    bind:pausedCount
    {autoScroll}
    {showPrints}
    {showWarnings}
    {showTimestamps}
    {filterText}
    {sendReceiveMessage}
    onClear={clearLog}
    onToggleAutoScroll={toggleAutoScroll}
    onTogglePrints={togglePrints}
    onToggleWarnings={toggleWarnings}
    onToggleTimestamps={toggleTimestamps}
    onSave={saveLog}
    onFilterInput={(value) => (filterText = value)}
  />
</div>
