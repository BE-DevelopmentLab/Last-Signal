"""What the vehicles share: paint, glass, wheels and the last steps. +x is the front.
The word after the folder is the state it is in: kept, worn, junk (years of rust, a flat tyre) or hit (shot up and burnt)."""
import sys

from kit import *
from mathutils import Matrix

FAST = 'fast' in sys.argv
OUT = out_dir()
fresh()
STATE = next((w for w in ('kept', 'worn', 'junk', 'hit') if w in sys.argv), 'worn')
JUNK, HIT, KEPT = STATE == 'junk', STATE == 'hit', STATE == 'kept'
RUST = {'kept': -0.2, 'worn': -0.075, 'junk': 0.0, 'hit': -0.17}[STATE]
GRIME = {'kept': 0.3, 'worn': 0.75, 'junk': 1.0, 'hit': 1.0}[STATE]


# ---- Paint and surfaces ----
def burn(m, col, holes=True):
    """Soot, bare burnt metal and bullet holes, only on what has been hit."""
    if not HIT:
        return col
    n = m.add(m.mul(m.noise(0.75, 5, 0.6, warp=0.5, seed=11), 0.8), m.mul(m.noise(6, 5, 0.65, seed=12), 0.25))
    col = m.mix(m.mul(m.ramp(n, 0.35, 0.46), 0.95), col, '#191715')
    col = m.mix(m.mul(m.ramp(n, 0.56, 0.64), 0.6), col, '#6f665c')  # ash where it burnt hottest
    if holes:
        d, some = m.cells(5.5, seed=13), m.ramp(m.noise(1.1, 2, seed=14), 0.47, 0.52)
        col = m.mix(m.mul(m.ramp(d, 0.16, 0.12), some, 0.8), col, '#8d8a82')
        col = m.mix(m.mul(m.ramp(d, 0.1, 0.085), some), col, '#0c0b0a')
    return col


def paint(a='#75867f', b='#8a9890', sun='#a3a89b', shade='#5e6f6a', rusty=0.0, low=0.0, name='paint'):
    """rusty: more or less rust. low: how much higher than on the pickup the dirty lower edge is."""
    m = Mat(name)
    z, up = m.add(m.axis(), -low), m.axis('Normal', 2)
    big, mid, fine = m.noise(1.7, 6, 0.62, warp=0.4), m.noise(7, 6, 0.65, seed=2), m.noise(60, 4, 0.7, seed=3)
    runs = m.noise(9, 4, 0.6, stretch=(1, 1, 0.09), seed=5)
    # rust starts low down, on edges and on the flat tops where water sits
    amount = m.add(
        rusty + RUST,
        m.mul(big, 0.75),
        m.mul(mid, 0.42),
        m.mul(fine, 0.12),
        m.ramp(z, 0.75, 0.45, 0, 0.17),
        m.mul(m.ramp(m.pos['Pointiness'], 0.51, 0.6), 0.13),
        m.mul(m.ramp(up, 0.6, 0.95), 0.075),
        m.mul(m.ramp(runs, 0.55, 0.75), 0.08),
        m.mul(m.ramp(m.ao(0.05), 0.7, 0.3), 0.1),
    )
    rust, halo = m.ramp(amount, 0.735, 0.78), m.ramp(amount, 0.67, 0.75)
    col = m.mix(m.ramp(m.noise(2.5, 4, seed=7), 0.35, 0.65), a, b)
    col = m.mix(m.mul(m.ramp(up, 0.5, 1), 0.45), col, sun)
    col = m.mix(m.mul(m.ramp(mid, 0.4, 0.7), 0.25), col, shade)
    col = m.mix(m.mul(halo, 0.6), col, '#9a7a58')
    r = m.mix(m.ramp(mid, 0.35, 0.65), '#3c241a', '#6b3d27')
    r = m.mix(m.mul(m.ramp(fine, 0.5, 0.7), 0.55), r, '#875334')
    r = m.mix(m.ramp(amount, 0.84, 0.98), r, '#2b1b15')
    col = m.mix(rust, col, r)
    col = m.mix(m.mul(m.ramp(z, 0.85, 0.42), m.ramp(mid, 0.3, 0.6), 0.75 * GRIME), col, '#6b5a46')
    col = m.mix(m.mul(m.ramp(m.ao(0.06), 0.65, 0.2), 0.7), col, '#241c17')
    col = burn(m, col)
    return m.done(col, m.ramp(rust, 0, 1, 0.42 if KEPT else 0.55, 0.93), 0.0, m.mul(rust, m.add(0.4, m.mul(fine, 0.8))), 0.35, 0.004)


def plain(name, a, b, rough, metal=0.0, scale=14, dirt=0.35, bump=0.15):
    m = Mat(name)
    n = m.noise(scale, 6, 0.65)
    c = m.mix(m.ramp(n, 0.35, 0.65), a, b)
    c = m.mix(m.mul(m.ramp(m.noise(4, 5, seed=4), 0.45, 0.7), dirt * GRIME), c, '#6b5a48')
    c = burn(m, c, False)
    return m.done(c, rough, metal, n, bump, 0.003)


def glass(low=0.0):
    m = Mat('glass')
    n = m.noise(5, 6, 0.65)
    c = m.mix(m.ramp(n, 0.3, 0.75), '#1a2124', '#3a4646')
    c = m.mix(m.mul(m.ramp(m.add(n, m.ramp(m.axis(), 1.5 + low, 1.15 + low, 0, 0.25)), 0.55, 0.8), 0.75 * GRIME), c, '#8a8069')
    crack = m.ramp(m.cells(5, feature='DISTANCE_TO_EDGE'), 0.012, 0.0)
    if not KEPT:
        some = m.ramp(m.noise(1.3, 2, seed=9), *((0.6, 0.64) if STATE == 'worn' else (0.5, 0.56)))
        c = m.mix(m.mul(crack, some, 0.8), c, '#c9cdc4')
    return m.done(c, m.ramp(n, 0.4, 0.7, 0.12, 0.6))


RUBBER = plain('rubber', '#1f1f1f', '#2c2b29', 0.92, 0, 20, 0.6)
CHROME = plain('chrome', '#8b8a84', '#7d7a72' if KEPT else '#6d6257', 0.45, 0.35, 9, 0.5)
DARK = plain('dark', '#1c1a18', '#2a2521', 0.95, 0, 12, 0.35)
STEEL = plain('steel', '#6a4a35' if JUNK or HIT else '#6f6a62', '#8f8a80', 0.75, 0.2, 10, 0.4)
LAMP = plain('lamp', '#c4c2b2', '#a19c88', 0.25, 0, 8, 0.4)
AMBER = plain('amber', '#a35c22', '#7d3f18', 0.35, 0, 8, 0.3)
RED = plain('red', '#7a201a', '#5a1a16', 0.35, 0, 8, 0.3)
SEAT = plain('seat', '#5b4a3a', '#473a2f', 0.95)
WOOD = plain('wood', '#8a7354', '#6a563f', 0.95)

# ---- Every part goes in twice: H is what the pictures are painted from, L is the light one ----
H, L = [], []


def add(o):
    H.append(o)
    L.append(copy(o))
    return o


def pane(pts, mat):
    P = [Vector(p) for p in pts]
    n, c = len(P), (P[1] - P[0]).cross(P[2] - P[0]).normalized() * 0.006
    me = bpy.data.meshes.new('pane')
    me.from_pydata([p + c for p in P] + [p - c for p in P], [], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))])
    me.update()
    me.materials.append(mat)
    add(link(bpy.data.objects.new('pane', me)))


# ---- Wheels: steel rim, with a knobbly tyre or a road tyre ----
def wheel(flat=False, size=1.0, wide=1.0, knobbly=True):
    """size: against the pickup's, which is 0.385 m from hub to ground."""
    R, T = 0.385, 0.125
    prof = [(0.215, -T * 0.8), (0.25, -T), (0.33, -T * 1.06), (R - 0.022, -T * 0.93), (R, -T * 0.72)]
    prof += [(r, -x) for r, x in prof[::-1]]
    knobs = []
    for i in range(30 if knobbly else 0):
        for k, (x, w) in enumerate([(-0.082, 0.026), (-0.022, 0.022), (0.034, 0.022), (0.088, 0.026)]):
            b = 2 * math.pi * (i + (k % 2) / 2) / 30
            knobs.append(cube(RUBBER, (x, -math.sin(b) * (R + 0.003), math.cos(b) * (R + 0.003)), (w, 0.028, 0.012), (b, 0, 0), 0.004))
    rim = lathe(STEEL, [(0.0, 0.05), (0.06, 0.055), (0.075, 0.03), (0.13, 0.02), (0.165, 0.06), (0.2, 0.065), (0.215, 0.1), (0.228, 0.105)], 18)
    nuts = [tube(CHROME, (0.02, math.cos(a) * 0.1, math.sin(a) * 0.1), (0.045, math.cos(a) * 0.1, math.sin(a) * 0.1), 0.014, 6) for a in np.arange(5) * 1.2566]
    inside = lathe(DARK, [(0.0, -0.06), (0.22, -0.06)], 12)
    hi = join([*knobs, copy(rim), *nuts, copy(inside), lathe(RUBBER, prof, 48)], 'wheelhi')
    lo = join([rim, inside, lathe(RUBBER, prof, 22)], 'wheello')
    if flat:
        for o in (hi, lo):
            for v in o.data.vertices:
                if v.co.z < -0.29:
                    d = -0.29 - v.co.z
                    v.co.z = -0.29 - d * 0.12
                    v.co.x *= 1 + d * 2.4
            o.data.update()
    for o in (hi, lo):
        o.data.transform(Matrix.Diagonal((size * wide, size, size, 1)))
    return hi, lo


Q = math.pi / 2


def put(loc, rot, kind):
    for src, A in zip(kind, (H, L)):
        c = copy(src)
        c.location, c.rotation_euler = loc, rot
        A.append(c)


def finish(name, high, low, dist, z=0.8):
    name += '' if STATE == 'worn' else STATE
    print('TRIS light', tris(low), 'dense', tris(high))

    def shots():
        for tag, az, el in (('a', 32, 24), ('b', 215, 40)):
            stage((0, 0, z), dist, az, el, path=f'{OUT}/{name}_{tag}.png')

    if FAST:
        low.hide_render = True
        shots()
        sys.exit()
    soft(low, 40)
    unwrap(low)
    bake(high, low, 2048)
    high.hide_render = True
    shots()
    high.hide_set(True)
    bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{name}.blend', compress=True)
    glb(f'{OUT}/{name}.glb', [low], 2048)
    glb(f'{OUT}/{name}_game.glb', [low], 1024, 80, 'WEBP')
