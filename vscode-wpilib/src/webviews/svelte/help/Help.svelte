<script lang="ts">
  import * as l10n from '@vscode/l10n';
  import type { HelpMessage } from '../../types/help';
  import { getResourceBase } from '../lib/webviewcontext';

  const vscode = acquireVsCodeApi<HelpMessage>();
  const logoPath = `${getResourceBase()}/wpilib-generic.svg`;
</script>

<div class="project-container">
  <img src={logoPath} alt="WPILib" height="75" />

  <h1 class="project-title">{l10n.t('WPILib Help')}</h1>

  <div class="project-row">
    <p>
      {l10n.t(
        'Welcome to WPILib Help! Thank you for beta testing the Systemcore and 2027 WPILib. Please see'
      )}
      <a href="https://github.com/wpilibsuite/SystemcoreTesting/">
        https://github.com/wpilibsuite/SystemcoreTesting/
      </a>
      {l10n.t('for the expectations for testing and to provide your feedback.')}
    </p>

    <p>
      {l10n.t(
        'To open this window again, open the Command Palette (F1 or View->Command Palette), and select'
      )}
      <b>{l10n.t('Open WPILib Help.')}</b>
    </p>
    <p>
      {l10n.t('For more help, see')}
      <a href="https://docs.wpilib.org/en/latest">{l10n.t('the 2027 WPILib documentation.')}</a>
    </p>
  </div>

  <div class="project-row">
    <h2 class="project-subtitle">{l10n.t('Common Tasks')}</h2>
    <ul>
      <li>
        {l10n.t(
          'Create a new project: Click on the Command Palette and type "WPILib: Create a new project"'
        )}
      </li>
      <li>
        {l10n.t(
          'Deploy code to the robot: Click on the Command Palette and type "WPILib: Deploy Robot Code"'
        )}
      </li>
      <li>
        {l10n.t(
          'Start a simulation: Click on the Command Palette and type "WPILib: Simulate Robot Code"'
        )}
      </li>
      <li>
        {l10n.t('Install vendor libraries: Click on "WPILib Dependencies" in the Activity Bar')}
      </li>
    </ul>
  </div>

  <div class="project-row">
    <h2 class="project-subtitle">{l10n.t('Setting Up Your Workspace')}</h2>
    <ul>
      <li>
        {l10n.t(
          'Enable desktop support: Click on the Command Palette and type "WPILib: Set Desktop Support"'
        )}
      </li>
      <li>{l10n.t('Run RioLog: Click on the Command Palette and type "WPILib: Start RioLog"')}</li>
      <li>
        {l10n.t(
          'Import a project: Click on the Command Palette and type "WPILib: Import a WPILib 2025-2026 Gradle project"'
        )}
      </li>
    </ul>
  </div>

  <div class="project-actions">
    <button
      id="openCommandPalette"
      type="button"
      class="vscode-button"
      onclick={() => vscode.postMessage({ command: 'openCommandPalette' })}
    >
      {l10n.t('Open Command Palette')}
    </button>
    <button
      id="openDocumentation"
      type="button"
      class="vscode-button"
      onclick={() => vscode.postMessage({ command: 'openDocumentation' })}
    >
      {l10n.t('Open WPILib Documentation')}
    </button>
  </div>
</div>
