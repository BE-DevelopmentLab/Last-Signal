// Everything people made: the camp, houses and barns, vehicles, the enemy's listening posts. Buildings and wrecks also go in SOLIDS,
// so they stop people and bullets.
const rbox = (w, h, d, q = 0.3) => {
  const s = new THREE.Shape(),
    a = w / 2 - q,
    b = h / 2 - q;
  s.moveTo(-a, -b - q * 0);
  s.lineTo(a, -b);
  s.lineTo(a, b);
  s.lineTo(-a, b);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.01, d - q * 2),
    bevelEnabled: true,
    bevelThickness: q,
    bevelSize: q,
    bevelSegments: 2,
    curveSegments: 4,
  });
  g.translate(0, 0, -d / 2 + q);
  return g;
};
const cap = (r0, r1, L, seg = 10) => {
  const p = [];
  for (let i = 0; i <= 4; i++) {
    const a = -Math.PI / 2 + ((i / 4) * Math.PI) / 2;
    p.push(new THREE.Vector2(Math.max(0.001, Math.cos(a) * r0), Math.sin(a) * r0));
  }
  for (let i = 0; i <= 4; i++) {
    const a = ((i / 4) * Math.PI) / 2;
    p.push(new THREE.Vector2(Math.max(0.001, Math.cos(a) * r1), L + Math.sin(a) * r1));
  }
  return new THREE.LatheGeometry(p, seg);
};
function weld(root, keep = [], pick, tone) {
  // joins the still parts that share a surface, so there is far less for the graphics card to be told
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(),
    by = new Map(),
    gone = [],
    walk = o => {
      for (const c of o.children) {
        if (keep.includes(c)) continue;
        if (c.isMesh && !c.userData.live) {
          const k = pick ? pick(c.material) : c.material;
          if (!by.has(k)) by.set(k, []);
          by.get(k).push(c);
          gone.push(c);
        }
        walk(c);
      }
    };
  walk(root);
  const v = new THREE.Vector3(),
    N = new THREE.Matrix3(),
    M4 = new THREE.Matrix4();
  for (const [mat, L] of by) {
    const P_ = [],
      Q = [],
      U_ = [],
      K = [],
      paint = mat.vertexColors;
    for (const m of L) {
      const own = new THREE.Color((tone && tone(m.material)) || m.material.color || '#fff'),
        had = m.geometry.attributes.color;
      M4.multiplyMatrices(inv, m.matrixWorld);
      N.getNormalMatrix(M4);
      const g = m.geometry,
        p = g.attributes.position,
        n = g.attributes.normal,
        u = g.attributes.uv,
        ix = g.index,
        len = ix ? ix.count : p.count,
        rep = 1;
      for (let i = 0; i < len; i++) {
        const k = ix ? ix.getX(i) : i;
        v.set(p.getX(k), p.getY(k), p.getZ(k)).applyMatrix4(M4);
        P_.push(v.x, v.y, v.z);
        v.set(n.getX(k), n.getY(k), n.getZ(k)).applyMatrix3(N).normalize();
        Q.push(v.x, v.y, v.z);
        if (paint) had ? K.push(had.getX(k), had.getY(k), had.getZ(k)) : K.push(own.r, own.g, own.b);
        U_.push(u ? u.getX(k) * rep : 0, u ? u.getY(k) * rep : 0);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P_, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U_, 2));
    if (paint) g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
    const o = new THREE.Mesh(g, mat);
    o.castShadow = o.receiveShadow = true;
    o.userData.weld = true;
    root.add(o);
  }
  for (const m of gone) m.parent.remove(m);
}

const TX = new Map(),
  tex = (cv, x = 1, y = 1) => {
    let m = TX.get(cv);
    if (!m) TX.set(cv, (m = {}));
    const k = x + '|' + y;
    return m[k] || (m[k] = texOf(cv, [x, y]));
  };
const BM = {},
  bm = (k, f) => BM[k] || (BM[k] = f()); // shared building surfaces
const surf = (name, color = '#ffffff', o = {}) =>
    bm(name + color, () => lit(new THREE.MeshLambertMaterial({ map: tex(RL.skins[name]), color, ...o }), 'build')),
  flat = (color, o = {}) => bm('flat' + color, () => lit(new THREE.MeshLambertMaterial({ color, ...o }), 'buildflat'));
const part = (g, geo, mat, x, y, z) => {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  g.add(o);
  return o;
};
function slab(w, h, d, k = 12) {
  // a box whose picture keeps its size: k metres to one repeat
  const g = new THREE.BoxGeometry(w, h, d),
    u = g.attributes.uv,
    S = [
      [d, h],
      [d, h],
      [w, d],
      [w, d],
      [w, h],
      [w, h],
    ];
  for (let i = 0; i < u.count; i++) {
    const s = S[(i / 4) | 0];
    u.setXY(i, (u.getX(i) * s[0]) / k, (u.getY(i) * s[1]) / k);
  }
  return g;
}
const beam = (g, a, b, r, m, n = 5) => {
  const d = b.clone().sub(a),
    o = part(g, new THREE.CylinderGeometry(r, r, d.length(), n), m, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  o.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
  return o;
};
// m: what it is made of, for bullets. 'wood', 'hard' or 'car'
const solid = (o, x, y, w, d, h, r, m = 'wood') => SOLIDS.push({ o, h, x, y, w: w / 2, d: d / 2, r: r || 0, m });

// kind: house, church, brick (school, clinic, store), barn, shed, bays (garage, fire station)
function house(g, x, z, w, d, h, kind, col, ry = 0) {
  const o = new THREE.Group(),
    r = mulberry(Math.round(x * 3 + z)),
    flatRoof = kind === 'brick' || kind === 'bays',
    wall =
      kind === 'brick'
        ? surf('brick')
        : kind === 'bays'
          ? surf('brick', '#d8cfc4')
          : kind === 'barn'
            ? surf('plank', col || '#a06a58')
            : kind === 'shed'
              ? surf('plank', '#b5a58e')
              : surf('siding', col || '#d8d2c2'),
    roof = kind === 'barn' || kind === 'shed' ? surf('metal', '#a89a8c') : surf('shingle', ['#8a8580', '#8a7466', '#70767a'][(r() * 3) | 0]),
    trim = flat('#b8b1a2'),
    base = surf('rock', '#8f8a82'),
    dark = flat('#1d1c1b');
  part(o, slab(w, h + 0.6, d), wall, 0, h / 2 + 0.3, 0);
  part(o, slab(w + 1, 9, d + 1), base, 0, -3.4, 0);
  if (flatRoof) {
    part(o, slab(w + 1, 1, d + 1), surf('rock', '#9d978c'), 0, h + 1, 0);
    for (const k of [-1, 1]) {
      part(o, slab(w + 1.6, 2.2, 0.9), trim, 0, h + 1.6, k * (d / 2 + 0.3));
      part(o, slab(0.9, 2.2, d + 1.6), trim, k * (w / 2 + 0.3), h + 1.6, 0);
    }
    part(o, slab(5, 3, 4), surf('metal'), w * 0.2, h + 2.8, -d * 0.2);
    part(o, slab(3, 2, 3), surf('metal', '#8f8a80'), -w * 0.25, h + 2.4, d * 0.15);
  } else {
    const rise = h * 0.75,
      sl = Math.hypot(w / 2 + 1.8, rise * (1 + 3.6 / w)),
      a = Math.atan2(rise, w / 2);
    for (const k of [-1, 1]) {
      const q = part(o, slab(sl, 0.7, d + 3.4, 11), roof, k * (w / 4 + 0.85), h + rise / 2 - 0.45, 0);
      q.rotation.z = -k * a;
      const t = part(o, slab(sl, 0.9, 0.5), trim, k * (w / 4 + 0.85), h + rise / 2 - 0.7, d / 2 + 1.7);
      t.rotation.z = -k * a;
      const t2 = part(o, slab(sl, 0.9, 0.5), trim, k * (w / 4 + 0.85), h + rise / 2 - 0.7, -d / 2 - 1.7);
      t2.rotation.z = -k * a;
    }
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(0, rise);
    s.lineTo(w / 2, 0);
    const gg = new THREE.ShapeGeometry(s),
      u = gg.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 12, u.getY(i) / 12);
    part(o, gg, wall, 0, h, d / 2);
    const back = part(o, gg, wall, 0, h, -d / 2);
    back.rotation.y = Math.PI;
    part(o, slab(0.9, 0.7, d + 3.6), trim, 0, h + rise + 0.1, 0);
  }
  const win = (x, y, z, turn, a = 3.6, b = 4.6) => {
    const q = r(),
      live = kind === 'house' && q < 0.28,
      m = q > 0.78 ? surf('boards') : live ? RL.mat.glow : surf('window'),
      t = new THREE.Group();
    t.position.set(x, y, z);
    t.rotation.y = turn;
    o.add(t);
    part(t, new THREE.PlaneGeometry(a, b), m, 0, 0, 0.14);
    part(t, slab(a + 0.9, 0.45, 0.5), trim, 0, -b / 2 - 0.2, 0.2);
    part(t, slab(a + 0.9, 0.45, 0.4), trim, 0, b / 2 + 0.2, 0.15);
    for (const k of [-1, 1]) part(t, slab(0.4, b, 0.4), trim, k * (a / 2 + 0.2), 0, 0.15);
    if (live) {
      part(t, slab(0.25, b, 0.2), trim, 0, 0, 0.2);
      part(t, slab(a, 0.25, 0.2), trim, 0, 0, 0.2);
    }
  };
  const row = (len, f) => {
    const n = Math.max(1, Math.round(len / 9));
    for (let i = 0; i < n; i++) f(((i + 0.5) / n) * len - len / 2, i);
  };
  if (kind !== 'barn')
    for (const k of [-1, 1]) {
      row(d - 3, v => win((k * w) / 2, h * 0.54, v, (k * Math.PI) / 2, kind === 'church' ? 2.4 : 3.6, kind === 'church' ? 8 : 4.6));
      if (kind !== 'church')
        row(w - 3, (v, i) => {
          if (k > 0 && (kind === 'bays' || Math.abs(v) < 4)) return;
          win(v, h * 0.54, (k * d) / 2, k > 0 ? 0 : Math.PI);
        });
    }
  if (kind === 'bays')
    row(w - 2, v => {
      part(o, slab(8, 9.5, 0.4), surf('metal', '#a5564a'), v, 4.9, d / 2 + 0.2);
      part(o, slab(8.8, 0.8, 0.8), trim, v, 10, d / 2 + 0.3);
    });
  else if (kind === 'barn') {
    part(o, slab(9, 10, 0.4), surf('plank', '#7d4a3e'), 0, 5, d / 2 + 0.2);
    for (const k of [-1, 1]) {
      const q = part(o, slab(12.5, 0.6, 0.3), trim, 0, 5, d / 2 + 0.5);
      q.rotation.z = k * 0.82;
    }
    for (const k of [-1, 1]) part(o, slab(0.6, 10, 0.3), trim, k * 4.6, 5, d / 2 + 0.5);
    part(o, slab(4, 4, 0.3), dark, 0, h + 2.4, d / 2 + 0.1);
  } else {
    part(o, new THREE.PlaneGeometry(4.4, 8.8), surf('door', ['#c9b9a0', '#8fa09a', '#b5796a'][(r() * 3) | 0]), 0, 4.5, d / 2 + 0.15);
    part(o, slab(5.4, 0.5, 0.5), trim, 0, 9.1, d / 2 + 0.2);
    for (const k of [-1, 1]) part(o, slab(0.5, 9, 0.5), trim, k * 2.5, 4.5, d / 2 + 0.2);
  }
  if (kind === 'house') {
    if (r() < 0.75) {
      const pw = w * 0.82,
        fl = part(o, slab(pw, 0.8, 6.4), surf('plank', '#a59a88'), 0, 0.5, d / 2 + 3.2),
        rf = part(o, slab(pw + 1.6, 0.5, 7.8, 11), roof, 0, 10.6, d / 2 + 3.3);
      rf.rotation.x = 0.2;
      for (const k of [-1, -0.36, 0.36, 1]) part(o, slab(0.55, 9.6, 0.55), trim, k * (pw / 2 - 0.4), 5.4, d / 2 + 6);
      for (const k of [-1, 1]) {
        part(o, slab(pw * 0.3, 0.35, 0.3), trim, k * pw * 0.34, 4, d / 2 + 6);
        part(o, slab(pw * 0.3, 0.3, 0.3), trim, k * pw * 0.34, 1.6, d / 2 + 6);
      }
      part(o, slab(5, 0.8, 2), base, 0, -0.2, d / 2 + 7.2);
    }
    part(o, slab(2.6, h * 0.75 + 6, 2.6, 8), surf('brick'), w * 0.24, h + h * 0.3, -d * 0.28);
    part(o, slab(3.2, 0.6, 3.2), base, w * 0.24, h + h * 0.68 + 3, -d * 0.28);
  }
  if (kind === 'church') {
    part(o, slab(9, 32, 9), wall, 0, 16, d / 2 - 2);
    const sp = part(o, new THREE.ConeGeometry(7.4, 20, 4), roof, 0, 42, d / 2 - 2);
    sp.rotation.y = Math.PI / 4;
    for (const k of [0, 1, 2, 3]) {
      const t = part(o, slab(3, 5, 0.3), dark, Math.sin(k * 1.571) * 4.6, 26, d / 2 - 2 + Math.cos(k * 1.571) * 4.6);
      t.rotation.y = k * 1.571;
    }
    part(o, slab(0.4, 6, 0.4), flat('#d8d0bc'), 0, 54, d / 2 - 2);
    part(o, slab(3, 0.4, 0.4), flat('#d8d0bc'), 0, 55, d / 2 - 2);
    part(o, new THREE.PlaneGeometry(4.6, 9), surf('door', '#b5796a'), 0, 4.6, d / 2 + 2.6);
  }
  weld(o);
  o.position.set(x, hAt(x, z) - 0.4, z);
  o.rotation.y = ry;
  g.add(o);
  solid(o, x, z, w, d, h * 1.75, ry, flatRoof ? 'hard' : 'wood');
  return o;
}

// ---- Vehicles: +x is the front ----
// The Blender cars are painted once. Each code colour becomes a tint over that; anything not listed keeps its own paint
const CAR_LIFE = (10 * FIELD.scale) / 5.25; // brings a vehicle to the same scale as people on foot: they are drawn 10 to a metre, vehicles 5.25
const CAR_TINT = {
  '#a3b0a8': '#a6bdb6',
  '#a89a80': '#cbb893',
  '#8a5a4c': '#86402f',
  '#7d8a94': '#8fa6bd',
  '#5f6b5c': '#8a9e80',
  'pickup#a3b0a8': '',
  'pickup#8a5a4c': '#d3a58f',
};
// state: kept, worn (''), junk, or hit for one that was shot up and burnt. Only the Blender ones show it
function vehicle(kind, color, state = kind === 'truck' ? 'kept' : '') {
  return lateModel(
    kind + state,
    m => {
      const { g } = m.tinted(CAR_TINT[kind + color] ?? CAR_TINT[color]);
      g.scale.setScalar(5.25);
      return g;
    },
    () => drawnVehicle(kind, color),
  );
}
// A Blender building, to a metre as people on foot are. Its middle is the middle of the walls, at ground level, and +z is the front.
// state: '' or 'boarded'. standIn: a function that makes the one drawn in code, for when there is no model.
// lights: how many of its windows are lit at night, from 0 to 1. seed: which ones
function building(name, { state = '', color = '', standIn, lights = state ? 0 : 0.35, seed = 1 } = {}) {
  return lateModel(
    name + state,
    m => {
      const { g } = m.tinted(color || '#aaa69c'), // held back a little, because the game's sun is strong
        r = mulberry(seed | 0),
        P_ = [];
      for (const [x, y, z, w, h, a] of m.lit) {
        if (r() >= lights) continue;
        for (const i of [-1, 1])
          for (const k of [-1, 1]) {
            // four panes, with the bars left dark between them
            const at = (u, v) => [
              x + Math.cos(a) * (i * w * 0.25 + u * w * 0.22),
              z + k * h * 0.25 + v * h * 0.225,
              -y - Math.sin(a) * (i * w * 0.25 + u * w * 0.22),
            ];
            P_.push(...at(-1, -1), ...at(1, -1), ...at(1, 1), ...at(-1, -1), ...at(1, 1), ...at(-1, 1));
          }
      }
      if (P_.length) {
        const q = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P_, 3)), lampMat());
        q.userData.live = true;
        g.add(q);
      }
      g.scale.setScalar(10 * FIELD.scale);
      return g;
    },
    standIn,
  );
}
// Lamplight adds to the picture under it, so by day it is black and does nothing. look.js brings it up at dusk
const lampMat = () =>
  RL.mat.lamp ||
  (RL.mat.lamp = new THREE.MeshBasicMaterial({ color: '#000000', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
function drawnVehicle(kind, color) {
  const tk = new THREE.Group(),
    paint = surf('rust', color),
    glass = flat('#1f272a'),
    black = flat('#232426'),
    dark = flat('#1b1a19'),
    chrome = flat('#8d8c84'),
    hub = surf('rust', '#9a8a78'),
    side_ = pts => {
      const s = new THREE.Shape();
      pts.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p)));
      return s;
    },
    ext = (s, d, q = 0.25) => {
      const e = new THREE.ExtrudeGeometry(s, { depth: d - q * 2, bevelEnabled: true, bevelThickness: q, bevelSize: q, bevelSegments: 1, curveSegments: 8 });
      e.translate(0, 0, -d / 2 + q);
      const u = e.attributes.uv;
      for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 26, u.getY(i) / 26);
      return e;
    },
    wheel = (x, z, r = 2.35) => {
      for (const [a, m, d] of [
        [r, black, 1.6],
        [r * 0.5, hub, 1.72],
      ])
        part(tk, new THREE.CylinderGeometry(a, a, d, 16), m, x, r - 0.25, z).rotation.x = Math.PI / 2;
    };
  if (kind === 'truck') {
    part(tk, slab(34, 1.6, 7), dark, 0, 5, 0);
    for (const x of [-11, -5.5, 11]) for (const k of [-1, 1]) wheel(x, k * 4.7, 2.9);
    const col = color;
    part(tk, slab(22, 2.6, 10.6), surf('metal', col), -6.5, 7, 0);
    const s = new THREE.Shape();
    s.moveTo(-5.4, 0);
    s.lineTo(-5.4, 6.4);
    s.quadraticCurveTo(-5, 9.6, 0, 9.8);
    s.quadraticCurveTo(5, 9.6, 5.4, 6.4);
    s.lineTo(5.4, 0);
    const e = new THREE.ExtrudeGeometry(s, { depth: 21.4, bevelEnabled: false, curveSegments: 6 }),
      u = e.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 16, u.getY(i) / 16);
    const cv = part(tk, e, surf('canvas', '#6d7050', { side: THREE.DoubleSide }), -17.2, 8.2, 0);
    cv.rotation.y = Math.PI / 2;
    part(
      tk,
      ext(
        side_([
          [5.4, 4],
          [18, 4],
          [18, 9],
          [11.8, 9.8],
          [10.4, 14.6],
          [5.4, 14.6],
        ]),
        9.6,
      ),
      surf('rust', col),
      0,
      0,
      0,
    );
    part(tk, slab(0.3, 3.4, 8), glass, 11.4, 12, 0).rotation.z = 0.3;
    for (const k of [-1, 1]) part(tk, slab(3.6, 3.2, 0.3), glass, 8, 12, k * 4.85);
    part(tk, slab(1, 1.8, 10), dark, 18.4, 4.6, 0);
  } else {
    const sedan = kind === 'sedan',
      body = side_([[-14, 2.2]]);
    body.lineTo(-11.6, 2.2);
    body.absarc(-8.6, 2.2, 3, Math.PI, 0, true);
    body.lineTo(5.6, 2.2);
    body.absarc(8.6, 2.2, 3, Math.PI, 0, true);
    body.lineTo(14, 2.2);
    body.lineTo(14, 5.4);
    body.lineTo(13, 6.5);
    body.lineTo(6, 7.1);
    if (sedan) {
      body.lineTo(-9, 7.1);
      body.lineTo(-13.8, 6.6);
    } else {
      body.lineTo(-3.4, 7.4);
      body.lineTo(-3.4, 7.2);
      body.lineTo(-14, 7.2);
    }
    body.closePath();
    part(tk, ext(body, 10.6), paint, 0, 0, 0);
    const cab = sedan
        ? [
            [-9.4, 6.8],
            [6, 6.8],
            [2.4, 10.6],
            [-5.8, 10.6],
          ]
        : [
            [-3.2, 7],
            [6.4, 7],
            [3.2, 11.6],
            [-2.6, 11.6],
          ],
      gl = sedan
        ? [
            [-7.8, 7.4],
            [4.6, 7.4],
            [2, 10.1],
            [-5.4, 10.1],
          ]
        : [
            [-2.2, 7.8],
            [4.9, 7.8],
            [2.7, 11],
            [-1.9, 11],
          ];
    part(tk, ext(side_(cab), 9.2, 0.4), paint, 0, 0, 0);
    if (!sedan) part(tk, slab(9.6, 0.3, 8.4), dark, -8.8, 7.35, 0);
    for (const k of [-1, 1]) {
      part(tk, ext(side_(gl), 0.3, 0.05), glass, 0, 0, k * 4.75);
      for (const x of [-8.6, 8.6]) wheel(x, k * 4.7);
      part(tk, new THREE.CylinderGeometry(0.75, 0.75, 0.3, 12), flat('#d9d4c0'), 14.3, 5, k * 4).rotation.z = Math.PI / 2;
    }
    part(tk, slab(0.2, sedan ? 4.6 : 5, 8), glass, sedan ? 4.5 : 5.1, sedan ? 8.8 : 9.4, 0).rotation.z = sedan ? 0.76 : 0.6;
    if (sedan) part(tk, slab(0.2, 4.6, 8), glass, -8, 8.8, 0).rotation.z = -0.74;
    part(tk, slab(0.9, 1.2, 11), chrome, 14.5, 3, 0);
    part(tk, slab(0.9, 1.2, 11), chrome, -14.4, 3, 0);
    part(tk, slab(0.3, 1.6, 6.4), dark, 14.35, 5, 0);
  }
  weld(tk);
  return tk;
}
const RUSTY = ['#a3b0a8', '#a89a80', '#8a5a4c', '#7d8a94', '#b0aca0', '#5f6b5c'];
function wreck(g, x, y, ry, kind = 'sedan', color) {
  // left where it stopped, tilted with the ground
  if (riverD(x, y) < 60) return;
  const n = Math.abs(Math.round(x * 7 + y * 13)) % 10,
    state = kind === 'truck' ? 'hit' : n < 4 ? 'kept' : n < 9 ? '' : 'junk', // the war ended eight months ago: few have rusted through
    o = vehicle(kind, color || RUSTY[Math.abs(Math.round(x + y)) % 6], state);
  sit(o, x, y, ry);
  g.add(o);
  solid(o, x, y, kind === 'truck' ? 36 : 29, 10.6, 10, ry, 'car');
  return o;
}
function sit(o, x, y, ry, lift = 0) {
  o.position.set(x, hAt(x, y) + lift, y);
  const n = V3(hAt(x - 5, y) - hAt(x + 5, y), 10, hAt(x, y - 5) - hAt(x, y + 5)).normalize();
  o.quaternion.setFromUnitVectors(V3(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), ry));
}

function lattice(h, foot, top) {
  // a steel mast on three-sided bracing, seen from anywhere
  const o = new THREE.Group(),
    m = surf('metal', '#9a968c'),
    K = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ],
    half = y => lerp(foot, top, y / h),
    P_ = (k, y) => V3(K[k % 4][0] * half(y), y, K[k % 4][1] * half(y)),
    st = Math.max(5, h / 9);
  for (let k = 0; k < 4; k++) {
    beam(o, P_(k, 0), P_(k, h), 0.3, m, 5);
    for (let y = 0; y < h - 1; y += st) {
      const z = Math.min(h, y + st);
      beam(o, P_(k, y), P_(k + 1, z), 0.16, m, 4);
      beam(o, P_(k, z), P_(k + 1, z), 0.16, m, 4);
    }
  }
  return o;
}
function postSite() {
  // an enemy listening post: mast, camouflaged tent, generator, sandbags
  const o = new THREE.Group(),
    mast_ = lattice(54, 3.4, 1.1),
    cam = surf('camo', '#d0cdb8', { side: THREE.DoubleSide }),
    blk = flat('#232426'),
    sack = surf('canvas', '#a3966f');
  o.add(mast_);
  for (let i = 0; i < 4; i++) {
    const b = part(o, slab(12 - i * 2, 0.35, 0.35), blk, 0, 53 - i * 5, 0);
    b.rotation.y = i * 0.25;
  }
  part(o, slab(0.3, 9, 0.3), blk, 0, 58, 0);
  for (const a of [0.4, 2.5, 4.6]) beam(o, V3(0, 46, 0), V3(Math.cos(a) * 22, 0, Math.sin(a) * 22), 0.07, blk, 3);
  const t = new THREE.Group();
  t.position.set(34, 0, 10);
  t.rotation.y = 0.4;
  for (const k of [-1, 1]) {
    const s = part(t, slab(26, 13.4, 0.4, 14), cam, 0, 12.4, k * 5.2);
    s.rotation.x = -k * 1.02;
    part(t, slab(26, 9, 0.4, 14), cam, 0, 4.5, k * 10.6);
  }
  for (const k of [-1, 1]) {
    const s = new THREE.Shape();
    s.moveTo(-10.6, 0);
    s.lineTo(-10.6, 9);
    s.lineTo(0, 15.8);
    s.lineTo(10.6, 9);
    s.lineTo(10.6, 0);
    const e = new THREE.ShapeGeometry(s),
      u = e.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 14, u.getY(i) / 14);
    part(t, e, cam, k * 13, 0, 0).rotation.y = Math.PI / 2;
  }
  part(t, slab(0.3, 8.4, 6), flat('#191a18'), 13.2, 4.2, 0);
  o.add(t);
  part(o, rbox(10, 5.4, 6, 0.3), surf('rust', '#77805c'), -26, 3.6, 14);
  part(o, slab(9, 0.8, 6.6), blk, -26, 0.5, 14);
  part(o, new THREE.CylinderGeometry(0.45, 0.45, 3.6, 8), blk, -22.6, 7.6, 14);
  for (let i = 0; i < 15; i++)
    for (let k = 0; k < 2; k++) {
      const a = 1.1 + i * 0.15 + k * 0.07;
      part(o, rbox(6, 1.9, 3, 0.6), sack, Math.cos(a) * 47, 0.9 + k * 1.7, Math.sin(a) * 47).rotation.y = -a + 1.57;
    }
  for (const [x, z] of [
    [16, -14],
    [20, -16],
    [17.6, -18.6],
  ])
    part(o, new THREE.CylinderGeometry(2.4, 2.4, 7.4, 16), surf('rust', '#6d745a'), x, 3.7, z);
  weld(o);
  return o;
}
function repSite() {
  const o = new THREE.Group(),
    blk = flat('#232426');
  beam(o, V3(0, 0, 0), V3(0, 28, 0), 0.3, surf('bark'));
  part(o, slab(0.2, 8, 0.2), blk, 0, 31, 0);
  part(o, rbox(4, 5, 2.4, 0.2), surf('rust', '#77805c'), 0, 5, 1.6);
  for (const a of [0.4, 2.5, 4.6]) beam(o, V3(0, 24, 0), V3(Math.cos(a) * 12, 0, Math.sin(a) * 12), 0.06, blk, 3);
  weld(o);
  return o;
}

// ---- The places ----
const SIDING = ['#e0dac8', '#a9b3b0', '#c9b78f', '#b08a78', '#9aa58c', '#cfcabd'];
function buildPlaces() {
  RL.mat.glow = new THREE.MeshBasicMaterial({ color: '#1c1a17' });
  for (const p of PLACES) {
    const g = new THREE.Group(),
      r = mulberry(p.x | 0);
    scene.add(g);
    if (p.kind === 'town') {
      for (let i = 0; i < p.n; i++) {
        const a = i * 2.4,
          q = 34 + i * 13;
        house(g, p.x + Math.cos(a) * q, p.y + Math.sin(a) * q, 20 + r() * 8, 26 + r() * 8, 13, 'house', SIDING[(r() * 6) | 0], r() * 3);
      }
      if (p.church) house(g, p.x, p.y, 20, 40, 18, 'church', '#e6e2d6', 0.3);
      for (let i = 0; i < Math.ceil(p.n / 3); i++)
        for (let n = 0; n < 12; n++) {
          const a = r() * 6.28,
            q = 50 + r() * (p.n * 11),
            x = p.x + Math.cos(a) * q,
            y = p.y + Math.sin(a) * q;
          if (SOLIDS.some(b => Math.hypot(b.x - x, b.y - y) < Math.max(b.w, b.d) + 24)) continue;
          wreck(g, x, y, r() * 6.28, r() < 0.4 ? 'pickup' : 'sedan');
          break;
        }
      fences(g, p, r);
    } else if (p.id === 'TOWER') {
      const o = lattice(46, 9, 6.4),
        h = hAt(p.x, p.y),
        pl = surf('plank', '#b0a290');
      part(o, slab(24, 1, 24), pl, 0, 46, 0);
      part(o, slab(15, 9, 15), surf('siding', '#cfc8b4'), 0, 51, 0);
      for (let k = 0; k < 4; k++) {
        const t = new THREE.Group();
        t.rotation.y = k * 1.571;
        o.add(t);
        part(t, new THREE.PlaneGeometry(12, 4.6), surf('window'), 0, 52, 7.65);
        part(t, slab(24, 0.4, 0.4), pl, 0, 50, 11.8);
        for (const x of [-11.6, -4, 4]) part(t, slab(0.4, 4, 0.4), pl, x, 48, 11.8);
      }
      const c = part(o, new THREE.ConeGeometry(15, 7, 4), surf('metal', '#8d6a58'), 0, 59, 0);
      c.rotation.y = 0.785;
      for (let i = 0; i < 22; i++) part(o, slab(4, 0.3, 1.2), pl, 13, 1 + i * 2.05, -11 + i * 1.05);
      weld(o);
      o.position.set(p.x, h - 0.5, p.y);
      g.add(o);
    } else if (p.kind === 'checkpoint') {
      house(g, p.x + 20, p.y + 26, 16, 16, 11, 'shed', null, 0);
      const o = new THREE.Group(),
        con = surf('rock', '#c9c4b8');
      beam(o, V3(-24, 5, 0), V3(20, 6.4, 0), 0.4, flat('#a5483a'), 8);
      part(o, slab(2, 7, 2), con, -24, 3, 0);
      for (const [x, z, t] of [
        [-30, 16, 0.2],
        [28, -16, -0.3],
        [-14, -22, 1.2],
      ]) {
        const q = part(o, slab(12, 4.4, 3), con, x, 2, z);
        q.rotation.y = t;
      }
      for (const [x, z] of [
        [8, 14],
        [11, 17],
      ])
        part(o, new THREE.CylinderGeometry(2.4, 2.4, 7, 16), surf('rust', '#8b5a45'), x, 3.4, z);
      weld(o);
      o.position.set(p.x, hAt(p.x, p.y), p.y);
      g.add(o);
    } else if (p.id === 'CONVOY') {
      for (let i = 0; i < 4; i++) wreck(g, p.x + i * 42 - 60, p.y + r() * 18, r() * 0.5 - 0.2, 'truck', '#6d7058');
      for (let i = 0; i < 7; i++) crate(g, p.x - 40 + r() * 100, p.y + 26 + r() * 16, 3.6 + r() * 2.4, r() * 3);
    } else if (p.kind !== 'peak') {
      const big = { SCHOOL: 60, STORE: 48, QUARRY: 30, SAWMILL: 46 }[p.id] || 28,
        kind =
          {
            SCHOOL: 'brick',
            STORE: 'brick',
            CLINIC: 'brick',
            GARAGE: 'bays',
            STATION: 'bays',
            SAWMILL: 'barn',
            QUARRY: 'shed',
            HAMSHACK: 'shed',
            ORCHARD: 'shed',
          }[p.id] || 'house',
        a = r() * 3;
      house(g, p.x, p.y, big * 0.6, big, 14, kind, kind === 'house' ? SIDING[0] : null, a);
      if (p.n > 1) house(g, p.x + 48, p.y + 20, 20, 34, 18, 'barn', p.id === 'FARM' ? '#a85a48' : null, 1);
      placeDetails(g, p, r);
      wreck(g, p.x - 40, p.y + 34, r() * 6, r() < 0.5 ? 'pickup' : 'sedan');
    }
  }
  roadside();
}
function crate(g, x, y, s, a) {
  const o = new THREE.Group();
  part(o, slab(s, s * 0.8, s, 8), surf('plank'), 0, s * 0.4, 0);
  sit(o, x, y, a);
  g.add(o);
}
function placeDetails(g, p, r) {
  const at = (x, y, a, f) => {
      const o = new THREE.Group();
      f(o);
      weld(o);
      sit(o, p.x + x, p.y + y, a);
      g.add(o);
      return o;
    },
    logs = (n, L) => o => {
      for (let i = 0; i < n; i++) {
        const row = i < n * 0.5 ? 0 : i < n * 0.85 ? 1 : 2,
          k = i - [0, Math.ceil(n * 0.5), Math.ceil(n * 0.85)][row];
        part(o, new THREE.CylinderGeometry(1.8, 1.8, L, 10), surf('bark', '#c9b79c'), 0, 1.7 + row * 3.1, k * 3.6 + row * 1.8).rotation.z = Math.PI / 2;
      }
    };
  if (p.id === 'SAWMILL') {
    at(-40, -34, 0.2, logs(13, 30));
    at(52, -34, 1.2, logs(11, 26));
    for (let i = 0; i < 3; i++)
      at(4 + i * 14, 40, 0.1, o => {
        for (let k = 0; k < 5; k++) part(o, slab(11, 1, 20, 9), surf('plank', '#c9b08c'), 0, 0.7 + k * 1.3, 0);
      });
  } else if (p.id === 'QUARRY')
    for (const [x, y, s] of [
      [60, 10, 22],
      [-54, -30, 17],
      [24, -58, 14],
    ])
      at(x, y, 0, o => {
        const q = part(o, new THREE.ConeGeometry(s, s * 0.62, 18, 3), surf('rock', '#a8a49a'), 0, s * 0.28, 0),
          a = q.geometry.attributes.position;
        for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * (0.92 + 0.16 * vn(i * 0.7, s)));
        q.geometry.computeVertexNormals();
      });
  else if (p.id === 'FARM') {
    at(76, 2, 0, o => {
      part(o, new THREE.CylinderGeometry(7, 7, 34, 20), surf('metal', '#c9c5ba'), 0, 16, 0);
      part(o, new THREE.SphereGeometry(7.1, 18, 8, 0, 6.3, 0, 1.57), surf('metal', '#a8a298'), 0, 33, 0);
    });
    solid(new THREE.Object3D(), p.x + 76, p.y + 2, 13, 13, 36, 0, 'hard');
    for (let i = 0; i < 6; i++)
      at(-46 + (i % 3) * 11, -40 - ((i / 3) | 0) * 9, i, o => {
        part(o, new THREE.CylinderGeometry(3.6, 3.6, 6, 16), surf('canvas', '#a8925c'), 0, 3.4, 0).rotation.x = Math.PI / 2;
      });
  } else if (p.id === 'HAMSHACK') {
    const o = lattice(48, 2.6, 0.8);
    for (let i = 0; i < 5; i++) part(o, slab(14 - i * 1.6, 0.3, 0.3), flat('#77756e'), 0, 47, -5 + i * 2.6);
    part(o, slab(0.3, 0.3, 13), flat('#77756e'), 0, 47, 0);
    weld(o);
    sit(o, p.x + 26, p.y - 14, 0.4);
    g.add(o);
  } else if (p.id === 'ORCHARD') for (let i = 0; i < 6; i++) crate(g, p.x + 26 + r() * 16, p.y - 10 + r() * 26, 4, r() * 3);
}
function fences(g, p, r) {
  // broken picket runs between the yards
  const o = new THREE.Group(),
    m = surf('plank', '#c9c2b4');
  for (let i = 0; i < p.n; i++) {
    const a = i * 2.4 + 1.1,
      q = 48 + i * 12,
      x0 = Math.cos(a) * q,
      z0 = Math.sin(a) * q,
      dx = -Math.sin(a),
      dz = Math.cos(a);
    for (let k = 0; k < 7; k++) {
      if (r() < 0.18) continue;
      const x = x0 + dx * k * 4,
        z = z0 + dz * k * 4;
      if (inWall(p.x + x, p.y + z, 4)) break;
      if (ROAD[pIdx(p.x + x, p.y + z)] && roadD(p.x + x, p.y + z) < 16) break;
      const h = hAt(p.x + x, p.y + z),
        h1 = hAt(p.x + x + dx * 4, p.y + z + dz * 4);
      part(o, slab(0.45, 4.6, 0.45), m, x, h + 2, z).rotation.z = (r() - 0.5) * 0.2;
      for (const y of [1.6, 3.4]) beam(o, V3(x, h + y, z), V3(x + dx * 4, h1 + y, z + dz * 4), 0.16, m, 4);
    }
  }
  weld(o);
  o.position.set(p.x, 0, p.y);
  g.add(o);
}
function roadside() {
  // bridges, power poles with sagging wires, and a few cars that never got home
  const g = new THREE.Group();
  scene.add(g);
  for (const b of BRIDGES) {
    const o = new THREE.Group(),
      con = surf('rock', '#b5b0a4'),
      st = surf('rust', '#8d8a80');
    part(o, slab(150, 3, 20), con, 0, 0, 0);
    for (const k of [-1, 1]) {
      part(o, slab(150, 1, 1), st, 0, 6, k * 9.4);
      part(o, slab(150, 0.7, 0.7), st, 0, 3.8, k * 9.4);
      for (let x = -72; x <= 72; x += 12) part(o, slab(1, 5.4, 1), st, x, 3.6, k * 9.4);
    }
    for (const x of [-36, 0, 36]) part(o, slab(5, 40, 16), con, x, -21, 0);
    weld(o);
    o.position.set(b.x, hAt(b.x - 90, b.y) + 3, b.y);
    g.add(o);
  }
  const pole = new THREE.Group(),
    wd = surf('bark', '#a89a86');
  part(pole, new THREE.CylinderGeometry(0.5, 0.7, 34, 7), wd, 0, 16, 0);
  part(pole, slab(11, 0.7, 0.7), wd, 0, 30, 0);
  for (const x of [-5, -1.8, 1.8, 5]) part(pole, new THREE.CylinderGeometry(0.25, 0.25, 1, 6), flat('#5d6a68'), x, 30.9, 0);
  weld(pole);
  const main = ROADS[0],
    ps = [];
  for (let i = 1; i < main.length - 1; i += 1) {
    const a = main[i - 1],
      b = main[i + 1],
      h = Math.atan2(b.x - a.x, b.y - a.y),
      x = main[i].x + Math.cos(h) * 19,
      y = main[i].y - Math.sin(h) * 19;
    if (riverD(x, y) < 70 || Math.abs(main[i].y - 4180) < 130 || inWall(x, y, 6)) {
      ps.push(null);
      continue;
    }
    ps.push({ x, y, h, z: hAt(x, y) });
  }
  const good = ps.filter(Boolean);
  for (const s of pole.children) {
    const m = new THREE.InstancedMesh(s.geometry, s.material, good.length),
      o = new THREE.Object3D();
    good.forEach((p, i) => {
      o.position.set(p.x, p.z, p.y);
      o.rotation.set((((i * 7) % 5) - 2) * 0.012, p.h, (((i * 13) % 5) - 2) * 0.015);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  const L = [];
  for (let i = 1; i < ps.length; i++) {
    const a = ps[i - 1],
      b = ps[i];
    if (!a || !b || i % 9 === 0) continue;
    for (const k of [-5, -1.8, 1.8, 5]) {
      let q = null;
      for (let n = 0; n <= 6; n++) {
        const t = n / 6,
          v = [
            lerp(a.x + Math.cos(a.h) * k, b.x + Math.cos(b.h) * k, t),
            lerp(a.z, b.z, t) + 31 - Math.sin(t * Math.PI) * 4.5,
            lerp(a.y - Math.sin(a.h) * k, b.y - Math.sin(b.h) * k, t),
          ];
        if (q) L.push(...q, ...v);
        q = v;
      }
    }
  }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
  RL.wires = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#2a2a28', transparent: true, opacity: 0.6 }));
  g.add(RL.wires);
  const r = mulberry(404);
  for (let i = 5; i < main.length - 3; i += 6 + ((r() * 5) | 0)) {
    const p = main[i],
      q = main[i + 1],
      h = Math.atan2(q.x - p.x, q.y - p.y),
      s = r() < 0.5 ? -1 : 1,
      x = p.x + Math.cos(h) * 11 * s,
      y = p.y - Math.sin(h) * 11 * s;
    if (riverD(x, y) > 70 && Math.abs(p.y - 4180) > 160 && !inWall(x, y, 24))
      wreck(g, x, y, h - Math.PI / 2 + (r() - 0.5) * 0.7, r() < 0.35 ? 'pickup' : 'sedan');
  }
}

function campBuild() {
  const S = RL.skins;
  const g = (campGrp.props = new THREE.Group()),
    mesh = (geo, mat, x, y, z, p = g) => {
      const o = new THREE.Mesh(geo, mat);
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      p.add(o);
      return o;
    },
    at = (x, z, r) => {
      const q = new THREE.Group();
      q.position.set(x, 0, z);
      q.rotation.y = r;
      g.add(q);
      return q;
    },
    C = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n),
    B = (w, h, d) => new THREE.BoxGeometry(w, h, d),
    T = tex;
  const plank = std({ map: T(S.plank, 1, 1), bumpMap: T(S.plank, 1, 1), bumpScale: 0.3 }, 'obj'),
    plankS = std({ map: T(S.plank, 0.5, 0.5), bumpMap: T(S.plank, 0.5, 0.5), bumpScale: 0.2, color: '#b9a88e' }, 'obj'),
    pole = std({ map: T(S.bark, 1, 1), bumpMap: T(S.bark, 1, 1), bumpScale: 0.3, color: '#c9b79c' }, 'obj'),
    canvas_ = c => std({ map: T(S.canvas, 1, 1), bumpMap: T(S.canvas, 1, 1), bumpScale: 0.25, color: c, side: THREE.DoubleSide }, 'obj2'),
    rust = c => std({ map: T(S.rust, 1, 1), color: c, roughness: 0.62, metalness: 0.15 }, 'obj'),
    dark = std({ color: '#1b1a19' }, 'flat'),
    black = std({ color: '#26272a', roughness: 0.5 }, 'flat'),
    stone = std({ map: T(S.rock, 1, 1), color: '#a8a49c' }, 'obj'),
    rope = std({ color: '#a89878' }, 'flat'),
    ember = new THREE.MeshBasicMaterial({ color: '#ff8a3a' });
  const piv = (x, z) => {
      const q = at(x, z, 0),
        i = new THREE.Group();
      i.position.set(-x, 0, -z);
      q.add(i);
      return i;
    },
    line = (x0, y0, z0, x1, y1, z1, p, w = 0.09, m = rope) => {
      const a = V3(x0, y0, z0),
        b = V3(x1, y1, z1),
        d = b.clone().sub(a),
        o = mesh(C(w, w, d.length(), 5), m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, p);
      o.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
      return o;
    };
  const dome = (x, z, r, col, R_ = 12.5, h = 9.8) => {
    // two crossing poles hold the cloth, which sags between them
    const t = at(x, z, r),
      nu = 64,
      nv = 18,
      P_ = [],
      U_ = [],
      I = [],
      rad = (a, f) => {
        const q = Math.abs(Math.cos(2 * a)),
          sq = 1 / Math.pow(Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5, 1 / 5);
        return R_ * lerp(1, sq, 0.62) * (1 - q * 0.07 * Math.sin(f * Math.PI)) * Math.pow(Math.cos((f * Math.PI) / 2), 0.72);
      };
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const a = (i / nu) * 6.2832,
          f = j / nv,
          q = rad(a, f),
          sag = 1 - Math.abs(Math.cos(2 * a)) * 0.05 * Math.sin(f * 3.14);
        P_.push(Math.cos(a) * q, Math.sin((f * Math.PI) / 2) * h * sag, Math.sin(a) * q);
        U_.push(i / nu, 1 - (1 - f) * 1);
      }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const k = j * (nu + 1) + i;
        I.push(k, k + nu + 1, k + 1, k + 1, k + nu + 1, k + nu + 2);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P_, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(U_, 2));
    geo.setIndex(I);
    geo.computeVertexNormals();
    const tx_ = T(S.dome, 1, 1);
    mesh(geo, std({ map: tx_, bumpMap: tx_, bumpScale: 0.3, color: col, side: THREE.DoubleSide, roughness: 0.8 }, 'obj2'), 0, 0, 0, t);
    const pm = std({ color: '#8f8b80', roughness: 0.5 }, 'flat');
    for (const a0 of [0.7854, 2.3562]) {
      const pts = [];
      for (let i = -12; i <= 12; i++) {
        const f = 1 - Math.abs(i) / 12,
          a = i < 0 ? a0 : a0 + Math.PI,
          q = rad(a, f) + 0.12;
        pts.push(V3(Math.cos(a) * q, Math.sin((f * Math.PI) / 2) * h + 0.16, Math.sin(a) * q));
      }
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.11, 6), pm, 0, 0, 0, t);
    }
    for (const a of [0.7854, 2.356, 3.927, 5.498]) {
      const q = rad(a, 0);
      line(Math.cos(a) * q * 0.82, h * 0.55, Math.sin(a) * q * 0.82, Math.cos(a) * (q + 5), 0, Math.sin(a) * (q + 5), t, 0.06);
    }
    return t;
  };
  dome(-36, 8, 0.4, '#7d4a42');
  dome(8, 44, 2.2, '#5f8580', 11.5, 9);
  dome(-20, -36, 3.7, '#a6a294', 12, 9.4);
  // the radio tent: army canvas on a ridge pole
  const rt = at(33, -14, 2.7),
    olive = canvas_('#6d7050'),
    side = canvas_('#626548'),
    slope = k => {
      const n = 16,
        P_ = [],
        U_ = [],
        I = [];
      for (let j = 0; j <= 8; j++)
        for (let i = 0; i <= n; i++) {
          const u = i / n,
            v = j / 8,
            sag = Math.sin(u * 3.14) * 0.7 + Math.sin(v * 3.14) * 0.8 + Math.sin(u * 25) * 0.1 * v;
          P_.push((u - 0.5) * 31, 21.5 - v * 10.5 - sag, k * v * 13.8);
          U_.push(u, 1 - v);
        }
      for (let j = 0; j < 8; j++)
        for (let i = 0; i < n; i++) {
          const q = j * (n + 1) + i;
          k > 0 ? I.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2) : I.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1);
        }
      const e = new THREE.BufferGeometry();
      e.setAttribute('position', new THREE.Float32BufferAttribute(P_, 3));
      e.setAttribute('uv', new THREE.Float32BufferAttribute(U_, 2));
      e.setIndex(I);
      e.computeVertexNormals();
      return e;
    };
  for (const k of [-1, 1]) mesh(slope(k), olive, 0, 0, 0, rt);
  mesh(B(28, 11.4, 0.3), side, 0, 5.7, -12.4, rt);
  for (const k of [-1, 1]) {
    mesh(B(8.6, 11.4, 0.3), side, k * 9.7, 5.7, 12.4, rt);
    const e = new THREE.Shape();
    e.moveTo(-12.4, 0);
    e.lineTo(12.4, 0);
    e.lineTo(12.4, 11.4);
    e.lineTo(0, 21);
    e.lineTo(-12.4, 11.4);
    const o = mesh(new THREE.ShapeGeometry(e), side, k * 14, 0, 0, rt),
      uv = o.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 25 + 0.5, uv.getY(i) / 21);
    o.rotation.y = Math.PI / 2;
    mesh(C(0.35, 0.4, 21.5, 7), pole, k * 14.6, 10.7, 0, rt);
    for (const q of [-1, 1]) line(k * 15, 11, q * 13.8, k * 18, 0, q * 21, rt);
  }
  mesh(B(11, 11, 0.2), dark, 0, 5.5, 11.6, rt);
  line(-17, 21.6, 0, 17, 21.6, 0, rt, 0.3, pole);
  // table, chairs, crates, drums, fuel cans
  const tb = at(9, 12, 0.5);
  mesh(rbox(11, 0.5, 5.5, 0.12), plank, 0, 4.3, 0, tb);
  for (const [a, b] of [
    [-4.8, -2.2],
    [4.8, -2.2],
    [-4.8, 2.2],
    [4.8, 2.2],
  ])
    mesh(B(0.45, 4.2, 0.45), plankS, a, 2.1, b, tb);
  mesh(rbox(2.2, 1.4, 1.5, 0.15), rust('#7d8668'), 3, 5.3, 0.3, tb);
  mesh(C(0.42, 0.38, 1), std({ color: '#a9b4b8', roughness: 0.4 }, 'flat'), -1, 5.05, -1, tb);
  mesh(B(3.6, 0.04, 2.6), std({ color: '#d8cfb4' }, 'flat'), -2.6, 4.6, 0.6, tb).rotation.y = 0.2;
  for (const [x, z, r] of [
    [-9, 6, 2.1],
    [-4, -10, 0.1],
    [8, -7, -0.8],
  ]) {
    const q = at(x, z, r),
      cl = canvas_(x < -5 ? '#50605c' : '#5c5a44');
    mesh(B(4, 0.16, 3.4), cl, 0, 2.7, 0, q);
    const bk = mesh(B(4, 3.2, 0.16), cl, 0, 4.4, -1.9, q);
    bk.rotation.x = -0.2;
    for (const k of [-1, 1]) {
      line(k * 2, 0, 1.6, k * 2, 3.9, -1.7, q, 0.14, black);
      line(k * 2, 0, -1.8, k * 2, 3.8, 1.6, q, 0.14, black);
      line(k * 2, 2.6, -1.6, k * 2, 6, -2.3, q, 0.14, black);
      line(k * 2, 3.9, -1.8, k * 2, 3.8, 1.7, q, 0.18, black);
    }
  }
  for (const [x, z, s, r, y] of [
    [16, -36, 6.4, 0.3, 0],
    [22.6, -38, 5, 0.9, 0],
    [16.4, -36, 4.6, 0.7, 5.2],
    [10, -40, 4, 0.1, 0],
  ]) {
    const q = at(x, z, r);
    mesh(rbox(s, s * 0.8, s, 0.08), plank, 0, y + s * 0.4, 0, q);
    for (const a of [-1, 1]) for (const b of [-1, 1]) mesh(B(0.5, s * 0.82, 0.5), plankS, a * s * 0.48, y + s * 0.4, b * s * 0.48, q);
  }
  for (const [x, z, c] of [
    [27, 31, '#8b5a45'],
    [33, 33, '#5d7070'],
    [29.6, 37, '#7a7a66'],
  ]) {
    const q = at(x, z, x);
    mesh(C(2.6, 2.6, 7.8, 24), rust(c), 0, 3.9, 0, q);
    for (const y of [0.2, 2.7, 5.2, 7.7]) {
      const e = mesh(new THREE.TorusGeometry(2.62, 0.13, 6, 24), rust(c), 0, y, 0, q);
      e.rotation.x = Math.PI / 2;
    }
  }
  for (const [x, z, c] of [
    [22, 28, '#7a3a2e'],
    [24.6, 26.5, '#5a6148'],
  ]) {
    const q = at(x, z, 0.6);
    mesh(rbox(2.5, 3.6, 1.3, 0.25), rust(c), 0, 1.8, 0, q);
    mesh(B(1.4, 0.3, 0.3), rust(c), 0, 4.1, 0, q);
  }
  const wp = piv(-48, -8),
    fp = piv(0, 0),
    cl = piv(-33, 34);
  for (let i = 0; i < 24; i++) {
    const row = i < 9 ? 0 : i < 17 ? 1 : 2,
      n = i - [0, 9, 17][row];
    const o = mesh(C(0.95, 0.95, 10 + ((i * 7) % 5) * 0.3, 9), pole, -56 + n * 1.95 + row, 0.9 + row * 1.65, -8 + ((i * 13) % 7) * 0.12, wp);
    o.rotation.x = Math.PI / 2;
  }
  // fire pit
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * 6.283,
      o = mesh(rockGeo(20 + i), stone, Math.cos(a) * 3.9, 0.5, Math.sin(a) * 3.9, fp);
    o.scale.setScalar(0.85 + ((i * 5) % 4) * 0.12);
    o.rotation.y = i;
  }
  const ash = mesh(new THREE.CircleGeometry(3.6, 24), std({ color: '#3a3532' }, 'flat'), 0, 0.3, 0, fp);
  ash.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    line(Math.cos(a) * 2.7, 0.5, Math.sin(a) * 2.7, -Math.cos(a) * 0.4, 2.6, -Math.sin(a) * 0.4, fp, 0.36, i % 2 ? dark : pole);
  }
  RL.fire = [];
  for (let i = 0; i < 9; i++) {
    const o = mesh(
      new THREE.ConeGeometry(0.55, 2.6, 7),
      new THREE.MeshBasicMaterial({ color: i % 3 ? '#ff8a2e' : '#ffd070', transparent: true, opacity: 0.8, depthWrite: false }),
      Math.cos(i * 2.4) * 0.3 * Math.sqrt(i),
      1.6,
      Math.sin(i * 2.4) * 0.3 * Math.sqrt(i),
      fp,
    );
    o.castShadow = false;
    RL.fire.push(o);
  }
  mesh(C(1.2, 0.9, 0.3), ember, 0, 0.5, 0, fp).castShadow = false;
  for (const [x, z, r] of [
    [-1, 11, 0.1],
    [-12, -3, 1.4],
  ]) {
    const o = mesh(C(1.25, 1.35, 9.5, 14), pole, 0, 1.2, 0, at(x, z, 0));
    o.rotation.set(Math.PI / 2, 0, r + 1.4);
  }
  // clothes line and a tarp lean-to over the stores
  line(-46, 0, 30, -46, 13, 30, cl, 0.35, pole);
  line(-20, 0, 38, -20, 13, 38, cl, 0.35, pole);
  line(-46, 12.6, 30, -20, 12.6, 38, cl, 0.08);
  [
    ['#6b7580', 3],
    ['#8a6b58', 8.5],
    ['#8d8b7c', 14],
    ['#59664f', 19.5],
  ].forEach(([c, d]) => {
    const o = mesh(new THREE.PlaneGeometry(4, 5, 6, 6), canvas_(c), -46 + d * 0.956 + 2, 10, 30 + d * 0.294 + 0.6, cl),
      a = o.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) a.setZ(i, (Math.sin(a.getX(i) * 2.2) * 0.22 * (2.5 - a.getY(i))) / 4);
    o.geometry.computeVertexNormals();
    o.rotation.y = -0.3;
  });
  const tp = at(17, -38, 0.35),
    tg = new THREE.PlaneGeometry(24, 18, 14, 10),
    ta = tg.attributes.position;
  for (let i = 0; i < ta.count; i++) {
    const x = ta.getX(i) / 12,
      y = ta.getY(i) / 9;
    ta.setZ(i, -(1 - x * x) * (1 - y * y) * 2.4 + Math.sin(x * 9 + y * 4) * 0.16);
  }
  tg.rotateX(-Math.PI / 2);
  tg.computeVertexNormals();
  const tarp = mesh(tg, canvas_('#4d6a78'), 0, 13.5, 0, tp);
  tarp.rotation.x = 0.22;
  for (const [x, z, h] of [
    [-12, -8.8, 15.4],
    [12, -8.8, 15.4],
    [-12, 8.8, 11.5],
    [12, 8.8, 11.5],
  ])
    line(x, 0, z, x, h, z, tp, 0.3, pole);
  // the wire's mast: a tall trimmed trunk, or a lashed tower once it is raised
  RL.pole = at(46, 14, 0);
  line(0, 0, 0, 0, 27, 0, RL.pole, 0.5, pole);
  for (const a of [0.4, 2.5, 4.6]) line(0, 24, 0, Math.cos(a) * 12, 0, Math.sin(a) * 12, RL.pole, 0.06);
  line(0, 26.6, 0, -13, 21, -26, RL.pole, 0.06, black);
  const tw = (RL.tower = at(46, 14, 0.3)),
    K = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ],
    half = y => 5 - y * 0.082;
  for (let i = 0; i < 4; i++) {
    const [a, b] = K[i],
      [c, d] = K[(i + 1) % 4];
    line(a * half(0), 0, b * half(0), a * half(48), 48, b * half(48), tw, 0.45, pole);
    for (let y = 2; y < 44; y += 10) {
      const p = half(y),
        q = half(y + 10);
      line(a * p, y, b * p, c * q, y + 10, d * q, tw, 0.24, plankS);
      line(a * q, y + 10, b * q, c * q, y + 10, d * q, tw, 0.28, plankS);
    }
  }
  line(-7, 49, 0, 7, 49, 0, tw, 0.25, black);
  line(0, 47, 0, 0, 57, 0, tw, 0.25, black);
  const tk = vehicle('pickup', '#a3b0a8', 'junk'); // your own, and old before the war
  tk.position.set(-58, -0.5, 36);
  tk.scale.setScalar(CAR_LIFE / 0.8); // the camp is drawn at 0.8 when on foot
  tk.rotation.y = 2.45;
  g.add(tk);
  for (const o of RL.fire) o.userData.live = true;
  for (const o of g.children) weld(o);
  campGrp.add(g);
}
let campKey = '';
function campUpdate(c) {
  // sets each thing at camp on the slope under it
  RL.tower.visible = c.mast;
  RL.pole.visible = !c.mast;
  const key = Math.round(c.x) + ',' + Math.round(c.y);
  if (key === campKey) return;
  campKey = key;
  for (const o of campGrp.props.children) {
    const x = c.x + o.position.x,
      y = c.y + o.position.z,
      u = o.userData;
    u.r ??= o.rotation.y;
    u.y ??= o.position.y;
    const lift = u.y - hAt(c.x, c.y),
      h = hAt(x, y);
    if (o === RL.pole || o === RL.tower) {
      o.position.y = lift + h;
      continue;
    }
    const px = o.position.x,
      pz = o.position.z;
    sit(o, x, y, u.r);
    o.position.set(px, lift + h, pz);
  }
}
