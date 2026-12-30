// North Korean squads: node tools/unreal/squads.test.js [fights each] [part of a name] [numbers to try, as JSON]. The same fights with SQ.on off and on, and each rule by itself
const load = require('./load-hooked.js'),
  NAMES = 'newGame,step,group,teamOf,F,TROOPS,fEnter,fStep,fLeave,breakAway,woodAt,rolesOf,killFoe,G:()=>G,P,dist',
  NEW = load(NAMES + ',SQ,sqRounds,sqFull,sqMen'),
  OLD = load(NAMES, true); // the rules as they are, with nothing put in
let L = NEW;
L.SQ.bursts = true; // the browser rules have none; the Unreal rules do
const runs = +process.argv[2] || 40,
  only = process.argv[3] || '',
  tune = process.argv[4] ? Object.assign(L.SQ, JSON.parse(process.argv[4])) : 0,
  bad = [],
  ok = (n, v, more = '') => (console.log(v ? 'ok  ' : 'FAIL', n, more), v || bad.push(n)),
  SIX = ['EMILY', 'BRAD', 'DEREK', 'AMANDA', 'JAKE', 'RACHEL'];
// Chance as a list, so that a fight can be repeated
let seed = 1;
Math.random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
function fight(k, c) {
  seed = k * 7919;
  const G = L.newGame(k * 31),
    F = L.F;
  G.t = 14 * 60;
  const ts = c.who.map(L.teamOf);
  if (ts.length > 1) L.group(ts);
  const t = ts[0];
  let q;
  do q = { x: 2500 + Math.random() * 3000, y: 1500 + Math.random() * 5000 };
  while (L.woodAt(q.x, q.y) < 0.3 || L.woodAt(q.x, q.y) > 0.9);
  for (const p of G.patrols) Object.assign(p, { x: 100, y: 100, path: [], mode: 'rest', until: 1e9, truck: false });
  const p = Object.assign(G.patrols[0], {
    x: q.x + 170,
    y: q.y + 20,
    n: c.n || 6,
    mode: 'route',
    path: [{ x: q.x - 300, y: q.y }],
    army: c.army || 'coalition',
    roles: null,
    special: c.special,
  });
  Object.assign(t, q);
  L.fEnter(t);
  F.rule = c.rule;
  F.shouts = [];
  const r = { said: [], teams: 0, there: 0, hot: 0, dry: 0, low: 0, pull: 0, rounds: 0, men: c.n || 6, trace: '' },
    seen = new Set(),
    all = new Set();
  F.say = m => r.said.push(m);
  let over = 0,
    last = 0;
  for (let i = 0; i < 9000 && over < 300; i++) {
    L.fStep(1 / 30);
    if (i % 3 === 0) L.step(0.1 * (F.hot() ? 0.05 : 0.2));
    if (c.each) c.each(p, i, r);
    for (const s of F.shots) if (s.foe && s.t > last) r.rounds++;
    last = F.s;
    for (const f of F.foes) all.add(f);
    const w = p.fight;
    if (w && w.team && !seen.has(w.team)) (seen.add(w.team), r.teams++);
    if (F.foes.some(f => f.there)) r.there = 1;
    if (w && w.pull) r.pull = 1;
    if (F.hot()) {
      r.hot++;
      if (c.run && !F.flee && r.hot > c.run * 30) L.breakAway();
    } else if (r.hot) over++;
    if (!G.teams.includes(t)) break;
  }
  for (const f of all) if (f.spare != null || c.army) L.SQ.on && (L.sqRounds(f) <= 0 ? r.dry++ : L.sqRounds(f) < L.sqFull(f) * L.SQ.low && r.low++);
  const P = c.who.map(i => L.P(i.toLowerCase()));
  r.kills = F.bodies.filter(b => b.foe).length;
  r.lost = P.filter(q => q.st !== 'ok').length;
  r.gone = !G.teams.includes(t);
  r.won = !r.gone && r.kills > 0;
  r.end = [r.hot, r.kills, r.lost, r.rounds].join();
  L.fLeave();
  JSON.stringify(L.G());
  return r;
}
const sum = {};
for (const c of [
  { name: 'six stand and fight', who: SIX, rule: 'attack' },
  { name: 'six ambush', who: SIX, rule: 'ambush' },
  { name: 'six ambush, run at 4 s', who: SIX, rule: 'ambush', run: 4 },
  { name: 'two stand and fight', who: SIX.slice(0, 2), rule: 'attack' },
  { name: 'two ambush', who: SIX.slice(0, 2), rule: 'ambush' },
  { name: 'two ambush, run at 3 s', who: SIX.slice(0, 2), rule: 'ambush', run: 3 },
  { name: 'six stand to UN troops', who: SIX, rule: 'attack', army: 'un' },
].filter(c => c.name.includes(only)))
  for (const on of [false, true]) {
    L.SQ.on = on;
    const R = Array.from({ length: runs }, (_, k) => fight(k + 1, c)),
      m = k => +(R.reduce((s, r) => s + +r[k], 0) / runs).toFixed(2);
    (sum[c.name] = sum[c.name] || [])[+on] = { R, m };
    console.log(
      c.name.padEnd(24),
      on ? 'new' : 'old',
      ['won', 'gone', 'lost', 'kills', 'rounds', 'teams', 'there', 'pull', 'dry', 'low'].map(k => k + ' ' + m(k)).join('  '),
      ' seconds',
      (m('hot') / 30).toFixed(1),
    );
  }
if (sum['six stand to UN troops'])
  ok(
    'UN troops fight exactly as before',
    sum['six stand to UN troops'][0].R.every((r, i) => r.end === sum['six stand to UN troops'][1].R[i].end),
  );
if (!only || only === 'rules') {
  const stand = { who: SIX, rule: 'attack' };
  // switched off, nothing changes
  L.SQ.on = false;
  const off = [1, 2, 3, 4].map(k => fight(k, stand).end);
  L = OLD;
  const was = [1, 2, 3, 4].map(k => fight(k, stand).end);
  L = NEW;
  L.SQ.on = true;
  ok('switched off, every fight is as it was', off.join('|') === was.join('|'));
  const a = fight(3, stand),
    b = fight(3, stand);
  ok('the same fight twice ends the same', a.end === b.end);
  // ammunition: rounds are spent and never come back. The whole squad together starts with its load and only loses
  let grew = 0,
    over = 0,
    many = 0;
  const said = new Set();
  let plates = 0,
    men = 0;
  for (let k = 1; k <= 25; k++) {
    let before = null;
    const r = fight(k, {
      ...stand,
      each(p) {
        const A = L.F.foes.filter(f => f.p === p.id),
          now = new Map(A.map(f => [f, L.sqRounds(f)]));
        const total = [...now.values()].reduce((s, v) => s + v, 0),
          same = before && before.size === now.size && [...now.keys()].every(f => before.has(f));
        if (same && total > [...before.values()].reduce((s, v) => s + v, 0)) grew++;
        for (const [f, v] of now) if (v < 0 || (v > L.sqFull(f) && !f.took)) over++;
        before = now;
        many++;
      },
    });
    r.said.forEach(q => said.add(q.replace(/left|right/, 'side')));
  }
  ok('rounds that are fired are gone', many && !grew && !over, `grew ${grew} over ${over}`);
  {
    // a contact begins with a whole magazine, and then they slow down
    let first = 0,
      later = 0,
      t1 = 0,
      t2 = 0,
      emptied = 0,
      men = 0;
    for (let k = 1; k <= 12; k++) {
      const was = new Map();
      fight(k, {
        ...stand,
        each(p) {
          if (!p.fight) return;
          for (const f of L.sqMen(p)) {
            if (!['ak', 'rpk'].includes(f.gun) || f.react > 0) continue;
            const now = L.sqRounds(f),
              q = was.get(f) || { n: now, open: true };
            const used = Math.max(0, q.n - now);
            if (f.opened && q.open) (emptied++, (q.open = false));
            if (!was.has(f)) men++;
            if (q.open) ((first += used), t1++);
            else ((later += used), t2++);
            q.n = now;
            was.set(f, q);
          }
        },
      });
    }
    ok(
      'they fire far faster until the first magazine is empty',
      first / t1 > 2 * (later / t2),
      `${((first / t1) * 30).toFixed(2)} then ${((later / t2) * 30).toFixed(2)} rounds a second each; ${emptied} of ${men} emptied it`,
    );
  }
  // a soldier with nothing left goes to somebody who has fallen
  let got = 0,
    fired = 0;
  for (let k = 1; k <= 12 && !got; k++)
    fight(k, {
      ...stand,
      n: 7,
      each(p, i, r) {
        if (!p.fight || r.done) return;
        const A = L.sqMen(p).filter(f => f.role === 'rifle');
        if (!r.f && A.length > 1) {
          L.killFoe(A[1]);
          r.f = A[0];
          Object.assign(r.f, { mag: 0, spare: 0, rel: 0, x: A[1].x + 5, y: A[1].y });
        }
        if (r.f && L.sqRounds(r.f) > 0) got = r.done = 1;
      },
    });
  ok('a dry soldier takes the magazines of the fallen', got);
  // a squad with almost nothing left breaks off, although nobody is hurt
  let gone = 0;
  for (let k = 1; k <= 6; k++) {
    const r = fight(k, { ...stand, each: p => p.fight && L.sqMen(p).forEach(f => Object.assign(f, { spare: 0, mag: Math.min(f.mag, 3) })) });
    gone += r.pull;
  }
  ok('a squad that is nearly dry pulls back', gone >= 5, gone + ' of 6');
  {
    // what a patrol fires stays gone until it is back at the trucks
    let share = null;
    for (let k = 1; k <= 30 && share == null; k++) {
      const r = fight(k, { ...stand, run: 6 });
      const q = L.G().patrols[0];
      if (r.rounds > 10 && q.share != null) share = q.share;
    }
    ok('after a fight a patrol has less than before', share < 1 && share > 0, String(share));
    L.newGame(9);
    const H = L.G(),
      w = H.patrols.find(q => !q.convoy),
      c = H.patrols.find(q => q.convoy);
    Object.assign(w, { x: 3000, y: 3000, share: 0.2, mode: 'rest', until: H.t + 60, path: [], n: 6 });
    Object.assign(c, { x: 9000, y: 9000, out: 1e9 });
    L.step(1);
    ok('nothing comes back out in the woods', w.share === 0.2);
    let far = 0;
    for (let i = 0; i < 6 * 1440 && w.share != null; i++) (L.step(1), far++);
    ok('a patrol with little left goes to the truck stop for more', w.share == null, `after ${(far / 60).toFixed(1)} hours`);
  }
  const G = L.newGame(9),
    p = G.patrols[0];
  let medics = 0;
  for (let k = 0; k < 200; k++) medics += L.rolesOf({ id: 'P' + k, n: 7, special: 'rpk' }).includes('medic');
  ok('about half the squads have a medic', medics > 70 && medics < 130, medics + ' of 200');
  const roles = (q, k) => L.rolesOf({ id: 'Q' + k, n: 7, ...q });
  const guns = q => [...new Set(Array.from({ length: 60 }, (_, k) => roles(q, k)).flat())];
  ok('no PKM in a patrol on foot, but an RPK or an SVD', (g => g.includes('rpk') && g.includes('marksman') && !g.includes('gunner'))(guns({})));
  ok('nor in one from an earlier save', !roles({ special: 'gunner', roles: ['radio', 'gunner'] }, 1).includes('gunner'));
  ok(
    'PKMs at posts and in the convoy, no RPK',
    [{ lp: {} }, { convoy: true }].every(q => guns(q).includes('gunner') && !guns(q).includes('rpk')),
  );
  ok('UN squads always do', L.rolesOf({ id: 'P1', n: 7, army: 'un', special: 'gunner' }).includes('medic'));
  console.log([...said].filter(q => /shout|organ|charge/i.test(q)));
}
module.exports = { fight, L, SIX, sum, ok, bad };
if (bad.length) process.exit(1);
