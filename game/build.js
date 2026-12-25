// How things people made are built: surfaces, vehicles, the enemy's listening posts, and the camp. places.js puts up the rest.
// Buildings and wrecks also go in SOLIDS, so they stop people and bullets.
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
// the less common ones, as [length, width, height, state] in metres. Without their models an army truck's shape stands in
const FLEET = {
  bus: [10.7, 2.4, 3.1, ''],
  van: [5.8, 2, 2.1, ''],
  semi: [7.6, 2.5, 3.6, ''],
  boxtrailer: [12.3, 2.5, 4, ''],
  tractor: [3.5, 2, 1.8, ''],
  atv: [2, 1.15, 1.1, 'kept'],
  untruck: [7.4, 2.45, 3.1, 'kept'],
  apc: [6.8, 2.5, 2.5, 'kept'],
};
function vehicle(kind, color, state = FLEET[kind] ? FLEET[kind][3] : kind === 'truck' ? 'kept' : '') {
  return lateModel(
    kind + state,
    m => {
      const { g } = m.tinted(CAR_TINT[kind + color] ?? CAR_TINT[color]);
      g.scale.setScalar(5.25);
      return g;
    },
    () => (FLEET[kind] ? drawnFleet(kind) : drawnVehicle(kind, color)),
  );
}
function drawnFleet(kind) {
  const o = drawnVehicle('truck', { bus: '#b98a2c', tractor: '#7d2e24', semi: '#2f4a5c', atv: '#4a5a3a' }[kind] || '#b9bab4');
  o.scale.set((FLEET[kind][0] * 5.25) / 36, FLEET[kind][2] / 3, FLEET[kind][1] / 2.2);
  return new THREE.Group().add(o);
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
    paint = kind === 'f150' ? flat('#1f4e8c') : surf('rust', color),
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
// Tells hands.js about a vehicle that has just been stood somewhere, so that people can drive it, wreck it or blow it up
function addCar(o, kind, color, state) {
  const wall = SOLIDS[SOLIDS.length - 1],
    { x, y, r } = wall;
  CARS.push({ key: Math.round(x) + ',' + Math.round(y), kind, color, state, x, y, r, o, wall });
}
function wreck(g, x, y, ry, kind = 'sedan', color, state) {
  // left where it stopped, tilted with the ground
  if (riverD(x, y) < RIVER_W + 12) return;
  const n = Math.abs(Math.round(x * 7 + y * 13)) % 10;
  state ??= kind === 'truck' ? 'hit' : n < 4 ? 'kept' : n < 9 ? '' : 'junk'; // the war ended eight months ago: few have rusted through
  color = color || RUSTY[Math.abs(Math.round(x + y)) % 6];
  const o = vehicle(kind, color, state);
  sit(o, x, y, ry);
  g.add(o);
  solid(o, x, y, kind === 'truck' ? 36 : 29, 10.6, 10, ry, 'car');
  addCar(o, kind, color, state);
  return o;
}
// is there room for all of one of the less common vehicles?
function fits(x, y, ry, kind) {
  const [l, w] = FLEET[kind].map(m => m * 5.25);
  return [-0.5, 0, 0.5].every(k => {
    const u = x + Math.cos(ry) * k * l,
      v = y - Math.sin(ry) * k * l;
    return riverD(u, v) > RIVER_W + 8 && !onBuilt(u, v, w / 2) && !inWall(u, v, w / 2);
  });
}
function stand(g, x, y, ry, kind) {
  const [l, w, h] = FLEET[kind].map(m => m * 5.25),
    o = vehicle(kind);
  sit(o, x, y, ry);
  g.add(o);
  solid(o, x, y, l, w, h, ry, 'car');
  addCar(o, kind, undefined, FLEET[kind][3]);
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
// An enemy listening post. The model and the drawn one have their sandbags where BAGS in data.js says
const postSite = () => lateModel('listenpost', () => building('listenpost', { lights: 1 }), drawnPost);
function drawnPost() {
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
const repSite = () => lateModel('repeaterbox', () => building('repeaterbox', { lights: 1 }), drawnRepeater);
function drawnRepeater() {
  const o = new THREE.Group(),
    blk = flat('#232426');
  beam(o, V3(0, 0, 0), V3(0, 28, 0), 0.3, surf('bark'));
  part(o, slab(0.2, 8, 0.2), blk, 0, 31, 0);
  part(o, rbox(4, 5, 2.4, 0.2), surf('rust', '#77805c'), 0, 5, 1.6);
  for (const a of [0.4, 2.5, 4.6]) beam(o, V3(0, 24, 0), V3(Math.cos(a) * 12, 0, Math.sin(a) * 12), 0.06, blk, 3);
  weld(o);
  return o;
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
  // what is only there when they live in tents. The rest stands in the yard of the cabin as well
  const rough = o => {
    o.userData.rough = true;
    return o;
  };
  rough(dome(-36, 8, 0.4, '#7d4a42'));
  rough(dome(8, 44, 2.2, '#5f8580', 11.5, 9));
  rough(dome(-20, -36, 3.7, '#a6a294', 12, 9.4));
  // the radio tent: army canvas on a ridge pole
  const rt = rough(at(33, -14, 2.7)),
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
    const q = rough(at(x, z, r));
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
  const tp = rough(at(17, -38, 0.35)),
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
  g.add(rough(tk));
  for (const o of RL.fire) o.userData.live = true;
  for (const o of g.children) weld(o);
  campGrp.add(g);
}
let campKey = '';
function campUpdate(c) {
  // sets each thing at camp on the slope under it
  RL.tower.visible = c.mast;
  RL.pole.visible = !c.mast;
  const home = atCabin(),
    key = Math.round(c.x) + ',' + Math.round(c.y) + home;
  if (key === campKey) return;
  campKey = key;
  for (const o of campGrp.props.children) {
    const x = c.x + o.position.x,
      y = c.y + o.position.z,
      u = o.userData;
    if (o !== RL.pole && o !== RL.tower) o.visible = !(home && u.rough);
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
