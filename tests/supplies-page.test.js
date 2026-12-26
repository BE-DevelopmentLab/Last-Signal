// Plays packing, a cache, a resupply trip, foraging and the camp panel in the real page. node supplies-page.test.js <folder>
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
  await ev(() => {
    for (const x of G.patrols) Object.assign(x, { out: 1e9, x: -9000, y: -9000 });
    Object.assign(G.camp, { food: 60, batt: 20, parts: 12 });
    __ls.UI.sel = ['JAKE'];
  });
  const change = (sel, v) => p.selectOption(sel, v);
  await ev(() => __ls.drawLeft(true));
  await p.click('[data-kit-open]');
  for (const k of ['food', 'food', 'batt', 'batt']) await p.click(`[data-more=${k}]`);
  await change('[data-want]', 'food');
  check('packing is chosen in the panel', await ev(() => P('jake').pack.food === 3 && P('jake').pack.batt === 2 && teamOf('JAKE').want === 'food'));
  await ev(() => (__ls.drawLeft(true), (document.getElementById('left').scrollTop = 560)));
  await shot('s1-pack');
  // the camp panel
  await p.click('[data-camp]');
  check('the cabin has a stove, and no fire to see to', await ev(() => !document.querySelector('[data-fire]')));
  await ev(() => {
    G.cabin.st = 'left'; // from here on they live in tents
    __ls.drawLeft(true);
  });
  await p.click('[data-fire]');
  await change('[data-ration]', 'half');
  check('fire and meals', await ev(() => G.camp.fire && G.camp.ration === 'half'));
  await change('[data-ration]', 'full');
  await ev(() => (__ls.drawLeft(true), (document.getElementById('left').scrollTop = 560)));
  await shot('s2-camp');
  await p.click('[data-fold=shop]');
  await p.click('[data-build=service]');
  await ev(() => {
    for (let i = 0; i < 140; i++) step(0.5);
  });
  check('the workshop services the set', await ev(() => G.camp.cond > 90 && !G.camp.job));
  // orders from the map menu, on the flat map
  const menu = async (id, q, item) => {
    await ev(
      `(()=>{__ls.UI.camp=false;__ls.UI.sel=['${id}'];__ls.V.flat=true;__ls.V.fz=3;__ls.V.fx=${q.x};__ls.V.fy=${q.y};__ls.draw();__ls.drawLeft(true)})()`,
    );
    const s = await ev(`(()=>{const s=proj(${q.x},${q.y},0);return {x:s.x,y:s.y}})()`);
    await p.evaluate(({ s, q }) => openMenu(s.x, s.y, q), { s, q });
    await shot('s3-' + item);
    await p.uncheck('#mback');
    if (await p.locator('#menu [data-more]').count()) await p.click('#menu [data-more]');
    await p.click(`#menu [data-o=${item}]`);
  };
  const spot = await ev(() => {
    for (let i = 0; i < 400; i++) {
      const q = { x: G.camp.x + Math.cos(i) * (700 + i), y: G.camp.y + Math.sin(i) * (700 + i) };
      if (inMap(q) && !wetAt(q.x, q.y) && woodAt(q.x, q.y) > 0.6 && !placeNear(q, 700)) return q;
    }
  });
  const runTo = (min, f) => p.evaluate(`(()=>{for(let i=0;i<${min}*2;i++){step(0.5);if((${f})())return true}return false})()`);
  await menu('JAKE', spot, 'forage');
  check('foraging', await runTo(900, "()=>!teamOf('JAKE').tasks.length"), await ev(() => JSON.stringify(teamOf('JAKE').carry)));
  await ev(() => {
    const t = teamOf('JAKE');
    t.radio = 'ham';
    t.charge = 100;
    G.camp.operator = 'amanda';
    G.camp.set = true;
    G.camp.power = 'top';
  });
  // a cache, reported face to face in case the hills are in the way
  await ev(() => {
    const t = teamOf('JAKE');
    t.tasks = [{ kind: 'stash', x: t.x, y: t.y, there: true }];
  });
  await runTo(30, "()=>!teamOf('JAKE').tasks.length");
  await ev(() => deliver(teamOf('JAKE')));
  check('the cache is on the map', await ev(() => G.known.caches.length === 1 && G.known.caches[0].has.food > 0));
  await ev(() => setKit(teamOf('EMILY'), { food: 4, batt: 1, meds: 1 }));
  const at = await ev(() => ({ x: teamOf('JAKE').rep.x, y: teamOf('JAKE').rep.y }));
  await menu('EMILY', at, 'resupply');
  check('a resupply trip from the menu', await runTo(900, "()=>teamOf('JAKE').carry.meds===1"), await ev(() => JSON.stringify(teamOf('JAKE').carry)));
  await ev(() => {
    deliver(teamOf('EMILY'));
    __ls.UI.sel = ['JAKE'];
  });
  await shot('s4-supplied');
  // on foot beside the cache
  await ev(() => goWith(teamOf('JAKE')));
  const acts = await ev(() => fieldActs(teamOf('JAKE')).map(a => a[0]));
  check('on foot you can empty the cache and forage', acts.includes('fetch') && acts.includes('forage') && acts.includes('stash'), acts.join(' '));
  await ev(() => {
    teamOf('JAKE').carry.food = teamOf('JAKE').carry.batt = 0; // room for all of it
    fieldAct('fetch');
  });
  await runTo(30, '()=>!G.caches.length');
  check('and it is emptied', await ev(() => !G.caches.length));
  const popup = () => ev(() => document.getElementById('toast').textContent);
  check('and you see at once what was in it', /^Took .*from the cache/.test(await popup()), await popup());
  await shot('s5-foot');
  // searching a place on foot
  const search = () =>
    ev(() => {
      const t = teamOf('JAKE');
      Object.assign(t, { x: PLACE.STORE.x + 30, y: PLACE.STORE.y + 30, radio: null, obs: [], tasks: [] });
      for (const k in t.carry) t.carry[k] = 0;
      G.stock.STORE = { food: 12, batt: 3, meds: 2 };
      toast('');
      __ls.drawLog();
    });
  await search();
  await ev(() => {
    for (const m of F.men) Object.assign(m, { x: teamOf('JAKE').x, y: teamOf('JAKE').y });
    fieldAct('scavenge');
  });
  await runTo(120, "()=>!teamOf('JAKE').tasks.length");
  check('a search on foot says what was taken', /^Searched Country Store\. Took .*Still here/.test(await popup()), await popup());
  await shot('s6-search-foot');
  await ev(() => (__ls.drawLog(), leaveField(), toast('')));
  // on the map the camp hears of it only with the report, and not a second time as a popup if you were there
  await ev(() => (deliver(teamOf('JAKE')), __ls.drawLog()));
  check(
    'what you saw yourself does not pop up again',
    (await popup()) === '' && (await ev(() => G.log.some(l => /JAKE: Searched Country Store/.test(l.text)))),
  );
  await search();
  await ev(() => (teamOf('JAKE').tasks = [{ kind: 'scavenge', x: PLACE.STORE.x, y: PLACE.STORE.y, there: true }]));
  await runTo(120, "()=>!teamOf('JAKE').tasks.length");
  await ev(() => __ls.drawLog());
  check('out of contact, the map says nothing', (await popup()) === '' && (await ev(() => teamOf('JAKE').obs.some(e => e.find))));
  await ev(() => {
    Object.assign(__ls.UI, { sel: [] });
    Object.assign(__ls.V, { flat: false, tx: PLACE.STORE.x, ty: PLACE.STORE.y, D: 1500 });
    deliver(teamOf('JAKE'));
    __ls.drawLog();
  });
  check('the report brings it', /^JAKE: Searched Country Store\. Took/.test(await popup()), await popup());
  await shot('s7-search-map');
  // a saved game comes back with all of it
  check(
    'it saves',
    await ev(() => {
      const s = JSON.parse(JSON.stringify(G));
      fitGame(s);
      return s.camp.fire && s.people.every(q => q.pack);
    }),
  );
  console.log('errors', errs);
  await b.close();
  srv.close();
  process.exit(errs.length ? 1 : 0);
})();
