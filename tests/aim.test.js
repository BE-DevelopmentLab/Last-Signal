// Aiming on foot in the real page: the gun shoots where the cross is, near and far, and the mouse does what it should. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/aim';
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
  await p.waitForFunction(() => window.__ls && typeof FG !== 'undefined' && FG && !lateModels, null, { timeout: 30000 });
  await p.click('#tn');
  await p.evaluate(() => {
    group(['DEREK', 'BRAD'].map(teamOf));
    pickTeams([G.teams.find(t => t.people.includes('brad')).id]);
    G.t = 11 * 60;
    P('brad').sight = 'pr1'; // or it is one of two by chance
    for (const q of G.patrols) Object.assign(q, { x: 60, y: 60, path: [], mode: 'rest', until: 1e9, truck: false });
  });
  await p.keyboard.press('v');
  let bad = 0;
  const check = (name, ok, more = '') => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, more);
  };
  // Brad in the open with two soldiers up ahead, one behind the other and a little to the side, who stand still
  await p.evaluate(() => {
    const t = UI.field;
    let q = null;
    for (let i = 0; i < 900 && !q; i++) {
      const o = { x: 2500 + ((i * 137.5) % 5000), y: 2500 + ((i * 71.3) % 5000) };
      if (
        woodAt(o.x, o.y) < 0.05 &&
        riverD(o.x, o.y) > 200 &&
        !PLACES.some(r => dist(r, o) < 300) &&
        !stemList(o, 110).length &&
        !SOLIDS.some(r => dist(r, o) < 160) &&
        [30, 60, 90].every(d => Math.abs(hAt(o.x, o.y - d) - hAt(o.x, o.y)) < 6)
      )
        q = o;
    }
    Object.assign(t, q, { grace: 1e9 });
    F.men.forEach((m, i) => Object.assign(m, { x: q.x - i * 12, y: q.y + i * 8 }));
    bePerson('brad');
    F.cell = '';
    V.fyaw = 0;
    foesStep = () => {}; // the soldiers hold still: this is about where you aim, not what they do
    const L = lead();
    F.foes = [
      [6, -38, 'radio'],
      [16, -46, 'rifle'],
    ].map(([x, y, role], i) => ({
      ...soldier(G.patrols[0], role),
      p: G.patrols[0].id,
      i,
      x: L.x + x,
      y: L.y + y,
      h: 0,
      v: 0,
      hp: 100,
      cd: 0,
      rel: 0,
      kick: 0,
      seen: true,
    }));
    window.words = [];
    const old = octx.fillText.bind(octx);
    octx.fillText = (s, ...r) => (words.push(s), old(s, ...r));
    window.tick = (n = 8) => {
      for (let k = 0; k < n; k++) {
        fieldKeys(1 / 30);
        fieldTick(1 / 30);
        fieldCam(lead(), 1 / 30);
      }
    };
    // turns the view until the cross is on a place, as a player would
    window.lookAt = (o, up_, ads = true) => {
      V.ads = ads;
      tick();
      for (let k = 0; k < 6; k++) {
        const c = cam3.position,
          x = o.x - c.x,
          y = o.y - c.z;
        V.fyaw = Math.atan2(x, -y);
        V.fpitch = Math.atan2(c.y - footAt(o) - up_, Math.hypot(x, y));
        tick(2);
      }
      words.length = 0;
      __ls.draw();
      return { on: F.foes.indexOf(F.pick), words: words.join(' | '), fov: V.sF };
    };
    // fires n rounds with no luck in them and says which soldier each one hit
    window.fire = n => {
      const L = lead(),
        g = GUNS[P(L.id).weapon];
      return Array.from({ length: n }, () => {
        for (const f of F.foes) Object.assign(f, { hp: 1e6, dead: false, ar: 100 });
        return F.foes.indexOf(bullet(L, L.ah, 0, g.ammo, dist(L, F.aim), 'chest', F.foes, { z: F.aim.z }).q);
      });
    };
  });
  const shot = async n => {
    await p.evaluate(() => {
      __ls.draw();
      fieldHud();
      document.getElementById('toast').style.display = 'none';
    });
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 85 });
  };
  await p.evaluate(() => tick(20));
  let r = [];
  for (const h of [0.8, 4, 8]) r.push(await p.evaluate(h => lookAt(F.foes[0], h), h));
  check(
    'feet, chest and head all pick the same soldier',
    r.every(q => q.on === 0),
    r.map(q => q.on).join(),
  );
  check('the words under the cross say who and how far', /Radio operator, \d+ m/.test(r[1].words), r[1].words);
  check('holding the gun up brings the view closer', r[1].fov < 40, r[1].fov.toFixed(0) + ' degrees');
  await shot('1-clear');
  for (const h of [1, 4, 8]) {
    r = await p.evaluate(h => (lookAt(F.foes[0], h), fire(5)), h);
    check(
      `rounds land where the cross is, ${h} up`,
      r.every(q => q === 0),
      r.join(),
    );
  }
  r = await p.evaluate(() => {
    // the cross just over the head, and beside the arm
    lookAt(F.foes[0], 10.5);
    const over = fire(5);
    lookAt({ ...F.foes[0], x: F.foes[0].x - 3.4 }, 5);
    return [...over, ...fire(5)];
  });
  check(
    'and miss when it is off them',
    r.every(q => q !== 0),
    r.join(),
  );
  r = await p.evaluate(() => {
    lookAt(F.foes[0], 4.5);
    const L = lead();
    let hits = 0;
    for (let i = 0; i < 20; i++) {
      Object.assign(L, { cd: 0, rel: 0, mag: 20, shotT: -9, v: 0 });
      Object.assign(F.foes[0], { hp: 1e6, ar: 100, dead: false });
      F.shots = [];
      F.held = false;
      F.trigger = true;
      fStep(1 / 30);
      F.trigger = false;
      if (F.shots.some(s => s.hit && dist({ x: s.x1, y: s.y1 }, F.foes[0]) < 4)) hits++;
    }
    return hits;
  });
  check('with the spread a real shot has, most hit at 40 m', r >= 14, r + ' of 20');
  r = await p.evaluate(() => lookAt({ x: lead().x - 40, y: lead().y - 60 }, 1));
  check('nobody is named on open ground', r.on === -1 && !/Radio operator/.test(r.words), r.words);
  r = await p.evaluate(() => {
    const L = lead();
    SOLIDS.push({ o: { visible: true }, x: L.x + 3, y: L.y - 20, w: 14, d: 1, h: 7, r: 0, m: 'hard' });
    const w = SOLIDS[SOLIDS.length - 1];
    F.word = null;
    // the view is a little higher than the gun: low enough to see over, too high to shoot over
    let a;
    do {
      w.h -= 0.15;
      a = lookAt(F.foes[0], 4);
    } while (a.on !== 0 && w.h > 4);
    return { ...a, hit: fire(3) };
  });
  check('a wall stops the round, and the page says so', /A wall is in the way/.test(r.words) && r.hit.every(q => q === -1), r.words + ' ' + r.hit.join());
  await shot('2-blocked');
  // far off, through the scope of the hunting rifle
  r = await p.evaluate(() => {
    SOLIDS.pop();
    bePerson('derek');
    F.foes.length = 1;
    window.far_ = [];
    const L = lead(),
      f = F.foes[0];
    for (const d of [100, 200, 300, 420]) {
      // where nothing stands between them
      let q = null;
      for (let a = 0; a < 6.28 && !q; a += 0.05) {
        const o = { x: L.x + Math.sin(a) * d, y: L.y - Math.cos(a) * d };
        if (!inMap(o)) continue;
        Object.assign(f, o);
        if (canSee(L, f) && !wetAt(o.x, o.y) && lookAt(f, 4.5).on === 0) q = o;
      }
      if (!q) {
        far_.push([d, 'no line']);
        continue;
      }
      // hold over by what the round drops, as the marks in the scope show
      const drop = -pathAt(GUNS[P('derek').weapon].ammo, d) * LIFE;
      const see = lookAt(f, 4.5).on;
      far_.push([d, see, +drop.toFixed(1), (lookAt(f, 4.5 + Math.max(0, drop)), F.pick === f || (F.aim.z = footAt(f) + 4.5 + drop), fire(3).join())]);
    }
    return far_;
  });
  check(
    'a rifle hits as far as 420 m when you hold over for the drop',
    r.filter(q => q[1] !== 'no line').length >= 3 && r.every(q => q[1] === 'no line' || q[3] === '0,0,0'),
    JSON.stringify(r),
  );
  await p.evaluate(() => lookAt(F.foes[0], 4.5));
  await shot('3-scope');
  // the wheel, the shoulders, and a view that never moves by itself
  r = await p.evaluate(() => {
    const wheel = (f, n = 1) => {
        for (let i = 0; i < n; i++) fieldZoom(f);
        tick(20);
      },
      rest = () => (V.zoomT = -1e9),
      o = {},
      s = scopeSet(lead());
    lookAt(F.foes[0], 4.5);
    wheel(0.8, 30);
    o.most = [s.p, V.sF];
    // a mil on the glass is a mil of drop, at every power
    const px = () => pxPerRad() * MIL,
      want = () => {
        const q = V.v.set(F.foes[0].x, footAt(F.foes[0]) + 4.5, F.foes[0].y).project(cam3).y,
          w = V.v.set(F.foes[0].x, footAt(F.foes[0]) + 4.5 - dist(lead(), F.foes[0]) * MIL * 2, F.foes[0].y).project(cam3).y;
        return ((q - w) / 2) * V.H;
      };
    o.mil = [px() * 2, want()];
    wheel(1.25, 30);
    o.least = [s.p, s.over];
    rest();
    wheel(1.25);
    o.past = [s.over, scoped(), V.near > 4];
    rest();
    wheel(0.8);
    o.back = [s.over, scoped()];
    V.ads = false;
    wheel(1.25, 30);
    o.far = V.fD;
    wheel(0.8, 30);
    o.near = V.fD;
    V.fD = FIELD.dist;
    const L = lead(),
      side = () => {
        tick(40);
        const x = cam3.position.x - L.x,
          y = cam3.position.z - L.y;
        return Math.sign(x * Math.cos(V.fyaw) + y * Math.sin(V.fyaw));
      };
    o.side = [side(), (fieldKey('tab', {}), side()), (fieldKey('tab', {}), side())];
    return o;
  });
  const near = (a, b, e = 0.02) => Math.abs(a - b) <= Math.abs(b) * e;
  check('the wheel turns the 2-10 scope to 10 power', near(r.most[0], 10) && near(r.most[1], 6.35, 0.05), r.most.join());
  check('a mil on the glass is a mil out there', near(...r.mil, 0.04), r.mil.map(q => q.toFixed(1)).join());
  check(
    'turned back it stops at 2 power, then looks past the scope, and in again',
    r.least.join() === '2,false' && r.past.join() === 'true,false,true' && r.back.join() === 'false,true',
    JSON.stringify(r),
  );
  check('without the gun up it brings the view closer and further', r.far === 26 && r.near === 5, r.far + ', ' + r.near);
  check('X looks over the other shoulder and back', r.side.join() === '1,-1,1', r.side.join());
  r = await p.evaluate(() => {
    const o = {};
    // a long fight must not turn you
    V.ads = true;
    tick(20);
    const at = { yaw: V.fyaw, pitch: V.fpitch };
    for (let i = 0; i < 30; i++) {
      Object.assign(lead(), { cd: 0, rel: 0, mag: 20 });
      F.trigger = true;
      tick(1);
      F.trigger = false;
      tick(3);
    }
    tick(90);
    o.shots = [V.fyaw - at.yaw, V.fpitch - at.pitch];
    // one false report of a jump, in between small moves
    V.ads = false;
    const yaw = V.fyaw;
    V.lookLeft = undefined;
    for (const x of [4, 5, 600, 4, -9]) lookBy(x, 0);
    o.jump = V.fyaw - yaw;
    const was = V.fyaw;
    for (const x of [20, 60, 140, 260, 200]) lookBy(x, 0);
    o.flick = V.fyaw - was;
    V.fyaw = was;
    // a burst: forty large reports in the same moment, as after a picture that took long
    V.lookLeft = undefined;
    for (let i = 0; i < 40; i++) lookBy(140, 0);
    o.burst = V.fyaw - was;
    V.fyaw = was;
    V.lookLeft = undefined;
    // where a page may not hold the mouse: a pointer that lies at the edge of the picture turns nothing, and neither does a gun held up
    const lock = V.noLock;
    V.noLock = true;
    ov.dispatchEvent(new PointerEvent('pointermove', { clientX: 2, clientY: 300, movementX: 0, movementY: 0, bubbles: true }));
    V.ads = true;
    // what the 30 shots lifted has to be back first: that is recoil settling, not the pointer
    V.rise = V.riseX = 0;
    const y2 = V.fyaw;
    tick(40); // the gun comes up, and the view is drawn as it now stands
    const y3 = V.fyaw,
      p2 = V.fpitch,
      c2 = cam3.quaternion.clone(),
      d2 = cam3.getWorldDirection(new THREE.Vector3()),
      j2 = [V.jolt, V.joltZ];
    tick(120);
    o.left = Math.abs(V.fyaw - y3) + Math.abs(V.fpitch - p2) + cam3.quaternion.angleTo(c2);
    o.parts = [V.fyaw - y3, V.fpitch - p2, cam3.quaternion.angleTo(c2), cam3.getWorldDirection(new THREE.Vector3()).angleTo(d2), ...j2];
    V.ads = false;
    V.noLock = lock;
    return o;
  });
  check('30 shots do not turn the view to the side', Math.abs(r.shots[0]) < 0.004 && r.shots[1] > -0.15, r.shots.map(q => q.toFixed(4)).join());
  check(
    'a mouse that reports a jump does not spin the view, and a real flick still turns it',
    Math.abs(r.jump) < 0.03 && r.flick > 0.3,
    r.jump.toFixed(3) + ', ' + r.flick.toFixed(2),
  );
  check('a burst of reports turns the view no further than a quick hand does', r.burst > 0.3 && r.burst <= 1.1 + 0.05, r.burst.toFixed(2));
  check('with no hand on mouse or keys the view does not move at all, also with the gun up', Math.abs(r.left) < 1e-6, JSON.stringify(r.parts));
  // the body and the weapon follow the view; with the key held the view turns alone and comes back
  const fl = await p.evaluate(() => {
    const L = lead(),
      o = {},
      off = () => Math.abs(wrap(Math.PI - V.fyaw - L.h));
    keys.clear();
    V.ads = false;
    V.fyaw += 1.4;
    tick(40);
    o.stand = off();
    // looking down at their feet, the spot the view lands on is close by and to one side: they still face the way the view points
    const pitch = V.fpitch;
    V.fpitch = 0.9;
    V.fyaw += 0.8;
    tick(40);
    o.near = [off(), Math.hypot(F.aim.x - L.x, F.aim.y - L.y)];
    V.fpitch = pitch;
    keys.add('w');
    keys.add('shift');
    V.fyaw -= 0.9;
    tick(40);
    o.run = off();
    keys.delete('shift');
    keys.delete('w');
    tick(20);
    const h = L.h,
      yaw = V.fyaw,
      aim = Math.atan2(F.aim.x - L.x, F.aim.y - L.y);
    keys.add('alt');
    tick(2);
    V.fyaw += 1.2;
    tick(40);
    o.held = [Math.abs(wrap(L.h - h)), Math.abs(wrap(Math.atan2(F.aim.x - L.x, F.aim.y - L.y) - aim)), Math.abs(wrap(V.fyaw - yaw))];
    keys.delete('alt');
    tick(3);
    o.back = Math.abs(wrap(V.fyaw - yaw));
    return o;
  });
  check('standing and running, the body faces where the view points', fl.stand < 0.08 && fl.run < 0.15, fl.stand.toFixed(2) + ', ' + fl.run.toFixed(2));
  check('also when what they look at is close by, as inside a building', fl.near[0] < 0.03 && fl.near[1] < 40, fl.near.map(v => v.toFixed(2)).join());
  check(
    'with the key held the view turns alone, body and aim stay, and it comes back when let go',
    fl.held[0] < 0.05 && fl.held[1] < 0.05 && fl.held[2] > 1 && fl.back < 1e-6,
    JSON.stringify(fl),
  );
  await p.evaluate(() => {
    keys.clear();
    window.y3 = V.fyaw;
  });
  await p.keyboard.down('.');
  await p.keyboard.down('Shift');
  await p.keyboard.up('.');
  await p.keyboard.up('Shift');
  check(
    'a key let go with Shift down is let go',
    await p.evaluate(() => !keys.has('.') && !keys.has('>') && !keys.size),
    await p.evaluate(() => [...keys].join()),
  );
  // Playwright names the key by itself; a real keyboard says > when Shift is down
  r = await p.evaluate(() => {
    const e = (t, key) => dispatchEvent(new KeyboardEvent(t, { key, code: 'Period', bubbles: true }));
    e('keydown', '.');
    e('keyup', '>');
    return [...keys].join();
  });
  check('also when it comes up under another name', r === '', r);
  r = await p.evaluate(async () => {
    const old = ov.requestPointerLock,
      ask = async name => {
        V.noLock = V.hadLock = false;
        ov.requestPointerLock = () => Promise.reject(new DOMException('no', name));
        holdMouse();
        await new Promise(q => setTimeout(q, 30));
        return V.noLock;
      };
    // a page of its own is never refused for good; one inside another page can be
    const o = [await ask('NotAllowedError'), await ask('SecurityError')];
    window.__framed = true;
    o.push(await ask('SecurityError'));
    delete window.__framed;
    V.noLock = false;
    ov.requestPointerLock = old;
    return o;
  });
  check('only a page that may never hold the mouse goes on without it', r.join() === 'false,false,true', r.join());
  // the real mouse
  await p.evaluate(() => {
    F.foes = [];
    V.ads = V.glass = false;
    window.__still = false;
    window.__lock = true; // see env.js: only for a moment
    V.noLock = false;
  });
  await p.mouse.move(600, 300);
  await p.waitForTimeout(300);
  // a slow computer may need a moment to pass the mouse on
  const until = f =>
    p.waitForFunction(f, null, { timeout: 8000 }).then(
      () => true,
      () => false,
    );
  const mouse = () =>
    p.evaluate(() => ({ yaw: V.fyaw, pitch: V.fpitch, ads: V.ads, trig: F.trigger, held: document.pointerLockElement === ov, mag: lead().mag }));
  await p.mouse.click(600, 300);
  check('a click takes hold of the mouse', await until(() => document.pointerLockElement === ov));
  await p.keyboard.press('`');
  check('` opens the orders and frees the mouse', await until(() => V.panel && document.pointerLockElement !== ov && $('fhud').classList.contains('open')));
  // from here like a frame that forbids holding the mouse
  await p.evaluate(() => {
    window.__lock = false;
    V.noLock = true;
    requestAnimationFrame(__ls.frame);
  });
  const mag = await p.evaluate(() => lead().mag);
  await p.mouse.click(600, 300);
  check('a click on the view closes them and does not shoot', (await until(() => !V.panel)) && (await mouse()).mag === mag);
  await p.evaluate(() => (window.m0 = { yaw: V.fyaw, pitch: V.fpitch }));
  await p.mouse.move(900, 420, { steps: 6 });
  check(
    'moving the mouse turns the view right and down',
    await until(() => V.fyaw - m0.yaw > 0.1 && V.fpitch - m0.pitch > 0.03),
    JSON.stringify(await mouse()),
  );
  await p.evaluate(() => Object.assign(lead(), { cd: 0, rel: 0, mag: 5 }));
  await p.mouse.down({ button: 'right' });
  check('the right button holds the gun up, and does not shoot', (await until(() => V.ads)) && (await mouse()).mag === 5, JSON.stringify(await mouse()));
  await p.mouse.down();
  check('the left button shoots while the right is held', await until(() => V.ads && lead().mag < 5), JSON.stringify(await mouse()));
  await p.mouse.up();
  await p.mouse.up({ button: 'right' });
  check('letting go lowers it', await until(() => !V.ads && !V.lb));
  await p.keyboard.press('b');
  check('B looks through binoculars', await p.evaluate(() => V.glass));
  await p.keyboard.press('b');
  await p.evaluate(() => leaveField('done'));
  check('the ordinary pointer comes back on the map', await p.evaluate(() => ov.style.cursor === '' && document.pointerLockElement !== ov));
  check('no errors', !errs.length, errs.join(' | '));
  await b.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
