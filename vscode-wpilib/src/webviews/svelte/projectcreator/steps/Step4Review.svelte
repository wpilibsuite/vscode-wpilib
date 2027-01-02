<script lang="ts">
  import { ProjectType } from '../../../types/projectcreator';
  import SummaryBox from '../../components/shared/SummaryBox.svelte';
  import * as l10n from '@vscode/l10n';

  type Props = {
    projectType: ProjectType;
    language: string;
    base: string;
    location: string;
    teamNumber: string;
    onBack: () => void;
    onCreate: () => void;
  };

  let { projectType, language, base, location, teamNumber, onBack, onCreate }: Props = $props();

  const projectTypeLabel = $derived(
    projectType === ProjectType.Template ? l10n.t('Template') : l10n.t('Example')
  );
</script>

<div class="step-header">
  <h2>{l10n.t('Step 4: Review & Create')}</h2>
  <p>{l10n.t('Review your selections and create the project.')}</p>
</div>

<div class="project-row">
  <SummaryBox
    items={[
      { label: l10n.t('Project Type'), value: projectTypeLabel },
      { label: l10n.t('Language'), value: language },
      { label: l10n.t('Project Base'), value: base },
      { label: l10n.t('Location'), value: location },
      { label: l10n.t('Team Number'), value: teamNumber || l10n.t('Not specified') },
    ]}
  />
</div>

<div class="wizard-navigation">
  <button id="back-to-step-3" type="button" class="vscode-button secondary" onclick={onBack}>
    {l10n.t('Back')}
  </button>
  <button id="generateProject" type="button" class="vscode-button" onclick={onCreate}>
    {l10n.t('Create Project')}
  </button>
</div>
