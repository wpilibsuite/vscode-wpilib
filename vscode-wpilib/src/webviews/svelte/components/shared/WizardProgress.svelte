<script lang="ts" module>
  export type WizardProgressStep = {
    step: number;
    label: string;
  };
</script>

<script lang="ts">
  import * as l10n from '@vscode/l10n';

  type Props = {
    steps: WizardProgressStep[];
    currentStep: number;
  };

  let { steps, currentStep }: Props = $props();
</script>

<div class="wizard-progress" role="list" aria-label={l10n.t('Wizard progress')}>
  {#each steps as step (step.step)}
    <div
      role="listitem"
      class={[
        'progress-step',
        currentStep === step.step && 'active',
        currentStep > step.step && 'completed',
      ]}
      data-step={step.step}
    >
      {step.label}
    </div>
  {/each}
</div>
