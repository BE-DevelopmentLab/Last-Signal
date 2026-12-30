// The colonel's intent: node tools/unreal/aims.test.js
const L = require('./load-hooked.js')('newGame,step,dist,teamOf,PLACE,G:()=>G,INTENT,LO,SQ,loNote,aimStep,aimNow,aimStop,aimPapers,aimSigns,aimMan');
let bad = 0;
const ok = (n, v, more = '') => (console.log(v ? 'ok  ' : 'FAIL', n, more), v || bad++),
  steps = (n, each = () => 0) => {
    for (let i = 0; i < n && !L.G().over; i++) (L.step(1), each(L.G()));
  };
const told = (G, kind, at, id) => L.loNote(at, kind, id, { side: 1, open: 'rush', scene: false, told: G.t });
{
  const G = L.newGame(3);
  steps(1440);
  ok('left alone, he has them walk their round', !G.aim);
}
// Which aims follow from what: many small valleys
const count = (set, who) => {
  const c = {};
  for (let k = 1; k <= 60; k++) {
    const G = L.newGame(k);
    if (who) Object.assign(G.named.ri, { st: 'dead', after: 1, t: 0 });
    set(G);
    L.aimStep();
    if (G.aim) c[G.aim.kind] = (c[G.aim.kind] || 0) + 1;
  }
  return c;
};
const trucks = count(G => [1, 2].forEach(i => ((G.t += 200), told(G, 'convoy', { x: 4000, y: 4000 + i }, 'OPAL')))),
  posts = count(G => [1, 2].forEach(() => ((G.t += 200), told(G, 'post', G.posts[0], G.posts[0].id)))),
  after = count(G => [1, 2].forEach(() => ((G.t += 200), told(G, 'post', G.posts[0], G.posts[0].id))), 'choe');
ok('trucks that are stopped make him protect the road', trucks.road > 25 && !trucks.trap, JSON.stringify(trucks));
ok('posts that are hit make him set traps', posts.trap > 10 && !posts.road, JSON.stringify(posts));
ok('the major after him prefers traps and towns', after.trap + after.towns > posts.trap + (posts.towns || 0), JSON.stringify(after));
{
  // he goes by what was seen, not by where you are
  const G = L.newGame(8),
    H = JSON.stringify(G);
  G.t += 200;
  told(G, 'post', G.posts[0], G.posts[0].id);
  for (const t of G.teams) Object.assign(t, { x: 9000, y: 9000 });
  L.aimStep();
  const a = JSON.stringify([G.aim.kind, G.aim.x, G.aim.y]);
  const G2 = L.newGame(8);
  G2.t += 200;
  told(G2, 'post', G2.posts[0], G2.posts[0].id);
  for (const t of G2.teams) Object.assign(t, { x: 1000, y: 1000 });
  L.aimStep();
  ok('where your people really are makes no difference', a === JSON.stringify([G2.aim.kind, G2.aim.x, G2.aim.y]) && !!H);
}
{
  // a trap is really laid, can be noticed, and can be read about
  let laid = 0,
    sign = 0,
    read = 0,
    n = 0;
  for (let k = 1; k <= 12; k++) {
    const G = L.newGame(k);
    G.t += 200;
    told(G, 'post', G.posts[0], G.posts[0].id);
    G.aim = { kind: 'trap', who: 'ri', x: G.posts[0].x, y: G.posts[0].y, from: G.t, till: G.t + 2400 };
    G.aimT = G.t;
    n++;
    let s = false;
    steps(2300, g => (s = s || !!L.aimSigns(g.posts[0])));
    if (G.aim && G.aim.hid) laid++;
    if (s) sign++;
    G.aim = { ...(G.aim || {}), kind: 'trap', x: G.posts[0].x, y: G.posts[0].y, till: G.t + 100, read: false };
    const said = L.aimPapers(G.teams[0], 'a dead leader');
    if (/bait us/.test(said) && !L.aimPapers(G.teams[0], 'a dead leader')) read++;
  }
  ok('the trap is laid beside the post', laid >= n * 0.8, `${laid} of ${n}`);
  ok('and shows to whoever looks closely', sign >= n * 0.5, `${sign} of ${n}`);
  ok('papers give it away, once', read === n);
}
{
  // nothing breaks over ten days of raids, and it can be saved
  let kinds = {};
  for (let k = 1; k <= 4; k++) {
    const G = L.newGame(k * 5);
    for (let d = 0; d < 10 && !G.over; d++) {
      told(G, d % 3 ? 'post' : 'convoy', d % 3 ? G.posts[d % 2] : { x: 4000, y: 4500 }, d % 3 ? G.posts[d % 2].id : 'OPAL');
      steps(1440, g => g.aim && (kinds[g.aim.kind] = 1));
    }
    JSON.parse(JSON.stringify(G));
  }
  ok('over ten days he changes his mind', Object.keys(kinds).length >= 3, Object.keys(kinds).join());
}
{
  // what it does to an idle camp: how often the enemy finds it within eight days
  const found = on => {
    L.INTENT.on = on;
    let n = 0;
    for (let k = 1; k <= 24; k++) {
      const G = L.newGame(k);
      told(G, 'post', G.posts[0], G.posts[0].id);
      let f = false;
      steps(8 * 1440, g => (f = f || !!g.en.camp));
      if (f || G.over) n++;
    }
    return n;
  };
  const off = found(false),
    on = found(true);
  L.INTENT.on = true;
  ok('an idle camp is not found much more often', on <= off + 6, `${off} of 24 without, ${on} with`);
}
if (bad) process.exit(1);
