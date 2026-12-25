// Food, batteries, caches, foraging and camp upkeep, one situation at a time and without a screen: node supplies.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,step,order,group,split,teamOf,fitGame,setKit,packOne,wearRuck,burden,layout,stowed,giveWeapon,giveVest,topUp,pack,build,moveCamp,supplyDays,hungry,eatDay,giveRadio,campGlow,healRate,setWeak,daysLeft,loadOf,capOf,campRadio,findPath,woodAt,wetAt,dist,PLACE,SUPPLY,TUNE,W}})()`,
);
const { SUPPLY, PLACE, dist } = L;
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const run = (min, until = () => false) => {
  for (let i = 0; i < min * 2; i++) {
    L.step(0.5);
    if (until()) return true;
  }
  return false;
};
// A quiet valley: these are tests of supplies, not of patrols
const fresh = (seed = 5) => {
  const G = L.newGame(seed);
  for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
  return G;
};
const spot = (G, r) => {
  for (let i = 0; i < 400; i++) {
    const q = { x: G.camp.x + Math.cos(i) * r * (1 + i / 900), y: G.camp.y + Math.sin(i) * r * (1 + i / 900) };
    if (
      q.x > 200 &&
      q.y > 200 &&
      q.x < L.W - 200 &&
      q.y < L.W - 200 &&
      !L.wetAt(q.x, q.y) &&
      L.woodAt(q.x, q.y) > 0.6 &&
      !Object.values(PLACE).some(p => dist(p, q) < 700)
    )
      return q;
  }
  throw new Error('no wooded spot');
};
const said = (G, re) => G.log.some(l => re.test(l.text)),
  person = (G, id) => G.people.find(p => p.id === id),
  // puts a group in the field without the walk
  put = (G, t, q, kit) => {
    L.setKit(t, kit);
    t.x = q.x;
    t.y = q.y;
    L.step(0.5);
  };

{
  const G = fresh(),
    t = L.teamOf('DEREK'),
    f = G.camp.food;
  L.setKit(t, { food: 3 });
  L.order(t, { kind: 'move', ...spot(G, 900) });
  run(200, () => t.away);
  check('leaving camp takes the food asked for', t.carry.food === 3 && G.camp.food === f - 3);
  L.order(t, { kind: 'return' }, { byRunner: true });
  run(300, () => !t.away);
  check('what is not eaten goes back', t.carry.food === 0 && G.camp.food === f && !said(G, /DEREK is back with/));
}
{
  const G = fresh(),
    t = L.teamOf('AMANDA');
  put(G, t, spot(G, 1500), { food: 2 });
  t.tasks = [{ kind: 'overwatch', x: t.x, y: t.y, there: true }]; // with nothing to do they would come home
  const d = L.supplyDays(t);
  run(1440 * 2);
  check('two days of food feed two mornings', L.hungry(t) === 0 && t.carry.food === 0, `said ${d.toFixed(1)} days`);
  check('and the count of days was right', d > 1.9 && d < 3.1);
  run(1440);
  check('then they go hungry', L.hungry(t) === 1);
  run(1440 * 4);
  check('and in the end too weak', person(G, 'amanda').wound > 0 && L.teamOf('AMANDA') === t, `${L.hungry(t)} days`);
  check('they stay where they were sent', dist(t, G.camp) > 1000);
}
{
  const G = fresh(),
    t = L.teamOf('RACHEL'),
    u = L.teamOf('BRAD'),
    q = spot(G, 700);
  G.camp.operator = 'amanda';
  L.giveRadio(t, 'frs');
  put(G, t, q, { food: 1, batt: 1 });
  t.tasks = [{ kind: 'overwatch', x: q.x, y: q.y, there: true }];
  t.charge = SUPPLY.swap + 0.1;
  run(30);
  check('a flat radio gets the spare battery', t.carry.batt === 0 && t.charge > 90);
  t.carry.food = 0;
  L.eatDay();
  check('no food, a hungry morning', L.hungry(t) === 1);
  L.setKit(u, { food: 5, batt: 2, meds: 0, ammo: 0 });
  t.tasks = [];
  L.order(u, [{ kind: 'resupply', x: q.x, y: q.y, to: 'RACHEL' }, { kind: 'return' }]);
  run(400, () => t.carry.food > 0);
  check('a resupply trip reaches them', t.carry.batt === 2 && t.carry.food >= 3 && L.hungry(t) === 0, `${t.carry.food} food, ${t.carry.batt} batteries`);
  check('the carrier keeps a day for the way home', u.carry.food === 1);
  run(400, () => !u.away);
  check('and comes home with news of it', !u.away && L.daysLeft(t) > 1 && L.daysLeft(t) < 90, L.daysLeft(t).toFixed(1));
}
{
  const G = fresh(),
    t = L.teamOf('JAKE'),
    q = spot(G, 1200);
  put(G, t, q, { food: 5, batt: 1 });
  t.tasks = [{ kind: 'stash', x: t.x, y: t.y, there: true }];
  run(25);
  check('a cache holds all but a day of food', G.caches.length === 1 && G.caches[0].food === 4 && G.caches[0].batt === 1 && t.carry.food === 1);
  check('camp does not know of it yet', !G.known.caches.length);
  t.tasks = [{ kind: 'overwatch', x: t.x, y: t.y, there: true }];
  run(1440 * 3);
  check('people beside a cache eat from it', L.hungry(t) === 0 && G.caches[0].food === 2, `${G.caches[0].food} left`);
  t.tasks = [{ kind: 'fetch', x: q.x, y: q.y, there: true }];
  run(20);
  check('a cache can be emptied', !G.caches.length && t.carry.food === 2);
  t.tasks = [{ kind: 'stash', x: t.x, y: t.y, there: true }];
  run(25);
  Object.assign(G.patrols[0], { out: 0, x: q.x, y: q.y, mode: 'rest', until: 1e9, n: 6 });
  t.x = t.y = 300;
  const found = run(1440, () => !G.caches.length);
  check('a patrol can find a cache', found);
}
{
  let a = 0,
    b = 0,
    c = 0;
  for (let s = 1; s <= 12; s++) {
    const G = fresh(s),
      q = spot(G, 1200),
      go = id => {
        const t = L.teamOf(id);
        put(G, t, q, { food: 0 });
        t.tasks = [{ kind: 'forage', x: t.x, y: t.y, there: true }];
        const f = t.carry.food;
        run(302, () => !t.tasks.length);
        return t.carry.food - f;
      };
    G.t += 120;
    a += go('DEREK');
    b += go('DEREK');
    G.picked = [];
    c += go('EMILY');
  }
  check('a scout feeds others', a / 12 > 2.5, `${(a / 12).toFixed(1)} food, then ${(b / 12).toFixed(1)} on the same ground`);
  check('the same ground gives less', b < a * 0.75);
  check('others find less', c < a * 0.7, (c / 12).toFixed(1));
}
{
  const G = fresh(),
    t = L.teamOf('JAKE');
  G.stock.STORE = { food: 9, batt: 3, meds: 2 };
  put(G, t, PLACE.STORE, { food: 0 });
  t.want = 'food';
  t.tasks = [{ kind: 'scavenge', x: PLACE.STORE.x, y: PLACE.STORE.y, there: true }];
  run(80);
  check('they take first what you ask for', t.carry.food === 8 && !t.carry.meds, JSON.stringify(t.carry));
  check(
    'and say what is left',
    t.obs.concat(G.log).some(e => /Still here: 1 food, 3 batteries, 2 medicine/.test(e.text)),
  );
  const last = () =>
    t.obs
      .concat(G.log)
      .filter(e => /Searched/.test(e.text))
      .pop().text;
  check('and what they took', /Took 8 food\./.test(last()), last());
  t.tasks = [{ kind: 'scavenge', x: PLACE.STORE.x, y: PLACE.STORE.y, there: true }];
  run(80);
  check('full packs are not an empty place', /packs are full.*Still here: 1 food/.test(last()), last());
  t.carry.food = 0;
  G.stock.STORE = { food: 0, scanner: 1, frs: 1, meds: 1 };
  t.tasks = [{ kind: 'scavenge', x: PLACE.STORE.x, y: PLACE.STORE.y, there: true }];
  run(80);
  check('radios are named', /Took 1 medicine, a scanner, a walkie-talkie\./.test(last()), last());
  t.tasks = [{ kind: 'scavenge', x: PLACE.STORE.x, y: PLACE.STORE.y, there: true }];
  run(80);
  check('an empty place says so', /It is empty/.test(last()), last());
  let n = 0;
  for (let s = 1; s <= 20; s++) {
    const H = fresh(s),
      sum = () => Object.values(H.stock).reduce((v, o) => v + (o.food || 0) + (o.parts || 0), 0),
      was = sum();
    for (let d = 0; d < 5; d++) L.eatDay();
    n += sum() < was;
  }
  check('looters get there too', n > 14, `${n} of 20 games in five days`);
}
{
  const G = fresh(),
    c = G.camp;
  G.cabin.st = 'left'; // in a camp in the woods. The cabin has a stove
  const need = (f => (L.eatDay(), f - c.food))(c.food);
  c.fire = true;
  const warm = (f => (L.eatDay(), f - c.food))(c.food);
  c.ration = 'half';
  c.food = 20;
  L.eatDay();
  check('a cold camp eats more', need === 7.5 && warm === 6);
  check('half meals halve the food and slow people', c.food === 17 && L.hungry(L.teamOf('DEREK')) === 1);
  G.t = 23 * 60;
  const glow = L.campGlow();
  check('a fire shows at night', glow > 1 && L.healRate() === 1);
  c.parts = 9;
  L.build('stove');
  run(200);
  check('a hidden stove does not', c.stove && L.campGlow() === 1 && L.healRate() === 1);
  L.build('solar');
  run(200);
  c.batt = 5;
  c.operator = null;
  c.sky = 1;
  G.t = 1440 * 3 + 8 * 60;
  run(600);
  check('the sun makes batteries', c.batt > 5.9 && c.batt < 6.1, c.batt.toFixed(2));
}
{
  const G = fresh(),
    c = G.camp;
  c.batt = c.food = 99;
  c.cond = 50;
  let low = 0;
  run(1440 * 11 - 400, () => {
    low = low || (L.setWeak() ? G.t : 0);
    return !L.campRadio() || G.over;
  });
  check('the military set wears out', c.cond === 0 && low > 0, `weak on day ${(low / 1440).toFixed(1)}, dead on ${(G.t / 1440).toFixed(1)}`);
  c.parts = 1;
  check('one part brings it back', !L.build('service') && (run(70), L.campRadio()), c.cond.toFixed(0));
}
{
  const G = fresh(),
    b = L.group([L.teamOf('DEREK'), L.teamOf('BRAD'), L.teamOf('JAKE')]),
    t = L.teamOf('DEREK');
  put(G, t, spot(G, 1200), { food: 2 });
  t.x = G.camp.x + 95;
  t.y = G.camp.y;
  L.giveRadio(t, 'frs');
  t.radio = 'ham';
  t.charge = 100;
  const why = L.split(t, ['brad']);
  const u = L.teamOf('BRAD');
  check('a split shares the food', !b && !why && u && u.carry.food === 2 && t.carry.food === 4, why || '');
}
{
  // a game saved before any of this
  const G = fresh(),
    s = JSON.parse(JSON.stringify(G));
  for (const k of ['caches', 'picked']) delete s[k];
  delete s.known.caches;
  for (const k of ['cond', 'ration', 'fire', 'stove', 'solar', 'sky']) delete s.camp[k];
  for (const p of s.people) delete p.pack;
  L.fitGame(s);
  check('older saves are filled in', s.camp.cond > 0 && s.people.every(p => p.pack.food === 1 && p.ruck) && s.known.caches.length === 0);
}
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
