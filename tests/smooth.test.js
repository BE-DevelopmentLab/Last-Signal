// Nothing jumps about on foot: the view, the person you lead and their team, with even and uneven frames.
// The clock is stepped by hand and nothing is painted, so this is quick and gives the same answer on any computer.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game');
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
  await p.waitForFunction(() => window.__ls && typeof FG !== 'undefined' && FG, null, { timeout: 15000 });
  await p.click('#tn');
  await p.evaluate(() => {
    window.requestAnimationFrame = () => 0;
    window.clock = performance.now();
    performance.now = () => window.clock;
    group(['EMILY', 'BRAD', 'DEREK', 'AMANDA', 'JAKE', 'RACHEL'].map(teamOf));
    pickTeams([G.teams[0].id]);
    G.t = 9 * 60;
    for (const q of G.patrols) Object.assign(q, { x: 60, y: 60, path: [], mode: 'rest', until: 1e9, truck: false });
    setSpeed(8);
  });
  await p.keyboard.press('v');
  const speed = await p.evaluate(() => UI.speed);
  await p.evaluate(() => {
    window.__still = false;
    ren.render = () => {};
    __ls.frame(window.clock);
    // steps the game and says how unevenly people cross the screen, in pixels, and how often teammates start and stop
    window.watch = (secs, step, each = () => {}) => {
      const seen = F.men.map(() => []);
      let stops = 0;
      for (let i = 0; i < secs * 60; i++) {
        each(i);
        const dt = step(i);
        window.clock += dt * 1000;
        __ls.frame(window.clock);
        F.men.forEach((m, k) => {
          const q = proj(m.x, m.y, 4),
            old = seen[k][seen[k].length - 1];
          if (old && old.go !== m.v > 0.5) stops++;
          seen[k].push({ x: q.x, y: q.y, dt: dt * 60, go: m.v > 0.5 });
        });
      }
      const L = seen[F.men.indexOf(lead())].slice(60),
        // how much their speed over the screen changes from one frame to the next
        go = L.slice(1).map((q, i) => [(q.x - L[i].x) / q.dt, (q.y - L[i].y) / q.dt]),
        jolt = go.slice(1).map((q, i) => Math.hypot(q[0] - go[i][0], q[1] - go[i][1]));
      jolt.sort((a, b) => a - b);
      return { stops, jolt: +jolt[(jolt.length * 0.95) | 0].toFixed(2) };
    };
  });
  let bad = 0;
  const check = (name, ok, more = '') => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, more);
  };
  check('walking starts at walking pace', speed === 1, speed + 'x');
  let r = await p.evaluate(() => {
    keys.add('w');
    return watch(6, () => 1 / 60);
  });
  check('teammates do not start and stop while you walk', r.stops <= 12, r.stops + ' in 6 s');
  r = await p.evaluate(() => {
    keys.clear();
    watch(2, () => 1 / 60);
    return watch(4, () => 1 / 60);
  });
  check('they stand still once you stop', r.stops === 0, r.stops + ' in 4 s');
  r = await p.evaluate(() =>
    watch(
      4,
      () => 1 / 60,
      i => {
        V.fyaw += 0.025 * Math.cos(i / 40);
        V.fpitch = 0.3 * Math.sin(i / 40);
      },
    ),
  );
  check('looking round does not send them running round you', r.stops === 0, r.stops + ' in 4 s');
  r = await p.evaluate(() => {
    bePerson(F.men[0].id);
    // clear ground ahead: anyone who meets a trunk steps round it, and that is not a jump
    const s = Math.sin(V.fyaw),
      c = Math.cos(V.fyaw),
      clear = q => {
        for (let d = 0; d < 150; d += 10) {
          stemsNear({ x: q.x + s * d, y: q.y - c * d });
          if (wetAt(q.x + s * d, q.y - c * d) || F.stems.some(o => Math.hypot(o[0] - q.x - s * d, o[1] - q.y + c * d) < 14)) return false;
        }
        return true;
      };
    const open = [];
    for (let i = 0; i < 4000 && open.length < 3; i++) {
      const q = { x: 2500 + ((i * 137.5) % 5000), y: 2500 + ((i * 71.3) % 5000) };
      if (clear(q)) open.push(q);
    }
    keys.add('w');
    const out = { spots: open.length, sneak: [], patrol: [] };
    for (const q of open)
      for (const [k, rule] of [
        ['sneak', 'stealth'],
        ['patrol', 'patrol'],
      ]) {
        setRule(rule);
        F.men.forEach((m, i) => Object.assign(m, { x: q.x + i * 3, y: q.y }));
        Object.assign(UI.field, { x: q.x, y: q.y });
        watch(2, () => 1 / 60);
        out[k].push(watch(4, i => (i % 7 ? 1 / 60 : 1 / 20)).jolt);
      }
    return out;
  });
  check('there is open ground to walk on', r.spots === 3, r.spots + ' places');
  check('the person you lead holds steady when frames are uneven', Math.max(...r.sneak) < 0.4, r.sneak.join(', ') + ' px');
  check('and on patrol', Math.max(...r.patrol) < 0.4, r.patrol.join(', ') + ' px');
  r = await p.evaluate(() => {
    // walking away from where they aim, then running
    keys.clear();
    keys.add('s');
    V.ads = true;
    const go = () => {
      watch(2, () => 1 / 60);
      const L = lead();
      return { aim: Math.abs(wrap(L.h - L.ah)), feet: Math.abs(wrap(L.h - L.dir)), v: L.v };
    };
    const back = go();
    keys.add('shift');
    V.ads = false;
    const run = go();
    keys.add('alt');
    const free = go();
    keys.delete('alt');
    return { back, run, free };
  });
  check('stepping back they keep facing where you aim', r.back.aim < 0.2 && r.back.feet > 2.5, JSON.stringify(r.back));
  check('running they still face where the view points', r.run.aim < 0.2, JSON.stringify(r.run));
  check('with the key to look round held they look where they go, and are quicker', r.free.feet < 0.3 && r.free.v > r.back.v * 1.6, JSON.stringify(r.free));
  check('no errors', !errs.length, errs.join(' | '));
  await b.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
