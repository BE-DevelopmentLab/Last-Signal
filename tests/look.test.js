// Saves views of the valley from the map and on foot, with what each costs to draw. node look.test.js <folder> <scene,scene>
// WEATHER=storm (or rain, snow, white, fog, cloudy, cold) in front shows them in that weather
const { chromium, three, crane } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/look';
fs.mkdirSync(out, { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const errs = [];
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
    p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => {
    if (/error|warn/.test(m.type()) && !/ERR_|Failed to load|GL Driver|GPU stall/.test(m.text())) errs.push(m.text().slice(0, 700));
  });
  await p.route('**/*', r => {
    const u = r.request().url();
    if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'text/javascript' });
    if (u.startsWith('http://localhost') || u.startsWith('blob:')) return r.continue();
    return r.abort();
  });
  await p.addInitScript(`window.__still=true;window.__why=${process.env.WHY || 0}`);
  await p.goto('http://localhost:' + srv.address().port + '/' + (process.env.WEATHER ? '?weather=' + process.env.WEATHER : ''));
  await p
    .waitForFunction(() => window.__ls && typeof FG !== 'undefined' && FG, null, { timeout: 20000 })
    .catch(e => {
      console.log(errs);
      throw e;
    });
  const ev = f => p.evaluate(f);
  const shot = async n => {
    await ev(() => {
      __ls.draw();
      if (UI.field) {
        V.fx3 = 9e4;
        __ls.draw();
        fieldHud();
      }
      __ls.drawTop();
      __ls.drawLog();
      document.getElementById('toast').textContent = '';
    });
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 90 });
  };
  const p2 = () =>
    ev(() => {
      for (let i = 0; i < 4; i++) {
        __ls.draw();
        fieldTick(1 / 60);
      }
    });
  // each: name, set-up
  const SC = {
    map: () => ev(() => {}),
    'map-mid': () =>
      ev(() => {
        V.D = 1480;
        V.pitch = 0.62;
      }),
    'map-far': () =>
      ev(() => {
        V.D = 5200;
        V.pitch = 0.82;
      }),
    'map-low': () =>
      ev(() => {
        V.D = 2600;
        V.pitch = 0.45;
        V.ty += 800;
        V.tx += 900;
      }),
    // as the player sees it, from behind the shoulder
    'view-camp': () =>
      ev(() => {
        go(G.camp.x + 60, G.camp.y + 60);
        V.fyaw = -0.8;
      }),
    'view-town': () =>
      ev(() => {
        go(PLACE.FLAGPOND.x + 100, PLACE.FLAGPOND.y + 60);
        V.fyaw = -1;
      }),
    'view-far': () =>
      ev(() => {
        go(PLACE.LOOKOUT.x + 20, PLACE.LOOKOUT.y);
        V.fyaw = 0;
        V.glass = true;
        V.zg = 12;
      }),
    // the rest from above
    'foot-camp': () =>
      ev(() => {
        go(G.camp.x + 2, G.camp.y + 20);
      }),
    'foot-woods': () =>
      ev(() => {
        go(G.camp.x - 105, G.camp.y + 70);
      }),
    'foot-tilt': () =>
      ev(() => {
        go(G.camp.x - 105, G.camp.y + 70);
        V.fpitch = 0.5;
        V.fD = 170;
      }),
    'camp-low': () =>
      ev(() => {
        go(G.camp.x - 22, G.camp.y + 20);
        V.fpitch = 0.62;
        V.fD = 120;
      }),
    flagpond: () =>
      ev(() => {
        const q = PLACE.FLAGPOND;
        go(q.x + 45, q.y + 75);
        V.fpitch = 0.6;
        V.fD = 190;
      }),
    'flagpond-close': () =>
      ev(() => {
        const q = PLACE.FLAGPOND;
        go(q.x - 30, q.y + 45);
      }),
    truckstop: () =>
      ev(() => {
        go(LOTS[1].x - 20, LOTS[1].y + 30);
        V.fpitch = 0.6;
        V.fD = 230;
      }),
    gap: () =>
      ev(() => {
        go(PLACE.GAP.x - 30, PLACE.GAP.y + 40);
        V.fpitch = 0.5;
        V.fD = 190;
      }),
    overlook: () =>
      ev(() => {
        go(LOTS[0].x, LOTS[0].y + 25);
        V.fpitch = 0.4;
        V.fD = 190;
      }),
    ledge: () =>
      ev(() => {
        go(PLACE.LOOKOUT.x, PLACE.LOOKOUT.y + 6);
        V.fpitch = 0.75;
        V.fD = 110;
      }),
    store: () =>
      ev(() => {
        go(PLACE.STORE.x + 20, PLACE.STORE.y + 40);
        V.fpitch = 0.55;
        V.fD = 170;
      }),
    church: () =>
      ev(() => {
        go(PLACE.FLAGPOND.x + 10, PLACE.FLAGPOND.y + 45);
        V.fpitch = 0.5;
        V.fD = 190;
      }),
    interstate: () =>
      ev(() => {
        go(ROADS[1][20].x + 30, ROADS[1][20].y + 20);
        V.fpitch = 0.45;
        V.fD = 190;
      }),
    shelter: () =>
      ev(() => {
        go(BUILT[BUILT.length - 1].x + 30, BUILT[BUILT.length - 1].y + 40);
        V.fpitch = 0.6;
        V.fD = 130;
      }),
    ricebend: () =>
      ev(() => {
        go(PLACE.RICEBEND.x + 80, PLACE.RICEBEND.y + 40);
        V.fpitch = 0.55;
        V.fD = 200;
      }),
    farm: () =>
      ev(() => {
        const q = PLACE.FARM;
        go(q.x + 20, q.y + 70);
        V.fpitch = 0.55;
        V.fD = 150;
      }),
    school: () =>
      ev(() => {
        const q = PLACE.SCHOOL;
        go(q.x + 10, q.y + 60);
        V.fpitch = 0.55;
        V.fD = 150;
      }),
    station: () =>
      ev(() => {
        const q = PLACE.STATION;
        go(q.x + 10, q.y + 50);
        V.fpitch = 0.6;
        V.fD = 130;
      }),
    bridge: () =>
      ev(() => {
        const q = PLACE.BRIDGE;
        go(q.x - 10, q.y + 40);
        V.fpitch = 0.5;
        V.fD = 190;
      }),
    road: () =>
      ev(() => {
        const q = ROADS[0][30];
        go(q.x + 4, q.y);
        V.fpitch = 0.45;
        V.fD = 130;
      }),
    convoy: () =>
      ev(() => {
        const q = PLACE.CONVOY;
        go(q.x, q.y + 40);
        V.fpitch = 0.6;
        V.fD = 150;
      }),
    tower: () =>
      ev(() => {
        const q = PLACE.TOWER;
        go(q.x, q.y + 50);
        V.fpitch = 0.4;
        V.fD = 150;
      }),
    sawmill: () =>
      ev(() => {
        const q = PLACE.SAWMILL;
        go(q.x, q.y + 70);
        V.fpitch = 0.55;
        V.fD = 170;
      }),
    post: () =>
      ev(() => {
        const q = G.posts[0];
        G.known.posts = [q];
        go(q.x, q.y + 60);
        V.fpitch = 0.5;
        V.fD = 150;
      }),
    recon: () =>
      ev(() => {
        const q = PLACE.RICEBEND;
        go(q.x + 60, q.y + 260);
        V.fpitch = 0.45;
        V.fD = 430;
      }),
    night: () =>
      ev(() => {
        G.t = 22 * 60;
        go(G.camp.x + 2, G.camp.y + 22);
        F.lamp = true;
      }),
    'night-town': () =>
      ev(() => {
        G.t = 22 * 60;
        const q = PLACE.FLAGPOND;
        go(q.x + 45, q.y + 75);
        F.lamp = true;
        V.fpitch = 0.6;
        V.fD = 150;
      }),
  };
  const want = (process.argv[3] || 'map,map-far,foot-camp,foot-woods,foot-tilt,view-camp,view-town,view-far,flagpond,farm,road,night').split(',');
  await p.click('#tn');
  await ev(() => {
    G.t = 10 * 60;
    for (const q of G.patrols) {
      q.x = 60;
      q.y = 60;
      q.path = [];
      q.mode = 'rest';
      q.until = 1e9;
    }
    window.go = (x, y) => {
      if (!UI.field) {
        group(['BRAD', 'EMILY', 'AMANDA'].map(teamOf));
        V.yaw = 0.5;
        goWith(G.teams.find(t => t.people.length === 3));
      }
      F.men.forEach((m, i) => {
        m.x = x + i * 9;
        m.y = y - i * 6;
      });
      const t = UI.field;
      t.x = x;
      t.y = y;
      F.cell = '';
      F.who = 'brad';
      V.fx3 = x;
      V.fy3 = y;
    };
  });
  for (const n of want) {
    await ev(() => {
      window.cam0 = window.cam0 || fieldCam;
      window.fieldCam = cam0;
      Object.assign(V, { fpitch: FIELD.pitch, fD: FIELD.dist, glass: false });
    });
    await SC[n]();
    if (!/^(map|view)/.test(n)) {
      await p.evaluate(crane);
      await ev(() => {
        if (V.fD === FIELD.dist) Object.assign(V, { fD: 95, fpitch: 0.62 });
      });
    }
    if (!n.startsWith('map')) await p2();
    const t = Date.now();
    await shot(n);
    const i = await ev(() => {
      ren.info.autoReset = false;
      ren.info.reset();
      const t = performance.now();
      __ls.draw();
      const c = performance.now() - t;
      const r = [ren.info.render.calls, ren.info.render.triangles, Math.round(c)];
      ren.info.autoReset = true;
      if (window.__why) {
        const by = {};
        const o0 = ren.renderBufferDirect;
        ren.renderBufferDirect = function (cam, sc, g, m, o, gr) {
          const t = ((g.index ? g.index.count : g.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1),
            k =
              (sc === null || m.isMeshDepthMaterial ? 'shadow ' : '') +
              (o.parent === LAND.farGrp
                ? 'far'
                : o.isInstancedMesh
                  ? 'inst ' + g.attributes.position.count
                  : o === ground
                    ? 'ground'
                    : FG.children.includes(o.parent) || (o.parent && FG.children.includes(o.parent.parent))
                      ? 'people'
                      : 'solid');
          by[k] = by[k] || [0, 0];
          by[k][0] += t;
          by[k][1]++;
          return o0.apply(this, arguments);
        };
        __ls.draw();
        ren.renderBufferDirect = o0;
        r.push(by);
      }
      return r;
    });
    console.log(n, 'calls', i[0], 'triangles', i[1], 'script ms', i[2], i[3] || '');
  }
  console.log('errors', [...new Set(errs)]);
  await b.close();
  srv.close();
  process.exit(errs.length ? 1 : 0);
})().catch(e => {
  console.log('FAIL', e.message, errs.slice(0, 6));
  process.exit(1);
});
