// Pockets, pouches and packs as grids of squares: sizes, what fits, turning and moving things by hand, older saves. node grid.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,step,order,group,teamOf,P,packOne,unload,fitPerson,fitKit,fitWear,layout,moveThing,turnThing,keepSpots,trimPacks,wearIt,giveVest,packOf,sizeOf,spaceOf,roomOn,roomFor,hasRoom,loadOf,capOf,pack,setKit,GEAR,WEARS,WEAPONS,CARRY,HAULS,HOME_GEAR,PACK_AT,use:g=>(G=g)}})()`,
);
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const copy = o => JSON.parse(JSON.stringify(o));
const start = seed => {
  const G = L.newGame(seed);
  for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
  Object.assign(G.camp, { food: 200, batt: 200, meds: 50, ammo: 100 });
  return G;
};
// Nothing outside its grid, nothing on top of anything else
const sound = t => {
  const l = L.layout(t);
  return Object.values(l.on).every(o =>
    o.grids.every(g => {
      const seen = new Set();
      return o.put
        .filter(q => q.at === g.at)
        .every(q => {
          for (let y = q.y; y < q.y + q.h; y++)
            for (let x = q.x; x < q.x + q.w; x++) {
              if (x < 0 || y < 0 || x >= g.w || y >= g.h || seen.has(x + ',' + y)) return false;
              seen.add(x + ',' + y);
            }
          return true;
        });
    }),
  );
};
{
  start(3);
  const s = (k, p) => L.spaceOf(k, p);
  check(
    'the sizes Brad gave',
    s('ammo') === 1 &&
      s('mags', { weapon: 'm4' }) === 2 &&
      s('batt') === 1 &&
      s('carbatt') === 4 &&
      String(L.WEARS.ruck.grid) === '9,9' &&
      String(L.WEARS.backpack.grid) === '4,6',
  );
  check(
    'everything that can be carried has a size and a weight',
    [...L.HAULS, ...Object.keys(L.GEAR)].every(k => s(k) > 0) && Object.keys(L.HOME_GEAR).every(k => L.HOME_GEAR[k][1].length === 2),
  );
  check(
    'and fits in a ruck',
    [...L.HAULS, ...Object.keys(L.GEAR)].every(k => Math.max(...L.sizeOf(k)) <= 9),
  );
}
{
  const G = start(4),
    t = L.teamOf('EMILY'),
    p = L.P('emily');
  check(
    'two have a ruck, the rest a backpack',
    G.people
      .map(q => L.packOf(q))
      .sort()
      .join() === 'backpack,backpack,backpack,backpack,ruck,ruck',
  );
  let n = 0;
  while (!L.packOne(t, p, 'food', 1) && n < 99) n++;
  check('a backpack and pockets hold eight days of food', p.pack.food === 8, `${p.pack.food}`);
  check('nothing overlaps', sound(t) && !L.layout(t).out);
  check('and then nothing more', !!L.packOne(t, p, 'batt', 1));
  G.camp.gear.ruck = 1;
  L.wearIt(t, p, 'back', 'ruck');
  check('a bigger pack has room again', !L.packOne(t, p, 'batt', 1) && G.camp.gear.backpack === 1);
  L.wearIt(t, p, 'back', 'backpack');
  check('back to a smaller one: what does not fit stays at camp', !L.layout(t).out && sound(t), JSON.stringify(p.pack));
}
{
  // squares in all are not enough: a big thing needs them side by side
  const G = start(5),
    t = L.teamOf('EMILY');
  Object.assign(t, { away: true, x: 200, y: 200 });
  for (const k in t.carry) t.carry[k] = 0;
  check('a machine gun does not go in a backpack', L.capOf(t) - L.loadOf(t) >= L.spaceOf('pkm') && !L.hasRoom(t, 'pkm'));
  check('a rifle does', L.hasRoom(t, 'ak'));
  t.bag.ak = 2;
  check('and two', !L.layout(t).out && sound(t));
  check('but not a third', !L.hasRoom(t, 'ak'));
  check('batteries still go beside them', L.roomFor(t, 'batt') === 8, `${L.roomFor(t, 'batt')}`);
  void G;
}
{
  const G = start(6),
    t = L.teamOf('BRAD'),
    p = L.P('brad'),
    at = (k, w) => L.layout(t).on.brad.put.find(q => q.k === k && (!w || q.at === w));
  p.pack.food = 0;
  L.packOne(t, p, 'food', 1);
  L.packOne(t, p, 'ammo', 1);
  const f = at('food');
  check('a thing goes where it is put', !L.moveThing(t, p, f, p, { at: 'pack', x: 7, y: 7 }) && at('food').x === 7 && at('food').y === 7);
  check('not over the edge', !!L.moveThing(t, p, at('food'), p, { at: 'pack', x: 8, y: 8 }));
  L.packOne(t, p, 'food', 1);
  check(
    'and stays there when more is packed',
    L.layout(t).on.brad.put.some(q => q.k === 'food' && q.x === 7 && q.y === 7),
  );
  const other = L.layout(t).on.brad.put.find(q => q.k === 'food' && q.x !== 7);
  check('not on top of another', !!L.moveThing(t, p, other, p, { at: 'pack', x: 6, y: 6 }));
  const m = at('mags');
  L.moveThing(t, p, m, p, { at: 'pack', x: 0, y: 0, r: 0 });
  const up = at('mags');
  check('a magazine can be turned', up.h === 2 && !L.turnThing(t, p, up) && at('mags').w === 2, JSON.stringify(at('mags')));
  check('nothing overlaps after all that', sound(t));
  // on the road the same things lie in the same squares
  const was = copy(L.layout(t).on.brad.put.filter(q => q.k === 'food'));
  Object.assign(t, { away: true, x: 200, y: 200 });
  t.carry.food = 2;
  check('it is still there after leaving camp', JSON.stringify(L.layout(t).on.brad.put.filter(q => q.k === 'food')) === JSON.stringify(was));
  void G;
}
{
  // from one person to another
  const G = start(7);
  L.group([L.teamOf('BRAD'), L.teamOf('EMILY')]);
  const t = G.teams.find(q => q.people.includes('brad')),
    brad = L.P('brad'),
    emily = L.P('emily');
  brad.pack.food = 3;
  emily.pack.food = 0;
  const f = L.layout(t).on.brad.put.find(q => q.k === 'food');
  check('food goes to someone else', !L.moveThing(t, brad, f, emily) && brad.pack.food === 2 && emily.pack.food === 1 && L.layout(t).on.emily.has.food === 1);
  brad.pack.ammo = 5;
  L.packOne(t, brad, 'ammo', 1);
  const m = L.layout(t).on.brad.put.find(q => q.k === 'mags');
  check('magazines only to the same gun', brad.weapon === emily.weapon || /does not take/.test(L.moveThing(t, brad, m, emily)));
  t.bag.charge = 1;
  const who = ['brad', 'emily'].find(i => L.layout(t).on[i].has.charge),
    to = who === 'brad' ? emily : brad;
  L.moveThing(
    t,
    L.P(who),
    L.layout(t).on[who].put.find(q => q.k === 'charge'),
    to,
  );
  check('and a charge', L.layout(t).on[to.id].has.charge === 1 && t.bag.charge === 1);
}
{
  // a car battery
  const G = start(8),
    t = L.teamOf('JAKE'),
    b = G.camp.batt;
  t.bag.carbatt = 1;
  L.unload(t);
  check('a car battery charges four radio batteries at camp', G.camp.batt === b + 4 && !t.bag.carbatt);
  check('some are out there', Object.values(L.PACK_AT).some(q => q.carbatt) && G.stock.GARAGE.carbatt === 2);
}
{
  // a game from before: one kind of ruck, and p.ruck said whether it was on
  const G = copy(start(9));
  G.people.forEach((p, i) => {
    delete p.spots;
    delete p.worn.back;
    p.ruck = i !== 2;
  });
  G.camp.rucks = 1;
  for (const id in L.PACK_AT) for (const k in L.PACK_AT[id]) if (G.stock[id]) delete G.stock[id][k];
  delete G.packs;
  L.use(G);
  L.fitKit(G);
  L.fitWear(G);
  check(
    'older saves keep their rucks',
    G.people.every((p, i) => L.packOf(p) === (i === 2 ? null : 'ruck') && !('ruck' in p)) && G.camp.gear.ruck === 1 && !('rucks' in G.camp),
  );
  check('and packs are put out in the valley, once', G.stock.STORE.hikepack === 1 && (L.fitWear(G), G.stock.STORE.hikepack === 1));
}
{
  // many random loads: never an overlap, and what is said to fit does
  let ok = true,
    n = 0,
    ms = 0;
  const G = start(10);
  let seed = 1;
  const r = m => (seed = (seed * 16807) % 2147483647) % m,
    kinds = [...L.HAULS, ...Object.keys(L.GEAR)];
  L.group([L.teamOf('BRAD'), L.teamOf('EMILY'), L.teamOf('JAKE')]);
  const t = G.teams.find(q => q.people.includes('brad'));
  Object.assign(t, { away: true, x: 200, y: 200 });
  for (let i = 0; i < 60; i++) {
    for (const k in t.carry) t.carry[k] = 0;
    for (const k in t.bag) t.bag[k] = 0;
    for (let j = 0; j < 40; j++) {
      const k = kinds[r(kinds.length)],
        a = process.hrtime.bigint();
      const fits = L.hasRoom(t, k);
      ms += Number(process.hrtime.bigint() - a) / 1e6;
      n++;
      if (!fits) continue;
      k in t.carry ? t.carry[k]++ : (t.bag[k] = (t.bag[k] || 0) + 1);
      if (L.layout(t).out) ok = false;
    }
    if (!sound(t)) ok = false;
  }
  check('sixty random loads all lie flat', ok, `${(ms / n).toFixed(3)} ms to see if one thing fits`);
}
{
  // everything that can be packed has a picture of itself (art/blender/items.py), and no picture is left over
  const box = {};
  require('vm').runInNewContext(require('fs').readFileSync(require('path').join(__dirname, '../game/items-data.js'), 'utf8') + '\nthis.pics = ITEM_PICS;', box);
  const want = [...Object.keys(L.GEAR), ...Object.keys(L.CARRY.size), ...Object.keys(L.HOME_GEAR)],
    guns = Object.keys(L.WEAPONS).filter(k => L.GEAR[k] && k !== 'bow' && k !== 'm4');
  for (const k of guns) want.push('mag_' + k);
  const none = want.filter(k => !/^data:image\/webp;base64,.{400}/.test(box.pics[k] || '')),
    over = Object.keys(box.pics).filter(k => !want.includes(k));
  check('everything that can be packed has a picture of itself', !none.length && !over.length, `${none} ${over}`);
}
process.exit(bad ? 1 : 0);
