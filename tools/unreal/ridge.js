// The group in the hills across from the cabin. Rules only, no screen. Loaded after raidplan.js, in the same script as the rule files,
// none of which it changes. They were there before you came: you have to find them, nobody chooses their leader, and they are asked,
// not ordered. One of the six can go and live with them. Then you hear what they do, and they say yes more often.
// True: G.hills { x, y, n, trait, skill, met }, and once they are met an ordinary group in G.groups with ridge: true. Its trust in you is
// g.bond, like that of any group. Believed: G.known.ridge { x, y, r, signs }, the circle in which they must be.
//   ridgeSeek(team)              sends someone to look for them
//   ridgeJoin(team), ridgeGift(team)   one of the six goes to live with them; brings them food and ammunition
//   ridgeFriend(g)               the team of the one who lives with them, or undefined
//   ridgeHope(g, kind)           in words: how likely they are to say yes
const RIDGE = {
  on: true,
  at: { x: 2010, y: 6520 }, // the wooded hill south of the cabin, over the creek
  people: [6, 8],
  skill: [0.6, 0.9],
  trust: 35,
  team: 10,
  near: 230, // how close you can come before someone speaks to you
  sign: { smoke: 0.3, voice: 0.2, town: 0.35, prints: 0.5 }, // chance each time there is an occasion for it
  circle: [1000, 700, 480, 320], // how well you know where they are, by how many signs you have
  seek: { mins: 360, hour: 0.3 }, // the longest search, and the chance an hour in a circle of 500 m
  ask: { base: 0.12, trust: 0.007, friend: 0.2, again: 0.25, nag: 720 },
  kind: { watch: 0.25, convoy: -0.02, raid: -0.12, planmeet: 0.35, home: 1 },
  did: 4, // trust when something you asked for is done
  friend: 2, // a day with one of yours among them
  gift: { food: 6, ammo: 4, day: 8 },
};
Object.assign(TASK, {
  hseek: 'Looking for people in the hills',
  hjoin: 'On the way to the hills',
  hstay: 'Living with the group in the hills',
  hgift: 'Taking supplies to the hills',
});
Object.assign(VERB, { hseek: 'SEARCH THE HILLS AT', hjoin: 'JOIN THE GROUP AT', hstay: 'STAY AT', hgift: 'TAKE SUPPLIES TO' });
// Their place is on no list of places, so that neither the map nor the other groups give it away
if (!PLACE.RIDGE) Object.defineProperty(PLACE, 'RIDGE', { value: { id: 'RIDGE', name: 'their hideout', kind: 'hide', ...RIDGE.at, n: 0 }, enumerable: false });
const ridgeGroup = () => G.groups.find(g => g.ridge),
  ridgeFriend = g => G.teams.find(t => t.tasks[0] && t.tasks[0].kind === 'hstay' && t.tasks[0].to === g.id),
  ridgeDice = (...a) => planHash(G.seed, 'ridge', ...a);
// They belong to no town. Where a rule needs one, there is one for as long as it takes
let ridgeTown = null;
function asRidge(g, f) {
  if (!g || !g.ridge || ridgeTown) return f();
  ridgeTown = { id: 'RIDGE', radio: false, ally: true, known: true, trust: bondOf(g).trust, pool: 0 };
  const was = ridgeTown.trust;
  G.towns.push(ridgeTown);
  try {
    return f();
  } finally {
    G.towns = G.towns.filter(o => o !== ridgeTown);
    bondUp(g, ridgeTown.trust - was);
    ridgeTown = null;
  }
}
function ridgeFit() {
  if (G.hills) return;
  const r = (k, [a, b]) => a + (b - a) * ridgeDice(k);
  G.hills = {
    ...RIDGE.at,
    n: Math.round(r('n', RIDGE.people)),
    skill: r('skill', RIDGE.skill),
    trait: ['careful', 'hothead', 'proud', 'steady'][Math.floor(ridgeDice('trait') * 4)],
    met: 0,
  };
}

// ---------- Finding them ----------
function ridgeSign(k, text, t) {
  const A = G.known.ridge || (G.known.ridge = { signs: {} });
  if (A.signs[k]) return false;
  A.signs[k] = G.t;
  const n = Object.keys(A.signs).length,
    r = RIDGE.circle[Math.min(n, RIDGE.circle.length) - 1],
    a = ridgeDice('way') * 6.283;
  Object.assign(A, { r, t: G.t, x: clamp(G.hills.x + Math.cos(a) * r * 0.55, 0, W), y: clamp(G.hills.y + Math.sin(a) * r * 0.55, 0, W) });
  if (t) gsay(t, 'info', text, 'PEOPLE IN THE HILLS AT');
  else log('info', text, A);
  return true;
}
function ridgeLook() {
  const H = G.hills,
    S_ = RIDGE.sign,
    A = (G.known.ridge || { signs: {} }).signs,
    way = compass(G.camp, H),
    h = hour(),
    once = (k, ok) => {
      // one try a day for each kind of sign
      H.tried = H.tried || {};
      if (A[k] || H.tried[k] === day() || !ok()) return false;
      H.tried[k] = day();
      return R() < S_[k];
    };
  if (once('smoke', () => h > 6 && h < 8 && campPeople().length && dist(G.camp, H) < 3000 && clearAir(G.camp, H) > 0.8))
    ridgeSign(
      'smoke',
      `Thin smoke at first light over the hills to the ${way}, across the valley. It was gone in ten minutes. Soldiers do not hide their fires.`,
    );
  if (once('voice', () => h > 20 && day() > 1 && campRadio()))
    ridgeSign('voice', `A voice on the radio: four words, and gone. Not soldiers, and nobody we know. It was strong, so it was close, to the ${way}.`);
  for (const t of G.teams) {
    if (atCamp(t) || !leads(t).length || t.hunt) continue;
    const o = G.towns.find(q => q.ally && !q.wronged && q.trust >= FOLK.town.friendly && dist(PLACE[q.id], t) < 260);
    if (o && once('town', () => true))
      ridgeSign(
        'town',
        `People in ${PLACE[o.id].name} leave flour and salt under a bridge, and it is always gone by morning. It is for some who went up into the hills by ${locName(H)} before the soldiers came.`,
        t,
      );
    const d = dist(t, H);
    if (d < 700 && once('prints', () => true))
      ridgeSign('prints', 'Boot prints up here, and somebody brushed them out with a branch. They did not do it for us.', t);
    if (d < RIDGE.near && !G.patrols.some(p => !p.out && dist(p, t) < 500)) return void ridgeMeet(t);
  }
}
function ridgeMeet(t) {
  const H = G.hills;
  if (H.met) return;
  H.met = G.t;
  const o = { id: 'RIDGE', radio: false, trust: 100, pool: H.n },
    used = new Set(G.people.map(p => p.name)),
    names = NAMES.filter(n => !used.has(n)),
    c = { name: names[Math.floor(ridgeDice('name') * names.length)] || 'A neighbor', trade: 'hunter', skill: H.skill, trait: H.trait },
    had = { ...t.bag },
    g = newGroup(o, c, H.n, t);
  Object.assign(t.bag, had); // they have a radio of their own
  Object.assign(g, {
    ridge: true,
    name: 'Ridge group',
    radio: 'ham',
    x: H.x,
    y: H.y,
    sop: { fight: 'odds', far: 'town', radio: 'matters', quit: 'heavy' },
    bond: { trust: RIDGE.trust, team: RIDGE.team },
    told: 0,
  });
  g.rep.sop = { ...g.sop };
  G.cars = { ...G.cars, RIDGE: 0 };
  gsay(
    t,
    'good',
    `"That is close enough." A voice from the trees, and then ${g.people.length} people with rifles. ${c.name} leads them, and they have been up here since before the soldiers came. They will listen on our code. They take no orders from us, but we can ask.`,
    'FOUND FRIENDS AT',
    { ...groupSeenBy(g), k: 'new', town: 'RIDGE' },
  );
}
GOAL_TASK.hseek = (t, k) => {
  const H = G.hills,
    A = G.known.ridge;
  if (H.met || !A) return true;
  const inside = dist(t, H) < A.r * 1.6 + 200;
  k.seen = k.seen || 0;
  // looked at once for every ten minutes of it
  if (t.work - k.seen < 10) return false;
  k.seen = t.work;
  if (inside && grp(() => R()) < (RIDGE.seek.hour / 6) * clamp((500 / A.r) ** 2, 0.25, 1.6)) {
    grp(() => ridgeMeet(t));
    thenHome(t, k);
    return true;
  }
  if (t.work < RIDGE.seek.mins) return false;
  if (!inside || !ridgeSign('prints', 'We saw nobody, but there are boot prints up here, and somebody brushed them out with a branch.', t))
    say_(t, 'info', 'Six hours in the hills and we saw nobody. If they are here, they saw us.');
  thenHome(t, k);
  return true;
};
const ridgeAt = () => {
  const g = ridgeGroup();
  return g ? at2(g.rep) : null;
};
function ridgeGo(t, kind, at, o = {}) {
  if (!t || !leads(t).length) return { ok: false, why: 'One of the six has to go.' };
  if (atRadio(t)) return { ok: false, why: `${first(t.people[0])} is on the radio. Someone else has to go.` };
  return paceOrder(t, [{ kind, x: at.x, y: at.y, how: o.how || t.how, to: (ridgeGroup() || {}).id }], o);
}
function ridgeSeek(t, o) {
  const A = G.known.ridge;
  if (!A || ridgeGroup()) return { ok: false, why: A ? 'We have already found them.' : 'We know of nobody in the hills.' };
  return ridgeGo(t, 'hseek', A, o);
}

// ---------- One of the six with them ----------
function ridgeJoin(t, o) {
  const g = ridgeGroup();
  if (!g || !g.told || g.rep.over) return { ok: false, why: 'We know of no group in the hills.' };
  if (!t || t.people.length !== 1 || !core(P(t.people[0]))) return { ok: false, why: 'They will take in one of the six, and only one. Send that one alone.' };
  if (ridgeFriend(g)) return { ok: false, why: `${first(ridgeFriend(g).people[0])} is already with them.` };
  return ridgeGo(t, 'hjoin', g.rep, o);
}
function ridgeGift(t, o) {
  const g = ridgeGroup();
  if (!g || !g.told || g.rep.over) return { ok: false, why: 'We know of no group in the hills.' };
  if (!t || (t.carry.food < 1 && t.carry.ammo < 1)) return { ok: false, why: 'They carry neither food nor ammunition to give.' };
  return ridgeGo(t, 'hgift', g.rep, o);
}
// Walks up to them, or to their hideout if they are out. Returns the group once it is there, false while it is not, null if they gave up
function ridgeReach(t, k, dt) {
  const g = grpOf(k.to);
  if (!g || g.over) return say_(t, 'bad', 'Nobody is left up here. The fires have been cold for days.') && null;
  if (dist(g, t) < 380) return g;
  const H = groupHome(g);
  if (dist(t, H) > 60) {
    t.tasks.splice(1, 0, { ...k, x: H.x, y: H.y, there: false });
    return null;
  }
  return waited(t, k, dt, GROUPS.wait) ? say_(t, 'warn', 'We waited in the hills most of a day, and they did not come back.') && null : false;
}
GOAL_TASK.hjoin = (t, k, dt) => {
  const g = ridgeReach(t, k, dt);
  if (!g) return g === null;
  if (t.people.length > 1) return say_(t, 'warn', 'They will take in one of us, and only one.');
  groupNews(g, t);
  t.tasks.splice(1, 0, { kind: 'hstay', to: g.id, x: g.x, y: g.y, how: 'hidden', there: true });
  t.hide = 0;
  bondUp(g, RIDGE.friend, 3);
  const who = first(t.people[0]);
  return gsay(
    t,
    'good',
    `${who} is staying with the ${g.name}. They gave ${who} a place by the fire, and told them where the watch stands.`,
    'STAYING WITH FRIENDS AT',
    groupSeenBy(g),
  );
};
GOAL_TASK.hstay = () => false;
GOAL_TASK.hgift = (t, k, dt) => {
  const g = ridgeReach(t, k, dt);
  if (!g) return g === null;
  const give = {};
  for (const i of ['food', 'ammo']) {
    give[i] = Math.min(RIDGE.gift[i], Math.floor(t.carry[i] || 0));
    t.carry[i] -= give[i];
  }
  const n = give.food + give.ammo;
  if (g.gift !== day()) Object.assign(g, { gift: day(), gave: 0 });
  bondUp(g, Math.min(n, RIDGE.gift.day - g.gave));
  g.gave = Math.min(RIDGE.gift.day, g.gave + n);
  groupNews(g, t);
  gsay(
    t,
    'good',
    n ? `Gave the ${g.name} ${loadWords(give)}. ${first(g.leader)} shook our hands.` : `We had nothing left to give the ${g.name}.`,
    'SUPPLIES GIVEN AT',
    groupSeenBy(g),
  );
  thenHome(t, k);
  return true;
};

// ---------- Asked, not ordered ----------
function ridgeOdds(g, kind) {
  const Q = RIDGE.ask;
  return clamp(Q.base + bondOf(g).trust * Q.trust + (ridgeFriend(g) ? Q.friend : 0) + (RIDGE.kind[kind] ?? 0), 0.03, 0.97);
}
const ridgeHope = (g, kind) => {
  const v = ridgeOdds(g, kind);
  return v > 0.72 ? 'They would most likely say yes' : v > 0.45 ? 'They may say yes' : v > 0.25 ? 'They would rather not' : 'They hardly know us';
};
const RIDGE_NO = {
  careful: ['"Too many eyes down there. Ask me again when it is quieter."', '"I have kept these people alive by not doing things like that."'],
  hothead: ['"We have our own plans tonight."', '"That is small work. Bring me something worth walking for."'],
  proud: ['"We were here before you. We choose our own fights."', '"Nobody tells us where to go."'],
  steady: ['"No. We agreed among ourselves what we do, and that is not in it."', '"Not this time. I do not know you well enough yet."'],
};
// Returns the words of a refusal, or null when they do it
function ridgeRefuse(g, task) {
  const k = task.kind,
    L = (g.asks = (g.asks || []).filter(a => G.t - a.t < RIDGE.ask.nag)),
    again = L.some(a => a.k === k && a.no);
  if (k === 'home') return null;
  if (k === 'findcar') return '"We have no use for a car up here."';
  if (k === 'sop') {
    const rest = Object.keys(task.sop || {}).filter(i => i !== 'radio');
    if (rest.length) return '"How we fight, and how far we go, is our own business."';
    return bondOf(g).trust >= 45 ? null : '"We use the radio the way that has kept us alive."';
  }
  const like = { hothead: k === 'watch' ? -0.1 : 0.12, careful: k === 'watch' ? 0.1 : -0.12, proud: -0.06, steady: 0 }[g.trait],
    no = R() > ridgeOdds(g, k) + like - (again ? RIDGE.ask.again : 0);
  L.push({ t: G.t, k, no });
  if (again) bondUp(g, -2);
  return no ? pick(RIDGE_NO[g.trait]) : null;
}

// ---------- Into the rules ----------
if (RIDGE.on) {
  const node_ = groupNode,
    lose_ = loseMember,
    check = groupCheck,
    cache = groupCache,
    share = planShare,
    bar = raiseBar,
    given = groupGiven,
    order_ = groupOrder,
    losses = groupLosses,
    over = groupOver,
    step_ = groupStep,
    steps = groupsStep,
    tick = groupsTick,
    team = teamStep,
    eat = eatDay,
    lead_ = GOAL_TASK.glead;
  groupNode = g => asRidge(g, () => node_(g));
  loseMember = (g, p, st) => asRidge(g, () => lose_(g, p, st));
  groupCheck = g => asRidge(g, () => check(g));
  groupCache = (g, has) => asRidge(g, () => cache(g, has));
  planShare = (...a) => asRidge(G.plan && G.plan.parts.map(q => grpOf(q.who)).find(g => g && g.ridge), () => share(...a));
  // they are not one of the groups you raised
  raiseBar = (o, seen) => {
    const was = G.groups;
    G.groups = was.filter(g => !g.ridge);
    try {
      return bar(o, seen);
    } finally {
      G.groups = was;
    }
  };
  GOAL_TASK.glead = (t, k, dt) => {
    const g = grpOf(k.to);
    return g && g.ridge ? say_(t, 'warn', `The ${g.name} has its own leader, and wants no other. One of us could live with them.`) : lead_(t, k, dt);
  };
  groupGiven = (g, task) => {
    if (!g.ridge || !task) return given(g, task);
    const no = grp(() => ridgeRefuse(g, task));
    if (!no) return given(g, task.kind === 'sop' ? task : { ...task, asked: true });
    gnote(g, { kind: 'fact', tone: 'warn', say: 'NO FROM', text: `${first(g.leader)} says no. ${no}` });
  };
  groupOrder = (g, kind, at, o) => {
    const r = order_(g, kind, at, o);
    // the answer comes back at once when they were asked over the radio
    if (g.ridge && r.ok && r.by === 'radio') {
      const no = g.obs.some(e => e.say === 'NO FROM'),
        path = groupLink0(g) && commPath(node.camp(), groupNode(g));
      if (no && path) groupTell(g, path);
      return { ...r, no, say: no ? 'They said no.' : 'They will do it.' };
    }
    return r;
  };
  groupStep = (g, dt) => {
    const k = g.ridge && g.task;
    step_(g, dt);
    if (!k || g.over) return;
    if (k.asked && g.there !== undefined && g.task !== k && k.kind !== 'home' && !(g.task && g.task.asked)) bondUp(g, RIDGE.did, 2);
  };
  // whoever lives with them takes the same risks
  groupLosses = (g, risk) => {
    const text = losses(g, risk),
      t = g.ridge && ridgeFriend(g),
      p = t && alive(t).find(core);
    if (p && R() < risk * 0.3) {
      p.wound = Math.max(p.wound || 0, 2880);
      observe(t, { kind: 'fact', tone: 'bad', text: `${p.name} was with the ${g.name}, and is wounded.` });
    }
    return text;
  };
  groupOver = (g, why) => {
    const t = g.ridge && ridgeFriend(g);
    over(g, why);
    if (!t) return;
    t.tasks = [{ kind: 'return' }];
    t.path = [];
    gsay(t, 'bad', `The ${g.name} is no more: ${why}. ${first(t.people[0])} got away, and is coming home.`, 'ALL IS LOST AT', groupSeenBy(g, { over: why }));
  };
  teamStep = (t, dt) => {
    const k = t.tasks[0];
    if (!k || k.kind !== 'hstay') return team(t, dt);
    const g = grpOf(k.to);
    if (!g || g.over) {
      t.tasks = [{ kind: 'return' }];
      t.path = [];
      return;
    }
    // where they go, this one goes. Soldiers who see the group see all of it
    Object.assign(t, {
      x: g.x,
      y: g.y,
      still: g.still,
      gait: 'hidden',
      away: true,
      path: [],
      charge: groupAtHome(g) ? 100 : Math.max(0, t.charge - dt * 0.028),
    });
    Object.assign(k, { x: g.x, y: g.y });
    if (!g.obs.length && g.key === t.key) g.met = G.t; // nothing new: no need to say so every four hours
    if (G.t - (k.said || 0) < 60) return;
    k.said = G.t;
    if (teamPath(t) && t.key === G.key) {
      heard(t, 'With the ' + g.name);
      groupNow(g);
    }
    if (k.day !== day()) {
      k.day = day();
      bondUp(g, RIDGE.friend, 2);
    }
  };
  // and eats what they eat
  eatDay = () => {
    const L = G.teams.filter(t => t.tasks[0] && t.tasks[0].kind === 'hstay').map(t => [t, t.carry.food]);
    for (const [t] of L) t.carry.food = Math.max(t.carry.food, t.people.length + 1);
    eat();
    for (const [t, n] of L) t.carry.food = n;
  };
  groupsStep = dt => {
    ridgeFit();
    steps(dt);
  };
  groupsTick = () => {
    ridgeFit();
    if (!G.hills.met) grp(ridgeLook);
    tick();
  };
}
