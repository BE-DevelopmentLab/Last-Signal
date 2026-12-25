// The family's cabin, without a screen: what it gives, leaving it, coming back, losing it, old saves and the words. node cabin.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {S,CABIN,CAMP0,BUILDS,SUPPLY,SOLIDS,INSIDE,F,newGame,step,moveCamp,build,buildTime,atCabin,cabinHas,cabinBelieved,cabinFalls,cabinSlip,cabinStrength,cabinLook,cabinMorning,cabinSpot,cabinStands,homeWords,healRate,campGlow,raidNotice,observe,fitGame,findPath,woodAt,dist,inBox,syncHouses,sillBy,tunnelBuilt,crawl,fEnter,fLeave,group,campPeople,CABIN_EXIT,CABIN_HOUSE,OPEN,wetAt,use(g){G=g},G:()=>G}})()`,
);
const { CABIN, CAMP0, dist } = L;
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const fresh = seed => {
  const G = L.newGame(seed);
  L.S.raidAsk = false;
  for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000, path: [] });
  return G;
};
const until = (hours, f) => {
  for (let i = 0; i < hours * 60 && !f(); i++) L.step(1);
  return f();
};
const woods = () => {
  for (let r = 700; r < 1600; r += 60)
    for (let a = 0; a < 6.28; a += 0.4) {
      const p = { x: CAMP0.x + Math.cos(a) * r, y: CAMP0.y + Math.sin(a) * r };
      if (p.x > 200 && p.y > 200 && L.woodAt(p.x, p.y) > 0.6 && L.findPath(CAMP0, p, false).length) return p;
    }
};

{
  const G = fresh(3);
  check('the game begins in the cabin', L.atCabin() && G.camp.x === CAMP0.x && G.camp.y === CAMP0.y);
  const home = L.healRate(),
    glow = L.campGlow();
  G.cabin.st = 'left';
  check('a bed and a warm stove heal faster than a cold tent', home > L.healRate(), `${home.toFixed(2)} against ${L.healRate().toFixed(2)}`);
  check('and the smoke is noticed from further off', glow > L.campGlow());
  G.cabin.st = 'home';
  const f = G.camp.food;
  L.cabinMorning();
  check('the garden gives food', G.camp.food === f + CABIN.garden);
  G.cabin.st = 'left';
  G.camp.food = 40;
  L.cabinMorning();
  check('a camp has no cellar, and some of its food spoils', G.camp.food < 40, G.camp.food);
}
{
  const G = fresh(4),
    mine = Object.keys(L.BUILDS).filter(k => L.BUILDS[k].cabin);
  G.camp.parts = 60;
  for (const k of mine) {
    const w = L.build(k);
    if (w) console.log(k, w);
    until(30, () => L.cabinHas(k));
    G.camp.food = 40;
  }
  check('everything that belongs to it can be built', mine.every(L.cabinHas), mine.join());
  check('and only once', /Already/.test(L.build(mine[0]) || ''));
  check('it is harder to take then', L.cabinStrength() > CABIN.walls + 0.2, L.cabinStrength().toFixed(2));
  G.t = 23 * 60;
  const wired = L.raidNotice();
  delete G.cabin.built.wires;
  check('wires tell of raiders at night', wired > L.raidNotice());
  G.cabin.st = 'left';
  check('none of it can be built in a camp', /only be built at the cabin/.test(L.build('trench') || ''));
}
{
  const G = fresh(5),
    p = woods();
  Object.assign(G.camp, { food: 30, batt: 10, parts: 6, mast: true });
  G.cabin.built.trench = true;
  check('they can leave it by choice', !L.moveCamp(p) && !L.atCabin() && L.cabinBelieved() === 'left');
  const kept = G.cabin.store.food;
  check('what stays behind is in the cellar', kept > 0 && G.camp.food + kept === 30, JSON.stringify(G.cabin.store));
  check('they live in a camp then', until(30, () => !G.camp.move) && dist(G.camp, p) < 60);
  const food = G.camp.food;
  check('and can go back', !L.moveCamp({ x: CAMP0.x + 30, y: CAMP0.y - 20 }));
  check('home again', until(30, () => L.atCabin()) && G.camp.x === CAMP0.x, G.cabin.st);
  check(
    'the cellar, the antenna and the trenches are as they left them',
    G.cabin.store === null && G.camp.mast && L.cabinHas('trench') && G.camp.food > food * 0.4 + kept * 0.8,
  );
}
{
  // soldiers in it
  const G = fresh(6),
    p = woods(),
    post = CABIN.post;
  L.moveCamp(p);
  until(30, () => !G.camp.move);
  CABIN.post = 1;
  L.cabinFalls();
  CABIN.post = post;
  check('nobody knows until someone sees it', G.cabin.st === 'post' && L.cabinBelieved() === 'left');
  until(3, () => G.cabin.held);
  const h = G.holds.find(q => q.at === 'CABIN');
  check('some of them move in', !!h && h.guards >= CABIN.guards[0], h && h.guards);
  L.moveCamp(CAMP0);
  check('whoever walks back finds them, and turns round', until(30, () => L.cabinBelieved() === 'post') && !L.atCabin() && !!G.camp.move);
  h.guards = 0;
  L.step(1);
  check('with them gone it can be lived in again', G.cabin.st === 'left' && L.cabinBelieved() === 'left' && !G.holds.includes(h));
}
{
  // burned, seen by a group
  const G = fresh(7),
    t = G.teams[0],
    post = CABIN.post;
  Object.assign(G.cabin, { st: 'left' });
  Object.assign(G.camp, woods());
  G.known.cabin = 'left';
  CABIN.post = 0;
  L.cabinFalls();
  CABIN.post = post;
  G.t = 12 * 60;
  Object.assign(t, { x: CAMP0.x + 60, y: CAMP0.y + 40 });
  L.cabinLook(t);
  check(
    'a group that comes by sees that it burned',
    t.obs.some(o => o.kind === 'cabin' && o.is === 'burned'),
  );
  L.F.t = null;
  L.syncHouses();
  check('then only the footings and the chimney stop anyone', !L.OPEN.includes(L.CABIN_HOUSE) && !L.cabinStands() && !!L.sillBy(L.cabinSpot([-4, 4.6])));
}
{
  const G = fresh(8);
  G.camp.food = 60;
  check('without a hidden way out, nobody slips away', L.cabinSlip(30, 5) === false);
  G.cabin.built.tunnel = true;
  let out = 0;
  for (let s = 0; s < 12; s++) {
    const g = fresh(20 + s);
    g.cabin.built.tunnel = true;
    g.camp.food = 60;
    if (L.cabinSlip(20, 14)) {
      out++;
      if (!g.camp.move || g.camp.food > CABIN.sack * 6) bad++;
    }
  }
  check('with one, the radio usually gets away, and few of the stores', out > 6, out + ' of 12');
}
{
  // on foot
  const G = fresh(9);
  G.cabin.built.tunnel = true;
  L.fEnter(G.teams[0]);
  const gaps = L.CABIN_HOUSE.parts.filter(q => q.sill);
  check('every window is a gap with a sill', gaps.length === L.INSIDE.cabin.panes.length, gaps.length);
  check(
    'everyone who holds one is behind it',
    CABIN.posts.every(p => gaps.some(q => L.inBox(q, L.cabinSpot(p), CABIN.rest))),
  );
  check(
    'nobody stands inside a wall or a table',
    [...CABIN.posts, CABIN.stand, CABIN.hatch].every(p => !L.SOLIDS.some(q => q.h > 6 && L.inBox(q, L.cabinSpot(p), 0.4))),
  );
  for (const m of L.F.men) Object.assign(m, L.cabinSpot(CABIN.hatch));
  L.crawl(true);
  check('the hidden way comes out on dry ground in the woods', L.F.men.every(m => dist(m, L.CABIN_EXIT) < 40) && !L.wetAt(L.CABIN_EXIT.x, L.CABIN_EXIT.y));
}
{
  // a game saved before there was a cabin
  const old = JSON.parse(JSON.stringify(fresh(10)));
  delete old.cabin;
  old.camp.x += 12;
  L.use(old);
  L.fitGame(old);
  check('an old game at the first camp goes on in the cabin', old.cabin.st === 'home' && old.camp.x === CAMP0.x);
  delete old.cabin;
  old.camp.x += 900;
  L.fitGame(old);
  check('and one that had moved goes on in its camp', old.cabin.st === 'left' && old.camp.x === CAMP0.x + 900);
}
{
  fresh(11);
  const says = [
    ['Brad is back at camp.', 'Brad is back at the cabin.'],
    ['The written report is in the radio tent.', 'The written report is in the radio room.'],
    ['<button data-camp class="team">', '<button data-camp class="team">'],
    ['They found an old camp fire.', 'They found an old camp fire.'],
  ];
  for (const [a, b] of says) check('words: ' + a.replace(/[<>]/g, ''), L.homeWords(a) === b, L.homeWords(a));
  L.G().cabin.st = 'left';
  check('and in a camp they stay as they are', L.homeWords(says[0][0]) === says[0][0]);
}
console.log(bad ? bad + ' failed' : 'all passed');
process.exitCode = bad ? 1 : 0;
