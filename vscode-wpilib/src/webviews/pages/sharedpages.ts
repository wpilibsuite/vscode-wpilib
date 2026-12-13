'use strict';

import * as l10n from '@vscode/l10n';

// The extension host injects the active localization bundle (vscode.l10n.bundle)
// as window.__wpilibL10nBundle before this script runs; config() picks it up so
// l10n.t() below resolves translations the same way vscode.l10n.t() does in the host.
declare global {
  interface Window {
    __wpilibL10nBundle?: l10n.l10nJsonFormat;
  }
}

l10n.config({ contents: window.__wpilibL10nBundle ?? {} });

export function validateProject(): boolean {
  const projectName = document.getElementById('projectName') as HTMLInputElement;
  const error = document.getElementById('projectNameError') as HTMLElement;

  if (projectName.value.trim() === '') {
    projectName.classList.add('invalid');
    error.style.display = 'block';
    return false;
  } else {
    projectName.classList.remove('invalid');
    error.style.display = 'none';
    return true;
  }
}

export function validateProjectFolder(): boolean {
  const projectFolder = document.getElementById('projectFolder') as HTMLInputElement;
  const error = document.getElementById('projectFolderError') as HTMLElement;
  const folderPath = projectFolder.value.trim();

  if (folderPath === '' || folderPath.includes('OneDrive')) {
    projectFolder.classList.add('invalid');
    if (error) {
      error.style.display = 'block';
      error.innerText = folderPath.includes('OneDrive')
        ? l10n.t("Invalid Base Folder - Folder can't be in OneDrive")
        : l10n.t('Invalid Base Folder');
    }
    return false;
  } else {
    projectFolder.classList.remove('invalid');
    if (error) {
      error.style.display = 'none';
    }
    return true;
  }
}

export function validateXrpRomi(): boolean {
  const romiDiv = document.getElementById('romidiv') as HTMLDivElement;
  const xrpDiv = document.getElementById('xrpdiv') as HTMLDivElement;

  if (romiDiv) {
    romiDiv.classList.remove('error');
  }
  if (xrpDiv) {
    xrpDiv.classList.remove('error');
  }

  return true;
}

export function validateTeamNumber(): boolean {
  const teamNumber = document.getElementById('teamNumber') as HTMLInputElement;
  const error = document.getElementById('teamNumberError') as HTMLElement;

  if (teamNumber.value.trim() === '') {
    // Empty is valid (optional)
    teamNumber.classList.remove('invalid');
    if (error) {
      error.style.display = 'none';
    }
    return true;
  }

  const num = Number.parseInt(teamNumber.value, 10);
  if (
    Number.isNaN(num) ||
    teamNumber.value.includes('.') ||
    teamNumber.value.includes('e') ||
    num < 1 ||
    num > 25599
  ) {
    teamNumber.classList.add('invalid');
    if (error) {
      error.style.display = 'block';
    }
    return false;
  } else {
    teamNumber.classList.remove('invalid');
    if (error) {
      error.style.display = 'none';
    }
    return true;
  }
}
