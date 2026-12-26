// Raids on the camp fought on foot, without a screen: node raid.test.js <fights of each kind>, then cabin or camp for only those
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {S,newGame,step,group,teamOf,volunteer,isIdle,campTeams,campPeople,atCamp,giveRadio,F,FIELD,RAID,TUNE,viaDoor,fEnter,fStep,fLeave,lead,standing,breakAway,squads,core,capOf,loadOf,wetAt,woodAt,dist,P,raidFight,raidAuto,raidAsks,raidOn,raiders,raidLoad,raidStep,setFallback,fallback,canPack,fitGame,use(g){G=g},G:()=>G}})()`,
);
const { F, RAID, dist } = L;
const runs = +process.argv[2] || 12;
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const run = (min, until) => {
  for (let i = 0; i < min * 4 && !L.G().over; i++) {
    if (until()) return true;
    L.step(0.25);
  }
  return until();
};
let tents = false; // whether they live in a camp in the woods instead of the cabin
// A new game with a raid of so many squads just setting off for the camp
function raid(seed, squads = 2, h = 14, ask = true) {
  L.S.raidAsk = ask;
  const G = L.newGame(seed);
  if (tents) {
    G.cabin.st = 'left';
    Object.assign(G.camp, { x: G.camp.x + 700, y: G.camp.y + 100 });
    for (const t of G.teams) Object.assign(t, { x: G.camp.x, y: G.camp.y });
  }
  G.t = h * 60;
  // the first map has one patrol that walks, so more squads are copies of it
  const one = G.patrols.find(p => !p.convoy);
  G.patrols = Array.from({ length: squads }, (_, i) => ({ ...one, id: ['JADE', 'IRON', 'PINE'][i], n: 6, truck: false }));
  let a = seed * 0.7;
  const c = G.camp;
  while (L.wetAt(c.x + Math.cos(a) * 850, c.y + Math.sin(a) * 850)) a += 0.3;
  const at = { x: c.x + Math.cos(a) * 850, y: c.y + Math.sin(a) * 850 };
  G.en.camp = { x: c.x, y: c.y };
  G.en.raid = 1;
  G.en.asm = { ...at, by: 0, go: 1 };
  for (const p of G.patrols.slice(0, squads)) Object.assign(p, { ...at, mode: 'gather', path: [], order: null });
  return G;
}
// Plays it in real time. think: what the player does each step
function play(G, think, secs = 400) {
  const t = L.raidFight();
  L.fEnter(t);
  F.rule = 'ambush';
  let s = 0;
  for (; s < secs && F.t && !G.over && L.raidOn(); s += 1 / 30) {
    think(t, s);
    L.fStep(1 / 30);
    if (!F.t || G.over || !G.teams.includes(t)) break;
    L.step(((F.hot() ? L.FIELD.fightPerSec : L.FIELD.minPerSec) * 1) / 30);
  }
  const state = G.over ? 'lost' : G.raid ? G.raid.state : 'none';
  L.fLeave();
  return { t, s, state: G.over ? 'lost' : state };
}
const toward = (t, q) => {
  const l = L.lead();
  if (!l) return;
  const w = L.viaDoor(l, q); // out of the cabin by a door
  Object.assign(t.drive, { x: w.x - l.x, y: w.y - l.y, gait: 'fast' });
};
const stand = t => Object.assign(t.drive, { x: 0, y: 0, gait: 'careful' });
const stay = t => stand(t),
  // the radio, some stores, then away
  leave = stores => t => {
    const r = L.G().raid;
    if (!r.set || (stores && L.canPack() && !F.hot())) {
      stand(t);
      F.pack = true;
    } else {
      F.pack = false;
      if (F.hot() && !F.flee) L.breakAway();
      toward(t, r.fall);
    }
  };

// Fights until someone is down or half a minute has gone, and only then packs
const late = t => {
  if (!t.go && L.standing().length === F.men.length && F.s < 60) return stand(t);
  t.go = true;
  leave(false)(t);
};

{
  const G = raid(3);
  check('the player is asked once they are close', run(60, L.raidAsks), `${Math.round(Math.min(...L.raiders().map(p => dist(p, G.camp))))} m away`);
  check('every squad takes part', L.raiders().length === 2);
  L.raidAuto();
  check('left alone, strength decides as before', run(60, () => !G.raid) || G.over, G.over ? 'camp lost' : 'beaten off');
}
{
  const G = raid(4, 2, 14, false);
  run(60, () => G.over || G.log.some(l => /beaten off/.test(l.text)));
  check('without a page nobody is asked', !G.raid);
}
{
  // groups, radios and whoever was in the tent come out of it as they went in
  const G = raid(17),
    c = G.camp;
  L.group([L.teamOf('EMILY'), L.teamOf('BRAD')]);
  L.giveRadio(L.teamOf('EMILY'), 'frs');
  c.operator = 'rachel';
  const o = G.towns[0],
    v = [1, 2].map(() => L.volunteer(o, true));
  L.teamOf('AMANDA').people.push(...v.map(p => p.id));
  const old = { ...c };
  Object.assign(c, { food: 30, ammo: 9, reps: 1 });
  c.gear.vest = 2;
  run(60, L.raidAsks);
  const r = G.raid,
    q = play(G, leave(true));
  const with_ = n => G.teams.find(t => t.people.includes(n)) || { people: [] };
  check('out with the radio', q.state === 'out' && !G.over && !!c.move, q.state);
  check('six fight, the others go ahead', r.ahead.length === 2);
  check(
    'the groups are as before',
    G.teams.length === 5 && with_('emily').people.includes('brad') && with_('amanda').people.includes(v[0].id),
    G.teams.map(t => t.people.join('+')).join(' '),
  );
  check('the walkie-talkie is back with them', with_('emily').radio === 'frs' && !with_('amanda').radio);
  check('the radio operator is back at the set', c.operator === 'rachel');
  check('what was left is gone', c.gear.vest === 0 && c.food >= 10 && c.food < 60 && !c.mast, `${c.food} food`);
  const f = c.move && c.move.path[c.move.path.length - 1];
  run(300, () => !c.move);
  check(
    'the camp goes up at the fallback',
    !!f && dist(c, r.fall) < 60 && L.campPeople().length === 8,
    `${Math.round(dist(c, r.fall))} m off, ${Math.round(dist(c, old))} m from the old one`,
  );
  check('they did not follow at once', !G.over);
}
{
  const G = raid(5),
    c = G.camp;
  run(60, L.raidAsks);
  const away = t => (F.hot() && !F.flee && L.breakAway(), toward(t, G.raid.fall));
  const o = play(G, away);
  check('leave the radio and the camp is lost', o.state === 'lost' && G.over.why === 'camp' && o.s < 200, `after ${Math.round(o.s)} s`);
  let k = 0;
  const at = { x: 0, y: 0 };
  for (let i = 0; i < 400; i++) {
    Object.assign(at, { x: c.x + Math.cos(i) * (100 + i * 5), y: c.y + Math.sin(i) * (100 + i * 5) });
    if (at.x > 0 && at.y > 0 && !L.setFallback(at)) {
      k++;
      if (dist(at, c) < RAID.clear || L.woodAt(at.x, at.y) < 0.35) k = -1e9;
    }
  }
  check('a fallback is in the trees, clear of the camp', k > 0 && L.fallback() === c.fall);
}
for (const set of [false, true]) {
  // closed in the middle of the fight, and opened again
  let G = raid(6);
  run(60, L.raidAsks);
  const t = L.raidFight();
  L.fEnter(t);
  F.rule = 'attack';
  for (let i = 0; i < 1500 && !(F.hot() && i > 900) && F.t; i++) {
    stand(t);
    F.pack = set && !G.raid.set;
    L.fStep(1 / 30);
    L.step(0.2 / 30);
  }
  G = JSON.parse(JSON.stringify(G));
  F.t = null;
  F.foes = [];
  L.use(G);
  L.fitGame(G);
  for (const q of G.teams) delete q.drive;
  for (const p of G.patrols) delete p.fight;
  L.raidLoad(G);
  check(`a saved raid asks again${set ? ', the radio still packed' : ''}`, L.raidAsks() && G.raid.set === set && L.raiders().every(p => p.mode === 'raid'));
  L.raidAuto();
  check('and can be played on', run(200, () => !G.raid) || !!G.over);
}
const got = {};
for (tents of [false, true]) {
  if (process.argv[3] && process.argv[3] !== (tents ? 'camp' : 'cabin')) continue;
  console.log(tents ? '     In a camp in the woods:' : '     At the cabin:');
  for (const [name, squads, h, think] of [
    ['stand and fight', 2, 14, stay],
    ['stand and fight three squads', 3, 14, stay],
    ['radio, then run', 2, 14, leave(false)],
    ['radio and stores, then run', 2, 14, leave(true)],
    ['fight, then get out', 2, 14, late],
    ['radio, then run, at night', 2, 23, leave(false)],
  ]) {
    const s = { held: 0, out: 0, lost: 0, foot: 0 },
      left = [];
    let secs = 0,
      food = 0;
    for (let k = 1; k <= runs; k++) {
      const G = raid(k * 17, squads, h);
      if (!run(60, L.raidAsks)) continue;
      const o = play(G, think);
      s[o.state]++;
      secs += o.s;
      left.push(G.people.filter(p => L.core(p) && p.st === 'ok').length);
      if (o.state === 'out') food += G.camp.food;
    }
    got[name + (tents ? ', camp' : '')] = s;
    console.log(
      `     ${name}: ${JSON.stringify(s)}, ${(left.reduce((a, b) => a + b, 0) / left.length).toFixed(1)} of six left, ${Math.round(secs / runs)} s, food saved ${(food / (s.out || 1)).toFixed(1)}`,
    );
  }
}
check('holding the camp is possible, and rare', got['stand and fight'].held < runs * 0.7);
check('three squads are too many', got['stand and fight three squads'].held <= runs * 0.2);
check('those who go at once get away', got['radio, then run'].out >= runs * 0.8);
if (bad) process.exit(1);
