// What people do with their hands on foot: doors, drawers, prisoners, neighbors, charges, sabotage and driving. Rules only, no screen.
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,step,fitGame,group,teamOf,PLACE,F,FIELD,HOUSES,BUILT,SOLIDS,CARS,INSIDE,THINGS,VEHICLES,LIFE,STRUCT,HANDS,CHARGE,ROADS,fEnter,fStep,fLeave,handsNear,handsDo,houseAt,spotsLeft,ownerOf,spotIn,inPlan,inWall,clearLine,openHouse,syncHouses,syncCars,placeSpots,townsfolk,talkerIn,vehicleNear,blow,loadOf,capOf,atCamp,alarm,endFight,wheels,getOut,newTruck,mulberry,use(g){G=g},P,dist,open:()=>OPEN,papers}})()`,
);
let bad = 0;
const check = (name, ok, more = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, more);
};
// the outside walls, as places.js stands them
L.BUILT.forEach((b, i) => {
  const s = L.STRUCT[b.kind];
  if (!s.open) L.SOLIDS.push({ o: { visible: true }, h: s.h * L.LIFE, x: b.x, y: b.y, w: b.w, d: b.d, r: b.r, m: s.m || 'wood', built: i });
});
const run = (s, each) => {
    for (let i = 0; i < s * 30 && L.F.t; i++) {
      L.fStep(1 / 30);
      if (each && each()) return true;
    }
    return false;
  },
  start = (seed, who, at) => {
    const G = L.newGame(seed);
    G.t = 12 * 60;
    for (const p of G.patrols) Object.assign(p, { x: 80, y: 80, path: [], mode: 'rest', until: 1e9, truck: false });
    G.law = [];
    const ts = who.map(L.teamOf);
    if (ts.length > 1) L.group(ts);
    const t = ts[0];
    t.x = at.x;
    t.y = at.y;
    t.tasks = [];
    L.fEnter(t);
    L.F.rule = 'patrol';
    if (who.length > 1) L.F.who = t.people[0];
    return [G, t];
  },
  front = h => L.spotIn(h.b, h.plan.door[0], h.d + 1.6),
  put = p => {
    L.F.men.forEach((m, i) => Object.assign(m, { x: p.x + i * 3, y: p.y, was: null, halt: null, goal: null }));
    Object.assign(L.F.t, { x: p.x, y: p.y });
  },
  walkTo = (p, s = 20) => {
    const got = run(s, () => {
      const m = L.F.men[0],
        d = L.dist(m, p);
      Object.assign(L.F.t.drive, { x: (p.x - m.x) / d, y: (p.y - m.y) / d, gait: 'careful' });
      return d < 3;
    });
    L.F.t.drive.x = L.F.t.drive.y = 0;
    L.F.go = { x: 0, y: 0 };
    return got;
  };

// every inside can be walked: from the door to each thing that can be searched
{
  const [G] = start(3, ['EMILY'], L.PLACE.FLAGPOND),
    stuck = [],
    clash = [];
  for (const kind in L.INSIDE) {
    const some = L.HOUSES[0],
      h =
        kind === 'ranch' // the home in the intro stands on no map, so it is put down here
          ? { ...some, b: { ...some.b, kind }, i: 'home', plan: L.INSIDE.ranch, w: L.STRUCT.ranch.w / 2, d: L.STRUCT.ranch.d / 2 }
          : L.HOUSES.find(o => o.b.kind === kind);
    if (!h) {
      stuck.push(kind + ' is not on the map');
      continue;
    }
    L.openHouse(h);
    // a flood over a fine grid from the doorway
    const seen = new Set(),
      q = [[Math.round(h.plan.door[0] * 5), Math.round((h.d - 0.9) * 5)]];
    while (q.length) {
      const [i, j] = q.pop(),
        k = i + ',' + j;
      if (seen.has(k) || Math.abs(i / 5) > h.w || Math.abs(j / 5) > h.d) continue;
      const p = L.spotIn(h.b, i / 5, j / 5);
      if (L.inWall(p.x, p.y, 1.3)) continue;
      seen.add(k);
      q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    if (process.env.MAP) {
      console.log(kind);
      for (let j = Math.ceil(-h.d * 5); j <= h.d * 5; j++) {
        let r = '';
        for (let i = Math.ceil(-h.w * 5); i <= h.w * 5; i++) {
          const p = L.spotIn(h.b, i / 5, j / 5);
          r += seen.has(i + ',' + j) ? '.' : L.inWall(p.x, p.y, 0) ? '#' : L.inWall(p.x, p.y, 1.3) ? '+' : ' ';
        }
        console.log(r);
      }
    }
    for (const s of h.spots) {
      const u = L.inPlan(h.b, s.stand);
      if (![0, 1, -1].some(a => [0, 1, -1].some(b => seen.has(Math.round(u.u * 5) + a + ',' + (Math.round(u.v * 5) + b)))))
        stuck.push(`${kind} ${s.kind} ${s.k}`);
    }
    for (const o of h.parts.filter(p => p.thing))
      if (h.parts.some(p => p !== o && p.thing && L.dist(p, o) < Math.min(p.w, p.d) + Math.min(o.w, o.d) - 0.5)) clash.push(kind + ' ' + o.thing);
  }
  check('everything indoors can be reached from the door', !stuck.length, stuck.join('; '));
  check('nothing stands inside something else', !clash.length, clash.join('; '));
  L.fLeave();
}
// a store: open it, walk in, search it
{
  const h = L.HOUSES.find(o => o.b.kind === 'store'),
    [G, t] = start(5, ['EMILY'], front(h));
  check(
    'last game’s doors are shut again',
    L.open().every(o => o.b.kind === 'cabin'),
  );
  put(front(h));
  G.stock.STORE = { food: 9, batt: 3, ammo: 2 };
  const total = Object.values(G.stock.STORE).reduce((a, b) => a + b);
  t.carry.food = 0;
  const things = () => Object.values(t.carry).reduce((a, b) => a + b),
    had = things(),
    m = L.F.men[0],
    q = L.handsNear()[0];
  check('E opens the door', q && q.do === 'door', q && q.label);
  check('the wall is solid while the door is shut', !walkTo(L.spotIn(h.b, 0, h.d - 2), 3));
  put(front(h));
  L.handsDo('door');
  run(1);
  check('they walk in', walkTo(L.spotIn(h.b, 0, h.d - 1.5), 5) && L.houseAt(m) === h);
  check('nobody outside sees through the wall', !L.clearLine(m, L.spotIn(h.b, h.w + 4, 0)));
  check('but they do see through the door', L.clearLine(L.spotIn(h.b, 0, h.d - 1.5), L.spotIn(h.b, 0, h.d + 4)));
  L.handsDo('ransack');
  run(60, () => !L.F.ransack);
  const left = Object.values(G.stock.STORE).reduce((a, b) => a + b);
  check('searching takes from what the place has', total - left === things() - had && things() > had, `${total - left} of ${total}, room ${L.capOf(t)}`);
  check('they never carry more than they can', L.loadOf(t) <= L.capOf(t));
  walkTo(L.spotIn(h.b, 0, h.d - 1), 15);
  walkTo(L.spotIn(h.b, 0, h.d + 3), 6);
  check(
    'it is written down once they leave',
    t.obs.some(e => e.kind === 'place' && e.id === 'STORE'),
    JSON.stringify(t.obs.map(e => e.text)),
  );
  L.fLeave();
  const s = JSON.parse(JSON.stringify(G));
  L.use(s);
  L.fitGame(s);
  L.syncHouses();
  check('a saved game keeps the door open', L.open().includes(h) && L.spotsLeft(h).length === h.spots.length - s.rooms[h.i].done.length);
}
// six people follow through a door
{
  const h = L.HOUSES.find(o => o.b.kind === 'school'),
    [G, t] = start(6, ['EMILY', 'BRAD', 'DEREK', 'AMANDA', 'JAKE', 'RACHEL'], front(h));
  put(L.spotIn(h.b, 0, h.d + 3));
  L.openHouse(h);
  G.rooms[h.i] = G.rooms[h.i] || { done: [] };
  walkTo(L.spotIn(h.b, 0, 3), 10);
  run(8);
  const inside = L.F.men.filter(m => L.houseAt(m) === h).length;
  check('everyone follows inside', inside === 6, inside);
  for (const k in G.stock.SCHOOL) G.stock.SCHOOL[k] = 0;
  L.handsDo('ransack');
  const t0 = L.F.s;
  run(90, () => !L.F.ransack);
  check('everyone searches together', !L.spotsLeft(h).length, `${(L.F.s - t0).toFixed(0)} s, ${L.spotsLeft(h).length} left`);
  walkTo(L.spotIn(h.b, 0, 2.6), 15);
  walkTo(L.spotIn(h.b, 0, h.d + 8), 10);
  run(10);
  check(
    'and follows out again',
    L.F.men.every(m => !L.houseAt(m)),
    L.F.men.filter(m => L.houseAt(m)).length,
  );
  L.fLeave();
}
// a home, and the neighbors
{
  const [G, t] = start(8, ['EMILY'], L.PLACE.FLAGPOND),
    h = L.HOUSES.find(o => o.b.at === 'FLAGPOND' && L.ownerOf(o) === 'lived'),
    o = G.towns.find(q => q.id === 'FLAGPOND');
  o.trust = 60;
  L.openHouse(h);
  put(L.spotIn(h.b, h.plan.door[0], h.d - 1));
  t.carry.food = 0;
  L.handsDo('ransack');
  const had = L.loadOf(t);
  run(60, () => !L.F.ransack);
  const took = L.loadOf(t) - had;
  check('taking from a home costs trust', took ? o.trust < 60 : o.trust === 60, `${took} taken, trust ${o.trust}`);
  o.trust = 20;
  const folk = L.townsfolk(L.PLACE.FLAGPOND),
    k = L.talkerIn('FLAGPOND');
  const search = m => {
    put({ x: m.x + 3, y: m.y });
    L.handsDo('folk');
    run(5, () => !L.F.deed);
  };
  search(folk[(k + 1) % folk.length]);
  check('searching a neighbor for nothing costs trust', o.trust === 20 - L.HANDS.rude, o.trust);
  search(folk[k]);
  check('the one who informs is found', o.hush > G.t && t.obs.some(e => /ration cards/.test(e.text)));
  L.fLeave();
}
// a car, a truck and a charge
{
  const road = L.ROADS[0][30],
    next = L.ROADS[0][31],
    h = Math.atan2(next.x - road.x, next.y - road.y),
    car = (kind, state, dx) => {
      const x = road.x + dx,
        y = road.y,
        wall = { o: {}, h: 10, x, y, w: 14, d: 5, r: h - Math.PI / 2, m: 'car' };
      L.SOLIDS.push(wall);
      const c = { key: Math.round(x) + ',' + Math.round(y), kind, state, x, y, r: wall.r, o: {}, wall };
      L.CARS.push(c);
      return c;
    },
    good = car('sedan', 'kept', 0),
    flat = car('pickup', '', 60),
    junk = car('sedan', 'junk', 120);
  let [G, t] = start(9, ['EMILY', 'BRAD'], road);
  put({ x: good.x, y: good.y + 14 });
  const ride = () => {
    const q = L.vehicleNear(L.F.men[0]);
    L.handsDo('ride');
    run(12, () => L.F.ride || !L.F.deed);
    return q;
  };
  ride();
  check('a kept car starts', L.F.ride && L.F.ride.kind === 'sedan' && G.cars[good.key] === 'gone' && t.truck === L.F.ride.id);
  const tr = L.F.ride,
    p0 = { x: tr.x, y: tr.y },
    f0 = tr.fuel;
  Object.assign(t.drive, { gas: 1, steer: 0, x: 1, y: 0 });
  let top = 0;
  run(3, () => void (top = Math.max(top, tr.v)));
  check(
    'it drives, faster than anyone runs, and burns fuel',
    top > 40 && tr.fuel < f0 && L.dist(tr, p0) > 40,
    `${top.toFixed(0)} m/s of map, ${L.dist(tr, p0).toFixed(0)} m`,
  );
  check('everyone is in it', L.F.men.every(m => L.dist(m, tr) < 1) && L.dist(t, tr) < 1);
  L.getOut();
  check('nobody gets out at speed', !!L.F.ride || top < 12);
  Object.assign(t.drive, { gas: 0, x: 0, y: 0 });
  tr.v = 0;
  L.getOut();
  check('they get out beside it', !L.F.ride && !t.truck && L.F.men.every(m => !L.inWall(m.x, m.y, 0.5)) && G.trucks.includes(tr));
  put({ x: flat.x, y: flat.y + 14 });
  t.carry.batt = 0;
  ride();
  check('one that has stood needs a battery', !L.F.ride);
  t.carry.batt = 1;
  ride();
  check('and runs with one', L.F.ride && L.F.ride.kind === 'pickup' && !t.carry.batt);
  L.F.ride.v = 0;
  L.getOut();
  put({ x: junk.x, y: junk.y + 14 });
  check('a wreck cannot be driven', !L.handsNear().some(q => q.do === 'ride'));
  // the army's truck
  const army = L.newTruck({ x: road.x + 300, y: road.y, h }, null);
  army.known = true;
  put({ x: army.x, y: army.y + 16 });
  L.handsDo('sabotage');
  run(8, () => !L.F.deed);
  check('a truck can be sabotaged', army.dead && L.wheels() < 1 && !L.handsNear().some(q => q.do === 'ride'));
  t.bag.charge = 1;
  L.handsDo('charge');
  run(8, () => !L.F.deed);
  check('a charge is set', G.charges.length === 1 && !t.bag.charge);
  check('it will not go off beside your own people', /Too close/.test(L.blow() || ''));
  const p = G.patrols[0];
  Object.assign(p, { x: army.x, y: army.y - 10, n: 3, roles: null, mode: 'rest', path: [] });
  put({ x: army.x + 260, y: army.y });
  t.grace = G.t + 1e9;
  run(0.5);
  const near = L.F.foes.filter(f => L.dist(f, army) < 30).length;
  check('it goes off from afar', L.blow() === null && !G.charges.length);
  check('soldiers beside it are killed', near > 0 && L.F.foes.filter(f => f.dead).length >= 1, `${L.F.foes.filter(f => f.dead).length} of ${near}`);
  check('and the truck with them', !G.trucks.includes(army) && G.wrecks.length === 1);
  check(
    'your own people are unhurt',
    L.F.men.every(m => m.hp === 100),
  );
  if (L.F.t) L.fLeave();
}
// soldiers who give up
{
  let caught = 0,
    news = 0;
  for (let k = 0; k < 12; k++) {
    const [G, t] = start(20 + k, ['BRAD', 'EMILY'], { x: 2600, y: 3600 }),
      p = Object.assign(G.patrols[0], { x: t.x + 60, y: t.y, n: 4, roles: null });
    L.fStep(1 / 30);
    L.alarm(p, 'noise');
    L.F.foes.forEach((f, i) => Object.assign(f, i < 3 ? { dead: true, hp: 0 } : { hp: 30, bleed: 0 }));
    p.lost = 3;
    L.endFight(p);
    if (!L.F.caught.length) continue;
    caught++;
    const q = L.F.caught[0];
    put({ x: q.x + 3, y: q.y });
    p.x = p.y = 80;
    L.F.after = null;
    L.handsDo('frisk');
    run(5, () => !L.F.deed);
    if (!q.done) check('a prisoner is searched', false);
    if (t.obs.some(e => /prisoner/.test(e.text || ''))) news++;
    L.fLeave();
  }
  check('a soldier left alone sometimes gives up', caught > 1 && caught < 12, `${caught} of 12, ${news} knew something`);
}
process.exit(bad ? 1 : 0);
