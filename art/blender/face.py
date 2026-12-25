"""A more careful head than the one in people.py, for people who are seen up close: sockets, lids, a nose with nostrils, lips, a jaw, and skin that is not one colour.
people.py uses it for anyone with `face` in WHO, a few small differences from the usual head: jaw, nose, lip, cheek (1 is usual), eye (the colour of the iris), age (0 to 1)."""
from kit import *

EX, EY, EZ = 0.0312, -0.0672, 1.689  # the right eye and, mirrored, the left
BALL = 0.0126
MOUTH = 1.6275


def lids(x):
    """The upper and lower edge of the opening, above and below the middle of the eye."""
    u = np.clip((np.abs(x) - EX) / 0.0142, -1, 1)
    up = 0.0047 * (1 - np.abs(u) ** 2.2) + 0.0008 * u
    return up, 0.0036 * (1 - u * u) - 0.0008 * u


def soft(h, n):
    """Takes the edges off: each point becomes the mean of itself and its neighbours, n times."""
    for _ in range(n):
        for a in range(3):
            q = np.moveaxis(h, a, 0)
            m = q.copy()
            m[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
            h = np.moveaxis(m, 0, a)
    return h


def head(g, q, k):
    """The skin. q: what people.py has made so far. k: this one's differences"""
    lady, folds, noise, S = q.LADY, q.folds, q.noise, (-1, 1)
    jaw, nose, lip, cheek, age = (k.get(n, 0 if n == 'age' else 1) for n in ('jaw', 'nose', 'lip', 'cheek', 'age'))
    if lady:
        jaw, nose, lip = jaw * 0.94, nose * 0.8, lip * 1.15
    h = ball(g, (0, 0.016, 1.716), (0.0725, 0.0895, 0.0825))
    h = smin(h, ball(g, (0, -0.024, 1.732), (0.055, 0.053, 0.047)), 0.03)  # forehead
    h = smin(h, ball(g, (0, -0.026, 1.655), (0.043, 0.052, 0.048)), 0.03)
    for s in S:
        h = smin(h, limb(g, (0.0395 * jaw * s, 0.0, 1.634), (0.0095 * jaw * s, -0.067, 1.5985), 0.0155, 0.0135), 0.022)
        h = smin(h, limb(g, (0.057 * s, -0.012, 1.676), (0.039 * s, -0.056, 1.667), 0.011, (0.0145 if lady else 0.0135) * cheek), 0.024 if lady else 0.02)  # cheekbone
        h = smin(h, ball(g, (0.0325 * s, -0.046, 1.64), (0.02, 0.025, 0.027)), 0.026)
    h = smin(h, ball(g, (0, -0.072, 1.5985), (0.0165 * jaw, 0.013, 0.0125)), 0.02)  # chin
    r = 0.038 if lady else 0.051
    h = smin(h, limb(g, (0, 0.03, 1.44), (0, 0.014, 1.62), r + 0.003, r), 0.022)
    for s in S:
        h = smin(h, limb(g, (0.018 * s, -0.022 if lady else -0.03, 1.47), ((0.047 if lady else 0.055) * s, 0.022, 1.64), 0.009 if lady else 0.012, 0.012), 0.02)  # the cord down the side of the neck
    if not lady:
        h = smin(h, ball(g, (0, -0.045, 1.548), (0.01, 0.009, 0.014)), 0.014)
    ridge = 0.0042 if lady else 0.0085
    for s in S:
        h = smin(h, limb(g, (0.013 * s, -0.0775, 1.7035), (0.047 * s, -0.0605, 1.7085), ridge, ridge * 0.9), 0.014)
        h = smax(h, -ball(g, (0.0305 * s, -0.099, 1.6895), (0.0192, 0.0222, 0.0108)), 0.015)  # sockets
    # nose
    h = smin(h, limb(g, (0, -0.0785, 1.7035), (0, -0.0985, 1.668), 0.0052 * nose, 0.0066 * nose), 0.016)
    h = smin(h, ball(g, (0, -0.1005 - 0.003 * (nose - 1), 1.6635), (0.0084 * nose, 0.0082, 0.0074)), 0.006)
    for s in S:
        h = smin(h, ball(g, (0.0108 * nose * s, -0.0925, 1.6595), (0.0058, 0.0092, 0.006)), 0.0065)
        h = smax(h, -limb(g, (0.006 * nose * s, -0.098, 1.651), (0.0056 * nose * s, -0.0925, 1.6595), 0.0024, 0.0016), 0.0022)
        h = h + 0.0005 * np.exp(-((ball(g, (0.0108 * nose * s, -0.0925, 1.6595), (0.0094, 0.0125, 0.0092)) / 0.0016) ** 2)) * step(1.655, 1.666, g.z)
    # mouth
    ax = np.abs(g.x)
    h = smin(h, ball(g, (0, -0.0645, 1.6305), (0.029, 0.0225, 0.0225)), 0.022)
    w = 0.0198 if lady else 0.0245
    bow = MOUTH + 0.0011 * np.cos(g.x / w * math.pi * 1.6) - 0.0016 * (ax / w) ** 2  # where the lips meet
    face_y = -0.0858 + 9 * g.x**2
    for dz, rz, ry in ((0.0036, 0.0036, 0.0052), (-0.0045, 0.0046, 0.0056)):
        d = np.sqrt(((g.z - bow - dz) / (rz * lip)) ** 2 + ((g.y - face_y + 0.0004) / ry) ** 2 + (ax / w) ** 4) - 1
        h = smin(h, d * 0.0045, 0.003)
    h = h + 0.0016 * np.exp(-(((g.z - bow) / 0.0011) ** 2)) * (ax < w * 1.06) * step(-0.07, -0.08, g.y)
    h = h + 0.0011 * np.exp(-((g.x / 0.0028) ** 2)) * step(1.6345, 1.638, g.z) * step(1.65, 1.646, g.z) * step(-0.08, -0.088, g.y)  # above the lip
    h = h + 0.0016 * np.exp(-(((g.z - 1.6135) / 0.0032) ** 2)) * step(0.02, 0.008, ax) * step(-0.07, -0.08, g.y)
    for s in S:  # from the nose down past the mouth, and under the eye
        h = smax(h, -limb(g, (0.0185 * s, -0.0995, 1.655), (0.0305 * s, -0.0835, 1.625), 0.0012, 0.0008), 0.006 - 0.002 * age)
        h = h + (0.0004 + 0.0012 * age) * np.exp(-((np.sqrt(((g.x - EX * s) / 0.021) ** 2 + ((g.z - EZ - 0.001) / 0.0155) ** 2) - 1) / 0.09) ** 2) * (g.z < EZ - 0.004) * step(-0.05, -0.06, g.y)
    if age:
        for z in (1.729, 1.741, 1.752):
            h = h + 0.0011 * age * np.exp(-(((g.z - z - 0.002 * np.cos(g.x * 90)) / 0.0011) ** 2)) * step(0.04, 0.02, ax) * step(-0.05, -0.07, g.y)
        for s in S:
            fan = np.abs(((np.arctan2(g.z - EZ, ax - 0.04) / 0.32) % 1) - 0.5)
            h = h + 0.0009 * age * step(0.12, 0.0, fan) * step(0.046, 0.05, ax) * step(0.064, 0.056, ax) * step(0.014, 0.008, np.abs(g.z - EZ)) * (g.y < -0.02)
    h = soft(h, round(8e-6 / float(g.x.ravel()[1] - g.x.ravel()[0]) ** 2))
    # lids over the eyeballs, thicker at the edge, with a crease above
    for s in S:
        up, dn = lids(g.x)
        z = g.z - EZ
        out = np.maximum(up - z, 0) * 0 + np.where(z > 0, up - z, z + dn)  # positive in the opening
        b = np.sqrt((g.x - EX * s) ** 2 + (g.y - EY) ** 2 + z**2)
        shell = np.maximum(np.abs(b - BALL - 0.0009) - 0.0012, out * 0.8)
        h = smin(h, np.maximum(shell, g.y - EY), 0.0028)
        h = np.where((b < BALL + 0.0022) & (out > 0) & (g.y < EY), np.maximum(h, 0.0002 + BALL - b + 0.0004), h)
        crease = np.exp(-(((z - up - 0.0036) / 0.0009) ** 2)) * step(0.0185, 0.013, np.abs(g.x - EX * s))
        h = h + 0.0011 * crease * (g.y < EY)
    # ears
    for s in S:
        e = ball(g, (0.0725 * s, 0.017, 1.679), (0.0075, 0.0175, 0.0285), (0.22, 0, 0.3 * s))
        e = smax(e, -ball(g, (0.0798 * s, 0.013, 1.682), (0.0065, 0.0115, 0.019), (0.22, 0, 0.3 * s)), 0.004)
        e = smin(e, ball(g, (0.0705 * s, 0.004, 1.677), (0.004, 0.005, 0.007)), 0.004)
        e = smin(e, limb(g, (0.0785 * s, 0.014, 1.691), (0.077 * s, 0.018, 1.668), 0.0022, 0.0022), 0.004)
        h = smin(h, e, 0.006)
    # hair on the face: a soft edge high on the cheek, bare lips
    beard = k.get('beard', 0)
    edge = 1.6515 - 0.004 * step(0.03, 0.04, ax) + 0.05 * step(-0.05, 0.0, g.y)
    m = step(edge, edge - 0.012, g.z) * step(0.022, 0.0, g.y) * step(1.562, 1.58, g.z)
    lipm = step(1.0, 0.8, np.sqrt((g.x / (w * 1.02)) ** 2 + ((g.z - MOUTH + 0.0008) / (0.0085 * lip)) ** 2))
    m = m * (1 - lipm) * step(1.6525, 1.649, g.z - 0.02 * step(0.016, 0.03, ax))
    if beard > 0.6:
        h = h - beard * m * (0.0016 + 0.003 * noise(g, (0.003, 0.003, 0.01), 14) + 0.002 * noise(g, (0.02, 0.02, 0.02), 15))
    by = 1.7085 + 0.004 * np.sin((ax - 0.012) / 0.038 * 2.2)
    brow = np.exp(-(((g.z - by) / 0.0034) ** 2)) * step(0.011, 0.016, ax) * step(0.052, 0.042, ax) * (g.y < -0.04)
    return h - brow * (0.0008 if lady else 0.0015) * (0.3 + noise(g, (0.0016, 0.004, 0.0016), 16))


def skin(q, k):
    """What the head is painted with."""
    lady, SKIN, FUR = q.LADY, q.SKIN, q.FUR
    beard, lip = k.get('beard', 0), k.get('lip', 1) * (1.25 if lady else 1)
    m = Mat('face')
    z, y, x = m.axis(), m.axis(i=1), m.math('ABSOLUTE', m.axis(i=0))
    sq = lambda v, c, w: m.math('POWER', m.mul(m.add(v, -c), 1 / w), 2)
    spot = lambda cx, cz, wx, wz, a=0.4: m.ramp(m.math('SQRT', m.add(sq(x, cx, wx), sq(z, cz, wz))), 1.0, a)
    c = m.mix(m.ramp(m.noise(38, 5), 0.35, 0.65), SKIN[0], SKIN[1])
    red = '#b0614c'
    for a, s in ((spot(0.04, 1.655, 0.026, 0.02, 0), 0.34), (m.mul(spot(0, 1.662, 0.02, 0.013), m.ramp(y, -0.085, -0.1)), 0.36), (spot(0.078, 1.68, 0.014, 0.036), 0.3), (spot(0, 1.6, 0.02, 0.014, 0), 0.16)):
        c = m.mix(m.mul(a, s), c, red)
    front = m.ramp(y, -0.05, -0.062)
    c = m.mix(m.mul(spot(0.03, 1.683, 0.022, 0.017, 0.2), front, 0.12), c, '#74463f')  # round the eyes
    c = m.mix(m.mul(m.ramp(m.noise(240, 2), 0.62, 0.72), 0.16), c, '#8a4f3a')  # freckles and pores
    # stubble and beard. The noise is drawn out along the hair
    edge = m.add(m.mul(m.ramp(x, 0.03, 0.04), -0.004), m.mul(m.ramp(y, -0.05, 0.0), 0.05))
    b = m.mul(m.ramp(m.add(z, m.mul(edge, -1), m.mul(m.noise(120, 3), 0.012)), 1.659, 1.646), m.ramp(y, 0.022, 0.004), m.ramp(z, 1.558, 1.58))
    lipm = m.ramp(m.math('SQRT', m.add(sq(x, 0, 0.0202 if lady else 0.025), sq(z, MOUTH - 0.0008, 0.0078 * lip))), 1.02, 0.9)
    fur = m.mix(m.ramp(m.noise(260, 2, stretch=(1, 1, 0.25)), 0.35, 0.65), FUR[0], FUR[1])
    b = m.mul(b, m.add(1, m.mul(lipm, -1)))
    if beard:
        c = m.mix(m.mul(b, m.ramp(m.noise(330, 2, stretch=(1, 1, 0.35), seed=8), 0.62 - 0.4 * beard, 0.74 - 0.4 * beard), min(1, 0.55 + 0.4 * beard)), c, fur)
        c = m.mix(m.mul(b, 0.3 * beard), c, FUR[0])
    c = m.mix(m.mul(lipm, m.ramp(y, -0.076, -0.082), 0.62 if lady else 0.5), c, '#9c5148' if lady else '#8f5648')
    c = m.mix(m.mul(m.ramp(m.math('ABSOLUTE', m.add(z, -MOUTH)), 0.0014, 0.0004), m.ramp(x, 0.021 if lady else 0.0255, 0.018 if lady else 0.022), m.ramp(y, -0.076, -0.08), 0.75), c, '#3a1c17')
    # brows, and the shade under the lashes
    by = m.add(1.7085, m.mul(m.math('SINE', m.mul(m.add(x, -0.012), 2.2 / 0.038)), 0.004))
    brow = m.mul(m.ramp(m.math('ABSOLUTE', m.add(z, m.mul(by, -1))), 0.0045 if lady else 0.006, 0.0012), m.ramp(x, 0.053, 0.044), m.ramp(x, 0.0105, 0.016), m.ramp(y, -0.045, -0.055))
    c = m.mix(m.mul(brow, m.ramp(m.noise(420, 2, stretch=(0.4, 1, 1), seed=5), 0.3, 0.5), 0.92), c, FUR[0])
    near = m.math('SQRT', m.add(sq(x, EX, 0.0148), sq(z, EZ + 0.001, 0.0066)))
    c = m.mix(m.mul(m.ramp(m.math('ABSOLUTE', m.add(near, -0.98)), 0.2, 0.03), m.ramp(z, EZ - 0.002, EZ + 0.001), front, 0.85 if lady else 0.6), c, '#241712')
    hair = m.mul(m.ramp(z, 1.63, 1.645), m.ramp(m.add(y, m.mul(m.noise(90, 3), 0.012)), 0.018, 0.05))
    c = m.mix(m.mul(hair, m.ramp(m.noise(260, 2, stretch=(1, 1, 0.3)), 0.25, 0.5), 0.8), c, fur)
    c = m.mix(m.mul(m.ramp(m.noise(9, 5, seed=6), 0.52, 0.75), 0.12), c, '#6b523d')  # dirt
    c = m.mix(m.mul(m.ramp(m.ao(0.008), 0.7, 0.2), 0.35), c, '#48231b')
    return m.done(c, 0.55, 0, m.noise(420, 3), 0.12, 0.0006)


def iris(k):
    m = Mat('eye')
    x, z = m.math('ABSOLUTE', m.axis(i=0)), m.axis()
    d = m.math('SQRT', m.add(m.math('POWER', m.add(x, -EX), 2), m.math('POWER', m.add(z, -EZ - 0.0004), 2)))
    c = m.mix(m.ramp(d, 0.0085, 0.0125), '#b5aaa0', '#94695e')
    col = k.get('eye', '#5b4630')
    c = m.mix(m.ramp(d, 0.0063, 0.0058), c, '#1c1917')
    c = m.mix(m.ramp(d, 0.0057, 0.0050), c, col)
    c = m.mix(m.ramp(d, 0.0027, 0.0023), c, '#0b0a0a')
    # a small light in the eye, because the game has no reflections there
    g = m.math('SQRT', m.add(m.math('POWER', m.add(m.axis(i=0), -0.0022, m.mul(m.math('SIGN', m.axis(i=0)), -EX)), 2), m.math('POWER', m.add(z, -EZ - 0.0026), 2)))
    c = m.mix(m.ramp(g, 0.0012, 0.0008), c, '#e8e6e0')
    c = m.mix(m.mul(m.ramp(z, EZ + 0.0008, EZ + 0.0048), 0.6), c, '#2a1c17')  # the shade of the upper lid
    return m.done(c, 0.2)
