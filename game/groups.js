// Resistance groups: people of a town who act on their own by your orders. Rules only, no screen. Numbers are in GROUPS in data.js.
// One of the six raises a group in a town that trusts them, and picks its leader from two or three people the town puts forward, going
// only by what the neighbors say. A group is told by radio or runner to watch a place, raid it or stop a convoy, and the computer carries
// it out. One of the six can take command of a group: then its people walk with that team like volunteers, and are ordered like any team.
// True: G.groups (where each is, what it is doing, how good its leader is) and a town's offer. Believed: g.rep (where and when camp last
// heard of it, and what it was doing), g.told and G.known.offers. Its members are ordinary people in G.people, with p.group.
// Chance here has its own thread, so that a game without groups goes exactly as it did before.
// Kept for later steps and not used yet: g.trait, g.sop (standing orders), g.second.
Object.assign(TASK, {
  raise: 'Asking a town for a group',
  muster: 'Gathering a group',
  glead: 'Taking command of a group',
  gleave: 'Sending the group home',
  gdeliver: 'Running an order to a group',
  convoy: 'Lying in wait for a convoy',
});
Object.assign(VERB, {
  raise: 'ASK FOR A GROUP AT',
  muster: 'GATHER THE GROUP AT',
  glead: 'TAKE THE GROUP AT',
  gleave: 'SEND THE GROUP HOME FROM',
  gdeliver: 'TAKE AN ORDER TO',
  convoy: 'STOP A CONVOY AT',
});
Object.assign(JOB_WAIT, { raise: GROUPS.talk, muster: GROUPS.muster, convoy: GROUPS.convoy.wait });
// What a group can be told. [what it is doing, the word on the air]
const GROUP_JOBS = {
  watch: ['Watching', 'WATCH'],
  raid: ['Raiding', 'RAID'],
  convoy: ['Lying in wait for a convoy', 'STOP A CONVOY AT'],
  home: ['Going home', 'COME HOME'],
};
S.groupAsk = false; // set by the page: someone can choose a leader. Without it the first one put forward is taken

let grouping = false;
function grp(f) {
  if (grouping) return f();
  const was = G.rs;
  G.rs = G.grp.rs;
  grouping = true;
  try {
    return f();
  } finally {
    grouping = false;
    G.grp.rs = G.rs;
    G.rs = was;
  }
}
// Fills in what a new game, or one saved before this, lacks
function fitGroups(g) {
  g.groups = g.groups || [];
  g.grp = g.grp || { rs: (Math.imul(g.seed | 0, 40503) ^ 0x6b2f51) | 0 };
  g.known.offers = g.known.offers || {};
  for (const q of g.groups) {
    // raised before there were standing orders: they called every hour, so they keep doing so
    if (!q.v) Object.assign(q, { v: 2, sop: { ...GROUPS.sop, ...q.sop, radio: 'sched' } });
    q.n0 = q.n0 || q.people.length;
    q.rest = q.rest || 0;
    q.quiet = q.quiet || 0;
    q.next = q.next || 0;
    q.watched = q.watched || {};
    q.rep.sop = q.rep.sop || { ...q.sop };
    q.rep.missed = q.rep.missed || 0;
  }
}

const grpOf = id => G.groups.find(g => g.id === id),
  liveGroups = () => G.groups.filter(g => !g.over),
  groupIn = town => liveGroups().find(g => g.town === town),
  members = g => g.people.map(P).filter(p => p && p.st === 'ok'),
  // the team of yours that a group walks with, if one of the six has taken command
  ledBy = g => G.teams.find(t => t.people.some(i => g.people.includes(i))) || null,
  ledGroups = t => liveGroups().filter(g => t.people.some(i => g.people.includes(i))),
  inGroup = p => !!p.group,
  groupHome = g => PLACE[g.town],
  groupAtHome = g => dist(g, groupHome(g)) < 220,
  groupCall = g => `${g.town} GROUP`,
  listOf = L => L.join(', ').replace(/, ([^,]*)$/, ' and $1');
const gnote = (g, e) => g.obs.push({ t: G.t, ...e });
// One of the six reports something about a group. group: what camp learns of it, see groupHeard
function gsay(t, tone, text, say, group) {
  observe(t, { kind: 'fact', tone, x: t.x, y: t.y, say, text, group });
  tryReport(t);
  return true;
}

// ---------- Raising one ----------
// Why a town will not stand behind a group, or null. seen: as far as camp knows
function raiseBar(o, seen) {
  const s = seen ? o.seen || {} : o,
    name = PLACE[o.id].name;
  if (seen ? !o.known : !o.ally) return `Nobody at ${name} knows us yet. We have to meet them first.`;
  if (s.wronged) return `${name} wants nothing to do with us.`;
  if (groupIn(o.id) && (!seen || groupIn(o.id).told)) return `${name} already has its group.`;
  if (liveGroups().filter(g => !seen || g.told).length >= GROUPS.raised) return `${GROUPS.raised} groups are as many as we can keep in radios and codes.`;
  if (s.trust < GROUPS.trust) return `People in ${name} are not ready to stand behind a group of their own. They have to trust us more first.`;
  if (s.pool < GROUPS.least) return `There are too few people left in ${name} to make a group.`;
  return null;
}
// Two or three who could lead it. What the neighbors say about each is right most of the time
function makeOffer(o) {
  const used = new Set(G.people.map(p => p.name)),
    names = NAMES.filter(n => !used.has(n)),
    n = between(GROUPS.offers),
    S_ = GROUPS.says,
    traits = ['careful', 'hothead', 'proud', 'steady'],
    able = [...S_.able],
    list = [];
  for (let i = 0; i < n && names.length; i++) {
    const skill = rr(...GROUPS.skill),
      trait = pick(traits),
      good = skill >= 0.6,
      a = able.splice(ri(able.length), 1)[0],
      heardGood = R() < GROUPS.word ? good : !good,
      heardTrait = R() < GROUPS.word ? trait : pick(traits.filter(k => k !== trait));
    list.push({
      name: names.splice(ri(names.length), 1)[0],
      trade: pick(FOLK.trades),
      skill,
      trait,
      says: [a[heardGood ? 0 : 1], S_[heardTrait]],
    });
  }
  return { t: G.t, list };
}
function newGroup(o, c, n, t) {
  const at = PLACE[o.id],
    id = 'G' + G.nextId++,
    ids = [];
  for (let i = 0; i < n; i++) {
    const p = volunteer(o, true);
    if (!i) Object.assign(p, { name: c.name, trade: c.trade, trained: p.trained || c.skill >= 0.6 });
    p.group = id;
    ids.push(p.id);
  }
  // a spare radio of the team's goes to them. Without one they can only use the town's own set, at home
  const radio = t.bag.ham > 0 ? 'ham' : t.bag.frs > 0 ? 'frs' : null;
  if (radio) t.bag[radio]--;
  const g = {
    id,
    name: `${at.name} group`,
    town: o.id,
    leader: ids[0],
    people: ids,
    x: at.x,
    y: at.y,
    path: [],
    task: null,
    there: false,
    work: 0,
    radio,
    charge: 100,
    key: t.key,
    sched: [...(t.sched || [])],
    obs: [],
    seen: {},
    hide: 0,
    still: 1,
    gait: 'hidden',
    bag: {},
    carry: { food: 0, batt: 0, parts: 0, meds: 0, ammo: 0 },
    skill: c.skill,
    trait: c.trait,
    sop: { ...GROUPS.sop },
    v: 2,
    n0: n,
    rest: 0,
    quiet: 0,
    next: G.t + between(GROUPS.own.every),
    watched: {},
    second: null,
    born: G.t,
    lost: 0,
    told: 0,
    net: false,
    rep: { x: at.x, y: at.y, t: G.t, note: 'At home', n, key: t.key, sop: { ...GROUPS.sop }, missed: 0 },
  };
  G.groups.push(g);
  o.pool -= n;
  trustUp(o, -n * GROUPS.cost);
  truth(
    `${c.name} led the ${g.name}: ${c.skill >= 0.7 ? 'a good leader' : c.skill >= 0.5 ? 'a fair leader' : 'a poor leader'}, and ${{ careful: 'careful', hothead: 'a hothead', proud: 'proud', steady: 'steady' }[c.trait]}.`,
  );
  return g;
}
const townAt = k => G.towns.find(o => dist(PLACE[o.id], k) < NAMED.spot);
Object.assign(GOAL_TASK, {
  raise(t, k) {
    const o = townAt(k);
    if (!o) return say_(t, 'warn', 'Nobody lives here to ask.');
    const no = raiseBar(o);
    if (no && (!o.ally || o.wronged || groupIn(o.id) || liveGroups().length >= GROUPS.raised)) return say_(t, 'warn', no);
    if (t.work < GROUPS.talk) return false;
    observe(t, townNews(o));
    if (no) return say_(t, 'warn', no);
    o.offer = grp(() => makeOffer(o));
    observe(t, {
      kind: 'fact',
      tone: 'good',
      x: k.x,
      y: k.y,
      say: 'GROUP READY AT',
      group: { k: 'offer', town: o.id, by: leads(t)[0].id, list: o.offer.list.map(c => ({ name: c.name, trade: c.trade, says: c.says })) },
      text: `${PLACE[o.id].name} will stand behind a group of its own. ${o.offer.list.length === 2 ? 'Two' : 'Three'} people could lead it: ${listOf(o.offer.list.map(c => c.name))}. They wait for you to choose.`,
    });
    tryReport(t);
    // nobody to ask: the first one put forward
    if (!S.groupAsk) t.tasks.splice(1, 0, { kind: 'muster', x: k.x, y: k.y, pick: 0, how: k.how, there: true });
    return true;
  },
  muster(t, k) {
    const o = townAt(k),
      offer = o && o.offer;
    if (!offer) return say_(t, 'warn', 'Nobody here is waiting to be chosen.');
    if (t.work < GROUPS.muster) return false;
    const n = Math.min(GROUPS.most, o.pool, Math.floor(o.trust / GROUPS.cost)),
      c = offer.list[k.pick] || offer.list[0];
    delete o.offer;
    if (o.wronged || groupIn(o.id) || n < GROUPS.least) {
      observe(t, { kind: 'fact', tone: 'warn', group: { k: 'off', town: o.id }, text: `${PLACE[o.id].name} has thought better of it. Too few would come.` });
      tryReport(t);
      return true;
    }
    const g = grp(() => newGroup(o, c, n, t));
    observe(t, townNews(o));
    observe(t, {
      kind: 'fact',
      tone: 'good',
      x: k.x,
      y: k.y,
      say: 'GROUP FORMED AT',
      group: { k: 'new', id: g.id, town: o.id, x: g.x, y: g.y, n },
      text: `The ${g.name} is formed: ${c.name} and ${n - 1} more. ${
        g.radio
          ? `We left them a ${g.radio === 'ham' ? 'ham handheld' : 'walkie-talkie'}, today's code and the key list.`
          : o.radio
            ? "They have today's code and the key list, and the town's own set at home. Away from it they have no radio."
            : 'They have no radio. Only a runner can reach them.'
      }`,
    });
    tryReport(t);
    return true;
  },
  glead(t, k, dt) {
    const g = grpOf(k.to);
    if (!g || g.over) return say_(t, 'warn', 'That group is no more.');
    if (ledBy(g)) return say_(t, 'warn', `Someone already leads the ${g.name}.`);
    if (dist(g, t) > GROUPS.near) return waited(t, k, dt, 90) ? say_(t, 'warn', `Could not find the ${g.name}. They are not where we thought.`) : false;
    groupNews(g, t);
    if (g.radio && !t.radio) Object.assign(t, { radio: g.radio, charge: g.charge });
    else if (g.radio) t.bag[g.radio] = (t.bag[g.radio] || 0) + 1;
    Object.assign(g, { had: g.radio, radio: null, task: null, path: [], led: leads(t)[0].id });
    t.people.push(...members(g).map(p => p.id));
    return gsay(
      t,
      'good',
      `${first(g.led)} has taken command of the ${g.name}: ${g.people.length} people.`,
      'WITH THE GROUP AT',
      groupSeenBy(g, { led: g.led }),
    );
  },
  gleave(t, k) {
    const L = ledGroups(t);
    if (!L.length) return say_(t, 'warn', 'There is no group with us.');
    for (const g of L) {
      groupFree(g, t);
      gsay(t, 'info', `The ${g.name} is on its own again, and going home.`, 'GROUP LEFT AT', groupSeenBy(g, { led: null }));
    }
    return true;
  },
  gdeliver(t, k) {
    const g = grpOf(k.to);
    if (g && !g.over && !ledBy(g) && dist(g, t) < 380) {
      groupGiven(g, k.task);
      const gave = k.give && groupRadio(g, t);
      groupNews(g, t);
      gsay(
        t,
        'good',
        gave
          ? `Found the ${g.name} and left them a ${gave === 'ham' ? 'ham handheld' : 'walkie-talkie'}, today's code and the key list.`
          : k.give
            ? `Found the ${g.name}, but we had no better radio to leave them.`
            : k.task
              ? `Found the ${g.name} and passed on the order.`
              : `Found the ${g.name}: ${g.people.length} of them. ${groupDoing(g)}.`,
        'FOUND THE GROUP AT',
        groupSeenBy(g),
      );
      if (leads(t).length === 0 || !k.stay) t.tasks.push({ kind: 'return' });
      return true;
    }
    const home = g && groupHome(g),
      inTown = g && dist(t, home) <= 380;
    // in their town the runner waits for them to come back, most of a day
    if (t.work < (inTown && !g.over ? GROUPS.wait : 90)) return false;
    if (g && !k.asked && !inTown) {
      // not where they were last heard: ask in their town
      t.tasks.splice(1, 0, { ...k, x: home.x, y: home.y, asked: true, there: false });
      return true;
    }
    if (g && g.over)
      gsay(
        t,
        'bad',
        `The ${g.name} is no more. In ${home.name} they say ${g.over.why}.`,
        'BAD NEWS AT',
        groupSeenBy(g, { x: home.x, y: home.y, n: g.people.length, over: g.over.why }),
      );
    else if (g && g.task && g.task.kind !== 'home')
      say_(
        t,
        'warn',
        `The ${g.name} is not at home, and not where we last heard of it. In ${home.name} they say it left ${ago(g.task.t)} for ${locName(g.task)}, and has not come back.`,
      );
    else say_(t, 'warn', `Could not find the ${g ? g.name : 'group'}. Nobody could say where they are.`);
    t.tasks.push({ kind: 'return' });
    return true;
  },
  // one of the six lying in wait by a road, alone or with whoever follows them
  convoy(t, k, dt) {
    const C = GROUPS.convoy,
      R_ = roadKind(k);
    if (!R_) return say_(t, 'warn', 'There is no road here to watch.');
    const real = convoyAt(k, C.road);
    if (!real && grp(() => R()) >= (R_.come * dt) / 60)
      return waited(t, k, dt, C.wait) ? say_(t, 'info', `Eight hours by the road near ${locName(t)}, and nothing worth stopping came by.`) : false;
    const n = real ? real.n : grp(() => between(R_.guards)),
      r = springOn(t, n, t);
    if (real) convoyHit(real, t, r === 'win');
    if (r === 'gone') return true;
    if (r === 'win') {
      const haul = grp(() => rollHaul(C.haul)),
        rest = {};
      for (const i of HAULS) {
        const v = Math.min(haul[i] || 0, roomFor(t, i));
        t.carry[i] += v;
        rest[i] = (haul[i] || 0) - v;
      }
      convoyCost(t, n);
      if (loadWords(rest))
        sawCache(t, addCache(t, rest), { tone: 'good', say: 'CACHE AT', text: `What we could not carry is hidden here: ${loadWords(rest)}.` });
      say_(t, 'good', `Stopped ${real ? 'the convoy' : 'a truck'} with ${n} guards near ${locName(t)}. In it: ${loadWords(haul)}.`, null, 'STOPPED A TRUCK AT');
    } else say_(t, 'bad', `${real ? 'The convoy' : 'A truck'} came with ${n} guards, and they drove through us.`);
    thenHome(t, k);
    return true;
  },
});

// ---------- What camp knows of a group ----------
// What someone who can see a group can tell camp
const groupSeenBy = (g, x = {}) => ({ k: 'at', id: g.id, x: g.x, y: g.y, n: g.people.length, note: groupDoing(g), key: g.key, sop: { ...g.sop }, ...x }),
  groupDoing = g =>
    g.over
      ? 'Gone'
      : g.task
        ? GROUP_JOBS[g.task.kind][0] + (g.task.kind === 'home' ? '' : ' ' + locName(g.task)) + (g.task.own ? ', on their own account' : '')
        : groupAtHome(g)
          ? 'At home'
          : 'Waiting';
// Part of a report that reached camp
function groupHeard(o, t, when) {
  const K = G.known.offers;
  if (o.k === 'offer') K[o.town] = { t: when, by: o.by, list: o.list, ask: true };
  else if (o.k === 'off') delete K[o.town];
  else if (o.k === 'down') {
    G.known.down = G.known.down || {};
    G.known.down[o.post] = when;
  } else {
    const g = grpOf(o.id);
    if (!g) return;
    if (o.k === 'new') {
      delete K[o.town];
      g.told = when;
    }
    if (g.rep.t > when && o.k !== 'new') return;
    g.rep = { x: o.x, y: o.y, t: when, note: o.note || 'At home', n: o.n, key: o.key ?? g.rep.key, sop: o.sop || g.rep.sop, chk: g.rep.chk, missed: 0 };
    if ('led' in o) g.rep.led = o.led;
    if (o.over) g.rep.over = o.over;
  }
}
// Straight from the group, over the radio
const groupNow = g => groupHeard(groupSeenBy(g, { ...(g.over ? { over: g.over.why } : {}), ...(g.shown ? { n: g.shown } : {}) }), g, G.t);
// Everything a group has seen goes to one of the six who is with it, and they bring it today's code
function groupNews(g, t) {
  for (const e of g.obs.splice(0)) observe(t, { ...e, text: e.text && `The ${g.name} told us: ${e.text}` });
  if (g.code)
    observe(t, {
      kind: 'fact',
      tone: 'warn',
      text: `The ${g.name} had changed its code, because ${g.code} was taken alive and knew the old one. They had no safe way to tell us. They have ours again.`,
    });
  else if (g.key !== t.key) observe(t, { kind: 'fact', text: `Gave the ${g.name} the code we use.` });
  if (g.shown && g.shown !== g.people.length)
    observe(t, {
      kind: 'fact',
      tone: 'warn',
      text: `The ${g.name} is ${g.people.length} people now, not ${g.shown}. On the radio ${first(g.leader)} had not said so.`,
    });
  Object.assign(g, { code: null, shown: null, quiet: 0 });
  g.key = t.key;
  g.sched = [...(t.sched || [])];
  g.met = G.t;
}
// The same, when the group itself reaches camp by radio
function groupDeliver(g) {
  for (const e of g.obs.splice(0)) {
    if (e.kind === 'enemy') {
      const k = G.known.enemy[e.id];
      if (!k || k.t < e.t) G.known.enemy[e.id] = { x: e.x, y: e.y, n: e.n, sure: e.sure, t: e.t, src: g.id, doing: e.doing };
      bheat(e, 6);
    } else if (e.kind === 'post') {
      if (!G.known.posts.find(p => p.id === e.id)) G.known.posts.push({ id: e.id, x: e.x, y: e.y, t: e.t });
    } else if (e.kind === 'report') G.reports.push(e.report);
    else if (e.kind === 'cache') heardSupply(e);
    if (e.cap) capHeard(e.cap);
    if (e.group) groupHeard(e.group, g, e.t);
    if (e.text) log(e.tone || 'info', `${g.name}: ${e.text}${G.t - e.t > 30 ? ' (' + ago(e.t) + ')' : ''}`, e.x ? e : g);
  }
  regrade();
  groupNow(g);
}

// ---------- Radio ----------
// Their own handheld, or at home the town's set. Nothing, and only a runner reaches them
function groupNode(g) {
  const o = townOf(g.town),
    own = g.radio && g.charge > 0,
    home = groupAtHome(g);
  if (own) return { id: g.id, x: g.x, y: g.y, h: home ? 4 : 1.6, kinds: g.radio === 'ham' ? ['ham', 'frs'] : ['frs'], pw: 'hi', freq: freqOf(g) };
  return home && o.radio ? { ...node.town(o), id: g.id, relay: false, freq: freqOf(g) } : null;
}
// A way from camp to them, or null. They must be in range, switched on, and on the code camp uses today
const groupLink0 = g => g.key === G.key && g.quiet <= G.t && !!groupNode(g);
function groupLink(g) {
  if (!campRadio() || g.key !== G.key || g.sop.radio === 'silent' || g.quiet > G.t) return null;
  const n = groupNode(g);
  return n ? commPath(node.camp(), n) : null;
}
// Six in the morning: a group that has the key list turns to the next key, like anyone else who is out
function groupKeyDay() {
  for (const g of liveGroups()) if (!ledBy(g) && g.sched.length) g.key = g.sched.shift();
}
function groupTell(g, path) {
  const e = g.obs[g.obs.length - 1];
  transmit(wayBack(path).slice(0, -1), `${groupCall(g)} ${e.say || 'REPORT'} ${locWords(e.x ? e : g)}`, { key: g.key, method: 'voice' });
  if (g.radio) g.charge = Math.max(0, g.charge - 0.8);
  groupDeliver(g);
}

// ---------- Orders ----------
// An order reaches them: something to do, or new standing orders
function groupGiven(g, task) {
  if (!task) return;
  if (task.kind === 'sop') g.sop = { ...g.sop, ...task.sop };
  else {
    groupTake(g, task);
    g.rest = 0; // a direct order ends their rest
  }
}
function groupTake(g, task) {
  Object.assign(g, { task: { ...task, t: G.t }, path: [], there: false, work: 0, hide: 0, call: G.t + GROUPS.call });
}
const runnerToGroup = g => G.teams.find(r => r.tasks.some(k => k.kind === 'gdeliver' && k.to === g.id));
// Tells a group what to do: by radio if that reaches them, or by one of yours standing with them, and otherwise by a runner from camp.
// how: 'runner' sends one even when the radio would do
function groupOrder(g, kind, at, o = {}) {
  if (G.over || g.rep.over) return { ok: false, why: 'That group is no more.' };
  const lt = ledBy(g);
  if (lt) return { ok: false, why: `${first(leads(lt)[0].id)} leads them now. Give the order to ${first(leads(lt)[0].id)}.` };
  at = kind === 'home' || !at ? groupHome(g) : at;
  const find = kind === 'find',
    task = find ? null : kind === 'sop' ? { kind, sop: { ...o.sop } } : { kind, x: at.x, y: at.y },
    text = find
      ? ''
      : kind === 'sop'
        ? `${groupCall(g)} ORDERS ${Object.entries(o.sop)
            .map(([k, v]) => `${k} ${v}`.toUpperCase())
            .join(' ')}`
        : `${groupCall(g)} ${GROUP_JOBS[kind][1]}${kind === 'home' ? '' : ' ' + locWords(task)}`,
    path = o.how === 'runner' || find || g.over ? null : groupLink(g);
  if (path) {
    const tx = transmit(path.slice(0, -1), text, { key: g.key, method: G.method });
    if (g.radio) g.charge = Math.max(0, g.charge - 0.5);
    log('radio', `To the ${g.name}: ${tx.text}. ${tx.sec.toFixed(0)} seconds on the air.`);
    groupGiven(g, task);
    groupNow(g);
    return { ok: true, by: 'radio' };
  }
  // one of yours who is with them can say it, if camp reaches that one
  const by = o.how === 'runner' || find || g.over ? null : G.teams.find(t => !isIdle(t) && leads(t).length && dist(t, g) < GROUPS.near && teamPath(t));
  if (by) {
    const tx = transmit(teamPath(by).slice(0, -1), `${by.id} TELL ${text}`, { key: by.key, method: G.method });
    log('radio', `To ${by.id}, for the ${g.name}: ${tx.text}.`);
    groupGiven(g, task);
    groupNews(g, by);
    gsay(by, 'info', `Passed your order on to the ${g.name}.`, 'ORDER GIVEN AT', groupSeenBy(g));
    return { ok: true, by: 'voice', who: by.id };
  }
  if (runnerToGroup(g)) return { ok: false, why: `A runner is already on the way to the ${g.name}.` };
  const r = freeRunner();
  if (!r) return { ok: false, why: `No radio contact with the ${g.name}, and nobody at camp is free to run the order.` };
  order(r, [{ kind: 'gdeliver', x: g.rep.x, y: g.rep.y, to: g.id, task, how: 'careful' }]);
  const who = first(r.people[0]);
  log('info', find ? `${who} left camp on foot to find out about the ${g.name}.` : `${who} left camp on foot with an order for the ${g.name}.`);
  return { ok: true, by: 'runner', who, say: `${who} is running the order to the ${g.name}.` };
}
// Names the leader a town offered. Whoever asked them goes back and gathers the group
function chooseLeader(town, i, o = {}) {
  const k = G.known.offers[town];
  if (!k) return { ok: false, why: 'Nobody there is waiting to be chosen.' };
  const at = PLACE[town],
    t = G.teams.find(q => q.people.includes(k.by)) || G.teams.filter(q => !atRadio(q)).sort((a, b) => dist(a, at) - dist(b, at))[0];
  if (!t) return { ok: false, why: 'Nobody is free to go there.' };
  const r = paceOrder(t, [{ kind: 'muster', x: at.x, y: at.y, pick: i, how: t.how }], o);
  if (r.ok) Object.assign(k, { ask: false, pick: i });
  return { ...r, who: t.id };
}

// ---------- A group on its own ----------
// A spare radio out of the team's pack for a group that has none, or a ham handheld for one with only a walkie-talkie
// (theirs comes back with the team). Says which was left, or null
function radioFor(g, t) {
  const k = t.bag.ham > 0 ? 'ham' : t.bag.frs > 0 ? 'frs' : null;
  return k && (!g.radio || (g.radio === 'frs' && k === 'ham')) ? k : null;
}
function groupRadio(g, t) {
  const k = radioFor(g, t);
  if (!k) return null;
  t.bag[k]--;
  if (g.radio) t.bag[g.radio] = (t.bag[g.radio] || 0) + 1;
  Object.assign(g, { radio: k, charge: Math.max(g.charge || 0, 60), key: t.key, sched: [...(t.sched || [])] });
  truth(`The ${g.name} was handed a ${k === 'ham' ? 'ham handheld' : 'walkie-talkie'}.`);
  return k;
}
function groupFree(g, t) {
  t.people = t.people.filter(i => !g.people.includes(i));
  // the radio they came with, or a spare of the team's if they had none
  const k = g.had || (t.bag.ham > 0 ? 'ham' : t.bag.frs > 0 ? 'frs' : null);
  if (k && t.bag[k] > 0) {
    t.bag[k]--;
    g.radio = k;
  } else if (k && t.radio === k && !leads(t).length) g.radio = k;
  Object.assign(g, { x: t.x, y: t.y, led: null, had: null, key: t.key, sched: [...(t.sched || [])], charge: Math.max(g.charge, 60) });
  groupTake(g, { ...groupHome(g), kind: 'home' });
}
// Whoever led them is gone. For now they go home; later steps decide whether they carry on, scatter or go silent
function groupsOrphaned(t) {
  for (const g of ledGroups(t)) {
    groupFree(g, t);
    gnote(g, { kind: 'fact', tone: 'bad', text: `${first(g.rep.led || g.leader)} who led us is gone. We made for home.` });
    truth(`The ${g.name} lost the one who led it near ${locName(t)}, and went home.`);
  }
}
function groupOver(g, why) {
  g.over = { t: G.t, why };
  g.task = null;
  g.path = [];
  truth(`The ${g.name} was no more: ${why}.`);
}
function loseMember(g, p, st) {
  p.st = st; // 'gone' or 'taken'. Nobody of a group knows where your camp is
  g.people = g.people.filter(i => i !== p.id);
  g.lost++;
  trustUp(townOf(g.town), -FOLK.town.lost);
  truth(`${p.name} of the ${g.name} was ${st === 'gone' ? 'killed' : 'taken'} near ${locName(g)}.`);
  // a proud leader goes on giving the old number on the radio
  if (g.trait === 'proud' && !g.shown) g.shown = g.people.length + 1;
  // someone taken alive knows the code. Some leaders change it at once, though nobody can tell you
  if (st === 'taken' && !g.code && g.key !== null && R() < GROUPS.quiet.code[g.trait]) {
    Object.assign(g, { code: first(p.id), key: null, sched: [] });
    truth(`The ${g.name} changed its code, because ${p.name} was taken alive.`);
  }
}
// Each of them, by how badly it went. Returns the words for a report
function groupLosses(g, risk) {
  const dead = [],
    taken = [];
  for (const p of members(g)) {
    const v = R();
    if (v < risk * 0.25) {
      loseMember(g, p, 'gone');
      dead.push(first(p.id));
    } else if (v < risk * 0.25 * (1 + GROUPS.taken / (1 - GROUPS.taken))) {
      loseMember(g, p, 'taken');
      taken.push(first(p.id));
    }
  }
  return `${dead.length ? ` ${listOf(dead)} ${dead.length > 1 ? 'are' : 'is'} dead.` : ''}${taken.length ? ` ${listOf(taken)} ${taken.length > 1 ? 'were' : 'was'} taken.` : ''}`;
}
function groupCheck(g) {
  g.people = g.people.filter(i => P(i) && ['ok', 'held'].includes(P(i).st));
  if (g.people.length < 2) {
    for (const p of members(g)) {
      p.st = 'home';
      townOf(g.town).pool++;
    }
    groupOver(g, g.people.length ? 'the last of them went home' : 'nobody was left');
    return false;
  }
  if (!g.people.includes(g.leader)) {
    // the next one takes over, and is not as good
    g.leader = g.people[0];
    g.skill *= 0.8;
  }
  return true;
}
const roadKind = k => {
  const C = GROUPS.convoy;
  return roadNear(k, C.road) ? (ROADS.big.d(k.x, k.y) < C.road ? C.big : C.small) : null;
};
const rollHaul = H => Object.fromEntries(Object.entries(H).map(([k, v]) => [k, between(v)]));
function addCache(at, has) {
  let q = cacheNear(at, 60);
  if (!q) G.caches.push((q = { id: G.nextId++, x: at.x, y: at.y, t: G.t, food: 0, batt: 0, meds: 0, ammo: 0, parts: 0 }));
  for (const k of HAULS) q[k] += has[k] || 0;
  return q;
}
// A group leaves what it took in the woods outside its town, for you to collect
function groupCache(g, has) {
  const q = addCache(shedPoint(g, townOf(g.town)) || groupHome(g), has);
  return { kind: 'cache', id: q.id, x: q.x, y: q.y, gone: 0, has: Object.fromEntries(HAULS.map(k => [k, q[k]])) };
}
// What stopping a truck costs: the enemy is roused, looks for whoever did it, and may search the nearest town
function convoyCost(at, n) {
  alertUp(ENEMY.up.seen + ENEMY.up.kill * Math.ceil(n / 2));
  heat(at, 25);
  bheat(at, 25);
  reprisal(at, 'a truck was stopped');
}

function groupsStep(dt) {
  if (!G.groups || !liveGroups().length) return;
  grp(() => {
    for (const g of liveGroups()) {
      groupStep(g, dt);
      // while camp hears them, it knows where they are
      if (g.net && !g.over && !ledBy(g) && g.sop.radio === 'sched' && groupLink0(g)) groupNow(g);
    }
  });
}
function groupStep(g, dt) {
  if (!groupCheck(g)) return;
  const t = ledBy(g);
  if (t) {
    Object.assign(g, { x: t.x, y: t.y, task: null, path: [], led: (leads(t)[0] || {}).id || g.led });
    return;
  }
  const home = groupAtHome(g);
  if (g.radio) g.charge = home ? 100 : Math.max(0, g.charge - dt * 0.028);
  const k = g.task;
  if (!k) {
    g.still = 1;
    if (!home) groupTake(g, { ...groupHome(g), kind: 'home' });
    else groupOwn(g);
    return;
  }
  if (g.hide > G.t) {
    g.still = 1;
    return;
  }
  if (!(home && k.kind === 'home') && soldiersNear(g, dt)) return;
  if (!g.there) {
    if (!g.path.length) {
      const to = k.kind === 'home' ? groupHome(g) : k.kind === 'convoy' || k.close ? k : hidePoint(k, g);
      if (dist(g, to) < 25) g.there = true;
      else g.path = findPath(g, to, 'hidden');
    }
    if (g.path.length) {
      g.still = 0;
      let left = TUNE.ours * TRAVEL.hidden.speed * (isNight() ? 0.75 : 1) * slog(g) * dt;
      while (left > 0 && g.path.length) {
        const q = g.path[0],
          d = dist(g, q),
          v = left * speedAt(g, q);
        if (v >= d) {
          g.x = q.x;
          g.y = q.y;
          g.path.shift();
          left -= d / Math.max(0.05, v / left);
        } else {
          g.x += ((q.x - g.x) / d) * v;
          g.y += ((q.y - g.y) / d) * v;
          left = 0;
        }
      }
      if (!g.path.length) {
        g.there = true;
        if (k.kind !== 'home') g.say = true; // a word that they are in place, if their orders allow one
      }
      return;
    }
  }
  g.still = 1;
  g.work += dt;
  if (!GROUP_DO[k.kind](g, k, dt) || g.over) return;
  if (k.kind === 'home') g.task = null;
  else groupTake(g, { ...groupHome(g), kind: 'home' });
  groupQuit(g);
}
// They note soldiers they see, and soldiers may see them. Returns true when that ended what they were doing
function soldiersNear(g, dt) {
  for (const p of G.patrols) {
    const d = dist(g, p);
    if (p.out || d > 900) continue;
    if (d < 700 && G.t - (g.seen[p.id] || -999) > 150 && canSee(g, p)) {
      g.seen[p.id] = G.t;
      const n = Math.max(2, p.n + (R() < 0.5 ? 0 : ri(5) - 2));
      gnote(g, {
        kind: 'enemy',
        id: p.id,
        x: p.x,
        y: p.y,
        n,
        sure: false,
        tone: 'warn',
        say: 'PATROL NEAR',
        doing: doing(p),
        text: `About ${n} soldiers near ${locName(p)}${DOING[p.mode] || ''}.`,
      });
    }
    // soldiers this close: no radio until they are gone
    if (d < GROUPS.quiet.near && g.sop.radio !== 'silent') {
      if (g.quiet <= G.t) truth(`The ${g.name} went off the air: soldiers were close by near ${locName(g)}.`);
      g.quiet = G.t + GROUPS.quiet.mins;
    }
    if (p.mode === 'raid' || p.raid || p.hunt || p.fight) continue;
    const r = visR(p, g) * GROUPS.seen;
    if (d < r && R() < dt * (0.012 + 0.13 * (1 - d / r)) && canSee(p, g)) return groupSeen(g, `${p.id} patrol`, p);
  }
  if (g.task.close) return false; // going in: the odds of the raid cover it
  for (const h of liveHolds()) {
    const d = dist(h, g),
      r = d < 700 ? visR(h, g) * GROUPS.seen : 0;
    if (d < r && R() < dt * GOALS.notice * (1.2 - d / r) && canSee(h, g)) return groupSeen(g, `a sentry at ${PLACE[h.at] ? PLACE[h.at].name : h.id}`, h);
  }
  return false;
}
// Seen. What they do then goes by their orders on fighting, and by who leads them: run, shoot back and break away, or stand.
// who: the patrol or the guards that saw them
function groupSeen(g, by, who) {
  const at = locName(g),
    n = who ? who.n || who.guards || 4 : 4,
    lim = fightAs(g),
    ps = members(g),
    us = strength(ps) * (0.5 + 0.6 * g.skill),
    foe = foeStrength(n),
    stand = lim === 'always' || (lim === 'odds' && us > foe * GROUPS.stand.odds),
    back = stand || lim === 'attacked',
    run = (GROUPS.caught * (1.6 - g.skill)) / 0.25 / (1 + GROUPS.taken / (1 - GROUPS.taken));
  alertUp(ENEMY.up.seen);
  heat(g, 18);
  let lost,
    down = 0,
    text;
  if (!back) {
    lost = groupLosses(g, run);
    truth(`The ${g.name} was seen by ${by} near ${at}, and scattered.`);
    text = `Soldiers saw us near ${at}. We scattered.`;
  } else if (!stand) {
    lost = groupLosses(g, run * GROUPS.stand.back);
    down = R() < GROUPS.stand.hit ? 1 : 0;
    truth(`The ${g.name} was seen by ${by} near ${at}, shot back and broke away.`);
    text = `Soldiers saw us near ${at} and opened fire. We shot back and broke away.${down ? ' One of them went down.' : ''}`;
  } else {
    const win = R() < us / (us + foe);
    lost = groupLosses(g, GROUPS.stand.risk[win ? 0 : 1]);
    down = win ? Math.max(1, Math.round(n * rr(0.3, 0.6))) : R() < 0.5 ? 1 : 0;
    truth(`The ${g.name} was seen by ${by} near ${at}, stood and fought, and ${win ? 'drove them off' : 'was beaten'}.`);
    text = `Soldiers saw us near ${at}. We stood and fought${win ? `, and put ${down} of them down` : ', and it went against us'}.`;
  }
  if (down) {
    down = who && who.guards ? Math.min(down, who.guards) : who ? Math.min(down, Math.max(0, who.n - 2)) : 0;
    if (who && who.guards) who.guards -= down;
    else if (who && down) {
      rolesOf(who).splice(who.n - down);
      who.n -= down;
    }
    if (down) groupBlame(g, down, 'soldiers were shot');
  }
  dispatch(g, 300, 'search', rr(6, 20));
  if (!groupCheck(g)) return true;
  const quit = groupQuit(g) || !back,
    k = g.task;
  gnote(g, {
    kind: 'fact',
    tone: 'bad',
    x: g.x,
    y: g.y,
    say: 'SEEN AT',
    text: `${text}${quit ? ' We are making for home.' : ' We lie low, and then go on.'}${hides(g, lost)}`,
  });
  if (quit || !k || k.kind === 'home') groupTake(g, { ...groupHome(g), kind: 'home' });
  else g.hide = G.t + GROUPS.stand.low;
  return true;
}
// What each order comes to, once they are there. Each returns true when it is finished
const GROUP_DO = {
  home: () => true,
  watch(g, k) {
    const W_ = GROUPS.watch;
    if (g.work < W_.mins) return false;
    const lp = postAt(k),
      pl = placeNear(k, 200),
      rel = g.skill >= 0.7 ? 'A' : g.skill >= 0.45 ? 'B' : 'C',
      wrong = R() < W_.off * (1 - g.skill),
      off = n => Math.max(1, n + (wrong ? pick([-2, 2, 3]) : 0));
    let text,
      facts = {};
    if (lp) {
      facts = { post: lp.id };
      text = `Listening post. About ${off(lp.guards)} guards.${g.skill >= 0.6 && !wrong ? ` The generator is refuelled around ${String(lp.fuel).padStart(2, '0')}:00.` : ''}`;
      gnote(g, { kind: 'post', id: lp.id, x: lp.x, y: lp.y });
      g.watched[lp.id] = G.t;
    } else {
      const look = goalLook(k);
      text = look
        ? look.text.replace(/\d+(?= (soldiers|on guard))/, m => off(+m))
        : canSee(g, k)
          ? 'Four hours and no soldiers seen.'
          : 'We could not get a clear view, and heard nobody.';
      const every = g.skill >= 0.6 && roundAt(k);
      if (every) text += ` A patrol stops here on its round, about every ${every} hours.`;
    }
    const hold = G.holds.find(h => dist(h, k) < 400);
    if (hold) g.watched[hold.id] = G.t;
    const held = wrong ? [] : heldAt(siteNear(k));
    if (held.length) text += ` They are holding ${namesOf(held)} here.`;
    const rep = {
      id: G.nextId++,
      t: G.t,
      x: k.x,
      y: k.y,
      name: lp ? 'Listening post' : pl ? pl.name : locName(k),
      rel,
      grade: rel + 3,
      team: g.id,
      text,
      ...facts,
    };
    rep.grade = gradeOf(rep);
    // it does not count toward the objectives: those are for your own people
    gnote(g, {
      kind: 'report',
      report: rep,
      cap: held.length ? capNews(held) : undefined,
      x: k.x,
      y: k.y,
      tone: 'good',
      say: 'WATCHED',
      text: `${k.own ? 'On our own account. ' : ''}Report on ${rep.name}, graded ${rep.grade}. ${text}`,
    });
    return true;
  },
  // a listening post, or soldiers who hold a place. They wait in cover until dark, then go in
  raid(g, k) {
    const C = GROUPS.raid,
      lp = postAt(k),
      T = lp || G.holds.find(h => dist(h, k) < 400),
      name = lp ? `the listening post near ${locName(lp)}` : T && (PLACE[T.at] ? PLACE[T.at].name : T.id);
    if (!T) {
      gnote(g, { kind: 'fact', tone: 'warn', x: k.x, y: k.y, say: 'NOTHING AT', text: `There are no soldiers at ${locName(k)} to raid.` });
      return true;
    }
    if (!k.close) {
      // a hothead may not wait for dark
      if (k.early === undefined) k.early = g.trait === 'hothead' && !isNight() && R() < GROUPS.own.early;
      if (!isNight() && !k.early) return false;
      // a careful one looks again, and may think better of it
      if (g.trait === 'careful' && T.guards > members(g).length * GROUPS.own.many && R() < GROUPS.own.calloff) {
        truth(`The ${g.name} called off its raid on ${name}.`);
        gnote(g, {
          kind: 'fact',
          tone: 'warn',
          x: k.x,
          y: k.y,
          say: 'CALLED OFF AT',
          text: `${first(g.leader)} called off the raid on ${name}: ${T.guards} guards, and too little cover. Nobody was seen.`,
        });
        return true;
      }
      Object.assign(k, { close: true, x: T.x, y: T.y });
      g.there = false;
      return false;
    }
    const n = T.guards,
      ps = members(g),
      watched = !!g.watched[T.id] || G.reports.some(r => dist(r, T) < 500) || g.obs.some(o => o.report && dist(o.report, T) < 500),
      win =
        n < 1 ||
        R() <
          clamp(
            C.base + C.skill * g.skill + (watched ? C.watched : 0) - (k.early ? C.early : 0) + Math.min(0.2, (ps.length - 2) * C.each) - (n - 5) * C.guard,
            0.05,
            0.9,
          );
    heat(T, 45);
    bheat(T, 45);
    alertUp(ENEMY.up.seen);
    const lost = hides(g, n < 1 ? '' : groupLosses(g, C.risk[win ? 0 : 1])),
      own = (k.own ? 'On our own account. ' : '') + (k.early ? 'We did not wait for dark. ' : '');
    if (!groupCheck(g)) return true;
    if (win && n > 0) groupBlame(g, lp ? 1 : 2, 'a post was raided');
    if (!win) {
      dispatch(T, 600, 'search', 12);
      truth(`The ${g.name} raided ${name} and was beaten off.`);
      gnote(g, {
        kind: 'fact',
        tone: 'bad',
        x: T.x,
        y: T.y,
        say: 'RAID FAILED AT',
        text:
          g.trait === 'proud'
            ? `${own}We could not get close to ${name}, and came away.`
            : `${own}The raid on ${name} failed${watched ? '' : '. We went in without anyone having watched it first'}.${lost}`,
      });
    } else if (lp) {
      burnPost(null, lp);
      truth(`The ${g.name} raided ${name} and burned its generator.`);
      gnote(g, {
        kind: 'fact',
        tone: 'good',
        x: lp.x,
        y: lp.y,
        say: 'GENERATOR BURNED AT',
        group: { k: 'down', post: lp.id },
        text: `${own}The generator at ${name} is burning. That post is deaf until they replace it, two days at least.${lost}`,
      });
    } else {
      const down = Math.min(n, Math.max(1, Math.round(ps.length * rr(0.3, 0.7))));
      T.guards -= down;
      alertUp(ENEMY.up.kill * down);
      reprisal(T, 'the soldiers there were attacked');
      dispatch(T, 600, 'search', rr(20, 60));
      truth(`The ${g.name} raided ${name} and put ${down} soldiers down.`);
      gnote(g, {
        ...groupCache(g, rollHaul(C.haul)),
        tone: 'good',
        say: 'RAIDED',
        text: `${own}We hit ${name} ${k.early ? 'by day' : 'after dark'} and put ${down} of them down. What we took is hidden outside ${groupHome(g).name}.${lost}`,
      });
    }
    return true;
  },
  convoy(g, k, dt) {
    const C = GROUPS.convoy,
      R_ = roadKind(k);
    if (!R_) {
      gnote(g, { kind: 'fact', tone: 'warn', x: k.x, y: k.y, say: 'NOTHING AT', text: `There is no road at ${locName(k)} to watch.` });
      return true;
    }
    const real = convoyAt(k, C.road);
    if (!real && R() >= (R_.come * dt) / 60) {
      if (g.work < C.wait) return false;
      gnote(g, { kind: 'fact', x: k.x, y: k.y, say: 'NOTHING AT', text: `Eight hours by the road near ${locName(k)}, and nothing worth stopping came by.` });
      return true;
    }
    const n = real ? real.n : between(R_.guards),
      us = strength(members(g)) * ODDS.ambush * (0.5 + 0.6 * g.skill),
      foe = foeStrength(n),
      win = R() < Math.min(0.9, (us / (us + foe)) * 1.25),
      lost = hides(g, groupLosses(g, C.risk[win ? 0 : 1] * (foe / (foe + us)) * 2));
    if (real) convoyHit(real, k, win);
    if (!groupCheck(g)) return true;
    if (win) groupBlame(g, n, real ? 'the convoy was stopped' : 'a truck was stopped');
    truth(`The ${g.name} ${win ? 'stopped' : 'failed to stop'} ${real ? 'the convoy' : 'a truck'} with ${n} guards near ${locName(k)}.`);
    if (win) {
      const haul = rollHaul(C.haul);
      convoyCost(k, n);
      dispatch(k, 300, 'search', rr(8, 25));
      gnote(g, {
        ...groupCache(g, haul),
        tone: 'good',
        say: 'STOPPED A TRUCK AT',
        text: `${k.own ? 'On our own account. ' : ''}Stopped ${real ? 'the convoy' : 'a truck'} with ${n} guards near ${locName(k)}. In it: ${loadWords(haul)}. It is hidden outside ${groupHome(g).name}.${lost}`,
      });
    } else {
      alertUp(ENEMY.up.seen);
      dispatch(k, 300, 'search', rr(8, 25));
      gnote(g, {
        kind: 'fact',
        tone: 'bad',
        x: k.x,
        y: k.y,
        say: 'CONTACT AT',
        text: `${real ? 'The convoy' : 'A truck'} came with ${n} guards, and they drove through us.${lost}`,
      });
    }
    return true;
  },
};
// ---------- Every five minutes: who can hear whom ----------
function groupsTick() {
  if (!G.groups || !G.groups.some(g => !g.over || (g.told && !g.rep.over))) return;
  grp(() => {
    for (const g of G.groups) {
      if (g.over) {
        // camp may not know yet, and goes on waiting for their calls
        if (g.told && !g.rep.over) checkMissed(g, lastCheck());
        continue;
      }
      const lt = ledBy(g);
      if (lt) {
        // with one of yours they are where that one is, as far as camp has heard
        Object.assign(g.rep, { x: lt.rep.x, y: lt.rep.y, t: lt.rep.t, n: g.people.length, note: 'With ' + first(leads(lt)[0].id) });
        g.net = false;
        continue;
      }
      // one of yours who comes by hears their news, and brings the code
      const t = G.teams.find(q => !isIdle(q) && leads(q).length && dist(q, g) < GROUPS.near);
      if (t && (g.obs.length || g.key !== t.key || G.t - (g.met || -999) > 240)) {
        groupNews(g, t);
        gsay(t, 'info', `With the ${g.name} near ${locName(g)}: ${g.people.length} of them. ${groupDoing(g)}.`, 'WITH THE GROUP AT', groupSeenBy(g));
      }
      const path = g.over ? null : groupLink(g),
        sched = g.sop.radio === 'sched',
        due = lastCheck();
      g.net = !!path;
      // the hour of a check-in: a word from them, if they can
      if (path && sched && (g.checked || 0) < due) {
        g.checked = due;
        if (!g.obs.length) {
          transmit(wayBack(path).slice(0, -1), `${groupCall(g)} CHECK ${locWords(g)}`, { key: g.key, method: 'voice' });
          groupNow(g);
        }
      }
      if (path && g.obs.length) groupTell(g, path);
      else if (path && g.say && !sched) {
        // in place: one short call, and then nothing until there is something to tell
        transmit(wayBack(path).slice(0, -1), `${groupCall(g)} AT ${locWords(g)}`, { key: g.key, method: 'voice' });
        groupNow(g);
      } else if (path && sched && !groupAtHome(g) && G.t >= (g.call || 0)) {
        // a few words now and then, so that camp knows where they are. The enemy can hear them too
        g.call = G.t + GROUPS.call;
        transmit(wayBack(path).slice(0, -1), `${groupCall(g)} AT ${locWords(g)}`, { key: g.key, method: 'voice' });
        if (g.radio) g.charge = Math.max(0, g.charge - 0.5);
      }
      if (path) g.say = false;
      if (path && sched) groupNow(g);
      checkMissed(g, due);
    }
  });
}
// The last hour at which groups with set times were to call, in minutes
function lastCheck() {
  const d = Math.floor(G.t / 1440) * 1440,
    L = [...GROUPS.checks.map(h => d - 1440 + h * 60), ...GROUPS.checks.map(h => d + h * 60)];
  return L.filter(t => t <= G.t).pop();
}
// Camp waited for a call that did not come
function checkMissed(g, due) {
  const r = g.rep;
  if (!g.told || g.over || r.over || r.led || !r.sop || r.sop.radio !== 'sched' || G.t < due + GROUPS.grace || (r.chk || g.told) >= due) return;
  r.chk = due;
  if (r.t >= due - 5) return;
  r.missed = (r.missed || 0) + 1;
  log(
    'warn',
    `The ${g.name} missed its ${clock(due)} check-in${r.missed > 1 ? `, the ${['', '', 'second', 'third', 'fourth', 'fifth'][r.missed] || 'next'} in a row` : ''}. Last heard ${ago(r.t)} near ${locName(r)}.${r.missed === 2 ? ' Someone could go and find out.' : ''}`,
    r,
  );
}
// What camp can tell about reaching a group, from what it last heard: 'net', 'code' (they do not have today's), 'led' or 'out'
// 'silent' (no radio, by your order), 'listen' (they hear you, and call only when it matters)
const groupReach = g => {
  const r = g.rep,
    how = (r.sop || {}).radio;
  return r.led
    ? 'led'
    : r.over
      ? 'over'
      : r.key !== G.key
        ? 'code'
        : how === 'silent'
          ? 'silent'
          : G.t - r.t <= GROUPS.net + 1
            ? 'net'
            : how === 'matters'
              ? 'listen'
              : 'out';
};

// ---------- Standing orders, and the one who leads ----------
// Their four limits are g.sop: fight (never, attacked, odds, always), far (home, town, valley), radio (sched, matters, silent),
// quit (first, heavy, never). How well a leader keeps to them goes by g.trait, which nobody tells you
const STEP_UP = { fight: ['never', 'attacked', 'odds', 'always'], far: ['home', 'town', 'valley'], quit: ['first', 'heavy', 'never'] },
  stepUp = (k, v, by = 1) => STEP_UP[k][clamp(STEP_UP[k].indexOf(v) + by, 0, STEP_UP[k].length - 1)];
// The fighting limit as this leader reads it today: a hothead goes one further, now and then
const fightAs = g => (g.trait === 'hothead' && R() < GROUPS.own.stretch ? stepUp('fight', g.sop.fight) : g.sop.fight),
  farAs = g => (['hothead', 'proud'].includes(g.trait) && R() < GROUPS.own.stretch * 0.6 ? stepUp('far', g.sop.far) : g.sop.far),
  quitAs = g =>
    g.trait === 'careful' && g.sop.quit === 'never'
      ? 'heavy'
      : ['hothead', 'proud'].includes(g.trait) && g.sop.quit === 'first' && R() < GROUPS.own.stretch
        ? 'heavy'
        : g.sop.quit;
// What a proud leader leaves out of a report
const hides = (g, lost) => (g.trait === 'proud' ? '' : lost);
// Soldiers were hurt by people of a town: the enemy is roused, and may come to that town
function groupBlame(g, down, why) {
  alertUp(ENEMY.up.kill * down);
  if (R() < GROUPS.own.blame) reprisal(groupHome(g), why);
}
// After losses: is it enough for them? Returns true if they go home to rest
function groupQuit(g) {
  const q = quitAs(g),
    n = g.people.length;
  if (g.over || G.t < g.rest) return false;
  const first_ = q === 'first' && n < (g.nwas ?? g.n0),
    heavy = q !== 'never' && n <= g.n0 * GROUPS.own.heavy;
  g.nwas = n;
  if (!first_ && !heavy) return false;
  g.rest = G.t + GROUPS.own.rest[heavy ? 'heavy' : 'first'];
  if (heavy) g.n0 = n; // from here they count anew
  truth(`The ${g.name} had enough for now: ${heavy ? 'heavy losses' : 'someone was lost'}.`);
  gnote(g, { kind: 'fact', tone: 'warn', text: `That is enough for us for now. We stay at home for ${heavy ? 'two days' : 'a day'}, as agreed.` });
  return true;
}
// At home with nothing to do: what they find to do by themselves, within their limits
function groupOwn(g) {
  const O = GROUPS.own;
  if (G.t < g.next || G.t < g.rest || isNight() || hour() > 15) return;
  g.next = G.t + between(O.every) * (g.trait === 'steady' ? 1.5 : 1);
  const home = groupHome(g),
    reach = GROUPS.reach[farAs(g)],
    lim = fightAs(g),
    n = members(g).length,
    near = q => dist(q, home) < reach,
    targets = [...G.posts.filter(p => !(p.down > G.t)).map(p => ({ id: p.id, x: p.x, y: p.y, guards: p.guards })), ...liveHolds()].filter(near),
    bold = g.trait !== 'steady' && (lim === 'always' || lim === 'odds'),
    // with good odds only: a place they have watched, with fewer guards than they are
    fair = targets.filter(T => lim === 'always' || (g.watched[T.id] && T.guards <= n * O.many)),
    roads = Object.values(PLACE).filter(q => near(q) && q !== home && roadKind(q) && !liveHolds().some(h => dist(h, q) < 700));
  let job = null;
  if (bold && fair.length && R() < O.raid) job = { kind: 'raid', ...at2(pick(fair)) };
  else if (bold && roads.length && R() < O.road) job = { kind: 'convoy', ...at2(pick(roads)) };
  else {
    // otherwise they watch: first what they have not watched yet
    const fresh = targets.filter(T => !(G.t - g.watched[T.id] < 2880)),
      spots = Object.values(PLACE).filter(q => near(q) && q !== home && !G.towns.some(o => PLACE[o.id] === q && o.id === g.town));
    const T = fresh.length ? pick(fresh) : spots.length ? pick(spots) : null;
    if (T) job = { kind: 'watch', ...at2(T) };
  }
  if (!job) return;
  truth(`The ${g.name} set out on its own account: ${GROUP_JOBS[job.kind][0].toLowerCase()} ${locName(job)}.`);
  groupTake(g, { ...job, own: true });
}
const at2 = q => ({ x: q.x, y: q.y });
