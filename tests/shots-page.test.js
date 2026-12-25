// How shots and deaths look, in the real page: the path of a round starts at the drawn barrel and ends where the round landed, and bodies come to rest on the
// ground. Also that drawing them changes nothing in the game. Saves screenshots to the folder given.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/shots-look';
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
  const ev = (f, a) => p.evaluate(f, a);
  const shot = async n => {
    await ev(() => {
      V.dt = 0;
      __ls.draw();
    });
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 82 });
  };
  let bad = 0;
  const check = (name, ok, more = '') => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, more);
  };
  await p.waitForFunction(() => lateModels === null, null, { timeout: 30000 });
  await ev(() => {
    if (UI.title) document.getElementById('tn').click();
    G.t = 11 * 60;
    for (const q of G.patrols) Object.assign(q, { x: 60, y: 60, path: [], mode: 'rest', until: 1e9, truck: false });
    // Brad and one more
    const team = G.teams.find(t => t.people.includes('brad')),
      with_ = G.teams.find(t => t !== team && t.people.length);
    if (team.people.length < 2) team.people.push(with_.people.pop());
    goWith(team);
    // open ground, as flat as there is
    let q = null,
      best = 1e9;
    for (let i = 0; i < 6000; i++) {
      const o = { x: 1500 + ((i * 137.5) % 7000), y: 1500 + ((i * 71.3 + i * i * 0.37) % 7000) };
      if (woodAt(o.x, o.y) > 0.05 || riverD(o.x, o.y) < 120 || roadD(o.x, o.y) < 60 || SOLIDS.some(r => dist(r, o) < 110)) continue;
      let v = 0;
      for (let k = 0; k < 12; k++) v += Math.abs(hAt(o.x + Math.sin(k / 2) * (30 + k * 5), o.y - 60 + Math.cos(k / 2) * (30 + k * 5)) - hAt(o.x, o.y));
      if (v < best && !stemList(o, 120).length) {
        best = v;
        q = o;
      }
    }
    Object.assign(UI.field, q, { grace: 1e9 });
    F.men.forEach((m, i) => Object.assign(m, { x: q.x - i * 14, y: q.y + i * 8 }));
    bePerson('brad');
    F.cell = '';
    F.foes = [];
    foesStep = () => {}; // they only stand there
    V.fyaw = 0;
    V.fx3 = 9e4;
    window.foe = (x, y) => {
      const L = lead(),
        f = { ...soldier(G.patrols[0], 'rifle'), p: G.patrols[0].id, i: F.foes.length, x: L.x + x, y: L.y + y, h: 0, v: 0, hp: 100, cd: 0, rel: 0, kick: 0 };
      f.seen = true;
      F.foes.push(f);
      return f;
    };
    window.go = (n, all = true) => {
      for (let i = 0; i < n; i++) {
        fieldTick(1 / 60);
        V.dt = 1 / 60;
        if (all || i === n - 1) __ls.draw();
      }
    };
    window.lookAt = (o, up_) => {
      for (let k = 0; k < 6; k++) {
        const c = cam3.position,
          x = o.x - c.x,
          y = o.y - c.z;
        V.fyaw = Math.atan2(x, -y);
        V.fpitch = Math.atan2(c.y - footAt(o) - up_, Math.hypot(x, y));
        fieldCam(lead(), 1 / 60);
        fieldAim();
      }
    };
    go(2);
  });

  // ---- Shots ----
  const fire = (dx, dy, up_, man) =>
    ev(
      ([dx, dy, up_, man]) => {
        const L = lead(),
          t = man ? foe(dx, dy) : { x: L.x + dx, y: L.y + dy };
        t.hp = 1e6;
        lookAt(t, up_);
        go(20, false);
        lookAt(t, up_);
        Object.assign(L, { cd: 0, rel: 0, mag: 30 });
        const n = F.shots.length;
        F.trigger = true;
        fieldTick(1 / 60);
        F.trigger = false;
        V.dt = 1 / 60;
        __ls.draw();
        const s = F.shots[F.shots.length - 1],
          at = v => {
            const q = v.clone().project(cam3);
            return [((q.x + 1) / 2) * V.W, ((1 - q.y) / 2) * V.H];
          },
          end = at(s.to),
          muzzle = L.fig.top.localToWorld(L.fig.muzAt.clone()),
          way = s.to.clone().sub(s.from).normalize(),
          gun = new THREE.Vector3(0, 0, 1).transformDirection(L.fig.bones.rifle.matrixWorld);
        return {
          fired: F.shots.length > n || !!s,
          from: s.from.distanceTo(muzzle),
          land: Math.hypot(s.to.x - s.x1, s.to.z - s.y1),
          up: s.on ? s.to.y - footAt(s.on) : s.to.y - hAt(s.to.x, s.to.z),
          cross: Math.hypot(end[0] - V.W / 2, end[1] - V.H / 2),
          on: !!s.on,
          off: Math.acos(Math.min(1, way.dot(gun))) * 57.3,
          path: FX.list.some(o => o.round),
          flame: FX.list.some(o => o.stick),
        };
      },
      [dx, dy, up_, man],
    );
  for (const [name, a] of [
    ['at the ground', [3, -45, 0.2]],
    ['at a soldier', [4, -70, 5.5, true]],
  ]) {
    let s = await fire(...a);
    for (let i = 0; i < 9 && a[3] && !s.on; i++) s = await fire(...a); // rounds spread, and some miss
    check(`${name}: the path starts at the end of the drawn barrel`, s.from < 0.05, s.from.toFixed(3));
    check(`${name}: and ends where the round landed`, s.land < 3, s.land.toFixed(2));
    check(`${name}: which is where the cross is`, s.cross < 45, s.cross.toFixed(0) + ' px');
    check(`${name}: the barrel points along it`, s.off < 12, s.off.toFixed(1) + ' degrees');
    check(`${name}: flame and path are drawn`, s.flame && s.path);
    if (a[3]) check('the round shows on the soldier it hit', s.on && s.up > 0 && s.up < 10, s.up.toFixed(1));
    else check('the round shows on the ground', Math.abs(s.up) < 0.4, s.up.toFixed(2));
    await shot(a[3] ? 'soldier' : 'ground');
  }

  // ---- Recoil, the light of the flame, and blood on the wall behind ----
  const kicks = await ev(() => {
    const L = lead(),
      was = P(L.id).weapon,
      o = {};
    for (const gun of ['m4', 'rifle', 'shotgun']) {
      P(L.id).weapon = gun;
      go(80, false);
      Object.assign(L, { cd: 0, rel: 0, mag: 5 });
      V.ads = true;
      go(30, false);
      for (let i = 0; i < 200; i++) fieldCam(L, 1 / 60); // the view has come to rest over the shoulder
      const p0 = V.fpitch,
        y0 = V.fyaw;
      F.trigger = true;
      fieldTick(1 / 60);
      F.trigger = F.held = false;
      fieldCam(L, 1 / 60);
      const up_ = p0 - V.fpitch;
      lamps(0, 0);
      const lit = LU.uB.value.some((v, i) => v.w > 0 && LU.uC.value[i].x === FLASH[0]);
      __ls.draw();
      go(2, false);
      const body = kickOf(L, gun);
      for (let i = 0; i < 300; i++) {
        fieldTick(1 / 60);
        fieldCam(L, 1 / 60);
      }
      o[gun] = { up: up_, left: p0 - V.fpitch, yaw: Math.abs(wrap(V.fyaw - y0)), lit, body, r: recoilOf(gun) };
    }
    V.ads = false;
    P(L.id).weapon = was;
    go(80, false);
    return o;
  });
  const deg = v => (v * 57.3).toFixed(2) + ' degrees';
  check('a shot lifts the sights', kicks.m4.up > 0.004, deg(kicks.m4.up));
  check('a shotgun lifts them far more than an M4', kicks.shotgun.up > kicks.m4.up * 2, deg(kicks.shotgun.up));
  check('and a .30-06 more than an M4', kicks.rifle.up > kicks.m4.up * 1.5 && kicks.rifle.up < kicks.shotgun.up, deg(kicks.rifle.up));
  check(
    'part of it comes back by itself, and nothing is left to the side',
    Object.values(kicks).every(k => k.left > k.up * 0.3 && k.left < k.up * 0.5 && k.yaw < 0.002),
    Object.values(kicks)
      .map(k => deg(k.left))
      .join(', '),
  );
  check(
    'the body is thrown back harder by the shotgun',
    kicks.shotgun.body > kicks.m4.body * 2 && kicks.m4.body > 0.5,
    `${kicks.m4.body.toFixed(1)} and ${kicks.shotgun.body.toFixed(1)}`,
  );
  check(
    'the flame lights what is round it',
    Object.values(kicks).every(k => k.lit),
  );
  const stain = await ev(() => {
    const L = lead(),
      B = SOLIDS.filter(b => b.o && b.o.isObject3D && b.o.visible !== false && b.m !== 'car' && b.w > 8 && b.d > 8).sort((a, b) => dist(a, L) - dist(b, L))[0];
    if (!B) return null;
    scene.updateMatrixWorld(true);
    const n = FX.stains.length,
      from = new THREE.Vector3(B.x + B.w + B.d + 12, hAt(B.x, B.y) + 8, B.y),
      dir = new THREE.Vector3(-1, 0, 0);
    stainBehind(from, dir, 0, 1);
    const made = FX.stains.slice(n),
      far = new THREE.Vector3(B.x + 400, hAt(B.x, B.y) + 300, B.y);
    stainBehind(far, new THREE.Vector3(0, 1, 0), 0, 1);
    return { n: made.length, d: made[0] ? made[0].p.distanceTo(from) : -1, faces: made[0] ? made[0].n.dot(dir) : 1, none: FX.stains.length - n - made.length };
  });
  check(
    'a round that went through someone leaves blood on the wall behind',
    stain && stain.n > 0 && stain.faces < 0,
    stain ? `${stain.n}, ${stain.d.toFixed(1)} away` : 'no wall near',
  );
  check('and none where nothing is behind', stain && stain.none === 0);

  // ---- Guns ----
  const guns = await ev(() => {
    const L = [];
    for (const w in GUN_MAKE) for (const s of ['ar15', 'm4'].includes(w) ? ['pr1', 'holo', null] : [undefined]) L.push([w + (s ? '+' + s : ''), makeGun(w, s)]);
    return L.map(([w, g]) => [w, g.geometry.attributes.position.count / 3, g.muzzle, g.geometry.attributes.position.array.every(Number.isFinite)]);
  });
  check(
    'every weapon has a shape and an end to its barrel',
    guns.every(q => q[1] > 500 && q[1] < 6000 && q[2] > 0.4 && q[3]),
    guns.length + ' shapes',
  );

  // ---- Deaths ----
  const zones = ['head', 'heart', 'chest', 'belly', 'arm', 'leg', 'knife', 'blast', 'car', 'bled'];
  const falls = await ev(zones => {
    F.foes = [];
    F.bodies = [];
    const L = zones.map((z, i) => [z, foe(-60 + (i % 5) * 28, -50 - ((i / 5) | 0) * 40)]);
    go(3);
    const x0 = L.map(q => q[1].x),
      y0 = L.map(q => q[1].y);
    for (const [z, f] of L) {
      if (z !== 'bled') f.hitBy = { zone: z, a: 1, u: 0.05, h: 1.3, E: 1700, t: F.s, n: 1, d: 20, v: 30 };
      killFoe(f);
    }
    let high = 0;
    const tops = L.map(() => 0);
    for (let i = 0; i < 390; i++) {
      fieldTick(1 / 60);
      if (i % 30 === 0) {
        V.dt = 1 / 60;
        __ls.draw();
      }
      F.bodies.forEach((b, k) => {
        if (i % 30) fallOn(b.fall, b, 1 / 60);
        const P = b.fall.p;
        tops[k] = Math.max(tops[k], P.hl.y - hAt(P.hl.x, P.hl.z));
      });
    }
    return F.bodies.map((b, i) => {
      const P = b.fall.p,
        up_ = Object.values(P).map(v => v.y - hAt(v.x, v.z));
      return {
        z: zones[i],
        asleep: !!b.fall.asleep,
        high: Math.max(...up_),
        low: Math.min(...up_),
        far: Math.hypot(P.b.x - x0[i], P.b.z - y0[i]),
        top: tops[i],
        gun: b.fall.gun.m.y - hAt(b.fall.gun.m.x, b.fall.gun.m.z),
        fell: b.g ? 1 : 0,
      };
    });
  }, zones);
  await shot('fallen');
  for (const f of falls) {
    const thrown = f.z === 'blast' || f.z === 'car';
    check(`${f.z}: lies still on the ground`, f.asleep && f.high < 3.6 && f.low > -0.4, `${f.low.toFixed(1)} to ${f.high.toFixed(1)}`);
    check(
      `${f.z}: near where they stood, and not thrown up`,
      f.far < (thrown ? 45 : 7) && f.top < (thrown ? 14 : 6.5), // a round pushes nobody over: they drop where they stand
      `${f.far.toFixed(1)} away, hips up to ${f.top.toFixed(1)}`,
    );
    check(`${f.z}: the gun is on the ground`, f.gun < 1.5, f.gun.toFixed(2));
  }
  // figures are shared: whoever gets one that lay on the ground stands as before
  const stands = await ev(() => {
    F.bodies = [];
    F.foes = [];
    const f = foe(0, -40);
    go(3);
    const by = f.fig.bones;
    return { fell: !!f.fig.fell, head: f.fig.localToWorld(new THREE.Vector3()).y - footAt(f), up: by.head.getWorldPosition(new THREE.Vector3()).y - footAt(f) };
  });
  check('someone else can stand in the same figure', !stands.fell && Math.abs(stands.head) < 0.6 && stands.up > 6.5, JSON.stringify(stands));
  // down, then helped up
  const up = await ev(() => {
    const m = F.men.find(q => q !== lead());
    const head = () => {
      __ls.draw();
      return m.fig ? m.fig.bones.head.getWorldPosition(new THREE.Vector3()).y - footAt(m) : 9;
    };
    m.down = 60;
    m.hp = 30;
    V.dt = 1 / 60;
    const g0 = (__ls.draw(), m.fall);
    for (let i = 0; i < 300; i++) fallOn(m.fall, m, 1 / 60);
    const low = m.fall.p.hd.y - footAt(m);
    m.down = 0;
    m.hp = 100;
    for (let i = 0; i < 80; i++) {
      V.dt = 1 / 60;
      if (i % 8 === 0) V.dt = 8 / 60;
      if (i % 8 === 0) __ls.draw();
    }
    return { had: !!g0, low, high: head(), left: !!m.fall };
  });
  check(
    'someone who is down lies there, and gets up when helped',
    up.had && up.low < 3 && !up.left && up.high > 5,
    `${up.low.toFixed(1)} then ${up.high.toFixed(1)}`,
  );

  // ---- It is only a picture ----
  const same = await ev(() => {
    F.foes = [foe(0, -40)];
    F.foes[0].hitBy = { zone: 'chest', a: 1, E: 1700, t: F.s, u: 0, h: 1.3 };
    killFoe(F.foes[0]);
    lead().mag = 30;
    lead().cd = 0;
    F.trigger = true;
    fieldTick(1 / 60);
    F.trigger = false;
    const r = G.rs;
    for (let i = 0; i < 20; i++) {
      V.dt = 1 / 60;
      __ls.draw();
    }
    return r === G.rs;
  });
  check('drawing it all draws no luck from the game', same);
  check('no errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
