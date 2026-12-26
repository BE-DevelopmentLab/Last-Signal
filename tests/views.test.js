// Third person and first person: plays them in a real page and saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/views';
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
    .waitForFunction(() => window.__ls && typeof FG !== 'undefined' && FG, null, { timeout: 15000 })
    .catch(e => {
      console.log(errs);
      throw e;
    });
  const ev = f => p.evaluate(f);
  const run = s =>
    ev(`(()=>{for(let i=0;i<${Math.round(s * 30)};i++){if(!UI.field)break;fieldKeys(1/30);fieldTick(1/30);if(UI.field)advance(1/30*fieldRate())}})()`);
  const shot = async n => {
    await ev(() => {
      __ls.draw();
      if (UI.field) {
        V.fx3 = 9e4;
        __ls.draw();
        fieldHud();
      }
      __ls.drawTop();
      __ls.drawLog();
      if (UI.room) __ls.drawRoom(true);
      __ls.draw();
      document.getElementById('toast').textContent = '';
    });
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 82 });
  };
  await p.click('#tn');
  // the first map has one patrol that walks; two more, to have several about
  await ev(() => {
    G.patrols.splice(1, 0, ...['IRON', 'PINE'].map((id, i) => ({ ...G.patrols[0], id, x: G.posts[i].x, y: G.posts[i].y, path: [], beat: undefined })));
  });
  await ev(() => {
    group(['BRAD', 'EMILY', 'AMANDA', 'RACHEL'].map(teamOf));
    for (const q of G.patrols) {
      q.x = 60;
      q.y = 60;
      q.path = [];
      q.mode = 'rest';
      q.until = 1e9;
    }
    pickTeams([G.teams[0].id].map(() => G.teams.find(t => t.people.length === 4).id));
  });
  // this test is about the views, so a lucky shot must not wipe out the team halfway
  await ev(() => {
    window.hitMan = m => Object.assign(m, { hp: 100, fatal: false, bleed: 0 });
  });
  await p.keyboard.press('v');
  console.log('on foot', await ev(() => UI.field && UI.field.people.join()));
  await p.mouse.move(800, 260);
  await run(0.5);
  await shot('1-camp');
  const x0 = await ev(() => [lead().x, lead().y]);
  await p.keyboard.down('w');
  await run(4);
  await shot('2-walk');
  await p.keyboard.up('w');
  console.log('walked', await p.evaluate(([x, y]) => Math.round(Math.hypot(lead().x - x, lead().y - y)), x0));
  await ev(() => {
    const t = UI.field;
    let q;
    for (let i = 0; i < 4000; i++) {
      q = { x: 2400 + i * 0.9, y: 3000 + ((i * 37) % 2500) };
      if (woodAt(q.x, q.y) > 0.55 && woodAt(q.x + 60, q.y - 60) > 0.45 && riverD(q.x, q.y) > 300) break;
    }
    t.x = q.x;
    t.y = q.y;
    F.men.forEach((m, i) => {
      m.x = q.x + i * 6;
      m.y = q.y + i * 4;
    });
    F.cell = '';
    F.who = 'brad';
    G.t = 9 * 60;
    const e = G.patrols[0];
    e.x = q.x + 70 * Math.sin(V.fyaw) + 20;
    e.y = q.y - 70 * Math.cos(V.fyaw);
    e.n = 6;
    e.mode = 'route';
    e.path = [{ x: e.x + 300, y: e.y }];
  });
  await run(0.6);
  await shot('3-woods');
  await ev(() => {
    const f = F.foes.filter(f => !f.dead)[0];
    const q = proj(f.x, f.y, 4);
    turnView((q.x - V.W / 2) / FIELD.turn / pxPerRad(), (q.y - V.H / 2) / FIELD.turn / pxPerRad());
    V.ads = true;
  });
  await p.keyboard.press(';');
  await ev(() => {
    F.trigger = true;
  });
  await run(0.25);
  await shot('4-fight');
  await run(1.5);
  await ev(() => {
    F.trigger = V.ads = false;
  });
  await shot('5-fight');
  console.log('foes', await ev(() => JSON.stringify([F.foes.length, F.bodies.length, F.hot(), F.men.map(m => [m.id, Math.round(m.hp), m.mag])])));
  // this test is about the views, so the fight is made easy to win
  await ev(() => {
    for (const f of F.foes) f.hp = 1;
    F.men.forEach(m => (m.hp = 100));
  });
  await run(25);
  console.log('after', await ev(() => JSON.stringify([F.hot(), F.bodies.length, G.patrols.map(p => p.n)])));
  await ev(() => {
    G.t = 22 * 60 + 1440;
    const t = UI.field;
    for (const q of G.patrols) {
      delete q.fight;
      q.hunt = null;
    }
    t.hunt = null;
    const e = G.patrols[1];
    e.x = lead().x + 90 * Math.sin(V.fyaw);
    e.y = lead().y - 90 * Math.cos(V.fyaw);
    e.n = 5;
    e.mode = 'route';
    e.path = [{ x: e.x + 400, y: e.y }];
    F.lamp = true;
  });
  await p.mouse.move(900, 240);
  await run(0.5);
  await shot('6-night');
  await ev(() => {
    const e = G.patrols[1];
    e.x = 60;
    e.y = 60;
    e.path = [];
    e.mode = 'rest';
    F.foes = [];
    G.t = 16.5 * 60 + 1440;
    const d = G.patrols[0];
    d.x = lead().x + 330 * Math.sin(V.fyaw);
    d.y = lead().y - 330 * Math.cos(V.fyaw);
    d.n = 6;
    d.mode = 'rest';
    d.until = 1e9;
  });
  await p.keyboard.press('b');
  await p.keyboard.down('ArrowUp');
  await run(0.8);
  await p.keyboard.up('ArrowUp');
  console.log('recon', await ev(() => JSON.stringify([V.glass, Math.round(V.sF)])));
  await run(0.4);
  await shot('7-recon');
  await p.mouse.wheel(0, 600);
  await ev(() => {
    V.fpitch = 0;
  });
  console.log(
    'patrol',
    await ev(() => JSON.stringify([G.patrols[0].fight, F.foes.length, F.foes.filter(f => f.seen).length, Math.round(dist(G.patrols[0], lead()))])),
  );
  await shot('8-far');
  await p.keyboard.press('Tab');
  await ev(() => {
    const t = UI.field;
    t.x = PLACE.RICECREEK.x + 20;
    t.y = PLACE.RICECREEK.y + 70;
    F.men.forEach((m, i) => {
      m.x = t.x + i * 6;
      m.y = t.y + i * 3;
    });
    F.cell = '';
    G.t = 1440 + 16 * 60;
    F.who = null;
  });
  await run(0.3);
  await shot('9-town');
  console.log('state', await ev(() => JSON.stringify([F.hot(), !!UI.field])));
  await ev(() => {
    for (const q of G.patrols) delete q.fight;
  });
  await p.keyboard.press('v');
  console.log('left', await ev(() => !UI.field));
  await ev(() => {
    G.camp.operator = 'rachel';
    G.camp.scanner = true;
    G.t = 1440 + 15 * 60;
    advance(3);
  });
  await p.keyboard.press('r');
  await ev(() => {
    drawTent(true);
    drawRoom(true);
    drawTent(true);
  });
  await shot('10-tent');
  for (const [k, x] of [
    ['radio', 0],
    ['map', 0],
    ['code', 0],
    ['contacts', 0],
    ['log', 0],
  ]) {
    await ev(`focusTent('${k}');drawTent(true)`);
    await shot('11-' + k);
  }
  await ev(() => {
    G.t = 1440 + 22 * 60;
    focusTent(null);
    drawTent(true);
  });
  await shot('12-tent-night');
  await p.click('#bDesk');
  await shot('13-all');
  await p.click('#bDesk');
  await p.mouse.move(700, 330);
  console.log('hover', await ev(() => TV.hover));
  await p.click('#bLeave');
  console.log('out', await ev(() => !UI.room));
  // a patrol seen from far off while the view is away, then the live loop with real keys and mouse
  console.log(
    'seen from far',
    await ev(() => {
      G.t = 2 * 1440 + 13 * 60;
      const t = G.teams.find(t => t.people.length === 1);
      t.radio = null;
      let a, b2;
      for (let i = 0; i < 9000; i++) {
        a = { x: 600 + Math.random() * 6800, y: 600 + Math.random() * 6800 };
        b2 = { x: a.x + 300, y: a.y + 60 };
        if (woodAt(a.x, a.y) < 0.1 && woodAt(b2.x, b2.y) < 0.2 && canSee(a, b2) && riverD(a.x, a.y) > 200) break;
      }
      t.x = t.rep.x = G.camp.x;
      t.y = t.rep.y = G.camp.y;
      goWith(t);
      F.men[0].x = t.x = a.x;
      F.men[0].y = t.y = a.y;
      F.cell = '';
      for (const q of G.patrols) {
        q.x = 60;
        q.y = 60;
        q.mode = 'rest';
        q.path = [];
        q.until = 1e9;
      }
      const e = G.patrols[2];
      e.x = b2.x;
      e.y = b2.y;
      F.foes = [];
      V.fyaw = 1.57;
      lookFar();
      for (let i = 0; i < 30; i++) fieldTick(1 / 30);
      return [F.foes.filter(f => f.seen).length, e.fight, F.hot()].join();
    }),
  );
  await shot('14-seen');
  const p2 = await b.newPage({ viewport: { width: 800, height: 500 } });
  p2.on('pageerror', e => errs.push('live ' + e.message));
  await p2.route('**/*', r => {
    const u = r.request().url();
    if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'text/javascript' });
    if (u.startsWith('http://localhost') || u.startsWith('blob:')) return r.continue();
    return r.abort();
  });
  await p2.goto('http://localhost:' + srv.address().port + '/', { timeout: 120000 }); // the first page is still drawing
  await p2.click('#tn');
  await p2.keyboard.press('2');
  await p2.keyboard.press('v');
  await p2.keyboard.down('w');
  await p2.mouse.move(500, 150);
  await p2.mouse.down();
  await p2.waitForTimeout(5000);
  await p2.mouse.up();
  await p2.keyboard.up('w');
  console.log('live', await p2.evaluate(() => JSON.stringify([UI.field.id, Math.round(dist(lead(), G.camp)), P('brad').ammo, Math.round(G.t)])));
  await p2.keyboard.press('v');
  await p2.keyboard.press('r');
  await p2.waitForTimeout(1500);
  console.log('live tent', await p2.evaluate(() => UI.room && !UI.field));
  console.log('errors', [...new Set(errs)]);
  await b.close();
  srv.close();
  process.exit(errs.length ? 1 : 0);
})().catch(e => {
  console.log('FAIL', e.message);
  process.exit(1);
});
