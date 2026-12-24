// The PACE plan, one situation at a time and without a screen: node pace.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m.map(q=>q.map(()=>-1))});return {newGame,step,order,teamOf,fitGame,paceOrder,paceBar,paceAct,paceNow,phoneCall,canPhone,heldFor,startHunt,atCamp,teamPath,inMap,wetAt,dist,PLACE,PACE,hc}})()`,
);
const { dist, PLACE, PACE } = L;
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const run = (G, min, until = () => false) => {
  for (let i = 0; i < min * 2 && !G.over; i++) {
    L.step(0.5);
    if (until()) return true;
  }
  return false;
};
const quiet = G => {
  for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
};
const said = (G, re) => G.log.some(l => re.test(l.text));
// Amanda is away at a place, as if sent there, with or without a radio
const away = (G, at, radio = null) => {
  const t = L.teamOf('AMANDA');
  L.order(t, { kind: 'move', x: at.x, y: at.y, how: 'careful' });
  Object.assign(t, { x: at.x, y: at.y, radio, tasks: [], path: [], away: true });
  return t;
};
const near = G => ({ x: G.camp.x + 700, y: G.camp.y + 200 });
const go = { kind: 'move', x: PLACE.STORE.x, y: PLACE.STORE.y, how: 'careful' };

{
  const G = L.newGame(3);
  quiet(G);
  const t = away(G, { x: G.camp.x + 250, y: G.camp.y }, 'ham'),
    r = L.paceOrder(t, go);
  check('primary: the radio carries the order', r.ok && r.by === 'radio' && t.tasks.length === 1, r.by);
}
{
  const G = L.newGame(3);
  quiet(G);
  const t = away(G, near(G)),
    r = L.paceOrder(t, go);
  check('alternate: without a radio a runner goes', r.by === 'runner' && !t.tasks.length, r.who);
  check('a second order does not send a second runner', L.paceOrder(t, go).by === 'wait');
  check(
    'the runner finds them where the plan has them wait',
    run(G, 300, () => t.tasks.length > 0),
  );
}
{
  const G = L.newGame(3);
  quiet(G);
  const t = away(G, near(G));
  G.camp.operator = null;
  const r = L.paceOrder(t, go);
  check('an empty tent sends nobody out', !r.ok && /tent/.test(r.why));
}
{
  const G = L.newGame(3);
  quiet(G);
  const t = away(G, near(G));
  for (const q of G.teams) if (q !== t && !q.people.includes('rachel')) q.people.forEach(i => (G.people.find(p => p.id === i).wound = 9e9));
  const r = L.paceOrder(t, go);
  check('contingency: with nobody to send, the order waits', r.by === 'wait' && !!L.heldFor(t));
  run(G, 60);
  check('and they lie up where they are', t.hide > G.t && dist(t, near(G)) < 60 && !t.tasks.length);
  L.fitGame(JSON.parse(JSON.stringify(G)));
  t.radio = 'ham';
  t.charge = 100;
  const ok = run(G, 30, () => t.tasks.length > 0);
  check('it goes out as soon as the radio reaches them', ok && !L.heldFor(t) && said(G, /order that was waiting has gone out/));
}
{
  const G = L.newGame(3);
  quiet(G);
  const t = away(G, near(G));
  L.paceOrder(t, go);
  const bar = L.paceBar(t, false);
  check('the bar offers the phone only without the radio', /data-pace="phone"/.test(bar) && !/data-pace/.test(L.paceBar(t, true)), bar);
  G.teams.find(r => r.tasks.some(k => k.kind === 'deliver')).tasks[0].to = 'NOBODY';
  t.tasks = [];
  L.heldFor(t) || G.held.push({ who: 'amanda', tasks: [go], queue: false, t: G.t });
  check('a call hands over the order that was waiting', /order/.test(L.paceAct(t, 'phone')) && t.tasks.length === 1 && !L.heldFor(t));
  const r = L.paceOrder(t, { kind: 'return' }, { how: 'phone' });
  check('an order can be sent by phone on purpose', r.by === 'phone' && t.tasks[0].kind === 'return');
}
{
  const G = L.newGame(3);
  quiet(G);
  const t = away(G, { x: G.camp.x + 1500, y: G.camp.y + 300 }),
    at = { x: t.x, y: t.y };
  run(G, PACE.wait - 5);
  check('cut off with nothing to do, they wait two hours', dist(t, at) < 5 && !t.tasks.length && t.hide > G.t);
  run(G, 12);
  check('then they cover their tracks and head home hidden', t.tasks.map(k => k.kind).join() === 'cover,return' && t.tasks[1].how === 'hidden');
  run(G, 60);
  const mine = G.tracks.filter(k => k.id === 'AMANDA');
  check('and leave hardly a trail', dist(t, at) > 100 && mine.length > 0 && mine.every(k => k.s <= 0.22), mine.map(k => k.s) + '');
  const g = JSON.stringify(G);
  check('they get home', run(G, 400, () => L.atCamp(t)) && JSON.parse(g).teams.length === G.teams.length);
}
{
  const G = L.newGame(3);
  quiet(G);
  const t = away(G, { x: G.camp.x + 1500, y: G.camp.y + 300 });
  run(G, PACE.wait + 60);
  L.phoneCall(t);
  L.paceOrder(t, go, { queue: true });
  check('an order that reaches them replaces the walk home', t.tasks.length === 1 && t.tasks[0].kind === 'move');
  const u = L.teamOf('JAKE');
  Object.assign(u, { x: G.camp.x + 1500, y: G.camp.y, radio: null, away: true, tasks: [{ kind: 'overwatch', x: G.camp.x + 1500, y: G.camp.y, there: true }] });
  run(G, 300);
  check('someone with a task stays at it', u.tasks[0] && u.tasks[0].kind === 'overwatch');
}
{
  const G = L.newGame(3),
    t = away(G, PLACE.STORE),
    h = G.en.heat[L.hc(t)],
    a = G.en.alert;
  check('no phone call from camp to camp', !L.phoneCall(L.teamOf('DEREK')).ok);
  const r = L.phoneCall(t);
  check('emergency: the phone reaches them without a radio', r.ok && L.paceNow(t, false) === 'phone');
  check('it raises heat there, and alert', G.en.heat[L.hc(t)] >= h + PACE.phone.heat && G.en.alert > a);
  check('they take an order while on the line', L.paceOrder(t, go).by === 'phone' && t.tasks.length === 1);
  run(G, 20);
  check('and not after it closes', L.paceOrder(t, go).by !== 'phone');
}
{
  // soldiers come within two hours and search the area, wherever and whenever the call is made
  let on = 0,
    busy = 0,
    stay = 0,
    n = 0;
  const late = [];
  const spots = Object.values(PLACE).filter(p => L.inMap(p) && !L.wetAt(p.x, p.y));
  for (let i = 1; i <= 60; i++) {
    const G = L.newGame(i * 131);
    G.camp.food = 99;
    run(G, 60 + ((i * 97) % 1300));
    const at = spots[i % spots.length],
      t = away(G, at);
    if (dist(at, G.camp) < 400) continue;
    n++;
    L.phoneCall(t);
    Object.assign(t, { x: G.camp.x, y: G.camp.y, tasks: [], path: [] }); // long gone by the time they come
    const t0 = G.t;
    let who = null;
    const here = () => (who = G.patrols.find(p => p.mode === 'search' && dist(p, at) < 80));
    if (run(G, 122, here)) {
      on++;
      const x = G.t;
      run(G, 60);
      stay += who.mode !== 'search' || dist(who, at) < 700;
    } else late.push(Object.keys(PLACE).find(k => PLACE[k] === at) + ' ' + (run(G, 200, here) ? Math.round(G.t - t0) : 'never'));
  }
  check('a patrol is there within two hours', on >= n * 0.9, `${on} of ${n}. ${late}`);
  check('and it stays to search the area', stay >= on * 0.9, `${stay} of ${on}`);
}
{
  const G = L.newGame(9),
    t = away(G, PLACE.STORE);
  L.phoneCall(t);
  Object.assign(t, { x: PLACE.FARM.x, y: PLACE.FARM.y });
  L.phoneCall(t);
  check('only the last place a phone was used matters', G.en.phones.length === 1 && G.en.phones[0].x === PLACE.FARM.x);
  const g = JSON.parse(JSON.stringify(G));
  delete g.held;
  delete g.en.phones;
  L.fitGame(g);
  check('an older saved game gets the plan', Array.isArray(g.held) && Array.isArray(g.en.phones));
}
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
