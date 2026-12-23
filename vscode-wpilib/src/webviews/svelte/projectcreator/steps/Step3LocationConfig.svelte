<script lang="ts">
  import ValidationError from '../../components/shared/ValidationError.svelte';
  import * as l10n from '@vscode/l10n';
  import type { ProjectInformation } from '../../lib/ProjectInformation.svelte';

  type Props = {
    form: ProjectInformation;
    showDesktop: boolean;
    onSelectFolder: () => void;
    onBack: () => void;
    onNext: () => void;
  };

  let { form, showDesktop, onSelectFolder, onBack, onNext }: Props = $props();
</script>

<div class="step-header">
  <h2>{l10n.t('Step 3: Project Location & Configuration')}</h2>
  <p>{l10n.t('Set where to save your project and configure basic settings.')}</p>
</div>

<div class="project-row">
  <div id="projectfolderdiv" class="project-label"><b>{l10n.t('Base Folder')}</b></div>
  <div class="project-field-container">
    <input
      id="projectFolder"
      class="vscode-textfield"
      type="text"
      value={form.folder.value}
      readonly
    />
    <ValidationError id="projectFolderError" message={form.folder.shownError} />
  </div>
</div>

<div class="project-row">
  <button id="projectSelectButton" type="button" class="vscode-button" onclick={onSelectFolder}>
    {l10n.t('Select Folder')}
  </button>
</div>

<div class="project-row">
  <div id="projectnamediv" class="project-label"><b>{l10n.t('Project Name')}</b></div>
  <div class="project-field-container">
    <input
      id="projectName"
      class="vscode-textfield"
      type="text"
      value={form.name.value}
      oninput={(event) => form.name.set(event.currentTarget.value)}
    />
    <ValidationError id="projectNameError" message={form.name.shownError} />
  </div>
</div>

<div class="project-row">
  <div class="project-label"><b>{l10n.t('Team Number')}</b></div>
  <div class="project-field-container">
    <input
      id="teamNumber"
      class="vscode-textfield"
      type="number"
      value={form.teamNumber.value}
      oninput={(event) => form.teamNumber.set(event.currentTarget.value)}
    />
    <ValidationError id="teamNumberError" message={form.teamNumber.shownError} />
  </div>
</div>

<div class="project-row">
  <div class="vscode-checkbox">
    <input id="newFolderCB" type="checkbox" bind:checked={form.newFolder} />
    <label for="newFolderCB">
      <span class="icon">
        <i class="codicon codicon-check icon-checked"></i>
      </span>
      <span class="text">{l10n.t('Create a new folder')}</span>
    </label>
    <span class="checkbox-help">{l10n.t('Creates a new folder at Base Folder/Project Name')}</span>
  </div>
</div>

{#if showDesktop}
  <div class="project-row">
    <div class="vscode-checkbox">
      <input id="desktopCB" type="checkbox" bind:checked={form.desktop} />
      <label for="desktopCB">
        <span class="icon">
          <i class="codicon codicon-check icon-checked"></i>
        </span>
        <span class="text">{l10n.t('Enable Desktop Support')}</span>
      </label>
      <span class="checkbox-help">
        {l10n.t('This enables unit testing and simulation support')}
      </span>
    </div>
  </div>
{/if}

<div class="wizard-navigation">
  <button id="back-to-step-2" type="button" class="vscode-button secondary" onclick={onBack}>
    {l10n.t('Back')}
  </button>
  <button
    id="next-to-step-4"
    type="button"
    class="vscode-button"
    disabled={!form.valid}
    onclick={onNext}
  >
    {l10n.t('Next')}
  </button>
</div>
