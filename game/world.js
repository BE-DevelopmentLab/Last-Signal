// The valley: ground, woods, water, roads, route finding, line of sight and radio paths.
const W = 8000,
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
const riverX = y => 3950 + 620 * Math.sin((y / 8000) * 5.4 + 0.5) + 170 * Math.sin(y / 760);
function rawH(x, y) {
  const d = x - riverX(y),
    a = Math.abs(d),
    floor = 330 - y * 0.006;
  const n = (nBig(x, y) - 0.5) * 150 + (nMid(x, y) - 0.5) * 130 + (nSml(x, y) - 0.5) * 38;
  const hill = sstep(330, 1500, a);
  let h = floor + sstep(20, 330, a) * 10 + hill * (110 + n);
  const crestW = -2150 + 200 * Math.sin(y / 1300),
    crestE = 2050 + 180 * Math.sin(y / 1100 + 2);
  h +=
    330 * Math.exp(-(((d - crestW) / 620) ** 2)) * (0.82 + 0.36 * nBig(x + 900, y)) +
    300 * Math.exp(-(((d - crestE) / 580) ** 2)) * (0.82 + 0.36 * nBig(x, y + 900));
  const spur = Math.exp(-(((y - 4200 - d * 0.08) / 380) ** 2)); // the Narrows: spurs from both ridges pinch the valley
  h += 330 * spur * sstep(150, 950, a);
  // the camp hollow: a bowl on the west side with a rim that hides it, and shields its radio
  const cy = 3180,
    cd = Math.hypot(d + 1180, y - cy);
  h -= 95 * Math.exp(-((cd / 270) ** 2));
  h += 85 * Math.exp(-(((cd - 620) / 190) ** 2)) * sstep(-250, -700, d);
  return h;
}
const HGT = new Float32Array(HN * HN);
for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) HGT[j * HN + i] = rawH(i * HR, j * HR);
function hAt(x, y) {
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
const RIVER_W = 34,
  riverD = (x, y) => Math.abs(x - riverX(y));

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
const PLACES = PLACE_DEFS.map(d => {
  let p = { x: riverX(d.y) + d.dr, y: d.y };
  if (d.kind === 'peak') p = localTop(p.x, p.y, 420);
  return { ...d, ...p };
});
const PLACE = Object.fromEntries(PLACES.map(p => [p.id, p]));
const LP_POS = LP_SPOTS.map(d => localTop(riverX(d.y) + d.dr, d.y, 300));
const CAMP0 = { x: riverX(3180) - 1180, y: 3180 };

// Roads: the state route follows the river, crosses at the Narrows, and side roads reach the places
const ROADS = (() => {
  const main = [];
  for (let y = 0; y <= W; y += 80) {
    const side = 250 - 500 * sstep(4100, 4260, y);
    main.push({ x: riverX(y) + side, y });
  }
  const r = [main],
    at = y => main[Math.round(y / 80)];
  const link = (id, y) => {
    const p = PLACE[id],
      q = at(y);
    r.push([0, 0.33, 0.66, 1].map((t, i) => ({ x: lerp(q.x, p.x, t), y: lerp(q.y, p.y, t) + (i % 3 ? 26 : 0) })));
  };
  link('HARLOW', 1150);
  link('PINEFORK', 6900);
  link('SCHOOL', 2250);
  link('STORE', 3300);
  link('ORCHARD', 5500);
  // a second crossing in the south reaches the clinic, garage, quarry and fire station
  const e = [];
  for (let y = 4400; y <= 7400; y += 80) e.push({ x: riverX(y) + 300, y });
  r.push(e);
  r.push([at(6000), { x: riverX(6000) + 300, y: 6000 }]);
  r.push([{ x: riverX(6240) + 300, y: 6240 }, PLACE.QUARRY]);
  r.push([{ x: riverX(4640) + 300, y: 4640 }, PLACE.CONVOY]);
  r.push([at(4100), { x: riverX(4400) + 300, y: 4400 }]);
  return r;
})();
const BRIDGES = [{ y: 4180 }, { y: 6000 }].map(b => ({ x: riverX(b.y), y: b.y }));

// 40 m grid used for woods, roads and routes
const PN = W / HR,
  WOOD = new Float32Array(PN * PN),
  ROAD = new Uint8Array(PN * PN),
  WET = new Uint8Array(PN * PN),
  PH = new Float32Array(PN * PN);
const pIdx = (x, y) => clamp((y / HR) | 0, 0, PN - 1) * PN + clamp((x / HR) | 0, 0, PN - 1);
for (const r of ROADS)
  for (let i = 1; i < r.length; i++) {
    const a = r[i - 1],
      b = r[i],
      n = Math.ceil(dist(a, b) / 12) || 1;
    for (let k = 0; k <= n; k++) ROAD[pIdx(lerp(a.x, b.x, k / n), lerp(a.y, b.y, k / n))] = 1;
  }
for (let j = 0; j < PN; j++)
  for (let i = 0; i < PN; i++) {
    const k = j * PN + i,
      x = (i + 0.5) * HR,
      y = (j + 0.5) * HR,
      d = riverD(x, y);
    PH[k] = hAt(x, y);
    WET[k] = d < RIVER_W ? 1 : 0;
    let w = nWood(x, y) * 0.75 + nFine(x, y) * 0.25 + sstep(350, 900, d) * 0.42 - 0.28;
    w = clamp((w - 0.2) * 3, 0, 1);
    if (WET[k]) w = 0;
    if (ROAD[k]) w *= 0.15;
    for (const p of PLACES) {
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
const woodAt = (x, y) => WOOD[pIdx(x, y)],
  wetAt = (x, y) => riverD(x, y) < RIVER_W && !BRIDGES.some(b => Math.abs(b.y - y) < 60);

// mode: 'foe' for patrols, or one of the TRAVEL styles
function cellCost(k, m) {
  let c;
  if (m === 'foe') c = ROAD[k] ? 0.55 : 1 + WOOD[k] * 1.1;
  else if (m === 'fast') c = ROAD[k] ? 0.6 : 1 + WOOD[k] * 0.6;
  else if (m === 'drive') c = ROAD[k] ? 0.2 : 1.5 + WOOD[k];
  else if (m === 'hidden') c = ROAD[k] ? 3 : 2.6 - WOOD[k] * 1.6;
  else c = ROAD[k] ? 0.9 : 1 + WOOD[k] * 0.35;
  if (WET[k] && !ROAD[k]) c = m === 'foe' ? 9 : m === 'hidden' ? 6 : 5;
  return c;
}
// The closest point on a road, how far it is, and which way the road runs there
function roadNear(p, max = 1e9) {
  let b = null,
    bd = max;
  for (const r of ROADS)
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
const slopeF = s => clamp(1 - Math.abs(s) * 1.7 - Math.max(0, s) * 0.6, 0.28, 1.05);
const gScore = new Float32Array(PN * PN),
  came = new Int32Array(PN * PN),
  done = new Uint8Array(PN * PN);
function findPath(a, b, foe = 'careful') {
  // A* over the grid, adapted from Frontlines
  const s = pIdx(a.x, a.y),
    t = pIdx(b.x, b.y);
  if (s === t) return [{ x: b.x, y: b.y }];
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
          g = gScore[k] + (L * (ck + cellCost(n, foe))) / 2 / slopeF((PH[n] - PH[k]) / L);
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
  for (let i = 0; i < 26000; i++) {
    const x = rnd() * W,
      y = rnd() * W,
      w = woodAt(x, y);
    if (rnd() > w || riverD(x, y) < 60 || Math.hypot(x - CAMP0.x, y - CAMP0.y) < 85) continue;
    const h = hAt(x, y);
    (h > 760 + rnd() * 160 || rnd() < 0.12 ? con : hard).push([x, h, y, rnd(), rnd()]);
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
  const f = v => String(clamp(Math.floor(v / 100), 0, 79)).padStart(2, '0');
  return f(p.x) + f(p.y);
};
const placeNear = (p, r = 330) => PLACES.filter(q => dist(p, q) < r).sort((a, b) => dist(a, p) - dist(b, p))[0];
const bearing = (a, b) => ((Math.atan2(b.x - a.x, a.y - b.y) * 180) / Math.PI + 360) % 360;
