<script lang="ts">
  import type { ProjectBaseOption } from '../../../types/projectcreator';
  import * as l10n from '@vscode/l10n';

  type Props = {
    languages: string[];
    selectedLanguage: string;
    bases: ProjectBaseOption[];
    selectedBase: string;
    onLanguageChange: (language: string) => void;
    onNext: () => void;
    onBack: () => void;
  };

  let {
    languages,
    selectedLanguage,
    bases,
    selectedBase = $bindable(),
    onLanguageChange,
    onNext,
    onBack,
  }: Props = $props();

  const canProceed = $derived(selectedLanguage !== '' && selectedBase !== '');
</script>

<div class="step-header">
  <h2>{l10n.t('Step 2: Select Language & Base')}</h2>
  <p>{l10n.t('Choose the programming language and project base to use.')}</p>
</div>

<div class="project-row">
  <div class="project-label"><b>{l10n.t('Language')}</b></div>
  <div class="select-wrapper vscode-select">
    <i class="codicon codicon-chevron-right chevron-icon"></i>
    <select
      id="language-select"
      class="project-select"
      value={selectedLanguage}
      onchange={(event) => onLanguageChange(event.currentTarget.value)}
      disabled={languages.length === 0}
    >
      <option value="" disabled>{l10n.t('Select a language')}</option>
      {#each languages as lang (lang)}
        <option value={lang}>{lang}</option>
      {/each}
    </select>
  </div>
</div>

<div class="project-row">
  <div class="project-label"><b>{l10n.t('Project Base')}</b></div>
  <div class="select-wrapper vscode-select">
    <i class="codicon codicon-chevron-right chevron-icon"></i>
    <select
      id="base-select"
      class="project-select"
      bind:value={selectedBase}
      disabled={bases.length === 0}
    >
      <option value="" disabled>{l10n.t('Select a project base')}</option>
      {#each bases as base (base.label)}
        <option value={base.label}>{base.label}</option>
      {/each}
    </select>
  </div>
</div>

<div class="wizard-navigation">
  <button id="back-to-step-1" type="button" class="vscode-button secondary" onclick={onBack}>
    {l10n.t('Back')}
  </button>
  <button
    id="next-to-step-3"
    type="button"
    class="vscode-button"
    disabled={!canProceed}
    onclick={onNext}
  >
    {l10n.t('Next')}
  </button>
</div>
