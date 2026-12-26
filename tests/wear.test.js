// Gear that anyone can wear: where it is, who carries it, what it does, and games saved before it was shared. node wear.test.js
const L = require('./load.js')(
  ['data.js', 'english.js', 'world.js', 'solver.js', 'ballistics.js', 'sim.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,step,order,teamOf,P,PLACE,unload,fitWear,fitKit,wearIt,wornIn,wornBest,hideBy,hideOf,exposure,wearHints,wornLook,setSnow:n=>Object.assign(weather(),{lie:n,crest:n}),
  newKit,takeKit,giveVest,roomOn,wornPounds,loadOf,capOf,handy,leaveWorn,strike,flown,drop,hasRoom,poundsOf,WEARS,WEAR_AT,WEAR_SLOTS,GEAR,LOOT,CARRY,TROOPS,get F(){return F}}})()`,
);
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const copy = o => JSON.parse(JSON.stringify(o));
{
  const G = L.newGame(6),
    out = k => Object.values(G.stock).reduce((s, q) => s + (q[k] || 0), 0),
    t = L.teamOf('BRAD'),
    brad = L.P('brad');
  check(
    'everyone starts in their own clothes',
    G.people.every(p => !Object.keys(p.worn).length),
  );
  check('two ghillie suits and three leaf hoods wait in the valley', out('ghillie') === 2 && out('leafhood') === 3, `${out('ghillie')}, ${out('leafhood')}`);
  check(
    'every kind of gear is out there or on the enemy',
    Object.keys(L.WEARS).every(k => out(k) || JSON.stringify(L.LOOT.worn).includes(k)),
  );
  check('the Kit screen says where to look', L.wearHints().includes('ghillie'));
  check('nobody can wear what is not found', !!L.wearIt(t, brad, 'suit', 'recon') && !L.wornIn(brad, 'suit'));
  const { x, y } = L.PLACE.CONVOY;
  L.order(t, { kind: 'scavenge', x, y });
  for (const q of G.patrols) Object.assign(q, { out: 1e9, x: -9000, y: -9000 });
  for (let i = 0; i < 1500 && G.stock.CONVOY.recon; i++) L.step(1);
  check('searching the convoy finds the recon suit, a leaf hood and a helmet', t.bag.recon === 1 && t.bag.leafhood === 1 && t.bag.helmet === 1);
  check('whoever has it with them can put it on there', !L.wearIt(t, brad, 'suit', 'recon') && brad.worn.suit === 'recon' && !t.bag.recon);
  L.wearIt(t, brad, 'suit', null);
  check('and take it off again', !brad.worn.suit && t.bag.recon === 1);
  Object.assign(t, { x: G.camp.x, y: G.camp.y, tasks: [], path: [], away: false });
  L.unload(t);
  check('and it stops being something to look for', !L.wearHints().includes('recon'));
  const c = G.camp.gear;
  for (const p of G.people) {
    const q = L.teamOf(p.id.toUpperCase());
    check(`${p.id} can wear it at camp`, !L.wearIt(q, p, 'suit', 'recon') && p.worn.suit === 'recon' && c.recon === 0);
    L.wearIt(q, p, 'suit', '');
  }
  check('one suit is one suit', c.recon === 1 && !!L.wearIt(t, brad, 'head', 'recon'));

  // what each does
  const T = L.teamOf('DEREK'),
    derek = L.P('derek');
  for (const k in L.WEARS) c[k] = 2;
  const see = (...w) => {
    derek.worn = {};
    for (const k of w) derek.worn[L.WEARS[k].slot] = k;
    return [L.hideBy(derek, true), L.hideBy(derek, false)].map(v => +v.toFixed(2));
  };
  const [bare, hood, recon, both, ghillie, more, blue] = [
    see(),
    see('leafhood'),
    see('recon'),
    see('recon', 'leafhood'),
    see('ghillie'),
    see('ghillie', 'leafhood'),
    see('unhelmet'),
  ];
  check(
    'leaves hide, both together hide better, and a ghillie suit hides best',
    bare[0] === 1 && hood[0] < 1 && both[0] < hood[0] && both[0] < recon[0] && ghillie[0] < both[0],
    JSON.stringify({ hood, recon, both, ghillie }),
  );
  check('a hood adds nothing to a ghillie suit', more[0] === ghillie[0]);
  check('a blue helmet is easier to see', blue[0] > 1);
  see('ghillie');
  L.setSnow(1);
  check('dead leaves hide nobody in deep snow', L.hideBy(derek, true, false, T) > 0.95, `${L.hideBy(derek, true, false, T)}`);
  L.setSnow(0);
  see();
  const e0 = L.exposure(T);
  see('ghillie');
  check('it counts on the map too', L.exposure(T) < e0 * 0.9);
  see();
  const room = L.roomOn(derek),
    lb = L.wornPounds(derek);
  L.wearIt(T, derek, 'belt', 'dutybelt');
  check('a duty belt gives a space and weighs something', L.roomOn(derek) === room + 1 && L.wornPounds(derek) === lb + 2);
  L.wearIt(T, derek, 'suit', 'patrol');
  check('patrol gear gives two more', L.roomOn(derek) === room + 3);
  const slow = L.handy('emily');
  L.P('emily').worn.suit = 'mechgear';
  check('mechanic’s gear is quicker on anyone', L.handy('emily') < slow);
  L.P('emily').worn = { suit: 'medgear', belt: 'aidbag' };
  check('and medic’s gear', L.wornBest([L.P('emily')], 'aid') === 1.5);

  // helmets
  const v = id => L.flown(id, 25).v;
  check('a helmet stops a pistol round', !L.strike('p9', v('p9'), 0, 1.6, { helm: true }).fatal && L.strike('p9', v('p9'), 0, 1.6).fatal);
  check('but no rifle round', L.strike('r308', v('r308'), 0, 1.6, { helm: true }).fatal);

  // police vests
  c.soft = c.vest = 1;
  L.giveVest(t, brad, 'soft');
  check('a soft vest is level II and has no pouches', brad.lv === 2 && L.roomOn(brad) === L.CARRY.pockets + L.CARRY.ruck);
  L.giveVest(t, brad, 'vest');
  check('and is handed back for plates', brad.lv === 4 && c.soft === 1 && c.vest === 0);

  // what they leave behind
  const kits = (role, army) => Array.from({ length: 300 }, () => L.newKit(role, army, 100)),
    share = (role, army, k) => kits(role, army).filter(q => q[k]).length / 300;
  check('marksmen wear leaf hoods', share('marksman', 'coalition', 'leafhood') > 0.4);
  check(
    'soldiers have helmets, peacekeepers blue ones',
    share('rifle', 'coalition', 'helmet') > 0.15 && share('rifle', 'un', 'unhelmet') > 0.3 && !share('rifle', 'un', 'helmet'),
  );
  check('squad leaders and peacekeepers have night vision', share('leader', 'coalition', 'nvg') > 0.1 && share('leader', 'un', 'nvg') > 0.3);
  check('police have duty belts and soft vests', share('rifle', 'police', 'dutybelt') > 0.4);
  const haul = {};
  Object.assign(t.carry, { food: 0, ammo: 0 });
  L.takeKit(t, { ...L.newKit('rifle', 'police', 100), dutybelt: 1, ammo: 0, food: 0, meds: 0 }, brad, haul);
  check('a search of a body takes them', haul.dutybelt === 1 && haul.soft === 1 && t.bag.dutybelt === 1 && t.bag.soft === 1, JSON.stringify(haul));

  // when someone dies, the others bring it away
  const jake = L.P('jake');
  jake.worn = { suit: 'ghillie' };
  t.people.push('jake');
  L.teamOf('JAKE').people = [];
  const n = t.bag.ghillie || 0;
  L.drop(t, jake, 'gone');
  check('a friend’s gear is brought away when they die', t.bag.ghillie === n + 1 && !jake.worn.suit);
}
{
  // games saved when each set fitted only one person
  const old = (suits, f = () => {}) => {
    const g = copy(L.newGame(9));
    delete g.wear;
    for (const id in g.stock) for (const k in L.WEARS) delete g.stock[id][k];
    for (const k in L.WEARS) delete g.camp.gear[k];
    for (const p of g.people) delete p.worn;
    if (suits) g.suits = suits;
    f(g);
    L.fitKit(g);
    L.fitWear(g);
    return g;
  };
  const p = (g, id) => g.people.find(q => q.id === id),
    g = old({ derek: 'on', emily: 'camp', brad: 'SCHOOL', jake: '@rachel', amanda: 'TOWER', rachel: '@nobody' }, g => (p(g, 'derek').suit = true));
  check(
    'what was worn is still worn',
    JSON.stringify(p(g, 'derek').worn) === '{"suit":"recon","over":"leafhood","head":"helmet"}' && !('suit' in p(g, 'derek')),
  );
  check('what was at camp is still there', g.camp.gear.medgear === 1 && g.camp.gear.helmet === 1);
  check('what was carried is still carried', g.teams.find(t => t.people.includes('rachel')).bag.mechgear === 1);
  check('what was not found is still where it was', g.stock.SCHOOL.patrol === 1 && g.stock.TOWER.mapgear === 1 && g.stock.HAMSHACK.radiogear === 1);
  check('and the new finds are out there', g.stock.ORCHARD.ghillie + g.stock.SAWMILL.ghillie === 2 && !g.suits);
  const again = JSON.stringify(g);
  L.fitWear(g);
  check('loading it twice changes nothing', JSON.stringify(g) === again);
  const off = old({ derek: 'on', emily: 'STATION', brad: 'SCHOOL', jake: 'GARAGE', amanda: 'TOWER', rachel: 'HAMSHACK' }, g =>
    Object.assign(p(g, 'derek'), { suit: true, veil: false }),
  );
  check('a hood that was off waits at camp', !p(off, 'derek').worn.over && off.camp.gear.leafhood === 1);
  const first = old(null);
  check(
    'in an even older game all of it is at camp',
    ['recon', 'patrol', 'medgear', 'mechgear', 'mapgear', 'radiogear'].every(k => first.camp.gear[k] === 1),
  );
}
process.exit(bad ? 1 : 0);
