const w = require('./load.js')(['data.js', 'world.js'], '{PLACE,LP_POS,CAMP0,findPath,pathLoss,hAt,dist,WOOD,HGT,ENEMY_TX}');
const { PLACE: P, LP_POS, CAMP0, pathLoss, hAt, dist } = w;
const m = (a, b, ha, hb, f, tx, rx) => (tx - pathLoss(a, ha, b, hb, f) - rx).toFixed(0);
console.log('h', Math.min(...w.HGT) | 0, Math.max(...w.HGT) | 0, 'wood', (w.WOOD.reduce((a, b) => a + b) / w.WOOD.length).toFixed(2));
const pts = { CAMP: CAMP0, ...P };
LP_POS.forEach((p, i) => (pts['LP' + i] = p));
const A = { CAMP: 4, MAST: 10, FLAGPOND: 4, RICEBEND: 4, QUARRY: 4 };
pts.MAST = CAMP0;
const an = s => (s.startsWith('LP') ? 9 : A[s] || 1.6);
const show = ['CAMP', 'MAST', 'FLAGPOND', 'RICEBEND', 'QUARRY', 'TOWER', 'EASTTOP', 'LP0', 'LP1', 'LP2', 'LP3', 'BRIDGE', 'STORE'];
for (const f of [146.5, 462.6]) {
  console.log('\nmargin dB at', f);
  console.log(''.padEnd(9), show.map(s => s.slice(0, 6).padStart(7)).join(''));
  for (const a of show)
    console.log(
      a.padEnd(9),
      show
        .map(b => (a === b ? '      -' : m(pts[a], pts[b], an(a), an(b), f, f > 300 ? 33 : 37, b.startsWith('LP') ? -125 : f > 300 ? -114 : -119).padStart(7)))
        .join(''),
    );
}
for (const s of show) console.log(s, Math.round(hAt(pts[s].x, pts[s].y)) + 'm', (dist(CAMP0, pts[s]) / 1000).toFixed(1) + 'km');
let t = Date.now();
for (let i = 0; i < 20; i++) w.findPath(CAMP0, P.RICEBEND);
console.log('path ms', (Date.now() - t) / 20, w.findPath(CAMP0, P.RICEBEND).length);
