"""The living room where the story begins, rendered with light paths in Cycles, as pictures for game/waterfall.js.
Run: blender -b --factory-startup -P art/blender/waterfall.py -- <folder> <what> [draft]
what: room (the lamps and the window), tv (only what the television throws into the room). Writes <what>.png and corners.json,
the four corners of the television's screen in the picture, 0 to 1 from the top left."""
import json
import os
import random
import sys

import bpy
import bmesh

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from bpy_extras.object_utils import world_to_camera_view

OUT = out_dir()
ARGS = sys.argv[sys.argv.index('--') + 2 :]
WHAT, DRAFT = ARGS[0], 'draft' in ARGS
fresh()
random.seed(7)
RND = np.random.default_rng(7)
SC = bpy.context.scene


# ---- Materials ----
def wood(name, a, b, along=(1, 9, 9), scale=3.0, rough=(0.32, 0.5), seed=0, planks=None):
    m = Mat(name)
    grain = m.noise(scale * 5, 9, 0.62, along, 0.6, seed)
    fine = m.noise(scale * 34, 4, 0.7, along, 0.2, seed + 1)
    c = m.mix(m.ramp(grain, 0.3, 0.7), a, b)
    c = m.mix(m.mul(m.ramp(fine, 0.52, 0.72), 0.45), c, a)
    bump = m.add(m.mul(grain, 0.4), m.mul(fine, 0.6))
    if planks:
        # boards laid along x, each with its own shade
        n = m.node('ShaderNodeTexBrick', offset=0.37, offset_frequency=2)
        m.put(m.place((1, 1, 1), 0), n.inputs['Vector'])
        for k, v in (('Scale', 1.0), ('Mortar Size', 0.0016), ('Mortar Smooth', 0.2), ('Brick Width', planks[0]), ('Row Height', planks[1])):
            n.inputs[k].default_value = v
        n.inputs['Color1'].default_value, n.inputs['Color2'].default_value = (0, 0, 0, 1), (1, 1, 1, 1)
        n.inputs['Mortar'].default_value = (0.5, 0.5, 0.5, 1)
        c = m.mix(m.mul(n.outputs['Color'], 0.5), c, a)
        c = m.mix(n.outputs['Fac'], c, '#120b06')
        bump = m.add(bump, m.mul(n.outputs['Fac'], -3.0))
    return m.done(c, m.ramp(grain, 0.2, 0.8, *rough), 0, bump, 0.12, 0.002)


def cloth(name, a, b, weave=900, rough=0.95, strength=0.5, sheen=0.3):
    m = Mat(name)
    c = m.mix(m.ramp(m.noise(9, 5), 0.3, 0.7), a, b)
    w1, w2 = m.noise(weave, 1, stretch=(1, 0.18, 0.18)), m.noise(weave, 1, stretch=(0.18, 1, 1), seed=2)
    c = m.mix(m.mul(m.ramp(w1, 0.35, 0.65), 0.35), c, b)
    m.p.inputs['Sheen Weight'].default_value = sheen
    return m.done(c, rough, 0, m.add(w1, w2), strength, 0.0012)


def plain(name, col, rough=0.5, metal=0.0, bump=0.0, scale=300, smudge=0.0):
    m = Mat(name)
    r = m.ramp(m.noise(7, 6, 0.65), 0.35, 0.7, rough, min(1, rough + smudge)) if smudge else rough
    return m.done(col, r, metal, m.noise(scale, 3) if bump else None, bump, 0.001)


def glow(name, col, power):
    m = Mat(name)
    m.p.inputs['Base Color'].default_value = (0, 0, 0, 1)
    m.p.inputs['Emission Color'].default_value = rgb(col)
    m.p.inputs['Emission Strength'].default_value = power
    return m.m


def wall_paint(name, col):
    m = Mat(name)
    c = m.mix(m.mul(m.ramp(m.noise(1.6, 6), 0.4, 0.75), 0.12), col, '#8b8578')
    return m.done(c, 0.72, 0, m.add(m.noise(70, 3), m.mul(m.noise(220, 2), 0.4)), 0.16, 0.003)


def glass(name, rough=0.0, tint='#ffffff'):
    m = Mat(name)
    m.p.inputs['Transmission Weight'].default_value = 1.0
    m.p.inputs['IOR'].default_value = 1.45
    return m.done(tint, rough)


def outline(mat, pts, y0, y1, bevel=0.0):
    """A flat shape in x and z, given depth along y."""
    n = len(pts)
    v = [(x, y0, z) for x, z in pts] + [(x, y1, z) for x, z in pts]
    f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    me = bpy.data.meshes.new('o')
    me.from_pydata(v, [], f)
    o = link(bpy.data.objects.new('o', me))
    b = bmesh.new()
    b.from_mesh(me)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(me)
    me.materials.append(mat)
    if bevel:
        m = o.modifiers.new('b', 'BEVEL')
        m.width, m.segments = bevel, 3
    soft(o)
    return o


def spin(mat, pts, at, n=64):
    """Turned on a lathe, standing up: (radius, height) points."""
    o = lathe(mat, [(max(r, 1e-4), z) for r, z in pts], n)
    o.rotation_euler = (0, -math.pi / 2, 0)
    o.location = at
    return o


# ---- The room. The television's wall is y = 0, we sit at y = -4 and look along +y ----
WALL = wall_paint('wall', '#a49d8d')
WHITE = plain('trim', '#d8d4c8', 0.38, bump=0.05, scale=60, smudge=0.15)
OAK = wood('floor', '#6b4526', '#9a6b3f', (0.6, 9, 9), 2.2, (0.22, 0.42), planks=(1.5, 0.125))
WALNUT = wood('walnut', '#33200f', '#5f3d22', (0.7, 10, 10), 2.6, (0.3, 0.48), 3)
BLACK = plain('black', '#0b0b0c', 0.32, bump=0.05, smudge=0.2)
STEEL = plain('steel', '#b8b8b6', 0.28, 1.0, smudge=0.15)

X0, X1, H = -3.1, 2.75, 2.5
cube(OAK, (0, -2.6, -0.02), (3.6, 3.2, 0.02), bevel=0)
cube(plain('ceiling', '#cfcabf', 0.9, bump=0.3, scale=90), (0, -2.6, H + 0.02), (3.6, 3.2, 0.02), bevel=0)
cube(WALL, (0, -5.8, H / 2), (3.6, 0.05, H / 2), bevel=0)
cube(WALL, (X0 - 0.05, -2.6, H / 2), (0.05, 3.2, H / 2), bevel=0)
# the back wall: a window on the left, a doorway to the hall on the right
WX, WZ, WW, WH = -2.05, 1.42, 0.56, 0.62
DX, DW, DH = 2.05, 0.43, 2.04
for a, b, c, d in (
    (X0, WX - WW, 0, H),
    (WX - WW, WX + WW, 0, WZ - WH),
    (WX - WW, WX + WW, WZ + WH, H),
    (WX + WW, DX - DW, 0, H),
    (DX - DW, DX + DW, DH, H),
    (DX + DW, X1 + 0.1, 0, H),
):
    cube(WALL, ((a + b) / 2, 0.06, (c + d) / 2), ((b - a) / 2, 0.06, (d - c) / 2), bevel=0)
cube(WALL, (X1 + 0.05, -2.6, H / 2), (0.05, 3.2, H / 2), bevel=0)


def skirting(x0, x1):
    cube(WHITE, ((x0 + x1) / 2, -0.008, 0.055), ((x1 - x0) / 2, 0.008, 0.055), bevel=0.004, seg=2)
    cube(WHITE, ((x0 + x1) / 2, -0.012, 0.012), ((x1 - x0) / 2, 0.012, 0.012), bevel=0.006, seg=2)


skirting(X0, DX - DW - 0.07)
skirting(DX + DW + 0.07, X1)
# the frame of the doorway
for s in (-1, 1):
    cube(WHITE, (DX + s * (DW + 0.035), -0.009, DH / 2), (0.035, 0.011, DH / 2), bevel=0.005, seg=2)
cube(WHITE, (DX, -0.009, DH + 0.035), (DW + 0.07, 0.011, 0.035), bevel=0.005, seg=2)
# the hall behind it: a warm lamp out of sight
cube(wall_paint('hall', '#a89e8a'), (DX, 1.55, H / 2), (1.3, 0.05, H / 2), bevel=0)
cube(WALL, (DX + 1.0, 0.9, H / 2), (0.05, 0.8, H / 2), bevel=0)
cube(WALL, (DX - 0.95, 0.9, H / 2), (0.05, 0.8, H / 2), bevel=0)
cube(OAK, (DX, 1.2, -0.02), (1.3, 0.6, 0.02), bevel=0)
cube(WHITE, (DX, 1.49, 0.06), (1.3, 0.01, 0.06), bevel=0.004)

# the window
cube(WHITE, (WX, -0.02, WZ - WH - 0.02), (WW + 0.09, 0.05, 0.018), bevel=0.006, seg=2)
for s in (-1, 1):
    cube(WHITE, (WX + s * (WW + 0.035), -0.009, WZ), (0.035, 0.011, WH + 0.07), bevel=0.005, seg=2)
cube(WHITE, (WX, -0.009, WZ + WH + 0.035), (WW + 0.07, 0.011, 0.035), bevel=0.005, seg=2)
for z, h in ((WZ + WH / 2, WH / 2), (WZ - WH / 2, WH / 2)):
    y = 0.05 if z > WZ else 0.03
    for s in (-1, 1):
        cube(WHITE, (WX + s * (WW - 0.022), y, z), (0.022, 0.016, h), bevel=0.004)
        cube(WHITE, (WX, y, z + s * (h - 0.02)), (WW, 0.016, 0.02), bevel=0.004)
    cube(WHITE, (WX, y, z), (0.008, 0.01, h), bevel=0.003)
cube(glass('pane'), (WX, 0.055, WZ), (WW, 0.002, WH), bevel=0)


def curtain(x0, x1, seed):
    n, m = 260, 70
    r = random.Random(seed)
    ph = [r.uniform(0, 6) for _ in range(4)]
    v = []
    for j in range(m + 1):
        z = 0.03 + (2.18 - 0.03) * j / m
        for i in range(n + 1):
            u = i / n
            fold = math.sin(u * 44 + ph[0] + 0.5 * math.sin(z * 1.7 + ph[1])) * 0.032 + math.sin(u * 19 + ph[2]) * 0.016
            fold *= 0.72 + 0.28 * (1 - j / m)
            v.append((x0 + (x1 - x0) * u + 0.012 * math.sin(z * 2.2 + ph[3] + u * 9), -0.11 + fold, z))
    f = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)]
    me = bpy.data.meshes.new('curtain')
    me.from_pydata(v, [], f)
    o = link(bpy.data.objects.new('curtain', me))
    me.materials.append(LINEN)
    smooth(o)


LINEN = cloth('linen', '#6d6a5e', '#8b8779', 700, sheen=0.2)
curtain(-2.92, -2.45, 1)
curtain(-1.66, -1.24, 2)
tube(BLACK, (-3.0, -0.11, 2.2), (-1.16, -0.11, 2.2), 0.011, 24)
for x in (-3.02, -1.14):
    prim('uv_sphere', BLACK, (x, -0.11, 2.2), radius=0.022, segments=24, ring_count=16)

# outside: dusk, snow on the ground, the house across the street with its windows lit
SNOW = plain('snow', '#aeb9c9', 0.9)
cube(SNOW, (-4, 22, -0.6), (40, 21, 0.05), bevel=0)
SIDING = plain('siding', '#59616b', 0.8)
cube(SIDING, (-10.5, 26, 1.4), (5, 3, 1.9), bevel=0)
outline(plain('roof', '#8b95a6', 0.9), [(-16, 3.2), (-5, 3.2), (-10.5, 5.6)], 22.6, 29.4)
for x in (-13.4, -11.2, -7.6):
    cube(glow('lit' + str(x), '#ffb765', 5), (x, 22.96, 1.6), (0.5, 0.03, 0.65), bevel=0)
    cube(SIDING, (x, 22.9, 1.6), (0.03, 0.03, 0.65), bevel=0)
BARK = plain('bark', '#17140f', 0.95)


def tree(x, y, z, a, length, r, deep):
    b = (x + math.sin(a[0]) * length, y + math.sin(a[1]) * length, z + math.cos(a[0]) * math.cos(a[1]) * length)
    tube(BARK, (x, y, z), b, r, 7, r * 0.66)
    if deep:
        for _ in range(3):
            tree(*b, (a[0] + random.uniform(-0.62, 0.62), a[1] + random.uniform(-0.5, 0.5)), length * random.uniform(0.62, 0.85), r * 0.62, deep - 1)


tree(-6.2, 11, -0.6, (0.04, 0), 1.9, 0.13, 4)
tree(-13.5, 17, -0.6, (-0.06, 0), 2.3, 0.15, 3)

# ---- The television on its stand ----
TV = (0.0, -0.17, 1.12, 0.83, 0.467)  # middle, half width, half height
cx, cy, cz, tw, th = TV
cube(BLACK, (cx, cy + 0.022, cz), (tw + 0.007, 0.018, th + 0.007), bevel=0.004, seg=3)
cube(BLACK, (cx, cy + 0.05, cz - 0.08), (0.5, 0.03, 0.26), bevel=0.02, seg=3)
cube(BLACK, (cx, cy + 0.03, 0.6), (0.05, 0.02, 0.08), bevel=0.006)
cube(BLACK, (cx, cy, 0.532), (0.26, 0.11, 0.007), bevel=0.005, seg=3)
SCREEN = Mat('screen')
SCREEN.p.inputs['Coat Weight'].default_value = 0.4
screen = cube(SCREEN.done('#050506', 0.22), (cx, cy + 0.0035, cz), (tw, 0.0004, th), bevel=0)

# the stand: walnut, two doors, an open shelf
SW, SD, ST = 1.12, 0.22, 0.525
cube(WALNUT, (0, -0.26, ST - 0.014), (SW, SD, 0.014), bevel=0.004, seg=3)
cube(WALNUT, (0, -0.26, 0.13), (SW - 0.01, SD - 0.01, 0.012), bevel=0.003)
for x in (-SW + 0.012, -0.42, 0.42, SW - 0.012):
    cube(WALNUT, (x, -0.26, 0.32), (0.012, SD - 0.01, 0.19), bevel=0.003)
cube(plain('back', '#1a120b', 0.9), (0, -0.055, 0.32), (SW - 0.02, 0.006, 0.19), bevel=0)
for s in (-1, 1):
    cube(WALNUT, (s * 0.768, -0.484, 0.322), (0.333, 0.009, 0.176), bevel=0.003, seg=2)
    tube(STEEL, (s * 0.5, -0.51, 0.27), (s * 0.5, -0.51, 0.37), 0.0045, 16)
    for y in (-0.1, -0.42):
        tube(BLACK, (s * (SW - 0.12), y, 0.12), (s * (SW - 0.07), y, 0), 0.016, 20, 0.01)
cube(WALNUT, (0, -0.26, 0.33), (0.41, SD - 0.02, 0.008), bevel=0.002)
# on the shelf: a cable box with a small light, books lying down, a basket
cube(BLACK, (-0.13, -0.3, 0.365), (0.17, 0.11, 0.024), bevel=0.004, seg=3)
cube(glow('led', '#5fb8ff', 9), (0.0, -0.4105, 0.362), (0.004, 0.0008, 0.0016), bevel=0)
z = 0.142
for i, (c, h, w) in enumerate((('#5b2c22', 0.017, 0.15), ('#27405a', 0.022, 0.14), ('#c2b598', 0.012, 0.125), ('#38462f', 0.019, 0.13))):
    cube(plain('book%d' % i, c, 0.55, bump=0.2, scale=500), (-0.17, -0.31, z + h), (w, 0.1, h), (0, 0, random.uniform(-0.12, 0.12)), 0.002)
    z += 2 * h
WICKER = Mat('wicker')
WICKER = WICKER.done(
    WICKER.mix(WICKER.noise(60, 3), '#6d4c2a', '#a37c4a'), 0.75, 0, WICKER.noise(90, 1, stretch=(1, 1, 5)), 0.9, 0.012
)
cube(WICKER, (0.2, -0.3, 0.215), (0.17, 0.13, 0.072), bevel=0.025, seg=4)
# on the stand
cube(BLACK, (0.0, -0.4, 0.552), (0.42, 0.036, 0.026), bevel=0.012, seg=4)
GLAZE = plain('glaze', '#33474a', 0.16, bump=0.1, scale=20)
spin(GLAZE, [(0, 0), (0.05, 0), (0.075, 0.05), (0.082, 0.11), (0.06, 0.18), (0.03, 0.215), (0.034, 0.24), (0.028, 0.24), (0.024, 0.2), (0, 0.19)], (-0.98, -0.27, ST))
STALK = plain('stalk', '#7d6438', 0.9)
for i in range(26):
    a, k = random.uniform(0, 6.28), random.uniform(0.02, 0.17)
    p = (-0.98, -0.27, ST + 0.2)
    q = (p[0] + math.cos(a) * k, p[1] + math.sin(a) * k * 0.6, p[2] + random.uniform(0.22, 0.42))
    tube(STALK, p, q, 0.0011, 6, 0.0007)
    e = (q[0] + math.cos(a) * k * 0.18, q[1], q[2] + 0.07)
    tube(plain('ear%d' % (i % 5), ('#a88a52', '#957542', '#b99b64', '#8a6d40', '#c4a873')[i % 5], 0.95), q, e, 0.0052, 7, 0.0012)
# a family picture turned a little: a ridge at evening
FRAME = plain('frame', '#151210', 0.4)


def ridge_picture(name, seed, sky, far, near):
    m = Mat(name)
    uv = m.node('ShaderNodeTexCoord').outputs['Generated']
    sp = m.node('ShaderNodeSeparateXYZ')
    m.put(uv, sp.inputs[0])
    x, zz = sp.outputs[0], sp.outputs[2]
    c = m.mix(m.ramp(zz, 0.35, 1.0), sky[0], sky[1])
    for i in range(4):
        n = m.node('ShaderNodeTexNoise', noise_dimensions='1D')
        m.put(m.add(m.mul(x, 2.2 + i * 1.3), seed * 3.1 + i * 9.7), n.inputs['W'])
        n.inputs['Detail'].default_value = 5
        line = m.add(m.mul(n.outputs[0], 0.3), 0.42 - i * 0.12)
        k = i / 3
        col = [far[j] * (1 - k) + near[j] * k for j in range(3)]
        c = m.mix(m.ramp(m.math('SUBTRACT', line, zz), -0.004, 0.004), c, (*col, 1))
    m.p.inputs['Coat Weight'].default_value = 1.0
    m.p.inputs['Coat Roughness'].default_value = 0.03
    return m.done(c, 0.6)


def picture(at, w, h, seed, sky, far, near, mat=0.05, rot=(0, 0, 0), t=0.014):
    parts = [
        cube(FRAME, (0, 0, h + t / 2), (w + t, 0.011, t / 2 + 0.002), bevel=0.002),
        cube(FRAME, (0, 0, -h - t / 2), (w + t, 0.011, t / 2 + 0.002), bevel=0.002),
        cube(FRAME, (-w - t / 2, 0, 0), (t / 2 + 0.002, 0.011, h + t), bevel=0.002),
        cube(FRAME, (w + t / 2, 0, 0), (t / 2 + 0.002, 0.011, h + t), bevel=0.002),
        cube(plain('mount', '#d9d4c6', 0.8), (0, 0.004, 0), (w, 0.002, h), bevel=0),
        cube(ridge_picture('ridge%d' % seed, seed, sky, far, near), (0, 0.001, 0), (w - mat, 0.0015, h - mat), bevel=0),
    ]
    e = bpy.data.objects.new('hang', None)
    link(e)
    for p in parts:
        p.parent = e
    e.location, e.rotation_euler = at, rot


picture((0.985, -0.24, ST + 0.115), 0.075, 0.1, 5, ('#e4b183', '#6d86a5'), (0.25, 0.27, 0.35), (0.03, 0.05, 0.03), 0.008, (-0.16, 0, -0.35), 0.01)
picture((1.24, -0.013, 1.62), 0.17, 0.23, 2, ('#dcc3a4', '#8ea3b5'), (0.3, 0.36, 0.42), (0.02, 0.05, 0.03))
picture((1.24, -0.013, 1.02), 0.17, 0.23, 9, ('#e9d9bd', '#b9c3c4'), (0.42, 0.45, 0.42), (0.05, 0.07, 0.04))

# a plant between the window and the television
POT = plain('pot', '#8e8a80', 0.8, bump=0.5, scale=80)
spin(POT, [(0, 0.0), (0.11, 0.0), (0.15, 0.27), (0.155, 0.3), (0.14, 0.3), (0.132, 0.26), (0, 0.25)], (-1.42, -0.33, 0))
LEAF = Mat('leaf')
LEAF.p.inputs['Subsurface Weight'].default_value = 0.12
LEAF.p.inputs['Subsurface Radius'].default_value = (0.01, 0.02, 0.004)
LEAF = LEAF.done(LEAF.mix(LEAF.noise(7, 4), '#1c3318', '#3a5a28'), LEAF.ramp(LEAF.noise(20), 0.3, 0.7, 0.28, 0.45), 0, LEAF.noise(130, 3, stretch=(1, 1, 0.2)), 0.25, 0.002)


def blade(at, a, lean, length, width):
    n, v, f = 22, [], []
    for i in range(n + 1):
        t = i / n
        r = lean * length * (t ** 1.7) + 0.02
        zz = length * t * (1 - 0.28 * lean * t * t)
        w = width * math.sin(math.pi * (0.1 + 0.9 * t) ** 0.72) + 0.0006
        px, py = at[0] + math.cos(a) * r, at[1] + math.sin(a) * r
        for s in (-1, 0, 1):
            v.append((px - math.sin(a) * w * s, py + math.cos(a) * w * s, at[2] + zz + abs(s) * w * 0.35))
    for i in range(n):
        for s in (0, 1):
            j = i * 3 + s
            f.append((j, j + 1, j + 4, j + 3))
    me = bpy.data.meshes.new('leaf')
    me.from_pydata(v, [], f)
    o = link(bpy.data.objects.new('leaf', me))
    me.materials.append(LEAF)
    m = o.modifiers.new('s', 'SUBSURF')
    m.levels = m.render_levels = 1
    smooth(o)


for i in range(24):
    blade((-1.42 + random.uniform(-0.05, 0.05), -0.33 + random.uniform(-0.05, 0.05), 0.26), i * 2.4 + random.uniform(-0.3, 0.3), random.uniform(0.12, 0.62), random.uniform(0.45, 0.85), random.uniform(0.018, 0.032))

# ---- A floor lamp by the doorway, and the ruck that has stood ready for weeks ----
LX, LY = 1.46, -0.3
spin(BLACK, [(0, 0), (0.13, 0), (0.13, 0.012), (0.02, 0.022), (0, 0.022)], (LX, LY, 0))
tube(BLACK, (LX, LY, 0.02), (LX, LY, 1.38), 0.009, 24)
SHADE = Mat('shade')
SHADE.p.inputs['Transmission Weight'].default_value = 0.0
SHADE.p.inputs['Subsurface Weight'].default_value = 0.0
SHADE.p.inputs['Emission Color'].default_value = rgb('#ffc081')
hgt = SHADE.axis('Position', 2)
SHADE.put(SHADE.ramp(hgt, 1.24, 1.42, 1.6, 2.6), SHADE.p.inputs['Emission Strength'])
SHADE = SHADE.done('#d8c4a0', 0.9, 0, SHADE.noise(600, 1, stretch=(1, 1, 0.1)), 0.4, 0.001)
spin(SHADE, [(0.165, 0), (0.125, 0.25), (0.123, 0.25), (0.163, 0)], (LX, LY, 1.24))

OLIVE = cloth('ruck', '#4d5038', '#5e6146', 1100, sheen=0.1)
WEB = plain('web', '#35382a', 0.9, bump=0.8, scale=700)
RX, RY = 1.45, -0.62


def soft_box(mat, c, h, r, rot=(0, 0, 0), puff=0.0, seed=1):
    o = cube(mat, c, h, rot, r, 6)
    if puff:
        s = o.modifiers.new('s', 'SUBSURF')
        s.levels = s.render_levels = 2
        t = bpy.data.textures.new('puff%d' % seed, 'CLOUDS')
        t.noise_scale = 0.11
        d = o.modifiers.new('d', 'DISPLACE')
        d.texture, d.strength, d.mid_level, d.texture_coords = t, puff, 0.5, 'GLOBAL'
    smooth(o)
    return o


soft_box(OLIVE, (RX, RY, 0.29), (0.17, 0.115, 0.28), 0.07, (0.07, 0, 0.18), 0.03, 1)
soft_box(OLIVE, (RX, RY + 0.0, 0.575), (0.165, 0.12, 0.055), 0.045, (0.1, 0, 0.18), 0.025, 2)
soft_box(OLIVE, (RX + 0.005, RY - 0.125, 0.2), (0.115, 0.045, 0.13), 0.035, (0.07, 0, 0.18), 0.02, 3)
soft_box(OLIVE, (RX - 0.18, RY + 0.0, 0.2), (0.04, 0.07, 0.12), 0.03, (0.05, 0, 0.18), 0.02, 4)
soft_box(OLIVE, (RX + 0.185, RY + 0.03, 0.2), (0.04, 0.07, 0.12), 0.03, (0.05, 0, 0.18), 0.02, 5)
for dx in (-0.07, 0.08):
    cube(WEB, (RX + dx + 0.012, RY - 0.137, 0.44), (0.012, 0.003, 0.13), (0.13, 0, 0.18), 0.001)
    cube(BLACK, (RX + dx + 0.018, RY - 0.156, 0.36), (0.017, 0.006, 0.014), (0.1, 0, 0.18), 0.003, 2)
# a rolled mat strapped on top
o = tube(plain('mat', '#4a5347', 0.95, bump=0.5, scale=160), (RX - 0.24, RY + 0.045, 0.69), (RX + 0.24, RY - 0.03, 0.69), 0.062, 48)
for dx in (-0.12, 0.12):
    c = tube(WEB, (RX + dx - 0.012, RY + 0.008 - dx * 0.156, 0.69), (RX + dx + 0.012, RY + 0.004 - dx * 0.156, 0.69), 0.0645, 48)

# ---- Rug and table ----
RUGM = Mat('rug')
band = RUGM.ramp(RUGM.cells(3.2, (1, 1.5, 1), 'F1'), 0.2, 0.24)
RUGC = RUGM.mix(RUGM.mul(band, 0.8), '#6a3a2c', '#a08c6a')
RUGC = RUGM.mix(RUGM.mul(RUGM.noise(40, 4), 0.5), RUGC, '#2f3440')
RUGM = RUGM.done(RUGC, 0.95)
bpy.ops.mesh.primitive_grid_add(x_subdivisions=40, y_subdivisions=24, size=2, location=(0, -1.75, 0.012))
rug = bpy.context.object
rug.scale = (1.55, 0.98, 1)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
rug.data.materials.append(RUGM)
ps = rug.modifiers.new('pile', 'PARTICLE_SYSTEM').particle_system.settings
ps.type, ps.count, ps.hair_length = 'HAIR', 9000 if DRAFT else 26000, 0.013
ps.child_type, ps.rendered_child_count, ps.child_length = 'INTERPOLATED', 12, 1.0
ps.roughness_1, ps.roughness_endpoint, ps.root_radius, ps.tip_radius, ps.radius_scale = 0.004, 0.004, 1.0, 0.7, 0.0012
ps.brownian_factor = 0.003

TZ, TY = 0.43, -1.62
cube(WALNUT, (0, TY, TZ - 0.018), (0.62, 0.31, 0.018), bevel=0.006, seg=4)
for x in (-0.54, 0.54):
    for y in (-0.24, 0.24):
        tube(WALNUT, (x, TY + y, TZ - 0.03), (x * 1.05, TY + y * 1.06, 0.02), 0.021, 24, 0.014)
# a road map folded open, corners lifting
MAPM = Mat('map')
MAPC = MAPM.mix(MAPM.ramp(MAPM.noise(9, 6), 0.42, 0.58), '#b9c9a0', '#dcd6bd')
for sc, w, col in ((38, 0.03, '#a9a596'), (17, 0.02, '#b5472f'), (8, 0.014, '#4d7ea8')):
    MAPC = MAPM.mix(MAPM.ramp(MAPM.cells(sc, (1, 1.3, 1), 'DISTANCE_TO_EDGE', 'Distance', sc), w, w * 0.4), MAPC, col)
MAPM = MAPM.done(MAPC, 0.62)
v, f = [], []
for j in range(41):
    for i in range(81):
        u, w = i / 80, j / 40
        fold = abs((u * 4) % 1 - 0.5) * 2
        zz = 0.002 + 0.009 * (1 - fold) ** 2 + 0.02 * max(0, w - 0.8) * u + 0.004 * math.sin(u * 5 + w * 4) + 0.004
        a = -0.22
        x, y = (u - 0.5) * 0.52, (w - 0.5) * 0.36
        v.append((0.13 + x * math.cos(a) - y * math.sin(a), TY + 0.02 + x * math.sin(a) + y * math.cos(a), TZ + zz))
f = [(j * 81 + i, j * 81 + i + 1, (j + 1) * 81 + i + 1, (j + 1) * 81 + i) for j in range(40) for i in range(80)]
me = bpy.data.meshes.new('map')
me.from_pydata(v, [], f)
o = link(bpy.data.objects.new('map', me))
me.materials.append(MAPM)
smooth(o)
# a mug of coffee
MUG = plain('mug', '#c9c4b6', 0.2, bump=0.1, scale=30, smudge=0.1)
mx, my = -0.3, TY + 0.06
spin(MUG, [(0, 0.0), (0.034, 0.0), (0.039, 0.006), (0.041, 0.09), (0.0395, 0.093), (0.0375, 0.09), (0.036, 0.012), (0, 0.01)], (mx, my, TZ))
spin(plain('coffee', '#1c0f07', 0.06), [(0, 0.074), (0.0372, 0.074), (0.0372, 0.07), (0, 0.07)], (mx, my, TZ))
bpy.ops.mesh.primitive_torus_add(major_radius=0.026, minor_radius=0.0055, major_segments=48, minor_segments=16, location=(mx - 0.045, my - 0.012, TZ + 0.047), rotation=(math.pi / 2, 0, 0.3))
bpy.context.object.data.materials.append(MUG)
smooth(bpy.context.object)
# a flashlight, batteries, the remote
RUBBER = plain('rubber', '#121314', 0.6, bump=0.4, scale=260)
tube(RUBBER, (0.42, TY + 0.13, TZ + 0.017), (0.53, TY + 0.05, TZ + 0.017), 0.0145, 40)
tube(RUBBER, (0.405, TY + 0.141, TZ + 0.021), (0.385, TY + 0.155, TZ + 0.021), 0.0165, 40, 0.021)
CELL, COPPER = plain('cell', '#1b1c1e', 0.3, bump=0.02), plain('copper', '#b9793f', 0.3, 0.8)
for i in range(4):
    x = -0.09 + i * 0.0155 - 0.4 * (i == 3) * 0.05
    y = TY - 0.13 + (0.022 if i == 3 else 0)
    tube(CELL, (x - 0.13, y, TZ + 0.0072), (x - 0.13, y + 0.034, TZ + 0.0072), 0.007, 28)
    tube(COPPER, (x - 0.13, y + 0.034, TZ + 0.0072), (x - 0.13, y + 0.048, TZ + 0.0072), 0.00705, 28)
cube(BLACK, (-0.47, TY - 0.02, TZ + 0.009), (0.022, 0.085, 0.009), (0, 0, 0.5), 0.006, 4)
for j in range(7):
    for i in range(3):
        a = 0.5
        x, y = (i - 1) * 0.012, 0.058 - j * 0.018
        prim('uv_sphere', plain('key', '#3a3b3e', 0.6), (-0.47 + x * math.cos(a) - y * math.sin(a), TY - 0.02 + x * math.sin(a) + y * math.cos(a), TZ + 0.018), scale=(1, 1, 0.4), radius=0.0042, segments=12, ring_count=8)

# ---- Light ----
SC.world = bpy.data.worlds.new('dusk')
SC.world.use_nodes = True
nt = SC.world.node_tree
bg = next(x for x in nt.nodes if x.type == 'BACKGROUND')
sky = nt.nodes.new('ShaderNodeValToRGB')
g = nt.nodes.new('ShaderNodeTexCoord')
s = nt.nodes.new('ShaderNodeSeparateXYZ')
nt.links.new(g.outputs['Generated'], s.inputs[0])
nt.links.new(s.outputs[2], sky.inputs[0])
e = sky.color_ramp.elements
e[0].position, e[0].color = 0.0, rgb('#e79a6b')
e[1].position, e[1].color = 0.55, rgb('#33507c')
q = sky.color_ramp.elements.new(0.13)
q.color = rgb('#a7a3b4')
nt.links.new(sky.outputs[0], bg.inputs[0])


def area(name, at, look, size, power, col, sy=None):
    L = bpy.data.lights.new(name, 'AREA')
    L.shape = 'RECTANGLE'
    L.size, L.size_y, L.energy, L.color = size, sy or size, power, rgb(col)[:3]
    o = link(bpy.data.objects.new(name, L))
    o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    return o


if WHAT == 'tv':
    bg.inputs[1].default_value = 0
    for m in bpy.data.materials:
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                k = n.inputs['Emission Strength']
                for l in list(k.links):
                    m.node_tree.links.remove(l)
                k.default_value = 0
    area('tvlight', (cx, cy - 0.006, cz), (cx, -4, cz), tw * 2, 46, '#9fc0ff', th * 2)
else:
    bg.inputs[1].default_value = 0.5
    portal = area('portal', (WX, 0.16, WZ), (WX, -3, WZ - 0.4), WW * 2, 26, '#9db9e8', WH * 2)
    portal.visible_transmission = False
    for name, z, p in (('bulb', 1.37, 30),):
        L = bpy.data.lights.new(name, 'POINT')
        L.energy, L.color, L.shadow_soft_size = p, rgb('#ffc490')[:3], 0.03
        link(bpy.data.objects.new(name, L)).location = (LX, LY, z)
    L = bpy.data.lights.new('hall', 'POINT')
    L.energy, L.color, L.shadow_soft_size = 14, rgb('#ffd0a0')[:3], 0.06
    link(bpy.data.objects.new('hall', L)).location = (DX - 0.5, 0.85, 2.2)
    area('behind', (1.6, -5.2, 2.0), (0, -1, 0.6), 0.9, 34, '#ffd9b4')  # a lamp in the corner behind us

# ---- Camera ----
cam = bpy.data.cameras.new('cam')
SC.camera = link(bpy.data.objects.new('cam', cam))
SC.camera.location = (0.1, -4.15, 1.16)
SC.camera.rotation_euler = (Vector((0.02, 0, 0.88)) - SC.camera.location).to_track_quat('-Z', 'Y').to_euler()
cam.angle = math.radians(61)
cam.dof.use_dof, cam.dof.focus_distance, cam.dof.aperture_fstop = True, 3.95, 2.4
SC.render.resolution_x, SC.render.resolution_y = (960, 540) if DRAFT else (2048, 1152)
gpu()
SC.cycles.samples, SC.cycles.use_denoising, SC.cycles.use_adaptive_sampling = (40 if DRAFT else 150), True, True
SC.cycles.adaptive_threshold = 0.02
SC.cycles.denoising_prefilter = 'ACCURATE'
SC.cycles.max_bounces, SC.cycles.diffuse_bounces, SC.cycles.glossy_bounces = 10, 6, 4
SC.cycles.sample_clamp_indirect, SC.cycles.caustics_reflective, SC.cycles.caustics_refractive = 4, False, False
SC.view_settings.view_transform, SC.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
SC.view_settings.exposure = 0.85
bpy.context.view_layer.update()
pts = [world_to_camera_view(SC, SC.camera, Vector((cx + a * tw, cy + 0.003, cz + b * th))) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
json.dump([[round(p.x, 5), round(1 - p.y, 5)] for p in pts], open(os.path.join(OUT, 'corners.json'), 'w'))
SC.render.filepath = os.path.join(OUT, WHAT + '.png')
bpy.ops.render.render(write_still=True)
