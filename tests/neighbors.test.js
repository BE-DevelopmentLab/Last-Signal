// The people of the towns and at camp on foot: their day, their talk with each other, and talking with you. Rules only, no screen.
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,teamOf,PLACE,F,BUILT,SOLIDS,LIFE,STRUCT,SUN,TALK,DAILY,fEnter,fStep,fLeave,peopleSet,campFolk,LIVES,use(g){G=g},townsfolk,outside,inWall,wetAt,dist,handsNear,handsDo,talkSay,talkChoices,talkerIn,startTalk,explode,scareAll,group}})()`,
);
let bad = 0;
const check = (name, ok, more = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, more);
};
L.BUILT.forEach((b, i) => {
  const s = L.STRUCT[b.kind];
  if (!s.open) L.SOLIDS.push({ o: { visible: true }, h: s.h * L.LIFE, x: b.x, y: b.y, w: b.w, d: b.d, r: b.r, m: s.m || 'wood', built: i });
});
const run = (s, each) => {
    for (let i = 0; i < s * 30 && L.F.t; i++) {
      L.fStep(1 / 30);
      if (each && each(i)) return true;
    }
    return false;
  },
  put = p => {
    Object.assign(L.F.t, { x: p.x, y: p.y, tasks: [], path: [] });
    L.F.men.forEach((m, i) => Object.assign(m, { x: p.x + i * 5, y: p.y, was: null, halt: null, goal: null }));
    L.F.cell = '';
  },
  start = (seed, id, hour = 12) => {
    const G = L.newGame(seed),
      t = L.teamOf('DEAN'),
      p = L.PLACE[id] || G.camp;
    G.t = hour * 60;
    G.law = [];
    for (const q of G.patrols) Object.assign(q, { x: 80, y: 80, path: [], mode: 'rest', until: 1e9, truck: false });
    Object.assign(t, { x: p.x + 60, y: p.y, tasks: [], path: [] });
    L.fEnter(t);
    L.fStep(0.01);
    return { G, t, o: G.towns.find(o => o.id === id) };
  };
const names = [];
for (const id of ['FLAGPOND', 'RICEBEND', 'RICECREEK', 'HIGGINS']) {
  start(5, id);
  const A = L.townsfolk(L.PLACE[id]),
    far = A.map(() => 0),
    was = A.map(m => ({ x: m.x, y: m.y })),
    jobs = new Set();
  let stuck = 0,
    wet = 0,
    out = 0,
    n = 0,
    said = 0;
  run(240, i => {
    if (i % 15) return false;
    A.forEach((m, k) => {
      far[k] += L.dist(m, was[k]);
      was[k] = { x: m.x, y: m.y };
      n++;
      if (m.in) return;
      out++;
      if (!m.path.length) jobs.add(m.job);
      if (m.chat && m.say && m.say.till > L.LIVES.s) said++;
      if (m.job !== 'home' && L.dist(m, m.step) > 15 && L.inWall(m.x, m.y, 0.5)) stuck++;
      if (L.wetAt(m.x, m.y)) wet++;
    });
    return false;
  });
  names.push(...A.map(m => m.name));
  check(
    `${id}: everyone gets about`,
    far.every(d => d > 60),
    `least ${Math.round(Math.min(...far))} m`,
  );
  check(`${id}: they do different jobs`, jobs.size >= 6, [...jobs].join(', '));
  check(`${id}: they talk with each other`, said > 0, said);
  check(`${id}: most are out by day`, out / n > 0.7, (out / n).toFixed(2));
  check(`${id}: nobody walks through a wall or stands in the creek`, stuck < n * 0.004 && wet < n * 0.006, `${stuck} and ${wet} of ${n}`);
  L.fLeave();
}
check('no two people have the same name', new Set(names).size === names.length, names.length);
{
  // the clock. Not in Flag Pond, where soldiers come to the post office after dark
  const { G } = start(6, 'RICEBEND', L.SUN.last - 1.2);
  const A = L.townsfolk(L.PLACE.RICEBEND),
    before = A.filter(m => !m.in).length;
  G.t = L.SUN.last * 60;
  run(150);
  check('they go in before curfew', before > 4 && A.every(m => m.in), `${before} out, then ${A.filter(m => !m.in).length}`);
  L.fLeave();
  start(6, 'RICEBEND', 23);
  check('and nobody is out at night', L.outside(L.PLACE.RICEBEND).length === 0);
  L.fLeave();
}
{
  // talking
  const { G, t, o } = start(7, 'FLAGPOND'),
    A = L.townsfolk(L.PLACE.FLAGPOND),
    spy = L.talkerIn('FLAGPOND'),
    talk = m => {
      L.F.talk = null;
      Object.assign(m, { in: false, path: [], chat: null });
      put({ x: m.x + 4, y: m.y });
      L.startTalk(m);
      return L.F.talk;
    },
    a = A.find(m => m.k !== spy),
    b = A.find(m => m.k !== spy && m !== a);
  o.ally = o.known = true;
  o.trust = 40;
  t.carry.food = 3;
  put({ x: a.x + 4, y: a.y });
  Object.assign(a, { in: false, path: [] });
  L.fStep(1 / 30);
  check(
    'someone close can be talked to',
    L.handsNear().some(q => q.do === 'talk'),
  );
  let T = talk(a);
  L.talkSay('life');
  check('asking after someone wins a little trust', o.trust === 40 + L.TALK.kind, T.text);
  L.talkSay('life');
  check('but only once a day', o.trust === 40 + L.TALK.kind);
  L.talkSay('food');
  check('so does food', o.trust > 42 && t.carry.food === 2, o.trust);
  o.need = { k: 'meds', n: 3, of: 3, by: G.t + 4000 };
  L.talkSay('need');
  check('they say what the town needs', /3 medicine/.test(T.text) && t.obs.some(e => e.kind === 'town' && e.need), T.text);
  const x0 = a.x;
  run(5);
  check('they stand still while you talk', L.F.talk === T && Math.abs(a.x - x0) < 0.1);
  o.trust = 90;
  const p = G.patrols[0];
  Object.assign(p, { x: L.PLACE.FLAGPOND.x + 1500, y: L.PLACE.FLAGPOND.y });
  T = talk(b);
  L.talkSay('soldiers');
  const e = t.obs.filter(e => e.kind === 'enemy').pop();
  check('a friend tells you where soldiers are, roughly', e && L.dist(e, p) <= L.TALK.off + 1 && !e.sure, T.text);
  o.trust = 30;
  T = talk(A[spy]);
  L.talkSay('soldiers');
  check('the one who informs says there are none', /Not a one/.test(T.text));
  const trust = o.trust;
  L.talkSay('life');
  check('and is curious about you', /How many of you/.test(T.text) && o.trust === trust);
  put({ x: a.x + 60, y: a.y + 60 });
  L.fStep(1 / 30);
  check('walking off ends it', !L.F.talk);
  let named = 0;
  o.trust = 40;
  for (let i = 0; i < 60; i++) {
    G.said = {};
    T = talk(a);
    L.talkSay('who');
    if (T.text.includes(A[spy].name)) named++;
  }
  check('they are often right about who informs, not always', named > 25 && named < 55, `${named} of 60`);
  Object.assign(p, { x: L.PLACE.FLAGPOND.x + 200, y: L.PLACE.FLAGPOND.y, out: 0 });
  L.F.talk = null;
  L.startTalk(a);
  check('nobody talks with soldiers close by', !L.F.talk);
  Object.assign(p, { x: 80, y: 80 });
  // a bang
  for (const m of A) if (m.in) Object.assign(m, { in: false, x: m.step.x, y: m.step.y });
  const busy = L.outside(L.PLACE.FLAGPOND).length;
  L.scareAll(L.PLACE.FLAGPOND);
  run(40);
  check('shots send them indoors', L.outside(L.PLACE.FLAGPOND).length < busy * 0.4, `${busy} out, then ${L.outside(L.PLACE.FLAGPOND).length}`);
  const copy = JSON.parse(JSON.stringify(G));
  check('what they told you is saved', copy.said && copy.said.FLAGPOND);
  L.fLeave();
}
{
  const { G } = start(8, 'CAMP');
  const c = L.campFolk();
  run(120);
  check(
    'the others at camp have things to do',
    c.people.length === 5 && new Set(c.people.map(m => m.job)).size > 1,
    c.people.map(m => m.name + ' ' + m.job).join(', '),
  );
  check(
    'and stay at camp',
    c.people.every(m => L.dist(m, G.camp) < 90),
  );
  L.fLeave();
}
process.exit(bad ? 1 : 0);
