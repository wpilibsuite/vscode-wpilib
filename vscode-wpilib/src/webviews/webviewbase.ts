'use strict';

import { readFile } from 'fs/promises';
import * as path from 'path';
import * as vscode from 'vscode';
import { extensionContext } from '../utilities';
import { logger } from '../logger';

export abstract class WebViewBase {
  protected html: string = '';
  protected webview?: vscode.WebviewPanel;
  protected disposables: vscode.Disposable[] = [];
  protected viewType: string;
  protected title: string;
  protected resourceRoot: string;
  protected scriptPath?: string = undefined;

  protected constructor(viewType: string, title: string, resourceRoot: string) {
    this.viewType = viewType;
    this.title = title;
    this.resourceRoot = resourceRoot;
  }

  public async loadWebpage(htmlPath: string, scriptPath?: string): Promise<void> {
    try {
      this.html = await readFile(htmlPath, 'utf8');
    } catch (err) {
      logger.error('Failed to read HTML file', err);
      return;
    }

    if (scriptPath) {
      this.scriptPath = scriptPath;
    }

    this.html = this.html.replace(
      '</head>',
      `<link rel="stylesheet" href="replaceresource/resources/media/icons.css" />
      <link rel="stylesheet" href="replaceresource/resources/media/vscode-elements.css" />
      <link rel="stylesheet" href="replaceresource/resources/media/main.css" /></head>
      `
    );
  }

  private replaceResources(webview: vscode.Webview) {
    // Add CSS for main.css
    const cssUri = webview.asWebviewUri(
      vscode.Uri.file(path.join(extensionContext.extensionPath, 'resources', 'media', 'main.css'))
    );
    // Add CSS for vscode-elements.css
    const elementsCssUri = webview.asWebviewUri(
      vscode.Uri.file(
        path.join(extensionContext.extensionPath, 'resources', 'media', 'vscode-elements.css')
      )
    );
    // Add CSS for icons.css
    const iconsCssUri = webview.asWebviewUri(
      vscode.Uri.file(path.join(extensionContext.extensionPath, 'resources', 'media', 'icons.css'))
    );
    // Update the CSS paths with the webview URI
    this.html = this.html.replace('replaceresource/media/main.css', cssUri.toString());
    this.html = this.html.replace(
      'replaceresource/media/vscode-elements.css',
      elementsCssUri.toString()
    );
    this.html = this.html.replace('replaceresource/media/icons.css', iconsCssUri.toString());

    // Inject the active localization bundle so webview scripts can configure
    // @vscode/l10n with it (vscode.l10n.t itself is only available in the host).
    // Escape '<' so bundle contents cannot break out of the script tag.
    const l10nBundle = JSON.stringify(vscode.l10n.bundle ?? {}).replace(/</g, '\\u003c');
    this.html += `\r\n<script>window.__wpilibL10nBundle = ${l10nBundle};</script>\r\n`;

    // Add script path if provided
    if (this.scriptPath) {
      this.html += this.getScriptTag(this.scriptPath, webview);
    }

    // Replace resource paths
    const onDiskPath = vscode.Uri.file(extensionContext.extensionPath);
    const replacePath = webview.asWebviewUri(onDiskPath);
    this.html = this.html.replace(/replaceresource/g, replacePath.toString());
  }

  public displayWebView(
    showOptions: vscode.ViewColumn | { preserveFocus: boolean; viewColumn: vscode.ViewColumn },
    reveal?: boolean,
    options?: vscode.WebviewPanelOptions & vscode.WebviewOptions
  ) {
    if (!this.webview) {
      this.webview = vscode.window.createWebviewPanel(this.viewType, this.title, showOptions, {
        enableScripts: true,
        retainContextWhenHidden: true,
        ...(options || {}),
        localResourceRoots: [
          vscode.Uri.file(extensionContext.extensionPath),
          vscode.Uri.file(path.join(extensionContext.extensionPath, 'resources', 'media')),
        ],
      });
      this.webview.iconPath = vscode.Uri.file(path.join(this.resourceRoot, 'wpilib-icon-128.png'));
      this.replaceResources(this.webview.webview);
      this.webview.webview.html = this.html;
      this.webview.onDidDispose(() => {
        this.webview = undefined;
      });
    }
    if (reveal) {
      this.webview.reveal();
    }
  }

  public dispose() {
    this.webview?.dispose();
    for (const d of this.disposables) {
      d.dispose();
    }
  }

  private getScriptTag(scriptPath: string, webview: vscode.Webview) {
    let html = '';
    const scriptOnDisk = vscode.Uri.file(scriptPath);
    // get the special URI to use with the webview
    const scriptResourcePath = webview.asWebviewUri(scriptOnDisk);
    html += '\r\n<script src="';
    html += scriptResourcePath.toString();
    html += '">\r\n';
    html += '\r\n</script>\r\n';
    return html;
  }
}
