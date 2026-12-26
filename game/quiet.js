// Killing without a sound: from behind with a knife, with a suppressor, and with a bow. Who hears it, who sees it, and what happens when someone is missed.
// Also the second weapon people can carry, so that nobody has to give up a rifle for a bow.
// Rules only, no screen. Numbers are in QUIET in data.js. fight.js calls in here from shoot(), killFoe() and foesStep(), hands.js for the knife.
// On a person: can (a suppressor is on their weapon) and second { weapon, ammo, can, pack }.
const canFor = w => QUIET.fits[w] || null, // the suppressor that goes on this weapon, as it is called in GEAR
  // how a weapon sounds in these hands: one of the entries of QUIET, or null when everyone hears it
  hushOf = p => (p.weapon === 'bow' ? QUIET.bow : p.can && canFor(p.weapon) ? QUIET[canFor(p.weapon)] : null),
  noiseOf = p => (hushOf(p) ? hushOf(p).far : WEAPONS[p.weapon].noise),
  gunName = p => WEAPONS[p.weapon].name + (p.can ? ', suppressed' : '');

// Fills in what older games lack: a bow in the stores, another at the farm, and a suppressor in the wrecked convoy
function fitQuiet(g) {
  if (!g.blades) {
    g.blades = 1;
    for (const k in QUIET.blades) g.camp.gear[k] = (g.camp.gear[k] || 0) + QUIET.blades[k];
  }
  if (g.quiet) return;
  g.quiet = 1;
  for (const k in QUIET.start) g.camp.gear[k] = (g.camp.gear[k] || 0) + QUIET.start[k];
  for (const [id, has] of Object.entries(QUIET.stock)) if (g.stock[id]) for (const k in has) g.stock[id][k] = (g.stock[id][k] || 0) + has[k];
}

// ---- Suppressors, second weapons and arrows ----
// Gear comes out of the stores at camp, and out of the group's packs anywhere else
const gearOf = t => (atCamp(t) && !t.away ? G.camp.gear : t.bag),
  // where the ammunition for a weapon is kept: [the pile, its name in it]
  ammoPile = (w, t) => (w === 'bow' ? [t ? t.bag : G.camp.gear, 'arrows'] : [t ? t.carry : G.camp, 'ammo']),
  inFight = t => typeof F !== 'undefined' && F.t === t && F.hot();
function fitCan(t, p, on) {
  const k = canFor(p.weapon),
    s = gearOf(t);
  if (!k || !!on === !!p.can) return null;
  if (inFight(t)) return 'Not in the middle of a fight.';
  if (on && !(s[k] > 0)) return 'There is no suppressor for that.';
  s[k] = (s[k] || 0) + (on ? -1 : 1);
  p.can = on ? 1 : 0;
  return null;
}
// Before a weapon is handed back, what is screwed onto it comes off, unless it fits the new one too
function canOff(s, p, w) {
  if (p.can && canFor(p.weapon) !== canFor(w)) {
    const k = canFor(p.weapon);
    s[k] = (s[k] || 0) + 1;
    p.can = 0;
  }
}
function swapHands(p) {
  const s = p.second;
  if (!s) return false;
  p.second = { weapon: p.weapon, ammo: p.ammo, can: p.can || 0, sight: p.sight, pack: p.pack.ammo };
  p.weapon = s.weapon;
  p.ammo = s.ammo;
  p.can = s.can || 0;
  p.sight = s.sight || null;
  p.pack.ammo = s.pack;
  return true;
}
// w: a bow or a pistol, or nothing to put it back
function giveSecond(t, p, w) {
  const s = gearOf(t),
    was = p.second;
  if ((was ? was.weapon : '') === (w || '')) return null;
  if (inFight(t)) return 'Not in the middle of a fight.';
  if (w && (!QUIET.second.includes(w) || !(s[w] > 0))) return 'There is none to take.';
  if (p.weapon === 'none') return 'Give them a weapon first.';
  if (was) {
    sightOff(was);
    const [pile, k] = ammoPile(was.weapon, s === t.bag ? t : null);
    s[was.weapon] = (s[was.weapon] || 0) + 1;
    pile[k] = (pile[k] || 0) + Math.floor(was.ammo / WEAPONS[was.weapon].per);
    if (was.can) s[canFor(was.weapon)] = (s[canFor(was.weapon)] || 0) + 1;
  }
  p.second = null;
  if (!w) return null;
  s[w]--;
  p.second = { weapon: w, ammo: 0, can: 0, pack: usualAmmo(w) };
  if (s === t.bag) {
    // away from camp there is only what the group has with it
    const [pile, k] = ammoPile(w, t),
      n = Math.min(usualAmmo(w), pile[k] || 0);
    pile[k] = (pile[k] || 0) - n;
    p.second.ammo = n * WEAPONS[w].per;
  } else topUp(p);
  return null;
}
// On foot: puts one weapon away and takes the other
function changeWeapon(m) {
  const p = P(m.id);
  if (!up(m) || !swapHands(p)) return false;
  m.mag = 0;
  m.rel = QUIET.swap;
  m.tgt = null;
  return true;
}
// Back on the map they have the stronger weapon in their hands, or a patrol would catch them with a bow
function handsBack(t) {
  for (const p of alive(t)) if (p.second && WEAPONS[p.second.weapon].fire > WEAPONS[p.weapon].fire) swapHands(p);
}
// Arrows that did not break can be picked up again, by anyone with a bow
function arrowsStep() {
  if (!F.arrows.length) return;
  for (const m of standing()) {
    const p = P(m.id),
      has = p.weapon === 'bow' ? p : p.second && p.second.weapon === 'bow' ? p.second : null;
    if (!has) continue;
    F.arrows = F.arrows.filter(a => dist(a, m) > QUIET.arrow.reach || !++has.ammo);
    if (has === p && !m.mag && !m.rel) reload(m);
  }
}

// ---- Who notices ----
// Another soldier who hears this one fall, or has them in view. fall: how close is close enough to hear it
function witness(f, fall) {
  const far = (isNight() ? QUIET.looks.night : QUIET.looks.day) * clearAir(f) * lerp(1, 0.5, woodAt(f.x, f.y));
  return F.foes.find(o => {
    if (o === f || o.dead) return false;
    const d = dist(o, f);
    if (d < fall * (o.v > 3 ? QUIET.steps : 1)) return true;
    return d < far && Math.abs(wrap(headTo(o, f) - o.h)) < QUIET.looks.wide && clearLine(o, f);
  });
}
// They stop, and two of them come to look at this spot
function notice(p, at) {
  if (p.fight || isWary(p)) return;
  delete F.wary[p.id];
  p.note = Math.max(p.note || 0, 0.5);
  p.lure = { x: at.x, y: at.y, t: F.s + 0.5 };
}
// A shot from a quiet weapon, once it has landed. s: the last of F.shots
function whisper(who, h, s) {
  heat(F.t, h.heat);
  bheat(F.t, h.heat);
  for (const p of squads().slice()) {
    if (p.fight) continue;
    const A = F.foes.filter(f => f.p === p.id && !f.dead),
      d = Math.min(dist(p, who), ...A.map(f => dist(f, who)));
    if (d < h.sure * quieter()) alarm(p, 'noise');
    else if (d < h.hint * quieter()) notice(p, who);
    else if (s && !s.hit && A.some(f => Math.hypot(f.x - s.x1, f.y - s.y1) < QUIET.land)) notice(p, { x: s.x1, y: s.y1 });
    if (!F.t) return;
  }
  // whoever is close has been judged already
  if (G.patrols.some(p => !p.fight && dist(p, who) > FIELD.meet && dist(p, who) < h.far * quieter())) dispatch(F.t, 300, 'search', 6);
}
// Whose body a missing soldier's is. Not kept on the patrol itself, which is saved: a body holds its whole figure, and that cannot be saved
const gapBody = new WeakMap();
// A soldier has died and there was no fight. b: the body
function hushed(p, f, fall, b) {
  const t = F.t,
    who = witness(f, fall);
  b.quiet = true;
  p.n--;
  keepRoles(p);
  if (p.lp) p.lp.guards = p.n;
  observe(t, {
    kind: 'fact',
    tone: 'good',
    x: f.x,
    y: f.y,
    say: f.taken ? 'ONE TAKEN AT' : 'ONE DOWN AT',
    text: f.taken ? `We took a soldier prisoner near ${locName(f)} with our bare hands.` : `We killed a soldier near ${locName(f)} without a shot being heard.`,
  });
  if (p.law && !p.lp.mourned) {
    p.lp.mourned = true;
    lawHurt(p.lp, 1, t);
  }
  if (p.n > 0 && !p.gap) {
    p.gap = { x: f.x, y: f.y, at: F.s + lerp(...QUIET.missed, Math.random()) };
    gapBody.set(p.gap, b);
  }
  if (who) {
    const q = squadOf(who);
    tell('Another soldier noticed. They know you are here.');
    if (q) alarm(q, 'seen');
  } else if (f.taken)
    tell(p.n > 0 ? 'Down and disarmed, and nobody noticed. Search them. The others will miss that one before long.' : 'Down and disarmed. Search them.');
  else tell(p.n > 0 ? 'Down, and nobody noticed. They will miss that one before long.' : 'Down, and nobody is left to miss them.');
  if (p.n > 0) return;
  lastGone(p, t);
}
// The last of a squad has died and there was no fight
function lastGone(p, t) {
  if (p.raid) raidQuit(p);
  if (p.lp) {
    if (p.band) bandEnds(p);
    else if (!p.law && !p.lp.who) {
      p.lp.back = G.t + 1440;
      truth(`The guards of ${p.id} were killed one by one. New ones came a day later.`);
    }
    calm(p, 0);
  } else patrolGone(p, t);
}
// Every squad that has not noticed anything: a missing face, and bodies lying about
function hushStep(p, L) {
  if (p.gap && F.s > p.gap.at) {
    const hid = hidden(gapBody.get(p.gap)); // with nothing to find, they are less sure of what happened
    notice(p, p.gap);
    p.gap = null;
    if (!p.band) alertUp(ENEMY.up.kill * (hid ? 0.5 : 1));
    tell(`They have noticed that someone is missing, and are going to look.${hid ? ' There is no body where they fell.' : ''}`);
  }
  if (F.s < (p.seekT || 0)) return;
  p.seekT = F.s + 0.4;
  for (const b of F.bodies) {
    if (!b.quiet || b.found) continue;
    const far =
        (isNight() ? QUIET.body.night : QUIET.body.day) * clearAir(b) * lerp(1, QUIET.body.brush, brushAt(b.x, b.y)) * (hidden(b) ? AMBUSH.drag.hid : 1),
      f = L.find(o => !o.dead && dist(o, b) < far && Math.abs(wrap(headTo(o, b) - o.h)) < QUIET.looks.wide && clearLine(o, b));
    if (!f) continue;
    b.found = true;
    p.gap = null;
    p.keen = F.s + QUIET.keen; // from here on they see more
    notice(p, b);
    if (p.band) return tell('They have found the body. They know someone is close.');
    alertUp(ENEMY.up.kill);
    heat(b, 30);
    bheat(b, 20);
    if (!p.law && !p.band) dispatch(b, 200, 'search', 2);
    tell('They have found the body. They know someone is close.');
  }
}
// When you leave, whoever is still missing is missed
function hushLeave(t) {
  for (const p of G.patrols.concat(F.guards)) {
    if (p.gap && !p.fight && p.n > 0) {
      const hid = hidden(gapBody.get(p.gap));
      if (!p.band) alertUp(ENEMY.up.kill * (hid ? 0.5 : 1));
      if (!hid) dispatch(p.gap, 300, 'search', rr(...QUIET.later));
    }
    for (const k of ['gap', 'lure', 'keen', 'seekT']) delete p[k];
  }
  handsBack(t);
}

// ---- From behind, with a knife ----
const unaware = (f, L) => !f.dead && !squadOf(f)?.fight && Math.abs(wrap(headTo(f, L) - f.h)) > QUIET.knife.behind;
function knifeNear(L) {
  return F.foes.filter(f => dist(f, L) < QUIET.knife.reach && squadOf(f) && unaware(f, L) && clearLine(L, f)).sort((a, b) => dist(a, L) - dist(b, L));
}
const knifeSecs = id => (knows(P(id), 'soldier', 'scout') ? QUIET.knife.skilled : QUIET.knife.secs),
  // what the player is told first: whether anyone they can see would notice
  knifeWords = f => {
    const w = witness(f, QUIET.knife.fall);
    return `Kill the ${ROLES[f.role].name} quietly${w && w.seen ? '. Another soldier will notice' : ''}`;
  };
function knifeStep(L, D, dt) {
  const f = D.foe;
  if (f.dead) return void (F.deed = null);
  // held from behind: neither walks, looks nor calls
  f.heldT = F.s + 0.15;
  const x = f.x - Math.sin(f.h) * QUIET.knife.gap,
    y = f.y - Math.cos(f.h) * QUIET.knife.gap,
    k = 1 - Math.exp(-dt * 12);
  if (!inWall(x, y, 1.3)) {
    L.x += (x - L.x) * k;
    L.y += (y - L.y) * k;
  }
  L.h += wrap(f.h - L.h) * k;
  L.v = 0;
  L.low = false;
  Object.assign(D, { x: f.x, y: f.y });
  D.at += dt / D.need;
  f.grab = f.grab || {}; // for the picture: moves.js
  f.grab.at = Math.min(1, D.at);
  L.grab = { by: L.id };
  if (D.at < 1) return;
  F.deed = null;
  L.laid = { t: F.s, f };
  f.hp = 0;
  f.fatal = true;
  f.hitBy = { zone: 'knife', a: f.h, t: F.s };
  killFoe(f, false, QUIET.knife);
}

// ---- From the front, with bare hands ----
// A soldier who has seen you can still be taken down, if you get within arm's reach: a leg trip or a throw over the hip, and they end up on the
// ground, disarmed, a prisoner. It is a gamble. It can fail, it takes both hands, the struggle is heard, and their friends do not stand and watch.
const tackleNear = L =>
  F.range || L.carry || L.over
    ? []
    : F.foes
        .filter(f => !f.dead && !f.tk && dist(f, L) < QUIET.tackle.reach && squadOf(f) && !unaware(f, L) && !FOE_GUNS[f.gun].tripod && clearLine(L, f))
        .sort((a, b) => dist(a, L) - dist(b, L));
// How likely it is to work, as they would judge it themselves
function tackleOdds(L, f) {
  const T = QUIET.tackle,
    p = P(L.id),
    busy = f.rel > 0 || f.shock > F.s || f.sup > F.s || Math.abs(wrap(headTo(f, L) - f.h)) > T.flank;
  return clamp(
    T.odds + (knows(p, 'soldier', 'scout') ? T.skilled : 0) + (busy ? T.busy : 0) - (p.wound || L.hp < 60 ? T.hurt : 0) - (L.arm ? T.hurt : 0),
    T.least,
    T.most,
  );
}
const tackleWords = (L, f) => {
  const o = tackleOdds(L, f);
  return `Take the ${ROLES[f.role].name} down by hand: ${o < 0.45 ? 'a poor chance' : o < 0.7 ? 'an even chance' : 'a good chance'}`;
};
function tackleStart(L, f) {
  const T = QUIET.tackle;
  F.deed = {
    do: 'tackle',
    label: 'Taking them down',
    foe: f,
    x: f.x,
    y: f.y,
    need: T.secs,
    at: 0,
    who: L.id,
    win: Math.random() < tackleOdds(L, f),
    kind: Math.random() < 0.5 ? 'trip' : 'throw',
  };
  f.tk = { at: 0, kind: F.deed.kind, win: F.deed.win, h: headTo(f, L) };
  L.tk = { by: L.id, f };
  // everyone close hears it
  for (const o of F.foes) {
    const q = squadOf(o);
    if (o !== f && !o.dead && q && !q.fight && dist(o, f) < T.noise) alarm(q, 'noise');
  }
}
function tackleStep(L, D, dt) {
  const f = D.foe,
    T = QUIET.tackle;
  if (f.dead || L.down || L.hp <= 0) {
    if (f.tk) f.tk = null;
    L.tk = null;
    return void (F.deed = null);
  }
  // locked together: neither walks, shoots nor calls
  f.heldT = F.s + 0.15;
  f.cd = Math.max(f.cd, 0.3);
  L.cd = Math.max(L.cd, 0.3);
  const a = f.tk.h,
    x = f.x + Math.sin(a) * T.gap,
    y = f.y + Math.cos(a) * T.gap,
    k = 1 - Math.exp(-dt * 12);
  if (!inWall(x, y, 1.3)) {
    L.x += (x - L.x) * k;
    L.y += (y - L.y) * k;
  }
  L.h += wrap(a + Math.PI - L.h) * k;
  f.h += wrap(a - f.h) * k;
  L.ah = L.h;
  L.v = 0;
  L.low = false;
  Object.assign(D, { x: f.x, y: f.y });
  D.at += dt / D.need;
  f.tk.at = Math.min(1, D.at);
  if (!D.win && D.at >= T.breaks) {
    // they tear loose and hit back
    F.deed = null;
    f.tk = null;
    L.tk = null;
    L.lost = { t: F.s, a: wrap(a) }; // for the picture: moves.js
    const bx = L.x + Math.sin(a) * T.shove,
      by = L.y + Math.cos(a) * T.shove;
    if (!inWall(bx, by, 1.3)) Object.assign(L, { x: bx, y: by });
    L.cd = Math.max(L.cd, T.stun);
    L.sup = Math.max(L.sup || 0, F.s + T.stun * 2);
    L.hp -= T.blow;
    L.hurtT = F.s;
    f.cd = Math.max(f.cd, T.stun * 0.5);
    const q = squadOf(f);
    if (q) alarm(q, 'seen');
    tell(`The ${ROLES[f.role].name} tore loose and struck ${P(L.id).name}.`);
    hitMan(L);
    return;
  }
  if (D.at < 1) return;
  F.deed = null;
  L.tk = null;
  L.laid = null;
  L.took = { t: F.s, f }; // for the picture
  f.taken = true;
  f.hitBy = { zone: 'throw', a: D.kind === 'trip' ? wrap(a + Math.PI) : a, t: F.s, kind: D.kind };
  const q = squadOf(f),
    n = F.bodies.length;
  killFoe(f, false, T);
  // not dead: lying there disarmed, to be searched
  const b = F.bodies.length > n ? F.bodies.pop() : null;
  if (!b) return;
  F.caught.push({ x: f.x, y: f.y, h: f.h, v: 0, low: true, down: 1, pinned: true, role: f.role, army: (q && q.army) || 'coalition', kit: b.kit, was: f });
  F.taken = (F.taken || 0) + 1;
}

// ---- From the front, with a hatchet or an axe ----
// What bare hands do with a soldier who has seen you, a blade does for good: no prisoner, a body. The hatchet is quick, the axe reaches further and
// lands more surely, and is slow. Either can be caught, and then it goes as badly as a failed takedown.
const bladeOf = t => (t && t.bag ? (t.bag.hatchet > 0 ? 'hatchet' : t.bag.fellaxe > 0 ? 'fellaxe' : null) : null),
  hackNear = L => {
    const k = bladeOf(F.t);
    return !k || F.range || L.carry || L.over
      ? []
      : F.foes
          .filter(f => !f.dead && !f.tk && dist(f, L) < QUIET[k].reach && squadOf(f) && !unaware(f, L) && !FOE_GUNS[f.gun].tripod && clearLine(L, f))
          .sort((a, b) => dist(a, L) - dist(b, L));
  },
  // the same reckoning as for bare hands, from what the blade gives
  hackOdds = (L, f, k = bladeOf(F.t)) => clamp(tackleOdds(L, f) - QUIET.tackle.odds + QUIET[k].odds, QUIET.tackle.least, 0.95),
  hackWords = (L, f) => {
    const k = bladeOf(F.t),
      o = hackOdds(L, f, k);
    return `Strike the ${ROLES[f.role].name} with the ${GEAR[k].name}: ${o < 0.45 ? 'a poor chance' : o < 0.7 ? 'an even chance' : 'a good chance'}`;
  };
function hackStart(L, f) {
  const k = bladeOf(F.t);
  if (!k) return;
  const B = QUIET[k];
  F.deed = {
    do: 'hack',
    label: 'Striking',
    foe: f,
    x: f.x,
    y: f.y,
    need: B.secs,
    at: 0,
    who: L.id,
    win: Math.random() < hackOdds(L, f, k),
    blade: k,
    h: headTo(f, L),
  };
  for (const o of F.foes) {
    const q = squadOf(o);
    if (o !== f && !o.dead && q && !q.fight && dist(o, f) < B.noise) alarm(q, 'noise');
  }
}
function hackStep(L, D, dt) {
  const f = D.foe,
    B = QUIET[D.blade],
    T = QUIET.tackle;
  if (L.down || L.hp <= 0 || (f.dead && !D.hit)) return void (F.deed = null);
  L.cd = Math.max(L.cd, 0.3);
  L.v = 0;
  L.low = false;
  D.at += dt / D.need;
  if (!D.hit) {
    // until it lands they are face to face, and the soldier has no time to bring the weapon round
    const a = D.h,
      x = f.x + Math.sin(a) * B.gap,
      y = f.y + Math.cos(a) * B.gap,
      k = 1 - Math.exp(-dt * 12);
    f.heldT = F.s + 0.15;
    f.cd = Math.max(f.cd, 0.3);
    if (!inWall(x, y, 1.3)) {
      L.x += (x - L.x) * k;
      L.y += (y - L.y) * k;
    }
    L.h += wrap(a + Math.PI - L.h) * k;
    L.ah = L.h;
    if (D.at >= B.lands) {
      if (!D.win) {
        // caught on the rifle, and answered
        F.deed = null;
        L.lost = { t: F.s, a: wrap(a) };
        const bx = L.x + Math.sin(a) * T.shove,
          by = L.y + Math.cos(a) * T.shove;
        if (!inWall(bx, by, 1.3)) Object.assign(L, { x: bx, y: by });
        L.cd = Math.max(L.cd, T.stun);
        L.sup = Math.max(L.sup || 0, F.s + T.stun * 2);
        L.hp -= T.blow;
        L.hurtT = F.s;
        f.cd = Math.max(f.cd, T.stun * 0.5);
        const q = squadOf(f);
        if (q) alarm(q, 'seen');
        tell(`The ${ROLES[f.role].name} caught the ${GEAR[D.blade].name} on the rifle and struck ${P(L.id).name}.`);
        hitMan(L);
        return;
      }
      D.hit = true;
      f.hitBy = { zone: 'chop', a: wrap(a + Math.PI), t: F.s };
      f.chopped = D.blade;
      killFoe(f, false, B);
    }
  }
  if (D.at >= 1) F.deed = null;
}
