// How people move, in the real page: feet that stay put, knees that reach, weight, hands on their tools, cloth.
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
(async () => {
  const srv = http
    .createServer((q, r) => {
      const f = path.join(root, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]);
      if (!fs.existsSync(f)) {
        r.writeHead(404);
        return r.end();
      }
      r.writeHead(200, { 'content-type': T[path.extname(f)] });
      r.end(fs.readFileSync(f));
    })
    .listen(0);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
    errs = [];
  let bad = 0;
  const check = (name, ok, more = '') => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, more);
  };
  const open = async more => {
    const p = await b.newPage({ viewport: { width: 900, height: 600 } });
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
    await p.goto('http://localhost:' + srv.address().port + '/' + more);
    await p.waitForFunction(() => window.__ls && typeof FG !== 'undefined' && FG && lateModels === null, null, { timeout: 90000 });
    await p.click('#tn');
    await p.evaluate(() => {
      FIELD.anyTime = true;
      group(['EMILY', 'BRAD', 'DEREK'].map(teamOf));
      pickTeams([G.teams[0].id]);
      G.t = 11 * 60;
    });
    await p.keyboard.press('v');
    await p.evaluate(() => {
      __ls.draw();
      // one person walking on their own, on a piece of open hillside. go() gives where the ankles were, picture by picture
      const v = new THREE.Vector3(),
        ankle = (g, q) => g.bones['foot_' + q].getWorldPosition(v).clone();
      window.walker = (m, secs, step, look, draw) => {
        for (let i = 0; i < secs * 60; i++) {
          step(m, i / 60, 1 / 60);
          peopleN = 0;
          F.s += 1 / 60;
          drapesStart();
          cam3.position.set(m.x, 0, m.y + 20);
          const g = (draw || ((q, dt) => putPerson('volunteer', 'none', q, dt, { who: 'volnone2', ruck: false })))(m, 1 / 60);
          g.updateMatrixWorld(true);
          drapesEnd(1 / 60);
          look(g, i / 60, ankle(g, 'r'), ankle(g, 'l'));
        }
      };
      window.ahead =
        (sp, dir = 0) =>
        (m, t, dt) => {
          m.v = sp;
          m.dir = dir;
          m.x += Math.sin(dir) * sp * dt;
          m.y += Math.cos(dir) * sp * dt;
        };
      // open ground: far from walls and water, one spot nearly flat and one steep
      const S = [];
      for (let x = 1200; x < 4200; x += 90)
        for (let y = 1200; y < 4200; y += 90) {
          if (inWall(x, y, 40) || riverD(x, y) < 160 || roadD(x, y) < 60 || floorAt({ x, y }) || onPlanks(x, y)) continue;
          S.push({ x, y, up: (hAt(x, y + 40) - hAt(x, y)) / 40 });
        }
      S.sort((a, b) => Math.abs(a.up) - Math.abs(b.up));
      window.level = S[0];
      window.steep = S.filter(q => Math.abs(q.up) < 0.5).pop();
    });
    return p;
  };
  const p = await open(''),
    ev = (f, a) => p.evaluate(f, a);
  check('recorded motion is used', await ev(() => GAIT.on && !!ROWS && Object.keys(CLIP).length > 14));

  for (const [name, sp] of [
    ['a stroll', 6],
    ['the usual pace', 15.5],
    ['a run', 23],
  ]) {
    const r = await ev(sp => {
      const m = { x: level.x, y: level.y, h: 0 },
        A = [];
      walker(m, 3, ahead(sp), (g, t, R, L) => t > 1 && A.push([bodyOf(m).feet.map(f => f.on), [R, L], hAt(m.x, m.y)]));
      let slide = 0,
        n = 0,
        steps = 0;
      for (let i = 1; i < A.length; i++)
        for (const k of [0, 1])
          if (A[i][0][k] && A[i - 1][0][k]) {
            slide = Math.max(slide, Math.hypot(A[i][1][k].x - A[i - 1][1][k].x, A[i][1][k].z - A[i - 1][1][k].z));
            n++;
          } else if (A[i][0][k]) steps++;
      return { slide: slide / LIFE, down: n / A.length, steps };
    }, sp);
    check(
      `${name}: a planted foot does not slide`,
      r.slide < 0.012 && r.down > 0.3 && r.steps >= 3,
      `${(r.slide * 1000).toFixed(1)} mm in a picture, ${r.steps} steps in 2 s`,
    );
  }

  // the chest of someone with free hands, at the pace the player usually moves
  const rock = await ev(() => {
    const m = { x: level.x, y: level.y, h: 0 },
      up = new THREE.Vector3(),
      q = new THREE.Quaternion(),
      gi = new THREE.Quaternion(),
      A = [];
    walker(m, 3, ahead(15.8), (g, t) => {
      if (t < 1) return;
      g.getWorldQuaternion(gi).invert();
      g.top.getWorldQuaternion(q);
      up.set(0, 1, 0).applyQuaternion(q).applyQuaternion(gi);
      A.push(Math.acos(Math.min(1, up.y)));
    });
    return Math.max(...A);
  });
  check('at a jog the chest stays near upright', rock < 0.16 && rock > 0.02, ((rock * 180) / Math.PI).toFixed(1) + ' degrees at most');
  const hill = await ev(() => {
    const m = { x: steep.x, y: steep.y, h: 0 },
      A = [];
    walker(
      m,
      4,
      (q, t, dt) => ahead(t < 1.5 ? 8 : 0)(q, t, dt),
      (g, t, R, L) => t > 3 && A.push(...[R, L].map(q => (q.y - hAt(q.x, q.z)) / LIFE)),
    );
    return [steep.up, Math.min(...A), Math.max(...A)];
  });
  check(
    'standing on a slope both feet reach the ground and neither sinks in',
    hill[1] > 0.05 && hill[2] < 0.19,
    hill.map(x => x.toFixed(2)).join(' ') + ' (slope, ankles in m)',
  );

  const turn = await ev(() => {
    const m = { x: level.x, y: level.y, h: 0, v: 0 };
    let air = 0,
      both = 0;
    walker(
      m,
      3,
      (q, t) => (q.h = Math.min(2.4, t * 2)),
      () => {
        const f = bodyOf(m).feet.map(q => q.step > 0);
        if (f[0] || f[1]) air++;
        if (f[0] && f[1] && bodyOf(m).feet.every(q => q.step > 0.1 && q.step < 0.75)) both++;
      },
    );
    return { air, both, left: Math.max(...bodyOf(m).feet.map(f => Math.abs(wrap(m.h - f.a)))) };
  });
  check('turning on the spot they step round, one foot at a time', turn.air > 20 && !turn.both && turn.left < 0.7, JSON.stringify(turn));

  const lean = await ev(() => {
    const m = { x: level.x, y: level.y, h: 0 },
      A = {};
    walker(
      m,
      3,
      (q, t, dt) => ahead(t > 0.5 && t < 2 ? 15.5 : 0)(q, t, dt),
      (g, t) => {
        const k = t < 0.5 ? 'still' : t < 1 ? 'off' : t < 2 ? 'steady' : 'stop';
        (A[k] = A[k] || []).push(bodyOf(m).ly);
      },
    );
    return [Math.max(...A.off), A.steady[50], Math.min(...A.stop), Math.abs(A.stop.pop())];
  });
  check(
    'they lean into a start, back at a stop, and come to rest',
    lean[0] > 0.08 && lean[2] < -0.08 && lean[3] < 0.03 && Math.abs(lean[1]) < 0.05,
    lean.map(x => x.toFixed(2)).join(' '),
  );

  const jump = await ev(() => {
    // every change at once, and nothing may jump
    const m = { x: level.x, y: level.y, h: 0 };
    let last = null,
      most = 0;
    const v = new THREE.Vector3();
    walker(
      m,
      9,
      (q, t, dt) => {
        const k = Math.floor(t * 1.5) % 6;
        q.low = k === 4 || k === 5;
        ahead([0, 15.5, 6, 23, 7, 0][k], k === 2 ? 1.2 : 0)(q, t, dt);
      },
      (g, t) => {
        const now = ['hand_r', 'foot_r', 'foot_l', 'head', 'shin_l'].map(b => g.worldToLocal(g.bones[b].getWorldPosition(v)).clone());
        if (last) now.forEach((q, i) => (most = Math.max(most, q.distanceTo(last[i]) / 10)));
        last = now;
      },
    );
    return most;
  });
  check('nothing jumps from one picture to the next', jump < 0.32, jump.toFixed(2) + ' m at most, seen from the body, while running and stopping');

  const hold = await ev(() => {
    const m = { x: level.x, y: level.y, h: 0, v: 0, job: 'hoe', path: [], seed: 1 },
      v = new THREE.Vector3(),
      a = new THREE.Vector3(),
      A = [];
    walker(
      m,
      3,
      () => {},
      (g, t) => {
        if (t < 1.5) return;
        const o = g.tools.hoe;
        o.updateMatrixWorld(true);
        for (const s of ['r', 'l']) {
          o.worldToLocal(g.bones['hand_' + s].localToWorld(v.set(0, 0.075, 0)));
          A.push(Math.hypot(v.x, v.z) / 10);
        }
      },
      (q, dt) => {
        LIVES.s += dt;
        const w = workOf(q, dt),
          g = putPerson('volunteer', 'none', q, dt, { who: 'volnone', ruck: false, work: w });
        atWork(g, w, q, dt);
        return g;
      },
    );
    return Math.max(...A);
  });
  check('both hands stay on the handle', hold < 0.1, (hold * 100).toFixed(1) + ' cm off at most');

  const cloth = await ev(() => {
    const m = { x: level.x, y: level.y, h: 0 };
    let worst = [],
      swing = 0,
      inside = 0,
      n = 0;
    const rest = {};
    walker(
      m,
      4,
      (q, t, dt) => ahead(t > 0.8 && t < 2.5 ? 17 : 0)(q, t, dt),
      (g, t) => {
        const c = DRAPES.get(m).nets[0];
        for (let i = 0; i < c.a.length; i++) {
          if (c.s[i] < 0.9) continue;
          const d = Math.hypot(...[0, 1, 2].map(e => c.p[c.a[i] * 3 + e] - c.p[c.b[i] * 3 + e]));
          worst.push(d / c.l[i]);
        }
        const hem = (c.rows - 1) * c.cols + 7, // the middle of the back
          z = m.y - c.p[hem * 3 + 2];
        if (t < 0.8) rest.z = z;
        else swing = Math.max(swing, z - rest.z);
        for (const [A, B, ra] of limbsOf(g).slice(0, 2))
          for (let i = c.cols; i < c.n; i++) {
            n++;
            const q = new THREE.Vector3().fromArray(c.p, i * 3),
              l = new THREE.Line3(A, B),
              w = l.closestPointToPoint(q, true, new THREE.Vector3());
            if (q.distanceTo(w) < ra * 0.6) inside++;
          }
      },
    );
    worst.sort((a, b) => a - b);
    return { worst: worst[worst.length - 1], swing: swing / LIFE, inside: inside / n };
  });
  check('a coat swings, does not stretch, and stays outside the legs', cloth.worst < 1.45 && cloth.swing > 0.12 && cloth.inside < 0.01, JSON.stringify(cloth));

  const back = await ev(() => {
    // seen, then out of sight while they walk on, then seen again kneeling
    const m = { x: level.x, y: level.y, h: 0, v: 0 },
      draw = () => {
        peopleN = 0;
        drapesStart();
        putPerson('volunteer', 'none', m, 1 / 60, { ruck: false });
        drapesEnd(1 / 60);
      };
    draw();
    F.s += 2;
    Object.assign(m, { x: m.x + 14, h: 2, low: true });
    draw();
    return Math.max(...LIVING.get(m).feet.map(f => Math.hypot(f.x - m.x, f.y - m.y))) / LIFE;
  });
  check('someone who comes back into view has their feet under them', back < 0.6, back.toFixed(2) + ' m from the body');

  const cost = await ev(() => {
    const M = [0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ x: level.x + i * 6, y: level.y, h: 0, v: 6, dir: 0 })),
      run = who => {
        const t = performance.now();
        for (let k = 0; k < 90; k++) {
          peopleN = 0;
          drapesStart();
          for (const m of M) {
            m.y += 0.1;
            cam3.position.set(m.x, 0, m.y);
            putPerson('volunteer', 'none', m, 1 / 60, { who, ruck: false });
          }
        }
        return (performance.now() - t) / 90 / M.length;
      };
    run('volnone2');
    const all = run('volnone2'),
      on = GARB.volnone2;
    delete GARB.volnone2;
    const bare = run('volnone2');
    GARB.volnone2 = on;
    return [bare, all - bare];
  });
  check('it costs little', cost[0] < 0.35 && cost[1] < 1.2, `${cost[0].toFixed(2)} ms a person, and ${cost[1].toFixed(2)} for a long coat and scarf`);

  const old = await ev(() => {
    const m = { x: level.x, y: level.y, h: 0, v: 6 };
    G.t += 1;
    const s = JSON.stringify(G);
    walker(m, 1, ahead(6), () => {});
    return s === JSON.stringify(G) && !('feet' in m);
  });
  check('the game itself is not touched', old);

  // the same without the models, drawn in code
  const q = await open('?plain');
  check(
    'and people drawn in code still walk',
    await q.evaluate(() => {
      const m = { x: level.x, y: level.y, h: 0 };
      let most = 0;
      for (let i = 0; i < 60; i++) {
        ahead(6)(m, 0, 1 / 60);
        peopleN = 0;
        most = Math.max(most, Math.abs(putPerson('volunteer', 'none', m, 1 / 60, { ruck: false }).L.rotation.x));
      }
      return !GAIT.on && most > 0.15;
    }),
  );
  check('no errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  srv.close();
  console.log(bad ? bad + ' failed' : 'all good');
  process.exit(bad ? 1 : 0);
})();
