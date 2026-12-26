// Plays the five objectives through the real menus, and saves screenshots to the folder given.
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
  let bad = 0;
  const check = (name, ok, note = '') => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, note);
  };
  await p.click('#tn');
  await ev(() => {
    __ls.UI.speed = 0;
    for (const x of G.patrols) Object.assign(x, { out: 1e9, x: -9000, y: -9000 });
    G.camp.food = 60;
    G.camp.batt = 30;
    G.camp.reps = 1;
    G.camp.radios.ham = 1;
  });
  await shot('g1-start');
  check('five objectives are listed', (await p.$$('.obj')).length === 5);
  // Right-click a spot and choose from the menu
  const menu = async (who, spot, choice, D = 1500) => {
    const q = await p.evaluate(
      ([who, spot, D]) => {
        const at = eval(spot);
        Object.assign(__ls.V, { tx: at.x, ty: at.y, D });
        __ls.UI.sel = [who];
        __ls.UI.camp = false;
        __ls.drawLeft(true);
        __ls.draw();
        const s = proj(at.x, at.y);
        return [s.x, s.y];
      },
      [who, spot, D],
    );
    await p.mouse.click(q[0], q[1], { button: 'right' });
    await shot('menu-' + choice);
    await p.click(`#menu [data-o=${choice}]`);
  };
  const done = i => p.evaluate(i => goalList()[i].done, i),
    morning = () => ev(() => (G.t = Math.ceil(G.t / 1440) * 1440 + 480));
  await menu('EMILY', 'PLACE.FLAGPOND', 'meet');
  await ev(() => __ls.advance(700));
  check('contact is made', await done(0));
  for (let i = 0; i < 8 && !(await ev(() => !!G.goal.cell && G.goal.marks.length > 0)); i++) {
    await morning();
    await menu('EMILY', 'PLACE.FLAGPOND', 'signs');
    await ev(() => __ls.advance(800));
  }
  check('a place to meet is on the map', await ev(() => !!G.goal.cell && G.goal.marks.length > 0), await ev(() => G.goal.marks.join()));
  await ev(() => Object.assign(__ls.V, { tx: G.goal.cell.x, ty: G.goal.cell.y, D: 900 }));
  await shot('g2-signs');
  await menu('EMILY', 'G.goal.cell', 'cell', 700);
  await ev(() => __ls.advance(2000));
  check('the resistance is found', await done(1));
  await p.click('#bFlat');
  await shot('g3-flat');
  await p.click('#bFlat');
  await morning();
  await ev(() => {
    giveRadio(teamOf('EMILY'), 'ham');
    pack(teamOf('DEREK'), 'rep', true);
  });
  await menu('DEREK', 'PLACE.GAPHILL', 'repeater');
  await menu('EMILY', 'PLACE.LOOKOUT', 'overwatch');
  check('the watcher packs for a long stay', await ev(() => P('emily').pack.food >= GOALS.pack.food));
  await ev(() => __ls.advance(1100));
  check('check-ins count', await ev(() => G.goal.watch.mins > 300), await ev(() => goalList()[4].note));
  await ev(() => Object.assign(__ls.V, { tx: PLACE.LOOKOUT.x + 250, ty: PLACE.LOOKOUT.y, D: 1500 }));
  await shot('g4-watch');
  await ev(() => goWith(teamOf('EMILY')));
  await shot('g5-hide-on-foot');
  await ev(() => leaveField());
  await menu('DEREK', 'G.known.reps[0]', 'battery', 700);
  check('no errors on the page', !errs.length, errs.join(' | '));
  await b.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
