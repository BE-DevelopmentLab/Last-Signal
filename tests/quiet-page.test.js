// The knife, the bow and suppressors in the real page. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/quiet';
fs.mkdirSync(out, { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
(async () => {
  const srv = http
    .createServer((q, r) => {
      const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html'));
      if (!fs.existsSync(f)) {
        r.writeHead(404);
        return r.end();
      }
      r.writeHead(200, { 'content-type': T[path.extname(f)] });
      r.end(fs.readFileSync(f));
    })
    .listen(0);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
    p = await b.newPage({ viewport: { width: 1366, height: 768 } }),
    errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => {
    if (/error|warn/.test(m.type()) && !/ERR_|Failed to load|GL Driver|GPU stall/.test(m.text())) errs.push(m.text().slice(0, 400));
  });
  await p.route('**/*', r => {
    const u = r.request().url();
    if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'text/javascript' });
    if (u.startsWith('http://localhost') || u.startsWith('blob:')) return r.continue();
    return r.abort();
  });
  await p.addInitScript(() => {
    window.__still = true;
  });
  await p.goto('http://localhost:' + srv.address().port + '/' + (process.argv[3] || ''));
  await p.waitForFunction(() => window.__ls && typeof FG !== 'undefined' && FG && lateModels === null, null, { timeout: 90000 });
  const ev = (f, a) => p.evaluate(f, a),
    shot = async n => {
      await ev(() => {
        V.fx3 = 9e4;
        __ls.draw();
        fieldHud();
        __ls.drawTop();
        __ls.draw();
      });
      await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 88 });
    };
  let bad = 0;
  const check = (name, ok, more = '') => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, more);
  };
  await p.click('#tn');
  await ev(() => {
    FIELD.anyTime = true;
    Object.assign(G.camp.gear, { canr: 1, canp: 1, bow: 2, arrows: 6 });
    group(['DEREK', 'BRAD', 'EMILY'].map(teamOf));
    pickTeams([G.teams[0].id]);
    G.t = 11 * 60;
    for (const q of G.patrols) Object.assign(q, { x: 60, y: 60, path: [], mode: 'rest', until: 1e9, truck: false, dog: 0 });
    openKit(true);
    KIT.who = 'brad';
    drawKit(true);
  });
  // ---- The Kit screen ----
  await p.waitForSelector('[data-can="brad"]');
  await p.click('[data-can="brad"]');
  await p.click('.kslot[data-slot=second]');
  await p.click('.kopen [data-k=bow]');
  check('the Kit screen fits a suppressor and gives a second weapon', await ev(() => P('brad').can === 1 && P('brad').second?.weapon === 'bow'));
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${out}/kit.jpg`, type: 'jpeg', quality: 88 });
  await ev(() => {
    fitCan(G.teams[0], P('emily'), true);
    openKit(false);
    // open ground, away from everything
    const q = ROADS.flat().find(o => [0, 60, 120].every(d => woodAt(o.x + d, o.y) < 0.1 && woodAt(o.x, o.y + d) < 0.1) && riverD(o.x, o.y) > 250);
    window.q0 = q;
    const t = G.teams[0];
    Object.assign(t, { x: q.x, y: q.y });
    goWith(t);
    bePerson('brad');
    F.rule = 'stealth';
    UI.sneak = true;
    V.fyaw = Math.PI; // looking toward +y
    V.fpitch = 0.05;
    window.squad = (n, spots) => {
      F.foes = [];
      F.bodies = [];
      F.wary = {};
      F.men.forEach((m, i) => Object.assign(m, { x: q.x + (i % 2 ? 40 : -40) * (1 + i / 4), y: q.y - 25, halt: null, goal: null }));
      const L = F.men.find(m => m.id === 'brad');
      Object.assign(L, { x: q.x, y: q.y });
      F.stay = true;
      const p = Object.assign(G.patrols[0], {
        out: 0,
        x: q.x,
        y: q.y + 60,
        n,
        roles: Array(n).fill('rifle'),
        army: 'coalition',
        note: 0,
        mode: 'rest',
        until: 1e9,
      });
      delete p.fight;
      ensureFoes(p);
      F.foes.forEach((f, i) =>
        Object.assign(f, { x: q.x + spots[i][0], y: q.y + spots[i][1], h: spots[i][2] || 0, seen: true, spot: true, chk: 9, low: false }),
      );
      // the others stay where they are, looking away, and see nothing
      F.foes.slice(1).forEach(f => (f.heldT = 1e9));
      F.cell = '';
      F.aim = { x: F.foes[0].x, y: F.foes[0].y };
    };
  });
  check('on foot', await ev(() => !!UI.field && lead().id === 'brad'));
  // ---- The knife ----
  await ev(() =>
    squad(2, [
      [0, 7],
      [70, 130],
    ]),
  );
  await shot('knife-ready');
  await ev(() => {
    fieldKey('f');
    for (let i = 0; i < 20; i++) fStep(1 / 30);
  });
  await shot('knife');
  check('F takes hold of the soldier', await ev(() => !!F.deed && F.deed.do === 'knife'));
  await ev(() => {
    for (let i = 0; i < 40; i++) fStep(1 / 30);
  });
  check('and kills without a fight', await ev(() => F.bodies.length === 1 && !F.hot()));
  // ---- From the front, by hand ----
  const grab = async (kind, luck) =>
    ev(
      ([kind, luck]) => {
        squad(2, [
          [0, 7, Math.PI],
          [70, 130],
        ]);
        const L = lead(),
          f = F.foes[0];
        L.hp = 100;
        L.h = 0;
        f.h = Math.atan2(L.x - f.x, L.y - f.y);
        f.alert = f.seenT = 1e9;
        const q = G.patrols.find(p => p.id === f.q) || G.patrols[0];
        q.fight = q.fight || { t: 0 };
        f.cd = 9;
        const offer = handsNear().find(o => o.do === 'tackle'),
          rnd = Math.random;
        Math.random = () => luck;
        if (offer) handsDo('tackle');
        Math.random = rnd;
        if (F.deed && kind) F.deed.kind = f.tk.kind = kind;
        const was = F.caught.length;
        let low = 99,
          n = 0;
        while (n++ < 30 && F.deed) {
          f.cd = 9;
          fStep(1 / 30);
          __ls.draw();
        }
        const mid = !!F.deed && F.deed.do === 'tackle';
        while (n++ < 200 && (F.deed || n < 120)) {
          F.foes.forEach(o => (o.cd = 9));
          fStep(1 / 30);
          __ls.draw();
        }
        const c = F.caught[F.caught.length - 1];
        return {
          offer: offer && offer.label,
          mid,
          got: F.caught.length - was,
          hp: L.hp,
          hot: F.hot(),
          dead: f.dead,
          far: c ? Math.hypot(c.x - L.x, c.y - L.y) : -1,
        };
      },
      [kind, luck],
    );
  let tk = await grab('trip', 0);
  await shot('tackle-trip');
  check('a soldier who faces you can be taken down by hand', !!tk.offer && tk.mid, JSON.stringify(tk));
  check('and ends as a prisoner at your feet, unhurt', tk.got === 1 && tk.far < 12 && tk.hp === 100, JSON.stringify(tk));
  tk = await grab('throw', 0);
  await shot('tackle-throw');
  check('the throw over the hip ends the same way', tk.got === 1 && tk.far < 12, JSON.stringify(tk));
  tk = await grab('', 0.999);
  await shot('tackle-fails');
  check('when it fails you are hurt, nobody is taken, and the fight is on', tk.got === 0 && tk.hp < 100 && tk.hot && !tk.dead, JSON.stringify(tk));
  await ev(() => {
    const L = lead();
    L.hp = 100;
    L.cd = L.sup = 0;
    delete L.lost;
    F.caught.length = 0;
  });
  // ---- With a hatchet ----
  const chop = await ev(() => {
    squad(2, [
      [0, 7, Math.PI],
      [70, 130],
    ]);
    const L = lead(),
      f = F.foes[0];
    f.h = Math.atan2(L.x - f.x, L.y - f.y);
    f.cd = 9;
    F.t.bag.hatchet = 1;
    const n = F.bodies.length,
      offer = handsNear().find(o => o.do === 'hack'),
      rnd = Math.random;
    Math.random = () => 0;
    fieldKey('m');
    Math.random = rnd;
    const began = !!F.deed && F.deed.do === 'hack';
    let seen = false;
    for (let i = 0; i < 50; i++) {
      F.foes.forEach(o => (o.cd = 9));
      fStep(1 / 30);
      __ls.draw();
      seen = seen || people.some(p => p.g.blades && p.g.blades.hatchet && p.g.blades.hatchet.visible);
    }
    F.t.bag.hatchet = 0;
    return { offer: offer && offer.label, began, seen, dead: f.dead, bodies: F.bodies.length - n, caught: F.caught.length };
  });
  await shot('hatchet');
  check('M strikes a soldier who faces you with the hatchet, and it is in the hand', !!chop.offer && chop.began && chop.seen, JSON.stringify(chop));
  check('and that soldier is dead, not a prisoner', chop.dead && chop.bodies === 1 && chop.caught === 0, JSON.stringify(chop));
  // ---- The bow ----
  await ev(() => {
    squad(2, [
      [0, 55, Math.PI / 2],
      [70, 150],
    ]);
    fieldKey('n');
    for (let i = 0; i < 60; i++) {
      F.foes.forEach(f => (f.chk = 9));
      fStep(1 / 30);
    }
    V.ads = true;
    F.sights = F.ads = true;
    F.arrows = [{ x: q0.x + 6, y: q0.y + 18, z: null, h: 0.2 }];
  });
  check('N takes the bow in hand', await ev(() => P('brad').weapon === 'bow' && F.men.find(m => m.id === 'brad').mag === 1));
  await ev(() => {
    for (let i = 0; i < 8; i++) __ls.draw();
  });
  await shot('bow');
  const r = await ev(() => {
    const L = lead(),
      f = F.foes[0];
    f.hp = 1;
    let n = 0;
    while (!f.dead && n++ < 6) {
      L.cd = L.rel = 0;
      L.mag = 1;
      shoot(L, headTo(L, f), null, { aim: 'head', far: dist(L, f), spread: 0 });
    }
    return { dead: f.dead, hot: F.hot(), left: P('brad').ammo };
  });
  check('an arrow kills without a fight', r.dead && !r.hot, JSON.stringify(r));
  // from the side, to see how it is held
  await ev(() => {
    V.ads = false;
    V.fyaw += 1.7;
    V.fD = 16;
    const L = lead();
    L.mag = 1;
    L.rel = 0;
    L.shotT = F.s;
    L.bowUp = L.bowPull = 1;
  });
  await shot('bow-side');
  await ev(() => {
    lead().shotT = -9;
    F.sights = false;
    fieldKey('n');
    for (let i = 0; i < 50; i++) fStep(1 / 30);
    V.ads = false;
  });
  check('and N again the rifle, still suppressed', await ev(() => P('brad').weapon === 'ar15' && P('brad').can === 1));
  await shot('suppressor');
  check('no errors in the page', !errs.length, errs.slice(0, 4).join('\n'));
  await b.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
