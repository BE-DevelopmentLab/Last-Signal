// Tripwires, timers, grenades, smoke and dragged bodies in the real page. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/ambush';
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
        fieldHud();
        __ls.drawTop();
        V.dt = 0.001;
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
    Object.assign(G.camp.gear, { trip: 2, smoke: 2, nade: 2, charge: 1 });
    G.t = 11 * 60;
    for (const q of G.patrols) Object.assign(q, { x: 60, y: 60, path: [], mode: 'rest', until: 1e9, truck: false, dog: 0 });
    pickTeams([teamOf('BRAD').id]);
    openKit(true);
    KIT.who = 'brad';
    drawKit(true);
  });
  // ---- The Kit screen ----
  for (const k of ['trip', 'trip', 'smoke', 'nade', 'nade', 'charge']) await p.click(`[data-gear="${k}"]`);
  check(
    'grenades, smoke and wires are packed on the Kit screen',
    await ev(() => ['trip', 'smoke', 'nade', 'charge'].map(k => teamOf('BRAD').bag[k]).join() === '2,1,2,1'),
    await ev(() => JSON.stringify(teamOf('BRAD').bag)),
  );
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `${out}/kit.jpg`, type: 'jpeg', quality: 88 });
  await ev(() => {
    openKit(false);
    const q = ROADS.flat().find(o => [0, 60, 120].every(d => woodAt(o.x + d, o.y) < 0.1 && woodAt(o.x, o.y + d) < 0.1) && riverD(o.x, o.y) > 250);
    window.q0 = q;
    const t = teamOf('BRAD');
    Object.assign(t, { x: q.x, y: q.y });
    goWith(t);
    bePerson('brad');
    F.rule = 'stealth';
    V.fyaw = Math.PI; // looking toward +y
    V.fpitch = 0.1;
    // people and bodies are posed at every step, but only the pictures that are saved are painted: that is what takes long without a graphics card
    window.steps = (n, f) => {
      const paint = renderScene;
      renderScene = () => {};
      for (let i = 0; i < n && F.t; i++) {
        if (f) f(i);
        fStep(1 / 30);
        V.dt = 1 / 30;
        __ls.draw();
      }
      renderScene = paint;
    };
    window.squad = spots => {
      F.foes = [];
      F.bodies = [];
      Object.assign(lead(), { x: q.x, y: q.y, h: 0, thr: null });
      const p = Object.assign(G.patrols[0], {
        out: 0,
        x: q.x,
        y: q.y + 60,
        n: spots.length,
        roles: Array(spots.length).fill('rifle'),
        army: 'coalition',
        note: 0,
        mode: 'rest',
        until: 1e9,
      });
      delete p.fight;
      p.lost = 0;
      ensureFoes(p);
      F.foes.forEach((f, i) =>
        Object.assign(f, { x: q.x + spots[i][0], y: q.y + spots[i][1], h: spots[i][2] || 0, seen: true, spot: true, chk: 99, heldT: 1e9 }),
      );
      F.cell = '';
    };
  });
  // ---- A tripwire ----
  const acts = await ev(() => fieldActs(UI.field).map(a => a[0]));
  check(
    'the buttons offer all of it',
    ['toss:nade', 'toss:smoke', 'do:wire', 'do:wire:charge', 'do:timer:120'].every(k => acts.includes(k)),
    acts.join(),
  );
  await ev(() => {
    fieldKey('u');
    steps(240);
    Object.assign(lead(), { y: q0.y - 14 });
    UI.sneak = false;
  });
  check('U puts up a wire', await ev(() => G.charges.some(c => c.how === 'wire')));
  await shot('wire');
  check(
    'it is drawn, and marked on the map once told',
    await ev(() => wirePool.some(g => g.visible) && [...UI.field.obs, ...(G.known.traps || [])].some(o => o.how === 'wire')),
  );
  await ev(() => {
    squad([
      [0, 60, Math.PI],
      [4, 72, Math.PI],
    ]);
    lead().y = q0.y - 90;
    const c = G.charges.find(q => q.how === 'wire');
    for (let i = 0; i < 200 && G.charges.includes(c); i++) {
      F.foes.forEach(f => !f.dead && (f.y -= 0.5));
      const r = Math.random;
      Math.random = () => 0.99;
      steps(1);
      Math.random = r;
    }
    steps(5);
  });
  check('soldiers who walk into it set it off', await ev(() => F.booms.some(b => b.small) && F.bodies.length > 0));
  await shot('blast');
  // ---- A timer ----
  await ev(() => {
    F.foes = [];
    F.bodies = [];
    lead().y = q0.y;
    F.booms = [];
    G.patrols[0].out = 1e9;
    delete G.patrols[0].fight;
    F.after = null;
    fieldAct('do:timer:30');
    steps(200);
    lead().y -= 20;
  });
  await shot('timer');
  check('a charge can be left on a timer', await ev(() => G.charges.some(c => c.how === 'timer' && c.left < 30)));
  await ev(() => (G.charges = []));
  // ---- A grenade ----
  await ev(() => {
    squad([
      [0, 70],
      [90, 150],
    ]);
    F.aim = { x: q0.x, y: q0.y + 68 };
    V.fyaw = Math.PI - 1.2;
    V.fD = 18;
    V.fpitch = 0.12;
    fieldKey('i');
    steps(8);
  });
  await shot('throw-back');
  await ev(() => steps(5));
  await shot('throw');
  const n = await ev(() => {
    const g = nadePool[0];
    return { n: F.nades.length, seen: !!g && g.visible, y: g && g.position.y - hAt(g.position.x, g.position.z) };
  });
  check('I throws a grenade, which flies', n.n === 1 && n.seen && n.y > 3, JSON.stringify(n));
  await ev(() => steps(110));
  check('and it goes off', await ev(() => F.nades.length === 0 && F.bodies.length === 1));
  // theirs, close by
  await ev(() => {
    squad([[30, 60, Math.PI]]);
    V.fyaw = Math.PI;
    V.fD = FIELD.dist;
    toss(F.foes[0], 'nade', { x: q0.x + 12, y: q0.y + 24 }, 3, true);
    steps(50);
  });
  await shot('grenade-warning');
  await ev(() => {
    F.nades = [];
    F.foes = [];
    F.bodies = [];
  });
  // ---- Smoke ----
  await ev(() => {
    squad([[0, 95, Math.PI]]);
    F.aim = { x: q0.x, y: q0.y + 50 };
    fieldKey('o');
    steps(240);
  });
  check(
    'O throws smoke, and it hides them',
    await ev(() => F.smokes.length === 1 && !clearLine(lead(), F.foes[0]) && FX.list.length > 20),
    await ev(() => FX.list.length),
  );
  await shot('smoke');
  const ms = await ev(() => {
    const t = performance.now();
    for (let i = 0; i < 60; i++) drawAmbush(1 / 60);
    return (performance.now() - t) / 60;
  });
  check('which costs little', ms < 1, ms.toFixed(2) + ' ms');
  // ---- A body ----
  await ev(() => {
    F.smokes = [];
    FX.list = [];
    G.patrols[0].n = 3;
    squad([
      [0, 6],
      [200, 300],
      [204, 300],
    ]);
    fieldKey('e');
    steps(170);
    window.b0 = { x: F.bodies[0].x, y: F.bodies[0].y };
    fieldKey('y');
    steps(45);
  });
  check('Y takes hold of a body', await ev(() => !!F.drag));
  await ev(() => {
    const L = lead(),
      t = UI.field;
    steps(120, () => {
      t.drive = { x: 0.25, y: -1, gait: 'careful' };
    });
    V.fyaw = Math.PI - 1.5;
    V.fD = 18;
  });
  await shot('drag');
  const d = await ev(() => {
    const b = F.bodies[0],
      s = b.fall && b.fall.p,
      L = lead(),
      h = L.fig ? ['l', 'r'].map(k => L.fig.limbs[k].h.getWorldPosition(new THREE.Vector3())) : [],
      sh = s ? s.sl.clone().add(s.sr).multiplyScalar(0.5) : null;
    return {
      went: Math.hypot(b.x - b0.x, b.y - b0.y),
      far: Math.hypot(b.x - L.x, b.y - L.y),
      hands: sh && h.length ? Math.max(...h.map(q => q.distanceTo(sh))) : 99,
      hips: s ? Math.hypot(s.hl.x - b.x, s.hl.z - b.y) : 99,
      ok: s ? Object.values(s).every(q => isFinite(q.x + q.y + q.z)) : false,
    };
  });
  check('it comes along, held by the shoulders', d.went > 10 && d.far < 5 && d.hands < 3 && d.hips < 5 && d.ok, JSON.stringify(d));
  await ev(() => {
    fieldKey('y');
    UI.field.drive = { x: 0, y: 0, gait: 'careful' };
    steps(120);
  });
  await shot('dropped');
  const e = await ev(() => {
    const b = F.bodies[0],
      s = b.fall.p;
    return {
      drag: !!F.drag,
      far: Math.hypot((s.sl.x + s.hl.x) / 2 - b.x, (s.sl.z + s.hl.z) / 2 - b.y),
      up: Math.max(...Object.values(s).map(q => q.y - hAt(q.x, q.z))),
    };
  });
  check('and lies where it is let go', !e.drag && e.far < 4 && e.up < 2.5, JSON.stringify(e));
  // ---- The bow arm is held by the same code ----
  check(
    'arms stay on their bodies',
    await ev(() => people.every(q => !q.g.visible || !q.g.limbs || ['l', 'r'].every(k => isFinite(q.g.limbs[k].h.getWorldPosition(new THREE.Vector3()).x)))),
  );
  // ---- The map ----
  await ev(() => {
    G.known.traps = [
      { id: 1, x: G.camp.x + 200, y: G.camp.y, how: 'wire', goes: 0 },
      { id: 2, x: G.camp.x - 200, y: G.camp.y, how: 'timer', goes: G.t + 30 },
    ];
    leaveField();
    __ls.draw();
    __ls.drawTop();
  });
  await p.screenshot({ path: `${out}/map.jpg`, type: 'jpeg', quality: 88 });
  check('no errors in the page', !errs.length, errs.slice(0, 4).join('\n'));
  await b.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
