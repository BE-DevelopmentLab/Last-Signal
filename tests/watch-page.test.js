// The demo (?demo): everything true is shown, the enemy does what it would have done unwatched, and the normal game shows none of it.
// node watch-page.test.js <folder>
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/shots';
fs.mkdirSync(out, { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
(async () => {
  const srv = http
    .createServer((q, r) => {
      const u = q.url.split('?')[0],
        f = path.join(root, u === '/' ? 'index.html' : u);
      if (!fs.existsSync(f)) {
        r.writeHead(404);
        return r.end();
      }
      r.writeHead(200, { 'content-type': T[path.extname(f)] });
      r.end(fs.readFileSync(f));
    })
    .listen(0);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
    cx = await b.newContext({ viewport: { width: 1440, height: 900 } }), // one context, so that both games share their saves
    p = await cx.newPage(),
    errs = [];
  const check = (name, ok, note = '') => {
    if (!ok) errs.push(name);
    console.log(ok ? 'ok  ' : 'FAIL', name, note);
  };
  p.on('pageerror', e => (errs.push(e.message), console.log(e.stack)));
  await p.route('**/*', r => {
    const u = r.request().url();
    if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'text/javascript' });
    if (u.startsWith('http://localhost') || u.startsWith('blob:')) return r.continue();
    return r.abort();
  });
  await p.addInitScript(() => {
    window.__still = true;
  });
  const ev = (f, a) => p.evaluate(f, a);
  const shot = async n => {
    await ev(() => {
      __ls.draw();
      __ls.drawTop();
      __ls.drawLog();
      drawWatch(true);
      __ls.drawLeft(true);
      if (UI.field) fieldHud();
    });
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 80 });
  };
  const open = async q => {
    await p.goto('http://localhost:' + srv.address().port + '/' + q, { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__ls && document.querySelector('#tn'), null, { timeout: 90000 });
  };
  // the same game for two days, drawn now and then, with a group sent past the truck stop to stir things up
  const play = () =>
    ev(() => {
      newGame(77);
      const paint = ren.render;
      ren.render = () => {}; // everything but the painting itself, which is slow without a graphics card
      const t = teamOf('EMILY');
      order(t, [{ kind: 'move', x: 3700, y: 8400, how: 'fast' }, { kind: 'return' }], { face: true });
      for (let i = 0; i < 48; i++) {
        advance(60);
        draw();
        drawWatch();
      }
      ren.render = paint;
      return JSON.stringify([G.t, G.rs, G.over, G.patrols, G.law, G.truth, G.teams.map(q => [q.id, q.x, q.y]), G.known.enemy]);
    });
  // how many labels the map writes, by what they say
  const words = () =>
    ev(() => {
      const L = [],
        f = octx.fillText;
      octx.fillText = (s, x, y) => L.push(String(s));
      draw();
      octx.fillText = f;
      return L;
    });

  await open('?plain'); // the light models are enough for this part
  await p.click('#tn');
  check('the normal game has no demo panel', await p.locator('#watch').isHidden());
  await ev(() => Object.assign(V, { tx: 5000, ty: 5000, D: 11000 }));
  let w = await words();
  check('and shows no patrol', !w.some(s => /JADE|IRON|PINE|OPAL|guards/.test(s)));
  await ev(() => save());
  const normal = await play();
  await open('?demo&plain');
  const demo = await play();
  check('the enemy does the same whether it is watched or not', normal === demo);
  await open('?demo');
  await shot('w1-title');
  check('the demo says what it is', /whole map is shown/.test(await p.textContent('#titleCard')));
  check('it does not pick up the normal save', await p.locator('#tc').isHidden());
  await p.click('#tn');
  await shot('w1b-start');
  await ev(() => {
    newGame(5);
    // the first map has one patrol that walks; two more, to have several to look at
    G.patrols.splice(1, 0, ...['IRON', 'PINE'].map((id, i) => ({ ...G.patrols[0], id, x: G.posts[i].x, y: G.posts[i].y, path: [], beat: undefined })));
    resetUI();
    Object.assign(V, { tx: 5000, ty: 5000, D: 9500, pitch: 1.1, yaw: 0 });
    order(teamOf('DEREK'), [{ kind: 'move', x: 3700, y: 4300, how: 'fast' }], { face: true });
    advance(60);
  });
  w = await words();
  check('every patrol is on the map', await ev(L => G.patrols.every(q => L.some(s => s.startsWith(q.id))), w));
  check('and both posts', w.filter(s => /^Listening post/.test(s)).length === 2);
  await shot('w2-map');
  check('your people are drawn where they are', await ev(() => dist(showPos(teamOf('DEREK')), teamOf('DEREK')) < 1));
  // a chase, an order and a raid
  await ev(() => {
    const t = teamOf('DEREK'),
      q = G.patrols[0];
    Object.assign(q, { x: t.x + 260, y: t.y, path: [] });
    startHunt(q, t);
    dispatch({ x: 5600, y: 5700 }, 400, 'search', 30);
    advance(3);
    Object.assign(V, { tx: t.x, ty: t.y, D: 2600 });
  });
  await shot('w3-chase');
  check('the panel tells of the chase', /JADE: chasing DEREK/.test(await p.textContent('#watch')), await ev(() => G.patrols[0].mode));
  check('and of the order', /ordered to search near/.test(await p.textContent('#watch')));
  // staying with a patrol
  await p.click('[data-f=OPAL]');
  await ev(() => {
    for (let i = 0; i < 80; i++) {
      advance(0.5);
      watchCam(0.1);
    }
  });
  check(
    'the view stays with a patrol',
    await ev(
      () =>
        dist(
          { x: V.tx, y: V.ty },
          G.patrols.find(q => q.id === 'OPAL'),
        ) < 60,
    ),
  );
  await shot('w4-follow');
  await ev(() => pan(30, 0));
  check('until you move it', await ev(() => !WATCH.follow));
  await ev(() => draw());
  const q = await ev(() => {
    const o = G.patrols.find(k => k.id === 'OPAL'),
      s = proj(o.x, o.y, 10);
    return [s.x, s.y];
  });
  await p.mouse.click(q[0], q[1]);
  check('a click on a patrol does the same', (await ev(() => WATCH.follow)) === 'OPAL');
  await ev(() => $('bFlat').click());
  await shot('w5-flat');
  await ev(() => $('bFlat').click());
  // the normal map, for comparison
  await p.click('[data-w=show]');
  w = await words();
  check('hiding it leaves only what your people know', !w.some(s => /guards|OPAL/.test(s)));
  await shot('w6-hidden');
  await p.click('[data-w=show]');
  // on foot
  await ev(() => {
    const t = teamOf('DEREK'),
      o = G.patrols[1];
    Object.assign(G.patrols[0], { x: 9000, y: 9000, mode: 'rest', path: [], hunt: null, until: G.t + 500 });
    Object.assign(t, { tasks: [], path: [], hide: 0, hunt: null, radio: 'ham', charge: 9 });
    Object.assign(o, { x: t.x + 330, y: t.y + 60, mode: 'rest', until: G.t + 500, path: [], order: null });
    G.t = 1440 * 3 + 720;
    Object.assign(G.patrols[2], { x: t.x - 1050, y: t.y + 100, mode: 'rest', until: G.t + 500, path: [], order: null });
    o.until = G.t + 500;
    heard(t, 'here');
    pickTeams([t.id]);
    FIELD.anyTime = true;
    goWith(t);
    Object.assign(V, { fD: 300, sD: 300 });
  });
  w = await words();
  check(
    'on foot, a patrol out of sight is named',
    (await ev(() => !!UI.field)) && w.some(s => /^PINE.*unseen/.test(s)),
    w.filter(s => / m$/.test(s)).join(' | '),
  );
  await shot('w7-foot');
  await ev(() => leaveField());
  await p.setViewportSize({ width: 390, height: 780 });
  await ev(() => document.body.classList.add('news'));
  await shot('w8-phone');
  console.log('errors', errs);
  await b.close();
  srv.close();
  process.exit(errs.length ? 1 : 0);
})();
