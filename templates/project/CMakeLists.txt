# Neo-Geo cartridge built with ngdevkit, https://github.com/dciabrin/ngdevkit
#
#   cmake -B build
#   cmake --build build                              # build rom/@NGDK_GAMEROM@.zip
#   cmake --build build --target @NGDK_PROJECT@-mame       # run in MAME (AES)
#   cmake --build build --target @NGDK_PROJECT@-mame-mvs   # run in MAME (MVS)
#   cmake --build build --target @NGDK_PROJECT@-gngeo      # run in GnGeo (AES)
#   cmake --build build --target @NGDK_PROJECT@-gngeo-mvs  # run in GnGeo (MVS)

cmake_minimum_required(VERSION 3.21)

# The program targets the Neo-Geo m68k CPU; default to the bundled
# toolchain file so a plain `cmake -B build` works out of the box.
if(NOT CMAKE_TOOLCHAIN_FILE)
  set(CMAKE_TOOLCHAIN_FILE ${CMAKE_CURRENT_SOURCE_DIR}/cmake/ngdevkit-toolchain.cmake)
endif()

project(@NGDK_PROJECT@ LANGUAGES C CXX)

set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

list(APPEND CMAKE_MODULE_PATH ${CMAKE_CURRENT_SOURCE_DIR}/cmake)
include(NGDevKitProject)

ngdevkit_elf(@NGDK_PROJECT@-rom
  SOURCES main.c
)

ngdevkit_cartridge(
  NAME    @NGDK_PROJECT@
  GAMEROM @NGDK_GAMEROM@
  TITLE   "@NGDK_TITLE@"
  ELF     @NGDK_PROJECT@-rom
)
