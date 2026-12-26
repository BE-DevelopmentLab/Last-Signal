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
  await p.waitForFunction(() => typeof ITEM_PICS !== 'undefined' && document.querySelector('#kit .kthing img'));
  check(
    'everything packed, and everything in the stores, is shown as itself',
    await ev(() => [...document.querySelectorAll('#kit .kthing, #kit .ktile')].every(e => e.querySelector('img') && !e.querySelector('svg'))),
    await ev(() =>
      [...document.querySelectorAll('#kit .kthing, #kit .ktile')]
        .filter(e => !e.querySelector('img'))
        .map(e => e.title)
        .join('; '),
    ),
  );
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
  // a slot, and what goes in it
  const put = async (slot, k) => {
    await p.click(`.kslot[data-slot="${slot}"]`);
    await p.click(`.kopen [data-put="${slot}"][data-k="${k}"]`);
  };
  const thing = (k, n = 0) => p.locator(`.kthing[data-thing="${k}"]`).nth(n);
  const holds = () => ev(() => ({ ...P(KIT.who).pack }));
  await p.waitForTimeout(1);
  let was = await holds();
  await p.click('[data-more="ammo"]');
  await p.click('[data-more="batt"]');
  let now = await holds();
  check('clicking the stores packs one', now.ammo === was.ammo + 1 && now.batt === was.batt + 1, JSON.stringify([was, now]));
  await thing('batt').click();
  await p.click('.kpick [data-less="batt"]');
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
  await put('back', '');
  check('leaving the ruck at camp takes its space away', (await room()) < before && (await ev(() => G.camp.gear.ruck)) > 0);
  await shot('kit-no-ruck');
  await put('back', 'ruck');
  check('and it can be taken again', (await room()) === before);
  await ev(() => (G.camp.gear.vest = 1));
  await look();
  await put('vest', 'vest');
  check('armor adds pouches', (await room()) === before + 6);
  await ev(() => {
    const q = P('brad');
    for (let i = 0; i < 25; i++) packOne(teamOf('BRAD'), q, 'ammo', 1);
  });
  await look();
  check('a heavy load slows them down', /% slower/.test(await text()), (await text()).match(/\d+ pounds[^]*?(slower|pace)/)?.[0].replace(/\n/g, ' '));
  await shot('kit-loaded');

  // dragging: into the squares under the mouse, turned with R, back to the stores, and onto a slot
  const cell = (grid, x, y) =>
      p.evaluate(
        ([g, x, y]) => {
          const e = document.querySelector(`.kgrid[data-grid="${g}"]`);
          e.scrollIntoView({ block: 'center' });
          const b = e.getBoundingClientRect(),
            s = b.width / +e.style.getPropertyValue('--w');
          return [b.left + (x + 0.5) * s, b.top + (y + 0.5) * s];
        },
        [grid, x, y],
      ),
    middle = async l => {
      await l.scrollIntoViewIfNeeded();
      const b = await l.boundingBox();
      return [b.x + b.width / 2, b.y + b.height / 2];
    },
    drag = async (from, to, key) => {
      await p.mouse.move(...from);
      await p.mouse.down();
      await p.mouse.move(from[0] + 12, from[1] + 5);
      await p.mouse.move(...to, { steps: 4 });
      if (key) await p.keyboard.press(key);
    },
    lies = k => ev(new Function(`return layout(kitTeam()).on[KIT.who].put.filter(q => q.k === '${k}').map(q => [q.at, q.x, q.y, q.r])`));
  await pick('RACHEL');
  const goal = await cell('pack', 2, 4);
  await drag(await middle(p.locator('.ktile[data-more="batt"]')), goal);
  await shot('kit-dragging');
  await p.mouse.up();
  check('a battery from the stores lands in the squares under the mouse', String(await lies('batt')) === 'pack,2,4,0', JSON.stringify(await lies('batt')));
  await drag(await middle(thing('batt')), await cell('pack', 0, 5));
  await p.mouse.up();
  check('and moves', String(await lies('batt')) === 'pack,0,5,0', JSON.stringify(await lies('batt')));
  await drag(await middle(p.locator('.ktile[data-more="meds"]')), await cell('pack', 2, 4), 'r');
  await p.mouse.up();
  check('R turns what is dragged', (await lies('meds'))[0][3] === 1, JSON.stringify(await lies('meds')));
  await thing('meds').click();
  await p.click('[data-turn]');
  check('and the button turns it back', (await lies('meds'))[0][3] === 0, JSON.stringify(await lies('meds')));
  const both = await lies('meds');
  await drag(await middle(thing('meds')), await cell('pack', 0, 5));
  await p.mouse.up();
  check(
    'nothing is laid on top of something else',
    JSON.stringify(await lies('meds')) !== undefined && (await lies('batt')).length === 1 && (await ev(() => !layout(kitTeam()).out)),
    JSON.stringify([both, await lies('meds')]),
  );
  await drag(await middle(thing('batt')), await middle(p.locator('.kside h4').first()));
  await p.mouse.up();
  check('dragged back to the stores', (await lies('batt')).length === 0 && (await holds()).batt === 0);
  await ev(() => ((G.camp.gear.ruck = 1), drawKit(true)));
  await drag(await middle(p.locator('.ktile[data-from="ruck"]')), await middle(p.locator('.kslot[data-slot="back"]')));
  await p.mouse.up();
  check('a ruck dragged onto the pack slot is worn', await ev(() => packOf(P('rachel')) === 'ruck' && G.camp.gear.backpack === 1));
  await shot('kit-ruck');

  // explosive charges: one more with each click, and back one by one
  await pick('EMILY');
  await ev(() => (G.camp.gear.charge = 2));
  await look();
  const bangs = () => ev(() => [kitTeam().bag.charge || 0, G.camp.gear.charge]);
  await p.click('[data-gear="charge"]');
  await p.click('[data-gear="charge"]');
  check('each click packs one more charge', String(await bangs()) === '2,0', String(await bangs()));
  check('they show in the pack', (await thing('charge').count()) === 1 && (await thing('charge', 1).count()) === 1);
  await shot('kit-charges');
  for (let i = 0; i < 2; i++) {
    await thing('charge').click();
    await p.click('.kpick [data-back="charge"]');
  }
  check('and each goes back', String(await bangs()) === '0,2', String(await bangs()));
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
  check(
    'nothing to put on before it is found, only where to look',
    (await p.$$('.kslot[data-slot=suit]:disabled')).length === 1 && /still to be found/i.test(await p.textContent('#kit')),
  );
  await shot('kit-jake');
  await ev(() => {
    for (const k in WEARS) UI.field.bag[k] = 1;
    unload(UI.field);
    drawKit(true);
  });
  await shot('kit-choices');
  await put('suit', 'recon');
  check('Jake can wear what used to be Derek’s', (await looks()) === 'scout', await looks());
  await put('over', 'leafhood');
  await put('head', 'helmet');
  await put('eyes', 'nvg');
  await put('belt', 'dutybelt');
  check('with a leaf hood over it', (await looks()) === 'scout in leaves', await looks());
  check('and it is out of the stores', await ev(() => ['recon', 'leafhood', 'helmet', 'nvg', 'dutybelt'].every(k => !G.camp.gear[k])));
  await shot('kit-jake-dressed');
  await put('suit', 'ghillie');
  await shot('kit-ghillie');
  await put('over', '');
  await put('suit', 'patrol');
  check('he can change into another', (await looks()) === 'bradwar' && (await ev(() => G.camp.gear.recon === 1 && G.camp.gear.leafhood === 1)));
  await shot('kit-patrol');
  await put('suit', '');
  check('and back into his own clothes', (await looks()) === 'jake');
  await p.keyboard.press('Escape');
  await shot('on-foot-in-gear');
  await b.close();
  srv.close();
  console.log(errs.length ? 'PROBLEMS\n' + errs.join('\n') : 'all good');
  process.exit(errs.length ? 1 : 0);
})();
