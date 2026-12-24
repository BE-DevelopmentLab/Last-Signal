"""The pictures for the news on the television when the story begins, rendered in Cycles, for game/waterfall.js.
Run: blender -b --factory-startup -P art/blender/kyiv.py -- <folder> <what> [draft]
what: city (Kyiv from across the river, burning), street (the boulevard, empty), tank and truck (one of each from the side, on a clear
background, to roll along the street). The city is made up from memory of how such places look; no building is an exact copy."""
import os
import random
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

OUT = out_dir()
ARGS = sys.argv[sys.argv.index('--') + 2 :]
WHAT, DRAFT = ARGS[0], 'draft' in ARGS
fresh()
random.seed(11)
SC = bpy.context.scene


def paint(name, a, b=None, rough=0.7, metal=0.0, scale=0.4, bump=0.0, bscale=3):
    m = Mat(name)
    c = m.mix(m.ramp(m.noise(scale, 7, 0.65), 0.35, 0.7), a, b or a)
    return m.done(c, rough, metal, m.noise(bscale, 6) if bump else None, bump, 0.05)


def glow(name, col, power):
    m = Mat(name)
    m.p.inputs['Base Color'].default_value = (0, 0, 0, 1)
    m.p.inputs['Emission Color'].default_value, m.p.inputs['Emission Strength'].default_value = rgb(col), power
    return m.m


def upright(mat, pts, at, n=32):
    o = lathe(mat, [(max(r, 1e-3), z) for r, z in pts], n)
    o.rotation_euler, o.location = (0, -math.pi / 2, 0), at
    return o


def facade(name, wall, dark, w, h, lit=0.05, size=(0.42, 0.55)):
    """A wall full of windows. w and h: how far apart they stand; a few are lit."""
    m = Mat(name)
    x, y, z = (m.axis('Position', i) for i in range(3))
    along = m.math('ADD', x, m.math('MULTIPLY', y, 0.73))
    u, v = m.math('DIVIDE', along, w), m.math('DIVIDE', z, h)
    fu, fv = m.math('FRACT', u), m.math('FRACT', v)
    inside = m.mul(
        m.math('LESS_THAN', m.math('ABSOLUTE', m.add(fu, -0.5)), size[0] / 2), m.math('LESS_THAN', m.math('ABSOLUTE', m.add(fv, -0.5)), size[1] / 2)
    )
    n = m.node('ShaderNodeTexWhiteNoise', noise_dimensions='2D')
    k = m.node('ShaderNodeCombineXYZ')
    m.put(m.math('FLOOR', u), k.inputs[0])
    m.put(m.math('FLOOR', v), k.inputs[1])
    m.put(k.outputs[0], n.inputs['Vector'])
    c = m.mix(m.ramp(m.noise(0.12, 7, 0.7), 0.35, 0.7), wall, dark)
    c = m.mix(inside, c, '#141a20')
    up = m.math('GREATER_THAN', m.axis('Normal', 2), 0.7)
    c = m.mix(up, c, '#c9ced6')
    side = m.math('SUBTRACT', 1.0, up)
    m.p.inputs['Emission Color'].default_value = rgb('#ffbe73')
    m.put(m.mul(inside, side, m.math('LESS_THAN', n.outputs['Value'], lit), 2.2), m.p.inputs['Emission Strength'])
    m.put(c, m.p.inputs['Base Color'])
    m.put(m.ramp(inside, 0, 1, 0.85, 0.12), m.p.inputs['Roughness'])
    return m.m


def smoke(at, height, r0, r1, lean, seed, dense=0.05, col='#15151a', fire=0.0):
    """A leaning column of smoke, as a cloud inside a cone."""
    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=r1 * 1.7, radius2=r1 * 1.7, depth=height, location=(at[0], at[1], at[2] + height / 2))
    o = bpy.context.object
    o.scale = (1 + abs(lean) * height / r1 / 2, 1, 1)
    bpy.ops.object.transform_apply(scale=True)
    m = bpy.data.materials.new('smoke%d' % seed)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    M = Mat.__new__(Mat)
    M.m, M.t = m, t
    M.out = t.nodes.new('ShaderNodeOutputMaterial')
    M.pos = M.node('ShaderNodeNewGeometry').outputs
    x, y, z = (M.axis('Position', i) for i in range(3))
    up = M.math('DIVIDE', M.add(z, -at[2]), height)
    drift = M.mul(M.math('POWER', M.math('MAXIMUM', up, 0.0), 1.35), lean * height)
    wob = M.mul(M.add(M.noise(0.9 / r1, 3, seed=seed), -0.5), r1 * 1.5)
    dx = M.add(x, -at[0], M.mul(drift, -1.0), wob)
    dy = M.add(y, -at[1])
    d = M.math('SQRT', M.add(M.mul(dx, dx), M.mul(dy, dy)))
    wide = M.add(r0, M.mul(up, r1 - r0))
    core = M.ramp(M.math('DIVIDE', d, wide), 1.0, 0.25)
    puff = M.ramp(M.noise(3.0 / r1, 9, 0.62, warp=0.6, seed=seed + 1), 0.36, 0.62)
    v = M.node('ShaderNodeVolumePrincipled')
    v.inputs['Color'].default_value = rgb(col)
    v.inputs['Anisotropy'].default_value = 0.2
    M.put(M.mul(core, puff, M.ramp(up, 1.0, 0.45), dense), v.inputs['Density'])
    if fire:
        v.inputs['Emission Color'].default_value = rgb('#ff6a1c')
        M.put(M.mul(core, puff, M.ramp(up, 0.16, 0.0), fire), v.inputs['Emission Strength'])
    t.links.new(v.outputs[0], M.out.inputs['Volume'])
    o.data.materials.clear()
    o.data.materials.append(m)


def light(kind, at, look, power, col, size=1.0):
    L = bpy.data.lights.new('l', kind)
    L.energy, L.color = power, rgb(col)[:3]
    if kind == 'SUN':
        L.angle = size
    elif kind == 'AREA':
        L.size = size
    else:
        L.shadow_soft_size = size
    o = link(bpy.data.objects.new('l', L))
    o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()


def sky(stops, power):
    SC.world = bpy.data.worlds.new('sky')
    SC.world.use_nodes = True
    t = SC.world.node_tree
    bg = next(x for x in t.nodes if x.type == 'BACKGROUND')
    c, s, r = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeSeparateXYZ'), t.nodes.new('ShaderNodeValToRGB')
    n, a, mu = t.nodes.new('ShaderNodeTexNoise'), t.nodes.new('ShaderNodeMath'), t.nodes.new('ShaderNodeMapping')
    mu.inputs['Scale'].default_value = (1, 1, 5)
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = 3.5, 9
    t.links.new(c.outputs['Generated'], s.inputs[0])
    t.links.new(c.outputs['Generated'], mu.inputs[0])
    t.links.new(mu.outputs[0], n.inputs['Vector'])
    a.operation = 'MULTIPLY_ADD'
    t.links.new(n.outputs[0], a.inputs[0])
    a.inputs[1].default_value = 0.16
    t.links.new(s.outputs[2], a.inputs[2])
    t.links.new(a.outputs[0], r.inputs[0])
    e = r.color_ramp.elements
    e[0].position, e[0].color = stops[0][0], rgb(stops[0][1])
    e[1].position, e[1].color = stops[-1][0], rgb(stops[-1][1])
    for p, col in stops[1:-1]:
        e.new(p).color = rgb(col)
    t.links.new(r.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = power


def camera(at, look, angle):
    cam = bpy.data.cameras.new('cam')
    SC.camera = link(bpy.data.objects.new('cam', cam))
    SC.camera.location = at
    SC.camera.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    cam.angle, cam.clip_end = math.radians(angle), 6000


SNOW = paint('snow', '#c3c9d2', '#a9b0ba', 0.9)
GOLD = paint('gold', '#d9a23a', '#b67f22', 0.24, 1.0)
WHITE = paint('white', '#cfcdc4', '#aeb0ac', 0.8, scale=0.2)
GREEN = paint('green', '#3f5f4c', '#56705f', 0.6)
DARK = paint('dark', '#1c1f22', '#2a2d30', 0.7)
FLAG = [paint('fw', '#d9d9d6'), paint('fb', '#1f3f93'), paint('fr', '#b3241f')]


def flag(at, w, h, seed=0):
    for k, m in enumerate(FLAG):
        v, n = [], 24
        for j in range(2):
            for i in range(n + 1):
                u = i / n
                v.append((at[0] - w * u, at[1] + math.sin(u * 7 + seed) * 0.09 * w * u, at[2] - h * (k + j) / 3 - 0.12 * h * u * u + 0.04 * h * math.sin(u * 9 + seed)))
        me = bpy.data.meshes.new('flag')
        me.from_pydata(v, [], [(i, i + 1, i + n + 2, i + n + 1) for i in range(n)])
        o = link(bpy.data.objects.new('flag', me))
        me.materials.append(m)
        smooth(o)


def church(x, y, z, s, side=True):
    def dome(dx, dy, base, r):
        upright(WHITE, [(r * 0.72, 0), (r * 0.72, r * 1.5), (r * 0.8, r * 1.55), (r * 0.8, r * 1.7)], (x + dx, y + dy, base), 24)
        for i in range(8):
            a = i * math.pi / 4 + 0.2
            cube(DARK, (x + dx + math.cos(a) * r * 0.72, y + dy + math.sin(a) * r * 0.72, base + r * 0.8), (r * 0.03, r * 0.1, r * 0.42), (0, 0, a), 0)
        b = base + r * 1.7
        pts = [(0.8, 0), (1.0, 0.25), (1.06, 0.55), (1.0, 0.85), (0.8, 1.15), (0.52, 1.4), (0.27, 1.6), (0.16, 1.8), (0.16, 1.95), (0.24, 2.05), (0.2, 2.2), (0.06, 2.4), (0.03, 2.5), (0.03, 3.1), (0, 3.1)]
        upright(GOLD, [(q * r, w * r) for q, w in pts], (x + dx, y + dy, b), 40)
        cube(GOLD, (x + dx, y + dy, b + r * 2.85), (r * 0.25, r * 0.03, r * 0.035), bevel=0)

    cube(WHITE, (x, y, z + 8 * s), (13 * s, 9 * s, 8 * s), bevel=0.2)
    cube(GREEN, (x, y, z + 16.6 * s), (13.6 * s, 9.6 * s, 0.7 * s), bevel=0.2)
    for i in range(-3, 4):
        for h in (5, 11):
            cube(DARK, (x + i * 3.5 * s, y - 9 * s, z + h * s), (0.6 * s, 0.12, 1.7 * s), bevel=0)
    dome(0, 0, z + 17 * s, 4.6 * s)
    for a, b in ((-8.5, -5), (8.5, -5), (-8.5, 5), (8.5, 5)):
        dome(a * s, b * s, z + 17 * s, 2.5 * s)


def bell_tower(x, y, z, s):
    b = z
    for w, h in ((8, 20), (7, 17), (6, 15), (4.6, 11)):
        upright(WHITE, [(w * s, 0), (w * s, (h - 1.4) * s), (w * 1.12 * s, (h - 1.2) * s), (w * 1.12 * s, h * s), (0, h * s)], (x, y, b), 8)
        for i in range(8):
            a = i * math.pi / 4 + math.pi / 8
            cube(DARK, (x + math.cos(a) * w * 0.93 * s, y + math.sin(a) * w * 0.93 * s, b + h * 0.48 * s), (0.2, w * 0.17 * s, h * 0.27 * s), (0, 0, a), 0)
        b += h * s
    r = 4.6 * s
    upright(GOLD, [(r, 0), (r * 1.05, r * 0.4), (r * 0.8, r * 0.95), (r * 0.35, r * 1.3), (r * 0.3, r * 1.8), (r * 0.42, r * 2.0), (r * 0.1, r * 2.5), (r * 0.04, r * 3.4), (0, r * 3.4)], (x, y, b), 40)


res = (960, 540)
if WHAT == 'city':
    # the river, the wooded bank, the monastery on the hill and the flats behind
    water = Mat('water')
    m = water
    r = m.noise(0.06, 6, 0.6, stretch=(0.35, 1, 1))
    cube(m.done('#0b1218', 0.12, 0, r, 0.5, 2.0), (0, 300, -0.5), (1500, 420, 0.5), bevel=0)
    v, f, NX, NY = [], [], 160, 50
    RG = np.random.default_rng(3)
    bumps = [(RG.uniform(-1200, 1200), RG.uniform(700, 1500), RG.uniform(60, 220), RG.uniform(4, 16)) for _ in range(70)]

    def ground(x, y):
        k = min(1, max(0, (y - 720) / 230))
        k = k * k * (3 - 2 * k)
        return 62 * k + sum(h * math.exp(-((x - a) ** 2 + (y - b) ** 2) / s ** 2) for a, b, s, h in bumps) * k * 0.6

    for j in range(NY + 1):
        for i in range(NX + 1):
            x, y = -1300 + 2600 * i / NX, 700 + 900 * j / NY
            v.append((x, y, ground(x, y)))
    for j in range(NY):
        for i in range(NX):
            a = j * (NX + 1) + i
            f.append((a, a + 1, a + NX + 2, a + NX + 1))
    me = bpy.data.meshes.new('bank')
    me.from_pydata(v, [], f)
    o = link(bpy.data.objects.new('bank', me))
    me.materials.append(paint('bank', '#6f7174', '#3a3833', 0.95, scale=0.05))
    smooth(o)
    # bare trees on the bank: many thin upright brushes
    tw = Mat('twigs')
    tw = tw.done(tw.mix(tw.noise(0.3, 4), '#2b2622', '#4a423a'), 0.95)
    vv, ff = [], []
    for _ in range(1500 if DRAFT else 5200):
        x, y = random.uniform(-640, 640), random.uniform(722, 965)
        z, h = ground(x, y), random.uniform(9, 17)
        for _ in range(13):
            a, l = random.uniform(0, 6.28), random.uniform(0.0, 0.34)
            q = (x + math.cos(a) * l * h * 0.35, y + math.sin(a) * l * h * 0.35, z + h * random.uniform(0.15, 0.5))
            t = (x + math.cos(a) * l * h, y + math.sin(a) * l * h, z + h * random.uniform(0.75, 1.05))
            k = len(vv)
            vv += [(q[0] - 0.13, q[1], q[2]), (q[0] + 0.13, q[1], q[2]), t]
            ff.append((k, k + 1, k + 2))
        k = len(vv)
        vv += [(x - 0.25, y, z), (x + 0.25, y, z), (x, y, z + h * 0.8)]
        ff.append((k, k + 1, k + 2))
    me = bpy.data.meshes.new('trees')
    me.from_pydata(vv, [], ff)
    link(bpy.data.objects.new('trees', me))
    me.materials.append(tw)
    church(-96, 985, ground(-96, 985) - 2, 1.5)
    church(150, 1010, ground(150, 1010) - 2, 1.0)
    bell_tower(-8, 1000, ground(-8, 1000) - 2, 1.12)
    for x, y, w in ((-190, 960, 30), (60, 965, 26), (215, 975, 34), (-40, 955, 18)):
        z = ground(x, y)
        cube(facade('low%d' % x, '#b9b39f', '#8f8b7e', 3.2, 4.2, 0.02), (x, y, z + 5), (w, 8, 7), bevel=0)
        cube(GREEN, (x, y, z + 12.6), (w + 0.8, 8.8, 0.8), bevel=0.3)
    walls = [facade('flat%d' % i, *c, 3.1, 3.0, 0.07) for i, c in enumerate((('#8d8a84', '#6c6a66'), ('#a09687', '#7c7468'), ('#7a8087', '#5b6067')))]
    for _ in range(120):
        x, y = random.uniform(-760, 760), random.uniform(1130, 1560)
        w, h = random.uniform(9, 34), random.choice((14, 24, 27, 27, 38, 48)) * random.uniform(0.9, 1.1)
        cube(random.choice(walls), (x, y, ground(x, min(y, 1590)) + h / 2 - 3), (w, 8, h / 2), (0, 0, random.choice((0, 0, 0.3, -0.25))), 0)
    smoke((-168, 1090, 60), 330, 9, 62, 0.42, 1, 0.13, '#101014', 5)
    smoke((255, 1180, 66), 380, 11, 76, 0.4, 5, 0.1, '#141418', 4)
    smoke((70, 1420, 66), 420, 14, 95, 0.36, 9, 0.05, '#1c1c22')
    for x, y in ((-168, 1080), (255, 1165)):
        light('POINT', (x, y - 14, 74), (0, 0, 0), 900000, '#ff7a2a', 8)
    # haze
    bpy.ops.mesh.primitive_cube_add(size=2, location=(0, 900, 180))
    h = bpy.context.object
    h.scale = (1600, 760, 190)
    q = bpy.data.materials.new('haze')
    q.use_nodes = True
    q.node_tree.nodes.clear()
    a, b = q.node_tree.nodes.new('ShaderNodeOutputMaterial'), q.node_tree.nodes.new('ShaderNodeVolumeScatter')
    b.inputs['Density'].default_value, b.inputs['Color'].default_value = 0.00055, rgb('#c9cbd2')
    q.node_tree.links.new(b.outputs[0], a.inputs['Volume'])
    h.data.materials.append(q)
    sky([(0.03, '#e2a27c'), (0.16, '#b49aa0'), (0.3, '#6d7c98'), (0.7, '#39485f')], 0.75)
    light('SUN', (-600, -200, 190), (0, 1000, 60), 1.9, '#ffbf8e', 0.03)
    camera((60, 40, 30), (-10, 1000, 104), 25.5)
elif WHAT == 'street':
    # a wide boulevard with tall stone fronts on the far side, seen square on through a long lens
    cube(paint('road', '#4b4d50', '#2c2e31', 0.55, scale=0.7, bump=0.5, bscale=6), (0, 6, -0.1), (90, 11, 0.1), bevel=0)
    cube(paint('slush', '#8e9298', '#5c5f63', 0.8, scale=1.3, bump=1.0, bscale=2), (0, 18.6, 0.03), (90, 1.8, 0.12), bevel=0.08)
    cube(paint('walk', '#8f9297', '#b4b9c0', 0.85, scale=0.5, bump=0.6, bscale=3), (0, 24, 0.02), (90, 5.5, 0.14), bevel=0.05)
    x = -62
    for i, (w, h, a, b) in enumerate(((17, 24, '#a89c84', '#857a66'), (22, 29, '#b5ac98', '#8d8574'), (19, 26, '#9b8f7b', '#7b715f'), (24, 31, '#b0a58d', '#8a806c'), (18, 25, '#a39b8b', '#80796c'))):
        c = x + w
        m = facade('front%d' % i, a, b, 3.4, 4.0, 0.05, (0.4, 0.6))
        cube(m, (c, 35, h / 2), (w - 0.05, 5, h / 2), bevel=0.05)
        st = paint('stone%d' % i, a, b, 0.85)
        for z in (4.6, h - 4.2, h - 0.4):
            cube(st, (c, 29.8, z), (w + 0.1, 0.5, 0.32), bevel=0.08)
        for k in range(int(w * 2 / 6.8) + 1):
            q = x + 1.7 + k * 6.8
            if q < x + 2 * w - 1:
                cube(st, (q, 29.85, h / 2 + 2), (0.42, 0.25, h / 2 - 2.4), bevel=0.06)
        for k in range(int(w * 2 / 5)):
            q = x + 3 + k * 5
            cube(DARK, (q, 29.9, 2.2), (1.5, 0.12, 1.7), bevel=0)
            cube(st, (q, 29.6, 4.1), (1.8, 0.5, 0.1), bevel=0.03)
        x += 2 * w
    # the fire has been in one of them
    m = Mat('soot')
    for q, z in ((-7.5, 10.4), (-4.2, 14.4), (-10.9, 14.4)):
        cube(DARK, (q, 29.92, z), (1.0, 0.12, 1.5), bevel=0)
        cube(glow('fire%d' % int(q), '#ff6a1a', 7), (q, 29.86, z - 0.9), (0.8, 0.05, 0.45), bevel=0.2)
    smoke((-7, 28, 12), 24, 1.4, 5.5, 0.3, 4, 0.6, '#0e0e10')
    flag((14.6, 27, 15.6), 4.8, 3.1, 1)
    tube(DARK, (14.7, 27, 0), (14.7, 27, 16), 0.09, 10)
    # lamps, bare trees, wires, a burnt car
    for q in (-30, -10, 10, 30):
        tube(DARK, (q, 19.6, 0), (q, 19.6, 9), 0.11, 10, 0.07)
        tube(DARK, (q, 19.6, 9), (q, 17.6, 9.5), 0.05, 8)
    for z in (6.2, 6.6):
        tube(DARK, (-80, 12, z), (80, 12, z), 0.022, 5)
    BARK = paint('bark', '#2a2521', '#3b342e', 0.95)

    def tree(p, a, l, r, deep):
        e = (p[0] + math.sin(a[0]) * l, p[1] + math.sin(a[1]) * l, p[2] + math.cos(a[0]) * l)
        tube(BARK, p, e, r, 6, r * 0.66)
        if deep:
            for _ in range(3):
                tree(e, (a[0] + random.uniform(-0.65, 0.65), a[1] + random.uniform(-0.5, 0.5)), l * random.uniform(0.6, 0.82), r * 0.6, deep - 1)

    for q in (-22, -15, 3, 20, 26):
        tree((q, 22.5, 0), (random.uniform(-0.05, 0.05), 0), 2.6, 0.17, 4)
    car = paint('burnt', '#3a2b22', '#1a1816', 0.9, 0.3, 2)
    cube(car, (6, 19.2, 0.7), (2.1, 0.85, 0.32), bevel=0.14, seg=3)
    cube(car, (5.8, 19.2, 1.2), (1.1, 0.75, 0.28), bevel=0.2, seg=3)
    for q in (4.7, 7.3):
        tube(DARK, (q, 18.3, 0.33), (q, 18.6, 0.33), 0.33, 20)
    RUB = paint('rubble', '#8d877c', '#5f5a52', 0.95)
    for _ in range(160):
        q = random.gauss(-7, 5)
        s = random.uniform(0.06, 0.34)
        cube(RUB, (q, random.uniform(20, 28), s * 0.6 + 0.1), (s, s * 0.8, s * 0.6), [random.uniform(0, 3) for _ in range(3)], 0.02)
    sky([(0.0, '#a9aeb6'), (0.35, '#8b939e'), (0.8, '#737c88')], 1.0)
    light('SUN', (-30, -40, 60), (0, 20, 5), 0.8, '#e8ecf5', 0.5)
    camera((0, -52, 4.2), (0, 20, 4.2), 32)
else:
    # one vehicle from the side, going left to right
    ARMY = Mat('army')
    c = ARMY.mix(ARMY.ramp(ARMY.noise(1.4, 6, 0.6), 0.35, 0.65), '#474c36', '#3a3f2d')
    c = ARMY.mix(ARMY.mul(ARMY.ramp(ARMY.noise(3.5, 8, 0.7, seed=3), 0.45, 0.7), 0.6), c, '#6e6554')
    c = ARMY.mix(ARMY.ramp(ARMY.axis('Position', 2), 1.0, 0.2), c, '#5b5245')
    ARMY = ARMY.done(c, 0.8, 0.1, ARMY.noise(9, 6), 0.4, 0.01)
    TRACK = paint('track', '#2d2a26', '#4b453b', 0.8, 0.4, 5, 1.0, 12)
    RUBBER = paint('rubber', '#1d1d1c', '#3a362f', 0.9, 0, 3)
    if WHAT == 'tank':
        lo = [(-3.3, 0.95), (-3.35, 1.25), (3.2, 1.25), (3.55, 0.95), (2.9, 0.42), (-2.8, 0.42)]
        n = len(lo)
        v = [(x, y, z) for y in (-1.15, 1.15) for x, z in lo]
        me = bpy.data.meshes.new('hull')
        me.from_pydata(v, [], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)])
        o = link(bpy.data.objects.new('hull', me))
        me.materials.append(ARMY)
        for s in (-1, 1):
            y = s * 1.48
            for x in (-2.15, -1.3, -0.45, 0.4, 1.25, 2.1):
                tube(ARMY, (x, y - 0.24, 0.4), (x, y + 0.24, 0.4), 0.37, 32)
                tube(DARK, (x, y - 0.27, 0.4), (x, y + 0.27, 0.4), 0.3, 32)
                tube(ARMY, (x, y - 0.29, 0.4), (x, y + 0.29, 0.4), 0.14, 20)
            for x, z, r in ((-3.0, 0.72, 0.31), (2.95, 0.72, 0.29)):
                tube(ARMY, (x, y - 0.24, z), (x, y + 0.24, z), r, 24)
            path = [(-2.4, 0.03), (2.35, 0.03), (3.22, 0.62), (3.18, 0.92), (2.95, 1.03), (-3.0, 1.05), (-3.3, 0.9), (-3.28, 0.55)]
            for (x0, z0), (x1, z1) in zip(path, path[1:] + path[:1]):
                L = math.hypot(x1 - x0, z1 - z0)
                k = max(1, round(L / 0.155))
                a = -math.atan2(z1 - z0, x1 - x0)
                for i in range(k):
                    t = (i + 0.5) / k
                    cube(TRACK, (x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t), (0.066, 0.28, 0.028), (0, a, 0), 0.008)
            cube(ARMY, (-0.1, s * 1.5, 1.16), (3.25, 0.32, 0.035), bevel=0.02)
            for i in range(7):  # the skirts
                cube(ARMY, (-2.6 + i * 0.86, s * 1.82, 0.93), (0.41, 0.02, 0.25), (0.03, random.uniform(-0.02, 0.02), 0), 0.012)
            for i in range(3):
                cube(ARMY, (-2.4 + i * 1.1, s * 1.5, 1.33), (0.5, 0.27, 0.13), bevel=0.03)
        upright(ARMY, [(1.32, 0), (1.42, 0.16), (1.34, 0.42), (1.0, 0.64), (0.5, 0.74), (0, 0.75)], (0.25, 0, 1.25), 48)
        for i in range(9):
            a = -1.3 + i * 0.32
            cube(ARMY, (0.25 + math.cos(a) * 1.42, math.sin(a) * 1.42, 1.56), (0.09, 0.2, 0.17), (0, -0.5, a), 0.015)
        cube(ARMY, (-1.25, 0, 1.6), (0.35, 0.9, 0.2), bevel=0.05)
        tube(ARMY, (1.5, 0, 1.62), (5.9, 0, 1.74), 0.085, 24, 0.075)
        tube(ARMY, (3.6, 0, 1.677), (4.3, 0, 1.697), 0.125, 24)
        upright(ARMY, [(0.36, 0), (0.36, 0.2), (0.3, 0.28), (0, 0.28)], (0.0, -0.4, 1.95), 24)
        tube(DARK, (0.05, -0.5, 2.4), (1.35, -0.5, 2.46), 0.03, 10)
        cube(DARK, (0.05, -0.5, 2.36), (0.3, 0.09, 0.08), bevel=0.02)
        # the commander, head and shoulders out of the hatch
        coat = paint('coat', '#4a4c3b', '#3c3e30', 0.95)
        prim('uv_sphere', coat, (-0.02, -0.1, 2.32), scale=(0.2, 0.28, 0.28), radius=1, segments=24, ring_count=16)
        prim('uv_sphere', DARK, (0.0, -0.1, 2.68), scale=(0.135, 0.125, 0.15), radius=1, segments=24, ring_count=16)
        prim('uv_sphere', paint('face', '#b98d74'), (0.06, -0.1, 2.64), scale=(0.1, 0.09, 0.11), radius=1, segments=24, ring_count=16)
        tube(DARK, (-1.0, 0.3, 1.9), (-1.05, 0.3, 4.1), 0.015, 6)
        flag((-1.05, 0.3, 4.05), 1.25, 0.8, 2)
        look, wide = (1.0, 0, 2.1), 10.6
    else:
        CANVAS = paint('canvas', '#5c5a45', '#48473a', 0.95, 0, 1.5, 0.6, 2.5)
        cube(ARMY, (-0.2, 0, 0.92), (3.6, 0.45, 0.14), bevel=0.03)
        for s in (-1, 1):
            for x in (2.45, -1.3, -2.65):
                y = s * 1.0
                tube(RUBBER, (x, y - 0.17, 0.6), (x, y + 0.17, 0.6), 0.6, 40)
                tube(ARMY, (x, y - 0.19, 0.6), (x, y + 0.19, 0.6), 0.3, 24)
                tube(DARK, (x, y - 0.2, 0.6), (x, y + 0.2, 0.6), 0.12, 16)
                cube(ARMY, (x, y, 1.28), (0.72, 0.24, 0.035), bevel=0.02)
        cube(ARMY, (2.75, 0, 1.75), (0.85, 1.2, 0.62), bevel=0.1, seg=3)
        cube(ARMY, (2.6, 0, 2.6), (0.68, 1.12, 0.32), bevel=0.12, seg=3)
        glassy = paint('glass', '#1a2228', None, 0.08)
        for s in (-1, 1):
            cube(glassy, (2.65, s * 1.125, 2.45), (0.4, 0.02, 0.28), bevel=0.04)
            cube(DARK, (2.6, s * 1.21, 1.75), (0.5, 0.004, 0.58), bevel=0)
            cube(ARMY, (2.6, s * 1.212, 1.75), (0.49, 0.006, 0.57), bevel=0.01)
        cube(DARK, (3.68, 0, 1.2), (0.09, 1.2, 0.14), bevel=0.03)
        cube(ARMY, (-0.95, 0, 1.45), (2.6, 1.22, 0.3), bevel=0.03)
        for i in range(10):
            cube(ARMY, (-3.4 + i * 0.545, -1.235, 1.45), (0.03, 0.02, 0.3), bevel=0.008)
        o = cube(CANVAS, (-0.95, 0, 2.55), (2.6, 1.2, 0.85), bevel=0.28, seg=5)
        for i in range(5):
            cube(CANVAS, (-3.3 + i * 1.18, 0, 2.55), (0.035, 1.225, 0.87), bevel=0.02)
        cube(ARMY, (1.0, -1.1, 0.95), (0.42, 0.14, 0.24), bevel=0.05)
        look, wide = (0, 0, 1.9), 10.6
    sky([(0.0, '#a9aeb6'), (0.35, '#8b939e'), (0.8, '#9aa3b0')], 1.0)
    light('SUN', (-30, -40, 60), (0, 20, 5), 0.8, '#e8ecf5', 0.5)
    d = 60
    camera((look[0], -d, 3.2), look, math.degrees(2 * math.atan(wide / 2 / d)))
    SC.render.film_transparent = True
    res = (560, 320)

SC.render.resolution_x, SC.render.resolution_y = res
gpu()
SC.cycles.samples, SC.cycles.use_denoising, SC.cycles.use_adaptive_sampling = (24 if DRAFT else 110), True, True
SC.cycles.max_bounces, SC.cycles.volume_bounces, SC.cycles.adaptive_threshold = 5, 1, 0.03
SC.view_settings.view_transform, SC.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
SC.view_settings.exposure = 0.3
SC.render.image_settings.color_mode = 'RGBA'
SC.render.filepath = os.path.join(OUT, WHAT + '.png')
bpy.ops.render.render(write_still=True)
