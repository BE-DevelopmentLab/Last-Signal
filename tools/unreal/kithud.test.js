// node kithud.test.js [the game repository] [folder for what the screen shows, as .json]. The Kit screen by mouse and keys
const fs = require('fs'),
  repo = require('path').resolve(process.argv[2] || __dirname + '/../..'),
  out = process.argv[3];
const read = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const L = require(repo + '/tests/load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});\n${read('kitlink.js')}\n${read('kithud.js')}\nreturn {kitState,kitDo,kitOpen,kitShut,kitIsOpen,kitHud,kitMouse,kitKey,KH,newGame,teamOf,group,P,F,fEnter,lead,bodyOpen}})()`,
);
const PICS = new Set(Object.keys(new Function(fs.readFileSync(repo + '/game/items-data.js', 'utf8') + ';return ITEM_PICS')()));
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const { KH } = L;
let W = 1920,
  H = 1080;
const draw = () => L.kitHud(W, H),
  mid = h => [h.x + h.w / 2, h.y + h.h / 2],
  find = f => (draw(), KH.hits.find(f)),
  click = f => {
    const h = find(f);
    if (!h) return false;
    L.kitMouse('down', ...mid(h));
    L.kitMouse('up', ...mid(h));
    draw();
    return true;
  },
  drag = (f, to) => {
    const h = find(f);
    if (!h) return false;
    L.kitMouse('down', ...mid(h));
    const [x, y] = typeof to === 'function' ? mid(find(to)) : to;
    for (let i = 1; i <= 5; i++) L.kitMouse('move', mid(h)[0] + ((x - mid(h)[0]) * i) / 5, mid(h)[1] + ((y - mid(h)[1]) * i) / 5);
    const mark = draw();
    L.kitMouse('up', x, y);
    draw();
    return mark;
  },
  // everything the screen asks for exists, and is on it
  wrong = A => {
    for (const e of A) {
      const [k, ...q] = e;
      if (k === 'i' && !PICS.has(q[0])) return 'no picture of ' + q[0];
      if (e.some(v => v === undefined || Number.isNaN(v))) return 'something is missing in ' + JSON.stringify(e);
      if (k === 't' && /undefined|NaN/.test(q[0])) return 'words: ' + q[0];
      if (
        (k === 'b' || (k === 'i' && !KH.drag)) &&
        (q[k === 'b' ? 0 : 1] < -1 ||
          q[k === 'b' ? 1 : 2] < -1 ||
          q[k === 'b' ? 0 : 1] + q[k === 'b' ? 2 : 3] > W + 1 ||
          q[k === 'b' ? 1 : 2] + q[k === 'b' ? 3 : 4] > H + 1)
      )
        return 'off the screen: ' + JSON.stringify(e);
      if (k === 't') {
        const w = q[0].length * q[3] * 0.53,
          x = q[5] === 'right' ? q[1] - w : q[5] === 'center' ? q[1] - w / 2 : q[1];
        if (x < -1 || x + w > W + 1 || q[2] + q[3] > H + 1) return 'words off the screen: ' + q[0];
      }
    }
    return '';
  },
  keep = name => out && fs.writeFileSync(`${out}/${name}.json`, JSON.stringify({ W, H, A: draw() }));
const G = L.newGame(3);
Object.assign(G.camp.gear, {
  nade: 3,
  smoke: 2,
  trip: 2,
  hatchet: 1,
  helmet: 2,
  ghillie: 1,
  leafhood: 1,
  ruck: 1,
  satchel: 1,
  pistol: 2,
  bow: 1,
  arrows: 6,
  canr: 1,
  canp: 1,
  vest: 2,
  soft: 1,
  m4: 1,
  ak: 2,
  svd: 1,
  shotgun: 1,
  dutybelt: 1,
  nvg: 1,
});
G.camp.reps = G.camp.decoys = 1;
Object.assign(G.camp, { food: 40, batt: 12, meds: 8, ammo: 60 });
L.group(['BRAD', 'DEREK', 'JAKE'].map(L.teamOf));
{
  let no = '';
  for (const size of [
    [1280, 720],
    [1920, 1080],
    [2560, 1600],
    [3440, 1440],
  ]) {
    [W, H] = size;
    for (const p of G.people) {
      L.kitOpen(p.id);
      no = no || wrong(draw());
      for (const s of ['gun', 'second', 'vest', 'suit', 'back', 'radio']) if (click(h => h.slot === s)) no = no || wrong(draw());
    }
  }
  check('all six, on four sizes of screen: every picture is there and nothing is off the edge', !no, no);
  [W, H] = [1920, 1080];
}
{
  L.kitOpen('brad');
  const things = () => L.kitState('brad').things;
  check('a click on the stores packs one', click(h => h.store && h.store.k === 'nade') && things().some(q => q.k === 'nade'), KH.say);
  const pack = find(h => h.grid && h.grid.at === 'pack'),
    to = [pack.x + pack.w - 5, pack.y + pack.h - 5];
  drag(h => h.thing && h.thing.k === 'nade', to);
  const n = things().find(q => q.k === 'nade');
  check('dragged to the corner of the pack, it lies there', n.at === 'pack' && n.x === pack.grid.w - 1 && n.y === pack.grid.h - 1, `${n.at} ${n.x} ${n.y}`);
  drag(
    h => h.thing && h.thing.k === 'nade',
    h => h.side,
  );
  check('dragged to the right, it is back in the stores', !things().some(q => q.k === 'nade') && G.camp.gear.nade === 3);
  L.kitMouse('wheel', 0, 0);
  drag(
    h => h.store && h.store.k === 'smoke',
    h => h.grid && h.grid.at === 'pack',
  );
  check(
    'and from the stores into the pack',
    things().some(q => q.k === 'smoke' && q.at === 'pack'),
    KH.say,
  );
  drag(
    h => h.thing && h.thing.k === 'smoke',
    h => h.person === 'derek',
  );
  check('dragged onto a name, it is that person’s', !things().some(q => q.k === 'smoke') && L.kitState('derek').things.some(q => q.k === 'smoke'), KH.say);
  click(h => h.slot === 'head');
  check(
    'a slot opens, and a click there puts it on',
    click(h => h.act && h.act.do === 'put' && h.act.k === 'helmet') && L.P('brad').worn.head === 'helmet',
    KH.say,
  );
  for (const k of ['trip', 'hatchet', 'nade', 'batt']) click(h => h.store && h.store.k === k);
  const long = () => things().find(q => q.w !== q.h);
  const q = long();
  click(h => h.thing && h.thing.k === q.k && h.thing.x === q.x && h.thing.y === q.y && h.thing.at === q.at);
  L.kitKey('r');
  const r = things().find(o => o.k === q.k && o.r !== q.r);
  check('R turns what is picked', !!r, `${q.k}: ${q.w} by ${q.h}, then ${r && r.w} by ${r && r.h}. ${KH.say}`);
  // the middle of a drag, over what is in the way
  const L_ = things(),
    a = L_[0],
    mark =
      L_.length > 1 &&
      drag(
        h => h.thing && h.thing.k === a.k && h.thing.x === a.x && h.thing.at === a.at,
        h => h.thing && h.thing !== a && h.thing.k !== a.k,
      );
  check('while dragging, its picture is at the mouse and drawn last', mark && mark[mark.length - 1][0] === 'i');
  L.kitMouse('wheel', 0, 50);
  draw();
  const deep = wrong(draw());
  check(
    'the stores can be rolled down to the last row',
    !deep && KH.roll === KH.most && (!KH.most || KH.hits.some(h => h.store && h.store.k === L.kitState('brad').stores.wear.at(-1).k)),
    deep || `${KH.most.toFixed(0)} down`,
  );
  L.kitMouse('wheel', 0, -50);
  click(h => h.thing);
  keep('camp');
  click(h => h.slot === 'gun');
  keep('weapons');
  let bench = '';
  KH.bench = { may: who => who === 'brad', open: who => (bench = who) };
  check('the rifle’s parts open from the weapon slot', click(h => h.bench) && bench === 'brad' && !L.kitIsOpen());
  L.kitOpen('derek');
  check('and only for whoever has them', !find(h => h.bench));
  L.kitOpen('brad');
  draw();
  L.kitKey('2');
  check('2 is the second person', KH.who === 'derek');
  L.kitKey('escape');
  check('Esc closes it', !L.kitIsOpen() && !L.kitKey('r'));
}
{
  const T = L.teamOf('BRAD');
  for (const p of G.patrols) Object.assign(p, { x: 100, y: 100, path: [], mode: 'rest', until: 1e9 });
  Object.assign(T, { x: 5000, y: 5000, away: true });
  L.fEnter(T);
  const m = L.F.men.find(q => q.id === 'brad'),
    b = {
      x: m.x + 3,
      y: m.y,
      h: 0,
      kind: 'soldier',
      w: 'ak',
      role: 'rifle',
      foe: true,
      kit: { lv: 4, left: 80, ak: 1, vest: 1, ammo: 2, food: 1, nade: 1, nvg: 1, ruck: 1 },
      look: 0,
      t0: 0,
    };
  L.F.bodies.push(b);
  L.bodyOpen(b);
  L.kitOpen('brad');
  m.mag = 0;
  for (let i = 0; i < 8; i++) if (!click(h => h.act && h.act.do === 'open' && !L.F.loot.open[h.act.at])) break;
  check(
    'a body’s bags open with a click',
    L.kitState('brad').body.bags.every(g => g.open),
  );
  drag(
    h => h.loot && h.loot.k === 'nade',
    h => h.grid && L.kitState('brad').grids.some(g => g.at === h.grid.at) && h.grid.at === 'pack',
  );
  check('and a grenade is dragged over', L.kitState('brad').things.some(q => q.k === 'nade') && !b.kit.nade, KH.say);
  check('an empty gun is not loaded by it', m.mag === 0);
  L.P('brad').worn.eyes = null;
  drag(
    h => h.loot && h.loot.k === 'nvg',
    h => h.slot === 'eyes',
  );
  check('goggles go straight on', L.P('brad').worn.eyes === 'nvg', KH.say);
  const no = wrong(draw());
  check('all of it can be drawn', !no, no);
  click(h => h.loot);
  keep('body');
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < 300; i++) draw();
  const ms = Number(process.hrtime.bigint() - t0) / 3e8;
  check('and quickly', ms < 2, `${ms.toFixed(2)} ms a picture, ${draw().length} entries`);
}
console.log(bad ? `${bad} FAILED` : 'all ok');
process.exit(bad ? 1 : 0);
