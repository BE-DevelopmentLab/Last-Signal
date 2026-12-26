// The five objectives of the Flag Pond map. Numbers are in GOALS in data.js.
// True: G.cell (the resistance) and G.holds (soldiers who stay in one place). Believed: G.goal, which only a report that reaches camp can change.
Object.assign(TASK, { signs: 'Looking for a resistance', cell: 'Meeting the resistance', overwatch: 'Keeping overwatch', battery: 'Changing a battery' });
Object.assign(VERB, { signs: 'ASK QUIETLY AT', cell: 'MEET FRIENDS AT', overwatch: 'OVERWATCH FROM', battery: 'CHANGE BATTERY AT' });
ASK.resist = ['Ask if there is a resistance', 'IS ANYONE RESISTING IN FLAGPOND'];

// Sets up what a new game, or one saved under the old goal, lacks
function fitGoals(g, old) {
  if (g.goal && g.goal.five) return;
  const was = G;
  G = g; // chance and the log below work on the game in play
  delete g.link;
  g.known.reps = g.known.reps || [];
  g.goal = { five: 1, signs: 0, cell: null, res: 0, look: {}, marks: [], watch: { mins: 0, last: 0, who: null }, said: {} };
  g.cell = {
    x: SIGNS.CELLAR.x,
    y: SIGNS.CELLAR.y,
    name: 'the cellar behind the farmhouse',
    signs: Object.keys(GOALS.signs).sort(() => R() - 0.5),
    found: 0,
    met: false,
  };
  const post = SIGNS.GUARDED;
  // dark: they are there only after dark
  g.holds = [
    { id: 'the truck stop', at: GOALS.stop, x: PLACE[GOALS.stop].x, y: PLACE[GOALS.stop].y, full: 8 + ri(5), change: 17 + ri(4) },
    { id: 'the post office', at: GOALS.town, x: post.x, y: post.y, full: 3 + ri(3), dark: true },
  ].map(h => ({ ...h, guards: h.full, down: 0 }));
  if (old)
    log(
      'warn',
      'New orders. The radio link between the towns no longer matters. There are five things to find out and do around Flag Pond, and no last day. The list is above these reports.',
    );
  G = was;
}
// Orders that wait out of sight until dark, and then go in
const CLOSE_IN = ['rescue'];
const liveHolds = () => (G.holds || []).filter(h => h.guards > 0 && (!h.dark || isNight()));

// ---------- What the player has been told ----------
const goalSite = p => [GOALS.town, GOALS.stop].find(id => dist(PLACE[id], p) < 260);
const looked = id => G.goal.look[id] || {};
const repNear = p => dist(p, PLACE[GOALS.gap]) < GOALS.near;
const knownRep = () => G.known.reps.filter(r => !r.decoy && repNear(r) && G.t - r.t < GOALS.repLife).pop();
function goalList() {
  const g = G.goal,
    both = id => !!(looked(id).day && looked(id).night),
    left = id =>
      both(id)
        ? ''
        : looked(id).day
          ? 'Seen by day. Watch again after dark'
          : looked(id).night
            ? 'Seen after dark. Watch again by day'
            : 'Watch from hiding, once by day and once after dark',
    hrs = Math.min(GOALS.hours, Math.floor(g.watch.mins / 60));
  return [
    { id: 'contact', text: 'Make contact with Flag Pond', done: !!g.contact, note: 'Meet them in person. Emily and Derek know people there' },
    {
      id: 'res',
      text: 'Find out if there is a resistance',
      done: !!g.res,
      note: g.cell
        ? `Someone waits after dark in ${g.cell.name}`
        : g.signs
          ? `${g.signs} sign${g.signs > 1 ? 's' : ''} so far. Keep looking in Flag Pond`
          : 'Look for signs in Flag Pond. A voice on the radio proves nothing',
    },
    { id: 'town', text: 'Scout Flag Pond for soldiers', done: both(GOALS.town), note: left(GOALS.town) },
    { id: 'stop', text: 'Scout the truck stop on I-26', done: both(GOALS.stop), note: left(GOALS.stop) },
    {
      id: 'watch',
      text: 'Keep watch over the gap and the truck stop',
      done: g.watch.mins >= GOALS.hours * 60,
      note: `${hrs} of ${GOALS.hours} h reported. ${knownRep() ? (g.watch.who ? `Last call from ${g.watch.who} ${ago(g.watch.last)}` : 'Put someone with a ham handheld where they can see both') : 'Place a repeater near the gap'}`,
    },
  ];
}
// Called for each part of a report that bears on an objective, once it reaches camp
function goalHeard(o, t, when) {
  const g = G.goal;
  for (const id of o.marks || []) if (!g.marks.includes(id)) g.marks.push(id);
  if (o.k === 'sign') g.signs++;
  else if (o.k === 'cell') g.cell = o.cell;
  else if (o.k === 'res') g.res = G.t;
  else if (o.k === 'look') g.look[o.id] = { ...looked(o.id), [o.night ? 'night' : 'day']: when };
  else if (o.k === 'watch') {
    g.watch.mins += o.mins;
    g.watch.last = when;
    g.watch.who = t.id;
    g.watch.missed = false;
  }
}
function goalStep(dt) {
  const g = G.goal,
    w = g.watch;
  for (const r of G.repeaters)
    if (r.life > 0) {
      r.life -= dt;
      if (r.life <= 0) truth('A repeater ran out of battery.');
    }
  for (const h of G.holds)
    if (h.back && G.t > h.back) {
      h.back = 0;
      h.guards = h.full;
    }
  for (const r of G.known.reps) {
    if (r.decoy) continue;
    const left = r.t + GOALS.repLife - G.t;
    if (left < 1440 && left > 0 && !r.low) {
      r.low = 1;
      log('warn', `The repeater near ${locName(r)} has about a day of battery left. Someone has to carry it a new one.`, r);
    } else if (left <= 0 && r.low !== 2) {
      r.low = 2;
      log('bad', `The repeater near ${locName(r)} should be flat by now.`, r);
    }
  }
  if (!g.contact && G.towns.find(o => o.id === GOALS.town).known) g.contact = G.t;
  if (w.who && !w.missed && G.t - w.last > GOALS.check * 1.6) {
    const t = teamOf(w.who);
    if (!t || !(t.plan || []).some(k => k.kind === 'overwatch')) w.who = null;
    else {
      w.missed = true;
      log('bad', `${w.who} has missed a check-in from the gap.`, t.rep);
    }
  }
  const L = goalList();
  for (const o of L)
    if (o.done && !g.said[o.id]) {
      g.said[o.id] = G.t;
      const n = L.filter(q => !q.done).length;
      log('good', `Objective done: ${o.text.toLowerCase().replace('flag pond', 'Flag Pond').replace('i-26', 'I-26')}.${n ? ` ${n} to go.` : ''}`);
    }
  if (L.every(o => o.done))
    G.over = {
      win: true,
      t: G.t,
      text: `Day ${day()}. Flag Pond knows you, its resistance is real, and nothing moves through the gap without you hearing of it. The road to Asheville is open.`,
    };
}

// ---------- Scouting ----------
// What four hours of watching shows at the town and the truck stop
function goalLook(k) {
  const id = goalSite(k);
  if (!id) return null;
  const h = G.holds.find(q => q.at === id),
    night = isNight(),
    n = h.guards;
  const text =
    id === GOALS.town
      ? night
        ? n
          ? `After dark an army truck pulls up at the post office. ${n} soldiers sleep there, and one walks the road all night.`
          : 'The post office is dark. The soldiers who slept there have not been replaced.'
        : 'Curfew notices by the church, and a ration line at the store with someone taking names. No soldiers by day, but there are fresh truck tracks beside the post office.'
      : night
        ? n
          ? `Floodlights on a generator, ${Math.ceil(n / 2)} on guard and the rest asleep. The guard changes at ${h.change}:00, and for ten minutes nobody watches the trees.`
          : 'No lights and nobody on guard.'
        : `${n ? n + ' soldiers' : 'Nobody'} at the inspection building${n ? ', and the barrier is down' : ''}. About ${2 + (h.full % 4)} army trucks an hour, most of them going to Asheville.`;
  return { text, goal: { k: 'look', id, night, marks: id !== GOALS.town ? [] : !night ? ['NOTICES', 'RATIONS'] : n ? ['GUARDED', 'PARKED'] : [] } };
}
// Soldiers at a post they never leave. They do not chase anyone: they call a patrol
function holdStep(t, dt) {
  if (t.hunt || t.drive || t.hide > G.t || t.station || G.t < (t.warned || 0)) return;
  if (t.tasks[0] && CLOSE_IN.includes(t.tasks[0].kind) && t.tasks[0].close) return; // the odds of the order cover it
  for (const h of liveHolds()) {
    const d = dist(h, t),
      r = d < 700 ? visR(h, t) * (['signs', 'cell'].includes((t.tasks[0] || {}).kind) && t.still ? 0.35 : 1) : 0; // indoors, or among the people who live here
    if (d >= r || R() > dt * GOALS.notice * (1.2 - d / r) || !canSee(h, t)) continue;
    t.warned = G.t + 240;
    alertUp(ENEMY.up.seen);
    heat(t, 12);
    dispatch(t, 250, 'search', rr(4, 12));
    truth(`A sentry at ${PLACE[h.at].name} saw ${t.id} and called for a patrol.`);
    observe(t, {
      kind: 'fact',
      tone: 'bad',
      x: t.x,
      y: t.y,
      say: 'SEEN BY SENTRY AT',
      text: `A sentry at ${PLACE[h.at].name} has seen us. They will send someone.`,
    });
    tryReport(t);
    return;
  }
}

// ---------- The resistance ----------
const isLocal = t => t.people.some(i => GOALS.locals.who.includes(i));
// The voice that lies says it belongs to them, and names a place far from the real one
function cellClaim() {
  const p = pick(PLACES.filter(q => q.kind === 'loot' && dist(q, PLACE[GOALS.town]) > 1500 && dist(q, G.camp) > 900));
  return { kind: 'cell', place: p.id, x: p.x, y: p.y, trap: true, text: `I am with the resistance in Flag Pond. We meet at the ${p.name}. Come by the road.` };
}
const tellCell = t => {
  const c = G.cell;
  if (c.told) return;
  c.told = true;
  observe(t, {
    kind: 'fact',
    tone: 'good',
    x: c.x,
    y: c.y,
    say: 'FRIENDS MAY BE AT',
    goal: { k: 'cell', cell: { x: c.x, y: c.y, name: c.name } },
    text: `Someone pressed a note into our hands. Come after dark, to ${c.name}. Tell nobody.`,
  });
};

// ---------- Overwatch ----------
const seesBoth = p => canSee(p, PLACE[GOALS.gap]) && canSee(p, PLACE[GOALS.stop]);
// The best cover near the spot they were given, with both in sight if there is such a place
function lookPoint(k) {
  if (k.spot) return k.spot;
  let b = { x: k.x, y: k.y },
    bs = -1;
  for (let i = 0; i < 40; i++) {
    const a = i * 2.4,
      r = i * 4,
      q = { x: k.x + Math.cos(a) * r, y: k.y + Math.sin(a) * r };
    if (!inMap(q) || wetAt(q.x, q.y)) continue;
    const s = (seesBoth(q) ? 2 : 0) + woodAt(q.x, q.y) - r / 400;
    if (s > bs) {
      bs = s;
      b = q;
    }
  }
  return (k.spot = b);
}
const isWatching = t => !!t.tasks[0] && t.tasks[0].kind === 'overwatch' && !!t.tasks[0].there;
// One moment of watching. Runs while they lie hidden too
function watchOn(t, k, dt) {
  const w = (k.w = k.w || { both: seesBoth(t), mins: 0, since: 0, stay: 0, next: 0 });
  if (!w.said) {
    w.said = 1;
    observe(t, {
      kind: 'fact',
      x: t.x,
      y: t.y,
      tone: w.both && t.radio === 'ham' ? 'good' : 'warn',
      say: 'IN POSITION AT',
      text: !w.both
        ? 'We cannot see both the gap and the truck stop from here. We need a better place.'
        : t.radio !== 'ham'
          ? 'We can see the gap and the truck stop. A repeater only passes on a ham handheld, and we do not have one.'
          : 'We can see the gap and the truck stop, and we are well hidden. We will call every six hours.',
    });
    tryReport(t);
  }
  w.since += dt;
  w.stay += dt;
  w.mins += dt * (hungry(t) ? GOALS.hungry : 1);
  // the longer someone lies in one place, the likelier that soldiers walk the ridge
  const risk = Math.min(GOALS.ridge.most, (w.stay / 1440) * GOALS.ridge.day) * (1 + G.en.alert / 100);
  if (R() < (risk * dt) / 1440) {
    const p = dispatch({ x: t.x + rr(-120, 120), y: t.y + rr(-120, 120) }, 200, 'search', rr(20, 60));
    if (p) truth(`${p.id} patrol was sent to walk the ridge where ${t.id} lay watching.`);
  }
  if (w.since < GOALS.check || t.hide > G.t || G.t < w.next) return;
  w.next = G.t + 15;
  const up = G.repeaters.some(r => r.life > 0 && repNear(r));
  if (!teamPath(t)) {
    // hours that nobody hears about in time are worth nothing
    if (w.since > GOALS.check * 1.5) {
      observe(t, { kind: 'fact', tone: 'warn', x: t.x, y: t.y, text: `We could not raise you at ${clock()}.` });
      w.since = w.mins = 0;
    }
    return;
  }
  const n = 2 + ri(7),
    d = supplyDays(t);
  observe(t, {
    kind: 'fact',
    tone: w.both && up ? 'good' : 'warn',
    x: t.x,
    y: t.y,
    say: 'WATCHING FROM',
    goal: { k: 'watch', mins: w.both && up ? w.mins : 0 },
    text: !w.both
      ? 'Checking in. We still cannot see both the gap and the truck stop from here.'
      : `Checking in. ${n} trucks through the gap since our last call.${up ? '' : ' There is no repeater working up here, so we may not be able to keep this up.'}${d < 1.5 ? ' We are nearly out of supplies.' : ''}`,
  });
  w.since = w.mins = 0;
  tryReport(t, true);
}
// A patrol that walks onto someone lying still may have them before they can run. True if nobody is left
function caughtWatching(p, t) {
  if (!isWatching(t) || t.drive || dist(p, t) > GOALS.caught.within) return false;
  const name = t.id,
    at = { ...t.rep };
  for (const q of alive(t)) if (R() < GOALS.caught.chance) drop(t, q, 'captured');
  if (t.people.length && leads(t).length) {
    rename(t);
    return false;
  }
  heat(t, 25);
  alertUp(ENEMY.up.seen);
  p.mode = 'rest';
  p.path = [];
  p.until = G.t + 70;
  endGroup(t);
  log('bad', `${name} has not come back on the air.`, at);
  G.known.lost = G.known.lost || [];
  G.known.lost.push({ id: name, x: at.x, y: at.y, t: G.t });
  truth(`${p.id} patrol walked onto ${name}'s hide near ${locName(p)}.`);
  return true;
}

// ---------- Orders. Each returns true when it is finished ----------
const GOAL_TASK = {
  signs(t, k) {
    const o = G.towns.find(q => q.id === GOALS.town),
      c = G.cell;
    if (dist(k, PLACE[GOALS.town]) > 400) {
      observe(t, { kind: 'fact', tone: 'warn', text: 'Nobody lives here to ask.' });
      return true;
    }
    if (t.work < GOALS.search) return false;
    const s = R() < GOALS.find + (isLocal(t) ? GOALS.locals.find : 0) ? c.signs.shift() : null;
    if (s) {
      c.found++;
      observe(t, {
        kind: 'fact',
        tone: 'good',
        x: SIGNS[s].x,
        y: SIGNS[s].y,
        find: 1,
        say: 'SIGNS OF FRIENDS AT',
        goal: { k: 'sign', marks: [s] },
        text: GOALS.signs[s],
      });
    } else
      observe(t, {
        kind: 'fact',
        x: k.x,
        y: k.y,
        find: 1,
        say: 'NOTHING YET AT',
        text: c.signs.length ? 'People look away when we ask. We found nothing this time.' : 'There is nothing more to find here.',
      });
    if (c.found >= GOALS.enough || (o.ally && o.trust >= GOALS.trust)) tellCell(t);
    if (!isNight() && R() < GOALS.talk * (isLocal(t) ? GOALS.locals.talk : 1)) {
      dispatch(PLACE[GOALS.town], 250, 'search', rr(30, 120));
      truth(`Someone in Flag Pond told the soldiers that ${t.id} had been asking questions.`);
    }
    tryReport(t);
    return true;
  },
  cell(t, k, dt) {
    const c = G.cell;
    if (c.met || dist(t, c) > 120) {
      observe(t, { kind: 'fact', tone: 'warn', text: c.met ? 'We have already met them.' : 'Nobody is here.' });
      return true;
    }
    if (!isNight() || (k.w = (k.w || 0) + dt) < 30) return false;
    c.met = true;
    c.members = FOLK.cell.members;
    c.risk = 0;
    const o = G.towns.find(q => q.id === GOALS.town),
      l = G.contacts.find(q => q.liar);
    trustUp(o, 15);
    o.pool += 2;
    observe(t, {
      kind: 'fact',
      tone: 'good',
      x: t.x,
      y: t.y,
      say: 'FRIENDS ARE REAL AT',
      goal: { k: 'res' },
      text: `There is a resistance in Flag Pond: four people, badly frightened, with two rifles between them.${l.heard ? ` None of them has ever heard of ${CON[l.id].voice}.` : ' None of them has a radio, so any voice that claims to be them is lying.'}`,
    });
    for (const q of G.claims) if (q.kind === 'cell' && !q.verdict) observe(t, { kind: 'claim', id: q.id, v: 'contradicted' });
    if (o.ally) observe(t, { kind: 'town', id: o.id, trust: o.trust, pool: o.pool, radio: o.radio });
    tryReport(t);
    return true;
  },
  overwatch(t, k, dt) {
    watchOn(t, k, dt);
    return false;
  },
  battery(t, k) {
    if (t.work < 20) return false;
    const r = G.repeaters.find(q => dist(q, t) < 120),
      old = G.known.reps.find(q => !q.decoy && dist(q, k) < 120);
    if (!r)
      observe(t, {
        kind: 'norep',
        id: old && old.id,
        x: k.x,
        y: k.y,
        tone: 'bad',
        say: 'REPEATER GONE AT',
        text: 'The repeater is smashed. Someone found it.',
      });
    else if (t.carry.batt < 1) observe(t, { kind: 'fact', tone: 'warn', text: 'We have no battery with us for the repeater.' });
    else {
      t.carry.batt--;
      r.life = GOALS.repLife;
      observe(t, { kind: 'rep', id: r.id, x: r.x, y: r.y, tone: 'good', say: 'NEW BATTERY AT', text: 'The repeater has a new battery. Five more days.' });
    }
    tryReport(t);
    return true;
  },
};
