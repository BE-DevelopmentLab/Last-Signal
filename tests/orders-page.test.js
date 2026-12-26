// Gives orders with the bar and the mouse in the real page, and checks a picked path is walked. node orders-page.test.js <folder>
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
      const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]);
      if (!fs.existsSync(f)) {
        r.writeHead(404);
        return r.end();
      }
      r.writeHead(200, { 'content-type': T[path.extname(f)] });
      r.end(fs.readFileSync(f));
    })
    .listen(0);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
    p = await b.newPage({ viewport: { width: 1366, height: 900 } }),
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
  await p.goto('http://localhost:' + srv.address().port + '/');
  await p.waitForFunction(() => window.__ls);
  await p.click('#tn');
  const ev = f => p.evaluate(f);
  const shot = async n => {
    await ev(() => {
      __ls.draw();
      __ls.drawTop();
      __ls.drawLog();
      __ls.drawLeft(true);
      if (__ls.UI.room) __ls.drawRoom(true);
    });
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 80 });
  };
  await ev(() => {
    for (const x of G.patrols) Object.assign(x, { out: 1e9, x: -9000, y: -9000 });
  });
  const cam = (x, y, D) => ev(`(()=>{Object.assign(__ls.V,{tx:${x},ty:${y},D:${D},yaw:0,pitch:1.2});__ls.draw()})()`);
  const at = f => ev(`(()=>{const q=proj(${f});return [q.x,q.y]})()`);
  const tasks = id => ev(`teamOf('${id}').tasks.map(k=>k.kind).join()`);
  await shot('o1-start');
  check('nobody picked, no order bar', await p.locator('#orders').isHidden());
  await p.click('[data-team=EMILY]');
  await shot('o2-picked');
  check('the bar shows who is picked', /Emily Marsh.*At the cabin/s.test(await p.textContent('#orders')));
  const clear = await ev(() => {
    const r = q => document.querySelector(q).getBoundingClientRect(),
      o = r('#orders');
    return o.left > r('#left').right && (o.right < r('#right').left || o.top > r('#right').bottom) && o.bottom <= innerHeight;
  });
  check('and covers neither side panel', clear);
  // press an order, then click the place
  await cam(3660, 2900, 3000);
  await p.click('[data-aim=scavenge]');
  let q = await at('PLACE.STORE.x+900,PLACE.STORE.y+700');
  await p.mouse.click(q[0], q[1]);
  check('a wrong place is refused, and the order still waits', (await tasks('EMILY')) === '' && (await ev(() => __ls.UI.aim)) === 'scavenge');
  await shot('o3-search');
  q = await at('PLACE.STORE.x,PLACE.STORE.y');
  await p.mouse.click(q[0], q[1]);
  check('search, then come home', (await tasks('EMILY')) === 'scavenge,return', await tasks('EMILY'));
  await p.click('[data-aim=scavenge]');
  await p.keyboard.press('Escape');
  check('Escape drops the order and keeps the person', await ev(() => !__ls.UI.aim && __ls.UI.sel[0] === 'EMILY'));
  // right-click sends them, and they stay there
  await p.click('[data-team=DEREK]');
  await cam(4000, 3600, 2600);
  const open = await ev(() => {
    for (let i = 0; i < 900; i++) {
      const s = { x: 400 + (i % 30) * 18, y: 200 + ((i / 30) | 0) * 12 },
        g = groundAt(s.x, s.y),
        c = g && spotAt(g);
      if (g && !wetAt(g.x, g.y) && !Object.values(c).some(Boolean) && !placeNear(g, 500)) return s;
    }
  });
  await p.mouse.click(open.x, open.y, { button: 'right' });
  check('right-click sends them', (await tasks('DEREK')) === 'move', await tasks('DEREK'));
  // Shift and right-click: the path goes where it was clicked
  await p.click('[data-team=BRAD]');
  const pts = await ev(() => {
    const c = G.camp,
      L = [
        { x: c.x + 700, y: c.y - 500 },
        { x: c.x + 1300, y: c.y + 100 },
        { x: c.x + 1500, y: c.y - 800 },
      ];
    Object.assign(__ls.V, { tx: c.x + 800, ty: c.y - 200, D: 3000 });
    __ls.draw();
    return L.map(q => ({ ...q, s: proj(q.x, q.y) }));
  });
  await p.keyboard.down('Shift');
  for (const w of pts) await p.mouse.click(w.s.x, w.s.y, { button: 'right' });
  await p.keyboard.up('Shift');
  await shot('o4-path');
  check('the bar counts the points', /Path of 3 points/.test(await p.textContent('#orders')));
  await p.click('[data-path=undo]');
  check('undo takes one back', await ev(() => __ls.UI.wp.length === 2));
  await p.mouse.click(pts[2].s.x, pts[2].s.y, { button: 'right', modifiers: [] });
  if (await p.locator('#menu').isVisible()) await p.click('#menu [data-o=move]');
  check('the last right-click sends them along it', (await tasks('BRAD')) === 'move,move,move', await tasks('BRAD'));
  const off = await ev(() => {
    const t = teamOf('BRAD'),
      L = [{ x: t.x, y: t.y }, ...t.tasks.map(k => ({ x: k.x, y: k.y }))],
      far = p =>
        Math.min(
          ...L.slice(1).map((b, i) => {
            const a = L[i],
              u = clamp(((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (dist(a, b) ** 2 || 1), 0, 1);
            return dist(p, { x: a.x + u * (b.x - a.x), y: a.y + u * (b.y - a.y) });
          }),
        );
    let worst = 0,
      i = 0;
    for (; i < 2000 && t.tasks.length; i++) {
      step(0.5);
      worst = Math.max(worst, far(t));
    }
    return [Math.round(worst), t.tasks.length];
  });
  check('and they keep to it', off[0] < 160 && off[1] === 0, off.join());
  // the same with the button, for a trackpad or a finger
  await p.click('[data-team=AMANDA]');
  await p.click('[data-aim=path]');
  await cam(pts[0].x, pts[1].y + 200, 3400);
  for (const w of pts.slice(0, 2)) {
    q = await at(`${w.x},${w.y}`);
    await p.mouse.click(q[0], q[1]);
  }
  await p.click('[data-path=send]');
  check('Pick a path works with the left button', (await tasks('AMANDA')) === 'move,move', await tasks('AMANDA'));
  // a path, then a job at the end of it
  await p.click('[data-team=RACHEL]');
  await p.click('[data-now=leave]'); // she has the radio, and goes nowhere until she leaves it
  await p.click('[data-aim=path]');
  q = await at(`${pts[0].x},${pts[0].y}`);
  await p.mouse.click(q[0], q[1]);
  await p.click('[data-aim=observe]');
  q = await at(`${pts[1].x},${pts[1].y}`);
  await p.mouse.click(q[0], q[1]);
  check('a path can end in a job', (await tasks('RACHEL')) === 'move,observe,return', await tasks('RACHEL'));
  // someone who is away: hold them, by radio
  await ev(() => {
    const t = teamOf('AMANDA');
    t.radio = 'ham';
    t.charge = 9;
    G.camp.operator = 'rachel';
  });
  await p.click('[data-team=AMANDA]');
  await shot('o5-away');
  await p.click('[data-now=halt]');
  check('hold here', /halt/.test(await tasks('AMANDA')) || (await tasks('AMANDA')) === '', await tasks('AMANDA'));
  // out of radio reach: the PACE plan, once game/pace.js is in, sends a runner by itself. Without it the notice offers one
  await ev(() => {
    const t = teamOf('AMANDA');
    t.radio = null;
    t.x += 900;
    heard(t, 'test');
    for (const id of ['EMILY', 'DEREK', 'BRAD', 'RACHEL']) {
      const q = teamOf(id);
      Object.assign(q, { x: G.camp.x, y: G.camp.y, away: false, tasks: [], path: [], hide: 0, hunt: null });
      heard(q, 'At camp');
    }
    pickTeams([t.id]);
    G.t += 10; // the screen works out the reach again
    drawLeft(true);
  });
  const pace = await ev(() => typeof paceOrder === 'function');
  await p.click('[data-now=return]');
  const said = await p.textContent('#toast');
  await shot('o5b-cut-off');
  check(
    'out of reach, the notice says what happens to the order',
    pace ? /running the order|waits until/.test(said) : /no radio.*Send a runner/s.test(said),
    said,
  );
  if (pace) {
    await p.click('[data-pace=phone]');
    await shot('o5c-phone');
    check('the phone button calls them and stops the clock', await ev(() => G.en.phones.length === 1 && __ls.UI.speed === 0), await p.textContent('#toast'));
  }
  await ev(() => {
    teamOf('AMANDA').radio = 'ham';
  });
  // Other shows everything
  await p.click('[data-aim=menu]');
  q = await at(`${pts[0].x},${pts[0].y}`);
  await p.mouse.click(q[0], q[1]);
  await shot('o6-other');
  check('Other lists the rare orders', await p.locator('#menu [data-o=rally]').isVisible());
  await p.click('#menu [data-o=rally]');
  check('a rally point', await ev(() => !!teamOf('AMANDA').rally));
  await p.click('[data-camp]');
  await shot('o7-camp');
  await p.click('#bLog');
  await p.click('[data-obj=contact]');
  await shot('o8-news');
  check('a click opens an objective', /Meet them in person/.test(await p.textContent('#goal')));
  await p.setViewportSize({ width: 1000, height: 700 });
  await p.click('[data-team=AMANDA]');
  await p.click('[data-kit-open]');
  await shot('o9-small');
  await p.setViewportSize({ width: 390, height: 780 });
  await shot('o9-phone-kit');
  await p.click('[data-kit-close]');
  await shot('o10-phone');
  await p.click('#bMore');
  await shot('o11-phone-more');
  console.log('errors', errs);
  await b.close();
  srv.close();
  process.exit(errs.length ? 1 : 0);
})();
