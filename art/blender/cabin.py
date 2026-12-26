"""The family's cabin in the woods, and what is left of it when it has burned. After the folder: cabin or cabinburned, and fast for a quick draft.
Its windows and doors stand where INSIDE.cabin in game/data.js has them. The front is -y here and +v there."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from house import *

BURNED = 'cabinburned' in sys.argv
W, D, Z0, Z1, RISE, DEEP = 13.0, 8.5, 0.24, 2.72, 2.35, 2.4
X, Y = W / 2, D / 2
STONE = stone()


def logs(a, b, name, char=0.0):
    """Peeled logs gone gray and brown, with checks along them. char: how far they are burnt."""
    m = Mat(name)
    row = m.math('FLOOR', m.add(m.mul(m.axis(), 1 / 0.207), 50))
    tone = m.math('FRACT', m.mul(m.math('SINE', m.mul(row, 12.99)), 437.5))
    side = m.math('GREATER_THAN', m.math('ABSOLUTE', m.axis('Normal', 0)), 0.5)
    long = m.noise(9, 5, 0.7, stretch=(0.12, 1, 1.6), seed=3)
    across = m.noise(9, 5, 0.7, stretch=(1, 0.12, 1.6), seed=4)
    grain = m.mix(side, long, across)
    big = m.noise(0.8, 5, 0.6, seed=1)
    col = m.mix(m.add(m.mul(tone, 0.55), m.mul(m.ramp(big, 0.35, 0.65), 0.45)), a, b)
    col = m.mix(m.mul(m.ramp(grain, 0.52, 0.68), 0.6), col, '#3a2c20')
    col = m.mix(m.mul(m.ramp(grain, 0.42, 0.3), 0.3), col, '#b39d7e')
    col = weather(m, col, 0.1, 0.35)
    if char:
        n = m.add(m.mul(big, 0.8), m.mul(m.noise(4, 6, 0.7, seed=6), 0.35), char)
        col = m.mix(m.ramp(n, 0.5, 0.62), col, m.mix(m.ramp(m.cells(16, (1, 1, 1), 'DISTANCE_TO_EDGE'), 0.03, 0.1), '#4a4643', '#131110'))
    return m.done(col, 0.92, 0, m.add(m.mul(grain, 0.8), m.mul(big, 0.2)), 0.7, 0.012)


def chimney(x, y, top, r=(0.62, 0.45)):
    part(STONE, (x, y, 0.7), (r[0] + 0.22, r[1] + 0.12, 0.85))
    part(STONE, (x, y, top / 2), (r[0], r[1], top / 2))
    part(CONCRETE, (x, y, top + 0.05), (r[0] + 0.08, r[1] + 0.08, 0.06))
    part(DARK, (x, y, top + 0.115), (r[0] * 0.55, r[1] * 0.55, 0.012), bevel=0)


R = 0.112  # half a log
CHIM = (-1.75, Y + 0.42)
if not BURNED:
    LOG, CHINK, END = logs('#6e5a45', '#8a745a', 'log'), simple('chink', '#a8a08e', '#8f8775', 0.95, 12, 0.2), simple('end', '#8d7455', '#6b563f', 0.9, 16, 0.3)
    ROOF, GABLE, POST = tin(0, '#6f7a6c', '#828b7c', 0.03), plank('#77654f', '#5f503e', 0, 0.19, 'gable'), logs('#7a6550', '#957f64', 'post')
    part(STONE, (0, 0, 0.0), (X - 0.02, Y - 0.02, Z0 + 0.02))
    part(CHINK, (0, 0, (Z0 + Z1) / 2), (X - 0.07, Y - 0.07, (Z1 - Z0) / 2), bevel=0)
    n = round((Z1 - Z0) / (R * 1.85))
    for i in range(n):  # the long walls and the short ones cross at the corners, and each pokes out
        z = Z0 + R + i * (Z1 - Z0 - 2 * R) / (n - 1)
        for s in (-1, 1):
            e = 0.26 + SEED.uniform(-0.05, 0.05)
            pole(LOG, (-X - e, s * (Y - 0.06), z), (X + e, s * (Y - 0.06), z), R, 7)
            pole(LOG, (s * (X - 0.06), -Y - e, z + R * 0.9), (s * (X - 0.06), Y + e, z + R * 0.9), R, 7)
    # boards in the gables
    p = [(k * (X - 0.05), y, z) for k in (-1, 1) for y, z in ((-Y + 0.05, Z1 + 0.05), (Y - 0.05, Z1 + 0.05), (0, Z1 + RISE))]
    block(GABLE, p, [(0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2)])
    roof(ROOF, W, D, Z1 + 0.06, RISE, 'x', 0.45, 0.6)
    # the porch: a deck, log posts, its own low roof and rails, with a gap at the steps
    y = -Y - DEEP / 2
    part(DECK, (0, y, Z0 - 0.05), (X - 0.3, DEEP / 2, 0.05))
    part(TRIM, (0, -Y - DEEP + 0.02, Z0 - 0.14), (X - 0.3, 0.025, 0.09))
    slope = math.atan2(0.42, DEEP + 0.3)
    part(ROOF, (0, y - 0.15, Z1 - 0.12), (X + 0.3, (DEEP + 0.75) / 2 / math.cos(slope), 0.03), (slope, 0, 0))
    pole(POST, (-X + 0.1, -Y - DEEP + 0.14, Z1 - 0.5), (X - 0.1, -Y - DEEP + 0.14, Z1 - 0.5), 0.1, 7)
    U = [-X + 0.4, -3.4, -1.15, 1.15, 3.4, X - 0.4]
    for u in U:
        pole(POST, (u, -Y - DEEP + 0.14, -0.1), (u, -Y - DEEP + 0.14, Z1 - 0.52), 0.085, 7)
    for i, (a, b) in enumerate(zip(U, U[1:])):
        if i == 2:
            continue
        for z in (0.38, 0.86):
            pole(POST, (a, -Y - DEEP + 0.14, Z0 + z), (b, -Y - DEEP + 0.14, Z0 + z), 0.045, 5)
    steps(0, -Y - DEEP, Z0, 1.7, 1, DECK)
    door('front', Y + 0.05, 0, Z0, 1.15, 2.05, ('#3f5a4c', '#324a3f'))
    door('back', Y + 0.05, -1.7, Z0, 0.98, 1.98, ('#6b5b48', '#574a3a'))
    for u in (-4.4, -1.5, 1.3, 3.6):
        window('front', Y + 0.05, u, 1.62, 1.05, 1.15, 'curtain' if u != -4.4 else 'glass')
    for u in (-5.3, 3.6):
        window('back', Y + 0.05, -u, 1.62, 1.05, 1.15, 'glass')
    window('left', X + 0.05, 1, 1.62, 1.05, 1.15, 'glass')
    window('right', X + 0.05, -1, 1.62, 1.05, 1.15, 'curtain')
    window('left', X - 0.04, 0, 3.75, 0.7, 0.7, 'glass')
    window('right', X - 0.04, 0, 3.75, 0.7, 0.7, 'glass')
    chimney(*CHIM, 5.75)
    part(CONCRETE, (1.7, Y + 0.5, 0.05), (0.7, 0.45, 0.16))
    # a vent pipe, split wood along the wall, a bench, a lantern by the door and a shovel
    pole(IRON, (4.2, 1.6, 3.6), (4.2, 1.6, 5.0), 0.07)
    for r in range(5):
        for i in range(9 - r % 2):
            x = 2.35 + i * 0.165 + (r % 2) * 0.083
            x += 2.0
            q = Z0 + 0.085 + r * 0.145
            pole(END, (x, -Y - 0.2, q), (x, -Y - 0.6, q), 0.078, 5)
    part(DECK, (-3.0, -Y - 0.45, Z0 + 0.44), (0.75, 0.2, 0.03))
    for k in (-1, 1):
        part(DECK, (-3.0 + k * 0.62, -Y - 0.45, Z0 + 0.21), (0.03, 0.18, 0.21))
    fix(IRON, 'front', Y + 0.05, 0.86, 1.95, 0.1, (0.07, 0.07, 0.11))
    pole(POST, (-5.7, -Y - 0.25, Z0), (-5.85, -Y - 0.14, Z0 + 1.5), 0.02, 5)
    part(IRON, (-5.69, -Y - 0.27, Z0 + 0.17), (0.11, 0.015, 0.16), (0.08, 0, 0))
    finish('cabin', 27, 2.2, single=True, reach=0.16)
else:
    CHAR = logs('#4a3d31', '#5a4a3a', 'charlog', 0.24)
    ASH, SHEET = simple('ash', '#2c2927', '#6d6862', 0.98, 1.6, 0.5, 0.2), tin(0, '#5d534a', '#74665a', 0.2)
    part(STONE, (0, 0, 0.0), (X - 0.02, Y - 0.02, Z0 - 0.05))
    part(ASH, (0, 0, Z0 - 0.02), (X - 0.4, Y - 0.4, 0.05))
    # footings of the walls, as high as CABIN.ruin says, burnt down unevenly
    for x0, x1, y, h in ((-6.5, -1.5, -Y + 0.1, 0.7), (2.7, 6.5, -Y + 0.1, 1.05), (-5.0, 2.0, Y - 0.1, 1.1)):
        for i in range(round(h / 0.2)):
            k = 1 - i / (h / 0.2) * 0.55
            m0, half = (x0 + x1) / 2 + SEED.uniform(-0.3, 0.3), (x1 - x0) / 2 * k
            pole(CHAR, (m0 - half, y, Z0 + 0.1 + i * 0.205), (m0 + half, y, Z0 + 0.1 + i * 0.205), R, 7)
    for x, y0, y1, h in ((-X + 0.1, -3.0, 4.0, 0.9), (X - 0.1, -3.5, 1.5, 0.6)):
        for i in range(round(h / 0.2)):
            k = 1 - i / (h / 0.2) * 0.5
            m0, half = (y0 + y1) / 2 + SEED.uniform(-0.3, 0.3), (y1 - y0) / 2 * k
            pole(CHAR, (x, m0 - half, Z0 + 0.1 + i * 0.205), (x, m0 + half, Z0 + 0.1 + i * 0.205), R, 7)
    # what came down: rafters across each other, and sheets of the roof
    for a, b in (((-4.6, -2.6, 0.35), (-0.8, 1.6, 1.0)), ((-5.6, 1.2, 0.3), (-2.4, -1.4, 0.75)), ((1.2, -3.1, 0.35), (4.6, 0.6, 0.85)), ((4.9, 2.9, 0.3), (1.6, 0.4, 0.95)), ((0.4, 2.7, 0.3), (3.4, 3.3, 0.55)), ((2.0, -1.6, 0.3), (5.8, -1.9, 0.5))):
        pole(CHAR, a, b, 0.09, 6)
    for c, r in (((-3.3, 0.4, 0.62), (0.22, -0.1, 0.5)), ((3.1, -1.1, 0.7), (-0.15, 0.2, -0.4)), ((4.2, 1.9, 0.42), (0.1, 0.08, 1.2)), ((-0.6, -5.4, 0.12), (0.05, 0.03, 0.3))):
        part(SHEET, c, (1.15, 0.75, 0.015), r, bevel=0)
    part(IRON, (-1.75, 3.0, Z0 + 0.45), (0.42, 0.33, 0.45))  # the stove is still there
    pole(IRON, (-1.75, 3.1, Z0 + 0.9), (-1.1, 2.7, Z0 + 1.9), 0.075)
    pole(IRON, (5.4, 1.2, Z0 + 0.5), (5.4, -0.2, Z0 + 0.5), 0.02, 4)
    for y in (1.2, -0.2):
        pole(IRON, (5.4, y, Z0), (5.4, y, Z0 + 0.95), 0.025, 4)
    chimney(*CHIM, 5.55)
    for i in range(7):  # the porch
        x = SEED.uniform(-5.5, 5.5)
        pole(CHAR, (x, -Y - 0.3, 0.12), (x + SEED.uniform(-0.8, 0.8), -Y - SEED.uniform(1.4, 2.4), 0.1), 0.07, 5)
    finish('cabinburned', 25, 1.6, single=True, reach=0.16)
