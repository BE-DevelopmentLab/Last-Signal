// node raidplan.test.js [the game repository]. Planned raids, from the call to the talk afterwards
const fs = require('fs'),
  repo = require('path').resolve((require.main === module && process.argv[2]) || __dirname + '/../..');
const names =
  'newGame,step,teamOf,townOf,grpOf,liveGroups,members,dist,P,grp,newGroup,makeOffer,groupsStep,isNight,PLACE,GROUPS,S,PLAN,PLAN_ASKS,bondOf,carsOf,planCall,planFill,planSet,planAsk,planAgree,planWord,planShare,planAnswer,planTimes,planLegs,planKeep,planKnown,planGuess,planTarget,planDrift,planOwn,carNo,lent,GROUP_DO,groupTake,groupOrder,planRatio,trucks:()=>newTruck,dbg:()=>G';
const L = require(repo + '/tests/load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});\n${fs.readFileSync(__dirname + '/raidplan.js', 'utf8')}\n${['raidblock', 'blocks', 'remain'].map(f => fs.readFileSync(`${__dirname}/${f}.js`, 'utf8')).join('\n')}\nreturn {${names}}})()`,
);
const { PLACE, PLAN } = L;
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
const said = (G, re) => G.log.some(l => re.test(l.text));
// A game with one or two groups and a listening post that was reported. trait, skill, trust: what the leaders are like
function game(seed, o = {}) {
  const G = L.newGame(seed);
  if (o.quiet !== false) for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
  for (const u of G.law) Object.assign(u, { mode: 'off', next: 1e9, x: -9000, y: -9000 });
  const t = L.teamOf('EMILY');
  const L_ = (o.towns || ['RICECREEK', 'HIGGINS']).map((id, i) => {
    const w = L.townOf(id);
    Object.assign(w, { ally: true, known: true, trust: 90, radio: true, pool: 9, seen: { t: G.t, trust: 90, pool: 9 } });
    t.bag.ham = 1;
    const c = { name: ['Ada Fox', 'Ben Holt'][i], trade: 'farmer', skill: o.skill ?? 0.8, trait: [].concat(o.trait || 'steady')[i] || 'steady' },
      g = L.grp(() => L.newGroup(w, c, o.n || 7, t));
    g.told = G.t;
    g.bond = { trust: o.trust ?? 80, team: o.team ?? 50 };
    for (const p of L.members(g)) Object.assign(p, { weapon: 'rifle', ammo: 30 });
    return g;
  });
  const p = G.posts[0];
  G.known.posts.push({ id: p.id, x: p.x, y: p.y, t: G.t });
  p.guards = o.guards ?? 6;
  if (o.report !== false)
    G.reports.push({
      id: 1,
      t: G.t,
      x: p.x,
      y: p.y,
      name: 'Listening post',
      rel: 'A',
      grade: 'A3',
      team: 'BRAD',
      text: `Listening post. About ${p.guards} guards.`,
    });
  G.t = Math.floor(G.t / 1440) * 1440 + 540;
  return { G, t, p, groups: L_ };
}
const meeting = (seed, o) => {
  const s = game(seed, o),
    r = L.planCall(
      s.p,
      s.groups.map(g => g.id),
      { host: 'EMILY', at: PLACE.STORE },
    );
  s.r = r;
  s.met = run(s.G, 900, () => s.G.plan && s.G.plan.st === 'meeting');
  return s;
};
module.exports = { L, game, meeting, run, said };
if (require.main === module) {
  {
    const s = game(3);
    check('nobody is called to a raid on a place we know nothing of', !L.planCall(PLACE.FARM, [s.groups[0].id], { host: 'EMILY' }).ok);
    check('nor to our own camp', /home/.test(L.planCall(s.p, [s.groups[0].id], { host: 'EMILY', at: s.G.camp }).why));
    check('nor with none of the six there', !L.planCall(s.p, [s.groups[0].id], {}).ok);
  }
  const s = meeting(4),
    { G } = s;
  check(
    'leaders come when they are called',
    s.r.ok && s.met,
    s.r.why ||
      G.log
        .slice(-2)
        .map(l => l.text)
        .join(' / '),
  );
  const pl = G.plan;
  check('both are at the table', pl.here.length === 2);
  check(
    'a first plan is on the table: a job, a place and a rally point for each',
    pl.parts.length === 2 && pl.parts.every(a => a.pos && a.rally) && pl.parts[0].job === 'assault',
  );
  check('at an hour that everyone can make', pl.parts.every(a => !L.planTimes(a).late) && L.isNight(pl.at), JSON.stringify(L.planTimes(pl.parts[0])));
  check('three code words, all different', new Set(Object.values(pl.words)).size === 3, Object.values(pl.words).join(' '));
  check('the count from the report is on the map', L.planGuess(pl.target) === 6 && L.planKnown(pl.target).length === 2);
  const w0 = L.planTimes(pl.parts[0]).home;
  L.planSet({ do: 'part', id: pl.parts[0].id, by: 'car' });
  check('seven do not fit in a car', pl.parts[0].by === 'foot');
  L.planSet({ do: 'add', who: pl.parts[0].who, job: 'over' });
  check('a group can be split between jobs', pl.parts.length === 3 && pl.parts[2].people.length === 3 && pl.parts[2].job === 'over');
  check(
    'a car for a small part, and it leaves later',
    !L.planSet({ do: 'part', id: pl.parts[0].id, by: 'car' }) && L.planTimes(pl.parts[0]).home > w0,
    `${Math.round(w0)} then ${Math.round(L.planTimes(pl.parts[0]).home)}`,
  );
  L.planSet({ do: 'part', id: pl.parts[0].id, by: 'foot' });
  L.planSet({ do: 'part', id: pl.parts[1].id, job: 'flank' });
  L.planSet({ do: 'part', id: pl.parts[0].id, fire: true });
  L.planSet({ do: 'part', id: pl.parts[1].id, fire: true });
  L.planSet({ do: 'part', id: pl.parts[1].id, if: 'trucks', then: 'back' });
  let a = L.planAsk();
  check(
    'each leader has something to say',
    Object.keys(a).length === 2,
    Object.values(a)
      .map(q => q.v + ': ' + q.text)
      .join(' / '),
  );
  check('asked again about the same plan, they say the same', JSON.stringify(L.planAsk()) === JSON.stringify(a));
  const day_ = pl.at;
  L.planSet({ do: 'at', v: Math.floor(pl.at / 1440) * 1440 + 1440 + 720 });
  a = L.planAsk();
  L.planSet({ do: 'at', v: day_ });
  const r = L.planAgree();
  check('they shake hands on it', r.ok && pl.st === 'set', r.why);
  check('the game can be saved with it', !!JSON.parse(JSON.stringify(G)).plan.parts.length);
  check('a group with a part in it is not sent elsewhere', !L.groupOrder(s.groups[0], 'watch', PLACE.STORE).ok);
  check(
    'they set out and get into place before the hour',
    run(G, pl.at - G.t + 5, () => pl.parts.every(q => q.st === 'place')),
    pl.parts.map(q => q.st).join(),
  );
  run(G, Math.max(0, pl.at - G.t));
  check(
    'they wait for the word',
    pl.parts.every(q => q.st === 'place'),
    pl.parts.map(q => q.st).join(),
  );
  check('too far for the radio at camp, nobody hears us', !L.planWord('go').ok);
  run(G, 90, () => pl.ended);
  check('and the raid comes to an end', !!pl.ended, `${pl.win ? 'won' : 'lost'}, ${pl.f.down} down in ${pl.f.round} rounds`);
  check(
    'everyone comes to the rally point',
    run(G, 500, () => pl.st === 'after'),
    pl.parts.map(q => q.st).join(),
  );
  check('and has something to tell', pl.tale.length >= 1, pl.tale.map(q => q.name + ': ' + q.text).join(' / '));
  const b = L.bondOf(s.groups[0]).trust;
  L.planShare('them', null);
  check('giving them what was taken, or nothing to give, ends it', G.plan === null && L.bondOf(s.groups[0]).trust >= b);
  check(
    'they go home',
    run(G, 900, () => s.groups.every(g => !g.task || g.over)),
    s.groups.map(g => g.task && g.task.kind).join(),
  );
  {
    const s = meeting(5, { trust: 5, team: 0 });
    const a = L.planAsk();
    check(
      'strangers say no, or want something changed',
      Object.values(a).some(q => q.v !== 'yes'),
      Object.values(a)
        .map(q => q.text)
        .join(' / '),
    );
    check('and there is no raid without them', !L.planAgree().ok);
  }
  {
    // the same with one of the six there, who carries the word
    const s = meeting(4);
    L.planSet({ do: 'add', who: 'EMILY', job: 'over' });
    L.planSet({ do: 'part', id: s.G.plan.parts[0].id, fire: true });
    const r = L.planAgree(),
      pl = s.G.plan;
    run(s.G, pl.at - s.G.t + 15);
    check('with one of the six there, they say when they are ready', r.ok && said(s.G, /ready\./), r.why || pl.parts.map(a => a.st).join());
    check(
      'and wait for the word',
      pl.parts.every(a => a.st === 'place'),
      pl.parts.map(a => a.st).join(),
    );
    const w = L.planWord('go');
    check('the word goes out, and all hear it', w.ok && w.heard.length === 3, w.why || s.G.log.slice(-1)[0].text);
    run(s.G, 90, () => pl.ended);
    check(
      'then it begins',
      !!pl.ended && pl.f.lines.length >= 0,
      pl.f && `${pl.win ? 'won' : 'lost'}, ${pl.f.down} down in ${pl.f.round} rounds: ${pl.f.lines.map(l => l.text).join(' ')}`,
    );
    run(s.G, 500, () => pl.st === 'after');
    check('and all meet afterwards', pl.st === 'after', pl.parts.map(a => a.st).join() + ' ' + (pl.tale || []).map(q => q.name + ': ' + q.text).join(' / '));
  }
  {
    // off: they come home without a shot
    const s = meeting(6);
    L.planSet({ do: 'add', who: 'EMILY', job: 'over' });
    L.planSet({ do: 'part', id: s.G.plan.parts[0].id, fire: true });
    const r = L.planAgree();
    if (r.ok) run(s.G, s.G.plan.at - s.G.t);
    L.planWord('off');
    check('called off, everyone goes home and nobody is hurt', r.ok && run(s.G, 900, () => !s.G.plan) && s.p.guards === 6, r.why || s.G.log.slice(-1)[0].text);
  }
  {
    const s = game(7);
    const g = s.groups[0],
      n = L.carsOf(g.town);
    check('a town has one or two cars', n === 1 || n === 2);
    let got = 0;
    for (let i = 0; i < 200; i++) {
      s.G.cars[g.town] = 0;
      L.grp(() => {
        g.work = 1e6;
        L.GROUP_DO.findcar(g, {});
      });
      got += s.G.cars[g.town];
    }
    check('looking for a car works sometimes', got > 100 && got < 190, got + ' of 200');
  }
  {
    const s = game(8);
    Object.assign(s.G, { plan: null });
    s.G.t = 9 * 60 + 1440 * 3;
    for (const g of s.groups) g.watched[s.p.id] = s.G.t;
    let n = 0;
    for (let i = 0; i < 40 && !s.G.plan; i++) {
      s.G.planAsked = 0;
      L.grp(() => L.planOwn());
      n++;
    }
    const pl = s.G.plan;
    check('a leader calls a meeting', !!pl && pl.st === 'offer', pl && s.G.log.slice(-1)[0].text);
    const r = L.planAnswer(true, 'EMILY');
    check(
      'and we go to it',
      r.ok && run(s.G, 900, () => pl.st === 'meeting') && pl.parts.some(a => a.who === 'EMILY' && a.job === pl.wants),
      r.why || pl.parts.map(a => a.who + ' ' + a.job).join(),
    );
    L.planSet({ do: 'part', id: pl.parts[0].id, fire: true });
    const q = L.planAgree();
    if (q.ok) {
      run(s.G, pl.at - s.G.t);
      check(
        'one of the six goes to their place with the others',
        pl.parts.every(a => ['place'].includes(a.st)),
        pl.parts.map(a => a.who + ' ' + a.st).join(),
      );
    } else check('agreed', false, q.why);
  }
  {
    // without a plan the groups go exactly as before
    const s = game(9);
    run(s.G, 1500);
    check('a day without a plan', !s.G.plan || s.G.plan.st === 'offer');
  }
  console.log(bad ? bad + ' failed' : 'all good');
  process.exit(bad ? 1 : 0);
}
