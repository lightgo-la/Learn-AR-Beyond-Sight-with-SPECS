"""Draws the Lens icon (Learn AR with SPECS/devpost/lens-icon.png) to match the scenery:
a yellow tactile guide strip on grey paving, the warning dot band before the kerb, the green
walking figure of the pedestrian signal, and vibration arcs for the pulse code.

Usage: python scripts/lens-icon.py [output.png]   (needs Pillow)
"""
import sys

from PIL import Image, ImageDraw

SIZE = 512
S = 4  # supersampling factor
W = SIZE * S

BG_TOP = (17, 22, 34)
BG_BOTTOM = (30, 38, 54)
PAVING = (120, 122, 124)
PAVING_JOINT = (92, 94, 97)
TACTILE = (250, 204, 26)
TACTILE_EDGE = (205, 160, 12)
WALK = (120, 255, 150)
HOUSING = (34, 36, 40)
ARC = (140, 220, 255)

# The WALKING pictogram of WalkGuideSceneryMeshes.ts, 7 x 9 pixels, top row first.
WALKING = ["...##..", "...##..", "..####.", ".#.##.#", "#..##..", "...##..", "..#..#.", ".#....#", "#......"]


def p(x, y):
    return (round(x * S), round(y * S))


def lerp(a, b, t):
    return a + (b - a) * t


def main(out):
    img = Image.new("RGB", (W, W))
    d = ImageDraw.Draw(img)
    for y in range(W):
        t = y / (W - 1)
        d.line([(0, y), (W, y)], fill=tuple(round(lerp(BG_TOP[c], BG_BOTTOM[c], t)) for c in range(3)))

    # Paving in perspective: from the bottom edge to a horizon at y = 230.
    horizon, bottom = 236.0, 512.0
    top_half, bottom_half = 70.0, 250.0
    cx = 256.0

    def edge(y, side):
        t = (y - horizon) / (bottom - horizon)
        return cx + side * lerp(top_half, bottom_half, t)

    d.polygon([p(edge(horizon, -1), horizon), p(edge(horizon, 1), horizon), p(edge(bottom, 1), bottom), p(edge(bottom, -1), bottom)], fill=PAVING)
    # Paving joints, closer together towards the horizon.
    y = bottom
    step = 70.0
    while y > horizon + 4:
        d.line([p(edge(y, -1), y), p(edge(y, 1), y)], fill=PAVING_JOINT, width=3 * S)
        y -= step
        step = max(9.0, step * 0.72)

    def strip_x(y, u):
        # u in -1..1 across the strip; the strip is 0.2 of the paving width.
        return cx + u * 0.2 * (edge(y, 1) - cx)

    # Warning dot band just below the horizon (the kerb), dots in rows.
    band_top, band_bottom = horizon + 6, horizon + 34
    rows = 3
    for r in range(rows):
        yy = lerp(band_top, band_bottom, (r + 0.5) / rows)
        half = 0.42 * (edge(yy, 1) - cx)
        n = 7
        rad = lerp(3.2, 4.6, (yy - horizon) / (bottom - horizon) * 6)
        for i in range(n):
            xx = cx - half + (2 * half) * (i + 0.5) / n
            d.ellipse([p(xx - rad, yy - rad * 0.7), p(xx + rad, yy + rad * 0.7)], fill=TACTILE, outline=TACTILE_EDGE, width=S)

    # Linear guide strip from the band down to the bottom edge, with raised bars along the walk.
    s_top = band_bottom + 8
    d.polygon([p(strip_x(s_top, -1), s_top), p(strip_x(s_top, 1), s_top), p(strip_x(bottom, 1), bottom), p(strip_x(bottom, -1), bottom)], fill=TACTILE_EDGE)
    for u0, u1 in [(-0.86, -0.5), (-0.32, 0.04), (0.22, 0.58)]:
        u0b, u1b = u0 + 0.14, u1 + 0.14
        d.polygon([p(strip_x(s_top, u0b), s_top), p(strip_x(s_top, u1b), s_top), p(strip_x(bottom, u1b), bottom), p(strip_x(bottom, u0b), bottom)], fill=TACTILE)

    # Pedestrian signal head above the horizon with the lit walking figure.
    hx, hy, hw, hh = 256.0, 128.0, 62.0, 78.0
    d.rounded_rectangle([p(hx - hw, hy - hh), p(hx + hw, hy + hh)], radius=14 * S, fill=HOUSING)
    d.rectangle([p(hx - 4, hy + hh), p(hx + 4, horizon)], fill=HOUSING)
    px = 13.0
    rows, cols = len(WALKING), len(WALKING[0])
    for r, line in enumerate(WALKING):
        for c, ch in enumerate(line):
            if ch == "#":
                x0 = hx + (c - (cols - 1) / 2) * px - px / 2
                y0 = hy + (r - (rows - 1) / 2) * px - px / 2
                d.rounded_rectangle([p(x0 + 0.6, y0 + 0.6), p(x0 + px - 0.6, y0 + px - 0.6)], radius=2 * S, fill=WALK)

    # Vibration arcs on both sides of the head: three of them, as the pulse count goes up to three.
    for k, radius in enumerate([96.0, 122.0, 148.0]):
        width = round((7 - k * 1.5) * S)
        alpha = 1.0 - k * 0.28
        col = tuple(round(lerp(BG_TOP[c], ARC[c], alpha)) for c in range(3))
        box = [p(hx - radius, hy - radius), p(hx + radius, hy + radius)]
        d.arc(box, start=150, end=210, fill=col, width=width)
        d.arc(box, start=-30, end=30, fill=col, width=width)

    img.resize((SIZE, SIZE), Image.LANCZOS).save(out)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "Learn AR with SPECS/devpost/lens-icon.png")
