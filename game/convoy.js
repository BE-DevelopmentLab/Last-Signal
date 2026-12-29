// The convoy between the truck stop and Flag Pond, and where new soldiers come from. Rules only, nothing here draws.
// The convoy is one of G.patrols with convoy: true. While p.ride is on, its soldiers sit in the trucks and p moves along the road;
// when they are attacked, or see someone, they get out (p.ride off, p.parked: where the trucks stand) and are a patrol like any other.
// Its runs are worked out from its own thread of chance, p.seed, so they can be learned and change nothing else. Numbers are in CONVOY and ENEMY.fresh in data.js

// ---------- New soldiers come from Asheville, a week after the ones they replace ----------
const newSquad = () => ENEMY.squad[0] + ri(ENEMY.squad[1] - ENEMY.squad[0] + 1);
function owe(u, n) {
  u.owed = [...(u.owed || []), ...new Array(n).fill(G.t + ENEMY.fresh)];
}
// How many have freshMen by now
function freshMen(u) {
  if (!u.owed) return 0;
  const n = u.owed.filter(t => t <= G.t).length;
  if (n) u.owed = u.owed.filter(t => t > G.t);
  return n;
}
// Posts, the truck stop and the post office: whoever is missing since the last look is owed, however it happened
function freshGuards(u, full) {
  if (u.back) {
    // from an older game, where all of them came at once
    const n = Math.max(0, full - u.guards);
    u.owed = new Array(n).fill(u.back);
    u.had = u.guards;
    u.back = 0;
  }
  if (u.had == null) u.had = u.guards;
  if (u.guards < u.had) owe(u, u.had - u.guards);
  const met = typeof F !== 'undefined' && F.guards.some(p => p.lp === u);
  if (!met && u.owed) u.guards = Math.min(Math.max(full, u.guards), u.guards + freshMen(u));
  u.had = u.guards;
}
// Help in a fight comes from the truck stop, and only while there are men to spare. Returns how many come
function sendHelp(n) {
  const h = (G.holds || []).find(q => q.at === GOALS.stop);
  if (!h) return n;
  if (typeof F !== 'undefined' && F.guards.some(p => p.lp === h)) return 0; // the fight is there
  const k = clamp(n, 0, Math.max(0, h.guards - ENEMY.keep));
  h.guards -= k;
  h.had = h.guards; // they are not dead
  return k;
}
// A patrol never stays larger than it should be: those who came to help go back
function sendBack(p) {
  const most = ENEMY.squad[1],
    n = p.n - most;
  if (n <= 0 || ['raid', 'gather'].includes(p.mode) || p.raid) return;
  p.n = p.had = most;
  if (p.roles) p.roles.length = Math.min(p.roles.length, most);
  const h = (G.holds || []).find(q => q.at === GOALS.stop);
  if (h) h.had = h.guards = Math.max(h.guards, Math.min(h.full - (h.owed || []).length, h.guards + n));
}

// ---------- The runs ----------
const theConvoy = () => G.patrols.find(p => p.convoy);
function setConvoy(p) {
  Object.assign(p, { convoy: true, truck: true, ride: false, parked: null, leg: null, seed: p.seed || 1 + ri(1e6), ran: [] });
  delete p.beat;
  return p;
}
// Games from before the convoy had four patrols, or three. One goes on with the round, one becomes the convoy, the others go back to Asheville
function fitConvoy(g) {
  if (!g.patrols || g.patrols.length < 3 || g.patrols.some(p => p.convoy || p.mode === 'raid' || p.mode === 'gather') || g.raid) return;
  const pak = g.named && g.named.pak,
    L = g.patrols,
    walk = L.find(p => pak && p.id === pak.patrol && p.id !== FACTION.convoy) || L[0],
    was = G;
  G = g;
  const drive = L.find(p => p.id === FACTION.convoy) || L.find(p => p !== walk),
    left = L.filter(p => p !== walk && p !== drive).map(p => p.id);
  for (const p of L) {
    delete p.fight;
    if (p.had != null) p.had = Math.min(p.had, ENEMY.squad[1]);
    p.n = Math.min(p.n, ENEMY.squad[1]);
    delete p.beat;
  }
  walk.truck = false;
  for (const t of g.teams) if (left.concat(drive.id).includes(t.hunt)) Object.assign(t, { hunt: null, run: false });
  if (pak && pak.patrol !== walk.id) pak.patrol = walk.id;
  if (g.known && g.known.enemy) for (const id of left) delete g.known.enemy[id];
  if (g.en) g.en.asm = null;
  if (drive.out) drive.out = Math.max(drive.out, g.t);
  else Object.assign(drive, { x: PLACE.TRUCKSTOP.x, y: PLACE.TRUCKSTOP.y });
  Object.assign(drive, { mode: 'rest', path: [], until: g.t, hunt: null, order: null, spot: null });
  setConvoy(drive);
  for (const u of [...(g.posts || []), ...(g.holds || [])]) if (u.had == null) u.had = u.guards;
  for (const u of g.posts || []) u.guards = u.had = Math.min(u.guards, ENEMY.squad[1]);
  g.patrols = [walk, drive];
  G = was;
}
// When it leaves the truck stop on a day, in hours: two or three times, never close together
function runsOn(p, d) {
  const r = i => {
      const v = Math.sin(p.seed * 12.9898 + d * 78.233 + i * 37.719) * 43758.5453;
      return v - Math.floor(v);
    },
    L = CONVOY.at.map((h, i) => h + (r(i) * 2 - 1) * CONVOY.shift);
  if (r(9) >= CONVOY.third) L.splice(Math.floor(r(10) * L.length), 1);
  return L;
}
// Minutes until it next leaves, for the demo
function nextRun(p) {
  for (const d of [day(), day() + 1])
    for (const h of runsOn(p, d))
      if (!(p.ran || []).includes(d + ':' + Math.round(h * 60)) && (d > day() || h > hour())) return (d - day()) * 1440 + (h - hour()) * 60;
  return 0;
}
const convoyEnd = p => PLACE[p.leg === 'out' ? CONVOY.to : CONVOY.from];
function convoyDrive(p, leg) {
  p.leg = leg;
  p.mode = 'route';
  p.path = findPath(p, convoyEnd(p), 'drive');
}
// Called from patrolStep whenever nobody has given it anything else to do. True: it has done its step
function convoyStep(p, dt) {
  if (!['route', 'rest'].includes(p.mode)) {
    p.ride = false;
    return false;
  }
  if (p.until > G.t && p.mode === 'rest') return true;
  if (p.parked) {
    // back to the trucks first
    if (dist(p, p.parked) > CONVOY.board) {
      if (!p.path.length || p.mode !== 'route') goPatrol(p, p.parked);
      p.mode = 'route';
      walkOn(p, TUNE.walk * slog(p) * dt);
      return true;
    }
    p.parked = null;
    p.path = [];
  }
  const home = PLACE[CONVOY.from];
  if (!p.path.length) {
    p.ride = false;
    p.mode = 'rest';
    if (p.leg === 'out' && dist(p, PLACE[CONVOY.to]) < 300) {
      p.until = G.t + rr(...CONVOY.stay);
      p.leg = 'back';
      return true;
    }
    if (dist(p, home) > 300) convoyDrive(p, p.leg || 'back');
    else {
      p.leg = null;
      p.afoot = false;
      // a run that is due, unless too few are left to go
      const due = runsOn(p, day()).find(h => h <= hour() && h > hour() - CONVOY.late && !(p.ran || []).includes(day() + ':' + Math.round(h * 60)));
      if (due == null || p.n < ENEMY.weak) return true;
      p.ran = [...(p.ran || []), day() + ':' + Math.round(due * 60)].slice(-6);
      p.runs = (p.runs || 0) + 1;
      convoyDrive(p, 'out');
      enemyTalk(`${p.id} CONVOY LEAVING ${CONVOY.from} FOR ${CONVOY.to}`, PLACE[CONVOY.to], p.id);
    }
  }
  // without their trucks they walk home
  p.ride = !p.afoot;
  p.was = { x: p.x, y: p.y };
  walkOn(p, TUNE.walk * (p.ride ? CONVOY.speed : 1) * slog(p) * dt);
  return true;
}
function walkOn(p, left) {
  while (left > 0 && p.path.length) {
    const q = p.path[0],
      d = dist(p, q),
      k = Math.min(1, left / (d || 1));
    p.x += (q.x - p.x) * k;
    p.y += (q.y - p.y) * k;
    left -= d;
    if (k === 1 || !d) p.path.shift();
  }
}
// How close it came to a point in its last step
const passed = (p, q) => (p.was && dist(p.was, p) < 600 ? toLine(q, p.was, p) : dist(p, q));
// The convoy, if it is driving past here now. For whoever was told to stop one
function convoyAt(k, r) {
  const p = theConvoy();
  return p && p.ride && !p.out && !p.fight && passed(p, k) < r ? p : null;
}
// What became of it when others stopped it, or did not. n: how many it had
function convoyHit(p, at, won) {
  if (won) {
    p.n = 0;
    p.ride = false;
    patrolLost(p, at);
    truth(`${p.id} convoy was stopped near ${locName(at)}, and nobody drove on.`);
  } else p.n = Math.max(1, p.n - ri(CONVOY.hurt + 1));
}
// Its soldiers are off duty at the truck stop between runs
const atRest = p => p.convoy && !p.ride && p.mode === 'rest' && dist(p, PLACE[CONVOY.from]) < 400;
// On the map: whoever lies by the road springs an ambush if it is worth it, and soldiers in trucks see little. True if the team is busy with it
function convoyMeets(p, t) {
  if (t.drive || p.hunt || t.hunt || t.grace > G.t || atCamp(t)) return false;
  const d = passed(p, t),
    k = t.tasks[0];
  if (t.stance === 'fight' && t.still && d < CONVOY.reach && oddsOf(alive(t), foeStrength(p.n, p.army), true) === 'good') {
    clash(p, t, true);
    return true;
  }
  if (k && k.kind === 'convoy') return false;
  const v = visR(p, t) * CONVOY.eyes;
  if (d < v && R() < CONVOY.notice * (1 - d / v) && canSee(p, t)) {
    p.parked = { x: p.x, y: p.y };
    p.ride = false;
    startHunt(p, t);
  }
  return false;
}
// After an ambush by order: with half of them down the rest leave the trucks behind
function convoyBroken(p, t, was) {
  p.parked = { x: p.x, y: p.y };
  p.ride = false;
  if (!p.out && p.n > was / 2) return;
  const q = roadNear(t, 300) || { x: t.x, y: t.y, h: 0 },
    haul = {};
  p.parked = null;
  p.afoot = true;
  for (let i = 0; i < CONVOY.trucks; i++) {
    const at = { x: q.x - Math.sin(q.h) * i * CONVOY.gap, y: q.y - Math.cos(q.h) * i * CONVOY.gap, h: q.h },
      tr = newTruck(roadNear(at, 90) || at, null);
    tr.known = true;
    if (t.people.length) loadTruck(t, tr, haul);
  }
  if (t.people.length)
    observe(t, {
      kind: 'fact',
      tone: 'good',
      x: q.x,
      y: q.y,
      say: 'CONVOY STOPPED AT',
      text: `The convoy is stopped near ${locName(q)}, and its trucks are standing there.${loadWords(haul) ? ` We took ${loadWords(haul)}.` : ''}`,
    });
}

// ---------- On foot: the trucks themselves ----------
const convoyTrucks = p => G.trucks.filter(q => q.owner === p.id);
function convoyGone(p) {
  if (convoyTrucks(p).length) G.trucks = G.trucks.filter(q => q.owner !== p.id);
  F.wake = null;
}
// Called from foesStep. True while they are in the trucks, for then there is nobody to be met
function convoyFoot(p, dt) {
  const L = lead(),
    d = dist(p, L);
  if (p.out || (d > CONVOY.show && !p.fight)) {
    convoyGone(p);
    return false;
  }
  if (p.afoot) return false;
  if (!p.ride) {
    if (!p.fight && !convoyTrucks(p).length) convoyPark(p);
    return false;
  }
  // whoever stood about at the truck stop is in the trucks now
  if (!p.fight && F.foes.some(f => f.p === p.id && !f.dead)) F.foes = F.foes.filter(f => f.p !== p.id || f.dead);
  // the lead truck is where the patrol is, the next ones follow in its tracks
  const W_ = (F.wake = F.wake || []),
    last = W_[W_.length - 1],
    put = (tr, at, to) => {
      const s = roadNear(at, 90) || at;
      Object.assign(tr, { x: s.x, y: s.y });
      if (to && dist(to, at) > 1) tr.h = headTo(at, to);
    };
  if (!last || dist(last, p) > 6) W_.push({ x: p.x, y: p.y });
  while (W_.length > 60) W_.shift();
  let T = convoyTrucks(p);
  while (T.length < CONVOY.trucks) {
    newTruck({ x: p.x, y: p.y, h: p.path[0] ? headTo(p, p.path[0]) : 0 }, p.id);
    T = convoyTrucks(p);
  }
  if (T.some(q => !q.known) && seesFoe(F.t, p)) for (const q of T) q.known = true;
  const front = p.path.find(q => dist(q, p) > 12);
  T.forEach((tr, i) => {
    if (tr.dead) return;
    if (!i) return put(tr, p, front);
    // so far back along the way it came. Before there is any way, along the road behind it
    let left = i * CONVOY.gap,
      at = { x: p.x, y: p.y },
      to = front;
    for (let j = W_.length - 1; j >= 0 && left > 0; j--) {
      const s = dist(at, W_[j]),
        k = Math.min(1, left / (s || 1));
      to = at;
      at = { x: lerp(at.x, W_[j].x, k), y: lerp(at.y, W_[j].y, k) };
      left -= s;
    }
    if (left > 0) {
      const h = T[0].h || 0;
      at = { x: at.x - Math.sin(h) * left, y: at.y - Math.cos(h) * left };
      to = T[0];
    }
    put(tr, at, to);
  });
  // they see little from a moving truck, but somebody standing in the road or shooting is enough
  let v = 0;
  for (const m of standing()) {
    const q = dist(m, p),
      r = Math.max(CONVOY.front * (m.low && brushAt(m.x, m.y) > 0.5 ? 0.3 : 1), spotRange(p, m) * CONVOY.eyes);
    if (q < r && clearLine(m, p)) v = Math.max(v, 1 - q / r);
  }
  p.note = clamp((p.note || 0) + (v ? dt * (0.5 + v * 2) : -dt * 0.3), 0, 1);
  if (p.note >= 1 && F.t.grace < G.t) alarm(p, 'seen');
  return true;
}
// Their trucks, standing. Used when you come upon them stopped
function convoyPark(p) {
  const q = roadNear(p.parked || p, 160);
  if (!q) return;
  for (let i = 0; i < CONVOY.trucks; i++) {
    const at = roadNear({ x: q.x - Math.sin(q.h) * i * CONVOY.gap, y: q.y - Math.cos(q.h) * i * CONVOY.gap }, 60) || q;
    if (!i || dist(at, q) > 20) newTruck(at, p.id);
  }
}
// They stop and get out. Called when they are shot at, hit or have seen someone
function getDown(p) {
  if (!p.convoy || !p.ride) return;
  p.ride = false;
  p.parked = { x: p.x, y: p.y };
  p.path = [];
  p.fh = (convoyTrucks(p)[0] || {}).h || 0;
}
// A charge or a grenade by the road: whoever sits in a truck that is hit has no way out. Returns how many are dead
function convoyBlast(at, reach) {
  const p = F.t && theConvoy();
  if (!p || !p.ride || p.out) return 0;
  const T = convoyTrucks(p),
    hit = T.filter(q => boxD(trBox(q), at) < reach).length;
  if (!T.length || dist(p, at) > CONVOY.show) return 0;
  if (!hit && dist(p, at) > 330) return 0;
  const n = Math.min(p.n, Math.round((p.n / T.length) * hit * CONVOY.blast));
  getDown(p);
  if (n) {
    rolesOf(p).splice(p.n - n);
    p.n -= n;
    p.gone = (p.gone || 0) + n;
  }
  return n;
}
// A wire across the road, and the trucks drive into it
const convoyWire = (p, c) => p.ride && convoyTrucks(p).some(q => boxD(trBox(q), c) < CONVOY.wire);
