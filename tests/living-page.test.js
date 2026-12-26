// The living valley in the real page: deer, dogs, families, children, looters, the card that asks, and the map. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/living';
fs.mkdirSync(out, { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
(async () => {
  const srv = http
    .createServer((q, r) => {
      const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html'));
      if (!fs.existsSync(f)) {
        r.writeHead(404);
        return r.end();
      }
      r.writeHead(200, { 'content-type': T[path.extname(f)] });
      r.end(fs.readFileSync(f));
    })
    .listen(0);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
    p = await b.newPage({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: +process.env.SCALE || 1 }),
    errs = [];
  p.on('pageerror', e => errs.push(e.stack || e.message));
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
    window.__living = true;
  });
  await p.goto('http://localhost:' + srv.address().port + '/' + (process.argv[3] || ''));
  await p.waitForFunction(() => window.__ls && typeof FG !== 'undefined' && FG && lateModels === null, null, { timeout: 90000 });
  const ev = (f, a) => p.evaluate(f, a),
    shot = async n => {
      await ev(() => {
        if (UI.field) V.fx3 = 9e4;
        for (let i = 0; i < 6; i++) __ls.draw();
        if (UI.field) fieldHud();
        __ls.drawTop();
        meetCard();
        if (window.eye_) toast('');
        __ls.draw();
        if (window.eye_) octx.clearRect(0, 0, V.W, V.H);
        document.getElementById('fhud').style.opacity = window.eye_ ? 0 : 1;
      });
      await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 88 });
    };
  let bad = 0;
  const check = (name, ok, more = '') => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, more);
  };
  await p.click('#tn');
  await ev(() => {
    FIELD.anyTime = true;
    group(['DEREK', 'BRAD', 'EMILY'].map(teamOf));
    pickTeams([G.teams[0].id]);
    G.t = 11 * 60;
    G.law = [];
    G.living.next = { refugees: 1e9, looters: 1e9 };
    window.t0 = G.teams[0];
    for (const q of G.patrols) Object.assign(q, { x: 60, y: 60, path: [], mode: 'rest', until: 1e9, truck: false, dog: 0 });
    // on foot at a place, looking along heading h
    window.at_ = (q, h) => {
      if (UI.field) leaveField();
      Object.assign(t0, { x: q.x, y: q.y, away: true, path: [], tasks: [] });
      t0.carry.food = 6;
      goWith(t0);
      F.wild = null;
      V.fyaw = Math.PI - h;
      V.fpitch = 0.05;
      F.stay = true;
      F.men.forEach((m, i) =>
        Object.assign(m, { x: q.x - Math.sin(h) * 12 * i + Math.cos(h) * 14 * i, y: q.y - Math.cos(h) * 12 * i - Math.sin(h) * 14 * i, h }),
      );
      return lead();
    };
    // a point ahead of the leader, and to the right
    window.ahead = (d, side = 0) => {
      const L = lead(),
        h = Math.PI - V.fyaw;
      return { x: L.x + Math.sin(h) * d - Math.cos(h) * side, y: L.y + Math.cos(h) * d + Math.sin(h) * side };
    };
    window.run = s => {
      for (let i = 0; i < s * 30 && F.t; i++) fStep(1 / 30);
    };
    // a camera of our own for the pictures: eye_ = [where to look, from which side, how far, how high]
    const own = fieldCam;
    fieldCam = (L, dt) => {
      own(L, dt);
      if (!window.eye_) return;
      const [q, a, d, up = 5] = eye_,
        x = q.x + Math.sin(a) * d,
        z = q.y + Math.cos(a) * d;
      cam3.fov = 38;
      cam3.position.set(x, hAt(x, z) + up, z);
      cam3.lookAt(q.x, hAt(q.x, q.y) + 3, q.y);
      cam3.updateProjectionMatrix();
      cam3.updateMatrixWorld();
    };
    window.q0 = ROADS.flat().find(o => [0, 60, 120].every(d => woodAt(o.x + d, o.y) < 0.1 && woodAt(o.x, o.y + d) < 0.1) && riverD(o.x, o.y) > 250);
    // a clearing, for the pictures
    window.q1 = null;
    for (let x = 1000; x < 8500 && !q1; x += 90)
      for (let y = 1000; y < 8500 && !q1; y += 90) {
        const R_ = [0, 40, 75].flatMap(d => Array.from({ length: 8 }, (_, k) => ({ x: x + Math.sin(k * 0.785) * d, y: y + Math.cos(k * 0.785) * d }))),
          H = R_.map(o => hAt(o.x, o.y));
        if (
          R_.every(o => woodAt(o.x, o.y) < 0.3 && !wetAt(o.x, o.y) && !inWall(o.x, o.y, 6)) &&
          Math.max(...H) - Math.min(...H) < 26 &&
          roadD(x, y) > 130 &&
          riverD(x, y) > 150
        )
          q1 = { x, y };
      }
    q1 = q1 || q0;
  });
  // ---- The models, and how they stand and move ----
  check('the models of the animals are there', await ev(() => ['deer', 'farmdog', 'guarddog'].every(hasModel)));
  await ev(() => {
    at_(q1, 0);
    V.fD = 40;
    const deer = [
      ['graze', -26, 60, 1.2],
      ['look', -10, 52, 0.7],
      ['walk', 8, 60, 1.4],
      ['run', 26, 56, 1.3],
      ['down', 2, 36, 1.5],
    ].map(([mood, side, d, h], i) => ({
      ...ahead(d, side),
      h,
      v: mood === 'run' ? 50 : mood === 'walk' ? 5 : 0,
      mood,
      s: 1,
      buck: i === 1,
      size: 1,
      next: 1e9,
    }));
    fStep(1 / 30);
    F.wild.herds.clear();
    F.wild.herds.set('x', { id: 'x', A: deer, ran: 0, up: 1e9, at: ahead(50) });
    window.deer_ = deer;
    F.men.slice(1).forEach(m => Object.assign(m, ahead(-60)));
    for (let i = 0; i < 40; i++) {
      F.wild.herds.get('x').by = lead();
      drawField_(1 / 30);
    }
    function drawField_(dt) {
      FX.n++;
      drawLiving(dt);
    }
    window.eye_ = [ahead(54, 2), 0.35, 44, 8];
  });
  await shot('deer');
  const feet = await ev(() => {
    // how far the lowest foot is from the ground, and how far a foot that is down slides, over one walk
    const m = { ...ahead(50), h: 1, v: 5, mood: 'walk', size: 1 },
      low = [],
      slide = [];
    let was = null;
    for (let i = 0; i < 90; i++) {
      FX.n++;
      m.x += (Math.sin(m.h) * m.v) / 30;
      m.y += (Math.cos(m.h) * m.v) / 30;
      const g = drawBeast('deer', m, 1 / 30);
      g.updateMatrixWorld(true);
      const L = FEET.map(f => {
        const j = g.joints[f.replace('_', 'toe_')],
          e = j.o.matrixWorld.elements;
        return { x: e[12], y: e[14], z: e[13] - hAt(e[12], e[14]) - j.high * FIELD.scale };
      });
      low.push(Math.min(...L.map(q => Math.abs(q.z))));
      if (was) L.forEach((q, k) => q.z < 0.04 && was[k].z < 0.04 && slide.push(Math.hypot(q.x - was[k].x, q.y - was[k].y)));
      was = L;
    }
    beastsEnd();
    return { low: Math.max(...low.slice(20)), slide: slide.reduce((a, b) => a + b, 0) / slide.length, step: 5 / 30 };
  });
  check('a walking deer keeps a foot on the ground, and it hardly slides', feet.low < 0.1 && feet.slide < feet.step * 0.5, JSON.stringify(feet));
  await ev(() => {
    const dogs = [
      ['lie', -20, 44, 1.2],
      ['sit', -8, 40, 0.8],
      ['bark', 4, 42, 2.4],
      ['friend', 16, 42, 1.6],
      ['flee', 28, 48, 1.5],
    ].map(([mood, side, d, h]) => ({ ...ahead(d, side), h, v: mood === 'flee' ? 30 : mood === 'friend' ? 9 : 0, mood, jerk: mood === 'bark' ? 0.8 : 0 }));
    F.wild.herds.clear();
    F.wild.dogs.set('X', dogs);
    V.fD = 30;
    for (let i = 0; i < 40; i++) {
      FX.n++;
      drawLiving(1 / 30);
    }
  });
  await ev(() => (window.eye_ = [ahead(43, 4), 0.35, 33, 6]));
  await shot('dogs');
  // ---- Deer in the woods, that see you ----
  const wood = await ev(() => {
    let h = null;
    for (let x = 1200; x < 6500 && !h; x += 300)
      for (let y = 1200; y < 8500 && !h; y += 300)
        h = herdsNear({ x, y }, 400).find(
          q =>
            q.n > 1 &&
            q.buck &&
            Array.from({ length: 12 }, (_, k) => k / 2).every(
              a => !inWall(q.x + Math.sin(a) * 90, q.y + Math.cos(a) * 90, 5) && clearLine(q, { x: q.x + Math.sin(a) * 90, y: q.y + Math.cos(a) * 90 }),
            ),
        );
    if (!h) return null;
    window.herd_ = h;
    at_({ x: h.x, y: h.y - 205 }, 0);
    UI.sneak = true;
    V.fD = 40;
    run(1);
    return { n: h.n, here: F.wild.herds.has(h.id) };
  });
  check('deer of the woods are there on foot', wood && wood.here, JSON.stringify(wood));
  await ev(() => (window.eye_ = [herd_, 2.4, 60, 9]));
  await shot('woods');
  const ran = await ev(() => {
    const L = lead(),
      e = F.wild.herds.get(herd_.id);
    Object.assign(L, { x: herd_.x, y: herd_.y - 60 });
    F.cell = '';
    let looked = false;
    for (let i = 0; i < 240 && !e.ran; i++) {
      L.v = FIELD.ours * 1.4;
      e.chk = 0;
      herdLooks(F.wild, e, e.A, L, 1 / 30, false);
      F.s += 1 / 30;
      for (const d of e.A) deerMove(d, e, L, 1 / 30);
      looked = looked || e.A.some(d => d.mood === 'look');
    }
    for (let i = 0; i < 14; i++) {
      F.s += 1 / 30;
      for (const d of e.A) deerMove(d, e, L, 1 / 30);
      FX.n++;
      drawLiving(1 / 30);
    }
    return { looked, ran: !!e.ran, gone: G.living.gone[herd_.id] != null };
  });
  check('they lift their heads, and then run', ran.looked && ran.ran && ran.gone, JSON.stringify(ran));
  await ev(() => (window.eye_ = [F.wild.herds.get(herd_.id).A[0], 1.6, 50, 8]));
  await shot('run');
  // ---- One shot, dressed ----
  const meat = await ev(() => {
    at_(q0, 0);
    fStep(1 / 30);
    const d = { ...ahead(70), h: 1.5, v: 0, mood: 'graze', s: 0, size: 1, next: 1e9 };
    F.wild.herds.clear();
    F.wild.herds.set('x', { id: 'x', A: [d], ran: 0, up: 0, at: { x: d.x, y: d.y } });
    const L = lead();
    V.ads = true;
    L.h = L.ah = headTo(L, d);
    const p0 = P(L.id),
      was = p0.weapon;
    let what = '';
    for (let k = 0; k < 4 && d.mood !== 'down'; k++) {
      L.cd = L.rel = 0;
      L.mag = L.mag || 1;
      what = lineOfFire(L, headTo(L, d), { x: d.x, y: d.y, z: hAt(d.x, d.y) + 4 }).what;
      F.aim = { x: d.x, y: d.y, z: hAt(d.x, d.y) + 4 };
      shoot(L, headTo(L, d), null, { far: dist(L, d), spread: 0, z: hAt(d.x, d.y) + 4 });
    }
    const down = d.mood === 'down';
    Object.assign(L, ahead(66));
    F.foes = [];
    const offer = handsNear()
      .map(q => q.label || q[1])
      .join('; ');
    for (let i = 0; i < 50; i++) {
      FX.n++;
      drawLiving(1 / 30);
    }
    return { down, what, offer, was };
  });
  check('a deer can be shot, and then dressed', meat.down && /Dress the deer/.test(meat.offer), JSON.stringify(meat));
  await ev(() => {
    V.ads = false;
    window.eye_ = [lead(), 0.5, 24, 9];
  });
  await shot('shot');
  // ---- A town by day: a dog and children ----
  const town = await ev(() => {
    V.ads = false;
    const o = G.towns.find(q => q.id === 'FLAGPOND');
    Object.assign(o, { ally: true, trust: 70, known: true });
    at_({ x: PLACE.FLAGPOND.x, y: PLACE.FLAGPOND.y - 60 }, 0);
    run(4);
    const S_ = setsNear(lead()).find(s => !s.camp),
      k = S_ && S_.kids && S_.kids.find(q => !q.in);
    if (!k) return { S: !!S_, kids: S_ && S_.kids && S_.kids.length };
    const L = lead(),
      a = headTo(k, L);
    Object.assign(L, { x: k.x + Math.sin(a) * 46, y: k.y + Math.cos(a) * 46 });
    stepOut(L);
    V.fyaw = Math.PI - headTo(L, k);
    F.men.slice(1).forEach(m => Object.assign(m, ahead(-40)));
    F.cell = '';
    V.fD = 30;
    for (let i = 0; i < 45; i++) {
      FX.n++;
      drawField_();
    }
    function drawField_() {
      kidsStep(L, 1 / 30, false);
      peopleN = 0;
      drawNeighbors(1 / 30);
      drawLiving(1 / 30);
    }
    return {
      kids: S_.kids.length,
      out: S_.kids.filter(q => !q.in).length,
      folk: folkAbout(L).some(m => S_.kids.includes(m)),
      dogs: (F.wild.dogs.get('FLAGPOND') || []).length,
    };
  });
  check('children play in a town that knows you, and are in no list of targets', town.out > 0 && town.folk === false && town.dogs === 2, JSON.stringify(town));
  await ev(() => {
    const k_ = setsNear(lead())
      .find(s => !s.camp)
      .kids.find(q => !q.in);
    // from the side from which the view is free
    const free = a =>
      clearLine({ x: k_.x + Math.sin(a) * 28, y: k_.y + Math.cos(a) * 28 }, k_) &&
      !F.stems.some(q => Math.hypot(q[0] - k_.x - Math.sin(a) * 28, q[1] - k_.y - Math.cos(a) * 28) < 14);
    window.eye_ = [k_, [2, 3, 4, 5, 6, 1, 0].map(i => headTo(k_, lead()) + i * 0.9).find(free) ?? 0, 28, 7];
  });
  await shot('children');
  const dog = await ev(() => {
    const o = G.towns.find(q => q.id === 'FLAGPOND');
    o.trust = 20;
    o.ally = false;
    const g = F.wild.dogs.get('FLAGPOND')[0],
      L = lead();
    Object.assign(L, { x: g.x + 34, y: g.y });
    stepOut(L);
    V.fyaw = Math.PI - headTo(L, g);
    F.men.slice(1).forEach(m => Object.assign(m, ahead(-40)));
    let n = 0;
    for (let i = 0; i < 60; i++) {
      F.s += 1 / 30;
      dogsStep(F.wild, L, 1 / 30, false);
      if (g.mood === 'bark') n++;
      FX.n++;
      drawLiving(1 / 30);
    }
    V.fyaw = Math.PI - headTo(L, g);
    return {
      mood: g.mood,
      n,
      barks: F.wild.barks.length,
      offer: handsNear()
        .map(q => q.label || q[1])
        .join('; '),
    };
  });
  check('the dog of a town that does not know you barks, and can be fed', dog.n > 5 && /something to eat/.test(dog.offer), JSON.stringify(dog));
  await ev(() => {
    const g = F.wild.dogs.get('FLAGPOND')[0];
    const free = a => clearLine({ x: g.x + Math.sin(a) * 17, y: g.y + Math.cos(a) * 17 }, g) && !inWall(g.x + Math.sin(a) * 17, g.y + Math.cos(a) * 17, 5);
    window.eye_ = [g, [0.7, -0.7, 1.4, -1.4, 2.2, -2.2].map(i => g.h + i).find(free) ?? g.h, 17, 6];
  });
  await shot('dog');
  // ---- A family on the road, on foot ----
  const fam = await ev(() => {
    window.eye_ = null;
    at_(q1, 0);
    const b = makeBand('refugees'),
      q = ahead(48);
    Object.assign(b, { x: q.x, y: q.y, n: 3, kids: 2, h: Math.PI, to: 'RICEBEND', tail: false, stop: G.t + 60 });
    b.path = findPath(b, PLACE.RICEBEND, 'careful');
    window.b_ = b;
    V.fD = 30;
    run(1.5);
    const w = F.wild.walkers.get(b.id);
    for (let i = 0; i < 30; i++) __ls.draw();
    return { drawn: w && w.A.length, targets: roadFolk().length };
  });
  check('a family walks the road, and the children are no targets', fam.drawn === 5 && fam.targets === 3, JSON.stringify(fam));
  await ev(() => (window.eye_ = [b_, b_.h + 0.5, 34, 7]));
  await shot('family');
  await ev(() => (window.eye_ = null));
  await ev(() => askOnFoot(b_));
  await shot('family-card');
  const s0 = await ev(() => F.s);
  check(
    'the card asks, and time stands still',
    (await ev(() => !$('meet').hidden && meetAsks())) && (await p.locator('#meet button').count()) >= 2,
    await p.innerText('#meet'),
  );
  await p.waitForTimeout(400);
  check('nothing moves until the answer', (await ev(() => F.s)) === s0);
  await p.click('#meet [data-meet="feed"]');
  check('food is given, and the card is gone', await ev(() => b_.fed === 1 && $('meet').hidden && !meetAsks()));
  // ---- Looters, on foot ----
  const loot = await ev(() => {
    dropBand(b_);
    at_(q0, 0);
    const b = makeBand('looters'),
      q = ahead(62);
    Object.assign(b, { x: q.x, y: q.y, n: 3, guards: 3, path: [], until: 1e9 });
    window.l_ = b;
    let A = [];
    for (let i = 0; i < 60 && !A.length; i++) {
      fStep(1 / 30);
      A = F.foes.filter(f => /^loot/.test(f.role));
    }
    A.forEach((f, i) => Object.assign(f, { ...ahead(48 + i * 6, -12 + i * 12), h: Math.PI, seen: true, spot: true }));
    for (let i = 0; i < 10; i++) __ls.draw();
    return { n: A.length, armor: A.filter(f => f.ar > 0).length, asked: meetAsks() };
  });
  check('looters stand on the road as people with guns and no armor', loot.n === 3 && !loot.armor, JSON.stringify(loot));
  await ev(() => {
    if (!meetAsks()) askOnFoot(l_, true);
  });
  await shot('looters');
  await p.click('#meet [data-meet="fight"]');
  check('"Shoot" starts a fight', await ev(() => F.hot() || F.guards.some(g => g.fight)), await ev(() => JSON.stringify(F.guards.map(g => [g.n, !!g.fight]))));
  // ---- The map ----
  await ev(() => {
    F.foes = [];
    F.guards = [];
    leaveField();
    G.living.bands = [];
    const b = makeBand('looters');
    Object.assign(b, { x: t0.x + 120, y: t0.y, path: [], until: 1e9 });
    const f = makeBand('refugees');
    bandHeard(bandNews(b), { x: b.x, y: b.y, t: G.t });
    bandHeard(bandNews(f), { x: t0.x - 500, y: t0.y + 300, t: G.t - 200 });
    V.tx = V.fx = t0.x;
    V.ty = V.fy = t0.y;
    V.D = 2200;
    G.living.ask = { who: t0.people[0], id: b.id, seen: false, t: G.t };
  });
  await shot('map');
  check('the map asks too', await ev(() => !$('meet').hidden));
  const t1 = await ev(() => (advance(5), G.t));
  check('and the clock waits', t1 === (await ev(() => G.t)) && (await ev(() => meetAsks())));
  await p.click('#meet [data-meet="slip"]');
  check('then goes on', await ev(t => (advance(1), G.t > t), t1));
  // ---- The order to hunt ----
  const hunt = await ev(() => {
    const q = { x: herd_.x, y: herd_.y },
      c = choices(q);
    if (!c.its.some(i => i[0] === 'hunt')) return c.its.map(i => i[0]).join();
    Object.assign(t0, { x: G.camp.x, y: G.camp.y, away: false, tasks: [], path: [], obs: [] });
    pickTeams([t0.id]);
    give('hunt', choices(q), false);
    return t0.tasks.concat(t0.plan || []).some(k => k.kind === 'hunt') ? 'ok' : JSON.stringify(t0.tasks);
  });
  check('hunting deer is an order on the map', hunt === 'ok', hunt);
  const saved = await ev(() => {
    const s = JSON.stringify(G);
    return s.length > 1000 && !!JSON.parse(s).living;
  });
  check('the game can still be saved', saved);
  check('no errors in the page', !errs.length, errs.slice(0, 4).join('\n'));
  await b.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
