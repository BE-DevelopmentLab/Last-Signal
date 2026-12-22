"""Dean Marsh, the soldier: field clothes, chest rig, pack and AR-15. He faces -y, so his right hand is at -x.
Built with his arms held out, then posed on a skeleton. Add the word fast after the folder for a quick draft without baking."""
import os, sys, math

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from mathutils import Matrix

OUT = out_dir()
FAST = 'fast' in sys.argv
fresh()
VOX = 0.005 if FAST else 0.003
S = (-1, 1)

# ---- Joints ----
HIP, KNEE, ANKLE = (0.095, 0.005, 0.93), (0.105, -0.012, 0.51), (0.11, 0.03, 0.1)
SHO, ELB, WRI = (0.185, 0.01, 1.435), (0.385, 0.015, 1.235), (0.56, -0.01, 1.06)


def at(p, s):
    return (p[0] * s, p[1], p[2])


def noise(g, cell, seed=0):
    """Soft bumps from 0 to 1. cell is their size along x, y and z."""
    r = np.random.default_rng(seed)
    axes = []
    dims = []
    for a, c in zip((g.x, g.y, g.z), cell):
        t = (a.ravel() - a.min()) / c
        i = t.astype(int)
        f = t - i
        f = f * f * (3 - 2 * f)
        n = i.max() + 2
        m = np.zeros((len(t), n), F)
        m[np.arange(len(t)), i] = 1 - f
        m[np.arange(len(t)), i + 1] += f
        axes.append(m)
        dims.append(n)
    v = r.random(dims).astype(F)
    v = np.tensordot(axes[0], v, (1, 0))
    v = np.tensordot(axes[1], v, (1, 1)).transpose(1, 0, 2)
    return np.tensordot(v, axes[2], (2, 1))


def folds(g, cell, seed, sharp=2.0):
    """Creases in cloth: thin ridges between soft hollows."""
    return (1 - np.abs(2 * noise(g, cell, seed) - 1)) ** sharp


# ---- Surfaces ----
def cloth(name, base, blots=(), dirt='#5c4b38', worn='#a59b85', low=0.0, rough=0.95, soil=0.4):
    m = Mat(name)
    c = m.mix(m.ramp(m.noise(9, 5, 0.6), 0.3, 0.7), base[0], base[1])
    for i, (col, lo) in enumerate(blots):
        c = m.mix(m.ramp(m.noise(13, 2, 0.5, stretch=(1, 1, 1.5), warp=0.8, seed=11 + i * 5), lo, lo + 0.015), c, col)
    c = m.mix(m.mul(m.ramp(m.pos['Pointiness'], 0.52, 0.62), 0.45), c, worn)
    c = m.mix(m.mul(m.ramp(m.noise(5, 5, 0.65, seed=3), 0.45, 0.7), soil), c, dirt)
    if low:
        c = m.mix(m.mul(m.ramp(m.axis(), low, 0.05), 0.75), c, dirt)
    c = m.mix(m.mul(m.ramp(m.ao(0.03), 0.75, 0.25), 0.55), c, '#17140f')
    weave = m.noise(420, 1, 0.5)
    return m.done(c, rough, 0, weave, 0.12, 0.001)


CAMO = [('#454a33', 0.5), ('#352f24', 0.585), ('#827a60', 0.62)]
PANTS = cloth('pants', ('#5f5c45', '#6b6650'), CAMO, low=0.6)
JACKET = cloth('jacket', ('#4c5140', '#5a5d49'), soil=0.3)
RIG = cloth('rig', ('#7a6a4c', '#6a5b41'), worn='#a89a78')
PACK = cloth('pack', ('#5d5540', '#4f4936'), worn='#93886a')
ROLL = cloth('roll', ('#4b4f55', '#3f4348'))
SCARF = cloth('scarf', ('#94866a', '#a3967a'), [('#6e6049', 0.6)], soil=0.25)
CAP = cloth('cap', ('#5a5641', '#666149'), CAMO, soil=0.3)
BOOT = cloth('boot', ('#3a2d22', '#4a392a'), worn='#8a7558', low=0.16, rough=0.75)
GLOVE = cloth('glove', ('#2f2c28', '#3d3833'), worn='#6f675b')
BLACK = cloth('black', ('#212224', '#2b2c2e'), worn='#6a6b6c', rough=0.5, soil=0.2)
SOLE = cloth('sole', ('#1e1b18', '#28231e'), low=0.05)


def face():
    m = Mat('face')
    z, y, x = m.axis(), m.axis(i=1), m.math('ABSOLUTE', m.axis(i=0))
    c = m.mix(m.ramp(m.noise(30, 4), 0.35, 0.65), '#b98d72', '#a87a60')
    c = m.mix(m.mul(m.ramp(m.noise(14, 3, seed=2), 0.5, 0.7), 0.35), c, '#9b5f4a')
    lips = m.mul(m.ramp(m.math('ABSOLUTE', m.add(z, -1.6285)), 0.009, 0.005), m.ramp(x, 0.026, 0.02), m.ramp(y, -0.075, -0.082))
    beard = m.mul(m.ramp(m.add(z, m.mul(m.noise(70, 3), 0.02), m.mul(m.ramp(y, -0.07, 0.0), -0.045)), 1.662, 1.65), m.ramp(y, 0.03, 0.015), m.ramp(z, 1.56, 1.575))
    hair = m.mul(m.ramp(z, 1.62, 1.635), m.ramp(y, 0.012, 0.03))
    fur = m.mix(m.ramp(m.noise(160, 2, stretch=(1, 1, 0.3)), 0.4, 0.6), '#33251b', '#4d3a2b')
    c = m.mix(m.mul(m.math('MAXIMUM', beard, hair), 0.88), c, fur)
    c = m.mix(lips, c, '#8d6353')
    brow = m.mul(m.ramp(m.math('ABSOLUTE', m.add(z, -1.7075)), 0.007, 0.003), m.ramp(x, 0.05, 0.045), m.ramp(x, 0.012, 0.016), m.ramp(y, -0.07, -0.08))
    c = m.mix(m.mul(brow, 0.85), c, '#33251b')
    c = m.mix(m.mul(m.ramp(m.noise(7, 5, seed=6), 0.5, 0.75), 0.4), c, '#6b523d')
    c = m.mix(m.mul(m.ramp(m.ao(0.02), 0.7, 0.2), 0.6), c, '#3b2219')
    return m.done(c, 0.62, 0, m.noise(180, 3), 0.15, 0.001)


def eye():
    m = Mat('eye')
    x, z = m.math('ABSOLUTE', m.axis(i=0)), m.axis()
    d = m.math('SQRT', m.add(m.math('POWER', m.add(x, -0.031), 2), m.math('POWER', m.add(z, -1.689), 2)))
    return m.done(m.mix(m.ramp(d, 0.0062, 0.0055), '#8f867b', '#2c241d'), 0.25)


FACE, EYE = face(), eye()
PARTS = []  # dense, light, the bones that may move it


def part(g, d, name, mat, n, bones):
    o = g.mesh(d, name, mat)
    PARTS.append((o, thin(o, n), bones))


def hard(o, bones):
    PARTS.append((o, copy(o), bones))


LEGS = ['pelvis', 'thigh_l', 'thigh_r', 'shin_l', 'shin_r']
ARMS = ['spine', 'chest', 'upperarm_l', 'upperarm_r', 'forearm_l', 'forearm_r']

# ---- Trousers, tucked into the boots ----
g = Grid((-0.26, -0.2, 0.1), (0.26, 0.2, 1.1), VOX)
d = ball(g, (0, 0.012, 0.965), (0.163, 0.118, 0.13))
for s in S:
    leg = limb(g, at(HIP, s), at(KNEE, s), 0.09, 0.068, (1, 1.08, 1))
    leg = smin(leg, limb(g, at(KNEE, s), (0.11 * s, 0.03, 0.2), 0.068, 0.068, (1, 1.08, 1)), 0.03)
    leg = smin(leg, ball(g, (0.11 * s, 0.03, 0.235), (0.079, 0.084, 0.05)), 0.03)
    leg = smin(leg, ball(g, (0.095 * s, 0.045, 0.9), (0.085, 0.085, 0.09)), 0.04)
    d = smin(d, leg, 0.02)
amt = 0.006 + 0.008 * np.exp(-(((g.z - 0.52) / 0.09) ** 2)) + 0.012 * step(0.42, 0.2, g.z) + 0.006 * step(0.78, 0.9, g.z)
d = d - amt * folds(g, (0.12, 0.12, 0.034), 1) + 0.4 * amt
d = np.maximum(d, 0.185 - g.z)
for s in S:
    pocket = box(g, (0.186 * s, 0.005, 0.69), (0.022, 0.07, 0.085), 0.014, (0, 0.03 * s, 0))
    flap = box(g, (0.19 * s, 0.005, 0.76), (0.024, 0.075, 0.022), 0.008, (0, 0.03 * s, 0))
    d = np.minimum(smin(d, pocket, 0.01), flap)
    d = smin(d, box(g, (0.105 * s, -0.072, 0.5), (0.05, 0.02, 0.075), 0.018), 0.025)  # knee patches
part(g, d, 'pants', PANTS, 1000, LEGS)

# ---- Boots ----
g = Grid((-0.2, -0.24, -0.01), (0.2, 0.14, 0.27), VOX * 0.8)
d = np.full((1, 1, 1), 9, F)
e = d
for s in S:
    b = limb(g, (0.11 * s, 0.03, 0.09), (0.11 * s, 0.03, 0.24), 0.056, 0.06, (1, 1.12, 1))
    b = smin(b, limb(g, (0.111 * s, 0.05, 0.066), (0.12 * s, -0.135, 0.05), 0.05, 0.046, (1, 1, 0.95)), 0.045)
    b = smin(b, ball(g, (0.121 * s, -0.15, 0.052), (0.05, 0.052, 0.042)), 0.02)
    b = b - 0.004 * folds(g, (0.05, 0.05, 0.022), 7) * step(-0.1, 0.0, g.y)
    lace = np.maximum(np.abs(((g.z + g.y * 0.8) / 0.022) % 1 - 0.5) * 0.022 - 0.004, np.abs(g.x - 0.112 * s) - 0.026)
    b = np.where((lace < 0) & (g.y < -0.0) & (g.y > -0.11) & (g.z > 0.06), b - 0.004, b)
    d = np.minimum(d, np.maximum(b, 0.022 - g.z))
    sole = poly2(g.x * s, g.y, [(0.068, 0.095), (0.15, 0.095), (0.155, 0.0), (0.175, -0.12), (0.155, -0.19), (0.12, -0.21), (0.085, -0.19), (0.068, -0.1), (0.072, 0.0)])
    e = np.minimum(e, both(sole + 0.007, np.abs(g.z - 0.013) - 0.014, 0.006))
part(g, d, 'boots', BOOT, 500, ['foot_l', 'foot_r', 'shin_l', 'shin_r'])
part(g, e, 'soles', SOLE, 170, ['foot_l', 'foot_r'])

# ---- Jacket ----
g = Grid((-0.66, -0.24, 0.84), (0.66, 0.22, 1.6), VOX)
torso = smin(ball(g, (0, 0.0, 1.3), (0.182, 0.122, 0.2)), ball(g, (0, -0.005, 1.1), (0.162, 0.118, 0.17)), 0.06)
torso = smin(torso, limb(g, (-0.15, 0.015, 1.43), (0.15, 0.015, 1.43), 0.066, 0.066), 0.06)
torso = smin(torso, limb(g, (-0.06, 0.02, 1.48), (0.06, 0.02, 1.48), 0.06, 0.06), 0.05)
hem = np.sqrt((g.x / 1.4) ** 2 + (g.y - 0.008) ** 2) - (0.129 + 0.014 * step(1.0, 0.88, g.z))
torso = smin(torso, both(hem, np.abs(g.z - 0.97) - 0.09, 0.02), 0.04)
bare = torso  # what the rig and the pack sit on
d = torso - 0.013 * folds(g, (0.13, 0.13, 0.05), 2) * (0.35 + 0.65 * step(1.3, 1.05, g.z)) + 0.004
for s in S:
    arm = smin(limb(g, at(SHO, s), at(ELB, s), 0.07, 0.056), limb(g, at(ELB, s), at(WRI, s), 0.056, 0.042), 0.03)
    along = ((g.x * s - SHO[0]) - (g.z - SHO[2])) * 0.7071  # how far down the sleeve
    bend = 0.005 + 0.009 * np.exp(-(((along - 0.28) / 0.08) ** 2)) + 0.006 * step(0.42, 0.5, along)
    ring = (1 - np.abs(2 * noise(g, (0.05, 0.09, 0.05), 20 + s) - 1)) ** 2
    ring = 0.5 * ring + 0.5 * (0.5 + 0.5 * np.sin(along * 170 + 7 * noise(g, (0.08, 0.06, 0.08), 30 + s))) ** 2
    arm = arm - bend * ring + bend * 0.35
    arm = np.maximum(arm, along - 0.505)
    cuff = np.maximum(limb(g, at(ELB, s), at(WRI, s), 0.058, 0.047), np.abs(along - 0.49) - 0.016)
    d = smin(d, np.minimum(arm, cuff), 0.035)
d = np.maximum(d, 0.885 + 0.012 * noise(g, (0.09, 0.09, 1), 4) - g.z)
collar = np.sqrt((np.sqrt((g.x / 1.05) ** 2 + (g.y - 0.012) ** 2) - 0.077) ** 2 + (np.maximum(np.abs(g.z - 1.525) - 0.022, 0)) ** 2) - 0.012
d = smin(d, collar, 0.012)
d = np.minimum(d, np.maximum(torso - 0.013, np.maximum(np.abs(g.x) - 0.016, np.maximum(g.y, np.abs(g.z - 1.2) - 0.31))))  # the zip
for s in S:
    d = smin(d, np.maximum(torso - 0.018, box(g, (0.1 * s, -0.12, 0.965), (0.052, 0.09, 0.05), 0.012)), 0.006)  # hip pockets
part(g, d, 'jacket', JACKET, 1400, ARMS)

# ---- Chest rig, belt and sling ----
v = np.maximum(bare - 0.02, np.maximum(1.07 - g.z, g.z - 1.37 - 0.02 * np.cos(g.x * 14)))
v = both(v, np.abs(g.x) - 0.15 - 0.05 * step(1.22, 1.12, g.z), 0.01)
for s in S:
    v = np.minimum(v, np.maximum(bare - 0.019, np.maximum(np.abs(g.x - 0.105 * s) - 0.026, 1.3 - g.z)))
belt = np.maximum(bare - 0.024, np.abs(g.z - 1.005) - 0.02)
v = np.minimum(v, belt)
for i, x in enumerate((-0.088, 0.0, 0.088)):
    y = -0.142 + 0.02 * (x / 0.088) ** 2
    ph = box(g, (x, y, 1.135), (0.038, 0.024, 0.066), 0.01, (0, 0, x * 2.4))
    fl = box(g, (x, y - 0.004, 1.187), (0.041, 0.026, 0.022), 0.008, (0, 0, x * 2.4))
    v = np.minimum(v, np.minimum(ph, fl))
v = np.minimum(v, box(g, (-0.07, -0.132, 1.29), (0.045, 0.018, 0.034), 0.01, (0.1, 0, -0.2)))
v = np.minimum(v, box(g, (0.085, -0.128, 1.3), (0.024, 0.022, 0.055), 0.01, (0.1, 0, 0.2)))  # walkie-talkie pouch
v = np.minimum(v, box(g, (0.175, -0.02, 1.0), (0.03, 0.055, 0.055), 0.014))
v = np.minimum(v, box(g, (0.05, 0.135, 0.985), (0.075, 0.03, 0.045), 0.016))
part(g, v, 'rig', RIG, 1150, ['spine', 'chest'])
hard(tube(BLACK, (0.085, -0.13, 1.33), (0.088, -0.125, 1.5), 0.006, 5), ['chest'])
hard(cube(BLACK, (0.085, -0.13, 1.355), (0.02, 0.014, 0.02), bevel=0.004), ['chest'])
sling = np.maximum(bare - 0.029, np.abs((g.x + 0.02) * 0.76 - (g.z - 1.27) * 0.65) - 0.015)
part(g, np.maximum(sling, np.maximum(1.06 - g.z, np.abs(g.x) - 0.155)), 'sling', BLACK, 170, ['spine', 'chest'])
hard(cube(BLACK, (-0.2, 0.0, 0.875), (0.017, 0.042, 0.07), (0, -0.06, 0), 0.008, 1), ['thigh_r'])  # holster
hard(cube(BLACK, (-0.212, 0.022, 0.95), (0.012, 0.02, 0.035), (0.25, 0, 0), 0.006, 1), ['thigh_r'])

# ---- Pack and bedroll ----
g = Grid((-0.27, 0.05, 0.98), (0.27, 0.42, 1.66), VOX)
p = box(g, (0, 0.205, 1.29), (0.142, 0.085, 0.215), 0.055)
p = p + 0.02 * step(1.3, 1.52, g.z) * step(0.15, 0.3, g.y)
p = smin(p, box(g, (0, 0.295, 1.2), (0.105, 0.045, 0.11), 0.035), 0.012)
for s in S:
    p = smin(p, box(g, (0.158 * s, 0.2, 1.19), (0.035, 0.055, 0.085), 0.028), 0.012)
p = p - 0.012 * folds(g, (0.09, 0.09, 0.06), 9) + 0.004
lid = box(g, (0, 0.205, 1.495), (0.147, 0.1, 0.035), 0.03) - 0.006 * folds(g, (0.07, 0.07, 0.07), 10)
p = np.minimum(p, lid)
band = np.minimum(np.abs(np.abs(g.x) - 0.075) - 0.011, np.abs(g.z - 1.355) - 0.011)
p = np.where(band < 0, p - 0.006, p)
part(g, p, 'pack', PACK, 700, ['chest'])
r = np.sqrt((g.y - 0.205) ** 2 + (g.z - 1.572) ** 2)
r = both(r - 0.058 + 0.004 * np.sin(np.arctan2(g.z - 1.572, g.y - 0.205) * 3 + r * 160), np.abs(g.x) - 0.2, 0.012) - 0.005 * folds(g, (0.05, 0.1, 0.1), 12)
r = np.where(np.abs(np.abs(g.x) - 0.1) < 0.011, r + 0.007, r)
part(g, r, 'roll', ROLL, 260, ['chest'])

# ---- Head, scarf, cap ----
g = Grid((-0.14, -0.21, 1.44), (0.14, 0.15, 1.84), 0.003 if FAST else 0.0018)
h = ball(g, (0, 0.012, 1.705), (0.074, 0.094, 0.1))
h = smin(h, ball(g, (0, -0.028, 1.63), (0.054, 0.062, 0.058)), 0.045)
h = smin(h, ball(g, (0, -0.072, 1.6), (0.026, 0.02, 0.018)), 0.03)
h = smin(h, limb(g, (0, 0.03, 1.44), (0, 0.012, 1.62), 0.057, 0.054), 0.03)
for s in S:
    h = smin(h, ball(g, (0.044 * s, -0.06, 1.664), (0.02, 0.02, 0.017)), 0.025)  # cheeks
    h = smax(h, -ball(g, (0.032 * s, -0.098, 1.69), (0.019, 0.016, 0.0125)), 0.012)
h = smin(h, limb(g, (-0.036, -0.078, 1.709), (0.036, -0.078, 1.709), 0.0085, 0.0085), 0.016)
h = smin(h, limb(g, (0, -0.084, 1.7), (0, -0.108, 1.662), 0.0065, 0.0105), 0.012)
for s in S:
    h = smin(h, ball(g, (0.0105 * s, -0.096, 1.658), (0.008, 0.011, 0.0075)), 0.006)
    lid2 = np.maximum(np.abs(ball(g, (0.031 * s, -0.0765, 1.689), (0.0145, 0.0145, 0.0145))) - 0.0018, 1.6905 - g.z)
    h = smin(h, lid2, 0.004)
    ear = ball(g, (0.077 * s, 0.018, 1.678), (0.012, 0.022, 0.033), (0.2, 0, 0.35 * s))
    h = smin(h, smax(ear, -ball(g, (0.09 * s, 0.012, 1.68), (0.008, 0.012, 0.02)), 0.006), 0.008)
h = smin(h, limb(g, (-0.018, -0.0865, 1.633), (0.018, -0.0865, 1.633), 0.0045, 0.0045), 0.006)
h = smin(h, limb(g, (-0.015, -0.0855, 1.624), (0.015, -0.0855, 1.624), 0.005, 0.005), 0.005)
furry = step(1.66, 1.64, g.z - 0.045 * step(-0.07, 0.0, g.y)) * step(0.025, 0.0, g.y) * step(1.565, 1.58, g.z)
furry = furry * (1 - step(0.028, 0.02, np.abs(g.x)) * step(0.013, 0.008, np.abs(g.z - 1.6285)))
h = h - furry * (0.004 + 0.006 * noise(g, (0.008, 0.008, 0.016), 14))
part(g, h, 'head', FACE, 1300, ['head', 'neck'])
for s in S:
    hard(prim('uv_sphere', EYE, (0.031 * s, -0.074, 1.689), radius=0.0128, segments=8, ring_count=6), ['head'])
c = ball(g, (0, 0.012, 1.722), (0.083, 0.104, 0.083))
c = both(c - 0.003 * folds(g, (0.05, 0.05, 0.05), 15), 1.722 - g.z + 0.12 * (g.y - 0.0) * 0.4, 0.004)
seam = np.minimum(np.abs(g.x), np.abs(np.abs(g.y - 0.012) - np.abs(g.x) * 0.6))
c = np.where((seam < 0.002) & (g.z > 1.73), c + 0.0015, c)
c = np.minimum(c, ball(g, (0, 0.012, 1.805), (0.009, 0.009, 0.005)))
bz = g.z - (1.727 - 5.5 * g.x**2 + 0.22 * (g.y + 0.08))
br = both(np.sqrt((g.x / 0.074) ** 2 + ((g.y + 0.075) / 0.095) ** 2) * 0.08 - 0.08, np.abs(bz) - 0.0035, 0.002)
c = smin(c, np.maximum(br, g.y + 0.03), 0.006)
part(g, c, 'cap', CAP, 340, ['head'])
k = np.sqrt((np.sqrt((g.x / 1.02) ** 2 + (g.y - 0.014 + 0.1 * (g.z - 1.52)) ** 2) - 0.073) ** 2 + ((g.z - 1.527 + 0.18 * g.y) / 1.25) ** 2) - 0.026
k = smin(k, ball(g, (0.01, -0.085, 1.5), (0.055, 0.028, 0.05)), 0.03)
k = k - 0.013 * folds(g, (0.09, 0.09, 0.02), 16) + 0.004
part(g, k, 'scarf', SCARF, 340, ['neck', 'chest'])

# ---- Gloved hands, fingers curled to grip ----
for s, side in zip(S, 'rl'):
    g = Grid((min(0.52 * s, 0.72 * s), -0.09, 0.9), (max(0.52 * s, 0.72 * s), 0.07, 1.1), 0.0025)
    u = np.array((0.7071 * s, 0, -0.7071))  # along the hand
    n = np.array((-0.7071 * s, 0, -0.7071))  # out of the palm
    w = np.array(at(WRI, s))
    f = np.array((0, 1.0, 0))
    h = limb(g, w - u * 0.01, w + u * 0.035, 0.03, 0.03, (1, 0.95, 1))
    h = smin(h, limb(g, w + u * 0.06 - f * 0.018, w + u * 0.06 + f * 0.018, 0.024, 0.024), 0.03)
    for i in range(4):
        a = w + u * 0.082 + f * (-0.031 + i * 0.0205)
        b = a + u * 0.022 + n * 0.02
        c = b - u * 0.006 + n * 0.026
        e = c - u * 0.024 + n * 0.006
        h = smin(h, np.minimum(np.minimum(limb(g, a, b, 0.0115, 0.0108), limb(g, b, c, 0.0108, 0.01)), limb(g, c, e, 0.01, 0.009)), 0.005)
    a = w + u * 0.03 - f * 0.028
    b = a + u * 0.026 - f * 0.016 + n * 0.018
    h = smin(h, np.minimum(limb(g, a, b, 0.0145, 0.0125), limb(g, b, b + u * 0.022 + n * 0.02 + f * 0.004, 0.0125, 0.01)), 0.008)
    part(g, h, 'hand_' + side, GLOVE, 320, ['hand_' + side])

# ---- AR-15, held at the shoulder. Muzzle toward -y ----
GX, GZ = -0.088, 1.405
gun = []


def bar(c, h, rot=(0, 0, 0), b=0.004, mat=BLACK):
    gun.append(cube(mat, (GX + c[0], c[1], GZ + c[2]), h, rot, b, 1))


def rod(y0, y1, r, z=0.0, n=10, mat=BLACK, r2=None):
    gun.append(tube(mat, (GX, y0, GZ + z), (GX, y1, GZ + z), r, n, r2))


rod(-0.12, -0.3, 0.014, -0.004)
bar((0, -0.135, -0.022), (0.016, 0.06, 0.03), (0.12, 0, 0), 0.008)
bar((0, -0.074, -0.03), (0.017, 0.012, 0.055), (0, 0, 0), 0.006)
bar((0, -0.385, 0.002), (0.0165, 0.1, 0.021), b=0.006)
bar((0, -0.375, -0.035), (0.0125, 0.085, 0.02), b=0.005)
bar((0, -0.325, -0.085), (0.0125, 0.017, 0.045), (-0.35, 0, 0), 0.006)
bar((0, -0.435, -0.115), (0.0105, 0.03, 0.07), (0.16, 0, 0), 0.004, RIG)
bar((0, -0.358, -0.064), (0.004, 0.028, 0.003), b=0)
rod(-0.485, -0.72, 0.024, 0.0, 8, RIG)
for y in (-0.52, -0.56, -0.6, -0.64, -0.68):
    rod(y, y - 0.012, 0.0262, 0.0, 8)
rod(-0.72, -0.9, 0.009, 0.0, 8)
rod(-0.885, -0.945, 0.013, 0.0, 8)
bar((0, -0.76, 0.026), (0.006, 0.012, 0.03), b=0.002)
bar((0, -0.4, 0.027), (0.01, 0.085, 0.005), b=0)
rod(-0.35, -0.44, 0.019, 0.055, 12)
rod(-0.438, -0.442, 0.0155, 0.055, 12, SOLE)
bar((0, -0.395, 0.036), (0.009, 0.02, 0.008), b=0)

dense = [p[0] for p in PARTS]
light = [p[1] for p in PARTS]
rifle_hi, rifle = join([copy(o) for o in gun], 'rifle_dense'), join(gun, 'rifle')

# ---- Skeleton ----
A = bpy.data.armatures.new('dean_rig')
rig = link(bpy.data.objects.new('dean_rig', A))
only(rig)
bpy.ops.object.mode_set(mode='EDIT')
BONES = {
    'pelvis': ((0, 0.01, 0.93), (0, 0.01, 1.03), None, 0.15),
    'spine': ((0, 0.01, 1.03), (0, 0.01, 1.2), 'pelvis', 0.15),
    'chest': ((0, 0.01, 1.2), (0, 0.015, 1.46), 'spine', 0.165),
    'neck': ((0, 0.02, 1.48), (0, 0.012, 1.6), 'chest', 0.055),
    'head': ((0, 0.012, 1.6), (0, 0.012, 1.8), 'neck', 0.08),
}
for s, q in zip(S, 'rl'):
    e = tuple(np.array(at(WRI, s)) + np.array((0.7071 * s, 0, -0.7071)) * 0.09)
    BONES['upperarm_' + q] = (at(SHO, s), at(ELB, s), 'chest', 0.062)
    BONES['forearm_' + q] = (at(ELB, s), at(WRI, s), 'upperarm_' + q, 0.05)
    BONES['hand_' + q] = (at(WRI, s), e, 'forearm_' + q, 0.03)
    BONES['thigh_' + q] = (at(HIP, s), at(KNEE, s), 'pelvis', 0.08)
    BONES['shin_' + q] = (at(KNEE, s), at(ANKLE, s), 'thigh_' + q, 0.068)
    BONES['foot_' + q] = (at(ANKLE, s), (0.12 * s, -0.12, 0.04), 'shin_' + q, 0.05)
for name, (a, b, up, r) in BONES.items():
    e = A.edit_bones.new(name)
    e.head, e.tail = a, b
    if up:
        e.parent = A.edit_bones[up]
bpy.ops.object.mode_set(mode='OBJECT')


def bind(o, bones):
    """Each point follows the nearest bones, blending across the joints."""
    n = len(o.data.vertices)
    co = np.empty(n * 3, F)
    o.data.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3) @ np.array(o.matrix_world.to_3x3()).T + np.array(o.matrix_world.translation)
    D = []
    for b in bones:
        a, e, _, r = BONES[b]
        a, e = np.array(a), np.array(e)
        t = np.clip((co - a) @ (e - a) / (e - a).dot(e - a), 0, 1)
        D.append(np.linalg.norm(co - a - t[:, None] * (e - a), axis=1) - r)
    D = np.array(D)
    W = np.maximum(0, 1 - (D - D.min(0)) / 0.055) ** 2
    W /= W.sum(0)
    for b, w in zip(bones, W):
        vg = o.vertex_groups.new(name=b)
        for i in np.nonzero(w > 0.01)[0]:
            vg.add([int(i)], float(w[i]), 'REPLACE')


for hi, lo, bones in PARTS:
    bind(lo, bones)
    if FAST:
        bind(hi, bones)
high, low = join(dense, 'dean_dense'), join(light, 'dean')
print('TRIS light', tris(low), 'rifle', tris(rifle), 'dense', tris(high))


def pose():
    """Turns him side-on a little and closes both hands on the rifle."""
    P = rig.pose.bones
    up = bpy.context.view_layer.update

    def set3(b, m3):
        m = m3.to_4x4()
        m.translation = b.matrix.translation
        b.matrix = m
        up()

    def turn_z(name, deg):
        set3(P[name], Matrix.Rotation(math.radians(deg), 3, 'Z') @ P[name].matrix.to_3x3())

    def aim(name, target):
        b = P[name]
        q = (b.tail - b.head).rotation_difference(Vector(target) - b.head)
        set3(b, q.to_matrix() @ b.matrix.to_3x3())

    def frame(u, n):
        u, n = Vector(u).normalized(), Vector(n)
        n = (n - u * n.dot(u)).normalized()
        return Matrix((u, n, u.cross(n))).transposed()

    up()
    turn_z('chest', -14)
    turn_z('head', 11)
    for q, s, hold, u, n, out in (
        ('r', -1, (GX, -0.327, GZ - 0.082), (0.05, -1, 0.12), (1, 0, 0), (-0.55, 0.15, -1)),
        ('l', 1, (GX, -0.535, GZ - 0.003), (-0.5, -0.85, 0.1), (0.1, 0, 1), (0.45, 0.1, -1)),
    ):
        u = Vector(u).normalized()
        n = Vector(n).normalized()
        wrist = Vector(hold) - u * 0.066 - n * 0.043
        a = P['upperarm_' + q].head.copy()
        l1, l2 = P['upperarm_' + q].length, P['forearm_' + q].length
        d = wrist - a
        L = min(d.length, (l1 + l2) * 0.998)
        d.normalize()
        x = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
        o = Vector(out)
        o = (o - d * o.dot(d)).normalized()
        print('REACH', q, round((wrist - a).length, 3), 'of', round(l1 + l2, 3))
        aim('upperarm_' + q, a + d * x + o * math.sqrt(max(0, l1 * l1 - x * x)))
        aim('forearm_' + q, wrist)
        h = P['hand_' + q]
        rest = rig.data.bones['hand_' + q].matrix_local.to_3x3()
        set3(h, frame(u, n) @ frame((0.7071 * s, 0, -0.7071), (-0.7071 * s, 0, -0.7071)).transposed() @ rest)


def shots(tag=''):
    stage((0, -0.2, 0.92), 4.6, -60, 14, (900, 1100), OUT + f'/dean_a{tag}.png', 70)
    stage((0, -0.1, 0.92), 4.6, 140, 30, (900, 1100), OUT + f'/dean_b{tag}.png', 70)
    stage((0, -0.2, 1.5), 1.9, -65, 8, (1000, 800), OUT + f'/dean_c{tag}.png', 70)


def dress(o):
    o.modifiers.new('rig', 'ARMATURE').object = rig
    o.parent = rig


if FAST:
    dress(high)
    pose()
    low.hide_render = rifle.hide_render = True
    shots()
    sys.exit()
soft(low, 60)
soft(rifle, 35)
# the body and the rifle share one picture: join them for the unwrap and the paint, then part them again
mark = rifle.vertex_groups.new(name='RIFLE')
mark.add(range(len(rifle.data.vertices)), 1.0, 'REPLACE')
high, low = join([rifle_hi, high], 'dean_dense'), join([rifle, low], 'dean')
unwrap(low, 0.002, 60)
bake(high, low, 2048, 0.012, 0.03, 0.25, 0.8)
high.hide_render = True
only(low)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='DESELECT')
low.vertex_groups.active_index = low.vertex_groups['RIFLE'].index
bpy.ops.object.vertex_group_select()
bpy.ops.mesh.separate(type='SELECTED')
bpy.ops.object.mode_set(mode='OBJECT')
rifle = next(o for o in bpy.context.selected_objects if o is not low)
rifle.name = rifle.data.name = 'rifle'
rifle.vertex_groups.clear()
low.vertex_groups.remove(low.vertex_groups['RIFLE'])
low.data.validate()
dress(low)
rifle.hide_render = True
stage((0, 0, 0.92), 4.6, -60, 14, (900, 1100), OUT + '/dean_arms_out.png', 70)
rifle.hide_render = False
pose()
for size in (2048, 1024):
    glb(OUT + ('/dean.glb' if size == 2048 else '/dean_game.glb'), [low, rifle, rig], size, export_rest_position_armature=False, export_animations=False)
    if size == 2048:
        shots()
        bpy.ops.wm.save_as_mainfile(filepath=OUT + '/dean.blend', compress=True)
high.hide_set(True)
