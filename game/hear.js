// What is heard, how loud and from where. It only watches: like watch.js it never changes the game and never calls R().
// On foot you hear with the ears of whoever leads, so soldiers who cannot be seen may still be heard. How each sound is made is in sounds.js, numbers are in SOUND in data.js.
const { soundOut, soundNext, setSound, soundLabel, hear, tvVoice, DESK } = (() => {
  try {
    const v = JSON.parse(localStorage.getItem('last-signal-sound'));
    if (typeof v === 'number' && v >= 0 && v <= 1) UI.sound = v;
  } catch (e) {
    /* storage may be off */
  }
  const soundLabel = () =>
    ($('bSnd').textContent =
      UI.sound === 1 ? 'Sound on' : UI.sound === SOUND.low ? 'Sound low' : UI.sound ? `Sound ${Math.round(UI.sound * 100)}%` : 'Sound off');
  const soundNext = () => setSound(UI.sound === 1 ? SOUND.low : UI.sound ? 0 : 1);
  function setSound(v) {
    UI.sound = v;
    soundLabel();
    try {
      localStorage.setItem('last-signal-sound', JSON.stringify(UI.sound));
    } catch (e) {
      /* fine */
    }
  }

  // ---- The mixer: everything goes through one volume, and a limiter so that a blast does not crackle ----
  const DESK = { ac: null, out: null, amb: null, echo: null, bufs: {}, loops: {}, live: 0, todo: [], spook: -1e9 };
  function mixer() {
    if (DESK.ac === AC) return DESK;
    const out = AC.createGain(),
      top = AC.createDynamicsCompressor(),
      amb = AC.createBiquadFilter(), // the outdoors, dull while you are indoors
      ambG = AC.createGain(),
      echo = AC.createGain(),
      far = AC.createBiquadFilter();
    top.threshold.value = -9;
    top.ratio.value = 12;
    top.attack.value = 0.002;
    top.release.value = 0.2;
    out.gain.value = UI.sound * SOUND.all;
    out.connect(top);
    top.connect(AC.destination);
    amb.type = far.type = 'lowpass';
    amb.frequency.value = 16000;
    ambG.gain.value = 0;
    amb.connect(ambG);
    ambG.connect(out);
    // loud things come back off both sides of the valley
    far.frequency.value = 850;
    for (const [secs, k, pan] of [
      [0.38, 0.3, -0.7],
      [0.83, 0.2, 0.6],
      [1.45, 0.1, -0.3],
    ]) {
      const d = AC.createDelay(2),
        g = AC.createGain(),
        p = AC.createStereoPanner();
      d.delayTime.value = secs;
      g.gain.value = k;
      p.pan.value = pan;
      echo.connect(d);
      d.connect(g);
      g.connect(p);
      p.connect(far);
    }
    far.connect(out);
    Object.assign(DESK, { ac: AC, out, amb, ambG, echo, bufs: {}, loops: {}, live: 0 });
    recorded();
    // made one at a time, so that nothing stops for it
    DESK.todo = Object.entries(SOUNDS).flatMap(([k, s]) => Array.from({ length: s.n }, (_, i) => [k, i]));
    return DESK;
  }
  // Real recordings, from sounds-rec.js (made by tools/sound/cut.py). Fetched once there is something to play them on.
  // Until one is there, or where there is none, the made-up sound stands in for it
  const REC = {};
  DESK.rec = REC;
  let fetched = null;
  function recorded() {
    fetched =
      fetched ||
      new Promise(done => {
        const s = document.createElement('script');
        s.src = 'sounds-rec.js';
        s.onload = s.onerror = () => done(typeof SOUND_DATA === 'undefined' ? {} : SOUND_DATA);
        document.body.append(s);
      });
    const ac = AC;
    DESK.ready = fetched.then(async data => {
      for (const name in data)
        for (const [i, b64] of data[name].entries()) {
          if (REC[name] && REC[name][i]) continue;
          try {
            const a = Uint8Array.from(atob(b64), c => c.charCodeAt(0)),
              b = await ac.decodeAudioData(a.buffer);
            b.lead = leadOf(b);
            (REC[name] = REC[name] || [])[i] = b;
          } catch (e) {
            /* this one stays made up */
          }
        }
    });
  }
  // Packing a sound puts a moment of silence before it
  function leadOf(b) {
    const a = b.getChannelData(0),
      i = a.findIndex(v => Math.abs(v) > 0.01);
    return Math.max(0, i) / b.sampleRate;
  }
  // What stands in for a recording that is not there, where the name of the made-up sound is another one
  const MADE = {
    soldier: ['man'],
    can_pistol: ['cough', 1.25],
    can_rifle: ['cough', 0.85],
    pump: ['magIn'],
    bolt: ['magIn'],
    lever: ['magIn'],
    genset: ['engine', 1.55],
  };
  const any = L => L[Math.floor(Math.random() * L.length)],
    takes = name => (REC[name] ? REC[name].filter(Boolean) : []),
    made = name => (MADE[name] || [name])[0],
    // puts a sound on a player, and gives back how much faster it has to run
    take = (s, name) => {
      const L = takes(name);
      s.buffer = L.length ? any(L) : buffer(made(name), Math.floor(Math.random() * SOUNDS[made(name)].n));
      return L.length ? 1 : (MADE[name] || [])[1] || 1;
    };
  const soundOut = () => mixer().out;
  function buffer(name, i) {
    const k = name + i;
    if (DESK.bufs[k]) return DESK.bufs[k];
    const a = soundOf(name, i, AC.sampleRate),
      b = AC.createBuffer(1, a.length, AC.sampleRate);
    b.getChannelData(0).set(a);
    return (DESK.bufs[k] = b);
  }
  // Where a spot is from whoever listens: how far, which side, whether behind, whether through a wall
  const EAR = { x: 0, y: 0, yaw: 0, m: null };
  function earAt(q) {
    const dx = q.x - EAR.x,
      dy = q.y - EAR.y,
      d = Math.hypot(dx, dy),
      side = d < 0.5 ? 0 : (dx * Math.cos(EAR.yaw) + dy * Math.sin(EAR.yaw)) / d,
      ahead = d < 0.5 ? 1 : (dx * Math.sin(EAR.yaw) - dy * Math.cos(EAR.yaw)) / d;
    return {
      d,
      pan: side * 0.85 * Math.min(1, d / 15),
      back: d > 8 && ahead < -0.3,
      wall: d > 4 && d < 500 && wallHit(EAR.x, EAR.y, dx / d, dy / d, d, null, true) < d - 3,
    };
  }
  const fade = (d, reach) => (d >= reach ? 0 : (1 - d / reach) ** 1.8),
    dullBy = (e, reach) => (e.wall ? 700 : Math.max(500, 15000 * (1 - e.d / reach) ** 2)) * (e.back ? SOUND.behind : 1);
  // One sound at one spot. o: vol, reach, rate, echo, late (it takes time to get here), wait (seconds before it starts)
  function play(name, q, o) {
    if (!AC || !UI.sound || DESK.live >= SOUND.most) return false;
    const d = Math.hypot(q.x - EAR.x, q.y - EAR.y),
      v0 = o.vol * fade(d, o.reach);
    if (v0 < 0.003) return false;
    const e = earAt(q),
      B = mixer(),
      s = AC.createBufferSource(),
      f = AC.createBiquadFilter(),
      g = AC.createGain(),
      p = AC.createStereoPanner(),
      v = v0 * (e.wall ? SOUND.wall : 1);
    s.playbackRate.value = take(s, name) * (o.rate || 1) * (0.95 + Math.random() * 0.1);
    f.type = 'lowpass';
    f.frequency.value = dullBy(e, o.reach);
    g.gain.value = v;
    p.pan.value = e.pan;
    s.connect(f);
    f.connect(g);
    g.connect(p);
    p.connect(o.amb ? B.amb : B.out);
    if (o.echo) g.connect(B.echo);
    B.live++;
    s.onended = () => {
      B.live--;
      p.disconnect();
      g.disconnect();
    };
    s.start(AC.currentTime + (o.wait || 0) + (o.late ? d / SOUND.speed : 0), s.buffer.lead || 0);
    HEARD(name, q, v, e);
    return true;
  }
  DESK.play = play;
  // For the tests: the last things that were played
  const HEARD = (name, q, v, e) => {
    if (!window.__heard) return;
    window.__heard.push({ name, d: Math.round(e.d), v: +v.toFixed(3), pan: +e.pan.toFixed(2), wall: e.wall });
  };
  // A sound that goes on. key: which of several. It fades to its new volume, and is taken away when it has been silent for a while
  function hold(key, name, vol, o = {}) {
    let L = DESK.loops[key];
    const now = AC.currentTime;
    if (!L) {
      if (vol < 0.002) return;
      const s = AC.createBufferSource(),
        f = AC.createBiquadFilter(),
        g = AC.createGain(),
        p = AC.createStereoPanner();
      const k = take(s, name),
        a = takes(name).length ? 0.15 : 0;
      s.loop = true;
      // a recording has more at both ends than it needs, because packing it leaves silence there
      if (a) Object.assign(s, { loopStart: a, loopEnd: a + SOUND.loop });
      f.type = 'lowpass';
      f.frequency.value = o.cut || 18000;
      g.gain.value = 0;
      p.pan.value = o.pan || 0;
      s.playbackRate.value = k * (o.rate || 1);
      s.connect(f);
      f.connect(g);
      g.connect(p);
      p.connect(o.near ? DESK.out : DESK.amb);
      s.start(now, a + Math.random() * (a ? SOUND.loop : s.buffer.duration));
      L = DESK.loops[key] = { s, f, g, p, k, on: now };
    }
    if (vol >= 0.002) L.on = now;
    else if (now - L.on > 4) {
      L.s.stop();
      L.p.disconnect();
      delete DESK.loops[key];
      return;
    }
    L.vol = vol;
    const T = o.secs || 0.5;
    L.g.gain.setTargetAtTime(vol, now, T);
    L.f.frequency.setTargetAtTime(o.cut || 18000, now, 0.2);
    L.p.pan.setTargetAtTime(o.pan || 0, now, 0.1);
    L.s.playbackRate.setTargetAtTime(L.k * (o.rate || 1), now, 0.25);
  }

  // ---- Shots: a crack, a thump and a tail, from where they were fired, and a moment late from far away ----
  const SHOT_VOL = {
    pistol: 0.28,
    ak: 0.3,
    ar15: 0.3,
    m4: 0.3,
    rpk: 0.35,
    pkm: 0.4,
    m249: 0.35,
    m110: 0.5,
    dshk: 0.8,
    m2: 0.8,
    svd: 0.5,
    rifle: 0.5,
    shotgun: 0.55,
    lever: 0.5,
  };
  // A recorded shot. The recording has its own tail, so little is added to it
  function shotOf(w, d, who) {
    const B = mixer(),
      e = who ? earAt(who) : { d, pan: 0, back: false, wall: false },
      v = (SOUND.guns[w] || 0.5) * clamp((1 - d / SOUND.guns.reach) ** 1.5, 0.06, 1) * (e.wall ? SOUND.wall : 1),
      s = AC.createBufferSource(),
      f = AC.createBiquadFilter(),
      g = AC.createGain(),
      p = AC.createStereoPanner(),
      far = AC.createGain();
    s.buffer = any(takes('gun_' + w));
    s.playbackRate.value = 0.98 + Math.random() * 0.04;
    f.type = 'lowpass';
    f.frequency.value = (e.wall ? 1100 : clamp(18000 * Math.exp(-d / 260), 900, 18000)) * (e.back ? SOUND.behind : 1);
    g.gain.value = v;
    far.gain.value = SOUND.guns.echo;
    p.pan.value = e.pan;
    s.connect(f);
    f.connect(g);
    g.connect(p);
    p.connect(B.out);
    g.connect(far);
    far.connect(B.echo);
    s.onended = () => (p.disconnect(), far.disconnect());
    s.start(AC.currentTime + d / SOUND.speed, s.buffer.lead || 0);
    HEARD('gun_' + w, who, v, e);
  }
  // Guns that are worked by hand after each shot
  const WORKED = { shotgun: 'pump', rifle: 'bolt', lever: 'lever' };
  F.sound = (w, d, who, hush) => {
    if (!UI.sound || !AC) return;
    if (w === 'bow') return void play('twang', who, SOUND.bow);
    if (WORKED[w] && who) play(WORKED[w], who, { ...SOUND.reload, wait: SOUND.worked });
    if (hush) return void play(w === 'pistol' ? 'can_pistol' : 'can_rifle', who, SOUND.can);
    DESK.spook = performance.now();
    if (EAR.m !== lead()) listen();
    if (takes('gun_' + w).length) return shotOf(w, d, who);
    const B = mixer(),
      n = AC.currentTime + d / SOUND.speed,
      e = who ? earAt(who) : { d, pan: 0, back: false },
      v = clamp(1 - d / 380, 0.08, 1) * (SHOT_VOL[w] || 0.3),
      len = ['rifle', 'svd', 'm110', 'dshk', 'm2', 'shotgun', 'lever'].includes(w) ? 0.5 : 0.22;
    if (!B.noise) {
      B.noise = AC.createBuffer(1, AC.sampleRate * 0.6, AC.sampleRate);
      const a = B.noise.getChannelData(0);
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    }
    const s = AC.createBufferSource(),
      f = AC.createBiquadFilter(),
      g = AC.createGain(),
      p = AC.createStereoPanner();
    s.buffer = B.noise;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(clamp(7000 - d * 18, 900, 7000) * (e.back ? SOUND.behind : 1), n);
    f.frequency.exponentialRampToValueAtTime(320, n + len);
    g.gain.setValueAtTime(v, n);
    g.gain.exponentialRampToValueAtTime(0.001, n + len);
    p.pan.value = e.pan;
    s.connect(f);
    f.connect(g);
    g.connect(p);
    p.connect(B.out);
    g.connect(B.echo);
    s.start(n, Math.random() * 0.05, len + 0.02);
    HEARD('shot', who, v, e);
  };

  // ---- Footsteps ----
  // What is underfoot
  function groundAt(m) {
    if ((OPEN.length && houseAt(m)) || onPlanks(m.x, m.y)) return 'wood';
    if (wetAt(m.x, m.y)) return 'water';
    if (ROADS.big.d(m.x, m.y) < 4) return 'hard';
    if (snowAt(m) > 0.3) return 'snow';
    if (roadD(m.x, m.y) < 11) return pavedAt(m) ? 'hard' : 'gravel';
    if (inLot(m.x, m.y)) return 'gravel';
    return woodAt(m.x, m.y) > 0.3 ? 'leaves' : 'grass';
  }
  // Paved roads only, made the first time it is asked for
  let PAVED = null;
  const pavedAt = m => (PAVED = PAVED || lineIndex(ROADS.filter(r => r.paved).map(r => Object.assign([...r], { w: 0 })))).d(m.x, m.y) < 11;
  const walkers = new WeakMap();
  // Counts how far someone has gone since the last step. When they are drawn, it keeps to the swing of their legs
  function footfall(m, dt, how) {
    let w = walkers.get(m);
    if (!w) walkers.set(m, (w = { far: Math.random() * SOUND.steps.stride, ph: m.ph, last: -9 }));
    const v = m.v || 0,
      drawn = m.ph != null && w.ph != null && m.ph !== w.ph,
      // a foot lands each half turn, when the legs are furthest apart
      down = drawn ? Math.floor(m.ph / Math.PI + 0.5) !== Math.floor(w.ph / Math.PI + 0.5) : false;
    w.ph = m.ph;
    if (m.down || v < 1.5) return;
    w.far += v * dt;
    if (drawn ? !down : w.far < SOUND.steps.stride) return;
    w.far = 0;
    if (F.s - w.last < 0.13 && F.s >= w.last) return;
    w.last = F.s;
    const o = how(m, v),
      ground = groundAt(m);
    play(ground, m, { ...o, rate: ground === 'wood' ? 1 : v > 18 ? 1.08 : 1 });
    const b = brushAt(m.x, m.y);
    if (b > 0.3 && Math.random() < b * 0.8)
      play('brush', m, { vol: ((SOUND.brush.vol * o.vol) / SOUND.steps.vol) * b, reach: Math.min(o.reach, SOUND.brush.reach) });
  }
  // Your own steps are as loud as the rules make them for a soldier: soft when sneaking, loud when running, and louder at night
  const ourStep = m => ({ vol: SOUND.ours.vol * clamp(hearRange({}, m) / SOUND.ours.full, 0.03, 1) ** 0.75, reach: SOUND.ours.reach }),
    theirStep = (m, v) => ({
      vol: SOUND.steps.vol * (m.low ? 0.6 : 1),
      reach: SOUND.steps.reach * (v > 17 ? SOUND.steps.run : 1) * (isNight() ? 1.25 : 1) * quieter(),
    });

  // ---- What happens round whoever leads ----
  const ears = { t: null, s: 0, seen: new WeakSet(), squads: new WeakMap(), guns: new WeakMap(), trucks: new WeakMap(), said: new WeakMap(), call: 6 };
  const span_ = ([a, b]) => lerp(a, b, Math.random()),
    womans = m => (m.sex ? m.sex === 'w' : ['emily', 'amanda', 'rachel'].includes(m.id));
  function listen() {
    const L = lead() || F.men[0];
    EAR.m = L;
    if (L) Object.assign(EAR, { x: L.x, y: L.y, yaw: V.fyaw });
  }
  // Whether something is new since the last look
  const fresh = o => !ears.seen.has(o) && !!ears.seen.add(o);
  function hearField(dt) {
    listen();
    if (!EAR.m) return;
    const start = ears.t !== F.t || F.s < ears.s;
    let ds = start ? 0 : F.s - ears.s;
    if (ds > 0.5) ds = 0;
    ears.s = F.s;
    if (start) {
      // what had already happened makes no sound now
      ears.t = F.t;
      for (const o of [...F.booms, ...F.shots, ...F.bodies]) ears.seen.add(o);
    }
    for (const b of F.booms)
      if (fresh(b)) {
        DESK.spook = performance.now();
        play('boom', b, { ...(b.small ? SOUND.nade : SOUND.boom), echo: true, late: true });
      }
    for (const s of F.shots)
      if (fresh(s)) {
        if (s.foe && !s.hit) whipOf(s);
        if (s.gun === 'bow') play('thud', { x: s.x1, y: s.y1 }, SOUND.thud);
      }
    for (const b of F.bodies) if (fresh(b)) play('fall', b, SOUND.fall);
    for (const b of F.wild ? F.wild.barks : []) if (fresh(b)) play('bark', b, { ...SOUND.bark, echo: true });
    const all = [...F.men, ...F.foes];
    for (const m of all) gunHands(m);
    engines(dt);
    droneHum();
    const near_ = F.smokes.filter(s => F.s - s.t < AMBUSH.smoke.lasts - AMBUSH.smoke.fades).map(s => fade(dist(s, EAR), SOUND.fizz.reach));
    hold('fizz', 'fizz', SOUND.fizz.vol * Math.max(0, ...near_), { secs: 0.4 });
    const pull = F.drag && F.men.find(m => m.id === F.drag.who);
    hold('drag', 'rustle', pull && pull.v > 1 ? SOUND.drag.vol : 0, { secs: 0.2 });
    if (!ds) return;
    if (!F.ride) for (const m of F.men) footfall(m, ds, ourStep);
    for (const f of F.foes) if (!f.dead) footfall(f, ds, theirStep);
    for (const p of squads()) squadTalk(p, ds);
    for (const S_ of setsNear(EAR))
      for (const m of S_.people) {
        if (m.in || gone(m)) continue;
        footfall(m, ds, theirStep);
        atWorkHeard(m);
        if (m.say && ears.said.get(m) !== m.say) {
          ears.said.set(m, m.say);
          if (m.say.till > LIVES.s) play(womans(m) ? 'woman' : 'man', m, SOUND.neighbor);
        }
      }
  }
  // A round that goes past your head
  function whipOf(s) {
    const dx = s.x1 - s.x0,
      dy = s.y1 - s.y0,
      k = ((EAR.x - s.x0) * dx + (EAR.y - s.y0) * dy) / (dx * dx + dy * dy || 1);
    if (k < 0 || k > 1) return;
    const q = { x: s.x0 + dx * k, y: s.y0 + dy * k };
    if (Math.hypot(q.x - EAR.x, q.y - EAR.y) < SOUND.whip.near) play('whip', q, { vol: SOUND.whip.vol, reach: 60 });
  }
  function gunHands(m) {
    const on = m.rel > 0,
      was = ears.guns.get(m);
    ears.guns.set(m, on);
    if (was != null && was !== on && !m.dead && !m.down && !(m.id && P(m.id).weapon === 'bow')) play(on ? 'magOut' : 'magIn', m, SOUND.reload);
  }
  // The axe comes down and the hammer strikes when it looks as if they do: the times are those of POSE in neighborsview.js
  function atWorkHeard(m) {
    if (m.pose !== m.job || (m.pk || 0) < 0.8 || !['chop', 'mend'].includes(m.pose)) return;
    const s = LIVES.s + (m.seed || 0),
      n = m.pose === 'chop' ? Math.floor(s / 2.1 - 0.62) : s % 6 < 4.2 ? Math.floor(s / 0.75) : m.beat_;
    if (m.beat_ != null && n !== m.beat_)
      play(m.pose === 'chop' ? 'chop' : 'hammer', m, { ...SOUND.work, vol: SOUND.work.vol * (m.pose === 'chop' ? 1 : 0.6) });
    m.beat_ = n;
  }
  // Soldiers talk on the march, call out when something is wrong, and shout in a fight. In an ambush they are silent
  function squadTalk(p, ds) {
    const A = F.foes.filter(f => f.p === p.id && !f.dead);
    if (!A.length) return void ears.squads.delete(p);
    let q = ears.squads.get(p);
    if (!q) ears.squads.set(p, (q = { talk: span_(SOUND.talk.every), bark: 2, wary: false, fight: !!p.fight }));
    const who = () => A[Math.floor(Math.random() * A.length)],
      wary = isWary(p);
    q.talk -= ds;
    if (p.fight) {
      if (!q.fight || q.talk < 0) {
        play('shout', who(), { ...SOUND.shout, echo: true });
        q.talk = span_(SOUND.shout.every);
      }
    } else if (wary && !q.wary) play('soldier', who(), { vol: SOUND.talk.vol * 1.5, reach: SOUND.talk.reach * 1.3 });
    else if (q.talk < 0) {
      if (p.mode !== 'ambush' && !wary) play('soldier', who(), { ...SOUND.talk, reach: SOUND.talk.reach * quieter() });
      q.talk = span_(SOUND.talk.every);
    }
    q.fight = !!p.fight;
    q.wary = wary;
    if (!p.dog) return;
    // the dog is at the front, as in drawDog. It gives tongue when it is after someone
    const f = A.find(o => o.seen) || A[0];
    q.bark -= ds;
    if (q.bark > 0) return;
    const after = p.fight || p.hunt || wary;
    if (after) play('bark', f, { ...SOUND.bark, echo: true });
    else play('pant', f, SOUND.pant);
    q.bark = after ? (Math.random() < 0.6 ? 0.35 : span_(SOUND.bark.every)) : 1.6 + Math.random() * 3;
  }
  // The three nearest engines that are running, and the generator of a listening post
  function engines(dt) {
    const A = [];
    for (const q of G.trucks) {
      let w = ears.trucks.get(q);
      if (!w) ears.trucks.set(q, (w = { x: q.x, y: q.y, v: 0 }));
      const far = Math.hypot(q.x - w.x, q.y - w.y);
      // one that jumps has only been put somewhere else
      if (dt > 0) w.v = far > 60 ? 0 : lerp(w.v, far / dt, 1 - Math.exp(-dt * 3));
      w.x = q.x;
      w.y = q.y;
      const mine = q === F.ride,
        v = mine ? Math.abs(q.v || 0) : w.v,
        d = Math.hypot(q.x - EAR.x, q.y - EAR.y);
      if (!q.dead && (mine ? q.fuel > 0 : v > 2) && d < SOUND.engine.reach) A.push({ q, v, d });
    }
    A.sort((a, b) => a.d - b.d);
    for (let i = 0; i < 3; i++) {
      const o = A[i];
      if (!o) {
        hold('engine' + i, 'engine', 0);
        continue;
      }
      const e = earAt(o.q),
        k = lerp(SOUND.engine.idle, 1, Math.min(1, o.v / 60));
      hold('engine' + i, 'engine', SOUND.engine.vol * k * fade(o.d, SOUND.engine.reach) * (e.wall ? 0.6 : 1), {
        near: true,
        secs: 0.2,
        pan: e.pan,
        cut: dullBy(e, SOUND.engine.reach),
        rate: 0.85 + Math.min(1.3, o.v / 55),
      });
    }
    const p = G.posts.filter(o => o.down < G.t).sort((a, b) => dist(a, EAR) - dist(b, EAR))[0],
      e = p && earAt(p);
    hold('genset', 'genset', e ? SOUND.genset.vol * fade(e.d, SOUND.genset.reach) : 0, {
      near: true,
      pan: e ? e.pan : 0,
      cut: e ? dullBy(e, SOUND.genset.reach) * 0.5 : 0,
    });
  }

  // Four small rotors. They work harder on the way than when it hangs still
  function droneHum() {
    const d = F.range ? null : G.drone;
    if (!d) return hold('drone', 'drone', 0, { near: true });
    const e = earAt(d),
      up_ = Math.hypot(e.d, DRONE.high * 0.5),
      far = SOUND.drone.reach * quieter();
    hold('drone', 'drone', SOUND.drone.vol * fade(up_, far) * (houseAt(EAR.m) ? 0.4 : 1), {
      near: true,
      secs: 0.25,
      pan: e.pan,
      cut: houseAt(EAR.m) ? 700 : Math.max(900, 15000 * (1 - Math.min(1, up_ / far)) ** 1.5),
      rate: ['go', 'home'].includes(d.mode) ? 1.12 : 0.97 + 0.03 * Math.sin(F.s * 1.7),
    });
  }

  // ---- The valley itself: wind, leaves, water, insects, birds ----
  let airWait = 0;
  function hearAir(dt, now) {
    airWait -= dt;
    if (airWait > 0) return;
    airWait = 0.2;
    const foot = UI.field && !UI.room && EAR.m,
      q = foot ? EAR : { x: clamp(V.tx, 0, W - 1), y: clamp(V.ty, 0, W - 1) },
      inside = UI.room || (foot && OPEN.length && houseAt(EAR.m)),
      t = AC.currentTime,
      s = now / 1000,
      // the story has a wind of its own
      story = UI.intro || (typeof FILM !== 'undefined' && FILM.on),
      gust = 0.62 + 0.24 * Math.sin(s * 0.21) + 0.14 * Math.sin(s * 0.57 + 1.3),
      hush = now - DESK.spook < SOUND.spooked * 1000,
      h = hour(),
      late = h >= SUN.last ? 1 - clamp((h - 22.5) / 5, 0, 0.55) : 0.45, // the cold quiets them towards morning
      wood = woodAt(q.x, q.y),
      w = weather(),
      blow = 0.6 + 1.6 * w.wind; // 1 on an ordinary day
    DESK.ambG.gain.setTargetAtTime(UI.title ? 0 : inside ? SOUND.inside : foot ? 1 : SOUND.map, t, 0.4);
    DESK.amb.frequency.setTargetAtTime(inside ? 900 : 16000, t, 0.2);
    hold('wind', 'wind', story ? 0 : SOUND.wind * gust * blow, { secs: 1 });
    hold('rustle', 'rustle', SOUND.rustle * gust * gust * blow * (0.25 + wood * 0.75) * (1 - 0.5 * w.lie), { secs: 0.8 });
    hold('creek', 'creek', SOUND.creek.vol * fade(Math.max(0, riverD(q.x, q.y) - RIVER_W), SOUND.creek.reach), { secs: 0.6 });
    hold('crickets', 'crickets', isNight() && !hush ? SOUND.crickets * late * clamp((w.temp - 34) / 10, 0, 1) * (1 - Math.max(w.rain, w.snow)) : 0, {
      secs: hush ? 0.3 : 3,
    });
    const c = G.camp,
      e = foot && isNight() ? earAt(c) : null;
    hold('fire', 'fire', e ? SOUND.fire.vol * fade(e.d, SOUND.fire.reach) : 0, { pan: e ? e.pan : 0 });
    hold('rain', 'rain', SOUND.rain * Math.sqrt(w.rain) * (w.rain > 0.02 ? 1 : 0), { secs: 1.5 });
    if (SKYV.struck) {
      const a = Math.random() * TURN;
      play('thunder', { x: EAR.x + Math.sin(a) * 60, y: EAR.y + Math.cos(a) * 60 }, { vol: SOUND.thunder, reach: 6000, amb: true, wait: SKYV.struck.wait });
      SKYV.struck = null;
    }
    if (!foot || inside || hush || Math.max(w.rain, w.snow) > 0.15) return; // birds sit still in rain and snow
    ears.call -= 0.2;
    if (ears.call > 0) return;
    ears.call = span_(SOUND.call.every);
    const a = Math.random() * TURN,
      far = 60 + Math.random() * 260,
      who = isNight() ? 'owl' : Math.random() < 0.45 ? 'crow' : 'chickadee';
    if (who === 'owl' && Math.random() < 0.5) return;
    play(
      who,
      { x: q.x + Math.sin(a) * far, y: q.y + Math.cos(a) * far },
      { vol: SOUND.call.vol, reach: who === 'chickadee' ? 480 : 1100, amb: true, echo: who !== 'chickadee' },
    );
  }
  const TURN = Math.PI * 2;
  // Called once for every picture
  function hear(dt) {
    if (!AC) return;
    mixer();
    DESK.out.gain.setTargetAtTime(UI.sound * SOUND.all, AC.currentTime, 0.05);
    if (!UI.sound) return;
    const now = performance.now();
    if (DESK.todo.length) buffer(...DESK.todo.shift());
    if (UI.field && !UI.room && !UI.title) hearField(UI.speed ? dt : 0);
    else for (const k of ['engine0', 'engine1', 'engine2', 'genset', 'drone']) if (DESK.loops[k]) hold(k, 'engine', 0);
    hearAir(dt, now);
  }
  // Somebody on a television in the room, through a wall of a loudspeaker: gives back how many seconds the words last
  function tvVoice(loud) {
    if (!AC || !UI.sound) return 1;
    mixer();
    const s = AC.createBufferSource(),
      f = AC.createBiquadFilter(),
      g = AC.createGain(),
      name = Math.random() < 0.8 ? 'woman' : 'man';
    s.buffer = takes(name).length ? any(takes(name)) : buffer(name, Math.floor(Math.random() * SOUNDS[name].n));
    f.type = 'lowpass';
    f.frequency.value = 1500;
    g.gain.value = loud;
    s.connect(f);
    f.connect(g);
    g.connect(soundOut());
    s.start();
    return s.buffer.duration;
  }
  // Nothing goes on playing in a tab nobody looks at
  document.addEventListener('visibilitychange', () => {
    if (AC && AC.suspend && AC.resume) document.hidden ? AC.suspend() : AC.resume();
  });
  return { soundOut, soundNext, setSound, soundLabel, hear, tvVoice, DESK };
})();
