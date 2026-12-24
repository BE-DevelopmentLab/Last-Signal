"""The six starting people, the scout in his war gear (scout.py), the coalition soldier (foe) and the volunteers (vol...), each from a short description in WHO. They face -y, so the right hand is at -x.
Built with the arms held out, then posed on a skeleton. blender -b --factory-startup -P art/blender/people.py -- <folder> <name>
Add the word fast for a quick draft without baking."""
import os, sys, math

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from types import SimpleNamespace
from mathutils import Matrix

OUT = out_dir()
FAST = 'fast' in sys.argv
fresh()

CAMO = [('#454a33', 0.5), ('#352f24', 0.585), ('#827a60', 0.62)]
WHO = {
    'brad': dict(
        pants=('#46515c', '#535f6b'), jacket=('#4c5140', '#5a5d49'), hat='cap', hatc=('#5a5641', '#666149', CAMO), scarf=('#94866a', '#a3967a'), jeans=True, belt=True, holster=True,
        pack='ruck', packc=('#5d5540', '#4f4936'), rollc=('#4b4f55', '#3f4348'), gun='ar15', gloves=True, beard=1.0, fur=('#5f381f', '#94603a'), skin=('#cb9d83', '#bb876c'), fine=1.3,
        close=dict(jaw=1.07, nose=0.95, beard=1.0, eye='#5d717c', age=0.35),
    ),
    # an emergency room nurse, the medic: quilted vest, and a red trauma bag that can be seen from above
    'emily': dict(
        woman=True, pants=('#3f444a', '#4b5056'), jacket=('#6f7f86', '#7e8d93'), hat=None, hair='bun', fur=('#6d5238', '#8a6b49'), skin=('#c69a7e', '#b5866b'),
        vest=('#2f3d48', '#3a4954'), pack='medic', packc=('#8a2f29', '#752621'), gun='pistol', belt=True, holster=True, cargo=True, armband=True, fine=1.3,
        close=dict(cheek=1.05, eye='#5c6a46', age=0.1),
    ),
    # Brad's brother, the scout: a hunting jacket and jeans, as Brad asked on Dec 24, 2026. Brimmed hat, field glasses, a light pack with snares
    'derek': dict(
        pants=('#34465e', '#435770'), jacket=('#6f6549', '#7d7254', [('#4b5236', 0.5), ('#4a3a28', 0.55), ('#91876a', 0.6), ('#262219', 0.645)]), hat='brim', hatc=('#5f543f', '#6d614a'), wide=1.03,
        fur=('#6f6a62', '#a19b90'), skin=('#c09077', '#ad7a62'), pack='slim', packc=('#5a4a35', '#4b3e2d'), rollc=('#5d6048', '#4e513c'), gun='rifle', gloves=True, glovec=('#6d5334', '#5e472d'),
        glasses2=True, belt=True, jeans=True, hunting=True, snares=True, fine=1.3, close=dict(jaw=1.04, nose=1.06, beard=1.0, eye='#5b6a70', age=0.75),
    ),
    # the same man in the recon suit he finds, as Brad asked on Dec 24, 2026: helmet, mask, leaf hood and cape, plate carrier (scout.py). Until then he is 'derek'
    'scout': dict(
        pants=('#6d6044', '#786a4b', [('#3d4a2d', 0.505), ('#4a3525', 0.545), ('#1b1a17', 0.6)]), jacket=('#6a5d42', '#77694a', [('#545a3a', 0.53), ('#4d3825', 0.57), ('#241f18', 0.63)]),
        hat=None, scarf=('#2a2822', '#35322a', [('#4a4330', 0.6)]), mask=True, fur=('#6f6a62', '#a19b90'), skin=('#c09077', '#ad7a62'), pack='slim', packc=('#5c5138', '#4d442f'),
        rollc=('#4f5139', '#41432f'), gun='rifle', gloves=True, glovec=('#66502f', '#594528'), cargo=True, snares=True, leaves=True, fine=2.6, px=2048,
    ),
    # the cryptographer: wool coat, scarf, a satchel of notebooks
    'amanda': dict(
        woman=True, pants=('#4c4438', '#595044'), jacket=('#64434b', '#724f57'), hat='beanie', hatc=('#4a4f57', '#585d65'), scarf=('#8d8672', '#9b947f'), jeans=True,
        hair='tail', fur=('#2b201b', '#40312a'), skin=('#d0a58c', '#c0917a'), satchel=('#6b4a2d', '#5a3d25'), pack='roll', packc=('#5d5540', '#4f4936'),
        rollc=('#4f5a4a', '#434d3f'), gun='rifle', belt=True, fine=1.3, close=dict(cheek=1.1, lip=1.05, eye='#3f2c1f', age=0.1),
    ),
    # the mechanic: canvas work coat, jeans, tool belt, a coil of wire
    'jake': dict(
        pants=('#46525f', '#54606c'), jacket=('#8a6b42', '#99794d'), hat='beanie', hatc=('#7b4530', '#8a5238'), wide=0.97, jeans=True, beard=0.45,
        fur=('#5e3520', '#7d482c'), skin=('#cb9f86', '#b98a72'), pack='slim', packc=('#474a4c', '#3b3e40'), rollc=('#7a5a3a', '#694c31'), gun='shotgun',
        gloves=True, glovec=('#9b8156', '#86704a'), belt=True, tools=True, coil=True, fine=1.3,
        close=dict(jaw=0.95, nose=1.08, beard=0.45, eye='#5a452e', age=0.15),
    ),
    # sister of Brad and Derek, a teacher, at the radio: hooded jacket, spectacles, headset, a radio on her back
    'rachel': dict(
        woman=True, pants=('#5b5648', '#686254'), jacket=('#35495f', '#42566c'), hat=None, hair='bun', fur=('#4b3626', '#6e523b'), skin=('#c69b81', '#b4866c'),
        spectacles=True, hood=True, headset=True, pack='radio', packc=('#565c45', '#484d39'), gun='pistol', belt=True, holster=True, jeans=True, fine=1.3,
        close=dict(nose=1.05, eye='#5b6f7d', age=0.25),
    ),
    # the ordinary coalition soldier: olive uniform, helmet and goggles, face wrapped, plate vest, a dull red band on the arm
    'foe': dict(
        pants=('#6a6848', '#5f5d40'), jacket=('#716e4c', '#656344'), hat='helmet', hatc=('#5b5a40', '#504f38'), scarf=('#4d4b3a', '#575543'), mask=True,
        plates=('#45453a', '#3b3b31'), pack=None, packc=('#4d4b36', '#434130'), gun='ak', gloves=True, belt=True, cargo=True, armband=('#7e2f28', '#6d2822'),
    ),
    # UN soldier: grey-green, blue helmet and vest, face showing
    'un': dict(
        pants=('#5b6358', '#667062'), jacket=('#6b7466', '#768071'), hat='helmet', hatc=('#4f93cf', '#5b9dd6'), plates=('#3b5f86', '#345577'), scarf=('#6f7a86', '#7b8691'),
        skin=('#8d6248', '#7b523b'), fur=('#241d19', '#352b25'), beard=0.4, pack=None, packc=('#5b5344', '#4d4639'), gun=None, gloves=True, belt=True, cargo=True, px=512,
    ),
    # police: dark blue, cap, black vest
    'police': dict(
        pants=('#2b303a', '#353b46'), jacket=('#33405a', '#3c4a66'), hat='cap', hatc=('#232a36', '#2c3442'), plates=('#26282c', '#2f3236'), skin=('#c0927a', '#ad7f68'),
        fur=('#3a2c21', '#4d3b2d'), beard=0.3, pack=None, packc=('#5b5344', '#4d4639'), gun=None, belt=True, holster=True, jeans=True, px=512,
    ),
    # not a person: every gun not held above, and what marks a soldier's job. The marksman's whole head is here, with a brimmed hat
    'gear': dict(
        pants=('#6a6848', '#5f5d40'), jacket=('#716e4c', '#656344'), hat='brim', hatc=('#8a7b4c', '#79693f'), scarf=('#857648', '#74663c'), mask=True,
        pack=None, packc=('#4d4b36', '#434130'), gun=None, gloves=True,
    ),
    # volunteers, one for each weapon and two without
    'volrifle': dict(
        pants=('#4a535c', '#565f67'), jacket=('#7d6a52', '#6b5a46', [('#54483a', 0.56)]), hat='cap', hatc=('#6a6354', '#5c5648'), jeans=True, beard=1.0,
        fur=('#8a857c', '#b3ada2'), skin=('#bd8f76', '#a97962'), pack='slim', packc=('#5b5344', '#4d4639'), rollc=('#6f6957', '#5f5a4a'), gun='rifle', belt=True, px=512,
    ),
    'volshotgun': dict(
        woman=True, pants=('#564c40', '#62574a'), jacket=('#8b8169', '#7a715c'), hat='beanie', hatc=('#5d6a63', '#4f5b55'), scarf=('#7f7768', '#8d8575'), hair='tail',
        fur=('#4a3525', '#604833'), skin=('#cda188', '#bd8f77'), pack='roll', packc=('#5b5344', '#4d4639'), rollc=('#7a6f5a', '#6a604e'), gun='shotgun', gloves=True, belt=True, px=512,
    ),
    'volpistol': dict(
        pants=('#474b50', '#53575c'), jacket=('#73757a', '#65676c'), hat='cap', hatc=('#454a52', '#50555d'), hood=True, jeans=True, beard=0.35, fur=('#1f1b19', '#332c28'),
        skin=('#7a523c', '#684530'), pack='slim', packc=('#4b4f4a', '#3f433e'), rollc=('#645b4b', '#554d3f'), gun='pistol', belt=True, holster=True, px=512,
    ),
    'volnone': dict(
        pants=('#5a5245', '#665d4f'), jacket=('#77705f', '#696353'), hat='cap', hatc=('#5f5648', '#6b6152'), wide=1.05, beard=0.7, fur=('#4b3a2b', '#644e3a'),
        skin=('#c1937a', '#ae7f68'), pack=None, packc=('#5b5344', '#4d4639'), gun=None, jeans=True, belt=True, px=512,
    ),
    'volnone2': dict(
        woman=True, pants=('#4c5058', '#585c64'), jacket=('#86766c', '#77685f'), hat=None, hair='bun', fur=('#77706a', '#9a938b'), scarf=('#6d7a74', '#7a8781'),
        skin=('#c99d85', '#b98b74'), pack=None, packc=('#5b5344', '#4d4639'), gun=None, jeans=True, px=512,
    ),
}
# the family in the war gear they find (family.py). close, here and above: a careful face (face.py), and what is different about this one
FINE = dict(px=2048, fine=1.7, jeans=False, cargo=True, gloves=True, belt=False, holster=False)
WHO['bradwar'] = {
    **WHO['brad'], **FINE, 'pants': ('#716a4a', '#7d7554', [('#4f5836', 0.51), ('#57432d', 0.56), ('#918767', 0.605), ('#2a241a', 0.65)]),
    'jacket': ('#4a4f35', '#575c40'), 'hatc': ('#565237', '#625e41'), 'packc': ('#8d7650', '#7c6744'), 'rollc': ('#4a5034', '#3f452d', [('#6b6344', 0.56)]), 'glovec': ('#7a6443', '#6b5738'),
}
del WHO['bradwar']['scarf']
WHO['emilywar'] = {
    **WHO['emily'], **FINE, 'vest': None, 'hat': 'war', 'hair': 'tail', 'pants': ('#474d4c', '#535a58', [('#383e3e', 0.55)]), 'jacket': ('#5f7078', '#6c7d85'), 'glovec': ('#3d6b86', '#477a97'),
}
WHO['jakewar'] = {
    **WHO['jake'], **FINE, 'belt': True, 'pants': ('#5b4a35', '#685641'),
}
WHO['amandawar'] = {
    **WHO['amanda'], **FINE, 'belt': True, 'pants': ('#4f4f39', '#5b5b43', [('#3d3f2b', 0.55), ('#6d6a50', 0.61)]), 'glovec': ('#3a3a34', '#45453d'),
}
WHO['rachelwar'] = {
    **WHO['rachel'], **FINE, 'headset': False, 'pants': ('#6a5f49', '#776b53'), 'glovec': ('#5f5138', '#6d5e43'),
}
NAME = next(a for a in sys.argv[sys.argv.index('--') + 2 :] if a in WHO)
C = WHO[NAME]
on = C.get
LADY = on('woman', False)
WIDE = 0.9 if LADY else on('wide', 1.0)  # shoulders and chest
VOX = 0.005 if FAST else 0.0025 if on('leaves') else 0.003
S = (-1, 1)

# ---- Joints ----
HIP, KNEE, ANKLE = (0.095, 0.005, 0.93), (0.105, -0.012, 0.51), (0.11, 0.03, 0.1)
SX = 0.185 * WIDE
SHO, ELB, WRI = (SX, 0.01, 1.435), (SX + 0.2, 0.015, 1.235), (SX + 0.375, -0.01, 1.06)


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


def faded(c, k=0.35):
    v = [int(c[i : i + 2], 16) for i in (1, 3, 5)]
    grey = 0.3 * v[0] + 0.59 * v[1] + 0.11 * v[2]
    return '#' + ''.join(f'{round((q + (grey - q) * k) * 0.94):02x}' for q in v)


def dyed(name, c, **k):
    if NAME not in ('brad', 'bradwar') and not (NAME == 'un' and name in ('cap', 'plates')) and not (name == 'pack' and C['pack'] == 'medic'):
        c = (faded(c[0]), faded(c[1]), *c[2:])
    return cloth(name, c[:2], c[2] if len(c) > 2 else (), **k)


SKIN = on('skin', ('#b98d72', '#a87a60'))
FUR = on('fur', ('#33251b', '#4d3a2b'))
PANTS = dyed('pants', C['pants'], low=0.6)
JACKET = dyed('jacket', C['jacket'], soil=0.3)
RIG = cloth('rig', ('#7a6a4c', '#6a5b41'), worn='#a89a78')
LEATHER = cloth('leather', ('#4f3826', '#5e4430'), worn='#94754f', rough=0.7)
PACK = dyed('pack', C['packc'], worn='#93886a')
ROLL = dyed('roll', on('rollc', ('#4b4f55', '#3f4348')))
SCARF = dyed('scarf', on('scarf', ('#94866a', '#a3967a')) + ([('#6e6049', 0.6)],) if NAME == 'brad' else on('scarf', ('#94866a', '#a3967a')), soil=0.25)
CAP = dyed('cap', on('hatc', ('#555555', '#666666')), soil=0.3)
BOOT = cloth('boot', ('#3a2d22', '#4a392a'), worn='#8a7558', low=0.16, rough=0.75)
GLOVE = cloth('glove', on('glovec', ('#2f2c28', '#3d3833')), worn='#6f675b')
BLACK = cloth('black', ('#212224', '#2b2c2e'), worn='#6a6b6c', rough=0.5, soil=0.2)
STEEL = cloth('steel', ('#77787a', '#8b8b89'), worn='#b0aea8', rough=0.45, soil=0.35)
STOCK = cloth('stock', ('#5a3a24', '#6d482d'), worn='#94704a', rough=0.55, soil=0.15)
WHITE = cloth('white', ('#d6d2c6', '#c6c1b3'), soil=0.2)
SOLE = cloth('sole', ('#1e1b18', '#28231e'), low=0.05)


def hair_mat():
    m = Mat('hair')
    n = m.noise(150, 3, stretch=(1, 1, 0.18))
    c = m.mix(m.ramp(n, 0.35, 0.65), FUR[0], FUR[1])
    return m.done(m.mix(m.mul(m.ramp(m.ao(0.03), 0.8, 0.3), 0.6), c, '#120d0a'), 0.6, 0, n, 0.6, 0.002)


HAIR = hair_mat()


def face():
    m = Mat('face')
    z, y, x = m.axis(), m.axis(i=1), m.math('ABSOLUTE', m.axis(i=0))
    c = m.mix(m.ramp(m.noise(30, 4), 0.35, 0.65), SKIN[0], SKIN[1])
    c = m.mix(m.mul(m.ramp(m.noise(14, 3, seed=2), 0.5, 0.7), 0.3), c, '#a3654f')
    lips = m.mul(m.ramp(m.math('ABSOLUTE', m.add(z, -1.6285)), 0.009, 0.001 if LADY else 0.004), m.ramp(x, 0.024 if LADY else 0.026, 0.008 if LADY else 0.016), m.ramp(y, -0.075, -0.082))
    beard = m.mul(m.ramp(m.add(z, m.mul(m.noise(70, 3), 0.02), m.mul(m.ramp(y, -0.07, 0.0), -0.045)), 1.662, 1.65), m.ramp(y, 0.03, 0.015), m.ramp(z, 1.56, 1.575))
    hair = m.mul(m.ramp(z, 1.62, 1.635), m.ramp(y, 0.012, 0.03))
    fur = m.mix(m.ramp(m.noise(160, 2, stretch=(1, 1, 0.3)), 0.4, 0.6), FUR[0], FUR[1])
    c = m.mix(m.mul(m.math('MAXIMUM', m.mul(beard, on('beard', 0.0)), hair), 0.88), c, fur)
    c = m.mix(m.mul(lips, 0.75), c, '#a8675a' if LADY else '#8d6353')
    brow = m.mul(m.ramp(m.math('ABSOLUTE', m.add(z, -1.7075)), 0.007, 0.003), m.ramp(x, 0.05, 0.045), m.ramp(x, 0.012, 0.016), m.ramp(y, -0.07, -0.08))
    c = m.mix(m.mul(brow, 0.7 if LADY else 0.85), c, FUR[0])
    c = m.mix(m.mul(m.ramp(m.noise(7, 5, seed=6), 0.5, 0.75), 0.15 if LADY else 0.3), c, '#6b523d')
    c = m.mix(m.mul(m.ramp(m.ao(0.02), 0.7, 0.2), 0.6), c, '#3b2219')
    return m.done(c, 0.62, 0, m.noise(180, 3), 0.15, 0.001)


def eye():
    m = Mat('eye')
    x, z = m.math('ABSOLUTE', m.axis(i=0)), m.axis()
    d = m.math('SQRT', m.add(m.math('POWER', m.add(x, -0.031), 2), m.math('POWER', m.add(z, -1.689), 2)))
    return m.done(m.mix(m.ramp(d, 0.0062, 0.0055), '#8f867b', '#2c241d'), 0.25)


def bare_skin():
    m = Mat('skin')
    c = m.mix(m.ramp(m.noise(30, 4), 0.35, 0.65), SKIN[0], SKIN[1])
    return m.done(m.mix(m.mul(m.ramp(m.ao(0.015), 0.8, 0.3), 0.55), c, '#3b2219'), 0.62)


FACE, EYE, BARE = face(), eye(), bare_skin()
CLOSE = on('close')
if CLOSE:
    import face as careful

    q_ = SimpleNamespace(**globals())
    FACE, EYE = careful.skin(q_, CLOSE), careful.iris(CLOSE)
PARTS = []  # dense, light, the bones that may move it


def part(g, d, name, mat, n, bones, piece=None):
    """piece: the name of a separate shape in the finished file, for things that can be taken off"""
    o = g.mesh(d, name, mat)
    more = ('pants', 'jacket', 'boots', 'mask', 'scarf', *(('hair', 'cap', 'pack', 'roll', 'satchel') if on('close') else ()))
    lo = thin(o, int(n * (on('fine', 1) if name in more or name.startswith('hand') else 1)))
    if piece:
        lo.vertex_groups.new(name=piece).add(range(len(lo.data.vertices)), 1.0, 'REPLACE')
    if name == 'head' and on('close'):
        big(lo)
    PARTS.append((o, lo, bones))


def big(lo):
    """Marks what gets a larger share of the picture."""
    lo.vertex_groups.new(name='larger').add(range(len(lo.data.vertices)), 1.0, 'REPLACE')


def hard(o, bones, piece=None):
    lo = copy(o)
    if piece:
        lo.vertex_groups.new(name=piece).add(range(len(lo.data.vertices)), 1.0, 'REPLACE')
    PARTS.append((o, lo, bones))


LEGS = ['pelvis', 'thigh_l', 'thigh_r', 'shin_l', 'shin_r']
ARMS = ['spine', 'chest', 'upperarm_l', 'upperarm_r', 'forearm_l', 'forearm_r']

# ---- Trousers, tucked into the boots ----
g = Grid((-0.26, -0.2, 0.02), (0.26, 0.2, 1.1), VOX)
d = ball(g, (0, 0.012, 0.965), (0.17 if LADY else 0.163, 0.118, 0.13))
JEANS = on('jeans', False)
for s in S:
    leg = limb(g, at(HIP, s), at(KNEE, s), 0.09, 0.068, (1, 1.08, 1))
    if JEANS:  # worn over the boots
        leg = smin(leg, limb(g, at(KNEE, s), (0.111 * s, 0.024, 0.06), 0.067, 0.072, (1, 1.12, 1)), 0.03)
    else:
        leg = smin(leg, limb(g, at(KNEE, s), (0.11 * s, 0.03, 0.2), 0.068, 0.068, (1, 1.08, 1)), 0.03)
        leg = smin(leg, ball(g, (0.11 * s, 0.03, 0.235), (0.079, 0.084, 0.05)), 0.03)
    leg = smin(leg, ball(g, (0.095 * s, 0.045, 0.9), (0.085, 0.085, 0.09)), 0.04)
    d = smin(d, leg, 0.02)
amt = 0.006 + 0.008 * np.exp(-(((g.z - 0.52) / 0.09) ** 2)) + 0.012 * step(0.42, 0.2, g.z) + 0.006 * step(0.78, 0.9, g.z)
d = d - amt * folds(g, (0.12, 0.12, 0.034), 1) + 0.4 * amt
d = np.maximum(d, (0.06 if JEANS else 0.185) - g.z)
for s in S:
    pocket = box(g, (0.186 * s, 0.005, 0.69), (0.022, 0.07, 0.085), 0.014, (0, 0.03 * s, 0))
    flap = box(g, (0.19 * s, 0.005, 0.76), (0.024, 0.075, 0.022), 0.008, (0, 0.03 * s, 0))
    if on('cargo'):
        d = np.minimum(smin(d, pocket, 0.01), flap)
    if not JEANS:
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
class Slim:
    """The same space, squeezed sideways, for a narrower or broader chest."""

    def __init__(s, g, k):
        s.x, s.y, s.z = g.x / k, g.y, g.z


def trunk(g):
    q = Slim(g, WIDE)
    waist = 0.94 if LADY else 1.0
    t = smin(ball(q, (0, 0.0, 1.3), (0.182, 0.115 if LADY else 0.122, 0.2)), ball(q, (0, -0.005, 1.1), (0.162 * waist, 0.118 * (0.9 if LADY else 1), 0.17)), 0.06)
    t = smin(t, limb(q, (-0.15, 0.015, 1.43), (0.15, 0.015, 1.43), 0.066, 0.066), 0.06)
    t = smin(t, limb(q, (-0.06, 0.02, 1.48), (0.06, 0.02, 1.48), 0.06, 0.06), 0.05)
    if LADY:
        t = smin(t, limb(g, (-0.06, -0.06, 1.3), (0.06, -0.06, 1.3), 0.068, 0.068), 0.06)
    hem = np.sqrt((g.x / 1.4) ** 2 + (g.y - 0.008) ** 2) - (0.129 + 0.014 * step(1.0, 0.88, g.z))
    t = smin(t, both(hem, np.abs(g.z - 0.97) - 0.09, 0.02), 0.06 if LADY else 0.04)
    for a in S:  # room for the seat of the trousers
        t = smin(t, ball(g, (0.09 * a, 0.045, 0.91), (0.098, 0.1, 0.1)), 0.03)
    return t


g = Grid((-0.66, -0.24, 0.84), (0.66, 0.22, 1.6), VOX)
torso = trunk(g)
bare = torso  # what the rig and the pack sit on
d = torso - 0.013 * folds(g, (0.13, 0.13, 0.05), 2) * (0.35 + 0.65 * step(1.3, 1.05, g.z)) + 0.004
for s in S:
    arm = smin(limb(g, at(SHO, s), at(ELB, s), 0.07, 0.056), limb(g, at(ELB, s), at(WRI, s), 0.056, 0.042), 0.03)
    along = ((g.x * s - SHO[0]) - (g.z - SHO[2])) * 0.7071  # how far down the sleeve
    bend = 0.005 + 0.009 * np.exp(-(((along - 0.28) / 0.08) ** 2)) + 0.006 * step(0.42, 0.5, along)
    ring = (1 - np.abs(2 * noise(g, (0.05, 0.09, 0.05), 20 + s) - 1)) ** 2
    ring = 0.7 * ring + 0.3 * (0.5 + 0.5 * np.sin(along * 170 + 7 * noise(g, (0.08, 0.06, 0.08), 30 + s))) ** 2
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
if on('hunting'):  # chest pockets with flaps, a row of buttons, a cord collar
    for s in S:
        d = np.minimum(d, np.maximum(torso - 0.019, box(g, (0.09 * s, -0.12, 1.29), (0.05, 0.09, 0.055), 0.01)))
        d = np.minimum(d, np.maximum(torso - 0.024, box(g, (0.09 * s, -0.12, 1.352), (0.053, 0.09, 0.018), 0.006)))
        d = np.minimum(d, np.maximum(torso - 0.025, box(g, (0.1 * s, -0.12, 1.018), (0.056, 0.09, 0.018), 0.006)))
if on('hood'):
    q = np.sqrt((np.sqrt((g.x / 1.25) ** 2 + (g.y - 0.03) ** 2) - 0.085) ** 2 + ((g.z - 1.5 - 0.25 * (0.03 - g.y)) / 1.3) ** 2) - 0.026
    q = smin(q, ball(g, (0, 0.13, 1.44), (0.1, 0.045, 0.085)), 0.04)
    d = np.minimum(d, q - 0.012 * folds(g, (0.07, 0.07, 0.03), 41) + 0.003)
part(g, d, 'jacket', JACKET, 1400, ARMS)
if on('hunting'):
    lapel = np.sqrt((np.sqrt((g.x / 1.06) ** 2 + (g.y - 0.012) ** 2) - 0.083) ** 2 + (np.maximum(np.abs(g.z - 1.528 - 0.12 * g.y) - 0.026, 0)) ** 2) - 0.0135
    lapel = np.maximum(lapel, 0.012 - np.abs(g.x) - 9 * (g.y > 0)) - 0.0008 * np.sin(g.x * 700)
    part(g, lapel, 'lapel', cloth('cord', ('#54402c', '#63503a'), worn='#8a7558'), 420, ['chest', 'neck'])
jacket = PARTS[-1][0]
if on('armband'):
    along = (g.x - SHO[0] - (g.z - SHO[2])) * 0.7071
    part(g, np.maximum(limb(g, SHO, ELB, 0.076, 0.063), np.abs(along - 0.13) - 0.034), 'band', WHITE if NAME.startswith('emily') else dyed('band', C['armband']), 130, ['upperarm_l'])
if on('vest'):  # quilted
    v = bare - 0.023 - 0.011 * np.abs(np.sin(g.z * math.pi / 0.062)) ** 0.6
    v = np.maximum(np.maximum(v, 0.99 - g.z), np.abs(g.x) - 0.15 * WIDE - 0.045 * step(1.3, 1.18, g.z) - 0.06 * step(1.16, 1.06, g.z))
    v = np.maximum(v, 0.012 - np.abs(g.x) - 0.5 * (g.y > 0))
    v = np.maximum(v, g.z - 1.5 - 0.6 * (g.y > 0))
    part(g, v, 'vest', dyed('vest', C['vest'], soil=0.3), 800, ['spine', 'chest'])

# ---- Chest rig, belt and sling ----
if on('rig'):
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
if on('plates'):
    PLATE = dyed('plates', C['plates'], worn='#8a866e')
    ax = np.abs(g.x)
    v = both(np.maximum(bare - 0.038, np.maximum(1.09 - g.z, g.z - 1.4)), ax - 0.138, 0.014)
    v = np.minimum(v, np.maximum(bare - 0.03, np.abs(g.z - 1.155) - 0.055))  # side straps
    v = np.minimum(v, np.maximum(bare - 0.028, np.maximum(np.abs(ax - 0.1) - 0.028, 1.36 - g.z)))
    for x in (-0.088, 0.0, 0.088):
        y = -0.172 + 0.016 * (x / 0.088) ** 2
        v = np.minimum(v, box(g, (x, y, 1.155), (0.037, 0.022, 0.07), 0.01, (0, 0, x * 2.2)))
        v = np.minimum(v, box(g, (x, y - 0.004, 1.21), (0.04, 0.024, 0.02), 0.008, (0, 0, x * 2.2)))
    v = np.minimum(v, box(g, (-0.05, -0.158, 1.33), (0.055, 0.016, 0.03), 0.009, (0.12, 0, -0.1)))
    v = np.minimum(v, box(g, (0, 0.172, 1.25), (0.095, 0.022, 0.09), 0.018))
    part(g, v, 'plates', PLATE, 900, ['spine', 'chest'], 'VEST')
HIPX = 0.19  # where things hang on the belt
if on('belt'):
    b = np.maximum(bare - 0.02, np.abs(g.z - 1.0) - 0.019)
    b = np.minimum(b, box(g, (0, -0.15, 1.0), (0.026, 0.012, 0.024), 0.004))
    if on('tools'):
        for a in S:
            b = np.minimum(b, box(g, (HIPX * a, -0.02, 0.945), (0.026, 0.06, 0.06), 0.012))
        b = np.minimum(b, box(g, (0.1, -0.135, 0.95), (0.045, 0.022, 0.05), 0.012))
    else:
        b = np.minimum(b, box(g, (HIPX - 0.012, -0.03, 0.985), (0.024, 0.045, 0.045), 0.012))
    part(g, b, 'belt', LEATHER, 380 if on('tools') else 260, ['spine'])
if on('tools'):
    hard(tube(STOCK, (-0.205, -0.05, 0.74), (-0.205, -0.045, 0.99), 0.012, 6), ['spine'])  # hammer
    hard(cube(STEEL, (-0.205, -0.045, 1.0), (0.014, 0.055, 0.015), bevel=0.004), ['spine'])
    hard(cube(STEEL, (0.207, -0.04, 1.0), (0.005, 0.012, 0.07), (0.1, 0, 0), 0.002), ['spine'])  # wrench
    hard(cube(STEEL, (0.207, -0.033, 1.07), (0.007, 0.022, 0.016), (0.1, 0, 0), 0.004), ['spine'])
    hard(tube(RIG, (0.207, 0.005, 0.95), (0.207, 0.005, 1.03), 0.011, 6), ['spine'])
if on('holster'):
    hard(cube(LEATHER, (-0.19, 0.0, 0.9), (0.017, 0.04, 0.075), (0, -0.05, 0), 0.01, 1), ['thigh_r'])
if on('glasses2'):  # field glasses on a strap
    for a in S:
        hard(tube(BLACK, (0.032 * a, -0.185, 1.2), (0.034 * a, -0.17, 1.27), 0.027, 10, 0.02), ['chest'])
        hard(tube(BLACK, (0.034 * a, -0.17, 1.27), (0.034 * a, -0.165, 1.295), 0.016, 8), ['chest'])
        hard(tube(LEATHER, (0.05 * a, -0.165, 1.27), (0.075 * a, -0.075, 1.48), 0.006, 4), ['chest'])
    hard(cube(BLACK, (0, -0.176, 1.24), (0.025, 0.012, 0.02), (-0.2, 0, 0), 0.005), ['chest'])
if on('satchel'):
    BAG = dyed('satchel', C['satchel'], worn='#a07d52')
    b = box(g, (0.225, 0.03, 0.99), (0.045, 0.135, 0.1), 0.02, (0, 0.1, 0))
    b = np.minimum(b, box(g, (0.24, 0.028, 1.03), (0.04, 0.14, 0.055), 0.014, (0, 0.1, 0)))
    part(g, b, 'satchel', BAG, 260, ['spine'])
    st = np.maximum(bare - 0.024, np.abs((g.x + 0.0) * 0.78 + (g.z - 1.27) * 0.62) - 0.02)
    part(g, np.maximum(st, 1.03 - g.z), 'strap', BAG, 260, ['spine', 'chest'])
    hard(cube(WHITE, (0.212, 0.05, 1.095), (0.016, 0.085, 0.03), (0, 0.1, 0.03), 0.003), ['spine'])
    hard(cube(SCARF, (0.24, 0.0, 1.09), (0.01, 0.07, 0.03), (0, 0.1, -0.03), 0.003), ['spine'])

# ---- Pack and bedroll ----
g = Grid((-0.27, 0.05, 0.98), (0.27, 0.42, 1.66), VOX)
KIND = C['pack']
LOW = 0.0  # how far down the bedroll sits
if KIND == 'ruck':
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
elif KIND == 'slim':
    p = box(g, (0, 0.185, 1.3), (0.122, 0.066, 0.18), 0.05)
    p = smin(p, box(g, (0, 0.25, 1.23), (0.085, 0.03, 0.075), 0.026), 0.012)
    p = p - 0.011 * folds(g, (0.09, 0.09, 0.06), 9) + 0.004
    p = np.minimum(p, box(g, (0, 0.19, 1.468), (0.126, 0.078, 0.028), 0.024) - 0.005 * folds(g, (0.07, 0.07, 0.07), 10))
    p = np.where(np.abs(np.abs(g.x) - 0.06) < 0.01, p - 0.006, p)
    part(g, p, 'pack', PACK, 640, ['chest'])
    LOW = 0.04
elif KIND == 'medic':
    p = box(g, (0, 0.2, 1.3), (0.155, 0.085, 0.19), 0.045) - 0.006 * folds(g, (0.1, 0.1, 0.08), 9)
    p = np.minimum(p, box(g, (0, 0.285, 1.26), (0.125, 0.03, 0.12), 0.024))
    for a in S:
        p = np.minimum(p, box(g, (0.165 * a, 0.2, 1.26), (0.03, 0.06, 0.1), 0.02))
    p = np.where(np.abs(g.z - 1.42) < 0.004, p + 0.004, p)
    part(g, p, 'pack', PACK, 640, ['chest'])
    # white crosses on the back and on the lid, so she can be told apart from the map camera
    for c, h in (((0, 0.318, 1.27), (0.07, 0.004, 0.022)), ((0, 0.318, 1.27), (0.022, 0.0045, 0.07))):
        hard(cube(WHITE, c, h, bevel=0), ['chest'])
    for h in ((0.055, 0.017, 0.004), (0.017, 0.055, 0.0045)):
        hard(cube(WHITE, (0, 0.2, 1.493), h, bevel=0), ['chest'])
elif KIND == 'radio':
    p = box(g, (0, 0.195, 1.27), (0.14, 0.075, 0.17), 0.02)
    p = np.minimum(p, box(g, (0, 0.195, 1.41), (0.145, 0.08, 0.04), 0.014))
    p = np.minimum(p, box(g, (0.0, 0.28, 1.2), (0.1, 0.022, 0.075), 0.018))
    part(g, p, 'pack', PACK, 520, ['chest'])
    hard(cube(BLACK, (0, 0.195, 1.455), (0.125, 0.062, 0.008), bevel=0.003), ['chest'])
    for a in (-0.085, -0.03, 0.03):
        hard(tube(STEEL, (a, 0.18, 1.46), (a, 0.18, 1.48), 0.014, 8), ['chest'])
    hard(cube(WHITE, (0.085, 0.19, 1.465), (0.026, 0.03, 0.002), bevel=0), ['chest'])
    hard(tube(BLACK, (-0.115, 0.23, 1.45), (-0.115, 0.24, 1.54), 0.012, 6), ['chest'])
    hard(tube(BLACK, (-0.115, 0.24, 1.54), (-0.14, 0.31, 2.1), 0.0055, 4), ['chest'])  # whip aerial
    for i in range(3):
        hard(prim('torus', RIG, (0.165, 0.2, 1.27), (0, math.pi / 2, 0.06 * i), major_radius=0.075 - 0.004 * i, minor_radius=0.009, major_segments=14, minor_segments=4), ['chest'])
    for a in S if not on('close') else ():
        hard(cube(PACK, (0.09 * a, -0.0, 1.5), (0.02, 0.11, 0.008), (0, 0, 0), 0.003), ['chest'])
if KIND not in ('radio', 'medic', None):
    if KIND == 'roll':  # nothing but a blanket roll, slung across
        LOW = 0.2
    r = np.sqrt((g.y - 0.205) ** 2 + (g.z - (1.572 - LOW)) ** 2)
    r = both(r - 0.058 + 0.004 * np.sin(np.arctan2(g.z - (1.572 - LOW), g.y - 0.205) * 3 + r * 160), np.abs(g.x) - 0.2, 0.012) - 0.005 * folds(g, (0.05, 0.1, 0.1), 12)
    r = np.where(np.abs(np.abs(g.x) - 0.1) < 0.011, r + 0.007, r)
    part(g, r, 'roll', ROLL, 260, ['chest'])
for a in S:  # shoulder straps
    if KIND in ('slim', 'medic', 'radio', 'roll') and not on('close'):
        for u, v_ in (((0.1 * a, 0.12, 1.46), (0.1 * a, 0.02, 1.512)), ((0.1 * a, 0.02, 1.512), (0.1 * a, -0.075, 1.46)), ((0.1 * a, -0.075, 1.46), (0.115 * a, -0.125, 1.33))):
            m_, d_ = [(p_ + q_) / 2 for p_, q_ in zip(u, v_)], [q_ - p_ for p_, q_ in zip(u, v_)]
            L_ = math.hypot(d_[1], d_[2])
            hard(cube(PACK if KIND != 'medic' else BLACK, m_, (0.019, L_ / 2 + 0.008, 0.008), (math.atan2(d_[2], d_[1]), 0, 0), 0.003), ['chest'])
if on('coil') or on('snares'):
    y = 0.285 if on('coil') else 0.275
    for i in range(4 if on('coil') else 2):
        hard(
            prim('torus', STEEL if on('snares') else BLACK, (0.02 * i - 0.03, y + 0.012 * i, 1.27 - 0.01 * i), (math.pi / 2, 0, 0.05 * i), major_radius=0.09 - 0.006 * i,
                 minor_radius=0.004 if on('snares') else 0.01, major_segments=14, minor_segments=4),
            ['chest'],
        )

# ---- Head, scarf, cap ----
HEAD = len(PARTS)
g = Grid((-0.14, -0.21, 1.44), (0.14, 0.15, 1.84), 0.003 if FAST else 0.0018)
JAW = 0.047 if LADY else 0.054
h = ball(g, (0, 0.012, 1.705), (0.074, 0.094, 0.1))
h = smin(h, ball(g, (0, -0.028, 1.63), (JAW, 0.06 if LADY else 0.062, 0.056 if LADY else 0.058)), 0.045)
h = smin(h, ball(g, (0, -0.072, 1.6), (0.017 if LADY else 0.026, 0.018 if LADY else 0.02, 0.018)), 0.03)
h = smin(h, limb(g, (0, 0.03, 1.44), (0, 0.012, 1.62), 0.047 if LADY else 0.057, 0.044 if LADY else 0.054), 0.03)
for s in S:
    h = smin(h, ball(g, (0.044 * s, -0.06, 1.664), (0.02, 0.02, 0.017)), 0.025)  # cheeks
    h = smax(h, -ball(g, (0.032 * s, -0.098, 1.69), (0.019, 0.016, 0.0125)), 0.012)
h = smin(h, limb(g, (-0.036, -0.078, 1.709), (0.036, -0.078, 1.709), 0.0055 if LADY else 0.0085, 0.0055 if LADY else 0.0085), 0.016)
h = smin(h, limb(g, (0, -0.084, 1.7), (0, -0.108, 1.662), 0.0055, 0.0085 if LADY else 0.0105), 0.012)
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
h = h - on('beard', 0.0) * furry * (0.004 + 0.006 * noise(g, (0.008, 0.008, 0.016), 14))
if CLOSE:
    g = Grid((-0.14, -0.21, 1.44), (0.14, 0.15, 1.84), 0.002 if FAST else 0.0011)
    h = careful.head(g, SimpleNamespace(**globals()), CLOSE)
part(g, h, 'head', FACE, 4200 if CLOSE else 1300, ['head', 'neck'])
CROWN = PARTS[-1][1]
if CLOSE:
    g = Grid((-0.14, -0.21, 1.44), (0.14, 0.15, 1.84), 0.003 if FAST else 0.0018)
for s in S:
    if CLOSE:
        hard(prim('uv_sphere', EYE, (careful.EX * s, careful.EY, careful.EZ), radius=careful.BALL, segments=14, ring_count=10), ['head'])
        big(PARTS[-1][1])
    else:
        hard(prim('uv_sphere', EYE, (0.031 * s, -0.074, 1.689), radius=0.0128, segments=8, ring_count=6), ['head'])
HAT = C['hat']
if CLOSE and HAT in ('beanie', 'cap', 'brim'):  # no skin under a hat, where it could show through the light one

    import bmesh

    b = bmesh.new()
    b.from_mesh(CROWN.data)
    over = {'beanie': 1.75, 'cap': 1.755, 'brim': 1.765}[HAT]
    bmesh.ops.delete(b, geom=[v for v in b.verts if v.co.z + 0.12 * v.co.y > over], context='VERTS')
    b.to_mesh(CROWN.data)
    b.free()
if HAT == 'cap':
    c = ball(g, (0, 0.012, 1.722), (0.083, 0.104, 0.083))
    c = both(c - 0.003 * folds(g, (0.05, 0.05, 0.05), 15), 1.722 - g.z + 0.12 * (g.y - 0.0) * 0.4, 0.004)
    seam = np.minimum(np.abs(g.x), np.abs(np.abs(g.y - 0.012) - np.abs(g.x) * 0.6))
    c = np.where((seam < 0.002) & (g.z > 1.73), c + 0.0015, c)
    c = np.minimum(c, ball(g, (0, 0.012, 1.805), (0.009, 0.009, 0.005)))
    bz = g.z - (1.727 - 5.5 * g.x**2 + 0.22 * (g.y + 0.08))
    br = both(np.sqrt((g.x / 0.074) ** 2 + ((g.y + 0.075) / 0.095) ** 2) * 0.08 - 0.08, np.abs(bz) - 0.0035, 0.002)
    c = smin(c, np.maximum(br, g.y + 0.03), 0.006)
    part(g, c, 'cap', CAP, 340, ['head'])
elif HAT == 'beanie':
    a = np.arctan2(g.x, g.y - 0.012)
    c = ball(g, (0, 0.018, 1.724), (0.086, 0.108, 0.098)) - 0.0016 * np.sin(a * 44) - 0.004 * folds(g, (0.06, 0.06, 0.03), 15)
    fold = ball(g, (0, 0.016, 1.724), (0.092, 0.113, 0.13)) - 0.0018 * np.sin(a * 44)
    tilt = g.z - 1.728 + 0.12 * g.y
    c = np.minimum(np.maximum(c, -tilt), both(fold, np.abs(tilt - 0.012) - 0.021, 0.005))
    part(g, c, 'cap', CAP, 1500 if CLOSE else 420, ['head'])
elif HAT == 'helmet':
    g2 = Grid((-0.15, -0.17, 1.62), (0.15, 0.19, 1.88), 0.003 if FAST else 0.002)
    ax = np.abs(g2.x)
    c = ball(g2, (0, 0.016, 1.735), (0.106, 0.13, 0.112))
    low = 1.722 - 0.062 * step(-0.045, 0.02, g2.y) + 0.012 * step(0.06, 0.13, g2.y)  # higher over the brow, down over the ears
    c = both(c, low - g2.z, 0.008)
    c = smax(c, -ball(g2, (0, 0.012, 1.70), (0.092, 0.115, 0.1)), 0.004)
    lip = np.maximum(ball(g2, (0, 0.016, 1.735), (0.111, 0.135, 0.117)), np.abs(g2.z - low - 0.006) - 0.006)
    c = np.minimum(c, lip) - 0.0025 * folds(g2, (0.05, 0.05, 0.05), 15)
    part(g2, c, 'cap', CAP, 700, ['head'])
    band = np.maximum(ball(g2, (0, 0.016, 1.735), (0.1115, 0.1355, 0.1175)), np.abs(g2.z - 1.765 - 0.1 * g2.y) - 0.011)
    part(g2, band, 'strap', BLACK, 200, ['head'])
    for a in S:  # goggles pushed up on the helmet
        hard(cube(BLACK, (0.034 * a, -0.112, 1.768), (0.036, 0.016, 0.024), (-0.35, 0, 0.32 * a), 0.01), ['head'])
        hard(cube(SOLE, (0.035 * a, -0.127, 1.77), (0.028, 0.005, 0.016), (-0.35, 0, 0.32 * a), 0.003), ['head'])
        hard(tube(BLACK, (0.088 * a, -0.02, 1.68), (0.03 * a, -0.06, 1.575), 0.005, 4), ['head'])
elif HAT == 'brim':
    g2 = Grid((-0.2, -0.2, 1.68), (0.2, 0.22, 1.86), 0.003 if FAST else 0.002)
    q = np.sqrt((g2.x / 0.95) ** 2 + (g2.y - 0.012) ** 2)
    c = both(ball(g2, (0, 0.014, 1.735), (0.086, 0.107, 0.104)), 1.735 - g2.z, 0.004) - 0.004 * folds(g2, (0.05, 0.05, 0.05), 15)
    c = np.maximum(c, g2.z - 1.83 + 0.011 * np.exp(-((g2.x / 0.025) ** 2)))  # pinched crown
    rim = g2.z - (1.742 - 0.10 * step(0.08, 0.17, q) * q + 0.02 * np.cos(2 * np.arctan2(g2.x, g2.y)) * -1 * step(0.09, 0.17, q))
    c = smin(c, both(q - 0.165, np.abs(rim) - 0.0035, 0.002), 0.008)
    c = np.where((np.abs(g2.z - 1.756) < 0.008) & (q < 0.115), c - 0.002, c)
    part(g2, c, 'cap', CAP, 560, ['head'])
if on('hair'):
    g2 = Grid((-0.12, -0.14, 1.42), (0.12, 0.25, 1.86), 0.003 if FAST else 0.002)
    strand = 0.004 * folds(g2, (0.012, 0.03, 0.12), 51)
    if HAT:
        h2 = np.maximum(ball(g2, (0, 0.02, 1.69), (0.08, 0.1, 0.1)), np.maximum(g2.z - 1.745, 0.012 - g2.y))
        h2 = np.maximum(h2, 1.6 - g2.z)
    else:
        h2 = ball(g2, (0, 0.019, 1.716), (0.0775, 0.1005, 0.1) if CLOSE else (0.083, 0.106, 0.108))
        if CLOSE:  # combed back to the bun, in locks
            h2 = h2 - strand - 0.0035 * folds(g2, (0.016, 0.2, 0.02), 52)
            strand = 0.3 * strand
        line = 1.752 - 1.75 * (g2.y + 0.088) - 0.25 * np.abs(g2.x) + 0.024 * np.exp(-(((g2.x - 0.022) / (0.045 if CLOSE else 0.028)) ** 2))  # the hairline, down in front of the ears
        h2 = np.maximum(h2, np.maximum(line, 1.61) - g2.z)
        h2 = np.where((np.abs(g2.x - 0.022) < 0.0022) & (g2.z > 1.77) & (g2.y < 0.05), h2 + 0.003, h2)  # parting
    if on('hair') == 'short':  # cropped at the back and sides, longer and swept over on top
        h2 = smax(h2, 1.722 - 0.055 * step(0.03, 0.09, g2.y) - g2.z, 0.006)
        h2 = smin(h2, np.maximum(ball(g2, (-0.006, -0.012, 1.774), (0.07, 0.081, 0.047)), 1.757 - g2.z), 0.014)
    elif on('hair') == 'bun':
        h2 = smin(h2, ball(g2, (0, 0.128, 1.755), (0.045, 0.04, 0.042)), 0.012)
    else:
        t0 = 1.67 if HAT else 1.735
        h2 = smin(h2, limb(g2, (0, 0.105, t0), (0, 0.145, t0 - 0.05), 0.022, 0.026), 0.012)
        h2 = smin(h2, limb(g2, (0, 0.145, t0 - 0.05), (0.03, 0.125, t0 - 0.2), 0.027, 0.012), 0.015)
    part(g2, h2 - strand, 'hair', HAIR, 620, ['head'])
if on('spectacles'):
    Y, R_ = (-0.0925, 0.0165) if CLOSE else (-0.104, 0.0185)
    n, w_ = (20, 0.0012) if CLOSE else (12, 0.0022)
    for a in S:
        hard(prim('torus', BLACK, (0.032 * a, Y, 1.688), (math.pi / 2, 0, 0.12 * a), major_radius=R_, minor_radius=w_, major_segments=n, minor_segments=4), ['head'])
        hard(tube(BLACK, ((0.0335 + R_) * a, Y + 0.004, 1.692), (0.078 * a, 0.01, 1.695), w_, 4), ['head'])
    hard(tube(BLACK, (R_ - 0.0325, Y - 0.003, 1.692), (0.0325 - R_, Y - 0.003, 1.692), w_, 4), ['head'])
if on('headset'):
    for a in S:
        hard(tube(BLACK, (0.078 * a, 0.015, 1.685), (0.106 * a, 0.015, 1.685), 0.034, 12, 0.029), ['head'])
        hard(tube(STEEL, (0.105 * a, 0.015, 1.685), (0.109 * a, 0.015, 1.685), 0.02, 10), ['head'])
    top = [(math.sin(t) * 0.098, 0.015, 1.69 + math.cos(t) * 0.137) for t in np.linspace(-math.pi / 2, math.pi / 2, 10)]
    for a, b in zip(top, top[1:]):
        hard(tube(BLACK, a, b, 0.0075, 5), ['head'])
    hard(tube(BLACK, (0.1, 0.0, 1.67), (0.055, -0.1, 1.625), 0.003, 4), ['head'])
    hard(cube(BLACK, (0.045, -0.108, 1.624), (0.011, 0.007, 0.007), bevel=0.002), ['head'])
if on('mask'):  # cloth pulled up over the nose
    q = np.sqrt((g.x / 0.074) ** 2 + ((g.y + 0.002) / 0.1) ** 2) * 0.08 - 0.08
    q = smin(q, ball(g, (0, -0.075, 1.645), (0.032, 0.043, 0.045)), 0.02)
    for a in S:  # over the cheekbones
        q = smin(q, ball(g, (0.044 * a, -0.055, 1.655), (0.028, 0.032, 0.032)), 0.02)
    q = both(q, np.maximum(1.52 - g.z, g.z - 1.676), 0.006) - 0.006 * folds(g, (0.06, 0.06, 0.022), 61)
    part(g, q, 'mask', SCARF, 420, ['head', 'neck'])
if on('scarf'):
    k = np.sqrt((np.sqrt((g.x / 1.02) ** 2 + (g.y - 0.014 + 0.1 * (g.z - 1.52)) ** 2) - 0.073) ** 2 + ((g.z - 1.527 + 0.18 * g.y) / 1.25) ** 2) - 0.026
    k = smin(k, ball(g, (0.01, -0.085, 1.5), (0.055, 0.028, 0.05)), 0.03)
    k = k - 0.013 * folds(g, (0.09, 0.09, 0.02), 16) + 0.004
    part(g, k, 'scarf', SCARF, 340, ['neck', 'chest'])

HEAD = PARTS[HEAD:]

# ---- Gloved hands, fingers curled to grip ----
for s, side in zip(S, 'rl'):
    x0, x1 = (WRI[0] - 0.04) * s, (WRI[0] + 0.16) * s
    g = Grid((min(x0, x1), -0.09, 0.9), (max(x0, x1), 0.07, 1.1), 0.0025)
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
    part(g, h, 'hand_' + side, GLOVE if on('gloves') else BARE, 320, ['hand_' + side])

# ---- What they carry. Muzzle toward -y ----
GUN = C['gun']
GX, GZ = (-0.02, 1.43) if GUN == 'pistol' else (-0.088 * (0.95 if LADY else 1), 1.405)
gun = []


def bar(c, h, rot=(0, 0, 0), b=0.004, mat=BLACK):
    gun.append(cube(mat, (GX + c[0], c[1], GZ + c[2]), h, rot, b, 1))


def rod(y0, y1, r, z=0.0, n=10, mat=BLACK, r2=None):
    gun.append(tube(mat, (GX, y0, GZ + z), (GX, y1, GZ + z), r, n, r2))


if GUN == 'ar15':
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
elif GUN == 'ak':
    bar((0, -0.085, -0.045), (0.015, 0.008, 0.055), b=0.004)
    bar((0, -0.175, -0.034), (0.0155, 0.09, 0.034), (0.13, 0, 0), 0.01, STOCK)
    bar((0, -0.375, 0.0), (0.0165, 0.1, 0.022), b=0.005)
    bar((0, -0.37, 0.024), (0.0135, 0.09, 0.01), b=0.007)
    bar((0, -0.325, -0.075), (0.0125, 0.016, 0.045), (-0.35, 0, 0), 0.006, STOCK)
    bar((0, -0.358, -0.05), (0.004, 0.028, 0.003), b=0)
    for i, (y, z, t) in enumerate(((-0.425, -0.05, 0.12), (-0.437, -0.098, 0.34), (-0.46, -0.142, 0.56))):
        bar((0, y, z), (0.0115, 0.028, 0.033), (-t, 0, 0), 0.004)
    bar((0, -0.555, -0.006), (0.019, 0.08, 0.018), b=0.008, mat=STOCK)
    bar((0, -0.55, 0.024), (0.013, 0.068, 0.012), b=0.007, mat=STOCK)
    rod(-0.61, -0.69, 0.0085, 0.022, 8)
    bar((0, -0.69, 0.012), (0.007, 0.012, 0.018), b=0.002)
    rod(-0.47, -0.9, 0.0085, 0.0, 8)
    rod(-0.885, -0.93, 0.012, 0.0, 8)
    bar((0, -0.86, 0.024), (0.004, 0.009, 0.026), b=0.002)
    bar((0, -0.49, 0.04), (0.008, 0.02, 0.006), (-0.1, 0, 0), 0.002)
elif GUN == 'pistol':
    bar((0, -0.5, 0.0), (0.0135, 0.092, 0.0165), b=0.004)
    bar((0, -0.49, -0.024), (0.0125, 0.075, 0.011), b=0.003)
    bar((0, -0.425, -0.075), (0.014, 0.023, 0.052), (-0.2, 0, 0), 0.006, STOCK)
    bar((0, -0.468, -0.05), (0.004, 0.022, 0.003), b=0)
    rod(-0.59, -0.6, 0.007, 0.004, 8)
    bar((0, -0.58, 0.019), (0.002, 0.005, 0.004), b=0)
elif GUN:  # hunting rifle and pump shotgun: a wooden stock with a straight grip
    PUMP = GUN == 'shotgun'
    bar((0, -0.09, -0.045), (0.017, 0.012, 0.06), b=0.005, mat=BLACK)
    bar((0, -0.16, -0.04), (0.017, 0.065, 0.045), (0.16, 0, 0), 0.014, STOCK)
    bar((0, -0.255, -0.022), (0.0165, 0.055, 0.02), (0.18, 0, 0), 0.01, STOCK)
    bar((0, -0.375, 0.0), (0.017, 0.085, 0.022), b=0.007)
    bar((0, -0.33, -0.036), (0.004, 0.03, 0.003), b=0)
    if PUMP:
        bar((0, -0.555, -0.014), (0.022, 0.085, 0.022), b=0.009, mat=STOCK)
        for y in (-0.5, -0.53, -0.56, -0.59):
            bar((0, y, -0.014), (0.0235, 0.005, 0.0235), b=0, mat=LEATHER)
        rod(-0.45, -0.96, 0.0115, 0.008, 8)
        rod(-0.45, -0.88, 0.0115, -0.018, 8)
        bar((0, -0.95, 0.023), (0.002, 0.004, 0.005), b=0, mat=STEEL)
    else:
        bar((0, -0.53, -0.012), (0.018, 0.125, 0.02), b=0.009, mat=STOCK)
        rod(-0.45, -1.06, 0.0115, 0.008, 8, BLACK, 0.008)
        rod(-0.27, -0.33, 0.021, 0.06, 10)
        rod(-0.33, -0.5, 0.0145, 0.06, 10)
        rod(-0.5, -0.56, 0.025, 0.06, 10)
        for y in (-0.36, -0.46):
            bar((0, y, 0.037), (0.008, 0.01, 0.02), b=0)
        gun.append(tube(STEEL, (GX - 0.01, -0.32, GZ + 0.01), (GX - 0.05, -0.31, GZ - 0.015), 0.005, 5))
        gun.append(prim('uv_sphere', BLACK, (GX - 0.052, -0.31, GZ - 0.016), radius=0.009, segments=6, ring_count=4))

# ---- Guns and gear that anyone can be given ----
ASIDE = {}  # each piece is painted on its own patch of ground, so that they do not shade one another
STILL = ['RPK', 'PKM', 'M249', 'M4', 'M110', 'SVD', 'DSHK', 'M2']
if NAME.endswith('war'):
    import family

    family.wear(SimpleNamespace(**globals()))
if on('leaves'):
    import scout

    scout.wear(SimpleNamespace(**globals()))
    jacket = copy(jacket, 'jacket_kept')  # the leaves are put on after the pictures are painted
    jacket.hide_render = True
if NAME == 'gear':
    for hi, lo, _ in PARTS:
        if not any(lo is q[1] for q in HEAD):
            bpy.data.objects.remove(hi)
            bpy.data.objects.remove(lo)
    PARTS[:] = HEAD
    for _, lo, _ in PARTS:
        lo.vertex_groups.new(name='SNIPER').add(range(len(lo.data.vertices)), 1.0, 'REPLACE')
    BRASS = cloth('brass', ('#8d7236', '#a3863f'), worn='#cdb26a', rough=0.45, soil=0.2)
    RED = cloth('red', ('#a5342c', '#932c25'), soil=0.15)
    PALE = cloth('pale', ('#d9cfa4', '#cbc195'), soil=0.2)
    GX, GZ = -0.088, 1.405

    def grip(y=-0.325, mat=BLACK):
        bar((0, y, -0.066), (0.0125, 0.016, 0.053), (-0.35, 0, 0), 0.006, mat)
        bar((0, y - 0.033, -0.05), (0.004, 0.028, 0.003), b=0)

    def butt(mat, h=0.034):
        bar((0, -0.085, -0.045), (0.015, 0.008, 0.055), b=0.004)
        bar((0, -0.185, -0.032), (0.0155, 0.102, h), (0.13, 0, 0), 0.01, mat)

    def legs(y, n=0.26):  # folded under the barrel
        for a in S:
            gun.append(tube(BLACK, (GX + 0.012 * a, y, GZ - 0.02), (GX + 0.022 * a, y + n, GZ - 0.035), 0.0065, 5))

    def scope(y0, y1, z=0.062):
        rod(y0, y1, 0.0145, z, 10)
        rod(y1, y1 - 0.06, 0.022, z, 10)
        rod(y0 + 0.05, y0, 0.019, z, 10)
        for y in (y0 - 0.03, y1 + 0.03):
            bar((0, y, z - 0.024), (0.008, 0.01, 0.018), b=0)

    def m4():
        rod(-0.12, -0.3, 0.014, -0.004)
        bar((0, -0.135, -0.022), (0.016, 0.055, 0.032), (0.12, 0, 0), 0.008)
        bar((0, -0.385, 0.002), (0.0165, 0.1, 0.024), b=0.006)
        grip()
        bar((0, -0.43, -0.09), (0.0105, 0.03, 0.078), (0.16, 0, 0), 0.004)
        bar((0, -0.575, 0.0), (0.02, 0.095, 0.021), b=0.006)
        for x in (-0.021, 0.021):
            bar((x, -0.575, 0.0), (0.003, 0.09, 0.008), b=0)
        rod(-0.66, -0.83, 0.0085, 0, 8)
        rod(-0.82, -0.865, 0.012, 0, 8)
        bar((0, -0.4, 0.045), (0.016, 0.035, 0.02), b=0.006)

    def rpk():
        butt(STOCK, 0.042)
        bar((0, -0.375, 0.0), (0.0175, 0.1, 0.024), b=0.005)
        grip(mat=STOCK)
        gun.append(tube(BLACK, (GX - 0.024, -0.44, GZ - 0.09), (GX + 0.024, -0.44, GZ - 0.09), 0.06, 16))
        bar((0, -0.43, -0.035), (0.011, 0.024, 0.02), b=0.003)
        bar((0, -0.555, -0.006), (0.0195, 0.08, 0.02), b=0.008, mat=STOCK)
        bar((0, -0.55, 0.025), (0.013, 0.068, 0.012), b=0.007, mat=STOCK)
        rod(-0.62, -1.03, 0.0105, 0, 8)
        rod(-0.61, -0.72, 0.0085, 0.022, 8)
        bar((0, -0.98, 0.024), (0.004, 0.009, 0.026), b=0.002)
        legs(-0.95)

    def pkm():
        butt(STOCK, 0.05)
        bar((0, -0.4, 0.0), (0.024, 0.13, 0.034), b=0.006)
        bar((0, -0.4, 0.04), (0.028, 0.1, 0.01), b=0.004)
        grip()
        bar((0.012, -0.43, -0.095), (0.045, 0.07, 0.055), b=0.008, mat=RIG)  # belt box
        gun.append(cube(BRASS, (GX + 0.045, -0.42, GZ - 0.02), (0.012, 0.02, 0.04), (0, 0.4, 0), 0.002, 1))
        bar((0, -0.575, -0.012), (0.018, 0.05, 0.016), b=0.004)
        rod(-0.53, -1.06, 0.014, 0.008, 8)
        rod(-0.53, -0.86, 0.0095, -0.022, 8)
        rod(-1.05, -1.1, 0.018, 0.008, 8, BLACK, 0.012)
        bar((0, -0.6, 0.06), (0.007, 0.055, 0.007), b=0.003, mat=STOCK)
        bar((0, -0.55, 0.04), (0.005, 0.006, 0.022), b=0)
        bar((0, -1.02, 0.034), (0.004, 0.008, 0.022), b=0.002)
        legs(-0.88)

    def m249():
        bar((0, -0.09, -0.03), (0.016, 0.012, 0.062), b=0.005)
        bar((0, -0.18, -0.022), (0.0155, 0.09, 0.04), (0.1, 0, 0), 0.012)
        bar((0, -0.385, 0.0), (0.024, 0.125, 0.032), b=0.006)
        bar((0, -0.37, 0.038), (0.027, 0.09, 0.01), b=0.004)
        grip()
        bar((0.008, -0.44, -0.1), (0.05, 0.06, 0.06), b=0.012, mat=PACK)
        gun.append(cube(BRASS, (GX + 0.045, -0.42, GZ - 0.018), (0.012, 0.02, 0.036), (0, 0.4, 0), 0.002, 1))
        bar((0, -0.58, -0.008), (0.024, 0.075, 0.022), b=0.008)
        rod(-0.5, -0.95, 0.0125, 0.008, 8)
        rod(-0.94, -0.99, 0.0155, 0.008, 8)
        bar((0.0, -0.57, 0.058), (0.007, 0.05, 0.007), b=0.003)
        bar((0, -0.9, 0.034), (0.004, 0.008, 0.022), b=0.002)
        legs(-0.82)

    def svd():
        bar((0, -0.085, -0.045), (0.015, 0.008, 0.055), b=0.004)
        bar((0, -0.18, -0.012), (0.014, 0.09, 0.012), (0.1, 0, 0), 0.006, STOCK)
        bar((0, -0.165, -0.075), (0.014, 0.075, 0.012), (0.18, 0, 0), 0.006, STOCK)
        bar((0, -0.38, 0.0), (0.0165, 0.11, 0.022), b=0.005)
        grip(mat=STOCK)
        bar((0, -0.43, -0.06), (0.0115, 0.032, 0.036), (-0.08, 0, 0), 0.004)
        bar((0, -0.57, 0.004), (0.019, 0.085, 0.022), b=0.008, mat=STOCK)
        rod(-0.62, -1.06, 0.0085, 0.004, 8)
        rod(-1.05, -1.11, 0.0115, 0.004, 8)
        rod(-0.65, -0.78, 0.008, 0.024, 8)
        bar((0, -1.0, 0.026), (0.004, 0.008, 0.022), b=0.002)
        scope(-0.29, -0.44)

    def m110():
        bar((0, -0.09, -0.03), (0.016, 0.012, 0.056), b=0.005)
        rod(-0.2, -0.3, 0.013, -0.004)
        bar((0, -0.17, -0.014), (0.016, 0.08, 0.026), (0.05, 0, 0), 0.008, RIG)
        bar((0, -0.385, 0.002), (0.018, 0.105, 0.026), b=0.006, mat=RIG)
        grip(mat=RIG)
        bar((0, -0.435, -0.07), (0.0125, 0.036, 0.044), (0.06, 0, 0), 0.004, RIG)
        bar((0, -0.61, 0.0), (0.02, 0.125, 0.021), b=0.006, mat=RIG)
        rod(-0.73, -0.87, 0.0095, 0, 8)
        rod(-0.86, -1.06, 0.018, 0, 10)
        scope(-0.3, -0.46)
        legs(-0.76, 0.2)

    def heavy(m2):
        global GX, GZ
        GX, GZ = -0.02, 1.4  # two upright grips where both hands meet, and three legs to the ground
        for x in (-0.035, 0.035):
            gun.append(tube(STOCK, (GX + x, -0.43, GZ - 0.09), (GX + x, -0.43, GZ + 0.03), 0.013, 8))
        bar((0, -0.455, -0.03), (0.05, 0.012, 0.065), b=0.004)
        bar((0, -0.7, -0.02), (0.045 if m2 else 0.04, 0.24, 0.055), b=0.006)
        bar((0.115, -0.66, -0.05), (0.06, 0.09, 0.075), b=0.006, mat=PACK)
        gun.append(cube(BRASS, (GX + 0.06, -0.66, GZ + 0.03), (0.035, 0.05, 0.01), (0, 0.3, 0), 0.002, 1))
        rod(-0.93, -1.15, 0.032 if m2 else 0.026, 0, 10)
        rod(-1.15, -1.68, 0.018, 0, 10)
        if m2:
            rod(-1.62, -1.68, 0.025, 0, 10)
        else:
            for i in range(9):
                rod(-1.0 - i * 0.045, -1.012 - i * 0.045, 0.034, 0, 10)
            rod(-1.64, -1.74, 0.036, 0, 10)
        bar((0, -1.55, 0.04), (0.005, 0.01, 0.03), b=0.002)
        bar((0, -0.72, -0.11), (0.035, 0.05, 0.04), b=0.006)
        for a in (0.0, 2.25, -2.25):
            gun.append(tube(BLACK, (GX, -0.72, GZ - 0.13), (GX + math.sin(a) * 0.5, -0.72 - math.cos(a) * 0.6, 0.02), 0.02, 6))
            gun.append(cube(BLACK, (GX + math.sin(a) * 0.5, -0.72 - math.cos(a) * 0.6, 0.015), (0.035, 0.05, 0.012), (0, 0, -a), 0.003, 1))

    for name, make in dict(M4=m4, RPK=rpk, PKM=pkm, M249=m249, SVD=svd, M110=m110, DSHK=lambda: heavy(False), M2=lambda: heavy(True)).items():
        gun = []
        GX, GZ = -0.088, 1.405
        make()
        for o in gun:
            hard(o, None, name)
    gun = []
    BACK = ['chest']
    # the radio operator's set, with a whip aerial
    hard(cube(PACK, (0, 0.262, 1.27), (0.125, 0.062, 0.165), bevel=0.012), BACK, 'SET')
    hard(cube(BLACK, (0, 0.262, 1.443), (0.112, 0.052, 0.01), bevel=0.003), BACK, 'SET')
    hard(cube(PACK, (0, 0.335, 1.2), (0.085, 0.016, 0.065), bevel=0.008), BACK, 'SET')
    for x in (-0.07, -0.02, 0.03):
        hard(tube(STEEL, (x, 0.25, 1.45), (x, 0.25, 1.47), 0.013, 8), BACK, 'SET')
    hard(tube(BLACK, (0.095, 0.29, 1.44), (0.095, 0.3, 1.53), 0.011, 6), BACK, 'SET')
    hard(tube(BLACK, (0.095, 0.3, 1.53), (0.12, 0.38, 2.15), 0.0055, 4), BACK, 'SET')
    # the machine gunner's belt of rounds, over the vest
    g = Grid((-0.26, -0.26, 0.95), (0.26, 0.26, 1.6), VOX)
    q = trunk(g)
    slant = g.x * 0.76 - (g.z - 1.27) * 0.65
    along = g.x * 0.65 + g.z * 0.76
    d = np.maximum(q - 0.068 - 0.006 * np.sin(along * 330), np.abs(slant) - 0.034)
    d = np.maximum(np.maximum(d, 0.05 - q), 1.08 - g.z)
    part(g, d, 'rounds', BRASS, 420, BACK, 'ROUNDS')
    # the squad leader's pale helmet band, map case and pistol
    g = Grid((-0.15, -0.17, 1.62), (0.15, 0.19, 1.88), 0.002)
    c = ball(g, (0, 0.016, 1.735), (0.1125, 0.1365, 0.1185))
    part(g, np.maximum(c, np.abs(g.z - 1.796 - 0.1 * g.y) - 0.012), 'band', PALE, 160, ['head'], 'BAND')
    hard(cube(LEATHER, (0.222, 0.03, 0.93), (0.022, 0.085, 0.1), (0, -0.05, 0), 0.01), ['spine'], 'MAPS')
    hard(cube(PALE, (0.243, 0.03, 0.915), (0.003, 0.06, 0.06), (0, -0.05, 0), 0), ['spine'], 'MAPS')
    hard(cube(BLACK, (-0.205, 0.0, 0.9), (0.017, 0.04, 0.075), (0, -0.05, 0), 0.01), ['spine'], 'MAPS')
    # the medic's bag and arm band
    hard(cube(PACK, (0, 0.262, 1.26), (0.14, 0.065, 0.15), bevel=0.02), BACK, 'CROSS')
    hard(cube(WHITE, (0, 0.33, 1.27), (0.085, 0.004, 0.085), bevel=0), BACK, 'CROSS')
    hard(cube(WHITE, (0, 0.262, 1.412), (0.075, 0.05, 0.004), bevel=0), BACK, 'CROSS')
    for h in ((0.062, 0.005, 0.02), (0.02, 0.0055, 0.062)):
        hard(cube(RED, (0, 0.332, 1.27), h, bevel=0), BACK, 'CROSS')
    for h in ((0.044, 0.014, 0.005), (0.014, 0.044, 0.0055)):
        hard(cube(RED, (0, 0.262, 1.413), h, bevel=0), BACK, 'CROSS')
    g = Grid((-0.45, -0.12, 1.15), (-0.12, 0.13, 1.55), VOX)
    along = (-g.x - SHO[0] - (g.z - SHO[2])) * 0.7071
    part(g, np.maximum(limb(g, at(SHO, -1), at(ELB, -1), 0.077, 0.064), np.abs(along - 0.13) - 0.04), 'band', WHITE, 130, ['upperarm_r'], 'CROSS')
    for i, name in enumerate(STILL + ['SET', 'ROUNDS', 'BAND', 'MAPS', 'CROSS']):
        ASIDE[name] = 3.0 * (i + 1)

dense = [p[0] for p in PARTS]
light = [p[1] for p in PARTS]
rifle_hi, rifle = (join([copy(o) for o in gun], 'rifle_dense'), join(gun, 'rifle')) if gun else (None, None)

# ---- Skeleton ----
A = bpy.data.armatures.new(NAME + '_rig')
rig = link(bpy.data.objects.new(NAME + '_rig', A))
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


def bind(o, bones, which=None):
    """Each point follows the nearest bones, blending across the joints. which: only these points"""
    n = len(o.data.vertices)
    co = np.empty(n * 3, F)
    o.data.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3) @ np.array(o.matrix_world.to_3x3()).T + np.array(o.matrix_world.translation)
    if which is not None:
        co = co[which]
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
        vg = o.vertex_groups.get(b) or o.vertex_groups.new(name=b)
        for i in np.nonzero(w > 0.01)[0]:
            vg.add([int(i if which is None else which[i])], float(w[i]), 'REPLACE')


for hi, lo, bones in PARTS:
    if bones:
        bind(lo, bones)
        if FAST:
            bind(hi, bones)
    if ASIDE:
        name = next((q.name for q in lo.vertex_groups if q.name.isupper()), None)
        for o in (hi, lo):
            o.location.x += ASIDE.get(name, 0)
high, low = join(dense, NAME + '_dense'), join(light, NAME)
print('TRIS light', tris(low), 'rifle', tris(rifle) if rifle else 0, 'dense', tris(high))


if GUN in ('ar15', 'ak'):
    RIGHT, LEFT = ((GX, -0.327, GZ - 0.082), (0.05, -1, 0.12), (1, 0, 0)), ((GX, -0.535, GZ - 0.003), (-0.5, -0.85, 0.1), (0.1, 0, 1))
elif GUN == 'pistol':
    RIGHT, LEFT = ((GX, -0.427, GZ - 0.072), (0.1, -1, 0.05), (1, 0.1, 0)), ((GX - 0.012, -0.437, GZ - 0.085), (-0.35, -0.94, 0.1), (-0.94, 0.35, 0))
else:
    RIGHT, LEFT = ((GX, -0.262, GZ - 0.026), (0.05, -0.92, 0.3), (1, 0, 0.1)), ((GX, -0.53, GZ - 0.014), (-0.5, -0.85, 0.1), (0.1, 0, 1))
HOLD = (('r', -1, *RIGHT, (-0.55, 0.15, -1)), ('l', 1, *LEFT, (0.45, 0.1, -1)))
if not GUN:  # arms at their sides
    HOLD = tuple((q, s, (s * (SX + 0.045), -0.075, 0.845), (-0.05 * s, -0.2, -1), (-1, 0.15 * s, 0) if s > 0 else (1, 0.15, 0), (0.5 * s, 1, 0)) for q, s in (('r', -1), ('l', 1)))


def pose():
    """Turns them side-on a little and closes both hands on the weapon."""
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
    if GUN and GUN != 'pistol':
        turn_z('chest', -14)
        turn_z('head', 11)
    for q, s, hold, u, n, out in (
        *HOLD,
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
    stage((0, -0.2, 0.92), 4.6, -60, 14, (900, 1100), OUT + f'/{NAME}_a{tag}.png', 70)
    stage((0, -0.1, 0.92), 4.6, 140, 30, (900, 1100), OUT + f'/{NAME}_b{tag}.png', 70)
    stage((0, -0.2, 1.5), 1.9, -65, 8, (1000, 800), OUT + f'/{NAME}_c{tag}.png', 70)


def dress(o):
    o.modifiers.new('rig', 'ARMATURE').object = rig
    o.parent = rig


if FAST and NAME == 'gear':
    low.hide_render = True
    for i, name in enumerate(STILL):
        stage((ASIDE[name] - 0.05, -0.6, 1.35), 1.9 if i < 6 else 3.6, 180 if i < 6 else 215, 8, (700, 400), OUT + f'/gear_{name}.png', 60)
    for name in ('SET', 'ROUNDS', 'CROSS'):
        stage((ASIDE[name], 0, 1.3), 1.6, 140, 14, (400, 400), OUT + f'/gear_{name}.png', 60)
    stage((0, 0, 1.65), 1.2, -60, 8, (400, 400), OUT + '/gear_SNIPER.png', 60)
    sys.exit()
if FAST:
    dress(high)
    pose()
    low.hide_render = True
    if rifle:
        rifle.hide_render = True
    shots()
    sys.exit()
soft(low, 60)
# the body and what it carries share one picture: join them for the unwrap and the paint, then part them again
pieces = [g_.name for g_ in low.vertex_groups if g_.name.isupper()]
if rifle:
    soft(rifle, 35)
    rifle.vertex_groups.new(name='RIFLE').add(range(len(rifle.data.vertices)), 1.0, 'REPLACE')
    ASIDE['RIFLE'] = 3.0  # painted beside them, so that it leaves no shadow on the chest of someone who holds another weapon, or none
    for o in (rifle_hi, rifle):
        for v in o.data.vertices:
            v.co.x += ASIDE['RIFLE']
    high, low = join([rifle_hi, high], NAME + '_dense'), join([rifle, low], NAME)
    pieces.append('RIFLE')
grown = low.vertex_groups.get('larger')
if grown:  # shares of the picture go by size, so the face is made larger for as long as it is laid out
    co = np.empty(len(low.data.vertices) * 3, F)
    low.data.vertices.foreach_get('co', co)
    ours = np.array([any(q.group == grown.index for q in v.groups) for v in low.data.vertices])
    now = co.reshape(-1, 3).copy()
    now[ours] = (now[ours] - (0, 0, 1.68)) * 2.3 + (0, 0, 1.68)
    low.data.vertices.foreach_set('co', now.ravel())
    low.data.update()
unwrap(low, 0.002, 60)
if grown:
    low.data.vertices.foreach_set('co', co)
    low.data.update()
    low.vertex_groups.remove(low.vertex_groups['larger'])
bake(high, low, 2048, 0.012, 0.03, 0.25, 0.8, ('face', 'eye') if CLOSE else ())
high.hide_render = True
off = {}
for name in pieces:
    only(low)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='DESELECT')
    low.vertex_groups.active_index = low.vertex_groups[name].index
    bpy.ops.object.vertex_group_select()
    bpy.ops.mesh.separate(type='SELECTED')
    bpy.ops.object.mode_set(mode='OBJECT')
    o = off[name] = next(o for o in bpy.context.selected_objects if o is not low)
    o.name = o.data.name = name.lower()
    o.data.validate()
    for q in (o, low):
        q.vertex_groups.remove(q.vertex_groups[name])
    for v in o.data.vertices:
        v.co.x -= ASIDE.get(name, 0)
rifle = off.get('RIFLE')
if rifle:
    rifle.vertex_groups.clear()
for name, o in off.items():
    if name in STILL:
        o.vertex_groups.clear()
    elif name != 'RIFLE':
        dress(o)
if NAME == 'gear':  # nothing is left of the body
    bpy.data.objects.remove(low)
    glb(OUT + '/gear.glb', [*off.values(), rig], 2048, export_rest_position_armature=False, export_animations=False)
    bpy.ops.wm.save_as_mainfile(filepath=OUT + '/gear.blend', compress=True)
    glb(OUT + '/gear_game.glb', [*off.values(), rig], 1024, 80, 'WEBP', export_rest_position_armature=False, export_animations=False)
    sys.exit()
if on('leaves'):
    veil = off['VEIL'] = join([scout.leaves(off.pop('LEAF'), SimpleNamespace(**globals())), off['VEIL']], 'veil')
    veil.modifiers.clear()
    veil.data.validate()
    dress(veil)
    print('TRIS of the veil', tris(veil))
low.data.validate()
dress(low)
pose()
PX = on('px', 1024)
for final in (False, True):
    if final:
        shots()
        bpy.ops.wm.save_as_mainfile(filepath=OUT + f'/{NAME}.blend', compress=True)
        for im in bpy.data.images:
            if '_normal' in im.name and im.size[0] > 1024:  # the dents need less detail than the colour
                im.scale(1024, 1024)
    glb(OUT + (f'/{NAME}_game.glb' if final else f'/{NAME}.glb'), [low, *off.values(), rig], PX if final else 2048, *((80, 'WEBP') if final else ()), export_rest_position_armature=False, export_animations=False)
high.hide_set(True)
