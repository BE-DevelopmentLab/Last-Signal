// Being heard near the cabin, walkie-talkies passed on by a ham handheld, the operator's seat, and what a repeater adds. node reach.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m.map(q=>q.map(()=>-1))});return {newGame,step,order,paceOrder,teamOf,teamPath,wayBack,atRadio,manRadio,manned,group,tryReport,observe,reachAt,planOf,reachMap,commPath,node,dist,hAt,P,PLACE,PLACES,RADIO,get G(){return G}}})()`,
);
const { PLACE, RADIO } = L;
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const fresh = (n = 5) => {
  const G = L.newGame(n);
  for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
  return G;
};
const put = (id, p, radio = null) =>
  Object.assign(L.teamOf(id), { x: p.x, y: p.y, radio, charge: 100, tasks: [{ kind: 'overwatch', x: p.x, y: p.y, there: true }], path: [] });
{
  const G = fresh(),
    t = put('DEREK', { x: G.camp.x + 110, y: G.camp.y });
  G.camp.operator = null;
  const n = G.sent,
    r = L.order(t, { kind: 'move', x: 3000, y: 5000 });
  check('110 m from the cabin an order needs no radio', r.ok && t.tasks[0].kind === 'move');
  check('and nothing goes on the air', G.sent === n && t.charge === 100);
  Object.assign(t, { x: G.camp.x + 130, tasks: [{ kind: 'halt' }] });
  check('at 130 m it does', !L.order(t, { kind: 'move', x: 3000, y: 5000 }).ok);
  Object.assign(t, { x: G.camp.x + 110 });
  L.observe(t, { kind: 'fact', text: 'A test.' });
  L.tryReport(t);
  check('reports are called across too', t.obs.length === 0 && G.sent === n);
}
{
  const G = fresh();
  check('the operator starts at the radio', L.atRadio(L.teamOf('RACHEL')) && !L.atRadio(L.teamOf('BRAD')));
  L.group([L.teamOf('BRAD'), L.teamOf('EMILY')]);
  L.manRadio('emily');
  check('sitting down takes someone out of their group', L.atRadio(L.teamOf('EMILY')) && L.teamOf('BRAD').people.length === 1);
  L.manRadio('');
  check('and nobody means nobody', !L.manned() && !L.atRadio(L.teamOf('EMILY')));
}
{
  // a walkie-talkie behind the hill, and a ham handheld that hears both
  const G = fresh();
  G.camp.power = 'hi';
  const near = { x: PLACE.OVERLOOK.x + 300, y: PLACE.OVERLOOK.y },
    a = put('DEREK', near, 'frs');
  check('a walkie-talkie does not reach the gap from home', !L.teamPath(a));
  put('BRAD', PLACE.OVERLOOK, 'ham');
  const way = L.teamPath(a);
  check('someone there with a ham handheld passes it on', way && way.length === 3 && way[1].id === 'BRAD', JSON.stringify(way && way.map(n => n.id)));
  const r = L.order(a, { kind: 'hide' });
  check('the order arrives', r.ok && a.tasks[0].kind === 'hide');
  const back = L.wayBack(way);
  check('and the answer goes home by ham handheld', back[0].kinds.join() === 'frs' && back[1].kinds.join() === 'ham' && back[2].camp);
  L.teamOf('BRAD').radio = 'frs';
  check('two walkie-talkies cannot do that', !L.teamPath(a));
}
{
  const G = fresh();
  G.camp.power = 'hi';
  check('5 W does not reach Flag Pond', !L.reachAt(PLACE.FLAGPOND, 'ham'));
  const q = L.planOf(PLACE.TOWER, 'ham');
  check(
    'a repeater on the fire tower does',
    q.link === 'good' && q.places.some(p => p.id === 'FLAGPOND') && q.adds > 0.25,
    `${(q.now * 100) | 0}% and ${(q.adds * 100) | 0}% more`,
  );
  check('one behind the hill does not reach home', !L.planOf(PLACE.SAWMILL, 'ham').link && L.planOf(PLACE.SAWMILL, 'ham').adds === 0);
  check('and none helps a walkie-talkie', L.planOf(PLACE.TOWER, 'frs').adds === 0);
  // what the map says is what the rules do
  const was = { ...L.G.camp };
  let same = 0,
    all = 0;
  const said = {};
  for (const p of L.PLACES) said[p.id] = !!L.reachAt(p, 'ham');
  for (const p of L.PLACES) {
    const t = put('DEREK', p, 'ham');
    all++;
    same += !!L.teamPath(t) === said[p.id];
  }
  check('the map agrees with the radio at every place', same === all, `${same} of ${all}`);
  G.repeaters.push({ id: 900, x: PLACE.TOWER.x, y: PLACE.TOWER.y, life: 9999, t: G.t });
  check('once it stands, Flag Pond can talk', !!L.teamPath(put('DEREK', PLACE.FLAGPOND, 'ham')));
  check('the map waits until camp has heard of it', !L.reachAt(PLACE.FLAGPOND, 'ham'));
  G.known.reps.push({ id: 900, x: PLACE.TOWER.x, y: PLACE.TOWER.y, t: G.t });
  check('and then shows it', !!L.reachAt(PLACE.FLAGPOND, 'ham'));
}
{
  const G = fresh();
  Object.assign(G.camp, { set: true, mast: true, power: 'hi' });
  const at5 = L.reachAt(PLACE.FLAGPOND, 'ham');
  G.camp.power = 'top';
  check('20 W and a raised antenna reach Flag Pond, 5 W does not', !at5 && !!L.reachAt(PLACE.FLAGPOND, 'ham'));
}
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
