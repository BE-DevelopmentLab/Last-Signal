// Towns, volunteers, the UN, the deputies and the resistance's favors, one situation at a time: node folk.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,step,teamOf,fitGame,volunteer,smallHours,tellStory,holdPerson,freePerson,sendHome,sitDown,gift,townMorning,townOf,moodMorning,volunteerMorning,cellMorning,aidRefusal,shedGear,armUp,bare,looksPlain,fameUp,visR,aidRoute,heard,lawSees,lawHurt,lawNear,strength,capOf,ask,drop,grieve,askLocal,townOrders,friendOrders,folkOrder,lawWords,tryReport,campTeams,isNight,PLACE,FOLK,GOALS,CON,P}})()`,
);
const { PLACE, FOLK } = L;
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
const noLaw = G => {
  for (const u of G.law) Object.assign(u, { mode: 'off', next: 1e9, x: -9000, y: -9000 });
};
const said = (G, re) => G.log.some(l => re.test(l.text)),
  heardOf = (t, re) => t.obs.some(o => re.test(o.text || ''));
const put = (t, p) => Object.assign(t, { x: p.x, y: p.y, away: true, tasks: [], path: [], policy: 'silent' });
const give = (t, k, p) => (t.tasks = [{ x: p.x, y: p.y, how: 'hidden', ...k }]);
const at = (G, h) => (G.t = Math.floor(G.t / 1440) * 1440 + h * 60);
const start = seed => {
  const G = L.newGame(seed);
  quiet(G);
  noLaw(G);
  return G;
};
const ally = (G, id, trust = 60) => Object.assign(L.townOf(id), { ally: true, known: true, trust, seen: { t: G.t, trust } });
const joins = (G, side, id = 'DEREK') => {
  const p = L.volunteer(ally(G, 'FLAGPOND'), true),
    t = L.teamOf(id);
  t.people.push(p.id);
  p.side = side;
  p.seems = side;
  return p;
};
const stay = (G, u, p, x = {}) => Object.assign(u, { x: p.x, y: p.y, mode: 'stay', to: p.id, until: G.t + 1e6, path: [], guards: u.full, back: 0, ...x });

{
  const G = start(3),
    o = ally(G, 'RICECREEK', 40);
  const plain = L.gift({ ...o, need: null }, { food: 0, meds: 2, batt: 0, ammo: 0 });
  o.need = { k: 'meds', n: 2, of: 2, by: 1e9 };
  const asked = L.gift(o, { food: 0, meds: 2, batt: 0, ammo: 0 });
  check('a gift counts for more when it was asked for', asked >= plain + FOLK.town.met && !o.need, `${plain} against ${asked}`);
  o.trust = 60;
  o.need = { k: 'food', n: 5, of: 5, by: G.t - 1 };
  o.seen.need = { ...o.need };
  L.townMorning(o);
  check('leaving a request unanswered costs trust', o.trust === 60 - FOLK.town.failed, o.trust);
  o.trust = 60;
  o.need = { k: 'food', n: 5, of: 5, by: G.t - 1 };
  o.seen.need = null;
  L.townMorning(o);
  check('but not when you never heard of it', o.trust === 60);
}
{
  const G = start(4),
    n = { Wary: 0, 'With us': 0 };
  for (let i = 0; i < 4000; i++) {
    const w = i % 2;
    G.people.length = 6;
    const p = L.volunteer({ id: 'FLAGPOND', trust: w ? 90 : 30 });
    if (p.side === 'informer') n[w ? 'With us' : 'Wary']++;
  }
  check('towns that trust you send fewer informers', n.Wary > 300 && n['With us'] < 130, JSON.stringify(n));
}
{
  let seen = 0,
    plain = 0,
    sent = 0;
  for (let s = 0; s < 40; s++) {
    const G = start(100 + s),
      p = joins(G, s % 2 ? 'informer' : 'true');
    for (const q of G.patrols) Object.assign(q, { out: 0, x: PLACE.BRIDGE.x, y: PLACE.BRIDGE.y, mode: 'route', order: null });
    for (let i = 0; i < 6; i++) L.smallHours();
    const c = G.log.filter(l => /bedroll was empty/.test(l.text)).length;
    if (s % 2) {
      seen += c;
      sent += G.truth.some(l => /left word of roughly where/.test(l.text));
    } else plain += c;
    if (!p) throw 1;
  }
  check('an informer slips away far more often than others', seen > plain * 5 && plain > 0, `${seen} against ${plain} in 120 nights`);
  check('in time an informer gives away the camp', sent > 5, `${sent} of 20 within six nights`);
}
{
  const G = start(5),
    a = joins(G, 'informer');
  Object.assign(G.patrols[0], { out: 0, x: PLACE.BRIDGE.x, y: PLACE.BRIDGE.y, mode: 'route' });
  L.tellStory(a, 'QUARRY');
  L.smallHours();
  const o = G.patrols[0].order;
  check('a story told to an informer brings a patrol to the place', o && Math.hypot(o.x - PLACE.QUARRY.x, o.y - PLACE.QUARRY.y) < 200);
  check('and nothing the player sees says so', !G.log.some(l => /passed on|informer/.test(l.text)));
  const H = start(5),
    b = joins(H, 'true');
  Object.assign(H.patrols[0], { out: 0, x: PLACE.BRIDGE.x, y: PLACE.BRIDGE.y, mode: 'route' });
  L.tellStory(b, 'QUARRY');
  L.smallHours();
  check('a story told to someone loyal goes nowhere', !H.patrols[0].order);
}
{
  const G = start(6),
    p = joins(G, 'informer');
  L.holdPerson(p);
  check('a held volunteer leaves the group', p.st === 'held' && !L.teamOf('DEREK').people.includes(p.id));
  for (let i = 0; i < 12; i++) L.volunteerMorning();
  check('an informer under guard admits it', !!p.confessed && said(G, /has admitted it/));
  const q = joins(G, 'true'),
    o = L.townOf('FLAGPOND');
  L.holdPerson(q);
  G.t += 3000;
  const was = o.trust;
  L.volunteerMorning();
  check('holding someone loyal angers their town', o.trust === was - FOLK.informer.wronged && !q.confessed);
  L.freePerson(q);
  check('someone released joins a group again', q.st === 'ok' && G.teams.some(t => t.people.includes(q.id)));
  L.sendHome(q);
  check('someone sent home is gone from every group', q.st === 'home' && !G.teams.some(t => t.people.includes(q.id)));
}
{
  const G = start(7),
    p = joins(G, 'true'),
    emily = L.P('emily'),
    t = L.teamOf('DEREK'),
    before = emily.mood,
    s = L.strength([emily]);
  put(t, PLACE.QUARRY);
  L.drop(t, p, 'gone');
  const vol = before - emily.mood;
  L.drop(L.teamOf('RACHEL'), L.P('rachel'), 'gone');
  check('losing people wears on the others, and one of the six most', vol > 0 && before - emily.mood > vol * 2.5, `${before} to ${emily.mood}`);
  emily.mood = 5;
  check('someone at breaking point fights worse', L.strength([emily]) < s * 0.85);
  const q = joins(G, 'true', 'EMILY');
  q.mood = 0;
  L.moodMorning();
  check('a volunteer who has had enough goes home', q.st === 'home');
}
{
  const G = start(8),
    t = L.teamOf('DEREK'),
    c = L.capOf(t),
    f = G.camp.food;
  const p = joins(G, 'true');
  p.trade = 'farmhand';
  const more = L.capOf(t) - c;
  p.trade = 'hunter';
  L.volunteerMorning();
  check('trades matter: farmhands carry more, hunters bring food', more === 32 + 4 * FOLK.farmhand && G.camp.food === f + 1);
}
{
  const G = start(9),
    un = G.law[0];
  Object.assign(un, { next: 0 });
  at(G, 12);
  run(G, 1500, () => un.mode === 'stay');
  check('the UN truck comes to a town in the morning', un.mode === 'stay' && G.towns.some(o => o.id === un.to), `${un.to} at ${((G.t / 60) % 24).toFixed(1)}`);
  run(G, 700, () => un.mode === 'off');
  check('and goes home the same day', un.mode === 'off' && un.next > G.t + 1000);
}
// In line for UN aid at Rice Bend. ready changes the group first
const line = (seed, ready = () => {}, who = 'AMANDA') => {
  const G = start(seed),
    t = L.teamOf(who);
  ally(G, 'RICEBEND');
  put(t, PLACE.RICEBEND);
  L.shedGear(t);
  ready(G, t);
  stay(G, G.law[0], PLACE.RICEBEND);
  give(t, { kind: 'aid' }, PLACE.RICEBEND);
  at(G, 11);
  run(G, 90, () => !t.tasks.some(k => k.kind === 'aid') || !t.people.length);
  return { G, t, fed: t.carry.food > 0 && t.carry.meds > 0, taken: L.P(who.toLowerCase()).st === 'captured' };
};
const many = ready => {
  const r = Array.from({ length: 20 }, (_, s) => line(200 + s, ready));
  return { fed: r.filter(q => q.fed).length, taken: r.filter(q => q.taken).length };
};
{
  const a = many(),
    note = q => `${q.fed} fed, ${q.taken} taken of 20`;
  check('the UN always feeds unarmed people with no gear', a.fed === 20 && !a.taken, note(a));
  const hurt = many((G, t) => (L.P('amanda').wound = 2880));
  check('wounded or not', hurt.fed === 20, note(hurt));
  const alert = many(G => (G.en.alert = 100));
  check('and however alert the valley is', alert.fed === 20, note(alert));
  const gun = many((G, t) => L.armUp(t));
  check('nobody with a weapon or gear is fed, and some are taken', !gun.fed && gun.taken > 2 && gun.taken < 15, note(gun));
  const radio = many((G, t) => (t.radio = 'frs'));
  check('a radio alone is enough to be refused', !radio.fed, note(radio));
  const known = many((G, t) => (L.P('amanda').fame = 60));
  check('nor anyone notorious', !known.fed && known.taken > 4, note(known));
  const friend = many((G, t) => {
    L.P('amanda').fame = 60;
    Object.assign(G.law[1], { friend: true, sworn: true });
  });
  check('unless a friendly deputy keeps them off the list', friend.fed === 20, note(friend));
  const hated = many(G => (L.townOf('RICEBEND').trust = 5));
  check('a town that distrusts us has us turned away', !hated.fed && !hated.taken, note(hated));
  const { G, t } = line(230);
  const food = t.carry.food;
  give(t, { kind: 'aid' }, PLACE.RICEBEND);
  run(G, 90, () => !t.tasks.some(k => k.kind === 'aid'));
  check('once per visit', t.carry.food === food && heardOf(t, /names for today/));
}
{
  // the whole trip, hiding things on the way
  const G = start(12),
    t = L.teamOf('BRAD'),
    p = L.P('brad'),
    o = ally(G, 'RICEBEND'),
    had = { weapon: p.weapon, ammo: p.ammo, radio: t.radio };
  put(t, { x: PLACE.RICEBEND.x + 900, y: PLACE.RICEBEND.y });
  t.radio = had.radio = 'frs';
  t.carry.batt = 1;
  L.heard(t, '');
  at(G, 9);
  stay(G, G.law[0], PLACE.RICEBEND);
  G.known.due = { id: 'RICEBEND', t: G.t };
  const menu = L.townOrders(o, t).map(q => q[0]);
  check('an armed group is offered a place to hide its gear', menu.includes('aid:near') && !menu.includes('aid'), menu.join());
  t.tasks = L.aidRoute('aid:near', t, PLACE.RICEBEND);
  let far = 0;
  run(G, 300, () => {
    if (G.gear.length) far = Math.hypot(G.gear[0].x - PLACE.RICEBEND.x, G.gear[0].y - PLACE.RICEBEND.y);
    return G.gear.length;
  });
  check('they hide it outside town', far > 300 && far < 750 && L.bare(t) && p.weapon === 'none' && !t.radio, Math.round(far) + ' m');
  const r = L.visR({ mode: 'walk' }, t);
  p.fame = 90;
  check('by day they pass for locals, unless they are notorious', r < L.visR({ mode: 'walk' }, t));
  p.fame = 0;
  check('and cannot fight', L.strength([p]) === 0);
  run(G, 900, () => !t.tasks.length);
  check(
    'then collect it, with the aid',
    p.weapon === had.weapon && p.ammo === had.ammo && t.radio === had.radio && t.carry.batt === 1 && t.carry.meds >= 2 && !G.gear.length,
    `${p.weapon}, ${t.carry.food} food, ${t.carry.meds} medicine`,
  );
}
{
  const G = start(13),
    t = L.teamOf('BRAD');
  put(t, PLACE.RICEBEND);
  L.shedGear(t);
  const g = G.gear[0];
  Object.assign(G.patrols[0], { out: 0, x: g.x + 5, y: g.y, mode: 'rest', until: 1e9 });
  Object.assign(t, { x: 1200, y: 1200 });
  run(G, 3000, () => !G.gear.length);
  check('a patrol can find what was hidden', !G.gear.length);
  Object.assign(G.patrols[0], { out: 1e9, x: -9000, y: -9000 });
  put(t, g);
  give(t, { kind: 'arm' }, g);
  run(G, 60, () => !t.tasks.length);
  check('and then it is gone', heardOf(t, /What we hid is gone/) && L.P('brad').weapon === 'none');
}
{
  // everything left at camp, and a different group coming home first
  const G = start(14),
    t = L.teamOf('BRAD'),
    u = L.teamOf('AMANDA'),
    w = L.P('brad').weapon;
  at(G, 7);
  t.tasks = [{ kind: 'shed', x: G.camp.x, y: G.camp.y }, { kind: 'move', x: G.camp.x + 300, y: G.camp.y }, { kind: 'return' }];
  run(G, 60, () => t.away);
  check('gear can stay at camp', t.away && L.bare(t) && G.gear.length === 1 && t.carry.food > 0 && !t.carry.ammo);
  L.armUp(u);
  check('nobody else takes it', G.gear.length === 1 && L.P('amanda').weapon === 'rifle');
  run(G, 300, () => !t.away);
  check('and is waiting when they come home', !G.gear.length && L.P('brad').weapon === w);
}
{
  const G = start(10),
    d = G.law[1],
    t = L.teamOf('AMANDA'),
    p = joins(G, 'true', 'AMANDA');
  put(t, PLACE.FLAGPOND);
  d.friend = true;
  stay(G, d, PLACE.FLAGPOND);
  L.lawSees(d, t);
  check('a friendly deputy drives on', heardOf(t, /drove on/) && !G.patrols[0].order);
  give(t, { kind: 'sound', who: d.id }, PLACE.FLAGPOND);
  run(G, 60, () => d.sworn);
  check('and joins when you ask', d.sworn === true && heardOf(t, /is with us/));
  const e = G.law[2],
    n = t.people.length;
  e.friend = false;
  e.guards = 2;
  let shots = 0;
  for (let s = 0; s < 20; s++) {
    const H = start(300 + s),
      u = H.law[2],
      q = L.teamOf('AMANDA');
    u.friend = false;
    joins(H, 'true', 'AMANDA');
    put(q, PLACE.FLAGPOND);
    stay(H, u, PLACE.FLAGPOND);
    give(q, { kind: 'sound', who: u.id }, PLACE.FLAGPOND);
    run(H, 60, () => heardOf(q, /went for a gun/) || !H.teams.includes(q));
    shots += H.people.some(x => x.st === 'captured');
  }
  check('asking the wrong deputy costs someone about half the time', shots > 5 && shots < 17, `${shots} of 20`);
  if (!p || !n) throw 1;
}
{
  const G = start(11);
  for (const o of G.towns) o.trust = 60;
  L.lawHurt(G.law[0], 2, PLACE.FLAGPOND);
  check(
    'killing UN soldiers costs trust everywhere',
    G.towns.every(o => o.trust === 60 - FOLK.un.killed),
  );
}
{
  const G = start(12),
    c = G.cell,
    o = ally(G, 'FLAGPOND', 50),
    t = L.teamOf('EMILY');
  c.met = true;
  c.members = 4;
  c.risk = 0;
  G.goal.res = 1;
  at(G, 22);
  const go = ask => {
    put(t, c);
    c.next = 0;
    give(t, { kind: 'friends', ask }, c);
    run(G, 60, () => !t.tasks.length);
  };
  go('join');
  const vs = t.people.map(L.P).filter(p => p.vol);
  check('two of the resistance can join you, always loyal', vs.length === 2 && vs.every(p => p.side === 'true' && p.weapon === 'rifle') && c.members === 2);
  go('spread');
  o.trust = 50;
  for (let i = 0; i < 3; i++) L.cellMorning();
  check('talk wins Flag Pond over', o.trust > 70 || c.turned, o.trust);
  let caught = 0,
    careful = 0;
  for (let s = 0; s < 200; s++) {
    Object.assign(c, { members: 4, risk: s % 2 ? 100 : 20, turned: false, spread: 0 });
    L.cellMorning();
    if (c.members < 4) s % 2 ? caught++ : careful++;
  }
  check('asking too much gets them caught', caught > careful * 3, `${caught} against ${careful} of 100 mornings`);
  c.members = 3;
  c.turned = true;
  let spotted = 0,
    trap = 0;
  for (let s = 0; s < 30; s++) {
    const H = start(400 + s),
      q = L.teamOf('RACHEL');
    Object.assign(H.cell, { met: true, members: 3, turned: true, risk: 0 });
    at(H, 22);
    put(q, H.cell);
    Object.assign(H.patrols[0], { out: 0, x: PLACE.BRIDGE.x, y: PLACE.BRIDGE.y });
    give(q, { kind: 'friends', ask: 'eyes' }, H.cell);
    run(H, 40, () => heardOf(q, /wrong way round|was a trap/) || !H.teams.includes(q));
    heardOf(q, /wrong way round/) ? spotted++ : trap++;
  }
  check('a turned cellar can be noticed, or walked into', spotted > 5 && trap > 5, `${spotted} noticed, ${trap} walked in`);
}
{
  const G = start(13),
    right = { liar: 0, real: 0 };
  for (let i = 0; i < 400; i++)
    for (const c of G.contacts.slice(0, 3)) if (L.askLocal(c).auth === 'right answer') right[c.liar ? 'liar' : 'real'] += c.liar ? 1 / 4 : 1 / 8;
  check('only a local usually knows a local answer', right.liar < 35 && right.real > 75, `liar ${right.liar.toFixed(0)}%, others ${right.real.toFixed(0)}%`);
}
{
  const G = start(14);
  joins(G, 'informer');
  const old = JSON.parse(JSON.stringify(G));
  delete old.law;
  delete old.known.law;
  for (const p of old.people) {
    delete p.mood;
    delete p.trade;
    delete p.side;
  }
  L.fitGame(old);
  check('a game saved before this gets what it lacks', old.law.length === 3 && old.people.every(p => p.mood > 0 && (!p.vol || p.trade)));
  check(
    'orders for favors and deputies carry their detail',
    L.folkOrder('friends:eyes').ask === 'eyes' && L.folkOrder('sound:CAR1').who === 'CAR1' && L.folkOrder('move').kind === 'move',
  );
}
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
