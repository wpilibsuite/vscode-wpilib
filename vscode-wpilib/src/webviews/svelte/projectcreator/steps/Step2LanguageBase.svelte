<script lang="ts">
  import {
    getLanguageDisplayName,
    ProjectType,
    type ExampleContent,
    type ProjectBaseOption,
  } from '../../../types/projectcreator';
  import { createTranslator } from '../../lib/i18n';

  type Props = {
    projectType: ProjectType;
    languages: string[];
    selectedLanguage: string;
    bases: ProjectBaseOption[];
    snippets: ProjectBaseOption[];
    selectedBase: string;
    exampleContent: ExampleContent;
    selectedTags: string[];
    onLanguageChange: (language: string) => void;
    onRequestSnippets: () => void;
    onNext: () => void;
    onBack: () => void;
  };

  let {
    projectType,
    languages,
    selectedLanguage,
    bases,
    snippets,
    selectedBase = $bindable(),
    exampleContent = $bindable(),
    selectedTags = $bindable(),
    onLanguageChange,
    onRequestSnippets,
    onNext,
    onBack,
  }: Props = $props();
  const t = createTranslator('projectcreator');

  const isExample = $derived(projectType === ProjectType.Example);
  const isSnippet = $derived(exampleContent === 'snippets');

  const orderedLanguages = $derived(
    [...languages].sort((a, b) => {
      const order = (lang: string) => {
        if (lang === 'java') {
          return 0;
        }
        if (lang === 'cpp') {
          return 1;
        }
        return 2;
      };
      return order(a) - order(b);
    })
  );

  const options = $derived(isSnippet ? snippets : bases);
  const availableTags = $derived(
    Array.from(new Set(options.flatMap((option) => option.tags))).sort((a, b) => a.localeCompare(b))
  );
  const filtered = $derived(
    options.filter((option) => selectedTags.every((tag) => option.tags.includes(tag)))
  );
  const countLabel = $derived(
    isSnippet
      ? `${filtered.length} ${filtered.length === 1 ? t('snippet') : t('snippets')}`
      : `${filtered.length} ${filtered.length === 1 ? t('example') : t('examples')}`
  );

  const canProceed = $derived(selectedLanguage !== '' && selectedBase !== '');

  const tagCount = (tag: string) => {
    const otherSelectedTags = selectedTags.filter((selectedTag) => selectedTag !== tag);
    return options.filter(
      (option) =>
        option.tags.includes(tag) &&
        otherSelectedTags.every((selectedTag) => option.tags.includes(selectedTag))
    ).length;
  };

  const toggleTag = (tag: string) => {
    selectedTags = selectedTags.includes(tag)
      ? selectedTags.filter((selectedTag) => selectedTag !== tag)
      : [...selectedTags, tag];
  };

  const selectOption = (option: ProjectBaseOption) => {
    selectedBase = selectedBase === option.label ? '' : option.label;
  };

  const setExampleContent = (content: ExampleContent) => {
    if (exampleContent !== content) {
      selectedTags = [];
      const isSwitchingToSnippets = content === 'snippets';
      const selected = [...bases, ...snippets].find((option) => option.label === selectedBase);
      const isSnippetSelection = selected
        ? selected.kind === 'snippet'
        : selectedBase.endsWith(' (Snippet)');
      const hasIncompatibleSelection =
        selectedBase !== '' && (isSwitchingToSnippets ? !isSnippetSelection : isSnippetSelection);
      if (hasIncompatibleSelection) {
        selectedBase = '';
      }
    }
    exampleContent = content;
    if (content === 'snippets') {
      onRequestSnippets();
    }
  };
</script>

<div class="step-header">
  <h2>{t('Step 2: Select Language & Base')}</h2>
  <p>{t('Choose the programming language and project base to use.')}</p>
</div>

<div class="project-row">
  <div class="project-label"><b>{t('Language')}</b></div>
  <div
    id="language-options"
    class="language-options"
    role="group"
    aria-label="Programming language"
  >
    {#each orderedLanguages as lang (lang)}
      <button
        type="button"
        class={['example-kind-button', 'language-chip', selectedLanguage === lang && 'active']}
        aria-pressed={selectedLanguage === lang}
        onclick={() => onLanguageChange(lang)}
      >
        {getLanguageDisplayName(lang)}
      </button>
    {/each}
  </div>
</div>

{#if !isExample}
  <div class="project-row" id="base-select-row">
    <div class="project-label"><b>{t('Project Base')}</b></div>
    <div class="select-wrapper vscode-select">
      <i class="codicon codicon-chevron-right chevron-icon"></i>
      <select
        id="base-select"
        class="project-select"
        bind:value={selectedBase}
        disabled={bases.length === 0}
      >
        <option value="" disabled>{t('Select a project base')}</option>
        {#each bases as base (base.label)}
          <option value={base.label}>{base.displayLabel}</option>
        {/each}
      </select>
    </div>
  </div>
{/if}

{#if isExample}
  <section id="example-catalog" class="example-catalog">
    <div class="example-heading">
      <div>
        <p id="example-description">
          {isSnippet
            ? t('Select one or more tags to filter snippets. Choose a snippet to continue.')
            : t('Select one or more tags to filter examples. Choose an example to continue.')}
        </p>
      </div>
    </div>
    <div class="example-kind" role="group" aria-label="Choose examples or snippets">
      <span class="example-kind-label">{t('Browse')}</span>
      <button
        id="show-examples"
        class={['example-kind-button', !isSnippet && 'active']}
        type="button"
        aria-pressed={!isSnippet}
        onclick={() => setExampleContent('examples')}
      >
        {t('Examples')}
      </button>
      <button
        id="show-snippets"
        class={['example-kind-button', isSnippet && 'active']}
        type="button"
        aria-pressed={isSnippet}
        onclick={() => setExampleContent('snippets')}
      >
        {t('Snippets')}
      </button>
      <span id="example-count" class="example-count" aria-live="polite">{countLabel}</span>
    </div>
    <div id="example-tags" class="example-tags">
      {#each availableTags as tag (tag)}
        {@const count = tagCount(tag)}
        {@const isSelected = selectedTags.includes(tag)}
        <button
          type="button"
          class={['example-tag-chip', count > 0 ? 'available' : 'empty', isSelected && 'active']}
          aria-pressed={isSelected}
          onclick={() => toggleTag(tag)}
        >
          <span class="example-tag-label" title={tag}>{tag}</span>
          <span class="example-tag-count">{count}</span>
        </button>
      {/each}
    </div>
    <p id="example-hint" class="example-hint">
      {isSnippet
        ? t('Results must match every selected tag. Clear all tags to show every snippet.')
        : t('Results must match every selected tag. Clear all tags to show every example.')}
    </p>
    <div id="example-results" class="example-results">
      {#each filtered as option (option.label)}
        <button
          type="button"
          class={['example-card', selectedBase === option.label && 'selected']}
          aria-pressed={selectedBase === option.label}
          onclick={() => selectOption(option)}
        >
          <span class="example-card-title">{option.displayLabel}</span>
          {#if option.description}
            <span class="example-card-description">{option.description}</span>
          {/if}
          <span class="example-card-tags">
            {#each option.tags as tag (tag)}
              <span class="example-tag">{tag}</span>
            {/each}
          </span>
        </button>
      {/each}
      {#if filtered.length === 0}
        <p class="example-empty">
          {isSnippet
            ? t('No snippets match this selection. Try different tags.')
            : t('No examples match this selection. Try different tags or search terms.')}
        </p>
      {/if}
    </div>
  </section>
{/if}

<div class="wizard-navigation">
  <button id="back-to-step-1" type="button" class="vscode-button secondary" onclick={onBack}>
    {t('Back')}
  </button>
  <button
    id="next-to-step-3"
    type="button"
    class="vscode-button"
    disabled={!canProceed}
    onclick={onNext}
  >
    {t('Next')}
  </button>
</div>
