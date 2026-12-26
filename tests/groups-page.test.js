// Resistance groups in the real page: asking a town, choosing a leader, orders by radio and by runner, live and last known on the map,
// taking command, and that only the six can be played on foot. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/groups';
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
  });
  await p.goto('http://localhost:' + srv.address().port + '/' + (process.argv[3] || ''));
  await p.waitForFunction(() => window.__ls && typeof FG !== 'undefined' && FG && lateModels === null, null, { timeout: 90000 });
  const ev = (f, a) => p.evaluate(f, a),
    shot = async n => {
      await ev(() => {
        for (let i = 0; i < 4; i++) __ls.draw();
        if (UI.field) fieldHud();
        __ls.drawTop();
        __ls.drawLeft(true);
        groupCard();
        __ls.draw();
      });
      await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 88 });
    };
  let bad = 0;
  const check = (name, ok, more = '') => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, more);
  };
  // where a place is on the screen, with the view over it
  const over = (at, D = 1500) =>
    ev(
      ([q, D]) => {
        V.tx = V.fx = q.x;
        V.ty = V.fy = q.y;
        V.D = D;
        for (let i = 0; i < 3; i++) __ls.draw();
        const s = proj(q.x, q.y, 0);
        return { x: s.x, y: s.y };
      },
      [at, D],
    );
  await p.click('#tn');
  await ev(() => {
    FIELD.anyTime = true;
    G.t = 9 * 60;
    G.law = [];
    for (const q of G.patrols) Object.assign(q, { x: 60, y: 60, path: [], mode: 'rest', until: 1e9, out: 1e9, truck: false, dog: 0 });
    const o = townOf('RICECREEK'),
      t = teamOf('EMILY');
    Object.assign(o, { ally: true, known: true, trust: 80, radio: true, seen: { t: G.t, trust: 80, pool: PLACE.RICECREEK.n } });
    Object.assign(t, { x: PLACE.RICECREEK.x, y: PLACE.RICECREEK.y, away: true, tasks: [], path: [], radio: 'ham', charge: 100, policy: 'report' });
    t.bag.ham = 1;
    t.rep = { ...t.rep, x: t.x, y: t.y, t: G.t };
    window.go = (min, until) => {
      for (let i = 0; i < min * 2 && !(until && until()); i++) {
        G.camp.food = 60;
        G.camp.batt = 20;
        step(0.5);
      }
    };
    setSpeed(0);
    pickTeams(['EMILY']);
  });
  check('someone is at the radio in camp', await ev(() => campRadio()));

  // ---- asking the town ----
  let s = await over(await ev(() => PLACE.RICECREEK));
  await p.mouse.click(s.x, s.y, { button: 'right' });
  const menu = await ev(() => [...document.querySelectorAll('#menu button')].map(q => q.dataset.o + ': ' + q.textContent));
  check(
    'at a town that trusts you, the menu offers to raise a group',
    menu.some(m => /^raise: Raise a group here/.test(m)),
    menu.find(m => /raise/.test(m)),
  );
  await shot('1-menu');
  await p.click('#menu button[data-o="raise"]');
  check('the order is given', await ev(() => teamOf('EMILY').tasks.some(k => k.kind === 'raise')));
  await ev(() => go(240, () => G.known.offers.RICECREEK));
  await ev(() => groupCard());
  const card = await ev(() => ({ open: !grpBox.hidden, n: grpBox.querySelectorAll('[data-glead]').length, text: grpBox.innerText, speed: UI.speed }));
  check('the town puts forward its leaders, and the clock waits', card.open && card.n >= 3 && card.n <= 4 && card.speed === 0, `${card.n - 1} leaders`);
  check('with what the neighbors say, and no numbers', /neighbors say/.test(card.text) && !/0\.\d/.test(card.text));
  await shot('2-choose');
  await p.click('#grpcard [data-glead="later"]');
  check('the choice can wait, and stays in the list', await ev(() => grpBox.hidden && !!document.querySelector('[data-gask="RICECREEK"]')));
  await p.click('[data-gask="RICECREEK"]');
  const name = await ev(() => G.known.offers.RICECREEK.list[1].name);
  await p.click('#grpcard [data-glead="1"]');
  await ev(() => go(240, () => liveGroups().length && liveGroups()[0].told));
  const g = await ev(() => {
    const g = liveGroups()[0];
    return g && { id: g.id, n: g.people.length, leader: P(g.leader).name, radio: g.radio, told: g.told };
  });
  check('the one chosen leads the group', g && g.leader === name && g.n <= 8 && g.n >= 3, g && `${g.leader}, ${g.n} people`);
  await ev(() => __ls.drawLeft(true));
  check('the group is in the list on the left', await ev(id => !!document.querySelector(`[data-grp="${id}"]`), g.id));

  // ---- orders ----
  await ev(() => {
    const t = teamOf('EMILY');
    order(t, [{ kind: 'return', how: 'hidden' }]);
    go(30);
  });
  await p.click(`[data-grp="${g.id}"]`);
  const bar = await ev(() => $('orders').innerText);
  check(
    'picked, it has an order bar of its own',
    /Watch/.test(bar) && /Raid/.test(bar) && /Stop a convoy/.test(bar) && /Come home/.test(bar),
    bar.slice(0, 90),
  );
  check('which says they are on the radio', /On the radio now/.test(bar));
  // ---- standing orders ----
  const sop0 = await ev(() => [...document.querySelectorAll('#orders [data-gsop]')].map(q => q.dataset.gsop + '=' + q.value));
  check('its four standing orders are there, already set', sop0.join() === 'fight=attacked,far=town,radio=sched,quit=heavy', sop0.join());
  await p.selectOption('#orders [data-gsop="fight"]', 'odds');
  check(
    'changing one tells them by radio',
    await ev(() => liveGroups()[0].sop.fight === 'odds' && liveGroups()[0].rep.sop.fight === 'odds'),
    await ev(() => $('toast').innerText),
  );
  await shot('3a-standing-orders');
  await p.click('#orders [data-gaim="watch"]');
  s = await over(await ev(() => PLACE.STORE));
  await shot('3-order');
  await p.mouse.click(s.x, s.y);
  check('an order goes to them by radio', await ev(() => liveGroups()[0].task && liveGroups()[0].task.kind === 'watch'), await ev(() => $('toast').innerText));
  await ev(() => go(25));
  const live = await ev(() => {
    const g = liveGroups()[0];
    return { reach: groupReach(g), d: dist(g, g.rep), moved: dist(g, PLACE.RICECREEK) };
  });
  check('while camp hears them, the map shows where they are', live.reach === 'net' && live.d < 60 && live.moved > 200, JSON.stringify(live));
  await over(await ev(() => liveGroups()[0].rep), 1100);
  await shot('4-live');
  // their radio goes dead
  await ev(() => {
    const g = liveGroups()[0];
    g.charge = 0;
    window.was = { ...g.rep };
    go(120);
    __ls.drawLeft(true);
  });
  const lost = await ev(() => {
    const g = liveGroups()[0];
    return {
      reach: groupReach(g),
      same: g.rep.x === was.x && g.rep.t === was.t,
      far: dist(g, g.rep),
      row: document.querySelector('[data-grp]').innerText,
      bar: $('orders').innerText,
    };
  });
  check(
    'when they cannot be heard, it shows where they were last',
    lost.reach === 'out' && lost.same && lost.far > 150 && /heard .* ago/.test(lost.row),
    lost.row.replace(/\n/g, ' '),
  );
  check('and says a runner must go', /runner has to take/.test(lost.bar));
  await ev(() => {
    go(240, () => liveGroups()[0].rep.missed);
    __ls.drawLeft(true);
  });
  const miss = await ev(() => ({
    n: liveGroups()[0].rep.missed,
    row: document.querySelector('[data-grp]').innerText,
    log: G.log.filter(l => /check-in/.test(l.text)).pop(),
    find: !!document.querySelector('#orders [data-gnow="find"]'),
  }));
  check(
    'a missed check-in is said, and shown in the list',
    miss.n === 1 && /missed a check-in/.test(miss.row) && /missed its \d\d:00 check-in/.test(miss.log.text),
    miss.row.replace(/\n/g, ' '),
  );
  check('and someone can be sent to find out', miss.find);
  const six = await ev(() => {
    const id = UI.grp;
    pickTeams(['BRAD']);
    const its = choices(liveGroups()[0].rep).its.map(i => i[0]);
    pickGroup(id);
    return its;
  });
  check('one of the six can be sent too', six.some(o => /^gfind:/.test(o)) && six.some(o => /^glead:/.test(o)), six.filter(o => /^g/.test(o)).join());
  const give = await ev(() => {
    const id = UI.grp,
      g = liveGroups()[0],
      t = teamOf('BRAD'),
      was = [g.radio, t.bag.frs];
    pickTeams(['BRAD']);
    const none = choices(g.rep).its.some(i => /^gradio:/.test(i[0]));
    g.radio = null;
    t.bag.frs = 1;
    const its = choices(g.rep).its.filter(i => /^gradio:/.test(i[0]));
    g.radio = was[0];
    t.bag.frs = was[1];
    pickGroup(id);
    return { none, its, task: its[0] && folkOrder(its[0][0]) };
  });
  check(
    'a team with a spare radio is offered to give it to a group without one',
    give.its.length === 1 && /^Give the .* a radio$/.test(give.its[0][1]) && give.task.kind === 'gdeliver' && give.task.give,
    JSON.stringify(give),
  );
  await over(await ev(() => liveGroups()[0].rep), 1500);
  await shot('5-last-known');
  s = await over(await ev(() => PLACE.RICECREEK));
  await p.mouse.click(s.x + 60, s.y + 40, { button: 'right' });
  check('right-click with a group picked opens its menu', await ev(() => !$('menu').hidden && !!document.querySelector('#menu [data-o="home"]')));
  await p.click('#menu [data-o="home"]');
  check(
    'the order leaves camp with a runner',
    await ev(() => G.teams.some(t => t.tasks.some(k => k.kind === 'gdeliver'))),
    await ev(() => $('toast').innerText),
  );

  // ---- one of the six takes command, and goes on foot ----
  const foot = await ev(() => {
    const g = liveGroups()[0],
      t = teamOf('EMILY') || G.teams.find(q => q.people.includes('emily'));
    for (const q of G.teams) q.tasks = q.tasks.filter(k => k.kind !== 'gdeliver');
    Object.assign(g, { x: PLACE.RICECREEK.x, y: PLACE.RICECREEK.y, task: null, path: [], there: false, charge: 100 });
    Object.assign(t, { x: g.x + 20, y: g.y, away: true, tasks: [{ kind: 'glead', to: g.id, x: g.x, y: g.y, how: 'hidden', there: true }], path: [] });
    go(20, () => ledBy(g));
    pickTeams([t.id]);
    goWith(t);
    const vol = F.men.find(m => P(m.id).vol);
    bePerson(vol.id);
    const a = F.who;
    fieldKey('2');
    const b = F.who;
    fieldHud();
    return {
      led: !!ledBy(g),
      men: F.men.length,
      n: g.people.length,
      field: !!UI.field,
      a,
      b,
      lead: lead().id,
      vols: document.querySelectorAll('#fhud .fman.vol').length,
      first: document.querySelector('#fhud .fman.vol b').textContent,
    };
  });
  check('one of the six takes command, and the group walks with them on foot', foot.led && foot.field && foot.men === foot.n + 1, `${foot.men} on foot`);
  check(
    'a recruit cannot be played: not by a click, not by a number',
    foot.a !== undefined && !/^v/.test(foot.a || '') && !/^v/.test(foot.b || '') && foot.lead === 'emily',
    JSON.stringify(foot),
  );
  check('their cards carry no number', foot.vols === foot.n && !/^\d/.test(foot.first), foot.first);
  await shot('6-on-foot');
  await ev(() => leaveField('test'));
  const round = await ev(() => {
    const s = JSON.parse(JSON.stringify(G));
    fitGame(s);
    return s.groups.length === G.groups.length && s.groups[0].rep.n === G.groups[0].rep.n;
  });
  check('the game with a group in it can be saved and opened', round);
  check('nothing went wrong in the page', !errs.length, errs.slice(0, 3).join(' | '));
  console.log(bad ? bad + ' failed' : 'all passed');
  await b.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
