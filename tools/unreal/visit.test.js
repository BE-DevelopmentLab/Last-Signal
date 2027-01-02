// node visit.test.js [the game repository] [folder for what the page shows]: groups that come to the cabin and ask for help
const fs = require('fs'),
  repo = require('path').resolve(process.argv[2] || __dirname + '/../..'),
  out = process.argv[3],
  read = f => fs.readFileSync(__dirname + '/' + f + '.js', 'utf8'),
  L = require(repo + '/tests/load.js')(
    ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
    `(()=>{S.solve=(m,c,cb)=>cb({text:m});\n${['raidplan', 'raidblock', 'blocks', 'remain', 'planhud', 'raidfoot', 'ridge', 'fate', 'visit', 'grouphud'].map(read).join('\n')}
return {newGame,step,order,P,PLACE,VISIT,F,leads,grp,grpOf,newGroup,teamOf,townOf,atCamp,hour,dist,visitHere,visitAnswer,visitWords,planOn,planAgree,planAsk,bondOf,GH,groupOpen,groupHud,groupMouse,groupCallsYou,campFolk,fEnter:t=>fEnter(t),fStep:d=>fStep(d),fLeave:()=>fLeave(),startTalk,talkChoices,talkSay,neighborsStep,lead}})()`,
  );
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const run = (G, min, until = () => false) => {
    for (let i = 0; i < min / 5 && !G.over; i++) {
      Object.assign(G.camp, { food: 60, batt: 20 });
      for (let j = 0; j < 5; j++) L.step(1);
      if (until()) return true;
    }
    return false;
  },
  said = (G, re) => G.log.some(l => re.test(l.text));
function start(seed, trust = 80, know = false) {
  const G = L.newGame(seed),
    o = L.townOf('RICECREEK'),
    t = L.teamOf('EMILY');
  for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
  for (const u of G.law) Object.assign(u, { mode: 'off', next: 1e9, x: -9000, y: -9000 });
  G.camp.operator = 'rachel';
  Object.assign(o, { ally: true, known: true, trust: 90, radio: true, pool: 12 });
  const g = L.grp(() => L.newGroup(o, { name: 'Ada Pike', trade: 'hunter', skill: 0.8, trait: 'steady' }, 6, t));
  Object.assign(g, { radio: 'ham', told: G.t, key: G.key, sched: [...G.sched], bond: { trust, team: 20 }, next: 1e9 });
  if (know) for (const p of [...G.posts, ...G.holds]) g.watched[p.id] = G.t;
  return { G, g };
}
const visited = (seed, know) => {
  for (let s = seed; s < seed + 30; s++) {
    const a = start(s, 80, know);
    if (run(a.G, 8 * 1440, () => L.visitHere())) return a;
  }
  return {};
};
{
  let came = 0,
    days = [];
  for (let s = 0; s < 12; s++) {
    const { G } = start(100 + s);
    if (run(G, 10 * 1440, () => L.visitHere())) (came++, days.push((G.t / 1440).toFixed(1)));
  }
  check('a group that trusts you comes to the cabin within days', came > 7, `${came} of 12: day ${days.join(' ')}`);
  let cold = 0;
  for (let s = 0; s < 6; s++) {
    const { G } = start(200 + s, 20);
    if (run(G, 6 * 1440, () => G.visit)) cold++;
  }
  check('one that hardly knows you does not', cold === 0);
}
{
  const { G, g } = visited(300),
    v = L.visitHere();
  check('they ask for a look at a place', v && v.kind === 'recon' && said(G, /edge of the yard/), v && L.visitWords(v));
  check('they come by day', L.hour() > 6 && L.hour() < 20, L.hour().toFixed(1));
  check('the map has word of it', /asks for help/.test(L.groupCallsYou()));
  check('the game can be saved meanwhile', !!JSON.parse(JSON.stringify(G)).visit);
  const t = L.teamOf('DEREK'),
    was = g.bond.trust;
  check('someone is sent', L.visitAnswer(true, t.id).ok && t.tasks[0].kind === 'observe' && !L.visitHere());
  t.radio = 'ham';
  run(G, 2 * 1440, () => !G.favors.length);
  check(
    'they hear what was seen, and trust you more',
    g.bond.trust > was + 5 && g.watched[v.id] > 0 && said(G, /knows now what we saw/),
    `${was} and ${g.bond.trust}`,
  );
}
{
  const { G, g } = visited(400),
    was = g.bond.trust;
  const t = L.teamOf('DEREK');
  L.visitAnswer(true, t.id);
  t.tasks = [];
  run(G, 4 * 1440, () => !G.favors.length);
  check('a promise that is not kept costs trust', g.bond.trust < was && said(G, /nobody went/), `${was} and ${g.bond.trust}`);
}
{
  const { G, g } = visited(500);
  run(G, 400, () => !L.visitHere());
  check('without an answer they go home', !G.visit && said(G, /could not wait/));
  const a = visited(520);
  check('they take a no', L.visitAnswer(false).ok && !a.G.visit);
}
{
  const { G, g } = visited(600, true),
    v = L.visitHere();
  check('or they ask for help with a raid', v.kind === 'raid', L.visitWords(v));
  L.groupOpen();
  const draw = () => L.groupHud(1920, 1080),
    A = draw();
  check('the page opens on them', L.GH.id === 'visit' && !A.some(e => /undefined|NaN|null|\[object/.test(String(e[1]))));
  out && fs.writeFileSync(out + '/visit.json', JSON.stringify({ W: 1920, H: 1080, list: A }));
  const h = L.GH.hits.find(q => q.act.visit === true);
  for (const w of ['move', 'down', 'up']) L.groupMouse(w, h.x + 5, h.y + 5);
  check('yes sits everyone down at once', G.plan && !L.GH.open && run(G, 30, () => G.plan.st === 'meeting'), G.plan && G.plan.st + ' ' + L.GH.say);
  check(
    'with a plan to start from, and both sides in it',
    G.plan.parts.length > 1 && G.plan.parts.some(a => a.who === g.id),
    G.plan.parts.map(a => a.job).join(', '),
  );
  check('afterwards nobody rallies at the cabin', L.dist(G.plan.after, G.camp) > 600);
  L.planAsk();
  const r = L.planAgree();
  check('the plan can be agreed on', r.ok || !!r.why, JSON.stringify(r));
  run(G, 30);
  check('then they are on their way', !r.ok || !G.visit);
}
{
  // on foot, in the yard
  const { G, g } = visited(700),
    v = L.visitHere(),
    t = L.teamOf('EMILY');
  L.fEnter(t);
  L.fStep(0.1);
  const S_ = L.campFolk(),
    m = S_.people.find(q => q.id === v.who[0]);
  check(
    'on foot the two of them stand in the yard',
    !!m && S_.people.filter(q => q.guest).length === 2 && L.dist(m, G.camp) < 60,
    m && Math.round(L.dist(m, G.camp)) + ' m from the door',
  );
  for (let i = 0; i < 60; i++) L.fStep(0.1);
  const at = L.campFolk().people.find(q => q.id === v.who[0]);
  check('and stay there', at === m && L.campFolk().people.filter(q => q.guest).length === 2);
  L.startTalk(m);
  check('their leader says what they want', /Will you look|together/.test(L.F.talk.text) && L.talkChoices().length === 3, L.F.talk.text);
  L.talkSay('yes');
  check('a yes is settled over the map', v.yes && /show me on the map/.test(L.F.talk.text));
  L.talkSay('no');
  check('a no sends them home', !G.visit && !L.campFolk().people.some(q => q.guest));
  check('nobody else has lost their place', L.campFolk().people.length > 0);
}
console.log(bad ? `${bad} failed` : 'all good');
process.exitCode = bad ? 1 : 0;
