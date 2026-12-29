// The convoy, how many soldiers there are, and where new ones come from: node convoy.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'ballistics.js', 'world.js', 'sim.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {fEnter,newGame,step,order,teamOf,group,patrolLost,walkOn,fitGame,theConvoy,runsOn,dispatch,isFree,passed,convoyAt,clash,freshGuards,sendHelp,roundOf,findPath,fStep,alarm,comeBack,patrolGone,standing,lead,explode,goOff,convoyTrucks,dist,day,hour,locName,raiseGroup:typeof groupTake==='function'&&groupTake,PLACE,ENEMY,CONVOY,FACTION,GROUPS,F,use(g){G=g},roadNear,squads,F_:()=>F}})()`,
);
const { dist, PLACE, ENEMY, CONVOY } = L;
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const games = n => Array.from({ length: n }, (_, i) => L.newGame((i + 1) * 101));
const run = (G, min, until = () => false) => {
  for (let i = 0; i < min * 2 && !G.over; i++) {
    L.step(0.5);
    if (until()) return true;
  }
  return false;
};
// Nobody but the convoy is about
const alone = G => {
  for (const p of G.patrols) if (!p.convoy) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
  return L.theConvoy();
};
{
  const A = games(200),
    n = A.flatMap(G => G.patrols.map(p => p.n)),
    g = A.flatMap(G => G.posts.map(p => p.guards)),
    span = q => `${Math.min(...q)} to ${Math.max(...q)}`;
  check('two patrols of 5 to 7', A.every(G => G.patrols.length === 2) && span(n) === '5 to 7', span(n));
  check(
    'one of them is the convoy',
    A.every(G => G.patrols.filter(p => p.convoy).length === 1),
  );
  check('two listening posts with 5 to 7 guards', A.every(G => G.posts.length === 2) && span(g) === '5 to 7', span(g));
  const stop = A.map(G => G.holds.find(h => h.at === 'TRUCKSTOP').guards);
  check('the truck stop keeps its 8 to 12', span(stop) === '8 to 12', span(stop));
  const all = A.map(G => [...G.patrols.map(p => p.n), ...G.posts.map(p => p.guards), ...G.holds.map(h => h.guards)].reduce((a, b) => a + b));
  console.log('     soldiers in all:', span(all));
}
{
  const G = L.newGame(7),
    p = alone(G);
  for (const t of G.teams) t.policy = 'silent';
  const runs = {},
    towns = {};
  let there = false,
    off = 0,
    rode = 0;
  for (let i = 0; i < 6 * 2880; i++) {
    const r0 = p.runs || 0;
    G.en.camp = null;
    G.en.alert = 0;
    G.camp.food = 99;
    L.step(0.5);
    if ((p.runs || 0) > r0) runs[L.day()] = (runs[L.day()] || 0) + 1;
    const now = p.mode === 'rest' && dist(p, PLACE.FLAGPOND) < 300;
    if (now && !there) towns[L.day()] = (towns[L.day()] || 0) + 1;
    there = now;
    if (p.ride) {
      rode++;
      if (!L.roadNear(p, 90)) off++;
    }
  }
  const d = Object.entries(runs).filter(([k]) => +k < L.day());
  check('the convoy goes out two or three times every day', d.length >= 6 && d.every(q => q[1] >= 2 && q[1] <= 3), JSON.stringify(runs));
  check('and reaches Flag Pond each time', JSON.stringify(towns) === JSON.stringify(runs), JSON.stringify(towns));
  check(
    'it keeps to the road',
    off < rode * 0.08,
    `${off} of ${rode} steps off it, ${(rode / 2 / Object.values(runs).reduce((a, b) => a + b)).toFixed(0)} min of driving a run`,
  );
  check('and nobody sends it anywhere else', !L.isFree(p));
}
{
  // killed soldiers
  const G = L.newGame(11),
    [w] = G.patrols.filter(p => !p.convoy),
    t = G.t;
  L.teamOf('BRAD');
  L.patrolLost(w, PLACE.GARAGE);
  check('a patrol that is wiped out is gone for a week', w.out - t === 7 * 1440, `${(w.out - t) / 1440} days`);
  const H = L.newGame(12),
    lp = H.posts[0],
    full = lp.guards;
  L.step(0.5);
  lp.guards -= 3;
  const quiet = () => {
    H.en.camp = null;
    H.en.alert = 0;
    H.camp.food = 99;
  };
  L.step(0.5);
  for (let i = 0; i < 6.9 * 2880 && !H.over; i++) (quiet(), L.step(0.5));
  const six = lp.guards;
  for (let i = 0; i < 0.3 * 2880 && !H.over; i++) (quiet(), L.step(0.5));
  check('guards who were killed are missing for a week, then replaced', six === full - 3 && lp.guards === full, `${full}, ${six}, ${lp.guards}`);
}
{
  const G = L.newGame(13),
    [w] = G.patrols.filter(p => !p.convoy);
  L.step(0.5);
  w.n = 2;
  run(G, 1440);
  check('a patrol too small to go on waits at the truck stop', w.n === 2 && w.mode === 'refit' && dist(w, PLACE.TRUCKSTOP) < 300, w.mode);
}
{
  // help in a fight
  const G = L.newGame(14),
    h = G.holds.find(q => q.at === 'TRUCKSTOP'),
    n = h.guards,
    k = L.sendHelp(5) + L.sendHelp(5) + L.sendHelp(5);
  check('help comes out of the truck stop, until it can spare nobody', h.guards === n - k && h.guards === ENEMY.keep, `${n}, then ${h.guards}`);
}
{
  // ambushes by order
  let sprung = 0,
    left = 0,
    seen = 0;
  for (const G of games(40)) {
    L.use(G);
    const p = alone(G),
      way = L.findPath(PLACE.TRUCKSTOP, PLACE.FLAGPOND, 'drive'),
      at = way[Math.floor(way.length / 2)];
    L.group(['BRAD', 'DEREK', 'JAKE', 'EMILY', 'AMANDA', 'RACHEL'].map(L.teamOf));
    const T = G.teams[0];
    Object.assign(T, { x: at.x + 90, y: at.y + 20, stance: 'fight', still: true, policy: 'silent', tasks: [] });
    const n = p.n;
    if (run(G, 700, () => (T.hunt || dist(T, at) < 200 || Object.assign(T, { x: at.x + 90, y: at.y + 20 }), p.out || p.n < n))) {
      sprung++;
      if (G.trucks.some(q => !q.owner)) left++;
    }
    if (T.obs.some(o => /Convoy of/.test(o.text))) seen++;
  }
  check('people told to ambush spring it on the convoy', sprung >= 25, `${sprung} of 40`);
  check('and are left with its trucks when it is broken', left > 5, `${left} of ${sprung}`);
  check('what they see is called a convoy', seen >= 25, `${seen} of 40`);
}
{
  // the order to stop a convoy finds the real one
  let met = 0;
  for (const G of games(20)) {
    L.use(G);
    const p = alone(G),
      way = L.findPath(PLACE.TRUCKSTOP, PLACE.FLAGPOND, 'drive'),
      at = way[Math.floor(way.length / 2)];
    met += run(G, 700, () => L.convoyAt(at, L.GROUPS.convoy.road));
  }
  check('whoever waits by the road has it come past', met === 20, `${met} of 20`);
}
{
  // on foot
  const G = L.newGame(21),
    p = alone(G),
    F = L.F_();
  run(G, 300, () => p.ride && p.leg === 'out' && dist(p, PLACE.TRUCKSTOP) > 2500);
  const q = p.path.find(o => dist(o, p) > 260) || p.path[0],
    t = L.group(['BRAD', 'DEREK', 'JAKE'].map(L.teamOf)) || L.teamOf('BRAD');
  const T = G.teams.find(o => o.people.length === 3) || t;
  Object.assign(T, { x: q.x + 130, y: q.y + 40, tasks: [], path: [] });
  L.fEnter(T);
  T.drive.gait = 'hidden';
  for (let i = 0; i < 20; i++) L.fStep(1 / 20);
  const T_ = L.convoyTrucks(p);
  check(
    'on foot it is two trucks on the road, and nobody to be seen',
    T_.length === 2 && !F.foes.length && T_.every(o => L.roadNear(o, 30)),
    `${T_.length} trucks, ${F.foes.length} soldiers`,
  );
  check('one behind the other', Math.abs(dist(...T_) - CONVOY.gap) < 40, dist(...T_).toFixed(0));
  const x = p.x;
  for (let i = 0; i < 20; i++) (L.step(0.01), L.fStep(1 / 20));
  check('and they move', dist({ x, y: p.y }, p) > 5 || p.fight);
  const n = p.n;
  L.alarm(p, 'noise');
  check(
    'shot at, they stop, get out and fight',
    !p.ride && p.fight && F.foes.filter(f => f.p === p.id).length === n,
    `${F.foes.length} of ${n}, ${p.ride ? 'riding' : 'on foot'}`,
  );
  const G2 = L.newGame(22),
    p2 = alone(G2);
  run(G2, 300, () => p2.ride && p2.leg === 'out' && dist(p2, PLACE.TRUCKSTOP) > 2500);
  const q2 = p2.path.find(o => dist(o, p2) > 260) || p2.path[0],
    t2 = L.teamOf('BRAD');
  Object.assign(t2, { x: q2.x + 200, y: q2.y + 40, tasks: [], path: [] });
  L.fEnter(t2);
  for (let i = 0; i < 4; i++) L.fStep(1 / 20);
  const n2 = p2.n,
    tr = L.convoyTrucks(p2)[0];
  L.explode({ x: tr.x, y: tr.y }, { foes: 0, cars: 0, folk: 0, posts: 0 });
  check('a charge under a truck kills those in it', p2.n < n2 && G2.wrecks.length > 0, `${n2}, then ${p2.n}`);
}
{
  // on foot beside the truck stop when it leaves
  const G = L.newGame(23),
    p = alone(G),
    F = L.F_(),
    t = L.teamOf('BRAD');
  for (const h of G.holds) h.guards = h.had = 0;
  Object.assign(p, { x: PLACE.TRUCKSTOP.x, y: PLACE.TRUCKSTOP.y, ride: false, mode: 'rest', path: [], until: 1e9 });
  Object.assign(t, { x: p.x + 300, y: p.y + 60, tasks: [], path: [], grace: 1e9 });
  L.fEnter(t);
  L.fStep(1 / 20);
  const before = F.foes.filter(f => f.p === p.id).length;
  p.fight = null;
  Object.assign(p, { ride: true, mode: 'route', leg: 'out', path: L.findPath(p, PLACE.FLAGPOND, 'drive') });
  L.fStep(1 / 20);
  const left = F.foes.filter(f => f.p === p.id && !f.dead).length;
  check('when the convoy leaves the truck stop, its soldiers go with it', before > 0 && !left, `${before} standing there, then ${left}`);
}
{
  // everyone in a patrol is dead, but their call for help got through
  const G = L.newGame(24),
    F = L.F_(),
    [w] = G.patrols.filter(p => !p.convoy),
    h = G.holds.find(q => q.at === 'TRUCKSTOP'),
    t = L.teamOf('BRAD');
  Object.assign(t, { x: PLACE.GARAGE.x, y: PLACE.GARAGE.y, tasks: [], path: [] });
  L.fEnter(t);
  const men = h.guards;
  L.patrolGone(w, t);
  F.after = { at: 0, id: w.id, x: t.x, y: t.y };
  L.comeBack(L.lead());
  const came = men - h.guards,
    x = w.x,
    y = w.y;
  check('only the help comes when a patrol was wiped out', came > 0 && w.n === came, `${came} left the truck stop, ${w.n} came`);
  check(
    'those they came for are replaced after a week',
    w.owed.length + w.n <= ENEMY.squad[1] + came && w.owed.every(q => q - G.t > 6 * 1440),
    `${w.owed.length} owed`,
  );
  for (let i = 0; i < 20; i++) L.step(0.05);
  check('and they come looking, not stand about', !w.out && dist(w, { x, y }) > 1, `${dist(w, { x, y }).toFixed(1)} m`);
}
{
  // a game from before
  const G = L.newGame(31),
    [a, b] = G.patrols,
    old = (id, i) => ({ id, x: 5000, y: 5000, n: 8, mode: 'route', path: [], until: 0, home: i, army: 'coalition' });
  G.patrols = [{ ...old('JADE', 0) }, old('IRON', 1), old('PINE', 2), old('OPAL', 3)];
  for (const p of G.posts) Object.assign(p, { guards: 8, back: 0 });
  G.named.pak.patrol = 'PINE';
  G.teams[0].hunt = 'IRON';
  G.known.enemy.IRON = { x: 1, y: 1, n: 4, t: 1 };
  L.fitGame(G);
  L.use(G);
  check('an older game goes on with two', G.patrols.map(p => p.id).join() === 'PINE,OPAL' && G.patrols[1].convoy, G.patrols.map(p => p.id).join());
  check('and nobody is chased by those who left', !G.teams[0].hunt && !G.known.enemy.IRON);
  check(
    'with 5 to 7 in each',
    [...G.patrols.map(p => p.n), ...G.posts.map(p => p.guards)].every(n => n >= 5 && n <= 7),
  );
  const was = JSON.stringify(G);
  L.fitGame(G);
  check('loading it again changes nothing', JSON.stringify(G) === was);
  const p = L.theConvoy();
  run(G, 1440);
  check('and its convoy drives', (p.runs || 0) > 0, `${p.runs} runs`);
  const S = JSON.parse(JSON.stringify(G));
  L.fitGame(S);
  L.use(S);
  L.step(0.5);
  check('a game saves', S.patrols.length === 2);
}
{
  // on foot the steps are short, less than a metre: standing exactly on a point of the road must not hold it there
  let asked = 0;
  const at = {
      get x() {
        if (++asked > 100) throw new Error('goes round for ever');
        return 5;
      },
      y: 5,
    },
    p = { x: 5, y: 5, path: [at, { x: 5, y: 50 }] };
  let note = '';
  try {
    L.walkOn(p, 0.5);
  } catch (e) {
    note = e.message;
  }
  check('a short step from a point of the road goes on to the next', !note && p.y === 5.5 && p.path.length === 1, note);
}
console.log(bad ? bad + ' wrong' : 'all good');
process.exit(bad ? 1 : 0);
