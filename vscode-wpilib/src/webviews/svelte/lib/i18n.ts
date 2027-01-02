import * as l10n from '@vscode/l10n';

declare global {
  interface Window {
    __wpilibL10nUri?: string;
  }
}

if (window.__wpilibL10nUri) {
  try {
    await l10n.config({ uri: window.__wpilibL10nUri });
  } catch (error) {
    console.error('Failed to load the webview localization bundle.', error);
  }
}
