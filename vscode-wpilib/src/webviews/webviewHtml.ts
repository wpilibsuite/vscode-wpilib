import * as vscode from 'vscode';

/**
 * Generates the HTML for a webview with the proper CSS, JS, and locale data.
 *
 * @param webview The webview.
 * @param resourceRoot The extension's `resources` folder
 * @param entry Name of the bundle in `resources/dist`, without its extension.
 * @param css Stylesheets in `resources/media`.
 * @returns The webview HTML.
 */
export function getWebviewHtml(
  webview: vscode.Webview,
  resourceRoot: vscode.Uri,
  entry: string,
  css: string[]
): string {
  const uri = (...segments: string[]) =>
    webview.asWebviewUri(vscode.Uri.joinPath(resourceRoot, ...segments)).toString();

  const stylesheets = css.map((file) => `<link rel="stylesheet" href="${uri('media', file)}" />`);

  // Inject the active localization bundle so webview scripts can configure
  // @vscode/l10n with it (vscode.l10n.t itself is only available in the host).
  // Escape '<' so bundle contents cannot break out of the script tag.
  const l10nBundle = JSON.stringify(vscode.l10n.bundle ?? {}).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    ${stylesheets.join('\n    ')}
  </head>
  <body>
    <div id="app" data-resource-base="${uri()}"></div>
    <script>window.__wpilibL10nBundle = ${l10nBundle};</script>
    <script type="module" src="${uri('dist', `${entry}.js`)}"></script>
  </body>
</html>`;
}
