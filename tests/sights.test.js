// What sits on each gun, the lever action, and which guns fire on while the trigger is held. No screen: node sights.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,P,F,G:()=>G,GUNS,FOE_GUNS,WEAPONS,GEAR,AMMO,CARRY,SCOPES,fEnter,fStep,fLeave,lead,rangeEnter,rangeStart,rangeLeave,takeGun,changeSight,teamOf,giveWeapon,giveSecond,changeWeapon,arm,sightOf,sightName,flipMode,autoOf,modeOf,volunteer,canFor}})()`,
);
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const { P, F, GUNS } = L,
  on = w => L.sightOf({ weapon: w });
check('the SVD and M110 have the 3-18', on('svd') === 'pr2' && on('m110') === 'pr2' && L.SCOPES.pr2.power[1] === 18);
check('the hunting rifle has the 2-10', on('rifle') === 'cmr' && L.SCOPES.cmr.power.join() === '2,10');
check(
  'the machine guns have iron sights',
  !['m249', 'rpk', 'pkm', 'dshk', 'm2'].some(w => (GUNS[w] || L.FOE_GUNS[w]).scope || (GUNS[w] || L.FOE_GUNS[w]).sights),
);
check('and so has the lever action', on('lever') === null && L.sightName({ weapon: 'lever' }) === 'iron sights');

const seen = { ar15: {}, m4: {} };
for (let s = 1; s <= 40; s++) {
  L.newGame(s);
  const k = L.sightOf(P('brad'));
  seen.ar15[k] = (seen.ar15[k] || 0) + 1;
  L.arm(P('derek'), 'm4');
  const j = L.sightOf(P('derek'));
  seen.m4[j] = (seen.m4[j] || 0) + 1;
}
const mixed = o => Object.keys(o).sort().join() === 'holo,pr1' && Math.min(...Object.values(o)) >= 8;
check('an AR-15 or M4 has a holographic sight or the 1-6, by chance', mixed(seen.ar15) && mixed(seen.m4), JSON.stringify(seen));

const g = L.newGame(5),
  brad = P('brad'),
  t = L.teamOf('BRAD'),
  first = L.sightOf(brad);
let same = true;
for (let i = 0; i < 12; i++) {
  g.camp.gear.ak = 1;
  L.giveWeapon(t, brad, 'ak');
  same = same && L.sightOf(brad) === null;
  L.giveWeapon(t, brad, 'ar15');
  same = same && L.sightOf(brad) === first;
}
check('a gun put back and taken again is the same gun', same && !g.sights.ar15.length);
g.camp.gear.pistol = 1;
L.giveSecond(t, brad, 'pistol');
L.fEnter(t);
const m = F.men.find(q => q.id === 'brad');
L.changeWeapon(m);
check('no sight on the pistol', L.sightOf(brad) === null);
L.changeWeapon(m);
check('and the rifle still has its own', L.sightOf(brad) === first);
L.fLeave();

const jake = P('jake');
check('Jake has the lever action and a box of .44 for it', jake.weapon === 'lever' && jake.ammo === 20 && L.AMMO[GUNS.lever.ammo].name === '.44 Magnum');
check('nothing screws onto it', !L.canFor('lever'));
check('armor has three pouches, each for one magazine', String(L.CARRY.vest) === '3,2' && String(L.CARRY.mag) === '1,2');

// a held trigger
L.rangeEnter();
L.fEnter(L.G().teams[0]);
L.rangeStart();
const held = w => {
  L.takeGun(w);
  F.trigger = false;
  L.fStep(1 / 60);
  const n = F.range.shots;
  Object.assign(L.lead(), { cd: 0, rel: 0 });
  Object.assign(F.aim, { x: L.lead().x, y: L.lead().y - 300, z: 1e3 });
  F.trigger = true;
  for (let i = 0; i < 60; i++) L.fStep(1 / 60);
  F.trigger = false;
  return F.range.shots - n;
};
check('an AR-15 fires once for each press', held('ar15') === 1);
check('an M4 fires on', held('m4') > 5 && L.modeOf(P(L.lead().id)) === 'full auto');
check('until it is set to semi', L.flipMode(L.lead()) && held('m4') === 1 && L.modeOf(P(L.lead().id)) === 'semi');
L.flipMode(L.lead());
check('and back', held('m4') > 5);
L.takeGun('ar15');
check('an AR-15 has no such switch', !L.flipMode(L.lead()));
const was = L.sightOf(P(L.lead().id));
check('on the range the sight can be changed', L.changeSight() && L.sightOf(P(L.lead().id)) !== was);
check('but not on a gun with only one', (L.takeGun('svd'), !L.changeSight()));
L.fLeave();
L.rangeLeave();
process.exit(bad ? 1 : 0);
