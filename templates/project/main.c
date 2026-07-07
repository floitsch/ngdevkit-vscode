// @NGDK_TITLE@
// A minimal Neo-Geo program built with ngdevkit.
// Hardware documentation: https://wiki.neogeodev.org

#include <ngdevkit/neogeo.h>

// Start of the character tiles in the fix ROM
#define FIX_TXT_TILE_OFFSET 0

// Transparent tile in the fix ROM
#define FIX_EMPTY_TILE 255

// Clear the 40*32 tiles of the fix map
static void fix_cls(void) {
    *REG_VRAMADDR = ADDR_FIXMAP;
    *REG_VRAMMOD = 1;
    for (u16 i = 40 * 32; i != 0; i--) *REG_VRAMRW = FIX_EMPTY_TILE;
}

// Display a string on the fix map
static void fix_text(u8 x, u8 y, const char *text) {
    *REG_VRAMADDR = ADDR_FIXMAP + (x << 5) + y;
    *REG_VRAMMOD = 32;
    while (*text) *REG_VRAMRW = (u16)(FIX_TXT_TILE_OFFSET + *text++);
}

int main(void) {
    fix_cls();

    // A minimal palette: transparent background, white and grey text
    const u16 palette[] = {0x8000, 0x0fff, 0x0555};
    for (u16 i = 0; i < 3; i++) {
        MMAP_PALBANK1[i] = palette[i];
    }

    const char hello[] = "@NGDK_TITLE@";
    fix_text((42 - sizeof(hello)) / 2, 14, hello);

    for (;;) {}
    return 0;
}
