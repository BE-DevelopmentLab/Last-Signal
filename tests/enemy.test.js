// How patrols think, one situation at a time and without a screen: node enemy.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,step,order,teamOf,group,moveCamp,startHunt,endHunt,patrolLost,reportCamp,burnPost,nextStop,roundOf,roundAt,dispatch,fitGame,wetAt,woodAt,dist,PLACE,ENEMY,TUNE,W}})()`,
);
const { dist, PLACE, ENEMY } = L;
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
// Only the patrols named stay in the game
const only = (G, ...ids) => {
  for (const p of G.patrols) if (!ids.includes(p.id)) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
  return G.patrols.filter(p => ids.includes(p.id));
};
// The first map has one patrol that walks. What several do together is tried with a second one
const second = (G, id = 'IRON') => {
  const p = G.patrols[0],
    q = { ...p, id, x: PLACE.TRUCKSTOP.x, y: PLACE.TRUCKSTOP.y, path: [] };
  delete q.beat;
  G.patrols.splice(1, 0, q);
  return q;
};
const many = (n, f) => {
  let k = 0;
  for (let i = 1; i <= n; i++) k += !!f(L.newGame(i * 101), i);
  return k;
};
const said = (G, re) => G.log.some(l => re.test(l.text)),
  knew = (G, re) => G.truth.some(l => re.test(l.text));

{
  const G = L.newGame(5),
    all = L.roundOf(G.patrols[0]),
    p = G.patrols[0],
    b = L.roundOf(p),
    n = Object.values(PLACE).filter(q => !['peak', 'hide', 'home'].includes(q.kind)).length;
  check('the round takes in every place and both listening posts', all.length === n + 2, `${all.length} stops`);
  check('people can learn how often a patrol comes', L.roundAt(b[0]) >= 2 && L.roundAt({ x: 50, y: 50 }) === 0, `every ${L.roundAt(b[0])} h`);
}
{
  // someone walks past the patrol's route an hour earlier; does it notice?
  const go = hidden => (G, i) => {
    const [p] = only(G, 'JADE'),
      t = L.teamOf('RACHEL');
    Object.assign(t, { x: PLACE.GARAGE.x + 300, y: PLACE.GARAGE.y - 700, policy: 'silent' });
    L.order(t, { kind: 'move', x: PLACE.CONVOY.x + 600, y: PLACE.CONVOY.y - 500, how: hidden ? 'hidden' : 'careful' }, { byRunner: true });
    Object.assign(p, { x: -9000, y: -9000, out: 1e9 });
    run(G, 60);
    const k = G.tracks[2];
    if (!k) return false;
    Object.assign(p, { out: 0, x: k.x, y: k.y, mode: 'search', until: G.t + 90, goal: { x: k.x, y: k.y, r: 80 }, path: [] });
    return run(G, 4, () => p.mode === 'track' || p.mode === 'hunt'); // as long as it takes to cross them
  };
  const a = many(200, go(false)),
    b = many(200, go(true));
  check('patrols find and follow tracks', a > 60, `${a} of 200`);
  check('moving hidden leaves fewer', b < a, `${b} of 200`);
}
{
  const G = L.newGame(9),
    [p] = only(G, 'JADE');
  p.mode = 'rest';
  p.until = 1e9;
  const t = L.teamOf('DEREK');
  Object.assign(t, { x: 4000, y: 3000 });
  L.startHunt(p, t);
  p.from = { x: 4000, y: 3000 };
  p.lastK = { x: 4500, y: 3000, t: G.t };
  L.endHunt(p, t, true);
  check('a search starts the way you were running', Math.abs(p.goal.a) < 0.1 && p.goal.run);
}
{
  const n = many(20, G => {
    G.en.alert = 40;
    second(G);
    const [p] = [G.patrols[0]],
      t = L.teamOf('BRAD');
    Object.assign(t, { x: 4200, y: 3600 });
    Object.assign(p, { x: 4200, y: 3300, path: [] });
    for (const q of G.patrols.slice(1)) Object.assign(q, { x: 4600, y: 4600, path: [], mode: 'rest', until: 1e9 });
    L.startHunt(p, t);
    return run(G, 150, () => G.patrols.some(q => q.mode === 'block'));
  });
  check('a worried enemy closes the road ahead', n > 14, `${n} of 20`);
}
{
  let kept = 0;
  const n = many(12, G => {
    second(G);
    const p = G.patrols[0];
    p.spot = { x: G.camp.x, y: G.camp.y };
    L.reportCamp(p);
    const g = run(G, 900, () => G.patrols.filter(q => q.mode === 'raid').length > 1);
    const near = G.patrols.filter(q => q.mode === 'raid');
    if (g && dist(near[0], near[1]) < 150) kept++;
    return g;
  });
  check('raiders gather and come together', n >= 10 && kept >= 9, `${n} raids, ${kept} side by side, of 12`);
}
{
  const G = L.newGame(3),
    p = G.patrols[0];
  second(G);
  Object.assign(p, { mode: 'report', spot: { x: G.camp.x, y: G.camp.y }, path: [{ x: 4000, y: 4000 }] });
  L.patrolLost(p, { x: 4000, y: 3500 });
  run(G, 600);
  check('stop the one that saw the camp and it stays secret', !G.en.camp);
  check('the others go looking for the lost patrol', G.en.alert > 0 && p.out > 0);
  p.out = G.t + 5; // a week later: convoy.test.js
  run(G, 10);
  check('a lost patrol comes back', !p.out && p.x > 0);
}
{
  // leave well before the raid, or only just before it
  const go = wait => G => {
    const p = G.patrols[0];
    for (const t of G.teams) t.policy = 'silent';
    p.spot = { x: G.camp.x, y: G.camp.y };
    L.reportCamp(p);
    G.en.raid = G.t + wait;
    let q;
    do q = { x: G.camp.x + (Math.random() - 0.5) * 2600, y: G.camp.y + (Math.random() - 0.5) * 2600 };
    while (L.woodAt(q.x, q.y) < 0.5 || dist(q, G.camp) < 1000 || q.x < 200 || q.y < 200 || L.moveCamp(q));
    run(G, 1500, () => said(G, /raided it and found nobody/));
    return knew(G, /raided the empty camp and followed/);
  };
  const a = many(16, go(700)),
    b = many(16, go(60));
  check('raiders follow a camp that left late, not one that left early', b > 8 && a < 5, `late ${b}, early ${a} of 16`);
}
{
  const G = L.newGame(4),
    o = G.towns[0],
    lp = G.posts[0];
  o.ally = true;
  o.trust = 50;
  o.pool = 5;
  const t = L.teamOf('AMANDA');
  Object.assign(t, { station: 'FLAGPOND', x: PLACE.FLAGPOND.x, y: PLACE.FLAGPOND.y });
  second(G);
  second(G, 'PINE');
  L.patrolLost(G.patrols[0], { x: PLACE.FLAGPOND.x + 300, y: PLACE.FLAGPOND.y });
  G.posts.forEach(p => (p.down = 0));
  // both others may be busy with the search, so free one
  for (const p of G.patrols) if (!p.out && !p.order) Object.assign(p, { mode: 'rest', until: 1e9 });
  run(G, 900, () => o.trust < 50);
  check('a town pays for an attack beside it', o.trust === 50 - ENEMY.sweepTrust && o.pool === 4, `trust ${o.trust}`);
}
{
  const G = L.newGame(6);
  G.en.alert = 60;
  run(G, 5);
  check(
    'dogs come when they are worried',
    G.patrols.some(p => p.dog),
  );
  const a = G.en.alert;
  run(G, 1440);
  check('quiet days calm them', G.en.alert < a - 8, `${a.toFixed(0)} to ${G.en.alert.toFixed(0)}`);
  const s = JSON.parse(JSON.stringify(G));
  check('a game saves', JSON.stringify(s) === JSON.stringify(G));
}
process.exit(bad ? 1 : 0);
