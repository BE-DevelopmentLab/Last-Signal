// The family's cabin in the real page: living in it, building on to it, the raid from its windows, leaving it, losing it. Saves screenshots to the folder given.
// node cabin-page.test.js <folder> <only these pictures, by the start of their name>. PART=1 is living in it and PART=2 is losing it, PIX=2 is for pictures to show people
const { chromium, three, crane } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/cabin',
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
  const shot = async n => {
    if (only && !only.some(k => n.startsWith(k))) return;
    await ev(() => {
      __ls.draw();
      if (UI.field) {
        V.fx3 = 9e4;
        __ls.draw();
        fieldHud();
      }
      __ls.drawTop();
      drawLeft(true);
      __ls.drawLog();
      if (UI.room) __ls.drawRoom(true);
      __ls.draw();
      document.getElementById('toast').textContent = '';
    });
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 86 });
  };
  const fresh = (hour = 15) =>
    ev(hour => {
      if (UI.field) leaveField('next');
      if (UI.room) $('bLeave').click();
      newGame(7);
      resetUI();
      hideTitle();
      setSpeed(0);
      G.t = hour * 60;
      for (const q of G.patrols) Object.assign(q, { out: 1e9, x: -9000, y: -9000, path: [] });
    }, hour);
  // someone of yours on foot, somewhere in the plan of the house: metres across and to the front
  const stand = (u, v, yaw, extra = {}) =>
    ev(
      ({ u, v, yaw, extra }) => {
        if (!UI.field) goWith(G.teams[0]);
        const q = cabinSpot([u, v]);
        F.men.forEach((m, i) => Object.assign(m, { x: q.x + (i ? 6 + i * 3 : 0), y: q.y, v: 0, h: yaw }));
        Object.assign(F.t, q);
        Object.assign(V, { fyaw: yaw, fpitch: FIELD.pitch }, extra);
        fieldTick(1 / 60);
      },
      { u, v, yaw, extra },
    );

  const part = +process.env.PART || 0;
  if (part !== 2) {
    await fresh();
    check('the game begins at the cabin', await ev(() => atCabin() && G.camp.x === CAMP0.x && G.cabin.st === 'home'));
    await ev(() => {
      UI.camp = true;
      drawLeft(true);
    });
    const words = await p.textContent('#left');
    check(
      'the panel speaks of the cabin and not of a tent',
      /cabin/i.test(words) && !/\btent\b|\bat camp\b|the camp\b/i.test(words),
      (words.match(/.{25}(\btent\b|\bat camp\b|the camp\b).{25}/i) || [''])[0],
    );
    check(
      'it can be built on to',
      await ev(() => {
        UI.open.shop = true;
        drawLeft(true);
        return Object.keys(BUILDS).every(k => !BUILDS[k].cabin || document.querySelector(`[data-build=${k}]`));
      }),
    );
    await ev(() => Object.assign(V, { D: 620, pitch: 0.6, tx: G.camp.x, fx: G.camp.x, ty: G.camp.y - 20, fy: G.camp.y - 20 }));
    await shot('map');
    await stand(-6, 17, 0.4);
    await shot('front');
    await stand(10, -24, Math.PI - 0.35);
    await shot('back');
    await stand(-1, 0.2, 0.2);
    check('inside, the outside is left out', await ev(() => (__ls.draw(), houseAt(lead()) === CABIN_HOUSE && !CABIN_HOUSE.shell.o.visible)));
    await shot('inside-main');
    await stand(-4.6, 0.6, -0.4);
    await shot('inside-radio');
    await stand(3.6, 0.2, 1.2);
    await shot('inside-bunks');
    await ev(() => {
      for (const k in BUILDS) if (BUILDS[k].cabin) G.cabin.built[k] = true;
    });
    await stand(3.4, 0.6, 0.6);
    await shot('inside-built');
    await stand(-2, 24, 0.1);
    await shot('front-built');
    // the hidden way, with the real key
    await ev(() => {
      const q = cabinSpot(CABIN.hatch);
      F.men.forEach(m => Object.assign(m, { x: q.x, y: q.y + 5 }));
      Object.assign(F.t, q);
      fieldTick(1 / 60);
    });
    await p.keyboard.press('e');
    await ev(() => {
      for (let i = 0; i < 30; i++) fieldTick(1 / 30);
    });
    check('E at the hatch leads out into the woods', await ev(() => dist(lead(), CABIN_EXIT) < 25 && !houseAt(lead())));
    await shot('way-out');

    // from above, as built
    await fresh();
    await ev(() => {
      for (const k in BUILDS) if (BUILDS[k].cabin) G.cabin.built[k] = true;
      window.__cam = window.fieldCam;
    });
    await ev(crane);
    await stand(0, 6, 0.5, { fpitch: 0.62, fD: 240 });
    await shot('above-built');
    await stand(-2, -8, 2.6, { fpitch: 0.7, fD: 200 });
    await shot('above-back');
    await ev(() => {
      G.t = 23 * 60;
    });
    await stand(0, 9, 0.4, { fpitch: 0.4, fD: 170 });
    await shot('above-night');
    await ev(() => {
      window.fieldCam = window.__cam;
    });

    // the radio room
    await fresh();
    await ev(() => $('bRoom').click());
    check('the desk stands between log walls', await ev(() => (__ls.draw(), tentL.logs.visible && !tentL.canvas.visible)));
    await shot('radio-room');
    await ev(() => $('bLeave').click());
  }
  if (part !== 1) {
    // a raid, fought from the windows
    await ev(() => {
      newGame(11);
      resetUI();
      hideTitle();
      setSpeed(1);
      G.t = 14 * 60;
      G.cabin.built.trench = true;
      const c = G.camp,
        at = { x: c.x + 300, y: c.y + 620 };
      G.patrols.forEach((q, k) =>
        Object.assign(q, k < 2 ? { ...at, n: 6, truck: false, mode: 'raid', path: [{ x: c.x, y: c.y }] } : { out: 1e9, x: -9000, y: -9000, path: [] }),
      );
      G.en.camp = { x: c.x, y: c.y };
      for (let k = 0; k < 200 && !raidAsks(); k++) advance(0.5);
      raidCard();
    });
    const card = await p.textContent('#raid');
    check('the choice speaks of the cabin', /attacking the cabin/i.test(card) && !/\btent\b/.test(card), card.slice(0, 60));
    await shot('raid-choice');
    await p.click('[data-raid=foot]');
    check(
      'they take the windows and the trenches',
      await ev(() => F.men.filter(m => sillBy(m)).length >= 4 && houseAt(lead()) === CABIN_HOUSE),
      await ev(() => F.men.map(m => (sillBy(m) ? (sillBy(m).trench ? 'trench' : 'window') : 'inside')).join()),
    );
    const run = s =>
      ev(
        `(()=>{for(let i=0;i<${Math.round(s * 30)};i++){if(!UI.field)break;for(const m of F.men){m.hp=100;m.down=0}fieldKeys(1/30);fieldTick(1/30);if(UI.field)advance(1/30*fieldRate())}})()`,
      );
    await shot('raid-start');
    await run(26);
    await ev(() => {
      const L = lead(),
        f = F.foes.filter(q => !q.dead).sort((x, y) => dist(x, L) - dist(y, L))[0],
        w = windowTo(f || G.raid.from).sort((x, y) => y.good - x.good)[0];
      Object.assign(L, { x: w.x, y: w.y, low: true });
      Object.assign(F.t, { x: w.x, y: w.y });
      if (f) V.fyaw = Math.atan2(f.x - L.x, -(f.y - L.y));
    });
    await run(1);
    await shot('raid-window');
    if (await ev(() => !!UI.field)) await run(4);
    await shot('raid-fight');
    // it falls
    for (const st of ['burned', 'post']) {
      await fresh(16);
      await ev(st => {
        G.cabin.built.trench = true;
        const r = R;
        window.__post = CABIN.post;
        CABIN.post = st === 'post' ? 1 : 0;
        for (const t of G.teams) Object.assign(t, { x: CAMP0.x + 1500, y: CAMP0.y });
        G.camp.x += 1500;
        cabinFalls();
        CABIN.post = window.__post;
        Object.assign(V, { D: 620, pitch: 0.6, tx: CAMP0.x, fx: CAMP0.x, ty: CAMP0.y - 20, fy: CAMP0.y - 20 });
        __ls.draw();
      }, st);
      const seen = () => ev(() => [YARD.ruin.visible, CABIN_HOUSE.shell.o.visible, YARD.built.trench.visible]);
      check(`${st}: the map shows no change before anyone has seen it`, (await seen()).join() === 'false,true,true', await seen());
      await ev(() => {
        G.known.cabin = G.cabin.st;
        __ls.draw();
      });
      check(`${st}: and does after that`, (await seen()).join() === (st === 'burned' ? 'true,false,false' : 'false,true,false'), await seen());
      await shot('map-' + st);
      if (st === 'burned') {
        await ev(() => {
          for (const m of G.teams[0].people) P(m);
          Object.assign(G.teams[0], cabinSpot([-5, 17]));
          setAfoot(G.teams[0]);
        });
        await stand(-5, 17, 0.35);
        await shot('burning');
        await ev(() => {
          G.t += 2880;
        });
        await stand(5, 9, -0.5);
        await shot('ruin');
      }
    }
    // living in tents
    await fresh();
    await ev(() => {
      cabinLeave({ food: 3 });
      Object.assign(G.camp, { x: CAMP0.x + 900, y: CAMP0.y - 300 });
      for (const t of G.teams) Object.assign(t, { x: G.camp.x, y: G.camp.y });
      UI.camp = true;
      __ls.draw();
      drawLeft(true);
      Object.assign(V, { D: 420, pitch: 0.6, tx: G.camp.x, fx: G.camp.x, ty: G.camp.y, fy: G.camp.y });
    });
    const camp = await p.textContent('#left');
    check('in a camp the words are those of a camp', /Radio tent/.test(camp) && !/Hidden way out/.test(camp));
    check('and the tents stand', await ev(() => campGrp.props.children.filter(o => o.userData.rough).every(o => o.visible)));
    await shot('map-camp');
  }
  check('no errors in the page', !errs.length, [...new Set(errs)].slice(0, 5).join(' | '));
  console.log(bad ? bad + ' failed' : 'all passed');
  await b.close();
  srv.close();
  process.exitCode = bad ? 1 : 0;
})().catch(e => {
  console.log('FAIL', e.message);
  process.exit(1);
});
