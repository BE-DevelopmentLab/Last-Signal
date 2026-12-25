"""Shared tools for the Last Signal models: shapes from distance fields, materials, baking and export.
Units are metres, z is up. Run through Blender: blender -b --factory-startup -P art/blender/<model>.py -- <out folder>"""
import bpy, math, os, sys
import numpy as np
import openvdb
from mathutils import Euler, Vector

F = np.float32


# ---- Distance fields ----
class Grid:
    def __init__(s, lo, hi, vox):
        s.lo, s.vox = np.array(lo, float), vox
        n = [int(math.ceil((b - a) / vox)) + 1 for a, b in zip(lo, hi)]
        s.x, s.y, s.z = [(lo[i] + np.arange(n[i]) * vox).astype(F).reshape([-1 if j == i else 1 for j in range(3)]) for i in range(3)]

    def mesh(s, d, name, mat=None):
        band = 3 * s.vox
        d = np.clip(np.broadcast_to(d, (s.x.size, s.y.size, s.z.size)), -band, band).astype(F)
        g = openvdb.FloatGrid(band)
        g.copyFromArray(d)
        g.transform = openvdb.createLinearTransform(s.vox)
        g.gridClass = openvdb.GridClass.LEVEL_SET
        v, q = g.convertToQuads(0.0)
        me = bpy.data.meshes.new(name)
        me.vertices.add(len(v))
        me.vertices.foreach_set('co', (np.asarray(v, float) + s.lo).astype(F).ravel())
        q = np.asarray(q, np.int32)[:, ::-1]
        me.loops.add(q.size)
        me.loops.foreach_set('vertex_index', q.ravel())
        me.polygons.add(len(q))
        me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype=np.int32))
        me.update(calc_edges=True)
        me.validate()
        o = link(bpy.data.objects.new(name, me))
        smooth(o)
        if volume(me) < 0:
            me.flip_normals()
        if mat:
            me.materials.append(mat)
        return o


def volume(me):
    me.calc_loop_triangles()
    co = np.empty(len(me.vertices) * 3, F)
    me.vertices.foreach_get('co', co)
    t = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get('vertices', t)
    p = co.reshape(-1, 3)[t].reshape(-1, 3, 3).astype(float)
    return float(np.einsum('ij,ij->i', p[:, 0], np.cross(p[:, 1], p[:, 2])).sum())


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def turn(x, y, z, rot):
    m = Euler(rot).to_matrix().transposed()
    return [m[i][0] * x + m[i][1] * y + m[i][2] * z for i in range(3)]


def box(g, c, h, r=0.0, rot=None):
    x, y, z = g.x - c[0], g.y - c[1], g.z - c[2]
    if rot is not None:
        x, y, z = turn(x, y, z, rot)
    q = [np.abs(a) - (e - r) for a, e in zip((x, y, z), h)]
    out = np.sqrt(np.maximum(q[0], 0) ** 2 + np.maximum(q[1], 0) ** 2 + np.maximum(q[2], 0) ** 2)
    return out + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r


def ball(g, c, r, rot=None):
    x, y, z = g.x - c[0], g.y - c[1], g.z - c[2]
    if rot is not None:
        x, y, z = turn(x, y, z, rot)
    k0 = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2)
    k1 = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def limb(g, a, b, r0, r1, flat=(1, 1, 1)):
    """A tapering limb from a to b. flat squeezes it along x, y, z."""
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    x, y, z = g.x - a[0], g.y - a[1], g.z - a[2]
    t = np.clip((x * d[0] + y * d[1] + z * d[2]) / d.dot(d), 0, 1)
    return np.sqrt(((x - t * d[0]) / flat[0]) ** 2 + ((y - t * d[1]) / flat[1]) ** 2 + ((z - t * d[2]) / flat[2]) ** 2) - (r0 + (r1 - r0) * t)


def poly2(u, v, P):
    """Signed distance to a closed outline in the u, v plane."""
    P = np.array(P, float)
    d = np.full(np.broadcast(u, v).shape, 1e9, F)
    s = np.ones_like(d)
    for i in range(len(P)):
        a, b = P[i], P[i - 1]
        e = b - a
        wu, wv = u - a[0], v - a[1]
        t = np.clip((wu * e[0] + wv * e[1]) / e.dot(e), 0, 1)
        d = np.minimum(d, (wu - e[0] * t) ** 2 + (wv - e[1] * t) ** 2)
        c0, c1, c2 = v >= a[1], v < b[1], e[0] * wv > e[1] * wu
        s = np.where((c0 & c1 & c2) | (~c0 & ~c1 & ~c2), -s, s)
    return (s * np.sqrt(d)).astype(F)


def both(a, b, r=0.0):
    """Where a and b overlap, with a rounded edge."""
    if r <= 0:
        return np.maximum(a, b)
    a, b = a + r, b + r
    return np.minimum(np.maximum(a, b), 0) + np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2) - r


def cut(a, b):
    return np.maximum(a, -b)


def step(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


# ---- Scene helpers ----
def link(o):
    bpy.context.scene.collection.objects.link(o)
    return o


def only(*objs):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[-1]


def smooth(o, on=True):
    o.data.polygons.foreach_set('use_smooth', [on] * len(o.data.polygons))


def soft(o, angle=35):
    only(o)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))


def apply(o):
    only(o)
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def copy(o, name=None):
    c = link(o.copy())
    c.data = o.data.copy()
    if name:
        c.name = name
    return c


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def thin(o, n):
    """A light copy of a dense shape, with about n triangles."""
    c = copy(o)
    if tris(c) > n:
        c.modifiers.new('d', 'DECIMATE').ratio = n / tris(c)
        apply(c)
    return c


def join(objs, name):
    only(*objs)
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = name
    only(o)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


def prim(kind, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), bevel=0, seg=2, **k):
    getattr(bpy.ops.mesh, 'primitive_' + kind + '_add')(location=loc, rotation=rot, **k)
    o = bpy.context.object
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        m = o.modifiers.new('b', 'BEVEL')
        m.width, m.segments, m.limit_method = bevel, seg, 'ANGLE'
        apply(o)
    soft(o)
    o.data.materials.clear()
    o.data.materials.append(mat)
    return o


def cube(mat, c, h, rot=(0, 0, 0), bevel=0.01, seg=1):
    return prim('cube', mat, c, rot, h, bevel, seg, size=2)


def tube(mat, a, b, r, n=10, r2=None):
    a, b = Vector(a), Vector(b)
    d = b - a
    o = prim('cone', mat, (a + b) / 2, vertices=n, radius1=r, radius2=r if r2 is None else r2, depth=d.length)
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    return o


def lathe(mat, pts, n, name='lathe'):
    """Spins (radius, x) points around the x axis."""
    m = len(pts)
    v = [(x, r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n) for r, x in pts]
    f = [(i * m + j, (i + 1) % n * m + j, (i + 1) % n * m + j + 1, i * m + j + 1) for i in range(n) for j in range(m - 1)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    me.update()
    o = link(bpy.data.objects.new(name, me))
    only(o)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=1e-5)
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    me.materials.append(mat)
    soft(o)
    return o


# ---- Materials ----
def rgb(h):
    h = h.lstrip('#')
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(q / 12.92 if q <= 0.04045 else ((q + 0.055) / 1.055) ** 2.4 for q in c) + (1,)


class Mat:
    """A short way to write shader nodes: the methods return sockets."""

    def __init__(s, name):
        s.m = bpy.data.materials.new(name)
        s.m.use_nodes = True
        s.t = s.m.node_tree
        s.t.nodes.clear()
        s.out = s.t.nodes.new('ShaderNodeOutputMaterial')
        s.p = s.t.nodes.new('ShaderNodeBsdfPrincipled')
        s.t.links.new(s.p.outputs[0], s.out.inputs[0])
        s.pos = s.node('ShaderNodeNewGeometry').outputs

    def node(s, kind, **k):
        n = s.t.nodes.new(kind)
        for a, b in k.items():
            setattr(n, a, b)
        return n

    def put(s, v, sock):
        if isinstance(v, bpy.types.NodeSocket):
            s.t.links.new(v, sock)
        else:
            sock.default_value = rgb(v) if isinstance(v, str) else v

    def place(s, stretch, seed):
        m = s.node('ShaderNodeMapping')
        s.put(s.pos['Position'], m.inputs[0])
        m.inputs['Scale'].default_value = stretch
        m.inputs['Location'].default_value = (seed * 3.7, seed * 1.3, seed * 7.1)
        return m.outputs[0]

    def noise(s, scale, detail=5, rough=0.55, stretch=(1, 1, 1), warp=0, seed=0):
        n = s.node('ShaderNodeTexNoise')
        s.put(s.place(stretch, seed), n.inputs['Vector'])
        for k, v in (('Scale', scale), ('Detail', detail), ('Roughness', rough), ('Distortion', warp)):
            n.inputs[k].default_value = v
        return n.outputs[0]

    def cells(s, scale, stretch=(1, 1, 1), feature='F1', out='Distance', seed=0):
        n = s.node('ShaderNodeTexVoronoi', feature=feature)
        s.put(s.place(stretch, seed), n.inputs['Vector'])
        n.inputs['Scale'].default_value = scale
        return n.outputs[out]

    def ramp(s, v, a, b, lo=0.0, hi=1.0):
        if a > b:
            a, b, lo, hi = b, a, hi, lo
        n = s.node('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        for i, q in enumerate((v, a, b, lo, hi)):
            s.put(q, n.inputs[i])
        return n.outputs[0]

    def math(s, op, a, b=0.0):
        n = s.node('ShaderNodeMath', operation=op)
        s.put(a, n.inputs[0])
        s.put(b, n.inputs[1])
        return n.outputs[0]

    def add(s, *v):
        r = v[0]
        for q in v[1:]:
            r = s.math('ADD', r, q)
        return r

    def mul(s, *v):
        r = v[0]
        for q in v[1:]:
            r = s.math('MULTIPLY', r, q)
        return r

    def mix(s, f, a, b):
        n = s.node('ShaderNodeMix', data_type='RGBA')
        s.put(f, n.inputs[0])
        s.put(a, n.inputs[6])
        s.put(b, n.inputs[7])
        return n.outputs[2]

    def axis(s, what='Position', i=2):
        n = s.node('ShaderNodeSeparateXYZ')
        s.put(s.pos[what], n.inputs[0])
        return n.outputs[i]

    def ao(s, dist=0.1):
        n = s.node('ShaderNodeAmbientOcclusion', samples=8)
        n.inputs['Distance'].default_value = dist
        return n.outputs['AO']

    def done(s, col, rough=0.8, metal=0.0, bump=None, strength=0.3, dist=0.005):
        s.put(col, s.p.inputs['Base Color'])
        s.put(rough, s.p.inputs['Roughness'])
        s.put(metal, s.p.inputs['Metallic'])
        if bump is not None:
            b = s.node('ShaderNodeBump')
            b.inputs['Strength'].default_value, b.inputs['Distance'].default_value = strength, dist
            s.put(bump, b.inputs['Height'])
            s.put(b.outputs[0], s.p.inputs['Normal'])
        return s.m


# ---- Baking and export ----
def gpu():
    p = bpy.context.preferences.addons['cycles'].preferences
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    for t in ('OPTIX', 'CUDA'):
        p.compute_device_type = t
        p.refresh_devices()
        for d in p.devices:
            d.use = d.type == t
        if any(d.use for d in p.devices):
            sc.cycles.device = 'GPU'
            return


def unwrap(o, margin=0.003, angle=55):
    only(o)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=0.3)
    bpy.ops.object.mode_set(mode='OBJECT')


def bake(high, low, size, ext=0.02, reach=0.05, ao_dist=0.5, ao_mix=0.85, fair=()):
    """Paints the dense shape's colour, dents and shade onto the light one, as one material with three pictures. fair: materials that take only a third of the shade"""
    sc = bpy.context.scene
    gpu()
    b = sc.render.bake
    b.use_selected_to_active = True
    b.cage_extrusion, b.max_ray_distance, b.margin = ext, reach, max(4, size // 128)
    sc.world = sc.world or bpy.data.worlds.new('w')
    sc.world.light_settings.distance = ao_dist
    m = bpy.data.materials.new(low.name)
    m.use_nodes = True
    low.data.polygons.foreach_set('material_index', [0] * len(low.data.polygons))
    low.data.materials.clear()
    low.data.materials.append(m)
    t = m.node_tree
    n = t.nodes.new('ShaderNodeTexImage')
    t.nodes.active = n
    px = {}

    def shot(name, kind, samples):
        im = bpy.data.images.new('bake', size, size, float_buffer=True, is_data=True)
        n.image = im
        sc.cycles.samples = samples
        only(high, low)
        bpy.ops.object.bake(type=kind)
        a = np.empty(size * size * 4, F)
        im.pixels.foreach_get(a)
        px[name] = a.reshape(size, size, 4)
        n.image = None
        bpy.data.images.remove(im)

    shot('normal', 'NORMAL', 16)
    shot('ao', 'AO', 96)
    shot('rough', 'ROUGHNESS', 8)
    # colour and metal go through emission, so nothing about the light gets in
    swap = []
    for q in {q for q in high.data.materials if q}:
        tr = q.node_tree
        p = next(x for x in tr.nodes if x.type == 'BSDF_PRINCIPLED')
        out = next(x for x in tr.nodes if x.type == 'OUTPUT_MATERIAL')
        e = tr.nodes.new('ShaderNodeEmission')
        tr.links.new(e.outputs[0], out.inputs[0])
        swap.append((tr, p, out, e))
    for name, sock in (('color', 'Base Color'), ('metal', 'Metallic')):
        for tr, p, out, e in swap:
            for l in list(e.inputs[0].links):
                tr.links.remove(l)
            i = p.inputs[sock]
            if i.links:
                tr.links.new(i.links[0].from_socket, e.inputs[0])
            else:
                v = i.default_value
                e.inputs[0].default_value = tuple(v) if sock == 'Base Color' else (v, v, v, 1)
        shot(name, 'EMIT', 16)
    if fair:
        for q in {q for q in high.data.materials if q}:
            e = next(x for x in q.node_tree.nodes if x.type == 'EMISSION')
            for l in list(e.inputs[0].links):
                q.node_tree.links.remove(l)
            v = float(q.name.split('.')[0] in fair)
            e.inputs[0].default_value = (v, v, v, 1)
        shot('fair', 'EMIT', 4)
        ao_mix = ao_mix * (1 - 0.65 * px.pop('fair')[..., :1])
    for tr, p, out, e in swap:
        tr.links.new(p.outputs[0], out.inputs[0])
        tr.nodes.remove(e)

    def image(name, a, srgb):
        im = bpy.data.images.new(low.name + '_' + name, size, size, is_data=not srgb)
        a = np.clip(a, 0, 1).astype(F)
        a[..., 3] = 1
        im.pixels.foreach_set(a.ravel())
        im.update()
        im.pack()
        return im

    lin, ao = px['color'], px['ao'][..., :1]
    # the shade in the corners goes into the colour, because the browser game turns its own corner shade off on slower machines
    lin[..., :3] *= 1 - ao_mix * (1 - ao)
    srgb = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.maximum(lin, 1e-9) ** (1 / 2.4) - 0.055)
    t.nodes.remove(n)
    p = next(x for x in t.nodes if x.type == 'BSDF_PRINCIPLED')

    def pic(im):
        i = t.nodes.new('ShaderNodeTexImage')
        i.image = im
        return i.outputs[0]

    t.links.new(pic(image('color', srgb, True)), p.inputs['Base Color'])
    sp = t.nodes.new('ShaderNodeSeparateColor')
    orm = np.concatenate([ao, px['rough'][..., :1], px['metal'][..., :1], np.ones_like(ao)], -1)
    t.links.new(pic(image('orm', orm, False)), sp.inputs[0])
    t.links.new(sp.outputs[1], p.inputs['Roughness'])
    t.links.new(sp.outputs[2], p.inputs['Metallic'])
    nm = t.nodes.new('ShaderNodeNormalMap')
    t.links.new(pic(image('normal', px['normal'], False)), nm.inputs['Color'])
    t.links.new(nm.outputs[0], p.inputs['Normal'])
    return m


def stage(target, dist, az=35, el=22, res=(1100, 800), path='shot.png', lens=50, samples=48):
    """A plain studio picture, for checking the model."""
    sc = bpy.context.scene
    gpu()
    if 'stage' not in bpy.data.objects:
        sc.world = sc.world or bpy.data.worlds.new('w')
        sc.world.use_nodes = True
        bg = next(x for x in sc.world.node_tree.nodes if x.type == 'BACKGROUND')
        bg.inputs[0].default_value, bg.inputs[1].default_value = (0.5, 0.56, 0.62, 1), 0.6
        L = bpy.data.lights.new('stagesun', 'SUN')
        L.energy, L.angle, L.color = 3.2, 0.03, (1, 0.93, 0.82)
        link(bpy.data.objects.new('stagesun', L)).rotation_euler = (math.radians(48), 0, math.radians(100))
        me = bpy.data.meshes.new('stage')
        me.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)])
        link(bpy.data.objects.new('stage', me))
        k = Mat('stage')
        me.materials.append(k.done(k.mix(k.noise(6), '#5d5346', '#75695a'), 0.95))
        sc.camera = link(bpy.data.objects.new('stagecam', bpy.data.cameras.new('stagecam')))
    c = sc.camera
    a, e = math.radians(az), math.radians(el)
    t = Vector(target)
    c.location = t + Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))) * dist
    c.rotation_euler = (t - c.location).to_track_quat('-Z', 'Y').to_euler()
    c.data.lens = lens
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.cycles.samples, sc.cycles.use_denoising = samples, True
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def glb(path, objs, size, quality=88, kind='JPEG', **k):
    """size: the pictures are shrunk to this first, and the shine and small dent pictures to half of it."""
    for im in bpy.data.images:
        n = size // 2 if '_orm' in im.name or ('_normal' in im.name and size < 2048) else size
        if im.size[0] > n:
            im.scale(n, n)
    only(*objs)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_image_format=kind, export_image_quality=quality, export_yup=True, **k
    )
    print('GLB', path, os.path.getsize(path) // 1024, 'KB')


def out_dir():
    d = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
    os.makedirs(d, exist_ok=True)
    return d


def fresh():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
