// What is heard in the real page: steps, patrols, dogs, engines, explosions. Saves a scene as a .wav to the folder given.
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
    p = await b.newPage({ viewport: { width: 1366, height: 768 } }),
    errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => {
    if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errs.push(m.text());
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
  await p.waitForFunction(() => window.__ls);
  const ev = (f, a) => p.evaluate(f, a);
  let bad = 0;
  const check = (name, ok, note = '') => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, note);
  };
  // Plays the game on for a while without drawing it, and gives back what was heard
  const run = s =>
    p.evaluate(
      n => {
        window.__heard = [];
        DESK.live = 0; // time here does not run as fast as the clock of the loudspeaker
        for (let i = 0; i < n && UI.field; i++) {
          fieldKeys(1 / 30);
          fieldTick(1 / 30);
          if (UI.field) advance((1 / 30) * fieldRate());
          if (i % 6 === 0) DESK.live = 0;
          hear(1 / 30);
        }
        return window.__heard;
      },
      Math.round(s * 30),
    );
  const STEPS = ['leaves', 'grass', 'gravel', 'hard', 'wood', 'water', 'snow'],
    steps = H => H.filter(h => STEPS.includes(h.name)),
    mean = L => L.reduce((s, h) => s + h.v, 0) / (L.length || 1);

  // The button, and that it is remembered
  await p.click('#tn');
  const label = () => p.textContent('#bSnd');
  await p.click('#bMore');
  const L = [await label()];
  for (let i = 0; i < 3; i++) {
    await p.click('#bSnd');
    L.push(await label());
  }
  check('the button goes from on to low to off', L.join() === 'Sound on,Sound low,Sound off,Sound on', L.join());
  await p.click('#bSnd');
  check('and is remembered', (await ev(() => localStorage.getItem('last-signal-sound'))) === '0.35');
  await p.click('#bSnd');
  await p.click('#bSnd');
  await p.click('#bMore');

  // The recordings: all of them can be played, none starts late, and those that run on are long enough
  await ev(() => {
    soundOut();
    return DESK.ready;
  });
  const rec = await ev(() => {
    const out = { n: 0, bad: [], late: [], short: [] };
    for (const [name, L] of Object.entries(SOUND_DATA))
      L.forEach((_, i) => {
        const b = DESK.rec[name] && DESK.rec[name][i];
        out.n++;
        if (!b) return void out.bad.push(name + i);
        if (b.lead > 0.3) out.late.push(name + i);
        if (['wind', 'rustle', 'creek', 'crickets', 'fire', 'engine', 'genset'].includes(name) && b.duration < SOUND.loop + 0.4) out.short.push(name);
      });
    return out;
  });
  check('every recording can be played', rec.n > 100 && !rec.bad.length, rec.n + ' ' + rec.bad.join());
  check('and none starts late or stops short', !rec.late.length && !rec.short.length, [...rec.late, ...rec.short].join());

  // Alone on foot in the woods by day
  await ev(() => {
    UI.speed = 0;
    for (const x of G.patrols) Object.assign(x, { out: 1e9, x: -9000, y: -9000, dog: 0 });
    G.camp.food = 60;
    G.t = 11 * 60;
    manRadio(null); // or she would stay at the radio
    pickTeams(['RACHEL']);
  });
  await p.keyboard.press('v');
  const stand = () =>
    ev(() => {
      const t = UI.field;
      let q;
      for (let i = 0; i < 60000; i++) {
        q = { x: 2500 + ((i * 137.5) % 5000), y: 2500 + ((i * 71.3) % 5000) };
        if (
          [0, 60, 120, 180, 240].every(
            d => woodAt(q.x, q.y - d) > 0.4 && brushAt(q.x, q.y - d) < 0.05 && riverD(q.x, q.y - d) > 400 && roadD(q.x, q.y - d) > 200,
          )
        )
          break;
      }
      Object.assign(t, { x: q.x, y: q.y, hide: 0 });
      F.men.forEach(m => Object.assign(m, { x: q.x, y: q.y }));
      F.cell = '';
      V.fyaw = 0;
    });
  await stand();
  if (await ev(() => UI.sneak)) await p.keyboard.press('z'); // people start out sneaking
  check('standing still makes no steps', !steps(await run(3)).length);
  await p.keyboard.down('w');
  await run(0.5);
  const walk = steps(await run(4));
  await p.keyboard.down('Shift');
  await run(0.5);
  const fast = steps(await run(4));
  await p.keyboard.up('Shift');
  await stand();
  await p.keyboard.press('z');
  await run(0.5);
  const soft = steps(await run(4));
  await p.keyboard.press('z');
  await p.keyboard.up('w');
  const say = H => `${H.length} at ${mean(H).toFixed(3)}`;
  check(
    'sneaking is softer than walking, and running louder',
    mean(soft) < mean(walk) * 0.6 && mean(fast) > mean(walk) * 1.4,
    [soft, walk, fast].map(say).join(', '),
  );
  check('running steps come quicker', fast.length > walk.length * 1.2);
  check('leaves crunch in the woods', walk.filter(h => h.name === 'leaves').length > walk.length * 0.7, [...new Set(walk.map(h => h.name))].join());

  // A patrol passes on the right, out of sight. The view faces north
  const patrol = o =>
    p.evaluate(o => {
      const t = UI.field;
      F.foes = [];
      F.wary = {};
      Object.assign(t, { hunt: null, grace: 1e9 });
      Object.assign(G.patrols[0], {
        out: 0,
        x: t.x + 70,
        y: t.y,
        n: 6,
        note: 0,
        dog: 0,
        fight: null,
        hunt: null,
        mode: 'route',
        truck: false,
        path: [{ x: t.x + 70, y: t.y - 400 }],
        ...o,
      });
      V.fyaw = 0;
      F.men.forEach(m => (m.v = 0));
    }, o);
  await stand();
  await patrol({});
  let H = await run(9);
  const theirs = steps(H).filter(h => h.d > 20);
  check('soldiers are heard walking', theirs.length > 10, say(theirs));
  check('from the right side', theirs.filter(h => h.pan > 0.2).length > theirs.length * 0.8, mean(theirs.map(h => ({ v: h.pan }))).toFixed(2));
  await run(6);
  await patrol({ mode: 'ambush', path: [], until: 1e9, x: await ev(() => UI.field.x + 170) });
  await run(2);
  H = await run(25);
  check(
    'soldiers lying in ambush are not',
    !H.some(h => ['soldier', 'shout'].includes(h.name)) && steps(H).length < 3,
    [...new Set(H.map(h => h.name))].join(),
  );
  await patrol({});
  H = (await Promise.all([run(4)]))[0];
  let words = 0;
  for (let i = 0; i < 8 && !words; i++) {
    await patrol({});
    words = (await run(5)).filter(h => h.name === 'soldier').length;
  }
  check('soldiers on the march talk now and then', words > 0);
  await patrol({ dog: 1e9, hunt: 'x', x: await ev(() => UI.field.x - 200) });
  H = await run(6);
  const dog = H.filter(h => h.name === 'bark');
  check('a dog on your trail barks, on the left', dog.length > 0 && dog.every(h => h.pan < 0), dog.length + ' barks');
  await ev(() => {
    F.foes = [];
    for (const x of G.patrols) Object.assign(x, { out: 1e9, x: -9000, y: -9000, dog: 0, hunt: null, fight: null });
  });

  // Each gun has its own voice, and is softer and later from far off
  const shots = await ev(() => {
    const L = lead(),
      out = {};
    for (const w of RANGE.list)
      if (w !== 'bow') {
        window.__heard = [];
        F.sound(w, 0, L);
        F.sound(w, 600, { x: L.x, y: L.y - 600 });
        F.sound(w, 0, L, true);
        out[w] = window.__heard.filter(h => !['pump', 'bolt', 'lever'].includes(h.name));
      }
    DESK.spook = -1e9;
    return out;
  });
  const off = Object.entries(shots).filter(
    ([w, [a, b, c]]) => a.name !== 'gun_' + w || b.name !== a.name || b.v > a.v * 0.6 || c.name !== (w === 'pistol' ? 'can_pistol' : 'can_rifle') || c.v >= a.v,
  );
  check(
    'every gun has its own recorded shot, softer far off and through a suppressor',
    !off.length,
    off.map(o => JSON.stringify(o)).join() || Object.keys(shots).join(),
  );

  // Night: insects, until something explodes
  await ev(() => (G.t = Math.floor(G.t / 1440) * 1440 + 21 * 60));
  await run(1);
  const bugs = () => ev(() => (DESK.loops.crickets ? DESK.loops.crickets.vol : 0));
  const before = await bugs();
  await ev(() => {
    const t = UI.field;
    explode({ x: t.x, y: t.y - 300 }, { foes: 0, cars: 0, folk: 0, posts: 0 });
  });
  H = await run(1);
  check('an explosion is heard, once', H.filter(h => h.name === 'boom').length === 1, JSON.stringify(H.find(h => h.name === 'boom')));
  check('crickets sing at night and stop when something explodes', before > 0.01 && (await bugs()) === 0, before);

  // An engine
  await ev(() => {
    const t = UI.field;
    G.trucks.push((window.tk = { id: 999, kind: 'truck', x: t.x + 300, y: t.y, h: 0, owner: 'nobody', fuel: 9e4, known: false }));
  });
  const eng = () => ev(() => (DESK.loops.engine0 ? DESK.loops.engine0.vol : 0));
  await run(1);
  const parked = await eng();
  await ev(() => {
    window.__heard = null;
    for (let i = 0; i < 60; i++) {
      tk.y -= 1.5;
      hear(1 / 30);
    }
  });
  check('a truck is heard when it moves, not when it is parked', parked === 0 && (await eng()) > 0.03, await eng());
  await ev(() => (G.trucks = G.trucks.filter(q => q !== tk)));

  // Listening changes nothing
  check(
    'listening never changes the game',
    await ev(() => {
      const a = JSON.stringify(G),
        r = F.s;
      for (let i = 0; i < 300; i++) hear(1 / 30);
      return JSON.stringify(G) === a && F.s === r;
    }),
  );
  await ev(() => {
    UI.sound = 0;
  });
  check('with the sound off nothing plays', !(await run(1)).length);
  await ev(() => (UI.sound = 1));

  // A walk, a patrol, a fight and a blast, written down the way the loudspeaker would play it
  await stand();
  await ev(() => (G.t = Math.floor(G.t / 1440) * 1440 + 11 * 60));
  await patrol({ x: await ev(() => UI.field.x + 130), dog: 1e9 });
  await p.keyboard.down('w');
  const wav = await ev(async () => {
    const rate = 44100,
      secs = 26,
      old = AC,
      off = new OfflineAudioContext(2, rate * secs, rate);
    AC = off;
    window.__heard = [];
    let shots = 0;
    for (let i = 0; i < secs * 30 - 1; i++)
      off.suspend(i / 30).then(() => {
        const s = i / 30;
        if (s > 5) UI.field.drive.gait = 'careful';
        fieldKeys(1 / 30);
        fieldTick(1 / 30);
        if (s > 11 && s < 16 && Math.random() < 0.13 && lead()) {
          const f = F.foes.find(q => !q.dead);
          F.sound(shots++ % 3 ? 'ar15' : 'ak', shots % 3 && f ? dist(f, lead()) : 0, shots % 3 && f ? f : lead());
        }
        if (i === 19 * 30 && lead()) F.booms.push({ x: lead().x - 120, y: lead().y - 260, t: F.s });
        hear(1 / 30);
        off.resume();
      });
    const b = await off.startRendering();
    AC = old;
    const l = b.getChannelData(0),
      r = b.getChannelData(1),
      o = new Int16Array(l.length * 2),
      peaks = [];
    let over = 0;
    for (let i = 0; i < l.length; i++) {
      const s = Math.floor(i / rate);
      peaks[s] = Math.max(peaks[s] || 0, Math.abs(l[i]), Math.abs(r[i]));
      if (Math.abs(l[i]) > 1 || Math.abs(r[i]) > 1) over++;
      o[i * 2] = clamp(l[i], -1, 1) * 32767;
      o[i * 2 + 1] = clamp(r[i], -1, 1) * 32767;
    }
    let s = '';
    const u = new Uint8Array(o.buffer);
    for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
    return { pcm: btoa(s), peaks: peaks.map(v => +v.toFixed(2)), over, names: [...new Set(window.__heard.map(h => h.name))] };
  });
  await p.keyboard.up('w');
  const pcm = Buffer.from(wav.pcm, 'base64'),
    h = Buffer.alloc(44);
  h.write('RIFF');
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write('WAVEfmt ', 8);
  [16, 1 | (2 << 16), 44100, 44100 * 4, 4 | (16 << 16)].forEach((v, k) => h.writeUInt32LE(v, 16 + k * 4));
  h.write('data', 36);
  h.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(`${out}/walk-patrol-fight-blast.wav`, Buffer.concat([h, pcm]));
  console.log('    heard:', wav.names.join(', '));
  console.log('    loudest in each second:', wav.peaks.join(' '));
  check(
    'there is always something to hear, and the blast is the loudest',
    wav.peaks.every(v => v > 0.005) && Math.max(...wav.peaks.slice(19, 21)) >= Math.max(...wav.peaks.slice(0, 11)),
  );
  check('and it hardly ever clips', wav.over < 200, wav.over + ' samples');
  check('no errors on the page', !errs.length, errs.join(' | '));

  // Without the recordings the made-up sounds are heard
  const p2 = await b.newPage();
  await p2.route('**/*', r => {
    const u = r.request().url();
    if (u.includes('three.min.js')) return r.fulfill({ body: three, contentType: 'text/javascript' });
    if (u.startsWith('http://localhost') && !/sounds-rec|models-/.test(u)) return r.continue();
    return r.abort();
  });
  await p2.addInitScript(() => (window.__still = true));
  await p2.goto('http://localhost:' + srv.address().port + '/');
  await p2.waitForFunction(() => window.__ls);
  await p2.click('#tn');
  const plain = await p2.evaluate(async () => {
    soundOut();
    await DESK.ready;
    window.__heard = [];
    for (const n of ['leaves', 'soldier', 'can_rifle', 'genset', 'pump']) DESK.play(n, { x: 0, y: 0 }, { vol: 1, reach: 1e9 });
    F.sound('ak', 0, null);
    return window.__heard.map(h => h.name).join();
  });
  check('without the recordings the made-up sounds are heard', plain === 'leaves,soldier,can_rifle,genset,pump,shot', plain);

  await b.close();
  srv.close();
  process.exitCode = bad ? 1 : 0;
})();
