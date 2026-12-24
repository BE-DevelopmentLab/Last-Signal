"""Cuts the recorded human motion the game uses and fits it to our people.

  pip install numpy h5py
  python3 -I tools/mocap/cut.py <folder>     # fetches the recordings into <folder> (476 MB, once), then writes game/mocap-data.js

The recordings are from the Carnegie Mellon University Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), which says they
"may be copied, modified, or redistributed without permission". Google DeepMind cleaned them up for its dm_control toolkit
(Apache 2.0) and serves them; that is the copy used here. See CREDITS.md.

What is kept for each moment: which way every bone of ours points (a turn away from how the model was built, so that one clip fits all of
them), where the middle of the hips is, and which feet carry weight.
"""

import base64
import hashlib
import json
import os
import sys
import urllib.request

import h5py
import numpy as np

URL = 'https://storage.googleapis.com/dm_control/cmu_2020_dfe3e9e0.h5'
SHA = 'dfe3e9e0b08d32960bdafbf89e541339ca8908a9a5e7f4a2c986362890d72863'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../game/mocap-data.js')

# One step with each foot, repeated. The first foot down is the right one
STEPS = {
    'amble': '069_01',
    'walkA': '035_10',
    'walkB': '007_01',
    'walkC': '016_15',
    'walkD': '008_04',
    'brisk': '007_12',
    'jog': '016_35',
    'run': '009_06',
    'sprint': '127_08',
    'back': '069_54',
}
# Longer pieces: recording, from second, to second. The end runs into the beginning
PIECES = {
    'waitA': ('040_10', 2, 15),
    'waitB': ('040_11', 1, 14),
    'waitC': ('041_10', 18, 27),
    'lookA': ('077_02', 1, 14),
    'talkA': ('026_07', 3, 18),
    'talkB': ('026_07', 30, 46),
}
STEP_FRAMES = 32  # moments in one round of steps
RATE = 15  # moments a second in the longer pieces

# The recorded skeleton at rest (humanoid_CMU_V2020.xml): name, parent, where it starts from its parent, how it is turned (w x y z)
Q = 0.70710678
CMU = [
    ('root', None, (0, 0, 0), (1, 0, 0, 0)),
    ('lhip', 0, (0, 0, 0), (1, 0, 0, 0)),
    ('lfemur', 1, (0.101937, -0.0918074, 0.0494461), (0.984808, 0, 0, 0.173648)),
    ('ltibia', 2, (0, -0.404945, 0), (1, 0, 0, 0)),
    ('lfoot', 3, (0, -0.415693, 0), (Q, -Q, 0, 0)),
    ('ltoes', 4, (0, -0.156372, -0.0227756), (1, 0, 0, 0)),
    ('rhip', 0, (0, 0, 0), (1, 0, 0, 0)),
    ('rfemur', 6, (-0.101937, -0.0918074, 0.0494461), (0.984808, 0, 0, -0.173648)),
    ('rtibia', 7, (0, -0.404945, 0), (1, 0, 0, 0)),
    ('rfoot', 8, (0, -0.415693, 0), (Q, -Q, 0, 0)),
    ('rtoes', 9, (0, -0.156372, -0.0227756), (1, 0, 0, 0)),
    ('lowerback', 0, (0, 0, 0), (1, 0, 0, 0)),
    ('upperback', 11, (0.000565862, 0.113213, -0.00805298), (1, 0, 0, 0)),
    ('thorax', 12, (0.000512528, 0.11356, 0.000936821), (1, 0, 0, 0)),
    ('lowerneck', 13, (0, 0.113945, 0.00468037), (1, 0, 0, 0)),
    ('upperneck', 14, (-0.00330143, 0.0904801, 0.0106872), (1, 0, 0, 0)),
    ('head', 15, (0.00100175, 0.13, -0.00449288), (1, 0, 0, 0)),
    ('lclavicle', 13, (0, 0.113945, 0.00468037), (1, 0, 0, 0)),
    ('lhumerus', 17, (0.18, 0.09, 0.0107141), (0.183013, 0.683013, -0.683013, 0.183013)),
    ('lradius', 18, (0, -0.276843, 0), (1, 0, 0, 0)),
    ('lwrist', 19, (0, -0.181536, 0), (-0.5, 0, 0.866025, 0)),
    ('lhand', 20, (0, -0.0907676, 0), (1, 0, 0, 0)),
    ('lfingers', 21, (0, -0.075, 0), (1, 0, 0, 0)),
    ('lthumb', 21, (-0.025, 0, 0), (0.92388, 0, 0, -0.382683)),
    ('rclavicle', 13, (0, 0.113945, 0.00468037), (1, 0, 0, 0)),
    ('rhumerus', 24, (-0.18, 0.09, 0.0107141), (0.183013, 0.683013, 0.683013, -0.183013)),
    ('rradius', 25, (0, -0.276843, 0), (1, 0, 0, 0)),
    ('rwrist', 26, (0, -0.181536, 0), (-0.5, 0, -0.866025, 0)),
    ('rhand', 27, (0, -0.0907676, 0), (1, 0, 0, 0)),
    ('rfingers', 28, (0, -0.075, 0), (1, 0, 0, 0)),
    ('rthumb', 28, (0.025, 0, 0), (0.92388, 0, 0, 0.382683)),
]
AT = {b[0]: i for i, b in enumerate(CMU)}
# Our bones (art/blender/people.py, turned to x to their left, y up, z ahead): whose turn each takes, that one's far end, which way ours points
OURS = [
    ('pelvis', 'root', None, None),
    ('spine', 'upperback', None, None),
    ('chest', 'thorax', None, None),
    ('neck', 'lowerneck', None, None),
    ('head', 'head', None, None),
]
for q, s in (('r', -1), ('l', 1)):
    OURS += [
        ('upperarm_' + q, q + 'humerus', q + 'radius', (0.2 * s, -0.2, -0.005)),
        ('forearm_' + q, q + 'radius', q + 'wrist', (0.175 * s, -0.175, 0.025)),
        ('hand_' + q, q + 'wrist', q + 'hand', (s, -1, 0)),
        ('thigh_' + q, q + 'femur', q + 'tibia', (0.01 * s, -0.42, 0.017)),
        ('shin_' + q, q + 'tibia', q + 'foot', (0.005 * s, -0.41, -0.042)),
        ('foot_' + q, q + 'foot', None, None),
    ]
ANKLE, HIP = 0.1, 0.93  # how high these are on our people


def mat(q):
    w, x, y, z = np.moveaxis(np.asarray(q, float) / np.linalg.norm(q, axis=-1, keepdims=True), -1, 0)
    return np.stack(
        [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
        -1,
    ).reshape(*w.shape, 3, 3)


def quat(M):
    """x y z w, with w never below 0, for a stack of turns."""
    K = np.empty((*M.shape[:-2], 4, 4))
    a, b, c = M[..., 0, :], M[..., 1, :], M[..., 2, :]
    K[..., 0, :] = np.stack([a[..., 0] - b[..., 1] - c[..., 2], b[..., 0] + a[..., 1], c[..., 0] + a[..., 2], c[..., 1] - b[..., 2]], -1)
    K[..., 1, :] = np.stack([b[..., 0] + a[..., 1], b[..., 1] - a[..., 0] - c[..., 2], c[..., 1] + b[..., 2], a[..., 2] - c[..., 0]], -1)
    K[..., 2, :] = np.stack([c[..., 0] + a[..., 2], c[..., 1] + b[..., 2], c[..., 2] - a[..., 0] - b[..., 1], b[..., 0] - a[..., 1]], -1)
    K[..., 3, :] = np.stack([c[..., 1] - b[..., 2], a[..., 2] - c[..., 0], b[..., 0] - a[..., 1], a[..., 0] + b[..., 1] + c[..., 2]], -1)
    q = np.linalg.eigh(K)[1][..., -1]
    return q * np.where(q[..., 3:] < 0, -1, 1)


def between(a, b):
    """The shortest turn that takes direction a to direction b."""
    a, b = np.array(a, float) / np.linalg.norm(a), np.array(b, float) / np.linalg.norm(b)
    v, c = np.cross(a, b), a @ b
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)


REST, SPOT = [], []
for name, up, at, q in CMU:
    REST.append(mat(np.array(q, float)) if up is None else REST[up] @ mat(np.array(q, float)))
    SPOT.append(np.zeros(3) if up is None else SPOT[up] + REST[up] @ np.array(at))


def read(f, name):
    """One recording: turns of all its bones away from rest, where they are (x left, y up, z ahead of where they face), seconds a frame."""
    g = f['CMU_' + name]
    w = g['walkers/walker_0']
    # the file keeps the root apart from the rest, and has an extra body for the face after the head
    whole = lambda root, rest, k: np.moveaxis(np.concatenate([w[root][:][None], np.delete(w[rest][:].reshape(31, k, -1), 16, 0)]), 2, 0)
    P = whole('position', 'body_positions', 3)
    R = mat(whole('quaternion', 'body_quaternions', 4))
    D = R @ np.swapaxes(np.array(REST), -1, -2)
    ahead = D[:, 0, :, 2]
    return P, D, np.unwrap(np.arctan2(ahead[:, 1], ahead[:, 0])), float(g.attrs['dt'])


def smooth(x, n):
    k = np.hanning(2 * n + 3)[1:-1]
    k /= k.sum()
    return np.apply_along_axis(lambda c: np.convolve(np.pad(c, n, mode='edge'), k, 'valid'), 0, x)


def facing(P, D, yaw, where):
    """Everything as seen from a point `where` on the ground, facing `yaw`."""
    c, s, o = np.cos(yaw), np.sin(yaw), np.zeros_like(yaw)
    C = np.stack([np.stack([-s, c, o], -1), np.stack([o, o, o + 1], -1), np.stack([c, s, o], -1)], -2)
    q = P.copy()
    q[..., :2] -= where[:, None, :]
    return np.einsum('tij,tbj->tbi', C, q), np.einsum('tij,tbjk->tbik', C, D)


def feet(P, dt):
    """Which feet carry weight, and how high an ankle is when its foot is flat."""
    A = P[:, [AT['rfoot'], AT['lfoot']]]
    low = np.percentile(A[..., 2], 12)
    v = np.gradient(smooth(A.reshape(len(A), -1), 1).reshape(A.shape), dt, axis=0)
    return low, v


def fit(D):
    """Our bones' turns from theirs."""
    out = np.empty((len(D), len(OURS), 3, 3))
    for i, (_, them, end, way) in enumerate(OURS):
        k = AT[them]
        A = np.eye(3) if end is None else between(way, SPOT[AT[end]] - SPOT[k])
        out[:, i] = D[:, k] @ A
    return out


def hips(P, low):
    k = (HIP - ANKLE) / LEG
    h = P[:, [AT['lfemur'], AT['rfemur']]].mean(1) * k
    h[:, 1] += ANKLE - low * k
    return h


def close(x, n):
    """Runs the last n moments into what came before the first, so that the end meets the beginning. Turns are mixed and made true again."""
    head, body = x[:n], x[n:].copy()
    w = np.linspace(0, 1, n + 1)[1:].reshape(-1, *[1] * (x.ndim - 1))
    w = w * w * (3 - 2 * w)
    body[-n:] = body[-n:] * (1 - w) + head * w
    return body


def true(M):
    u, _, v = np.linalg.svd(M)
    return u @ v


def at(x, t):
    """x between its moments."""
    t = np.clip(t, 0, len(x) - 1)
    i = np.minimum(t.astype(int), len(x) - 2)
    k = (t - i).reshape(-1, *[1] * (x.ndim - 1))
    return x[i] * (1 - k) + x[i + 1] * k


def steps(f, rec, name):
    P, D, yaw, dt = read(f, rec)
    low, V = feet(P, dt)
    root = P[:, 0, :2]
    path = root[-1] - root[0]
    ground = np.hypot(*path) / ((len(P) - 1) * dt)
    way = np.arctan2(path[1], path[0])
    side = name in ('left', 'right')
    # each foot is furthest ahead (or behind, or out) as it lands
    along = path / np.hypot(*path)
    A = P[:, [AT['rfoot'], AT['lfoot']], :2] - root[:, None]
    reach = smooth(A @ along, 2)
    peak = [[t for t in range(3, len(P) - 3) if reach[t, k] == reach[t - 3 : t + 4, k].max() and reach[t, k] > reach[:, k].mean()] for k in (0, 1)]
    best = None
    for a, b in zip(peak[0], peak[0][1:]):
        mid = [t for t in peak[1] if a < t < b]
        if len(mid) != 1:
            continue
        gap = np.linalg.norm(D[a] - D[b]) + abs(len(P) / 2 - (a + b) / 2) / len(P)
        if best is None or gap < best[0]:
            best = (gap, a, mid[0], b)
    if not best:
        raise SystemExit(f'{name}: no whole round of steps in {rec}: right {peak[0]} left {peak[1]} of {len(P)}')
    gap, a, m, b = best
    # they go along a line: what is left is how the body moves about it
    v = (root[b] - root[a]) / ((b - a) * dt)
    face = np.full(len(P), yaw[a : b + 1].mean() if side else np.arctan2(v[1], v[0]) + (np.pi if name == 'back' else 0))
    line = root[a : b + 1].mean(0) + v * ((np.arange(len(P)) - (a + b) / 2) * dt)[:, None]
    p, d = facing(P, D, face, line)
    # the left foot lands half way, so that any two of these can be mixed
    n = STEP_FRAMES
    t = np.concatenate([np.linspace(a, m, n // 2, endpoint=False), np.linspace(m, b, n // 2 + 1)])
    d, h = at(d, t), at(hips(p, low), t)
    slip = np.linspace(0, 1, n + 1) - 0.5
    d = true(d - (d[-1] - d[0]) * slip[:, None, None, None])[:n]
    h = (h - (h[-1] - h[0]) * slip[:, None])[:n]
    h[:, [0, 2]] -= h[:, [0, 2]].mean(0)
    ank, sp = at(P[:, [AT['rfoot'], AT['lfoot']], 2], t)[:n], np.linalg.norm(at(V, t)[:n], axis=-1)
    down = (ank < low + 0.075) & (sp < max(0.45, 0.36 * ground))
    k = (HIP - ANKLE) / LEG
    c, s = np.cos(face[a]), np.sin(face[a])
    go = [float((-s * v[0] + c * v[1]) * k), float((c * v[0] + s * v[1]) * k)]
    return d, h, down, {'secs': round((b - a) * dt, 3), 'go': [round(x, 3) for x in go]}, gap


def piece(f, rec, t0, t1):
    P, D, yaw, dt = read(f, rec)
    low, V = feet(P, dt)
    n = int(0.6 / dt)
    i, j = int(t0 / dt) - n, int(t1 / dt)
    if i < 0 or j > len(P):
        raise SystemExit(f'{rec} is {len(P) * dt:.1f} seconds')
    cut = slice(i, j)
    face, where = np.full(len(P), np.median(yaw[cut])), np.repeat(np.median(P[cut, 0, :2], 0)[None], len(P), 0)
    p, d = facing(P, D, face, where)
    h = hips(p, low)
    ank, sp = P[:, [AT['rfoot'], AT['lfoot']], 2], np.linalg.norm(V, axis=-1)
    down = ((ank < low + 0.05) & (sp < 0.3)).astype(float)
    d, h, down = true(close(d[cut], n)), close(h[cut], n), down[cut][n:]
    m = int(round(len(d) * dt * RATE))
    t = np.arange(m) * (len(d) / m)
    ring = lambda x: np.concatenate([x, x[:1]])
    return true(at(ring(d), t)), at(ring(h), t), at(ring(down), t) > 0.5, {'secs': round(len(d) * dt, 3)}


folder = sys.argv[1]
have = os.path.join(folder, 'cmu.h5')
if not os.path.exists(have):
    os.makedirs(folder, exist_ok=True)
    urllib.request.urlretrieve(URL, have)
if hashlib.sha256(open(have, 'rb').read()).hexdigest() != SHA:
    raise SystemExit('the recordings did not arrive whole: delete ' + have)
f = h5py.File(have, 'r')
# how long their legs are, from hip to ankle, standing
P, *_ = read(f, '077_02')
LEG = float(np.median(P[:, [AT['lfemur'], AT['rfemur']], 2].mean(1) - P[:, [AT['lfoot'], AT['rfoot']], 2].mean(1)))


def at_ease(rec, t0, t1):
    P, D, yaw, dt = read(f, rec)
    cut = slice(int(t0 / dt), int(t1 / dt))
    _, d = facing(P, D, np.full(len(P), yaw[cut].mean()), P[:, 0, :2])
    return true(fit(d[cut]).mean(0)[None])[0]


# People differ in how they hold themselves. The recorded man at ease is taken as our people as built: his legs and feet as he stands and
# waits, his back, neck and head as he walks and looks ahead
STANDS = at_ease('041_10', 18, 27)
WALKS = at_ease('035_10', 0.3, 3)


def finish(d):
    out = fit(d)
    for i, (ours, *_) in enumerate(OURS):
        if ours[:-1] in ('thigh_', 'shin_', 'foot_') or ours == 'pelvis':
            out[:, i] = out[:, i] @ STANDS[i].T
        elif ours in ('spine', 'chest', 'neck', 'head'):
            out[:, i] = out[:, i] @ WALKS[i].T
    return out


clips, blob, n = {}, [], 0
for name in [*STEPS, *PIECES]:
    if name in STEPS:
        d, h, down, info, gap = steps(f, STEPS[name], name)
        print(f'{name:7} {STEPS[name]} {info} feet down {down.mean(0).round(2)} seam {gap:.2f}')
    else:
        d, h, down, info = piece(f, *PIECES[name])
        print(f'{name:7} {PIECES[name]} {len(d)} moments, feet down {down.mean(0).round(2)}')
    q = quat(finish(d))[..., :3]
    row = np.concatenate([np.round(q * 32767).reshape(len(q), -1), np.round(h * 10000), (down @ [1, 2])[:, None]], 1).astype('<i2')
    clips[name] = {'at': n, 'n': len(row), **info}
    n += len(row)
    blob.append(row)
data = np.concatenate(blob).tobytes()
with open(OUT, 'w') as o:
    o.write('// Made by tools/mocap/cut.py from recorded human motion (tools/mocap/CREDITS.md). Do not edit by hand.\n')
    o.write('const MOCAP_DATA = {\n  bones: ' + json.dumps([b[0] for b in OURS]) + ',\n  clips: ' + json.dumps(clips) + ',\n')
    o.write("  rows:\n    '" + base64.b64encode(data).decode() + "',\n};\n")
print(f'{os.path.getsize(OUT) / 1024:.0f} KB, legs {LEG:.3f} to {HIP - ANKLE:.2f}')
