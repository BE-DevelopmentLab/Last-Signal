// Clicks through towns, volunteers, the UN, a deputy and the resistance's favors in the real page. node folk-page.test.js <folder>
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
  const F_ = '#left button[data-folk';
  await ev(() => {
    for (const x of G.patrols) Object.assign(x, { out: 1e9, x: -9000, y: -9000 });
    for (const u of G.law) Object.assign(u, { mode: 'off', next: 1e9, x: -9000, y: -9000 });
    Object.assign(G.camp, { food: 60, batt: 20 });
    const o = G.towns.find(q => q.id === 'FLAGPOND');
    Object.assign(o, { ally: true, known: true, trust: 62, need: { k: 'meds', n: 3, of: 3, by: 1e9 } });
    o.seen = { ...townNews(o), t: G.t };
    const p = volunteer(o, true),
      q = volunteer(o, true);
    Object.assign(p, { side: 'informer', seems: 'informer', trade: 'hunter' });
    teamOf('DEREK').people.push(p.id, q.id);
    window.__v = [p.id, q.id];
    __ls.UI.camp = true;
    __ls.UI.sel = [];
    __ls.drawLeft(true);
  });
  const left = () => p.textContent('#left'),
    ids = await ev(() => __v);
  let txt = await left();
  check('the camp panel lists towns and what they asked for', /Flag Pond: friendly, 62 of 100/.test(txt) && /Asked for 3 medicine/.test(txt));
  check('and the volunteers', (await p.locator(`${F_}^=talk]`).count()) === 2);
  await p.click(`${F_}="talk:${ids[0]}"]`);
  check('a talk leaves an impression', /Something did not fit/.test(await left()));
  await p.selectOption('[data-tale]', 'QUARRY');
  await p.click(`${F_}="tale:${ids[0]}"]`);
  check('a story is told', /Told about/.test(await left()));
  await p.click(`${F_}="hold:${ids[0]}"]`);
  check('someone can be held', /Under guard/.test(await left()));
  await shot('folk-camp');
  await p.click(`${F_}="free:${ids[0]}"]`);
  await p.click(`${F_}="home:${ids[1]}"]`);
  check('and released, or sent home', (await p.locator(`${F_}^=talk]`).count()) === 1);
  // the town menu, with the UN there and a deputy known
  await ev(() => {
    const at = PLACE.FLAGPOND;
    Object.assign(G.law[0], { x: at.x + 30, y: at.y, mode: 'stay', to: 'FLAGPOND', until: 1e9, path: [] });
    G.law[1].friend = true;
    folkHeard({ k: 'law', id: 'UN', x: at.x + 30, y: at.y, n: 4, stay: true }, null, G.t);
    folkHeard({ k: 'law', id: 'CAR1', x: at.x - 160, y: at.y + 60, n: 2 }, null, G.t);
    folkHeard({ k: 'pass', id: 'CAR1' }, null, G.t);
    Object.assign(__ls.UI, { camp: false, sel: ['AMANDA'] });
    Object.assign(__ls.V, { tx: at.x, ty: at.y, D: 1500 });
    G.goal.res = G.t;
    G.goal.cell = { x: G.cell.x, y: G.cell.y, name: G.cell.name };
    Object.assign(G.cell, { met: true, members: 4, risk: 0 });
    openMenu(500, 100, at);
  });
  let menu = await p.textContent('#menu');
  check(
    'the town offers the aid line and the deputy',
    /Hide gear nearby, then line up for UN aid/.test(menu) && /Wait for Deputy Yates/.test(menu) && /driven on/.test(menu),
  );
  check('and says what the town asked for', /They asked for 3 medicine/.test(menu));
  await shot('folk-town');
  await p.click('#menu [data-o="aid:near"]');
  check(
    'the aid order hides the gear, lines up and collects it',
    await ev(() =>
      teamOf('AMANDA')
        .tasks.map(k => k.kind)
        .join()
        .startsWith('shed,aid,arm'),
    ),
  );
  // unarmed on foot, then armed again
  await ev(() => {
    const t = teamOf('AMANDA');
    t.tasks = [];
    Object.assign(t, { x: PLACE.FLAGPOND.x + 400, y: PLACE.FLAGPOND.y });
    FOLK_TASK.shed(Object.assign(t, { work: 99 }));
    G.known.gear = G.gear.map(g => ({ id: g.id, x: g.x, y: g.y, t: G.t, who: g.own }));
    Object.assign(__ls.V, { tx: t.x, ty: t.y, D: 700 });
    P('amanda').fame = 70;
    __ls.drawLeft(true);
  });
  await p.click('[data-kit-open]');
  check('the panel says who is unarmed and known', /Unarmed/.test(await p.textContent('#kit')) && /soldiers know this face/.test(await p.textContent('#kit')));
  await p.waitForTimeout(500);
  await shot('folk-unarmed');
  await ev(() => {
    const t = teamOf('AMANDA');
    armUp(t);
    Object.assign(t, { x: G.camp.x, y: G.camp.y });
    P('amanda').fame = 0;
    G.known.gear = [];
    openMenu(500, 100, PLACE.FLAGPOND);
  });
  check('and they are armed again', await ev(() => P('amanda').weapon === 'pistol'));
  await p.click('#menu [data-o="sound:CAR1"]');
  check('the order carries which deputy', await ev(() => teamOf('AMANDA').tasks.some(k => k.kind === 'sound' && k.who === 'CAR1')));
  await ev(() => {
    __ls.UI.sel = ['RACHEL'];
    openMenu(500, 100, G.goal.cell);
  });
  menu = await p.textContent('#menu');
  check('the cellar offers favors', /win people over/.test(menu) && /Hide in their cellar/.test(menu));
  await p.click('#menu [data-o="friends:eyes"]');
  check('the order carries which favor', await ev(() => teamOf('RACHEL').tasks.some(k => k.kind === 'friends' && k.ask === 'eyes' && dist(k, G.cell) < 5)));
  // the radio room
  await ev(() => {
    const c = G.contacts[0];
    c.heard = true;
    __ls.showRoom(true);
    document.querySelectorAll('button').forEach(b => b.textContent === 'Show everything' && b.click());
    __ls.UI.tab = 'contacts';
    __ls.drawRoom(true);
  });
  txt = await p.textContent('#pane');
  check('Emily or Derek can ask what only a local knows', /only a local knows/.test(txt));
  check('the deputies are listed with what is known', /Deputy Yates/.test(txt) && /Has seen us and driven on/.test(txt));
  await shot('folk-radio');
  await ev(() => __ls.showRoom(false));
  // on foot beside the UN
  await ev(() => {
    const t = teamOf('EMILY');
    Object.assign(t, { x: PLACE.FLAGPOND.x + 30, y: PLACE.FLAGPOND.y - 130, away: true, tasks: [], path: [], policy: 'silent' });
    __ls.UI.sel = ['EMILY'];
    FIELD.anyTime = true;
    goWith(t);
    for (let i = 0; i < 40; i++) fStep(0.05);
  });
  const foot = await ev(() => ({ on: !!F.t, law: F.guards.filter(g => g.law).length, men: F.foes.filter(f => f.p === 'UN').length, fight: F.hot() }));
  check('UN soldiers stand there on foot and do not open fire', foot.on && foot.law === 1 && foot.men === 4 && !foot.fight, JSON.stringify(foot));
  await shot('folk-foot');
  const saw = await ev(() => {
    const t = F.t;
    G.t = 12 * 60;
    // stand right in front of one of them, wherever they stroll between the houses
    for (let i = 0; i < 1200 && !(t.lawT > G.t); i++) {
      const f = F.foes.find(q => q.p === 'UN');
      if (i % 40 === 0) {
        const q = { x: f.x + Math.sin(f.h) * 14, y: f.y + Math.cos(f.h) * 14 };
        F.men.forEach((m, j) => Object.assign(m, { x: q.x + j * 3, y: q.y }));
        Object.assign(t, q);
      }
      fStep(0.05);
    }
    return { told: t.lawT > G.t, hot: F.hot() };
  });
  check('seen by them, they report instead of shooting', saw.told && !saw.hot, JSON.stringify(saw));
  const shotAt = await ev(() => {
    const g = F.guards.find(q => q.law);
    alarm(g, 'shot');
    const hot = F.hot(),
      was = G.towns.map(o => o.trust);
    for (const f of F.foes.filter(f => f.p === 'UN')) killFoe(f);
    for (let i = 0; i < 200 && g.fight; i++) fStep(0.05);
    return { hot, less: G.towns[0].trust < was[0], gone: G.law[0].guards, over: !g.fight };
  });
  check('shooting them starts a fight and costs trust', shotAt.hot && shotAt.less && shotAt.gone === 0 && shotAt.over, JSON.stringify(shotAt));
  console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'all good');
  await b.close();
  srv.close();
  process.exit(errs.length ? 1 : 0);
})();
