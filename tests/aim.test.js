// Aiming on foot in the real page: the one marked on the screen is the one who gets shot at. Saves screenshots to the folder given.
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
    group(['RUTH', 'DEAN'].map(teamOf));
    pickTeams([G.teams[0].id]);
    G.t = 11 * 60;
    for (const q of G.patrols) Object.assign(q, { x: 60, y: 60, path: [], mode: 'rest', until: 1e9, truck: false });
  });
  await p.keyboard.press('v');
  let bad = 0;
  const check = (name, ok, more = '') => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, more);
  };
  // Dean in the open with two soldiers up ahead, one behind the other and a little to the side, who stand still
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
    bePerson('dean');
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
    window.at_ = (i, up_) => proj(F.foes[i].x, F.foes[i].y, up_);
    window.words = [];
    const old = octx.fillText.bind(octx);
    octx.fillText = (s, ...r) => (words.push(s), old(s, ...r));
    window.look = (x, y, n = 25) => {
      V.mx = x;
      V.my = y;
      for (let k = 0; k < n; k++) {
        fieldKeys(1 / 30);
        fieldTick(1 / 30);
      }
      words.length = 0;
      __ls.draw();
      return { on: F.foes.indexOf(F.on), words: words.join(' | ') };
    };
    // the view moves with the pointer, so follow the soldier for a few frames
    window.lookAt = (i, up_) => {
      let r;
      for (let k = 0; k < 6; k++) {
        const q = at_(i, up_);
        r = look(q.x, q.y, 6);
      }
      return r;
    };
    look(683, 300);
  });
  const shot = async n => {
    await p.evaluate(() => {
      __ls.draw();
      fieldHud();
      document.getElementById('toast').style.display = 'none';
    });
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 85 });
  };
  let r = [];
  for (const h of [0.5, 4, 8]) r.push(await p.evaluate(h => lookAt(0, h), h));
  check(
    'feet, chest and head all pick the same soldier',
    r.every(q => q.on === 0),
    r.map(q => q.on).join(),
  );
  check('the label says who, how far and that it is clear', /Radio operator, \d+ m, chest/.test(r[1].words) && /Clear shot/.test(r[1].words), r[1].words);
  await shot('1-clear');
  r = await p.evaluate(() => lookAt(1, 4));
  check('the one beside is picked when pointed at', r.on === 1, r.words);
  r = await p.evaluate(() => {
    lookAt(0, 4);
    const L = lead(),
      n = F.shots.length;
    let hits = 0;
    for (let i = 0; i < 20; i++) {
      Object.assign(L, { cd: 0, rel: 0, mag: 20, shotT: -9 });
      F.foes[0].hp = 1e6;
      F.foes[0].ar = 100;
      F.shots = [];
      shoot(L, L.ah, null, { spread: 0.7, aim: 'chest', far: dist(L, F.on) });
      if (F.shots.some(s => s.hit)) hits++;
    }
    return hits;
  });
  check('and most rounds hit the one who is marked', r >= 14, r + ' of 20');
  r = await p.evaluate(() => {
    // open ground well to the side of both
    const L = lead();
    F.word = null;
    return look(V.W * 0.25, 330);
  });
  check('nobody is marked on open ground', r.on === -1 && !/Clear shot/.test(r.words), r.words);
  // a wall between them
  r = await p.evaluate(() => {
    const L = lead();
    SOLIDS.push({ o: { visible: true }, x: L.x + 3, y: L.y - 20, w: 14, d: 1, h: 6, r: 0, m: 'hard' });
    F.word = null;
    return lookAt(0, 4);
  });
  check('it says when something solid is in the way', r.on === 0 && /A wall is in the way/.test(r.words) && !/Clear shot/.test(r.words), r.words);
  await shot('2-blocked');
  r = await p.evaluate(() => {
    SOLIDS.pop();
    F.foes[1].x = lead().x + 3.2;
    F.foes[1].y = lead().y - 20;
    return lookAt(0, 6);
  });
  check('and when someone else would be hit first', /Someone else is in the way/.test(r.words) || r.on === 1, r.words);
  await shot('3-someone-else');
  check('only one cross is on the screen', (await p.evaluate(() => ov.style.cursor)) === 'none');
  await p.evaluate(() => {
    F.foes = [];
    leaveField('done');
  });
  check('the ordinary pointer comes back on the map', (await p.evaluate(() => ov.style.cursor)) === '');
  check('no errors', !errs.length, errs.join(' | '));
  await b.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
