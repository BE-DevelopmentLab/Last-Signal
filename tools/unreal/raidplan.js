// Raids that are planned: a meeting with the leaders, a plan over the map, and what becomes of it. Rules only, no screen.
// Loaded after the rule files, in the same script as them. No rule file is changed: groupStep and groupsTick are wrapped here, and
// a group without a plan goes exactly as it did before.
// The player's side is G.plan (one plan at a time). What only the game knows is G.plan.true: how each leader will really keep to it.
// What a group thinks of you is g.bond { trust, team }, 0 to 100; nobody tells you the numbers.
// Chance has the thread of the groups (grp), so that nothing else in the game changes.
//   planCall(target, who, o)     asks leaders to a meeting. planStep and planTick (called by the wrapped functions) do the rest
//   planSet(change)              changes the draft at the meeting; planFill() makes a sensible one
//   planAsk()                    what each leader says to it: yes, no, or yes if something changes
//   planAgree()                  shakes hands on it. planWord('go' | 'off' | 'back') is the code word
//   planShare(share, blame)      the meeting afterwards
//   planAnswer(yes, who)         a leader has called the meeting, with a plan of their own
const PLAN = {
  trust: 0.6, // how much of a town's trust a new group brings to you
  team: 15, // how well you work together at the start
  wait: 480, // minutes everyone waits at the meeting
  after: 360, // and at the rally point when it is over
  place: 20, // minutes before the assault by which everyone is to be in place
  spare: 15, // minutes at the rally point before stepping off
  mark: 180, // how far from the target the assault force waits
  foot: 450, // how far from the target cars are left
  far: { rally: 1000, block: 650, over: [250, 620], after: 1500, divert: 1700 },
  known: 900, // sightings this close to the target count for the plan
  stale: 1440, // minutes after which a sighting is old
  // how well a leader keeps to a plan. Between 0.5 (half of it) and 1 (all of it)
  keep: { careful: 0.72, hothead: 0.6, proud: 0.66, steady: 0.88, trust: 0.004, team: 0.003, told: 0.05, drill: 0.02 },
  noShow: { trust: 35, chance: 0.35 }, // little trust: they may say yes and stay at home
  yes: 45,
  change: 18, // from here to yes they ask for something first
  drill: { most: 6, team: 2 }, // hours of practice, and what one adds to how well you work together
  round: 3, // minutes
  rounds: 14,
  kill: 0.2, // chance a round for each of them that is hit, when both sides are as strong
  hit: 0.075, // the same for yours, in the assault. Others risk a part of it
  risk: { assault: 1, flank: 0.7, over: 0.12, block: 0.1, divert: 0.1 },
  power: { assault: 1, flank: 1, over: 0.55, block: 0, divert: 0 }, // how much of a part counts in the fight for the target
  hard: 1.5, // soldiers behind sandbags are worth more than their number
  noFlank: 1.3, // guards who can all face one way
  noOver: 1.12,
  day: 1.35,
  warned: 1.5, // they knew you were coming
  surprise: 2, // rounds in which they are not ready for you
  fire: [0.05, 0.008], // chance a round of hitting your own with the assault and the flank both in: without areas of fire, and with them
  stood: 90, // minutes after the hour when everyone who still waits comes away
  arc: 0.3, // half of an area of fire, as an angle
  goal: { gen: 0.6, loot: 0.35, free: 0.35, clear: 0 }, // part of the guards left at which it can be done
  help: { after: [14, 34], late: 30, n: [3, 6], near: 3000 }, // soldiers who come to help. late: how much a diversion holds them up
  blow: 0.8, // chance that a blown road stops them
  leave: 0.55, // part of everyone left at which all fall back
  waits: { careful: 60, steady: 150, proud: 100, hothead: 25 }, // minutes past the hour before a leader who hears nothing gives up. A hothead goes in instead
  see: 0.35, // how much a part waiting in cover shows, against one on its own account
  leak: 0.55, // chance that someone taken alive who knew all of it tells them in time
  cars: { least: 1, most: 2, seats: 5, find: [120, 420], got: 0.3, skill: 0.55, lost: 0.12, loud: 1.7 },
  haul: { food: [4, 9], ammo: [4, 9], meds: [1, 3], batt: [1, 3] },
  bond: { won: 8, lost: -5, dead: -4, team: 9, yes: 7, no: -6, came: 3, share: { us: -9, even: 4, them: 10 }, blame: -14, me: 5, wrong: -8, stood: -10 },
  own: { hour: 9, trust: 55, chance: 0.18, wait: 1440, alone: 0.5 }, // when a leader calls the meeting
};
const PLAN_JOBS = {
    assault: ['Assault force', 'Goes in and takes the target'],
    block: ['Blocking force', 'Holds the road against help'],
    flank: ['Sweeping and flanking force', 'Comes in from the side'],
    over: ['Overwatch', 'Covers from high ground and says what it sees'],
    divert: ['Diversion', 'Makes noise somewhere else, first'],
  },
  PLAN_GOALS = {
    gen: ['Burn the generator', 'Quick. The post is deaf for days'],
    loot: ['Take supplies', 'Most of the guards have to be down'],
    free: ['Free our people', 'Most of the guards have to be down'],
    clear: ['Wipe out the post', 'The longest fight'],
  },
  PLAN_IF = { trucks: 'Trucks come', quiet: 'Overwatch goes quiet', hit: 'We lose someone' },
  PLAN_DO = { hold: 'Hold on', back: 'Fall back', blow: 'Blow the road', join: 'Join the assault' },
  PLAN_BY = { foot: 'On foot', car: 'By car', truck: 'By truck' },
  PLAN_WORDS = ['COPPER', 'LANTERN', 'HICKORY', 'SPARROW', 'GRANITE', 'WILLOW', 'BUGLE', 'CIDER', 'MARBLE', 'FIDDLE', 'TIMBER', 'RAVEN'];
Object.assign(TASK, { meet: 'At the planning meeting', planwait: 'Waiting for the raid', planpos: 'In place for the raid', planafter: 'At the rally point' });
Object.assign(VERB, { meet: 'MEET AT', planwait: 'WAIT AT', planpos: 'TAKE YOUR PLACE AT', planafter: 'RALLY AT' });
Object.assign(GROUP_JOBS, {
  plan: ['On the raid at', 'RAID AS PLANNED AT'],
  meet: ['Meeting us at', 'SEND YOUR LEADER TO'],
  findcar: ['Looking for a car near', 'FIND A CAR NEAR'],
});

// ---------- What there is of it in a game ----------
const planHash = (...a) => {
  // the same words from the same leader about the same plan, however often you ask
  let h = 2166136261;
  for (const c of a.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
const bondOf = g => (g.bond = g.bond || { trust: Math.round((townOf(g.town).trust || 0) * PLAN.trust), team: PLAN.team }),
  bondUp = (g, trust, team = 0) => {
    const b = bondOf(g);
    b.trust = clamp(b.trust + trust, 0, 100);
    b.team = clamp(b.team + team, 0, 100);
  },
  // cars a town has. Counted when somebody first asks
  carsOf = town => {
    G.cars = G.cars || {};
    if (G.cars[town] === undefined) G.cars[town] = PLAN.cars.least + (planHash(G.seed, town, 'cars') < 0.5 ? PLAN.cars.most - PLAN.cars.least : 0);
    return G.cars[town];
  },
  planOn = (...st) => !!G.plan && st.includes(G.plan.st),
  isTeam = w => !grpOf(w),
  partWho = a => grpOf(a.who) || teamOf(a.who),
  partName = a => {
    const w = partWho(a);
    return w ? (isTeam(a.who) ? listOf(w.people.map(first)) : w.name) : a.name || 'nobody';
  },
  partPeople = a => (isTeam(a.who) ? (teamOf(a.who) ? alive(teamOf(a.who)) : []) : (a.people || []).map(P).filter(p => p && p.st === 'ok')),
  partsOf = who => (G.plan ? G.plan.parts.filter(a => a.who === who) : []),
  planTarget = q => G.posts.find(p => dist(p, q) < 500) || G.holds.find(h => dist(h, q) < 400) || null,
  planName = T => (G.posts.includes(T) ? `the listening post near ${locName(T)}` : PLACE[T.at] ? PLACE[T.at].name : T.id),
  planSay = (tone, text, at) => log(tone, text, at || (G.plan && G.plan.target));

// ---------- What is known about the target ----------
// Every sighting near it that reached camp, the newest first: { x, y, n, t, old, what, sure }
function planKnown(q, r = PLAN.known) {
  const A = [];
  for (const p of G.known.posts) if (dist(p, q) < r) A.push({ x: p.x, y: p.y, t: p.t, what: 'post', text: 'Listening post' });
  for (const rep of G.reports)
    if (dist(rep, q) < r) {
      const m = /(\d+) (?:guards|soldiers|on guard)/.exec(rep.text || '');
      A.push({ x: rep.x, y: rep.y, t: rep.t, what: 'report', n: m ? +m[1] : undefined, grade: rep.grade, text: rep.text });
    }
  for (const id in G.known.enemy) {
    const e = G.known.enemy[id];
    if (e && dist(e, q) < r) A.push({ x: e.x, y: e.y, t: e.t, what: 'patrol', n: e.n, sure: e.sure, text: `About ${e.n} soldiers` });
  }
  return A.map(a => ({ ...a, old: G.t - a.t > PLAN.stale })).sort((a, b) => b.t - a.t);
}
// How many guards your people believe there are, or null
const planGuess = q => {
  if (G.plan && G.plan.looked) return G.plan.looked.n;
  const a = planKnown(q).find(e => e.n !== undefined && e.what === 'report');
  return a ? a.n : null;
};
// Places you may choose: posts you know of, and places where soldiers were reported
function planTargets() {
  const A = G.known.posts.map(p => ({ id: p.id, x: p.x, y: p.y, name: `Listening post near ${locName(p)}` }));
  for (const h of G.holds)
    if (G.reports.some(r => dist(r, h) < 400) || (h.at && looked(h.at) && (looked(h.at).day || looked(h.at).night)))
      A.push({ id: h.id, x: h.x, y: h.y, name: PLACE[h.at] ? PLACE[h.at].name : h.id });
  return A;
}

// ---------- Ways and times ----------
const planWays = new Map(); // worked out once. Never saved
function planWay(a, b, how) {
  const k = [a.x | 0, a.y | 0, b.x | 0, b.y | 0, how].join();
  let w = planWays.get(k);
  if (!w) {
    if (planWays.size > 400) planWays.clear();
    planWays.set(k, (w = dist(a, b) < 25 ? [{ x: b.x, y: b.y }] : findPath(a, b, how, how !== 'drive')));
  }
  return w;
}
const planPace = (how, night) => (how === 'drive' ? TUNE.walk : TUNE.ours * TRAVEL.hidden.speed * (night ? 0.75 : 1)),
  planMins = (a, path, how, night) => {
    let m = 0;
    for (const q of path) {
      const v =
        planPace(how, night) * (how === 'drive' && ROAD[pIdx(a.x, a.y)] ? TRAVEL.drive.speed * VEHICLES.sedan.speed : 1) * Math.max(0.05, speedAt(a, q));
      m += dist(a, q) / v;
      a = q;
    }
    return m;
  };
const startOf = a => {
  const w = partWho(a);
  return !w ? G.camp : isTeam(a.who) ? { x: w.x, y: w.y } : groupHome(w);
};
// Where a car is left: on a road, out of hearing of the target, on the way from the last rally point
function planPark(a) {
  if (a.by === 'foot' || !a.pos) return null;
  const from = a.rally || startOf(a),
    T = G.plan.target,
    way = planWay(from, a.pos, 'drive');
  let best = null;
  for (const q of way) {
    if (dist(q, T) < PLAN.foot) break;
    if (ROAD[pIdx(q.x, q.y)]) best = q;
  }
  return best;
}
// The whole way of one part, in legs: [{ to, path, how, at }]. at: 'rally', 'car' or 'pos'
function planLegs(a) {
  const L = [],
    T = G.plan.target;
  if (!a.pos) return L;
  const ride = a.by === 'foot' ? 'hidden' : 'drive';
  let p = startOf(a),
    how = ride;
  const leg = (to, at) => {
    L.push({ to: { x: to.x, y: to.y }, path: planWay(p, to, how), from: p, how, at });
    p = to;
  };
  if (a.rally && a.job !== 'divert') leg(a.rally, 'rally');
  const pts = [...(a.route || [])],
    park = planPark(a);
  if (park) {
    // the drawn points that lie before the car is left are driven through
    while (pts.length && dist(pts[0], T) > dist(park, T)) leg(pts.shift(), 'way');
    leg(park, 'car');
  }
  how = 'hidden';
  for (const q of pts) leg(q, 'way');
  leg(a.pos, 'pos');
  return L;
}
// When each part has to do what: { home, off, place, late }. off: the step-off, from the rally point if there is one
function planTimes(a) {
  const pl = G.plan,
    legs = planLegs(a);
  if (!legs.length || !pl.at) return null;
  const night = isNight(pl.at - 60),
    min = L => L.reduce((s, l) => s + planMins(l.from, l.path, l.how, night), 0),
    i = legs.findIndex(l => l.at === 'rally'),
    place = pl.at - (a.job === 'divert' ? PLAN.place * 2 : PLAN.place) - (a.early || 0),
    off = place - min(legs.slice(i + 1)),
    home = i < 0 ? off : off - PLAN.spare - min(legs.slice(0, i + 1));
  return { home, off, place, walk: min(legs), late: home < planReady(a) };
}
// The first moment a part can leave: the leader has to be home from the meeting, and to have practised
const planReady = a => {
  const pl = G.plan;
  if (pl.st === 'set' || pl.st === 'run') return -1e9;
  const back = isTeam(a.who) || !pl.meet ? 0 : planMins(pl.meet, planWay(pl.meet, groupHome(partWho(a)), 'hidden'), 'hidden', isNight());
  return G.t + back + (pl.drill || 0) * 60;
};

// ---------- The meeting ----------
// who: ids of the groups whose leaders you want. o.host: the team of yours that meets them. o.at: where. Your camp is never the place: no group knows it
function planCall(target, who, o = {}) {
  if (G.over) return { ok: false, why: 'It is over.' };
  if (planOn('calling', 'meeting', 'set', 'run', 'after')) return { ok: false, why: 'One plan at a time. Finish or drop the other one first.' };
  const T = planTarget(target),
    known = planTargets().find(q => dist(q, target) < 500);
  if (!known) return { ok: false, why: 'We know of no soldiers there. Someone has to see the place first.' };
  const L = who.map(grpOf).filter(g => g && g.told && !g.rep.over);
  if (!L.length) return { ok: false, why: 'Choose at least one group.' };
  const led = L.find(ledBy);
  if (led) return { ok: false, why: `One of ours leads the ${led.name}. They need no meeting: give the order to ${first(leads(ledBy(led))[0].id)}.` };
  const host = o.host && teamOf(o.host);
  if (!host || !leads(host).length) return { ok: false, why: 'One of the six has to be there.' };
  if (atRadio(host)) return { ok: false, why: `${first(host.people[0])} is on the radio. Someone else has to go.` };
  const at = o.at || groupHome(L[0]);
  if (dist(at, G.camp) < 600) return { ok: false, why: 'Too close to home. Nobody in a group may learn where we live.' };
  const go = paceOrder(host, [{ kind: 'meet', x: at.x, y: at.y, how: host.how }], {});
  if (!go.ok) return go;
  G.plan = newPlan(T || known, at, host.id);
  G.plan.name = known.name;
  for (const g of L) {
    const r = groupOrder(g, 'meet', at, { how: o.how });
    G.plan.asked.push({ id: g.id, by: r.ok ? r.by : null, why: r.why, st: r.ok ? 'asked' : 'none' });
    if (!r.ok) planSay('warn', `The ${g.name} was not asked: ${r.why}`, at);
  }
  if (!G.plan.asked.some(a => a.st === 'asked')) {
    G.plan = null;
    return { ok: false, why: 'None of them could be asked.' };
  }
  return { ok: true, say: `${first(leads(host)[0].id)} is going to meet them at ${locName(at)}.` };
}
function newPlan(T, at, host) {
  const i = Math.floor(planHash(G.seed, G.t | 0, 'words') * PLAN_WORDS.length),
    w = n => PLAN_WORDS[(i + n * 5) % PLAN_WORDS.length];
  return {
    id: 'R' + G.nextId++,
    st: 'calling',
    t: G.t,
    target: { x: T.x, y: T.y, id: T.id },
    more: [], // further objectives, for when the first is done
    goal: G.posts.some(p => p.id === T.id) ? 'gen' : 'loot',
    meet: at && { x: at.x, y: at.y },
    host,
    asked: [],
    here: [],
    parts: [],
    at: 0,
    words: { go: w(0), off: w(1), back: w(2) },
    after: null,
    spare: null,
    tell: 'all',
    drill: 0,
    look: null,
    said: {},
    met: {},
    true: {},
  };
}
// The leader sets out alone. Their group stays at home
GROUP_DO.meet = () => true;
function meetGoing() {
  const pl = G.plan;
  for (const a of pl.asked) {
    const g = grpOf(a.id);
    if (!g || g.over) {
      a.st = 'none';
      continue;
    }
    if (a.st === 'asked' && g.task && g.task.kind === 'meet') {
      // the order reached them
      const here = { x: g.x, y: g.y };
      groupTake(g, { ...groupHome(g), kind: 'home' });
      Object.assign(a, { st: 'coming', due: G.t + planMins(here, planWay(here, pl.meet, 'hidden'), 'hidden', isNight()) });
    } else if (a.st === 'coming' && G.t >= a.due) {
      a.st = 'here';
      pl.here.push(g.id);
    }
  }
}
GOAL_TASK.meet = (t, k) => {
  const pl = G.plan;
  if (!pl || pl.host !== t.id || !planOn('calling', 'meeting')) return true;
  if (pl.st === 'meeting') return false; // the table is open
  const open = pl.asked.filter(a => ['asked', 'coming'].includes(a.st));
  if (open.length && t.work < PLAN.wait) return false;
  if (!pl.here.length) {
    say_(t, 'warn', 'We waited, and nobody came to the meeting.', null, 'NOBODY CAME AT');
    planEnd('nobody came');
    return true;
  }
  for (const id of pl.here) groupNews(grpOf(id), t);
  pl.st = 'meeting';
  if (!pl.parts.length) planFill();
  planSay(
    'good',
    `${listOf(pl.here.map(id => first(grpOf(id).leader)))} ${pl.here.length > 1 ? 'are' : 'is'} at the table near ${locName(pl.meet)}. The plan can be made.`,
    pl.meet,
  );
  return false;
};
function planEnd(why) {
  const pl = G.plan;
  if (!pl) return;
  const t = teamOf(pl.host);
  if (t && t.tasks[0] && t.tasks[0].kind === 'meet') thenHome(t, t.tasks[0]);
  for (const a of pl.parts) if (!isTeam(a.who) && a.car) carBack(a);
  for (const g of liveGroups()) if (g.task && g.task.kind === 'plan') groupTake(g, { ...groupHome(g), kind: 'home' });
  for (const q of G.teams) for (const k of q.tasks) if (['planpos', 'planafter'].includes(k.kind)) k.done = true;
  G.planLast = { name: pl.name, t: G.t, why };
  G.plan = null;
}

// ---------- Making the plan ----------
// A spot round the target: dir is a compass angle. The best of a few by cover, by height or by road
function planSpot(T, dir, r, want) {
  let b = null,
    bs = -1e9;
  for (let i = -3; i <= 3; i++)
    for (const f of [0.8, 1, 1.2]) {
      const a = dir + i * (want === 'over' ? 0.45 : 0.16),
        q = { x: T.x + Math.sin(a) * r * f, y: T.y - Math.cos(a) * r * f };
      if (!inMap(q) || wetAt(q.x, q.y)) continue;
      const s =
        (want === 'over' ? hAt(q.x, q.y) * 1.2 + (canSee(q, T) ? 200 : 0) : 0) +
        woodAt(q.x, q.y) * 60 +
        brushAt(q.x, q.y) * 30 -
        Math.abs(i) * 6 -
        (want === 'over' ? 0 : Math.abs(hAt(q.x, q.y) - hAt(T.x, T.y)) * 0.3);
      if (s > bs) {
        bs = s;
        b = q;
      }
    }
  return b || { x: T.x, y: T.y + r };
}
const planDir = (a, b) => Math.atan2(b.x - a.x, a.y - b.y); // 0 is north
function planPos(job, from) {
  const T = G.plan.target,
    d = planDir(T, from);
  if (job === 'assault') return planSpot(T, d, PLAN.mark);
  if (job === 'flank') return planSpot(T, d + 1.6, PLAN.mark);
  if (job === 'over') return planSpot(T, d - 0.7, (PLAN.far.over[0] + PLAN.far.over[1]) / 2, 'over');
  if (job === 'divert') return planSpot(T, d + 2.6, PLAN.far.divert);
  // the road that help would come by: from the truck stop, or from the far side of it
  const s = PLACE[GOALS.stop],
    far = dist(s, T) < 600 ? { x: T.x, y: T.y - 2000 } : s,
    way = planWay(far, T, 'drive').filter(q => ROAD[pIdx(q.x, q.y)] && dist(q, T) > PLAN.far.block * 0.6),
    at = way.sort((a, b) => Math.abs(dist(a, T) - PLAN.far.block) - Math.abs(dist(b, T) - PLAN.far.block))[0];
  return at ? { x: at.x, y: at.y } : planSpot(T, planDir(T, far), PLAN.far.block);
}
const planPart = (who, job, people) => {
  const a = { id: 'P' + G.nextId++, who, job, by: 'foot', rally: null, route: [], pos: null, ifs: [], fire: false, early: 0, st: 'home' };
  if (people) a.people = people;
  a.name = partName(a);
  return a;
};
// A sensible plan with what there is, to be changed by hand. Two or more groups: one job each. One group: split in two or three
function planFill() {
  const pl = G.plan,
    T = pl.target,
    here = pl.here.map(grpOf).filter(Boolean);
  pl.parts = [];
  if (!here.length) return;
  const by = [...here].sort((a, b) => members(b).length - members(a).length),
    from = groupHome(by[0]),
    d = planDir(T, from),
    add = (g, job, ids) => {
      const a = planPart(g.id, job, ids);
      a.pos = planPos(job, from);
      pl.parts.push(a);
    };
  if (by.length === 1) {
    const ids = members(by[0]).map(p => p.id),
      n = ids.length,
      lookout = n >= 5 ? 2 : 0;
    add(by[0], 'assault', ids.slice(0, n - lookout));
    if (lookout) add(by[0], 'over', ids.slice(n - lookout));
  } else
    by.forEach((g, i) =>
      add(
        g,
        ['assault', 'flank', 'block', 'over'][i] || 'over',
        members(g).map(p => p.id),
      ),
    );
  const rally = planSpot(T, d, PLAN.far.rally);
  for (const a of pl.parts) a.rally = { ...rally };
  pl.after = planSpot(T, d, PLAN.far.after);
  pl.spare = planSpot(T, d + 0.9, PLAN.far.after);
  // the first night hour that everyone can make
  const h = SUN.last + 2,
    d0 = Math.floor(G.t / 1440) * 1440;
  pl.at = d0 + h * 60;
  while (pl.at < G.t + 60 || pl.parts.some(a => (planTimes(a) || {}).late)) {
    pl.at += pl.at < d0 + 1440 + 4 * 60 ? 60 : 1440;
    if (pl.at > G.t + 4320) break;
  }
  pl.at = Math.ceil(pl.at / 5) * 5;
  pl.said = {};
}
// Changes the draft. what is one of the words below. Returns why not, or null
const PLAN_SET = {
  goal: (pl, q) => (PLAN_GOALS[q.v] ? ((pl.goal = q.v), null) : 'No such goal.'),
  at: (pl, q) => ((pl.at = Math.max(G.t + 30, Math.round(q.v / 5) * 5)), null),
  tell: (pl, q) => ((pl.tell = q.v === 'part' ? 'part' : 'all'), null),
  drill: (pl, q) => ((pl.drill = clamp(Math.round(q.v), 0, PLAN.drill.most)), null),
  word: (pl, q) => ((pl.words[q.k] = String(q.v).toUpperCase().slice(0, 12)), null),
  after: (pl, q) => ((pl.after = at2(q)), null),
  spare: (pl, q) => ((pl.spare = at2(q)), null),
  look: (pl, q) => ((pl.look = q.v || null), null),
  more: (pl, q) => {
    if (q.off !== undefined) pl.more.splice(q.off, 1);
    else {
      const k = planTargets().find(o => dist(o, q) < 500);
      if (!k) return 'We know of no soldiers there.';
      if (dist(k, pl.target) < 100 || pl.more.some(m => dist(m, k) < 100)) return 'It is in the plan already.';
      pl.more.push({ x: k.x, y: k.y, id: k.id });
    }
    return null;
  },
  add: (pl, q) => {
    const g = grpOf(q.who),
      t = g ? null : teamOf(q.who);
    if (!g && (!t || !leads(t).length)) return 'Nobody to give that to.';
    if (g && !pl.here.includes(g.id)) return `${first(g.leader)} is not at the table.`;
    if (t && atRadio(t)) return `${first(t.people[0])} is on the radio.`;
    const mine = pl.parts.filter(a => a.who === q.who);
    if (t && mine.length) return 'They have a job already.';
    let ids;
    if (g && mine.length) {
      // half of their largest part goes to the new job
      const big = mine.sort((a, b) => b.people.length - a.people.length)[0];
      if (big.people.length < 4) return 'Too few of them to split again. Two at least for each job.';
      ids = big.people.splice(Math.ceil(big.people.length / 2));
    } else if (g) ids = members(g).map(p => p.id);
    const a = planPart(q.who, q.job || 'assault', ids);
    a.pos = planPos(a.job, startOf(a));
    a.rally = pl.parts[0] && pl.parts[0].rally ? { ...pl.parts[0].rally } : null;
    pl.parts.push(a);
    return null;
  },
  part: (pl, q) => {
    const a = pl.parts.find(o => o.id === q.id);
    if (!a) return 'No such part.';
    if (q.off) {
      const o = pl.parts.find(b => b !== a && b.who === a.who);
      if (o && a.people) o.people.push(...a.people);
      pl.parts = pl.parts.filter(b => b !== a);
    }
    if (q.job && PLAN_JOBS[q.job]) Object.assign(a, { job: q.job, pos: planPos(q.job, startOf(a)), route: [], fire: false });
    if (q.by) {
      const no = carNo(a, q.by);
      if (no) return no;
      a.by = q.by;
    }
    if (q.pos) {
      a.pos = at2(q.pos);
      if (a.fire) a.fire = { a: planDir(a.pos, pl.target) };
    }
    if (q.rally !== undefined) a.rally = q.rally && at2(q.rally);
    if (q.route) a.route = q.route.slice(0, 8).map(at2);
    if (q.early !== undefined) a.early = clamp(q.early, 0, 240);
    // an area of fire: which way from their place. true is straight at the target
    if (q.fire !== undefined) a.fire = q.fire && { a: q.fire === true ? planDir(a.pos, pl.target) : planDir(a.pos, q.fire) };
    if (q.if) {
      a.ifs = a.ifs.filter(i => i.if !== q.if);
      if (q.then) a.ifs.push({ if: q.if, then: q.then });
      if (a.ifs.length > 2) a.ifs.shift();
    }
    if (q.move) {
      // one person from this part to another of the same group
      const b = pl.parts.find(o => o.id === q.move && o.who === a.who);
      if (!b || !a.people || a.people.length < 3) return 'Two at least for each job.';
      b.people.push(a.people.pop());
    }
    return null;
  },
};
function planSet(q) {
  const pl = G.plan;
  if (!pl || pl.st !== 'meeting') return 'There is no meeting now.';
  const no = PLAN_SET[q.do] ? PLAN_SET[q.do](pl, q) : 'No such thing.';
  if (!no) pl.said = {}; // they have not seen this yet
  return no;
}
// Parts who go in and stand in the area of fire of another: [who shoots, who is in the way]
function planCross() {
  const L = G.plan.parts.filter(a => ['assault', 'flank', 'over'].includes(a.job) && a.pos),
    X = [];
  for (const a of L)
    for (const b of L)
      if (
        a !== b &&
        a.fire &&
        dist(a.pos, b.pos) < 600 &&
        Math.abs(Math.atan2(Math.sin(planDir(a.pos, b.pos) - a.fire.a), Math.cos(planDir(a.pos, b.pos) - a.fire.a))) < PLAN.arc
      )
        X.push([a, b]);
  return X;
}
// Cars: the town's own, or one of yours that you lend
const lent = () => G.trucks.filter(q => q.ours && !q.owner && !q.dead && !G.teams.some(t => t.truck === q.id));
function carNo(a, by) {
  if (by === 'foot') return null;
  if (isTeam(a.who)) return teamOf(a.who).truck ? null : 'They have no car with them.';
  const g = grpOf(a.who),
    n = G.plan.parts.filter(o => o !== a && o.who === a.who && o.by === 'car').length,
    m = G.plan.parts.filter(o => o !== a && !isTeam(o.who) && o.by === 'truck').length;
  if (by === 'car' && carsOf(g.town) - n < 1) return `${groupHome(g).name} has no ${n ? 'second ' : ''}car. They can look for one, or go on foot.`;
  if (by === 'truck' && lent().length - m < 1) return 'We have no truck or car of our own to lend them.';
  if (by === 'car' && a.people.length > PLAN.cars.seats) return `A car takes ${PLAN.cars.seats}. Split them, or send them on foot.`;
  return null;
}
GROUP_DO.findcar = (g, k) => {
  const C = PLAN.cars;
  if (k.need === undefined) k.need = rr(...C.find) * (1.5 - g.skill);
  if (g.work < k.need) return false;
  const got = R() < C.got + C.skill * g.skill;
  if (got) G.cars[g.town] = carsOf(g.town) + 1;
  gnote(
    g,
    got
      ? { kind: 'fact', tone: 'good', say: 'HAVE CAR AT', text: `We found a car that runs. It is hidden in ${groupHome(g).name}.` }
      : { kind: 'fact', tone: 'warn', say: 'NO CAR AT', text: 'We looked everywhere. No car here runs.' },
  );
  return true;
};
function carBack(a) {
  if (a.car === 'town') G.cars[grpOf(a.who).town] = carsOf(grpOf(a.who).town) + 1;
  a.car = null;
}

// ---------- What the leaders say ----------
// Each thing a leader can ask for: when it bothers them, whether the plan has it now, and the words
const PLAN_ASKS = {
  night: { bad: pl => !isNight(pl.at), say: 'Not in daylight. Make it after dark and we are in.' },
  look: {
    bad: (pl, g) => planGuess(pl.target) === null && !pl.look && g.trait !== 'hothead',
    say: 'Nobody has counted the guards. Have someone take a last look first, and we will go.',
  },
  job: {
    bad: (pl, g) => {
      const J = pl.parts.filter(a => a.who === g.id).map(a => a.job);
      return ['hothead', 'proud'].includes(g.trait)
        ? !J.includes('assault') && !J.includes('flank')
        : g.trait === 'careful' && J.includes('assault') && pl.parts.some(a => a.who !== g.id && a.job !== 'assault');
    },
    say: g =>
      g.trait === 'careful' ? 'My people are not the ones to go in first. Give us another job.' : 'We did not come to sit in the bushes. Put us in the fight.',
  },
  more: { bad: pl => planRatio(pl) < 1.1, say: 'There are too few of us for that. Bring more people, and we will come.' },
  after: { bad: pl => !pl.after || !pl.spare, say: 'And where do we go when it falls apart? Mark a rally point and a second one.' },
  fire: {
    bad: pl => ['assault', 'flank'].every(j => pl.parts.some(a => a.job === j)) && !pl.parts.some(a => a.fire),
    say: 'I will not have my people shot by yours. Mark who shoots where.',
  },
};
// Hands that go in against the guards you believe in. Without a count, a leader reckons with six
const planRatio = pl => {
  const us = pl.parts.reduce((s, a) => s + partPeople(a).length * PLAN.power[a.job], 0);
  return us / Math.max(1, (planGuess(pl.target) ?? 6) * (pl.goal === 'gen' ? 0.7 : 1));
};
// { id: { v: 'yes' | 'no' | 'change', ask, text } } for each leader who has a job
function planAsk() {
  const pl = G.plan;
  if (!pl || pl.st !== 'meeting') return {};
  pl.said = {};
  for (const id of pl.here) {
    const g = grpOf(id),
      mine = pl.parts.filter(a => a.who === id);
    if (!g || g.over || !mine.length) continue;
    const b = bondOf(g),
      r = planRatio(pl),
      asks = Object.keys(PLAN_ASKS).filter(k => PLAN_ASKS[k].bad(pl, g));
    let want =
      46 +
      (b.trust - 45) * (b.trust < 45 ? 0.8 : 0.5) +
      (b.team - 15) * 0.15 +
      { careful: -8, hothead: 12, proud: 0, steady: 5 }[g.trait] +
      clamp((r - 1.2) * 22, -26, 12) -
      asks.length * 7 +
      (planHash(pl.id, id, 'mood') - 0.5) * 14;
    // what they asked for and got
    for (const k of pl.met[id] || []) if (!asks.includes(k)) want += 10;
    if (g.rest > G.t) want -= 20;
    const ask = asks[Math.floor(planHash(pl.id, id, 'ask') * asks.length)];
    if (want >= PLAN.yes && !(ask && want < PLAN.yes + 8)) pl.said[id] = { v: 'yes', text: planYes(g, want, asks) };
    else if (ask && want >= PLAN.change) {
      const w = PLAN_ASKS[ask].say;
      pl.said[id] = { v: 'change', ask, text: typeof w === 'function' ? w(g) : w };
      pl.met[id] = [...new Set([...(pl.met[id] || []), ask])];
    } else
      pl.said[id] = {
        v: 'no',
        text:
          g.rest > G.t
            ? 'We have buried enough people for now. No.'
            : b.trust < 35
              ? 'I do not know you well enough to die for you. No.'
              : r < 0.8
                ? 'That is not a raid, it is a funeral. No.'
                : 'No. Not this one.',
      };
  }
  return pl.said;
}
// A yes sounds different when it is only half meant. That is all the player gets to go by, and it is not always plain
function planYes(g, want, asks) {
  const f = planKeep(g),
    sure = f > 0.82,
    n = Math.floor(planHash(G.plan.id, g.id, 'yes') * 2);
  return {
    careful: [
      sure ? 'We will do it just as it is drawn.' : 'All right. But if it looks wrong, I will not wait to be told.',
      sure ? 'Good. I have no questions.' : 'Well. We will see how it looks when we get there.',
    ],
    hothead: [
      sure ? 'About time. We will wait for your word.' : 'About time. Just say when. Or do not.',
      sure ? 'We are in, and we will hold until you say it.' : 'Yes, yes. The word. I heard you.',
    ],
    proud: [
      sure ? 'A good plan. I could not have drawn it better.' : 'It will do. I know that ground better than your map does.',
      sure ? 'You have it. All of it.' : 'Fine. My people know what to do.',
    ],
    steady: [sure ? 'Understood. We will be there.' : 'We will be there.', sure ? 'As agreed, then.' : 'All right.'],
  }[g.trait][n];
}
// How much of the plan this leader keeps to, from 0.5 to 1
function planKeep(g) {
  const K = PLAN.keep,
    b = bondOf(g),
    pl = G.plan;
  return clamp(K[g.trait] + (b.trust - 50) * K.trust + (b.team - 20) * K.team + (pl.tell === 'all' ? K.told : 0) + (pl.drill || 0) * K.drill, 0.5, 1);
}
// Everyone shakes hands on it
function planAgree() {
  const pl = G.plan;
  if (!pl || pl.st !== 'meeting') return { ok: false, why: 'There is no meeting now.' };
  if (!pl.parts.length) return { ok: false, why: 'Nobody has a job yet.' };
  if (!pl.parts.some(a => a.job === 'assault')) return { ok: false, why: 'Somebody has to go in. Give one group the assault.' };
  const late = pl.parts.find(a => !a.pos || (planTimes(a) || { late: true }).late);
  if (late) return { ok: false, why: `The ${PLAN_JOBS[late.job][0].toLowerCase()} cannot be there in time. Make it later, or shorten the way.` };
  const S_ = planAsk(),
    no = Object.keys(S_).find(id => S_[id].v !== 'yes');
  if (no) return { ok: false, why: `${first(grpOf(no).leader)}: ${S_[no].text}` };
  for (const a of pl.parts) {
    const n = carNo(a, a.by);
    if (n) return { ok: false, why: n };
  }
  if (!pl.after) pl.after = { ...pl.meet };
  grp(() => {
    for (const a of pl.parts) {
      const g = grpOf(a.who);
      pl.true[a.id] = g ? planDrift(g, a) : {};
      if (g && a.by !== 'foot') {
        if (a.by === 'car') {
          G.cars[g.town]--;
          a.car = 'town';
        } else {
          const tr = lent()[0];
          a.car = tr.id;
          tr.owner = g.id;
        }
      }
    }
  });
  for (const a of pl.parts) {
    const w = planTimes(a);
    Object.assign(a, { home: w.home, off: w.off, place: w.place, st: 'home', legs: null });
  }
  pl.n0 = pl.parts.reduce((s, a) => s + partPeople(a).length, 0);
  pl.st = 'set';
  for (const id of pl.here) if (partsOf(id).length) bondUp(grpOf(id), 0, (pl.drill || 0) * PLAN.drill.team);
  const host = teamOf(pl.host);
  if (host && host.tasks[0] && host.tasks[0].kind === 'meet') {
    if (partsOf(host.id).length) host.tasks = [{ kind: 'planwait', x: host.x, y: host.y, there: true }];
    else thenHome(host, host.tasks[0]);
  }
  truth(
    `The leaders agreed on a raid on ${pl.name}. ${pl.parts
      .filter(a => grpOf(a.who))
      .map(a => `${first(grpOf(a.who).leader)} meant to keep to ${Math.round(planKeep(grpOf(a.who)) * 100)} parts in a hundred of it`)
      .join('; ')}.`,
  );
  planSay(
    'good',
    `The plan is agreed. Assault at ${clock(pl.at)}${day(pl.at) > day() ? (day(pl.at) - day() > 1 ? ` in ${day(pl.at) - day()} days` : ' tomorrow') : ''}. ${pl.words.go} to start, ${pl.words.off} to call it off, ${pl.words.back} to fall back.`,
  );
  return { ok: true };
}
// What this leader will do another way than agreed. One thing at a time, each kept or not
function planDrift(g, a) {
  const f = planKeep(g),
    slip = () => R() > f,
    d = {},
    N = PLAN.noShow;
  if (bondOf(g).trust < N.trust && R() < N.chance) return { stay: true };
  if (slip()) d.route = true; // their own way there
  if (slip()) d.pos = g.trait === 'careful' ? 1.6 : g.trait === 'hothead' ? 0.6 : 1.25; // stops short, goes too close, or takes a spot they like better
  if (slip()) d.time = g.trait === 'hothead' ? -rr(5, 20) : g.trait === 'steady' ? rr(5, 12) : rr(12, 45);
  if (slip()) d.word = g.trait === 'hothead' ? 'early' : g.trait === 'careful' ? 'slow' : g.trait === 'proud' ? 'own' : null;
  if (slip()) d.leave = 2 + ri(3); // rounds after which they have had enough
  if (g.trait === 'hothead' && ['block', 'over'].includes(a.job) && slip()) d.join = true;
  return d;
}

// ---------- Under way ----------
// A part as the rest of the rules see a group: its own place and people, and the leader's ways
const asGroup = (g, a) =>
    Object.assign(Object.create(g), {
      x: a.x,
      y: a.y,
      people: a.people,
      task: { kind: 'plan', x: G.plan.target.x, y: G.plan.target.y, close: a.st === 'fight' },
      path: [],
      hide: a.hide || 0,
      lost: 0,
      seen: (a.seen = a.seen || {}),
      part: true,
      was: g,
    }),
  // and what happened to it, back into the group
  fromGroup = (g, a, e) => {
    Object.assign(a, { people: e.people, hide: e.hide });
    for (const k of ['shown', 'code', 'key', 'sched', 'quiet', 'rest']) if (Object.prototype.hasOwnProperty.call(e, k)) g[k] = e[k];
    if (e.lost) {
      g.lost += e.lost;
      g.people = g.people.filter(i => P(i) && ['ok', 'held'].includes(P(i).st));
      a.dead = (a.dead || 0) + e.lost;
      planTold(a);
    }
    if (e.over || a.people.length < 1) a.st = 'gone';
    else if (e.task && e.task.kind === 'home' && a.st !== 'back') planBack(a, 'seen');
  };
// Someone taken alive who knew the plan
function planTold(a) {
  const pl = G.plan;
  if (pl.leak || pl.st !== 'set') return;
  const taken = G.people.some(p => p.group === a.who && p.st === 'taken' && !(pl.asleep || []).includes(p.id));
  if (!taken) return;
  pl.asleep = G.people.filter(p => p.st === 'taken').map(p => p.id);
  if (R() < PLAN.leak * (pl.tell === 'all' ? 1 : 0.35)) {
    pl.leak = true;
    truth(`Someone who was taken told the soldiers about the raid on ${pl.name}. They were waiting.`);
  }
}
const loudOf = a => (a.leg && a.leg.how === 'drive' ? PLAN.cars.loud : a.st === 'place' || a.st === 'rally' ? PLAN.see : 1);
// Moves a part along its legs. True when it is there
function partMove(a, dt) {
  let left = dt;
  while (left > 0) {
    if (!a.leg) {
      a.leg = a.legs.shift();
      if (!a.leg) return true;
      a.leg.path = [...a.leg.path];
    }
    const how = a.leg.how;
    while (left > 0 && a.leg.path.length) {
      const q = a.leg.path[0],
        d = dist(a, q),
        v =
          planPace(how, isNight()) *
          (how === 'drive' && ROAD[pIdx(a.x, a.y)] ? TRAVEL.drive.speed * VEHICLES.sedan.speed : 1) *
          Math.max(0.05, speedAt(a, q)) *
          slog(a),
        m = d / v;
      if (m <= left) {
        Object.assign(a, { x: q.x, y: q.y });
        a.leg.path.shift();
        left -= m;
      } else {
        a.x += ((q.x - a.x) * left) / m;
        a.y += ((q.y - a.y) * left) / m;
        left = 0;
      }
    }
    if (!a.leg.path.length) {
      const at = a.leg.at;
      a.leg = null;
      if (at === 'rally') {
        a.st = 'rally';
        return false;
      }
      if (!a.legs.length) return true;
    }
  }
  return false;
}
function partStart(a) {
  const g = grpOf(a.who),
    D = G.plan.true[a.id] || {},
    home = startOf(a);
  Object.assign(a, { x: home.x, y: home.y, st: 'move' });
  if (D.route) a.route = [];
  if (D.pos) {
    const T = G.plan.target,
      d = Math.max(110, dist(a.pos, T) * D.pos);
    a.pos = planSpot(T, planDir(T, a.pos) + (g.trait === 'proud' ? 0.5 : 0), d);
  }
  a.legs = planLegs(a).map(l => ({ how: l.how, at: l.at, path: l.path, to: l.to }));
  a.leg = null;
}
// To the rally point, and then home. why: 'done', 'word', 'seen', 'enough' or 'off'
function planBack(a, why) {
  if (['back', 'after', 'gone', 'done'].includes(a.st)) return;
  const pl = G.plan,
    to = pl.after && !G.patrols.some(p => !p.out && dist(p, pl.after) < 500) ? pl.after : pl.spare || pl.after;
  if (a.x === undefined) Object.assign(a, startOf(a));
  Object.assign(a, { st: 'back', why, leg: null, legs: [{ how: 'hidden', at: 'after', path: [...planWay(a, to, 'hidden')], to }] });
}
// Who can hear a word: from camp, from one of the six who is there, and passed on from part to part. Two parts of one group send someone over
const partNode = a => {
    const w = partWho(a);
    if (!w) return null;
    if (isTeam(a.who)) return w.radio && w.charge > 0 ? node.team(w) : null;
    if (!w.radio || w.charge <= 0 || w.key !== G.key || w.quiet > G.t) return null;
    return { ...groupNode({ ...w, x: a.x ?? w.x, y: a.y ?? w.y }), id: a.id };
  },
  partAt = a => (a.x === undefined ? startOf(a) : a);
function planNet() {
  const pl = G.plan,
    k = [G.t | 0, pl.parts.map(a => a.st).join()].join();
  if (planNet.k === k && planNet.p === pl) return planNet.v;
  const L = pl.parts.filter(a => !['gone', 'done'].includes(a.st)),
    camp = campRadio() ? node.camp() : null,
    in_ = new Set(
      L.filter(
        a =>
          isTeam(a.who) ||
          G.teams.some(t => !isIdle(t) && leads(t).length && dist(t, partAt(a)) < GROUPS.near) ||
          (camp && partNode(a) && commPath(camp, partNode(a))),
      ),
    );
  let more = in_.size > 0;
  while (more) {
    more = false;
    for (const a of L)
      if (
        !in_.has(a) &&
        [...in_].some(
          b => dist(partAt(a), partAt(b)) < (a.who === b.who ? 900 : GROUPS.near) || (partNode(a) && partNode(b) && commPath(partNode(b), partNode(a))),
        )
      ) {
        in_.add(a);
        more = true;
      }
  }
  Object.assign(planNet, { k, p: pl, v: in_ });
  return in_;
}
const partHears = a => planNet().has(a);
// Nobody of yours can be heard out there: whoever leads the assault gives the word at the hour
function starterWord() {
  const pl = G.plan;
  if (pl.word || G.t < pl.at + 5 || planNet().size) return;
  const a = pl.parts.find(q => q.job === 'assault' && q.st === 'place');
  if (!a) return;
  pl.word = { w: 'go', t: G.t, by: a.who };
  for (const q of pl.parts) if (!['gone', 'done'].includes(q.st)) q.word = { w: 'go', t: G.t };
}
// The code word. It is short, and means nothing to whoever listens
function planWord(w) {
  const pl = G.plan;
  if (!planOn('set', 'run')) return { ok: false, why: 'There is no raid under way.' };
  const L = pl.parts.filter(a => !['gone', 'done', 'after'].includes(a.st)),
    heard_ = L.filter(partHears);
  if (campRadio()) transmit([node.camp()], pl.words[w], { key: G.key, method: 'voice' });
  if (!heard_.length) return { ok: false, why: 'Nobody out there can hear us. Whoever leads the assault will start it at the hour.' };
  for (const a of heard_) a.word = { w, t: G.t };
  pl.word = { w, t: G.t };
  planSay(
    'radio',
    `${pl.words[w]}. ${heard_.length === L.length ? 'All of them heard it.' : `Heard by ${listOf(heard_.map(partName))}. No answer from ${listOf(L.filter(a => !heard_.includes(a)).map(partName))}.`}`,
  );
  if (w === 'off') for (const a of heard_) if (a.st === 'home') a.st = 'done';
  return { ok: true, heard: heard_.map(a => a.id) };
}
// A short word when they are in place
function partReady(a) {
  if (a.told || !partHears(a)) return;
  a.told = G.t;
  const g = grpOf(a.who);
  if (g && g.radio) g.charge = Math.max(0, g.charge - 0.3);
  a.rep = { x: a.x, y: a.y, t: G.t, note: 'In place' };
  planSay('radio', `${partName(a)}, ${PLAN_JOBS[a.job][0].toLowerCase()}: ready.`, a);
}
// Has this part gone in, or does it wait?
function partGoes(a) {
  const pl = G.plan,
    g = grpOf(a.who),
    D = pl.true[a.id] || {},
    w = a.word && a.word.w === 'go' ? a.word.t : null;
  if (pl.onward) return pl.parts.every(q => q.st !== 'move'); // they go on together
  if (!g) return w !== null;
  if (D.word === 'early' && G.t >= pl.at - 10) return true;
  if (D.word === 'own' && G.t >= pl.at + 5) return true;
  if (w !== null) return G.t >= w + (D.word === 'slow' ? 12 : 0);
  // no word: a hothead has waited long enough
  return g.trait === 'hothead' && G.t >= pl.at + PLAN.waits.hothead;
}
function planStep(dt) {
  const pl = G.plan;
  if (!pl) return;
  if (planOn('calling', 'meeting')) {
    // taken on the way, or sent somewhere else: then nobody of ours is at the table
    const t = teamOf(pl.host);
    if (!t || !leads(t).length || !t.tasks.some(k => k.kind === 'meet')) {
      planSay('warn', 'None of us is at the meeting any more. The leaders went home.');
      return planEnd('no host');
    }
    return pl.st === 'calling' && meetGoing();
  }
  if (pl.st === 'offer') {
    if (G.t > pl.until) planAnswer(false);
    return;
  }
  if (pl.st === 'after') {
    if (G.t > pl.until) planShare('even', null);
    return;
  }
  if (!planOn('set', 'run')) return;
  if (pl.look && !pl.onward && !pl.looked && G.t >= pl.at - 35) lastLook();
  for (const a of pl.parts) partStep(a, dt);
  starterWord();
  // the hour is long past, and those who were to go in are not there: the others do not wait for ever
  if (
    pl.st === 'set' &&
    G.t > pl.at + PLAN.stood &&
    !pl.parts.some(a => PLAN.power[a.job] && a.job !== 'over' && !['home', 'back', 'after', 'gone', 'done'].includes(a.st) && a.word)
  )
    for (const a of pl.parts) if (['place', 'fight', 'rally', 'move'].includes(a.st)) isTeam(a.who) ? teamBack(a, teamOf(a.who)) : planBack(a, 'enough');
  if (pl.st === 'set' && pl.parts.some(a => a.st === 'fight' && PLAN.power[a.job] && a.job !== 'over')) planFight();
  if (pl.st === 'run' && !pl.ended && G.t >= pl.next) planRound();
  const L = pl.parts;
  if (L.every(a => ['after', 'gone', 'done'].includes(a.st)) || (pl.ended && G.t > pl.ended + PLAN.after)) planOver();
}
function partStep(a, dt) {
  const pl = G.plan,
    g = grpOf(a.who),
    D = pl.true[a.id] || {};
  if (['gone', 'done', 'after'].includes(a.st)) return;
  if (!g) return teamPart(a);
  a.people = a.people.filter(i => P(i) && P(i).st === 'ok');
  if (g.over || !a.people.length) return void (a.st = 'gone');
  if (a.st === 'home') {
    if (D.stay) return void (G.t > a.home + 60 && (a.st = 'done'));
    if (G.t < a.home + (D.time || 0)) return;
    if (!(g.task && g.task.kind === 'plan') && (!groupAtHome(g) || (g.task && g.task.kind !== 'home'))) return; // away on something else, and not back yet
    if (!g.task || g.task.kind !== 'plan') groupTake(g, { kind: 'plan', x: pl.target.x, y: pl.target.y });
    partStart(a);
    return;
  }
  if (a.hide > G.t) return;
  // soldiers on the way, or near where they wait
  if (a.st !== 'fight') {
    const e = asGroup(g, a);
    if (R() < loudOf(a) && soldiersNear(e, dt)) {
      fromGroup(g, a, e);
      if (a.st === 'gone' || a.st === 'back') planSee(a);
      return;
    }
    fromGroup(g, a, e);
    if (a.st === 'gone') return;
  }
  if (a.word && a.word.w !== 'go' && a.st !== 'back') return planBack(a, a.word.w === 'off' ? 'off' : 'word');
  if (a.st === 'rally') {
    if (G.t >= a.off + (D.time || 0)) a.st = 'move';
    else return;
  }
  if (a.st === 'move') {
    if (partMove(a, dt)) {
      a.st = 'place';
      a.in = G.t;
    }
    return;
  }
  if (a.st === 'back') {
    if (partMove(a, dt)) a.st = 'after';
    return;
  }
  if (a.st === 'place') {
    partReady(a);
    if (a.job === 'divert') {
      if (G.t < pl.at - 25) return;
      pl.divert = true;
      alertUp(ENEMY.up.seen);
      dispatch(a, 300, 'search', rr(3, 10));
      return planBack(a, 'done');
    }
    if (partGoes(a)) {
      a.st = 'fight';
      if (D.join) Object.assign(a, { was: a.job, job: 'assault' }); // the screen goes on showing what was agreed
      a.went = G.t;
      return;
    }
    const wait = PLAN.waits[g.trait];
    if (!a.word && g.trait !== 'hothead' && G.t > pl.at + wait) {
      gnote(g, {
        kind: 'fact',
        tone: 'warn',
        x: a.x,
        y: a.y,
        say: 'WENT BACK FROM',
        text: `We waited ${wait} minutes past the hour for the word, and heard nothing. We came away.`,
      });
      planBack(a, 'enough');
    }
  }
}
// One of the six with a job: a team like any other, which keeps to the plan
function teamPart(a) {
  const t = teamOf(a.who),
    pl = G.plan;
  if (!t || !leads(t).length) return void (a.st = 'gone');
  Object.assign(a, { x: t.x, y: t.y });
  if (a.st === 'home') {
    // wherever they are by now, they leave in time
    if (G.t >= (a.chk || 0)) {
      a.chk = G.t + 10;
      a.home = Math.min(a.home, (planTimes(a) || a).home);
    }
    if (G.t < a.home) return;
    const how = a.by === 'foot' ? 'hidden' : 'drive',
      ks = planLegs(a).map(l => ({ kind: l.at === 'pos' ? 'planpos' : 'move', x: l.to.x, y: l.to.y, how: l.how === 'drive' ? how : 'hidden', picked: true }));
    // told at the meeting, or at camp before they left. Nothing goes over the air
    order(t, ks, { byRunner: true });
    a.st = 'move';
    return;
  }
  const k = t.tasks[0];
  if (a.word && a.word.w !== 'go' && !['back', 'after'].includes(a.st)) return teamBack(a, t);
  if (a.st === 'move' && k && k.kind === 'planpos' && k.there) {
    a.st = 'place';
    partReady(a);
  }
  if (a.st === 'move' && !t.tasks.some(q => q.kind === 'planpos')) a.st = 'done'; // you sent them somewhere else
  if (a.st === 'place') {
    if (a.job === 'divert') {
      if (G.t < pl.at - 25) return;
      pl.divert = true;
      alertUp(ENEMY.up.seen);
      dispatch(a, 300, 'search', rr(3, 10));
      return teamBack(a, t);
    }
    if (partGoes(a)) Object.assign(a, { st: 'fight', went: G.t });
  }
  if (a.st === 'back' && k && k.kind === 'planafter' && k.there) a.st = 'after';
}
function teamBack(a, t) {
  a.st = 'back';
  const to = G.plan.after;
  t.tasks = [
    { kind: 'planafter', x: to.x, y: to.y, how: 'hidden' },
    { kind: 'return', how: 'hidden' },
  ];
  t.path = [];
  t.work = 0;
}
GOAL_TASK.planwait = t => !G.plan || !partsOf(t.id).length || partsOf(t.id)[0].st !== 'home';
GOAL_TASK.planpos = (t, k) => !G.plan || !!k.done || !partsOf(t.id).length;
GOAL_TASK.planafter = (t, k) => !G.plan || !!k.done || G.plan.st === 'after' || t.work > PLAN.after;
// Someone creeps up just before the hour and counts
function lastLook() {
  const pl = G.plan,
    a = pl.parts.find(q => q.who === pl.look && ['place', 'move', 'rally'].includes(q.st)) || pl.parts.find(q => q.job === 'over' && q.st === 'place'),
    T = planTarget(pl.target);
  if (!a || !T) return;
  const g = grpOf(a.who),
    was = planGuess(pl.target),
    sk = g ? g.skill : has(teamOf(a.who), 'scout') ? 1 : 0.7;
  if (dist(a, pl.target) > 900) return;
  const n = Math.max(0, T.guards + (R() < sk ? 0 : pick([-2, 2]))),
    say = `${partName(a)} took a last look: ${n} on guard${was === null ? '' : n === was ? ', as we thought' : `, not ${was}`}${pl.leak && R() < sk ? '. They look ready for something' : ''}.`;
  pl.looked = { n, t: G.t };
  if (partHears(a)) planSay(n > (was ?? n) || pl.leak ? 'warn' : 'info', say);
}
// Camp learns of a part that ran into soldiers, if it can still call
function planSee(a) {
  if (partHears(a))
    planSay('bad', `${partName(a)} ran into soldiers near ${locName(a)}${a.st === 'gone' ? ', and nobody answers any more' : ' and is falling back'}.`, a);
  const q = G.plan.quiet;
  if (a.job === 'over' && !q) G.plan.quiet = true;
}

// ---------- The raid ----------
const planIn = j => G.plan.parts.filter(a => a.st === 'fight' && (!j || a.job === j)),
  partPower = a => {
    const g = grpOf(a.who);
    return strength(partPeople(a)) * (g ? 0.5 + 0.6 * g.skill : 1.1) * (PLAN.power[a.job] || 0);
  };
function planFight() {
  const pl = G.plan,
    T = planTarget(pl.target);
  pl.st = 'run';
  pl.f = { t: G.t, n: T ? T.guards : 0, n0: T ? T.guards : 0, down: 0, lines: [], round: 0, help: null };
  pl.next = G.t;
  heat(pl.target, 45);
  bheat(pl.target, 45);
  alertUp(ENEMY.up.seen);
  planSay('warn', `Shooting at ${pl.name}.`);
  if (!T) return;
  // who comes to help them, and when
  const H = PLAN.help,
    stop = T.at === GOALS.stop,
    p = G.patrols.filter(q => isFree(q) && dist(q, T) < H.near).sort((a, b) => dist(a, T) - dist(b, T))[0],
    n = stop ? (p ? p.n : 0) : sendHelp(between(H.n));
  if (n > 0) pl.f.help = { n, at: G.t + rr(...H.after) + (pl.divert ? H.late : 0), pat: stop && p ? p.id : null };
}
const ifOf = (a, k) => {
  const i = a.ifs.find(q => q.if === k),
    g = grpOf(a.who);
  // told only their own part, or a leader who does as they please: it may not come to it
  return i && (!g || R() < planKeep(g) * (G.plan.tell === 'all' ? 1 : 0.85)) ? i.then : null;
};
function planRound() {
  const pl = G.plan,
    f = pl.f,
    T = planTarget(pl.target),
    line = (text, a) => f.lines.push({ t: G.t, text, who: a ? a.who : null, job: a ? a.job : null });
  pl.next = G.t + PLAN.round;
  f.round++;
  if (T) f.n = Math.min(f.n, T.guards);
  // those who have had enough, or whose orders say so
  for (const a of planIn()) {
    const D = pl.true[a.id] || {};
    if (D.leave && f.round > D.leave && a.job !== 'block') {
      line(`The ${partName(a)} left before it was over.`, a);
      a.left = true;
      planBack(a, 'enough');
    } else if (a.word && a.word.w === 'back') isTeam(a.who) ? teamBack(a, teamOf(a.who)) : planBack(a, 'word');
  }
  const over = pl.parts.find(a => a.job === 'over' && ['place', 'fight'].includes(a.st)),
    blk = pl.parts.find(a => a.job === 'block' && ['place', 'fight'].includes(a.st));
  // trucks
  const h = f.help;
  if (h && !h.done && G.t >= h.at - (over ? 6 : 0)) {
    if (!h.seen) {
      h.seen = true;
      line(`${over ? 'Overwatch called it: trucks' : 'Trucks'} on the road with ${h.n} soldiers.`, over);
      planSay('warn', `Trucks are coming to help ${pl.name}.`);
      for (const a of planIn()) if (ifOf(a, 'trucks') === 'back') leaveNow(a);
    }
    if (G.t >= h.at) {
      h.done = true;
      const how = blk && ifOf(blk, 'trucks');
      if (blk && how === 'join') {
        Object.assign(blk, { was: blk.job, job: 'assault' });
        blk.st = 'fight';
        line(`The ${partName(blk)} left the road to join the assault.`, blk);
      }
      if (blk && blk.job === 'block' && how === 'blow' && R() < PLAN.blow) line(`The ${partName(blk)} blew the road in front of them.`, blk);
      else if (blk && blk.job === 'block') {
        const us = strength(partPeople(blk)) * ODDS.ambush,
          win = R() < us / (us + foeStrength(h.n));
        if (win) {
          line(`The ${partName(blk)} stopped the trucks on the road.`, blk);
          hurtPart(blk, 0.08);
        } else {
          line(`The trucks broke through the ${partName(blk)}.`, blk);
          hurtPart(blk, 0.2);
          f.n += h.n;
          f.more = h.n;
        }
      } else {
        line(`${h.n} more soldiers got there, and nobody held the road.`);
        f.n += h.n;
        f.more = h.n;
      }
    }
  }
  if (pl.quiet && !f.quiet) {
    f.quiet = true;
    for (const a of planIn()) if (ifOf(a, 'quiet') === 'back') leaveNow(a);
  }
  const A = planIn().filter(a => PLAN.power[a.job]),
    front = A.filter(a => a.job !== 'over');
  if (!front.length) return planDone(false);
  if (over && !A.includes(over)) A.push(over); // they fire from where they are
  const flank = front.some(a => a.job === 'flank'),
    us = A.reduce((s, a) => s + partPower(a), 0),
    ready = f.round > PLAN.surprise || pl.leak,
    foe =
      foeStrength(f.n) *
      PLAN.hard *
      (flank ? 1 : PLAN.noFlank) *
      (over ? 1 : PLAN.noOver) *
      (isNight() ? 1 : PLAN.day) *
      (pl.leak ? PLAN.warned : 1) *
      (ready ? 1 : 0.5),
    share = us / Math.max(0.01, us + foe);
  let down = 0;
  for (let i = 0; i < f.n; i++) if (R() < PLAN.kill * share * 2) down++;
  if (down) {
    f.n -= down;
    f.down += down;
    if (T) {
      const real = Math.min(down, T.guards);
      T.guards -= real;
    }
  }
  for (const a of A) {
    const n = hurtPart(a, PLAN.hit * PLAN.risk[a.job] * (1 - share) * 2);
    if (n && ifOf(a, 'hit') === 'back') leaveNow(a);
  }
  // your own bullets
  if (flank && front.some(a => a.job === 'assault') && R() < PLAN.fire[+(front.every(a => a.fire) && !planCross().length)]) {
    const a = pick(front);
    if (hurtPart(a, 1, 1)) {
      line(`Someone of the ${partName(a)} was hit by our own fire.`, a);
      pl.own = a.id;
    }
  }
  const left = pl.parts.reduce((s, a) => s + partPeople(a).length, 0);
  if (f.n <= f.n0 * PLAN.goal[pl.goal] && f.round >= 2) return planDone(true);
  if (!T && f.round >= 2) return planDone(false);
  if (left <= pl.n0 * PLAN.leave || f.round >= PLAN.rounds) return planDone(false);
}
function leaveNow(a) {
  if (a.st !== 'fight') return;
  isTeam(a.who) ? teamBack(a, teamOf(a.who)) : planBack(a, 'word');
}
// Each of them, by chance. most: no more than so many. Returns how many were lost
function hurtPart(a, risk, most = 99) {
  const g = grpOf(a.who);
  if (!g) {
    const t = teamOf(a.who),
      n = t ? alive(t).length : 0;
    if (t && risk < 1) for (const p of alive(t)) if (R() < risk * 0.7 && G.teams.includes(t)) casualties(t, 0.5);
    return n - (teamOf(a.who) ? alive(teamOf(a.who)).length : 0);
  }
  const e = asGroup(g, a);
  let n = 0;
  for (const p of partPeople(a)) {
    if (n >= most || R() >= risk) continue;
    // most who are hit get away with it, hurt
    if (R() < 0.45 && most > 1) {
      p.wound = 2880;
      continue;
    }
    loseMember(e, p, R() < 0.2 && most > 1 ? 'taken' : 'gone');
    n++;
  }
  fromGroup(g, a, e);
  return n;
}
function planDone(win) {
  const pl = G.plan,
    f = pl.f,
    T = planTarget(pl.target);
  pl.ended = G.t;
  pl.win = win && !!T;
  if (T && f.down) {
    alertUp(ENEMY.up.kill * f.down);
    reprisal(T, 'the soldiers there were attacked');
  }
  if (pl.win) {
    if (pl.goal === 'gen' && G.posts.includes(T)) burnPost(null, T);
    if (pl.goal === 'loot' || pl.goal === 'clear') {
      const k = clamp(f.n0 / 7, 0.5, 1.5) * (pl.goal === 'loot' ? 1 : 0.6);
      pl.pile = Object.fromEntries(Object.entries(rollHaul(PLAN.haul)).map(([i, v]) => [i, Math.round(v * k) + ((pl.pile || {})[i] || 0)]));
    }
    if (pl.goal === 'free') {
      const L = heldAt(T);
      pl.freed = L.map(p => p.id);
      if (L.length) {
        // they come away with whoever of the six is there, and otherwise on their own feet
        const t = pl.parts.map(a => isTeam(a.who) && teamOf(a.who)).find(Boolean) || addTeam(L[0].id.toUpperCase(), [], null, T);
        setFree(t, L);
        if (!t.tasks.length) t.tasks = [{ kind: 'return', how: 'hidden' }];
      }
    }
  }
  if (pl.win && planNext()) return;
  truth(
    `The planned raid on ${pl.name} ${pl.win ? 'did what it was meant to' : 'failed'}: ${f.down} soldiers down, ${pl.n0 - pl.parts.reduce((s, a) => s + partPeople(a).length, 0)} of ours lost.`,
  );
  dispatch(pl.target, 600, 'search', rr(12, 40));
  if (partHearsAny())
    planSay(
      pl.win ? 'good' : 'bad',
      pl.win ? `It is done. Everyone is on the way to the rally point.` : `It did not work. Everyone who can is on the way to the rally point.`,
    );
  for (const a of pl.parts) if (!['back', 'after', 'gone', 'done'].includes(a.st)) isTeam(a.who) ? teamBack(a, teamOf(a.who)) : planBack(a, 'done');
}
// One objective is done, and there is another. Whoever went in goes on to it, and starts without a new word
function planNext() {
  const pl = G.plan,
    L = planIn(),
    n = L.reduce((s, a) => s + partPeople(a).length, 0);
  if (!pl.more.length || !L.some(a => ['assault', 'flank'].includes(a.job)) || n <= pl.n0 * PLAN.leave) return false;
  const down = (pl.downs || 0) + pl.f.down,
    k = pl.more.shift(),
    T = planTarget(k);
  Object.assign(pl, {
    st: 'set',
    ended: 0,
    downs: down,
    looked: null,
    onward: true,
    at: G.t + 30,
    target: { x: k.x, y: k.y, id: k.id },
    name: T ? planName(T) : locName(k),
  });
  if (pl.goal === 'gen' && !G.posts.includes(T)) pl.goal = 'clear';
  for (const a of L) {
    const from = { x: a.x, y: a.y };
    a.pos = planPos(a.job, from);
    a.st = 'move';
    a.told = 0;
    if (isTeam(a.who)) {
      const t = teamOf(a.who);
      Object.assign(t, { path: [], work: 0, tasks: [{ kind: 'planpos', x: a.pos.x, y: a.pos.y, how: 'hidden' }] });
    } else Object.assign(a, { leg: null, legs: [{ how: 'hidden', at: 'pos', to: a.pos, path: [...planWay(from, a.pos, 'hidden')] }] });
  }
  if (partHearsAny()) planSay('good', `The first objective is done. They are going on to ${pl.name}.`);
  return true;
}
const partHearsAny = () => G.plan.parts.some(a => a.st !== 'gone' && partHears(a));

// ---------- Afterwards ----------
function planOver() {
  const pl = G.plan,
    f = pl.f;
  if (!f) {
    // nobody fired a shot
    for (const a of pl.parts) if (a.st !== 'gone' && !isTeam(a.who)) partHome(a);
    planSay('info', 'Everyone is on the way home. The raid did not happen.');
    if (pl.parts.some(a => a.word && a.word.w === 'off') === false)
      for (const g of planGroups()) if (!(pl.true[partsOf(g.id)[0].id] || {}).stay) bondUp(g, PLAN.bond.stood);
    return planEnd('called off');
  }
  pl.st = 'after';
  pl.until = G.t + PLAN.after;
  const B = PLAN.bond,
    over = pl.parts.find(a => a.job === 'over' && a.st !== 'gone');
  pl.tale = [];
  for (const g of planGroups()) {
    const L = partsOf(g.id),
      dead = L.reduce((s, a) => s + (a.dead || 0), 0),
      D = L.map(a => pl.true[a.id] || {}),
      came = L.some(a => a.went || a.in),
      hide = g.trait === 'proud';
    bondUp(g, (pl.win ? B.won : B.lost) + dead * B.dead + (came ? B.came : 0), came ? B.team : 0);
    pl.tale.push({
      who: g.id,
      name: first(g.leader),
      text: !came
        ? D.some(d => d.stay)
          ? 'We could not come. Something came up at home.'
          : 'We never got there.'
        : `${pl.win ? 'We did our part.' : 'It was too much for us.'}${dead ? (hide ? '' : ` We lost ${dead}.`) : ' All of us are here.'}${L.some(a => a.left) ? (hide ? '' : ' We pulled out early. I would do it again.') : ''}`,
      dead: hide ? null : dead,
    });
    // what overwatch saw of it, when it was not they who watched
    if (over && over.who !== g.id) {
      const saw = [];
      for (const a of L) {
        const d = pl.true[a.id] || {};
        if (a.left) saw.push('left before it was over');
        if (d.word === 'early' && a.went) saw.push('went in before the word');
        if (d.word === 'own' && a.went) saw.push('did not wait for the word');
        if (d.word === 'slow' && a.went) saw.push('were slow to go in');
        if (d.pos && a.in) saw.push('were not where the plan had them');
        if (d.time > 10 && a.in) saw.push('came late');
        if (d.join && a.went) saw.push('left their place to join the assault');
      }
      if (hide && dead) saw.push(`carried off ${dead} of their own`);
      if (saw.length)
        pl.tale.push({ who: over.who, name: partName(over), about: g.id, text: `From up there we saw it: the ${g.name} ${listOf([...new Set(saw)])}.` });
    }
  }
  pl.sum = {
    win: pl.win,
    down: f.down + (pl.downs || 0),
    lost: pl.n0 - pl.parts.reduce((s, a) => s + partPeople(a).length, 0),
    missing: pl.parts.filter(a => a.st === 'gone').map(partName),
  };
  planSay(
    pl.win ? 'good' : 'warn',
    `Back at the rally point: ${pl.sum.lost ? `${pl.sum.lost} missing` : 'nobody missing'}${pl.pile ? `, and ${loadWords(pl.pile)} to share` : ''}. They are waiting to talk it over.`,
    pl.after,
  );
}
const planGroups = () => [...new Set(G.plan.parts.map(a => a.who))].map(grpOf).filter(g => g && !g.over);
function partHome(a) {
  const g = grpOf(a.who);
  if (!g || g.over) return;
  if (a.car) R() < PLAN.cars.lost && a.st === 'gone' ? (a.car = null) : a.car === 'town' ? carBack(a) : truckBack(a);
  Object.assign(g, { x: a.x ?? g.x, y: a.y ?? g.y });
  groupTake(g, { ...groupHome(g), kind: 'home' });
}
function truckBack(a) {
  const tr = G.trucks.find(q => q.id === a.car);
  if (tr) tr.owner = null;
  a.car = null;
}
// share: 'us', 'even' or 'them'. blame: 'me', the id of a group, or null
function planShare(share, blame) {
  const pl = G.plan;
  if (!pl || pl.st !== 'after') return { ok: false, why: 'Nobody is waiting to talk.' };
  const B = PLAN.bond,
    L = planGroups();
  if (pl.pile) {
    const k = { us: 1, even: 0.5, them: 0 }[share],
      ours = Object.fromEntries(Object.entries(pl.pile).map(([i, v]) => [i, Math.round(v * k)]));
    if (loadWords(ours)) {
      const q = addCache(pl.after, ours);
      heardSupply({ kind: 'cache', id: q.id, x: q.x, y: q.y, gone: 0, t: G.t, has: Object.fromEntries(HAULS.map(i => [i, q[i]])) });
      planSay('good', `Our share is hidden at the rally point: ${loadWords(ours)}.`, pl.after);
    }
    for (const g of L) {
      bondUp(g, B.share[share]);
      if (share === 'them') trustUp(townOf(g.town), 4);
    }
  }
  if (blame === 'me') for (const g of L) bondUp(g, pl.win ? 1 : B.me);
  else if (blame) {
    const g = grpOf(blame),
      earned = partsOf(blame).some(a => {
        const d = pl.true[a.id] || {};
        return a.left || d.stay || d.word || d.time > 10 || d.join;
      });
    if (g && !g.over) {
      bondUp(g, B.blame * (earned ? 0.5 : 1), earned ? 4 : 0); // told the truth, they may do better
      for (const o of L) if (o !== g) bondUp(o, earned ? 3 : B.wrong);
    }
  }
  grp(() => {
    for (const a of pl.parts) if (!isTeam(a.who)) partHome(a);
  });
  for (const g of L) groupCheck(g) && groupQuit(g);
  planEnd(pl.win ? 'won' : 'lost');
  return { ok: true };
}

// ---------- A leader calls the meeting ----------
function planOwn() {
  const O = PLAN.own;
  if (G.plan || Math.floor(hour()) !== O.hour || G.planAsked === day()) return;
  G.planAsked = day();
  for (const g of liveGroups()) {
    if (ledBy(g) || g.task || g.rest > G.t || !groupAtHome(g) || bondOf(g).trust < O.trust || !groupLink(g)) continue;
    const T = [...G.posts.filter(p => !(p.down > G.t)), ...G.holds].filter(
      q => q.guards > 0 && g.watched[q.id] && dist(q, groupHome(g)) < GROUPS.reach.valley,
    )[0];
    if (!T || R() > O.chance * (g.trait === 'hothead' ? 2 : g.trait === 'careful' ? 0.6 : 1)) continue;
    const pl = (G.plan = newPlan(T, groupHome(g), null));
    Object.assign(pl, {
      st: 'offer',
      from: g.id,
      until: G.t + O.wait,
      name: planName(T),
      here: [g.id],
      wants: g.trait === 'hothead' ? 'over' : g.trait === 'careful' ? 'assault' : 'block',
    });
    if (G.posts.includes(T) && !G.known.posts.some(p => p.id === T.id)) G.known.posts.push({ id: T.id, x: T.x, y: T.y, t: G.t });
    planSay(
      'info',
      `${first(g.leader)} of the ${g.name} wants to raid ${pl.name}, and asks us to be the ${PLAN_JOBS[pl.wants][0].toLowerCase()}. They want an answer by this time tomorrow.`,
      groupHome(g),
    );
    return;
  }
}
// who: the team of yours that takes the job. It goes to their town, and the plan is made there
function planAnswer(yes, who) {
  const pl = G.plan;
  if (!pl || pl.st !== 'offer') return { ok: false, why: 'Nobody is waiting for an answer.' };
  const g = grpOf(pl.from),
    B = PLAN.bond;
  if (yes) {
    const t = teamOf(who);
    if (!t || !leads(t).length || atRadio(t)) return { ok: false, why: 'One of the six has to go.' };
    const r = paceOrder(t, [{ kind: 'meet', x: pl.meet.x, y: pl.meet.y, how: t.how }], {});
    if (!r.ok) return r;
    Object.assign(pl, { st: 'calling', host: t.id, asked: [{ id: g.id, st: 'here' }] });
    bondUp(g, B.yes, 2);
    return { ok: true };
  }
  G.plan = null;
  if (!g || g.over) return { ok: true };
  bondUp(g, B.no);
  grp(() => {
    if (g.trait !== 'careful' && R() < PLAN.own.alone * (g.trait === 'hothead' ? 1.5 : 1)) {
      truth(`The ${g.name} went without you.`);
      groupTake(g, { kind: 'raid', x: pl.target.x, y: pl.target.y, own: true });
    }
  });
  return { ok: true };
}
// A plan of theirs: once you sit down, your team already has the job they had in mind for it
{
  const fill = planFill;
  planFill = () => {
    fill();
    const pl = G.plan;
    if (pl.from && teamOf(pl.host)) {
      PLAN_SET.add(pl, { who: pl.host, job: pl.wants });
      if (pl.wants === 'assault')
        for (const a of pl.parts) if (a.who === pl.from && a.job === 'assault') Object.assign(a, { job: 'flank', pos: planPos('flank', startOf(a)) });
    }
  };
}

// ---------- Into the rules ----------
{
  const step_ = groupStep,
    steps = groupsStep,
    tick = groupsTick,
    order_ = groupOrder,
    check = groupCheck,
    quit = groupQuit;
  // half a group on a raid is not a group that has come to an end, and counts its losses with the rest
  groupCheck = g => (g.part ? (g.people = g.people.filter(i => P(i) && P(i).st === 'ok')).length > 0 : check(g));
  groupQuit = g => {
    if (!g.part) return quit(g);
    const q = quitAs(g);
    return (q === 'first' && g.lost > 0) || (q === 'heavy' && g.was.people.length - g.lost <= g.was.n0 * GROUPS.own.heavy);
  };
  // while they are on a raid that was planned, planStep moves them
  groupStep = (g, dt) => {
    if (!(g.task && g.task.kind === 'plan')) return step_(g, dt);
    const L = G.plan ? partsOf(g.id) : [],
      a = L.find(q => !['gone', 'done'].includes(q.st) && q.x !== undefined);
    if (!L.length || !a) {
      g.people = g.people.filter(i => P(i) && ['ok', 'held'].includes(P(i).st));
      return groupCheck(g) ? groupTake(g, { ...groupHome(g), kind: 'home' }) : undefined;
    }
    Object.assign(g, { x: a.x, y: a.y, still: +(a.st === 'place'), there: a.st === 'place' });
    if (g.radio) g.charge = Math.max(0, g.charge - dt * 0.028);
  };
  groupsStep = dt => {
    steps(dt);
    if (G.plan) grp(() => planStep(dt));
  };
  groupsTick = () => {
    tick();
    if (G.groups && liveGroups().length) grp(planOwn);
  };
  // whoever has a part in a raid that is agreed is not sent off on something else without a word
  groupOrder = (g, kind, at, o) => {
    if (planOn('set', 'run', 'after') && partsOf(g.id).length && ['watch', 'raid', 'convoy', 'findcar', 'meet'].includes(kind))
      return { ok: false, why: `The ${g.name} has a part in the raid on ${G.plan.name}. Call that off first.` };
    return order_(g, kind, at, o);
  };
}
