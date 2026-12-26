// A raid on the camp in the real page: the choice, packing the radio, getting out, holding, and losing. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/raid';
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
  // nobody of yours stays hurt unless a check wants it. Who wins is checked in raid.test.js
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
  // a raid of two squads, coming until the page asks
  const raid = seed =>
    ev(`(()=>{
      if (UI.field) leaveField('next');
      newGame(${seed}); resetUI(); hideTitle(); UI.ended = false; setSpeed(1);
      G.t = 14 * 60;
      const c = G.camp, i = 2 + ${seed} % 3, at = { x: c.x + Math.cos(i) * 700, y: c.y + Math.sin(i) * 700 };
      G.patrols.forEach((p, k) => Object.assign(p, k < 2 ? { ...at, n: 6, truck: false, mode: 'raid', path: [{ x: c.x, y: c.y }] } : { out: 1e9, x: -9000, y: -9000, path: [] }));
      G.en.camp = { x: c.x, y: c.y };
      for (let k = 0; k < 200 && !raidAsks(); k++) advance(0.5);
      raidCard();
    })()`);
  const click = s => p.click(s);

  await raid(11);
  const t0 = await ev(() => G.t);
  check('the page asks how to meet it', await ev(() => raidAsks() && !$('raid').hidden), await p.textContent('#raid h2'));
  await ev(() => advance(30));
  check('the clock waits', (await ev(() => G.t)) === t0);
  await shot('choice');
  await click('[data-raid=foot]');
  check('everyone at camp is on foot', await ev(() => !!UI.field && F.men.length === 6 && $('raid').hidden && F.rule === 'ambush'));
  await run(1);
  await ev(() => {
    leaveField();
    fieldHud();
  });
  check('no leaving for the map in a raid', await ev(() => !!UI.field));
  check('the screen says where the radio is', /radio is still in the radio room/i.test(await p.textContent('#fodds')), await p.textContent('#fodds'));
  await shot('start');
  const walkTo = f =>
    ev(`(()=>{const q=(${f})();F.men.forEach((m,i)=>Object.assign(m,{x:q.x+(i%3)*2,y:q.y+(i>2)*3,post:null}));Object.assign(F.t,q);F.stay=false})()`);
  await walkTo(() => spotIn(CABIN_AT, CABIN.radio[0] + 1.3, CABIN.radio[1]));
  await p.keyboard.press('p');
  check('P starts packing', await ev(() => F.pack));
  await run(4);
  await shot('packing');
  for (let i = 0; i < 20 && !(await ev(() => G.raid.set)); i++) await run(1);
  check('the radio is out of the radio room', await ev(() => G.raid.set));
  await ev(() => {
    const f = G.raid.fall,
      l = lead();
    V.fyaw = Math.atan2(f.x - l.x, -(f.y - l.y));
    F.pack = false;
    fieldHud();
  });
  await walkTo(() => spotIn(CABIN_AT, 0, 8)); // out of the front door: finding the way through it is in raid.test.js
  await shot('to-the-fallback');
  // walk there with the real keys
  await p.keyboard.down('Shift');
  await p.keyboard.down('w');
  for (let i = 0; i < 60 && (await ev(() => !!UI.field)); i++) {
    await ev(() => {
      const f = G.raid.fall,
        l = lead();
      V.fyaw = Math.atan2(f.x - l.x, -(f.y - l.y));
    });
    await run(2);
  }
  await p.keyboard.up('w');
  await p.keyboard.up('Shift');
  check('clear of the camp, it is over', await ev(() => !UI.field && !G.over && !G.raid && !!G.camp.move && G.teams.length === 6));
  await shot('on-the-way');

  await raid(12);
  await click('[data-raid=foot]');
  await run(24);
  await ev(() => {
    const f = F.foes.filter(q => !q.dead).sort((a, b) => dist(a, lead()) - dist(b, lead()))[0];
    if (f) V.fyaw = Math.atan2(f.x - lead().x, -(f.y - lead().y));
  });
  await run(8);
  await shot('fight');
  check('the raiders are people you can shoot', await ev(() => F.hot() || F.bodies.some(b => b.foe)));
  // the raiders lose people until both squads have had enough
  for (let i = 0; i < 40 && (await ev(() => raidOn())); i++) {
    await ev(() => {
      const f = F.foes.find(q => !q.dead && squadOf(q).fight && squadOf(q).raid);
      if (f) killFoe(f);
    });
    await run(1.5);
  }
  check('held: still on foot, to search the dead', await ev(() => !!UI.field && G.raid && G.raid.state === 'held'), await ev(() => G.log.slice(-1)[0].text));
  await shot('held');
  await ev(() => leaveField('done'));
  check('and back to the groups they were in', await ev(() => !G.raid && G.teams.length === 6 && !G.over));

  await raid(13);
  await click('[data-raid=foot]');
  await ev(() => {
    for (const m of F.men) Object.assign(m, { hp: 0, fatal: true });
    for (const m of F.men.slice()) if (F.t && G.teams.includes(F.t)) hitMan(m);
    fieldTick(1 / 30);
    __ls.frame(performance.now());
  });
  check('all lost: the game ends, as it did before', await ev(() => !!G.over && !UI.field && !$('title').hidden), await ev(() => G.over && G.over.text));

  await raid(14);
  await click('[data-raid=auto]');
  await ev(() => {
    for (let k = 0; k < 400 && G.raid && !G.over; k++) advance(0.5);
  });
  check('left alone, strength decides', await ev(() => !UI.field && (!!G.over || !G.raid)));

  await ev(() => {
    newGame(15);
    resetUI();
    hideTitle();
    UI.camp = true;
    let q;
    for (let i = 0; i < 400 && !q; i++) {
      const o = { x: G.camp.x + Math.cos(i) * 900, y: G.camp.y + Math.sin(i) * 900 };
      if (woodAt(o.x, o.y) > 0.5 && !wetAt(o.x, o.y) && inMap(o)) q = o;
    }
    openMenu(500, 300, q);
  });
  await click('#menu [data-o=fall]');
  check('the fallback is set from the map', await ev(() => !!G.camp.fall), await p.textContent('#toast'));
  check('no errors in the page', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
