// The story intro, which also teaches the game. Three layers:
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
        g.connect(AC.destination);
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
const hushed = () => ['hiss', 'wind', 'drone'].forEach(k => hum(k, 0, 0.8));

// ---- Scenes ----
// A shot: cam and cam2 are where the camera starts and ends, see and see2 what it looks at, each [x, y, height above the ground].
// hour is the time of day, lines are [who, words], and cast(s, dt) puts people in the picture after s seconds.
const FILM = { on: false, shots: [], i: 0, s: 0, line: 0, lineS: 0, next: null, props: [] };
const sayTime = w => clamp(1.4 + w.length * 0.055, 2.6, 9);
function inScene(t) {
  // on foot without a player: the scene decides where the view is
  if (UI.room) showRoom(false);
  if (UI.field !== t) stepOut(t);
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
  if (!q) {
    endFilm();
    return;
  }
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
  $('film').classList.toggle('black', !q.see);
  $('film').classList.toggle('titlecard', !!q.title);
  $('filmFade').style.opacity = q.see && !q.cut ? 1 : 0;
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
  $('filmSay').innerHTML = l ? (l[0] ? `<b>${esc(l[0])}</b> ` : '') + esc(l[1]) : FILM.line && !q.hush ? $('filmSay').innerHTML : '';
  if (!l && q.ask) askNow(q);
  return !!l;
}
function askNow(q) {
  if (FILM.asked === q) return;
  FILM.asked = q;
  $('filmAsk').innerHTML = q.ask.map((a, i) => `<button class="big ${i ? '' : 'on'}" data-ask="${i}">${esc(a[0])}</button>`).join('');
}
function endFilm() {
  if (!FILM.on) return;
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
      FILM.line = (q.lines || []).length - 1;
      $('filmSay').innerHTML = '';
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
    const role = TROOPS.coalition.squad[i % 8];
    putPerson('foe', ROLES[role].gun === 'dshk' ? 'ak' : roleGun(role), m, dt, { vest: true, role });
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
  putPerson(p.skill, o.bare ? 'none' : p.weapon, m, dt, { who: o.bare ? null : undefined, ruck: null });
};
FILM.own = {};

// ---- The words and pictures ----
const NIGHT_LAMP = [1.25, 0.78, 0.36],
  COLD_LAMP = [1.0, 1.05, 1.15];
const OPENING = () => {
  const C = G.camp,
    file = [],
    road = PATROL_ROAD.slice().reverse(),
    P0 = PLACE.FLAGPOND,
    T = PLACE.TRUCKSTOP;
  return [
    {
      lines: [
        ['', 'It began in early 2027. China took Taiwan. Russia broke Ukraine. North Korea crossed into the South.'],
        ['', 'Then the lights went out across America, and stayed out for six months.'],
      ],
      wind: 0.2,
    },
    {
      place: 'Flag Pond, Tennessee',
      hour: 17.9,
      cam: [P0.x - 330, P0.y + 420, 95],
      cam2: [P0.x - 230, P0.y + 330, 60],
      see: [P0.x, P0.y, 10],
      fov: 42,
      lines: [
        ['', 'UN peacekeepers came to bring back the power and restore order.'],
        ['', 'Under martial law they took our rights away, one amendment at a time. That was when we ran.'],
      ],
    },
    {
      hour: 5.2,
      cam: [T.x - 230, T.y + 150, 34],
      cam2: [T.x - 130, T.y + 170, 26],
      see: [T.x, T.y, 8],
      fov: 40,
      lines: [
        ['', 'Chinese, Russian and North Korean troops landed in the west, and then in the east.'],
        ['', 'On February 25, 2030, what was left of the government signed the surrender. The war was over.'],
      ],
      lamps: s => {
        for (const [x, y] of [
          [-60, 40],
          [20, -30],
          [70, 50],
        ])
          lampAt(T.x + x, T.y + y, 26, 190, 0, -1, 1.7, COLD_LAMP);
      },
    },
    {
      place: 'Eight months later',
      hour: 7.9,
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
      hour: 7.6,
      cam: [PLACE.CONVOY.x + 95, PLACE.CONVOY.y + 85, 26],
      cam2: [PLACE.CONVOY.x + 60, PLACE.CONVOY.y + 60, 15],
      see: [PLACE.CONVOY.x, PLACE.CONVOY.y, 5],
      fov: 42,
      lines: [['', 'A National Guard unit made it this far before it was wrecked. It left a beat-up radio behind. We took it.']],
    },
    {
      place: 'The hills above Flag Pond',
      hour: 17.6,
      cam: [C.x + 150, C.y + 120, 52],
      cam2: [C.x + 70, C.y + 62, 22],
      see: [C.x, C.y, 7],
      fov: 42,
      cast: (s, dt) => fireside(dt),
      lines: [
        ['', 'There are six of them, and there is you. They look to you to decide.'],
        ['', 'You stayed alive by staying quiet. That worked until the food ran low.'],
      ],
    },
    {
      title: 'October 24, 2030',
      wind: 0.6,
      lines: [
        ['', 'Food for three days. Ruth and Dean go out for a deer, above Rice Creek Road.'],
        ['', 'You are with Ruth.'],
      ],
      ask: [['Go with Ruth', () => hunt()]],
    },
  ];
};
// The six round the fire
function fireside(dt, who = ['ruth', 'dean', 'eli', 'nora', 'jude', 'sam']) {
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
        'Dean',
        got ? 'We left the deer. We can go back for it tomorrow, if they do not find it first.' : 'No deer, but nobody followed us home. I will take that.',
      ],
      ['Jude', 'Boss? You awake? Come to the radio tent. I am picking something up.'],
    ],
    ask: [['Go to the radio tent', () => nightRadio()]],
  },
];
const FLEET_CALL = [
  ['Voice', '…any station, any station. This is a relay on the coast. I will say this once.'],
  ['Voice', 'There is a Navy carrier at sea, with Marines aboard. They are sailing for Virginia Beach, or North Carolina. They are coming back for us.'],
  ['Voice', 'They are blind out there. They need to know what is waiting on land. How many, where, what they carry.'],
  ['Voice', 'If you can count soldiers, count them. If you can reach the coast, bring it. Do not call on this channel, they are liste…'],
];
const COUNCIL = () => {
  const C = G.camp,
    L = (hour, a, z, see, lines, more) => ({
      hour,
      cam: [C.x + a[0], C.y + a[1], z],
      cam2: [C.x + a[0] * 0.86, C.y + a[1] * 0.86, z * 0.95],
      see: [C.x + see[0], C.y + see[1], 6],
      fov: 36,
      cast: (s, dt) => fireside(dt),
      lamps: () => lampAt(C.x, C.y, 9, 95, 0, -1, 1.8, NIGHT_LAMP),
      lines,
      wind: 0.35,
      drone: 0.25,
      ...more,
    });
  return [
    { title: '<span class="last">LAST SIGNAL</span>', secs: 4.5, drone: 1, wind: 0.2, cutOut: true },
    L(
      5.2,
      [52, 38],
      14,
      [0, 0],
      [
        ['Jude', 'That is all there was. The other side went quiet in the middle of a word.'],
        ['Nora', 'So we do not know if it is true.'],
        ['Sam', 'We know they stopped it. Nobody jams a lie that hurts nobody.'],
      ],
    ),
    L(
      5.3,
      [-46, 34],
      12,
      [0, 0],
      [
        ['Dean', 'If a fleet is coming, it needs eyes. We have eight months of watching them.'],
        ['Eli', 'Six of us, against a valley full of soldiers.'],
        ['Ruth', 'It does not have to be six. Eli and I know people in Flag Pond. Start there.'],
        ['Dean', 'Boss? It is your call.'],
      ],
      {
        ask: [
          ['We go carefully. Watch first, trust slowly.', () => decide(0)],
          ['We start today. The fleet will not wait.', () => decide(1)],
        ],
      },
    ),
  ];
};
const ANSWER = k => [
  {
    hour: 7.1,
    cam: [G.camp.x + 60, G.camp.y - 34, 14],
    cam2: [G.camp.x + 90, G.camp.y - 60, 34],
    see: [G.camp.x, G.camp.y, 6],
    fov: 38,
    cast: (s, dt) => fireside(dt),
    lamps: () => lampAt(G.camp.x, G.camp.y, 9, 95, 0, -1, 1.4, NIGHT_LAMP),
    lines: [
      k ? ['Nora', 'Then I pack bandages for everyone.'] : ['Dean', 'Good. The careful ones came home, where I served.'],
      ['Jude', 'I will keep the radio warm. Be short on the air. Every word tells them where we are.'],
    ],
  },
  { title: 'October 25, 2030', lines: [['', 'The first day.']], ask: [['Begin', () => realGame()]] },
];

// ---- The hunt ----
// Rice Creek Road below the camp, and the ways above it
const PATROL_ROAD = [
    [2150, 5769],
    [2010, 5795],
    [1881, 5825],
    [1740, 5850],
  ],
  HUNT = { start: [1870, 5190], run: [1900, 5310], sneak: [1955, 5420], hide: [1999, 5538], range: [105, 145], patrolSpeed: 13, near: 16 };
let IN = null; // the lesson now: {steps, i, s, ...}
const me = () => F.men.find(m => m.id === 'ruth') || F.men[0],
  nearTo = (p, r) => !!me() && Math.hypot(me().x - p[0], me().y - p[1]) < r;
function say(who, words, secs = sayTime(words)) {
  $('say').innerHTML = `<b>${esc(who)}</b> ${esc(words)}`;
  $('say').hidden = false;
  $('say').until = performance.now() + secs * 1000;
}
const caps = k =>
  k
    .split(' ')
    .map(c => `<kbd>${esc(c.replace(/_/g, ' '))}</kbd>`)
    .join(' ');
function coach(q, n, of) {
  $('coach').hidden = !q;
  if (!q) return;
  const h = `<div class="dim small">${n} of ${of}</div><b>${esc(q.text)}</b>${q.keys ? `<div class="keys">${caps(q.keys)}</div>` : ''}${q.why ? `<p>${esc(q.why)}</p>` : ''}<div class="row"><button data-in="next" class="small">Skip this</button><button data-in="all" class="small">${UI.intro ? 'Skip the intro' : 'Stop the lessons'}</button></div>`;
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
  if (IN && IN.steps[IN.i] === q) coach(q, IN.i + 1, IN.steps.length);
}
function hunt() {
  endScene();
  const t = pairUp('ruth', 'dean');
  goWith(t);
  toastT = 0;
  t.x = HUNT.start[0];
  t.y = HUNT.start[1];
  fEnter(t);
  F.who = 'ruth';
  G.t = 16.6 * 60;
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
      say: ['Dean', 'Quiet morning, quiet evening. I do not like quiet. Which way, Ruth?'],
      start: () => (yaw0 = V.fyaw),
      done: () => Math.abs(wrap(V.fyaw - yaw0)) > 0.5,
    },
    {
      text: 'Walk to the mark',
      keys: 'W A S D',
      to: point(HUNT.start.map((v, i) => lerp(v, HUNT.run[i], 0.45))),
      say: ['Ruth', 'Downhill. They come to the creek before dark.'],
    },
    {
      text: 'Run to the next one',
      keys: 'Shift + W',
      why: 'Running is quick, and heard from far away.',
      to: point(HUNT.run),
      say: ['Ruth', 'Hurry while we are high up. Nobody hears us here.'],
    },
    {
      text: 'Sneak the last part',
      keys: 'Z',
      why: 'Sneaking is slow, low and quiet. Press Z again to stand up.',
      to: point(HUNT.sneak),
      say: ['Ruth', 'Now slowly. Get down, and stay out of the open.'],
      start: () => (DEER.at = deerSpot()),
      also: () => UI.sneak,
      no: 'You are standing up. Press Z to sneak.',
    },
    {
      text: 'Shoot the deer',
      keys: 'Right_mouse then Left_mouse',
      why: 'Hold the right button to look through the scope, and press the left one to shoot. The mouse wheel zooms.',
      shoot: true,
      mark: () => DEER.at && DEER.mood !== 'gone' && DEER.at,
      say: ['Ruth', 'There. By the trees. Hold your breath.'],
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
          'Dean',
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
      say: ['Dean', 'There, on the road. Stay down.'],
    },
    {
      text: 'Hold your sights on one, and do not shoot',
      keys: 'Right_mouse',
      why: 'Press B to put the binoculars away first.',
      start: () => {
        const n = F.foes.filter(f => !f.dead).length;
        say('Ruth', `${n} of them. The one with the antenna can call for more. I have a clear shot.`);
      },
      also: () => V.ads && !V.glass && lookAtPatrol(0.07),
      hold: 1.6,
      mark: patrolMark,
    },
    {
      text: 'Let them pass',
      keys: 'Z',
      why: 'If you must fight, hit from cover and run before the others come. If the count is against you, let them walk.',
      say: ['Dean', 'Not today. Two of us and that many of them. We fire once and they hunt us all night. Let them go.'],
      done: () => IN.s > 8 && (!IN.patrol || IN.patrol.d > IN.patrol.full),
    },
    { text: '', start: () => afterHunt() },
  ]);
  IN.onFire = () => {
    if (performance.now() - said < 4000) return;
    said = performance.now();
    say('Dean', IN.patrol ? 'Do not. Not with that many of them.' : 'Save it. A shot is heard for miles.');
  };
}
function pairUp(...ids) {
  const L = [...new Set(ids.map(id => G.teams.find(t => t.people.includes(id))))];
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
  G.t = 16.9 * 60;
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
  if (UI.field) deerStep(dt, q);
  if (!UI.speed && UI.field) return;
  IN.s += dt;
  let ok = true;
  if (q.to) ok = nearTo([q.to.x, q.to.y], HUNT.near);
  const also = !q.also || q.also();
  if (q.no && ok && !also && IN.s > 1 && performance.now() > (IN.noT || 0)) {
    IN.noT = performance.now() + 6000;
    say('Ruth', q.no);
  }
  if (q.done) ok = q.done();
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
    F.who = 'ruth';
    UI.sneak = true;
    V.glass = false;
    blink();
    say('Dean', 'They would have seen us there. Once more: down, in the brush, and still.');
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
    d = Math.round(Math.hypot(p.x - me().x, p.y - me().y));
  if (q.mark && (V.ads || V.glass)) return;
  if (!m.ok || x < 20 || x > V.W - 20 || y < 20 || y > V.H - 20) {
    edge(c, p, me(), d + ' m', '#ff7a3d', 13);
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
  halo(c, d + ' m', x, y - 20, '#ffc7a6', 13);
}

// ---- The deer ----
const DEER = { at: null, g: null, mood: 'graze', s: 0 };
function deerSpot() {
  // somewhere ahead with a clear view from where the shot is taken
  const from = { x: HUNT.sneak[0], y: HUNT.sneak[1] },
    ahead = Math.atan2(HUNT.hide[0] - from.x, HUNT.hide[1] - from.y);
  let best = null,
    most = -1;
  for (let r = HUNT.range[0]; r <= HUNT.range[1]; r += 10)
    for (let a = -1.5; a <= 1.5; a += 0.1) {
      const x = from.x + Math.sin(ahead + a) * r,
        y = from.y + Math.cos(ahead + a) * r;
      if (wetAt(x, y) || houseAt({ x, y })) continue;
      let n = 0;
      for (const [i, j] of [
        [0, 0],
        [6, 0],
        [-6, 0],
        [0, 6],
        [0, -6],
        [10, 10],
        [-10, -10],
      ])
        if (clearLine({ x: from.x + i, y: from.y + j, low: true }, { x, y })) n++;
      n -= Math.abs(a) * 1.2;
      if (n > most) {
        most = n;
        best = { x, y, h: ahead + a + 1.4 };
      }
    }
  Object.assign(DEER, { mood: 'graze', s: 0, v: 0 });
  return best;
}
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
    const z = hAt(D.at.x, D.at.y) + 5.2,
      z1 = s.z1 ?? hAt(s.x1, s.y1),
      d = [s.x1 - s.x0, s.y1 - s.y0, z1 - s.z0],
      e = [D.at.x - s.x0, D.at.y - s.y0, z - s.z0],
      l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1,
      k = clamp((d[0] * e[0] + d[1] * e[1] + d[2] * e[2]) / l2, 0, 1),
      off = Math.hypot(e[0] - d[0] * k, e[1] - d[1] * k, e[2] - d[2] * k);
    if (off < 3.4) Object.assign(D, { mood: 'down', s: 0 });
    else if (++IN.miss >= 2) {
      Object.assign(D, { mood: 'run', s: 0 });
      D.at.h = Math.atan2(D.at.x - me().x, D.at.y - me().y);
    } else {
      Object.assign(D, { mood: 'look', s: 0 });
      say('Ruth', 'Missed. It has not gone yet. Again, slowly.');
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
      text: 'Look round the tent',
      keys: 'Drag',
      why: 'Hold the mouse button and move. A and D turn too.',
      say: ['Jude', 'Mind the wire. It has been hissing all night, and then this.'],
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
      say: ['Jude', 'It is weak. Somewhere above 147. Slowly.'],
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
        coach(null);
      },
      quiet: true,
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
    '<b>Jude</b> It is gone. They are on it. Boss, do we answer?<div class="row"><button class="big on" data-do="quiet">Stay silent</button><button class="big" data-do="call">Reach for the microphone</button></div>';
  $('say').hidden = false;
  $('say').until = 1 / 0;
}
function callChoice(call) {
  $('say').innerHTML = '';
  IN = null;
  say(
    'Jude',
    call
      ? 'No! Every call we make, they take a bearing on it. Two or three of those, and they know which hill we are on.'
      : 'Good. Every call we make, they take a bearing on it. Two or three of those, and they know which hill we are on.',
  );
  hum('hiss', 0.2, 2);
  const go = () => {
    if (!UI.intro || FILM.on) return;
    $('say').hidden = true;
    playFilm(COUNCIL());
  };
  UI.introT = setTimeout(go, window.__still ? 0 : 6500);
}
function decide(k) {
  UI.way = k;
  playFilm(ANSWER(k));
}

// ---- Start and end ----
function startIntro() {
  newGame(2030);
  UI.intro = true; // from here on nothing is saved until the real game begins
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
  playFilm(OPENING());
}
function closeIntro() {
  clearTimeout(UI.introT);
  IN = null;
  FILM.next = null;
  endFilm();
  hushed();
  coach(null);
  $('say').hidden = true;
  DEER.at = null;
  drawDeer(0);
  if (UI.room) showRoom(false);
  if (UI.field) leaveField(' ');
  UI.intro = false;
  document.body.classList.remove('intro');
}
function realGame() {
  closeIntro();
  begin();
  toastT = 0;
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
$('coach').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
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
  if (q.to && UI.field) {
    const t = UI.field;
    t.x = q.to.x;
    t.y = q.to.y;
    fEnter(t);
    F.who = 'ruth';
    V.fx3 = 9e4;
    blink();
  }
  if (q.shoot) DEER.mood = 'gone';
  if (q.text.startsWith('Sit')) focusTent('radio');
  nextStep();
}
// Keys: a scene takes them all, a lesson leaves only those it teaches
function introKey(k) {
  if (!UI.intro) return false;
  if (FILM.on) {
    if (k === ' ' || k === 'enter') {
      const b = $('filmAsk').querySelector('button');
      if (b && FILM.shots[FILM.i].ask.length === 1) b.click();
      else filmOn();
    } else if (k === 'escape') filmSkip();
    return true;
  }
  if (UI.room) return !['a', 'd', 'w', 's', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k);
  return !['w', 'a', 's', 'd', 'shift', 'z', 'b', 'x', 'r', '+', '-', '=', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', ',', '.'].includes(k);
}

// ---- The first lessons on the map, in the real game ----
const pairOf = () => {
  const a = G.teams.find(t => t.people.includes('ruth')),
    b = G.teams.find(t => t.people.includes('eli'));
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
    text: 'Pick Ruth and Eli',
    keys: '1 Shift + 3',
    why: 'They know people in Flag Pond. Click a name on the left, then hold Shift and click the other.',
    done: () => !!pairOf() || ['ruth', 'eli'].every(id => sels().some(t => t.people.includes(id))),
  },
  { text: 'Put them in one group', keys: 'G', why: 'A group walks together. Small groups are harder to see.', done: () => !!pairOf() },
  {
    text: 'Give them a walkie-talkie',
    keys: 'K',
    why: 'Open the Kit and hand one over. Without a radio you hear nothing until they come home.',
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
    text: 'Visit Jude in the radio tent',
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
    why: 'Leave the tent with R first. Space stops time again, whenever you need to think.',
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
    if (q.look && !UI.room && !UI.field && typeof WATCH === 'undefined') {
      V.tx = lerp(G.camp.x, q.look().x, 0.6);
      V.ty = lerp(G.camp.y, q.look().y, 0.6);
      V.D = Math.max(V.D, 2100);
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
