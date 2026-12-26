// The radio operator at the table, how far radios reach, and planning a repeater, in the real page. node reach-page.test.js <folder>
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
  p.setDefaultTimeout(30000);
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
  await p.goto('http://localhost:' + srv.address().port + '/');
  await p.waitForFunction(() => window.__ls);
  await p.click('#tn');
  const ev = f => p.evaluate(f);
  const shot = async n => {
    await ev(() => {
      __ls.draw();
      __ls.drawTop();
      __ls.drawLog();
      __ls.drawLeft(true);
      if (__ls.UI.room) __ls.drawRoom(true);
    });
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 80 });
  };
  await ev(() => {
    for (const x of G.patrols) Object.assign(x, { out: 1e9, x: -9000, y: -9000 });
  });
  const cam = (x, y, D) => ev(`(()=>{Object.assign(__ls.V,{tx:${x},ty:${y},D:${D},yaw:0,pitch:1.2});__ls.draw()})()`);
  const at = f => ev(`(()=>{const q=proj(${f});return [q.x,q.y]})()`);
  const tasks = id => ev(`teamOf('${id}').tasks.map(k=>k.kind).join()`);
  const press = q => p.click('#reach ' + q),
    word = () => p.locator('#reach').innerText();
  // whoever is at the radio is inside
  const G0 = await ev(() => ({ x: G.camp.x, y: G.camp.y }));
  await cam(G0.x, G0.y, 700);
  check(
    'the operator is not in the yard',
    await ev(() => {
      const t = teamOf('RACHEL');
      return atRadio(t) && dist(showPos(t), CABIN_AT) < 45;
    }),
  );
  await p.keyboard.press('Control+a');
  check('picking everyone leaves the operator be', await ev(() => __ls.UI.sel.length === 5 && !__ls.UI.sel.includes('RACHEL')));
  await p.click('[data-team="RACHEL"]');
  check(
    'from the list they can only leave the radio',
    (await p.locator('#orders [data-aim]').count()) === 0 && (await p.locator('[data-now="leave"]').count()) === 1,
  );
  await shot('r1-operator');
  const [ox, oy] = await at('G.camp.x+400,G.camp.y+300');
  await p.mouse.click(ox, oy, { button: 'right' });
  check('an order does not pull them off the radio', (await tasks('RACHEL')) === '' && (await ev(() => G.camp.operator)) === 'rachel');
  await p.click('[data-now="leave"]');
  check('they leave when told to', !(await ev(() => manned())));
  await p.click('[data-team="JAKE"]');
  await p.click('[data-now="man"]');
  check('someone else sits down', (await ev(() => G.camp.operator)) === 'jake' && !(await ev(() => atRadio(teamOf('RACHEL')))));
  await ev(() => manRadio('rachel'));
  // the reach on both maps
  await p.keyboard.press('Escape');
  await p.click('#bReach');
  await ev(() => {
    Object.assign(__ls.V, { tx: 4300, ty: 5200, D: 9500, pitch: 1.05 });
    G.camp.power = 'hi';
  });
  await p.waitForTimeout(400);
  await shot('r2-reach');
  check('it says what the colors mean', /reaches home/.test(await word()));
  await p.click('#bFlat');
  await ev(() => Object.assign(__ls.V, { fx: 5000, fy: 5000, fz: 1.0 }));
  await press('[data-r="plan"]');
  const over = async id => {
    const [x, y] = await at('PLACE.' + id + '.x,PLACE.' + id + '.y');
    await p.mouse.move(x, y);
    await ev(() => __ls.draw());
    await p.waitForTimeout(350);
    await ev(() => __ls.draw());
    return [x, y];
  };
  await over('SAWMILL');
  check('a spot that cannot reach home says so', /cannot reach home/.test(await word()), await word());
  await shot('r3-bad-spot');
  const [tx, ty] = await over('TOWER');
  await p.mouse.click(tx, ty);
  await p.waitForTimeout(300);
  await shot('r4-plan-flat');
  check('a good one says what it adds', /Reaches home with a strong signal/.test(await word()) && /Flag Pond/.test(await word()), await word());
  check('without a repeater it offers to build one', (await p.locator('#reach [data-r="build"]').count()) === 1);
  await ev(() => {
    G.camp.reps = 1;
  });
  await ev(() => __ls.draw());
  await press('[data-r="send"]');
  const who = await ev(() => {
    const t = G.teams.find(t => t.tasks.some(k => k.kind === 'repeater'));
    return t && [t.id, dist(t.tasks[0], PLACE.TOWER) | 0];
  });
  check('someone sets out with it for that spot', who && who[0] !== 'RACHEL' && who[1] < 90, String(who));
  await p.click('#bFlat');
  // the same while giving the order from the bar
  await press('[data-r="off"]');
  await ev(() => {
    G.camp.reps = 1;
  });
  await p.click('[data-team="DEREK"]');
  await p.click('[data-aim="repeater"]');
  await ev(() => Object.assign(__ls.V, { tx: 4300, ty: 5200, D: 9500, pitch: 1.05 }));
  await ev(() => __ls.draw());
  await over('TOWER');
  await shot('r5-order-map');
  check('the reach opens by itself for the order', await p.locator('#reach').isVisible());
  await p.keyboard.press('Escape');
  await ev(() => __ls.draw());
  check('and closes after it', await p.locator('#reach').isHidden());
  // whether a handheld will do, before anyone goes
  await ev(() => {
    G.camp.radios.ham = 1;
    teamOf('DEREK').radio = 'ham';
  });
  await over('FLAGPOND');
  check('the way to a place says whether the radio will reach', /no signal/.test(await ev(() => __ls.UI.hover.text)), await ev(() => __ls.UI.hover.text));
  await shot('r6-hover');
  await over('CLINIC');
  check('and where it does', /reaches home/.test(await ev(() => __ls.UI.hover.text)));
  // what it costs while the pointer moves
  const ms = await ev(() => {
    __ls.V.reach || showReach(true, true);
    const L = [];
    for (let i = 0; i < 12; i++) {
      RCH.hov = { x: 2000 + i * 331, y: 3000 + i * 217 };
      RCH.moved = performance.now();
      RCH.t = 0;
      const a = performance.now();
      reachTick();
      L.push(performance.now() - a);
    }
    return Math.max(...L.slice(1));
  });
  check('moving the pointer is quick', ms < 120, ms.toFixed(0) + ' ms');
  await ev(() => showReach(false));
  // on foot: on the stool, at the desk
  await p.keyboard.press('Escape');
  await p.click('[data-team="EMILY"]');
  await p.keyboard.press('v');
  await p.waitForTimeout(500);
  const seat = await ev(() => {
    const s = cabinSpot([-3.4, -1.2]);
    Object.assign(lead(), { x: s.x, y: s.y });
    __ls.V.fyaw = Math.atan2(radioSeat().x - s.x, s.y - radioSeat().y);
    for (let i = 0; i < 40; i++) __ls.draw();
    const m = setsNear(lead())[0].people.find(m => m.id === 'rachel');
    return m && { job: m.job, off: dist(m, radioSeat()), wall: inWall(m.x, m.y, 0) };
  });
  check('on foot they sit at the desk', seat && seat.job === 'radio' && seat.off < 1, JSON.stringify(seat));
  await p.waitForTimeout(600);
  await shot('r7-on-foot');
  console.log(errs.length ? 'FAILED: ' + errs.join('; ') : 'all good');
  await b.close();
  srv.close();
  process.exit(errs.length ? 1 : 0);
})();
