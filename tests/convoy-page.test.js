// The convoy in the real page: on the road, stopped by an ambush, and its trucks left behind. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/convoy';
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
  const steps = (n, map) =>
    ev(
      ([n, map]) => {
        const paint = renderScene;
        renderScene = () => {};
        for (let i = 0; i < n && F.t; i++) {
          if (map) step((1 / 30) * (FIELD.walk / TUNE.walk));
          fStep(1 / 30);
          V.dt = 1 / 30;
          __ls.draw();
        }
        renderScene = paint;
      },
      [n, map],
    );
  await p.click('#tn');
  await ev(() => {
    FIELD.anyTime = true;
    for (const q of G.patrols) if (!q.convoy) Object.assign(q, { out: 1e9, x: -9000, y: -9000, path: [] });
    const c = theConvoy();
    while (!(c.ride && c.leg === 'out' && dist(c, PLACE.TRUCKSTOP) > 2600)) step(0.5);
    // somewhere open beside the road ahead
    let q = null;
    for (const o of c.path) if (!q && dist(o, c) > 420 && woodAt(o.x + 90, o.y) < 0.35) q = o;
    q = q || c.path.find(o => dist(o, c) > 420);
    const t = teamOf('BRAD');
    Object.assign(P('brad'), { weapon: 'rifle', ammo: 40 });
    Object.assign(t, { x: q.x + 95, y: q.y, away: true });
    goWith(t);
    bePerson('brad');
    window.look = o => {
      const L = lead();
      V.fyaw = Math.atan2(o.x - L.x, -(o.y - L.y));
      V.fpitch = 0.05;
    };
    look(c);
  });
  await steps(10, true);
  // until it is close
  for (let i = 0; i < 60 && (await ev(() => theConvoy().ride && dist(theConvoy(), lead()) > 210)); i++) await steps(6, true);
  await ev(() => look(theConvoy()));
  await steps(1, true);
  let o = await ev(() => ({
    n: convoyTrucks(theConvoy()).length,
    far: Math.round(dist(theConvoy(), lead())),
    seen: convoyTrucks(theConvoy()).filter(q => truckPool[q.id] && truckPool[q.id].o.visible).length,
    foes: F.foes.length,
    ride: theConvoy().ride,
    road: convoyTrucks(theConvoy()).every(q => roadNear(q, 12)),
  }));
  check('two trucks come along the road', o.n === 2 && o.seen === 2 && o.road && o.ride && !o.foes, JSON.stringify(o));
  await shot('convoy-road');
  const jumps = await ev(() => {
    // no truck may jump while it drives
    let most = 0;
    for (let i = 0; i < 30 && theConvoy().ride; i++) {
      const was = convoyTrucks(theConvoy()).map(q => [q.x, q.y]);
      step((1 / 30) * (FIELD.walk / TUNE.walk));
      fStep(1 / 30);
      convoyTrucks(theConvoy()).forEach((q, k) => was[k] && (most = Math.max(most, Math.hypot(q.x - was[k][0], q.y - was[k][1]))));
    }
    return most;
  });
  check('they roll and do not jump', jumps > 0.5 && jumps < 8, jumps.toFixed(1) + ' at most in a thirtieth of a second');
  const n = await ev(() => {
    const c = theConvoy(),
      n = c.n;
    noise(lead(), 'rifle');
    fStep(1 / 30);
    look(convoyTrucks(c)[0]);
    return n;
  });
  await steps(45);
  o = await ev(() => ({
    men: F.foes.filter(f => !f.dead).length,
    ride: theConvoy().ride,
    fight: !!theConvoy().fight,
    trucks: convoyTrucks(theConvoy()).length,
  }));
  check('a shot stops them, and all of them get out', !o.ride && o.fight && o.men === n && o.trucks === 2, `${JSON.stringify(o)} of ${n}`);
  await shot('convoy-fight');
  await ev(() => {
    const c = theConvoy();
    for (const f of F.foes.slice()) if (f.p === c.id) killFoe(f);
    for (const m of F.men) Object.assign(m, { hp: 100, down: 0, bleed: 0 });
  });
  await steps(5);
  o = await ev(() => ({ out: theConvoy().out - G.t, free: G.trucks.filter(q => !q.owner).length, cargo: G.trucks.map(q => q.cargo.food) }));
  check('when none are left the trucks are yours, and no new ones come for a week', o.free === 2 && o.out > 10000, JSON.stringify(o));
  // on the map
  await ev(() => {
    newGame(9);
    resetUI();
    const c = theConvoy();
    while (!(c.ride && dist(c, PLACE.TRUCKSTOP) > 2600)) step(0.5);
    const t = teamOf('DEREK');
    Object.assign(t, { x: c.x + 120, y: c.y, tasks: [] });
    G.known.enemy[c.id] = { x: c.x, y: c.y, n: c.n, t: G.t, src: 'DEREK', doing: doing(c) };
    if (UI.field) leaveField();
    Object.assign(V, { tx: c.x, ty: c.y, D: 4200 });
  });
  await ev(() => __ls.draw());
  await p.screenshot({ path: `${out}/convoy-map.jpg`, type: 'jpeg', quality: 88 });
  check('no errors in the page', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
