// How people fall when they are shot, blown over or run down. Nothing here is a fixed movement: the body is a set of points tied together at the joints,
// pushed by what hit them and by how they were moving, and held up for a moment by muscles that give out. So no two falls are the same.
// It is only the picture. Who dies and where they lie is settled in fight.js. putPerson in field.js calls in here, and this must never call R().
const FALL = {
  heavy: 49, // gravity, in map metres
  step: 1 / 120,
  most: 6, // seconds until a body lies still at the latest
  rise: 0.9, // seconds to get up again
  // for each kind of wound: how long the legs hold, how hard it pushes, how long the body stays tense, and whether a hand goes to the wound.
  // A round weighs a few grams and pushes nobody over: people drop where they stand, as fast as their legs give out. SHOTS.shove in data.js
  // is how much of the push shows. legs is the longest: each fall takes some of it, so that not everyone goes down alike
  by: {
    head: { legs: 0.06, push: 7, tense: 0.1 },
    heart: { legs: 0.3, push: 8, tense: 0.35, clutch: 0.6 },
    chest: { legs: 0.55, push: 9, tense: 0.6, clutch: 1 },
    belly: { legs: 0.8, push: 6, tense: 0.9, clutch: 1.6, fold: 1 },
    arm: { legs: 0.8, push: 6, tense: 0.8, clutch: 0.8 },
    leg: { legs: 0.4, push: 4, tense: 1.1 },
    bled: { legs: 1.5, push: 0, tense: 1.5, clutch: 1.4, fold: 0.7 },
    throw: { legs: 0, push: 0, tense: 0.2 }, // taken down by hand: quiet.js. They are not hurt, and lie where they land
    chop: { legs: 0.15, push: 6, tense: 0.3, clutch: 0.5 }, // a hatchet or an axe: quiet.js
    knife: { legs: 1.1, push: -3, tense: 0.9, clutch: 0.9 },
    blast: { legs: 0, push: 0, tense: 0.15 },
    car: { legs: 0, push: 0, tense: 0.15 },
  },
};
// The points of a body. l and r are its own left and right
const PT = ['hl', 'hr', 'b', 'sl', 'sr', 'hd', 'el', 'er', 'wl', 'wr', 'kl', 'kr', 'al', 'ar'],
  // how far each stays off the ground, in tenths of a real metre
  THICKNESS = { hl: 1.15, hr: 1.15, b: 1.1, sl: 1.15, sr: 1.15, hd: 1.05, el: 0.55, er: 0.55, wl: 0.5, wr: 0.5, kl: 0.75, kr: 0.75, al: 0.75, ar: 0.75 },
  WEIGHT = { hl: 0.5, hr: 0.5, b: 0.5, sl: 0.6, sr: 0.6, hd: 1.2, el: 2, er: 2, wl: 2.6, wr: 2.6, kl: 1.2, kr: 1.2, al: 1.8, ar: 1.8 }, // the higher the lighter
  HEFT = {}, // each one's share of the whole weight
  // what is tied to what at a fixed length
  TIES = [
    ['hl', 'hr'],
    ['hl', 'b'],
    ['hr', 'b'],
    ['sl', 'sr'],
    ['b', 'sl'],
    ['b', 'sr'],
    ['sl', 'hd'],
    ['sr', 'hd'],
    ['sl', 'el'],
    ['sr', 'er'],
    ['el', 'wl'],
    ['er', 'wr'],
    ['hl', 'kl'],
    ['hr', 'kr'],
    ['kl', 'al'],
    ['kr', 'ar'],
  ],
  // and what never comes closer than a share of its length when standing, or than a number of tenths of a metre
  APART = [
    ['hl', 'sl', 0.72],
    ['hr', 'sr', 0.72],
    ['hl', 'sr', 0.74],
    ['hr', 'sl', 0.74],
    ['b', 'hd', 0.86],
    ['kl', 'sl', 0.6], // nobody folds up like a pocket knife
    ['kr', 'sr', 0.6],
    ['kl', 'hd', 0.52],
    ['kr', 'hd', 0.52],
    ['hl', 'al', 0.42],
    ['hr', 'ar', 0.42],
    ['sl', 'wl', 0, 2.4],
    ['sr', 'wr', 0, 2.4],
    ['kl', 'kr', 0, 1.5],
    ['al', 'ar', 0, 1.5],
    ['kl', 'b', 0, 3],
    ['kr', 'b', 0, 3],
    ['wl', 'hd', 0, 1.7],
    ['wr', 'hd', 0, 1.7],
    ['el', 'b', 0, 1.9],
    ['er', 'b', 0, 1.9],
    ['wl', 'b', 0, 1.7],
    ['wr', 'b', 0, 1.7],
  ];
for (const n of PT) HEFT[n] = 1 / WEIGHT[n] / PT.reduce((t, q) => t + 1 / WEIGHT[q], 0);
const FVEC = Array.from({ length: 12 }, () => new THREE.Vector3()),
  FQUA = Array.from({ length: 8 }, () => new THREE.Quaternion()),
  FMAT = new THREE.Matrix4();
// Where the joints of a figure are now, in the world
function jointsOf(g) {
  const by = g.bones,
    out = {},
    put = (k, o, up_ = 0) => (out[k] = o.localToWorld(new THREE.Vector3(0, up_, 0)));
  g.updateMatrixWorld(true);
  // g.L is the leg of their right side
  put('hl', g.R);
  put('hr', g.L);
  put('kl', g.R.k);
  put('kr', g.L.k);
  put('al', by.foot_l);
  put('ar', by.foot_r);
  put('b', by.spine);
  put('sl', by.upperarm_l);
  put('sr', by.upperarm_r);
  put('el', by.forearm_l);
  put('er', by.forearm_r);
  put('wl', by.hand_l);
  put('wr', by.hand_r);
  put('hd', by.head, 0.08);
  return out;
}
// Axes from the left and right side and a point above or below: x to their left, y up the body, z ahead
function axes(l, r, up_, q) {
  const x = FVEC[0].subVectors(l, r).normalize(),
    y = FVEC[1].copy(up_).addScaledVector(x, -up_.dot(x)).normalize(),
    z = FVEC[2].crossVectors(x, y);
  return q.setFromRotationMatrix(FMAT.makeBasis(x, y, z));
}
// How a figure is put together at rest. Kept with it, and used to put it back when it is lent to someone on their feet
function buildOf(g) {
  if (g.build) return g.build;
  bonesOf(g); // how the arms rest, for neighborsview.js, before anything here moves them
  const by = g.bones,
    B = (g.build = { keep: [] }),
    inTop = o => {
      g.updateMatrixWorld(true);
      return g.top.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
    };
  for (const o of [by.neck, by.foot_l, by.foot_r, by.rifle, by.upperarm_l, by.upperarm_r, by.forearm_l, by.forearm_r])
    if (o) B.keep.push([o, o.position.clone(), o.quaternion.clone()]);
  B.hip = g.L.position.clone().add(g.R.position).multiplyScalar(0.5);
  B.b = inTop(by.spine);
  const sl = inTop(by.upperarm_l),
    sr = inTop(by.upperarm_r);
  B.chest = axes(sl, sr, sl.clone().add(sr).multiplyScalar(0.5).sub(B.b), new THREE.Quaternion()).invert();
  const waist = B.b.clone().add(g.top.position).sub(B.hip);
  B.pelvis = axes(g.R.position, g.L.position, waist, new THREE.Quaternion()).invert();
  B.head = by.head.localToWorld(new THREE.Vector3(0, 0.08, 0));
  B.head = g.top.worldToLocal(B.head).sub(inTop(by.neck)).normalize();
  if (by.rifle) {
    // the gun as a line from its butt to its muzzle, in the space of the upper body
    const m = g.muzAt || new THREE.Vector3(-0.9, 6.4, g.muz);
    B.gun = { m: m.clone(), s: new THREE.Vector3(m.x, m.y, Math.max(0.6, m.z - 9)), q: by.rifle.quaternion.clone(), at: by.rifle.position.clone() };
  }
  return B;
}
function backTogether(g) {
  g.fell = false;
  for (const [o, p, q] of g.build.keep) {
    o.position.copy(p);
    o.quaternion.copy(q);
  }
  for (const o of [g, g.top, g.L, g.R, g.L.k, g.R.k]) o.quaternion.identity();
  g.top.position.set(0, 7.6, 0);
}

// ---- The fall ----
// m starts to fall from the pose that figure g has now
function startFall(g, m) {
  buildOf(g);
  const J = jointsOf(g),
    was = m.was || m,
    hit = was.hitBy && F.s - was.hitBy.t < 0.35 ? was.hitBy : { zone: was.hitBy ? 'bled' : 'chest', a: (was.h || 0) + Math.PI, E: 0 },
    kind = FALL.by[hit.zone] || FALL.by.chest,
    shot = !['knife', 'blast', 'car', 'bled', 'throw'].includes(hit.zone),
    how = shot ? { ...kind, legs: kind.legs * (0.35 + Math.random() * 0.65) } : kind,
    k = FIELD.scale,
    S_ = (m.fall = {
      p: {},
      o: {},
      b: {},
      len: {},
      near: [],
      s: 0,
      still: 0,
      k,
      ax: m.x,
      ay: m.y,
      how,
      hit,
      zone: hit.zone,
      r: Math.random,
      lead: Math.random() < 0.5 ? 'l' : 'r',
    });
  for (const n of PT) {
    S_.p[n] = J[n];
    S_.o[n] = J[n].clone();
    S_.b[n] = J[n].clone();
  }
  for (const [a, b] of TIES) S_.len[a + b] = J[a].distanceTo(J[b]);
  for (const [a, b, u, d] of APART) S_.near.push([a, b, u ? 0 : d * k, u]);
  S_.near.forEach(q => {
    if (q[3]) q[2] = ({ hlal: S_.len.hlkl + S_.len.klal, hrar: S_.len.hrkr + S_.len.krar }[q[0] + q[1]] || J[q[0]].distanceTo(J[q[1]])) * q[3];
  });
  S_.stand = Math.max(1, (S_.len.hlkl + S_.len.klal) * 0.98);
  S_.low0 = clamp(((J.hl.y + J.hr.y) / 2 - (J.al.y + J.ar.y) / 2) / S_.stand, 0.2, 1);
  S_.ruck = m.ruck === false ? 0 : 0.9;
  // everything keeps the speed they were moving at
  const dir = was.dir ?? was.h ?? 0,
    v = Math.min(30, was.sv || 0) * 0.85,
    push = (n, x, y, z) => S_.o[n].add(FVEC[3].set(-x, -y, -z).multiplyScalar(FALL.step)),
    any = () => Math.random() - 0.5;
  for (const n of PT) push(n, Math.sin(dir) * v, 0, Math.cos(dir) * v);
  const dx = Math.sin(hit.a),
    dz = Math.cos(hit.a);
  if (hit.zone === 'blast') {
    const f = clamp(70 - (hit.d || 0) * 0.9, 16, 52);
    for (const n of PT) {
      const q = 0.75 + Math.random() * 0.5 + (n[0] === 'a' || n[0] === 'k' ? 0.25 : 0);
      push(n, dx * f * 0.8 * q + any() * 9, Math.min(15, f * 0.36) * q, dz * f * 0.8 * q + any() * 9);
    }
  } else if (hit.zone === 'throw') {
    // off their feet already, and going the way they were sent: backward off a leg trip, forward and over from a throw
    const over = hit.kind === 'throw';
    for (const n of PT) {
      const top = n[0] === 's' || n === 'hd' || n[0] === 'e' || n[0] === 'w',
        feet = n[0] === 'a' || n[0] === 'k';
      push(
        n,
        dx * (over ? (feet ? 14 : 6) : top ? 3.5 : 1),
        over ? (feet ? -6 : -16) : top ? -9 : feet ? 7 : -2,
        dz * (over ? (feet ? 14 : 6) : top ? 3.5 : 1),
      );
    }
  } else if (hit.zone === 'car') {
    const f = Math.min(60, hit.v || 20);
    for (const n of PT) push(n, dx * f, n[0] === 's' || n === 'hd' ? 4 : 12, dz * f);
  } else {
    // a round pushes at the spot it goes in, more to one side when it is off the middle
    const f =
        how.push * SHOTS.shove * clamp(Math.sqrt((hit.E || 900) / 1800), 0.6, 1.7) * (0.8 + Math.random() * 0.5) * Math.min(1.6, 1 + ((hit.n || 1) - 1) * 0.12),
      face = Math.cos((was.h || 0) - hit.a), // 1: hit from behind
      side = clamp((hit.u || 0) / 0.22, -1, 1) * (face > 0 ? 1 : -1),
      one = { head: ['hd', 'hd'], leg: Math.random() < 0.5 ? ['kl', 'kl'] : ['kr', 'kr'], belly: ['hl', 'hr'] }[hit.zone] || ['sl', 'sr'];
    push(one[0], dx * f * (1 + side * 0.7), 0, dz * f * (1 + side * 0.7));
    push(one[1], dx * f * (1 - side * 0.7), 0, dz * f * (1 - side * 0.7));
    if (hit.zone === 'head') for (const n of ['sl', 'sr']) push(n, dx * f * 0.4 + any() * 2, 0, dz * f * 0.4 + any() * 2);
    else for (const n of ['hd', 'b']) push(n, dx * f * 0.55 + any() * 2, 0, dz * f * 0.55 + any() * 2);
    if (hit.zone === 'leg') S_.bad = one[0][1];
  }
  // which way they go when nothing pushes them: a little to one side, and forward more often than back
  const a = (was.h || 0) + any() * 2.4;
  S_.lean = [Math.sin(a), Math.cos(a)];
  if (hit.zone === 'knife' && was.grab) layDown(S_, was.h);
  // the gun leaves the hands
  if (g.build.gun) {
    const G_ = g.build.gun,
      w = q => g.top.localToWorld(q.clone());
    // from wherever they were holding it
    const now = g.bones.rifle,
      moved = q => q.clone().sub(G_.at).applyQuaternion(G_.q.clone().invert()).applyQuaternion(now.quaternion).add(now.position);
    S_.gun = {
      m: w(moved(G_.m)),
      s: w(moved(G_.s)),
      up: new THREE.Vector3(0, 1, 0),
      free: how.tense * (0.25 + Math.random() * 0.5),
      len: G_.m.distanceTo(G_.s) * k,
    };
    S_.gun.mo = S_.gun.m.clone();
    S_.gun.so = S_.gun.s.clone();
  }
  return S_;
}
// Killed from behind, they are not dropped: whoever holds them (moves.js) lets them down on their back, sitting first, with the legs out in front.
// This is where every point ends, measured like a figure from the middle of the chest: to their left, up, and toward the feet
function layDown(S_, h) {
  const { p, k, len } = S_,
    x = (p.sl.x + p.sr.x) / 2,
    y = (p.sl.z + p.sr.z) / 2,
    sx = Math.sin(h),
    sz = Math.cos(h),
    back = len.bsl / k,
    hip = back + 1,
    to = {};
  for (const [n, u, v, w] of [
    ['sl', 1.85, 1.7, 0],
    ['sr', -1.85, 1.5, 0],
    ['hd', 0.4, 1.5, -2.3],
    ['b', 0, 1.3, back * 0.95],
    ['hl', 0.95, 1.2, hip],
    ['hr', -0.95, 1.2, hip],
    ['kl', 1.5, 2.3, hip + 3.9],
    ['kr', -1.4, 0.9, hip + 4.1],
    ['al', 1.8, 0.8, hip + 7.6],
    ['ar', -2.1, 0.8, hip + 8.1],
    ['el', 3.9, 0.7, 1.4],
    ['wl', 4.1, 0.6, 3.8],
    ['er', -3.4, 0.8, 1.6],
    ['wr', -1, 2.4, 2.6],
  ]) {
    const X = x + (sz * u + sx * (w - 0.4)) * k,
      Z = y + (-sx * u + sz * (w - 0.4)) * k;
    to[n] = new THREE.Vector3(X, hAt(clamp(X, 0, W), clamp(Z, 0, W)) + v * k, Z);
  }
  S_.held = { secs: 0.95, to, from: Object.fromEntries(PT.map(n => [n, p[n].clone()])) };
  S_.how = { ...S_.how, legs: 0, tense: 0.01, clutch: 0 };
}
function letDown(S_) {
  const { p, o, held: H } = S_,
    t = S_.s / H.secs;
  for (const n of PT) {
    const c = n[0],
      u =
        c === 'h' && n !== 'hd'
          ? sstep(0, 0.72, t)
          : c === 'k' || c === 'a'
            ? sstep(0.05, 0.85, t)
            : c === 'b'
              ? sstep(0, 0.85, t)
              : c === 'e' || c === 'w'
                ? sstep(0, 1, t)
                : sstep(0.08, 1, t);
    p[n].copy(H.from[n]).lerp(H.to[n], u);
  }
  for (let i = 0; i < 6; i++) for (const [a, b] of TIES) tie(p, a, b, S_.len[a + b], 0);
  for (const n of PT) {
    p[n].y = Math.max(p[n].y, fallFloor(S_, p[n].x, p[n].z) + THICKNESS[n] * S_.k * 0.9);
    o[n].copy(p[n]);
    S_.b[n].copy(p[n]);
  }
}
const fallFloor = (S_, x, z) => hAt(clamp(x, 0, W), clamp(z, 0, W)) + S_.floor;
function fallStep(S_) {
  const { p, o, k, how } = S_,
    h = FALL.step,
    s = (S_.s += h),
    tense = clamp(1 - s / (how.tense || 0.01), 0, 1),
    legs = clamp(1 - s / (how.legs || 0.01), 0, 1),
    chest = FVEC[4].addVectors(p.sl, p.sr).multiplyScalar(0.5),
    mid = FVEC[5].addVectors(p.hl, p.hr).multiplyScalar(0.5),
    x = FVEC[6].subVectors(p.sl, p.sr).normalize(),
    up_ = FVEC[7].subVectors(chest, p.b).normalize(),
    face = FVEC[8].crossVectors(x, up_), // where the chest faces
    hipX = FVEC[9].subVectors(p.hl, p.hr).normalize(),
    ahead = FVEC[10].crossVectors(hipX, FVEC[11].subVectors(p.b, mid).normalize());
  if (S_.held && s < S_.held.secs) {
    letDown(S_);
    if (S_.gun) gunFall(S_, s);
    return;
  }
  const sinks = (p.hl.y - o.hl.y + p.hr.y - o.hr.y) / 2; // how fast the hips go up or down
  for (const n of PT) {
    // a tense body is stiff, and nothing moves faster than a fall or a push could make it
    const a = p[n],
      b = o[n],
      far = a.distanceTo(b),
      most = (S_.zone === 'blast' || S_.zone === 'car' ? 75 : 42) * h,
      slow = far > most ? most / far : 1,
      hand = how.clutch && s < how.clutch && n[0] === 'w' ? 0.93 : 1,
      vx = (a.x - b.x) * (0.997 - 0.012 * tense) * slow * hand,
      vy = (a.y - b.y) * (0.999 - 0.012 * tense) * slow * hand,
      vz = (a.z - b.z) * (0.997 - 0.012 * tense) * slow * hand;
    b.copy(a);
    a.x += vx;
    a.y += vy - FALL.heavy * h * h;
    a.z += vz;
  }
  for (const n of PT) S_.b[n].copy(p[n]);
  // muscles: the legs hold the hips up less and less, and the back holds the chest over them
  S_.lifted = 0;
  if (legs > 0) {
    const foot = Math.min(p.al.y, p.ar.y),
      want = foot + S_.stand * S_.low0 * lerp(0.45, 1, Math.min(1, legs * 1.5)) * (S_.bad ? 0.94 : 1),
      under = clamp(1.6 - Math.hypot((p.al.x + p.ar.x) / 2 - mid.x, (p.al.z + p.ar.z) / 2 - mid.z) / (2 * k), 0, 1), // no use when the feet are not below
      stands = foot < Math.max(fallFloor(S_, p.al.x, p.al.z), fallFloor(S_, p.ar.x, p.ar.z)) + (THICKNESS.al + 0.6) * k,
      lift = stands && sinks < 0 ? Math.min(-sinks + 0.002, Math.max(0, want - mid.y)) * Math.min(1, legs * 2.2) * 0.5 * under : 0; // held, never thrown up
    p.hl.y += lift * (S_.bad === 'l' ? 0.25 : 1);
    p.hr.y += lift * (S_.bad === 'r' ? 0.25 : 1);
    p.b.y += lift;
    S_.lifted = (lift * (S_.bad ? 2.25 : 3)) / 3;
    // a foot goes out to catch the fall
    const away = Math.hypot(chest.x - mid.x, chest.z - mid.z);
    if (legs > 0.15 && away > 0.5 * k) {
      const f = 'a' + S_.lead;
      p[f].x += (chest.x - mid.x) * 0.012 * legs;
      p[f].z += (chest.z - mid.z) * 0.012 * legs;
    }
  }
  if (tense > 0) {
    const q = tense * 0.035,
      fold = (how.fold || 0) * 2.4 * k,
      tall = S_.len.bsl * 0.93;
    for (const n of ['sl', 'sr']) {
      p[n].x += (mid.x + face.x * fold + x.x * (n === 'sl' ? 1 : -1) * S_.len.slsr * 0.5 - p[n].x) * q;
      p[n].z += (mid.z + face.z * fold + x.z * (n === 'sl' ? 1 : -1) * S_.len.slsr * 0.5 - p[n].z) * q;
      p[n].y += Math.max(0, p.b.y + tall * (how.fold ? 0.86 : 1) - p[n].y) * q * 1.4;
    }
  }
  if (s < 0.6 && how.legs) {
    p.sl.x += S_.lean[0] * 0.0016;
    p.sr.x += S_.lean[0] * 0.0016;
    p.sl.z += S_.lean[1] * 0.0016;
    p.sr.z += S_.lean[1] * 0.0016;
  }
  // a hand goes to where it hurts
  if (how.clutch && s < how.clutch) {
    const q = Math.min(1, s * 5) * 0.03 * Math.min(1, (how.clutch - s) * 3),
      at = FVEC[11]
        .copy(S_.zone === 'belly' || S_.zone === 'bled' ? p.b : chest)
        .addScaledVector(face, 1.5 * k)
        .addScaledVector(up_, S_.zone === 'belly' ? 0.5 * k : -1.2 * k);
    for (const n of how.fold ? ['wl', 'wr'] : ['w' + S_.lead]) p[n].lerp(at, q);
  }
  // the neck holds the head up a little
  const nod = clamp(tense + 0.12, 0, 1) * 0.06;
  p.hd.lerp(
    FVEC[11]
      .copy(chest)
      .addScaledVector(up_, S_.len.slhd * 0.8)
      .addScaledVector(face, 0.25 * k),
    nod,
  );
  // muscles only pull one part of a body against another: they cannot carry the whole of it anywhere
  const net = FVEC[11].set(0, 0, 0);
  for (const n of PT) net.addScaledVector(p[n], HEFT[n]).addScaledVector(S_.b[n], -HEFT[n]);
  net.y -= S_.lifted * HEFT.hl * 3;
  for (const n of PT) p[n].sub(net);
  if (how.legs && s < how.legs + 0.4)
    for (const n of ['al', 'ar']) {
      // a leg that still holds does not swing up into the air
      const over = p[n].y - fallFloor(S_, p[n].x, p[n].z) - (THICKNESS.al + 1) * k;
      if (over > 0) p[n].y -= Math.min(over, 0.5) * 0.08;
      if (over > 0 && p[n].y > o[n].y) o[n].y = p[n].y;
    }
  for (let i = 0; i < 5; i++) {
    for (const [a, b] of TIES) tie(p, a, b, S_.len[a + b], 0);
    for (const [a, b, d] of S_.near) tie(p, a, b, d, 1);
    // knees bend forward only, and elbows back
    for (const q of ['l', 'r']) {
      const K = p['k' + q],
        m = FVEC[11].addVectors(p['h' + q], p['a' + q]).multiplyScalar(0.5),
        d = (K.x - m.x) * ahead.x + (K.y - m.y) * ahead.y + (K.z - m.z) * ahead.z;
      if (d < 0.12 * k) {
        K.addScaledVector(ahead, (0.12 * k - d) * 0.5);
        p['a' + q].addScaledVector(ahead, (d - 0.12 * k) * 0.375);
        p['h' + q].addScaledVector(ahead, (d - 0.12 * k) * 0.104);
      }
      const E_ = p['e' + q],
        e = FVEC[11].addVectors(p['s' + q], p['w' + q]).multiplyScalar(0.5),
        c = (E_.x - e.x) * face.x + (E_.y - e.y) * face.y + (E_.z - e.z) * face.z;
      if (c > 0) {
        E_.addScaledVector(face, -c * 0.4);
        p['w' + q].addScaledVector(face, c * 0.26);
        p['s' + q].addScaledVector(face, c * 0.06);
      }
    }
    for (const n of PT) {
      const a = p[n],
        b = o[n],
        lying = face.y > 0 && 'bs'.includes(n[0]) ? face.y * S_.ruck : 0, // on their back, whatever is on it lies under them
        floor = fallFloor(S_, a.x, a.z) + (THICKNESS[n] + lying) * k;
      if (a.y < floor) {
        a.y = floor;
        // held feet stay where they are, and whatever slides soon stops
        const grip = n[0] === 'a' && legs > 0.05 ? 0.6 : n === 'hd' ? 0.12 : 0.22;
        b.x += (a.x - b.x) * grip;
        b.z += (a.z - b.z) * grip;
        if (b.y > a.y) b.y = a.y + (b.y - a.y) * 0.12;
        else if (b.y < a.y) b.y = a.y;
      }
    }
  }
  if (S_.walls)
    for (const n of PT)
      if (inWall(p[n].x, p[n].z, 0.3)) {
        p[n].x = o[n].x;
        p[n].z = o[n].z;
      }
  if (S_.gun) gunFall(S_, s);
}
function tie(p, a, b, len, least) {
  const A = p[a],
    B = p[b],
    dx = B.x - A.x,
    dy = B.y - A.y,
    dz = B.z - A.z,
    d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
  if (least && d >= len) return;
  const wa = WEIGHT[a],
    wb = WEIGHT[b],
    f = ((d - len) / d / (wa + wb)) * (least ? 0.6 : 1);
  A.x += dx * f * wa;
  A.y += dy * f * wa;
  A.z += dz * f * wa;
  B.x -= dx * f * wb;
  B.y -= dy * f * wb;
  B.z -= dz * f * wb;
}
function gunFall(S_, s) {
  const G_ = S_.gun,
    { p, k } = S_;
  if (s < G_.free) {
    // still in the right hand, sinking
    const at = p.wr,
      d = FVEC[11].subVectors(G_.m, G_.s);
    d.y -= 0.012 * G_.len;
    d.normalize();
    G_.mo.copy(G_.m);
    G_.so.copy(G_.s);
    G_.s.copy(at).addScaledVector(d, -G_.len * 0.35);
    G_.m.copy(at).addScaledVector(d, G_.len * 0.65);
    return;
  }
  if (!G_.left) {
    // it slips out of the hands: it is not thrown
    G_.left = true;
    for (const [a, b] of [
      [G_.m, G_.mo],
      [G_.s, G_.so],
    ]) {
      const v = FVEC[11].subVectors(a, b).clampLength(0, (S_.zone === 'blast' ? 30 : 9) * FALL.step);
      b.set(a.x - v.x, a.y - Math.min(v.y, 2 * FALL.step), a.z - v.z);
    }
  }
  for (const [a, b] of [
    [G_.m, G_.mo],
    [G_.s, G_.so],
  ]) {
    const x = (a.x - b.x) * 0.995,
      y = (a.y - b.y) * 0.999,
      z = (a.z - b.z) * 0.995;
    b.copy(a);
    a.x += x;
    a.y += y - FALL.heavy * FALL.step * FALL.step;
    a.z += z;
  }
  // a gun never stays standing on its end
  if (G_.down && Math.abs(G_.m.y - G_.s.y) > G_.len * 0.4) {
    const top = G_.m.y > G_.s.y ? G_.m : G_.s;
    top.x += S_.lean[0] * 0.0015;
    top.z += S_.lean[1] * 0.0015;
  }
  for (let i = 0; i < 3; i++) {
    const d = FVEC[11].subVectors(G_.m, G_.s),
      l = d.length() || 1e-6;
    d.multiplyScalar(((l - G_.len) / l) * 0.5);
    G_.m.sub(d);
    G_.s.add(d);
    for (const [a, b, r] of [
      [G_.m, G_.mo, 0.22],
      [G_.s, G_.so, 0.35],
    ]) {
      const f = fallFloor(S_, a.x, a.z) + r * k;
      if (a.y >= f) continue;
      // the hand may have held it lower than the ground: that must not throw it up
      if (b.y < a.y) b.y = f;
      a.y = f;
      G_.down = true;
      b.x += (a.x - b.x) * 0.3;
      b.z += (a.z - b.z) * 0.3;
      if (b.y > a.y) b.y = a.y + (b.y - a.y) * 0.25;
    }
  }
}
function fallOn(S_, m, dt) {
  // someone who is carried takes the whole body along
  const dx = m.x - S_.ax,
    dy = m.y - S_.ay;
  if (hauled(m)) {
    // pulled along by the shoulders: ambushview.js
    S_.ax = m.x;
    S_.ay = m.y;
    S_.how = { ...S_.how, legs: 0, tense: 0.01, clutch: 0 };
    S_.held = null;
    S_.asleep = false;
    S_.s = clamp(S_.s, 1, FALL.most - 1);
    S_.still = 0;
  } else if (dx || dy) {
    const up_ = hAt(m.x, m.y) - hAt(S_.ax, S_.ay);
    S_.ax = m.x;
    S_.ay = m.y;
    for (const n of PT)
      for (const q of [S_.p[n], S_.o[n]]) {
        q.x += dx;
        q.y += up_;
        q.z += dy;
      }
    S_.asleep = false;
    S_.s = Math.min(S_.s, FALL.most - 1);
    S_.still = 0;
  }
  if (S_.asleep) return;
  if (S_.walls === undefined) S_.walls = SOLIDS.some(b => Math.abs(b.x - m.x) < b.w + b.d + 14 && Math.abs(b.y - m.y) < b.w + b.d + 14);
  S_.floor = (typeof floorAt === 'function' && floorAt(m)) || onPlanks(m.x, m.y) || (wetAt(m.x, m.y) ? -1 : 0);
  S_.left = (S_.left || 0) + Math.min(dt, 0.1);
  while (S_.left >= FALL.step) {
    S_.left -= FALL.step;
    if (hauled(m)) haulBody(S_, m);
    fallStep(S_);
  }
  let v = 0;
  for (const n of PT) v = Math.max(v, S_.p[n].distanceTo(S_.o[n]) / FALL.step);
  S_.still = v < 1.6 && S_.s > (S_.held ? S_.held.secs : S_.how.legs || 0) + 0.5 ? S_.still + dt : 0;
  if ((S_.still > 0.35 && (!S_.gun || (S_.gun.down && Math.abs(S_.gun.m.y - S_.gun.mo.y) < 0.002))) || S_.s > FALL.most) S_.asleep = true;
}
// Puts a figure's bones where the points are
function layOut(g, S_) {
  const { p, k } = S_,
    by = g.bones,
    B = buildOf(g);
  restPose(g); // it was put on its feet a moment ago, to see how they stood
  g.fell = true;
  const mid = FVEC[5].addVectors(p.hl, p.hr).multiplyScalar(0.5),
    q = axes(p.hl, p.hr, FVEC[6].subVectors(p.b, mid), FQUA[0]).multiply(B.pelvis),
    back = FQUA[1].copy(q).invert(),
    local = (v, out) => out.copy(v).sub(g.position).applyQuaternion(back).divideScalar(k);
  g.quaternion.copy(q);
  g.scale.set(k, k, k);
  g.position.copy(mid).sub(FVEC[7].copy(B.hip).multiplyScalar(k).applyQuaternion(q));
  // the upper body turns about the waist
  const chest = FVEC[4].addVectors(p.sl, p.sr).multiplyScalar(0.5),
    c = axes(p.sl, p.sr, FVEC[6].subVectors(chest, p.b), FQUA[2]).multiply(B.chest);
  g.top.quaternion.copy(back).multiply(c);
  local(p.b, FVEC[7]);
  g.top.position.copy(FVEC[7]).sub(FVEC[8].copy(B.b).applyQuaternion(g.top.quaternion));
  const inTop = FQUA[3].copy(c).invert(),
    // a leg: x to the left, y up it, z where the knee points
    hip = FVEC[9].subVectors(p.hl, p.hr).normalize(),
    ahead = FVEC[10].crossVectors(hip, FVEC[11].subVectors(p.b, mid).normalize()).clone(),
    leg = (o, H, K, A) => {
      const up_ = new THREE.Vector3().subVectors(H, K).normalize(),
        bend = new THREE.Vector3().addVectors(H, A).multiplyScalar(-0.5).add(K).divideScalar(k),
        z = bend.addScaledVector(ahead, 0.35),
        turn = (u, out) => {
          const y = u,
            f = z.clone().addScaledVector(y, -z.dot(y)).normalize(),
            x = new THREE.Vector3().crossVectors(y, f);
          return out.setFromRotationMatrix(FMAT.makeBasis(x, y, f));
        },
        t = turn(up_, FQUA[4]),
        s = turn(new THREE.Vector3().subVectors(K, A).normalize(), FQUA[5]);
      o.k.quaternion.copy(FQUA[6].copy(t).invert().multiply(s));
      o.quaternion.copy(back).multiply(t);
    };
  leg(g.R, p.hl, p.kl, p.al);
  leg(g.L, p.hr, p.kr, p.ar);
  const L = bonesOf(g);
  for (const [s, S1, E1, W1] of [
    ['l', p.sl, p.el, p.wl],
    ['r', p.sr, p.er, p.wr],
  ]) {
    L[s].a.quaternion.copy(L[s].a0);
    aimBone(L[s].a, L[s].a0, FVEC[6].subVectors(E1, S1).normalize().applyQuaternion(inTop).clone(), g.top);
    aimBone(L[s].f, L[s].f0, FVEC[6].subVectors(W1, E1).normalize().applyQuaternion(inTop).clone(), g.top);
  }
  // the neck, from where it rests
  const nk = by.neck,
    rest = B.keep[0][2];
  g.top.updateMatrixWorld(true);
  const at = g.top.worldToLocal(nk.getWorldPosition(FVEC[6])).clone(),
    to = local2(p.hd, g).sub(at).normalize(),
    under = turnUnder(nk, g.top, FQUA[6]).clone();
  FQUA[7].setFromUnitVectors(B.head, to);
  FQUA[7].slerp(Q1.identity(), 0.25);
  nk.quaternion.copy(under.clone().invert().multiply(FQUA[7]).multiply(under).multiply(rest));
  // toes relax
  const lax = clamp(S_.s * 1.5 - 0.4, 0, 1) * 0.55;
  for (const [i, o] of [
    [1, by.foot_l],
    [2, by.foot_r],
  ])
    o.quaternion.copy(B.keep[i][2]).multiply(Q1.setFromAxisAngle(FVEC[6].set(1, 0, 0), lax));
  if (by.rifle && B.gun && S_.gun) {
    const G_ = S_.gun,
      z = new THREE.Vector3().subVectors(G_.m, G_.s).normalize(),
      flat_ = G_.down ? 1 : clamp((S_.s - G_.free) * 3, 0, 1); // on the ground it lies on its side
    G_.lay = lerp(G_.lay || 0, flat_, 0.15);
    const u = new THREE.Vector3(0, 1, 0),
      side = new THREE.Vector3().crossVectors(u, z).normalize(),
      u1 = u
        .crossVectors(z, side)
        .lerp(side, G_.lay * 0.96)
        .normalize(),
      x = new THREE.Vector3().crossVectors(u1, z).normalize(),
      w = FQUA[4].setFromRotationMatrix(FMAT.makeBasis(x, new THREE.Vector3().crossVectors(z, x), z)),
      inQ = FQUA[5].copy(inTop).multiply(w); // turn of the gun in the space of the upper body
    by.rifle.quaternion.copy(inQ).multiply(B.gun.q);
    by.rifle.position.copy(B.gun.at).sub(B.gun.m).applyQuaternion(inQ).add(local2(G_.m, g));
  }
  g.visible = true;
}
const local2 = (v, g) => g.top.worldToLocal(v.clone());
// Called from putPerson for whoever is down or dead. stand() gives a figure in the pose they had when they were hit
function lieDown(m, dt, stand, pick) {
  let first = false;
  if (!m.fall) {
    const g = stand();
    if (!g.bones) return null; // drawn in code
    startFall(g, m);
    first = true;
    // seen for the first time long after: they lie there already
    if (m.t0 != null && F.s - m.t0 > 1.5) for (let i = 0; i < 45 && !m.fall.asleep; i++) fallOn(m.fall, m, 0.1);
  }
  fallOn(m.fall, m, dt);
  const g = pick();
  if (!g.bones) return g;
  layOut(g, m.fall);
  return g;
}
// Someone who was down and is on their feet again: from lying to however they stand now
function getUp(g, m, dt) {
  const S_ = m.fall;
  if (!g.bones) return void (m.fall = null);
  S_.up = (S_.up || 0) + dt / FALL.rise;
  if (S_.up >= 1) return void (m.fall = null);
  const by = g.bones,
    L = [g, g.top, g.L, g.R, g.L.k, g.R.k, by.neck, by.foot_l, by.foot_r, by.upperarm_l, by.upperarm_r, by.forearm_l, by.forearm_r, by.rifle].filter(Boolean),
    now = L.map(o => [o.position.clone(), o.quaternion.clone()]),
    u = sstep(0, 1, S_.up);
  layOut(g, S_);
  L.forEach((o, i) => {
    o.position.lerp(now[i][0], u);
    o.quaternion.slerp(now[i][1], u);
  });
}
// A hit that does not bring them down still shows: the upper body jerks the way the round went, and comes back
function flinch(g, m) {
  const h = m.hitBy,
    a = h ? F.s - h.t : 9;
  if (a > 0.5 || a < 0 || !h.E) return;
  const k = Math.min(1, a / 0.045) * Math.exp(-a * 9) * clamp(Math.sqrt(h.E / 1800), 0.5, 1.3) * 0.42,
    way = h.a - (m.h || 0);
  g.top.rotation.x += Math.cos(way) * k;
  g.top.rotation.z -= Math.sin(way) * k;
  g.top.rotation.y += clamp((h.u || 0) * 3, -1, 1) * k * 1.2;
}
