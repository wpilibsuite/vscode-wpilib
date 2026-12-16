'use strict';

import * as path from 'path';
import * as vscode from 'vscode';
import { loadLocaleFile } from '../locale';
import { getWebviewHtml } from './webviewHtml';

export abstract class WebViewBase<TMessage = unknown> {
  protected webview?: vscode.WebviewPanel;
  protected disposables: vscode.Disposable[] = [];

  constructor(
    protected readonly viewType: string,
    protected readonly title: string,
    protected readonly resourceRoot: string,
    private readonly entry: string,
    private readonly localeDomains: string[] = []
  ) {}

  protected abstract onMessage(message: TMessage): void | Promise<void>;

  public displayWebView(
    showOptions: vscode.ViewColumn | { preserveFocus: boolean; viewColumn: vscode.ViewColumn },
    reveal?: boolean,
    options?: vscode.WebviewPanelOptions & vscode.WebviewOptions
  ): void {
    if (!this.webview) {
      this.webview = vscode.window.createWebviewPanel(this.viewType, this.title, showOptions, {
        enableScripts: true,
        retainContextWhenHidden: true,
        ...(options || {}),
        localResourceRoots: [vscode.Uri.file(this.resourceRoot)],
      });

      this.webview.iconPath = vscode.Uri.file(path.join(this.resourceRoot, 'wpilib-icon-128.png'));
      this.webview.webview.html = getWebviewHtml(
        this.webview.webview,
        vscode.Uri.file(this.resourceRoot),
        this.entry,
        ['icons.css', 'vscode-elements.css', 'main.css'],
        Object.fromEntries(this.localeDomains.map((domain) => [domain, loadLocaleFile(domain)]))
      );

      this.webview.webview.onDidReceiveMessage((message: TMessage) => this.onMessage(message));
      this.webview.onDidDispose(() => (this.webview = undefined));
    }

    if (reveal) {
      this.webview.reveal();
    }
  }

  public dispose(): void {
    this.webview?.dispose();
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
