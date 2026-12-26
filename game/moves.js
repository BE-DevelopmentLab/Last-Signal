// How people look doing what no recording shows: carrying a weapon when they are not aiming it, getting over a wall, a fence or the hood of a car, and the
// knife. Called from putPerson in field.js once gait.js has placed the body. Only the picture: nothing here may change the game or call R().
// What happens, and when, is settled in climb.js and quiet.js. Lengths are those of a model, 10 to the metre: x to their left, y up, z ahead.
const MOVES = {
  // where the grip of the weapon is, from the waist, and which way it points. low: walking with it lowered. run: across the chest. short: a pistol
  carry: {
    low: { at: [-1.5, 3.5, 1.9], to: [0.62, -0.5, 0.6] },
    run: { at: [-1.7, 3.7, 1.7], to: [0.78, 0.28, 0.42] },
    short: { at: [-0.5, 2.9, 3], to: [0.12, -0.8, 0.6] },
    sling: { at: [-2.1, 4.2, -0.6], to: [-0.12, -0.72, -0.62] }, // hanging at their side, both hands free
    front: { at: [-0.6, 3.4, 1.7], to: [0.35, -0.9, 0.1] }, // let go of
  },
  aimed: 1.2, // seconds after a shot until they lower it
  kick: [0.2, 0.034, 0.07, 0.085], // for each m/s a gun comes back at: how far it moves back, and how far the barrel turns up. Then the same for a pistol
  blade: 1.55,
};
const MV = Array.from({ length: 10 }, () => new THREE.Vector3()),
  MQ = Array.from({ length: 8 }, () => new THREE.Quaternion()),
  ME = new THREE.Euler();
const ACTS = new WeakMap(); // what is kept about each person between pictures

// ---- The weapon ----
// How the weapon and the hands on it are built. Taken once, while the figure stands as built
function holdOf(g) {
  if (g.hold !== undefined) return g.hold;
  const L = bonesOf(g),
    gun = g.bones.rifle;
  if (!L || !gun || g.bow) return (g.hold = null);
  g.updateMatrixWorld(true);
  const H = (g.hold = { at: gun.position.clone(), q: gun.quaternion.clone(), short: g.muz < 6 });
  for (const s of ['l', 'r'])
    H[s] = {
      p: g.top.worldToLocal(L[s].h.getWorldPosition(new THREE.Vector3())),
      q: turnUnder(L[s].h, g.top, new THREE.Quaternion()).multiply(L[s].h.quaternion).clone(),
    };
  return H;
}
// Puts the weapon at a place in the space of the upper body, pointing along `to`, with these hands on it. k: how much of the way from the shoulder
function holdGun(g, at, to, k, hands = 'lr', kick = 0) {
  const H = g.hold,
    gun = g.bones.rifle;
  if (!H || (k < 0.004 && !kick)) return;
  const turn = MQ[0].setFromUnitVectors(OUTZ, MV[0].copy(to).normalize()),
    q = MQ[1].identity().slerp(turn, k),
    p = MV[1].copy(H.at).lerp(at, k);
  if (kick) {
    // a shot: it comes straight back into the shoulder and the barrel rises. A pistol has no shoulder behind it, and mostly flips up
    const far = kick * MOVES.kick[H.short ? 2 : 0];
    p.add(MV[6].set(0, far * 0.2, -far).applyQuaternion(q));
    q.multiply(MQ[5].setFromAxisAngle(OUTX, -kick * MOVES.kick[H.short ? 3 : 1]));
  }
  gun.position.copy(p);
  gun.quaternion.copy(q).multiply(H.q);
  if (!hands) return;
  g.updateMatrixWorld(true);
  for (const s of hands) {
    reachFor(g, s, MV[2].copy(H[s].p).sub(H.at).applyQuaternion(q).add(p), 1);
    g.top.updateMatrixWorld(true);
    const h = g.limbs[s].h,
      up_ = turnUnder(h, g.top, MQ[2]);
    h.quaternion.copy(up_.invert().multiply(MQ[3].copy(q).multiply(H[s].q)));
  }
}
const OUTZ = new THREE.Vector3(0, 0, 1),
  OUTX = new THREE.Vector3(1, 0, 0);
// How far the shot someone has just fired has thrown their weapon back, as the speed it came back at (recoilOf in ballistics.js): at once, and
// then it eases off, more slowly the harder it was
function kickOf(m, weapon) {
  const t = F.s - (m.shotT ?? -9);
  if (t < 0 || t > 2.5) return 0;
  const r = recoilOf(weapon);
  return r.v ? Math.min(1, t / 0.03) * Math.exp(-t * (r.settle * 1.5 + 2)) * r.v : 0;
}
// Whether they have it at the shoulder
function aiming(m) {
  if (F.s - (m.shotT ?? -9) < MOVES.aimed || m.rel > 0) return true;
  if (m.id) return m === lead() ? !!F.sights : F.hot() && !!m.foe && (m.v || 0) < FIELD.ours * 1.2;
  return !!m.p && (!!squadOf(m)?.fight || !!F.range);
}
// Between shots the weapon comes down, and running it is held across the chest
function carryGun(g, m, dt, w, A) {
  if (!g.hold) return;
  const want = aiming(m) ? 0 : 1,
    e = dt ? 1 - Math.exp(-dt * (want ? 5 : 16)) : 1;
  A.carry = A.carry == null ? want : lerp(A.carry, want, e);
  if (F.s - (m.shotT ?? -9) < 0.1) A.carry = 0; // the barrel is where the round comes from
  const run = sstep(FIELD.ours * 1.05, FIELD.ours * 1.4, w.v),
    C = MOVES.carry,
    a = g.hold.short ? C.short : C.low,
    b = g.hold.short ? C.short : C.run,
    at = MV[3].fromArray(a.at).lerp(MV[4].fromArray(b.at), run),
    to = MV[5].fromArray(a.to).lerp(MV[4].fromArray(b.to), run),
    beat = Math.sin((m.ph || 0) * 1),
    much = sstep(2, 26, w.v);
  // it swings with the shoulders, and bobs with every step
  at.x += beat * 0.55 * much;
  at.y += Math.abs(beat) * 0.35 * much;
  to.x += beat * 0.16 * much;
  holdGun(g, at.clone(), to.clone(), A.carry, 'lr', w.kick > 0.02 ? w.kick : 0);
}

// ---- A pose ----
// hip: where the hips are. tilt: [forward, turned left, over to their right] of the hips, and top: of the upper body, in radians. l, r: the ankles, and toe:
// how far each foot points down. hl, hr: the hands, measured like the feet, or left as they are. head: nodding forward
const STANCE = { hip: [0, 9.2, 0], tilt: [0, 0, 0], top: [0, 0, 0], l: [1.1, 1, 0.5], r: [-1.1, 1, -0.5], toe: [0, 0], head: 0 };
// The pose at a moment between two of a list, each with t
function poseAt(L, t) {
  let i = 0;
  while (i < L.length - 2 && t > L[i + 1].t) i++;
  const a = { ...STANCE, ...L[i] },
    b = { ...STANCE, ...L[i + 1] },
    k = sstep(a.t, b.t, clamp(t, a.t, b.t)),
    o = {};
  for (const n of ['hip', 'tilt', 'top', 'l', 'r', 'toe', 'hl', 'hr'])
    if (a[n] || b[n]) {
      const p = a[n] || b[n],
        q = b[n] || a[n];
      o[n] = p.map((v, j) => lerp(v, q[j], k));
    }
  o.head = lerp(a.head, b.head, k);
  return o;
}
// Turns someone's left into their right
const mirrored = P => {
  const f = v => v && [-v[0], v[1], v[2]],
    t = v => [v[0], -v[1], -v[2]];
  return { ...P, hip: f(P.hip), tilt: t(P.tilt), top: t(P.top), l: f(P.r), r: f(P.l), toe: [P.toe[1], P.toe[0]], hl: f(P.hr), hr: f(P.hl) };
};
const jointsIn = g => {
  const b = g.bones,
    L = [g.top, g.L, g.R, g.L.k, g.R.k, b.pelvis, b.foot_l, b.foot_r, b.neck, b.chest, b.head];
  for (const s of ['l', 'r']) L.push(b['upperarm_' + s], b['forearm_' + s], b['hand_' + s]);
  if (b.rifle) L.push(b.rifle);
  return L.filter(Boolean);
};
// Puts figure g in pose P. k: how much of it, over the pose it has. gun: what becomes of the weapon meanwhile, one of MOVES.carry, and which hands stay on it
function strikePose(g, P, k, gun, hold = '') {
  const R_ = rigOf(g),
    by = g.bones,
    list = jointsIn(g),
    was = k < 0.999 ? list.map(o => [o.position.clone(), o.quaternion.clone()]) : null,
    H = MV[0].fromArray(P.hip),
    pel = MQ[4].setFromEuler(ME.set(P.tilt[0], P.tilt[1], P.tilt[2], 'YXZ'));
  by.pelvis.quaternion.copy(R_.under).multiply(pel).multiply(R_.built.pelvis);
  by.pelvis.position.copy(R_.at).add(MV[1].set(H.x / 10, (H.y - FRAME.hipY) / 10, H.z / 10).applyQuaternion(R_.under));
  const far = (FRAME.l1 + FRAME.l2) * 0.992;
  for (const s of ['l', 'r']) {
    const J = s === 'l' ? g.R : g.L,
      sgn = s === 'l' ? 1 : -1,
      hip = MV[2]
        .set(FRAME.hip[0] * sgn, 0, 0)
        .applyQuaternion(pel)
        .add(H),
      d = MV[3].fromArray(P[s]).sub(hip),
      len = clamp(d.length(), 2.4, far);
    d.normalize();
    const out = MV[4].set(sgn * 0.18, 0.25, 1).applyQuaternion(pel);
    out.addScaledVector(d, -out.dot(d)).normalize();
    const along = (FRAME.l1 ** 2 - FRAME.l2 ** 2 + len * len) / (2 * len),
      knee = MV[5]
        .copy(d)
        .multiplyScalar(along)
        .addScaledVector(out, Math.sqrt(Math.max(0, FRAME.l1 ** 2 - along * along))),
      shin = d.multiplyScalar(len).sub(knee).normalize(),
      th = MQ[5].copy(pel),
      sh = MQ[6];
    knee.normalize();
    aimTurn(th, FRAME.thigh[s], knee);
    sh.copy(th);
    aimTurn(sh, FRAME.shin[s], shin);
    J.position.copy(hip);
    J.quaternion.copy(th);
    J.k.quaternion.copy(MQ[7].copy(th).invert()).multiply(sh);
    const ft = MQ[7].setFromEuler(ME.set(P.toe[s === 'l' ? 0 : 1], P.tilt[1] + sgn * 0.12, 0, 'YXZ'));
    by['foot_' + s].quaternion
      .copy(R_.undo['foot_' + s])
      .multiply(sh.invert())
      .multiply(ft)
      .multiply(R_.built['foot_' + s]);
  }
  g.top.quaternion.setFromEuler(ME.set(P.top[0], P.top[1], P.top[2], 'YXZ'));
  g.top.position.copy(FRAME.waist).applyQuaternion(pel).add(H).sub(MV[1].copy(R_.waist).applyQuaternion(g.top.quaternion));
  for (const [c] of UPPER) by[c].quaternion.copy(R_.rest[c]);
  if (g.hold) {
    if (gun) holdGun(g, MV[6].fromArray(gun.at), MV[7].fromArray(gun.to), 1, hold);
    else {
      by.rifle.position.copy(g.hold.at);
      by.rifle.quaternion.copy(g.hold.q);
    }
  }
  if (P.head) nodBy(g, P.head);
  g.updateMatrixWorld(true);
  for (const s of ['l', 'r'])
    if (P['h' + s] && !hold.includes(s)) {
      const to = MV[6]
        .fromArray(P['h' + s])
        .sub(g.top.position)
        .applyQuaternion(MQ[4].copy(g.top.quaternion).invert());
      reachFor(g, s, to, 1);
    }
  if (was)
    list.forEach((o, i) => {
      const p = o.position.clone(),
        q = o.quaternion.clone();
      o.position.copy(was[i][0]).lerp(p, k);
      o.quaternion.copy(was[i][1]).slerp(q, k);
    });
}
// Bends the neck forward, or back if below 0, on top of how it is
function nodBy(g, a) {
  const n = g.bones.neck;
  if (!n) return;
  g.top.updateMatrixWorld(true);
  const under = turnUnder(n, g.top, MQ[2]),
    q = MQ[3].copy(under).multiply(n.quaternion);
  q.premultiply(MQ[1].setFromAxisAngle(AHEAD, a));
  n.quaternion.copy(under.invert().multiply(q));
}

// ---- Getting over something ----
// top: how high it is, in metres. One hand goes on it, the hips swing past the arm and both legs tuck to the other side of it
function overPose(p, t) {
  const h = p.top * 10,
    y = h + (p.slide ? 1.2 : 3.4),
    // the hand stays where it was put down while the body passes it
    d = (Math.hypot(p.x1 - p.x0, p.y1 - p.y0) / FIELD.scale) * 1,
    mid = Math.hypot(p.b.x - p.x0, p.b.y - p.y0) / FIELD.scale,
    hand = [2.4, h + 0.4, clamp(mid - t * d, -3.6, 4.6)];
  if (p.slide)
    // across a hood on the hip, feet first
    return poseAt(
      [
        { t: 0, hip: [0, 8.4, 0], top: [0.3, 0, 0], l: [1, 1.4, 2.6], r: [-1, 2, -3], toe: [0, 0.6], hl: hand },
        {
          t: 0.28,
          hip: [0, y + 0.6, -0.4],
          tilt: [-0.3, -0.7, 0.2],
          top: [-0.05, -0.35, 0.2],
          l: [0.4, h + 1.8, 5.2],
          r: [-1.4, h + 0.6, 2],
          toe: [0.4, 0.4],
          hl: hand,
        },
        {
          t: 0.68,
          hip: [0, y + 0.3, -0.6],
          tilt: [-0.3, -0.6, 0.15],
          top: [-0.05, -0.3, 0.15],
          l: [0.7, h + 0.4, 6.2],
          r: [-1.2, h - 0.6, 5.4],
          toe: [0.4, 0.5],
          hl: hand,
        },
        { t: 1, hip: [0, 7.9, 0], top: [0.35, 0, 0], l: [1, 1, 2.6], r: [-1, 1.5, -1.8], toe: [0, 0.4], hl: [3, 9, 1] },
      ],
      t,
    );
  if (p.run)
    return poseAt(
      [
        { t: 0, hip: [0, 8.7, 0], top: [0.35, 0, 0], l: [1, 1.3, -2.8], r: [-1, 1.6, 3], toe: [0.6, 0], hl: [2.4, h + 1.5, 4.5] },
        {
          t: 0.24,
          hip: [-0.3, y - 0.1, 0],
          tilt: [0.25, 0.1, 0.25],
          top: [0.5, -0.1, 0.2],
          l: [-0.2, h - 1.5, -3.6],
          r: [-2, h + 0.9, 1.6],
          toe: [0.9, 0.3],
          hl: hand,
        },
        {
          t: 0.55,
          hip: [-0.7, y + 0.5, 0.2],
          tilt: [0, 0.35, 0.4],
          top: [0.4, 0.05, 0.3],
          l: [-1.9, h + 1.5, 1.6],
          r: [-2.9, h + 1.3, 3.2],
          toe: [0.4, 0.3],
          hl: hand,
        },
        {
          t: 0.82,
          hip: [-0.2, y - 1.4, 0],
          tilt: [0, 0.1, 0.1],
          top: [0.4, 0, 0.1],
          l: [0.3, h * 0.5 + 1, 1.8],
          r: [-1.2, 2.2, 3.4],
          toe: [0.2, 0.1],
          hl: [2.8, h + 0.6, -3.4],
        },
        { t: 1, hip: [0, 8.2, 0], top: [0.42, 0, 0], l: [1, 1.6, -2.2], r: [-1, 1, 2.2], toe: [0.5, 0], hl: [2.6, 9.6, 1] },
      ],
      t,
    );
  // slowly: a hand, one leg after the other, low over the top
  return poseAt(
    [
      { t: 0, hip: [0, 8.6, 0], top: [0.4, 0, 0], l: [1, 1, 0.4], r: [-1, 1, -0.8], hl: hand },
      {
        t: 0.25,
        hip: [0.2, Math.max(8.8, y - 1.2), 0.2],
        tilt: [0.2, 0.3, 0.1],
        top: [0.6, 0, 0.1],
        l: [1.1, 1.4, -1.6],
        r: [-1.8, h + 1.5, 1.8],
        toe: [0.7, 0],
        hl: hand,
      },
      {
        t: 0.52,
        hip: [0, y - 0.7, 0],
        tilt: [0.25, 0.5, 0.2],
        top: [0.75, 0.15, 0.15],
        l: [0.6, h - 0.4, -3],
        r: [-1.5, h * 0.55, 2.6],
        toe: [1, 0.3],
        hl: hand,
      },
      {
        t: 0.78,
        hip: [-0.2, Math.max(8.2, y - 1.9), 0],
        tilt: [0.1, 0.2, 0.1],
        top: [0.5, 0.05, 0.1],
        l: [0.9, h + 1.4, 0.4],
        r: [-1.1, 1, 1],
        toe: [0.4, 0],
        hl: hand,
      },
      { t: 1, hip: [0, 8.1, 0], top: [0.4, 0, 0], l: [1, 1, 1.8], r: [-1, 1, -0.8], toe: [0, 0.2], hl: [2.4, 9, 2] },
    ],
    t,
  );
}

// ---- The knife ----
// Whoever holds it, and the soldier. Their hips are `gap` apart, one behind the other, both looking the same way
const KNIFE = {
  me: [
    { t: 0, hip: [0, 7.6, -1.5], top: [0.55, 0, 0], l: [1.2, 1, 1.4], r: [-1.2, 1, -2.4], toe: [0, 0.4], hl: [2.2, 11, 3.2], hr: [-2.6, 8.8, 1.4], head: -0.4 },
    { t: 0.16, hip: [0, 8.9, 0.2], top: [0.2, -0.15, 0], l: [1.4, 1, 2], r: [-1.3, 1, -2], toe: [0, 0.4], hl: [1.5, 15, 5.4], hr: [-3.2, 10, 0.6], head: -0.1 },
    {
      t: 0.36,
      hip: [0.1, 8.7, -0.5],
      top: [-0.05, -0.4, 0.05],
      l: [1.5, 1, 1.6],
      r: [-1.5, 1, -2.8],
      toe: [0, 0.3],
      hl: [-0.9, 14.1, 4.2],
      hr: [-4.6, 12.4, -0.6],
      head: 0.1,
    },
    {
      t: 0.72,
      hip: [0.1, 8.3, -0.9],
      top: [-0.12, -0.55, 0.08],
      l: [1.6, 1, 1.5],
      r: [-1.6, 1, -3.2],
      toe: [0, 0.3],
      hl: [-1, 13.6, 3.6],
      hr: [-5.2, 13.6, -0.4],
      head: 0.15,
    },
    {
      t: 0.86,
      hip: [0, 8.1, -0.6],
      top: [0.05, 0.3, 0],
      l: [1.6, 1, 1.5],
      r: [-1.6, 1, -3],
      toe: [0, 0.4],
      hl: [-0.8, 13.4, 3.6],
      hr: [-2, 11.6, 4],
      head: 0.2,
    },
    { t: 1, hip: [0, 7.8, -0.7], top: [0.1, 0.35, 0], l: [1.6, 1, 1.5], r: [-1.6, 1, -3], toe: [0, 0.5], hl: [-0.8, 12.8, 3.4], hr: [-1.8, 11, 4], head: 0.2 },
  ],
  foe: [
    { t: 0, hip: [0, 9.2, 0], l: [1.1, 1, 0.6], r: [-1.1, 1, -0.4] },
    { t: 0.16, hip: [0, 9, -0.2], top: [-0.12, 0, 0], l: [1.1, 1, 0.9], r: [-1.2, 1, -0.2], hl: [1.8, 11.5, 2.4], hr: [-1.8, 11.5, 2.4], head: -0.15 },
    {
      t: 0.36,
      hip: [0, 8.4, -0.5],
      tilt: [-0.1, 0, 0],
      top: [-0.42, 0.1, 0.05],
      l: [1.4, 1.2, 3],
      r: [-1.4, 1, 1.2],
      toe: [-0.4, 0],
      hl: [0.6, 14, 0.8],
      hr: [-1.2, 13.7, 0.9],
      head: -0.4,
    },
    {
      t: 0.55,
      hip: [0.15, 8.1, -0.6],
      tilt: [-0.1, 0.1, 0],
      top: [-0.46, 0.2, -0.06],
      l: [1.6, 1.8, 3.4],
      r: [-1.3, 1, 1.4],
      toe: [-0.3, 0],
      hl: [0.4, 13.7, 0.8],
      hr: [-1.4, 13.4, 0.7],
      head: -0.45,
    },
    {
      t: 0.74,
      hip: [-0.1, 8, -0.7],
      tilt: [-0.1, -0.1, 0],
      top: [-0.45, -0.1, 0.08],
      l: [1.3, 1, 3],
      r: [-1.5, 1.5, 2.2],
      toe: [-0.2, -0.3],
      hl: [0.5, 13.5, 0.7],
      hr: [-1.3, 13.2, 0.7],
      head: -0.42,
    },
    {
      t: 0.87,
      hip: [0, 7.7, -0.3],
      tilt: [-0.2, 0, 0],
      top: [-0.3, -0.05, 0],
      l: [1.4, 1, 3],
      r: [-1.4, 1, 2],
      hl: [0.9, 12.2, 1.9],
      hr: [-1.4, 11.8, 2],
      head: -0.6,
    },
    {
      t: 1,
      hip: [0, 7, -0.7],
      tilt: [-0.15, 0, 0],
      top: [-0.36, 0, 0],
      l: [1.4, 1, 3.4],
      r: [-1.4, 1, 2.4],
      hl: [1.6, 10.6, 2],
      hr: [-1.8, 10.2, 2],
      head: -0.3,
    },
  ],
  // down on one knee with the body, and up again
  lay: [
    { t: 0, hip: [0, 7.8, -0.7], top: [0.1, 0.35, 0], l: [1.6, 1, 1.5], r: [-1.6, 1, -3], toe: [0, 0.5], hr: [-1.8, 11, 4], head: 0.2 },
    { t: 0.45, hip: [0, 5.4, -2.6], top: [0.66, 0.1, 0], l: [2.6, 1, 0.8], r: [-1.5, 1.5, -5], toe: [0, 1], hr: [-3, 6.6, 1.6], head: 0 },
    { t: 0.75, hip: [0, 4.9, -2.8], top: [0.74, 0, 0], l: [2.6, 1, 0.8], r: [-1.5, 1.5, -5], toe: [0, 1], hr: [-3.2, 5.6, 1], head: -0.45 },
    { t: 1, hip: [0, 6.6, -1.8], top: [0.5, 0, 0], l: [1.8, 1, 0.8], r: [-1.4, 1.1, -3.4], toe: [0, 0.6], hr: [-2.8, 7.4, 1.6], head: -0.4 },
  ],
};
// The blade in their right hand
// Taking someone down from the front (tackleStep in quiet.js). They stand facing each other, the other one 5 ahead. trip: down to their knees, both
// arms behind them, and driven backward off their feet. throw: in close, turned round with the hips under theirs, and pulled over.
// me: whoever does it. foe: the one it is done to, up to the moment they leave the ground: from there dying.js lets them fall. pin: kneeling over
// them afterwards. reel: thrown back when it fails
const TAKE = {
  trip: {
    me: [
      { t: 0, hip: [0, 8.8, 0], top: [0.15, 0, 0], l: [1.1, 1, 0.8], r: [-1.1, 1, -0.6] },
      { t: 0.22, hip: [0, 6.8, 1.2], top: [0.7, 0, 0], l: [1.2, 1, 2.8], r: [-1.3, 1, -1.8], toe: [0, 0.5], hl: [2, 5.6, 4.2], hr: [-2, 5.6, 4.2], head: -0.5 },
      {
        t: 0.45,
        hip: [0, 6.2, 2],
        top: [0.85, 0, 0.08],
        l: [1.3, 1, 3.4],
        r: [-1.2, 1, -0.8],
        toe: [0, 0.6],
        hl: [1.5, 5, 5.2],
        hr: [-1.5, 5, 5.2],
        head: -0.6,
      },
      {
        t: 0.72,
        hip: [0, 7.2, 2.8],
        top: [0.6, 0, 0.05],
        l: [1.3, 1, 3.6],
        r: [-1.2, 1, 0.4],
        toe: [0, 0.5],
        hl: [1.4, 7.4, 5.6],
        hr: [-1.4, 7.4, 5.6],
        head: -0.4,
      },
      { t: 1, hip: [0, 6.8, 3.4], top: [0.8, 0, 0], l: [1.3, 1, 4.4], r: [-1.2, 1, 1], toe: [0, 0.5], hl: [1.4, 5.6, 6.4], hr: [-1.4, 5.6, 6.4], head: -0.3 },
    ],
    foe: [
      { t: 0, hip: [0, 9.2, 0], l: [1.1, 1, 0.6], r: [-1.1, 1, -0.4] },
      { t: 0.22, hip: [0, 8.8, -0.4], top: [0.25, 0, 0], l: [1.3, 1, 0.4], r: [-1.3, 1, -0.8], hl: [1.8, 9.5, 3], hr: [-1.8, 9.5, 3], head: 0.2 },
      { t: 0.45, hip: [0, 8.4, -1.4], top: [0.4, 0, 0], l: [1.2, 1, 0.6], r: [-1.2, 1, 0.2], hl: [1.8, 8.6, 2.6], hr: [-1.8, 8.6, 2.6], head: 0.2 },
      {
        t: 0.72,
        hip: [0, 7.8, -2.8],
        tilt: [-0.45, 0, 0],
        top: [-0.25, 0, 0],
        l: [1.2, 2.8, 0.4],
        r: [-1.2, 2.6, 0.2],
        toe: [-0.4, -0.4],
        hl: [3, 12, 0],
        hr: [-3, 12, 0],
        head: 0.3,
      },
      {
        t: 1,
        hip: [0, 6.2, -4.2],
        tilt: [-0.9, 0, 0],
        top: [-0.75, 0, 0],
        l: [1.2, 5, 0.6],
        r: [-1.2, 4.6, 0.2],
        toe: [-0.4, -0.4],
        hl: [3.6, 9.5, -3],
        hr: [-3.6, 9.5, -3],
        head: 0.4,
      },
    ],
  },
  throw: {
    me: [
      { t: 0, hip: [0, 8.8, 0], top: [0.15, 0, 0], l: [1.1, 1, 0.8], r: [-1.1, 1, -0.6] },
      { t: 0.2, hip: [0, 8.4, 1.2], top: [0.2, 0.2, 0], l: [0.8, 1, 2.6], r: [-1.2, 1, -1], hl: [1.6, 12.6, 4.4], hr: [-1.8, 10.6, 4.2] },
      {
        t: 0.42,
        hip: [0.6, 7.2, 2.6],
        tilt: [0.15, 1.9, 0],
        top: [0.3, 1.7, 0],
        l: [1.4, 1, 3.2],
        r: [-0.6, 1, 2.2],
        toe: [0.3, 0.3],
        hl: [1.2, 12.8, 4.4],
        hr: [-1.6, 10.6, 4.6],
      },
      {
        t: 0.62,
        hip: [0.4, 7, 3],
        tilt: [0.5, 2.9, 0],
        top: [0.95, 2.8, 0.1],
        l: [1.3, 1, 3.4],
        r: [-1.1, 1, 3],
        toe: [0.2, 0.2],
        hl: [1.8, 9, 3.2],
        hr: [-1.4, 8.4, 3.4],
        head: -0.3,
      },
      {
        t: 0.82,
        hip: [0.4, 7.6, 2.8],
        tilt: [0.75, 3, 0.1],
        top: [1.25, 2.9, 0.25],
        l: [1.3, 1, 3.4],
        r: [-1.1, 1, 3],
        hl: [2, 5, 0.6],
        hr: [-1, 5.6, 0.8],
        head: -0.2,
      },
      {
        t: 1,
        hip: [0.4, 7.8, 2.6],
        tilt: [0.6, 3, 0.1],
        top: [1.1, 2.9, 0.2],
        l: [1.3, 1, 3.4],
        r: [-1.1, 1, 3],
        hl: [2, 4, -0.8],
        hr: [-1, 4.6, -0.6],
        head: -0.1,
      },
    ],
    foe: [
      { t: 0, hip: [0, 9.2, 0], l: [1.1, 1, 0.6], r: [-1.1, 1, -0.4] },
      { t: 0.2, hip: [0, 9.1, 0.2], top: [0.12, 0, 0], l: [1.2, 1, 0.5], r: [-1.2, 1, -0.5], hl: [1.8, 10.5, 3], hr: [-1.8, 10.5, 3] },
      {
        t: 0.42,
        hip: [0, 9.3, 1],
        tilt: [0.2, 0, 0],
        top: [0.4, 0, 0],
        l: [1.1, 1.1, 0.2],
        r: [-1.1, 1.1, -0.6],
        toe: [0.5, 0.5],
        hl: [1.6, 10, 3.6],
        hr: [-1.8, 9, 3.4],
        head: 0.2,
      },
      {
        t: 0.62,
        hip: [0.2, 9.8, 1.9],
        tilt: [0.9, 0, 0.2],
        top: [1.15, 0, 0.25],
        l: [1.1, 3.6, -1.6],
        r: [-1.1, 4.6, -2.2],
        toe: [0.7, 0.7],
        hl: [1.6, 6.4, 5],
        hr: [-1.6, 6, 4.6],
        head: 0.3,
      },
      {
        t: 0.82,
        hip: [0.3, 9.4, 3.4],
        tilt: [1.9, 0, 0.3],
        top: [2.2, 0, 0.3],
        l: [1, 12, 0.8],
        r: [-1.2, 12.6, 0],
        toe: [0.7, 0.7],
        hl: [1.8, 3.4, 6.4],
        hr: [-1.6, 3, 6],
        head: 0.3,
      },
      {
        t: 1,
        hip: [0.3, 6.6, 5],
        tilt: [2.7, 0, 0.3],
        top: [2.9, 0, 0.3],
        l: [1, 11, 5],
        r: [-1.2, 11.6, 4.4],
        toe: [0.5, 0.5],
        hl: [2.4, 2.4, 8],
        hr: [-2, 2, 7.6],
        head: 0.2,
      },
    ],
  },
  pin: {
    trip: [
      { t: 0, hip: [0, 6.8, 3.4], top: [0.8, 0, 0], l: [1.3, 1, 4.4], r: [-1.2, 1, 1], toe: [0, 0.5], hl: [1.4, 5.6, 6.4], hr: [-1.4, 5.6, 6.4], head: -0.3 },
      {
        t: 0.45,
        hip: [0, 4.6, 4.4],
        top: [0.7, 0, 0],
        l: [1.6, 1, 5.6],
        r: [-1.5, 1, 2.2],
        toe: [0, 1.2],
        hl: [1.2, 3.2, 7.6],
        hr: [-1.2, 3.2, 7.4],
        head: -0.3,
      },
      { t: 1, hip: [0, 4.8, 6.8], top: [0.45, 0, 0], l: [1.6, 1, 8.2], r: [-1.5, 1, 4.8], toe: [0, 1.2], hl: [1.2, 3.4, 10], hr: [-1.4, 6, 8.2], head: -0.2 },
    ],
    throw: [
      {
        t: 0,
        hip: [0.4, 7.8, 2.6],
        tilt: [0.6, 3, 0.1],
        top: [1.1, 2.9, 0.2],
        l: [1.3, 1, 3.4],
        r: [-1.1, 1, 3],
        hl: [2, 4, -0.8],
        hr: [-1, 4.6, -0.6],
        head: -0.1,
      },
      {
        t: 0.5,
        hip: [0.4, 5, 2],
        tilt: [0.3, 3, 0],
        top: [0.75, 3, 0],
        l: [1.6, 1, 2.6],
        r: [-1.5, 1, 4.6],
        toe: [0, 1.2],
        hl: [1.6, 3.2, -1.2],
        hr: [-1.2, 3.4, -1],
        head: -0.2,
      },
      {
        t: 1,
        hip: [0.4, 5, 2],
        tilt: [0.2, 3, 0],
        top: [0.5, 3, 0],
        l: [1.6, 1, 2.6],
        r: [-1.5, 1, 4.6],
        toe: [0, 1.2],
        hl: [1.6, 3.4, -1],
        hr: [-1.6, 6, 0.6],
        head: -0.2,
      },
    ],
  },
  reel: [
    { t: 0, hip: [0, 7.6, 1.6], top: [0.5, 0, 0], l: [1.2, 1, 2.8], r: [-1.2, 1, -1], hl: [1.8, 9, 4], hr: [-1.8, 9, 4] },
    {
      t: 0.3,
      hip: [0, 8.6, -0.6],
      top: [-0.4, 0.3, 0.1],
      l: [1.2, 1.6, 1.4],
      r: [-1.4, 1, -2.4],
      toe: [-0.4, 0],
      hl: [2.6, 12.5, 2],
      hr: [-3, 11, 1],
      head: -0.5,
    },
    { t: 0.65, hip: [0, 8.2, -1], top: [-0.2, 0.2, 0.05], l: [1.3, 1, 0.2], r: [-1.4, 1, -2.6], hl: [2.4, 11, 2.4], hr: [-2.6, 10, 1.6], head: -0.2 },
    { t: 1, hip: [0, 8.6, -0.6], top: [0.1, 0, 0], l: [1.2, 1, 0.6], r: [-1.3, 1, -1.6] },
  ],
  pinSecs: 1.1,
  reelSecs: 0.8,
};
// Striking with a hatchet or an axe (hackStep in quiet.js): back over the right shoulder, a step in, down through where the neck meets the shoulder, and
// on past. The axe takes both hands. dir is where the handle points from the hand: [left, up, ahead]
const CHOP = {
  hatchet: [
    { t: 0, hip: [0, 8.8, 0], top: [0.1, 0, 0], l: [1.1, 1, 0.8], r: [-1.1, 1, -0.6], hr: [-2.6, 10.5, 2.4], hl: [2, 10.5, 2.6], dir: [0, 0.6, 0.8] },
    {
      t: 0.32,
      hip: [0, 8.9, -0.4],
      top: [-0.18, -0.45, 0],
      l: [1.1, 1, 1],
      r: [-1.3, 1, -1.2],
      hr: [-3.2, 15.6, -1.4],
      hl: [2.2, 11.5, 3.4],
      dir: [0, 0.75, -0.65],
      head: 0.1,
    },
    {
      t: 0.55,
      hip: [0, 8.1, 1.8],
      top: [0.42, 0.4, 0.05],
      l: [1.1, 1, 3.4],
      r: [-1.3, 1, -1.4],
      toe: [0, 0.5],
      hr: [-0.6, 11, 5.6],
      hl: [2.6, 9, 1.2],
      dir: [0.1, 0.25, 0.95],
      head: -0.2,
    },
    {
      t: 0.75,
      hip: [0, 7.8, 2.1],
      top: [0.62, 0.6, 0.08],
      l: [1.1, 1, 3.5],
      r: [-1.3, 1, -1.2],
      toe: [0, 0.5],
      hr: [1, 6.4, 4.6],
      hl: [2.8, 8.4, 0.6],
      dir: [0.3, -0.55, 0.75],
      head: -0.3,
    },
    { t: 1, hip: [0, 8.7, 1], top: [0.15, 0.1, 0], l: [1.1, 1, 2], r: [-1.2, 1, -0.6], hr: [-2.2, 8.6, 2.6], hl: [2.2, 9.5, 2], dir: [0, 0.3, 0.95] },
  ],
  fellaxe: [
    { t: 0, hip: [0, 8.8, 0], top: [0.1, 0, 0], l: [1.1, 1, 0.8], r: [-1.1, 1, -0.6], hr: [-1.6, 9.5, 2.8], hl: [0.6, 11.5, 3.6], dir: [0.35, 0.7, 0.6] },
    {
      t: 0.38,
      hip: [0, 8.9, -0.6],
      top: [-0.22, -0.55, 0],
      l: [1.1, 1, 1.2],
      r: [-1.4, 1, -1.6],
      hr: [-2.6, 13.6, -0.6],
      hl: [-1.4, 15.4, -1.6],
      dir: [0.2, 0.6, -0.78],
      head: 0.15,
    },
    {
      t: 0.6,
      hip: [0, 8, 2],
      top: [0.5, 0.35, 0.05],
      l: [1.1, 1, 3.8],
      r: [-1.4, 1, -1.6],
      toe: [0, 0.5],
      hr: [-0.8, 9.4, 4.2],
      hl: [-0.2, 11, 5.6],
      dir: [0.15, 0.4, 0.9],
      head: -0.2,
    },
    {
      t: 0.8,
      hip: [0, 7.4, 2.4],
      top: [0.75, 0.5, 0.08],
      l: [1.1, 1, 3.9],
      r: [-1.4, 1, -1.4],
      toe: [0, 0.6],
      hr: [0.2, 5.6, 3.6],
      hl: [1, 4.6, 5],
      dir: [0.2, -0.5, 0.85],
      head: -0.3,
    },
    { t: 1, hip: [0, 8.6, 1.2], top: [0.2, 0.1, 0], l: [1.1, 1, 2.2], r: [-1.2, 1, -0.6], hr: [-1.4, 8, 2.6], hl: [0.4, 9.6, 3.6], dir: [0.3, 0.6, 0.7] },
  ],
  // the handle, from below the hand to the head, and the head: [long, deep], and how far up the handle the other hand is
  make: { hatchet: [-0.7, 3.1, 1, 1.5, 0], fellaxe: [-1.4, 7, 1.25, 2.1, 2.6] },
};
function giveBlade(g, kind, show) {
  g.blades = g.blades || {};
  for (const k in g.blades) if (k !== kind) g.blades[k].visible = false;
  if (!g.blades[kind]) {
    if (!show) return null;
    const o = (g.blades[kind] = new THREE.Group()),
      [z0, z1, long, deep] = CHOP.make[kind],
      put = (geo, m, y, z) => {
        const q = new THREE.Mesh(geo, m);
        q.position.set(0, y, z);
        q.castShadow = true;
        o.add(q);
      };
    put(B3(0.26, 0.36, z1 - z0), rmat('axehaft', { color: '#a5814f', roughness: 0.85 }), 0, (z0 + z1) / 2);
    put(B3(0.3, deep * 0.45, long), rmat('axehead', { color: '#5c6164', roughness: 0.5, metalness: 0.6 }), -deep * 0.12, z1 - long * 0.6);
    put(B3(0.1, deep * 0.6, long * 1.15), rmat('axeedge', { color: '#a9afb2', roughness: 0.3, metalness: 0.75 }), -deep * 0.62, z1 - long * 0.6);
    g.top.add(o);
  }
  g.blades[kind].visible = show;
  return g.blades[kind];
}
function holdBlade(g, o, dir) {
  g.top.updateMatrixWorld(true);
  gripOn(g, 'r', dir, 1);
  g.top.updateMatrixWorld(true);
  palmAt(g, 'r', o.position);
  o.quaternion.setFromUnitVectors(OUTZ, MV[0].fromArray(dir).normalize());
}
function giveKnife(g, show) {
  if (!g.knife) {
    if (!show) return;
    const o = (g.knife = new THREE.Group()),
      put = (geo, m, z) => {
        const q = new THREE.Mesh(geo, m);
        q.position.z = z;
        q.castShadow = true;
        o.add(q);
      };
    put(B3(0.26, 0.3, 1.15), rmat('knifegrip', { color: '#1f1c19', roughness: 0.9 }), 0);
    put(B3(0.5, 0.16, 0.12), rmat('knifeguard', { color: '#3a3b3b', roughness: 0.5, metalness: 0.5 }), 0.62);
    const s = new THREE.Shape();
    s.moveTo(-0.17, 0);
    s.lineTo(0.17, 0);
    s.lineTo(0.17, MOVES.blade * 0.62);
    s.lineTo(-0.1, MOVES.blade);
    s.lineTo(-0.17, MOVES.blade * 0.9);
    const e = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false });
    e.rotateX(Math.PI / 2);
    put(e, rmat('knifeblade', { color: '#8e9496', roughness: 0.35, metalness: 0.7 }), 0.68);
    g.top.add(o);
  }
  g.knife.visible = show;
}
function holdKnife(g, dir) {
  g.top.updateMatrixWorld(true);
  gripOn(g, 'r', dir, 1);
  g.top.updateMatrixWorld(true);
  palmAt(g, 'r', g.knife.position);
  g.knife.quaternion.setFromUnitVectors(OUTZ, MV[0].fromArray(dir).normalize());
}
// Which of these someone is doing: { name, t: 0 to 1 }
function actOf(m) {
  if (m.over) return { name: 'over', t: m.over.t, p: m.over };
  const D = F.deed;
  if (D && D.do === 'hack' && D.who === m.id) return { name: 'hack', t: D.at, blade: D.blade, D };
  // taken down from the front: quiet.js
  if (m.tk && m.tk.by == null) return { name: 'thrown', t: m.tk.at, kind: m.tk.kind };
  if (m.tk && D && D.do === 'tackle' && D.who === m.id) return { name: 'tackle', t: D.at, kind: D.kind };
  if (m.took && !m.down) {
    const t = (F.s - m.took.t) / TAKE.pinSecs;
    if (t < 1 && t >= 0 && (m.v || 0) < 1 && F.s - (m.shotT ?? -9) > 1) return { name: 'pin', t, kind: m.took.f.tk ? m.took.f.tk.kind : 'trip' };
  }
  if (m.lost && !m.down) {
    const t = (F.s - m.lost.t) / TAKE.reelSecs;
    if (t < 1 && t >= 0) return { name: 'reel', t };
  }
  if (m.grab && m.grab.by == null) {
    // the soldier. After the last moment dying.js takes over from this pose
    if (m.hp <= 0 || (D && D.foe && D.foe.grab === m.grab)) return { name: 'held', t: m.grab.at };
  } else if (m.grab && D && D.foe && D.who === m.id) return { name: 'knife', t: D.at };
  if (m.thr != null && !m.down && F.s - m.thr >= 0 && F.s - m.thr < THROW.secs) return { name: 'throw', t: (F.s - m.thr) / THROW.secs };
  if (F.drag && F.drag.who === m.id) return { name: 'haul', t: 0 };
  if (m.laid && !m.down) {
    const t = (F.s - m.laid.t) / QUIET.knife.lay;
    if (t < 1 && t >= 0 && (m.v || 0) < 1 && F.s - (m.shotT ?? -9) > 1 && !F.hot()) return { name: 'lay', t, f: m.laid.f };
  }
  return null;
}
// Called from putPerson after the body has been placed. w: as for moveBody in gait.js
function moveStep(g, m, dt, w) {
  if (!GAIT.on || !g.bones) return;
  let A = ACTS.get(m);
  if (!A) ACTS.set(m, (A = { k: 0 }));
  const now = actOf(m);
  if (g.hold) {
    g.bones.rifle.position.copy(g.hold.at);
    g.bones.rifle.quaternion.copy(g.hold.q);
  }
  if (!(w.free && !now)) carryGun(g, m, dt, w, A);
  if (w.lo > 0.01 && !(now && now.name !== 'over')) nodBy(g, -(w.stoop || 0));
  if (now) {
    if (A.act !== now.name) A.k = (now.name === 'lay' && A.act === 'knife') || (now.name === 'pin' && A.act === 'tackle') || now.name === 'reel' ? 1 : 0;
    A.act = now.name;
    A.last = now;
  }
  const inTime = { over: 14, held: 9, knife: 9, lay: 9, tackle: 12, thrown: 12, hack: 14 }[A.act] || 9,
    want = now ? 1 : 0;
  A.k = dt ? clamp(A.k + (want - A.k) * (1 - Math.exp(-dt * (want ? inTime : 8))), 0, 1) : want;
  const q = now || A.last;
  if (q && (q.name === 'throw' || q.name === 'haul')) {
    // the legs go on walking: ambushview.js
    giveKnife(g, false);
    if (!now && (A.k < 0.02 || q.name === 'throw')) return void (A.act = A.last = null);
    bonesOf(g);
    return q.name === 'throw' ? throwPose(g, q.t) : haulPose(g, m, A.k);
  }
  giveKnife(g, false);
  if (!q || A.k < 0.02) {
    if (!now) A.act = A.last = null;
    return;
  }
  bonesOf(g);
  const C = MOVES.carry;
  if (q.name === 'over') {
    const P = overPose(q.p, q.t);
    // the weapon stays in the right hand, close to the chest
    strikePose(g, P, A.k, g.hold ? (g.hold.short ? C.short : C.run) : null, g.hold ? 'r' : '');
  } else if (q.name === 'held') strikePose(g, poseAt(KNIFE.foe, q.t), A.k, C.front);
  else if (q.name === 'thrown') strikePose(g, poseAt(TAKE[q.kind].foe, q.t), A.k, C.front);
  else if (q.name === 'hack') {
    const L = CHOP[q.blade],
      P = poseAt(L, q.t);
    let i = 0;
    while (i < L.length - 2 && q.t > L[i + 1].t) i++;
    const u = sstep(L[i].t, L[i + 1].t, clamp(q.t, L[i].t, L[i + 1].t)),
      dir = L[i].dir.map((v, j) => lerp(v, L[i + 1].dir[j], u)),
      two = CHOP.make[q.blade][4];
    if (!two) delete P.hl;
    strikePose(g, P, A.k, C.sling, two ? 'l' : '');
    const o = giveBlade(g, q.blade, A.k > 0.25);
    if (o && o.visible) {
      holdBlade(g, o, dir);
      if (two) {
        // the other hand further up the handle
        g.updateMatrixWorld(true);
        const up = MV[1].set(0, 0, two).applyQuaternion(o.quaternion).add(o.position);
        reachFor(g, 'l', up, 1);
      }
      if (q.D.hit && !q.D.bled && typeof strikeFx === 'function') {
        // where the edge is when it lands
        q.D.bled = true;
        g.updateMatrixWorld(true);
        const at = o.localToWorld(new THREE.Vector3(0, -1, CHOP.make[q.blade][1] - 0.6)),
          way = new THREE.Vector3(0, -0.5, 1).applyQuaternion(g.getWorldQuaternion(MQ[0])).normalize();
        strikeFx({ p: at, n: way.clone().negate(), mat: 'flesh' }, { gun: 'bow', who: m }, 0, way);
      }
    }
  } else if (q.name === 'tackle') strikePose(g, poseAt(TAKE[q.kind].me, q.t), A.k, C.sling);
  else if (q.name === 'pin') strikePose(g, poseAt(TAKE.pin[q.kind], q.t), A.k, C.sling);
  else if (q.name === 'reel') strikePose(g, poseAt(TAKE.reel, q.t), A.k, g.hold ? (g.hold.short ? C.short : C.low) : null, g.hold ? 'r' : '');
  else {
    const lay = q.name === 'lay',
      P = poseAt(lay ? KNIFE.lay : KNIFE.me, q.t);
    if (lay) {
      // the left hand goes down with the body
      const b = F.bodies.find(o => o.was === q.f),
        S_ = b && b.fall;
      g.updateMatrixWorld(true);
      if (S_ && q.t < 0.8) {
        const v = g.worldToLocal(new THREE.Vector3().addVectors(S_.p.sl, S_.p.sr).multiplyScalar(0.5));
        P.hl = [v.x + 0.6, v.y + 0.7, v.z];
      } else P.hl = [2.4, 6.4, 2.2];
    }
    strikePose(g, P, A.k, C.sling);
    giveKnife(g, A.k > 0.3);
    if (g.knife && g.knife.visible) holdKnife(g, lay ? [-0.1, -0.35, 0.9] : q.t < 0.2 ? [0.1, 0.2, 1] : q.t < 0.8 ? [0.5, 0.35, 0.8] : [0.75, 0.05, 0.65]);
  }
}
