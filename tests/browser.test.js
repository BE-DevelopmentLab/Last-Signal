// Opens the real page, plays through the main screens, saves screenshots to the folder given.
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
    p = await b.newPage({ viewport: { width: 1366, height: 768 } }),
    errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => {
    if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errs.push(m.text());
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
  await p.goto('http://localhost:' + srv.address().port + '/');
  await p.waitForFunction(() => window.__ls);
  const shot = async n => {
    await p.evaluate(() => {
      __ls.draw();
      __ls.drawTop();
      __ls.drawLog();
      __ls.drawLeft(true);
      if (__ls.UI.room) __ls.drawRoom(true);
    });
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 80 });
  };
  const ev = f => p.evaluate(f);
  await shot('1-title');
  await p.click('#tn');
  await shot('2-start');
  const at = (f, ...a) => p.evaluate(`(()=>{__ls.draw();const q=${f};return [q.x,q.y]})()`);
  const show = () =>
    ev(() => {
      __ls.drawLeft(true);
    });
  const cam = (id, D) => ev(`(()=>{const q=PLACE['${id}']||G.camp;__ls.V.tx=(q.x+G.camp.x)/2;__ls.V.ty=(q.y+G.camp.y)/2;__ls.V.D=${D};__ls.draw()})()`);
  // box-select everyone, then pick two by clicking and group them
  await p.mouse.move(500, 150);
  await p.mouse.down();
  await p.mouse.move(980, 700, { steps: 4 });
  await shot('3-box');
  await p.mouse.up();
  console.log('box', await ev(() => __ls.UI.sel.join()));
  await shot('3b-selected');
  let q = await at("onScreen(teamOf('EMILY'))");
  await p.mouse.click(q[0], q[1]);
  q = await at("onScreen(teamOf('BRAD'))");
  await p.keyboard.down('Shift');
  await p.mouse.click(q[0], q[1]);
  await p.keyboard.up('Shift');
  console.log('picked', await ev(() => __ls.UI.sel.join()));
  await p.click('[data-now=group]');
  console.log('group', await ev(() => teamOf('EMILY').people.join()));
  await p.click('[data-kit-open]');
  await p.click('.kslot[data-slot=radio]');
  await p.click('.kopen [data-k=frs]');
  await p.click('[data-kit-close]');
  await p.click('[data-how=hidden]');
  await cam('STORE', 3300);
  // two waypoints, then the menu on the store
  const c1 = await at('proj(G.camp.x+500,G.camp.y-250)'),
    c2 = await at('proj(G.camp.x+900,G.camp.y+200)'),
    st = await at('proj(PLACE.STORE.x,PLACE.STORE.y)');
  await p.keyboard.down('Shift');
  for (const c of [c1, c2]) await p.mouse.click(c[0], c[1], { button: 'right' });
  await p.keyboard.up('Shift');
  await p.mouse.move(st[0] - 40, st[1] - 60);
  await p.waitForTimeout(80);
  await shot('4-waypoints');
  await p.mouse.click(st[0], st[1], { button: 'right' });
  await shot('4b-menu');
  await p.click('#menu [data-o=scavenge]');
  console.log('orders', await ev(() => JSON.stringify(teamOf('EMILY').tasks)));
  // Amanda goes to Rice Creek alone; the operator leaves the tent and comes back
  await p.keyboard.press('4');
  console.log('key 4', await ev(() => __ls.UI.sel.join()));
  await cam('RICECREEK', 4600);
  q = await at('proj(PLACE.RICECREEK.x,PLACE.RICECREEK.y)');
  await p.mouse.click(q[0], q[1], { button: 'right' });
  await ev(() => {
    document.getElementById('mback').checked = false;
  });
  await p.click('#menu [data-o=meet]');
  await ev(() => {
    for (const x of G.patrols) {
      x.x = 7800;
      x.y = 100;
      x.path = [];
      x.mode = 'rest';
      x.until = x.out = 1e9; // really gone, so that orders cannot send them after Amanda
    }
    __ls.advance(240);
  });
  console.log('amanda', await ev(() => JSON.stringify([teamOf('AMANDA').obs.map(o => o.text), G.towns[2]])));
  await ev(() => {
    const n = teamOf('AMANDA');
    order(n, [{ kind: 'station', x: PLACE.RICECREEK.x, y: PLACE.RICECREEK.y }], { byRunner: 1 });
    __ls.advance(2880);
    order(n, [{ kind: 'recruit', x: PLACE.RICECREEK.x, y: PLACE.RICECREEK.y }, { kind: 'return' }], { byRunner: 1 });
    __ls.advance(300);
  });
  await cam('camp', 1100);
  await p.keyboard.press('4');
  await shot('5-volunteers');
  console.log('amanda group', await ev(() => names(teamOf('AMANDA')) + ' | food ' + G.camp.food));
  console.log(
    'empty tent',
    await ev(() => {
      const t = teamOf('RACHEL');
      order(t, { kind: 'move', x: t.x + 300, y: t.y });
      return [campRadio(), G.camp.operator];
    }),
  );
  await ev(() => {
    order(teamOf('RACHEL'), { kind: 'return' }, { byRunner: 1 });
    __ls.advance(60);
    G.camp.operator = 'rachel';
  });
  await ev(() => {
    __ls.UI.sel = [];
    __ls.UI.camp = true;
  });
  await cam('camp', 900);
  await shot('6-camp');
  await ev(() => {
    G.camp.scanner = true;
    G.camp.food = 50;
    for (const x of G.patrols) x.until = 0;
    __ls.advance(600);
  });
  await p.click('#bFlat');
  await p.click('#bMore');
  await p.click('#bReach');
  await shot('7-flat');
  await p.click('#bReach');
  await p.click('#bFlat');
  await p.click('#bRoom');
  await p.click('#bDesk');
  await shot('8-codes');
  await p.click('[data-a=rand]');
  await p.click('[data-a=make]');
  await p.click('[data-t=contacts]');
  await shot('9-contacts');
  const a = await p.$('[data-ask]');
  if (a) await a.click();
  await ev(() => {
    dispatch(PLACE.FARM, 200, 'search', 30);
    dispatch(PLACE.STORE, 200, 'search', 30);
    __ls.advance(20);
  });
  await p.click('[data-t=int]');
  await shot('10-intercepts');
  const ab = await p.$('[data-a=attack]');
  if (ab) {
    await ab.click();
    await ev(() => __ls.advance(130));
    await p.waitForTimeout(2500);
    await shot('11-solved');
  }
  await p.click('[data-t=code]');
  await p.fill('#mt', 'DEREK MOVE QUARRY');
  await p.click('[data-a=send]');
  await p.click('[data-a=test]');
  await p.waitForTimeout(3000);
  await shot('12-test');
  await p.click('#bLeave');
  await ev(() => {
    G.t = Math.floor(G.t / 1440) * 1440 + 21.5 * 60;
    __ls.V.D = 1300;
    __ls.V.tx = G.camp.x;
    __ls.V.ty = G.camp.y;
    __ls.V.pitch = 0.5;
  });
  await shot('13-night');
  await ev(() => {
    G.t = Math.floor(G.t / 1440) * 1440 + 15 * 60;
    __ls.V.D = 1500;
    __ls.V.tx = PLACE.FLAGPOND.x;
    __ls.V.ty = PLACE.FLAGPOND.y;
    __ls.V.pitch = 0.55;
  });
  await shot('14-harlow');
  await ev(() => {
    __ls.UI.speed = 1;
    Object.assign(G.goal, { contact: 1, res: 1, look: { FLAGPOND: { day: 1, night: 1 }, TRUCKSTOP: { day: 1, night: 1 } } });
    G.goal.watch.mins = GOALS.hours * 60;
    G.camp.food = 99;
  });
  await ev(() => {
    __ls.advance(200);
    __ls.UI.speed = 0;
    requestAnimationFrame = () => 0;
    __ls.frame(performance.now());
  });
  await shot('15-end');
  await p.setViewportSize({ width: 390, height: 780 });
  await p.reload();
  await p.waitForFunction(() => window.__ls);
  await shot('16-phone');
  await p.click('#tn');
  await shot('17-phone');
  console.log(
    await ev(() => {
      const t = performance.now();
      for (let i = 0; i < 5; i++) __ls.draw();
      return ren.info.render.triangles + ' triangles, ' + (((performance.now() - t) / 5) | 0) + ' ms/draw in software';
    }),
  );
  // the live loop, then save, reload and continue
  await p.close(); // two pages drawing at once are too much for a slow computer
  const p2 = await b.newPage({ viewport: { width: 1000, height: 600 } });
  p2.setDefaultTimeout(180000);
  p2.on('pageerror', e => errs.push('live ' + e.message));
  await p2.route('**/*', r => {
    const u = r.request().url();
    if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'text/javascript' });
    if (u.startsWith('http://localhost') || u.startsWith('blob:')) return r.continue();
    return r.abort();
  });
  await p2.goto('http://localhost:' + srv.address().port + '/');
  await p2.waitForSelector('#tn');
  await p2.click('#tn');
  await p2.evaluate(() => {
    const t = teamOf('DEREK');
    order(t, { kind: 'scavenge', x: PLACE.HAMSHACK.x, y: PLACE.HAMSHACK.y });
    order(t, { kind: 'return' }, { queue: true });
  });
  await p2.keyboard.press('Space');
  await p2.click('#speed [data-s="8"]');
  await p2.waitForTimeout(9000);
  const t1 = await p2.evaluate(() => [G.t, __ls.UI.speed]);
  await p2.reload();
  await p2.waitForSelector('#tc');
  await p2.click('#tc');
  const t2 = await p2.evaluate(() => [G.t, G.teams.length]);
  console.log('live time', t1, 'after reload', t2);
  if (Math.abs(t1[0] - t2[0]) > 60) errs.push('save did not hold');
  console.log('errors', errs);
  await b.close();
  srv.close();
  process.exit(errs.length ? 1 : 0);
})();
