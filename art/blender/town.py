"""The school, the country store with its pumps, and the church with its cemetery. After the folder: school (add the word
boarded: it was left long before the war), store, pumps, church or cemetery, and fast for a quick draft."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from house import *

WHICH = next(w for w in ('school', 'store', 'pumps', 'church', 'cemetery') if w in sys.argv)


def corners(w, d, z0, z1, r=0.07):
    for x in (-1, 1):
        for y in (-1, 1):
            part(TRIM, (x * w / 2, y * d / 2, (z0 + z1) / 2), (r, r, (z1 - z0) / 2))


if WHICH == 'school':  # 28 x 14: one tall floor of classrooms over a crawl space, with a brick entrance in the middle
    W, D, Z0, Z1, RISE = 28.0, 14.0, 1.0, 4.7, 3.1
    WALL, ROOF = brick('#74443a', '#8a5747', ivy=0.1), shingle(0, '#4e4b47', '#645f58')
    part(CONCRETE, (0, 0, 0.3), (W / 2 + 0.06, D / 2 + 0.06, 0.72))
    body(WALL, W, D, Z0, Z1, RISE, 'x')
    roof(ROOF, W, D, Z1, RISE, 'x', 0.5, 0.4, 0.07, sag=0.3)
    part(CONCRETE, (0, 0, Z1 - 0.32), (W / 2 + 0.03, D / 2 + 0.03, 0.1))
    # classroom windows in fours, front and back
    for face in ('front', 'back'):
        for g in (-10.6, -5.6, 5.6, 10.6) if face == 'front' else (-10.6, -5.6, 0, 5.6, 10.6):
            for i in range(4):
                window(face, D / 2, g + (i - 1.5) * 1.08, 2.95, 0.88, 2.1, SEED.choice(['broken', 'boards', 'ply', 'glass'], p=[0.42, 0.26, 0.2, 0.12]))
    for face in ('left', 'right'):
        for u in (-4, 4):
            window(face, W / 2, u, 2.95, 0.95, 2.1)
        window(face, W / 2, 0, 6.0, 1.0, 1.1, 'broken')
    # the entrance: a gable of its own, stepping forward
    E, P = 5.6, 1.1
    y0 = -D / 2 - P
    top = Z1 + 0.7
    pts = [(-E / 2, y0, 0), (E / 2, y0, 0), (E / 2, -D / 2 + 3, 0), (-E / 2, -D / 2 + 3, 0), (-E / 2, y0, top), (E / 2, y0, top), (E / 2, -D / 2 + 3, top), (-E / 2, -D / 2 + 3, top), (0, y0, top + 1.3), (0, -D / 2 + 4.5, top + 1.3)]
    block(WALL, pts, [(0, 1, 5, 8, 4), (1, 2, 6, 5), (3, 0, 4, 7)])
    for s in (-1, 1):
        a = math.atan2(1.3, E / 2)
        part(ROOF, (s * E / 4 * 1.05, -D / 2 + 1.7, top + 0.68), (E / 4 / math.cos(a) * 1.12, 2.95, 0.05), (0, s * a, 0))
        part(CONCRETE, (s * E / 4 * 1.05, y0 - 0.02, top + 0.6), (E / 4 / math.cos(a) * 1.1, 0.09, 0.1), (0, s * a, 0))
        part(CONCRETE, (s * 1.35, y0 - 0.06, Z0 + 1.55), (0.2, 0.12, 1.55))
    part(CONCRETE, (0, y0 - 0.06, Z0 + 3.2), (1.75, 0.14, 0.2))
    part(DARK, (0, y0 - 0.005, Z0 + 1.45), (1.15, 0.02, 1.45), bevel=0)
    for s in (-1, 1):
        door('front', D / 2 + P, s * 0.5, Z0, 0.96, 2.15, ('#6a5340', '#574434'), boarded=s < 0)
    for s in (-1, 1):
        fix(GLASS, 'front', D / 2 + P, s * 0.5, Z0 + 2.6, 0.03, (0.42, 0.012, 0.2), bevel=0)
    part(CONCRETE, (0, y0 - 0.04, top - 0.35), (2.3, 0.06, 0.3))
    words(DARK, 'FLAG POND SCHOOL', 0.4, (0, y0 - 0.105, top - 0.36))
    part(CONCRETE, (0, y0 - 0.35, Z0 / 2 - 0.05), (1.7, 0.36, Z0 / 2 + 0.05))
    steps(0, y0 - 0.7, Z0, 2.6)
    part(brick(name='stack'), (7.5, 2.2, 5.0), (0.45, 0.45, 3.0))
    part(CONCRETE, (7.5, 2.2, 8.0), (0.52, 0.52, 0.06))
    for x in (-13.2, 13.2):  # gutters, one hanging loose
        pole(IRON, (x, -D / 2 - 0.1, 0.1), (x + (0.5 if x > 0 else 0), -D / 2 - 0.12, Z1 - 0.1), 0.05, 6)
    finish('school', 46, 2.6, single=True)

elif WHICH == 'store':  # 11 x 13: a board building with a tall square front, a deep porch and a bench
    W, D, Z0, Z1, RISE = 11.0, 13.0, 0.45, 3.5, 2.0
    WALL, ROOF, FRONT = siding('#b9b29c', '#a69e88'), tin(1, rust=0.04), siding('#8a5446', '#7a4a3e', name='front')
    part(CONCRETE, (0, 0, 0.0), (W / 2 - 0.03, D / 2 - 0.03, 0.46))
    body(WALL, W, D, Z0, Z1, RISE)
    corners(W, D, Z0, Z1)
    roof(ROOF, W, D, Z1, RISE, over=0.3, ends=0.0)
    y = -D / 2
    part(FRONT, (0, y - 0.05, (Z0 + 5.7) / 2), (W / 2 + 0.12, 0.08, (5.7 - Z0) / 2))
    part(TRIM, (0, y - 0.09, 5.75), (W / 2 + 0.25, 0.17, 0.08))
    for x in (-1, 1):
        part(TRIM, (x * (W / 2 + 0.08), y - 0.07, 3.1), (0.09, 0.1, 2.6))
    SIGN = simple('sign', '#cfc7ac', '#bdb394', 0.8, 6, 0.1, 0.35)
    part(SIGN, (0, y - 0.17, 4.75), (3.9, 0.035, 0.42))
    words(simple('letters', '#3a2a22', '#4a382d', 0.8), 'COUNTRY STORE', 0.62, (0, y - 0.215, 4.74))
    # porch
    P = 2.5
    part(DECK, (0, y - P / 2 - 0.1, Z0 - 0.06), (W / 2, P / 2, 0.06))
    part(TRIM, (0, y - P - 0.08, Z0 - 0.17), (W / 2, 0.02, 0.1))
    a = math.atan2(0.5, P + 0.2)
    part(tin(0, rust=0.06, name='porchtin'), (0, y - P / 2 - 0.2, 3.35), (W / 2 + 0.2, (P + 0.3) / 2 / math.cos(a), 0.03), (a, 0, 0))
    part(TRIM, (0, y - P, 2.98), (W / 2, 0.05, 0.09))
    for i in range(5):
        x = -W / 2 + 0.15 + i * (W - 0.3) / 4
        part(TRIM, (x, y - P, (Z0 + 2.95) / 2), (0.07, 0.07, (2.95 - Z0) / 2))
        part(CONCRETE, (x, y - P, 0.1), (0.15, 0.15, 0.28))
    for s in (-0.5, 0.5):
        door('front', D / 2 + 0.13, s * 0.98, Z0, 0.92, 2.15, ('#4d5d50', '#3f4d42'))
    for u, h in ((-3.2, 'glass'), (3.2, 'ply')):
        window('front', D / 2 + 0.13, u, 1.75, 2.6, 1.6, h)
    for u in (-3.6, 0.4):
        window('left', W / 2, u, 1.95, 0.9, 1.1)
        window('right', W / 2, -u, 1.95, 0.9, 1.1)
    door('back', D / 2, 2.4, Z0, col=('#7a7466', '#665f52'))
    part(CONCRETE, (-2.4, D / 2 + 0.42, 0.08), (0.7, 0.42, 0.3))
    window('back', D / 2, -1.6, 1.95, 0.9, 1.1)
    steps(0, y - P - 0.1, Z0, 2.6)
    # bench, ice chest, barrel and crates
    for z, yy, h in ((Z0 + 0.45, -0.5, (0.8, 0.2, 0.025)), (Z0 + 0.8, -0.28, (0.8, 0.02, 0.17))):
        part(DECK, (-3.3, y + yy, z), h)
    for x in (-4.0, -2.6):
        part(DECK, (x, y - 0.48, Z0 + 0.22), (0.03, 0.19, 0.22))
    part(simple('chest', '#a9aca4', '#8f938b', 0.5, 6, 0.1, 0.5), (4.5, y - 0.6, Z0 + 0.45), (0.62, 0.38, 0.45), bevel=0.03)
    pole(IRON, (2.0, y - 0.55, Z0), (2.0, y - 0.55, Z0 + 0.86), 0.28, 10)
    part(BOARD, (2.95, y - 0.5, Z0 + 0.18), (0.3, 0.22, 0.18), (0, 0, 0.2))
    part(BOARD, (2.9, y - 0.5, Z0 + 0.5), (0.27, 0.2, 0.14), (0, 0, -0.15))
    pole(IRON, (-2.6, 3.4, 4.0), (-2.6, 3.4, 5.9), 0.1)
    finish('store', 29, 2.2, single=True)

elif WHICH == 'pumps':  # an island 4 x 1.2 with two old pumps and a lamp post
    part(CONCRETE, (0, 0, 0.0), (2.0, 0.6, 0.16), bevel=0.04)
    CASE, WHITE = simple('case', '#7d4236', '#6b382e', 0.5, 7, 0.12, 0.5), simple('white', '#c6c2b4', '#aaa593', 0.5, 7, 0.12, 0.5)
    for x in (-1.1, 1.1):
        part(CASE, (x, 0, 0.62), (0.3, 0.22, 0.46), bevel=0.03)
        part(WHITE, (x, 0, 1.36), (0.3, 0.2, 0.29), bevel=0.05)
        for s in (-1, 1):
            part(DARK, (x, s * 0.2, 1.42), (0.21, 0.012, 0.13), bevel=0)
            for i in range(3):
                part(WHITE, (x - 0.12 + i * 0.12, s * 0.214, 1.45), (0.04, 0.004, 0.05), only_high=True)
        pts = [(x + 0.32, 0, 1.2), (x + 0.44, 0, 0.8), (x + 0.42, 0.02, 0.4), (x + 0.36, 0.03, 0.75), (x + 0.33, 0.04, 1.02)]
        for a, b in zip(pts, pts[1:]):
            pole(DARK, a, b, 0.022, 5)
        part(IRON, (x + 0.35, 0.04, 1.05), (0.03, 0.03, 0.1))
    pole(IRON, (0, 0, 0.1), (0, 0, 3.7), 0.05, 6)
    pole(IRON, (0, 0, 3.7), (0, -0.7, 3.95), 0.035, 5)
    part(WHITE, (0, -0.8, 3.92), (0.2, 0.2, 0.06), bevel=0.04)
    for x in (-1.85, 1.85):
        pole(simple('post', '#b59a3c', '#93803a', 0.7), (x, 0, -0.1), (x, 0, 0.95), 0.075, 8)
    finish('pumps', 9, 1.4, single=True, game=512)

elif WHICH == 'church':  # 8.5 x 15, the steeple over the door, 15 to the top of the cross
    W, D, Z0, Z1, RISE = 8.5, 15.0, 0.55, 4.0, 3.3
    WALL, ROOF, LOUVRE = siding('#d9d6ca', '#cbc7b9', worn=-0.05), shingle(1, '#4c4d4e', '#62615e'), plank('#b9b5a7', '#9f9b8c', 2, 0.11, 'louvre')
    part(stone(), (0, 0, -0.05), (W / 2 - 0.03, D / 2 - 0.03, 0.62))
    body(WALL, W, D, Z0, Z1, RISE)
    corners(W, D, Z0, Z1, 0.09)
    roof(ROOF, W, D, Z1, RISE, over=0.4, ends=0.3)
    y, T = -D / 2 + 0.9, 1.25
    part(WALL, (0, y, 5.3), (T, T, 4.6), bevel=0)  # the tower
    for x in (-1, 1):
        for k in (-1, 1):
            part(TRIM, (x * T, y + k * T, 7.0), (0.07, 0.07, 2.9))
    part(TRIM, (0, y, 7.75), (T + 0.12, T + 0.12, 0.07))
    part(TRIM, (0, y, 9.93), (T + 0.2, T + 0.2, 0.09))
    for face, u in (('front', T - y), ('back', T + y), ('left', T), ('right', T)):
        side = -y if face == 'left' else y if face == 'right' else 0
        fix(LOUVRE, face, u, side, 8.8, 0.03, (0.45, 0.03, 0.75))
        for s in (-1, 1):
            fix(TRIM, face, u, side + s * 0.5, 8.8, 0.045, (0.06, 0.045, 0.82))
        fix(TRIM, face, u, side, 9.6, 0.045, (0.56, 0.05, 0.06))
    p = [(-T - 0.28, y - T - 0.28, 9.98), (T + 0.28, y - T - 0.28, 9.98), (T + 0.28, y + T + 0.28, 9.98), (-T - 0.28, y + T + 0.28, 9.98), (0, y, 14.0)]
    block(ROOF, p, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)])
    part(TRIM, (0, y, 14.4), (0.05, 0.05, 0.6))
    part(TRIM, (0, y, 14.6), (0.3, 0.05, 0.05))

    def tall(face, wall, u):  # a tall window with a pointed top
        window(face, wall, u, 2.3, 0.8, 2.0, 'glass')
        for s in (-1, 1):
            fix(TRIM, face, wall, u + s * 0.22, 3.62, 0.03, (0.33, 0.035, 0.05), s * 0.72)
        fix(GLASS, face, wall, u, 3.5, 0.012, (0.2, 0.01, 0.16), bevel=0)

    for u in (-5.2, -2.1, 1.0, 4.1):
        tall('left', W / 2, u)
        tall('right', W / 2, -u)
    for u in (-3.0, 3.0):
        tall('front', D / 2, u)
        tall('back', D / 2, u * 0.75)
    f = -(y - T)
    for s in (-0.5, 0.5):
        door('front', f, s * 0.94, Z0, 0.88, 2.25, ('#6b3529', '#592c22'))
    fix(TRIM, 'front', f, 0, 3.05, 0.03, (1.15, 0.05, 0.08))
    window('front', f, 0, 5.6, 0.7, 1.1, 'glass')
    part(CONCRETE, (0, y - T - 0.45, Z0 / 2 - 0.05), (1.3, 0.46, Z0 / 2 + 0.05))
    steps(0, y - T - 0.9, Z0, 2.3)
    for s in (-1, 1):
        pole(IRON, (s * 1.2, y - T - 0.85, 0.5), (s * 1.2, y - T - 0.85, 1.4), 0.025, 5)
        pole(IRON, (s * 1.2, y - T - 0.05, 1.45), (s * 1.2, y - T - 0.85, 1.4), 0.025, 5)
    finish('church', 40, 5.4, single=True)

else:  # 14 x 10: old stones in crooked rows inside a low iron fence. They go well into the ground, because it stands on a slope
    G = [simple(f'stone{i}', a, b, 0.92, 6, 0.4, 0.55) for i, (a, b) in enumerate([('#8f8d84', '#a5a297'), ('#6f7069', '#85857c'), ('#a8a192', '#bdb6a5')])]
    for r in range(4):
        for i in range(8):
            if SEED.random() < 0.22:
                continue
            x, y = -5.6 + i * 1.6 + SEED.uniform(-0.2, 0.2), -3.6 + r * 2.4 + SEED.uniform(-0.15, 0.15)
            m, h, w = G[SEED.integers(3)], SEED.uniform(0.3, 0.55), SEED.uniform(0.2, 0.32)
            t = (SEED.uniform(-0.13, 0.13), SEED.uniform(-0.1, 0.1), SEED.uniform(-0.08, 0.08))
            kind = SEED.random()
            if kind < 0.5:  # rounded top
                part(m, (x, y, h / 2 - 0.35), (w, 0.06, h / 2 + 0.35), t)
                for A, n in ((H, 32), (L, 10)):
                    o = prim('cylinder', m, (x + t[1] * h, y - t[0] * h, h), (math.pi / 2, 0, 0), vertices=n, radius=w, depth=0.12)
                    A.append(o)
            elif kind < 0.8:
                part(m, (x, y, h / 2 - 0.35), (w, 0.07, h / 2 + 0.4), t)
                part(m, (x, y, 0.0), (w + 0.1, 0.15, 0.1))
            elif kind < 0.92:  # a cross
                part(m, (x, y, 0.1), (0.055, 0.05, 0.75), t)
                part(m, (x + t[1] * 0.5, y, 0.55), (0.24, 0.05, 0.055), t)
            else:  # a tall family stone
                part(m, (x, y, 0.0), (0.38, 0.32, 0.2))
                part(m, (x, y, 0.8), (0.2, 0.2, 0.75))
                part(m, (x, y, 1.6), (0.26, 0.26, 0.06))
    X, Y = 6.9, 4.9
    run = [((-X, -Y), (-1.2, -Y)), ((1.2, -Y), (X, -Y)), ((X, -Y), (X, Y)), ((X, Y), (-X, Y)), ((-X, Y), (-X, -Y))]
    for a, b in run:
        a, b = np.array(a), np.array(b)
        n = max(2, round(np.hypot(*(b - a)) / 1.95))
        for i in range(n + 1):
            q = a + (b - a) * i / n
            part(IRON, (q[0], q[1], 0.1), (0.035, 0.035, 0.85))
        c, half = (a + b) / 2, np.hypot(*(b - a)) / 2
        flat = abs(b[1] - a[1]) < 0.1
        for z in (0.3, 0.8):
            part(IRON, (c[0], c[1], z), (half, 0.016, 0.016) if flat else (0.016, half, 0.016))
    finish('cemetery', 21, 0.4, single=True, game=512)
