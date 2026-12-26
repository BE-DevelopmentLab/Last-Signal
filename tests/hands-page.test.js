// Doors, drawers, charges, cars and prisoners in the real page. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/hands';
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
    .waitForFunction(() => window.__ls && typeof FG !== 'undefined' && FG && lateModels === null, null, { timeout: 90000 })
    .catch(e => {
      console.log(errs);
      throw e;
    });
  const ev = (f, a) => p.evaluate(f, a),
    run = s =>
      ev(
        n => {
          for (let i = 0; i < n && UI.field; i++) {
            fieldKeys(1 / 30);
            fieldTick(1 / 30);
            if (UI.field) advance((1 / 30) * fieldRate());
          }
        },
        Math.round(s * 30),
      ),
    shot = async n => {
      await ev(() => {
        V.fx3 = 9e4;
        __ls.draw();
        fieldHud();
        __ls.drawTop();
        __ls.draw();
      });
      await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 85 });
    },
    put = (x, y) =>
      ev(
        ([x, y]) => {
          Object.assign(UI.field, { x, y, tasks: [], path: [] });
          F.men.forEach((m, i) => Object.assign(m, { x: x + (i % 3) * 5, y: y + Math.floor(i / 3) * 5, halt: null, goal: null, was: null }));
          F.cell = '';
          fStep(0.001);
          __ls.draw();
          fieldHud();
        },
        [x, y],
      );
  let bad = 0;
  const check = (name, ok, more = '') => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, more);
  };
  await p.click('#tn');
  await ev(() => (FIELD.anyTime = true));
  await ev(() => {
    group(['EMILY', 'BRAD', 'DEREK'].map(teamOf));
    pickTeams([G.teams[0].id]);
    G.t = 11 * 60;
    for (const q of G.patrols) Object.assign(q, { x: 60, y: 60, path: [], mode: 'rest', until: 1e9, truck: false });
    G.law = [];
  });
  await p.keyboard.press('v');
  await p.mouse.move(683, 300);
  await ev(() => {
    bePerson('emily');
    setRule('patrol');
  });
  // a house
  const door = async (kind, own) => {
    const q = await ev(
      ([kind, own]) => {
        const h = HOUSES.find(o => o.b.kind === kind && (!own || ownerOf(o) === own)),
          a = spotIn(h.b, h.plan.door[0], h.d + 1.8);
        V.fyaw = Math.PI - (h.b.r + Math.PI);
        window.hh = h;
        return a;
      },
      [kind, own],
    );
    await put(q.x, q.y);
  };
  const goIn = async (v = 1) => {
    const q = await ev(v => spotIn(hh.b, hh.plan.door[0], hh.d - v), v);
    await put(q.x, q.y);
    await run(1.5);
  };
  await door('farmB', 'lived');
  check('the button names the door', /Open the house \(E\)/.test(await ev(() => $('facts').textContent)), await ev(() => $('facts').textContent));
  await shot('1-at-the-door');
  await p.keyboard.press('e');
  await run(1);
  check('E opens it', await ev(() => OPEN.includes(hh)));
  await goIn(1.6);
  await shot('2-inside');
  // turning all the way round in a room, the view stays inside the walls and never jumps (Brad, Dec 26: "it still gets a little weird inside of buildings")
  const round = await ev(() => {
    window.__still = false;
    const L = lead(),
      yaw = V.fyaw,
      step = () => (fieldKeys(1 / 60), fieldTick(1 / 60), fieldCam(L, 1 / 60));
    for (let i = 0; i < 60; i++) step();
    const prev = cam3.position.clone();
    let worst = 0,
      out = 0;
    for (let i = 0; i < 360; i++) {
      V.fyaw += Math.PI / 180;
      step();
      worst = Math.max(worst, cam3.position.distanceTo(prev));
      prev.copy(cam3.position);
      if (!houseAt({ x: cam3.position.x, y: cam3.position.z })) out++;
    }
    V.fyaw = yaw;
    window.__still = true;
    V.fx3 = 9e4;
    step();
    return { worst, out };
  });
  check('turning round inside, the view stays inside the walls and does not jump', round.out === 0 && round.worst < 1.2, JSON.stringify(round));
  // the wheel moves the view in and out indoors too, from where the walls have put it
  const wheel = await ev(() => {
    const L = lead(),
      step = n => {
        for (let i = 0; i < n; i++) (fieldKeys(1 / 60), fieldTick(1 / 60), fieldCam(L, 1 / 60));
      },
      was = V.fD;
    window.__still = false;
    V.fD = FIELD.distMax;
    step(60);
    const a = V.near;
    fieldZoom(0.8);
    step(60);
    const b = V.near;
    for (let i = 0; i < 12; i++) fieldZoom(0.8);
    step(60);
    const c = V.near;
    V.fD = was;
    window.__still = true;
    V.fx3 = 9e4;
    step(1);
    return { a, b, c };
  });
  check('indoors one turn of the wheel brings the view closer at once', wheel.b < wheel.a - 0.5 && wheel.c <= wheel.b, JSON.stringify(wheel));
  check('the outside is left out while you are in', await ev(() => hh.shell && !hh.shell.o.visible && ROOM.group.get(hh).visible));
  await ev(() => fieldAct('do:ransack'));
  await run(1.2);
  await shot('3-searching');
  await run(25);
  check('the house is searched', await ev(() => !spotsLeft(hh).length));
  for (const k of ['store', 'school', 'clinic', 'redbarn', 'post', 'garage', 'trailer']) {
    await door(k);
    await ev(() => openHouse(hh));
    await goIn(k === 'school' ? 4 : 1.8);
    await shot('4-' + k);
  }
  await door('store');
  check('and comes back when you leave', await ev(() => ((V.fx3 = 9e4), __ls.draw(), hh.shell.o.visible)));
  // a car
  const car = await ev(() => {
    const c = CARS.filter(c => runs_(c) && c.kind !== 'truck' && c.state === 'kept' && roadD(c.x, c.y) < 60).sort(
      (a, b) => roadD(a.x, a.y) - roadD(b.x, b.y),
    )[0];
    window.cc = c;
    return { x: c.x + Math.sin(c.r) * 13, y: c.y + Math.cos(c.r) * 13, n: CARS.length, runs: CARS.filter(runs_).length };
  });
  await put(car.x, car.y);
  await shot('5-car');
  await ev(() => fieldAct('do:ride'));
  await run(4);
  check('a car can be driven', await ev(() => !!F.ride && !cc.o.visible && UI.field.truck === F.ride.id), JSON.stringify(car));
  const from = await ev(() => {
    // on to the road, facing along it
    const q = roadNear(F.ride);
    Object.assign(F.ride, { x: q.x, y: q.y, h: q.h });
    return { x: q.x, y: q.y };
  });
  await p.keyboard.down('w');
  await run(2);
  await shot('6-driving');
  const far = await ev(a => dist(F.ride, a), from);
  check('W drives it', far > 40, far.toFixed(0));
  await p.keyboard.up('w');
  await run(6);
  await p.keyboard.press('e');
  check('E gets out', await ev(() => !F.ride && F.men.every(m => !inWall(m.x, m.y, 0.5))));
  await p.keyboard.press('e');
  await run(4);
  await ev(() => leaveField());
  check('the map keeps them in the car', await ev(() => !UI.field && !!G.teams[0].truck));
  await ev(() => __ls.draw());
  await ev(() => goWith(G.teams[0]));
  check('and going back on foot finds them at the wheel', await ev(() => !!F.ride));
  await ev(() => ((F.ride.v = 0), getOut()));
  // a charge under an army truck
  await ev(() => {
    const L = lead(),
      n = roadNear({ x: L.x + 200, y: L.y }),
      tr = newTruck({ x: n.x, y: n.y, h: n.h }, null);
    tr.known = true;
    window.tt = tr;
    UI.field.bag.charge = 2;
    __ls.draw();
  });
  const by = await ev(() => ({ x: tt.x + Math.cos(tt.h) * 13, y: tt.y - Math.sin(tt.h) * 13 }));
  await put(by.x, by.y);
  await ev(() => bePerson('emily'));
  await run(0.5);
  await shot('7-army-truck');
  await p.keyboard.press('g');
  await run(8);
  check('G places a charge', await ev(() => G.charges.length === 1));
  await p.keyboard.press('t');
  check('T waits until everyone is clear', await ev(() => G.charges.length === 1 && /Too close/.test($('toast').textContent)));
  await put(by.x + 70, by.y + 30);
  await p.keyboard.press('t');
  await ev(() => {
    fStep(0.15);
    V.fyaw = Math.atan2(tt.x - lead().x, lead().y - tt.y);
  });
  await shot('8-bang');
  check('T sets it off and the truck burns', await ev(() => !G.charges.length && !G.trucks.includes(tt) && G.wrecks.length === 1));
  await ev(() => (F.booms = []));
  await shot('9-after');
  // someone who gave up
  await ev(() => (F.men[0].hp = 100));
  await ev(() => {
    const L = lead();
    F.caught = [{ x: L.x + 6, y: L.y + 2, h: -1.5, v: 0, low: true, role: 'leader', kit: newKit('leader', 'coalition', 60, 4, 'ak') }];
    fieldHud();
  });
  await shot('10-prisoner');
  await p.keyboard.press('e');
  await run(4);
  check('E searches a prisoner', await ev(() => F.caught[0].done));
  // the same page, a new game
  await ev(() => {
    if (UI.field) leaveField();
    G = newGame(77);
    __ls.draw();
  });
  check(
    'a new game puts every door and car back',
    await ev(() => OPEN.every(h => h === CABIN_HOUSE) && CARS.every(c => SOLIDS.includes(c.wall)) && !wreckPool.length),
  );
  check('no errors', !errs.length, errs.slice(0, 5).join(' | '));
  await b.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
