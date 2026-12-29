// node kitlink.test.js [the game repository]. The Kit screen without a page, against the browser game's own rules
const fs = require('fs'),
  repo = require('path').resolve(process.argv[2] || __dirname + '/../..');
const L = require(repo + '/tests/load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});\n${fs.readFileSync(__dirname + '/kitlink.js', 'utf8')}\nreturn {kitState,kitDo,kitFits,newGame,teamOf,group,P,F,layout,fEnter,fLeave,lead,bodyOpen,GEAR,WEAPONS,WEARS,CARRY,usualAmmo,get G(){return G}}})()`,
);
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
// everything there is, wherever it is: nothing may be made or lost by handling it
const all = (G, b) => {
  const n = {},
    add = (o, f = 1) => {
      for (const k in o || {}) if (typeof o[k] === 'number' && o[k]) n[k] = (n[k] || 0) + o[k] * f;
    },
    c = G.camp,
    ammo = p => {
      const per = L.WEAPONS[p.weapon].per;
      if (per) n[p.weapon === 'bow' ? 'arrows' : 'ammo'] = (n[p.weapon === 'bow' ? 'arrows' : 'ammo'] || 0) + p.ammo / per;
    };
  add(c.gear);
  add({ food: c.food, batt: c.batt, meds: c.meds, ammo: c.ammo, decoy: c.decoys, rep: c.reps, ham: c.radios.ham, frs: c.radios.frs, scanner: +!!c.scanner });
  for (const t of G.teams) {
    add(t.bag);
    add(t.carry);
    if (t.radio) add({ [t.radio]: 1 });
    for (const p of t.people.map(L.P)) {
      if (p.weapon !== 'none') add({ [p.weapon]: 1 });
      ammo(p);
      if (p.second) {
        add({ [p.second.weapon]: 1 });
        ammo(p.second);
      }
      if (p.can) add({ [p.weapon === 'pistol' ? 'canp' : 'canr']: 1 });
      if (p.armor > 0) add({ [p.lv === 2 ? 'soft' : 'vest']: 1 });
      for (const s in p.worn) if (p.worn[s]) add({ [p.worn[s]]: 1 });
    }
  }
  if (b) add({ ...b.kit, lv: 0, left: 0 });
  return JSON.stringify(
    Object.entries(n)
      .filter(e => Math.abs(e[1]) > 1e-6)
      .map(([k, v]) => [k, +v.toFixed(4)])
      .sort(),
  );
};
const inside = s => s.things.every(q => s.grids.some(g => g.at === q.at && q.x >= 0 && q.y >= 0 && q.x + q.w <= g.w && q.y + q.h <= g.h)),
  apart = s =>
    s.things.every((a, i) => s.things.every((b, j) => j <= i || a.at !== b.at || a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y)),
  sound = s => inside(s) && apart(s);
const start = seed => {
  const G = L.newGame(seed);
  Object.assign(G.camp.gear, {
    nade: 3,
    smoke: 2,
    trip: 2,
    hatchet: 1,
    helmet: 2,
    ghillie: 1,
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
    shotgun: 1,
    dutybelt: 1,
    nvg: 1,
  });
  G.camp.reps = G.camp.decoys = 1;
  Object.assign(G.camp, { food: 40, batt: 12, meds: 8, ammo: 60 });
  return G;
};
{
  const G = start(3),
    s = L.kitState('brad');
  check(
    'at camp there is everything to draw',
    s.home && s.known && s.grids.length >= 2 && s.slots.length === 10 && s.stores.pack.length > 6 && s.stores.wear.length > 6,
  );
  check('and it is plain data', JSON.stringify(JSON.parse(JSON.stringify(s))) === JSON.stringify(s));
  const words = JSON.stringify(s);
  check('everything has a name', !/undefined|NaN/.test(words) && [...s.things, ...s.stores.pack, ...s.stores.wear].every(q => q.name));
  const was = all(G);
  let no = L.kitDo('brad', { do: 'take', k: 'nade' });
  let n = L.kitState('brad').things.find(q => q.k === 'nade');
  check('a grenade from the stores goes in the squares', !no && n && all(G) === was, no);
  const g = L.kitState('brad').grids.find(q => q.at === 'pack'),
    to = { at: 'pack', x: g.w - 1, y: g.h - 1, r: 0 };
  check('the corner of the pack is free for it', L.kitFits('brad', 'nade', to, n));
  no = L.kitDo('brad', { do: 'move', thing: n, to });
  n = L.kitState('brad').things.find(q => q.k === 'nade');
  check('and it goes where it was dragged', !no && n.at === 'pack' && n.x === to.x && n.y === to.y, no);
  check(
    'nothing goes outside the pack',
    !L.kitFits('brad', 'nade', { at: 'pack', x: g.w, y: 0 }) && !!L.kitDo('brad', { do: 'move', thing: n, to: { at: 'pack', x: g.w, y: 0 } }),
  );
  no = L.kitDo('brad', { do: 'back', thing: n });
  check('and back to the stores', !no && !L.kitState('brad').things.some(q => q.k === 'nade') && all(G) === was, no);
  no = L.kitDo('brad', { do: 'put', slot: 'head', k: 'helmet' });
  check('a helmet goes on', !no && L.P('brad').worn.head === 'helmet' && all(G) === was, no);
  L.kitDo('brad', { do: 'put', slot: 'second', k: 'pistol' });
  check('and a pistol beside the rifle', L.P('brad').second?.weapon === 'pistol' && all(G) === was);
  check(
    'what cannot go in a slot does not',
    !!L.kitDo('brad', { do: 'put', slot: 'head', k: 'ghillie' }) && !!L.kitDo('brad', { do: 'put', slot: 'gun', k: 'svd' }) && all(G) === was,
  );
  check('an order that is not there does nothing', !!L.kitDo('brad', { do: 'constructor' }) && !!L.kitDo('nobody', { do: 'take', k: 'food' }));
  const lb = L.kitState('brad').lb;
  for (let i = 0; i < 6; i++) L.kitDo('brad', { do: 'take', k: 'ammo' });
  check('more to carry weighs more', L.kitState('brad').lb > lb, `${lb}, then ${L.kitState('brad').lb}`);
  L.teamOf('BRAD').x += 3000;
  L.teamOf('BRAD').away = true;
  const far = L.kitState('brad');
  check(
    'far away on the map their pack is not known',
    !far.known && !far.things.length && !!far.say && !far.stores && !!L.kitDo('brad', { do: 'put', slot: 'head', k: '' }),
  );
}
{
  // anything the player might do, at random, by all of them
  let rnd = 7;
  const R = n => ((rnd = (rnd * 1103515245 + 12345) % 2147483648), Math.floor((rnd / 2147483648) * n)),
    pick = a => a[R(a.length)];
  let done = 0,
    tried = 0,
    wrong = '';
  for (let k = 0; k < 6 && !wrong; k++) {
    const G = start(50 + k);
    if (k % 2) L.group(['BRAD', 'DEREK', 'JAKE'].map(L.teamOf));
    const was = all(G);
    for (let i = 0; i < 500 && !wrong; i++) {
      const who = pick(G.people.filter(p => G.teams.some(t => t.people.includes(p.id)))).id,
        s = L.kitState(who),
        th = pick(s.things),
        g = pick(s.grids),
        to = { at: g.at, x: R(g.w), y: R(g.h), r: R(2) },
        sl = pick(s.slots),
        a = pick(
          [
            { do: 'take', k: pick(s.stores.pack).k },
            { do: 'take', k: pick(s.stores.pack).k, to },
            th && { do: 'move', thing: th, to },
            th && { do: 'turn', thing: th },
            th && { do: 'back', thing: th },
            { do: 'back', k: 'ammo' },
            th && { do: 'give', thing: th, whom: pick(s.people).id },
            sl.options.length && { do: 'put', slot: sl.slot, k: pick(sl.options).k },
            { do: 'can', on: !R(2) },
          ].filter(Boolean),
        ),
        may = a.do === 'move' && L.kitFits(who, th.k, to, th),
        no = L.kitDo(who, a);
      tried++;
      if (!no) done++;
      const now = L.kitState(who);
      if (a.do === 'move' && may !== !no) wrong = `says it ${may ? 'fits' : 'does not fit'}, but: "${no}" ${JSON.stringify(a)}`;
      else if (!sound(now)) wrong = 'things lie on each other after ' + JSON.stringify(a);
      else if (all(G) !== was) wrong = `made or lost something: ${JSON.stringify(a)}\n${was}\n${all(G)}`;
      else if (/undefined|NaN/.test(JSON.stringify(now))) wrong = 'a name is missing after ' + JSON.stringify(a);
    }
  }
  check('3,000 things done at random: all lies in its squares and nothing is made or lost', !wrong && done > 800, wrong || `${done} of ${tried} could be done`);
}
{
  // a body on foot
  const G = start(9),
    F = L.F,
    t = L.group(['BRAD', 'DEREK'].map(L.teamOf)) || L.teamOf('BRAD');
  for (const p of G.patrols) Object.assign(p, { x: 100, y: 100, path: [], mode: 'rest', until: 1e9 });
  const T = L.teamOf('BRAD');
  Object.assign(T, { x: 5000, y: 5000, away: true });
  L.fEnter(T);
  const m = L.lead(),
    b = {
      x: m.x + 3,
      y: m.y,
      h: 0,
      kind: 'soldier',
      w: 'ak',
      role: 'rifle',
      foe: true,
      kit: { lv: 4, left: 80, ak: 1, ammo: 2, food: 1, nade: 1, helmet: 1, ruck: 1 },
      look: 0,
      t0: 0,
    };
  F.bodies.push(b);
  L.bodyOpen(b);
  let s = L.kitState('brad');
  const was = all(G, b);
  check(
    'a body shows its bags, shut',
    s.foot && s.body && s.body.bags.length > 2 && s.body.bags.every(g => !g.open && !g.things.length),
    s.body.bags.map(g => g.name).join(', '),
  );
  check('nothing comes out of a shut one', !!L.kitDo('brad', { do: 'loot', k: 'nade', at: s.body.bags[1].at }));
  for (const g of s.body.bags) L.kitDo('brad', { do: 'open', at: g.at });
  s = L.kitState('brad');
  const things = s.body.bags.flatMap(g => g.things),
    nade = things.find(q => q.k === 'nade'),
    hat = things.find(q => q.k === 'helmet');
  check('open, they show what is in them', !!nade && !!hat, things.map(q => q.name).join(', '));
  let no = L.kitDo('brad', { do: 'loot', k: 'nade', at: nade.at });
  check('a grenade is taken', !no && L.kitState('brad').things.some(q => q.k === 'nade') && all(G, b) === was, no);
  no = L.kitDo('brad', { do: 'lootwear', k: 'helmet', at: hat.at, slot: 'head' });
  check('a helmet goes straight on', !no && L.P('brad').worn.head === 'helmet' && all(G, b) === was, no);
  no = L.kitDo('brad', { do: 'leave', thing: L.kitState('brad').things.find(q => q.k === 'nade') });
  check('and one of theirs can be laid down', !no && b.kit.nade === 1 && all(G, b) === was, no);
  L.kitDo('brad', { do: 'shut' });
  check('and then they are done with it', !L.kitState('brad').body && !!L.kitDo('brad', { do: 'loot', k: 'food', at: 'pockets' }));
}
console.log(bad ? `${bad} FAILED` : 'all ok');
process.exit(bad ? 1 : 0);
