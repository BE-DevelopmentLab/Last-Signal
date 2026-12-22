// Repeats the table in the design document: share of 20 messages with 90% of letters recovered.
const fs = require('fs'),
  vm = require('vm');
const g = __dirname + '/../game/';
vm.runInThisContext(fs.readFileSync(g + 'english.js', 'utf8') + fs.readFileSync(g + 'solver.js', 'utf8'));
const S = vm.runInThisContext('(()=>{const S=solverMain();S.init({b64:QUAD_B64,lo:QUAD_LO,s:QUAD_S,mono:MONO,words:WORDS.split(" ")});return S})()');
const W = vm.runInThisContext('WORDS.split(" ")'),
  src = fs.readFileSync(process.argv[2], 'utf8');
const te = src
  .split('"""')[1]
  .toUpperCase()
  .replace(/[^A-Z]/g, '');
let s = 7;
const r = n => {
  s = (s * 1103515245 + 12345) & 0x7fffffff;
  return (s >> 8) % n;
};
const R = n => Array.from({ length: n }, () => String.fromCharCode(65 + r(26))).join('');
const shuf = () => {
  const a = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  for (let i = 25; i; i--) {
    const j = r(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.join('');
};
const T = [
  ['shift', 'shift', () => 1 + r(25)],
  ['word', 'keyword', () => W[r(W.length)]],
  ['rand6', 'keyword', () => R(6)],
  ['columns8', 'columns', () => shuf().slice(0, 8)],
  ['scramble', 'scramble', shuf],
  ['rand12', 'keyword', () => R(12)],
  ['pad', 'pad', L => R(L)],
];
const acc = (a, b) => a.filter((v, i) => v === b[i]).length / b.length;
for (const [nm, ci, k] of T) {
  let o = nm.padEnd(10);
  for (const L of [15, 25, 40, 60, 100, 150, 250]) {
    let ok = 0,
      t0 = Date.now();
    for (let t = 0; t < 20; t++) {
      const st = r(te.length - L),
        p = te.slice(st, st + L);
      const c = encipher(p, ci, k(L));
      if (acc(S.solve([c], ci).text[0], A2N(p)) >= 0.9) ok++;
    }
    o += ` ${L}:${ok * 5}%(${((Date.now() - t0) / 20) | 0}ms)`;
  }
  console.log(o);
}
// the same key over several short messages, with 10% of letters lost
for (const [nm, ci, k] of T.slice(2, 6)) {
  let ok = 0;
  for (let t = 0; t < 10; t++) {
    const key = k(),
      ps = Array.from({ length: 6 }, () => {
        const st = r(te.length - 40);
        return te.slice(st, st + 25 + r(10));
      });
    const cs = ps.map(p => encipher(p, ci, key).map(v => (r(10) ? v : -1)));
    const o = S.solve(cs, ci).text.flat(),
      pp = ps.map(A2N).flat();
    let g = 0,
      n = 0;
    o.forEach((v, i) => {
      if (v >= 0) {
        n++;
        g += v === pp[i];
      }
    });
    if (g / n >= 0.9) ok++;
  }
  console.log('pile of 6 short, 10% lost', nm, ok * 10 + '%');
}
