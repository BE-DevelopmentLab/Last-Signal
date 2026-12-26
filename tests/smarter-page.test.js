// The drone, the jamming and the calling hours in the real page. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/smarter';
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
  // ---- The drone, on foot ----
  await ev(() => {
    FIELD.anyTime = true;
    G.t = 11 * 60;
    G.en.alert = 60;
    for (const q of G.patrols) Object.assign(q, { x: 60, y: 60, path: [], mode: 'rest', until: 1e9, truck: false, dog: 0 });
    let q = null;
    for (let x = 2500; x < 7500 && !q; x += 60)
      for (let y = 2500; y < 7500 && !q; y += 60)
        if (
          [0, 100, 200, 300].every(d => openAbove({ x, y: y + d }) === 1 && openAbove({ x: x + d / 3, y: y + d }) === 1) &&
          riverD(x, y) > 150 &&
          !wetAt(x, y)
        )
          q = { x, y };
    window.q0 = q;
    const t = teamOf('BRAD');
    Object.assign(P('brad'), { weapon: 'rifle', ammo: 40 });
    Object.assign(t, { x: q.x, y: q.y, away: true });
    droneUp();
    Object.assign(G.drone, { x: q.x + 30, y: q.y + 330, at: { x: q.x + 30, y: q.y + 330 }, mode: 'go', air: 40, home: { x: q.x, y: q.y + 900 } });
    goWith(t);
    bePerson('brad');
    V.fyaw = Math.PI;
    V.fpitch = -0.3; // looking up, toward +y
    window.steps = n => {
      const paint = renderScene;
      renderScene = () => {};
      for (let i = 0; i < n && F.t; i++) {
        fStep(1 / 30);
        V.dt = 1 / 30;
        __ls.draw();
      }
      renderScene = paint;
    };
    steps(5);
  });
  const look = () =>
    ev(() => ({ seen: DV.g && DV.g.visible, y: DV.g && DV.g.position.y - hAt(G.drone.x, G.drone.y), text: $('fstat').textContent, up: V.fpitch }));
  await shot('drone-far');
  let o = await look();
  check('it is drawn, high over the field', o.seen && Math.abs(o.y - 150) < 3, JSON.stringify(o));
  check('and the line at the top says where', /A drone, to the south/.test(o.text));
  // close, through the scope of the rifle
  await ev(() => {
    const L = lead(),
      d = G.drone;
    Object.assign(d, { x: L.x + 6, y: L.y + 230, sure: { BRAD: 0.5 } });
    V.fyaw = Math.atan2(d.x - L.x, -(d.y - L.y));
    V.fpitch = -Math.atan2(hAt(d.x, d.y) + 150 - hAt(L.x, L.y) - 8, dist(d, L));
    steps(3);
  });
  await shot('drone-near');
  await ev(() => {
    V.ads = true;
    steps(40);
  });
  await shot('drone-scope');
  await ev(() => (V.ads = false));
  // ---- Found ----
  await ev(() => {
    droneFinds(G.drone, UI.field);
    steps(3);
  });
  await shot('drone-found');
  check('it says so when it has seen you', /The drone has seen you/.test((await look()).text));
  // ---- Shot down with the real sights ----
  const n = await ev(() => {
    const L = lead(),
      d = G.drone;
    let n = 0;
    const paint = renderScene;
    renderScene = () => {};
    d.sure = {};
    for (; n < 30 && G.drone; n++) {
      // the cross on it, as with the mouse
      for (let i = 0; i < 6; i++) {
        const o = cam3.position,
          to = new THREE.Vector3(d.x, hAt(d.x, d.y) + DRONE.high, d.y).sub(o),
          at = cam3.getWorldDirection(new THREE.Vector3());
        V.fyaw += Math.atan2(to.x, -to.z) - Math.atan2(at.x, -at.z);
        V.fpitch -= Math.asin(to.normalize().y) - Math.asin(at.y);
        V.dt = 0.03;
        __ls.draw();
      }
      fieldAim();
      L.cd = L.rel = 0;
      L.mag = 5;
      F.trigger = true;
      F.held = false;
      F.ads = true;
      fStep(0.01);
      F.trigger = false;
    }
    renderScene = paint;
    return G.fallen ? n : 0;
  });
  check('it can be shot down over the sights', n > 0, `${n} rounds`);
  await ev(() => steps(16));
  await shot('drone-falling');
  await ev(() => {
    steps(60);
    const L = lead(),
      w = G.fallen;
    delete G.patrols[0].fight;
    Object.assign(L, { x: w.x, y: w.y - 9 });
    Object.assign(UI.field, { x: L.x, y: L.y });
    V.fyaw = Math.PI;
    V.fpitch = 0.45;
    steps(3);
  });
  await shot('drone-wreck');
  check('the wreck lies there and can be taken apart', await ev(() => DV.down === 1 && fieldActs(UI.field).some(a => a[0] === 'do:wreck')));
  await ev(() => {
    fieldAct('do:wreck');
    steps(150);
  });
  check('for parts', await ev(() => UI.field.carry.parts > 0 && !G.fallen));
  // ---- Back at the map: what was reported, jamming, the radio room ----
  await ev(() => {
    leaveField();
    const c = G.camp;
    G.t += 5;
    G.camp.operator = 'emily';
    G.known.drone = { x: c.x + 900, y: c.y + 500, t: G.t - 10 };
    G.known.jam = { kind: 'area', x: c.x + 1500, y: c.y + 1200, r: JAM.guess, t: G.t, from: 1 };
    G.calls = [1, 2, 3, 4].map(d => ({ t: d * 1440 + 420, heard: true }));
    G.t = 5 * 1440;
    G.known.drone.t = G.known.jam.t = G.t - 10;
    Object.assign(V, { tx: c.x + 900, ty: c.y + 700, D: 5200 });
    V.dt = 0.01;
    __ls.draw();
  });
  await p.screenshot({ path: `${out}/map.jpg`, type: 'jpeg', quality: 88 });
  await ev(() => {
    const f = keyOf(G.key).freq;
    G.known.jam = { kind: 'channel', freq: f, t: G.t, from: G.t, home: 1 };
    showRoom(true);
    UI.tab = UI.focus = 'code';
    drawPane(true);
    drawDial();
  });
  await p.waitForTimeout(700);
  await p.screenshot({ path: `${out}/room.jpg`, type: 'jpeg', quality: 88 });
  fs.writeFileSync(`${out}/dial.png`, Buffer.from((await ev(() => dial.toDataURL())).split(',')[1], 'base64'));
  const pane = await ev(() => $('pane').textContent);
  check('the radio room says which channel is drowned', /They are drowning 14/.test(pane));
  check('and at which hour you usually call', /usually call at about 07:00/.test(pane), pane.slice(0, 200));
  check('no errors on the page', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
