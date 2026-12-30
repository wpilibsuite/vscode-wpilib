<script lang="ts" module>
  export type HardwareOption = 'none' | 'romi' | 'xrp';
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import type { Gradle2025Request, Gradle2025Response } from '../../types/gradle2025import';
  import WizardProgress from '../components/shared/WizardProgress.svelte';
  import { ProjectInformation } from '../lib/ProjectInformation.svelte';
  import { getResourceBase } from '../lib/webviewcontext';
  import Step1SelectSource from './steps/Step1SelectSource.svelte';
  import Step2Configure from './steps/Step2Configure.svelte';
  import Step3Review from './steps/Step3Review.svelte';

  const vscode = acquireVsCodeApi<Gradle2025Request>();
  const logoPath = `${getResourceBase()}/wpilib-generic.svg`;

  const steps = [
    { step: 1, label: 'Select Source' },
    { step: 2, label: 'Configure Project' },
    { step: 3, label: 'Review & Import' },
  ];

  let currentStep: 1 | 2 | 3 = $state(1);
  let sourcePath = $state('');
  let hardware: HardwareOption = $state('none');
  let importing = $state(false);
  const form = new ProjectInformation();

  const importProject = () => {
    importing = true;
    vscode.postMessage({
      type: 'importproject',
      data: {
        desktop: form.desktop,
        romi: hardware === 'romi',
        xrp: hardware === 'xrp',
        fromProps: sourcePath,
        newFolder: form.newFolder,
        projectName: form.name.value,
        teamNumber: form.teamNumber.value,
        toFolder: form.folder.value,
      },
    });
  };

  const onHostMessage = ({ data: message }: MessageEvent<Gradle2025Response>) => {
    switch (message.type) {
      case 'gradle2025':
        sourcePath = message.data;
        break;
      case 'projectname':
        form.name.set(message.data);
        break;
      case 'newproject':
        form.folder.set(message.data);
        break;
      case 'teamnumber':
        form.teamNumber.set(message.data);
        break;
      case 'importfinished':
        importing = false;
        break;
    }
  };

  onMount(() => vscode.postMessage({ type: 'loaded' }));
</script>

<svelte:window onmessage={onHostMessage} />

<div class="project-container">
  <img src={logoPath} alt="WPILib" height="75" />

  <h1 class="project-title">Import WPILib 2025-2026 Project</h1>

  <WizardProgress {steps} {currentStep} />

  {#if currentStep === 1}
    <Step1SelectSource
      {sourcePath}
      onSelectSource={() => vscode.postMessage({ type: 'gradle2025' })}
      onNext={() => (currentStep = 2)}
    />
  {:else if currentStep === 2}
    <Step2Configure
      {form}
      bind:hardware
      onSelectFolder={() => vscode.postMessage({ type: 'newproject' })}
      onBack={() => (currentStep = 1)}
      onNext={() => (currentStep = 3)}
    />
  {:else}
    <Step3Review
      {sourcePath}
      destinationPath={form.destination}
      teamNumber={form.teamNumber.value}
      {importing}
      onBack={() => (currentStep = 2)}
      onImport={importProject}
    />
  {/if}
</div>
