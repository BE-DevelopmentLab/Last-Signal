// Knives, suppressors and bows, without a screen: who notices, who is missed, and what people carry. node quiet.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,step,group,teamOf,P,F,FIELD,QUIET,WEAPONS,AMMO,fEnter,fStep,fLeave,shoot,lead,handsNear,handsDo,tackleOdds,tackleNear,hackOdds,giveSecond,giveWeapon,fitCan,changeWeapon,build,topUp,strike,flown,pathAt,fitGame,shedGear,armUp,noiseOf,takeKit,newKit,woodAt,riverD,brushAt,isWary,ROADS,ensureFoes,clearLine,atCamp}})()`,
);
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const { F, P, QUIET } = L;
let G, t, said;
const open = L.ROADS.flat().find(o => [0, 60, 120].every(d => L.woodAt(o.x + d, o.y) < 0.1 && L.woodAt(o.x, o.y + d) < 0.1) && L.riverD(o.x, o.y) > 250);
// One of ours at a spot in the open, and a patrol of n standing around, all looking the same way (heading 0, toward +y)
function scene(who, n, spots) {
  G = L.newGame(7);
  t = L.teamOf(who);
  G.t = 13 * 60;
  said = [];
  for (const p of G.patrols) Object.assign(p, { x: 100, y: 100, path: [], mode: 'rest', until: 1e9, truck: false, dog: 0 });
  Object.assign(t, { x: open.x, y: open.y });
  L.fEnter(t);
  F.say = s => said.push(s);
  F.rule = 'stealth';
  t.drive = { x: 0, y: 0, gait: 'hidden' };
  const p = Object.assign(G.patrols[0], { x: open.x + spots[0][0], y: open.y + spots[0][1], n, roles: Array(n).fill('rifle'), army: 'coalition' });
  t.grace = 0;
  L.ensureFoes(p);
  const A = F.foes.filter(f => f.p === p.id);
  A.forEach((f, i) => Object.assign(f, { x: open.x + spots[i][0], y: open.y + spots[i][1], h: spots[i][2] || 0, seen: true, chk: 9 }));
  return { p, A, m: F.men[0] };
}
// steps with the soldiers rooted where they are, unless they are free to act
const run = (s, A = [], root = true) => {
  const at = A.map(f => ({ x: f.x, y: f.y, h: f.h }));
  for (let i = 0; i < s * 30 && F.t; i++) {
    L.fStep(1 / 30);
    if (root) A.forEach((f, k) => !f.dead && Object.assign(f, at[k], { v: 0, look: null }));
  }
};
const hold = (m, f) => ({ aim: 'head', far: Math.hypot(f.x - m.x, f.y - m.y), spread: 0 });
const aimAt = (m, f) => Math.atan2(f.x - m.x, f.y - m.y);

// ---- The knife ----
{
  const { p, A } = scene('BRAD', 1, [[0, 6]]);
  check('someone behind an unaware soldier can kill quietly', L.handsNear()[0]?.do === 'knife');
  L.handsDo('knife');
  run(0.5, A);
  check('it takes a moment', !A[0].dead);
  run(1, A);
  check('and then the soldier is down with no fight', A[0].dead && !F.hot());
  check('a patrol with nobody left is replaced later', p.out > G.t && !F.foes.some(f => f.p === p.id));
}
{
  const { A } = scene('BRAD', 1, [[0, 6, Math.PI]]);
  check('not from the front', !L.handsNear().some(q => q.do === 'knife'));
  A[0].h = 0;
  t.drive.x = 1;
  L.handsDo('knife');
  run(0.2, A);
  check('and not while walking', !F.deed);
}
{
  const { p, A } = scene('BRAD', 3, [
    [0, 6],
    [95, 6],
    [0, 100],
  ]);
  L.handsDo('knife');
  run(1.6, A);
  check('others who look away and stand off notice nothing', A[0].dead && !F.hot() && p.n === 2, said.join(' / '));
  run(QUIET.missed[1] + 1, A.slice(1));
  check('but they miss whoever is gone, and go to look', said.some(s => /missing/.test(s)) || F.hot());
}
{
  const { A } = scene('BRAD', 2, [
    [0, 6],
    [8, 10],
  ]);
  check('the player is told that someone beside will notice', /will notice/.test(L.handsNear()[0].label), L.handsNear()[0].label);
  L.handsDo('knife');
  run(1.6, A);
  check('someone right beside hears it', A[0].dead && F.hot());
}
{
  const { A } = scene('BRAD', 2, [
    [0, 6],
    [0, 70, Math.PI],
  ]);
  A[1].tg = null;
  L.handsDo('knife');
  run(1.6, A);
  check('someone who looks that way sees it', A[0].dead && F.hot());
}

// ---- Shots ----
const shotTest = (set, n = 1) => {
  const { p, A, m } = scene('EMILY', n, [
    [0, 60],
    [45, 140],
  ]);
  const q = P('emily');
  set(q);
  m.mag = 15;
  A[0].bleed = 0;
  let k = 0;
  while (!A[0].dead && k++ < 6 && !F.hot()) {
    m.cd = m.rel = 0;
    m.mag = 15;
    A[0].hp = 1; // any hit is enough: this is about the noise
    A[0].ar = 0;
    L.shoot(m, aimAt(m, A[0]), null, { ...hold(m, A[0]), aim: 'chest' });
  }
  return { p, A, m, hot: F.hot(), dead: A[0].dead };
};
check('a pistol shot starts a fight', shotTest(() => {}).hot);
{
  const r = shotTest(q => (q.can = 1), 2);
  check('with a suppressor, those further off do not know', r.dead && !r.hot, said.join(' / '));
}
{
  const r = shotTest(q => Object.assign(q, { weapon: 'bow', ammo: 12 }), 2);
  check('nor with a bow', r.dead && !r.hot, said.join(' / '));
  check('which uses an arrow', P('emily').ammo < 12);
}
{
  const { A, m } = scene('DEREK', 1, [[0, 60]]);
  P('derek').can = 1;
  A[0].ar = 100;
  L.shoot(m, aimAt(m, A[0]) + 0.3, null, hold(m, A[0]));
  check('a suppressed rifle is still heard close by', F.hot());
}
{
  const { p, A, m } = scene('EMILY', 1, [[0, 70]]);
  Object.assign(P('emily'), { weapon: 'bow', ammo: 6 });
  m.mag = 1;
  L.shoot(m, aimAt(m, A[0]) + 0.12, null, hold(m, A[0]));
  const s = F.shots[F.shots.length - 1];
  Object.assign(s, { x1: A[0].x + 10, y1: A[0].y });
  run(0.1);
  check('an arrow that misses far off is not noticed, and nobody fights', !F.hot() && !A[0].dead, `${p.note}`);
  F.arrows = [{ x: m.x + 2, y: m.y, z: null, h: 0 }];
  const had = P('emily').ammo;
  run(0.1);
  check('a whole arrow can be picked up', P('emily').ammo === had + 1 && !F.arrows.length);
}
{
  const { p, A } = scene('BRAD', 2, [
    [0, 90],
    [30, 90],
  ]);
  F.bodies.push({ x: open.x + 10, y: open.y + 110, h: 0, foe: true, quiet: true, kit: {}, look: 0 });
  run(1, A);
  check('a patrol that walks up to a body finds it', F.bodies[0].found && p.keen > F.s, `${L.brushAt(open.x + 10, open.y + 110)}`);
  L.fLeave();
  check('nothing of this is left in the saved game', !('keen' in p) && !('lure' in p));
}

// ---- What an arrow does ----
{
  const v = L.flown('arrow', 40).v;
  check('a plate stops an arrow', L.strike('arrow', v, 0.08, 1.2, { vest: { lv: 4, left: 1 } }).stopped);
  check('soft armor does not', !L.strike('arrow', v, 0.08, 1.2, { vest: { lv: 2, left: 1 } }).stopped);
  const r = L.strike('arrow', v, 0.08, 1.2, { side: true });
  check('in the chest it is worse than a pistol round', r.dmg > L.strike('p9', L.flown('p9', 40).v, 0.08, 1.2, { side: true }).dmg, r.dmg.toFixed(0));
  check('it drops fast', L.pathAt('arrow', 80) < -2 && Math.abs(L.pathAt('arrow', 30)) < 0.05, `${L.pathAt('arrow', 80).toFixed(1)} m at 80`);
}

// ---- Gear ----
G = L.newGame(5);
t = L.teamOf('BRAD');
const brad = P('brad'),
  gear = G.camp.gear;
check('the camp starts with a bow and arrows', gear.bow === 1 && gear.arrows === 3);
const ammo = G.camp.ammo;
check('a bow can be a second weapon', L.giveSecond(t, brad, 'bow') === null && brad.second.ammo === 12 && gear.bow === 0 && gear.arrows === 1);
check('and takes no bullets', G.camp.ammo === ammo);
check('nobody gets one that is not there', !!L.giveSecond(L.teamOf('DEREK'), P('derek'), 'bow'));
check('no suppressor, no fitting', !!L.fitCan(t, brad, true) && !brad.can);
gear.canr = 1;
L.fitCan(t, brad, true);
check('a rifle suppressor fits', brad.can === 1 && gear.canr === 0 && L.noiseOf(brad) === QUIET.canr.far);
gear.shotgun = 1;
L.giveWeapon(t, brad, 'shotgun');
check('it comes off when the weapon goes back', !brad.can && gear.canr === 1);
L.giveWeapon(t, brad, 'ar15');
L.fEnter(t);
L.changeWeapon(F.men[0]);
check('N takes the bow in hand', brad.weapon === 'bow' && brad.second.weapon === 'ar15');
for (let i = 0; i < 60; i++) L.fStep(1 / 30);
check('with an arrow on the string', F.men[0].mag === 1);
L.fLeave();
check('back on the map the rifle is in hand again', brad.weapon === 'ar15' && brad.second.weapon === 'bow');
L.giveSecond(t, brad, '');
check('and the bow goes back with its arrows', gear.bow === 1 && gear.arrows === 3 && !brad.second);
G.camp.parts = 9;
L.build('canp');
for (let i = 0; i < 400; i++) L.step(0.5);
check('the workshop makes a pistol suppressor', gear.canp === 1);
{
  L.giveSecond(t, brad, 'bow');
  gear.canr = 1;
  L.fitCan(t, brad, true);
  t.x += 900;
  t.away = true;
  L.shedGear(t);
  check('everything is hidden', brad.weapon === 'none' && !brad.second && !brad.can);
  L.armUp(t);
  check('and taken back', brad.weapon === 'ar15' && brad.second.weapon === 'bow' && brad.can === 1);
}
// ---- From the front, with bare hands ----
const luck = (v, f) => {
  const r = Math.random;
  Math.random = () => v;
  try {
    return f();
  } finally {
    Math.random = r;
  }
};
{
  const { p, A, m } = scene('BRAD', 1, [[0, 6, Math.PI]]);
  const q = L.handsNear().find(o => o.do === 'tackle');
  check('a soldier who faces you can be taken down by hand', !!q && !L.handsNear().some(o => o.do === 'knife'), q && q.label);
  luck(0.01, () => L.handsDo('tackle'));
  run(0.8, A);
  check('it takes a moment, and neither of them shoots meanwhile', !A[0].dead && F.deed && m.cd > 0 && A[0].cd > 0);
  run(1.2, A);
  const c = F.caught[0];
  check('then the soldier lies there disarmed, a prisoner', !!c && c.down && !!c.kit && !F.foes.some(f => !f.dead) && !F.deed, said.slice(-1)[0]);
  check(
    'who can be searched',
    L.handsNear().some(o => o.do === 'frisk'),
  );
  check('and whose patrol is one short', p.n === 0 || p.out > G.t);
  check('nobody was killed, and nobody else heard', !F.hot() && F.taken === 1);
}
{
  const { A, m } = scene('BRAD', 1, [[0, 6, Math.PI]]);
  const hp = m.hp;
  luck(0.99, () => L.handsDo('tackle'));
  run(0.5, A);
  check('when it fails they hold on for a moment', !!F.deed && m.hp === hp);
  run(0.8, A);
  check('then the soldier tears loose and strikes', !F.deed && !A[0].dead && m.hp === hp - QUIET.tackle.blow && !F.caught.length, said.slice(-1)[0]);
  check('you are thrown back and cannot shoot at once', m.cd > 0.5 && Math.hypot(m.x - A[0].x, m.y - A[0].y) > 6);
  check('and the fight is on', F.hot());
}
{
  const { A, m } = scene('BRAD', 2, [
    [0, 6, Math.PI],
    [30, 20, 0],
  ]);
  luck(0.01, () => L.handsDo('tackle'));
  check('another soldier close by hears the struggle at once', F.hot());
  run(2, A);
  check(
    'but it still ends with a prisoner, unless they shoot you first',
    F.caught.length === 1 || m.hp < 100,
    `${F.caught.length} taken, ${Math.round(m.hp)} hp`,
  );
}
{
  const { A, m } = scene('RACHEL', 1, [[0, 6, Math.PI]]);
  const base = L.tackleOdds(m, A[0]);
  A[0].rel = 1;
  const busy = L.tackleOdds(m, A[0]);
  A[0].rel = 0;
  m.hp = 40;
  const hurt = L.tackleOdds(m, A[0]);
  check(
    'it is an even chance, better against someone reloading, worse when you are hurt',
    base === QUIET.tackle.odds && busy > base && hurt < base,
    [base, busy, hurt].join(' '),
  );
  m.hp = 100;
  Object.assign(A[0], { x: m.x, y: m.y + 25 });
  check('not from further off than an arm reaches', !L.tackleNear(m).length);
}
{
  const { A, m } = scene('DEREK', 1, [[0, 6, Math.PI]]);
  check('a scout is better at it', L.tackleOdds(m, A[0]) > QUIET.tackle.odds);
}
{
  const g = JSON.parse(JSON.stringify(L.newGame(5)));
  delete g.quiet;
  for (const k of ['bow', 'arrows', 'canr', 'canp']) delete g.camp.gear[k];
  for (const p of g.people) delete p.can;
  L.fitGame(g);
  check('an older game gets the bow too', g.camp.gear.bow === 1 && g.camp.gear.canp === 0 && g.people[0].can === 0);
}
// ---- From the front, with a hatchet or an axe ----
{
  const { A } = scene('BRAD', 1, [[0, 6, Math.PI]]);
  check('without a blade in the pack there is nothing to strike with', !L.handsNear().some(o => o.do === 'hack'));
  check('a new game has a hatchet and an axe at home', G.camp.gear.hatchet === 1 && G.camp.gear.fellaxe === 1);
  F.t.bag.hatchet = 1;
  const q = L.handsNear().find(o => o.do === 'hack');
  check('with a hatchet a soldier who faces you can be struck', !!q && /hatchet/.test(q.label) && L.handsNear().some(o => o.do === 'tackle'), q && q.label);
  luck(0.01, () => L.handsDo('hack'));
  run(0.4, A);
  check('the swing takes a moment', !A[0].dead && !!F.deed);
  run(0.8, A);
  check('and it kills: a body, no prisoner', A[0].dead && F.bodies.length === 1 && !F.caught.length && !F.deed);
  check('nobody else heard', !F.hot());
}
{
  const { A, m } = scene('BRAD', 1, [[0, 6, Math.PI]]);
  F.t.bag.fellaxe = 1;
  const hp = m.hp;
  check('the axe is offered when there is no hatchet', /axe/.test(L.handsNear().find(o => o.do === 'hack').label));
  luck(0.99, () => L.handsDo('hack'));
  run(1.2, A);
  check('a blow that is caught costs you as a failed takedown does', !F.deed && !A[0].dead && m.hp === hp - QUIET.tackle.blow && F.hot(), said.slice(-1)[0]);
}
{
  const { A, m } = scene('RACHEL', 1, [[0, 6, Math.PI]]);
  F.t.bag.hatchet = 1;
  const bare = L.tackleOdds(m, A[0]),
    h = L.hackOdds(m, A[0], 'hatchet'),
    x = L.hackOdds(m, A[0], 'fellaxe');
  check('a blade is surer than bare hands, the axe surest and slowest', h > bare && x > h && QUIET.fellaxe.secs > QUIET.hatchet.secs, [bare, h, x].join());
  A[0].h = 0;
  check('from behind it is still the knife', !L.handsNear().some(o => o.do === 'hack') || L.handsNear()[0].do === 'knife');
}
{
  const g = JSON.parse(JSON.stringify(L.newGame(5)));
  delete g.blades;
  delete g.camp.gear.hatchet;
  delete g.camp.gear.fellaxe;
  L.fitGame(g);
  check('an older game gets a hatchet and an axe', g.camp.gear.hatchet === 1 && g.camp.gear.fellaxe === 1);
}
process.exit(bad ? 1 : 0);
