// The small drone they fly at high alert. Rules only, no screen: how it looks is in droneview.js, how it sounds in hear.js, numbers in DRONE in data.js.
// It is charged at the listening posts, so with both burned it stays down, as it does at night, in rain and in fog.
// It sees what is in the open. Leaves and roofs hide people from it, and whoever hears it in time can get under them.
// G.drone is the one in the air, or null, and G.en.air how many are left: both true. G.known.drone is what your people have told you.
function fitDrone(g) {
  g.drone = g.drone || null;
  g.fallen = g.fallen || null; // the last one shot down, while it lies there
  g.en.air = g.en.air || { left: DRONE.stock, next: 0, due: 0 };
}
const onFoot = t => typeof F !== 'undefined' && !!F.t && F.t === t && !!t.drive,
  droneFlies = (w = weather()) => w.rain + (w.snow || 0) <= DRONE.rain && w.fog <= DRONE.fog && w.wind <= DRONE.wind && !isNight(),
  droneHeard = q => !!G.drone && dist(G.drone, q) < DRONE.heard * quieter(),
  droneSees = t => !!G.drone && G.drone.on === t.id;

// ---- What hides people from above ----
// How open the sky is over a place: 1 is a field, 0 is closed woods
const openAbove = q => clamp((DRONE.trees[1] - woodAt(q.x, q.y)) / (DRONE.trees[1] - DRONE.trees[0]), 0, 1);
const roofOver = t => atCamp(t) || !!t.station || safeHouse(t) || (!!t.still && !t.truck && roofNear(t));
// How far to the side the drone would make out this group, or m, one of them on foot
function seenAbove(t, m) {
  const at = m || t,
    ride = m ? F.ride : t.truck;
  if (m ? !ride && OPEN.length && houseAt(m) : roofOver(t)) return 0;
  let open = openAbove(at);
  if (ride)
    open = Math.max(open, 0.5); // a road is a gap in the leaves
  else if (m) for (const s of F.stems) if (Math.hypot(s[0] - m.x, s[1] - m.y) < DRONE.trunk) open *= DRONE.leaf;
  let r = DRONE.see * open * clearAir(at);
  if (ride) return r * DRONE.truck;
  const flat = m ? m.low && m.v < 1 : t.hide > G.t,
    still = m ? m.v < 1 : !!t.still;
  r *= flat ? DRONE.flat * lerp(1, 0.6, brushAt(at.x, at.y)) : still ? DRONE.still : TRAVEL[t.gait || 'careful'].seen;
  if (t.smoked > G.t) r *= AMBUSH.chase.seen;
  r *= m ? hideBy(P(m.id), still, dressed(t), m) : hideOf(t, flat || still);
  if (dressed(t)) r *= DRONE.uniform;
  else if (looksPlain(t)) r *= FOLK.plain;
  return r;
}
// 1 right under it, 0 at the edge of what it makes out, less than 0 beyond
function droneView(t) {
  const d = G.drone,
    of = m => {
      const r = seenAbove(t, m);
      return r > 1 ? 1 - dist(d, m || t) / r : -1;
    };
  return onFoot(t) ? Math.max(-1, ...standing().map(of)) : of(null);
}

// ---- Where it goes ----
// What they know of you that is worth a flight, best first
function droneLeads() {
  const E = G.en,
    late = (L, k, age) => L.filter(q => G.t - q[k] < age).sort((a, b) => b[k] - a[k]);
  return [
    ...G.patrols.filter(p => p.goal && p.goal.run && /search/.test(p.mode)).map(p => p.goal), // somebody has just got away from them
    ...late(E.fixes, 't', 600),
    ...late(E.spots || [], 't', 1440),
    ...E.heat
      .map((h, i) => ({ h, x: ((i % 10) + 0.5) * 1000, y: (((i / 10) | 0) + 0.5) * 1000 }))
      .filter(q => q.h > 14)
      .sort((a, b) => b.h - a.h),
  ];
}
function droneUp() {
  const posts = G.posts.filter(p => p.down < G.t);
  if (!posts.length) return;
  const lead_ = droneLeads()
      .map(q => ({ q, p: posts.slice().sort((a, b) => dist(a, q) - dist(b, q))[0] }))
      .find(o => dist(o.p, o.q) < DRONE.reach),
    p = lead_ ? lead_.p : pick(posts),
    near_ = PLACES.filter(q => dist(q, p) < DRONE.reach),
    q = lead_ ? lead_.q : near_.length ? pick(near_) : p;
  G.drone = {
    id: G.nextId++,
    x: p.x,
    y: p.y,
    post: p.id,
    home: { x: p.x, y: p.y },
    at: { x: clamp(q.x, 80, W - 80), y: clamp(q.y, 80, W - 80) },
    mode: 'go',
    air: DRONE.air,
    a: R() * 6.28,
    sure: {}, // how sure it is of each group
    on: null,
  };
  truth(`A drone went up from ${p.id} to look over ${locName(G.drone.at)}.`);
}
function droneDown(why) {
  G.drone = null;
  G.en.air.next = G.t + rr(...DRONE.every);
  if (why) truth(why);
}
function droneStep(dt) {
  const A = G.en.air;
  if (G.fallen && G.t - G.fallen.t > DRONE.wreck.lasts) G.fallen = null;
  if (A.due && G.t > A.due) {
    A.left++;
    A.due = A.left < DRONE.stock ? G.t + DRONE.again : 0;
  }
  if (!G.drone) {
    if (A.left > 0 && G.t > A.next && G.en.alert > DRONE.from && droneFlies() && hour() < SUN.last - 1) droneUp();
    return;
  }
  for (let left = dt; left > 0 && G.drone; left -= 0.1) droneFly(G.drone, Math.min(0.1, left));
}
function droneFly(d, dt) {
  const go = (q, v) => {
      const m = dist(d, q),
        s = Math.min(m, v * dt);
      if (m > 0.01) {
        d.x += ((q.x - d.x) / m) * s;
        d.y += ((q.y - d.y) / m) * s;
      }
      return m - s < 5;
    },
    round = (q, r) => ({ x: clamp(q.x + Math.cos(d.a) * r, 40, W - 40), y: clamp(q.y + Math.sin(d.a) * r, 40, W - 40) });
  d.air -= dt;
  if (d.mode !== 'home' && (d.air < dist(d, d.home) / DRONE.speed + 2 || !droneFlies() || G.posts.every(p => p.id !== d.post || p.down > G.t))) {
    d.mode = 'home';
    d.on = null;
  }
  if (d.mode === 'home') {
    if (go(d.home, DRONE.speed)) droneDown();
    else if (d.air < -30) droneDown('The drone came down in the woods with a flat battery.');
    return;
  }
  if (d.mode === 'go') {
    if (go(d.at, DRONE.speed)) d.mode = 'look';
  } else if (d.mode === 'look') {
    if (!d.leg || go(d.leg, DRONE.slow * 1.4)) {
      d.a += 2.4;
      d.leg = round(d.at, DRONE.round * (0.35 + 0.65 * R()));
    }
  } else {
    d.a += dt * 1.6;
    go(round(d.last, 70), DRONE.slow);
  }
  for (const t of G.teams) droneLook(d, t, dt);
  if (d.mode === 'watch' && (!teamOf(d.on) || G.t - d.last.t > DRONE.lose)) {
    const t = teamOf(d.on);
    if (t) {
      d.sure[t.id] = 0;
      observe(t, { kind: 'drone', x: d.x, y: d.y, tone: 'good', say: 'DRONE LOST US AT', text: 'The drone has lost us.' });
      if (onFoot(t)) tell('The drone has lost you. Keep away from the open.');
    }
    Object.assign(d, { mode: 'look', at: { x: d.last.x, y: d.last.y }, leg: null, on: null });
  }
}
function droneLook(d, t, dt) {
  if (dist(d, t) > 2200 || !t.people.length) return;
  const v = isIdle(t) && !onFoot(t) ? -1 : droneView(t),
    was = d.sure[t.id] || 0,
    now = (d.sure[t.id] = clamp(was + dt * (v > 0 ? DRONE.sure * (0.3 + 0.7 * v) : -DRONE.forget), 0, 1.2));
  if (d.on === t.id) {
    if (v > 0) {
      d.last = { x: t.x, y: t.y, t: G.t };
      if (G.t > d.tell) droneTell(d, t);
    }
  } else if (!d.on && now >= 1) droneFinds(d, t);
}
// It has made somebody out: it stays over them, and calls soldiers there
function droneFinds(d, t) {
  Object.assign(d, { mode: 'watch', on: t.id, last: { x: t.x, y: t.y, t: G.t }, pid: null });
  alertUp(DRONE.up);
  heat(t, DRONE.heat);
  t.tasks = t.tasks.filter(k => !k.duck);
  t.path = [];
  if (!t.hunt) {
    const p = dispatch(t, DRONE.send.r, 'search', rr(...DRONE.send.after), DRONE.send.reach);
    d.pid = p && p.id;
  }
  d.tell = G.t + DRONE.send.every;
  truth(`The drone found ${t.id} near ${locName(t)}${d.pid ? `, and ${d.pid} patrol was sent there` : ''}.`);
  observe(t, {
    kind: 'drone',
    x: d.x,
    y: d.y,
    tone: 'bad',
    say: 'DRONE HAS SEEN US AT',
    text: 'A drone has stopped right over us. Soldiers will be on the way.',
  });
  if (onFoot(t)) tell('The drone has seen you. Soldiers will be on the way. Get under trees or a roof, and keep going.');
  else {
    t.hide = 0;
    duckUnder(t);
  }
}
// As long as it sees them, the soldiers on the ground know where to go
function droneTell(d, t) {
  d.tell = G.t + DRONE.send.every;
  const h = t.hunt && G.patrols.find(p => p.id === t.hunt);
  if (h) h.lastK = { x: t.x, y: t.y, t: G.t };
  const p = G.patrols.find(q => q.id === d.pid);
  if (!p || p.out || p.fight || isBusy(p)) return;
  if (p.order) Object.assign(p.order, { x: t.x, y: t.y });
  else if (/^(to)?search$/.test(p.mode) && dist(p.goal, t) > 60) {
    p.mode = 'tosearch';
    p.goal = { x: t.x, y: t.y, r: DRONE.send.r, leg: 0, a: R() * 6.28 };
    goPatrol(p, p.goal);
  }
}

// ---- What your people do about it, on the map ----
// The nearest closed leaves within reach
function leavesNear(t) {
  let b = null,
    bs = 1e9;
  for (let k = 1; k <= 40; k++) {
    const a = k * 2.4,
      r = DRONE.duck * Math.sqrt(k / 40),
      q = { x: t.x + Math.cos(a) * r, y: t.y + Math.sin(a) * r };
    if (!inMap(q) || wetAt(q.x, q.y) || openAbove(q) > 0.05) continue;
    if (r < bs) {
      bs = r;
      b = q;
    }
  }
  return b;
}
// Runs for the trees and goes on with the order afterwards
function duckUnder(t) {
  if (t.truck || t.hunt || t.station || openAbove(t) < 0.2 || (t.tasks[0] && t.tasks[0].duck)) return false;
  const q = leavesNear(t);
  if (!q) return false;
  if (t.tasks[0]) t.tasks[0].there = false;
  t.tasks.unshift({ kind: 'move', x: q.x, y: q.y, how: 'fast', straight: true, duck: true });
  t.path = [];
  return true;
}
function droneAlarm(t) {
  const d = G.drone;
  if (!d || atCamp(t) || t.drive || !droneHeard(t)) return;
  if (G.t - (t.seen.DRONE ?? -999) > 60) {
    observe(t, {
      kind: 'drone',
      x: d.x,
      y: d.y,
      tone: 'warn',
      say: 'DRONE NEAR',
      text: `A small drone is flying near ${locName(d)}. It cannot see through leaves or a roof.`,
    });
    tryReport(t);
  }
  t.seen.DRONE = G.t;
  if (t.hunt || t.station || t.truck) return;
  if (t.stance === 'fight') return void shootDrone(t);
  const k = t.tasks[0];
  if (k && k.duck) return;
  // whoever is walking in the open gets under the trees, and everyone lies still until it has gone
  if (!(k && !k.there && duckUnder(t))) t.hide = Math.max(t.hide, G.t + 2);
}
// People told to fight shoot at it when it comes close. Everyone hears that
function shootDrone(t) {
  const d = G.drone,
    S_ = DRONE.shot,
    who = alive(t).filter(p => !p.wound && !['pistol', 'bow', 'none'].includes(p.weapon) && p.ammo >= S_.ammo);
  if (!who.length || dist(d, t) > S_.near || openAbove(t) < 0.1 || G.t < (t.shotDrone || 0)) return;
  t.shotDrone = G.t + 1;
  const p = who.find(q => knows(q, 'soldier', 'scout')) || who[0];
  p.ammo -= S_.ammo;
  heat(t, 25);
  bheat(t, 20);
  if (R() < S_.chance * (knows(p, 'soldier', 'scout') ? 2.5 : 1)) {
    dropDrone(t);
    stripDrone(t);
    observe(t, {
      kind: 'drone',
      gone: 1,
      x: t.x,
      y: t.y,
      tone: 'good',
      say: 'DRONE SHOT DOWN AT',
      text: `${first(p.id)} shot the drone down. Everyone in the valley heard it.`,
    });
    tryReport(t);
  } else if (!G.patrols.some(q => q.order && dist(q.order, t) < 400)) dispatch(t, 300, 'search', 6);
}
// It comes down. They know where it was when the picture went dark
function dropDrone(t) {
  const d = G.drone,
    A = G.en.air;
  if (!d) return;
  G.fallen = { id: d.id, x: d.x, y: d.y, t: G.t };
  droneDown(`${t.id} shot down the drone near ${locName(d)}.`);
  A.left--;
  A.due = A.due || G.t + DRONE.again;
  alertUp(DRONE.lost);
  dispatch(G.fallen, 300, 'search', rr(...DRONE.shot.search));
}
function stripDrone(t) {
  let n = 0;
  if (!G.fallen) return n;
  for (const k of ['parts', 'batt'])
    for (let i = 0; i < DRONE.wreck[k]; i++)
      if (hasRoom(t, k)) {
        t.carry[k]++;
        n++;
      }
  G.fallen = null;
  return n;
}
function heardDrone(e) {
  G.known.drone = e.gone ? null : { x: e.x, y: e.y, t: e.t };
}

// ---- On foot ----
// How high over the ground under it a round passes the drone, and whether that is a hit. o is what bullet() gave back
function roundAtDrone(who, h, o) {
  const d = G.drone;
  if (!d || !o.path) return;
  const ex = d.x - who.x,
    ey = d.y - who.y,
    dx = Math.sin(h),
    dy = Math.cos(h),
    al = ex * dx + ey * dy;
  if (al < 4 || al > o.d || Math.abs(ex * dy - ey * dx) > DRONE.shot.size) return;
  const z = hAt(d.x, d.y) + DRONE.high;
  // steep shots pass it faster than they pass level
  if (Math.abs(o.path(al) - z) > DRONE.shot.size * Math.hypot(1, (z - footAt(who)) / al)) return;
  Object.assign(o, { d: al, z, q: null, r: null, what: 'The drone', by: { mat: 'metal' } });
  dropDrone(F.t);
  observe(F.t, { kind: 'drone', gone: 1, x: d.x, y: d.y, tone: 'good', say: 'DRONE SHOT DOWN AT', text: 'We shot the drone down.' });
  tell('It is coming down. There are parts and a battery in it, but soldiers will look for it.');
}
// For handsNear in hands.js
function droneHands(L, hot, add) {
  const q = G.fallen;
  if (q && !hot && dist(q, L) < 14)
    add('wreck', 'Take the drone apart', q, dist(q, L), DRONE.wreck.secs, () =>
      tell(stripDrone(F.t) ? 'Two parts and a battery, as far as there was room.' : 'You cannot carry any more.'),
    );
}
// In a fight the clock of the map almost stands still, but the drone does not
function droneFoot(dt) {
  if (G.drone && !F.range && F.hot()) droneStep(dt * (FIELD.minPerSec - FIELD.fightPerSec));
}
// What the people on foot can tell: { d, dir, see, hid }, or null when they hear nothing
function droneNow(L) {
  const d = G.drone;
  if (!d || F.range || !L || !droneHeard(L)) return null;
  return { d: dist(d, L), dir: compass(L, d), on: d.on === F.t.id, sure: d.sure[F.t.id] || 0, hid: seenAbove(F.t, L) < 40 };
}
