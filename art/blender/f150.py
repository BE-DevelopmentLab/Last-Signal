"""The blue F-150 of the intro: a late crew cab with a short bed, kept clean. +x is the front.
blender -b --factory-startup -P art/blender/f150.py -- <folder> kept   (add fast for a quick draft without baking)"""
import os, sys, math

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from car import *

PAINT, GLASS = paint('#1d4a86', '#23559a', sun='#3f70ae', shade='#163a6b', rusty=-0.3), plain('glass', '#1a2226', '#27333a', 0.12, 0, 3, 0.05)
TRIM = plain('trim', '#17181a', '#222427', 0.6, 0.1, 12, 0.3)
LED = plain('led', '#e8eaea', '#d2d8da', 0.2, 0, 8, 0.1)
ALLOY = plain('alloy', '#a5a8aa', '#8d9194', 0.35, 0.5, 10, 0.25)


# ---- Body, cut out of one block ----
FX, RX, WZ = 1.87, -1.82, 0.41
g = Grid((-3.1, -1.15, 0.3), (3.1, 1.15, 2.1), 0.015 if FAST else 0.0085)
ay = np.abs(g.y)
wid = 1.0 - 0.045 * step(1.0, 0.55, g.z) - 0.03 * step(1.08, 1.3, g.z) - 0.1 * step(2.2, 2.95, g.x) ** 2 - 0.02 * step(-2.5, -3.0, g.x)
side = ay - wid
body = poly2(g.x, g.z, [(-2.93, 0.56), (2.8, 0.5), (2.9, 0.62), (2.93, 1.0), (2.84, 1.17), (1.45, 1.29), (-1.2, 1.3), (-2.95, 1.31)])
body = both(body + 0.03 * (g.y / 0.95) ** 2 * step(1.0, 1.2, g.z), side, 0.045)
for s in (-1, 1):  # the raised edges of the hood
    body = smin(body, box(g, (2.05, s * 0.52, 1.2), (0.7, 0.13, 0.05), 0.04), 0.06)
body = body + 0.014 * np.exp(-(((g.z - 1.06) / 0.014) ** 2)) * step(0.02, 0.0, np.abs(side))  # line along the shoulder
body = body + 0.03 * np.exp(-(((g.z - 0.72) / 0.1) ** 2)) * step(0.06, 0.0, np.abs(side)) * step(1.35, 1.2, g.x) * step(-1.2, -1.05, g.x)
for cx in (FX, RX):
    # squarer openings than on the old truck
    ex, ez = np.abs(g.x - cx), np.maximum(g.z - WZ - 0.02, 0)
    r = (ex**3.2 + ez**3.2) ** (1 / 3.2)
    lip = np.sqrt(np.maximum(np.abs(r - 0.51) - 0.02, 0) ** 2 + np.maximum(np.abs(ay - 0.99) - 0.02, 0) ** 2) - 0.018
    body = smin(body, np.maximum(lip, 0.55 - g.z), 0.03)
    body = cut(body, both(r - 0.485, 0.66 - ay, 0.02))
floor = 0.8 + 0.01 * step(-0.3, 0.3, np.sin(g.y * 2 * math.pi / 0.16))
bed = both(poly2(g.x, g.y, [(-2.88, -0.86), (-1.3, -0.86), (-1.3, 0.86), (-2.88, 0.86)]), floor - g.z)
for s in (-1, 1):
    bed = cut(bed, box(g, (RX, s * 0.85, 0.87), (0.52, 0.22, 0.24), 0.05))
body = cut(body, bed)
body = cut(body, box(g, (0, 0, 0.5), (2.7, 0.72, 0.1)))
body = cut(body, box(g, (2.95, 0, 0.93), (0.1, 0.62, 0.17), 0.03))  # room for the grille
for s in (-1, 1):
    body = cut(body, box(g, (2.93, s * 0.8, 0.98), (0.14, 0.15, 0.14), 0.03))

# ---- Cab, with two doors on each side ----
half = 0.95 - 0.17 * step(1.25, 1.95, g.z)
cab = poly2(g.x, g.z, [(-1.18, 1.1), (1.5, 1.1), (1.46, 1.29), (0.66, 1.88), (0.48, 1.93), (-0.85, 1.93), (-1.02, 1.88), (-1.18, 1.32)])
cab = both(cab + 0.03 * (g.y / 0.8) ** 2 * step(1.7, 1.9, g.z), ay - half, 0.06)
inner = both(poly2(g.x, g.z, [(-1.1, 0.8), (1.3, 0.8), (1.32, 1.28), (0.6, 1.83), (-0.84, 1.86), (-1.0, 1.8)]), ay - (half - 0.06), 0.03)
shell = cut(cab, inner)
front = both(poly2(g.x, g.z, [(1.32, 1.33), (0.64, 1.82), (1.0, 2.2), (1.8, 1.55)]), ay - (half - 0.1), 0.05)
sides = both(poly2(g.x, g.z, [(-0.98, 1.35), (1.24, 1.32), (0.58, 1.81), (-0.86, 1.81)]), 0.5 - ay, 0.03)
for x in (0.05, 0.9):
    sides = cut(sides, box(g, (x, 0, 1.55), (0.035 if x < 0.5 else 0.014, 2, 0.4)))
back = np.maximum(box(g, (-1.1, 0, 1.6), (0.25, 0.66, 0.19), 0.05), g.x + 0.7)
for w in (front, sides, back):
    shell = cut(shell, w)
truck = np.minimum(cut(body, inner), shell)
truck = cut(truck, box(g, (-1.235, 0, 1.3), (0.012, 2, 0.62)))


def groove(outline, depth, w=0.006):
    global truck
    truck = cut(truck, np.maximum(np.abs(outline) - w, depth))


deep = np.where(g.z > 1.29, half, wid) - 0.025 - ay
groove(poly2(g.x, g.z, [(0.05, 0.64), (1.28, 0.64), (1.34, 0.9), (1.32, 1.3), (0.63, 1.85), (0.05, 1.85)]), deep)
groove(poly2(g.x, g.z, [(-1.05, 1.0), (-0.98, 0.64), (0.05, 0.64), (0.05, 1.85), (-0.9, 1.85), (-1.05, 1.36)]), deep)
groove(poly2(g.x, g.y, [(1.5, -0.8), (2.78, -0.74), (2.78, 0.74), (1.5, 0.8)]), 1.1 - g.z)
groove(poly2(g.y, g.z, [(-0.78, 0.68), (0.78, 0.68), (0.78, 1.5), (-0.78, 1.5)]), g.x + 2.905)
groove(np.sqrt((g.x + 1.42) ** 2 + (g.z - 1.12) ** 2) - 0.08, np.where(g.y > 0, wid - 0.02 - g.y, 1), 0.005)
dense = g.mesh(truck, 'body', PAINT)
H.append(dense)
L.append(thin(dense, 6500))

# ---- Glass ----
pane([(1.36, -0.86, 1.3), (1.36, 0.86, 1.3), (0.65, 0.74, 1.845), (0.65, -0.74, 1.845)], GLASS)
pane([(-1.13, 0.72, 1.4), (-1.13, -0.72, 1.4), (-1.03, -0.67, 1.79), (-1.03, 0.67, 1.79)], GLASS)
for s in (-1, 1):
    pane([(0.08, s * 0.905, 1.31), (1.26, s * 0.9, 1.31), (0.6, s * 0.79, 1.82), (0.08, s * 0.79, 1.82)], GLASS)
    pane([(-1.0, s * 0.905, 1.33), (0.02, s * 0.905, 1.31), (0.02, s * 0.79, 1.82), (-0.87, s * 0.79, 1.82)], GLASS)
for x in (0.2, -0.75):
    for s in (-1, 1):
        add(cube(SEAT, (x + 0.12, s * 0.4, 0.98), (0.25, 0.26, 0.09), bevel=0.04))
        add(cube(SEAT, (x - 0.18, s * 0.4, 1.28), (0.07, 0.25, 0.3), (0, -0.16, 0), 0.04))
add(cube(DARK, (1.15, 0, 1.22), (0.2, 0.86, 0.1), bevel=0.04))
add(prim('torus', DARK, (0.8, 0.4, 1.3), (0, -1.05, 0), major_radius=0.18, minor_radius=0.016, major_segments=18, minor_segments=5))

# ---- Frame, bumpers, grille, lights ----
add(cube(DARK, (0, 0, 0.56), (2.65, 0.74, 0.09), bevel=0))
for x in (FX, RX):
    add(tube(DARK, (x, -0.8, WZ), (x, 0.8, WZ), 0.05, 6))
add(cube(CHROME, (2.93, 0, 0.64), (0.08, 0.93, 0.11), bevel=0.04, seg=2))
add(cube(TRIM, (2.9, 0, 0.47), (0.08, 0.84, 0.06), bevel=0.02))
add(cube(CHROME, (-3.0, 0, 0.66), (0.075, 0.96, 0.1), bevel=0.03, seg=2))
add(cube(LAMP, (-3.078, 0, 0.66), (0.004, 0.16, 0.06), bevel=0))
add(cube(TRIM, (2.86, 0, 0.93), (0.012, 0.61, 0.165), bevel=0))
for z in (0.83, 0.93, 1.03):
    add(cube(CHROME, (2.9, 0, z), (0.02, 0.6, 0.017), bevel=0.005))
for s in (-1, 1):
    add(cube(CHROME, (2.895, s * 0.6, 0.93), (0.022, 0.018, 0.17), bevel=0.005))
    add(cube(TRIM, (2.83, s * 0.795, 0.98), (0.02, 0.145, 0.135), bevel=0))
    add(cube(LED, (2.855, s * 0.8, 1.04), (0.02, 0.1, 0.03), bevel=0.01))
    add(cube(LED, (2.855, s * 0.8, 0.93), (0.02, 0.1, 0.03), bevel=0.01))
    add(cube(LED, (2.85, s * 0.915, 0.98), (0.03, 0.012, 0.12), bevel=0))
    add(cube(LAMP, (2.98, s * 0.7, 0.62), (0.03, 0.08, 0.035), bevel=0.01))
    add(cube(RED, (-2.94, s * 0.91, 1.1), (0.02, 0.07, 0.17), bevel=0.01))
    add(cube(LAMP, (-2.952, s * 0.91, 1.05), (0.018, 0.05, 0.04), bevel=0.005))
    for x in (0.28, -0.8):
        add(cube(PAINT, (x, s * 1.0, 1.16), (0.09, 0.016, 0.018), bevel=0.007))
    add(cube(TRIM, (1.18, s * 0.98, 1.33), (0.05, 0.08, 0.025), bevel=0.01))
    add(cube(TRIM, (1.16, s * 1.1, 1.42), (0.06, 0.09, 0.115), (0, 0, -0.12 * s), 0.03, 2))
    add(cube(TRIM, (0.05, s * 0.98, 0.5), (1.15, 0.09, 0.025), bevel=0.01))  # running board
    add(cube(TRIM, (-2.1, s * 0.93, 1.33), (0.82, 0.055, 0.014), bevel=0.005))
for s in (-1, 1):
    add(tube(DARK, (1.32, s * 0.38, 1.335), (1.1, s * 0.38 + 0.36, 1.5), 0.009, 4))
add(tube(STEEL, (-1.4, 0.55, 0.48), (-3.02, 0.68, 0.48), 0.035, 7))
add(cube(TRIM, (-1.0, 0, 1.955), (0.09, 0.03, 0.03), bevel=0.012))  # the fin on the roof

# ---- Wheels: six spokes and a road tyre ----
STEEL = ALLOY
good = wheel(size=1.065, wide=1.1, knobbly=False)
spokes = [cube(ALLOY, (0.085, -math.sin(a) * 0.14, math.cos(a) * 0.14), (0.016, 0.035, 0.1), (a, 0, 0), 0.008) for a in np.arange(6) * math.pi / 3]
hub = join([*spokes, lathe(ALLOY, [(0.0, 0.1), (0.05, 0.1), (0.06, 0.06)], 12)], 'hub')
put((FX, 0.84, WZ), (0, 0, Q), good)
put((FX, -0.84, WZ), (0, 0, -Q), good)
put((RX, 0.84, WZ), (0.7, 0, Q), good)
put((RX, -0.84, WZ), (1.9, 0, -Q), good)
for x in (FX, RX):
    for s in (-1, 1):
        put((x, s * 0.84, WZ), (0.3, 0, s * Q), (hub, hub))
for o in (*good, hub):
    bpy.data.objects.remove(o)

finish('f150', join(H, 'f150_dense'), join(L, 'f150'), 10.5, 0.95)
