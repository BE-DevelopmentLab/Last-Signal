// Checks the bullets against published tables and Brad's armor rules. No screen, and quick.
const B = require('./load.js')(['data.js', 'ballistics.js'], '({AMMO,NIJ,flown,pathAt,strike,joules,zoneAt,FPS})');
let bad = 0;
const ok = (c, name, got = '') => {
  if (!c) bad++;
  console.log((c ? 'ok    ' : 'FAIL  ') + name, got);
};
const YD = 0.9144;
// Makers' speeds in feet a second at the yards given
for (const [id, yds, fps, off] of [
  ['r3006', [100, 200, 300, 400, 500], [2616, 2340, 2081, 1839, 1619], 10], // Federal Power-Shok 150 gr
  ['r308', [100, 200, 300], [2667, 2447, 2236], 15], // SIG 150 gr FMJ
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
const drop = [100, 300, 400, 500].map(y => B.pathAt('r3006', y * YD) / 0.0254);
ok(
  [1.8, -8.2, -24.4, -51.3].every((d, i) => Math.abs(d - drop[i]) < 0.8),
  ".30-06 drop in inches matches the maker's table",
  drop.map(d => d.toFixed(1)).join(' '),
);
for (const id in B.AMMO)
  ok(
    [50, 100, 200, 300, 400].every((d, i, L) => !i || (B.flown(id, d).v < B.flown(id, L[i - 1]).v && B.pathAt(id, d) < 0.1)),
    `${B.AMMO[id].name} slows and drops`,
    [0, 50, 100, 200, 300].map(d => `${d} m: ${Math.round(B.flown(id, d).v)} m/s ${Math.round(B.pathAt(id, d) * 100)} cm`).join(', '),
  );
// What each level stops when it is new, at 25 m on the chest
const stops = { 2: ['p9', 'b00'], 3: ['p9', 'b00', 'r556', 'r762', 'r308'], 4: ['p9', 'b00', 'r556', 'r762', 'r308', 'r3006'] };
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
process.exit(bad ? 1 : 0);
