// The firing range in the demo's panel: opened in the real page, every weapon picked and fired with the mouse and keys, and the game given back.
// node range-page.test.js <folder>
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
      drawWatch(true);
      if (UI.field) fieldHud();
    });
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 85 });
  };
  await p.goto('http://localhost:' + srv.address().port + '/?demo', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__ls && document.querySelector('#tr') && typeof lateModels !== 'undefined' && !lateModels, null, { timeout: 120000 });
  // helpers in the page: time passes, and the view turns until the cross is on a place, as a player would
  await ev(() => {
    window.tick = (n = 8) => {
      for (let k = 0; k < n; k++) {
        fieldKeys(1 / 30);
        fieldTick(1 / 30);
        fieldCam(lead(), 1 / 30);
      }
    };
    window.lookAt = (o, up_) => {
      V.ads = true;
      tick();
      for (let k = 0; k < 6; k++) {
        const c = cam3.position,
          x = o.x - c.x,
          y = o.y - c.z;
        V.fyaw = Math.atan2(x, -y);
        V.fpitch = Math.atan2(c.y - footAt(o) - up_, Math.hypot(x, y));
        tick(2);
      }
    };
    window.truth_ = () => JSON.stringify(G, (k, v) => (k[0] === '_' ? undefined : v)); // without what the map notes for itself
    window.fire = n => {
      for (let i = 0; i < n; i++) {
        Object.assign(lead(), { cd: 0, rel: 0, mag: 9 });
        F.held = false;
        F.trigger = true;
        tick(1);
        F.trigger = false;
        tick(1);
      }
    };
  });
  await p.click('#tr');
  check('it opens from the title', await ev(() => !!F.range && !!UI.field));
  await ev(() => leaveField());
  check('and goes back there', await ev(() => !F.range && UI.title && !document.getElementById('title').hidden));
  await p.click('#tn');
  await ev(() => {
    newGame(5);
    resetUI();
    order(teamOf('DEREK'), [{ kind: 'move', x: 3700, y: 4300, how: 'fast' }], { face: true });
    advance(60);
    Object.assign(V, { tx: 4200, ty: 5000, D: 3000 });
    save();
    window.was = { g: G, s: truth_(), walls: SOLIDS.length, h: hAt(9400, 9500) };
  });
  await shot('r0-map');
  await p.click('#watch [data-w=range]');
  check('the tab in the panel opens it', await ev(() => !!F.range && !!UI.field && G !== was.g));
  await ev(() => {
    tick(20);
    $('toast').textContent = '';
  });
  await shot('r1-line');
  await ev(() => save());
  check('the range is never saved', await ev(() => JSON.parse(localStorage.getItem('last-signal-demo')).seed === 5));
  await ev(() => {
    V.fD = 30;
    takeGun('dshk');
    V.fyaw = 0.6;
    tick(20);
  });
  await shot('r1b-tripod');
  await ev(() => {
    V.fD = FIELD.dist;
    V.fyaw = 0;
    takeGun('ar15');
    tick(20);
    openPanel(true);
  });
  await shot('r2-panel');
  for (const w of await ev(() => RANGE.list)) {
    await p.click(`#watch [data-gun=${w}]`);
    const r = await ev(() => {
      wipe();
      const q = F.range.papers[w_()];
      function w_() {
        return ['shotgun', 'bow', 'pistol'].includes(F.range.gun) ? 0 : F.range.gun === 'lever' ? 1 : 2;
      }
      const drawn = people.some(k => k.g.visible) && F.range.gun === P(lead().id).weapon;
      // back on the target after each shot, as the big guns climb
      for (let i = 0; i < 6; i++) {
        lookAt(q, AIM.chest * LIFE);
        fire(1);
      }
      return { drawn, shots: F.range.shots, holes: q.holes.length };
    });
    check(`${w} can be picked, and hits the paper`, r.drawn && r.shots === 6 && r.holes >= 5, JSON.stringify(r));
    if (['bow', 'm2', 'shotgun', 'rifle', 'lever', 'svd'].includes(w)) {
      await ev(() => (V.panel = false));
      await shot('r3-' + w);
      await ev(() => openPanel(true));
    }
  }
  await p.click('#watch [data-gun=m4]');
  await p.click('#watch [data-r=mode]');
  check('an M4 can be set to semi', await ev(() => modeOf(P(lead().id)) === 'semi'));
  await p.click('#watch [data-r=mode]');
  await p.click('#watch [data-gun=ar15]');
  for (const k of ['holo', 'pr1']) {
    if ((await ev(() => sightOf(P(lead().id)))) !== k) await p.click('#watch [data-r=sight]');
    const r = await ev(() => {
      V.panel = false;
      V.ads = true;
      lookAt(F.foes[2], 1.3 * LIFE);
      tick(40);
      return [sightOf(P(lead().id)), scoped(), scopeSet(lead()).p];
    });
    check(
      `the AR-15 is aimed through the ${k === 'holo' ? 'holographic sight' : '1-6 scope'}`,
      r[0] === k && r[1] && r[2] === (k === 'holo' ? 1 : 2),
      r.join(),
    );
    if (k === 'holo') check('and the view comes a little closer, as with iron sights', await ev(() => V.sF < FIELD.fov - 5), await ev(() => V.sF));
    await shot('r3-sight-' + k);
    await ev(() => ((V.ads = false), tick(20), openPanel(true)));
  }
  await p.click('#watch [data-r=can]');
  check('a suppressor goes on', await ev(() => !!P(lead().id).can));
  await ev(() => {
    V.panel = false;
    // the rounds spread, so until one hits
    for (let i = 0; i < 25 && F.range.last?.kind !== 'man'; i++) {
      lookAt(F.foes[2], 1.3 * LIFE);
      fire(1);
    }
    tick(4);
  });
  check(
    'what the armor did is told',
    /armor stopped it|broke|bleeding|down|wounded/.test(await ev(() => rangePanel())),
    await ev(() => shotWords(F.range.last).join(' ')),
  );
  await shot('r4-armor');
  await ev(() => {
    V.ads = false;
    V.fyaw = 0.85;
    V.fpitch = 0.05;
    tick(20);
  });
  await shot('r5-cover');
  await p.keyboard.press(']');
  check('] takes the next weapon', (await ev(() => F.range.gun)) === 'm4');
  await p.keyboard.press('y');
  check('Y changes the armor', (await ev(() => F.range.lv)) === 0);
  await ev(() => openPanel(true));
  await p.click('#watch [data-r=night]');
  await shot('r6-night');
  await p.click('#watch [data-w=enemy]');
  check('the other tab gives the game back as it was', await ev(() => !F.range && !UI.field && G === was.g && truth_() === was.s));
  check(
    'with its valley, its walls and its view',
    await ev(
      () =>
        SOLIDS.length === was.walls &&
        hAt(9400, 9500) === was.h &&
        V.tx === 4200 &&
        V.D === 3000 &&
        ground.visible &&
        !document.body.classList.contains('range'),
    ),
  );
  await shot('r7-back');
  // on foot in the real valley afterwards, where trees and people must stand as before
  await ev(() => {
    FIELD.anyTime = true;
    goWith(teamOf('DEREK'));
    tick(10);
  });
  check('and trees to walk among', await ev(() => stemList({ x: 1840, y: 5000 }, 330).length > 20 && F.foes.every(f => f.p !== 'RANGE')));
  await shot('r8-foot');
  console.log('errors', errs);
  await b.close();
  srv.close();
  process.exit(errs.length ? 1 : 0);
})();
