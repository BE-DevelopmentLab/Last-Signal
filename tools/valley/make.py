"""Builds game/valley.js, the lie of the land at Flag Pond, Tennessee, from US Geological Survey data (public domain).

    pip install numpy scipy shapely geopandas pyogrio rasterio
    python tools/valley/make.py <folder with the downloads>

The folder must hold, all from https://prd-tnm.s3.amazonaws.com/StagedProducts/ :
    n37.tif, n36.tif   Elevation/13/TIFF/current/n37w083/USGS_13_n37w083.tif and the same for n36w083
    tn/ and nc/        Tran/Shape/TRAN_Tennessee_State_Shape.zip and TRAN_North_Carolina_State_Shape.zip, unpacked
    creeks8/, creeks5/ Hydrography/NHD/HU8/Shape/NHD_H_06010108_HU8_Shape.zip and NHD_H_06010105_HU8_Shape.zip, unpacked

One metre here is one metre in the game. x runs east and y runs south from the north-west corner.
"""
import base64, glob, heapq, json, os, sys
import numpy as np, pandas as pd, pyogrio, rasterio
from rasterio.windows import from_bounds
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates
from scipy.spatial import cKDTree
from shapely.geometry import LineString, box
from shapely.ops import linemerge, transform, unary_union

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../game/valley.js')
LON0, LAT0, W, HR = -82.597, 36.0346, 10000, 40  # north-west corner, size and grid in metres
KX, KY = 90163.0, 110956.0  # metres in a degree at 36 north
BB = (LON0 - 0.01, LAT0 - W / KY - 0.01, LON0 + W / KX + 0.01, LAT0 + 0.01)
SQ = box(0, 0, W, W)
SMOOTH = 1.6  # in squares of the grid
D_ROAD = 52  # how far a road keeps from the middle of a creek

# half width in metres, at the mouth. Drawn wider than life, like the people
CREEKS = {
    'South Indian Creek': 17, 'Sams Creek': 15, 'Devil Fork': 14, 'Higgins Creek': 13, 'Rice Creek': 13, 'Coffee Ridge Creek': 13, 'Big Bald Creek': 11,
    'Hogskin Branch': 9, 'East Fork Higgins Creek': 10, 'Murray Branch': 9, 'Pete Creek': 9, 'Little Creek': 9, 'Puncheon Fork': 12, 'Hampton Creek': 10,
    'Wolf Laurel Branch': 9, 'Roaring Fork': 9, 'Peter Cove Creek': 9, 'Tipson Branch': 8, 'Slip Creek': 8,
}
# places each road passes, in game metres. The way between them follows the real roads
ROADS = [
    ('Old Asheville Highway', 9, 1, [(4217, 0), (4412, 726), (3575, 1905), (3570, 2196), (4200, 4200), (3570, 7000), (3294, 8500), 'straight', (3230, 8900), (3300, 9400), (3300, 10000)]),
    ('Interstate 26', 28, 1, [(5403, 0), (2922, 10000)]),
    ('Overlook Ramp', 9, 1, [(3700, 8150), (3560, 8350)]),
    ('Devil Fork Road', 8, 1, [(3966, 0), (2219, 1325), (0, 2044)]),
    ('Rice Creek Road', 7, 0, [(3549, 2039), (3361, 2451), (2999, 4487), (2734, 5330), (1807, 5799), (0, 6876)]),
    ('Higgins Creek Road', 7, 0, [(3570, 2196), (4470, 2309), (5360, 3783), (7499, 4697)]),
    ('Upper Higgins Creek Road', 7, 0, [(5360, 3783), (5267, 4243), (5575, 6331)]),
    ('Tilson Mountain Road', 7, 0, [(3853, 1461), (5038, 792), (6335, 576), (6904, 0)]),
    ('Hogskin Road', 7, 0, [(3361, 2451), (2117, 2927), (885, 3921)]),
    ('Coffee Ridge Road', 7, 0, [(7859, 0), (7937, 1184), (9590, 2063)]),
    ('Coffee Ridge Loop', 7, 0, [(7937, 1184), (7901, 2074), (8150, 2850)]),
    ('Rice Road', 6, 0, [(2355, 5593), (2343, 6944)]),
    ('Puncheon Fork Road', 7, 0, [(6400, 10000), (6150, 8800), (3480, 9000)]),
]


def to_xy(g):
    return transform(lambda lon, lat, z=None: ((np.asarray(lon) - LON0) * KX, (LAT0 - np.asarray(lat)) * KY), g)


def read(pattern):
    g = pd.concat([pyogrio.read_dataframe(f, bbox=BB) for f in sorted(glob.glob(os.path.join(SRC, pattern), recursive=True))])
    g.columns = [c.lower() for c in g.columns]
    return g


def heights():
    rows = []
    for t in ('n37', 'n36'):
        with rasterio.open(os.path.join(SRC, t + '.tif')) as d:
            b = d.bounds
            w = from_bounds(BB[0], max(BB[1], b.bottom), BB[2], min(BB[3], b.top), d.transform).round_offsets().round_lengths()
            tr = d.window_transform(w)
            rows.append((d.read(1, window=w).astype(float), tr))
    (a, ta), (b, tb) = rows
    p = -ta.e
    k = int(round((ta.f - tb.f) / p))  # the two tiles overlap by a few rows
    z = np.vstack([a[:k], b])
    return lambda x, y: map_coordinates(z, [(ta.f - (LAT0 - np.asarray(y) / KY)) / p - 0.5, (LON0 + np.asarray(x) / KX - ta.c) / p - 0.5], order=1, mode='nearest')


def even(p, step):
    l = LineString(p)
    n = max(1, round(l.length / step))
    return np.array([l.interpolate(i / n, normalized=True).coords[0][:2] for i in range(n + 1)])


def road_graph(g):
    pts, idx, nb = [], {}, {}

    def node(q):
        k = (round(q[0] / 6), round(q[1] / 6))
        if k not in idx:
            idx[k] = len(pts)
            pts.append(q[:2])
            nb[idx[k]] = []
        return idx[k]

    for q in g.geometry:
        for part in getattr(to_xy(q), 'geoms', [to_xy(q)]):
            c = [v[:2] for v in part.coords]
            for a, b in zip(c, c[1:]):
                i, j = node(a), node(b)
                if i != j:
                    d = np.hypot(a[0] - b[0], a[1] - b[1])
                    nb[i].append((j, d))
                    nb[j].append((i, d))
    pts = np.array(pts)
    tree = cKDTree(pts)
    # join ends that miss each other by a few metres
    for i, L in enumerate(tree.query_ball_point(pts, 25)):
        for j in L:
            if j != i:
                nb[i].append((j, 3 * np.hypot(*(pts[i] - pts[j])) + 5))
    return pts, tree, nb


def route(gr, a, b):
    pts, tree, nb = gr
    s, t = tree.query(a)[1], tree.query(b)[1]
    best, came, hp = {s: 0}, {}, [(0, s)]
    while hp:
        d, k = heapq.heappop(hp)
        if k == t:
            break
        if d > best[k]:
            continue
        for j, l in nb[k]:
            if d + l < best.get(j, 1e18):
                best[j] = d + l
                came[j] = k
                heapq.heappush(hp, (d + l, j))
    if t not in best:
        raise SystemExit(f'no road from {a} to {b}')
    out = [t]
    while out[-1] != s:
        out.append(came[out[-1]])
    return [tuple(pts[i]) for i in reversed(out)]


def nearest(P, lines):
    """for each point: distance to the nearest line, the foot, a unit vector to its left, and which line"""
    best = np.full(len(P), 1e18)
    foot, left, who, along = np.zeros((len(P), 2)), np.zeros((len(P), 2)), np.zeros(len(P), int), np.zeros(len(P))
    for n, L in enumerate(lines):
        s = 0
        for a, b in zip(L, L[1:]):
            d = b - a
            l = np.hypot(*d) or 1
            t = np.clip(((P - a) @ d) / (l * l), 0, 1)
            q = a + t[:, None] * d
            r = np.hypot(*(P - q).T)
            m = r < best
            best[m], foot[m], left[m], who[m], along[m] = r[m], q[m], (-d[1] / l, d[0] / l), n, s + t[m] * l
            s += l
    return best, foot, left, who, along


def keep_clear(road, creeks):
    """moves a road off the creek it follows. It still crosses where the real one ends up on the other bank"""
    P = even(road, 25)
    for _ in range(3):
        d, foot, left, who, _a = nearest(P, creeks)
        side = np.sign(((P - foot) * left).sum(1))
        side[side == 0] = 1
        near = d < 160
        runs, i = [], 0
        while i < len(P):
            j = i
            while j + 1 < len(P) and near[j + 1] == near[i] and who[j + 1] == who[i] and side[j + 1] == side[i]:
                j += 1
            runs.append([i, j])
            i = j + 1
        # a short spell on the other bank is not worth two bridges
        for k in range(1, len(runs) - 1):
            i, j = runs[k]
            h, n = runs[k - 1][1], runs[k + 1][0]
            if near[i] and near[h] and near[n] and who[h] == who[i] == who[n] and side[h] == side[n] != side[i] and j - i < 16:
                side[i : j + 1] = side[h]
        cross = np.zeros(len(P), bool)
        for i in range(1, len(P)):
            if near[i] and near[i - 1] and who[i] == who[i - 1] and side[i] != side[i - 1]:
                cross[max(0, i - 2) : i + 2] = True
        for i in range(len(P)):
            if d[i] < D_ROAD and not cross[i] or near[i] and not cross[i] and np.sign((P[i] - foot[i]) @ left[i]) != side[i]:
                P[i] = foot[i] + left[i] * side[i] * D_ROAD
        inner = P.copy()
        inner[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
        P = inner
    return P


def main():
    dem = heights()
    hy = read('creeks*/**/NHDFlowline.shp')
    creeks = []
    for name, w in CREEKS.items():
        u = unary_union([to_xy(q) for q in hy[hy.gnis_name == name].geometry]).intersection(SQ)
        parts = [q for q in getattr(u, 'geoms', [u]) if q.geom_type == 'LineString']
        u = linemerge(parts) if len(parts) > 1 else parts[0]
        for l in getattr(u, 'geoms', [u]):
            if l.length < 400:
                continue
            c = np.array(l.simplify(7).coords)[:, :2]
            if dem(*c[:1].T)[0] < dem(*c[-1:].T)[0]:
                c = c[::-1]
            creeks.append((name, w, c))
    lines = [c for _, _, c in creeks]
    gr = road_graph(pd.concat([read('tn/**/Trans_RoadSegment_*.shp'), read('nc/**/Trans_RoadSegment_*.shp')]))
    roads = []
    for name, w, paved, via in ROADS:
        p = []
        for a, b in zip(via, via[1:]):  # 'straight' joins the next two places without following a road
            if 'straight' not in (a, b):
                p += route(gr, a, b)
        p = [q for i, q in enumerate(p) if not i or q != p[i - 1]]
        p = LineString(p).intersection(SQ)
        p = max(getattr(p, 'geoms', [p]), key=lambda q: q.length)
        p = keep_clear(p.coords, lines)
        roads.append((name, w, paved, np.array(LineString(p).simplify(4).coords)))
        print(name, round(LineString(p).length), 'm')

    # The ground: real heights, with the beds, valley floors and road benches that a 40 m grid would lose
    n = W // HR + 1
    X, Y = np.meshgrid(np.arange(n) * HR, np.arange(n) * HR)
    P = np.column_stack([X.ravel(), Y.ravel()]).astype(float)
    wide = [(0, 0)] + [(np.cos(a) * 13, np.sin(a) * 13) for a in np.arange(4) * 1.571]
    H = np.mean([dem(P[:, 0] + a, P[:, 1] + b) for a, b in wide], 0)
    # the small lumps go: people are drawn five times life size, and a rise of two metres would hide a patrol from an ambush
    H = gaussian_filter(H.reshape(n, n), SMOOTH, mode='nearest').ravel()

    def bench(H, L, flat, out, bed):
        d, _f, _l, who, al = nearest(P, [c for c in L])
        lev = np.zeros(len(P))
        for k, c in enumerate(L):
            e = even(c, 20)
            z = dem(*e.T)
            if bed:
                z = np.minimum.accumulate(z)
            z = gaussian_filter1d(z, 4, mode='nearest')
            m = who == k
            lev[m] = np.interp(al[m], np.linspace(0, LineString(c).length, len(e)), z)
        t = np.clip((d - flat) / (out - flat), 0, 1)
        t = t * t * (3 - 2 * t)
        return lev * (1 - t) + H * t

    H = bench(H, [r[3] for r in roads], 34, 110, False)
    H = bench(H, lines, 58, 135, True)
    lo = int(H.min()) - 1
    print('heights', round(H.min()), 'to', round(H.max()), 'm')
    flat = lambda c: [int(round(v)) for q in c for v in q]
    data = {
        'lo': lo,
        'creeks': [{'name': a, 'w': w, 'p': flat(c)} for a, w, c in creeks],
        'roads': [{'name': a, 'w': w, 'paved': bool(k), 'p': flat(c)} for a, w, k, c in roads],
        'h': base64.b64encode(np.round((H - lo) * 20).astype('<u2').tobytes()).decode(),
    }
    with open(OUT, 'w') as f:
        f.write('// Made by tools/valley/make.py from US Geological Survey heights, creeks and roads. Do not edit by hand.\n')
        f.write('const VALLEY = ' + json.dumps(data, separators=(',', ':')) + ';\n')
    print(os.path.getsize(OUT) // 1024, 'KB')


main()
