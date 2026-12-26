// How family moments look: scenes by the stove or the fire, played by FILM in intro.js, and the markers for the dead. The rules are in family.js.
// A scene plays in a copy of the game with nobody in it but the family, so that nothing it does stays. Only your answer goes to the real one.
S.kin = window.__kin !== false; // here somebody can answer. Tests of other things turn it off
const KINV = { real: null, m: null, back: null, cast: [], tried: null, stones: new Map() };
// Where people are, in metres across and to the front of the cabin's middle, and in map metres from a camp's fire. The first two are who speaks
const KIN_SPOTS = {
  stove: {
    seats: [
      [-0.1, -2.35],
      [-2.0, -1.75],
    ],
    rest: [
      [1.35, -2.6],
      [-2.05, -0.35],
      [0.45, -3.2],
    ],
    look: [-1.2, -1.2],
    cam: [1.35, 1.5, 7.4],
    cam2: [0.95, 0.95, 7.1],
    see: [-0.75, -2.3, 4.6],
  },
  door: {
    seats: [
      [-0.55, 1.35],
      [0.75, 1.75],
    ],
    rest: [],
    look: [0, 1.5],
    cam: [-0.7, -2.4, 7.6],
    cam2: [-0.45, -1.9, 7.4],
    see: [0.1, 1.6, 5.9],
  },
  fire: {
    seats: [
      [-6.5, -3.5],
      [5, -5],
    ],
    rest: [
      [-13, 3],
      [13, 1],
      [-1, -13],
      [12, -10],
    ],
    look: [0, 6],
    cam: [7, 27, 10],
    cam2: [5, 23, 9],
    see: [-1, -2, 4.6],
  },
  // someone who has come to ask you, eye to eye
  you: {
    seats: [[0.15, 1.35]],
    rest: [],
    look: [-0.65, -1.7],
    cam: [-0.8, -1.6, 7.2],
    cam2: [-0.5, -0.9, 7],
    see: [0.15, 1.35, 5.9],
  },
  out: {
    seats: [[1, 11]],
    rest: [],
    look: [6, 26],
    cam: [9, 27, 7.4],
    cam2: [7.5, 23.5, 7],
    see: [1, 11, 5.4],
  },
};
const inKin = () => !!KINV.real,
  kinNames = m => m.ids.map(i => first(i)).join(' and '),
  kinTitle = m =>
    m.kind === 'plea'
      ? `${first(m.ids[0])} wants to talk`
      : m.kind === 'grief' || m.kind === 'table'
        ? `${first(m.ids[0])}, ${atCabin() ? 'by the stove' : 'by the fire'}`
        : `${kinNames(m)}, ${atCabin() ? 'by the stove' : 'by the fire'}`;

// ---- The scene ----
function kinStage(m) {
  const home = atCabin(),
    q = KIN_SPOTS[m.kind === 'plea' ? (home ? 'you' : 'out') : !home ? 'fire' : m.kind === 'argue' ? 'door' : 'stove'],
    spot = p => (home ? cabinSpot(p) : { x: G.camp.x + p[0], y: G.camp.y + p[1] }),
    lift = home ? (CABIN_HOUSE.floor ?? CABIN_AT.h) : null,
    // a camera stands so high above the ground, and inside that is the floor
    eye = p => {
      const s = spot(p);
      return [s.x, s.y, p[2] + (home ? lift - hAt(s.x, s.y) : 0)];
    };
  return { q, spot, eye, sit: !['argue', 'plea'].includes(m.kind) };
}
function kinShot(m, lines, ask) {
  const { q, spot, eye, sit } = kinStage(m),
    look = spot(q.look),
    // the others listen from further off, but they leave a quarrel, or a request, to those two
    more = ['talk', 'grief', 'table'].includes(m.kind) ? KINV.home.filter(i => !m.ids.includes(i)) : [],
    cast = [
      ...m.ids.map((id, i) => ({ id, ...spot(q.seats[i]), sit })),
      ...more.slice(0, q.rest.length).map((id, i) => ({ id, ...spot(q.rest[i]), sit: false })),
    ];
  KINV.cast = cast.map(c => ({ ...c, m: (KINV.cast.find(o => o.id === c.id) || { m: {} }).m }));
  return {
    place: `${atCabin() ? 'The cabin' : 'The camp'}, ${clock()}`,
    cam: eye(q.cam),
    cam2: eye(q.cam2),
    see: eye(q.see),
    pan: 30,
    fov: 44,
    drone: 0,
    wind: atCabin() ? 0.12 : 0.4,
    cut: !!KINV.shown,
    cast: (s, dt) => kinCast(KINV.cast, look, s, dt),
    lamps: kinLamps,
    lines: lines.map(([id, w]) => [id ? first(id) : 'You', w, id]),
    ask,
  };
}
// Everyone looks at whoever speaks, and whoever speaks at the other one
function kinCast(L, look, s, dt) {
  const l = (FILM.shots[FILM.i].lines || [])[FILM.line],
    says = L.find(c => l && c.id === l[2] && FILM.lineS < sayTime(l[1]) - 0.4);
  L.forEach((c, i) => {
    const p = P(c.id),
      to = !says ? (i < 2 && L[1 - i] ? L[1 - i] : look) : says !== c ? says : L[i ? 0 : 1] || look,
      m = c.m,
      want = Math.atan2(to.x - c.x, to.y - c.y),
      // on a stool they turn only part of the way from the fire
      mid = Math.atan2(look.x - c.x, look.y - c.y),
      h = c.sit ? mid + clamp(wrap(want - mid), -0.75, 0.75) : want;
    m.h = m.h == null ? h : m.h + wrap(h - m.h) * (1 - Math.exp(-dt * 3));
    Object.assign(m, { x: c.x, y: c.y, v: 0, low: false, seed: i * 2.7 });
    m.voice = lerp(m.voice || 0, says === c ? 1 : 0, 1 - Math.exp(-dt * 5));
    let work = null;
    if (c.sit) {
      const a = POSE.sit(s + m.seed),
        b = POSE.talk(s + m.seed);
      if (b.l && m.voice > 0.01) a.l = a.l.map((v, k) => lerp(v, b.l[k], m.voice));
      a.r = a.r.map((v, k) => lerp(v, b.r[k], m.voice));
      work = { q: a, k: 1, bend: a.bend * (1 - m.voice * 0.5), turn: a.turn * 0.3, sit: 1 };
      kinStool(c, i, mid);
    }
    const g = putPerson(p.skill, 'none', m, dt, { ruck: false, vest: false, suit: !!p.suit, veil: false, talk: c.sit ? 0 : m.voice, work });
    atWork(g, work, m, dt);
  });
}
function kinStool(c, i, h) {
  if (c.stool && FILM.props.includes(c.stool)) return;
  const o = (c.stool = new THREE.Group());
  WORKS.stool(o);
  sit(o, c.x, c.y, h, floorAt(c));
  o.scale.setScalar(FIELD.scale);
  FG.add(o);
  FILM.props.push(o);
}
// The stove, or the fire, on their faces
function kinLamps(s) {
  const f = 1 + Math.sin(s * 9) * 0.06 + Math.sin(s * 23) * 0.04;
  if (KINV.marker) return;
  if (!atCabin()) return lampAt(G.camp.x, G.camp.y, 4, 60, 0, -1, 1.1 * f, WARM);
  const a = cabinSpot([-1.5, -2.9]),
    b = cabinSpot([0.2, 1.0]);
  lampAt(a.x, a.y, CABIN_AT.h - hAt(a.x, a.y) + 3.5, 34, 0, -1, 1.15 * f, WARM);
  lampAt(b.x, b.y, CABIN_AT.h - hAt(b.x, b.y) + 10, 46, 0, -1, 0.75, WARM); // the lamp on the beam
}
function kinOpen() {
  const m = G.kin && G.kin.now,
    foot = UI.field;
  if (!m || FILM.on || UI.intro || !kinHolds(m) || raidAsks() || meetAsks() || (foot && (raidOn() || F.hot()))) return false;
  const V_ = {};
  for (const k of ['tx', 'ty', 'fx', 'fy', 'fz', 'D', 'yaw', 'pitch']) V_[k] = V[k];
  Object.assign(KINV, {
    m,
    shown: false,
    marker: null,
    home: sixHome().map(p => p.id),
    back: { foot, flat: V.flat, speed: UI.speed, sel: [...UI.sel], V: V_, last: UI.last },
  });
  if (foot) leaveField(' ');
  if (UI.room) showRoom(false);
  if (UI.kit) openKit(false);
  UI.aim = null;
  $('menu').hidden = true;
  if (V.flat) $('bFlat').click();
  const lines = kinLines(m),
    ask = kinChoices(m).map(c => [c.label, () => kinAnswer(c.key), homeWords(c.note)]);
  KINV.real = G;
  kinCopy();
  playFilm([kinShot(m, lines, ask)], kinClose);
  KINV.shown = true;
  return true;
}
// The game as the scene shows it: the family, and nobody else in the valley
function kinCopy() {
  G = JSON.parse(JSON.stringify(KINV.real));
  const t = G.teams.find(q => q.people.some(i => KINV.home.includes(i)));
  Object.assign(G, { patrols: [], posts: [], law: [], holds: [], raid: null, teams: [t] });
  G.trucks = [];
  Object.assign(t, { people: [KINV.home.find(i => t.people.includes(i))], tasks: [], path: [], truck: null, hunt: null });
}
function kinAnswer(key) {
  const copy = G;
  G = KINV.real;
  const n = G.kin.graves.length,
    a = kinChoose(key);
  G = copy;
  G.kin = JSON.parse(JSON.stringify(KINV.real.kin));
  if (!a) return void (endFilm(), 0);
  const stone = G.kin.graves[n];
  FILM.asked = null;
  FILM.shots.push(stone ? stoneShot(stone, a) : kinShot(KINV.m, [a]));
  nextShot();
}
// In the morning light, round the marker
function stoneShot(q, a) {
  KINV.marker = q;
  const toCamp = Math.atan2(G.camp.x - q.x, G.camp.y - q.y),
    at = (r, k) => ({ x: q.x + Math.sin(toCamp + k) * r, y: q.y + Math.cos(toCamp + k) * r }),
    ids = [KINV.m.ids[0], ...KINV.home.filter(i => i !== KINV.m.ids[0])],
    // from the other side, so that the faces are seen, with the house behind them
    c = at(29, 2.6),
    c2 = at(24, 2.75);
  KINV.cast = ids.map((id, i) => ({ id, ...at(11 + (i % 2) * 3, [-0.1, 0.5, -0.65, 1.05, -1.2, 1.5][i]), sit: false, m: {} }));
  return {
    place: atCabin() ? 'Behind the cabin' : 'By the camp',
    hour: 10.5,
    cam: [c.x, c.y, 8],
    cam2: [c2.x, c2.y, 7.4],
    see: [q.x, q.y, 5.5],
    pan: 14,
    secs: 7,
    fov: 40,
    drone: 0.15,
    wind: 0.5,
    cast: (s, dt) => kinCast(KINV.cast, q, s, dt),
    lines: [[first(a[0]), a[1], a[0]]],
  };
}
function kinClose() {
  const B = KINV.back,
    m = KINV.m;
  KINV.marker = null;
  KINV.cast = [];
  if (UI.field) leaveField(' ');
  stopHum();
  G = KINV.real;
  KINV.real = null;
  $('toast').textContent = '';
  toastT = 0;
  Object.assign(V, B.V);
  if (B.flat !== V.flat) $('bFlat').click();
  UI.sel = B.sel.filter(teamOf);
  UI.last = B.last;
  if (B.foot && G.teams.includes(B.foot) && atCamp(B.foot)) goWith(B.foot);
  else setSpeed(B.speed);
  const q = m.kind === 'plea' && G.kin.plea[m.about];
  if (q && q.st === 'yes' && !UI.field) {
    pickTeams([teamWith(P(m.ids[0])).id]);
    toast(
      G.known.taken[m.about] && G.known.taken[m.about].at
        ? `${first(m.ids[0])} is picked. Add others if you want, press G to group them, then Rescue.`
        : `As soon as we know where, send ${first(m.ids[0])} with the rescue.`,
      9000,
    );
  }
  drawLeft(true);
}

// ---- Being asked ----
// What cannot wait opens by itself once you are on the map with nothing else in hand. A talk waits on the left
function kinPoll() {
  const m = !inKin() && G.kin && G.kin.now;
  if (!m || m.kind === 'talk' || m.kind === 'table' || m === KINV.tried) return;
  if (
    FILM.on ||
    UI.intro ||
    UI.title ||
    UI.room ||
    UI.field ||
    UI.kit ||
    UI.named ||
    UI.aim ||
    UI.cast ||
    !$('menu').hidden ||
    raidAsks() ||
    meetAsks() ||
    G.over
  )
    return;
  KINV.tried = m;
  kinOpen();
}
const kinButton = () => {
  const m = G.kin && G.kin.now;
  return m && !UI.intro && kinHolds(m)
    ? `<button class="wide hearth" data-kin><b>${esc(kinTitle(m))}</b><small>${m.kind === 'plea' ? 'Hear them out' : 'Sit down with them'}. Time stops while you do.</small></button>`
    : '';
};
$('left').addEventListener('click', e => {
  if (e.target.closest('[data-kin]')) kinOpen();
});
S.onKin = kinOpen;

// ---- The markers ----
function kinStones() {
  const L = STAGE || !G.kin ? [] : G.kin.graves;
  for (const [k, o] of KINV.stones)
    if (!L.some(q => stoneKey(q) === k)) {
      scene.remove(o);
      KINV.stones.delete(k);
    }
  for (const q of L) {
    const k = stoneKey(q);
    if (KINV.stones.has(k)) continue;
    const o = new THREE.Group(),
      wd = surf('plank', '#a08a6c'),
      r = mulberry(q.id.length * 77 + Math.round(q.x));
    part(o, slab(0.75, 7.2, 0.45), wd, 0, 3.4, 0);
    part(o, slab(3.9, 0.75, 0.4), wd, 0, 5.2, 0.12);
    part(o, slab(1.6, 0.12, 0.1), flat('#3a2d22'), 0, 5.2, 0.34); // the name, cut with a knife
    for (let i = 0; i < 11; i++) {
      const a = i * 0.571,
        s = part(o, new THREE.DodecahedronGeometry(0.62 + r() * 0.3, 0), surf('rock', '#a39d92'), Math.cos(a) * 1.9, 0.25, Math.sin(a) * 1.5);
      s.scale.y = 0.65;
      s.rotation.y = r() * 6;
    }
    // what is still green in October
    for (let i = 0; i < 5; i++)
      part(o, slab(1.5, 0.12, 0.3), flat(i % 2 ? '#4d5f36' : '#5f7040'), (r() - 0.5) * 1.4, 0.75, 1 + r() * 0.5).rotation.set(0.2, r() * 6, 0.3);
    weld(o);
    sit(o, q.x, q.y, atCabin() ? CABIN_AT.r + Math.PI : Math.atan2(G.camp.x - q.x, G.camp.y - q.y));
    scene.add(o);
    KINV.stones.set(k, o);
  }
}
const stoneKey = q => `${q.id},${Math.round(q.x)},${Math.round(q.y)}`;
