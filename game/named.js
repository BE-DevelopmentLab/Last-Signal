// Three on the other side who are known by name, and side missions. Rules only, no screen. Numbers and words are in NAMED in data.js.
// True: G.named (who they are, where they go, u for each when they are out, items for what can be carried off, job for what a town asks).
// Believed: G.known.named[id] = { ev: { topic: [{ v, src, t }] }, no: { topic: [v] } }, which only news that reaches camp can change.
const JOBS = {
  ask: ['Asking about the men in charge', 'ASK ABOUT THEM AT', NAMED.ask.mins],
  plans: ['Going after the papers', 'TAKE THE PAPERS AT', 240],
  car: ['Lying in wait for the car', 'WAIT FOR THE CAR AT', NAMED.waits],
  stash: ['Looking for stolen things', 'SEARCH QUIETLY AT', 50],
  catch: ['Waiting for one man', 'TAKE ONE MAN AT', NAMED.waits],
  quiet: ['Waiting for one man', 'ONE MAN ALONE AT', NAMED.waits],
  give: ['Giving back what was stolen', 'GIVE IT BACK AT', 30],
  buy: ['Waiting to trade', 'TRADE AT', NAMED.buy.waits],
  ledger: ['Looking for a ledger', 'LOOK FOR THE BOOK AT', NAMED.ledger],
  truck: ['Lying in wait for a truck', 'WAIT FOR THE TRUCK AT', NAMED.waits],
  family: ['Fetching a family', 'FETCH THE FAMILY AT', 240],
  safe: ['Bringing a family to safety', 'BRING THE FAMILY TO', 10],
  book: ['Going after a codebook', 'TAKE THE BOOK AT', 240],
};
const JOB_WAIT = {};
for (const [k, [task, verb, mins]] of Object.entries(JOBS)) {
  TASK['j' + k] = task;
  VERB['j' + k] = verb;
  JOB_WAIT['j' + k] = mins;
}
CLOSE_IN.push('jplans', 'jbook');
// Chance here has its own thread, so that the rest of a game goes as it would have gone without it
let owning = false;
function own(f) {
  if (owning) return f();
  const was = G.rs;
  G.rs = G.named.rs;
  owning = true;
  try {
    return f();
  } finally {
    owning = false;
    G.named.rs = G.rs;
    G.rs = was;
  }
}

function fitNamed(g) {
  g.known.named = g.known.named || {};
  if (g.named) return;
  const was = G;
  G = g;
  g.named = { rs: (g.rs ^ 0x51edc3) | 0 };
  own(() => {
    const N = NAMED,
      stash = pick(N.stash.at),
      unit = (who, o) => ({ id: 'LP' + who.toUpperCase(), who, x: -9000, y: -9000, path: [], mode: 'off', guards: 0, until: 0, met: {}, down: 0, ...o });
    Object.assign(g.named, {
      ri: { st: 'ok', look: pick(N.look.ri), name: N.name.ri[0], stay: 'TRUCKSTOP', trip: newTrip() },
      pak: {
        st: 'ok',
        look: pick(N.look.pak),
        name: N.name.pak[0],
        patrol: pick(g.patrols.filter(p => !p.convoy)).id,
        town: pick(N.robs.towns),
        stash,
        night: ri(N.stash.every),
      },
      voss: { st: 'ok', look: pick(N.look.voss), name: N.name.voss[0], sells: N.sells[0], deal: pick(N.deal.at.filter(q => q !== stash)) },
      u: { ri: unit('ri'), pak: unit('pak'), voss: unit('voss', { army: 'un', kind: 'un' }), truck: unit('truck') },
      items: { loot: stash, ledger: 'deal' }, // a place, '@' and whoever carries it, 'camp', or 'gone'
      robbed: {},
      order: shuffled(N.jobs.list),
      job: null,
      next: g.t + 1440 * rr(...N.jobs.first),
    });
  });
  G = was;
}
const shuffled = L =>
  L.map(v => [R(), v])
    .sort((a, b) => a[0] - b[0])
    .map(q => q[1]);
// Where he is driven to, at what hour, and on which day of three, in one word
const newTrip = () => `${pick(NAMED.trips.to)}@${pick(NAMED.trips.hours)}@${ri(NAMED.trips.every)}`,
  tripOfRi = v => {
    const [to, h, d] = v.split('@');
    return { to, h: +h, d: +d };
  },
  // the next day he goes, from a given time on
  nextTrip = v => {
    const { h, d } = tripOfRi(v);
    let n = day();
    while (n % NAMED.trips.every !== d || (n === day() && hour() > h + 1)) n++;
    return n;
  },
  living = id => !['dead', 'gone', 'out'].includes(G.named[id].st),
  unitFor = id => G.named.u[id],
  unitOut = u => u.x > -1000 && u.guards > 0,
  // while they are among people on foot, they do not leave
  onStage = u => typeof F !== 'undefined' && !!F.t && F.guards.some(p => p.lp === u && F.foes.some(f => f.p === p.id && !f.dead)),
  // those who can be met on foot
  namedHere = () => Object.values(G.named.u).filter(u => unitOut(u) && ['in', 'stay'].includes(u.mode)),
  hourWord = h => `${h > 12 ? h - 12 : h} in the ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}`.replace('12 in the afternoon', 'noon');

// ---------- What is known ----------
const knownOf = id => G.known.named[id],
  // everything told about one point, also what a group in the field has not reported yet
  evidence = (id, topic, t) => [
    ...((knownOf(id) || { ev: {} }).ev[topic] || []),
    ...(t ? t.obs.flatMap(o => (o.named ? [].concat(o.named) : [])).filter(e => e.id === id && e.topic === topic && !e.no) : []),
  ],
  ruledOut = (id, topic) => (knownOf(id) || { no: {} }).no[topic] || [];
// What your people take to be so: { v, n sources, sure, others }, or null. Something seen with their own eyes outweighs all talk
function believed(id, topic, t) {
  const by = {};
  for (const e of evidence(id, topic, t)) if (!ruledOut(id, topic).includes(e.v)) (by[e.v] = by[e.v] || { v: e.v, src: new Set(), t: 0 }).src.add(e.src);
  const L = Object.values(by).map(q => ({ v: q.v, src: [...q.src], n: q.src.size + (q.src.has('seen') ? 10 : 0) }));
  L.sort((a, b) => b.n - a.n);
  if (!L.length) return null;
  const [a, b] = L;
  return { ...a, sure: a.n > 1 && (!b || a.n > b.n), others: L.slice(1).map(q => q.v) };
}
const callName = (id, t) => {
  const b = believed(id, 'name', t);
  return b ? (b.v === NAMED.people[id].name ? NAMED.people[id].short : b.v.split(' ').slice(0, 2).join(' ')) : NAMED.people[id].title;
};
const midName = (id, t) => callName(id, t).replace(/^The /, 'the ');
function factWords(topic, v) {
  const at = PLACE[v] && PLACE[v].name;
  if (topic === 'stay') return `Sleeps at ${v === 'TRUCKSTOP' ? 'the I-26 Truck Stop' : 'the ' + at}`.replace('the Sams', 'Sams');
  if (topic === 'trip') {
    const q = tripOfRi(v);
    return `Is driven to ${PLACE[q.to].name} every third day at ${hourWord(q.h)}`;
  }
  if (topic === 'patrol') return `Walks with ${v} patrol`;
  if (topic === 'town') return `Robs homes in ${at} most of all`;
  if (topic === 'stash') return `Hides what he takes at ${at}, and goes there alone after nine, every other night`;
  if (topic === 'deal') return `Meets buyers at ${at}, on the evening after the UN comes`;
  if (topic === 'sells') return `Sells ${v[0].toLowerCase() + v.slice(1)}`;
  return topic === 'name' ? `Is called ${v}` : v;
}
// The same, as somebody would say it
const spoken = (topic, v) => {
  const w = factWords(topic, v),
    low = w[0].toLowerCase() + w.slice(1);
  return topic === 'name' ? `His name is ${v}.` : topic === 'look' ? `You would know him by this: ${low}.` : `He ${low}.`;
};
// Something a person might wrongly believe instead
function wrongFor(id, topic) {
  const me = G.named[id],
    not = L => pick(L.filter(v => v !== me[topic]));
  if (topic === 'look' || topic === 'name') return not(NAMED[topic][id]);
  if (topic === 'sells' || topic === 'stay') return not(NAMED[topic]);
  if (topic === 'patrol') return not(G.patrols.map(p => p.id));
  if (topic === 'town') return not(NAMED.robs.towns);
  if (topic === 'stash' || topic === 'deal') return not(NAMED[topic].at);
  const q = tripOfRi(me.trip); // right about one half, wrong about the other
  return R() < 0.5 ? `${pick(NAMED.trips.to.filter(v => v !== q.to))}@${q.h}@${q.d}` : `${q.to}@${pick(NAMED.trips.hours.filter(v => v !== q.h))}@${q.d}`;
}
// The next thing somebody could tell about one of them: first what nobody has said, then what only one has said
function nextTopic(id, src, t) {
  const L = NAMED.people[id].topics.filter(k => !evidence(id, k, t).some(e => e.src === src)),
    open = L.filter(k => !believed(id, k, t)),
    weak = L.filter(k => {
      const b = believed(id, k, t);
      return b && !b.sure;
    });
  return (weak.length && (!open.length || R() < 0.45) ? pick(weak) : open[0]) || null;
}
// Somebody tells what they know. t: who hears it; without t it goes straight to camp. Returns what was said, or null
function clue(t, kind, src, from, ids, topic) {
  return own(() => {
    const L = ids.filter(id => living(id) && (topic || nextTopic(id, src, t)));
    if (!L.length) return null;
    const id = pick(L),
      first_ = !knownOf(id) && !(t && t.obs.some(o => o.named && [].concat(o.named).some(e => e.id === id))),
      k = topic || nextTopic(id, src, t),
      say = first_ && !topic ? NAMED.people[id].rumor : null,
      v = say ? null : R() < NAMED.right[kind] ? G.named[id][k] : wrongFor(id, k),
      who = midName(id, t),
      text = say || (['town', 'friends'].includes(kind) ? `${callName(id, t)}? ${spoken(k, v)}` : `About ${who}: ${spoken(k, v)}`),
      e = say ? { id, topic: 'rumor' } : { id, topic: k, v, src };
    tellNamed(t, e, `${from}: ${text}`, 'good');
    return text;
  });
}
function tellNamed(t, e, text, tone = 'good', at) {
  if (t) observe(t, { kind: 'fact', tone, say: 'NEWS OF THEIR PEOPLE AT', x: at ? at.x : t.x, y: at ? at.y : t.y, named: e, text });
  else {
    namedHeard(e, null, G.t);
    if (text) log(tone, text, at);
  }
}
// Part of a report that reached camp
function namedHeard(L, t, when) {
  for (const e of [].concat(L)) {
    if (e.job) {
      if (e.job === 'done' || e.job === 'lost') G.known.job = null;
      else G.known.job = e.job;
      continue;
    }
    const K = (G.known.named[e.id] = G.known.named[e.id] || { ev: {}, no: {}, t: when });
    K.new = when;
    if (e.topic === 'rumor') continue;
    if (e.topic === 'st') {
      K.st = e.v;
      continue;
    }
    if (e.topic === 'plans') {
      readPlans(e);
      continue;
    }
    if (e.no) {
      (K.no[e.topic] = K.no[e.topic] || []).push(e.v);
      continue;
    }
    const L = (K.ev[e.topic] = K.ev[e.topic] || []);
    if (e.src === 'seen') K.no[e.topic] = (K.no[e.topic] || []).filter(v => v !== e.v);
    if (!L.some(q => q.v === e.v && q.src === e.src)) L.push({ v: e.v, src: e.src, t: when });
  }
}
const sawIt = (id, ...topics) => topics.map(topic => ({ id, topic, v: G.named[id][topic], src: 'seen' })),
  notSo = (id, topic, v) => ({ id, topic, v, no: 1 });
const townSrc = o => 'people in ' + PLACE[o.id].name,
  FOLK_KNOW = ['pak', 'pak', 'voss', 'ri'];
// Papers in a desk or on a prisoner. Null when they are about something else
function namedPapers(t, where) {
  const kind = /prisoner/.test(where) ? 'prisoner' : 'papers';
  if (own(() => R()) > 0.6) return null;
  const text = clue(t, kind, `${kind === 'prisoner' ? 'a prisoner' : 'their papers'}, day ${day()}`, `Word from ${where}`, ['ri', 'pak']);
  return text && `Word from ${where}: ${text}`;
}
// People in the line for UN bread see who loads the truck
function namedLine(t, o) {
  if (own(() => R()) < NAMED.line) clue(t, 'town', townSrc(o), `Someone in the line at ${PLACE[o.id].name}`, ['voss']);
}
// Asked on foot, or by order. Returns what they say
function askNamed(t, o) {
  const src = townSrc(o),
    from = `Someone in ${PLACE[o.id].name}`,
    T = NAMED.ask;
  if (o.asked === day()) return null;
  o.asked = day();
  if (G.named.robbed[o.id] && !evidence('pak', 'town', t).some(e => e.src === src) && living('pak')) {
    // they were there
    const text = `A soldier went from house to house here and took what he liked, down to the wedding rings.`;
    tellNamed(t, { id: 'pak', topic: 'town', v: o.id, src }, `${from}: ${text}`, 'good');
    return text;
  }
  if (own(() => R()) > lerp(...T.tells, clamp(o.trust / 75, 0, 1))) return null;
  return clue(t, 'town', src, from, FOLK_KNOW);
}

// ---------- As time passes ----------
function namedStep() {
  const N = G.named,
    S_ = N.u;
  if (G.t < (N.t || 0)) return;
  const dt = Math.min(5, G.t - (N.last ?? G.t));
  N.last = G.t;
  N.t = G.t + 0.4;
  own(() => {
    riStep(S_.ri, dt);
    pakStep(S_.pak);
    vossStep(S_.voss);
    jobMove(S_.truck, dt);
    if (G.t < (N.lookT || 0)) return;
    N.lookT = G.t + 5;
    for (const t of G.teams) if (!isIdle(t) && t.people.length) sightNamed(t);
  });
}
function rollOn(u, dt) {
  let left = TUNE.walk * FOLK.car * dt;
  while (left > 0 && u.path.length) {
    const q = u.path[0],
      d = dist(u, q),
      v = Math.min(1, left / (d || 1));
    u.x += (q.x - u.x) * v;
    u.y += (q.y - u.y) * v;
    left -= d;
    if (v === 1 || !d) u.path.shift();
  }
  return !u.path.length;
}
const sendUnit = (u, at, mode) => Object.assign(u, { mode, path: findPath(u, at, 'fast') }),
  hideUnit = u => Object.assign(u, { mode: 'off', x: -9000, y: -9000, path: [], guards: 0, back: 0 });
function riStep(u, dt) {
  const me = G.named.ri,
    home = PLACE.TRUCKSTOP;
  if (me.st === 'dead') {
    if (u.mode !== 'off' && !onStage(u)) hideUnit(u);
    if (!me.after && G.t - me.t > NAMED.car.new) nextOfficer();
    return;
  }
  if (onStage(u)) return;
  // one who was overpowered and left lying there will not command anything again
  if (u.mode !== 'off' && u.guards < 1) return void riGone(null, 'was taken alive, and sent home in disgrace');
  if (u.mode === 'off') Object.assign(u, { mode: 'in', x: home.x + 24, y: home.y + 14, guards: 1 });
  const q = tripOfRi(me.trip);
  if (u.mode === 'in') {
    const tomorrow = (day() + 1) % NAMED.trips.every === q.d;
    if (tomorrow && hour() >= 20 && me.said !== day()) {
      me.said = day();
      const at = PLACE[q.to];
      enemyTalk(`CAR FOR SEVENTEEN TO ${q.to} TOMORROW AT ${spell(String(q.h).padStart(2, '0'))} HUNDRED`, at, 'NAMED-' + me.trip);
    }
    if (day() % NAMED.trips.every === q.d && hour() >= q.h && hour() < q.h + 2 && me.went !== day()) {
      me.went = day();
      u.guards = 1 + NAMED.people.ri.guards + (me.wary ? 2 : 0);
      u.visit = G.t;
      sendUnit(u, PLACE[q.to], 'go');
    }
  } else if (u.mode === 'stay') {
    if (G.t > u.until) sendUnit(u, home, 'home');
  } else if (rollOn(u, dt)) {
    if (u.mode === 'home') u.mode = 'off';
    else Object.assign(u, { mode: 'stay', until: G.t + NAMED.trips.stay });
  }
  // the keys in his papers go on working for as long as nobody suspects it
  if (me.open) {
    const k = enemyKey();
    if (k.after != null && !k.known) {
      me.open = false;
      log('warn', 'The colonel’s papers no longer match what they send. He has guessed.');
    } else if (!k.known) gotKey(k.id, 'the next one in the colonel’s papers');
  }
}
function pakStep(u) {
  const me = G.named.pak,
    p = G.patrols.find(q => q.id === me.patrol);
  if (onStage(u)) return;
  if (!living('pak')) return void (u.mode !== 'off' && hideUnit(u));
  const [a, b] = NAMED.stash.hours,
    due = hour() >= a && hour() < b && day() % NAMED.stash.every === me.night && !p.out && !isBusy(p) && !p.fight && !(me.shy > G.t);
  if (u.mode === 'off' && due) {
    const at = PLACE[me.stash];
    Object.assign(u, { mode: 'stay', x: at.x + 12, y: at.y - 16, guards: 1, visit: G.t });
  } else if (u.mode !== 'off') {
    if (u.guards < 1) me.shy = G.t + 4320; // left tied up. He does not go out alone for a while
    if (!due || u.guards < 1) hideUnit(u);
  }
  if (day() !== me.day && hour() >= NAMED.robs.hour) {
    me.day = day();
    if (!me.talks && R() < NAMED.robs.chance) robTown(R() < NAMED.robs.usual ? me.town : pick(NAMED.robs.towns));
  }
}
function robTown(id) {
  const o = townOf(id),
    text = 'A soldier went through three homes here today. He took rings, silver and medicine, and nobody dared to stop him.',
    e = { id: 'pak', topic: 'town', v: id, src: townSrc(o) };
  G.named.robbed[id] = (G.named.robbed[id] || 0) + 1;
  truth(`${NAMED.people.pak.short} robbed homes in ${PLACE[id].name}.`);
  const L = stationed(o);
  for (const t of L) {
    tellNamed(t, e, text, 'warn');
    tryReport(t);
  }
  if (!L.length && townSays(o, text, 'SOLDIER ROBBING HOMES', 'warn')) namedHeard(e, null, G.t);
}
function vossStep(u) {
  const me = G.named.voss,
    un = G.law[0];
  if (onStage(u)) return;
  if (!living('voss')) return void (u.mode !== 'off' && hideUnit(u));
  if (un && un.mode === 'stay') me.day = day();
  const [a, b] = NAMED.deal.hours,
    due = me.day === day() && hour() >= a && hour() < b;
  if (u.mode === 'off' && due) {
    const at = PLACE[me.deal];
    Object.assign(u, { mode: 'stay', x: at.x - 14, y: at.y + 18, guards: 1, visit: G.t, mourned: false });
  } else if (u.mode !== 'off' && (!due || u.guards < 1)) {
    if (u.guards < 1) me.day = 0;
    hideUnit(u);
  }
}
// A group that comes close enough sees them, whoever they were sent to look for
function sightNamed(t) {
  const see = NAMED.see[+isNight()];
  for (const id of Object.keys(NAMED.people)) {
    const u = unitFor(id);
    if (!living(id) || !unitOut(u) || dist(u, t) > see) continue;
    const out = u.mode !== 'in' || (hour() > 7 && hour() < 9) || (hour() > 16 && hour() < 18.5), // he walks up and down before breakfast and before supper
      visit = u.mode === 'in' ? 'in' + day() : u.visit,
      key = 'named' + id;
    if (!out || t.seen[key] === visit || !canSee(t, u)) continue;
    t.seen[key] = visit;
    const k = { ri: u.mode === 'in' ? 'stay' : 'trip', pak: 'stash', voss: 'deal' }[id];
    tellNamed(
      t,
      sawIt(id, 'look', k),
      {
        ri: `We can see an officer everyone salutes. ${G.named.ri.look}. ${u.mode === 'in' ? 'He has a cot and a desk here' : `He came by car with ${u.guards - 1} guards, and the ruts say it is not the first time`}.`,
        pak: `One soldier, alone, with a sack. ${G.named.pak.look}, and rings on every finger. He hides things here.`,
        voss: `A UN captain without his men. ${G.named.voss.look}. People come to him one at a time, and leave with boxes.`,
      }[id],
      'good',
      u,
    );
    tryReport(t);
  }
  const me = G.named.pak,
    p = living('pak') && !isNight() && knownOf('pak') && G.patrols.find(q => q.id === me.patrol);
  if (p && !p.out && dist(p, t) < 280 && !t.seen.pakwith && canSee(t, p)) {
    t.seen.pakwith = G.t;
    tellNamed(t, sawIt('pak', 'look', 'patrol'), `The one with the rings walks with ${p.id} patrol. ${me.look}.`, 'good', p);
    tryReport(t);
  }
}
function namedMorning() {
  const N = G.named;
  own(() => {
    for (const o of G.towns) {
      if (R() > NAMED.hear || o.trust < 20) continue;
      const t = stationed(o)[0];
      if (t) clue(t, 'town', townSrc(o), `Someone in ${PLACE[o.id].name}`, FOLK_KNOW);
      else if (townCall(o)) clue(null, 'town', townSrc(o), `${PLACE[o.id].name} on the radio`, FOLK_KNOW);
    }
    if (N.pak.talks && living('pak')) pakTip();
    if (N.voss.bent) {
      if (R() < NAMED.squeeze.ends) {
        N.voss.bent = false;
        fameUp(G.people.filter(core), NAMED.squeeze.fame);
        for (const o of G.towns.filter(q => q.ally).slice(0, 1)) dispatch(PLACE[o.id], 200, 'sweep', rr(200, 500));
        log('bad', `${callName('voss')} has had enough of paying. He gave the soldiers our names, whatever it costs him.`);
      } else
        for (const p of G.people)
          if (isHeld(p) && !(G.known.taken[p.id] || {}).at) {
            knowTaken(p, siteOf(p.cap.site));
            log('good', `A note from ${callName('voss')}: ${p.name} is held at ${siteName(siteOf(p.cap.site))}.`, siteOf(p.cap.site));
          }
    }
    jobMorning();
  });
}
// What he leaves under a stone each night, for as long as nobody finds out
function pakTip() {
  const me = G.named.pak;
  if (R() < NAMED.turned.found) return pakFound();
  const L = G.patrols
    .filter(p => !p.out)
    .sort((a, b) => dist(a, G.camp) - dist(b, G.camp))
    .slice(0, 2);
  for (const p of L) G.known.enemy[p.id] = { x: p.x, y: p.y, n: p.n, sure: true, t: G.t, src: 'Pak', doing: doing(p) };
  if (L.length) log('good', `A note from ${callName('pak')}: ${L.map(p => `${p.n} soldiers near ${locName(p)}`).join(', and ')}.`, L[0]);
  if (living('ri') && R() < 0.4 && !evidence('ri', 'trip').some(e => e.src === 'the corporal'))
    clue(null, 'prisoner', 'the corporal', `A note from ${callName('pak')}`, ['ri']);
  me.tips = (me.tips || 0) + 1;
}
function pakFound() {
  G.named.pak.st = 'gone';
  truth(`${NAMED.people.pak.short} was found out, and shot by his own side.`);
  namedHeard({ id: 'pak', topic: 'st', v: 'Found out by his own side, and shot' }, null, G.t);
  log('bad', `No note from ${callName('pak')} this morning. They found out, and shot him behind the truck stop.`);
}

// ---------- What happens to them ----------
function riGone(t, how) {
  const me = G.named.ri;
  if (me.st === 'dead') return;
  me.st = 'dead';
  me.t = G.t;
  me.open = false;
  alertUp(ENEMY.up.lost);
  truth(`${NAMED.people.ri.short} ${how}.`);
  if (!t) return;
  tellNamed(
    t,
    [...sawIt('ri', 'look', 'name'), { id: 'ri', topic: 'st', v: 'Dead' }, { id: 'ri', topic: 'plans', dead: 1 }],
    `${NAMED.people.ri.name} is dead. We have his briefcase, and today’s code is in it. Without him their orders will be slow for a day or two.`,
  );
}
// Somebody has to take over
function nextOfficer() {
  G.named.ri.after = G.t;
  alertUp(NAMED.next.up);
  truth(`${NAMED.next.name} took command of the valley.`);
  if (knownOf('ri') && !knownOf('ri').st) namedHeard({ id: 'ri', topic: 'st', v: 'Gone. Somebody else has his desk' }, null, G.t);
  dispatch(PLACE[pick(G.towns).id], 150, 'sweep', rr(...ENEMY.sweepAfter));
  log('bad', `A new voice on every enemy channel: ${NAMED.next.name}, sent from Asheville. Towns are to be searched, and nobody gets a second warning.`);
  if (G.named.pak.talks && living('pak') && R() < NAMED.turned.next) pakFound();
}
// How the loss of him is felt in the rules of sim.js
const ordersLate = () => (G.named && G.named.ri.st === 'dead' && G.t - G.named.ri.t < NAMED.car.late ? NAMED.car.slow : 1),
  calmUnder = () => (G.named && G.named.ri.after ? NAMED.next.calm : 1);
function pakGone(t, how) {
  const me = G.named.pak;
  if (!living('pak')) return;
  me.st = 'dead';
  truth(`${NAMED.people.pak.short} ${how}.`);
  if (t)
    tellNamed(
      t,
      [...sawIt('pak', 'look', 'name'), { id: 'pak', topic: 'st', v: 'Dead' }],
      `The one with the rings is dead. The tags say ${NAMED.people.pak.name}.`,
    );
  own(() => {
    if (R() > NAMED.revenge) return;
    if (dispatch(PLACE[me.town], 150, 'sweep', rr(...ENEMY.sweepAfter))) truth(`His patrol took it out on ${PLACE[me.town].name}.`);
  });
}
function pakTalks(t) {
  const me = G.named.pak;
  if (!living('pak') || me.talks) return;
  me.talks = true;
  tellNamed(
    t,
    [...sawIt('pak', 'look', 'name', 'patrol', 'town'), { id: 'pak', topic: 'st', v: 'Tells us what he hears' }],
    `${NAMED.people.pak.name}. If his officers learn what he took, he hangs, and he knows we can prove it. We let him go. He will leave word every morning of where the patrols are.`,
  );
}
// Called when a whole patrol is lost on the map. He may have been in it
function namedPatrolLost(p) {
  const me = G.named && G.named.pak;
  if (!me || p.id !== me.patrol || !living('pak') || unitOut(unitFor('pak'))) return;
  own(() => {
    if (R() < 0.6) pakGone(null, 'died with his patrol');
    else me.patrol = pick(G.patrols.filter(q => q !== p)).id;
  });
}
// On foot: one of the three has been killed, or searched as a prisoner
function namedDown(id, t) {
  if (id === 'ri') riGone(t, 'was shot by your people');
  else if (id === 'pak') pakGone(t, 'was killed by your people');
  else if (living(id)) {
    G.named.voss.st = 'dead';
    G.named.voss.bent = false;
    tellNamed(
      t,
      [...sawIt('voss', 'look', 'name'), { id: 'voss', topic: 'st', v: 'Dead' }],
      `The UN captain is dead: ${NAMED.people.voss.name}, on his tags.`,
      'warn',
    );
    truth(`${NAMED.people.voss.short} was killed by your people.`);
  }
  tryReport(t);
}
function namedCaught(id, t) {
  if (id === 'ri') riGone(t, 'was taken by your people');
  else if (id === 'pak') pakTalks(t);
  else if (G.named.items.ledger === 'deal') takeItem(t, 'ledger', 'His ledger was in his coat: every sale, and every name he sold.');
  tryReport(t);
}
// Which of a squad on foot is one of them
function namedFoe(p, i) {
  if (!G.named) return undefined;
  const u = p.lp && p.lp.who;
  if (u) return i === 0 && u !== 'truck' && living(u) ? u : undefined;
  return !p.lp && p.id === G.named.pak.patrol && living('pak') && !unitOut(unitFor('pak')) && i === Math.min(1, p.n - 1) ? 'pak' : undefined;
}
// What the player sees over that person: nothing, until somebody has told them what to look for
const namedTag = id =>
  id && (knownOf(id) || believed(id, 'look', F.t))
    ? believed(id, 'name', F.t)
      ? callName(id, F.t)
      : id === 'pak'
        ? 'The one with the rings'
        : id === 'ri'
          ? 'The officer'
          : 'The captain'
    : '';
const unitWords = u => ({ ri: 'an officer and his guards', pak: 'a soldier on his own', voss: 'a UN officer', truck: 'the guards of a truck' })[u.who];
// His papers, read at camp
function readPlans(e) {
  const me = G.named.ri,
    K = knownOf('ri');
  K.plans = G.t;
  gotKey(enemyKey().id, 'in the colonel’s papers');
  if (e.dead) return;
  K.wants = 1;
  if (!e.noticed) me.open = living('ri');
  K.open = !e.noticed;
}
// Enemy traffic about him, once it is read. True if it was
function namedRead(it) {
  const m = /^NAMED-(.*)/.exec(it.pid || '');
  if (!m) return false;
  namedHeard({ id: 'ri', topic: 'trip', v: m[1], src: 'their own radio' }, null, G.t);
  log('good', `Read enemy traffic: ${it.plain}`, it.at);
  return true;
}

// ---------- Things that can be carried off ----------
const carriesItem = (t, k) => {
  const at = G.named.items[k];
  return at[0] === '@' && t.people.includes(at.slice(1));
};
const ITEM = { loot: 'a sack of rings, silver and photographs', ledger: 'the captain’s ledger' };
function takeItem(t, k, text) {
  G.named.items[k] = '@' + t.people[0];
  tellNamed(t, k === 'loot' ? sawIt('pak', 'stash', 'town') : sawIt('voss', 'name', 'deal', 'sells'), text);
}
// Handed in at camp: words for what came home
function dropNamed(t) {
  if (!G.named) return [];
  return Object.keys(ITEM)
    .filter(k => carriesItem(t, k))
    .map(k => ((G.named.items[k] = 'camp'), ITEM[k]));
}
const jobPack = t => {
  if (atCamp(t) && G.named.items.loot === 'camp') G.named.items.loot = '@' + t.people[0];
};
// Letting everyone know what he did, or letting him know that you could. Both are done from camp. Returns why not, or nothing
function vossEnds(what) {
  const N = G.named,
    me = N.voss;
  if (N.items.ledger !== 'camp' || !living('voss')) return 'We do not have his ledger.';
  if (what === 'expose') {
    const L = G.towns.filter(o => o.ally && !o.wronged);
    if (!L.length) return 'No town would listen to us yet. Make a friend first.';
    N.items.ledger = 'gone';
    me.st = 'out';
    me.bent = false;
    for (const o of G.towns) trustUp(o, NAMED.expose.trust);
    for (const p of G.people) p.fame = Math.max(0, (p.fame || 0) - NAMED.expose.fame);
    namedHeard({ id: 'voss', topic: 'st', v: 'Exposed, and sent home' }, null, G.t);
    truth(`${NAMED.people.voss.short} was sent home after the towns read his ledger.`);
    log(
      'good',
      `Copies of the ledger went from ${PLACE[L[0].id].name} to every town, and to the UN. ${callName('voss')} was sent home. Whoever comes with the truck now counts every box, and has thrown away his list of names.`,
    );
  } else {
    if (me.bent) return 'He already does as we say.';
    me.bent = true;
    N.items.ledger = 'kept';
    namedHeard({ id: 'voss', topic: 'st', v: 'Looks the other way for us' }, null, G.t);
    truth(`${NAMED.people.voss.short} was blackmailed.`);
    log(
      'good',
      `${callName('voss')} has read the page we sent. The UN will not search us or hand us over, and he will say where our people are held, for as long as he fears us more than them.`,
    );
  }
}
const unBlind = () => !!G.named && (G.named.voss.bent || G.named.voss.st === 'out');

// ---------- What towns ask for ----------
function offerJob(o, t) {
  const N = G.named,
    J = NAMED.jobs;
  if (N.job || G.t < N.next || o.trust < J.trust || o.wronged || !o.ally) return false;
  let kind = N.order.shift();
  N.order.push(kind);
  if (kind === 'book' && enemyKey().known) kind = 'truck';
  if (kind === 'family' && o.id === 'HIGGINS') kind = 'truck';
  const j = { kind, town: o.id, due: G.t + J.due };
  let text;
  if (kind === 'truck') {
    const to = pick(J.truck.to),
      h = pick(J.truck.hours),
      d = day() + 1 + ri(2),
      s = roadSpot(to);
    Object.assign(j, { to, h, d, x: s.x, y: s.y, due: G.t + (d - day() + 1) * 1440 });
    text = `A supply truck goes to ${PLACE[to].name} on day ${d}, around ${hourWord(h)}. ${J.truck.guards} guards. That food was ours. Stop it, and keep what you can carry.`;
  } else if (kind === 'family') {
    const n = J.family.n[0] + ri(J.family.n[1]);
    Object.assign(j, { n, x: PLACE[o.id].x, y: PLACE[o.id].y, to: 'HIGGINS' });
    text = `A family of ${n} is on the soldiers’ list. Somebody has to walk them to Higgins Creek by night, before they are fetched.`;
  } else {
    Object.assign(j, { x: SIGNS.GUARDED.x, y: SIGNS.GUARDED.y });
    text = 'The soldiers who sleep at the Flag Pond post office keep their codebook in the desk, and nobody locks the back window.';
  }
  j.text = text;
  if (t) tellNamed(t, { job: { ...j } }, `${PLACE[o.id].name} asks for help. ${text}`, 'warn', j);
  else if (townSays(o, text, 'WE NEED HELP', 'warn', j)) namedHeard({ job: { ...j } }, null, G.t);
  else return false;
  N.job = j;
  return true;
}
function jobMorning() {
  const N = G.named;
  if (!N.job && G.t > N.next)
    for (const o of [...G.towns].sort((a, b) => b.trust - a.trust)) {
      const t = stationed(o)[0];
      if ((t || townCall(o)) && offerJob(o, t)) break;
    }
}
function jobOver(t, won, text) {
  const N = G.named,
    j = N.job;
  if (!j) return;
  N.job = null;
  N.next = G.t + 1440 * own(() => rr(...NAMED.jobs.every));
  hideUnit(N.u.truck);
  if (won) trustUp(townOf(j.town), NAMED.jobs[j.kind].trust);
  tellNamed(t, { job: won ? 'done' : 'lost' }, text, won ? 'good' : 'bad');
  if (t) tryReport(t);
}
function jobMove(u, dt) {
  const j = G.named.job;
  if (!j) return;
  if (j.kind === 'truck' && !j.ran && (day() > j.d || (day() === j.d && hour() >= j.h))) {
    j.ran = true;
    Object.assign(u, { x: PLACE.TRUCKSTOP.x, y: PLACE.TRUCKSTOP.y, guards: NAMED.jobs.truck.guards });
    sendUnit(u, PLACE[j.to], 'go');
  }
  if (u.mode === 'go' && rollOn(u, dt)) return jobOver(null, false, `The supply truck reached ${PLACE[j.to].name}. Nobody stopped it.`);
  const w = G.teams.find(t => t.guests);
  if (w && w.hunt && w.guests.chase !== w.hunt) {
    w.guests.chase = w.hunt;
    if (R() < NAMED.jobs.family.run) {
      w.guests = null;
      trustUp(townOf(j.town), -NAMED.jobs.family.trust);
      return jobOver(w, false, 'When the soldiers came after us the family ran the other way. They have them.');
    }
  } else if (w && !w.hunt) w.guests.chase = null;
  if (j.moving && !w) return jobOver(null, false, `The family from ${PLACE[j.town].name} never arrived.`);
  if (G.t > j.due && !j.moving)
    jobOver(
      null,
      false,
      j.kind === 'family'
        ? `Soldiers fetched the family in ${PLACE[j.town].name} this morning.`
        : j.kind === 'book'
          ? 'The codebook at the post office has been taken to the truck stop. That chance is gone.'
          : 'The supply truck has gone by.',
    );
}

// ---------- Orders. Each returns true when it is finished ----------
// The best cover along the road from the truck stop to a place
const ROADSPOT = {};
function roadSpot(to) {
  if (ROADSPOT[to]) return ROADSPOT[to];
  const a = PLACE.TRUCKSTOP,
    b = PLACE[to],
    L = [];
  let p = a;
  for (const q of findPath(a, b, 'fast')) {
    const n = Math.max(1, Math.round(dist(p, q) / 60));
    for (let i = 1; i <= n; i++) L.push({ x: lerp(p.x, q.x, i / n), y: lerp(p.y, q.y, i / n) });
    p = q;
  }
  const s = q => woodAt(q.x + 50, q.y) + woodAt(q.x - 50, q.y) + woodAt(q.x, q.y + 50) + woodAt(q.x, q.y - 50) - (PLACES.some(o => dist(o, q) < 420) ? 3 : 0),
    M = L.filter(q => dist(q, a) > 1100 && dist(q, b) > 600);
  return (ROADSPOT[to] = (M.length ? M : L).reduce((x, y) => (s(y) > s(x) ? y : x)));
}
const say_ = (t, tone, text, e, say = 'NOTHING AT') => {
  observe(t, { kind: 'fact', tone, x: t.x, y: t.y, say, text, named: e });
  tryReport(t);
  return true;
};
const RI_GONE = { id: 'ri', topic: 'st', v: 'Gone' };
const thenHome = (t, k) =>
  (t.tasks = t.drive ? [k] : [k, ...(t.tasks.length > 1 ? t.tasks.slice(1) : [t.rally ? { kind: 'move', ...t.rally } : { kind: 'return', how: k.how }])]);
const atPlace = (k, id, r = NAMED.spot) => dist(k, PLACE[id]) < r;
// Which place an order was meant for
const placeOf = k => (placeNear(k, NAMED.spot) || {}).id;
// Getting in and out of a guarded building unseen. On foot the player has done that already. 'wait', 'in' or 'seen'
function sneakIn(t, k, dt, at, mins, extra) {
  if (t.drive) {
    if (dist(t, at) > NAMED.plans.near) return 'far';
    return (k.w = (k.w || 0) + dt) < 2 ? 'wait' : 'in';
  }
  if (!k.close) {
    if (isNight()) {
      k.close = true;
      k.there = false;
    }
    return 'wait';
  }
  if ((k.w = (k.w || 0) + dt) < mins) return 'wait';
  const O = NAMED.plans.odds,
    rep = G.reports.some(r => dist(r, at) < 500) || t.obs.some(o => o.report && dist(o.report, at) < 500);
  return own(() => R()) < O.base + extra + (rep ? O.report : 0) + (has(t, 'scout') ? O.scout : 0) - Math.max(0, t.people.length - 2) * O.each ? 'in' : 'seen';
}
function sneakFails(t, k, at) {
  heat(at, 45);
  bheat(at, 45);
  alertUp(ENEMY.up.seen);
  observe(t, {
    kind: 'fact',
    tone: 'bad',
    x: at.x,
    y: at.y,
    say: 'SEEN AT',
    text: 'A sentry saw us before we were inside. We got nothing, and they know we were there.',
  });
  thenHome(t, k);
  const p = G.patrols.filter(q => !q.out && !q.fight && !isBusy(q)).sort((a, b) => dist(a, at) - dist(b, at))[0];
  if (p && dist(p, at) < 1800) {
    t.tasks.shift();
    startHunt(p, t);
    tryReport(t);
    return false;
  }
  own(() => {
    hurt(t, 0.35);
    dispatch(at, 600, 'search', 12);
  });
  tryReport(t);
  return true;
}
// A short fight from cover against a few guards. 'win', 'lost', or 'gone' when nobody is left to tell of it
function springOn(t, n, at) {
  return own(() => {
    const us = strength(alive(t)) * ODDS.ambush,
      foe = foeStrength(n),
      win = R() < Math.min(0.95, (us / (us + foe)) * 1.25),
      name = t.id;
    heat(t, 25);
    bheat(t, 25);
    alertUp(ENEMY.up.seen);
    casualties(t, (foe / (foe + us)) * (win ? 0.45 : 0.8));
    if (win) fameUp(alive(t), n * FOLK.fame.kill);
    dispatch(at, 300, 'search', rr(8, 25));
    if (!endGroup(t)) return win ? 'win' : 'lost';
    log('bad', `${name} has not come back on the air.`, t.rep);
    G.known.lost = G.known.lost || [];
    G.known.lost.push({ id: name, x: t.rep.x, y: t.rep.y, t: G.t });
    return 'gone';
  });
}
const waited = (t, k, dt, most = NAMED.waits) => (k.w = (k.w || 0) + dt) > most;

Object.assign(GOAL_TASK, {
  jask(t, k) {
    const o = G.towns.find(q => atPlace(k, q.id));
    if (!o) return say_(t, 'warn', 'Nobody lives here to ask.');
    if (t.work < NAMED.ask.mins && !t.drive) return false;
    if (!o.ally) return say_(t, 'warn', `Nobody in ${PLACE[o.id].name} knows us yet. We have to meet them first.`);
    if (o.asked === day()) return say_(t, 'warn', 'We have asked here today. They have nothing more to say.');
    const n = t.obs.length;
    askNamed(t, o);
    const job = own(() => offerJob(o, t));
    if (t.obs.length === n)
      say_(
        t,
        'info',
        pick(['They look at the floor. Not today.', 'Nobody here knows more than we do.', 'They have heard of him. They will not say more.']),
        undefined,
        'NO NEWS AT',
      );
    if (!job && o.trust < 25 && own(() => R()) < NAMED.ask.talk) {
      own(() => dispatch(PLACE[o.id], 250, 'search', rr(30, 120)));
      truth(`Someone in ${PLACE[o.id].name} told the soldiers what ${t.id} had been asking.`);
    }
    tryReport(t);
    return true;
  },
  jplans(t, k, dt) {
    const me = G.named.ri,
      at = PLACE.TRUCKSTOP;
    if (!atPlace(k, me.stay, 400))
      return t.work < 60 && !t.drive
        ? false
        : say_(t, 'warn', `No officer has ever slept at ${locName(k)}. Somebody was wrong.`, notSo('ri', 'stay', placeOf(k)));
    if (me.st === 'dead') return say_(t, 'warn', 'His room has been cleared out.', RI_GONE);
    const r = sneakIn(t, k, dt, at, NAMED.plans.mins, unitFor('ri').mode !== 'in' ? NAMED.plans.odds.away : 0);
    if (r === 'wait') return false;
    if (r === 'far') return say_(t, 'warn', 'His desk is in the inspection building. We have to get to it.');
    if (r === 'seen') {
      const m = me.trip;
      me.trip = own(newTrip);
      if (m !== me.trip) me.wary = true;
      return sneakFails(t, k, at);
    }
    const noticed = !t.drive && own(() => R()) < NAMED.plans.missed;
    stealPlans(t, noticed);
    if (!t.drive) thenHome(t, k);
    return true;
  },
  jcar(t, k, dt) {
    const u = unitFor('ri'),
      me = G.named.ri;
    if (me.st === 'dead') return say_(t, 'warn', 'Nobody drives him any more. He is gone.', RI_GONE);
    if (['go', 'home'].includes(u.mode) && dist(u, t) < NAMED.car.near) {
      const r = springOn(t, u.guards, t);
      if (r === 'gone') return true;
      if (r === 'win') {
        riGone(t, 'was killed in his car');
        G.trucks.push(own(() => Object.assign(newTruck(roadNear(t, 200) || t), { known: true })));
      } else {
        me.trip = own(newTrip);
        me.wary = true;
        say_(
          t,
          'bad',
          'We hit the car, but they drove through us. He is alive, and he will not come this way again.',
          notSo('ri', 'trip', believed('ri', 'trip', t)?.v),
          'IT WENT WRONG AT',
        );
      }
      thenHome(t, k);
      tryReport(t);
      return true;
    }
    if (!waited(t, k, dt)) return false;
    const b = believed('ri', 'trip', t);
    return say_(
      t,
      'warn',
      'Three days, and no officer’s car has come by. What we heard was wrong, or he has changed his ways.',
      b ? notSo('ri', 'trip', b.v) : undefined,
    );
  },
  jstash(t, k) {
    const N = G.named,
      u = unitFor('pak');
    if (unitOut(u) && dist(u, t) < 400) return false; // not while he is there
    if (t.work < 50 && !t.drive) return false;
    if (!atPlace(k, N.pak.stash))
      return say_(t, 'warn', `We have turned over every board at ${locName(k)}. Nobody has hidden anything here.`, notSo('pak', 'stash', placeOf(k)));
    if (N.items.loot !== N.pak.stash) return say_(t, 'warn', 'This was the place, and it is empty.');
    takeItem(t, 'loot', `Found it under the floor: ${ITEM.loot}, most with names from ${PLACE[N.pak.town].name}. It belongs back there.`);
    tryReport(t);
    return true;
  },
  jcatch: (t, k, dt) => takePak(t, k, dt, true),
  jquiet: (t, k, dt) => takePak(t, k, dt, false),
  jgive(t, k) {
    const o = G.towns.find(q => atPlace(k, q.id));
    if (!carriesItem(t, 'loot')) return say_(t, 'warn', 'We do not have the stolen things with us.');
    if (!o) return say_(t, 'warn', 'Nobody lives here to give it back to.');
    if (t.work < 30 && !t.drive) return false;
    const right = o.id === G.named.pak.town;
    G.named.items.loot = 'given';
    o.ally = true;
    trustUp(o, right ? NAMED.loot.trust : NAMED.loot.other);
    if (right) o.pool++;
    observe(t, townNews(o));
    return say_(
      t,
      'good',
      right
        ? 'We laid it all out on a table in the church hall. Nobody spoke for a long time. They will not forget this.'
        : `Some of it was theirs. The rest is from ${PLACE[G.named.pak.town].name}, and they will see that it gets there.`,
      undefined,
      'GAVE IT BACK AT',
    );
  },
  jbuy(t, k, dt) {
    const u = unitFor('voss'),
      B = NAMED.buy,
      c = t.carry;
    if (!living('voss')) return say_(t, 'warn', 'Nobody comes here to sell any more.', { id: 'voss', topic: 'st', v: 'Gone' });
    if (u.mode !== 'stay' || dist(u, t) > 400) {
      if (!waited(t, k, dt, NAMED.buy.waits)) return false;
      return say_(t, 'warn', 'Nobody has come to sell anything.', atPlace(k, G.named.voss.deal) ? undefined : notSo('voss', 'deal', placeOf(k)));
    }
    let n = 0;
    while (n < B.lots && roomFor(t, 'food') >= B.food + B.meds && (c.batt >= B.for.batt || c.ammo >= B.for.ammo)) {
      if (c.ammo >= B.for.ammo) c.ammo -= B.for.ammo;
      else c.batt -= B.for.batt;
      c.meds += B.meds;
      c.food += B.food;
      n++;
    }
    if (!n)
      return say_(
        t,
        'warn',
        roomFor(t, 'food') < B.food + B.meds ? 'He was there, but our packs are full.' : 'He wants batteries or ammunition, and we have none to spare.',
        sawIt('voss', 'look', 'deal'),
      );
    if (!G.named.voss.bent && own(() => R()) < B.sold) {
      fameUp(alive(t), B.fame, true);
      own(() => dispatch(t, 350, 'search', rr(15, 50)));
      truth(`${NAMED.people.voss.short} took your trade, and then sold ${t.id} to the soldiers.`);
    }
    return say_(
      t,
      'good',
      `He counted twice and smiled once. We have ${n * B.meds} medicine and ${n * B.food} food out of UN boxes.`,
      sawIt('voss', 'look', 'deal'),
      'TRADE DONE AT',
    );
  },
  jledger(t, k) {
    const N = G.named,
      u = unitFor('voss');
    if (unitOut(u) && dist(u, t) < 400) return false;
    if (t.work < NAMED.ledger && !t.drive) return false;
    if (!atPlace(k, N.voss.deal)) return say_(t, 'warn', `Nobody trades at ${locName(k)}. There is nothing here but dust.`, notSo('voss', 'deal', placeOf(k)));
    if (N.items.ledger !== 'deal') return say_(t, 'warn', 'The ledger is gone.');
    takeItem(
      t,
      'ledger',
      'Behind a loose panel: a ledger. Every box that never arrived, who paid for it, and a list of names with the price the soldiers gave.',
    );
    tryReport(t);
    return true;
  },
  jtruck(t, k, dt) {
    const u = unitFor('truck'),
      j = G.named.job;
    if (!j || j.kind !== 'truck') return say_(t, 'warn', 'The truck has already gone by.');
    if (u.mode !== 'go' || dist(u, t) > NAMED.car.near) return waited(t, k, dt) ? say_(t, 'warn', 'No truck has come by.') : false;
    const r = springOn(t, u.guards, t);
    if (r === 'gone') return (jobOver(null, false, 'The supply truck got through.'), true);
    if (r === 'win') {
      const tr = own(() => newTruck(roadNear(t, 200) || t));
      Object.assign(tr, { known: true, cargo: { food: 10, meds: 3, batt: 3, ammo: 4 } });
      jobOver(
        t,
        true,
        `The truck is ours, with food, medicine, batteries and ammunition in it. ${PLACE[j.town].name} will hear of it. Take it before they come looking.`,
      );
      boardTruck(t, tr);
    } else jobOver(t, false, 'They drove through us. The truck is gone.');
    thenHome(t, k);
    return true;
  },
  jfamily(t, k) {
    const j = G.named.job;
    if (!j || j.kind !== 'family' || j.moving) return say_(t, 'warn', 'There is no family here for us to take.');
    if (!isNight() || t.work < NAMED.jobs.family.mins) return false;
    j.moving = true;
    t.guests = { n: j.n, to: j.to };
    say_(
      t,
      'good',
      `We have the family, ${j.n} of them, and what they can carry. We walk them to ${PLACE[j.to].name}. They are slow, and they will run if soldiers come.`,
      undefined,
      'FAMILY WITH US AT',
    );
    if (!t.drive) t.tasks = [k, { kind: 'jsafe', x: PLACE[j.to].x, y: PLACE[j.to].y, how: 'hidden' }, ...t.tasks.slice(1)];
    return true;
  },
  jsafe(t, k) {
    if (!t.guests) return true;
    if (!atPlace(k, t.guests.to)) return say_(t, 'warn', 'The family does not want to stay here.');
    const o = townOf(t.guests.to);
    t.guests = null;
    o.ally = true;
    trustUp(o, NAMED.jobs.family.trust);
    o.pool++;
    observe(t, townNews(o));
    jobOver(t, true, `The family is safe at ${PLACE[o.id].name}. Somebody there had kept a stove going for them.`);
    return true;
  },
  jbook(t, k, dt) {
    const j = G.named.job,
      at = SIGNS.GUARDED;
    if (!j || j.kind !== 'book') return say_(t, 'warn', 'The codebook is no longer here.');
    const r = sneakIn(t, k, dt, at, NAMED.jobs.book.mins, NAMED.plans.odds.book);
    if (r === 'wait') return false;
    if (r === 'far') return say_(t, 'warn', 'It is in the post office. We have to get to it.');
    if (r === 'seen') return sneakFails(t, k, at);
    own(() =>
      observe(t, {
        kind: 'fact',
        tone: 'good',
        x: t.x,
        y: t.y,
        say: 'HAVE THE BOOK AT',
        key_: enemyKey().id,
        text: 'We copied their codebook, and put it back as it lay.',
      }),
    );
    jobOver(t, true, 'Nobody at the post office will ever know we were there.');
    if (!t.drive) thenHome(t, k);
    return true;
  },
});
function stealPlans(t, noticed) {
  const me = G.named.ri;
  if (me.took === me.trip + day()) return null;
  me.took = me.trip + day();
  if (noticed) {
    G.en.rekey = G.t + own(() => rr(...ONAIR.rekey));
    me.trip = own(newTrip);
  }
  for (const p of G.posts) if (!G.known.posts.some(q => q.id === p.id)) observe(t, { kind: 'post', id: p.id, x: p.x, y: p.y });
  const text = `We have been through the desk of ${NAMED.people.ri.name}: his keys, his posts and where he is driven. Asheville wants the people with the radio alive, and a quiet valley before the snow.${noticed ? ' We were in a hurry. He may see that his papers have moved.' : ' Nothing looks touched.'}`;
  tellNamed(t, [...sawIt('ri', 'name', 'stay'), ...(noticed ? [] : sawIt('ri', 'trip')), { id: 'ri', topic: 'plans', noticed }], text);
  tryReport(t);
  return text;
}
function takePak(t, k, dt, talk) {
  const me = G.named.pak,
    u = unitFor('pak'),
    O = NAMED.grab;
  if (!living('pak')) return say_(t, 'warn', 'Nobody comes here any more. He is dead.', { id: 'pak', topic: 'st', v: 'Dead' });
  if (me.talks) return say_(t, 'warn', 'He is ours already.');
  if (u.mode !== 'stay' || dist(u, t) > 400) {
    if (!waited(t, k, dt)) return false;
    return say_(t, 'warn', 'Three nights, and nobody has come.', atPlace(k, me.stash) ? undefined : notSo('pak', 'stash', placeOf(k)));
  }
  if ((k.near = (k.near || 0) + dt) < 15) return false;
  const ch = Math.min(O.most, O.base + (has(t, 'soldier') || has(t, 'police officer') ? O.strong : 0) + (t.people.length - 1) * O.each);
  if (own(() => R()) < ch) {
    talk ? pakTalks(t) : pakGone(t, 'was killed at his hiding place, without a sound');
    hideUnit(u);
    if (G.named.items.loot === me.stash && atPlace(k, me.stash))
      takeItem(t, 'loot', `His sack was with him: ${ITEM.loot}, most with names from ${PLACE[me.town].name}. It belongs back there.`);
  } else {
    // he gets away with his sack, and finds another place
    const old = me.stash;
    hideUnit(u);
    own(() => {
      me.stash = pick(NAMED.stash.at.filter(q => q !== old && q !== G.named.voss.deal));
      if (G.named.items.loot === old) G.named.items.loot = me.stash;
      me.shy = G.t + 2880;
      hurt(t, 0.1);
      dispatch(t, 300, 'search', rr(10, 30));
    });
    say_(t, 'bad', 'He heard us, fired and ran. He took the sack with him, and he will not come back here.', notSo('pak', 'stash', old), 'HE GOT AWAY AT');
  }
  thenHome(t, k);
  tryReport(t);
  return true;
}

// ---------- What to offer the player, from what they have been told ----------
// Every mission they know of: { id, who, x, y, text, hint, orders: [[order, name, hint]] }
function jobsKnown() {
  const L = [],
    K = id => (knownOf(id) && !knownOf(id).st ? id : null),
    sure = b => (b.sure ? '' : ' Only one source says so.'),
    add = (id, who, at, text, hint, orders) => L.push({ id, who, x: at.x, y: at.y, text, hint, orders });
  if (!G.named) return L;
  if (K('ri')) {
    const a = believed('ri', 'stay'),
      b = believed('ri', 'trip'),
      who = midName('ri');
    if (a && !G.known.named.ri.open)
      add('plans', 'ri', PLACE[a.v], `Steal the papers of ${who}`, `They wait for dark.${sure(a)}`, [
        ['job:plans', 'Steal his papers', `His codes, his posts and where he goes. Waits for dark. Watch the place first, and send two at most.${sure(a)}`],
      ]);
    if (b) {
      const q = tripOfRi(b.v),
        n = nextTrip(b.v),
        when = `Next on day ${n}, leaving the truck stop around ${hourWord(q.h)}`;
      add('car', 'ri', roadSpot(q.to), `Stop the car of ${who}`, `${when}.${sure(b)}`, [
        [
          'job:car',
          'Lie in wait for his car',
          `${when}, with guards. If he dies, somebody worse may follow. On foot, wait for him at ${PLACE[q.to].name} instead.${sure(b)}`,
        ],
      ]);
    }
  }
  if (K('pak') || (knownOf('pak') && G.named.items.loot === 'camp')) {
    const a = K('pak') && believed('pak', 'stash'),
      town = believed('pak', 'town'),
      held = G.named.items.loot === 'camp' || (G.named.items.loot[0] === '@' && (knownOf('pak').ev.stash || []).some(e => e.src === 'seen'));
    if (a)
      add('stash', 'pak', PLACE[a.v], `Find what ${midName('pak')} has hidden`, `He is there after nine, every other night.${sure(a)}`, [
        ...(held || G.named.items.loot === 'given' ? [] : [['job:stash', 'Look for what he stole', `An hour, while he is away.${sure(a)}`]]),
        ['job:catch', 'Catch him alone and make him talk', `He could tell us where the patrols are every morning, until they find out.${sure(a)}`],
        ['job:quiet', 'Kill him quietly', `The robbing stops. His patrol may take it out on the town.${sure(a)}`],
      ]);
    if (held && town)
      add('give', 'pak', PLACE[town.v], 'Bring back what was stolen', `${PLACE[town.v].name} would not forget it`, [
        ['job:give', 'Give back what was stolen', 'It was taken from these homes'],
      ]);
  }
  if (K('voss')) {
    const a = believed('voss', 'deal'),
      s = believed('voss', 'sells'),
      have = ['camp', 'kept'].includes(G.named.items.ledger);
    if (a)
      add('deal', 'voss', PLACE[a.v], `Deal with ${midName('voss')}`, `He is there on the evening after the UN comes.${sure(a)}`, [
        [
          'job:buy',
          'Buy medicine from him',
          `Two medicine and three food for a battery or two ammunition. Bring them. ${s && s.v === NAMED.sells[0] ? 'He sells names too, and may sell ours' : 'We do not know who else he talks to'}.${sure(a)}`,
        ],
        ...(have ? [] : [['job:ledger', 'Look for his ledger', `While he is away. With it we could ruin him, or own him.${sure(a)}`]]),
      ]);
  }
  const j = G.known.job;
  if (j && G.t < j.due + 1440) {
    const o = {
        truck: ['Stop a supply truck', 'Lie in wait for the truck'],
        family: ['Walk a family out by night', 'Fetch the family'],
        book: ['Copy a codebook', 'Copy their codebook'],
      }[j.kind],
      left = Math.max(0, Math.round((j.due - G.t) / 60)),
      hint = j.kind === 'truck' ? `Day ${j.d}, around ${hourWord(j.h)}` : `${left} hours left`,
      w = G.teams.some(t => t.guests);
    if (w)
      add('safe', null, PLACE[j.to], 'Bring the family to safety', `${PLACE[j.to].name} will take them in`, [
        ['job:safe', 'Leave the family here', 'They will be taken in'],
      ]);
    else
      add(j.kind, null, j, o[0], hint, [
        [
          'job:' + j.kind,
          o[1],
          `${j.kind === 'family' ? 'They go by night, and slowly' : j.kind === 'book' ? 'Waits for dark. Two at most' : `${NAMED.jobs.truck.guards} guards`}. ${hint}`,
        ],
      ]);
  }
  return L;
}
const jobsAt = (p, r = NAMED.spot) => jobsKnown().filter(j => dist(j, p) < r),
  jobOrders = (p, r) => jobsAt(p, r).flatMap(j => j.orders),
  jobAt = o => jobsKnown().find(j => j.orders.some(q => q[0] === o));

// ---------- On foot, by hand ----------
// The desk in the inspection building is his. Null when there is nothing more in it
function deskOfRi(t) {
  return living('ri') ? stealPlans(t, false) : null;
}
const caughtWords = id =>
  id === 'pak'
    ? `He cannot stop talking. ${NAMED.people.pak.name}, and he will leave word of the patrols every morning if nobody hears what he took. You let him run.`
    : id === 'ri'
      ? `${NAMED.people.ri.name}, and his briefcase. He will not command anything again.`
      : `${NAMED.people.voss.name}. His hands shake while you read his ledger.`;
