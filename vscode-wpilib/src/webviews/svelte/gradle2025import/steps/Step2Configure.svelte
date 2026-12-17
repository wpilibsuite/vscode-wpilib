<script lang="ts">
  import ValidationError from '../../components/shared/ValidationError.svelte';
  import type { ProjectInformation } from '../../lib/ProjectInformation.svelte';
  import type { HardwareOption } from '../Gradle2025Import.svelte';

  type Props = {
    form: ProjectInformation;
    hardware: HardwareOption;
    onSelectFolder: () => void;
    onBack: () => void;
    onNext: () => void;
  };

  let { form, hardware = $bindable(), onSelectFolder, onBack, onNext }: Props = $props();
</script>

<div class="step-header">
  <h2>Step 2: Configure Project</h2>
  <p>Configure the new project's location and settings.</p>
</div>

<div class="project-row">
  <div id="projectfolderdiv" class="project-label"><b>Base Folder</b></div>
  <span>Select a base folder to place the new project into.</span>
</div>

<div class="project-row">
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
    Select Base Folder
  </button>
</div>

<div class="project-row">
  <div class="project-label"><b>Project Name</b></div>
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
  <div class="project-label"><b>Team Number</b></div>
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
      <span class="text">Create a new folder</span>
    </label>
    <span class="checkbox-help">Creates a new folder at Base Folder/Project Name</span>
  </div>
</div>

<div class="project-row">
  <div class="vscode-checkbox">
    <input id="desktopCB" type="checkbox" bind:checked={form.desktop} />
    <label for="desktopCB">
      <span class="icon">
        <i class="codicon codicon-check icon-checked"></i>
      </span>
      <span class="text">Enable Desktop Support</span>
    </label>
    <span class="checkbox-help">Enables desktop simulation and unit testing</span>
  </div>
</div>

<div class="project-row">
  <h3>Hardware Platform</h3>
  <p>Select a hardware platform if applicable:</p>
  <div class="radio-option">
    <input id="noneCB" type="radio" name="hardware" value="none" bind:group={hardware} />
    <label for="noneCB">Systemcore</label>
  </div>
  <div class="radio-option">
    <input id="romiCB" type="radio" name="hardware" value="romi" bind:group={hardware} />
    <label for="romiCB">Romi</label>
  </div>
  <div class="radio-option">
    <input id="xrpCB" type="radio" name="hardware" value="xrp" bind:group={hardware} />
    <label for="xrpCB">XRP</label>
  </div>
</div>

<div class="wizard-navigation">
  <button id="back-to-step-1" type="button" class="vscode-button secondary" onclick={onBack}>
    Back
  </button>
  <button
    id="next-to-step-3"
    type="button"
    class="vscode-button"
    disabled={!form.valid}
    onclick={onNext}
  >
    Next
  </button>
</div>
