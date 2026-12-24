// Written reports when a team comes home, without a screen: node reports.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m.map(q=>q.map(()=>-1))});return {newGame,step,order,observe,drop,group,split,teamOf,tryReport,chaseOrder,fitGame,P,dist,PLACE}})()`,
);
const { PLACE } = L;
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
const fresh = () => {
  const G = L.newGame(4);
  for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
  G.camp.food = 60;
  return G;
};
const out = (G, id, dx, x = {}) => Object.assign(L.teamOf(id), { x: G.camp.x + dx, y: G.camp.y + 100, tasks: [], path: [], ...x });
const text = r => r.notes.map(n => n.text).join(' | ');
{
  const G = fresh(),
    t = L.teamOf('RACHEL');
  t.policy = 'silent';
  G.stock.STORE = { food: 3 };
  L.order(t, [{ kind: 'scavenge', x: PLACE.STORE.x, y: PLACE.STORE.y, how: 'careful' }, { kind: 'return' }]);
  run(G, 100, () => t.away);
  const sent = G.sent;
  check(
    'they come home',
    run(G, 1000, () => !t.away),
  );
  const r = G.trips[0];
  check(
    'and hand in a report',
    G.trips.length === 1 && r.who.join() === 'Rachel' && /Country Store/.test(r.orders) && /Searched Country Store/.test(text(r)),
    r && r.orders,
  );
  check('it says what they brought', /3 food/.test(r.got), r.got);
  check('nothing went on the air', G.sent === sent);
  const lines = G.log.filter(l => /^RACHEL/.test(l.text));
  check('camp gets one line that leads to it', lines.length === 1 && lines[0].trip === r.id, lines.map(l => l.text) + '');
  check('and still learns what they know', !!G.known.places.STORE);
  run(G, 60);
  check('no second report for staying home', G.trips.length === 1);
}
{
  const G = fresh(),
    t = out(G, 'BRAD', 300, { radio: 'ham' });
  L.step(0.5);
  L.observe(t, { kind: 'fact', text: 'Sent by radio.' });
  L.tryReport(t);
  check('what went by radio', !t.obs.length && G.log.some(l => /Sent by radio/.test(l.text)));
  t.policy = 'silent';
  L.observe(t, { kind: 'fact', tone: 'bad', text: 'Saw something bad.' });
  const sent = G.sent;
  Object.assign(t, { x: G.camp.x, y: G.camp.y });
  L.tryReport(t);
  check('someone just walking in says nothing on the air', G.sent === sent && t.obs.length === 1);
  L.step(0.5);
  check('is in the written report too, in order', text(G.trips[0]) === 'Sent by radio. | Saw something bad.');
  check('the line at camp says the worst news', /Saw something bad/.test(G.log[G.log.length - 1].text));
}
{
  const G = fresh(),
    a = out(G, 'EMILY', 1500),
    b = out(G, 'DEREK', 1500);
  L.step(0.5);
  L.observe(a, { kind: 'fact', text: 'Emily saw this.' });
  L.observe(b, { kind: 'fact', text: 'Derek saw this.' });
  a.radio = 'ham';
  a.charge = 100;
  Object.assign(a, { x: G.camp.x + 250 });
  Object.assign(b, { x: G.camp.x + 250 });
  const w = L.group([a, b]);
  check('two groups join their notes', !w && /Emily saw/.test(a.trip.notes.map(n => n.text)) && /Derek saw/.test(a.trip.notes.map(n => n.text)), w || '');
  L.drop(a, L.P('derek'), 'captured');
  Object.assign(a, { x: G.camp.x, y: G.camp.y });
  L.step(0.5);
  check('the report says who did not come back', G.trips[0].lost.join() === 'Derek' && /captured/.test(text(G.trips[0])));
  const g = JSON.parse(JSON.stringify(G));
  delete g.trips;
  L.fitGame(g);
  check('an older saved game gets the list', Array.isArray(g.trips) && !!JSON.stringify(G));
}
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
