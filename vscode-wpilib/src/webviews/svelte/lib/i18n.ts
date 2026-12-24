import * as l10n from '@vscode/l10n';

// The extension host injects the active localization bundle (vscode.l10n.bundle)
// as window.__wpilibL10nBundle before the webview script runs (see
// webviewHtml.ts); config() picks it up so l10n.t() resolves translations the
// same way vscode.l10n.t() does in the host. Each webview entry point
// (main.ts) imports this module for its side effect.
declare global {
  interface Window {
    __wpilibL10nBundle?: l10n.l10nJsonFormat;
  }
}

l10n.config({ contents: window.__wpilibL10nBundle ?? {} });
