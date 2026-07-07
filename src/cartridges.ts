// Copyright (c) 2026 Damien Ciabrini
// This file is part of ngdevkit-vscode, released under the GNU Lesser
// General Public License version 3 or later. See COPYING.LESSER.

import * as path from 'path';
import * as vscode from 'vscode';

// Every ngdevkit_cartridge() call creates an aggregate target plus the
// emulator run targets <name>-gngeo[-mvs] and <name>-mame[-mvs], where
// <name> is the NAME argument or the containing directory's name.
// Discover those names by scanning the workspace's CMakeLists.txt files;
// this works for scaffolded projects as well as the examples repository.
export async function findCartridgeTargets(folder: vscode.WorkspaceFolder): Promise<string[]> {
    const files = await vscode.workspace.findFiles(
        new vscode.RelativePattern(folder, '**/CMakeLists.txt'),
        '**/{build,node_modules,.git}/**',
    );
    const targets = new Set<string>();
    for (const file of files) {
        const text = Buffer.from(await vscode.workspace.fs.readFile(file)).toString('utf8');
        for (const match of text.matchAll(/^[ \t]*ngdevkit_cartridge[ \t]*\(([^)]*)\)/gms)) {
            const nameArg = match[1].match(/\bNAME[ \t\r\n]+([A-Za-z0-9_.+-]+)/);
            if (nameArg) {
                targets.add(nameArg[1]);
            } else {
                targets.add(path.basename(path.dirname(file.fsPath)));
            }
        }
    }
    return [...targets].sort();
}
