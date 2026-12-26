// Save slots, settings and the controller in the real page. node settings-page.test.js <folder>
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
    p = await b.newPage({ viewport: { width: 1366, height: 900 } }),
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
    window.__pad = null; // the test's own controller
    navigator.getGamepads = () => [window.__pad];
  });
  const ev = (f, a) => p.evaluate(f, a),
    home = 'http://localhost:' + srv.address().port + '/',
    open = async () => {
      await p.goto(home);
      await p.waitForFunction(() => window.__ls);
    },
    shot = async n => {
      await ev(() => {
        __ls.draw();
        __ls.drawTop();
        __ls.drawLog();
        __ls.drawLeft(true);
      });
      await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 80 });
    };

  // ---- Every key the game listens to can be changed ----
  await open();
  const src = n => fs.readFileSync(path.join(root, n), 'utf8'),
    part = (s, a, z) => s.slice(s.indexOf(a), s.indexOf(z, s.indexOf(a))),
    used = s => [...new Set([...s.matchAll(/\bk === '(.[a-z]*)'/g)].map(m => m[1]))].filter(k => !/^(escape|enter|[0-9]|`)$/.test(k)),
    inList = at => ev(at => BINDS.filter(b => b.at === at || b.at === 'both').map(b => b.k), at),
    foot = await inList('foot'),
    map = await inList('map');
  // M does nothing on foot
  const f1 = used(part(src('field.js'), 'function fieldKey(', '\n}\n')).filter(k => k !== 'm' && !foot.includes(k)),
    // the first part of the list in ui.js is for both
    f2 = used(part(src('ui.js'), 'const S_ = sels();\n  if (k ===', '\n});')).filter(k => !map.includes(k));
  check('every key on foot is in the settings', !f1.length, f1.join());
  check('every key on the map is in the settings', !f2.length, f2.join());
  const raw = src('style.css')
    .match(/font(-size)?:[^;]*px[^;]*;/g)
    .filter(q => !q.includes('var(--text)') && !q.includes('12px/12px'));
  check('every text in the style sheet grows with the setting', !raw.length, raw.join(' '));

  // ---- The game Brad has now carries over: one save, written by the version before this ----
  await ev(() => {
    newGame(77);
    G.t = 5000;
    localStorage.clear();
    localStorage.setItem('last-signal-save-2', JSON.stringify(G));
  });
  await open();
  check('an earlier save is offered', /Continue, day 4/.test(await p.textContent('#tc')), await p.textContent('#tc'));
  await shot('set1-title');
  await p.click('#tl');
  check('and can be put in a slot from the title', (await p.textContent('.slot >> nth=0')).includes('Day 4'));
  await p.click('[data-save="1"]');
  check('it says so', /Saved in slot 1/.test(await p.textContent('[role=status] >> nth=-1')) || /Saved in slot 1/.test(await p.textContent('#titleCard')));
  await p.click('[data-page-back]');
  check('back leads to the title', await p.isVisible('#tc'));
  await p.click('#tc');
  check('the earlier game goes on', await ev(() => G.seed === 77 && G.t === 5000 && !UI.title));

  // ---- Slots ----
  await ev(() => (G.t = 9000));
  await p.click('#bMore');
  await p.click('#bSaves');
  await shot('set2-saves');
  await p.click('[data-save="2"]');
  await ev(() => (G.t = 12000));
  await p.click('[data-save="2"]');
  check('a used slot asks first', await p.isVisible('[data-yes="save2"]'));
  await shot('set3-replace');
  await p.click('[data-no]');
  check('cancel keeps it', await ev(() => loadSave(slotKey(2)).t === 9000));
  await p.click('[data-load="1"]');
  check('loading warns of the game that would be lost', /day 9, .* will be lost/.test(await p.textContent('#titleCard')));
  await p.click('[data-no]');
  await p.click('[data-save="3"]');
  await p.click('[data-load="1"]');
  check('but not when it is in a slot', await ev(() => !UI.title && G.t === 5000 && UI.speed === 0 && !('savedAt' in G)));
  check('the automatic save follows the loaded game', await ev(() => loadSave().t === 5000));
  check('slots stay apart', await ev(() => [1, 2, 3].map(n => loadSave(slotKey(n)).t).join() === '5000,9000,12000'));
  await ev(() => {
    goWith(G.teams[0]);
    F.hot = () => true;
  });
  await ev(() => openSaves());
  check('no saving under fire', (await p.textContent('#titleCard')).includes('while they are shooting') && (await p.isDisabled('[data-save="1"]')));
  await p.click('[data-load="2"]');
  if (await p.isVisible('[data-yes="load2"]')) await p.click('[data-yes="load2"]');
  check('loading leaves the fight', await ev(() => !UI.field && !document.body.classList.contains('onfoot') && G.t === 9000));
  await open();
  await p.click('#tc');
  await ev(() => {
    G.over = { win: false, text: 'The radio is lost.' };
    showTitle('end');
  });
  check('the end erases only the automatic save', await ev(() => !localStorage.getItem(SAVE) && anySlot()));
  await p.click('#tl');
  await p.click('[data-page-back]');
  check('and back shows the end again', /Off the air/.test(await p.textContent('#titleCard')));
  await p.click('#tl');
  await p.click('[data-load="3"]');
  check('a slot can be loaded after it', await ev(() => !UI.title && G.t === 12000 && !G.over));
  const big = await ev(() => {
    // the largest games seen in 21 days of play are 200,000 letters
    const was = JSON.stringify(G),
      n = 400000;
    G.pad_ = 'x'.repeat(n);
    save();
    SETUI.from = null;
    const ok = [1, 2, 3].every(n => saveSlot(n));
    delete G.pad_;
    const kept = Object.entries(localStorage).reduce((s, [k, v]) => s + v.length, 0);
    G = JSON.parse(was);
    save();
    return { ok, kept };
  });
  check('four games twice as large as any seen fit', big.ok, big.kept + ' letters');
  const full = await ev(() => {
    const f = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
    const r = saveSlot(1);
    UI.noSave = false;
    save();
    Storage.prototype.setItem = f;
    return [r, document.getElementById('toast').textContent, loadSave(slotKey(1)) !== null];
  });
  check('a full browser is told, and the old save stays', full[0] === false && /not being saved/.test(full[1]) && full[2]);

  // ---- Settings ----
  const kept = await ev(() =>
    [
      { keys: { 'foot:e': 'f', 'foot:f': 'e', 'foot:z': 'arrowdown' } }, // kept before F became the key for everything
      { as: 2, keys: { 'foot:f': 'e' } },
    ].map(o => {
      readSettings(o);
      const k = ['foot:f', 'foot:x', 'foot:z'].map(i => boundTo(bindOf(i))).join(' ');
      readSettings({});
      return k;
    }),
  );
  check('F uses things and X breaks away, for those with kept keys too', kept[0] === 'f x arrowdown' && kept[1] === 'e x z', kept.join());
  check('Q and E are free on foot', await ev(() => !BINDS.some(b => b.at !== 'map' && /^[qe]$/.test(b.k))));
  await ev(() => (toast(''), setSpeed(3)));
  await p.click('#bMore');
  await p.click('#bSet');
  check('settings stop the clock', await ev(() => UI.speed === 0));
  await shot('set4-settings');
  const press = async (id, key) => {
    await p.click(`[data-key="${id}"]`);
    await p.keyboard.press(key);
  };
  await press('map:m', 'b');
  check('a key can be changed', (await p.textContent('[data-key="map:m"]')) === 'B');
  await press('both:v', 'g');
  check('two keys trade places in both places', await ev(() => ['both:v', 'map:g', 'foot:g'].map(i => boundTo(bindOf(i))).join() === 'g,v,v'));
  await press('foot:f', 'Escape');
  check('Esc leaves a key as it was', await ev(() => UI.title && boundTo(bindOf('foot:f')) === 'f'));
  await press('foot:x', 'f');
  await press('foot:z', 'ArrowDown');
  await press('foot:shift', 'q');
  const twice = await ev(() =>
    ['foot', 'map'].every(at => {
      const L = BINDS.filter(b => b.at === at || b.at === 'both').map(boundTo);
      return new Set(L).size === L.length;
    }),
  );
  check('no key does two things', twice);
  await p.locator('[data-key="foot:x"]').scrollIntoViewIfNeeded();
  await shot('set5-keys');
  await ev(() => {
    const s = document.querySelector('[data-slide=mouse]');
    s.value = 200;
    s.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.keyboard.press('Escape');
  check('Esc closes the page and the clock goes on as before', await ev(() => !UI.title && UI.speed === 3));
  await p.keyboard.press('m');
  const m1 = await ev(() => !!V.flat);
  await p.keyboard.press('b');
  check('the new key works on the map, the old one does not', !m1 && (await ev(() => V.flat)));
  await p.keyboard.press('b');
  await ev(() => pickTeams([G.teams[0].id]));
  await p.keyboard.press('g');
  check('and takes you on foot', await ev(() => !!UI.field));
  const move = await ev(() => {
    const t = [];
    for (const [s, f] of [
      [1, false],
      [2, false],
      [2, true],
    ]) {
      Object.assign(SET, { mouse: s, flip: f });
      Object.assign(V, { fyaw: 0, fpitch: 0, moveT: 0 });
      lookBy(20, 10);
      t.push([V.fyaw, V.fpitch]);
    }
    SET.flip = false;
    return t;
  });
  check('mouse speed and upside down', Math.abs(move[1][0] / move[0][0] - 2) < 1e-6 && Math.abs(move[2][1] + move[1][1]) < 1e-9);
  const words = await ev(() => {
    openPanel(true);
    fieldHud();
    return [
      keyWords('Break away (X). Press Z. Throw a grenade (I), press F. I-26, AR-15 <b title="F">x</b>', 'foot'),
      document.getElementById('ford').textContent,
      helpText(),
    ];
  });
  check('texts name the new keys', words[0] === 'Break away (F). Press Down arrow. Throw a grenade (I), press X. I-26, AR-15 <b title="F">x</b>', words[0]);
  check('and so do the buttons', /Break away \(F\)/.test(words[1]));
  check('and how to play', /and press X\. It works/.test(words[2]) && /press G to go with them/.test(words[2]) && /Down arrow sneaks/.test(words[2]));
  await ev(() => openPanel(false));
  await p.keyboard.down('ArrowDown');
  await p.keyboard.up('ArrowDown');
  const sn = await ev(() => UI.sneak);
  await p.keyboard.press('z');
  check('a named key can be used, the old one is dead', sn === (await ev(() => UI.sneak)));
  await p.keyboard.down('w');
  await p.keyboard.down('q');
  const run = await ev(() => ((UI.sneak = false), fieldKeys(0.03), UI.field.drive.gait));
  await p.keyboard.up('q');
  await p.keyboard.up('w');
  check('running moved to another key, and nothing stays down', run === 'fast' && (await ev(() => !keys.size)), run);
  await open();
  check('settings are kept', await ev(() => boundTo(bindOf('both:v')) === 'g' && SET.mouse === 2));
  await ev(() => {
    localStorage.setItem(SET_AT, JSON.stringify({ keys: { 'foot:g': 't', 'foot:z': 'enter' }, mouse: 'x', text: 40 }));
    readSettings(JSON.parse(localStorage.getItem(SET_AT)));
  });
  check('a damaged entry falls back to normal', await ev(() => !Object.keys(SET.keys).length && SET.mouse === 1 && SET.text === 1));
  await ev(() => (keepSettings(), showTitle('start')));

  // ---- Text size and volume ----
  await p.click('#ts');
  await p.click('[data-set=text][data-v="1.35"]');
  await ev(() => {
    const s = document.querySelector('[data-slide=sound]');
    s.value = 45;
    s.dispatchEvent(new Event('input', { bubbles: true }));
  });
  check('volume', (await ev(() => UI.sound)) === 0.45 && (await p.textContent('#bSnd')) === 'Sound 45%');
  await shot('set6-large-settings');
  await p.click('[data-page-back]');
  await p.click('#tc');
  await ev(() => (pickTeams([G.teams[0].id]), toast('')));
  await shot('set7-large-map');
  const fit = await ev(() => {
    const r = i => document.getElementById(i).getBoundingClientRect(),
      [l, o, g] = ['left', 'orders', 'right'].map(r);
    return { over: l.right > o.left || (o.right > g.left && o.top < g.bottom), size: getComputedStyle(document.body).fontSize };
  });
  check('large text: the panels do not cover each other', !fit.over && fit.size === '20.25px', JSON.stringify(fit));
  await ev(() => (goWith(G.teams[0]), openPanel(true)));
  await shot('set8-large-foot');
  await ev(() => ((SET.text = 1), keepSettings(), leaveField(' '), toast('')));

  // ---- The controller ----
  // for now the game is played with keyboard and mouse alone: a controller, pushed all the way, does nothing
  const offNow = await ev(() => {
    window.__pad = {
      connected: true,
      id: 'Test pad (STANDARD GAMEPAD)',
      index: 0,
      mapping: 'standard',
      axes: [1, 1, 1, 1],
      buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 0, value: i === 0 ? 1 : 0 })),
    };
    for (let i = 0; i < 5; i++) padStep(1 / 60);
    const o = { on: PAD.on, stick: !!PAD.stick, words: padFound() };
    window.__pad = null;
    padStep(1 / 60);
    PADSET.on = true; // the rest of this part tries what is switched off
    return o;
  });
  check(
    'controllers are switched off: one that is connected does nothing, and the settings say so',
    !offNow.on && !offNow.stick && /switched off/.test(offNow.words),
    JSON.stringify(offNow),
  );
  const pad = (axes = [], down = []) =>
      ev(
        ([a, d]) => {
          window.__pad = {
            connected: true,
            id: 'Test pad (STANDARD GAMEPAD)',
            index: 0,
            mapping: 'standard',
            axes: [0, 1, 2, 3].map(i => a[i] || 0),
            buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: d.includes(i), value: d.includes(i) ? 1 : 0 })),
          };
          padStep(1 / 60);
        },
        [axes, down],
      ),
    tap = async i => (await pad([], [i]), await pad()),
    point = sel =>
      ev(s => {
        const r = document.querySelector(s).getBoundingClientRect();
        PAD.x = r.left + r.width / 2;
        PAD.y = r.top + r.height / 2;
      }, sel);
  await pad();
  check('a controller that nobody touches takes nothing over', await ev(() => !PAD.on));
  await pad([1, 0]);
  check('a moved stick shows the pointer', await p.isVisible('#padcur'));
  await ev(() => pickTeams([]));
  await tap(15);
  check('the cross picks a person', await ev(() => UI.sel.length === 1));
  await point('#bMore');
  await tap(0);
  await point('#bSet');
  await tap(0);
  check('the pointer clicks buttons', await ev(() => UI.title && document.getElementById('titleCard').dataset.page === 'settings'));
  await point('[data-slide=stick]');
  await ev(() => (PAD.x += 60));
  await tap(0);
  check('and moves sliders', await ev(() => SET.stick > 1.3), await ev(() => SET.stick));
  await ev(() => ((SET.stick = 1), keepSettings()));
  await shot('set9-pad-settings');
  await tap(1);
  check('B goes back', await ev(() => !UI.title));
  const went = await ev(() => {
    pickTeams([G.teams[1].id]);
    placeCam();
    const t = G.teams[1],
      q = proj({ x: t.x + 260, y: t.y + 120 }.x, t.y + 120, 0);
    PAD.x = clamp(q.x, 420, 900);
    PAD.y = clamp(q.y, 200, 600);
    return document.elementFromPoint(PAD.x, PAD.y).id;
  });
  await tap(2);
  check('X on the map sends them', went === 'ov' && (await ev(() => !document.getElementById('menu').hidden || G.teams[1].tasks.length > 0 || !!toastT)), went);
  await ev(() => (document.getElementById('menu').hidden = true));
  await ev(() => pickTeams([G.teams[0].id]));
  await tap(3);
  check('Y goes on foot, without a pointer', (await ev(() => !!UI.field)) && !(await p.isVisible('#padcur')));
  await pad([0, -1, 0.8, 0]);
  const wk = await ev(() => {
    const y = V.fyaw;
    padStep(1 / 60);
    fieldKeys(1 / 60);
    const d = UI.field.drive;
    return { turned: V.fyaw - y, ahead: d.x * Math.sin(V.fyaw) - d.y * Math.cos(V.fyaw), gait: d.gait };
  });
  check('sticks walk and look', wk.turned > 0.005 && wk.ahead > 0.99, JSON.stringify(wk));
  await ev(() => (UI.sneak = false));
  await pad([0, -1], [10]);
  await pad([0, -1]);
  check('the left stick pressed runs', await ev(() => (fieldKeys(1 / 60), UI.field.drive.gait === 'fast')));
  await pad([], [6]);
  const aimUp = await ev(() => V.ads);
  await pad([], [6, 7]);
  const fire = await ev(() => F.trigger);
  await pad();
  check('LT aims and RT shoots, and both let go', aimUp && fire && (await ev(() => !V.ads && V.let)));
  check('texts name the buttons', (await ev(() => keyWords('Search (F). W A S D', 'foot'))) === 'Search (X button). Left stick');
  await tap(8);
  check('the View button opens the orders with a pointer', (await ev(() => V.panel)) && (await p.isHidden('#padcur')) === false);
  await shot('set10-pad-foot');
  await tap(8);
  check('and closes them', await ev(() => !V.panel));
  await ev(() => (document.getElementById('meet').hidden = false));
  await pad();
  check('a question on foot brings the pointer', await p.isVisible('#padcur'));
  await ev(() => (document.getElementById('meet').hidden = true));
  await pad();
  await tap(9);
  check('the Menu button pauses', await ev(() => UI.speed === 0));
  await p.keyboard.press('l');
  check('a key brings the keyboard back', await ev(() => !PAD.on));
  // a stick that is held or lies off the middle when the keyboard takes over does not take it back
  await pad([0, -1]);
  await p.keyboard.press('l');
  const yaw0 = await ev(() => V.fyaw);
  for (let i = 0; i < 5; i++) await pad([0, -1, 0.3, 0]);
  check('after a key, a stick that only lies where it lay leaves the keyboard in charge', await ev(y => !PAD.on && !PAD.stick && V.fyaw === y, yaw0));
  await pad([0, 0.2]);
  await pad([0, 1]);
  check('and a stick that is really pushed takes over again', await ev(() => PAD.on));
  await p.keyboard.press('l');
  // Windows calls many things a controller: a wheel or a flight stick whose axes rest at the end of their travel
  const odd = await ev(() => {
    const y = V.fyaw,
      L = lead(),
      at = [L.x, L.y];
    PAD.rest = null;
    for (let i = 0; i < 30; i++) {
      window.__pad = {
        connected: true,
        id: 'Some wheel',
        index: 1,
        mapping: '',
        axes: [0.4, -1, -1, 1, 0.7],
        buttons: Array.from({ length: 12 }, () => ({ pressed: false, value: 0 })),
      };
      padStep(1 / 60);
      fieldKeys(1 / 60);
    }
    return { on: PAD.on, stick: PAD.stick, turned: V.fyaw - y, drive: [UI.field.drive.x, UI.field.drive.y], found: padFound() };
  });
  check('a device that is no game controller moves nothing', !odd.on && !odd.stick && odd.turned === 0 && !odd.drive[0] && !odd.drive[1], JSON.stringify(odd));
  check('and the settings say so', /not a game controller/.test(odd.found), odd.found);
  // a real one whose sticks were off the middle when it was plugged in
  const worn = await ev(() => {
    const y = V.fyaw,
      mk = (axes, down = []) => ({
        connected: true,
        id: 'Worn pad',
        index: 2,
        mapping: 'standard',
        axes,
        buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 })),
      });
    PAD.rest = null;
    for (let i = 0; i < 20; i++) {
      window.__pad = mk([0.24, 0, 0.3, -1]);
      padStep(1 / 60);
      fieldKeys(1 / 60);
    }
    const quiet = !PAD.on && V.fyaw === y;
    window.__pad = mk([0.24, 0, 0.3, -1], [4]);
    padStep(1 / 60);
    const on = PAD.on;
    for (let i = 0; i < 20; i++) {
      window.__pad = mk([0.24, 0, 0.3, -1]);
      padStep(1 / 60);
      fieldKeys(1 / 60);
    }
    const still = V.fyaw === y && !PAD.stick;
    window.__pad = mk([0.24, 0, 1, -1]);
    padStep(1 / 60);
    const turns = V.fyaw !== y;
    if (V.glass) lookFar(false);
    return { quiet, on, still, turns };
  });
  check(
    'a worn stick is measured from where it rests, and one stuck at its end is not read',
    worn.quiet && worn.on && worn.still && worn.turns,
    JSON.stringify(worn),
  );
  await ev(() => {
    window.__pad = null;
    padStep(0.1);
    leaveField(' ');
    navigator.getGamepads = () => {
      throw new DOMException('no', 'SecurityError');
    };
    padStep(0.1);
  });
  check('a page that forbids controllers goes on', await ev(() => PAD.barred));

  // ---- The story: settings stop it, and it goes on after ----
  await ev(() => showTitle('start'));
  await p.click('#ti');
  await ev(() => {
    beHero('derek');
    closeIntro();
    storyGame();
    hunt();
  });
  await p.waitForSelector('#coach [data-in=set]');
  await ev(() => document.querySelector('#coach [data-in=set]').click());
  check('settings open from a lesson', await ev(() => UI.title && UI.intro));
  await ev(() => document.querySelector('[data-page-back]').click());
  check('and lead back to it', await ev(() => !UI.title && UI.intro && !!UI.field));
  console.log(errs.length ? errs.length + ' failed: ' + errs.join(' | ') : 'all good');
  await b.close();
  srv.close();
  process.exit(errs.length ? 1 : 0);
})();
