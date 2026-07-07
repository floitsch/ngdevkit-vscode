// Copyright (c) 2026 Damien Ciabrini
// This file is part of ngdevkit-vscode, released under the GNU Lesser
// General Public License version 3 or later. See COPYING.LESSER.

import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { devkitEnv, Env, findTool, runCommand } from './toolchain';

type Status = 'ok' | 'warn' | 'fail';

interface CheckResult {
    status: Status;
    label: string;
    detail: string;
}

function ok(label: string, detail: string): CheckResult {
    return { status: 'ok', label, detail };
}

function warn(label: string, detail: string): CheckResult {
    return { status: 'warn', label, detail };
}

function fail(label: string, detail: string): CheckResult {
    return { status: 'fail', label, detail };
}

function firstLine(text: string): string {
    return text.split('\n')[0].trim();
}

async function checkCMake(env: Env): Promise<CheckResult> {
    const cmake = vscode.workspace.getConfiguration('ngdevkit').get<string>('cmakePath', 'cmake');
    const result = await runCommand(cmake, ['--version'], env);
    if (result.code !== 0) {
        return fail('cmake', 'not found - install CMake 3.21 or newer');
    }
    const match = result.stdout.match(/cmake version (\d+)\.(\d+)/);
    if (match) {
        const [major, minor] = [parseInt(match[1], 10), parseInt(match[2], 10)];
        if (major < 3 || (major === 3 && minor < 21)) {
            return warn('cmake', `${major}.${minor} found, but 3.21 or newer is required`);
        }
    }
    return ok('cmake', firstLine(result.stdout));
}

async function checkNgdevkitPc(env: Env): Promise<CheckResult> {
    if (!findTool('pkg-config', env)) {
        return fail('pkg-config', 'not found - install pkg-config');
    }
    const result = await runCommand('pkg-config', ['--modversion', 'ngdevkit'], env);
    if (result.code !== 0) {
        return fail(
            'ngdevkit',
            'ngdevkit.pc not found by pkg-config - install ngdevkit, or point the ' +
            '"ngdevkit.devkitPath" setting at its install prefix',
        );
    }
    return ok('ngdevkit', `version ${firstLine(result.stdout)}`);
}

async function checkTool(
    name: string,
    env: Env,
    options: { optional?: boolean; version?: boolean; missing: string },
): Promise<CheckResult> {
    const tool = findTool(name, env);
    if (!tool) {
        return options.optional ? warn(name, options.missing) : fail(name, options.missing);
    }
    if (options.version) {
        const result = await runCommand(tool, ['--version'], env);
        if (result.code === 0) {
            return ok(name, firstLine(result.stdout));
        }
    }
    return ok(name, tool);
}

async function checkPython(env: Env): Promise<CheckResult[]> {
    const python = findTool('python3', env) ?? findTool('python', env);
    if (!python) {
        return [fail('python3', 'not found - the ngdevkit asset tools require Python 3')];
    }
    const results: CheckResult[] = [];
    const version = await runCommand(python, ['--version'], env);
    results.push(ok('python3', `${firstLine(version.stdout || version.stderr)} (${python})`));
    for (const [module, pipName] of [['PIL', 'Pillow'], ['ruamel.yaml', 'ruamel.yaml']]) {
        const probe = await runCommand(python, ['-c', `import ${module}`], env);
        if (probe.code === 0) {
            results.push(ok(`python: ${pipName}`, 'importable'));
        } else {
            results.push(fail(
                `python: ${pipName}`,
                `module not importable - install it with "pip install ${pipName}"`,
            ));
        }
    }
    return results;
}

async function checkAssetTools(env: Env): Promise<CheckResult> {
    // representative check: the tools are installed side by side
    const bindir = await runCommand('pkg-config', ['--variable=bindir', 'ngdevkit'], env);
    if (bindir.code === 0) {
        const tiletool = path.join(firstLine(bindir.stdout), 'tiletool.py');
        if (fs.existsSync(tiletool)) {
            return ok('asset tools', `tiletool.py, paltool.py, ... in ${path.dirname(tiletool)}`);
        }
    }
    const tiletool = findTool('tiletool.py', env);
    if (tiletool) {
        return ok('asset tools', `tiletool.py, paltool.py, ... in ${path.dirname(tiletool)}`);
    }
    return fail('asset tools', 'tiletool.py not found - is ngdevkit fully installed?');
}

const INSTALL_HINTS: { [platform: string]: string } = {
    linux:
        'Install ngdevkit from the PPA (Ubuntu/Debian), COPR (Fedora), or extract a\n' +
        'nightly tarball from https://github.com/dciabrin/ngdevkit/releases/tag/nightly\n' +
        'and set the "ngdevkit.devkitPath" setting to the extracted prefix.',
    darwin:
        'Install ngdevkit with Homebrew:\n' +
        '    brew tap dciabrin/ngdevkit && brew install ngdevkit ngdevkit-gngeo',
};

export async function doctor(channel: vscode.OutputChannel): Promise<void> {
    const env = devkitEnv();
    channel.clear();
    channel.show(true);
    channel.appendLine('ngdevkit doctor');
    channel.appendLine('===============');
    const prefix = vscode.workspace.getConfiguration('ngdevkit').get<string>('devkitPath', '');
    if (prefix.trim()) {
        channel.appendLine(`devkit prefix: ${prefix.trim()} (from ngdevkit.devkitPath)`);
    }
    channel.appendLine('');

    const results: CheckResult[] = [];
    results.push(await checkCMake(env));
    results.push(await checkNgdevkitPc(env));
    results.push(await checkTool('m68k-neogeo-elf-gcc', env, {
        version: true,
        missing: 'm68k cross-compiler not found - is ngdevkit installed and in PATH?',
    }));
    results.push(await checkTool('z80-neogeo-ihx-sdasz80', env, {
        missing: 'z80 assembler not found - needed to build the sound driver',
    }));
    results.push(await checkTool('z80-neogeo-ihx-sdldz80', env, {
        missing: 'z80 linker not found - needed to build the sound driver',
    }));
    results.push(...await checkPython(env));
    results.push(await checkAssetTools(env));
    const magick = findTool('magick', env) ?? findTool('convert', env);
    results.push(magick
        ? ok('ImageMagick', magick)
        : fail('ImageMagick', 'neither "magick" nor "convert" found - needed to build the text tiles'));
    results.push(await checkTool('sox', env, {
        optional: true,
        missing: 'not found - only needed when converting audio samples',
    }));
    results.push(await checkTool('ninja', env, {
        optional: true,
        missing: 'not found - optional, faster CMake builds ' +
            '(set "ngdevkit.generator" to "Ninja" to use it)',
    }));
    results.push(await checkTool('ngdevkit-gngeo', env, {
        optional: true,
        missing: 'not found - the GnGeo run targets will be unavailable',
    }));
    results.push(await checkTool('mame', env, {
        optional: true,
        missing: 'not found - the MAME run targets will not work',
    }));
    results.push(await checkTool('m68k-neogeo-elf-gdb', env, {
        optional: true,
        missing: 'not found - only needed for debugging (not supported yet)',
    }));

    const icons: { [status in Status]: string } = { ok: '[ok]  ', warn: '[warn]', fail: '[FAIL]' };
    for (const result of results) {
        channel.appendLine(`${icons[result.status]} ${result.label}: ${result.detail}`);
    }

    const failures = results.filter((result) => result.status === 'fail').length;
    const warnings = results.filter((result) => result.status === 'warn').length;
    channel.appendLine('');
    if (failures === 0) {
        channel.appendLine(`All required tools found (${warnings} warning(s)).`);
        vscode.window.showInformationMessage('ngdevkit: all required tools found.');
    } else {
        const hint = INSTALL_HINTS[process.platform];
        if (hint) {
            channel.appendLine(hint);
            channel.appendLine('');
        }
        channel.appendLine(`${failures} required tool(s) missing, ${warnings} warning(s).`);
        vscode.window.showWarningMessage(
            `ngdevkit: ${failures} required tool(s) missing - see the ngdevkit output for details.`,
        );
    }
}
