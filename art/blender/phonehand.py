"""The hand that brings up the phone when the story begins, rendered with light paths in Cycles, for game/waterfall.js.
Run: blender -b --factory-startup -P art/blender/phonehand.py -- <folder> <man|woman> <skin color> <sleeve color> <name> [draft]
Writes <name>.png with a clear background and a hole where the phone's screen is, and phone.json, the corners of the screen
in the picture, 0 to 1 from the top left. The game draws the screen itself, behind the hole."""
import json
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from bpy_extras.object_utils import world_to_camera_view

OUT = out_dir()
ARGS = sys.argv[sys.argv.index('--') + 2 :]
SEX, SKIN, SLEEVE, NAME = ARGS[:4]
DRAFT = 'draft' in ARGS
LADY = SEX == 'woman'
fresh()
SC = bpy.context.scene

# Everything is in centimetres. The phone stands along z with its screen toward -y; the palm is behind it
W, H, D = 3.62, 7.55, 0.4  # half sizes
T = 0.86 if LADY else 1.0  # how thick the fingers are


def rounded(g, w, h, d, r, e, y=0.0):
    """A slab with round corners seen from the front (r) and soft edges (e)."""
    qx, qz = np.abs(g.x) - (w - r), np.abs(g.z) - (h - r)
    f = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qz, 0) ** 2) + np.minimum(np.maximum(qx, qz), 0) - r
    return both(f, np.abs(g.y - y) - d, e)


# ---- The phone ----
def metal():
    m = Mat('metal')
    return m.done('#2a2c2f', m.ramp(m.noise(3, 5), 0.3, 0.7, 0.24, 0.36), 0.9)


g = Grid((-4.2, -1, -8.2), (4.2, 1, 8.2), 0.035)
body = rounded(g, W, H, D, 1.02, 0.17)
for z, h in ((2.6, 0.75), (0.75, 0.75)):  # buttons on the left side
    body = np.minimum(body, box(g, (-W - 0.0, 0.0, z), (0.05, 0.1, h), 0.05))
body = np.minimum(body, box(g, (W, 0.0, 1.8), (0.05, 0.1, 1.0), 0.05))
g.mesh(body, 'body', metal())
FACE = Mat('face')
FACE = FACE.done('#020203', 0.05)
g2 = Grid((-4, -0.6, -8), (4, -0.2, 8), 0.03)
g2.mesh(rounded(g2, W - 0.09, H - 0.09, 0.06, 0.94, 0.05, -0.385), 'face', FACE)
# the lit part: seen as a hole
SW, SH, SR = W - 0.26, H - 0.26, 0.8


def slab(name, w, h, r, y, mat):
    pts = []
    for cx, cz, a0 in ((w - r, h - r, 0), (-w + r, h - r, 90), (-w + r, -h + r, 180), (w - r, -h + r, 270)):
        pts += [(cx + r * math.cos(math.radians(a0 + i * 5)), y, cz + r * math.sin(math.radians(a0 + i * 5))) for i in range(19)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(pts, [], [tuple(range(len(pts)))])
    o = link(bpy.data.objects.new(name, me))
    me.materials.append(mat)
    return o


HOLE = Mat('hole')
n = HOLE.node('ShaderNodeHoldout')
HOLE.t.links.new(n.outputs[0], HOLE.out.inputs[0])
slab('hole', SW, SH, SR, -0.452, HOLE.m)

# ---- The hand: a right hand. Palm behind, thumb up the right edge, fingertips round the left one ----
g = Grid((-7.2, -3.2, -17.5), (7.4, 6.4, 6.2), 0.075 if DRAFT else 0.05)


def chain(pts, radii, flat=(1, 1, 1)):
    d = None
    for i in range(len(pts) - 1):
        q = limb(g, pts[i], pts[i + 1], radii[i], radii[i + 1], flat)
        d = q if d is None else smin(d, q, 0.22)
    return d


def swell(d, at, r, k=0.35):
    return smin(d, ball(g, at, (r, r, r)), k)


BONES = []  # joints, for the creases, the redness and the hair
# fingers: knuckle, middle joint, last joint, tip. They pass behind the phone and come round its left edge
FINGERS = [
    ((2.2, 2.7, 1.0), (-2.6, 2.5, 2.3), (-4.72, 0.62, 3.15), (-3.35, -1.02, 3.85), 0.79),
    ((1.7, 3.0, -0.9), (-3.0, 2.7, 0.3), (-4.98, 0.66, 1.1), (-3.12, -1.1, 1.75), 0.83),
    ((1.4, 2.9, -2.9), (-2.9, 2.65, -1.75), (-4.86, 0.62, -1.0), (-3.2, -1.05, -0.5), 0.78),
    ((1.2, 2.5, -4.8), (-2.4, 2.35, -3.8), (-4.5, 0.55, -3.05), (-3.5, -0.9, -2.7), 0.67),
]
hand = None
for a, b, c, d_, r in FINGERS:
    r *= T
    f = chain([a, b, c, d_], [r * 1.16, r * 1.06, r * 0.96, r * 0.8])
    f = swell(f, b, r * 1.07)
    f = swell(f, c, r * 0.985, 0.2)
    # the pad of the fingertip, pressed on the edge of the phone
    v = Vector(d_) - Vector(c)
    f = smin(f, ball(g, Vector(d_) - v.normalized() * 0.25, (r * 0.84, r * 0.82, r * 0.88)), 0.3)
    BONES += [(b, r), (c, r)]
    hand = f if hand is None else smin(hand, f, 0.2)
# palm and the ball of the thumb
palm = chain([(1.9, 2.75, 0.2), (1.8, 2.7, -8.4)], [1.55 * T, 1.75 * T], (1.7, 0.78, 1))
palm = smin(palm, ball(g, (3.15, 1.75, -5.0), (1.55 * T, 1.6 * T, 3.0), (0.12, 0.05, -0.18)), 0.9)
palm = smin(palm, ball(g, (0.1, 2.4, -6.3), (1.6 * T, 1.35 * T, 2.7)), 0.9)
hand = smin(hand, palm, 0.8)
# the thumb: bent, lying along the right edge with its tip over the glass
TH = [(3.4, 1.7, -5.0), (4.85, 0.55, -1.7), (4.55, -0.85, 1.0), (3.45, -1.27, 2.95)]
tr = [1.45 * T, 1.03 * T, 0.96 * T, 0.76 * T]
thumb = chain(TH, tr)
thumb = swell(thumb, TH[1], 1.08 * T)
thumb = swell(thumb, TH[2], 1.0 * T, 0.25)
tv = (Vector(TH[3]) - Vector(TH[2])).normalized()
thumb = smin(thumb, ball(g, Vector(TH[2]).lerp(Vector(TH[3]), 0.62) + Vector((0, 0.04, 0)), (0.98 * T, 0.8 * T, 1.15 * T), (0, math.atan2(tv.x, tv.z), 0)), 0.3)
hand = smin(hand, thumb, 0.75)
# wrist
hand = smin(hand, chain([(1.7, 2.7, -8.2), (2.5, 3.5, -17)], [2.35 * T, 2.45 * T], (1.12, 0.8, 1)), 1.4)
# flattened where it presses on the phone
gap = rounded(g, W + 0.02, H, D + 0.02, 1.02, 0.17)
hand = smax(hand, -gap, 0.12)


# creases at the joints
def crease(d, at, ax, r, depth, wide):
    ax = np.array(Vector(ax).normalized())
    s = (g.x - at[0]) * ax[0] + (g.y - at[1]) * ax[1] + (g.z - at[2]) * ax[2]
    rr = np.sqrt((g.x - at[0]) ** 2 + (g.y - at[1]) ** 2 + (g.z - at[2]) ** 2)
    return d + depth * np.exp(-((s / wide) ** 2)) * step(r * 2.1, r * 1.2, rr)


wig = 0.06 * np.sin(g.x * 5 + g.y * 3)
for a, b, c, d_, r in FINGERS:
    ax = (Vector(d_) - Vector(b)).normalized()
    for o, k in ((0.0, 0.05), (0.2, 0.03), (-0.19, 0.032)):
        hand = crease(hand, Vector(c) + ax * o, ax, r, k, 0.045)
ax = (Vector(TH[3]) - Vector(TH[1])).normalized()
for o, k in ((0.0, 0.055), (0.2, 0.04), (-0.2, 0.042), (0.38, 0.02), (-0.4, 0.024)):
    hand = crease(hand, Vector(TH[2]) + ax * o, ax, 0.96, k, 0.05)


# nails: a shallow bed cut in the thumb, and the nail laid in it
def frame(at, up, out):
    """Axes of a nail: up along the finger, out of the finger."""
    u = Vector(up).normalized()
    o = Vector(out)
    o = (o - u * o.dot(u)).normalized()
    s = u.cross(o)
    dx, dy, dz = g.x - at[0], g.y - at[1], g.z - at[2]
    return [dx * q[0] + dy * q[1] + dz * q[2] for q in (s, u, o)]


def nail(d, at, up, out, w, h, r, long=0.0):
    a, b, c = frame(at, up, out)
    q = np.maximum(np.abs(a) / w, 0) ** 3 + np.abs(b / np.where(b > 0, h + long, h)) ** 3
    shape = (q ** (1 / 3) - 1) * w
    # it follows the skin, a little flatter than it, and stands clear of it only at the free end
    lift = 0.012 + 0.05 * step(0.45 * h, h + long, b)
    front = -(c + 0.45 * r)
    sheet = both(both(shape, front, 0), np.abs(WAS - lift + 0.03) - 0.06, 0.018)
    d = d + 0.1 * step(0.03, -0.06, shape) * step(-0.5 * r, -0.2 * r, c)  # the skin lies lower under the nail
    d = d + 0.05 * np.exp(-((shape / 0.055) ** 2)) * step(-0.5 * r, -0.2 * r, c) * step(h * 1.2, h * 0.6, b)
    return d, sheet


def surface(p, out):
    """Where the skin is, going outward from p."""
    p, o = Vector(p), Vector(out).normalized()
    for i in range(200):
        q = p + o * (i * 0.01)
        k = [int(round((q[j] - g.lo[j]) / g.vox)) for j in range(3)]
        if WAS[k[0], k[1], k[2]] >= 0:
            break
    return q


WAS = hand.copy()
long = 0.14 if LADY else 0.0
a, b = Vector(TH[2]), Vector(TH[3])
out = (0.5, -0.86, 0.1)
hand, nails = nail(hand, surface(a.lerp(b, 1.0), out), b - a, out, 0.6 * T, 0.66 * T, 0.8 * T, long)
for k0, b, c, d_, r in FINGERS:
    a, b = Vector(c), Vector(d_)
    out = (-0.52, -0.84, 0.14)
    hand, one = nail(hand, surface(a.lerp(b, 0.96), out), b - a, out, r * 0.64 * T, r * 0.72 * T, r * 0.85 * T, long)
    nails = np.minimum(nails, one)
skin_o = g.mesh(hand, 'hand')
nail_o = g.mesh(nails, 'nails')
for o in (skin_o, nail_o):
    s = o.modifiers.new('s', 'SMOOTH')
    s.factor, s.iterations = 0.5, 4 if o is skin_o else 2
    apply(o)
    smooth(o)


def near(m, pts, r0, r1):
    """1 near any of the points."""
    k = None
    for p in pts:
        n = m.node('ShaderNodeVectorMath', operation='DISTANCE')
        m.put(m.pos['Position'], n.inputs[0])
        n.inputs[1].default_value = p
        q = m.ramp(n.outputs['Value'], r1, r0)
        k = q if k is None else m.math('MAXIMUM', k, q)
    return k


m = Mat('skin')
base = Vector(rgb(SKIN)[:3])
c = m.mix(m.ramp(m.noise(0.8, 5), 0.3, 0.7), (*(base * 1.02), 1), (*(base * 1.3), 1))
c = m.mix(m.mul(m.ramp(m.noise(3.2, 6, 0.7), 0.52, 0.72), 0.35), c, (base.x * 1.02, base.y * 0.68, base.z * 0.6, 1))  # blotches
tips = [Vector(f[3]) for f in FINGERS] + [Vector(TH[3])]
c = m.mix(m.mul(near(m, tips, 0.5, 1.5), 0.42), c, (base.x * 1.0, base.y * 0.6, base.z * 0.55, 1))
joints = [Vector(f[2]) for f in FINGERS] + [Vector(TH[2]), Vector(TH[1])]
c = m.mix(m.mul(near(m, joints, 0.4, 1.2), 0.3), c, (base.x * 0.95, base.y * 0.62, base.z * 0.55, 1))
spots = m.ramp(m.cells(1.6, (1, 1, 1), 'F1', 'Distance', 3), 0.10, 0.04)
c = m.mix(m.mul(spots, 0.0 if LADY else 0.3), c, (*(base * 0.5), 1))
lines = m.cells(8.5, (1, 1, 1), 'DISTANCE_TO_EDGE', 'Distance')
fine = m.cells(21, (1, 1, 1), 'DISTANCE_TO_EDGE', 'Distance', 5)
bump = m.add(m.mul(m.ramp(lines, 0.0, 0.1), 0.7), m.mul(m.ramp(fine, 0.0, 0.12), 0.5), m.mul(m.noise(2.4, 5), 1.2))
m.p.inputs['Subsurface Weight'].default_value = 0.28
m.p.inputs['Subsurface Radius'].default_value = (1.0, 0.32, 0.16)
m.p.inputs['Subsurface Scale'].default_value = 0.42
m.p.inputs['Specular IOR Level'].default_value = 0.42
skin_o.data.materials.append(m.done(c, m.ramp(m.noise(5, 5), 0.3, 0.7, 0.42, 0.58), 0, bump, 0.22 if LADY else 0.34, 0.03))
q = Mat('nail')
q.p.inputs['Subsurface Weight'].default_value = 0.3
q.p.inputs['Subsurface Radius'].default_value = (0.6, 0.25, 0.18)
q.p.inputs['Subsurface Scale'].default_value = 0.2
q.p.inputs['Coat Weight'].default_value = 0.35 if LADY else 0.1
n = (min(1, base.x * 1.2), base.y * 0.98, base.z * 1.0, 1)
nail_o.data.materials.append(q.done(q.mix(q.mul(q.ramp(q.noise(6, 3), 0.4, 0.7), 0.18), n, '#dcb9a8'), 0.24, 0, q.noise(14, 2, stretch=(5, 5, 0.3)), 0.1, 0.01))

# ---- The sleeve ----
g = Grid((-4.2, -2.2, -34), (10.5, 12, -9.5), 0.11 if DRAFT else 0.08)
ang = np.arctan2(g.y - 3.6, g.x - 2.5)
wr = 0.16 * np.sin(g.z * 1.5 + 1.3 * np.sin(ang * 2)) + 0.12 * np.sin(g.z * 2.6 - 2.1 * np.sin(ang + 1) + 1)
wr = wr * step(-12.6, -15.5, g.z)
arm = limb(g, (2.1, 3.1, -11.2), (5.6, 6.4, -36), 3.55 * T, 5.0 * T, (1.06, 0.86, 1)) + wr
inner = limb(g, (1.9, 2.95, -8), (5.6, 6.4, -36), 3.05 * T, 4.6 * T, (1.06, 0.86, 1))
ax = Vector((3.5, 3.3, -24.8)).normalized()
s = (g.x - 2.1) * ax.x + (g.y - 3.1) * ax.y + (g.z + 11.2) * ax.z
arm = both(cut(arm, inner), -(s + 0.25), 0.12)
cuff = both(limb(g, (2.1, 3.1, -11.2), (5.6, 6.4, -36), 3.72 * T, 5.2 * T, (1.06, 0.86, 1)), both(-(s + 0.3), s - 2.6, 0.1), 0.14)
arm = np.minimum(arm, cut(cuff, inner))
for o in (2.35, 2.52):
    arm = arm + 0.05 * np.exp(-(((s - o) / 0.05) ** 2))
sl = g.mesh(arm, 'sleeve')
k = Mat('sleeve')
b1 = Vector(rgb(SLEEVE)[:3])
c = k.mix(k.ramp(k.noise(0.5, 5), 0.3, 0.7), (*(b1 * 0.8), 1), (*(b1 * 1.15), 1))
w1, w2 = k.noise(16, 1, stretch=(1, 1, 0.2)), k.noise(16, 1, stretch=(0.2, 0.2, 1), seed=2)
c = k.mix(k.mul(k.ramp(w1, 0.4, 0.62), 0.4), c, (*(b1 * 0.55), 1))
k.p.inputs['Sheen Weight'].default_value = 0.15
sl.data.materials.append(k.done(c, 0.95, 0, k.add(w1, w2), 0.55, 0.05))

# ---- Light: the lamp on the right, the television behind the phone, the window on the left, and the screen itself ----
SC.world = bpy.data.worlds.new('room')
SC.world.use_nodes = True
bg = next(x for x in SC.world.node_tree.nodes if x.type == 'BACKGROUND')
bg.inputs[0].default_value, bg.inputs[1].default_value = rgb('#b9a48c'), 0.16


def area(at, look, size, power, col, cam=False):
    L = bpy.data.lights.new('l', 'AREA')
    L.size, L.energy, L.color = size, power, rgb(col)[:3]
    o = link(bpy.data.objects.new('l', L))
    o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    return o


area((58, 30, 34), (0, 0, 0), 26, 52000, '#ffd3a6')
area((-60, 40, 26), (0, 0, 0), 40, 26000, '#b4cbf2')
area((-5, 90, 12), (0, 0, 0), 60, 15000, '#a9c4ff')
area((34, -70, 60), (0, 0, -2), 50, 62000, '#ffeedd')
E = Mat('screenlight')
E.p.inputs['Base Color'].default_value = (0, 0, 0, 1)
E.p.inputs['Emission Color'].default_value = rgb('#dfe8f5')
E.p.inputs['Emission Strength'].default_value = 1.1
lit = slab('lit', SW, SH, SR, -0.47, E.m)
lit.visible_camera = False

cam = bpy.data.cameras.new('cam')
SC.camera = link(bpy.data.objects.new('cam', cam))
SC.camera.location = (0.9, -40, 1.5)
SC.camera.rotation_euler = (Vector((0.7, 0, -4.2)) - SC.camera.location).to_track_quat('-Z', 'Y').to_euler()
cam.sensor_fit, cam.angle, cam.clip_end = 'VERTICAL', math.radians(36.5), 500
SC.render.resolution_x, SC.render.resolution_y = (560, 720) if DRAFT else (1260, 1620)
SC.render.film_transparent = True
gpu()
SC.cycles.samples, SC.cycles.use_denoising, SC.cycles.use_adaptive_sampling = (32 if DRAFT else 110), True, True
SC.cycles.adaptive_threshold, SC.cycles.max_bounces = 0.02, 6
SC.view_settings.view_transform, SC.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
SC.view_settings.exposure = 0.55
bpy.context.view_layer.update()
pts = [world_to_camera_view(SC, SC.camera, Vector((a * SW, -0.452, b * SH))) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
json.dump([[round(p.x, 5), round(1 - p.y, 5)] for p in pts], open(os.path.join(OUT, 'phone.json'), 'w'))
SC.render.image_settings.color_mode = 'RGBA'
SC.render.filepath = os.path.join(OUT, NAME + '.png')
bpy.ops.render.render(write_still=True)
