// Runs firefights without a screen: who wins, what it costs, and that nothing breaks. node fight.test.js <fights each> [part of a name]
// The team fights by its orders alone, so a player who aims well does better than this.
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,step,group,teamOf,PLACE,F,TUNE,FIELD,fEnter,volley,fStep,fLeave,breakAway,oddsNow,oddsOf,foeStrength,loadOf,capOf,woodAt,ROADS,riverD,rolesOf,newKit,ROLES,TROOPS,GUNS,FOE_GUNS,WEAPONS,GEAR,G:()=>G,P,dist}})()`,
);
const runs = +process.argv[2] || 12,
  only = process.argv[3] || '',
  SIX = ['EMILY', 'BRAD', 'DEREK', 'AMANDA', 'JAKE', 'RACHEL'],
  cases = [
    { name: 'six stand and fight', who: SIX, rule: 'attack' },
    { name: 'six ambush', who: SIX, rule: 'ambush' },
    { name: 'six ambush, run at 4 s', who: SIX, rule: 'ambush', run: 4 },
    { name: 'six ambush UN troops', who: SIX, rule: 'ambush', army: 'un' },
    { name: 'six ambush a PKM', who: SIX, rule: 'ambush', special: 'gunner' },
    { name: 'six ambush an RPK', who: SIX, rule: 'ambush', special: 'rpk' },
    { name: 'six ambush an SVD', who: SIX, rule: 'ambush', special: 'marksman' },
    { name: 'six ambush police', who: SIX, rule: 'ambush', army: 'police' },
    { name: 'six ambush a DShK', who: SIX, rule: 'ambush', truck: true },
    { name: 'six ambush an M2', who: SIX, rule: 'ambush', truck: true, army: 'un' },
    { name: 'six stand to a DShK', who: SIX, rule: 'attack', truck: true },
    { name: 'six ambush, armed', who: SIX, rule: 'ambush', gear: true },
    { name: 'six stand, armed', who: SIX, rule: 'attack', gear: true },
    { name: 'six stealth at night', who: SIX, rule: 'stealth', h: 23 },
    { name: 'two stand and fight', who: ['EMILY', 'BRAD'], rule: 'attack' },
    { name: 'two ambush', who: ['EMILY', 'BRAD'], rule: 'ambush' },
    { name: 'two ambush, run at 3 s', who: ['EMILY', 'BRAD'], rule: 'ambush', run: 3 },
    { name: 'two ambush three', who: ['EMILY', 'BRAD'], rule: 'ambush', n: 3 },
    { name: 'Amanda alone', who: ['AMANDA'], rule: 'attack' },
    { name: 'six ambush post guards', who: SIX, rule: 'ambush', post: true },
  ];
// Who is in a patrol, and what they leave behind
{
  const G = L.newGame(5),
    bad = [],
    ok = (n, v) => v || bad.push(n),
    p = Object.assign(G.patrols[0], { n: 7, army: 'coalition', roles: null, special: 'gunner' });
  ok(
    'one radio operator, one leader, one medic',
    ['radio', 'leader', 'medic', 'gunner'].every(r => L.rolesOf(p).filter(q => q === r).length === 1),
  );
  p.roles = p.roles.filter(r => r !== 'leader');
  p.n = 6;
  ok('a dead leader stays dead', !L.rolesOf(p).includes('leader'));
  p.n = 7;
  ok('replacements bring what is missing', L.rolesOf(p).includes('leader'));
  for (const h of L.TROOPS.coalition.special) ok(h + ' leaves that gun', L.newKit(h, 'coalition', 100)[L.ROLES[h].gun] === 1);
  ok('UN carry the M4 and level III', (k => k.m4 === 1 && !k.ak && k.lv === 3)(L.newKit('rifle', 'un', 100)));
  ok('the radio comes off the radio operator only', L.newKit('radio', 'un', 100).rad && !L.newKit('medic', 'un', 100).rad);
  Object.assign(p, { n: 7, roles: null, special: null, truck: true });
  ok('a patrol with a truck has a heavy gunner', L.rolesOf(p).includes('heavy') && L.newKit('heavy', 'un', 100).m2);
  ok('UN machine gunner and marksman', L.newKit('gunner', 'un', 100).m249 && L.newKit('marksman', 'un', 100).m110);
  for (const k in L.FOE_GUNS) ok(k + ' can be looted and used', L.FOE_GUNS[k].tripod || (L.GUNS[k] && L.WEAPONS[k] && L.GEAR[k]));
  if (bad.length) throw new Error('troops: ' + bad.join('; '));
}
// Patrol: upright, at a walk quicker than a soldier's, with weapons quiet until a fight starts
{
  const G = L.newGame(5),
    t = L.teamOf('EMILY'),
    p = G.patrols[0],
    bad = [],
    q = L.ROADS.flat().find(o => L.woodAt(o.x, o.y) < 0.1 && L.woodAt(o.x + 60, o.y) < 0.1 && L.riverD(o.x, o.y) > 200);
  L.group([t, L.teamOf('BRAD')]);
  G.t = 14 * 60;
  for (const o of G.patrols) Object.assign(o, { x: 100, y: 100, path: [], mode: 'rest', until: 1e9, truck: false });
  Object.assign(t, { x: q.x, y: q.y });
  L.fEnter(t);
  L.F.rule = 'patrol';
  t.drive = { x: 1, y: 0, gait: 'careful' };
  let v = 0;
  for (let i = 0; i < 60; i++) {
    L.fStep(1 / 30);
    v = Math.max(v, L.F.men[0].v);
  }
  if (L.F.men.some(m => m.low)) bad.push('people on patrol crouch');
  if (v <= L.FIELD.walk) bad.push(`people walk no quicker than soldiers: ${v}`);
  t.drive.x = 0;
  Object.assign(p, { x: t.x + 60, y: t.y, n: 3 });
  const shots = () => L.F.men.some(m => m.shotT > 0);
  for (let i = 0; i < 300 && !L.F.hot(); i++) {
    L.fStep(1 / 30);
    if (shots() && !L.F.hot()) bad.push('people on patrol shoot first');
  }
  if (!L.F.hot()) bad.push('the soldiers never noticed them');
  for (let i = 0; i < 300 && !shots() && L.F.t; i++) L.fStep(1 / 30);
  if (!shots()) bad.push('people on patrol do not shoot back');
  L.fLeave();
  if (bad.length) throw new Error('patrol: ' + [...new Set(bad)].join('; '));
}
const out = {};
for (const c of cases.filter(c => (c.name + '@').includes(only))) {
  const s = { clean: 0, won: 0, gone: 0, quiet: 0, lost: 0, hurt: 0, kills: 0, help: 0, sec: 0, ms: 0, loot: 0, odds: {} };
  for (let k = 1; k <= runs; k++) {
    const G = L.newGame(k * 31);
    G.t = (c.h || 14) * 60;
    const ts = c.who.map(L.teamOf);
    if (ts.length > 1) L.group(ts);
    const t = ts[0],
      n = c.n || 6;
    if (c.gear) for (const i of t.people) Object.assign(L.P(i), { weapon: 'ak', ammo: 60, armor: 70 });
    let q;
    do {
      q = { x: 2500 + Math.random() * 3000, y: 1500 + Math.random() * 5000 };
    } while (L.woodAt(q.x, q.y) < 0.3 || L.woodAt(q.x, q.y) > 0.9);
    if (c.truck) {
      // beside a road, so that they have their truck
      const L_ = L.ROADS.flat().filter(o => L.riverD(o.x, o.y) > 200 && L.woodAt(o.x + 100, o.y) > 0.3),
        o = L_[Math.floor(Math.random() * L_.length)];
      q = { x: o.x - 150, y: o.y - 20 };
    }
    for (const p of G.patrols) Object.assign(p, { x: 100, y: 100, path: [], mode: 'rest', until: 1e9, truck: false });
    const p = G.patrols[0];
    if (c.post) {
      const lp = G.posts[0],
        a = Math.random() * 6.28;
      lp.guards = n;
      q = { x: lp.x + Math.sin(a) * 80, y: lp.y + Math.cos(a) * 80 };
    } else
      Object.assign(p, {
        x: q.x + 170,
        y: q.y + 20,
        n,
        mode: 'route',
        path: [{ x: q.x - 300, y: q.y }],
        army: c.army || 'coalition',
        roles: null,
        special: c.special,
      });
    t.x = q.x;
    t.y = q.y;
    L.fEnter(t);
    L.F.rule = c.rule;
    L.F.say = m => (s.help += /arrived|coming/.test(m));
    const t0 = Date.now();
    let i = 0,
      hot = 0,
      over = 0,
      odds;
    while (i < 9000 && over < 1000) {
      L.fStep(1 / 30);
      if (i % 3 === 0) L.step((1 / 10) * (L.F.hot() ? 0.05 : 0.2));
      i++;
      if (c.post && i === 60) L.volley(); // guards do not walk into an ambush, so someone has to open it
      if (!hot) odds = L.oddsNow() || odds;
      if (L.F.hot()) {
        hot++;
        if (c.run && !L.F.flee && hot > c.run * 30) L.breakAway();
      } else if (hot) {
        if (!over) L.F.strip = true;
        over++;
      }
      if (!G.teams.includes(t)) break;
    }
    s.ms += (Date.now() - t0) / i;
    s.sec += hot / 30;
    s.odds[odds] = (s.odds[odds] || 0) + 1;
    const P = c.who.map(i => L.P(i.toLowerCase())),
      kills = L.F.bodies.filter(b => b.foe).length,
      lost = P.filter(p => p.st !== 'ok').length;
    s.kills += kills;
    s.lost += lost;
    s.hurt += P.filter(p => p.wound && p.st === 'ok').length;
    if (!hot) s.quiet++;
    else if (!G.teams.includes(t)) s.gone++;
    else if (kills) {
      s.won++;
      if (!lost) s.clean++;
      s.loot += L.loadOf(t);
    }
    if (!lost && L.loadOf(t) > L.capOf(t)) throw new Error('carrying too much');
    L.fLeave();
    JSON.stringify(G);
  }
  const a = v => +(v / runs).toFixed(1),
    pc = v => Math.round((v / runs) * 100) + '%';
  out[c.name] = s;
  console.log(
    c.name.padEnd(25),
    `won ${pc(s.won)} with nobody lost ${pc(s.clean)} wiped out ${pc(s.gone)}`.padEnd(52),
    `lost ${a(s.lost)} wounded ${a(s.hurt)} kills ${a(s.kills)} loads ${a(s.loot)} help came ${pc(s.help)} seconds ${a(s.sec)} quiet ${s.quiet}`,
    JSON.stringify(s.odds),
    (s.ms / runs).toFixed(2) + ' ms/step',
  );
}
// What the design asks for. Checked only when every case ran often enough to mean something
if (!only && runs >= 40) {
  const w = (n, k = 'won') => out[n][k] / runs,
    want = [
      ['a stand-up fight favors the soldiers', w('six stand and fight', 'clean') < 0.5 && w('two stand and fight') < 0.2],
      ['a six-person ambush favors you', w('six ambush', 'clean') > 0.6],
      ['two people against six is a gamble, even from ambush', w('two ambush') < 0.65],
      ['two people can ambush three', w('two ambush three') > 0.6],
      ['shooting and running is safer than staying', out['two ambush, run at 3 s'].lost < out['two ambush'].lost],
      ['captured gear helps', w('six ambush, armed', 'clean') > w('six ambush', 'clean') - 0.05],
    ];
  for (const [n, ok] of want) console.log(ok ? 'ok  ' : 'FAIL', n);
  if (want.some(q => !q[1])) process.exit(1);
}
