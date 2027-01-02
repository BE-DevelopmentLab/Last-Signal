// node fate.test.js [the game repository] [folder for what the page shows]: the group in the hills, lost leaders, captured groups, and their page
const fs = require('fs'),
  repo = require('path').resolve(process.argv[2] || __dirname + '/../..'),
  out = process.argv[3],
  read = f => fs.readFileSync(__dirname + '/' + f, 'utf8'),
  L = require(repo + '/tests/load.js')(
    ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
    `(()=>{S.solve=(m,c,cb)=>cb({text:m});\n${['raidplan', 'raidblock', 'blocks', 'remain', 'planhud', 'ridge', 'fate', 'visit', 'grouphud'].map(f => read(f + '.js')).join('\n')}
return {newGame,step,fitGame,order,P,PLACE,GROUPS,RIDGE,FATE,hour,day,dist,hAt,woodAt,roadD,riverD,leads,first,ledBy,members,liveGroups,grp,grpOf,newGroup,teamOf,townOf,ridgeMeet,ridgeSign,ridgeLook,ridgeGroup,ridgeFriend,ridgeSeek,ridgeJoin,ridgeGift,ridgeOdds,ridgeHope,raiseBar,groupOrder,groupGiven,groupsTick,groupOver,loseMember,groupSeen,fateOdds,fateOf,endGroup,drop,nameSecond,hailAsk,hailAnswer,groupTest,groupDoubt,callsOf,hailOf,turnGroup,turnedStep,groupHeard,groupSeenBy,planCall,bondOf,GH,groupOpen,groupHud,groupMouse,groupKey,groupIsOpen,groupCallsYou,newKey,isNight,bondUp,dbg:()=>G}})()`,
  ),
  { PLACE, RIDGE, FATE } = L;
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const keep = G => Object.assign(G.camp, { food: 60, batt: 20 }),
  run = (G, min, until = () => false) => {
    for (let i = 0; i < min / 5 && !G.over; i++) {
      keep(G);
      for (let j = 0; j < 5; j++) L.step(1);
      if (until()) return true;
    }
    return false;
  },
  quiet = G => {
    for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
    for (const u of G.law) Object.assign(u, { mode: 'off', next: 1e9, x: -9000, y: -9000 });
  },
  said = (G, re) => G.log.some(l => re.test(l.text)),
  put = (t, p) => Object.assign(t, { x: p.x, y: p.y, away: true, tasks: [], path: [], policy: 'report' }),
  start = seed => {
    const G = L.newGame(seed);
    quiet(G);
    keep(G);
    L.step(1);
    for (const t of G.teams) if (t.people.includes('rachel')) G.camp.operator = 'rachel';
    return G;
  },
  // a group raised by Emily, known to camp
  raised = (G, n = 7, town = 'RICECREEK') => {
    Object.assign(L.townOf(town), { ally: true, known: true, trust: 90, radio: true, pool: 12 });
    const t = L.teamOf('EMILY'),
      g = L.grp(() => L.newGroup(L.townOf(town), { name: 'Ada Pike', trade: 'hunter', skill: 0.7, trait: 'steady' }, n, t));
    Object.assign(g, { radio: 'ham', told: G.t, hi: null, key: G.key, sched: [...G.sched] });
    g.rep.key = G.key;
    return g;
  },
  // Emily leads them, and is lost
  lose = (G, g, o = {}) => {
    const t = L.teamOf('EMILY');
    put(t, PLACE[g.town]);
    Object.assign(g, { led: 'emily', had: 'ham', radio: null, task: null, path: [] });
    g.rep.led = 'emily';
    t.people.push(...g.people);
    if (o.second) L.nameSecond(g.id, g.people[1]) && (g.second = g.people[1]);
    g.bond = { trust: o.trust ?? 60, team: 20 };
    for (let i = 0; i < (o.dead || 0); i++) {
      const p = L.P(g.people[g.people.length - 1]);
      t.people = t.people.filter(q => q !== p.id);
      L.loseMember(g, p, 'gone');
    }
    L.drop(t, L.P('emily'), o.taken ? 'captured' : 'gone');
    L.endGroup(t);
  };
console.log(Object.keys(L.dbg() || {}).length ? '' : '-- the hills');
{
  const G = start(21),
    at = RIDGE.at,
    d = L.dist(at, G.camp);
  check(
    'their hideout lies in the woods across the valley from the cabin',
    L.woodAt(at.x, at.y) > 0.5 && d > 1000 && d < 2500 && at.y > G.camp.y,
    `${Math.round(d)} m, ${Math.round(L.hAt(at.x, at.y))} m high, road ${Math.round(L.roadD(at.x, at.y))} m, water ${Math.round(L.riverD(at.x, at.y))} m`,
  );
  check('it is on no list of places', !Object.values(PLACE).some(p => p.id === 'RIDGE') && !!PLACE.RIDGE);
  check('nobody knows of them at first', !L.ridgeGroup() && !G.known.ridge && !L.groupCallsYou());
  const days = [];
  for (let s = 0; s < 12; s++) {
    const H = start(100 + s);
    run(H, 1440 * 8, () => H.known.ridge);
    days.push(H.known.ridge ? H.t / 1440 : 9);
  }
  check('without looking for them, a sign of them comes within days', days.filter(v => v < 6).length >= 8, days.map(v => v.toFixed(1)).join(' '));
}
{
  let found = 0,
    hours = [];
  for (let s = 0; s < 16; s++) {
    const G = start(40 + s),
      t = L.teamOf('DEREK') || G.teams[0];
    L.ridgeSign('smoke', 'smoke');
    L.ridgeSign('voice', 'voice');
    const K = G.known.ridge;
    if (!s) check('they are within the circle you know', L.dist(K, G.hills) < K.r, `${Math.round(K.r)} m`);
    const r = L.ridgeSeek(t),
      t0 = G.t;
    if (!r.ok) check('someone can be sent', false, r.why);
    if (run(G, 1000, () => L.ridgeGroup())) (found++, hours.push((G.t - t0) / 60));
  }
  check(
    'whoever looks for them mostly finds them',
    found > 7,
    `${found} of 16, in ${Math.round((hours.reduce((a, b) => a + b, 0) / hours.length) * 10) / 10} hours`,
  );
}
const met = seed => {
  const G = start(seed),
    t = L.teamOf('EMILY');
  put(t, G.hills);
  t.radio = 'ham';
  L.step(5);
  const g = L.ridgeGroup();
  if (g) Object.assign(g, { key: G.key, sched: [...G.sched], told: g.told || G.t });
  return { G, t, g };
};
{
  const { G, t, g } = met(22);
  check('coming close to them is enough', !!g && said(G, /close enough/), g && `${g.people.length} people, ${g.trait}`);
  check('never more than eight', g.people.length >= 6 && g.people.length <= 8);
  check('they are not one of the groups you raise', !/many as we can/.test(L.raiseBar({ ...L.townOf('RICECREEK'), ally: true, trust: 90, pool: 9 }) || ''));
  check('nobody takes command of them', (L.order(t, { kind: 'glead', to: g.id, x: g.x, y: g.y, how: 'hidden' }), run(G, 30), !L.ledBy(g)));
  check('the game can be saved with them', JSON.parse(JSON.stringify(G)).groups[0].ridge);
  // joining
  const other = G.teams.find(q => q !== t && q.people.length === 1 && q.people[0] !== G.camp.operator),
    both = { ...t, people: ['emily', 'derek'] };
  check('two of the six are too many for them', !L.ridgeJoin(both).ok);
  L.ridgeOdds(g, 'raid');
  const before = L.ridgeOdds(g, 'raid');
  put(other, { x: g.x + 60, y: g.y });
  other.tasks = [{ kind: 'hjoin', to: g.id, x: g.x, y: g.y, how: 'hidden' }];
  run(G, 60, () => L.ridgeFriend(g));
  check('one of the six goes to live with them', L.ridgeFriend(g) === other, other.id);
  check('they say yes more often then', L.ridgeOdds(g, 'raid') > before + 0.15, `${before.toFixed(2)} and ${L.ridgeOdds(g, 'raid').toFixed(2)}`);
  L.groupGiven(g, { kind: 'home' });
  Object.assign(g, { task: { kind: 'watch', x: g.x + 700, y: g.y + 300, t: G.t, asked: true }, there: false, path: [], work: 0 });
  run(G, 120);
  check('where they go, that one goes', L.dist(other, g) < 5, Math.round(L.dist(g, PLACE.RIDGE)) + ' m from home');
  run(G, 1440);
  check('and that one does not go hungry', !(L.P(other.people[0]).hunger > 0));
  check(
    'an order brings that one home',
    (L.order(other, { kind: 'return' }, { byRunner: true }), run(G, 300, () => L.dist(other, G.camp) < 90) && !L.ridgeFriend(g)),
  );
}
{
  // asked, not ordered
  let yes = 0,
    warm = 0;
  for (let s = 0; s < 60; s++) {
    const { G, g } = met(300 + s);
    for (const trust of [20, 90]) {
      g.bond.trust = trust;
      g.asks = [];
      g.task = null;
      L.groupGiven(g, { kind: 'raid', x: g.x + 900, y: g.y });
      if (g.task && g.task.kind === 'raid') trust === 20 ? yes++ : warm++;
    }
    if (!s) {
      g.obs = [];
      L.groupGiven(g, { kind: 'sop', sop: { fight: 'always' } });
      check('how they fight is their own business', g.sop.fight === 'odds' && g.obs.some(e => /own business/.test(e.text)));
      const r = L.groupOrder(g, 'watch', { x: 3000, y: 6000 });
      check('they can be asked over the radio, and answer', r.ok, JSON.stringify(r));
    }
  }
  check('strangers mostly say no to a raid, friends mostly yes', yes < 24 && warm > 30, `${yes} and ${warm} of 60`);
}
{
  const { G, t, g } = met(23),
    was = g.bond.trust;
  t.carry.food = 5;
  put(t, g);
  t.tasks = [{ kind: 'hgift', to: g.id, x: g.x, y: g.y, how: 'hidden' }];
  run(G, 60, () => !t.carry.food);
  check('food makes friends', g.bond.trust > was && !t.carry.food, `${was} and ${g.bond.trust}`);
  for (const i of g.people.slice()) L.loseMember(g, L.P(i), 'gone');
  L.step(5);
  check('they can be lost for good, and nothing breaks', !!g.over && !G.towns.some(o => o.id === 'RIDGE'));
  run(G, 1440);
}
// ---- the one who led them is lost
{
  const many = (o, n = 120) => {
    const c = { on: 0, silent: 0, off: 0 };
    for (let s = 0; s < n; s++) {
      const G = start(500 + s),
        g = raised(G);
      lose(G, g, o);
      c[g.silent ? 'silent' : g.over ? 'off' : 'on']++;
    }
    return c;
  };
  const a = many({ second: true, trust: 75 }),
    b = many({ trust: 15 }),
    c = many({ trust: 70, dead: 3 });
  check('with a second in command and trust they carry on', a.on > 80, JSON.stringify(a));
  check('with little trust they break up', b.off > 65 && !b.on, JSON.stringify(b));
  check('hit hard but loyal, they often go silent', c.silent > 50, JSON.stringify(c));
}
{
  let came = 0,
    off = 0;
  for (let s = 0; s < 40 && off < 12; s++) {
    const G = start(700 + s),
      g = raised(G);
    lose(G, g, { trust: 10 });
    if (!g.over) continue;
    off++;
    if (!(G.comers || []).length) continue;
    run(G, 3 * 1440, () => !G.comers.length);
    if (said(G, /came walking up/)) came++;
  }
  check('of a group that breaks up, some come to camp', came > 3, `${came} of ${off}`);
}
const voice = (real, from = 900) => {
  for (let s = from; s < from + 200; s++) {
    const G = start(s),
      g = raised(G);
    lose(G, g, { trust: 70, dead: 3 });
    if (!g.silent) continue;
    g.silent.real = real;
    if (run(G, 9 * 1440, () => G.hail)) return { G, g };
  }
  return {};
};
{
  const { G, g } = voice(true);
  check('days later a voice calls on the old code', !!G && said(G, /A voice on/), G && G.log.filter(l => /A voice/.test(l.text)).pop().text);
  check('the map has word of it', /voice/.test(L.groupCallsYou()));
  check('a question can be asked, and only two', L.hailAsk('hi').ok && L.hailAsk('listen').ok && !L.hailAsk('name').ok, G.hail.said.join(' | '));
  check(
    'they can be taken back',
    L.hailAnswer('code').ok && !g.silent && !G.hail && (run(G, 600), !g.over && g.rep.note !== undefined && g.key === G.key),
    g.rep.note,
  );
}
{
  const { G, g } = voice(true, 1200);
  check('or met first', L.hailAnswer('meet').ok && g.task.kind === 'await');
  const t = L.teamOf('DEREK') || G.teams.find(q => L.leads(q).length && q.people[0] !== G.camp.operator);
  run(G, 400, () => g.there);
  put(t, g);
  run(G, 15);
  check('whoever goes there finds them', !g.silent && !g.over, JSON.stringify(g.task && g.task.kind));
}
{
  const { G, g } = voice(false, 1500);
  check('it may be soldiers, and camp is not told', !!G.hail && !!g.over && !g.rep.over);
  L.hailAnswer('code');
  check('with the code they answer in its name', !!g.turned && g.turned.key === G.key);
  run(G, 2 * 1440);
  check(
    'camp goes on hearing them',
    L.callsOf(g.id).length > 3 && !g.rep.over,
    L.callsOf(g.id)
      .map(c => c.hi)
      .join(', ') +
      ' / ' +
      L.hailOf(g),
  );
}
{
  // how good the tests are
  const c = { hi: [0, 0], name: [0, 0], listen: [0, 0] };
  for (let s = 0; s < 50; s++) {
    const G = start(2000 + s),
      g = raised(G),
      bad_ = s % 2;
    if (bad_) {
      for (const i of g.people.slice()) L.P(i).st = 'taken';
      g.people = [];
      g.over = { t: G.t, why: 'nobody was left' };
      L.grp(() => L.turnGroup(g, g.key, g.sched));
    }
    for (const k of Object.keys(c)) {
      g.testT = -1e9;
      const r = L.groupTest(g.id, k);
      if (!r.ok) check('a group can be tested', false, r.why);
      const odd =
        k === 'hi'
          ? !/was agreed/.test(r.text) || /not what/.test(r.text)
          : k === 'name'
            ? !/had it right/.test(r.text)
            : (m => m && m[1] !== m[2])(/to the (\w+) of us.*from the (\w+)/.exec(r.text));
      if (odd) c[k][bad_]++;
    }
  }
  check(
    'a test points at soldiers far more often than at friends',
    Object.values(c).every(([a, b]) => b > a + 7),
    JSON.stringify(c) + ' odd of 25 and 25',
  );
}
{
  let n = 0;
  for (let s = 0; s < 60; s++) {
    const H = start(3000 + s),
      q = raised(H);
    for (const i of q.people.slice()) L.grp(() => L.loseMember(q, L.P(i), 'taken'));
    L.step(1);
    if (q.turned) n++;
  }
  check('a group that is captured often goes on answering', n > 25 && n < 52, `${n} of 60`);
  const G = start(61),
    g = raised(G);
  for (const i of g.people.slice()) L.P(i).st = 'taken';
  g.people = [];
  g.over = { t: G.t, why: 'nobody was left' };
  L.grp(() => L.turnGroup(g, g.key, g.sched));
  const p = G.patrols[0];
  Object.assign(p, { out: 0, x: 6000, y: 4000, mode: 'route', order: null });
  const r = L.groupOrder(g, 'watch', { x: 4000, y: 5000 });
  check('an order to them looks like any other', r.ok && r.by === 'radio' && /Watching/.test(g.rep.note), g.rep.note);
  check(
    'and brings soldiers to that place',
    G.patrols.some(q => q.order && Math.hypot(q.order.x - 4000, q.order.y - 5000) < 400),
  );
  run(G, 600);
  check('the report says what you hoped for', said(G, /The way is open/));
  const t = L.teamOf('EMILY');
  quiet(G);
  put(t, PLACE.RICECREEK);
  Object.assign(t, { radio: 'ham', charge: 100 });
  t.station = 'RICECREEK';
  run(G, 1000, () => said(G, /there is nobody/));
  check('someone who goes and looks sees that nobody is there', said(G, /there is nobody/));
  check('no longer trusting them ends it', L.groupDoubt(g.id).ok && !!g.rep.over && /was a soldier/.test(G.truth.pop().text));
  const calls = L.callsOf(g.id).length;
  run(G, 1440);
  check('and they are heard no more', L.callsOf(g.id).length === calls);
}
{
  const G = start(62),
    g = raised(G);
  for (const i of g.people.slice()) L.P(i).st = 'taken';
  g.people = [];
  g.over = { t: G.t, why: 'nobody was left' };
  L.grp(() => L.turnGroup(g, g.key, g.sched));
  L.newKey('New', 'keyword', 'QXJVKWPZRTMB');
  const n = L.callsOf(g.id).length;
  run(G, 1440);
  check('a new code shuts them out', L.callsOf(g.id).length === n && g.rep.missed > 0, `${g.rep.missed} calls missed`);
  const h = raised(G, 6, 'RICEBEND');
  run(G, 3000);
  check(
    'a real group calls with the agreed greeting',
    L.callsOf(h.id).length > 1,
    L.callsOf(h.id)
      .map(c => c.hi)
      .join(', ') +
      ' / ' +
      L.hailOf(h),
  );
  check('a real group that is cut off takes it badly', L.groupDoubt(h.id).ok && h.key === null && L.groupDoubt(h.id, false).ok && !h.rep.over);
}
// ---- the page
{
  const u = { W: 1920, H: 1080 },
    draw = () => L.groupHud(u.W, u.H),
    shot = name => out && fs.writeFileSync(`${out}/${name}.json`, JSON.stringify({ ...u, list: draw() })),
    click = f => {
      draw();
      const h = L.GH.hits.find(q => f(q.act));
      if (!h) return false;
      for (const w of ['move', 'down', 'up']) L.groupMouse(w, h.x + h.w / 2, h.y + h.h / 2);
      return true;
    },
    wrong = () => {
      const A = draw();
      for (const e of A) {
        if (e.some(v => v === undefined || v === null || Number.isNaN(v))) return JSON.stringify(e);
        if (e[0] === 't' && /undefined|NaN|null|\[object/.test(e[1])) return e[1];
      }
      const H_ = L.GH.hits.find(h => h.x + h.w > (u.W + 1920 * L.GH.u) / 2 - 50 * L.GH.u || h.y + h.h > (u.H + 1080 * L.GH.u) / 2 - 60 * L.GH.u);
      return H_ ? 'over the edge ' + JSON.stringify(H_) : '';
    };
  const { G } = voice(true, 1700);
  L.groupOpen();
  check('the page opens on the voice', L.GH.id === 'hail' && !wrong(), wrong());
  check('asking by mouse', click(a => a.hail === 'hi') && G.hail.asked.length === 1, L.GH.say);
  shot('voice');
  click(a => a.reply === 'code');
  check('and answering', !G.hail && !wrong(), L.GH.say);
  run(G, 1500);
  shot('group');
  check('a group with its calls', !wrong() && click(a => a.test === 'hi'), L.GH.say);
  for (const [W, H] of [
    [1280, 720],
    [2560, 1440],
    [1024, 768],
    [3440, 1440],
  ]) {
    Object.assign(u, { W, H });
    if (wrong()) check(`fits ${W} by ${H}`, false, wrong());
  }
  Object.assign(u, { W: 1920, H: 1080 });
  const { G: K, g, t } = met(77);
  raised(K);
  L.groupOpen(g.id);
  check('the group in the hills', !wrong() && click(a => a.join) && !!L.GH.say, wrong() || L.GH.say);
  shot('ridge');
  const Q = start(78);
  L.ridgeSign('smoke', 'x');
  L.groupOpen('hills');
  check('and looking for them', !wrong() && click(a => a.seek) && !L.GH.bad, L.GH.say);
  shot('hills');
  const V = start(79),
    v = raised(V);
  const e = L.teamOf('EMILY');
  Object.assign(v, { led: 'emily', had: 'ham' });
  v.rep.led = 'emily';
  e.people.push(...v.people);
  L.groupOpen(v.id);
  check('a second in command by mouse', !wrong() && click(a => a.second) && !!v.second, wrong() || L.GH.say);
  shot('second');
  check('Escape shuts it', L.groupKey('escape') && !L.groupIsOpen());
}
console.log(bad ? `${bad} failed` : 'all good');
process.exitCode = bad ? 1 : 0;
