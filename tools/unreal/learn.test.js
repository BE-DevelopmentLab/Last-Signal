// The enemy learns your style: node tools/unreal/learn.test.js
const load = require('./load-hooked.js'),
  NAMES = 'newGame,step,group,teamOf,F,fEnter,fStep,fLeave,volley,squads,woodAt,wetAt,dist,headTo,P,fitGame,G:()=>G,use(g){G=g}',
  L = load(NAMES + ',LO,INTENT,SQ,loNote,loGone,loReady,loStep,loSigns,loSight,loPost,loAlike,loOf,loTurn,killFoe'),
  OLD = load(NAMES, true);
const { F, LO } = L;
let bad = 0;
const ok = (n, v, more = '') => (console.log(v ? 'ok  ' : 'FAIL', n, more), v || bad++);
let seed = 5;
Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
const N = Math.PI, // headings: 0 is one way along the map, PI the other
  raid = (G, side, more = {}) => {
    G.t += 1440;
    const p = G.posts[0];
    return L.loNote(p, 'post', p.id, { side, open: 'rush', told: G.t + 60, scene: false, ...more });
  },
  later = (G, m) => {
    G.t += m;
    G.lore.next = 0;
    L.loStep();
  };
const game = () => {
  const G = L.newGame(7);
  for (const t of G.teams) t.path = [];
  return G;
};
{
  const G = game();
  raid(G, 1);
  raid(G, 1.2);
  later(G, 1200);
  ok('two alike change nothing at the posts', !G.lore.ready.side && !L.loSigns(G.posts[0]));
  raid(G, 0.9);
  later(G, 70);
  ok('after three they are getting ready, but it takes time', !!G.lore.ready.side && !L.loReady('side'));
  later(G, LO.spread[1]);
  ok('and then they are ready on that side', !!L.loReady('side') && L.loTurn(L.loReady('side').v, 1) < 0.5);
  ok('who watches the post sees it', /sandbags/.test(L.loSigns(G.posts[0])), L.loSigns(G.posts[0]));
  const p = { ...G.posts[0], lp: G.posts[0], id: 'LP1' },
    A = Array.from({ length: 7 }, (_, i) => L.loPost(p, i)),
    there = A.filter(q => L.loTurn(Math.atan2(q.x, q.y), 0.9) < 1).length;
  ok('most of the guards stand there', there >= 4, there + ' of 7');
  const at = a => ({ x: p.x + Math.sin(a) * 200, y: p.y + Math.cos(a) * 200 });
  ok('they see further there and less on the other side', L.loSight(p, at(1)) > L.loSight(p, at(1 + N)));
  const H = JSON.parse(JSON.stringify(G));
  ok('it is kept in a saved game', !!H.lore.ready.side);
  later(G, LO.fades + 10);
  ok('a quiet week and they forget', !L.loReady('side') && !L.loSigns(G.posts[0]));
}
{
  const G = game();
  [0, 1.6, 3.1, 4.7, 0.2, 2].forEach((s, i) => raid(G, s, { open: ['rush', 'sniper', 'charge', 'quiet', 'sniper', 'rush'][i], hour: i % 2 ? 'day' : 'night' }));
  later(G, 3000);
  ok('changing the side, the hour and the way keeps them guessing', !['side', 'hour', 'open'].some(k => G.lore.ready[k]), Object.keys(G.lore.ready).join());
}
{
  const G = game();
  for (let i = 0; i < 3; i++) {
    const r = raid(G, 1, { told: G.t + 1e4, id: 'LP1' });
    L.loGone({ id: 'LP1' });
    ok(`nobody left to tell it (${i + 1}): the side is not known`, r.side === null && r.scene);
  }
  later(G, 3000);
  ok('so they do not learn the side', !G.lore.ready.side);
  ok('but the hour they do', !!G.lore.ready.hour);
}
{
  // teach them one habit, then break it
  const G = game();
  for (let i = 0; i < 3; i++) raid(G, 1, { hour: i % 2 ? 'day' : 'night' });
  later(G, 100);
  later(G, 1500);
  const p = { ...G.posts[0], lp: G.posts[0], id: 'LP1' };
  ok('coming from the other side then pays', L.loSight(p, { x: p.x + Math.sin(1 + N) * 200, y: p.y + Math.cos(1 + N) * 200 }) < 0.75);
}
{
  // a real attack on foot is written down as it was
  let n = 0,
    right = 0,
    told = 0;
  for (let k = 1; k <= 12; k++) {
    const G = L.newGame(k * 13),
      six = ['EMILY', 'BRAD', 'DEREK', 'JAKE'].map(L.teamOf),
      p = G.posts[0],
      a = k * 0.52;
    L.group(six);
    const t = six[0];
    G.t = 14 * 60;
    for (const q of G.patrols) Object.assign(q, { x: 100, y: 100, path: [], mode: 'rest', until: 1e9, truck: false });
    Object.assign(t, { x: p.x + Math.sin(a) * 90, y: p.y + Math.cos(a) * 90, path: [], tasks: [] });
    if (L.wetAt(t.x, t.y)) continue;
    L.fEnter(t);
    F.rule = 'ambush';
    F.say = () => 0;
    for (let i = 0; i < 1500 && !(G.lore && G.lore.raids.length); i++) {
      if (i === 30) L.volley();
      L.fStep(1 / 30);
    }
    const r = G.lore && G.lore.raids[0];
    L.fLeave();
    if (!r) continue;
    n++;
    if (r.id === p.id && r.kind === 'post' && r.side != null && L.loTurn(r.side, a) < 0.6 && r.hour === 'day') right++;
    if (r.told > G.t) told++;
  }
  ok('an attack on foot is noted with its side, hour and target', n >= 6 && right >= n * 0.8, `${right} of ${n}`);
  ok('and nobody elsewhere knows of it yet', told === n);
}
{
  // without raids the valley is as it was, day after day
  const run = (X, k) => {
    seed = k;
    const G = X.newGame(k);
    for (let i = 0; i < 5 * 1440; i++) X.step(1);
    const g = JSON.parse(JSON.stringify(X.G()));
    delete g.lore;
    return [g.t, g.teams, g.posts, g.towns, g.patrols.map(p => [p.x, p.y, p.n, p.mode]), g.en].map(v => JSON.stringify(v)).join();
  };
  LO.on = L.INTENT.on = L.SQ.on = false;
  ok(
    'switched off, five days are as they were',
    [3, 4].every(k => run(L, k) === run(OLD, k)),
  );
  LO.on = true;
}
if (bad) process.exit(1);
