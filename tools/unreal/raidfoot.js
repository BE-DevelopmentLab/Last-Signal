// A planned raid while you are there on foot: the parts of the others stand in their places, go in on the word and fight beside you. Loaded after raidplan.js, where fight.js is loaded too.
// They are borrowed for as long as a step on foot takes (F.lent). Outside of it they are no part of your group, so the map, the kit and a saved game never see them there.
// Nothing here moves the one you play, and nobody of a group can be played.
const RFOOT = {
  from: 0.95, // of FIELD.meet: this close to the place, the raid is fought by hand and not worked out
  near: 1.1, // of FIELD.meet: from how far away they become people
  most: 9, // people on foot in all, yours too
  bound: 3, // seconds of running between two stops
  stop: 4, // seconds they stay and shoot
  close: 1.6, // seconds of running from the middle of the post: closer than this they do not go
  leave: 25, // seconds of fighting for each round after which a leader has had enough
  goal: 6, // seconds someone has to be at the place when the guards are down
  off: 25, // seconds of running from you when those who leave are out of the picture
  lost: 0.5, // chance that someone who lies there when you leave does not come back
};
const lentOf = id => (F.lent || []).find(q => q.id === id),
  lentHere = () => !!(F.t && !F.range && G.plan && G.plan.foot),
  footTeam = t => F.t === t && !F.range;
// The guards who are left there, as they are in the fight
function footLeft(T) {
  const p = F.guards.find(q => q.lp === T);
  return p && F.foes.some(f => f.p === p.id) ? F.foes.filter(f => f.p === p.id && !f.dead && f.hp > 0).length : T ? T.guards : 0;
}
const footFight = T => !!T && F.guards.some(p => p.lp === T && p.fight);
// Whoever is in place near you becomes people
function lendParts() {
  const pl = G.plan,
    L = lead();
  F.lent = F.lent || [];
  if (!L || !pl || !(pl.foot || pl.road)) return;
  const order_ = ['assault', 'flank', 'over', 'block'];
  for (const a of pl.parts
    .filter(q => !isTeam(q.who) && ['place', 'fight'].includes(q.st) && dist(q, L) < FIELD.meet * RFOOT.near)
    .sort((x, y) => order_.indexOf(x.job) - order_.indexOf(y.job))) {
    if (pl.road ? a.job !== 'block' : a.job === 'block' && dist(a, pl.target) > FIELD.meet * 0.6) continue; // out of this fight
    partPeople(a).forEach((p, i) => {
      if (lentOf(p.id) || F.t.people.length + F.lent.length >= RFOOT.most) return;
      const h = headTo(a, pl.target),
        s = slot(i, h);
      F.lent.push({ id: p.id, a: a.id, g: a.who, i });
      F.men.push({
        id: p.id,
        x: a.x + s.x,
        y: a.y + s.y,
        h,
        ah: h,
        v: 0,
        hp: p.wound ? (p.eased ? HEAL.eased : 60) : 100,
        ar: p.armor || 0,
        lv: p.lv || LOOT.vestLv,
        bleed: 0,
        mag: Math.min(p.ammo, GUNS[p.weapon].mag),
        cd: 0,
        rel: 0,
        down: 0,
        patch: 0,
        kick: 0,
        low: true,
        lent: true,
      });
    });
  }
}
// They are their own people again
function lentBack(ids) {
  for (const id of ids) {
    const q = lentOf(id),
      m = F.men.find(o => o.id === id),
      g = q && grpOf(q.g),
      p = P(id),
      a = G.plan && G.plan.parts.find(o => o.id === (q || {}).a);
    if (m && a && !m.down) Object.assign(a, { x: m.x, y: m.y });
    if (m && m.down && !m.dead && g && p.st === 'ok') R() < RFOOT.lost ? loseMember(g, p, 'gone') : (p.wound = 2880);
  }
  F.lent = (F.lent || []).filter(q => !ids.includes(q.id));
  F.men = F.men.filter(m => !ids.includes(m.id));
}
// What each of them does: wait in place, go in by bounds with the others shooting, hold, or walk away
function lentStep(m, q, was, dt) {
  const pl = G.plan,
    a = pl && pl.parts.find(o => o.id === q.a),
    L = lead(),
    run = FIELD.ours * 1.5;
  if (m.down || m.aid || m.carry || m.held || (F.deed && F.deed.pat === m)) return;
  Object.assign(m, { x: was.x, y: was.y, h: was.h, post: null });
  if (!a || !['place', 'fight'].includes(a.st)) {
    // away, to where everyone meets
    const to = (pl && pl.after) || groupHome(grpOf(q.g));
    m.low = false;
    if (goTo(m, to, FIELD.ours * 1.3, dt, 3) || !L || dist(m, L) > run * RFOOT.off) q.gone = true;
    return;
  }
  const T = pl.target,
    seen = F.foes.filter(f => !f.dead && f.seen),
    foe = seen.sort((x, y) => dist(x, m) - dist(y, m))[0];
  m.foe = foe;
  const look = h => {
    m.ah = h;
    if (m.v < 1) m.h += wrap(h - m.h) * (1 - Math.exp(-dt * 9));
  };
  if (a.st === 'place' || a.job === 'over' || a.job === 'block') {
    // in their place, low, and with the weapon to where they were told
    m.v = 0;
    m.low = true;
    return look(foe && a.st === 'fight' ? headTo(m, foe) : a.fire ? a.fire.a : headTo(m, T));
  }
  m.low = false;
  const turn = (Math.floor(F.s / RFOOT.stop) + q.i) % 2;
  if (turn !== m.turn) {
    m.turn = turn;
    const d = dist(m, T),
      go = Math.min(run * RFOOT.bound, d - FIELD.ours * RFOOT.close * (1 + (q.i % 3) * 0.4));
    m.leg = null;
    if (turn && go > 1) {
      const s = headTo(m, T) + (q.i % 2 ? 0.12 : -0.12),
        to = { x: m.x + Math.sin(s) * go, y: m.y + Math.cos(s) * go };
      m.leg = coverNear(to, foe || T, 18) || to;
    }
  }
  if (m.leg && !goTo(m, m.leg, run, dt, 1)) {
    m.ah = foe ? headTo(m, foe) : m.h;
    return;
  }
  m.leg = null;
  m.v = 0;
  m.low = true;
  look(foe ? headTo(m, foe) : headTo(m, T));
}
// The raid by hand: who has had enough, and whether it is done
function footRaid(dt) {
  const pl = G.plan,
    T = planTarget(pl.target),
    f = pl.f,
    hot = footFight(T);
  // shooting there is a word that everyone understands
  if (hot && pl.st === 'set') for (const a of pl.parts) if (a.st === 'place') a.word = a.word || { w: 'go', t: G.t };
  if (pl.st !== 'run' || pl.ended || !f) return;
  if (hot) f.hot = (f.hot || 0) + dt;
  for (const a of planIn()) {
    const D = pl.true[a.id] || {};
    if (isTeam(a.who) || !D.leave || a.job === 'block' || (f.hot || 0) < D.leave * RFOOT.leave) continue;
    f.lines.push({ t: G.t, text: `The ${partName(a)} left before it was over.`, who: a.who, job: a.job });
    a.left = true;
    planBack(a, 'enough');
    tell(`The ${partName(a)} is pulling out.`);
  }
  const left = footLeft(T);
  f.n = left;
  const at = !hot && left <= f.n0 * PLAN.goal[pl.goal] && standing().some(m => dist(m, pl.target) < FIELD.ours * RFOOT.close * 2.4);
  f.at = at ? (f.at || 0) + dt : 0;
  const fail = !planIn().some(a => PLAN.power[a.job] && a.job !== 'over') && !hot;
  if (f.at < RFOOT.goal && !fail) return;
  // the fight itself has already raised the alarm and counted the dead, so that planDone must not do it again
  const down = Math.max(0, f.n0 - left);
  f.down = 0;
  grp(() => planDone(!fail));
  if (pl.st === 'set') pl.downs = (pl.downs || 0) + down;
  else f.down = down;
  tell(fail ? 'The others are gone. It did not work.' : pl.st === 'set' ? 'Done. On to the next one.' : 'It is done. Everyone out, to the rally point.');
}

// ---------- Where it takes hold ----------
{
  const wrapFn = (f, by) =>
    function (...A) {
      return by(f, ...A);
    };
  fStep = wrapFn(fStep, (old, dt) => {
    const t = F.t,
      pl = G.plan;
    if (!t || F.range || STAGE) return old(dt);
    const L = lead();
    if (pl) pl.foot = !!L && planOn('set', 'run') && dist(L, pl.target) < FIELD.meet * RFOOT.from;
    if (pl)
      pl.road =
        !!L && !pl.foot && planOn('set', 'run') && pl.parts.some(a => a.job === 'block' && ['place', 'fight'].includes(a.st) && dist(a, L) < FIELD.meet * 0.7);
    lendParts();
    const ids = F.lent.map(q => q.id),
      was = {};
    if (!ids.length) {
      old(dt);
      return void (F.t && pl && pl.foot && G.plan === pl && footRaid(dt));
    }
    const go = ids.filter(i => {
      const q = lentOf(i),
        a = pl && pl.parts.find(o => o.id === q.a);
      return a && a.st === 'fight';
    });
    for (const m of F.men)
      if (m.lent) {
        was[m.id] = { x: m.x, y: m.y, h: m.h };
        if (!go.includes(m.id) && !F.foes.some(f => !f.dead && squadOf(f)?.fight && dist(f, m) < FIELD.meet * 0.4)) m.cd = Math.max(m.cd, 0.3); // they hold their fire until it begins
      }
    t.people = t.people.concat(ids);
    try {
      old(dt);
      if (F.t === t) {
        for (const m of F.men) {
          const q = m.lent && lentOf(m.id);
          if (q && was[m.id]) lentStep(m, q, was[m.id], dt);
        }
        lentShoot(go);
      }
    } finally {
      t.people = t.people.filter(i => !lentOf(i));
    }
    if (F.t !== t) return;
    F.lent = F.lent.filter(q => F.men.some(m => m.id === q.id));
    lentBack(F.lent.filter(q => q.gone).map(q => q.id));
    if (G.plan === pl && pl && pl.foot) footRaid(dt);
  });
  fEnter = wrapFn(fEnter, (old, t) => {
    F.lent = [];
    old(t);
  });
  fLeave = wrapFn(fLeave, old => {
    const t = F.t,
      pl = G.plan;
    lentBack((F.lent || []).map(q => q.id));
    old();
    if (!pl) return;
    pl.foot = pl.road = false;
    if (pl.f && pl.st === 'run' && !pl.ended) {
      const T = planTarget(pl.target);
      Object.assign(pl.f, { n: T ? T.guards : 0 });
      pl.next = G.t + PLAN.round;
    }
    // your own part goes on with the plan from where you stand
    const a = t && pl.parts.find(o => o.who === t.id);
    if (!a || !G.teams.includes(t) || t.tasks.length) return;
    if (a.st === 'move' || a.st === 'home') Object.assign(a, { st: 'home', home: G.t });
    else if (a.st === 'place' || a.st === 'fight') t.tasks = [{ kind: 'planpos', x: t.x, y: t.y, how: 'hidden' }];
    else if (a.st === 'back') teamBack(a, t);
  });
  // whoever falls is theirs and not yours
  drop = wrapFn(drop, (old, t, p, st, stop) => {
    const q = F.t === t && lentOf(p.id);
    if (!q) return old(t, p, st, stop);
    t.people = t.people.filter(i => i !== p.id);
    const g = grpOf(q.g);
    if (g) loseMember(g, p, st === 'captured' ? 'taken' : 'gone');
    F.lent = F.lent.filter(o => o !== q);
  });
  endGroup = wrapFn(endGroup, (old, t) => {
    if (F.t === t && F.lent) t.people = t.people.filter(i => !lentOf(i));
    return old(t);
  });
  burden = wrapFn(burden, (old, t) => {
    if (F.t !== t || !(F.lent || []).length) return old(t);
    const all = t.people;
    t.people = all.filter(i => !lentOf(i));
    const v = old(t);
    t.people = all;
    return v;
  });
  // the blocking force has the road
  moreSoldiers = wrapFn(moreSoldiers, (old, p) => {
    const pl = G.plan,
      b = lentHere() && p.lp && dist(p, pl.target) < 200 && pl.parts.find(a => a.job === 'block' && ['place', 'fight'].includes(a.st));
    if (!b) return old(p);
    // you are at the post, and this is down the road from you
    p.fight.help = 0;
    const L_ = [],
      n = Math.round(lerp(...FIELD.helpSize, 0.5)),
      left = grp(() => blockRoad(b, { n }, q => L_.push(q)));
    for (const q of L_) if (pl.f) pl.f.lines.push({ t: G.t, text: q, who: b.who, job: b.job });
    tell(`Shooting down the road. ${partHears(b) ? L_[L_.length - 1] : ''}`.trim());
    if (left > 0) old(p);
  });
  planFight = wrapFn(planFight, old => {
    if (!lentHere()) return old();
    const pl = G.plan,
      n = footLeft(planTarget(pl.target));
    pl.st = 'run';
    pl.f = { t: G.t, n, n0: n, down: 0, lines: [], round: 0, help: null };
    pl.next = G.t + PLAN.round;
  });
  planRound = wrapFn(planRound, old => {
    if (!lentHere()) return old();
    G.plan.next = G.t + PLAN.round;
    for (const a of planIn()) if (!isTeam(a.who) && a.word && a.word.w === 'back') planBack(a, 'word');
  });
  teamBack = wrapFn(teamBack, (old, a, t) => (footTeam(t) ? void (a.st = 'back') : old(a, t))); // you walk there yourself
  teamPart = wrapFn(teamPart, (old, a) => {
    const t = teamOf(a.who),
      pl = G.plan;
    if (!t || !footTeam(t)) {
      if (t && a.st === 'back' && !t.tasks.some(k => k.kind === 'planafter')) return void (a.st = 'after');
      return old(a);
    }
    Object.assign(a, { x: t.x, y: t.y });
    if (a.word && a.word.w !== 'go' && a.st !== 'back') return void (a.st = 'back');
    const run = FIELD.ours * 1.5;
    if (['home', 'move', 'rally'].includes(a.st) && (dist(t, a.pos) < run * 4 || (pl.st === 'run' && pl.foot))) {
      a.st = 'place';
      partReady(a);
      tell('This is your place. The others wait for the word.');
    }
    if (a.st === 'place' && (partGoes(a) || pl.st === 'run' || footFight(planTarget(pl.target)))) Object.assign(a, { st: 'fight', went: G.t });
    if (a.st === 'back' && pl.after && dist(t, pl.after) < run * 6) a.st = 'after';
  });
}
// Yours shoot by the rule you gave them. The others shoot when their part has gone in
function lentShoot(go) {
  const seen = F.foes.filter(f => !f.dead && f.seen);
  if (!seen.length) return;
  for (const m of F.men) {
    if (!m.lent || !go.includes(m.id) || m.down || m.aid || m.carry || m.v > 4 || m.cd > 0 || m.rel > 0) continue;
    const f = pickFoe(m, seen);
    if (!f || !clearLine(m, f) || folkInLine(m, headTo(m, f), dist(m, f))) continue;
    // nobody shoots through their own people
    const h = headTo(m, f),
      d = dist(m, f);
    if (F.men.some(o => o !== m && up(o) && dist(o, m) < d && Math.abs(wrap(headTo(m, o) - h)) * dist(o, m) < FIELD.ours * 0.2)) continue;
    m.tgt = f;
    m.ah = m.h = h;
    const p = P(m.id),
      w = GUNS[p.weapon];
    if (shoot(m, h, null, { far: d, aim: 'chest', slow: autoOf(p) ? 2.6 : w.pace || 1.35, spread: FIELD.aim.hot * (p.trained ? 1 : FIELD.aim.green) }))
      m.cd *= 0.8 + Math.random() * 0.5;
  }
}
// What to show on foot while a planned raid is near: the words that can be given, and what the others do
function footWords() {
  const pl = G.plan;
  if (!pl || !planOn('set', 'run') || !F.t) return null;
  const n = (F.lent || []).length;
  return {
    line:
      pl.st === 'set'
        ? `Assault at ${clock(pl.at)}. ${pl.words.go} to start.`
        : pl.ended
          ? 'Everyone out, to the rally point.'
          : `${n ? n + ' of the others with you. ' : ''}${pl.words.back} to fall back.`,
    words: (pl.st === 'set' ? ['go', 'off'] : ['back']).map(w => ({ w, text: pl.words[w] })),
    marks: pl.parts.filter(a => a.told || (F.lent || []).some(q => q.a === a.id)).map(a => ({ x: a.x, y: a.y, job: PLAN_JOBS[a.was || a.job][0] })),
  };
}
