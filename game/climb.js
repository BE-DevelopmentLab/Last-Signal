// Getting over things: a wall, a barrier, sandbags, a fence or the hood of a car. Without a screen: what they can get over, how long it takes, where they
// land. The numbers are in OVER in data.js, and how it looks is in moves.js.
const HURDLES = []; // fences: they stop nobody and no bullet, but people have to climb them. Filled in by places.js, shaped like SOLIDS

// How high it is where they would cross, in metres, and between which points along it. Null if nobody gets over it
function lowPart(b) {
  if (b.m === 'car') {
    // the hood, and the trunk of a sedan. Everything else of a vehicle is too high
    const c = CARS.find(q => q.wall === b),
      s = c && OVER.cars[c.kind];
    return s ? { parts: s, slide: true } : null;
  }
  if (b.shut) return null; // a window behind shutters
  const top = b.h / LIFE;
  return top <= OVER.top ? { parts: [[-b.w / LIFE - 1, b.w / LIFE + 1, top]] } : null;
}
// The way over b for m, who goes along dx, dy and is at most `far` from it. Null if there is none
function wayOver(m, b, dx, dy, far, run) {
  const ex = m.x - b.x,
    ey = m.y - b.y,
    reach = Math.hypot(b.w, b.d) + far + 3;
  if (Math.abs(ex) > reach || Math.abs(ey) > reach) return null;
  const low = lowPart(b);
  if (!low) return null;
  const c = Math.cos(b.r),
    s = Math.sin(b.r),
    o = [ex * c - ey * s, ex * s + ey * c],
    v = [dx * c - dy * s, dx * s + dy * c],
    half = [b.w, b.d],
    wide = low.slide ? OVER.wideCar : OVER.wide;
  for (const i of low.slide ? [1] : half[1] <= half[0] ? [1, 0] : [0, 1]) {
    const j = 1 - i,
      way = Math.sign(v[i]);
    if (Math.abs(v[i]) < OVER.square || half[i] * 2 > wide * LIFE) continue;
    const gap = -way * o[i] - half[i] - 1.3;
    if (gap < -1.4 || gap > far || Math.abs(o[j]) > half[j] + 0.6) continue;
    const on = low.parts.find(q => o[j] >= q[0] * LIFE && o[j] <= q[1] * LIFE);
    if (!on) continue;
    const e = [0, 0];
    e[i] = way * (half[i] + 1.4 + (run ? OVER.land.run : OVER.land.walk));
    e[j] = o[j] + (v[j] / Math.abs(v[i])) * Math.abs(e[i] - o[i]) * 0.6;
    if (low.slide) e[j] = clamp(e[j], on[0] * LIFE, on[1] * LIFE);
    const to = { x: b.x + e[0] * c + e[1] * s, y: b.y - e[0] * s + e[1] * c };
    if (!landsWell(m, to, b)) continue;
    return { x0: m.x, y0: m.y, x1: to.x, y1: to.y, top: on[2], slide: !!low.slide, run: !!run, b };
  }
  return null;
}
// Nothing else in the way, somewhere to stand on the far side, and no drop behind it
function landsWell(m, to, b) {
  if (!inMap(to) || inWall(to.x, to.y, 1.3) || Math.abs(hAt(to.x, to.y) - hAt(m.x, m.y)) > OVER.drop * LIFE) return false;
  const d = dist(m, to) || 1;
  if (F.stems.some(q => Math.hypot(q[0] - to.x, q[1] - to.y) < q[2] + 1.4)) return false;
  for (let k = 1; k < d; k += 1.2) {
    const x = lerp(m.x, to.x, k / d),
      y = lerp(m.y, to.y, k / d);
    if (F.stems.some(q => Math.hypot(q[0] - x, q[1] - y) < q[2] + 0.9)) return false;
    if (SOLIDS.some(q => q !== b && Math.abs(q.x - x) < 90 && Math.abs(q.y - y) < 90 && !(q.tr && F.ride && q.tr === F.ride.id) && inBox(q, { x, y }, 0.8)))
      return false;
  }
  return true;
}
function findOver(m, dx, dy, far, run, fences) {
  for (const b of STAGE ? [] : HURDLES) {
    const p = wayOver(m, b, dx, dy, fences, run);
    if (p) return p;
  }
  if (far >= 0)
    for (const b of SOLIDS) {
      if (b.thing && far < OVER.reach) continue; // nobody jumps the furniture by walking into it
      const p = wayOver(m, b, dx, dy, far, run);
      if (p) return p;
    }
  return null;
}
// Called from walk() in fight.js with the way someone is going. Running, they take a low thing in their stride. Walking, they climb it after leaning on it
// for a moment. Sneaking, they stay behind it, unless told to go over (Space)
function climbs(m, dx, dy, v, dt) {
  if (m.carry || m.held || m.down || F.ride) return false;
  const able = m.id || (!!F.t && !!squadOf(m)?.fight), // soldiers do it only in a fight
    run = v > FIELD.ours * 1.2 && !m.limp;
  let far = -1;
  if (able && run && !(m.id && OFF.has('vault'))) far = v * OVER.stride;
  else if (able && !m.low) {
    const x = m.x + dx * v * dt * 1.5,
      y = m.y + dy * v * dt * 1.5;
    if (inWall(x, y, 1.3)) far = v * dt * 1.5 + 0.2;
    else m.press = 0;
  }
  const p = findOver(m, dx, dy, far, run, run ? v * OVER.stride : 0.4);
  if (!p) return false;
  if (!run && p.b.m !== 'fence' && (m.press = (m.press || 0) + dt) < OVER.push) {
    m.v = 0; // up against it, instead of sliding along it
    m.dir = Math.atan2(dx, dy);
    m.h += wrap((m.eyes ?? m.dir) - m.h) * (1 - Math.exp(-dt * 10));
    return true;
  }
  m.press = 0;
  startOver(m, p);
  return true;
}
function startOver(m, p) {
  const d = Math.hypot(p.x1 - p.x0, p.y1 - p.y0),
    pace = Math.max(m.v || 0, FIELD.ours);
  p.secs = Math.max(p.run ? d / (pace * 1.05) : 0, p.run ? OVER.secs.run : OVER.secs.walk) + (p.slide ? OVER.secs.slide : 0) + (m.limp ? 0.5 : 0);
  p.t = 0;
  p.side = m.side < 0 ? 'r' : 'l';
  m.over = p;
  m.was = null;
}
// Told to by hand: whatever is right ahead. eyes: the way they look, if they stand still
function overAhead() {
  const L = lead();
  if (!L || !up(L) || L.over || L.carry || F.ride || F.deed) return null;
  const v = F.t.drive,
    way = a => findOver(L, Math.sin(a), Math.cos(a), OVER.reach, false, OVER.reach);
  return v.x || v.y ? way(Math.atan2(v.x, v.y)) : way(L.ah ?? L.h) || way(L.h);
}
function climbNow() {
  const p = overAhead();
  if (p) startOver(lead(), p);
  return !!p;
}
// Hit on top of it, they come down on the nearer side
function offOver(m) {
  const p = m.over;
  if (!p) return;
  m.x = p.t > 0.4 ? p.x1 : p.x0;
  m.y = p.t > 0.4 ? p.y1 : p.y0;
  m.over = null;
}
// Moves everyone who is on the way over something
function overStep(dt) {
  for (const L of [F.men, F.foes])
    for (const m of L) {
      const p = m.over;
      if (!p) continue;
      p.t += dt / p.secs;
      if (p.t >= 1) {
        offOver(m);
        continue;
      }
      const k = p.run ? p.t : lerp(p.t, sstep(0.05, 0.95, p.t), 0.7);
      m.x = lerp(p.x0, p.x1, k);
      m.y = lerp(p.y0, p.y1, k);
      m.dir = Math.atan2(p.x1 - p.x0, p.y1 - p.y0);
      m.h += wrap(m.dir - m.h) * (1 - Math.exp(-dt * 12));
      m.v = Math.hypot(p.x1 - p.x0, p.y1 - p.y0) / p.secs;
      m.low = false; // up there anyone can see them
    }
}
