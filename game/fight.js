// Moving and fighting on foot, in real seconds. Nothing here draws, so it can be tested without a screen.
// F.men are the people you are with, F.foes the soldiers near them. Whoever F.who names is yours to aim; null means the whole team.
const F = {
  t: null,
  s: 0,
  men: [],
  foes: [],
  shots: [],
  bodies: [],
  stems: [],
  cell: '',
  who: null,
  rule: 'stealth',
  stay: false,
  volley: 0,
  aim: { x: 0, y: 0 },
  trigger: false,
  lamp: true,
  sprung: false,
  noiseT: -99,
  hitT: -9,
  sound: null,
  flee: false,
  strip: false,
  haul: {},
  left: {},
  searched: 0,
  guards: [],
  wary: {},
  burn: 0,
  ride: null, // the vehicle they are in. deed: what takes a moment to do. rooms: what this search of a building found so far
  deed: null,
  ransack: false,
  rooms: {},
  caught: [], // soldiers who gave up
  tied: [], // your own people, held where you are: captive.js
  booms: [],
  arrows: [], // lying about, whole enough to use again: quiet.js
  nades: [], // in the air or on the ground, and the clouds of smoke: ambush.js
  smokes: [],
  drag: null, // the body someone is pulling along
  range: null, // the firing range of the demo: range.js
  say: null, // set by field.js: shows a line to the player
  hot: () => !!F.t && squads().some(p => p.fight),
};
// Everyone who can shoot at you: the patrols, and the guards of a listening post you are close to
const squads = () => (F.guards.length ? G.patrols.concat(F.guards) : G.patrols),
  squadOf = f => squads().find(p => p.id === f.p),
  tell = s => F.say && F.say(s);
const up = m => !m.down,
  standing = () => F.men.filter(up),
  six = m => !(P(m.id) || {}).vol,
  // the one you play: only ever one of the six. A follower stands in just while none of the six is on their feet
  lead = () => F.men.find(m => m.id === F.who && up(m) && six(m)) || F.men.find(m => up(m) && six(m)) || F.men.find(up);
const wrap = a => ((((a + Math.PI) % 6.2832) + 6.2832) % 6.2832) - Math.PI,
  headTo = (a, b) => Math.atan2(b.x - a.x, b.y - a.y); // heading 0 looks along +y

function fEnter(t) {
  Object.assign(F, {
    t,
    s: 0,
    men: [],
    foes: [],
    shots: [],
    bodies: [],
    cell: '',
    who: t.people.length === 1 ? t.people[0] : null,
    rule: t.stance === 'fight' ? 'ambush' : 'stealth',
    stay: false,
    volley: 0,
    trigger: false,
    sprung: false,
    noiseT: -99,
    flee: false,
    strip: false,
    haul: {},
    left: {},
    searched: 0,
    guards: [],
    burn: 0,
    pack: false, // getting the radio and the stores out in a raid: raid.js
    ride: (t.truck && truckOf(t)) || null,
    deed: null,
    ransack: false,
    rooms: {},
    caught: [],
    tied: [],
    talk: null, // with whom, see neighbors.js
    booms: [],
    arrows: [],
    nades: [],
    smokes: [],
    drag: null,
    trap: null,
    wild: null, // the animals, and the people on the road: living.js
    after: null,
    wary: {},
    aim: { x: t.x, y: t.y - 30 },
    gaze: null, // where the view is and which way it points: field.js. Without a screen there is none
    face: 0, // the way the group is walking: people keep their places behind this, not behind where you look
    go: { x: 0, y: 0 }, // your own pace, which builds up and dies away over a step or so
  });
  t.drive = { x: 0, y: 0, gait: 'careful', ride: !!F.ride };
  syncHouses();
  stemsNear(t);
  syncMen();
  raidStand();
}
function fLeave() {
  const t = F.t;
  if (t) {
    bodyShut();
    F.look = null;
    sumHaul();
    handsLeave();
    hushLeave(t);
  }
  for (const p of G.patrols) {
    delete p.fight;
    delete p.pause;
  }
  if (t && /^(LP|TOWN)/.test(t.hunt || '')) t.hunt = null;
  G.trucks = G.trucks.filter(q => !q.owner);
  F.guards = [];
  if (t) delete t.drive;
  F.t = null;
  F.men = [];
  F.foes = [];
  if (t) raidLeave(t);
}
function syncMen() {
  const t = F.t;
  F.men = F.men.filter(m => t.people.includes(m.id));
  for (const id of t.people)
    if (!F.men.some(m => m.id === id)) {
      const p = P(id),
        i = F.men.length,
        s = slot(i, 0);
      F.men.push({
        id,
        x: t.x + s.x,
        y: t.y + s.y,
        h: 0,
        v: 0,
        hp: p.wound ? (p.eased ? HEAL.eased : 60) : 100,
        ar: p.armor || 0,
        lv: p.lv || LOOT.vestLv,
        bleed: 0,
        mag: Math.min(p.ammo, GUNS[p.weapon].mag),
        cd: 0,
        rel: 0,
        down: 0,
        patch: 0,
        kick: 0,
      });
    }
}
const slot = (i, h) => {
  const row = Math.ceil(i / 2),
    side = i ? (i % 2 ? 1 : -1) : 0,
    a = side * (5 + row * 2.5),
    b = -row * 7.5,
    s = Math.sin(h),
    c = Math.cos(h);
  return { x: a * c + b * s, y: -a * s + b * c };
};

// ---- Tree trunks and walls stop people and bullets ----
const openGround = (x, y) =>
  riverD(x, y) < RIVER_W + 12 ||
  (roadD(x, y) < 34 && ROADS.big.d(x, y) < 4) ||
  (ROAD[pIdx(x, y)] && roadD(x, y) < 13) ||
  Math.hypot(x - G.camp.x, y - G.camp.y) < 72 ||
  Math.hypot(x - CAMP0.x, y - CAMP0.y) < 60 || // the yard stays open when they have gone
  Math.hypot(x - PLACE.CABIN.x, y - PLACE.CABIN.y) < CABIN.clear ||
  PLACES.some(p => Math.hypot(x - p.x, y - p.y) < (p.kind === 'town' ? 70 : p.kind === 'hide' ? 14 : 55)) ||
  onBuilt(x, y, 14) ||
  kept(x, y);
// Always the same trees for the same spot. [x, y, trunk radius, height, crown size, tint, conifer]
const STEM = 100,
  stemCells = new Map();
let bigTrees = null;
const stemReset = () => {
  stemCells.clear();
  F.cell = '';
};
function stemCell(i, j) {
  if (STAGE) return [];
  // everything with a trunk in one 100 m square
  const key = i + ',' + j;
  let L = stemCells.get(key);
  if (L) return L;
  if (!bigTrees) {
    bigTrees = new Map();
    const T = trees();
    for (const [list, con] of [
      [T.hard, 0],
      [T.con, 1],
    ])
      for (const q of list) {
        const k = Math.floor(q[0] / STEM) + ',' + Math.floor(q[2] / STEM);
        if (!bigTrees.has(k)) bigTrees.set(k, []);
        bigTrees.get(k).push([q[0], q[2], 1.7, 20 + q[3] * 6, 9 + q[4] * 4, q[3], con]);
      }
  }
  L = (bigTrees.get(key) || []).filter(q => !openGround(q[0], q[1]));
  for (let Y = j * 4; Y < j * 4 + 4; Y++)
    for (let X = i * 4; X < i * 4 + 4; X++) {
      const r = mulberry((X * 73856093) ^ (Y * 19349663) ^ 25),
        x = (X + r()) * 25,
        y = (Y + r()) * 25;
      if (x <= 0 || y <= 0 || x >= W || y >= W || r() > woodAt(x, y) * 0.92 || openGround(x, y)) continue;
      L.push([x, y, 0.9 + r() * 0.4, 12 + r() * 8, 5 + r() * 3, r(), r() < 0.15 ? 1 : 0]);
    }
  stemCells.set(key, L);
  return L;
}
function stemList(t, R) {
  if (F.range) return F.range.stems;
  const L = [];
  for (let j = Math.floor((t.y - R) / STEM); j <= Math.floor((t.y + R) / STEM); j++)
    for (let i = Math.floor((t.x - R) / STEM); i <= Math.floor((t.x + R) / STEM); i++)
      for (const s of stemCell(i, j)) if (Math.abs(s[0] - t.x) < R && Math.abs(s[1] - t.y) < R) L.push(s);
  return L;
}
function stemsNear(t) {
  const key = Math.round(t.x / 60) + ',' + Math.round(t.y / 60);
  if (key === F.cell) return;
  F.cell = key;
  F.stems = stemList(t, 330);
  F.far = null;
  F.nstem = (F.nstem || 0) + 1;
}
// Every trunk as far as a rifle reaches
const farStems = () => F.far || (F.far = stemList(F.t, BODY.reach + 40));
const inWall = (x, y, pad) =>
  SOLIDS.find(b => {
    if (b.tr && F.ride && b.tr === F.ride.id) return false; // the one they are sitting in
    const dx = x - b.x,
      dy = y - b.y;
    if (Math.abs(dx) > 90 || Math.abs(dy) > 90) return false;
    const c = Math.cos(b.r),
      s = Math.sin(b.r);
    return Math.abs(dx * c - dy * s) < b.w + pad && Math.abs(dx * s + dy * c) < b.d + pad;
  });
// someone who would stand inside a wall stands at the nearest clear spot instead
function stepOut(m) {
  if (!inWall(m.x, m.y, 3)) return;
  for (let r = 4; r < 120; r += 4)
    for (let i = 0; i < 16; i++) {
      const x = m.x + Math.cos(i * 0.3927) * r,
        y = m.y + Math.sin(i * 0.3927) * r;
      if (!inWall(x, y, 3) && riverD(x, y) > RIVER_W) return void Object.assign(m, { x, y });
    }
}
// see: only what blocks the view, so not tables and beds
function wallHit(x, y, dx, dy, range, only, see) {
  let best = range;
  for (const b of only ? [only] : SOLIDS) {
    if ((see && b.low) || (b.tr && F.ride && b.tr === F.ride.id)) continue;
    if (Math.abs(b.x - x) > range + 90 || Math.abs(b.y - y) > range + 90) continue;
    const c = Math.cos(b.r),
      s = Math.sin(b.r),
      ox = (x - b.x) * c - (y - b.y) * s,
      oy = (x - b.x) * s + (y - b.y) * c,
      vx = dx * c - dy * s,
      vy = dx * s + dy * c;
    let a = 0,
      z = best;
    for (const [o, v, h] of [
      [ox, vx, b.w],
      [oy, vy, b.d],
    ]) {
      if (Math.abs(v) < 1e-6) {
        if (Math.abs(o) > h) a = 1e9;
        continue;
      }
      const t1 = (-h - o) / v,
        t2 = (h - o) / v;
      a = Math.max(a, Math.min(t1, t2));
      z = Math.min(z, Math.max(t1, t2));
    }
    if (a < z) best = a;
  }
  return best;
}
const clearLine = (a, b) => {
  const d = dist(a, b);
  if (F.smokes.length && smokeBetween(a, b)) return false;
  return d < 1 || (wallHit(a.x, a.y, (b.x - a.x) / d, (b.y - a.y) / d, d, null, true) >= d - 0.1 && (d < 45 || canSee(a, b, 4)));
};
// Your people have an id, soldiers do not
const gunOf = m => (m.id ? GUNS[P(m.id).weapon] : FOE_GUNS[m.gun]),
  // whether a gun goes on firing while the trigger is held. An M4 can be set to one shot at a time: p.semi
  autoOf = p => !!GUNS[p.weapon].auto && !(GUNS[p.weapon].select && p.semi),
  modeOf = p => (GUNS[p.weapon].select ? (p.semi ? 'semi' : 'full auto') : '');
// The switch on the side. Returns false if theirs has none
function flipMode(m) {
  const p = P(m.id);
  if (!up(m) || !GUNS[p.weapon].select) return false;
  p.semi = !p.semi;
  return true;
}
function walk(m, dx, dy, sp, dt) {
  // one person, sliding round trunks and walls
  const n = Math.hypot(dx, dy);
  if (n < 0.001 || !dt) {
    m.v = 0;
    return;
  }
  if (m.over) return; // on the way over something: climb.js
  dx /= n;
  dy /= n;
  const back = m.eyes == null ? 1 : lerp(FIELD.backward, 1, clamp(1 + Math.cos(Math.atan2(dx, dy) - m.eyes), 0, 1)),
    v = back * sp * (m.limp ? 0.75 : 1) * (gunOf(m).slow || 1) * lerp(1, clamp(speedAt(m, { x: m.x + dx * 20, y: m.y + dy * 20 }), 0.25, 1.05), FIELD.steep);
  if (climbs(m, dx, dy, v, dt)) return;
  let x = m.x + dx * v * dt,
    y = m.y + dy * v * dt;
  // walking for a while and getting nowhere, as between a trunk and a wall: turn the other way
  if (!m.was || F.s - m.was.t > 1.2) m.was = { x: m.x, y: m.y, t: F.s, go: 0 };
  m.was.go += v * dt;
  if (F.s - m.was.t > 0.7) {
    if (m.was.go > 2 && dist(m, m.was) < m.was.go * 0.2) {
      m.side = -(m.side || 1);
      m.backT = F.s + 1.5;
      if (m.turn) {
        m.turn = -m.turn;
        m.turnT = m.backT;
      }
    }
    m.was = null;
  }
  for (const q of F.stems) {
    const ex = x - q[0],
      ey = y - q[1],
      r = q[2] + 1.3;
    if (Math.abs(ex) > r || Math.abs(ey) > r) continue;
    const e = Math.hypot(ex, ey) || 0.01;
    if (e < r) {
      // round the trunk on the side they already lean to, never slower than half pace
      const back = F.s < (m.backT || 0), // they were stuck that way, so they go round the other side
        ed = Math.hypot(m.x - q[0], m.y - q[1]) || 0.01,
        nx = back ? (m.x - q[0]) / ed : ex / e,
        ny = back ? (m.y - q[1]) / ed : ey / e,
        lean = nx * dy - ny * dx;
      if (!back && (Math.abs(lean) > 0.15 || !m.side)) m.side = lean < 0 ? -1 : 1;
      x = q[0] + nx * r;
      y = q[1] + ny * r;
      const short = v * dt * (back ? 0.8 : 0.5) - Math.hypot(x - m.x, y - m.y);
      if (short > 0) {
        x += -ny * m.side * short;
        y += nx * m.side * short;
      }
    }
  }
  const free = (F.s < (m.turnT || 0) || inWall(x, y, 1.3)) && !inWall(m.x, m.y, 1.3) && wayRound(m, dx, dy, v * dt);
  if (free) {
    x = free.x;
    y = free.y;
  } else if (inWall(x, y, 1.3)) {
    if (!inWall(x, m.y, 1.3)) y = m.y;
    else if (!inWall(m.x, y, 1.3)) x = m.x;
    else if (!inWall(m.x, m.y, 1.3)) {
      x = m.x;
      y = m.y;
    }
  }
  if (!inMap({ x, y })) {
    m.v = 0;
    return;
  }
  m.v = Math.hypot(x - m.x, y - m.y) / dt;
  m.x = x;
  m.y = y;
  m.dir = Math.atan2(dx, dy); // which way the feet go. eyes: what they keep facing meanwhile
  m.h += wrap((m.eyes ?? m.dir) - m.h) * (1 - Math.exp(-dt * (m.eyes == null ? 10 : 14)));
}
// Round a building or a truck: keep turning the same way until the way ahead is clear again
function wayRound(m, dx, dy, d) {
  if (F.s > (m.turnT || 0)) m.turn = 0;
  const at = a => ({ x: m.x + (dx * Math.cos(a) - dy * Math.sin(a)) * d, y: m.y + (dx * Math.sin(a) + dy * Math.cos(a)) * d }),
    clear = a =>
      !inWall(m.x + (dx * Math.cos(a) - dy * Math.sin(a)) * 3, m.y + (dx * Math.sin(a) + dy * Math.cos(a)) * 3, 1.3) && !inWall(at(a).x, at(a).y, 1.3);
  if (clear(0)) return at(0);
  for (let a = 0.3; a < 2.9; a += 0.3)
    for (const s of m.turn ? [m.turn] : [1, -1])
      if (clear(a * s)) {
        m.turn = s;
        m.turnT = F.s + 1.5;
        return at(a * s);
      }
  return null;
}
const goTo = (m, q, sp, dt, stop = 2) => {
  const d = dist(m, q);
  if (d >= stop && OPEN.length && (m.id || squadOf(m)?.fight)) q = viaDoor(m, q);
  if (d < stop) {
    m.v = 0;
    return true;
  }
  walk(m, q.x - m.x, q.y - m.y, Math.min(sp, d * 3), dt);
  return false;
};
// To a place that moves, such as one in a group. Once there they stand until the place has really moved,
// and they give up on one they cannot get to, instead of starting and stopping on the spot
function keepUp(m, q, sp, dt, stop) {
  const d = dist(m, q);
  if (m.id && OPEN.length && viaDoor(m, q) !== q) {
    m.halt = m.goal = null;
    return goTo(m, q, sp, dt, stop);
  }
  if (m.halt && dist(q, m.halt) < 2.5) {
    m.v = 0;
    return true;
  }
  m.halt = null;
  if (!m.goal || dist(q, m.goal) > 2 || d < m.near - 0.4) {
    m.goal = { x: q.x, y: q.y };
    m.near = d;
    m.nearT = F.s;
  }
  if (d < stop || (d < 30 && F.s - m.nearT > 0.8)) {
    m.halt = { x: q.x, y: q.y };
    m.goal = null;
    m.pace = m.v = 0;
    return true;
  }
  const want = Math.min(sp, d * 3);
  m.pace = Math.min(want, (m.pace || 0) + sp * 6 * dt);
  walk(m, q.x - m.x, q.y - m.y, m.pace, dt);
  return false;
}
function coverNear(q, from, rad) {
  let b = null,
    bd = rad;
  for (const s of F.stems) {
    const d = Math.hypot(s[0] - q.x, s[1] - q.y);
    if (d < bd) {
      bd = d;
      b = s;
    }
  }
  if (!b) return null;
  const a = Math.atan2(b[0] - from.x, b[1] - from.y);
  return { x: b[0] + Math.sin(a) * (b[2] + 1.6), y: b[1] + Math.cos(a) * (b[2] + 1.6) };
}

// ---- Shooting ----
// Everything between the muzzle and the end of a bullet's reach that is not a person: [{ d, keep }], nearest first.
// keep is the share of its speed left after going through; 0 stops it. what: its name on the screen. top: how high it stands, in real metres, if a bullet can pass over it
function inTheWay(x, y, dx, dy, id, stems = F.stems) {
  const kind = AMMO[id].stuck ? 'arrow' : AMMO[id].cls > 4 ? 'heavy' : AMMO[id].cls > 2 ? 'rifle' : 'small',
    L = [];
  for (const b of SOLIDS) {
    const d = wallHit(x, y, dx, dy, BODY.reach, b);
    if (d >= BODY.reach) continue;
    if (b.m === 'car') {
      // +x is the front, and the engine fills the first third
      const e = { x: b.x + Math.cos(b.r) * b.w * 0.68, y: b.y - Math.sin(b.r) * b.w * 0.68, w: b.w * 0.32, d: b.d * 0.8, r: b.r },
        k = wallHit(x, y, dx, dy, BODY.reach, e);
      if (k < BODY.reach) L.push({ d: k, keep: COVER.engine[kind], what: 'A vehicle', mat: 'metal', b, tall: hAt(b.x, b.y) + b.h * 0.7 });
    }
    L.push({
      d,
      keep: COVER[b.m === 'car' ? 'door' : b.m || 'wood'][kind],
      what: b.m === 'car' ? 'A vehicle' : b.thing ? 'Furniture' : 'A wall',
      mat: b.m === 'car' ? 'metal' : b.m === 'hard' ? 'stone' : 'wood',
      b,
      tall: hAt(b.x, b.y) + b.h,
      ...(b.sill ? { top: b.h / LIFE, at: b, sill: true } : {}),
    });
  }
  for (const s of stems) {
    const ex = s[0] - x,
      ey = s[1] - y,
      al = ex * dx + ey * dy;
    if (al >= 5 && al < BODY.reach && Math.abs(ex * dy - ey * dx) < s[2])
      L.push({
        d: al,
        keep: COVER[s[2] < THICK ? 'tree' : 'hard'][kind],
        what: 'A tree',
        mat: 'tree',
        deep: Math.sqrt(Math.max(0, s[2] ** 2 - (ex * dy - ey * dx) ** 2)),
        tall: hAt(s[0], s[1]) + s[3],
      });
  }
  for (const p of G.posts) {
    const ex = p.x - x,
      ey = p.y - y,
      al = ex * dx + ey * dy,
      off = ex * dy - ey * dx;
    if (Math.abs(off) >= BAGS.r || al < -BAGS.r || al > BODY.reach) continue;
    const half = Math.sqrt(BAGS.r ** 2 - off ** 2);
    for (const d of [al - half, al + half]) {
      const at = Math.atan2(y + dy * d - p.y, x + dx * d - p.x);
      if (d > 2 && [at, at + 6.2832].some(q => q > BAGS.from && q < BAGS.to)) L.push({ d, keep: COVER.hard[kind], top: BAGS.top, at: p, mat: 'dirt' });
    }
  }
  return L.sort((a, b) => a.d - b.d);
}
// How high above the ground someone holds a gun, in map metres
const gunUp = m => (m.low ? (sillBy(m) ? 5.6 : 4) : 6.9),
  footAt = m => hAt(m.x, m.y) + (typeof floorAt === 'function' ? floorAt(m) : 0);
// What a well-aimed shot along heading a meets first: a soldier your people can see, a neighbor, or whatever stops it. { d, z, q, what }
// spot: a point in the air to shoot at, { x, y, z }
const lineOfFire = (who, a, spot) => {
  const o = bullet(who, a, 0, gunOf(who).ammo, Math.max(4, dist(who, spot)), 'chest', F.foes.filter(f => f.seen).concat(folkAbout(who)), {
      z: spot.z,
      dry: true,
    }),
    e = deerHit(who, a, o);
  return e ? { ...o, d: e.al, z: o.path(e.al), what: 'A deer' } : o;
};
// One bullet, from the muzzle to whoever or whatever it hits. far: how far away the shooter thinks the target is, which sets how high they hold.
// up: how far off the shot is up or down, in radians. The rules for a hit are in ballistics.js
// free.z: how high the spot aimed at is, for whoever aims by hand. Then the round goes where the sights point, over low things and into rises, and drops
// below the line of sight as it does in ballistics.js. free.dry: only look where it would go
function bullet(who, a, up_, id, far, aim, L, free) {
  const dx = Math.sin(a),
    dy = Math.cos(a),
    way = inTheWay(who.x, who.y, dx, dy, id, free ? farStems() : F.stems),
    z0 = free ? footAt(who) + gunUp(who) : 0,
    climb = free ? (free.z - z0) / far + up_ : 0,
    path = d => z0 + climb * d + pathAt(id, d) * LIFE,
    over = w => (free ? path(w.d) > (w.top ? hAt(w.at.x, w.at.y) + w.top * LIFE : (w.tall ?? 1e9)) : w.top),
    stop = way.find(w => !w.keep && !over(w));
  let end = stop ? stop.d : BODY.reach,
    what = stop ? stop.what : null;
  if (free)
    for (let d = 8; d < end; d += 6)
      if (path(d) < hAt(who.x + dx * d, who.y + dy * d)) {
        // the exact spot, or what is drawn would end a step further on
        let a = d - 6;
        end = d;
        for (let i = 0; i < 7; i++) {
          const m = (a + end) / 2;
          if (path(m) < hAt(who.x + dx * m, who.y + dy * m)) end = m;
          else a = m;
        }
        what = 'The ground';
        break;
      }
  const hold = pathAt(id, far) / far,
    size = free ? LIFE : BODY.scale; // aimed by hand, what is drawn is what can be hit
  const near = [];
  for (const q of L) {
    if (q.down || q.dead || q.hp <= 0) continue;
    const ex = q.x - who.x,
      ey = q.y - who.y,
      al = ex * dx + ey * dy,
      off = ex * dy - ey * dx;
    if (al > 0 && al < end && Math.abs(off) < 6) near.push({ q, al, off });
  }
  near.sort((x, y) => x.al - y.al);
  for (const { q, al, off } of near) {
    if (!(free && free.dry) && (!q.id || gunOf(who).pins)) q.sup = F.s + FIELD.pinned; // close enough to make soldiers keep their head down, and your people when it is a machine gun
    const part = q.low && !free && F.s - (q.shotT ?? -9) < CABIN.duck && sillBy(q) ? 'head' : aim, // behind a sill only the head of someone who shoots shows
      high = d => AIM[part] - (q.low ? 0.6 : 0) + pathAt(id, d) - hold * d + (up_ * d) / BODY.scale,
      z = free ? (path(al) - footAt(q)) / LIFE : high(al),
      // over a sill the line runs from the gun to the target, and not level with it
      pass = w => (w.sill ? lerp(gunUp(who) / LIFE, high(al), w.d / al) : high(w.d));
    if (!free && way.some(w => w.top && w.d < al && pass(w) < w.top)) continue;
    const v = way.reduce((s, w) => (w.d < al && !(free ? over(w) : w.top) ? s * w.keep : s), flown(id, al).v),
      r = strike(id, v, off / size, z, {
        low: q.low,
        side: Math.abs(Math.cos(a - q.h)) < 0.5,
        vest: q.ar > 0 ? { lv: q.lv, left: q.ar / 100 } : null,
        helm: !!helmOf(q),
      });
    if (r) return { d: al, z: path(al), q, r, path, u: off / size, h: z };
  }
  const by = what === 'The ground' ? { mat: 'dirt' } : stop;
  return free ? { d: end, z: path(end), what, path, by } : { d: Math.min(end, 260), by, open: end };
}
// What a hit does to the person
function wounded(q, r) {
  if (q.ar > 0) q.ar = r.left * 100;
  if (r.helm) helmGone(q);
  if (r.zone === 'leg') q.limp = true;
  if (r.zone === 'arm') q.arm = true;
  q.hp = r.fatal ? 0 : WOUND[r.zone].limb && !r.stopped ? Math.min(q.hp, Math.max(WOUND.limbFloor, q.hp - r.dmg)) : q.hp - r.dmg;
  q.bleed = (q.bleed || 0) + r.bleed;
  if (r.fatal) q.fatal = true;
  if (r.stopped) q.cd = Math.max(q.cd, 0.5); // it still knocks the wind out of them
  q.hurtT = F.s;
}
// Soldiers who have not noticed you, or are still in the first shock of an ambush
const offGuard = f => {
  const p = squadOf(f);
  return !p || !p.fight || f.shock > F.s;
};
function shoot(who, a, foe, opt = {}) {
  // who fires along heading a. Returns false if they cannot
  const p = foe ? null : P(who.id),
    g = gunOf(who),
    hush = p ? hushOf(p) : null; // quiet.js
  if (who.cd > 0 || who.rel > 0 || who.over) return false;
  if (who.mag <= 0) {
    reload(who, foe);
    return false;
  }
  who.mag--;
  if (p) {
    p.ammo = Math.max(0, p.ammo - 1);
    if (!who.mag) reload(who);
  }
  who.cd = g.cd * (opt.slow || 1);
  who.kick = 1;
  who.shotT = F.s;
  who.flash = hush ? hush.flash : 190;
  const sp = g.spread * (opt.spread || 1) * (who.v > 3 ? 2.2 : 1) * (p && p.wound ? 1.4 : 1) * (who.sup > F.s ? 1.7 : 1) * (who.arm ? 1.6 : 1);
  const aim = opt.aim || 'chest',
    skill = foe
      ? who.role === 'marksman'
        ? 'soldier'
        : 'foe'
      : p.vol && !p.trained
        ? 'green'
        : knows(p, 'scout')
          ? 'scout'
          : knows(p, 'soldier')
            ? 'soldier'
            : 'other',
    far = Math.max(8, (opt.far || 60) * (1 + (Math.random() + Math.random() - 1) * 1.5 * JUDGE[skill])),
    wide = () => (Math.random() + Math.random() - 1) * sp * (g.pellets ? 0.35 : 1),
    b = a + wide(),
    lift = wide(),
    hits = new Map(),
    folk = folkAbout(who).filter(m => m !== who),
    // neighbors with guns do not hit their own, and those on your side only soldiers
    reach = !foe ? F.foes.concat(folk) : who.help ? F.foes.filter(f => !isTown(f)) : isTown(who) ? F.men : F.men.concat(folk);
  for (let k = 0; k < (g.pellets || 1); k++) {
    const pat = () => (g.pellets ? (Math.random() + Math.random() - 1) * g.spread : 0),
      h = b + pat(),
      o = bullet(who, h, lift + pat(), g.ammo, opt.z != null ? Math.max(4, opt.far) : far, aim, reach, opt.z != null ? { z: opt.z } : null),
      game = foe ? null : deerHit(who, h, o); // living.js
    if (game) Object.assign(o, { d: game.al, z: o.path ? o.path(game.al) : o.z, what: 'A deer', by: null });
    else if (!foe) roundAtDrone(who, h, o);
    F.shots.push({
      x0: who.x + Math.sin(h) * 4,
      y0: who.y + Math.cos(h) * 4,
      x1: who.x + Math.sin(h) * o.d,
      y1: who.y + Math.cos(h) * o.d,
      z0: footAt(who) + gunUp(who),
      z1: opt.z != null ? o.z : null, // null: chest height
      t: F.s,
      foe: !!foe,
      hit: !!o.q,
      blood: (!!o.q && !o.r.stopped) || !!game,
      first: !k, // one flash and one empty case for each shot, however many pellets
      gun: foe ? who.gun : p.weapon,
      hush: !!hush,
      // for the picture only, in shotfx.js: who fired, what stopped it, and where it was meant to go
      who,
      on: o.q || null,
      at: o.h,
      by: o.by || null,
      plate: !!o.q && !!o.r.stopped,
      a: h,
      far,
      lift,
      open: o.open,
    });
    if (o.q) o.q.hitBy = { a: h, zone: o.r.zone, u: o.u, h: o.h, E: o.r.E, t: F.s, n: (o.q.hitBy && o.q.hitBy.t === F.s ? o.q.hitBy.n : 0) + 1 }; // which way they fall: dying.js
    if (g.ammo === 'arrow' && o.d < 200 && Math.random() < QUIET.arrow.keep)
      F.arrows.push({ x: who.x + Math.sin(h) * (o.d - 1), y: who.y + Math.cos(h) * (o.d - 1), z: o.q || o.what === 'The ground' ? null : o.z, h });
    if (F.range) rangeRound(who, h, o, p.weapon, !k);
    if (game && game.d.mood !== 'down') deerDown(game);
    if (!o.q) continue;
    if (!o.q.town) wounded(o.q, o.r);
    if (!hits.has(o.q) || o.r.dmg > hits.get(o.q).dmg) hits.set(o.q, o.r);
  }
  const last = F.shots[F.shots.length - 1];
  if (F.sound) F.sound(foe ? who.gun : p.weapon, dist(who, lead() || who), who, !!hush);
  if (!foe) {
    if (hits.size) F.hitT = F.s;
    const first = [...hits][0];
    if (first && who === lead()) F.word = { t: F.s, q: first[0], r: first[1] };
    if (!hush) {
      noise(who, p.weapon);
      if (F.rule === 'ambush') F.sprung = true;
    }
  }
  for (const [q, r] of hits) {
    if (q.town) folkHit(q, !foe, r.fatal || r.dmg >= FOLK.shot.dies);
    else if (q.id) {
      P(q.id).armor = q.ar;
      hitMan(q);
      if (!F.t || !G.teams.includes(F.t)) return true;
    } else if (q.hp <= 0) killFoe(q, false, hush);
    else {
      const s = squadOf(q);
      if (s) alarm(s, 'shot');
    }
  }
  if (hush && F.t) whisper(who, hush, last);
  return true;
}
function reload(m, foe) {
  if (m.rel > 0) return;
  if (foe) {
    m.rel = gunOf(m).reload;
    return;
  }
  const p = P(m.id),
    g = GUNS[p.weapon],
    [pile, k] = ammoPile(p.weapon, F.t);
  if (g.mag && p.ammo <= 0 && pile[k] > 0) {
    pile[k]--;
    p.ammo = WEAPONS[p.weapon].per;
  }
  if (p.ammo > m.mag && m.mag < g.mag) m.rel = g.reload;
}
function noise(who, w) {
  // everyone close hears the first shot; patrols further off are sent to look
  for (const p of squads()) if (!p.fight && dist(p, who) < (p.ride ? 480 : 330) * quieter()) alarm(p, 'noise');
  if (F.s - F.noiseT < 25) return;
  F.noiseT = F.s;
  heat(F.t, 25);
  bheat(F.t, 20);
  if (G.patrols.some(p => !p.fight && dist(p, who) < WEAPONS[w].noise * quieter())) dispatch(F.t, 300, 'search', 6);
}
function hitMan(m) {
  const p = P(m.id);
  if (m.fatal) return manDies(m);
  if (m.hp < 60 || m.bleed) {
    if (!p.wound) p.wound = 2880;
    if (p.eased) p.treated = p.eased = false; // hurt again: the medicine is undone
  }
  if (m.hp <= 0 && !m.down) {
    offOver(m);
    m.down = FIELD.downTime;
    m.hp = 0;
    m.bleed = 0;
    m.patch = 0;
    if (F.who === m.id) F.who = null;
    if (!standing().length) allDown();
  }
}
function manDies(m) {
  const t = F.t,
    p = P(m.id),
    on = wornLook(p);
  offOver(m);
  m.dead = true;
  m.down = 1e9; // nobody aims at them or tends them from here on
  drop(t, p, 'gone');
  log('bad', `${p.name} is dead.`, m);
  F.bodies.push({ x: m.x, y: m.y, h: m.h, kind: p.skill, w: p.weapon, on, empty: true, was: m, fall: m.fall, t0: F.s });
  F.men = F.men.filter(q => q !== m);
  if (F.who === m.id) F.who = null;
  if (!t.people.length || !leads(t).length) lostTeam();
  else if (!standing().length) allDown();
}
function allDown() {
  const t = F.t;
  for (const i of t.people.slice()) drop(t, P(i), R() < 0.6 ? 'captured' : 'gone');
  lostTeam();
}
function lostTeam() {
  const t = F.t,
    name = t.id,
    by = squads().filter(p => p.fight);
  for (const p of by) {
    p.n = Math.max(2, F.foes.filter(f => f.p === p.id && !f.dead).length);
    keepRoles(p);
    if (p.lp) p.lp.guards = p.n;
    calm(p, 70);
  }
  F.lost = true;
  const at = locName(t);
  if (endGroup(t)) {
    log('bad', `${name}'s group is gone. The last of it was near ${at}.`, t);
    truth(`${name} was lost in a fight at ${at}.`);
  }
}
const calm = (p, rest) => {
  delete p.fight;
  p.hunt = null;
  p.mode = p.lp ? 'guard' : 'rest';
  p.path = [];
  p.readKey = null;
  p.until = G.t + rest;
  if (F.t && F.t.hunt === p.id) {
    F.t.hunt = null;
    F.t.run = false;
  }
};
// hush: how close another soldier must be to hear them fall, when nothing louder gave it away. One of QUIET
function killFoe(f, bled, hush) {
  if (F.range) return rangeDown(f, bled);
  offOver(f);
  f.dead = true;
  f.hp = 0;
  const p = squadOf(f);
  if (f.folk) noted(f.folk).dead = G.t;
  if (f.named) namedDown(f.named, F.t);
  F.bodies.push({
    x: f.x,
    y: f.y,
    h: f.h,
    kind: TROOPS[(p && p.army) || 'coalition'].look,
    who: f.who,
    w: FOE_GUNS[f.gun].tripod ? 'none' : f.gun,
    role: f.role,
    vest: !f.folk,
    foe: true,
    kit: { ...newKit(f.role, p && p.army, f.ar, f.lv, f.gun), nade: f.nade || 0 },
    look: 0,
    was: f, // how they stood, for dying.js
    t0: F.s,
  });
  if (!p) return;
  if (F.trap && !p.fight) return blownUp(p, f);
  if (hush && !p.fight) return hushed(p, f, hush.fall, F.bodies[F.bodies.length - 1]);
  if (bled && !p.fight) {
    // died of it after the shooting stopped
    p.n--;
    keepRoles(p);
    return;
  }
  alarm(p, 'shot');
  p.lost = (p.lost || 0) + 1;
  if (f.role === 'leader') leaderDown(p);
}
// Who is left of a patrol
const keepRoles = p => (p.roles = F.foes.filter(f => f.p === p.id && !f.dead).map(f => f.role));
function leaderDown(p) {
  // nobody gives orders for a moment, and they give up sooner
  p.fight.noLead = true;
  for (const f of F.foes) if (f.p === p.id && !f.dead) f.react = Math.max(f.react, 0) + lerp(...SQUAD.leaderless, Math.random());
  tell('Their squad leader is down.');
}
function alarm(p, why) {
  // this patrol knows you are here
  if (p.fight || !F.t) return;
  const t = F.t;
  getDown(p);
  ensureFoes(p);
  // their radio operator starts calling at once; if that person falls first, no help comes
  p.fight = { x: p.x, y: p.y, call: p.raid ? 0 : F.s + lerp(...FIELD.callAfter, Math.random()), help: 0 }; // raiders have nobody left to call
  const shock = F.rule === 'ambush' && why !== 'seen',
    guns = FIELD.shockGuns[0] + FIELD.shockGuns[1] * standing().length;
  p.first = F.foes.filter(f => f.p === p.id && !f.dead).length + (p.lost || 0);
  p.seenT = F.s;
  if (p.mode === 'ambush' && p.readKey) foreknown(t);
  for (const f of F.foes)
    if (f.p === p.id) {
      f.react =
        p.mode === 'ambush' ? 0.3 : why === 'seen' ? 0.9 + Math.random() * 0.8 : shock ? lerp(...FIELD.shock, Math.random()) * guns : 1.3 + Math.random() * 1.2;
      if (shock) {
        f.shock = F.s + f.react;
        f.dive = f.shock + FIELD.scatter;
      }
      f.last = { x: lead() ? lead().x : t.x, y: lead() ? lead().y : t.y };
    }
  p.mode = 'hunt';
  p.hunt = t.id;
  p.order = null;
  p.lastK = { x: t.x, y: t.y, t: G.t };
  t.hunt = p.id;
  t.hide = 0;
  t.tasks = [];
  t.path = [];
  t.work = 0;
  heat(t, 18);
  observe(t, {
    kind: p.lp ? 'fact' : 'enemy',
    id: p.id,
    x: p.x,
    y: p.y,
    n: p.n,
    tone: 'bad',
    say: 'CONTACT AT',
    text: `In contact with ${p.band ? 'looters' : p.town ? 'armed people from ' + PLACE[p.town].name : p.lp?.who ? unitWords(p.lp) : p.law ? p.lp.name : p.lp ? (p.lp.at ? 'the soldiers at ' + p.id : 'the guards of a listening post') : 'a patrol of ' + p.n} near ${locName(t)}.`,
  });
  tryReport(t);
}
// Nobody is left of this patrol. New ones come a week later
function patrolGone(p, t) {
  p.truck = false;
  for (const q of G.trucks) if (q.owner === p.id) q.owner = null;
  calm(p, ENEMY.fresh);
  p.n = newSquad();
  patrolLost(p, t);
  F.foes = F.foes.filter(f => f.p !== p.id);
  truth(`${p.id} patrol was wiped out, and replaced a week later.`);
}
function endFight(p) {
  // dead, driven off, or shaken off
  if (p.town) return posseEnds(p);
  if (p.raid && !raidBroken(p)) return raidOnward(p);
  // a medic who is still standing saves the ones who would bleed out
  const saved = F.foes.some(f => f.p === p.id && !f.dead && f.role === 'medic');
  for (const f of F.foes) if (!saved && f.p === p.id && !f.dead && f.bleed && f.hp / f.bleed < BODY.spill) killFoe(f, true);
  const t = F.t,
    L = F.foes.filter(f => f.p === p.id && !f.dead),
    gone = p.lost || 0;
  delete p.lost;
  if (gone) fameUp(alive(t), gone * (p.band ? FOLK.fame.kill / 2 : p.law ? FOLK.fame.law : FOLK.fame.kill));
  if (gone)
    observe(t, {
      kind: 'fact',
      tone: 'good',
      x: t.x,
      y: t.y,
      say: 'CLEAR AT',
      text: `We put ${gone} of them down near ${locName(t)}.${L.length ? ' The rest pulled back.' : ''}`,
    });
  giveUps(p, gone);
  L.splice(0, L.length, ...F.foes.filter(f => f.p === p.id && !f.dead));
  p.n = L.length;
  keepRoles(p);
  F.sprung = false;
  F.flee = false;
  const sure = p.fight.help || p.fight.came;
  F.after = L.length || sure ? { at: Math.max(sure || 0, F.s + lerp(...FIELD.helpAfter, Math.random())), id: p.id, x: t.x, y: t.y } : null;
  for (const q of G.trucks) if (q.owner === p.id && gone) q.owner = null; // nobody left to drive it off
  if (p.convoy && gone) Object.assign(p, { afoot: true, parked: null }); // the trucks stay where they are
  if (p.lp) {
    p.lp.guards = p.n;
    if (p.law) lawHurt(p.lp, gone, t);
    else if (p.band) bandEnds(p);
    calm(p, 0);
    if (!p.n && !p.law && !p.lp.who && !p.band) truth(`The guards of ${p.id} were wiped out. New ones came a week later.`);
  } else if (p.n < 2) {
    patrolGone(p, t);
  } else if (gone) {
    p.n = Math.min(7, p.n);
    F.foes = F.foes.filter(f => f.p !== p.id || !f.dead);
    calm(p, 90);
  } else {
    delete p.fight;
    endHunt(p, t, true);
  }
  if (p.raid) raidQuit(p);
  else tell(gone ? (L.length ? `${gone} down. The rest pulled back.` : `All ${gone} of them are down.`) : 'You got away.');
  t.grace = G.t + 10;
  tryReport(t);
}
const soldier = (p, role) => {
  // a heavy gunner whose truck is not here has only a rifle
  const heavy = role === 'heavy' && !G.trucks.some(q => q.owner === p.id && dist(q, p) < 130),
    gun = roleGun(heavy ? 'rifle' : role, p.army);
  return { role, gun, mag: FOE_GUNS[gun].mag, ar: p.band ? 0 : 100, lv: TROOPS[p.army || 'coalition'].lv, nade: nadesOf(p, role) };
};
function ensureFoes(p) {
  const here = F.foes.filter(f => f.p === p.id && !f.dead),
    have = here.length;
  if (have >= p.n - (p.lost || 0)) return;
  const roles = rolesOf(p).slice();
  for (const f of here) roles.splice(roles.indexOf(f.role), 1);
  for (let i = have; i < p.n - (p.lost || 0); i++) {
    const s = p.lp ? sentry(i) : slot(i, p.fh || 0);
    F.foes.push({
      p: p.id,
      i,
      named: namedFoe(p, i),
      ...soldier(p, roles[i - have] || 'rifle'),
      x: p.x + s.x,
      y: p.y + s.y,
      h: p.fh || 0,
      v: 0,
      hp: 100,
      cd: Math.random(),
      rel: 0,
      react: 0,
      plan: 0,
      kick: 0,
      see: false,
      seen: false,
      chk: Math.random() * 0.2,
    });
    if (p.lp || p.convoy) stepOut(F.foes[F.foes.length - 1]);
  }
}

const sentry = i => {
  const a = i * 2.4 + Math.random() * 0.5,
    r = [16, 26, 40, 52, 34][i % 5];
  return { x: Math.sin(a) * r, y: Math.cos(a) * r };
};
function guardsNear(L) {
  // the guards of a post become people once you are close enough to meet them
  F.guards = F.guards.filter(p => p.fight || (dist(p, L) < FIELD.meet + 40 && p.lp.guards > 0) || void (F.foes = F.foes.filter(f => f.p !== p.id)));
  for (const lp of G.posts.concat(liveHolds(), G.law.filter(lawHere), namedHere(), bandsHere()))
    if (lp.guards > 0 && dist(lp, L) < FIELD.meet && !F.guards.some(p => p.lp === lp))
      F.guards.push({
        id: lp.id,
        lp,
        x: lp.x,
        y: lp.y,
        n: lp.guards,
        mode: 'guard',
        path: [],
        army: lp.kind === 'looters' ? 'looters' : lp.army || 'coalition',
        law: !!lp.army,
        band: lp.kind === 'looters',
      });
  for (const p of F.guards) if (p.band && !p.fight) Object.assign(p, { x: p.lp.x, y: p.lp.y }); // they do not stay in one place
}
function patrolTruck(p, dt) {
  // the truck keeps to the road beside its patrol
  let tr = G.trucks.find(q => q.owner === p.id);
  const q = roadNear(p, 110);
  if (!tr && q && !p.fight) tr = newTruck(q, p.id);
  if (tr && q && !p.fight && dist(tr, q) > 14) {
    const k = Math.min(1, (dt * FIELD.walk * 1.6) / dist(tr, q));
    tr.x = lerp(tr.x, q.x, k);
    tr.y = lerp(tr.y, q.y, k);
    tr.h = q.h;
  }
}
function helpFrom(p) {
  // the nearest road out of your sight, or open country when there is none
  const L = lead();
  let at = null;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * 6.283,
      q = roadNear({ x: L.x + Math.sin(a) * 260, y: L.y + Math.cos(a) * 260 }, 60);
    if (q && inMap(q) && standing().every(m => dist(m, q) > 190) && (!at || dist(q, p) < dist(at, p))) at = q;
  }
  if (at) at.road = true;
  else {
    const a = headTo(L, p) + (Math.random() - 0.5);
    at = { x: clamp(L.x + Math.sin(a) * 300, 30, W - 30), y: clamp(L.y + Math.cos(a) * 300, 30, W - 30) };
  }
  return at;
}
function comeBack(L) {
  // the survivors return with help, to where the fight was. They do not know where you are now
  const a = F.after,
    p = squads().find(q => q.id === a.id);
  F.after = null;
  if (!p || p.fight || p.lp || dist(a, L) > 330) return;
  const more = sendHelp(Math.round(lerp(...FIELD.helpSize, Math.random())));
  if (!more) return;
  if (p.out) {
    // nobody is left of them: only the help comes, and those who died are replaced a week later as ever
    p.owed = new Array(p.n).fill(p.out);
    p.out = p.n = 0;
    if (p.convoy) p.afoot = true; // they come on foot, not in its trucks
  }
  const at = helpFrom(p);
  F.foes = F.foes.filter(f => f.p !== p.id);
  Object.assign(p, {
    x: at.x,
    y: at.y,
    mode: 'route',
    order: null,
    path: [{ x: a.x, y: a.y }],
    fh: headTo(at, a),
    n: p.n + more,
  });
  Object.assign(p, {
    had: p.n,
    ride: false,
  });
  if (at.road && Math.random() < FIELD.helpTruck * wheels()) {
    G.trucks = G.trucks.filter(q => q.owner !== p.id);
    newTruck(at, p.id);
    p.truck = true;
  }
  tell('More soldiers are coming to look for their people. Time to go.');
}
function moreSoldiers(p) {
  const L = lead(),
    at = helpFrom(p),
    n = sendHelp(Math.round(lerp(...FIELD.helpSize, Math.random())));
  p.fight.help = 0;
  if (!n) return;
  if (at.road && Math.random() < FIELD.helpTruck * wheels()) newTruck(at, p.id);
  const i0 = Math.max(0, ...F.foes.filter(f => f.p === p.id).map(f => f.i)) + 1;
  for (let i = 0; i < n; i++) {
    const s = slot(i, 0);
    F.foes.push({
      p: p.id,
      i: i0 + i,
      ...soldier(p, i === 1 ? p.special : i === 3 ? 'medic' : 'rifle'),
      x: at.x + s.x,
      y: at.y + s.y,
      h: headTo(at, L),
      v: 0,
      hp: 100,
      cd: Math.random(),
      rel: 0,
      react: 0.5 + i * 0.4,
      plan: 0,
      kick: 0,
      see: false,
      seen: false,
      chk: Math.random() * 0.2,
      last: { x: L.x, y: L.y },
    });
  }
  p.n += n;
  p.first += n;
  p.fight.help = 0;
  p.fight.came = true;
  p.seenT = F.s;
  tell('More soldiers have arrived.');
}
// ---- Being seen ----
function spotRange(p, m, f) {
  const w = woodAt(m.x, m.y),
    t = F.t;
  let r = lerp(FIELD.see[0], FIELD.see[1], w) * brushHides(m, f) * clearAir(m, f && f.x != null ? f : m);
  if (isNight()) r *= F.lamp ? 1.25 : 0.42;
  r *= m.v > 3 ? TRAVEL[t.gait || 'careful'].seen : m.low ? 0.5 : 0.75;
  if (knows(P(m.id), 'scout')) r *= 0.8;
  r *= hideBy(P(m.id), m.v < 3, dressed(t), m);
  r *= 1 + Math.max(0, F.men.length - 2) * 0.05;
  if (F.s - (m.shotT ?? -9) < 1.5) r = Math.max(r, m.flash ?? 190);
  if (f && f.role === 'marksman') r *= SQUAD.eyes;
  if (F.rule === 'ambush' && m.v < 1 && m.low) r *= 0.7;
  if (f && Math.abs(wrap(headTo(f, m) - f.h)) > 1.25) r *= 0.35;
  if (!p.fight && dressed(t) && (m.flash === 0 || F.s - (m.shotT ?? -9) > 4)) r = Math.max(Math.min(r, 30), r * 0.5);
  if (!p.fight && looksPlain(t)) r *= FOLK.plain;
  if (p.fight) r = Math.max(r * (F.flee ? lerp(...FIELD.slip, Math.max(w, brushAt(m.x, m.y) * 0.6)) : 1.7), m.low && brushAt(m.x, m.y) > 0.6 ? 28 : 45);
  return Math.max(r, STEALTH.near);
}
const foeLit = f => {
  const d = Math.min(...standing().map(m => dist(m, f)));
  if (d > FIELD.meet * clearAir(f)) return false;
  if (!isNight()) return true;
  const p = squadOf(f);
  if ((p && p.mode !== 'ambush' && d < 260) || F.s - (f.shotT ?? -9) < 1) return true;
  if (d < 40) return true;
  if (standing().some(m => seesDark(P(m.id)) && dist(m, f) < FIELD.nvg && Math.abs(wrap(headTo(m, f) - (m.ah ?? m.h))) < 0.8)) return true;
  return F.lamp && standing().some(m => dist(m, f) < 130 && Math.abs(wrap(headTo(m, f) - (m.ah ?? m.h))) < 0.45);
};

// ---- One step of real time ----
function fStep(dt) {
  const t = F.t;
  if (!t || !G.teams.includes(t)) return;
  F.s += dt;
  stemsNear(t);
  syncMen();
  const L = lead();
  if (!L) return;
  guardsNear(L);
  captivesNear(L);
  if (F.after && F.s > F.after.at) comeBack(L);
  if (F.s > (F.lookT || 0)) {
    F.lookT = F.s + 0.4;
    for (const q of G.trucks) if (!q.known) q.known = standing().some(m => dist(m, q) < (isNight() ? 70 : 330) && clearLine(m, { x: q.x, y: q.y }));
  }
  const v = t.drive,
    moving = !!(v.x || v.y),
    hot = F.hot(),
    whole = !F.who;
  for (const m of F.men) {
    m.cd = Math.max(0, m.cd - dt);
    m.kick = Math.max(0, m.kick - dt * 7);
    if (m.rel > 0) {
      m.rel -= dt;
      if (m.rel <= 0) {
        m.rel = 0;
        m.mag = Math.min(P(m.id).ammo, GUNS[P(m.id).weapon].mag);
      }
    }
    if (m.down) {
      m.down -= dt;
      m.v = 0;
      if (m.down <= 0) {
        manDies(m);
        return;
      }
    } else if (m.bleed) {
      m.hp -= m.bleed * dt;
      if (m.v < 0.5 && F.s - (m.shotT ?? -9) > 1) tend(m, m, (dt * 3.2) / BODY.dress);
      if (m.hp <= 0) hitMan(m);
      if (!F.t || !G.teams.includes(t) || !lead()) return;
    }
  }
  // your own movement
  const gs = { fast: 1.5, careful: 1, hidden: 0.55 },
    flee = F.flee && hot,
    heavy = burden(t),
    spd = m =>
      heavy * FIELD.ours * gs[v.gait] * (P(m.id).wound ? 0.7 : 1) * (m.carry ? FIELD.carry : 1) * (F.drag && F.drag.who === m.id ? AMBUSH.drag.pace : 1);
  carryStep(flee);
  L.low = (!F.ride && v.gait === 'hidden' && !flee) || (!moving && F.rule !== 'attack' && (F.rule === 'ambush' || t.hide > G.t));
  const x0 = L.x,
    y0 = L.y,
    ease = 1 - Math.exp(-dt * 16),
    n = Math.hypot(v.x, v.y) || 1;
  F.go.x += (v.x / n - F.go.x) * ease;
  F.go.y += (v.y / n - F.go.y) * ease;
  const pace = Math.hypot(F.go.x, F.go.y),
    fired = F.trigger || L.shotT > F.s - 0.6;
  // walking, they keep facing where you aim and step sideways or back. Running, they look where they go, unless they shoot.
  // sights: there is a pointer or a thumb to aim with
  for (const m of F.men) m.eyes = null;
  // follow: on the screen, the body and the weapon always face where the view points, unless a key is held to look round (field.js)
  if ((F.follow || (F.sights && (v.gait !== 'fast' || fired))) && !flee) L.eyes = (F.follow && !F.sights ? F.heading : null) ?? L.ah ?? null;
  if (F.drag) L.eyes = headTo(L, F.drag.b); // walking backward, with both hands on it
  if (F.ride) rideStep(dt);
  else if (moving) walk(L, F.go.x, F.go.y, spd(L) * pace, dt);
  else if (flee) {
    const q = wayOut(L),
      pal = !L.carry && F.men.filter(o => o.down && !o.held && dist(o, L) < 45 && !F.men.some(n => n !== L && up(n) && n.aid === o.id))[0];
    if (pal) goTo(L, pal, FIELD.ours * 1.5, dt, 3);
    else walk(L, q.x, q.y, heavy * FIELD.ours * gs.fast * (P(L.id).wound ? 0.7 : 1) * (L.carry ? FIELD.carry : 1), dt);
  } else if (t.tasks.length && t.path.length) goTo(L, t, FIELD.ours * 3, dt, 0.5);
  else if (pace > 0.08 && !F.strip && !F.ransack && !t.tasks.length) walk(L, F.go.x, F.go.y, spd(L) * pace, dt);
  else L.v = 0;
  if (!F.t || !G.teams.includes(t) || !lead()) return;
  if (L.v > 2) F.face += wrap(headTo({ x: x0, y: y0 }, L) - F.face) * (1 - Math.exp(-dt * 4));
  if (moving || flee || !t.tasks.length) {
    t.x = L.x;
    t.y = L.y;
  }
  if (!moving) t.still = 1;
  else t.still = 0;
  // the sights settle on whoever is under them
  // (pick: the one under the pointer on the screen, null for nobody. Without a screen, whoever stands at the spot aimed at)
  F.on =
    F.pick !== undefined
      ? F.pick && !F.pick.dead && F.pick.seen && F.foes.includes(F.pick)
        ? F.pick
        : null
      : F.foes.filter(f => !f.dead && f.seen && dist(f, F.aim) < 4).sort((a, b) => dist(a, F.aim) - dist(b, F.aim))[0];
  const mark = F.on || F.aim;
  if (F.aim.z != null)
    L.ah = headTo(L, F.aim); // by hand: straight at the spot, with no help
  else if (L.ah == null || F.on || dist(L, F.aim) > 3) L.ah = headTo(L, mark); // a pointer on top of them does not spin them round
  // not aiming, they face the way the view points, not the spot it lands on: near a wall, seen from over the shoulder, that spot lies to one side
  const facing = F.follow && !F.sights && !fired && F.heading != null ? F.heading : L.ah;
  if ((!moving && !flee && (F.aim.z == null || F.sights || F.follow)) || (fired && L.eyes == null)) L.h += wrap(facing - L.h) * (1 - Math.exp(-dt * 14));
  // the rest: help the fallen, then keep formation, hold, or take cover
  const seenFoes = F.foes.filter(f => !f.dead && f.seen),
    hurtMen = F.men.filter(m => m.down || m.bleed);
  let k = 0;
  for (const m of F.men) {
    if (m === L || m.down || F.ride) continue;
    k++;
    const bang = nadeBy(m);
    if (bang) {
      // nobody needs to be told to run from a grenade
      m.low = false;
      walk(m, m.x - bang.x || 1, m.y - bang.y, FIELD.ours * 1.5, dt);
      continue;
    }
    if (F.deed && F.deed.pat === m) {
      // being treated: they keep still for it
      m.v = 0;
      m.low = true;
      continue;
    }
    const back = flee && !m.carry && F.men.length > 2 && (F.s + k * 2.2) % 4.4 < 1.5 && dist(m, L) < 75; // they take turns to stop and shoot
    m.cover = back;
    m.low = back || (v.gait === 'hidden' && !hot) || (F.rule === 'ambush' && !moving);
    const foe = seenFoes.slice().sort((a, b) => dist(a, m) - dist(b, m))[0];
    m.foe = foe;
    const sp = flee ? heavy * FIELD.ours * 1.5 * (P(m.id).wound ? 0.7 : 1) * (m.carry ? FIELD.carry : 1.15) : spd(L) * 1.25;
    let to = null,
      stop = 2.5;
    const pal = hurtMen
      .filter(q => q !== m && !q.held && !m.carry && !(flee && !q.down) && dist(q, m) < 90 && !F.men.some(o => o !== m && o.aid === q.id && up(o)))
      .sort((a, b) => dist(a, m) - dist(b, m))[0];
    m.aid = pal && (knows(P(m.id), 'medic') || !hot || flee) ? pal.id : null;
    if (m.aid) {
      if (goTo(m, pal, sp, dt, 3) && !flee) tend(m, pal, dt);
      continue;
    }
    if (back) {
      m.v = 0;
      if (foe) m.h = m.ah = headTo(m, foe);
      continue;
    }
    const b = F.strip && !hot ? bodyFor(m, L) : null;
    m.strip = !!b;
    if (b) {
      if (goTo(m, b, FIELD.ours * 1.3, dt, 4)) search(m, b, dt);
      continue;
    }
    if (F.ransack && !hot && !moving && houseAt(L) && ransackStep(m, houseAt(L), dt)) continue;
    if (F.stay && !flee && dist(m, L) < 170) {
      if (!m.post) m.post = { x: m.x, y: m.y };
      to = m.post;
    } else {
      m.post = null;
      const s = slot(k, F.face),
        base = moving || flee || !hot ? s : slot(k, headTo(L, foe || F.aim));
      to = { x: L.x + base.x, y: L.y + base.y };
      if (OPEN.length) to = besideIn(L, to, k);
      stop = moving || flee ? 0.4 : 3;
      if (hot && !moving && !flee && foe) {
        if (!m.cov || F.s > m.covT) {
          m.covT = F.s + 4;
          m.cov = coverNear(to, foe, 18) || to;
        }
        to = m.cov;
        stop = 1;
      } else m.cov = null;
    }
    if (F.s - (m.shotT ?? -9) < 0.35 && dist(m, to) < 40) m.v = 0;
    else keepUp(m, to, sp, dt, stop);
    if (foe && (hot || F.rule !== 'stealth')) m.ah = headTo(m, foe);
    else m.ah = whole ? headTo(m, F.aim) : m.v > 1 ? m.h : L.h;
    if (m.v < 1) m.h += wrap(m.ah - m.h) * (1 - Math.exp(-dt * 9));
  }
  if (F.tend) {
    const q = hurtMen.sort((a, b) => dist(a, L) - dist(b, L))[0];
    if (q && q !== L && dist(q, L) < 9 && !moving) tend(L, q, dt);
  }
  if (F.strip && !hot) {
    const b = !moving && bodyFor(L, L);
    if (b && goTo(L, b, FIELD.ours * 1.3, dt, 4)) search(L, b, dt);
    if (!F.men.some(m => up(m) && bodyFor(m, L))) stripDone();
  }
  bodyStep(L, moving, dt);
  burnStep(L, moving, dt);
  arrowsStep();
  handsStep(L, moving, dt);
  neighborsStep(L, dt);
  wildStep(L, dt);
  overStep(dt);
  // firing: you, then everyone else by their orders
  const mine = { aim: 'chest', far: dist(L, F.aim), z: F.aim.z, spread: (F.ads ? FIELD.held : F.aim.z != null ? FIELD.hip : 1) * (L.low || !moving ? 0.7 : 1) };
  F.wide = GUNS[P(L.id).weapon].spread * mine.spread * (L.v > 3 ? 2.2 : 1); // for the sights
  if (F.trigger && (autoOf(P(L.id)) || !F.held)) {
    if (whole) {
      for (const m of F.men)
        if (m === L && F.aim.z != null) shoot(L, L.ah, null, mine);
        else if (up(m) && dist(m, mark) < GUNS[P(m.id).weapon].range * 1.1) {
          m.ah = headTo(m, mark);
          if (m.v < 5) m.h = m.ah;
          if (m !== L && folkInLine(m, m.ah, dist(m, mark))) continue; // the others look before they shoot
          shoot(m, m.ah + (Math.random() - 0.5) * 0.02, null, { spread: 1.15, aim: 'chest', far: dist(m, mark) });
        }
    } else shoot(L, L.ah, null, F.aim.z != null ? mine : { ...mine, far: dist(L, mark) });
    if (!autoOf(P(L.id))) F.held = true;
  }
  if (!F.trigger) F.held = false;
  const near1 = Math.min(1e9, ...seenFoes.map(f => Math.min(...standing().map(m => dist(m, f)))));
  if (F.rule === 'ambush' && (near1 < FIELD.spring || hot)) F.sprung = true;
  const under = hot && squads().some(p => p.fight && F.s - (p.shotT ?? -9) < 6),
    free =
      flee || F.volley > F.s || F.rule === 'attack' || (F.rule === 'ambush' && F.sprung) || (F.rule === 'stealth' && under) || (F.rule === 'patrol' && hot);
  if (free)
    for (const m of F.men) {
      if (m.down || m.aid || m.carry || m.v > 4 || m.strip || (flee && !m.cover) || (m === L && (!whole || F.trigger || moving))) continue;
      const f = F.volley > F.s && F.mark && !F.mark.dead && F.mark.seen ? F.mark : pickFoe(m, seenFoes);
      if (!f) continue;
      const pn = P(m.id),
        g = GUNS[pn.weapon];
      if (dist(f, m) > g.range * 0.85) continue;
      if (!clearLine(m, f) || folkInLine(m, headTo(m, f), dist(m, f))) continue;
      if (m.tgt !== f) {
        m.tgt = f;
        m.cd = Math.max(m.cd, F.rule === 'ambush' && offGuard(f) ? Math.random() * 0.15 : 0.25 + Math.random() * 0.4);
      }
      m.ah = headTo(m, f);
      m.h = m.ah;
      if (
        shoot(m, m.ah, null, {
          far: dist(m, f),
          aim: F.rule === 'ambush' && offGuard(f) && NIJ[f.lv].plate && f.ar > 0 ? 'head' : 'chest', // time to place the shot past the plates
          slow: autoOf(pn) ? 2.6 : g.pace || 1.35,
          spread:
            (F.rule === 'ambush' && offGuard(f) ? FIELD.aim.calm : FIELD.aim.hot) *
            (knows(pn, 'soldier') ? FIELD.aim.trained : pn.vol && !pn.trained ? FIELD.aim.green : 1),
        })
      )
        m.cd *= 0.8 + Math.random() * 0.5;
    }
  foesStep(dt);
  droneFoot(dt);
  ambushStep(dt);
  if (!F.t || !G.teams.includes(t)) return;
  raidFoot(dt);
  F.shots = F.shots.filter(s => F.s - s.t < 0.5);
  if (F.bodies.length > 40) F.bodies.shift();
}
// Who each person shoots at: close ones first, spread over the squad, and first those who matter most, such as the radio operator before they can call for help
function pickFoe(m, L) {
  const g = GUNS[P(m.id).weapon].range * 0.85;
  if (m.tgt && !m.tgt.dead && m.tgt.seen && dist(m.tgt, m) < g && F.s < (m.tgtT || 0)) return m.tgt;
  m.tgtT = F.s + 1.5;
  const score = f => dist(f, m) + 30 * F.men.filter(o => o !== m && o.tgt === f && up(o)).length - ROLES[f.role].want;
  return L.filter(f => dist(f, m) < g)
    .sort((a, b) => score(a) - score(b))
    .find(f => clearLine(m, f));
}
// Away from them, bending toward trees
function wayOut(L) {
  const A = F.foes.filter(f => !f.dead && squadOf(f)?.fight);
  if (!A.length) return { x: Math.sin(L.h), y: Math.cos(L.h) };
  if (F.out && F.s < F.outT) return F.out;
  let bs = -1e9;
  const home = raidOn() ? headTo(L, G.raid.fall) : null;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.283,
      d = { x: Math.sin(a), y: Math.cos(a) },
      q = { x: L.x + d.x * 90, y: L.y + d.y * 90 };
    if (!inMap(q) || wetAt(q.x, q.y)) continue;
    const s =
      Math.min(...A.map(f => dist(f, q))) +
      woodAt(q.x, q.y) * 35 +
      speedAt(L, q) * 90 +
      (F.out ? (d.x * F.out.x + d.y * F.out.y) * 25 : 0) +
      (home == null ? 0 : Math.cos(a - home) * 60);
    if (s > bs) {
      bs = s;
      F.out = d;
    }
  }
  F.outT = F.s + 1.5;
  return F.out || { x: 0, y: 1 };
}
function breakAway() {
  F.flee = !F.flee;
  if (F.strip) stripDone();
  F.out = null;
  if (F.flee) F.volley = 0;
}
// What the fight in front of you looks like, from the soldiers your people have seen
function oddsNow(rule = F.rule) {
  if (!F.foes.some(f => f.seen && !f.dead)) return null;
  const seen = F.foes.filter(f => f.spot && !f.dead); // everyone counted so far, not only those in view this moment
  const foe = seen.reduce((s, f) => s + foeStrength(1, squadOf(f)?.army) * ROLES[f.role].power * clamp(f.hp / 100, 0.4, 1), 0),
    ready = rule === 'ambush' && (!F.hot() || seen.every(offGuard));
  return oddsOf(
    standing().map(m => P(m.id)),
    foe,
    ready,
  );
}
// Breaking away, someone who is down is picked up by whoever reaches them. Carrying is slow, but nobody bleeds out on a shoulder
function carryStep(flee) {
  for (const m of F.men) m.held = null;
  for (const m of F.men) {
    let q = m.carry && F.men.find(o => o.id === m.carry);
    if (!flee || m.down || !q || !q.down) q = null;
    if (!q && flee && up(m)) q = F.men.find(o => o.down && !o.held && dist(o, m) < 4.5);
    m.carry = q ? q.id : null;
    if (!q) continue;
    q.held = m.id;
    q.x = m.x - Math.sin(m.h) * 2;
    q.y = m.y - Math.cos(m.h) * 2;
    q.down = Math.max(q.down, 15);
  }
}
function tend(m, q, dt) {
  q.patch += (dt * wornBest([P(m.id)], 'aid')) / (knows(P(m.id), 'medic') ? 1.6 : 3.2);
  q.patchT = F.s;
  if (q.down) q.down = Math.max(q.down, 1.5);
  if (q.patch >= 1) {
    q.patch = 0;
    q.bleed = 0;
    if (!q.down) return;
    q.down = 0;
    q.hp = 45;
    P(q.id).wound = 2880;
  }
}
function volley() {
  F.volley = F.s + 6;
  const L = F.foes.filter(f => f.seen && !f.dead).sort((a, b) => dist(a, F.aim) - dist(b, F.aim));
  F.mark = F.on || (L[0] && dist(L[0], F.aim) < 40 ? L[0] : null);
  return L.length > 0;
}
// ---- Taking what they had ----
const lootNear = () => F.bodies.filter(b => b.foe && !b.empty && lead() && dist(lead(), b) < 130),
  bodyFor = (m, L) =>
    F.bodies
      .filter(b => b.foe && !b.empty && dist(b, L) < 130 && !(b.by && b.by !== m.id && F.men.some(o => o.id === b.by && up(o))))
      .sort((a, b) => dist(a, m) - dist(b, m))[0];
function search(m, b, dt) {
  b.by = m.id;
  m.low = true;
  b.look += dt / FIELD.strip;
  if (b.look < 1) return;
  b.empty = true;
  takeKit(F.t, b.kit, P(m.id), F.haul);
  F.searched++;
  for (const k in b.kit) if (b.kit[k] > 0 && (GEAR[k] || HAULS.includes(k))) F.left[k] = (F.left[k] || 0) + b.kit[k];
  if (haulText(F.haul)) tell(`Taken so far: ${haulText(F.haul)}.`);
  const p = P(m.id);
  m.ar = p.armor || 0;
  m.lv = p.lv || LOOT.vestLv;
  m.mag = Math.min(m.mag, p.ammo, GUNS[p.weapon].mag) || Math.min(p.ammo, GUNS[p.weapon].mag);
}
function stripDone() {
  F.strip = false;
  for (const m of F.men) m.strip = false;
  sumHaul();
}
// Says what the bodies had, and keeps it in the messages. You were there, so no radio is needed
function sumHaul() {
  if (!F.searched) return;
  const hand = (F.looked || []).length > 0; // gone through by hand: what is left was left on purpose
  bodyLeft();
  const w = haulText(F.haul),
    left = haulText(F.left),
    s =
      `Searched ${F.searched > 1 ? F.searched + ' bodies' : 'a body'}. ` +
      (w ? `Took ${w}.` : hand ? 'Took nothing.' : left ? 'Our packs are full, so we took nothing.' : 'Nothing worth taking.') +
      (left ? ` Left behind: ${left}.` : '');
  Object.assign(F, { haul: {}, left: {}, searched: 0 });
  tell(s);
  log(w ? 'good' : 'info', `${F.t.id}: ${s}`, F.t);
  tripNote(F.t, { t: G.t, tone: w ? 'good' : 'info', text: s });
}
const truckNear = () => {
  const L = lead();
  return L && !F.ride && G.trucks.find(q => dist(q, L) < 45 && !q.dead && (!q.owner || !F.foes.some(f => f.p === q.owner && !f.dead && dist(f, q) < 70)));
};
// Drive off in a truck, out of a fight if need be
function driveOff() {
  const t = F.t,
    tr = truckNear();
  if (!tr) return 'There is no truck close enough.';
  if (F.men.some(m => m.down)) return 'Someone is down. Get them up first.';
  if (F.men.some(m => dist(m, tr) > 60)) return 'Not everyone is at the truck yet.';
  if (F.foes.some(f => f.seen && !f.dead && dist(f, tr) < 70)) return 'They are too close to the truck.';
  if (!boardTruck(t, tr)) return 'Someone else has that truck.';
  for (const p of squads().slice()) if (p.fight) endFight(p);
  return null;
}
// ---- Burning a listening post's generator by hand ----
const postNear = () => {
  const L = lead();
  return L && G.posts.find(p => dist(p, L) < 38 && p.down < G.t);
};
function burnStep(L, moving, dt) {
  if (!F.burn) return;
  const p = postNear();
  if (!p || moving || F.hot()) {
    F.burn = 0;
    return;
  }
  F.burn += dt / (standing().some(m => knows(P(m.id), 'mechanic', 'soldier')) ? 5 : 9);
  if (F.burn < 1) return;
  F.burn = 0;
  heat(p, 45);
  bheat(p, 45);
  burnPost(F.t, p);
  dispatch(p, 600, 'search', 12);
  tryReport(F.t);
  tell('The generator is burning. That post is deaf for two days at least. Now get out.');
}

// Where a tripod gun stands: beside the truck, on the side of whoever they are fighting
function gunPost(f, p) {
  if (f.post) return f.post;
  const tr = G.trucks.find(q => q.owner === p.id);
  if (!tr) {
    // no truck, no gun
    f.gun = roleGun('rifle', p.army);
    f.mag = FOE_GUNS[f.gun].mag;
    return null;
  }
  const a = headTo(tr, f.last || lead() || f);
  return (f.post = { x: tr.x + Math.sin(a) * 22, y: tr.y + Math.cos(a) * 22 });
}
// Their medic goes to whoever is bleeding. True while busy with that
function medicStep(f, L, dt) {
  const q = f.bleed ? f : L.filter(o => !o.dead && o.bleed && dist(o, f) < 120).sort((a, b) => dist(a, f) - dist(b, f))[0];
  if (!q || f.sup > F.s) return false;
  if (q !== f && !goTo(f, q, FIELD.walk * FIELD.chase, dt, 4)) return dist(f, q) > 4.5 || false;
  f.v = 0;
  f.low = true;
  q.patch = (q.patch || 0) + dt / SQUAD.dress;
  if (q.patch >= 1) {
    q.patch = 0;
    q.bleed = 0;
  }
  return true;
}
function foesStep(dt) {
  if (F.range) return rangeStep(dt);
  const t = F.t;
  let firing = 0;
  for (const p of squads()) {
    const L0 = lead();
    if (!L0) return;
    const d = dist(p, L0);
    if (p.convoy && convoyFoot(p, dt)) continue;
    if (!p.fight && d > FIELD.meet) {
      if (p.truck && !p.convoy) G.trucks = G.trucks.filter(q => q.owner !== p.id);
      F.foes = F.foes.filter(f => f.p !== p.id);
      p.note = 0;
      continue;
    }
    if (p.truck && !p.convoy) patrolTruck(p, dt);
    if (p.path[0]) p.fh = headTo(p, p.path[0]);
    ensureFoes(p);
    const L = F.foes.filter(f => f.p === p.id && !f.dead);
    let best = 0,
      at = null,
      ear = null;
    for (const f of L) {
      f.cd = Math.max(0, f.cd - dt);
      if (f.bleed) {
        f.hp -= f.bleed * dt;
        if (f.hp <= 0) {
          killFoe(f, true);
          continue;
        }
      }
      if (f.heldT > F.s) {
        // someone has them from behind
        f.v = 0;
        f.seen = true;
        f.seenT = F.s;
        f.tg = f.ear = null;
        continue;
      }
      f.kick = Math.max(0, f.kick - dt * 7);
      if (f.rel > 0) {
        f.rel -= dt;
        if (f.rel <= 0) {
          f.rel = 0;
          f.mag = gunOf(f).mag;
        }
      }
      f.chk -= dt;
      if (f.chk <= 0) {
        f.chk = 0.15 + Math.random() * 0.1;
        f.tg = null;
        f.ear = null;
        let bd = 1e9;
        f.seen = false;
        for (const m of standing()) {
          const q = dist(m, f);
          if (q > FIELD.meet) continue;
          if (!p.fight && q < hearRange(p, m, f)) f.ear = m;
          const c = clearLine(m, f);
          if (c && q < (p.mode === 'ambush' && !p.fight ? 60 : FIELD.meet)) f.seen = true;
          if (c && q < bd && q < spotRange(p, m, f)) {
            bd = q;
            f.tg = m;
          }
        }
        if (f.seen && !foeLit(f)) f.seen = false;
        if (f.seen) {
          f.spot = true;
          f.seenT = F.s;
        }
        // those from the towns who have come out against them
        if (p.fight && !p.town)
          for (const m of helpersNear(f)) {
            const q = dist(m, f);
            if (q < bd && q < 260 && clearLine(m, f)) {
              bd = q;
              f.tg = m;
            }
          }
        if (f.tg && f.tg.id) f.note = 1 - bd / spotRange(p, f.tg, f);
      }
      if (!p.fight) {
        f.low = p.mode === 'ambush';
        f.set = 0;
        f.post = null;
        if (isWary(p)) waryMove(f, p, dt);
        else if (p.lp) {
          // walk a little, stand and look out, walk again
          if (!f.beat || F.s > f.beatT) {
            f.beat = sentry(f.i);
            f.beatT = F.s + 9 + Math.random() * 14;
            f.look = Math.atan2(f.beat.x, f.beat.y) + (Math.random() - 0.5);
          }
          goTo(f, { x: p.x + f.beat.x, y: p.y + f.beat.y }, FIELD.walk * 0.45, dt, 1.5);
        } else {
          const s = (['search', 'tosearch'].includes(p.mode) ? inLine : slot)(f.i, p.fh || 0);
          keepUp(f, { x: p.x + s.x, y: p.y + s.y }, FIELD.walk * 1.6, dt, 0.8);
        }
        if (!isWary(p) && p.path.length === 0 && f.v < 1 && Math.random() < dt * 0.3) f.look = Math.random() * 6.28;
        if (!isWary(p) && f.v < 1 && f.look != null) f.h += wrap(f.look - f.h) * dt * 3;
        if (f.tg && f.note >= best) {
          best = f.note;
          at = f.tg;
        }
        if (f.ear) ear = f.ear;
        continue;
      }
      // fighting
      if (f.react > 0) {
        f.react -= dt;
        f.v = 0;
        if (f.last) f.h += wrap(headTo(f, f.last) - f.h) * dt * 5;
        continue;
      }
      const g = gunOf(f),
        m = f.tg && up(f.tg) ? f.tg : null;
      if (m) {
        f.last = { x: m.x, y: m.y };
        p.seenT = F.s;
        for (const o of L) if (!o.tg) o.last = f.last;
      }
      const post = g.tripod && gunPost(f, p);
      f.plan -= dt;
      const to = f.last || t;
      if (f.plan <= 0) {
        f.plan = (2.2 + Math.random() * 2.2) * (p.fight.noLead ? 1.5 : 1);
        const third = f.i % 3,
          a = headTo(to, f) + (third === 2 ? (f.i % 2 ? 0.9 : -0.9) : (Math.random() - 0.5) * 0.5),
          r = m ? Math.min(ROLES[f.role].stand || FIELD.standOff[third], g.range * 0.7) : 8,
          q = { x: to.x + Math.sin(a) * Math.min(r, dist(f, to)), y: to.y + Math.cos(a) * Math.min(r, dist(f, to)) };
        f.go = (m && coverNear(q, to, 16)) || q;
        if (!p.fight.came && !p.raid && dist(f.go, p.fight) > FIELD.leash) f.go = null;
        f.moveT = F.s + 0.8 + Math.random() * 1.6;
      }
      if (f.role === 'medic' && medicStep(f, L, dt)) continue;
      if (f.nade) foeThrows(f, p, m, L);
      const d2 = m ? dist(f, m) : 1e9;
      f.low = !!m && f.v < 1;
      const pinned = f.sup > F.s;
      if (pinned) f.low = true;
      if (post) {
        // to the gun, a few seconds to get it ready, and there they stay
        if (goTo(f, post, FIELD.walk * FIELD.chase, dt, 2)) f.v = 0;
        f.set = f.v ? 0 : (f.set || 0) + dt;
        f.low = !f.v;
        if (f.set < SQUAD.setUp) continue;
      } else if (pinned && m) f.v = 0;
      else if (f.go && (!m || F.s < f.moveT || d2 > g.range * 0.8)) {
        if (goTo(f, f.go, FIELD.walk * FIELD.chase, dt, 1.5)) f.moveT = 0;
      } else f.v = 0;
      if (m && f.v < 3 && F.s > (f.dive || 0)) {
        f.ah = headTo(f, m);
        f.h += wrap(f.ah - f.h) * (1 - Math.exp(-dt * 9));
        if (d2 < g.range && firing < FIELD.foeFire && Math.abs(wrap(f.ah - f.h)) < 0.3) {
          firing++;
          if (
            shoot(f, f.ah, true, {
              far: d2,
              slow: 0.7 + Math.random() * 0.7,
              spread: (isNight() && !F.lamp ? 1.5 : 1) * (m.v > 14 ? FIELD.runHard : m.low ? (sillBy(m) ? CABIN.dark[+!!sillBy(m).shut] : 1.15) : 1),
            })
          ) {
            p.shotT = F.s;
            if (!F.t || !G.teams.includes(t)) return;
          }
        }
      }
    }
    if (!p.fight) {
      hushStep(p, L);
      const lure = p.lure && p.lure.t > F.s ? p.lure : null;
      p.note = clamp(
        (p.note || 0) +
          (at
            ? dt * (STEALTH.slow + best * 1.3) * (p.hunt === t.id || p.raid || p.keen > F.s ? 3 : 1)
            : ear && p.note < STEALTH.heard
              ? dt * 0.35
              : -dt * (isWary(p) ? 0.06 : 0.3)),
        0,
        1,
      );
      if (p.mode === 'ambush' && at) p.note = 1;
      if (!p.law && !p.raid) waryStep(p, L, at || ear || lure);
      if (p.note >= 1 && p.law) {
        // the UN and the deputies do not open fire. They look, and most of them call it in
        p.note = 0;
        if (G.t > (t.lawT || 0) && !p.lp.who) lawSees(p.lp, t);
      } else if (p.note >= 1 && p.band) bandSees(p);
      else if (p.note >= 1 && t.grace < G.t) alarm(p, 'seen');
    } else {
      const A = F.foes.filter(f => f.p === p.id && !f.dead),
        w = p.fight;
      if (w.call && F.s > w.call) {
        w.call = 0;
        if (A.some(f => f.role === 'radio')) {
          w.help = F.s + lerp(...FIELD.helpAfter, Math.random());
          heat(t, 20);
          tell('Their radio operator has called for help. Finish it or go.');
        }
      }
      if (w.help && F.s > w.help) {
        moreSoldiers(p);
        continue;
      }
      if (A.length) {
        p.x = A.reduce((s, f) => s + f.x, 0) / A.length;
        p.y = A.reduce((s, f) => s + f.y, 0) / A.length;
      }
      if (A.length <= Math.floor(p.first * SQUAD.quit[w.noLead ? 1 : 0]) || F.s - p.seenT > 16 || Math.min(...A.map(f => dist(f, L0))) > (F.flee ? 230 : 340))
        endFight(p);
    }
  }
}
