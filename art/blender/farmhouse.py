"""Two small wood farmhouses with porches, and a single-wide trailer. After the folder: farmA, farmB or trailer,
then lived or boarded, and fast for a quick draft."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from house import *

WHICH = next((w for w in ('farmA', 'farmB', 'trailer') if w in sys.argv), 'farmA')
STONE = stone()


def chimney(x, y, top, mat, r=0.32):
    part(mat, (x, y, top / 2), (r, r, top / 2))
    part(CONCRETE, (x, y, top + 0.05), (r + 0.06, r + 0.06, 0.06))
    part(DARK, (x, y, top + 0.115), (r * 0.6, r * 0.6, 0.012), bevel=0)


def porch(w, wall, floor, deep, top, roofing, gone=None, x=0.0, posts=4):
    """A deck on posts, with its own low roof. gone: which post has fallen."""
    y = -wall - deep / 2
    part(DECK, (x, y, floor - 0.06), (w / 2, deep / 2, 0.06))
    part(TRIM, (x, -wall - deep + 0.02, floor - 0.16), (w / 2, 0.02, 0.1))
    low = 0.28 if gone is not None else 0.0
    slope = math.atan2(0.55, deep + 0.25)
    part(roofing, (x, y - 0.12, top + 0.16 - low * 0.3), (w / 2 + 0.2, (deep + 0.3) / 2 / math.cos(slope), 0.03), (slope, low / w, 0))
    part(TRIM, (x, -wall - deep + 0.08, top - 0.2 - low * 0.4), (w / 2, 0.045, 0.08), (0, low / w, 0))
    for i in range(posts):
        u = x - w / 2 + 0.1 + i * (w - 0.2) / (posts - 1)
        fy = -wall - deep + 0.1
        part(STONE, (u, fy, (floor - 0.12) / 2 - 0.15), (0.13, 0.13, (floor - 0.12) / 2 + 0.15))
        if i == gone:
            part(TRIM, (u - 0.5, fy + 0.25, floor + 0.07), (0.85, 0.055, 0.055), (0, 0, 0.35))
            continue
        part(TRIM, (u, fy, (floor + top - 0.26) / 2), (0.055, 0.055, (top - 0.26 - floor) / 2))
    gap = (w - 0.2) / (posts - 1)
    for i in range(posts - 1):  # rails, but not where the steps are
        u = x - w / 2 + 0.1 + (i + 0.5) * gap
        if abs(u - x) < gap * 0.3 or (gone is not None and i in (gone - 1, gone)):
            continue
        for z in (0.82, 0.2):
            part(TRIM, (u, -wall - deep + 0.1, floor + z), (gap / 2, 0.03, 0.03))
        for k in range(9):
            part(TRIM, (u + (k - 4) * gap / 9.5, -wall - deep + 0.1, floor + 0.5), (0.016, 0.016, 0.31))


if WHICH == 'farmA':  # 7.5 x 8, the gable to the front, a tin roof
    W, D, Z0, Z1, RISE = 7.5, 8.0, 0.5, 3.2, 2.45
    WALL, ROOF = siding(), tin(1, rust=0.03)
    part(STONE, (0, 0, -0.1), (W / 2 - 0.03, D / 2 - 0.03, 0.62))
    body(WALL, W, D, Z0, Z1, RISE)
    for x in (-1, 1):
        for y in (-1, 1):
            part(TRIM, (x * W / 2, y * D / 2, (Z0 + Z1) / 2), (0.06, 0.06, (Z1 - Z0) / 2))
    roof(ROOF, W, D, Z1, RISE, sag=0.22 if EMPTY else 0)
    porch(6.6, D / 2, Z0, 2.0, 2.95, ROOF, 0 if EMPTY else None)
    steps(0, -D / 2 - 2.0, Z0, 1.4)
    door('front', D / 2, 0, Z0)
    for u in (-2.2, 2.2):
        window('front', D / 2, u, 1.75)
    window('front', D / 2, 0, 4.15, 0.7, 0.95)
    for u in (-2.4, 0.1, 2.5):
        window('left', W / 2, u, 1.75)
        window('right', W / 2, u, 1.75)
    window('back', D / 2, -1.9, 1.75)
    window('back', D / 2, 0, 4.15, 0.7, 0.95)
    door('back', D / 2, 1.3, Z0, col=('#7a7466', '#665f52'))
    part(CONCRETE, (-1.3, D / 2 + 0.42, 0.1), (0.6, 0.42, 0.3))
    chimney(1.5, 1.6, 6.3, brick())
    if not EMPTY:  # a stove pipe, a woodpile on the porch and a chair
        pole(IRON, (-2.2, 1.2, 4.0), (-2.2, 1.2, 5.6), 0.08)
        for r in range(4):
            for i in range(7 - r % 2):
                pole(BOARD, (1.75 + i * 0.17 + (r % 2) * 0.085, -D / 2 - 0.12, Z0 + 0.09 + r * 0.15), (1.75 + i * 0.17 + (r % 2) * 0.085, -D / 2 - 0.5, Z0 + 0.09 + r * 0.15), 0.08, 5)
    finish('farmA', 21, 2.4)

elif WHICH == 'farmB':  # 10 x 7.5, the long side to the front, shingles and a stone chimney at the end
    W, D, Z0, Z1, RISE = 10.0, 7.5, 0.55, 3.55, 2.5
    WALL, ROOF, TIN = siding('#a9b0a6', '#969f97'), shingle(0), tin(0, rust=0.05, name='porchtin')
    part(STONE, (0, 0, -0.1), (W / 2 - 0.03, D / 2 - 0.03, 0.66))
    body(WALL, W, D, Z0, Z1, RISE, 'x')
    for x in (-1, 1):
        for y in (-1, 1):
            part(TRIM, (x * W / 2, y * D / 2, (Z0 + Z1) / 2), (0.06, 0.06, (Z1 - Z0) / 2))
    roof(ROOF, W, D, Z1, RISE, 'x', sag=0.25 if EMPTY else 0)
    porch(8.4, D / 2, Z0, 2.0, 3.1, TIN, 5 if EMPTY else None, posts=6)
    steps(0, -D / 2 - 2.0, Z0, 1.5)
    door('front', D / 2, 0, Z0, col=('#7b3d30', '#683327'))
    for u in (-3.6, -1.9, 1.9, 3.6):
        window('front', D / 2, u, 1.85)
    for u in (-3.4, -0.9, 1.4):
        window('back', D / 2, u, 1.85)
    door('back', D / 2, 3.4, Z0, col=('#7a7466', '#665f52'))
    part(CONCRETE, (-3.4, D / 2 + 0.42, 0.1), (0.6, 0.42, 0.33))
    for u in (-1.9, 1.9):
        window('left', W / 2, u, 1.85)
    window('right', W / 2, 2.2, 1.85)
    window('left', W / 2, 0, 4.5, 0.7, 0.95)
    part(STONE, (W / 2 + 0.3, 0.3, 1.5), (0.4, 0.85, 1.75))
    part(STONE, (W / 2 + 0.25, 0.3, 4.9), (0.32, 0.42, 2.0))
    part(CONCRETE, (W / 2 + 0.25, 0.3, 6.9), (0.38, 0.48, 0.05))
    finish('farmB', 24, 2.6)

else:  # 14 x 4.3, a metal box on blocks with a skirt round the bottom
    W, D, Z0, Z1 = 14.0, 4.3, 0.75, 3.25

    def skin(a, b, name, axis_size=0.2):
        m = Mat(name)
        side = m.math('GREATER_THAN', m.math('ABSOLUTE', m.axis('Normal', 0)), 0.5)
        along = m.add(m.mul(m.axis(i=0), m.add(1, m.mul(side, -1))), m.mul(m.axis(i=1), side))
        f = m.math('FRACT', m.add(m.mul(along, 1 / axis_size), 100))
        rib = m.ramp(m.math('ABSOLUTE', m.add(f, -0.5)), 0.2, 0.1)
        n, big = m.noise(12, 5, 0.7), m.noise(1.1, 5, 0.65, warp=0.4, seed=2)
        col = m.mix(m.ramp(big, 0.35, 0.65), a, b)
        rust = m.ramp(m.add(m.mul(big, 0.6), m.mul(n, 0.35), m.ramp(m.axis(), 1.3, 0.5, 0, 0.09), 0.08 * AGE), 0.62, 0.68)
        col = m.mix(m.mul(rust, 0.85), col, '#74492f')
        col = m.mix(m.mul(m.ramp(m.math('ABSOLUTE', m.add(f, -0.5)), 0.45, 0.49), 0.5), col, '#3b352d')
        return m.done(weather(m, col, 0.3, 0.9), m.ramp(rust, 0, 1, 0.55, 0.9), 0, m.add(rib, m.mul(n, 0.06)), 0.6, 0.012)

    SKIN, BAND, SKIRT, TOP = skin('#c3beb0', '#b2ac9c', 'skin'), skin('#6f8078', '#5f6f69', 'band'), skin('#8b867a', '#75705f', 'skirt', 0.35), tin(0, '#9b9a93', '#b0aea5', 0.02)
    part(SKIN, (0, 0, (Z0 + Z1) / 2), (W / 2, D / 2, (Z1 - Z0) / 2), bevel=0.03)
    part(BAND, (0, 0, 1.55), (W / 2 + 0.012, D / 2 + 0.012, 0.22), bevel=0.005)
    part(SKIRT, (0, 0, 0.3), (W / 2 - 0.05, D / 2 - 0.05, 0.47))
    if EMPTY:  # skirt panels kicked in
        for x in (-4.6, 2.3):
            part(DARK, (x, -D / 2 + 0.03, 0.38), (0.55, 0.03, 0.34), bevel=0)
        part(SKIRT, (2.9, -D / 2 - 0.5, 0.06), (0.55, 0.36, 0.015), (0.08, 0.05, 0.4))
    body(TOP, W + 0.16, D + 0.2, Z1 - 0.02, Z1 + 0.06, 0.3, 'x', True)
    for s in (-1, 1):
        part(TRIM, (0, s * (D / 2 + 0.1), Z1 + 0.02), (W / 2 + 0.08, 0.025, 0.06))
        part(TRIM, (s * (W / 2 + 0.09), 0, Z1 + 0.03), (0.025, D / 2 + 0.1, 0.06))
    part(IRON, (3.0, 0.4, Z1 + 0.42), (0.3, 0.3, 0.12))
    pole(IRON, (-3.4, 0.6, Z1), (-3.4, 0.6, Z1 + 0.75), 0.07)
    door('front', D / 2, -1.2, Z0, 0.86, 1.95, ('#8d8a80', '#77746a'))
    door('back', D / 2, -3.0, Z0, 0.86, 1.95, ('#8d8a80', '#77746a'))
    for u, w in ((-5.4, 1.5), (-3.2, 0.8), (1.0, 0.8), (3.0, 0.8), (5.3, 1.3)):
        window('front', D / 2, u, 2.15, w, 0.95)
    for u, w in ((-5.2, 1.1), (0.2, 0.6), (2.4, 0.8), (5.2, 1.1)):
        window('back', D / 2, u, 2.15, w, 0.95)
    window('left', W / 2, 0, 2.15, 2.0, 1.0)
    window('right', W / 2, 0.4, 2.15, 0.9, 0.95)
    # a wooden step-up at the door
    part(DECK, (-1.2, -D / 2 - 0.62, Z0 - 0.1), (0.95, 0.62, 0.05))
    for x in (-2.08, -0.32):
        for y in (-0.1, -1.18):
            part(DECK, (x, -D / 2 + y, (Z0 + 0.8 if y < -1 and not (EMPTY and x > -1) else Z0 - 0.15) / 2 - 0.1), (0.045, 0.045, (Z0 + 0.8 if y < -1 and not (EMPTY and x > -1) else Z0 - 0.15) / 2 + 0.1))
    if not EMPTY:
        part(DECK, (-2.08, -D / 2 - 0.62, Z0 + 0.75), (0.03, 0.6, 0.045))
    steps(-1.2, -D / 2 - 1.24, Z0 - 0.05, 1.1, 2, DECK)
    # the gas tank at the end
    x = W / 2 + 0.75
    H.append(prim('cylinder', TRIM, (x, 0.2, 0.75), (Q := math.pi / 2, 0, 0), vertices=24, radius=0.38, depth=1.5, bevel=0.16, seg=4))
    L.append(prim('cylinder', TRIM, (x, 0.2, 0.75), (Q, 0, 0), vertices=10, radius=0.38, depth=1.5, bevel=0.14, seg=1))
    for y in (-0.3, 0.7):
        part(CONCRETE, (x, y, 0.15), (0.28, 0.09, 0.28))
    finish('trailer', 27, 1.6)
