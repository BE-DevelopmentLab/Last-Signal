// Going through a body by hand, without a screen: the hold, the bags, and one thing at a time into your own squares. node loot.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,teamOf,P,F,FIELD,HANDS,CARRY,WEARS,GEAR,fEnter,fStep,fLeave,lead,ensureFoes,killFoe,layout,sizeOf,ROADS,woodAt,riverD,bodyNear,bodyStart,bodyLayout,bodyBags,bodyKeys,bodyTake,bodyWear,bodyLeave,bodyShut,sumHaul,haulText,S,HOUSES,openHouse,syncHouses,houseAt,handsNear,handsDo,spotsLeft,houseSpots,houseKit,houseLeft,ownerOf,sumRoom,PLACE,get G(){return G}}})()`,
);
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const { F, P } = L;
const open = L.ROADS.flat().find(o => [0, 60, 120].every(d => L.woodAt(o.x + d, o.y) < 0.1 && L.woodAt(o.x, o.y + d) < 0.1) && L.riverD(o.x, o.y) > 250);
let G, t, b, said;
// One of ours beside one dead soldier, who has exactly this on them
function scene(kit, who = 'BRAD') {
  G = L.newGame(7);
  t = L.teamOf(who);
  G.t = 13 * 60;
  said = [];
  for (const p of G.patrols) Object.assign(p, { x: 100, y: 100, path: [], mode: 'rest', until: 1e9, truck: false, dog: 0 });
  Object.assign(t, { x: open.x, y: open.y });
  L.fEnter(t);
  F.say = s => said.push(s);
  t.drive = { x: 0, y: 0, gait: 'careful' };
  const m = F.men[0];
  b = { x: m.x + 5, y: m.y, h: 0, kind: 'soldier', w: 'ak', role: 'rifle', vest: true, foe: true, kit: { lv: 4, left: 80, ...kit }, look: 0, t0: 0 };
  F.bodies.push(b);
  return m;
}
const run = s => {
  for (let i = 0; i < s * 30 && F.t; i++) L.fStep(1 / 30);
};
const count = (o, k) => o.put.filter(q => q.k === k).length;

// ---- The hold ----
{
  const m = scene({ ak: 1, ammo: 2, vest: 1, food: 1, nade: 1 });
  const before = JSON.stringify([t.bag, t.carry, P(m.id).armor, P(m.id).weapon]);
  check('a body within reach is offered', L.bodyNear() === b);
  b.x = m.x + L.HANDS.body.reach + 30;
  check('one further off is not', !L.bodyNear());
  b.x = m.x + 5;
  F.tend = true;
  L.bodyStart(false);
  run(L.FIELD.strip * 0.5);
  check('half the time is not enough', !F.loot && b.look > 0.3 && b.look < 0.7, b.look.toFixed(2));
  F.tend = false;
  run(0.2);
  check('letting go of E starts over', !F.look && b.look === 0 && !b.seen);
  F.tend = true;
  L.bodyStart(false);
  run(L.FIELD.strip + 0.2);
  check('held to the end, they know what is there', F.loot === b && b.seen);
  check('and nothing has changed hands by itself', JSON.stringify([t.bag, t.carry, P(m.id).armor, P(m.id).weapon]) === before && !b.empty);
  check('every bag starts shut', Object.keys(b.open).length === 0);
  // ---- The bags ----
  const o = L.bodyLayout(b),
    at = k => o.put.find(q => q.k === k).at;
  check('with armor on there are pouches', o.grids.map(g => g.at).join() === 'worn,vest,pockets', o.grids.map(g => g.at).join());
  check('the rifle and the armor are what they wear and hold', at('ak') === 'worn' && at('vest') === 'worn');
  check('ammunition is in the pouches, food in a pocket', at('ammo') === 'vest' && at('food') === 'pockets' && count(o, 'ammo') === 2);
  check(
    'nothing lies on top of anything else',
    o.grids.every(g => {
      const seen = new Set();
      return o.put
        .filter(q => q.at === g.at)
        .every(q => {
          for (let y = q.y; y < q.y + q.h; y++)
            for (let x = q.x; x < q.x + q.w; x++) {
              if (seen.has(x + ',' + y) || x >= g.w || y >= g.h) return false;
              seen.add(x + ',' + y);
            }
          return true;
        });
    }),
  );
  // ---- One thing at a time ----
  const p = P(m.id),
    g = L.layout(t).on[p.id].grids.find(q => q.at === 'pockets');
  let spot = null;
  for (let x = 0; x < g.w && !spot; x++) if (!((g.rows[1] >> x) & 1)) spot = { at: 'pockets', x, y: 1, r: 0 };
  const n0 = t.bag.nade || 0;
  if (spot) {
    check('a grenade goes where it is dropped', L.bodyTake(t, p, b, 'nade', spot) === null && t.bag.nade === n0 + 1 && !b.kit.nade);
    check(
      'and lies in those squares',
      L.layout(t).on[p.id].put.some(q => q.k === 'nade' && q.at === 'pockets' && q.x === spot.x && q.y === spot.y),
    );
    check('nothing else fits on top of it', L.bodyTake(t, p, b, 'ammo', spot) === 'It does not fit there.' && b.kit.ammo === 2);
  } else check('a grenade finds its own place', L.bodyTake(t, p, b, 'nade') === null && t.bag.nade === n0 + 1);
  const a0 = t.carry.ammo;
  check('ammunition with no place named finds one', L.bodyTake(t, p, b, 'ammo') === null && t.carry.ammo === a0 + 1 && b.kit.ammo === 1);
  check('what is gone cannot be taken twice', L.bodyTake(t, p, b, 'nade') === 'It is not there any more.');
  const had = p.armor;
  p.armor = 0;
  check('their armor goes on someone who has none', L.bodyWear(t, p, b, 'vest', 'vest') === null && p.armor === 80 && p.lv === 4 && !b.kit.vest);
  check('and the pouches go with it', !L.bodyBags(b).some(q => q.at === 'vest') && count(L.bodyLayout(b), 'ammo') === 1);
  check('someone in armor does not take a second', (b.kit.vest = 1) && /armor on already/.test(L.bodyWear(t, p, b, 'vest', 'vest')));
  b.kit.vest = 0;
  p.armor = had;
  check('a rifle is not swapped out here', p.weapon === 'none' || p.weapon === 'pistol' || /keeps the/.test(L.bodyWear(t, p, b, 'ak', 'gun')));
  // ---- Laying something down ----
  const mine = L.layout(t).on[p.id].put.find(q => q.k === 'nade');
  check('one of yours can be left with them', L.bodyLeave(t, p, b, mine) === null && b.kit.nade === 1 && t.bag.nade === n0);
  // ---- Leaving ----
  m.x += L.HANDS.body.reach * 2;
  run(0.2);
  check('stepping away shuts it', !F.loot && !b.empty);
  L.sumHaul();
  check('the words say what was taken and what was left', /Searched a body\. Took .*Left behind: /.test(said.join(' ')), said[said.length - 1]);
  m.x = b.x - 5;
  F.tend = true;
  L.bodyStart(false);
  run(L.HANDS.body.again + 0.2);
  check('a body gone through once opens quickly', F.loot === b);
  for (const k of L.bodyKeys(b)) b.kit[k] = 0;
  L.bodyShut();
  check('with nothing left on it, it is not offered again', b.empty && !L.bodyNear());
}
// ---- Other bags ----
{
  scene({ pistol: 1, dutybelt: 1, aidbag: 1, ruck: 1, meds: 2, food: 1, rad: 1, helmet: 1, ammo: 2 });
  const o = L.bodyLayout(b),
    at = k => o.put.find(q => q.k === k).at;
  check('a belt, an aid bag and a ruck are bags too', o.grids.map(g => g.at).join() === 'worn,belt,pockets,aidbag,pack', o.grids.map(g => g.at).join());
  check('medicine is in the aid bag, food and the radio in the ruck', at('meds') === 'aidbag' && at('food') === 'pack' && at('rad') === 'pack');
  check('their first radio is the one that listens to them', o.put.find(q => q.k === 'rad').as === 'scanner');
  const p = P(t.people[0]);
  F.loot = b;
  const no = L.bodyTake(t, p, b, 'rad');
  check('and is carried as that', no === null && t.bag.scanner === 1 && !b.kit.rad, JSON.stringify([no, t.bag, b.kit.rad]));
  const was = p.worn.head || null;
  check('a helmet goes straight on', L.bodyWear(t, p, b, 'helmet', 'head') === null && p.worn.head === 'helmet' && !b.kit.helmet, String(was));
  // a fight shuts it
  const hot = F.hot;
  F.hot = () => true;
  run(0.1);
  F.hot = hot;
  check('shooting shuts it', !F.loot);
}
// ---- The automatic player still strips them all ----
{
  scene({ ak: 1, ammo: 2, food: 1 });
  F.strip = true;
  run(L.FIELD.strip + 3);
  check('everyone through the bodies at once, as before', b.empty && !F.strip && t.carry.ammo > 0, [b.empty, F.strip, t.carry.ammo, b.look].join());
}
// ---- A desk or a shelf: what a search finds waits in it ----
{
  scene({});
  F.bodies = [];
  L.S.choose = true;
  const h = L.HOUSES.find(o => o.b.kind === 'store'),
    m = F.men[0],
    p = P(m.id);
  G.stock.STORE = { food: 9, batt: 3, ammo: 2 };
  L.openHouse(h);
  L.syncHouses();
  const s = h.spots[0],
    at = 's' + s.k;
  Object.assign(m, { x: s.stand.x, y: s.stand.y });
  Object.assign(t, { x: m.x, y: m.y });
  run(0.1);
  check('inside the store', L.houseAt(m) === h);
  const q = L.handsNear().find(o => o.spot === s);
  check('the thing says to hold F', !!q && /\(hold F\)/.test(q.label), q && q.label);
  const had = JSON.stringify([t.bag, t.carry]);
  F.tend = true;
  L.handsDo('spot');
  run(1);
  F.tend = false;
  run(0.2);
  check('letting go of E stops the search', !F.deed && !F.loot && L.spotsLeft(h).includes(s));
  // searched until something is found, so that chance does not decide the test
  let n = 0;
  F.tend = true;
  for (const o of h.spots) {
    Object.assign(m, { x: o.stand.x, y: o.stand.y });
    run(0.1);
    if (!L.handsNear().some(i => i.spot === o)) continue;
    L.handsDo('spot');
    if (F.deed) F.deed.spot = o;
    run(4);
    n++;
    if (F.loot) break;
  }
  check('held to the end, what it holds is laid out', !!F.loot && F.loot.house === h, `after ${n}`);
  check('and nothing was taken by itself', JSON.stringify([t.bag, t.carry]) === had && Object.values(G.stock.STORE).reduce((a, b) => a + b) === 14);
  const o = L.bodyLayout(F.loot, p),
    one = o.put[0];
  check(
    'the thing that was searched is one bag, standing open',
    o.grids.length === 1 && F.loot.open[o.grids[0].at] === true && o.put.length > 0,
    o.grids.map(g => g.name).join(),
  );
  const stock0 = G.stock.STORE[one.k],
    c0 = t.carry[one.as] || 0;
  check('one thing is taken', L.bodyTake(t, p, F.loot, one.k, null, one.at) === null && (t.carry[one.as] || 0) === c0 + 1);
  check('and the place has one less', G.stock.STORE[one.k] === stock0 - 1);
  const rest = L.houseLeft(h);
  // the others can go on searching, and what is left stays where it is
  const m0 = { x: m.x, y: m.y };
  m.x += 400;
  m.y += 400;
  said = [];
  run(0.3);
  check('leaving the building shuts it', !F.loot);
  check(
    'the report says what was taken and what was left',
    /Searched .*Took 1 .*/.test(t.obs.map(e => e.text).join(' ')) && (!Object.keys(rest).length || /Left there: /.test(t.obs.map(e => e.text).join(' '))),
    t.obs.map(e => e.text).pop(),
  );
  Object.assign(m, m0);
  run(0.1);
  if (Object.keys(rest).length) {
    const again = L.handsNear().find(i => i.spot && /again/.test(i.label));
    check(
      'what was left can be gone through again',
      !!again,
      L.handsNear()
        .map(i => i.label)
        .join('; '),
    );
    L.handsDo('spot');
    run(L.HANDS.body.again + 0.3);
    check('and opens quickly', !!F.loot && JSON.stringify(L.houseLeft(h)) === JSON.stringify(rest));
    // the place is emptied by others meanwhile
    for (const k in G.stock.STORE) G.stock.STORE[k] = 0;
    check('a place that was emptied meanwhile has nothing in its drawers', !L.houseSpots(h).length && !L.bodyLayout(F.loot, p).put.length);
  }
  // one of yours laid down
  G.stock.STORE = { food: 0, batt: 0, ammo: 0 };
  t.bag.nade = 1;
  const mine = L.layout(t).on[p.id].put.find(i => i.k === 'nade');
  if (!F.loot) F.loot = h.loot;
  check('one of yours can be left in it', L.bodyLeave(t, p, F.loot, mine) === null && !t.bag.nade && L.houseLeft(h).nade === 1);
  L.S.choose = false;
}
{
  const all = L.haulText({ rad: 1, ammo: 2, meds: 1, food: 3, batt: 2, parts: 2, rope: 1 });
  check('everything taken has a name', /2 spare parts/.test(all) && !/undefined/.test(all), all);
}
console.log(bad ? `${bad} FAILED` : 'all ok');
process.exit(bad ? 1 : 0);
