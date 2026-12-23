"""The six-wheeled army truck with a canvas cover. +x is the front. After the folder: kept (the army looks after its own)
or hit (the wrecked convoy), and fast for a quick draft."""
import os, sys, math

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from car import *

PAINT = paint('#565b40', '#646949', '#777a59', '#474c37', rusty=-0.14, low=0.4)
GLASS = glass(0.55)
CANVAS = plain('canvas', '#686a49', '#77784f', 0.97, 0, 5, 0.3, 0.3)
BOARD = plain('board', '#565a3f', '#6a6b4a', 0.9, 0, 9, 0.45)
RACK = plain('rack', '#33362a', '#3f4132', 0.85, 0.1, 12, 0.45)

# ---- Cab, hood and front wings ----
FX, WZ, WR = 2.5, 0.5, 0.5
g = Grid((0.76, -1.13, 0.72), (3.42, 1.13, 2.45), 0.016 if FAST else 0.0085)
ay = np.abs(g.y)
half = 0.98 - 0.06 * step(1.62, 2.3, g.z)
cab = poly2(g.x, g.z, [(0.85, 0.85), (2.08, 0.85), (2.08, 1.62), (1.82, 2.27), (1.7, 2.34), (0.94, 2.34), (0.85, 2.26)])
cab = both(cab + 0.05 * (g.y / 0.95) ** 2 * step(2.0, 2.3, g.z), ay - half, 0.06)
inner = both(poly2(g.x, g.z, [(0.91, 0.95), (1.98, 0.95), (2.0, 1.6), (1.75, 2.22), (1.66, 2.27), (0.98, 2.27), (0.91, 2.2)]), ay - (half - 0.06), 0.04)
shell = cut(cab, inner)
front = both(poly2(g.x, g.z, [(1.98, 1.69), (1.78, 2.2), (2.2, 2.4), (2.5, 1.8)]), both(ay - (half - 0.1), 0.028 - ay), 0.03)
sides = both(poly2(g.x, g.z, [(1.06, 1.62), (1.93, 1.62), (1.7, 2.18), (1.06, 2.18)]), 0.5 - ay, 0.035)
sides = cut(sides, box(g, (1.72, 0, 1.9), (0.012, 2, 0.4)))
back = np.maximum(box(g, (0.85, 0, 1.88), (0.2, 0.42, 0.2), 0.04), g.x - 1.2)
for w in (front, sides, back):
    shell = cut(shell, w)
hw = 0.66 - 0.13 * step(2.1, 3.2, g.x)
hood = both(poly2(g.x, g.z, [(2.0, 0.85), (3.24, 0.85), (3.26, 1.42), (3.17, 1.52), (2.0, 1.63)]) + 0.09 * (g.y / 0.65) ** 2 * step(1.2, 1.5, g.z), ay - hw, 0.07)
wing = both(poly2(g.x, g.z, [(1.66, 0.8), (1.92, 1.27), (3.12, 1.27), (3.34, 1.12), (3.34, 0.8)]), both(ay - 1.05, 0.5 - ay), 0.05)
truck = np.minimum(shell, smin(hood, wing, 0.05))
truck = cut(truck, both(np.sqrt((g.x - FX) ** 2 + (g.z - WZ) ** 2) - 0.62, 0.52 - ay, 0.02))
truck = cut(truck, box(g, (2.6, 0, 0.8), (0.55, 0.45, 0.35), 0.03))
for i in range(-5, 6):  # upright slots in the nose
    truck = cut(truck, box(g, (3.25, i * 0.078, 1.2), (0.05, 0.022, 0.19), 0.015))
for s in (-1, 1):
    for i in range(5):  # vents along the hood
        truck = cut(truck, box(g, (2.3 + i * 0.11, s * 0.63, 1.41), (0.026, 0.06, 0.065), 0.01, (0, 0.25, 0)))


def groove(outline, depth, w=0.007):
    global truck
    truck = cut(truck, np.maximum(np.abs(outline) - w, depth))


groove(poly2(g.x, g.z, [(1.0, 0.92), (1.72, 0.92), (1.99, 1.25), (1.99, 1.6), (1.74, 2.24), (1.0, 2.24)]), np.where(g.x < 2.05, half - 0.028 - ay, 1))
groove(poly2(g.x, g.y, [(2.13, -0.5), (3.14, -0.42), (3.14, 0.42), (2.13, 0.5)]), 1.4 - g.z)
groove(np.abs(g.y) - 0.0, np.maximum(1.45 - g.z, 2.13 - g.x), 0.005)
groove(box(g, (1.35, 0, 2.33), (0.22, 0.24, 0.2), 0.05), 2.31 - g.z)


def dent(c, r, depth):
    global truck
    truck = truck + depth * np.exp(-(((g.x - c[0]) / r[0]) ** 2 + ((g.y - c[1]) / r[1]) ** 2 + ((g.z - c[2]) / r[2]) ** 2))


if HIT:
    dent((3.3, 0.9, 1.2), (0.3, 0.3, 0.2), 0.1)
    dent((1.4, -0.98, 1.2), (0.3, 0.2, 0.25), 0.04)
    dent((2.7, 0.15, 1.6), (0.35, 0.35, 0.12), 0.05)
dense = g.mesh(truck, 'cab', PAINT)
H.append(dense)
L.append(thin(dense, 4600))

# ---- Canvas: sags between the hoops, open at the back ----
g = Grid((-3.5, -1.2, 1.62), (0.76, 1.2, 2.98), 0.024 if FAST else 0.0125)
arch = [(-1.07, 1.5), (-1.07, 2.3)] + [(-1.07 * math.cos(a) ** 0.7, 2.3 + 0.56 * math.sin(a) ** 0.8) for a in np.linspace(0.15, math.pi / 2, 9)]
arch += [(-y, z) for y, z in arch[::-1]]
hoop = (g.x + 3.38) / 1.0
sag = 0.045 * np.sin(hoop * math.pi) ** 2 * step(1.75, 2.1, g.z)
fold = 0.012 * np.sin(g.x * 9 + 5 * np.sin(g.z * 3.1 + g.y * 2) + 2 * np.sin(g.y * 5)) * step(0.02, 0.2, np.abs(np.sin(hoop * math.pi)))
d = poly2(g.y, g.z, arch) + sag + fold
cover = both(d, np.maximum(-3.42 - g.x, g.x - 0.68), 0.04)
cover = cut(cover, np.maximum(d + 0.045, g.x - 0.62))
cover = np.maximum(cover, 1.7 + 0.015 * np.sin(g.x * 7) - g.z)
if HIT:  # burnt through
    for c, r in (((-1.0, 0.9, 2.5), 0.42), ((-2.2, -0.7, 2.75), 0.5), ((0.1, -0.95, 2.2), 0.33), ((-2.9, 0.95, 2.15), 0.28), ((-1.4, -1.05, 2.1), 0.2)):
        rag = 0.07 * np.sin(g.x * 17 + 3 * np.sin(g.y * 9)) + 0.05 * np.sin(g.z * 23 + g.x * 11) + 0.05 * np.sin(g.y * 19)
        cover = cut(cover, np.sqrt((g.x - c[0]) ** 2 + (g.y - c[1]) ** 2 + (g.z - c[2]) ** 2) - r + rag)
dense = g.mesh(cover, 'cover', CANVAS)
H.append(dense)
L.append(thin(dense, 3000))
roll = [(-3.44, y, 2.66 - 0.1 * (y / 0.8) ** 2) for y in np.linspace(-0.78, 0.78, 7)]
for a, b in zip(roll, roll[1:]):  # the back flap, rolled up and tied
    add(tube(CANVAS, a, b, 0.07, 8))
for y in (-0.5, 0.5):
    add(cube(RACK, (-3.44, y, 2.62), (0.078, 0.018, 0.085), bevel=0))

# ---- Bed: floor, boards, stakes and tailgate ----
add(cube(BOARD, (-1.36, 0, 1.17), (2.05, 1.08, 0.035), bevel=0.005))
for s in (-1, 1):
    for i in range(4):
        add(cube(BOARD, (-1.36, s * 1.085, 1.27 + i * 0.145), (2.05, 0.017, 0.067), (0, 0.002 * (i - 1), 0), 0.005))
    for x in (-3.3, -2.35, -1.36, -0.38, 0.58):
        add(cube(RACK, (x, s * 1.115, 1.46), (0.035, 0.018, 0.33), bevel=0.004))
    add(cube(RACK, (-1.36, s * 1.0, 1.1), (2.05, 0.05, 0.045), bevel=0))
for i in range(4):
    add(cube(BOARD, (-3.42, 0, 1.27 + i * 0.145), (0.017, 1.06, 0.067), bevel=0.005))
    add(cube(BOARD, (0.68, 0, 1.27 + i * 0.145), (0.017, 1.06, 0.067), bevel=0.005))
for y in (-0.8, 0, 0.8):
    add(cube(RACK, (-3.448, y, 1.46), (0.016, 0.035, 0.32), bevel=0.004))
for c, h, a in (((-2.7, 0.45, 1.46), (0.38, 0.3, 0.25), 0.1), ((-2.85, -0.45, 1.4), (0.3, 0.35, 0.19), -0.15), ((-2.75, 0.4, 1.86), (0.28, 0.25, 0.14), -0.2)):
    add(cube(WOOD, c, h, (0, 0, a), 0.012))

# ---- Glass, seats ----
for s in (-1, 1):
    if s < 0 or not HIT:  # the other half is shot out
        pane([(2.03, s * 0.03, 1.65), (2.03, s * 0.88, 1.65), (1.8, s * 0.83, 2.22), (1.8, s * 0.03, 2.22)][::s], GLASS)
    pane([(1.03, s * 0.945, 1.58), (1.96, s * 0.945, 1.58), (1.71, s * 0.9, 2.2), (1.03, s * 0.9, 2.2)], GLASS)
pane([(0.88, 0.45, 1.66), (0.88, -0.45, 1.66), (0.88, -0.45, 2.1), (0.88, 0.45, 2.1)], GLASS)
add(cube(SEAT, (1.25, 0, 1.25), (0.28, 0.85, 0.09), bevel=0.04))
add(cube(SEAT, (0.99, 0, 1.55), (0.06, 0.85, 0.27), (0, -0.1, 0), 0.04))
add(cube(DARK, (1.88, 0, 1.55), (0.1, 0.88, 0.08), bevel=0.02))
add(prim('torus', DARK, (1.68, 0.45, 1.62), (0, -0.7, 0), major_radius=0.21, minor_radius=0.015, major_segments=18, minor_segments=5))

# ---- Frame, tanks, steps ----
for s in (-1, 1):
    add(cube(RACK, (-0.05, s * 0.4, 0.88), (3.35, 0.05, 0.1), bevel=0.01))
    add(cube(RACK, (1.35, s * 0.98, 0.66), (0.33, 0.13, 0.018), bevel=0.005))
    add(cube(RACK, (1.1, s * 0.9, 0.75), (0.02, 0.05, 0.11), bevel=0))
    add(cube(RACK, (1.6, s * 0.9, 0.75), (0.02, 0.05, 0.11), bevel=0))
    add(cube(RUBBER, (-2.86, s * 0.88, 0.72), (0.012, 0.2, 0.24), (0, 0.08, 0), 0))
    add(cube(RACK, (-1.65, s * 0.55, 0.66), (0.62, 0.05, 0.05), bevel=0.02))  # springs
for x in (-2.6, -0.7, 0.4):
    add(cube(RACK, (x, 0, 1.03), (0.05, 1.0, 0.05), bevel=0))
for x in (FX, -1.1, -2.2):
    add(tube(RACK, (x, -0.8, WZ), (x, 0.8, WZ), 0.07, 8))
    add(prim('uv_sphere', RACK, (x, 0, WZ), scale=(0.17, 0.2, 0.17), segments=12, ring_count=8, radius=1))
add(tube(RACK, (1.7, 0, 0.75), (-2.1, 0, 0.55), 0.045, 8))
add(cube(DARK, (2.6, 0, 1.0), (0.5, 0.4, 0.28), bevel=0.02))
add(tube(PAINT, (-0.35, 0.85, 0.78), (0.6, 0.85, 0.78), 0.22, 18))  # fuel
add(cube(RACK, (-0.1, 0.85, 0.78), (0.018, 0.226, 0.226), bevel=0))
add(cube(RACK, (0.35, 0.85, 0.78), (0.018, 0.226, 0.226), bevel=0))
add(cube(PAINT, (0.1, -0.88, 0.8), (0.36, 0.17, 0.2), bevel=0.015))  # tools
add(cube(CHROME, (0.1, -1.055, 0.86), (0.04, 0.008, 0.03), bevel=0))
add(tube(STEEL, (0.79, -0.86, 0.9), (0.79, -0.86, 2.5), 0.045, 9))  # exhaust stack
add(tube(STEEL, (0.79, -0.86, 2.49), (0.72, -0.86, 2.6), 0.045, 9))

# ---- Nose ----
add(cube(PAINT, (3.42, 0, 0.8), (0.05, 1.08, 0.12), bevel=0.02, seg=2))
add(cube(DARK, (3.2, 0, 1.2), (0.01, 0.45, 0.2), bevel=0))
add(cube(LAMP, (3.473, 0.45, 0.8), (0.003, 0.2, 0.055), bevel=0))
add(cube(LAMP, (-3.46, -0.6, 1.02), (0.003, 0.2, 0.055), bevel=0))
for s in (-1, 1):
    add(prim('cylinder', RACK, (3.35, s * 0.79, 1.03), (0, math.pi / 2, 0), vertices=18, radius=0.115, depth=0.08))
    add(prim('uv_sphere', LAMP, (3.385, s * 0.79, 1.03), scale=(0.025, 0.098, 0.098), segments=14, ring_count=7, radius=1))
    for y in (-0.05, 0.05):
        add(tube(RACK, (3.43, s * 0.79 + y, 0.88), (3.43, s * 0.79 + y, 1.18), 0.009, 5))
    add(cube(AMBER, (3.2, s * 0.92, 1.295), (0.04, 0.035, 0.025), bevel=0.006))
    add(prim('torus', RACK, (3.49, s * 0.6, 0.72), (0, math.pi / 2, 0), major_radius=0.05, minor_radius=0.015, major_segments=12, minor_segments=5))
    add(cube(RED, (-3.46, s * 0.92, 1.05), (0.02, 0.06, 0.05), bevel=0.006))
    add(cube(CHROME, (1.12, s * 0.992, 1.46), (0.06, 0.014, 0.014), bevel=0.004))
    add(tube(RACK, (1.98, s * 0.95, 1.55), (2.08, s * 1.13, 1.62), 0.011, 5))
    add(tube(RACK, (2.08, s * 1.13, 1.62), (2.08, s * 1.13, 1.95), 0.011, 5))
    add(cube(RACK, (2.08, s * 1.13, 1.85), (0.014, 0.075, 0.13), bevel=0.012))
    add(tube(DARK, (2.05, s * 0.4, 1.68), (1.9, s * 0.4 + 0.2, 2.02), 0.008, 4))
add(tube(DARK, (1.0, 0.85, 2.3), (0.85, 0.88, 3.35), 0.007, 4))

tyre, flat = wheel(size=1.3), wheel(True, 1.3)
for x, a in ((FX, 0.3), (-1.1, 1.1), (-2.2, 0.8)):
    gone = HIT and x != -1.1
    put((x, 0.88, WZ - 0.085 * gone), (0 if gone else a, 0, Q), flat if gone else tyre)
    put((x, -0.88, WZ), (a + 0.5, 0, -Q), tyre)
for o in tyre + flat:
    bpy.data.objects.remove(o)
high, low = join(H, 'truck_dense'), join(L, 'truck')
for o in (high, low):  # leans on its flat tyres
    for v in o.data.vertices:
        if v.co.z > 0.62 and HIT:
            v.co.z -= 0.07 * min(1, max(0, (v.co.y + 0.9) / 1.8))
    o.data.update()
finish('truck', high, low, 13, 1.3)
