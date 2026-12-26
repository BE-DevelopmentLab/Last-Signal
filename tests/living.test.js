// The living valley, without a screen: deer, dogs, hunting, families on the road, looters and children. node living.test.js
const fs = require('fs'),
  L = require('./load.js')(
    ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
    `(()=>{WX.force='fair';S.solve=(m,c,cb)=>cb({text:m});return {S,newGame,step,order,teamOf,group,P,F,WILDS,PLACE,PLACES,TROOPS,dist,fEnter,fStep,fLeave,handsNear,handsDo,fitGame,woodAt,roadD,herdsNear,herdIn,deerChance,huntOdds,makeBand,meet,meetAnswer,meetChoices,meetAsks,wildOf,wild,dogsKnow,lineOfFire,shoot,roadFolk,folkAbout,peopleSet,arrived,lootOn,locName,canSee,haven,atCamp,bandsHere,squads,standing,headTo,hAt,LIVES,familyNear,inWall,wetAt,kidsOut,use(g){G=g}}})()`,
    true,
  );
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : note);
};
const { F, P, WILDS, PLACE, dist } = L,
  real = Math.random,
  chance = v => (Math.random = v == null ? real : () => v);
let G, t, said;
// A quiet valley: patrols far off, nobody on the road, and one group somewhere
function scene(at, who = ['DEREK'], hr = 13) {
  G = L.newGame(7);
  G.t = Math.floor(hr * 60);
  G.law = [];
  G.living.next = { refugees: 1e9, looters: 1e9 };
  L.S.meetAsk = false;
  for (const p of G.patrols) Object.assign(p, { x: 9800, y: 9800, path: [], mode: 'rest', until: 1e9, truck: false, dog: 0 });
  const ts = who.map(L.teamOf);
  if (ts.length > 1) L.group(ts);
  t = ts[0];
  Object.assign(t, { x: at.x, y: at.y, away: true });
  t.carry.food = 6;
  return t;
}
const onFoot = (gait = 'hidden') => {
    said = [];
    L.fEnter(t);
    F.say = s => said.push(s);
    F.who = t.people[0];
    t.drive = { x: 0, y: 0, gait };
    t.grace = 0;
  },
  run = (s, each) => {
    for (let i = 0; i < s * 30 && F.t; i++) {
      L.fStep(1 / 30);
      if (each) each(i / 30);
    }
  },
  has = (o, re) => o.some(e => re.test(e.text || e));

// ---- Deer ----
scene(PLACE.ORCHARD);
{
  let n = 0,
    bad_ = 0,
    cells = 0;
  for (let i = 0; i < 11; i++)
    for (let j = 0; j < 11; j++)
      for (let s = 0; s < 6; s++) {
        cells++;
        const h = L.herdIn(i, j, s);
        if (!h) continue;
        n++;
        if (L.wetAt(h.x, h.y) || L.woodAt(h.x, h.y) <= 0.25 || L.PLACES.some(p => dist(p, h) < 200) || h.n < 1 || h.n > 4) bad_++;
      }
  check('Deer live in the woods, away from people, roads and water', n > cells * 0.5 && !bad_, `${n} of ${cells}, ${bad_} wrong`);
  const a = JSON.stringify(L.herdsNear({ x: 3000, y: 4000 }, 3000));
  check('The same game has the same deer', a.length > 50 && a === JSON.stringify(L.herdsNear({ x: 3000, y: 4000 }, 3000)));
  check('More at dusk than at noon', L.deerChance(18) > L.deerChance(12));
}
const herd = (() => {
  for (let x = 1200; x < 6000; x += 300)
    for (let y = 1200; y < 8000; y += 300) {
      const h = L.herdsNear({ x, y }, 400).find(
        h => h.n > 1 && Array.from({ length: 12 }, (_, k) => k / 2).every(a => !L.inWall(h.x + Math.sin(a) * 60, h.y + Math.cos(a) * 60, 5)),
      );
      if (h) return h;
    }
})();
function pass(gait, soldiers) {
  // walks past the same deer forty times, and counts how often they run and how often a patrol comes to look
  let ran = 0,
    came = 0;
  for (let k = 0; k < 40; k++) {
    scene({ x: herd.x - 260, y: herd.y });
    G.living.rs = k * 7919 + 1;
    const p = G.patrols[0];
    if (soldiers) Object.assign(p, { x: herd.x + 60, y: herd.y + 420, mode: 'rest' });
    L.canSee(p, herd, 4);
    t.tasks = [{ kind: 'move', x: herd.x + 400, y: herd.y + 30, how: gait, straight: true }];
    t.path = [];
    t.hide = 0;
    const seen = t.seen;
    for (const q of G.patrols) seen[q.id] = 1e9;
    for (let i = 0; i < 40 && !ran_(); i++) L.step(0.5);
    if (ran_()) ran++;
    if (p.order && p.order.mode === 'search') came++;
  }
  function ran_() {
    return G.living.gone[herd.id] != null;
  }
  return { ran, came };
}
{
  const fast = pass('fast', true),
    slow = pass('hidden', true),
    none = pass('fast', false);
  check('Running past deer startles them, creeping seldom does', fast.ran > 25 && slow.ran < fast.ran / 2, JSON.stringify([fast, slow]));
  check('A patrol that sees them run comes to look, but not always', fast.came > 3 && fast.came < fast.ran, JSON.stringify(fast));
  check('With no soldiers about, nobody comes', none.came === 0);
}
{
  const at = Array.from({ length: 48 }, (_, k) => ({
      x: herd.x + Math.sin(k / 7.6) * (770 + (k % 3) * 20),
      y: herd.y + Math.cos(k / 7.6) * (770 + (k % 3) * 20),
    })).find(q => L.canSee(q, herd, 4)),
    away = { x: herd.x + ((herd.x - at.x) / dist(herd, at)) * 100, y: herd.y + ((herd.y - at.y) / dist(herd, at)) * 100 };
  scene(at, ['EMILY']);
  t.seen[G.patrols[0].id] = 1e9;
  let told = 0;
  for (let k = 0; k < 60 && !told; k++) {
    delete G.living.gone[herd.id];
    t.hide = 0;
    L.wildOf(t).heard = {};
    Object.assign(G.patrols[0], { ...away, path: [{ x: away.x + 400, y: away.y }], mode: 'route' });
    t.tasks = [{ kind: 'watch', x: t.x, y: t.y }];
    L.step(0.5);
    told = has(t.obs.concat(G.log), /Deer came running|deer/i) ? 1 : 0;
  }
  check('Deer run from soldiers too, and that warns you', !!told, 'nothing told');
}
// on foot
function footDeer(gait, from = 230) {
  scene({ x: herd.x - from, y: herd.y });
  onFoot(gait);
  run(1.6);
  return [...F.wild.herds.values()].find(h => h.id === herd.id);
}
{
  let h = footDeer('hidden');
  check('A herd near you stands there on foot', !!h && h.A.length >= 1 && h.A.every(d => dist(d, F.men[0]) > 100));
  if (h) {
    run(6);
    check('Left alone they go on grazing', !h.ran);
    F.men[0].x = t.x = h.at.x - 80;
    t.drive = { x: 1, y: 0, gait: 'fast' };
    run(3);
    check('Running at them sends them off', h.ran > 0 && has(said, /deer/i), said.join('|'));
    const d0 = Math.min(...h.A.map(d => dist(d, F.men[0])));
    t.drive = { x: 0, y: 0, gait: 'hidden' };
    run(2.5);
    check('and they get away from you', !h.A.length || Math.min(...h.A.map(d => dist(d, F.men[0]))) > d0);
    check('They do not come back that day', !L.herdsNear(herd, 100).some(q => q.id === herd.id));
  }
  L.fLeave();
  // soldiers close by look that way
  chance(0.1);
  h = footDeer('hidden');
  const p = Object.assign(G.patrols[0], { x: h.at.x + 120, y: h.at.y + 60, n: 3, note: 0 });
  run(0.3);
  F.men[0].x = t.x = h.at.x - 60;
  t.drive = { x: 1, y: 0, gait: 'fast' };
  for (let i = 0; i < 60 && !h.ran; i++) L.fStep(1 / 30);
  check('Soldiers who see deer run look toward you', h.ran > 0 && (p.note >= 0.4 || !!p.fight), JSON.stringify([h.ran, p.note]));
  chance();
  L.fLeave();
}
{
  // shooting one
  const h = footDeer('hidden', 200),
    m = F.men[0],
    d = h.A[0];
  P(m.id).ammo = m.mag = 5;
  m.low = false;
  Object.assign(d, { h: 0, mood: 'look', next: 1e9 });
  Object.assign(m, { x: d.x - 60, y: d.y });
  F.stems = [];
  F.far = [];
  h.A.splice(1);
  let got = null;
  const spot = { x: d.x, y: d.y, z: L.hAt(d.x, d.y) + 4 },
    o = L.lineOfFire(m, L.headTo(m, spot), spot);
  check('The sights say what is under them: a deer', o.what === 'A deer', o.what);
  chance(0.5);
  L.shoot(m, L.headTo(m, spot), null, { far: dist(m, spot), z: spot.z, spread: 0 });
  chance();
  check('A good shot brings it down', d.mood === 'down' && F.wild.meat.length === 1, d.mood);
  Object.assign(m, { x: d.x - 4, y: d.y });
  Object.assign(t, { x: m.x, y: m.y });
  t.carry.food = 0;
  const q = L.handsNear().find(o => o.do === 'dress');
  check('It can be dressed for food', !!q);
  if (q) q.go();
  check('and the meat goes in the packs, or into a tree', t.carry.food + G.caches.reduce((s, c) => s + c.food, 0) >= WILDS.hunt.food[0], `${t.carry.food}`);
  L.fLeave();
}

// ---- Dogs ----
{
  const come = (hr, gait, trust) => {
    let n = 0;
    for (let k = 0; k < 40; k++) {
      scene({ x: PLACE.RICECREEK.x, y: PLACE.RICECREEK.y + 330 }, ['DEREK'], hr);
      G.living.rs = k * 104729 + 3;
      const o = G.towns.find(q => q.id === 'RICECREEK');
      Object.assign(o, { trust, ally: trust > 0 });
      t.tasks = [{ kind: 'move', x: PLACE.RICECREEK.x, y: PLACE.RICECREEK.y, how: gait }];
      t.path = [];
      for (let i = 0; i < 8; i++) L.step(0.5);
      if (has(t.obs.concat(G.log), /dog barked/i)) n++;
    }
    return n;
  };
  const night = come(23, 'fast', 0),
    day_ = come(12, 'fast', 0),
    creep = come(23, 'hidden', 0),
    friend = come(23, 'fast', 80);
  check('Dogs bark at strangers, most of all at night', night > 30 && day_ < night && day_ > 5, `${night} ${day_}`);
  check('less at those who creep, and never at friends', creep < night / 2 && !friend, `${creep} ${friend}`);
}
{
  scene({ x: PLACE.RICECREEK.x + 40, y: PLACE.RICECREEK.y + 60 }, ['DEREK'], 12);
  onFoot('fast');
  run(0.2);
  const g = F.wild.dogs.get('RICECREEK')[0];
  check('A dog lives in Rice Creek, out of doors', !!g && !L.inWall(g.x, g.y, 1));
  Object.assign(F.men[0], { x: g.x + 24, y: g.y });
  Object.assign(t, { x: g.x + 24, y: g.y });
  let barks = 0;
  run(6, () => (barks += F.wild.barks.some(b => F.s - b.t < 1 / 60) ? 1 : 0));
  check('It barks at you on foot', barks >= 2 && has(said, /dog/), `${barks} ${said.join('|')}`);
  t.carry.food = 1;
  const q = L.handsNear().find(o => o.do === 'dog');
  check('and can be given something to eat', !!q);
  if (q) q.go();
  barks = 0;
  run(6, () => (barks += F.wild.barks.some(b => F.s - b.t < 1 / 60) ? 1 : 0));
  check('Then it is quiet, and it cost one food', !barks && t.carry.food === 0 && L.dogsKnow('RICECREEK', t), `${barks}`);
  L.fLeave();
}

// ---- Hunting ----
{
  let food = 0,
    came = 0,
    none = 0;
  for (let k = 0; k < 60; k++) {
    scene({ x: herd.x, y: herd.y });
    G.living.rs = k * 31337 + 11;
    Object.assign(G.patrols[0], { x: herd.x + 1500, y: herd.y, mode: 'rest' });
    t.carry.food = 0;
    P('derek').ammo = 20;
    t.tasks = [{ kind: 'hunt', x: t.x, y: t.y }];
    t.path = [];
    for (let i = 0; i < 440 && t.tasks.length; i++) L.step(0.5);
    const f = t.carry.food + G.caches.reduce((s, c) => s + c.food, 0);
    food += f;
    if (!f) none++;
    if (G.patrols.some(p => p.order && p.order.mode === 'search') || has(G.truth, /shoot at a deer/)) came++;
  }
  check('Hunting feeds people, but not every time', food / 60 > 3 && food / 60 < 7 && none > 5, `${(food / 60).toFixed(1)} food, ${none} empty`);
  check('and the shot is heard by patrols near enough', came > 15, `${came}`);
  scene({ x: herd.x, y: herd.y });
  const loud = L.huntOdds(t);
  P('derek').weapon = 'bow';
  P('derek').ammo = 6;
  check('A bow is quieter and harder', L.huntOdds(t) < loud && L.huntOdds(t) > 0);
  P('derek').ammo = 0;
  check('Nobody hunts without anything to shoot', L.huntOdds(t) === 0);
}

// ---- Families on the road ----
const road = kind => {
  const b = L.wild(() => L.makeBand(kind));
  Object.assign(b, { x: t.x + 60, y: t.y + 10, path: [], until: 1e9, n: 3, tail: false });
  if (kind === 'looters') b.guards = 3;
  return b;
};
const field = { x: PLACE.ORCHARD.x + 300, y: PLACE.ORCHARD.y + 250 };
{
  scene(field);
  const b = road('refugees');
  b.to = 'RICECREEK';
  const o = G.towns.find(q => q.id === 'RICECREEK'),
    was = o.trust;
  L.S.meetAsk = true;
  Object.assign(G.living, { ask: { who: 'derek', id: b.id, seen: false, t: G.t } });
  check('A meeting waits for an answer', L.meetAsks() && L.meetChoices().some(c => c[0] === 'feed'));
  L.meetAnswer('feed');
  check('Food for a family', t.carry.food === 4 && b.fed === 1 && !L.meetAsks());
  L.wild(() => L.arrived(b));
  check('earns trust where they arrive', o.trust > was && !G.living.bands.length, `${was} ${o.trust}`);
  // not asked: they decide, and tell you later
  scene(field);
  t.policy = 'silent';
  L.S.meetAsk = true;
  const c = road('refugees');
  L.wild(() => L.meet(t, c));
  check('A silent group decides for itself', !L.meetAsks() && t.obs.length > 1, t.obs.map(e => e.text).join('|'));
}
{
  scene(field, ['DEREK', 'BRAD']);
  const b = road('refugees');
  b.kids = 2;
  onFoot('hidden');
  L.S.meetAsk = true;
  run(0.5);
  const w = F.wild.walkers.get(b.id);
  check('A family is there on foot, children and all', !!w && w.A.length === 5 && w.A.filter(m => m.kid).length === 2);
  const near = [...L.roadFolk(), ...L.folkAbout(t), ...F.foes];
  check('No child is in any list of people who can be shot at', near.length >= 3 && !near.some(m => m.kid));
  // a round right through a child goes on
  const kid = w.A.find(m => m.kid),
    m = F.men[0];
  w.A.filter(q => q !== kid).forEach(q => Object.assign(q, { x: kid.x, y: kid.y + 200 }));
  Object.assign(m, { x: kid.x - 40, y: kid.y });
  const spot = { x: kid.x, y: kid.y, z: L.hAt(kid.x, kid.y) + 3 },
    o = L.lineOfFire(m, L.headTo(m, spot), spot);
  check('and nothing can hit one', !o.q);
  Object.assign(t, { x: b.x - 20, y: b.y });
  Object.assign(m, { x: b.x - 20, y: b.y });
  w.A.filter(q => !q.kid).forEach((q, i) => Object.assign(q, { x: b.x + i * 3, y: b.y }));
  const q = L.handsNear().find(o => o.do === 'family');
  check('E talks with them', !!q);
  if (q) q.go();
  check('and asks what to do', L.meetAsks() && L.meetChoices().some(c => c[0] === 'pass'));
  L.meetAnswer('pass');
  check('once', b.met && !L.familyNear(m).length);
  L.S.meetAsk = false;
  L.fLeave();
}

// ---- Looters ----
{
  const tally = {};
  for (let k = 0; k < 60; k++) {
    scene(field, ['DEREK', 'BRAD']);
    G.living.rs = k * 65537 + 5;
    const b = road('looters');
    b.n = b.guards = 2;
    L.S.meetAsk = true;
    G.living.ask = { who: 'derek', id: b.id, seen: false, t: G.t };
    L.meetAnswer(k % 2 ? 'ambush' : 'scare');
    const s = k % 2 ? 'ambush' : 'scare',
      o = (tally[s] = tally[s] || { gone: 0, hurt: 0, dead: 0 });
    if (!G.living.bands.some(q => !q.off)) o.gone++;
    o.hurt += ['derek', 'brad'].filter(i => P(i).wound).length;
    o.dead += ['derek', 'brad'].filter(i => P(i).st === 'gone').length;
  }
  check('Two against two looters usually win from cover', tally.ambush.gone > 22, JSON.stringify(tally));
  check('but it is a fight, and people get hurt', tally.ambush.hurt > 0 && tally.ambush.dead < 8, JSON.stringify(tally));
  scene(field);
  const b = road('looters');
  L.S.meetAsk = true;
  G.living.ask = { who: 'derek', id: b.id, seen: true, t: G.t };
  check('Looters who have seen you can be paid', L.meetChoices().some(c => c[0] === 'pay') && !L.meetChoices().some(c => c[0] === 'slip'));
  L.meetAnswer('pay');
  check('and take two food', t.carry.food === 4);
  scene(field);
  const c = road('looters');
  c.to = 'ORCHARD';
  Object.assign(c, { x: PLACE.ORCHARD.x, y: PLACE.ORCHARD.y });
  t.x += 3000;
  const s0 = G.stock.ORCHARD.food;
  L.wild(() => L.lootOn(c));
  check('What they go through is half empty afterwards', G.stock.ORCHARD.food === Math.floor(s0 / 2));
}
{
  scene(field, ['DEREK', 'BRAD']);
  const b = road('looters');
  Object.assign(b, { x: t.x + 90, y: t.y });
  onFoot('hidden');
  L.S.meetAsk = true;
  run(0.3);
  const p = F.guards.find(q => q.band);
  check('On foot they are a squad of their own, without armor', !!p && F.foes.filter(f => f.p === p.id).length === 3 && L.TROOPS.looters.lv < 3);
  p.note = 1;
  F.foes.forEach(f => Object.assign(f, { tg: F.men[0], note: 1, chk: 9 }));
  L.fStep(1 / 30);
  check('Seen, they ask for food before anyone shoots', L.meetAsks() && !p.fight, JSON.stringify([p.note, !!p.fight]));
  L.meetAnswer('fight');
  check('and fight if you do', !!p.fight);
  for (const f of F.foes.slice()) if (f.p === p.id) ((f.hp = 0.01), (f.bleed = 50));
  run(1);
  check('Finished, they are gone from the valley', !G.living.bands.includes(b) || b.off, JSON.stringify(b).slice(0, 200));
  L.S.meetAsk = false;
  if (F.t) L.fLeave();
}

// ---- Children in the towns ----
{
  scene({ x: PLACE.FLAGPOND.x + 130, y: PLACE.FLAGPOND.y + 130 }, ['EMILY'], 12);
  G.towns.find(o => o.id === 'FLAGPOND').trust = 80;
  onFoot('hidden');
  run(12);
  const S_ = L.peopleSet('FLAGPOND');
  check('Children play in Flag Pond by day', S_.kids && S_.kids.length > 1 && S_.kids.some(k => !k.in), JSON.stringify(S_.kids && S_.kids.map(k => k.in)));
  check(
    'They are not among the people who can be hit or talked with',
    !S_.people.some(m => S_.kids.includes(m)) && !L.folkAbout(t).some(m => S_.kids.includes(m)),
  );
  check(
    'and keep close to home',
    S_.kids.every(k => dist(k, k.yard) < 45),
  );
  F.booms.push({ x: t.x, y: t.y, t: F.s });
  run(6);
  check(
    'A bang sends them all inside',
    S_.kids.every(k => k.in),
  );
  L.fLeave();
}

// ---- Saves ----
{
  const old = JSON.parse(fs.readFileSync(__dirname + '/old-save.json'));
  L.use(old);
  L.fitGame(old);
  check('An old save gets a living valley', !!old.living && Array.isArray(old.known.bands));
  scene(field);
  road('looters');
  onFoot('hidden');
  run(1);
  let ok = true;
  try {
    ok = JSON.stringify(JSON.parse(JSON.stringify(G))) === JSON.stringify(G);
  } catch (e) {
    ok = false;
  }
  check('A game can be saved in the middle of it', ok);
  L.fLeave();
}
// whole days with everything in it
{
  let met = 0;
  for (let k = 1; k <= 4; k++) {
    G = L.newGame(k * 11);
    L.S.meetAsk = false;
    const p = L.teamOf('DEREK');
    for (let d = 0; d < 6; d++) {
      const q = Object.values(PLACE)[(k * 5 + d * 3) % 20];
      if (G.teams.includes(p) && !G.over) L.order(p, { kind: 'move', x: q.x, y: q.y, how: 'careful' });
      for (let i = 0; i < 2880 && !G.over; i++) L.step(0.5);
    }
    met += Object.keys((p.wild || { met: {} }).met).length;
  }
  check('Six days in four games run without a fault', true);
  console.log('     met on the road in 24 days of walking:', met);
}
console.log(bad ? `${bad} FAILED` : 'All good');
process.exit(bad ? 1 : 0);
