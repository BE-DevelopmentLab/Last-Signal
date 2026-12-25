// Checks the bullets against published tables and Brad's armor rules. No screen, and quick.
const B = require('./load.js')(['data.js', 'ballistics.js'], '({AMMO,NIJ,flown,pathAt,strike,joules,zoneAt,FPS,recoilOf,GUNS})');
let bad = 0;
const ok = (c, name, got = '') => {
  if (!c) bad++;
  console.log((c ? 'ok    ' : 'FAIL  ') + name, got);
};
const YD = 0.9144;
// .50 BMG is not here: PMC's printed speeds do not agree with the ballistic coefficient printed beside them (0.701), and the game uses the coefficient
// Makers' speeds in feet a second at the yards given
for (const [id, yds, fps, off] of [
  ['r3006', [100, 200, 300, 400, 500], [2616, 2340, 2081, 1839, 1619], 10], // Federal Power-Shok 150 gr
  ['r308', [100, 200, 300], [2667, 2447, 2236], 15], // SIG 150 gr FMJ
  ['r54', [100, 200, 300, 400], [2405, 2238, 2078, 1924], 10], // Sellier & Bellot 180 gr FMJ
  ['r762', [50, 100, 150, 200, 250, 300], [2200, 2050, 1905, 1760, 1620, 1490], 45], // Winchester 123 gr FMJ
  ['p9', [25, 50, 100], [1111, 1065, 993], 5], // SIG 124 gr FMJ
]) {
  const got = yds.map(y => Math.round(B.flown(id, y * YD).v / B.FPS));
  ok(
    got.every((v, i) => Math.abs(v - fps[i]) <= off),
    `${B.AMMO[id].name} speed matches the maker's table`,
    got.join(' '),
  );
}
const inches = (id, y) => B.pathAt(id, y * YD) / 0.0254;
// Makers' tables with other zeros are compared by the bend of the path, which no sight setting changes
const bend = (id, y) => inches(id, y) - (inches(id, 100) * y) / 100 - (B.AMMO[id].sight / 0.0254) * (y / 100 - 1);
ok(
  [
    [200, 0],
    [300, -8.2],
    [400, -24.4],
    [500, -51.3],
  ].every(([y, d]) => Math.abs(bend('r3006', y) - (d - (1.8 * y) / 100 - 1.5 * (y / 100 - 1))) < 0.8),
  ".30-06 drop matches the maker's table to 500 yards",
);
for (const id in B.AMMO)
  ok(
    Math.abs(B.pathAt(id, B.AMMO[id].zero)) < 0.001 && B.AMMO[id].zero === (id === 'arrow' ? 30 : /^r|bmg|m44/.test(id) ? 100 : 25),
    `${B.AMMO[id].name} is sighted at ${B.AMMO[id].zero} m`,
  );
for (const id in B.AMMO)
  ok(
    (id === 'arrow' ? [40, 60, 80, 100] : [50, 100, 200, 300, 400]).every(
      (d, i, L) => !i || (B.flown(id, d).v < B.flown(id, L[i - 1]).v && B.pathAt(id, d) < 0.1),
    ),
    `${B.AMMO[id].name} slows and drops`,
    [0, 50, 100, 200, 300].map(d => `${d} m: ${Math.round(B.flown(id, d).v)} m/s ${Math.round(B.pathAt(id, d) * 100)} cm`).join(', '),
  );
// What each level stops when it is new, at 25 m on the chest
const stops = {
  2: ['p9', 'b00'],
  3: ['p9', 'b00', 'm44', 'r556', 'r762', 'r308', 'r54', 'arrow'],
  4: ['p9', 'b00', 'm44', 'r556', 'r762', 'r308', 'r54', 'r3006', 'arrow'],
};
const hit = (id, lv, left = 1, side = false) => B.strike(id, B.flown(id, 25).v, 0.08, 1.25, { vest: { lv, left }, side });
for (const lv of [2, 3, 4])
  for (const id in B.AMMO)
    ok(hit(id, lv).stopped === stops[lv].includes(id), `level ${lv} ${stops[lv].includes(id) ? 'stops' : 'does not stop'} ${B.AMMO[id].name}`);
for (const [lv, id] of [
  [3, 'r556'],
  [3, 'r308'],
  [4, 'r3006'],
  [4, 'r556'],
]) {
  let left = 1,
    n = 0;
  while (left > 0 && n < 50) {
    left = hit(id, lv, left).left;
    n++;
  }
  ok(n > 1 && n < 9 && !hit(id, lv, 0).stopped, `level ${lv} plate is beaten by repeated ${B.AMMO[id].name}`, n + ' hits');
}
ok(hit('bmg', 4).broke, 'one .50 BMG destroys a level IV plate');
ok(!hit('r556', 4, 1, true).stopped, 'a plate does not cover the side');
ok(hit('p9', 2, 1, true).stopped, 'soft armor covers the side');
// Where it lands
const at = (id, u, z) => B.strike(id, B.flown(id, 25).v, u, z);
for (const id in B.AMMO) {
  ok(at(id, 0, 1.6).fatal && at(id, 0.02, 1.3).fatal, `${B.AMMO[id].name} to the head or heart is fatal`);
  const limb = [at(id, 0.22, 1.1), at(id, 0.1, 0.4)];
  ok(
    limb.every(r => !r.fatal && !r.bleed),
    `${B.AMMO[id].name} to an arm or leg is not`,
  );
}
const belly = id => {
  const r = at(id, 0, 1);
  return { hits: Math.ceil(100 / r.dmg), sec: (100 - r.dmg) / r.bleed };
};
const nine = belly('p9'),
  big = belly('r3006');
ok(
  nine.hits > big.hits && nine.sec > big.sec * 3 && big.sec > 5,
  'a stomach wound kills over time, sooner from a bigger round',
  `9mm ${nine.sec | 0} s, .30-06 ${big.sec | 0} s`,
);
// Cover, through the real shooting code: a soldier 60 m off, with something 30 m away in between
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  '({F,SOLIDS,bullet,newGame,G:()=>G})',
);
L.newGame(1);
const reach = (id, m, turn = 0, up = 0) => {
  L.SOLIDS.length = 0;
  L.F.stems = [];
  L.G().posts.length = 0;
  if (m === 'tree') L.F.stems = [[0, 30, 1.2]];
  else if (m === 'thick') L.F.stems = [[0, 30, 1.7]];
  else if (m === 'bags') L.G().posts.push({ x: 0, y: 8 });
  else if (m) L.SOLIDS.push({ x: 0, y: 30, w: 14.5, d: 5.3, h: 10, r: turn, m });
  const foe = { x: 0.6, y: 60, h: Math.PI, hp: 100, ar: 0, lv: 4 };
  L.G().patrols.length = 0;
  return !!L.bullet({ x: 0, y: 0 }, 0.01, up, id, 60, 'chest', [foe]).q;
};
for (const id of ['r3006', 'r556', 'p9', 'b00']) {
  const n = B.AMMO[id].name;
  ok(reach(id), `${n} reaches a soldier in the open at 60 m`);
  ok(!reach(id, 'tree') && !reach(id, 'thick') && !reach(id, 'hard'), `${n} is stopped by any tree and by brick`);
  ok(reach(id, 'car'), `${n} goes through car doors`);
  ok(!reach(id, 'car', Math.PI / 2), `${n} is stopped by the engine, shot along the car`);
}
ok(reach('bmg', 'tree') && reach('bmg', 'car') && reach('bmg', 'car', Math.PI / 2), '.50 BMG goes through small trees, car doors and engine blocks');
ok(!reach('bmg', 'thick') && !reach('bmg', 'hard'), '.50 BMG is stopped by thick trees, brick and steel');
// 0.1 radians down puts the shot at knee height
for (const id of ['bmg', 'r556']) {
  ok(reach(id, '', 0, -0.11) && !reach(id, 'bags', 1, -0.11), `${B.AMMO[id].name} aimed at the legs is stopped by sandbags`);
  ok(reach(id, 'bags', 1), `${B.AMMO[id].name} passes over sandbags to the chest`);
}
// Recoil against published figures for free recoil, in joules (1 ft-lb is 1.356 J)
const R = B.recoilOf;
for (const [gun, lo, hi, what] of [
  ['ar15', 3.5, 6.5, 'an AR-15 in 5.56'],
  ['rifle', 19, 30, 'an 8 lb .30-06'],
  ['shotgun', 30, 50, 'a 7 lb 12 gauge with 00 buckshot'],
  ['pistol', 4, 9, 'a 2 lb 9mm pistol'],
])
  ok(R(gun).J > lo && R(gun).J < hi, `${what} comes back with ${lo} to ${hi} J`, R(gun).J.toFixed(1));
ok(R('shotgun').v > R('rifle').v && R('rifle').v > R('ak').v && R('ak').v > R('ar15').v, 'shotgun, .30-06, AK, AR-15: each kicks less than the one before');
ok(
  R('m110').v < R('rifle').v * 0.7,
  'the same push moves a 15 lb M110 far less than an 8 lb hunting rifle',
  `${R('m110').v.toFixed(2)} and ${R('rifle').v.toFixed(2)} m/s`,
);
ok(R('shotgun').settle < R('ar15').settle / 2, 'and the sights take more than twice as long to come back from a shotgun');
ok(R('bow').v === 0 && R('none').v === 0, 'a bow and bare hands do not kick');
ok(
  Object.keys(B.GUNS)
    .concat('dshk', 'm2')
    .every(g => R(g).v >= 0 && R(g).v < 6 && R(g).settle > 1),
  'every gun has a sensible recoil',
);
process.exit(bad ? 1 : 0);
