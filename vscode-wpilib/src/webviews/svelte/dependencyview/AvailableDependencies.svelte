<script lang="ts">
  import * as l10n from '@vscode/l10n';
  import type { AvailableDependency } from '../../types/dependencyview';

  type Props = {
    dependencies: AvailableDependency[];
    onInstall: (index: number) => void;
  };

  let { dependencies, onInstall }: Props = $props();
</script>

{#each dependencies as dependency, index (`${dependency.uuid}@${dependency.version}`)}
  <div class="available-dependency">
    <div class="dependency-header">
      <span class="dependency-name">{dependency.name}</span>
      <button class="vscode-button" onclick={() => onInstall(index)}>
        <i class="codicon codicon-add"></i>
        <span> {l10n.t('Install')}</span>
      </button>
    </div>
    <div class="dependency-description">
      <span>{dependency.version}</span>
      <span> - {dependency.description}</span>
    </div>
  </div>
{/each}
