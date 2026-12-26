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
    sop: { fight: 'odds', far: 'valley', radio: 'matters', quit: 'heavy' },
    second: null,
    born: G.t,
    lost: 0,
    told: 0,
    net: false,
    rep: { x: at.x, y: at.y, t: G.t, note: 'At home', n, key: t.key },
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
      groupTake(g, k.task);
      groupNews(g, t);
      gsay(t, 'good', `Found the ${g.name} and passed on the order.`, 'ORDER GIVEN AT', groupSeenBy(g));
      t.tasks.push({ kind: 'return' });
      return true;
    }
    if (t.work < 90) return false;
    say_(t, 'warn', `Could not find the ${g ? g.name : 'group'}. They are not where we last heard of them.`);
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
const groupSeenBy = (g, x = {}) => ({ k: 'at', id: g.id, x: g.x, y: g.y, n: g.people.length, note: groupDoing(g), key: g.key, ...x }),
  groupDoing = g =>
    g.over ? 'Gone' : g.task ? GROUP_JOBS[g.task.kind][0] + (g.task.kind === 'home' ? '' : ' ' + locName(g.task)) : groupAtHome(g) ? 'At home' : 'Waiting';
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
    g.rep = { x: o.x, y: o.y, t: when, note: o.note || 'At home', n: o.n, key: o.key ?? g.rep.key };
    if ('led' in o) g.rep.led = o.led;
    if (o.over) g.rep.over = o.over;
  }
}
// Straight from the group, over the radio
const groupNow = g => groupHeard(groupSeenBy(g, g.over ? { over: g.over.why } : {}), g, G.t);
// Everything a group has seen goes to one of the six who is with it, and they bring it today's code
function groupNews(g, t) {
  for (const e of g.obs.splice(0)) observe(t, { ...e, text: e.text && `The ${g.name} told us: ${e.text}` });
  if (g.key !== t.key) observe(t, { kind: 'fact', text: `Gave the ${g.name} the code we use.` });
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
function groupLink(g) {
  if (!campRadio() || g.key !== G.key) return null;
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
function groupTake(g, task) {
  Object.assign(g, { task: { ...task, t: G.t }, path: [], there: false, work: 0, hide: 0, call: G.t + GROUPS.call });
}
const runnerToGroup = g => G.teams.find(r => r.tasks.some(k => k.kind === 'gdeliver' && k.to === g.id));
// Tells a group what to do: by radio if that reaches them, or by one of yours standing with them, and otherwise by a runner from camp.
// how: 'runner' sends one even when the radio would do
function groupOrder(g, kind, at, o = {}) {
  if (G.over || g.over) return { ok: false, why: 'That group is no more.' };
  const lt = ledBy(g);
  if (lt) return { ok: false, why: `${first(leads(lt)[0].id)} leads them now. Give the order to ${first(leads(lt)[0].id)}.` };
  at = kind === 'home' ? groupHome(g) : at;
  const task = { kind, x: at.x, y: at.y },
    text = `${groupCall(g)} ${GROUP_JOBS[kind][1]}${kind === 'home' ? '' : ' ' + locWords(task)}`,
    path = o.how === 'runner' ? null : groupLink(g);
  if (path) {
    const tx = transmit(path.slice(0, -1), text, { key: g.key, method: G.method });
    if (g.radio) g.charge = Math.max(0, g.charge - 0.5);
    log('radio', `To the ${g.name}: ${tx.text}. ${tx.sec.toFixed(0)} seconds on the air.`);
    groupTake(g, task);
    groupNow(g);
    return { ok: true, by: 'radio' };
  }
  // one of yours who is with them can say it, if camp reaches that one
  const by = o.how === 'runner' ? null : G.teams.find(t => !isIdle(t) && leads(t).length && dist(t, g) < GROUPS.near && teamPath(t));
  if (by) {
    const tx = transmit(teamPath(by).slice(0, -1), `${by.id} TELL ${text}`, { key: by.key, method: G.method });
    log('radio', `To ${by.id}, for the ${g.name}: ${tx.text}.`);
    groupTake(g, task);
    groupNews(g, by);
    gsay(by, 'info', `Passed your order on to the ${g.name}.`, 'ORDER GIVEN AT', groupSeenBy(g));
    return { ok: true, by: 'voice', who: by.id };
  }
  if (runnerToGroup(g)) return { ok: false, why: `A runner is already on the way to the ${g.name}.` };
  const r = freeRunner();
  if (!r) return { ok: false, why: `No radio contact with the ${g.name}, and nobody at camp is free to run the order.` };
  order(r, [{ kind: 'gdeliver', x: g.rep.x, y: g.rep.y, to: g.id, task, how: 'careful' }]);
  const who = first(r.people[0]);
  log('info', `${who} left camp on foot with an order for the ${g.name}.`);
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
      if (g.net && !g.over && !ledBy(g) && g.key === G.key && groupNode(g)) groupNow(g);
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
      if (!g.path.length) g.there = true;
      return;
    }
  }
  g.still = 1;
  g.work += dt;
  if (!GROUP_DO[k.kind](g, k, dt) || g.over) return;
  if (k.kind === 'home') g.task = null;
  else groupTake(g, { ...groupHome(g), kind: 'home' });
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
    if (p.mode === 'raid' || p.raid || p.hunt || p.fight) continue;
    const r = visR(p, g) * GROUPS.seen;
    if (d < r && R() < dt * (0.012 + 0.13 * (1 - d / r)) && canSee(p, g)) return groupSeen(g, `${p.id} patrol`);
  }
  if (g.task.close) return false; // going in: the odds of the raid cover it
  for (const h of liveHolds()) {
    const d = dist(h, g),
      r = d < 700 ? visR(h, g) * GROUPS.seen : 0;
    if (d < r && R() < dt * GOALS.notice * (1.2 - d / r) && canSee(h, g)) return groupSeen(g, `a sentry at ${PLACE[h.at] ? PLACE[h.at].name : h.id}`);
  }
  return false;
}
// Seen: they scatter and go home. A good leader loses fewer
function groupSeen(g, by) {
  const at = locName(g);
  alertUp(ENEMY.up.seen);
  heat(g, 18);
  const lost = groupLosses(g, (GROUPS.caught * (1.6 - g.skill)) / 0.25 / (1 + GROUPS.taken / (1 - GROUPS.taken)));
  truth(`The ${g.name} was seen by ${by} near ${at}, and scattered.`);
  dispatch(g, 300, 'search', rr(6, 20));
  if (!groupCheck(g)) return true;
  gnote(g, { kind: 'fact', tone: 'bad', x: g.x, y: g.y, say: 'SEEN AT', text: `Soldiers saw us near ${at}. We scattered, and are making for home.${lost}` });
  groupTake(g, { ...groupHome(g), kind: 'home' });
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
      text: `Report on ${rep.name}, graded ${rep.grade}. ${text}`,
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
      if (!isNight()) return false;
      Object.assign(k, { close: true, x: T.x, y: T.y });
      g.there = false;
      return false;
    }
    const n = T.guards,
      ps = members(g),
      watched = G.reports.some(r => dist(r, T) < 500) || g.obs.some(o => o.report && dist(o.report, T) < 500),
      win =
        n < 1 || R() < clamp(C.base + C.skill * g.skill + (watched ? C.watched : 0) + Math.min(0.2, (ps.length - 2) * C.each) - (n - 5) * C.guard, 0.05, 0.9);
    heat(T, 45);
    bheat(T, 45);
    alertUp(ENEMY.up.seen);
    const lost = n < 1 ? '' : groupLosses(g, C.risk[win ? 0 : 1]);
    if (!groupCheck(g)) return true;
    if (!win) {
      dispatch(T, 600, 'search', 12);
      truth(`The ${g.name} raided ${name} and was beaten off.`);
      gnote(g, {
        kind: 'fact',
        tone: 'bad',
        x: T.x,
        y: T.y,
        say: 'RAID FAILED AT',
        text: `The raid on ${name} failed${watched ? '' : '. We went in without anyone having watched it first'}.${lost}`,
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
        text: `The generator at ${name} is burning. That post is deaf until they replace it, two days at least.${lost}`,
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
        text: `We hit ${name} after dark and put ${down} of them down. What we took is hidden outside ${groupHome(g).name}.${lost}`,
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
      lost = groupLosses(g, C.risk[win ? 0 : 1] * (foe / (foe + us)) * 2);
    if (real) convoyHit(real, k, win);
    if (!groupCheck(g)) return true;
    truth(`The ${g.name} ${win ? 'stopped' : 'failed to stop'} ${real ? 'the convoy' : 'a truck'} with ${n} guards near ${locName(k)}.`);
    if (win) {
      const haul = rollHaul(C.haul);
      convoyCost(k, n);
      dispatch(k, 300, 'search', rr(8, 25));
      gnote(g, {
        ...groupCache(g, haul),
        tone: 'good',
        say: 'STOPPED A TRUCK AT',
        text: `Stopped ${real ? 'the convoy' : 'a truck'} with ${n} guards near ${locName(k)}. In it: ${loadWords(haul)}. It is hidden outside ${groupHome(g).name}.${lost}`,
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
  if (!G.groups || !liveGroups().length) return;
  grp(() => {
    for (const g of G.groups) {
      if (g.over && (g.said || !g.told)) continue;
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
      const path = g.over ? null : groupLink(g);
      g.net = !!path;
      if (!path) continue;
      if (g.obs.length) groupTell(g, path);
      else if (!groupAtHome(g) && G.t >= (g.call || 0)) {
        // a few words now and then, so that camp knows where they are. The enemy can hear them too
        g.call = G.t + GROUPS.call;
        transmit(wayBack(path).slice(0, -1), `${groupCall(g)} AT ${locWords(g)}`, { key: g.key, method: 'voice' });
        if (g.radio) g.charge = Math.max(0, g.charge - 0.5);
      }
      groupNow(g);
    }
  });
}
// What camp can tell about reaching a group, from what it last heard: 'net', 'code' (they do not have today's), 'led' or 'out'
const groupReach = g => (g.rep.led ? 'led' : g.rep.over ? 'over' : g.rep.key !== G.key ? 'code' : G.t - g.rep.t <= GROUPS.net + 1 ? 'net' : 'out');
