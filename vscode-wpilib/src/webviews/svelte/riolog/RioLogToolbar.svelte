<script lang="ts">
  import * as l10n from '@vscode/l10n';
  import { type IIPCReceiveMessage, ReceiveTypes } from '../../../riolog/shared/interfaces';

  type Props = {
    connected: boolean;
    pausedCount: number;
    autoScroll: boolean;
    showPrints: boolean;
    showWarnings: boolean;
    showTimestamps: boolean;
    filterText: string;
    send: (message: IIPCReceiveMessage) => void;
    onClear: () => void;
    onSave: () => void;
  };

  let {
    connected,
    pausedCount = $bindable(),
    autoScroll = $bindable(),
    showPrints = $bindable(),
    showWarnings = $bindable(),
    showTimestamps = $bindable(),
    filterText = $bindable(),
    send,
    onClear,
    onSave,
  }: Props = $props();

  let appliedFlash = $state(false);
  let autoReconnect = $state(true);
  let discard = $state(false);
  let inputError = $state(false);
  let paused = $state(false);
  let teamNumber = $state('');

  const applyTeam = () => {
    const num = Number.parseInt(teamNumber, 10);
    if (!Number.isFinite(num) || num < 0 || num > 99999) {
      inputError = true;
      setTimeout(() => {
        inputError = false;
      }, 1000);
      return;
    }
    send({ type: ReceiveTypes.ChangeNumber, message: num });
    appliedFlash = true;
    setTimeout(() => {
      appliedFlash = false;
    }, 1000);
  };

  const toggleDiscard = () => {
    discard = !discard;
    send({ type: ReceiveTypes.Discard, message: discard });
  };

  const togglePause = () => {
    paused = !paused;
    // Reset count to zero on unpause, not pause since the count will be updated from the extension
    if (!paused) {
      pausedCount = 0;
    }
    send({ type: ReceiveTypes.Pause, message: paused });
  };

  const toggleReconnect = () => {
    autoReconnect = !autoReconnect;
    send({ type: ReceiveTypes.Reconnect, message: autoReconnect });
  };
</script>

<div id="toolbar" class="toolbar">
  <div class="status-container">
    <div
      id="connection-status"
      class={['connection-status', connected ? 'connected' : 'disconnected']}
      title={connected ? l10n.t('Connected to Robot') : l10n.t('Disconnected from Robot')}
    ></div>
  </div>

  <div class="team-number-container">
    <label for="team-number">{l10n.t('Team:')}</label>
    <input
      id="team-number"
      class={['vscode-textfield', inputError && 'error']}
      type="number"
      min="1"
      max="99999"
      placeholder={l10n.t('Team #')}
      value={teamNumber}
      oninput={(event) => {
        teamNumber = event.currentTarget.value;
        inputError = false;
      }}
    />
    <button
      id="team-number-button"
      class={['vscode-button', appliedFlash && 'success']}
      onclick={applyTeam}
      title={l10n.t('Apply team number')}
    >
      {appliedFlash ? l10n.t('✓ Applied') : l10n.t('Set')}
    </button>
  </div>

  <div class="search-container">
    <input
      id="search-input"
      class="vscode-textfield"
      type="text"
      placeholder={l10n.t('Search logs...')}
      bind:value={filterText}
    />
  </div>

  <div class="buttons-container">
    <div class="button-group">
      <button
        id="pause-button"
        class={['vscode-button', paused && 'active']}
        onclick={togglePause}
        title={l10n.t('Pause log updates')}
      >
        {paused ? l10n.t('Paused: {0}', pausedCount) : l10n.t('Pause')}
      </button>
      <button
        id="discard-button"
        class={['vscode-button', discard && 'active']}
        onclick={toggleDiscard}
        title={l10n.t('Discard incoming messages')}
      >
        {discard ? l10n.t('Resume Capture') : l10n.t('Discard')}
      </button>
      <button
        id="clear-button"
        class="vscode-button"
        onclick={onClear}
        title={l10n.t('Clear all log entries')}
      >
        {l10n.t('Clear')}
      </button>
      <button
        id="autoscroll-button"
        class={['vscode-button', !autoScroll && 'active']}
        onclick={() => (autoScroll = !autoScroll)}
        title={l10n.t('Toggle automatic scrolling')}
      >
        {autoScroll ? l10n.t('Auto-Scroll: On') : l10n.t('Auto-Scroll: Off')}
      </button>
    </div>

    <div class="button-group">
      <button
        id="prints-button"
        class={['vscode-button', !showPrints && 'active']}
        onclick={() => (showPrints = !showPrints)}
        title={l10n.t('Toggle print messages')}
      >
        {showPrints ? l10n.t('Hide Prints') : l10n.t('Show Prints')}
      </button>
      <button
        id="warnings-button"
        class={['vscode-button', !showWarnings && 'active']}
        onclick={() => (showWarnings = !showWarnings)}
        title={l10n.t('Toggle warning messages')}
      >
        {showWarnings ? l10n.t('Hide Warnings') : l10n.t('Show Warnings')}
      </button>
      <button
        id="timestamps-button"
        class={['vscode-button', !showTimestamps && 'active']}
        onclick={() => (showTimestamps = !showTimestamps)}
        title={l10n.t('Toggle timestamps')}
      >
        {showTimestamps ? l10n.t('Hide Timestamps') : l10n.t('Show Timestamps')}
      </button>
      <button
        id="reconnect-button"
        class={['vscode-button', !autoReconnect && 'active']}
        onclick={toggleReconnect}
        title={l10n.t('Toggle auto reconnection')}
      >
        {autoReconnect ? l10n.t('Auto-Reconnect: On') : l10n.t('Auto-Reconnect: Off')}
      </button>
      <button
        id="save-button"
        class="vscode-button"
        onclick={onSave}
        title={l10n.t('Save log to file')}
      >
        {l10n.t('Save Log')}
      </button>
    </div>
  </div>
</div>
