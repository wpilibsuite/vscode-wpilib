<script lang="ts">
  import { tick } from 'svelte';
  import {
    type IIPCReceiveMessage,
    type IIPCSendMessage,
    ReceiveTypes,
    SendTypes,
  } from '../../../riolog/shared/interfaces';
  import { type IPrintMessage, MessageType } from '../../../riolog/shared/message';
  import { LogEntry, type RioLogMessage } from './LogEntry.svelte';
  import RioLogEntryView from './RioLogEntry.svelte';
  import RioLogToolbar from './RioLogToolbar.svelte';

  const vscode = acquireVsCodeApi<IIPCReceiveMessage>();
  const maxLogEntries = 2000;

  let entries: LogEntry[] = $state([]);
  let connected = $state(false);
  let pausedCount = $state(0);
  let showWarnings = $state(true);
  let showPrints = $state(true);
  let showTimestamps = $state(false);
  let autoScroll = $state(true);
  let filterText = $state('');

  let logContainer: HTMLDivElement | undefined;

  const filter = $derived(filterText.trim().toLowerCase());
  const visibleEntries = $derived(
    entries.filter(
      ({ message, searchText }) =>
        (showWarnings || message.messageType !== MessageType.Warning) &&
        (showPrints || message.messageType !== MessageType.Print) &&
        searchText.includes(filter)
    )
  );

  const scrollToLatest = async () => {
    await tick();
    if (autoScroll) {
      logContainer?.scrollTo({ top: logContainer.scrollHeight });
    }
  };

  const addMessages = (messages: RioLogMessage[]) => {
    const msgs = messages.slice(-maxLogEntries).map((message) => new LogEntry(message));
    if (messages.length >= maxLogEntries) {
      entries = msgs;
    } else {
      entries.push(...msgs);
      if (entries.length > maxLogEntries) {
        entries.splice(0, entries.length - maxLogEntries);
      }
    }
    void scrollToLatest();
  };

  const print = (line: string): IPrintMessage => ({
    messageType: MessageType.Print,
    line,
    timestamp: Date.now() / 1000,
    seqNumber: 0,
  });

  const onHostMessage = ({ data }: MessageEvent<IIPCSendMessage>) => {
    switch (data.type) {
      case SendTypes.New:
        addMessages([data.message]);
        break;
      case SendTypes.Batch:
        addMessages(data.message);
        break;
      case SendTypes.PauseUpdate:
        pausedCount = data.message;
        break;
      case SendTypes.ConnectionChanged:
        connected = data.message;
        addMessages([
          print(
            connected
              ? '\u001b[32mRobot connection established\u001b[0m'
              : '\u001b[31mRobot connection lost\u001b[0m'
          ),
        ]);
        break;
    }
  };

  addMessages([
    print(`\u001b[1m\u001b[36m=== WPILib RioLog Started ===\u001b[0m
\u001b[32mWaiting for robot connection...\u001b[0m
\u001b[33mTIPS:\u001b[0m
• \u001b[0mUse \u001b[1mSet\u001b[0m button to change team number
• \u001b[0mClick on errors/warnings to expand details
• \u001b[0mUse search box to filter messages
• \u001b[0mToggle auto-scrolling for viewing older logs
• \u001b[0mSave logs to file for later analysis`),
  ]);
</script>

<svelte:window onmessage={onHostMessage} />

<div id="mainDiv">
  <div id="log-container" bind:this={logContainer}>
    {#each visibleEntries as entry (entry.id)}
      <RioLogEntryView {entry} {showTimestamps} />
    {/each}
  </div>

  <RioLogToolbar
    {connected}
    bind:pausedCount
    bind:autoScroll={
      () => autoScroll,
      (enabled) => {
        autoScroll = enabled;
        void scrollToLatest();
      }
    }
    bind:showPrints
    bind:showWarnings
    bind:showTimestamps
    bind:filterText
    send={(message: IIPCReceiveMessage) => vscode.postMessage(message)}
    onClear={() => (entries = [])}
    onSave={() =>
      vscode.postMessage({
        type: ReceiveTypes.Save,
        message: entries.map((entry) => JSON.stringify(entry.message)),
      })}
  />
</div>
