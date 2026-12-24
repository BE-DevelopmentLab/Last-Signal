// Someone taken by the enemy, in the real page: the list, the map, the order, cutting them loose on foot, and the end of the 48 hours. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/captive';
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
  await p.goto('http://localhost:' + srv.address().port + '/');
  await p
    .waitForFunction(() => window.__ls && typeof FG !== 'undefined' && FG, null, { timeout: 15000 })
    .catch(e => {
      console.log(errs);
      throw e;
    });
  const ev = f => p.evaluate(f);
  // nobody of yours stays hurt unless a check wants it. Who wins is checked in raid.test.js
  const run = s =>
    ev(
      `(()=>{for(let i=0;i<${Math.round(s * 30)};i++){if(!UI.field)break;for(const m of F.men){m.hp=100;m.down=0}fieldKeys(1/30);fieldTick(1/30);if(UI.field)advance(1/30*fieldRate())}})()`,
    );
  const shot = async n => {
    await ev(() => {
      __ls.draw();
      if (UI.field) {
        V.fx3 = 9e4;
        __ls.draw();
        fieldHud();
      }
      __ls.drawTop();
      __ls.drawLog();
      if (UI.room) __ls.drawRoom(true);
      __ls.draw();
      document.getElementById('toast').textContent = '';
    });
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 82 });
  };
  let bad = 0;
  const check = (name, ok, more = '') => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, more);
  };
  await ev(() => {
    newGame(21);
    resetUI();
    hideTitle();
    UI.ended = false;
    setSpeed(1);
    ONAIR.escape = 0;
    for (const q of G.patrols) Object.assign(q, { out: 1e9, x: -9000, y: -9000, path: [] });
    group([teamOf('EMILY'), teamOf('BRAD')]);
    const t = G.teams.find(q => q.people.includes('emily'));
    G.t = 9 * 60;
    Object.assign(t, { x: G.camp.x + 700, y: G.camp.y, away: true });
    drop(t, P('emily'), 'captured');
    endGroup(t); // the group takes the name of whoever is left
    deliver(t);
    Object.assign(t, { x: G.camp.x, y: G.camp.y });
    G.camp.freq = 146.52;
    drawLeft(true);
  });
  const left = () => p.textContent('#left');
  check('the list says how long is left', /Emily.*captured, 48 h left\. We do not know where/.test(await left()));
  await ev(() => {
    pickTeams(['BRAD']);
    drawLeft(true);
  });
  check('no Rescue button while nobody knows where', !(await p.$('[data-aim=rescue]')));
  await ev(() => {
    const c = P('emily').cap;
    G.t = c.there;
    advance(1);
    knowTaken(P('emily'), siteOf(c.site));
    drawLeft(true);
  });
  check('then where', /Held at the /.test(await left()));
  check('and the order bar has Rescue', !!(await p.$('[data-aim=rescue]')));
  await ev(() => {
    const k = G.known.taken.emily.at;
    V.tx = k.x;
    V.ty = k.y;
    V.D = 900;
  });
  await shot('held-on-the-map');
  await p.click('[data-aim=rescue]');
  await ev(() => {
    __ls.draw();
    const q = proj(G.known.taken.emily.at.x, G.known.taken.emily.at.y, 0);
    aimAt(q.x, q.y);
  });
  check(
    'a click on the place gives the order',
    await ev(() => teamOf('BRAD').tasks[0] && teamOf('BRAD').tasks[0].kind === 'rescue'),
    await ev(() => $('toast').textContent),
  );
  await ev(() => {
    const s = siteOf(P('emily').cap.site),
      t = teamOf('BRAD'),
      c = { x: s.x, y: s.y };
    s.guards = 0;
    G.t = 1440 + 13 * 60;
    Object.assign(t, { x: c.x + 50, y: c.y + 40, tasks: [], path: [], away: true, radio: 'ham' });
    FIELD.anyTime = true;
    goWith(t);
  });
  check('on foot', await ev(() => !!UI.field));
  await run(1);
  check('Emily is there', await ev(() => F.tied.length === 1 && F.tied[0].seen));
  await ev(() => {
    const c = F.tied[0],
      m = lead();
    let a = 0;
    while (a < 6.3 && inWall(c.x + Math.sin(a) * 8, c.y + Math.cos(a) * 8, 3)) a += 0.4;
    Object.assign(m, { x: c.x + Math.sin(a) * 8, y: c.y + Math.cos(a) * 8 });
    V.fyaw = Math.atan2(c.x - m.x, -(c.y - m.y));
    fieldHud();
  });
  await run(0.3);
  await shot('tied-up');
  check('the button says so', /Cut Emily .* loose \(E\)/.test(await p.textContent('#facts')));
  await p.keyboard.press('e');
  await run(5);
  check('loose, and in the group', await ev(() => P('emily').st === 'ok' && F.men.length === 2));
  await shot('loose');
  await ev(() => leaveField(''));
  check('off the list', !/captured/.test(await left()) && (await ev(() => (drawLeft(true), !G.known.taken.emily))));
  // nobody comes in time
  await ev(() => {
    const t = teamOf('BRAD') || G.teams.find(q => q.people.includes('brad'));
    drop(t, P('emily'), 'captured');
    deliver(t);
    P('emily').cap.until = G.t + 1;
    P('emily').cap.there = G.t;
    advance(3);
    drawLeft(true);
    drawLog();
  });
  check('lost, and the list says so', /Emily[^:]*: lost/.test(await left()), (await left()).match(/Emily.{0,60}/));
  check('the reports say what is coming', /A large force will go to/.test(await p.textContent('body')));
  await shot('lost');
  check('no errors on the page', !errs.length, errs.slice(0, 3).join(' | '));
  console.log(bad ? bad + ' failed' : 'all good');
  await b.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
