// node raidfoot.test.js [raids]. A planned raid with you there on foot
const fs = require('fs'),
  read = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const L = require(__dirname + '/../../tests/load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});\n${read('raidplan.js')}\n${read('raidblock.js')}\n${read('blocks.js')}\n${read('remain.js')}\n${read('raidfoot.js')}\nreturn {newGame,step,F,FIELD,fEnter:t=>fEnter(t),fStep:d=>fStep(d),fLeave:()=>fLeave(),lead,teamOf,townOf,grpOf,members,grp,newGroup,ledBy,groupAtHome,planCall,planSet,planAgree,planWord,planShare,footWords,partPeople,P,dist,PLACE,PLAN,RFOOT,dbg:()=>G}})()`,
);
const { F, FIELD, PLACE } = L,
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
// up to the hour, with one of the six in place on foot
function there(seed, job = 'over') {
  const G = L.newGame(seed),
    t = L.teamOf('EMILY');
  for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
  for (const u of G.law) Object.assign(u, { mode: 'off', next: 1e9, x: -9000, y: -9000 });
  const groups = ['RICECREEK', 'HIGGINS'].map((id, i) => {
    const w = L.townOf(id);
    Object.assign(w, { ally: true, known: true, trust: 90, radio: true, pool: 9, seen: { t: G.t, trust: 90, pool: 9 } });
    t.bag.ham = 1;
    const g = L.grp(() => L.newGroup(w, { name: ['Ada Fox', 'Ben Holt'][i], trade: 'farmer', skill: 0.8, trait: 'steady' }, 5, t));
    g.told = G.t;
    g.bond = { trust: 95, team: 90 };
    for (const p of L.members(g)) Object.assign(p, { weapon: 'rifle', ammo: 40 });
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
  const pl = G.plan;
  L.planSet({ do: 'add', who: 'EMILY', job });
  let ok = false;
  for (let i = 0; i < 4 && !ok; i++) ok = L.planAgree().ok;
  if (!ok || !run(G, 2000, () => pl.parts.every(a => a.st === 'place') || G.plan !== pl)) return null;
  return G.plan === pl && G.teams.includes(t) ? { G, t, pl, p, groups } : null;
}
if (require.main === module) {
  let s = null;
  for (let i = 1; !s && i < 20; i++) s = there(i);
  const { G, t, pl, p, groups } = s;
  L.fEnter(t);
  const at = { ...L.lead() },
    sec = (n, until = () => false) => {
      for (let i = 0; i < n * 30 && F.t && !until(); i++) {
        L.fStep(1 / 30);
        if (i % 30 === 0) L.step(1 / 60);
      }
      return until();
    };
  sec(2);
  check('the others are there, up to nine in all', F.men.length > 1 && F.men.length <= 9, F.men.length + ' on foot');
  check('but they are not of your group', t.people.length === 1 && groups.every(g => !L.ledBy(g)));
  const m0 = F.men.filter(m => m.lent).map(m => ({ x: m.x, y: m.y }));
  sec(10);
  check('they stay in their places, and nobody shoots', F.men.filter(m => m.lent).every((m, i) => L.dist(m, m0[i]) < 3) && !F.men.some(m => m.shotT > 0));
  check('you have not been moved', L.dist(at, L.lead()) < 0.01);
  check('the words are there to be given', L.footWords() && L.footWords().words.length === 2, JSON.stringify(L.footWords().line));
  const w = L.planWord('go');
  check('the word', w.ok && w.heard.length >= 2, w.why);
  sec(25);
  check(
    'they go in',
    pl.st === 'run' && F.men.some((m, i) => m.lent && L.dist(m, pl.target) < L.dist(m0[0], pl.target) - 20),
    pl.st + ' ' + F.men.map(m => Math.round(L.dist(m, pl.target))),
  );
  check('and you still stand where you stood', L.dist(at, L.lead() || at) < 0.01);
  sec(400, () => pl.ended || G.plan !== pl || pl.onward);
  check(
    'it comes to an end',
    !!pl.ended,
    `${pl.win ? 'won' : 'lost'}, ${pl.f.down} down, ${groups.reduce((n, g) => n + g.lost, 0)} of theirs lost, ${Math.round(F.s)} s`,
  );
  if (F.t) L.fLeave();
  check('nobody is left behind in your group', !F.men.length && t.people.every(i => L.P(i) && !L.P(i).group));
  JSON.parse(JSON.stringify(G));
  check(
    'and all meet afterwards',
    run(G, 900, () => pl.st === 'after' || !G.plan),
    pl.parts.map(a => a.st).join(),
  );
  // many of them, some left in the middle
  const C = { won: 0, lost: 0, left: 0, none: 0, theirs: 0, ours: 0, sec: 0 };
  for (let i = 1; i <= N; i++) {
    try {
      const q = there(100 + i, i % 2 ? 'over' : 'assault');
      if (!q) {
        C.none++;
        continue;
      }
      const { G, t, pl, groups } = q;
      L.fEnter(t);
      F.rule = 'attack';
      const off = i % 4 === 0 ? 20 + i : 1e9;
      L.fStep(1 / 30);
      L.planWord('go');
      for (let k = 0; k < 9000 && F.t && !pl.ended && F.s < off; k++) {
        L.fStep(1 / 30);
        if (k % 30 === 0) L.step(1 / 60);
        for (const p of t.people) if (L.P(p).group) throw Error('one of theirs is in your group');
      }
      C.sec += F.s;
      if (F.t) L.fLeave();
      if (!pl.ended) C.left++;
      if (!run(G, 1500, () => G.over || G.plan !== pl || pl.st === 'after')) throw Error('it does not end: ' + pl.st + ' ' + pl.parts.map(a => a.who + a.st));
      pl.win ? C.won++ : C.lost++;
      C.theirs += groups.reduce((n, g) => n + g.lost, 0);
      if (!L.P('emily') || L.P('emily').st !== 'ok') C.ours++;
      if (G.plan === pl && !G.over) L.planShare('even', null);
      if (!G.over && !run(G, 1500, () => groups.every(g => g.over || !g.task))) throw Error('a group is not home');
    } catch (e) {
      check('raid ' + i, false, e.stack.split('\n').slice(0, 4).join(' '));
    }
  }
  console.log(JSON.stringify(C));
  console.log(bad ? bad + ' failed' : 'all good');
  process.exit(bad ? 1 : 0);
}
