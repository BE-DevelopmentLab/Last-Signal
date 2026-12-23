// The five objectives, one situation at a time and without a screen: node goals.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'goals.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,step,order,teamOf,fitGame,goalList,goalLook,liveHolds,seesBoth,lookPoint,startHunt,caughtWatching,ask,observe,deliver,isNight,dist,canSee,PLACE,GOALS,CON,TASK,VERB}})()`,
);
const { PLACE, GOALS } = L;
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const run = (G, min, until = () => false) => {
  for (let i = 0; i < min * 2 && !G.over; i++) {
    G.camp.food = 60;
    G.camp.batt = 20;
    L.step(0.5);
    if (until()) return true;
  }
  return false;
};
const quiet = G => {
  for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
};
const done = id => L.goalList().find(o => o.id === id).done,
  note = id => L.goalList().find(o => o.id === id).note,
  said = (G, re) => G.log.some(l => re.test(l.text));
const put = (t, p) => Object.assign(t, { x: p.x, y: p.y, away: true, tasks: [], path: [] });
const give = (t, kind, p, x = {}) => (t.tasks = [{ kind, x: p.x, y: p.y, how: 'hidden', ...x }]);
const at = (G, h) => (G.t = Math.floor(G.t / 1440) * 1440 + h * 60);
// A repeater on Gap Hill and someone with a ham handheld on the ledge
const watcher = (G, id = 'RUTH', rep = true) => {
  const t = L.teamOf(id);
  t.radio = 'ham';
  t.charge = 100;
  put(t, PLACE.LOOKOUT);
  if (rep) {
    G.repeaters.push({ id: 900, x: PLACE.GAPHILL.x, y: PLACE.GAPHILL.y, life: GOALS.repLife, t: G.t });
    G.known.reps.push({ id: 900, x: PLACE.GAPHILL.x, y: PLACE.GAPHILL.y, t: G.t });
  }
  give(t, 'overwatch', PLACE.LOOKOUT);
  L.order(t, { kind: 'overwatch', x: PLACE.LOOKOUT.x, y: PLACE.LOOKOUT.y, how: 'hidden' }, { byRunner: true });
  t.rep.t = G.t;
  t.plan = t.tasks.map(k => ({ ...k }));
  return t;
};

{
  const G = L.newGame(7);
  check('a new game starts with five open objectives', L.goalList().length === 5 && L.goalList().every(o => !o.done && o.note));
  check('the ledge sees the gap and the truck stop', L.seesBoth(L.lookPoint({ ...PLACE.LOOKOUT })));
  check(
    'every place the objectives name is on the map',
    [GOALS.town, GOALS.stop, GOALS.gap].every(i => PLACE[i]),
  );
  quiet(G);
  run(G, 1440 * 12);
  check('there is no last day', !G.over, 'day 12');
}
{
  const G = L.newGame(8);
  quiet(G);
  const t = L.teamOf('NORA');
  t.policy = 'silent';
  put(t, PLACE.FLAGPOND);
  give(t, 'meet', PLACE.FLAGPOND);
  run(G, 90);
  check('meeting the town does not count until you hear of it', !done('contact') && G.towns[0].ally);
  t.policy = 'report';
  put(t, G.camp);
  run(G, 20);
  check('contact is made once the news is home', done('contact') && said(G, /Objective done: make contact with Flag Pond/));
}
for (const [id, place] of [
  ['town', 'FLAGPOND'],
  ['stop', 'TRUCKSTOP'],
]) {
  const G = L.newGame(9);
  quiet(G);
  const t = L.teamOf('RUTH'),
    look = h => {
      at(G, h);
      put(t, PLACE[place]);
      give(t, 'observe', PLACE[place]);
      run(G, 420, () => !t.tasks.length);
      put(t, G.camp);
      run(G, 10);
    };
  look(9);
  const half = !done(id) && /after dark/.test(note(id));
  look(21);
  check(`${place} takes a look by day and one after dark`, half && done(id), G.reports.length + ' reports');
}
{
  const G = L.newGame(10);
  quiet(G);
  at(G, 9);
  const t = L.teamOf('RUTH');
  let n = 0;
  put(t, { x: PLACE.FLAGPOND.x - 20, y: PLACE.FLAGPOND.y });
  while (!G.cell.told && n++ < 12) {
    give(t, 'signs', PLACE.FLAGPOND);
    run(G, 400, () => !t.tasks.length);
  }
  check('two signs lead to a meeting place', G.cell.found >= GOALS.enough, n + ' tries');
  put(t, G.camp);
  run(G, 10);
  check('the note reaches camp', G.goal.cell && !done('res') && /after dark/.test(note('res')));
  at(G, 10);
  put(t, G.cell);
  give(t, 'cell', G.cell);
  const early = run(G, 200, () => G.cell.met);
  run(G, 900, () => G.cell.met);
  check('they come only after dark', !early && G.cell.met && L.isNight());
  put(t, G.camp);
  run(G, 10);
  check('a real meeting settles it', done('res'));
}
{
  const G = L.newGame(11),
    c = G.contacts.find(q => q.liar);
  quiet(G);
  c.heard = true;
  G.claims.push({ id: 1, con: c.id, t: G.t, kind: 'cell', x: PLACE.ORCHARD.x, y: PLACE.ORCHARD.y, place: 'ORCHARD', text: '', verdict: null });
  const t = L.teamOf('SAM');
  put(t, PLACE.ORCHARD);
  run(G, 2);
  put(t, G.camp);
  run(G, 10);
  check('the false meeting place is empty, and proves nothing about the resistance', G.claims[0].verdict === 'contradicted' && !done('res'));
}
{
  const G = L.newGame(12);
  quiet(G);
  const t = watcher(G);
  run(G, 800);
  const h = G.goal.watch.mins / 60;
  check('hours count when a check-in gets through', h > 10 && h < 13.4, h.toFixed(1) + ' h');
  G.camp.operator = null;
  run(G, 800);
  check('hours nobody heard about are lost, and the silence is noticed', G.goal.watch.mins / 60 < 14 && said(G, /has missed a check-in/));
}
{
  const G = L.newGame(12);
  quiet(G);
  watcher(G, 'RUTH', false);
  run(G, 800);
  check('without a repeater near the gap no hours count', G.goal.watch.mins === 0);
}
{
  const G = L.newGame(13);
  quiet(G);
  watcher(G);
  G.repeaters[0].life = 60;
  const t = L.teamOf('ELI');
  put(t, PLACE.GAPHILL);
  t.carry.batt = 2;
  give(t, 'battery', PLACE.GAPHILL);
  run(G, 30);
  check('a carried battery gives the repeater five more days', G.repeaters[0].life > 7000 && t.carry.batt === 1);
  G.repeaters.length = 0;
  give(t, 'battery', PLACE.GAPHILL);
  run(G, 30);
  put(t, G.camp);
  run(G, 10);
  check('a smashed repeater comes off the map once someone has looked', G.known.reps.length === 0);
}
{
  let caught = 0,
    free = 0;
  for (let i = 0; i < 200; i++) {
    const G = L.newGame(i * 31 + 1),
      t = watcher(G),
      p = G.patrols[0];
    t.tasks[0].there = true;
    Object.assign(p, { x: t.x + 60, y: t.y });
    L.startHunt(p, t);
    if (G.people[0].st === 'captured') caught++;
    else if (t.hunt) free++;
  }
  check('a patrol on top of a hide often takes the watcher', caught > 95 && caught < 145 && caught + free === 200, caught + ' of 200');
}
{
  // what one unlucky or lucky stay looks like: patrols are real here
  const days = [];
  for (let i = 0; i < 40; i++) {
    const G = L.newGame(i * 77 + 5),
      t = watcher(G);
    G.camp.set = true;
    run(G, 1440 * 6, () => {
      t.charge = 100; // as if they had carried batteries
      return G.people[0].st !== 'ok';
    });
    days.push([G.t / 1440, G.people[0].st, Math.round(G.goal.watch.mins / 60)]);
    if (process.env.WHY)
      console.log(
        i,
        (G.t / 1440).toFixed(1),
        G.over && G.over.why,
        G.people[0].st,
        G.goal.watch.mins / 60,
        G.truth
          .filter(l => /RUTH|repeater|camp/i.test(l.text))
          .slice(-3)
          .map(l => l.text),
      );
  }
  const lost = days.filter(d => d[1] !== 'ok');
  check(
    'six days alone in one hide is a real risk, not a certainty',
    lost.length > 4 && lost.length < 28,
    `${lost.length} of 40 lost, hours ${days
      .map(d => d[2])
      .sort((a, b) => a - b)
      .join(' ')}`,
  );
}
{
  const G = L.newGame(14);
  quiet(G);
  Object.assign(G.goal, { contact: 1, res: 1, look: { FLAGPOND: { day: 1, night: 1 }, TRUCKSTOP: { day: 1, night: 1 } } });
  G.goal.watch.mins = GOALS.hours * 60;
  run(G, 6);
  check('all five open the road to Asheville', G.over && G.over.win && /Asheville/.test(G.over.text));
}
{
  const G = L.newGame(15);
  G.goal = { key: true, contact: true };
  G.link = { ever: true, ok: true, seen: null, next: 0, mins: 900 };
  delete G.cell;
  delete G.holds;
  G.towns[0].known = G.towns[0].ally = true;
  L.fitGame(JSON.parse(JSON.stringify(G)) && G);
  quiet(G);
  run(G, 1440 * 11);
  check('a game saved under the old goal carries on with the new one', !G.link && done('contact') && !done('watch') && !G.over && said(G, /New orders/));
}
console.log(bad ? bad + ' failed' : 'all good');
process.exitCode = bad ? 1 : 0;
