// Resistance groups, one situation at a time: node groups.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,step,order,teamOf,fitGame,townOf,grpOf,groupIn,liveGroups,ledBy,ledGroups,members,raiseBar,makeOffer,grp,chooseLeader,groupOrder,groupLink,groupReach,groupStep,groupsTick,groupSeen,newKey,room,endGroup,drop,deliver,tryReport,isNight,roadKind,GROUP_DO,S,PLACE,GROUPS,P,dbg:()=>G}})()`,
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
console.log(bad ? bad + ' failed' : 'all passed');
process.exit(bad ? 1 : 0);
