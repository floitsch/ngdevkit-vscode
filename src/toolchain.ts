// Copyright (c) 2026 Damien Ciabrini
// This file is part of ngdevkit-vscode, released under the GNU Lesser
// General Public License version 3 or later. See COPYING.LESSER.

import { execFile } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

export type Env = { [key: string]: string };

// Process environment with the configured devkit prefix applied: the
// prefix' bin/ is prepended to PATH and its pkgconfig directories to
// PKG_CONFIG_PATH. All ngdevkit commands (tasks, doctor checks) run
// with this environment, so a devkit extracted from a nightly tarball
// works without any shell setup.
export function devkitEnv(): Env {
    const env: Env = {};
    for (const [key, value] of Object.entries(process.env)) {
        if (value !== undefined) {
            env[key] = value;
        }
    }
    const prefix = vscode.workspace
        .getConfiguration('ngdevkit')
        .get<string>('devkitPath', '')
        .trim();
    if (prefix) {
        env['PATH'] = path.join(prefix, 'bin') + path.delimiter + (env['PATH'] ?? '');
        const pkgconfig = [
            path.join(prefix, 'lib', 'pkgconfig'),
            path.join(prefix, 'share', 'pkgconfig'),
        ];
        if (env['PKG_CONFIG_PATH']) {
            pkgconfig.push(env['PKG_CONFIG_PATH']);
        }
        env['PKG_CONFIG_PATH'] = pkgconfig.join(path.delimiter);
    }
    return env;
}

// Locate an executable in the environment's PATH.
export function findTool(name: string, env: Env): string | undefined {
    const exts = process.platform === 'win32' ? ['.exe', '.cmd', '.bat', ''] : [''];
    for (const dir of (env['PATH'] ?? '').split(path.delimiter)) {
        if (!dir) {
            continue;
        }
        for (const ext of exts) {
            const candidate = path.join(dir, name + ext);
            try {
                fs.accessSync(candidate, fs.constants.X_OK);
                if (fs.statSync(candidate).isFile()) {
                    return candidate;
                }
            } catch {
                // not here, keep looking
            }
        }
    }
    return undefined;
}

export interface CommandResult {
    code: number;
    stdout: string;
    stderr: string;
}

export function runCommand(
    command: string,
    args: string[],
    env: Env,
    timeoutMs = 15000,
): Promise<CommandResult> {
    return new Promise((resolve) => {
        execFile(command, args, { env, timeout: timeoutMs }, (error, stdout, stderr) => {
            let code = 0;
            if (error) {
                code = typeof error.code === 'number' ? error.code : 1;
            }
            resolve({ code, stdout: stdout ?? '', stderr: stderr ?? '' });
        });
    });
}

// The workspace folder ngdevkit commands operate on: the first folder
// that looks like an ngdevkit project, or the first folder otherwise.
export async function ngdevkitFolder(): Promise<vscode.WorkspaceFolder | undefined> {
    const folders = vscode.workspace.workspaceFolders;
    if (!folders || folders.length === 0) {
        return undefined;
    }
    for (const folder of folders) {
        if (await isNgdevkitProject(folder)) {
            return folder;
        }
    }
    return folders[0];
}

export async function isNgdevkitProject(folder: vscode.WorkspaceFolder): Promise<boolean> {
    const root = folder.uri.fsPath;
    for (const marker of ['cmake/NGDevKit.cmake', 'cmake/NGDevKitProject.cmake']) {
        if (fs.existsSync(path.join(root, marker))) {
            return true;
        }
    }
    try {
        const cmakelists = await fs.promises.readFile(
            path.join(root, 'CMakeLists.txt'),
            'utf8',
        );
        return cmakelists.toLowerCase().includes('ngdevkit');
    } catch {
        return false;
    }
}
