<script lang="ts">
  import type { AnsiSegment } from '../../../riolog/ansi/ansiparser';
  import { ansiStateToStyle } from './ansi';

  type Props = {
    lines: AnsiSegment[][];
  };

  let { lines }: Props = $props();
</script>

<!-- eslint-disable svelte/require-each-key -->
{#each lines as line, lineIndex}
  {#if lineIndex > 0}<br />{/if}
  {#each line as segment}
    <span style={ansiStateToStyle(segment.state)}>{segment.text}</span>
  {/each}
{/each}
