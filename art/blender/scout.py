"""What the scout wears over his clothes: helmet with a night-vision mount, ear cups, plate carrier, belt, holster, knee pads, and a hood and cape of cut cloth leaves.
people.py calls wear() while it builds 'scout', and leaves() once the pictures are painted: about twenty leaves are painted, and every other leaf is a copy of one."""
from types import SimpleNamespace
from kit import *
from mathutils import noise as nz
from mathutils.bvhtree import BVHTree

LEAF = 0.17  # how long the painted leaves are, larger than worn so that they get a fair share of the picture
KINDS = 20
HEAD = (0, 0.014, 1.738)  # the middle of the helmet
DOME = (0.111, 0.136, 0.121)


def sheet(P, mat, name, th=0.0):
    """A sheet through the points P[i][j]."""
    a, b = P.shape[:2]
    f = [(i * b + j, (i + 1) * b + j, (i + 1) * b + j + 1, i * b + j + 1) for i in range(a - 1) for j in range(b - 1)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(P.reshape(-1, 3).tolist(), [], f)
    me.update()
    o = link(bpy.data.objects.new(name, me))
    me.materials.append(mat)
    smooth(o)
    if th:
        o.modifiers.new('th', 'SOLIDIFY').thickness = th
        apply(o)
    return o


def hood_points(na=150, nb=70):
    """From the crown over the helmet, down behind the cheeks, and out onto the shoulders. The front stays open."""
    P = np.zeros((na, nb, 3))
    for i, w in enumerate(np.linspace(-1, 1, na)):
        a = math.pi + w * (math.pi - 1.02)  # 0 is straight ahead
        s, c = math.sin(a), -math.cos(a)
        for j, t in enumerate(np.linspace(0, 1, nb)):
            u = min(1, t / 0.42)
            b = math.pi / 2 * (1 - u)
            k = 1.13 + 0.03 * u
            p = np.array((HEAD[0] + DOME[0] * k * s * math.cos(b), HEAD[1] + DOME[1] * k * c * math.cos(b), HEAD[2] + DOME[2] * k * math.sin(b)))
            back = -0.028
            if p[1] < back:
                p[1] = back + (p[1] - back) * 0.15
            if t > 0.42:
                v = (t - 0.42) / 0.58
                out = v * v
                far = np.array((s * 0.235, 0.015 + c * 0.175))
                p[:2] = p[:2] * (1 - out) + far * out
                p[2] += (1.455 - 0.02 * c - p[2]) * (0.75 * v + 0.25 * v * v)
                fold = 0.018 * v * nz.noise(Vector((c * 5, s * 5, v * 1.2))) + 0.008 * v * math.sin(a * 11 + 2 * v)
                p[:2] += np.array((s, c)) * fold
            P[i, j] = p
    return P


def leaf_outline(k):
    """Seven ragged rows, stem at the top: how far each edge is from the middle, and how far down."""
    r = np.random.default_rng(100 + k)
    rows = []
    for i in range(7):
        t = i / 6
        w = 0.34 * math.sin(math.pi * min(1, 0.12 + 0.86 * t)) ** 0.6
        out = (1.0, 0.42) if (i + k) % 2 else (0.45, 1.0)
        rows.append((-w * out[0] * r.uniform(0.8, 1.15), w * out[1] * r.uniform(0.8, 1.15), -t - r.uniform(-0.03, 0.05)))
    return rows


MULTI = [('#565b3c', 0.53), ('#4d3825', 0.565), ('#8d7d5b', 0.6), ('#221d17', 0.635)]


FRONTS = {}  # family.py adds to these


def cloths(q, cover=('#6d6043', '#7c6d4c', MULTI), cord=('#6a5c40', '#776849', MULTI), trim=('#41452f', '#4c5038'), tan=('#66563a', '#746345')):
    """What the gear is sewn from. Each: two colours, and the blots of a camouflage if it has one"""
    dye = lambda name, c, **k: q.cloth(name, c[:2], c[2] if len(c) > 2 else (), **k)
    return SimpleNamespace(
        cover=dye('cover', cover, soil=0.3), cord=dye('cordura', cord, worn='#a59775', soil=0.35), olive=dye('olive', trim, worn='#7b7c62', soil=0.35),
        tan=dye('tan', tan, worn='#9c8c69', soil=0.35), rubber=q.cloth('rubber', ('#1d1c1a', '#282622'), worn='#5b564c', rough=0.75, soil=0.6), black=q.BLACK, steel=q.STEEL,
    )


def helmet(q, m_):
    """With a mount for night vision and rails above the ears."""
    part, hard, folds, S = q.part, q.hard, q.folds, q.S
    cover, olive, tan, rubber, black, steel, head = m_.cover, m_.olive, m_.tan, m_.rubber, m_.black, m_.steel, ['head']
    g = Grid((-0.15, -0.18, 1.62), (0.15, 0.2, 1.9), 0.003 if q.FAST else 0.002)
    ax = np.abs(g.x)
    shell = ball(g, HEAD, DOME)
    low = 1.722 + 0.012 * np.exp(-(((g.y - 0.01) / 0.05) ** 2)) - 0.045 * step(0.05, 0.13, g.y)  # over the brow, up over the ear cups, down behind
    c = smax(both(shell, low - g.z, 0.006), -ball(g, (0, 0.012, 1.70), (0.094, 0.117, 0.108)), 0.004)
    seam = np.minimum(np.abs(ax - 0.05 - 0.12 * (1.83 - g.z)), np.abs(g.y - 0.02) + 0.02 * (g.z < 1.77))
    c = c - 0.0018 * folds(g, (0.05, 0.05, 0.04), 15) + 0.0016 * (seam < 0.0016)
    part(g, c, 'helmet', cover, 1500, head)
    part(g, np.maximum(ball(g, HEAD, tuple(r + 0.003 for r in DOME)), np.abs(g.z - low - 0.004) - 0.004), 'rim', tan, 420, head)
    for s in S:  # loop panels, and the rails above the ears
        d = np.maximum(ball(g, HEAD, tuple(r + 0.0035 for r in DOME)), box(g, (0.058 * s, -0.105, 1.79), (0.02, 0.06, 0.022), 0.004, (0, 0, 0.45 * s)))
        part(g, d, 'loop', olive, 70, head)
        for i in range(7):
            y = -0.05 + i * 0.019
            hard(cube(black, (s * 0.1155 * math.sqrt(max(0.1, 1 - (y / 0.15) ** 2)), y + 0.012, 1.757), (0.005, 0.0072, 0.0085), (0, 0, -s * y * 4), 0.002), head)
    m = (-0.42, 0, 0)  # the mount leans back with the brow
    for at, h, mat in (
        ((0, -0.117, 1.79), (0.024, 0.005, 0.03), black),
        ((0, -0.127, 1.79), (0.016, 0.01, 0.018), rubber),
        ((-0.0175, -0.133, 1.786), (0.003, 0.012, 0.016), black),
        ((0.0175, -0.133, 1.786), (0.003, 0.012, 0.016), black),
        ((0, -0.139, 1.803), (0.0115, 0.007, 0.022), black),
        ((0, -0.143, 1.823), (0.014, 0.009, 0.007), black),
        ((0, -0.146, 1.8), (0.008, 0.002, 0.012), steel),
    ):
        hard(cube(mat, at, h, m, 0.0025), head)
    for x in (-0.018, 0.018):
        for z, y in ((1.767, -0.127), (1.813, -0.112)):
            hard(tube(steel, (x, y + 0.006, z), (x, y - 0.002, z - 0.001), 0.003, 8), head)
        hard(tube(steel, (x * 0.8, -0.14, 1.787), (x * 1.3, -0.14, 1.787), 0.0045, 10), head)


def cups(q, m_, strap=True, band=False):
    """Ear cups with a microphone, on the helmet's rails with its chin strap, or on a band over the head."""
    part, hard, S, olive, black, rubber, head = q.part, q.hard, q.S, m_.olive, m_.black, m_.rubber, ['head']
    g = Grid((-0.15, -0.18, 1.62), (0.15, 0.2, 1.9), 0.003 if q.FAST else 0.002)
    for s in S:
        d = box(g, (0.096 * s, 0.006, 1.678), (0.023, 0.036, 0.044), 0.018)
        d = np.minimum(d, box(g, (0.121 * s, 0.006, 1.676), (0.004, 0.021, 0.028), 0.004))
        part(g, d, 'cup', olive, 260, head)
        if not strap:
            continue
        line = [(0.087 * s, -0.03, 1.715), (0.081 * s, -0.052, 1.66), (0.066 * s, -0.078, 1.61), (0.03 * s, -0.092, 1.577), (0, -0.094, 1.572)]
        for a, b in zip(line, line[1:]):
            hard(tube(black, a, b, 0.0055, 5), head)
    if band:
        r = band if band is not True else 0
        top = [(math.sin(t) * (0.1 + r), 0.008, 1.7 + math.cos(t) * (0.122 + r)) for t in np.linspace(-math.pi / 2, math.pi / 2, 12)]
        for a, b in zip(top, top[1:]):
            p, d = (np.array(a) + b) / 2, np.array(b) - a
            hard(cube(black, tuple(p), (np.linalg.norm(d) / 2 + 0.002, 0.011, 0.0035), (0, -math.atan2(d[2], d[0]), 0), 0.002), head)
    hard(tube(black, (-0.105, -0.02, 1.655), (-0.06, -0.108, 1.628), 0.003, 5), head)
    hard(cube(rubber, (-0.052, -0.112, 1.627), (0.012, 0.007, 0.007), bevel=0.003), head)


def carrier(q, m_, front='mags', sling=True, radio=True):
    """Plate carrier: the bags are the piece that armor shows, the pouches stay. front: what is in them"""
    part, hard, folds, trunk, VOX, S = q.part, q.hard, q.folds, q.trunk, q.VOX, q.S
    cord, olive, tan, rubber, black, steel = m_.cord, m_.olive, m_.tan, m_.rubber, m_.black, m_.steel
    body = ['spine', 'chest']
    g = Grid((-0.3, -0.27, 0.86), (0.3, 0.27, 1.56), VOX)
    ax, bare = np.abs(g.x), trunk(g)
    web = lambda k: np.where((np.abs(((g.z - 1.0) / 0.038) % 1 - 0.5) < 0.33) & (np.abs(((ax + 0.0) / 0.038) % 1 - 0.5) < 0.45), k - 0.0022, k)
    v = both(np.maximum(bare - 0.04, np.maximum(1.1 - g.z, g.z - 1.425)), ax - 0.138 + 0.055 * step(1.34, 1.43, g.z), 0.012)
    v = np.minimum(v, np.maximum(bare - 0.03, np.abs(g.z - 1.175) - 0.066))
    part(g, web(v), 'bag', cord, 1300, body, 'VEST')
    v = np.maximum(bare - 0.026, np.maximum(np.abs(ax - 0.098) - 0.03, 1.38 - g.z))  # shoulder pads
    v = np.minimum(v, np.maximum(bare - 0.022, np.abs(g.z - 1.155) - 0.02))
    part(g, v, 'pads', cord, 700, body)
    v, w = np.full((1, 1, 1), 9, F), np.full((1, 1, 1), 9, F)
    if front != 'mags':
        v, w = FRONTS[front](q, m_, g, body)
    for x in (-0.084, 0.0, 0.084) if front == 'mags' else ():
        y, r = -0.168 + 0.016 * (x / 0.084) ** 2, (0, 0, x * 2.2)
        p = box(g, (x, y, 1.165), (0.039, 0.034, 0.062), 0.01, r)
        v = np.minimum(v, p - 0.003 * folds(g, (0.05, 0.05, 0.05), 71))
        w = np.minimum(w, np.maximum(p - 0.0045, np.minimum(np.abs(g.x - x) - 0.009, np.abs(np.abs(g.z - 1.16) - 0.022) - 0.011)))
        hard(cube(rubber, (x, y - 0.006, 1.238), (0.031, 0.0125, 0.034), (0, 0, x * 2.2), 0.004), body)
        hard(cube(black, (x, y - 0.006, 1.274), (0.034, 0.0155, 0.006), (0, 0, x * 2.2), 0.003), body)
        hard(tube(olive, (x - 0.026, y - 0.031, 1.215), (x, y - 0.026, 1.283), 0.0024, 4), body)
        hard(tube(olive, (x + 0.026, y - 0.031, 1.215), (x, y - 0.026, 1.283), 0.0024, 4), body)
    part(g, v, 'pouches', cord, 700, body)
    part(g, w, 'webbing', olive, 420, body)
    v = box(g, (0.0, -0.155, 1.335), (0.077, 0.026, 0.037), 0.009, (0.1, 0, 0))
    part(g, np.minimum(v, box(g, (0, -0.177, 1.345), (0.074, 0.007, 0.024), 0.003, (0.1, 0, 0))), 'admin', olive, 260, body)
    hard(cube(black, (0.022, -0.1855, 1.346), (0.03, 0.002, 0.012), (0.1, 0, 0), 0.001), body)
    # radio with a bent aerial on the left ribs, medical pouch on the right
    v = box(g, (0.183, -0.07, 1.17), (0.024, 0.036, 0.07 if radio else 0.05), 0.01, (0, 0, 0.9))
    v = np.minimum(v, box(g, (-0.186, -0.06, 1.165), (0.03, 0.05, 0.062), 0.016, (0, 0, -0.9)) - 0.004 * folds(g, (0.06, 0.06, 0.05), 77))
    part(g, v, 'side', cord, 420, body)
    if radio:
        hard(cube(black, (0.183, -0.07, 1.262), (0.017, 0.028, 0.03), (0, 0, 0.9), 0.004), body)
        line = [(0.176, -0.082, 1.29), (0.185, -0.07, 1.36), (0.2, -0.035, 1.44), (0.212, 0.015, 1.52), (0.216, 0.05, 1.6)]
        for a, b in zip(line, line[1:]):
            hard(tube(black, a, b, 0.0042, 5), body)
        hard(tube(black, (0.086, -0.145, 1.4), (0.086, -0.166, 1.396), 0.018, 12), body)  # talk button
        hard(tube(rubber, (0.086, -0.164, 1.396), (0.086, -0.17, 1.395), 0.012, 10), body)
    if front == 'mags':
        hard(tube(rubber, (-0.115, -0.152, 1.4), (-0.055, -0.156, 1.4), 0.015, 8), body)  # tourniquet
        hard(tube(black, (-0.112, -0.17, 1.4), (-0.058, -0.174, 1.4), 0.004, 6), body)
    if not sling:
        return
    sling = np.maximum(np.maximum(bare - 0.05, 0.03 - bare), np.abs((g.x - 0.03) * 0.86 + (g.z - 1.3) * -0.5) - 0.016)
    part(g, np.maximum(np.maximum(sling, g.y), np.maximum(1.2 - g.z, g.z - 1.5)), 'sling', tan, 160, body)


def belt(q, m_, holster=True):
    """A padded belt with pouches, and a holster on the thigh."""
    part, hard, folds, VOX = q.part, q.hard, q.folds, q.VOX
    cord, tan, rubber, black, steel = m_.cord, m_.tan, m_.rubber, m_.black, m_.steel
    g = Grid((-0.3, -0.27, 0.86), (0.3, 0.27, 1.56), VOX)
    bare = q.trunk(g)
    b = np.maximum(bare - 0.024, np.abs(g.z - 1.0) - 0.027)
    b = np.minimum(b, np.maximum(bare - 0.029, np.abs(g.z - 1.0) - 0.019))
    p = box(g, (0.205, 0.015, 0.95), (0.036, 0.07, 0.078), 0.02) - 0.006 * folds(g, (0.07, 0.07, 0.06), 81)
    p = np.minimum(p, box(g, (0.207, 0.015, 1.005), (0.04, 0.074, 0.03), 0.012))
    for x, y, r in ((0.105, -0.135, 0.55), (0.155, -0.1, 0.9)):
        p = np.minimum(p, box(g, (x, y, 0.985), (0.024, 0.018, 0.055), 0.007, (0, 0, r)))
        hard(cube(black, (x, y, 1.05), (0.016, 0.01, 0.018), (0, 0, r), 0.003), ['spine'])
    part(g, np.minimum(b, p), 'belt', cord, 900, ['spine'])
    hard(cube(black, (0, -0.158, 1.0), (0.032, 0.007, 0.022), bevel=0.004), ['spine'])
    hard(cube(steel, (0, -0.1655, 1.0), (0.016, 0.003, 0.017), bevel=0.002), ['spine'])
    for y in (-0.012, 0.045):
        hard(cube(tan, (0.2475, y, 0.965), (0.002, 0.011, 0.045), bevel=0.001), ['spine'])
        hard(cube(black, (0.25, y, 0.94), (0.004, 0.014, 0.012), bevel=0.003), ['spine'])
    t = ['thigh_r']
    for at, h, r, mat in () if not holster else (
        ((-0.2, -0.01, 0.79), (0.006, 0.056, 0.07), (0, 0, 0), black),
        ((-0.219, -0.018, 0.775), (0.018, 0.031, 0.085), (-0.06, 0, 0), rubber),
        ((-0.238, -0.018, 0.775), (0.003, 0.016, 0.075), (-0.06, 0, 0), black),
        ((-0.219, -0.012, 0.862), (0.0125, 0.03, 0.016), (-0.06, 0, 0), black),
        ((-0.219, 0.022, 0.897), (0.0125, 0.021, 0.045), (0.45, 0, 0), black),
        ((-0.196, -0.005, 0.9), (0.004, 0.021, 0.08), (0, 0.06, 0), black),
    ):
        hard(cube(mat, at, h, r, 0.005, 2), t)


def knees(q, m_, holster=True):
    """Knee pads, and the strap that holds the holster to the leg."""
    part, limb_at, S, VOX, HIP, KNEE, black, rubber = q.part, q.at, q.S, q.VOX, q.HIP, q.KNEE, m_.black, m_.rubber
    g = Grid((-0.23, -0.2, 0.33), (0.23, 0.16, 0.86), VOX)
    strap, pad, cap = [np.full((1, 1, 1), 9, F) for _ in range(3)]
    for s in S:
        leg = smin(limb(g, limb_at(HIP, s), limb_at(KNEE, s), 0.09, 0.068, (1, 1.08, 1)), limb(g, limb_at(KNEE, s), (0.11 * s, 0.03, 0.2), 0.068, 0.068, (1, 1.08, 1)), 0.03)
        if s < 0 and holster:
            strap = np.minimum(strap, np.maximum(leg - 0.007, np.abs(g.z - 0.745 + 0.1 * (g.x + 0.1)) - 0.019))
        for z in (0.565, 0.428):
            strap = np.minimum(strap, np.maximum(leg - 0.008, np.abs(g.z - z) - 0.013))
        x, z = g.x - KNEE[0] * s, g.z - 0.497
        oval = lambda w, h: (np.abs(x / (w * (1 - 0.8 * np.maximum(0, -z)))) ** 3.5 + np.abs(z / h) ** 3.5) ** (1 / 3.5) - 1
        front = g.y - 0.0
        o1, o2 = oval(0.068, 0.095), oval(0.055, 0.08)
        pad = np.minimum(pad, both(np.maximum(leg - 0.014, front), o1 * 0.068, 0.006))
        groove = np.zeros((1, 1, 1), F)
        for zc, k in ((0.034, -0.45), (0.012, -0.45), (-0.026, 0.55), (-0.048, 0.55)):
            groove = np.maximum(groove, np.exp(-(((z - zc - k * np.abs(x)) / 0.0036) ** 2)) * (np.abs(x) < 0.038))
        groove = np.maximum(groove, np.exp(-((o2 + 0.17) ** 2) / 0.0012))
        cap = np.minimum(cap, both(np.maximum(leg - 0.029 + 0.006 * groove + 0.012 * step(-0.35, 0.0, o2), front), o2 * 0.055, 0.004))
    shins = ['thigh_l', 'thigh_r', 'shin_l', 'shin_r']
    part(g, strap, 'straps', black, 620, shins)
    part(g, pad, 'kneepad', q.PANTS, 420, shins)
    part(g, cap, 'kneecap', rubber, 900, shins)


def wear(q):
    """Everything on the scout. q: what people.py has made so far."""
    m_ = cloths(q)
    helmet(q, m_)
    cups(q, m_)
    carrier(q, m_)
    belt(q, m_)
    knees(q, m_)
    net = q.cloth('net', ('#3a3625', '#4a4430'), [('#2c2f1e', 0.52)], soil=0.3)
    leaf = q.cloth('leaf', ('#6a5d3f', '#7b6c4a'), [('#4d5434', 0.5), ('#4d3825', 0.55), ('#8f8060', 0.6), ('#262119', 0.64)], soil=0.15)
    # the hood, and the painted leaves
    o = sheet(hood_points(), net, 'hood', 0.003)
    net_ = thin(o, 1000)
    net_.vertex_groups.new(name='VEIL').add(range(len(net_.data.vertices)), 1.0, 'REPLACE')  # it comes off, leaves and all
    q.PARTS.append((o, net_, ['head', 'neck', 'chest']))
    for k in range(KINDS):
        rows = leaf_outline(k)
        x0, z0 = (k % 5) * 0.2, 0.3 + (k // 5) * 0.24  # laid out side by side, facing -y
        lo = sheet(np.array([[(x0 + u * LEAF, 0, z0 + r[2] * LEAF) for u in r[:2]] for r in rows]), leaf, 'leaf')
        U, Z = np.linspace(-0.5, 0.5, 15), np.linspace(0.08, -1.12, 25)
        hi = sheet(np.array([[(x0 + u * LEAF, 0.0012 * math.sin(z * 60 + u * 9 + k), z0 + z * LEAF) for u in U] for z in Z]), leaf, 'leaf')
        for o in (lo, hi):
            if o.data.polygons[0].normal.y > 0:
                o.data.flip_normals()
        lo.vertex_groups.new(name='LEAF').add(range(len(lo.data.vertices)), 1.0, 'REPLACE')
        q.PARTS.append((hi, lo, None))
    q.ASIDE['LEAF'], q.ASIDE['VEIL'] = 3.0, 6.0


def leaves(proto, q):
    """Copies the painted leaves all over the hood, the shoulders and the sleeves, lowest first."""
    rg = np.random.default_rng(7)
    me = proto.data
    co = np.array([v.co for v in me.vertices])
    uv = me.uv_layers.active.data
    kinds = [([], [], []) for _ in range(KINDS)]
    for p in me.polygons:
        c = co[list(p.vertices)].mean(0)
        k = int(round(c[0] / 0.2)) + 5 * int((c[2] - 0.3) // 0.24 + 1)
        L = kinds[k]
        for i in p.loop_indices:
            v = co[me.loops[i].vertex_index]
            L[0].append(((v[0] - round(c[0] / 0.2) * 0.2) / LEAF, (0.3 + (k // 5) * 0.24 - v[2]) / LEAF))
            L[1].append(tuple(uv[i].uv))
        L[2].append(p.loop_total)
    V, NO, UV, sizes, group = [], [], [], [], []

    def leaf(p, n, down, size, lift, bones):
        n = n / np.linalg.norm(n)
        d = down - n * n.dot(down)
        if np.linalg.norm(d) < 0.2:
            d = d + 0.6 * np.cross(n, rg.normal(size=3))
        d /= np.linalg.norm(d)
        a = rg.normal(0, 0.35)
        s = np.cross(d, n)
        d, s = d * math.cos(a) + s * math.sin(a), s * math.cos(a) - d * math.sin(a)
        L = kinds[rg.integers(KINDS)]
        u, t = np.array(L[0]).T
        u = u * rg.uniform(0.9, 1.25)
        up = rg.normal(lift, 0.16) * np.abs(t) ** 1.6 + rg.normal(0, 0.8) * u * u + rg.normal(0, 0.5) * u * t + 0.04
        V.append(p + (s * u[:, None] + d * t[:, None] + n * up[:, None]) * size)
        NO.append(np.tile(n + rg.normal(0, 0.22, 3), (len(u), 1)))
        UV.extend(L[1])
        sizes.extend(L[2])
        group.append((len(u), bones))

    H = hood_points()
    N = np.cross(np.gradient(H, axis=1), np.gradient(H, axis=0))
    area = np.linalg.norm(N, axis=2)
    N /= area[..., None] + 1e-9
    N *= np.sign((N * (H - np.array(HEAD))).sum(2))[..., None]
    P, N2, w = H.reshape(-1, 3), N.reshape(-1, 3), area.ravel()
    down = np.array((0, 0, -1.0))
    pick = rg.choice(len(P), 620, p=w / w.sum())
    for i in pick[np.argsort(P[pick][:, 2])]:
        leaf(P[i] + N2[i] * rg.uniform(0.002, 0.012), N2[i], down, rg.uniform(0.055, 0.09), 0.18, ['head', 'neck', 'chest'])
    for i in (0, 1, -2, -1):  # the ragged edge beside the face
        for j in rg.choice(70, 20):
            leaf(H[i, j], N[i, j] * 0.8 + np.array((0, -0.6, 0)), down, rg.uniform(0.045, 0.07), 0.2, ['head', 'neck', 'chest'])
    # shoulders and sleeves: they lie along the arm, so that they hang when it is lowered
    j = q.jacket.data
    n = len(j.vertices)
    co, no = np.empty(n * 3, F), np.empty(n * 3, F)
    j.vertices.foreach_get('co', co)
    j.vertices.foreach_get('normal', no)
    co, no = co.reshape(-1, 3), no.reshape(-1, 3)
    out = (np.abs(co[:, 0]) - q.SHO[0]) * 0.7071 - (co[:, 2] - q.SHO[2]) * 0.7071  # how far down the arm
    arm = (np.abs(co[:, 0]) > 0.17) & (out > -0.06) & (out < 0.4) & (co[:, 2] > 1.12)
    back = (co[:, 1] > 0.04) & (co[:, 2] > 1.2) & (np.abs(co[:, 0]) > 0.135) & ~arm  # the pack covers the middle
    top = (co[:, 2] > 1.44) & (np.abs(co[:, 0]) > 0.12)
    ok = np.nonzero(arm | back | top)[0]
    w = np.where(out[ok] > 0.28, 0.45, 1.0)
    pick = rg.choice(ok, 720, p=w / w.sum())
    for i in pick[np.argsort(co[pick][:, 2])]:
        s = 1 if co[i, 0] > 0 else -1
        along = np.array((0.75 * s, 0, -0.66)) if arm[i] else down
        m = no[i] / np.linalg.norm(no[i])
        leaf(co[i] + m * rg.uniform(0.002, 0.012), m, along, rg.uniform(0.055, 0.095), 0.14, ['chest', 'upperarm_' + 'rl'[s > 0], 'forearm_' + 'rl'[s > 0]])
    # a fringe that hangs clear of the upper arm
    for i in rg.choice(np.nonzero(arm & (no[:, 2] < -0.3) & (out < 0.3))[0], 130):
        s = 1 if co[i, 0] > 0 else -1
        side = np.array((0, 1.0 if rg.random() < 0.5 else -1.0, 0.1))
        leaf(co[i], side, np.array((0.45 * s, 0, -1.0)), rg.uniform(0.07, 0.11), 0.05, ['chest', 'upperarm_' + 'rl'[s > 0], 'forearm_' + 'rl'[s > 0]])
    V = np.concatenate(V)
    out = bpy.data.meshes.new('leaves')
    out.from_pydata(V.tolist(), [], [list(range(a, a + k)) for a, k in zip(np.cumsum([0] + sizes[:-1]).tolist(), sizes)])
    out.update()
    layer = out.uv_layers.new(name=me.uv_layers.active.name)
    layer.data.foreach_set('uv', np.array(UV, F).ravel())
    out.attributes.new('facing', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.concatenate(NO).astype(F).ravel())
    o = link(bpy.data.objects.new('leaves', out))
    out.materials.append(me.materials[0])
    smooth(o)
    at, sets = 0, {}
    for k, bones in group:
        sets.setdefault(tuple(bones), []).extend(range(at, at + k))
        at += k
    for bones, L in sets.items():
        q.bind(o, bones, np.array(L))
    only(o)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=1e-6)
    bpy.ops.object.mode_set(mode='OBJECT')
    # lit as part of the cape under them, not each by itself, or half of them would turn black
    face = np.empty(len(out.vertices) * 3, F)
    out.attributes['facing'].data.foreach_get('vector', face)
    face = face.reshape(-1, 3)
    out.normals_split_custom_set_from_vertices((face / np.linalg.norm(face, axis=1)[:, None]).tolist())
    out.attributes.remove(out.attributes['facing'])
    print('LEAVES', len(group), 'triangles', tris(o))
    return o
