"""What can be worn, as it lies packed: folded clothes with the gear that goes with them, helmets, hoods, goggles, belts, armor and packs.
items.py calls add(). Clothes lie on the floor and are seen from above; the rest stands and is seen from the front."""
from itemkit import *

FLOOR = dict(az=-90, el=58)
FRONT = dict(az=-76, el=13)
MULTI = [('#565b3c', 0.53), ('#4d3825', 0.565), ('#8d7d5b', 0.6), ('#221d17', 0.635)]  # as in scout.py
FLORA = [('#3f4a2a', 0.5), ('#6b5a36', 0.56), ('#1f2417', 0.62)]
JUTE = ['#8a7a52', '#6f6a3f', '#5a4a2c', '#a39468', '#4c5230', '#7a6238', '#3d3a22', '#93865a']
LEAVES = ['#6f5630', '#806536', '#5d4a26', '#636634', '#8a7340', '#4a4d2a', '#8a5e30', '#55592e', '#6c5a2e']


def scatter(objs, n, seed=0):
    """n places on the surfaces of objs, with which way each faces."""
    r, out = np.random.default_rng(seed), []
    bpy.context.view_layer.update()
    P, N, A = [], [], []
    for o in objs:
        me = o.data
        me.calc_loop_triangles()
        M = o.matrix_world
        for t in me.loop_triangles:
            a, b, c = (M @ me.vertices[i].co for i in t.vertices)
            P.append((a, b, c))
            N.append((M.to_3x3() @ t.normal).normalized())
            A.append(t.area)
    A = np.array(A)
    for i in r.choice(len(A), n, p=A / A.sum()):
        u, v = r.random(2)
        if u + v > 1:
            u, v = 1 - u, 1 - v
        a, b, c = P[i]
        out.append((a + (b - a) * u + (c - a) * v, N[i]))
    return out


def slab(mat, c, h, seed=0, soft_=0.32, folds=0.006, puff=0.06, rot=(0, 0, 0), scale=16):
    return sack(mat, c, h, rot, soft_, puff, folds, scale, 26, seed)


def jacket(mat, at=(0, 0, 0), w=0.19, d=0.15, h=0.026, trim=None, hood=False, seed=0, zip_=True, fur=None):
    """Folded, front up, collar away from you, sleeves laid across."""
    x, y, z = at
    trim = trim or mat
    with made() as L:
        slab(mat, (x, y, z + h), (w, d, h), seed)
        top = z + 2 * h
        for s in S:
            slab(mat, (x + s * w * 0.56, y - d * 0.12, top + 0.009), (w * 0.21, d * 0.8, 0.012), seed + 2 + s, 0.4, 0.005, rot=(0, 0, s * 0.42))
            slab(trim, (x + s * w * 0.21, y - d * 0.83, top + 0.011), (w * 0.17, d * 0.1, 0.011), seed + 5, 0.5, 0.003, rot=(0, 0, s * 0.42))
        slab(trim, (x, y + d * 0.84, top + 0.012), (w * 0.44, d * 0.15, 0.02), seed + 7, 0.6, 0.004)
        slab(ink(), (x, y + d * 0.8, top + 0.026), (w * 0.3, d * 0.07, 0.004), seed, 0.7, 0.001)
        if zip_:
            strap(dark(), [(x, y + d * 0.66, top + 0.005), (x, y, top + 0.007), (x, y - d * 0.5, top + 0.006)], 0.007, 0.002, (1, 0, 0))
            cube(steel(), (x, y + d * 0.6, top + 0.008), (0.004, 0.009, 0.002), bevel=0.001)
        for s in S:  # chest pockets
            slab(mat, (x + s * w * 0.42, y + d * 0.38, top + 0.004), (w * 0.2, d * 0.2, 0.006), seed + 9, 0.3, 0.002)
            slab(mat, (x + s * w * 0.42, y + d * 0.52, top + 0.007), (w * 0.21, d * 0.07, 0.005), seed + 9, 0.3, 0.001)
        if hood:
            o = slab(mat, (x, y + d * 1.12, z + h * 1.3), (w * 0.6, d * 0.3, h * 1.3), seed + 11, 0.75, 0.01)
            if fur:
                L2 = scatter([o], 2600, 3)
                tufts(tinted('fur'), [(p, n, Vector((0, 0.3, 0.4)), 0.02) for p, n in L2 if p.y > y + d * 1.12], {'strand': 1}, {'strand': fur}, 4)
    return L.o


def trousers(mat, at=(0, 0, 0), w=0.15, d=0.13, h=0.02, seed=0, belt=None):
    x, y, z = at
    with made() as L:
        slab(mat, (x, y, z + h), (w, d, h), seed + 20)
        slab(mat, (x - w * 0.02, y + d * 0.06, z + 3 * h), (w * 0.96, d * 0.9, h), seed + 21)
        top = z + 4 * h
        strap(belt or mat, [(x - w * 0.95, y + d * 0.82, top + 0.003), (x, y + d * 0.84, top + 0.006), (x + w * 0.93, y + d * 0.82, top + 0.003)], 0.03, 0.005, (0, 1, 0))
        for i in range(5):
            cube(mat, (x - w * 0.8 + i * w * 0.4, y + d * 0.83, top + 0.008), (0.006, 0.02, 0.0015), bevel=0.001)
        tube(dark(), (x + w * 0.05, y + d * 0.83, top + 0.008), (x + w * 0.05, y + d * 0.83, top + 0.011), 0.007, 16)
        slab(mat, (x + w * 0.5, y - d * 0.1, top + 0.004), (w * 0.3, d * 0.3, 0.007), seed + 22, 0.3, 0.003)
        slab(mat, (x + w * 0.5, y + d * 0.14, top + 0.008), (w * 0.31, d * 0.09, 0.005), seed + 23, 0.3, 0.001)
    return L.o


def carrier(cord, web, at=(0, 0, 0), rot=0.0, front='mags', k=1.0, text=None):
    """A plate carrier lying on its back."""
    with made() as L:
        slab(cord, (0, 0.01, 0.024), (0.135, 0.165, 0.024), 31, 0.25, 0.004, 0.09)
        for s in S:
            slab(cord, (s * 0.085, 0.215, 0.014), (0.036, 0.07, 0.011), 33, 0.4, 0.003)
            slab(cord, (s * 0.2, -0.04, 0.014), (0.075, 0.062, 0.011), 35 + s, 0.3, 0.003)
            for j in range(3):
                cube(web, (s * 0.2, -0.085 + j * 0.043, 0.027), (0.07, 0.011, 0.0015), bevel=0.001)
        for j in range(4):
            cube(web, (0, 0.075 - j * 0.043, 0.0535), (0.125, 0.011, 0.0018), bevel=0.001)
        slab(web, (0, 0.105, 0.058), (0.08, 0.032, 0.011), 37, 0.3, 0.002)
        if text:
            words(white(), text, (0, 0.105, 0.0705), 0.028, (0, 0, 0), bold=0.0012)
        else:
            cube(black(), (0.03, 0.105, 0.07), (0.03, 0.014, 0.0012), bevel=0.0006)
        if front == 'mags':
            for x in (-0.085, 0.0, 0.085):
                slab(cord, (x, -0.065, 0.07), (0.037, 0.062, 0.021), 40, 0.3, 0.003)
                cube(dark(), (x, 0.004, 0.071), (0.029, 0.014, 0.012), bevel=0.003)
                cube(web, (x, -0.065, 0.092), (0.009, 0.06, 0.0015), bevel=0.001)
                line(paint('cord', '#4b4a34', rough=0.9), [(x - 0.03, -0.03, 0.09), (x, 0.012, 0.086), (x + 0.03, -0.03, 0.09)], 0.0022)
        elif front == 'med':
            for x in S:
                slab(cord, (x * 0.066, -0.065, 0.072), (0.058, 0.064, 0.024), 41, 0.4, 0.004)
                cube(black(), (x * 0.066, -0.005, 0.085), (0.02, 0.006, 0.003), bevel=0.001)
            cube(white(), (-0.066, -0.065, 0.107), (0.03, 0.03, 0.0012), bevel=0.0005)
            for h in ((0.022, 0.0075), (0.0075, 0.022)):
                cube(red(), (-0.066, -0.065, 0.1085), (h[0], h[1], 0.0008), bevel=0.0003)
            tube(rubber(), (0.03, -0.02, 0.1), (0.1, -0.02, 0.1), 0.012, 14)  # tourniquet
            cube(paint('orange', '#c9622a', rough=0.6), (0.03, -0.02, 0.1), (0.008, 0.013, 0.013), bevel=0.003)
        elif front == 'tools':
            slab(cord, (-0.05, -0.07, 0.068), (0.07, 0.058, 0.02), 42, 0.3, 0.003)
            slab(cord, (0.078, -0.07, 0.07), (0.042, 0.058, 0.023), 43, 0.4, 0.003)
            for i, c in enumerate(('#d0a22a', '#a5271f', '#d0a22a', '#2c4f7a')):
                x = -0.1 + i * 0.03
                tube(paint('grip', c, rough=0.4), (x, -0.02, 0.085), (x, 0.045, 0.082), 0.009, 14)
                tube(steel(), (x, 0.045, 0.082), (x, 0.062, 0.081), 0.004, 10)
            prim('torus', black(), (0.078, -0.07, 0.097), major_radius=0.024, minor_radius=0.01, major_segments=28, minor_segments=10)
        elif front == 'books':
            slab(cord, (-0.03, -0.07, 0.066), (0.085, 0.062, 0.018), 44, 0.25, 0.002)
            cube(paint('leather', '#6b4226', '#2a180c', 0.5, 0.4, '#a67c58', grain=0.8), (-0.03, -0.05, 0.088), (0.075, 0.06, 0.006), bevel=0.003)
            cube(white(), (-0.03, -0.035, 0.094), (0.062, 0.042, 0.0015), (0, 0, 0.05), 0.0005)
            for x, c in ((-0.09, '#2c3f5c'), (-0.075, '#7a2a26')):
                tube(paint('pen', c, rough=0.35), (x, -0.02, 0.097), (x, 0.05, 0.096), 0.004, 10)
            slab(cord, (0.095, -0.07, 0.068), (0.035, 0.058, 0.02), 45, 0.3, 0.003)
            cube(dark(), (0.095, -0.005, 0.07), (0.028, 0.014, 0.012), bevel=0.003)
        elif front == 'radios':
            for x in S:
                slab(cord, (x * 0.078, -0.075, 0.066), (0.036, 0.05, 0.018), 46, 0.3, 0.002)
                cube(black(), (x * 0.078, -0.03, 0.074), (0.03, 0.06, 0.017), bevel=0.006, seg=3)
                cube(glow('lcd', '#d9a441', 0.6), (x * 0.078, -0.005, 0.0915), (0.02, 0.012, 0.0006), bevel=0)
                tube(rubber(), (x * 0.078 - 0.017, 0.03, 0.076), (x * 0.078 - 0.03, 0.2, 0.07), 0.0055, 10, 0.0035)
                tube(black(), (x * 0.078 + 0.014, 0.03, 0.078), (x * 0.078 + 0.014, 0.045, 0.078), 0.0075, 14)
            cube(white(), (0, -0.06, 0.066), (0.03, 0.04, 0.006), bevel=0.001)
            cube(black(), (0, 0.04, 0.066), (0.02, 0.034, 0.014), bevel=0.006, seg=2)  # hand microphone
            line(rubber(), [(0.004 * math.sin(i * 1.8), 0.005 - i * 0.004, 0.066 + 0.004 * math.cos(i * 1.8)) for i in range(22)], 0.0025)
    return group(L.o, at, (0, 0, rot), k)


def cap(mat, at, rot=0.0):
    with made() as L:
        sack(mat, (0, 0, 0.04), (0.09, 0.1, 0.045), soft_=0.75, puff=0.0, folds=0.002, scale=20)
        sack(mat, (0, -0.1, 0.02), (0.078, 0.065, 0.006), (0.16, 0, 0), 0.8, 0.0, 0.0008)
        tube(mat, (0, 0, 0.084), (0, 0, 0.088), 0.008, 14)
    return group(L.o, at, (0, 0, rot))


def beanie(mat, at, rot=0.0):
    with made() as L:
        sack(mat, (0, 0, 0.04), (0.092, 0.1, 0.046), soft_=1.0, puff=0.0, folds=0.004, scale=30)
        sack(mat, (0, 0, 0.018), (0.098, 0.106, 0.02), soft_=0.9, puff=0.0, folds=0.003, scale=60)
    return group(L.o, at, (0, 0, rot))


def headset(at, rot=0.0, col='#4b5034'):
    m = paint('cup', col, '#1c1e12', 0.6, 0.5)
    with made() as L:
        for s in S:
            sack(m, (s * 0.085, 0, 0.03), (0.026, 0.042, 0.05), soft_=0.55, puff=0, folds=0.0005, n=14)
            sack(rubber(), (s * 0.06, 0, 0.03), (0.01, 0.038, 0.045), soft_=0.8, puff=0, folds=0.0005, n=10)
        line(black(), [(0.09 * math.cos(a), 0, 0.045 + 0.105 * math.sin(a)) for a in np.linspace(0.15, math.pi - 0.15, 14)], 0.007)
        line(black(), [(-0.09, -0.03, 0.01), (-0.085, -0.09, 0.0), (-0.04, -0.12, 0.0)], 0.003)
        sack(rubber(), (-0.03, -0.122, 0.0), (0.013, 0.008, 0.008), soft_=0.9, puff=0, folds=0.0003, n=8)
    return group(L.o, at, (1.25, 0, rot))


def goggles(at, rot=0.0):
    with made() as L:
        sack(rubber(), (0, 0, 0.02), (0.085, 0.022, 0.036), soft_=0.6, puff=0, folds=0.0008, n=16)
        g = glass('lens', '#c98a3a', 0.05, 0.5)
        for s in S:
            sack(g, (s * 0.04, -0.018, 0.021), (0.033, 0.008, 0.026), soft_=0.7, puff=0, folds=0, n=12)
        strap(fabric('elastic', '#2a2b2d', '#35363a', weave=1200), [(0.085, 0, 0.02), (0.11, 0.05, 0.015), (0.06, 0.12, 0.01), (-0.06, 0.12, 0.01), (-0.11, 0.05, 0.015), (-0.085, 0, 0.02)], 0.026, 0.003, (0, 0, 1))
    return group(L.o, at, (0.9, 0, rot))


def gloves(mat, at, rot=0.0):
    with made() as L:
        for k, (dx, a) in enumerate(((-0.03, 0.25), (0.035, -0.3))):
            with made() as G:
                sack(mat, (0, 0, 0.012), (0.045, 0.055, 0.012), soft_=0.5, puff=0.05, folds=0.003, scale=30, n=14, seed=k)
                for i in range(4):
                    sack(mat, (-0.034 + i * 0.0225, 0.085, 0.011), (0.0105, 0.04 - 0.005 * abs(i - 1.5), 0.01), (0, 0, 0.06 * (1.5 - i)), 0.8, 0, 0.001, n=8)
                sack(mat, (0.05, 0.01, 0.011), (0.012, 0.035, 0.01), (0, 0, -0.7), 0.8, 0, 0.001, n=8)
                sack(mat, (0, -0.07, 0.012), (0.04, 0.02, 0.011), soft_=0.4, puff=0, folds=0.002, n=10)
            group(G.o, (dx, 0, 0.012 * k), (0, 0, a))
    return group(L.o, at, (0, 0, rot))


def kneepads(pad, at, rot=0.0):
    with made() as L:
        for k, x in enumerate((-0.07, 0.07)):
            sack(pad, (x, 0, 0.016), (0.058, 0.075, 0.016), soft_=0.5, puff=0.1, folds=0.003, seed=k)
            sack(paint('shell', '#1e1f20', '#0c0c0c', 0.45, 0.5), (x, 0.004, 0.037), (0.045, 0.055, 0.02), soft_=0.85, puff=0, folds=0.0006, n=18)
            for y in (-0.045, 0.05):
                strap(fabric('elastic', '#2a2b2d', '#35363a', weave=1200), [(x - 0.06, y, 0.02), (x - 0.085, y + 0.01, 0.006), (x - 0.1, y + 0.03, 0.004)], 0.022, 0.003, (0, 1, 0))
    return group(L.o, at, (0, 0, rot))


def helmet_(cover, band=None, blue=False):
    o = lathe(cover, [(0, 0.158), (0.035, 0.155), (0.07, 0.142), (0.095, 0.118), (0.108, 0.085), (0.112, 0.05), (0.112, 0.022), (0.109, 0.016), (0.104, 0.02), (0.102, 0.06), (0.09, 0.1), (0.05, 0.135), (0, 0.145)], 72)
    o.rotation_euler, o.scale = (0, -math.pi / 2, 0), (1, 1.2, 1)
    only(o)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    for v in o.data.vertices:  # cut higher over the ears, and a dent at the brow
        if v.co.z < 0.06:
            v.co.z += 0.03 * math.exp(-((v.co.y - 0.01) / 0.05) ** 2) * (abs(v.co.x) > 0.06) + 0.008 * (v.co.y < -0.08)
        if not blue:
            v.co += Vector(v.normal) * 0.0012 * nz.noise(v.co * 28)
    w = fabric('web', '#20211d', '#2b2c27', weave=900)
    pad = paint('pad', '#2b2b28', '#111111', 0.9)
    sack(pad, (0, 0, 0.09), (0.085, 0.105, 0.045), soft_=0.9, puff=0, folds=0.002, n=14)
    for s in S:  # chin strap
        strap(w, [(s * 0.1, 0.04, 0.03), (s * 0.085, 0.0, -0.03), (s * 0.05, -0.05, -0.07), (0, -0.07, -0.082)], 0.018, 0.0025, (0, 1, 0.3))
        strap(w, [(s * 0.1, -0.06, 0.03), (s * 0.085, -0.03, -0.03)], 0.018, 0.0025, (0, 1, 0.3))
    sack(pad, (0, -0.07, -0.082), (0.03, 0.012, 0.014), soft_=0.7, puff=0, folds=0.001, n=10)
    buckle(black(), (0.07, -0.022, -0.045), 0.022, (0.3, 0.9, 0.4))
    if blue:
        words(white(), 'UN', (0, -0.1345, 0.085), 0.062, (math.pi / 2 - 0.22, 0, 0), bold=0.003, deep=0.001)
        return
    b = black()
    for s in S:  # rails and loop panels
        for i in range(6):
            y = -0.055 + i * 0.022
            cube(b, (s * 0.113 * math.sqrt(1 - (y / 0.16) ** 2), y, 0.05), (0.004, 0.009, 0.01), (0, 0, -s * y * 3.5), 0.002)
        cube(fabric('loop', '#41452f', '#4c5038', weave=1500), (s * 0.075, 0.0, 0.132), (0.022, 0.05, 0.003), (0, s * 0.62, 0), 0.002)
    for at, h in (((0, -0.132, 0.075), (0.026, 0.006, 0.03)), ((0, -0.14, 0.075), (0.017, 0.008, 0.018)), ((0, -0.148, 0.085), (0.012, 0.006, 0.014))):
        cube(b, at, h, (-0.3, 0, 0), 0.003)
    if band:
        for i in range(40):
            a = i / 40 * math.tau
            cube(band, (0.1125 * math.cos(a), 0.135 * math.sin(a), 0.036), (0.004, 0.011, 0.012), (0, 0, a), 0.001)


def pack(body, trim, w, d, h, lid=True, pockets=3, round_=0.3, frame=False):
    """A pack standing up, its outer side to you. Gives the top of its body."""
    web = fabric('web', '#20211d', '#2b2c27', weave=900)
    sack(body, (0, 0, h), (w, d, h), soft_=round_, puff=0.03, folds=0.007, scale=12, n=34, seed=3)
    top = 2 * h
    if lid:
        sack(trim, (0, -0.005, top + 0.012), (w * 0.98, d * 1.06, h * 0.2), soft_=0.5, puff=0.05, folds=0.006, scale=14, seed=5)
        for x in (-w * 0.5, w * 0.5):
            strap(web, [(x, -d * 0.9, top + h * 0.1), (x, -d - 0.012, top - h * 0.1), (x, -d - 0.01, top - h * 0.5)], 0.022, 0.003)
            buckle(black(), (x, -d - 0.014, top - h * 0.28), 0.024, (0, 0, 0))
    if pockets:
        sack(trim, (0, -d - 0.022, h * 0.62), (w * 0.52, 0.032, h * 0.42), soft_=0.4, puff=0.1, folds=0.005, seed=7)
        sack(trim, (0, -d - 0.03, h * 1.06), (w * 0.54, 0.03, h * 0.09), soft_=0.5, puff=0.02, folds=0.003, seed=8)
    if pockets > 1:
        for s in S:
            sack(trim, (s * (w + 0.025), 0, h * 0.7), (0.04, d * 0.72, h * 0.45), soft_=0.5, puff=0.05, folds=0.005, seed=9 + s)
            sack(trim, (s * (w + 0.027), -0.004, h * 1.13), (0.041, d * 0.75, h * 0.08), soft_=0.5, puff=0.02, folds=0.003, seed=12)
            strap(web, [(s * (w + 0.03), -d * 0.74, h * 1.2), (s * (w + 0.032), -d * 0.78, h * 0.8)], 0.018, 0.003)
    for s in S:  # shoulder straps, seen at its sides
        strap(web, [(s * w * 0.75, d * 0.7, top - 0.02), (s * (w + 0.05), d * 1.1, h * 1.2), (s * (w + 0.04), d * 0.9, h * 0.35), (s * w * 0.9, d * 0.6, 0.03)], 0.05, 0.012, (1, 0.4, 0))
    line(web, [(-0.035, d * 0.6, top + (h * 0.35 if lid else 0)), (-0.03, d * 0.6, top + (h * 0.35 if lid else 0) + 0.045), (0.03, d * 0.6, top + (h * 0.35 if lid else 0) + 0.045), (0.035, d * 0.6, top + (h * 0.35 if lid else 0))], 0.007)
    if frame:
        f = metal('frame', '#55584a', 0.5, 0.4)
        for s in S:
            tube(f, (s * w * 0.85, d * 0.95, 0.0), (s * w * 0.85, d * 0.95, top + 0.03), 0.008, 12)
        tube(f, (-w * 0.85, d * 0.95, 0.008), (w * 0.85, d * 0.95, 0.008), 0.008, 12)
    return top


def add(item):
    olive_c = lambda: fabric('olive', '#4b5236', '#58603f', worn='#8a8a6c')
    cord = lambda: fabric('cordura', '#6a5c40', '#776849', MULTI, worn='#a59775', soil=0.35, blot=16)
    webc = lambda: fabric('webc', '#41452f', '#4c5038', weave=900, worn='#7b7c62')
    camo = lambda: fabric('camo', '#6d6043', '#7c6d4c', MULTI, soil=0.3, blot=14)

    @item(4, 3, **FLOOR)
    def ghillie():
        base = fabric('base', '#4b4a30', '#5a5637', MULTI, blot=14)
        net = jacket(base, (-0.06, 0.03, 0), 0.24, 0.17, 0.03, hood=True, zip_=False) + trousers(base, (0.2, -0.08, 0), 0.15, 0.13, 0.022)
        sack(ink(), (-0.06, 0.2, 0.05), (0.085, 0.03, 0.028), soft_=0.9, puff=0, folds=0.001, n=14)
        spots = [q for q in scatter([o for o in net if o.type == 'MESH' and len(o.data.polygons) > 300], 17000, 2) if not (abs(q[0].x + 0.06) < 0.075 and 0.17 < q[0].y < 0.215 and q[0].z > 0.05)]
        down = Vector((0.1, -0.75, -0.45))
        tufts(tinted('jute', 0.95), [(p + n * 0.002, n, down, 0.036) for p, n in spots if n.z > -0.3], {'strand': 0.8, 'oak': 0.12, 'beech': 0.08}, {'strand': JUTE, 'oak': LEAVES, 'beech': LEAVES}, 5)

    @item(2, 2, **FLOOR)
    def leafhood():
        base = fabric('base', '#4b4a30', '#5a5637', MULTI, blot=14)
        with made() as L:
            slab(base, (0, 0.02, 0.014), (0.2, 0.16, 0.014), 1, 0.5, 0.008)
            o = sack(base, (0, -0.02, 0.065), (0.105, 0.125, 0.06), soft_=0.9, puff=0, folds=0.006, scale=18)
        sack(ink(), (0, -0.115, 0.06), (0.062, 0.03, 0.04), soft_=0.9, puff=0, folds=0.001, n=14)  # where the face goes
        m = fabric('mask', '#3a3a26', '#46452e', weave=260, strength=1.0)
        sack(m, (0, -0.128, 0.04), (0.06, 0.02, 0.02), soft_=0.8, puff=0, folds=0.002, n=14)
        spots = [(p, n) for p, n in scatter(L.o, 5200, 4) if n.z > -0.2 and not (abs(p.x) < 0.055 and p.y < -0.1 and p.z > 0.03)]
        tufts(tinted('leaf', 0.85), [(p + n * 0.002, n, Vector((0, -0.5, -0.6)), 0.05) for p, n in spots], {'oak': 0.5, 'beech': 0.35, 'strand': 0.15}, {'strand': JUTE, 'oak': LEAVES, 'beech': LEAVES}, 6)

    @item(3, 3, **FLOOR)
    def recon():
        jacket(camo(), (-0.04, 0.06, 0), 0.2, 0.15, 0.026)
        trousers(camo(), (0.09, -0.19, 0), 0.15, 0.1, 0.02, belt=webc())
        kneepads(camo(), (-0.14, -0.2, 0.0), 0.15)

    @item(3, 3, **FLOOR)
    def patrol():
        jacket(olive_c(), (-0.03, 0.07, 0), 0.2, 0.15, 0.024)
        trousers(camo(), (0.1, -0.2, 0), 0.14, 0.09, 0.018, belt=webc())
        carrier(fabric('cordura', '#4a5034', '#565c3e', worn='#8f8f70'), webc(), (-0.03, 0.0, 0.07), 0.08, 'mags', 0.66)
        cap(olive_c(), (-0.17, -0.2, 0.0), 0.5)
        headset((0.22, 0.12, 0.05), -0.4)

    @item(3, 3, **FLOOR)
    def medgear():
        jacket(fabric('gb', '#56636b', '#63717a', worn='#93a0a6'), (-0.03, 0.07, 0), 0.2, 0.15, 0.024)
        carrier(fabric('cordura', '#6e6450', '#7b705a', worn='#a59775'), fabric('web', '#4a4f4c', '#565b57', weave=900), (-0.03, 0.0, 0.07), -0.06, 'med', 0.66)
        gloves(fabric('nitrile', '#2f62a8', '#3a70b8', weave=3000, rough=0.4, sheen=0, strength=0.05), (-0.13, -0.23, 0.0), 0.3)
        with made() as L:  # a roll of bandage and shears beside it
            o = lathe(fabric('gauze', '#d9d1bd', '#c7bca3', weave=700, soil=0.2), [(0, -0.03), (0.022, -0.03), (0.024, -0.028), (0.024, 0.028), (0.022, 0.03), (0, 0.03)], 32)
        group(L.o, (0.12, -0.23, 0.024), (0, 0, 0.4))

    @item(3, 3, **FLOOR)
    def mechgear():
        duck = fabric('duck', '#8a6a3c', '#987646', worn='#c2a878', soil=0.55, weave=380, strength=0.8)
        jacket(duck, (-0.03, 0.07, 0), 0.2, 0.15, 0.026, trim=fabric('cordu', '#4a3622', '#553f28', weave=260, strength=1.0))
        carrier(fabric('blackc', '#232426', '#2d2e31', worn='#5c5d5f'), fabric('web', '#18191a', '#222324', weave=900), (-0.03, 0.0, 0.074), 0.05, 'tools', 0.66)
        beanie(fabric('wool', '#3a3d42', '#474a50', weave=160, strength=1.0), (-0.16, -0.22, 0.0))
        goggles((0.11, -0.22, 0.0), -0.2)

    @item(3, 3, **FLOOR)
    def mapgear():
        jacket(fabric('wine', '#6b2430', '#7a2c39', worn='#a0606a'), (-0.03, 0.07, 0), 0.2, 0.15, 0.024)
        carrier(fabric('cordura', '#5e5a44', '#6b6750', worn='#a59775'), webc(), (-0.03, 0.0, 0.07), -0.05, 'books', 0.66)
        beanie(fabric('wool', '#77715f', '#857f6b', weave=160, strength=1.0), (-0.17, -0.22, 0.0))
        headset((0.22, 0.13, 0.05), -0.4, '#2a2b2d')
        s = fabric('scarf', '#8d8a80', '#a09d92', weave=120, strength=1.2)
        for i in range(3):
            slab(s, (0.1, -0.2 - 0.004 * i, 0.016 + i * 0.03), (0.11 - 0.006 * i, 0.055, 0.015), 50 + i, 0.5, 0.006)

    @item(3, 3, **FLOOR)
    def radiogear():
        jacket(fabric('blue', '#2f4f7a', '#39598a', worn='#7089ad'), (-0.03, 0.05, 0), 0.2, 0.15, 0.024, hood=True)
        carrier(fabric('cordura', '#5e5a44', '#6b6750', worn='#a59775'), webc(), (-0.03, -0.02, 0.07), 0.04, 'radios', 0.66)
        headset((0.2, -0.2, 0.05), 0.3, '#2a2b2d')
        with made() as L:  # the wire aerial, wound up
            line(copper(), [(0.05 * math.cos(i * 0.5) * (1 + 0.03 * math.sin(i * 1.3)), 0.05 * math.sin(i * 0.5), 0.004 + 0.0008 * (i % 9)) for i in range(140)], 0.0016, res=3)
        group(L.o, (-0.15, -0.22, 0.0))

    @item(3, 3, **FLOOR)
    def uni():
        f = lambda: fabric('flora', '#6e7248', '#7b7f52', FLORA, blot=22, soil=0.25)
        jacket(f(), (-0.03, 0.07, 0), 0.2, 0.15, 0.026)
        trousers(f(), (0.09, -0.19, 0), 0.15, 0.1, 0.02, belt=fabric('belt', '#4a3a22', '#57452a', weave=700))
        cap(f(), (-0.16, -0.2, 0.0), 0.45)
        cube(metal('buckle', '#b59a4a', 0.3), (0.1, -0.106, 0.09), (0.02, 0.014, 0.003), bevel=0.001)
        for s in S:  # shoulder boards
            cube(fabric('board', '#3b4a2c', '#465536'), (-0.03 + s * 0.13, 0.17, 0.062), (0.022, 0.045, 0.003), (0, 0, s * 0.25), 0.001)

    @item(3, 2, **FLOOR)
    def coat():
        jacket(fabric('parka', '#39492f', '#445637', weave=1400, sheen=0.5, rough=0.7, strength=0.2), (0, -0.02, 0), 0.24, 0.13, 0.04, hood=True, fur=['#b79a6a', '#9a7d4e', '#d1b98a', '#7a6038'])

    @item(2, 2, az=-58, el=16)
    def helmet():
        helmet_(fabric('cover', '#6d6043', '#7c6d4c', MULTI, soil=0.3, blot=18), band=fabric('band', '#3a3d2a', '#454832', weave=1200))

    @item(2, 2, az=-62, el=16)
    def unhelmet():
        helmet_(paint('unblue', '#3f8fd0', '#1c466b', 0.42, 0.5, '#8d9499', grain=0.25), blue=True)

    @item(2, 1, az=-58, el=14)
    def nvg():
        b = paint('nv', '#26282a', '#0d0d0d', 0.55, 0.5, '#75777a')
        for s in S:
            with made() as L:
                lathe(b, [(0.014, 0), (0.02, 0.002), (0.02, 0.016), (0.017, 0.02), (0.017, 0.06), (0.021, 0.064), (0.021, 0.094), (0.0235, 0.098), (0.0235, 0.112), (0.02, 0.114)], 40)
                lathe(glow('lens', '#3fae6a', 0.25), [(0, 0.108), (0.02, 0.11)], 40)
                for i in range(18):
                    a = i / 18 * math.tau
                    cube(b, (0.105, 0.0238 * math.cos(a), 0.0238 * math.sin(a)), (0.007, 0.0012, 0.002), (a, 0, 0), 0.0005)
            group(L.o, (s * 0.034, 0.05, 0), (0, 0, -math.pi / 2))
        cube(b, (0, -0.01, 0.004), (0.036, 0.022, 0.012), bevel=0.004, seg=2)
        cube(b, (0, -0.005, 0.03), (0.012, 0.016, 0.016), bevel=0.003)
        cube(dark(), (0, 0.012, 0.05), (0.016, 0.02, 0.006), (0.3, 0, 0), 0.002)
        tube(b, (0.012, -0.012, 0.018), (0.024, -0.012, 0.018), 0.006, 14)

    @item(2, 2, **FRONT)
    def aidbag():
        c = fabric('aid', '#6f6547', '#7c714f', MULTI, worn='#a69a78', blot=16)
        sack(c, (0, 0, 0.085), (0.095, 0.045, 0.085), soft_=0.35, puff=0.12, folds=0.004, scale=18, seed=2)
        z = dark()
        line(z, [(-0.092, -0.03, 0.02), (-0.096, -0.032, 0.13), (-0.07, -0.03, 0.165), (0.07, -0.03, 0.165), (0.096, -0.032, 0.13), (0.092, -0.03, 0.02)], 0.003)
        for x in S:
            line(paint('pull', '#c23a22', rough=0.8), [(x * 0.02, -0.035, 0.166), (x * 0.03, -0.06, 0.15), (x * 0.026, -0.064, 0.125)], 0.0028)
        cube(white(), (0, -0.0665, 0.085), (0.038, 0.001, 0.038), bevel=0.0005)
        cube(red(), (0, -0.068, 0.085), (0.028, 0.0006, 0.0095), bevel=0.0003)
        for z in (-0.019, 0.019):
            cube(red(), (0, -0.068, 0.085 + z), (0.0095, 0.0006, 0.0092), bevel=0.0003)
        w = fabric('webc', '#41452f', '#4c5038', weave=900)
        for zz in (0.03, 0.14):
            cube(w, (0, -0.05, zz), (0.085, 0.002, 0.011), bevel=0.001)
        strap(w, [(-0.05, 0.04, 0.165), (-0.03, 0.03, 0.2), (0.03, 0.03, 0.2), (0.05, 0.04, 0.165)], 0.022, 0.003, (0, 1, 0))

    @item(2, 2, az=-90, el=50)
    def dutybelt():
        l = paint('leather', '#1c1c1d', '#0a0a0a', 0.42, 0.4, '#4c4c4d', grain=0.9)
        ring = lambda r, n=48, a0=0.0, a1=math.tau: [(r * 1.25 * math.cos(a), r * math.sin(a), 0.03) for a in np.linspace(a0, a1, n)]
        strap(l, ring(0.12), 0.056, 0.006, (0, 0, 1), False)
        strap(l, ring(0.112, 40, 0.5, 4.2), 0.05, 0.005, (0, 0, 1), False)
        buckle(steel(), (0, -0.124, 0.03), 0.05, (0, 0, 0))
        # holster with the grip of a pistol in it, magazine pouch, handcuff case, radio loop
        sack(l, (0.115, -0.105, 0.02), (0.035, 0.022, 0.065), (0, 0.2, 0.65), 0.4, 0.05, 0.001, n=14)
        cube(black(), (0.127, -0.118, 0.09), (0.016, 0.016, 0.03), (0, 0.25, 0.65), 0.005, 3)
        for i in range(2):
            sack(l, (-0.07 - i * 0.045, -0.118 + i * 0.022, 0.028), (0.019, 0.015, 0.045), (0, 0, -0.35 - i * 0.3), 0.4, 0.05, 0.001, n=12)
            tube(steel(), (-0.07 - i * 0.045, -0.135 + i * 0.022, 0.05), (-0.07 - i * 0.045, -0.138 + i * 0.022, 0.05), 0.005, 12)
        sack(l, (-0.152, -0.02, 0.03), (0.02, 0.04, 0.042), soft_=0.5, puff=0.05, folds=0.001, n=12)
        prim('torus', steel(), (0.158, 0.02, 0.03), (0, math.pi / 2, 0), major_radius=0.028, minor_radius=0.004, major_segments=32, minor_segments=8)
        for i in range(4):  # keepers
            a = 1.2 + i * 0.5
            cube(l, (0.151 * math.cos(a), 0.121 * math.sin(a), 0.03), (0.004, 0.012, 0.031), (0, 0, a), 0.002)

    @item(3, 3, **FRONT)
    def ruck():
        top = pack(olive_c(), olive_c(), 0.17, 0.11, 0.25, frame=True)
        sack(fabric('roll', '#55583c', '#62664a', weave=600), (0, -0.01, top + 0.125), (0.2, 0.065, 0.065), soft_=0.75, puff=0, folds=0.006, scale=20, seed=9)  # bedroll
        w = fabric('web', '#20211d', '#2b2c27', weave=900)
        for x in (-0.12, 0.12):
            strap(w, [(x, 0.068 * math.cos(q), top + 0.125 + 0.068 * math.sin(q)) for q in np.linspace(0, math.tau, 30)], 0.02, 0.003, (1, 0, 0), False)
        words(paint('stencil', '#22231a', rough=0.8, dirt=0.2), 'US', (0, -0.176, 0.155), 0.045, bold=0.002)

    @item(3, 3, **FRONT)
    def hikepack():
        a = fabric('nylon', '#2f5d7a', '#386a8a', weave=1500, sheen=0.5, rough=0.6, strength=0.2, worn='#7fa3b8')
        g = fabric('gray', '#3a3d40', '#45484c', weave=1500, sheen=0.4, rough=0.65, strength=0.2)
        top = pack(a, g, 0.135, 0.095, 0.27, pockets=1, round_=0.42)
        w = fabric('web', '#c9762a', '#d6843a', weave=900)
        for z0, z1 in ((0.42, 0.33), (0.2, 0.12)):  # straps that pull it tight
            for s in S:
                strap(w, [(s * 0.14, -0.05, z0), (s * 0.09, -0.103, (z0 + z1) / 2), (s * 0.03, -0.13, z1)], 0.016, 0.003)
        for s in S:  # the hip belt
            sack(g, (s * 0.2, 0.03, 0.07), (0.075, 0.02, 0.045), (0, 0, -s * 0.45), 0.6, 0.05, 0.003, seed=3)
        o = lathe(metal('bottle', '#b9bcbe', 0.25, 0.15), [(0, 0), (0.034, 0), (0.036, 0.004), (0.036, 0.15), (0.03, 0.17), (0.02, 0.18), (0.02, 0.2)], 40)
        o.rotation_euler, o.location = (0, -math.pi / 2, 0), (-0.175, -0.01, 0.06)
        tube(black(), (-0.175, -0.01, 0.26), (-0.175, -0.01, 0.285), 0.023, 24)
        sack(g, (-0.172, -0.012, 0.11), (0.044, 0.05, 0.065), soft_=0.5, puff=0, folds=0.002, n=14)

    @item(2, 3, **FRONT)
    def backpack():
        a = fabric('gray', '#5b5f63', '#686c70', weave=1200, worn='#9a9da0', strength=0.35)
        t = fabric('dark', '#2b2d30', '#36383b', weave=1200, strength=0.35)
        pack(a, t, 0.13, 0.075, 0.2, lid=False, pockets=0, round_=0.55)
        sack(t, (0, -0.085, 0.13), (0.095, 0.03, 0.1), soft_=0.5, puff=0.1, folds=0.004, seed=7)
        z = dark()
        line(z, [(-0.125, -0.045, 0.2), (-0.118, -0.06, 0.33), (-0.07, -0.062, 0.385), (0.07, -0.062, 0.385), (0.118, -0.06, 0.33), (0.125, -0.045, 0.2)], 0.0032)
        line(z, [(-0.085, -0.117, 0.2), (0.085, -0.117, 0.2)], 0.0028)
        for x, zz in ((0.06, 0.2), (0.075, 0.384)):
            line(paint('pull', '#c23a22', rough=0.8), [(x, -0.12 if zz < 0.3 else -0.066, zz), (x + 0.008, -0.135 if zz < 0.3 else -0.08, zz - 0.03)], 0.003)
        cube(paint('tag', '#c23a22', rough=0.6), (0, -0.1165, 0.105), (0.022, 0.001, 0.012), bevel=0.0005)

    @item(2, 2, **FRONT)
    def satchel():
        c = fabric('canvas', '#857553', '#93825e', weave=300, strength=1.0, worn='#c2b48e', soil=0.5)
        l = paint('leather', '#6b4226', '#2a180c', 0.5, 0.5, '#a67c58', grain=0.9)
        sack(c, (0, 0, 0.11), (0.16, 0.045, 0.11), soft_=0.32, puff=0.08, folds=0.006, scale=14, seed=4)
        sack(c, (0, -0.045, 0.145), (0.163, 0.012, 0.08), soft_=0.3, puff=0.2, folds=0.004, scale=14, seed=6)  # the flap
        for x in (-0.085, 0.085):
            strap(l, [(x, -0.05, 0.215), (x, -0.062, 0.14), (x, -0.062, 0.05), (x, -0.056, 0.03)], 0.024, 0.004)
            buckle(metal('brass', '#c9983f', 0.3), (x, -0.066, 0.075), 0.03)
        strap(c, [(-0.16, 0, 0.2), (-0.2, 0, 0.3), (-0.1, 0.01, 0.37), (0.1, 0.01, 0.37), (0.2, 0, 0.3), (0.16, 0, 0.2)], 0.035, 0.004, (0, 1, 0))
        sack(l, (0, 0.01, 0.372), (0.055, 0.022, 0.006), soft_=0.5, puff=0, folds=0.001, n=10)

    @item(4, 4, az=-90, el=74)
    def vest():
        carrier(cord(), webc(), (0, 0, 0), 0, 'mags')
        for s in S:  # the plate shows at the arm hole
            cube(paint('plate', '#2b2d2e', '#111111', 0.5, 0.6, '#77797a'), (s * 0.1, 0.12, 0.03), (0.03, 0.03, 0.006), (0, 0, s * 0.5), 0.003)

    @item(3, 3, az=-90, el=74)
    def soft():
        n = fabric('navy', '#1c2233', '#252c40', weave=1300, worn='#4f586e', strength=0.3)
        g = fabric('loop', '#3b3f4a', '#474b56', weave=1600)
        slab(n, (0, 0, 0.016), (0.15, 0.17, 0.016), 3, 0.3, 0.004, 0.08)
        for s in S:
            slab(n, (s * 0.092, 0.215, 0.012), (0.04, 0.06, 0.009), 5, 0.4, 0.002)
            cube(g, (s * 0.092, 0.24, 0.022), (0.032, 0.028, 0.0015), bevel=0.001)
            for y in (-0.03, -0.1):
                slab(n, (s * 0.2, y, 0.012), (0.07, 0.028, 0.006), 7, 0.4, 0.002)
                cube(g, (s * 0.135, y, 0.0335), (0.03, 0.024, 0.0015), bevel=0.001)
        cube(g, (0, 0.1, 0.04), (0.085, 0.022, 0.0012), bevel=0.0008)
        words(white(), 'POLICE', (0, 0.1, 0.0418), 0.034, (0, 0, 0), bold=0.0012)
        line(n, [(-0.12, 0.17, 0.02), (-0.06, 0.13, 0.03), (0.06, 0.13, 0.03), (0.12, 0.17, 0.02)], 0.004)
