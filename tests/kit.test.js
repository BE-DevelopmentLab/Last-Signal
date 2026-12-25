// Magazines, pockets, rucks, weight and pace, and picking the decoy up again, without a screen: node kit.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,step,order,group,split,teamOf,P,packOne,wearRuck,wearSuit,takeSuits,suitsAt,unload,fitKit,SUITS,burden,layout,stowed,roomOn,capOf,loadOf,giveWeapon,giveVest,pack,setKit,PLACE,carrierOf,atCamp,gunPer,magsOf,CARRY,WEAPONS}})()`,
);
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const G = L.newGame(5);
for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
Object.assign(G.camp, { food: 40, batt: 20, meds: 10, ammo: 40 });
const { CARRY, WEAPONS } = L,
  brad = L.P('brad'),
  t = L.teamOf('BRAD');

check(
  'a pistol magazine holds 15, an AR-15 magazine 30, a box of shells 20',
  WEAPONS.pistol.per === 15 && WEAPONS.ar15.per === 30 && WEAPONS.shotgun.per === 20,
);
check(
  'everyone starts with whole magazines or boxes',
  G.people.every(p => !L.gunPer(p) || p.ammo % L.gunPer(p) === 0),
);
let ammo = G.camp.ammo,
  had = brad.ammo;
L.packOne(t, brad, 'ammo', 1);
check('one more magazine is 30 rounds, and leaves the stores', brad.ammo === had + 30 && G.camp.ammo === ammo - 1);
L.packOne(t, brad, 'ammo', -1);
check('and goes back again', brad.ammo === had && G.camp.ammo === ammo);

const total = () => G.camp.ammo + G.people.reduce((s, p) => s + L.magsOf(p), 0),
  sum = total();
G.camp.gear.ak = 1;
L.giveWeapon(t, brad, 'ak');
check('a new gun does not make or lose ammo', total() === sum, `${total()} of ${sum}`);
L.giveWeapon(t, brad, 'ar15');

check('a ruck, pockets and no armor', L.roomOn(brad) === CARRY.ruck + CARRY.pockets);
const cap = L.capOf(t);
L.wearRuck(t, brad, false);
check('without a ruck only the pockets are left', L.capOf(t) === CARRY.pockets && G.camp.rucks === 1);
check('what no longer fits stays at camp', L.layout(t).on.brad.room >= 0);
L.wearRuck(t, brad, true);
check('and the ruck can be put on again', L.capOf(t) === cap && G.camp.rucks === 0);
check('nobody takes a second ruck', L.wearRuck(t, brad, true) === null && G.camp.rucks === 0);
G.camp.gear.vest = 1;
L.giveVest(t, brad, true);
check('armor has pouches', L.roomOn(brad) === CARRY.ruck + CARRY.pockets + CARRY.vest);

const light = L.burden(t);
for (let i = 0; i < 30; i++) L.packOne(t, brad, i % 2 ? 'ammo' : 'food', 1);
check('a full load slows them down', L.burden(t) < light && L.burden(t) >= 1 - CARRY.most, `${light.toFixed(2)} to ${L.burden(t).toFixed(2)}`);
check('and never more than fits', L.layout(t).on.brad.room >= 0);
const s = L.stowed(brad, L.layout(t).on.brad.has);
check('everything has a place', ![...s.pockets, ...s.vest, ...s.ruck].some(q => q.over), JSON.stringify(s));

// the decoy: out, used, and back
const derek = L.teamOf('DEREK');
G.camp.decoys = 1;
check('anyone at camp can fetch it', L.carrierOf([derek], 'decoy') === derek);
L.pack(derek, 'decoy', true);
const spot = { x: G.camp.x + 260, y: G.camp.y + 150 };
L.order(derek, [{ kind: 'decoy', ...spot }]);
const until = f => {
  for (let i = 0; i < 2000 && !f(); i++) L.step(0.5);
  return f();
};
check('it stands where it was put', until(() => G.decoys.length === 1) && Math.hypot(G.decoys[0].x - spot.x, G.decoys[0].y - spot.y) < 25);
const end = G.decoys[0].end;
for (let i = 0; i < 400; i++) L.step(0.5);
L.order(derek, [{ kind: 'takeup', ...spot, id: G.decoys[0].id }], { byRunner: true });
check('it can be taken up', until(() => !G.decoys.length) && derek.bag.decoy === 1);
const at = G.t;
L.order(derek, [{ kind: 'decoy', x: spot.x + 100, y: spot.y }], { byRunner: true });
check(
  'and put up again with what is left in its battery',
  until(() => G.decoys.length === 1) && G.decoys[0].end - G.t < end - at + 20,
  `${Math.round(G.decoys[0].end - G.t)} of ${Math.round(end - at)} minutes`,
);
{
  // the gear that waits for each of them
  const G = L.newGame(6),
    t = L.teamOf('BRAD');
  const scout = L.P('derek');
  check(
    'everyone starts in their own clothes, with their gear still to be found',
    G.people.every(p => !p.suit && G.suits[p.id] === L.SUITS[p.id].at && G.stock[G.suits[p.id]]),
  );
  L.wearSuit(L.teamOf('DEREK'), scout, true);
  check('nobody can wear what is not found', !scout.suit);
  const { x, y } = L.PLACE.CONVOY;
  L.order(t, { kind: 'scavenge', x, y });
  for (const q of G.patrols) Object.assign(q, { out: 1e9, x: -9000, y: -9000 });
  for (let i = 0; i < 1500 && G.suits.derek === 'CONVOY'; i++) L.step(1);
  check('searching the convoy finds the recon suit', G.suits.derek === '@brad');
  L.wearSuit(L.teamOf('DEREK'), scout, true);
  check('and it has to come home first', !scout.suit);
  Object.assign(t, { x: G.camp.x, y: G.camp.y, tasks: [], path: [], away: false });
  L.unload(t);
  L.wearSuit(L.teamOf('DEREK'), scout, true);
  check('then Derek can put it on at camp', scout.suit && G.suits.derek === 'on');
  L.wearSuit(L.teamOf('DEREK'), scout, false);
  check('and leave it there', !scout.suit && G.suits.derek === 'camp');
  {
    const old = JSON.parse(JSON.stringify(G));
    delete old.suits;
    L.fitKit(old);
    check(
      'in an older save it waits at camp',
      Object.values(old.suits).every(v => v === 'camp'),
    );
  }
}
process.exit(bad ? 1 : 0);
