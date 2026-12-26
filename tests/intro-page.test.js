// The story intro in the real page: scenes, the hunt, the night at the radio, the first lessons on the map. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/intro';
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
        window.watchFoe = (max, how) => {
          const i = IN.i;
          Object.assign(V, { ads: false, glass: false, [how]: true });
          for (let s = 0; s < max && IN.i === i; s += 0.1) {
            const f = F.foes.find(q => q.seen);
            if (f) face(f.x, f.y, 6);
            run(0.1);
          }
        };
      }),
    shot = async n => {
      await ev(() => see());
      await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 82 });
    };
  await p.goto(home);
  await ready();
  await tools();

  // picked up where home-page.test.js leaves off
  await ev(() => {
    newGame(7);
    G.t = 5000;
    localStorage.setItem(SAVE, JSON.stringify(G));
    showTitle('start');
  });
  await p.screenshot({ path: `${out}/title.jpg`, type: 'jpeg', quality: 82 });
  await ev(() => {
    startIntro();
    beHero('emily');
    afterHome();
  });
  const said = await ev(() => {
    const t = [];
    let last = '';
    for (let s = 0; s < 120 && FILM.i < FILM.shots.length - 1; s += 0.5) {
      run(0.5);
      if (($('filmTale').textContent || $('filmSay').textContent) !== last) t.push((last = $('filmTale').textContent || $('filmSay').textContent));
    }
    return t;
  });
  ok('the years between play by themselves to the first choice', said.length >= 8, said.length);
  ok('and wait there', await ev(() => (run(15), FILM.on && !!$('filmAsk').querySelector('button'))));
  await ev(() => save());
  ok('nothing is saved meanwhile', (await ev(() => JSON.parse(localStorage.getItem(SAVE)).t)) === 5000);
  const shots = await ev(() => BRIDGE().map(q => !!q.cam));
  for (let i = 1; i < shots.length; i++)
    if (shots[i]) {
      await ev(i => {
        playFilm(BRIDGE());
        FILM.i = i - 1;
        nextShot();
        FILM.s = FILM.secs * 0.6;
      }, i);
      await shot('film-' + i);
    }
  await p.keyboard.press('Escape');
  await p.keyboard.press('Space');

  // the hunt
  ok('the scene hands over to Emily, with Brad beside her', await ev(() => !FILM.on && F.who === 'emily' && F.men.length === 2));
  ok('the first lesson is looking round', (await ev(() => step_())) === 'Look round');
  await p.keyboard.press('v');
  ok('the story cannot be left by accident', await ev(() => !!UI.field));
  await ev(() => {
    run(0.6);
    V.fyaw += 0.8;
    run(0.3);
  });
  await ev(() => hike(25));
  ok('walking', (await ev(() => step_())) === 'Run to the next one');
  await ev(() => hike(25, true));
  ok('running', (await ev(() => step_())) === 'Sneak the last part');
  const mag = await ev(() => {
    run(1.6);
    const n = me().mag;
    F.trigger = true;
    run(0.2);
    F.trigger = false;
    return [n, me().mag, $('say').textContent];
  });
  ok('no shot before its time', mag[0] === mag[1] && /Save it/.test(mag[2]), mag);
  await p.keyboard.press('z');
  await ev(() => hike(70));
  ok('sneaking', (await ev(() => step_())) === 'Shoot the deer', await ev(() => [me().x, me().y]));
  await ev(() => {
    V.ads = true;
    run(1);
    face(DEER.at.x, DEER.at.y);
  });
  await shot('deer');
  await ev(() => {
    face(DEER.at.x + 20, DEER.at.y);
    F.trigger = true;
    run(0.1);
    F.trigger = false;
    run(3);
  });
  ok('a miss leaves the deer standing once', await ev(() => DEER.mood === 'look' && IN.miss === 1));
  await ev(() => {
    face(DEER.at.x, DEER.at.y);
    F.trigger = true;
    run(0.1);
    F.trigger = false;
    run(1);
  });
  ok('a hit brings it down', await ev(() => DEER.mood === 'down' && step_().startsWith('Hide')), await ev(() => [DEER.mood, step_()]));
  await ev(() => {
    V.ads = false;
    hike(60);
    run(1.5);
  });
  ok('the patrol comes once they lie still', await ev(() => step_().startsWith('Look at them') && !!IN.patrol));
  await ev(() => {
    run(1);
    IN.patrol.p.fight = { x: 0, y: 0 };
    run(0.3);
  });
  ok('being seen starts that part again', await ev(() => !IN.patrol.p.fight && step_().startsWith('Look at them') && F.men.every(m => !m.down)));
  await ev(() => {
    run(9);
    const f = F.foes.find(q => q.seen) || IN.patrol.p;
    face(f.x, f.y, 6);
  });
  await shot('hide');
  await ev(() => watchFoe(12, 'glass'));
  ok('counting them through the binoculars', await ev(() => step_().startsWith('Hold your sights')));
  await ev(() => watchFoe(12, 'ads'));
  await shot('sights');
  ok('sights on one, held', await ev(() => step_().startsWith('Let them pass')));
  ok('and nobody was shot at', await ev(() => F.foes.length === 6 && !G.patrols[0].fight));
  await ev(() => {
    V.ads = false;
    for (let k = 0; k < 90 && !FILM.on; k++) run(1);
  });
  ok('they walk past, and night falls', await ev(() => FILM.on && !UI.got === false));
  await p.keyboard.press('Escape');
  await p.keyboard.press('Space');

  // the radio
  ok('the radio room, at night', await ev(() => UI.room && isNight() && step_() === 'Look round the radio room'));
  await ev(() => {
    run(0.5);
    keys.add('d');
    run(0.6);
    keys.clear();
    TV.yaw = 0;
  });
  await shot('tent');
  await p.click('#gl', { position: { x: 700, y: 480 } });
  await ev(() => run(0.7));
  ok('sitting down at the set', await ev(() => UI.focus === 'radio' && step_() === 'Find the voice'), await ev(() => [UI.focus, step_()]));
  await ev(() => see());
  const r = await ev(() => {
      const q = dial.getBoundingClientRect();
      return [q.left, q.top, q.width, q.height];
    }),
    at = f => [r[0] + ((30 + ((f - 144) / 12) * 580) / 640) * r[2], r[1] + r[3] * 0.6];
  await p.mouse.move(...at(145.1));
  await p.mouse.down();
  await p.mouse.move(...at(146.9));
  await ev(() => run(0.3));
  ok('halfway there is a voice in it', /voice/.test(await ev(() => $('say').textContent)));
  await p.mouse.move(...at(147.33));
  await p.mouse.up();
  await ev(() => run(0.8));
  ok('the dial finds the call', await ev(() => step_() === 'Listen'), await ev(() => G.camp.freq));
  await ev(() => run(0.1));
  await shot('voice');
  await ev(() => {
    for (let k = 0; k < 6; k++) {
      $('say').until = 0;
      run(0.6);
    }
  });
  ok('it breaks off, and there is a choice', !!(await p.$('[data-do=quiet]')));
  await p.click('[data-do=call]');
  ok('Jake stops you calling back', /No!/.test(await ev(() => $('say').textContent)));
  await p.waitForFunction(() => FILM.on);
  await ev(() => {
    FILM.s = 2;
  });
  await shot('last-signal');
  await p.keyboard.press('Escape');
  await ev(() => FILM.on && endFilm());

  // the real game, and its lessons
  ok(
    'the real game begins, on day 1 and paused',
    await ev(() => !UI.intro && !UI.field && !UI.room && !FILM.on && G.t === 450 && !UI.speed && G.patrols.length === 2 && G.teams.length === 6),
  );
  const lesson = () => ev(() => (guideStep(), G.guide ? $('coach').querySelector('b').textContent : ''));
  ok('lesson: the map', /Look over/.test(await lesson()));
  await shot('map');
  await ev(() => (V.tx += 100));
  ok('lesson: picking people', /Pick Emily/.test(await lesson()));
  await p.keyboard.press('1');
  await p.keyboard.press('Shift+3');
  ok('lesson: a group', /one group/.test(await lesson()), await ev(() => UI.sel));
  await p.keyboard.press('g');
  ok('lesson: a walkie-talkie', /walkie/.test(await lesson()));
  await ev(() => (save(), useSave(JSON.parse(localStorage.getItem(SAVE)))));
  ok('a saved game keeps its place in the lessons', /walkie/.test(await lesson()));
  await p.keyboard.press('k');
  await lesson();
  await shot('kit');
  await ev(() => {
    openKit(false);
    pairOf().radio = 'frs';
  });
  ok('lesson: Flag Pond', /Flag Pond/.test(await lesson()));
  await shot('send');
  await ev(() => order(pairOf(), [{ kind: 'meet', x: PLACE.FLAGPOND.x, y: PLACE.FLAGPOND.y, place: 'FLAGPOND' }]));
  ok('lesson: the radio tent', /Jake/.test(await lesson()), await ev(() => JSON.stringify([pairOf().tasks, pairOf().plan])));
  await p.keyboard.press('r');
  ok('lesson: a better key', /key/.test(await lesson()));
  await ev(() => focusTent('code'));
  await shot('key');
  await p.click('#coach [data-in=next]');
  await p.keyboard.press('r');
  ok('lesson: time', /time run/.test(await lesson()));
  await ev(() => {
    setSpeed(3);
    run(4);
  });
  ok('the last word', /up to you/.test(await lesson()), await lesson());
  await p.click('#coach [data-in=all]');
  ok('and the lessons stop', await ev(() => $('coach').hidden && !G.guide));

  // the short way
  await p.reload();
  await ready();
  await tools();
  await p.click('#ti');
  await p.click('[data-cast=all]');
  ok('it can be skipped before it starts', await ev(() => !UI.intro && $('cast').hidden && G.t === 450));
  await ev(() => showTitle('start'));
  await p.click('#ti');
  await p.keyboard.press('2');
  ok('a number picks a character', await ev(() => HERO.id === 'derek' && FILM.on));
  await ev(() => run(1));
  await p.click('[data-film=all]');
  ok(
    'the whole intro can be skipped',
    await ev(() => !UI.intro && !FILM.on && !UI.field && G.t === 450 && !$('coach').hidden && !document.body.classList.contains('onfoot')),
  );
  await p.goto(home + '?demo');
  await ready();
  ok('the demo starts without the story', await ev(() => !$('ti') && !!$('tn')));
  ok('no errors', !errs.length, errs);
  await b.close();
  srv.close();
  if (bad) process.exit(1);
})().catch(e => {
  console.log(e);
  process.exit(1);
});
