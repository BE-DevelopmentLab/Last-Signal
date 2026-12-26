// Opens a written report in the radio tent, in the real page. node reports-page.test.js <folder>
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
  await ev(() => {
    G.camp.food = 50;
    G.stock.STORE = { food: 3 };
    const t = teamOf('RACHEL');
    t.policy = 'silent';
    order(t, [{ kind: 'scavenge', x: PLACE.STORE.x, y: PLACE.STORE.y, how: 'careful' }, { kind: 'return' }]);
    for (let i = 0; i < 2000 && !G.trips.length; i++) step(0.5);
  });
  await shot('w1-message');
  check('one line in the messages', /RACHEL is back/.test(await p.textContent('#log')));
  await p.locator('#log button', { hasText: 'RACHEL is back' }).click();
  await shot('w2-report');
  const pane = await p.textContent('#pane');
  check(
    'it opens the report in the radio room',
    /Written reports/.test(pane) && /Searched Country Store/.test(pane) && /Back at the cabin with/.test(pane),
    pane.slice(0, 400),
  );
  await p.click('#pane [data-trip]');
  check('it folds away', !/Searched Country Store/.test(await p.textContent('#pane')));
  console.log(errs.length ? errs.length + ' failed' : 'all good');
  await b.close();
  srv.close();
  process.exit(errs.length ? 1 : 0);
})();
