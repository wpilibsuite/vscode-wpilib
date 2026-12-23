<script lang="ts">
  import * as l10n from '@vscode/l10n';
  import SummaryBox from '../../components/shared/SummaryBox.svelte';

  type Props = {
    sourcePath: string;
    destinationPath: string;
    teamNumber: string;
    onBack: () => void;
    onImport: () => void;
  };

  let { sourcePath, destinationPath, teamNumber, onBack, onImport }: Props = $props();
</script>

<div class="step-header">
  <h2>{l10n.t('Step 3: Review & Import')}</h2>
  <p>{l10n.t('Review your settings and select additional options before importing.')}</p>
</div>

<div class="project-row">
  <SummaryBox
    items={[
      { label: l10n.t('Source Project'), value: sourcePath || l10n.t('Not selected') },
      { label: l10n.t('Destination'), value: destinationPath || l10n.t('Not selected') },
      { label: l10n.t('Team Number'), value: teamNumber || l10n.t('Not specified') },
    ]}
  />
</div>

<div class="project-row">
  <div class="import-note">
    <p>
      <strong>{l10n.t('Note:')}</strong>
      {l10n.t(
        "The import process copies your project source files to a new directory and completely regenerates the gradle files. If you made non-standard updates to the build.gradle, you'll need to make those changes again. Vendor libraries must also be imported again."
      )}
    </p>
    <p>
      For more details, see
      <a
        href="https://docs.wpilib.org/en/stable/docs/software/wpilib-overview/importing-gradle-project.html"
      >
        {l10n.t('Importing a Gradle Project')}
      </a>
      {l10n.t('on wpilib-docs.')}
    </p>
  </div>
</div>

<div class="wizard-navigation">
  <button id="back-to-step-2" type="button" class="vscode-button secondary" onclick={onBack}>
    {l10n.t('Back')}
  </button>
  <button id="importProject" type="button" class="vscode-button" onclick={onImport}>
    {l10n.t('Import Project')}
  </button>
</div>
