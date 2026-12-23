// Plays whole games without a screen. Three players: careful, chatty (lazy code, high power) and idle.
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
  `(()=>{const V=solverMain();V.init({b64:QUAD_B64,lo:QUAD_LO,s:QUAD_S,mono:MONO,words:WORDS.split(' ')});S.solve=(m,c,cb)=>cb(V.solve(m,c));return {newGame,step,order,ask,build,group,split,stationed,isIdle,giveRadio,pack,newKey,attackEnemy,moveCamp,atCamp,PLACE,LP_POS,CON,teamOf,isNight,day,clock,linkPath,campRadio,dist,dbg:()=>G}})()`,
);
const { order, PLACE, atCamp, teamOf } = L;
const runs = +process.argv[2] || 12,
  verbose = process.argv[3];
const go = (t, ...ks) => {
  t.policy = 'silent';
  ks.forEach((k, i) => order(t, { kind: k[0], x: k[1].x, y: k[1].y }, { queue: i > 0 }));
  order(t, { kind: 'return' }, { queue: true });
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
      L.group([teamOf('RUTH'), teamOf('DEAN')]);
      L.group([teamOf('ELI'), teamOf('SAM')]);
    }
    const mine = (...n) => G.teams.find(t => n.some(i => t.people.includes(i)) && !t.people.includes(c.operator)),
      A = mine('ruth', 'dean');
    let B = mine('eli', 'sam');
    if (A === B) B = null;
    if (!c.operator) {
      const o = G.teams.find(t => L.isIdle(t) && t !== A && t !== B);
      if (o) c.operator = o.people[0];
    }
    for (const t of [A, B]) if (t && atCamp(t) && !t.radio) L.giveRadio(t, c.radios.ham > 1 ? 'ham' : 'frs');
    if (G.en.camp && !c.move && m.mv !== G.en.camp.x && G.log.some(l => /came close to camp/.test(l.text) && G.t - l.t < 600)) {
      m.mv = G.en.camp.x;
      m.s = -(m.s || -1);
      for (let i = 0; i < 40; i++) {
        const q = { x: c.x + rnd(-900, 900), y: c.y + m.s * rnd(700, 1000) };
        if (!L.moveCamp(q)) break;
      }
    }
    if (!c.job) {
      if (G.towns[0].ally && !c.reps && !G.repeaters.some(r => r.life > 1800) && !(B && B.bag.rep)) L.build('repeater');
      else if (c.radios.ham < 1 && G.contacts.some(q => q.liar && q.id !== 'WREN')) L.build('ham');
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
    if (free(B) && !L.isNight()) {
      if (c.reps) {
        L.pack(B, 'rep', true);
        go(B, ['repeater', HIGH]);
        return;
      }
      const w =
        c.food < 10
          ? ['STORE', 'FARM', 'ORCHARD', 'SCHOOL', 'GARAGE']
          : ['HAMSHACK', 'GARAGE', 'STORE', 'SAWMILL', 'FARM', 'CONVOY', 'STATION', 'ORCHARD', 'SCHOOL'];
      const id = w.find(i => st(i) && i !== m.la);
      if (id) go(B, ['scavenge', PLACE[id]]);
    }
    if (
      free(A) &&
      (A.radio === 'ham' || c.radios.ham) &&
      m.r !== L.day() &&
      G.towns.slice(0, 2).every(t => t.ally && t.radio) &&
      !c.reps &&
      !c.job &&
      !G.repeaters.length &&
      L.day() >= 8
    ) {
      m.r = L.day();
      if (A.radio !== 'ham') L.giveRadio(A, 'ham');
      A.policy = 'silent';
      order(A, { kind: 'relay', ...{ x: HIGH.x, y: HIGH.y } });
      return;
    }
    if (free(A) && !L.isNight()) {
      if (c.radios.ham && !A.bag.ham) L.pack(A, 'ham', true);
      const o = G.towns.slice(0, 2).find(t => !t.ally || (!t.radio && A.bag.ham));
      if (o) go(A, ['meet', PLACE[o.id]]);
      else {
        const id = ['STORE', 'ORCHARD', 'FARM', 'STATION', 'CLINIC', 'SCHOOL'].find(st);
        if (id) {
          m.la = id;
          go(A, ['scavenge', PLACE[id]]);
        }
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
    const N = teamOf('NORA');
    if (N && L.isIdle(N) && !m.nora && !L.isNight()) {
      m.nora = 1;
      N.policy = 'silent';
      order(N, [
        { kind: 'meet', ...xy('RICECREEK') },
        { kind: 'station', ...xy('RICECREEK') },
      ]);
    }
    const n = G.teams.find(t => t.people.includes('nora'));
    if (n && n.station && L.day() >= 4 && !m.rec) {
      m.rec = 1;
      order(n, [{ kind: 'recruit', ...xy('RICECREEK') }, { kind: 'return' }], { byRunner: 1 });
    }
    G.maxg = Math.max(G.maxg || 0, ...G.teams.map(t => t.people.length));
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
const rnd = (a, b) => a + Math.random() * (b - a);
for (const b of process.argv[4] ? [process.argv[4]] : Object.keys(bots)) {
  const T = { win: 0, part: 0, camp: 0, people: 0 };
  let big = 0,
    fx = 0,
    br = 0,
    lost = 0,
    ever = 0,
    ms = 0,
    days = 0,
    am = 0,
    sent = 0,
    det = 0;
  for (let s = 1; s <= runs; s++) {
    const t0 = Date.now(),
      G = L.newGame(s * 7919),
      m = {};
    let n = 0;
    while (!G.over) {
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
        G.over.why || '',
        (G.over.t / 1440).toFixed(1),
        'towns',
        G.towns.map(t => +t.ally + '' + +t.radio) + '',
        'reps',
        G.repeaters.map(r => r.life | 0) + '',
        'ever',
        G.link.ever,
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
        ((G.link.mins || 0) / 60) | 0,
        'smashed',
        G.truth.filter(l => /smashed/.test(l.text)).length,
      );
    T[G.over.win ? 'win' : G.over.part ? 'part' : G.over.why]++;
    fx += G.nfix || 0;
    br += Object.values(G.en.piles).filter(p => p.broken).length;
    lost += G.people.filter(p => !p.vol && p.st !== 'ok').length;
    ever += G.link.ever;
    big = Math.max(big, G.maxg || 0);
    days += G.over.t / 1440;
    sent += G.sent;
    am += G.log.filter(l => /already waiting/.test(l.text)).length;
    det += G.log.filter(l => /seen us/.test(l.text)).length;
    if (verbose === b && s === 1) {
      G.log.forEach(l => console.log(L.day(l.t), L.clock(l.t), l.kind, l.text));
      G.truth.forEach(l => console.log('TRUTH', L.day(l.t), L.clock(l.t), l.text));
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
    'link ever',
    ever,
    'biggest group',
    big,
    'sent',
    a(sent),
    'ms/game',
    a(ms),
  );
}
