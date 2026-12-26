// How a living person moves: recorded human motion (mocap-data.js, cut by tools/mocap/cut.py) mixed by speed, feet that stay where they are put
// and follow the ground, knees worked out from hip and foot, and weight that leans with every start, stop and turn.
// Called from putPerson in field.js for everyone who has a skeleton. It only draws: nothing here may change the game or call R().
// Lengths are those of a model, 10 to the metre: x to their left, y up, z ahead. FIELD.scale and LIFE turn them into those of the map.
const GAIT = {
  on: BLENDER && typeof MOCAP_DATA !== 'undefined',
  ladder: ['amble', 'walk', 'brisk', 'jog', 'run', 'sprint'],
  walks: ['walkA', 'walkB', 'walkC', 'walkD'], // people do not all walk alike
  waits: ['waitA', 'waitB', 'waitC', 'lookA'],
  talks: ['talkA', 'talkB'],
  still: [0.1, 0.55], // metres a second: below the first they stand, above the second they walk
  slowest: 0.62, // rounds of steps a second. Slower than this, the steps get shorter instead
  slip: 1.7, // how far a planted foot may be from where the body wants it, before it lets go
  shuffle: 0.75, // the same standing still: then they take a small step
  twist: 0.6, // and how far they turn over their feet before they step round
  stepSecs: 0.34,
  crouch: 3.1, // how much lower the hips are when they sneak, and on one knee
  kneel: 4.3,
  stoop: 0.3, // how much further their backs bend when they sneak, in radians. The head stays up
  lean: 0.65, // how much of the true lean for a change of speed is shown
  calm: 0.02, // the moment of a recorded wait at which your own people stand, as a part of the whole of it
  nod: [0.1, 0.03], // and how far their heads turn and nod meanwhile, in radians
  rock: 0.4, // how much of the recorded rocking of the chest is kept when they walk or run
  ready: [0.75, 0.13], // with the weapon up: how much lower the hips are, and how far the chest leans over the front foot, in radians
  tuck: 0.12,
  away: 0.3, // seconds out of sight, after which their feet are no longer where they were
  gone: 6, // map units in one picture beyond their pace: they were moved, and did not walk
};
const LIVING = new WeakMap(); // what is kept about each person between pictures. Not on them, because people are saved
const CLIP = {};
const BONE = {}; // where each bone's turn is in a row
let ROWS = null,
  ROW = 0;
// Standing as built: where the joints are, on every model alike (art/blender/people.py)
const FRAME = {
  hipY: 9.3,
  hip: [0.95, 0, 0],
  waist: new THREE.Vector3(0, 1, 0),
  thigh: { r: new THREE.Vector3(-0.1, -4.2, 0.17), l: new THREE.Vector3(0.1, -4.2, 0.17) },
  shin: { r: new THREE.Vector3(-0.05, -4.1, -0.42), l: new THREE.Vector3(0.05, -4.1, -0.42) },
  ankle: 1,
};
FRAME.l1 = FRAME.thigh.r.length();
FRAME.l2 = FRAME.shin.r.length();

function unpackMocap() {
  const raw = atob(MOCAP_DATA.rows),
    b = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
  const v = new Int16Array(b.buffer),
    B = MOCAP_DATA.bones,
    from = B.length * 3 + 4,
    n = v.length / from;
  B.forEach((k, i) => (BONE[k] = i * 4));
  ROW = B.length * 4 + 4; // turns, the hips, which feet are down
  ROWS = new Float32Array(n * ROW);
  for (let r = 0; r < n; r++) {
    const a = r * from,
      o = r * ROW;
    for (let i = 0; i < B.length; i++) {
      const x = v[a + i * 3] / 32767,
        y = v[a + i * 3 + 1] / 32767,
        z = v[a + i * 3 + 2] / 32767;
      ROWS.set([x, y, z, Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z))], o + i * 4);
    }
    const h = o + B.length * 4,
      q = a + B.length * 3;
    ROWS.set([v[q] / 1000, v[q + 1] / 1000, v[q + 2] / 1000, v[q + 3]], h);
  }
  for (const k in MOCAP_DATA.clips) {
    const c = MOCAP_DATA.clips[k];
    CLIP[k] = { ...c, speed: c.go ? Math.hypot(...c.go) : 0 };
  }
  MOCAP_DATA.rows = null;
}

// ---- Mixing ----
const MIXED = { v: null, w: 0, down: 0, most: 0 };
function mixStart() {
  if (!MIXED.v) MIXED.v = new Float32Array(ROW);
  MIXED.v.fill(0);
  MIXED.w = MIXED.most = 0;
  MIXED.down = 3;
}
// Adds one recording at a moment t, from 0 to 1 through it
function mixIn(name, t, w) {
  if (w < 0.004) return;
  const c = CLIP[name],
    f = (((t % 1) + 1) % 1) * c.n,
    i = Math.min(c.n - 1, f | 0),
    k = f - i,
    a = (c.at + i) * ROW,
    b = (c.at + ((i + 1) % c.n)) * ROW,
    O = MIXED.v,
    end = ROW - 4;
  for (let j = 0; j < end; j += 4) {
    let d = 0,
      e = 0;
    for (let q = 0; q < 4; q++) d += ROWS[a + j + q] * ROWS[b + j + q];
    const s = d < 0 ? -k : k;
    for (let q = 0; q < 4; q++) e += O[j + q] * (ROWS[a + j + q] * (1 - k) + ROWS[b + j + q] * s);
    const u = e < 0 ? -w : w;
    for (let q = 0; q < 4; q++) O[j + q] += u * (ROWS[a + j + q] * (1 - k) + ROWS[b + j + q] * s);
  }
  for (let q = 0; q < 3; q++) O[end + q] += w * (ROWS[a + end + q] * (1 - k) + ROWS[b + end + q] * k);
  MIXED.w += w;
  if (w > MIXED.most) {
    MIXED.most = w;
    MIXED.down = ROWS[(k < 0.5 ? a : b) + end + 3];
  }
}
function mixEnd() {
  const O = MIXED.v,
    end = ROW - 4;
  for (let j = 0; j < end; j += 4) {
    const l = Math.hypot(O[j], O[j + 1], O[j + 2], O[j + 3]) || 1;
    for (let q = 0; q < 4; q++) O[j + q] /= l;
  }
  for (let q = 0; q < 3; q++) O[end + q] /= MIXED.w || 1;
}
const turnOf = (bone, q) => q.fromArray(MIXED.v, BONE[bone]);

// ---- The skeleton of a figure ----
const UPPER = [
  ['chest', 'spine'],
  ['neck', 'chest'],
  ['head', 'neck'],
  ['upperarm_r', 'chest'],
  ['forearm_r', 'upperarm_r'],
  ['hand_r', 'forearm_r'],
  ['upperarm_l', 'chest'],
  ['forearm_l', 'upperarm_l'],
  ['hand_l', 'forearm_l'],
];
// How each bone was built (before the arms were bent round a weapon), and how it stands now, to come back to
function rigOf(g) {
  if (g.rig) return g.rig;
  const R_ = (g.rig = { built: {}, inv: {}, undo: {}, rest: {}, at: g.bones.pelvis.position.clone(), over: new THREE.Quaternion() }),
    m = new THREE.Matrix4(),
    named = new Map(Object.entries(g.bones).map(([k, o]) => [o, k]));
  g.traverse(o => {
    if (o.isSkinnedMesh)
      o.skeleton.bones.forEach((b, i) => {
        const k = named.get(b);
        if (!k || R_.built[k]) return;
        R_.inv[k] = o.skeleton.boneInverses[i];
        R_.built[k] = new THREE.Quaternion().setFromRotationMatrix(m.copy(R_.inv[k]).invert());
      });
  });
  for (const k in g.bones) if (g.bones[k] && g.bones[k].isBone) R_.rest[k] = g.bones[k].quaternion.clone();
  for (let p = g.bones.pelvis.parent; p && p !== g; p = p.parent) R_.over.premultiply(p.quaternion);
  R_.under = R_.over.clone().invert();
  for (const [k, up_] of [...UPPER, ['foot_r', 'shin_r'], ['foot_l', 'shin_l']]) R_.undo[k] = R_.built[up_].clone().invert();
  R_.joints = [g.L, g.R, g.L.k, g.R.k, g.top].map(j => [j, j.position.clone()]);
  R_.waist = new THREE.Vector3(0, FRAME.hipY + 1 - 7.6, 0);
  return R_;
}
// Puts every joint and bone back as built. For whoever poses a figure in some other way: figures are shared, and this one may have been walking
function restPose(g) {
  if (!g.bones || !GAIT.on) return;
  const R_ = rigOf(g);
  for (const [j, p] of R_.joints) {
    j.position.copy(p);
    j.quaternion.identity();
  }
  for (const k in R_.rest) g.bones[k].quaternion.copy(R_.rest[k]);
  g.bones.pelvis.position.copy(R_.at);
  if (g.hold) {
    g.bones.rifle.position.copy(g.hold.at);
    g.bones.rifle.quaternion.copy(g.hold.q);
  }
  if (g.knife) g.knife.visible = false;
  if (g.blades) for (const k in g.blades) g.blades[k].visible = false;
}

// ---- The state of a person ----
function bodyOf(m) {
  let b = LIVING.get(m);
  if (!b) {
    // someone drawn afresh every time gets the same way of standing each time, from where they stand
    const s = Math.abs(Math.sin((m.x || 0) * 12.9898 + (m.y || 0) * 78.233) * 43758.5453) % 1;
    b = {
      new: true,
      seed: s,
      wait: GAIT.waits[((s * 97) % GAIT.waits.length) | 0],
      walk: GAIT.walks[((s * 31) % GAIT.walks.length) | 0],
      say: GAIT.talks[((s * 53) % GAIT.talks.length) | 0],
      ph: s,
      feet: [0, 1].map(() => ({ x: 0, y: 0, a: 0, on: true, ox: 0, oy: 0, oa: 0, step: 0, fx: 0, fy: 0, fa: 0 })),
      vx: 0,
      vy: 0,
      ax: 0,
      ay: 0,
      lx: 0,
      ly: 0,
      ux: 0,
      uy: 0,
      dip: 0,
      dv: 0,
      low: 0,
      talk: 0,
      x: m.x,
      y: m.y,
    };
    LIVING.set(m, b);
  }
  return b;
}

const GQ = Array.from({ length: 10 }, () => new THREE.Quaternion()),
  GV = Array.from({ length: 12 }, () => new THREE.Vector3()),
  GE = new THREE.Euler(),
  UPWARD = new THREE.Vector3(0, 1, 0),
  AHEAD = new THREE.Vector3(1, 0, 0),
  OUTWARD = new THREE.Vector3(0, 0, 1);
// One picture of one person. w: what putPerson has worked out: v (map units a second), lo (0 standing to 1 low), hip (how far the hips turn from
// where they face), fwd and side (which way they go, seen from the hips), pitch and turn of the upper body, lift (off the ground), free (nothing in
// their hands). work: bend, turn, lean and sit from the job they are at (neighborsview.js)
function moveBody(g, m, dt, w) {
  if (!ROWS) unpackMocap();
  const R_ = rigOf(g),
    by = g.bones,
    b = bodyOf(m),
    k = FIELD.scale,
    psi = (m.h || 0) + w.hip,
    C = Math.cos(psi),
    S = Math.sin(psi),
    mps = w.v / LIFE,
    fresh = b.new || !dt || F.s - b.seen > GAIT.away || Math.hypot(m.x - b.x, m.y - b.y) > GAIT.gone + w.v * dt * 2,
    work = w.work,
    sit = work ? (work.sit || 0) * work.k : 0;
  b.new = false;
  b.seen = F.s;
  b.x = m.x;
  b.y = m.y;
  // ---- which recordings, and how much of each
  const go = sstep(GAIT.still[0], GAIT.still[1], mps),
    back = sstep(0.1, 0.5, -w.fwd),
    name = i => (GAIT.ladder[i] === 'walk' ? b.walk : GAIT.ladder[i]);
  let i = 0;
  while (i < GAIT.ladder.length - 2 && mps > CLIP[name(i + 1)].speed) i++;
  const A = CLIP[name(i)],
    B = CLIP[name(i + 1)],
    mix = clamp((mps - A.speed) / (B.speed - A.speed), 0, 1),
    round = lerp(lerp(A.speed * A.secs, B.speed * B.secs, mix), lerp(1, 1.9, sstep(0.8, 3, mps)), back), // metres covered in one round of steps
    beat = Math.max(mps / round, GAIT.slowest * go), // rounds a second
    stride = beat > 0.01 ? clamp(mps / (beat * round), 0, 1.4) : 1,
    was = b.ph;
  if (go < 0.02)
    b.ph = b.seed > 0.5 ? 0.55 : 0.05; // the next step starts from standing
  else b.ph += beat * dt;
  if (go > 0.02) m.ph = (m.ph ?? 0) + (b.ph > was ? (b.ph - was) * 6.2832 : 0); // hear.js: a step is heard each time a foot lands
  b.clock = (b.clock ?? b.seed * 60) + dt;
  if (!dt) b.clock = F.s + b.seed * 60;
  const talk = (b.talk = fresh ? w.talk || 0 : b.talk + ((w.talk || 0) - b.talk) * (1 - Math.exp(-dt * 5))) * (1 - go);
  mixStart();
  // your own people stand still while they wait: only others shift about and look round (calm)
  mixIn(b.wait, w.calm ? GAIT.calm : b.clock / CLIP[b.wait].secs, (1 - go) * (1 - talk));
  mixIn(b.say, b.clock / CLIP[b.say].secs, (1 - go) * talk);
  mixIn(name(i), b.ph, go * (1 - mix) * (1 - back));
  mixIn(name(i + 1), b.ph, go * mix * (1 - back));
  mixIn('back', b.ph, go * back);
  mixEnd();
  const H = GV[0].fromArray(MIXED.v, ROW - 4); // where the hips are
  if (go < 1) {
    // the recorded man may drift a little as he waits. Sitting and working they keep their place
    const own = (1 - go) * (work ? 1 - work.k * 0.7 : 1);
    H.x *= lerp(1, 0.8, 1 - go) * (go + own);
    H.z *= lerp(1, 0.8, 1 - go) * (go + own);
  }

  const sway = [H.x, H.z];

  // ---- weight: they lean into a change of speed, and into a bend, as they would fall over if they did not
  const way = m.dir != null && w.v > 1 ? m.dir : (m.h || 0) + (w.fwd < 0 ? Math.PI : 0),
    vx = Math.sin(way) * mps,
    vy = Math.cos(way) * mps;
  if (fresh) {
    b.vx = vx;
    b.vy = vy;
    b.ax = b.ay = b.lx = b.ly = b.ux = b.uy = b.dip = b.dv = 0;
  } else {
    const h = Math.min(dt, 0.05),
      e = 1 - Math.exp(-h * 9),
      ax = (vx - b.vx) / Math.max(h, 0.008),
      ay = (vy - b.vy) / Math.max(h, 0.008);
    b.ax += (clamp(ax, -14, 14) - b.ax) * e;
    b.ay += (clamp(ay, -14, 14) - b.ay) * e;
    b.vx = vx;
    b.vy = vy;
    // a body gives and swings back a little: a spring that is not quite damped
    const f = 13,
      z = 0.62;
    for (const [p, u, a] of [
      ['lx', 'ux', b.ax],
      ['ly', 'uy', b.ay],
    ]) {
      const want = clamp((a / 9.8) * GAIT.lean, -0.3, 0.3);
      b[u] += ((want - b[p]) * f * f - 2 * z * f * b[u]) * h;
      b[p] += b[u] * h;
    }
    // pulling up hard, the knees take it
    const brake = clamp(-(b.ax * vx + b.ay * vy) / Math.max(mps, 0.6), 0, 10);
    b.dv += (brake * 7 - b.dip * 150 - b.dv * 17) * h;
    b.dip = clamp(b.dip + b.dv * h, -0.3, 1.1);
  }
  const leanF = b.lx * S + b.ly * C,
    leanS = b.lx * C - b.ly * S;
  H.z += leanF * 3.2;
  H.x += leanS * 3.2;

  // ---- how low they are, and what the job does to the hips
  const kn = w.lo * (1 - go);
  let drop = w.lo * lerp(GAIT.kneel, GAIT.crouch, go) + b.dip + (w.ready || 0) * GAIT.ready[0] * (1 - w.lo);
  const bend = work ? (work.bend || 0) * work.k : 0;
  H.z -= bend * 1.5; // the seat goes back as the shoulders go forward
  drop += Math.abs(bend) * 1.1;
  H.y -= drop;
  if (sit) {
    H.x *= 1 - sit;
    H.z = lerp(H.z, -0.2, sit);
    H.y = lerp(H.y, 5.0, sit);
  }

  // ---- the feet
  const flat = !!w.lift && w.lift > 0,
    base = hAt(m.x, m.y),
    // how much higher the ground is there than under them, in their own measure
    ground = (x, y) => (flat ? 0 : clamp((hAt(clamp(x, 0, W), clamp(y, 0, W)) - base) / k, -4, 4)),
    phi = Math.abs(w.side) > 0.02 ? Math.atan2(w.side, Math.abs(w.fwd)) * (w.fwd < -0.1 ? -1 : 1) : 0,
    cp = Math.cos(phi),
    sp = Math.sin(phi),
    pel = turnOf('pelvis', GQ[0]);
  if (sit) pel.slerp(GQ[1].identity(), sit);
  if (bend) pel.premultiply(GQ[1].setFromAxisAngle(AHEAD, bend * 0.45));
  if (w.lo) pel.premultiply(GQ[1].setFromAxisAngle(AHEAD, w.lo * 0.2));
  const legs = [];
  let other = null;
  for (const n of [0, 1]) {
    const q = n ? 'l' : 'r',
      sgn = n ? 1 : -1,
      f = b.feet[n],
      th = turnOf('thigh_' + q, GQ[2 + n * 2]),
      sh = turnOf('shin_' + q, GQ[3 + n * 2]),
      hip = GV[1 + n * 4]
        .set(FRAME.hip[0] * sgn, 0, 0)
        .applyQuaternion(pel)
        .add(H),
      knee = GV[9].copy(FRAME.thigh[q]).applyQuaternion(th),
      foot = GV[2 + n * 4].copy(FRAME.shin[q]).applyQuaternion(sh).add(knee);
    // where the recording puts the foot, from under the hips
    foot.x += FRAME.hip[0] * sgn + sway[0];
    foot.z += sway[1];
    foot.y = Math.max(foot.y + MIXED.v[ROW - 3], FRAME.ankle * 0.96);
    // steps go the way they are going, though the hips may face elsewhere, and are shorter when they creep
    let fx = foot.x - sgn * 1.05 * go,
      fz = foot.z * stride;
    const sx = fx * cp + fz * sp,
      sz = -fx * sp + fz * cp;
    foot.x = lerp(foot.x, sx + sgn * 1.05 * go, go);
    foot.z = lerp(foot.z, sz, go);
    let roll = 0;
    if (kn > 0.001) {
      foot.x = lerp(foot.x, n ? 1.35 : -1.25, kn);
      foot.y = lerp(foot.y, n ? 1 : 1.75, kn);
      foot.z = lerp(foot.z, n ? 2.5 : -3.3, kn);
      roll = n ? 0 : 0.95 * kn; // up on the toes of the one behind
    }
    if (sit) {
      foot.x = lerp(foot.x, sgn * 1.25, sit);
      foot.y = lerp(foot.y, 1, sit);
      foot.z = lerp(foot.z, n ? 4.4 : 3.7, sit);
    }
    // where that is on the map
    const tx = m.x + k * (foot.x * C + foot.z * S),
      ty = m.y + k * (-foot.x * S + foot.z * C),
      down = (MIXED.down >> n) & 1;
    let lifted = 0;
    if (fresh) Object.assign(f, { x: tx, y: ty, a: psi, on: true, ox: 0, oy: 0, oa: 0, step: 0 });
    else if (go < 0.35) {
      // standing: a foot stays where it is until the body has moved or turned too far over it. Then it takes a step, one foot at a time
      if (!f.on && !f.step) {
        f.fx = tx + f.ox;
        f.fy = ty + f.oy;
        f.fa = psi + f.oa;
        if (Math.hypot(f.ox, f.oy) + Math.abs(f.oa) > 0.25 || foot.y > 1.5) f.step = 0.001;
        else Object.assign(f, { on: true, x: f.fx, y: f.fy, a: f.fa });
      }
      if (f.on && !f.step && (!other || !other.step || other.step > 0.8)) {
        const far = Math.hypot(tx - f.x, ty - f.y) / k / 2;
        if (far > GAIT.shuffle * (1 - 0.65 * kn) || Math.abs(wrap(psi - f.a)) > GAIT.twist) {
          f.step = 0.001;
          f.fx = f.x;
          f.fy = f.y;
          f.fa = f.a;
        }
      }
      if (f.step) {
        f.step = Math.min(1, f.step + dt / GAIT.stepSecs);
        const e = sstep(0.05, 0.95, f.step);
        f.x = lerp(f.fx, tx, e);
        f.y = lerp(f.fy, ty, e);
        f.a = f.fa + wrap(psi - f.fa) * e;
        lifted = Math.sin(f.step * Math.PI) * 0.75;
        f.on = f.step >= 1;
        if (f.on) f.step = 0;
      }
      f.ox = f.x - tx;
      f.oy = f.y - ty;
      f.oa = wrap(f.a - psi);
      foot.y = lerp(Math.min(foot.y, roll ? 9 : 1.12), foot.y, go);
    } else {
      f.step = 0;
      const e = Math.exp(-dt * 13);
      if (f.on && down && Math.hypot(tx - f.x, ty - f.y) / k / 2 < GAIT.slip) {
        f.ox = f.x - tx;
        f.oy = f.y - ty;
        f.oa = wrap(f.a - psi);
      } else {
        f.on = false;
        f.ox *= e;
        f.oy *= e;
        f.oa *= e;
        if (down && Math.hypot(f.ox, f.oy) < 0.35 * (1 + mps * 0.3)) f.on = true;
        f.x = tx + f.ox;
        f.y = ty + f.oy;
        f.a = psi + f.oa;
      }
    }
    const dx = (f.x - m.x) / k,
      dy = (f.y - m.y) / k,
      up_ = ground(f.x, f.y);
    foot.set(dx * C - dy * S, foot.y + lifted + up_, dx * S + dy * C);
    legs.push({ q, n, hip, foot, th, sh, up: up_, roll, a: wrap(f.a - psi), f, down: f.on || go < 0.35 });
    other = f;
  }
  // one foot in the air: the weight goes over the other
  for (const l of legs)
    if (l.f.step) {
      const o = legs[1 - l.n],
        e = Math.sin(l.f.step * Math.PI);
      H.x += clamp(o.foot.x - H.x, -1.2, 1.2) * 0.4 * e;
      H.z += clamp(o.foot.z - H.z, -1.2, 1.2) * 0.2 * e;
      H.y -= 0.15 * e;
    }
  // on a slope the hips come down until the lower foot reaches
  const slope = Math.min(legs[0].up, legs[1].up, 0) * 0.75 + Math.max(0, Math.min(legs[0].up, legs[1].up));
  b.low = fresh ? slope : b.low + (slope - b.low) * (1 - Math.exp(-dt * 9));
  H.y += b.low;
  const far = (FRAME.l1 + FRAME.l2) * 0.992;
  for (const l of legs) {
    l.hip
      .set(FRAME.hip[0] * (l.n ? 1 : -1), 0, 0)
      .applyQuaternion(pel)
      .add(H);
    if (!l.down) continue;
    const d = Math.hypot(l.hip.x - l.foot.x, l.hip.z - l.foot.z),
      most = l.foot.y + Math.sqrt(Math.max(1, far * far - d * d));
    if (l.hip.y > most) {
      H.y -= (l.hip.y - most) * 0.9;
      legs[0].hip.set(-FRAME.hip[0], 0, 0).applyQuaternion(pel).add(H);
    }
  }
  legs[1].hip.set(FRAME.hip[0], 0, 0).applyQuaternion(pel).add(H);

  // ---- set the joints
  by.pelvis.quaternion.copy(R_.under).multiply(pel).multiply(R_.built.pelvis);
  by.pelvis.position.copy(R_.at).add(GV[9].set(H.x / 10, (H.y - FRAME.hipY) / 10, H.z / 10).applyQuaternion(R_.under));
  for (const l of legs) {
    const J = l.n ? g.R : g.L,
      { q, hip, foot, th, sh } = l,
      d = GV[9].copy(foot).sub(hip),
      len = clamp(d.length(), 2.2, far);
    d.normalize();
    // the knee points where the recorded one did, turned with the foot
    const out = GV[10]
      .set(0, 0, 1)
      .applyQuaternion(th)
      .applyAxisAngle(UPWARD, l.a * 0.6);
    if (kn && !l.n) out.lerp(GV[11].set(-0.15, -0.5, 1), kn);
    if (sit) out.lerp(GV[11].set(l.n ? 0.12 : -0.12, 0.6, 1), sit);
    out.addScaledVector(d, -out.dot(d)).normalize();
    const along = (FRAME.l1 ** 2 - FRAME.l2 ** 2 + len * len) / (2 * len),
      knee = GV[11]
        .copy(d)
        .multiplyScalar(along)
        .addScaledVector(out, Math.sqrt(Math.max(0, FRAME.l1 ** 2 - along * along))),
      low = d.multiplyScalar(len).sub(knee).normalize();
    aimTurn(th, FRAME.thigh[q], knee.normalize());
    aimTurn(sh, FRAME.shin[q], low);
    J.position.copy(hip);
    J.quaternion.copy(th);
    J.k.quaternion.copy(GQ[7].copy(th).invert()).multiply(sh);
    // the sole lies on the ground it stands on
    const ft = turnOf('foot_' + q, GQ[6]);
    if (go < 1) ft.slerp(GQ[7].setFromAxisAngle(UPWARD, l.n ? 0.12 : -0.12), (1 - go) * (l.f.step ? 0.5 : 1));
    if (l.roll) ft.premultiply(GQ[7].setFromAxisAngle(AHEAD, l.roll));
    ft.premultiply(GQ[7].setFromAxisAngle(UPWARD, l.a));
    if (!flat) {
      const s = 1.2,
        gx = (ground(l.f.x + s, l.f.y) - ground(l.f.x - s, l.f.y)) * k,
        gy = (ground(l.f.x, l.f.y + s) - ground(l.f.x, l.f.y - s)) * k;
      GV[9].set(-(gx * C - gy * S), 2 * s, -(gx * S + gy * C)).normalize();
      ft.premultiply(GQ[7].setFromUnitVectors(UPWARD, GV[9]));
    }
    by['foot_' + q].quaternion
      .copy(R_.undo['foot_' + q])
      .multiply(GQ[7].copy(sh).invert())
      .multiply(ft)
      .multiply(R_.built['foot_' + q]);
  }

  // ---- the upper body
  const spine = turnOf('spine', GQ[2]),
    top = g.top.quaternion;
  g.top.quaternion.setFromEuler(GE.set(w.pitch, w.turn, 0));
  if (w.free) {
    if (work) spine.slerp(GQ[7].identity(), work.k * 0.6);
    // the recorded chest rocks more than reads well from behind: the turn of the shoulders stays, the rocking is cut down
    if (go > 0 && !work) {
      const tw = GQ[7].set(0, spine.y, 0, spine.w).normalize(),
        rock = GQ[8].copy(spine).multiply(GQ[9].copy(tw).invert());
      spine.copy(GQ[9].identity().slerp(rock, lerp(1, OFF.has('rock') ? 1 : GAIT.rock, go))).multiply(tw);
    }
    top.multiply(spine);
  } else top.multiply(GQ[7].identity().slerp(spine, 0.3 * (1 - (w.steady || 0) * 0.8)));
  if (work) top.multiply(GQ[7].setFromEuler(GE.set(bend * 0.62, (work.turn || 0) * work.k, (work.lean || 0) * work.k)));
  if (w.lo && w.free) top.premultiply(GQ[7].setFromAxisAngle(AHEAD, 0.22 * w.lo));
  top.premultiply(GQ[7].setFromEuler(GE.set(leanF * 0.7, 0, -leanS * 0.7)));
  // it turns on the waist, which goes where the hips go
  g.top.position.copy(FRAME.waist).applyQuaternion(pel).add(H).sub(GV[9].copy(R_.waist).applyQuaternion(top));
  if (w.free) {
    for (const [c, up_] of UPPER) {
      const D = tuck(c, turnOf(c, GQ[7])),
        U = tuck(up_, turnOf(up_, GQ[8])).invert();
      by[c].quaternion.copy(R_.undo[c]).multiply(U).multiply(D).multiply(R_.built[c]);
    }
  } else for (const [c] of UPPER) by[c].quaternion.copy(R_.rest[c]);
  // standing, your own people move only the head, a little
  if (w.calm && go < 1 && by.head) {
    const t = b.clock + b.seed * 40;
    by.head.quaternion.multiply(
      GQ[7].setFromEuler(GE.set(Math.sin(t * 0.43) * GAIT.nod[1] * (1 - go), (Math.sin(t * 0.29) + 0.4 * Math.sin(t * 0.71)) * GAIT.nod[0] * (1 - go), 0)),
    );
  }
  b.H = b.H || new THREE.Vector3();
  b.H.copy(H);
  return b;
}
// The recorded man wore no coat and held his arms a little further out than ours need to
const tuck = (bone, q) => (/arm_|hand_/.test(bone) ? q.premultiply(GQ[9].setFromAxisAngle(OUTWARD, bone.endsWith('r') ? GAIT.tuck : -GAIT.tuck)) : q);
// Turns q so that a bone which points along `rest` as built now points along `to`, with no more twist than it had
function aimTurn(q, rest, to) {
  GV[8].copy(rest).applyQuaternion(q).normalize();
  q.premultiply(GQ[9].setFromUnitVectors(GV[8], to));
}
