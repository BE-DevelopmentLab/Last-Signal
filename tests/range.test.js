// The firing range, without a screen: every weapon fires, the targets behave, and the game comes back untouched. node range.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,step,get G(){return G},P,F,RANGE,GUNS,WEAPONS,AMMO,SOLIDS,fEnter,syncHouses,fStep,fLeave,lead,rangeEnter,rangeStart,rangeLeave,takeGun,wearLevel,turnTargets,fitRangeCan,wipe,groupOf,hAt,woodAt,brushAt,pathAt,LIFE,AIM,handsDo,blow,dist,footAt,gunUp}})()`,
);
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const { F, P, RANGE } = L;
const land = () => JSON.stringify([500, 2000, 9400, 9000].flatMap(x => [900, 5000, 9200].map(y => [L.hAt(x, y), L.woodAt(x, y), L.brushAt(x, y)])));
const real = L.newGame(7);
L.step(0.5);
L.syncHouses(); // the cabin is always open
const before = JSON.stringify(real),
  ground = land(),
  walls = L.SOLIDS.length,
  guns = Object.keys(L.GUNS).join();
F.say = () => {};
L.rangeEnter();
L.fEnter(L.G.teams[0]);
F.rule = 'stealth';
L.rangeStart();
const m = L.lead();
// Aims so that the round, with its drop, meets the middle of what is there, and fires n shots without spread
const shootAt = (o, z, n) => {
  const g = L.GUNS[P(m.id).weapon],
    far = L.dist(m, o),
    keep = g.spread,
    z0 = L.footAt(m) + L.gunUp(m);
  g.spread = 0;
  for (let i = 0; i < n; i++) {
    Object.assign(m, { cd: 0, rel: 0, mag: g.mag, kick: 0 });
    F.aim = { x: o.x, y: o.y, z: L.hAt(o.x, o.y) + (z - L.pathAt(g.ammo, far)) * L.LIFE };
    F.trigger = true;
    F.held = false;
    L.fStep(1 / 60);
    F.trigger = false;
  }
  g.spread = keep;
  return F.range.last;
};
const man = d => F.foes.find(f => f.name === 'Soldier' && Math.round(RANGE.at.y - f.y) === d),
  paper = d => F.range.papers.find(q => q.d === d),
  behind = s => F.foes.find(f => f.name.endsWith(s));

check(
  'all weapons are there, the tripod guns too',
  RANGE.list.length === Object.keys(L.WEAPONS).length - 1 && RANGE.list.every(w => L.GUNS[w] && L.WEAPONS[w]),
);
for (const w of RANGE.list) {
  L.takeGun(w);
  L.wipe();
  const k = shootAt(paper(50), L.AIM.chest, 1),
    g = L.groupOf(paper(50));
  check(`${w} hits the paper at 50 m`, k.kind === 'paper' && g && Math.abs(g.up) < 3 && Math.abs(g.right) < 3, k.kind + ' ' + (g && g.n));
}
L.takeGun('ar15');
L.wipe();
let k = shootAt(man(100), L.AIM.chest + 0.02, 1);
check('level IV stops 5.56', k.kind === 'man' && k.r.stopped && !man(100).dead, k.r && k.r.zone);
L.wearLevel(0);
check('without armor there is none', man(100).ar === 0);
k = shootAt(man(100), 1.6, 1);
check('a hit to the head puts the target down', k.r.fatal && man(100).dead);
for (let i = 0; i < 60 * (RANGE.up + 1); i++) L.fStep(1 / 60);
check('and it gets up again', !man(100).dead && man(100).hp === 100);
k = shootAt(man(50), 1, 1);
check('one in the stomach bleeds', k.r.zone === 'belly' && man(50).bleed > 0, k.r.zone);
let saw = false;
for (let i = 0; i < 60 * 200 && !saw; i++) {
  L.fStep(1 / 60);
  saw = man(50).dead;
}
check('and falls in the end', saw);
// cover
L.wearLevel(0);
const through = (w, s) => {
  L.takeGun(w);
  L.wipe();
  return shootAt(behind(s), 1.05, 1).kind === 'man';
};
check('a rifle goes through a wood wall', through('ak', 'wood wall'));
check('and not through brick or a small tree', !through('ak', 'brick wall') && !through('ak', 'small tree'));
check('.50 goes through the small tree and not the big one', through('m2', 'small tree') && !through('m2', 'big tree'));
check('car doors do not stop a rifle, the engine does', through('ar15', 'car doors') && !through('ar15', 'car engine'));
check('.50 goes through the engine', through('dshk', 'car engine'));
k = (L.takeGun('m2'), shootAt({ x: m.x, y: m.y - 550 }, 3, 1));
check('the bank stops everything', k.kind === 'miss' && k.d <= RANGE.end + 1 && k.what === 'A wall', k.d.toFixed(0));
// a charge
L.takeGun('pistol');
Object.assign(m, { x: man(50).x, y: man(50).y + 4 });
L.handsDo('charge');
for (let i = 0; i < 60 * 8; i++) L.fStep(1 / 60);
check('a charge can be placed', L.G.charges.length === 1);
Object.assign(m, RANGE.at, { y: RANGE.at.y + 20 });
L.fStep(1 / 60);
check('and set off', L.blow() === null && man(50).dead && F.booms.length === 1);
// ammunition, for a minute of automatic fire
L.takeGun('pkm');
const n0 = F.range.shots;
Object.assign(F.aim, { x: m.x, y: m.y - 300, z: 1e3 });
F.held = false;
F.trigger = true;
for (let i = 0; i < 60 * 60; i++) L.fStep(1 / 60);
F.trigger = false;
check('ammunition does not run out', F.range.shots - n0 > 300, F.range.shots - n0);
L.fLeave();
L.rangeLeave();
check('the game is exactly as it was', L.G === real && JSON.stringify(real) === before);
check('and so is the valley', land() === ground && L.SOLIDS.length === walls);
check('and the tripod guns are gone', Object.keys(L.GUNS).join() === guns);
process.exit(bad ? 1 : 0);
