// Seeing and hiding: brush, noise, how far off you can be seen, losing a chase, and what a look is worth.
// Rules only, no screen. The numbers are in STEALTH in data.js.

// ---- Brush. The ground is planted here, so what you see growing is what hides you ----
const vn = (x, y) => {
  // smooth noise, 0 to 1
  const i = Math.floor(x),
    j = Math.floor(y),
    a = x - i,
    b = y - j,
    h = (p, q) => {
      const s = Math.sin(p * 127.1 + q * 311.7) * 43758.5453;
      return s - Math.floor(s);
    },
    u = a * a * (3 - 2 * a),
    v = b * b * (3 - 2 * b);
  return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v);
};
// No crops against a wall, nor in the yard of a place that is not a farm
const inYard = (x, y) =>
  BUILT.some(b => Math.hypot(x - b.x, y - b.y) < Math.hypot(b.w, b.d) + (/^(FARM|ORCHARD)$/.test(b.at) || PLACE[b.at].kind === 'town' ? 14 : 70));
// Stubble fields, 0 to 1. w: how wooded the spot is
function cropAt(x, y, w, rd = riverD(x, y)) {
  if (w >= 0.25 || rd <= 60 || roadD(x, y) <= 30) return 0;
  if ((roadD(x, y) <= 60 && ROADS.big.d(x, y) <= 14) || hAt(x, y) >= 960 || inLot(x, y, 12)) return 0;
  const q = Math.floor(x / 210 + y / 900) * 3 + Math.floor(y / 170) * 7,
    e = Math.min(1, Math.min((y / 170) % 1, 1 - ((y / 170) % 1)) * 12);
  return ((q % 5) + 5) % 5 < 2 && !inYard(x, y) ? e * (1 - w * 3) : 0;
}
const PLOT = 100; // the side of one planted square, in metres
// Everything small that grows in one square, always the same for the same spot. Each is [x, y, size, tint]
function plantsIn(i, j) {
  const x0 = i * PLOT,
    y0 = j * PLOT,
    cx = x0 + PLOT / 2,
    cy = y0 + PLOT / 2,
    c = G.camp,
    tall = [],
    low = [],
    bush = [],
    rk = [[], []],
    r = mulberry((i * 7919) ^ (j * 104729)),
    wet = (x, y) => riverD(x, y) < RIVER_W + 6 || (ROAD[pIdx(x, y)] && roadD(x, y) < 12) || (roadD(x, y) < 34 && ROADS.big.d(x, y) < 3) || kept(x, y),
    town = PLACES.filter(p => Math.hypot(p.x - cx, p.y - cy) < 330),
    near = SOLIDS.filter(b => Math.hypot(b.x - cx, b.y - cy) < 120),
    yardD = (x, y) => Math.min(Math.hypot(x - c.x, y - c.y), Math.hypot(x - CAMP0.x, y - CAMP0.y)), // the yard of the cabin stays trodden when they have gone
    inB = (x, y) => boxD(CABIN_AT, { x, y }) < 3 || near.some(b => Math.hypot(x - b.x, y - b.y) < Math.max(b.w, b.d) + 3);
  for (let a = 0; a < 21; a++)
    for (let b = 0; b < 21; b++) {
      const x = x0 + ((a + r()) * PLOT) / 21,
        y = y0 + ((b + r()) * PLOT) / 21,
        p = r(),
        z = r(),
        t = r();
      if (wet(x, y) || inB(x, y)) continue;
      const d = yardD(x, y),
        w = woodAt(x, y),
        crop = cropAt(x, y, w) > 0.4,
        yard = town.some(q => Math.hypot(x - q.x, y - q.y) < (q.kind === 'town' ? 60 : 55)),
        f =
          vn(x * 0.014, y * 0.014) * 0.6 +
          vn(x * 0.06 + 9, y * 0.06) * 0.4 +
          (0.6 - w) * 0.08 -
          (d < 54 ? 1 : d < 84 ? 0.12 : 0) -
          (yard ? 0.22 : 0) -
          (crop ? 0.5 : 0);
      if (f > 0.57 && p < 0.72) tall.push([x, y, 0.7 + z * 0.55, t]);
      else if (p < (d < 40 ? 0.04 : d < 66 || yard ? 0.22 : crop ? 0.1 : 0.42)) low.push([x, y, 0.7 + z * 0.8, t]);
    }
  for (let a = 0; a < 5; a++)
    for (let b = 0; b < 5; b++) {
      const x = x0 + (a + r()) * 20,
        y = y0 + (b + r()) * 20,
        q = r(),
        z = r(),
        t = r(),
        rd = riverD(x, y),
        bank = rd < RIVER_W + 15;
      if (yardD(x, y) < 60 || inB(x, y)) continue;
      if (bank) {
        if (rd > RIVER_W - 7 && q < 0.7) rk[(i + j) & 1].push([x, y, 0.7 + z * z * 3, t]);
        continue;
      }
      if (wet(x, y)) continue;
      if (q < 0.28) bush.push([x, y, 0.7 + z * 0.8, t]);
      else if (q < 0.4) rk[(i + j) & 1].push([x, y, 0.7 + z * z * 3.6, t]);
    }
  return { tall, low, bush, rk };
}
// How thick the brush is, square by square, on a 5 m grid
const BRUSH = { cells: new Map(), camp: '' },
  FINE = 20;
function brushCell(i, j) {
  const camp = G.camp.x + ',' + G.camp.y;
  if (camp !== BRUSH.camp || BRUSH.cells.size > 900) {
    BRUSH.camp = camp;
    BRUSH.cells.clear();
  }
  const key = i * 1000 + j;
  let g = BRUSH.cells.get(key);
  if (g) return g;
  g = new Float32Array(FINE * FINE);
  const s = PLOT / FINE,
    P_ = plantsIn(i, j),
    add = (L, reach, k) => {
      for (const q of L) {
        const u = (q[0] - i * PLOT) / s - 0.5,
          v = (q[1] - j * PLOT) / s - 0.5,
          r = (reach * q[2]) / s;
        for (let b = Math.max(0, Math.ceil(v - r)); b <= Math.min(FINE - 1, v + r); b++)
          for (let a = Math.max(0, Math.ceil(u - r)); a <= Math.min(FINE - 1, u + r); a++) if ((a - u) ** 2 + (b - v) ** 2 < r * r) g[b * FINE + a] += k;
      }
    };
  add(P_.tall, 5.5, 0.4);
  add(P_.bush, 5, 0.6);
  for (let k = 0; k < g.length; k++) g[k] = Math.min(1, g[k]);
  BRUSH.cells.set(key, g);
  return g;
}
// 0 is bare ground, 1 is thick, waist-high brush: enough to hide someone lying down
function brushAt(x, y) {
  if (STAGE || x < 0 || y < 0 || x >= W || y >= W) return 0;
  const i = Math.floor(x / PLOT),
    j = Math.floor(y / PLOT);
  return brushCell(i, j)[Math.floor(((y - j * PLOT) / PLOT) * FINE) * FINE + Math.floor(((x - i * PLOT) / PLOT) * FINE)];
}
// The best hiding place within r metres. away: someone to keep clear of
function bestCover(q, r, away) {
  let b = { x: q.x, y: q.y },
    bs = -1;
  for (let k = 0; k < 25; k++) {
    const a = k * 2.4,
      e = r * Math.sqrt(k / 24),
      o = { x: q.x + Math.cos(a) * e, y: q.y + Math.sin(a) * e };
    if (!inMap(o) || wetAt(o.x, o.y) || ROAD[pIdx(o.x, o.y)]) continue;
    const s = brushAt(o.x, o.y) + woodAt(o.x, o.y) * 0.7 - e / (r * 5) + (away ? (dist(o, away) - dist(q, away)) / (r * 2.5) : 0);
    if (s > bs) {
      bs = s;
      b = o;
    }
  }
  return b;
}

// ---- On the map: how exposed a whole group is. 1 is walking carefully in the open by day ----
function exposure(t) {
  const lying = t.hide > G.t,
    b = lying || t.still ? coverNow(t) : t.gait === 'hidden' ? brushAt(t.x, t.y) * 0.5 : 0;
  let r = lerp(1, 0.25, woodAt(t.x, t.y));
  if (isNight()) r *= 0.42;
  if (lying) r *= 0.3;
  else if (t.still) r *= 0.5;
  if (has(t, 'scout')) r *= 0.8;
  r *= hideOf(t, t.still || lying);
  r *= 1 + Math.max(0, t.people.length - 2) * 0.07;
  if (!t.still) r *= TRAVEL[t.gait || 'careful'].seen;
  if (t.station && t.still) r *= 0.3;
  if (safeHouse(t)) r *= 0.5;
  if (t.smoked > G.t) r *= AMBUSH.chase.seen;
  if (wetAt(t.x, t.y)) r *= 0.55; // down between the banks
  return r * lerp(1, STEALTH.mapBrush, b);
}
// People who stop pick the thickest brush within a few steps. Worked out once for each place they stop
function coverNow(t) {
  const c = t.cov;
  if (c && Math.abs(c.x - t.x) < 4 && Math.abs(c.y - t.y) < 4) return c.b;
  let b = 0;
  for (const [x, y] of [
    [0, 0],
    [14, 0],
    [-14, 0],
    [0, 14],
    [0, -14],
  ])
    b = Math.max(b, brushAt(t.x + x, t.y + y));
  t.cov = { x: t.x, y: t.y, b };
  return b;
}
// How far this patrol, or a sentry, can see this team
const visR = (p, t) =>
  520 *
  clearAir(p, t) *
  exposure(t) *
  (dressed(t) && p.mode !== 'hunt' ? 0.55 : 1) *
  (looksPlain(t) && p.mode !== 'hunt' ? FOLK.plain : 1) *
  (p.mode === 'ambush' ? 0.8 : 1);

// ---- On foot: how far one soldier can see or hear one of your people ----
function brushHides(m, f) {
  const own = brushAt(m.x, m.y);
  let r = lerp(1, !m.low ? STEALTH.brush.stand : m.v > 3 ? STEALTH.brush.crawl : STEALTH.brush.lie, own);
  if (f && m.low) {
    // brush between the two of you helps as well, close in front of whoever is hiding
    const d = dist(m, f);
    for (const k of [8, 16, 24, 32]) if (k < d - 8) r *= 1 - STEALTH.brush.screen * brushAt(m.x + ((f.x - m.x) / d) * k, m.y + ((f.y - m.y) / d) * k);
  }
  return r;
}
function hearRange(p, m, f) {
  const nose = p.dog && !wetAt(m.x, m.y) ? STEALTH.nose * noseIn() : 0;
  if (m.v < 2) return nose;
  const kind = m.v > FIELD.ours * 1.15 ? 'fast' : m.v < FIELD.ours * 0.62 ? 'hidden' : 'careful';
  return Math.max(nose, STEALTH.hear[kind] * (1 + brushAt(m.x, m.y) * 0.3) * (isNight() ? 1.25 : 1) * quieter() * (f && f.v > 3 ? 0.6 : 1));
}
// How far off a soldier facing you would pick out the easiest of your people to see. This is about your own people, so the player may know it
const seenFrom = () => Math.max(0, ...standing().map(m => spotRange({}, m)));

// ---- Half noticed: a patrol stops, and two of them come to look ----
// F.wary[patrol] = { x, y, till, who }. Afterwards they are bored of it for a while, until rest
function waryStep(p, L, at) {
  const w = F.wary[p.id];
  if (w && F.s > w.rest) {
    delete F.wary[p.id];
    return;
  }
  if (p.fight || p.mode === 'ambush') return;
  if (w) {
    if (at && F.s < w.till && p.note > 0.4) Object.assign(w, { x: at.x, y: at.y, till: Math.min(w.t + STEALTH.lookMost, Math.max(w.till, F.s + 7)) });
    if (F.s < w.till) p.pause = G.t + 1;
    return;
  }
  if (!at || p.note < STEALTH.wary) return;
  const off = () => (Math.random() - 0.5) * 2 * STEALTH.vague;
  F.wary[p.id] = {
    x: at.x + off(),
    y: at.y + off(),
    t: F.s,
    till: F.s + lerp(...STEALTH.look, Math.random()),
    rest: F.s + STEALTH.lookMost + STEALTH.bored,
    who: L.filter(f => f.role !== 'marksman')
      .sort((a, b) => dist(a, at) - dist(b, at))
      .slice(0, 2)
      .map(f => f.i),
  };
}
const isWary = p => !!F.wary[p.id] && F.s < F.wary[p.id].till;
function waryMove(f, p, dt) {
  const w = F.wary[p.id],
    k = w.who.indexOf(f.i);
  if (F.s - w.t < 1.2 || k < 0 || p.lp === 'fixed') f.v = 0;
  else goTo(f, { x: w.x + (k ? 9 : -9), y: w.y + (k ? 6 : -6) }, FIELD.walk * 0.6, dt, 3);
  if (f.v < 1) {
    const look = k >= 0 && dist(f, w) < 14 ? F.s * 0.9 + k * 3 : headTo(f, w);
    f.h += wrap(look - f.h) * (1 - Math.exp(-dt * 4));
  }
}
// Searching for someone, soldiers walk in a line abreast instead of in two files
const inLine = (i, h) => {
  const a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * STEALTH.line,
    b = -Math.ceil(i / 2) * 3;
  return { x: a * Math.cos(h) + b * Math.sin(h), y: -a * Math.sin(h) + b * Math.cos(h) };
};

// ---- Losing them on the map ----
const allyNear = (q, r) => G.towns.find(o => o.ally && !o.wronged && dist(PLACE[o.id], q) < r),
  safeHouse = t => !!t.house && dist(t.house, t) < 130 && !!allyNear(t, 200);
// The chance, each minute they are out of sight, that a patrol gives up on this team
function loseChance(p, t) {
  const night = isNight(),
    d = dist(p, t);
  let c = STEALTH.run[0] + woodAt(t.x, t.y) * STEALTH.run[1] + (night ? 0.02 : 0) + (t.split ? 0.03 : 0) - (G.en.heat[hc(t)] > 45 ? 0.012 : 0);
  c += SKY.lose.rain * weather().rain + SKY.lose.snow * weather().snow + SKY.lose.fog * fogAt(t);
  if (wetAt(t.x, t.y)) c = 0.4;
  if (t.hide > G.t) {
    const b = coverNow(t);
    c = d < lerp(140, 60, b) ? 0 : 0.035 + b * 0.03;
    // they stand where they last saw you, and nobody is there
    if (d > STEALTH.near * 5 && dist(p, p.lastK) < 45) c = STEALTH.empty;
  }
  if (t.smoked > G.t) c = Math.max(c, AMBUSH.chase.lose);
  if (safeHouse(t)) c = Math.max(c, STEALTH.house);
  if (has(t, 'scout')) c *= 1.5;
  if (p.dog && !wetAt(t.x, t.y)) c *= 0.5;
  if (droneSees(t)) c *= 0.2; // somebody tells them where to look
  return c;
}
// Out of sight, they can only guess where you have got to. A dog knows
function guessAt(p, t) {
  const e = p.dog && !wetAt(t.x, t.y) ? 0 : STEALTH.guess;
  return { x: clamp(t.x + rr(-e, e), 80, W - 80), y: clamp(t.y + rr(-e, e), 80, W - 80), t: G.t };
}
function waterNear(t, away, min, max) {
  let b = null,
    bs = 1e9;
  for (let r = min; r <= max; r += 40)
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 6.283,
        q = { x: t.x + Math.cos(a) * r, y: t.y + Math.sin(a) * r };
      if (!inMap(q) || !wetAt(q.x, q.y) || dist(q, away) < dist(t, away) * 0.8) continue;
      const s = r - dist(q, away) * 0.4;
      if (s < bs) {
        bs = s;
        b = q;
      }
    }
  return b;
}
// What a group being chased can be told to do. The button's words, what is said on the air, and where it sends them (null if it can't be done)
const CHASE = {
  ground: {
    name: 'Go to ground',
    tip: 'Hide in the nearest thick cover. Works if they are not close behind, and badly against a dog.',
    say: 'GO TO GROUND',
    to: (t, p) => {
      const q = bestCover(t, 110, p);
      return [{ kind: 'hide', x: q.x, y: q.y, how: 'careful' }];
    },
    none: '',
  },
  water: {
    name: 'Take to the water',
    tip: 'Wade a creek, then hide. It breaks the trail and throws off a dog, but wading is slow and open.',
    say: 'TAKE TO THE WATER',
    to: (t, p) => {
      const a = waterNear(t, p, 0, 900),
        b = a && waterNear(a, p, 120, 360);
      if (!a) return null;
      const c = bestCover(b || a, 110, p);
      return [
        { kind: 'move', x: a.x, y: a.y, how: 'careful' },
        ...(b ? [{ kind: 'move', x: b.x, y: b.y, how: 'careful', straight: true }] : []),
        { kind: 'hide', x: c.x, y: c.y, how: 'careful' },
      ];
    },
    none: 'There is no creek within reach.',
  },
  house: {
    name: 'Run for friends',
    tip: 'Hide in a town that trusts us. Soldiers may come back and search it, which costs trust.',
    say: 'HIDE WITH FRIENDS',
    to: t => {
      const o = G.towns
        .filter(q => q.ally && !(q.seen && q.seen.wronged) && q.known && dist(PLACE[q.id], t) < STEALTH.houseReach)
        .sort((a, b) => dist(PLACE[a.id], t) - dist(PLACE[b.id], t))[0];
      return o && [{ kind: 'hide', x: PLACE[o.id].x, y: PLACE[o.id].y, how: 'careful', house: true }];
    },
    none: 'No friendly town is within reach.',
  },
  smoke: {
    name: 'Throw smoke and run',
    tip: 'Uses a smoke grenade. For a few minutes they are hard to see and easier to lose.',
    say: 'POP SMOKE AND RUN',
    to: (t, p) => smokeAway(t, p), // ambush.js
    none: 'They have no smoke grenade with them.',
  },
};
function chaseOrder(t, id) {
  const p = G.patrols.find(q => q.id === t.hunt),
    path = teamPath(t);
  if (!path && !onLine(t) && !atCamp(t)) return 'They cannot hear you.';
  if (!p) return 'Nobody is after them now.';
  const ks = CHASE[id].to(t, p);
  if (!ks) return CHASE[id].none;
  if (path && !atCamp(t)) transmit(path.slice(0, -1), t.id + ' ' + CHASE[id].say, { key: t.key });
  t.tasks = ks;
  t.path = [];
  t.work = 0;
  t.hide = 0;
  t.run = true;
  return null;
}
// They reached the place they were told to hide in
function goToGround(t, k) {
  t.house = k.house ? { x: k.x, y: k.y } : null;
  if (t.hunt) t.run = false;
}
// Soldiers who lose someone beside a friendly town sometimes come back and take it out on the town
function afterChase(t) {
  if (safeHouse(t) && R() < STEALTH.houseBlame) reprisal(t, 'people they were chasing vanished');
}
// Brushing out boot prints and walking back over stones: the trail behind them goes cold
function coverTracks(t) {
  const L = G.tracks.filter(k => k.id === t.id && dist(k, t) < STEALTH.cover.reach);
  for (const k of L) k.s = +(k.s * STEALTH.cover.left).toFixed(2);
  for (const k of L.slice(-3)) k.cut = 1;
  return L.length;
}

// ---- What a look is worth ----
// 0 to 1: how well this team can make out something at q
const eyesOn = (t, q) =>
  clamp(
    (has(t, 'scout') ? 1 : 0.75) *
      (1 - dist(t, q) / STEALTH.farthest) *
      (isNight() ? nightEyes(t, 0.55) : 1) *
      wornBest(t, 'eyes') *
      clearAir(t, q) *
      (t.still ? 1 : 0.85) *
      (hungry(t) ? 0.85 : 1),
    0,
    1,
  );
// How many soldiers they think they saw. sure: they counted every one
function countOf(t, p) {
  const e = eyesOn(t, p);
  if (e > STEALTH.sure) return { n: p.n, sure: true };
  const off = Math.round((R() + R() - 1) * (1 - e) * STEALTH.miscount * p.n);
  return { n: Math.max(1, p.n + off), sure: false };
}
const about = c => (c.sure ? '' : 'about ') + c.n;
// While they watch a place: how good the view was, and who really came by
function watchTick(t, k, dt) {
  const w = (k.look = k.look || { q: 0, mins: 0, met: [] });
  w.q += eyesOn(t, k) * (canSee(t, k) ? 1 : 0.35) * dt;
  w.mins += dt;
  for (const p of G.patrols) {
    if (p.out || dist(p, k) > 900 || !seesFoe(t, p)) continue;
    const m = w.met.find(q => q.id === p.id);
    if (!m) w.met.push({ id: p.id, t: Math.round(G.t), ...countOf(t, p), way: p.path[0] ? compass(p, p.path[p.path.length - 1]) : '' });
    else if (!m.sure) {
      const c = countOf(t, p);
      if (c.sure) Object.assign(m, c);
    }
  }
}
const lookLetter = k => {
  const q = k.look && k.look.mins ? k.look.q / k.look.mins : 0.5;
  return q >= STEALTH.letter[0] ? 'A' : q >= STEALTH.letter[1] ? 'B' : 'C';
};
const metText = k => {
  const L = (k.look && k.look.met) || [];
  if (!L.length) return '';
  return (
    (L.length > 1 ? `${L.length} patrols: ` : 'One patrol: ') +
    L.map(m => `${about(m)} soldiers at ${clock(m.t)}${m.way ? ', heading ' + m.way : ''}`).join('; ') +
    '.'
  );
};
// Who else says the same about this place. Someone your people have proved wrong counts for nothing
function agreeing(r) {
  const here = p => dist(p, r) < 500,
    fresh = p => Math.abs((p.t ?? r.t) - r.t) < STEALTH.together,
    cons = new Set(G.claims.filter(c => here(c) && fresh(c) && c.verdict !== 'contradicted' && (c.kind === 'post') === !!r.post).map(c => c.con)).size,
    air = G.intercepts.some(i => i.out && i.at && here(i.at) && fresh(i)) ? 1 : 0,
    ours = G.reports.some(q => q !== r && q.team !== r.team && here(q) && fresh(q)) ? 1 : 0;
  return { n: cons + air + ours, cons, air, ours };
}
// The letter is how well it was seen and never changes. The number falls as others agree and climbs as the report gets old
const ageing = r => STEALTH.old.filter(a => G.t - r.t > a).length;
const gradeOf = r => (r.rel || r.grade[0]) + clamp(Math.max(1, 3 - agreeing(r).n) + ageing(r), 1, 5);
function regrade() {
  for (const r of G.reports) {
    const g = gradeOf(r);
    if (g === r.grade) continue;
    if (+g[1] < +r.grade[1]) log('good', `Another source agrees with the report on ${r.name}. It is now graded ${g}.`, r);
    r.grade = g;
  }
}
const gradeWhy = r => {
  const a = agreeing(r),
    by = [a.cons && `${a.cons} contact${a.cons > 1 ? 's' : ''}`, a.air && 'a message we decoded', a.ours && 'another of our people'].filter(Boolean);
  return (
    { A: 'Seen clearly', B: 'Seen fairly well', C: 'Poorly seen: too dark, too far or no clear view' }[r.grade[0]] +
    '. ' +
    (by.length ? `Backed up by ${by.join(' and ')}.` : 'Nobody else has confirmed it.') +
    (ageing(r) ? ' It is getting old, so things may have changed.' : '')
  );
};
