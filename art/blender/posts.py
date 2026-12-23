"""Enemy posts and checkpoints. After the folder: one of the names in WHAT below, and fast for a quick draft.
listenpost is a whole site, laid out where the game stops bullets (BAGS in data.js). The rest are pieces to set out by hand."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from house import *
from mathutils import Matrix

WHAT = ('listenpost', 'guardtower', 'barrier', 'bags', 'nest', 'wire', 'gate', 'booth', 'tent', 'floodlight', 'genset', 'drums', 'lightpole', 'mast')
WHICH = next(w for w in WHAT if w in sys.argv)
Q = math.pi / 2

# The army looks after its things: clean paint, some dust, hardly any rust
OLIVE = simple('olive', '#565b40', '#626748', 0.75, 6, 0.1, 0.4)
STEEL = simple('steel', '#4b4e48', '#5c5f57', 0.6, 8, 0.12, 0.35)
BLACK = simple('black', '#1f201e', '#2c2d2a', 0.8, 8, 0.1, 0.3)
SACK = simple('sack', '#8f8262', '#a39673', 0.97, 5, 0.5, 0.45)
GAPS = simple('gaps', '#5f5641', '#6b614a', 0.97, 5, 0.2, 0.4)
CRATE = simple('crate', '#59563c', '#6a6647', 0.9, 9, 0.3, 0.4)
LAMP = simple('lamp', '#c9ccc4', '#aeb3ab', 0.3, 5, 0.0, 0.1)
MAST = simple('mast', '#767a72', '#8a8d83', 0.6, 8, 0.12, 0.3)


def camo():
    m = Mat('camo')
    a, b, c = m.noise(1.1, 3, 0.55, seed=1), m.noise(1.3, 3, 0.55, seed=2), m.noise(1.7, 3, 0.55, seed=3)
    col = m.mix(m.ramp(a, 0.5, 0.52), '#5f6446', '#7a7552')
    col = m.mix(m.ramp(b, 0.57, 0.59), col, '#3d432f')
    col = m.mix(m.ramp(c, 0.61, 0.63), col, '#4d4231')
    folds = m.noise(2.4, 5, 0.6, stretch=(1, 1, 0.25), seed=4)
    col = m.mix(m.mul(m.ramp(folds, 0.5, 0.75), 0.3), col, '#8a8264')
    return m.done(weather(m, col, -0.5, 0.25), 0.96, 0, folds, 0.7, 0.03)


CAMO = camo()


def moved(make, at, angle=0.0, **k):
    """Build something at the middle, then put it where it belongs."""
    h, l, n = len(H), len(L), len(LIT)
    make(**k)
    M = Matrix.Translation((*at, 0) if len(at) == 2 else at) @ Matrix.Rotation(angle, 4, 'Z')
    for o in H[h:] + L[l:]:
        o.matrix_basis = M @ o.matrix_basis
    for i in range(n, len(LIT)):
        c, w, hh, r = LIT[i]
        LIT[i] = (tuple(M @ Vector(c)), w, hh, r + angle)


def sack(c, turn, seg=2):
    """One filled bag, for the detailed version."""
    o = prim('ico_sphere', SACK, (0, 0, 0), subdivisions=seg + 1, radius=1)
    p = np.empty(len(o.data.vertices) * 3, np.float32)
    o.data.vertices.foreach_get('co', p)
    p = p.reshape(-1, 3)
    p = np.sign(p) * np.abs(p) ** 0.55 * (0.31, 0.18, 0.083)
    o.data.vertices.foreach_set('co', p.astype(np.float32).ravel())
    o.location = c
    o.rotation_euler = (SEED.uniform(-0.05, 0.05), SEED.uniform(-0.06, 0.06), turn + SEED.uniform(-0.09, 0.09))
    smooth(o)
    return o


def bagwall(path, rows=4, loose=3):
    """Bags stacked along a line of points. The light version is one plain wall that wears their picture."""
    path = np.array(path, float)
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(path, axis=0).T))]
    at = lambda s: np.array([np.interp(s, d, path[:, i]) for i in (0, 1)])
    way = lambda s: (at(min(s + 0.1, d[-1])) - at(max(s - 0.1, 0))) / np.hypot(*(at(min(s + 0.1, d[-1])) - at(max(s - 0.1, 0))))
    STEP, ROW = 0.56, 0.148
    for r in range(rows):
        inset = 0.12 * r
        n = max(2, int(round((d[-1] - 0.56 - 2 * inset) / STEP)) + 1 - r % 2)  # both ends full, the joints staggered between them
        for s in np.linspace(0.28 + inset, d[-1] - 0.28 - inset, n):
            t = way(s)
            H.append(sack((*at(s), 0.075 + r * ROW), math.atan2(t[1], t[0])))
    k = max(2, int(round(d[-1] / 0.5)))  # just outside the bags all the way round, or they poke through and leave holes in the picture
    pts, faces, top = [], [], rows * ROW
    for i in range(k + 1):
        for off, z in ((-0.215, 0.0), (-0.2, top - 0.03), (0, top + 0.035), (0.2, top - 0.03), (0.215, 0.0)):
            lo = 0.12 * rows * z / top - 0.06  # the ends lean in, and the whole wall shares it
            s = lo + (d[-1] - 2 * lo) * i / k
            t = way(min(max(s, 0), d[-1]))
            q = at(s) + t * (s - min(max(s, 0), d[-1])) + np.array([-t[1], t[0]]) * off
            pts.append((*q, z))
        if i:
            a, b = (i - 1) * 5, i * 5
            faces += [(a + j, b + j, b + j + 1, a + j + 1) for j in range(4)]
    faces += [(0, 1, 2, 3, 4), tuple(k * 5 + j for j in (4, 3, 2, 1, 0))]
    me = bpy.data.meshes.new('bagwall')
    me.from_pydata(pts, [], faces)
    b = bmesh.new()
    b.from_mesh(me)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(me)
    b.free()
    me.materials.append(SACK)
    L.append(link(bpy.data.objects.new('bagwall', me)))
    core = me.copy()  # behind the bags, so that no gap between them is painted black
    core.vertices.foreach_set('co', (np.array(pts, np.float32) * (1, 1, 0.97)).astype(np.float32).ravel())
    core.materials.clear()
    core.materials.append(GAPS)
    core.update()
    for v in core.vertices:
        v.co -= v.normal * 0.12
    H.append(link(bpy.data.objects.new('core', core)))
    for i in range(loose):  # a few on top break the straight edge
        e = 0.12 * rows + 0.3  # clear of the sloping ends
        s = e + (d[-1] - 2 * e) * (i + 0.5 + SEED.uniform(-0.2, 0.2)) / loose
        t = way(s)
        c, a = (*at(s), top + 0.055), math.atan2(t[1], t[0])
        H.append(sack(c, a))
        L.append(prim('cylinder', SACK, c, (Q, 0, a + Q), scale=(0.17, 0.08, 1), vertices=6, radius=1, depth=0.56))


def tent():  # 4.2 x 5.2 x 3.2, door at the front
    W, D, Z, R = 4.2, 5.2, 1.75, 1.35
    body(CAMO, W, D, 0.02, Z, R, top=True)
    a = math.atan2(R, W / 2)
    for s in (-1, 1):  # the roof sheet, hanging over the walls
        part(CAMO, (s * (W / 4 + 0.08), 0, Z + R / 2 - 0.02), (math.hypot(W / 2, R) / 2 + 0.12, D / 2 + 0.14, 0.025), (0, s * a, 0))
        for y in (-D / 2 + 0.2, 0, D / 2 - 0.2):
            pole(BLACK, (s * (W / 2 + 0.15), y, Z - 0.1), (s * (W / 2 + 1.0), y, 0.0), 0.012, 3)
    part(DARK, (0, -D / 2 - 0.01, 0.95), (0.6, 0.012, 0.95), bevel=0)
    LIT.append(((0.0, -D / 2 - 0.05, 1.0), 1.0, 1.7, 0.0))
    part(CAMO, (0.98, -D / 2 - 0.07, 0.98), (0.36, 0.05, 0.95), (0, 0, -0.12))  # the flap, tied back
    pole(STEEL, (0, -D / 2 - 0.1, 0), (0, -D / 2 - 0.1, Z + R + 0.08), 0.035, 5)
    for s in (-1, 1):
        part(DARK, (s * (W / 2 + 0.012), -0.9, 1.15), (0.012, 0.35, 0.25), bevel=0)
    pole(BLACK, (-0.9, D / 2 - 0.6, Z + 0.4), (-0.9, D / 2 - 0.6, Z + R + 0.35), 0.06, 6)


def genset():  # 2.6 x 1.3 x 1.7 on two wheels
    part(OLIVE, (0, 0, 0.95), (0.95, 0.56, 0.5), bevel=0.04)
    part(STEEL, (0, 0, 0.42), (1.15, 0.5, 0.05))
    for s in (-1, 1):
        for i in range(5):
            part(BLACK, (-0.45 + i * 0.16, s * 0.565, 1.05), (0.055, 0.01, 0.28), bevel=0)
        part(STEEL, (0.55, s * 0.565, 1.0), (0.24, 0.012, 0.3))
        for A, k in ((H, 28), (L, 10)):
            A.append(prim('cylinder', BLACK, (-0.15, s * 0.66, 0.33), (Q, 0, 0), vertices=k, radius=0.33, depth=0.18, bevel=0.03 if A is H else 0, seg=1))
    part(STEEL, (1.55, 0, 0.42), (0.45, 0.05, 0.05))
    pole(STEEL, (1.85, 0, 0.42), (1.85, 0, 0.0), 0.035, 5)
    pole(BLACK, (-0.6, 0.2, 1.4), (-0.6, 0.2, 1.75), 0.05, 7)


def drum(x, y, mat=None, z=0.0):
    for A, k in ((H, 28), (L, 10)):
        A.append(prim('cylinder', mat or OLIVE, (x, y, z + 0.44), vertices=k, radius=0.29, depth=0.88, bevel=0.015 if A is H else 0, seg=1))
    for h in (0.3, 0.58):
        H.append(prim('torus', mat or OLIVE, (x, y, z + h), major_radius=0.29, minor_radius=0.012, major_segments=28, minor_segments=6))


def crate(c, h, a=0.0):
    part(CRATE, c, h, (0, 0, a))
    for s in (-1, 1):
        part(STEEL, (c[0] + s * h[0] * 0.6 * math.cos(a), c[1] + s * h[0] * 0.6 * math.sin(a), c[2]), (0.02, h[1] + 0.012, h[2] + 0.012), (0, 0, a), only_high=True)


def drums():
    for x, y in ((-0.5, 0.1), (0.12, 0.25), (-0.2, -0.45)):
        drum(x, y)
    crate((0.95, 0.1, 0.22), (0.45, 0.28, 0.22), 0.2)
    crate((0.98, 0.08, 0.6), (0.36, 0.22, 0.16), -0.15)
    for i in range(3):  # fuel cans
        part(OLIVE, (0.5 + i * 0.2, -0.6, 0.23), (0.08, 0.17, 0.23), (0, 0, 0.08 * i), bevel=0.02)


def mast(top, foot, head, step, r=0.035):
    C = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    at = lambda k, z: (C[k % 4][0] * (foot + (head - foot) * z / top), C[k % 4][1] * (foot + (head - foot) * z / top), z)
    n = int(round(top / step))
    for k in range(4):
        pole(MAST, at(k, 0), at(k, top), r, 4)
        for i in range(n):
            z0, z1 = i * top / n, (i + 1) * top / n
            pole(MAST, at(k + i, z0), at(k + i + 1, z1), r * 0.55, 3)
            pole(MAST, at(k, z1), at(k + 1, z1), r * 0.55, 3)


def lamps(z, wide=1.5, n=4, tilt=0.35, y=0.0):
    """A bar of floodlights facing the front."""
    part(STEEL, (0, y, z), (wide / 2 + 0.1, 0.04, 0.04))
    for i in range(n):
        x = (i - (n - 1) / 2) * wide / max(1, n - 1)
        part(BLACK, (x, y - 0.1, z + 0.2), (0.2, 0.09, 0.15), (tilt, 0, 0), bevel=0.02)
        part(LAMP, (x, y - 0.2, z + 0.17), (0.17, 0.012, 0.12), (tilt, 0, 0), bevel=0)
        LIT.append(((x, y - 0.24, z + 0.16), 0.34, 0.24, 0.0))


def aerials():
    mast(10.6, 0.62, 0.22, 1.1)
    part(CONCRETE, (0, 0, 0.02), (0.85, 0.85, 0.1))
    for i in range(4):  # aerials across the mast, longest at the top
        a, w, z = i * 0.25, 1.2 - i * 0.2, 10.5 - i * 1.0
        pole(BLACK, (-w * math.cos(a), -w * math.sin(a), z), (w * math.cos(a), w * math.sin(a), z), 0.03, 4)
        for s in (-1, 1):
            pole(BLACK, (s * w * math.cos(a), s * w * math.sin(a), z - 0.4), (s * w * math.cos(a), s * w * math.sin(a), z + 0.4), 0.018, 3)
    pole(BLACK, (0, 0, 10.5), (0, 0, 12.5), 0.03, 4)
    for A, k in ((H, 32), (L, 12)):  # a dish part way up
        A.append(prim('cone', MAST, (0.0, -0.62, 7.4), (Q, 0, 0), vertices=k, radius1=0.12, radius2=0.6, depth=0.25))
    for a in (0.4, 2.5, 4.6):
        pole(BLACK, (0, 0, 9.2), (4.4 * math.cos(a), -4.4 * math.sin(a), 0), 0.012, 3)


if WHICH == 'listenpost':
    aerials()
    moved(tent, (6.8, -2.0), Q + 0.4)
    moved(genset, (-5.2, -2.8), math.pi)
    moved(drums, (3.6, 3.2), 0.5)
    crate((4.0, -3.9, 0.25), (0.5, 0.32, 0.25), 0.5)
    crate((3.2, -4.3, 0.2), (0.4, 0.28, 0.2), -0.3)
    for a, b in (((-4.2, -2.6), (-0.6, -0.4)), ((0.6, -0.3), (4.4, -1.4))):  # cables to the mast and tent
        pole(BLACK, (*a, 0.03), (*b, 0.03), 0.03, 3)
    R = 9.4
    arc = lambda a0, a1, n: [(R * math.cos(a), -R * math.sin(a)) for a in np.linspace(a0, a1, n)]
    bagwall(arc(1.02, 3.35, 48), 4, 9)
    finish('listenpost', 34, 3.6, single=True, ext=0.07, reach=0.32)

elif WHICH == 'mast':  # 12.5 high
    aerials()
    finish('mast', 26, 5.6, single=True, game=512)

elif WHICH == 'guardtower':  # 2.6 square, 6.9 high, floor at 3.9
    P, Z = 1.3, 3.9
    for x in (-1, 1):
        for y in (-1, 1):
            pole(BOARD, (x * (P + 0.15), y * (P + 0.15), 0), (x * P * 0.92, y * P * 0.92, Z), 0.1, 6)
            pole(BOARD, (x * P * 0.92, y * P * 0.92, Z), (x * P * 0.92, y * P * 0.92, 6.2), 0.06, 5)
    for i, (x, y) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
        q = ((1, -1), (1, 1), (-1, 1), (-1, -1))[i]
        for z0, z1 in ((0.4, 2.0), (2.0, 3.6)):
            pole(BOARD, (x * (P + 0.08), y * (P + 0.08), z0), (q[0] * (P + 0.03), q[1] * (P + 0.03), z1), 0.045, 4)
    part(DECK, (0, 0, Z), (P + 0.12, P + 0.12, 0.06))
    wall = plank('#6a6148', '#7a7154', 2, 0.16, 'wall')
    for s in (-1, 1):
        part(wall, (0, s * P, Z + 0.58), (P + 0.05, 0.04, 0.55))
        part(wall, (s * P, 0.35 if s > 0 else 0, Z + 0.58), (0.04, P - (0.35 if s > 0 else 0), 0.55))
    a = 0.16
    part(CAMO, (0, 0, 6.35), (P + 0.45, P + 0.5, 0.04), (a, 0, 0))
    for s in (-1, 1):
        part(CAMO, (s * (P + 0.42), 0, 6.15), (0.02, P + 0.45, 0.22), (a, 0, 0))
    for x in (-0.22, 0.22):  # ladder on the right
        pole(BOARD, (P + 0.75, -0.85 + x, 0), (P + 0.12, -0.85 + x, Z + 0.7), 0.035, 4)
    for i in range(12):
        t = (i + 0.7) / 12.5
        pole(BOARD, (P + 0.75 - 0.63 * t, -1.07, (Z + 0.7) * t), (P + 0.75 - 0.63 * t, -0.63, (Z + 0.7) * t), 0.022, 4)
    part(BLACK, (-0.6, -P - 0.12, Z + 1.35), (0.2, 0.16, 0.2), bevel=0.04)
    part(LAMP, (-0.6, -P - 0.29, Z + 1.35), (0.16, 0.012, 0.16), bevel=0)
    LIT.append(((-0.6, -P - 0.33, Z + 1.35), 0.32, 0.32, 0.0))
    moved(bagwall, (0, 0), path=[(-P - 0.45, 1.0), (-P - 0.45, -P - 0.45), (P - 0.2, -P - 0.45)], rows=5, loose=2)
    finish('guardtower', 18, 3.2, single=True, ext=0.07, reach=0.32)

elif WHICH == 'barrier':  # 3 x 0.6 x 0.95: a concrete road divider
    m = Mat('jersey')
    n, big = m.noise(9, 6, 0.7), m.noise(1.4, 5, 0.6, seed=2)
    c = m.mix(m.ramp(big, 0.35, 0.65), '#9b978b', '#b0ac9f')
    c = m.mix(m.mul(m.ramp(n, 0.5, 0.7), 0.4), c, '#77736a')
    k = m.math('FRACT', m.add(m.mul(m.add(m.axis(i=0), m.axis()), 1.4), 20))
    paint_ = m.mul(m.math('GREATER_THAN', m.axis(), 0.58), m.ramp(n, 0.62, 0.55))
    c = m.mix(m.mul(paint_, 0.8), c, m.mix(m.math('GREATER_THAN', k, 0.5), '#b9b19d', '#8d3b2e'))
    MAT = m.done(weather(m, c, -0.75, 0.5), 0.93, 0, n, 0.4, 0.006)
    side = [(-0.3, 0), (0.3, 0), (0.3, 0.08), (0.15, 0.38), (0.09, 0.95), (-0.09, 0.95), (-0.15, 0.38), (-0.3, 0.08)]
    p = [(x, y, z) for x in (-1.5, 1.5) for y, z in side]
    block(MAT, p, [tuple(range(8)), tuple(range(15, 7, -1))] + [(i, (i + 1) % 8, (i + 1) % 8 + 8, i + 8) for i in range(1, 8)])
    for x in (-0.8, 0.8):
        for s in (-1, 1):
            part(DARK, (x, s * 0.297, 0.03), (0.2, 0.01, 0.035), bevel=0)
    finish('barrier', 7, 0.4, single=True, game=512)

elif WHICH == 'bags':  # 3 x 0.36 x 0.75
    bagwall([(-1.5, 0), (1.5, 0)], 5, 2)
    finish('bags', 7, 0.4, single=True, game=512, ext=0.07, reach=0.32)

elif WHICH == 'nest':  # a curved wall, 6 along the curve and 1.05 high, its middle at 0, 0
    bagwall([(2.8 * math.cos(a), 2.8 + 2.8 * math.sin(a)) for a in np.linspace(-Q - 1.07, -Q + 1.07, 24)], 7, 0)
    finish('nest', 10, 0.5, single=True, game=512, ext=0.07, reach=0.32)

elif WHICH == 'wire':  # 5 x 0.9 x 0.95: a coil of razor wire on pickets
    WIRE = simple('razor', '#8b8d88', '#a3a59f', 0.45, 12, 0.1, 0.25, 0.4)
    for A, k, n in ((H, 26, 6), (L, 9, 3)):
        turns = 13
        q = [(-2.5 + 5 * i / (turns * k), 0.44 * math.cos(i / k * 2 * math.pi), 0.47 + 0.45 * math.sin(i / k * 2 * math.pi)) for i in range(turns * k + 1)]
        for a, b in zip(q, q[1:]):
            A.append(tube(WIRE, a, b, 0.013, n))
    for x in (-2.45, 0, 2.45):
        pole(STEEL, (x, 0, 0), (x, 0, 1.05), 0.022, 4)
    for z in (0.35, 0.92):
        pole(WIRE, (-2.5, 0, z), (2.5, 0, z), 0.008, 3)
    finish('wire', 9, 0.5, single=True, game=512)

elif WHICH == 'gate':  # an arm 4.6 long across one lane, hinged at 0, 0
    m = Mat('arm')
    c = m.mix(m.math('GREATER_THAN', m.math('FRACT', m.add(m.mul(m.axis(i=0), 1.0), 20)), 0.5), '#c4bdaa', '#94382b')
    ARM = m.done(m.mix(m.mul(m.ramp(m.noise(6, 6, 0.7), 0.55, 0.7), 0.4), c, '#6d6250'), 0.6)
    part(CONCRETE, (0, 0, 0.1), (0.4, 0.4, 0.14))
    part(OLIVE, (0, 0, 0.62), (0.17, 0.2, 0.45), bevel=0.02)
    part(ARM, (2.25, -0.26, 1.02), (2.35, 0.035, 0.06))
    part(STEEL, (-0.45, -0.26, 1.02), (0.4, 0.05, 0.08))
    part(BLACK, (-0.75, -0.26, 0.93), (0.2, 0.13, 0.22), bevel=0.02)
    pole(STEEL, (4.5, -0.26, 0), (4.5, -0.26, 0.96), 0.045, 6)
    part(CONCRETE, (4.5, -0.26, 0.04), (0.22, 0.22, 0.07))
    for A, k in ((H, 8), (L, 8)):
        A.append(prim('cylinder', simple('stop' + str(len(A)), '#8d2f26', '#7a2820', 0.6, 5, 0.05, 0.3), (2.3, -0.32, 1.02), (Q, 0, 0), vertices=k, radius=0.36, depth=0.03))
    for A in (H, L):
        A[-1].rotation_euler = (Q, math.pi / 8, 0)
    words(LAMP, 'STOP', 0.26, (2.3, -0.34, 1.02))
    finish('gate', 13, 0.8, single=True, game=512)

elif WHICH == 'booth':  # 2.2 square, 2.7 high
    X, Z = 1.1, 2.45
    part(CONCRETE, (0, 0, 0.03), (X + 0.15, X + 0.15, 0.1))
    walls = [(x, y, z) for z in (0.12, Z) for x, y in ((-X, -X), (X, -X), (X, X), (-X, X))]
    block(OLIVE, walls, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    part(OLIVE, (0, 0, Z + 0.07), (X + 0.3, X + 0.3, 0.08), bevel=0.02)
    for face, u, w in (('front', 0, 1.5), ('left', 0, 1.3), ('right', 0.35, 0.8)):
        fix(GLASS, face, X, u, 1.62, 0.012, (w / 2, 0.01, 0.4), bevel=0)
        for z in (1.2, 2.04):
            fix(STEEL, face, X, u, z, 0.03, (w / 2 + 0.05, 0.03, 0.035))
        for s in (-1, 0, 1):
            fix(STEEL, face, X, u + s * w / 2, 1.62, 0.03, (0.03, 0.03, 0.42))
        c, r = on(face, X, u, 1.62, 0.05)
        LIT.append((tuple(c), w, 0.78, r))
    fix(STEEL, 'right', X, -0.55, 1.12, 0.03, (0.38, 0.025, 0.98))
    moved(bagwall, (0, 0), path=[(-X - 0.5, 0.9), (-X - 0.5, -X - 0.5), (X + 0.3, -X - 0.5)], rows=6, loose=3)
    pole(BLACK, (0.8, 0.8, Z), (0.8, 0.8, Z + 1.9), 0.014, 4)
    finish('booth', 10, 1.2, single=True, game=512, ext=0.07, reach=0.32)

elif WHICH == 'tent':
    tent()
    finish('tent', 14, 1.3, single=True)

elif WHICH == 'floodlight':  # a light mast on a trailer, 6 high
    genset()
    pole(STEEL, (-1.05, 0, 0.45), (-1.05, 0, 4.0), 0.07, 6)
    pole(STEEL, (-1.05, 0, 4.0), (-1.05, 0, 5.7), 0.045, 6)
    moved(lamps, (-1.05, 0, 0), z=5.6)
    for s in (-1, 1):
        part(STEEL, (0.8, s * 0.95, 0.36), (0.05, 0.5, 0.035))
        pole(STEEL, (0.8, s * 1.4, 0.0), (0.8, s * 1.4, 0.4), 0.035, 5)
    finish('floodlight', 14, 2.7, single=True, game=512)

elif WHICH == 'genset':
    genset()
    finish('genset', 7, 0.8, single=True, game=512)

elif WHICH == 'drums':
    drums()
    finish('drums', 6, 0.4, single=True, game=512)

else:  # a road lamp, 8 high, its arm over the front
    part(CONCRETE, (0, 0, 0.1), (0.25, 0.25, 0.22))
    for A, k in ((H, 20), (L, 7)):
        A.append(prim('cone', MAST, (0, 0, 4.0), vertices=k, radius1=0.1, radius2=0.06, depth=7.8))
    pole(MAST, (0, 0, 7.8), (0, -1.8, 8.05), 0.04, 5)
    part(STEEL, (0, -1.95, 8.03), (0.15, 0.36, 0.07), bevel=0.02)
    part(LAMP, (0, -1.98, 7.95), (0.11, 0.26, 0.02), bevel=0)
    LIT.append(((0, -2.33, 7.99), 0.26, 0.12, 0.0))
    finish('lightpole', 18, 4, single=True, game=512)
