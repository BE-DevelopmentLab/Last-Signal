// Seeing, hiding, being chased and what reports are worth, without a screen: node stealth.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,step,order,teamOf,startHunt,brushAt,woodAt,wetAt,exposure,visR,bestCover,chaseOrder,CHASE,coverTracks,layTracks,countOf,gradeOf,regrade,agreeing,isWary,spotRange,seenFrom,fEnter,fStep,fLeave,F,lead,canSee,loseChance,dist,PLACE,STEALTH,W}})()`,
);
const { dist, PLACE, STEALTH, F } = L;
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const only = (G, ...ids) => {
  for (const p of G.patrols) if (!ids.includes(p.id)) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
  return G.patrols.filter(p => ids.includes(p.id));
};
// a spot near the middle of the map that passes the test
const find = (ok, k = 0) => {
  for (let i = 0; i < 60000; i++) {
    const q = { x: 2500 + ((i * 137.5) % 5000), y: 2500 + ((i * 71.3) % 5000) };
    if (ok(q) && !k--) return q;
  }
  throw new Error('no such spot');
};
const noon = 12 * 60,
  thick = q => L.brushAt(q.x, q.y) > 0.9 && L.woodAt(q.x, q.y) < 0.3,
  bare = q => !L.wetAt(q.x, q.y) && L.woodAt(q.x, q.y) < 0.3 && [0, 8, -8].every(d => L.brushAt(q.x + d, q.y) + L.brushAt(q.x, q.y + d) < 0.1);

{
  L.newGame(5);
  let n = 0,
    s = 0;
  for (let i = 0; i < 4000; i++) {
    const b = L.brushAt(2000 + ((i * 97) % 6000), 2000 + ((i * 61) % 6000));
    n += b > 0.6;
    s += b < 0.05;
  }
  check('there is thick brush, and there is bare ground', n > 300 && s > 800, `${(n / 40).toFixed(0)}% thick, ${(s / 40).toFixed(0)}% bare`);
  const q = find(thick);
  check('it is always in the same place', L.brushAt(q.x, q.y) === (L.newGame(6), L.brushAt(q.x, q.y)));
}
// On foot: one person at q, and a patrol of six at a distance, walking past
const foot = (q, { low = true, gap = 110, sec = 14, gait = 'hidden', move = 0, dog = 0, pass = true, t0 = noon, who = 'AMANDA' } = {}) => {
  const G = L.newGame(7),
    t = L.teamOf(who),
    [p] = only(G, 'JADE');
  G.t = t0;
  Object.assign(t, { x: q.x, y: q.y });
  Object.assign(p, {
    x: q.x + (pass ? -60 : 0),
    y: q.y - gap,
    n: 6,
    mode: 'route',
    path: pass ? [{ x: q.x + 90, y: q.y - gap }] : [],
    until: 1e9,
    dog: dog ? 1e9 : 0,
    truck: false,
  });
  if (!pass) p.mode = 'rest';
  L.fEnter(t);
  F.rule = low ? 'ambush' : 'attack';
  F.lamp = false;
  let wary = false,
    came = 1e9;
  for (let i = 0; i < sec * 30; i++) {
    t.drive.gait = gait;
    t.drive.x = move ? Math.sin(i / 60) * move : 0;
    L.fStep(1 / 30);
    if (i % 3 === 0) L.step(0.02);
    if (L.isWary(p)) wary = true;
    for (const f of F.foes) came = Math.min(came, dist(f, L.lead() || t));
    if (F.hot()) break;
  }
  const r = { caught: F.hot(), wary, came, from: L.lead() ? L.seenFrom() : 0 };
  L.fLeave();
  return r;
};
const rate = (n, f) => {
  let k = 0;
  for (let i = 0; i < n; i++) k += !!f(i);
  return k;
};
{
  const see = (a, b) => L.canSee({ x: a.x, y: a.y - 100 }, a, 4),
    T = [0, 1, 2, 3, 4, 5].map(i => find(q => thick(q) && see(q), i * 9)),
    B = [0, 1, 2, 3, 4, 5].map(i => find(q => bare(q) && see(q), i * 9)),
    a = rate(24, i => foot(T[i % 6], { gap: 60 }).caught),
    b = rate(24, i => foot(B[i % 6], { gap: 60 }).caught),
    c = rate(24, i => foot(T[i % 6], { gap: 60, low: false, gait: 'careful' }).caught);
  check('lying in thick brush hides you from a patrol that would see you in the open', a < b * 0.5, `caught ${a} of 24, against ${b} in the open`);
  check('standing up in it does not', c > a, `${c} of 24`);
  const lie = foot(T[0], { gap: 400, sec: 1 }).from,
    up = foot(B[0], { gap: 400, sec: 1, low: false, gait: 'careful' }).from;
  check('people are told how far off they can be seen', lie < up * 0.5, `${Math.round(lie)} m lying in brush, ${Math.round(up)} m standing in the open`);
  const w = rate(24, i => foot(T[i % 6], { gap: 45, sec: 22, move: 1, gait: 'careful' }).wary);
  check('a patrol that half notices something stops to look', w > 4, `${w} of 24`);
  const nose = rate(12, i => foot(T[i % 6], { gap: 40, pass: false, dog: 1, sec: 25 }).wary),
    none = rate(12, i => foot(T[i % 6], { gap: 40, pass: false, sec: 25 }).wary);
  check('a dog finds people that brush hides', nose > none, `${nose} of 12, against ${none} without a dog`);
}
// On the map
{
  const G = L.newGame(9),
    t = L.teamOf('AMANDA'),
    a = find(thick),
    b = find(q => bare(q) && [14, -14].every(d => L.brushAt(q.x + d, q.y) + L.brushAt(q.x, q.y + d) < 0.1));
  G.t = noon;
  const ex = q => (Object.assign(t, { x: q.x, y: q.y, still: 1, hide: 0 }), L.exposure(t));
  check('a group that stops in brush is harder to see', ex(a) < ex(b) * 0.8, `${ex(a).toFixed(2)} against ${ex(b).toFixed(2)}`);
}
// 60 chases for each way of getting out of one
{
  const chase = (how, dog) => {
    let lost = 0,
      sent = 0;
    for (let i = 1; i <= 60; i++) {
      const G = L.newGame(i * 77),
        t = L.teamOf('AMANDA'),
        [p] = only(G, 'JADE');
      G.t = noon;
      G.camp.operator = 'rachel';
      const q = how === 'house' ? { x: PLACE.RICEBEND.x + 700, y: PLACE.RICEBEND.y } : find(o => L.woodAt(o.x, o.y) > 0.4 && !L.wetAt(o.x, o.y), i * 40);
      Object.assign(t, { x: q.x, y: q.y, radio: 'ham', charge: 100 });
      Object.assign(p, { x: q.x + 260, y: q.y + 60, n: 6, dog: dog ? 1e9 : 0, path: [] });
      Object.assign(
        G.towns.find(o => o.id === 'RICEBEND'),
        { ally: true, known: true, trust: 50 },
      );
      L.startHunt(p, t);
      if (how) {
        const p2 = p,
          ks = L.CHASE[how].to(t, p2);
        if (!ks) continue;
        Object.assign(t, { tasks: ks, path: [] });
      }
      sent++;
      for (let k = 0; k < 160 && t.hunt && G.teams.includes(t); k++) L.step(0.5);
      if (G.teams.includes(t) && !t.hunt && t.people.length && !t.obs.concat(G.log).some(o => /Fight at|CONTACT/.test(o.text + o.say))) lost++;
    }
    return { lost, sent, text: `${lost} of ${sent}` };
  };
  const run = chase(''),
    runDog = chase('', 1),
    ground = chase('ground'),
    water = chase('water'),
    waterDog = chase('water', 1),
    house = chase('house'),
    dog = chase('ground', 1);
  console.log(
    '     got away within 80 minutes: running',
    run.text,
    '| running, dog',
    runDog.text,
    '| ground',
    ground.text,
    '| water',
    water.text,
    '| friends',
    house.text,
    '| ground, dog',
    dog.text,
    '| water, dog',
    waterDog.text,
  );
  check('every way out works sometimes and none always', [ground, water, house].every(c => c.lost > c.sent * 0.25) && ground.lost < ground.sent);
  check('water beats going to ground when they have a dog', waterDog.lost / waterDog.sent > dog.lost / dog.sent);
}
{
  const G = L.newGame(4),
    t = L.teamOf('AMANDA');
  Object.assign(t, { x: 5000, y: 5000 });
  for (let i = 0; i < 6; i++) {
    t.x += 95;
    L.layTracks();
  }
  const was = G.tracks.reduce((s, k) => s + k.s, 0);
  L.coverTracks(t);
  check('covering tracks leaves less to follow', G.tracks.reduce((s, k) => s + k.s, 0) < was * 0.5 && G.tracks.some(k => k.cut));
}
// Counting and grading
{
  const G = L.newGame(8),
    [p] = only(G, 'JADE'),
    scout = L.teamOf('DEREK'),
    amanda = L.teamOf('AMANDA');
  p.n = 7;
  const err = (t, d, h) => {
    G.t = h * 60;
    Object.assign(t, { x: 4000, y: 4000, still: 1 });
    Object.assign(p, { x: 4000 + d, y: 4000 });
    let s = 0;
    for (let i = 0; i < 200; i++) s += Math.abs(L.countOf(t, p).n - 7);
    return s / 200;
  };
  const near = err(scout, 250, 12),
    far = err(amanda, 800, 12),
    dark = err(amanda, 400, 23);
  check(
    'counts are exact up close and guesses far off or in the dark',
    near === 0 && far > 0.4 && dark > 0.4,
    `out by ${near}, ${far.toFixed(1)} and ${dark.toFixed(1)} soldiers of 7`,
  );
}
{
  const watch = (who, h) => {
    const G = L.newGame(12),
      t = L.teamOf(who);
    only(G);
    G.t = h * 60;
    const k = PLACE.CHURCH || PLACE.STORE;
    Object.assign(t, { x: k.x + 230, y: k.y, policy: 'silent' });
    L.order(t, { kind: 'observe', x: k.x, y: k.y, spot: { x: k.x + 230, y: k.y } }, { byRunner: true });
    for (let i = 0; i < 700 && !t.obs.some(o => o.report); i++) L.step(0.5);
    const o = t.obs.find(q => q.report);
    return { G, t, r: o && o.report };
  };
  const night = watch('AMANDA', 23),
    day = watch('DEREK', 10); // last, because its game goes on below
  check(
    'a scout by day sees better than others by night',
    day.r && night.r && day.r.grade[0] < night.r.grade[0],
    `${day.r && day.r.grade} against ${night.r && night.r.grade}`,
  );
  const { G, r } = day;
  G.reports.push(r);
  const first = r.grade;
  G.reports.push({ ...r, id: 999, team: 'JAKE' });
  L.regrade();
  const second = r.grade;
  G.t += 3000;
  L.regrade();
  check('a second source raises a report, and age lowers it', first[1] === '3' && second[1] === '2' && r.grade[1] === '3', `${first}, ${second}, ${r.grade}`);
  JSON.stringify(G);
}
console.log(bad ? bad + ' failed' : 'all good');
process.exitCode = bad ? 1 : 0;
