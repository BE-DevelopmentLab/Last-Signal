// Getting over walls, barriers and fences, without a screen. node climb.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,teamOf,F,FIELD,OVER,LIFE,SOLIDS,HURDLES,fEnter,fStep,lead,climbNow,woodAt,riverD,ROADS,inWall,hitMan}})()`,
);
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const { F, SOLIDS, HURDLES, LIFE } = L;
const open = L.ROADS.flat().find(o => [0, 60, 120].every(d => L.woodAt(o.x + d, o.y) < 0.1 && L.woodAt(o.x, o.y + d) < 0.1) && L.riverD(o.x, o.y) > 250);
let t;
// Someone 12 units south of a thing w by d by h metres, turned by r
function scene(who, w, d, h, r = 0, list = SOLIDS) {
  SOLIDS.length = HURDLES.length = 0;
  const G = L.newGame(7);
  t = L.teamOf(who);
  G.t = 13 * 60;
  for (const p of G.patrols) Object.assign(p, { x: 100, y: 100, path: [], mode: 'rest', until: 1e9, truck: false, dog: 0 });
  Object.assign(t, { x: open.x, y: open.y });
  L.fEnter(t);
  F.stems = [];
  F.cell = Math.round(t.x / 60) + ',' + Math.round(t.y / 60);
  F.who = F.men[0].id;
  Object.assign(F.men[0], { x: open.x, y: open.y, h: 0 });
  const b = { o: {}, x: open.x, y: open.y + 12, w: (w * LIFE) / 2, d: (d * LIFE) / 2, r, h: h * LIFE, m: 'hard' };
  list.push(b);
  F.stay = true;
  return { m: F.men[0], b, G };
}
function go(gait, secs, x = 0, y = 1) {
  let over = 0,
    most = 0,
    last = { ...F.men[0] };
  t.drive = { x, y, gait };
  for (let i = 0; i < secs * 30; i++) {
    F.stems = [];
    L.fStep(1 / 30);
    const m = F.men[0];
    if (m.over) over++;
    most = Math.max(most, Math.hypot(m.x - last.x, m.y - last.y) * 30);
    last = { ...m };
  }
  return { over: over / 30, most, y: F.men[0].y - open.y, m: F.men[0] };
}
{
  scene('BRAD', 3, 0.7, 0.95);
  const q = go('fast', 1.6);
  check('running, they go over a barrier without stopping', q.over > 0.4 && q.over < 0.9 && q.y > 20, q.over.toFixed(2) + ' s');
  check('and nobody jumps ahead doing it', q.most < L.FIELD.ours * 1.9, q.most.toFixed(1));
  scene('BRAD', 8, 0.7, 0.95);
  const w = go('careful', 3);
  check('walking, they climb it after a moment', w.over > 0.9 && w.y > 16, w.over.toFixed(2) + ' s');
  const s = scene('BRAD', 8, 0.7, 0.95);
  const h = go('hidden', 3);
  check('sneaking, they stay behind it', !h.over && h.y < 12);
  t.drive = { x: 0, y: 0, gait: 'hidden' };
  check('until told to go over', L.climbNow() && !!s.m.over);
  const e = go('hidden', 1.5, 0, 0);
  check('and come down on the far side', e.y > 14 && !e.m.over && !L.inWall(e.m.x, e.m.y, 1.2), e.y.toFixed(1));
}
{
  scene('BRAD', 8, 0.7, 2);
  check('not over a high wall', !go('fast', 1).over && !L.climbNow());
  scene('BRAD', 8, 3, 0.95);
  check('nor over a thick one', !go('fast', 1).over);
  const { b } = scene('BRAD', 8, 0.7, 0.95);
  SOLIDS.push({ ...b, y: b.y + 6, h: 40 });
  check('nor where there is no room beyond it', !go('fast', 1).over);
  const s = scene('BRAD', 8, 0.7, 0.95);
  s.m.carry = 'x';
  check('nor carrying someone', !L.climbNow());
}
{
  scene('BRAD', 6, 0.1, 1.2, 0.3, HURDLES);
  const q = go('hidden', 4);
  check('a fence is climbed at any pace, and stops nobody', q.over > 0.9 && q.y > 16, q.y.toFixed(1));
  const { m } = scene('BRAD', 3, 0.7, 0.95);
  while (!m.over || m.over.t < 0.5) go('fast', 1 / 30);
  L.hitMan(Object.assign(m, { hp: 0 }));
  check('hit on top of it, they do not stay inside it', !m.over && !L.inWall(m.x, m.y, 1.2));
}
SOLIDS.length = HURDLES.length = 0;
console.log(bad ? bad + ' failed' : 'all passed');
process.exit(bad ? 1 : 0);
