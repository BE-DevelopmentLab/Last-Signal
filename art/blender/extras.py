"""What the first campaign needs besides buildings: the repeater, signs of the resistance and of the enemy, the ledge above the gap
and the watcher's hide. After the folder: one of the names in WHAT below, and fast for a quick draft."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from house import *

WHAT = ('repeaterbox', 'cache', 'hidantenna', 'cellar', 'notices', 'rations', 'banner', 'ledge', 'tarp', 'bedroll', 'fieldpack', 'waterjug', 'tin', 'sparebattery', 'glasses')
WHICH = next(w for w in WHAT if w in sys.argv)
Q = math.pi / 2
R = SEED.uniform

BARK = simple('bark', '#5d5145', '#786b5b', 0.97, 13, 0.7, 0.3)
GREY = plank('#857c6e', '#6a6155', 0, 5, 'grey')
CRATE = plank('#8d7a5c', '#75654c', 0, 0.16, 'crate')
STEEL = simple('steel', '#84847e', '#979790', 0.7, 9, 0.1, 0.5)
OLIVE = simple('olive', '#565b40', '#626748', 0.75, 6, 0.1, 0.4)
BLACK = simple('black', '#1f201e', '#2c2d2a', 0.8, 8, 0.1, 0.3)
CARD = simple('card', '#a58a63', '#94794f', 0.95, 6, 0.1, 0.4)
SACK = simple('sack', '#a89c7c', '#b8ad8e', 0.97, 5, 0.5, 0.35)
CANVAS = simple('canvas', '#5f6048', '#6e6e54', 0.96, 4, 0.4, 0.35)
LEAF = simple('leaf', '#7b5f3c', '#8f7446', 0.97, 9, 0.4, 0.3)


def camo():
    m = Mat('camo')
    a, b, c = m.noise(2.1, 3, 0.55, seed=1), m.noise(2.4, 3, 0.55, seed=2), m.noise(3, 3, 0.55, seed=3)
    col = m.mix(m.ramp(a, 0.5, 0.52), '#5f6446', '#7a6f4c')
    col = m.mix(m.ramp(b, 0.57, 0.59), col, '#3d432f')
    col = m.mix(m.ramp(c, 0.6, 0.62), col, '#54432f')
    folds = m.noise(4, 5, 0.6, seed=4)
    return m.done(m.mix(m.mul(m.ramp(folds, 0.5, 0.75), 0.3), col, '#8a8264'), 0.96, 0, folds, 0.7, 0.02)


CAMO = camo()


def shape(g, d, mat, n):
    o = g.mesh(d, WHICH, mat)
    H.append(o)
    L.append(thin(o, n))


def sheet(mat, at, fine=(48, 36), light=(8, 6), thick=0.012):
    """Cloth: at(u, v) gives a place for u and v from 0 to 1. Both sides are drawn."""
    for (c, r), A in ((fine, H), (light, L)):
        P = [Vector(at(i / c, j / r)) for j in range(r + 1) for i in range(c + 1)]
        f = [(j * (c + 1) + i, j * (c + 1) + i + 1, (j + 1) * (c + 1) + i + 1, (j + 1) * (c + 1) + i) for j in range(r) for i in range(c)]
        n, up = len(P), []
        for k in range(n):  # thickness along the cloth's own normal, or the two sides swap places where it bends over
            i, j = k % (c + 1), k // (c + 1)
            x, y = P[k + (i < c)] - P[k - (i > 0)], P[k + (c + 1) * (j < r)] - P[k - (c + 1) * (j > 0)]
            up.append(x.cross(y).normalized() * thick)
        me = bpy.data.meshes.new('sheet')
        me.from_pydata([tuple(p + q) for p, q in zip(P, up)] + [tuple(p) for p in P], [], f + [tuple(n + q for q in x[::-1]) for x in f])
        me.materials.append(mat)
        o = link(bpy.data.objects.new('sheet', me))
        smooth(o)
        A.append(o)


def line(mat, pts, r, n=3):
    for a, b in zip(pts, pts[1:]):
        pole(mat, tuple(a), tuple(b), r, n)


def twigs(n, r0, z1, r1, seed):
    """Cut branches leant against something to hide it, with a few brown leaves left on them."""
    rng = np.random.default_rng(seed)
    for i in range(n):
        a = i * 6.2832 / n + rng.normal(0, 0.15)
        p, q = Vector((r0 * math.cos(a), r0 * math.sin(a), 0)), Vector((r1 * math.cos(a + 0.5), r1 * math.sin(a + 0.5), z1 * rng.uniform(0.8, 1.15)))
        pole(BARK, tuple(p), tuple(q), 0.016, 3)
        for k in range(6):
            c = p.lerp(q, rng.uniform(0.2, 1)) + Vector(rng.normal(0, 0.05, 3))
            part(LEAF, tuple(c), (0.06, 0.045, 0.003), tuple(rng.uniform(-1, 1, 3)), bevel=0, only_high=k > 2)


def box(mat, c, h, rim=None):
    """A lidded case with a line round it and two catches at the front."""
    part(mat, c, h, bevel=0.02)
    part(rim or BLACK, (c[0], c[1], c[2] + h[2] * 0.45), (h[0] * 1.012, h[1] * 1.012, 0.006), bevel=0)
    for s in (-1, 1):
        part(BLACK, (c[0] + s * h[0] * 0.55, c[1] - h[1] - 0.006, c[2] + h[2] * 0.4), (0.022, 0.008, 0.03), bevel=0, only_high=True)


size, game, dist, mid, ext, reach = 1024, 512, 5, 0.5, 0.03, 0.1

if WHICH == 'repeaterbox':  # a pole 5.4 high with a whip on top, stayed three ways. The radio's case is strapped on, the battery stands at its foot
    pole(BARK, (0, 0, -0.3), (0.03, 0.02, 2.7), 0.055, 6)
    pole(BARK, (0.03, 0.02, 2.7), (0.0, 0.0, 5.4), 0.042, 5)
    pole(BLACK, (0, 0, 5.4), (0, 0, 6.9), 0.013, 4)
    pole(STEEL, (0, 0, 5.25), (0, 0, 5.5), 0.03, 5)
    for i in range(4):
        a = i * Q + 0.4
        pole(BLACK, (0, 0, 5.48), (0.42 * math.cos(a), 0.42 * math.sin(a), 5.22), 0.008, 3)
    for a in (0.4, 2.5, 4.6):
        pole(BLACK, (0, 0, 4.7), (2.3 * math.cos(a), 2.3 * math.sin(a), 0.03), 0.007, 3)
        pole(STEEL, (2.3 * math.cos(a), 2.3 * math.sin(a), -0.1), (2.36 * math.cos(a), 2.36 * math.sin(a), 0.16), 0.014, 3)
    box(OLIVE, (0, -0.19, 1.05), (0.23, 0.12, 0.3))
    for z in (0.86, 1.25):
        part(BLACK, (0, -0.13, z), (0.245, 0.19, 0.018), bevel=0)
    words(simple('ink', '#b9b59c', '#a5a18a', 0.9, 5), 'RPT 1', 0.07, (0, -0.315, 1.02))
    box(BLACK, (0.32, -0.12, 0.13), (0.17, 0.11, 0.13), STEEL)
    line(BLACK, [(0.32, -0.12, 0.26), (0.22, -0.18, 0.5), (0.1, -0.2, 0.76)], 0.012)
    line(BLACK, [(0.05, -0.12, 1.34), (0.07, -0.02, 1.9), (0.06, 0.0, 3.4), (0.04, 0, 5.3)], 0.011)
    sheet(CAMO, lambda u, v: ((u - 0.5) * 1.15, 0.02 - 0.4 * math.sin(v * 1.6) - 0.03 * math.sin(u * 19), 1.62 - v * 0.95 + 0.05 * math.sin(u * 13) + 0.18 * abs(u - 0.5)) if v < 0.35 else ((u - 0.5) * 1.15 * (1 + v * 0.1), 0.02 - 0.4 * math.sin(0.56) - (v - 0.35) * 0.35 - 0.03 * math.sin(u * 19), 1.2875 - (v - 0.35) * 0.35 + 0.05 * math.sin(u * 13) + 0.18 * abs(u - 0.5)), (30, 20), (15, 7))
    dist, mid, ext, reach = 9, 3, 0.03, 0.07

elif WHICH == 'cache':  # three crates and a bag under a camouflage sheet and cut branches, about 2.2 across
    for x, y, s, t in ((0, 0, 0.42, 0.1), (0.8, -0.05, 0.2, -0.3), (0.25, -0.75, 0.33, 0.25)):
        part(CRATE, (x, y, s), (s, s, s), (0, 0, t))
        for z in (0.12, s * 2 - 0.08):
            part(GREY, (x, y, z), (s * 1.04, s * 1.04, 0.05), (0, 0, t))
    H.append(prim('ico_sphere', SACK, (-0.45, -0.62, 0.2), (0.2, 0, 0.5), (0.36, 0.24, 0.22), subdivisions=4, radius=1))
    L.append(prim('ico_sphere', SACK, (-0.45, -0.62, 0.2), (0.2, 0, 0.5), (0.36, 0.24, 0.22), subdivisions=2, radius=1))

    def over(u, v):
        x, y = -0.75 + u * 2.15, 0.75 - v * 1.5
        z = 0.94 - 0.55 * max(0, abs(x - 0.25) - 0.55) ** 1.1 - 0.75 * max(0, abs(y) - 0.32) ** 1.1 - 0.2 * max(0, x - 0.3)
        return x, y, max(0.03, z + 0.02 * math.sin(x * 9) * math.sin(y * 8))

    sheet(CAMO, over, (60, 44), (20, 15))
    twigs(11, 1.45, 0.95, 0.75, 3)
    dist, ext, reach = 5, 0.04, 0.12

elif WHICH == 'hidantenna':  # 5.2 high: a home-made aerial on a sapling, wrapped in camouflage cloth
    pole(BARK, (0, 0, -0.3), (0.05, 0, 2.6), 0.07, 6)
    pole(BARK, (0.05, 0, 2.6), (0, 0, 5.2), 0.05, 5)
    for z, w in ((3.4, 0.95), (4.2, 0.85), (5.0, 0.72)):
        pole(STEEL, (-w, 0, z), (w, 0, z), 0.012, 4)
    line(BLACK, [(0.05, -0.05, 4.2), (0.09, -0.06, 2.6), (0.3, -0.5, 1.2), (1.0, -2.6, 0.05)], 0.01)
    for k, (z0, z1, r0, r1) in enumerate(((4.75, 3.2, 0.12, 0.72),)):
        sheet(CAMO, lambda u, v: ((r0 + (r1 - r0) * v) * (1 + 0.08 * math.sin(u * 6.2832 * 5)) * math.cos(u * 6.27), (r0 + (r1 - r0) * v) * (1 + 0.08 * math.sin(u * 6.2832 * 5)) * math.sin(u * 6.27), z0 + (z1 - z0) * v - 0.12 * math.sin(u * 6.2832 * 3) * v), (80, 20), (40, 2))
    for i in range(9):
        a, z = i * 2.4, 3.2 + i * 0.2
        pole(BARK, (0, 0, z), (0.75 * math.cos(a), 0.75 * math.sin(a), z + 0.45), 0.012, 3)
        for k in range(3):
            part(LEAF, (0.25 * (k + 1) * math.cos(a), 0.25 * (k + 1) * math.sin(a), z + 0.15 * (k + 1)), (0.07, 0.05, 0.003), (R(-1, 1), R(-1, 1), a), bevel=0)
    dist, mid = 7.5, 2.7

elif WHICH == 'cellar':  # an outside cellar: two sloping doors between low stone walls. 2.1 wide, 2.2 deep, opening to the front
    m = stone('cellarstone')
    for s in (-1, 1):
        block(m, [(s * 0.86, -1.0, -0.3), (s * 1.1, -1.0, -0.3), (s * 1.1, 1.0, -0.3), (s * 0.86, 1.0, -0.3), (s * 0.86, -1.0, 0.28), (s * 1.1, -1.0, 0.28), (s * 1.1, 1.0, 0.82), (s * 0.86, 1.0, 0.82)], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    part(m, (0, 1.06, 0.3), (1.1, 0.12, 0.6))
    part(m, (0, -1.02, -0.08), (1.1, 0.08, 0.26))
    A = -math.atan2(0.54, 2.0)
    for s in (-1, 1):
        for i in range(4):
            x = s * (0.12 + i * 0.215)
            part(GREY, (x, 0, 0.53 + R(-0.006, 0.006)), (0.103, 1.06, 0.022), (-A, 0, R(-0.008, 0.008)))
        for y in (-0.65, 0.65):
            part(GREY, (s * 0.44, y, 0.565 + y * 0.27), (0.4, 0.06, 0.018), (-A, 0, 0))
            part(BLACK, (s * 0.72, y, 0.59 + y * 0.27), (0.13, 0.022, 0.008), (-A, 0, 0), bevel=0)
        part(BLACK, (s * 0.09, -0.35, 0.47), (0.018, 0.09, 0.03), (-A, 0, 0), bevel=0)
    part(simple('dark', '#262420', '#34312c', 0.9), (0, 0.1, 0.06), (0.86, 0.86, 0.14))
    dist = 5.5

elif WHICH == 'notices':  # a board on two posts, 2.3 high, with the occupiers' orders pinned to it
    for s in (-1, 1):
        part(GREY, (s * 0.9, 0.05, 1.0), (0.055, 0.055, 1.3), (0, s * 0.012, 0))
    part(plank('#9a9080', '#847a6b', 2, 0.17, 'board'), (0, 0, 1.55), (0.98, 0.03, 0.6))
    part(GREY, (0, -0.02, 2.2), (1.08, 0.12, 0.025), (0.2, 0, 0))
    INK, RED = simple('ink', '#262523', '#2e2c2a', 0.9), simple('red', '#8d2f26', '#7a2820', 0.8)
    for i, (x, z, w, h, t, rows) in enumerate(((-0.62, 1.62, 0.25, 0.36, 0.03, ('CURFEW', 'DUSK TO', 'DAWN')), (-0.05, 1.5, 0.24, 0.33, -0.04, ('RADIOS', 'FORBIDDEN')), (0.48, 1.72, 0.22, 0.28, 0.05, ('RATION', 'CARDS')), (0.66, 1.22, 0.2, 0.16, -0.09, ('REWARD',)), (0.24, 1.17, 0.13, 0.17, 0.12, ()))):
        P = simple('paper%d' % i, '#c9c2ac', '#b8b097', 0.95, 4, 0.1, 0.45)
        part(P, (x, -0.036, z), (w, 0.005, h), (0, t, 0), bevel=0)
        for k, r in enumerate(rows):
            words(RED if k == 0 else INK, r, 0.115 if len(r) < 8 else 0.082, (x, -0.044, z + h * 0.62 - k * 0.14))
        for k in range(4):
            part(INK, (x, -0.042, z - h * 0.25 - k * 0.045), (w * 0.72 * R(0.7, 1), 0.002, 0.007), (0, t, 0), bevel=0, only_high=True)
    dist, mid, ext, reach = 4.6, 1.2, 0.02, 0.06

elif WHICH == 'rations':  # a table with boxes, sacks behind it, and a roped line to wait in. The table's middle is at 0, 0
    for y in (-0.3, 0, 0.3):
        part(GREY, (0, y, 0.84), (1.4, 0.14, 0.02))
    for x in (-1.15, 1.15):
        for s in (-1, 1):
            part(GREY, (x, s * 0.2, 0.41), (0.035, 0.03, 0.43), (s * 0.35, 0, 0))
        part(GREY, (x, 0, 0.42), (0.03, 0.25, 0.03))
    INK = simple('ink', '#2b3f55', '#34495f', 0.9)
    for i, (x, y, z, s) in enumerate(((-1.0, 0.05, 0.86, 0.2), (-0.52, 0.1, 0.86, 0.21), (-0.8, 0.08, 1.24, 0.19), (0.1, 0.12, 0.86, 0.2), (1.0, 0.0, 0.86, 0.18))):
        part(CARD, (x, y, z + s * 0.85), (s, s * 0.8, s * 0.85), (0, 0, R(-0.2, 0.2)))
        if i < 4:
            words(INK, 'FOOD AID', 0.062, (x, y - s * 0.8 - 0.02, z + s * 0.85))
    part(CARD, (0.55, -0.05, 0.875), (0.16, 0.11, 0.012), (0, 0, 0.2))  # the list of names
    part(simple('page', '#cdc8b8', '#bdb7a4', 0.95), (0.55, -0.05, 0.89), (0.14, 0.095, 0.003), (0, 0, 0.2), bevel=0)
    for i in range(9):
        c, r = (-0.95 + (i % 4) * 0.62 + (i // 4) * 0.3, 1.0 + R(-0.06, 0.06), 0.13 + (i // 4) * 0.23), (R(-0.06, 0.06), R(-0.05, 0.05), R(-0.2, 0.2))
        for A, n in ((H, 4), (L, 2)):
            o = prim('ico_sphere', SACK, c, r, subdivisions=n, radius=1)
            for v in o.data.vertices:
                v.co = [math.copysign(abs(q) ** 0.6, q) * k for q, k in zip(v.co, (0.36, 0.23, 0.13))]
            smooth(o)
            A.append(o)
    ROPE, last = simple('rope', '#8a3f32', '#9a4a3a', 0.9), None
    for i in range(5):
        x = -1.9 - i * 1.2
        pole(STEEL, (x, -1.2, 0), (x + 0.02, -1.2, 0.98), 0.03, 6)
        part(BLACK, (x, -1.2, 0.02), (0.16, 0.16, 0.025))
        if last:
            line(ROPE, [(last, -1.2, 0.93), ((last + x) / 2, -1.2, 0.78), (x, -1.2, 0.93)], 0.014)
        last = x
    dist, mid, ext, reach = 9, 0.7, 0.03, 0.1

elif WHICH == 'banner':  # a steel pole 5.2 high with a plain red flag hanging on a still day
    pole(STEEL, (0, 0, -0.2), (0, 0, 5.2), 0.035, 7)
    H.append(prim('uv_sphere', STEEL, (0, 0, 5.24), radius=0.06))
    L.append(prim('ico_sphere', STEEL, (0, 0, 5.24), subdivisions=1, radius=0.06))
    part(simple('foot', '#8c877c', '#9d988c', 0.95, 12), (0, 0, 0.06), (0.22, 0.22, 0.09))
    sheet(simple('flag', '#8c2f28', '#7a2621', 0.9, 3, 0.3, 0.3), lambda u, v: (0.04 + u * 1.35 * (1 - 0.18 * v), 0.13 * math.sin(u * 9 + v * 2) * u ** 0.6, 5.08 - v * 1.0 - u * u * 0.42 - 0.05 * math.sin(u * 7)), (50, 30), (9, 4))
    dist, mid = 7, 2.8

elif WHICH == 'ledge':  # 13 m of bedded rock, 1.1 high at the front edge, level behind: something to lie behind and look over
    m = Mat('ledge')
    n, f, up = m.noise(1.1, 6, 0.62, warp=0.5, seed=1), m.noise(8, 6, 0.7, seed=2), m.axis('Normal', 2)
    bed = m.noise(3, 4, 0.6, stretch=(0.18, 0.18, 3.2), seed=5)
    c = m.mix(m.ramp(n, 0.35, 0.65), '#67645c', '#8b877c')
    c = m.mix(m.mul(m.ramp(bed, 0.5, 0.68), 0.55), c, '#524e45')
    c = m.mix(m.mul(m.ramp(m.noise(4, 4, 0.6, seed=3), 0.58, 0.62), m.ramp(up, 0.0, 0.5), 0.6), c, '#a3a58f')
    c = m.mix(m.mul(m.ramp(n, 0.45, 0.6), m.ramp(up, 0.3, 0.8), 0.8), c, '#535a34')
    c = m.mix(m.mul(m.ramp(m.noise(9, 4, 0.6, seed=8), 0.55, 0.62), m.ramp(up, 0.6, 0.9), 0.7), c, '#7a5a38')  # leaves caught in the cracks
    c = m.mix(m.mul(m.ramp(m.ao(0.4), 0.7, 0.3), 0.6), c, '#2c2a24')
    ROCK = m.done(c, 0.95, 0, m.add(n, m.mul(f, 0.35), bed), 0.9, 0.06)
    g = Grid((-6.9, -2.1, -0.7), (6.9, 2.1, 1.5), 0.075 if FAST else 0.042)
    rng, d = np.random.default_rng(7), None
    for i, (z0, z1, front) in enumerate(((-0.6, 0.18, -1.62), (0.14, 0.52, -1.35), (0.48, 0.84, -1.5), (0.8, 1.12, -1.2))):  # beds, one on another
        x = -6.6 + rng.uniform(0, 0.8)
        while x < 5.8:
            w = rng.uniform(1.5, 3.2)
            t, back, top = front + rng.uniform(-0.28, 0.28), rng.uniform(0.6, 1.5) * (1 - i * 0.12), z1 + rng.uniform(-0.05, 0.05)
            c = ((x + w / 2), (t + back) / 2, (z0 + top) / 2)
            q = both(both(np.abs(g.x - c[0]) - w / 2, np.abs(g.y - c[1] + (g.x - c[0]) * rng.uniform(-0.12, 0.12)) - (back - t) / 2, 0.09), np.abs(g.z - c[2] + (g.x - c[0]) * rng.uniform(-0.03, 0.03)) - (top - z0) / 2, 0.06)
            if i < 3 or rng.random() < 0.7:
                d = q if d is None else np.minimum(d, q)
            x += w - 0.12
    d = d + 0.035 * np.sin(g.x * 2.3 + 2 * np.sin(g.z * 3)) * np.sin(g.y * 3 + g.z * 3) + 0.014 * np.sin(g.x * 11 + g.z * 9) * np.sin(g.y * 10)
    d = np.maximum(d, np.hypot(np.maximum(np.abs(g.x) - 4.6, 0), g.y * 0.35) + 0.6 * np.maximum(g.z, 0) - 1.75)
    shape(g, d, ROCK, 2000)
    L[-1].data.set_sharp_from_angle(angle=0.6)  # or the edges of the beds look like dough
    dist, mid, ext, reach, size, game = 14, 0.5, 0.06, 0.2, 2048, 1024

elif WHICH == 'tarp':  # 3.4 wide, 2.6 long, ridge 1.04 high along y, pegged down at the sides
    sheet(CAMO, lambda u, v: ((u - 0.5) * 3.3, (0.5 - v) * 2.7, max(0.04, 1.06 - abs(u - 0.5) * 2 * 0.92 - 0.1 * math.sin(v * math.pi) - 0.05 * math.sin(v * 21) * abs(u - 0.5)) + (0.02 * math.sin(u * 40) * abs(u - 0.5))), (60, 40), (10, 6))
    for s in (-1, 1):
        pole(BARK, (0.02, s * 1.38, -0.1), (0, s * 1.36, 1.1), 0.032, 5)
        line(BLACK, [(0, s * 1.36, 1.05), (0, s * 2.1, 0.03)], 0.007)
    pole(BARK, (0, -1.42, 1.0), (0, 1.42, 1.0), 0.028, 5)
    for s in (-1, 1):
        for y in (-1.3, 0, 1.3):
            pole(BARK, (s * 1.62, y, -0.05), (s * 1.74, y, 0.16), 0.013, 3)
        for i in range(9):  # leaves and sticks thrown over it
            u = R(0.15, 0.95)
            part(LEAF, (s * u * 1.6, R(-1.2, 1.2), 1.06 - u * 0.92 + 0.02), (0.07, 0.05, 0.003), (0, s * 0.5, R(0, 3)), bevel=0)
    dist = 5.5

elif WHICH == 'bedroll':  # a sleeping bag laid out along y, 0.7 x 1.95
    g = Grid((-0.45, -1.1, -0.05), (0.45, 1.1, 0.35), 0.016 if FAST else 0.009)
    w = 0.31 - 0.07 * np.clip((-g.y - 0.2) / 0.8, 0, 1)
    d = both(np.abs(g.x) - w, np.maximum(np.abs(g.y) - 0.95, np.abs(g.z - 0.1) - 0.085 - 0.012 * np.cos(g.y * 21) - 0.02 * np.cos(g.x * 5)), 0.09)
    shape(g, d, CANVAS, 420)
    part(simple('mat', '#4c5a63', '#57656e', 0.9, 6), (0, 0, 0.012), (0.36, 1.02, 0.012))
    pole(simple('pillow', '#8d8b7c', '#9c9a8b', 0.95, 5, 0.3), (-0.24, 0.72, 0.24), (0.24, 0.72, 0.24), 0.1, 8)
    game, dist, mid = 256, 3.4, 0.1

elif WHICH == 'fieldpack':  # 0.75 high, leaning back
    g = Grid((-0.36, -0.32, -0.02), (0.36, 0.3, 0.85), 0.014 if FAST else 0.008)
    d = both(both(np.abs(g.x) - 0.24 - 0.02 * np.sin(g.z * 9), np.abs(g.y) - 0.14, 0.09), np.abs(g.z - 0.37) - 0.36, 0.1)
    d = smin(d, both(both(np.abs(g.x) - 0.15, np.abs(g.y + 0.17) - 0.07, 0.05), np.abs(g.z - 0.25) - 0.15, 0.06), 0.02)
    for s in (-1, 1):
        d = smin(d, both(both(np.abs(g.x - s * 0.27) - 0.05, np.abs(g.y) - 0.09, 0.05), np.abs(g.z - 0.26) - 0.15, 0.06), 0.02)
    shape(g, d, CANVAS, 420)
    for s in (-1, 1):
        part(BLACK, (s * 0.12, -0.15, 0.56), (0.014, 0.012, 0.13), (0.12, 0, 0), bevel=0)
    pole(OLIVE, (-0.26, 0, 0.8), (0.26, 0, 0.8), 0.075, 8)
    game, dist, mid = 256, 2.2, 0.4

elif WHICH == 'waterjug':  # 0.38 high
    BLUE = simple('jug', '#8fa0a6', '#7d9096', 0.5, 4, 0.05, 0.3)
    for A, n in ((H, 28), (L, 9)):
        o = lathe(BLUE, [(0, 0), (0.14, 0), (0.15, 0.03), (0.15, 0.13), (0.143, 0.15), (0.15, 0.17), (0.15, 0.25), (0.11, 0.31), (0.04, 0.34), (0, 0.34)] if n > 20 else [(0, 0), (0.15, 0.0), (0.152, 0.25), (0.112, 0.31), (0.04, 0.34), (0, 0.34)], n)
        o.rotation_euler = (0, -Q, 0)
        apply(o)
        A.append(o)
    pole(simple('cap', '#3f5f86', '#4b6b92', 0.6), (0, 0, 0.33), (0, 0, 0.375), 0.036, 7)
    game, size, dist, mid, ext, reach = 128, 512, 1.3, 0.2, 0.02, 0.05

elif WHICH == 'tin':  # 0.11 high
    TIN, LABEL = simple('tin', '#9a9a94', '#a8a8a2', 0.45, 9, 0.05, 0.5), simple('label', '#8a4a34', '#9a5a3e', 0.9, 5, 0.05, 0.5)
    for A, n in ((H, 24), (L, 10)):
        A.append(tube(TIN, (0, 0, 0), (0, 0, 0.11), 0.052, n))
        A.append(tube(LABEL, (0, 0, 0.012), (0, 0, 0.098), 0.053, n))
    game, size, dist, mid, ext, reach = 64, 256, 0.6, 0.05, 0.008, 0.02

elif WHICH == 'sparebattery':  # a 12 V pack, 0.18 wide
    part(BLACK, (0, 0, 0.07), (0.09, 0.05, 0.07), bevel=0.008)
    part(simple('label', '#a88b35', '#96792c', 0.8), (0, -0.051, 0.065), (0.07, 0.002, 0.035), bevel=0)
    for s, c in ((-1, '#8d2f26'), (1, '#3a3a38')):
        pole(simple('t%d' % s, c, c, 0.7), (s * 0.055, 0, 0.14), (s * 0.055, 0, 0.16), 0.014, 5)
    game, size, dist, mid, ext, reach = 64, 256, 0.8, 0.07, 0.006, 0.02

else:  # field glasses lying on the rock, eyepieces to the back
    for s in (-1, 1):
        for A, n in ((H, 24), (L, 8)):
            A.append(tube(BLACK, (s * 0.058, 0.075, 0.045), (s * 0.05, -0.02, 0.045), 0.026, n, 0.034))
            A.append(tube(OLIVE, (s * 0.05, -0.02, 0.045), (s * 0.052, -0.12, 0.045), 0.037, n, 0.043))
    part(BLACK, (0, -0.02, 0.045), (0.03, 0.035, 0.016))
    line(BLACK, [(-0.08, 0.02, 0.03), (-0.17, 0.12, 0.008), (0.02, 0.2, 0.008), (0.16, 0.1, 0.008), (0.08, 0.02, 0.03)], 0.006)
    game, size, dist, mid, ext, reach = 64, 256, 0.8, 0.05, 0.005, 0.015

finish(WHICH, dist, mid, size, True, game, ext, reach)
