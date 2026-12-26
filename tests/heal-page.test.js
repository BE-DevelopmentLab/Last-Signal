// F on whatever the view points at, and medicine on foot, in the real page. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/heal';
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
  await p.goto('http://localhost:' + srv.address().port + '/' + (process.argv[3] || ''));
  await p.waitForFunction(() => window.__ls && typeof FG !== 'undefined' && FG && lateModels === null, null, { timeout: 90000 });
  const ev = (f, a) => p.evaluate(f, a),
    shot = async n => {
      await ev(() => {
        V.fx3 = 9e4;
        __ls.draw();
        fieldHud();
        __ls.drawTop();
        __ls.draw();
      });
      await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 88 });
    };
  let bad = 0;
  const check = (name, ok, more = '') => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, more);
  };
  await p.click('#tn');
  await p.setViewportSize({ width: 1440, height: 900 });
  await ev(() => {
    FIELD.anyTime = true;
    S.choose = true;
    $('toast').style.display = 'none';
    group(['BRAD', 'EMILY'].map(teamOf));
    const t = G.teams.find(t => t.people.includes('brad'));
    pickTeams([t.id]);
    G.t = 11 * 60;
    for (const q of G.patrols) Object.assign(q, { x: 60, y: 60, path: [], mode: 'rest', until: 1e9, truck: false, dog: 0 });
    // a store with two things to search and a body on the floor between them
    const near = h => {
      const c = h.plan.spots;
      return Math.min(...c.flatMap((a, i) => c.slice(i + 1).map(b => Math.hypot(a[1] - b[1], a[2] - b[2]))));
    };
    const h = HOUSES.filter(o => o !== CABIN_HOUSE && ownerOf(o) === 'empty' && o.plan.spots.length > 1).sort((a, b) => near(a) - near(b))[0];
    window.shop = h;
    Object.assign(t, spotIn(h.b, 0, 0));
    t.carry.meds = 2;
    goWith(t);
    bePerson('brad');
    F.stay = true;
    openHouse(h);
    syncHouses();
    let best = null;
    for (let i = -h.w + 1; i < h.w; i += 0.4)
      for (let j = -h.d + 1; j < h.d; j += 0.4) {
        const q = spotIn(h.b, i, j);
        if (inWall(q.x, q.y, 1.5)) continue;
        Object.assign(lead(), q);
        const n = handsNear().filter(o => o.spot).length;
        if (!best || n > best.n) best = { ...q, n };
      }
    Object.assign(lead(), { x: best.x, y: best.y });
    window.spots = handsNear()
      .filter(o => o.spot)
      .map(o => o.spot);
    const L = lead(),
      mid = Math.atan2(spots[0].x + spots[1].x - 2 * L.x, spots[0].y + spots[1].y - 2 * L.y);
    window.body = {
      x: L.x + Math.sin(mid) * 5,
      y: L.y + Math.cos(mid) * 5,
      h: 1,
      kind: 'soldier',
      w: 'ak',
      role: 'rifle',
      vest: true,
      foe: true,
      kit: { lv: 4, left: 80, ak: 1, vest: 1, ammo: 2, meds: 1, uni: 1 },
      look: 0,
      t0: F.s,
    };
    F.bodies.push(body);
    F.cell = '';
  });
  const run = s => ev(`(()=>{for(let i=0;i<${Math.round(s * 30)};i++){fieldKeys(1/30);fieldTick(1/30);advance(1/30*fieldRate())}fieldHud();__ls.draw()})()`),
    // turns the view until the cross is on a spot, as a hand on the mouse would
    look = (q, z) =>
      ev(
        ([q, z]) => {
          for (let i = 0; i < 12; i++) {
            __ls.draw();
            const o = cam3.position,
              base = houseAt(q)?.floor ?? hAt(q.x, q.y),
              far = Math.hypot(q.x - o.x, q.y - o.z);
            V.fyaw = Math.atan2(q.x - o.x, -(q.y - o.z));
            V.fpitch = clamp(Math.atan2(o.y - base - z, far), -FIELD.pitchMax, FIELD.pitchMax);
          }
          fieldHud();
        },
        [q, z],
      ),
    first_ = () => ev(() => (firstHand() || {}).label || '');
  await run(0.3);
  // ---- One of several things ----
  for (const i of [0, 1]) {
    const q = await ev(i => ({ x: spots[i].x, y: spots[i].y, z: THINGS[spots[i].kind].size[2] * LIFE * 0.5 }), i);
    await look(q, q.z);
    check(`looking at thing ${i + 1} of 2, F is for that one`, await ev(i => firstHand()?.spot === spots[i], i), await first_());
    await shot(`${i + 1}-thing`);
  }
  await look(await ev(() => ({ x: body.x, y: body.y })), 1);
  check('looking at the body, F is for the body', /Search the body/.test(await first_()), await first_());
  await shot('3-body');
  await p.keyboard.down('f');
  await run(1);
  check('and holding it searches the body', await ev(() => F.look === body));
  await p.keyboard.up('f');
  await run(0.2);
  // ---- Medicine ----
  await ev(() => {
    F.bodies = [];
    const L = lead(),
      m = F.men.find(m => m !== L);
    // outside, with nothing else about
    const q = ROADS.flat().find(o => [0, 60, 120].every(d => woodAt(o.x + d, o.y) < 0.1 && woodAt(o.x, o.y + d) < 0.1) && riverD(o.x, o.y) > 250);
    Object.assign(L, { x: q.x, y: q.y, hp: 35 });
    Object.assign(m, { x: q.x + 2, y: q.y + 8, hp: 40, post: null });
    Object.assign(UI.field, { x: q.x, y: q.y });
    F.cell = '';
  });
  await run(0.3);
  const pal = () => ev(() => F.men.map(m => ({ x: m.x, y: m.y, hp: m.hp, id: m.id })).find(m => m.id === 'emily'));
  await look(await pal(), 6);
  check('looking at a hurt teammate offers them medicine', /Give Emily medicine/.test(await first_()), await first_());
  await shot('4-teammate');
  await p.keyboard.down('f');
  await run(1.5);
  await shot('5-treating');
  await run(3);
  await p.keyboard.up('f');
  check('held, it gives health back', (await pal()).hp === 90 && (await ev(() => UI.field.carry.meds)) === 1, (await pal()).hp);
  await ev(() => (V.fyaw += Math.PI));
  await run(0.3);
  check('looking at nothing, it is for yourself', /on yourself/.test(await first_()), await first_());
  await shot('6-yourself');
  await p.keyboard.press('e');
  await p.keyboard.press('q');
  check('Q and E do nothing', await ev(() => !F.deed && !F.flee && !(F.volley > F.s)));
  await p.keyboard.down('f');
  await run(4.5);
  await p.keyboard.up('f');
  check('and heals you', await ev(() => lead().hp === 85 && UI.field.carry.meds === 0), await ev(() => lead().hp));
  await run(0.2);
  check('with none left it is no longer offered', !/medicine/.test(await first_()), await first_());
  console.log(errs.length ? 'errors ' + errs.join(' | ') : 'no errors');
  console.log(bad || errs.length ? 'FAILED' : 'all ok');
  await b.close();
  srv.close();
  process.exit(bad || errs.length ? 1 : 0);
})();
