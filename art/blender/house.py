"""What the buildings share: siding, roofs, windows, doors, porches and the last steps.
-y is the front (+z in the game) and the middle of the walls is at 0, 0. The word after the folder is the state: lived or boarded."""
import json, sys

import bmesh

from kit import *

FAST = 'fast' in sys.argv
OUT = out_dir()
fresh()
STATE = next((w for w in ('lived', 'boarded') if w in sys.argv), 'lived')
EMPTY = STATE == 'boarded'
AGE = 1.0 if EMPTY else 0.45
SEED = np.random.default_rng(7)


# ---- Surfaces ----
def lines(m, axis, size, shift=0.0):
    """0 to 1 across each board, over and over along an axis."""
    return m.math('FRACT', m.add(m.mul(m.axis(i=axis), 1 / size), 50 + shift))


def weather(m, col, foot=0.5, streak=0.6):
    """Rain streaks, splashed mud at the bottom, green in the damp corners and dirt under everything that sticks out."""
    z = m.axis()
    runs = m.noise(3.2, 5, 0.6, stretch=(1, 1, 0.07), seed=5)
    col = m.mix(m.mul(m.ramp(runs, 0.5, 0.75), streak * (0.35 + 0.5 * AGE)), col, '#5d5347')
    n = m.noise(2.2, 5, 0.65, seed=6)
    col = m.mix(m.mul(m.ramp(m.add(z, m.mul(n, 1.1)), foot + 1.35, foot + 0.35), 0.75), col, '#66583f')
    col = m.mix(m.mul(m.ramp(m.add(z, m.mul(n, 1.6)), foot + 1.7, foot + 0.8), m.ramp(m.noise(7, 4, seed=8), 0.45, 0.6), 0.25 + 0.4 * AGE), col, '#55603a')
    return m.mix(m.mul(m.ramp(m.ao(0.25), 0.75, 0.25), 0.55), col, '#2e2820')


def siding(a='#cfcabb', b='#bdb7a6', board=0.13, name='siding', worn=0.0):
    m = Mat(name)
    f, row = lines(m, 2, board), m.math('FLOOR', m.add(m.mul(m.axis(), 1 / board), 50))
    tone = m.math('FRACT', m.mul(m.math('SINE', m.mul(row, 12.99)), 437.5))  # each board a little different
    big, mid, grain = m.noise(0.9, 5, 0.6, seed=1), m.noise(5, 6, 0.7, stretch=(1, 1, 3), seed=2), m.noise(30, 4, 0.7, stretch=(0.12, 0.12, 2), seed=3)
    col = m.mix(m.add(m.mul(tone, 0.5), m.mul(m.ramp(big, 0.35, 0.65), 0.5)), a, b)
    bare = m.ramp(m.add(m.mul(big, 0.55), m.mul(mid, 0.5), m.mul(tone, 0.09), m.mul(m.ramp(f, 0.3, 0.0), 0.06), 0.16 * AGE - 0.035 + worn), 0.66, 0.7)
    wood = m.mix(m.ramp(grain, 0.35, 0.65), '#6d6459', '#93897a')
    col = m.mix(bare, col, wood)
    col = m.mix(m.mul(m.ramp(f, 0.12, 0.0), 0.75), col, '#2f2a24')  # the shadow under each board
    col = weather(m, col)
    return m.done(col, m.ramp(bare, 0, 1, 0.75, 0.95), 0, m.add(m.mul(f, -1.0), m.mul(bare, -0.12), m.mul(grain, 0.1)), 0.8, 0.02)


def tin(axis=1, a='#8c8b85', b='#a3a199', rust=0.0, name='tin'):
    """Ribbed roof sheets. axis: the way the ridge runs."""
    m = Mat(name)
    f = lines(m, axis, 0.24)
    rib = m.ramp(m.math('ABSOLUTE', m.add(f, -0.5)), 0.12, 0.04)
    sheet = m.math('FRACT', m.mul(m.math('SINE', m.mul(m.math('FLOOR', m.add(m.mul(m.axis(i=axis), 1 / 0.72), 50)), 12.99)), 437.5))
    stretch = (0.25, 1, 0.25) if axis == 1 else (1, 0.25, 0.25)
    big, runs, fine = m.noise(0.55, 5, 0.6, seed=1), m.noise(3.5, 6, 0.65, stretch=stretch, seed=2), m.noise(16, 5, 0.7, seed=3)
    n = m.add(m.mul(big, 0.5), m.mul(runs, 0.45), m.mul(fine, 0.14), m.mul(sheet, 0.07), m.mul(rib, 0.02), 0.13 * AGE - 0.1 + rust)
    col = m.mix(m.add(m.mul(sheet, 0.6), m.mul(m.ramp(fine, 0.4, 0.6), 0.4)), a, b)
    col = m.mix(m.mul(m.ramp(n, 0.54, 0.66), 0.6), col, '#8d6a4e')
    r = m.mix(m.ramp(fine, 0.35, 0.65), '#4a3226', '#6b4735')
    rusty = m.ramp(n, 0.62, 0.7)
    col = m.mix(rusty, col, r)
    lap = m.ramp(m.math('ABSOLUTE', m.add(lines(m, axis, 0.72), -0.5)), 0.47, 0.49)
    col = m.mix(m.mul(lap, 0.6), col, '#3c342c')
    col = m.mix(m.mul(m.ramp(m.ao(0.3), 0.7, 0.3), 0.5), col, '#2b241d')
    return m.done(col, m.ramp(rusty, 0, 1, 0.5, 0.92), 0.0, m.add(rib, m.mul(fine, 0.08)), 0.9, 0.025)


def shingle(axis=0, a='#55524d', b='#6d6860', name='shingle'):
    """axis: the way the ridge runs."""
    m = Mat(name)
    f = lines(m, 2, 0.085)
    row = m.math('FLOOR', m.add(m.mul(m.axis(), 1 / 0.085), 50))
    u = m.add(m.mul(m.axis(i=axis), 1 / 0.3), m.mul(row, 0.5), 50)
    tone = m.math('FRACT', m.mul(m.math('SINE', m.add(m.mul(row, 12.99), m.mul(m.math('FLOOR', u), 78.23))), 437.5))
    fine, big = m.noise(40, 4, 0.7, seed=3), m.noise(0.7, 5, 0.6, seed=4)
    gone = m.ramp(m.add(m.mul(big, 0.7), m.mul(tone, 0.22), 0.1 * AGE), 0.62, 0.64)
    col = m.mix(m.add(m.mul(tone, 0.7), m.mul(m.ramp(fine, 0.35, 0.65), 0.3)), a, b)
    col = m.mix(m.mul(m.ramp(big, 0.45, 0.7), 0.4), col, '#847a6a')
    col = m.mix(gone if EMPTY else 0.0, col, '#3a332c')
    slot = m.ramp(m.math('ABSOLUTE', m.add(m.math('FRACT', u), -0.5)), 0.46, 0.49)
    edge = m.ramp(f, 0.14, 0.0)
    col = m.mix(m.mul(m.math('MAXIMUM', slot, edge), 0.7), col, '#24211d')
    moss = m.ramp(m.add(m.noise(1.6, 6, 0.7, seed=9), m.mul(fine, 0.12)), 0.62 - 0.05 * AGE, 0.7)
    col = m.mix(m.mul(moss, 0.75), col, '#5b6238')
    return m.done(col, 0.95, 0, m.add(m.mul(f, -0.8), m.mul(slot, -0.5), m.mul(fine, 0.25), m.mul(moss, 0.3)), 0.8, 0.015)


def plank(a='#8a8071', b='#6c6256', axis=0, board=0.14, name='plank'):
    """Bare boards. axis: across which way they are laid."""
    m = Mat(name)
    f = lines(m, axis, board)
    tone = m.math('FRACT', m.mul(m.math('SINE', m.mul(m.math('FLOOR', m.add(m.mul(m.axis(i=axis), 1 / board), 50)), 12.99)), 437.5))
    st = [2.0, 2.0, 2.0]
    st[2 if axis != 2 else 0] = 0.12
    if axis == 0:
        st[1] = 0.12
    grain = m.noise(14, 5, 0.7, stretch=st, seed=3)
    col = m.mix(m.add(m.mul(tone, 0.6), m.mul(m.ramp(grain, 0.35, 0.65), 0.4)), a, b)
    gap = m.ramp(m.math('ABSOLUTE', m.add(f, -0.5)), 0.44, 0.48)
    col = m.mix(m.mul(gap, 0.85), col, '#1f1b17')
    col = weather(m, col, 0.2, 0.3)
    return m.done(col, 0.93, 0, m.add(m.mul(gap, -1), m.mul(grain, 0.2)), 0.7, 0.01)


def simple(name, a, b, rough=0.85, scale=7, bump=0.25, dirt=0.4, metal=0.0):
    m = Mat(name)
    n = m.noise(scale, 6, 0.65)
    col = m.mix(m.ramp(n, 0.35, 0.65), a, b)
    col = m.mix(m.mul(m.ramp(m.noise(2.5, 5, seed=4), 0.45, 0.7), dirt), col, '#5f5445')
    col = m.mix(m.mul(m.ramp(m.ao(0.12), 0.7, 0.25), 0.5), col, '#2a241d')
    return m.done(col, rough, metal, n, bump, 0.004)


def stone(name='stone'):
    m = Mat(name)
    d, tone = m.cells(3.2, (1, 1, 1.7), 'DISTANCE_TO_EDGE'), m.cells(3.2, (1, 1, 1.7), out='Color')
    n = m.noise(9, 6, 0.7)
    col = m.mix(m.ramp(tone, 0.2, 0.8), '#6f6a60', '#96907f')
    col = m.mix(m.mul(m.ramp(n, 0.4, 0.65), 0.4), col, '#57513f')
    col = m.mix(m.ramp(d, 0.07, 0.03), col, '#4a4338')
    return m.done(weather(m, col, -0.3, 0.2), 0.95, 0, m.add(m.ramp(d, 0.02, 0.12), m.mul(n, 0.3)), 0.8, 0.03)


def brick(a='#7d4636', b='#93573f', name='brick', ivy=0.0):
    m = Mat(name)
    row = m.math('FLOOR', m.add(m.mul(m.axis(), 1 / 0.075), 50))
    side = m.math('GREATER_THAN', m.math('ABSOLUTE', m.axis('Normal', 0)), 0.5)
    along = m.add(m.mul(m.axis(i=0), m.add(1, m.mul(side, -1))), m.mul(m.axis(i=1), side))
    u = m.add(m.mul(along, 1 / 0.215), m.mul(row, 0.5), 50)
    tone = m.math('FRACT', m.mul(m.math('SINE', m.add(m.mul(row, 12.99), m.mul(m.math('FLOOR', u), 78.23))), 437.5))
    j = m.math('MAXIMUM', m.ramp(m.math('ABSOLUTE', m.add(m.math('FRACT', u), -0.5)), 0.45, 0.48), m.ramp(m.math('ABSOLUTE', m.add(lines(m, 2, 0.075), -0.5)), 0.38, 0.45))
    n = m.noise(25, 5, 0.7)
    col = m.mix(m.add(m.mul(tone, 0.75), m.mul(n, 0.25)), a, b)
    col = m.mix(m.mul(m.ramp(tone, 0.85, 0.95), 0.6), col, '#4b2f28')
    col = weather(m, m.mix(j, col, '#9a9080'), 0.1)
    if ivy:  # climbing from the ground in patches
        leaf, big = m.noise(9, 5, 0.75, seed=8), m.noise(0.32, 4, 0.6, seed=9)
        green = m.ramp(m.add(m.mul(big, 1.1), m.mul(leaf, 0.35), m.ramp(m.axis(), 0, 6, 0.12, -0.22), ivy), 0.8, 0.83)
        col = m.mix(green, col, m.mix(m.ramp(leaf, 0.35, 0.65), '#2f3a1e', '#6d6a30'))
        n = m.add(n, m.mul(green, leaf, 8))
    return m.done(col, 0.92, 0, m.add(m.mul(j, -1), m.mul(n, 0.2)), 0.7, 0.01)


def pane_mat():
    m = Mat('pane')
    n = m.noise(2.3, 5, 0.6)
    col = m.mix(m.ramp(n, 0.35, 0.7), '#171d20', '#36423f')
    col = m.mix(m.mul(m.ramp(m.noise(4, 5, seed=4), 0.45, 0.75), 0.35 + 0.35 * AGE), col, '#7f7965')
    return m.done(col, m.ramp(n, 0.4, 0.7, 0.12, 0.45))


GLASS = pane_mat()
TRIM = simple('trim', '#c9c4b4', '#aca591', 0.8, 9, 0.2, 0.35 + 0.35 * AGE)
DARK = simple('dark', '#171513', '#231f1b', 0.95)
BOARD = simple('board', '#a08a68', '#7d6a50', 0.92, 5, 0.3, 0.35)
CURTAIN = simple('curtain', '#a89c86', '#8b7f6b', 0.95, 3)
IRON = simple('iron', '#5b5149', '#73604f', 0.8, 9)
CONCRETE = simple('concrete', '#8e897d', '#a39d8f', 0.95, 4, 0.3)
DECK = plank('#8a8071', '#6c6256', 0, 0.14, 'deck')

# ---- Every part goes in twice: H is what the pictures are painted from, L is the light one ----
H, L = [], []


def part(mat, c, h, rot=(0, 0, 0), bevel=0.012, only_high=False):
    """A block: its middle and half its size. The light one has sharp edges."""
    H.append(cube(mat, c, h, rot, min(bevel, min(h) * 0.6)))
    if not only_high:
        L.append(cube(mat, c, h, rot, 0))


def block(mat, pts, faces):
    for A in (H, L):
        me = bpy.data.meshes.new('block')
        me.from_pydata(pts, [], faces)
        b = bmesh.new()  # every face has to look outwards, or it is painted from the inside
        b.from_mesh(me)
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        b.to_mesh(me)
        b.free()
        me.update()
        me.materials.append(mat)
        A.append(link(bpy.data.objects.new('block', me)))


def pole(mat, a, b, r, n=8):
    H.append(tube(mat, a, b, r, 14))
    L.append(tube(mat, a, b, r, n))


def body(mat, w, d, z0, z1, rise, ridge='y', top=False):
    """Walls with a gable at each end of the ridge, open underneath and, unless top is asked for, under the roof."""
    X, Y = w / 2, d / 2
    p = [(-X, -Y, z0), (X, -Y, z0), (X, Y, z0), (-X, Y, z0), (-X, -Y, z1), (X, -Y, z1), (X, Y, z1), (-X, Y, z1)]
    if ridge == 'y':
        p += [(0, -Y, z1 + rise), (0, Y, z1 + rise)]
        f = [(0, 1, 5, 8, 4), (2, 3, 7, 9, 6), (1, 2, 6, 5), (3, 0, 4, 7), (5, 6, 9, 8), (7, 4, 8, 9)]
    else:
        p += [(-X, 0, z1 + rise), (X, 0, z1 + rise)]
        f = [(0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 9, 5), (3, 0, 4, 8, 7), (4, 5, 9, 8), (6, 7, 8, 9)]
    block(mat, p, f if top else f[:4])


def roof(mat, w, d, z1, rise, ridge='y', over=0.35, ends=0.35, thick=0.05, sag=0.0):
    """Two slopes, resting on the walls. sag: how far the middle of the ridge has dropped."""
    half, run = (w / 2, d / 2 + ends) if ridge == 'y' else (d / 2, w / 2 + ends)
    a = rise / half
    lift = thick * 0.8
    n = 6 if sag else 1
    for s in (-1, 1):
        P, Fc = [], []
        for i in range(n + 1):
            t = -run + 2 * run * i / n
            drop = sag * math.sin(math.pi * i / n)
            for u, z in ((0, z1 + rise), (s * (half + over), z1 - over * a)):
                k = 1 if u == 0 else 0.25
                for q in (lift + thick, lift):
                    P.append((u, t, z + q - drop * k) if ridge == 'y' else (t, u, z + q - drop * k))
        for i in range(n):
            o, e = i * 4, i * 4 + 4
            Fc += [(o, o + 2, e + 2, e), (o + 1, e + 1, e + 3, o + 3), (o + 2, o + 3, e + 3, e + 2)]
        Fc += [(0, 1, 3, 2), (n * 4, n * 4 + 2, n * 4 + 3, n * 4 + 1)]
        block(mat, P, Fc)
        # the board along each sloping end
        L_ = math.hypot(half + over, (half + over) * a)
        ang = math.atan(a)
        for e in (-1, 1):
            u, z, t = s * (half + over) / 2, z1 + rise - (half + over) * a / 2 - 0.06, e * (run - 0.03)
            if ridge == 'y':
                part(TRIM, (u, t, z), (L_ / 2, 0.025, 0.075), (0, s * ang, 0))
            else:
                part(TRIM, (t, u, z), (0.025, L_ / 2, 0.075), (-s * ang, 0, 0))
    if not sag:
        part(mat, (0, 0, z1 + rise + lift + thick), (0.12, run, 0.02) if ridge == 'y' else (run, 0.12, 0.02))


FACE = {'front': (0, -1, 0), 'back': (0, 1, math.pi), 'right': (1, 0, math.pi / 2), 'left': (-1, 0, -math.pi / 2)}
LIT = []  # where lamplight can show at night: middle, half size and way it faces


def on(face, wall, u, z, out=0.0):
    """A point on a wall. u runs to the right as you look at that wall from outside; wall is how far it is from the middle."""
    nx, ny, r = FACE[face]
    return (nx * (wall + out) - ny * u, ny * (wall + out) + nx * u, z), r


def fix(mat, face, wall, u, z, out, h, tilt=0.0, **k):
    """A block on a wall: h is half its width, depth and height."""
    c, r = on(face, wall, u, z, out)
    part(mat, c, h, (0, tilt, r), **k)


def window(face, wall, u, z, w=0.85, h=1.35, how=None):
    """how: glass, curtain, ply, boards or broken."""
    how = how or (SEED.choice(['boards', 'ply', 'broken', 'glass'], p=[0.45, 0.25, 0.2, 0.1]) if EMPTY else SEED.choice(['glass', 'curtain']))
    X, Z = w / 2, h / 2
    fix({'glass': GLASS, 'curtain': GLASS}.get(how, DARK), face, wall, u, z, 0.01, (X, 0.012, Z), bevel=0)
    for s in (-1, 1):
        fix(TRIM, face, wall, u + s * (X + 0.045), z, 0.025, (0.05, 0.035, Z + 0.05))
    fix(TRIM, face, wall, u, z + Z + 0.06, 0.03, (X + 0.13, 0.045, 0.06))
    fix(TRIM, face, wall, u, z - Z - 0.04, 0.045, (X + 0.15, 0.065, 0.035))
    if how in ('glass', 'curtain', 'broken'):
        fix(TRIM, face, wall, u, z, 0.025, (X, 0.018, 0.025))
        fix(TRIM, face, wall, u, z, 0.022, (0.014, 0.014, Z))
    if how == 'curtain':
        for s in (-1, 1):
            fix(CURTAIN, face, wall, u + s * X * 0.68, z, 0.018, (X * 0.3, 0.008, Z * 0.97), only_high=True)
    if how in ('glass', 'curtain') and not EMPTY:
        c, r = on(face, wall, u, z, 0.05)
        LIT.append((c, w, h, r))
    if how == 'broken':
        for x, y, q in ((-0.3, 0.33, 0.5), (0.34, -0.36, -0.4), (0.2, 0.4, 1.0)):
            fix(GLASS, face, wall, u + x * w, z + y * h, 0.02, (0.13, 0.006, 0.1), q, only_high=True)
    if how == 'ply':
        fix(BOARD, face, wall, u + 0.02, z, 0.075, (X + 0.08, 0.012, Z + 0.05), SEED.uniform(-0.03, 0.03))
    if how == 'boards':
        n = 4
        for i in range(n):
            if SEED.random() < 0.12:
                continue
            y = z + (i - (n - 1) / 2) * h / n * 1.02
            fix(BOARD, face, wall, u + SEED.uniform(-0.05, 0.05), y, 0.08 + 0.006 * (i % 2), (X + SEED.uniform(0.1, 0.22), 0.012, 0.095), SEED.uniform(-0.1, 0.1))


def door(face, wall, u, z0, w=0.92, h=2.05, col=('#5f6a58', '#4c5647'), boarded=None):
    mat = simple('door' + col[0], col[0], col[1], 0.7, 8, 0.2, 0.3 + 0.3 * AGE)
    X, Z = w / 2, h / 2
    z = z0 + Z
    fix(mat, face, wall, u, z, 0.015, (X, 0.02, Z))
    for s in (-1, 1):
        fix(TRIM, face, wall, u + s * (X + 0.05), z, 0.025, (0.055, 0.035, Z + 0.02))
        for zz, hh in ((-0.55, 0.36), (0.5, 0.42)):
            fix(mat, face, wall, u + s * X * 0.44, z + zz, 0.038, (X * 0.32, 0.008, hh), only_high=True)
    fix(TRIM, face, wall, u, z0 + h + 0.06, 0.03, (X + 0.14, 0.045, 0.065))
    fix(IRON, face, wall, u + X * 0.8, z - 0.05, 0.06, (0.03, 0.03, 0.03), only_high=True)
    if EMPTY if boarded is None else boarded:
        for q, t in ((-0.5, 0.12), (0.25, -0.16)):
            fix(BOARD, face, wall, u, z + q, 0.085, (X + 0.2, 0.013, 0.095), t)


def words(mat, text, size, c, face='front'):
    """Raised letters, painted into the pictures only."""
    bpy.ops.object.text_add(location=c, rotation=(math.pi / 2, 0, FACE[face][2]))
    o = bpy.context.object
    o.data.body, o.data.size, o.data.extrude, o.data.align_x, o.data.align_y = text, size, 0.012, 'CENTER', 'CENTER'
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    o.data.materials.clear()
    o.data.materials.append(mat)
    H.append(o)


def steps(x, y, top, w=1.3, n=None, mat=None):
    """Steps down towards the front from the point x, y at height top."""
    n = n or max(1, round(top / 0.19) - 1)
    for i in range(n):
        z = top * (n - i) / (n + 1)
        part(mat or CONCRETE, (x, y - 0.14 - i * 0.28, z / 2 - 0.1), (w / 2, 0.14, z / 2 + 0.1))


def finish(name, dist, z=2.2, size=2048, single=False, game=1024, ext=0.04, reach=0.12):
    """single: there is only one version of it, so its state is not part of the name. ext, reach: how far outside and inside the light one to look for the detailed one."""
    name += '' if STATE == 'lived' or single else 'boarded'
    high, low = join(H, name + 'high'), join(L, name)
    print('TRIS light', tris(low), 'dense', tris(high))
    down = sum(p.area for p in low.data.polygons if -0.98 < p.normal.z < -0.25)
    up = sum(p.area for p in low.data.polygons if 0.25 < p.normal.z < 0.98)
    print('SLOPES up', round(up), 'down', round(down))
    with open(f'{OUT}/{name}_lit.json', 'w') as f:  # pack.js puts this in with the model
        json.dump([[round(v, 2) for v in (*c, w, h, r)] for c, w, h, r in LIT], f)

    def shots():
        for tag, az, el in (('a', -62, 20), ('b', 128, 38)):
            stage((0, 0, z), dist, az, el, path=f'{OUT}/{name}_{tag}.png')

    if FAST:
        low.hide_render = True
        shots()
        sys.exit()
    unwrap(low, 0.002, 66)
    bake(high, low, size, ext, reach, 0.8, 0.7)
    high.hide_render = True
    shots()
    high.hide_set(True)
    bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{name}.blend', compress=True)
    glb(f'{OUT}/{name}.glb', [low], 2048)
    # the game's copy keeps only the colour, which has the shade in it: flat walls look the same without the rest, and draw faster
    t = low.data.materials[0].node_tree
    p = next(x for x in t.nodes if x.type == 'BSDF_PRINCIPLED')
    for k in ('Roughness', 'Metallic', 'Normal'):
        for q in list(p.inputs[k].links):
            t.links.remove(q)
    glb(f'{OUT}/{name}_game.glb', [low], game, 82, 'WEBP')
