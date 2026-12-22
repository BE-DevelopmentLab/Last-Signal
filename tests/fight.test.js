// Runs firefights without a screen: who wins, how long it takes, and that nothing breaks.
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,step,group,teamOf,PLACE,F,fEnter,fStep,fLeave,ensureFoes,alarm,volley,woodAt,findPath,G:()=>G,P,dist}})()`,
);
const runs = +process.argv[2] || 12,
  cases = [
    ['six, attack, day', ['RUTH', 'DEAN', 'ELI', 'NORA', 'JUNE', 'SAM'], 'attack', 6, 14],
    ['six, ambush, day', ['RUTH', 'DEAN', 'ELI', 'NORA', 'JUNE', 'SAM'], 'ambush', 6, 14],
    ['Ruth and Dean, attack', ['RUTH', 'DEAN'], 'attack', 6, 14],
    ['Ruth and Dean, ambush', ['RUTH', 'DEAN'], 'ambush', 6, 14],
    ['Nora alone, attack', ['NORA'], 'attack', 6, 14],
    ['six, stealth at night', ['RUTH', 'DEAN', 'ELI', 'NORA', 'JUNE', 'SAM'], 'stealth', 6, 23],
  ];
for (const [name, who, rule, n, h] of cases) {
  let win = 0,
    gone = 0,
    quiet = 0,
    down = 0,
    hurt = 0,
    sec = 0,
    ms = 0,
    left = 0;
  for (let s = 1; s <= runs; s++) {
    const G = L.newGame(s * 31);
    G.t = h * 60;
    const ts = who.map(L.teamOf);
    if (ts.length > 1) L.group(ts);
    const t = ts[0];
    let q;
    do {
      q = { x: 2500 + Math.random() * 3000, y: 1500 + Math.random() * 5000 };
    } while (L.woodAt(q.x, q.y) < 0.3 || L.woodAt(q.x, q.y) > 0.9);
    t.x = q.x;
    t.y = q.y;
    for (const p of G.patrols) {
      p.x = 100;
      p.y = 100;
      p.path = [];
      p.mode = 'rest';
      p.until = 1e9;
    }
    const p = G.patrols[0];
    p.x = q.x + 170;
    p.y = q.y + 20;
    p.n = n;
    p.mode = 'route';
    p.path = [{ x: q.x - 300, y: q.y }];
    L.fEnter(t);
    L.F.rule = rule;
    const t0 = Date.now();
    let c = 0,
      fought = false,
      over = 0;
    while (c < 9000 && over < 200) {
      L.fStep(1 / 30);
      if (c % 3 === 0) L.step((1 / 10) * (L.F.hot() ? 0.05 : 0.2));
      c++;
      if (L.F.hot()) fought = true;
      else if (fought) over++;
      if (!G.teams.includes(t)) break;
    }
    ms += (Date.now() - t0) / c;
    sec += c / 30;
    const alive = who.filter(i => L.P(i.toLowerCase()).st === 'ok').length;
    down += who.length - alive;
    hurt += who.filter(i => L.P(i.toLowerCase()).wound && L.P(i.toLowerCase()).st === 'ok').length;
    if (!fought) quiet++;
    else if (!G.teams.includes(t)) gone++;
    else if (p.x === L.PLACE.BRIDGE.x || p.n < n) win++;
    else left++;
    L.fLeave();
    JSON.stringify(G);
  }
  const a = v => (v / runs).toFixed(1);
  console.log(name.padEnd(24), { win, gone, quiet, left }, 'lost', a(down), 'wounded', a(hurt), 'seconds', a(sec), 'ms/step', (ms / runs).toFixed(2));
}
