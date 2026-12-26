// Planned ambushes: tripwires and charges on a timer, hand grenades, smoke to break away behind, and bodies dragged out of sight.
// Rules only, no screen: ambushview.js draws them. Numbers are in AMBUSH in data.js. fight.js calls ambushStep each step on foot, sim.js trapsStep on the map.
// A trap is one of G.charges with how: 'wire' (h: the way whoever set it was looking, the wire runs across that; load: what is on the end) or 'timer' (left: seconds).
// What the player knows of them is G.known.traps, which is not told when soldiers find one.
function fitAmbush(g) {
  if (g.ambush) return;
  g.ambush = 1;
  for (const k in AMBUSH.start) g.camp.gear[k] = (g.camp.gear[k] || 0) + AMBUSH.start[k];
  for (const [id, has] of Object.entries(AMBUSH.stock)) if (g.stock[id]) for (const k in has) g.stock[id][k] = (g.stock[id][k] || 0) + has[k];
}
const trapName = c => (c.how === 'wire' ? 'tripwire' : 'charge on a timer'),
  secsWords = s => (s < 60 ? `${s} seconds` : `${s / 60} minutes`),
  wireLoad = t => (t.bag.nade > 0 ? 'nade' : t.bag.charge > 0 ? 'charge' : null), // a grenade first, for a charge does more by itself
  // both ends of the wire
  wireEnds = c => [1, -1].map(s => ({ x: c.x + Math.cos(c.h) * AMBUSH.wire.half * s, y: c.y - Math.sin(c.h) * AMBUSH.wire.half * s })),
  hidden = b => !!b && !!b.hid,
  soldiers = p => !p.law && !p.town && !p.band; // who the wires are for. Peacekeepers, deputies and neighbors step over them

// ---- Setting one up ----
// what: 'wire', 'wire:nade', 'wire:charge' or 'timer:30'
function startTrap(L, what) {
  const t = F.t,
    [kind, n] = what.split(':'),
    quick = handy(L.id);
  if (F.ride || F.hot() || L.over || F.drag) return;
  if (kind === 'timer') {
    if (!(t.bag.charge > 0)) return void tell('You have no charge with you.');
    F.deed = { do: what, label: 'Setting the timer', x: L.x, y: L.y, need: CHARGE.set * quick, at: 0, who: L.id, go: () => setCharge(lead(), +n) };
    return;
  }
  const load = n || wireLoad(t);
  if (!(t.bag.trip > 0)) return void tell('You have no tripwire with you. The workshop makes them.');
  if (!load || !(t.bag[load] > 0)) return void tell('A tripwire needs a hand grenade or a charge on the end of it.');
  F.deed = { do: what, label: 'Stretching the wire', x: L.x, y: L.y, need: AMBUSH.wire.set * quick, at: 0, who: L.id, go: () => setWire(lead(), load) };
}
function setWire(L, load) {
  const t = F.t;
  t.bag.trip--;
  t.bag[load]--;
  const c = { id: G.nextId++, x: L.x + Math.sin(L.h) * 3, y: L.y + Math.cos(L.h) * 3, h: L.h, tr: null, how: 'wire', load };
  G.charges.push(c);
  knowTrap(t, c, 'TRIPWIRE SET AT', `We put a tripwire across the way at ${locName(c)}, with a ${GEAR[load].name} on it.`);
  tell('The wire is up, across the way you are facing. Your own people know where it is and step over it.');
}
function startTimer(c, secs, q) {
  Object.assign(c, { how: 'timer', left: secs });
  knowTrap(F.t, c, 'CHARGE SET AT', `We left a charge on a timer at ${locName(c)}, set to ${secsWords(secs)}.`);
  tell(`The timer is running${q ? ` under the ${VEHICLES[q.kind].name}` : ''}: ${secsWords(secs)}. Nobody has to stay near to set it off.`);
}
function tookUp(c) {
  const b = F.t.bag,
    load = c.load || 'charge';
  b[load] = (b[load] || 0) + 1;
  if (c.how === 'wire') b.trip = (b.trip || 0) + 1;
  observe(F.t, { kind: 'notrap', id: c.id, x: c.x, y: c.y, text: `We took up our ${trapName(c)} at ${locName(c)}.` });
  tell(c.how === 'wire' ? `You have the wire and the ${GEAR[load].name} back.` : 'You have the charge back.');
}
// What the camp knows of them, once it is told
function knowTrap(t, c, say, text) {
  observe(t, { kind: 'trap', id: c.id, x: c.x, y: c.y, how: c.how, goes: c.how === 'timer' ? G.t + c.left / AMBUSH.rate : 0, tone: 'good', say, text });
}
function heardTrap(e) {
  const K = G.known;
  K.traps = (K.traps || []).filter(q => q.id !== e.id);
  if (e.kind === 'trap') K.traps.push({ id: e.id, x: e.x, y: e.y, how: e.how, goes: e.goes });
}

// ---- Someone comes along ----
const mapLast = new WeakMap(),
  footLast = new WeakMap();
// Whether the way from a to b crosses the wire
function crosses(c, a, b) {
  const s = Math.sin(c.h),
    k = Math.cos(c.h),
    in_ = q => ({ u: (q.x - c.x) * k - (q.y - c.y) * s, v: (q.x - c.x) * s + (q.y - c.y) * k }),
    p = in_(a),
    q = in_(b);
  if (p.v > 0 === q.v > 0) return false;
  return Math.abs(lerp(p.u, q.u, p.v / (p.v - q.v))) < AMBUSH.wire.half;
}
function findOdds(p, c) {
  const D = AMBUSH.wire.find;
  return (
    (p.ride ? CONVOY.eyes : 1) *
    ((isNight() ? D.night : D.day) + (p.keen > F_s() || ['search', 'track'].includes(p.mode) ? D.keen : 0) + (p.dog ? D.dog : 0)) *
    lerp(1, D.brush, brushAt(c.x, c.y)) *
    clearAir(c) *
    (p.fight ? D.fight : 1)
  );
}
const F_s = () => (typeof F !== 'undefined' && F.t ? F.s : 1e12);
// Traps close to whoever is on foot go by what each soldier does. All others go by the map
const byFoot = c => typeof F !== 'undefined' && !!F.t && !F.range && dist(c, F.t) < FIELD.meet;
function wiresFoot() {
  const W_ = G.charges.filter(c => c.how === 'wire' && byFoot(c)),
    van = theConvoy(),
    hit = van && W_.find(c => convoyWire(van, c));
  if (hit) return goOff(hit);
  for (const f of F.foes) {
    const was = footLast.get(f);
    footLast.set(f, { x: f.x, y: f.y });
    if (f.dead || !was || !W_.length) continue;
    const p = squadOf(f);
    if (!p || !soldiers(p)) continue;
    for (const c of W_) {
      if (!G.charges.includes(c)) continue;
      const d = dist(f, c);
      if (d > 60) continue;
      const by = (c.by = c.by || {});
      if (d < AMBUSH.wire.see && by[p.id] == null) {
        by[p.id] = Math.random() < findOdds(p, c) ? 1 : 0;
        if (by[p.id]) {
          foundWire(p, c, f);
          return;
        }
      }
      if (crosses(c, was, f)) {
        goOff(c);
        return;
      }
    }
  }
}
// They cut it and keep what was on it. Your people only know if they were watching
function foundWire(p, c, f) {
  G.charges = G.charges.filter(q => q !== c);
  alertUp(ENEMY.up.kill);
  heat(c, 20);
  if (f && !p.fight) {
    p.keen = F.s + QUIET.keen;
    notice(p, c);
  }
  if (f && F.foes.some(q => q.p === p.id && q.seen)) {
    observe(F.t, {
      kind: 'notrap',
      id: c.id,
      x: c.x,
      y: c.y,
      tone: 'bad',
      say: 'THEY FOUND OUR WIRE AT',
      text: `Soldiers found our tripwire at ${locName(c)} and cut it.`,
    });
    tell('They have found your tripwire. They know someone is about.');
  }
  truth(`${p.id} patrol found a tripwire at ${locName(c)} and cut it.`);
}
// On foot, with you near enough to see and hear it
function goOff(c) {
  G.charges = G.charges.filter(q => q !== c);
  const w = { foes: 0, cars: 0, folk: 0, posts: 0 },
    t = F.t;
  if (c.load === 'nade') burst(c, w, { trap: c });
  else explode(c, w);
  if (!F.t || !G.teams.includes(t)) return;
  const said = [
    w.foes ? `${w.foes} soldier${w.foes > 1 ? 's' : ''} down` : '',
    w.cars ? `${w.cars} vehicle${w.cars > 1 ? 's' : ''} destroyed` : '',
    w.posts ? 'the generator is burning' : '',
    w.folk ? `${w.folk} of the neighbors hurt` : '',
  ].filter(Boolean);
  // what it did can only be told by someone who sees the place
  const sees = standing().some(m => dist(m, c) < 90 || clearLine(m, c)),
    text = `Our ${trapName(c)} at ${locName(c)} went off${said.length && sees ? ': ' + said.join(', ') : ''}.`;
  observe(t, { kind: 'notrap', id: c.id, x: c.x, y: c.y, tone: w.folk && sees ? 'bad' : 'good', say: 'EXPLOSION AT', text });
  tell(text);
}
// A soldier killed by a trap, with nobody there to shoot back at
function blownUp(p, f) {
  p.n--;
  keepRoles(p);
  if (p.lp) p.lp.guards = p.n;
  if (p.law) lawHurt(p.lp, 1, F.t);
  else fameUp(alive(F.t), FOLK.fame.kill);
  if (p.n > 0) return;
  lastGone(p, F.t);
}
// The others: they take cover, look about them, and search round the place. If one of you is close by, they know it
function shaken(at, r) {
  const S_ = AMBUSH.shaken;
  for (const p of squads().slice()) {
    if (p.fight || !(p.n > 0) || dist(p, at) > r) continue;
    const A = F.foes.filter(f => f.p === p.id && !f.dead),
      hit = A.some(f => dist(f, at) < CHARGE.hurt);
    if (p.law) p.note = Math.max(p.note || 0, 0.5);
    else if (hit && standing().some(m => dist(m, at) < S_.near && A.some(f => clearLine(m, f)))) alarm(p, 'noise');
    else {
      p.keen = F.s + S_.keen;
      notice(p, at);
      if (hit && !p.lp && !p.raid)
        Object.assign(p, {
          mode: 'search',
          order: null,
          path: [],
          goal: { x: at.x, y: at.y, r: 160, leg: 0, a: Math.random() * 6.28 },
          until: G.t + AMBUSH.map.rest,
        });
    }
    if (!F.t) return;
  }
}

// ---- The same with nobody of yours there ----
function trapsStep(dt) {
  if (!G.charges || !G.charges.some(c => c.how)) {
    if (G.known.traps && G.known.traps.length) trapsGone();
    return;
  }
  for (const c of G.charges.slice()) {
    if (!c.how || byFoot(c)) continue;
    if (c.how === 'timer') {
      c.left -= dt * AMBUSH.rate;
      if (c.left <= 0) mapBlast(c);
      continue;
    }
    for (const p of G.patrols) {
      const was = mapLast.get(p);
      if (p.out || p.fight || !was || (was.x === p.x && was.y === p.y) || dist(was, p) > 400 || toLine(c, was, p) > AMBUSH.map.reach) continue;
      const by = (c.by = c.by || {});
      if (by[p.id] != null) continue;
      by[p.id] = R() < findOdds(p, c) ? 1 : 0;
      if (by[p.id]) foundWire(p, c);
      else mapBlast(c, p);
      break;
    }
  }
  for (const p of G.patrols) mapLast.set(p, { x: p.x, y: p.y });
  trapsGone();
}
function toLine(c, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    k = clamp(((c.x - a.x) * dx + (c.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(a.x + dx * k - c.x, a.y + dy * k - c.y);
}
function mapBlast(c, on) {
  G.charges = G.charges.filter(q => q !== c);
  const load = c.load || 'charge',
    near_ = on ? [on] : G.patrols.filter(p => !p.out && !p.fight && dist(p, c) < CHARGE.hurt);
  if (load === 'charge') explode(c, { foes: 0, cars: 0, folk: 0, posts: 0 });
  else {
    heat(c, 40);
    bheat(c, 25);
  }
  for (const p of near_) {
    const [a, b] = AMBUSH.map.toll[load],
      n = Math.min(p.n, a + ri(b - a + 1));
    rolesOf(p).splice(p.n - n);
    p.n -= n;
    truth(`${p.id} patrol walked into ${c.how === 'wire' ? 'a tripwire' : 'a charge on a timer'} at ${locName(c)} and lost ${n}.`);
    // whoever they were after gets away while they see to their wounded
    for (const t of G.teams)
      if (t.hunt === p.id) {
        t.hunt = null;
        t.run = false;
        t.grace = G.t + 60;
        observe(t, { kind: 'fact', tone: 'good', x: t.x, y: t.y, say: 'CLEAR AT', text: 'There was an explosion behind us, and they have stopped coming.' });
      }
    p.hunt = null;
    if (p.n < 2) {
      p.n = 5 + ri(3);
      p.raid = false;
      patrolLost(p, c);
    } else if (!['raid', 'gather'].includes(p.mode)) Object.assign(p, { mode: 'rest', until: G.t + AMBUSH.map.rest, path: [], order: null, readKey: null });
  }
  if (load !== 'charge') dispatch(c, 300, 'search', 6);
  // who hears it
  const far = AMBUSH.map.hear * quieter(),
    text = `An explosion near ${locName(c)}, where our ${trapName(c)} was.`;
  if (campPeople().length && dist(G.camp, c) < far) {
    heardTrap({ kind: 'notrap', id: c.id });
    log('info', text, c);
  }
  for (const t of G.teams) if (!atCamp(t) && dist(t, c) < far) observe(t, { kind: 'notrap', id: c.id, x: c.x, y: c.y, say: 'EXPLOSION AT', text });
}
// Whoever passes a place where a trap should be sees that it is gone
function trapsGone() {
  for (const k of G.known.traps || [])
    if (!G.charges.some(c => c.id === k.id))
      for (const t of G.teams)
        if (dist(t, k) < 60 && !t.obs.some(e => e.kind === 'notrap' && e.id === k.id)) {
          observe(t, {
            kind: 'notrap',
            id: k.id,
            x: k.x,
            y: k.y,
            tone: 'warn',
            say: 'WIRE GONE AT',
            text: `Our ${trapName(k)} at ${locName(k)} is gone. It went off, or somebody found it.`,
          });
          tryReport(t);
          break;
        }
}

// ---- Throwing ----
const nadesOf = (p, role) => ((p.army || 'coalition') === 'coalition' && !p.law && !p.town && !p.band ? +(Math.random() < (AMBUSH.foe.has[role] || 0)) : 0),
  canThrow = m => up(m) && !m.over && !m.carry && !F.ride && !(F.deed && F.deed.do === 'tackle') && F.s - (m.thr ?? -9) > AMBUSH.nade.secs;
// kind: 'nade' or 'smoke'. Returns why not, or null
function throwIt(m, kind, at) {
  const b = F.t.bag,
    N = AMBUSH[kind];
  if (!m || !canThrow(m)) return '';
  if (!(b[kind] > 0)) return `You have no ${GEAR[kind].many} with you.`;
  const q = landsAt(m, at, N.range, 0),
    near = kind === 'nade' ? Math.min(...F.men.map(o => dist(o, q))) : 1e9;
  if (near < N.safe) return `Too close: it would land ${Math.round(near / LIFE)} m from one of you. Aim further away.`;
  b[kind]--;
  letGo();
  F.deed = null;
  toss(m, kind, landsAt(m, at, N.range, AMBUSH.nade.off), AMBUSH.nade.fuse);
  if (kind === 'nade' && F.rule === 'ambush') F.sprung = true;
  return null;
}
// Where it comes down: no further than an arm can throw, and on this side of a wall
function landsAt(m, at, range, off) {
  const d = clamp(dist(m, at), 4, range),
    a = headTo(m, at) + (Math.random() + Math.random() - 1) * off,
    dx = Math.sin(a),
    dy = Math.cos(a);
  let far = d * (1 + (Math.random() + Math.random() - 1) * off * 1.5);
  for (const w of SOLIDS)
    if (w.h > 10 && Math.abs(w.x - m.x) < far + 90 && Math.abs(w.y - m.y) < far + 90)
      far = Math.min(far, Math.max(1, wallHit(m.x, m.y, dx, dy, far + 2, w) - 2));
  return { x: m.x + dx * far, y: m.y + dy * far };
}
function toss(m, kind, to, fuse, foe) {
  const d = dist(m, to);
  m.thr = F.s;
  m.cd = Math.max(m.cd, AMBUSH.nade.secs);
  m.h = headTo(m, to);
  F.nades.push({
    kind,
    foe: !!foe,
    x0: m.x,
    y0: m.y,
    x: m.x,
    y: m.y,
    x1: to.x,
    y1: to.y,
    t: F.s + 0.35,
    fly: clamp(d / AMBUSH.nade.fly, 0.4, 1.8),
    fuse,
    dodged: {},
  });
}
// The enemy's or anyone's grenade that is about to go off beside this person
const nadeBy = m => (F.nades.length ? F.nades.find(n => n.kind === 'nade' && n.down && dist(n, m) < AMBUSH.nade.hurt * 0.75) : null);
function nadesStep() {
  for (const n of F.nades.slice()) {
    const k = clamp((F.s - n.t) / n.fly, 0, 1);
    n.x = lerp(n.x0, n.x1, k);
    n.y = lerp(n.y0, n.y1, k);
    n.k = k;
    if (k < 1) continue;
    if (!n.down) {
      n.down = F.s;
      if (n.kind === 'smoke') {
        F.nades = F.nades.filter(q => q !== n);
        F.smokes.push({ x: n.x, y: n.y, t: F.s });
        heat(F.t, 8);
        for (const p of squads()) if (!p.fight && dist(p, n) < AMBUSH.smoke.hint * clearAir(n, p)) notice(p, n);
        continue;
      }
      if (!n.foe) for (const p of squads()) if (!p.fight && F.foes.some(f => f.p === p.id && !f.dead && dist(f, n) < 16)) alarm(p, 'noise');
    }
    for (const f of F.foes) {
      // some of them see it and run
      if (f.dead || f.heldT > F.s || n.dodged[f.p + f.i] || dist(f, n) > AMBUSH.nade.hurt * 0.7 || !squadOf(f)?.fight) continue;
      n.dodged[f.p + f.i] = 1;
      if (f.react > 0 || f.sup > F.s || Math.random() > AMBUSH.foe.dodge) continue;
      const a = headTo(n, f);
      Object.assign(f, { go: { x: f.x + Math.sin(a) * 45, y: f.y + Math.cos(a) * 45 }, plan: 2.5, moveT: F.s + 2.5 });
    }
    if (F.s - n.down < n.fuse) continue;
    F.nades = F.nades.filter(q => q !== n);
    burst(n, { foes: 0, folk: 0 }, { foe: n.foe });
    if (!F.t || !lead()) return;
  }
}
// A hand grenade goes off. o.foe: a soldier threw it. o.trap: it was on a wire
function burst(at, w, o = {}) {
  const N = AMBUSH.nade,
    t = F.t;
  F.booms.push({ x: at.x, y: at.y, t: F.s, small: true });
  const force = q => {
    const d = Math.max(0.1, dist(at, q));
    if (d > N.hurt) return 0;
    let k = d < N.kill ? 1 : (1 - (d - N.kill) / (N.hurt - N.kill)) * (0.5 + Math.random());
    for (const b of SOLIDS) if (!(b.low && !q.low) && wallHit(at.x, at.y, (q.x - at.x) / d, (q.y - at.y) / d, d, b) < d - 0.5) k *= N.wall[b.m] ?? N.wall.other;
    return N.dmg * k * (q.ar > 0 ? N.vest : 1) * (helmOf(q) ? WEARS.helmet.hard : 1) * (q.low ? N.low : 1);
  };
  if (o.trap) F.trap = o.trap;
  for (const f of F.foes.slice()) {
    if (f.dead) continue;
    const v = force(f);
    if (v < 3) continue;
    f.hp -= v;
    f.hitBy = { zone: 'blast', a: headTo(at, f), d: dist(at, f), t: F.s };
    f.sup = F.s + 2.5;
    f.hurtT = F.s;
    if (f.hp <= 0) {
      w.foes++;
      killFoe(f);
    } else f.bleed = (f.bleed || 0) + v * 0.015;
  }
  F.trap = null;
  if (F.range) return;
  if (!o.trap)
    for (const m of F.men.slice()) {
      const v = m.down ? 0 : force(m);
      if (v < 3) continue;
      m.hp -= v;
      m.bleed = (m.bleed || 0) + v * 0.012;
      m.hitBy = { zone: 'blast', a: headTo(at, m), d: dist(at, m), t: F.s };
      m.sup = F.s + 1.5;
      m.hurtT = F.s;
      hitMan(m);
      if (!F.t || !G.teams.includes(t)) return;
    }
  if (!isNight())
    for (const p of PLACES)
      if (p.kind === 'town' && dist(p, at) < 400)
        for (const q of outside(p)) {
          const v = force(q);
          if (v < 35) continue;
          folkHit(q, !o.foe, v > 90);
          w.folk++;
        }
  if (o.foe) return;
  heat(at, 40);
  bheat(at, 25);
  if (o.trap) {
    shaken(at, N.hear);
    dispatch(at, 300, 'search', 6);
    return;
  }
  for (const p of squads().slice()) if (!p.fight && p.n > 0 && dist(p, at) < N.hear * quieter()) alarm(p, 'noise');
  if (G.patrols.some(p => !p.fight && !p.out && dist(p, at) < N.far * quieter())) dispatch(at, 300, 'search', 6);
  if (w.foes) tell(`${w.foes} soldier${w.foes > 1 ? 's' : ''} down.`);
}
// A soldier with a grenade throws it at someone who stays behind cover
function foeThrows(f, p, m, L) {
  const A = AMBUSH.foe,
    w = p.fight;
  if (!w || p.law || p.town || p.band || f.rel > 0 || f.sup > F.s || F.s < (w.nadeT ?? (w.nadeT = F.s + A.after)) || !f.last) return;
  const at = m || f.last,
    d = dist(f, at);
  if (d < A.range[0] || d > A.range[1]) return;
  // they need to have been in one place: running people are hard to hit
  const who = F.men.find(o => up(o) && dist(o, at) < 6);
  if (!who || who.v > 4 || F.s - (p.seenT || 0) > 6) return;
  if ((typeof houseAt === 'function' && houseAt(who)) || L.some(o => o !== f && !o.dead && dist(o, at) < A.own)) return;
  w.nadeT = F.s + 1;
  if (Math.random() > A.chance) return;
  const to = landsAt(f, at, A.range[1] + 5, A.off);
  if (dist(to, at) > 30) return;
  w.nadeT = F.s + lerp(...A.every, Math.random());
  f.nade--;
  toss(f, 'nade', to, A.fuse, true);
  tell('Grenade! Get away from it.');
}

// ---- Smoke ----
const smokeSize = s => {
    const a = F.s - s.t,
      S_ = AMBUSH.smoke;
    return S_.r * Math.sqrt(clamp(a / S_.grow, 0, 1)) * clamp((S_.lasts - a) / S_.fades, 0, 1);
  },
  smokeBetween = (a, b) => dist(a, b) > AMBUSH.smoke.near && F.smokes.some(s => toLine(s, a, b) < smokeSize(s) * 0.85);
// On the map, by order: people who are being chased leave a cloud behind them. Returns what they do next, or null without smoke
function smokeAway(t, p) {
  if (!(t.bag.smoke > 0)) return null;
  t.bag.smoke--;
  t.smoked = G.t + AMBUSH.chase.mins;
  const d = dist(t, p) || 1,
    q = { x: clamp(t.x + ((t.x - p.x) / d) * 500, 80, W - 80), y: clamp(t.y + ((t.y - p.y) / d) * 500, 80, W - 80) },
    c = bestCover(q, 160, p);
  return [
    { kind: 'move', x: c.x, y: c.y, how: 'fast' },
    { kind: 'hide', x: c.x, y: c.y, how: 'careful' },
  ];
}

// ---- Bodies ----
const dragNear = L =>
  F.ride || F.hot() || L.carry || F.range
    ? []
    : F.bodies.filter(b => b.foe && dist(b, L) < AMBUSH.drag.reach).sort((a, b) => (bodyKey(a) ?? 9) - (bodyKey(b) ?? 9) || dist(a, L) - dist(b, L));
function takeHold(L, b) {
  if (!L || !F.bodies.includes(b)) return;
  F.strip = false;
  b.hid = false;
  F.drag = { who: L.id, b };
  tell('You have hold of the body. Walk backward with it to thick brush or indoors, then press F.');
}
function letGo() {
  const D = F.drag;
  if (!D) return;
  F.drag = null;
  const b = D.b,
    ok = brushAt(b.x, b.y) >= AMBUSH.drag.cover || !!houseAt(b);
  b.hid = ok;
  if (!F.hot()) tell(ok ? 'Out of sight. Someone would have to walk over it to find it.' : 'It lies in the open here. Soldiers will see it from far off.');
}
function dragStep(L) {
  const D = F.drag;
  if (!D) return;
  if (D.who !== L.id || F.hot() || F.ride || L.down || F.trigger || !F.bodies.includes(D.b)) return letGo();
  const b = D.b,
    d = dist(b, L),
    gap = AMBUSH.drag.gap;
  if (d > 40) return letGo();
  L.low = false;
  if (d <= gap) return;
  b.x = L.x + ((b.x - L.x) / d) * gap;
  b.y = L.y + ((b.y - L.y) / d) * gap;
}

// ---- One step of real time on foot ----
function ambushStep(dt) {
  if (F.nades.length) nadesStep();
  if (!F.t || !lead()) return;
  if (F.smokes.length) F.smokes = F.smokes.filter(s => F.s - s.t < AMBUSH.smoke.lasts);
  if (F.range || !G.charges.some(c => c.how)) return;
  wiresFoot();
  if (!F.t) return;
  for (const c of G.charges.slice())
    if (c.how === 'timer' && byFoot(c)) {
      c.left -= dt;
      if (c.left <= 0) goOff(c);
      if (!F.t) return;
    }
}
