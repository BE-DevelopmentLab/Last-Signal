"""Cuts recordings of people getting up off the ground, for the changes between lying, kneeling and standing in the Unreal game.

  python3 -I tools/mocap/stances.py <folder>     # the folder that holds cmu.h5 (see cut.py); writes tools/unreal/stances/stances.json

Played forward they get up; played backward they get down. x is to their left, y up, z ahead (of where they face lying down); lengths are
parts of a leg (hip joint to ankle), so that they fit anyone. For each moment: where the joints are.
"""

import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
# everything in cut.py above its own work: the skeleton, `read` and `smooth`
exec(open(os.path.join(HERE, 'cut.py')).read().split('def facing(')[0].replace('__file__', repr(os.path.join(HERE, 'cut.py'))))

# recording, second it starts moving, second it stands
CLIPS = {'upA': ('139_17', 1.0, 5.7), 'upB': ('139_16', 1.0, 3.9), 'upC': ('140_01', 1.2, 5.0)}
RATE = 30
JOINTS = ['root', 'upperback', 'thorax', 'lowerneck', 'head']
for s in 'rl':
    JOINTS += [s + j for j in ('humerus', 'radius', 'wrist', 'hand', 'femur', 'tibia', 'foot', 'toes')]
LEG = 0.404945 + 0.415693


def main(folder):
    f = h5py.File(os.path.join(folder, 'cmu.h5'), 'r')
    out = {}
    for name, (rec, t0, t1) in CLIPS.items():
        P, D, yaw, dt = read(f, rec)
        P = smooth(P.reshape(len(P), -1), max(1, round(0.05 / dt))).reshape(P.shape)
        a, b = round(t0 / dt), min(len(P) - 1, round(t1 / dt))
        # lying, the way they face is from the hips to the neck, along the ground
        way = P[a, AT['lowerneck'], :2] - P[a, 0, :2]
        way /= np.hypot(*way)
        floor = np.percentile(P[:, [AT['rtoes'], AT['ltoes']], 2], 2)
        q = P - np.array([*P[a, 0, :2], floor])
        p = np.stack([-q[..., 0] * way[1] + q[..., 1] * way[0], q[..., 2], q[..., 0] * way[0] + q[..., 1] * way[1]], -1) / LEG
        t = np.arange(a, b, 1 / (RATE * dt))
        i = t.astype(int)
        w = (t - i)[:, None, None]
        p = p[i] * (1 - w) + p[np.minimum(i + 1, len(p) - 1)] * w
        out[name] = {
            'from': 'CMU ' + rec,
            'rate': RATE,
            'moments': len(p),
            'at': np.round(p[:, [AT[j] for j in JOINTS]], 3).tolist(),
        }
    to = os.path.join(HERE, '../unreal/stances/stances.json')
    os.makedirs(os.path.dirname(to), exist_ok=True)
    with open(to, 'w') as h:
        json.dump({'joints': JOINTS, 'clips': out}, h, separators=(',', ':'))
    print(os.path.getsize(to), {k: v['moments'] for k, v in out.items()})


main(sys.argv[1])
