import * as vscode from 'vscode';

/**
 * Generates the HTML for a webview with the proper CSS, JS, and locale data.
 *
 * @param webview The webview.
 * @param resourceRoot The extension's `resources` folder
 * @param entry Name of the bundle in `resources/dist`, without its extension.
 * @param css Stylesheets in `resources/media`.
 * @param locales Translations by locale domain.
 * @returns The webview HTML.
 */
export function getWebviewHtml(
  webview: vscode.Webview,
  resourceRoot: vscode.Uri,
  entry: string,
  css: string[],
  locales: Record<string, unknown> = {}
): string {
  const uri = (...segments: string[]) =>
    webview.asWebviewUri(vscode.Uri.joinPath(resourceRoot, ...segments)).toString();

  const stylesheets = css.map((file) => `<link rel="stylesheet" href="${uri('media', file)}" />`);
  const localeScripts = Object.entries(locales).map(
    ([domain, messages]) =>
      `<script data-locale data-domain="${domain}" type="application/json">${JSON.stringify(messages).replace(/</g, '\\u003c')}</script>`
  );

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    ${stylesheets.join('\n    ')}
  </head>
  <body>
    <div id="app" data-resource-base="${uri()}"></div>
    ${localeScripts.join('\n    ')}
    <script type="module" src="${uri('dist', `${entry}.js`)}"></script>
  </body>
</html>`;
}
