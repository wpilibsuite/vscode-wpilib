import * as l10n from '@vscode/l10n';

// Configures @vscode/l10n from the host-injected bundle.
// Imported for side effects by each entry point.
declare global {
  interface Window {
    __wpilibL10nBundle?: l10n.l10nJsonFormat;
  }
}

l10n.config({ contents: window.__wpilibL10nBundle ?? {} });
