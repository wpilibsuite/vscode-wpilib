<script lang="ts">
  import * as l10n from '@vscode/l10n';
  import { onMount } from 'svelte';
  import type {
    AvailableDependency,
    DependencyViewRequest,
    DependencyViewResponse,
    InstalledDependency,
  } from '../../types/dependencyview';
  import AvailableDependencies from './AvailableDependencies.svelte';
  import InstalledDependencies from './InstalledDependencies.svelte';
  import UrlInstallSection from './UrlInstallSection.svelte';

  const vscode = acquireVsCodeApi<DependencyViewRequest>();

  let installedDependencies: InstalledDependency[] = $state([]);
  let availableDependencies: AvailableDependency[] = $state([]);

  const onHostMessage = ({ data: message }: MessageEvent<DependencyViewResponse>) => {
    installedDependencies = message.installed;
    availableDependencies = message.available;
  };

  onMount(() => vscode.postMessage({ type: 'loaded' }));
</script>

<svelte:window onblur={() => vscode.postMessage({ type: 'blur' })} onmessage={onHostMessage} />

<div class="top-line">
  <button
    id="updateall-action"
    class="vscode-button block"
    disabled={installedDependencies.length === 0}
    onclick={() => vscode.postMessage({ type: 'updateall' })}
  >
    <i class="codicon codicon-sync"></i>
    <span>{l10n.t('Update All Dependencies')}</span>
  </button>
</div>

<details class="vscode-collapsible">
  <summary>
    <i class="codicon codicon-chevron-right icon-arrow"></i>
    <h2 class="title">{l10n.t('Install from URL')}</h2>
  </summary>
  <UrlInstallSection onInstall={(url) => vscode.postMessage({ type: 'installFromUrl', url })} />
</details>

<details class="vscode-collapsible always-show-actions" open>
  <summary>
    <i class="codicon codicon-chevron-right icon-arrow"></i>
    <h2 class="title">{l10n.t('Installed Dependencies')}</h2>
    <div class="actions">
      <span class="vscode-badge counter">{installedDependencies.length}</span>
    </div>
  </summary>

  {#if installedDependencies.length === 0}
    <div class="empty-state">{l10n.t('No dependencies installed')}</div>
  {:else}
    <InstalledDependencies
      dependencies={installedDependencies}
      onUpdate={(index, version) => vscode.postMessage({ type: 'update', index, version })}
      onUninstall={(index) => vscode.postMessage({ type: 'uninstall', index })}
    />
  {/if}
</details>

<details class="vscode-collapsible always-show-actions" open>
  <summary>
    <i class="codicon codicon-chevron-right icon-arrow"></i>
    <h2 class="title">{l10n.t('Available Dependencies')}</h2>
    <div class="actions">
      <span class="vscode-badge counter">{availableDependencies.length}</span>
    </div>
  </summary>
  {#if availableDependencies.length === 0}
    <div class="empty-state">{l10n.t('No additional dependencies available')}</div>
  {:else}
    <AvailableDependencies
      dependencies={availableDependencies}
      onInstall={(index) => vscode.postMessage({ type: 'install', index })}
    />
  {/if}
</details>
