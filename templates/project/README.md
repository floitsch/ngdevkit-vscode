# @NGDK_TITLE@

A Neo-Geo cartridge built with [ngdevkit](https://github.com/dciabrin/ngdevkit).

## Building

Make sure ngdevkit is installed and available (either in your `PATH` and
`PKG_CONFIG_PATH`, or configured via the `ngdevkit.devkitPath` setting in
VS Code). Then:

    cmake -B build
    cmake --build build

The cartridge is assembled in `build/rom/@NGDK_GAMEROM@.zip`, together with
the emulator hash files and the open source BIOS.

## Running

    cmake --build build --target @NGDK_PROJECT@-mame       # MAME, AES mode
    cmake --build build --target @NGDK_PROJECT@-mame-mvs   # MAME, MVS mode
    cmake --build build --target @NGDK_PROJECT@-gngeo      # GnGeo, AES mode
    cmake --build build --target @NGDK_PROJECT@-gngeo-mvs  # GnGeo, MVS mode

In VS Code, use the ngdevkit status bar buttons or the `ngdevkit: Build`
and `ngdevkit: Run in Emulator` commands.

## Project layout

- `main.c` — the m68k program
- `CMakeLists.txt` — cartridge definition (ROM name, title, sources)
- `cmake/` — ngdevkit build rules (`ngdevkit_elf`, `ngdevkit_cartridge`, ...)
- `ngdevkit-assets/` — shared assets: text tiles, logo and base sound driver
