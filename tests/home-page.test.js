// How the story begins, in the real page: who you are, the message, packing the ruck at home, and driving away. The rest is in intro-page.test.js. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/home';
fs.mkdirSync(out, { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
let bad = 0;
const ok = (n, v, x = '') => {
  console.log((v ? 'ok   ' : 'FAIL ') + n + (v ? '' : ' ' + JSON.stringify(x)));
  if (!v) bad++;
};
(async () => {
  const srv = http
    .createServer((q, r) => {
      const f = path.join(root, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]);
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
  p.setDefaultTimeout(8000);
  p.setDefaultNavigationTimeout(60000); // the models take a while on a slow computer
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
  const home = 'http://localhost:' + srv.address().port + '/',
    ready = () => p.waitForFunction(() => window.__ls && typeof FG !== 'undefined' && FG && lateModels === null, null, { timeout: 30000 }),
    ev = (f, a) => p.evaluate(f, a),
    tools = () =>
      ev(() => {
        const real = draw;
        let now = performance.now();
        requestAnimationFrame = () => 0;
        window.see = () => {
          V.fx3 = 9e4;
          tentPos = null;
          for (let k = 0; k < 3; k++) {
            V.dt = 0.03;
            real();
          }
          if (UI.field && !FILM.on) fieldHud();
          if (UI.room) drawRoom(true);
          $('filmFade').style.cssText = 'transition:none;opacity:0';
          $('blink').style.cssText = 'transition:none;opacity:0';
        };
        // the page's own loop, with the picture left out
        window.run = s => {
          draw = () => UI.field && !FILM.on && fieldCam(me(), 1 / 30);
          for (let i = 0; i < s * 30; i++) frame((now += 1000 / 30));
          draw = real;
        };
        window.face = (x, y, up = 4) => {
          for (let k = 0; k < 5; k++) {
            fieldCam(me(), 0);
            const o = cam3.position;
            V.fyaw = Math.atan2(x - o.x, -(y - o.z));
            V.fpitch = -Math.atan2(hAt(x, y) + up - o.y, Math.hypot(x - o.x, y - o.z));
          }
        };
        window.hike = (max, run_) => {
          const i = IN.i,
            q = IN.steps[i].to;
          for (let s = 0; s < max && IN.i === i; s += 0.2) {
            V.fyaw = Math.atan2(q.x - me().x, -(q.y - me().y));
            keys.add('w');
            if (run_) keys.add('shift');
            run(0.2);
          }
          keys.clear();
        };
        window.step_ = () => IN && IN.steps[IN.i] && IN.steps[IN.i].text;
        // walks until E would work
        window.come = () => {
          const q = IN.steps[IN.i];
          for (let s = 0; s < 10 && Math.hypot(q.to.x - me().x, q.to.y - me().y) > q.near; s += 0.1) {
            V.fyaw = Math.atan2(q.to.x - me().x, -(q.to.y - me().y));
            keys.add('w');
            run(0.1);
          }
          keys.clear();
        };
        // follows points with W, A, S and D, as a player would
        window.cruise = (L, max, top = 45) => {
          const i = IN.i;
          let n = 0;
          for (let s = 0; s < max && IN && IN.i === i && n < L.length; s += 0.1) {
            const T = F.ride,
              x = L[n][0] + HOME.x - T.x,
              y = L[n][1] + HOME.y - T.y;
            if (Math.hypot(x, y) < 26) {
              n++;
              continue;
            }
            const off = wrap(Math.atan2(x, y) - T.h),
              slow = Math.abs(off) > 0.35 ? 22 : top;
            keys.clear();
            if (Math.abs(off) > 0.05) keys.add(off > 0 ? 'a' : 'd');
            if (T.v < slow) keys.add('w');
            else if (T.v > slow + 12) keys.add('s');
            run(0.1);
          }
          keys.clear();
        };
        window.do_ = () => $('coach').querySelector('[data-in=ok]').click();
      }),
    shot = async n => {
      await ev(() => see());
      await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 82 });
    };
  await p.goto(home);
  await ready();
  await tools();

  await ev(() => {
    newGame(7);
    G.t = 5000;
    G.camp.parts = 4;
    localStorage.setItem(SAVE, JSON.stringify(G));
    showTitle('start');
  });
  ok('the first page offers the saved game, the story, and a plain game', await ev(() => !!($('tc') && $('ti') && $('tn'))));
  await p.click('#ti');
  ok(
    'the story asks who you are',
    await ev(
      () =>
        UI.intro &&
        !$('cast').hidden &&
        [...document.querySelectorAll('#castCards b')].map(q => q.textContent).join() === 'Brad,Derek,Jake,Emily,Amanda,Rachel',
    ),
  );
  for (let k = 0; k < 3; k++) {
    await ev(() => {
      UI.castN = 0;
      for (let k = 0; k < 6; k++) castPictures(performance.now());
    });
    await p.waitForTimeout(250);
  }
  await p.screenshot({ path: `${out}/cast.jpg`, type: 'jpeg', quality: 85 });
  // [walls, open houses, food], to see that the valley comes back as it was
  const was = await ev(() => (syncHouses(), [SOLIDS.length, OPEN.length, Object.keys(GEAR).length]));
  await p.waitForFunction(() => REAL.ready === 'yes', null, { timeout: 20000 });
  await p.click('[data-hero=rachel]');
  ok('thirty-six hours before', await ev(() => FILM.on && !!STAGE && /36 hours before the blackout/.test($('film').textContent)));
  const said = await ev(() => {
    const t = [];
    let last = '';
    for (let s = 0; s < 80 && FILM.on; s += 0.25) {
      run(0.25);
      if (FILM.on && ($('filmTale').textContent || $('filmSay').textContent) !== last && (last = $('filmTale').textContent || $('filmSay').textContent))
        t.push(last);
    }
    return t;
  });
  ok('the news, then one line', said.length === 4 && /Russian forces have taken Kyiv/.test(said[2]) && said[3] === 'Rachel We need to leave.', said);
  ok('then you stand in the house, alone', await ev(() => F.who === 'rachel' && F.men.length === 1 && P('rachel').weapon === 'none' && !packOf(P('rachel'))));
  await ev(() => {
    playFilm(PHONE_CALL(), () => {});
    FILM.i = 0;
    nextShot();
    FILM.s = 3;
  });
  await shot('street');
  await ev(() => {
    nextShot();
    run(5);
  });
  await shot('news');
  ok('the news is on', await ev(() => !$('real').hidden && $('rPhone').hidden && !!REAL.pic.street));
  await ev(() => {
    nextShot();
    run(2);
  });
  await shot('phone');
  ok('the hand is hers, and Derek has written', await ev(() => !$('rPhone').hidden && REAL.hero === 'rachel' && chatFrom(HERO.id) === 'derek'));
  await ev(() => run(3));
  await shot('chat');
  await ev(() => run(5.5));
  await shot('message');
  const talk = await ev(() => CAST.map(id => chatOf(id)));
  ok(
    'the chat is right for each of the six',
    talk.every((L, i) => {
      const last = L[L.length - 1],
        me_ = ['brad', 'derek', 'jake', 'emily', 'amanda', 'rachel'][i];
      return (
        last.what === 'waterfall' &&
        last.who !== me_ &&
        L.some(m => m.who === me_) &&
        new Set(L.map(m => m.who)).size === 6 &&
        !L.some(m => /MATE|HERO|AWAY/.test(m.who + m.what))
      );
    }),
  );
  ok('the wheel reads back', await ev(() => (dispatchEvent(new WheelEvent('wheel', { deltaY: -400 })), REAL.pull > 0)));
  // before the pictures have come, the scene is played in 3D
  await ev(() => {
    REAL.ready = 'no';
    playFilm(PHONE_CALL(), () => {});
    FILM.i = 1;
    nextShot();
    run(3.6);
  });
  await shot('plain');
  ok('without the pictures there is the 3D scene', await ev(() => $('real').hidden && !!PHONE.g && PHONE.g.visible));
  await ev(() => {
    FILM.on = false;
    $('film').hidden = true;
    atHome();
    run(0.6);
  });
  await shot('home');
  // looking down pushes the view closer, and never through the ceiling
  const under = await ev(() => {
    const L = [],
      was = V.fpitch,
      yaw = V.fyaw;
    for (const D of [FIELD.distMin, FIELD.dist, FIELD.distMax])
      for (const p of [-0.5, 0, 0.3, 0.6, FIELD.pitchMax])
        for (let a = 0; a < 6.3; a += 0.7) {
          Object.assign(V, { fD: D, fpitch: p, fyaw: yaw + a });
          for (let i = 0; i < 30; i++) fieldCam(lead(), 1 / 30);
          L.push([cam3.position.y - HOME.h.floor, V.near]);
        }
    Object.assign(V, { fD: FIELD.dist, fpitch: 0.55, fyaw: yaw });
    for (let i = 0; i < 30; i++) fieldCam(lead(), 1 / 30);
    window.pitch0 = was;
    return { high: Math.max(...L.map(q => q[0])), low: Math.min(...L.map(q => q[0])), room: ROOM.cut * LIFE };
  });
  ok('indoors the view stays under the ceiling', under.high < under.room - 0.9 && under.low > 1, under);
  ok('and the person stays in it', await ev(() => V.near > 5), await ev(() => V.near));
  await shot('lookdown');
  await ev(() => (V.fpitch = pitch0));
  ok('the phone is put away', await ev(() => !PHONE.g.visible && $('real').hidden));

  // packing
  await ev(() => hike(20));
  ok('to the storeroom on foot', (await ev(() => step_())) === 'Take the ruck from the bench', await ev(() => [me().x - HOME.x, me().y - HOME.y]));
  await ev(() => run(0.3));
  await shot('storeroom');
  await ev(() => come());
  await p.keyboard.press('f');
  ok('the ruck goes on', await ev(() => packOf(P('rachel')) === 'ruck' && step_() === 'Open the gun cabinet'));
  await ev(() => come());
  await p.keyboard.press('f');
  await ev(() => run(0.3));
  ok('the stores open', await ev(() => !$('kit').hidden && step_() === 'Choose a weapon' && $('coach').querySelector('[data-in=ok]').disabled));
  ok('with how each gun shoots', await ev(() => document.querySelectorAll('.kshoot tr').length === 5 && document.querySelector('.kshoot').open));
  await p.keyboard.press('Escape');
  ok('and stay open until you are packed', await ev(() => UI.kit));
  await p.click('.kshoot [data-take=ar15]');
  await ev(() => run(0.4));
  ok(
    'a click takes a gun, and says what it is good for',
    await ev(() => P('rachel').weapon === 'ar15' && G.camp.gear.rifle === 1 && !G.camp.gear.ar15 && /plate/.test($('say').textContent)),
  );
  await shot('weapons');
  await p.click('.kshoot [data-take=rifle]');
  await ev(() => run(0.4));
  ok('and it can be changed', await ev(() => P('rachel').weapon === 'rifle' && G.camp.gear.ar15 === 1 && !G.camp.gear.rifle));
  await p.click('[data-in=ok]');
  await ev(() => run(0.4));
  ok('packing', (await ev(() => step_())) === 'Pack for the road');
  for (const k of ['food', 'food', 'meds', 'ammo']) {
    await p.click(`#kit [data-more=${k}]`);
    await ev(() => run(0.2));
  }
  ok('two days of food, medicine and ammunition will do', (await ev(() => step_())) === 'Mind the weight', await ev(() => P('rachel').pack));
  const lb = await ev(() => wornPounds(P('rachel')) + sharedPounds(UI.field));
  await p.click('#kit [data-home=water]');
  await ev(() => run(0.3));
  ok('water weighs seventeen pounds', Math.abs((await ev(() => wornPounds(P('rachel')) + sharedPounds(UI.field))) - lb - 17) < 0.6);
  await shot('weight');
  ok('too much of it slows you down', /slower/.test(await ev(() => $('coach').querySelector('ul').textContent)), await ev(() => $('coach').textContent));
  await p.click('#kit [data-home=water]');
  await p.click('#kit [data-home=maps]');
  await ev(() => run(0.3));
  await p.click('[data-in=ok]');
  ok('packed', await ev(() => !UI.kit && step_() === 'Go to the garage' && UI.field.bag.maps === 1 && !UI.field.bag.water));

  // driving
  await ev(() => hike(20));
  ok('to the garage', (await ev(() => step_())) === 'Get in the truck', await ev(() => [me().x - HOME.x, me().y - HOME.y]));
  await ev(() => run(0.3));
  await shot('garage');
  await ev(() => come());
  await p.keyboard.press('f');
  ok('at the wheel', await ev(() => !!F.ride && F.ride.kind === 'f150' && step_() === 'Drive out of the garage'));
  await p.keyboard.press('f');
  ok('and you stay there', await ev(() => !!F.ride));
  await ev(() => run(3));
  await shot('truck');
  await ev(() => {
    // every picture until the view is outside: under the ceiling
    window.tops = [];
    const old = fieldCam;
    fieldCam = (L, dt) => {
      old(L, dt);
      if (F.ride && STAGE && homeAway() < 0) tops.push(cam3.position.y - HOME.h.floor);
    };
    cruise([[102, 60]], 0.9, 25);
  });
  await shot('truck2');
  await ev(() => cruise([[102, 60]], 20, 25));
  ok(
    'the view leaves the garage under its ceiling',
    await ev(() => tops.length > 5 && Math.max(...tops) < ROOM.cut * LIFE - 0.9),
    await ev(() => [tops.length, Math.max(...tops)]),
  );
  await shot('truck3');
  ok('out of the garage', (await ev(() => step_())) === 'Turn left into the street', await ev(() => [F.ride.x - HOME.x, F.ride.y - HOME.y, F.ride.v]));
  await ev(() =>
    cruise(
      [
        [112, -2],
        [160, 0],
        [250, 0],
      ],
      40,
    ),
  );
  ok(
    'left into the street',
    (await ev(() => step_())) === 'Follow the street down to the stop sign',
    await ev(() => [F.ride.x - HOME.x, F.ride.y - HOME.y, F.ride.h]),
  );
  await ev(() => {
    window.way = [];
    for (let d = 0; d < 1600; d += 30) {
      const a = smoothAlong(STREET, d);
      if (a.x > F.ride.x - HOME.x + 20 && a.y < 740) way.push([a.x, a.y]);
    }
    cruise(way.slice(0, 9), 30);
  });
  await shot('drive');
  await ev(() => cruise(way.slice(9), 90));
  await ev(() => cruise([[726, 742]], 20, 20));
  ok('down to the stop sign', (await ev(() => step_())) === 'Stop at the sign', await ev(() => [F.ride.x - HOME.x, F.ride.y - HOME.y]));
  await ev(() => {
    for (let k = 0; k < 40 && step_() === 'Stop at the sign'; k++) {
      if (F.ride.v > 1) keys.add('s');
      else keys.clear();
      run(0.1);
    }
    keys.clear();
  });
  ok('stopped', (await ev(() => step_())) === 'Turn right, and leave Valley Township', await ev(() => F.ride.v));
  await shot('sign');
  await ev(() =>
    cruise(
      [
        [712, 790],
        [640, 800],
        [500, 800],
        [330, 800],
      ],
      60,
    ),
  );
  ok('and away, three and a half years on', await ev(() => FILM.on && !STAGE && !F.ride && UI.intro && /Waterfall was the word/.test($('film').textContent)));
  ok(
    'the valley is as it was',
    await ev(
      w =>
        G.teams.length === 6 && G.camp.parts !== 0 && OPEN.length === w[1] && Math.abs(SOLIDS.length - w[0]) < 3 && !HOME.grp.visible && HERO.id === 'rachel',
      was,
    ),
    await ev(w => [G.teams.length, OPEN.length, SOLIDS.length, w], was),
  );
  await ev(() => save());
  ok('nothing is saved meanwhile', (await ev(() => JSON.parse(localStorage.getItem(SAVE)).t)) === 5000);

  // with N alone, as each of the six
  for (const id of ['brad', 'derek', 'jake', 'emily', 'amanda']) {
    const end = await ev(id => {
      closeIntro();
      startIntro();
      beHero(id);
      endFilm();
      let n = 0;
      for (; n < 20 && !FILM.on; n++) {
        run(0.2);
        introKey('n');
        run(0.2);
      }
      return [n, FILM.on, !STAGE, HERO.id === id, G.teams.length];
    }, id);
    ok(`${id} can skip each lesson`, end[1] && end[2] && end[3] && end[4] === 6, end);
  }
  // leaving in the middle
  await ev(() => {
    closeIntro();
    startIntro();
    beHero('jake');
    endFilm();
    run(0.5);
  });
  await p.click('#coach [data-in=all]');
  ok(
    'the whole intro can be skipped from the house',
    await ev(
      () =>
        !UI.intro && !STAGE && !UI.field && G.t === 450 && G.teams.length === 6 && P('jake').weapon !== 'none' && !document.body.classList.contains('athome'),
    ),
  );
  // a game saved under the names they had before
  const old = fs.readFileSync(path.join(__dirname, 'old-save.json'), 'utf8');
  ok(
    'an older game carries on under the new names',
    await ev(s => {
      localStorage.setItem(SAVE, s);
      const g = loadSave(),
        ids = g.people.map(p => p.id);
      return (
        CAST.every(id => ids.includes(id)) &&
        g.people.find(p => p.id === 'emily').name === 'Emily Marsh' &&
        !/\b(Ruth|Dean|Nora|Jude|June(?! Lee)|"ruth"|"sam")\b/.test(JSON.stringify(g))
      );
    }, old),
  );
  ok('no errors', !errs.length, errs);
  await b.close();
  srv.close();
  if (bad) process.exit(1);
})().catch(e => {
  console.log(e);
  process.exit(1);
});
