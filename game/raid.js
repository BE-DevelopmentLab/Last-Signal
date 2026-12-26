// Raids on the camp, fought on foot. Nothing here draws, so it can be tested without a screen.
// G.raid.state: 'ask' while the player chooses, 'auto' when one comparison of strength decides (raidArrives in sim.js),
// 'foot' while it is fought, 'held' or 'out' once it is over and you are still on foot.
// A patrol that takes part has p.raid. S.raidAsk is set by the page: without a page there is nobody to ask.
const raidOn = () => !!G.raid && G.raid.state === 'foot',
  raidAsks = () => !!G.raid && G.raid.state === 'ask',
  raiders = () => G.patrols.filter(p => p.raid && !p.out),
  burnedCamp = () => raidOn() && G.raid.burned;

// Raiders on their way in. True: they wait where they are for now
function raidNear(p) {
  const c = G.camp;
  if (!S.raidAsk || G.raid || dist(p, c) > raidNotice() || dist(G.en.camp || p, c) > RAID.same) return false;
  if (!campPeople().length) return false;
  if (F.t && F.hot()) return true; // one fight at a time
  const L = G.patrols.filter(q => q.mode === 'raid' && dist(q, p) < 700),
    n = L.reduce((s, q) => s + q.n, 0);
  for (const q of L) q.raid = true;
  G.raid = { state: 'ask', from: { x: p.x, y: p.y }, n, was: [], ahead: [], op: null, set: false, burned: false, work: 0, took: 0, take: 0, fall: null };
  G.raid.fall = fallback();
  log('bad', `About ${n} soldiers are coming through the trees from the ${compass(c, p)}. They are ${Math.round(dist(p, c) / 10) * 10} m from the camp.`, p);
  return true;
}
// Where everyone meets if the camp is given up: the place you chose, or good woods on the far side from the raiders
function fallback() {
  const c = G.camp,
    from = (G.raid && G.raid.from) || G.en.asm || null;
  if (c.fall && dist(c.fall, c) > RAID.clear) return c.fall;
  let b = null,
    bs = -1e9;
  for (const r of RAID.fall)
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.283,
        q = { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r };
      if (!inMap(q) || q.x < 150 || q.y < 150 || q.x > W - 150 || q.y > W - 150 || wetAt(q.x, q.y) || woodAt(q.x, q.y) < 0.35) continue;
      const near = Math.min(2000, ...Object.values(G.known.enemy).map(e => dist(e, q)), ...PLACES.filter(p => p.kind === 'town').map(p => dist(p, q)));
      const s = (from ? dist(q, from) : 0) + woodAt(q.x, q.y) * 300 + Math.min(near, 700) - (overWater(c, q) ? 250 : 0);
      if (s > bs) {
        bs = s;
        b = q;
      }
    }
  return b || { x: clamp(2 * c.x - (from ? from.x : c.x - 900), 150, W - 150), y: clamp(2 * c.y - (from ? from.y : c.y), 150, W - 150) };
}
function setFallback(at) {
  const c = G.camp,
    d = dist(at, c);
  if (woodAt(at.x, at.y) < 0.35 || wetAt(at.x, at.y)) return 'Choose somewhere in the trees.';
  if (d < RAID.clear + 50) return 'That is too close to the camp.';
  if (d > RAID.far) return 'That is too far to run with the stores.';
  c.fall = { x: at.x, y: at.y };
  return null;
}
const raidAuto = () => (G.raid.state = 'auto');

// Everyone at camp forms one group: your six first, then volunteers, up to as many as can be led on foot. The rest carry stores ahead
function raidFight() {
  const r = G.raid,
    c = G.camp,
    ts = campTeams().sort((a, b) => leads(b).length - leads(a).length);
  if (!ts.length) return null;
  if (!r.was.length) {
    r.was = ts.map(t => ({ ids: [...t.people], radio: t.radio }));
    r.op = c.operator;
  }
  for (const q of ts) Object.assign(q, { x: c.x, y: c.y });
  const t = ts[0];
  if (ts.length > 1) group(ts);
  const all = t.people.map(P).sort((a, b) => core(b) - core(a) || !!a.wound - !!b.wound || WEAPONS[b.weapon].fire - WEAPONS[a.weapon].fire);
  r.ahead = all.splice(FIELD.maxPeople).map(p => p.id);
  t.people = all.map(p => p.id);
  if (c.operator) c.operator = null;
  Object.assign(t, { tasks: [], path: [], hide: 0, grace: 0, hunt: null, stance: 'fight', away: false });
  r.state = 'foot';
  // the first squad comes straight on, the others from the sides
  const a0 = Math.atan2(r.from.y - c.y, r.from.x - c.x);
  raiders().forEach((p, i) => {
    const a = a0 + RAID.flank[i % RAID.flank.length],
      q = { x: clamp(c.x + Math.cos(a) * RAID.wide, 60, W - 60), y: clamp(c.y + Math.sin(a) * RAID.wide, 60, W - 60) };
    Object.assign(p, { mode: 'raid', order: null, hunt: null, path: i ? [...findPath(p, q, 'foe'), ...findPath(q, c, 'foe')] : findPath(p, c, 'foe') });
  });
  return t;
}

// ---- Getting the radio and the stores out ----
const radioTent = () => (atCabin() ? cabinSpot(CABIN.radio) : { x: G.camp.x + RAID.tent[0], y: G.camp.y + RAID.tent[1] }), // or the radio room of the cabin
  packers = () => {
    const c = radioTent();
    return lead() && dist(lead(), c) < RAID.reach ? standing().filter(m => dist(m, c) < RAID.reach && m.v < 4 && !m.aid && !m.carry) : [];
  },
  // what is taken first
  PACK = ['meds', 'batt', 'charge', 'nade', 'smoke', 'trip', 'rep', 'scanner', 'ammo', 'food', 'parts', 'decoy'];
function packNext(t) {
  const c = G.camp,
    free = capOf(t) - loadOf(t);
  for (const k of PACK) {
    const one =
      { charge: c.gear.charge, nade: c.gear.nade, smoke: c.gear.smoke, trip: c.gear.trip, rep: c.reps, scanner: c.scanner ? 1 : 0, decoy: c.decoys }[k] ?? c[k];
    if (Math.floor(one) >= 1 && (['rep', 'decoy'].includes(k) ? CARRY.space.rep : spaceOf(k)) <= free) return k;
  }
  return null;
}
const canPack = () => raidOn() && !G.raid.burned && !!F.t && packers().length > 0 && (!G.raid.set || !!packNext(F.t));
function packStep(dt) {
  const r = G.raid,
    t = F.t,
    n = packers().length;
  if (!F.pack) return;
  if (!canPack()) {
    if (!n) return void (F.pack = false);
    F.pack = false;
    tell('That is all you can carry. Get to the fallback.');
    return;
  }
  r.work += (dt * n) / (r.set ? RAID.armful : RAID.packSet);
  if (r.work < 1) return;
  r.work = 0;
  if (!r.set) {
    r.set = true;
    tell('The military radio is on someone’s back. Go now, or stay and pack stores.');
    return;
  }
  const k = packNext(t);
  r.took++;
  if (['charge', 'nade', 'smoke', 'trip', 'rep', 'scanner', 'decoy'].includes(k)) pack(t, k, true);
  else {
    G.camp[k]--;
    t.carry[k]++;
  }
}

// ---- How it goes. Called once a step while someone is on foot ----
function raidFoot(dt) {
  if (!raidOn() || !F.t || !lead()) return;
  const r = G.raid,
    c = G.camp,
    L = lead();
  packStep(dt);
  raidShift();
  if (!r.burned && !raiders().length) return raidHeld();
  if (!r.burned) {
    const in_ = inCamp;
    // squads far from you are one point on the map, not people
    if ((F.foes.some(f => !f.dead && in_(f) && raiders().some(p => p.id === f.p)) || raiders().some(p => !p.fight && in_(p))) && !standing().some(in_))
      r.take += dt;
    else r.take = Math.max(0, r.take - dt);
    if (r.take > RAID.hold) raidTaken();
    if (G.over) return;
  }
  if (r.set && dist(L, c) > RAID.clear && !F.hot()) raidOut(F.t);
}
// Losses count for good once a squad stops being part of the raid
const countDead = p => {
  p.raid = false;
  if (p.lost) p.n = Math.max(1, p.n - p.lost);
  delete p.lost;
};
// A squad lost sight of you: it goes on to the camp, or to where the others are
function raidOnward(p) {
  delete p.fight;
  p.note = 0.5;
  if (F.t && F.t.hunt === p.id) F.t.hunt = null;
  Object.assign(p, { mode: 'raid', hunt: null, order: null, readKey: null, path: findPath(p, G.camp, 'foe') });
}
const raidBroken = p => F.foes.filter(f => f.p === p.id && !f.dead).length <= Math.floor((p.first || 0) * SQUAD.quit[p.fight && p.fight.noLead ? 1 : 0]);
// It has had enough, and goes back the way it came
function raidQuit(p) {
  p.raid = false;
  F.after = null;
  if (p.out || p.n < 2) return;
  Object.assign(p, { mode: 'rest', until: G.t + 120, path: findPath(p, G.raid.from, 'foe') });
  tell(`One of their squads has had enough. ${raiders().length ? 'The others are still coming.' : ''}`);
}
function raidHeld() {
  const r = G.raid,
    E = G.en;
  r.state = 'held';
  kinNote('raid');
  F.pack = false;
  unload(F.t);
  for (const k of ['rep', 'scanner', 'decoy']) while (F.t.bag[k] > 0 && atCamp(F.t)) pack(F.t, k, false);
  E.raid = G.t + rr(...RAID.again) * (atCabin() ? CABIN.again : 1);
  E.camp = { x: G.camp.x, y: G.camp.y };
  truth('Your people held the camp against a raid.');
  log('bad', 'We held the camp. They know where you are and will be back within the day. Search the dead, then move the camp.', G.camp);
  tell('You held the camp. Search the dead, then move the camp: they will be back within the day.');
}
// They stand in the middle of the camp and nobody is left there to stop them
function raidTaken() {
  const r = G.raid,
    c = G.camp;
  F.pack = false;
  // Losing the camp and the radio ends the game (Brad)
  if (!r.set) return lose('camp', 'The enemy took the camp, and the radio with it.');
  r.burned = true;
  aheadLoad();
  emptyStores();
  const L = raiders();
  for (const p of L) {
    if (p.fight) {
      p.raid = false;
      continue;
    }
    countDead(p);
    Object.assign(p, {
      mode: 'search',
      until: G.t + rr(60, 120),
      goal: { x: c.x, y: c.y, r: 260, leg: 0, a: Math.atan2(F.t.y - c.y, F.t.x - c.x), run: true },
      path: [],
    });
  }
  G.en.camp = null;
  G.en.raid = 0;
  if (atCabin()) {
    const lost = cabinFalls();
    G.known.cabin = lost;
    log(
      'bad',
      lost === 'burned' ? 'They have taken the cabin and set it on fire.' : 'They have taken the cabin. Nothing is burning, so some of them may mean to stay.',
      c,
    );
    tell('They have the cabin. You have the radio: get to the fallback.');
    return;
  }
  log('bad', 'They have taken the camp and are burning what was left in it.', c);
  tell('They have the camp. You have the radio: get to the fallback.');
}
// Those who went ahead each took an armload
function aheadLoad() {
  const r = G.raid,
    c = G.camp;
  let n = r.ahead.length * RAID.load;
  r.sent = { food: 0, meds: 0, batt: 0, ammo: 0 };
  for (const k in r.sent) {
    const v = Math.min(n, Math.floor(c[k]));
    r.sent[k] = v;
    n -= v;
  }
}
function emptyStores() {
  const c = G.camp;
  for (const k of HAULS) c[k] = 0;
  for (const k in c.gear) c.gear[k] = 0;
  Object.assign(c, { reps: 0, decoys: 0, scanner: false, mast: false, yagi: false, stove: false, job: null, ant: 'wire' });
}
// Clear of them with the radio: the camp is where you are now, on its way to the fallback
function raidOut(t) {
  const r = G.raid,
    c = G.camp;
  if (!r.burned) {
    aheadLoad();
    emptyStores();
    // the raiders go on, find nobody, and look for tracks: raidArrives in sim.js
    for (const p of raiders()) {
      countDead(p);
      if (p.mode !== 'raid') Object.assign(p, { mode: 'raid', hunt: null });
      p.path = findPath(p, c, 'foe');
    }
  }
  if (atCabin()) cabinLeave(null); // nothing is left in it. What becomes of it is up to the raiders
  Object.assign(c, { x: t.x, y: t.y });
  c.batt += 1; // the one in the set
  for (const k in r.sent) c[k] += r.sent[k];
  unload(t);
  for (const k of ['rep', 'scanner', 'decoy']) while (t.bag[k] > 0) pack(t, k, false);
  c.move = { path: findPath(c, r.fall, false), pack: G.t };
  c.fall = null;
  Object.assign(t, { hunt: null, tasks: [], path: [], hide: 0, away: false, trip: null });
  r.state = 'out';
  truth('Your people left the camp in the middle of a raid and got the radio out.');
  log('warn', `We got out with the radio. What we could not carry is gone. Everyone is on the way to the fallback near ${locName(r.fall)}.`, t);
}
// Off foot again: people go back to the groups they were in, and the radios to whoever had them
function raidLeave(t) {
  const r = G.raid;
  if (!r || G.over) return;
  if (r.state === 'foot') return void lose('camp', 'The enemy took the camp. Nobody who fought for it got away.');
  if (r.state !== 'held' && r.state !== 'out') return;
  G.raid = null;
  if (!G.teams.includes(t)) {
    for (const i of r.ahead) if (P(i).st === 'ok') P(i).st = 'home';
    return;
  }
  t.stance = 'avoid';
  t.hunt = null;
  t.people.push(...r.ahead.filter(i => P(i).st === 'ok'));
  if (!atCamp(t)) return;
  const me = leads(t)[0].id,
    of = g => G.teams.find(q => g.ids.some(i => core(P(i)) && q.people.includes(i)));
  for (const g of r.was) {
    if (g.ids.includes(me)) continue;
    const L = g.ids.filter(i => t.people.includes(i)),
      six = L.filter(i => core(P(i)));
    if (!six.length || split(t, six)) continue;
    const ns = six.map(i => G.teams.find(q => q !== t && q.people.includes(i)));
    if (ns.length > 1) group(ns);
    const more = L.filter(i => !six.includes(i));
    t.people = t.people.filter(i => !more.includes(i));
    ns[0].people.push(...more);
  }
  if (r.was.length > 1) giveRadio(t, null);
  for (const g of r.was) if (g.radio && of(g) && !of(g).radio) giveRadio(of(g), g.radio);
  if (r.op && !G.camp.operator && campPeople().some(p => p.id === r.op)) G.camp.operator = r.op;
}
// A game that was closed in the middle of a raid opens again at its start, or on the way out if the radio was already clear of the camp
function raidLoad(g) {
  const r = g.raid;
  if (!r) return;
  if (r.state === 'held' || r.state === 'out') {
    const t = g.teams.find(q => r.was.some(o => o.ids.some(i => q.people.includes(i))));
    if (t) raidLeave(t);
    else g.raid = null;
    return;
  }
  if (r.state !== 'foot') return;
  const t = g.teams.find(q => r.was.some(o => o.ids.some(i => q.people.includes(i))) && dist(q, g.camp) < 3000 && !q.tasks.length);
  if (!t) return void (g.raid = null);
  for (const p of g.patrols) {
    const in_ = p.raid;
    countDead(p);
    if (in_ && !p.out) Object.assign(p, { raid: true, x: r.from.x, y: r.from.y, mode: 'raid', hunt: null, path: findPath(r.from, g.camp, 'foe') });
    else if (p.mode === 'hunt' && p.hunt === t.id) Object.assign(p, { mode: 'rest', hunt: null, until: g.t + 60, path: [] });
  }
  if (r.burned || (r.set && !inCamp(t))) {
    raidOut(t);
    raidLeave(t);
    return;
  }
  t.people.push(...r.ahead);
  Object.assign(t, { x: g.camp.x, y: g.camp.y, hunt: null, tasks: [], path: [] });
  Object.assign(r, { ahead: [], state: 'ask', take: 0, work: 0 });
}
