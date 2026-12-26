"""What items.py and itemwear.py build with: the studio the pictures are taken in, materials that look right close up, and soft shapes.
Everything lies in the picture plane: x is right, and up is z for things that stand (seen from -y) or y for clothes, which lie on a floor and are seen from above."""
import json
import random

import bpy
import bmesh
from mathutils import Matrix, geometry, noise as nz

from kit import *

RND = np.random.default_rng(11)


# ---- Materials ----
def edges(m, lo=0.03, hi=0.22, r=0.0022):
    """1 where an edge sticks out, and so has been rubbed: where the surface turns within r."""
    b = m.node('ShaderNodeBevel', samples=4)
    b.inputs['Radius'].default_value = r
    d = m.node('ShaderNodeVectorMath', operation='DOT_PRODUCT')
    m.put(b.outputs[0], d.inputs[0])
    m.put(m.pos['Normal'], d.inputs[1])
    return m.ramp(m.math('SUBTRACT', 1.0, d.outputs['Value']), lo, hi)


def paint(name, col, dark=None, rough=0.5, wear=0.0, under='#8d8b84', metal=0.0, grain=0.12, dirt=0.35):
    """Paint, plastic or powder coating. wear: how much the edges are rubbed through to what is under it."""
    m = Mat(name)
    n = m.noise(38, 7, 0.65, seed=2)
    c = m.mix(m.mul(m.ramp(n, 0.42, 0.72), dirt), col, dark or '#17150f')
    if wear:
        e = m.mul(edges(m), m.ramp(m.noise(130, 4, 0.7), 0.62 - 0.3 * wear, 0.75 - 0.3 * wear))
        c = m.mix(e, c, under)
    return m.done(c, m.ramp(n, 0.3, 0.75, rough - 0.08, min(1, rough + 0.14)), metal, m.noise(900, 2), grain, 0.0006)


def metal(name, col='#8f9296', rough=0.32, stains=0.3, stain='#3b3128', brush=(1, 1, 1)):
    m = Mat(name)
    n = m.noise(45, 7, 0.68, seed=4)
    c = m.mix(m.mul(m.ramp(n, 0.5, 0.75), stains), col, stain)
    fine = m.noise(260, 4, 0.6, brush, seed=5)
    return m.done(c, m.ramp(m.add(m.mul(n, 0.6), m.mul(fine, 0.4)), 0.3, 0.7, rough - 0.1, rough + 0.16), 1.0, fine, 0.12, 0.0006)


def fabric(name, a, b=None, camo=(), weave=520, rough=0.95, worn=None, soil=0.3, strength=0.5, sheen=0.25, blot=9, up=False):
    """Woven cloth. camo: [colour, from what height of the noise it covers], as in people.py."""
    m = Mat(name)
    b = b or a
    c = m.mix(m.ramp(m.noise(12, 5), 0.35, 0.65), a, b)
    for i, (col, at) in enumerate(camo):
        c = m.mix(m.ramp(m.noise(blot * (1 + 0.35 * i), 3, 0.5, (1.6, 1, 1) if not i % 2 else (1, 1.3, 1), 0.7, seed=20 + i), at, at + 0.012), c, col)
    c = m.mix(m.mul(m.ramp(m.noise(6, 7, 0.7, seed=9), 0.5, 0.75), soil), c, '#2a231a')
    if worn:
        c = m.mix(m.mul(edges(m), 0.45), c, worn)
    w1, w2 = m.noise(weave, 1, stretch=(1, 0.16, 0.16)), m.noise(weave, 1, stretch=(0.16, 1, 1), seed=2)
    c = m.mix(m.mul(m.ramp(w1, 0.35, 0.65), 0.22), c, '#0f0d0a')
    m.p.inputs['Sheen Weight'].default_value = sheen
    return m.done(c, rough, 0, m.add(w1, w2), strength, 0.0012)


def tinted(name, rough=0.9, through=0.25):
    """Takes its colour from the shape itself, for leaves and strands."""
    m = Mat(name)
    col = m.node('ShaderNodeAttribute', attribute_name='Col').outputs[0]
    c = m.mix(m.mul(m.ramp(m.noise(70, 5), 0.35, 0.7), 0.45), col, '#1d150c')
    m.p.inputs['Subsurface Weight'].default_value = through * 0.3
    m.p.inputs['Subsurface Radius'].default_value = (0.004, 0.003, 0.001)
    return m.done(c, rough, 0, m.noise(300, 3), 0.3, 0.001)


def glass(name, col='#ffffff', rough=0.04, through=1.0):
    m = Mat(name)
    m.p.inputs['Transmission Weight'].default_value = through
    m.p.inputs['IOR'].default_value = 1.45
    return m.done(col, rough)


def glow(name, col, k=1.0):
    m = Mat(name)
    m.p.inputs['Emission Strength'].default_value = k
    m.p.inputs['Emission Color'].default_value = rgb(col)
    return m.done(col, 0.4)


def timber(name, a='#b48a55', b='#7d5630', along=(8, 8, 0.7), rough=0.5):
    m = Mat(name)
    g = m.noise(22, 8, 0.62, along, 0.5)
    c = m.mix(m.ramp(g, 0.32, 0.68), a, b)
    c = m.mix(m.mul(m.ramp(m.noise(9, 6, 0.7), 0.5, 0.75), 0.45), c, '#33241a')
    return m.done(c, m.ramp(g, 0.3, 0.7, rough - 0.08, rough + 0.12), 0, g, 0.25, 0.001)


# ---- Hard shapes ----
def outline(mat, pts, half, y=0.0, bevel=0.002, seg=2, name='cutout', holes=()):
    """A flat piece cut to an outline of (x, z), half as thick to each side of y."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '2D'
    cu.fill_mode = 'BOTH'
    for L in (pts, *holes):
        s = cu.splines.new('POLY')
        s.points.add(len(L) - 1)
        for p, q in zip(s.points, L):
            p.co = (q[0], q[1], 0, 1)
        s.use_cyclic_u = True
    cu.extrude = max(1e-5, half - bevel)
    cu.bevel_depth, cu.bevel_resolution, cu.offset = bevel, seg, -bevel
    o = link(bpy.data.objects.new(name, cu))
    o.rotation_euler = (math.pi / 2, 0, 0)
    o.location.y = y
    only(o)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.data.materials.clear()
    o.data.materials.append(mat)
    soft(o, 40)
    return o


def line(mat, pts, r, smooth_=True, closed=False, res=6, name='line'):
    """A cord, wire or hose through the points."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    s = cu.splines.new('NURBS' if smooth_ else 'POLY')
    s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts):
        p.co = (*q, 1)
    s.use_cyclic_u = closed
    if smooth_:
        s.order_u, s.use_endpoint_u = 4, not closed
        cu.resolution_u = 6
    cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = r, res, True
    cu.materials.append(mat)
    o = link(bpy.data.objects.new(name, cu))
    only(o)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    smooth(o)
    return o


def words(mat, text, at, size, rot=(math.pi / 2, 0, 0), deep=0.0004, bold=0.0):
    cu = bpy.data.curves.new('words', 'FONT')
    cu.body, cu.size, cu.align_x, cu.align_y, cu.extrude, cu.offset = text, size, 'CENTER', 'CENTER', deep, bold
    cu.materials.append(mat)
    o = link(bpy.data.objects.new('words', cu))
    o.location, o.rotation_euler = at, rot
    return o


def wrap(o, r, axis_x=0.0, axis_y=0.0):
    """Bends flat words on y around an upright can with this radius."""
    only(o)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for v in o.data.vertices:
        a = (v.co.x - axis_x) / r
        d = r + (axis_y - r - v.co.y)
        v.co.x, v.co.y = axis_x + math.sin(a) * d, axis_y - math.cos(a) * d
    return o


def group(objs, loc=(0, 0, 0), rot=(0, 0, 0), k=1.0, about=(0, 0, 0)):
    """Moves things that belong together."""
    M = Matrix.Translation(Vector(loc) + Vector(about)) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Scale(k, 4) @ Matrix.Translation(-Vector(about))
    bpy.context.view_layer.update()
    for o in objs:
        o.matrix_world = M @ o.matrix_world
    return objs


class made:
    """with made() as L: ... then L.o holds everything that was built inside."""

    def __enter__(s):
        s.was = set(bpy.data.objects)
        s.o = []
        return s

    def __exit__(s, *a):
        s.o[:] = [o for o in bpy.data.objects if o not in s.was]


# ---- Soft shapes ----
def sack(mat, c, h, rot=(0, 0, 0), soft_=0.35, puff=0.12, folds=0.006, scale=14, n=28, seed=0, name='sack'):
    """A stuffed bag or pouch: a box with round edges, swollen sides and creases. soft_: 0 a box, 1 an egg."""
    bpy.ops.mesh.primitive_cube_add(size=2)
    o = bpy.context.object
    o.name = name
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=n, use_grid_fill=True)
    p = 2 + 7 * (1 - soft_) ** 2
    H = Vector(h)
    thin_ = min(range(3), key=lambda i: h[i])
    for v in bm.verts:
        q = v.co.copy()
        k = (abs(q.x) ** p + abs(q.y) ** p + abs(q.z) ** p) ** (1 / p)
        q /= k
        s = [1 - abs(a) ** 2.2 for a in q]
        big = Vector(q)
        big[thin_] *= 1 + puff * 3 * s[(thin_ + 1) % 3] * s[(thin_ + 2) % 3]  # fat in the middle, flat at its seams
        w = Vector((big.x * H.x, big.y * H.y, big.z * H.z))
        at = w * scale + Vector((seed * 3.1, seed * 1.7, seed))
        d = nz.noise(at) + 0.5 * nz.noise(Vector((at.x * 2.4, at.y * 2.4, at.z * 1.2)))
        r = nz.ridged_multi_fractal(at * 0.8, 1, 2.0, 3, 1.0, 2.0)
        nrm = Vector((q.x / max(H.x, 1e-6), q.y / max(H.y, 1e-6), q.z / max(H.z, 1e-6))).normalized()
        v.co = w + nrm * folds * (d - 0.45 * r + 0.4)
    bm.to_mesh(o.data)
    bm.free()
    smooth(o)
    o.data.materials.append(mat)
    o.rotation_euler, o.location = rot, c
    return o


def strap(mat, pts, wide, thick=0.0025, side=(1, 0, 0), smooth_=True):
    """Webbing through the points. side: which way its width goes."""
    P = [Vector(p) for p in pts]
    if smooth_ and len(P) > 2:
        Q = []
        for i in range(len(P) - 1):
            a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
            for t in np.linspace(0, 1, 9)[: 9 if i == len(P) - 2 else 8]:
                Q.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        P = Q
    S = Vector(side).normalized()
    v, f = [], []
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        s = (S - d * S.dot(d)).normalized() * wide / 2
        up = d.cross(s).normalized() * thick / 2
        v += [p - s - up, p + s - up, p + s + up, p - s + up]
        if i:
            a, b = 4 * (i - 1), 4 * i
            f += [(a + j, a + (j + 1) % 4, b + (j + 1) % 4, b + j) for j in range(4)]
    f += [(0, 1, 2, 3), tuple(4 * (len(P) - 1) + j for j in (3, 2, 1, 0))]
    me = bpy.data.meshes.new('strap')
    me.from_pydata(v, [], f)
    me.update()
    o = link(bpy.data.objects.new('strap', me))
    me.materials.append(mat)
    only(o)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    soft(o, 40)
    return o


def buckle(mat, at, w=0.03, rot=(0, 0, 0)):
    with made() as L:
        cube(mat, (0, 0, 0), (w * 0.62, w * 0.16, w * 0.34), bevel=w * 0.08, seg=2)
        for s in (-1, 1):
            cube(mat, (s * w * 0.62, 0, 0), (w * 0.12, w * 0.12, w * 0.24), bevel=w * 0.06, seg=2)
        cube(mat, (0, -w * 0.14, 0), (w * 0.34, w * 0.08, w * 0.2), bevel=w * 0.04, seg=2)
    return group(L.o, at, rot)


def tufts(mat, spots, kinds, colors, seed=0, name='tufts'):
    """Many small leaves and strands in one shape. spots: (point, normal, which way it hangs, size); kinds: how likely each is"""
    r = random.Random(seed)
    V, F_, C = [], [], []
    for p, n, down, size in spots:
        kind = r.choices(list(kinds), kinds.values())[0]
        col = rgb(r.choice(colors[kind]))
        k = r.uniform(0.6, 1.25)
        col = (col[0] * k, col[1] * k, col[2] * k, 1)
        d = (down + Vector([r.gauss(0, 0.55) for _ in range(3)]) + n * r.uniform(-0.1, 0.5)).normalized()
        s = d.cross(n + Vector([r.gauss(0, 0.5) for _ in range(3)])).normalized()
        up = s.cross(d).normalized()
        b = len(V)
        if kind == 'strand':
            L, w, steps = size * r.uniform(1.0, 2.2), r.uniform(0.0011, 0.0026), 6
            a1, a2 = r.gauss(0, 0.35), r.gauss(0, 0.3)
            for i in range(steps + 1):
                t = i / steps
                q = p + d * L * t + s * L * (a1 * t * t + 0.06 * math.sin(t * 9 + a2 * 9)) + up * L * (0.32 * math.sin(math.pi * t) * abs(a2) - 0.14 * t * t)
                u = w * (1 - 0.6 * t)
                V += [q - s * u, q + s * u]
                if i:
                    F_.append((b + 2 * i - 2, b + 2 * i - 1, b + 2 * i + 1, b + 2 * i))
        else:
            # a leaf: lobed for an oak, plain for a beech
            L, wide = size * r.uniform(0.7, 1.25), (0.3 if kind == 'oak' else 0.24) * r.uniform(0.8, 1.2)
            curl, steps = r.gauss(0.25, 0.4), 10
            for i in range(steps + 1):
                t = i / steps
                w = math.sin(math.pi * min(1, 0.05 + 0.95 * t) ** 0.8) * wide * L
                if kind == 'oak':
                    w *= 0.62 + 0.5 * abs(math.sin(t * math.pi * 3.4 + 0.4))
                q = p + d * L * t + up * L * curl * t * t
                V += [q - s * w + up * w * 0.5, q, q + s * w + up * w * 0.5]
                if i:
                    a = b + 3 * i
                    F_ += [(a - 3, a - 2, a + 1, a), (a - 2, a - 1, a + 2, a + 1)]
        C += [col] * (len(V) - b)
    me = bpy.data.meshes.new(name)
    me.from_pydata(V, [], F_)
    me.update()
    at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    at.data.foreach_set('color', np.array(C, F).ravel())
    o = link(bpy.data.objects.new(name, me))
    me.materials.append(mat)
    smooth(o)
    return o


# ---- What many things are made of, and labels ----
S = (-1, 1)
black = lambda: paint('black', '#1d1e1f', '#0a0a0a', 0.5, 0.35, '#6d6e6e')
rubber = lambda: paint('rubber', '#161616', '#2c2925', 0.8, grain=0.3)
steel = lambda: metal('steel', '#a3a5a6', 0.3)
dark = lambda: metal('dark', '#4a4b4c', 0.42, 0.4)
brass = lambda: metal('brass', '#c9983f', 0.24, 0.25, '#5a3d18')
copper = lambda: metal('copper', '#b8683d', 0.28, 0.2)
olive = lambda w=0.5: paint('olive', '#59603a', '#262714', 0.6, w, '#9a9a8c')
white = lambda: paint('white', '#dedbd0', '#6b6455', 0.55, dirt=0.25)
ink = lambda: paint('ink', '#1c1b19', rough=0.8, dirt=0.1)
yellow = lambda: paint('yellow', '#d8a51f', '#5a4210', 0.45, 0.2, '#e8d9a8')
red = lambda: paint('red', '#a52a20', '#3a0e0a', 0.45, 0.2, '#c9a49c')


def screws(mat, at, r=0.003, y=0.0):
    for x, z in at:
        tube(mat, (x, y + 0.001, z), (x, y - r * 0.5, z), r, 14)
        cube(ink(), (x, y - r * 0.52, z), (r * 0.8, r * 0.06, r * 0.13), (0, 0.6, 0), 0)


def label(col, text, at, w, h, ink_='#1c1b19', size=None, rot=(0, 0, 0), bold=0.0):
    """A printed label on a face that looks at -y. text: lines"""
    with made() as L:
        cube(paint('label', col, rough=0.7, dirt=0.3), (0, 0, 0), (w / 2, 0.0004, h / 2), bevel=0.0002)
        m = paint('print', ink_, rough=0.7, dirt=0.1)
        n = len(text)
        for i, t in enumerate(text):
            words(m, t, (0, -0.0006, h * (0.5 - (i + 0.5) / n) * 0.86), size or min(h / n * 0.85, w * 1.45 / max(3, len(t))), deep=0.0001, bold=bold)
    return group(L.o, at, rot)


# ---- The studio ----
def studio():
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.use_denoising, sc.cycles.use_adaptive_sampling, sc.cycles.adaptive_threshold = True, True, 0.03
    sc.cycles.max_bounces, sc.cycles.caustics_reflective, sc.cycles.caustics_refractive = 7, False, False
    sc.render.film_transparent = True
    sc.render.image_settings.file_format, sc.render.image_settings.color_mode = 'PNG', 'RGBA'
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.world = bpy.data.worlds.new('w')
    sc.world.use_nodes = True
    bg = next(x for x in sc.world.node_tree.nodes if x.type == 'BACKGROUND')
    bg.inputs[0].default_value, bg.inputs[1].default_value = (0.72, 0.8, 0.9, 1), 0.55
    return sc


def shoot(objs, w, h, path, px=128, az=-90.0, el=12.0, roll=0.0, margin=0.05, samples=96, light=1.0):
    """The picture of what is in objs, filling w by h squares, straight on. The lamps move with the camera: a big soft one from the upper left, one for the edges."""
    sc = bpy.context.scene
    bpy.context.view_layer.update()
    a, e = math.radians(az), math.radians(el)
    back = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
    q = (-back).to_track_quat('-Z', 'Y') if el < 89 else Euler((0, 0, 0)).to_quaternion()
    q = q @ Euler((0, 0, math.radians(roll))).to_quaternion()
    R, U = q @ Vector((1, 0, 0)), q @ Vector((0, 1, 0))
    dg = bpy.context.evaluated_depsgraph_get()
    lo, hi = np.full(3, 1e9), np.full(3, -1e9)
    ax = np.array([R, U, back])
    for o in objs:
        ev = o.evaluated_get(dg)
        try:
            me = ev.to_mesh()
        except RuntimeError:
            continue
        if me and len(me.vertices):
            co = np.empty(len(me.vertices) * 3, F)
            me.vertices.foreach_get('co', co)
            M = np.array(o.matrix_world)
            p = (co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]) @ ax.T
            lo, hi = np.minimum(lo, p.min(0)), np.maximum(hi, p.max(0))
        ev.to_mesh_clear()
    mid, size = (lo + hi) / 2, hi - lo
    span = max(size[0] / w, size[1] / h) / (1 - 2 * margin / max(1, min(w, h)) * 1.0)
    W_, H_ = span * w, span * h
    big = max(W_, H_)
    c = Vector(R * mid[0] + U * mid[1] + back * mid[2])
    cam = sc.camera or link(bpy.data.objects.new('cam', bpy.data.cameras.new('cam')))
    sc.camera = cam
    cam.data.type, cam.data.ortho_scale, cam.data.sensor_fit = 'ORTHO', big, 'AUTO'
    far = size[2] + big * 3
    cam.location, cam.rotation_mode, cam.rotation_quaternion = c + back * far, 'QUATERNION', q
    cam.data.clip_start, cam.data.clip_end = far * 0.01, far * 3
    for name, at, wide, power, col in (
        ('key', (-0.9, 1.15, 1.3), 0.9, 46, (1, 0.95, 0.87)),
        ('fill', (1.4, -0.3, 1.2), 1.6, 9, (0.8, 0.9, 1)),
        ('rim', (0.9, 1.3, -0.35), 0.8, 34, (0.9, 0.96, 1)),
    ):
        L = bpy.data.objects.get(name) or link(bpy.data.objects.new(name, bpy.data.lights.new(name, 'AREA')))
        L.location = c + (R * at[0] + U * at[1] + back * at[2]) * big
        L.rotation_mode, L.rotation_quaternion = 'QUATERNION', (c - L.location).to_track_quat('-Z', 'Y')
        L.data.size, L.data.energy, L.data.color = wide * big, power * light * big * big, col
    sc.render.resolution_x, sc.render.resolution_y = int(w * px), int(h * px)
    sc.cycles.samples = samples
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
