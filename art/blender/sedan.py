"""The abandoned family car, a square one from the eighties. +x is the front. After the folder: kept, worn or junk, and
fast for a quick draft. The paint is pale and grey so that the game can tint it."""
import os, sys, math

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from car import *

PAINT = paint('#8f918c', '#a3a49e', '#b3b2a8', '#7a7d79', rusty=-0.02, low=-0.2)
GLASS = glass(-0.33)

# ---- Body, cut out of one block ----
FX, RX, WZ = 1.5, -1.45, 0.315  # where the wheels are
g = Grid((-2.68, -1.0, 0.2), (2.68, 1.0, 1.5), 0.014 if FAST else 0.007)
ay = np.abs(g.y)
wid = 0.875 - 0.04 * step(0.62, 0.32, g.z) - 0.03 * step(0.72, 0.92, g.z) - 0.05 * step(1.7, 2.55, g.x) ** 2 - 0.04 * step(-1.8, -2.55, g.x) ** 2
side = ay - wid
crown = 0.03 * (g.y / 0.87) ** 2 * step(0.7, 0.85, g.z)
body = poly2(g.x, g.z, [(-2.5, 0.33), (2.42, 0.33), (2.5, 0.42), (2.51, 0.74), (2.43, 0.81), (0.95, 0.905), (-1.6, 0.93), (-2.48, 0.89), (-2.54, 0.8), (-2.52, 0.42)])
body = both(body + crown, side, 0.03)
body = body + 0.01 * np.exp(-(((g.z - 0.72) / 0.011) ** 2)) * step(0.02, 0.0, np.abs(side)) * step(2.4, 2.3, g.x)
for cx in (FX, RX):
    r = np.sqrt((g.x - cx) ** 2 + (g.z - WZ - 0.02) ** 2)
    lip = np.sqrt(np.maximum(np.abs(r - 0.385) - 0.008, 0) ** 2 + np.maximum(np.abs(ay - 0.862) - 0.012, 0) ** 2) - 0.012
    body = smin(body, np.maximum(lip, 0.4 - g.z), 0.03)
    body = cut(body, both(r - 0.372, 0.6 - ay, 0.015))
body = cut(body, box(g, (0, 0, 0.33), (2.3, 0.62, 0.09)))  # hollow below
body = cut(body, box(g, (2.54, 0, 0.64), (0.07, 0.76, 0.085), 0.015))  # room for the grille and lights
body = cut(body, box(g, (-2.56, 0, 0.7), (0.05, 0.8, 0.085), 0.015))

# ---- Cab ----
half = 0.845 - 0.165 * step(0.86, 1.4, g.z)
cab = poly2(g.x, g.z, [(-1.8, 0.75), (1.2, 0.75), (1.14, 0.89), (0.4, 1.375), (0.26, 1.415), (-0.9, 1.415), (-1.05, 1.38), (-1.74, 0.91)])
cab = both(cab + 0.025 * (g.y / 0.7) ** 2 * step(1.25, 1.4, g.z), ay - half, 0.045)
inner = both(poly2(g.x, g.z, [(-1.4, 0.5), (0.98, 0.5), (1.0, 0.89), (0.34, 1.335), (0.24, 1.36), (-0.88, 1.36), (-1.0, 1.33), (-1.58, 0.92)]), ay - (half - 0.05), 0.03)
shell = cut(cab, inner)
front = both(poly2(g.x, g.z, [(1.04, 0.93), (0.4, 1.33), (0.7, 1.65), (1.45, 1.15)]), ay - (half - 0.075), 0.035)
rear = both(poly2(g.x, g.z, [(-1.56, 0.93), (-1.0, 1.305), (-1.4, 1.65), (-2.1, 1.2)]), ay - (half - 0.085), 0.035)
sides = both(poly2(g.x, g.z, [(-1.42, 0.93), (0.95, 0.93), (0.35, 1.335), (-0.93, 1.335)]), 0.45 - ay, 0.025)
for x, w in ((-0.33, 0.03), (0.6, 0.011), (-1.1, 0.012)):
    sides = cut(sides, box(g, (x, 0, 1.1), (w, 2, 0.4)))
for w in (front, rear, sides):
    shell = cut(shell, w)
car = np.minimum(cut(body, inner), shell)


def groove(outline, depth, w=0.005):
    global car
    car = cut(car, np.maximum(np.abs(outline) - w, depth))


skin = np.where(g.z > 0.92, half, wid) - 0.022 - ay
groove(poly2(g.x, g.z, [(-0.33, 0.4), (0.98, 0.4), (1.02, 0.6), (1.0, 0.91), (0.38, 1.36), (-0.33, 1.36)]), skin)
groove(poly2(g.x, g.z, [(-0.33, 0.4), (-0.98, 0.4), (-1.1, 0.7), (-1.46, 0.91), (-0.98, 1.36), (-0.33, 1.36)]), skin)
groove(poly2(g.x, g.y, [(1.12, -0.73), (2.42, -0.7), (2.42, 0.7), (1.12, 0.73)]), 0.76 - g.z)
groove(poly2(g.x, g.y, [(-1.82, -0.7), (-2.45, -0.68), (-2.45, 0.68), (-1.82, 0.7)]), 0.8 - g.z)
groove(box(g, (-1.95, 0, 0.77), (0.07, 2, 0.06), 0.02), np.where(g.y > 0, wid - 0.018 - g.y, 1), 0.004)
for i in range(-6, 7):
    car = cut(car, box(g, (1.1, i * 0.08, 0.91), (0.02, 0.026, 0.018), 0.004))


def dent(c, r, depth):
    global car
    car = car + depth * np.exp(-(((g.x - c[0]) / r[0]) ** 2 + ((g.y - c[1]) / r[1]) ** 2 + ((g.z - c[2]) / r[2]) ** 2))


if not KEPT:
    dent((-0.75, 0.87, 0.62), (0.28, 0.2, 0.12), 0.024)
    dent((-2.2, -0.86, 0.7), (0.3, 0.2, 0.12), 0.026)
if JUNK:
    dent((2.45, -0.75, 0.75), (0.3, 0.28, 0.16), 0.06)  # a knock on the front corner
    dent((1.7, 0.2, 0.9), (0.35, 0.35, 0.1), 0.014)
    dent((-0.3, -0.1, 1.42), (0.35, 0.3, 0.1), 0.02)
dense = g.mesh(car, 'body', PAINT)
H.append(dense)
L.append(thin(dense, 5200))

# ---- Glass. One back window of the junk one is broken out ----
pane([(1.07, -0.78, 0.9), (1.07, 0.78, 0.9), (0.37, 0.635, 1.36), (0.37, -0.635, 1.36)], GLASS)
pane([(-1.66, 0.77, 0.925), (-1.66, -0.77, 0.925), (-1.02, -0.63, 1.355), (-1.02, 0.63, 1.355)], GLASS)
for s in (-1, 1):
    pane([(-0.32, s * 0.785, 0.9), (1.0, s * 0.785, 0.9), (0.36, s * 0.655, 1.35), (-0.32, s * 0.655, 1.35)], GLASS)
    if s < 0 or not JUNK:
        pane([(-1.47, s * 0.785, 0.9), (-0.34, s * 0.785, 0.9), (-0.34, s * 0.655, 1.35), (-0.94, s * 0.655, 1.35)], GLASS)
for x in (0.05, -0.95):
    add(cube(SEAT, (x, 0, 0.55), (0.25, 0.66, 0.09), bevel=0.04))
    add(cube(SEAT, (x - 0.28, 0, 0.8), (0.06, 0.66, 0.25), (0, -0.2, 0), 0.04))
add(cube(DARK, (0.85, 0, 0.8), (0.15, 0.74, 0.09), bevel=0.03))
add(prim('torus', DARK, (0.55, 0.36, 0.88), (0, -1.1, 0), major_radius=0.17, minor_radius=0.013, major_segments=18, minor_segments=5))

# ---- Underside, bumpers, lights ----
add(cube(DARK, (0, 0, 0.33), (2.3, 0.64, 0.05), bevel=0))
for x in (FX, RX):
    add(tube(DARK, (x, -0.72, WZ), (x, 0.72, WZ), 0.04, 6))
add(cube(CHROME, (2.58, 0, 0.47), (0.055, 0.88, 0.07), bevel=0.02, seg=2))
add(cube(CHROME, (-2.6, 0, 0.47), (0.055, 0.88, 0.07), (0.05 * JUNK, 0, 0.015 * JUNK), 0.02, 2))  # hangs a little
add(cube(DARK, (2.64, 0, 0.47), (0.004, 0.86, 0.022), bevel=0))
add(cube(LAMP, (-2.548, 0, 0.7), (0.006, 0.2, 0.06), bevel=0))
add(cube(DARK, (2.475, 0, 0.64), (0.012, 0.75, 0.08), bevel=0))
for i in range(4):
    add(cube(CHROME, (2.494, 0, 0.585 + i * 0.036), (0.01, 0.42, 0.007), bevel=0))
for s in (-1, 1):
    add(cube(LAMP if s > 0 or not JUNK else DARK, (2.495, s * 0.56, 0.64), (0.014, 0.115, 0.066), bevel=0.01))
    add(cube(AMBER, (2.485, s * 0.72, 0.64), (0.016, 0.035, 0.066), bevel=0.006))
    add(cube(RED, (-2.525, s * 0.58, 0.7), (0.02, 0.19, 0.07), bevel=0.008))
    for x in (-0.18, -0.92):
        add(cube(CHROME, (x, s * 0.868, 0.8), (0.07, 0.012, 0.012), bevel=0.004))
    add(cube(DARK, (-0.05, s * 0.882, 0.56), (1.0, 0.008, 0.018), bevel=0))  # rubbing strip
    add(tube(DARK, (1.09, s * 0.33, 0.915), (0.82, s * 0.33 + 0.3, 1.09), 0.007, 4))
for s in (1,) if JUNK else (1, -1):
    add(cube(DARK, (0.78, s * 0.92, 0.98), (0.03, 0.075, 0.05), (0, 0, -0.12 * s), 0.014))
add(tube(STEEL, (-1.6, -0.45, 0.28), (-2.6, -0.5, 0.28), 0.024, 7))

good, bad = wheel(size=0.82, wide=0.85, knobbly=False), wheel(True, 0.82, 0.85, False)
put((FX, 0.75, WZ), (0.4, 0, Q), good)
put((FX, -0.75, WZ), (1.1, 0, -Q), good)
put((RX, 0.75, WZ), (0.7, 0, Q), good)
put((RX, -0.75, WZ - 0.055 * JUNK), (0, 0, -Q), bad if JUNK else good)
for o in good + bad:
    bpy.data.objects.remove(o)

high, low = join(H, 'sedan_dense'), join(L, 'sedan')
for o in (high, low):  # settles onto the flat tyre
    for v in o.data.vertices:
        if v.co.z > 0.4 and JUNK:
            v.co.z -= 0.04 * min(1, max(0, (1.5 - v.co.x) / 3)) * min(1, max(0, (0.75 - v.co.y) / 1.5))
    o.data.update()
finish('sedan', high, low, 8.8, 0.6)
