// Going through a body in the real page: the hold, the bags that open, dragging into your own squares. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/loot';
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
  await ev(() => {
    FIELD.anyTime = true;
    group(['BRAD', 'EMILY'].map(teamOf));
    pickTeams([G.teams.find(t => t.people.includes('brad')).id]);
    G.t = 11 * 60;
    for (const q of G.patrols) Object.assign(q, { x: 60, y: 60, path: [], mode: 'rest', until: 1e9, truck: false, dog: 0 });
    const q = ROADS.flat().find(o => [0, 60, 120].every(d => woodAt(o.x + d, o.y) < 0.1 && woodAt(o.x, o.y + d) < 0.1) && riverD(o.x, o.y) > 250),
      t = G.teams.find(t => t.people.includes('brad'));
    Object.assign(t, { x: q.x, y: q.y });
    goWith(t);
    bePerson('brad');
    V.fyaw = Math.PI;
    V.fpitch = 0.25;
    const L = lead();
    window.body = {
      x: L.x + 4,
      y: L.y + 7,
      h: 1,
      kind: 'soldier',
      w: 'ak',
      role: 'medic',
      vest: true,
      foe: true,
      kit: { lv: 4, left: 80, ak: 1, pistol: 1, vest: 1, ammo: 2, nade: 1, smoke: 1, food: 1, meds: 2, aidbag: 1, ruck: 1, helmet: 1, rad: 1, uni: 1 },
      look: 0,
      t0: F.s,
    };
    F.bodies.push(body);
    itemPictures();
  });
  await p.waitForFunction(() => typeof ITEM_PICS !== 'undefined', null, { timeout: 60000 });
  await p.setViewportSize({ width: 1440, height: 900 });
  await ev(() => ($('toast').style.display = 'none'));
  const run = s => ev(`(()=>{for(let i=0;i<${Math.round(s * 30)};i++){fieldKeys(1/30);fieldTick(1/30);advance(1/30*fieldRate())}fieldHud();__ls.draw()})()`);
  await run(0.2);
  await shot('1-beside');
  check(
    'the button says to hold E',
    await ev(() => /Search the body \(hold E\)/.test($('facts').textContent)),
    await ev(() => $('facts').textContent.slice(0, 200)),
  );
  // ---- The hold ----
  await p.keyboard.down('e');
  await run(1.2);
  check('the bar fills while E is held', await ev(() => F.look === body && body.look > 0.2 && !$('fbar').hidden && !UI.kit));
  await shot('2-holding');
  await p.keyboard.up('e');
  await run(0.3);
  check('letting go starts over', await ev(() => !F.look && body.look === 0 && !UI.kit));
  await p.keyboard.down('e');
  await run(3.4);
  await p.keyboard.up('e');
  await run(0.1);
  check(
    'held to the end, the body is laid out beside your own squares',
    await ev(() => F.loot === body && UI.kit && !$('kit').hidden && !!document.querySelector('#kit .kcase')),
  );
  check('every bag is shut', await ev(() => document.querySelectorAll('#kit .kcase').length === 5 && !document.querySelector('#kit [data-loot]')));
  check('each shut bag shows a picture of itself', await ev(() => [...document.querySelectorAll('#kit .kcase')].every(e => e.querySelector('img'))));
  await p.waitForTimeout(600);
  await p.screenshot({ path: `${out}/3-shut.jpg`, type: 'jpeg', quality: 88 });
  // ---- Opening ----
  for (const at of ['worn', 'vest', 'pockets', 'aidbag', 'pack']) await p.click(`#kit .kcase[data-case=${at}]`);
  check(
    'opened, each shows its squares and what is in them',
    await ev(() => document.querySelectorAll('#kit .kgrid[data-body]').length === 5 && document.querySelectorAll('#kit [data-loot]').length === 15),
    String(await ev(() => document.querySelectorAll('#kit [data-loot]').length)),
  );
  check('each thing is a picture of itself', await ev(() => [...document.querySelectorAll('#kit [data-loot]')].every(e => e.querySelector('img'))));
  check(
    'nothing sticks out of the side column',
    await ev(() => {
      const s = document.querySelector('#kit .kside').getBoundingClientRect();
      return [...document.querySelectorAll('#kit .kgrid[data-body]')].every(g => g.getBoundingClientRect().right <= s.right + 1);
    }),
  );
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/4-open.jpg`, type: 'jpeg', quality: 88 });
  // ---- Dragging one thing into your own squares ----
  const drag = async (from, to, fx = 0.5, fy = 0.5) => {
    await p.locator(from).first().scrollIntoViewIfNeeded();
    const a = await p.locator(from).first().boundingBox(),
      b = await p.locator(to).first().boundingBox();
    await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await p.mouse.down();
    for (let i = 1; i <= 6; i++)
      await p.mouse.move(
        a.x + a.width / 2 + ((b.x + b.width * fx - a.x - a.width / 2) * i) / 6,
        a.y + a.height / 2 + ((b.y + b.height * fy - a.y - a.height / 2) * i) / 6,
      );
    if (from.includes('nade')) await p.screenshot({ path: `${out}/5-dragging.jpg`, type: 'jpeg', quality: 88 });
    await p.mouse.up();
  };
  const n0 = await ev(() => kitTeam().bag.nade || 0);
  await drag('#kit [data-loot=nade]', '#kit .kgrid[data-grid=pack]', 0.6, 0.3);
  check('a grenade dragged to the pack is yours', await ev(n => kitTeam().bag.nade === n + 1 && !body.kit.nade, n0));
  check(
    'and lies where it was dropped',
    await ev(() => layout(kitTeam()).on.brad.put.some(q => q.k === 'nade' && q.at === 'pack' && q.x >= 4 && q.y >= 1 && q.y <= 4)),
  );
  check(
    'the rest is still on the body',
    await ev(() => body.kit.ak === 1 && body.kit.meds === 2 && document.querySelectorAll('#kit [data-loot]').length === 14),
  );
  // ---- Click, then a button ----
  await p.click('#kit [data-loot=meds]');
  check(
    'a click says what it is',
    await ev(() => /Medical kit|medicine|Meds/i.test(document.querySelector('#kit .kside .kpick').textContent)),
    await ev(() => document.querySelector('#kit .kside .kpick').textContent.slice(0, 80)),
  );
  const m0 = await ev(() => kitTeam().carry.meds);
  await p.click('#kit [data-body-take=""]');
  check('Take it puts one where it fits', await ev(m => kitTeam().carry.meds === m + 1 && body.kit.meds === 1, m0));
  await p.click('#kit [data-loot=helmet]');
  await p.click('#kit [data-body-wear=head]');
  check('a helmet goes straight on', await ev(() => P('brad').worn.head === 'helmet' && !body.kit.helmet));
  await drag('#kit [data-loot=food]', '#kit header [data-person=emily]');
  check(
    'dropped on a name, it goes to that person',
    await ev(() => !body.kit.food && layout(kitTeam()).on.emily.put.some(q => q.k === 'food')),
    await ev(() => $('toast').textContent + JSON.stringify(body.kit) + JSON.stringify(layout(kitTeam()).on.emily.put)),
  );
  // ---- Laying one of yours down ----
  await drag('#kit .kthing[data-thing=nade]', '#kit .kside', 0.5, 0.05);
  check('one of yours dragged across is left with them', await ev(n => (kitTeam().bag.nade || 0) === n && body.kit.nade === 1, n0));
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/6-taken.jpg`, type: 'jpeg', quality: 88 });
  // ---- Leaving ----
  await p.keyboard.press('Escape');
  await run(0.2);
  check('Esc shuts it and you are on foot again', await ev(() => !UI.kit && !F.loot && !!UI.field && !body.empty));
  await p.keyboard.press('k');
  await ev(() => drawKit());
  check(
    'K still opens the Kit screen, without the body',
    await ev(() => UI.kit && !$('kit').hidden && !document.querySelector('#kit .kcase, #kit [data-body]')),
  );
  await p.keyboard.press('k');
  check('the body can be gone through again', await ev(() => /again \(hold E\)/.test($('facts').textContent)));
  await p.keyboard.down('e');
  await run(0.8);
  await p.keyboard.up('e');
  await run(0.1);
  check(
    'and opens quickly, with the bags as they were left',
    await ev(() => UI.kit && F.loot === body && document.querySelectorAll('#kit .kgrid[data-body]').length >= 4),
  );
  await ev(() => {
    lead().x += 60;
  });
  await run(0.3);
  await ev(() => drawKit());
  check(
    'walking away shuts it',
    await ev(() => !UI.kit && !F.loot),
    await ev(() => JSON.stringify([UI.kit, !!F.loot, dist(lead(), body), lead().id, F.hot()])),
  );
  // ---- On a phone ----
  await p.setViewportSize({ width: 400, height: 860 });
  await ev(() => {
    lead().x -= 60;
  });
  await run(0.1);
  await ev(() => document.querySelector('[data-a=loot]').click());
  await run(1);
  check('a tap on the button holds by itself', await ev(() => UI.kit && F.loot === body));
  await ev(() => document.querySelector('#kit .kside').scrollIntoView());
  check(
    'on a narrow screen nothing is wider than the page',
    await ev(() => [...document.querySelectorAll('#kit .kgrid[data-body], #kit .kcase')].every(g => g.getBoundingClientRect().right <= innerWidth + 1)),
  );
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/7-phone.jpg`, type: 'jpeg', quality: 88 });
  // ---- A shelf in a building: the same, with what the search found ----
  await p.setViewportSize({ width: 1440, height: 900 });
  await ev(() => {
    openKit(false);
    S.choose = true;
    F.bodies = [];
    const h = HOUSES.find(o => o.b.kind === 'store'),
      L = lead();
    window.shop = h;
    G.stock.STORE = { food: 9, batt: 3, ammo: 4, parts: 3, meds: 2 };
    openHouse(h);
    syncHouses();
    for (const m of F.men) Object.assign(m, { x: h.spots[0].stand.x, y: h.spots[0].stand.y });
    Object.assign(UI.field, { x: L.x, y: L.y });
    V.fyaw = headTo(L, h.spots[0]);
    F.cell = '';
  });
  await run(0.3);
  check(
    'inside, the button says to hold E',
    await ev(() => houseAt(lead()) === shop && /Search the \w+ \(hold E\)/.test($('facts').textContent)),
    await ev(() => $('facts').textContent.slice(0, 120)),
  );
  // one thing after another, until one of them holds something
  let found = false;
  for (let i = 0; i < 8 && !found; i++) {
    await ev(i => {
      const s = spotsLeft(shop)[0],
        L = lead();
      if (s) Object.assign(L, { x: s.stand.x, y: s.stand.y });
      window.spot = s;
    }, i);
    await run(0.2);
    await p.keyboard.down('e');
    await run(1);
    if (i === 0) {
      check('the bar fills while E is held', await ev(() => !!F.deed && !!F.deed.spot && F.deed.at > 0.1 && !$('fbar').hidden && !UI.kit));
      await shot('8-shelf-holding');
    }
    await run(2.2);
    await p.keyboard.up('e');
    await run(0.1);
    found = await ev(() => !!F.loot);
  }
  check(
    'held to the end, the Kit screen opens with what it holds',
    found && (await ev(() => UI.kit && F.loot.house === shop && !!document.querySelector('#kit .kgrid[data-body] [data-loot]'))),
  );
  check('nothing was taken by itself', await ev(() => Object.values(G.stock.STORE).reduce((a, b) => a + b) === 21));
  const first = await ev(() => {
    const e = document.querySelector('#kit [data-loot]');
    return {
      k: e.dataset.loot,
      as: e.dataset.as,
      n: document.querySelectorAll('#kit [data-loot]').length,
      have: kitTeam().carry[e.dataset.as] || 0,
      stock: G.stock.STORE[e.dataset.loot],
    };
  });
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/9-shelf.jpg`, type: 'jpeg', quality: 88 });
  await drag(`#kit [data-loot=${first.k}]`, '#kit .kgrid[data-grid=pack]', 0.6, 0.3);
  check(
    'one thing dragged over is yours, and the place has one less',
    await ev(
      f =>
        (kitTeam().carry[f.as] || 0) === f.have + 1 && G.stock.STORE[f.k] === f.stock - 1 && document.querySelectorAll('#kit [data-loot]').length === f.n - 1,
      first,
    ),
  );
  await p.keyboard.press('Escape');
  await run(0.2);
  check('Esc shuts it', await ev(() => !UI.kit && !F.loot));
  if (first.n > 1)
    check(
      'what was left can be gone through again',
      await ev(() => /Go through the \w+ again \(hold E\)/.test($('facts').textContent)),
      await ev(() => $('facts').textContent.slice(0, 120)),
    );
  // ---- Everyone searches: nothing is taken, and it is all laid out at the end ----
  const c0 = await ev(() => JSON.stringify(kitTeam().carry));
  await ev(() => fieldAct('do:ransack'));
  for (let i = 0; i < 60 && (await ev(() => F.ransack)); i++) await run(1);
  await run(0.2);
  check(
    'when everyone has searched, all they found is laid out and nothing was taken',
    await ev(c => UI.kit && !!F.loot && JSON.stringify(kitTeam().carry) === c && document.querySelectorAll('#kit .kcase, #kit .kopened').length >= 1, c0),
    await ev(() => JSON.stringify([UI.kit, !!F.loot, F.ransack, spotsLeft(shop).length, houseSpots(shop).length])),
  );
  check('a shut thing shows a drawing of itself', await ev(() => [...document.querySelectorAll('#kit .kcase')].every(e => e.querySelector('svg'))));
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/10-store.jpg`, type: 'jpeg', quality: 88 });
  await ev(() => openKit(false));
  check('no errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log(bad ? `${bad} FAILED` : 'all ok');
  await b.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
