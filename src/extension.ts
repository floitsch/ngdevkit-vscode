// Copyright (c) 2026 Damien Ciabrini
// This file is part of ngdevkit-vscode, released under the GNU Lesser
// General Public License version 3 or later. See COPYING.LESSER.

import * as vscode from 'vscode';
import { doctor } from './doctor';
import { Runner } from './runner';
import { newProject } from './scaffold';
import { StatusBar } from './status';
import { isNgdevkitProject } from './toolchain';

export function activate(context: vscode.ExtensionContext): void {
    const channel = vscode.window.createOutputChannel('ngdevkit');
    const runner = new Runner(context);
    const statusBar = new StatusBar(runner);

    context.subscriptions.push(
        channel,
        statusBar,
        vscode.commands.registerCommand('ngdevkit.newProject', () => newProject(context)),
        vscode.commands.registerCommand('ngdevkit.doctor', () => doctor(channel)),
        vscode.commands.registerCommand('ngdevkit.configure', () => runner.configure()),
        vscode.commands.registerCommand('ngdevkit.build', () => runner.build()),
        vscode.commands.registerCommand('ngdevkit.run', () => runner.run()),
        vscode.commands.registerCommand('ngdevkit.selectRunTarget', () => runner.selectRunTarget()),
        vscode.commands.registerCommand('ngdevkit.clean', () => runner.clean()),
    );

    const updateStatusBarVisibility = async (): Promise<void> => {
        for (const folder of vscode.workspace.workspaceFolders ?? []) {
            if (await isNgdevkitProject(folder)) {
                statusBar.show();
                return;
            }
        }
        statusBar.hide();
    };
    context.subscriptions.push(
        vscode.workspace.onDidChangeWorkspaceFolders(updateStatusBarVisibility),
    );
    void updateStatusBarVisibility();
}

export function deactivate(): void {}
