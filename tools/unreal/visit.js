// Groups that come to the cabin and ask for help: with a look at some place, or with a raid. Rules only, no screen. Loaded after fate.js.
// The leader and one more walk over from their home by day, wait in the yard, and go again when nobody answers. Only a group that thinks
// well of you comes. G.visit { g, who, kind, x, y, id, name, n, st, due, until } is what they want; camp may see all of it from st 'here' on.
// G.favors are the looks you have promised. On foot the two stand in the yard, and can be talked with.
//   visitHere()                  the visit that waits for an answer, or null
//   visitWords(v)                what the leader says
//   visitAnswer(yes, team)       recon: that team goes and looks. raid: that team sits down with them at once, over the map (raidplan.js)
const VISIT = {
  on: true,
  trust: 40, // what they must think of you
  hours: [7, 13], // when they set out
  chance: 0.25, // a day
  every: 2880, // at least, between two visits
  wait: 300, // how long they stay in the yard
  far: 6000, // from their home, for what they ask about
  raid: 0.45, // how often it is a raid, when they know a place worth one
  favor: { days: 3, did: 8, team: 3, late: -6, raid: 0.6 }, // raid: how often they go for the place themselves once you have told them
  no: -2,
};
const visitHere = () => (G.visit && ['here', 'table'].includes(G.visit.st) ? G.visit : null),
  visitAsks = () => (G.visit && G.visit.st === 'here' ? G.visit : null),
  visitWords = v =>
    v.kind === 'recon'
      ? `"There are soldiers ${v.name}, or so people say. We cannot get close without being seen, and you have better eyes than we do. Will you look for us, and tell us how many?"`
      : `"We have watched ${v.name}. About ${v.n} on guard. It is too much for us alone. Come with us, and we will do it together."`;
// Places a group would ask about. Nothing that you have just told them, and nothing that burned down
function visitWants(g, kind) {
  const home = groupHome(g);
  return [...G.posts.filter(p => !(p.down > G.t)), ...liveHolds()].filter(
    q => q.guards > 0 && dist(q, home) < VISIT.far && (kind === 'raid' ? g.watched[q.id] : !g.watched[q.id]) && !(G.favors || []).some(f => f.id === q.id),
  );
}
function visitThink() {
  if (G.visit || G.camp.move || !inRange(hour(), VISIT.hours) || G.t < (G.visitT || 0) || G.visitDay === day()) return;
  G.visitDay = day();
  if (R() > VISIT.chance) return;
  const L = liveGroups().filter(
    g =>
      g.told &&
      !g.rep.over &&
      !g.rep.doubt &&
      !ledBy(g) &&
      !g.silent &&
      !g.task &&
      groupAtHome(g) &&
      g.rest <= G.t &&
      bondOf(g).trust >= VISIT.trust &&
      members(g).length > 2,
  );
  if (!L.length) return;
  const g = pick(L),
    raids = G.plan ? [] : visitWants(g, 'raid'),
    looks = visitWants(g, 'recon'),
    kind = raids.length && (!looks.length || R() < VISIT.raid) ? 'raid' : 'recon',
    T = (kind === 'raid' ? raids : looks).sort((a, b) => dist(a, g) - dist(b, g))[0];
  if (!T) return;
  const mins = planMins(groupHome(g), planWay(groupHome(g), G.camp, 'hidden'), 'hidden', false),
    with_ = g.people.find(i => i !== g.leader);
  G.visit = {
    g: g.id,
    who: [g.leader, with_],
    kind,
    id: T.id,
    x: T.x,
    y: T.y,
    name: kind === 'raid' ? planName(T) : PLACE[T.at] ? `at ${PLACE[T.at].name}` : `near ${locName(T)}`,
    n: Math.max(1, T.guards + (R() < g.skill ? 0 : pick([-2, -1, 1, 2]))),
    st: 'way',
    t: G.t,
    due: G.t + mins,
  };
  g.rest = Math.max(g.rest, G.visit.due + VISIT.wait); // the others wait at home for their leader
  truth(`${P(g.leader).name} set out for the cabin, to ask for help.`);
}
const inRange = (h, [a, b]) => h >= a && h < b;
function visitOver(again) {
  const g = grpOf(G.visit.g);
  if (g) g.rest = 0;
  G.visit = null;
  G.visitT = G.t + (again || VISIT.every);
}
function visitStep() {
  const v = G.visit;
  if (!v) return visitThink();
  const g = grpOf(v.g);
  if (!g || g.over || g.silent || ledBy(g) || v.who.some(i => !g.people.includes(i) || P(i).st !== 'ok')) return visitOver();
  if (v.st === 'way' && G.t >= v.due) {
    if (G.camp.move) return visitOver(1440);
    if (isNight()) return; // they wait in the woods until they can be seen for who they are
    v.st = 'here';
    v.until = G.t + VISIT.wait;
    groupHeard(groupSeenBy(g), g, G.t);
    if (campPeople().length)
      log(
        'good',
        `${listOf(v.who.map(i => P(i).name))} of the ${g.name} are at the edge of the yard, with their hands where we can see them. They ask for our help ${v.kind === 'raid' ? 'with a raid' : 'to look at a place'}.`,
        G.camp,
      );
  } else if (v.st === 'here' && G.t >= v.until) {
    log(
      'info',
      campPeople().length
        ? `${first(g.leader)} of the ${g.name} could not wait any longer, and has gone home.`
        : `The ${g.name} was here and found nobody. A note under the woodpile says they will come again.`,
      G.camp,
    );
    if (campPeople().length) bondUp(g, VISIT.no);
    visitOver(campPeople().length ? 0 : 1440);
  } else if (v.st === 'table' && !planOn('calling', 'meeting')) visitOver();
}
function visitAnswer(yes, team) {
  const v = visitAsks(),
    g = v && grpOf(v.g),
    t = teamOf(team),
    T = v && (G.posts.find(p => p.id === v.id) || G.holds.find(h => h.id === v.id));
  if (!v) return { ok: false, why: 'Nobody is waiting for an answer.' };
  if (yes && (!t || !leads(t).length || atRadio(t))) return { ok: false, why: 'One of the six has to go.' };
  if (v.kind === 'raid') {
    if (yes && G.plan) return { ok: false, why: 'One plan at a time. Finish or drop the other one first.' };
    if (!yes && G.plan) bondUp(g, VISIT.no);
    else {
      if (!T) return (visitOver(), { ok: false, why: 'The soldiers have left that place.' });
      // the meeting is here and now, and the plan is theirs to begin with
      G.plan = newPlan(T, { x: G.camp.x, y: G.camp.y }, null);
      Object.assign(G.plan, {
        st: 'offer',
        from: g.id,
        until: G.t + VISIT.wait,
        name: planName(T),
        here: [g.id],
        after: at2(groupHome(g)), // afterwards nobody leads soldiers to the cabin
        wants: g.trait === 'hothead' ? 'over' : g.trait === 'careful' ? 'assault' : 'block',
      });
      if (yes && G.posts.includes(T) && !G.known.posts.some(p => p.id === T.id)) G.known.posts.push({ id: T.id, x: T.x, y: T.y, t: G.t });
      // they have counted the guards, and tell us
      if (yes) {
        const grade = (g.skill >= 0.7 ? 'A' : g.skill >= 0.45 ? 'B' : 'C') + 3;
        G.reports.push({
          id: G.nextId++,
          t: G.t,
          x: T.x,
          y: T.y,
          name: planName(T),
          rel: grade[0],
          grade,
          team: g.id,
          text: `The ${g.name} watched it. About ${v.n} guards.`,
        });
      }
      g.rest = 0;
      const r = planAnswer(yes, team);
      if (!r.ok) return ((G.plan = null), r);
    }
    if (!yes) return (visitOver(), { ok: true, say: `${first(g.leader)} nods, and goes.` });
    v.st = 'table';
    return { ok: true, plan: true, say: `${first(leads(t)[0].id)} sits down with ${first(g.leader)} over the map.` };
  }
  if (yes) {
    const r = paceOrder(t, [{ kind: 'observe', x: v.x, y: v.y, how: 'hidden' }], {});
    if (!r.ok) return r;
    (G.favors = G.favors || []).push({ g: g.id, id: v.id, x: v.x, y: v.y, name: v.name, t: G.t, by: G.t + VISIT.favor.days * 1440 });
    bondUp(g, 2);
    log('info', `We promised ${first(g.leader)} a look at the soldiers ${v.name} within ${VISIT.favor.days} days.`, v);
  } else bondUp(g, VISIT.no);
  visitOver();
  return { ok: true, say: yes ? `${first(leads(t)[0].id)} will go and look.` : `${first(g.leader)} nods, and goes.` };
}
// What you promised to look at
function favorStep() {
  const F_ = VISIT.favor;
  for (const f of (G.favors || []).slice()) {
    const g = grpOf(f.g),
      done = text => {
        G.favors = G.favors.filter(q => q !== f);
        if (text) log(text[0], text[1], f);
      };
    if (!g || g.over || g.rep.over) {
      done();
      continue;
    }
    // any report of your own people counts, whoever wrote it
    const rep = G.reports.filter(r => r.t > f.t && dist(r, f) < 500 && !grpOf(r.team)).pop();
    if (rep && !f.have) f.have = G.t;
    const path = f.have && groupLink(g);
    if (path || (f.have && g.met > f.have)) {
      if (path) transmit(path.slice(0, -1), `${groupCall(g)} ${locWords(f)} WATCHED`, { key: g.key, method: G.method });
      g.watched[f.id] = G.t;
      bondUp(g, F_.did, F_.team);
      done(['good', `The ${g.name} knows now what we saw ${f.name}. ${first(g.leader)}: "That is more than anyone else has done for us."`]);
      const T = G.posts.find(p => p.id === f.id && !(p.down > G.t)) || liveHolds().find(h => h.id === f.id),
        lim = g.sop.fight;
      // and they use it, as far as their orders let them
      if (
        T &&
        !g.task &&
        !ledBy(g) &&
        T.guards > 0 &&
        (lim === 'always' || (lim === 'odds' && T.guards <= members(g).length * GROUPS.own.many)) &&
        R() < F_.raid
      ) {
        truth(`The ${g.name} went to raid ${planName(T)}, after what you had told them.`);
        groupTake(g, { kind: 'raid', x: T.x, y: T.y, own: true });
      }
    } else if (G.t > f.by && !f.have) {
      bondUp(g, F_.late);
      done(['warn', `We promised the ${g.name} a look at the soldiers ${f.name}, and nobody went. They will remember it.`]);
    } else if (G.t > f.by + 4320) done();
  }
}

// ---------- Into the rules ----------
if (VISIT.on) {
  const tick = groupsTick,
    folk = campFolk,
    word = campWord,
    choices = talkChoices,
    say = talkSay,
    guest = id => {
      const v = visitHere();
      return v && v.who.includes(id) ? v : null;
    };
  groupsTick = () => {
    tick();
    if (G.groups && (G.visit || (G.favors || []).length || liveGroups().length))
      grp(() => {
        visitStep();
        favorStep();
      });
  };
  // the two of them stand together at the edge of the yard, and not where the others work
  campFolk = () => {
    const was = LIVES.sets.get('CAMP'),
      here = was ? was.people.filter(m => m.guest) : [],
      v = visitHere();
    if (was) was.people = was.people.filter(m => !m.guest);
    const S_ = folk();
    if (!v) {
      for (const m of here) if (m.chat) endChat(S_, m.chat);
      return S_;
    }
    for (const [i, id] of v.who.entries()) {
      let m = here.find(q => q.id === id);
      if (!m) {
        const at = visitSpot(i);
        m = { id, guest: true, name: first(id), ...at, h: Math.atan2(G.camp.y - at.y, G.camp.x - at.x), v: 0, path: [], sp: 6.6, job: 'guest', until: 1e9 };
      }
      Object.assign(m, { until: LIVES.s + 1e6, job: 'guest', path: [] });
      S_.people.push(m);
    }
    return S_;
  };
  campWord = p => {
    const v = guest(p.id);
    if (!v) return word(p);
    if (v.st === 'table') return 'Let us get this right, and then go.';
    return p.id === v.who[0] ? visitWords(v).slice(1, -1) : `Talk to ${first(v.who[0])}. I only carry the water.`;
  };
  talkChoices = () => {
    const v = F.talk.m.id && guest(F.talk.m.id);
    if (!v || v.st !== 'here' || F.talk.m.id !== v.who[0]) return choices();
    return [...(v.yes ? [] : [['yes', 'Say that we will help']]), ['no', 'Say that we cannot'], ['bye', 'Let them wait']];
  };
  talkSay = what => {
    const v = F.talk && F.talk.m.id && guest(F.talk.m.id);
    if (!v || !['yes', 'no'].includes(what) || !talkChoices().some(q => q[0] === what)) return say(what);
    if (what === 'yes') {
      v.yes = true;
      v.until = Math.max(v.until, G.t + VISIT.wait);
      return reply('Good. Then decide who goes, and show me on the map.');
    }
    endTalk();
    visitAnswer(false);
  };
}
// Dry, open ground on the edge of the yard
function visitSpot(i) {
  for (const r of [26, 32, 20, 40])
    for (let k = 0; k < 12; k++) {
      const a = Math.PI / 2 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.5,
        q = { x: G.camp.x + Math.cos(a) * r + i * 1.6, y: G.camp.y + Math.sin(a) * r };
      if (!wetAt(q.x, q.y) && !BUILT.some(b => Math.hypot(b.x - q.x, b.y - q.y) < Math.max(b.w, b.d) + 2)) return q;
    }
  return { x: G.camp.x + 24 + i * 1.6, y: G.camp.y + 10 };
}
