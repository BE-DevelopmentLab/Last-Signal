// The weapons in people's hands, built here from real measurements: metres, z along the barrel from the shoulder, y up from the middle of the bore, and x to
// the left of whoever holds it. The hands are where art/blender/people.py puts them: on the grip at z 0.33 and under the barrel at z 0.54, or for the hunting
// rifle and the shotgun on the wrist of the stock at 0.26. Each weapon is one shape, so it costs one draw. GUN_AT is where its bore sits on the body.
const GUN_AT = { pistol: [-0.02, 1.43], dshk: [-0.02, 1.4], m2: [-0.02, 1.4] },
  // surfaces: 0 dull black steel, 1 plastic, 2 wood, 3 bright metal, 4 glass, 5 rubber and canvas
  GC = {
    steel: ['#424448', 0],
    grey: ['#585a5e', 0],
    poly: ['#36383c', 1],
    tan: ['#8a7757', 1],
    olive: ['#4d4d38', 1],
    wood: ['#6b452b', 2],
    walnut: ['#573824', 2],
    brass: ['#b38a3e', 3],
    bright: ['#8f9192', 3],
    glass: ['#232c3a', 4],
    rubber: ['#1b1b1b', 5],
    cloth: ['#5a583f', 5],
    dark: ['#0d0d0e', 5],
  };
class GunShape {
  constructor() {
    this.P = [];
    this.N = [];
    this.C = [];
    this.K = [];
  }
  add(g, col, wear) {
    // wear(normal): how much an edge has rubbed bright
    const q = g.index ? g.toNonIndexed() : g,
      p = q.attributes.position,
      n = q.attributes.normal,
      c = new THREE.Color(GC[col][0]),
      kind = GC[col][1];
    for (let i = 0; i < p.count; i++) {
      this.P.push(p.getX(i), p.getY(i), p.getZ(i));
      this.N.push(n.getX(i), n.getY(i), n.getZ(i));
      this.C.push(c.r, c.g, c.b);
      this.K.push(kind, wear ? wear(n.getX(i), n.getY(i), n.getZ(i)) : 0);
    }
    return this;
  }
  // a flat piece cut to an outline of [z, y] and so thick to each side, with its edges broken
  cut(L, half, col, { x = 0, bev = 0.0022, hole = null, seg = 1 } = {}) {
    const S_ = new THREE.Shape(L.map(q => new THREE.Vector2(...q)));
    if (hole) S_.holes.push(new THREE.Path(hole.map(q => new THREE.Vector2(...q))));
    const b = Math.min(bev, half * 0.6),
      g = new THREE.ExtrudeGeometry(S_, {
        depth: 2 * (half - b),
        bevelEnabled: b > 0,
        bevelThickness: b,
        bevelSize: b,
        bevelOffset: -b,
        bevelSegments: seg,
        curveSegments: 6,
      });
    g.translate(0, 0, b - half);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(FXZ, FXY, new THREE.Vector3(-1, 0, 0)));
    g.translate(x, 0, 0);
    return this.add(g, col, nx => (Math.abs(nx) > 0.2 && Math.abs(nx) < 0.97 ? 1 : 0));
  }
  box(z0, z1, y0, y1, half, col, o = {}) {
    return this.cut(
      [
        [z0, y0],
        [z1, y0],
        [z1, y1],
        [z0, y1],
      ],
      half,
      col,
      { bev: 0.0014, ...o },
    );
  }
  // a small plain block, for things too small to have worn edges
  bit(z0, z1, y0, y1, x0, x1, col) {
    return this.add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), col);
  }
  tube(z0, z1, r, col, { y = 0, x = 0, r2 = r, seg = 14, open = false } = {}) {
    const g = new THREE.CylinderGeometry(r2, r, z1 - z0, seg, 1, open).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);
    return this.add(g, col, (a, b, c) => (Math.abs(c) > 0.9 ? 0.35 : 0));
  }
  // a round thing turned about the bore: [z, radius]
  turned(L, col, { y = 0, x = 0, seg = 18 } = {}) {
    const g = new THREE.LatheGeometry(
      L.map(q => new THREE.Vector2(q[1], q[0])),
      seg,
    )
      .rotateX(Math.PI / 2)
      .scale(1, 1, 1);
    g.translate(x, y, 0);
    return this.add(g, col);
  }
  // a rod between two places, each [x, y, z]
  rod(a, b, r, col, seg = 7, r2 = r) {
    const A = new THREE.Vector3(...a),
      d = new THREE.Vector3(...b).sub(A),
      l = d.length(),
      g = new THREE.CylinderGeometry(r2, r, l, seg).translate(0, l / 2, 0);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(FXY, d.normalize()))).translate(...a);
    return this.add(g, col);
  }
  pin(z, y, r, half, col = 'grey') {
    return this.rod([-half, y, z], [half, y, z], r, col, 9);
  }
  ball(x, y, z, r, col) {
    return this.add(new THREE.SphereGeometry(r, 10, 8).translate(x, y, z), col);
  }
  // a toothed rail along the top (or another side) to mount things on
  rail(z0, z1, y, col, half = 0.0105) {
    this.bit(z0, z1, y, y + 0.0035, -half * 0.75, half * 0.75, col);
    for (let z = z0; z < z1 - 0.004; z += 0.01) this.bit(z, z + 0.0052, y + 0.0035, y + 0.0075, -half, half, col);
    return this;
  }
  // a magazine: rounds stacked along a curve. bend: how far it swings forward
  mag(z, y, wide, long, bend, half, col, { ribs = 3, lean = 0.05 } = {}) {
    const n = 7,
      F_ = [],
      B_ = [];
    let a = lean,
      p = [z, y];
    for (let i = 0; i <= n; i++) {
      F_.push([p[0] + (Math.cos(a) * wide) / 2, p[1] + (Math.sin(a) * wide) / 2]);
      B_.unshift([p[0] - (Math.cos(a) * wide) / 2, p[1] - (Math.sin(a) * wide) / 2]);
      p = [p[0] + (Math.sin(a) * long) / n, p[1] - (Math.cos(a) * long) / n];
      a += bend / n;
    }
    this.cut([...F_, ...B_], half, col, { bev: 0.002 });
    // pressed ribs along its sides, and the plate at the bottom
    for (let k = 0; k < ribs; k++) {
      const u = (k + 1) / (ribs + 1),
        L = [];
      for (let i = 1; i < n; i++) L.push([lerp(F_[i][0], B_[n - i][0], u), lerp(F_[i][1], B_[n - i][1], u)]);
      for (const x of [-half, half]) for (let i = 0; i < L.length - 1; i++) this.rod([x, L[i][1], L[i][0]], [x, L[i + 1][1], L[i + 1][0]], 0.0016, col, 5);
    }
    const f = F_[n],
      b = B_[0],
      d = [f[0] - b[0], f[1] - b[1]],
      t = 0.006;
    return this.cut(
      [
        [f[0] + d[0] * 0.05, f[1] + d[1] * 0.05],
        [f[0] + d[0] * 0.05 + (d[1] / wide) * t, f[1] + d[1] * 0.05 - (d[0] / wide) * t],
        [b[0] - d[0] * 0.05 + (d[1] / wide) * t, b[1] - d[1] * 0.05 - (d[0] / wide) * t],
        [b[0] - d[0] * 0.05, b[1] - d[1] * 0.05],
      ].reverse(),
      half + 0.0015,
      col,
    );
  }
  trigger(z, y, long = 0.05, col = 'steel') {
    const L = [
      [z - long / 2, y],
      [z - long / 2 + 0.006, y - 0.025],
      [z + long / 2 - 0.008, y - 0.026],
      [z + long / 2, y],
    ];
    for (let i = 0; i < 3; i++) this.rod([0, L[i][1], L[i][0]], [0, L[i + 1][1], L[i + 1][0]], 0.0026, col, 6);
    this.rod([0, y + 0.002, z - 0.003], [0, y - 0.011, z + 0.001], 0.0022, 'bright', 6);
    return this.rod([0, y - 0.011, z + 0.001], [0, y - 0.019, z + 0.006], 0.0018, 'bright', 6);
  }
  // back: the end at the eye. bell: how wide the front lens is
  scope(back, front, y, { bell = 0.0165, r = 0.0137, eye = 0.0205, rings = [0.36, 0.45], foot = 0.03, tall = 1 } = {}) {
    const wide = bell > r + 0.004;
    this.turned(
      [
        [back, eye * 0.8],
        [back + 0.001, eye],
        [back + 0.03, eye],
        [back + 0.034, eye * 1.05],
        [back + 0.046, eye * 1.05],
        [back + 0.05, eye * 0.95],
        [back + 0.075, r],
        [front - (wide ? 0.095 : 0.02), r],
        [front - (wide ? 0.05 : 0.018), bell],
        [front - 0.001, bell],
        [front, bell * 0.86],
        [front - 0.012, bell * 0.84],
      ],
      'steel',
      { y, seg: 20 },
    );
    this.add(new THREE.CircleGeometry(eye * 0.8, 18).rotateY(Math.PI).translate(0, y, back + 0.002), 'glass');
    this.add(new THREE.CircleGeometry(bell * 0.86, 18).translate(0, y, front - 0.01), 'glass');
    // the knobs that move the reticle, with their ridges
    const z = (rings[0] + rings[1]) / 2;
    this.box(z - 0.016, z + 0.016, y - r * 1.05, y + r * 1.05, r * 1.1, 'steel');
    for (const [a, b] of [
      [
        [0, y + r, z],
        [0, y + r + 0.014 * tall, z],
      ],
      [
        [-r, y, z],
        [-r - 0.013 * tall, y, z],
      ],
    ]) {
      this.rod(a, b, 0.0092, 'grey', 16);
      for (let i = 0; i < 2; i++) {
        const u = 0.45 + i * 0.35,
          at = a.map((v, k) => lerp(v, b[k], u)),
          to = a.map((v, k) => lerp(v, b[k], u + 0.12));
        this.rod(at, to, 0.0099, 'steel', 16);
      }
    }
    for (const q of rings) {
      this.tube(q - 0.008, q + 0.008, r + 0.0032, 'steel', { y, seg: 16 });
      this.box(q - 0.008, q + 0.008, foot, y - r * 0.5, 0.0088, 'steel');
      for (const s of [-1, 1]) this.pin(q, y, 0.0024, r + 0.0062, 'grey');
    }
    return this;
  }
  bipod(z, y, long, col = 'steel') {
    this.box(z - 0.012, z + 0.012, y - 0.012, y + 0.004, 0.014, col);
    for (const s of [-1, 1]) {
      this.rod([s * 0.011, y - 0.006, z], [s * 0.021, y - 0.016, z - long * 0.62], 0.0058, col, 8);
      this.rod([s * 0.021, y - 0.016, z - long * 0.62], [s * 0.026, y - 0.02, z - long], 0.0042, col, 8);
      this.box(z - long - 0.012, z - long + 0.006, y - 0.027, y - 0.014, 0.005, col, { x: s * 0.026 });
    }
    return this;
  }
  build(z) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('gunK', new THREE.Float32BufferAttribute(this.K, 2));
    g.computeBoundingSphere();
    g.muzzle = z;
    return g;
  }
}
// ---- The parts that several share ----
const arGrip = (q, col) => {
  q.cut(
    [
      [0.312, -0.024],
      [0.35, -0.024],
      [0.345, -0.05],
      [0.336, -0.062],
      [0.334, -0.08],
      [0.318, -0.128],
      [0.279, -0.12],
      [0.297, -0.07],
      [0.292, -0.042],
      [0.296, -0.03],
    ],
    0.0142,
    col,
    { bev: 0.005, seg: 2 },
  );
  for (let i = 0; i < 5; i++) q.bit(0.299 - i * 0.003, 0.327 - i * 0.003, -0.075 - i * 0.009, -0.0725 - i * 0.009, -0.0148, 0.0148, 'rubber');
};
const arStock = (q, col) => {
  q.tube(0.1, 0.3, 0.0145, 'steel', { y: -0.004 });
  for (let i = 0; i < 4; i++) q.bit(0.232 + i * 0.013, 0.238 + i * 0.013, -0.0205, -0.017, -0.003, 0.003, 'dark');
  q.cut(
    [
      [0.068, 0.02],
      [0.165, 0.018],
      [0.215, 0.012],
      [0.225, -0.004],
      [0.222, -0.024],
      [0.165, -0.034],
      [0.112, -0.096],
      [0.07, -0.106],
    ],
    0.0185,
    col,
    {
      bev: 0.005,
      seg: 2,
      hole: [
        [0.092, -0.03],
        [0.092, -0.074],
        [0.104, -0.074],
        [0.136, -0.036],
      ],
    },
  );
  q.cut(
    [
      [0.06, 0.018],
      [0.069, 0.02],
      [0.071, -0.106],
      [0.063, -0.103],
    ],
    0.0175,
    'rubber',
    { bev: 0.003 },
  );
  q.bit(0.155, 0.185, -0.042, -0.034, -0.004, 0.004, 'steel');
};
const arBody = (q, col, { well = 0.468, low = -0.058, top = 0.0265 } = {}) => {
  // the lower half, with the well for the magazine
  q.cut(
    [
      [0.288, -0.004],
      [well + 0.006, -0.004],
      [well + 0.006, -0.03],
      [well + 0.004, low],
      [well - 0.066, low + 0.004],
      [well - 0.074, -0.03],
      [0.302, -0.03],
      [0.288, -0.018],
    ],
    0.0152,
    col,
  );
  q.box(0.284, well + 0.008, -0.005, top, 0.0165, col, { bev: 0.005, seg: 2 });
  // right side: the port the empty cases leave by, its open cover, the ridge that turns them, the forward assist
  q.bit(0.385, 0.445, 0.0015, 0.0165, -0.0172, -0.016, 'dark');
  q.bit(0.392, 0.438, 0.004, 0.0135, -0.0175, -0.0165, 'bright');
  q.bit(0.387, 0.443, -0.007, 0.0005, -0.0192, -0.016, 'steel');
  q.cut(
    [
      [0.362, 0.004],
      [0.38, 0.002],
      [0.38, 0.016],
    ],
    0.0032,
    col,
    { x: -0.0185, bev: 0.001 },
  );
  q.rod([-0.013, 0.012, 0.34], [-0.0245, 0.014, 0.326], 0.0058, 'steel', 10);
  // the charging handle, controls and pins
  q.bit(0.272, 0.288, top - 0.004, top + 0.003, -0.019, 0.019, 'steel');
  for (const [z, y] of [
    [0.302, -0.013],
    [well - 0.004, -0.013],
    [0.345, -0.018],
    [0.366, -0.02],
  ])
    q.pin(z, y, 0.0032, 0.0166);
  q.rod([0.0155, -0.016, 0.327], [0.0195, -0.012, 0.314], 0.003, 'steel', 6);
  q.bit(well - 0.09, well - 0.076, -0.024, -0.004, 0.0145, 0.0185, 'steel');
  q.pin(well - 0.08, -0.025, 0.0045, 0.0172, 'steel');
  q.trigger(0.365, -0.03, 0.056);
};
const guard = (q, z0, z1, r, col, y = 0) => {
  // a round-shouldered handguard with openings that show the barrel in the dark
  q.tube(z0, z1, r, col, { y, seg: 8 });
  for (let z = z0 + 0.018; z < z1 - 0.03; z += 0.042)
    for (const a of [0, Math.PI, 0.785, 2.356, -0.785, -2.356]) {
      const c = new THREE.BoxGeometry(0.0016, 0.0068, 0.03)
        .translate(r * 0.962, 0, 0)
        .rotateZ(a)
        .translate(0, y, z + 0.014);
      q.add(c, 'dark');
    }
};
const brake = (q, z0, z1, r, y = 0, col = 'steel') => {
  q.tube(z0, z1, r, col, { y, seg: 14 });
  const n = 3,
    w = (z1 - z0) / (n * 2 + 1.5);
  for (let i = 0; i < n; i++)
    for (const s of [-1, 1])
      q.bit(z0 + w * (1.4 + i * 2), z0 + w * (2.4 + i * 2), y - r * 0.55, y + r * 0.55, s > 0 ? r * 0.8 : -r * 1.03, s > 0 ? r * 1.03 : -r * 0.8, 'dark');
  q.add(new THREE.CircleGeometry(r * 0.55, 12).translate(0, y, z1 + 0.0004), 'dark');
};
const bore = (q, z, r, y = 0) => q.add(new THREE.CircleGeometry(r, 12).translate(0, y, z + 0.0004), 'dark');
const akBody = (q, wood, { heavy = false } = {}) => {
  // a stamped receiver under a ribbed cover, the long lever of the safety, and the bolt handle
  const w = heavy ? 0.0185 : 0.0168;
  q.box(0.268, 0.482, -0.033, 0.014, w, 'steel');
  q.cut(
    [
      [0.268, 0.012],
      [0.452, 0.012],
      [0.452, 0.028],
      [0.285, 0.032],
      [0.268, 0.024],
    ],
    0.0155,
    'steel',
    { bev: 0.007, seg: 3 },
  );
  for (let i = 0; i < 5; i++) q.cut([[0.31 + i * 0.022, 0.014], [0.316 + i * 0.022, 0.014], [0.316 + i * 0.022, 0.0325], [0.31 + i * 0.022, 0.0328]], 0.0162, 'steel', { bev: 0.007, seg: 2 }); // prettier-ignore
  q.bit(0.36, 0.45, 0.004, 0.013, -w - 0.0006, -w + 0.002, 'dark');
  q.bit(0.385, 0.45, 0.005, 0.0122, -w - 0.0014, -w + 0.002, 'bright');
  q.rod([-w, 0.009, 0.432], [-w - 0.021, 0.012, 0.435], 0.0036, 'bright', 9);
  q.cut(
    [
      [0.318, -0.012],
      [0.33, -0.002],
      [0.44, 0.0005],
      [0.44, 0.0035],
      [0.326, 0.006],
      [0.315, -0.004],
    ],
    0.0012,
    'grey',
    { x: -w - 0.0014, bev: 0 },
  );
  for (const [z, y] of [
    [0.285, -0.012],
    [0.34, -0.016],
    [0.362, -0.016],
    [0.47, -0.018],
    [0.47, 0.002],
  ])
    q.pin(z, y, 0.003, w + 0.0012);
  q.trigger(0.367, -0.033, 0.062);
  q.cut(
    [
      [0.312, -0.03],
      [0.343, -0.03],
      [0.338, -0.056],
      [0.318, -0.122],
      [0.285, -0.114],
      [0.302, -0.062],
    ],
    0.0135,
    wood,
    { bev: 0.0055, seg: 2 },
  );
  // the rear sight on its block, gas tube and barrel
  q.box(0.452, 0.505, -0.014, 0.03, 0.0125, 'steel');
  q.cut(
    [
      [0.462, 0.032],
      [0.504, 0.034],
      [0.504, 0.038],
      [0.458, 0.043],
    ],
    0.0062,
    'steel',
    { bev: 0.001 },
  );
};
const akGuard = (q, wood) => {
  q.cut(
    [
      [0.482, -0.032],
      [0.6, -0.027],
      [0.632, -0.024],
      [0.632, 0.006],
      [0.482, 0.006],
    ],
    0.0215,
    wood,
    { bev: 0.009, seg: 3 },
  );
  q.cut(
    [
      [0.508, 0.01],
      [0.628, 0.01],
      [0.628, 0.034],
      [0.508, 0.036],
    ],
    0.0145,
    wood,
    { bev: 0.008, seg: 3 },
  );
  for (const z of [0.636, 0.504]) q.box(z - 0.004, z + 0.004, -0.028, 0.03, 0.0172, 'steel');
  for (let i = 0; i < 2; i++) for (const x of [-0.0147, 0.0147]) q.bit(0.54 + i * 0.035, 0.562 + i * 0.035, 0.018, 0.0225, x - 0.0004, x + 0.0004, 'dark');
};
const frontSight = (q, z, y = 0, tall = 0.05) => {
  q.cut(
    [
      [z - 0.014, y - 0.01],
      [z + 0.014, y - 0.01],
      [z + 0.007, y + tall - 0.014],
      [z - 0.007, y + tall - 0.014],
    ],
    0.0075,
    'steel',
  );
  for (const s of [-1, 1]) q.rod([s * 0.0065, y + tall - 0.016, z], [s * 0.0085, y + tall, z], 0.0021, 'steel', 6);
  q.rod([0, y + tall - 0.016, z], [0, y + tall - 0.003, z], 0.0013, 'steel', 6);
};
const belt = (q, z, y, n, big = 1) => {
  // rounds in their links, out of the box and over into the left side of the gun
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1),
      x = (0.026 + 0.03 * Math.sin(u * 2.5)) * big,
      h = y - (0.075 - u * 0.08) * big;
    q.tube(z - 0.02 * big, z + 0.018 * big, 0.0052 * big, 'brass', { x, y: h, seg: 8 });
    q.tube(z + 0.018 * big, z + 0.036 * big, 0.0036 * big, 'bright', { x, y: h, seg: 8, r2: 0.0006 });
    q.bit(z - 0.004, z + 0.006, h - 0.0045 * big, h + 0.0045 * big, x - 0.0062 * big, x + 0.0062 * big, 'steel');
  }
};
const legs3 = (q, z, y) => {
  // a tripod down to the ground, 1.4 m below the bore
  for (const a of [0, 2.25, -2.25]) {
    const foot = [Math.sin(a) * 0.5, -1.385, z + Math.cos(a) * 0.6],
      top = [Math.sin(a) * 0.03, y, z + Math.cos(a) * 0.03],
      mid = top.map((v, i) => lerp(v, foot[i], 0.55));
    q.rod(top, mid, 0.024, 'olive', 10);
    q.rod(mid, foot, 0.018, 'olive', 10);
    q.rod(mid.map((v, i) => lerp(v, foot[i], -0.05)), mid.map((v, i) => lerp(v, foot[i], 0.05)), 0.03, 'steel', 10); // prettier-ignore
    q.rod(foot, [foot[0] * 1.08, -1.4, z + (foot[2] - z) * 1.08], 0.03, 'steel', 8, 0.012);
  }
  q.rod([0, y - 0.06, z], [0, y + 0.07, z], 0.038, 'olive', 14);
  q.box(z - 0.055, z + 0.055, y + 0.05, y + 0.085, 0.045, 'steel');
};
// ---- Each weapon ----
const GUN_MAKE = {
  ar15(q) {
    arStock(q, 'tan');
    arBody(q, 'steel');
    arGrip(q, 'tan');
    q.rail(0.29, 0.472, 0.0265, 'steel');
    guard(q, 0.476, 0.735, 0.0228, 'tan');
    q.rail(0.478, 0.733, 0.0205, 'tan');
    q.mag(0.436, -0.05, 0.062, 0.135, 0.34, 0.0112, 'tan');
    q.tube(0.735, 0.9, 0.0084, 'steel');
    q.box(0.74, 0.762, -0.012, 0.024, 0.0105, 'steel');
    brake(q, 0.888, 0.945, 0.0118);
    // a light on the side of the handguard, and a hand stop
    q.tube(0.65, 0.745, 0.0105, 'steel', { x: 0.034, y: 0.004 });
    q.tube(0.735, 0.756, 0.0135, 'steel', { x: 0.034, y: 0.004 });
    q.add(new THREE.CircleGeometry(0.0115, 14).translate(0.034, 0.004, 0.7564), 'glass');
    q.box(0.685, 0.71, -0.004, 0.012, 0.006, 'steel', { x: 0.024 });
    return 0.945;
  },
  m4(q) {
    arStock(q, 'poly');
    arBody(q, 'steel');
    arGrip(q, 'poly');
    q.rail(0.29, 0.472, 0.0265, 'steel');
    q.box(0.478, 0.672, -0.0175, 0.0175, 0.0195, 'poly', { bev: 0.007, seg: 2 });
    for (const y of [-0.0245, 0.0165]) q.rail(0.48, 0.67, y, 'poly');
    for (const x of [-0.0205, 0.0205]) for (let z = 0.484; z < 0.664; z += 0.01) q.bit(z, z + 0.005, -0.0095, 0.0095, x - 0.0025, x + 0.0025, 'poly');
    q.mag(0.436, -0.05, 0.062, 0.135, 0.34, 0.0112, 'grey');
    q.tube(0.672, 0.83, 0.0084, 'steel');
    frontSight(q, 0.7, 0, 0.052);
    brake(q, 0.818, 0.865, 0.0112);
    return 0.865;
  },
  m110(q) {
    q.cut(
      [
        [0.068, 0.02],
        [0.2, 0.018],
        [0.285, 0.012],
        [0.285, -0.02],
        [0.2, -0.032],
        [0.12, -0.092],
        [0.07, -0.1],
      ],
      0.0185,
      'tan',
      { bev: 0.006, seg: 2 },
    );
    q.box(0.058, 0.069, -0.1, 0.02, 0.0178, 'rubber', { bev: 0.003 });
    arBody(q, 'tan', { well: 0.49, low: -0.05, top: 0.03 });
    arGrip(q, 'tan');
    q.rail(0.29, 0.495, 0.03, 'tan');
    guard(q, 0.498, 0.745, 0.0245, 'tan');
    q.rail(0.5, 0.743, 0.0222, 'tan');
    q.mag(0.452, -0.045, 0.076, 0.105, 0.05, 0.0135, 'grey');
    q.tube(0.745, 0.87, 0.0098, 'steel');
    q.box(0.75, 0.775, -0.014, 0.022, 0.0115, 'steel');
    q.tube(0.865, 1.06, 0.0185, 'grey', { seg: 18 }); // its suppressor
    for (const z of [0.875, 0.885, 0.895]) q.tube(z, z + 0.004, 0.0192, 'steel', { seg: 18 });
    bore(q, 1.06, 0.005);
    q.bipod(0.735, -0.024, 0.2);
    return 1.06;
  },
  ak(q) {
    q.cut(
      [
        [0.078, -0.012],
        [0.225, -0.002],
        [0.268, 0.006],
        [0.268, -0.031],
        [0.235, -0.04],
        [0.084, -0.113],
      ],
      0.0168,
      'wood',
      { bev: 0.0065, seg: 3 },
    );
    q.cut(
      [
        [0.071, -0.011],
        [0.079, -0.011],
        [0.085, -0.114],
        [0.077, -0.114],
      ],
      0.0165,
      'steel',
    );
    akBody(q, 'wood');
    akGuard(q, 'wood');
    q.mag(0.442, -0.03, 0.062, 0.2, 0.75, 0.0125, 'steel', { ribs: 3, lean: 0.12 });
    q.tube(0.5, 0.665, 0.0098, 'steel', { y: 0.023 });
    q.cut(
      [
        [0.655, -0.012],
        [0.695, -0.012],
        [0.69, 0.018],
        [0.66, 0.034],
        [0.65, 0.03],
      ],
      0.0095,
      'steel',
    );
    q.tube(0.5, 0.905, 0.0082, 'steel');
    q.rod([0, -0.0145, 0.63], [0, -0.0145, 0.885], 0.0026, 'bright', 6); // the cleaning rod
    frontSight(q, 0.862, 0, 0.052);
    q.cut(
      [
        [0.895, -0.0115],
        [0.944, -0.0115],
        [0.922, 0.0115],
        [0.895, 0.0115],
      ],
      0.0115,
      'steel',
      { bev: 0.004, seg: 2 },
    );
    bore(q, 0.93, 0.006);
    return 0.935;
  },
  rpk(q) {
    q.cut(
      [
        [0.074, -0.004],
        [0.2, -0.006],
        [0.268, 0.006],
        [0.268, -0.031],
        [0.235, -0.036],
        [0.2, -0.058],
        [0.15, -0.105],
        [0.08, -0.128],
      ],
      0.0185,
      'wood',
      { bev: 0.0065, seg: 3 },
    );
    q.box(0.066, 0.076, -0.127, -0.004, 0.018, 'steel');
    akBody(q, 'wood', { heavy: true });
    akGuard(q, 'wood');
    // the drum: 75 rounds
    q.box(0.418, 0.468, -0.06, -0.028, 0.0125, 'steel');
    q.rod([-0.026, -0.102, 0.446], [0.026, -0.102, 0.446], 0.06, 'steel', 28);
    for (const x of [-1, 1]) {
      q.rod([x * 0.026, -0.102, 0.446], [x * 0.0285, -0.102, 0.446], 0.05, 'grey', 28);
      q.rod([x * 0.0285, -0.102, 0.446], [x * 0.032, -0.102, 0.446], 0.012, 'steel', 14);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047;
        q.rod([x * 0.0295, -0.102 + Math.sin(a) * 0.016, 0.446 + Math.cos(a) * 0.016], [x * 0.0295, -0.102 + Math.sin(a) * 0.046, 0.446 + Math.cos(a) * 0.046], 0.0018, 'steel', 5); // prettier-ignore
      }
    }
    q.tube(0.5, 0.7, 0.0098, 'steel', { y: 0.023 });
    q.box(0.69, 0.725, -0.012, 0.03, 0.0095, 'steel');
    q.tube(0.5, 1.03, 0.0102, 'steel');
    frontSight(q, 0.982, 0, 0.052);
    q.bipod(0.952, -0.01, 0.27);
    brake(q, 1.005, 1.035, 0.0125);
    return 1.035;
  },
  svd(q) {
    // a stock with a hole for the thumb, a long thin barrel and the telescope on its left
    q.cut(
      [
        [0.074, 0.004],
        [0.2, 0.002],
        [0.278, 0.01],
        [0.29, -0.032],
        [0.302, -0.05],
        [0.29, -0.115],
        [0.262, -0.118],
        [0.25, -0.082],
        [0.08, -0.122],
      ],
      0.0165,
      'wood',
      {
        bev: 0.006,
        seg: 3,
        hole: [
          [0.105, -0.022],
          [0.115, -0.092],
          [0.236, -0.062],
          [0.27, -0.066],
          [0.262, -0.02],
        ],
      },
    );
    q.box(0.066, 0.076, -0.121, 0.004, 0.0162, 'rubber');
    q.cut(
      [
        [0.105, 0.002],
        [0.215, 0.002],
        [0.205, 0.024],
        [0.118, 0.024],
      ],
      0.0135,
      'rubber',
      { bev: 0.006, seg: 2 },
    ); // the pad for the cheek
    q.box(0.278, 0.49, -0.03, 0.016, 0.0168, 'steel');
    q.cut(
      [
        [0.278, 0.014],
        [0.47, 0.014],
        [0.47, 0.028],
        [0.29, 0.031],
      ],
      0.0152,
      'steel',
      { bev: 0.007, seg: 3 },
    );
    q.bit(0.37, 0.46, 0.003, 0.013, -0.0175, -0.015, 'bright');
    q.rod([-0.0165, 0.009, 0.44], [-0.037, 0.011, 0.442], 0.0036, 'bright', 9);
    q.trigger(0.362, -0.03, 0.06);
    q.mag(0.43, -0.028, 0.072, 0.078, 0.22, 0.0128, 'steel', { ribs: 2, lean: 0.08 });
    q.cut(
      [
        [0.495, -0.027],
        [0.655, -0.021],
        [0.655, 0.03],
        [0.495, 0.034],
      ],
      0.0195,
      'wood',
      { bev: 0.009, seg: 3 },
    );
    for (let i = 0; i < 3; i++) for (const x of [-0.0198, 0.0198]) q.bit(0.52 + i * 0.044, 0.548 + i * 0.044, 0.006, 0.013, x - 0.0004, x + 0.0004, 'dark');
    q.box(0.488, 0.497, -0.029, 0.034, 0.0182, 'steel');
    q.box(0.653, 0.664, -0.024, 0.031, 0.0182, 'steel');
    q.tube(0.66, 1.05, 0.0084, 'steel');
    q.tube(0.66, 0.79, 0.008, 'steel', { y: 0.022 });
    q.box(0.785, 0.815, -0.01, 0.031, 0.0088, 'steel');
    frontSight(q, 1.0, 0, 0.046);
    brake(q, 1.035, 1.11, 0.0115);
    q.box(0.33, 0.43, 0.004, 0.034, 0.004, 'steel', { x: 0.0195 });
    return 1.11;
  },
  rifle(q) {
    // a bolt action in a walnut stock
    q.cut(
      [
        [0.082, -0.016],
        [0.14, -0.008],
        [0.21, -0.006],
        [0.235, -0.014],
        [0.262, -0.014],
        [0.285, -0.006],
        [0.3, 0.001],
        [0.62, 0.001],
        [0.672, -0.001],
        [0.68, -0.01],
        [0.67, -0.021],
        [0.6, -0.027],
        [0.46, -0.031],
        [0.39, -0.037],
        [0.31, -0.037],
        [0.285, -0.041],
        [0.262, -0.054],
        [0.24, -0.063],
        [0.222, -0.06],
        [0.2, -0.063],
        [0.09, -0.122],
      ],
      0.0205,
      'walnut',
      { bev: 0.0095, seg: 4 },
    );
    q.cut(
      [
        [0.066, -0.014],
        [0.083, -0.016],
        [0.091, -0.122],
        [0.075, -0.121],
      ],
      0.019,
      'rubber',
      { bev: 0.004, seg: 2 },
    );
    // a darker tip on the fore end
    q.cut(
      [
        [0.655, 0.002],
        [0.676, -0.001],
        [0.684, -0.011],
        [0.673, -0.023],
        [0.655, -0.025],
      ],
      0.0208,
      'rubber',
      { bev: 0.0095, seg: 3 },
    );
    q.tube(0.3, 0.468, 0.0158, 'steel', { y: 0.008, seg: 18 });
    q.box(0.285, 0.318, -0.004, 0.02, 0.0105, 'steel');
    q.bit(0.37, 0.432, 0.004, 0.022, -0.0166, -0.006, 'dark');
    q.tube(0.345, 0.437, 0.0095, 'bright', { y: 0.009, x: -0.002 });
    q.tube(0.262, 0.302, 0.0088, 'steel', { y: 0.01 });
    q.rod([-0.012, 0.008, 0.326], [-0.034, -0.002, 0.322], 0.0046, 'bright', 9);
    q.rod([-0.034, -0.002, 0.322], [-0.05, -0.02, 0.312], 0.0044, 'bright', 9, 0.0052);
    q.ball(-0.052, -0.023, 0.31, 0.0096, 'steel');
    q.trigger(0.34, -0.037, 0.062);
    q.box(0.375, 0.448, -0.041, -0.034, 0.0095, 'steel');
    q.turned(
      [
        [0.46, 0.0148],
        [0.5, 0.0142],
        [0.56, 0.0112],
        [1.05, 0.0082],
        [1.058, 0.0078],
        [1.06, 0.0045],
      ],
      'steel',
      { y: 0.008 },
    );
    bore(q, 1.0595, 0.004, 0.008);
    for (const [z, y] of [
      [0.63, -0.026],
      [0.13, -0.102],
    ])
      q.rod([0, y + 0.004, z], [0, y - 0.012, z], 0.0032, 'steel', 7);
    return 1.06;
  },
  shotgun(q) {
    q.cut(
      [
        [0.084, -0.018],
        [0.21, -0.006],
        [0.236, -0.013],
        [0.262, -0.011],
        [0.288, 0.004],
        [0.288, -0.034],
        [0.262, -0.047],
        [0.238, -0.056],
        [0.215, -0.056],
        [0.09, -0.12],
      ],
      0.02,
      'walnut',
      { bev: 0.009, seg: 4 },
    );
    q.cut(
      [
        [0.068, -0.016],
        [0.085, -0.018],
        [0.091, -0.12],
        [0.076, -0.119],
      ],
      0.0188,
      'rubber',
      { bev: 0.004, seg: 2 },
    );
    q.cut(
      [
        [0.286, 0.012],
        [0.3, 0.023],
        [0.462, 0.023],
        [0.462, -0.03],
        [0.286, -0.034],
      ],
      0.0178,
      'grey',
      { bev: 0.004, seg: 2 },
    );
    q.bit(0.365, 0.435, -0.001, 0.0165, -0.0185, -0.016, 'dark');
    q.tube(0.37, 0.43, 0.008, 'bright', { x: -0.0102, y: 0.0076 });
    for (const z of [0.31, 0.352]) q.pin(z, -0.02, 0.003, 0.0186);
    q.trigger(0.335, -0.034, 0.062);
    q.tube(0.46, 0.96, 0.0114, 'steel', { y: 0.008, seg: 16 });
    q.tube(0.95, 0.962, 0.0122, 'steel', { y: 0.008, seg: 16 });
    bore(q, 0.962, 0.0092, 0.008);
    // a raised rib to look along
    q.bit(0.462, 0.955, 0.0232, 0.0252, -0.0036, 0.0036, 'steel');
    for (let z = 0.48; z < 0.95; z += 0.045) q.bit(z, z + 0.008, 0.017, 0.0235, -0.0024, 0.0024, 'steel');
    q.ball(0, 0.0275, 0.95, 0.0026, 'brass');
    q.tube(0.46, 0.862, 0.0112, 'steel', { y: -0.0185, seg: 16 });
    q.turned(
      [
        [0.858, 0.0001],
        [0.858, 0.0135],
        [0.88, 0.0135],
        [0.888, 0.009],
        [0.889, 0.0001],
      ].reverse(),
      'steel',
      { y: -0.0185, seg: 16 },
    );
    q.box(0.845, 0.86, -0.024, 0.014, 0.008, 'steel');
    // the slide that the left hand works, with grooves
    q.cut(
      [
        [0.47, -0.04],
        [0.64, -0.038],
        [0.648, -0.026],
        [0.648, 0.0],
        [0.47, 0.0],
      ],
      0.0225,
      'walnut',
      { bev: 0.009, seg: 4 },
    );
    for (let z = 0.488; z < 0.63; z += 0.0125) q.box(z, z + 0.0045, -0.0355, -0.004, 0.0231, 'dark', { bev: 0.007 });
    return 0.96;
  },
  lever(q) {
    // a lever action in .44 Magnum: walnut, a round barrel over a full-length tube, a hammer, and open sights
    q.cut(
      [
        [0.082, -0.02],
        [0.21, -0.004],
        [0.29, 0.003],
        [0.3, 0.003],
        [0.3, -0.036],
        [0.27, -0.039],
        [0.22, -0.047],
        [0.09, -0.122],
      ],
      0.0195,
      'walnut',
      { bev: 0.009, seg: 4 },
    );
    q.cut(
      [
        [0.074, -0.018],
        [0.084, -0.02],
        [0.092, -0.122],
        [0.082, -0.121],
      ],
      0.0188,
      'steel',
      { bev: 0.003, seg: 2 },
    );
    q.cut(
      [
        [0.296, 0.005],
        [0.318, 0.022],
        [0.482, 0.022],
        [0.482, -0.031],
        [0.3, -0.037],
      ],
      0.0162,
      'steel',
      { bev: 0.004, seg: 2 },
    );
    // the round bolt in its port, the gate that rounds are pushed in by, the screws
    q.bit(0.372, 0.452, 0.0035, 0.0175, -0.0169, -0.015, 'dark');
    q.tube(0.374, 0.448, 0.0066, 'bright', { x: -0.0106, y: 0.0105 });
    q.cut(
      [
        [0.405, -0.004],
        [0.452, -0.004],
        [0.456, -0.01],
        [0.45, -0.018],
        [0.41, -0.018],
        [0.4, -0.011],
      ],
      0.0008,
      'grey',
      { x: -0.0166, bev: 0 },
    );
    for (const [z, y] of [
      [0.33, -0.012],
      [0.352, -0.026],
      [0.468, -0.022],
      [0.33, 0.012],
    ])
      q.pin(z, y, 0.0034, 0.0168);
    q.cut(
      [
        [0.302, 0.008],
        [0.318, 0.012],
        [0.31, 0.034],
        [0.294, 0.041],
        [0.29, 0.036],
        [0.3, 0.028],
      ],
      0.0038,
      'grey',
    ); // the hammer
    // the lever: a guard for the trigger, then the loop for the hand
    const loop = [
      [0.41, -0.034],
      [0.392, -0.05],
      [0.368, -0.063],
      [0.34, -0.063],
      [0.326, -0.05],
      [0.318, -0.074],
      [0.29, -0.092],
      [0.252, -0.094],
      [0.222, -0.08],
      [0.212, -0.062],
      [0.222, -0.05],
      [0.26, -0.044],
      [0.302, -0.04],
    ];
    for (let i = 0; i < loop.length - 1; i++) {
      q.rod([0, loop[i][1], loop[i][0]], [0, loop[i + 1][1], loop[i + 1][0]], 0.0036, 'steel', 8);
      q.ball(0, loop[i][1], loop[i][0], 0.0036, 'steel');
    }
    q.rod([0, -0.036, 0.358], [0, -0.047, 0.362], 0.0024, 'bright', 6);
    q.rod([0, -0.047, 0.362], [0, -0.056, 0.369], 0.002, 'bright', 6);
    q.cut(
      [
        [0.482, -0.034],
        [0.7, -0.029],
        [0.71, -0.02],
        [0.71, 0.004],
        [0.482, 0.006],
      ],
      0.0192,
      'walnut',
      { bev: 0.009, seg: 4 },
    );
    q.box(0.688, 0.7, -0.031, 0.019, 0.0198, 'steel', { bev: 0.006, seg: 2 });
    q.turned(
      [
        [0.48, 0.0125],
        [0.6, 0.0118],
        [0.985, 0.0098],
        [0.993, 0.009],
        [0.995, 0.0055],
      ],
      'steel',
      { y: 0.009 },
    );
    bore(q, 0.9945, 0.0056, 0.009);
    q.tube(0.7, 0.965, 0.0088, 'steel', { y: -0.0135, seg: 14 });
    q.tube(0.962, 0.972, 0.0094, 'grey', { y: -0.0135, seg: 14 });
    q.box(0.935, 0.947, -0.024, 0.02, 0.0116, 'steel', { bev: 0.005, seg: 2 });
    // buckhorn sight behind, a bead under a hood in front
    q.cut(
      [
        [0.56, 0.019],
        [0.63, 0.019],
        [0.585, 0.024],
        [0.565, 0.033],
        [0.561, 0.033],
      ],
      0.005,
      'steel',
      { bev: 0.001 },
    );
    for (const x of [-0.0052, 0.0052]) q.rod([x, 0.03, 0.563], [x * 0.75, 0.039, 0.563], 0.0018, 'steel', 6);
    q.box(0.955, 0.985, 0.017, 0.023, 0.0045, 'steel');
    q.rod([0, 0.022, 0.972], [0, 0.034, 0.972], 0.0011, 'steel', 6);
    q.ball(0, 0.0345, 0.972, 0.0021, 'brass');
    q.tube(0.96, 0.985, 0.0085, 'steel', { y: 0.031, seg: 14, open: true });
    return 0.995;
  },
  pistol(q) {
    q.cut(
      [
        [0.402, 0.0145],
        [0.589, 0.0145],
        [0.592, 0.01],
        [0.592, -0.0125],
        [0.406, -0.0125],
        [0.402, -0.008],
      ],
      0.0132,
      'steel',
      { bev: 0.003, seg: 2 },
    );
    for (let i = 0; i < 7; i++) for (const x of [-0.0133, 0.0133]) q.bit(0.41 + i * 0.0052, 0.4122 + i * 0.0052, -0.01, 0.0105, x - 0.0004, x + 0.0004, 'dark');
    for (let i = 0; i < 4; i++)
      for (const x of [-0.0133, 0.0133]) q.bit(0.558 + i * 0.0052, 0.5602 + i * 0.0052, -0.01, 0.0105, x - 0.0004, x + 0.0004, 'dark');
    q.bit(0.482, 0.513, 0.0015, 0.0152, -0.0138, -0.0015, 'bright');
    q.tube(0.586, 0.5945, 0.0068, 'bright', { y: 0.0025 });
    bore(q, 0.5945, 0.0047, 0.0025);
    q.tube(0.586, 0.5928, 0.0042, 'grey', { y: -0.0085 });
    // sights with white dots
    q.box(0.578, 0.584, 0.0145, 0.0195, 0.0019, 'steel');
    for (const x of [-0.0058, 0.0058]) q.bit(0.406, 0.413, 0.0145, 0.0195, x - 0.0028, x + 0.0028, 'steel');
    q.cut(
      [
        [0.4, -0.0125],
        [0.578, -0.0125],
        [0.578, -0.026],
        [0.52, -0.027],
        [0.45, -0.03],
        [0.449, -0.052],
        [0.443, -0.066],
        [0.443, -0.08],
        [0.433, -0.13],
        [0.388, -0.124],
        [0.404, -0.066],
        [0.4, -0.04],
        [0.39, -0.025],
        [0.388, -0.017],
      ],
      0.0138,
      'poly',
      { bev: 0.0045, seg: 2 },
    );
    for (let z = 0.535; z < 0.572; z += 0.01) q.bit(z, z + 0.004, -0.0285, -0.0255, -0.0095, 0.0095, 'dark');
    const L = [
      [0.449, -0.05],
      [0.462, -0.059],
      [0.492, -0.058],
      [0.503, -0.045],
      [0.507, -0.026],
    ];
    for (let i = 0; i < L.length - 1; i++) q.rod([0, L[i][1], L[i][0]], [0, L[i + 1][1], L[i + 1][0]], 0.0032, 'poly', 7);
    q.rod([0, -0.028, 0.472], [0, -0.048, 0.478], 0.0026, 'steel', 7);
    q.box(0.386, 0.438, -0.137, -0.128, 0.0142, 'poly');
    q.bit(0.452, 0.47, -0.02, -0.015, 0.0135, 0.0156, 'steel');
    q.bit(0.498, 0.504, -0.021, -0.016, 0.0135, 0.0152, 'steel');
    return 0.5945;
  },
  pkm(q) {
    q.cut(
      [
        [0.074, 0.006],
        [0.27, 0.012],
        [0.27, -0.034],
        [0.215, -0.044],
        [0.082, -0.128],
      ],
      0.0185,
      'wood',
      {
        bev: 0.0065,
        seg: 3,
        hole: [
          [0.105, -0.026],
          [0.112, -0.086],
          [0.196, -0.036],
          [0.196, -0.02],
        ],
      },
    );
    q.box(0.066, 0.076, -0.127, 0.006, 0.018, 'steel');
    q.box(0.268, 0.545, -0.036, 0.022, 0.0215, 'steel');
    q.cut(
      [
        [0.3, 0.02],
        [0.51, 0.02],
        [0.51, 0.046],
        [0.45, 0.054],
        [0.315, 0.05],
      ],
      0.0265,
      'steel',
      { bev: 0.005, seg: 2 },
    );
    for (const z of [0.345, 0.39, 0.435]) q.box(z, z + 0.012, 0.03, 0.0565, 0.018, 'grey');
    q.box(0.462, 0.49, 0.05, 0.062, 0.007, 'steel');
    q.cut(
      [
        [0.312, -0.03],
        [0.346, -0.03],
        [0.338, -0.06],
        [0.32, -0.122],
        [0.286, -0.115],
        [0.303, -0.062],
      ],
      0.0135,
      'poly',
      { bev: 0.0055, seg: 2 },
    );
    q.trigger(0.37, -0.036, 0.062);
    q.bit(0.38, 0.47, 0.0, 0.014, -0.0228, -0.02, 'dark');
    q.rod([-0.021, -0.006, 0.42], [-0.046, -0.006, 0.42], 0.005, 'bright', 9);
    // a hundred rounds under it, and the belt going in
    q.box(0.372, 0.5, -0.15, -0.045, 0.046, 'olive', { x: 0.014, bev: 0.008, seg: 2 });
    q.box(0.378, 0.494, -0.058, -0.052, 0.0475, 'steel', { x: 0.014 });
    q.bit(0.42, 0.45, -0.075, -0.05, 0.059, 0.063, 'steel');
    belt(q, 0.432, 0.02, 7);
    q.tube(0.545, 1.05, 0.0118, 'steel', { y: 0.008, seg: 16 });
    q.tube(0.545, 0.66, 0.0155, 'steel', { y: 0.008, seg: 16 });
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047;
      q.rod([Math.cos(a) * 0.0145, 0.008 + Math.sin(a) * 0.0145, 0.56], [Math.cos(a) * 0.0118, 0.008 + Math.sin(a) * 0.0118, 0.86], 0.0024, 'steel', 5);
    }
    q.tube(0.545, 0.86, 0.0095, 'steel', { y: -0.0225 });
    q.box(0.845, 0.88, -0.034, 0.02, 0.011, 'steel');
    q.rod([0, 0.02, 0.6], [0.006, 0.066, 0.595], 0.0045, 'steel', 7);
    q.rod([0.006, 0.066, 0.54], [0.006, 0.066, 0.655], 0.0115, 'wood', 10);
    frontSight(q, 1.015, 0.008, 0.052);
    q.bipod(0.905, -0.012, 0.27);
    q.turned(
      [
        [1.045, 0.0118],
        [1.055, 0.0165],
        [1.098, 0.0185],
        [1.1, 0.0165],
      ],
      'steel',
      { y: 0.008 },
    );
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257;
      q.add(new THREE.BoxGeometry(0.0012, 0.005, 0.034).translate(0.0178, 0, 0).rotateZ(a).translate(0, 0.008, 1.075), 'dark');
    }
    bore(q, 1.0995, 0.014, 0.008);
    return 1.1;
  },
  m249(q) {
    q.cut(
      [
        [0.074, 0.02],
        [0.265, 0.022],
        [0.265, -0.024],
        [0.2, -0.034],
        [0.14, -0.082],
        [0.08, -0.098],
      ],
      0.018,
      'poly',
      { bev: 0.006, seg: 2 },
    );
    q.box(0.064, 0.076, -0.098, 0.02, 0.0175, 'rubber', { bev: 0.003 });
    q.box(0.262, 0.52, -0.034, 0.022, 0.0215, 'steel');
    q.cut(
      [
        [0.285, 0.02],
        [0.5, 0.02],
        [0.5, 0.044],
        [0.44, 0.052],
        [0.3, 0.046],
      ],
      0.0245,
      'steel',
      { bev: 0.006, seg: 2 },
    );
    q.rail(0.31, 0.44, 0.049, 'steel');
    arGrip(q, 'poly');
    q.trigger(0.365, -0.034, 0.058);
    q.bit(0.37, 0.45, -0.002, 0.012, -0.0228, -0.02, 'dark');
    q.rod([-0.021, 0.0, 0.33], [-0.044, 0.002, 0.33], 0.005, 'bright', 9);
    q.box(0.385, 0.5, -0.165, -0.046, 0.05, 'cloth', { x: 0.01, bev: 0.016, seg: 3 });
    q.box(0.39, 0.495, -0.056, -0.048, 0.036, 'poly', { x: 0.01 });
    q.bit(0.4, 0.485, -0.11, -0.104, -0.0415, 0.0615, 'cloth');
    belt(q, 0.43, 0.018, 7, 0.9);
    q.box(0.518, 0.662, -0.034, 0.012, 0.0245, 'poly', { bev: 0.008, seg: 3 });
    for (let i = 0; i < 5; i++) q.box(0.532 + i * 0.026, 0.54 + i * 0.026, -0.03, 0.006, 0.0252, 'dark', { bev: 0.006 });
    q.tube(0.5, 0.95, 0.0118, 'steel', { y: 0.008, seg: 16 });
    q.box(0.52, 0.66, 0.018, 0.026, 0.013, 'steel');
    for (let i = 0; i < 6; i++) q.bit(0.53 + i * 0.022, 0.542 + i * 0.022, 0.0262, 0.0268, -0.006, 0.006, 'dark');
    q.tube(0.62, 0.82, 0.0085, 'steel', { y: -0.0185 });
    q.box(0.805, 0.838, -0.03, 0.022, 0.0105, 'steel');
    q.rod([0, 0.022, 0.6], [0.005, 0.064, 0.595], 0.0042, 'steel', 7);
    q.rod([0.005, 0.064, 0.545], [0.005, 0.064, 0.645], 0.0105, 'poly', 10);
    frontSight(q, 0.9, 0.008, 0.05);
    q.bipod(0.845, -0.018, 0.26);
    brake(q, 0.935, 0.99, 0.0152, 0.008);
    return 0.99;
  },
  dshk: q => heavyGun(q, false),
  m2: q => heavyGun(q, true),
};
function heavyGun(q, m2) {
  // two upright grips, a receiver as long as an arm, and three legs
  for (const x of [-0.035, 0.035]) {
    q.rod([x, -0.092, 0.43], [x, 0.032, 0.43], 0.0135, m2 ? 'poly' : 'wood', 12);
    for (const y of [-0.096, 0.03]) q.rod([x, y, 0.43], [x, y + 0.008, 0.43], 0.0165, 'steel', 12);
  }
  for (const y of [-0.09, 0.034]) q.bit(0.425, 0.47, y - 0.004, y + 0.004, -0.045, 0.045, 'steel');
  q.bit(0.446, 0.456, -0.04, -0.015, -0.012, 0.012, 'bright'); // the trigger
  q.box(0.462, 0.94, -0.076, 0.036, m2 ? 0.042 : 0.037, 'steel', { bev: 0.004 });
  q.box(0.53, 0.86, 0.034, 0.054, m2 ? 0.036 : 0.033, 'grey', { bev: 0.006, seg: 2 });
  for (const z of [0.5, 0.58, 0.66, 0.74, 0.82, 0.9]) for (const y of [-0.055, 0.018]) q.pin(z, y, 0.006, (m2 ? 0.042 : 0.037) + 0.002);
  q.bit(0.6, 0.8, -0.018, 0.008, -0.0435, -0.04, 'dark');
  q.rod([-0.042, -0.03, 0.57], [-0.092, -0.03, 0.57], 0.0085, 'bright', 10);
  q.box(0.5, 0.52, 0.05, 0.092, 0.018, 'steel');
  // the can of rounds at its left
  q.box(0.565, 0.755, -0.13, 0.018, 0.058, 'olive', { x: 0.118, bev: 0.006 });
  for (const y of [-0.1, -0.02]) q.box(0.56, 0.76, y, y + 0.01, 0.0595, 'olive', { x: 0.118 });
  for (let i = 0; i < 7; i++) {
    const x = 0.05 + i * 0.019,
      y = 0.028 + Math.sin((i / 6) * 3.1) * 0.012;
    q.tube(0.6, 0.7, 0.0095, 'brass', { x, y, seg: 10 });
    q.tube(0.7, 0.745, 0.0066, 'bright', { x, y, seg: 10, r2: 0.0008 });
    q.bit(0.64, 0.665, y - 0.008, y + 0.008, x - 0.0102, x + 0.0102, 'steel');
  }
  let end;
  if (m2) {
    q.tube(0.94, 1.17, 0.033, 'steel', { seg: 20 });
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 8; i++)
        q.add(new THREE.CylinderGeometry(0.0085, 0.0085, 0.002, 10).rotateZ(Math.PI / 2).translate(0.0326, 0, 0).rotateZ((i + (j % 2) / 2) * 0.785).translate(0, 0, 0.968 + j * 0.055), 'dark'); // prettier-ignore
    q.tube(1.17, 1.68, 0.0185, 'steel', { seg: 16, r2: 0.0165 });
    q.rod([0.02, 0.0, 1.2], [0.055, 0.045, 1.2], 0.005, 'steel', 7);
    q.rod([0.055, 0.045, 1.14], [0.055, 0.045, 1.26], 0.012, 'poly', 10);
    q.tube(1.65, 1.68, 0.0205, 'steel', { seg: 16 });
    bore(q, 1.68, 0.0085);
    end = 1.68;
  } else {
    q.tube(0.94, 1.62, 0.019, 'steel', { seg: 16 });
    for (let i = 0; i < 20; i++) q.tube(0.96 + i * 0.022, 0.967 + i * 0.022, 0.031, 'steel', { seg: 18 });
    q.tube(0.94, 1.45, 0.011, 'steel', { y: -0.045 });
    q.box(1.43, 1.47, -0.058, 0.02, 0.016, 'steel');
    // the wide brake, open to both sides
    q.box(1.62, 1.645, -0.036, 0.036, 0.038, 'steel');
    q.box(1.675, 1.69, -0.036, 0.036, 0.038, 'steel');
    q.box(1.715, 1.74, -0.036, 0.036, 0.038, 'steel');
    for (const y of [-0.033, 0.033]) q.bit(1.64, 1.72, y - 0.004, y + 0.004, -0.034, 0.034, 'steel');
    bore(q, 1.7403, 0.009);
    end = 1.74;
  }
  frontSight(q, 1.52, 0.012, 0.075);
  legs3(q, 0.72, -0.15);
  return end;
}
// What is mounted on each to aim by. The names are those of sightOf: 'holo' a holographic sight, 'pr1' 1-6 power, 'cmr' 2-10, 'pr2' 3-18. The rest have iron sights
const GUN_SIGHT = { ar15: 'pr1', m4: 'pr1', rifle: 'cmr', svd: 'pr2', m110: 'pr2' },
  // how high the middle of a sight stands above the bore, where its eye end is, and how low its mounts reach
  SIGHT_AT = { ar15: [0.068, 0.3, 0.034], m4: [0.068, 0.3, 0.034], rifle: [0.064, 0.25, 0.02], svd: [0.076, 0.262, 0.03], m110: [0.08, 0.285, 0.037] },
  SIGHT_MAKE = {
    holo(q, y, back, foot) {
      // a low box behind, and a window under a hood
      const z = back + 0.09;
      q.box(z, z + 0.096, foot - 0.002, foot + 0.017, 0.0165, 'steel', { bev: 0.003, seg: 2 });
      q.box(z, z + 0.042, foot + 0.015, foot + 0.026, 0.0155, 'poly', { bev: 0.004, seg: 2 });
      for (const x of [-0.006, 0.006]) q.bit(z - 0.0012, z + 0.001, foot + 0.006, foot + 0.012, x - 0.0035, x + 0.0035, 'rubber');
      for (const x of [-0.0205, 0.0205]) q.box(z + 0.044, z + 0.094, foot + 0.008, foot + 0.056, 0.0022, 'steel', { x, bev: 0.001 });
      q.box(z + 0.04, z + 0.096, foot + 0.053, foot + 0.0575, 0.0225, 'steel', { bev: 0.002 });
      q.box(z + 0.044, z + 0.094, foot + 0.006, foot + 0.016, 0.0222, 'steel', { bev: 0.002 });
      for (const at of [z + 0.052, z + 0.088])
        q.add(new THREE.PlaneGeometry(0.037, 0.038).rotateY(at < z + 0.07 ? Math.PI : 0).translate(0, foot + 0.0345, at), 'glass');
      q.rod([0.016, foot + 0.004, z + 0.03], [0.023, foot + 0.004, z + 0.03], 0.005, 'grey', 10);
    },
    pr1: (q, y, back, foot) => q.scope(back, back + 0.255, y, { bell: 0.0148, r: 0.0145, eye: 0.0212, rings: [back + 0.078, back + 0.158], foot }),
    cmr: (q, y, back, foot) => q.scope(back, back + 0.32, y, { bell: 0.0245, eye: 0.0205, rings: [back + 0.095, back + 0.2], foot }),
    pr2: (q, y, back, foot) => q.scope(back, back + 0.34, y, { bell: 0.0275, eye: 0.0225, r: 0.017, rings: [back + 0.105, back + 0.2], foot, tall: 1.4 }),
  };
const GUN_GEO = {};
let gunMat = null;
function gunMaterial() {
  if (gunMat) return gunMat;
  gunMat = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.25 }), 'gun', {
    head: 'attribute vec2 gunK; varying vec2 vGk; varying vec3 vGp;\n',
    vert: '#include <begin_vertex>\nvGk = gunK; vGp = position;',
    fhead: `varying vec2 vGk; varying vec3 vGp;
      float gh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5); }
      float gn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(gh(i), gh(i + vec3(1., 0., 0.)), f.x), mix(gh(i + vec3(0., 1., 0.)), gh(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(gh(i + vec3(0., 0., 1.)), gh(i + vec3(1., 0., 1.)), f.x), mix(gh(i + vec3(0., 1., 1.)), gh(i + 1.), f.x), f.y), f.z); }
      float gunR, gunM;\n`,
  });
  const f = gunMat.onBeforeCompile;
  gunMat.onBeforeCompile = s => {
    f(s);
    // steel with handling marks, pebbled plastic, wood with its grain, and edges rubbed bright
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      { float k = vGk.x, near = 1. - smoothstep(.0006, .004, fwidth(vGp.z) + fwidth(vGp.y)); float big = gn(vGp * 38.), mid = gn(vGp * vec3(160., 160., 60.)), fine = mix(.5, gn(vGp * 900.), near);
        if (k < .5) { gunR = .46 + mid * .2; gunM = .55; diffuseColor.rgb *= .82 + big * .3 + (fine - .5) * .22; float rub = smoothstep(.35, .8, vGk.y * (.55 + mid * .7) + max(0., big - .72)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.56, .56, .54), rub * .7); }
        else if (k < 1.5) { gunR = .74 + fine * .16; gunM = 0.; diffuseColor.rgb *= .86 + big * .2 + (fine - .5) * .3; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + .03, vGk.y * (.3 + mid * .5)); }
        else if (k < 2.5) { float g = gn(vec3(vGp.x * 130., vGp.y * 130. + gn(vGp * 24.) * 5., vGp.z * 9.)), h = gn(vec3(vGp.x * 420., vGp.y * 420., vGp.z * 22.)); gunR = .38 + g * .18; gunM = 0.; diffuseColor.rgb *= .5 + g * .62 + (h - .5) * .35 * near; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.35 + vec3(.05, .035, .02), vGk.y * mid * .5); }
        else if (k < 3.5) { gunR = .3 + mid * .2; gunM = .6; diffuseColor.rgb *= .9 + big * .2; }
        else if (k < 4.5) { gunR = .08; gunM = .4; }
        else { gunR = .92; gunM = 0.; diffuseColor.rgb *= .8 + fine * .4; } }`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gunR;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gunM;');
  };
  return gunMat;
}
// A weapon to hang on a figure, in the space of its body: metres from the ground between its feet. sight: a name from GUN_SIGHT, null for iron sights, or
// nothing for its usual one. Gives null when none like that is built here, such as the bow
function makeGun(weapon, sight = GUN_SIGHT[weapon]) {
  if (!GUN_MAKE[weapon]) return null;
  const at = SIGHT_AT[weapon],
    k = weapon + (at && SIGHT_MAKE[sight] ? sight : '');
  if (!GUN_GEO[k]) {
    const q = new GunShape(),
      z = GUN_MAKE[weapon](q);
    if (k !== weapon) SIGHT_MAKE[sight](q, ...at);
    GUN_GEO[k] = q.build(z);
  }
  const o = new THREE.Mesh(GUN_GEO[k], gunMaterial()),
    [x, y] = GUN_AT[weapon] || [-0.088, 1.405];
  o.position.set(x, y, 0);
  o.castShadow = o.receiveShadow = true;
  o.userData.live = true;
  o.muzzle = GUN_GEO[k].muzzle;
  return o;
}
