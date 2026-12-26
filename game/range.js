// The firing range of the demo: every weapon, with the game's own bullets, armor and cover, away from the game itself.
// It puts the game you were playing aside whole, flattens an empty corner of the valley, and gives everything back when you leave.
// Rules only, no screen: the ground, the targets and the panel are drawn by rangeview.js. Numbers are in RANGE in data.js.
// F.range is null in the game. fight.js calls in here from shoot(), killFoe() and foesStep().

// A game with nobody in it but the one who shoots, and a flat field to shoot over
function rangeEnter() {
  if (F.range) return F.range;
  trees(); // worked out from the real valley before that is flattened
  const o = { kept: { G, ground: [HGT, WOOD, ROAD, WET].map(a => a.slice()), solids: SOLIDS.length }, lv: 4, side: false, night: false, can: false },
    { x, y } = RANGE.at,
    h = hAt(x, y);
  F.range = o;
  newGame(1);
  Object.assign(G, { patrols: [], posts: [], law: [], trucks: [], decoys: [], t: 13 * 60, wx: 'fair' });
  const p = P(RANGE.who),
    t = G.teams.find(q => q.people.includes(p.id));
  G.teams = [t];
  Object.assign(t, { x, y, people: [p.id], tasks: [], path: [], radio: null });
  t.bag.charge = t.bag.nade = RANGE.charges;
  p.second = null;
  p.worn.back = null;
  HGT.fill(h);
  for (const a of [WOOD, ROAD, WET]) a.fill(0);
  bareGround();
  for (const k in RANGE.heavy) {
    GUNS[k] = { ...FOE_GUNS[k], ...RANGE.heavy[k].gun };
    WEAPONS[k] = { fire: 3, rounds: GUNS[k].mag, use: GUNS[k].mag, ...RANGE.heavy[k].as };
  }
  layRange(o);
  wipe();
  return o;
}
// Everything as it was. The game goes on from the same minute
function rangeLeave() {
  const o = F.range;
  if (!o) return;
  G = o.kept.G;
  [HGT, WOOD, ROAD, WET].forEach((a, i) => a.set(o.kept.ground[i]));
  for (const b of o.walls) SOLIDS.splice(SOLIDS.indexOf(b), 1);
  for (const k in RANGE.heavy) {
    delete GUNS[k];
    delete WEAPONS[k];
  }
  BRUSH.cells.clear();
  F.range = null;
}
// No brush here: what grows is remembered square by square, and must be forgotten again afterwards
function bareGround() {
  BRUSH.cells.clear();
  BRUSH.camp = G.camp.x + ',' + G.camp.y;
  const i0 = Math.floor(RANGE.at.x / PLOT),
    j0 = Math.floor(RANGE.at.y / PLOT);
  for (let i = i0 - 4; i <= i0 + 4; i++) for (let j = j0 - 8; j <= j0 + 4; j++) BRUSH.cells.set(i * 1000 + j, new Float32Array(FINE * FINE));
}
// Where everything stands. walls also go in SOLIDS, trunks are what stemList gives in place of the woods
function layRange(o) {
  const { x, y } = RANGE.at,
    C = RANGE.cover;
  Object.assign(o, { men: [], papers: [], cover: [], walls: [], stems: [] });
  const wall = (kind, x_, y_, w, d, h, m) => {
      const b = { o: { visible: true }, kind, x: x_, y: y_, w: w / 2, d: d / 2, h, r: 0, m };
      SOLIDS.push(b);
      o.walls.push(b);
      return b;
    },
    man = (x_, d, name) => o.men.push({ x: x + x_, y: y - d, d, name });
  for (const r of RANGE.rows) {
    man(r.man, r.d, 'Soldier');
    const w = RANGE.paper * LIFE,
      b = wall('paper', x + r.paper, y - r.d, w, 0.4, (AIM.chest + RANGE.paper / 2) * LIFE, 'board');
    o.papers.push({ x: b.x, y: b.y, d: r.d, holes: [], wall: b });
  }
  for (const c of C.list) {
    const at = { ...c, x: x + c.x, y: y - C.d };
    if (c.m === 'tree') o.stems.push([at.x, at.y, c.r, 20, 0, 0.5, 0]);
    else if (c.m === 'car') at.wall = wall('car', at.x, at.y, 29, 10.6, 10, 'car');
    else at.wall = wall('cover', at.x, at.y, 9, 1, 6.6, c.m); // the head shows over it
    o.cover.push(at);
    // straight behind it, as seen from the middle of the line
    const hide = (u, back, name) => man(((c.x + u) * (C.d + back)) / C.d, C.d + back, 'Behind the ' + name);
    if (c.m === 'car') {
      hide(-7, C.back + 4, 'car doors');
      hide(9.5, C.back + 4, 'car engine');
    } else hide(0, C.back, c.name.toLowerCase());
  }
  // banks of earth, in pieces: a long wall is only looked at when its middle is near
  const [l, r] = RANGE.side;
  for (let a = l + 32.5; a < r; a += 65) wall('bank', x + a, y - RANGE.end - 14, 66, 28, 30, 'hard');
  for (const a of [l - 9, r + 9]) for (let d = 20; d < RANGE.end + 30; d += 80) wall('bank', x + a, y - d, 18, 81, 13, 'hard');
}
// Fresh targets on the line, once the one who shoots is there
function rangeStart() {
  const o = F.range;
  F.foes = o.men.map((m, i) => ({
    p: 'RANGE',
    i,
    role: 'rifle',
    gun: 'ak',
    name: m.name,
    x: m.x,
    y: m.y,
    v: 0,
    cd: 0,
    rel: 0,
    kick: 0,
    seen: true,
    spot: true,
  }));
  F.foes.forEach(mendTarget);
  takeGun(o.gun || 'ar15');
}
function mendTarget(f) {
  const lv = F.range.lv;
  Object.assign(f, {
    hp: 100,
    dead: false,
    bleed: 0,
    limp: false,
    arm: false,
    fatal: false,
    hitN: 0,
    ar: lv ? 100 : 0,
    lv: lv || 2,
    h: F.range.side ? Math.PI / 2 : 0,
  });
}
function takeGun(w) {
  const m = lead(),
    p = P(m.id),
    o = F.range;
  o.gun = p.weapon = w;
  p.sight = o.sight || null;
  p.can = o.can && canFor(w) ? 1 : 0;
  Object.assign(m, { mag: GUNS[w].mag, rel: 0, cd: 0.3, arm: false, limp: false });
  F.held = true; // a finger already on the trigger does not fire the next one
  o.last = null;
  fillGun(p);
}
// The other sight a gun can come with
function changeSight() {
  const p = P(lead().id),
    L = GUNS[p.weapon].sights;
  if (L) p.sight = F.range.sight = L[(L.indexOf(sightOf(p)) + 1) % L.length];
  return !!L;
}
const fillGun = p => (p.ammo = Math.max(p.ammo, GUNS[p.weapon].mag * RANGE.mags)),
  nextGun = n => takeGun(RANGE.list[(RANGE.list.indexOf(F.range.gun) + n + RANGE.list.length) % RANGE.list.length]),
  fitRangeCan = () => {
    F.range.can = !F.range.can;
    const p = P(lead().id);
    p.can = F.range.can && canFor(p.weapon) ? 1 : 0;
  },
  wearLevel = lv => {
    F.range.lv = lv;
    F.foes.forEach(mendTarget);
  },
  turnTargets = () => {
    F.range.side = !F.range.side;
    F.foes.forEach(mendTarget);
  };
// New paper, everyone up, and the count from the start
function wipe() {
  const o = F.range;
  o.papers.forEach(q => (q.holes = []));
  Object.assign(o, { shots: 0, hits: 0, last: null, paper: null, n: (o.n || 0) + 1 });
  F.foes.forEach(mendTarget);
}
// In place of the soldiers' own thinking: they stand there, bleed, fall and get up
function rangeStep(dt) {
  const L = lead(),
    p = L && P(L.id);
  if (!L) return;
  fillGun(p);
  if (!L.down) Object.assign(L, { hp: 100, bleed: 0 }); // nobody is hurt by their own charge here
  F.t.bag.charge = F.t.bag.nade = RANGE.charges;
  if (F.arrows.length > 40) F.arrows.shift();
  for (const f of F.foes) {
    f.kick = Math.max(0, f.kick - dt * 7);
    if (f.dead) {
      if (F.s - f.downT > RANGE.up) mendTarget(f);
      continue;
    }
    if (f.bleed) {
      f.hp -= f.bleed * dt;
      if (f.hp <= 0) killFoe(f, true);
    } else if (f.hurtT > 0 && F.s - f.hurtT > RANGE.mend) {
      mendTarget(f);
      f.hurtT = 0;
    }
  }
}
function rangeDown(f, bled) {
  Object.assign(f, { dead: true, hp: 0, bleed: 0, downT: F.s, hurtT: 0 });
  const k = F.range.last;
  if (bled && k && k.f === f) k.bled = F.s - k.t;
}
// One round or pellet, along heading h, that ended as o (from bullet() in fight.js). first: the first of its shot
function rangeRound(who, h, o, w, first) {
  const K = F.range,
    id = GUNS[w].ammo;
  if (first) {
    K.shots++;
    K.last = { w, id, t: F.s, n: 0, kind: 'miss', what: o.what, d: o.d };
  }
  const k = K.last,
    hit = () => k.n++ || K.hits++;
  for (const q of K.papers) {
    const d = (who.y - q.y) / -Math.cos(h);
    if (!(d > 0) || d > o.d + 0.6) continue;
    const u = (who.x + Math.sin(h) * d - q.x) / LIFE,
      v = (o.path(d) - hAt(q.x, q.y)) / LIFE - AIM.chest;
    if (Math.max(Math.abs(u), Math.abs(v)) > RANGE.paper / 2) continue;
    hit();
    q.holes.push({ u, v, id });
    if (q.holes.length > RANGE.holes) q.holes.shift();
    K.paper = q;
    const speed = flown(id, d).v;
    Object.assign(k, { kind: 'paper', d, u, v, speed, E: joules(id, speed), q });
  }
  if (!o.q) return;
  hit();
  o.q.hitN++;
  // of several pellets the worst is shown
  if (k.r && k.r.dmg >= o.r.dmg) return;
  Object.assign(k, {
    kind: 'man',
    f: o.q,
    d: o.d,
    u: o.u,
    v: o.h,
    r: o.r,
    E: o.r.E,
    speed: Math.sqrt((2 * o.r.E) / (AMMO[id].gr * 6.479891e-5)),
    lv: o.q.ar > 0 ? o.q.lv : 0,
  });
}
// How a paper was hit: the widest distance between two holes, and where their middle is, in centimetres
function groupOf(q) {
  const L = q.holes,
    n = L.length;
  if (!n) return null;
  let wide = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) wide = Math.max(wide, Math.hypot(L[i].u - L[j].u, L[i].v - L[j].v));
  const mean = k => (L.reduce((s, a) => s + a[k], 0) / n) * 100;
  return { n, wide: wide * 100, right: mean('u'), up: mean('v') };
}
