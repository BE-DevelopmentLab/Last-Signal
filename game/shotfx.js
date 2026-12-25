// How a shot looks: the flame and smoke at the end of the barrel, the round on its way, and what it does where it lands.
// Everything here stands in the world itself, so walls and people hide it, and all of it starts from the drawn gun and ends exactly where bullet() in
// fight.js says the round stopped. It is only the picture: it must never change the game or call R().
const FX = {
  most: 700, // specks at once
  list: [],
  seen: new WeakSet(),
  marks: [],
  stains: [],
  speed: 4500, // map metres a second: 900 real ones
  arrow: 420,
  trail: 0.24, // seconds that the path of a round stays faintly in the air
  mesh: null,
};
// Cells of the picture, 4 by 4
const FXC = { puff: [0, 1, 2], glow: 3, star: [4, 5, 6, 7], jet: [8, 9], drop: [10, 11], chip: [12, 13], line: 14, hole: 15 };
function fxPicture() {
  const n = 128,
    r = mulberry(12);
  return cvs(n * 4, n * 4, c => {
    const cell = (i, f) => {
      c.save();
      c.translate((i % 4) * n, ((i / 4) | 0) * n);
      c.beginPath();
      c.rect(0, 0, n, n);
      c.clip();
      c.translate(n / 2, n / 2);
      f();
      c.restore();
    };
    const ball = (x, y, s, a, rgb = '255,255,255', hard = 0) => {
      const g = c.createRadialGradient(x, y, 0, x, y, s);
      g.addColorStop(0, `rgba(${rgb},${a})`);
      if (hard) g.addColorStop(hard, `rgba(${rgb},${a})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      c.fillStyle = g;
      c.fillRect(x - s, y - s, 2 * s, 2 * s);
    };
    for (const i of FXC.puff)
      cell(i, () => {
        // smoke: many soft lumps, lighter at the top
        for (let k = 0; k < 46; k++) {
          const a = r() * 6.28,
            d = Math.sqrt(r()) * 34,
            l = 190 + ((r() * 65) | 0) - (Math.sin(a) * d > 0 ? 40 : 0);
          ball(Math.cos(a) * d, Math.sin(a) * d, 9 + r() * 18, 0.2, `${l},${l},${l}`);
        }
      });
    cell(FXC.glow, () => {
      for (const q of [63, 48, 34, 22, 12]) ball(0, 0, q, 0.3); // fades out softly, with no edge
    });
    for (const i of FXC.star)
      cell(i, () => {
        // the flame seen from the front: ragged tongues round a white middle
        const m = 5 + ((r() * 4) | 0),
          a0 = r() * 6;
        for (let k = 0; k < m; k++) {
          const a = a0 + (k / m) * 6.283 + (r() - 0.5) * 0.5,
            L = 26 + r() * 34;
          for (let j = 0; j < 14; j++) {
            const u = j / 14;
            ball(Math.cos(a + (r() - 0.5) * 0.12) * u * L, Math.sin(a + (r() - 0.5) * 0.12) * u * L, 13 * (1 - u) + 3, 0.4 * (1 - u * 0.6));
          }
        }
        ball(0, 0, 26, 1, '255,255,255', 0.3);
      });
    for (const i of FXC.jet)
      cell(i, () => {
        // the flame from the side: from the bottom up, wide in the middle and torn at the end
        for (let j = 0; j < 90; j++) {
          const u = r(),
            w = 20 * Math.sin(Math.min(1, u * 1.5 + 0.12) * 2.6) * (1 - u * 0.45);
          ball((r() - 0.5) * 2 * w, 60 - u * 112, 5 + (1 - u) * 9, 0.3 * (1 - u * 0.75));
        }
        ball(0, 48, 18, 1, '255,255,255', 0.3);
      });
    for (const i of FXC.drop)
      cell(i, () => {
        // a splash: one lump and what flew off it
        ball(0, 0, 34, 1, '255,255,255', 0.6);
        for (let k = 0; k < 26; k++) {
          const a = r() * 6.28,
            d = 18 + r() * 38;
          ball(Math.cos(a) * d, Math.sin(a) * d, 2.5 + r() * 9 * (1 - d / 70), 1, '255,255,255', 0.6);
        }
      });
    for (const i of FXC.chip)
      cell(i, () => {
        c.fillStyle = '#fff';
        c.beginPath();
        for (let k = 0; k < 7; k++) c.lineTo(Math.cos((k / 7) * 6.28) * (22 + r() * 34), Math.sin((k / 7) * 6.28) * (14 + r() * 30));
        c.fill();
      });
    cell(FXC.line, () => {
      for (let y = -64; y < 64; y++) {
        const g = c.createLinearGradient(-30, 0, 30, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.5, 'rgba(255,255,255,1)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.fillRect(-30, y, 60, 1);
      }
    });
    cell(FXC.hole, () => {
      ball(0, 0, 50, 0.55, '70,66,60');
      for (let k = 0; k < 9; k++) {
        const a = r() * 6.28;
        ball(Math.cos(a) * 14, Math.sin(a) * 14, 12, 0.5, '120,114,104');
      }
      ball(0, 0, 15, 1, '10,9,8', 0.7);
    });
  });
}
function fxStart() {
  const g = new THREE.InstancedBufferGeometry(),
    put = (k, w) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(FX.most * w), w);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, a);
      return a;
    };
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  FX.at = put('fxAt', 4); // place and turn
  FX.way = put('fxWay', 4); // for what is long: from there to its other end. Then the width
  FX.col = put('fxCol', 4);
  FX.kind = put('fxKind', 3); // cell, how much it shines by itself, share of light at its far end
  const map = texOf((FX.pic = fxPicture()));
  FX.map = map;
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { fxMap: { value: map }, fxDot: { value: 0.002 }, fxFog: { value: new THREE.Color() }, fxFar: { value: new THREE.Vector2(100, 4000) } },
    vertexShader: `attribute vec4 fxAt, fxWay, fxCol; attribute vec3 fxKind; uniform float fxDot; varying vec2 vU; varying vec4 vC; varying vec2 vK; varying float vD;
      void main() { vec4 c = viewMatrix * vec4(fxAt.xyz, 1.); vec3 w = (viewMatrix * vec4(fxWay.xyz, 0.)).xyz; float size = max(fxWay.w, -c.z * fxDot * 2.1);
        vec3 q; if (dot(w, w) > 1e-6) { vec3 p = c.xyz + w * position.y; vec3 s = cross(w, p); q = p + s / max(length(s), 1e-5) * position.x * size; }
        else { vec2 e = position.xy - vec2(0., .5); float a = cos(fxAt.w), b = sin(fxAt.w); q = c.xyz + vec3(e.x * a - e.y * b, e.x * b + e.y * a, 0.) * size; }
        vD = -q.z; vK = fxKind.yz; vC = fxCol; vC.a *= mix(1., fxKind.z, position.y); float cell = fxKind.x; vec2 o = vec2(mod(cell, 4.), 3. - floor(cell / 4.));
        vU = (o + .01 + .98 * vec2(position.x + .5, position.y)) / 4.; gl_Position = projectionMatrix * vec4(q, 1.); }`,
    fragmentShader: `uniform sampler2D fxMap; uniform vec3 fxFog; uniform vec2 fxFar; varying vec2 vU; varying vec4 vC; varying vec2 vK; varying float vD;
      void main() { vec4 t = texture2D(fxMap, vU); float a = t.a * vC.a; if (a < .004) discard; vec3 c = vC.rgb * (t.a > 0. ? t.rgb : vec3(1.));
        c = mix(c, fxFog, smoothstep(fxFar.x, fxFar.y, vD) * (1. - vK.x)); gl_FragColor = vec4(c * a, a * (1. - vK.x)); }`,
  });
  FX.mesh = new THREE.Mesh(g, m);
  FX.mesh.frustumCulled = false;
  FX.mesh.renderOrder = 30;
  FG.add(FX.mesh);
  // holes in walls and vehicles
  const h = new THREE.PlaneGeometry(1, 1);
  h.attributes.uv.array.set([0.75, 0.25, 1, 0.25, 0.75, 0, 1, 0]);
  FX.holes = new THREE.InstancedMesh(
    h,
    lit(
      new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
      'hole',
    ),
    160,
  );
  FX.holes.frustumCulled = false;
  FX.holes.count = 0;
  FG.add(FX.holes);
  // blood on walls, vehicles and trunks
  const b = new THREE.PlaneGeometry(1, 1);
  b.attributes.uv.array.set([0.5, 0.5, 0.75, 0.5, 0.5, 0.25, 0.75, 0.25]);
  FX.blood = new THREE.InstancedMesh(
    b,
    lit(
      new THREE.MeshLambertMaterial({
        map,
        color: 0x3c0705,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
      'hole',
    ),
    60,
  );
  FX.blood.frustumCulled = false;
  FX.blood.count = 0;
  FG.add(FX.blood);
  FX.put = new THREE.Object3D();
  FX.ray = new THREE.Raycaster();
}
const fxAny = () => Math.random() - 0.5,
  oneCell = L => (Array.isArray(L) ? L[(Math.random() * L.length) | 0] : L);
// One speck. at, v: place and speed. s: size at first and last. life: seconds. col: 0 to 1 each. a: how solid. fall: share of gravity. drag. glow: 1 shines by itself. way: a long one
function speck(o) {
  if (FX.list.length >= FX.most) FX.list.shift();
  FX.list.push({
    t: 0,
    v: null,
    s: [1, 1],
    life: 1,
    col: [1, 1, 1],
    a: 1,
    fall: 0,
    drag: 0,
    glow: 0,
    cell: 0,
    turn: Math.random() * 6.28,
    spin: 0,
    end: 1,
    ...o,
  });
}
// The end of the drawn barrel and the way it points, or, for someone whose eyes you look through, a spot under the sights
function muzzleOf(who, s) {
  const g = who && who.fig;
  if (g && who.figN === FX.n && g.visible && g.muzAt && !g.fell) {
    g.updateWorldMatrix(true, false);
    g.top.updateWorldMatrix(true, false);
    return { at: g.top.localToWorld(g.muzAt.clone()), g };
  }
  if (who && who === lead()) {
    const d = cam3.getWorldDirection(new THREE.Vector3()),
      down = new THREE.Vector3(0, 1, 0).applyQuaternion(cam3.quaternion);
    return {
      at: cam3.position
        .clone()
        .addScaledVector(d, 7)
        .addScaledVector(down, -0.7 * Math.min(1, cam3.fov / 20)),
      own: true,
    };
  }
  return { at: new THREE.Vector3(s.x0, s.z0, s.y0) };
}
// Where the round really ended, on the surface that is drawn there: { p, n: the way that surface faces, mat }. mat null: it flew on
function landing(s, from) {
  const dx = Math.sin(s.a),
    dy = Math.cos(s.a),
    ox = s.x0 - dx * 4,
    oy = s.y0 - dy * 4,
    d = Math.hypot(s.x1 - ox, s.y1 - oy),
    by = s.by;
  if (s.on) {
    const z = s.z1 ?? footAt(s.on) + (s.at ?? AIM.chest) * LIFE;
    return { p: new THREE.Vector3(s.x1 - dx * 1.5, z, s.y1 - dy * 1.5), n: new THREE.Vector3(-dx, 0.2, -dy), mat: s.plate ? 'plate' : 'flesh' };
  }
  let end = d,
    z = s.z1,
    mat = by && by.mat;
  if (z == null) {
    // someone who picked a target rather than a spot: from their gun past where the target's chest was
    const tx = clamp(ox + dx * s.far, 0, W),
      ty = clamp(oy + dy * s.far, 0, W),
      up_ = (hAt(tx, ty) + AIM.chest * LIFE - s.z0) / s.far + s.lift,
      stop = Math.min(s.open ?? d, 1200);
    end = stop;
    if (stop >= 1200) mat = null;
    for (let q = 6; q < stop; q += 5)
      if (s.z0 + up_ * q < hAt(clamp(ox + dx * q, 0, W), clamp(oy + dy * q, 0, W))) {
        let a = q - 5,
          b = q;
        for (let i = 0; i < 6; i++) {
          const m = (a + b) / 2;
          if (s.z0 + up_ * m < hAt(clamp(ox + dx * m, 0, W), clamp(oy + dy * m, 0, W))) b = m;
          else a = m;
        }
        end = b;
        mat = 'dirt';
        break;
      }
    z = s.z0 + up_ * end;
  }
  if (mat === 'tree') end -= by.deep || 0;
  const p = new THREE.Vector3(ox + dx * end, z, oy + dy * end),
    n = new THREE.Vector3(-dx, 0.1, -dy);
  if (!mat) return { p, n, mat: null };
  if (mat === 'dirt') {
    if (wetAt(p.x, p.z)) return { p, n: n.set(0, 1, 0), mat: 'water' };
    n.set(hAt(p.x - 1, p.z) - hAt(p.x + 1, p.z), 2, hAt(p.x, p.z - 1) - hAt(p.x, p.z + 1)).normalize();
  } else if (by && by.b && by.b.o && by.b.o.isObject3D) {
    // the wall as it is drawn, which is seldom quite where the rules have it
    const way = p.clone().sub(from),
      far = way.length();
    FX.ray.set(from, way.normalize());
    FX.ray.near = Math.max(0, far - 22);
    FX.ray.far = far + 22;
    const q = by.b.o.visible === false ? null : FX.ray.intersectObject(by.b.o, true)[0];
    if (q && q.face) {
      p.copy(q.point);
      n.copy(q.face.normal).transformDirection(q.object.matrixWorld);
      if (n.dot(way) > 0) n.negate();
      return { p, n, mat, on: by.b };
    }
  }
  return { p, n, mat };
}
// The walls a round goes through on its way. It flies on, and leaves a hole in what is drawn there: at most two, the nearest first
function passes(s, from, to, last) {
  const dir = to.clone().sub(from),
    far = dir.length(),
    L = [];
  dir.normalize();
  for (const b of SOLIDS) {
    if (!b.o || !b.o.isObject3D || b.o.visible === false || b === last || b.m === 'car') continue;
    const along = (b.x - from.x) * dir.x + (b.y - from.z) * dir.z,
      wide = b.w + b.d;
    if (along < -wide || along > far + wide || Math.abs((b.x - from.x) * dir.z - (b.y - from.z) * dir.x) > wide) continue;
    FX.ray.set(from, dir);
    FX.ray.near = 0;
    FX.ray.far = Math.max(0, far - 1.5);
    const q = FX.ray.intersectObject(b.o, true)[0];
    if (!q || !q.face) continue;
    const n = q.face.normal.clone().transformDirection(q.object.matrixWorld);
    if (n.dot(dir) > 0) n.negate();
    L.push({ p: q.point.clone(), n, mat: b.m === 'hard' ? 'stone' : 'wood', on: b, d: q.distance });
  }
  return L.sort((a, b) => a.d - b.d).slice(0, 2);
}
const FLAME = { pistol: 0.7, shotgun: 1.35, rifle: 1.15, lever: 1.05, svd: 1.15, m110: 1.1, pkm: 1.25, dshk: 2.2, m2: 2.2, ar15: 0.95, m4: 1 };
function flame(M, dir, s) {
  const size = (FLAME[s.gun] || 1.05) * (0.8 + Math.random() * 0.45),
    nt = 1 - daylight(),
    stick = { who: M.g ? s.who : null };
  if (!s.hush) {
    const hot = [1, lerp(0.82, 0.66, nt), lerp(0.5, 0.26, nt)], // the eye is used to the dark at night, and white would turn blue
      o = { life: 0.045 + Math.random() * 0.015, glow: 1, stick };
    speck({ ...o, at: M.at.clone(), way: dir.clone().multiplyScalar(4.4 * size), s: [2.1 * size, 2.4 * size], col: hot, cell: oneCell(FXC.jet) });
    speck({ ...o, at: M.at.clone().addScaledVector(dir, 0.5), s: [2.5 * size, 3.1 * size], col: hot, cell: oneCell(FXC.star) });
    speck({ ...o, at: M.at.clone().addScaledVector(dir, 1), s: [8 * size, 10 * size], col: [1, 0.6, 0.26], a: lerp(0.28, 0.6, nt), cell: FXC.glow });
    // gas out of the sides of the muzzle brake
    if (!['pistol', 'shotgun', 'rifle', 'lever'].includes(s.gun)) {
      const x = new THREE.Vector3(0, 1, 0).cross(dir).normalize();
      for (const q of [-1, 1])
        speck({
          ...o,
          at: M.at.clone(),
          way: x
            .clone()
            .multiplyScalar(q * 1.7 * size)
            .addScaledVector(dir, 0.9 * size),
          s: [1.1 * size, 1.3 * size],
          col: hot,
          a: 0.75,
          cell: oneCell(FXC.jet),
        });
    }
    for (let i = 0; i < 3; i++)
      speck({
        at: M.at.clone(),
        v: dir
          .clone()
          .multiplyScalar(50 + Math.random() * 60)
          .add(new THREE.Vector3(fxAny(), fxAny(), fxAny()).multiplyScalar(30)),
        long: 0.018,
        s: [0.1, 0.06],
        life: 0.06 + Math.random() * 0.08,
        col: [1, 0.7, 0.35],
        glow: 1,
        cell: FXC.line,
      });
  }
  for (let i = 0; i < (s.hush ? 1 : 3); i++)
    speck({
      at: M.at.clone().addScaledVector(dir, 0.6 + i * 1.1),
      v: dir
        .clone()
        .multiplyScalar(16 / (i + 1))
        .add(new THREE.Vector3(fxAny() * 3, 1.5 + Math.random() * 2, fxAny() * 3)),
      drag: 5,
      s: [0.8 * size, (3.2 + Math.random() * 2) * size],
      life: 0.5 + Math.random() * 0.7,
      col: [0.72, 0.71, 0.69],
      a: s.hush ? 0.12 : 0.2,
      cell: oneCell(FXC.puff),
      spin: fxAny() * 1.5,
    });
}
// The round itself: a bright streak with a faint path behind it that hangs in the air for a moment
function fxRound(from, to, s) {
  const way = to.clone().sub(from),
    far = way.length();
  if (far < 1) return 0;
  way.divideScalar(far);
  const speed = s.gun === 'bow' ? FX.arrow : FX.speed,
    time = far / speed,
    col = s.foe ? [1, 0.68, 0.42] : [1, 0.9, 0.66];
  FX.list.push({ t: 0, round: true, from, dir: way, far, speed, time, life: time + FX.trail, col, thin: s.gun === 'bow', at: from });
  return time;
}
const DUST = {
  dirt: [0.47, 0.38, 0.27],
  stone: [0.62, 0.59, 0.54],
  wood: [0.6, 0.5, 0.37],
  tree: [0.42, 0.33, 0.24],
  metal: [0.5, 0.49, 0.47],
  plate: [0.45, 0.43, 0.38],
};
// Blood on whatever stands close behind someone a round went through: the nearest wall or vehicle as it is drawn, or the trunk of a tree
function stainBehind(p, dir, wait, big) {
  const flat = Math.hypot(dir.x, dir.z) || 1,
    dx = dir.x / flat,
    dz = dir.z / flat;
  let best = null;
  for (const b of SOLIDS) {
    if (!b.o || !b.o.isObject3D || b.o.visible === false) continue;
    const along = (b.x - p.x) * dx + (b.y - p.z) * dz,
      wide = b.w + b.d;
    if (along < -wide || along > SHOTS.stain + wide || Math.abs((b.x - p.x) * dz - (b.y - p.z) * dx) > wide) continue;
    FX.ray.set(p, dir);
    FX.ray.near = 0.5;
    FX.ray.far = best ? best.d : SHOTS.stain;
    const q = FX.ray.intersectObject(b.o, true)[0];
    if (!q || !q.face) continue;
    const n = q.face.normal.clone().transformDirection(q.object.matrixWorld);
    if (n.dot(dir) > 0) n.negate();
    best = { p: q.point.clone(), n, d: q.distance };
  }
  for (const t of F.stems || []) {
    const ex = t[0] - p.x,
      ez = t[1] - p.z,
      al = ex * dx + ez * dz,
      off = ex * dz - ez * dx;
    if (al < 1 || Math.abs(off) >= t[2] * 0.9) continue;
    const d = (al - Math.sqrt(t[2] * t[2] - off * off)) / flat,
      at = p.clone().addScaledVector(dir, d);
    if (d < 0.5 || d > (best ? best.d : SHOTS.stain) || at.y > hAt(t[0], t[1]) + t[3] || at.y < hAt(t[0], t[1])) continue;
    best = { p: at, n: new THREE.Vector3(at.x - t[0], 0, at.z - t[1]).normalize(), d, round: true };
  }
  if (!best) return;
  // smaller and fainter the further it had to fly
  const k = 1 - (best.d / SHOTS.stain) * 0.6;
  for (let i = 0; i < (best.round ? 1 : 2); i++) {
    const u = new THREE.Vector3(fxAny(), fxAny(), fxAny()).multiplyScalar(i * 1.6);
    u.addScaledVector(best.n, -u.dot(best.n));
    FX.stains.push({
      p: best.p.clone().add(u).addScaledVector(best.n, 0.05),
      n: best.n,
      s: (best.round ? 1.1 : 1.5 + Math.random() * 1.6) * k * Math.sqrt(big) * (i ? 0.6 : 1),
      wait: wait + best.d / 60,
      a: Math.random() * 6,
    });
  }
  while (FX.stains.length > 60) FX.stains.shift();
  FX.fresh = true;
}
// What happens where it lands, a moment later
function strikeFx(o, s, wait, dir) {
  const { p, n, mat } = o,
    big = clamp(Math.sqrt((s.gun === 'bow' ? 100 : joules(gunOf(s.who).ammo, flown(gunOf(s.who).ammo, 0).v)) / 2200), 0.5, 2.2),
    back = dir
      .clone()
      .addScaledVector(n, -2 * dir.dot(n))
      .normalize(), // the way it would bounce
    out = (spread, speed) =>
      new THREE.Vector3(fxAny(), fxAny(), fxAny())
        .multiplyScalar(spread * 2)
        .add(n)
        .addScaledVector(back, 0.4)
        .normalize()
        .multiplyScalar(speed * (0.4 + Math.random() * 0.9)),
    at = () => p.clone();
  if (mat === 'flesh') {
    // one pellet of nine does a ninth of it
    const shot = GUNS[s.gun] && GUNS[s.gun].pellets ? 0.4 : 1;
    // a burst the moment it goes in, seen from a long way off, then the mist that hangs there
    speck({
      wait,
      at: at(),
      s: [1.2 * SHOTS.mist * shot, 3.4 * SHOTS.mist * Math.sqrt(big) * (shot < 1 ? 0.7 : 1)],
      life: 0.11,
      col: [0.62, 0.05, 0.03],
      a: 0.85,
      cell: oneCell(FXC.drop),
    });
    for (let i = 0; i < (shot < 1 ? 2 : 4); i++)
      speck({
        wait,
        at: at(),
        v: dir
          .clone()
          .multiplyScalar((i - 0.6) * 7)
          .add(new THREE.Vector3(fxAny() * 4, 1 + fxAny() * 3, fxAny() * 4)),
        drag: 6,
        s: [0.6, (2.3 + Math.random()) * SHOTS.mist],
        life: 0.34 + Math.random() * 0.22,
        col: [0.36, 0.03, 0.02],
        a: 0.55,
        cell: oneCell(FXC.puff),
      });
    for (let i = 0; i < 9; i++)
      speck({
        wait,
        at: at(),
        v: dir
          .clone()
          .multiplyScalar(6 + Math.random() * 14)
          .add(new THREE.Vector3(fxAny() * 14, 4 + Math.random() * 9, fxAny() * 14)),
        fall: 1,
        s: [0.13 + Math.random() * 0.16, 0.1],
        life: 0.8,
        col: [0.3, 0.02, 0.015],
        a: 0.95,
        cell: oneCell(FXC.drop),
        long: 0.02,
        blood: Math.random() < 0.5,
      });
    // a round that went through takes blood with it: onto the ground behind them, and onto the wall or the tree it reaches
    if (!s.plate && s.gun !== 'bow') {
      for (let i = 0; i < SHOTS.spray * Math.min(1.5, big) * shot; i++)
        speck({
          wait,
          at: at(),
          v: dir
            .clone()
            .multiplyScalar(22 + Math.random() * 40)
            .add(new THREE.Vector3(fxAny() * 9, 2 + Math.random() * 8, fxAny() * 9)),
          fall: 1,
          s: [0.12 + Math.random() * 0.2, 0.1],
          life: 1.1,
          col: [0.3, 0.02, 0.015],
          a: 0.95,
          cell: oneCell(FXC.drop),
          long: 0.022,
          blood: Math.random() < 0.6,
        });
      if (Math.random() < shot) stainBehind(p, dir, wait, big);
    }
    return;
  }
  if (mat === 'water') {
    for (let i = 0; i < 12; i++)
      speck({
        wait,
        at: at(),
        v: new THREE.Vector3(fxAny() * 9, 14 + Math.random() * 22 * big, fxAny() * 9),
        fall: 1,
        s: [0.5, 0.9],
        life: 0.9,
        col: [0.75, 0.8, 0.82],
        a: 0.6,
        cell: oneCell(FXC.drop),
        long: 0.03,
      });
    speck({
      wait,
      at: at().addScaledVector(n, 0.5),
      v: new THREE.Vector3(0, 3, 0),
      s: [1, 5 * big],
      life: 0.6,
      col: [0.8, 0.84, 0.86],
      a: 0.45,
      cell: oneCell(FXC.puff),
    });
    return;
  }
  const c = DUST[mat] || DUST.dirt,
    soft = mat === 'dirt' ? 1.25 : mat === 'stone' ? 1.05 : 0.65;
  for (let i = 0; i < (mat === 'metal' || mat === 'plate' ? 2 : 5); i++)
    speck({
      wait,
      at: at().addScaledVector(n, 0.3),
      v: out(0.35, 17 * soft * big),
      drag: 4.5,
      fall: 0.03,
      s: [0.6 * big, (2.4 + Math.random() * 2.6) * soft * big],
      life: 0.5 + Math.random() * 0.8 * soft,
      col: c.map(v => v * (0.85 + Math.random() * 0.3)),
      a: 0.8,
      cell: oneCell(FXC.puff),
      spin: fxAny() * 2,
    });
  for (let i = 0; i < (mat === 'metal' || mat === 'plate' ? 2 : 9); i++)
    speck({
      wait,
      at: at(),
      v: out(0.55, 26 * big),
      fall: 1,
      s: [0.16 + Math.random() * 0.3, 0.14],
      life: 0.9 + Math.random() * 0.5,
      col: c.map(v => v * (mat === 'wood' || mat === 'tree' ? 0.7 + Math.random() * 0.9 : 0.55)),
      cell: oneCell(FXC.chip),
      spin: fxAny() * 30,
      rest: true,
    });
  if (mat === 'metal' || mat === 'stone' || mat === 'plate') {
    const m = mat === 'stone' ? 3 : 10;
    for (let i = 0; i < m; i++)
      speck({
        wait,
        at: at(),
        v: out(0.7, 60),
        fall: 0.8,
        drag: 1,
        long: 0.022,
        s: [0.11, 0.05],
        life: 0.12 + Math.random() * 0.3,
        col: [1, 0.74, 0.36],
        glow: 1,
        cell: FXC.line,
      });
    if (mat !== 'stone') speck({ wait, at: at(), s: [2.4, 3], life: 0.05, col: [1, 0.8, 0.5], glow: 1, a: 0.9, cell: oneCell(FXC.star) });
  }
  if (o.on && !o.on.tr && s.gun !== 'bow') {
    FX.marks.push({ p: p.clone().addScaledVector(n, 0.04), n: n.clone(), s: (0.55 + Math.random() * 0.25) * Math.sqrt(big), wait, a: Math.random() * 6 });
    if (FX.marks.length > 160) FX.marks.shift();
    FX.fresh = true;
  }
}
// Whoever has just fired leans until their barrel points where the round went. Called before people are drawn
function shotLines() {
  for (const s of F.shots) {
    if (s.lined || !s.who) continue;
    s.lined = true;
    const tx = clamp(s.who.x + Math.sin(s.a) * s.far, 0, W),
      ty = clamp(s.who.y + Math.cos(s.a) * s.far, 0, W),
      z = s.z1 ?? hAt(tx, ty) + AIM.chest * LIFE;
    s.who.point = -Math.atan2(z - s.z0, s.z1 == null ? s.far : Math.hypot(s.x1 - s.who.x, s.y1 - s.who.y));
    s.who.lean = null;
  }
}
function leanTo(m, dt) {
  const want = F.s - (m.shotT ?? -9) < 0.8 ? clamp(m.point || 0, -0.7, 0.7) - (m.tilt || 0) : 0;
  return (m.lean = m.lean == null ? want : m.lean + (want - m.lean) * (1 - Math.exp(-dt * 9)));
}
function shotsFx() {
  let hits = 0;
  for (const s of F.shots) {
    if (FX.seen.has(s)) continue;
    FX.seen.add(s);
    if (!s.who || dist(s.who, lead() || s.who) > 1500) continue;
    const M = muzzleOf(s.who, s),
      o = landing(s, M.at),
      dir = o.p.clone().sub(M.at).normalize();
    s.from = M.at;
    s.to = o.p;
    if (s.first && s.gun !== 'bow' && !M.own) flame(M, dir, s);
    const wait = fxRound(M.at, o.p, s);
    if (s.gun !== 'bow' && hits < 12) for (const q of passes(s, M.at, o.p, o.on)) strikeFx(q, s, q.d / FX.speed, dir);
    if (o.mat && !(s.gun === 'bow' && o.mat !== 'flesh') && hits++ < 24) strikeFx(o, s, wait, dir);
  }
}
// Moves every speck on and hands them to the graphics card. Called from drawField when everyone has been drawn
function fxStep(dt) {
  if (!FX.mesh) fxStart();
  shotsFx();
  const now = clamp(daylight(), 0, 1),
    shade = lerp(0.13, 0.95, now),
    { at, way, col, kind } = FX,
    U = FX.mesh.material.uniforms,
    H = Math.max(200, RL.rt.height || 700);
  U.fxDot.value = (2 * Math.tan((cam3.fov * Math.PI) / 360)) / H;
  U.fxFog.value.copy(scene.fog.color);
  U.fxFar.value.set(scene.fog.near, scene.fog.far);
  let n = 0;
  const v = V.v,
    write = (p, turn, w, wide, c, a, cell, glow, end) => {
      if (n >= FX.most) return;
      at.setXYZW(n, p.x, p.y, p.z, turn);
      way.setXYZW(n, w ? w.x : 0, w ? w.y : 0, w ? w.z : 0, wide);
      const k = lerp(shade, 1, glow);
      col.setXYZW(n, c[0] * k, c[1] * k, c[2] * k, a);
      kind.setXYZ(n, cell, glow, end);
      n++;
    };
  const L = [];
  for (const o of FX.list) {
    if (o.wait > 0) {
      o.wait -= dt;
      L.push(o);
      continue;
    }
    if (o.t > o.life) continue;
    const u = o.t / o.life;
    if (o.round) {
      // what it covers during this picture, and at least a few metres of it
      const head = Math.min(o.far, (o.t + Math.max(dt, 0.008)) * o.speed),
        tail = o.t > o.time ? o.far : Math.max(0, Math.min(o.t * o.speed, head - (o.thin ? 4 : 55)));
      if (head > tail)
        write(
          v.copy(o.dir).multiplyScalar(head).add(o.from),
          0,
          FXA.copy(o.dir).multiplyScalar(tail - head),
          0.13,
          o.col,
          o.thin ? 0.35 : 0.95,
          FXC.line,
          1,
          0.05,
        );
      if (!o.thin) {
        const f = 1 - clamp((o.t - o.time) / FX.trail, 0, 1);
        write(v.copy(o.dir).multiplyScalar(head).add(o.from), 0, FXA.copy(o.dir).multiplyScalar(-head), 0.1, o.col, 0.5 * f * f, FXC.line, 0.8, 0.35);
      }
    } else {
      if (o.stick && o.stick.who) {
        const M = muzzleOf(o.stick.who, {});
        if (M.g) {
          o.off = o.off || o.at.clone().sub(M.at);
          o.at.copy(M.at).add(o.off);
        }
      }
      if (o.v) {
        if (o.drag) o.v.multiplyScalar(Math.exp(-o.drag * dt));
        o.v.y -= FALL.heavy * o.fall * dt;
        o.at.addScaledVector(o.v, dt);
        if (o.fall > 0.5 && o.v.y < 0) {
          const g = hAt(clamp(o.at.x, 0, W), clamp(o.at.z, 0, W)) + 0.05;
          if (o.at.y < g) {
            if (o.blood) bloodSpot(o.at.x, o.at.z, 0.2 + Math.random() * 0.25);
            if (!o.rest) continue;
            o.at.y = g;
            o.v.set(0, 0, 0);
            o.spin = 0;
          }
        }
      }
      o.turn += o.spin * dt;
      const s = lerp(o.s[0], o.s[1], 1 - Math.pow(1 - u, 5)), // bursts out, then drifts
        a = o.a * (o.glow ? 1 - u * u : 1 - u),
        w = o.way || (o.long && o.v ? FXA.copy(o.v).multiplyScalar(o.long) : null);
      write(o.at, o.turn, w, s, o.col, o.rest ? Math.min(1, (1 - u) * 5) : a, o.cell, o.glow, 1);
    }
    o.t += dt;
    L.push(o);
  }
  FX.list = L;
  FX.mesh.geometry.instanceCount = n;
  FX.mesh.visible = n > 0;
  for (const a of [at, way, col, kind]) {
    a.updateRange.count = n * a.itemSize;
    a.needsUpdate = true;
  }
  if (FX.fresh) {
    FX.fresh = false;
    const o = FX.put;
    FX.marks.forEach((q, i) => {
      if ((q.wait -= dt) > 0) FX.fresh = true;
      o.position.copy(q.p);
      o.quaternion.setFromUnitVectors(FXZ, q.n);
      o.rotateZ(q.a);
      o.scale.setScalar(q.wait > 0 ? 1e-4 : q.s);
      o.updateMatrix();
      FX.holes.setMatrixAt(i, o.matrix);
    });
    FX.holes.count = FX.marks.length;
    FX.holes.instanceMatrix.needsUpdate = true;
    FX.stains.forEach((q, i) => {
      if ((q.wait -= dt) > 0) FX.fresh = true;
      o.position.copy(q.p);
      o.quaternion.setFromUnitVectors(FXZ, q.n);
      o.rotateZ(q.a);
      o.scale.setScalar(q.wait > 0 ? 1e-4 : q.s);
      o.updateMatrix();
      FX.blood.setMatrixAt(i, o.matrix);
    });
    FX.blood.count = FX.stains.length;
    FX.blood.instanceMatrix.needsUpdate = true;
  }
}
const FXA = new THREE.Vector3(),
  FXZ = new THREE.Vector3(0, 0, 1);
function fxClear() {
  FX.list = [];
  FX.marks = [];
  FX.stains = [];
  if (!FX.mesh) return;
  FX.mesh.geometry.instanceCount = 0;
  FX.holes.count = 0;
  FX.blood.count = 0;
}

// Empty cases and blood stay on the ground until you leave: two shapes, each drawn once however many there are
const LITTER = { most: 240, brass: null, blood: null, put: null };
const litterAdd = (m, q) => {
    m.fresh = true;
    if (m.list.length >= LITTER.most) m.list.shift();
    m.list.push(q);
  },
  bloodSpot = (x, y, r, grow) => LITTER.blood && litterAdd(LITTER.blood, { x, y, r, a: Math.random() * 6.28, w: 0.75 + Math.random() * 0.5, grow, t: F.s });
function litterStep() {
  if (!LITTER.brass) {
    const make = (geo, mat) => {
      const m = new THREE.InstancedMesh(geo, mat, LITTER.most);
      m.frustumCulled = false;
      m.receiveShadow = true;
      m.list = [];
      FG.add(m);
      return m;
    };
    const flat_ = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    flat_.attributes.uv.array.set([0.5, 0.5, 0.75, 0.5, 0.5, 0.25, 0.75, 0.25]); // the first splash
    LITTER.brass = make(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6), lit(new THREE.MeshLambertMaterial({ color: '#c79a45' }), 'brass'));
    LITTER.blood = make(
      flat_,
      lit(
        new THREE.MeshPhongMaterial({
          map: FX.map,
          color: '#3d0806',
          specular: '#4a3a38',
          shininess: 50,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        }),
        'blood',
      ),
    );
    LITTER.put = new THREE.Object3D();
  }
  const { brass, blood, put: o } = LITTER;
  for (const s of F.shots)
    if (s.first && !s.cased && s.gun !== 'bow') {
      // out to the right of the gun
      s.cased = true;
      const far = Math.hypot(s.x1 - s.x0, s.y1 - s.y0) || 1,
        dx = (s.x1 - s.x0) / far,
        dy = (s.y1 - s.y0) / far,
        out = 1.5 + Math.random() * 3.5,
        x = s.x0 - dx * 2.2 - dy * 0.5,
        y = s.y0 - dy * 2.2 + dx * 0.5;
      litterAdd(brass, {
        x,
        y,
        up: s.z0 - hAt(x, y),
        x1: x - dy * out + fxAny() * 2.4,
        y1: y + dx * out + fxAny() * 2.4,
        t: s.t,
        a: Math.random() * 6.28,
      });
    }
  // blood spreads slowly under whoever lies still
  for (const b of F.bodies)
    if (!b.pool && b.fall && (b.fall.asleep || b.fall.s > 1.8)) {
      b.pool = true;
      if (b.fall.zone === 'car') continue;
      const q = b.fall.p,
        c = { head: q.hd, belly: q.b, leg: q.hl }[b.fall.zone] || FXA.addVectors(q.sl, q.sr).multiplyScalar(0.5);
      bloodSpot(c.x, c.z, 1.5 + Math.random() * 0.5, 9);
    }
  if (brass.fresh || brass.fly) {
    brass.fly = brass.fresh = false;
    brass.list.forEach((q, i) => {
      const k = clamp((F.s - q.t) / 0.5, 0, 1);
      if (k < 1) brass.fly = true;
      const x = lerp(q.x, q.x1, k),
        y = lerp(q.y, q.y1, k);
      o.position.set(x, hAt(x, y) + 0.08 + (q.up || 5) * (1 - k) * (1 + 1.3 * k), y);
      o.rotation.set(Math.PI / 2, (1 - k) * 11, q.a + (1 - k) * 14);
      o.scale.setScalar(1);
      o.updateMatrix();
      brass.setMatrixAt(i, o.matrix);
    });
    brass.instanceMatrix.needsUpdate = true;
  }
  if (blood.fresh || blood.fly) {
    blood.fly = blood.fresh = false;
    blood.list.forEach((q, i) => {
      const k = q.grow ? 0.25 + 0.75 * (1 - Math.exp((-3 * (F.s - q.t)) / q.grow)) : 1;
      if (q.grow && F.s - q.t < q.grow) blood.fly = true;
      o.position.set(q.x, hAt(q.x, q.y) + 0.1 + (i % 9) * 0.004, q.y);
      o.quaternion.setFromUnitVectors(FXY, FXA.set(hAt(q.x - 1, q.y) - hAt(q.x + 1, q.y), 2, hAt(q.x, q.y - 1) - hAt(q.x, q.y + 1)).normalize());
      o.rotateY(q.a);
      o.scale.set(q.r * q.w * k, 1, (q.r / q.w) * k);
      o.updateMatrix();
      blood.setMatrixAt(i, o.matrix);
    });
    blood.instanceMatrix.needsUpdate = true;
  }
  brass.count = brass.list.length;
  blood.count = blood.list.length;
}
const FXY = new THREE.Vector3(0, 1, 0);
