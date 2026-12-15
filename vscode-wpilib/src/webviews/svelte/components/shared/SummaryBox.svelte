<script lang="ts">
  type Props = {
    items: { label: string; value: string }[];
  };

  let { items }: Props = $props();
</script>

<div class="summary-box">
  {#each items as item (item.label)}
    <div class="summary-row">
      <strong>{item.label}:</strong>
      <span>{item.value}</span>
    </div>
  {/each}
</div>
