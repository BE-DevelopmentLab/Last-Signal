// Plays the radio room's newer parts in the real page: key list, safe word, a call, crossed bearings, a decoy. node radioroom.test.js <folder>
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
  p.on('pageerror', e => errs.push(e.message));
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
    for (const x of G.patrols) Object.assign(x, { mode: 'rest', until: 1e9 });
    Object.assign(G.camp, { food: 500, batt: 90, scanner: true });
    G.camp.radios.ham = 1;
  });
  // two keys on the list and a safe word
  await p.click('#bRoom');
  await p.click('#bDesk');
  for (const n of ['Tuesday', 'Wednesday']) {
    await p.click('[data-a=rand]');
    await p.fill('#nn', n);
    await p.click('[data-a=later]');
  }
  await p.fill('#sw', 'bramble');
  await p.click('[data-a=safe]');
  check('key list and safe word', await ev(() => G.sched.length === 2 && G.key === 1 && G.safe === 'BRAMBLE'));
  await p.click('[data-unsched="1"]');
  check('a key can be taken off', await ev(() => G.sched.length === 1));
  await p.fill('#mt', 'DEREK MOVE QUARRY');
  check('the cost is shown before sending', /on the air/.test(await ev(() => document.getElementById('mprev').textContent)));
  await shot('r1-codes');
  // Rachel listens from the east while the tent listens too, and Emily is caught
  await p.click('#bLeave');
  await ev(() => {
    __ls.advance(1);
    const s = teamOf('RACHEL');
    giveRadio(s, 'ham');
    G.camp.decoys = 1;
    pack(s, 'decoy', true);
    // someone listens from a spot that hears the post well, a good angle away from the camp
    const lp = G.posts[0],
      c0 = Math.atan2(G.camp.y - lp.y, G.camp.x - lp.x),
      at = q => ({ x: lp.x + Math.cos(q) * 1700, y: lp.y + Math.sin(q) * 1700 }),
      spot = at(
        [...Array(36)]
          .map((_, k) => (k * Math.PI) / 18)
          .filter(q => Math.abs(Math.sin(q - c0)) > 0.6)
          .sort((a, b) => pathLoss(at(a), 1.6, lp, 9, 146) - pathLoss(at(b), 1.6, lp, 9, 146))[0],
      );
    G.posts[1].down = 1e9;
    Object.assign(s, spot);
    order(s, { kind: 'listen', x: s.x, y: s.y }, { byRunner: true });
    const r = teamOf('EMILY');
    order(r, { kind: 'move', x: 4000, y: 3000 });
    Object.assign(r, { x: 4000, y: 3000 });
    drop(r, P('emily'), 'captured');
    endGroup(r);
    log('bad', 'EMILY has not come back on the air.', r.rep);
    G.posts[1].down = 0;
    __ls.advance(3);
    const T = G.camp;
    for (let i = 0; i < 4; i++) {
      const src = G.posts[1];
      src.down = 1e9;
      enemyTalk('JADE PATROL PASSING STORE NOTHING SEEN', PLACE.STORE, 'JADE');
      src.down = 0;
    }
    __ls.advance(360);
    Object.assign(s, { x: T.x, y: T.y, tasks: [], path: [] });
    __ls.advance(6);
  });
  check(
    'bearings cross on the wall map',
    await ev(() => crossings().length > 0),
    await ev(() => JSON.stringify(crossings().map(c => [c.label, Math.round(c.r), c.n]))),
  );
  // leaning in to the wall map: the wheel zooms round the pointer, dragging moves it, and the sheet in the tent stays whole
  const inRoom = await ev(() => UI.room);
  await ev(() => {
    if (UI.room) showRoom(false);
    UI.all = false;
    showRoom(true);
    focusTent('map');
  });
  await shot('r3-map');
  const box = await p.locator('#wall').boundingBox(),
    view = () => ev(() => ({ ...WV })),
    sheet = await ev(() => wallSheet.toDataURL().length);
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const v0 = await view();
  for (let i = 0; i < 6; i++) await p.mouse.wheel(0, -120);
  await p.waitForFunction(() => WV.z > 3 && nearIs(WV));
  const v1 = await view();
  check('the wheel zooms in on the wall map', v1.z > 3 && Math.hypot(v1.x - v0.x, v1.y - v0.y) < 60, JSON.stringify(v1));
  await p.mouse.down();
  await p.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2 + 60, { steps: 4 });
  await p.mouse.up();
  const v2 = await view();
  check('dragging moves it', v2.x < v1.x - 100 && v2.y < v1.y - 50 && v2.z === v1.z, JSON.stringify(v2));
  await ev(() => {
    WV.z = 4;
    WV.x = G.camp.x + 300;
    WV.y = G.camp.y;
    wallMove(0, 0);
  });
  await p.waitForFunction(() => nearIs(WV));
  await shot('r3-map-near');
  await p.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.1);
  for (let i = 0; i < 30; i++) await p.mouse.wheel(0, 120);
  const v3 = await view();
  check('it stops at the whole valley', v3.z === 1 && Math.abs(v3.x - v0.x) < 1 && Math.abs(v3.y - v0.y) < 1, JSON.stringify(v3));
  await p.click('#wIn');
  check('the buttons work too', (await view()).z > 1.5 && !(await p.isDisabled('#wAll')));
  await p.click('#wAll');
  check('and back out', (await view()).z === 1 && (await p.isDisabled('#wOut')));
  check('the sheet on the tent wall is not zoomed', (await ev(() => wallSheet.toDataURL().length)) === sheet);
  if (!inRoom) await p.click('#bLeave');
  // Emily calls
  await ev(() => {
    const r = P('emily');
    for (let i = 0; i < 40 && !G.call; i++) {
      r.real = 1;
      r.call = G.t;
      __ls.advance(100);
    }
  });
  await p.click('#bRoom');
  await p.click('#bDesk').catch(() => 0);
  await p.click('[data-t=contacts]');
  check('the call shows', !!(await p.$('[data-call=meet]')));
  await shot('r2-call');
  await p.click('[data-call=safe]');
  await ev(() => __ls.advance(8));
  await shot('r3-safeword');
  check('the safe word comes back', await ev(() => /BRAMBLE/.test(G.call.heard)));
  await p.selectOption('#cp', 'SAWMILL');
  await p.click('[data-call=meet]');
  check('Emily is out there again', await ev(() => !!teamOf('EMILY') && !G.call));
  await p.click('#bLeave');
  // the decoy, from the menu on the map
  await ev(() => {
    __ls.UI.sel = ['RACHEL'];
    const q = { x: G.camp.x + 700, y: G.camp.y - 200 };
    __ls.V.tx = q.x;
    __ls.V.ty = q.y;
    __ls.V.D = 2600;
    __ls.draw();
    const s = proj(q.x, q.y);
    openMenu(s.x, s.y, q);
  });
  await p.click('#menu [data-more]');
  await p.waitForSelector('#menu [data-o=listen]');
  await shot('r4-menu');
  await p.click('#menu [data-o=decoy]');
  await ev(() => __ls.advance(200));
  check('the decoy is out', await ev(() => G.decoys.length === 1 && G.known.reps.some(r => r.decoy)));
  await p.click('#bFlat');
  await shot('r5-map');
  await p.click('#bFlat');
  await p.setViewportSize({ width: 390, height: 780 });
  await p.click('#bRoom');
  await shot('r6-phone');
  console.log('errors', errs);
  await b.close();
  srv.close();
  process.exit(errs.length ? 1 : 0);
})();
