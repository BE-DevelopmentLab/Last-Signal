"""The rest of the vehicles. +x is the front. After the folder: bus, van, semi, boxtrailer, tractor, atv, untruck or apc,
then the state (worn, or kept for the ones somebody looks after), and fast for a quick draft."""
import os, sys, math

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from car import *

WHICH = next(w for w in ('bus', 'van', 'semi', 'boxtrailer', 'tractor', 'atv', 'untruck', 'apc') if w in sys.argv)
BLACK = plain('black', '#1d1d1c', '#2b2a28', 0.7, 0, 12, 0.4)
FRAME = plain('frame', '#2b2a27', '#3a3833', 0.85, 0.1, 12, 0.5)
WINDOW = plain('window', '#1c2427', '#354143', 0.2, 0, 3, 0.35, 0.03)


def grid(lo, hi, fine, quick):
    return Grid(lo, hi, quick if FAST else fine)


def solid(g, d, mat, n, name='body'):
    o = g.mesh(d, name, mat)
    H.append(o)
    L.append(thin(o, n))


def arch(g, d, x, z, r, inside):
    """Room for a wheel on each side."""
    return cut(d, both(np.sqrt((g.x - x) ** 2 + (g.z - z) ** 2) - r, inside - np.abs(g.y), 0.02))


def words(mat, text, size, c, turn, tilt=Q):
    """Painted letters, on the detailed one only. turn: which way they face, 0 for -y. tilt: 0 lies flat."""
    bpy.ops.object.text_add(location=c, rotation=(tilt, 0, turn))
    o = bpy.context.object
    o.data.body, o.data.size, o.data.extrude, o.data.align_x, o.data.align_y = text, size, 0.004, 'CENTER', 'CENTER'
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    o.data.materials.clear()
    o.data.materials.append(mat)
    H.append(o)


def both_sides(mat, text, size, x, y, z):
    words(mat, text, size, (x, -y, z), 0)
    words(mat, text, size, (x, y, z), math.pi)


def wheels(axles, y, z, size, twin=(), wide=1.0, knobbly=False):
    w = wheel(size=size, wide=wide, knobbly=knobbly)
    for i, x in enumerate(axles):
        for s in (-1, 1):
            put((x, s * y, z), (i * 0.7 + s, 0, s * Q), w)
            if x in twin:
                at = (x, s * (y - 0.3 * wide * size), z)  # the inner one of a pair: a plain drum will do
                H.append(copy(w[0]))
                H[-1].location, H[-1].rotation_euler = at, (i + s, 0, s * Q)
                L.append(prim('cylinder', RUBBER, at, (Q, 0, 0), vertices=14, radius=0.385 * size, depth=0.25 * wide * size))
    for o in w:
        bpy.data.objects.remove(o)


def lamp(x, y, z, r, face=1, mat=None):
    H.append(prim('cylinder', CHROME, (x, y, z), (0, Q, 0), vertices=20, radius=r * 1.18, depth=0.04))
    H.append(prim('uv_sphere', mat or LAMP, (x + 0.02 * face, y, z), scale=(0.025, r, r), segments=16, ring_count=8, radius=1))
    L.append(prim('cylinder', CHROME, (x + 0.01 * face, y, z), (0, Q, 0), vertices=9, radius=r * 1.18, depth=0.06))


def mirror(x, y, z, out=0.25, h=0.18):
    for s in (-1, 1):
        add(tube(FRAME, (x, s * y, z - 0.1), (x + 0.12, s * (y + out), z), 0.013, 5))
        add(cube(BLACK, (x + 0.12, s * (y + out), z), (0.025, 0.09, h), bevel=0.012))


def ends(high, low, name, dist, z):
    finish(name, high, low, dist, z)


if WHICH == 'bus':  # 10.6 x 2.4 x 3.1, a county school bus
    PAINT = paint('#b98a2c', '#c79a3c', '#c4a55c', '#94702a', rusty=-0.05, low=0.1)
    g = grid((-5.4, -1.3, 0.5), (5.4, 1.3, 3.2), 0.017, 0.03)
    ay = np.abs(g.y)
    roof_ = poly2(g.y, g.z, [(-1.17, 0.72), (1.17, 0.72), (1.18, 2.35), (1.08, 2.78), (0.8, 2.99), (0, 3.08), (-0.8, 2.99), (-1.08, 2.78), (-1.18, 2.35)])
    shell = both(roof_, np.maximum(-5.25 - g.x, g.x - 3.35 - 0.12 * step(2.9, 1.9, g.z)), 0.09)
    hood = both(poly2(g.x, g.z, [(3.2, 0.72), (5.1, 0.72), (5.14, 1.45), (4.95, 1.62), (3.2, 1.86)]) + 0.1 * (g.y / 0.8) ** 2 * step(1.3, 1.6, g.z), ay - (0.82 - 0.12 * step(3.4, 5.1, g.x)), 0.08)
    wing = both(poly2(g.x, g.z, [(3.2, 0.72), (3.2, 1.36), (4.75, 1.3), (5.08, 1.12), (5.1, 0.72)]), ay - 1.12, 0.09)
    d = np.minimum(shell, smin(hood, wing, 0.07))
    d = arch(g, d, 4.1, 0.5, 0.63, 0.55)
    d = arch(g, d, -2.75, 0.5, 0.6, 0.6)
    WX = [-4.62 + i * 0.72 for i in range(10)]
    for x in WX:
        d = cut(d, both(box(g, (x, 0, 2.12), (0.3, 2, 0.32), 0.05), 1.135 - ay, 0.0))
    d = cut(d, np.maximum(box(g, (3.3, 0, 2.3), (0.35, 1.0, 0.42), 0.06), 3.36 - g.x + 0.12 * (g.z - 2.9)))
    d = cut(d, both(box(g, (2.95, 0, 1.85), (0.27, 2, 0.95), 0.04), g.y + 1.13, 0))  # the folding door, on the right
    d = cut(d, both(box(g, (2.85, 0, 2.2), (0.27, 2, 0.34), 0.05), 1.135 - g.y, 0))
    for i in range(-4, 5):
        d = cut(d, box(g, (5.14, i * 0.075, 1.2), (0.05, 0.022, 0.17), 0.01))
    solid(g, d, PAINT, 4000)
    for s in (-1, 1):
        for x in WX:
            add(cube(WINDOW, (x, s * 1.145, 2.12), (0.3, 0.008, 0.32), bevel=0))
            add(cube(FRAME, (x, s * 1.155, 2.14), (0.3, 0.01, 0.013), bevel=0))
        for z in (0.98, 1.34, 1.66):  # the black rails
            add(cube(BLACK, (-1.0, s * 1.185, z), (4.24, 0.012, 0.028), bevel=0))
        lamp(5.1, s * 0.62, 1.18, 0.1)
        lamp(3.42, s * 0.72, 2.86, 0.085, 1, RED)
        lamp(3.44, s * 0.48, 2.9, 0.075, 1, AMBER)
        for y, m in ((0.72, RED), (0.48, AMBER)):
            lamp(-5.25, s * y, 2.86, 0.08, -1, m)
        add(cube(RED, (-5.27, s * 0.95, 1.2), (0.015, 0.08, 0.08), bevel=0))
        add(cube(WINDOW, (-5.258, s * 0.75, 2.1), (0.01, 0.22, 0.3), bevel=0))
        add(cube(FRAME, (-0.6, s * 0.42, 0.72), (4.6, 0.05, 0.1), bevel=0))
    add(cube(WINDOW, (2.85, 1.145, 2.2), (0.27, 0.008, 0.34), bevel=0))
    for x in (2.82, 3.09):
        add(cube(WINDOW, (x, -1.14, 1.85), (0.115, 0.008, 0.88), bevel=0))
        add(cube(FRAME, (x + 0.13, -1.145, 1.85), (0.015, 0.014, 0.93), bevel=0))
    pane([(3.43, -0.95, 1.92), (3.43, 0.95, 1.92), (3.36, 0.95, 2.68), (3.36, -0.95, 2.68)], WINDOW)
    add(cube(FRAME, (3.41, 0, 2.3), (0.02, 0.02, 0.38), bevel=0))
    add(cube(PAINT, (-5.262, 0, 1.75), (0.012, 0.42, 0.85), bevel=0.004))
    add(cube(WINDOW, (-5.278, 0, 2.15), (0.006, 0.33, 0.28), bevel=0))
    for x, t in ((5.24, 1), (-5.34, 1)):
        add(cube(BLACK, (x, 0, 0.72), (0.06, 1.14, 0.13), bevel=0.02))
    both_sides(BLACK, 'UNICOI COUNTY SCHOOLS', 0.23, -0.9, 1.19, 1.5)
    words(BLACK, 'SCHOOL BUS', 0.135, (3.405, 0, 2.84), Q)
    words(BLACK, 'SCHOOL BUS', 0.135, (-5.262, 0, 2.86), -Q)
    add(cube(RED, (1.9, 1.215, 1.5), (0.2, 0.015, 0.2), bevel=0))
    mirror(3.5, 1.05, 2.1)
    wheels((4.1, -2.75), 0.97, 0.5, 1.3, twin=(-2.75,))
    for x in (4.1, -2.75):
        add(tube(FRAME, (x, -0.85, 0.5), (x, 0.85, 0.5), 0.07, 8))
    end = ('bus', 17, 1.5)

elif WHICH == 'van':  # 5.8 x 2 x 2.1, fifteen seats and the church's name on the side
    PAINT = paint('#aeaca2', '#bab8ae', '#b7b3a4', '#8e8b80', rusty=-0.04)
    g = grid((-2.95, -1.1, 0.3), (2.95, 1.1, 2.2), 0.011, 0.02)
    ay = np.abs(g.y)
    half = 1.0 - 0.13 * step(1.2, 2.05, g.z) - 0.05 * step(1.9, 2.8, g.x)
    d = both(poly2(g.x, g.z, [(-2.8, 0.42), (2.75, 0.42), (2.82, 0.95), (2.68, 1.13), (2.05, 1.26), (1.35, 2.02), (1.1, 2.1), (-2.6, 2.1), (-2.76, 1.95)]) + 0.05 * (g.y / 0.9) ** 2 * step(1.8, 2.1, g.z), ay - half, 0.09)
    for x in (1.92, -1.6):
        d = arch(g, d, x, 0.37, 0.46, 0.62)
    SIDE = [(-2.15, 0.48), (-1.05, 0.5), (0.08, 0.5)]
    for x, w in SIDE:
        d = cut(d, both(box(g, (x, 0, 1.58), (w, 2, 0.27), 0.06), half - 0.028 - ay, 0))
    d = cut(d, both(poly2(g.x, g.z, [(0.82, 1.3), (1.86, 1.3), (1.36, 1.85), (0.82, 1.85)]), half - 0.028 - ay, 0.0))
    d = cut(d, both(poly2(g.x, g.z, [(1.95, 1.33), (1.38, 1.95), (1.8, 2.2), (2.4, 1.5)]), ay - 0.8, 0.03))
    d = cut(d, box(g, (2.83, 0, 0.88), (0.05, 0.5, 0.1), 0.02))
    for x in (0.7, 1.95, -0.52):  # door gaps
        d = cut(d, np.maximum(np.abs(g.x - x) - 0.006, np.maximum(half - 0.02 - ay, np.abs(g.z - 1.2) - 0.72)))
    solid(g, d, PAINT, 3400)
    for s in (-1, 1):
        for x, w in SIDE:
            add(cube(WINDOW, (x, s * 0.922, 1.58), (w, 0.008, 0.26), (s * 0.15, 0, 0), bevel=0))
        pane([(0.84, s * 0.965, 1.3), (1.84, s * 0.95, 1.3), (1.36, s * 0.89, 1.84), (0.84, s * 0.9, 1.84)][::s], WINDOW)
        add(cube(plain('stripe', '#6b2f2b', '#7a3a34', 0.6), (-0.5, s * 1.0, 1.03), (1.9, 0.006, 0.055), bevel=0))
        lamp(2.8, s * 0.72, 0.9, 0.1)
        add(cube(RED, (-2.79, s * 0.86, 1.1), (0.015, 0.06, 0.2), bevel=0))
        add(cube(WINDOW, (-2.75, s * 0.42, 1.6), (0.01, 0.34, 0.25), (0, 0.1, 0), bevel=0))
        add(cube(CHROME, (0.95, s * 1.01, 1.12), (0.06, 0.012, 0.014), bevel=0))
    pane([(1.98, -0.78, 1.32), (1.98, 0.78, 1.32), (1.42, 0.74, 1.93), (1.42, -0.74, 1.93)], WINDOW)
    for i in range(4):
        add(cube(BLACK, (2.812, 0, 0.82 + i * 0.045), (0.012, 0.48, 0.012), bevel=0))
    for x in (2.86, -2.86):
        add(cube(CHROME, (x, 0, 0.56), (0.05, 0.96, 0.085), bevel=0.02))
    add(cube(DARK, (0, 0, 0.42), (2.4, 0.6, 0.06), bevel=0))
    both_sides(plain('ink', '#5e2a27', '#6b332f', 0.6), 'FLAG POND CHURCH', 0.17, -0.75, 1.005, 1.2)
    mirror(1.75, 0.95, 1.38, 0.14, 0.1)
    wheels((1.92, -1.6), 0.85, 0.37, 0.96)
    end = ('van', 10, 0.95)

elif WHICH == 'semi':  # 7.2 x 2.5 x 3.7: a long-nosed road tractor with a sleeper
    PAINT = paint('#2f4a5c', '#3a586b', '#5b7180', '#263c4b', rusty=-0.1, low=0.3)
    g = grid((-0.95, -1.3, 0.6), (3.75, 1.3, 3.75), 0.015, 0.027)
    ay = np.abs(g.y)
    cab = both(poly2(g.x, g.z, [(-0.8, 0.95), (1.75, 0.95), (1.78, 1.95), (1.42, 2.72), (0.7, 3.15), (-0.5, 3.6), (-0.8, 3.6)]) + 0.05 * g.y ** 2 * step(2.5, 3.4, g.z), ay - (1.14 - 0.06 * step(0.9, 1.8, g.x)), 0.1)
    hood = both(poly2(g.x, g.z, [(1.6, 1.0), (3.5, 1.0), (3.52, 1.72), (3.38, 1.85), (1.6, 2.06)]) + 0.13 * (g.y / 0.7) ** 2 * step(1.5, 1.9, g.z), ay - (0.78 - 0.16 * step(1.8, 3.5, g.x)), 0.07)
    wing = both(poly2(g.x, g.z, [(1.95, 0.75), (2.2, 1.38), (3.3, 1.42), (3.52, 1.2), (3.55, 0.75)]), both(ay - 1.18, 0.5 - ay), 0.08)
    d = np.minimum(cab, smin(hood, wing, 0.06))
    d = arch(g, d, 2.75, 0.52, 0.68, 0.5)
    d = cut(d, both(box(g, (1.62, 0, 2.33), (0.4, 2, 0.31), 0.04, (0, -0.44, 0)), ay - 0.98, 0.0) + 0.0)
    d = cut(d, both(poly2(g.x, g.z, [(0.62, 1.98), (1.6, 1.98), (1.3, 2.62), (0.62, 2.62)]), 1.05 - ay, 0))
    for x in (0.5, 1.68):
        d = cut(d, np.maximum(np.abs(g.x - x) - 0.008, np.maximum(1.06 - ay, np.abs(g.z - 1.9) - 0.85)))
    d = cut(d, box(g, (3.52, 0, 1.4), (0.05, 0.42, 0.34), 0.03))
    solid(g, d, PAINT, 3600)
    pane([(1.79, -0.95, 1.98), (1.79, 0.95, 1.98), (1.46, 0.92, 2.66), (1.46, -0.92, 2.66)], WINDOW)
    add(cube(FRAME, (1.63, 0, 2.32), (0.015, 0.02, 0.36), (0, -0.45, 0), bevel=0))
    for i in range(9):
        add(cube(CHROME, (3.5, -0.38 + i * 0.095, 1.4), (0.015, 0.018, 0.33), bevel=0))
    for s in (-1, 1):
        pane([(0.64, s * 1.075, 1.99), (1.58, s * 1.06, 1.99), (1.29, s * 1.06, 2.6), (0.64, s * 1.075, 2.6)][::s], WINDOW)
        add(cube(WINDOW, (-0.25, s * 1.142, 2.35), (0.2, 0.008, 0.17), bevel=0))
        lamp(3.5, s * 0.92, 1.1, 0.1)
        add(tube(CHROME, (-0.98, s * 0.95, 0.9), (-0.98, s * 0.95, 3.75), 0.075, 9))
        add(tube(CHROME, (0.05, s * 0.98, 0.72), (1.35, s * 0.98, 0.72), 0.27, 14))
        add(cube(FRAME, (-0.5, s * 0.42, 0.82), (3.6, 0.05, 0.12), bevel=0))
        add(cube(CHROME, (1.6, s * 1.02, 0.5), (0.28, 0.13, 0.02), bevel=0))
        for x in (-1.75, -3.05):  # guards over the wheels
            add(cube(BLACK, (x, s * 0.95, 1.1), (0.42, 0.28, 0.015), bevel=0))
        add(cube(RUBBER, (-3.72, s * 0.95, 0.65), (0.012, 0.28, 0.33), bevel=0))
        add(cube(RED, (-3.85, s * 0.6, 0.85), (0.02, 0.1, 0.05), bevel=0))
    for y in (-0.7, -0.35, 0, 0.35, 0.7):
        add(cube(AMBER, (0.72, y, 3.16), (0.05, 0.05, 0.03), bevel=0))
    add(cube(CHROME, (3.64, 0, 0.72), (0.06, 1.2, 0.2), bevel=0.03))
    add(cube(FRAME, (-2.4, 0, 1.08), (0.55, 0.45, 0.05), bevel=0.02))
    add(cube(FRAME, (-4.05, 0, 0.8), (0.06, 0.5, 0.1), bevel=0))
    add(cube(DARK, (2.4, 0, 0.95), (0.9, 0.4, 0.25), bevel=0))
    mirror(1.68, 1.08, 2.2, 0.26, 0.26)
    wheels((2.75, -1.75, -3.05), 0.98, 0.51, 1.32, twin=(-1.75, -3.05))
    end = ('semi', 13, 1.7)

elif WHICH == 'boxtrailer':  # 12.2 x 2.5 x 4: its front, where the tractor hooks on, is at +x
    m = Mat('side')
    x, n = m.axis(i=0), m.noise(2.5, 5, 0.6)
    rib = m.ramp(m.math('ABSOLUTE', m.add(m.math('FRACT', m.add(m.mul(x, 1 / 0.61), 50)), -0.5)), 0.47, 0.49)
    c = m.mix(m.ramp(n, 0.35, 0.65), '#a9a89f', '#b7b5ab')
    c = m.mix(m.mul(rib, 0.45), c, '#6f6c64')
    c = m.mix(m.mul(m.ramp(m.noise(5, 5, 0.65, stretch=(1, 1, 0.06), seed=5), 0.5, 0.72), 0.6), c, '#6e6252')
    c = m.mix(m.mul(m.ramp(m.axis(), 2.0, 1.1), 0.5), c, '#6b5d49')
    SKIN = m.done(c, 0.6, 0.0, m.mul(rib, -1), 0.5, 0.01)
    add(cube(SKIN, (0, 0, 2.55), (6.1, 1.25, 1.42), bevel=0.03))
    for s in (-1, 1):
        for z in (1.17, 3.93):
            add(cube(CHROME, (0, s * 1.245, z), (6.11, 0.025, 0.06), bevel=0))
        for i in range(6):
            add(cube(RED if i % 2 else LAMP, (-5 + i * 2, s * 1.273, 1.17), (0.25, 0.004, 0.03), bevel=0))
        add(cube(FRAME, (-0.2, s * 0.5, 1.02), (5.7, 0.05, 0.1), bevel=0))
        add(cube(FRAME, (3.0, s * 0.75, 0.55), (0.06, 0.06, 0.48), bevel=0))  # legs
        add(cube(FRAME, (3.0, s * 0.75, 0.04), (0.14, 0.14, 0.03), bevel=0))
        add(cube(RUBBER, (-5.85, s * 0.95, 0.68), (0.012, 0.28, 0.35), bevel=0))
        add(cube(RED, (-6.12, s * 1.05, 1.17), (0.015, 0.1, 0.045), bevel=0))
        for y in (0.3, 0.95):  # door bars
            add(tube(CHROME, (-6.14, s * y, 1.2), (-6.14, s * y, 3.88), 0.018, 5))
            add(cube(CHROME, (-6.15, s * (y - 0.1), 2.0), (0.015, 0.13, 0.025), bevel=0))
        add(tube(FRAME, (-6.05, s * 0.6, 1.1), (-6.05, s * 0.6, 0.5), 0.04, 5))
    add(cube(BLACK, (-6.12, 0, 2.55), (0.012, 0.012, 1.36), bevel=0))
    add(cube(FRAME, (-6.05, 0, 0.5), (0.05, 1.15, 0.05), bevel=0))
    add(tube(FRAME, (3.0, -0.75, 0.75), (3.0, 0.75, 0.75), 0.035, 5))
    both_sides(plain('line', '#33506a', '#3d5b75', 0.6), 'BLUE RIDGE FREIGHT', 0.62, 0.6, 1.252, 2.75)
    wheels((-3.65, -4.95), 0.98, 0.51, 1.32, twin=(-3.65, -4.95))
    end = ('boxtrailer', 20, 2)

elif WHICH == 'tractor':  # 3.5 x 1.95 x 2: an old open farm tractor, still in use
    PAINT = paint('#7d2e24', '#8b3a2d', '#97594a', '#63251e', rusty=-0.01, low=0.35)
    g = grid((-1.0, -0.55, 0.45), (2.05, 0.55, 1.75), 0.01, 0.018)
    ay = np.abs(g.y)
    hood = both(poly2(g.x, g.z, [(0.1, 1.02), (1.82, 0.98), (1.86, 1.38), (1.74, 1.47), (0.1, 1.55)]) + 0.08 * (g.y / 0.3) ** 2 * step(1.2, 1.45, g.z), ay - 0.27, 0.06)
    nose = both(poly2(g.x, g.z, [(1.45, 0.72), (1.82, 0.72), (1.87, 1.4), (1.45, 1.4)]), ay - 0.25, 0.05)
    d = np.minimum(hood, nose)
    for i in range(7):
        d = cut(d, box(g, (1.87, 0, 0.84 + i * 0.075), (0.04, 0.19, 0.02), 0.008))
    solid(g, d, PAINT, 1500, 'hood')
    IRON = plain('castiron', '#4a4640', '#5a554c', 0.85, 0.1, 9, 0.7)
    for c, h in (((0.75, 0, 0.82), (0.7, 0.2, 0.2)), ((-0.15, 0, 0.8), (0.45, 0.24, 0.24)), ((-0.72, 0, 0.8), (0.28, 0.3, 0.27))):
        add(cube(IRON, c, h, bevel=0.04))
    add(tube(IRON, (-0.72, -0.8, 0.76), (-0.72, 0.8, 0.76), 0.1, 10))
    add(tube(IRON, (1.45, -0.68, 0.42), (1.45, 0.68, 0.42), 0.045, 7))
    add(cube(IRON, (1.45, 0, 0.58), (0.1, 0.1, 0.17), bevel=0.02))
    add(tube(STEEL, (1.1, 0.12, 1.45), (1.1, 0.12, 2.05), 0.032, 8))
    add(tube(FRAME, (0.62, -0.1, 1.5), (0.62, -0.1, 1.72), 0.045, 8))
    for s in (-1, 1):
        lamp(1.6, s * 0.36, 1.22, 0.075)
        for i in range(6):  # wings over the big wheels
            a = 0.35 + i * 0.42
            add(cube(PAINT, (-0.72 + 0.84 * math.cos(a), s * 0.62, 0.76 + 0.84 * math.sin(a)), (0.18, 0.17, 0.012), (0, Q - a, 0), bevel=0))
        add(cube(FRAME, (0.05, s * 0.42, 0.62), (0.28, 0.2, 0.015), bevel=0))
    add(tube(DARK, (0.12, 0, 1.45), (-0.22, 0, 1.68), 0.018, 6))
    add(prim('torus', DARK, (-0.23, 0, 1.69), (0, -0.6, 0), major_radius=0.2, minor_radius=0.015, major_segments=16, minor_segments=5))
    add(cube(SEAT, (-0.72, 0, 1.3), (0.2, 0.22, 0.05), bevel=0.03))
    add(cube(SEAT, (-0.92, 0, 1.47), (0.04, 0.22, 0.15), (0, -0.15, 0), 0.03))
    add(cube(IRON, (-0.75, 0, 1.15), (0.05, 0.05, 0.13), bevel=0))
    for s in (-1, 1):
        add(tube(IRON, (-0.95, s * 0.28, 0.6), (-1.55, s * 0.36, 0.55), 0.025, 6))
    big = wheel(size=1.98, wide=1.25)
    small = wheel(size=1.08, wide=0.75, knobbly=False)
    for s in (-1, 1):
        put((-0.72, s * 0.8, 0.76), (s, 0, s * Q), big)
        put((1.45, s * 0.68, 0.415), (0.4 + s, 0, s * Q), small)
    for o in big + small:
        bpy.data.objects.remove(o)
    end = ('tractor', 7, 0.95)

elif WHICH == 'atv':  # 2 x 1.15 x 1.15
    PAINT = paint('#4a5a3a', '#566745', '#74805f', '#3a4730', rusty=-0.3, low=0.0)
    g = grid((-1.05, -0.62, 0.3), (1.1, 0.62, 1.05), 0.0075, 0.013)
    ay = np.abs(g.y)
    mid = both(poly2(g.x, g.z, [(-0.75, 0.55), (0.72, 0.5), (0.85, 0.72), (0.55, 0.9), (0.22, 0.84), (-0.7, 0.76)]), ay - 0.17, 0.05)
    fr = both(poly2(g.x, g.z, [(0.28, 0.6), (0.4, 0.74), (0.72, 0.79), (0.98, 0.7), (1.02, 0.6), (0.9, 0.7), (0.7, 0.735), (0.45, 0.68)]), ay - 0.54, 0.012)
    bk = both(poly2(g.x, g.z, [(-0.25, 0.6), (-0.4, 0.76), (-0.75, 0.79), (-0.98, 0.7), (-1.0, 0.6), (-0.9, 0.7), (-0.7, 0.735), (-0.45, 0.7)]), ay - 0.54, 0.012)
    d = smin(mid, smin(fr, bk, 0.02), 0.05)
    solid(g, d, PAINT, 1500)
    add(cube(SEAT, (-0.28, 0, 0.88), (0.42, 0.14, 0.055), (0, 0.04, 0), 0.04))
    for x, w in ((0.7, 0.24), (-0.72, 0.27)):  # racks
        for i in range(5):
            add(tube(FRAME, (x - w, -0.32 + i * 0.16, 0.9), (x + w, -0.32 + i * 0.16, 0.9), 0.011, 5))
        for k in (-1, 1):
            add(tube(FRAME, (x + k * w, -0.36, 0.9), (x + k * w, 0.36, 0.9), 0.013, 5))
            add(tube(FRAME, (x, k * 0.3, 0.9), (x, k * 0.25, 0.74), 0.012, 5))
    add(cube(plain('bag', '#5c5a42', '#6a6750', 0.96, 0, 6, 0.4), (-0.72, 0, 1.0), (0.2, 0.3, 0.095), bevel=0.05))
    add(tube(FRAME, (0.42, 0, 0.85), (0.27, 0, 1.08), 0.022, 6))
    for s in (-1, 1):
        add(tube(FRAME, (0.27, 0, 1.08), (0.14, s * 0.38, 1.11), 0.013, 6))
        add(tube(RUBBER, (0.175, s * 0.28, 1.1), (0.14, s * 0.39, 1.11), 0.021, 7))
        lamp(0.93, s * 0.2, 0.64, 0.055)
        add(cube(RED, (-0.96, s * 0.3, 0.66), (0.012, 0.05, 0.025), bevel=0))
        add(cube(FRAME, (0.02, s * 0.32, 0.36), (0.3, 0.13, 0.015), bevel=0))
        for x in (0.62, -0.62):
            add(tube(FRAME, (x, s * 0.1, 0.45), (x, s * 0.45, 0.31), 0.022, 5))
    add(cube(DARK, (0, 0, 0.48), (0.42, 0.17, 0.14), bevel=0.03))
    add(tube(FRAME, (0.98, -0.25, 0.5), (0.98, 0.25, 0.5), 0.018, 5))
    wheels((0.62, -0.62), 0.45, 0.3, 0.78, wide=1.35, knobbly=True)
    end = ('atv', 4.4, 0.5)

elif WHICH == 'apc':  # 6.8 x 2.5 x 2.7 with its turret: a six-wheeled armored carrier in UN white
    PAINT = paint('#b9bab4', '#c3c4be', '#bdbcb2', '#9a9b95', rusty=-0.3, low=0.35)
    g = grid((-3.6, -1.35, 0.4), (3.6, 1.35, 2.35), 0.0125, 0.023)
    ay = np.abs(g.y)
    # the hull is a wedge at the nose, and its sides lean in above and below the widest line
    side = poly2(g.x, g.z, [(-3.3, 0.95), (-3.05, 0.6), (2.6, 0.6), (3.4, 1.12), (3.3, 1.28), (1.75, 1.95), (-3.2, 1.95)])
    lean = np.maximum(ay - 1.22 + 0.36 * np.maximum(0, g.z - 1.25), ay - 1.22 + 0.5 * np.maximum(0, 1.1 - g.z))
    d = both(side, lean, 0.025)
    AX = (2.05, 0.1, -1.75)
    for x in AX:
        d = arch(g, d, x, 0.56, 0.68, 0.72)
    for s in (-1, 1):  # side doors, between the first two wheels
        d = cut(d, np.maximum(np.abs(box(g, (1.08, s * 1.1, 1.32), (0.3, 0.6, 0.5), 0.04)) - 0.008, 1.0 - s * g.y - 0.1 * (g.z > 1.6)))
    for y in (-0.45, 0.45):  # hatches over the driver and the commander
        d = np.minimum(d, box(g, (1.35, y, 1.97), (0.27, 0.27, 0.035), 0.03))
    for y in (-0.42, 0.42):
        d = np.minimum(d, box(g, (-2.2, y, 1.965), (0.55, 0.36, 0.03), 0.02))
    d = cut(d, np.maximum(np.abs(box(g, (-3.3, 0, 1.35), (0.4, 0.8, 0.52), 0.04)) - 0.008, g.x + 3.1))  # rear doors
    solid(g, d, PAINT, 3400, 'hull')
    # turret with a heavy machine gun
    add(prim('cylinder', PAINT, (-0.35, 0, 2.0), vertices=20, radius=0.62, depth=0.12))
    tg = grid((-1.1, -0.65, 2.02), (0.35, 0.65, 2.65), 0.0095, 0.018)
    t = both(np.sqrt((tg.x + 0.35) ** 2 + tg.y ** 2) - 0.56 + 0.45 * np.maximum(0, tg.z - 2.2), np.maximum(2.05 - tg.z, tg.z - 2.55), 0.03)
    solid(tg, t, PAINT, 700, 'turret')
    add(cube(PAINT, (0.2, 0, 2.3), (0.14, 0.17, 0.13), bevel=0.02))
    add(tube(BLACK, (0.3, 0.05, 2.31), (1.5, 0.05, 2.37), 0.024, 8))
    add(tube(BLACK, (1.42, 0.05, 2.366), (1.58, 0.05, 2.374), 0.036, 8))
    add(tube(BLACK, (0.3, -0.09, 2.31), (0.72, -0.09, 2.33), 0.018, 6))
    add(prim('cylinder', PAINT, (-0.45, 0, 2.57), vertices=16, radius=0.27, depth=0.05))
    for a in np.linspace(-0.9, 0.9, 4):  # sights round the hatch
        add(cube(WINDOW, (-0.45 + 0.34 * math.cos(a), 0.34 * math.sin(a), 2.58), (0.02, 0.06, 0.03), (0, 0, a), bevel=0))
    for s in (-1, 1):
        for i in range(3):  # smoke launchers
            add(tube(BLACK, (-0.1 - i * 0.075, s * 0.5, 2.24), (0.0 - i * 0.075, s * 0.64, 2.36), 0.032, 7))
        for y in (0.28, 0.62):  # the front blocks of armored glass
            add(cube(WINDOW, (2.0, s * y, 1.86), (0.012, 0.13, 0.06), (0, -1.1, 0), bevel=0))
            add(cube(FRAME, (1.97, s * y, 1.93), (0.09, 0.15, 0.012), bevel=0))
        for x in (-0.6, -1.15, -2.55):  # sight blocks along the sides
            add(cube(WINDOW, (x, s * 1.055, 1.7), (0.1, 0.012, 0.045), (s * 0.35, 0, 0), bevel=0))
        lamp(3.18, s * 0.88, 1.3, 0.085)
        for y in (0.78, 0.98):
            add(tube(FRAME, (3.22, s * y, 1.18), (3.27, s * y, 1.44), 0.011, 5))
        add(cube(AMBER, (3.0, s * 1.06, 1.44), (0.05, 0.035, 0.03), bevel=0))
        add(cube(RED, (-3.29, s * 1.0, 1.12), (0.015, 0.06, 0.05), bevel=0))
        add(prim('torus', FRAME, (3.24, s * 0.55, 0.99), (0, Q, 0), major_radius=0.06, minor_radius=0.018, major_segments=10, minor_segments=5))
        add(cube(PAINT, (-2.5, s * 1.13, 1.52), (0.42, 0.09, 0.14), (s * 0.35, 0, 0), 0.02))  # stowage
        add(cube(FRAME, (1.08, s * 1.12, 0.72), (0.26, 0.09, 0.015), bevel=0))  # step
        for x in (0.6, -0.9):
            add(tube(FRAME, (x - 0.17, s * 1.03, 1.86), (x + 0.17, s * 1.03, 1.86), 0.011, 5))
        for y in (0.12, 0.72):
            add(tube(FRAME, (-3.27, s * y, 1.2), (-3.27, s * y, 1.5), 0.014, 5))
        add(tube(DARK, (-2.95, s * 0.85, 1.95), (-3.0, s * 0.88, 3.7), 0.009, 4))
    add(cube(FRAME, (2.45, 0, 1.655), (0.26, 0.55, 0.012), (0, 0.408, 0), bevel=0))  # louvres over the engine
    add(tube(STEEL, (-1.5, -1.05, 1.84), (-0.35, -1.05, 1.84), 0.075, 9))  # exhaust along the right side
    add(cube(WOOD, (-1.25, 0.55, 2.0), (0.42, 0.14, 0.05), bevel=0.01))
    for s in (-1, 1):
        words(BLACK, 'UN', 0.38, (-0.85, s * 1.147, 1.46), math.pi * (s > 0), Q - 0.346)
    words(BLACK, 'UN', 0.34, (2.99, 0, 1.416), Q, 0.41)
    words(BLACK, 'UN', 0.3, (-3.235, 0, 1.7), -Q)
    wheels(AX, 1.0, 0.56, 1.45, wide=1.25, knobbly=True)
    for x in AX:
        add(tube(FRAME, (x, -0.85, 0.56), (x, 0.85, 0.56), 0.08, 8))
    end = ('apc', 11.5, 1.2)

else:  # untruck, 7.3 x 2.45 x 3.1: a flat-fronted truck with a hard box, all white
    PAINT = paint('#b9bab4', '#c3c4be', '#bdbcb2', '#9a9b95', rusty=-0.3, low=0.35)
    BOX = plain('box', '#b4b5af', '#bfc0ba', 0.7, 0, 3, 0.45)
    g = grid((1.5, -1.3, 0.55), (3.75, 1.3, 2.95), 0.012, 0.022)
    ay = np.abs(g.y)
    d = both(poly2(g.x, g.z, [(1.65, 0.75), (3.55, 0.75), (3.62, 1.55), (3.36, 2.68), (3.2, 2.78), (1.75, 2.78), (1.65, 2.68)]) + 0.05 * g.y ** 2 * step(2.4, 2.8, g.z), ay - (1.16 - 0.07 * step(1.6, 2.7, g.z)), 0.09)
    d = arch(g, d, 2.6, 0.55, 0.68, 0.6)
    d = cut(d, both(poly2(g.x, g.z, [(3.5, 1.66), (3.3, 2.52), (3.8, 2.6), (3.9, 1.6)]), ay - 0.98, 0.03))
    d = cut(d, both(poly2(g.x, g.z, [(1.95, 1.62), (3.36, 1.62), (3.2, 2.42), (1.95, 2.42)]), 1.065 - ay, 0))
    for x in (1.84, 3.44):
        d = cut(d, np.maximum(np.abs(g.x - x) - 0.007, np.maximum(1.05 - ay, np.abs(g.z - 1.75) - 0.75)))
    for i in range(4):
        d = cut(d, box(g, (3.6, 0, 1.08 + i * 0.09), (0.06, 0.55, 0.025), 0.01))
    solid(g, d, PAINT, 2600)
    pane([(3.585, -0.95, 1.69), (3.585, 0.95, 1.69), (3.385, 0.93, 2.5), (3.385, -0.93, 2.5)], WINDOW)
    add(cube(BOX, (-1.1, 0, 2.05), (2.55, 1.22, 1.03), bevel=0.03))
    for s in (-1, 1):
        pane([(1.97, s * 1.09, 1.63), (3.34, s * 1.09, 1.63), (3.19, s * 1.07, 2.4), (1.97, s * 1.07, 2.4)][::s], WINDOW)
        lamp(3.58, s * 0.82, 1.02, 0.1)
        for z in (1.03, 3.05):
            add(cube(CHROME, (-1.1, s * 1.215, z), (2.56, 0.022, 0.04), bevel=0))
        for x in (-3.62, 1.42):
            add(cube(CHROME, (x, s * 1.2, 2.05), (0.04, 0.035, 1.03), bevel=0))
        add(cube(FRAME, (-0.5, s * 0.42, 0.85), (3.3, 0.05, 0.12), bevel=0))
        add(cube(FRAME, (0.6, s * 0.9, 0.72), (0.5, 0.2, 0.2), bevel=0.02))
        add(cube(RUBBER, (-2.85, s * 0.95, 0.68), (0.012, 0.25, 0.28), bevel=0))
        add(cube(RED, (-3.66, s * 0.98, 0.95), (0.02, 0.1, 0.05), bevel=0))
        for y in (0.25, 0.9):
            add(tube(FRAME, (-3.68, s * y, 1.1), (-3.68, s * y, 3.0), 0.016, 5))
    both_sides(BLACK, 'UN', 1.15, -1.1, 1.222, 2.05)
    both_sides(BLACK, 'UN', 0.27, 2.3, 1.165, 1.43)
    words(BLACK, 'UN', 0.22, (3.625, 0, 1.5), Q)
    words(BLACK, 'UN', 0.8, (-3.655, 0, 2.2), -Q)
    add(cube(FRAME, (3.66, 0, 0.72), (0.06, 1.14, 0.14), bevel=0.02))
    add(cube(AMBER, (2.4, 0, 2.85), (0.09, 0.3, 0.055), bevel=0.02))
    add(tube(DARK, (1.75, 1.0, 2.7), (1.7, 1.02, 3.9), 0.008, 4))
    mirror(3.45, 1.08, 2.0, 0.2, 0.2)
    wheels((2.6, -2.05), 0.96, 0.53, 1.38, twin=(-2.05,), knobbly=True)
    end = ('untruck', 13, 1.5)

high, low = join(H, end[0] + '_dense'), join(L, end[0])
finish(end[0], high, low, end[1], end[2])
