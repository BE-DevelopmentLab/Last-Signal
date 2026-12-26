// Combat on foot in the real page: ambush, breaking away, searching the dead, trucks and a listening post. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/combat';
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
  // luck must not decide this test, so nobody of yours stays hurt. Who wins is checked in fight.test.js
  const run = s =>
    ev(
      `(()=>{for(let i=0;i<${Math.round(s * 30)};i++){if(!UI.field)break;for(const m of F.men){m.hp=100;m.down=0}fieldKeys(1/30);fieldTick(1/30);if(UI.field)advance(1/30*fieldRate())}})()`,
    );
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
  let bad = 0;
  const check = (name, ok, more = '') => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, more);
  };
  // stands the team somewhere, with patrol 0 at an offset and the rest out of the way
  const put = (x, y, dx, dy, n) =>
    p.evaluate(
      ([x, y, dx, dy, n]) => {
        const t = UI.field;
        for (const q of G.patrols) {
          delete q.fight;
          Object.assign(q, { x: 60, y: 60, path: [], mode: 'rest', until: 1e9, truck: false, lost: 0 });
        }
        F.foes = [];
        F.after = null;
        t.x = x;
        t.y = y;
        t.grace = 0;
        F.men.forEach((m, i) => Object.assign(m, { x: x + (i % 3) * 7, y: y + Math.floor(i / 3) * 7, hp: 100, down: 0 }));
        F.cell = '';
        if (n) Object.assign(G.patrols[0], { x: x + dx, y: y + dy, n, path: [{ x: x - dx * 2, y: y - dy * 2 }], mode: 'route' });
      },
      [x, y, dx, dy, n],
    );
  await p.click('#tn');
  await ev(() => {
    group(['EMILY', 'BRAD', 'DEREK', 'AMANDA', 'JAKE', 'RACHEL'].map(teamOf));
    pickTeams([G.teams[0].id]);
    G.t = 9 * 60;
  });
  // a head or heart hit would end one of your people at once
  await ev(() => {
    window.hitMan = m => Object.assign(m, { hp: 100, fatal: false, bleed: 0 });
  });
  await p.keyboard.press('v');
  await p.mouse.move(700, 250);
  const spot = await ev(() => {
    // beside a road, in light woods
    for (const r of ROADS)
      for (const a of r) {
        const q = { x: a.x + 95, y: a.y };
        if (
          inMap(q) &&
          woodAt(q.x, q.y) > 0.3 &&
          woodAt(q.x, q.y) < 0.8 &&
          riverD(q.x, q.y) > 200 &&
          !PLACES.some(o => dist(o, q) < 400) &&
          Math.abs(hAt(q.x, q.y) - hAt(a.x, a.y)) < 20
        )
          return q;
      }
    return null;
  });
  await put(spot.x, spot.y, -105, 10, 6);
  await ev(() => {
    G.patrols[0].truck = true;
    V.fyaw = -1.3;
    setRule('ambush');
  });
  await run(1.5);
  check(
    'odds are shown',
    /odds/.test(await ev(() => document.getElementById('fodds').textContent + (fieldHud(), document.getElementById('fodds').textContent))),
    await ev(() => document.getElementById('fodds').textContent),
  );
  await shot('1-ambush');
  await p.keyboard.press('q');
  await run(1.2);
  await shot('2-first-shots');
  check('a fight started', await ev(() => F.hot() || F.bodies.length > 0));
  await p.keyboard.press('f');
  check('F breaks away', await ev(() => F.flee || !F.hot()));
  const a0 = await ev(() => [lead().x, lead().y]);
  await run(4);
  await shot('3-break-away');
  console.log('ran', await p.evaluate(([x, y]) => Math.round(Math.hypot(lead().x - x, lead().y - y)), a0));
  // win one, then search the dead
  await ev(() => {
    G.t = 9 * 60;
    F.bodies = [];
  });
  await put(spot.x, spot.y, -100, 10, 4);
  await ev(() => {
    G.patrols[0].truck = true;
    setRule('ambush');
  });
  await run(1);
  await ev(() => {
    volley();
    for (const f of F.foes) if (f.p === G.patrols[0].id) f.hp = 1;
  });
  for (let i = 0; i < 30 && (await ev(() => F.hot() || F.foes.some(f => !f.dead && f.p === G.patrols[0].id))); i++) await run(1);
  console.log('after', await ev(() => JSON.stringify([F.hot(), F.bodies.length, F.men.map(m => Math.round(m.hp))])));
  await ev(() => fieldHud());
  await shot('4-bodies');
  // by hand now: beside one of them, E held until what they have is laid out, then one thing at a time
  await ev(() => {
    const b = F.bodies.find(b => b.foe && !b.empty),
      L = lead();
    Object.assign(L, { x: b.x + 5, y: b.y });
    F.go = { x: 0, y: 0 };
  });
  await run(0.2);
  await ev(() => bodyStart(true)); // as the button does. The key takes whatever is closest, and their truck may be
  await run(2);
  await shot('5-searching');
    console.log(
      'hold',
      await ev(() =>
        JSON.stringify([!!F.look, F.tend, F.hot(), F.look && F.look.look, F.deed && F.deed.do, firstHand(), UI.field.tasks.length, lead().v, F.go, !!F.drag]),
      ),
    );
  await run(1.4);
  await ev(() => __ls.draw());
  check(
    'holding E lays out what the body has',
    await ev(() => !!F.loot && UI.kit && !!document.querySelector('#kit .kcase')),
    await ev(() =>
      JSON.stringify([
        !!F.loot,
        !!F.look,
        UI.kit,
        F.hot(),
        F.men.some(m => m.down),
        !!bodyNear(),
        F.tend,
        F.bodies.map(b => [b.foe, b.empty, Math.round(dist(b, lead())), b.look]),
      ]),
    ),
  );
  await ev(() => {
    const b = F.loot,
      t = UI.field;
    for (const k of bodyKeys(b)) for (let n = b.kit[k]; n > 0; n--) bodyTake(t, P(lead().id), b, k);
    openKit(false);
    // the automatic player goes through the rest, as it always has
    F.strip = true;
  });
  const say0 = await ev(() => document.getElementById('toast').textContent);
  check('and you are told what you took', /^Searched a body\. Took /.test(say0), say0);
  for (let i = 0; i < 40 && (await ev(() => F.strip)); i++) await run(1);
  const say = await ev(() => document.getElementById('toast').textContent);
  await shot('6-searched');
  check('and you are told what they had', /^Searched /.test(say) && (await ev(() => G.log.some(l => /: Searched .*Took /.test(l.text)))), say);
  const got = await ev(() =>
    JSON.stringify({ bag: UI.field.bag, carry: UI.field.carry, vests: F.men.filter(m => m.ar > 0).length, guns: F.men.map(m => P(m.id).weapon) }),
  );
  check('the dead were searched', await ev(() => F.bodies.some(b => b.foe) && F.bodies.every(b => !b.foe || b.empty)), got);
  // the truck
  const tr = await ev(() => G.trucks.map(q => ({ ...q })));
  check('the patrol had a truck', tr.length > 0, JSON.stringify(tr));
  await ev(() => {
    const q = G.trucks[0];
    F.men.forEach((m, i) => Object.assign(m, { x: q.x + 12 + i * 3, y: q.y + 10 }));
    UI.field.x = q.x + 12;
    UI.field.y = q.y + 10;
    F.cell = '';
    q.owner = null;
    for (const o of G.patrols) Object.assign(o, { x: 60, y: 60, path: [], mode: 'rest', until: 1e9 });
    F.foes = [];
    F.after = null;
  });
  await run(0.6);
  await shot('7-truck');
  await ev(() => fieldAct('drive'));
  check('driving off goes back to the map', await ev(() => !UI.field && !!G.teams[0].truck));
  const d0 = await ev(() => dist(G.teams[0], G.camp));
  await ev(() => {
    for (let i = 0; i < 40; i++) advance(1);
    drawLeft(true);
  });
  await shot('8-map');
  await ev(() => {
    for (let i = 0; i < 2000 && !atCamp(G.teams[0]); i++) advance(1);
    advance(20);
  });
  check(
    'the truck brought them home',
    await ev(() => atCamp(G.teams[0]) && G.trucks.some(q => q.ours)),
    `${Math.round(d0)} m; ` + (await ev(() => JSON.stringify(G.camp.gear))),
  );
  // handing gear out
  await ev(() => {
    G.camp.gear.vest += 2;
    G.camp.gear.ak += 2;
    G.camp.gear.uni += 6;
    pickTeams([G.teams[0].id]);
    drawLeft(true);
  });
  await p.click('[data-kit-open]');
  await shot('9-gear');
  // whoever took up an AK in the fight has one, and is rightly not offered another
  if (await ev(() => P(KIT.who).weapon !== 'ak')) {
    await p.click('.kslot[data-slot=gun]');
    await p.click('.kopen [data-k=ak]');
  }
    console.log(
      'uni',
      await ev(() =>
        JSON.stringify([
          UI.kit,
          !!UI.field,
          atCamp(kitTeam()),
          kitTeam().away,
          G.camp.gear.uni,
          kitTeam().bag.uni,
          kitTeam().people.length,
          dressed(kitTeam()),
          !!F.loot,
          document.querySelector('#kit .kside').textContent.slice(0, 300),
        ]),
      ),
    );
  await p.click('[data-uni]');
  check('uniforms can be worn', await ev(() => dressed(G.teams[0])));
  // a listening post
  await ev(() => {
    goWith(G.teams[0]);
    UI.field.uni = false;
  });
  const lp = await ev(() => ({ x: G.posts[0].x, y: G.posts[0].y }));
  await put(lp.x + 75, lp.y + 20, 0, 0, 0);
  await ev(() => {
    UI.field.seen.LP1 = G.t;
    setRule('ambush');
    G.t = Math.floor(G.t / 1440) * 1440 + 11 * 60;
    V.fyaw = -1.57;
  });
  await run(1);
  await shot('10-post');
  const g0 = await ev(() => [F.guards.length, F.foes.filter(f => f.p === 'LP1').length, F.foes.filter(f => f.seen).length].join());
  check('the post has guards you can meet', !/^0|,0,/.test(g0), g0);
  await ev(() => {
    volley();
    for (const f of F.foes) f.hp = 1;
  });
  for (let i = 0; i < 40 && (await ev(() => G.posts[0].guards > 0 && !!UI.field)); i++) {
    await ev(() => volley());
    await run(1);
  }
  check('the guards can be killed', await ev(() => G.posts[0].guards <= 3), await ev(() => [G.posts[0].guards, F.bodies.length].join()));
  await ev(() => {
    G.posts[0].guards = 0; // any who pulled back are left out of the next step
    F.guards = [];
  });
  await put(lp.x + 14, lp.y + 8, 0, 0, 0);
  await ev(() => fieldAct('burn'));
  await run(7);
  check('the generator burns', await ev(() => G.posts[0].down > G.t));
  await shot('11-burned');
  check('the game still saves', await ev(() => !!JSON.stringify(G)));
  console.log('errors', [...new Set(errs)]);
  await b.close();
  srv.close();
  process.exit(errs.length || bad ? 1 : 0);
})().catch(e => {
  console.log('FAIL', e.message);
  process.exit(1);
});
