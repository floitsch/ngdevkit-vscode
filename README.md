# ngdevkit for VS Code

Develop Neo-Geo ROMs with [ngdevkit](https://github.com/dciabrin/ngdevkit),
the open source SDK for the Neo-Geo AES and MVS hardware, straight from
VS Code.

## Features

- **ngdevkit: New Project...** — scaffold a standalone, CMake-based
  Neo-Geo cartridge project: a hello-world `main.c`, the ngdevkit build
  rules (`ngdevkit_elf`, `ngdevkit_cartridge`, asset conversion helpers),
  the shared assets (text tiles, logo, base sound driver) and a `.vscode`
  configuration with working cross-compile IntelliSense (clangd or the
  Microsoft C/C++ extension).
- **ngdevkit: Doctor - Check Toolchain** — verify that the devkit and all
  host tools are installed: m68k and z80 toolchains, `ngdevkit.pc`,
  Python with Pillow and ruamel.yaml, the asset tools, ImageMagick, and
  the emulators.
- **ngdevkit: Build** — configure and build the cartridge with CMake,
  with compiler errors reported in the Problems panel.
- **ngdevkit: Run in Emulator** — run the cartridge in GnGeo or MAME, in
  AES (home console) or MVS (arcade) mode, using the project's emulator
  run targets. **ngdevkit: Select Run Target** picks the cartridge,
  emulator and system; the choice is shown in the status bar.
- Status bar buttons for build, run and run-target selection whenever an
  ngdevkit project is open. Works with scaffolded projects and with the
  [ngdevkit-examples](https://github.com/dciabrin/ngdevkit-examples)
  repository (CMake build).

## Requirements

- [ngdevkit](https://github.com/dciabrin/ngdevkit#installing-pre-built-binary-packages),
  installed from the PPA/COPR/Homebrew packages or extracted from a
  nightly tarball.
- CMake 3.21+ (and optionally Ninja).
- Python 3 with the `Pillow` and `ruamel.yaml` packages, ImageMagick,
  and `sox` when converting audio samples.
- An emulator: `ngdevkit-gngeo` and/or [MAME](https://www.mamedev.org).

If the devkit is not in your `PATH` (for example a nightly tarball
extracted to `~/opt/ngdevkit`, or a source build installed to a custom
prefix), set the **`ngdevkit.devkitPath`** setting to the install prefix:
the extension adds `<prefix>/bin` to `PATH` and `<prefix>/{lib,share}/pkgconfig`
to `PKG_CONFIG_PATH` for everything it runs.

Run **ngdevkit: Doctor - Check Toolchain** to verify the setup.

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `ngdevkit.devkitPath` | `""` | Install prefix of ngdevkit, for installs not in `PATH`. |
| `ngdevkit.buildDirectory` | `build` | CMake build directory, relative to the workspace folder. |
| `ngdevkit.cmakePath` | `cmake` | Path to the cmake executable. |
| `ngdevkit.generator` | `""` | CMake generator, e.g. `Ninja`. Empty uses CMake's default. |
| `ngdevkit.configureArgs` | `[]` | Extra CMake configure arguments, e.g. `-DAES_BIOS=...`. |

## Platform support

Linux and macOS. Windows (MSYS2/ucrt64) support is planned.

## Roadmap

- Source-level debugging: build, launch GnGeo in debug mode and attach
  `m68k-neogeo-elf-gdb` with one keypress — plus palette/VRAM inspectors.
- Asset tooling: preview tiles, palettes and ADPCM samples; validate
  images before conversion.
- Windows (MSYS2) support.

## Development

```sh
npm install
npm run compile
```

Then launch the extension with F5 ("Run Extension") from VS Code.

## License

LGPL-3.0-or-later, like ngdevkit itself. See [COPYING.LESSER](COPYING.LESSER).
The project template bundles build rules and assets from
[ngdevkit-examples](https://github.com/dciabrin/ngdevkit-examples); see
`templates/ngdevkit-assets/*/LICENSES.md` for the asset licenses.
