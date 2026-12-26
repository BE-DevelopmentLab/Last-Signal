// How the family's cabin and its yard look: the garden, the cellar, the woodshed, what was built there, the smoke, and what is left when it has burned.
// The rules are in cabin.js, the house itself is a model (art/blender/cabin.py), and its inside is drawn by rooms.js. Only a picture: it never changes the game or calls R()
const YARD = {
  g: null,
  // what stands in the yard, in metres from the middle of the house: [across, front, turn]
  garden: [-14.5, -10.5, 0],
  coop: [-9.2, -13.2, 0.3],
  cellar: [8.5, -13, 0],
  shed: [15.5, 3, -Math.PI / 2],
  truck: [-16, 4.5, 0.35],
  wires: 25, // how far out the warning wires run, round the middle of the yard
  puffs: 14,
};
const cabinPost = (o, m, h, x, y, z, r = 0.6) => part(o, new THREE.CylinderGeometry(r * 0.9, r, h, 8), m, x, y + h / 2, z);
const YARD_THING = {
  // rows of late greens and what is left of the corn, in raised beds
  garden(o) {
    const r = mulberry(11),
      soil = flat('#3d2f24'),
      board = surf('plank', '#8d7c66'),
      green = ['#5d7440', '#6f7f45', '#4c6238'].map(c => flat(c));
    for (const x of [-2.1, 0, 2.1]) {
      part(o, slab(1.3 * M, 1.1, 4.4 * M), soil, x * M, 0.4, 0);
      for (const k of [-1, 1]) {
        part(o, slab(0.35, 1.5, 4.5 * M), board, (x + k * 0.68) * M, 0.55, 0);
        part(o, slab(1.4 * M, 1.5, 0.35), board, x * M, 0.55, k * 2.24 * M);
      }
      for (let v = -1.9; v <= 1.95; v += 0.48)
        for (const k of [-0.33, 0.33]) {
          if (r() < 0.14) continue;
          const px = (x + k + (r() - 0.5) * 0.1) * M,
            pz = (v + (r() - 0.5) * 0.1) * M;
          if (x > 1) {
            // corn, dry since September
            part(o, new THREE.CylinderGeometry(0.1, 0.16, 6 + r() * 2.5, 5), flat('#b09a62'), px, 4, pz).rotation.set((r() - 0.5) * 0.2, 0, (r() - 0.5) * 0.2);
            for (let i = 0; i < 4; i++) part(o, slab(2.2, 0.06, 0.45), flat('#a8925c'), px, 2.4 + i * 1.3, pz).rotation.set(0.2, r() * 6, 0.5 - r());
          } else
            for (let i = 0; i < 6; i++) {
              const a = i * 1.05 + r(),
                q = part(o, slab(1.15, 0.08, 0.75), green[(r() * 3) | 0], px + Math.cos(a) * 0.5, 1.35 + r() * 0.25, pz + Math.sin(a) * 0.5);
              q.rotation.set(0, -a, 0.5);
            }
        }
    }
  },
  coop(o) {
    const wd = surf('plank', '#a3876a');
    for (const x of [-1, 1]) for (const z of [-0.7, 0.7]) part(o, slab(0.4, 3, 0.4), wd, x * M, 1.5, z * M);
    part(o, slab(2.3 * M, 5, 1.6 * M), wd, 0, 5, 0);
    part(o, slab(2.7 * M, 0.35, 2.1 * M, 11), surf('metal', '#8f7a68'), 0, 8.1, 0).rotation.x = 0.16;
    part(o, slab(1.6, 2.2, 0.2), flat('#1d1a17'), -2, 4.4, 0.81 * M);
    part(o, slab(1.5, 0.2, 5.4), wd, -2, 1.7, 1.28 * M).rotation.x = 0.62;
    // the hens
    for (const [x, z, a, c] of [
      [-4, 9, 0.4, '#8d4f30'],
      [1, 11, 2, '#c9bfae'],
      [4.5, 8, 4, '#6b4330'],
    ]) {
      const h = new THREE.Group();
      h.position.set(x, 0, z);
      h.rotation.y = a;
      part(h, new THREE.SphereGeometry(0.75, 8, 6), flat(c), 0, 1.1, 0).scale.set(0.8, 0.85, 1.15);
      part(h, new THREE.SphereGeometry(0.36, 7, 5), flat(c), 0, 1.95, 0.7);
      part(h, slab(0.14, 0.35, 0.4), flat('#a5382c'), 0, 2.3, 0.75);
      part(h, slab(0.3, 0.9, 0.7), flat(c), 0, 1.7, -0.75).rotation.x = -0.6;
      for (const k of [-0.25, 0.25]) part(h, slab(0.1, 0.7, 0.1), flat('#b08a3a'), k, 0.3, 0);
      o.add(h);
    }
  },
  // a door in a bank of earth, with stones on both sides
  cellar(o) {
    const stone = surf('rock', '#a39d92'),
      wd = surf('plank', '#7d6a54'),
      hump = part(o, new THREE.SphereGeometry(1, 24, 12, 0, 6.2832, 0, 1.5708), surf('ground' in RL.skins ? 'ground' : 'rock', '#6d6a4c'), 0, -0.6, -1.4 * M);
    hump.scale.set(2.9 * M, 1.95 * M, 3 * M);
    for (const k of [-1, 1]) {
      for (let i = 0; i < 4; i++) part(o, rbox(2.2, 2.3, 4 - i * 0.4, 0.35), stone, k * (4.2 + (i % 2) * 0.3), 1 + i * 2.1, 5.6 - i * 0.5);
    }
    part(o, rbox(11, 1.8, 3.6, 0.3), stone, 0, 9.2, 4.4);
    part(o, slab(6.4, 8.4, 0.5), wd, 0, 4.2, 5.2);
    for (const y of [2, 6.6]) part(o, slab(6.2, 0.8, 0.3), surf('plank', '#64533f'), 0, y, 5.6);
    part(o, slab(0.4, 1, 0.5), flat('#2c2722'), 2.4, 4.6, 5.7);
  },
  shed(o) {
    const pole = surf('bark', '#b3a083'),
      ends = flat('#c4a676'),
      r = mulberry(5);
    for (const x of [-2.3, 0, 2.3]) for (const z of [-0.8, 0.8]) cabinPost(o, pole, z > 0 ? 11 : 9.4, x * M, 0, z * M, 0.45);
    part(o, slab(5.5 * M, 0.4, 2.6 * M, 11), surf('metal', '#8c8077'), 0, 10.5, 0).rotation.x = -0.19;
    for (let i = 0; i < 26; i++)
      for (let j = 0; j < 7 - ((i * 7) % 3); j++) {
        const x = -2.15 * M + i * 0.88,
          y = 0.6 + j * 0.92,
          c = 0.42 + r() * 0.08;
        part(o, new THREE.CylinderGeometry(c, c, 5.4, 6), pole, x + (j % 2) * 0.4, y, 0).rotation.x = Math.PI / 2;
        part(o, new THREE.CylinderGeometry(c * 0.9, c * 0.9, 5.5, 6), ends, x + (j % 2) * 0.4, y, 0).rotation.x = Math.PI / 2;
      }
    cabinPost(o, pole, 2.6, 0, 0, 2 * M, 1.6);
    part(o, slab(0.3, 5, 0.3), surf('plank', '#a5855c'), 1, 4.6, 2 * M).rotation.z = -0.5;
    part(o, slab(1.6, 0.8, 0.3), flat('#5f6266'), 0, 2.9, 2 * M);
  },
  // the family's second truck, out of sight under canvas and cut branches until there is a road worth driving
  truck(o) {
    const pts = [
        // the roof line from the nose to the tailgate, metres along and up
        [-2.9, 0.35],
        [-2.75, 1.12],
        [-1.35, 1.28],
        [-0.75, 1.9],
        [0.75, 1.92],
        [1, 1.42],
        [2.7, 1.38],
        [2.95, 0.4],
      ],
      n = 28,
      m = 12,
      g = new THREE.PlaneGeometry(1, 1, n, m),
      a = g.attributes.position,
      top = u => {
        const i = Math.max(
          1,
          pts.findIndex(p => p[0] >= u),
        );
        return lerp(pts[i - 1][1], pts[i][1], (u - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
      };
    for (let i = 0; i < a.count; i++) {
      const u = lerp(-2.95, 2.95, a.getX(i) + 0.5),
        s = a.getY(i) * 2, // -1 to 1 across
        t = Math.abs(s),
        h = top(Math.min(2.94, Math.max(-2.89, u))),
        side_ = clamp((t - 0.62) / 0.38, 0, 1),
        fold = Math.sin(u * 7 + s * 3) * 0.035 + Math.sin(u * 17) * 0.02;
      a.setXYZ(i, u * M, lerp(h - t * t * 0.12, 0.12, side_ ** 1.3) * M + fold * M * 0.6, Math.sign(s) * lerp(t * 1.5, 1.08 + fold, side_) * M);
    }
    g.computeVertexNormals();
    part(o, g, surf('camo', '#a9a98c', { side: THREE.DoubleSide }), 0, 0, 0);
    for (const x of [-1.9, 1.85])
      for (const k of [-1, 1]) part(o, new THREE.CylinderGeometry(1.95, 1.95, 1.2, 14), flat('#1b1a19'), x * M, 1.9, k * 0.85 * M).rotation.x = Math.PI / 2;
    const r = mulberry(8);
    for (let i = 0; i < 9; i++) {
      const u = (r() - 0.5) * 5,
        b = part(o, slab(6, 0.12, 2.2), flat(['#4d5a34', '#5b5a36', '#66552f'][i % 3]), u * M, top(u) * M + 0.4, (r() - 0.5) * 7);
      b.rotation.set((r() - 0.5) * 0.4, r() * 6, (r() - 0.5) * 0.3);
    }
  },
  trench(o) {
    const { long, thick, high } = CABIN.trench,
      soil = flat('#5a4634'),
      pole = surf('bark', '#a8957a'),
      r = mulberry(3);
    part(o, slab(long * M, 0.1, 1.5 * M), flat('#3a2d22'), 0, 0.1, -1.1 * M);
    const bank = part(o, new THREE.SphereGeometry(1, 20, 9, 0, 6.2832, 0, 1.5708), soil, 0, -0.3, 0.35 * M);
    bank.scale.set(long * 0.56 * M, high * 0.95 * M, thick * 1.25 * M);
    for (let i = 0; i < 3; i++) {
      const q = part(o, new THREE.CylinderGeometry(0.75, 0.8, long * (1 - i * 0.03) * M, 9), pole, (r() - 0.5) * 1.5, 0.75 + i * 1.42, -0.35 * M);
      q.rotation.z = Math.PI / 2;
    }
    for (const x of [-0.42, 0, 0.42]) cabinPost(o, pole, high * M + 0.6, x * long * M, 0, -0.35 * M - 1, 0.4);
  },
  lookout(o) {
    const { tall, wide } = CABIN.lookout,
      bark = surf('bark', '#9d8c76'),
      wd = surf('plank', '#94806a'),
      t = tall * M,
      w = (wide * M) / 2;
    part(o, new THREE.CylinderGeometry(1.5, 2.4, t + 26, 12), bark, 0, (t + 24) / 2, 0);
    const r = mulberry(21);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        y = t + 6 + i * 2.1,
        L = 11 - i * 0.7;
      beam(o, V3(0, y, 0), V3(Math.cos(a) * L, y + 4, Math.sin(a) * L), 0.35, bark, 5);
      for (let k = 0; k < 7; k++) {
        const f = 0.45 + k * 0.1,
          q = part(
            o,
            slab(3.6, 0.14, 2.6),
            flat(['#8a6a34', '#7d5a2c', '#6d6a38'][(r() * 3) | 0]),
            Math.cos(a) * L * f,
            y + 4 * f + r() * 1.6 - 0.4,
            Math.sin(a) * L * f,
          );
        q.rotation.set(r() - 0.5, r() * 6, r() - 0.5);
      }
    }
    part(o, slab(w * 2, 0.6, w * 2), wd, 0, t, 0);
    for (const a of [0.785, 2.356, 3.927, 5.498]) {
      beam(o, V3(0, t - 9, 0), V3(Math.cos(a) * w * 1.2, t, Math.sin(a) * w * 1.2), 0.35, bark, 5);
      part(o, slab(0.5, 5.4, 0.5), wd, Math.cos(a) * w * 1.36, t + 2.6, Math.sin(a) * w * 1.36);
    }
    for (const k of [0, 1, 2, 3])
      for (const y of [2.4, 4.8]) {
        if (k === 0 && y < 3) continue;
        const q = part(o, slab(w * 2, 0.5, 0.3), wd, Math.sin(k * 1.571) * w, t + y, Math.cos(k * 1.571) * w);
        q.rotation.y = k * 1.571;
      }
    for (const k of [-1, 1]) beam(o, V3(k * 1.3, 0, w + 2.2), V3(k * 1.3, t + 1.5, w + 0.3), 0.25, bark, 5);
    for (let y = 1.6; y < t; y += 1.8) part(o, slab(2.8, 0.3, 0.3), wd, 0, y, w + 2.2 - (y / t) * 1.9);
  },
  // heavy planks on both sides of every window, swung half shut
  shutters(o) {
    const wd = surf('plank', '#5f4c39'),
      iron = flat('#2b2a28'),
      { w, d } = CABIN_HOUSE,
      lift = CABIN_AT.h - hAt(CABIN_AT.x, CABIN_AT.y);
    for (const [f, at, wide] of INSIDE.cabin.panes) {
      const t = new THREE.Group(),
        [x, z, a] = { front: [at, d, 0], back: [at, -d, Math.PI], left: [-w, at, -Math.PI / 2], right: [w, at, Math.PI / 2] }[f];
      t.position.set(x * M, lift + 1.55 * M, z * M);
      t.rotation.y = a;
      o.add(t);
      for (const k of [-1, 1]) {
        const h = new THREE.Group();
        h.position.set(k * (wide / 2 + 0.06) * M, 0, 0.16 * M);
        h.rotation.y = k * 0.95;
        t.add(h);
        part(h, slab(wide * 0.5 * M, 1.3 * M, 0.4), wd, -k * wide * 0.25 * M, 0, 0);
        for (const y of [-0.42, 0.42]) part(h, slab(wide * 0.46 * M, 0.55, 0.3), iron, -k * wide * 0.25 * M, y * M, 0.3);
      }
    }
  },
};
function cabinYard() {
  // puts it all on the ground once, when the valley is made
  const p = placer(CABIN_AT.r, CABIN_AT.x, CABIN_AT.y),
    put = (k, w, d, h, m = 'wood') => (w ? p.wall(...YARD[k], YARD_THING[k], w, d, h, m) : p.put(...YARD[k], YARD_THING[k])),
    pick_ = [];
  put('garden');
  put('coop', 2.4, 1.7, 1.7);
  put('cellar', 5, 5, 1.7, 'hard');
  put('shed', 5, 1.7, 2);
  put('truck', 5.8, 2, 1.7, 'car');
  // a fence against the deer, with the gate toward the house
  const [gu, gv] = YARD.garden;
  for (const [u, v, turn, n] of [
    [0, 3.3, 0, 5],
    [0, -3.3, 0, 5],
    [-4.3, 0, Math.PI / 2, 4],
    [4.3, 0, Math.PI / 2, 4],
  ])
    for (let i = 0; i < n; i++) {
      if (u > 0 && i === 1) continue;
      const s = (i - (n - 1) / 2) * 1.72,
        q = p.put(gu + u + (turn ? 0 : s), gv + v + (turn ? s : 0), turn, o => pick_.push(o));
      HURDLES.push({ x: q.x, y: q.y, w: 4.3, d: 0.25, r: CABIN_AT.r + turn, h: 4.4, m: 'fence' });
    }
  crowd(p.g, 'picket', pick_, o => {
    const m = surf('plank', '#a99c86');
    for (const x of [-2.2, 2.2]) part(o, slab(0.5, 4.6, 0.5), m, x, 1.9, 0);
    for (const y of [1.5, 3.3]) part(o, slab(8.6, 0.5, 0.3), m, 0, y, 0);
  });
  YARD.g = p.done();
  // what is there only once it has been built
  YARD.built = {};
  const later = (k, f) => {
    const q = placer(CABIN_AT.r, CABIN_AT.x, CABIN_AT.y);
    f(q);
    YARD.built[k] = q.done();
    YARD.built[k].visible = false;
  };
  later('trench', q => CABIN.trench.at.forEach(([u, v, a]) => q.put(u, v, a, YARD_THING.trench)));
  later('lookout', q => q.put(...CABIN.lookout.at, 2.2, YARD_THING.lookout));
  later('shutters', q => {
    const o = new THREE.Group();
    YARD_THING.shutters(o);
    o.position.y = 0;
    q.g.add(o);
  });
  later('wires', q => {
    // a line at the height of a shin round the clearing, with cans on it
    const n = 26,
      iron = flat('#4a4a46'),
      can = flat('#a8a59a'),
      mid = CABIN.behind / M,
      L = Array.from({ length: n + 1 }, (_, i) => {
        const a = (i / n) * 6.2832,
          e = q.to(Math.sin(a) * YARD.wires, mid + Math.cos(a) * YARD.wires - 6);
        return wetAt(e.x, e.y) || riverD(e.x, e.y) < RIVER_W + 4 || roadD(e.x, e.y) < 12
          ? null
          : V3(e.x - q.g.position.x, hAt(e.x, e.y) - q.g.position.y, e.y - q.g.position.z);
      });
    L.forEach((a, i) => {
      if (!a) return;
      if (i < n) part(q.g, slab(0.3, 3, 0.3), surf('bark', '#a8957a'), a.x, a.y + 1.2, a.z);
      const b = L[i + 1];
      if (!b) return;
      const A = a.clone().add(V3(0, 2.2, 0)),
        B = b.clone().add(V3(0, 2.2, 0));
      beam(q.g, A, B, 0.05, iron, 3);
      for (const f of [0.3, 0.36, 0.72]) {
        const c = A.clone().lerp(B, f);
        part(q.g, new THREE.CylinderGeometry(0.24, 0.24, 0.8, 7), can, c.x, c.y - 0.45, c.z);
      }
    });
  });
  // the house as it is when it has burned
  const h = CABIN_AT,
    o = (YARD.ruin = building('cabinburned', { standIn: drawnRuin }));
  o.position.set(h.x, h.h, h.y);
  o.rotation.y = h.r;
  o.visible = false;
  scene.add(o);
  // smoke: from the chimney while somebody lives there, and from all of it for a day after a fire
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    f = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  f.addColorStop(0, 'rgba(255,255,255,.9)');
  f.addColorStop(0.5, 'rgba(255,255,255,.35)');
  f.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = f;
  x.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(c);
  YARD.smoke = Array.from({ length: YARD.puffs }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
    s.visible = false;
    scene.add(s);
    return s;
  });
  YARD.flames = Array.from({ length: 34 }, (_, i) => {
    const q = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map,
        color: i % 3 ? '#ff6a1c' : '#ffc45a',
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    q.at = [(((i * 0.618) % 1) - 0.5) * 11.5 * M, (((i * 0.377) % 1) - 0.5) * 7 * M];
    q.visible = false;
    o.add(q);
    return q;
  });
}
// A burned house drawn in code, for when its model has not arrived
function drawnRuin() {
  const o = new THREE.Group(),
    coal = flat('#191614');
  part(o, slab(13 * M, 0.5, 8.5 * M), flat('#2a2522'), 0, 0.2, 0);
  for (const [u, v, w, d, h, m] of CABIN.ruin) part(o, slab(w * M, h * M, d * M), m === 'hard' ? surf('rock', '#847d74') : coal, u * M, (h * M) / 2, v * M);
  for (let i = 0; i < 8; i++) {
    const q = part(o, slab(4.5 * M, 0.9, 0.9), coal, ((i * 0.618) % 1) * 8 * M - 4 * M, 1.6, ((i * 0.38) % 1) * 6 * M - 3 * M);
    q.rotation.set(0, i * 1.3, 0.12 * (i % 3));
  }
  weld(o);
  return o;
}
// Whole logs with crossed corners, a tin roof that runs out over the porch, and a stone chimney at the back
Object.assign(DRAWN, {
  logs({ o, w, d, H, box }) {
    const log = surf('bark', '#a98d6b'),
      tin = surf('metal', '#8fa198'),
      hb = 2.75 * M,
      deep = STRUCT.cabin.porch * M,
      L = (x, y, z, len, turn) => {
        const q = part(o, new THREE.CylinderGeometry(0.72, 0.72, len, 8), log, x, y, z);
        q.rotation.set(turn ? Math.PI / 2 : 0, 0, turn ? 0 : Math.PI / 2);
      };
    for (let y = 0.8; y < hb; y += 1.36)
      for (const k of [-1, 1]) {
        L(0, y, (k * d) / 2, w + 2.4, 0);
        L((k * w) / 2, y + 0.68, 0, d + 2.4, 1);
      }
    box(w - 1, hb, d - 1, flat('#5a4a38'), 0, hb / 2, 0);
    const rise = H - hb,
      a = Math.atan2(rise, d / 2),
      sl = Math.hypot(d / 2 + 2, rise * (1 + 4 / d)),
      gable = new THREE.Shape();
    for (const k of [-1, 1]) box(w + 4, 0.5, sl, tin, 0, hb + rise / 2 - 0.3, k * (d / 4 + 1), 11).rotation.x = k * a;
    box(w + 4, 0.5, deep + 3, tin, 0, hb - 1.4, d / 2 + deep / 2 + 0.6, 11).rotation.x = 0.17;
    gable.moveTo(-d / 2, 0);
    gable.lineTo(0, rise);
    gable.lineTo(d / 2, 0);
    for (const k of [-1, 1])
      part(o, new THREE.ShapeGeometry(gable), surf('plank', '#8d7558', { side: THREE.DoubleSide }), (k * w) / 2, hb, 0).rotation.y = Math.PI / 2;
    box(w, 0.8, deep, surf('plank', '#a08c70'), 0, 0.5, d / 2 + deep / 2);
    for (let i = 0; i < 6; i++) box(0.9, hb - 1.6, 0.9, log, ((i / 5 - 0.5) * (w - 1.5)) | 0, (hb - 1.6) / 2, d / 2 + deep - 0.6);
    for (const [f, at, wide] of INSIDE.cabin.panes) {
      const [x, z, r] = {
          front: [at * M, d / 2, 0],
          back: [at * M, -d / 2, Math.PI],
          left: [-w / 2, at * M, -Math.PI / 2],
          right: [w / 2, at * M, Math.PI / 2],
        }[f],
        q = part(o, new THREE.PlaneGeometry(wide * M, 1.2 * M), surf('window'), x + Math.sin(r) * 0.85, 1.55 * M, z + Math.cos(r) * 0.85);
      q.rotation.y = r;
    }
    part(o, new THREE.PlaneGeometry(1.1 * M, 2.05 * M), surf('door', '#5d7c78'), 0, 1.05 * M, d / 2 + 0.85);
    part(o, new THREE.PlaneGeometry(1 * M, 2 * M), surf('door', '#a5886a'), 1.7 * M, 1.03 * M, -d / 2 - 0.85).rotation.y = Math.PI;
    box(1.5 * M, H + 1.1 * M, 0.95 * M, surf('rock', '#a39d92'), -1.75 * M, (H + 1.1 * M) / 2, -d / 2 - 2);
  },
});
// What is true close up, and what your people believe on the map
const cabinShown = () => (UI.field || revealed() ? G.cabin.st : cabinBelieved()),
  cabinBurns = () => G.cabin.st === 'burned' && G.t - G.cabin.t < CABIN.burns[0];
function cabinView(room) {
  kinStones();
  if (!YARD.g || !G.cabin) return;
  const st = cabinShown(),
    show = !STAGE,
    h = CABIN_HOUSE,
    shell = (h.shell || SOLIDS.find(s => s.built === h.i) || {}).o,
    k = G.cabin,
    // on the map the things in the yard stay until somebody brings the news
    has = !Object.keys(k.built).length && k.was && st !== k.st ? k.was : k.built,
    now = performance.now() / 1000;
  YARD.g.visible = show;
  for (const q in YARD.built) YARD.built[q].visible = show && !!has[q] && (q !== 'shutters' || (st !== 'burned' && room !== h));
  if (shell) {
    shell.visible = show && st !== 'burned' && room !== h;
    shell.traverse(o => {
      if (o.material === RL.mat.lamp) o.visible = st === 'home' || st === 'post';
    });
  }
  if (ROOM.group.has(h)) ROOM.group.get(h).visible = show && room === h;
  YARD.ruin.visible = show && st === 'burned';
  const old = G.t - (k.t ?? -1e9),
    burnt = st === 'burned' && k.st === 'burned' && old < CABIN.burns[1],
    fire = burnt && cabinBurns(),
    lit_ = st === 'home' || st === 'post',
    n = !show ? 0 : fire ? YARD.puffs : burnt ? 9 : lit_ ? 6 : 0,
    day_ = daylight(),
    top = CABIN_AT.h;
  YARD.flames.forEach((q, i) => {
    q.visible = fire;
    if (!fire) return;
    // each tongue of fire climbs, narrows and goes out, and starts again
    const u = (now * (0.7 + (i % 5) * 0.12) + i * 0.29) % 1,
      big = 5 + (i % 4) * 2.2;
    q.position.set(q.at[0] + Math.sin(now * 3 + i) * u * 1.5, 1 + big * (0.3 + u * 1.1), q.at[1]);
    q.scale.set(big * (1 - u * 0.7), big * (1.3 + u * 0.6), 1);
    q.material.opacity = 0.75 * (1 - u) * Math.min(1, u * 6);
  });
  YARD.smoke.forEach((s, i) => {
    s.visible = i < n;
    if (i >= n) return;
    const u = (now * (fire ? 0.12 : 0.09) + i / n) % 1,
      x = burnt ? (((i * 0.618) % 1) - 0.5) * 9 * M : -1.75 * M,
      z = burnt ? (((i * 0.377) % 1) - 0.5) * 5 * M : -4.9 * M,
      up_ = burnt ? 4 : 7.4 * M,
      size = burnt ? lerp(14, fire ? 85 : 55, u) : lerp(4, 24, u);
    s.position.set(CABIN_AT.x + x + u * u * 60, top + up_ + u * (burnt ? 130 : 70), CABIN_AT.y + z + u * u * 26);
    s.scale.setScalar(size);
    s.material.color.set(burnt ? (fire ? '#2b2723' : '#6d6862') : '#b9b9b5').multiplyScalar(lerp(0.16, 1, day_));
    s.material.opacity = (burnt ? 0.6 : 0.3) * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.05)) ** 0.8;
  });
}
