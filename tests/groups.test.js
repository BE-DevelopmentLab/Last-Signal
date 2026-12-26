// Resistance groups, one situation at a time: node groups.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,step,order,teamOf,fitGame,townOf,grpOf,groupIn,liveGroups,ledBy,ledGroups,members,raiseBar,makeOffer,grp,chooseLeader,groupOrder,groupLink,groupReach,radioFor,folkOrder,groupStep,groupsTick,groupSeen,groupOwn,groupQuit,loseMember,groupNews,groupNow,lastCheck,grpOf,hour,dist,newKey,room,endGroup,drop,deliver,tryReport,isNight,roadKind,GROUP_DO,S,PLACE,GROUPS,P,dbg:()=>G}})()`,
);
const { PLACE, GROUPS } = L;
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const run = (G, min, until = () => false) => {
  for (let i = 0; i < min * 2 && !G.over; i++) {
    G.camp.food = 60;
    G.camp.batt = 20;
    L.step(0.5);
    if (until()) return true;
  }
  return false;
};
const quiet = G => {
  for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
  for (const u of G.law) Object.assign(u, { mode: 'off', next: 1e9, x: -9000, y: -9000 });
};
const said = (G, re) => G.log.some(l => re.test(l.text));
const put = (t, p) => Object.assign(t, { x: p.x, y: p.y, away: true, tasks: [], path: [], policy: 'report' });
const at = (G, h) => {
  const t = Math.floor(G.t / 1440) * 1440 + h * 60;
  G.t = t > G.t ? t : t + 1440;
};
const ally = (G, id, trust = 70) => Object.assign(L.townOf(id), { ally: true, known: true, trust, radio: true, seen: { t: G.t, trust, pool: PLACE[id].n } });
const start = (seed, town = 'RICECREEK', trust = 70) => {
  const G = L.newGame(seed);
  quiet(G);
  ally(G, town, trust);
  return G;
};
// One of the six stands in the town with a radio and raises a group there
const raised = (seed, o = {}) => {
  const G = start(seed, o.town || 'RICECREEK', o.trust || 70),
    t = L.teamOf('EMILY'),
    p = PLACE[o.town || 'RICECREEK'];
  put(t, p);
  Object.assign(t, { radio: 'ham', charge: 100 });
  t.bag.ham = o.spare ?? 1;
  t.tasks = [{ kind: 'raise', x: p.x, y: p.y, how: 'hidden', there: true }];
  run(G, 200, () => L.liveGroups().length);
  return { G, t, g: L.liveGroups()[0] };
};

{
  const G = start(11, 'RICECREEK', 30),
    o = L.townOf('RICECREEK');
  check('a town that does not trust you enough stands behind no group', /trust us more/.test(L.raiseBar(o)), L.raiseBar(o));
  o.trust = 70;
  check('one that does, will', L.raiseBar(o) === null);
  let two = 0,
    three = 0,
    right = 0,
    all = 0;
  for (let i = 0; i < 400; i++) {
    const f = L.grp(() => L.makeOffer(o));
    f.list.length === 2 ? two++ : three++;
    for (const c of f.list) {
      all++;
      if (GROUPS.says.able.some(a => a[c.skill >= 0.6 ? 0 : 1] === c.says[0])) right++;
    }
    if (new Set(f.list.map(c => c.name)).size !== f.list.length) two = -1e9;
  }
  check('it puts forward two or three leaders, each with a name of their own', two > 50 && three > 50, `${two} and ${three}`);
  check('what the neighbors say about them is right about three times in four', right / all > 0.68 && right / all < 0.82, (right / all).toFixed(2));
}
{
  const { G, t, g } = raised(12);
  check('one of the six raises a group in a town that trusts them', !!g, g && g.name);
  check('never more than eight, and never fewer than three', g.people.length <= GROUPS.most && g.people.length >= GROUPS.least, g.people.length);
  check('its people cost the town trust and volunteers', L.townOf('RICECREEK').trust < 70 && L.townOf('RICECREEK').pool < PLACE.RICECREEK.n);
  check('a spare handheld goes to the group', g.radio === 'ham' && !t.bag.ham);
  check('camp hears of it and of who leads it', g.told > 0 && said(G, /Rice Creek group is formed/), G.log.filter(l => /group/.test(l.text)).pop()?.text);
  check('its people are no followers of whoever raised it', !t.people.some(i => g.people.includes(i)) && L.room(t) > 0);
  check('a second group cannot come from the same town', /already has/.test(L.raiseBar(L.townOf('RICECREEK'))));
  check('the game can be saved with it', !!JSON.parse(JSON.stringify(G)).groups[0].rep);
}
{
  // the player is asked, and names the second of them
  L.S.groupAsk = true;
  const G = start(13),
    t = L.teamOf('EMILY');
  put(t, PLACE.RICECREEK);
  Object.assign(t, { radio: 'ham', charge: 100 });
  t.tasks = [{ ...PLACE.RICECREEK, kind: 'raise', how: 'hidden', there: true }];
  run(G, 200, () => G.known.offers.RICECREEK);
  const k = G.known.offers.RICECREEK;
  check(
    'the town waits for you to choose',
    !!k && k.ask && !L.liveGroups().length && k.list.every(c => c.says.length === 2 && c.skill === undefined),
    JSON.stringify(k && k.list[0]),
  );
  const r = L.chooseLeader('RICECREEK', 1);
  run(G, 120, () => L.liveGroups().length);
  const g = L.liveGroups()[0];
  check('the one you name leads it', r.ok && !!g && L.P(g.leader).name === k.list[1].name, r.by);
  check('and the question is closed', !G.known.offers.RICECREEK);
  L.S.groupAsk = false;
}
{
  const { G, g } = raised(14);
  at(G, 9);
  check('at home with a radio, camp can reach them', !!L.groupLink(g));
  const sent = G.sent,
    r = L.groupOrder(g, 'watch', PLACE.STORE);
  check('an order goes out by radio', r.ok && r.by === 'radio' && G.sent === sent + 1 && g.task.kind === 'watch', r.why);
  run(G, 60);
  check('they set out', L.GROUPS && Math.hypot(g.x - PLACE.RICECREEK.x, g.y - PLACE.RICECREEK.y) > 300);
  run(G, 900, () => G.reports.some(q => q.team === g.id));
  const rep = G.reports.find(q => q.team === g.id);
  check('they watch the place and report what they saw', !!rep && /[ABC][1-5]/.test(rep.grade), rep && rep.text);
  run(G, 600, () => !g.task);
  check('and go home again', Math.hypot(g.x - PLACE.RICECREEK.x, g.y - PLACE.RICECREEK.y) < 220, g.task && g.task.kind);
}
{
  // live on the map while camp can hear them, last known when it cannot
  const { G, g } = raised(15);
  at(G, 9);
  L.groupOrder(g, 'watch', PLACE.STORE);
  run(G, 40);
  check(
    'in contact, camp knows where they are now',
    G.t - g.rep.t <= 6 && Math.hypot(g.rep.x - g.x, g.rep.y - g.y) < 400 && L.groupReach(g) === 'net',
    L.groupReach(g),
  );
  g.charge = 0;
  g.radio = null;
  const was = { ...g.rep };
  run(G, 90);
  check(
    'radio off: only where they were last heard',
    g.rep.t === was.t && g.rep.x === was.x && L.groupReach(g) === 'out',
    L.groupReach(g) + ' ' + (G.t - g.rep.t),
  );
  const r = L.groupOrder(g, 'home', null);
  check('then an order goes by runner', r.ok && r.by === 'runner', r.why);
}
{
  // a new code they were not given cuts them off, until someone brings it
  const { G, t, g } = raised(16);
  put(t, G.camp);
  t.away = false;
  run(G, 10);
  L.newKey('NEW', 'keyword', 'QXJVKWPZRTMB');
  run(G, 10);
  check('a code they do not have cuts them off', !L.groupLink(g) && L.groupReach(g) === 'code', L.groupReach(g));
  const r = L.groupOrder(g, 'watch', PLACE.STORE);
  check('a runner takes the order', r.ok && r.by === 'runner', r.why);
  run(G, 900, () => g.task && g.task.kind === 'watch');
  check('and with it the code camp uses', g.key === G.key && !!g.task, `${g.key} ${G.key}`);
}
{
  // without any radio of their own, and no set in town
  const { G, g } = raised(17, { spare: 0 });
  L.townOf('RICECREEK').radio = false;
  check('no radio at all: nothing reaches them but a runner', !g.radio && !L.groupLink(g));
}
{
  const { G, g } = raised(18);
  for (const p of G.posts) p.guards = 3;
  const lp = G.posts[0];
  G.reports.push({ id: 999, t: G.t, x: lp.x, y: lp.y, name: 'Listening post', rel: 'A', grade: 'A2', team: 'X', text: '', post: lp.id });
  g.skill = 0.9;
  at(G, 12);
  L.groupOrder(g, 'raid', lp);
  let waited = false;
  run(G, 1900, () => {
    if (g.task && g.task.kind === 'raid' && !g.task.close && g.there && !L.isNight()) waited = true;
    return lp.down > G.t || !g.task || g.task.kind === 'home';
  });
  check('a raid waits in cover for dark', waited);
  const beaten = G.truth.some(l => /beaten off/.test(l.text));
  check('then goes in: the post burns, or they are beaten off', lp.down > G.t || beaten, beaten ? 'beaten off' : 'burned');
  run(G, 900, () => said(G, /Rice Creek group: (The generator|The raid)/));
  check('and camp hears how it went', said(G, /Rice Creek group: (The generator|The raid)/));
}
{
  // many raids: a good leader does better than a poor one
  const tally = skill => {
    let won = 0,
      lost = 0;
    for (let s = 0; s < 60; s++) {
      const { G, g } = raised(100 + s);
      const lp = G.posts[0];
      g.skill = skill;
      Object.assign(g, { x: lp.x, y: lp.y, there: true, task: { kind: 'raid', x: lp.x, y: lp.y, close: true } });
      const n = g.people.length;
      L.grp(() => L.GROUP_DO.raid(g, g.task, 1));
      if (lp.down > G.t) won++;
      lost += n - g.people.length;
    }
    return { won, lost };
  };
  const a = tally(0.9),
    b = tally(0.3);
  check('a good leader wins more raids and loses fewer people', a.won > b.won + 5 && a.lost <= b.lost, `${JSON.stringify(a)} against ${JSON.stringify(b)}`);
}
{
  const { G, g } = raised(19);
  const spot = { x: PLACE.TRUCKSTOP.x, y: PLACE.TRUCKSTOP.y - 900 };
  check('the interstate is a road with trucks all day', L.roadKind(PLACE.TRUCKSTOP) === GROUPS.convoy.big || L.roadKind(spot) !== undefined);
  let done = 0,
    haul = 0;
  for (let i = 0; i < 40 && L.liveGroups().includes(g) && g.people.length > 2; i++) {
    Object.assign(g, { x: PLACE.TRUCKSTOP.x, y: PLACE.TRUCKSTOP.y, there: true, work: 0, obs: [] });
    g.task = { ...PLACE.TRUCKSTOP, kind: 'convoy' };
    for (let k = 0; k < 2000 && !L.grp(() => L.GROUP_DO.convoy(g, g.task, 5)); k++) g.work += 5;
    done++;
    if (g.obs.some(e => e.kind === 'cache')) haul++;
  }
  check('lying in wait by a road ends, with a truck stopped or not', done > 0, `${haul} of ${done} stopped, ${g.people.length} left`);
  check(
    'what they take is hidden for you outside their town',
    haul === 0 || G.caches.some(q => Math.hypot(q.x - PLACE.RICECREEK.x, q.y - PLACE.RICECREEK.y) < 900),
  );
}
{
  // soldiers who see a group
  const { G, g } = raised(20);
  const n = g.people.length,
    alert = G.en.alert;
  Object.assign(g, { x: PLACE.STORE.x, y: PLACE.STORE.y, task: { ...PLACE.STORE, kind: 'watch' }, there: true });
  let lost = 0;
  for (let i = 0; i < 30 && !g.over; i++) {
    L.grp(() => L.groupSeen(g, 'a test'));
    lost = n - g.people.length;
  }
  check('seen by soldiers, a group scatters for home and the enemy is roused', (g.over || g.task.kind === 'home') && G.en.alert > alert);
  check('seen often enough, it loses people, and in the end is no more', lost > 0, `${lost} of ${n}`);
  check('none of them is held as one of yours would be', !Object.keys(G.known.taken).length && !G.people.some(p => p.group && p.st === 'captured'));
}
{
  // one of the six takes command, and gives it back
  const { G, t, g } = raised(21);
  const n = g.people.length;
  t.tasks = [{ kind: 'glead', to: g.id, x: g.x, y: g.y, how: 'hidden', there: true }];
  run(G, 30, () => L.ledBy(g));
  check('one of the six can take command: the group walks with them', L.ledBy(g) === t && t.people.length === n + 1, t.people.length);
  check('and then orders go to that one, not to the group', !L.groupOrder(g, 'watch', PLACE.STORE).ok);
  t.tasks = [{ kind: 'move', x: g.x + 400, y: g.y, how: 'careful' }];
  run(G, 30);
  check('the group goes where they go', Math.hypot(g.x - t.x, g.y - t.y) < 5 && L.groupReach(g) === 'led', L.groupReach(g));
  t.tasks = [{ kind: 'gleave', x: t.x, y: t.y, there: true }];
  run(G, 10, () => !L.ledBy(g));
  check(
    'sent home, it is on its own again with its radio',
    !L.ledBy(g) && t.people.length === 1 && g.radio === 'ham' && g.people.length === n,
    `${t.people.length} ${g.radio}`,
  );
  run(G, 300, () => !g.task);
  check('and walks home', Math.hypot(g.x - PLACE.RICECREEK.x, g.y - PLACE.RICECREEK.y) < 220);
}
{
  // whoever leads them is lost
  const { G, t, g } = raised(22);
  t.tasks = [{ kind: 'glead', to: g.id, x: g.x, y: g.y, how: 'hidden', there: true }];
  run(G, 30, () => L.ledBy(g));
  Object.assign(t, { x: PLACE.STORE.x, y: PLACE.STORE.y });
  L.drop(t, L.P('emily'), 'gone');
  L.endGroup(t);
  check(
    'if the one who leads them is lost, the group is not: it goes home',
    !g.over && !L.ledBy(g) && g.people.length >= 3 && g.task && g.task.kind === 'home' && members(g) > 2,
  );
  function members(q) {
    return q.people.filter(i => L.P(i).st === 'ok').length;
  }
}
{
  const G = L.newGame(23);
  const s = JSON.parse(JSON.stringify(G));
  delete s.groups;
  delete s.grp;
  delete s.known.offers;
  L.fitGame(s);
  check('a game saved before groups opens', Array.isArray(s.groups) && !!s.grp && !!s.known.offers);
}

// ---------- Step 2: standing orders, the leader's nature, losing contact ----------
// a spot outside their town from which camp still hears them
const NEAR = { x: PLACE.RICECREEK.x + 420, y: PLACE.RICECREEK.y + 260 };
const outAt = (g, q) => Object.assign(g, { x: q.x, y: q.y, there: true, work: 0 });
{
  const { G, g } = raised(31);
  check(
    'a new group has standing orders nobody had to set',
    JSON.stringify(g.sop) === JSON.stringify(GROUPS.sop) && g.rep.sop.radio === 'sched',
    JSON.stringify(g.sop),
  );
  at(G, 9);
  const r = L.groupOrder(g, 'sop', null, { sop: { fight: 'never', quit: 'first' } });
  check(
    'standing orders go to them by radio like any order',
    r.ok && r.by === 'radio' && g.sop.fight === 'never' && g.sop.quit === 'first' && g.sop.far === GROUPS.sop.far && g.rep.sop.fight === 'never',
    r.why,
  );
  L.groupOrder(g, 'sop', null, { sop: { radio: 'silent' } });
  run(G, 10);
  check('told to keep silent, they cannot be raised any more', !L.groupLink(g) && L.groupReach(g) === 'silent', L.groupReach(g));
  const r2 = L.groupOrder(g, 'sop', null, { sop: { radio: 'matters' } });
  check('so the next orders need a runner', r2.ok && r2.by === 'runner' && g.sop.radio === 'silent', r2.by);
  run(G, 2000, () => g.sop.radio === 'matters');
  check('who brings them', g.sop.radio === 'matters');
  const old = JSON.parse(JSON.stringify(G));
  delete old.groups[0].v;
  old.groups[0].sop = { fight: 'odds', far: 'valley', radio: 'matters', quit: 'heavy' };
  delete old.groups[0].rep.sop;
  L.fitGame(old);
  check(
    'a group saved before standing orders opens, and still calls as it did',
    old.groups[0].sop.radio === 'sched' && old.groups[0].rep.sop.radio === 'sched' && old.groups[0].n0 > 0,
  );
}
{
  // only when it matters: camp hears when they are in place and when they report, not in between
  const { G, g } = raised(32);
  at(G, 9);
  L.groupOrder(g, 'sop', null, { sop: { radio: 'matters' } });
  L.groupOrder(g, 'watch', NEAR);
  const t0 = g.rep.t;
  let stale = 0;
  run(G, 400, () => {
    if (G.t - g.rep.t > 12 && L.dist(g, g.rep) > 100) stale++;
    return g.there && g.rep.t > t0 + 5;
  });
  check('calling only when it matters, they are not followed on the way', stale > 5 && L.groupReach(g) !== 'out', `${stale} half minutes unseen`);
  check('but say when they are in place', g.there && L.dist(g, g.rep) < 60 && /Watching/.test(g.rep.note), g.rep.note);
  run(G, 30);
  check('and are then listed as listening', L.groupReach(g) === 'listen', L.groupReach(g));
}
{
  // set check-ins: one that does not come is noticed
  const { G, g } = raised(33);
  at(G, 9);
  outAt(g, NEAR);
  g.task = { ...NEAR, kind: 'watch', t: G.t };
  g.work = -9999; // they stay
  run(G, 20);
  const live = L.groupReach(g);
  g.charge = 0;
  at(G, 13.9);
  run(G, 40);
  check(
    'a missed check-in is noticed twenty minutes after the hour',
    live === 'net' && g.rep.missed === 1 && said(G, /missed its 14:00 check-in/),
    `${live} ${g.rep.missed}`,
  );
  at(G, 19.9);
  run(G, 40);
  check(
    'and the next one too, with a hint to send someone',
    g.rep.missed === 2 && said(G, /second in a row.*find out/),
    G.log.filter(l => /check-in/.test(l.text)).pop().text,
  );
  g.charge = 100;
  run(G, 10);
  check('heard again, the count is forgotten', g.rep.missed === 0 && L.groupReach(g) === 'net');
}
{
  // someone goes to find out
  const { G, g } = raised(34);
  at(G, 9);
  g.charge = 0;
  outAt(g, PLACE.GARAGE);
  g.task = { ...PLACE.GARAGE, kind: 'watch', t: G.t };
  g.work = -9999;
  g.rep = { ...g.rep, x: PLACE.ORCHARD.x, y: PLACE.ORCHARD.y };
  const r = L.groupOrder(g, 'find');
  check('someone can be sent to find out', r.ok && r.by === 'runner', r.why);
  run(G, 2500, () => said(G, /not at home, and not where/));
  check(
    'not where they were last heard, the runner asks in their town',
    said(G, /In Rice Creek they say it left .* for /),
    G.log.filter(l => /Rice Creek group/.test(l.text)).pop().text,
  );
  run(G, 900, () => G.teams.every(t => !t.tasks.length));
  outAt(g, PLACE.RICECREEK);
  g.task = null;
  g.next = 1e9;
  L.groupOrder(g, 'find');
  run(G, 900, () => said(G, /Found the Rice Creek group: /));
  check('at home they are found, with their news', said(G, /Found the Rice Creek group: /) && G.t - g.rep.t < 900);
  run(G, 900, () => G.teams.every(t => !t.tasks.length));
  for (const i of g.people.slice()) L.loseMember(g, L.P(i), 'gone');
  L.groupStep(g, 1);
  check('a group can be gone without camp knowing', !!g.over && !g.rep.over);
  L.groupOrder(g, 'find');
  check(
    '(nobody is sent to a group known to be gone, but this one is not known)',
    G.teams.some(t => t.tasks.some(k => k.kind === 'gdeliver')),
  );
  run(G, 900, () => g.rep.over);
  check('then the runner comes back with bad news', !!g.rep.over && said(G, /is no more/));
}
{
  // quiet for a good reason, and a code changed for one
  const { G, g } = raised(35);
  at(G, 9);
  outAt(g, PLACE.ORCHARD);
  g.task = { ...PLACE.ORCHARD, kind: 'watch', t: G.t };
  g.work = -9999;
  run(G, 10);
  const p = G.patrols[0];
  Object.assign(p, { out: 0, x: g.x + 420, y: g.y, n: 5, mode: 'rest', until: 1e9, path: [] });
  g.sop.fight = 'never';
  let off = false;
  for (let i = 0; i < 6 && !off; i++) {
    L.grp(() => L.groupStep(g, 0.01));
    off = g.quiet > G.t;
  }
  check('with soldiers close by they go off the air', off && !L.groupLink(g));
  Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
  g.quiet = 0;
  g.trait = 'careful';
  let changed = 0;
  for (let i = 0; i < 40; i++) {
    const s = raised(200 + i);
    s.g.trait = 'careful';
    L.grp(() => L.loseMember(s.g, L.P(s.g.people[1]), 'taken'));
    if (s.g.key === null && s.g.code) changed++;
    if (i === 39) {
      const { G, g, t } = s;
      if (!g.code) (L.grp(() => L.loseMember(g, L.P(g.people[1]), 'taken')), (g.key = null), (g.code = g.code || 'Someone'));
      check('a careful leader changes the code when one of theirs is taken alive', changed > 22 && changed < 40, `${changed} of 40`);
      check('and then camp cannot raise them', !L.groupLink(g));
      put(t, g);
      L.groupNews(g, t);
      check(
        'whoever goes there brings the reason, and they have your code again',
        g.key === t.key && !g.code && t.obs.some(e => /had changed its code/.test(e.text)),
      );
    }
  }
}
{
  // when to fight
  const tally = (fight, trait = 'steady') => {
    const T = { down: 0, lost: 0, home: 0, alert: 0, stood: 0 };
    for (let i = 0; i < 50; i++) {
      const { G, g } = raised(300 + i);
      Object.assign(g, { trait, skill: 0.6 });
      Object.assign(g.sop, { fight, quit: 'never' });
      outAt(g, PLACE.ORCHARD);
      g.task = { ...PLACE.ORCHARD, kind: 'watch', t: G.t };
      const p = Object.assign(G.patrols[0], { n: 4 }),
        n = g.people.length,
        a = G.en.alert;
      L.grp(() => L.groupSeen(g, 'a test', p));
      T.down += 4 - p.n;
      T.lost += n - g.people.length;
      T.home += g.task && g.task.kind === 'home' ? 1 : 0;
      T.alert += G.en.alert - a;
      T.stood += G.truth.some(l => /stood and fought/.test(l.text)) ? 1 : 0;
    }
    return T;
  };
  const never = tally('never'),
    back = tally('attacked'),
    always = tally('always'),
    hot = tally('never', 'hothead');
  check('told never to fight, they run and nobody shoots', never.down === 0 && never.stood === 0 && never.home === 50, JSON.stringify(never));
  check(
    'told to fight only if attacked, they shoot back and break away',
    back.down > 5 && back.stood === 0 && back.lost < never.lost && back.home < 50,
    JSON.stringify(back),
  );
  check('told to fight whenever they can, they stand', always.stood === 50 && always.down > back.down, JSON.stringify(always));
  check('which rouses the enemy more', always.alert > never.alert * 1.3, `${always.alert.toFixed(0)} against ${never.alert.toFixed(0)}`);
  check('a hothead told never to fight sometimes does', hot.down > 2 && hot.down < back.down * 1.2, JSON.stringify(hot));
}
{
  // when to quit
  const after = (quit, trait = 'steady') => {
    const { G, g } = raised(36);
    Object.assign(g, { trait });
    Object.assign(g.sop, { fight: 'attacked', quit });
    outAt(g, PLACE.ORCHARD);
    g.task = { ...PLACE.ORCHARD, kind: 'watch', t: G.t };
    L.grp(() => L.loseMember(g, L.P(g.people[1]), 'gone'));
    const q = L.grp(() => L.groupQuit(g));
    return { q, rest: g.rest > G.t, said: g.obs.some(e => /enough for us/.test(e.text)) };
  };
  const a = after('first'),
    b = after('heavy'),
    c = after('never');
  check('told to stop at the first loss, they rest a day', a.q && a.rest && a.said);
  check('told to stop at heavy losses, one lost is not enough', !b.q && !b.rest);
  check('told never to stop, they do not', !c.q);
  const { G, g } = raised(37);
  g.sop.quit = 'heavy';
  while (g.people.length > g.n0 * GROUPS.own.heavy) L.grp(() => L.loseMember(g, L.P(g.people[1]), 'gone'));
  check('four in ten gone is heavy: they rest two days', L.grp(() => L.groupQuit(g)) && g.rest >= G.t + 2800);
  g.task = null;
  g.next = 0;
  at(G, 9);
  L.grp(() => L.groupOwn(g));
  check('and do nothing by themselves while they rest', !g.task);
  const r = L.groupOrder(g, 'watch', PLACE.ORCHARD);
  check('though a direct order still gets them out', r.ok && g.task.kind === 'watch' && g.rest === 0);
}
{
  // what they find to do by themselves
  const own = (sop, trait, seeds = 40) => {
    const T = { watch: 0, raid: 0, convoy: 0, none: 0, far: 0 };
    for (let i = 0; i < seeds; i++) {
      const { G, g } = raised(400 + i);
      Object.assign(g, { trait, next: 0 });
      Object.assign(g.sop, sop);
      at(G, 9);
      for (const q of G.posts) g.watched[q.id] = G.t;
      for (const q of G.holds) g.watched[q.id] = G.t;
      L.grp(() => L.groupOwn(g));
      T[g.task ? g.task.kind : 'none']++;
      if (g.task) T.far = Math.max(T.far, L.dist(g.task, PLACE.RICECREEK));
      if (g.task && !g.task.own) T.none = -99;
    }
    return T;
  };
  const a = own({ fight: 'never', far: 'home' }, 'steady'),
    b = own({ fight: 'always', far: 'valley' }, 'careful'),
    c = own({ fight: 'always', far: 'valley' }, 'steady'),
    d = own({ fight: 'never', far: 'home' }, 'hothead');
  check('left alone, a group goes and watches something near home', a.watch === 40 && a.far <= GROUPS.reach.home, JSON.stringify(a));
  check('allowed to fight anywhere, it also raids and waits by roads', b.raid > 5 && b.convoy > 2 && b.watch > 2, JSON.stringify(b));
  check('a steady leader does nothing beyond watching', c.raid === 0 && c.convoy === 0 && c.watch === 40, JSON.stringify(c));
  check('a hothead told to stay near home and never fight does not always', d.far > GROUPS.reach.home || d.raid + d.convoy > 0, JSON.stringify(d));
}
{
  // a proud leader's reports
  const { G, t, g } = raised(38);
  at(G, 9);
  g.trait = 'proud';
  const n = g.people.length;
  L.grp(() => L.loseMember(g, L.P(g.people[1]), 'gone'));
  L.groupNow(g);
  check('a proud leader goes on giving the old number', g.rep.n === n && g.people.length === n - 1);
  put(t, g);
  L.groupNews(g, t);
  check('until one of yours stands in front of them', t.obs.some(e => new RegExp(`is ${n - 1} people now, not ${n}`).test(e.text)) && !g.shown);
}
{
  // going in early, and calling it off
  let early = 0,
    off = 0;
  for (let i = 0; i < 40; i++) {
    for (const trait of ['hothead', 'careful']) {
      const { G, g } = raised(500 + i);
      const lp = G.posts[0];
      lp.guards = 7;
      at(G, 10);
      Object.assign(g, { trait, x: lp.x + 150, y: lp.y, there: true, task: { kind: 'raid', x: lp.x, y: lp.y, t: G.t } });
      L.grp(() => L.GROUP_DO.raid(g, g.task, 1));
      if (trait === 'hothead' && g.task.early) early++;
      if (trait === 'careful') {
        at(G, 23);
        if (L.grp(() => L.GROUP_DO.raid(g, g.task, 1)) && g.obs.some(e => /called off/.test(e.text))) off++;
      }
    }
  }
  check('a hothead does not always wait for dark', early > 8 && early < 26, `${early} of 40`);
  check('a careful leader calls off a raid on too many guards, about half the time', off > 10 && off < 30, `${off} of 40`);
}
{
  // a radio for a group raised without one
  const { G, g, t } = raised(41, { spare: 0 });
  check('raised without a spare, a group has no radio', !g.radio && L.radioFor(g, t) === null);
  t.bag.frs = 1;
  check('a team with a spare can give one', L.radioFor(g, t) === 'frs');
  t.tasks = [{ ...L.folkOrder('gradio:' + g.id), x: g.x, y: g.y, how: 'hidden' }];
  run(G, 300, () => said(G, /left them a walkie-talkie/));
  check('the spare goes to the group, with the code', g.radio === 'frs' && !t.bag.frs && g.key === t.key && said(G, /left them a walkie-talkie/));
  t.bag.ham = 1;
  t.tasks = [{ ...L.folkOrder('gradio:' + g.id), x: g.x, y: g.y, how: 'hidden' }];
  run(G, 300, () => g.radio === 'ham');
  check('a ham handheld takes the place of a walkie-talkie, which comes back', g.radio === 'ham' && !t.bag.ham && t.bag.frs === 1);
  check('and then there is nothing better to give', L.radioFor(g, t) === null);
}
console.log(bad ? bad + ' failed' : 'all passed');
process.exit(bad ? 1 : 0);
