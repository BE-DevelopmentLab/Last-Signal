"""The animals of the valley: a white-tailed deer (its antlers are a piece of their own, so one model is both doe and buck), a farm dog and the patrol's shepherd.
They face -y and stand square. The game moves the bones (livingview.js). blender -b --factory-startup -P art/blender/animals.py -- <folder> <deer, farmdog or guarddog>
Add the word fast for a quick look without baking."""
import os, sys, math

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

OUT = out_dir()
NAME = next((a for a in sys.argv if a in ('deer', 'farmdog', 'guarddog')), 'deer')
FAST = 'fast' in sys.argv
DEER = NAME == 'deer'
fresh()

# Joints in metres on the left side (x > 0). Legs: top, middle, low, ankle, toe
WHO = {
    'deer': dict(
        fore=((0.085, -0.36, 0.76), (0.082, -0.28, 0.575), (0.074, -0.31, 0.335), (0.072, -0.3, 0.1), (0.072, -0.335, 0.03)),
        hind=((0.085, 0.37, 0.79), (0.108, 0.27, 0.59), (0.08, 0.49, 0.41), (0.078, 0.455, 0.11), (0.078, 0.42, 0.03)),
        chest=(0, -0.24, 0.73), belly=(0, 0.08, 0.735), rump=(0, 0.33, 0.8), neck=(0, -0.42, 0.84), poll=(0, -0.64, 1.19), nose=(0, -0.875, 1.075),
        tail=((0, 0.5, 0.83), (0, 0.575, 0.62)), fine=0.0045, tris=5200, px=1024,
    ),
    'farmdog': dict(
        fore=((0.075, -0.24, 0.42), (0.074, -0.17, 0.31), (0.07, -0.19, 0.16), (0.07, -0.195, 0.06), (0.07, -0.235, 0.026)),
        hind=((0.07, 0.24, 0.43), (0.088, 0.18, 0.3), (0.076, 0.315, 0.175), (0.074, 0.3, 0.06), (0.074, 0.262, 0.026)),
        chest=(0, -0.16, 0.42), belly=(0, 0.06, 0.435), rump=(0, 0.21, 0.455), neck=(0, -0.27, 0.5), poll=(0, -0.375, 0.66), nose=(0, -0.565, 0.6),
        tail=((0, 0.31, 0.48), (0, 0.56, 0.5)), fine=0.0034, tris=4600, px=1024, floppy=True,
    ),
    'guarddog': dict(
        fore=((0.08, -0.29, 0.5), (0.078, -0.21, 0.36), (0.072, -0.235, 0.185), (0.072, -0.24, 0.065), (0.072, -0.285, 0.028)),
        hind=((0.075, 0.3, 0.47), (0.095, 0.23, 0.33), (0.08, 0.41, 0.19), (0.078, 0.39, 0.065), (0.078, 0.348, 0.028)),
        chest=(0, -0.19, 0.49), belly=(0, 0.08, 0.49), rump=(0, 0.26, 0.495), neck=(0, -0.31, 0.585), poll=(0, -0.425, 0.745), nose=(0, -0.64, 0.69),
        tail=((0, 0.38, 0.49), (0, 0.55, 0.24)), fine=0.0038, tris=4800, px=1024,
    ),
}[NAME]
S = (-1, 1)
k = WHO['chest'][2] / 0.73  # the dogs' thickness goes by their size


def at(p, s):
    return (p[0] * s, p[1], p[2])


def on(a, b, t):
    return tuple(p + (q - p) * t for p, q in zip(a, b))


# ---- Coats ----
def along(m, y0, y1):
    return m.ramp(m.axis('Position', 1), y0, y1)


def fur(m, base, dark, tips):
    """Hair: long thin streaks that lie back along the body, over softer patches."""
    c = m.mix(m.ramp(m.noise(7 / k, 4, 0.6), 0.32, 0.7), base, dark)
    hair = m.noise(260 / k, 3, 0.6, stretch=(1, 0.14, 0.4), warp=0.3)
    return m.mix(m.mul(m.ramp(hair, 0.42, 0.75), 0.42), c, tips), hair


def coat():
    m = Mat('coat')
    up, side, front = m.axis(), m.axis('Position', 0), m.axis('Position', 1)
    away = m.math('ABSOLUTE', side)
    low = m.axis('Normal', 2)
    if DEER:  # the gray-brown of late autumn, white below, on the throat and under the tail
        c, hair = fur(m, '#7a624a', '#5d4938', '#a18a6b')
        c = m.mix(m.mul(m.ramp(up, 0.83, 0.93), m.ramp(front, -0.38, -0.3), 0.55), c, '#43352a')  # darker along the back
        white = m.mul(m.ramp(low, -0.25, -0.75), m.ramp(up, 0.5, 0.58), m.ramp(front, -0.3, -0.12))  # belly
        white = m.math('MAXIMUM', white, m.mul(m.ramp(front, 0.462, 0.5), m.ramp(away, 0.085, 0.045), m.ramp(up, 0.56, 0.66), m.ramp(up, 0.85, 0.8)))  # rump
        white = m.math('MAXIMUM', white, m.mul(m.ramp(front, -0.52, -0.56), m.ramp(low, -0.1, -0.5), m.ramp(up, 0.98, 1.02)))  # throat and chin
        white = m.math('MAXIMUM', white, m.mul(m.ramp(away, 0.066, 0.05), m.ramp(up, 0.66, 0.6), m.ramp(up, 0.4, 0.48)))  # inside the legs
        c = m.mix(m.mul(white, 0.92), c, '#cfc4b0')
        c = m.mix(m.mul(m.ramp(front, -0.835, -0.862), m.ramp(up, 1.03, 1.06)), c, '#17130f')  # nose
        c = m.mix(m.mul(m.ramp(front, -0.805, -0.825), m.ramp(front, -0.85, -0.835), m.ramp(up, 1.0, 1.03), 0.75), c, '#c6bba8')  # the pale ring behind it
        c = m.mix(m.ramp(up, 0.062, 0.05), c, '#1a1612')  # hooves
    elif NAME == 'farmdog':  # a brown and white hound cross
        c, hair = fur(m, '#6d4c33', '#4d3422', '#916c49')
        c = m.mix(m.mul(m.ramp(up, 0.47, 0.54), m.ramp(front, -0.26, -0.18), 0.85), c, '#2c211a')  # saddle
        patch = m.ramp(m.noise(4.2, 1, 0.4, seed=6), 0.56, 0.585)
        white = m.math('MAXIMUM', m.ramp(up, 0.23, 0.2), m.mul(m.ramp(low, 0.05, -0.45), m.ramp(up, 0.5, 0.44)))
        white = m.math('MAXIMUM', white, m.mul(m.ramp(front, -0.24, -0.29), m.ramp(up, 0.56, 0.5)))  # bib
        white = m.math('MAXIMUM', white, m.mul(m.ramp(away, 0.017, 0.009), m.ramp(front, -0.4, -0.43)))  # blaze
        white = m.math('MAXIMUM', white, m.ramp(front, -0.49, -0.52))
        white = m.math('MAXIMUM', white, m.ramp(front, 0.5, 0.52))
        white = m.math('MAXIMUM', white, m.mul(patch, m.ramp(up, 0.4, 0.36)))
        c = m.mix(m.mul(white, 0.94), c, '#c9bda8')
        c = m.mix(m.mul(m.ramp(front, -0.553, -0.566), m.ramp(up, 0.588, 0.6)), c, '#15110f')
    else:  # black and tan
        c, hair = fur(m, '#7d6243', '#5e4830', '#9c8159')
        saddle = m.mul(m.ramp(up, 0.45, 0.53), m.ramp(front, -0.4, -0.3))
        saddle = m.math('MAXIMUM', saddle, m.mul(m.ramp(front, 0.36, 0.42), m.ramp(away, 0.075, 0.06), 0.8))  # tail
        edge = m.ramp(m.add(saddle, m.mul(m.noise(16, 3, 0.6, seed=4), 0.5), -0.25), 0.35, 0.6)
        c = m.mix(m.mul(edge, 0.94), c, '#110f0d')
        c = m.mix(m.mul(m.ramp(front, -0.52, -0.575), 0.9), c, '#1b1613')  # the dark mask
        c = m.mix(m.mul(m.ramp(up, 0.8, 0.84), 0.8), c, '#241c17')  # ears
    if DEER:  # the tail is brown on top and white below, so that a raised one flashes
        c = m.mix(m.mul(m.ramp(front, 0.52, 0.535), m.ramp(m.axis('Normal', 1), 0.1, 0.4)), c, '#5d4938')
    c = m.mix(m.mul(m.ramp(m.noise(5 / k, 4, 0.6, seed=2), 0.5, 0.75), m.ramp(up, 0.4 * k, 0.1 * k), 0.35), c, '#54452f')  # mud on the legs
    return m.done(c, 0.88, 0, hair, 0.35, 0.0025)


COAT = coat()


def plain(name, col, rough):
    m = Mat(name)
    return m.done(col, rough)


EYE = plain('eye', '#0d0907', 0.12)

# ---- Shape ----
V = WHO['fine']
C, B, R, N, H, T = (WHO[q] for q in ('chest', 'belly', 'rump', 'neck', 'poll', 'nose'))
g = Grid((-0.24 * max(k, 0.8), T[1] - 0.05, -0.004), (0.24 * max(k, 0.8), WHO['tail'][1][1] + 0.06, H[2] + {'deer': 0.21, 'farmdog': 0.07, 'guarddog': 0.17}[NAME]), V)
W = 1.0 if DEER else 0.98
d = ball(g, C, (0.128 * k * W, 0.27 * k, 0.182 * k), (0.12, 0, 0))
d = smin(d, ball(g, B, (0.133 * k * W, 0.31 * k, 0.158 * k if DEER else 0.15 * k)), 0.07 * k)
d = smin(d, ball(g, R, (0.118 * k * W, 0.185 * k, 0.15 * k)), 0.08 * k)
# neck: thick where it leaves the chest, with the throat drawn in
d = smin(d, limb(g, on(C, N, 0.55), N, 0.13 * k, 0.106 * k, (0.8, 1, 1.05)), 0.07 * k)
d = smin(d, limb(g, N, H, (0.098 if DEER else 0.142) * k, (0.056 if DEER else 0.108) * k, (0.84, 1, 1)), 0.05 * k)
# skull, muzzle, cheeks and brow
hk = 1 if DEER else k * 1.4
mid = on(H, T, 0.42)
head = ball(g, on(H, T, 0.12), (0.055 * hk, 0.082 * hk, 0.06 * hk), (0.35, 0, 0))
tip = 0.024 * hk if DEER else 0.026 * hk
head = smin(head, limb(g, on(H, T, 0.2), on(T, H, 0.1), 0.05 * hk, tip, (0.88, 1, 1)), 0.03 * hk)
head = smin(head, ball(g, (0, mid[1] + 0.02 * hk, mid[2] - 0.024 * hk), (0.036 * hk, 0.075 * hk, 0.036 * hk), (0.45, 0, 0)), 0.025 * hk)  # jaw
head = smin(head, ball(g, (T[0], T[1] + 0.018 * hk, T[2] + 0.004 * hk), (0.021 * hk, 0.019 * hk, 0.02 * hk)), 0.012 * hk)
for s in S:
    e = on(H, T, 0.36 if DEER else 0.34)
    head = smin(head, ball(g, (s * 0.034 * hk, e[1], e[2] + 0.03 * hk), (0.018 * hk, 0.026 * hk, 0.014 * hk)), 0.016 * hk)
    head = smax(head, -ball(g, (s * 0.011 * hk, T[1] + 0.002 * hk, T[2] + 0.006 * hk), (0.0055 * hk, 0.01 * hk, 0.0065 * hk)), 0.004 * hk)
d = smin(d, head, 0.03 * k)
line = np.abs(g.z - (mid[2] - 0.028 * hk + (g.y - mid[1]) * (0.51 if DEER else 0.33))) - 0.0016 * hk  # the mouth
d = smax(d, -np.maximum(np.maximum(line, g.y - on(H, T, 0.55)[1]), -(np.abs(g.x) - 0.0)), 0.004 * hk)
r = (lambda *q: [x * k for x in q]) if DEER else (lambda *q: [x * k * 1.18 for x in q])
for s in S:
    a, b, c, e, f = (at(p, s) for p in WHO['fore'])
    leg = smin(ball(g, on(a, b, 0.25), r(0.05, 0.095, 0.135)), limb(g, on(a, b, 0.5), b, *r(0.062, 0.046)), 0.05 * k)
    leg = smin(leg, limb(g, b, c, *r(0.043, 0.0235)), 0.03 * k)
    leg = smin(leg, ball(g, c, r(0.024, 0.027, 0.034)), 0.015 * k)
    leg = smin(leg, limb(g, c, e, *r(0.0205, 0.0165)), 0.015 * k)
    leg = smin(leg, limb(g, e, f, *r(0.021, 0.019)), 0.01 * k)
    d = smin(d, leg, 0.035 * k)
    a, b, c, e, f = (at(p, s) for p in WHO['hind'])
    leg = smin(ball(g, on(a, b, 0.35), r(0.062, 0.12, 0.17), (-0.35, 0, 0)), limb(g, on(a, b, 0.6), b, *r(0.085, 0.066), (0.75, 1, 1)), 0.05 * k)
    leg = smin(leg, limb(g, b, c, *r(0.062, 0.025), (0.8, 1.1, 1)), 0.035 * k)
    leg = smin(leg, ball(g, (c[0], c[1] + 0.006 * k, c[2] + 0.008 * k), r(0.022, 0.03, 0.036)), 0.014 * k)
    leg = smin(leg, limb(g, c, e, *r(0.0225, 0.0175)), 0.015 * k)
    leg = smin(leg, limb(g, e, f, *r(0.022, 0.0195)), 0.01 * k)
    d = smin(d, leg, 0.035 * k)
    for q in (WHO['fore'], WHO['hind']):
        f = at(q[4], s)
        if DEER:  # a split hoof
            h = both(limb(g, (f[0], f[1] + 0.012, 0.055), (f[0], f[1] - 0.012, 0.012), 0.021, 0.027), -g.z, 0.004)
            h = smax(h, -box(g, (f[0], f[1] - 0.03, 0.02), (0.0022, 0.03, 0.05)), 0.003)
        else:  # a paw with toes
            h = both(ball(g, (f[0], f[1] - 0.004, 0.021 * k * 1.4), (0.031 * k * 1.35, 0.045 * k * 1.35, 0.026 * k * 1.35)), -g.z, 0.004)
            for t in (-1.5, -0.5, 0.5, 1.5):
                h = smin(h, ball(g, (f[0] + t * 0.0165 * k * 1.3, f[1] - (0.043 - abs(t) * 0.007) * k * 1.3, 0.014 * k * 1.3), [0.0105 * k * 1.35, 0.02 * k * 1.35, 0.0135 * k * 1.35]), 0.006)
        d = smin(d, h, 0.012 * k)
# the tail
a, b = WHO['tail']
if DEER:
    d = smin(d, limb(g, a, b, 0.034, 0.018, (1.25, 0.6, 1)), 0.03)
elif NAME == 'farmdog':
    m_ = on(a, b, 0.5)
    d = smin(d, smin(limb(g, a, (0, m_[1], m_[2] + 0.02), 0.022, 0.017), limb(g, (0, m_[1], m_[2] + 0.02), (0, b[1], b[2] + 0.1), 0.017, 0.009), 0.02), 0.02)
else:
    m_ = (0, a[1] + 0.12, (a[2] + b[2]) / 2 + 0.03)
    d = smin(d, smin(limb(g, a, m_, 0.026, 0.037), limb(g, m_, b, 0.037, 0.014), 0.03), 0.025)
# ears
for s in S:
    if DEER:
        root, end = (s * 0.043, H[1] + 0.008, H[2] + 0.03), (s * 0.158, H[1] + 0.05, H[2] + 0.15)
    elif NAME == 'farmdog':
        root, end = (s * 0.055, H[1] + 0.0, H[2] + 0.028), (s * 0.088, H[1] - 0.02, H[2] - 0.085)
    else:
        root, end = (s * 0.045, H[1] + 0.012, H[2] + 0.03), (s * 0.062, H[1] - 0.005, H[2] + 0.145)
    root, end = np.array(root), np.array(end)
    u = (end - root) / np.linalg.norm(end - root)
    L = np.linalg.norm(end - root)
    face = np.array((s * 0.25, -1, 0.1)) if DEER else np.array((s, -0.15, 0.25)) if NAME == 'farmdog' else np.array((s * 0.45, -1, 0.0))
    face = face - u * face.dot(u)
    face /= np.linalg.norm(face)
    w = np.cross(u, face)
    x, y, z = g.x - root[0], g.y - root[1], g.z - root[2]
    p = x * u[0] + y * u[1] + z * u[2]
    q = x * w[0] + y * w[1] + z * w[2]
    n = x * face[0] + y * face[1] + z * face[2]
    t = np.clip(p / L, 0, 1)
    wide = {'deer': 0.042, 'farmdog': 0.043, 'guarddog': 0.036}[NAME] * (np.sin(np.pi * np.clip(t * 0.8 + 0.2, 0, 1)) ** 0.7 if NAME != 'guarddog' else (1 - t) ** 0.75 + 0.05)
    thick = 0.012 if DEER else 0.0115
    curl = (q / np.maximum(wide, 0.004)) ** 2 * {'deer': 0.016, 'farmdog': 0.006, 'guarddog': 0.007}[NAME]  # cupped
    ear = np.maximum(np.abs(n - curl) - thick * (1.1 - 0.5 * t), np.maximum(np.abs(q) - wide, np.maximum(-p - 0.012, p - L)) * 0.7)
    d = smin(d, ear.astype(F) - 0.0015, 0.012)
PARTS = []
body = g.mesh(d, 'body', COAT)
PARTS.append((body, thin(body, WHO['tris']), None))
for s in S:
    e = on(H, T, 0.36 if DEER else 0.36)
    size = 0.0165 if DEER else 0.0125 * k * 1.5
    out = 0.0405 if DEER else 0.0385 * hk
    o = prim('uv_sphere', EYE, (s * out, e[1] - 0.004, e[2] + (0.019 if DEER else 0.02 * hk)), segments=16, ring_count=10, radius=size)
    PARTS.append((o, thin(o, 90), 'head'))
if DEER:
    horn = Mat('horn')
    HORN = horn.done(horn.mix(horn.ramp(horn.axis(), 1.24, 1.5), horn.mix(horn.ramp(horn.noise(30, 4), 0.4, 0.65), '#6b5337', '#4c3a27'), '#b7a283'), 0.6, 0, horn.noise(90, 3, 0.6, stretch=(1, 1, 0.3)), 0.4, 0.002)
    q = Grid((-0.3, H[1] - 0.26, H[2]), (0.3, H[1] + 0.2, H[2] + 0.36), 0.0035)
    a = np.full((q.x.size, q.y.size, q.z.size), 9, F)
    for s in S:
        beam = [(0.026, -0.008, 0.035), (0.055, 0.035, 0.1), (0.125, 0.07, 0.175), (0.185, 0.02, 0.225), (0.19, -0.08, 0.24), (0.15, -0.165, 0.245)]
        beam = [(s * x, H[1] + y, H[2] + z) for x, y, z in beam]
        for i in range(5):
            a = smin(a, limb(q, beam[i], beam[i + 1], 0.0155 - i * 0.0021, 0.0134 - i * 0.0021), 0.006)
        for i, up in ((1, (0.0, -0.02, 0.07)), (2, (0.03, 0.03, 0.12)), (3, (0.02, 0.0, 0.125)), (4, (0.01, 0.0, 0.085))):
            b = beam[i]
            a = smin(a, limb(q, b, (b[0] + s * up[0], b[1] + up[1], b[2] + up[2]), 0.0095, 0.0032), 0.006)
    o = q.mesh(a, 'antlers', HORN)
    lo = thin(o, 900)
    lo.vertex_groups.new(name='ANTLERS').add(range(len(lo.data.vertices)), 1.0, 'REPLACE')
    for x in (o, lo):
        x.location.x += 2  # painted apart, so that they leave no shadow on the head of a doe
    PARTS.append((o, lo, 'head'))

# ---- Skeleton ----
A = bpy.data.armatures.new(NAME + '_rig')
rig = link(bpy.data.objects.new(NAME + '_rig', A))
only(rig)
bpy.ops.object.mode_set(mode='EDIT')
mid = (0, (C[1] + R[1]) / 2, B[2] + 0.03 * k)
BONES = {
    'hips': (mid, (0, R[1] + 0.1 * k, R[2]), None, 0.13 * k),
    'chest': (mid, (0, C[1] - 0.08 * k, C[2]), 'hips', 0.13 * k),
    'neck': (N, on(N, H, 0.8), 'chest', 0.075 * k),
    'head': (H, on(H, T, 0.9), 'neck', 0.05 * hk),
    'tail': (*WHO['tail'], 'hips', 0.02 * k),
}
for s, q in zip(S, 'rl'):
    for part, up in (('fore', 'chest'), ('hind', 'hips')):
        a, b, c, e, f = (at(p, s) for p in WHO[part])
        BONES[f'{part}_{q}'] = (a, b, up, 0.05 * k)
        BONES[f'{part}low_{q}'] = (b, c, f'{part}_{q}', 0.03 * k)
        BONES[f'{part}foot_{q}'] = (c, e, f'{part}low_{q}', 0.018 * k)
        BONES[f'{part}toe_{q}'] = (e, f, f'{part}foot_{q}', 0.018 * k)
for name, (a, b, up, _) in BONES.items():
    e = A.edit_bones.new(name)
    e.head, e.tail = a, b
    if up:
        e.parent = A.edit_bones[up]
bpy.ops.object.mode_set(mode='OBJECT')


def bind(o, one):
    """Each point follows the nearest bones, blending across the joints. A leg never moves the other legs."""
    n = len(o.data.vertices)
    if one:
        o.vertex_groups.new(name=one).add(range(n), 1.0, 'REPLACE')
        return
    co = np.empty(n * 3, F)
    o.data.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    D = []
    for name, (a, e, _, r) in BONES.items():
        a, e = np.array(a), np.array(e)
        t = np.clip((co - a) @ (e - a) / (e - a).dot(e - a), 0, 1)
        q = np.linalg.norm(co - a - t[:, None] * (e - a), axis=1) - r
        if name[-2:] in ('_l', '_r'):
            q = np.where(co[:, 0] * (1 if name[-1] == 'l' else -1) < -0.004, 9, q)
        if name == 'head':  # the ears and all of the face
            q = np.where((co[:, 2] > H[2] + 0.02) | (co[:, 1] < on(H, T, 0.25)[1]), -1, q)
        D.append(q)
    D = np.array(D)
    W = np.maximum(0, 1 - (D - D.min(0)) / (0.07 * k)) ** 2
    W /= W.sum(0)
    keep = np.sort(W, 0)[-4]
    W = np.where(W < keep, 0, W)
    W /= W.sum(0)
    for b, w in zip(BONES, W):
        vg = o.vertex_groups.new(name=b)
        for i in np.nonzero(w > 0.01)[0]:
            vg.add([int(i)], float(w[i]), 'REPLACE')


for hi, lo, one in PARTS:
    bind(lo, one)
high, low = join([p[0] for p in PARTS], NAME + '_dense'), join([p[1] for p in PARTS], NAME)
print('TRIS', tris(low), 'dense', tris(high))


def shots(tag=''):
    z, far = WHO['chest'][2], 4.4 * max(k, 0.75)
    stage((0, -0.1 * k, z * 0.92), far, -25, 10, (1000, 800), OUT + f'/{NAME}_a{tag}.png', 60, 24)
    stage((0, -0.1 * k, z * 0.92), far, -62, 14, (1000, 800), OUT + f'/{NAME}_b{tag}.png', 60, 24)
    stage((0, H[1] - 0.05, H[2]), 1.5 * max(k, 0.8), -50, 8, (900, 700), OUT + f'/{NAME}_c{tag}.png', 60, 24)


if FAST:
    low.hide_render = True
    shots()
    sys.exit()
soft(low, 70)
unwrap(low, 0.003, 60)
bake(high, low, 2048, 0.014, 0.035, 0.3, 0.75)
high.hide_render = True
low.data.validate()
off = []
if DEER:
    only(low)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='DESELECT')
    low.vertex_groups.active_index = low.vertex_groups['ANTLERS'].index
    bpy.ops.object.vertex_group_select()
    bpy.ops.mesh.separate(type='SELECTED')
    bpy.ops.object.mode_set(mode='OBJECT')
    horns = next(o for o in bpy.context.selected_objects if o is not low)
    horns.name = horns.data.name = 'antlers'
    for v in horns.data.vertices:
        v.co.x -= 2
    for o in (horns, low):
        o.vertex_groups.remove(o.vertex_groups['ANTLERS'])
    off.append(horns)
for o in (low, *off):
    o.modifiers.new('rig', 'ARMATURE').object = rig
    o.parent = rig
for final in (False, True):
    if final:
        shots('_done')
    glb(OUT + (f'/{NAME}_game.glb' if final else f'/{NAME}.glb'), [low, *off, rig], 512 if final else 2048, *((82, 'WEBP') if final else ()), export_rest_position_armature=False, export_animations=False)
