// Planned ambushes, without a screen: tripwires, timers, grenades, smoke and dragged bodies. node ambush.test.js
const fs = require('fs'),
  L = require('./load.js')(
    ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
    `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,step,teamOf,group,P,F,AMBUSH,CHARGE,BUILDS,GEAR,SOLIDS,FIELD,ROADS,PLACE,dist,fEnter,fStep,fLeave,handsNear,handsDo,throwIt,ensureFoes,alarm,clearLine,fitGame,woodAt,riverD,brushAt,pack,build,blow,trapsStep,setWire,startTrap,crosses,chaseOrder,exposure,loseChance,burst,toss,letGo,hidden,unload:typeof unload==='undefined'?null:unload,use(g){G=g}}})()`,
  );
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : note);
};
const { F, P, AMBUSH } = L;
let G, t, said;
const open = L.ROADS.flat().find(o => [0, 60, 120].every(d => L.woodAt(o.x + d, o.y) < 0.1 && L.woodAt(o.x, o.y + d) < 0.1) && L.riverD(o.x, o.y) > 250);
// chance: what Math.random gives, so that both ends of a gamble can be tried
const real = Math.random,
  chance = v => (Math.random = v == null ? real : () => v);
// Someone in the open, and a patrol of n standing at these spots (heading 0 is +y)
function scene(who, spots, bag = {}) {
  G = L.newGame(7);
  G.t = 13 * 60;
  G.law = [];
  const ts = who.map(L.teamOf);
  if (ts.length > 1) L.group(ts);
  t = ts[0];
  said = [];
  for (const p of G.patrols) Object.assign(p, { x: 100, y: 100, path: [], mode: 'rest', until: 1e9, truck: false, dog: 0 });
  Object.assign(t, { x: open.x, y: open.y });
  Object.assign(t.bag, bag);
  L.fEnter(t);
  F.say = s => said.push(s);
  F.rule = 'stealth';
  F.who = t.people[0];
  t.drive = { x: 0, y: 0, gait: 'hidden' };
  t.grace = 0;
  const n = spots.length;
  if (!n) return { A: [], m: F.men[0] };
  const p = Object.assign(G.patrols[0], { x: open.x + spots[0][0], y: open.y + spots[0][1], n, roles: Array(n).fill('rifle'), army: 'coalition' });
  L.ensureFoes(p);
  const A = F.foes.filter(f => f.p === p.id);
  A.forEach((f, i) => Object.assign(f, { x: open.x + spots[i][0], y: open.y + spots[i][1], h: spots[i][2] || 0, chk: 99, nade: 0 }));
  return { p, A, m: F.men[0] };
}
const run = (s, each) => {
    for (let i = 0; i < s * 30 && F.t; i++) {
      L.fStep(1 / 30);
      if (each) each(i / 30);
    }
  },
  root = A => {
    const at = A.map(f => ({ x: f.x, y: f.y, h: f.h }));
    return () => A.forEach((f, k) => !f.dead && Object.assign(f, at[k], { v: 0, chk: 9 }));
  },
  // soldiers led along a line, whatever they would do themselves
  march = (A, dx, dy, v = 13) => {
    const at = A.map(f => ({ x: f.x, y: f.y }));
    return s =>
      A.forEach((f, k) => {
        if (!f.dead) Object.assign(f, { x: at[k].x + dx * v * s, y: at[k].y + dy * v * s, v, chk: 9 });
      });
  };

// ---- Tripwires ----
{
  scene(['BRAD'], [], { trip: 1, nade: 1 });
  L.handsDo('wire');
  run(2);
  check('putting up a wire takes a while', G.charges.every(c => !c.how) && F.deed);
  run(6);
  const c = G.charges.find(q => q.how === 'wire');
  check('then it stands, and the wire and grenade are used', c && c.load === 'nade' && !t.bag.trip && !t.bag.nade);
  check('the group knows where it is', t.obs.some(e => e.kind === 'trap' && e.id === c.id) || (G.known.traps || []).some(q => q.id === c.id));
  t.drive = { x: 0, y: 1, gait: 'careful' };
  F.men[0].h = 0;
  run(5);
  check('your own people step over it', G.charges.includes(c));
  check('and T does not set it off', /No charge/.test(L.blow() || ''));
  t.drive.y = 0;
  Object.assign(F.men[0], { x: c.x, y: c.y });
  run(0.1);
  check(
    'it can be taken down',
    L.handsNear().some(q => q.do === 'lift' && /tripwire/.test(q.label)),
  );
  L.handsDo('lift');
  run(6);
  check('and everything is back in the pack', t.bag.trip === 1 && t.bag.nade === 1 && !G.charges.includes(c));
}
{
  scene(['BRAD'], [], { trip: 1 });
  L.handsDo('wire');
  check('a wire needs something on its end', !F.deed && /needs a hand grenade/.test(said.join()));
  t.bag.charge = 1;
  L.handsDo('wire');
  run(8);
  check('a charge will do', G.charges.some(c => c.how === 'wire' && c.load === 'charge') && !t.bag.charge);
}
const wireAt = (y, load) => {
  const c = { id: G.nextId++, x: open.x, y: open.y + y, h: 0, tr: null, how: 'wire', load };
  G.charges.push(c);
  return c;
};
for (const load of ['nade', 'charge']) {
  const { p, A } = scene(
    ['BRAD'],
    [
      [0, 200],
      [3, 207],
      [-3, 214],
      [4, 330],
    ],
  );
  const c = wireAt(280, load);
  F.men[0].low = true;
  chance(0.99);
  run(7, march(A, 0, 1));
  chance();
  check(`${load}: soldiers who walk into a wire set it off`, !G.charges.includes(c) && A.some(f => f.dead), JSON.stringify(A.map(f => [f.dead, f.hp | 0])));
  check(`${load}: the count of the patrol is right`, p.n === A.filter(f => !f.dead).length || p.out > G.t, p.n);
  check(`${load}: those left do not know where you are`, !p.fight, said.join(' / '));
  check(`${load}: and none of yours is hurt`, F.men[0].hp === 100);
}
{
  const { p, A } = scene(
    ['BRAD'],
    [
      [0, 40],
      [3, 47],
      [40, 60],
    ],
  );
  const c = wireAt(60, 'nade');
  chance(0.99);
  run(3, march(A, 0, 1, 8));
  chance();
  check('standing beside your own trap never hurts you', !G.charges.includes(c) && F.men[0].hp === 100 && !F.men[0].bleed);
  check('but soldiers know who did it when you are that close', p.fight || p.out > G.t || !p.n);
}
{
  const { p, A } = scene(
    ['BRAD'],
    [
      [0, 200],
      [3, 207],
    ],
  );
  const c = wireAt(260, 'nade');
  A[0].seen = true;
  chance(0.01);
  run(5, march(A, 0, 1));
  chance();
  check(
    'they may find it first, and take it',
    !G.charges.includes(c) && !A.some(f => f.dead) && /found your tripwire/.test(said.join()),
    JSON.stringify([said, A.map(f => [f.dead, f.seen]), G.charges.length]),
  );
  check('and then look harder', p.keen > F.s);
}
{
  const { A } = scene(
    ['BRAD'],
    [
      [60, 200],
      [63, 207],
    ],
  );
  const c = wireAt(260, 'nade');
  run(7, march(A, 0, 1));
  check('nothing happens to those who walk round it', G.charges.includes(c));
}
// ---- Timers ----
{
  const { A, p } = scene(
    ['BRAD'],
    [
      [0, 12],
      [6, 12],
    ],
    { charge: 1 },
  );
  A.forEach(f => (f.x += 300));
  Object.assign(p, { x: p.x + 300 });
  L.handsDo('timer:30');
  run(7, root(A));
  const c = G.charges.find(q => q.how === 'timer');
  check('a charge can be left on a timer', !!c && !t.bag.charge);
  A.forEach((f, i) => Object.assign(f, { x: c.x + 5 + i * 5, y: c.y }));
  F.men[0].x -= 200;
  t.x -= 200;
  const still = root(A);
  run(c.left - 1, still);
  const early = G.charges.includes(c);
  run(2.5, still);
  check(
    'it goes off when the time is up, and not before',
    early && !G.charges.includes(c) && A.every(f => f.dead),
    JSON.stringify([early, A.map(f => f.dead)]),
  );
  check('a patrol with nobody left is replaced later', p.out > G.t);
}
// ---- On the map, with nobody there ----
{
  scene(['BRAD'], []);
  L.fLeave();
  const p = G.patrols[0],
    c = { id: 900, x: open.x, y: open.y, h: 0, how: 'wire', load: 'charge' };
  let hit = 0,
    found = 0;
  for (let i = 0; i < 60; i++) {
    Object.assign(p, { x: open.x - 200, y: open.y + 5, n: 6, out: 0, had: 6, mode: 'route' });
    delete p.roles;
    G.charges = [{ ...c, id: 900 + i }];
    G.known.traps = [{ id: 900 + i, how: 'wire', x: c.x, y: c.y }];
    L.trapsStep(0.5);
    for (let k = 0; k < 10 && G.charges.length; k++) {
      p.x += 40;
      L.trapsStep(0.5);
    }
    if (G.charges.length) continue;
    p.n < 6 || p.out ? hit++ : found++;
  }
  check('patrols on the map walk into wires too, and find some', hit + found === 60 && hit > found && found > 4, `${hit} hit, ${found} found`);
  G.known.traps = [{ id: 1, how: 'wire', x: t.x, y: t.y }];
  G.charges = [];
  t.obs = [];
  t.policy = 'silent';
  L.trapsStep(1);
  check('whoever passes sees that a wire is gone', t.obs.some(e => e.kind === 'notrap' && e.id === 1) || !G.known.traps.length);
  G.charges = [{ id: 5, x: 5000, y: 5000, how: 'timer', left: 100 }];
  for (let i = 0; i < 15; i++) L.trapsStep(1);
  const on = G.charges.length;
  for (let i = 0; i < 10; i++) L.trapsStep(1);
  check('timers run down on the map', on === 1 && !G.charges.length);
  // a post
  const q = G.posts[0];
  G.charges = [{ id: 6, x: q.x + 10, y: q.y, how: 'timer', left: 1 }];
  const known = JSON.stringify(G.known.down || {});
  L.trapsStep(1);
  check('a timer burns the generator of a post, and nobody at camp is told that', q.down > G.t && JSON.stringify(G.known.down || {}) === known);
  let w = 0;
  for (let i = 0; i < 2000 && !G.over; i++) (L.step(0.5), w++);
  check('and the game goes on', w > 100);
}
// ---- Grenades ----
{
  const { p, A } = scene(
    ['BRAD'],
    [
      [0, 70],
      [6, 74],
      [0, 200],
    ],
    { nade: 2 },
  );
  chance(0.5);
  const no = L.throwIt(F.men[0], 'nade', { x: open.x, y: open.y + 10 });
  check('you are told when it would land too close', /Too close/.test(no) && t.bag.nade === 2);
  check('and otherwise it flies', L.throwIt(F.men[0], 'nade', { x: open.x + 2, y: open.y + 72 }) === null && t.bag.nade === 1 && F.nades.length === 1);
  const hold = root(A);
  run(1.2, hold);
  check('it takes a moment', !A[0].dead);
  run(4, hold);
  chance();
  check('the soldiers beside it are down, one far off is not', A[0].dead && A[1].dead && !A[2].dead, JSON.stringify(A.map(f => f.hp)));
  check('and the rest know of you', !!p.fight || p.out > G.t || A[2].gone || !F.foes.includes(A[2]), JSON.stringify([p.n, p.mode, p.note, !!p.fight, said]));
}
{
  scene(['BRAD'], [], { nade: 1 });
  chance(0.5);
  L.throwIt(F.men[0], 'nade', { x: open.x, y: open.y + 900 });
  check('nobody throws further than an arm can', Math.abs(F.nades[0].y1 - open.y) <= AMBUSH.nade.range + 1);
  const wall = { o: { visible: true }, h: 13, x: open.x, y: open.y + 60, w: 30, d: 1, r: 0, m: 'hard' };
  L.SOLIDS.push(wall);
  t.bag.nade = 1;
  F.s += 5;
  L.throwIt(F.men[0], 'nade', { x: open.x, y: open.y + 90 });
  check('and not through a wall', F.nades[1].y1 < open.y + 60);
  F.nades = [];
  Object.assign(F.men[0], { y: open.y + 80 });
  L.burst({ x: open.x, y: open.y + 50 }, { foes: 0, folk: 0 }, { foe: true });
  check('brick stops most of it', F.men[0].hp > 85, F.men[0].hp);
  L.SOLIDS.splice(L.SOLIDS.indexOf(wall), 1);
  L.burst({ x: open.x, y: open.y + 75 }, { foes: 0, folk: 0 }, { foe: true });
  chance();
  check('nothing stops it in the open', F.men[0].down > 0 || F.men[0].hp < 30, F.men[0].hp);
}
{
  let threw = 0,
    ran = 0;
  for (let i = 0; i < 12; i++) {
    const { p, A } = scene(
      ['BRAD', 'EMILY'],
      [
        [0, 75],
        [30, 80],
        [-30, 80],
      ],
    );
    A.forEach(f => (f.nade = 1));
    L.alarm(p, 'noise');
    const at = root(A);
    for (let k = 0; k < 40 * 30 && F.t && !F.nades.length; k++) {
      F.men.forEach(m => Object.assign(m, { hp: 100, ar: 100, bleed: 0 }));
      A.forEach(f => Object.assign(f, { last: { x: F.men[0].x, y: F.men[0].y }, cd: 9 }));
      p.seenT = F.s;
      L.fStep(1 / 30);
      at();
    }
    if (!F.nades.length) continue;
    threw++;
    const e = F.men[1],
      n = F.nades[0];
    for (let k = 0; k < 60 && !n.down; k++) L.fStep(1 / 30);
    const d0 = L.dist(e, n);
    A.forEach(f => (f.cd = 9));
    for (let k = 0; k < 40; k++) L.fStep(1 / 30);
    if (e.down || L.dist(e, n) > d0 + 5) ran++;
  }
  check('soldiers throw at people who stay put', threw >= 9, threw);
  check('and your people run from it by themselves', ran >= threw - 2, `${ran} of ${threw}`);
}
// ---- Smoke ----
{
  const { p, A } = scene(['BRAD'], [[0, 90]], { smoke: 1 });
  check('they can see each other', L.clearLine(F.men[0], A[0]));
  L.throwIt(F.men[0], 'smoke', { x: open.x, y: open.y + 40 });
  run(6, root(A));
  check('until smoke is between them', !L.clearLine(F.men[0], A[0]) && !L.clearLine(A[0], F.men[0]));
  check('soldiers close by come to look', p.lure || p.fight || p.note > 0);
  run(50, root(A));
  check('it clears', !F.smokes.length && L.clearLine(F.men[0], A[0]));
}
{
  scene(['BRAD'], []);
  L.fLeave();
  const p = G.patrols[0];
  Object.assign(p, { x: t.x + 150, y: t.y, mode: 'hunt', hunt: t.id });
  t.hunt = p.id;
  t.radio = 'ham';
  const none = L.chaseOrder(t, 'smoke');
  t.bag.smoke = 1;
  const was = L.exposure(t),
    r = L.chaseOrder(t, 'smoke');
  check('people being chased can be told to use it, if they have it', /no smoke/.test(none) || /hear/.test(none), none);
  if (!r) check('and it hides them for a while', L.exposure(t) < was * 0.5 && !t.bag.smoke && L.loseChance(p, t) >= AMBUSH.chase.lose);
}
// ---- Bodies ----
{
  const { p, A, m } = scene(
    ['BRAD'],
    [
      [0, 6],
      [0, 140],
      [40, 150],
    ],
  );
  const hold = root(A);
  L.handsDo('knife');
  run(1.6, hold);
  check('a quiet kill leaves a body', A[0].dead && F.bodies.length === 1);
  const b = F.bodies[0];
  check(
    'the missing are not saved with their bodies',
    !!p.gap && !JSON.stringify(p).includes('hitBy') && Object.keys(p.gap).join() === 'x,y,at',
    JSON.stringify(p.gap),
  );
  L.handsDo('drag');
  run(1.2, hold);
  check('it can be taken hold of', F.drag && F.drag.b === b && L.handsNear()[0].do === 'drop');
  const y0 = b.y,
    my = m.y;
  t.drive = { x: 0, y: -1, gait: 'careful' };
  run(3, hold);
  check('it comes along, slowly', y0 - b.y > 8 && L.dist(b, m) < 5 && my - m.y < FIELD_(3), `${y0 - b.y} ${my - m.y}`);
  t.drive.y = 0;
  L.handsDo('drop');
  check('in the open it is not hidden', !L.hidden(b) && /open/.test(said[said.length - 1]));
  L.handsDo('drag');
  run(1.2, hold);
  let q = null;
  for (let r = 10; r < 900 && !q; r += 6)
    for (let i = 0; i < 24 && !q; i++) {
      const o = { x: open.x + Math.cos(i) * r, y: open.y + Math.sin(i) * r };
      if (L.brushAt(o.x, o.y) > 0.8) q = o;
    }
  Object.assign(b, q);
  Object.assign(m, { x: q.x + 3, y: q.y });
  L.letGo();
  check('in thick brush it is', L.hidden(b));
  Object.assign(A[1], { x: q.x, y: q.y + 14, h: Math.PI });
  Object.assign(m, { x: q.x + 400 });
  run(3, root(A));
  check('and a soldier close by does not see it', !b.found);
  b.hid = false;
  Object.assign(b, { x: open.x, y: open.y });
  Object.assign(A[1], { x: open.x, y: open.y + 30, h: Math.PI });
  run(3, root(A));
  check('one left in the open is found', b.found);
}
function FIELD_(s) {
  return L.FIELD.ours * s * 0.6;
}
// ---- Stores and old games ----
{
  G = L.newGame(3);
  t = L.teamOf('BRAD');
  check('there are a few to start with, and more in the wreck', G.camp.gear.trip === 1 && G.camp.gear.smoke === 1 && G.stock.CONVOY.nade === 2);
  L.pack(t, 'smoke', true);
  check('they can be packed and put back', t.bag.smoke === 1 && !G.camp.gear.smoke && (L.pack(t, 'smoke', false), G.camp.gear.smoke === 1));
  G.camp.parts = 9;
  check(
    'the workshop makes wires and smoke',
    !L.build('trip') &&
      (() => {
        for (let i = 0; i < 400; i++) L.step(0.5);
        return G.camp.gear.trip === 2;
      })(),
  );
  const g = JSON.parse(JSON.stringify(G));
  delete g.ambush;
  delete g.known.traps;
  for (const k of ['trip', 'smoke', 'nade']) delete g.camp.gear[k];
  g.charges.push({ id: 77, x: 10, y: 10, tr: null });
  L.fitGame(g);
  L.fitGame(g);
  check('a game saved before all this gets the same, once', g.camp.gear.trip === 1 && g.camp.gear.nade === 0 && g.charges.some(c => c.id === 77 && !c.how));
}
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
