"""The woods in late October: maple, oak, beech, tulip poplar, a nearly bare tree, hemlock, and two bushes.
Every leaf spray is modelled leaf by leaf and photographed from above; the trees then carry those pictures on flat cards.
blender -b --factory-startup -P art/blender/trees.py -- <folder> [fast]
Sizes are in metres for a tree 26 m tall. The game draws woods smaller than life and scales these to suit."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

FAST = 'fast' in sys.argv
OUT = out_dir()
os.makedirs(OUT, exist_ok=True)
fresh()
sc = bpy.context.scene
RND = np.random.default_rng(11)
S = 2048
# Where each picture sits on the shared sheet, in points from the bottom left: left, bottom, width, height
CELL = {
    'maple': (640, 1488, 704, 560), 'oak': (1344, 1488, 704, 560),
    'beech': (640, 928, 704, 560), 'poplar': (1344, 928, 704, 560),
    'hemA': (640, 368, 352, 560), 'hemB': (992, 368, 352, 560), 'rhodo': (1344, 368, 704, 560),
    'cMaple': (640, 0, 352, 368), 'cOak': (992, 0, 352, 368), 'cGold': (1344, 0, 352, 368), 'twigs': (1696, 0, 352, 368),
}
BARKS = ['maple', 'oak', 'beech', 'hemlock', 'poplar']  # each a strip 128 wide and the whole sheet high
hexs = lambda *L: [np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]) for h in L]


# ---- Leaves ----
# Half of a leaf's edge from stalk (0, 0) to tip (0, 1): distance out, distance along
EDGE = {
    'maple': [(0.02, 0.02), (0.2, 0.0), (0.3, 0.1), (0.45, 0.1), (0.4, 0.24), (0.6, 0.42), (0.44, 0.46), (0.52, 0.62), (0.3, 0.56), (0.17, 0.56), (0.24, 0.76), (0.1, 0.78)],
    'oak': [(0.03, 0.08), (0.12, 0.2), (0.09, 0.27), (0.24, 0.36), (0.22, 0.43), (0.11, 0.45), (0.13, 0.52), (0.31, 0.62), (0.27, 0.7), (0.13, 0.7), (0.19, 0.84), (0.11, 0.95)],
    'beech': [(0.08, 0.06), (0.2, 0.22), (0.27, 0.42), (0.25, 0.6), (0.16, 0.8), (0.05, 0.95)],
    'poplar': [(0.1, 0.02), (0.34, 0.06), (0.47, 0.3), (0.33, 0.44), (0.34, 0.62), (0.42, 0.86), (0.2, 0.86), (0.02, 0.78)],
    'rhodo': [(0.04, 0.05), (0.11, 0.25), (0.14, 0.5), (0.12, 0.75), (0.05, 0.94)],
    'needle': [(0.07, 0.1), (0.07, 0.85)],
}
COL = {
    'maple': hexs('#96603c', '#a5733f', '#87492f', '#a08549', '#74452f'),
    'oak': hexs('#7c5c42', '#8c6a4a', '#694b37', '#7b6c48', '#93714d'),
    'beech': hexs('#a08457', '#ab8f60', '#8d714a', '#857a4c', '#987a50'),
    'poplar': hexs('#a5925a', '#978850', '#87854f', '#b09c62', '#7c7448'),
    'rhodo': hexs('#4a5a3c', '#3f4f35', '#566644', '#4c5a3d', '#6a7048'),
    'needle': hexs('#47523a', '#525d42', '#3c4831', '#5e6748'),
}
WOOD = hexs('#6a5a4a')[0]


class Leaves:
    def __init__(s):
        s.v, s.f, s.c = [], [], []

    def leaf(s, kind, at, ang, size, cols, lift=0.0, roll=0.0, curl=0.25):
        """One leaf lying near the picture's plane (x across, y up, z towards the camera)."""
        half = EDGE[kind]
        L = [(0, 0)] + half + [(0, 1 if kind != 'poplar' else 0.72)]
        i, t = RND.integers(len(cols)), RND.random()
        c = (cols[i] * t + cols[(i + 1) % len(cols)] * (1 - t)) * RND.uniform(0.55, 1.3)
        ca, sa, k = math.cos(ang), math.sin(ang), RND.uniform(-curl, curl)
        fold = RND.uniform(0.1, 0.45)
        edge = c * RND.uniform(0.72, 1.0) * np.array([1.0, 0.94, 0.86])

        def put(x, y, z, col):
            z = z + k * y * y
            x, z = x * math.cos(roll) - z * math.sin(roll), x * math.sin(roll) + z * math.cos(roll)
            y, z = y * math.cos(lift), z + y * math.sin(lift)
            s.v.append((at[0] + (x * ca - y * sa) * size, at[1] + (x * sa + y * ca) * size, at[2] + z * size))
            s.c.append(col)
            return len(s.v) - 1

        rib = [put(0, y, 0, c * 1.12) for _, y in L]
        for m in (1, -1):
            e = [rib[0]] + [put(m * x, y, abs(x) * fold, edge) for x, y in half] + [rib[-1]]
            for j in range(len(L) - 1):
                q = [rib[j], rib[j + 1], e[j + 1], e[j]]
                q = [a for n, a in enumerate(q) if a not in q[:n]]
                if len(q) > 2:
                    s.f.append(q if m < 0 else q[::-1])

    def twig(s, a, b, r0, r1, col):
        a, b = np.array(a, float), np.array(b, float)
        d = b - a
        x = np.cross(d, (0, 0, 1.0))
        x /= np.linalg.norm(x) or 1
        z = np.cross(x, d)
        z /= np.linalg.norm(z) or 1
        k = len(s.v)
        for o, r in ((a, r0), (b, r1)):
            for i in range(5):
                q = i * 6.2832 / 5
                s.v.append(tuple(o + (x * math.cos(q) + z * math.sin(q)) * r))
                s.c.append(col * (0.85 + 0.2 * math.sin(q)))
        for i in range(5):
            s.f.append([k + i, k + (i + 1) % 5, k + 5 + (i + 1) % 5, k + 5 + i])

    def mesh(s, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata(s.v, [], s.f)
        a = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
        c = np.ones((len(s.v), 4), F)
        c[:, :3] = np.clip(np.array(s.c), 0, 1) ** 2.2
        a.data.foreach_set('color', c.ravel())
        me.materials.append(LEAF)
        return link(bpy.data.objects.new(name, me))

    def fit(s, w, h):
        """Squeezes a branch end into its picture, with no leaf cut off at the edge. The cut end stays at the bottom."""
        v = np.array(s.v)
        k = (w * 0.485 / np.abs(v[:, 0]).max(), h * 0.98 / v[:, 1].max())
        s.v = [tuple(p) for p in v * (k[0], k[1], min(k))]
        return s


LEAF = bpy.data.materials.new('leaf')
LEAF.use_nodes = True
nt = LEAF.node_tree
nt.nodes.clear()
at, df, tr, mx, ou = [nt.nodes.new('ShaderNode' + k) for k in ('VertexColor', 'BsdfDiffuse', 'BsdfTranslucent', 'MixShader', 'OutputMaterial')]
at.layer_name = 'col'
mx.inputs[0].default_value = 0.3
for q in (df, tr):
    nt.links.new(at.outputs[0], q.inputs[0])
nt.links.new(df.outputs[0], mx.inputs[1])
nt.links.new(tr.outputs[0], mx.inputs[2])
nt.links.new(mx.outputs[0], ou.inputs[0])


def fresh_leaves(seed):
    global RND
    RND = np.random.default_rng(seed)
    return Leaves()


def spray(kind, w, h, size, per, seed):
    """A branch end, its cut end at the bottom middle, spread to fill a picture w wide and h high (about 1 high)."""
    G, cols, half = fresh_leaves(seed), COL[kind], w / 2

    def run(a, ang, L, r, lvl, bend):
        p, k = np.array(a, float), 5
        for i in range(k):
            ang += bend / k + RND.normal(0, 0.07)
            q = p + np.array([-math.sin(ang), math.cos(ang), RND.normal(0, 0.12)]) * L / k
            if abs(q[0]) > half or q[1] > h or q[1] < 0.06 * h:
                break
            G.twig(p, q, r * (1 - i / k * 0.6), r * (1 - (i + 1) / k * 0.6), WOOD)
            t = (i + 1) / k
            if lvl < 2:
                for sd in (1, -1):
                    if RND.random() < (0.95, 0.4)[lvl]:
                        run(q, ang + sd * RND.uniform(0.6, 1.05), L * (0.62 - 0.22 * t if lvl == 0 else 0.5) * RND.uniform(0.8, 1.15), r * 0.55, lvl + 1, -sd * 0.35)
            if lvl:
                for _ in range(RND.random() < per):
                    b = ang + RND.choice([1, -1]) * RND.uniform(0.35, 1.5)
                    G.leaf(kind, p + (q - p) * RND.random() + (0, 0, RND.uniform(-0.03, 0.06)), b, size * RND.uniform(0.7, 1.15), cols, RND.uniform(-0.6, 0.5), RND.uniform(-0.7, 0.7))
            p = q
        if lvl:
            for b in (-0.6, 0.1, 0.7)[: 2 if lvl == 2 else 3]:
                G.leaf(kind, p, ang + b + RND.normal(0, 0.2), size * RND.uniform(0.8, 1.15), cols, RND.uniform(-0.4, 0.3), RND.uniform(-0.5, 0.5))

    run((0, 0, 0), RND.normal(0, 0.06), h * 0.95, 0.011, 0, 0)
    return G.fit(w, h).mesh(kind)


def twigs(w, h):
    G = fresh_leaves(5)

    def run(a, ang, L, r, lvl):
        p = np.array(a, float)
        for i in range(5):
            ang += RND.normal(0, 0.1)
            q = p + np.array([-math.sin(ang), math.cos(ang), 0]) * L / 5
            if abs(q[0]) > w * 0.47 or q[1] > h * 0.98 or q[1] < 0:
                break
            G.twig(p, q, r * (1 - i * 0.14), r * (1 - (i + 1) * 0.14), WOOD * 1.15)
            if lvl < 3:
                for sd in (1, -1):
                    if RND.random() < (0.95, 0.7, 0.45)[lvl]:
                        run(q, ang + sd * RND.uniform(0.4, 0.9), L * 0.55, r * 0.62, lvl + 1)
            if lvl > 1 and RND.random() < 0.05:
                G.leaf('oak', q, ang + RND.uniform(1.5, 4.5), 0.075, COL['oak'], 0, RND.uniform(-0.6, 0.6))
            p = q

    run((0, 0, 0), 0, h * 1.02, 0.017, 0)
    return G.mesh('twigs')


def frond(w, h, seed):
    """A flat hemlock branch: side twigs from a long stem, both edged with short needles."""
    G = fresh_leaves(seed)

    def run(a, ang, L, r, lvl):
        n = max(4, int(L / 0.042))
        p = np.array(a, float)
        for i in range(n):
            ang += RND.normal(0, 0.03)
            q = p + np.array([-math.sin(ang), math.cos(ang), 0]) * L / n
            if abs(q[0]) > w * 0.485 or q[1] > h * 0.985:
                break
            t = i / n
            G.twig(p, q, r * (1 - t * 0.7), r * (1 - t * 0.7), WOOD * 0.9)
            for sd in (1, -1):
                if lvl < 2 and i % 2 == (sd > 0) and i > 0:
                    reach = (w * 0.56 * min(1, 0.45 + t * 3.2) * (1 - t) ** 0.95 + 0.02) if lvl == 0 else L * 0.34 * (1 - t)
                    if reach > 0.03:
                        run(q, ang + sd * RND.uniform(0.75, 1.0), reach * RND.uniform(0.75, 1.1), r * 0.5, lvl + 1)
                for _ in range(3):
                    G.leaf('needle', p + (q - p) * RND.random(), ang + sd * RND.uniform(0.5, 1.1), 0.036 * RND.uniform(0.8, 1.2), COL['needle'], RND.uniform(-0.3, 0.3), 0, 0.1)
            p = q

    run((0, 0, 0), 0, h * 0.97, 0.007, 0)
    return G.mesh('frond')


def rhodo(w, h):
    """Whorls of long leathery leaves, hanging a little."""
    G, spots = fresh_leaves(3), []
    for _ in range(900):
        x, y = RND.uniform(-w * 0.41, w * 0.41), RND.uniform(h * 0.17, h * 0.84)
        if (x / (w * 0.44)) ** 2 + ((y - h * 0.5) / (h * 0.42)) ** 2 < 1 and all((x - a) ** 2 + (y - b) ** 2 > 0.013 for a, b, _ in spots):
            spots.append((x, y, RND.uniform(0, 0.25)))
    for x, y, z in spots:
        G.twig((0, 0, 0), (x * 0.5, y * 0.45, z * 0.3), 0.012, 0.008, WOOD)
        G.twig((x * 0.5, y * 0.45, z * 0.3), (x, y, z), 0.008, 0.005, WOOD)
        n, a0 = RND.integers(7, 11), RND.uniform(0, 6)
        for i in range(n):
            G.leaf('rhodo', (x, y, z + 0.02 * i / n), a0 + i * 6.2832 / n + RND.normal(0, 0.12), RND.uniform(0.13, 0.19), COL['rhodo'], RND.uniform(-0.75, 0.1), RND.uniform(-0.3, 0.3), 0.15)
    return G.mesh('rhodo')


def clump(kind, w, h, seed):
    """A whole thick bough seen from far off."""
    G = fresh_leaves(seed)
    puffs = [(RND.uniform(-0.27, 0.27) * w, RND.uniform(0.24, 0.76) * h, RND.uniform(0.1, 0.21) * w) for _ in range(12)]
    for i in range(420):
        x, y, r = puffs[RND.integers(len(puffs))]
        d = RND.normal(0, 1, 3)
        d *= r * RND.uniform(0.5, 1.05) / np.linalg.norm(d)
        q = np.array([x, y, r * 0.6]) + d
        if abs(q[0]) < w * 0.46 and h * 0.04 < q[1] < h * 0.96:
            G.leaf(kind, q, RND.uniform(0, 6.28), RND.uniform(0.1, 0.17), COL[kind], RND.uniform(-0.6, 0.6), RND.uniform(-0.7, 0.7))
    return G.mesh('clump')


cam = link(bpy.data.objects.new('cam', bpy.data.cameras.new('cam')))
cam.data.type, sc.camera = 'ORTHO', cam
sun = link(bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')))
sun.data.energy, sun.data.angle, sun.rotation_euler = 1.5, 0.5, (-0.5, 0.35, 0)
sc.world = sc.world or bpy.data.worlds.new('w')
sc.world.use_nodes = True
SKY = next((n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND'), None)
if not SKY:
    SKY = sc.world.node_tree.nodes.new('ShaderNodeBackground')
    sc.world.node_tree.links.new(SKY.outputs[0], sc.world.node_tree.nodes.new('ShaderNodeOutputWorld').inputs[0])
SKY.inputs[0].default_value, SKY.inputs[1].default_value = (1, 1, 1, 1), 0.75
gpu()


def photo(o, w, h, px, py):
    """What the thing looks like from straight above, with nothing behind it: colour and cover, both py high."""
    cam.location, cam.data.ortho_scale = (0, h / 2, 5), max(w, h)
    r = sc.render
    r.engine, r.film_transparent, r.filepath = 'CYCLES', True, f'{OUT}/_photo.png'
    r.resolution_x, r.resolution_y, r.resolution_percentage = px * 2, py * 2, 100
    r.image_settings.file_format, r.image_settings.color_mode = 'PNG', 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    sc.cycles.samples, sc.cycles.use_denoising = (24 if FAST else 96), False
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(r.filepath)
    a = np.empty(len(im.pixels), F)
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    bpy.data.objects.remove(o)
    a = a.reshape(py, 2, px, 2, 4)
    al = a[..., 3:]
    rgb = (a[..., :3] * al).sum((1, 3)) / np.maximum(al.sum((1, 3)), 1e-4)
    return rgb, al.mean((1, 3))[..., 0]


def bleed(rgb, al):
    """Carries leaf colour out past the edges, so that no dark rim shows when the picture shrinks."""
    w = (al > 0.35).astype(F)[..., None]
    out, known, k = rgb * w, w.copy(), 1
    while k < 400 and known.min() == 0:
        s, n = np.zeros_like(out), np.zeros_like(known)
        for dy, dx in ((k, 0), (-k, 0), (0, k), (0, -k)):
            s += np.roll(out * known, (dy, dx), (0, 1))
            n += np.roll(known, (dy, dx), (0, 1))
        new = (known == 0) & (n > 0)
        out = np.where(new, s / np.maximum(n, 1e-4), out)
        known = np.where(new, 1, known)
        k = k + 1 if k < 6 else int(k * 1.5)
    return np.where(known > 0, out, (rgb * w).sum((0, 1)) / max(w.sum(), 1))


# ---- Bark ----
def cloud(w, h, fx, fy, seed, p=1.6):
    """Noise that joins up at every edge. fx, fy: how many bumps across and along."""
    f = np.fft.fft2(np.random.default_rng(seed).normal(size=(h, w)))
    y, x = np.fft.fftfreq(h) * h / fy, np.fft.fftfreq(w) * w / fx
    q = np.sqrt(x[None] ** 2 + y[:, None] ** 2)
    a = np.fft.ifft2(f * np.where(q > 0, 1 / (0.6 + q ** p) * np.minimum(q, 1), 0)).real
    return (a - a.mean()) / a.std()


def bark(kind):
    w, h = 128, S
    lerp = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[..., None]
    fine, big = cloud(w, h, 14, 90, 3), cloud(w, h, 1.5, 7, 4)
    if kind == 'beech':  # smooth pale grey with a few dark rings and pale lichen
        rings = cloud(w, h, 1.2, 60, 6, 2.5)
        hgt = fine * 0.1 - np.clip(rings - 1.3, 0, 1) * 0.6
        c = lerp(*hexs('#6e6c65', '#85827a'), 0.5 + big * 0.3)
        c = lerp(c, hexs('#4b4a45')[0], np.clip(rings - 1.2, 0, 1) * 0.8)
        c = lerp(c, hexs('#989b8e')[0], np.clip(cloud(w, h, 4, 34, 8) - 1, 0, 1) * 0.7)
    else:
        nx, ny, deep, lo, hi, gap = {
            'maple': (6, 14, 0.9, '#7d766b', '#968f82', '#4b453d'),
            'oak': (8, 26, 1.2, '#6e665b', '#8b8376', '#37322c'),
            'poplar': (9, 20, 1.0, '#837c70', '#9c9586', '#4e483f'),
            'hemlock': (7, 34, 1.1, '#6a5446', '#846a57', '#382c25'),
        }[kind]
        a, b = cloud(w, h, nx, ny, 11, 2.4), cloud(w, h, nx, ny, 12, 2.4)
        crack = np.exp(-np.minimum(np.abs(a), np.abs(b)) * 5.5)
        hgt = -crack * deep + fine * 0.18
        c = lerp(*hexs(lo, hi), 0.5 + big * 0.25 + fine * 0.2)
        c = lerp(c, hexs(gap)[0], crack ** 1.5)
        if kind in ('oak', 'maple'):
            c = lerp(c, hexs('#6c7250')[0], np.clip(cloud(w, h, 2, 9, 15) - 0.9, 0, 1) * 0.55)  # moss
    gx = np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)
    gy = np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)
    return np.clip(c * np.clip(1 + gx * 0.28 + gy * 0.18, 0.5, 1.4)[..., None], 0, 1)


col, cover = np.zeros((S, S, 3), F), np.zeros((S, S), F)
for i, k in enumerate(BARKS):
    col[:, i * 128:(i + 1) * 128], cover[:, i * 128:(i + 1) * 128] = bark(k), 1
WIDE, FAR = 704 / 560, 352 / 368
for name, make in {
    'maple': lambda: spray('maple', WIDE, 1, 0.25, 0.3, 21),
    'oak': lambda: spray('oak', WIDE, 1, 0.29, 0.35, 22),
    'beech': lambda: spray('beech', WIDE, 1, 0.21, 0.5, 23),
    'poplar': lambda: spray('poplar', WIDE, 1, 0.23, 0.35, 24),
    'hemA': lambda: frond(WIDE / 2, 1, 31), 'hemB': lambda: frond(WIDE / 2, 1, 32),
    'rhodo': lambda: rhodo(WIDE, 1),
    'cMaple': lambda: clump('maple', FAR, 1, 41), 'cOak': lambda: clump('oak', FAR, 1, 42), 'cGold': lambda: clump('beech', FAR, 1, 43),
    'twigs': lambda: twigs(FAR, 1),
}.items():
    x, y, w, h = CELL[name]
    rgb, al = photo(make(), w / h, 1, w, h)
    al[:2], al[-2:], al[:, :2], al[:, -2:] = 0, 0, 0, 0
    col[y:y + h, x:x + w], cover[y:y + h, x:x + w] = bleed(rgb, al), al
    print('PICTURE', name, 'covers', round(float((al > 0.42).mean()), 2), flush=True)


def image(name, a):
    im = bpy.data.images.new(name, a.shape[1], a.shape[0], alpha=a.shape[2] == 4)
    if a.shape[2] == 3:
        a = np.dstack([a, np.ones(a.shape[:2], F)])
    im.pixels.foreach_set(a.astype(F).ravel())
    im.filepath_raw, im.file_format = f'{OUT}/{name}.png', 'PNG'
    im.save()
    return im


SHEET = image('trees_sheet', np.dstack([col, cover]))
PAIR = image('trees_pair', np.hstack([col, np.repeat(cover[..., None], 3, 2)]))  # the game's: colour on the left, cover on the right


# ---- Trees ----
unit = lambda v: v / (np.linalg.norm(v) or 1)


class Tree:
    """Triangles with their own corner facings and places on the sheet. Bark first, then cards of two triangles each."""

    def __init__(s, name, bark):
        s.name, s.v, s.n, s.u, s.f, s.cards = name, [], [], [], [], []
        s.u0, s.u1 = (BARKS.index(bark) * 128 + 4) / S, 120 / S

    def limb(s, P, R, seg):
        P = [np.array(p, float) for p in P]
        x, k = None, len(s.v)
        run = P[0][2]
        for j, p in enumerate(P):
            d = unit(P[min(j + 1, len(P) - 1)] - P[max(j - 1, 0)])
            if x is None:
                x = np.cross(d, (0, 0, 1.0) if abs(d[2]) < 0.9 else (0, 1.0, 0))
            x = unit(x - d * (x @ d))
            y = np.cross(d, x)
            if j:
                run += np.linalg.norm(p - P[j - 1])
            for i in range(seg + 1):
                q = i / seg * 6.2832
                n = x * math.cos(q) + y * math.sin(q)
                s.v.append(p + n * R[j])
                s.n.append(n)
                s.u.append((s.u0 + s.u1 * (1 - abs(1 - 2 * i / seg)), min(1, max(0, 0.05 + run / 42))))
        for j in range(len(P) - 1):
            for i in range(seg):
                a = k + j * (seg + 1) + i
                b = a + seg + 1
                s.f += [(a, a + 1, b), (a + 1, b + 1, b)]

    def card(s, at, right, up, w, h, nrm, cell, base=0.0):
        s.cards.append((np.array(at, float), np.array(right, float), np.array(up, float), w, h, np.array(nrm, float), cell, base))

    def done(s):
        me = bpy.data.meshes.new(s.name)
        v, n, u, f = s.v, s.n, s.u, s.f
        bark = len(f)
        for at, r, up, w, h, nr, cell, base in s.cards:
            x, y, cw, ch = CELL[cell]
            k = len(v)
            for a, b in ((-0.5, 0), (0.5, 0), (0.5, 1), (-0.5, 1)):
                v.append(at + r * a * w + up * (b - base) * h)
                n.append(unit(nr))
                u.append(((x + 2 + (a + 0.5) * (cw - 4)) / S, (y + 2 + b * (ch - 4)) / S))
            f += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
        me.from_pydata([tuple(p) for p in v], [], f)
        uv = me.uv_layers.new(name='UVMap')
        li = np.empty(len(me.loops), np.int32)
        me.loops.foreach_get('vertex_index', li)
        uv.data.foreach_set('uv', np.array(u, F)[li].ravel())
        me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
        me.normals_split_custom_set_from_vertices([tuple(q) for q in n])
        me.materials.append(SKIN)
        print('TRIS', s.name, len(f), 'bark', bark, 'top', round(max(p[2] for p in v), 1), 'reach', round(max(math.hypot(p[0], p[1]) for p in v), 1), flush=True)
        return link(bpy.data.objects.new(s.name, me))


SKIN = bpy.data.materials.new('trees')
SKIN.use_nodes = True
tex = SKIN.node_tree.nodes.new('ShaderNodeTexImage')
bs = next(n for n in SKIN.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
bs.inputs['Roughness'].default_value = 0.95
SKIN.node_tree.links.new(tex.outputs[0], bs.inputs['Base Color'])

HIGH = 26
# low, top: where the first boughs leave the trunk and how far it runs, as shares of the height. bend: how crooked. n: boughs.
# long: how long, lowest and highest. rise: how steeply they leave. up: how much they turn upward. cards: near, middle, far.
KINDS = {
    'maple': dict(low=0.27, top=0.86, bend=0.5, n=17, long=(8.6, 3.0), rise=(0.45, 1.1), up=0.5, side=3, cell='maple', far='cMaple', size=2.9, cards=(270, 100, 19)),
    'oak': dict(low=0.24, top=0.76, bend=0.9, n=13, long=(10.5, 4.6), rise=(0.22, 0.95), up=0.32, side=4, cell='oak', far='cOak', size=3.1, cards=(270, 100, 19)),
    'beech': dict(low=0.17, top=0.9, bend=0.45, n=24, long=(8.4, 2.4), rise=(0.12, 0.75), up=0.14, side=3, cell='beech', far='cGold', size=2.9, cards=(280, 104, 19), flat=2),
    'poplar': dict(low=0.4, top=0.97, bend=0.25, n=20, long=(6.2, 1.8), rise=(0.55, 1.0), up=0.45, side=3, cell='poplar', far='cGold', size=2.7, cards=(190, 74, 15)),
    'bare': dict(low=0.3, top=0.88, bend=0.6, n=18, long=(8.4, 3.0), rise=(0.5, 1.1), up=0.5, side=4, cell='twigs', far='twigs', size=4.2, cards=(150, 70, 22)),
}


def spread(P, n, rnd):
    """n of the points, as far from each other as can be."""
    P = np.array(P)
    if len(P) <= n:
        return list(range(len(P)))
    got = [int(rnd.integers(len(P)))]
    d = np.linalg.norm(P - P[got[0]], axis=1)
    while len(got) < n:
        i = int(d.argmax())
        got.append(i)
        d = np.minimum(d, np.linalg.norm(P - P[i], axis=1))
    return got


def hardwood(kind, seed):
    K, rnd = KINDS[kind], np.random.default_rng(seed)
    trunk, rad, p, lean = [np.array([0, 0, -1.2]), np.array([0, 0, 1.2])], [2.1, 1.35], np.array([0, 0, 1.2]), np.zeros(2)
    top, k = K['top'] * HIGH, 8
    for i in range(k):
        lean = lean * 0.6 + rnd.normal(0, K['bend'], 2)
        p = p + np.array([lean[0], lean[1], (top - 1.2) / k])
        trunk.append(p)
        rad.append(1.3 * (1 - (i + 1) / k) ** 0.8 + 0.1)
    T = np.array(trunk)
    boughs, shoots, ends, a = [], [], [], rnd.uniform(0, 6)
    for i in range(K['n']):
        t = (i + rnd.uniform(0, 0.7)) / K['n']
        z = HIGH * (K['low'] + (K['top'] - K['low']) * t)
        a += 2.4 + rnd.normal(0, 0.35)
        L = (K['long'][0] * (1 - t) + K['long'][1] * t) * rnd.uniform(0.75, 1.15) * (0.8 if t < 0.15 else 1)
        el = K['rise'][0] * (1 - t) + K['rise'][1] * t + rnd.normal(0, 0.1)
        d = np.array([math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)])
        q, r0 = np.array([np.interp(z, T[:, 2], T[:, 0]), np.interp(z, T[:, 2], T[:, 1]), z]), float(np.interp(z, T[:, 2], rad)) * 0.55
        pts, rs = [q], [r0]
        for j in range(4):
            d = unit(d + np.array([rnd.normal(0, 0.16), rnd.normal(0, 0.16), K['up'] / 4 + rnd.normal(0, 0.05)]))
            q = q + d * L / 4
            pts.append(q)
            rs.append(r0 * (1 - (j + 1) / 4) ** 0.9 + 0.05)
            if j:
                ends.append((q, d))
            for s in range(1 if j in (0, 3) else K['side']):
                w = unit(d * 0.8 + unit(np.cross(d, (0, 0, 1))) * (1 if (s + j) % 2 else -1) * rnd.uniform(0.5, 1.1) + np.array([0, 0, rnd.uniform(-0.1, 0.55)]))
                l2 = L * rnd.uniform(0.22, 0.42)
                e1 = q + w * l2 * 0.5
                e2 = e1 + unit(w + np.array([rnd.normal(0, 0.2), rnd.normal(0, 0.2), 0.2])) * l2 * 0.5
                shoots.append(((q, e2), (rs[-1] * 0.6 + 0.02, 0.03)))
                ends += [(e1, w), (e2, unit(e2 - e1))]
        boughs.append((pts, rs))
    for _ in range(5):
        ends.append((trunk[-1] + rnd.normal(0, 0.8, 3), unit(np.array([rnd.normal(0, 0.5), rnd.normal(0, 0.5), 1]))))
    P = [e[0] for e in ends]
    c = np.mean(P, 0)
    out = []
    for lod in range(3):
        G, r2 = Tree(f'{kind}{lod}', 'poplar' if kind == 'bare' else kind), np.random.default_rng(seed + 7)
        pick = (range(len(trunk)), [0, 1, 2, 4, 6, 8, 9], [0, 1, 5, 9])[lod]
        G.limb([trunk[i] for i in pick], [rad[i] for i in pick], (10, 6, 4)[lod])
        if lod < 2 or kind == 'bare':
            for pts, rs in boughs[:: 2 if lod == 2 else 1]:
                q = (range(5), (0, 2, 4), (0, 4))[lod]
                G.limb([pts[i] for i in q], [rs[i] for i in q], (5, 3, 3)[lod])
        if lod == 0:
            for pts, rs in shoots:
                if kind == 'bare' or r2.random() < 0.45:
                    G.limb(pts, rs, 3)
        want = K['cards'][lod]
        got = spread(P, want, r2)
        got += [int(i) for i in r2.integers(len(P), size=max(0, want - len(got)))]
        for i in got:
            q, d = ends[i]
            o = q - c
            nr = unit(o * np.array([1, 1, 0.75])) + np.array([0, 0, 0.55])
            if lod == 2 and kind != 'bare':  # whole boughs, facing any way
                yaw, tilt = r2.uniform(0, 6.28), r2.choice([-1, 1]) * r2.uniform(0.3, 1.2)
                right, up = np.array([math.cos(yaw), math.sin(yaw), 0]), np.array([-math.sin(yaw) * math.sin(tilt), math.cos(yaw) * math.sin(tilt), math.cos(tilt)])
                s = K['size'] * r2.uniform(1.9, 2.6) * (0.85 if kind == 'poplar' else 1)
                G.card(c + o * 0.8, right, up, s, s, nr, K['far'], 0.5)
                continue
            up = unit(d + r2.normal(0, 0.45, 3) + np.array([0, 0, 0.2 if kind == 'bare' else -0.15]))
            right = unit(np.cross(up, np.array([0, 0, 1.0 + K.get('flat', 0)]) + r2.normal(0, 0.85, 3)))
            s = K['size'] * r2.uniform(0.8, 1.25) * (1, 1.6, 1.9)[lod]
            G.card(q - up * s * 0.22, right, up, s * (1 if kind == 'bare' else WIDE), s, nr, K['cell'])
        out.append(G.done())
    return out


def hemlock(seed):
    out = []
    for lod in range(3):
        rnd, G = np.random.default_rng(seed), Tree(f'hemlock{lod}', 'hemlock')
        up_ = [(0, 0, 1 + (HIGH - 1.5) * t) for t in ((0.12, 0.45, 0.75, 1), (0.4, 1), (1,))[lod]]
        G.limb([(0, 0, -1), (0, 0, 1)] + up_, [1.5, 1.05] + [1.05 * (1 - p[2] / HIGH) + 0.04 for p in up_], (9, 6, 3)[lod])
        z, a0 = 3.6, 0
        while z < HIGH - 0.6:
            u = z / HIGH
            L = 8.4 * (1 - u) ** 0.85 + 0.9
            n = max(3, round((9 - 4 * u, 7 - 3 * u, 4)[lod]))
            a0 += 0.9
            for i in range(n):
                a = a0 + i * 6.2832 / n + rnd.normal(0, 0.14)
                l = L * rnd.uniform(0.78, 1.18)
                away, dn = np.array([math.cos(a), math.sin(a), 0]), -0.12 - (1 - u) * 0.2 + rnd.uniform(-0.06, 0.08)
                up, right = unit(away + np.array([0, 0, dn])), unit(np.array([-math.sin(a), math.cos(a), rnd.normal(0, 0.16)]))
                w = l * (0.6, 0.85, 1.6)[lod]
                nr = away * 0.55 + np.array([0, 0, 0.85])
                one, two = ('hemA', 'hemB') if rnd.random() < 0.5 else ('hemB', 'hemA')
                if lod == 0 and l > 3.5:  # the outer half hangs
                    G.card((0, 0, z), right, up, w, l * 0.72, nr, one)
                    G.card(up * l * 0.42 + np.array([0, 0, z]), right, unit(up + np.array([0, 0, -0.38])), w * 0.8, l * 0.62, nr, two)
                else:
                    G.card((0, 0, z), right, up, w, l, nr, one)
            z += (1.25, 1.75, 4.2)[lod] * (1 - 0.35 * u)
        G.card((0, 0, HIGH - 2.6), (1, 0, 0), (0, 0, 1), 1.6, 2.8, (0, 0, 1), 'hemA')
        G.card((0, 0, HIGH - 2.6), (0, 1, 0), (0, 0, 1), 1.6, 2.8, (0, 0, 1), 'hemB')
        out.append(G.done())
    return out


def bush(name, cell, n, size, seed):
    rnd, G = np.random.default_rng(seed), Tree(name, 'maple')
    for i in range(5):
        a = i * 1.26 + rnd.normal(0, 0.2)
        G.limb([(0.2 * math.cos(a), 0.2 * math.sin(a), -0.3), (1.3 * math.cos(a), 1.3 * math.sin(a), 1.9)], [0.13, 0.05], 3)
    for i in range(n):
        a, q = i * 2.4, math.sqrt((i + 0.5) / n) * 2.1
        o = np.array([math.cos(a) * q, math.sin(a) * q, 0.5 + rnd.random() * 2.7 * (1 - q / 4)])
        up = unit(np.array([o[0] * 0.32, o[1] * 0.32, 0.9]) + rnd.normal(0, 0.3, 3))
        right = unit(np.cross(up, rnd.normal(0, 1, 3)))
        s = size * rnd.uniform(0.8, 1.2)
        G.card(o, right, up, s * WIDE, s, o + np.array([0, 0, 0.8]), cell, 0.42)
    return G.done()


ALL = []
for kind, seed in (('maple', 4), ('oak', 9), ('beech', 14), ('poplar', 6), ('bare', 12)):
    ALL += hardwood(kind, seed)
ALL += hemlock(3) + [bush('rhodo', 'rhodo', 24, 2.3, 5), bush('brush', 'beech', 22, 2.2, 8)]

# a look at them side by side
tex.image = SHEET
clear = SKIN.node_tree.links.new(tex.outputs[1], bs.inputs['Alpha'])
for i, o in enumerate(ALL):
    o.location = ((i // 3) * 21, (i % 3) * 21, 0) if i < 18 else (122, (i - 18) * 9, 0)
floor = link(bpy.data.objects.new('floor', bpy.data.meshes.new('floor')))
floor.data.from_pydata([(-200, -200, 0), (400, -200, 0), (400, 400, 0), (-200, 400, 0)], [], [(0, 1, 2, 3)])
cam.data.type, cam.data.lens, cam.data.clip_end = 'PERSP', 50, 1000
sc.cycles.samples, sc.cycles.use_denoising, sc.render.film_transparent = 48, True, False
SKY.inputs[1].default_value = 0.5
sun.data.energy, sun.rotation_euler = 3.5, (0.75, 0.1, 0.6)
sc.render.resolution_x, sc.render.resolution_y = 1800, 800
for n, (loc, look) in enumerate((((60, -150, 60), (60, 10, 12)), ((30, -66, 30), (30, 0, 14)))):
    cam.location = loc
    cam.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{OUT}/trees_{n}.png'
    bpy.ops.render.render(write_still=True)
bpy.data.objects.remove(floor)
for o in ALL:
    o.location = (0, 0, 0)
glb(f'{OUT}/trees.glb', ALL, S * 2, 90, 'AUTO')
SKIN.node_tree.links.remove(clear)
tex.image = PAIR
glb(f'{OUT}/trees_game.glb', ALL, S * 2, 80, 'WEBP')
os.remove(f'{OUT}/_photo.png')
bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/trees.blend', compress=True)
