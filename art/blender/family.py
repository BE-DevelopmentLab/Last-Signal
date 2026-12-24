"""What the rest of the family wears in the gear they find, each for their own job, as Brad asked on Dec 24, 2026 ("go for the rest of the family", after Derek in scout.py).
people.py calls wear() while it builds one of them: bradwar, emilywar, jakewar, amandawar, rachelwar. Until they find it they wear their own clothes, as Brad asked for Derek."""
from kit import *
import scout


def flat(q, name, a, b, **k):
    return q.cloth(name, (a, b), **k)


def cross(q, at, r, rot=(0, 0, 0), bones=('chest',)):
    """A white patch with a red cross, on something that faces forward."""
    white, red = q.WHITE, q.cloth('red', ('#8f2a24', '#7d231e'), soil=0.2)
    q.hard(cube(white, at, (r, 0.0018, r), rot, 0.001), list(bones))
    for h in ((r * 0.72, 0.0018, r * 0.24), (r * 0.24, 0.0018, r * 0.72)):
        q.hard(cube(red, (at[0], at[1] - 0.0012, at[2]), h, rot, 0.0005), list(bones))


def med(q, m, g, body):
    """Two big bandage pouches, shears, tourniquets, a red cross."""
    v = w = np.full((1, 1, 1), 9, F)
    for x in (-0.063, 0.063):
        r = (0, 0, x * 2.2)
        p = box(g, (x, -0.172, 1.158), (0.056, 0.034, 0.062), 0.016, r) - 0.005 * q.folds(g, (0.06, 0.06, 0.05), 71)
        v = np.minimum(v, np.minimum(p, box(g, (x, -0.176, 1.205), (0.059, 0.037, 0.024), 0.01, r)))
        w = np.minimum(w, np.maximum(p - 0.004, np.abs(np.abs(g.x - x) - 0.03) - 0.008))
        q.hard(cube(m.black, (x, -0.2135, 1.183), (0.012, 0.003, 0.009), r, 0.002), body)
    cross(q, (-0.036, -0.1845, 1.338), 0.024, (0.1, 0, 0))
    for x, c in ((-0.116, m.rubber), (0.116, m.rubber)):  # tourniquets on the shoulder straps, with orange tabs
        q.hard(tube(c, (x, -0.142, 1.415), (x * 0.9, -0.166, 1.33), 0.0135, 8), body)
        q.hard(tube(m.black, (x, -0.158, 1.405), (x * 0.9, -0.181, 1.342), 0.004, 6), body)
        q.hard(cube(flat(q, 'orange', '#b3622b', '#a05522'), (x, -0.153, 1.42), (0.011, 0.006, 0.009), (0.2, 0, 0), 0.002), body)
    for s in (-1, 1):  # shears
        q.hard(prim('torus', m.black, (0.105 + 0.011 * s, -0.202, 1.238), (math.pi / 2, 0, 0.2), major_radius=0.0105, minor_radius=0.0028, major_segments=10, minor_segments=4), body)
    q.hard(cube(m.steel, (0.105, -0.2, 1.205), (0.006, 0.0025, 0.025), (0, 0, 0.2), 0.001), body)
    return v, w


def tools(q, m, g, body):
    """Screwdrivers, pliers, tape and a lamp."""
    v = w = np.full((1, 1, 1), 9, F)
    p = box(g, (-0.052, -0.166, 1.15), (0.066, 0.026, 0.066), 0.01, (0, 0, -0.1))
    v = np.minimum(v, p - 0.003 * q.folds(g, (0.05, 0.05, 0.05), 71))
    w = np.minimum(w, np.maximum(p - 0.004, np.abs(g.z - 1.125) - 0.011))
    v = np.minimum(v, box(g, (0.07, -0.17, 1.155), (0.044, 0.034, 0.055), 0.013, (0, 0, 0.15)))
    v = np.minimum(v, box(g, (0.07, -0.174, 1.198), (0.047, 0.036, 0.02), 0.008, (0, 0, 0.15)))
    for x, a, b in ((-0.1, '#a88a2c', '#94781f'), (-0.077, '#8c2f26', '#7a261f'), (-0.054, '#a88a2c', '#94781f')):
        c = flat(q, 'grip' + a, a, b, worn='#c9b67a', rough=0.5)
        q.hard(tube(c, (x, -0.172, 1.205), (x, -0.17, 1.268), 0.0085, 8), body)
        q.hard(tube(m.black, (x, -0.17, 1.268), (x, -0.17, 1.274), 0.0065, 8), body)
    for s in (-1, 1):
        q.hard(tube(flat(q, 'gripred', '#8c2f26', '#7a261f', rough=0.5), (-0.02 + 0.005 * s, -0.172, 1.2), (-0.02 + 0.016 * s, -0.174, 1.272), 0.0055, 6), body)
    q.hard(prim('torus', m.black, (0.07, -0.216, 1.16), (math.pi / 2, 0, 0.15), major_radius=0.022, minor_radius=0.0095, major_segments=16, minor_segments=6), body)
    q.hard(tube(m.black, (0.112, -0.15, 1.33), (0.108, -0.152, 1.42), 0.0125, 10), body)  # lamp
    q.hard(tube(m.steel, (0.108, -0.152, 1.42), (0.107, -0.152, 1.436), 0.0165, 10), body)
    return v, w


def books(q, m, g, body):
    """A map case with a notebook in it, pens, a code wheel, one magazine."""
    v = w = np.full((1, 1, 1), 9, F)
    p = box(g, (-0.03, -0.168, 1.155), (0.082, 0.024, 0.07), 0.009, (0, 0, -0.04))
    v = np.minimum(v, p)
    w = np.minimum(w, np.maximum(p - 0.004, np.abs(np.abs(g.x + 0.03) - 0.05) - 0.01))
    v = np.minimum(v, box(g, (0.094, -0.158, 1.16), (0.036, 0.03, 0.062), 0.01, (0, 0, 0.25)))
    q.hard(cube(q.LEATHER, (-0.03, -0.169, 1.2), (0.07, 0.0135, 0.052), (0, 0, -0.04), 0.004), body)
    q.hard(cube(q.WHITE, (-0.03, -0.169, 1.2), (0.067, 0.0105, 0.0535), (0, 0, -0.04), 0.002), body)
    for x, c in ((-0.085, '#2c3f5c'), (-0.072, '#7a2a26')):
        q.hard(tube(flat(q, 'pen' + c, c, c, rough=0.4, soil=0.1), (x, -0.187, 1.2), (x, -0.187, 1.262), 0.0038, 6), body)
    for r, c, y in ((0.031, q.WHITE, 0), (0.021, q.LEATHER, 0.0022), (0.005, m.steel, 0.005)):
        q.hard(tube(c, (0.0, -0.192 - y, 1.142), (0.0, -0.1955 - y, 1.142), r, 20), body)
    q.hard(cube(m.rubber, (0.094, -0.164, 1.228), (0.028, 0.0125, 0.03), (0, 0, 0.25), 0.004), body)
    return v, w


def radios(q, m, g, body):
    """Two handheld radios, a hand microphone on its cord, a pad and a pencil."""
    v = w = np.full((1, 1, 1), 9, F)
    for x in (-0.078, 0.078):
        r = (0, 0, x * 2.2)
        p = box(g, (x, -0.164, 1.145), (0.036, 0.028, 0.055), 0.009, r)
        v = np.minimum(v, p)
        w = np.minimum(w, np.maximum(p - 0.004, np.abs(g.z - 1.15) - 0.011))
        q.hard(cube(m.black, (x, -0.166, 1.205), (0.029, 0.018, 0.062), r, 0.005), body)
        q.hard(cube(m.steel, (x, -0.1845, 1.232), (0.018, 0.0012, 0.012), r, 0.001), body)
        q.hard(tube(m.black, (x - 0.016, -0.164, 1.265), (x - 0.02, -0.158, 1.4), 0.0052, 7, 0.0036), body)
        q.hard(tube(m.black, (x + 0.012, -0.166, 1.265), (x + 0.012, -0.166, 1.279), 0.0065, 9), body)
    p = box(g, (0, -0.164, 1.15), (0.034, 0.018, 0.05), 0.007)
    v = np.minimum(v, p)
    q.hard(cube(q.WHITE, (0, -0.172, 1.19), (0.028, 0.0065, 0.036), bevel=0.001), body)
    q.hard(tube(flat(q, 'pencil', '#b08a2e', '#a07c26', rough=0.5), (0.022, -0.185, 1.17), (0.022, -0.182, 1.25), 0.0034, 6), body)
    q.hard(cube(m.black, (-0.112, -0.152, 1.385), (0.019, 0.014, 0.034), (0.25, 0, -0.2), 0.006), body)  # hand microphone
    q.hard(tube(m.rubber, (-0.114, -0.168, 1.392), (-0.1145, -0.171, 1.391), 0.011, 12), body)
    line = [(-0.112 + 0.006 * math.sin(k * 1.9), -0.155 + 0.02 * k / 24, 1.352 - 0.15 * k / 24) for k in range(25)]  # its curly cord
    line = [(x, y, z + 0.004 * math.cos(k * 1.9)) for k, (x, y, z) in enumerate(line)]
    for a, b in zip(line, line[1:]):
        q.hard(tube(m.rubber, a, b, 0.0028, 4), body)
    return v, w


scout.FRONTS.update(med=med, tools=tools, books=books, radios=radios)


def wear(q):
    """q: what people.py has made so far."""
    S, hard, part = q.S, q.hard, q.part
    if q.NAME == 'bradwar':  # olive and tan, as in the full-detail model of Brad
        m = scout.cloths(q, cord=('#4a5034', '#565c3e'), trim=('#3f4a2c', '#4a5535'), tan=('#8a7552', '#7a6747'))
        scout.cups(q, m, strap=False, band=True)
        scout.carrier(q, m)
        scout.belt(q, m)
        g = Grid((-0.12, -0.14, 1.72), (0.12, 0.14, 1.83), 0.003 if q.FAST else 0.002)
        part(g, np.maximum(ball(g, (0, 0.012, 1.722), (0.0855, 0.1065, 0.0855)), box(g, (0, -0.075, 1.782), (0.032, 0.05, 0.02), 0.004)), 'loop', m.olive, 120, ['head'])  # loop panel on the cap
        for a in S:  # the ruck's straps
            for u, v in (((0.105 * a, 0.12, 1.46), (0.105 * a, 0.02, 1.522)), ((0.105 * a, 0.02, 1.522), (0.105 * a, -0.09, 1.465)), ((0.105 * a, -0.09, 1.465), (0.125 * a, -0.152, 1.33))):
                c, d = (np.array(u) + v) / 2, np.array(v) - u
                hard(cube(q.PACK, tuple(c), (0.026, np.linalg.norm(d) / 2 + 0.008, 0.009), (math.atan2(d[2], d[1]) if d[1] > 0 else math.atan2(-d[2], -d[1]), 0, 0), 0.004), ['chest'])
    elif q.NAME == 'emilywar':
        m = scout.cloths(q, cover=('#59605a', '#666d66', [('#454c49', 0.54), ('#77796b', 0.6)]), cord=('#6e6450', '#7b705a'), trim=('#4a4f4c', '#565b57'))
        scout.helmet(q, m)
        scout.cups(q, m)
        scout.carrier(q, m, 'med', sling=False, radio=False)
        scout.belt(q, m)
        scout.knees(q, m)
        for a in S:
            cross(q, (0.075 * a, -0.088, 1.785), 0.0145, (-0.35, 0, 0.72 * a), ('head',))
    elif q.NAME == 'jakewar':
        m = scout.cloths(q, cord=('#34373a', '#3f4245'), trim=('#26282a', '#303234'), tan=('#7a5a3a', '#694c31'))
        scout.carrier(q, m, 'tools', radio=False)
        scout.knees(q, m, holster=False)
        glass = q.cloth('lens', ('#3b3a33', '#4b4838'), worn='#8a8672', rough=0.25, soil=0.1)
        for a in S:  # goggles pushed up on the cap
            hard(cube(m.rubber, (0.036 * a, -0.098, 1.772), (0.036, 0.013, 0.023), (-0.4, 0, 0.36 * a), 0.01), ['head'])
            hard(cube(glass, (0.037 * a, -0.1105, 1.775), (0.029, 0.004, 0.0165), (-0.4, 0, 0.36 * a), 0.004), ['head'])
            for u, v in (((0.068 * a, -0.075, 1.77), (0.094 * a, 0.0, 1.762)), ((0.094 * a, 0.0, 1.762), (0.075 * a, 0.085, 1.755)), ((0.075 * a, 0.085, 1.755), (0, 0.126, 1.752))):
                c, d = (np.array(u) + v) / 2, np.array(v) - u
                hard(cube(m.black, tuple(c), (np.linalg.norm(d) / 2 + 0.004, 0.0035, 0.01), (0, 0, math.atan2(d[1], d[0])), 0.002), ['head'])
    elif q.NAME == 'amandawar':
        m = scout.cloths(q, cord=('#575a42', '#64674d'), trim=('#44462f', '#4f5138'))
        scout.cups(q, m, strap=False, band=0.01)
        scout.carrier(q, m, 'books', radio=False)
    elif q.NAME == 'rachelwar':
        m = scout.cloths(q, cord=('#6d6146', '#7a6d50'), trim=('#4c4a35', '#57553e'))
        scout.cups(q, m, strap=False, band=0.005)
        scout.carrier(q, m, 'radios', sling=False)
        scout.belt(q, m)
