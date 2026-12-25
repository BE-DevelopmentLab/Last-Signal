// The valley at Flag Pond: ground, woods, water, roads, route finding, line of sight and radio paths.
// Its shape comes from valley.js: real heights, creeks and roads. x runs east and y south, in metres from latitude 36.0346, longitude -82.597.
const W = 10000,
  HR = 40,
  HN = W / HR + 1;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const sstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
function mulberry(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function noiseGrid(seed, cs, n = 64) {
  // smooth value noise, cs = size of a bump in metres
  const r = mulberry(seed),
    a = new Float32Array(n * n).map(() => r());
  return (x, y) => {
    x = x / cs + 9;
    y = y / cs + 9;
    const i = Math.floor(x),
      j = Math.floor(y);
    let u = x - i,
      v = y - j;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const g = (p, q) => a[(((q % n) + n) % n) * n + (((p % n) + n) % n)];
    return lerp(lerp(g(i, j), g(i + 1, j), u), lerp(g(i, j + 1), g(i + 1, j + 1), u), v);
  };
}
const nBig = noiseGrid(11, 1500),
  nMid = noiseGrid(12, 620),
  nSml = noiseGrid(13, 240),
  nWood = noiseGrid(14, 420),
  nFine = noiseGrid(15, 90);
const HGT = new Float32Array(HN * HN);
{
  const b = atob(VALLEY.h);
  for (let k = 0; k < HGT.length; k++) HGT[k] = VALLEY.lo + (b.charCodeAt(k * 2) + b.charCodeAt(k * 2 + 1) * 256) / 20;
}
// A place of its own, away from the valley, while a scene plays there: { h(x, y), road(x, y) } (home.js)
let STAGE = null;
function hAt(x, y) {
  if (STAGE) return STAGE.h(x, y);
  const fx = clamp(x, 0, W) / HR,
    fy = clamp(y, 0, W) / HR,
    i = Math.min(HN - 2, fx | 0),
    j = Math.min(HN - 2, fy | 0),
    u = fx - i,
    v = fy - j,
    k = j * HN + i;
  return lerp(lerp(HGT[k], HGT[k + 1], u), lerp(HGT[k + HN], HGT[k + HN + 1], u), v);
}
const inMap = p => p && p.x > 60 && p.y > 60 && p.x < W - 60 && p.y < W - 60;
const points = p => Array.from({ length: p.length / 2 }, (_, i) => ({ x: p[i * 2], y: p[i * 2 + 1] }));
// Finds the nearest of many line segments quickly. Each line may carry w, its half width at the end, and w0, at the start
function lineIndex(lines, wide = true) {
  const S_ = [],
    N = W / 100,
    cells = Array.from({ length: N * N }, () => []);
  for (const l of lines) {
    let at = 0;
    const all = l.slice(1).reduce((t, p, i) => t + dist(p, l[i]), 0) || 1;
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1],
        b = l[i],
        L = dist(a, b) || 1,
        w = t => lerp(l.w0 ?? l.w, l.w, t / all),
        k = S_.push({ a, b, dx: b.x - a.x, dy: b.y - a.y, L2: L * L, w0: w(at), w1: w(at + L), line: l }) - 1,
        c = v => clamp((v / 100) | 0, 0, N - 1);
      at += L;
      for (let y = c(Math.min(a.y, b.y) - 100); y <= c(Math.max(a.y, b.y) + 100); y++)
        for (let x = c(Math.min(a.x, b.x) - 100); x <= c(Math.max(a.x, b.x) + 100); x++) cells[y * N + x].push(k);
    }
  }
  const to = (k, x, y) => {
    const s = S_[k],
      t = clamp(((x - s.a.x) * s.dx + (y - s.a.y) * s.dy) / s.L2, 0, 1);
    return Math.hypot(x - s.a.x - s.dx * t, y - s.a.y - s.dy * t) - lerp(s.w0, s.w1, t);
  };
  const best = (L, x, y) => {
    let m = 1e9,
      b = -1;
    for (const k of L) {
      const d = to(k, x, y);
      if (d < m) {
        m = d;
        b = k;
      }
    }
    return [m, b];
  };
  // far from any line, distances are read off a grid. Each point asks its neighbours which segment is nearest to them
  const near = new Int32Array(HN * HN).fill(-1),
    far = new Float32Array(HN * HN).fill(1e9),
    try_ = (i, j, k) => {
      const q = j * HN + i;
      if (k < 0 || k === near[q]) return;
      const d = to(k, i * HR, j * HR);
      if (d < far[q]) {
        far[q] = d;
        near[q] = k;
      }
    };
  if (wide)
    for (let j = 0; j < HN; j++)
      for (let i = 0; i < HN; i++)
        try_(i, j, best(cells[clamp(((j * HR) / 100) | 0, 0, N - 1) * N + clamp(((i * HR) / 100) | 0, 0, N - 1)], i * HR, j * HR)[1]);
  for (let pass = 0; wide && pass < 4; pass++)
    for (let n = 0; n < HN * HN; n++) {
      const q = pass & 1 ? HN * HN - 1 - n : n,
        i = q % HN,
        j = (q / HN) | 0;
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (i + u >= 0 && i + u < HN && j + v >= 0 && j + v < HN) try_(i, j, near[q + v * HN + u]);
    }
  return {
    lines,
    segs: S_,
    // distance from the nearest edge: below 0 is on it
    d(x, y) {
      const m = best(cells[clamp((y / 100) | 0, 0, N - 1) * N + clamp((x / 100) | 0, 0, N - 1)], x, y)[0];
      if (m < 80) return m;
      const fx = clamp(x, 0, W) / HR,
        fy = clamp(y, 0, W) / HR,
        i = Math.min(HN - 2, fx | 0),
        j = Math.min(HN - 2, fy | 0),
        k = j * HN + i;
      return Math.max(80, lerp(lerp(far[k], far[k + 1], fx - i), lerp(far[k + HN], far[k + HN + 1], fx - i), fy - j));
    },
  };
}
const CREEKS = VALLEY.creeks.map(c => Object.assign(points(c.p), { name: c.name, w: c.w, w0: c.name === 'South Indian Creek' ? c.w - 2 : c.w * 0.55 })),
  WATER = lineIndex(CREEKS),
  RIVER_W = 16,
  riverD = (x, y) => (STAGE ? 1e4 : WATER.d(x, y) + RIVER_W); // below RIVER_W is in a creek, whatever its size
// Does a straight line cross a creek?
const crossing = (a, b, s) => {
  const o = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  return o(a, b, s.a) * o(a, b, s.b) < 0 && o(s.a, s.b, a) * o(s.a, s.b, b) < 0;
};
const overWater = (a, b) => WATER.segs.some(s => crossing(a, b, s));

function localTop(x, y, r) {
  let b = { x, y },
    bh = -1;
  for (let dy = -r; dy <= r; dy += 40)
    for (let dx = -r; dx <= r; dx += 40)
      if (dx * dx + dy * dy <= r * r) {
        const h = hAt(x + dx, y + dy);
        if (h > bh) {
          bh = h;
          b = { x: x + dx, y: y + dy };
        }
      }
  return b;
}
const PLACES = PLACE_DEFS.map(d => (d.kind === 'peak' ? { ...d, ...localTop(d.x, d.y, d.snap ?? 200) } : { ...d }));
const PLACE = Object.fromEntries(PLACES.map(p => [p.id, p]));
const LP_POS = LP_SPOTS.map(d => localTop(d.x, d.y, 200));
const CAMP0 = { ...CAMP_AT };
// Ground near each place is eased, so that houses stand and people fight on something close to level
for (const [p, r, k] of [
  ...PLACES.filter(p => p.kind !== 'hide').map(p => [
    p,
    p.kind === 'town' ? 230 : p.kind === 'peak' ? 60 : 110,
    p.kind === 'peak' ? 0.5 : p.kind === 'town' ? 0.3 : 0.25,
  ]),
  ...LP_POS.map(p => [p, 70, 0.4]),
  [CAMP0, 100, 0.2],
]) {
  const h = hAt(p.x, p.y),
    R_ = r * 1.8,
    c = v => clamp(Math.round(v / HR), 0, HN - 1);
  for (let j = c(p.y - R_); j <= c(p.y + R_); j++)
    for (let i = c(p.x - R_); i <= c(p.x + R_); i++) {
      const q = j * HN + i;
      HGT[q] = lerp(HGT[q], h + (HGT[q] - h) * k, 1 - sstep(r, R_, Math.hypot(i * HR - p.x, j * HR - p.y)));
    }
}

// Roads: ROADS[0] is the Old Asheville Highway, ROADS[1] Interstate 26. w: half width
const ROADS = VALLEY.roads.map(r => Object.assign(points(r.p), { name: r.name, w: r.w, paved: r.paved })),
  PAVE = lineIndex(ROADS.map(r => Object.assign([...r], { w: 0 }))),
  roadD = (x, y) => (STAGE ? STAGE.road(x, y) : PAVE.d(x, y)); // to the middle of the road
ROADS.big = lineIndex([Object.assign([...ROADS[1]], { w: ROADS[1].w })], false); // the interstate, to its edge
// Where a road meets a creek. h: which way the road runs. big: the interstate
const BRIDGES = [];
for (const r of ROADS)
  for (let i = 1; i < r.length; i++)
    for (const s of WATER.segs) {
      const a = r[i - 1],
        b = r[i];
      if (!crossing(a, b, s)) continue;
      const t = ((s.a.x - a.x) * s.dy - (s.a.y - a.y) * s.dx) / ((b.x - a.x) * s.dy - (b.y - a.y) * s.dx),
        p = { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), h: Math.atan2(b.x - a.x, b.y - a.y), w: r.w, big: r.w > 12, road: r.name };
      const skew = Math.abs(Math.sin(p.h - Math.atan2(s.dx, s.dy)));
      p.len = Math.min(150, (2 * s.w1 + 10) / Math.max(0.35, skew) + 26);
      if (!BRIDGES.some(q => dist(q, p) < 50)) BRIDGES.push(p);
    }

// The closest point on some lines, how far it is, and which way the line runs there
function nearOn(lines, p, max = 1e9) {
  let b = null,
    bd = max;
  for (const r of lines)
    for (let i = 1; i < r.length; i++) {
      const a = r[i - 1],
        q = r[i],
        dx = q.x - a.x,
        dy = q.y - a.y,
        t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1),
        x = a.x + dx * t,
        y = a.y + dy * t,
        d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) {
        bd = d;
        b = { x, y, d, h: Math.atan2(dx, dy) };
      }
    }
  return b;
}
const roadNear = (p, max) => nearOn(ROADS, p, max);
const closest = (line, p) => nearOn([line], p);
// kinds of place soldiers do not visit on their rounds
const offRound = p => p.kind === 'peak' || p.kind === 'hide';
// Where buildings stand. r: turn, the front looks along (sin r, cos r). w, d: half sizes as drawn. at: the place it belongs to
const BUILT = [];
{
  const add = (kind, x, y, r, at) => BUILT.push({ kind, x, y, r, w: (STRUCT[kind].w * LIFE) / 2, d: (STRUCT[kind].d * LIFE) / 2, at });
  const corners = (b, pad) =>
    [-1, -0.5, 0, 0.5, 1].flatMap(i =>
      [-1, -0.5, 0, 0.5, 1].map(j => ({
        x: b.x + i * (b.w + pad) * Math.cos(b.r) + j * (b.d + pad) * Math.sin(b.r),
        y: b.y - i * (b.w + pad) * Math.sin(b.r) + j * (b.d + pad) * Math.cos(b.r),
      })),
    );
  const inside = (p, b, pad) => {
    const dx = p.x - b.x,
      dy = p.y - b.y;
    return Math.abs(dx * Math.cos(b.r) - dy * Math.sin(b.r)) < b.w + pad && Math.abs(dx * Math.sin(b.r) + dy * Math.cos(b.r)) < b.d + pad;
  };
  const fits = (b, pad) =>
    corners(b, 0).every(q => riverD(q.x, q.y) > RIVER_W + 10 && roadD(q.x, q.y) > 26 && inMap(q)) &&
    !BUILT.some(o => dist(o, b) < 220 && (corners(b, pad).some(q => inside(q, o, 0)) || corners(o, pad).some(q => inside(q, b, 0))));
  const size = k => ({ w: (STRUCT[k].w * LIFE) / 2, d: (STRUCT[k].d * LIFE) / 2 });
  // single places first, so that towns fill in round them
  for (const p of PLACES) {
    const L = LAYOUT[p.id];
    if (!L || !L.main) continue;
    const n = roadNear(p),
      s = size(L.main);
    let face = n.d < 260 ? Math.atan2(n.x - p.x, n.y - p.y) : 0.6,
      b = null;
    // back from the road until it fits, then to either side, then across the road. Never with a creek between it and its road
    for (let k = 0; k < 120 && !b; k++) {
      if (k === 60) face += Math.PI;
      const back = s.d + ((STRUCT[L.main].porch || 0) + (L.back || 0)) * LIFE + 14 + (k % 6) * 10,
        off = Math.ceil((((k % 60) / 6) | 0) / 2) * 14 * ((k / 6) & 1 ? 1 : -1),
        q = { kind: L.main, x: p.x - Math.sin(face) * back + Math.cos(face) * off, y: p.y - Math.cos(face) * back - Math.sin(face) * off, r: face, ...s };
      if (fits(q, 12) && !(n.d < 260 && overWater(q, n))) b = q;
    }
    if (!b) throw new Error('No room for the building at ' + p.id);
    add(b.kind, b.x, b.y, face, p.id);
    for (const [k, right, behind] of L.with || []) {
      const q = {
        kind: k,
        x: b.x + (Math.cos(face) * right - Math.sin(face) * behind) * LIFE,
        y: b.y - (Math.sin(face) * right + Math.cos(face) * behind) * LIFE,
        r: face,
        ...size(k),
      };
      if (fits(q, 4) || (k === 'pumps' && riverD(q.x, q.y) > RIVER_W + 22)) add(k, q.x, q.y, face, p.id);
    }
  }
  for (const p of PLACES) {
    const L = LAYOUT[p.id];
    if (!L || !L.homes) continue;
    const spots = [],
      R_ = 170 + p.n * 14;
    for (const r of ROADS)
      if (!(r.w > 12))
        for (let i = 1; i < r.length; i++) {
          const a = r[i - 1],
            b = r[i],
            n = Math.ceil(dist(a, b) / 9),
            h = Math.atan2(b.x - a.x, b.y - a.y);
          for (let k = 0; k < n; k++) {
            const q = { x: lerp(a.x, b.x, k / n), y: lerp(a.y, b.y, k / n) };
            if (dist(q, p) < R_) for (const s of [-1, 1]) spots.push({ ...q, face: h + (s * Math.PI) / 2, w: r.w });
          }
        }
    // no road: a loose ring of homes facing each other
    if (!spots.length)
      for (let a = 0; a < 40; a++)
        spots.push({
          x: p.x + Math.cos(a * 2.4) * (30 + a * 5),
          y: p.y + Math.sin(a * 2.4) * (30 + a * 5),
          face: Math.atan2(-Math.cos(a * 2.4), -Math.sin(a * 2.4)),
          w: 0,
        });
    spots.sort((a, b) => dist(a, p) - dist(b, p));
    const rnd = mulberry(p.x);
    for (const k of L.homes) {
      const s = size(k),
        extra = rnd() * 16;
      for (const q of spots) {
        const back = q.w + s.d + (STRUCT[k].porch || 0) * LIFE + 14 + extra,
          b = { kind: k, x: q.x - Math.sin(q.face) * back, y: q.y - Math.cos(q.face) * back, r: q.face, ...s };
        if (!fits(b, 14)) continue;
        add(k, b.x, b.y, b.r, p.id);
        if (k === 'church') {
          // the graves lie up the hill behind it, or beside it
          for (const [i, j] of [
            [0, -1],
            [1, 0],
            [-1, 0],
          ]) {
            const c = size('cemetery'),
              u = i * (s.w + c.w + 12),
              v = j * (s.d + c.d + 12),
              g = { kind: 'cemetery', x: b.x + Math.cos(b.r) * u + Math.sin(b.r) * v, y: b.y - Math.sin(b.r) * u + Math.cos(b.r) * v, r: b.r, ...c };
            if (!fits(g, 4)) continue;
            add('cemetery', g.x, g.y, g.r, p.id);
            break;
          }
        }
        break;
      }
    }
  }
}
// Footpath: the Appalachian Trail comes along the ridge, crosses the interstate at the gap, and goes on over the hill
const TRAIL = [
  [2380, 9390],
  [2560, 9270],
  [2760, 9190],
  [2960, 9130],
  [3110, 9060],
  [3231, 9001],
  [3350, 8985],
  [3500, 8990],
  [3680, 9060],
  [3900, 9100],
  [4180, 9210],
].map(([x, y]) => ({ x, y }));
{
  const q = closest(TRAIL, { x: 3010, y: 9110 }),
    s = STRUCT.shelter;
  BUILT.push({
    kind: 'shelter',
    x: q.x - Math.cos(q.h) * 34,
    y: q.y + Math.sin(q.h) * 34,
    r: q.h + Math.PI / 2,
    w: (s.w * LIFE) / 2,
    d: (s.d * LIFE) / 2,
    at: 'GAP',
  });
}
// The family's cabin looks over its yard. It is the last in the list, because saved games know buildings by their number. It is no place on the map of the valley:
// nobody but the family knows that it is there
{
  const s = STRUCT.cabin,
    x = CAMP0.x,
    y = CAMP0.y - CABIN.behind;
  PLACE.CABIN = { id: 'CABIN', name: 'the cabin', kind: 'home', x, y, n: 0 };
  BUILT.push({ kind: 'cabin', x, y, r: 0, w: (s.w * LIFE) / 2, d: (s.d * LIFE) / 2, at: 'CABIN' });
}
// The gravel ramp for trucks that lost their brakes coming down from the gap
const RAMP = (() => {
  const r = ROADS[1],
    a = r[54],
    b = r[51],
    h = Math.atan2(b.x - a.x, b.y - a.y);
  return [0, 1, 2, 3, 4].map(k => ({
    x: a.x + Math.sin(h) * k * 75 + Math.cos(h) * -(22 + k * k * 4.5),
    y: a.y + Math.cos(h) * k * 75 - Math.sin(h) * -(22 + k * k * 4.5),
  }));
})();
// Paved lots. w, d: half sizes, laid like a building
const LOTS = [];
{
  const o = PLACE.OVERLOOK,
    t = PLACE.TRUCKSTOP,
    n = nearOn([ROADS[1]], t),
    b = BUILT.find(b => b.at === 'TRUCKSTOP'),
    k = Math.sign((b.x - n.x) * Math.cos(n.h) - (b.y - n.y) * Math.sin(n.h)) || 1;
  LOTS.push({ at: 'OVERLOOK', x: o.x - 32, y: o.y - 14, r: Math.PI, w: 50, d: 30 });
  LOTS.push({ at: 'TRUCKSTOP', x: n.x + Math.cos(n.h) * k * 84, y: n.y - Math.sin(n.h) * k * 84, r: n.h, w: 58, d: 150 });
  for (const b of BUILT)
    if (/^(store|station|garage|clinic|post)$/.test(b.kind)) {
      const d = b.kind === 'store' ? 34 : 13;
      LOTS.push({ at: b.at, x: b.x + Math.sin(b.r) * (b.d + d), y: b.y + Math.cos(b.r) * (b.d + d), r: b.r, w: b.w + 6, d });
    }
}
const inLot = (x, y, pad = 0) =>
  LOTS.some(b => {
    const dx = x - b.x,
      dy = y - b.y;
    return (
      Math.abs(dx) < 220 &&
      Math.abs(dy) < 220 &&
      Math.abs(dx * Math.cos(b.r) - dy * Math.sin(b.r)) < b.w + pad &&
      Math.abs(dx * Math.sin(b.r) + dy * Math.cos(b.r)) < b.d + pad
    );
  });
// Ground cut and filled for building: the inspection stop takes the height of the interstate beside it, and the overlook and every
// building stand on a level pad. Creek beds and roads are left alone
{
  const level = (b, edge, h) => {
    const put = [],
      R_ = Math.hypot(b.w, b.d) + edge * 2,
      c = v => clamp(Math.round(v / HR), 0, HN - 1);
    for (let j = c(b.y - R_); j <= c(b.y + R_); j++)
      for (let i = c(b.x - R_); i <= c(b.x + R_); i++) {
        const dx = i * HR - b.x,
          dy = j * HR - b.y,
          u = Math.max(0, Math.abs(dx * Math.cos(b.r) - dy * Math.sin(b.r)) - b.w),
          v = Math.max(0, Math.abs(dx * Math.sin(b.r) + dy * Math.cos(b.r)) - b.d),
          k = 1 - sstep(edge * 0.6, edge * 1.6, Math.hypot(u, v)),
          x = i * HR,
          y = j * HR;
        if (!k || riverD(x, y) < RIVER_W + 8 || roadD(x, y) < 12) continue;
        const q = j * HN + i;
        put.push([q, lerp(HGT[q], h(x, y), k)]);
      }
    for (const [q, v] of put) HGT[q] = v;
  };
  for (const b of LOTS) {
    if (b.at === 'TRUCKSTOP') {
      level(b, HR, (x, y) => {
        const n = nearOn([ROADS[1]], { x, y });
        return hAt(n.x, n.y);
      });
    } else if (b.at === 'OVERLOOK') {
      const h = hAt(b.x, b.y);
      level(b, HR, () => h);
    }
  }
  for (const b of BUILT) {
    const h = hAt(b.x, b.y);
    level(b, HR, () => h);
  }
}
// Nothing big grows on a footpath, a ramp or a lot
const PATHS = lineIndex([Object.assign([...TRAIL], { w: 7 }), Object.assign([...RAMP], { w: 17 })], false),
  kept = (x, y) => PATHS.d(x, y) < 0 || inLot(x, y, 6);
// Homes whose people have left, with boards over the windows. i: its number in BUILT
const boardedUp = (b, i) => /^(farmA|farmB|trailer)$/.test(b.kind) && (b.at === 'ORCHARD' || (i * 7919 + 13) % 10 < 3);
const onBuilt = (x, y, pad) =>
  BUILT.some(b => {
    const dx = x - b.x,
      dy = y - b.y;
    if (Math.abs(dx) > 100 || Math.abs(dy) > 100) return false;
    return Math.abs(dx * Math.cos(b.r) - dy * Math.sin(b.r)) < b.w + pad && Math.abs(dx * Math.sin(b.r) + dy * Math.cos(b.r)) < b.d + pad;
  });

// Things to find in Flag Pond. Each stands by a building: metres to its right, and metres in front of its middle.
// They are true, not known: the player has to see them. side: whose they are
const SIGNS = {};
for (const [id, side, name, kind, n, right, front] of [
  ['CHALK', 'resistance', 'chalk mark on a barn', 'tobacco', 0, 0, 5.6],
  ['CACHE', 'resistance', 'hidden supply cache', 'farmA', 1, 3, -12],
  ['ANTENNA', 'resistance', 'covered antenna', 'trailer', 0, -2, -6],
  ['CELLAR', 'resistance', 'cellar where people meet', 'farmB', 1, 8, -3],
  ['GUARDED', 'enemy', 'guarded building', 'post', 0, 0, 6],
  ['PARKED', 'enemy', 'parked patrol truck', 'post', 0, -7.5, 1],
  ['NOTICES', 'enemy', 'posted notices', 'church', 0, 5.5, 9],
  ['RATIONS', 'enemy', 'ration line', 'store', 0, 5, 9.5],
]) {
  const L = BUILT.filter(o => o.kind === kind && (o.at === 'FLAGPOND' || o.at === 'STORE')),
    b = L[n % L.length],
    at = (i, j) => ({
      x: b.x + (Math.cos(b.r) * right * i + Math.sin(b.r) * front * j) * LIFE,
      y: b.y + (Math.cos(b.r) * front * j - Math.sin(b.r) * right * i) * LIFE,
    }),
    // the other side of the building, if something stands there
    p =
      [at(1, 1), at(-1, 1), at(1, 1.35), at(-1, 1.35), at(1, -1), at(-1, -1)].find(q => id === 'CHALK' || (!onBuilt(q.x, q.y, 5) && roadD(q.x, q.y) > 13)) ||
      at(1, 1);
  SIGNS[id] = { id, side, name, r: b.r, ...p };
}

// 40 m grid used for woods, roads and routes
const PN = W / HR,
  WOOD = new Float32Array(PN * PN),
  ROAD = new Uint8Array(PN * PN),
  WET = new Uint8Array(PN * PN), // cells a creek runs through
  PH = new Float32Array(PN * PN);
const pIdx = (x, y) => clamp((y / HR) | 0, 0, PN - 1) * PN + clamp((x / HR) | 0, 0, PN - 1);
for (const r of ROADS)
  for (let i = 1; i < r.length; i++) {
    const a = r[i - 1],
      b = r[i],
      n = Math.ceil(dist(a, b) / 12) || 1;
    for (let k = 0; k <= n; k++) ROAD[pIdx(lerp(a.x, b.x, k / n), lerp(a.y, b.y, k / n))] = 1;
  }
for (const s of WATER.segs) {
  const n = Math.ceil(Math.sqrt(s.L2) / 10);
  for (let k = 0; k <= n; k++) WET[pIdx(s.a.x + (s.dx * k) / n, s.a.y + (s.dy * k) / n)] = 1;
}
for (let j = 0; j < PN; j++)
  for (let i = 0; i < PN; i++) {
    const k = j * PN + i,
      x = (i + 0.5) * HR,
      y = (j + 0.5) * HR,
      h = hAt(x, y);
    PH[k] = h;
    // fields lie along the roads and creeks. The slopes are forest, up to the grass on top of Big Bald
    let w = nWood(x, y) * 0.75 + nFine(x, y) * 0.25 + sstep(90, 330, Math.min(roadD(x, y), riverD(x, y) + 130)) * 0.5 - 0.28;
    w -= sstep(BALD - 60, BALD + 20, h + (nFine(x, y) - 0.5) * 60);
    w = clamp((w - 0.2) * 3, 0, 1);
    if (WET[k]) w *= 0.3;
    if (ROAD[k]) w *= 0.15;
    for (const p of PLACES) {
      if (p.kind === 'hide') continue;
      const r = p.kind === 'town' ? 230 : p.kind === 'peak' ? 90 : 110,
        q = Math.hypot(p.x - x, p.y - y);
      if (q < r) w *= sstep(r * 0.5, r, q);
    }
    for (const p of LP_POS) if (Math.hypot(p.x - x, p.y - y) < 80) w = 0;
    WOOD[k] = w;
  }
{
  const k = pIdx(CAMP0.x, CAMP0.y);
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (i || j) WOOD[k + j * PN + i] = Math.max(WOOD[k + j * PN + i], 0.85);
  WOOD[k] = 0.4;
}
const woodAt = (x, y) => (STAGE ? 0 : WOOD[pIdx(x, y)]),
  wetAt = (x, y) => riverD(x, y) < RIVER_W && !BRIDGES.some(b => Math.hypot(b.x - x, b.y - y) < b.len / 2);

// mode: 'foe' for patrols, or one of the TRAVEL styles
function cellCost(k, m) {
  let c;
  if (m === 'foe') c = ROAD[k] ? 0.55 : 1 + WOOD[k] * 1.1;
  else if (m === 'fast') c = ROAD[k] ? 0.6 : 1 + WOOD[k] * 0.6;
  else if (m === 'drive') c = ROAD[k] ? 0.2 : 1.5 + WOOD[k];
  else if (m === 'hidden') c = ROAD[k] ? 3 : 2.6 - WOOD[k] * 1.6;
  else c = ROAD[k] ? 0.9 : 1 + WOOD[k] * 0.35;
  if (WET[k] && !ROAD[k]) c = m === 'foe' ? 5 : m === 'hidden' ? 3.4 : m === 'drive' ? 9 : 2.8; // creeks here can be waded
  return c;
}
const slopeF = s => clamp(1 - Math.abs(s) * 1.7 - Math.max(0, s) * 0.6, 0.28, 1.05);
const gScore = new Float32Array(PN * PN),
  came = new Int32Array(PN * PN),
  done = new Uint8Array(PN * PN);
// near: the player picked this leg, so keep close to the line between its ends instead of finding a better way round
function findPath(a, b, foe = 'careful', near = false) {
  // A* over the grid, adapted from Frontlines
  const s = pIdx(a.x, a.y),
    t = pIdx(b.x, b.y);
  if (s === t) return [{ x: b.x, y: b.y }];
  const lx = b.x - a.x,
    ly = b.y - a.y,
    l2 = lx * lx + ly * ly || 1,
    off = n => {
      const px = ((n % PN) + 0.5) * HR - a.x,
        py = (((n / PN) | 0) + 0.5) * HR - a.y,
        u = clamp((px * lx + py * ly) / l2, 0, 1);
      return 1 + Math.max(0, Math.hypot(px - u * lx, py - u * ly) - HR) / HR;
    };
  near = near && foe !== 'drive'; // a truck has to keep to the road
  gScore.fill(Infinity);
  came.fill(-1);
  done.fill(0);
  const tx = t % PN,
    ty = (t / PN) | 0,
    hk = k => {
      const dx = Math.abs((k % PN) - tx),
        dy = Math.abs(((k / PN) | 0) - ty);
      return (Math.max(dx, dy) + 0.414 * Math.min(dx, dy)) * HR * (foe === 'foe' ? 0.52 : foe === 'fast' ? 0.57 : foe === 'drive' ? 0.19 : 0.85);
    };
  const hp = [],
    hq = [];
  const push = (k, p) => {
    let i = hp.length;
    hp.push(p);
    hq.push(k);
    while (i) {
      const q = (i - 1) >> 1;
      if (hp[q] <= p) break;
      hp[i] = hp[q];
      hq[i] = hq[q];
      i = q;
    }
    hp[i] = p;
    hq[i] = k;
  };
  const pop = () => {
    const r = hq[0],
      p = hp.pop(),
      k = hq.pop(),
      n = hp.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= n) break;
        if (c + 1 < n && hp[c + 1] < hp[c]) c++;
        if (hp[c] >= p) break;
        hp[i] = hp[c];
        hq[i] = hq[c];
        i = c;
      }
      hp[i] = p;
      hq[i] = k;
    }
    return r;
  };
  gScore[s] = 0;
  push(s, hk(s));
  while (hp.length) {
    const k = pop();
    if (done[k]) continue;
    if (k === t) break;
    done[k] = 1;
    const x = k % PN,
      y = (k / PN) | 0,
      ck = cellCost(k, foe);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx,
          ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= PN || ny >= PN) continue;
        const n = ny * PN + nx;
        if (done[n]) continue;
        const L = (dx && dy ? 1.414 : 1) * HR,
          g = gScore[k] + ((L * (ck + cellCost(n, foe))) / 2 / slopeF((PH[n] - PH[k]) / L)) * (near ? off(n) : 1);
        if (g < gScore[n]) {
          gScore[n] = g;
          came[n] = k;
          push(n, g + hk(n));
        }
      }
  }
  const out = [];
  for (let k = t; k !== -1 && k !== s; k = came[k]) out.push({ x: ((k % PN) + 0.5) * HR, y: (((k / PN) | 0) + 0.5) * HR });
  out.reverse();
  out[out.length - 1] = { x: b.x, y: b.y };
  // drop points that lie on a straight run
  return out.filter((p, i) => {
    if (!i || i === out.length - 1) return true;
    const a = out[i - 1],
      c = out[i + 1];
    return Math.abs((p.x - a.x) * (c.y - p.y) - (p.y - a.y) * (c.x - p.x)) > 1;
  });
}
const speedAt = (p, q) => {
  if (STAGE) return 1 / 0.9;
  const d = dist(p, q) || 1,
    st = Math.min(d, 40),
    x = p.x + ((q.x - p.x) / d) * st,
    y = p.y + ((q.y - p.y) / d) * st,
    k = pIdx(p.x, p.y);
  return slopeF((hAt(x, y) - hAt(p.x, p.y)) / st) / (ROAD[k] ? 0.9 : wetAt(p.x, p.y) ? 3.5 : 1 + WOOD[k] * 0.35);
};

// Trees: autumn hardwoods low down, dark conifers near the crests. Each is [x, height, y, random, random]
let forest = null;
function trees() {
  if (forest) return forest;
  const rnd = mulberry(5),
    hard = [],
    con = [];
  for (let i = 0; i < 40000; i++) {
    const x = rnd() * W,
      y = rnd() * W,
      w = woodAt(x, y);
    if (rnd() > w || riverD(x, y) < 40 || Math.hypot(x - CAMP0.x, y - CAMP0.y) < 85 || Math.hypot(x - PLACE.CABIN.x, y - PLACE.CABIN.y) < CABIN.clear + 12)
      continue;
    const h = hAt(x, y);
    (h > 1330 + rnd() * 160 || rnd() < 0.12 ? con : hard).push([x, h, y, rnd(), rnd()]);
  }
  return (forest = { hard, con });
}
const SOLIDS = []; // buildings, filled in as they are placed: centre, half width, half depth, turn
function canSee(a, b, eye = 1.7) {
  // line of sight over the hills
  const d = dist(a, b),
    n = Math.ceil(d / 35),
    ha = hAt(a.x, a.y) + eye,
    hb = hAt(b.x, b.y) + 1.5;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (hAt(lerp(a.x, b.x, t), lerp(a.y, b.y, t)) > lerp(ha, hb, t)) return false;
  }
  return true;
}

// Radio path loss in dB. Free space or two-ray ground loss, plus one knife edge for the worst hill
// (and part of the next worst), plus woods near each end. UHF suffers more from hills and leaves.
// a short antenna held against the body wastes a lot; a wire in a tree less; a proper mast little (dB)
const antLoss = h => (h < 3 ? 17 : h < 6 ? 11 : 6);
function pathLoss(a, ha, b, hb, mhz) {
  const d = Math.max(30, dist(a, b)),
    n = clamp(Math.ceil(d / 70), 4, 90),
    lam = 300 / mhz,
    A = hAt(a.x, a.y),
    B = hAt(b.x, b.y),
    za = A + ha,
    zb = B + hb;
  let sum = 0,
    v1 = -9,
    v2 = -9,
    v1t = 0;
  const vs = [];
  for (let i = 1; i < n; i++) {
    const t = i / n,
      h = hAt(lerp(a.x, b.x, t), lerp(a.y, b.y, t));
    sum += h;
    const c = h + 3 - lerp(za, zb, t),
      v = c * Math.sqrt((2 / lam) * (1 / (d * t) + 1 / (d * (1 - t))));
    vs.push(v);
    if (v > v1) {
      v1 = v;
      v1t = t;
    }
  }
  vs.forEach((v, i) => {
    if (Math.abs((i + 1) / n - v1t) > 0.16 && v > v2) v2 = v;
  });
  const mean = sum / (n - 1),
    ea = ha + Math.max(0, A - mean),
    eb = hb + Math.max(0, B - mean);
  const J = v => (v < -0.75 ? 0 : 6.9 + 20 * Math.log10(Math.sqrt((v - 0.1) ** 2 + 1) + v - 0.1)),
    fs = 32.45 + 20 * Math.log10(mhz) + 20 * Math.log10(d / 1000),
    tr = 40 * Math.log10(d) - 20 * Math.log10(ea * eb);
  const leaf = (woodAt(a.x, a.y) * (ha < 6 ? 1 : 0.4) + woodAt(b.x, b.y) * (hb < 6 ? 1 : 0.4)) * (mhz > 300 ? 8 : 4);
  return Math.max(fs, tr) + J(v1) + 0.6 * J(v2) + leaf + antLoss(ha) + antLoss(hb);
}
const gridRef = p => {
  const f = v => String(clamp(Math.floor(v / 100), 0, 99)).padStart(2, '0');
  return f(p.x) + f(p.y);
};
const placeNear = (p, r = 330) => PLACES.filter(q => dist(p, q) < r).sort((a, b) => dist(a, p) - dist(b, p))[0];
const bearing = (a, b) => ((Math.atan2(b.x - a.x, a.y - b.y) * 180) / Math.PI + 360) % 360;
