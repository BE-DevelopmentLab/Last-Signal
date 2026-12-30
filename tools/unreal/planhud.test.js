// node planhud.test.js [the game repository] [folder for what the screen shows, as .json]. The planning table by mouse and keys
const fs = require('fs'),
  repo = require('path').resolve(process.argv[2] || __dirname + '/../..'),
  out = process.argv[3],
  read = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const L = require(repo + '/tests/load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});\n${read('raidplan.js')}\n${read('raidblock.js')}\n${read('blocks.js')}\n${read('remain.js')}\n${read('planhud.js')}\nreturn {planOpen,planShut,planIsOpen,planHud,planMouse,planKey,PH,PH_MAP,phAt,phFrom,planTimes,planAnswer,planOwn,newGame,step,teamOf,townOf,grpOf,grp,newGroup,members,PLACE,dbg:()=>G}})()`,
);
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const { PH, PLACE } = L;
let W = 1920,
  H = 1080;
const draw = () => L.planHud(W, H),
  mid = h => [h.x + h.w / 2, h.y + h.h / 2],
  press = (x, y) => (L.planMouse('move', x, y), L.planMouse('down', x, y), L.planMouse('up', x, y), draw()),
  click = f => {
    draw();
    const h = PH.hits.find(q => q.act && f(q.act));
    return h ? (press(...mid(h)), true) : false;
  },
  said = () => (PH.bad ? PH.say : ''),
  save = name => out && fs.writeFileSync(`${out}/${name}.json`, JSON.stringify({ W, H, list: draw() })),
  // nothing is missing, and no words lie over the edge of the panel
  wrong = A => {
    for (const e of A) {
      if (e.some(v => v === undefined || v === null || Number.isNaN(v))) return 'something is missing in ' + JSON.stringify(e);
      if (e[0] === 't' && /undefined|NaN|null|\[object/.test(e[1])) return 'words: ' + e[1];
    }
    const u = Math.min(W / 1920, H / 1080),
      hang = PH.hits.filter(h => h.act && !h.map && (h.x + h.w > (W + 1920 * u) / 2 + 1 || h.y + h.h > (H + 1080 * u) / 2 + 1));
    if (hang.length) return 'over the edge: ' + JSON.stringify(hang[0]);
    // two buttons on top of each other
    const B = PH.hits.filter(h => h.act);
    for (const a of B)
      for (const b of B)
        if (a !== b && a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1)
          return 'on top of each other: ' + JSON.stringify([a.act, b.act]);
    return '';
  },
  fine = name => {
    const no = wrong(draw());
    check(name, !no, no);
  };
const run = (G, min, until = () => false) => {
  for (let i = 0; i < min * 2 && !G.over; i++) {
    G.camp.food = 60;
    G.camp.batt = 20;
    L.step(0.5);
    if (until()) return true;
  }
  return until();
};

const G = L.newGame(4),
  t = L.teamOf('EMILY');
for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
for (const u of G.law) Object.assign(u, { mode: 'off', next: 1e9, x: -9000, y: -9000 });
L.planOpen();
fine('the screen opens with nothing known and nobody to call');
L.planShut();
const groups = ['RICECREEK', 'HIGGINS'].map((id, i) => {
  const w = L.townOf(id);
  Object.assign(w, { ally: true, known: true, trust: 90, radio: true, pool: 9, seen: { t: G.t, trust: 90, pool: 9 } });
  t.bag.ham = 1;
  const g = L.grp(() => L.newGroup(w, { name: ['Ada Fox', 'Ben Holt'][i], trade: 'farmer', skill: 0.8, trait: 'steady' }, 7, t));
  g.told = G.t;
  g.bond = { trust: 78, team: 40 };
  for (const p of L.members(g)) Object.assign(p, { weapon: 'rifle', ammo: 30 });
  return g;
});
const p = G.posts[0];
p.guards = 6;
G.t = 540;
G.known.posts.push({ id: p.id, x: p.x, y: p.y, t: G.t });
G.reports.push({
  id: 1,
  t: G.t - 300,
  x: p.x,
  y: p.y,
  name: 'Listening post',
  rel: 'A',
  grade: 'A3',
  team: 'BRAD',
  text: 'Listening post. About 6 guards. The generator is refuelled around 03:00.',
});
G.known.enemy.OPAL = { x: p.x + 700, y: p.y + 500, n: 6, sure: true, t: G.t - 90, src: 'BRAD' };
L.planOpen();
fine('whom to call, and where to');
save('1-call');
check(
  'a click on a leader takes them off the list and puts them on again',
  click(a => a.who === groups[1].id) && PH.call.who.length === 1 && click(a => a.who === groups[1].id) && PH.call.who.length === 2,
);
check(
  'where to meet is chosen on the map',
  click(a => a.tool && a.tool.what === 'meet'),
);
{
  const q = L.phAt(PLACE.STORE);
  press(q.x, q.y);
  check('it is where the mouse was', PH.call.at && Math.hypot(PH.call.at.x - PLACE.STORE.x, PH.call.at.y - PLACE.STORE.y) < 5);
}
check(
  'Emily goes',
  click(a => a.host === 'EMILY'),
);
check('and they are called', click(a => a.call) && !!G.plan, said());
fine('while they are on the way');
run(G, 900, () => G.plan.st === 'meeting');
L.planOpen();
const pl = G.plan;
fine('the table');
save('2-jobs');
// zoom: what is under the mouse stays there
const q0 = L.phFrom(500, 500);
L.planMouse('move', 500, 500);
L.planMouse('wheel', 0, -1);
const q1 = L.phFrom(500, 500);
check('the wheel zooms on the place under the mouse', Math.hypot(q0.x - q1.x, q0.y - q1.y) < 2);
draw();
{
  // dragging a part's place
  const h = PH.hits.find(o => o.grab && o.grab.pos === pl.parts[0].id),
    [x, y] = mid(h),
    was = { ...pl.parts[0].pos };
  L.planMouse('down', x, y);
  L.planMouse('move', x + 60, y + 20);
  L.planMouse('up', x + 60, y + 20);
  check('a place is dragged on the map', Math.hypot(pl.parts[0].pos.x - was.x, pl.parts[0].pos.y - was.y) > 30);
}
check('a third job for one of the six', click(a => a.set && a.set.do === 'add' && a.set.who === 'EMILY') && pl.parts.length === 3, said());
check('a group can be split', click(a => a.set && a.set.do === 'add' && a.set.who === groups[1].id) && pl.parts.length === 4, said());
check('the new part takes the block', click(a => a.set && a.set.job === 'block') && pl.parts[3].job === 'block');
check('by car', click(a => a.set && a.set.by === 'car') && pl.parts[3].by === 'car', said());
fine('four parts at the table');
{
  L.planKey('1');
  const n = pl.parts[0].route.length;
  click(a => a.tool && a.tool.what === 'route');
  const a = L.phAt(pl.parts[0].rally),
    b = L.phAt(pl.parts[0].pos);
  press((a.x + b.x) / 2 + 40, (a.y + b.y) / 2);
  L.planMouse('right', 0, 0);
  check('a route is drawn', pl.parts[0].route.length === n + 1 && !PH.tool);
}
check('areas of fire', click(a => a.set && a.set.fire) && (L.planKey('2'), click(a => a.set && a.set.fire)) && !!pl.parts[0].fire && !!pl.parts[1].fire);
Object.assign(PH, { span: 2600, cx: pl.target.x + 150, cy: pl.target.y + 350, cont: null });
fine('close up');
save('3-close');
for (const tab of ['goal', 'times', 'orders']) {
  click(a => a.tab === tab);
  fine('page: ' + tab);
  save('4-' + tab);
}
click(a => a.set && a.set.if === 'trucks' && a.set.then === 'back');
check(
  'an if and then',
  pl.parts.some(a => a.ifs.length === 1),
);
click(a => a.tab === 'times');
const at0 = pl.at;
{
  const ok = click(a => a.set && a.set.do === 'at' && a.set.v === at0 + 60);
  check('the hour moves', ok && pl.at === at0 + 60, [at0, pl.at, G.t, ok, said()].join(' '));
}
const w0 = pl.words.go;
check('a code word changes', click(a => a.word === 'go') && pl.words.go !== w0 && new Set(Object.values(pl.words)).size === 3);
check(
  'they are asked',
  click(a => a.ask) && Object.keys(pl.said).length === 2,
  Object.values(pl.said)
    .map(q => q.v + ': ' + q.text)
    .join(' / '),
);
fine('with what they say');
save('5-said');
for (let i = 0; i < 4 && pl.st === 'meeting'; i++) click(a => a.agree);
check('shaking hands', pl.st === 'set', said());
fine('agreed');
run(G, pl.at - G.t - 3);
Object.assign(PH, { cont: null });
fine('all in place');
save('6-live');
check('the word is given here', click(a => a.word_ === 'go') && pl.word && pl.word.w === 'go', said());
run(G, 700, () => pl.st === 'after');
fine('afterwards');
save('7-after');
[W, H] = [2560, 1080];
fine('on a wide screen');
[W, H] = [1280, 800];
fine('on a small one');
[W, H] = [1920, 1080];
draw();
check('it ends', click(a => a.over) && !G.plan && !L.planIsOpen());
const t0 = process.hrtime.bigint();
L.planOpen();
PH.span = 2500;
let n = 0;
for (let i = 0; i < 100; i++) n = draw().length;
const ms = Number(process.hrtime.bigint() - t0) / 1e8;
check('quick enough to be drawn every picture', ms < 6, `${ms.toFixed(1)} ms, ${n} entries`);
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
