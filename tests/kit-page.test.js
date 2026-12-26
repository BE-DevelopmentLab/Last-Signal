// The name's specialty, the Kit screen, and placing the decoy repeater, in the real page. node kit-page.test.js <folder>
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
    p = await b.newPage({ viewport: { width: 1440, height: 860 } }),
    errs = [];
  const check = (name, ok, note = '') => {
    if (!ok) errs.push(name);
    console.log(ok ? 'ok  ' : 'FAIL', name, note);
  };
  p.on('pageerror', e => (errs.push(e.message), console.log(e.stack.slice(0, 300))));
  p.setDefaultTimeout(8000);
  p.setDefaultNavigationTimeout(60000); // the models take a while on a slow computer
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
  const look = () =>
      ev(() => {
        __ls.drawLeft(true);
        drawKit(true);
      }),
    shot = async n => {
      // the person's own pictures load on the first drawing
      for (let i = 0; i < 4; i++) {
        await ev(() => {
          KIT.shown = '';
          kitPicture(performance.now());
          __ls.draw();
          __ls.drawTop();
        });
        await p.waitForTimeout(250);
      }
      await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 85 });
    },
    pick = async id => {
      await p.click(`[data-team="${id}"]`);
      await look();
    };
  await p.waitForFunction(() => RL.skins, null, { timeout: 60000 });
  await ev(() => {
    for (const x of G.patrols) Object.assign(x, { out: 1e9, x: -9000, y: -9000 });
    Object.assign(G.camp, { food: 60, batt: 20, parts: 12, meds: 5 });
  });

  // a name says what the person is good at
  await pick('RACHEL');
  const under = () => ev(() => [...document.querySelectorAll('#who .spec')].map(q => q.innerText));
  check('a clicked name shows the specialty', (await under()).length === 1 && /^Teacher\. /i.test((await under())[0]), JSON.stringify(await under()));
  await pick('BRAD');
  check('only the picked person shows it', (await under()).length === 1, JSON.stringify(await under()));

  // the Kit screen
  await p.click('[data-kit-open]');
  await look();
  const text = () => ev(() => $('kit').innerText);
  check('an AR-15 is packed in magazines of 30', /30 to a magazine/.test(await text()));
  await shot('kit-brad');
  check(
    'the person is drawn',
    await ev(() => {
      const c = $('kitpic'),
        d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data,
        seen = new Set();
      for (let i = 0; i < d.length; i += 4000) seen.add(((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3));
      return seen.size > 20;
    }),
  );
  const holds = () => ev(() => ({ ...P(KIT.who).pack }));
  await p.waitForTimeout(1);
  let was = await holds();
  await p.click('[data-more="ammo"]');
  await p.click('[data-more="batt"]');
  let now = await holds();
  check('clicking the stores packs one', now.ammo === was.ammo + 1 && now.batt === was.batt + 1, JSON.stringify([was, now]));
  await p.click('[data-less="batt"]');
  check('clicking it on the person puts it back', (await holds()).batt === was.batt);
  await pick('RACHEL');
  check('a pistol is packed in magazines of 15', /15 to a magazine/.test(await text()));
  const gun = await ev(() => G.teams.map(t => [t.id, P(t.people[0]).weapon]).find(q => q[1] === 'lever')[0]);
  await pick(gun);
  check(
    'the lever action is packed in boxes of 20, with its round and sights',
    /20 to a box/.test(await text()) && /\.44 Magnum, lever action, iron sights/.test(await text()),
  );
  await shot('kit-lever');
  await pick('BRAD');
  const room = () => ev(() => roomOn(P(KIT.who))),
    before = await room();
  await p.click('[data-ruck="0"]');
  check('leaving the ruck at camp takes its space away', (await room()) < before && (await ev(() => G.camp.rucks)) > 0);
  await shot('kit-no-ruck');
  await p.click('[data-ruck="1"]');
  check('and it can be taken again', (await room()) === before);
  await ev(() => (G.camp.gear.vest = 1));
  await look();
  await p.selectOption('[data-vest]', 'vest');
  check('armor adds pouches', (await room()) === before + (await ev(() => CARRY.vest)));
  await ev(() => {
    const q = P('brad');
    for (let i = 0; i < 9; i++) packOne(teamOf('BRAD'), q, 'ammo', 1);
  });
  await look();
  check('a heavy load slows them down', /% slower/.test(await text()), (await text()).match(/\d+ pounds[^]*?(slower|pace)/)?.[0].replace(/\n/g, ' '));
  await shot('kit-loaded');

  // explosive charges: one more with each click, and all back when no more can go in
  await pick('EMILY');
  await ev(() => (G.camp.gear.charge = 2));
  await look();
  const bangs = () => ev(() => [kitTeam().bag.charge || 0, G.camp.gear.charge]);
  await p.click('[data-gear="charge"]');
  await p.click('[data-gear="charge"]');
  check('each click packs one more charge', String(await bangs()) === '2,0', String(await bangs()));
  check('they show in the ruck', /Explosive charges/i.test(await ev(() => document.querySelector('.kman').innerText)));
  await shot('kit-charges');
  await p.click('[data-gear="charge"]');
  check('and the next puts them back', String(await bangs()) === '0,2', String(await bangs()));
  await ev(() => (G.camp.gear.charge = 0));
  await pick('BRAD');

  // the decoy repeater, from the workshop to any spot on the map
  check('there is no decoy to place yet', !(await p.$('[data-aim="decoy"]')) && !!(await p.$('[data-build="decoy"]')));
  await ev(() => (G.camp.decoys = 1));
  await look();
  await p.click('[data-aim="decoy"]');
  check('the screen steps aside to click the map', await ev(() => $('kit').hidden));
  const at = await ev(() => {
    const [x, y] = [G.camp.x + 260, G.camp.y + 150];
    return { x, y, s: proj(x, y) };
  });
  await p.mouse.move(at.s.x, at.s.y);
  await shot('decoy-aim');
  await p.mouse.click(at.s.x, at.s.y);
  const plan = await ev(() => ({
    plan: teamOf('BRAD').plan.map(k => [k.kind, Math.round(k.x), Math.round(k.y)]),
    bag: teamOf('BRAD').bag.decoy,
    left: G.camp.decoys,
  }));
  check(
    'one order takes it from the stores to that spot',
    plan.bag === 1 && plan.left === 0 && plan.plan.some(k => k[0] === 'decoy' && Math.hypot(k[1] - at.x, k[2] - at.y) < 25),
    JSON.stringify([plan, at]),
  );
  await ev(() => {
    for (let i = 0; i < 2000 && !G.decoys.length; i++) step(0.5);
  });
  check(
    'the decoy stands there',
    await p.evaluate(a => G.decoys.length === 1 && Math.hypot(G.decoys[0].x - a.x, G.decoys[0].y - a.y) < 25, at),
    await ev(() => JSON.stringify(G.decoys)),
  );
  await ev(() => {
    const t = teamOf('BRAD');
    order(t, [{ kind: 'takeup', x: G.decoys[0].x, y: G.decoys[0].y, id: G.decoys[0].id }], { byRunner: true });
    for (let i = 0; i < 400 && G.decoys.length; i++) step(0.5);
  });
  check('and can be picked up again', await ev(() => !G.decoys.length && teamOf('BRAD').bag.decoy === 1));

  // the same screen on foot
  await ev(() => {
    const t = teamOf('BRAD');
    FIELD.anyTime = true;
    __ls.UI.sel = ['BRAD'];
    goWith(t);
  });
  await p.keyboard.press('k');
  check('K opens it on foot', !(await ev(() => $('kit').hidden)));
  await shot('kit-on-foot');
  await p.keyboard.press('Escape');
  check('Escape closes it and stays on foot', await ev(() => $('kit').hidden && !!UI.field));
  // gear that anyone can wear: found, and put on whoever the player likes
  await p.waitForFunction(() => hasModel('rachelwar'), null, { timeout: 60000 });
  await ev(() => {
    leaveField();
    goWith(G.teams.find(t => t.people.includes('jake')));
  });
  const looks = () =>
    ev(() => {
      __ls.draw();
      const g = lead().fig;
      return g.who + (g.bones.veil && g.bones.veil.visible ? ' in leaves' : '');
    });
  check('Jake starts in his own clothes', (await looks()) === 'jake', await looks());
  await p.keyboard.press('k');
  await ev(() => ((KIT.who = 'jake'), drawKit(true)));
  check('nothing to put on before it is found, only where to look', !(await p.$('[data-wear]')) && /still to be found/i.test(await p.textContent('#kit')));
  await shot('kit-jake');
  await ev(() => {
    for (const k in WEARS) UI.field.bag[k] = 1;
    unload(UI.field);
    drawKit(true);
  });
  await shot('kit-choices');
  await p.selectOption('[data-wear="suit"]', 'recon');
  check('Jake can wear what used to be Derek’s', (await looks()) === 'scout', await looks());
  await p.selectOption('[data-wear="over"]', 'leafhood');
  await p.selectOption('[data-wear="head"]', 'helmet');
  await p.selectOption('[data-wear="eyes"]', 'nvg');
  await p.selectOption('[data-wear="belt"]', 'dutybelt');
  check('with a leaf hood over it', (await looks()) === 'scout in leaves', await looks());
  check('and it is out of the stores', await ev(() => ['recon', 'leafhood', 'helmet', 'nvg', 'dutybelt'].every(k => !G.camp.gear[k])));
  await shot('kit-jake-dressed');
  await p.selectOption('[data-wear="suit"]', 'ghillie');
  await shot('kit-ghillie');
  await p.selectOption('[data-wear="over"]', '');
  await p.selectOption('[data-wear="suit"]', 'patrol');
  check('he can change into another', (await looks()) === 'bradwar' && (await ev(() => G.camp.gear.recon === 1 && G.camp.gear.leafhood === 1)));
  await shot('kit-patrol');
  await p.selectOption('[data-wear="suit"]', '');
  check('and back into his own clothes', (await looks()) === 'jake');
  await p.keyboard.press('Escape');
  await shot('on-foot-in-gear');
  await b.close();
  srv.close();
  console.log(errs.length ? 'PROBLEMS\n' + errs.join('\n') : 'all good');
  process.exit(errs.length ? 1 : 0);
})();
