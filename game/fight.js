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
  hot: () => !!F.t && G.patrols.some(p => p.fight),
};
const up = m => !m.down,
  standing = () => F.men.filter(up),
  lead = () => F.men.find(m => m.id === F.who && up(m)) || F.men.find(up);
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
    aim: { x: t.x, y: t.y - 30 },
  });
  t.drive = { x: 0, y: 0, gait: 'careful' };
  stemsNear(t);
  syncMen();
}
function fLeave() {
  const t = F.t;
  for (const p of G.patrols) delete p.fight;
  if (t) delete t.drive;
  F.t = null;
  F.men = [];
  F.foes = [];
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
        hp: p.wound ? 60 : 100,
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
const roadD = (x, y) => {
  let m = 1e9;
  for (const r of ROADS)
    for (let i = 1; i < r.length; i++) {
      const a = r[i - 1],
        b = r[i];
      if (Math.abs(a.x - x) > 400 && Math.abs(b.x - x) > 400) continue;
      const dx = b.x - a.x,
        dy = b.y - a.y,
        t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      m = Math.min(m, Math.hypot(x - a.x - dx * t, y - a.y - dy * t));
    }
  return m;
};
const openGround = (x, y) =>
  riverD(x, y) < RIVER_W + 12 ||
  (ROAD[pIdx(x, y)] && roadD(x, y) < 13) ||
  Math.hypot(x - G.camp.x, y - G.camp.y) < 72 ||
  PLACES.some(p => Math.hypot(x - p.x, y - p.y) < (p.kind === 'town' ? 40 + p.n * 11 : 55));
// Always the same trees for the same spot. [x, y, trunk radius, height, crown size, tint, conifer]
const STEM = 100,
  stemCells = new Map();
let bigTrees = null;
const stemReset = () => {
  stemCells.clear();
  F.cell = '';
};
function stemCell(i, j) {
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
  F.nstem = (F.nstem || 0) + 1;
}
const inWall = (x, y, pad) =>
  SOLIDS.find(b => {
    const dx = x - b.x,
      dy = y - b.y;
    if (Math.abs(dx) > 60 || Math.abs(dy) > 60) return false;
    const c = Math.cos(b.r),
      s = Math.sin(b.r);
    return Math.abs(dx * c - dy * s) < b.w + pad && Math.abs(dx * s + dy * c) < b.d + pad;
  });
function wallHit(x, y, dx, dy, range, only) {
  let best = range;
  for (const b of only ? [only] : SOLIDS) {
    if (Math.abs(b.x - x) > range + 60 || Math.abs(b.y - y) > range + 60) continue;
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
  return d < 1 || (wallHit(a.x, a.y, (b.x - a.x) / d, (b.y - a.y) / d, d) >= d - 0.1 && (d < 45 || canSee(a, b, 4)));
};
function walk(m, dx, dy, sp, dt) {
  // one person, sliding round trunks and walls
  const n = Math.hypot(dx, dy);
  if (n < 0.001 || !dt) {
    m.v = 0;
    return;
  }
  dx /= n;
  dy /= n;
  const v = sp * clamp(speedAt(m, { x: m.x + dx * 20, y: m.y + dy * 20 }), 0.25, 1.05);
  let x = m.x + dx * v * dt,
    y = m.y + dy * v * dt;
  for (const q of F.stems) {
    const ex = x - q[0],
      ey = y - q[1],
      r = q[2] + 1.3;
    if (Math.abs(ex) > r || Math.abs(ey) > r) continue;
    const e = Math.hypot(ex, ey) || 0.01;
    if (e < r) {
      x = q[0] + (ex / e) * r;
      y = q[1] + (ey / e) * r;
      if (Math.hypot(x - m.x, y - m.y) < v * dt * 0.4) {
        x += -dy * v * dt * 0.7;
        y += dx * v * dt * 0.7;
      }
    }
  }
  if (inWall(x, y, 1.3)) {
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
  m.h += wrap(Math.atan2(dx, dy) - m.h) * (1 - Math.exp(-dt * 10));
}
const goTo = (m, q, sp, dt, stop = 2) => {
  const d = dist(m, q);
  if (d < stop) {
    m.v = 0;
    return true;
  }
  walk(m, q.x - m.x, q.y - m.y, Math.min(sp, d * 3), dt);
  return false;
};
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
function shoot(who, a, foe, opt = {}) {
  // who fires along heading a. Returns false if they cannot
  const p = foe ? null : P(who.id),
    g = GUNS[foe ? 'foe' : p.weapon];
  if (who.cd > 0 || who.rel > 0) return false;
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
  const sp = g.spread * (opt.spread || 1) * (who.v > 3 ? 2.2 : 1) * (p && p.wound ? 1.4 : 1),
    bonus = opt.bonus || 1;
  let any = null;
  for (let k = 0; k < (g.pellets || 1); k++) {
    const b = a + (Math.random() + Math.random() - 1) * sp,
      dx = Math.sin(b),
      dy = Math.cos(b);
    let d = wallHit(who.x, who.y, dx, dy, g.range),
      hit = null;
    for (const s of F.stems) {
      const ex = s[0] - who.x,
        ey = s[1] - who.y,
        al = ex * dx + ey * dy;
      if (al < 5 || al > d) continue;
      if (Math.abs(ex * dy - ey * dx) < s[2]) d = al;
    }
    for (const q of foe ? F.men : F.foes) {
      if (q.down || q.dead) continue;
      const ex = q.x - who.x,
        ey = q.y - who.y,
        al = ex * dx + ey * dy;
      if (al < 0 || al > d) continue;
      if (Math.abs(ex * dy - ey * dx) < (q.low ? 1.2 : 1.8)) {
        d = al;
        hit = q;
      }
    }
    F.shots.push({ x0: who.x + dx * 4, y0: who.y + dy * 4, x1: who.x + dx * d, y1: who.y + dy * d, t: F.s, foe: !!foe, hit: !!hit });
    if (hit) {
      any = hit;
      hit.hp -= g.dmg * bonus * (0.8 + Math.random() * 0.4) * (g.pellets ? clamp(1.25 - d / g.range, 0.3, 1) : 1);
      hit.hurtT = F.s;
    }
  }
  if (F.sound) F.sound(foe ? 'foe' : p.weapon, dist(who, lead() || who));
  if (!foe) {
    if (any) F.hitT = F.s;
    noise(who, p.weapon);
    if (F.rule === 'ambush') F.sprung = true;
  }
  if (any) {
    if (foe) hitMan(any);
    else if (any.hp <= 0) killFoe(any);
    else {
      const q = G.patrols.find(x => x.id === any.p);
      if (q) alarm(q, 'shot');
    }
  }
  return true;
}
function reload(m, foe) {
  if (m.rel > 0) return;
  if (foe) {
    m.rel = GUNS.foe.reload;
    return;
  }
  const p = P(m.id),
    g = GUNS[p.weapon];
  if (p.ammo <= 0 && F.t.carry.ammo > 0) {
    F.t.carry.ammo--;
    p.ammo = WEAPONS[p.weapon].rounds;
  }
  if (p.ammo > m.mag && m.mag < g.mag) m.rel = g.reload;
}
function noise(who, w) {
  // everyone close hears the first shot; patrols further off are sent to look
  for (const p of G.patrols) if (!p.fight && dist(p, who) < 330) alarm(p, 'noise');
  if (F.s - F.noiseT < 25) return;
  F.noiseT = F.s;
  heat(F.t, 25);
  bheat(F.t, 20);
  if (G.patrols.some(p => !p.fight && dist(p, who) < WEAPONS[w].noise)) dispatch(F.t, 300, 'search', 6);
}
function hitMan(m) {
  const p = P(m.id);
  if (m.hp < 60 && !p.wound) p.wound = 2880;
  if (m.hp <= 0 && !m.down) {
    m.down = FIELD.downTime;
    m.hp = 0;
    m.patch = 0;
    if (F.who === m.id) F.who = null;
    if (!standing().length) allDown();
  }
}
function manDies(m) {
  const t = F.t,
    p = P(m.id);
  drop(t, p, 'gone');
  log('bad', `${p.name} is dead.`, m);
  F.bodies.push({ x: m.x, y: m.y, h: m.h, kind: p.skill, w: p.weapon, empty: true });
  F.men = F.men.filter(q => q !== m);
  if (!t.people.length || !leads(t).length) lostTeam();
}
function allDown() {
  const t = F.t;
  for (const i of t.people.slice()) drop(t, P(i), R() < 0.6 ? 'captured' : 'gone');
  lostTeam();
}
function lostTeam() {
  const t = F.t,
    name = t.id,
    by = G.patrols.filter(p => p.fight);
  for (const p of by) {
    p.n = Math.max(2, F.foes.filter(f => f.p === p.id && !f.dead).length);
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
  p.mode = 'rest';
  p.path = [];
  p.readKey = null;
  p.until = G.t + rest;
  if (F.t && F.t.hunt === p.id) {
    F.t.hunt = null;
    F.t.run = false;
  }
};
function killFoe(f) {
  f.dead = true;
  f.hp = 0;
  F.bodies.push({ x: f.x, y: f.y, h: f.h, kind: 'foe', w: 'ar15' });
  const p = G.patrols.find(q => q.id === f.p);
  if (p) {
    alarm(p, 'shot');
    p.lost = (p.lost || 0) + 1;
  }
}
function alarm(p, why) {
  // this patrol knows you are here
  if (p.fight || !F.t) return;
  const t = F.t;
  ensureFoes(p);
  p.fight = true;
  p.first = F.foes.filter(f => f.p === p.id && !f.dead).length + (p.lost || 0);
  p.seenT = F.s;
  if (p.mode === 'ambush' && p.readKey) {
    log('bad', `A patrol was already waiting for ${t.id}. How did they know?`, t);
    G.warned = true;
  }
  for (const f of F.foes)
    if (f.p === p.id) {
      f.react = p.mode === 'ambush' ? 0.3 : why === 'seen' ? 0.9 + Math.random() * 0.8 : 1.3 + Math.random() * 1.2;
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
    kind: 'enemy',
    id: p.id,
    x: p.x,
    y: p.y,
    n: p.n,
    tone: 'bad',
    say: 'CONTACT AT',
    text: `In contact with a patrol of ${p.n} near ${locName(t)}.`,
  });
  tryReport(t);
}
function endFight(p) {
  // dead, driven off, or shaken off
  const t = F.t,
    L = F.foes.filter(f => f.p === p.id && !f.dead),
    gone = p.lost || 0;
  delete p.lost;
  if (gone)
    observe(t, {
      kind: 'fact',
      tone: 'good',
      x: t.x,
      y: t.y,
      say: 'CLEAR AT',
      text: `We put ${gone} of them down near ${locName(t)}.${L.length ? ' The rest pulled back.' : ''}`,
    });
  p.n = L.length;
  F.sprung = false;
  if (p.n < 2) {
    calm(p, 1440);
    p.x = PLACE.BRIDGE.x;
    p.y = PLACE.BRIDGE.y;
    p.n = 5 + ri(3);
    F.foes = F.foes.filter(f => f.p !== p.id);
    truth(`${p.id} patrol was wiped out, and replaced a day later.`);
  } else if (gone) calm(p, 90);
  else {
    delete p.fight;
    endHunt(p, t, true);
  }
  t.grace = G.t + 10;
  tryReport(t);
}
function ensureFoes(p) {
  const have = F.foes.filter(f => f.p === p.id && !f.dead).length;
  for (let i = have; i < p.n - (p.lost || 0); i++) {
    const s = slot(i, p.fh || 0);
    F.foes.push({
      p: p.id,
      i,
      x: p.x + s.x,
      y: p.y + s.y,
      h: p.fh || 0,
      v: 0,
      hp: 100,
      mag: 30,
      cd: Math.random(),
      rel: 0,
      react: 0,
      plan: 0,
      kick: 0,
      see: false,
      seen: false,
      chk: Math.random() * 0.2,
    });
  }
}

// ---- Being seen ----
function spotRange(p, m, f) {
  const w = woodAt(m.x, m.y),
    t = F.t;
  let r = lerp(FIELD.see[0], FIELD.see[1], w);
  if (isNight()) r *= F.lamp ? 1.25 : 0.42;
  r *= m.v > 3 ? TRAVEL[t.gait || 'careful'].seen : m.low ? 0.5 : 0.75;
  if (P(m.id).skill === 'scout') r *= 0.8;
  r *= 1 + Math.max(0, F.men.length - 2) * 0.05;
  if (F.s - (m.shotT ?? -9) < 1.5) r = Math.max(r, 190);
  if (f && Math.abs(wrap(headTo(f, m) - f.h)) > 1.25) r *= 0.35;
  if (p.fight) r = Math.max(r * 1.7, 45);
  return r;
}
const foeLit = f => {
  const d = Math.min(...standing().map(m => dist(m, f)));
  if (!isNight()) return d < 390;
  const p = G.patrols.find(q => q.id === f.p);
  if ((p && p.mode !== 'ambush' && d < 260) || F.s - (f.shotT ?? -9) < 1) return true;
  if (d < 40) return true;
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
    }
  }
  // your own movement
  const gs = { fast: 1.5, careful: 1, hidden: 0.55 },
    spd = m => FIELD.walk * gs[v.gait] * (P(m.id).wound ? 0.7 : 1);
  L.low = v.gait === 'hidden' || (!moving && F.rule !== 'attack' && (F.rule === 'ambush' || t.hide > G.t));
  if (moving) walk(L, v.x, v.y, spd(L), dt);
  else if (t.tasks.length && t.path.length) goTo(L, t, FIELD.walk * 3, dt, 0.5);
  else L.v = 0;
  if (moving || !t.tasks.length) {
    t.x = L.x;
    t.y = L.y;
  }
  if (!moving) t.still = 1;
  else t.still = 0;
  L.ah = headTo(L, F.aim);
  if (!moving || F.trigger || L.shotT > F.s - 0.6) L.h += wrap(L.ah - L.h) * (1 - Math.exp(-dt * 14));
  // the rest: help the fallen, then keep formation, hold, or take cover
  const seenFoes = F.foes.filter(f => !f.dead && f.seen),
    hurtMen = F.men.filter(m => m.down);
  let k = 0;
  for (const m of F.men) {
    if (m === L || m.down) continue;
    k++;
    m.low = (v.gait === 'hidden' && !hot) || (F.rule === 'ambush' && !moving);
    const foe = seenFoes.slice().sort((a, b) => dist(a, m) - dist(b, m))[0];
    m.foe = foe;
    const sp = spd(L) * 1.25;
    let to = null,
      stop = 2.5;
    const pal = hurtMen.filter(q => dist(q, m) < 90 && !F.men.some(o => o !== m && o.aid === q.id && up(o))).sort((a, b) => dist(a, m) - dist(b, m))[0];
    m.aid = pal && (P(m.id).skill === 'medic' || !hot) ? pal.id : null;
    if (m.aid) {
      if (goTo(m, pal, sp, dt, 4)) tend(m, pal, dt);
      continue;
    }
    if (F.stay && dist(m, L) < 170) {
      if (!m.post) m.post = { x: m.x, y: m.y };
      to = m.post;
    } else {
      m.post = null;
      const s = slot(k, L.h),
        base = moving || !hot ? s : slot(k, headTo(L, foe || F.aim));
      to = { x: L.x + base.x, y: L.y + base.y };
      stop = moving ? 2 : 5;
      if (hot && !moving && foe) {
        if (!m.cov || F.s > m.covT) {
          m.covT = F.s + 4;
          m.cov = coverNear(to, foe, 18) || to;
        }
        to = m.cov;
        stop = 1;
      } else m.cov = null;
    }
    if (F.s - (m.shotT ?? -9) < 0.35 && dist(m, to) < 40) m.v = 0;
    else goTo(m, to, sp, dt, stop);
    if (foe && (hot || F.rule !== 'stealth')) m.ah = headTo(m, foe);
    else m.ah = whole ? headTo(m, F.aim) : m.v > 1 ? m.h : L.h;
    if (m.v < 1) m.h += wrap(m.ah - m.h) * (1 - Math.exp(-dt * 9));
  }
  if (F.tend) {
    const q = hurtMen.sort((a, b) => dist(a, L) - dist(b, L))[0];
    if (q && dist(q, L) < 9 && !moving) tend(L, q, dt);
  }
  // firing: you, then everyone else by their orders
  if (F.trigger && (GUNS[P(L.id).weapon].auto || !F.held)) {
    if (whole) {
      for (const m of F.men)
        if (up(m) && dist(m, F.aim) < GUNS[P(m.id).weapon].range * 1.1) {
          m.ah = headTo(m, F.aim);
          if (m.v < 5) m.h = m.ah;
          shoot(m, m.ah + (Math.random() - 0.5) * 0.02, null, { spread: 1.15, bonus: surprise() });
        }
    } else shoot(L, L.ah, null, { spread: L.low || !moving ? 0.7 : 1, bonus: surprise() });
    if (!GUNS[P(L.id).weapon].auto) F.held = true;
  }
  if (!F.trigger) F.held = false;
  const near1 = Math.min(1e9, ...seenFoes.map(f => Math.min(...standing().map(m => dist(m, f)))));
  if (F.rule === 'ambush' && near1 < 48) F.sprung = true;
  const under = hot && G.patrols.some(p => p.fight && F.s - (p.shotT ?? -9) < 6),
    free = F.volley > F.s || F.rule === 'attack' || (F.rule === 'ambush' && F.sprung) || (F.rule === 'stealth' && under);
  if (free)
    for (const m of F.men) {
      if (m.down || m.aid || m.v > 4 || (m === L && (!whole || F.trigger || moving))) continue;
      const f = F.volley > F.s && F.mark && !F.mark.dead && F.mark.seen ? F.mark : seenFoes.slice().sort((a, b) => dist(a, m) - dist(b, m))[0];
      if (!f) continue;
      const pn = P(m.id),
        g = GUNS[pn.weapon];
      if (dist(f, m) > g.range * 0.85) continue;
      if (!clearLine(m, f)) continue;
      if (m.tgt !== f) {
        m.tgt = f;
        m.cd = Math.max(m.cd, 0.25 + Math.random() * 0.4);
      }
      m.ah = headTo(m, f);
      m.h = m.ah;
      if (
        shoot(m, m.ah, null, {
          slow: pn.weapon === 'ar15' ? 2.6 : pn.weapon === 'pistol' ? 2 : 1.35,
          spread: pn.skill === 'soldier' ? 1.1 : pn.vol && !pn.trained ? 2.2 : 1.6,
          bonus: surprise(),
        })
      )
        m.cd *= 0.8 + Math.random() * 0.5;
    }
  foesStep(dt);
  F.shots = F.shots.filter(s => F.s - s.t < 0.5);
  if (F.bodies.length > 40) F.bodies.shift();
}
const surprise = () => (F.rule === 'ambush' && !F.hot() ? 1.6 : 1); // the first volley of an ambush does more
function tend(m, q, dt) {
  q.patch += dt / (P(m.id).skill === 'medic' ? 1.6 : 3.2);
  q.patchT = F.s;
  q.down = Math.max(q.down, 1.5);
  if (q.patch >= 1) {
    q.down = 0;
    q.patch = 0;
    q.hp = 45;
    P(q.id).wound = 2880;
  }
}
function volley() {
  F.volley = F.s + 6;
  const L = F.foes.filter(f => f.seen && !f.dead).sort((a, b) => dist(a, F.aim) - dist(b, F.aim));
  F.mark = L[0] && dist(L[0], F.aim) < 40 ? L[0] : null;
  return L.length > 0;
}
const lootNear = () => F.bodies.filter(b => b.kind === 'foe' && !b.empty && F.men.some(m => up(m) && dist(m, b) < 14));
function loot() {
  const L = lootNear();
  L.forEach(b => (b.empty = true));
  const n = Math.min(Math.ceil(L.length * 0.5), Math.max(0, F.t.people.length * 7 - carrying(F.t)));
  F.t.carry.ammo += n;
  return n;
}

function foesStep(dt) {
  const t = F.t;
  let firing = 0;
  for (const p of G.patrols) {
    const L0 = lead();
    if (!L0) return;
    const d = dist(p, L0);
    if (!p.fight && d > 360) {
      F.foes = F.foes.filter(f => f.p !== p.id);
      p.note = 0;
      continue;
    }
    if (p.mode === 'raid') continue;
    ensureFoes(p);
    if (p.path[0]) p.fh = headTo(p, p.path[0]);
    const L = F.foes.filter(f => f.p === p.id && !f.dead);
    let best = 0;
    for (const f of L) {
      f.cd = Math.max(0, f.cd - dt);
      f.kick = Math.max(0, f.kick - dt * 7);
      if (f.rel > 0) {
        f.rel -= dt;
        if (f.rel <= 0) {
          f.rel = 0;
          f.mag = 30;
        }
      }
      f.chk -= dt;
      if (f.chk <= 0) {
        f.chk = 0.15 + Math.random() * 0.1;
        f.tg = null;
        let bd = 1e9;
        f.seen = false;
        for (const m of standing()) {
          const q = dist(m, f);
          if (q > 400) continue;
          const c = clearLine(m, f);
          if (c && q < (p.mode === 'ambush' && !p.fight ? 60 : 390)) f.seen = true;
          if (c && q < bd && q < spotRange(p, m, f)) {
            bd = q;
            f.tg = m;
          }
        }
        if (f.seen && !foeLit(f)) f.seen = false;
        if (f.tg) f.note = 1 - bd / spotRange(p, f.tg, f);
      }
      if (!p.fight) {
        f.low = p.mode === 'ambush';
        const s = slot(f.i, p.fh || 0);
        goTo(f, { x: p.x + s.x, y: p.y + s.y }, FIELD.walk * 1.6, dt, 1.5);
        if (p.path.length === 0 && f.v < 1 && Math.random() < dt * 0.3) f.look = Math.random() * 6.28;
        if (f.v < 1 && f.look != null) f.h += wrap(f.look - f.h) * dt * 3;
        if (f.tg) best = Math.max(best, f.note);
        continue;
      }
      // fighting
      if (f.react > 0) {
        f.react -= dt;
        f.v = 0;
        if (f.last) f.h += wrap(headTo(f, f.last) - f.h) * dt * 5;
        continue;
      }
      const m = f.tg && up(f.tg) ? f.tg : null;
      if (m) {
        f.last = { x: m.x, y: m.y };
        p.seenT = F.s;
        for (const o of L) if (!o.tg) o.last = f.last;
      }
      f.plan -= dt;
      const to = f.last || t;
      if (f.plan <= 0) {
        f.plan = 2.2 + Math.random() * 2.2;
        const role = f.i % 3,
          a = headTo(to, f) + (role === 2 ? (f.i % 2 ? 0.9 : -0.9) : (Math.random() - 0.5) * 0.5),
          r = m ? [72, 40, 52][role] : 8,
          q = { x: to.x + Math.sin(a) * Math.min(r, dist(f, to)), y: to.y + Math.cos(a) * Math.min(r, dist(f, to)) };
        f.go = (m && coverNear(q, to, 16)) || q;
        f.moveT = F.s + 0.8 + Math.random() * 1.6;
      }
      const d2 = m ? dist(f, m) : 1e9;
      f.low = !!m && f.v < 1;
      if (f.go && (!m || F.s < f.moveT || d2 > GUNS.foe.range * 0.8)) {
        if (goTo(f, f.go, FIELD.walk * (m ? 1.25 : 0.9), dt, 1.5)) f.moveT = 0;
      } else f.v = 0;
      if (m && f.v < 3) {
        f.ah = headTo(f, m);
        f.h += wrap(f.ah - f.h) * (1 - Math.exp(-dt * 9));
        if (d2 < GUNS.foe.range && firing < FIELD.foeFire && Math.abs(wrap(f.ah - f.h)) < 0.3) {
          firing++;
          if (shoot(f, f.ah, true, { slow: 0.7 + Math.random() * 0.7, spread: isNight() && !F.lamp ? 1.5 : 1 })) {
            p.shotT = F.s;
            if (!F.t || !G.teams.includes(t)) return;
          }
        }
      }
    }
    if (!p.fight) {
      p.note = clamp((p.note || 0) + (best > 0 ? dt * (0.18 + best * 1.3) * (p.hunt === t.id ? 3 : 1) : -dt * 0.3), 0, 1);
      if (p.mode === 'ambush' && best > 0) p.note = 1;
      if (p.note >= 1 && t.grace < G.t) alarm(p, 'seen');
    } else {
      const A = F.foes.filter(f => f.p === p.id && !f.dead);
      if (A.length) {
        p.x = A.reduce((s, f) => s + f.x, 0) / A.length;
        p.y = A.reduce((s, f) => s + f.y, 0) / A.length;
      }
      if (A.length <= Math.floor(p.first * 0.34) || F.s - p.seenT > 16 || Math.min(...A.map(f => dist(f, L0))) > 340) endFight(p);
    }
  }
}
