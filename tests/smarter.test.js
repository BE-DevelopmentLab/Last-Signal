// The drone, the jamming and the officer who learns when you call, one situation at a time and without a screen: node smarter.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});F.say=s=>SAID.push(s);const SAID=[];return {SAID,F,WX,newGame,step,order,teamOf,fitGame,woodAt,wetAt,riverD,dist,teamPath,transmit,node,newKey,keyOf,droneUp,droneFinds,droneView,seenAbove,droneHeard,openAbove,droneNow,jamAt,jamStart,jamStep,asBelieved,commPath,habitIn,hoursStep,noteCall,expectNow,riGone,burnPost,reveal,fEnter,fStep,fLeave,hAt,footAt,handsNear,startHunt,addTeam,keyDay,shoot,PLACE,DRONE,JAM,HOURS,W,use(g){G=g}}})()`,
);
const { dist, PLACE, DRONE, JAM, HOURS } = L;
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
const still = G => {
  for (const p of G.patrols) Object.assign(p, { x: 60, y: 60, path: [], mode: 'rest', until: 1e9, dog: 0 });
};
const knew = (G, re) => G.truth.some(l => re.test(l.text)),
  said = (G, re) => G.log.some(l => re.test(l.text));
// Ground with nothing overhead for a long way, and closed woods
const spot = ok => {
  for (let x = 1500; x < 8500; x += 60) for (let y = 1500; y < 8500; y += 60) if (ok({ x, y })) return { x, y };
};
const all = (q, r, f) => [0, 1, 2, 3, 4, 5, 6, 7].every(i => f({ x: q.x + Math.cos(i * 0.785) * r, y: q.y + Math.sin(i * 0.785) * r })) && f(q);
L.newGame(1);
const FIELD_ = spot(q => all(q, 200, o => L.openAbove(o) === 1 && !L.wetAt(o.x, o.y)) && dist(q, PLACE.FARM) > 500),
  WOODS = spot(q => all(q, 60, o => L.openAbove(o) === 0 && !L.wetAt(o.x, o.y)) && L.riverD(q.x, q.y) > 200);
const noon = (seed, alert = 60) => {
  const G = L.newGame(seed);
  still(G);
  G.t = 11 * 60;
  G.en.alert = alert;
  G.en.jamNext = 1e9;
  return G;
};
const over = (G, q, more = {}) => {
  L.droneUp();
  return Object.assign(G.drone, { x: q.x, y: q.y, at: { ...q }, mode: 'look', leg: null, home: { x: q.x, y: q.y + 500 }, air: 40, ...more });
};
const out = (G, id, q, more = {}) => Object.assign(L.teamOf(id), { x: q.x, y: q.y, away: true, policy: 'silent' }, more);

// ---- When it flies ----
{
  let G = noon(3, DRONE.from - 5);
  run(G, 60);
  check('no drone while they are calm', !G.drone);
  G = noon(3);
  check(
    'at high alert it goes up',
    run(G, 5, () => G.drone),
  );
  const post = G.posts.find(p => p.id === G.drone.post);
  check('from a listening post', dist(G.drone, post) < 1500, post.id);
  check('it comes back before its battery is flat', run(G, 60, () => !G.drone) && !knew(G, /flat battery/));
  const next = G.en.air.next - G.t;
  check('and rests between flights', next > DRONE.every[0] - 5, Math.round(next) + ' min');
  G = noon(3);
  G.t = 23 * 60;
  G.en.alert = 100;
  run(G, 120);
  check('not at night', !G.drone);
  for (const k of ['rain', 'fog']) {
    G = noon(3);
    L.WX.force = k;
    L.WX.key = '';
    run(G, 60);
    check('not in ' + k, !G.drone);
    L.WX.force = 'fair';
  }
  G = noon(3);
  for (const p of G.posts) p.down = 1e9;
  run(G, 60);
  check('not with both posts burned', !G.drone);
}
// ---- What it sees ----
{
  const G = noon(4),
    a = out(G, 'JAKE', FIELD_),
    b = out(G, 'BRAD', WOODS);
  over(G, FIELD_);
  const r = o => Math.round(L.seenAbove(Object.assign(a, { gait: 'careful', still: 0, hide: 0 }, o)));
  const walk = r({}),
    run_ = r({ gait: 'fast' }),
    flat = r({ still: 1, hide: 1e9 });
  check('running shows more than walking, and lying flat least', run_ > walk && walk > flat && flat > 0, `${run_}, ${walk}, ${flat} m`);
  check('leaves hide people', L.seenAbove(b) === 0);
  check('a roof hides people', L.seenAbove(L.teamOf('EMILY')) === 0);
  a.bag.uni = 1;
  a.uni = true;
  check('their own uniforms help', r({}) < walk * 0.5);
}
{
  // walking in the open under it, and in the woods
  const find = (q, k) => {
    let n = 0;
    for (let i = 1; i <= 20; i++) {
      const G = noon(i * 31),
        t = out(G, 'JAKE', q, { stance: 'fight' });
      P_(G, 'jake').weapon = 'none';
      t.tasks = [{ kind: 'move', x: q.x + 900, y: q.y, how: 'careful', straight: true }];
      over(G, q);
      n += run(G, 6, () => G.drone && G.drone.on === t.id);
    }
    return n;
  };
  const a = find(FIELD_),
    b = find(WOODS);
  check('it finds people in a field and not in the woods', a > 9 && b < a / 3, `${a} and ${b} of 20`);
}
function P_(G, id) {
  return G.people.find(p => p.id === id);
}
{
  const G = noon(6),
    t = out(G, 'JAKE', FIELD_, { policy: 'report', stance: 'fight' }),
    p = G.patrols[0];
  P_(G, 'jake').weapon = 'none';
  Object.assign(p, { x: FIELD_.x + 1500, y: FIELD_.y, until: 1e9 });
  const a0 = G.en.alert,
    d = over(G, FIELD_);
  L.droneFinds(d, t);
  check('it raises alert and calls the nearest patrol', G.en.alert > a0 && p.order && dist(p.order, t) < 50, p.id);
  run(G, 8);
  check('the patrol comes', p.mode === 'tosearch');
  Object.assign(t, { x: WOODS.x, y: WOODS.y, tasks: [], path: [] });
  Object.assign(d, { x: WOODS.x, y: WOODS.y });
  check(
    'under the leaves it loses them again',
    run(G, 15, () => !G.drone || !G.drone.on),
    t.obs.map(o => o.say) + '',
  );
}
{
  // people on their way get out of the open by themselves, and go on afterwards
  const edge = spot(
      q =>
        L.openAbove(q) === 1 &&
        !L.wetAt(q.x, q.y) &&
        all(q, 150, o => !L.wetAt(o.x, o.y)) &&
        [0, 1, 2, 3, 4, 5].some(i => L.openAbove({ x: q.x + Math.cos(i) * 110, y: q.y + Math.sin(i) * 110 }) === 0) &&
        !all(q, 60, o => L.openAbove(o) < 1),
    ),
    G = noon(8),
    t = out(G, 'JAKE', edge);
  t.tasks = [{ kind: 'move', x: edge.x + 1500, y: edge.y, how: 'careful' }];
  over(G, { x: edge.x + 700, y: edge.y }, { mode: 'go', at: { x: edge.x + 500, y: edge.y } });
  L.step(0.5);
  check('whoever hears it runs for the trees', t.tasks[0].duck === true && t.tasks.length === 2);
  run(G, 6);
  check('and lies there while it is about', L.openAbove(t) < 0.2 && t.hide > G.t - 3, L.openAbove(t).toFixed(2));
  G.drone = null;
  G.en.air.next = 1e9;
  run(G, 12);
  check('then goes on', t.tasks[0].kind === 'move' && !t.tasks[0].duck && t.path.length > 0);
}
{
  let hit = 0,
    heard = 0;
  for (let i = 1; i <= 40; i++) {
    const G = noon(i * 7),
      t = out(G, 'BRAD', FIELD_, { stance: 'fight' });
    Object.assign(P_(G, 'brad'), { weapon: 'rifle', ammo: 60 });
    over(G, FIELD_);
    if (run(G, 6, () => G.fallen || !G.drone) && knew(G, /shot down the drone/)) hit++;
    heard += G.patrols.some(p => p.order);
  }
  check('people told to fight may bring it down, and are heard', hit > 5 && hit < 39 && heard > 35, `${hit} of 40, heard ${heard}`);
}
// ---- On foot ----
{
  const G = noon(12),
    t = out(G, 'BRAD', FIELD_);
  Object.assign(P_(G, 'brad'), { weapon: 'rifle', ammo: 60 });
  const d = over(G, { x: FIELD_.x, y: FIELD_.y + 180 });
  L.fEnter(t);
  L.fStep(0.03);
  const m = L.F.men[0];
  check('on foot it is heard, with the way it comes from', L.droneNow(m) && L.droneNow(m).dir === 'south', JSON.stringify(L.droneNow(m)));
  const v = L.droneView(t);
  m.low = true;
  check('lying down on foot helps', L.droneView(t) < v);
  let n = 0;
  for (let i = 0; i < 60 && G.drone; i++) {
    m.cd = m.rel = m.v = 0;
    m.mag = 5;
    n++;
    const z = L.hAt(d.x, d.y) + DRONE.high;
    L.shoot(m, Math.atan2(d.x - m.x, d.y - m.y), null, { far: dist(m, d), z, spread: 0.3 });
  }
  check('aimed at, it can be shot down', !G.drone && !!G.fallen, `after ${n} rounds`);
  check(
    'the round stops there',
    L.F.shots.some(s => s.by && s.by.mat === 'metal'),
  );
  const loose = { ...G.fallen };
  Object.assign(m, { x: loose.x, y: loose.y });
  Object.assign(t, { x: loose.x, y: loose.y });
  for (const p of G.patrols) delete p.fight;
  const h = L.handsNear().find(q => q.do === 'wreck');
  check('the wreck can be taken apart', !!h);
  const was = t.carry.parts;
  if (h) h.go();
  check('for parts and a battery', t.carry.parts > was && !G.fallen, JSON.stringify(t.carry));
  L.fLeave();
  check('they have one less, and get another later', G.en.air.left === DRONE.stock - 1 && G.en.air.due > G.t + 2000);
}
// ---- Jamming ----
const far = PLACE.FARM; // the radio reaches it well
{
  const G = noon(20),
    t = out(G, 'BRAD', { x: far.x, y: far.y });
  G.camp.operator = 'emily';
  t.radio = 'ham';
  t.charge = 100;
  L.newKey('One', 'keyword', 'QXJVKW');
  t.key = G.key;
  const f = L.keyOf(G.key).freq;
  check('the radio reaches them', !!L.teamPath(t));
  G.en.jam = { kind: 'channel', freq: f, post: G.posts[0].id, t: G.t, until: G.t + 400 };
  check('a drowned channel does not', !L.teamPath(t));
  check('what you expect follows what you know', !!L.asBelieved(() => L.commPath(L.node.camp(), L.node.team(t))));
  L.jamStep();
  check('the tent hears the roar at once', said(G, /roar has settled/) && G.known.jam.freq === f);
  check('and then expects it', !L.asBelieved(() => L.commPath(L.node.camp(), L.node.team(t))));
  const old = t.key;
  L.newKey('Two', 'keyword', 'ZZTOPQ', true);
  t.sched = [...G.sched];
  for (let i = 0; i < 16; i++) {
    G.t += 5;
    L.jamStep();
  }
  check('people with the key list go on to the next channel', t.key !== old && !!L.teamPath(t));
  const k = t.key;
  L.keyDay();
  check('and are on the same key as the others in the morning', t.key === k && G.key === k);
  t.key = old;
  L.newKey('Three', 'keyword', 'PLMOKN');
  t.key = G.key;
  check('so does a new key, once they have it', !!L.teamPath(t));
  t.key = old;
  L.burnPost(null, G.posts[0]);
  L.jamStep();
  check('burning the post ends it', !G.en.jam && !!L.teamPath(t) && said(G, /has stopped/));
}
{
  const G = noon(21);
  G.camp.operator = 'emily';
  const jam = { kind: 'area', x: 3000, y: 3000, r: JAM.r, post: G.posts[0].id, t: G.t, until: G.t + 400 };
  G.en.jam = jam;
  const t = out(G, 'BRAD', { x: 3050, y: 3000 }, { radio: 'frs' });
  check(
    'round a place every channel suffers, most in the middle',
    L.jamAt(t, 'frs') > L.jamAt({ x: 4500, y: 3000 }, 'ham') && !L.jamAt({ x: 5200, y: 3000 }, 'ham'),
  );
  L.jamStep();
  check('camp does not know of it', !G.known.jam);
  check(
    'those who are there do',
    t.obs.some(o => o.kind === 'jam'),
  );
  Object.assign(t, { x: G.camp.x, y: G.camp.y });
  L.step(0.5);
  check('and tell it at home', !!G.known.jam && G.known.jam.kind === 'area');
}
{
  const G = noon(22);
  G.en.jamNext = 0;
  G.en.fixes.push({ x: 4000, y: 4000, r: 200, t: G.t });
  check('they begin by themselves at high alert, where they had a trace of you', run(G, JAM.first[1] + 10, () => G.en.jam) && G.en.jam.kind === 'area');
  check(
    'and stop after some hours',
    run(G, JAM.lasts[1] + 10, () => !G.en.jam),
  );
}
// ---- The officer ----
const calls = (G, hours, days = 4) => {
  G.calls = [];
  const t = G.t;
  for (let d = 0; d < days; d++)
    for (const h of [].concat(typeof hours === 'function' ? hours(d) : hours)) {
      G.t = (d + 1) * 1440 + h * 60;
      L.noteCall(true);
    }
  G.t = Math.max(t, G.t + 5);
};
{
  const G = noon(30);
  calls(G, [7.1, 15]);
  const a = L.habitIn(G.calls);
  check('calling at the same hours is a habit', a && a.days >= 3, JSON.stringify(a));
  calls(G, d => [[5], [9.5], [14], [19]][d]);
  check('calling at odd hours is not', !L.habitIn(G.calls));
  calls(G, d => [0, 1, 2, 3, 4, 5, 6, 7].map(i => (i * 3 + d * 0.7) % 24));
  check('nor is calling all day', !L.habitIn(G.calls));
  calls(G, [23.8], 4);
  check('midnight is an hour like any other', !!L.habitIn(G.calls));
}
{
  const G = noon(31);
  G.camp.operator = 'emily';
  calls(G, 7);
  G.en.alert = 60;
  L.hoursStep();
  check('he learns the hour', G.en.habit && G.en.habit.h === 7, G.truth[G.truth.length - 1].text);
  check('your own people warn you', said(G, /We have called at about/));
  G.en.fixes = [{ x: 4000, y: 4000, r: 300, t: G.t }];
  const h = G.en.habit.h;
  G.t = 5 * 1440 + h * 60 - 40;
  L.hoursStep();
  check(
    'a patrol is out before you call',
    G.patrols.some(p => p.order && dist(p.order, { x: 4000, y: 4000 }) < 10),
  );
  G.t = 5 * 1440 + h * 60;
  check('they are ready at that hour', L.expectNow());
  G.t += 180;
  check('and not later', !L.expectNow());
  G.t += HOURS.forget;
  L.hoursStep();
  check('two days without a call and he gives up', !G.en.habit);
  calls(G, 7);
  G.en.alert = 60;
  L.hoursStep();
  L.riGone(null, 'was shot');
  L.hoursStep();
  check('with the colonel dead, nobody knows it', !G.en.habit);
  L.hoursStep();
  check('until the next one takes over', !G.en.habit);
  G.named.ri.after = G.t;
  L.hoursStep();
  check('who learns it as well', !!G.en.habit);
  L.reveal({ id: 1, t: G.t, k: 0, plain: 'SEVENTEEN TO ALL POSTS THEY CALL AT SEVEN BE READY', at: PLACE.BRIDGE, pid: 'HOURS' });
  check('his order can be read', said(G, /Read enemy traffic: SEVENTEEN/) && !G.known.plans.length);
}
// ---- Saves ----
{
  const G = noon(40);
  over(G, FIELD_);
  G.en.jam = { kind: 'area', x: 3000, y: 3000, r: 900, post: 'LP1', t: G.t, until: G.t + 60 };
  const g = JSON.parse(JSON.stringify(G));
  L.use(g);
  run(g, 30);
  check('a game saved with it in the air goes on', g.t > G.t);
  for (const k of ['drone', 'fallen', 'calls', 'hourSaid']) delete g[k];
  for (const k of ['air', 'jam', 'jamNext', 'habit']) delete g.en[k];
  L.fitGame(g);
  run(g, 1500);
  check('a game saved before all this opens and goes on', !!g.en.air && Array.isArray(g.calls) && !/NaN|null,"y"/.test(JSON.stringify(g)));
}
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
