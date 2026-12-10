<script lang="ts">
  import { MessageType } from '../../../riolog/shared/message';
  import AnsiText from './AnsiText.svelte';
  import type { RioLogEntry } from './types';

  interface Props {
    entry: RioLogEntry;
    showTimestamps: boolean;
    onToggleExpanded: (id: number) => void;
  }

  let { entry, showTimestamps, onToggleExpanded }: Props = $props();

  const formatRioLogTimestamp = (tsSeconds: number): string =>
    new Date(tsSeconds * 1000).toISOString().slice(11, -1) + ': ';

  const isErrorOrWarning = $derived(entry.message.messageType !== MessageType.Print);
  const isExpanded = $derived(entry.expanded === true);

  const rowClass = $derived(
    entry.kind === 'error'
      ? ['log-entry', 'error-log']
      : entry.kind === 'warning'
        ? ['log-entry', 'warning-log']
        : ['log-entry', 'print-log']
  );
</script>

{#snippet message()}
  <div class="log-message">
    {#if showTimestamps}
      <span class="timestamp">{formatRioLogTimestamp(entry.message.timestamp)}</span>
    {/if}
    <span class="message-content">
      <AnsiText lines={entry.lines} />
    </span>
  </div>
{/snippet}

{#if isErrorOrWarning}
  <div
    class={rowClass}
    role="button"
    tabindex="0"
    onclick={() => onToggleExpanded(entry.id)}
    onkeydown={(e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onToggleExpanded(entry.id);
      }
    }}
  >
    <div class={['toggle-button', isExpanded ? 'expanded' : 'collapsed']}></div>
    <div class={['error-content', isExpanded ? 'expanded' : 'collapsed']}>
      {@render message()}

      {#if isExpanded}
        <div class="location-info">
          {#if 'location' in entry.message && entry.message.location}
            <div>&nbsp;&nbsp; from: {entry.message.location}</div>
          {/if}
        </div>
        {#if 'callStack' in entry.message && entry.message.callStack}
          <div class="stack-trace">
            <!-- eslint-disable-next-line svelte/require-each-key -->
            {#each entry.message.callStack.split('\n') as line}
              {#if line.trim() !== ''}
                <div>&nbsp;&nbsp;&nbsp;&nbsp; at: {line}</div>
              {/if}
            {/each}
          </div>
        {/if}
      {/if}
    </div>
  </div>
{:else}
  <div class={rowClass}>
    {@render message()}
  </div>
{/if}
