// node raidblock.test.js [times each]. Stopping trucks, on the map and by hand, and cutting down trees
const fs = require('fs'),
  read = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const L = require(__dirname + '/../../tests/load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});\n${read('raidplan.js')}\n${read('raidblock.js')}\n${read('blocks.js')}\n${read('remain.js')}\n${read('raidfoot.js')}\nreturn {newGame,step:d=>step(d),F,FIELD,FELL,BLOCK,AMMO,engineHarm,flown,fEnter:t=>fEnter(t),fStep:d=>fStep(d),fLeave:()=>fLeave(),lead,teamOf,townOf,members,grp,newGroup,planCall,planSet,planAgree,planWord,partPeople,blockRoad:(...a)=>blockRoad(...a),handsNear,bullet,coverNear:(...a)=>coverNear(...a),treeKey,treeBlocks,wreckAcross,blocksPick,blocksSay,setCharge:(...a)=>setCharge(...a),treeBox,treeAcross,stemsNear,stemCell:(i,j)=>stemCell(i,j),roadD,roadNear,findPath,newTruck,explode:(...a)=>explode(...a),shoot:(...a)=>shoot(...a),headTo,colTrucks,theConvoy,P,dist,PLACE,W,LIFE,SOLIDS,dbg:()=>G}})()`,
);
const { F, PLACE } = L,
  N = +process.argv[2] || 12;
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
  return until();
};
const quiet = G => {
  for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
  for (const u of G.law) Object.assign(u, { mode: 'off', next: 1e9, x: -9000, y: -9000 });
};
// ---- Engines ----
const hits = (id, m) => {
  const h = L.engineHarm(id, L.flown(id, m).v);
  return h ? Math.ceil(1 / h) : Infinity;
};
console.log(
  '     hits on the engine that stop a truck, at 50 and at 300 m:',
  ['r556', 'r762', 'r308', 'r54', 'r3006', 'bmg', 'm44', 'p9'].map(i => `${L.AMMO[i].name} ${hits(i, 50)}/${hits(i, 300)}`).join(', '),
);
check(
  '5.56 needs many, .308 and .30-06 fewer, a .50 one or two',
  hits('r556', 50) >= 30 && hits('r308', 50) < 12 && hits('r3006', 50) < 12 && hits('bmg', 50) <= 2,
);
check('a pistol never does it', hits('p9', 10) === Infinity);
// ---- On the map ----
function plan(seed, stop, gun = 'rifle', job = 'over') {
  const G = L.newGame(seed),
    t = L.teamOf('EMILY');
  quiet(G);
  t.bag.charge = 2;
  const groups = ['RICECREEK', 'HIGGINS'].map((id, i) => {
    const w = L.townOf(id);
    Object.assign(w, { ally: true, known: true, trust: 90, radio: true, pool: 9, seen: { t: G.t, trust: 90, pool: 9 } });
    t.bag.ham = 1;
    const g = L.grp(() => L.newGroup(w, { name: ['Ada Fox', 'Ben Holt'][i], trade: 'farmer', skill: 0.7, trait: 'steady' }, 5, t));
    g.told = G.t;
    g.bond = { trust: 95, team: 90 };
    for (const p of L.members(g)) Object.assign(p, { weapon: gun, ammo: 60 });
    return g;
  });
  const p = G.posts[0];
  p.guards = 6;
  G.known.posts.push({ id: p.id, x: p.x, y: p.y, t: G.t });
  G.t = 540;
  L.planCall(
    p,
    groups.map(g => g.id),
    { host: 'EMILY', at: PLACE.STORE },
  );
  if (!run(G, 900, () => G.plan && G.plan.st === 'meeting')) return null;
  const pl = G.plan,
    b = pl.parts.find(a => a.who === groups[1].id);
  L.planSet({ do: 'part', id: b.id, job: 'block' });
  if (stop === 'car') L.planSet({ do: 'part', id: b.id, by: 'car' });
  const no = L.planSet({ do: 'part', id: b.id, stop });
  L.planSet({ do: 'add', who: 'EMILY', job });
  L.planSet({ do: 'at', v: pl.at + 120 });
  return { G, t, pl, b, no, groups, p };
}
for (const [stop, gun] of [
  ['fire', 'rifle'],
  ['fire', 'ar15'],
  ['fire', 'pkm'],
  ['fire', 'pistol'],
  ['tree', 'rifle'],
  ['car', 'rifle'],
  ['charge', 'rifle'],
]) {
  let held = 0,
    lost = 0,
    n = 0;
  const s = plan(3, stop, gun);
  if (s.no) {
    check(stop, false, s.no);
    continue;
  }
  const all = s.b.people.slice();
  Object.assign(s.b, { in: -1e6, st: 'place', x: s.b.pos.x, y: s.b.pos.y });
  for (let i = 0; i < 400; i++) {
    for (const id of all) Object.assign(L.P(id), { st: 'ok', ammo: 60, wound: 0 });
    s.groups[1].people = [...new Set([...s.groups[1].people, ...all])];
    s.b.people = all.slice();
    if (stop === 'charge') s.b.charge = 'EMILY';
    L.grp(() => {
      if (!L.blockRoad(s.b, { n: 5 }, () => {})) held++;
    });
    lost += all.length - s.b.people.filter(i => L.P(i).st === 'ok').length;
    n++;
  }
  check(
    `${stop} with ${gun}, five against five`,
    held < n && (held > 0 || gun === 'pistol'),
    `held ${Math.round((held / n) * 100)}%, ${(lost / n).toFixed(1)} of ${all.length} lost`,
  );
}
{
  const s = plan(3, 'charge');
  let r = null;
  for (let i = 0; i < 4 && !(r && r.ok); i++) r = L.planAgree();
  check('the charge is taken along', r.ok && s.t.bag.charge === 0, r.why);
  const G = s.G;
  L.planWord('off');
  run(G, 1500, () => !G.plan);
  check('and comes back when nothing happened', !G.plan && s.t.bag.charge === 2, s.t.bag.charge);
  const q = plan(3, 'charge');
  q.t.bag.charge = 0;
  check('no charge, no such plan', !!L.planSet({ do: 'part', id: q.b.id, stop: 'charge' }));
  check('and no car without a car', !!L.planSet({ do: 'part', id: q.b.id, stop: 'car' }));
}
// ---- A tree by hand ----
{
  const G = L.newGame(7),
    t = L.teamOf('EMILY');
  quiet(G);
  G.t = 700;
  // some tree that reaches the road
  let s = null;
  for (let i = 20; i < 70 && !s; i++)
    for (let j = 10; j < 60 && !s; j++) s = L.stemCell(i, j).find(q => L.roadD(q[0], q[1]) < q[3] * 0.7 && L.roadD(q[0], q[1]) > 13) || null;
  check('there are trees that reach a road', !!s);
  const near = L.roadNear({ x: s[0], y: s[1] }, 90),
    a = Math.atan2(near.x - s[0], near.y - s[1]);
  Object.assign(t, { x: s[0] - Math.sin(a) * (s[2] + 2), y: s[1] - Math.cos(a) * (s[2] + 2) });
  L.fEnter(t);
  L.fStep(1 / 30);
  check('without an axe nobody offers it', !L.handsNear().some(q => q.do === 'chop'));
  t.bag.fellaxe = 1;
  let h = L.handsNear().find(q => q.do === 'chop');
  check('with one they do', !!h, h && h.label);
  const t0 = G.t;
  F.deed = { do: h.do, x: h.x, y: h.y, need: h.need, at: 0, go: h.go, who: L.lead().id };
  let k = 0;
  const half = (h.need * 30) / 2;
  for (; F.deed && k < half; k++) L.fStep(1 / 30);
  F.deed = null;
  L.fStep(1 / 30);
  h = L.handsNear().find(q => q.do === 'chop');
  check('left half way, it stays cut half way', h && /through/.test(h.label), h && h.label);
  F.deed = { do: h.do, x: h.x, y: h.y, need: h.need, at: 0, go: h.go, who: L.lead().id };
  for (; F.deed && k < 9000; k++) L.fStep(1 / 30);
  h = L.handsNear().find(q => q.do === 'drop');
  check('then it stands until it is dropped', !!h, `${Math.round(k / 30)} s, and ${Math.round(G.t - t0)} minutes on the clock`);
  F.heading = a;
  F.deed = { do: h.do, x: h.x, y: h.y, need: h.need, at: 0, go: h.go, who: L.lead().id };
  const n0 = L.stemCell(Math.floor(s[0] / 100), Math.floor(s[1] / 100)).length;
  for (let i = 0; i < 200; i++) L.fStep(1 / 30);
  const c = G.cut[L.treeKey(s)];
  check(
    'it falls where they look, and is a trunk no more',
    c && c.down && Math.abs(c.a - a) < 0.01 && L.stemCell(Math.floor(s[0] / 100), Math.floor(s[1] / 100)).length === n0 - 1,
  );
  check(
    'it lies there and stops bullets',
    L.SOLIDS.some(b => b.felled),
  );
  check('across the road', !!L.treeAcross(near, 60));
  F.heading = undefined;
  L.fLeave();
  JSON.parse(JSON.stringify(G));
  // the convoy comes to it
  const p = L.theConvoy();
  Object.assign(p, { out: 0, n: 6, mode: 'route', until: 0, parked: null, afoot: false, leg: 'out', x: near.x, y: near.y });
  p.path = L.findPath(p, PLACE.FLAGPOND, 'drive');
  p.ride = true;
  L.step(0.5);
  const stood = !p.ride && p.mode === 'rest';
  Object.assign(t, { x: 200, y: 200 });
  run(G, 40);
  check('the convoy stops for it, and drags it away', stood && c.clear && !L.treeAcross(near, 60) && L.SOLIDS.some(b => b.felled) && p.x !== near.x, p.mode);
  // a charge against a trunk
  const G2 = L.newGame(7);
  quiet(G2);
  const t2 = L.teamOf('EMILY');
  Object.assign(t2, { x: s[0] - 80, y: s[1] });
  L.fEnter(t2);
  L.fStep(1 / 30);
  check('another game has its own trees', !L.SOLIDS.some(b => b.felled) && F.stems.some(q => q[0] === s[0]));
  L.explode({ x: s[0] + Math.sin(a) * 3, y: s[1] + Math.cos(a) * 3, id: 1, n: 6 }, { foes: 0, folk: 0, trucks: 0, men: 0 });
  for (let i = 0; i < 120; i++) L.fStep(1 / 30);
  check('a charge brings it down at once', !!G2.cut && !!G2.cut[L.treeKey(s)]?.down);
  L.fLeave();
}
// ---- Blocks of explosive, and what stays ----
{
  const G = L.newGame(9),
    t = L.teamOf('EMILY');
  quiet(G);
  G.t = 700;
  const w0 = () => ({ foes: 0, cars: 0, folk: 0, posts: 0 });
  check('two blocks for 30 cm, about four for 40 and six for 50', L.treeBlocks(0.3) === 2 && L.treeBlocks(0.4) === 4 && L.treeBlocks(0.5) === 6);
  const q = L.roadNear(PLACE.STORE, 900);
  Object.assign(t, { x: q.x + 150, y: q.y });
  t.bag.charge = 9;
  L.fEnter(t);
  L.fStep(1 / 30);
  const a = L.newTruck({ ...q }, null);
  L.explode({ x: q.x, y: q.y, id: 1, n: 1 }, w0());
  check('one block stops a truck and leaves it there', a.stopped === 'charge' && a.dead && G.trucks.includes(a) && !G.wrecks.length);
  L.explode({ x: q.x, y: q.y, id: 2, n: 2 }, w0());
  check('two destroy it, and the wreck stays', !G.trucks.includes(a) && G.wrecks.length === 1);
  check('a wreck on the road shuts it', !!L.wreckAcross(q, 60));
  const [p1, p2] = G.posts;
  L.explode({ x: p1.x, y: p1.y, id: 3, n: 1 }, w0());
  L.explode({ x: p2.x, y: p2.y, id: 4, n: 3 }, w0());
  check(
    'one stops a generator for days, three for much longer',
    p1.down - G.t > 1440 && p1.down - G.t < 5000 && p2.down - G.t > 9 * 1440 - 1,
    [p1, p2].map(p => ((p.down - G.t) / 1440).toFixed(1)).join(' and '),
  );
  L.blocksPick(3);
  const n0 = t.bag.charge;
  L.setCharge(L.lead());
  const c = G.charges[G.charges.length - 1];
  check('as many as chosen are placed', c.n === 4 && t.bag.charge === n0 - 4, L.blocksSay());
  Object.assign(L.lead(), { x: c.x, y: c.y });
  const up = L.handsNear().find(o => o.do === 'lift');
  if (up) up.go();
  check('and all come back when it is taken up', up && t.bag.charge === n0, t.bag.charge);
  // a trunk on the ground as cover
  const lead_ = L.lead(),
    tr = L.SOLIDS.findIndex(b => b.felled);
  if (tr >= 0) L.SOLIDS.splice(tr, 1);
  const log = { x: lead_.x + 200, y: lead_.y, r: 0, w: 25, d: 1.4, h: 0.75 * 5, m: 'tree', low: true, sill: true, felled: true };
  const man = { x: log.x, y: log.y + 60, h: Math.PI, w: 'ar15' },
    aimAt = low => L.bullet(man, Math.PI, 0, 'r556', 65, 'chest', [{ id: 0, x: log.x, y: log.y - 4, h: 0, low, hp: 100, ar: 0 }]);
  const kept = L.SOLIDS.splice(0),
    stems = F.stems;
  F.stems = [];
  L.SOLIDS.push(log);
  check('whoever is down behind a trunk is covered, whoever stands is not', !aimAt(true).q && !!aimAt(false).q);
  const cov = L.coverNear({ x: log.x + 5, y: log.y + 6 }, man, 18);
  check('and people know to go behind it', cov && cov.y < log.y - 2, JSON.stringify(cov));
  L.SOLIDS.length = 0;
  L.SOLIDS.push(...kept);
  F.stems = stems;
  // not enough for a thick tree
  const s = F.stems.find(o => L.treeBlocks((0.4 * o[2]) / 1.4) >= 4);
  if (s) {
    const at = { x: s[0] + s[2] + 1, y: s[1] };
    L.explode({ ...at, id: 5, n: 1 }, w0());
    const k = G.cut[L.treeKey(s)];
    check('too little only damages a tree', k && !k.down && k.fall == null && k.at > 0 && k.at < 0.9);
    L.explode({ ...at, id: 6, n: 6 }, w0());
    for (let i = 0; i < 100; i++) L.fStep(1 / 30);
    check('enough brings it down toward the charge', k.down && Math.abs(k.a - Math.PI / 2) < 0.2, k.a);
  }
  F.bodies.push({ x: t.x + 30, y: t.y, h: 1, kind: 'x', w: 'ak', role: 'rifle', foe: true, kit: { ak: 1, ammo: 2 }, look: 0, was: { build: {} }, t0: F.s });
  L.fLeave();
  JSON.parse(JSON.stringify(G));
  check('a body is still there when you go', G.bodies.length === 1);
  run(G, 60);
  L.fEnter(t);
  L.fStep(1 / 30);
  check('and when you come back, with what it had', F.bodies.length === 1 && F.bodies[0].kit.ak === 1 && !G.bodies.length);
  L.fLeave();
  const b = G.bodies[0];
  Object.assign(G.patrols[0], { out: 0, x: b.x, y: b.y, mode: 'rest', until: 1e9, path: [], n: 5 });
  const found = run(G, 200, () => !!(G.bodies[0] || { due: 1 }).due);
  check('a patrol finds it', found && b.due > G.t);
  check(
    'and it is carried away',
    run(G, 500, () => !G.bodies.length),
  );
  G.bodies.push({ ...b, t: G.t, due: 0, x: 300, y: 300 });
  run(G, 4400);
  check('nobody lies there for more than three days', !G.bodies.length);
}
// ---- With the blocking force, on foot ----
{
  const C = {};
  let once = 0,
    ruined = 0;
  for (const stop of ['fire', 'tree', 'car', 'charge'])
    for (let i = 1; i <= N; i++) {
      try {
        const s = plan(200 + i, stop, 'rifle', 'block');
        if (!s || s.no) continue;
        const { G, t, pl, b } = s,
          me = pl.parts.find(a => a.who === 'EMILY');
        const q = L.roadNear(b.pos, 300) || b.pos;
        L.planSet({ do: 'part', id: b.id, pos: { x: q.x + 45, y: q.y } });
        L.planSet({ do: 'part', id: me.id, pos: { x: q.x + 70, y: q.y } });
        let ok = false;
        for (let j = 0; j < 5 && !ok; j++) ok = L.planAgree().ok;
        if (!ok || !run(G, 2500, () => pl.parts.every(a => a.st === 'place') || G.plan !== pl) || G.plan !== pl) continue;
        run(G, Math.max(0, pl.at - G.t));
        L.fEnter(t);
        F.rule = 'attack';
        L.fStep(1 / 30);
        L.planWord('go');
        let saw = false,
          dead = 0,
          out = false,
          why = '';
        F.say = x => (/stopped|through/.test(x) ? (why = x) : 0);
        for (let k = 0; k < 40000 && F.t && G.plan === pl && pl.st !== 'after'; k++) {
          L.fStep(1 / 30);
          if (k % 30 === 0) L.step(saw && (F.col || F.helped) ? 1 / 60 : 0.5);
          if (F.col) {
            saw = true;
            if (L.colTrucks().some(o => o.known)) once++;
            // as the weapons thread's engineHit leaves a truck: for good, and nobody's
            const T = L.colTrucks(),
              hit = stop === 'fire' && i % 2 && !dead && T.find(o => o.known);
            if (hit) {
              Object.assign(hit, { stopped: 'engine', dead: true, owner: null });
              dead = T.reduce((n, o) => n + o.n, 0);
            }
          } else if (dead && F.helped && !out) {
            out = true;
            if (F.helped.n !== dead) throw Error(`only ${F.helped.n} of ${dead} got out of the dead truck`);
            ruined++;
          } else if (saw && !F.helped) break;
        }
        F.say = null;
        const key = stop + ': ' + (saw ? why || 'nothing said' : 'no trucks came');
        C[key] = (C[key] || 0) + 1;
        if (F.t) L.fLeave();
        if (G.patrols.some(p => p.help) || G.trucks.some(o => o.col)) throw Error('something of them stays on the map');
        if (!run(G, 1500, () => G.over || G.plan !== pl || pl.st === 'after')) throw Error('no end: ' + pl.st + pl.parts.map(a => a.st));
      } catch (e) {
        check(stop + ' ' + i, false, e.stack.split('\n').slice(0, 4).join(' '));
      }
    }
  console.log(JSON.stringify(C, null, 1));
  check('trucks came down the road and were seen', once > 0);
  check('soldiers get out of a truck whose engine is ruined', ruined > 0, ruined);
}
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
