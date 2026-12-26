// Plays whole games without a screen. Three players: careful, chatty (lazy code, high power) and idle.
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
  `(()=>{const V=solverMain();V.init({b64:QUAD_B64,lo:QUAD_LO,s:QUAD_S,mono:MONO,words:WORDS.split(' ')});S.solve=(m,c,cb)=>cb(V.solve(m,c));return {newGame,setKit,step,order,ask,build,group,split,stationed,isIdle,giveRadio,pack,newKey,attackEnemy,moveCamp,atCamp,PLACE,LP_POS,CON,teamOf,isNight,day,hour,clock,goalList,GOALS,campRadio,dist,townOf,liveGroups,groupOrder,groupReach,raiseBar,dbg:()=>G}})()`,
  !process.env.FAIR,
);
const { order, PLACE, atCamp, teamOf } = L;
const runs = +process.argv[2] || 12,
  verbose = process.argv[3];
const go = (t, ...ks) => {
  t.policy = 'silent';
  ks.forEach((k, i) => order(t, { kind: k[0], x: k[1].x, y: k[1].y, how: 'hidden' }, { queue: i > 0 }));
  order(t, { kind: 'return', how: 'hidden' }, { queue: true });
};
const bots = {
  careful(G, m) {
    if (!m.k) {
      m.k = 1;
      L.newKey('R', 'keyword', 'QXJVKWPZRTMB');
      m.n = 0;
    }
    const c = G.camp;
    if (!m.g) {
      m.g = 1;
      L.group([teamOf('DEREK'), teamOf('BRAD')]);
      L.group([teamOf('JAKE'), teamOf('AMANDA')]);
    }
    const mine = (...n) => G.teams.find(t => n.some(i => t.people.includes(i)) && !t.people.includes(c.operator)),
      A = mine('derek', 'brad');
    let B = mine('jake', 'amanda');
    if (A === B) B = null;
    if (!c.operator) {
      const o = G.teams.find(t => L.isIdle(t) && t !== A && t !== B);
      if (o) c.operator = o.people[0];
    }
    for (const t of [A, B]) if (t && atCamp(t) && !t.radio) L.giveRadio(t, c.radios.ham > 1 ? 'ham' : 'frs');
    if (G.en.camp && !c.move && m.mv !== G.en.camp.x && G.log.some(l => /came close to (camp|the cabin)/.test(l.text) && G.t - l.t < 600)) {
      m.mv = G.en.camp.x;
      m.s = -(m.s || -1);
      for (let i = 0; i < 40; i++) {
        const q = { x: c.x + rnd(-900, 900), y: c.y + m.s * rnd(700, 1000) };
        if (!L.moveCamp(q)) break;
      }
    }
    // whoever was taken knows where this camp is, and tells after 48 hours: be somewhere else by then
    const k = Object.values(G.known.taken).sort((a, b) => a.until - b.until)[0];
    if (k && !c.move && k.until !== m.fled && G.t > k.until - 1200) {
      m.fled = k.until;
      m.s = -(m.s || -1);
      for (let i = 0; i < 40; i++) if (!L.moveCamp({ x: c.x + rnd(-900, 900), y: c.y + m.s * rnd(700, 1000) })) break;
    }
    if (!c.job) {
      if (c.cond < 40) L.build('service');
      else if (!c.reps && !G.teams.some(t => t.bag.rep)) L.build('repeater');
      else if (c.radios.ham < 1 && !G.teams.some(t => t.radio === 'ham')) L.build('ham');
    }
    if (m.talk && L.campRadio() && G.t > (m.nx || 0)) {
      m.nx = G.t + rnd(200, 400);
      const h = G.contacts.filter(q => q.heard);
      if (h.length) L.ask(h[Math.floor(Math.random() * h.length)], 'post');
      const t = G.teams.find(t => !atCamp(t) && !t.hunt);
      if (t) order(t, { kind: 'hide', x: t.x, y: t.y }, { queue: true });
    }
    const free = t => t && atCamp(t) && !t.tasks.length && !c.move;
    const st = id => G.stock[id] && Object.values(G.stock[id]).some(v => v > 0);
    // Emily lives off the woods close to camp
    const N = mine('emily');
    if (N && N !== A && N !== B && free(N) && !L.isNight() && L.hour() < 14) {
      L.setKit(N, { food: 0, batt: 0, meds: 0, ammo: 0 });
      m.f = (m.f || 0) + 1;
      go(N, ['forage', { x: c.x + Math.cos(m.f * 1.7) * 700, y: c.y + Math.sin(m.f * 1.7) * 700 }]);
    }
    // a repeater that went quiet is replaced by the other two
    const g_ = G.goal,
      wait = A && A.tasks.some(k => k.kind === 'overwatch');
    // the watch is done but the truck stop was only seen by day, or by night
    if (wait && !A.hunt && L.goalList()[4].done && !m.last) {
      m.last = 1;
      go(A, ...[1, 2, 3].map(() => ['observe', PLACE.TRUCKSTOP]));
    }
    if (free(B) && wait && c.reps && (g_.watch.missed || G.t - Math.max(g_.watch.last, m.rp || 0) > 700)) {
      m.rp = G.t;
      L.setKit(B, { food: 1, batt: 1, meds: 0, ammo: 0 });
      L.pack(B, 'rep', true);
      go(B, ['repeater', PLACE.GAPHILL]);
      return;
    }
    if (free(B) && !L.isNight()) {
      const w =
        c.batt < 3
          ? ['GARAGE', 'STORE', 'HAMSHACK', 'QUARRY', 'CONVOY', 'STATION', 'CLINIC', 'TOWER']
          : c.food < 10
            ? ['STORE', 'FARM', 'ORCHARD', 'SCHOOL', 'GARAGE']
            : ['HAMSHACK', 'GARAGE', 'STORE', 'SAWMILL', 'FARM', 'CONVOY', 'STATION', 'ORCHARD', 'SCHOOL'];
      const id = w.find(i => st(i) && i !== m.la);
      if (id) go(B, ['scavenge', PLACE[id]]);
    }
    // Derek and Brad work through the objectives: one trip for each, then the repeater and the watch
    if (free(A)) {
      const g = G.goal,
        look = i => g.look[i] || {},
        night = L.isNight(),
        T = PLACE.FLAGPOND,
        S = PLACE.TRUCKSTOP;
      if (!g.contact || !look('FLAGPOND').day || !look('FLAGPOND').night) {
        if (L.hour() < 13 && !night) {
          L.setKit(A, { food: 2, batt: 0, meds: 0, ammo: 0 });
          go(A, ...(g.contact ? [] : [['meet', T]]), ['signs', T], ['observe', T], ['signs', T], ['observe', T]);
        }
      } else if (g.cell && !g.res) {
        if (L.hour() > 14) go(A, ['cell', g.cell]);
      } else if (!g.res) {
        if (!night) go(A, ['signs', T], ['signs', T]);
      } else if ((c.reps || G.known.reps.length) && (A.radio === 'ham' || c.radios.ham) && !night && c.food >= 8) {
        if (A.radio !== 'ham') L.giveRadio(A, 'ham');
        A.policy = 'silent'; // check-ins go out all the same
        L.setKit(A, { food: 5, batt: 2, meds: 0, ammo: 0 });
        if (c.reps) L.pack(A, 'rep', true);
        const plan = [
          ...(A.bag.rep ? [['repeater', PLACE.GAPHILL]] : []),
          ...(look('TRUCKSTOP').night ? [] : [1, 2, 3].map(() => ['observe', S])),
          ['overwatch', PLACE.LOOKOUT],
        ];
        plan.forEach((k, i) => order(A, { kind: k[0], x: k[1].x, y: k[1].y, how: 'hidden' }, { queue: i > 0 }));
      }
    }
  },
  chatty(G, m) {
    G.camp.power = 'hi';
    bots.careful(G, Object.assign(m, { k: 1 }));
    if (!G.camp.job && !G.camp.mast) L.build('mast');
    if (G.t > (m.nx || 0)) {
      m.nx = G.t + 180;
      for (const c of G.contacts) if (c.heard) L.ask(c, 'patrol');
      for (const t of G.teams)
        if (!atCamp(t)) {
          t.policy = 'report';
          order(t, { kind: 'move', x: t.x + 60, y: t.y }, { queue: true });
        }
    }
  },
  leader(G, m) {
    bots.careful(G, m);
    const N = teamOf('EMILY');
    if (N && L.isIdle(N) && !m.emily && !L.isNight()) {
      m.emily = 1;
      N.policy = 'silent';
      order(N, [
        { kind: 'meet', ...xy('RICECREEK') },
        { kind: 'station', ...xy('RICECREEK') },
      ]);
    }
    const n = G.teams.find(t => t.people.includes('emily'));
    if (n && n.station && L.day() >= 4 && !m.rec) {
      m.rec = 1;
      order(n, [{ kind: 'recruit', ...xy('RICECREEK') }, { kind: 'return' }], { byRunner: 1 });
    }
    G.maxg = Math.max(G.maxg || 0, ...G.teams.map(t => t.people.length));
  },
  // Emily wins a town over and raises a group there. It watches, raids a post it knows of and waits for trucks, by itself
  militia(G, m) {
    bots.careful(G, m);
    const N = teamOf('EMILY'),
      o = L.townOf('RICECREEK');
    if (N && L.isIdle(N) && !m.emily && !L.isNight()) {
      m.emily = 1;
      N.policy = 'silent';
      // a walkie-talkie to leave with them
      if (G.camp.radios.frs > 0) {
        G.camp.radios.frs--;
        N.bag.frs++;
      }
      order(N, [
        { kind: 'meet', ...xy('RICECREEK') },
        { kind: 'station', ...xy('RICECREEK') },
      ]);
    }
    const n = G.teams.find(t => t.people.includes('emily'));
    if (n && n.station && !m.rec && !L.raiseBar(o)) {
      m.rec = 1;
      order(n, [{ kind: 'raise', ...xy('RICECREEK') }, { kind: 'return' }], { byRunner: 1 });
    }
    const g = L.liveGroups().find(q => q.told);
    if (g && L.groupReach(g) !== 'led' && G.t > (m.gt || 0) && !g.rep.note.match(/Watch|Raid|Lying|Going/)) {
      m.gt = G.t + 360;
      m.gi = (m.gi || 0) + 1;
      const lp = G.known.posts[0],
        job = m.gi % 3 === 0 && lp ? ['raid', lp] : m.gi % 3 === 1 ? ['convoy', PLACE.CONVOY] : ['watch', PLACE[['STORE', 'GARAGE', 'FLAGPOND'][m.gi % 3]]];
      L.groupOrder(g, job[0], job[1]);
    }
  },
  moderate(G, m) {
    m.talk = 1;
    bots.careful(G, m);
  },
  idle() {},
};
const xy = i => ({ x: PLACE[i].x, y: PLACE[i].y });
// high ground between the two towns, for the repeater
const HIGH = PLACE.GAPHILL;
const GR = { games: 0, raised: 0, reports: 0, raids: 0, beaten: 0, trucks: 0, missed: 0, seen: 0, dead: 0, taken: 0, ended: 0 };
const rnd = (a, b) => a + Math.random() * (b - a);
for (const b of process.argv[4] ? [process.argv[4]] : Object.keys(bots)) {
  const T = { win: 0, open: 0, camp: 0, people: 0 };
  let big = 0,
    fx = 0,
    br = 0,
    lost = 0,
    ever = [0, 0, 0, 0, 0],
    ms = 0,
    days = 0,
    am = 0,
    sent = 0,
    det = 0;
  for (let s = 1 + +(process.env.FROM || 0); s <= runs + +(process.env.FROM || 0); s++) {
    const t0 = Date.now(),
      G = L.newGame(s * 7919),
      m = {};
    let n = 0;
    while (!G.over && L.day() <= 21) {
      L.step(0.5);
      if (n++ % 20 === 0) bots[b](G, m);
    }
    ms += Date.now() - t0;
    if (process.env.WHY)
      console.log(
        b,
        s,
        'lps',
        G.posts.map(p => p.spot) + '',
        (G.over && G.over.why) || '',
        (G.t / 1440).toFixed(1),
        'towns',
        G.towns.map(t => +t.ally + '' + +t.radio) + '',
        'reps',
        G.repeaters.map(r => r.life | 0) + '',
        'goals',
        L.goalList().map(o => +o.done) + '',
        'camp',
        G.camp.food | 0,
        G.camp.parts,
        G.camp.batt | 0,
        'reps ready',
        G.camp.reps,
        'job',
        !!G.camp.job,
        'teams',
        G.teams.map(t => t.id + t.people.length + (t.tasks[0] || {}).kind) + '',
        'hours',
        (G.goal.watch.mins / 60) | 0,
        'smashed',
        G.truth.filter(l => /smashed/.test(l.text)).length,
      );
    T[!G.over ? 'open' : G.over.win ? 'win' : G.over.why]++;
    fx += G.nfix || 0;
    br += Object.values(G.en.piles).filter(p => p.broken).length;
    lost += G.people.filter(p => !p.vol && p.st !== 'ok').length;
    L.goalList().forEach((o, i) => (ever[i] += o.done));
    big = Math.max(big, G.maxg || 0);
    days += G.t / 1440;
    sent += G.sent;
    am += G.log.filter(l => /already waiting/.test(l.text)).length;
    det += G.log.filter(l => /seen us/.test(l.text)).length;
    if (verbose === b && s === 1 + +(process.env.FROM || 0)) {
      G.log.forEach(l => console.log(L.day(l.t), L.clock(l.t), l.kind, l.text));
      G.truth.forEach(l => console.log('TRUTH', L.day(l.t), L.clock(l.t), l.text));
    }
    if (b === 'militia') {
      const n = re => G.truth.filter(l => re.test(l.text)).length;
      GR.games++;
      GR.raised += G.groups.length;
      GR.reports += G.reports.filter(q => /^G/.test(q.team)).length;
      GR.raids += n(/raided .* and (put|burned)/);
      GR.beaten += n(/beaten off/);
      GR.trucks += n(/ stopped a truck/);
      GR.missed += n(/failed to stop/);
      GR.seen += n(/scattered/);
      GR.dead += n(/ of the .* was killed/);
      GR.taken += n(/ of the .* was taken/);
      GR.ended += G.groups.filter(q => q.over).length;
    }
    if (!JSON.parse(JSON.stringify(G))) throw 1;
  }
  const a = v => (v / runs).toFixed(1);
  console.log(
    b,
    JSON.stringify(T),
    'days',
    a(days),
    'fixes',
    a(fx),
    'broken',
    a(br),
    'ambushes',
    a(am),
    'hunts',
    a(det),
    'people lost',
    a(lost),
    'objectives',
    ever + '',
    'biggest group',
    big,
    'sent',
    a(sent),
    'ms/game',
    a(ms),
  );
}
if (GR.games) console.log('groups', JSON.stringify(GR));
