// How North Korean squads fight, for the Unreal game: little ammunition, clumsy teamwork under a leader, pulling back, shouting.
// Loaded after the rule files. squads-hooks.js puts the calls to it into fight.js and sim.js. With SQ.on false everything is as it was.
// Decided by Brad (Dec 29, 2026): they are less organized, less professional, less equipped, and take less ammunition into a fight.
// The numbers are Claude's. Distances are in map units of the browser game and shrink with FOOT_K at true scale
const SQ = {
  on: typeof TRUE_SCALE === 'undefined' || !!TRUE_SCALE, // behind the Unreal switch, like every change to the rules there
  bursts: false, // the Unreal rules have bursts and scatter of their own; true only to try this beside the browser rules
  load: { rifle: 5, leader: 5, radio: 5, medic: 5, gunner: 7, rpk: 5, marksman: 9, heavy: 4 }, // magazines or belts, with the one in the gun. A US infantry load cut by a third (Brad): 210 rounds become 150, 600 for a machine gun 400
  plates: 0.45, // share who wear armor plates. A leader always does
  medic: 0.5, // share of squads with a medic, and with a radio that works
  radio: 0.7,
  low: 0.4, // share of what they brought from which a soldier saves rounds
  open: { blind: 5, wide: 2.4 }, // each contact begins with one full magazine without a pause (Brad, Dec 29, 2026). blind: seconds after they last saw someone in which they go on firing at the place. wide: how much wider it goes
  burst: [2, 5], // then they slow down: rounds in a burst, how much faster those come, seconds between bursts, and how much wider they go
  quick: 0.19,
  rest: [1.3, 2.6],
  wild: 1.6,
  saving: { slow: 1.9, wide: 0.85, reach: 0.75 }, // single shots, better aimed, and only at someone this share of the gun's range away
  borrow: { reach: 60, most: 2, secs: 3 }, // how far they go for the magazines of the fallen, how many they take, and how long it takes
  dry: 0.17, // share of the squad's ammunition left when it breaks off
  flank: { after: [4, 8], again: [10, 18], most: 28, share: 0.4, gap: 7, wide: 72, turn: 1.05, late: 0.35 }, // late: chance that the others stop covering too early
  panic: { every: [2.5, 5], hide: 0.4, wild: 0.45 }, // without a leader. The rest of the chance is running
  pull: { secs: 11, turn: 2.6, far: 330 }, // how long a squad that has had enough takes to get away, how often its halves change over, and how far is away
  refill: { stop: 400, convoy: 250, go: 0.35 }, // how near the truck stop or the convoy they get more, and the share left from which they go for it
  shout: { every: 5, hear: 420 },
};
const SK = () => (typeof FOOT_K === 'undefined' ? 1 : FOOT_K),
  sqIs = p => SQ.on && !!p && (p.army || 'coalition') === 'coalition' && !p.law && !p.town && !p.band,
  sqOf = f => (f.id ? null : squadOf(f)),
  sqBetween = r => lerp(r[0], r[1], Math.random()),
  // the same patrol always has, or has not, its medic and its radio, until it is replaced
  sqLuck = (p, k) => mulberry([...(p.id + k)].reduce((s, c) => (s * 31 + c.charCodeAt(0)) | 0, G.seed | 0))();

// ---- What they carry ----
// The PKM is only at posts and other fixed positions and on vehicles. A patrol on foot has AKs, and an RPK or an SVD (Brad, Dec 29, 2026)
const sqFixed = p => !!(p.lp || p.convoy || p.truck);
function sqRoles(p, want) {
  if (!sqIs(p)) return;
  const was = p.special;
  p.special = !sqFixed(p) ? (was === 'gunner' ? 'rpk' : was) : was === 'rpk' ? 'gunner' : was;
  for (const L of [want, p.roles || []]) L.forEach((r, i) => (r === was || (!sqFixed(p) && r === 'gunner')) && (L[i] = p.special));
  const i = want.indexOf('medic');
  if (i >= 0 && !p.lp && sqLuck(p, 'medic') >= SQ.medic) want[i] = 'rifle';
}
// The gun that comes with help called on foot
const sqHelp = p => (sqIs(p) && p.special === 'gunner' ? 'rpk' : p.special);
const sqPlate = (p, role) => (!sqIs(p) || role === 'leader' || Math.random() < SQ.plates ? 100 : 0);
// Magazines besides the one in the gun. The ammunition rules (ammo.js) are to answer this one day: only sqSpare, sqRounds and sqFull know how it is kept
function sqSpare(f) {
  if (f.spare == null) {
    const per = gunOf(f).mag,
      p = sqOf(f),
      left = Math.round((SQ.load[f.role] || 3) * per * (p && !p.lp ? (p.share ?? 1) : 1));
    f.mag = Math.min(f.mag, left);
    f.spare = Math.max(0, Math.round((left - f.mag) / per));
  }
  return f.spare;
}
const sqRounds = f => Math.max(0, f.mag) + sqSpare(f) * gunOf(f).mag,
  sqFull = f => (SQ.load[f.role] || 3) * gunOf(f).mag,
  sqDry = f => sqRounds(f) <= 0,
  sqLow = f => sqRounds(f) < sqFull(f) * SQ.low;
// Called when a soldier wants to reload: true if there is nothing to reload with
const sqEmpty = f => sqIs(sqOf(f)) && sqSpare(f) <= 0;
function sqLoad(f) {
  if (!sqIs(sqOf(f))) return gunOf(f).mag;
  f.spare = Math.max(0, sqSpare(f) - 1);
  return gunOf(f).mag;
}

// ---- Shooting ----
// The first magazine of a contact, all of it at once. The marksman does not join in
function sqOpening(f) {
  const p = sqOf(f),
    w = p && p.fight;
  if (!sqIs(p) || !w || !sqAuto(f)) return false;
  if (f.openIn !== w) Object.assign(f, { openIn: w, opened: false });
  if (f.mag <= 0 || f.rel > 0) f.opened = true;
  return !f.opened;
}
// At where they last saw somebody, seen or not
function sqBlind(f, p, m) {
  if (m || !sqOpening(f) || !f.last || F.s - p.seenT > SQ.open.blind || f.sup > F.s) return;
  const a = headTo(f, f.last),
    d = dist(f, f.last);
  if (d < 8 * SK() || d > gunOf(f).range) return;
  f.h += wrap(a - f.h) * 0.2;
  if (Math.abs(wrap(a - f.h)) < 0.3) shoot(f, a, true, { far: d, slow: sqSlow(f), spread: SQ.open.wide * 2 });
}
// Whether they fire now. Full of ammunition they waste it in long bursts, later they count every round
function sqFire(f, p, m, d) {
  if (!sqIs(p)) return true;
  if (f.mag <= 0) return !sqDry(f);
  if (sqOpening(f)) return true;
  if (f.hold > F.s) return false;
  if (sqLow(f)) {
    if (!f.toldLow) {
      f.toldLow = true;
      sqShout(p, f, 'low');
    }
    return d < gunOf(f).range * SQ.saving.reach;
  }
  if (!SQ.bursts || f.cd > 0 || f.rel > 0) return true;
  if (!(f.burst > 0)) f.burst = Math.round(sqBetween(SQ.burst));
  if (--f.burst <= 0) f.hold = F.s + sqBetween(SQ.rest);
  return true;
}
const sqAuto = f => ['ak', 'rpk', 'pkm'].includes(f.gun),
  sqSlow = f => (!sqIs(sqOf(f)) ? 1 : sqLow(f) && !sqOpening(f) ? SQ.saving.slow : SQ.bursts && sqAuto(f) ? SQ.quick : 1),
  sqWide = f => (!sqIs(sqOf(f)) ? 1 : sqOpening(f) ? SQ.open.wide : sqLow(f) ? SQ.saving.wide : (SQ.bursts && sqAuto(f)) || f.nerve === 'wild' ? SQ.wild : 1);

// ---- Shouting. Your people do not know the words, only where it comes from and what follows ----
const SHOUT = {
  flank: s => `Someone shouts an order. Men are moving round to your ${s}.`,
  cover: () => 'One of them shouts, and the rest fire faster.',
  low: () => 'A soldier shouts and holds up an empty magazine.',
  back: () => 'Shouting. They are pulling back.',
  lost: () => 'They shout over each other. Nobody seems to be in charge.',
};
function sqShout(p, f, what, side) {
  const L = lead(),
    w = p.fight;
  if (!w || !L || (w.shoutT > F.s && what !== 'flank' && what !== 'back')) return;
  if (dist(f, L) > SQ.shout.hear * SK()) return;
  w.shoutT = F.s + SQ.shout.every;
  (F.shouts = (F.shouts || []).filter(s => F.s - s.t < 6)).push({ x: f.x, y: f.y, t: F.s, what }); // for the sound
  tell(SHOUT[what](side));
}
// Left or right of you, by where you look
const sqSide = q => {
  const L = lead();
  return wrap(headTo(L, q) - L.h) < 0 ? 'left' : 'right';
};

// ---- Together ----
const sqMen = p => F.foes.filter(f => f.p === p.id && !f.dead);
function sqAlarm(p) {
  if (!sqIs(p)) return;
  p.fight.flankT = F.s + sqBetween(SQ.flank.after);
  if (!p.lp && sqLuck(p, 'radio') > SQ.radio) p.fight.call = 0; // the radio does not work
}
function sqLeader(p) {
  if (!sqIs(p) || !p.fight) return;
  const w = p.fight,
    one = sqMen(p)[0];
  if (one) sqShout(p, one, 'lost'); // those already on their way round go on
}
function sqPlan(p, L) {
  const w = p.fight,
    boss = L.find(f => f.role === 'leader');
  if (w.team) {
    const T = w.team,
      men = L.filter(f => T.men.includes(f.i));
    if (!men.length || F.s > T.till || men.every(f => f.there)) {
      for (const f of men) f.there = false;
      w.team = null;
      w.flankT = F.s + sqBetween(SQ.flank.again);
    }
    return;
  }
  if (!boss || w.noLead || w.pull || p.raid || F.s < w.flankT || L.length < 4 || F.s - p.seenT > 5) return;
  const to = boss.last;
  if (!to) return;
  const can = L.filter(f => f.role === 'rifle' && !f.bleed && !sqLow(f)),
    n = Math.min(can.length, Math.max(1, Math.round(L.length * SQ.flank.share)));
  w.flankT = F.s + 4;
  if (!n) return;
  const a = headTo(to, { x: p.x, y: p.y }),
    r = SQ.flank.wide * SK(),
    at = k => ({ x: to.x + Math.sin(a + k * SQ.flank.turn) * r, y: to.y + Math.cos(a + k * SQ.flank.turn) * r }),
    good = q => openGround(q.x, q.y) && !inWall(q.x, q.y, 3 * SK()),
    ks = [1, -1].filter(k => good(at(k))).sort((j, k) => woodAt(at(k).x, at(k).y) - woodAt(at(j).x, at(j).y)); // the side with more trees
  if (!ks.length) return;
  const go = at(ks[0]),
    men = can.sort((f, g) => dist(f, go) - dist(g, go)).slice(0, n);
  w.team = { men: men.map(f => f.i), at: go, till: F.s + SQ.flank.most, cover: F.s + (Math.random() < SQ.flank.late ? 5 : SQ.flank.most) };
  sqShout(p, boss, 'flank', sqSide(go));
}
// To the magazines of someone who has fallen
function sqBorrow(f, p, dt) {
  if (!sqDry(f) || f.rel > 0) return false;
  const near = F.bodies
    .filter(b => b.foe && b.was && b.was !== f && b.was.gun === f.gun && sqRounds(b.was) > 0 && !b.searched && dist(b, f) < SQ.borrow.reach * SK())
    .sort((a, b) => dist(a, f) - dist(b, f))[0];
  if (!near) return false;
  if (!goTo(f, near, FIELD.walk * FIELD.chase, dt, 4 * SK() + (SK() < 1 ? 0.6 : 0))) return true;
  f.v = 0;
  f.low = true;
  f.take = (f.take || 0) + dt;
  if (f.take < SQ.borrow.secs) return true;
  f.take = 0;
  const q = near.was,
    n = Math.min(SQ.borrow.most, sqSpare(q));
  if (n) {
    q.spare -= n;
    f.spare = sqSpare(f) + n;
  } else {
    f.mag = q.mag;
    q.mag = 0;
  }
  return true;
}
const sqAway = (f, p, dt, k = 1) => {
  const L = lead() || f.last,
    a = headTo(L, f) + ((f.i % 5) - 2) * 0.12,
    r = 60 * SK();
  goTo(f, { x: f.x + Math.sin(a) * r, y: f.y + Math.cos(a) * r }, FIELD.walk * FIELD.chase * k, dt, 1);
};
// One soldier in a fight, before he does what he would do by himself. True: that is all he does now
function sqMove(f, p, L, m, dt) {
  if (!sqIs(p) || p.raid) return false;
  const w = p.fight;
  if (w.planT !== F.s) {
    w.planT = F.s;
    sqPlan(p, L);
  }
  if (gunOf(f).tripod) return false;
  sqBlind(f, p, m);
  if (!G.teams.includes(F.t)) return true;
  if (w.pull) {
    // one half goes while the other shoots, then they change over
    const half = Math.floor((F.s - w.pull) / SQ.pull.turn) % 2;
    if (f.i % 2 === half || sqDry(f) || w.noLead) return (sqAway(f, p, dt, 1.25), (f.low = false), true);
    f.go = null;
    return false;
  }
  if (sqBorrow(f, p, dt)) return true;
  if (sqDry(f) && !f.rel) {
    // nothing left to shoot with: down, behind something
    f.go = null;
    f.v = 0;
    f.low = true;
    return true;
  }
  const T = w.team;
  if (T && T.men.includes(f.i)) {
    if (f.there) return false;
    const k = T.men.indexOf(f.i) - (T.men.length - 1) / 2; // too close together, which is how a machine gun or a grenade wants them
    f.low = f.sup > F.s; // under fire they go on, bent low and slower
    if (goTo(f, { x: T.at.x + k * SQ.flank.gap * SK(), y: T.at.y - k * 3 * SK() }, FIELD.walk * FIELD.chase * (f.low ? 0.7 : 1.3), dt, 4 * SK())) {
      f.there = true;
      f.go = null;
      f.plan = 4;
      return false;
    }
    return true;
  }
  if (T && F.s < T.cover) {
    if (m) f.go = null; // the rest stay where they are and shoot
    return false;
  }
  if (w.noLead) {
    if (F.s > (f.nerveT || 0)) {
      f.nerveT = F.s + sqBetween(SQ.panic.every);
      const r = Math.random();
      f.nerve = r < SQ.panic.hide ? 'hide' : r < SQ.panic.hide + SQ.panic.wild ? 'wild' : 'run';
    }
    if (f.nerve === 'run') return (sqAway(f, p, dt, 1.3), (f.low = false), true);
    if (f.nerve === 'hide') return ((f.v = 0), (f.low = true), true);
  }
  return false;
}
// Whether the fight ends now. enough: they have lost too many. They do not vanish, but get away in turns first
function sqOver(p, A, enough) {
  if (!sqIs(p) || p.raid || p.lp) return enough;
  const w = p.fight;
  if (!A.length) return true;
  if (w.pull && w.came && !w.back) Object.assign(w, { pull: 0, back: true }); // help has come: they turn round once
  if (w.pull) return F.s - w.pull > SQ.pull.secs || Math.min(...A.map(f => dist(f, lead() || F.t))) > SQ.pull.far * SK();
  const shot = A.reduce((s, f) => s + sqRounds(f), 0) / A.reduce((s, f) => s + sqFull(f), 0),
    ran = A.filter(f => f.nerve === 'run').length;
  if (!enough && shot > SQ.dry && ran < A.length) return false;
  w.pull = F.s;
  w.dry = shot <= SQ.dry;
  w.team = null;
  sqShout(p, A[0], 'back');
  return false;
}

// ---- What they fired is gone until they are back at their vehicles (Brad, Dec 29, 2026) ----
// p.share: what is left of a patrol's ammunition, from 0 to 1. On the patrol, so it is saved
function sqKeep(p) {
  if (!sqIs(p) || p.lp) return; // a post has its own stock
  const A = sqMen(p).filter(f => f.spare != null);
  if (A.length) p.share = Math.min(1, A.reduce((s, f) => s + sqRounds(f) / sqFull(f), 0) / A.length);
}
// Their trucks: the convoy while it has them, or the ones at the truck stop
const sqAtTrucks = p => {
  const c = theConvoy();
  return (
    (p.convoy && !p.afoot) || dist(p, PLACE.TRUCKSTOP) < SQ.refill.stop || (c && c !== p && c.n > 0 && !c.afoot && !c.out && dist(p, c) < SQ.refill.convoy)
  );
};
function sqRefill() {
  if (!SQ.on) return;
  for (const p of G.patrols)
    if (p.share != null && !p.fight && (p.out || sqAtTrucks(p))) {
      delete p.share;
      for (const f of F.foes) if (f.p === p.id) f.spare = null;
    }
}
// A patrol that has little left goes back for more by itself, when it next sets out
const sqHome = p => (sqIs(p) && !p.convoy && p.share < SQ.refill.go ? { x: PLACE.TRUCKSTOP.x, y: PLACE.TRUCKSTOP.y } : null);
