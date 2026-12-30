// node raidplan.many.js [how many]. Planned raids with everything chosen by chance: nothing may break, and every raid has to come to an end
const { L, game, run } = require('./raidplan.test.js'),
  { PLACE, PLAN } = L,
  N = +process.argv[2] || 200, // and from which number on
  FROM = +process.argv[3] || 1,
  own = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const C = {},
  add = (k, n = 1) => (C[k] = (C[k] || 0) + n);
let bad = 0;
for (let s = FROM; s < FROM + N; s++) {
  const r = own(s * 7919),
    one = A => A[Math.floor(r() * A.length)],
    any = () => ({ x: 500 + r() * 9000, y: 500 + r() * 9000 }),
    T = ['careful', 'hothead', 'proud', 'steady'];
  let G,
    did = [];
  try {
    const q = game(s, {
      trait: [one(T), one(T)],
      skill: 0.3 + r() * 0.6,
      trust: 30 + r() * 65,
      team: r() * 90,
      guards: 3 + Math.floor(r() * 8),
      quiet: r() < 0.5,
    });
    G = q.G;
    const p2 = G.posts[1];
    G.known.posts.push({ id: p2.id, x: p2.x, y: p2.y, t: G.t });
    const c = L.planCall(
      q.p,
      q.groups.slice(0, r() < 0.3 ? 1 : 2).map(g => g.id),
      { host: 'EMILY', at: r() < 0.5 ? PLACE.STORE : undefined },
    );
    if (!c.ok) {
      add('not called');
      continue;
    }
    run(G, 1200, () => !G.plan || G.plan.st === 'meeting');
    if (!G.plan || G.plan.st !== 'meeting') {
      add('no meeting');
      if (G.plan && !G.over) throw Error('nobody comes, and it does not end: ' + G.plan.st);
      continue;
    }
    const pl = G.plan,
      set = o => {
        did.push(JSON.stringify(o));
        return L.planSet(o);
      };
    for (let i = 0; i < 14; i++) {
      const a = one(pl.parts) || {},
        near = { x: pl.target.x + (r() - 0.5) * 1500, y: pl.target.y + (r() - 0.5) * 1500 };
      set(
        one([
          { do: 'goal', v: one(['gen', 'loot', 'free', 'clear']) },
          { do: 'at', v: G.t + r() * 2000 },
          { do: 'tell', v: one(['all', 'part']) },
          { do: 'drill', v: Math.floor(r() * 4) },
          { do: 'look', v: one([null, a.who]) },
          { do: 'more', x: p2.x, y: p2.y },
          { do: 'after', ...any() },
          { do: 'spare', ...near },
          { do: 'add', who: one([...pl.here, 'EMILY', 'BRAD']), job: one(['assault', 'flank', 'block', 'over', 'divert']) },
          { do: 'part', id: a.id, job: one(['assault', 'flank', 'block', 'over', 'divert']) },
          { do: 'part', id: a.id, by: one(['foot', 'car', 'truck']) },
          { do: 'part', id: a.id, rally: near },
          { do: 'part', id: a.id, route: [near, any()].slice(0, 1 + Math.floor(r() * 2)) },
          { do: 'part', id: a.id, pos: near },
          { do: 'part', id: a.id, fire: true },
          { do: 'part', id: a.id, stop: one(['fire', 'tree', 'car', 'charge']) },
          { do: 'part', id: a.id, if: one(['trucks', 'quiet', 'hit']), then: one([null, 'hold', 'back', 'join']) },
          { do: 'part', id: a.id, off: r() < 0.3 },
          { do: 'part', id: a.id, early: Math.floor(r() * 60) },
        ]),
      );
    }
    let ok = false;
    for (let i = 0; i < 4 && !ok; i++) ok = L.planAgree().ok;
    if (!ok) {
      add('refused');
      continue;
    }
    add('agreed');
    const w = r();
    run(G, 4000, () => {
      if (!G.plan) return true;
      if (w < 0.15 && pl.st === 'set' && G.t > pl.at - 60 && G.t < pl.at - 59) L.planWord('off');
      if (w > 0.15 && w < 0.6 && pl.st === 'set' && !pl.word && G.t >= pl.at) L.planWord('go');
      if (w > 0.9 && pl.st === 'run' && G.t > pl.at + 12) L.planWord('back');
      return pl.st === 'after';
    });
    JSON.parse(JSON.stringify(G));
    if (G.over) add('game over');
    else if (!G.plan) add('called off, or it came to nothing');
    else if (pl.st !== 'after') throw Error('it does not end: ' + pl.st + ' ' + pl.parts.map(a => a.st));
    else {
      add(pl.goal + (pl.win ? ' won' : ' lost'));
      add('people lost', pl.sum.lost);
      if (pl.onward) add('went on to a second place');
      if (pl.leak) add('given away');
      if (pl.looked) add('last look');
      const g = L.planShare(one(['us', 'even', 'them']), one([null, 'me', q.groups[0].id]));
      if (!g.ok) throw Error(g.why);
    }
    if (!G.over && !run(G, 1500, () => q.groups.every(g => g.over || !g.task || g.task.kind === 'watch')))
      throw Error('a group does not get home: ' + q.groups.map(g => g.task && g.task.kind));
    for (const g of q.groups) if (g.part) throw Error('a group is still cut in two');
  } catch (e) {
    bad++;
    if (bad < 6) console.log('FAIL', s, e.message, (e.stack || '').split('\n').slice(1, 3).join(' '), did.slice(-3).join(' '));
  }
}
console.log(JSON.stringify(C, null, 1));
console.log(bad ? bad + ' of ' + N + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
