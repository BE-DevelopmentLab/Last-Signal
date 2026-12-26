"""Cuts the game's sounds out of recordings and writes game/sounds-rec.js.

  python3 -I tools/sound/cut.py <folder>            build it all; recordings are fetched into <folder>
  python3 -I tools/sound/cut.py <folder> <wav dir>  also save every cut there as a .wav to listen to
  python3 -I tools/sound/cut.py <folder> --only rain,thunder   make only these, and keep the rest of the file as it is

Needs numpy and ffmpeg. Every recording is from freesound.org and CC0 (free to use and share). SOURCES names each one, and
tools/sound/CREDITS.md is written from it. Only add a recording whose own page says CC0, or CC BY with its author in the credits.
The files are the public previews, which need no account.
"""
import base64, json, os, subprocess, sys, urllib.request
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
RATE = 32000
LOOP, EDGE = 8.0, 0.25  # seconds a loop runs, and what is added at each end so that no seam is heard: the same as SOUND.loop in data.js

# number on freesound.org: (author's number, author, title)
SOURCES = {
    136399: (1661766, 'felix.blume', 'AK-47, recorded at close range'),
    395572: (4144277, 'dwightsabeast', 'AK-47 Firing'),
    148830: (2676248, 'cedarstudios', '.223 gunside'),
    427596: (3094998, 'michorvath', 'AR15 rifle shot'),
    737569: (15072041, 'areniporgen', 'Colt M4A1 SOCOM'),
    76885: (282197, 'Jon285', 'Marlin (lever action rifle)'),
    523401: (8956746, 'C-V', 'Lever action cocking'),
    523402: (8956746, 'C-V', 'Lever action cocking 2'),
    182790: (71257, 'qubodup', 'Sniper Fire (US government video)'),
    182815: (71257, 'qubodup', 'Silenced Sniper Rifle (US government video)'),
    438582: (2524442, 'craigsmith', 'G35-17 Rifle Cracks (USC sound library)'),
    169261: (155902, 'tm1000', '1903 Springfield .30-06 Gun Shot Blast'),
    731942: (15161028, 'DledeSOUND', '9mm Pistol Gunshots'),
    828786: (15072041, 'areniporgen', 'Glock 19X'),
    828790: (15072041, 'areniporgen', 'SIG Sauer P226 (Suppressed)'),
    827945: (15072041, 'areniporgen', 'Springfield Armory 1911 Operator (Suppressed)'),
    148841: (2676248, 'cedarstudios', 'shotgun targetside'),
    482121: (71257, 'qubodup', 'Machine Gun Burst (US military video)'),
    482122: (71257, 'qubodup', 'Clean Machine Gun Burst (US military video)'),
    183656: (71257, 'qubodup', '50 Caliber MG (US government video)'),
    668071: (7842170, 'ajhartman42295', '50 cal shot'),
    508245: (8644110, 'shelbyshark', 'Remington 870 12 Gauge Shotgun Ejecting Round Then Chambering Another'),
    513350: (8644110, 'shelbyshark', '12 Gauge Shotgun Chamber Round'),
    267895: (4174990, 'rammbostein', 'Mosin Nagant Bolt (fast)'),
    263513: (4675419, 'wadaltmon', 'AR15 Various Sounds'),
    251401: (1661766, 'felix.blume', 'Dynamite explosion in the mountain'),
    855248: (71257, 'qubodup', 'Real Bullet Flyby Sound'),
    218305: (1480854, 'SpliceSound', '01-20 Footsteps, sneakers on dry leaves'),
    453168: (6253486, 'florianreichelt', 'footsteps in fresh snow'),
    521587: (9395330, 'Fission9', 'Hiking Boot Footsteps on Grass'),
    521588: (9395330, 'Fission9', 'Hiking Boot Footsteps on Gravel'),
    530589: (9250976, 'Nox_Sound', 'Footsteps, Boots, Gritty Ground (Gravel)'),
    521590: (9395330, 'Fission9', 'Hiking Boot Footsteps on Stone'),
    521589: (9395330, 'Fission9', 'Hiking Boot Footsteps on Wooden Planks'),
    803676: (2520418, 'CVLTIV8R', 'Walking Through Creek in Canyon'),
    874461: (4357738, 'FairhavenCollection', 'Scuttling in the Bushes'),
    469039: (2639035, 'neilraouf', 'Male Voice US-English'),
    724979: (14609154, 'UnrealQW', 'Muffled talking (female)'),
    480797: (2524442, 'craigsmith', 'R08-44 Group of Men Talking (USC sound library)'),
    482800: (2524442, 'craigsmith', 'R28-31 Struggling and Men Shouting in Mandarin (USC sound library)'),
    482803: (2524442, 'craigsmith', 'R28-49 Soldiers Fight and Yell Mandarin (USC sound library)'),
    187136: (2524193, '000600', 'BodyFall'),
    417994: (7482766, 'DylanTheFish', 'Body fall'),
    711443: (6401406, 'F3ather', 'object falling on grass'),
    384919: (984733, 'Ali_6868', 'Crossbow Firing and Hitting Target'),
    384914: (984733, 'Ali_6868', 'Arrow Impact 1'),
    534945: (579267, 'JoeDinesSound', 'Arrow target impact, archery 02'),
    534948: (579267, 'JoeDinesSound', 'Arrow target impact, archery 05'),
    274471: (3840537, 'nick121087', 'Dog Barking'),
    181767: (3153523, 'keweldog', 'dog panting'),
    537988: (11926345, 'Ambientsoundapp', 'Crow'),
    479588: (2524442, 'craigsmith', 'R01-27 Great Horned Owl Hoot (USC sound library)'),
    487080: (2524442, 'craigsmith', 'R15-11 Axe Thuds (USC sound library)'),
    487086: (2524442, 'craigsmith', 'R28-41 Hammer Metal Stakes or Nails (USC sound library)'),
    276294: (1402315, 'Sandermotions', 'Leaves in wind'),
    325182: (5583936, 'kentspublicdomain', 'River, stream, creek, moving water'),
    530299: (1402315, 'Sandermotions', 'Night time crickets'),
    414767: (4955305, 'samarobryn', 'Crackling Fire'),
    128160: (1372389, 'ibirdfilm', 'Diesel Truck Idling Front'),
    234317: (3840537, 'nick121087', 'Rain Ambience'),
    195522: (1272172, 'sarson', 'Distant Thunder'),
    570334: (6339769, 'freemanwalking', 'distant rumble of thunder'),
    479292: (2524442, 'craigsmith', 'R17-35 Steam or Compressed Air (USC sound library)'),
    367175: (4966293, 'DiscoverSound', 'generator small 01'),
    683298: (5287430, 'Sadiquecat', 'Dji Mavic Mini 2 hover above ground UP-DOWN XY mic placement Zoom H5'),
}
OLD = 'highpass=f=90,afftdn=nr=14:nf=-45,lowpass=f=9000'  # for the old optical recordings, which hiss
SNIPER_TAIL = (182790, 0.62, 1.3)  # the roll after a full-power rifle, for bursts that were cut off short

# name: dict(level: loudness of its loudest 50 ms in dB, cuts: [(recording, from, seconds)], af: ffmpeg filter, rate: slower or faster,
#            tail: what follows it, how loud. pick: (recording, how many, seconds) finds the clearest by itself)
G, S = -7.5, -13
CUTS = {
    # weapons
    'gun_pistol': dict(level=G, cuts=[(731942, 3.71, 0.95), (731942, 5.58, 0.9), (731942, 8.18, 0.95), (828786, 0.02, 0.9)]),
    'gun_shotgun': dict(level=-6.5, cuts=[(148841, 0.72, 1.1), (148841, 6.12, 0.75), (148841, 9.15, 0.95)]),
    'gun_lever': dict(level=-6.8, cuts=[(76885, t, 0.44) for t in (3.225, 7.315, 11.455, 13.685)], rate=0.9, tail=(SNIPER_TAIL, 0.4, 0.14)),
    'gun_ar15': dict(level=G, cuts=[(148830, 0.23, 0.8), (148830, 1.81, 0.8)], tail=(SNIPER_TAIL, 0.35, 0.16)),
    'gun_m4': dict(level=-10, cuts=[(427596, 0.06, 1.2), (737569, 0.03, 1.0)]),
    'gun_ak': dict(level=G, cuts=[(136399, t, 0.95) for t in (4.6, 10.13, 14.74, 19.62, 24.09)]),
    'gun_rpk': dict(level=G, cuts=[(395572, t, 0.55) for t in (2.6, 3.64, 4.64)], tail=(SNIPER_TAIL, 0.5, 0.12)),
    'gun_rifle': dict(level=-6.5, cuts=[(169261, 0.58, 1.4)], tail=(SNIPER_TAIL, 0.6, 0.12)),
    'gun_m110': dict(level=G, cuts=[(182790, 0.4, 1.35), (182790, 2.85, 0.95), (182790, 3.83, 1.4)]),
    'gun_svd': dict(level=G, cuts=[(438582, t, 1.2) for t in (2.3, 4.25, 6.18, 8.13)], af=OLD),
    'gun_pkm': dict(level=G, cuts=[(482121, t, 0.095) for t in (0.095, 0.293, 0.493, 0.79)], tail=(SNIPER_TAIL, 0.45, 0.05)),
    'gun_m249': dict(level=G, cuts=[(482122, 1.33, 0.27), (482122, 0.455, 0.085), (482122, 1.157, 0.085)], tail=(SNIPER_TAIL, 0.35, 0.05)),
    'gun_dshk': dict(level=-5.5, cuts=[(668071, 0.01, 0.6)], rate=0.9, tail=((182790, 0.55, 1.5), 0.6, 0.12)),
    'gun_m2': dict(level=-5.5, cuts=[(183656, t, 0.12) for t in (31.63, 31.88, 32.14, 32.41)], tail=((668071, 0.01, 0.62), 1.7, 0.004)),
    'can_pistol': dict(level=-12, cuts=[(828790, 0.02, 0.6), (828790, 0.76, 0.62), (827945, 0.02, 0.5)]),
    'can_rifle': dict(level=-11, cuts=[(182815, 0.99, 0.9), (182815, 3.0, 0.9)]),
    'pump': dict(level=-14, cuts=[(513350, 3.83, 1.1), (508245, 7.05, 1.4)]),
    'lever': dict(level=-15, cuts=[(523401, 0.05, 0.75), (523402, 0.28, 0.65)]),
    'bolt': dict(level=-15, cuts=[(267895, 1.1, 1.35)]),
    'magOut': dict(level=-15.8, cuts=[(263513, 0.2, 0.32), (263513, 1.02, 0.25)]),
    'magIn': dict(level=-13.6, cuts=[(263513, 1.55, 0.35), (263513, 2.84, 0.4), (263513, 3.4, 0.6)]),
    'boom': dict(level=-5, cuts=[(251401, 0.03, 6.0)]),
    'whip': dict(level=-14, cuts=[(855248, 0.0, 0.079)]),
    'twang': dict(level=-12, cuts=[(384919, 0.02, 0.3)]),
    'thud': dict(level=-12, cuts=[(384914, 0.05, 0.3), (534945, 0.51, 0.45), (534948, 0.19, 0.45)]),
    'fall': dict(level=-10, cuts=[(187136, 0.33, 0.55), (417994, 0.24, 0.8), (711443, 0.02, 0.5)]),
    # steps
    'leaves': dict(level=S, pick=(218305, 7, 0.42), af='highpass=f=120'),
    'grass': dict(level=S, cuts=[(521587, t, 0.36) for t in (0.08, 0.78, 1.47, 2.26, 3.04, 3.78)]),
    'snow': dict(level=S, pick=(453168, 6, 0.5), af='highpass=f=70'),
    'gravel': dict(level=S, cuts=[(521588, 0.08, 0.4), (521588, 0.84, 0.36), (521588, 1.55, 0.36), (521588, 2.22, 0.4), (530589, 6.33, 0.4), (530589, 9.39, 0.4)]),
    'hard': dict(level=-14.5, cuts=[(521590, t, 0.3) for t in (0.08, 0.67, 1.24, 1.79, 2.38, 2.99)]),
    'wood': dict(level=-12, cuts=[(521589, t, 0.33) for t in (0.08, 0.51, 0.91, 1.38, 1.8, 2.24)]),
    'water': dict(level=-12, pick=(803676, 6, 0.55), af='highpass=f=150'),
    'brush': dict(level=-12, cuts=[(874461, 0.95, 0.5), (874461, 1.42, 0.5), (874461, 4.12, 0.5), (874461, 5.6, 0.5), (874461, 7.68, 0.5), (874461, 8.05, 0.55)]),
    # voices. Neighbors are heard as if from across a yard, so that what they say matches any words over their heads
    'man': dict(level=-11, cuts=[(469039, 2.85, 2.3), (469039, 9.7, 2.0), (469039, 13.0, 1.7), (469039, 21.9, 2.2), (469039, 33.0, 2.1)],
                af='highpass=f=100,lowpass=f=950,lowpass=f=1300', soft=True),
    'woman': dict(level=-11, cuts=[(724979, 0.05, 1.3), (724979, 1.6, 2.2), (724979, 4.1, 2.2), (724979, 13.6, 2.2), (724979, 20.4, 1.8)], soft=True),
    'soldier': dict(level=-11, cuts=[(480797, 0.42, 1.5), (480797, 1.95, 1.6), (480797, 3.55, 1.2), (480797, 4.55, 1.3)], af=OLD, soft=True),
    'shout': dict(level=-9, cuts=[(482800, 11.45, 0.95), (482800, 12.45, 1.05), (482800, 13.55, 1.45), (482800, 15.35, 0.85), (482800, 17.6, 1.25),
                                 (482803, 16.1, 1.7), (482803, 24.2, 1.6)], af=OLD, soft=True),
    # animals and work
    'bark': dict(level=-8, cuts=[(274471, t, 0.32) for t in (0.58, 1.53, 2.9, 5.1, 6.54, 9.08, 13.95)]),
    'pant': dict(level=-14, cuts=[(181767, 2.15, 1.6), (181767, 5.4, 1.6)], af='highpass=f=250,afftdn=nr=12:nf=-50', soft=True),
    'crow': dict(level=-11, cuts=[(537988, 0.55, 2.8), (537988, 11.55, 2.1), (537988, 23.3, 2.8)], af='highpass=f=400,afftdn=nr=12:nf=-45', soft=True),
    'owl': dict(level=-12, cuts=[(479588, 2.6, 2.5), (479588, 6.62, 2.4)], af='highpass=f=150,lowpass=f=1500,afftdn=nr=12:nf=-45', soft=True),
    'chop': dict(level=-11, cuts=[(487080, t, 0.5) for t in (1.5, 4.76, 7.53, 9.24)], af='highpass=f=50,lowpass=f=9000'),
    'hammer': dict(level=-14, pick=(487086, 5, 0.35, 27.0, 38.3), af='highpass=f=150,lowpass=f=9000'),
    # these run on. level is the loudness of all of it
    'wind': dict(level=-14, loop=(276294, 62.0), af='highpass=f=110,highpass=f=110,lowpass=f=600'),
    'rustle': dict(level=-16, loop=(276294, 58.0), af='highpass=f=900'),
    'creek': dict(level=-16, loop=(325182, 9.0)),
    'crickets': dict(level=-17, loop=(530299, 20.0), af='highpass=f=1800'),
    'fire': dict(level=-20, loop=(414767, 26.0), af='highpass=f=60'),
    'rain': dict(level=-16, loop=(234317, 8.0), af='highpass=f=120'),
    'fizz': dict(level=-16, loop=(479292, 0.6), af='highpass=f=500'),
    'thunder': dict(level=-9, cuts=[(195522, 0.3, 11.0), (570334, 0.3, 10.0)], af='highpass=f=35', soft=True),
    'engine': dict(level=-16, loop=(128160, 8.0)),
    'genset': dict(level=-14, loop=(367175, 4.0)),
    'drone': dict(level=-15, loop=(683298, 9.0), af='highpass=f=140,highpass=f=140'),
}


def fetch(n, folder):
    path = os.path.join(folder, f'{n}.mp3')
    if not os.path.exists(path):
        by = SOURCES[n][0]
        url = f'https://cdn.freesound.org/previews/{n // 1000}/{n}_{by}-hq.mp3'
        with urllib.request.urlopen(url, timeout=60) as r, open(path, 'wb') as f:
            f.write(r.read())
    return path


CACHE = {}


def load(n, folder, af=''):
    if (n, af) not in CACHE:
        chain = ['-af', af] if af else []
        raw = subprocess.run(
            ['ffmpeg', '-v', 'error', '-i', fetch(n, folder), *chain, '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], check=True, capture_output=True
        ).stdout
        CACHE[n, af] = np.frombuffer(raw, np.float32).astype(float)
    return CACHE[n, af]


def part(n, t, secs, folder, af=''):
    x = load(n, folder, af)
    return x[int(t * RATE) : int((t + secs) * RATE)].copy()


def loudest(x, secs=0.05):
    w = int(secs * RATE)
    e = np.convolve(x * x, np.ones(w) / w, 'valid') if len(x) > w else np.array([np.mean(x * x)])
    return 10 * np.log10(e.max() + 1e-12)


def held(x):  # rounds off what is louder than full, without a click
    return x / (1 + (np.abs(x) / 0.96) ** 8) ** (1 / 8)


def level(x, db, now):
    g = 10 ** ((db - now) / 20)
    return held(x * min(g, 2.6 / (np.abs(x).max() + 1e-9)))


def edges(x, soft):
    x = x - x.mean()
    a = int((0.03 if soft else 0.002) * RATE)
    x[:a] *= np.linspace(0, 1, a)
    b = int(len(x) * (0.12 if soft else 0.4))
    x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return x


def speed(x, rate):
    return np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)


def pick(n, many, secs, folder, af, lo=0.6, hi=None):  # the clearest single hits: loud, and quiet just before
    x = load(n, folder, af)
    h = RATE // 100
    m = len(x) // h
    e = np.sqrt((x[: m * h].reshape(m, h) ** 2).mean(1))
    e = np.convolve(e, np.ones(8) / 8, 'same')
    hi = hi or m / 100 - secs - 0.1
    found = []
    for k in range(int(lo * 100), int(hi * 100)):
        if e[k] == e[max(0, k - 25) : k + 26].max():
            before = e[max(0, k - 25) : max(1, k - 12)].mean() + 1e-6
            found.append((np.log(e[k] / before) + 0.5 * np.log(e[k]), k))
    found.sort(reverse=True)
    return [(n, max(0, k / 100 - 0.12), secs) for _, k in found[:many]]


def loop(n, t, folder, af):
    x = part(n, t, LOOP + 1, folder, af)
    f, k = RATE, int(LOOP * RATE)
    a = np.linspace(0, np.pi / 2, f)
    y = x[:k].copy()
    y[:f] = x[:f] * np.sin(a) + x[k : k + f] * np.cos(a)  # the end runs into the start
    q = int(EDGE * RATE)
    return np.concatenate([y[-q:], y, y[:q]])


def make(name, c, folder):
    af = c.get('af', '')
    if 'loop' in c:
        x = loop(*c['loop'], folder, af)
        return [level(x, c['level'], 10 * np.log10(np.mean(x * x)))]
    out = []
    for n, t, secs in c.get('cuts') or pick(*c['pick'][:3], folder, af, *c['pick'][3:]):
        x = part(n, t, secs, folder, af)
        if not c.get('soft'):  # starts just before the hit
            first = np.argmax(np.abs(x) > 0.2 * np.abs(x).max())
            x = x[max(0, first - (RATE // 60 if 'pick' in c else RATE // 250)) :]
        x = edges(speed(x, c['rate']) if 'rate' in c else x, c.get('soft'))
        x = level(x, c['level'], loudest(x))
        if 'tail' in c:
            (tn, tt, ts), vol, late = c['tail']
            tail = part(tn, tt, ts, folder)
            tail *= vol * 0.35 / np.abs(tail).max()
            rise = min(RATE // 20, int(late * RATE))
            tail[:rise] *= np.linspace(0, 1, rise)
            tail *= np.linspace(1, 0, len(tail)) ** 1.5
            k = int(late * RATE)
            y = np.zeros(max(len(x), k + len(tail)))
            y[: len(x)] = x
            y[k : k + len(tail)] += tail
            x = held(y)
        out.append(x)
    return out


def ff(x, args):
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    return subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-', *args], input=pcm, check=True, capture_output=True).stdout


def main():
    folder = sys.argv[1]
    os.makedirs(folder, exist_ok=True)
    data, only, wavs = {}, None, sys.argv[2] if len(sys.argv) > 2 else None
    if wavs == '--only':
        only, wavs = sys.argv[3].split(','), None
        with open(os.path.join(ROOT, 'game', 'sounds-rec.js')) as f:
            kept = {k.strip(): v for k, v in (q.rstrip(',\n').split(': ', 1) for q in f if q.startswith('  '))}
    for name, c in CUTS.items():
        if only and name not in only:
            data[name] = json.loads(kept[name])
            continue
        takes = make(name, c, folder)
        rate = '80k' if name.startswith(('gun_', 'boom')) else '56k'
        data[name] = [base64.b64encode(ff(x, ['-c:a', 'libmp3lame', '-b:a', rate, '-map_metadata', '-1', '-f', 'mp3', '-'])).decode() for x in takes]
        print(f"{name:12} {len(takes)} x {len(takes[0]) / RATE:.2f} s  loudest {loudest(takes[0]):.1f} dB  {sum(map(len, data[name])) // 1024} KB")
        if wavs:
            os.makedirs(wavs, exist_ok=True)
            for i, x in enumerate(takes):
                with open(os.path.join(wavs, f'{name}-{i + 1}.wav'), 'wb') as f:
                    f.write(ff(x, ['-f', 'wav', '-']))
    with open(os.path.join(ROOT, 'game', 'sounds-rec.js'), 'w') as f:
        f.write('// Recordings cut by tools/sound/cut.py: do not edit. Where they come from: tools/sound/CREDITS.md\n')
        f.write('const SOUND_DATA = {\n' + ''.join(f'  {k}: {json.dumps(v)},\n' for k, v in data.items()) + '};\n')
    used = {}
    for name, c in CUTS.items():
        for cut in [*c.get('cuts', []), *([c['pick']] if 'pick' in c else []), *([c['loop']] if 'loop' in c else []), *([c['tail'][0]] if 'tail' in c else [])]:
            used.setdefault(cut[0], [])
            if name not in used[cut[0]]:
                used[cut[0]].append(name)
    with open(os.path.join(HERE, 'CREDITS.md'), 'w') as f:
        f.write('# Where the recordings come from\n\nAll are from [freesound.org](https://freesound.org) and marked CC0 there: free to use and share, with no credit needed. ')
        f.write('Our thanks to the people who made them all the same. Written by `cut.py`.\n\n| Recording | By | Used for |\n|---|---|---|\n')
        for n in sorted(used):
            _, by, title = SOURCES[n]
            f.write(f"| [{title}](https://freesound.org/s/{n}/) | {by} | {', '.join(used[n])} |\n")


main()
