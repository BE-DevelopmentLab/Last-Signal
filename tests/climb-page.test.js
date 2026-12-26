// Getting over things, sneaking and the knife, as they look in the real page. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/climb';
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
    group(['DEREK', 'BRAD'].map(teamOf));
    G.t = 11 * 60;
    for (const q of G.patrols) Object.assign(q, { x: 60, y: 60, path: [], mode: 'rest', until: 1e9, truck: false, dog: 0 });
    const q = ROADS.flat().find(o => [0, 60, 120].every(d => woodAt(o.x + d, o.y) < 0.1 && woodAt(o.x, o.y + d) < 0.1) && riverD(o.x, o.y) > 250),
      t = G.teams.find(o => o.people.length > 1);
    window.q0 = q;
    pickTeams([t.id]);
    Object.assign(t, { x: q.x, y: q.y });
    goWith(t);
    bePerson('derek');
    F.stay = true;
    const paint = renderScene;
    window.quick = on => (renderScene = on ? () => {} : paint); // the bodies move, and nothing is painted
    quick(true);
    // Derek at the middle, looking toward +y
    window.start = (gait = 'careful') => {
      keys.clear();
      UI.sneak = gait === 'hidden';
      F.men.forEach((m, i) => Object.assign(m, { x: q.x + i * 60, y: q.y - i * 60, h: 0, ah: 0, over: null, v: 0, halt: null, goal: null }));
      Object.assign(t, { x: q.x, y: q.y });
      F.stems = [];
      V.fyaw = Math.PI;
      V.fpitch = 0.1;
      step(3);
      if (gait === 'fast') keys.add('shift');
    };
    window.step = (n, each) => {
      for (let i = 0; i < n; i++) {
        fieldKeys(1 / 30);
        fieldTick(1 / 30);
        F.stems = [];
        V.dt = 1 / 30;
        drawField();
        if (each && each() === false) return;
      }
    };
    // where the joints of a figure are above the ground, in metres
    window.high = (m, k) => {
      const v = m.fig.bones[k].getWorldPosition(new THREE.Vector3());
      return (v.y - hAt(m.x, m.y)) / LIFE;
    };
    window.wall = () => {
      const o = new THREE.Group();
      THING.block(o);
      sit(o, q.x, q.y + 22, 0);
      scene.add(o);
      solid(o, q.x, q.y + 22, 15, 3.5, 4.75, 0, 'hard');
    };
  });
  // ---- Over a barrier ----
  for (const gait of ['fast', 'careful']) {
    const r = await ev(gait => {
      if (!window.walled) wall();
      window.walled = true;
      start(gait);
      keys.add('w');
      const L = lead(),
        R_ = { over: 0, clear: 9, jump: 0, view: 0, hand: 9 };
      let was = null,
        eye = null;
      step(110, () => {
        const now = { p: high(L, 'pelvis'), y: L.y },
          c = cam3.position.clone();
        if (was) R_.jump = Math.max(R_.jump, Math.abs(now.p - was.p));
        if (eye) R_.view = Math.max(R_.view, c.distanceTo(eye));
        was = now;
        eye = c;
        if (L.over) {
          R_.over++;
          const d = Math.abs(L.y - (q0.y + 22));
          if (d < 1.2) R_.clear = Math.min(R_.clear, high(L, 'pelvis'));
          const h = L.fig.bones.hand_l.getWorldPosition(new THREE.Vector3());
          R_.hand = Math.min(R_.hand, Math.hypot(h.y - hAt(L.x, L.y) - 4.75, (h.z - q0.y - 22) * 0.5) / LIFE);
        }
        return L.y < q0.y + 34;
      });
      keys.clear();
      step(20);
      R_.y = L.y - q0.y;
      R_.end = high(L, 'pelvis');
      return R_;
    }, gait);
    const how = gait === 'fast' ? 'running' : 'walking';
    check(`${how}, they get over a barrier`, r.over > 10 && r.y > 28, JSON.stringify(r));
    check(`${how}, the hips pass above it and a hand goes on it`, r.clear > 1.05 && r.hand < 0.35, `${r.clear.toFixed(2)} ${r.hand.toFixed(2)}`);
    check(`${how}, nothing jumps`, r.jump < 0.16 && r.view < 1.6, `${r.jump.toFixed(2)} ${r.view.toFixed(2)}`);
    check(`${how}, they stand as before afterwards`, r.end > 0.8 && r.end < 1.05, r.end.toFixed(2));
  }
  await ev(() => {
    start('fast');
    keys.add('w');
    step(90, () => !(lead().over && lead().over.t > 0.45));
    keys.clear();
    quick(false);
  });
  await shot('vault');
  check(
    'Space gets them over, and stops time only when nothing is in front',
    await ev(() => {
      quick(true);
      start('hidden');
      Object.assign(lead(), { y: q0.y + 18.5 });
      UI.field.y = q0.y + 18.5;
      const press = () => dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
      press();
      const went = !!lead().over && UI.speed > 0;
      step(50);
      press();
      const stopped = UI.speed === 0;
      press();
      return went && stopped && UI.speed > 0 && lead().y > q0.y + 25;
    }),
  );
  // ---- How they carry themselves ----
  {
    const r = await ev(() => {
      const o = {},
        L = lead();
      for (const g of ['careful', 'hidden']) {
        start(g);
        Object.assign(L, { y: q0.y - 60 });
        UI.field.y = L.y;
        V.fyaw = 0;
        keys.add('w');
        step(45);
        o[g] = { hip: high(L, 'pelvis'), head: high(L, 'head') };
        keys.clear();
      }
      const tip = () => {
        const g = L.fig,
          z = new THREE.Vector3(0, 0, 1).applyQuaternion(g.bones.rifle.quaternion);
        return z.y;
      };
      start();
      step(30);
      o.down = tip();
      step(30, () => void (L.shotT = F.s)); // through the scope they would not see themselves
      step(22); // the shot has kicked the barrel up, and it has come back
      o.up = tip();
      return o;
    });
    check('sneaking is lower than walking', r.hidden.hip < r.careful.hip - 0.25 && r.hidden.head < 1.4 && r.careful.head > 1.45, JSON.stringify(r));
    check('the weapon hangs low until they shoot', r.down < -0.4 && Math.abs(r.up) < 0.02, r.down.toFixed(2) + ' and ' + r.up.toFixed(3));
  }
  // ---- The knife ----
  await ev(() => {
    start('hidden');
    const p = Object.assign(G.patrols[0], { x: q0.x, y: q0.y + 7, n: 1, roles: ['rifle'], army: 'coalition', note: 0, mode: 'rest', until: 1e9 });
    ensureFoes(p);
    const f = (window.foe = F.foes[0]);
    window.keep = () => {
      if (!f.dead) Object.assign(f, { seen: true, seenT: F.s, chk: 9, note: 0 });
    };
    Object.assign(f, { x: q0.x, y: q0.y + 7, h: 0, low: false, heldT: 1e9 });
    step(4, keep);
    quick(false);
  });
  await shot('knife-ready');
  const k = await ev(() => {
    quick(true);
    fieldKey('f');
    const L = lead(),
      at = (m, b) => m.fig.bones[b].getWorldPosition(new THREE.Vector3()),
      o = {};
    step(60, () => {
      keep();
      return F.deed && F.deed.at < 0.6;
    });
    o.neck = at(L, 'hand_l').distanceTo(at(foe, 'neck')) / LIFE;
    o.knife = !!L.fig.knife && L.fig.knife.visible;
    return o;
  });
  check('the left arm is round the neck and the knife is out', k.neck < 0.32 && k.knife, JSON.stringify(k));
  await ev(() => quick(false));
  await shot('knife-held');
  const d = await ev(() => {
    quick(true);
    const L = lead();
    let fast = 0,
      was = null;
    step(60, () => {
      const b = F.bodies[0];
      keep();
      if (!b || !b.fall) return;
      const y = (b.fall.p.sl.y + b.fall.p.sr.y) / 2;
      if (was != null) fast = Math.max(fast, (was - y) * 30);
      was = y;
    });
    const S_ = F.bodies[0].fall,
      up_ = n => (S_.p[n].y - hAt(S_.p[n].x, S_.p[n].z)) / LIFE;
    return { fast: fast / LIFE, chest: up_('sl'), hip: up_('hl'), hot: F.hot(), kneel: high(L, 'pelvis'), feet: S_.p.al.z - S_.p.hd.z };
  });
  check('the body is let down on its back, not dropped', d.fast < 2.4 && d.chest < 0.5 && d.hip < 0.35 && d.feet > 4 && !d.hot, JSON.stringify(d));
  check('by someone on one knee', d.kneel < 0.75, d.kneel.toFixed(2));
  await ev(() => quick(false));
  await shot('knife-after');
  check(
    'and then they get up, without the knife',
    await ev(() => {
      quick(true);
      keys.add('w');
      step(30);
      keys.clear();
      return !lead().fig.knife.visible && !F.deed;
    }),
  );
  check('no errors', !errs.length, errs.slice(0, 4).join(' | '));
  await b.close();
  srv.close();
  console.log(bad ? bad + ' failed' : 'all passed');
  process.exit(bad ? 1 : 0);
})().catch(e => {
  console.log(e.stack);
  process.exit(1);
});
