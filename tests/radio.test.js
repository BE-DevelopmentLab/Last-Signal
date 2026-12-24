// Channels, key list, bearings, decoys and calls, one situation at a time and without a screen: node radio.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m.map(q=>q.map(()=>-1))});return {newGame,step,order,teamOf,newKey,transmit,node,keyOf,drop,answerCall,crossings,risk,applyBook,fitGame,enemyTalk,enemyKey,addIntercept,patrolLost,sendFree,pathLoss,inMap,wetAt,hAt,P,dist,PLACE,ONAIR,CON,get G(){return G}}})()`,
);
const { dist, PLACE, ONAIR } = L;
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const run = (G, min, until = () => false) => {
  for (let i = 0; i < min * 2 && !G.over; i++) {
    L.step(0.5);
    if (until()) return true;
  }
  return false;
};
const quiet = G => {
  for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
};
const said = (G, re) => G.log.some(l => re.test(l.text)),
  knew = (G, re) => G.truth.some(l => re.test(l.text));
// A place the first post certainly hears
const loud = G => ({ id: 'camp', x: G.posts[0].x + 500, y: G.posts[0].y, h: 4, kinds: ['ham'], pw: 'hi' });

{
  // one short order on a fresh channel is usually missed, a long talk is not
  const share = (text, n) => {
    let k = 0;
    for (let i = 1; i <= 200; i++) {
      const G = L.newGame(i * 31);
      for (let j = 0; j < n; j++) L.transmit([loud(G)], text, { key: 1 });
      k += !!L.keyOf(1).found;
    }
    return k / 200;
  };
  const a = share('RACHEL HOLD', 1),
    b = share('RACHEL MOVE GRID ONE TWO THREE FOUR THEN RETURN', 3);
  check('a short message on a new channel is often missed', a > 0.1 && a < 0.65, a);
  check('talk long enough and they find the channel', b > 0.95, b);
  const G = L.newGame(8);
  L.transmit([loud(G)], 'HELLO OUT THERE', {});
  check('a message in the clear is always heard', G.lastTx.heard > 0);
}
{
  const G = L.newGame(12);
  quiet(G);
  const k2 = L.newKey('Two', 'keyword', 'QZJXKVB', true),
    t = L.teamOf('EMILY'),
    n = L.teamOf('AMANDA');
  run(G, 1);
  L.order(t, { kind: 'move', x: 4000, y: 3000 });
  Object.assign(t, { x: 4000, y: 3000, policy: 'silent', path: [], tasks: [{ kind: 'overwatch', x: 4000, y: 3000, there: true }] }); // a post to stay at
  run(G, 1);
  const k3 = L.newKey('Three', 'keyword', 'PLMOKNI', true); // Emily left without this one
  run(G, 1440);
  check('everyone moves to the next key together', G.key === k2.id && t.key === k2.id && n.key === k2.id);
  run(G, 1440);
  check('someone who left before a key was listed does not have it', G.key === k3.id && t.key === k2.id && n.key === k3.id);
  check('every key has its own channel', new Set(G.keys.map(k => k.freq)).size === 3);
  for (let i = 0; i < 9; i++) L.newKey('x' + i, 'shift', '3', true);
  check('the list is only so long', G.sched.length === ONAIR.book);
}
{
  // two people hear the same post
  const at = (p, q) => ({ x: p.x + Math.cos(q) * 1500, y: p.y + Math.sin(q) * 1500 });
  let near = 0,
    n = 0;
  for (let i = 1; i <= 40; i++) {
    const G = L.newGame(i * 77);
    quiet(G);
    const lp = G.posts[0],
      // the camp and the listener stand where the hills let the post through, a good angle apart
      hears = [...Array(36)].map((_, k) => (k * Math.PI) / 18).filter(q => L.pathLoss(at(lp, q), 4, lp, 9, 146) < 135),
      square = ([q, o]) => Math.abs(Math.sin(q - o)),
      [q0, q1] = hears.flatMap(q => hears.map(o => [q, o])).reduce((a, b) => (square(b) > square(a) ? b : a), [0, 0]);
    G.posts[1].down = 1e9;
    G.camp.scanner = true;
    Object.assign(G.camp, at(lp, q0));
    for (const q of G.teams) Object.assign(q, { x: G.camp.x, y: G.camp.y });
    const t = L.teamOf('RACHEL');
    Object.assign(t, { ...at(lp, q1), radio: 'ham', policy: 'silent' });
    L.order(t, { kind: 'listen', x: t.x, y: t.y }, { byRunner: true });
    run(G, 3);
    for (let j = 0; j < 4; j++) L.enemyTalk('JADE PATROL PASSING STORE NOTHING SEEN', PLACE.STORE, 'JADE');
    if (L.crossings().length) check('bearings from the field are not known before they are reported', false);
    run(G, ONAIR.listen + 5);
    Object.assign(t, { x: G.camp.x, y: G.camp.y });
    run(G, 6);
    const x = L.crossings()[0];
    if (!x) continue;
    n++;
    near += dist(x, lp) < 450;
  }
  check('crossed bearings point at the post', n > 30 && near / n > 0.8, `${near} within 450 m of ${n} crossings`);
}
{
  let sent = 0,
    smashed = 0,
    home = 0;
  for (let i = 1; i <= 20; i++) {
    const G = L.newGame(i * 13);
    G.decoys.push({ id: 900, x: PLACE.EASTTOP.x, y: PLACE.EASTTOP.y, end: G.t + ONAIR.decoy.life, next: G.t + 20 });
    G.camp.operator = null;
    run(G, ONAIR.decoy.life - 10, () => {
      if (G.patrols.some(p => p.goal && dist(p.goal, PLACE.EASTTOP) < 1500 && /search/.test(p.mode))) sent |= 1 << i;
      return false;
    });
    home += !!G.over;
    smashed += knew(G, /found the decoy/);
  }
  const k = [...sent.toString(2)].filter(c => c === '1').length;
  check('a decoy draws patrols to it', k >= 15, `${k} of 20, smashed in ${smashed}, camp lost in ${home}`);
}
{
  let real = 0,
    bait = 0,
    wordReal = 0,
    wordBait = 0,
    met = 0,
    trap = 0,
    burned = 0;
  const N = 120;
  for (let i = 1; i <= N; i++) {
    const G = L.newGame(i * 17);
    for (const p of G.patrols) Object.assign(p, { mode: 'rest', until: 1e9 });
    Object.assign(G.camp, { batt: 99, food: 999 });
    G.safe = 'BRAMBLE';
    L.newKey('Later', 'keyword', 'QZJXKVB', true);
    run(G, 1);
    const t = L.teamOf('RACHEL');
    L.order(t, { kind: 'move', x: 4000, y: 3000 });
    t.x = 4000;
    t.y = 3000;
    L.drop(t, L.P('rachel'), 'captured');
    G.teams = G.teams.filter(q => q !== t);
    if (!run(G, 4000, () => !!G.call)) continue;
    const c = G.call;
    c.real ? real++ : bait++;
    burned += !c.real && L.keyOf(1).burned && L.keyOf(2).burned;
    let w = /BRAMBLE/.test(c.heard);
    if (!w) {
      L.answerCall('safe');
      run(G, 8);
      w = G.call && /BRAMBLE/.test(G.call.heard);
    }
    c.real ? (wordReal += !!w) : (wordBait += !!w);
    if (!G.call) continue;
    const r = L.answerCall('meet', 'SAWMILL');
    if (!r.ok) continue;
    if (c.real) met += run(G, 700, () => L.teamOf('RACHEL') && dist(L.teamOf('RACHEL'), PLACE.SAWMILL) < 100);
    else trap += run(G, 900, () => G.patrols.some(p => p.mode === 'ambush' && dist(p, PLACE.SAWMILL) < 300));
  }
  check('some calls are real and some are bait', real > 15 && bait > 30, `${real} real, ${bait} bait of ${N}`);
  check('only the real ones know the safe word', wordReal > real * 0.95 && !wordBait, `${wordReal} and ${wordBait}`);
  check('a prisoner gives away every key they carried', burned === bait);
  check('someone who got away goes where you say', met > real * 0.7, `${met} of ${real}`);
  check('bait brings a patrol to that place', trap > bait * 0.7, `${trap} of ${bait}`);
}
{
  const G = L.newGame(21);
  quiet(G);
  G.camp.scanner = true;
  const k = L.enemyKey();
  k.known = true;
  for (const id of ['JADE', 'IRON']) {
    L.addIntercept({ t: G.t, c: [1, 2, 3], k: k.id, freq: k.freq, at: PLACE.STORE, pid: id, plain: 'x' }, null);
    L.patrolLost(
      G.patrols.find(p => p.id === id),
      { x: 100, y: 100 },
    );
  }
  run(G, 1);
  check('use what you read twice and they plan a new code', G.en.rekey > 0);
  run(G, ONAIR.rekey[1] + 1);
  const n = L.enemyKey();
  check('then the old key opens nothing new', n.id !== k.id && !n.known && n.freq !== k.freq && n.p === k.p);
}
{
  const G = L.newGame(4);
  const r = L.risk('RACHEL MOVE STORE', { key: 1 });
  check('you are not told about posts nobody has found', r.ears === 0 && r.found === 0);
  G.known.posts.push(...G.posts.map(p => ({ id: p.id, x: p.x, y: p.y, t: 0 })));
  const all = L.risk('RACHEL MOVE STORE', { key: 1, from: { ...loud(G), aim: null } });
  check('and are told once they have been', all.ears >= 1 && all.found === 2);
  // a game saved before this version
  const s = JSON.parse(JSON.stringify(G));
  for (const q of ['sched', 'safe', 'decoys', 'call']) delete s[q];
  delete s.camp.decoys;
  s.keys.forEach(q => (delete q.freq, delete q.sec));
  s.ekeys.forEach(q => (delete q.p, delete q.freq));
  s.teams.forEach(q => (delete q.sched, delete q.safe));
  Object.assign(G, s);
  for (const q of ['sched', 'safe', 'decoys', 'call']) if (!(q in s)) delete G[q];
  L.fitGame(G);
  run(G, 3000);
  check('an older saved game carries on', G.keys[0].freq > 144 && L.enemyKey().freq > 150 && Array.isArray(G.sched));
}
process.exit(bad ? 1 : 0);
