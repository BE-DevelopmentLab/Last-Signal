// Stopping trucks: by shooting the engine or the driver, with a tree or a car across the road, or with a charge. And cutting down trees, which works anywhere.
// Loaded after raidplan.js, and before raidfoot.js where fight.js is there too. Brad's wishes of Dec 29, 2026.
// engineHarm(ammo, v), tr.eng, tr.stopped and tr.driver belong to the weapons thread. What stands here under those names is only used until theirs is there.
//   G.cut: the trees somebody has cut at, by place: { x, y, r, tall, at (0 to 1), a (which way it falls), down, clear }
const BLOCK = {
  prep: { fire: 0, tree: 30, car: 5, charge: 12 }, // minutes a blocking force needs in its place
  spot: { fire: [0, 0], tree: [0.18, 0.4], car: [0.3, 0.6], charge: [0.04, 0.12] }, // chance that a driver sees it in time: at night, by day
  odds: { trap: 4, short: 2, rolling: 2.6 }, // what a blocking force is worth more: trucks stopped among them, stopped short, or shot at while they drive on
  window: 9, // seconds a truck is in their sights
  hit: { base: 0.16, skill: 0.4, night: 0.6 }, // chance that a round aimed at the front of a moving truck finds the engine
  driver: 0.022, // and that a round finds the driver
  far: 60, // metres they shoot from
  time: [0.45, 0.45], // chance that a charge goes off at the right moment: anyone, and what skill adds
  blast: 0.8, // share of those in the first truck who die in it
  loss: { won: 0.08, lost: 0.2 },
  blocks: 2, // of explosive for a charge that destroys a truck
  seats: 4, // soldiers in a truck
  clear: 25, // minutes soldiers need to drag a tree off the road
};
const BLOCK_BY = {
  fire: ['Shoot the engine', 'Needs nothing. Hunting rifles do it much sooner than an AR-15.'],
  tree: ['Tree', 'They are there half an hour earlier to cut one. A driver may see it and stop short.'],
  car: ['Park a car', 'They drive there and leave the car across the road. It may not run afterwards.'],
  charge: ['Charge', 'Uses up two blocks of whoever goes to the meeting. It has to go off at the right moment.'],
};
// Cutting. secs: of your own time for a tree 30 cm thick, and minutes: how far the clock moves on meanwhile. Twice as thick takes four times as long
const FELL = {
  secs: 28,
  minutes: 10,
  thick: 0.3,
  rest: 0.35, // metres it lies off the ground, on its own broken limbs
  push: 0.2, // metres through: a truck shoves anything thinner off the road
  tool: { fellaxe: 1, hatchet: 2.2 }, // times as long
  two: 1.7, // times as quick when somebody helps
  hinge: 0.9, // so far, and it still stands until you drop it
  drop: 1.5, // seconds for the last strokes
  fall: 2.6, // seconds on the way down
  hear: 45, // metres at life size within which soldiers notice the strokes, slowly
  crush: { foe: 250, us: 65 },
};
if (typeof engineHarm === 'undefined')
  globalThis.engineHarm = (id, v) => {
    const a = AMMO[id];
    if (!a || a.stuck || a.fps < 2000) return 0; // pistols, shotguns and the .44 only dent it
    const v0 = a.fps * 0.3048,
      e = 0.5 * a.gr * 6.479891e-5 * v * v,
      soft = clamp((v / v0 - 0.45) / 0.35, 0, 1); // slowed down, it no longer goes through the block
    return Math.min(0.5, ((e * a.gr) / 3.83e6) * soft);
  };
const blockWay = a => a.stop || 'fire',
  blockPrep = a => (a.job === 'block' ? BLOCK.prep[blockWay(a)] : 0),
  blockHost = () => teamOf(G.plan.host),
  speedOut = (id, m) => (typeof flown === 'function' ? flown(id, m).v : AMMO[id].fps * 0.3048 * (1 - m * 0.0011));
// Why not, or null
function blockNo(a, how) {
  if (!BLOCK_BY[how]) return 'No such way.';
  if (how === 'car' && a.by === 'foot') return 'They need a car to leave one there. Have them drive.';
  if (how === 'charge' && !a.charge) {
    const t = isTeam(a.who) ? teamOf(a.who) : blockHost(),
      used = G.plan.parts.filter(b => b !== a && b.job === 'block' && b.stop === 'charge').length;
    if (!t || (t.bag.charge || 0) < (used + 1) * BLOCK.blocks) return `They need ${BLOCK.blocks} blocks of explosive, and nobody at the meeting has them.`;
  }
  return null;
}
const blockWords = a => {
  if (blockWay(a) !== 'fire') return BLOCK_BY[blockWay(a)][1];
  const n = blockNeeds(a);
  return n === Infinity ? 'None of their guns stops an engine. Give them another way.' : `With what they carry, about ${n} hits on the engine stop a truck.`;
};
// The hits it takes with the guns they have, for the words on the screen
function blockNeeds(a) {
  const L = partPeople(a).map(p => engineHarm(GUNS[p.weapon].ammo, speedOut(GUNS[p.weapon].ammo, BLOCK.far)));
  const mean = L.reduce((s, v) => s + v, 0) / Math.max(1, L.length);
  return mean > 0 ? Math.ceil(1 / mean) : Infinity;
}
function blockTake(a) {
  if (blockWay(a) !== 'charge' || a.charge) return;
  const t = isTeam(a.who) ? teamOf(a.who) : blockHost();
  t.bag.charge -= BLOCK.blocks;
  a.charge = t.id;
}
function blockGive(a) {
  const t = a.charge && teamOf(a.charge);
  if (t && a.st !== 'gone') t.bag.charge = (t.bag.charge || 0) + BLOCK.blocks;
  a.charge = null;
}
// Is it ready? They have been in their place long enough
const blockReady = a => blockWay(a) === 'fire' || (a.st !== 'move' && G.t >= (a.in ?? a.told ?? a.place) + BLOCK.prep[blockWay(a)] * 0.9);
// What a volley does to a truck that drives by: the rounds come out of their pockets
function blockShoot(a, skill) {
  let harm = 0,
    driver = false,
    shots = 0;
  for (const p of partPeople(a)) {
    const g = GUNS[p.weapon],
      n = Math.min(p.ammo || 0, Math.max(1, Math.round((BLOCK.window * (g.auto ? 2.5 : 1)) / (g.pace || 1.35)))),
      one = engineHarm(g.ammo, speedOut(g.ammo, BLOCK.far)),
      k = (BLOCK.hit.base + BLOCK.hit.skill * skill) * (isNight() ? BLOCK.hit.night : 1);
    p.ammo -= n;
    shots += n;
    for (let i = 0; i < n; i++) {
      if (R() < k) harm += one;
      if (R() < BLOCK.driver * (0.5 + skill) && AMMO[g.ammo].cls > 1) driver = true;
    }
  }
  return { harm, driver, shots, stopped: harm >= 1 || driver };
}
// Trucks with h.n soldiers come down the road to a blocking force. Returns how many get through. line(text): what is told afterwards
function blockRoad(a, h, line) {
  const g = grpOf(a.who),
    t = teamOf(a.who),
    who = partName(a),
    skill = g ? g.skill : t && has(t, 'soldier', 'scout') ? 0.85 : 0.6,
    lit = +!isNight();
  let way = blockWay(a),
    n = h.n,
    adv = BLOCK.odds.rolling,
    stopped = false;
  if (!blockReady(a) || (way === 'charge' && !a.charge)) way = 'fire';
  if (way === 'tree' || way === 'car') {
    stopped = true;
    if (R() < BLOCK.spot[way][lit]) {
      adv = BLOCK.odds.short;
      line(`The driver saw the ${way} across the road and stopped short of the ${who}.`);
    } else {
      adv = BLOCK.odds.trap;
      line(`The trucks came up to the ${way} across the road and could not go on.`);
    }
    if (way === 'car' && R() < 0.4) a.wreck = true;
  } else if (way === 'charge') {
    a.charge = null;
    if (R() < BLOCK.time[0] + BLOCK.time[1] * skill && R() > BLOCK.spot.charge[lit]) {
      const dead = Math.min(n, Math.round(Math.min(n, BLOCK.seats) * BLOCK.blast));
      n -= dead;
      stopped = true;
      adv = BLOCK.odds.trap;
      line(`The ${who} set off the charge under the first truck. ${dead} never got out.`);
    } else line(`The charge of the ${who} went off at the wrong moment.`);
  }
  if (!stopped) {
    const s = blockShoot(a, skill);
    stopped = s.stopped;
    if (stopped)
      line(s.harm >= 1 ? `The ${who} shot the engine of the first truck to pieces.` : `The ${who} hit the driver, and the first truck went off the road.`);
    else line(s.shots ? `The ${who} hit the trucks, but the engines went on running.` : `The ${who} had nothing left to shoot with.`);
  }
  if (n <= 0) {
    line(`Nobody drove on.`);
    return 0;
  }
  // trucks that drive on are gone in a moment
  if (!stopped) {
    hurtPart(a, BLOCK.loss.won);
    line(`${n} soldiers got through.`);
    return n;
  }
  const us = strength(partPeople(a)) * adv,
    win = R() < us / (us + foeStrength(n));
  hurtPart(a, win ? BLOCK.loss.won : BLOCK.loss.lost);
  if (win) {
    line(`The ${who} held the road. The trucks never got there.`);
    return 0;
  }
  const left = Math.max(1, n - ri(3));
  line(`The soldiers fought their way past the ${who}. ${left} went on, on foot.`);
  return left;
}

// ---------- Trees ----------
const treeKey = q => `${q[0].toFixed(1)},${q[1].toFixed(1)}`,
  treeThick = r => (0.4 * r) / THICK, // metres through, at life size
  treeWork = r => (treeThick(r) / FELL.thick) ** 2,
  cuts = () => (G.cut = G.cut || {}),
  treeTip = c => ({ x: c.x + Math.sin(c.a) * c.tall, y: c.y + Math.cos(c.a) * c.tall });
// What lies there, shaped like everything else in SOLIDS
const treeBox = (c, o = c.aside || c) => ({
  x: o.x + (Math.sin(o.a) * c.tall) / 2,
  y: o.y + (Math.cos(o.a) * c.tall) / 2,
  r: o.a - Math.PI / 2,
  w: c.tall / 2,
  d: c.r,
  h: Math.min(1, treeThick(c.r) + FELL.rest) * LIFE,
  m: c.r < THICK ? 'tree' : 'hard',
  low: true,
  sill: true, // rounds go over it, see bullet in fight.js
  felled: true,
});
// Felled trees across the road here: within r of p
function treeAcross(p, r) {
  for (const k in cuts()) {
    const c = G.cut[k];
    if (!c.down || c.clear || treeThick(c.r) < FELL.push || Math.abs(c.x - p.x) > r + c.tall || Math.abs(c.y - p.y) > r + c.tall) continue;
    for (let i = 0; i <= 6; i++) {
      const q = { x: lerp(c.x, treeTip(c).x, i / 6), y: lerp(c.y, treeTip(c).y, i / 6) };
      if (roadD(q.x, q.y) < LIFE * 1.2 && dist(q, p) < r) return { c, x: q.x, y: q.y };
    }
  }
  return null;
}
// A wreck that stands on the road here
const wreckAcross = (p, r) => {
  const w = (G.wrecks || []).find(q => !q.aside && dist(q, p) < r && roadD(q.x, q.y) < LIFE * 1.2);
  return w ? { w, x: w.x, y: w.y } : null;
};
// People look for cover behind felled trunks too
if (typeof fStep === 'function')
  coverNear = (old => (q, from, rad) => {
    const best = old(q, from, rad);
    let bd = best ? dist(best, q) : rad,
      to = best;
    for (const b of SOLIDS) {
      if (!b.felled || Math.abs(b.x - q.x) > rad + b.w || Math.abs(b.y - q.y) > rad + b.w) continue;
      const c = Math.cos(b.r),
        s = Math.sin(b.r),
        along_ = clamp((q.x - b.x) * c - (q.y - b.y) * s, 2 - b.w, b.w - 2),
        side = (from.x - b.x) * s + (from.y - b.y) * c > 0 ? -1 : 1, // the far side from whoever shoots
        off = side * (b.d + 1.8),
        p = { x: b.x + along_ * c + off * s, y: b.y - along_ * s + off * c },
        d = dist(p, q);
      if (d < bd) {
        bd = d;
        to = p;
      }
    }
    return to;
  })(coverNear);
const roadShut = (p, r) => treeAcross(p, r) || wreckAcross(p, r);
// Soldiers have dragged it off the road. It lies beside it from then on
function roadClear(q) {
  const n = roadNear(q, 80);
  if (!n) return;
  const c = q.c,
    from = c || q.w,
    s = (from.x - n.x) * Math.cos(n.h) - (from.y - n.y) * Math.sin(n.h) < 0 ? -1 : 1,
    off = LIFE * (c ? 2.6 : 3.4) * s,
    at = { x: n.x + Math.cos(n.h) * off, y: n.y - Math.sin(n.h) * off };
  if (c) {
    c.clear = G.t;
    c.aside = { x: at.x - (Math.sin(n.h) * c.tall) / 2, y: at.y - (Math.cos(n.h) * c.tall) / 2, a: n.h };
    syncTrees();
  } else Object.assign(q.w, at, { h: n.h, aside: true });
}
let cutOf = null; // the game whose trees lie about now
function syncTrees() {
  if (typeof SOLIDS === 'undefined') return;
  for (let i = SOLIDS.length - 1; i >= 0; i--) if (SOLIDS[i].felled) SOLIDS.splice(i, 1);
  for (const k in cuts()) if (G.cut[k].down) SOLIDS.push(treeBox(G.cut[k]));
  cutOf = G;
}
function treeDown(c) {
  c.down = G.t;
  delete c.fall;
  syncTrees();
  if (typeof stemReset === 'function') stemReset();
}
// The convoy meets a tree like any other truck. Its soldiers get out and drag it away, if nobody stops them
convoyStep = (old => (p, dt) => {
  const q = p.ride && !p.fight && roadShut(p, 60);
  if (q) {
    getDown(p);
    p.ride = false;
    p.mode = 'rest';
    p.until = G.t + BLOCK.clear;
    p.tree = { x: q.x, y: q.y };
    return true;
  }
  if (p.tree && !p.fight && G.t >= p.until) {
    const w = !p.out && roadShut(p.tree, 12);
    if (w) roadClear(w);
    if (p.out || !w || !roadShut(p.tree, 12)) p.tree = null;
  }
  return old(p, dt);
})(convoyStep);

// ---------- On foot ----------
if (typeof fStep === 'function') {
  // a tree that was felled is no trunk any more
  stemCell = (old => (i, j) => {
    const L = old(i, j);
    return G && G.cut && L.some(q => G.cut[treeKey(q)]?.down) ? L.filter(q => !G.cut[treeKey(q)]?.down) : L;
  })(stemCell);
}
// The tool in your bag, and the tree you stand at.
function treeNear(L) {
  if (!bladeOf(F.t)) return null;
  let b = null,
    bd = LIFE * 0.9;
  for (const q of F.stems) {
    const d = Math.hypot(q[0] - L.x, q[1] - L.y) - q[2];
    if (d < bd) {
      bd = d;
      b = q;
    }
  }
  return b;
}
const treeSecs = q =>
  (FELL.secs * treeWork(q[2]) * FELL.tool[bladeOf(F.t)]) / (standing().some(m => !m.lent && m !== lead() && dist(m, lead()) < LIFE * 6) ? FELL.two : 1);
function treeHands(L, A) {
  if (F.ride || F.drag || F.talk || L.carry || F.hot() || houseAt(L)) return;
  const q = treeNear(L);
  if (!q) return;
  const c = cuts()[treeKey(q)],
    at = c ? c.at : 0,
    add = (what, label, need, go) => A.push({ do: what, label, x: q[0], y: q[1], d: dist(L, { x: q[0], y: q[1] }), need, go, tree: q });
  if (c && c.fall != null) return;
  if (at >= FELL.hinge) add('drop', 'Drop the tree the way you look', FELL.drop, () => treeFall(c, F.heading ?? headTo(L, c)));
  else
    add(
      'chop',
      `${at ? 'Go on cutting' : 'Cut'} the tree, ${Math.round(treeThick(q[2]) * 100)} cm thick${at ? `, ${Math.round((at / FELL.hinge) * 100)}% through` : ''}`,
      treeSecs(q) * (1 - at / FELL.hinge) * 1.1,
      () => {},
    );
}
function treeFall(c, a) {
  Object.assign(c, { at: 1, a: wrap(a), fall: F.s });
  tell('It is going. Get clear.');
}
// While somebody cuts: how far it is, the noise, and the clock
function chopStep(dt) {
  const D = F.deed,
    L = lead();
  if (!D || !['chop', 'drop'].includes(D.do) || !L) return void (F.chop = null);
  if (D.do === 'drop') return;
  const q = F.chop || (F.chop = { tree: treeNear(L), t: 0, m: 0, last: D.at });
  if (!q.tree) return;
  const k = treeKey(q.tree),
    c = cuts()[k] || (G.cut[k] = { x: q.tree[0], y: q.tree[1], r: q.tree[2], tall: q.tree[3], at: 0, a: 0 }),
    d = (FELL.hinge * dt) / treeSecs(q.tree);
  c.at = Math.min(FELL.hinge, c.at + d);
  q.m += (d / FELL.hinge) * FELL.minutes * treeWork(q.tree[2]) * FELL.tool[bladeOf(F.t)];
  q.t += dt;
  if (q.t > 1.1) {
    q.t = 0;
    if (F.sound) F.sound('fellaxe', 0, c, true);
    for (const p of squads()) {
      const far = FELL.hear * LIFE * quieter();
      if (p.fight || dist(p, c) > far) continue;
      p.note = clamp((p.note || 0) + 0.25 * (1 - dist(p, c) / far) + 0.05, 0, 1);
      if (p.note >= 1) alarm(p, 'noise');
    }
  }
  if (c.at >= FELL.hinge && F.deed === D) {
    F.deed = null;
    tell('It stands on a strip of wood. Look where it should fall, and drop it with F.');
  }
}
// Trees on their way down, and who is under them
function timberStep() {
  for (const k in cuts()) {
    const c = G.cut[k];
    if (c.fall == null || F.s - c.fall < FELL.fall) continue;
    treeDown(c);
    const b = treeBox(c),
      under = q => boxD(b, q) < 1.3;
    for (const f of F.foes.slice())
      if (!f.dead && under(f)) {
        f.hp -= FELL.crush.foe;
        f.hitBy = { zone: 'blast', a: c.a, d: 1, t: F.s };
        killFoe(f);
      }
    for (const m of F.men.slice())
      if (!m.down && under(m)) {
        m.hp -= FELL.crush.us;
        m.hurtT = F.s;
        tell(`The tree hit ${first(m.id)}.`);
        hitMan(m);
      }
    for (const tr of G.trucks)
      if (
        [-0.7, 0, 0.7].some(u => boxD(b, { x: tr.x + Math.sin(tr.h || 0) * trBox(tr).w * u, y: tr.y + Math.cos(tr.h || 0) * trBox(tr).w * u }) < trBox(tr).d)
      ) {
        tr.stopped = 'tree';
        const p = G.patrols.find(o => o.id === tr.owner && o.ride);
        if (p) alarm(p, 'blast');
      }
    for (const p of squads()) if (!p.fight && dist(p, c) < FELL.hear * 2 * LIFE * quieter()) alarm(p, 'noise');
  }
}

// ---------- Trucks that come to help, while you are with the blocking force ----------
// F.col: { path, s (how far the first one is along it), v, T (the trucks), n, a (the part), done(n that got through) }
const COLUMN = {
  from: 850, // how far off they appear, and how far past you they are through
  speed: 4.2, // times walking
  gap: 62,
  stop: 26, // how close to a tree they come to a halt, and short when it was seen in time
  short: 130,
  off: 0.55, // seconds a stopped one rolls on, as a share of its speed
};
const alongRoad = (P_, s) => {
  for (let i = 1; i < P_.length; i++) {
    const d = dist(P_[i - 1], P_[i]);
    if (s <= d || i === P_.length - 1) {
      const k = d ? clamp(s / d, 0, 1) : 0;
      return { x: lerp(P_[i - 1].x, P_[i].x, k), y: lerp(P_[i - 1].y, P_[i].y, k), h: Math.atan2(P_[i].x - P_[i - 1].x, P_[i].y - P_[i - 1].y) };
    }
    s -= d;
  }
  return { ...P_[0], h: 0 };
};
const roadLen = P_ => P_.slice(1).reduce((s, q, i) => s + dist(P_[i], q), 0);
// The road they take past the blocking force, only the part near it
function colPath(a) {
  const T = G.plan.target,
    from = { x: PLACE.TRUCKSTOP.x, y: PLACE.TRUCKSTOP.y },
    all = [from, ...findPath(from, T, 'drive')],
    len = roadLen(all);
  let b = 0,
    bd = 1e9;
  for (let s = 0; s < len; s += 12) {
    const d = dist(alongRoad(all, s), a.pos);
    if (d < bd) {
      bd = d;
      b = s;
    }
  }
  const L = [];
  for (let s = Math.max(0, b - COLUMN.from); s <= Math.min(len, b + COLUMN.from); s += 12) {
    const q = alongRoad(all, s);
    L.push({ x: q.x, y: q.y });
  }
  return bd < 420 && L.length > 5 ? { L, at: Math.min(b, COLUMN.from), spot: alongRoad(all, b) } : null;
}
// Puts them on the road. False if their road does not come past here
function colStart(a, n, done) {
  const w = colPath(a);
  if (!w || F.col) return false;
  F.col = { path: w.L, at: w.at, spot: w.spot, len: roadLen(w.L), s: 0, v: 1, n, a: a.id, T: [], done, seen: {} };
  const k = Math.ceil(n / BLOCK.seats);
  for (let i = 0; i < k; i++) {
    const tr = newTruck({ ...w.L[0], h: alongRoad(w.L, 1).h }, 'HELP');
    Object.assign(tr, { n: Math.floor(n / k) + (i < n % k ? 1 : 0), eng: 0, col: true });
    F.col.T.push(tr.id);
  }
  // what the blocking force prepared lies there
  if (!blockReady(a)) return true;
  const way = blockWay(a);
  if (way === 'tree' && !treeAcross(w.spot, 60)) {
    const q = roadTree(w.spot);
    if (q) {
      G.cut[treeKey([q.x, q.y])] = q;
      treeDown(q);
    }
  }
  if (way === 'car') F.col.car = { x: w.spot.x, y: w.spot.y, h: w.spot.h + Math.PI / 2 };
  if (way === 'charge' && a.charge) F.col.charge = { x: w.spot.x, y: w.spot.y };
  return true;
}
// A real tree beside the road that reaches across, or the nearest there is, a little longer than it was
function roadTree(p) {
  let b = null,
    bs = 1e9;
  const R_ = 120;
  for (let j = Math.floor((p.y - R_) / STEM); j <= Math.floor((p.y + R_) / STEM); j++)
    for (let i = Math.floor((p.x - R_) / STEM); i <= Math.floor((p.x + R_) / STEM); i++)
      for (const q of stemCell(i, j)) {
        const n = roadNear({ x: q[0], y: q[1] }, 80);
        if (!n || dist(p, { x: q[0], y: q[1] }) > R_) continue;
        const d = Math.hypot(n.x - q[0], n.y - q[1]),
          s = Math.max(0, d + LIFE - q[3]) * 6 + dist(n, p) - q[2] * 20;
        if (s < bs) {
          bs = s;
          b = { x: q[0], y: q[1], r: q[2], tall: Math.max(q[3], d + LIFE * 1.6), at: 1, a: Math.atan2(n.x - q[0], n.y - q[1]) };
        }
      }
  return b;
}
const colTrucks = () => (F.col ? F.col.T.map(id => G.trucks.find(q => q.id === id)).filter(Boolean) : []);
function colStep(dt) {
  const c = F.col,
    L = lead(),
    T = colTrucks();
  if (!c || !L) return;
  if (!T.length) return colOut(c, T);
  const a = G.plan && G.plan.parts.find(q => q.id === c.a),
    lit = +!isNight(),
    top = FIELD.walk * COLUMN.speed,
    lead_ = T[0],
    here = alongRoad(c.path, c.s),
    halted = T.find(q => q.stopped || q.driver === 'down' || q.dead);
  let want = 1;
  // something across the road ahead
  const X = [];
  const tree = treeAcross(alongRoad(c.path, c.s + COLUMN.short), COLUMN.short * 0.9),
    wreck = wreckAcross(alongRoad(c.path, c.s + COLUMN.short), COLUMN.short * 0.9);
  if (tree) X.push({ what: 'tree', x: tree.x, y: tree.y });
  if (wreck) X.push({ what: 'car', x: wreck.x, y: wreck.y });
  if (c.car) X.push({ what: 'car', ...c.car });
  if (c.charge && c.s < c.at) X.push({ what: 'charge', ...c.charge });
  for (const q of X) {
    const d = dist(here, q);
    if (d > COLUMN.short || Math.abs(wrap(headTo(here, q) - here.h)) > 1.4) continue;
    if (c.seen[q.what] === undefined) c.seen[q.what] = Math.random() < BLOCK.spot[q.what][lit];
    if (c.seen[q.what] || (q.what !== 'charge' && d < COLUMN.stop)) want = 0;
    if (want === 0 && !c.why) c.why = q.what;
  }
  // theirs sets it off, if you have not
  if (c.charge && dist(here, c.charge) < 10 && !c.blown) {
    c.blown = true;
    const g = a && grpOf(a.who);
    if (Math.random() < BLOCK.time[0] + BLOCK.time[1] * (g ? g.skill : 0.8)) colBang(c.charge);
    if (a) a.charge = null;
    c.charge = null;
  }
  if (halted || c.halt) {
    want = 0;
    c.why = c.why || (!halted ? 'charge' : halted.driver === 'down' ? 'driver' : halted.stopped || 'charge');
  }
  c.v += clamp(want - c.v, -dt / COLUMN.off, dt / 2);
  c.s += c.v * top * dt;
  T.forEach((tr, i) => {
    const q = alongRoad(c.path, Math.max(0, c.s - i * COLUMN.gap));
    if (tr.dead) return;
    Object.assign(tr, { x: q.x, y: q.y, h: q.h });
    if (!tr.known) tr.known = standing().some(m => dist(m, tr) < (isNight() ? 260 : 600) && clearLine(m, tr));
  });
  if (!c.told && lead_.known) {
    c.told = true;
    tell(`${T.length > 1 ? T.length + ' trucks' : 'A truck'} on the road.`);
  }
  if (a && a.st === 'place' && dist(here, c.spot) < 260) a.st = 'fight'; // nobody has to be told now
  if (want === 0 && c.v < 0.05) return colOut(c, T);
  if (c.s >= c.len - 1) {
    const n = T.reduce((s, q) => s + (q.dead ? 0 : q.n), 0);
    colClear();
    tell('They are through.');
    c.done(n);
  }
}
// The trucks stand, and whoever is alive in them gets out on the road
function colOut(c, T) {
  const more = c.out || 0, // out of a truck that was blown up
    n = T.reduce((s, q) => s + (q.dead ? 0 : q.n), 0) + more,
    at = T[0] || alongRoad(c.path, c.s),
    say = {
      tree: 'They have stopped at the tree.',
      car: 'They have stopped at the car.',
      driver: 'The driver is hit. They have stopped.',
      engine: 'The engine is gone. They have stopped.',
      charge: 'They have stopped.',
    }[c.why];
  F.col = null;
  tell(say || 'They have stopped.');
  for (const tr of T) Object.assign(tr, { col: false, owner: n ? 'HELP' : null });
  if (!n) return c.done(0);
  const p = { id: 'HELP', x: at.x, y: at.y, n, mode: 'route', path: [], until: 0, home: 0, army: 'coalition', order: null, help: true, fh: at.h, had: n };
  G.patrols.push(p);
  F.helped = { n, done: c.done };
  alarm(p, 'seen');
  // beside their trucks, and not all in one place
  let i = more;
  for (const tr of T)
    for (let k = 0; k < tr.n && !tr.dead; k++) {
      const f = F.foes.filter(o => o.p === 'HELP')[i++];
      if (f) Object.assign(f, { x: tr.x + Math.cos(tr.h) * (k % 2 ? 9 : -9), y: tr.y - Math.sin(tr.h) * (k % 2 ? 9 : -9) - k * 2, react: 0.8 + Math.random() });
    }
}
function colClear() {
  const T = new Set(F.col ? F.col.T : []);
  G.trucks = G.trucks.filter(q => !T.has(q.id));
  F.col = null;
}
// A charge at the road: the truck it goes off under stays there
function colBang(at) {
  explode({ x: at.x, y: at.y, id: G.nextId++, how: 'road', n: BLOCK.blocks }, { foes: 0, folk: 0, trucks: 0, men: 0 });
}
function colBlast(at, reach) {
  let n = 0;
  for (const tr of colTrucks()) {
    if (boxD(trBox(tr), at) >= Math.max(reach, 0)) continue;
    const k = Math.min(tr.n, Math.round(tr.n * BLOCK.blast));
    tr.n -= k;
    n += k;
    tr.stopped = 'charge';
    F.col.why = 'charge';
    F.col.halt = true;
    if (reach > 0) {
      // the truck itself is gone after this: explode in hands.js
      F.col.out = (F.col.out || 0) + tr.n;
      tr.n = 0;
    }
  }
  return n;
}
// They are people of the truck stop, not a patrol of their own: when it is over nothing of them stays on the map
function helpGone() {
  const p = G.patrols.find(q => q.help),
    h = F.helped;
  if (!p) return;
  const alive_ = F.foes.filter(f => f.p === 'HELP' && !f.dead).length;
  if (F.t && !p.out && (p.fight || alive_)) {
    if (p.fight || dist(p, lead() || p) < FIELD.meet) return;
  }
  G.patrols = G.patrols.filter(q => q !== p);
  F.foes = F.foes.filter(f => f.p !== 'HELP');
  for (const q of G.trucks) if (q.owner === 'HELP') q.owner = null;
  F.helped = null;
  if (h) h.done(p.out ? 0 : alive_);
}
// Until the weapons thread has it in the rules of shooting itself: where a round ends in the front of a truck, it does its harm there
let engineOwn = null;
function engineRounds() {
  if (engineOwn === null) engineOwn = /tr\.eng\b|\.eng\s*=/.test(String(shoot) + String(bullet));
  if (engineOwn) return;
  for (const s of F.shots) {
    if (s.t !== F.s || s.eng || s.hit) continue;
    s.eng = true;
    const gun = GUNS[s.gun] || FOE_GUNS[s.gun],
      d = Math.hypot(s.x1 - s.x0, s.y1 - s.y0) + 6;
    for (const tr of G.trucks) {
      if (tr.stopped || dist(tr, { x: s.x0, y: s.y0 }) > d + 40) continue;
      const b = trBox(tr),
        part = (u, w) => ({ x: b.x + Math.cos(b.r) * b.w * u, y: b.y - Math.sin(b.r) * b.w * u, w: b.w * w, d: b.d * 0.8, r: b.r }),
        dx = Math.sin(s.a),
        dy = Math.cos(s.a),
        far = wallHit(s.x0, s.y0, dx, dy, d, part(0.68, 0.32)),
        cab = wallHit(s.x0, s.y0, dx, dy, d, part(0.2, 0.14));
      if (far < d) tr.eng = (tr.eng || 0) + engineHarm(gun.ammo, flown(gun.ammo, far).v);
      else if (cab < d && tr.col && Math.random() < 0.3) tr.driver = 'down';
      if (tr.eng >= 1) tr.stopped = 'engine';
    }
  }
}
// The blocking force shoots at the trucks while they drive. Yours do it by your hand only
function lentAtTrucks() {
  const T = colTrucks().filter(q => !q.stopped && q.driver !== 'down' && q.known);
  if (!T.length) return;
  for (const m of F.men) {
    if (!m.lent || m.down || m.aid || m.cd > 0 || m.rel > 0 || m.v > 4) continue;
    const q = lentOf(m.id),
      a = q && G.plan && G.plan.parts.find(o => o.id === q.a);
    if (!a || a.job !== 'block') continue;
    const tr = T.filter(o => dist(o, m) < 230 && dist(o, F.col.spot) < 200).sort((x, y) => dist(x, m) - dist(y, m))[0];
    if (!tr) continue;
    const b = trBox(tr),
      e = { x: tr.x + Math.sin(tr.h) * b.w * 0.68, y: tr.y + Math.cos(tr.h) * b.w * 0.68 };
    if (!clearLine(m, e) && dist(m, e) > 40) continue;
    const g = grpOf(a.who),
      w = GUNS[P(m.id).weapon];
    m.h = m.ah = headTo(m, e);
    const off = ((Math.random() + Math.random() - 1) * (7 - 4 * (g ? g.skill : 0.6))) / dist(m, e);
    shoot(m, m.ah + off * 3, null, { far: dist(m, e), aim: 'chest', slow: autoOf(P(m.id)) ? 2 : w.pace || 1.35, spread: 0.6 });
  }
}
if (typeof fStep === 'function') {
  handsAll = (old => () => {
    const A = old(),
      L = lead();
    if (L && F.t) treeHands(L, A);
    return A;
  })(handsAll);
  convoyBlast = (
    old => (at, reach) =>
      old(at, reach) + colBlast(at, reach)
  )(convoyBlast);
  fStep = (old => dt => {
    if (F.range || STAGE) return old(dt);
    if (cutOf !== G) syncTrees();
    old(dt);
    if (!F.t || !lead()) return;
    chopStep(dt);
    timberStep();
    if (F.col) {
      colStep(dt);
      if (F.col) lentAtTrucks();
      if (F.t) engineRounds();
    } else if (F.t) engineRounds();
    if (F.t) helpGone();
    // the clock goes on while you cut
    const q = F.chop;
    while (q && q.m >= 0.5 && F.t && !G.over) {
      q.m -= 0.5;
      step(0.5);
    }
  })(fStep);
  fEnter = (old => t => {
    Object.assign(F, { col: null, chop: null, helped: null });
    old(t);
  })(fEnter);
  fLeave = (old => () => {
    for (const k in cuts()) if (G.cut[k].fall != null) treeDown(G.cut[k]);
    const c = F.col,
      n = c && colTrucks().reduce((s, q) => s + (q.dead ? 0 : q.n), 0),
      a = c && G.plan && G.plan.parts.find(q => q.id === c.a);
    if (c) colClear();
    F.chop = null;
    const h = F.helped,
      left = F.foes.filter(f => f.p === 'HELP' && !f.dead).length;
    old();
    const p = G.patrols.find(q => q.help);
    if (p) {
      G.patrols = G.patrols.filter(q => q !== p);
      F.helped = null;
      if (h) h.done(p.out ? 0 : left);
    }
    if (!c || !G.plan) return;
    // you left before they came: the others see to it
    if (a && ['place', 'fight'].includes(a.st) && !isTeam(a.who) && partPeople(a).length)
      grp(() => c.done(blockRoad(a, { n }, q => G.plan.f && G.plan.f.lines.push({ t: G.t, text: q, who: a.who, job: a.job }))));
    else c.done(n);
  })(fLeave);
  // with the blocking force yourself, you see them come
  blockRoad = (old => (a, h, line) => {
    const L = F.t && !F.range && lead(),
      pl = G.plan;
    if (!L || !pl || !pl.f || dist(L, a.pos) > FIELD.meet * 0.7 || pl.foot) return old(a, h, line);
    const ok = colStart(a, h.n, n => {
      if (!G.plan || G.plan !== pl || !pl.f) return;
      pl.f.lines.push({
        t: G.t,
        text: n ? `${n} soldiers got past the ${partName(a)}.` : `The ${partName(a)} held the road. The trucks never got there.`,
        who: a.who,
        job: a.job,
      });
      if (n && !pl.ended) {
        pl.f.n += n;
        pl.f.more = n;
      }
    });
    return ok ? 0 : old(a, h, line);
  })(blockRoad);
}
