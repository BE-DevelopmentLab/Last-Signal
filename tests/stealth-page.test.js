// Hides, is noticed, is chased and files a report in the real page, and saves screenshots to the folder given.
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
  const foot = async n => {
    await ev(() => {
      __ls.draw();
      V.fx3 = 9e4;
      __ls.draw();
      fieldHud();
      __ls.drawTop();
      __ls.drawLog();
      __ls.draw();
      document.getElementById('toast').textContent = '';
    });
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 82 });
  };
  const run = s =>
    p.evaluate(
      n => {
        for (let i = 0; i < n && UI.field; i++) {
          fieldKeys(1 / 30);
          fieldTick(1 / 30);
          if (UI.field) advance((1 / 30) * fieldRate());
        }
      },
      Math.round(s * 30),
    );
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
    G.t = 11 * 60;
  });
  const seen = () => ev(() => +/about (\d+) m/.exec(document.getElementById('fseen').textContent)[1]),
    stand = thick =>
      p.evaluate(thick => {
        const t = UI.field;
        let q;
        for (let i = 0; i < 60000; i++) {
          q = { x: 2500 + ((i * 137.5) % 5000), y: 2500 + ((i * 71.3) % 5000) };
          const b = [0, 10, -10].map(d => brushAt(q.x + d, q.y));
          if (woodAt(q.x, q.y) < 0.3 && riverD(q.x, q.y) > 150 && (thick ? Math.min(...b) > 0.9 : Math.max(...b) < 0.05)) break;
        }
        Object.assign(t, { x: q.x, y: q.y, hide: 0 });
        F.men.forEach(m => Object.assign(m, { x: q.x, y: q.y }));
        F.cell = '';
      }, thick);

  // Brush, on foot
  await ev(() => pickTeams(['AMANDA']));
  await p.keyboard.press('v');
  await stand(false);
  await p.keyboard.press('Tab');
  await p.click('[data-rule=attack]');
  await run(0.5);
  await foot('s1-open');
  const open = await seen();
  await p.click('[data-rule=patrol]');
  await run(0.5);
  await foot('s1-patrol');
  check('Patrol has them walk upright', await ev(() => F.rule === 'patrol' && !UI.sneak && UI.field.drive.gait === 'careful' && F.men.every(m => !m.low)));
  await p.keyboard.press('c');
  check('C goes on from Patrol to Attack', await ev(() => F.rule === 'attack'));
  await stand(true);
  await p.click('[data-rule=ambush]');
  await run(0.5);
  await foot('s2-brush');
  const brush = await seen();
  check('the line under the status says brush hides you', brush < open * 0.6, `${brush} m in brush, ${open} m in the open`);
  const drawn = await ev(() => {
    const i = Math.floor(UI.field.x / 100),
      j = Math.floor(UI.field.y / 100),
      s = LAND.squares.get(i + ',' + j);
    return [s && s.tall && s.tall.count, plantsIn(i, j).tall.length];
  });
  check('the brush on screen is the brush in the rules', drawn[0] > 0 && drawn[0] === drawn[1], drawn.join(' and '));

  // Someone half notices
  await ev(() => {
    const t = UI.field;
    Object.assign(G.patrols[0], { out: 0, x: t.x + 20, y: t.y - 75, n: 6, mode: 'route', path: [{ x: t.x + 220, y: t.y - 75 }], truck: false });
  });
  await run(0.3);
  await ev(() => {
    G.patrols[0].note = 0.5;
    waryStep(G.patrols[0], F.foes, UI.field);
  });
  await run(3);
  await foot('s3-look');
  const said = await p.textContent('#fstat');
  check('a patrol comes to look, and the page says so', /coming to look/.test(said), said);
  await ev(() => {
    Object.assign(G.patrols[0], { out: 1e9, x: -9000, y: -9000, path: [], mode: 'rest', hunt: null, fight: null });
    F.foes = [];
    F.wary = {};
    UI.field.hunt = null;
  });
  await run(0.2);
  await p.keyboard.press('v');

  // Chased, on the map
  await ev(() => {
    const t = teamOf('DEREK'),
      q = G.patrols[0];
    G.camp.operator = 'rachel';
    Object.assign(t, { radio: 'ham', charge: 100, away: true });
    for (let a = 0; a < 6.2; a += 0.2) {
      Object.assign(t, { x: G.camp.x + Math.cos(a) * 600, y: G.camp.y + Math.sin(a) * 600 });
      if (teamPath(t)) break;
    }
    Object.assign(q, { out: 0, x: t.x + 300, y: t.y, n: 6, mode: 'route', path: [] });
    startHunt(q, t);
    Object.assign(V, { tx: t.x, ty: t.y, D: 1700 });
    pickTeams(['DEREK']);
  });
  await shot('s4-chased');
  check('someone being chased can be told what to do', (await ev(() => !!teamPath(teamOf('DEREK')))) && (await p.$$('[data-chase]')).length === 3);
  await p.click('[data-chase=ground]');
  check('they are told to go to ground', await ev(() => teamOf('DEREK').tasks[0].kind === 'hide'));

  // Covering tracks, then a report and the reasons for its grade
  await ev(() => {
    Object.assign(G.patrols[0], { out: 1e9, x: -9000, y: -9000, hunt: null, mode: 'rest' });
    Object.assign(teamOf('DEREK'), { hunt: null, run: false, tasks: [], hide: 0 });
  });
  await shot('s5-calm');
  await p.click('[data-now=cover]');
  check('they can be told to cover their tracks', await ev(() => teamOf('DEREK').tasks[0].kind === 'cover'));
  await ev(() => {
    const t = teamOf('DEREK');
    t.tasks = [{ kind: 'observe', x: PLACE.STORE.x, y: PLACE.STORE.y, how: 'careful' }];
    const s = hidePoint(t.tasks[0], t);
    Object.assign(t, { x: s.x, y: s.y, path: [], obs: [], work: 0 });
    __ls.advance(300);
    Object.assign(t, { x: G.camp.x + 20, y: G.camp.y, tasks: [], path: [] });
    __ls.advance(2);
  });
  const g = await ev(() => G.reports.map(r => r.grade));
  check('the report has a grade', g.length === 1 && /^[ABC][1-5]$/.test(g[0]), g.join());
  await p.click('#bRoom');
  await p.click('#bDesk');
  await p.click('#tabs [data-t=intel]');
  await shot('s6-report');
  check('and the page says why', /confirmed it|Backed up/.test(await p.textContent('#pane')));
  check('no errors on the page', !errs.length, errs.join(' | '));
  await b.close();
  srv.close();
  process.exitCode = bad ? 1 : 0;
})();
