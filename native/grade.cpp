// SPDX-License-Identifier: GPL-3.0-or-later
// Bounded scratch space independent of output resolution. Each channel's
// transfer table combines luma-dependent wheel offsets, curves and mix.
using Byte = unsigned char;
static Byte pixels[256 * 1024];
static Byte maps[3][256];
static float tones[3][256];
static Byte table[3][256][256];

static int clampIndex(double x) {
    return x <= 0 ? 0 : x >= 255 ? 255 : int(x + 0.5);
}

// Match Uint8ClampedArray round-to-nearest, ties to even.
static Byte rounded(double value) {
    int i = int(value);
    double f = value - i;
    return Byte(i + (f > .5 || (f == .5 && (i & 1))));
}

extern "C" {
Byte* grade_pixels() { return pixels; }
int grade_capacity() { return sizeof pixels; }
Byte* grade_maps() { return maps[0]; }
float* grade_tones() { return tones[0]; }

void prepare_grade(double gain, double mix) {
    for (int c = 0; c < 3; ++c)
        for (int y = 0; y < 256; ++y)
            for (int v = 0; v < 256; ++v) {
                int k = clampIndex(v * gain + tones[c][y]);
                table[c][y][v] = rounded(v + mix * (maps[c][k] - v));
            }
}

int grade_block(int bytes) {
    if (bytes < 0 || bytes > grade_capacity() || (bytes & 3)) return 0;
    for (int i = 0; i < bytes; i += 4) {
        Byte* p = pixels + i;
        int y = int(.2126 * p[0] + .7152 * p[1] + .0722 * p[2] + .5);
        for (int c = 0; c < 3; ++c)
            p[c] = table[c][y][p[c]];
    }
    return 1;
}
}

#ifdef TEST_GRADE
#include <cassert>
int main() {
    for (auto& map : maps)
        for (int i = 0; i < 256; ++i) map[i] = 255 - i;
    prepare_grade(1, .5);
    pixels[3] = 73;
    assert(grade_block(4) && pixels[0] == 128 && pixels[3] == 73);
    prepare_grade(1, 1);
    assert(grade_block(grade_capacity()) && pixels[0] == 127);
    assert(!grade_block(3) && !grade_block(-4) && !grade_block(grade_capacity()+4));
    assert(rounded(2.5) == 2 && rounded(3.5) == 4);
}
#endif
