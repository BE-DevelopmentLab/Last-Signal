"""The pictures of everything that can be packed, for the squares on the Kit screen (Brad, Dec 26, 2026: "i want the actual ghillie suit item to show in the pack").
Run: blender -b --factory-startup -P art/blender/items.py -- <folder> [all, or names of items] [draft]
then node art/blender/items-pack.js <folder>. Writes <name>.png, as many squares wide and high as SIZE below says, which is what game/data.js says too
(items-pack.js checks that). Clothes, armor and packs are in itemwear.py. Guns are the ones built in game/guns.js: node art/blender/guns-out.js <folder> writes
their shapes there first."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from itemkit import *

ITEMS = {}


def item(w, h, **view):
    """One picture, w by h squares. view: from where it is seen, for shoot()"""

    def keep(f):
        ITEMS[f.__name__.rstrip('_')] = (w, h, view, f)
        return f

    return keep


# ---- Supplies ----
def can(r, h, at, col, col2, text, ink_='#f3ead2', turn_=0.0):
    x, y, z = at
    with made() as L:
        body = metal('tin', '#b9bbbb', 0.25, 0.2)
        o = lathe(body, [(0, 0), (r * 0.93, 0), (r, 0.002), (r, 0.005), (r * 0.97, 0.007), (r * 0.97, h - 0.007), (r, h - 0.005), (r, h - 0.001), (r * 0.94, h), (r * 0.92, h - 0.004), (0, h - 0.004)], 64)
        o.rotation_euler = (0, -math.pi / 2, 0)
        for k in (0.35, 0.6, 0.82):
            t = prim('torus', body, (0, 0, h - 0.004), major_radius=r * k, minor_radius=0.0006, major_segments=40, minor_segments=6)
        p = lathe(paint('paper', col, rough=0.55, dirt=0.35), [(r * 0.985, 0.009), (r * 0.985, h - 0.009)], 64)
        p.rotation_euler = (0, -math.pi / 2, 0)
        p = lathe(paint('band', col2, rough=0.55, dirt=0.3), [(r * 0.99, h * 0.3), (r * 0.99, h * 0.68)], 64)
        p.rotation_euler = (0, -math.pi / 2, 0)
        for i, (t, s) in enumerate(text):
            wrap(words(paint('print', ink_, rough=0.6, dirt=0.1), t, (0, -r * 0.992, h * (0.57 - 0.16 * i)), s, deep=0.0002, bold=0.0006), r * 0.992)
    return group(L.o, at, (0, 0, turn_))


@item(2, 2, az=-84, el=17)
def food():
    p = paint('pouch', '#7d6a48', '#3c3020', 0.62, grain=0.4)
    sack(p, (-0.026, 0.055, 0.074), (0.066, 0.016, 0.072), (-0.12, 0, 0.04), 0.12, 0.12, 0.003, 24, seed=2)
    for z in (0.008, 0.141):
        cube(p, (-0.026, 0.055 + (z - 0.07) * 0.12, z), (0.066, 0.0018, 0.008), (-0.12, 0, 0.04), 0.001)
    label('#7d6a48', ['MEAL, READY', 'TO EAT', 'BEEF STEW'], (-0.026, 0.026, 0.092), 0.09, 0.045, '#231a10', 0.012, (-0.12, 0, 0.04))
    can(0.036, 0.088, (0.052, -0.005, 0), '#8e2a1f', '#e4d9ba', [('BEANS', 0.019), ('PORK & MOLASSES', 0.0062)], '#5c1812', 0.05)
    can(0.034, 0.044, (-0.028, -0.036, 0), '#2f5a48', '#e2d6ae', [('TUNA', 0.012)], '#1c3a2c', -0.1)
    w = paint('foil', '#c98f2b', '#5a3a12', 0.35, metal=0.3, grain=0.5)
    b = sack(w, (0.026, -0.062, 0.011), (0.05, 0.016, 0.0085), (0, 0, 0.16), 0.3, 0.1, 0.002, 60, seed=5)
    label('#c98f2b', ['OAT & HONEY'], (0.024, -0.0755, 0.012), 0.05, 0.01, '#3a1d0a', 0.0085, (-0.5, 0, 0.16))


@item(1, 1, az=-72, el=22)
def batt():
    k = paint('case', '#2f3436', '#14150f', 0.6, 0.6, '#87898a')
    cube(k, (0, 0, 0.034), (0.034, 0.016, 0.034), bevel=0.004, seg=3)
    cube(paint('top', '#c5841d', '#4a3010', 0.5, 0.3), (0, 0, 0.0715), (0.034, 0.016, 0.0045), bevel=0.003, seg=3)
    for x in (-0.018, -0.006, 0.006, 0.018):
        cube(brass(), (x, 0, 0.077), (0.0035, 0.008, 0.0012), bevel=0.0006)
    label('#d8d2c0', ['7.4 V', 'Li-Ion'], (0, -0.0166, 0.034), 0.052, 0.036, size=0.0165, bold=0.0005)
    cube(red(), (0, -0.0166, 0.0565), (0.026, 0.0006, 0.003), bevel=0.0002)


@item(1, 2, az=-86, el=14)
def meds():
    # a bandage packet and a bottle of pills
    a = paint('amber', '#c8641a', rough=0.12, grain=0.0, dirt=0.0)
    a.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value = 0.65
    o = lathe(a, [(0, 0), (0.021, 0), (0.0225, 0.002), (0.0225, 0.05), (0.02, 0.054), (0.018, 0.056), (0.018, 0.06)], 48)
    o.rotation_euler = (0, -math.pi / 2, 0)
    w = white()
    o = lathe(w, [(0, 0.074), (0.021, 0.074), (0.0225, 0.0725), (0.0225, 0.0575), (0.018, 0.0575)], 48)
    o.rotation_euler = (0, -math.pi / 2, 0)
    for i in range(30):
        t = i / 30 * math.tau
        cube(w, (0.0226 * math.cos(t), 0.0226 * math.sin(t), 0.065), (0.0008, 0.0008, 0.006), (0, 0, t), 0.0003)
    p = lathe(paint('paper', '#ece7d8', rough=0.7, dirt=0.2), [(0.0229, 0.008), (0.0229, 0.045)], 48)
    p.rotation_euler = (0, -math.pi / 2, 0)
    for t, z, s in (('Rx', 0.037, 0.011), ('DOXYCYCLINE', 0.0265, 0.0052), ('100 mg', 0.0195, 0.0052), ('60 CAPSULES', 0.013, 0.004)):
        wrap(words(paint('p', '#23364f', rough=0.7, dirt=0), t, (0, -0.02305, z), s, deep=0.0001), 0.02305)
    # above it a roll of gauze with a red cross, and a tourniquet around it
    g = fabric('gauze', '#d9d1bd', '#c7bca3', weave=700, soil=0.2)
    o = lathe(g, [(0, -0.03), (0.021, -0.03), (0.0235, -0.028), (0.0235, 0.028), (0.021, 0.03), (0, 0.03)], 48)
    o.location = (0, 0, 0.1)
    for x in (-0.0301, 0.0301):
        for r in (0.006, 0.0095, 0.013, 0.0165, 0.02):
            prim('torus', g, (x, 0, 0.1), (0, math.pi / 2, 0), major_radius=r, minor_radius=0.001, major_segments=40, minor_segments=5)
    c = red()
    cube(c, (0, -0.0242, 0.1), (0.0125, 0.0008, 0.0042), bevel=0.0004)
    cube(c, (0, -0.0242, 0.1), (0.0042, 0.0009, 0.0125), bevel=0.0004)
    # a sealed packet behind
    p = paint('packet', '#5c6b4a', '#2a2f1e', 0.55, grain=0.4)
    sack(p, (0, 0.034, 0.09), (0.034, 0.009, 0.05), (0, 0, 0), 0.15, 0.2, 0.002, 40, seed=4)


@item(2, 2, az=-90, el=28)
def parts():
    # a circuit board, a gear, bolts, a spring, a coil of wire
    b = paint('board', '#1f5a3a', '#0c2718', 0.4, grain=0.05)
    with made() as L:
        cube(b, (0, 0, 0), (0.05, 0.036, 0.0009), bevel=0.0004)
        g = brass()
        r = random.Random(4)
        for i in range(15):
            x, y = r.uniform(-0.044, 0.044), r.uniform(-0.031, 0.031)
            cube(g, (x, y, 0.001), (r.uniform(0.004, 0.014), 0.0004, 0.0001), (0, 0, r.choice((0, math.pi / 2))), 0)
        for x, y, u, v in ((-0.018, 0.008, 0.013, 0.013), (0.02, -0.012, 0.016, 0.006), (0.024, 0.014, 0.009, 0.007)):
            cube(ink(), (x, y, 0.0026), (u, v, 0.0016), bevel=0.0004)
            for k in range(8):
                for s in S:
                    cube(steel(), (x - u + (k + 0.5) * u / 4, y + s * (v + 0.0015), 0.0014), (0.0008, 0.0018, 0.0004), bevel=0)
        for x, y, c in ((-0.04, -0.02, '#23344f'), (-0.028, -0.022, '#23344f'), (0.042, 0.024, '#3a2a20')):
            tube(paint('cap', c, rough=0.35), (x, y, 0), (x, y, 0.014), 0.0048, 20)
            tube(steel(), (x, y, 0.014), (x, y, 0.0143), 0.0042, 20)
        for i in range(6):
            x = -0.002 + i * 0.006
            tube(paint('res', '#b99a6b', rough=0.5), (x, 0.022, 0.002), (x, 0.03, 0.002), 0.0016, 10)
            tube(red(), (x, 0.0245, 0.002), (x, 0.0255, 0.002), 0.0017, 10)
    group(L.o, (-0.012, 0.045, 0.03), (0.75, 0.05, 0.12))
    n = 18
    P = []
    for i in range(n):
        for t, r in ((-0.33, 0.0275), (-0.2, 0.034), (0.2, 0.034), (0.33, 0.0275)):
            a = (i + t) / n * math.tau
            P.append((r * math.cos(a), r * math.sin(a)))
    ring = lambda r, k: [(r * math.cos(i / k * math.tau), r * math.sin(i / k * math.tau)) for i in range(k)]
    with made() as L:
        m = metal('gear', '#7c7d7e', 0.35, 0.6, '#4b3322')
        outline(m, P, 0.006, bevel=0.0012, holes=[ring(0.0105, 28), *[[(x * 0.0055 + 0.0195 * math.cos(q), y * 0.0055 + 0.0195 * math.sin(q)) for x, y in ring(1, 18)] for q in np.arange(5) * math.tau / 5]])
    group(L.o, (0.041, -0.022, 0.012), (-1.1, 0, 0.1))
    w = copper()
    pts = [(-0.045 + (0.022 + 0.0012 * math.sin(i * 1.7)) * math.cos(i * 0.4), -0.03 + (0.022 + 0.0012 * math.cos(i * 2.3)) * math.sin(i * 0.4), 0.004 + 0.0012 * (i // 16) + 0.0006 * math.sin(i)) for i in range(130)]
    line(w, pts, 0.0011, res=3)
    line(steel(), [(-0.004 + i * 0.00032, -0.055 + 0.0062 * math.cos(i * 0.55), 0.008 + 0.0062 * math.sin(i * 0.55)) for i in range(110)], 0.0011, res=3)
    for x, y, a in ((0.01, -0.024, 0.5), (0.0, -0.036, -0.4)):
        with made() as L:
            prim('cylinder', steel(), (0, 0, 0), vertices=6, radius=0.0065, depth=0.005, bevel=0.0006)
            tube(steel(), (0, 0, 0), (0, 0, 0.028), 0.0034, 18)
            for i in range(14):
                prim('torus', steel(), (0, 0, 0.009 + i * 0.0013), major_radius=0.0034, minor_radius=0.0005, major_segments=18, minor_segments=5)
        group(L.o, (x, y, 0.007), (math.pi / 2 - 0.1, 0, a + 1.3))


@item(1, 1, az=-62, el=20)
def ammo():
    m = olive(0.8)
    cube(m, (0, 0, 0.042), (0.06, 0.033, 0.042), bevel=0.003)
    cube(m, (0, 0, 0.092), (0.063, 0.036, 0.009), bevel=0.003)
    for x in (-0.02, 0.02):
        cube(m, (x, -0.034, 0.042), (0.002, 0.0015, 0.036), bevel=0.001)
    line(dark(), [(-0.03, 0, 0.1), (-0.03, 0, 0.113), (-0.024, 0, 0.118), (0.024, 0, 0.118), (0.03, 0, 0.113), (0.03, 0, 0.1)], 0.0028)
    cube(dark(), (0.064, 0, 0.078), (0.002, 0.013, 0.02), bevel=0.001)
    y = paint('stencil', '#d9c36a', rough=0.7, dirt=0.4)
    words(y, '200 CTG', (0, -0.0336, 0.058), 0.02, bold=0.0005)
    words(y, '5.56 MM', (0, -0.0336, 0.034), 0.02, bold=0.0005)


# ---- Magazines and boxes, by gun ----
def cartridge(at, r, long, rot=(0, 0, 0), tip=None, neck=0.62):
    """Lies along x with the bullet to +x."""
    with made() as L:
        c = long * 0.72
        lathe(brass(), [(0, 0), (r * 0.98, 0), (r, long * 0.012), (r, long * 0.025), (r * 0.84, long * 0.035), (r * 0.86, long * 0.05), (r, long * 0.06), (r * 0.95, c * 0.8), (r * neck, c * 0.88), (r * neck, c)], 24)
        b = r * neck * 0.93
        lathe(tip or copper(), [(b, c * 0.98), (b, long * 0.8), (b * 0.75, long * 0.9), (b * 0.35, long * 0.975), (0, long)], 24)
    return group(L.o, at, rot)


def curved(mat, wide, long, half, bend, ribs=(), lean=0.0, plate=0.004, steps=24, bev=0.002):
    """A magazine seen from its side, with the bullets pointing left. bend: how far it swings, in radians."""
    mid, a = [], lean
    p = np.array((0.0, 0.0))
    for i in range(steps + 1):
        mid.append((p.copy(), a))
        p = p + np.array((-math.sin(a), -math.cos(a))) * long / steps
        a += bend / steps
    side = lambda k, u: tuple(mid[k][0] + np.array((math.cos(mid[k][1]), -math.sin(mid[k][1]))) * u)
    outline(mat, [side(i, wide / 2) for i in range(steps + 1)] + [side(i, -wide / 2) for i in range(steps, -1, -1)], half, bevel=bev)
    for u in ribs:
        strip = [side(i, u * wide - 0.0018) for i in range(3, steps - 1)] + [side(i, u * wide + 0.0018) for i in range(steps - 2, 2, -1)]
        outline(mat, strip, half + 0.0009, bevel=0.0007)
    q, a = mid[-1]
    cube(mat, (q[0], 0, q[1]), (wide / 2 + 0.002, half + 0.002, plate / 2), (0, a, 0), 0.0012, 2)
    return mid


def tops(r, long, z, half, n=2, x=0.0, a=0.0):
    """The rounds that show at the mouth of a magazine."""
    for i in range(n):
        cartridge((x + long / 2, (0.35 if i % 2 else -0.35) * half * (n > 1), z - i * r * 1.5), r, long, (0, 0, math.pi))
    for s in S:
        cube(dark(), (x + long * 0.12, s * half * 0.75, z - r * 0.4), (long * 0.33, 0.0008, r * 0.9), (s * 0.35, 0, 0), 0.0004)


@item(1, 1, az=-74, el=10, roll=0, light=1.7)
def mag_pistol():
    m = black()
    with made() as L:
        curved(m, 0.031, 0.105, 0.0105, 0, plate=0.009)
        for i in range(6):
            tube(ink(), (0.006, -0.0104, -0.02 - i * 0.013), (0.006, -0.0112, -0.02 - i * 0.013), 0.0019, 12)
        tops(0.0049, 0.0295, 0.005, 0.0105, 2)
    group(L.o, (0, 0, 0), (0, 0.6, 0))


@item(1, 2, az=-80, el=8, light=1.7)
def mag_ar15():
    m = metal('alu', '#7b7e82', 0.42, 0.4, '#33302b')
    curved(m, 0.061, 0.17, 0.0115, 0.32, ribs=(-0.28, 0.02, 0.3), lean=-0.02, plate=0.007)
    tops(0.0048, 0.056, 0.004, 0.0115, 2)


@item(1, 2, az=-80, el=8, light=1.7)
def mag_ak():
    m = metal('blued', '#3f4245', 0.38, 0.55, '#5a3a22')
    curved(m, 0.066, 0.19, 0.0125, 0.62, ribs=(-0.3, 0.02, 0.33), lean=0.05, plate=0.006)
    tops(0.0056, 0.055, 0.004, 0.0125, 2)


@item(1, 2, az=-80, el=8, light=1.7)
def mag_m110():
    m = black()
    curved(m, 0.078, 0.145, 0.0125, 0.03, ribs=(-0.3, 0.32), plate=0.012)
    for i in range(5):
        cube(m, (0, 0, -0.045 - i * 0.017), (0.03, 0.0132, 0.0028), bevel=0.001)
    tops(0.006, 0.07, 0.005, 0.0125, 2)


@item(1, 2, az=-80, el=8, light=1.7)
def mag_svd():
    m = metal('blued', '#45484a', 0.38, 0.5, '#5a3a22')
    curved(m, 0.078, 0.12, 0.012, 0.2, plate=0.005)
    for i in range(4):
        for s in S:
            cube(m, (s * 0.017, 0, -0.03 - i * 0.021), (0.0145, 0.0128, 0.0045), (0, s * 0.5, 0), 0.0012)
    tops(0.0061, 0.075, 0.005, 0.012, 2)


@item(2, 2, az=-76, el=12, light=1.7)
def mag_rpk():
    m = metal('blued', '#3d4043', 0.36, 0.5, '#5a3a22')
    o = lathe(m, [(0, -0.03), (0.052, -0.03), (0.062, -0.027), (0.0635, -0.023), (0.0635, 0.023), (0.062, 0.027), (0.052, 0.03), (0, 0.03)], 72)
    o.rotation_euler = (0, 0, math.pi / 2)
    for i in range(10):
        a = i / 10 * math.tau
        cube(m, (0.036 * math.cos(a), -0.0305, 0.036 * math.sin(a)), (0.017, 0.0016, 0.0045), (0, -a, 0), 0.0014, 2)
    for r in (0.0135, 0.056):
        prim('torus', m, (0, -0.0295, 0), (math.pi / 2, 0, 0), major_radius=r, minor_radius=0.0018, major_segments=64, minor_segments=8)
    tube(dark(), (0, -0.03, 0), (0, -0.036, 0), 0.009, 32)
    cube(steel(), (0.012, -0.037, 0.0), (0.017, 0.0015, 0.004), (0, 0.5, 0), 0.001)
    curved(m, 0.058, 0.055, 0.0125, 0.25, lean=-0.1)
    for o in bpy.context.selected_objects:
        pass
    with made() as L:
        curved(m, 0.058, 0.06, 0.0125, 0.0)
        tops(0.0056, 0.055, 0.004, 0.0125, 2)
    group(L.o, (0.008, 0, 0.108), (0, -0.12, 0))


def linked(r, long, pts, tip=None):
    """A belt of rounds hanging along the points, bullets to the left."""
    for p, a in pts:
        cartridge(tuple(p), r, long, (0, a, math.pi), tip)
        with made() as L:
            for x in (0.3, 0.55):
                o = lathe(dark(), [(r * 1.12, long * (x - 0.07)), (r * 1.12, long * (x + 0.07))], 20)
        group(L.o, tuple(p), (0, a, math.pi))


@item(2, 2, az=-70, el=20)
def mag_pkm():
    m = olive(0.9)
    cube(m, (0, 0, 0.045), (0.078, 0.036, 0.045), bevel=0.005, seg=3)
    cube(m, (0.004, 0, 0.093), (0.076, 0.0375, 0.0035), bevel=0.002)
    for z in (0.02, 0.068):
        cube(m, (0, -0.0365, z), (0.066, 0.0018, 0.004), bevel=0.0015)
    line(dark(), [(0.03, -0.001, 0.096), (0.03, -0.001, 0.112), (0.062, -0.001, 0.112), (0.062, -0.001, 0.096)], 0.0028)
    words(paint('stencil', '#cfc9b0', rough=0.7, dirt=0.4), '100', (0.02, -0.0365, 0.044), 0.026, bold=0.0008)
    pts = []
    for i in range(8):
        a = i / 7
        pts.append(((-0.012, -0.03 - 0.014 * math.sin(a * 2.2), 0.108 + 0.012 * math.sin(a * 3.1) - 0.075 * a * a), 0))
    linked(0.0066, 0.075, pts, paint('lacquer', '#6a5a45', rough=0.3) and None)


@item(2, 2, az=-72, el=16)
def mag_m249():
    c = fabric('pouch', '#6f6547', '#7c714f', [('#4a4a31', 0.55), ('#3b2f22', 0.62)], worn='#a69a78', blot=22)
    sack(c, (0, 0, 0.055), (0.07, 0.034, 0.055), soft_=0.22, puff=0.1, folds=0.003, scale=22, seed=3)
    w = fabric('web', '#4b4a34', '#565439', weave=800, worn='#8f8b6d')
    for x in (-0.045, 0.045):
        strap(w, [(x, -0.034, 0.012), (x, -0.041, 0.055), (x, -0.036, 0.1), (x, -0.004, 0.115)], 0.016, 0.003)
    cube(black(), (0, 0, 0.114), (0.042, 0.02, 0.008), bevel=0.003)
    pts = [((0.0, -0.022 - 0.022 * math.sin(i / 8 * 2.4), 0.128 + 0.008 * math.sin(i * 0.5) - 0.085 * (i / 8) ** 1.7), 0) for i in range(9)]
    linked(0.0052, 0.058, [((p[0] - 0.029 + 0.029, p[1], p[2]), a) for p, a in pts])


def carton(w, d, h, col, col2, text, ink_, open_=True):
    m, s = paint('card', col, rough=0.72, dirt=0.3, grain=0.3), 0.0009
    cube(m, (0, d, h / 2), (w, s, h / 2), bevel=0)
    cube(m, (0, -d, h / 2), (w, s, h / 2), bevel=0)
    for a in S:
        cube(m, (a * w, 0, h / 2), (s, d, h / 2), bevel=0)
    cube(m, (0, 0, s), (w, d, s), bevel=0)
    cube(paint('band', col2, rough=0.7, dirt=0.3), (0, -d - s - 0.0002, h * 0.24), (w, 0.0002, h * 0.2), bevel=0)
    for t, z, k in text:
        words(paint('print', ink_, rough=0.7, dirt=0.1), t, (0, -d - s - 0.0003, z), k, deep=0.0001, bold=0.0004)
    if open_:
        cube(m, (0, d + math.sin(0.5) * d * 0.9, h + math.cos(0.5) * d * 0.9), (w, s, d * 0.95), (-0.5, 0, 0), 0)


@item(1, 1, az=-72, el=30)
def mag_rifle():
    carton(0.042, 0.026, 0.05, '#c9b98f', '#8a2f20', [('.30-06', 0.036, 0.0155), ('20 CARTRIDGES', 0.0118, 0.0074)], '#2a1a10')
    for i in range(4):
        for j in range(3):
            cartridge((-0.031 + i * 0.0205, -0.016 + j * 0.016, -0.01), 0.0075, 0.082, (0, -math.pi / 2, 0))


@item(1, 1, az=-72, el=32)
def mag_shotgun():
    carton(0.045, 0.028, 0.045, '#d2b25a', '#1f2f4a', [('12 GAUGE', 0.033, 0.0135), ('00 BUCK', 0.0112, 0.0095)], '#1b1510')
    r = red()
    for i in range(4):
        for j in range(3):
            with made() as L:
                lathe(brass(), [(0, 0), (0.0104, 0), (0.0104, 0.0015), (0.0096, 0.002), (0.0096, 0.016)], 24)
                lathe(r, [(0.0094, 0.012), (0.0094, 0.053), (0.0082, 0.055), (0.005, 0.0535), (0, 0.053)], 24)
            group(L.o, (-0.033 + i * 0.022, -0.017 + j * 0.0175, 0), (0, -math.pi / 2, 0))


@item(1, 1, az=-72, el=30)
def mag_lever():
    carton(0.042, 0.025, 0.04, '#3f6a4a', '#d9c36a', [('.30-30', 0.029, 0.014), ('LEVER ACTION', 0.0095, 0.0068)], '#efe6c8')
    for i in range(4):
        for j in range(3):
            cartridge((-0.031 + i * 0.0205, -0.0155 + j * 0.0155, -0.008), 0.0072, 0.064, (0, -math.pi / 2, 0), dark())


@item(3, 1, az=-90, el=20)
def arrows():
    s = paint('shaft', '#2c2d2b', '#111111', 0.35, 0.2)
    V = [paint('vane', c, rough=0.5, grain=0.05) for c in ('#c5521e', '#d8cfb5', '#d8cfb5')]
    for i in range(6):
        with made() as L:
            tube(s, (-0.37, 0, 0), (0.37, 0, 0), 0.0042, 14)
            tube(steel(), (0.37, 0, 0), (0.386, 0, 0), 0.0046, 14, 0.004)
            for k in range(3):
                a = k * math.tau / 3
                o = outline(steel(), [(0.384, 0.003), (0.388, 0.017), (0.43, 0.0), (0.43, -0.0005), (0.384, -0.0005)], 0.0006, bevel=0.0002)
                o.rotation_euler = (a, 0, 0)
                o = outline(V[k], [(-0.345, 0.003), (-0.35, 0.018), (-0.335, 0.022), (-0.262, 0.005), (-0.255, 0.003)], 0.0007, bevel=0.0002)
                o.rotation_euler = (a, 0, 0)
            tube(V[0], (-0.385, 0, 0), (-0.37, 0, 0), 0.0045, 12, 0.0038)
        j, k = i % 3, i // 3
        group(L.o, (0.012 * (i % 2) - 0.006 * k, 0.03 * k, -0.03 + 0.03 * j + 0.014 * k), (i * 0.7, 0.012 * (j - 1), 0))
    t = paint('tie', '#6a4a2c', '#2c1c10', 0.6)
    for x in (-0.16, 0.2):
        for d in (0, 0.006):
            line(t, [(x + d, 0.014 + 0.026 * math.cos(q), 0.008 + 0.047 * math.sin(q)) for q in np.linspace(0, math.tau, 14)[:-1]], 0.0026, closed=True)


# ---- Radios ----
def handheld(mat, trim, w, h, d, antenna, screen='#8fae7a', keys=True, name='', knobs=1, bend=0.0, brand='#cfcabb'):
    """A radio for the hand, standing, its front to -y."""
    cube(mat, (0, 0, h / 2), (w / 2, d / 2, h / 2), bevel=min(w, d) * 0.16, seg=4)
    cube(trim, (0, -d * 0.46, h * 0.5), (w * 0.41, d * 0.08, h * 0.46), bevel=w * 0.05, seg=3)
    for i in range(5):  # loudspeaker
        cube(ink(), (0, -d * 0.545, h * (0.86 - i * 0.032)), (w * 0.27, d * 0.012, h * 0.0075), bevel=h * 0.004, seg=2)
    if screen:
        cube(ink(), (0, -d * 0.54, h * 0.62), (w * 0.34, d * 0.02, h * 0.075), bevel=w * 0.015, seg=2)
        cube(glow('lcd', screen, 0.35), (0, -d * 0.56, h * 0.62), (w * 0.3, d * 0.008, h * 0.058), bevel=0)
        words(ink(), '146.52', (0, -d * 0.575, h * 0.62), w * 0.2, deep=0.0001, bold=0.0003)
    if keys:
        k = paint('key', '#3a3c3d', '#111111', 0.6)
        for i in range(4):
            for j in range(4):
                cube(k, ((i - 1.5) * w * 0.18, -d * 0.55, h * (0.45 - j * 0.082)), (w * 0.068, d * 0.03, h * 0.026), bevel=w * 0.018, seg=2)
                cube(white(), ((i - 1.5) * w * 0.18, -d * 0.582, h * (0.45 - j * 0.082)), (w * 0.02, 0.0001, h * 0.007), bevel=0)
    if name:
        words(paint('brand', brand, rough=0.5, dirt=0.1), name, (0, -d * 0.55, h * 0.73), w * 0.11, deep=0.0002, bold=0.0003)
    cube(rubber(), (-w * 0.51, 0, h * 0.62), (w * 0.03, d * 0.24, h * 0.1), bevel=w * 0.02, seg=2)
    x = -w * 0.28
    tube(dark(), (x, 0, h), (x, 0, h + 0.006), w * 0.12, 24)
    r = rubber()
    pts = [(x + bend * t * t * antenna, 0, h + 0.004 + antenna * t) for t in np.linspace(0, 1, 7)]
    line(r, pts, w * 0.075, res=8)
    for i in range(12):
        p = pts[0]
        prim('torus', r, (x, 0, h + 0.012 + i * antenna * 0.022), major_radius=w * 0.076, minor_radius=w * 0.012, major_segments=20, minor_segments=6)
    for i in range(knobs):
        u = w * (0.12 + 0.26 * i)
        tube(black(), (u, 0, h), (u, 0, h + 0.011), w * 0.1, 24)
        for q in range(12):
            a = q / 12 * math.tau
            cube(black(), (u + w * 0.1 * math.cos(a), w * 0.1 * math.sin(a), h + 0.006), (w * 0.012, w * 0.012, 0.0045), (0, 0, a), 0.0003)


@item(1, 2, az=-76, el=10)
def ham():
    handheld(black(), paint('trim', '#2b2d2f', '#0d0d0d', 0.6, 0.3), 0.056, 0.112, 0.034, 0.1, '#d9a441', name='5W  VHF/UHF', knobs=2)


@item(1, 2, az=-76, el=10)
def frs():
    handheld(yellow(), black(), 0.056, 0.115, 0.034, 0.055, '#9fb39a', keys=False, name='22 CH', knobs=1)
    k = paint('key', '#3a3c3d', '#111111', 0.6)
    for x, z in ((-0.014, 0.045), (0.014, 0.045), (0, 0.055), (0, 0.035)):
        tube(k, (x, -0.0175, z), (x, -0.02, z), 0.0055, 20)


@item(1, 2, az=-76, el=10)
def found():
    handheld(paint('mil', '#4c5236', '#1e2012', 0.65, 0.9, '#a3a28f'), black(), 0.072, 0.13, 0.042, 0.105, '#8fae7a', name='P-168', knobs=2)
    m = dark()
    for s in S:
        cube(m, (s * 0.037, 0, 0.018), (0.002, 0.015, 0.008), bevel=0.001)


@item(1, 2, az=-76, el=10)
def foundf():
    handheld(paint('gray', '#51565a', '#1a1c1e', 0.6, 0.7), black(), 0.056, 0.105, 0.033, 0.06, '#9db7c4', name='PMR 446', knobs=1)
    cube(red(), (0.0, -0.0185, 0.0965), (0.004, 0.0008, 0.0016), bevel=0.0003)


@item(2, 2, az=-76, el=16)
def scanner():
    m = black()
    cube(m, (0, 0, 0.034), (0.074, 0.045, 0.034), bevel=0.004, seg=3)
    cube(paint('face', '#2c2f31', '#0d0d0d', 0.55), (0, -0.045, 0.034), (0.07, 0.002, 0.03), bevel=0.002)
    cube(glow('lcd', '#d98a2b', 0.8), (-0.014, -0.0475, 0.049), (0.043, 0.001, 0.0095), bevel=0.0005)
    words(ink(), '154.280 MHz', (-0.014, -0.049, 0.049), 0.0115, deep=0.0001, bold=0.0002)
    k = paint('key', '#c9c5b8', '#555555', 0.5)
    for i in range(6):
        for j in range(2):
            cube(k, (-0.052 + i * 0.0152, -0.048, 0.027 - j * 0.0125), (0.0058, 0.0016, 0.0042), bevel=0.0009, seg=2)
    for z, r in ((0.047, 0.0105), (0.02, 0.0085)):
        tube(rubber(), (0.052, -0.046, z), (0.052, -0.058, z), r, 28, r * 0.9)
        cube(white(), (0.052, -0.0585, z + r * 0.5), (0.0007, 0.0004, r * 0.35), bevel=0)
    for x in (-0.05, 0.05):
        cube(rubber(), (x, -0.02, 0.0), (0.009, 0.009, 0.003), bevel=0.001)
    for i in range(9):
        cube(ink(), (-0.045 + i * 0.0055, 0.005, 0.0682), (0.0011, 0.026, 0.0004), bevel=0)
    tube(steel(), (0.052, 0.03, 0.066), (0.0535, 0.03, 0.105), 0.0032, 14)
    tube(steel(), (0.0535, 0.03, 0.105), (0.0555, 0.03, 0.15), 0.0022, 14)
    tube(steel(), (0.0555, 0.03, 0.15), (0.0555, 0.03, 0.153), 0.0034, 14)


def hardcase(mat, w, d, h, trim):
    cube(mat, (0, 0, h / 2), (w, d, h / 2), bevel=0.012, seg=4)
    for x in np.linspace(-w * 0.72, w * 0.72, 5):
        cube(mat, (x, 0, h / 2), (0.008, d + 0.004, h / 2 - 0.018), bevel=0.0035, seg=2)
    cube(mat, (0, 0, h * 0.74), (w + 0.004, d + 0.004, 0.006), bevel=0.003, seg=2)
    for x in (-w * 0.55, w * 0.55):
        cube(trim, (x, -d - 0.006, h * 0.72), (0.016, 0.005, 0.021), bevel=0.003, seg=2)


@item(3, 4, az=-72, el=15)
def rep():
    # a repeater in a hard case: a mast that folds, a battery inside, connectors on the front
    m = olive(0.7)
    hardcase(m, 0.13, 0.075, 0.2, black())
    line(rubber(), [(-0.05, 0, 0.198), (-0.05, 0, 0.226), (-0.035, 0, 0.234), (0.035, 0, 0.234), (0.05, 0, 0.226), (0.05, 0, 0.198)], 0.0085)
    label('#d5cda9', ['REPEATER  25 W', 'RX 147.90  TX 147.30', 'KEEP DRY'], (0, -0.0805, 0.105), 0.105, 0.052, size=0.0092, bold=0.0002)
    for x in (-0.055, -0.018, 0.019):
        tube(dark(), (x, -0.075, 0.038), (x, -0.094, 0.038), 0.0105, 6 if x < -0.05 else 24)
        tube(brass(), (x, -0.094, 0.038), (x, -0.1, 0.038), 0.0062, 20)
    tube(glow('lamp', '#49d06a', 3), (0.06, -0.08, 0.038), (0.06, -0.086, 0.038), 0.005, 18)
    s = steel()
    tube(dark(), (0.095, 0.03, 0.19), (0.095, 0.03, 0.23), 0.014, 24)
    tube(black(), (0.095, 0.03, 0.23), (0.095, 0.03, 0.425), 0.0068, 18, 0.0045)
    for z in (0.25, 0.335):
        tube(s, (0.095, 0.03, z), (0.095, 0.03, z + 0.007), 0.009, 18)
    w = rubber()
    line(w, [(-0.055, -0.098, 0.038), (-0.06, -0.125, 0.03), (-0.1, -0.12, 0.012), (-0.13, -0.09, 0.02), (-0.146, -0.02, 0.06), (-0.145, 0.0, 0.12), (-0.13, 0.03, 0.2), (-0.06, 0.05, 0.225), (0.06, 0.045, 0.222), (0.095, 0.03, 0.225)], 0.0042)


@item(3, 3, az=-72, el=20)
def decoy():
    # an open case: a radio, a timer and a battery wired together
    m = paint('case', '#3b3d3c', '#141414', 0.6, 0.6)
    cube(m, (0, 0, 0.045), (0.125, 0.085, 0.045), bevel=0.01, seg=4)
    cube(rubber(), (0, 0, 0.0885), (0.112, 0.072, 0.003), bevel=0.001)
    with made() as L:
        cube(m, (0, 0, 0.085), (0.125, 0.02, 0.085), bevel=0.01, seg=4)
        cube(rubber(), (0, -0.018, 0.085), (0.112, 0.004, 0.072), bevel=0.002)
        label('#d8b53a', ['DO NOT', 'TOUCH'], (0.0, -0.0232, 0.085), 0.11, 0.06, size=0.023, bold=0.0008, rot=(0, 0.05, 0))
    group(L.o, (0, 0.092, 0.088), (-0.28, 0, 0))
    with made() as L:
        handheld(black(), paint('trim', '#2b2d2f', '#0d0d0d', 0.6), 0.056, 0.112, 0.034, 0.01, '#d9a441', knobs=1)
    group(L.o, (-0.105, -0.008, 0.1), (-math.pi / 2, 0, -math.pi / 2), 0.95)
    cube(paint('batt', '#25282b', '#0d0d0d', 0.5), (0.065, 0.03, 0.105), (0.035, 0.026, 0.017), bevel=0.003)
    label('#c5841d', ['12 V'], (0.065, 0.003, 0.106), 0.05, 0.022, size=0.017)
    cube(paint('timer', '#d3cdbd', '#666666', 0.5), (0.062, -0.036, 0.1), (0.036, 0.024, 0.012), bevel=0.003)
    cube(glow('lcd', '#c23a22', 1.6), (0.062, -0.036, 0.1125), (0.026, 0.011, 0.0006), bevel=0)
    for c, a, b in ((red(), 0.045, 0.012), (ink(), 0.06, 0.02), (red(), 0.075, -0.01)):
        line(c, [(a, 0.01, 0.12), (a - 0.01, -0.005, 0.135), (a - 0.04, -0.01 + b, 0.138), (-0.012, b, 0.13), (-0.03, b, 0.125)], 0.0019)
    tube(steel(), (0.112, 0.07, 0.09), (0.118, 0.07, 0.27), 0.0028, 14, 0.0016)
    tube(dark(), (0.112, 0.07, 0.088), (0.112, 0.07, 0.105), 0.0085, 20)
    for x in (-0.07, 0.07):
        cube(black(), (x, -0.09, 0.066), (0.016, 0.005, 0.02), bevel=0.003, seg=2)
    line(rubber(), [(-0.035, -0.087, 0.06), (-0.035, -0.103, 0.045), (0.035, -0.103, 0.045), (0.035, -0.087, 0.06)], 0.0055, False)


# ---- For ambushes and sabotage ----
@item(3, 2, az=-78, el=30)
def charge():
    b = paint('block', '#5d6440', '#2a2c18', 0.5, grain=0.4)
    for i in range(3):
        sack(b, (-0.062 + i * 0.062, 0, 0.03), (0.029, 0.07, 0.027), (0, 0, 0), 0.05, 0.03, 0.0012, 40, seed=i)
        cube(b, (-0.062 + i * 0.062, -0.0715, 0.03), (0.026, 0.0014, 0.0025), bevel=0.0005)
        words(paint('p', '#d8c96a', rough=0.7, dirt=0.2), 'C-4', (-0.062 + i * 0.062, -0.073, 0.03), 0.017, bold=0.0004)
        words(paint('p', '#d8c96a', rough=0.7, dirt=0.2), 'CHARGE', (-0.062 + i * 0.062, -0.045, 0.059), 0.0115, (0, 0, 0), bold=0.0003)
    t = paint('tape', '#26282a', '#0d0d0d', 0.35, grain=0.05)
    for y in (-0.02, 0.05):
        cube(t, (0, y, 0.0302), (0.0945, 0.011, 0.0294), bevel=0.006, seg=3)
    # the receiver on top, with its aerial, and the caps
    cube(black(), (0.018, 0.016, 0.071), (0.038, 0.024, 0.012), bevel=0.003, seg=2)
    tube(glow('lamp', '#ff3b22', 5), (0.044, 0.006, 0.083), (0.044, 0.006, 0.0865), 0.0035, 16)
    cube(steel(), (0.02, 0.006, 0.0845), (0.003, 0.0065, 0.0025), (0.4, 0, 0), 0.001)
    tube(dark(), (-0.012, 0.03, 0.08), (-0.05, 0.035, 0.104), 0.0016, 12)
    for c, x in ((red(), -0.062), (yellow(), -0.052), (red(), 0.066)):
        line(c, [(0.0 if x < 0 else 0.05, 0.01, 0.075), (x * 0.5, -0.004, 0.092), (x, -0.015, 0.085), (x, -0.03, 0.068), (x, -0.032, 0.05)], 0.0016)
        tube(steel(), (x, -0.03, 0.056), (x, -0.036, 0.074), 0.003, 14)


@item(1, 1, az=-80, el=12)
def nade():
    m = paint('od', '#565c36', '#23250f', 0.6, 0.5, '#9a9a84')
    o = lathe(m, [(0, 0), (0.013, 0.0005), (0.022, 0.005), (0.029, 0.014), (0.032, 0.026), (0.0315, 0.038), (0.027, 0.05), (0.02, 0.058), (0.0125, 0.062), (0.0125, 0.066), (0, 0.066)], 64)
    o.rotation_euler = (0, -math.pi / 2, 0)
    s = metal('zinc', '#97988e', 0.4, 0.4)
    tube(s, (0, 0, 0.064), (0, 0, 0.08), 0.011, 28)
    cube(s, (0.002, 0, 0.085), (0.0135, 0.0075, 0.006), bevel=0.002)
    strap(m, [(-0.004, 0, 0.0925), (0.016, 0, 0.0915), (0.028, 0, 0.082), (0.0355, 0, 0.055), (0.036, 0, 0.03), (0.032, 0, 0.012)], 0.012, 0.0018, (0, 1, 0))
    prim('torus', steel(), (-0.021, -0.01, 0.078), (math.pi / 2, 0, 0.35), major_radius=0.0125, minor_radius=0.0011, major_segments=36, minor_segments=8)
    tube(steel(), (-0.012, -0.0085, 0.084), (0.012, -0.0085, 0.084), 0.0012, 10)
    y = paint('mark', '#d2b844', rough=0.6, dirt=0.3)
    p = lathe(y, [(0.0202, 0.0582), (0.0184, 0.0595)], 48)
    p.rotation_euler = (0, -math.pi / 2, 0)
    wrap(words(y, 'FRAG', (0, -0.0322, 0.033), 0.0125, bold=0.0004), 0.0322)


@item(1, 2, az=-80, el=10)
def smoke():
    m = paint('gray', '#7d8478', '#2f322b', 0.55, 0.6, '#b5b5aa')
    r, h = 0.031, 0.118
    o = lathe(m, [(0, 0), (r * 0.94, 0), (r, 0.002), (r, 0.004), (r * 0.965, 0.006), (r * 0.965, h - 0.006), (r, h - 0.004), (r, h - 0.001), (r * 0.94, h), (0, h - 0.002)], 64)
    o.rotation_euler = (0, -math.pi / 2, 0)
    w = paint('mark', '#e4e2d6', rough=0.6, dirt=0.3)
    p = lathe(w, [(r * 0.972, 0.086), (r * 0.972, 0.099)], 64)
    p.rotation_euler = (0, -math.pi / 2, 0)
    for t, z, k in (('SMOKE', 0.065, 0.0155), ('WHITE', 0.045, 0.0125), ('M83', 0.028, 0.0095)):
        wrap(words(w, t, (0, -r * 0.972, z), k, bold=0.0004), r * 0.972)
    s = metal('zinc', '#97988e', 0.4, 0.4)
    tube(s, (0, 0, h - 0.002), (0, 0, h + 0.014), 0.0115, 28)
    cube(s, (0.002, 0, h + 0.019), (0.0135, 0.0075, 0.006), bevel=0.002)
    strap(m, [(-0.004, 0, h + 0.0265), (0.018, 0, h + 0.025), (0.031, 0, h + 0.012), (0.0355, 0, h - 0.02), (0.0345, 0, h - 0.055), (0.034, 0, h - 0.075)], 0.012, 0.0018, (0, 1, 0))
    prim('torus', steel(), (-0.021, -0.01, h + 0.012), (math.pi / 2, 0, 0.35), major_radius=0.0125, minor_radius=0.0011, major_segments=36, minor_segments=8)
    for a in range(4):
        q = a / 4 * math.tau + 0.4
        tube(ink(), (0.021 * math.cos(q), 0.021 * math.sin(q), h - 0.002), (0.021 * math.cos(q), 0.021 * math.sin(q), h - 0.0008), 0.003, 14)


@item(1, 1, az=-70, el=24)
def trip():
    # a spool of thin wire, a stake and a clip
    p = paint('spool', '#4f5633', '#23250f', 0.55, 0.5)
    for z in (0, 0.04):
        prim('cylinder', p, (0, 0, z), vertices=48, radius=0.03, depth=0.004, bevel=0.001)
    tube(ink(), (0, 0, 0.042), (0, 0, 0.0425), 0.007, 24)
    w = metal('wire', '#8d8f7e', 0.3, 0.3)
    for i in range(17):
        prim('torus', w, (0, 0, 0.0045 + i * 0.0019), (0.02 * (-1) ** i, 0, 0), major_radius=0.0215 + 0.0008 * (i % 2), minor_radius=0.0011, major_segments=44, minor_segments=6)
    line(w, [(0.0, -0.022, 0.03), (0.02, -0.025, 0.028), (0.034, -0.02, 0.022), (0.04, -0.014, 0.008), (0.03, -0.034, 0.001), (0.012, -0.043, 0.0), (0.024, -0.05, 0.001), (0.042, -0.04, 0.001)], 0.0011)
    s = steel()
    tube(s, (-0.045, -0.03, 0.0), (-0.032, 0.0, 0.075), 0.0028, 14, 0.0032)
    prim('torus', s, (-0.0308, 0.003, 0.082), (0.4, 0, 1.2), major_radius=0.007, minor_radius=0.0019, major_segments=28, minor_segments=8)


@item(2, 2, az=-74, el=24)
def carbatt():
    m = paint('case', '#232527', '#0c0c0c', 0.5, 0.3, '#5d5f60')
    cube(m, (0, 0, 0.082), (0.118, 0.08, 0.082), bevel=0.005, seg=3)
    cube(m, (0, 0, 0.006), (0.123, 0.085, 0.006), bevel=0.003)
    t = paint('lid', '#33373a', '#101010', 0.45, 0.3)
    cube(t, (0, 0, 0.172), (0.121, 0.083, 0.012), bevel=0.004, seg=3)
    cube(t, (0, 0.012, 0.188), (0.05, 0.05, 0.006), bevel=0.003, seg=2)
    for x, c in ((-0.09, red()), (0.09, ink())):
        cube(c, (x, -0.045, 0.186), (0.02, 0.02, 0.004), bevel=0.002)
        tube(metal('lead', '#a9aaa6', 0.45, 0.5, '#7c8a6a'), (x, -0.045, 0.188), (x, -0.045, 0.207), 0.0105, 28, 0.0088)
    line(rubber(), [(-0.1, 0.02, 0.182), (-0.1, -0.0, 0.215), (-0.06, -0.02, 0.232), (0.06, -0.02, 0.232), (0.1, 0.0, 0.215), (0.1, 0.02, 0.182)], 0.0062)
    label('#b9271c', ['HEAVY DUTY', '12 V  650 CCA'], (0, -0.0808, 0.092), 0.18, 0.075, '#f2ead4', 0.0215, bold=0.0008)
    cube(yellow(), (0, -0.0808, 0.045), (0.09, 0.0006, 0.006), bevel=0.0002)
    words(white(), '+', (-0.09, -0.0835, 0.172), 0.024, bold=0.001)
    words(white(), '-', (0.09, -0.0835, 0.172), 0.024, bold=0.001)


def silencer(r, long):
    m = black()
    lathe(m, [(r * 0.35, 0), (r * 0.8, 0), (r * 0.8, long * 0.05), (r * 0.96, long * 0.065), (r, long * 0.08), (r, long * 0.94), (r * 0.93, long * 0.985), (r * 0.8, long), (r * 0.34, long), (r * 0.3, long * 0.96)], 64)
    for k in (0.16, 0.2, 0.24):
        lathe(ink(), [(r * 1.004, long * k), (r * 1.004, long * (k + 0.012))], 64)
    for i in range(16):
        a = i / 16 * math.tau
        cube(m, (long * 0.105, r * math.cos(a), r * math.sin(a)), (long * 0.025, r * 0.05, r * 0.09), (a, 0, 0), r * 0.02)


@item(2, 1, az=-68, el=12, roll=-10)
def canr():
    silencer(0.019, 0.16)
    words(paint('p', '#a9a99f', rough=0.6, dirt=0.2), '7.62 / 5.56', (0.095, -0.0192, 0), 0.0095)


@item(1, 1, az=-62, el=12, roll=-38)
def canp():
    silencer(0.0165, 0.105)


# ---- From the storeroom at home ----
@item(3, 3, az=-66, el=18)
def sleeping():
    a, b = fabric('shell', '#2f5470', '#3a6282', weave=900, sheen=0.5, rough=0.6, strength=0.15), fabric('lining', '#a8553a', '#9a4a32', weave=900)
    # rolled up: turns of cloth, seen from one end
    o = sack(a, (0, 0, 0.13), (0.2, 0.125, 0.125), soft_=0.55, puff=0.0, folds=0.006, scale=22, n=40, seed=4)
    pts = [(-0.196, 0.1 * k * math.cos(k * 19), 0.13 + 0.1 * k * math.sin(k * 19)) for k in np.linspace(0.08, 1, 90)]
    strap(b, pts, 0.022, 0.012, (1, 0, 0), False)
    w = fabric('web', '#1d1f20', '#26282a', weave=800)
    for x in (-0.095, 0.095):
        strap(w, [(x, 0.136 * math.cos(q), 0.13 + 0.136 * math.sin(q)) for q in np.linspace(0, math.tau, 40)], 0.024, 0.003, (1, 0, 0), False)
        buckle(black(), (x, -0.118, 0.205), 0.028, (-0.65, math.pi / 2, 0))
    strap(w, [(-0.095, -0.08, 0.25), (-0.05, -0.1, 0.285), (0.05, -0.1, 0.285), (0.095, -0.08, 0.25)], 0.024, 0.004, (0, 1, 0.6))


@item(4, 2, az=-78, el=20)
def tentbag():
    a = fabric('bag', '#5f6b3c', '#6d7a47', weave=900, sheen=0.4, rough=0.7, strength=0.2)
    sack(a, (0, 0, 0.085), (0.27, 0.085, 0.085), soft_=0.4, puff=0.02, folds=0.01, scale=13, n=40, seed=8)
    w = fabric('web', '#20211d', '#2b2c27', weave=800)
    for x in (-0.13, 0.13):
        strap(w, [(x, 0.0915 * math.cos(q), 0.085 + 0.0915 * math.sin(q)) for q in np.linspace(0, math.tau, 40)], 0.025, 0.003, (1, 0, 0), False)
        buckle(black(), (x, -0.075, 0.143), 0.026, (-0.7, math.pi / 2, 0))
    strap(w, [(-0.13, -0.03, 0.17), (-0.07, -0.05, 0.205), (0.07, -0.05, 0.205), (0.13, -0.03, 0.17)], 0.026, 0.004, (0, 1, 0.4))
    for i, y in enumerate((-0.022, 0.0, 0.022)):  # poles that stick out of the open end
        tube(metal('pole', '#b8babb', 0.3, 0.2) if i % 2 else paint('pole', '#a53a22', rough=0.4), (0.2, y, 0.1 + 0.014 * (i % 2)), (0.318, y * 1.3, 0.104 + 0.016 * (i % 2)), 0.0052, 16)
    line(paint('cord', '#c9b98f', rough=0.9), [(0.262, 0.05 * math.cos(q), 0.085 + 0.052 * math.sin(q)) for q in np.linspace(0, math.tau, 18)[:-1]], 0.0035, closed=True)
    label('#e4dcc2', ['2 PERSON TENT'], (0, -0.0925, 0.075), 0.1, 0.02, size=0.0115)


@item(2, 2, az=-70, el=26)
def tarpbag():
    a = paint('tarp', '#3a6b8f', '#1c3346', 0.38, grain=0.25)
    for i in range(7):
        sack(a, (0.004 * (-1) ** i, 0.003 * (i % 3), 0.0115 + i * 0.0155), (0.1 - 0.001 * i, 0.075, 0.0095), (0, 0, 0.015 * (-1) ** i), 0.1, 0.03, 0.003, 18, seed=i)
    for x, y in ((-0.085, -0.06), (0.085, -0.06)):
        prim('torus', brass(), (x, y, 0.117), major_radius=0.0062, minor_radius=0.0021, major_segments=28, minor_segments=8)
    c = paint('cord', '#d8cfb0', '#6b5f45', 0.9)
    for x in (-0.035, 0.04):
        line(c, [(x, -0.082, 0.004), (x, -0.084, 0.06), (x, -0.078, 0.116), (x, 0, 0.121), (x, 0.08, 0.116)], 0.0032, False)
    line(c, [(0.0, -0.086, 0.066), (-0.035, -0.087, 0.066), (-0.06, -0.094, 0.05), (-0.05, -0.096, 0.03), (-0.035, -0.09, 0.055)], 0.0032)
    line(c, [(-0.035, -0.088, 0.064), (0.04, -0.088, 0.064)], 0.0032, False)


@item(2, 2, az=-76, el=22)
def stove():
    # a burner screwed on a gas canister
    m = paint('gas', '#2f6b4f', '#12291e', 0.35, 0.3, '#b7b9b4')
    o = lathe(m, [(0, 0), (0.05, 0), (0.054, 0.003), (0.0545, 0.01), (0.0545, 0.042), (0.052, 0.054), (0.044, 0.064), (0.03, 0.07), (0.014, 0.072), (0.014, 0.078), (0, 0.078)], 72)
    o.rotation_euler = (0, -math.pi / 2, 0)
    w = white()
    wrap(words(w, 'BUTANE', (0, -0.0547, 0.03), 0.018, bold=0.0006), 0.0547)
    wrap(words(w, '230 g', (0, -0.0547, 0.014), 0.009, bold=0.0002), 0.0547)
    s, b = steel(), brass()
    tube(b, (0, 0, 0.076), (0, 0, 0.098), 0.0085, 24)
    tube(s, (0, 0, 0.098), (0, 0, 0.118), 0.0055, 20)
    tube(s, (0, 0, 0.118), (0, 0, 0.13), 0.019, 40, 0.025)
    for r, n in ((0.02, 20), (0.013, 14), (0.006, 7)):
        for i in range(n):
            q = i / n * math.tau
            tube(ink(), (r * math.cos(q), r * math.sin(q), 0.1295), (r * math.cos(q), r * math.sin(q), 0.1304), 0.0013, 8)
    for i in range(3):
        q = i / 3 * math.tau + 0.5
        c, k = math.cos(q), math.sin(q)
        line(s, [(0.008 * c, 0.008 * k, 0.102), (0.036 * c, 0.036 * k, 0.108), (0.055 * c, 0.055 * k, 0.136), (0.058 * c, 0.058 * k, 0.143), (0.028 * c, 0.028 * k, 0.142)], 0.0021, False)
    line(s, [(0, -0.008, 0.088), (0, -0.035, 0.088), (0.004, -0.045, 0.092), (0.0, -0.058, 0.088), (-0.004, -0.045, 0.084), (0, -0.035, 0.088)], 0.0014)


@item(1, 2, az=-80, el=10)
def filter():
    b = paint('body', '#2b6fa8', '#12324d', 0.35, 0.2)
    o = lathe(b, [(0, 0.01), (0.012, 0.01), (0.012, 0.022), (0.02, 0.026), (0.0205, 0.03), (0.0205, 0.098), (0.02, 0.102), (0.014, 0.108), (0.014, 0.113)], 48)
    o.rotation_euler = (0, -math.pi / 2, 0)
    w = white()
    o = lathe(w, [(0.0212, 0.046), (0.0212, 0.084)], 48)
    o.rotation_euler = (0, -math.pi / 2, 0)
    for t, z, k in (('WATER', 0.074, 0.0095), ('FILTER', 0.063, 0.0095), ('0.1 MICRON', 0.053, 0.0048)):
        wrap(words(paint('p', '#1c4468', rough=0.6, dirt=0), t, (0, -0.0214, z), k, bold=0.0003), 0.0214)
    tube(ink(), (0, 0, -0.004), (0, 0, 0.012), 0.0075, 24)
    tube(w, (0, 0, 0.112), (0, 0, 0.124), 0.0145, 32)
    # the bag it is screwed on
    p = paint('pouch', '#a9c4d0', '#5a7480', 0.25, grain=0.2)
    sack(p, (0, 0.004, 0.182), (0.041, 0.016, 0.06), soft_=0.28, puff=0.25, folds=0.003, scale=26, seed=2)
    words(paint('p', '#1c4468', rough=0.6, dirt=0), '1 L', (0, -0.021, 0.185), 0.022, bold=0.0006)


@item(3, 2, az=-76, el=18)
def water():
    # two jugs of a gallon each
    for i, x in enumerate((-0.083, 0.083)):
        p = paint('jug', '#9ec3d6', '#6f95a8', 0.18, grain=0.05, dirt=0.15)
        n = p.node_tree.nodes['Principled BSDF'].inputs
        n['Transmission Weight'].default_value, n['IOR'].default_value = 0.35, 1.2
        sack(p, (x, 0, 0.085), (0.073, 0.068, 0.085), (0, 0, 0.12 - 0.3 * i), 0.18, 0.0, 0.0015, 16, seed=i)
        o = lathe(p, [(0.055, 0.0), (0.045, 0.02), (0.026, 0.038), (0.021, 0.045), (0.021, 0.056)], 48)
        o.rotation_euler, o.location = (0, -math.pi / 2, 0), (x - 0.01, 0, 0.155)
        tube(paint('cap', '#1f4f94', '#0e2342', 0.45), (x - 0.01, 0, 0.206), (x - 0.01, 0, 0.226), 0.0245, 32)
        line(p, [(x + 0.012, -0.0, 0.2), (x + 0.045, -0.0, 0.205), (x + 0.068, -0.0, 0.18), (x + 0.071, -0.0, 0.12), (x + 0.06, 0, 0.1)], 0.0095)
        label('#dfe8ea', ['DRINKING', 'WATER', '1 GALLON'], (x - 0.002, -0.0715, 0.085), 0.078, 0.062, '#1f4f94', 0.0145, (0, 0, 0.12 - 0.3 * i), bold=0.0004)


@item(3, 3, az=-68, el=26)
def cans():
    m = paint('card', '#a57f52', '#4c3820', 0.8, grain=0.5)
    W_, D, H = 0.15, 0.105, 0.075
    for y in S:
        cube(m, (0, y * D, H / 2 + 0.01), (W_, 0.002, H / 2 + 0.01), bevel=0.0006)
    for x in S:
        cube(m, (x * W_, 0, H / 2 + 0.01), (0.002, D, H / 2 + 0.01), bevel=0.0006)
    cube(m, (0, 0, 0.002), (W_, D, 0.002), bevel=0.0006)
    words(ink(), 'CANNED GOODS', (0, -D - 0.0024, 0.047), 0.03, bold=0.001)
    L = [('#8e2a1f', '#e4d9ba', 'BEANS', '#5c1812'), ('#2f5a48', '#e2d6ae', 'PEAS', '#1c3a2c'), ('#c58a22', '#f0e3bd', 'CORN', '#6a3f0c'), ('#a53c1c', '#f0e3bd', 'SOUP', '#6a1f0c'), ('#35557d', '#e2dcc4', 'CHILI', '#1c2f4c')]
    for i in range(4):
        for j in range(3):
            a, b, t, k = L[(i * 2 + j) % 5]
            can(0.0345, 0.1 + 0.004 * ((i + j) % 2), (-0.108 + i * 0.072, -0.068 + j * 0.068, 0.004), a, b, [(t, 0.017)], k, 0.3 * ((i * 7 + j * 3) % 5 - 2))


@item(2, 2, az=-90, el=62)
def rope():
    c = paint('rope', '#b79a63', '#4c3a1e', 0.95, grain=0.8, dirt=0.5)
    r, pts = 0.0062, []
    for i in range(330):
        a = i * 0.125
        R_ = 0.062 + 0.008 * math.sin(a * 0.37) + 0.007 * math.cos(a * 0.21 + 1)
        pts.append((R_ * math.cos(a), R_ * math.sin(a), 0.008 + 0.0062 * (a / math.tau) + 0.002 * math.sin(a * 1.7)))
    pts += [(0.055, -0.035, 0.05), (0.07, -0.065, 0.02), (0.05, -0.088, 0.008), (0.01, -0.09, 0.007)]

    def twist(pts, r):
        # three strands around each other
        P = [Vector(p) for p in pts]
        for k in range(3):
            q, a = [], k * math.tau / 3
            for i, p in enumerate(P):
                d = (P[min(i + 1, len(P) - 1)] - P[max(0, i - 1)]).normalized()
                s = d.cross(Vector((0, 0, 1))).normalized()
                u = s.cross(d)
                L_ = (P[i] - P[i - 1]).length if i else 0
                a += L_ / 0.0062
                q.append(p + (s * math.cos(a) + u * math.sin(a)) * r * 0.52)
            line(c, [tuple(v) for v in q], r * 0.58, res=3)

    def fine(pts, step_):
        P, out = [Vector(p) for p in pts], []
        for a, b in zip(P, P[1:]):
            n = max(1, int((b - a).length / step_))
            out += [a.lerp(b, i / n) for i in range(n)]
        return out + [P[-1]]

    twist(fine(pts, 0.0035), r)
    # turns around the coil that hold it
    w = []
    for i in range(70):
        a = i * 0.32
        w.append((-0.062 + 0.026 * math.cos(a), -0.014 + i * 0.0006, 0.026 + 0.034 * math.sin(a)))
    twist(fine(w, 0.0035), r)


def chopper(long, k, head, lace=True):
    """An axe standing on its handle. long: the handle. k: how big the head is."""
    w = timber('ash', '#b98d55', '#8a5f33')
    P = [(-0.0135, 0.02), (-0.012, long), (0.012, long), (0.0145, long * 0.55), (0.0175, long * 0.25), (0.0235, 0.03), (0.026, 0.0), (0.012, -0.008), (-0.006, 0.0)]
    outline(w, P, 0.0095, bevel=0.0055, seg=4)
    s = metal('edge', '#c3c5c6', 0.2, 0.25)
    z = long - 0.024 * k
    outline(head, [(0.026 * k, z - 0.024 * k), (0.028 * k, z + 0.024 * k), (-0.02, z + 0.026 * k), (-0.05 * k, z + 0.036 * k), (-0.05 * k, z - 0.044 * k), (-0.028, z - 0.036 * k), (-0.012, z - 0.026 * k)], 0.0115 * k, bevel=0.003, seg=3)
    outline(s, [(-0.046 * k, z + 0.0365 * k), (-0.074 * k, z + 0.05 * k), (-0.0795 * k, z - 0.001), (-0.076 * k, z - 0.062 * k), (-0.046 * k, z - 0.0455 * k)], 0.0055 * k, bevel=0.005 * k, seg=3)
    cube(s, (0.028 * k, 0, z), (0.004, 0.012 * k, 0.0235 * k), bevel=0.002)
    cube(w, (0, 0, long + 0.004), (0.011, 0.007, 0.004), bevel=0.002)
    if lace:
        tube(ink(), (0.012, -0.01, 0.018), (0.012, 0.01, 0.018), 0.0035, 14)
        line(paint('lace', '#5a3a20', rough=0.9), [(0.012, -0.012, 0.018), (0.03, -0.016, 0.0), (0.03, -0.012, -0.03), (0.012, -0.01, -0.035), (0.004, -0.011, -0.01), (0.012, -0.012, 0.018)], 0.0022)


@item(1, 3, az=-90, el=0, roll=8)
def axe():  # the one in the storeroom at home
    chopper(0.36, 1.0, paint('head', '#a3291c', '#30100b', 0.5, 0.7, '#8c8d8d', 0.1))


@item(1, 2, az=-90, el=0, roll=14)
def hatchet():
    chopper(0.3, 1.0, metal('head', '#5a5c5e', 0.4, 0.6, '#4b3322'))


@item(1, 4, az=-90, el=0, roll=5)
def fellaxe():
    chopper(0.78, 1.45, metal('head', '#4f5153', 0.42, 0.65, '#4b3322'), lace=False)


@item(1, 2, az=-90, el=8)
def maps():
    # folded road maps, one on the other
    r = random.Random(5)

    def folded(col, title, x, y, a, seed):
        with made() as L:
            p = paint('paper', '#e6dec4', '#8d7f5c', 0.8, dirt=0.35)
            for i in range(5):
                cube(p, (0, 0.002 * i, 0.1), (0.05, 0.0007, 0.1), (0.004 * (-1) ** i, 0, 0), 0)
            m = Mat('map')
            c = m.mix(m.ramp(m.noise(45, 4, seed=seed), 0.45, 0.55), '#cfd8a8', '#e2d9b0')
            c = m.mix(m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', m.noise(28, 5, seed=seed + 3), 0.5)), 0.012, 0.004), c, '#6f8f4e')
            c = m.mix(m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', m.noise(20, 2, seed=seed + 7), 0.5)), 0.008, 0.003), c, '#3f7ba8')
            c = m.mix(m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', m.noise(15, 1, seed=seed + 11), 0.5)), 0.006, 0.003), c, '#b5371f')
            cube(m.done(c, 0.75, 0, m.noise(300, 3), 0.2, 0.0006), (0, -0.0015, 0.075), (0.0495, 0.0006, 0.074), bevel=0)
            cube(paint('cover', col, rough=0.6, dirt=0.3), (0, -0.0016, 0.175), (0.0495, 0.0007, 0.025), bevel=0)
            for i, t in enumerate(title):
                words(white(), t, (0, -0.0028, 0.185 - i * 0.018), 0.0145 if i == 0 else 0.0105, bold=0.0004)
        group(L.o, (x, y, 0), (0, a, 0), about=(0, 0, 0.1))

    folded('#2f5a48', ['TENNESSEE', 'ROAD MAP'], 0.012, 0.02, 0.1, 3)
    folded('#8e2a1f', ['UNICOI CO.', 'TOPOGRAPHIC'], -0.008, 0, -0.06, 9)


@item(2, 1, az=-78, el=18)
def crank():
    m = red()
    cube(m, (0, 0, 0.032), (0.075, 0.026, 0.032), bevel=0.011, seg=4)
    cube(black(), (0, -0.0262, 0.032), (0.066, 0.001, 0.0245), bevel=0.0006)
    for i in range(5):
        for j in range(7):
            tube(paint('hole', '#6e7071', rough=0.4), (-0.054 + j * 0.0068, -0.0268, 0.0135 + i * 0.0092), (-0.054 + j * 0.0068, -0.0274, 0.0135 + i * 0.0092), 0.0024, 10)
    cube(glow('dial', '#e8dcae', 0.3), (0.029, -0.0274, 0.041), (0.03, 0.0005, 0.0095), bevel=0)
    for i in range(9):
        cube(ink(), (0.004 + i * 0.0062, -0.0281, 0.0425), (0.0003, 0.0001, 0.003), bevel=0)
    cube(red(), (0.034, -0.0282, 0.041), (0.0005, 0.0002, 0.009), bevel=0)
    for x in (0.012, 0.044):
        tube(steel(), (x, -0.027, 0.0185), (x, -0.034, 0.0185), 0.0075, 28, 0.0068)
    s = Mat('solar')
    cube(paint('solar', '#1c2a4a', '#0d1320', 0.15, grain=0), (-0.01, 0, 0.0645), (0.045, 0.014, 0.001), bevel=0.0004)
    for i in range(6):
        cube(steel(), (-0.047 + i * 0.0148, 0, 0.0656), (0.0004, 0.014, 0.0001), bevel=0)
    tube(black(), (0.074, 0, 0.034), (0.083, 0, 0.034), 0.01, 24)
    cube(black(), (0.085, -0.014, 0.034), (0.003, 0.021, 0.0055), bevel=0.002)
    tube(black(), (0.086, -0.032, 0.034), (0.106, -0.032, 0.034), 0.0065, 20)
    tube(steel(), (-0.062, 0.018, 0.06), (-0.075, 0.018, 0.094), 0.0016, 12)


@item(3, 2, az=-76, el=24)
def laptop():
    g = metal('alu', '#9a9da0', 0.4, 0.15)
    cube(g, (0, 0, 0.008), (0.165, 0.112, 0.008), bevel=0.004, seg=3)
    k = paint('keys', '#1b1c1e', '#3a3a3a', 0.6)
    cube(ink(), (0, 0.025, 0.0163), (0.148, 0.055, 0.0004), bevel=0)
    for j in range(5):
        for i in range(14):
            cube(k, (-0.138 + i * 0.0212, 0.069 - j * 0.0218, 0.0172), (0.0092, 0.0094, 0.0012), bevel=0.0008)
    cube(metal('pad', '#86898c', 0.35, 0.1), (0, -0.07, 0.0162), (0.048, 0.03, 0.0004), bevel=0.0002)
    with made() as L:
        cube(g, (0, 0, 0.108), (0.165, 0.0035, 0.108), bevel=0.003, seg=3)
        cube(ink(), (0, -0.0037, 0.109), (0.159, 0.0004, 0.101), bevel=0)
        cube(glow('screen', '#24425e', 0.7), (0, -0.0043, 0.111), (0.15, 0.0003, 0.09), bevel=0)
        t = glow('t', '#cfe3ee', 1.2)
        for i, w in enumerate((0.09, 0.06, 0.1, 0.045, 0.08)):
            cube(t, (-0.13 + w / 2, -0.0048, 0.165 - i * 0.018), (w / 2, 0.0002, 0.0022), bevel=0)
        cube(glow('t2', '#c9822c', 1.2), (0.08, -0.0048, 0.125), (0.045, 0.0002, 0.045), bevel=0)
    group(L.o, (0, 0.108, 0.014), (-0.32, 0, 0))


@item(2, 3, az=-72, el=14)
def album():
    l = paint('leather', '#5b2f22', '#23100b', 0.55, 0.5, '#94644a', grain=0.9)
    p = paint('pages', '#ddd0ae', '#8b7750', 0.85)
    cube(p, (0.004, 0, 0.115), (0.078, 0.016, 0.107), bevel=0.002)
    for i in range(9):
        cube(ink(), (0.0825, -0.0135 + i * 0.0034, 0.115), (0.0004, 0.0003, 0.106), bevel=0)
    for y in S:
        cube(l, (0, y * 0.0185, 0.115), (0.086, 0.0026, 0.115), bevel=0.0018, seg=2)
    o = lathe(l, [(0, 0), (0.021, 0), (0.021, 0.23), (0, 0.23)], 40)
    o.rotation_euler, o.location, o.scale = (0, -math.pi / 2, 0), (-0.081, 0, 0), (1, 1, 0.45)
    g = metal('gilt', '#c9a04a', 0.3, 0.3)
    for a, b in (((-0.06, 0.012), (0.078, 0.012)), ((0.078, 0.012), (0.078, 0.218)), ((0.078, 0.218), (-0.06, 0.218)), ((-0.06, 0.218), (-0.06, 0.012))):
        tube(g, (a[0], -0.0211, a[1]), (b[0], -0.0211, b[1]), 0.0008, 8)
    words(g, 'Family', (0.009, -0.0215, 0.186), 0.028, bold=0.0005)
    # a snapshot on the cover: hills, sky and a few people, too small to be anyone
    cube(white(), (0.009, -0.0216, 0.105), (0.046, 0.0008, 0.054), (0, 0.04, 0), 0.0003)
    m = Mat('snap')
    z = m.axis('Position', 2)
    hills = m.add(z, m.mul(m.noise(24, 3, stretch=(1, 1, 0.01)), 0.03))
    c = m.mix(m.ramp(hills, 0.12, 0.122), '#5f7a45', '#a9c6d6')
    c = m.mix(m.ramp(z, 0.092, 0.096), '#8a8a4c', c)
    cube(m.done(c, 0.3), (0.009, -0.0226, 0.109), (0.04, 0.0004, 0.043), (0, 0.04, 0), 0)
    for i, (h, col) in enumerate(((0.03, '#7a3b2a'), (0.034, '#2f4a68'), (0.022, '#c9a24a'), (0.031, '#46603a'))):
        x = -0.01 + i * 0.0125
        cube(paint('q', col, dirt=0), (x, -0.0232, 0.074 + h * 0.4), (0.0042, 0.0003, h * 0.42), bevel=0.0002)
        tube(paint('s', '#c79a78', dirt=0), (x, -0.023, 0.074 + h * 0.96), (x, -0.0238, 0.074 + h * 0.96), 0.0034, 16)
    cube(g, (0.082, 0, 0.115), (0.006, 0.0225, 0.012), bevel=0.0015)


# ---- Guns: the shapes from game/guns.js, with better surfaces ----
def gun(name):
    def make():
        d = json.load(open(os.path.join(OUT, 'gun_' + name + '.json')))
        P = np.array(d['P'], F).reshape(-1, 3)
        C, K = np.array(d['C'], F).reshape(-1, 3), np.array(d['K'], F).reshape(-1, 2)[:, 0].round().astype(int)
        C = np.where(C <= 0.04045, C / 12.92, ((C + 0.055) / 1.055) ** 2.4).astype(F)  # written there as they look, not as light
        # there: z along the barrel, y up. Here the muzzle points left
        V = np.stack([-P[:, 2], -P[:, 0], P[:, 1]], 1)
        T = np.arange(len(V)).reshape(-1, 3)
        kind = K[T[:, 0]]
        for k in np.unique(kind):
            t = T[kind == k]
            v = V[t.ravel()]
            me = bpy.data.meshes.new('gun')
            me.from_pydata(v.tolist(), [], np.arange(len(v)).reshape(-1, 3).tolist())
            me.update()
            a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
            a.data.foreach_set('color', np.concatenate([C[t.ravel()], np.ones((len(v), 1), F)], 1).ravel())
            o = link(bpy.data.objects.new('gun', me))
            only(o)
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.mesh.remove_doubles(threshold=2e-5)
            bpy.ops.mesh.normals_make_consistent(inside=False)
            bpy.ops.object.mode_set(mode='OBJECT')
            soft(o, 32)
            m = Mat('gun%d' % k)
            col = m.node('ShaderNodeAttribute', attribute_name='Col').outputs[0]
            n, fine = m.noise(38, 6, 0.65), m.noise(500, 3)
            if k == 0:  # blued or parkerized steel
                c = m.mix(m.mul(m.ramp(n, 0.45, 0.75), 0.3), m.mix(0.22, col, '#a6adb5'), '#17120f')
                c = m.mix(m.mul(m.ramp(m.noise(140, 4, 0.7, (0.3, 3, 3)), 0.62, 0.8), 0.35), c, '#9d9fa0')
                mat = m.done(c, m.ramp(n, 0.3, 0.7, 0.32, 0.5), 0.85, fine, 0.08, 0.0004)
            elif k == 1:
                c = m.mix(m.mul(m.ramp(n, 0.6, 0.85), 0.2), m.mix(0.12, col, '#9aa0a4'), '#77797a')
                mat = m.done(c, m.ramp(n, 0.3, 0.7, 0.5, 0.68), 0, fine, 0.3, 0.0005)
            elif k == 2:
                g = m.noise(26, 8, 0.62, (0.7, 8, 8), 0.6)
                c = m.mix(m.ramp(g, 0.3, 0.7), m.mix(0.35, col, '#c97a3c'), m.mix(0.5, col, '#1c0f07'))
                mat = m.done(c, m.ramp(g, 0.3, 0.7, 0.24, 0.4), 0, g, 0.12, 0.0006)
            elif k == 3:
                mat = m.done(m.mix(m.mul(m.ramp(n, 0.45, 0.75), 0.4), col, '#3a2c1c'), 0.25, 1.0, fine, 0.06, 0.0004)
            elif k == 4:
                mat = m.done('#1c2b45', 0.05, 0.6)
            else:
                mat = m.done(m.mix(0.08, col, '#aaaaaa'), 0.85, 0, fine, 0.6, 0.0008)
            me.materials.append(mat)

    return make


GUNS = {'ak': (6, 2), 'm4': (6, 2), 'rpk': (7, 2), 'pkm': (8, 3), 'm249': (7, 3), 'm110': (7, 2), 'svd': (8, 2), 'ar15': (6, 2), 'rifle': (6, 2), 'shotgun': (6, 2), 'lever': (6, 2), 'pistol': (2, 1)}
for k, (w, h) in GUNS.items():
    ITEMS[k] = (w, h, dict(az=-90, el=6, margin=0.03, light=1.5), gun(k))


@item(6, 2, az=-90, el=4)
def bow():
    # a hunting bow with wheels, lying with its string down
    c = fabric('limb', '#5d6140', '#6d6e4b', [('#3a3324', 0.54), ('#8d835c', 0.6), ('#22221a', 0.64)], weave=2000, rough=0.45, sheen=0, strength=0.05, blot=26)
    b, s = black(), steel()
    # the riser: a handle with a window cut in it
    R = [(-0.25, 0.1), (-0.16, 0.135), (-0.07, 0.12), (-0.04, 0.1), (0.045, 0.1), (0.075, 0.125), (0.16, 0.135), (0.25, 0.1), (0.25, 0.075), (0.16, 0.1), (0.09, 0.085), (0.05, 0.062), (-0.045, 0.062), (-0.08, 0.085), (-0.16, 0.1), (-0.25, 0.075)]
    outline(c, R, 0.013, bevel=0.005, seg=3)
    sack(rubber(), (0.002, 0, 0.08), (0.048, 0.017, 0.021), soft_=0.5, puff=0.05, folds=0.001, scale=60)
    for a in S:
        for y in (-0.01, 0.01):  # split limbs that bend back to the wheels
            strap(c, [(a * 0.21, y, 0.092), (a * 0.3, y, 0.07), (a * 0.38, y, 0.02), (a * 0.425, y, -0.06)], 0.013, 0.009, (0, 1, 0))
        cube(b, (a * 0.225, 0, 0.09), (0.03, 0.019, 0.016), (0, a * 0.25, 0), 0.004)
        wheel = (a * 0.43, 0, -0.075)
        prim('cylinder', b, wheel, (math.pi / 2, 0, 0), vertices=64, radius=0.042, depth=0.008, bevel=0.0015)
        prim('torus', s, wheel, (math.pi / 2, 0, 0), major_radius=0.0425, minor_radius=0.002, major_segments=64, minor_segments=8)
        for q in range(4):
            t = q * math.pi / 2 + 0.5
            tube(ink(), (wheel[0] + 0.022 * math.cos(t), -0.0042, wheel[2] + 0.022 * math.sin(t)), (wheel[0] + 0.022 * math.cos(t), -0.0047, wheel[2] + 0.022 * math.sin(t)), 0.009, 24)
        tube(s, (wheel[0], -0.013, wheel[2]), (wheel[0], 0.013, wheel[2]), 0.005, 16)
    w = paint('string', '#c9b98a', '#5a4d30', 0.8)
    tube(w, (-0.43, 0, -0.117), (0.43, 0, -0.117), 0.0022, 10)
    for d in (0.005, -0.005):
        tube(ink(), (-0.42, d, -0.04), (0.42, d, -0.11), 0.0014, 8)
        tube(ink(), (-0.42, d, -0.11), (0.42, d, -0.04), 0.0014, 8)
    tube(ink(), (-0.035, 0, -0.117), (0.035, 0, -0.117), 0.0032, 10)
    # the sight, the rest for the arrow, and a rod to steady it
    cube(b, (0.11, -0.017, 0.12), (0.008, 0.004, 0.035), bevel=0.0015)
    prim('torus', b, (0.11, -0.017, 0.17), (math.pi / 2, 0, 0), major_radius=0.019, minor_radius=0.0026, major_segments=36, minor_segments=8)
    for i, c_ in enumerate(('#49d06a', '#e0452c', '#e6c12c')):
        tube(glow('pin', c_, 2), (0.108, -0.017, 0.162 + i * 0.008), (0.112, -0.017, 0.162 + i * 0.008), 0.0016, 8)
    cube(b, (0.0, -0.016, 0.108), (0.014, 0.004, 0.008), bevel=0.002)
    tube(b, (0.06, 0, 0.11), (0.075, 0, 0.185), 0.0065, 14)
    tube(rubber(), (0.075, 0, 0.185), (0.079, 0, 0.205), 0.0105, 16)


import itemwear  # noqa: E402  the clothes add themselves

itemwear.add(item)

if __name__ == '__main__':
    OUT = out_dir()
    ARGS = sys.argv[sys.argv.index('--') + 2 :]
    DRAFT = 'draft' in ARGS
    names = [a for a in ARGS if a not in ('draft', 'all')] or list(ITEMS)
    json.dump({k: v[:2] for k, v in ITEMS.items()}, open(os.path.join(OUT, 'sizes.json'), 'w'))
    for k in names:
        fresh()
        for d in (bpy.data.meshes, bpy.data.materials, bpy.data.curves, bpy.data.lights, bpy.data.cameras):
            for x in list(d):
                d.remove(x)
        w, h, view, f = ITEMS[k]
        random.seed(7)
        studio()
        f()
        shoot([o for o in bpy.data.objects if o.type in ('MESH', 'FONT', 'CURVE')], w, h, os.path.join(OUT, k + '.png'), px=(64 if DRAFT else 128) * (2 if w * h < 3 else 1), samples=24 if DRAFT else 128, **view)
        print('DONE', k, flush=True)
