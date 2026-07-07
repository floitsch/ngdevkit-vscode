// Copyright (c) 2026 Damien Ciabrini
// This file is part of ngdevkit-vscode, released under the GNU Lesser
// General Public License version 3 or later. See COPYING.LESSER.

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';

// Placeholders substituted in the text files of templates/project/.
interface ProjectParams {
    name: string;    // CMake project and target name
    gamerom: string; // MAME-style ROM name, at most 8 characters
    title: string;   // cartridge title shown by emulators
}

function deriveGamerom(name: string): string {
    const rom = name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8);
    return rom || 'mygame';
}

async function promptParams(): Promise<ProjectParams | undefined> {
    const name = await vscode.window.showInputBox({
        title: 'ngdevkit: New Project (1/3)',
        prompt: 'Project name (directory and CMake target name)',
        placeHolder: 'my-game',
        validateInput: (value) =>
            /^[A-Za-z][A-Za-z0-9_-]*$/.test(value)
                ? undefined
                : 'Use letters, digits, "-" and "_", starting with a letter',
    });
    if (!name) {
        return undefined;
    }
    const gamerom = await vscode.window.showInputBox({
        title: 'ngdevkit: New Project (2/3)',
        prompt: 'ROM name (MAME convention: at most 8 characters, [a-z0-9_])',
        value: deriveGamerom(name),
        validateInput: (value) =>
            /^[a-z0-9_]{1,8}$/.test(value)
                ? undefined
                : 'At most 8 characters from [a-z0-9_]',
    });
    if (!gamerom) {
        return undefined;
    }
    const title = await vscode.window.showInputBox({
        title: 'ngdevkit: New Project (3/3)',
        prompt: 'Cartridge title, shown by emulators',
        value: name,
        validateInput: (value) => {
            if (value.length === 0 || value.length > 32) {
                return 'Between 1 and 32 characters';
            }
            if (!/^[\x20-\x7e]+$/.test(value) || value.includes('"') || value.includes('\\')) {
                return 'Printable ASCII, without \'"\' and \'\\\'';
            }
            return undefined;
        },
    });
    if (!title) {
        return undefined;
    }
    return { name, gamerom, title };
}

function substitute(text: string, params: ProjectParams): string {
    return text
        .replaceAll('@NGDK_PROJECT@', params.name)
        .replaceAll('@NGDK_GAMEROM@', params.gamerom)
        .replaceAll('@NGDK_TITLE@', params.title);
}

async function copyTemplates(
    templatesDir: string,
    target: string,
    params: ProjectParams,
): Promise<void> {
    await fs.promises.mkdir(target, { recursive: true });

    // project files, with placeholder substitution in every text file
    const projectDir = path.join(templatesDir, 'project');
    for (const file of await fs.promises.readdir(projectDir)) {
        if (file === '_vscode' || file === '_gitignore') {
            continue;
        }
        const text = await fs.promises.readFile(path.join(projectDir, file), 'utf8');
        await fs.promises.writeFile(path.join(target, file), substitute(text, params));
    }
    await fs.promises.cp(path.join(projectDir, '_vscode'), path.join(target, '.vscode'),
        { recursive: true });
    await fs.promises.copyFile(path.join(projectDir, '_gitignore'),
        path.join(target, '.gitignore'));

    // build rules and shared assets, copied verbatim
    await fs.promises.cp(path.join(templatesDir, 'cmake'), path.join(target, 'cmake'),
        { recursive: true });
    await fs.promises.cp(path.join(templatesDir, 'ngdevkit-assets'),
        path.join(target, 'ngdevkit-assets'), { recursive: true });
}

export async function newProject(context: vscode.ExtensionContext): Promise<void> {
    const params = await promptParams();
    if (!params) {
        return;
    }

    const defaultParent =
        vscode.workspace.workspaceFolders?.[0]?.uri ?? vscode.Uri.file(os.homedir());
    const parent = await vscode.window.showOpenDialog({
        title: `Select the folder that will contain "${params.name}"`,
        openLabel: 'Create Project Here',
        canSelectFiles: false,
        canSelectFolders: true,
        canSelectMany: false,
        defaultUri: defaultParent,
    });
    if (!parent || parent.length === 0) {
        return;
    }

    const target = path.join(parent[0].fsPath, params.name);
    if (fs.existsSync(target)) {
        vscode.window.showErrorMessage(`ngdevkit: "${target}" already exists.`);
        return;
    }

    try {
        await copyTemplates(context.asAbsolutePath('templates'), target, params);
    } catch (error) {
        vscode.window.showErrorMessage(`ngdevkit: creating the project failed: ${error}`);
        return;
    }

    const targetUri = vscode.Uri.file(target);
    const hasWorkspace = (vscode.workspace.workspaceFolders?.length ?? 0) > 0;
    const choice = await vscode.window.showInformationMessage(
        `Created ngdevkit project "${params.name}".`,
        'Open Project',
        'Open in New Window',
    );
    if (choice === 'Open Project') {
        await vscode.commands.executeCommand('vscode.openFolder', targetUri,
            { forceNewWindow: hasWorkspace });
    } else if (choice === 'Open in New Window') {
        await vscode.commands.executeCommand('vscode.openFolder', targetUri,
            { forceNewWindow: true });
    }
}
