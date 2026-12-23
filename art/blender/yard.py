"""Things that stand in yards, fields and along the roads. After the folder: one of the names in WHAT below, and fast for a quick draft.
Three years of little upkeep: grey wood, faded paint, some rust."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from house import *

WHAT = ('woodpile', 'proptank', 'mailbox', 'haybale', 'laundry', 'picket', 'fencepost', 'powerpole', 'footbridge', 'rockA', 'rockB', 'logs', 'lumber', 'crate', 'sandbarrel', 'cone')
WHICH = next(w for w in WHAT if w in sys.argv)
Q = math.pi / 2
R = SEED.uniform

BARK = simple('bark', '#5d5145', '#786b5b', 0.97, 13, 0.7, 0.3)
CUT = simple('cut', '#a68d69', '#8b7455', 0.95, 16, 0.3, 0.3)
GREY = plank('#857c6e', '#6a6155', 0, 5, 'grey')
IRON = simple('iron', '#6e4a35', '#8a6449', 0.9, 9, 0.3, 0.3)
STEEL = simple('steel', '#84847e', '#979790', 0.7, 9, 0.1, 0.5)
DARK = simple('dark', '#262420', '#34312c', 0.9, 9, 0.1, 0.2)


def log(a, b, r, n=8, ends=True):
    """A round log with pale sawn ends."""
    pole(BARK, a, b, r, n)
    if ends:
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized() * 0.006
        pole(CUT, tuple(a - d), tuple(a + d), r * 0.88, n)
        pole(CUT, tuple(b - d), tuple(b + d), r * 0.88, n)


def shape(g, d, mat, n):
    o = g.mesh(d, WHICH, mat)
    H.append(o)
    L.append(thin(o, n))


size, game, dist, mid, ext, reach = 1024, 512, 5, 0.5, 0.04, 0.12

if WHICH == 'woodpile':  # 2.2 x 0.55 x 1.15: split wood between two posts, with a sheet of tin on top
    for row in range(7):
        n = 13 - row % 2
        for i in range(n):
            x, z = (i - (n - 1) / 2) * 0.165 + R(-0.012, 0.012), 0.16 + row * 0.142
            r, y = R(0.066, 0.084), R(-0.04, 0.04)
            k = int(R(3, 7))
            H.append(tube(BARK, (x, y - 0.24, z), (x, y + 0.24, z), r, k))
            for s in (-1, 1):
                H.append(tube(CUT, (x, y + s * 0.24, z), (x, y + s * 0.246, z), r * 0.93, k))
    H.append(cube(DARK, (0, 0, 0.6), (1.03, 0.16, 0.5), bevel=0))
    L.append(cube(BARK, (0, 0, 0.6), (1.09, 0.275, 0.53), bevel=0))
    for s in (-1, 1):
        part(GREY, (s * 1.14, 0, 0.62), (0.045, 0.05, 0.62))
        part(GREY, (0, s * 0.17, 0.05), (1.2, 0.045, 0.045))
    part(tin(0, rust=0.12), (0.03, 0, 1.17), (1.24, 0.36, 0.012), (0.07, 0.02, 0.01))
    for x in (-0.6, 0.5):
        part(simple('block', '#8c877c', '#9d988c', 0.95, 12), (x, 0.03, 1.22), (0.19, 0.09, 0.05), (0, 0, x))
    ext, reach, dist = 0.09, 0.3, 4.6

elif WHICH == 'proptank':  # 2.9 long, 1.25 high
    W = simple('white', '#b5b2a6', '#a19d8f', 0.6, 4, 0.05, 0.75)
    g = Grid((-1.6, -0.6, 0.1), (1.6, 0.6, 1.35), 0.02 if FAST else 0.012)
    d = np.sqrt((np.maximum(np.abs(g.x) - 1.02, 0) * 1.05) ** 2 + g.y ** 2 + (g.z - 0.7) ** 2) - 0.43
    for x in (-1.02, 0, 1.02):  # welds
        d = d - 0.006 * np.exp(-(((g.x - x) / 0.012) ** 2))
    shape(g, d, W, 760)
    for s in (-1, 1):
        part(W, (s * 0.75, 0, 0.24), (0.05, 0.3, 0.12))
        part(simple('block', '#8c877c', '#9d988c', 0.95, 12), (s * 0.75, 0, 0.07), (0.14, 0.42, 0.09))
    pole(simple('dome', '#7d8a80', '#6b776e', 0.6, 6, 0.1, 0.5), (0, 0, 1.1), (0, 0, 1.27), 0.17, 10)
    pole(STEEL, (0.3, 0, 1.1), (0.3, 0, 1.2), 0.03, 6)
    pole(IRON, (0.12, 0.1, 1.17), (0.12, 0.62, 0.55), 0.014, 4)
    pole(IRON, (0.12, 0.62, 0.55), (0.12, 0.62, 0), 0.014, 4)
    dist, mid = 5.5, 0.6

elif WHICH == 'mailbox':  # 1.35 high, its door towards -y
    part(GREY, (0, 0, 0.5), (0.05, 0.05, 0.62), (0.03, 0.02, 0))
    part(GREY, (0, -0.08, 0.97), (0.045, 0.3, 0.03))
    pole(GREY, (0, 0.02, 0.62), (0, -0.28, 0.95), 0.025, 5)
    TIN = simple('tinbox', '#8e8f89', '#a0a099', 0.6, 7, 0.15, 0.6)
    g = Grid((-0.16, -0.36, 0.97), (0.16, 0.2, 1.3), 0.009 if FAST else 0.005)
    d = both(poly2(g.x, g.z, [(-0.11, 1.0), (0.11, 1.0), (0.11, 1.13)] + [(0.11 * math.cos(a), 1.13 + 0.11 * math.sin(a)) for a in np.linspace(0.3, 2.84, 7)] + [(-0.11, 1.13)]), np.maximum(-0.32 - g.y, g.y - 0.15), 0.006)
    d = np.minimum(d, both(poly2(g.x, g.z, [(-0.12, 0.995), (0.12, 0.995), (0.12, 1.13)] + [(0.12 * math.cos(a), 1.13 + 0.12 * math.sin(a)) for a in np.linspace(0.3, 2.84, 7)] + [(-0.12, 1.13)]), np.maximum(-0.33 - g.y, g.y + 0.315), 0.003))
    d = d + 0.012 * np.exp(-(((g.x - 0.1) / 0.05) ** 2 + ((g.y + 0.1) / 0.09) ** 2 + ((g.z - 1.17) / 0.05) ** 2))  # a knock
    shape(g, d, TIN, 260)
    part(simple('flag', '#8c3329', '#73271f', 0.7, 8), (0.125, -0.02, 1.2), (0.006, 0.05, 0.03), bevel=0)
    part(simple('flag2', '#8c3329', '#73271f', 0.7, 8), (0.125, 0.04, 1.13), (0.006, 0.012, 0.09), bevel=0)
    words(DARK, str(int(R(110, 990))), 0.09, (0, -0.337, 1.1))
    game, dist, mid = 256, 3, 0.75

elif WHICH == 'haybale':  # round, 1.5 across and 1.25 wide, lying along y
    m = Mat('hay')
    f = m.noise(16, 6, 0.75, stretch=(1, 0.25, 1), seed=2)
    c = m.mix(m.ramp(f, 0.3, 0.7), '#7d6a40', '#ab9560')
    c = m.mix(m.mul(m.ramp(m.noise(1.6, 5, 0.6, seed=3), 0.45, 0.65), 0.6), c, '#75705f')  # gone grey in the rain
    c = m.mix(m.mul(m.ramp(m.axis(), 0.4, 0.05), 0.6), c, '#4f4630')
    HAY = m.done(c, 0.98, 0, f, 0.9, 0.03)
    g = Grid((-0.95, -0.75, -0.05), (0.95, 0.75, 1.6), 0.03 if FAST else 0.017)
    r = np.sqrt(g.x ** 2 + (np.maximum(g.z, 0.0) - 0.74) ** 2)
    a = np.arctan2(g.z - 0.74, g.x)
    d = both(r - 0.75 - 0.012 * np.sin(a * 9 + g.y * 3) - 0.01 * np.sin(a * 23 + g.y * 5), np.abs(g.y) - 0.6 - 0.018 * np.sin(r * 46 + a) - 0.03 * np.cos(r * 2), 0.07)
    shape(g, np.maximum(d, -g.z), HAY, 620)
    dist, mid = 5, 0.7

elif WHICH == 'laundry':  # two posts 4.4 apart, three things left on the line
    for s in (-1, 1):
        part(GREY, (s * 2.2, 0, 0.95), (0.05, 0.05, 1.05), (0, s * 0.03, 0))
        part(GREY, (s * 2.23, 0, 1.88), (0.035, 0.42, 0.035))
    for y in (-0.33, 0.33):
        pts = [(x, y, 1.9 - 0.12 * (1 - (x / 2.2) ** 2)) for x in np.linspace(-2.2, 2.2, 7)]
        for a, b in zip(pts, pts[1:]):
            pole(STEEL, a, b, 0.006, 3)
    for x, w, h, a, b in ((-1.15, 0.48, 1.0, '#8f8b80', '#a19d90'), (0.05, 0.3, 0.62, '#5c6878', '#4c5766'), (1.1, 0.42, 0.85, '#8a6355', '#7a5548')):
        CLOTH = simple('cloth%d' % (x * 100), a, b, 0.97, 5, 0.3, 0.5)
        n, k = (30, 24), []
        for (cols, rows), A in (((30, 24), H), ((6, 5), L)):
            me = bpy.data.meshes.new('cloth')
            P = [(x + (i / cols - 0.5) * 2 * w * (1 - 0.06 * j / rows), -0.33 + 0.05 * math.sin(i / cols * 13 + x) * j / rows + 0.1 * (j / rows) ** 2, 1.82 - 0.03 * math.sin(i / cols * math.pi) - h * j / rows) for j in range(rows + 1) for i in range(cols + 1)]
            F = [(j * (cols + 1) + i, j * (cols + 1) + i + 1, (j + 1) * (cols + 1) + i + 1, (j + 1) * (cols + 1) + i) for j in range(rows) for i in range(cols)]
            N = len(P)
            me.from_pydata(P + [(p[0], p[1] + 0.012, p[2]) for p in P], [], [f[::-1] for f in F] + [tuple(N + q for q in f) for f in F])
            me.materials.append(CLOTH)
            A.append(link(bpy.data.objects.new('cloth', me)))
    ext, reach, dist, mid = 0.03, 0.08, 7, 1

elif WHICH == 'picket':  # a 1.7 m stretch, two pickets of paint left on grey wood
    P = siding('#b3afa2', '#a19c8e', 3, 'picketpaint', 0.1)
    part(GREY, (-0.8, 0.05, 0.5), (0.045, 0.045, 0.58))
    for z in (0.28, 0.72):
        part(P, (0, 0.0, z), (0.86, 0.018, 0.04), (0, 0.01, 0))
    for i in range(9):
        x, t, h = -0.77 + i * 0.192, R(-0.05, 0.05), R(0.46, 0.5)
        if i == 6:
            h, t = 0.3, 0.16  # broken off
        part(P, (x, -0.03, 0.06 + h), (0.036, 0.011, h), (0, t, 0))
        if i != 6:
            part(P, (x + math.sin(t) * h, -0.03, 0.06 + 2 * h), (0.026, 0.01, 0.026), (0, t + 0.785, 0), only_high=True)
    game, dist, mid = 256, 3.6, 0.5

elif WHICH == 'fencepost':  # split locust, with staples and a twist of old wire
    g = Grid((-0.12, -0.12, -0.3), (0.12, 0.12, 1.5), 0.01 if FAST else 0.006)
    lean = g.x - 0.03 * g.z
    d = both(both(np.abs(lean) - 0.052 - 0.012 * np.sin(g.z * 4), np.abs(g.y) - 0.045 - 0.01 * np.sin(g.z * 5 + 1), 0.03), g.z - 1.38 - lean * 0.8, 0.01)
    d = d + 0.007 * np.sin(np.arctan2(g.y, lean) * 7 + g.z * 2)
    shape(g, d, simple('locust', '#6f675a', '#857c6d', 0.97, 22, 0.8, 0.3), 90)
    for z in (0.44, 0.8, 1.16):
        pole(IRON, (-0.09, -0.07, z), (0.12, -0.07, z + 0.01), 0.008, 3)
    game, dist, mid = 256, 3.4, 0.6

elif WHICH == 'powerpole':  # 9.2 high, arm 2.4 wide, wires at +-1 and +-0.36
    CREO = simple('creosote', '#4c4238', '#61564a', 0.95, 10, 0.5, 0.35)
    H.append(tube(CREO, (0, 0, -0.5), (0, 0, 9), 0.15, 20, 0.1))
    L.append(tube(CREO, (0, 0, -0.5), (0, 0, 9), 0.15, 8, 0.1))
    part(GREY, (0, -0.13, 8.2), (1.2, 0.055, 0.07))
    for s in (-1, 1):
        pole(STEEL, (0, -0.13, 7.65), (s * 0.55, -0.13, 8.15), 0.018, 4)
        for x in (0.36, 1.0):
            pole(simple('cup', '#5b4636', '#6d5442', 0.35, 6, 0, 0.1), (s * x, -0.13, 8.26), (s * x, -0.13, 8.42), 0.05, 6)
    part(simple('tag', '#a8a69a', '#96948a', 0.6), (0, -0.147, 1.9), (0.05, 0.004, 0.07), bevel=0)
    for z in np.arange(0.4, 6, 0.9):
        H.append(cube(STEEL, (0.0, 0.135, z), (0.02, 0.006, 0.02), bevel=0))
    dist, mid, size, ext, reach = 15, 4.6, 2048, 0.03, 0.08

elif WHICH == 'footbridge':  # 7 m over a creek along x, 1.2 wide. The deck is at 0.55, its ends rest on stones at 0
    for y in (-0.42, 0.42):
        H.append(tube(BARK, (-3.6, y, 0.33), (3.6, y, 0.33), 0.17, 18, 0.14))
        L.append(tube(BARK, (-3.6, y, 0.33), (3.6, y, 0.33), 0.17, 7, 0.14))
    for i in range(36):
        if i in (13, 27):
            continue  # two boards gone
        part(plank('#7f7566', '#665d50', 1, 4, 'tread') if i == 0 else H[2].data.materials[0], (-3.42 + i * 0.196, R(-0.03, 0.03), 0.52 + R(-0.004, 0.006)), (0.085, 0.62, 0.022), (R(-0.015, 0.015), 0, R(-0.02, 0.02)))
    for x in (-3.3, -1.1, 1.1, 3.3):
        part(GREY, (x, 0.6, 0.98), (0.045, 0.045, 0.55), (R(-0.04, 0.04), R(-0.03, 0.03), 0))
    H.append(tube(BARK, (-3.4, 0.6, 1.5), (3.4, 0.62, 1.44), 0.05, 12))
    L.append(tube(BARK, (-3.4, 0.6, 1.5), (3.4, 0.62, 1.44), 0.05, 5))
    ST = stone()
    for s in (-1, 1):
        part(ST, (s * 3.35, 0, 0.0), (0.35, 0.75, 0.2), (0, 0, s * 0.08), 0.06)
        part(ST, (s * 3.75, 0.05, 0.12), (0.3, 0.6, 0.16), (0, s * 0.12, -s * 0.1), 0.05)
    size, dist, mid = 2048, 10, 0.6

elif WHICH in ('rockA', 'rockB'):  # about 2 across, to be scaled. Lichen on the open side, moss low down and in the cracks
    m = Mat('boulder')
    n, f, up = m.noise(1.7, 6, 0.62, warp=0.5, seed=1), m.noise(13, 6, 0.7, seed=2), m.axis('Normal', 2)
    c = m.mix(m.ramp(n, 0.35, 0.65), '#67645c', '#8b877c')
    c = m.mix(m.mul(m.ramp(f, 0.45, 0.7), 0.5), c, '#4d4a42')
    c = m.mix(m.mul(m.ramp(m.noise(5, 4, 0.6, seed=3), 0.58, 0.62), m.ramp(up, 0.0, 0.5), 0.6), c, '#a3a58f')
    c = m.mix(m.mul(m.ramp(m.add(n, m.mul(m.axis(), -0.35)), 0.38, 0.55), m.ramp(up, -0.1, 0.5), 0.75), c, '#535a34')
    c = m.mix(m.mul(m.ramp(m.ao(0.3), 0.7, 0.3), 0.6), c, '#2c2a24')
    ROCK = m.done(c, 0.95, 0, m.add(n, m.mul(f, 0.35)), 0.9, 0.05)
    B = WHICH == 'rockB'
    g = Grid((-1.35, -1.2, -0.65), (1.35, 1.2, 1.25), 0.035 if FAST else 0.02)
    d = ball(g, (0, 0, 0.2), (1.05, 0.8, 0.62) if B else (0.98, 0.86, 0.8))
    rng = np.random.default_rng(31 if B else 12)
    for _ in range(11):  # broken faces
        v = rng.normal(size=3) * (1, 1, 0.8)
        v /= np.linalg.norm(v)
        d = smax(d, g.x * v[0] + g.y * v[1] + (g.z - 0.2) * v[2] - rng.uniform(0.56, 0.74), 0.05)
    d = d + 0.025 * np.sin(g.x * 5 + 2 * np.sin(g.z * 4)) * np.sin(g.y * 6 + g.z * 3) + 0.012 * np.sin(g.x * 14 + g.z * 9) * np.sin(g.y * 13)
    if B:
        d = d + 0.05 * np.exp(-(((g.z - 0.35 + 0.2 * g.x) / 0.025) ** 2))  # a split along the bed
    shape(g, d, ROCK, 420)
    dist, mid, ext, reach = 5.5, 0.3, 0.05, 0.15

elif WHICH == 'logs':  # sawlogs 6 m long along x, three rows, 4.6 deep
    for row, n in ((0, 7), (1, 6), (2, 3)):
        for i in range(n):
            r, y = R(0.27, 0.35), (i - (n - 1) / 2) * 0.66 + (0.5 if row == 2 else 0)
            e = R(-0.25, 0.25)
            log((e - 3, y, 0.33 + row * 0.55), (e + 3, y + R(-0.04, 0.04), 0.33 + row * 0.55), r, 9)
    size, dist, mid = 2048, 11, 0.8

elif WHICH == 'lumber':  # sawn boards 4 m long along y, stacked on sticks
    SAWN = plank('#a08a68', '#87734f', 1, 4, 'sawn')
    for k in range(6):
        z = 0.14 + k * 0.17
        n = 7 if k < 5 else 4
        for i in range(n):
            part(SAWN, ((i - 3) * 0.31, R(-0.05, 0.05), z), (0.143, 2, 0.05), (0, 0, R(-0.008, 0.008)))
        for y in (-1.5, 0, 1.5):
            part(GREY, (0, y, z - 0.085), (1.1, 0.035, 0.03), bevel=0.004)
    dist, mid = 7, 0.5

elif WHICH == 'crate':  # 0.8 a side
    C = plank('#8d7a5c', '#75654c', 0, 0.16, 'crate')
    part(C, (0, 0, 0.4), (0.37, 0.37, 0.37))
    for a in range(4):
        c, s = round(math.cos(a * Q)), round(math.sin(a * Q))
        for z in (0.07, 0.73):
            part(C, (c * 0.385, s * 0.385, z), (0.02 if c else 0.4, 0.02 if s else 0.4, 0.06))
        for k in (-1, 1):
            part(C, (c * 0.386 - s * k * 0.34, s * 0.386 + c * k * 0.34, 0.4), (0.018 if c else 0.05, 0.018 if s else 0.05, 0.29))
    game, dist, mid = 256, 3, 0.4

elif WHICH == 'sandbarrel':  # a yellow drum of sand from a highway crash barrier
    Y = simple('drum', '#a88b35', '#96792c', 0.7, 4, 0.05, 0.6)
    for A, n in ((H, 32), (L, 14)):
        A.append(lathe(Y, [(0, 0), (0.42, 0), (0.44, 0.3), (0.455, 0.62), (0.455, 0.86), (0, 0.86)], n))
        A.append(lathe(DARK, [(0.0, 0.86), (0.475, 0.86), (0.475, 0.9), (0.4, 0.935), (0, 0.95)], n))
    for o in H[-2:] + L[-2:]:
        o.rotation_euler = (0, -Q, 0)
        apply(o)
    game, dist, mid = 256, 3.4, 0.45

else:  # cone
    O = simple('orange', '#a8542a', '#964822', 0.8, 5, 0.05, 0.6)
    W = simple('band', '#b0ada2', '#9c998e', 0.6, 5, 0.05, 0.5)
    for A, n in ((H, 24), (L, 9)):
        A.append(tube(O, (0, 0, 0.03), (0, 0, 0.7), 0.15, n, 0.03))
        A.append(tube(W, (0, 0, 0.36), (0, 0, 0.5), 0.0935, n, 0.0685))
    part(O, (0, 0, 0.02), (0.19, 0.19, 0.02))
    game, dist, mid, ext, reach = 256, 2.2, 0.3, 0.01, 0.03

finish(WHICH, dist, mid, size, True, game, ext, reach)
