// Family moments in the real page: a talk by the stove, an argument over an order, a husband who begs, a marker behind the cabin, and a fire in a camp.
// node family-page.test.js <folder> <only these pictures, by the start of their name>. PIX=2 is for pictures to show people
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/family',
  only = process.argv[3] ? process.argv[3].split(',') : null;
fs.mkdirSync(out, { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
(async () => {
  const srv = http
    .createServer((q, r) => {
      const f = path.join(root, q.url.split('?')[0].replace(/^\/$/, 'index.html'));
      if (!fs.existsSync(f)) {
        r.writeHead(404);
        return r.end();
      }
      r.writeHead(200, { 'content-type': T[path.extname(f)] });
      r.end(fs.readFileSync(f));
    })
    .listen(0);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
    p = await b.newPage({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: +process.env.PIX || 1 }),
    errs = [];
  p.setDefaultTimeout(60000);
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
    window.__kin = true;
  });
  await p.goto('http://localhost:' + srv.address().port + '/' + (process.env.PLAIN ? '?plain' : ''));
  await p
    .waitForFunction(() => window.__ls && typeof FG !== 'undefined' && FG && (!lateModels || location.search.includes('plain')), null, { timeout: 60000 })
    .catch(e => {
      console.log(errs);
      throw e;
    });
  const ev = (f, a) => p.evaluate(f, a);
  let bad = 0;
  const check = (name, ok, more = '') => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, more);
  };
  // some seconds of a scene, then a picture
  const shot = async (n, secs = 2.5) => {
    if (only && !only.some(k => n.startsWith(k))) return;
    await ev(secs => {
      for (let i = 0; i < 8; i++) {
        if (FILM.on) filmStep(secs / 8);
        V.dt = Math.min(0.1, secs / 8);
        __ls.draw();
      }
      drawTop();
      drawLog();
      drawLeft(true);
      document.getElementById('filmFade').style.transition = 'none';
      document.getElementById('filmFade').style.opacity = 0;
    }, secs);
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 88 });
  };
  const fresh = (d, h) =>
    ev(
      ({ d, h }) => {
        if (FILM.on) endFilm();
        if (UI.field) leaveField('next');
        newGame(7);
        resetUI();
        hideTitle();
        setSpeed(0);
        G.t = (d - 1) * 1440 + h * 60;
        for (const q of G.patrols) Object.assign(q, { out: 1e9, x: -9000, y: -9000, path: [] });
      },
      { d, h },
    );
  const film = () =>
    ev(() => ({ on: FILM.on, copy: G !== KINV.real && !!KINV.real, ask: [...document.querySelectorAll('#filmAsk button')].map(b => b.textContent) }));

  await fresh(2, 20.2);
  await ev(() => {
    kinStep();
    kinPoll();
    drawLeft(true);
  });
  check('a talk waits on the left, and does not open by itself', !(await film()).on && /by the stove/.test(await p.textContent('#left')));
  await shot('map-talk', 0);
  const was = await ev(() => JSON.stringify([G.t, G.teams, G.patrols, G.camp]));
  await p.click('[data-kin]');
  let f = await film();
  check('a click opens the scene, in a copy of the game', f.on && f.copy);
  check('the panels are out of the way', !(await p.isVisible('#left')) && !(await p.isVisible('[data-film=all]')));
  await shot('stove-1');
  check('two on stools by the stove, the others round them', await ev(() => peopleN >= 5 && KINV.cast.filter(c => c.sit).length === 2));
  check(
    'nobody stands in a wall or in the furniture',
    await ev(() => KINV.cast.every(c => !inWall(c.x, c.y, 1) && houseAt(c) === CABIN_HOUSE)),
    await ev(() =>
      KINV.cast
        .filter(c => inWall(c.x, c.y, 1))
        .map(c => c.id)
        .join(),
    ),
  );
  await ev(() => save());
  check('saving in the middle of it saves the real game', await ev(() => JSON.parse(localStorage.getItem(SAVE)).teams.length === 6));
  await p.keyboard.press('Escape');
  f = await film();
  check('Escape goes to the question', f.ask.length === 2, f.ask.join(' | '));
  await shot('stove-2');
  await p.keyboard.press('1');
  await shot('stove-3', 1.5);
  check('the answer is heard', /weather/.test(await p.textContent('#filmSay')));
  await p.keyboard.press('Space');
  f = await film();
  check(
    'and then everything is as it was',
    !f.on && !f.copy && !(await ev(() => !!UI.field)) && was === (await ev(() => JSON.stringify([G.t, G.teams, G.patrols, G.camp]))),
  );
  check(
    'but for the mood of those two, and the talk is over',
    await ev(() => P('emily').mood === 70 && P('jake').mood === 65 && !G.kin.now && !!G.kin.said.cabin),
  );
  check('the clock stands as it stood', await ev(() => UI.speed === 0));

  // an order that somebody at home does not like
  await fresh(3, 14);
  await ev(() => {
    pickTeams(['BRAD']);
    give('sabotage', { p: G.posts[0], ts: [teamOf('BRAD')], at: G.posts[0] });
  });
  f = await film();
  check('a dangerous order starts an argument at the door', f.on && (await ev(() => KINV.m.kind === 'argue')));
  await shot('argument');
  await p.keyboard.press('Escape');
  await shot('argument-ask', 0.5);
  f = await film();
  check('three answers', f.ask.length === 3, f.ask.join(' | '));
  await p.click('#filmAsk button:nth-child(2)');
  await p.keyboard.press('Space');
  check(
    'she goes along',
    await ev(() => !FILM.on && teamOf('BRAD').people.includes('emily') && teamOf('BRAD').tasks.length > 0),
    await ev(() => JSON.stringify(G.teams.map(t => t.people))),
  );

  // a husband begs
  await fresh(3, 9);
  await ev(() => {
    group([teamOf('EMILY'), teamOf('DEREK')]);
    const t = teamWith(P('derek'));
    Object.assign(t, { x: G.camp.x + 700, away: true });
    drop(t, P('emily'), 'captured');
    endGroup(t);
    deliver(t);
    Object.assign(t, { x: G.camp.x, away: false });
    knowTaken(P('emily'), siteOf(P('emily').cap.site));
    kinStep();
    kinPoll();
  });
  check('he comes to you by himself', (await film()).on && (await ev(() => KINV.m.kind === 'plea' && KINV.m.ids[0] === 'brad')));
  await shot('plea', 7);
  await p.keyboard.press('Escape');
  await p.click('#filmAsk button:nth-child(1)');
  await p.keyboard.press('Space');
  await shot('map-promised', 0);
  check('a yes picks him, ready for the order', await ev(() => !FILM.on && UI.sel.join() === 'BRAD' && G.kin.plea.emily.st === 'yes'));

  // someone does not come home
  await fresh(4, 10);
  await ev(() => {
    const t = teamOf('DEREK');
    drop(t, P('derek'), 'gone');
    G.teams = G.teams.filter(q => q !== t);
    log('bad', 'DEREK: Derek Marsh is dead.');
    kinStep();
    G.t += 40;
    kinStep();
    kinPoll();
  });
  await shot('grief', 7);
  await p.keyboard.press('Escape');
  await p.click('#filmAsk button:nth-child(1)');
  await shot('marker', 3);
  check('everyone stands at the marker', await ev(() => KINV.cast.length === 5 && KINV.stones.size === 1 && KINV.cast.every(c => !inWall(c.x, c.y, 1))));
  await p.keyboard.press('Space');
  await ev(() => {
    V.tx = V.fx = G.kin.graves[0].x;
    V.ty = V.fy = G.kin.graves[0].y;
    V.D = 260;
  });
  await shot('marker-on-the-map', 0);
  check('it stays there', await ev(() => !FILM.on && G.kin.graves.length === 1 && KINV.stones.size === 1));
  check(
    'the Kit screen says who grieves',
    await ev(() => (pickTeams(['AMANDA']), openKit(true), drawKit(), /Grieving/.test($('kit').textContent) && (openKit(false), true))),
  );

  // in a camp, on foot
  await fresh(6, 20.3);
  await ev(() => {
    cabinLeave(null);
    const q = CABIN.exits.length && { x: CAMP0.x + 420, y: CAMP0.y + 260 };
    let k = 0;
    while ((wetAt(q.x, q.y) || inWall(q.x, q.y, 30)) && k++ < 40) q.x += 25;
    Object.assign(G.camp, q);
    G.camp.fire = true;
    for (const t of G.teams) Object.assign(t, q);
    G.kin.now = { kind: 'talk', key: 'tents', ids: ['emily', 'brad'], t: G.t, until: G.t + 180 };
    goWith(teamOf('JAKE'));
    setSpeed(1);
    for (let i = 0; i < 5; i++) fieldTick(1 / 30);
    const m = LIVES.sets.get('CAMP').people.find(m => m.id === 'emily');
    Object.assign(lead(), { x: m.x + 5, y: m.y });
    fieldHud();
  });
  check('on foot, E sits down with them', /Sit down with Emily and Brad/.test(await p.textContent('#facts')), (await p.textContent('#facts')).slice(0, 80));
  await p.keyboard.press('e');
  check('the scene plays by the fire', (await film()).on);
  await shot('fire');
  await p.keyboard.press('Escape');
  await p.keyboard.press('2');
  await p.keyboard.press('Space');
  check('and you are back on foot', await ev(() => !FILM.on && !!UI.field && G.teams.includes(UI.field) && G.teams.length === 6 && lead().id === 'jake'));
  await shot('on-foot-again', 0);
  await ev(() => leaveField('next'));
  check('no errors on the page', !errs.length, errs.slice(0, 3).join(' | '));
  console.log(bad ? bad + ' failed' : 'all good');
  await b.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
