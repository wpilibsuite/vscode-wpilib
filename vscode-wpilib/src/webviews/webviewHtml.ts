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

  const l10nUri = vscode.l10n.uri
    ? JSON.stringify(webview.asWebviewUri(vscode.l10n.uri).toString())
    : 'undefined';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    ${stylesheets.join('\n    ')}
  </head>
  <body>
    <div id="app" data-resource-base="${uri()}"></div>
    <script>window.__wpilibL10nUri = ${l10nUri};</script>
    <script type="module" src="${uri('dist', `${entry}.js`)}"></script>
  </body>
</html>`;
}

export function getWebviewLocalResourceRoots(resourceRoots: vscode.Uri[]): vscode.Uri[] {
  const l10nUri = vscode.l10n.uri;
  return l10nUri ? [...resourceRoots, vscode.Uri.joinPath(l10nUri, '..')] : resourceRoots;
}
