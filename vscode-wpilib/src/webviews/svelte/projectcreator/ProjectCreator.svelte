<script lang="ts">
  import type {
    ExampleContent,
    ProjectBaseOption,
    ProjectCreatorRequest,
    ProjectCreatorResponse,
    ProjectType,
  } from '../../types/projectcreator';
  import WizardProgress from '../components/shared/WizardProgress.svelte';
  import { createTranslator } from '../lib/i18n';
  import { ProjectInformation } from '../lib/ProjectInformation.svelte';
  import { getResourceBase } from '../lib/webviewcontext';
  import Step1ProjectType from './steps/Step1ProjectType.svelte';
  import Step2LanguageBase from './steps/Step2LanguageBase.svelte';
  import Step3LocationConfig from './steps/Step3LocationConfig.svelte';
  import Step4Review from './steps/Step4Review.svelte';

  const vscode = acquireVsCodeApi<ProjectCreatorRequest>();
  const t = createTranslator('projectcreator');
  const logoPath = `${getResourceBase()}/wpilib-generic.svg`;

  const steps = [
    { step: 1, label: t('Project Type') },
    { step: 2, label: t('Project Settings') },
    { step: 3, label: t('Location & Config') },
    { step: 4, label: t('Review & Create') },
  ];

  let currentStep: 1 | 2 | 3 | 4 = $state(1);
  let projectType: ProjectType | null = $state(null);
  let languages: string[] = $state([]);
  let selectedLanguage = $state('');
  let bases: ProjectBaseOption[] = $state([]);
  let snippets: ProjectBaseOption[] = $state([]);
  let selectedBase = $state('');
  let exampleContent: ExampleContent = $state('examples');
  let selectedTags: string[] = $state([]);
  let snippetsLanguage = '';
  let snippetRequestId = 0;
  const form = new ProjectInformation(t);

  const showDesktop = $derived(selectedLanguage === 'cpp' && !/romi|xrp/i.test(selectedBase));

  const requestSnippets = () => {
    if (!selectedLanguage || snippetsLanguage === selectedLanguage) {
      return;
    }

    snippets = [];
    snippetsLanguage = selectedLanguage;
    const requestId = ++snippetRequestId;
    vscode.postMessage({ type: 'snippets', language: selectedLanguage, requestId });
  };

  const selectProjectType = (type: ProjectType) => {
    projectType = type;
    languages = [];
    selectedLanguage = '';
    bases = [];
    snippets = [];
    snippetsLanguage = '';
    snippetRequestId++;
    selectedTags = [];
    selectedBase = '';
    vscode.postMessage({ type: 'language', projectType: type });
  };

  const selectLanguage = (type: ProjectType, language: string) => {
    selectedLanguage = language;
    selectedBase = '';
    bases = [];
    snippets = [];
    snippetsLanguage = '';
    snippetRequestId++;
    selectedTags = [];
    if (!showDesktop) {
      form.desktop = false;
    }
    vscode.postMessage({ type: 'base', data: { language, projectType: type } });
    if (exampleContent === 'snippets') {
      requestSnippets();
    }
  };

  const createProject = (type: ProjectType) =>
    vscode.postMessage({
      type: 'createproject',
      data: {
        base: selectedBase,
        desktop: form.desktop && showDesktop,
        language: selectedLanguage,
        newFolder: form.newFolder,
        projectName: form.name.value,
        projectType: type,
        teamNumber: form.teamNumber.value,
        toFolder: form.folder.value,
      },
    });

  const onHostMessage = ({ data: message }: MessageEvent<ProjectCreatorResponse>) => {
    switch (message.type) {
      case 'newproject':
        form.folder.set(message.destination);
        break;
      case 'language':
        languages = message.languages;
        break;
      case 'base':
        bases = message.baseOptions;
        selectedTags = [];
        break;
      case 'snippets':
        if (message.requestId !== snippetRequestId) {
          break;
        }
        snippets = message.snippetOptions;
        break;
    }
  };
</script>

<svelte:window onmessage={onHostMessage} />

<div class="project-container">
  <img src={logoPath} alt="WPILib" height="75" />

  <h1 class="project-title">{t('Welcome to WPILib New Project Creator')}</h1>

  <WizardProgress {steps} {currentStep} />

  {#if currentStep === 1 || projectType === null}
    <Step1ProjectType
      selected={projectType}
      onSelect={selectProjectType}
      onNext={() => (currentStep = 2)}
    />
  {:else if currentStep === 2}
    {@const type = projectType}
    <Step2LanguageBase
      projectType={type}
      {languages}
      {bases}
      {snippets}
      {selectedLanguage}
      bind:selectedBase
      bind:exampleContent
      bind:selectedTags
      onLanguageChange={(language: string) => selectLanguage(type, language)}
      onRequestSnippets={requestSnippets}
      onNext={() => (currentStep = 3)}
      onBack={() => (currentStep = 1)}
    />
  {:else if currentStep === 3}
    <Step3LocationConfig
      {form}
      {showDesktop}
      onSelectFolder={() => vscode.postMessage({ type: 'newproject', toFolder: form.folder.value })}
      onBack={() => (currentStep = 2)}
      onNext={() => (currentStep = 4)}
    />
  {:else}
    {@const type = projectType}
    <Step4Review
      {projectType}
      language={selectedLanguage}
      base={selectedBase}
      location={form.destination}
      teamNumber={form.teamNumber.value}
      onBack={() => (currentStep = 3)}
      onCreate={() => createProject(type)}
    />
  {/if}
</div>
