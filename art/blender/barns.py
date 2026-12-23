"""Farm and work buildings. After the folder: tobacco, redbarn, silo, sawmill, hamshack, hammast or shelter, and fast for a quick draft."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from house import *

WHICH = next(w for w in ('tobacco', 'redbarn', 'silo', 'sawmill', 'hamshack', 'hammast', 'shelter') if w in sys.argv)
Q = math.pi / 2


def upright(name, a, b, board=0.2):
    """Boards standing on end, whichever way the wall faces. A few have gone, and the dark shows through."""
    m = Mat(name)
    side = m.math('GREATER_THAN', m.math('ABSOLUTE', m.axis('Normal', 0)), 0.5)
    along = m.add(m.mul(m.axis(i=0), m.add(1, m.mul(side, -1))), m.mul(m.axis(i=1), side))
    k = m.add(m.mul(along, 1 / board), 100)
    f, n = m.math('FRACT', k), m.math('FLOOR', k)
    tone = m.math('FRACT', m.mul(m.math('SINE', m.mul(n, 12.99)), 437.5))
    grain, big = m.noise(12, 5, 0.7, stretch=(2, 2, 0.1), seed=3), m.noise(0.8, 5, 0.6, seed=2)
    col = m.mix(m.add(m.mul(tone, 0.55), m.mul(m.ramp(grain, 0.35, 0.65), 0.45)), a, b)
    bare = m.ramp(m.add(m.mul(big, 0.6), m.mul(grain, 0.45), m.mul(tone, 0.12)), 0.6, 0.68)
    col = m.mix(m.mul(bare, 0.75), col, '#7d7466')
    gap = m.ramp(m.math('ABSOLUTE', m.add(f, -0.5)), 0.43, 0.48)
    col = m.mix(m.mul(gap, 0.9), col, '#15120f')
    col = m.mix(m.ramp(tone, 0.965, 0.97), col, '#1b1713')
    return m.done(weather(m, col, 0.1, 0.5), 0.94, 0, m.add(m.mul(gap, -1), m.mul(grain, 0.25), m.mul(tone, 0.3)), 0.8, 0.02)


def leaf(mat, face, wall, u, w, h, z0=0.1, brace=True):
    """A plank door with a Z across it."""
    fix(mat, face, wall, u, z0 + h / 2, 0.06, (w / 2, 0.03, h / 2))
    if brace:
        for z in (0.14, 0.86):
            fix(BOARD, face, wall, u, z0 + h * z, 0.11, (w / 2, 0.02, 0.09))
        fix(BOARD, face, wall, u, z0 + h / 2, 0.11, (0.09, 0.02, math.hypot(w, h * 0.72) / 2 - 0.05), math.atan2(w, h * 0.72))


if WHICH == 'tobacco':  # 9.5 x 11 x 10: tall, narrow and black with age, with vents propped open to dry the leaf
    W, D, Z1, RISE = 9.5, 11.0, 6.6, 3.2
    WALL, DOOR = upright('wall', '#3b342c', '#554b3f'), upright('door', '#4a4136', '#5f5548', 0.18)
    part(stone(), (0, 0, -0.1), (W / 2 - 0.05, D / 2 - 0.05, 0.4))
    body(WALL, W, D, 0.25, Z1, RISE)
    roof(tin(1, rust=0.12), W, D, Z1, RISE, over=0.45, ends=0.4, sag=0.12)
    part(DARK, (0, -D / 2 - 0.005, 1.75), (1.6, 0.02, 1.5), bevel=0)
    leaf(DOOR, 'front', D / 2, -1.75, 1.6, 3.0, 0.25)
    leaf(DOOR, 'front', D / 2, 2.45, 1.6, 3.0, 0.25)
    for z, h in ((5.0, 1.6), (8.0, 0.9)):
        fix(DARK, 'front', D / 2, 0, z, 0.005, (0.55, 0.02, h / 2), bevel=0)
        fix(DOOR, 'front', D / 2, 0.95 if z < 6 else 0.8, z, 0.3, (0.4, 0.02, h / 2))
    for face in ('left', 'right'):  # every third board is a hinged vent
        for i in range(7):
            u = (i - 3) * 1.45
            fix(DARK, face, W / 2, u, 3.6, 0.005, (0.17, 0.02, 2.5), bevel=0)
            c, r = on(face, W / 2, u + 0.2, 3.6, 0.13)
            part(DOOR, c, (0.17, 0.018, 2.5), (0, 0, r - 0.75))
    leaf(DOOR, 'back', D / 2, 0, 2.0, 2.6, 0.25)
    finish('tobacco', 27, 4.4, single=True)

elif WHICH == 'redbarn':  # 11 x 16 x 9.5, with a two-pitch roof and a hay door
    W, D, Z0, Z1 = 11.0, 16.0, 0.35, 4.3
    WALL, DOOR, ROOF = upright('wall', '#6e3a30', '#7d463a'), upright('door', '#75402f', '#6a382c', 0.18), tin(1, rust=0.06)
    X, Y = W / 2, D / 2
    KX, KZ, TOP = 3.7, 7.4, 9.2  # where the roof bends, and the ridge
    part(stone(), (0, 0, -0.1), (X - 0.05, Y - 0.05, 0.5))
    p = [(x, y, z) for y in (-Y, Y) for x, z in ((-X, Z0), (X, Z0), (X, Z1), (KX, KZ), (0, TOP), (-KX, KZ), (-X, Z1))]
    block(WALL, p, [(0, 1, 2, 3, 4, 5, 6), (13, 12, 11, 10, 9, 8, 7), (1, 8, 9, 2), (7, 0, 6, 13)])
    for s in (-1, 1):
        for (x0, z0), (x1, z1), ov in (((0, TOP), (KX, KZ), 0.0), ((KX, KZ), (X, Z1), 0.5)):
            v = np.array([x1 - x0, z1 - z0])
            n = np.hypot(*v)
            e = np.array([x1, z1]) + v / n * ov
            c, a = (np.array([x0, z0]) + e) / 2, math.atan2(-v[1], v[0])
            half = np.hypot(*(e - [x0, z0])) / 2
            part(ROOF, (s * (c[0] + 0.05 * math.sin(a)), 0, c[1] + 0.07), (half + 0.03, Y + 0.4, 0.045), (0, s * a, 0))
            for k in (-1, 1):
                part(TRIM, (s * c[0], k * (Y + 0.36), c[1] - 0.07), (half, 0.03, 0.1), (0, s * a, 0))
    part(ROOF, (0, 0, TOP + 0.13), (0.16, Y + 0.4, 0.03))
    for x in (-1, 1):
        for y in (-1, 1):
            part(TRIM, (x * X, y * Y, (Z0 + Z1) / 2), (0.09, 0.09, (Z1 - Z0) / 2))
    for u in (-1.12, 1.12):
        leaf(DOOR, 'front', Y, u, 2.2, 3.3, Z0)
    part(IRON, (0, -Y - 0.13, Z0 + 3.45), (3.4, 0.04, 0.05))
    fix(DARK, 'front', Y, 0, 6.2, 0.01, (0.8, 0.02, 0.95), bevel=0)
    for s in (-1, 1):
        fix(TRIM, 'front', Y, s * 0.88, 6.2, 0.04, (0.08, 0.04, 1.03))
        fix(TRIM, 'front', Y, 0, 6.2 + s * 1.0, 0.04, (0.96, 0.045, 0.08))
        window('front', Y, s * 4.0, 2.1, 0.8, 0.9)
    part(BOARD, (0, -Y - 0.5, 8.75), (0.08, 0.8, 0.1))  # the beam the hay rope hung from
    for face in ('left', 'right'):
        for u in (-5.5, -1.8, 1.8, 5.5):
            window(face, X, u, 2.4, 0.8, 0.8)
    leaf(DOOR, 'back', Y, 0, 2.4, 2.8, Z0)
    finish('redbarn', 37, 4.4, single=True)

elif WHICH == 'silo':  # 4.5 across, 12 high: concrete staves in iron hoops under a tin dome
    m = Mat('stave')
    n, big, runs = m.noise(8, 6, 0.7), m.noise(0.9, 5, 0.6, seed=2), m.noise(3, 5, 0.6, stretch=(1, 1, 0.06), seed=3)
    c = m.mix(m.ramp(big, 0.35, 0.65), '#8f8a7e', '#a8a295')
    c = m.mix(m.mul(m.ramp(n, 0.45, 0.7), 0.35), c, '#6b665b')
    c = m.mix(m.mul(m.ramp(runs, 0.5, 0.72), 0.55), c, '#6d5442')
    row = m.ramp(m.math('ABSOLUTE', m.add(lines(m, 2, 0.75), -0.5)), 0.47, 0.49)
    STAVE = m.done(weather(m, m.mix(m.mul(row, 0.6), c, '#4b463d'), 0.1, 0.4), 0.93, 0, m.add(m.mul(row, -1), m.mul(n, 0.3)), 0.6, 0.012)
    for A, k in ((H, 48), (L, 20)):
        A.append(prim('cylinder', STAVE, (0, 0, 4.9), vertices=k, radius=2.2, depth=10.2, end_fill_type='NOTHING'))
        d = lathe(tin(1, rust=0.02), [(2.32, 0.0), (2.2, 0.35), (1.75, 1.05), (1.0, 1.6), (0.0, 1.85)], k)
        d.rotation_euler, d.location = (0, -Q, 0), (0, 0, 9.98)
        A.append(d)
        for i in range(12):
            z = 0.7 + i * 0.8
            h = prim('cylinder', IRON, (0, 0, z), vertices=k, radius=2.225, depth=0.05, end_fill_type='NOTHING')
            if A is H:
                A.append(h)
            else:
                bpy.data.objects.remove(h)
    for z in np.arange(1.0, 9.6, 0.86):  # the chute up the front
        part(BOARD, (0, -2.25, z), (0.36, 0.07, 0.4))
    for s in (-1, 1):
        pole(IRON, (s * 0.5, -2.3, 0.2), (s * 0.5, -2.3, 10.2), 0.03, 5)
    finish('silo', 25, 5.6, single=True)

elif WHICH == 'sawmill':  # 10 x 24 x 6.5: a long tin roof on posts, half walled, with the saw and its track inside
    W, D, Z1, RISE = 10.0, 24.0, 4.0, 2.2
    WALL, ROOF = upright('wall', '#6f6455', '#857967'), tin(1, rust=0.1)
    part(CONCRETE, (0, 0, -0.1), (W / 2, D / 2, 0.22))
    for y in np.linspace(-D / 2 + 0.15, D / 2 - 0.15, 7):
        for x in (-W / 2 + 0.15, W / 2 - 0.15):
            part(BOARD, (x, y, 2.0), (0.13, 0.13, 2.0))
        part(BOARD, (0, y, Z1 - 0.05), (W / 2, 0.07, 0.13))
        for s in (-1, 1):
            part(BOARD, (s * W / 4, y, Z1 + RISE / 2 - 0.12), (math.hypot(W / 2, RISE) / 2, 0.06, 0.1), (0, s * math.atan2(RISE, W / 2), 0))
    roof(ROOF, W, D, Z1, RISE, over=0.6, ends=0.5)
    y1 = D / 2
    block(WALL, [(-W / 2, y1, 0.1), (W / 2, y1, 0.1), (W / 2, y1, Z1), (-W / 2, y1, Z1), (0, y1, Z1 + RISE), (-W / 2, y1 - 0.1, 0.1), (W / 2, y1 - 0.1, 0.1), (W / 2, y1 - 0.1, Z1), (-W / 2, y1 - 0.1, Z1), (0, y1 - 0.1, Z1 + RISE)], [(1, 0, 3, 4, 2), (5, 6, 7, 9, 8)])
    part(WALL, (-W / 2 + 0.05, 6.0, 1.9), (0.05, 6.0, 1.8))
    part(WALL, (W / 2 - 0.05, 9.0, 1.9), (0.05, 3.0, 1.8))
    block(WALL, [(-W / 2, -y1, Z1), (W / 2, -y1, Z1), (0, -y1, Z1 + RISE), (-W / 2, -y1 + 0.1, Z1), (W / 2, -y1 + 0.1, Z1), (0, -y1 + 0.1, Z1 + RISE)], [(0, 1, 2), (4, 3, 5), (1, 0, 3, 4)])
    for x in (0.4, 1.5):  # the track, the carriage and a log on it
        part(IRON, (x, -2.0, 0.24), (0.04, 9.0, 0.08))
    part(DECK, (0.95, -5.5, 0.48), (0.8, 2.6, 0.08))
    pole(simple('bark', '#5d4a38', '#77624b', 0.95, 8, 0.5), (1.0, -7.9, 0.98), (1.0, -3.2, 0.98), 0.42, 9)
    part(IRON, (-0.6, -0.4, 0.8), (0.5, 0.8, 0.6))
    for A, k in ((H, 40), (L, 16)):
        A.append(prim('cylinder', IRON, (0.12, -0.4, 1.35), (0, Q, 0), vertices=k, radius=0.75, depth=0.03))
    part(DARK, (-2.6, 1.6, 0.85), (0.6, 1.1, 0.7), bevel=0.05)  # the engine
    for i in range(5):  # sawn boards, stacked
        part(BOARD, (-3.2, -6.4, 0.3 + i * 0.2), (0.85, 2.3, 0.07))
        part(DARK, (-3.2, -6.4, 0.2 + i * 0.2), (0.8, 2.2, 0.03), bevel=0)
    finish('sawmill', 45, 2.8, single=True)

elif WHICH == 'hamshack':  # 4.5 x 6 x 3.6: a hobby shed, wires coming in through the wall
    W, D, Z0, Z1, RISE = 4.5, 6.0, 0.3, 2.65, 0.9
    part(CONCRETE, (0, 0, 0.0), (W / 2 - 0.02, D / 2 - 0.02, 0.32))
    WALL = upright('wall', '#6f7a6c', '#808a7b', 0.3)
    body(WALL, W, D, Z0, Z1, RISE)
    for x in (-1, 1):
        for y in (-1, 1):
            part(TRIM, (x * W / 2, y * D / 2, (Z0 + Z1) / 2), (0.055, 0.055, (Z1 - Z0) / 2))
    roof(tin(1, rust=0.04), W, D, Z1, RISE, over=0.3, ends=0.3)
    door('front', D / 2, -0.8, Z0, 0.88, 1.98, ('#5e4a3b', '#4f3e32'))
    window('front', D / 2, 1.05, 1.65, 0.9, 0.9)
    for face, u in (('left', -0.8), ('right', 0.8)):
        window(face, W / 2, u, 1.65, 1.0, 0.85)
    steps(-0.8, -D / 2, Z0, 1.0, 1)
    part(IRON, (W / 2 + 0.12, -1.6, 1.3), (0.12, 0.2, 0.28))  # the box where the aerials come in
    for i in range(3):
        pole(DARK, (W / 2 + 0.14, -1.7 + i * 0.1, 1.55), (W / 2 + 0.02, -1.7 + i * 0.1, 2.6), 0.014, 4)
    for s in (-1, 1):  # solar panels on the roof
        part(DARK, (W / 4, s * 0.85, 3.27), (0.75, 0.75, 0.025), (0, math.atan2(RISE, W / 2), 0))
    pole(IRON, (-1.3, 2.0, 2.9), (-1.3, 2.0, 3.9), 0.06, 6)
    finish('hamshack', 15, 1.6, single=True, game=512)

elif WHICH == 'hammast':  # 12 high: a thin lattice mast with a beam aerial and guy wires
    r, T = 0.28, 11.2
    P = [(r * math.cos(a), r * math.sin(a)) for a in (Q, Q + 2.0944, Q + 4.1888)]
    part(CONCRETE, (0, 0, 0.0), (0.5, 0.5, 0.15))
    for x, y in P:
        pole(IRON, (x, y, 0.1), (x * 0.7, y * 0.7, T), 0.025, 4)
    for i in range(16):
        z0, z1 = 0.2 + i * 0.69, 0.2 + (i + 1) * 0.69
        for k in range(3):
            a, b = P[(k + i) % 3], P[(k + i + 1) % 3]
            f0, f1 = 1 - 0.3 * z0 / T, 1 - 0.3 * z1 / T
            pole(IRON, (a[0] * f0, a[1] * f0, z0), (b[0] * f1, b[1] * f1, z1), 0.012, 3)
    pole(IRON, (0, 0, T - 0.6), (0, 0, 12.0), 0.03, 5)
    pole(IRON, (0, -1.7, 11.7), (0, 1.7, 11.7), 0.028, 5)
    for i, w in enumerate((1.9, 1.7, 1.55, 1.4)):
        y = -1.6 + i * 1.05
        pole(IRON, (-w, y, 11.74), (w, y, 11.74), 0.014, 4)
    for k in range(3):
        a = Q + math.pi / 3 + k * 2.0944
        pole(DARK, (0, 0, 8.6), (4.2 * math.cos(a), 4.2 * math.sin(a), 0.0), 0.012, 3)
        part(CONCRETE, (4.2 * math.cos(a), 4.2 * math.sin(a), 0.0), (0.14, 0.14, 0.1))
    finish('hammast', 24, 6, single=True, game=512)

else:  # 6 x 4 x 3.2: the trail shelter, three log walls and a sleeping deck, open at the front
    W, D, Z0, R = 6.0, 4.0, 0.35, 0.13
    LOG = simple('log', '#6b5a47', '#867460', 0.95, 7, 0.45, 0.45)
    for x in (-W / 2 + 0.2, 0, W / 2 - 0.2):
        for y in (-D / 2 + 0.2, D / 2 - 0.2):
            part(stone(), (x, y, 0.05), (0.22, 0.22, 0.25))
    part(DECK, (0, 0.2, Z0 + 0.2), (W / 2 - 0.15, D / 2 - 0.35, 0.06))
    for i in range(7):
        z = Z0 + 0.12 + i * 0.25
        pole(LOG, (-W / 2 - 0.2, D / 2 - 0.13, z), (W / 2 + 0.2, D / 2 - 0.13, z), R, 7)
        for s in (-1, 1):
            pole(LOG, (s * (W / 2 - 0.13), -D / 2, z + 0.12), (s * (W / 2 - 0.13), D / 2 + 0.2, z + 0.12), R, 7)
    pole(LOG, (-W / 2 - 0.3, -D / 2 + 0.1, 2.75), (W / 2 + 0.3, -D / 2 + 0.1, 2.75), R, 7)
    for s in (-1, 1):
        pole(LOG, (s * (W / 2 - 0.13), -D / 2 + 0.1, 0.2), (s * (W / 2 - 0.13), -D / 2 + 0.1, 2.75), R, 7)
        block(LOG, [(s * (W / 2 - 0.1), D / 2, 2.0), (s * (W / 2 - 0.1), -D / 2 + 0.1, 2.0), (s * (W / 2 - 0.1), -D / 2 + 0.1, 2.75), (s * (W / 2 - 0.2), D / 2, 2.0), (s * (W / 2 - 0.2), -D / 2 + 0.1, 2.0), (s * (W / 2 - 0.2), -D / 2 + 0.1, 2.75)], [(0, 1, 2), (0, 2, 1), (3, 5, 4), (3, 4, 5)])
    a = math.atan2(0.85, D)
    part(shingle(0), (0, -0.25, 2.66), (W / 2 + 0.45, (D + 1.3) / 2 / math.cos(a), 0.05), (-a, 0, 0))
    # a fire ring out in front and somebody's bench
    for i in range(9):
        t = i * 0.698
        part(stone(), (math.cos(t) * 0.55, -D / 2 - 1.7 + math.sin(t) * 0.55, 0.05), (0.14, 0.12, 0.13), (0, 0, t))
    part(DARK, (0, -D / 2 - 1.7, 0.02), (0.42, 0.42, 0.03), bevel=0)
    pole(LOG, (-2.6, -D / 2 - 1.5, 0.2), (-1.2, -D / 2 - 2.2, 0.2), 0.2, 8)
    finish('shelter', 17, 1.3, single=True)
