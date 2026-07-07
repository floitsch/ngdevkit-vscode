// Copyright (c) 2026 Damien Ciabrini
// This file is part of ngdevkit-vscode, released under the GNU Lesser
// General Public License version 3 or later. See COPYING.LESSER.

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { findCartridgeTargets } from './cartridges';
import { devkitEnv, findTool, ngdevkitFolder } from './toolchain';

export type Emulator = 'gngeo' | 'mame';
export type NeoSystem = 'aes' | 'mvs';

const CARTRIDGE_KEY = 'ngdevkit.cartridge';
const EMULATOR_KEY = 'ngdevkit.emulator';
const SYSTEM_KEY = 'ngdevkit.system';

function executeTask(task: vscode.Task): Promise<number> {
    return new Promise((resolve) => {
        vscode.tasks.executeTask(task).then((execution) => {
            const listener = vscode.tasks.onDidEndTaskProcess((event) => {
                if (event.execution === execution) {
                    listener.dispose();
                    resolve(event.exitCode ?? -1);
                }
            });
        }, () => resolve(-1));
    });
}

export class Runner {
    private readonly changeEmitter = new vscode.EventEmitter<void>();
    readonly onDidChangeRunTarget = this.changeEmitter.event;

    constructor(private readonly context: vscode.ExtensionContext) {}

    private get config(): vscode.WorkspaceConfiguration {
        return vscode.workspace.getConfiguration('ngdevkit');
    }

    private buildDir(folder: vscode.WorkspaceFolder): string {
        return path.join(folder.uri.fsPath, this.config.get<string>('buildDirectory', 'build'));
    }

    private cmakeTask(
        folder: vscode.WorkspaceFolder,
        name: string,
        args: string[],
    ): vscode.Task {
        const execution = new vscode.ShellExecution(
            this.config.get<string>('cmakePath', 'cmake'),
            args,
            { cwd: folder.uri.fsPath, env: devkitEnv() },
        );
        const task = new vscode.Task(
            { type: 'ngdevkit', task: name },
            folder,
            name,
            'ngdevkit',
            execution,
            '$ngdevkit-gcc',
        );
        task.group = vscode.TaskGroup.Build;
        task.presentationOptions = {
            reveal: vscode.TaskRevealKind.Always,
            clear: true,
            showReuseMessage: false,
        };
        return task;
    }

    // --- run target selection ---------------------------------------------

    getEmulator(): Emulator {
        const stored = this.context.workspaceState.get<Emulator>(EMULATOR_KEY);
        if (stored) {
            return stored;
        }
        // GnGeo is ngdevkit's own emulator, but it is packaged separately
        // and often absent; fall back to MAME then.
        return findTool('ngdevkit-gngeo', devkitEnv()) ? 'gngeo' : 'mame';
    }

    getSystem(): NeoSystem {
        return this.context.workspaceState.get<NeoSystem>(SYSTEM_KEY) ?? 'aes';
    }

    getCartridge(): string | undefined {
        return this.context.workspaceState.get<string>(CARTRIDGE_KEY);
    }

    describeRunTarget(): string {
        const emulator = this.getEmulator() === 'gngeo' ? 'GnGeo' : 'MAME';
        const system = this.getSystem().toUpperCase();
        const cartridge = this.getCartridge();
        return cartridge
            ? `${cartridge} | ${emulator} ${system}`
            : `${emulator} ${system}`;
    }

    async selectRunTarget(): Promise<boolean> {
        const folder = await ngdevkitFolder();
        if (!folder) {
            vscode.window.showErrorMessage('ngdevkit: open an ngdevkit project folder first.');
            return false;
        }

        const cartridges = await findCartridgeTargets(folder);
        let cartridge = this.getCartridge();
        if (cartridges.length === 0) {
            vscode.window.showErrorMessage(
                'ngdevkit: no ngdevkit_cartridge() found in the workspace\'s CMakeLists.txt files.',
            );
            return false;
        } else if (cartridges.length === 1) {
            cartridge = cartridges[0];
        } else {
            const picked = await vscode.window.showQuickPick(cartridges, {
                title: 'ngdevkit: Select Cartridge',
                placeHolder: cartridge,
            });
            if (!picked) {
                return false;
            }
            cartridge = picked;
        }

        const env = devkitEnv();
        const emulatorItems: (vscode.QuickPickItem & { emulator: Emulator })[] = [
            {
                emulator: 'gngeo',
                label: 'GnGeo',
                description: 'ngdevkit\'s emulator, with GLSL shaders',
                detail: findTool('ngdevkit-gngeo', env)
                    ? undefined : 'warning: ngdevkit-gngeo not found in PATH',
            },
            {
                emulator: 'mame',
                label: 'MAME',
                description: 'more accurate emulation',
                detail: findTool('mame', env) ? undefined : 'warning: mame not found in PATH',
            },
        ];
        if (this.getEmulator() === 'mame') {
            emulatorItems.reverse();
        }
        const emulator = await vscode.window.showQuickPick(emulatorItems, {
            title: 'ngdevkit: Select Emulator',
        });
        if (!emulator) {
            return false;
        }

        const systemItems: (vscode.QuickPickItem & { system: NeoSystem })[] = [
            { system: 'aes', label: 'AES', description: 'home console' },
            { system: 'mvs', label: 'MVS', description: 'arcade cabinet' },
        ];
        if (this.getSystem() === 'mvs') {
            systemItems.reverse();
        }
        const system = await vscode.window.showQuickPick(systemItems, {
            title: 'ngdevkit: Select System',
        });
        if (!system) {
            return false;
        }

        await this.context.workspaceState.update(CARTRIDGE_KEY, cartridge);
        await this.context.workspaceState.update(EMULATOR_KEY, emulator.emulator);
        await this.context.workspaceState.update(SYSTEM_KEY, system.system);
        this.changeEmitter.fire();
        return true;
    }

    // --- cmake driving ------------------------------------------------------

    async configure(): Promise<number> {
        const folder = await ngdevkitFolder();
        if (!folder) {
            vscode.window.showErrorMessage('ngdevkit: open an ngdevkit project folder first.');
            return -1;
        }
        const args = ['-S', '.', '-B', this.buildDir(folder),
            '-DCMAKE_EXPORT_COMPILE_COMMANDS=ON'];
        const generator = this.config.get<string>('generator', '').trim();
        if (generator) {
            args.push('-G', generator);
        }
        args.push(...this.config.get<string[]>('configureArgs', []));
        return executeTask(this.cmakeTask(folder, 'configure', args));
    }

    private async ensureConfigured(folder: vscode.WorkspaceFolder): Promise<number> {
        if (fs.existsSync(path.join(this.buildDir(folder), 'CMakeCache.txt'))) {
            return 0;
        }
        return this.configure();
    }

    async build(): Promise<number> {
        const folder = await ngdevkitFolder();
        if (!folder) {
            vscode.window.showErrorMessage('ngdevkit: open an ngdevkit project folder first.');
            return -1;
        }
        const configured = await this.ensureConfigured(folder);
        if (configured !== 0) {
            return configured;
        }
        return executeTask(this.cmakeTask(folder, 'build',
            ['--build', this.buildDir(folder), '--parallel', String(os.cpus().length)]));
    }

    async run(): Promise<void> {
        const folder = await ngdevkitFolder();
        if (!folder) {
            vscode.window.showErrorMessage('ngdevkit: open an ngdevkit project folder first.');
            return;
        }

        // make sure a valid cartridge is selected
        const cartridges = await findCartridgeTargets(folder);
        if (cartridges.length === 0) {
            vscode.window.showErrorMessage(
                'ngdevkit: no ngdevkit_cartridge() found in the workspace\'s CMakeLists.txt files.',
            );
            return;
        }
        let cartridge = this.getCartridge();
        if (!cartridge || !cartridges.includes(cartridge)) {
            if (cartridges.length === 1) {
                cartridge = cartridges[0];
                await this.context.workspaceState.update(CARTRIDGE_KEY, cartridge);
                this.changeEmitter.fire();
            } else {
                if (!await this.selectRunTarget()) {
                    return;
                }
                cartridge = this.getCartridge();
            }
        }

        const configured = await this.ensureConfigured(folder);
        if (configured !== 0) {
            return;
        }
        // the emulator targets depend on the cartridge target, so this
        // builds the ROM first when needed
        const suffix = this.getSystem() === 'mvs' ? '-mvs' : '';
        const target = `${cartridge}-${this.getEmulator()}${suffix}`;
        await executeTask(this.cmakeTask(folder, `run ${target}`,
            ['--build', this.buildDir(folder), '--parallel', String(os.cpus().length),
                '--target', target]));
    }

    async clean(): Promise<number> {
        const folder = await ngdevkitFolder();
        if (!folder) {
            vscode.window.showErrorMessage('ngdevkit: open an ngdevkit project folder first.');
            return -1;
        }
        if (!fs.existsSync(path.join(this.buildDir(folder), 'CMakeCache.txt'))) {
            return 0;
        }
        return executeTask(this.cmakeTask(folder, 'clean',
            ['--build', this.buildDir(folder), '--target', 'clean']));
    }
}
