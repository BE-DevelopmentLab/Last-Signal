// Townspeople at work and talking with them, in the real page. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/neighbors';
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
    .waitForFunction(() => window.__ls && typeof FG !== 'undefined' && FG && lateModels === null, null, { timeout: 90000 })
    .catch(e => {
      console.log(errs);
      throw e;
    });
  const ev = (f, a) => p.evaluate(f, a),
    run = s =>
      ev(
        n => {
          for (let i = 0; i < n && UI.field; i++) {
            fieldKeys(1 / 30);
            fieldTick(1 / 30);
            if (UI.field) advance((1 / 30) * fieldRate());
          }
        },
        Math.round(s * 30),
      ),
    shot = async n => {
      await ev(() => {
        V.fx3 = 9e4;
        __ls.draw();
        fieldHud();
        __ls.drawTop();
        __ls.draw();
      });
      await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 85 });
    },
    put = (x, y) =>
      ev(
        ([x, y]) => {
          Object.assign(UI.field, { x, y, tasks: [], path: [] });
          F.men.forEach((m, i) => Object.assign(m, { x: x + (i % 3) * 5, y: y + Math.floor(i / 3) * 5, halt: null, goal: null, was: null }));
          F.cell = '';
          fStep(0.001);
          __ls.draw();
          fieldHud();
        },
        [x, y],
      );
  let bad = 0;
  const check = (name, ok, more = '') => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, more);
  };
  await p.click('#tn');
  await ev(() => (FIELD.anyTime = true));
  await ev(() => {
    group(['EMILY', 'BRAD', 'DEREK'].map(teamOf));
    pickTeams([G.teams[0].id]);
    G.t = 11 * 60;
    for (const q of G.patrols) Object.assign(q, { x: 60, y: 60, path: [], mode: 'rest', until: 1e9, truck: false });
    G.law = [];
  });
  await p.keyboard.press('v');
  await p.mouse.move(683, 300);
  await ev(() => {
    bePerson('emily');
    setRule('patrol');
  });
  const c = await ev(() => PLACE.FLAGPOND);
  await put(c.x + 40, c.y);
  await run(2);
  const seen = await ev(() => {
    __ls.draw();
    const A = outside(PLACE.FLAGPOND);
    return { out: A.length, drawn: people.filter(p => p.g.visible).length };
  });
  check('the townspeople are drawn', seen.out > 4 && seen.drawn >= seen.out, JSON.stringify(seen));
  // someone at work
  const by = await ev(() => {
    const S_ = peopleSet('FLAGPOND'),
      m = S_.people.find(m => m.k !== talkerIn('FLAGPOND')),
      q = S_.jobs.find(q => q.job === 'chop');
    if (m.chat) endChat(S_, m.chat);
    leaveSpot(m);
    Object.assign(m, { in: false, x: q.x, y: q.y, h: q.h, path: [], at: q, job: 'chop', greeted: true, say: null });
    q.by = m;
    arrive(S_, m);
    m.until = LIVES.s + 60;
    window.mm = m;
    V.fyaw = Math.PI - q.h + 0.7;
    return { x: q.x - Math.sin(q.h) * 9, y: q.y - Math.cos(q.h) * 9 };
  });
  await put(by.x, by.y);
  await run(1);
  // a few pictures one after another, as in play, for the arms to come up
  await ev(() => {
    for (let i = 0; i < 12; i++) ((V.dt = 0.1), __ls.draw());
  });
  await shot('1-splitting-wood');
  const arms = await ev(() => {
    const g = people.find(p => p.g.visible && p.g.position.x === mm.x && p.g.position.z === mm.y).g;
    return { axe: !!g.tools && !!g.tools.axe && g.tools.axe.visible, up: g.bones ? g.limbs.r.a.quaternion.angleTo(g.limbs.r.a0) : 1 };
  });
  check('with an axe in their hands', arms.axe && arms.up > 0.2, JSON.stringify(arms));
  check('the button offers to talk', /Talk to .*splitting wood \(E\)/.test(await ev(() => $('facts').textContent)));
  await p.keyboard.press('e');
  await run(0.5);
  await shot('2-talking');
  check('E starts a talk', await ev(() => !!F.talk && F.talk.m === mm && !$('ftalk').hidden));
  const t0 = await ev(() => townOf('FLAGPOND').trust);
  await p.keyboard.press('1');
  check('a number key asks', await ev(t => townOf('FLAGPOND').trust === t + 1 && F.who === 'emily', t0), await ev(() => F.talk.text));
  await ev(() => talkPanel());
  await p.click('#ftalk button[data-say="soldiers"]');
  check('and so does a click', await ev(() => F.talk.n === 3 && UI.field.tasks.length === 0), await ev(() => F.talk.text));
  await p.keyboard.press('Escape');
  await ev(() => talkPanel());
  check('Escape ends it and stays on foot', await ev(() => !F.talk && !!UI.field && $('ftalk').hidden));
  const cost = await ev(() => {
    const t = performance.now();
    for (let i = 0; i < 300; i++) neighborsStep(lead(), 1 / 30);
    const a = performance.now();
    for (let i = 0; i < 60; i++) ((peopleN = 0), drawNeighbors(1 / 30));
    return [(a - t) / 300, (performance.now() - a) / 60];
  });
  check('they cost little time', cost[0] < 1.5 && cost[1] < 6, cost.map(v => v.toFixed(2) + ' ms').join(' and '));
  // at camp
  const camp = await ev(() => ({ x: G.camp.x + 14, y: G.camp.y + 30 }));
  await put(camp.x, camp.y);
  await ev(() => {
    V.fD = FIELD.distMax;
    V.fyaw = 0.4;
  });
  await run(3);
  await shot('3-camp');
  check(
    'the others are busy at camp',
    await ev(() => peopleSet('CAMP').people.length === 3),
    await ev(() => peopleSet('CAMP').people.map(doingNow).join(', ')),
  );
  // a townsperson is shot by your people, and then the town comes out with guns
  const shot_ = await ev(() => {
    if (UI.field) leaveField();
    const t = teamOf('BRAD') || G.teams[0],
      p = PLACE.RICEBEND;
    G.t = 1440 * 2 + 720;
    G.law = [];
    for (const q of G.patrols) Object.assign(q, { x: 80, y: 80, path: [], mode: 'rest', until: 1e9, truck: false });
    Object.assign(t, { x: p.x + 40, y: p.y - 10, tasks: [], path: [], hunt: null });
    return t.id;
  });
  await ev(id => goWith(G.teams.find(t => t.id === id)), shot_);
  await run(1);
  await ev(() => {
    const L = lead(),
      m = townsfolk(PLACE.RICEBEND)[0];
    let a = 0;
    // a side with nothing in the way
    for (; a < 6.2 && !clearLine(L, { x: L.x + Math.sin(a) * 15, y: L.y + Math.cos(a) * 15 }); a += 0.2);
    Object.assign(m, { in: false, path: [], until: 1e9, x: L.x + Math.sin(a) * 15, y: L.y + Math.cos(a) * 15, chat: null, job: 'stand', low: false });
    window.__m = m;
    V.fyaw = Math.PI - a;
    V.fpitch = -0.04;
  });
  // the view swings round to them, and is put on their chest. The camera moves with every step, as it does on the screen
  await ev(() => {
    for (let i = 0; i < 40; i++) {
      const c = cam3.position,
        x = __m.x - c.x,
        y = __m.y - c.z;
      V.fyaw = Math.atan2(x, -y);
      V.fpitch = Math.atan2(c.y - footAt(__m) - 6, Math.hypot(x, y));
      fieldCam(lead(), 1 / 30);
      fieldTick(1 / 30);
    }
  });
  await shot('4-in-the-line');
  check('the sights see a neighbor there', await ev(() => lineOfFire(lead(), lead().ah, F.aim).q === __m));
  await ev(() => {
    const L = lead();
    for (let i = 0; i < 40 && !__m.down; i++) {
      Object.assign(L, { cd: 0, rel: 0, mag: 5 });
      P(L.id).weapon = 'rifle';
      P(L.id).ammo = 5;
      shoot(L, L.ah, null, { far: dist(L, F.aim), z: F.aim.z, spread: 0.3 }); // where the cross is, as a click would
    }
  });
  check('a bullet of yours puts them down', await ev(() => __m.down && townOf('RICEBEND').wronged > 0 && townOf('RICEBEND').trust === 0));
  await run(0.3);
  await shot('5-hit');
  await ev(() => {
    for (const m of townsfolk(PLACE.RICEBEND)) if (!m.down) m.posse = false;
    LIVES.sets.get('RICEBEND').posse = LIVES.s - 1;
  });
  for (let i = 0; i < 12; i++) {
    await run(0.5);
    await ev(() => F.men.forEach(m => ((m.hp = 100), (m.bleed = 0))));
    if (await ev(() => F.foes.some(f => f.folk && f.seen))) break;
  }
  check(
    'neighbors with guns come out',
    await ev(() => F.foes.some(f => f.folk)),
    await ev(() => F.foes.map(f => f.gun + ' ' + Math.round(dist(f, lead() || f))).join(', ')),
  );
  await ev(() => {
    const f = F.foes.find(f => f.folk),
      L = lead();
    if (f && L) Object.assign(f, { x: __m.x + 5, y: __m.y - 2, seen: true, seenT: F.s });
  });
  await shot('6-guns');
  // the same page, a new game
  await ev(() => {
    if (UI.field) leaveField();
    G = newGame(77);
    __ls.draw();
  });
  check('a new game has nothing said yet', await ev(() => !Object.keys(G.said).length));
  check('no errors', !errs.length, errs.slice(0, 5).join(' | '));
  await b.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
