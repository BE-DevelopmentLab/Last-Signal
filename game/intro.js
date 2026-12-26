// The story intro, which also teaches the game. It goes: choose who you are; the phone; packing and driving away (the stage is in home.js);
// the war, told short; the hunt; the call on the radio; the real game. Three layers:
// FILM plays scenes: a camera, people and subtitles. Any scene can use it: playFilm(shots, whatNext).
// The hunt and the night at the radio are played, one small lesson at a time.
// The guide is the last lessons, on the map of the real game. How far it has come is in G.guide, so it is saved.
// Until the real game begins, everything happens in a game of its own (UI.intro) that is never saved.

// ---- Sound, made here: hiss, wind, a low hum ----
const HUM = { on: null };
function hum(what, loud = 0, secs = 1.5) {
  // what: 'hiss', 'wind' or 'drone'. loud: 0 to 1
  if (!AC || !UI.sound) loud = 0;
  if (!AC) return;
  if (!HUM.on) {
    const out = f => {
        const g = AC.createGain();
        g.gain.value = 0;
        f.connect(g);
        g.connect(soundOut());
        return g;
      },
      noise = (type, freq) => {
        const b = AC.createBuffer(1, AC.sampleRate * 3, AC.sampleRate),
          d = b.getChannelData(0),
          n = AC.createBufferSource(),
          f = AC.createBiquadFilter();
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        n.buffer = b;
        n.loop = true;
        f.type = type;
        f.frequency.value = freq;
        n.connect(f);
        n.start();
        return out(f);
      },
      low = AC.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 170;
    for (const f of [41, 41.6, 61.5, 82.3]) {
      const o = AC.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.connect(low);
      o.start();
    }
    HUM.on = { hiss: noise('bandpass', 1900), wind: noise('lowpass', 260), drone: out(low) };
    HUM.top = { hiss: 0.07, wind: 0.1, drone: 0.05 };
  }
  HUM.on[what].gain.setTargetAtTime(loud * HUM.top[what], AC.currentTime, secs / 3);
}
const stopHum = () => ['hiss', 'wind', 'drone'].forEach(k => hum(k, 0, 0.8));

// ---- Scenes ----
// A shot: cam and cam2 are where the camera starts and ends, see and see2 what it looks at, each [x, y, height above the ground].
// hour is the time of day, lines are [who, words], and cast(s, dt) puts people in the picture after s seconds.
const FILM = { on: false, shots: [], i: 0, s: 0, line: 0, lineS: 0, next: null, props: [] };
const sayTime = w => clamp(1.4 + w.length * 0.055, 2.6, 9);
function inScene(t) {
  // on foot without a player: the scene decides where the view is
  if (UI.room) showRoom(false);
  if (UI.field !== t) setAfoot(t);
  freeMouse();
  V.glass = V.panel = false;
}
function playFilm(shots, next) {
  Object.assign(FILM, { on: true, shots, i: -1, next, over: false });
  inScene(G.teams[0]);
  document.body.classList.add('film');
  $('film').hidden = false;
  $('coach').hidden = true;
  nextShot();
}
function nextShot() {
  for (const o of FILM.props) FG.remove(o);
  FILM.props = [];
  FILM.i++;
  const q = FILM.shots[FILM.i];
  if (q && q.real) openReal(HERO.id);
  else closeReal();
  if (!q) {
    endFilm();
    return;
  }
  FILM.buzz = false;
  Object.assign(FILM, { s: 0, line: -1, lineS: 0, secs: Math.max(q.secs || 0, (q.wait || 0.6) + (q.lines || []).reduce((s, l) => s + sayTime(l[1]), 0)) });
  if (q.hour != null) G.t = q.hour * 60;
  const t = UI.field;
  if (q.see) {
    t.x = clamp(q.cam[0], 20, W - 20);
    t.y = clamp(q.cam[1], 20, W - 20);
    fEnter(t);
    F.s = 100; // no gun has just been fired
    if (q.props)
      for (const [kind, color, x, y, h] of q.props) {
        const o = vehicle(kind, color);
        sit(o, x, y, h);
        FG.add(o);
        FILM.props.push(o);
      }
  }
  hum('drone', q.drone ?? 0.5, 3);
  hum('wind', q.wind ?? 0.5, 3);
  hum('hiss', q.hiss ?? 0);
  $('film').classList.remove('asking');
  $('film').classList.toggle('black', !q.see && !q.real);
  $('film').classList.toggle('titlecard', !!q.title);
  $('filmFade').style.opacity = (q.see || q.real) && !q.cut ? 1 : 0;
  requestAnimationFrame(() => ($('filmFade').style.opacity = 0));
  $('filmTitle').innerHTML = q.title || '';
  $('filmPlace').textContent = q.place || '';
  $('filmAsk').innerHTML = '';
  nextLine();
}
function nextLine() {
  const q = FILM.shots[FILM.i],
    l = (q.lines || [])[++FILM.line];
  FILM.lineS = 0;
  $('filmSay').innerHTML = l ? (l[0] ? `<b>${esc(l[0])}</b> ` : '') + esc(l[1]) : FILM.line > 0 ? $('filmSay').innerHTML : '';
  if (!l && q.ask) askNow(q);
  return !!l;
}
function askNow(q) {
  if (FILM.asked === q) return;
  FILM.asked = q;
  $('film').classList.add('asking');
  $('filmAsk').innerHTML = q.ask
    .map((a, i) => `<button class="big ${i ? '' : 'on'}" data-ask="${i}">${esc(a[0])}${a[2] ? `<small>${esc(a[2])}</small>` : ''}</button>`)
    .join('');
}
function endFilm() {
  if (!FILM.on) return;
  closeReal();
  for (const o of FILM.props) FG.remove(o);
  Object.assign(FILM, { on: false, asked: null, props: [] });
  document.body.classList.remove('film');
  $('film').hidden = true;
  V.fx3 = 9e4; // the next picture starts afresh
  V.near = 20;
  hum('drone', 0);
  const f = FILM.next;
  FILM.next = null;
  if (f) f();
}
// The next line, or the next shot after the last line
function filmOn() {
  const q = FILM.shots[FILM.i];
  if (!q || FILM.asked === q) return;
  if (nextLine() || q.ask) return;
  nextShot();
}
// To the next thing the player must decide or do
function filmSkip() {
  while (FILM.on) {
    const q = FILM.shots[FILM.i];
    if (q.ask) {
      FILM.line = (q.lines || []).length - 2;
      if (q.lines) nextLine(); // the line that asks
      askNow(q);
      return;
    }
    nextShot();
  }
}
function filmStep(dt) {
  const q = FILM.shots[FILM.i];
  if (!q) return;
  FILM.s += dt;
  FILM.lineS += dt;
  if (q.real) q.real(FILM.s);
  const l = (q.lines || [])[FILM.line];
  if (l && FILM.lineS > sayTime(l[1])) nextLine();
  if (!q.ask && FILM.s > FILM.secs - 0.7 && !q.cutOut) $('filmFade').style.opacity = 1;
  if (!q.ask && FILM.s > FILM.secs) nextShot();
}
// The camera of a scene, in place of the one behind the shoulder
function filmCam() {
  const q = FILM.shots[FILM.i];
  if (!q || !q.see) return;
  const u = clamp(FILM.s / (q.pan || FILM.secs), 0, 1),
    k = q.steady ? u : u * u * (3 - 2 * u),
    at = (a, b) => {
      const c = b || a,
        h = p => hAt(clamp(p[0], 0, W), clamp(p[1], 0, W)) + p[2];
      return V3(lerp(a[0], c[0], k), lerp(h(a), h(c), k), lerp(a[1], c[1], k));
    },
    P_ = at(q.cam, q.cam2),
    S = at(q.see, q.see2);
  P_.y = Math.max(P_.y, hAt(clamp(P_.x, 0, W), clamp(P_.z, 0, W)) + 2);
  V.fx3 = P_.x;
  V.fy3 = P_.z;
  V.fyaw = Math.atan2(S.x - P_.x, -(S.z - P_.z));
  V.near = 0;
  V.sF = cam3.fov = q.fov || 40;
  cam3.near = 1;
  cam3.position.copy(P_);
  cam3.lookAt(S);
  cam3.updateProjectionMatrix();
  cam3.updateMatrixWorld();
}
const filmCast = dt => {
    const q = FILM.shots[FILM.i];
    if (q && q.cast) q.cast(FILM.s, dt);
  },
  filmLamps = () => {
    const q = FILM.shots[FILM.i];
    if (q && q.lamps) q.lamps(FILM.s);
  };
const FILE_ROLES = ['rifle', 'medic', 'rifle', 'gunner', 'leader', 'radio', 'rifle'];
// A file of soldiers along a road. A: how each one stands, kept between pictures
function march(A, road, n, s, speed, dt) {
  for (let i = 0; i < n; i++) {
    const p = along(road, 20 + s * speed + (n - i) * 13),
      side = i % 2 ? 5 : -5,
      m = (A[i] = A[i] || {});
    m.x = p.x + Math.cos(p.h) * side;
    m.y = p.y - Math.sin(p.h) * side;
    m.h = p.h;
    m.v = speed;
    const role = FILE_ROLES[i % FILE_ROLES.length];
    putPerson('foe', roleGun(role), m, dt, { vest: true, role });
  }
}
// A point so far along a line of points, and the way it runs there
function along(road, d) {
  for (let i = 1; i < road.length; i++) {
    const a = road[i - 1],
      b = road[i],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= l || i === road.length - 1) {
      const k = d / l;
      return { x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k), h: Math.atan2(b[0] - a[0], b[1] - a[1]), end: k > 1 };
    }
    d -= l;
  }
}
const castAt = (who, x, y, tx, ty, dt, o = {}) => {
  const p = PEOPLE.find(q => q.id === who),
    m = (FILM.own[who] = FILM.own[who] || {});
  Object.assign(m, { x, y, h: Math.atan2(tx - x, ty - y), v: 0, low: !!o.low });
  putPerson(p.skill, 'none', m, dt, { ruck: false }); // nobody holds a gun at the fire
};
FILM.own = {};

// ---- The words and pictures ----
// What happened between the drive and the hunt
const BRIDGE = () => {
  const C = G.camp,
    file = [],
    road = PATROL_ROAD.slice().reverse(),
    P0 = PLACE.FLAGPOND;
  return [
    {
      lines: [
        [
          '',
          'Waterfall was the word the family had agreed on. It meant: get to the cabin. An old log house in the woods above Flag Pond, Tennessee, that had always been in Emily’s family.',
        ],
        ['', 'Thirty-six hours later the lights went out across America, and stayed out for six months.'],
        ['', 'China had taken Taiwan. Russia broke Ukraine. North Korea crossed into the South. Then they came here.'],
      ],
      wind: 0.2,
    },
    {
      title: 'Three and a half years later',
      secs: 3.5,
      wind: 0.4,
    },
    {
      place: 'Flag Pond, Tennessee',
      hour: 17.9,
      cam: [P0.x - 330, P0.y + 420, 95],
      cam2: [P0.x - 230, P0.y + 330, 60],
      see: [P0.x, P0.y, 10],
      fov: 42,
      lines: [
        ['', 'UN peacekeepers came to bring back the power. Under martial law they took our rights away, one amendment at a time.'],
        ['', 'On February 25, 2030, what was left of the government signed the surrender. The war was over.'],
      ],
    },
    {
      place: 'Rice Creek Road',
      hour: 9.6,
      cam: [road[1][0] + 70, road[1][1] - 60, 9],
      cam2: [road[1][0] + 52, road[1][1] - 74, 8],
      see: [road[1][0], road[1][1], 7],
      fov: 38,
      cast: (s, dt) => march(file, road, 7, s, 12, dt),
      lines: [
        ['', 'Now North Korean soldiers walk our roads, for a Chinese command that is said to sit in Asheville.'],
        ['', 'The UN hands out food and medicine, and hands over anyone who resists.'],
      ],
    },
    {
      hour: 9.2,
      cam: [PLACE.CONVOY.x + 95, PLACE.CONVOY.y + 85, 26],
      cam2: [PLACE.CONVOY.x + 60, PLACE.CONVOY.y + 60, 15],
      see: [PLACE.CONVOY.x, PLACE.CONVOY.y, 5],
      fov: 42,
      lines: [['', 'A National Guard unit made it this far before it was wrecked. It left a beat-up radio behind. We took it.']],
    },
    {
      place: 'The cabin above Flag Pond',
      hour: 16.8,
      cam: [C.x + 62, C.y + 62, 24],
      cam2: [C.x + 46, C.y + 50, 15],
      see: [C.x - 4, C.y - 22, 8],
      fov: 42,
      cast: (s, dt) => fireside(dt),
      lines: [
        ['', 'Two brothers, a sister, and the three they married. All six made it to the cabin, and all six are still here.'],
        ['', 'You were prepared: a stove, a full cellar, a garden, and nobody in the valley who knew the way. It is home now, and it is worth defending.'],
        ['', 'You stayed alive by staying quiet. That worked until the food ran low.'],
      ],
    },
    {
      title: 'October 24, 2030',
      wind: 0.6,
      lines: [
        [
          '',
          `There is food for three days. You take ${['derek', 'amanda'].includes(HERO.id) ? 'your' : 'the'} hunting rifle, and go out for a deer with ${first(mateOf())}.`,
        ],
        ['', 'Above Rice Creek Road, before dark.'],
      ],
      ask: [['Go hunting', () => hunt()]],
    },
  ];
};
// The six round the fire
function fireside(dt, who = ['emily', 'brad', 'derek', 'amanda', 'jake', 'rachel']) {
  who.forEach((id, i) => {
    const a = i * 1.047 + 0.4,
      r = 15 + (i % 2) * 3;
    castAt(id, G.camp.x + Math.cos(a) * r, G.camp.y + Math.sin(a) * r, G.camp.x, G.camp.y, dt, { low: i % 3 === 1 });
  });
}
const AFTER_HUNT = got => [
  {
    title: '12:40 at night',
    hiss: 0.5,
    drone: 0.3,
    lines: [
      [
        first(mateOf()),
        got ? 'We left the deer. We can go back for it tomorrow, if they do not find it first.' : 'No deer, but nobody followed us home. I will take that.',
      ],
      [first(opOf()), `${first(HERO.id)}? You awake? Come to the radio room. I am picking something up.`],
    ],
    ask: [['Go to the radio room', () => nightRadio()]],
  },
];
const FLEET_CALL = [
  ['Voice', '…any station, any station. This is a relay on the coast. I will say this once.'],
  ['Voice', 'There is a Navy carrier at sea, with Marines aboard. They are sailing for Virginia Beach, or North Carolina. They are coming back for us.'],
  ['Voice', 'They are blind out there. They need to know what is waiting on land. How many, where, what they carry.'],
  ['Voice', 'If you can count soldiers, count them. If you can reach the coast, bring it. Do not call on this channel, they are liste…'],
];
// The end of the story, and the start of the game
const FINALE = () => [
  { title: '<span class="last">LAST SIGNAL</span>', secs: 4.5, drone: 1, wind: 0.2, cutOut: true },
  {
    title: 'October 25, 2030',
    secs: 6,
    lines: [
      ['', 'A fleet is coming, and it cannot see. There is one family, one old radio, and a valley full of soldiers.'],
      ['', 'It starts here.'],
    ],
  },
];

// ---- Choosing who you are ----
const CAST = ['brad', 'derek', 'jake', 'emily', 'amanda', 'rachel'];
function pickHero() {
  fetchWaterfall();
  UI.cast = true;
  $('cast').hidden = false;
  $('castCards').innerHTML = CAST.map(id => PEOPLE.find(p => p.id === id))
    .map(
      (p, i) =>
        `<button data-hero="${p.id}"><canvas width="300" height="430" aria-hidden="true"></canvas><b>${esc(first(p.id))}</b><i>${esc(cap1(p.skill))}</i><span>${esc(p.bio)}</span><span class="dim">${esc(SKILL[p.skill])}.</span><kbd>${i + 1}</kbd></button>`,
    )
    .join('');
  UI.castAt = performance.now();
  UI.castN = 0;
}
// Their pictures arrive a moment after the shapes, so each is taken a few times
function castPictures(now) {
  if (!UI.cast || !RL.skins || (UI.castN > 5 && now - UI.castAt > 6000)) return;
  const all = $('castCards').querySelectorAll('canvas'),
    i = UI.castN++ % 6,
    p = P(CAST[i]);
  personPicture(all[i], realPerson(p.skill, 'none', { ruck: false }), 0.35, 25);
}
function beHero(id) {
  HERO.id = id;
  UI.cast = false;
  $('cast').hidden = true;
  // only the one you play is at home
  G.teams = G.teams.filter(t => t.people.includes(id));
  const t = G.teams[0],
    p = P(id);
  Object.assign(p, { weapon: 'none', ammo: 0, ruck: false, armor: 0 });
  p.pack = { food: 0, batt: 0, meds: 0, ammo: 0 };
  t.radio = null;
  for (const k in t.bag) t.bag[k] = 0;
  enterHome();
  const at = homeSpot(-4.6, -1.4);
  t.x = at.x;
  t.y = at.y;
  playFilm(PHONE_CALL(), atHome);
}

// ---- Thirty-six hours before ----
const PHONE_CALL = () => {
  const you = first(HERO.id),
    eye = homeSpot(-4.6, -0.4),
    tv = homeSpot(-4.4, -4),
    down = homeSpot(-4.5, -2.4),
    pov = { cam: [eye.x, eye.y, 6.6], fov: 50, hour: 16.8, drone: 0, wind: 0, steady: true, lamps: null },
    // seen until the rendered pictures have come: see waterfall.js
    plain = [
      {
        ...pov,
        see: [tv.x, tv.y, 5.6],
        see2: [down.x, down.y, 4.4],
        secs: 6.5,
        pan: 2.6,
        cutOut: true,
        cast: s => {
          if (s > 0.9 && !FILM.buzz) {
            FILM.buzz = true;
            phoneBuzz();
          }
          phoneInHand(clamp((s - 1.5) / 1.1, 0, 1), s < 1.2 ? 0 : s < 4.6 ? 2 : 3, HERO.id, s);
        },
      },
      {
        ...pov,
        see: [down.x, down.y, 4.4],
        cut: true,
        fov: 36,
        cutOut: true,
        secs: 4.5,
        cast: s => phoneInHand(clamp(1 - (s - 3.3) / 0.8, 0, 1), 3, HERO.id, s + 6.5),
        lines: [[you, 'We need to leave.']],
      },
    ];
  closeReal();
  return [
    { title: '36 hours before the blackout', secs: 4.5, wind: 0, drone: 0.2 },
    {
      place: 'Valley Township, Pennsylvania',
      hour: 16.8,
      cam: [...homeAt(-150, 215), 62],
      cam2: [...homeAt(-60, 175), 44],
      see: [...homeAt(130, -20), 6],
      fov: 46,
      secs: 7,
      drone: 0,
      wind: 0.4,
    },
    ...(openReal(HERO.id) ? waterfallShots() : plain),
  ];
};
// What is worth knowing about each gun, for whoever takes it
const GUN_WORDS = {
  rifle: 'Heavy bullet, and a scope. One careful shot, from far away. It will go through most armor. Slow to load again.',
  ar15: 'Light, quick, thirty in the magazine. Good to two or three hundred meters. A hard plate stops it.',
  shotgun: 'Nothing hits harder across a room. Past sixty meters the shot has spread and slowed too much.',
  lever: 'Ten heavy slugs under the barrel, worked by hand. It hits hard inside a hundred meters and drops fast beyond that. Hard plates stop it.',
  pistol: 'Two pounds, and it stays on the belt. But it is for close up, and any vest stops it.',
};
function openStores() {
  if (UI.kit) return;
  openKit(true);
  freeMouse();
}
function atHome() {
  const t = G.teams[0],
    p = P(HERO.id),
    you = first(HERO.id),
    pt = (u, v) => homeSpot(u, v),
    road = (x, y) => {
      const q = homeAt(x, y);
      return { x: q[0], y: q[1] };
    };
  if (PHONE.g) PHONE.g.visible = false;
  setAfoot(t);
  document.body.classList.add('athome');
  F.who = HERO.id;
  G.t = 16.8 * 60;
  const start = pt(-4.6, -1.5);
  Object.assign(me(), { x: start.x, y: start.y, h: Math.PI / 2 });
  Object.assign(t, start);
  V.fyaw = Math.PI * 0.62;
  V.fpitch = 0.08;
  V.fx3 = 9e4;
  UI.sneak = false;
  UI.gunSaid = null;
  holdMouse();
  hum('drone', 0.12);
  const wheel = () => F.ride && Math.abs(F.ride.v || 0);
  runSteps([
    {
      text: 'Go to the storeroom',
      keys: 'W A S D Mouse',
      why: 'The mouse turns your view, and W walks where you look. The storeroom is through the door past the kitchen.',
      to: pt(1.6, -2.2),
      near: 7,
      say: [you, 'Ruck. Weapon. Food. Then the truck.'],
    },
    {
      text: 'Take the ruck from the bench',
      keys: 'E',
      why: 'Everything you carry takes up spaces. Your pockets hold two. A ruck holds six more, and weighs five pounds itself.',
      to: pt(1.9, 1.1),
      near: 7,
      use: () => {
        wearRuck(t, p, true);
        nextStep();
      },
      label: 'Take the ruck',
    },
    {
      text: 'Open the gun cabinet',
      keys: 'E',
      why: 'Compare them before you choose. A second weapon can come along, if you accept its weight.',
      to: pt(3.7, 0.9),
      near: 7,
      use: () => {
        nextStep();
        openStores();
      },
      label: 'Open the gun cabinet',
    },
    {
      text: 'Choose a weapon',
      guns: true,
      why: 'A bullet slows down and falls as it flies. The curve shows how far it falls below your aim, and the numbers what it has left. What stops it depends on the bullet: soft vests stop pistols, hard plates stop most rifles, and brick stops nearly everything. Click one to take it. You can change your mind.',
      keep: true,
      start: () => openStores(),
      also: () => {
        if (p.weapon !== 'none' && UI.gunSaid !== p.weapon) {
          UI.gunSaid = p.weapon;
          say(you, GUN_WORDS[p.weapon], 9);
        }
        return p.weapon !== 'none';
      },
      done: () => IN.gunOk,
      ok: 'I will take this one',
      can: () => p.weapon !== 'none',
      onOk: () => (IN.gunOk = true),
    },
    {
      text: 'Pack for the road',
      why: 'At least two days of food, one medicine, and spare ammunition. Click things in the stores to pack them, and click them on your side to put them back. Small things go in your pockets, where you reach them quickly. The rest goes in the ruck.',
      keep: true,
      list: () => [
        [p.pack.food >= 2, 'Two days of food'],
        [p.pack.meds >= 1, 'One medicine'],
        [p.pack.ammo > usualAmmo(p.weapon), `One more ${WEAPONS[p.weapon].pack ? WEAPONS[p.weapon].pack[0] : 'magazine'} than your belt holds`],
      ],
      done: () => p.pack.food >= 2 && p.pack.meds >= 1 && p.pack.ammo > usualAmmo(p.weapon),
    },
    {
      text: 'Mind the weight',
      why: 'Up to thirty pounds slow nobody down. Every pound above that costs you speed, on every mile. What else is worth it? Armor is eighteen pounds, and stops what would kill you. Water is heavy, and a filter is not.',
      keep: true,
      list: () => {
        const lb = Math.round(wornPounds(p) + sharedPounds(t)),
          slow = Math.round((1 - burden(t)) * 100);
        return [[!slow, slow ? `${lb} pounds: you walk ${slow}% slower` : `${lb} pounds: no slower than with nothing`]];
      },
      ok: 'I am packed',
      onOk: () => {
        openKit(false);
        holdMouse();
        me().mag = Math.min(p.ammo, GUNS[p.weapon].mag);
        nextStep();
        const slow = burden(t) < 0.93;
        say(you, slow ? 'Heavy. I will feel every mile of this. Truck.' : 'That will do. Truck.');
      },
      done: () => false,
    },
    {
      text: 'Go to the garage',
      keys: 'W A S D',
      why: 'Through the other door of the storeroom. The truck is ready to go.',
      to: pt(6.6, -1.2),
      near: 8,
    },
    {
      text: 'Get in the truck',
      keys: 'E',
      to: pt(7.2, 0.6),
      near: 13,
      use: () => {
        const no = getIn(HOME.truck);
        if (no) return void say(you, no);
        V.fyaw = wrap(Math.PI - HOME.truck.h);
        V.fx3 = 9e4;
        HOME.door.go = true;
        nextStep();
      },
      label: 'Get in the F-150',
    },
    {
      text: 'Drive out of the garage',
      keys: 'W',
      why: 'W is the gas, S the brake, and backward once you stand still. The door is opening.',
      to: road(RANCH[0] + 42.5, -34),
      near: 20,
      say: [you, 'Come on, come on.'],
      done: () => HOME.door.up >= 1 && nearTo([HOME.x + RANCH[0] + 42.5, HOME.y - 34], 22),
    },
    {
      text: 'Turn left into the street',
      keys: 'W + A',
      why: 'A and D steer. Turning is easier at low speed: let go of W before a bend. On the lawn the truck is slower than on the road.',
      to: road(250, 0),
      near: 34,
    },
    {
      text: 'Follow the street down to the stop sign',
      keys: 'W A D',
      why: 'The speed is in kilometers an hour, at the bottom. The view swings round behind the truck by itself, and the mouse looks to the side.',
      to: road(724, 742),
      near: 60,
      say: [you, 'Nobody else knows yet. Look at them.'],
    },
    {
      text: 'Stop at the sign',
      keys: 'S',
      why: 'An engine is heard from far away, and a crash is heard further. Later, driving slowly may save your life.',
      to: road(724, 742),
      near: 75,
      also: () => wheel() < 4,
      no: 'Brake. S.',
      hold: 0.3,
    },
    {
      text: 'Turn right, and leave Valley Township',
      keys: 'W + D',
      why: 'Take the main road west.',
      to: road(330, 800),
      near: 45,
      say: [you, 'Ten hours to the mountains, if the roads stay open.'],
    },
    { text: '', start: () => afterHome() },
  ]);
}
function afterHome() {
  IN = null;
  coach(null);
  $('blink').style.cssText = 'transition:none;opacity:1';
  leaveField(' ');
  toastT = 0;
  leaveHome();
  document.body.classList.remove('athome');
  storyGame();
  playFilm(BRIDGE());
  blink();
}

// ---- The hunt ----
// Rice Creek Road below the camp, and the ways above it
const PATROL_ROAD = [
    [2150, 5769],
    [2010, 5795],
    [1881, 5825],
    [1740, 5850],
  ],
  HUNT = { start: [1850, 5190], run: [1885, 5330], sneak: [1916, 5504], deer: [1878, 5633], hide: [1969, 5612], patrolSpeed: 13, near: 16 };
// Who the player is, who goes hunting with them, and who has the night at the radio
const HERO = { id: 'emily' },
  mateOf = () => (HERO.id === 'brad' ? 'emily' : 'brad'),
  opOf = () => (HERO.id === 'rachel' ? 'jake' : 'rachel');
let IN = null; // the lesson now: {steps, i, s, ...}
const me = () => F.men.find(m => m.id === HERO.id) || F.men[0],
  nearTo = (p, r) => !!me() && Math.hypot(me().x - p[0], me().y - p[1]) < r;
function say(who, words, secs = sayTime(words)) {
  $('say').innerHTML = `<b>${esc(who)}</b> ${keyWords(esc(words))}`;
  $('say').hidden = false;
  $('say').until = performance.now() + secs * 1000;
}
const caps = k =>
  k
    .split(' ')
    .map(c => `<kbd>${esc(/^([A-Z]|Shift|Space|Tab)$/.test(c) ? keyName(c === 'Space' ? ' ' : c.toLowerCase()) : c.replace(/_/g, ' '))}</kbd>`)
    .join(' ');
function coach(q, n, of) {
  $('coach').hidden = !q;
  if (!q) return;
  const list = q.list
      ? `<ul>${q
          .list()
          .map(([ok, w]) => `<li class="${ok ? 'k-good' : ''}">${ok ? '✓' : '○'} ${esc(w)}</li>`)
          .join('')}</ul>`
      : '',
    go = q.ok ? `<button data-in="ok" class="on" ${q.can && !q.can() ? 'disabled' : ''}>${esc(q.ok)}</button>` : '',
    h = `<div class="dim small">${n} of ${of}</div><b>${esc(q.text)}</b>${q.keys ? `<div class="keys">${caps(q.keys)}</div>` : ''}${q.why ? `<p>${keyWords(esc(q.why))}</p>` : ''}${list}<div class="row">${go}<button data-in="next" class="small">Skip this${UI.intro ? keyWords(' (N)') : ''}</button><button data-in="all" class="small">${UI.intro ? 'Skip the intro' : 'Stop the lessons'}</button>${UI.intro ? '<button data-in="set" class="small">Settings</button>' : ''}</div>`;
  if ($('coach').now !== h) $('coach').innerHTML = $('coach').now = h;
}
function runSteps(steps) {
  IN = { steps, i: -1, s: 0, held: 0 };
  nextStep();
}
function nextStep() {
  IN.i++;
  IN.s = IN.held = 0;
  IN.miss = 0;
  const q = IN.steps[IN.i];
  if (!q) return;
  if (q.start) q.start();
  if (q.say) say(...q.say);
  if (IN && IN.steps[IN.i] === q && !q.quiet) coach(q, IN.i + 1, IN.steps.length);
}
function hunt() {
  endScene();
  const mate = first(mateOf()),
    you = first(HERO.id),
    p = P(HERO.id);
  if (p.weapon !== 'rifle') arm(p, 'rifle', 20);
  const t = pairUp(HERO.id, mateOf());
  goWith(t);
  toastT = 0;
  t.x = HUNT.start[0];
  t.y = HUNT.start[1];
  fEnter(t);
  F.who = HERO.id;
  G.t = 15.8 * 60;
  V.fyaw = Math.atan2(HUNT.run[0] - t.x, -(HUNT.run[1] - t.y)) - 0.7; // not quite the way to go, so there is a reason to look round
  V.fx3 = 9e4;
  UI.sneak = false;
  DEER.at = null;
  UI.got = false;
  hum('wind', 0.5);
  let yaw0 = V.fyaw,
    said = 0;
  const point = p => ({ x: p[0], y: p[1] });
  runSteps([
    {
      text: 'Look round',
      keys: 'Mouse',
      why: 'Arrow keys work too.',
      say: [mate, `Quiet morning, quiet evening. I do not like quiet. Which way, ${you}?`],
      start: () => (yaw0 = V.fyaw),
      done: () => Math.abs(wrap(V.fyaw - yaw0)) > 0.5,
    },
    {
      text: 'Walk to the mark',
      keys: 'W A S D',
      to: point(HUNT.start.map((v, i) => lerp(v, HUNT.run[i], 0.45))),
      say: [you, 'Downhill. They come to the creek before dark.'],
    },
    {
      text: 'Run to the next one',
      keys: 'Shift + W',
      why: 'Running is quick, and heard from far away.',
      to: point(HUNT.run),
      say: [you, 'Hurry while we are high up. Nobody hears us here.'],
    },
    {
      text: 'Sneak the last part',
      keys: 'Z',
      why: 'Sneaking is slow, low and quiet. Press Z again to stand up.',
      to: point(HUNT.sneak),
      say: [you, 'Now slowly. Get down, and stay out of the open.'],
      near: 8, // from here nothing stands between you and the deer
      also: () => UI.sneak,
      no: 'You are standing up. Press Z to sneak.',
    },
    {
      text: 'Shoot the deer',
      keys: 'Right_mouse then Left_mouse',
      why: 'Hold the right button to look through the scope, and press the left one to shoot. The mouse wheel zooms.',
      shoot: true,
      start: () => Object.assign(DEER, { at: { x: HUNT.deer[0], y: HUNT.deer[1], h: 1.1 }, mood: 'graze', s: 0 }),
      mark: () => DEER.at && DEER.mood !== 'gone' && DEER.at,
      say: [you, 'There, by the water. Hold your breath.'],
      done: () => DEER.mood === 'gone' || DEER.mood === 'down',
    },
    {
      text: 'Hide in the brush above the road',
      keys: 'Z',
      why: 'A shot carries across the whole valley. In thick brush, lying still, you are hard to see.',
      to: point(HUNT.hide),
      start: () => {
        UI.got = DEER.mood === 'down';
        IN.wait = true;
        say(
          mate,
          UI.got
            ? 'Good shot. And everyone in the valley heard it. Leave it. Get to the brush, now.'
            : 'It is gone. And everyone in the valley heard that. Get to the brush, now.',
        );
      },
      also: () => UI.sneak && me().v < 1,
      no: 'Stay low and keep still here.',
    },
    {
      text: 'Look at them through the binoculars',
      keys: 'B',
      why: 'Put them in the middle of the view and count. What you count is what your people can report.',
      start: patrolComes,
      also: () => V.glass && lookAtPatrol(0.12),
      hold: 2,
      mark: patrolMark,
      say: [mate, 'There, on the road. Stay down.'],
    },
    {
      text: 'Hold your sights on one, and do not shoot',
      keys: 'Right_mouse',
      why: 'Press B to put the binoculars away first.',
      start: () => {
        say(you, 'Six of them. The one with the antenna can call for more. I have a clear shot.');
      },
      also: () => V.ads && !V.glass && lookAtPatrol(0.07),
      hold: 1.6,
      mark: patrolMark,
    },
    {
      text: 'Let them pass',
      keys: 'Z',
      why: 'If you must fight, hit from cover and run before the others come. If the count is against you, let them walk.',
      say: [mate, 'Not today. Two of us and that many of them. We fire once and they hunt us all night. Let them go.'],
      done: () => IN.s > 8 && (!IN.patrol || IN.patrol.d > IN.patrol.full),
    },
    { text: '', start: () => afterHunt() },
  ]);
  IN.onFire = () => {
    if (performance.now() - said < 4000 || (IN.s < 1.5 && !IN.patrol)) return;
    said = performance.now();
    say(mate, IN.patrol ? 'Do not. Not with that many of them.' : 'Save it. A shot is heard for miles.');
  };
}
function pairUp(...ids) {
  const L = [...new Set(ids.map(id => G.teams.find(t => t.people.includes(id))))];
  for (const t of L) Object.assign(t, { x: G.camp.x, y: G.camp.y }); // a scene may have moved them
  if (L.length > 1) group(L);
  return G.teams.find(t => t.people.includes(ids[0]));
}
function afterHunt() {
  const got = UI.got;
  IN = null;
  coach(null);
  leaveField(' ');
  toastT = 0;
  $('toast').textContent = '';
  G.patrols = [];
  playFilm(AFTER_HUNT(got));
}
function endScene() {
  // out of a scene by one of its buttons
  FILM.next = null;
  endFilm();
}
// The patrol comes along the road by itself, at the pace of soldiers
function patrolComes() {
  const p = HUNT.home;
  G.t = 16.2 * 60;
  Object.assign(p, { x: PATROL_ROAD[0][0], y: PATROL_ROAD[0][1], n: 6, mode: 'route', path: [], fight: null, note: 0, truck: false });
  G.patrols = [p];
  IN.patrol = { p, d: 0, full: PATROL_ROAD.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - PATROL_ROAD[i - 1][0], q[1] - PATROL_ROAD[i - 1][1]) : 0), 0) - 5 };
  F.foes = [];
  G.trucks = G.trucks.filter(q => q.owner !== p.id);
}
const patrolMark = () => IN.patrol && !V.glass && !V.ads && IN.patrol.p;
function lookAtPatrol(wide) {
  const o = cam3.position,
    d = cam3.getWorldDirection(V.v);
  return F.foes.some(f => {
    if (f.dead || !f.seen) return false;
    const x = f.x - o.x,
      y = hAt(f.x, f.y) + 6 - o.y,
      z = f.y - o.z;
    return (x * d.x + y * d.y + z * d.z) / Math.hypot(x, y, z) > Math.cos(wide * clamp(V.sF / 20, 0.3, 1.5));
  });
}
function introStep(dt) {
  // every frame while a lesson is played, before people move
  if (!IN || FILM.on) return;
  const q = IN.steps[IN.i];
  if (!q) return;
  if (UI.field && !q.shoot && F.trigger) {
    F.trigger = false;
    if (IN.onFire) IN.onFire();
  }
  if (IN.patrol) movePatrol(dt);
  if (STAGE) homeStep(dt);
  if (UI.field) deerStep(dt, q);
  if (q.list || q.can) coach(q, IN.i + 1, IN.steps.length); // these change as you go
  if (!UI.speed && UI.field) return;
  IN.s += dt;
  let ok = true;
  if (q.to) ok = nearTo([q.to.x, q.to.y], q.near || HUNT.near);
  const also = !q.also || q.also();
  if (q.no && ok && !also && IN.s > 1 && performance.now() > (IN.noT || 0)) {
    IN.noT = performance.now() + 6000;
    say(first(HERO.id), q.no);
  }
  if (q.done) ok = q.done();
  else if (q.use) ok = false; // E does it
  ok = ok && also;
  IN.held = ok ? IN.held + dt : 0;
  if (ok && IN.held >= (q.hold || 0) && IN.s > 0.4) nextStep();
}
function movePatrol(dt) {
  const w = IN.patrol,
    p = w.p;
  if (p.fight || UI.field.people.length < 2 || F.men.some(m => m.down)) {
    // seen: a breath of darkness, and once more from the brush
    p.fight = null;
    F.foes = [];
    const t = UI.field;
    t.x = HUNT.hide[0];
    t.y = HUNT.hide[1];
    fEnter(t);
    F.who = HERO.id;
    UI.sneak = true;
    V.glass = false;
    blink();
    say(first(mateOf()), 'They would have seen us there. Once more: down, in the brush, and still.');
    while (IN.steps[IN.i].start !== patrolComes) IN.i--;
    IN.i--;
    nextStep();
    return;
  }
  w.d += dt * HUNT.patrolSpeed * (['Let them pass'].includes(IN.steps[IN.i].text) ? 1.25 : w.d > w.full * 0.55 ? 0 : 1);
  const at = along(PATROL_ROAD, w.d);
  p.x = at.x;
  p.y = at.y;
  const on = along(PATROL_ROAD, w.d + 60);
  p.path = w.d > w.full ? [] : [{ x: on.x, y: on.y }];
}
function blink() {
  const b = $('blink');
  b.style.transition = 'none';
  b.style.opacity = 1;
  setTimeout(() => {
    b.style.transition = 'opacity 1.2s';
    b.style.opacity = 0;
  }, 350);
}
// Marks where to go, and what to look at, over the picture on foot
function introMarks(c) {
  const q = IN && IN.steps[IN.i];
  if (!q || !me()) return;
  const p = q.to || (q.mark && q.mark());
  if (!p) return;
  const m = proj(p.x, p.y, q.to ? 14 : 15),
    x = m.x,
    y = m.y,
    d = Math.hypot(p.x - me().x, p.y - me().y);
  if (q.mark && (V.ads || V.glass)) return;
  if (!m.ok || x < 20 || x > V.W - 20 || y < 20 || y > V.H - 20) {
    edge(c, p, me(), Math.round(d / LIFE) + ' m', '#ff7a3d', 13);
    return;
  }
  c.fillStyle = '#ff7a3d';
  c.strokeStyle = '#1a2420';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x - 8, y - 13);
  c.lineTo(x + 8, y - 13);
  c.closePath();
  c.fill();
  c.stroke();
  halo(c, q.label && d < q.near + 2 ? keyName('e', 'foot') + ': ' + q.label : Math.round(d / LIFE) + ' m', x, y - 20, '#ffc7a6', 13);
}

// ---- The deer ----
const DEER = { at: null, g: null, mood: 'graze', s: 0 };
function realDeer() {
  const g = new THREE.Group(),
    coat = wear('#7d5f42'),
    pale = wear('#cdbfa6'),
    dark = wear('#3a2d22'),
    part = (geo, mat, x, y, z, rx, p = g) => {
      const o = new THREE.Mesh(geo, mat);
      o.position.set(x, y, z);
      o.rotation.x = rx || 0;
      o.castShadow = o.receiveShadow = true;
      p.add(o);
      return o;
    },
    C = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
  part(C(1.25, 1.05, 4.6, 10), coat, 0, 5.1, 0, Math.PI / 2);
  part(new THREE.SphereGeometry(1.25, 10, 8), coat, 0, 5.15, 2.1).scale.set(1, 1.1, 1);
  part(new THREE.SphereGeometry(1.2, 10, 8), coat, 0, 5.25, -2.1).scale.set(1, 1.05, 1);
  part(C(0.8, 0.9, 3.4), pale, 0, 4.55, 0, Math.PI / 2);
  part(C(0.32, 0.12, 1.3, 6), pale, 0, 5.2, -3.4, 0.5);
  const neck = (g.neck = new THREE.Group());
  neck.position.set(0, 5.6, 2.7);
  g.add(neck);
  part(C(0.5, 0.95, 3.1), coat, 0, 1.4, 0.3, 0.2, neck);
  part(new THREE.SphereGeometry(0.68, 9, 7), coat, 0, 3.1, 0.8, 0, neck).scale.set(0.9, 0.95, 1.2);
  part(C(0.3, 0.52, 1.5, 7), coat, 0, 2.85, 1.8, Math.PI / 2 + 0.2, neck);
  part(new THREE.SphereGeometry(0.3, 7, 6), dark, 0, 2.7, 2.55, 0, neck);
  for (const s of [-1, 1]) {
    const e = part(new THREE.ConeGeometry(0.3, 1.2, 6), coat, s * 0.75, 3.75, 0.45, 0, neck);
    e.rotation.z = -s * 0.9;
  }
  g.legs = [];
  for (const [x, z] of [
    [-0.6, 2],
    [0.6, 2],
    [-0.6, -2.2],
    [0.6, -2.2],
  ]) {
    const h = new THREE.Group();
    h.position.set(x, 4.6, z);
    g.add(h);
    part(C(0.5, 0.26, 2.3, 7), coat, 0, -1.1, 0, 0, h);
    part(C(0.24, 0.17, 2.3, 6), coat, 0, -3.3, 0, 0, h);
    part(C(0.2, 0.24, 0.35, 6), dark, 0, -4.45, 0.05, 0, h);
    g.legs.push(h);
  }
  return g;
}
function deerStep(dt, q) {
  const D = DEER;
  if (!D.at) return;
  D.s += dt;
  // a round counts when it passes through the body
  for (const s of F.shots) {
    if (s.foe || s.deer) continue;
    s.deer = true;
    if (D.mood === 'down' || D.mood === 'gone' || !q.shoot) continue;
    const z = hAt(D.at.x, D.at.y) + 5.1 * FIELD.scale,
      z1 = s.z1 ?? hAt(s.x1, s.y1),
      d = [s.x1 - s.x0, s.y1 - s.y0, z1 - s.z0],
      e = [D.at.x - s.x0, D.at.y - s.y0, z - s.z0],
      l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1,
      k = clamp((d[0] * e[0] + d[1] * e[1] + d[2] * e[2]) / l2, 0, 1),
      off = Math.hypot(e[0] - d[0] * k, e[1] - d[1] * k, e[2] - d[2] * k);
    if (off < 2.8) Object.assign(D, { mood: 'down', s: 0 });
    else if (++IN.miss >= 2) {
      Object.assign(D, { mood: 'run', s: 0 });
      D.at.h = Math.atan2(D.at.x - me().x, D.at.y - me().y);
    } else {
      Object.assign(D, { mood: 'look', s: 0 });
      say(first(HERO.id), 'Missed. It has not gone yet. Again, slowly.');
    }
  }
  if (D.mood === 'run') {
    D.at.x += Math.sin(D.at.h) * 42 * dt;
    D.at.y += Math.cos(D.at.h) * 42 * dt;
    if (D.s > 3.5) D.mood = 'gone';
  }
}
function drawDeer(dt) {
  const D = DEER;
  if (!D.at || !UI.intro || FILM.on || D.mood === 'gone') {
    if (D.g) D.g.visible = false;
    return;
  }
  if (!D.g) FG.add((D.g = realDeer()));
  const g = D.g,
    soft = (o, k, to, rate) => (o[k] += (to - o[k]) * (1 - Math.exp(-dt * rate))),
    fall = D.mood === 'down' ? clamp(D.s / 0.7, 0, 1) ** 2 : 0,
    run = D.mood === 'run';
  g.visible = true;
  g.scale.setScalar(FIELD.scale);
  g.position.set(D.at.x, hAt(D.at.x, D.at.y) + (run ? Math.abs(Math.sin(D.s * 9)) * 2.2 : fall * 0.9), D.at.y);
  g.rotation.set(0, D.at.h, fall * 1.45, 'YXZ');
  soft(g.neck.rotation, 'x', D.mood === 'graze' ? (Math.sin(D.s * 0.6) > -0.3 ? 1.9 : 0.1) : 0, 4);
  g.legs.forEach((l, i) => (l.rotation.x = run ? Math.sin(D.s * 9 + (i > 1 ? 2 : 0)) * 0.9 : 0));
}

// ---- The night at the radio ----
const CALL = { freq: 147.33, near: 0.03 };
function nightRadio() {
  endScene();
  if (UI.field) leaveField(' ');
  toastT = 0;
  G.t = 40;
  G.camp.freq = 145.1;
  G.signals = [];
  showRoom(true);
  let yaw0 = 0;
  const clear = () => clamp(1 - Math.abs(G.camp.freq - CALL.freq) / 0.9, 0, 1);
  runSteps([
    {
      text: 'Look round the radio room',
      keys: 'Drag',
      why: 'Hold the mouse button and move. A and D turn too.',
      say: [first(opOf()), 'Mind the wire. It has been hissing all night, and then this.'],
      start: () => (yaw0 = TV.yaw),
      done: () => Math.abs(TV.yaw - yaw0) > 0.25,
    },
    {
      text: 'Sit down at the radio',
      keys: 'Click',
      why: 'Click the green set on the table. Everything in here is used that way.',
      done: () => UI.focus === 'radio',
    },
    {
      text: 'Find the voice',
      keys: 'Drag_the_dial',
      why: 'Move the red line along the dial, or press − and +. The hiss thins out as you come closer.',
      say: [first(opOf()), 'It is weak. Somewhere above 147. Slowly.'],
      radio: true,
      start: () => hum('drone', 0.15),
      also: () => {
        const k = clear();
        hum('hiss', 1 - k * 0.8, 0.2);
        const n = Math.round(k * 10);
        if (IN.bars !== n) {
          IN.bars = n;
          $('say').innerHTML =
            `<b>Signal</b> <span class="mono">${'▮'.repeat(n)}${'▯'.repeat(10 - n)}</span> ${n > 8 ? 'Almost.' : n > 4 ? 'There is a voice in it.' : 'Only hiss.'}`;
          $('say').hidden = false;
          $('say').until = 1 / 0;
        }
        return Math.abs(G.camp.freq - CALL.freq) <= CALL.near;
      },
      hold: 0.5,
    },
    {
      text: 'Listen',
      start: () => {
        G.camp.freq = CALL.freq;
        drawRoom(true);
        hum('hiss', 0.3);
        beep('voice', 'coast');
        IN.said = -1;
      },
      done: () => {
        if (performance.now() > ($('say').until === 1 / 0 ? 0 : $('say').until) || IN.said < 0) {
          IN.said++;
          const l = FLEET_CALL[IN.said];
          if (!l) return true;
          say(l[0], l[1]);
        }
        return false;
      },
    },
    { text: 'Answer, or stay silent?', quiet: true, start: cutOff },
  ]);
}
function cutOff() {
  coach(null);
  hum('hiss', 1, 0.05);
  $('say').innerHTML =
    `<b>${first(opOf())}</b> It is gone. They are on it. Do we answer?<div class="row"><button class="big on" data-do="quiet">Stay silent</button><button class="big" data-do="call">Reach for the microphone</button></div>`;
  $('say').hidden = false;
  $('say').until = 1 / 0;
}
function callChoice(call) {
  $('say').innerHTML = '';
  IN = null;
  say(
    first(opOf()),
    call
      ? 'No! Every call we make, they take a bearing on it. Two or three of those, and they know which hill we are on.'
      : 'Good. Every call we make, they take a bearing on it. Two or three of those, and they know which hill we are on.',
  );
  hum('hiss', 0.2, 2);
  const go = () => {
    if (!UI.intro || FILM.on) return;
    $('say').hidden = true;
    playFilm(FINALE(), realGame);
  };
  UI.introT = setTimeout(go, window.__still ? 0 : 6500);
}
// ---- Start and end ----
function storyGame() {
  // a game of its own for each part of the story, empty of soldiers
  newGame(2030);
  UI.intro = true; // from here on nothing is saved until the real game begins
  G.wx = 'fair';
  resetUI();
  hideTitle();
  document.body.classList.add('intro');
  const home = G.patrols[0];
  G.patrols = [];
  G.trucks = G.trucks.filter(q => !q.owner);
  G.posts = [];
  HUNT.home = home;
  if (V.flat) $('bFlat').click();
  setSpeed(1);
}
function startIntro() {
  storyGame();
  pickHero();
}
function closeIntro() {
  clearTimeout(UI.introT);
  UI.cast = false;
  $('cast').hidden = true;
  if (UI.kit) openKit(false);
  if (PHONE.g) PHONE.g.visible = false;
  IN = null;
  FILM.next = null;
  endFilm();
  stopHum();
  coach(null);
  $('say').hidden = true;
  DEER.at = null;
  drawDeer(0);
  if (UI.room) showRoom(false);
  if (UI.field) leaveField(' ');
  leaveHome();
  document.body.classList.remove('athome');
  UI.intro = false;
  document.body.classList.remove('intro');
}
function realGame() {
  closeIntro();
  begin();
  $('toast').textContent = ''; // the lessons say it
  G.guide = { i: 0 };
  guideStep();
}
$('film').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) filmOn();
  else if (b.dataset.film === 'skip') filmSkip();
  else if (b.dataset.film === 'all') realGame();
  else if (b.dataset.ask) FILM.shots[FILM.i].ask[+b.dataset.ask][1]();
});
$('cast').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.hero) beHero(b.dataset.hero);
  else realGame();
});
$('coach').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.in === 'set') return openSettings();
  if (b.dataset.in === 'ok') return IN.steps[IN.i].onOk();
  if (!UI.intro) {
    if (b.dataset.in === 'all') G.guide = null;
    else G.guide.i++;
    delete UI.guideAt;
    guideStep();
  } else if (b.dataset.in === 'all') realGame();
  else skipStep();
});
$('say').addEventListener('click', e => {
  if (e.target.dataset.do) callChoice(e.target.dataset.do === 'call');
});
function skipStep() {
  // a lesson skipped still leaves the story where it would have been
  const q = IN.steps[IN.i];
  if (UI.kit && !(IN.steps[IN.i + 1] || {}).keep) openKit(false);
  if (STAGE && q.text === 'Choose a weapon' && P(HERO.id).weapon === 'none') giveWeapon(UI.field, P(HERO.id), 'rifle');
  if (q.to && F.ride) {
    // the truck comes along
    const T = F.ride;
    HOME.door.go = true;
    HOME.door.up = Math.max(HOME.door.up, 0.99);
    const [x, y] = [q.to.x - HOME.x, q.to.y - HOME.y],
      on = (IN.steps[IN.i + 1] || {}).to;
    Object.assign(T, { x: q.to.x, y: q.to.y, v: 0 });
    T.h = y < -10 ? 0 : on ? (x > 600 && y > 700 ? 0 : Math.atan2(on.x - q.to.x, y < 10 ? 0 : on.y - q.to.y)) : -Math.PI / 2;
    for (const m of F.men) Object.assign(m, { x: T.x, y: T.y });
    UI.field.x = T.x;
    UI.field.y = T.y;
    V.fyaw = wrap(Math.PI - T.h);
    V.fx3 = 9e4;
    blink();
  } else if (q.to && UI.field) {
    const t = UI.field;
    t.x = q.to.x;
    t.y = q.to.y;
    fEnter(t);
    F.who = HERO.id;
    V.fx3 = 9e4;
    blink();
  }
  if (q.use) return q.use();
  if (q.shoot) DEER.mood = 'gone';
  if (q.text.startsWith('Sit')) focusTent('radio');
  nextStep();
}
// Keys: a scene takes them all, a lesson leaves only those it teaches
function introKey(k) {
  if (!UI.intro && !FILM.on) return false;
  if (UI.cast) {
    if (+k >= 1 && +k <= 6) beHero(CAST[+k - 1]);
    return true;
  }
  if (FILM.on) {
    if (k === ' ' || k === 'enter') {
      const b = $('filmAsk').querySelector('button');
      if (b && FILM.shots[FILM.i].ask.length === 1) b.click();
      else filmOn();
    } else if (+k >= 1 && $('filmAsk').children[k - 1]) $('filmAsk').children[k - 1].click();
    else if (k === 'escape') filmSkip();
    return true;
  }
  if (k === 'n') {
    if (IN && IN.steps[IN.i] && !IN.steps[IN.i].quiet) skipStep();
    return true;
  }
  if (UI.kit) {
    // with the stores open only the lesson and its button matter
    if (k === 'k' || k === 'escape') {
      const q = IN && IN.steps[IN.i];
      if (q && q.keep) say(first(HERO.id), 'Not yet. First I pack.');
    }
    return true;
  }
  if (STAGE && k === 'e') {
    const q = IN && IN.steps[IN.i];
    if (q && q.use && nearTo([q.to.x, q.to.y], q.near + 2)) q.use();
    return true;
  }
  if (UI.room) return !['a', 'd', 'w', 's', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k);
  return !['w', 'a', 's', 'd', 'shift', 'z', 'b', 'x', 'r', '+', '-', '=', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', ',', '.'].includes(k);
}

// ---- The first lessons on the map, in the real game ----
const pairOf = () => {
  const a = G.teams.find(t => t.people.includes('emily')),
    b = G.teams.find(t => t.people.includes('derek'));
  return a && a === b ? a : null;
};
const GUIDE = [
  {
    text: 'Look over the valley',
    keys: 'W A S D Wheel',
    why: 'This is your map. Q and E turn it. Time stands still until you let it run.',
    at: () => [V.tx, V.ty, V.D, V.yaw],
    done: o => Math.hypot(V.tx - o[0], V.ty - o[1]) > 60 || Math.abs(V.D - o[2]) > 60 || Math.abs(V.yaw - o[3]) > 0.3,
  },
  {
    text: 'Pick Emily and Derek',
    keys: '1 Shift + 3',
    why: 'They know people in Flag Pond. Click a name on the left, then hold Shift and click the other.',
    done: () => !!pairOf() || ['emily', 'derek'].every(id => sels().some(t => t.people.includes(id))),
  },
  { text: 'Put them in one group', keys: 'G', why: 'A group walks together. Small groups are harder to see.', done: () => !!pairOf() },
  {
    text: 'Give them a walkie-talkie',
    keys: 'K',
    why: 'Open the Kit and choose one under Radio. Without a radio you hear nothing until they come home.',
    skip: () => !pairOf(),
    done: () => !!pairOf()?.radio,
  },
  {
    text: 'Send them to Flag Pond',
    keys: 'Right_click',
    why: 'Right-click Flag Pond on the map and choose to meet the people there.',
    skip: () => !pairOf(),
    look: () => PLACE.FLAGPOND,
    done: () => (pairOf()?.tasks || []).some(k => k.kind === 'meet') || (pairOf()?.plan || []).some(k => k.kind === 'meet'),
  },
  {
    text: 'Visit Jake in the radio room',
    keys: 'R',
    why: 'Calls arrive there. The enemy hears them too, so keep them short.',
    done: () => UI.room,
  },
  {
    text: 'Make a better key',
    keys: 'Click',
    why: 'Your code word is VALLEY, one ordinary word. Click the green codebook on the table and make a new key.',
    done: () => keyOf(G.key).key !== 'VALLEY',
  },
  {
    text: 'Let time run',
    keys: 'Space',
    why: 'Leave the radio with R first. Space stops time again, whenever you need to think.',
    at: () => G.t,
    done: o => !UI.room && G.t > o + 6,
  },
  {
    text: 'The rest is up to you',
    why: 'Your five objectives are on the right. Reach the town, find who resists, scout the enemy, and keep watch over the gap. To walk with someone, pick them and press V.',
    at: () => performance.now(),
    done: o => performance.now() - o > 25000,
  },
];
function guideStep() {
  if (UI.intro || UI.title || !G.guide) {
    if (!UI.intro && !$('coach').hidden) coach(null);
    return;
  }
  const g = G.guide;
  let q = GUIDE[g.i];
  while (q && q.skip && q.skip()) q = GUIDE[++g.i];
  if (!q) {
    G.guide = null;
    coach(null);
    return;
  }
  if (!UI.guideAt || UI.guideAt.i !== g.i) {
    UI.guideAt = { i: g.i, o: q.at && q.at() };
    if (q.look && !UI.room && !UI.field && !WATCH.on) {
      V.tx = q.look().x;
      V.ty = q.look().y;
      V.D = 1300;
    }
  }
  if (q.done(UI.guideAt.o)) {
    g.i++;
    guideStep();
    return;
  }
  if (UI.field || UI.kit) $('coach').hidden = !UI.kit;
  else coach(q, g.i + 1, GUIDE.length);
}
setInterval(() => {
  const b = $('say');
  if (!b.hidden && b.until && performance.now() > b.until) b.hidden = true;
}, 200);
