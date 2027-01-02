// What becomes of a group that loses the one of the six who led it, and groups that are captured and go on answering. Rules only, no screen.
// Loaded after raidplan.js and ridge.js, in the same script as the rule files, none of which it changes.
// A group whose commander is lost carries on, breaks up, or goes silent. A silent one calls days later on the old code, and you have to
// work out whether it is really them: soldiers who found them may be calling instead.
// A group that was wiped out with someone taken alive may go on "answering": that is the enemy. Camp is told nothing. What gives them
// away is small: a wrong greeting, a call at an odd hour, reports that do not match what your own people see.
// True: g.silent, g.turned, G.hail.real. No screen may read these. Believed: g.rep as before, G.known.calls[id] (the last calls), G.hail
// without real.
//   nameSecond(id, person)       who takes over if the one of yours who leads them falls
//   hailAsk(what)                'hi', 'name' or 'listen': tests the voice. Returns { ok, text }
//   hailAnswer(a, at)            'code' gives them today's code, 'meet' names a place, 'no' sends them away
//   groupTest(id, what)          the same tests for a group that is on the air
//   groupDoubt(id, on)           stop trusting the voice on their radio, or trust it again
//   callsOf(id), hailOf(g)       their last calls, and the greeting that was agreed
const FATE = {
  on: true,
  hard: 0.3, // part of the group lost that is a hard blow
  low: 30, // trust below which nobody carries on without a second in command
  comes: { chance: 0.35, most: 3, after: [480, 1500] }, // of a group that breaks up, who walks to your camp
  silent: { days: [3, 7], real: 0.68, taken: 0.45, again: 2880, tries: 10 }, // real: how often it is really them. taken: the same if someone who led them was taken alive
  hail: { mins: 240, asks: 2 },
  code: 8, // trust when you believed them, and were right
  turned: { chance: 0.65, rest: 0.3, hi: 0.35, name: 0.3, odd: 0.35, lure: [1200, 2600], days: 12, slip: 0.04, guess: 0.6 },
  test: 360, // minutes between two questions to the same group
  doubt: -12,
};
const HAILS = [
  ['Creek is up', 'the creek'],
  ['Coffee is on', 'the coffee'],
  ['Mules are fed', 'the mules'],
  ['Snow on the bald', 'the snow'],
  ['Kettle is singing', 'the kettle'],
  ['Dogs are quiet', 'the dogs'],
  ['Gate is shut', 'the gate'],
  ['Corn is in', 'the corn'],
];
Object.assign(GROUP_JOBS, { lie: ['Lying low at', 'LIE LOW AT'], await: ['Waiting for us at', 'MEET US AT'] });
Object.assign(GROUP_DO, {
  lie: g => !g.silent,
  await: (g, k) => g.work > 1440 || !g.silent,
});
const hailOf = g => g.hi || (g.hi = HAILS[Math.floor(planHash(G.seed, g.id, 'hi') * HAILS.length)][0]),
  callsOf = id => (G.known.calls || {})[id] || [],
  hailWrong = g => HAILS.map(h => h[0]).filter(h => h !== hailOf(g))[Math.floor(R() * (HAILS.length - 1))],
  // groups as camp believes them to be, those that are no more included
  groupsKnown = () => G.groups.filter(g => g.told && !g.rep.over),
  hailCan = tu => campRadio() && tu.key === G.key;
function callNote(g, hi, at, note, odd) {
  const K = (G.known.calls = G.known.calls || {}),
    L = (K[g.id] = K[g.id] || []);
  L.push({ t: G.t, hi, x: at.x, y: at.y, note, odd: odd ? 1 : 0 });
  while (L.length > 8) L.shift();
}

// ---------- The one who led them is gone ----------
function nameSecond(id, who) {
  const g = grpOf(id),
    t = g && ledBy(g),
    p = P(who);
  if (!g || g.over || !t) return { ok: false, why: 'None of the six leads that group.' };
  if (!g.people.includes(who) || !p || p.st !== 'ok') return { ok: false, why: 'That has to be someone of the group.' };
  if (!atCamp(t) && !teamPath(t)) return { ok: false, why: `We cannot reach ${first(leads(t)[0].id)} now.` };
  g.second = who;
  log('info', `${p.name} is second in command of the ${g.name}. If ${first(leads(t)[0].id)} falls, they know whom to follow.`);
  return { ok: true };
}
// How likely each of the three is. Nobody tells you the numbers
function fateOdds(g) {
  const B = bondOf(g),
    L = members(g),
    hard = clamp(1 - L.length / (g.n0 || L.length || 1), 0, 1),
    mood = L.length ? L.reduce((s, p) => s + (p.mood ?? 65), 0) / L.length : 50,
    second = L.some(p => p.id === g.second),
    on = B.trust < FATE.low && !second ? 0 : 0.18 + (second ? 0.55 : 0) + (B.trust - 50) * 0.008,
    silent = hard >= FATE.hard ? 0.25 + hard * 0.6 + (B.trust - 40) * 0.006 : 0.1,
    off = 0.15 + Math.max(0, 50 - B.trust) * 0.014 + Math.max(0, 50 - mood) * 0.014,
    all = [Math.max(0, on), Math.max(0.02, silent), Math.max(0.02, off)],
    sum = all.reduce((a, b) => a + b);
  return { on: all[0] / sum, silent: all[1] / sum, off: all[2] / sum };
}
function fateOf(g, t) {
  const who = first(g.led || g.rep.led || g.leader),
    where = locName(t),
    lost = P(g.led || g.rep.led),
    O = fateOdds(g),
    v = R();
  groupFree(g, t);
  Object.assign(g.rep, { led: null, note: `Not heard from since ${who} was lost` });
  if (members(g).length < 2) return void groupCheck(g);
  if (v < O.on) {
    const s = members(g).find(p => p.id === g.second);
    g.leader = s ? s.id : g.people.includes(g.leader) ? g.leader : g.people[0];
    if (!s) g.skill *= 0.85;
    g.second = null;
    bondUp(g, s ? 3 : 0);
    gnote(g, {
      kind: 'fact',
      tone: 'warn',
      text: `${who} is gone. ${s ? `${first(s.id)} has taken over, as it was agreed` : `${first(g.leader)} leads us now`}. We carry on.`,
    });
    return void truth(`The ${g.name} lost ${who} near ${where}, and carried on under ${P(g.leader).name}.`);
  }
  if (v < O.on + O.off) return fateOff(g, who, where);
  // off the air, and into the woods
  const q = hidePoint(groupHome(g), g),
    at = dist(q, groupHome(g)) > 250 ? q : shedPoint(g, { id: g.town }) || q;
  g.silent = {
    t: G.t,
    key: g.key,
    due: G.t + rr(...FATE.silent.days) * 1440,
    real: R() < (lost && lost.st === 'captured' ? FATE.silent.taken : FATE.silent.real),
    who,
    sop: { ...g.sop },
    tries: 0,
    x: at.x,
    y: at.y,
  };
  g.sop = { ...g.sop, radio: 'silent' };
  g.leader = (members(g).find(p => p.id === g.second) || members(g)[0]).id;
  groupTake(g, { kind: 'lie', x: at.x, y: at.y });
  truth(`The ${g.name} lost ${who} near ${where}, and went silent.`);
}
function fateOff(g, who, where) {
  const L = members(g),
    o = townOf(g.town),
    C = FATE.comes,
    go = L.filter(() => R() < C.chance).slice(0, C.most);
  for (const p of L) {
    p.st = 'home';
    if (!go.includes(p) && o) o.pool++;
  }
  if (o) trustUp(o, -4);
  // those who walked with one of the six know the way
  if (go.length) (G.comers = G.comers || []).push({ ids: go.map(p => p.id), due: G.t + rr(...C.after), g: g.id, who });
  groupOver(g, `it broke up after ${who} was lost near ${where}`);
}
function comersStep() {
  for (const c of (G.comers || []).slice()) {
    if (G.t < c.due || isNight()) continue;
    const g = grpOf(c.g),
      came = [];
    for (const i of c.ids) {
      const p = P(i),
        t = campTeams().find(q => leads(q).length && room(q) > 0);
      if (!p || !t) continue;
      Object.assign(p, { st: 'ok', group: null });
      t.people.push(i);
      came.push(p.name);
    }
    if (!came.length && G.t - c.due < 2880) continue; // nobody at camp who could lead them: they wait in the woods
    G.comers = G.comers.filter(q => q !== c);
    if (!came.length) {
      const o = g && townOf(g.town);
      if (o) o.pool += c.ids.length;
      continue;
    }
    if (g && g.told) groupHeard(groupSeenBy(g, { ...groupHome(g), n: 0, over: g.over ? g.over.why : 'it broke up' }), g, G.t);
    log(
      'good',
      `${listOf(came)} of the ${g.name} came walking up to us. The group broke up after ${c.who} was lost. ${came.length > 1 ? 'They want' : 'They still want'} to go on fighting.`,
      G.camp,
    );
  }
}

// ---------- Silent, and then a voice ----------
function silentStep(g) {
  const s = g.silent;
  if ((g.met || 0) > s.t) return silentEnd(g); // one of yours stood before them
  if (!g.task || !['lie', 'await'].includes(g.task.kind)) groupTake(g, { kind: 'lie', x: s.x, y: s.y });
  if (G.hail || G.call || G.t < s.due) return;
  if (!campRadio()) return;
  // from somewhere that reaches camp: theirs, or a hill near the soldiers who have their radio
  const post = pick(G.posts.filter(q => !(q.down > G.t))) || PLACE[GOALS.stop];
  let at = null;
  for (let i = 0; i < 14 && !at; i++) {
    const c = s.real ? g : post,
      a = R() * 6.283,
      r = rr(0, s.real ? 700 : 400),
      q = { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r };
    if (inMap(q) && !wetAt(q.x, q.y) && commPath(node.camp(), callNode(q), 0)) at = q;
  }
  if (!at) {
    s.due = G.t + 180;
    if (++s.tries > FATE.silent.tries) silentEnd(g); // they come home by themselves, and someone may find them there
    return;
  }
  const lead_ = first(g.leader);
  if (!s.real) {
    // soldiers found them days ago
    for (const p of members(g)) p.st = 'taken';
    g.people = [];
    g.took = 1;
    groupOver(g, 'soldiers found their camp in the woods');
    g.silent = null;
  }
  G.hail = { g: g.id, real: s.real, who: s.who, name: lead_, x: at.x, y: at.y, sx: g.x, sy: g.y, until: G.t + FATE.hail.mins, asked: [], said: [] };
  log(
    'warn',
    `A voice on ${s.key === G.key ? 'our code' : 'a code we no longer use'}, after ${Math.round((G.t - s.t) / 1440)} days: "This is the ${g.name}. ${s.who} is dead and we went to ground. ${lead_} leads us now. What do we do?" It may be them.`,
    groupHome(g),
  );
}
function silentEnd(g) {
  const s = g.silent;
  g.silent = null;
  if (!s || g.over) return;
  g.sop = { ...s.sop };
  g.rep.sop = { ...s.sop };
  if (!g.task || g.task.kind !== 'home') groupTake(g, { ...groupHome(g), kind: 'home' });
  truth(`The ${g.name} was back, under ${P(g.leader).name}.`);
}
// What a test of a voice brings. real: whether it is them. knows: what the soldiers got out of whoever they took
function voiceTest(g, what, real, knows, src, says) {
  const v = R();
  // a wrong answer sounds the same from tired friends and from soldiers
  if (what === 'hi') {
    const right = real ? v > FATE.turned.slip * 2 : knows.hi;
    return right
      ? `"${hailOf(g)}." That is what was agreed.`
      : `"${hailWrong(g)}. ${pick(['It has been a long week.', 'Or was it something else?', 'Does it matter now?'])}" That is not what was agreed.`;
  }
  if (what === 'name') {
    const who = P(g.raised) || G.people.find(core),
      right = real ? v > FATE.turned.slip * 2 : knows.name,
      ask = `We asked what ${first(who.id)} brought them the first time.`;
    return right
      ? `${ask} They had it right, down to the rope around the box.`
      : `${ask} ${pick(['"Whoever knew that is not here any more."', 'A long wait, and then: "We have no time for this."'])}`;
  }
  const d1 = compass(G.camp, says),
    d2 = compass(G.camp, src);
  if (v < (G.camp.scanner ? 0.08 : 0.35)) return 'They were not on the air long enough to tell where it came from.';
  return `They say they are near ${locName(says)}, which is to the ${d1} of us. The signal comes from the ${d2}.`;
}
function hailAsk(what) {
  const c = G.hail;
  if (!c) return { ok: false, why: 'Nobody is calling.' };
  if (!campRadio()) return { ok: false, why: 'Nobody is at the radio.' };
  if (c.asked.includes(what)) return { ok: false, why: 'We have asked that.' };
  if (c.asked.length >= FATE.hail.asks) return { ok: false, why: '"Enough questions. Yes or no?" They want an answer.' };
  c.asked.push(what);
  const g = grpOf(c.g),
    K = c.knows || (c.knows = grp(() => ({ hi: R() < FATE.turned.hi, name: R() < FATE.turned.name }))),
    text = grp(() => voiceTest(g, what, c.real, K, c, { x: c.sx, y: c.sy }));
  c.said.push(text);
  log('radio', text);
  return { ok: true, text };
}
// Where you could meet them: near their town, and never near camp
function hailAnswer(a, at) {
  const c = G.hail;
  if (!c) return { ok: false, why: 'Nobody is calling.' };
  if (a !== 'no' && !campRadio()) return { ok: false, why: 'Nobody is at the radio.' };
  const g = grpOf(c.g);
  if (a === 'meet') {
    at = at || groupHome(g);
    if (dist(at, G.camp) < 600) return { ok: false, why: 'Too close to home. We do not know yet who that is.' };
  }
  G.hail = null;
  grp(() => {
    if (a === 'code') {
      log('radio', `Gave ${c.name} today's code.`);
      if (c.real) {
        Object.assign(g, { key: G.key, sched: [...G.sched] });
        bondUp(g, FATE.code);
        silentEnd(g);
        groupNow(g);
      } else {
        turnGroup(g, G.key, G.sched, c.knows);
        fakeHeard(g, 'At home');
      }
    } else if (a === 'meet') {
      log('radio', `Told ${c.name} to wait for us near ${locName(at)}. Someone should be there first, and watch.`, at);
      if (c.real) {
        groupTake(g, { kind: 'await', x: at.x, y: at.y });
        g.silent.due = G.t + FATE.silent.again + 1440;
      } else if (dispatch(at, 250, 'ambush', rr(30, 160)))
        truth(`The voice that called itself the ${g.name} was a soldier. A patrol went to wait near ${locName(at)}.`);
    } else hailGone(g, c, true);
  });
  return { ok: true };
}
function hailGone(g, c, said) {
  log('info', said ? `Told the voice to stay off the air.` : `The voice that called itself the ${g.name} has gone.`);
  if (!c.real) return void truth(`The voice that called itself the ${g.name} was a soldier.`);
  bondUp(g, said ? -15 : -6);
  if (said && (g.silent.sent = (g.silent.sent || 0) + 1) > 1) {
    truth(`It was really the ${g.name}. Nobody believed them, and they gave up.`);
    fateOff(g, c.who, locName(g));
    g.silent = null;
  } else {
    g.silent.due = G.t + FATE.silent.again;
    truth(`It was really the ${g.name} that called.`);
  }
}

// ---------- Captured, and still on the air ----------
function turnGroup(g, key, sched, knows) {
  const post = G.posts.filter(q => !(q.down > G.t)).sort((a, b) => dist(a, g) - dist(b, g))[0] || PLACE[GOALS.stop];
  g.turned = {
    t: G.t,
    x: post.x,
    y: post.y,
    key,
    sched: [...(sched || [])],
    hi: R() < FATE.turned.hi,
    name: R() < FATE.turned.name,
    ...knows,
    lure: G.t + rr(...FATE.turned.lure),
  };
  for (const i of [key, ...g.turned.sched]) {
    const k = keyOf(i);
    if (k) k.burned = k.found = true;
  }
  if (G.plan && partsOf(g.id).length && R() < PLAN.leak) G.plan.leak = true;
  truth(`Soldiers had the radio of the ${g.name}, and someone who knew the code. From then on they answered in its name.`);
}
// A word from the soldiers in the group's name. Camp takes it for the real thing
function fakeHeard(g, note, at, odd) {
  const q = at || groupHome(g),
    tu = g.turned;
  groupHeard({ k: 'at', id: g.id, x: q.x, y: q.y, n: g.turned.n || g.rep.n || 5, note, key: G.key, sop: { ...g.rep.sop } }, g, G.t);
  callNote(g, tu.hi || R() < FATE.turned.guess ? hailOf(g) : hailWrong(g), q, note, odd);
}
function turnedStep(g) {
  const tu = g.turned,
    due = lastCheck();
  if (!tu || g.rep.over || G.t - tu.t > FATE.turned.days * 1440) return;
  if (!hailCan(tu) || (g.rep.sop || {}).radio === 'silent') return;
  const fresh = (g.checked || 0) < due;
  if (fresh && g.rep.sop.radio === 'sched') {
    g.checked = due;
    fakeHeard(g, tu.job && G.t < tu.job.t ? tu.job.note : 'At home', tu.job && G.t < tu.job.t ? tu.job : null);
  }
  const h = hour();
  if (h > 1 && h < 5 && tu.night !== day()) {
    tu.night = day();
    if (R() < FATE.turned.odd) {
      fakeHeard(g, 'At home', null, true);
      log(
        'info',
        `The ${g.name} called at ${clock()}, which is not one of its hours. ${pick(['They asked when one of us comes by next.', 'They asked whether we are all well, and where.', 'They wanted to know how many of us there are now.'])}`,
        g.rep,
      );
    }
  }
  if (tu.job && G.t >= tu.job.t) {
    // what was asked for is reported as done, and nothing of it is so
    fakeReport(g, tu.job, tu.job.kind === 'watch' ? 'No soldiers, all quiet. The way is open.' : 'It is done. Nobody was hurt.');
    tu.job = null;
  }
  if (G.t >= tu.lure && h > 8 && h < 20) {
    tu.lure = G.t + rr(...FATE.turned.lure);
    const T = pick([...G.posts.filter(p => !(p.down > G.t)), ...liveHolds()].filter(q => q.guards > 0));
    if (T) {
      fakeReport(g, { x: T.x, y: T.y }, `Only ${Math.min(2, T.guards)} guards here, and they sleep. Somebody should come and take it.`);
      dispatch(T, 300, 'ambush', rr(200, 700));
      truth(`The message about ${locName(T)} came from the soldiers. A patrol was waiting there.`);
    }
  }
}
function fakeReport(g, at, text) {
  fakeHeard(g, 'At home');
  const name = placeNear(at, 200) ? placeNear(at, 200).name : locName(at);
  G.reports.push({ id: G.nextId++, t: G.t, x: at.x, y: at.y, name, rel: 'B', grade: 'B3', team: g.id, text });
  log('good', `${g.name}: Report on ${name}, graded B3. ${text}`, at);
}
// An order that reaches the soldiers
function turnedOrder(g, kind, at, o) {
  const tu = g.turned,
    task = { x: at.x, y: at.y },
    tx = transmit(
      [node.camp()],
      `${groupCall(g)} ${kind === 'sop' ? 'ORDERS' : GROUP_JOBS[kind][1]}${kind === 'home' || kind === 'sop' ? '' : ' ' + locWords(task)}`,
      { key: G.key, method: G.method },
    );
  log('radio', `To the ${g.name}: ${tx.text}. ${tx.sec.toFixed(0)} seconds on the air.`);
  if (kind === 'sop') g.rep.sop = { ...g.rep.sop, ...o.sop };
  else if (kind === 'home') {
    tu.job = null;
    grp(() => fakeHeard(g, 'Going home'));
  } else {
    const note = `${GROUP_JOBS[kind][0]} ${locName(at)}`;
    tu.job = { ...task, kind, note, t: G.t + 420 };
    grp(() => {
      fakeHeard(g, note, task);
      if (dispatch(at, 250, 'ambush', rr(60, 240))) truth(`Your order to the ${g.name} went straight to the soldiers. A patrol went to ${locName(at)}.`);
    });
  }
  return { ok: true, by: 'radio' };
}
// Your own people stand where they say they are
function turnedSeen(g) {
  const r = g.rep,
    tu = g.turned;
  if (!tu || r.over || G.t - r.t > 400 || G.t - (tu.seen || -999) < 480) return;
  const t = G.teams.find(q => leads(q).length && !isIdle(q) && dist(q, r) < 220 && !q.path.length);
  if (!t) return;
  tu.seen = G.t;
  gsay(t, 'warn', `The ${g.name} says it is here, near ${locName(r)}. We are here, and there is nobody. The ashes are days old.`, 'NOBODY AT');
}

// ---------- Testing a group, and no longer trusting it ----------
function groupTest(id, what) {
  const g = grpOf(id),
    tu = g && !g.silent && g.turned;
  if (!g || !g.told || g.rep.over) return { ok: false, why: 'That group is no more.' };
  if (g.rep.led) return { ok: false, why: `${first(g.rep.led)} leads them. There is no need.` };
  if (!(tu ? hailCan(tu) && g.rep.sop.radio !== 'silent' : !g.over && groupLink(g))) return { ok: false, why: 'We cannot reach them by radio.' };
  if (G.t - (g.testT ?? -1e9) < FATE.test) return { ok: false, why: 'We asked them not long ago. Every question is time on the air.' };
  g.testT = G.t;
  if (!tu) bondUp(g, -1);
  const home = groupHome(g),
    text = grp(() => voiceTest(g, what, !tu, tu || {}, tu || (groupAtHome(g) ? home : g), g.rep));
  transmit([node.camp()], `${groupCall(g)} ${what === 'hi' ? 'SAY THE WORD' : what === 'name' ? 'ONE QUESTION' : 'SAY AGAIN'}`, {
    key: G.key,
    method: G.method,
  });
  log('radio', `The ${g.name}: ${text}`);
  return { ok: true, text };
}
function groupDoubt(id, on = true) {
  const g = grpOf(id);
  if (!g || !g.told) return { ok: false, why: 'We know of no such group.' };
  if (on === !!g.rep.doubt) return { ok: false, why: on ? 'We already do not.' : 'We never stopped.' };
  if (on) {
    Object.assign(g.rep, { doubt: G.t, over: 'we no longer trust the voice on their radio' });
    if (g.turned) truth(`The voice of the ${g.name} was a soldier, and nobody listened to it any more.`);
    else if (!g.over) {
      Object.assign(g, { key: null, sched: [] });
      grp(() => bondUp(g, FATE.doubt));
      truth(`It was really the ${g.name} that called. They were cut off.`);
    }
    log('warn', `We no longer answer the ${g.name}. If that was not them, they have our code: start a new one.`);
  } else {
    g.rep.doubt = g.rep.over = null;
    log('info', `We will hear the ${g.name} again. Someone has to take them the code.`);
  }
  return { ok: true };
}

// ---------- Into the rules ----------
if (FATE.on) {
  const lose_ = loseMember,
    over = groupOver,
    seen = groupSeen,
    order_ = groupOrder,
    tick = groupsTick,
    keys = groupKeyDay,
    deliver_ = GOAL_TASK.gdeliver,
    tell = groupTell,
    missed = checkMissed,
    new_ = newGroup;
  // one call in twenty-five of the real ones is not as it was agreed either: people are tired
  const realCall = g => {
    const last = callsOf(g.id).slice(-1)[0];
    if (!last || last.t !== G.t) callNote(g, R() < FATE.turned.slip ? hailWrong(g) : hailOf(g), g, groupDoing(g));
  };
  groupTell = (g, path) => {
    tell(g, path);
    grp(() => realCall(g));
  };
  // camp waits for the calls of a group that is no more like for any other
  checkMissed = (g, due) => {
    const was = g.over;
    g.over = null;
    missed(g, due);
    g.over = was;
  };
  newGroup = (o, c, n, t) => Object.assign(new_(o, c, n, t), { raised: leads(t)[0].id });
  groupsOrphaned = t => grp(() => ledGroups(t).forEach(g => fateOf(g, t)));
  loseMember = (g, p, st) => {
    if (st === 'taken') {
      g.took = (g.took || 0) + 1;
      // what that one can tell them, whatever the others change it to afterwards
      if (g.key !== null) g.knew = { key: g.key, sched: [...g.sched] };
    }
    lose_(g, p, st);
  };
  groupOver = (g, why) => {
    const on = g.took && g.told && !g.rep.over && g.knew && (g.radio || g.had) && g.sop.radio !== 'silent' && !g.silent && !/broke up|went home/.test(why);
    over(g, why);
    if (on && R() < FATE.turned.chance) turnGroup(g, g.knew.key, g.knew.sched);
  };
  // badly hit, with some of them taken: the rest may be rounded up within the hour
  groupSeen = (g, by, who) => {
    const took = g.took || 0,
      r = seen(g, by, who);
    if (!g.over && (g.took || 0) > took && g.people.length <= g.n0 * 0.5 && R() < FATE.turned.rest) {
      for (const p of members(g)) loseMember(g, p, 'taken');
      groupOver(g, `soldiers rounded them up near ${locName(g)}`);
    }
    return r;
  };
  groupKeyDay = () => {
    keys();
    for (const g of G.groups) if (g.turned && g.turned.sched.length) g.turned.key = g.turned.sched.shift();
  };
  groupOrder = (g, kind, at, o = {}) => {
    if (!g.turned || g.rep.over || G.over || o.how === 'runner' || kind === 'find' || !hailCan(g.turned) || g.rep.sop.radio === 'silent')
      return order_(g, kind, at, o);
    return turnedOrder(g, kind, kind === 'home' || !at ? groupHome(g) : at, o);
  };
  GOAL_TASK.gdeliver = (t, k) => {
    const g = grpOf(k.to),
      home = g && groupHome(g);
    // nobody in their town tells a stranger where they hide, but they pass a word on
    if (g && g.silent && !g.over && dist(g, t) >= 380 && dist(t, home) <= 380) {
      if (t.work < 90) return false;
      g.silent.due = Math.min(g.silent.due, G.t + 600);
      say_(
        t,
        'warn',
        `Nobody in ${home.name} has seen the ${g.name} since ${g.silent.who} was lost. They went quiet when we asked. Perhaps the word gets to them.`,
      );
      t.tasks.push({ kind: 'return' });
      return true;
    }
    return deliver_(t, k);
  };
  groupsTick = () => {
    const was = new Map(G.groups.map(g => [g, g.checked || 0]));
    grp(() => G.groups.forEach(g => g.turned && (turnedStep(g), turnedSeen(g))));
    tick();
    grp(() => {
      for (const g of G.groups.slice()) {
        if (!g.over && (g.checked || 0) > was.get(g)) realCall(g);
        if (g.silent && !g.over) silentStep(g);
      }
      if (G.hail && G.t > G.hail.until) {
        const c = G.hail;
        G.hail = null;
        hailGone(grpOf(c.g), c, false);
      }
      comersStep();
    });
  };
}
