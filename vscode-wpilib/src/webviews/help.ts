'use strict';
import * as vscode from 'vscode';
import { HelpMessage } from './types/help';
import { WebViewBase } from './webviewbase';

export class Help extends WebViewBase<HelpMessage> {
  constructor(resourceRoot: string) {
    super('wpilibhelp', vscode.l10n.t('WPILib Help'), resourceRoot, 'help');

    this.disposables.push(
      vscode.commands.registerCommand('wpilibcore.help', () => {
        this.displayHelp();
      })
    );
  }

  public displayHelp() {
    this.displayWebView(vscode.ViewColumn.Active, true);
  }

  protected onMessage(message: HelpMessage) {
    switch (message.command) {
      case 'openCommandPalette':
        vscode.commands.executeCommand('workbench.action.quickOpen', '>WPILib ');
        break;
      case 'openDocumentation':
        vscode.commands.executeCommand(
          'vscode.open',
          vscode.Uri.parse('https://docs.wpilib.org/en/latest')
        );
        break;
    }
  }
}
