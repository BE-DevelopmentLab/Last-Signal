// node blastside.test.js. Charges on trees, vehicles and walls go off where they sit, and outward from there
const fs = require('fs'),
  read = f => fs.readFileSync(__dirname + '/' + f, 'utf8'),
  real = fs.readFileSync;
const side = read('blastside.js'),
  LINES = new Function(side.match(/const SIDE_LINES[\s\S]*?\n\];/)[0] + 'return SIDE_LINES')();
// the same change that is made to the rules in Unreal
fs.readFileSync = (f, ...a) => {
  let s = real(f, ...a);
  if (/game\/hands\.js$/.test(f))
    for (const [x, y] of LINES) {
      if (s.split(x).length !== 2) throw Error('not there once: ' + x);
      s = s.replace(x, () => y);
    }
  return s;
};
const L = require(__dirname + '/../../tests/load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});\n${read('raidplan.js')}\n${read('raidblock.js')}\n${read('blocks.js')}\n${side}\n${read('remain.js')}\n${read('raidfoot.js')}\nreturn {newGame,F,SIDE,LIFE,SOLIDS,PLACE,lead,teamOf,fEnter:t=>fEnter(t),fStep:d=>fStep(d),fLeave:()=>fLeave(),setCharge:(...a)=>setCharge(...a),explode:(...a)=>explode(...a),blocksPick,treeKey,treeThick,treeBlocks,newTruck,roadNear,trBox,boxD,blastWay,handsNear}})()`,
);
const { F, LIFE, SIDE } = L;
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const w0 = () => ({ foes: 0, cars: 0, folk: 0, posts: 0 }),
  G = L.newGame(9),
  t = L.teamOf('EMILY');
for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
G.t = 700;
const q = L.roadNear(L.PLACE.STORE, 900);
Object.assign(t, { x: q.x + 150, y: q.y });
t.bag.charge = 60;
L.fEnter(t);
L.fStep(1 / 30);
const me = L.lead(),
  solids = L.SOLIDS.splice(0); // nothing but what is put there
const stand = (x, y, h) => Object.assign(me, { x, y, h });
const place = n => {
  L.blocksPick(-99);
  L.blocksPick(n - 1);
  L.setCharge(me);
  return G.charges.pop();
};
// how hard someone at each of these places is hit, standing there alone
const hurt = (c, m, a) => {
  const keep = F.foes;
  const f = { id: 99, x: c.x + Math.sin(c.a + a) * m * LIFE, y: c.y + Math.cos(c.a + a) * m * LIFE, h: 0, hp: 1e4, role: 'rifle', w: 'ak' };
  F.foes = [f];
  const tr = G.trucks,
    cut = JSON.stringify(G.cut || {});
  L.explode({ ...c }, w0());
  G.trucks = tr;
  G.cut = JSON.parse(cut);
  F.foes = keep;
  return Math.round(1e4 - f.hp);
};
// ---- A tree ----
const s = F.stems.find(o => L.treeThick(o[2]) > 0.25 && !F.stems.some(p => p !== o && Math.hypot(p[0] - o[0], p[1] - o[1]) < 16));
stand(s[0], s[1] - s[2] - 3, 0);
const c = place(1);
check(
  'on a tree it sits two feet up, on your side of the trunk',
  c.on === 'tree' && c.up === 0.6 && Math.abs(Math.abs(c.a) - Math.PI) < 0.01 && c.y < s[1],
  JSON.stringify(c),
);
const gapM = (Math.hypot(c.x - s[0], c.y - s[1]) / LIFE - L.treeThick(s[2]) / 2).toFixed(2);
check('close against the bark', +gapM === SIDE.gap, gapM + ' m');
const T = [0, 90, 180].map(d => [4, 12].map(m => hurt(c, m, (d * Math.PI) / 180)));
console.log('     harm at 4 and 12 m: in front', T[0], 'beside', T[1], 'behind', T[2]);
check('deadly in front, much less beside it, little behind the trunk', T[0][0] > 100 && T[1][0] < T[0][0] * 0.6 && T[2][0] < T[0][0] * 0.3 && T[2][0] > 0);
const need = L.treeBlocks(L.treeThick(s[2])),
  B = [need].map(n => {
    stand(s[0], s[1] - s[2] - 3, 0);
    const o = place(n);
    return [0, 0.6].map(off => hurt(o, 2, Math.PI + off));
  });
console.log('     a charge that cuts it, 2 m behind: in line', B[0][0], 'to the side of that', B[0][1]);
check('cut through, a little comes out of the back, in line with the charge', B[0][0] > B[0][1] * 1.3 && B[0][0] < T[0][0] * 0.5);
L.explode(c, w0());
const b = F.booms[F.booms.length - 1];
check('the picture is told where, how high and which way', b.x === c.x && b.up === 0.6 && b.a === c.a && b.side > 0.6 && b.on === 'tree', JSON.stringify(b));
stand(s[0], s[1] - s[2] - 3, 0);
L.explode(place(12), w0());
for (let i = 0; i < 100; i++) L.fStep(1 / 30);
const k = G.cut[L.treeKey(s)];
check('the tree still falls toward the charge', k.down && Math.abs(Math.abs(k.a) - Math.PI) < 0.05, k.a);
// ---- Open ground ----
L.SOLIDS.length = 0;
F.stems = [];
stand(q.x + 300, q.y, 0);
const o = place(2);
check('on open ground it is as it was', o.a == null && o.up == null);
const ring = [0, 2, 4].map(a => {
  const f = { id: 99, x: o.x + Math.sin(a) * 60, y: o.y + Math.cos(a) * 60, h: 0, hp: 1e4, role: 'rifle', w: 'ak' };
  F.foes = [f];
  L.explode({ ...o }, w0());
  return Math.round(1e4 - f.hp);
});
F.foes = [];
check('an even ring', ring[0] === ring[1] && ring[1] === ring[2], ring.join(' '));
check('and the picture is told nothing new', F.booms[F.booms.length - 1].up == null);
// ---- A truck, and another one behind a tree ----
const tr = L.newTruck({ x: q.x + 400, y: q.y }, null);
tr.h = 0.7;
const box = L.trBox(tr);
stand(tr.x + Math.sin(tr.h + Math.PI / 2) * (box.d + 3), tr.y + Math.cos(tr.h + Math.PI / 2) * (box.d + 3), tr.h - Math.PI / 2);
const v = place(2);
check(
  'on a truck it sits on the side you stand at',
  v.on === 'car' && v.tr === tr.id && Math.abs(Math.sin(v.a - tr.h) - 1) < 0.01 && L.boxD(box, v) < 1,
  JSON.stringify(v),
);
tr.x += 40;
tr.h = 2;
L.explode(v, w0());
check('it goes with the truck, and destroys it', !G.trucks.includes(tr) && Math.abs(Math.sin(v.a - 2) - 1) < 0.01 && v.tr === tr.id);
const tr1 = L.newTruck({ x: q.x + 400, y: q.y }, null),
  b1 = L.trBox(tr1);
stand(tr1.x + b1.d + b1.w + 3, tr1.y, -Math.PI / 2);
L.fStep;
tr1.h = Math.PI / 2;
const one = place(1);
L.explode(one, w0());
check('one block still stops it where it stands', G.trucks.includes(tr1) && tr1.dead);
G.trucks = [];
const far = L.newTruck({ x: q.x + 600, y: q.y }, null);
far.h = Math.PI / 2;
const bf = L.trBox(far),
  tree = [far.x, far.y - bf.d - 8, 1.4, 60];
F.stems = [tree];
Object.assign(me, { x: tree[0], y: tree[1] - 9, h: 0 });
const shielded = { ...place(2) };
if (shielded.on === 'tree') {
  L.explode(shielded, w0());
  check('a truck close behind the tree is spared', G.trucks.includes(far) && !far.dead);
  F.stems = [tree];
  L.explode({ ...shielded, a: 0 }, w0());
  check('and not when the charge faces it', !G.trucks.includes(far));
} else check('charge on the tree, not on the truck', false, JSON.stringify(shielded));
// ---- A wall ----
F.stems = [];
G.trucks = [];
const wall = { x: q.x + 800, y: q.y, r: 0.5, w: 30, d: 1, h: 15, m: 'hard' };
L.SOLIDS.push(wall);
const n = { x: Math.sin(0.5), y: Math.cos(0.5) };
stand(wall.x + n.x * 4, wall.y + n.y * 4, 0.5 + Math.PI);
const wc = place(2);
check('on a wall', wc.on === 'wall' && L.boxD(wall, wc) < 1, JSON.stringify(wc));
check('almost nothing gets through', hurt(wc, 4, 0) > 200 && hurt(wc, 4, Math.PI) < 25, hurt(wc, 4, 0) + ' and ' + hurt(wc, 4, Math.PI));
stand(q.x + 1200, q.y, 0);
SIDE.on = false;
stand(wall.x + n.x * 4, wall.y + n.y * 4, 0.5 + Math.PI);
check('switched off, nothing is different', place(2).a == null);
SIDE.on = true;
L.SOLIDS.splice(0, 1e9, ...solids);
console.log(bad ? bad + ' wrong' : 'all good');
process.exit(bad ? 1 : 0);
