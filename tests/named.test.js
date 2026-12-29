// The three known by name, what is heard about them, and side missions. No screen: node named.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});S.raidAsk=false;return {S,rollOn,newGame,step,group,teamOf,deliver,P,dist,order,fitGame,own,clue,believed,wrongFor,nextTopic,namedHeard,namedStep,jobsKnown,jobAt,jobOrders,offerJob,askNamed,vossEnds,unBlind,unitFor,roadSpot,townOf,trustUp,observe,enemyKey,gotKey,reveal,aidRefusal,orderText,evidence,tripOfRi,takePak,stealPlans,riGone,pakTalks,pakTip,namedPatrolLost,patrolLost,factWords,callName,jobOver,dispatch,GOAL_TASK,F,fEnter,fStep,fLeave,handsNear,killFoe,friskSoldier,papers,isNight,hour,day,NAMED,PLACE,SIGNS,TASK,use(g){G=g}}})()`,
);
const { NAMED, PLACE, dist } = L;
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const said = (G, re) => G.log.some(l => re.test(l.text));
// No patrols about, everybody fed, and a group of two (or more) that nobody chases
function game(seed, who = ['DEREK', 'BRAD']) {
  const G = L.newGame(seed);
  for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000, path: [] });
  if (who.length > 1) L.group(who.map(L.teamOf));
  const t = L.teamOf(who[0]);
  return { G, t, N: G.named };
}
const put = (t, p) => Object.assign(t, { x: p.x, y: p.y, away: true, path: [], grace: 1e9, tasks: [] });
function until(G, ok, days = 6) {
  const end = G.t + days * 1440;
  while (!ok() && G.t < end && !G.over) {
    Object.assign(G.camp, { food: 40, batt: 9 });
    for (const q of G.teams) q.carry.food = Math.max(q.carry.food, 4);
    L.step(0.5);
  }
  return ok();
}
const know = (G, id, topic, v = G.named[id][topic], src = 'seen') => L.namedHeard({ id, topic, v, src }, null, G.t);

{
  // who they are differs from game to game, and the rest of a game does not notice them
  const seen = new Set();
  for (let s = 1; s < 25; s++) {
    const { N } = game(s, ['DEREK']);
    seen.add([N.ri.trip, N.pak.patrol, N.pak.town, N.pak.stash, N.voss.deal].join());
    if (N.pak.stash === N.voss.deal) check('two hiding places in one house', false, s);
  }
  check('every game has other habits and places', seen.size > 20, seen.size);
  const { G, N } = game(3);
  const rs = G.rs;
  L.own(() => L.wrongFor('ri', 'trip'));
  check('chance of its own', G.rs === rs);
  for (const id of Object.keys(NAMED.people))
    for (const k of NAMED.people[id].topics) {
      const v = L.own(() => L.wrongFor(id, k));
      if (v === N[id][k] || /undefined/.test(L.factWords(k, v))) check('a wrong answer for ' + id + ' ' + k, false, v);
    }
  check('nothing is known at the start', !Object.keys(G.known.named).length && !L.jobsKnown().length);
}
{
  // hearing about someone
  const { G, t, N } = game(5);
  put(t, PLACE.FLAGPOND);
  const a = L.clue(t, 'town', 'people in Flag Pond', 'Someone', ['pak']);
  check('talk comes first, without a name', /rings/.test(a) && L.callName('pak', t) === NAMED.people.pak.title, a);
  check('and camp has not heard it', !G.known.named.pak);
  L.deliver(t);
  check('until it is reported', !!G.known.named.pak);
  L.clue(null, 'papers', 'their papers', 'Papers', ['pak']);
  const b = L.believed('pak', 'look');
  check('then what he looks like, from one source', b && !b.sure && b.src.length === 1);
  know(G, 'pak', 'stash', 'QUARRY' === N.pak.stash ? 'FARM' : 'QUARRY', 'people in Rice Bend');
  const wrong = L.believed('pak', 'stash').v;
  know(G, 'pak', 'stash', N.pak.stash, 'a');
  know(G, 'pak', 'stash', N.pak.stash, 'b');
  check(
    'two that agree beat one that does not',
    L.believed('pak', 'stash').v === N.pak.stash && L.believed('pak', 'stash').sure && L.believed('pak', 'stash').others[0] === wrong,
  );
  L.namedHeard({ id: 'pak', topic: 'stash', v: wrong, no: 1 }, null, G.t);
  check('what was looked at and found wrong is dropped', !L.believed('pak', 'stash').others.length);
  let right = 0;
  for (let i = 0; i < 400; i++) {
    const { G: g, N: n } = i % 40 ? { G, N } : { G, N };
    g.known.named = { ri: { ev: {}, no: {} } };
    L.clue(null, 'town', 'x' + i, 'x', ['ri']);
    const e = g.known.named.ri.ev.look[0];
    right += e.v === n.ri.look;
  }
  check('town talk is right about three times in four', right > 260 && right < 340, right + ' of 400');
}
{
  // the colonel keeps his hours, and can be seen
  const { G, t, N } = game(7),
    u = N.u.ri,
    q = L.tripOfRi(N.ri.trip);
  check('he sleeps at the truck stop', until(G, () => u.mode === 'in', 1) && dist(u, PLACE.TRUCKSTOP) < 60);
  check(
    'he is driven out',
    until(G, () => u.mode === 'stay', 5) && dist(u, PLACE[q.to]) < 80 && G.t % 1440 > q.h * 60 - 1,
    `${N.ri.trip} day ${L.day()} ${L.hour().toFixed(1)}`,
  );
  put(t, { x: u.x + 160, y: u.y });
  G.t += 10;
  N.lookT = 0;
  L.namedStep();
  const seen = L.believed('ri', 'trip', t);
  check('whoever is close sees him', !!seen && seen.sure, seen && seen.v);
  put(t, { x: 200, y: 200 });
  check(
    'and home again',
    until(G, () => u.mode === 'in', 1),
  );
}
{
  // his car
  let won = 0,
    lost = 0;
  for (let s = 1; s <= 24; s++) {
    const { G, t, N } = game(s, ['BRAD', 'DEREK', 'EMILY', 'JAKE']);
    know(G, 'ri', 'trip');
    const j = L.jobsKnown().find(x => x.id === 'car');
    put(t, j);
    t.tasks = [{ kind: 'jcar', x: j.x, y: j.y, there: true }];
    until(G, () => !t.tasks.length || t.tasks[0].kind !== 'jcar' || !G.teams.includes(t), 4);
    if (N.ri.st === 'dead') won++;
    else lost++;
    if (s === 1 || (N.ri.st === 'dead' && won === 1)) {
      check('the car passes the spot they were sent to', N.ri.st === 'dead' || N.ri.wary, N.ri.trip);
      if (N.ri.st === 'dead') {
        const calm0 = G.en.alert;
        L.deliver(t);
        check('his briefcase gives today’s code', L.enemyKey().known);
        check('and the page says so', G.known.named.ri.st === 'Dead' && !L.jobsKnown().some(x => x.who === 'ri'));
        until(G, () => N.ri.after, 3);
        check('someone worse comes after two days', !!N.ri.after && said(G, /Choe/), calm0.toFixed(0));
      }
    }
  }
  check('four people stop the car more often than not', won > 12 && lost > 1, `${won} of 24`);
}
{
  // his papers
  let ok = 0;
  for (let s = 1; s <= 30; s++) {
    const { G, t, N } = game(s);
    put(t, PLACE.TRUCKSTOP);
    know(G, 'ri', 'stay');
    G.t = 1440 + 60 * 21;
    t.tasks = [{ kind: 'jplans', x: PLACE.TRUCKSTOP.x, y: PLACE.TRUCKSTOP.y, there: true, close: true }];
    until(G, () => N.ri.took || t.tasks[0]?.kind !== 'jplans', 1);
    if (!N.ri.took) continue;
    ok++;
    L.deliver(t);
    if (ok === 1)
      check('his papers give codes, posts and his name', L.enemyKey().known && G.known.posts.length === G.posts.length && L.believed('ri', 'name').sure);
    if (N.ri.open && !N.checked) {
      N.checked = 1;
      const k = L.enemyKey().id;
      until(G, () => L.enemyKey().id !== k, 5);
      L.step(1);
      L.step(1);
      if (!L.enemyKey().known) check('the next code is in them as well', false, s);
    }
  }
  check('stealing them works for some, not all', ok > 6 && ok < 26, `${ok} of 30`);
  const { G, t } = game(9);
  put(t, PLACE.SCHOOL);
  know(G, 'ri', 'stay', 'SCHOOL', 'talk');
  t.tasks = [{ kind: 'jplans', x: PLACE.SCHOOL.x, y: PLACE.SCHOOL.y, there: true }];
  until(G, () => !t.tasks.length, 1);
  L.deliver(t);
  check('a wrong place is found out', !L.believed('ri', 'stay') && said(G, /Somebody was wrong/));
}
{
  // the corporal
  const { G, t, N } = game(11),
    me = N.pak,
    at = PLACE[me.stash];
  G.patrols.find(p => p.id === me.patrol).out = 0;
  Object.assign(
    G.patrols.find(p => p.id === me.patrol),
    { x: 9500, y: 500, mode: 'rest', until: 1e9 },
  );
  know(G, 'pak', 'stash');
  put(t, at);
  t.tasks = [{ kind: 'jstash', x: at.x, y: at.y, there: true }];
  until(G, () => !t.tasks.length, 1);
  check('what he hid is found', N.items.loot[0] === '@' && L.believed('pak', 'town', t).sure, N.items.loot);
  const o = L.townOf(me.town),
    was = o.trust;
  put(t, PLACE[me.town]);
  t.tasks = [{ kind: 'jgive', x: t.x, y: t.y, there: true }];
  until(G, () => !t.tasks.length, 1);
  check('and given back to those it came from', o.trust >= was + 25 && N.items.loot === 'given', `${was} to ${o.trust}`);
  put(t, at);
  let n = 0;
  while (me.st === 'ok' && !me.talks && n++ < 12) {
    put(t, PLACE[me.stash]);
    me.shy = 0;
    t.tasks = [{ kind: 'jcatch', x: t.x, y: t.y, there: true }];
    until(G, () => t.tasks[0]?.kind !== 'jcatch', 5);
  }
  check('he can be caught alone at night, and talks', me.talks && L.believed('pak', 'patrol', t).v === me.patrol, 'after ' + n);
  L.deliver(t);
  G.known.enemy = {};
  L.own(() => {
    for (let i = 0; i < 3 && !Object.keys(G.known.enemy).length; i++) L.pakTip();
  });
  check('he leaves word of the patrols, or is found out', !!Object.keys(G.known.enemy).length || me.st === 'gone');
}
{
  // killed, his patrol may take it out on the town; lost with his patrol, he is gone or walks with another
  let swept = 0,
    moved = 0,
    died = 0;
  for (let s = 1; s <= 20; s++) {
    const G = L.newGame(s),
      me = G.named.pak;
    const p = G.patrols.find(q => q.id === me.patrol);
    if (s % 2) {
      L.namedPatrolLost(p);
      me.st === 'dead' ? died++ : me.patrol !== p.id && moved++;
    } else {
      L.group([L.teamOf('DEREK'), L.teamOf('BRAD')]);
      const t = L.teamOf('DEREK');
      put(t, PLACE.QUARRY);
      L.friskSoldier.length; // on foot is tested below
      me.st = 'ok';
      const n = G.patrols.filter(q => q.order).length;
      L.own(() => 0);
      L.F.t = null;
      require('assert')(me);
      t.tasks = [{ kind: 'jquiet', x: t.x, y: t.y, there: true }];
      Object.assign(G.named.u.pak, { mode: 'stay', x: t.x, y: t.y, guards: 1 });
      for (let i = 0; i < 60 && t.tasks[0]?.kind === 'jquiet'; i++) L.GOAL_TASK.jquiet(t, t.tasks[0], 1) && t.tasks.shift();
      if (me.st === 'dead' && G.patrols.filter(q => q.order && q.order.mode === 'sweep').length > 0) swept++;
    }
  }
  check('lost with his patrol, or moved to another', died > 1 && moved > 1 && died + moved === 10, `${died} and ${moved}`);
  check('his patrol sometimes takes it out on the town', swept > 1 && swept < 10, swept);
}
{
  // the captain
  const { G, t, N } = game(13);
  know(G, 'voss', 'deal');
  const at = PLACE[N.voss.deal];
  put(t, at);
  Object.assign(t.carry, { batt: 2, ammo: 0, meds: 0 });
  t.tasks = [{ kind: 'jbuy', x: at.x, y: at.y, there: true }];
  const came = until(G, () => !t.tasks.length, 5);
  check('he comes on the evening after the UN, and sells', came && t.carry.meds >= 4, `day ${L.day()} ${L.hour().toFixed(1)}, ${t.carry.meds} medicine`);
  until(G, () => N.u.voss.mode === 'off', 1);
  put(t, at);
  t.tasks = [{ kind: 'jledger', x: at.x, y: at.y, there: true }];
  until(G, () => !t.tasks.length, 1);
  check('his ledger is there when he is not', N.items.ledger[0] === '@');
  check('nothing can be done with it before it is home', !!L.vossEnds('expose'));
  N.items.ledger = 'camp';
  L.deliver(t);
  const save = JSON.stringify(G);
  L.townOf('FLAGPOND').ally = true;
  const was = L.townOf('RICEBEND').trust;
  check('exposed, the towns trust you more', !L.vossEnds('expose') && L.townOf('RICEBEND').trust > was && N.voss.st === 'out' && L.unBlind());
  const G2 = JSON.parse(save);
  L.use(G2);
  L.fitGame(G2);
  check('or he can be made to look away', !L.vossEnds('squeeze') && G2.named.voss.bent && L.unBlind() && !L.aidRefusal(G2.teams[0], G2.towns[0]));
  check('and a saved game keeps all of it', G2.named.items.ledger === 'kept' && !!L.believed('voss', 'deal'));
}
{
  // what towns ask for: each kind once in every three
  const kinds = new Set();
  for (let s = 1; s <= 6; s++) {
    const { G, t, N } = game(s, ['BRAD', 'DEREK', 'EMILY']);
    const o = L.townOf('RICEBEND');
    Object.assign(o, { ally: true, trust: 60, known: true });
    put(t, PLACE.RICEBEND);
    N.next = 0;
    N.order.unshift(NAMED.jobs.list[s % 3]);
    check('a town that trusts you asks for help', L.own(() => L.offerJob(o, t)) && !!N.job);
    kinds.add(N.job.kind);
    L.deliver(t);
    const j = L.jobsKnown().find(q => !q.who);
    if (!j) {
      check('and it is on the list', false, N.job.kind);
      continue;
    }
    const kind = N.job.kind;
    put(t, j);
    t.tasks = [{ kind: 'j' + kind, x: j.x, y: j.y, there: true, close: kind === 'book' && undefined }];
    until(G, () => !N.job || !G.teams.includes(t), 6);
    check(
      `${kind} ends one way or the other`,
      !N.job,
      `${G.log
        .filter(l => /truck is|family is|ran the other|codebook|saw us|got through|drove through/i.test(l.text))
        .pop()
        ?.text.slice(0, 90)}`,
    );
  }
  check('different ones come up', kinds.size === 3, [...kinds].join());
}
{
  // time runs out
  const { G, t, N } = game(4);
  const o = L.townOf('FLAGPOND');
  Object.assign(o, { ally: true, trust: 60 });
  N.next = 0;
  N.order = ['family', 'book', 'truck'];
  L.own(() => L.offerJob(o, t));
  L.deliver(t);
  until(G, () => !N.job, 5);
  check('a family nobody fetches is taken', !G.known.job && said(G, /fetched the family/));
}
{
  // an old save, and orders in words
  const G = L.newGame(2);
  delete G.named;
  delete G.known.named;
  L.fitGame(G);
  check('an older saved game gets them too', !!G.named && !!G.known.named);
  for (const k of ['ask', 'plans', 'car', 'stash', 'catch', 'quiet', 'give', 'buy', 'ledger', 'truck', 'family', 'safe', 'book'])
    if (!L.GOAL_TASK['j' + k] || !L.TASK['j' + k] || /undefined/.test(L.orderText(L.teamOf('BRAD'), [{ kind: 'j' + k, x: 3000, y: 3000 }])))
      check('the order ' + k, false);
}
{
  // on foot he is one man on his own, and gives up
  const { G, t, N } = game(11);
  const at = PLACE[N.pak.stash];
  until(G, () => N.u.pak.mode === 'stay' || L.day() > 4, 4);
  Object.assign(N.u.pak, { mode: 'stay', x: at.x + 60, y: at.y + 60, guards: 1 });
  put(t, { x: at.x, y: at.y });
  L.fEnter(t);
  L.fStep(0.05);
  const f = L.F.foes.find(q => q.named === 'pak');
  check('he is there on foot', !!f && L.F.foes.filter(q => q.p === 'LPPAK').length === 1);
  if (f) {
    L.friskSoldier(L.F.men[0], { kit: {}, was: f, role: 'rifle' });
    check('searched as a prisoner, he talks', N.pak.talks === true);
    N.pak.talks = false;
    L.killFoe(f);
    check('killed, he is dead', N.pak.st === 'dead' && !L.F.foes.some(q => q.named === 'pak' && !q.dead));
  }
  L.fLeave();
}
{
  // the same for the colonel's car and the supply truck, see walkOn in convoy.js
  let asked = 0;
  const at = {
      get x() {
        if (++asked > 100) throw new Error('goes round for ever');
        return 5;
      },
      y: 5,
    },
    u = { x: 5, y: 5, path: [at, { x: 5, y: 50 }] };
  let note = '';
  try {
    L.rollOn(u, 1 / 6000);
  } catch (e) {
    note = e.message;
  }
  check('a car standing on a point of its road drives on', !note && u.y > 5 && u.path.length === 1, note);
}
console.log(bad ? `${bad} failed` : 'all good');
process.exit(bad ? 1 : 0);
