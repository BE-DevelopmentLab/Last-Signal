// Rain, fog and a cold night in the real page, and what they cost to draw: node weather-page.test.js <folder>
const { chromium, three } = require('./env.js'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '../game'),
  out = process.argv[2] || '/tmp/weather';
fs.mkdirSync(out, { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
(async () => {
  const srv = http
    .createServer((q, r) => {
      const u = q.url.split('?')[0],
        f = path.join(root, u === '/' ? 'index.html' : u);
      if (!fs.existsSync(f)) {
        r.writeHead(404);
        return r.end();
      }
      r.writeHead(200, { 'content-type': T[path.extname(f)] });
      r.end(fs.readFileSync(f));
    })
    .listen(0);
  const b = await chromium.launch({
      args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
    }),
    p = await b.newPage({ viewport: { width: 1366, height: 768 } }),
    errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => {
    if (/error|warn/.test(m.type()) && !/ERR_|Failed to load|GL Driver|GPU stall/.test(m.text())) errs.push(m.text().slice(0, 500));
  });
  await p.route('**/*', r => {
    const u = r.request().url();
    if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'text/javascript' });
    if (u.startsWith('http://localhost') || u.startsWith('blob:')) return r.continue();
    return r.abort();
  });
  await p.addInitScript(() => (window.__still = true));
  await p.goto('http://localhost:' + srv.address().port + '/?weather=storm');
  await p.waitForFunction(() => window.__ls && typeof FG !== 'undefined' && FG);
  const ev = (f, a) => p.evaluate(f, a);
  let bad = 0;
  const check = (name, ok, note = '') => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, note);
  };
  const shot = async n => {
    await ev(() => {
      __ls.draw();
      __ls.drawTop();
      __ls.drawLog();
      __ls.drawLeft(true);
      if (UI.field) fieldHud();
      document.getElementById('toast').textContent = '';
    });
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 88 });
  };
  await p.click('#tn');
  check('the address picks the weather', await ev(() => WX.force === 'storm' && weather().rain === 1));
  await ev(() => {
    __ls.UI.speed = 0;
    for (const x of G.patrols) Object.assign(x, { out: 1e9, x: -9000, y: -9000 });
    G.t = 1440 + 10 * 60;
    window.sky = k => {
      WX.force = k;
      WX.key = '';
    };
    // what the picture costs: draw calls, triangles
    window.cost = () => {
      ren.info.autoReset = false;
      ren.info.reset();
      __ls.draw();
      const r = [ren.info.render.calls, ren.info.render.triangles];
      ren.info.autoReset = true;
      return r;
    };
  });
  await shot('1-rain-on-the-map');
  check('the clock tells the weather', /heavy rain/.test(await p.textContent('#clock')), await p.textContent('#clock'));
  check('it rains on the map', await ev(() => SKYV.rain.visible && !SKYV.sea.visible));
  await ev(() => sky('fog'));
  await ev(() => Object.assign(V, { D: 4200, pitch: 0.7 }));
  await shot('2-fog-in-the-valley');
  check('fog lies in the valley', await ev(() => !SKYV.rain.visible && SKYV.sea.visible));
  // the sky ahead, in the panel of the cabin
  await ev(() => {
    sky(null);
    UI.camp = true;
    __ls.drawLeft(true);
  });
  const said = await ev(() => skyAhead());
  check('somebody reads the sky', said.length > 10 && (await p.textContent('#left')).includes(said), said);
  await ev(() => (UI.camp = false));

  // on foot
  await ev(() => {
    const t = teamOf('BRAD'),
      q = PLACE.FLAGPOND;
    FIELD.anyTime = true; // no radio needed
    window.stand = (x, y) => {
      Object.assign(t, { x, y });
      goWith(t);
      Object.assign(lead(), { x, y });
      F.cell = '';
      V.fx3 = 9e4;
      for (let i = 0; i < 5; i++) {
        fieldTick(1 / 60);
        __ls.draw();
      }
    };
    sky('clear');
    stand(q.x + 10, q.y + 130);
    V.fyaw = -0.4;
    V.fx3 = 9e4;
    __ls.draw();
  });
  const far = () => ev(() => (__ls.draw(), scene.fog.far)),
    seen = () => ev(() => (fieldHud(), +/about (\d+) m/.exec(document.getElementById('fseen').textContent)[1]));
  const clear = { far: await far(), seen: await seen(), cost: await ev(() => cost()) };
  await shot('3-clear');
  await ev(() => sky('storm'));
  const storm = { far: await far(), seen: await seen(), cost: await ev(() => cost()) };
  await shot('4-heavy-rain');
  await ev(() => sky('fog'));
  const fog = { far: await far(), seen: await seen(), cost: await ev(() => cost()) };
  await shot('5-fog');
  check('soldiers see less in rain, and less still in fog', storm.seen < clear.seen && fog.seen < storm.seen, `${clear.seen}, ${storm.seen}, ${fog.seen} m`);
  check('and so do you', storm.far < clear.far && fog.far < storm.far && fog.far > 200, [clear, storm, fog].map(o => Math.round(o.far)).join(', '));
  check('rain is one thing more to draw', storm.cost[0] <= clear.cost[0] + 2 && storm.cost[1] < clear.cost[1] + 20000, `${clear.cost} and ${storm.cost}`);
  check('fog is hardly any work', fog.cost[1] < clear.cost[1] + 20000, `${fog.cost}`);
  check('drops stay where they are when time does', await ev(() => [wetU.wetFell.value.x, wetU.wetFell.value.y].every(Number.isFinite)));
  // snow: on the map, on foot, underfoot
  await ev(() => sky('white'));
  const white = await ev(() => cost());
  await shot('9-snow-that-lies');
  check('snow that lies is nothing more to draw', white[0] <= clear.cost[0] + 2 && white[1] < clear.cost[1] + 20000, `${white}`);
  check('and nothing falls then', await ev(() => !SKYV.rain.visible && LU.uSnow.value.x > 0.8));
  const trail = await ev(() => {
    const L = lead(),
      at = { x: L.x, y: L.y };
    F.keys = F.keys || {};
    for (let i = 0; i < 240; i++) {
      // a straight line across open ground, as if someone held the key
      L.x = at.x + i * 0.2;
      L.v = 12;
      L.dir = L.h = Math.PI / 2;
      L.figN = FX.n;
      L.ph = i * 0.2;
      F.s += 1 / 60;
      bootPrints(true, weather());
    }
    __ls.draw();
    const P_ = SKYV.prints,
      n = P_.count;
    Object.assign(L, at);
    return { n, seen: P_.visible, sides: new Set(P_.list.map(q => Math.sign(q.y - at.y))).size };
  });
  check('people leave prints, left and right', trail.n > 8 && trail.seen && trail.sides === 2, JSON.stringify(trail));
  await shot('10-prints');
  const furrow = await ev(() => {
    const L = lead(),
      b = { x: L.x + 5, y: L.y + 4 },
      n = SKYV.prints.list.length;
    F.drag = { who: L.id, b };
    for (let i = 0; i < 60; i++) {
      b.x += 0.3;
      bootPrints(true, weather());
    }
    F.drag = null;
    return [SKYV.prints.list.length - n, SKYV.prints.list.filter(q => q.drag).length];
  });
  check('a body dragged along leaves a furrow', furrow[0] === furrow[1] && furrow[0] > 9 && furrow[0] < 16, furrow.join());
  await ev(() => sky('snow'));
  await shot('11-snow-falling');
  check('it snows', await ev(() => SKYV.rain.visible && wetU.wetFlake.value === 1));
  check(
    'new snow fills the prints',
    await ev(() => {
      F.s += 300;
      __ls.draw();
      return SKYV.prints.count === 0;
    }),
  );
  await ev(() => {
    sky('clear');
    __ls.draw();
  });
  check('without snow there are none', await ev(() => !SKYV.prints.visible && LU.uSnow.value.y === 0));
  // how long a picture takes. This computer draws without a graphics card, so only the difference says something
  const ms = await ev(() => {
    const px = new Uint8Array(4),
      gl = ren.getContext(),
      one = () => {
        const t = performance.now();
        __ls.draw();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return performance.now() - t;
      },
      T = { clear: [], storm: [], fog: [], snow: [], white: [] };
    for (let i = 0; i < 7; i++)
      for (const k in T) {
        sky(k);
        T[k].push(one());
      }
    return Object.fromEntries(Object.entries(T).map(([k, L]) => [k, Math.round(L.sort((a, b) => a - b)[3])]));
  });
  check(
    'weather does not slow the picture down',
    ms.storm < ms.clear * 1.25 && ms.fog < ms.clear * 1.25 && ms.snow < ms.clear * 1.25 && ms.white < ms.clear * 1.25,
    JSON.stringify(ms),
  );
  await ev(() => {
    G.t = 1440 + 22 * 60;
    sky('storm');
  });
  await shot('6-rain-at-night');
  // indoors
  await ev(() => {
    G.t = 1440 + 10 * 60;
    leaveField(' ');
    const q = cabinSpot([0, 0]);
    stand(q.x, q.y);
    __ls.draw();
  });
  check('it does not rain in the cabin', await ev(() => !!houseAt(lead()) && wetU.wetTurn.value.w === 1));
  await shot('7-indoors');
  check(
    'nor does snow lie in there',
    await ev(() => {
      sky('white');
      __ls.draw();
      const r = LU.uTurn.value.w === 1 && LU.uRoom.value.z > 1 && wetU.wetTurn.value.w === 1;
      return r;
    }),
  );
  await shot('12-indoors-in-snow');
  // from a ridge above the fog
  await ev(() => {
    leaveField(' ');
    sky('fog');
    stand(PLACE.LOOKOUT.x, PLACE.LOOKOUT.y);
    V.fyaw = 0.6;
    V.fx3 = 9e4;
  });
  check('a ridge stands out of the fog', await ev(() => (__ls.draw(), SKYV.sea.visible && scene.fog.far > 1500)));
  await shot('8-above-the-fog');
  // cold
  await ev(() => {
    P('brad').cold = 90;
    __ls.draw();
  });
  check('the cold shows', /Freezing/.test(await ev(() => (fieldHud(), document.getElementById('fseen').textContent))));
  // the story has weather of its own
  await ev(() => {
    leaveField(' ');
    sky('storm');
    G.wx = 'fair';
    __ls.draw();
  });
  check('the story stays dry', await ev(() => !SKYV.rain.visible));
  // sound
  const loud = await ev(() => {
    delete G.wx;
    WX.key = '';
    UI.sound = 1;
    if (!AC) AC = new AudioContext();
    for (let i = 0; i < 40; i++) hear(0.1);
    return DESK.loops.rain && DESK.loops.rain.vol;
  });
  check('the rain is heard', loud > 0.05, loud);
  check('no errors', !errs.length, [...new Set(errs)].join(' | '));
  await b.close();
  srv.close();
  console.log(bad ? bad + ' failed' : 'all good');
  process.exit(bad ? 1 : 0);
})().catch(e => {
  console.log('FAIL', e.message);
  process.exit(1);
});
