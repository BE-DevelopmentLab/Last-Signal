"""The pickup. +x is the front. After the folder: kept, worn or junk (the one at camp), and fast for a quick draft without baking."""
import os, sys, math

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from car import *

PAINT, GLASS = paint(), glass()


# ---- Body, cut out of one block ----
FX, RX, WZ, WR = 1.66, -1.62, 0.36, 0.385  # where the wheels are
g = Grid((-2.85, -1.1, 0.3), (2.85, 1.1, 2.0), 0.014 if FAST else 0.0075)
ay = np.abs(g.y)
wid = 0.955 - 0.05 * step(0.92, 0.5, g.z) - 0.035 * step(0.98, 1.2, g.z) - 0.07 * step(1.9, 2.75, g.x) ** 2 - 0.02 * step(-2.2, -2.75, g.x)
side = ay - wid
crown = 0.035 * (g.y / 0.95) ** 2 * step(0.9, 1.05, g.z)
body = poly2(g.x, g.z, [(-2.68, 0.52), (2.6, 0.52), (2.68, 0.62), (2.7, 1.0), (2.6, 1.085), (1.15, 1.17), (-0.7, 1.17), (-2.7, 1.17)])
body = both(body + crown, side, 0.035)
body = smin(body, box(g, (1.72, 0, 1.07), (0.68, 0.4, 0.072), 0.05), 0.07)  # raised middle of the hood
body = body + 0.012 * np.exp(-(((g.z - 0.93) / 0.012) ** 2)) * step(0.02, 0.0, np.abs(side)) * step(2.5, 2.3, g.x)  # line along the side
for cx in (FX, RX):
    r = np.sqrt((g.x - cx) ** 2 + (g.z - WZ - 0.03) ** 2)
    lip = np.sqrt(np.maximum(np.abs(r - 0.475) - 0.012, 0) ** 2 + np.maximum(np.abs(ay - 0.945) - 0.015, 0) ** 2) - 0.02
    body = smin(body, np.maximum(lip, 0.57 - g.z), 0.045)
    body = cut(body, both(r - 0.455, 0.63 - ay, 0.02))
# the bed: hollow, with a ribbed floor and boxed wheel wells
floor = 0.73 + 0.011 * step(-0.3, 0.3, np.sin(g.y * 2 * math.pi / 0.16))
bed = both(poly2(g.x, g.y, [(-2.63, -0.84), (-0.76, -0.84), (-0.76, 0.84), (-2.63, 0.84)]), floor - g.z)
for s in (-1, 1):
    bed = cut(bed, box(g, (RX, s * 0.83, 0.8), (0.5, 0.25, 0.24), 0.05))
body = cut(body, bed)
body = cut(body, box(g, (0, 0, 0.5), (2.5, 0.7, 0.1)))  # hollow below
body = cut(body, box(g, (2.72, 0, 0.86), (0.09, 0.8, 0.125), 0.02))  # room for the grille

# ---- Cab ----
half = 0.9 - 0.17 * step(1.1, 1.85, g.z)
cab = poly2(g.x, g.z, [(-0.62, 1.0), (1.18, 1.0), (1.16, 1.16), (0.5, 1.79), (0.38, 1.835), (-0.42, 1.835), (-0.52, 1.79), (-0.62, 1.16)])
cab = both(cab + 0.03 * (g.y / 0.75) ** 2 * step(1.6, 1.8, g.z), ay - half, 0.05)
cab = smin(cab, box(g, (0.44, 0, 1.812), (0.05, 0.66, 0.018), 0.015), 0.03)  # rain lip over the windscreen
inner = both(poly2(g.x, g.z, [(-0.55, 0.75), (1.0, 0.75), (1.02, 1.15), (0.43, 1.75), (-0.42, 1.77), (-0.52, 1.7)]), ay - (half - 0.055), 0.03)
shell = cut(cab, inner)
front = both(poly2(g.x, g.z, [(1.0, 1.205), (0.46, 1.725), (0.8, 2.05), (1.5, 1.45)]), ay - (half - 0.1), 0.04)
sides = both(poly2(g.x, g.z, [(-0.38, 1.21), (0.98, 1.21), (0.44, 1.72), (-0.35, 1.72)]), 0.5 - ay, 0.03)
sides = cut(sides, box(g, (0.66, 0, 1.4), (0.014, 2, 0.4)))
back = np.maximum(box(g, (-0.6, 0, 1.47), (0.2, 0.6, 0.2), 0.05), g.x + 0.3)
for w in (front, sides, back):
    shell = cut(shell, w)
truck = np.minimum(cut(body, inner), shell)
truck = cut(truck, box(g, (-0.675, 0, 1.2), (0.012, 2, 0.62)))  # between the cab and the bed

# ---- Panel gaps: thin grooves along an outline, only near the surface ----
def groove(outline, depth, w=0.006):
    global truck
    truck = cut(truck, np.maximum(np.abs(outline) - w, depth))


groove(poly2(g.x, g.z, [(-0.5, 0.6), (1.02, 0.6), (1.06, 0.8), (1.04, 1.19), (0.47, 1.77), (-0.47, 1.77)]), np.where(g.z > 1.17, half, wid) - 0.025 - ay)
groove(poly2(g.x, g.y, [(1.2, -0.74), (2.53, -0.71), (2.53, 0.71), (1.2, 0.74)]), 1.0 - g.z)
groove(poly2(g.y, g.z, [(-0.76, 0.62), (0.76, 0.62), (0.76, 1.3), (-0.76, 1.3)]), g.x + 2.655)
groove(box(g, (-2.75, 0, 0.88), (0.2, 0.55, 0.13), 0.03), g.x + 2.688)
groove(np.sqrt((g.x + 1.0) ** 2 + (g.z - 0.98) ** 2) - 0.075, np.where(g.y > 0, wid - 0.02 - g.y, 1), 0.005)
for i in range(-7, 8):
    truck = cut(truck, box(g, (1.13, i * 0.085, 1.17), (0.03, 0.018, 0.02), 0.005))


def dent(c, r, depth):
    global truck
    truck = truck + depth * np.exp(-(((g.x - c[0]) / r[0]) ** 2 + ((g.y - c[1]) / r[1]) ** 2 + ((g.z - c[2]) / r[2]) ** 2))


if not KEPT:
    dent((-2.0, -0.95, 0.95), (0.35, 0.2, 0.14), 0.028)
    dent((1.9, -0.25, 1.15), (0.4, 0.3, 0.1), 0.014)
if JUNK:
    dent((2.62, 0.85, 0.95), (0.3, 0.25, 0.2), 0.055)  # crumpled front corner
    dent((0.35, 0.95, 0.8), (0.3, 0.2, 0.13), 0.022)  # kicked door
    dent((-0.05, 0.2, 1.84), (0.3, 0.3, 0.1), 0.016)
dense = g.mesh(truck, 'body', PAINT)
H.append(dense)
L.append(thin(dense, 6000))


# ---- Glass. The driver's window of the junk one is gone ----
pane([(1.05, -0.83, 1.17), (1.05, 0.83, 1.17), (0.46, 0.7, 1.75), (0.46, -0.7, 1.75)], GLASS)
pane([(-0.565, 0.68, 1.24), (-0.565, -0.68, 1.24), (-0.5, -0.63, 1.7), (-0.5, 0.63, 1.7)], GLASS)
pane([(-0.42, -0.835, 1.18), (0.66, -0.835, 1.18), (0.66, -0.745, 1.53), (0.44, -0.695, 1.74), (-0.39, -0.695, 1.74)], GLASS)
if not JUNK:
    pane([(-0.42, 0.835, 1.18), (0.66, 0.835, 1.18), (0.66, 0.745, 1.53), (0.44, 0.695, 1.74), (-0.39, 0.695, 1.74)], GLASS)
for s in (-1, 1):
    pane([(0.66, s * 0.835, 1.18), (1.02, s * 0.835, 1.18), (0.66, s * 0.745, 1.53)], GLASS)
add(cube(SEAT, (0.0, 0, 0.86), (0.27, 0.74, 0.1), bevel=0.04))
add(cube(SEAT, (-0.35, 0, 1.12), (0.08, 0.74, 0.3), (0, -0.18, 0), 0.04))
add(cube(DARK, (0.86, 0, 1.08), (0.16, 0.8, 0.1), bevel=0.03))
add(prim('torus', DARK, (0.6, 0.38, 1.17), (0, -1.05, 0), major_radius=0.18, minor_radius=0.014, major_segments=18, minor_segments=5))

# ---- Frame, bumpers, lights ----
add(cube(DARK, (0, 0, 0.52), (2.45, 0.72, 0.09), bevel=0))
for x in (FX, RX):
    add(tube(DARK, (x, -0.8, WZ), (x, 0.8, WZ), 0.05, 6))
add(cube(CHROME, (2.79, 0, 0.6), (0.055, 0.97, 0.095), bevel=0.028, seg=2))
add(cube(CHROME, (-2.79, 0, 0.6), (0.055, 0.97, 0.095), (0.045 * JUNK, 0, 0.02 * JUNK), 0.028, 2))  # knocked loose
add(cube(LAMP, (-2.852, 0, 0.6), (0.004, 0.16, 0.075), (0.045 * JUNK, 0, 0.02 * JUNK), bevel=0))
for x in (-2.72, 2.72):
    for y in (-0.45, 0.45):
        add(cube(DARK, (x, y, 0.58), (0.08, 0.04, 0.05), bevel=0))
add(cube(DARK, (2.648, 0, 0.86), (0.012, 0.79, 0.12), bevel=0))
for z in (0.785, 0.835, 0.885, 0.935):
    add(cube(CHROME, (2.675, 0, z), (0.012, 0.5, 0.009), bevel=0))
for y in (-0.5, 0, 0.5):
    add(cube(CHROME, (2.678, y, 0.86), (0.014, 0.012, 0.115), bevel=0))
for s in (-1, 1):
    add(prim('cylinder', CHROME, (2.675, s * 0.645, 0.865), (0, math.pi / 2, 0), vertices=18, radius=0.108, depth=0.04))
    add(prim('uv_sphere', LAMP if s < 0 or not JUNK else DARK, (2.688, s * 0.645, 0.865), scale=(0.025, 0.09, 0.09), segments=14, ring_count=7, radius=1))
    add(cube(AMBER, (2.72, s * 0.7, 0.71), (0.012, 0.1, 0.022), bevel=0))
    add(cube(RED, (-2.69, s * 0.85, 0.9), (0.02, 0.055, 0.13), bevel=0.008))
    add(cube(CHROME, (-0.3, s * 0.962, 1.04), (0.075, 0.014, 0.014), bevel=0.005))
    add(tube(CHROME, (0.9, s * 0.86, 1.2), (0.9, s * 1.05, 1.25), 0.011, 5))
    add(tube(DARK, (1.07, s * 0.35, 1.185), (0.85, s * 0.35 + 0.32, 1.405), 0.008, 4))
for s in (-1,) if JUNK else (-1, 1):
    add(cube(CHROME, (0.88, s * 1.07, 1.32), (0.022, 0.075, 0.11), (0, 0, -0.12 * s), 0.015))
add(tube(DARK, (1.25, -0.8, 1.15), (0.95, -0.86, 1.95), 0.005, 4))
add(tube(STEEL, (-1.2, 0.5, 0.42), (-2.8, 0.62, 0.42), 0.03, 7))


# ---- Wheels: knobbly tyre, steel rim. The front left has gone flat ----
good, bad = wheel(), wheel(True)
put((FX, 0.8, WZ - 0.065 * JUNK), (0, 0, Q), bad if JUNK else good)
put((FX, -0.8, WZ), (0, 0, -Q), good)
put((RX, 0.8, WZ), (0.7, 0, Q), good)
put((RX, -0.8, WZ), (1.9, 0, -Q), good)
put((-1.15, -0.1, 0.87), (0.05, -Q, 0.4), good)  # the spare, thrown in the bed
for o in good + bad:
    bpy.data.objects.remove(o)
if not KEPT:  # planks and a fuel can
    add(cube(WOOD, (-2.05, 0.28, 0.77), (0.42, 0.055, 0.016), (0, 0.03, 0.35), 0.004))
    add(cube(WOOD, (-1.95, 0.12, 0.8), (0.5, 0.05, 0.016), (0, -0.04, -0.12), 0.004))
    add(cube(RED, (-0.95, 0.6, 0.93), (0.085, 0.15, 0.19), (0, 0, 0.1), 0.025, 2))
    add(cube(RED, (-0.95, 0.6, 1.145), (0.018, 0.09, 0.018), (0, 0, 0.1), 0))

high, low = join(H, 'pickup_dense'), join(L, 'pickup')
for o in (high, low):  # settles onto the flat tyre
    for v in o.data.vertices:
        if v.co.z > 0.42 and JUNK:
            v.co.z -= 0.05 * min(1, max(0, (v.co.x + 1.6) / 3.3)) * min(1, max(0, (v.co.y + 0.8) / 1.6))
    o.data.update()
finish('pickup', high, low, 9.5)
