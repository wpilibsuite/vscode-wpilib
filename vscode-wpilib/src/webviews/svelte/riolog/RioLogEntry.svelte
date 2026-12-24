<script lang="ts">
  import * as l10n from '@vscode/l10n';
  import { type IErrorMessage, MessageType } from '../../../riolog/shared/message';
  import AnsiText from './AnsiText.svelte';
  import type { LogEntry } from './LogEntry.svelte';

  type Props = {
    entry: LogEntry;
    showTimestamps: boolean;
  };

  let { entry, showTimestamps }: Props = $props();

  const rowClasses = {
    [MessageType.Error]: 'error-log',
    [MessageType.Warning]: 'warning-log',
    [MessageType.Print]: 'print-log',
  };

  const expansion = $derived(entry.expanded ? 'expanded' : 'collapsed');

  const formatTimestamp = (tsSeconds: number): string =>
    new Date(tsSeconds * 1000).toISOString().slice(11, -1) + ': ';

  const toggleExpanded = () => (entry.expanded = !entry.expanded);
</script>

{#snippet message()}
  <div class="log-message">
    {#if showTimestamps}
      <span class="timestamp">{formatTimestamp(entry.message.timestamp)}</span>
    {/if}
    <span class="message-content">
      <AnsiText lines={entry.lines} />
    </span>
  </div>
{/snippet}

{#if entry.message.messageType !== MessageType.Print}
  {@const { location, callStack } = entry.message as IErrorMessage}
  <div
    class={['log-entry', rowClasses[entry.message.messageType]]}
    role="button"
    tabindex="0"
    onclick={toggleExpanded}
    onkeydown={(e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleExpanded();
      }
    }}
  >
    <div class={['toggle-button', expansion]}></div>
    <div class={['error-content', expansion]}>
      {@render message()}

      {#if entry.expanded}
        {#if location}
          <div class="location-info">
            <div>&nbsp;&nbsp; {l10n.t('from: {0}', location)}</div>
          </div>
        {/if}
        {#if callStack}
          <div class="stack-trace">
            <!-- eslint-disable-next-line svelte/require-each-key -->
            {#each callStack.split('\n') as line}
              {#if line.trim() !== ''}
                <div>&nbsp;&nbsp;&nbsp;&nbsp; {l10n.t('at: {0}', line)}</div>
              {/if}
            {/each}
          </div>
        {/if}
      {/if}
    </div>
  </div>
{:else}
  <div class={['log-entry', rowClasses[entry.message.messageType]]}>
    {@render message()}
  </div>
{/if}
