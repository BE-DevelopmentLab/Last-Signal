// People of interest and side missions, in the real page: the list, the page, the map, orders, talk, and meeting them on foot. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/named';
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
    p = await b.newPage({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: +process.env.SCALE || 1 }),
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
    newGame(11);
    resetUI();
    hideTitle();
    UI.ended = false;
    setSpeed(1);
    for (const q of G.patrols) Object.assign(q, { out: 1e9, x: -9000, y: -9000, path: [] });
    group([teamOf('DEREK'), teamOf('BRAD')]);
    G.t = 2 * 1440 + 9 * 60;
    drawTop();
  });
  check('nothing about anyone at the start', !(await p.$('[data-named]')));
  await ev(() => openNamed(true));
  check('the page opens empty', /Nobody yet/.test(await p.textContent('#named')));
  await shot('empty');
  // some of what is heard, right and wrong
  await ev(() => {
    const N = G.named,
      tell = (id, topic, v, src) => namedHeard({ id, topic, v: v || N[id][topic], src }, null, G.t);
    tell('ri', 'look', null, 'people in Flag Pond');
    tell('ri', 'look', null, 'a prisoner, day 2');
    tell('ri', 'name', NAMED.name.ri[1], 'people in Flag Pond');
    tell('ri', 'name', null, 'their papers, day 2');
    tell('ri', 'name', null, 'a prisoner, day 2');
    tell('ri', 'stay', null, 'their papers, day 2');
    tell('ri', 'trip', null, 'their own radio');
    tell('pak', 'look', null, 'people in Rice Bend');
    tell('pak', 'town', null, 'people in Rice Bend');
    tell('pak', 'stash', null, 'seen');
    tell('voss', 'look', null, 'people in Rice Creek');
    tell('voss', 'deal', null, 'people in Rice Creek');
    G.known.places = G.known.places;
    pickTeams(['DEREK']);
    Object.assign(townOf('FLAGPOND'), { ally: true, trust: 60, known: true });
    G.named.next = 0;
    G.named.order.unshift('family');
    own(() => offerJob(townOf('FLAGPOND'), teamOf('DEREK')));
    deliver(teamOf('DEREK'));
    drawTop();
    drawNamed(true);
  });
  check('three people are listed under the objectives', (await p.$$('#goal [data-named]')).length === 4, await p.textContent('#goal'));
  const text = await p.textContent('#named');
  check('his name, and what others say', /Colonel Ri/.test(text) && /Others say: Colonel Ryu/.test(text));
  check('what is not known says so', /Not known/.test(text));
  check('nothing on the page is undefined', !/undefined|NaN|\[object/.test(text));
  await shot('page');
  await ev(() => document.querySelector('.nscroll').scrollTo(0, 9999));
  await shot('page-end');
  await p.setViewportSize({ width: 390, height: 780 });
  await ev(() => document.querySelector('.nscroll').scrollTo(0, 0));
  await shot('page-narrow');
  check(
    'it fits a narrow screen',
    await ev(
      () =>
        $('named').getBoundingClientRect().right <= innerWidth &&
        document.querySelector('.nscroll').scrollWidth <= document.querySelector('.nscroll').clientWidth + 1,
    ),
  );
  await p.setViewportSize({ width: 1440, height: 810 });
  await ev(() => dispatchEvent(new Event('resize')));
  // an order from the page
  await p.click('#named [data-send="job:stash"]');
  check(
    'a button sends whoever is picked',
    await ev(() => teamOf('DEREK').tasks[0].kind === 'jstash' && dist(teamOf('DEREK').tasks[0], PLACE[G.named.pak.stash]) < 1),
    await ev(() => $('toast').textContent),
  );
  check('and closes the page', await ev(() => $('named').hidden));
  check('their list of orders names it', /Looking for stolen things/.test(await p.textContent('#left')));
  // the map
  await ev(() => {
    openNamed(false);
    const j = jobsKnown().find(q => q.id === 'car');
    lookTo(j);
    V.D = 2600;
  });
  await shot('map');
  await ev(() => {
    const j = jobsKnown().find(q => q.id === 'car');
    __ls.draw();
    const q = proj(j.x, j.y, 0);
    command(q.x, q.y, {});
  });
  check('the menu there offers the mission', /Lie in wait for his car/.test(await p.textContent('#menu')));
  await shot('menu');
  await p.click('#menu [data-o="job:car"]');
  check('and gives it', await ev(() => teamOf('DEREK').tasks[0].kind === 'jcar'));
  // on foot
  await ev(() => (window.face = q => ((V.fyaw = Math.atan2(q.x - lead().x, -(q.y - lead().y))), (q.seen = true))));
  const meet = (id, dx, dy, at) =>
    p.evaluate(
      ([id, dx, dy, at]) => {
        const u = G.named.u[id],
          t = teamOf('DEREK');
        if (UI.field) leaveField('');
        Object.assign(u, { mode: id === 'ri' ? 'in' : 'stay', guards: id === 'ri' ? 5 : 1, until: 1e9, x: PLACE[at].x + 70, y: PLACE[at].y + 60 });
        Object.assign(t, { x: u.x + dx, y: u.y + dy, tasks: [], path: [], away: true, radio: 'ham', grace: 1e9 });
        FIELD.anyTime = true;
        goWith(t);
      },
      [id, dx, dy, at],
    );
  await meet('pak', 60, 40, 'QUARRY');
  await run(0.5);
  check('the corporal is there', await ev(() => F.foes.some(f => f.named === 'pak')));
  await ev(() => {
    const f = F.foes.find(q => q.named === 'pak'),
      L = lead();
    f.seen = true;
    f.h = Math.atan2(L.x - f.x, L.y - f.y);
    face(f);
  });
  await shot('corporal');
  await ev(() => {
    const f = F.foes.find(q => q.named === 'pak');
    F.foes = F.foes.filter(q => q !== f);
    const c = { x: f.x, y: f.y, h: 0, v: 0, low: true, role: f.role, named: 'pak', army: 'coalition', kit: newKit('rifle', 'coalition', 0) };
    F.caught.push(c);
    friskSoldier(lead(), c);
    fieldHud();
  });
  check('searched, he talks', await ev(() => G.named.pak.talks === true), await ev(() => F.say));
  await meet('ri', 90, 40, 'STATION');
  await run(0.5);
  check('the colonel and his guards', await ev(() => F.foes.filter(f => f.p === 'LPRI').length === 5 && F.foes.filter(f => f.named === 'ri').length === 1));
  await ev(() => face(F.foes.find(q => q.named === 'ri')));
  await shot('colonel');
  await ev(() => {
    const f = F.foes.find(q => q.named === 'ri');
    killFoe(f);
    for (const q of F.foes.slice()) if (!q.dead) killFoe(q);
  });
  await run(2);
  check('dead, and the page knows it', await ev(() => (leaveField(''), deliver(teamOf('DEREK')), G.named.ri.st === 'dead' && G.known.named.ri.st === 'Dead')));
  await meet('voss', 60, 30, 'CLINIC');
  await run(0.5);
  check('the captain stands there in blue', await ev(() => F.foes.some(f => f.named === 'voss') && F.guards.some(g => g.law)));
  check(
    'and the buttons offer a trade',
    await ev(() => {
      namedHeard({ id: 'voss', topic: 'deal', v: 'CLINIC', src: 'seen' }, null, G.t);
      return fieldActs(F.t).some(a => a[0] === 'job:buy');
    }),
  );
  await ev(() => face(F.foes.find(q => q.named === 'voss')));
  await shot('captain');
  // talk in a town, and a family behind them
  await ev(() => {
    leaveField('');
    const t = teamOf('DEREK');
    t.guests = { n: 3, to: 'HIGGINS' };
    G.named.job.moving = true;
    G.t = 4 * 1440 + 11 * 60;
    Object.assign(townOf('FLAGPOND'), { asked: 0, trust: 80 });
    Object.assign(t, { x: PLACE.FLAGPOND.x, y: PLACE.FLAGPOND.y, away: true, grace: 1e9 });
    goWith(t);
  });
  await run(1);
  check('the family keeps close', await ev(() => (__ls.draw(), walkers.length === 3 && walkers.every(m => dist(m, lead()) < 90))));
  await ev(() => face(walkers[1]));
  await shot('family');
  const topic = await ev(() => {
    const m = peopleNear(lead(), 1e9)[0] || townsfolk(PLACE.FLAGPOND)[0];
    if (!m) return 'nobody';
    startTalk(m);
    return talkChoices().some(q => q[0] === 'named') ? (talkSay('named'), F.talk.text) : 'no topic';
  });
  check('neighbors can be asked about them', topic.length > 12 && !/undefined/.test(topic), topic);
  await run(0.1);
  await shot('talk');
  check('a report cannot lose the family', await ev(() => (leaveField(''), !!teamOf('DEREK').guests)));
  // the ledger
  await ev(() => {
    G.named.items.ledger = 'camp';
    openNamed(true);
  });
  await shot('ledger');
  await p.click('#named [data-voss=squeeze]');
  check('the captain is made to look away', await ev(() => G.named.voss.bent === true));
  await p.keyboard.press('Escape');
  check('Escape closes the page', await ev(() => $('named').hidden));
  check('no errors on the page', !errs.length, errs.slice(0, 3).join(' | '));
  // the demo shows where they are
  await p.goto('http://localhost:' + srv.address().port + '/?demo');
  await p.waitForFunction(() => window.__ls && typeof FG !== 'undefined' && FG, null, { timeout: 15000 });
  await ev(() => {
    newGame(11);
    resetUI();
    hideTitle();
    advance(30);
    lookTo(PLACE.TRUCKSTOP);
    V.D = 2500;
    drawWatch(true);
  });
  await shot('demo');
  check('no errors in the demo', !errs.length, errs.slice(0, 3).join(' | '));
  console.log(bad ? bad + ' failed' : 'all good');
  await b.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
