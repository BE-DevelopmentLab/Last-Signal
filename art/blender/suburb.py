"""The houses of the neighborhood in the intro, looked after and lived in. After the folder: colonial (two storeys and a garage),
cape (brick, with dormers) or ranch (the long low house you start in, its garage standing open), and fast for a quick draft."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from house import *

WHICH = next((w for w in ('colonial', 'cape', 'ranch') if w in sys.argv), 'colonial')
PANEL = simple('panel', '#d3d0c6', '#c2beb2', 0.7, 6, 0.15, 0.2)
SHUT = simple('shut', '#2c3a44', '#35454f', 0.75, 8, 0.2, 0.25)


def shifted(x, y, build):
    """Whatever build() adds, moved. body() and roof() only know how to stand in the middle."""
    a, b, c = len(H), len(L), len(LIT)
    build()
    for o in H[a:] + L[b:]:
        o.location.x += x
        o.location.y += y
    LIT[c:] = [((p[0] + x, p[1] + y, p[2]), w, h, r) for p, w, h, r in LIT[c:]]


def corners(w, d, z0, z1):
    for x in (-1, 1):
        for y in (-1, 1):
            part(TRIM, (x * w / 2, y * d / 2, (z0 + z1) / 2), (0.06, 0.06, (z1 - z0) / 2))


def gutter(w, d, z):
    for s in (-1, 1):
        part(TRIM, (0, s * (d / 2 + 0.38), z), (w / 2 + 0.3, 0.05, 0.05))


def shutters(wall, u, z, w=0.85, h=1.35):
    for s in (-1, 1):
        fix(SHUT, 'front', wall, u + s * (w / 2 + 0.3), z, 0.03, (0.18, 0.02, h / 2 + 0.03))


def lift_door(wall, u, w, h=2.2, up=False):
    """A garage door. up: standing open, with the dark behind it."""
    if up:
        fix(DARK, 'front', wall, u, h / 2 + 0.02, 0.012, (w / 2, 0.01, h / 2), bevel=0)
        fix(PANEL, 'front', wall, u, h - 0.06, 0.04, (w / 2, 0.03, 0.06))
    else:
        for i in range(4):
            fix(PANEL, 'front', wall, u, 0.02 + h * (i + 0.5) / 4, 0.03, (w / 2, 0.025, h / 8 - 0.008))
            for k in range(4):
                fix(PANEL, 'front', wall, u + (k - 1.5) * w / 4, 0.02 + h * (i + 0.5) / 4, 0.058, (w / 8 - 0.09, 0.006, h / 8 - 0.09), only_high=True)
    for s in (-1, 1):
        fix(TRIM, 'front', wall, u + s * (w / 2 + 0.07), h / 2, 0.03, (0.07, 0.04, h / 2 + 0.08))
    fix(TRIM, 'front', wall, u, h + 0.09, 0.03, (w / 2 + 0.14, 0.045, 0.08))


def lantern(wall, u, z):
    fix(IRON, 'front', wall, u, z, 0.09, (0.07, 0.07, 0.13))
    c, r = on('front', wall, u, z, 0.17)
    LIT.append((c, 0.12, 0.2, r))


ROOF = shingle(0, '#403f40', '#565455')
FOOT = simple('foot', '#8d897f', '#9c978b', 0.95, 4, 0.25, 0.3)

if WHICH == 'colonial':
    W, D, Z0, Z1, RISE = 11.6, 8.4, 0.35, 5.75, 2.3
    WALL = siding('#c6ccce', '#b9c0c3', 0.12, worn=-0.25)

    def main():
        part(FOOT, (0, 0, -0.2), (W / 2 - 0.03, D / 2 - 0.03, 0.56))
        body(WALL, W, D, Z0, Z1, RISE, 'x')
        corners(W, D, Z0, Z1)
        roof(ROOF, W, D, Z1, RISE, 'x')
        gutter(W, D, Z1 - 0.12)
        door('front', D / 2, 0, Z0, 1.0, 2.1, ('#6d2a26', '#5c2320'))
        for s in (-1, 1):
            fix(GLASS, 'front', D / 2, s * 0.75, Z0 + 1.15, 0.012, (0.13, 0.012, 0.85), bevel=0)
            pole(TRIM, (s * 1.05, -D / 2 - 1.15, Z0), (s * 1.05, -D / 2 - 1.15, 2.95), 0.09, 8)
        part(CONCRETE, (0, -D / 2 - 0.65, Z0 / 2 - 0.05), (1.4, 0.65, Z0 / 2))
        part(TRIM, (0, -D / 2 - 0.65, 3.02), (1.45, 0.72, 0.1))
        part(ROOF, (0, -D / 2 - 0.65, 3.16), (1.52, 0.8, 0.04))
        steps(0, -D / 2 - 1.3, Z0, 1.8, 1)
        for u in (-4.3, -2.3, 2.3, 4.3):
            window('front', D / 2, u, 1.85, 0.95, 1.45)
            shutters(D / 2, u, 1.85, 0.95, 1.45)
        for u in (-4.3, -2.3, 0, 2.3, 4.3):
            window('front', D / 2, u, 4.55, 0.95, 1.3)
            shutters(D / 2, u, 4.55, 0.95, 1.3)
            window('back', D / 2, u, 4.55, 0.95, 1.3)
        for u in (-3.6, 0.4, 3.6):
            window('back', D / 2, u, 1.85, 0.95, 1.4)
        for u in (-2, 2):
            window('left', W / 2, u, 1.85)
            window('left', W / 2, u, 4.55, 0.85, 1.2)
            window('right', W / 2, u, 4.55, 0.85, 1.2)
        part(brick(), (-W / 2 - 0.35, 0, 4.3), (0.35, 0.75, 4.45))
        part(CONCRETE, (-W / 2 - 0.35, 0, 8.8), (0.42, 0.82, 0.05))

    def garage():
        w, d = 6.4, 6.6
        part(FOOT, (0, 0, -0.3), (w / 2 - 0.03, d / 2 - 0.03, 0.4))
        body(WALL, w, d, 0.05, 2.85, 1.9, 'x')
        corners(w, d, 0.05, 2.85)
        roof(ROOF, w, d, 2.85, 1.9, 'x', ends=0.3)
        lift_door(d / 2, 0, 4.9)
        lantern(d / 2, -2.85, 2.0)
        lantern(d / 2, 2.85, 2.0)
        window('right', d / 2 - 0.1, 0.3, 1.7)

    shifted(-3.2, 0, main)
    shifted(5.75, -0.4, garage)
    finish('colonial', 33, 3.2)

elif WHICH == 'cape':
    W, D, Z0, Z1, RISE = 12.0, 8.0, 0.35, 3.15, 3.3
    BRICK, WALL = brick('#84503f', '#9a6048'), siding('#d6d0bf', '#c9c2b0', 0.12, worn=-0.25)
    part(FOOT, (0, 0, -0.2), (W / 2 - 0.03, D / 2 - 0.03, 0.56))
    body(BRICK, W, D, Z0, Z1, RISE, 'x')
    roof(ROOF, W, D, Z1, RISE, 'x')
    gutter(W, D, Z1 - 0.1)
    door('front', D / 2, 0, Z0, 1.0, 2.1, ('#26493c', '#1f3d32'))
    part(CONCRETE, (0, -D / 2 - 0.6, Z0 / 2 - 0.05), (1.0, 0.6, Z0 / 2))
    steps(0, -D / 2 - 1.2, Z0, 1.4, 1)
    lantern(D / 2, 0.85, 2.1)
    for u in (-4.3, -2.2, 2.2, 4.3):
        window('front', D / 2, u, 1.85, 0.95, 1.4)
        shutters(D / 2, u, 1.85, 0.95, 1.4)
        window('back', D / 2, u, 1.85, 0.95, 1.3)
    for face in ('left', 'right'):
        for u in (-2, 2):
            window(face, W / 2, u, 1.85)
        window(face, W / 2, 0, 4.4, 0.9, 1.2)
    for x in (-3.2, 0, 3.2):  # dormers
        y = -D / 2 + 1.35
        part(WALL, (x, y + 0.9, 4.75), (0.75, 1.1, 0.75))
        for s in (-1, 1):
            part(ROOF, (x + s * 0.44, y + 0.75, 5.72), (0.56, 1.4, 0.04), (0, s * 0.62, 0))
        block(WALL, [(x - 0.75, y - 0.2, 5.5), (x + 0.75, y - 0.2, 5.5), (x, y - 0.2, 6.03)], [(0, 1, 2)])
        window('front', -y + 0.2, x, 4.85, 0.8, 1.05)
    part(BRICK, (W / 2 + 0.3, 0.5, 3.6), (0.32, 0.7, 3.75))
    part(CONCRETE, (W / 2 + 0.3, 0.5, 7.4), (0.4, 0.78, 0.05))
    finish('cape', 29, 2.9)

else:  # 24 x 9. The rooms inside are INSIDE.ranch in data.js, and the openings have to match
    W, D, Z0, Z1, RISE = 24.0, 9.0, 0.12, 2.95, 1.9
    WALL, STONE = siding('#a7a08c', '#99927f', 0.16, worn=-0.25), stone()
    part(FOOT, (0, 0, -0.25), (W / 2 - 0.03, D / 2 - 0.03, 0.4))
    body(WALL, W, D, Z0, Z1, RISE, 'x')
    corners(W, D, Z0, Z1)
    roof(ROOF, W, D, Z1, RISE, 'x', over=0.5)
    gutter(W, D + 0.3, Z1 - 0.16)
    for a, b in ((-10.9, -3.68), (-2.32, 4.9)):  # stone below the windows, on both sides of the door
        part(STONE, ((a + b) / 2, -D / 2 - 0.03, 0.62), ((b - a) / 2, 0.06, 0.55))
    door('front', D / 2, -3.0, Z0, 1.0, 2.1, ('#7a3a22', '#69311d'))
    part(CONCRETE, (-3.0, -D / 2 - 0.7, 0.02), (1.2, 0.7, 0.1))
    lantern(D / 2, -2.1, 1.95)
    window('front', D / 2, -5.6, 1.75, 1.9, 1.35)
    for u in (-10.4, -8.4, -0.6, 2.7):
        window('front', D / 2, u, 1.85, 1.0, 1.15)
        shutters(D / 2, u, 1.85, 1.0, 1.15)
    for u in (-10, -7.5, -3.5, -0.4, 3):
        window('back', D / 2, u, 1.85, 1.0, 1.15)
    for u in (-2, 2):
        window('left', W / 2, u, 1.85, 0.95, 1.15)
    lift_door(D / 2, 8.5, 4.9, 2.25, up=True)
    lantern(D / 2, 5.6, 2.0)
    lantern(D / 2, 11.4, 2.0)
    part(STONE, (-7.2, 1.2, 4.6), (0.6, 0.42, 1.1))
    part(CONCRETE, (-7.2, 1.2, 5.72), (0.68, 0.5, 0.05))
    finish('ranch', 36, 2.2)
