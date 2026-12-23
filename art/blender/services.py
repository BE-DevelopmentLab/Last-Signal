"""Public buildings. After the folder: post, clinic, garage, station, firetower, weigh or overlook, and fast for a quick draft."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from house import *

WHICH = next(w for w in ('post', 'clinic', 'garage', 'station', 'firetower', 'weigh', 'overlook') if w in sys.argv)
INK = simple('ink', '#2b2a2c', '#3a383a', 0.8)
PLATE = simple('plate', '#cbc6b6', '#b4ae9d', 0.75, 6, 0.1, 0.35)


def sign(text, size, wall, u, z, w, h, mat=None, ink=None):
    fix(mat or PLATE, 'front', wall, u, z, 0.05, (w / 2, 0.04, h / 2))
    words(ink or INK, text, size, (u, -wall - 0.1, z))


def flat_roof(w, d, top, lip=0.35):
    """Tar and gravel behind a low wall."""
    TAR = simple('tar', '#4b4843', '#625d55', 0.97, 5, 0.4, 0.5)
    part(TAR, (0, 0, top + 0.02), (w / 2, d / 2, 0.04), bevel=0)
    for s in (-1, 1):
        part(CONCRETE, (0, s * (d / 2 - 0.05), top + lip / 2), (w / 2 + 0.06, 0.13, lip / 2 + 0.03))
        part(CONCRETE, (s * (w / 2 - 0.05), 0, top + lip / 2), (0.13, d / 2 + 0.06, lip / 2 + 0.03))


def walls(mat, w, d, z0, z1):
    X, Y = w / 2, d / 2
    p = [(x, y, z) for z in (z0, z1) for x, y in ((-X, -Y), (X, -Y), (X, Y), (-X, Y))]
    block(mat, p, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])


def bay(wall, u, w, h, col, z0=0.12, up=0.0):
    """A roll-up door with a row of small panes. up: how far it is open."""
    m = Mat('bay' + str(u))
    f, n = lines(m, 2, h / 5), m.noise(5, 6, 0.65)
    c = m.mix(m.ramp(n, 0.35, 0.65), *col)
    gap = m.ramp(m.math('ABSOLUTE', m.add(f, -0.5)), 0.455, 0.485)
    c = m.mix(m.mul(gap, 0.8), c, '#25211d')
    c = m.mix(m.mul(m.ramp(m.noise(2.2, 6, 0.7, seed=5), 0.6, 0.66), 0.8), c, '#6b4a35')
    mat = m.done(weather(m, c, 0.0, 0.6), 0.7, 0, m.mul(gap, -1), 0.6, 0.012)
    fix(DARK, 'front', wall, u, z0 + h / 2, 0.005, (w / 2, 0.01, h / 2), bevel=0)
    fix(mat, 'front', wall, u, z0 + up + (h - up) / 2, 0.035, (w / 2, 0.025, (h - up) / 2))
    if up < h * 0.4:
        for i in range(4):
            fix(GLASS, 'front', wall, u + (i - 1.5) * w / 4.3, z0 + h * 0.7, 0.064, (w / 10, 0.006, h * 0.065), bevel=0)
    for s in (-1, 1):
        fix(TRIM, 'front', wall, u + s * (w / 2 + 0.08), z0 + h / 2, 0.04, (0.09, 0.06, h / 2 + 0.05))
    fix(TRIM, 'front', wall, u, z0 + h + 0.09, 0.04, (w / 2 + 0.17, 0.07, 0.1))


if WHICH == 'post':  # 8 x 10 x 5: a small brick office with a flagpole and a drop box
    W, D, Z0, Z1, RISE = 8.0, 10.0, 0.3, 3.3, 1.6
    part(CONCRETE, (0, 0, 0.0), (W / 2 + 0.05, D / 2 + 0.05, 0.32))
    body(brick('#7e5143', '#93624f'), W, D, Z0, Z1, RISE)
    roof(shingle(1), W, D, Z1, RISE, over=0.4, ends=0.35)
    y = -D / 2
    door('front', D / 2, 0.0, Z0, 1.0, 2.15, ('#33465a', '#2a3a4b'))
    for u in (-2.5, 2.5):
        window('front', D / 2, u, 1.75, 1.5, 1.35, 'glass')
    sign('US POST OFFICE', 0.3, D / 2, 0, 3.35, 3.4, 0.46)
    sign('FLAG POND  TN  37657', 0.15, D / 2, 0, 3.0, 2.3, 0.2)
    a = 0.22
    part(tin(0, rust=0.0), (0, y - 0.65, 2.72), (1.25, 0.72, 0.03), (a, 0, 0))
    for x in (-1.15, 1.15):
        pole(IRON, (x, y - 1.25, 0.1), (x, y - 1.25, 2.56), 0.035, 6)
    for face in ('left', 'right'):
        for u in (-2.8, 1.2):
            window(face, W / 2, u, 1.85, 0.9, 1.1)
    door('back', D / 2, 1.8, Z0, col=('#7a7466', '#665f52'))
    part(CONCRETE, (-1.8, D / 2 + 0.5, 0.05), (0.9, 0.5, 0.2))
    part(CONCRETE, (0, y - 0.75, 0.05), (1.4, 0.75, 0.2))
    BLUE = simple('blue', '#2c4569', '#24395a', 0.55, 7, 0.12, 0.5)
    part(BLUE, (2.9, y - 1.0, 0.75), (0.3, 0.27, 0.48), bevel=0.05)
    for s in (-1, 1):
        part(IRON, (2.9 + s * 0.24, y - 1.0, 0.13), (0.03, 0.2, 0.16))
    pole(PLATE, (-3.3, y - 1.4, 0.0), (-3.3, y - 1.4, 5.0), 0.04, 6)
    finish('post', 21, 1.8, single=True)

elif WHICH == 'clinic':  # 12 x 16 x 5: low, brick and flat-roofed, with a covered way in
    W, D, Z1 = 12.0, 16.0, 3.7
    part(CONCRETE, (0, 0, 0.0), (W / 2 + 0.05, D / 2 + 0.05, 0.2))
    walls(brick('#97806a', '#a8917a'), W, D, 0.2, Z1 + 0.3)
    flat_roof(W, D, Z1)
    y = -D / 2
    for s in (-0.52, 0.52):
        door('front', D / 2, s, 0.2, 0.95, 2.2, ('#51615f', '#42504e'))
    for u in (-3.9, 3.9):
        window('front', D / 2, u, 1.85, 2.4, 1.3, 'glass' if u < 0 else 'boards')
    sign('CLINIC', 0.5, D / 2, 0.35, 3.4, 3.0, 0.62)
    RED = simple('red', '#8a2f27', '#74281f', 0.7, 6, 0.1, 0.4)
    part(RED, (-0.85, y - 0.1, 3.4), (0.2, 0.012, 0.065), bevel=0)
    part(RED, (-0.85, y - 0.1, 3.4), (0.065, 0.013, 0.2), bevel=0)
    part(CONCRETE, (0, y - 1.5, 2.85), (2.2, 1.5, 0.11))
    part(CONCRETE, (0, y - 1.4, 0.05), (2.2, 1.4, 0.13))
    for x in (-1.95, 1.95):
        part(brick('#97806a', '#a8917a', 'pier'), (x, y - 2.7, 1.4), (0.2, 0.2, 1.36))
    for face in ('left', 'right'):
        for u in (-5.8, -2.0, 2.0, 5.8):
            window(face, W / 2, u, 2.0, 1.5, 1.0)
    for u in (-3.6, 3.4):
        window('back', D / 2, u, 2.0, 1.5, 1.0)
    door('back', D / 2, 0.4, 0.2, col=('#7a7466', '#665f52'))
    part(IRON, (2.2, 2.5, Z1 + 0.5), (0.8, 0.6, 0.42), bevel=0.03)
    part(IRON, (-2.6, -2.5, Z1 + 0.32), (0.4, 0.4, 0.25), bevel=0.03)
    for x, yy in ((0.6, 5.0), (-3.0, 3.6)):
        pole(IRON, (x, yy, Z1), (x, yy, Z1 + 0.7), 0.08, 7)
    part(simple('generator', '#6b6f5a', '#5a5e4b', 0.7), (W / 2 + 0.8, 5.5, 0.55), (0.5, 0.9, 0.5), bevel=0.04)
    finish('clinic', 33, 1.8, single=True)

elif WHICH == 'garage':  # 12 x 10 x 5.5: two bays and an office, block walls painted long ago
    W, D, Z1 = 12.0, 10.0, 4.4
    part(CONCRETE, (0, 0, 0.0), (W / 2 + 0.05, D / 2 + 0.05, 0.12))
    m = Mat('blockwall')
    row = m.math('FLOOR', m.add(m.mul(m.axis(), 5), 50))
    side = m.math('GREATER_THAN', m.math('ABSOLUTE', m.axis('Normal', 0)), 0.5)
    along = m.add(m.mul(m.axis(i=0), m.add(1, m.mul(side, -1))), m.mul(m.axis(i=1), side))
    j = m.math('MAXIMUM', m.ramp(m.math('ABSOLUTE', m.add(m.math('FRACT', m.add(m.mul(along, 2.5), m.mul(row, 0.5), 100)), -0.5)), 0.475, 0.49), m.ramp(m.math('ABSOLUTE', m.add(lines(m, 2, 0.2), -0.5)), 0.45, 0.48))
    n, big = m.noise(18, 5, 0.7), m.noise(1.0, 6, 0.65, seed=2)
    c = m.mix(m.ramp(big, 0.35, 0.65), '#b5ad97', '#a39b86')
    stripe = m.math('MULTIPLY', m.math('GREATER_THAN', m.axis(), 0.95), m.math('LESS_THAN', m.axis(), 1.25))
    c = m.mix(m.mul(stripe, 0.85), c, '#5f2f28')
    c = m.mix(m.ramp(m.add(m.mul(big, 0.65), m.mul(n, 0.35)), 0.59, 0.62), c, '#857f74')
    WALL = m.done(weather(m, m.mix(m.mul(j, 0.45), c, '#4b463e'), 0.1), 0.9, 0, m.add(m.mul(j, -1), m.mul(n, 0.2)), 0.6, 0.01)
    walls(WALL, W, D, 0.1, Z1 + 0.3)
    flat_roof(W, D, Z1)
    part(WALL, (0, -D / 2 + 0.02, 5.0), (3.4, 0.12, 0.5))
    sign('GARAGE', 0.62, D / 2 + 0.1, 0, 4.95, 5.2, 0.8)
    bay(D / 2, -3.9, 3.1, 3.1, ('#7c5a4c', '#6a4b3f'))
    bay(D / 2, -0.2, 3.1, 3.1, ('#7c5a4c', '#6a4b3f'), up=1.1)
    door('front', D / 2, 2.6, 0.12, 0.92, 2.1, ('#4c5a52', '#3d4a43'))
    window('front', D / 2, 4.6, 1.75, 1.8, 1.3, 'glass')
    for face in ('left', 'right'):
        for u in (-2.6, 1.6):
            window(face, W / 2, u, 2.3, 1.5, 1.0)
    window('back', D / 2, -2.5, 2.3, 1.5, 1.0)
    door('back', D / 2, 3.4, 0.12, col=('#7a7466', '#665f52'))
    TYRE = simple('tyre', '#232221', '#302e2b', 0.95)
    for x, yy, k in ((5.2, -5.7, 3), (6.7, -3.6, 4), (6.75, -2.7, 2)):
        for i in range(k):
            for A, seg in ((H, 24), (L, 10)):
                A.append(prim('cylinder', TYRE, (x + SEED.uniform(-0.05, 0.05), yy, 0.11 + i * 0.22), vertices=seg, radius=0.34, depth=0.2, bevel=0.03 if A is H else 0, seg=1))
    for x in (6.6, 6.65):
        pole(IRON, (x, (x - 6.6) * 14 + 0.6, 0), (x, (x - 6.6) * 14 + 0.6, 0.88), 0.29, 10)
    part(IRON, (2.5, 1.5, Z1 + 0.35), (0.45, 0.45, 0.3), bevel=0.03)
    pole(IRON, (-3.5, 3.4, Z1), (-3.5, 3.4, Z1 + 1.0), 0.1, 7)
    finish('garage', 27, 2.2, single=True)

elif WHICH == 'station':  # 14 x 15 x 7: three bays of a volunteer fire department and a siren on a pole
    W, D, Z0, Z1, RISE = 14.0, 15.0, 0.12, 4.6, 1.7
    part(CONCRETE, (0, 0, 0.0), (W / 2 + 0.05, D / 2 + 0.05, 0.14))
    body(brick('#7a4538', '#8d5545'), W, D, Z0, Z1, RISE)
    roof(tin(1, '#7f8580', '#949a94', 0.0), W, D, Z1, RISE, over=0.45, ends=0.4)
    for u in (-4.3, 0.0):
        bay(D / 2, u, 3.5, 3.5, ('#8f8c80', '#7c796e'))
    door('front', D / 2, 3.3, Z0, 0.95, 2.15, ('#6b2f27', '#5a271f'))
    window('front', D / 2, 5.3, 1.85, 1.6, 1.25, 'glass')
    sign('FLAG POND', 0.5, D / 2, 0, 5.25, 4.6, 0.62)
    sign('VOLUNTEER FIRE DEPT', 0.36, D / 2, 0, 4.55, 5.6, 0.5)
    for face in ('left', 'right'):
        for u in (-5.2, -1.7, 1.7, 5.2):
            window(face, W / 2, u, 2.4, 1.3, 1.0)
    for u in (-3.8, 0.0):
        window('back', D / 2, u, 2.4, 1.3, 1.0)
    door('back', D / 2, 4.2, Z0, col=('#7a7466', '#665f52'))
    pole(IRON, (6.2, 5.6, 4.2), (6.2, 5.6, 7.0), 0.07, 7)
    for A, k in ((H, 24), (L, 10)):
        A.append(prim('cone', simple('siren', '#8f9088', '#75766f', 0.6), (6.2, 5.6, 7.05), vertices=k, radius1=0.5, radius2=0.12, depth=0.45))
    finish('station', 36, 2.8, single=True)

elif WHICH == 'firetower':  # 5.5 square at the foot, 18 high: a steel tower with a glassed-in cabin and stairs going up inside
    STEEL = simple('steel', '#7b7a73', '#8d8b82', 0.7, 6, 0.2, 0.55)
    F, T, Z = 2.65, 1.75, 14.0  # half the width at the foot and under the cabin, and how high the cabin floor is
    at = lambda sx, sy, z: (sx * (F + (T - F) * z / Z), sy * (F + (T - F) * z / Z), z)
    C = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    N = 4
    for i, (x, y) in enumerate(C):
        part(CONCRETE, (x * F, y * F, 0.0), (0.35, 0.35, 0.25))
        pole(STEEL, at(x, y, 0.1), at(x, y, Z), 0.085, 4)
        b = C[(i + 1) % 4]
        for k in range(N):
            z0, z1 = k * Z / N + 0.2, (k + 1) * Z / N
            pole(STEEL, at(x, y, z1), at(*b, z1), 0.045, 4)
            pole(STEEL, at(x, y, z0), at(*b, z1), 0.032, 4)
            pole(STEEL, at(*b, z0), at(x, y, z1), 0.032, 4)
    for k in range(N):  # a flight and a landing in each stage
        z0, z1, s = k * Z / N, (k + 1) * Z / N, 1 if k % 2 == 0 else -1
        r = F + (T - F) * z1 / Z - 0.45
        q = min(r, 1.25)
        a = math.atan2(z1 - z0, 2 * q)
        for e in (-0.38, 0.38):
            part(STEEL, (0, s * 0.45 + e, (z0 + z1) / 2), (math.hypot(q, (z1 - z0) / 2), 0.025, 0.09), (0, -a * s, 0))
        n = 13
        for i in range(n):
            t = (i + 0.5) / n
            part(DECK, (s * (-q + 2 * q * t), s * 0.45, z0 + (z1 - z0) * t), (0.12, 0.36, 0.02), bevel=0.004)
        if k < N - 1:
            part(DECK, (s * (q + 0.1), 0, z1 - 0.03), (0.35, 0.95, 0.03))
    P = 2.6
    part(DECK, (0, 0, Z + 0.06), (P, P, 0.07))
    for s in (-1, 1):
        part(STEEL, (s * T, 0, Z - 0.1), (0.07, P, 0.1))
        for z in (0.55, 1.05):
            part(STEEL, (0, s * (P - 0.05), Z + z), (P, 0.025, 0.025))
            part(STEEL, (s * (P - 0.05), 0, Z + z), (0.025, P, 0.025))
        for u in (-1, -0.33, 0.33, 1):
            part(STEEL, (u * (P - 0.05), s * (P - 0.05), Z + 0.55), (0.03, 0.03, 0.5))
            if abs(u) < 1:
                part(STEEL, (s * (P - 0.05), u * (P - 0.05), Z + 0.55), (0.03, 0.03, 0.5))
    K = 1.8
    walls(siding('#b9b5a4', '#a5a190'), K * 2, K * 2, Z + 0.1, Z + 2.5)
    for face in FACE:
        for u in (-1.15, 0, 1.15):
            window(face, K, u if face != 'front' or u else 0, Z + 1.6, 1.0, 1.1, 'glass')
    e = K + 0.55
    zz = Z + 2.45
    block(tin(1, '#6f5a4c', '#7f6858', 0.06), [(-e, -e, zz), (e, -e, zz), (e, e, zz), (-e, e, zz), (0, 0, zz + 1.25)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (3, 2, 1, 0)])
    pole(STEEL, (0, 0, zz + 1.1), (0, 0, 18.0), 0.025, 5)
    finish('firetower', 40, 8.6, single=True)

elif WHICH == 'weigh':  # 14 x 7 x 4.5: the truck inspection building, with a wide window over the scale
    W, D, Z1 = 14.0, 7.0, 3.3
    part(CONCRETE, (0, 0, 0.0), (W / 2 + 0.05, D / 2 + 0.05, 0.2))
    walls(brick('#8b7a68', '#9d8b77'), W, D, 0.2, Z1)
    part(simple('fascia', '#5d6a5c', '#4e5a4e', 0.75, 6, 0.1, 0.4), (0, -0.4, Z1 + 0.3), (W / 2 + 0.6, D / 2 + 1.0, 0.32))
    part(simple('tar', '#4b4843', '#625d55', 0.97, 5, 0.4, 0.5), (0, -0.4, Z1 + 0.64), (W / 2 + 0.5, D / 2 + 0.9, 0.02), bevel=0)
    for u in (-3.3, -1.1, 1.1):
        window('front', D / 2, u, 1.85, 2.05, 1.35, 'glass')
    window('front', D / 2, 5.6, 1.85, 1.6, 1.35, 'glass')
    door('front', D / 2, 3.4, 0.2, 0.95, 2.15, ('#51615f', '#42504e'))
    words(PLATE, 'TRUCK INSPECTION STATION', 0.36, (0, -D / 2 - 1.42, Z1 + 0.3))
    for u in (-4.6, 0, 4.6):
        window('back', D / 2, u, 2.2, 1.2, 0.8)
    door('back', D / 2, 2.4, 0.2, col=('#7a7466', '#665f52'))
    for face in ('left', 'right'):
        window(face, W / 2, 0.6, 1.95, 1.4, 1.1)
    part(IRON, (3.2, 1.0, Z1 + 0.95), (0.7, 0.55, 0.3), bevel=0.03)
    pole(IRON, (-5.4, 1.4, Z1 + 0.6), (-5.4, 1.4, 4.5 + 1.5), 0.04, 6)
    for z in (5.2, 5.5):
        pole(IRON, (-5.9, 1.4, z), (-4.9, 1.4, z), 0.018, 4)
    for i in range(3):  # a scale plate in the lane out front
        part(IRON, (-4.4 + i * 3.4, -D / 2 - 3.2, 0.02), (1.6, 1.4, 0.04))
    finish('weigh', 33, 1.8, single=True)

else:  # 24 x 12: a paved pull-off with a stone wall along the drop. The front is the road side
    W, D = 24.0, 12.0
    m = Mat('paving')
    n, big = m.noise(22, 5, 0.75), m.noise(0.6, 5, 0.6, seed=2)
    crack = m.mul(m.ramp(m.cells(0.4, feature='DISTANCE_TO_EDGE'), 0.008, 0.002), m.ramp(m.noise(0.35, 3, seed=6), 0.5, 0.56))
    c = m.mix(m.ramp(big, 0.35, 0.65), '#5a5751', '#6d695f')
    c = m.mix(m.mul(m.ramp(n, 0.45, 0.7), 0.35), c, '#807b70')
    c = m.mix(m.mul(crack, 0.9), c, '#38402a')
    PAVE = m.done(c, 0.95, 0, m.add(m.mul(n, 0.3), m.mul(crack, -1)), 0.5, 0.01)
    LINE = simple('line', '#aaa694', '#8d897a', 0.9, 14, 0.1, 0.5)
    part(PAVE, (0, -0.4, -0.15), (W / 2, D / 2 - 0.4, 0.2), bevel=0)
    ROCK = stone()
    pts = [(-W / 2 + 0.3, -1.0), (-W / 2 + 0.7, 2.6), (-W / 2 + 3.4, D / 2 - 0.7), (0, D / 2 - 0.35), (W / 2 - 3.4, D / 2 - 0.7), (W / 2 - 0.7, 2.6), (W / 2 - 0.3, -1.0)]
    for a, b in zip(pts, pts[1:]):
        a, b = np.array(a), np.array(b)
        c, v = (a + b) / 2, b - a
        r = math.atan2(v[1], v[0])
        part(ROCK, (c[0], c[1], 0.2), (np.hypot(*v) / 2 + 0.1, 0.24, 0.62), (0, 0, r))
        part(CONCRETE, (c[0], c[1], 0.87), (np.hypot(*v) / 2 + 0.14, 0.3, 0.06), (0, 0, r))
    for x, y in pts:
        part(ROCK, (x, y, 0.3), (0.36, 0.36, 0.8))
        part(CONCRETE, (x, y, 1.13), (0.42, 0.42, 0.06))
    for i in range(7):
        part(LINE, (-7.5 + i * 2.5, 1.9, 0.052), (0.05, 2.1, 0.004), bevel=0)
    for x in (-3.0, 3.6):  # a map board and a pair of picnic seats
        part(BOARD, (x, 4.55, 0.45), (0.8, 0.2, 0.04))
        for s in (-0.6, 0.6):
            part(CONCRETE, (x + s, 4.55, 0.2), (0.07, 0.17, 0.22))
    for x in (-0.75, 0.75):
        part(BOARD, (x, 4.8, 0.95), (0.06, 0.06, 0.95))
    part(PLATE, (0, 4.72, 1.45), (0.95, 0.04, 0.5), (0.0, 0, 0))
    part(simple('map', '#6d7a5b', '#8b8a66', 0.8, 3, 0.05, 0.2), (0, 4.67, 1.4), (0.8, 0.012, 0.34), bevel=0)
    words(INK, 'SAMS GAP', 0.13, (0, 4.66, 1.84))
    finish('overlook', 36, 0.5, single=True)
