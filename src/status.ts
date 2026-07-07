// Copyright (c) 2026 Damien Ciabrini
// This file is part of ngdevkit-vscode, released under the GNU Lesser
// General Public License version 3 or later. See COPYING.LESSER.

import * as vscode from 'vscode';
import { Runner } from './runner';

export class StatusBar implements vscode.Disposable {
    private readonly build: vscode.StatusBarItem;
    private readonly run: vscode.StatusBarItem;
    private readonly target: vscode.StatusBarItem;
    private readonly listener: vscode.Disposable;
    private visible = false;

    constructor(runner: Runner) {
        this.build = vscode.window.createStatusBarItem(
            'ngdevkit.build', vscode.StatusBarAlignment.Left, 51);
        this.build.name = 'ngdevkit: Build';
        this.build.text = '$(tools) Build';
        this.build.tooltip = 'ngdevkit: Build the ROM cartridge';
        this.build.command = 'ngdevkit.build';

        this.run = vscode.window.createStatusBarItem(
            'ngdevkit.run', vscode.StatusBarAlignment.Left, 50);
        this.run.name = 'ngdevkit: Run';
        this.run.text = '$(play) Run';
        this.run.tooltip = 'ngdevkit: Run the cartridge in the selected emulator';
        this.run.command = 'ngdevkit.run';

        this.target = vscode.window.createStatusBarItem(
            'ngdevkit.target', vscode.StatusBarAlignment.Left, 49);
        this.target.name = 'ngdevkit: Run Target';
        this.target.tooltip = 'ngdevkit: Select cartridge, emulator and system';
        this.target.command = 'ngdevkit.selectRunTarget';

        this.listener = runner.onDidChangeRunTarget(() => this.update(runner));
        this.update(runner);
    }

    private update(runner: Runner): void {
        this.target.text = `$(game) ${runner.describeRunTarget()}`;
        if (this.visible) {
            this.show();
        }
    }

    show(): void {
        this.visible = true;
        this.build.show();
        this.run.show();
        this.target.show();
    }

    hide(): void {
        this.visible = false;
        this.build.hide();
        this.run.hide();
        this.target.hide();
    }

    dispose(): void {
        this.listener.dispose();
        this.build.dispose();
        this.run.dispose();
        this.target.dispose();
    }
}
