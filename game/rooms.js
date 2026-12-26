// The insides of buildings, charges and explosions, close up. The rules are in hands.js; everything here is drawn in code.
// The outside of a building is left out while whoever you lead is in it, and this is what shows instead: a floor, walls, a ceiling, and what stands inside
const ROOM = { cut: 2.6, group: new Map() }; // cut: how high the walls are, in metres
const TIMBER = '#a08a6c';
const FURNISH = {
  cupboard(g, w, d, h) {
    part(g, slab(w, h, d), surf('plank', '#8b6f4e'), 0, h / 2, 0);
    for (const s of [-1, 1]) {
      part(g, slab(w * 0.46, h * 0.88, 0.25), surf('plank', '#a5855c'), s * w * 0.24, h * 0.5, d / 2 + 0.1);
      part(g, slab(0.2, 0.9, 0.3), flat('#2c2722'), s * 0.35, h * 0.52, d / 2 + 0.3);
    }
  },
  shelves(g, w, d, h) {
    for (const s of [-1, 1]) part(g, slab(0.3, h, d), surf('plank', TIMBER), s * w * 0.49, h / 2, 0);
    part(g, slab(w, h, 0.15), surf('plank', '#5f4f3b'), 0, h / 2, -d / 2);
    const C = ['#7a3b2c', '#c2b48c', '#4c5a46', '#3f4f5e', '#b08a3a'];
    for (let i = 0; i < 4; i++) {
      const y = 0.4 + (i * h) / 4;
      part(g, slab(w, 0.25, d), surf('plank', TIMBER), 0, y, 0);
      for (let k = 0; k < 4; k++)
        if ((i * 5 + k * 3) % 4) part(g, slab(1.1, 1.1 + ((i + k) % 3) * 0.3, d * 0.6), flat(C[(i * 2 + k) % 5]), (k - 1.5) * w * 0.22, y + 0.8, 0);
    }
  },
  chest(g, w, d, h) {
    part(g, slab(w, h, d), surf('plank', '#7d5f42'), 0, h / 2, 0);
    for (let i = 0; i < 3; i++) {
      part(g, slab(w * 0.9, h * 0.27, 0.25), surf('plank', '#997552'), 0, h * (0.2 + i * 0.3), d / 2 + 0.1);
      part(g, slab(0.8, 0.2, 0.2), flat('#c0a868'), 0, h * (0.2 + i * 0.3), d / 2 + 0.3);
    }
  },
  bed(g, w, d, h) {
    part(g, slab(w, h * 0.55, d), surf('plank', '#6d533a'), 0, h * 0.3, 0);
    part(g, slab(w * 0.94, h * 0.45, d * 0.96), flat('#cfc7b4'), 0, h * 0.75, 0);
    part(g, slab(w * 0.98, h * 0.2, d * 0.62), flat('#5f6f7c'), 0, h * 0.98, d * 0.17);
    part(g, slab(w * 0.7, h * 0.3, d * 0.16), flat('#e6e0d2'), 0, h * 1.05, -d * 0.38);
    part(g, slab(w, h * 1.7, 0.4), surf('plank', '#6d533a'), 0, h * 0.85, -d / 2);
  },
  desk(g, w, d, h) {
    part(g, slab(w, 0.35, d), surf('plank', '#8f7150'), 0, h, 0);
    for (const s of [-1, 1]) part(g, slab(w * 0.27, h, d * 0.9), surf('plank', '#73593e'), s * w * 0.35, h / 2, 0);
    part(g, slab(1.7, 0.12, 1.2), flat('#e8e2cf'), -w * 0.12, h + 0.25, 0.1).rotation.y = 0.25;
    part(g, slab(1.4, 0.35, 1), flat('#6b2f27'), w * 0.25, h + 0.35, -0.3);
  },
  table(g, w, d, h) {
    part(g, slab(w, 0.35, d), surf('plank', '#94785a'), 0, h, 0);
    for (const i of [-1, 1]) for (const j of [-1, 1]) part(g, slab(0.4, h, 0.4), surf('plank', '#73593e'), i * w * 0.44, h / 2, j * d * 0.42);
    part(g, slab(1.2, 0.5, 1.2), flat('#8c9aa0'), w * 0.2, h + 0.4, 0);
  },
  bench(g, w, d, h) {
    part(g, slab(w, 0.5, d), surf('plank', '#8a7150'), 0, h, 0);
    part(g, slab(w * 0.96, 0.3, d * 0.9), surf('plank', '#6b563c'), 0, h * 0.3, 0);
    for (const s of [-1, 1]) part(g, slab(0.6, h, d * 0.9), surf('plank', '#6b563c'), s * w * 0.46, h / 2, 0);
    part(g, slab(2.4, 1.1, 1.3), flat('#8c3226'), -w * 0.25, h + 0.75, 0);
    part(g, slab(1.2, 1, 1), surf('metal', '#6f7478'), w * 0.36, h + 0.7, 0.4);
  },
  crate(g, w, d, h) {
    part(g, slab(w, h, d), surf('plank', '#a88d62'), 0, h / 2, 0);
    for (const s of [-1, 1]) part(g, slab(w * 1.04, 0.6, d * 1.04), surf('plank', '#7f6843'), 0, h * (0.5 + s * 0.36), 0);
  },
  locker(g, w, d, h) {
    part(g, slab(w, h, d), surf('metal', '#6d7a72'), 0, h / 2, 0);
    for (let i = 0; i < 3; i++) {
      part(g, slab(w * 0.3, h * 0.92, 0.2), surf('metal', '#84938a'), (i - 1) * w * 0.33, h / 2, d / 2 + 0.08);
      part(g, slab(0.2, 0.9, 0.25), flat('#22261f'), (i - 1) * w * 0.33 + 0.6, h * 0.55, d / 2 + 0.25);
    }
  },
  safe(g, w, d, h) {
    part(g, slab(w, h, d), surf('metal', '#3f4a44'), 0, h / 2, 0);
    part(g, slab(w * 0.82, h * 0.84, 0.3), surf('metal', '#55635b'), 0, h / 2, d / 2 + 0.1);
    part(g, new THREE.CylinderGeometry(0.5, 0.5, 0.4, 12), flat('#c9c2a8'), 0, h * 0.55, d / 2 + 0.4).rotation.x = Math.PI / 2;
  },
  bales(g, w, d, h) {
    for (const [x, y] of [
      [-0.25, 0.25],
      [0.25, 0.25],
      [0, 0.75],
    ])
      part(g, slab(w * 0.48, h * 0.48, d), flat(y > 0.5 ? '#c4a552' : '#b39345'), x * w, y * h, 0);
  },
  stove(g, w, d, h) {
    part(g, slab(w, h, d), flat('#d8d5cb'), 0, h / 2, 0);
    part(g, slab(w * 0.8, h * 0.5, 0.2), flat('#2b2c2c'), 0, h * 0.42, d / 2 + 0.05);
    for (const i of [-1, 1])
      for (const j of [-1, 1]) part(g, new THREE.CylinderGeometry(0.6, 0.6, 0.15, 12), flat('#242424'), i * w * 0.23, h + 0.06, j * d * 0.23);
  },
  pew(g, w, d, h) {
    part(g, slab(w, 0.4, d), surf('plank', '#7b5a3b'), 0, h * 0.48, 0);
    part(g, slab(w, h * 0.6, 0.35), surf('plank', '#7b5a3b'), 0, h * 0.7, d / 2);
    for (const s of [-1, 1]) part(g, slab(0.4, h, d), surf('plank', '#64482f'), s * w * 0.49, h / 2, 0);
  },
};
Object.assign(FURNISH, {
  sofa(g, w, d, h) {
    const c = flat('#4c5a63');
    part(g, slab(w, h * 0.5, d), c, 0, h * 0.3, 0);
    part(g, slab(w, h, d * 0.28), c, 0, h * 0.5, -d * 0.36);
    for (const s of [-1, 1]) {
      part(g, slab(w * 0.1, h * 0.72, d), c, s * w * 0.45, h * 0.36, 0);
      part(g, slab(w * 0.38, h * 0.18, d * 0.66), flat('#5b6a74'), s * w * 0.2, h * 0.6, d * 0.12);
    }
  },
  tv(g, w, d, h) {
    part(g, slab(w, h * 0.32, d), surf('plank', '#6b543d'), 0, h * 0.16, 0);
    part(g, slab(w * 0.86, h * 0.56, 0.3), flat('#101213'), 0, h * 0.7, 0);
    part(g, slab(w * 0.82, h * 0.51, 0.1), new THREE.MeshBasicMaterial({ color: '#5d7f95' }), 0, h * 0.7, 0.2);
    part(g, slab(w * 0.82, h * 0.08, 0.1), new THREE.MeshBasicMaterial({ color: '#a03328' }), 0, h * 0.5, 0.23);
  },
  fridge(g, w, d, h) {
    part(g, slab(w, h, d), flat('#c9cccd'), 0, h / 2, 0);
    part(g, slab(w, 0.12, 0.1), flat('#5c6063'), 0, h * 0.66, d / 2);
    for (const y of [0.45, 0.8]) part(g, slab(0.2, h * 0.16, 0.3), flat('#8b9092'), -w * 0.38, h * y, d / 2 + 0.15);
  },
  counter(g, w, d, h) {
    part(g, slab(w, h * 0.94, d), surf('plank', '#e0dacb'), 0, h * 0.47, 0);
    part(g, slab(w * 1.02, 0.3, d * 1.06), flat('#4a4844'), 0, h, 0);
    part(g, slab(w, 3.4, d * 0.55), surf('plank', '#e0dacb'), 0, h + 5, -d * 0.22);
    for (let i = 0; i < 3; i++) part(g, slab(w * 0.29, h * 0.7, 0.15), surf('plank', '#d0c9b8'), (i - 1) * w * 0.33, h * 0.48, d / 2 + 0.05);
  },
  // the gun cabinet, its doors open
  rack(g, w, d, h) {
    part(g, slab(w, h, 0.3), flat('#39423d'), 0, h / 2, -d / 2);
    for (const s of [-1, 1]) {
      part(g, slab(0.3, h, d), flat('#39423d'), (s * w) / 2, h / 2, 0);
      part(g, slab(w * 0.5, h, 0.2), flat('#46514b'), s * w * 0.72, h / 2, d * 0.62).rotation.y = -s * 0.5;
    }
    part(g, slab(w, 0.4, d), flat('#2d3531'), 0, 0.3, 0);
    part(g, slab(w, 0.3, d), flat('#2d3531'), 0, h * 0.86, 0);
    [
      ['#6d482d', '#33363a', 5.4, true],
      ['#26282a', '#26282a', 4.3, true],
      ['#5a3a24', '#3b3d40', 5.2, false],
    ].forEach(([wood, steel, long, sight], i) => {
      const x = (i - 1) * w * 0.27;
      part(g, slab(0.42, long * 0.32, 0.7), flat(wood), x, 0.6 + long * 0.16, 0);
      part(g, slab(0.32, long * 0.3, 0.45), flat(wood), x, 0.6 + long * 0.46, 0);
      part(g, new THREE.CylinderGeometry(0.1, 0.1, long * 0.6, 7), flat(steel), x, 0.6 + long * 0.72, 0);
      if (sight) part(g, new THREE.CylinderGeometry(0.17, 0.17, 1.3, 8), flat('#1c1e20'), x, 0.6 + long * 0.45, 0.5);
    });
    part(g, slab(1.1, 0.3, 0.75), flat('#26282a'), 0, h * 0.9 + 0.25, 0.1);
  },
});
Object.assign(FURNISH, {
  // an iron stove with its door ajar, and its pipe
  woodstove(g, w, d, h) {
    const iron = flat('#26272a');
    part(g, slab(w * 0.9, h * 0.62, d * 0.86), iron, 0, h * 0.58, 0);
    part(g, slab(w, h * 0.08, d), iron, 0, h * 0.93, 0);
    for (const i of [-1, 1]) for (const j of [-1, 1]) part(g, slab(0.4, h * 0.28, 0.4), iron, i * w * 0.36, h * 0.14, j * d * 0.33);
    part(g, slab(w * 0.46, h * 0.3, 0.2), new THREE.MeshBasicMaterial({ color: '#ff9440' }), 0, h * 0.56, d * 0.44);
    for (const y of [0.45, 0.56, 0.67]) part(g, slab(w * 0.5, 0.18, 0.3), iron, 0, h * y, d * 0.46);
    part(g, new THREE.CylinderGeometry(0.42, 0.42, ROOM.cut * LIFE - h, 10), iron, 0, (ROOM.cut * LIFE + h) / 2, -d * 0.18);
    part(g, new THREE.CylinderGeometry(0.75, 0.65, 1, 12), flat('#5f6f7c'), w * 0.24, h + 0.35, 0.3);
  },
  // the desk with the military set, a lamp and the logbook
  radio(g, w, d, h) {
    FURNISH.desk(g, w, d, h);
    const od = flat('#59604a'),
      dark = flat('#2a2c26');
    part(g, slab(w * 0.42, 2.5, d * 0.5), od, w * 0.02, h + 1.45, -d * 0.16);
    part(g, slab(w * 0.2, 0.9, 0.12), new THREE.MeshBasicMaterial({ color: '#d8e6a0' }), -w * 0.05, h + 1.8, d * 0.1);
    for (let i = 0; i < 4; i++)
      part(g, new THREE.CylinderGeometry(0.17, 0.17, 0.25, 8), dark, (i - 1.2) * w * 0.09, h + 0.7, d * 0.12).rotation.x = Math.PI / 2;
    part(g, slab(1.4, 1.5, 1.2), dark, w * 0.36, h + 0.95, -d * 0.18);
    part(g, new THREE.CylinderGeometry(0.3, 0.4, 0.9, 10), new THREE.MeshBasicMaterial({ color: '#ffd9a0' }), -w * 0.4, h + 0.75, -d * 0.2);
    // a stool
    part(g, new THREE.CylinderGeometry(0.95, 0.95, 0.35, 12), surf('plank', '#8a7150'), 0, h * 0.62, d * 1.05);
    for (const k of [0.6, 2.7, 4.8]) part(g, slab(0.25, h * 0.6, 0.25), surf('plank', '#73593e'), Math.cos(k) * 0.65, h * 0.3, d * 1.05 + Math.sin(k) * 0.65);
  },
});
// A wall of whole logs, chinked with clay: from y0 to y1, L long, along x
// the grain runs along a log, and no two show the same piece of it
function grainAlong(geo, L, i) {
  const u = geo.attributes.uv;
  for (let k = 0; k < u.count; k++) u.setXY(k, (u.getY(k) * L) / 14 + i * 0.37, u.getX(k) * 0.3 + i * 0.21);
  return geo;
}
function logWall(g, L, y0, y1, t) {
  const o = new THREE.Group(),
    n = Math.max(1, Math.round((y1 - y0) / 1.3)),
    step = (y1 - y0) / n,
    log = surf('plank', '#a98863');
  part(o, slab(L, y1 - y0, t * 0.7), flat('#7d6f58'), 0, (y0 + y1) / 2, 0);
  for (let i = 0; i < n; i++) {
    const q = part(o, grainAlong(new THREE.CylinderGeometry(step * 0.53, step * 0.53, L, 10), L, i), log, 0, y0 + (i + 0.5) * step, 0);
    q.rotation.z = Math.PI / 2;
    q.scale.z = t / step;
  }
  g.add(o);
  return o;
}
// One stretch of wall in the cabin. Over a windowsill it is open as far as the head of the window
function cabinWall(g, q, h) {
  const [u0, v0, u1, v1] = q.inner,
    X = LIFE,
    L = Math.hypot(u1 - u0, v1 - v0) * X,
    o = new THREE.Group(),
    cut = ROOM.cut * X,
    t = WALL_M * X,
    trim = surf('plank', '#d8cfba'),
    out = q.m === 'log';
  o.position.set(((u0 + u1) / 2) * X, 0, ((v0 + v1) / 2) * X);
  o.rotation.y = -Math.atan2(v1 - v0, u1 - u0);
  g.add(o);
  if (!out) part(o, slab(L, cut, t), surf('plank', '#b79a74'), 0, cut / 2, 0);
  else if (!q.sill) logWall(o, L, 0, cut, t);
  else {
    const top = 2.1 * X;
    logWall(o, L, 0, q.h, t);
    logWall(o, L, top, cut, t);
    part(o, slab(L * 1.04, 0.35, t * 1.7), trim, 0, q.h, 0);
    part(o, slab(L * 1.04, 0.35, t * 1.5), trim, 0, top, 0);
    for (const k of [-1, 1]) part(o, slab(0.35, top - q.h, t * 1.4), q.shut ? surf('plank', '#5f4c39') : trim, (k * L) / 2, (top + q.h) / 2, 0);
  }
  part(o, slab(L, 0.15, t), flat('#2d2822'), 0, cut + 0.08, 0);
}
// What only the cabin has: quilts, a rug, the hatch once it is dug, the infirmary corner, and shutters seen from inside
function cabinRoom(g, h) {
  const X = LIFE,
    b = G.cabin.built,
    at = (u, v, turn = 0) => {
      const o = new THREE.Group();
      o.position.set(u * X, 0, v * X);
      o.rotation.y = turn;
      g.add(o);
      return o;
    },
    rug = at(0.4, 1.2);
  for (const [w, d, c] of [
    [2.4, 1.7, '#6b3d33'],
    [2, 1.3, '#b39a6b'],
    [1.6, 0.9, '#4b5a63'],
  ])
    part(rug, slab(w * X, 0.06, d * X), flat(c), 0, 0.05 + (2.4 - w) * 0.05, 0);
  // the family in a frame, and a lantern on a beam
  const pic = at(-2.32, 1.5, Math.PI / 2);
  part(pic, slab(0.9 * X, 0.65 * X, 0.3), surf('plank', '#5f4a34'), 0, 1.6 * X, 0);
  part(pic, slab(0.78 * X, 0.53 * X, 0.34), flat('#cdbf9f'), 0, 1.6 * X, 0);
  for (let i = 0; i < 6; i++) part(pic, slab(0.3, 1 + (i % 3) * 0.25, 0.36), flat(['#4a5560', '#6b4a3c', '#59664a'][i % 3]), (i - 2.5) * 0.52, 1.5 * X, 0);
  if (b.tunnel) {
    const q = at(...CABIN.hatch);
    part(q, slab(1.1 * X, 0.14, 1.1 * X), flat('#1a1715'), 0, 0.06, 0);
    const lid = part(q, slab(1 * X, 0.35, 1 * X), surf('plank', '#7d6a54'), 0, 0.5 * X, -0.62 * X);
    lid.rotation.x = 1.25;
    for (let i = 0; i < 2; i++) part(q, slab(0.9 * X, 0.2, 0.3), surf('plank', '#94785a'), 0, 0.12, (0.15 + i * 0.25) * X);
  }
  if (b.infirmary) {
    // a curtain round the bed by the front wall, a stand with a bottle, a lamp and a white chest
    const q = at(5.4, 2.9);
    part(q, slab(2.1 * X, 0.12, 0.12), flat('#77756e'), 0, 2.2 * X, -0.75 * X);
    for (let i = 0; i < 9; i++)
      part(q, slab(0.12 * X, 1.7 * X, 0.25), flat(i % 2 ? '#d9d6cc' : '#c6c4ba'), (-1 + i * 0.13) * X, 1.32 * X, -0.75 * X + (i % 2) * 0.3);
    part(q, new THREE.CylinderGeometry(0.09, 0.09, 1.8 * X, 6), flat('#a9adab'), 0.2 * X, 0.9 * X, 0.62 * X);
    part(q, slab(0.7, 1.4, 0.4), flat('#cfdad6'), 0.2 * X, 1.7 * X, 0.62 * X);
    part(q, slab(0.5 * X, 0.4 * X, 0.35 * X), flat('#dcdad2'), -1.35 * X, 0.2 * X, 0.6 * X);
    part(q, slab(0.16 * X, 0.05 * X, 0.36 * X), flat('#a5382c'), -1.35 * X, 0.28 * X, 0.6 * X);
  }
}
const FLOORS = {
  cabin: '#8d7352',
  school: '#a89a7e',
  clinic: '#8f948c',
  post: '#7d7767',
  garage: '#73726d',
  station: '#75746f',
  weigh: '#7f7e75',
  shed: '#7d7059',
  tobacco: '#75644a',
  redbarn: '#7d6a4c',
};
function roomOf(h) {
  let g = ROOM.group.get(h);
  const key = h === CABIN_HOUSE ? cabinKey() : '';
  if (g && g.userData.key !== key) {
    // something was built in it
    scene.remove(g);
    g.traverse(o => o.isMesh && o.geometry.dispose());
    g = null;
  }
  if (g) return g;
  const { b, w, d } = h,
    X = LIFE,
    bare_ = ['garage', 'station', 'clinic', 'weigh', 'post'].includes(b.kind);
  // clear of the ground at every corner, so that no grass comes through
  h.floor = Math.max(b.h ?? 0, ...[-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => hAt(spotIn(b, i * w, j * d).x, spotIn(b, i * w, j * d).y)))) + 0.4;
  g = new THREE.Group();
  g.userData.key = key;
  g.position.set(b.x, h.floor, b.y);
  g.rotation.y = b.r;
  part(g, slab(w * 2 * X, 3, d * 2 * X), bare_ ? flat(FLOORS[b.kind]) : surf('plank', FLOORS[b.kind] || '#9c8462'), 0, -1.5, 0);
  for (const q of h.parts)
    if (q.inner && h === CABIN_HOUSE) {
      cabinWall(g, q, h);
    } else if (q.inner) {
      const [u0, v0, u1, v1] = q.inner,
        L = Math.hypot(u1 - u0, v1 - v0),
        o = part(
          g,
          slab(L * X, ROOM.cut * X, WALL_M * X),
          h.plan.paint ? flat(h.plan.paint) : q.m === 'hard' ? surf('rock', '#a08d80') : surf('plank', '#cbbd9f'),
          ((u0 + u1) / 2) * X,
          (ROOM.cut * X) / 2,
          ((v0 + v1) / 2) * X,
        );
      o.rotation.y = -Math.atan2(v1 - v0, u1 - u0);
      // the cut edge is dark, so that it reads as a wall and not as a ledge
      const top = part(g, slab(L * X, 0.15, WALL_M * X), flat('#2d2822'), o.position.x, ROOM.cut * X + 0.08, o.position.z);
      top.rotation.y = o.rotation.y;
    } else {
      const [sw, sd, sh] = THINGS[q.thing].size,
        o = new THREE.Group();
      FURNISH[q.thing](o, sw * X, sd * X, sh * X);
      o.position.set(q.u * X, 0, q.v * X);
      o.rotation.y = (q.turn * Math.PI) / 2;
      g.add(o);
    }
  if (h === CABIN_HOUSE) cabinRoom(g, h);
  const mat = part(g, slab(h.plan.door[1] * 0.8 * X, 0.12, 3), flat('#5b4a3a'), h.plan.door[0] * X, 0.08, (d - 0.6) * X);
  mat.castShadow = false;
  weld(g);
  // it lets the light in, or it would be pitch dark in there
  g.userData.top = part(g, slab(w * 2 * X, 0.5, d * 2 * X), h.plan.paint ? flat('#dcd8cc') : surf('plank', '#b3a68c'), 0, ROOM.cut * X + 0.2, 0);
  g.userData.top.castShadow = false;
  scene.add(g);
  ROOM.group.set(h, g);
  return g;
}
// How far above the ground the floor is under someone indoors
const floorAt = m => {
  if (!OPEN.length) return 0;
  const h = houseAt(m);
  return h && h.floor != null ? h.floor - hAt(m.x, m.y) : 0;
};
const chargePool = [];
let blastG = null;
function drawHands(room) {
  for (const h of OPEN) {
    const g = room === h || ROOM.group.has(h) ? roomOf(h) : null;
    if (g) g.visible = room === h;
  }
  while (chargePool.length < G.charges.length) {
    const g = new THREE.Group();
    part(g, slab(2.6, 1.2, 1.6), surf('canvas', '#6d7050'), 0, 0.6, 0);
    for (const x of [-0.7, 0.1]) part(g, slab(0.55, 1.4, 1.75), flat('#2b2b28'), x, 0.65, 0);
    part(g, slab(0.7, 0.5, 0.7), flat('#c23a28'), 0.95, 1.35, 0);
    FG.add(g);
    chargePool.push(g);
  }
  chargePool.forEach((g, i) => {
    const c = G.charges[i];
    g.visible = !!c;
    if (!c) return;
    // on a wire it hangs at one end of it. A grenade there is drawn with the wire: ambushview.js
    if (c.load === 'nade') g.visible = false;
    const at = c.how === 'wire' ? wireEnds(c)[0] : c;
    g.position.set(at.x, hAt(at.x, at.y) + floorAt(at), at.y);
  });
  F.booms = F.booms.filter(b => F.s - b.t < 2.4);
  if (!blastG) {
    if (!F.booms.length) return;
    // a flash, then lumps of fire that turn to smoke and climb
    blastG = Array.from({ length: 19 }, (_, k) => {
      const o = new THREE.Mesh(
        new THREE.SphereGeometry(1, 12, 9),
        k
          ? lit(new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false }), 'smoke')
          : new THREE.MeshBasicMaterial({ color: '#fff0c8', transparent: true }),
      );
      o.a = k * 2.4;
      o.far = 0.35 + ((k * 7) % 10) / 13;
      FG.add(o);
      return o;
    });
    blastG.hot = new THREE.Color('#ff8a2a');
    blastG.cold = new THREE.Color('#38332d');
  }
  const b = F.booms[F.booms.length - 1],
    a = b ? F.s - b.t : 9,
    out = 1 - Math.exp(-a * 5),
    big = b && b.small ? 0.42 : 1;
  blastG.forEach((o, k) => {
    o.visible = a < (k ? 2.4 : 0.12);
    if (!o.visible) return;
    const r = (k ? (5 + out * 9 + a * 3) * (0.6 + ((k * 5) % 7) / 12) : 24) * big;
    o.position.set(
      b.x + Math.cos(o.a) * o.far * out * 24 * big,
      hAt(b.x, b.y) + 3 * big + (k ? a * 11 * (1.2 - o.far) + ((k * 3) % 5) * 2.5 * out : 0) * big,
      b.y + Math.sin(o.a) * o.far * out * 24 * big,
    );
    o.scale.setScalar(r);
    if (!k) return;
    const heat_ = clamp(1 - a * 2.2 + (1 - o.far) * 0.3, 0, 1);
    o.material.color.lerpColors(blastG.cold, blastG.hot, heat_);
    o.material.emissive.copy(blastG.hot).multiplyScalar(heat_ * 0.9);
    o.material.opacity = 0.85 * clamp(2.4 - a, 0, 1);
  });
}
// The word over what F would do, and what else can be searched here
function handMarks(c, L, at) {
  const D = F.deed,
    q = D || firstHand();
  if (houseAt(L) && !F.hot())
    for (const s of spotsLeft(houseAt(L))) {
      if (q && q.spot === s) continue;
      const p = at(s.x, s.y, 9);
      c.fillStyle = s.look > 0 ? '#a5dd9a' : 'rgba(255,228,138,.9)';
      c.beginPath();
      c.arc(p.x, p.y, 4, 0, 7);
      c.fill();
    }
  for (const p of F.caught)
    if (!p.done && !(q && q.do === 'frisk') && dist(p, L) < 200) {
      const o = at(p.x, p.y, 9);
      halo(c, 'gave up', o.x, o.y - 14, '#a5dd9a', 12);
    }
  for (const p of G.charges)
    if (!p.how && dist(p, L) < CHARGE.wire) {
      const o = at(p.x, p.y, 2),
        m = dist(p, L);
      if (o.ok) halo(c, `Charge, ${Math.round(m / LIFE)} m${m < CHARGE.safe ? ', too close' : ''}`, o.x, o.y - 16, m < CHARGE.safe ? '#ff8b7d' : '#ffd27a', 12);
    }
  if (!q || q.do === 'out' || (!D && F.look) || (q.self && V.ads)) return;
  const p = at(q.x, q.y, (GAZE_SIZE[q.do] || [0, 11])[1]); // over it, and low for what lies on the ground
  if (!p.ok) return;
  if (D) {
    c.lineWidth = 4;
    c.strokeStyle = 'rgba(12,18,16,.7)';
    c.beginPath();
    c.arc(p.x, p.y - 22, 12, 0, 7);
    c.stroke();
    c.strokeStyle = '#a5dd9a';
    c.beginPath();
    c.arc(p.x, p.y - 22, 12, -1.57, -1.57 + clamp(D.at, 0, 1) * 6.28);
    c.stroke();
  } else {
    const hold = / \(hold F\)/.test(q.label);
    halo(c, `${hold ? 'Hold ' : ''}${keyName('f', 'foot')}: ${q.label.replace(' (hold F)', '')}`, p.x, p.y - 34, '#ffe48a', 13.5);
  }
}
