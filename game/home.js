// The first part of the story, 36 hours before the blackout: a street in Valley Township, Pennsylvania, a house, and a truck.
// It is a stage of its own. While STAGE is set (world.js), hAt, roads, woods and water answer for this street and not for the valley,
// the valley is left out of the picture, and SOLIDS holds only what stands here. intro.js decides what happens on it.
// The street is invented. It is not a real address.
const HOME = { x: 7800, y: 700, ground: 300, grp: null, solids: null, saved: null, h: null, truck: null, door: null, hidden: [] };
const homeAt = (x, y) => [HOME.x + x, HOME.y + y];
// In map metres from the end of the street
const STREET = [
    [-30, 0],
    [380, 0],
    [500, 22],
    [610, 85],
    [690, 180],
    [725, 300],
    [730, 470],
    [730, 800],
  ],
  MAINROAD = [
    [-1300, 800],
    [2300, 800],
  ],
  STREET_W = 19, // half the width
  RANCH = [60, -92];

// ---- The lie of the land ----
const homeRoads = [];
function streetD(x, y) {
  // to the middle of the nearest road
  let best = 1e9;
  for (const [a, b] of homeRoads) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t));
  }
  return best;
}
const homeStage = {
  h: (x, y) => {
    const u = x - HOME.x,
      v = y - HOME.y,
      k = clamp((streetD(u, v) - 260) / 700, 0, 1);
    return HOME.ground + k * k * (3 - 2 * k) * (34 + 26 * Math.sin(u / 310 + 1) * Math.cos(v / 270) + 12 * Math.sin(u / 97) * Math.sin(v / 113 + 2));
  },
  road: (x, y) => Math.max(0, Math.min(streetD(x - HOME.x, y - HOME.y), driveD(x - HOME.x, y - HOME.y)) - 6),
};
const homeDrives = []; // [x, y, x, y] down the middle of each driveway
const driveD = (x, y) =>
  homeDrives.some(q => x > Math.min(q[0], q[2]) - 13 && x < Math.max(q[0], q[2]) + 13 && y > Math.min(q[1], q[3]) && y < Math.max(q[1], q[3])) ? 0 : 1e9;

// ---- Building it, once ----
function buildHome() {
  const g = (HOME.grp = new THREE.Group()),
    keep = SOLIDS.splice(0), // what stands here is collected by itself
    r = mulberry(36),
    M5 = LIFE,
    X = x => HOME.x + x,
    Y = y => HOME.y + y,
    add = (o, x, y, turn = 0, lift = 0) => {
      o.position.set(X(x), hAt(X(x), Y(y)) + lift, Y(y));
      o.rotation.y = turn;
      g.add(o);
      return o;
    };
  homeRoads.length = homeDrives.length = 0;
  for (const L of [STREET, MAINROAD]) for (let i = 1; i < L.length; i++) homeRoads.push([L[i - 1], L[i]]);

  // lawns, worn and wintry
  const lawn = cvs(512, 512, (c, w, h) => {
      c.fillStyle = '#7d7b52';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 15000; i++) {
        c.fillStyle = ['#8a865a', '#6c6f45', '#97906a', '#5d633d', '#a39a74'][(r() * 5) | 0];
        c.globalAlpha = 0.35 + r() * 0.4;
        c.fillRect(r() * w, r() * h, 1 + r() * 1.5, 3 + r() * 6);
      }
    }),
    size = 5200,
    geo = new THREE.PlaneGeometry(size, size, 130, 130);
  geo.rotateX(-Math.PI / 2);
  const P_ = geo.attributes.position,
    C = new Float32Array(P_.count * 3);
  for (let i = 0; i < P_.count; i++) {
    const x = P_.getX(i) + X(400),
      y = P_.getZ(i) + Y(300),
      n = 0.86 + 0.2 * vn(x * 0.013, y * 0.013) + 0.1 * vn(x * 0.05, y * 0.05);
    P_.setY(i, hAt(x, y));
    C.set([n, n * 0.99, n * 0.93], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
  geo.computeVertexNormals();
  const land = new THREE.Mesh(geo, lit(new THREE.MeshLambertMaterial({ map: texOf(lawn, [size / 60, size / 60]), vertexColors: true }), 'homeland'));
  land.position.set(X(400), 0, Y(300));
  land.receiveShadow = true;
  g.add(land);

  // roads: a ribbon along the line, with pale curbs
  const tar = cvs(256, 256, (c, w, h) => {
      c.fillStyle = '#56575a';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) {
        c.fillStyle = ['#64656a', '#494a4d', '#707174', '#3f4042'][(r() * 4) | 0];
        c.globalAlpha = 0.5;
        c.fillRect(r() * w, r() * h, 1.5, 1.5);
      }
    }),
    tarMat = lit(new THREE.MeshLambertMaterial({ map: texOf(tar, [1, 1]) }), 'homeroad'),
    curbMat = lit(new THREE.MeshLambertMaterial({ color: '#a9a69c' }), 'homecurb'),
    paint = lit(new THREE.MeshLambertMaterial({ color: '#d9c35a' }), 'homepaint'),
    white = lit(new THREE.MeshLambertMaterial({ color: '#dcdcd4' }), 'homewhite'),
    ribbon = (L, off, wide, lift, mat, gaps) => {
      const p = [],
        uv = [],
        ix = [],
        D = [];
      let far = 0;
      for (let i = 1; i < L.length; i++) far += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
      for (let d = 0; d <= far; d += 12) D.push(d);
      D.push(far - 0.01);
      D.forEach((d, i) => {
        const a = smoothAlong(L, d);
        for (const s of [-1, 1]) {
          const w = off + (s * wide) / 2,
            x = X(a.x + Math.cos(a.h) * w),
            y = Y(a.y - Math.sin(a.h) * w);
          p.push(x, hAt(x, y) + lift, y);
          uv.push(w / 24, d / 24);
        }
        if (i && !(gaps && gaps(d, a))) {
          const k = i * 2;
          ix.push(k - 2, k, k - 1, k - 1, k, k + 1);
        }
      });
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      q.setIndex(ix);
      q.computeVertexNormals();
      if (q.attributes.normal.getY(0) < 0) {
        ix.reverse();
        q.setIndex(ix);
        q.computeVertexNormals();
      }
      const o = new THREE.Mesh(q, mat);
      o.receiveShadow = true;
      g.add(o);
    };
  ribbon(MAINROAD, 0, 48, 0.25, tarMat);
  ribbon(STREET, 0, STREET_W * 2, 0.32, tarMat);
  const atMain = (d, a) => a.y > 772;
  for (const s of [-1, 1]) {
    ribbon(STREET, s * (STREET_W + 0.6), 1.4, 0.75, curbMat, atMain);
    ribbon(MAINROAD, s * 0.9, 0.7, 0.42, paint);
    ribbon(MAINROAD, s * 21, 0.7, 0.42, white, (d, a) => s < 0 && Math.abs(a.x - 730) < 26);
  }
  // the round end of the street
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(46, 46, 0.3, 36), tarMat);
  add(ring, -40, 0, 0, 0.2).receiveShadow = true;

  const slabOn = (x0, y0, x1, y1, mat, lift = 0.36) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1 - x0), 0.3, Math.abs(y1 - y0)), mat);
    o.receiveShadow = true;
    return add(o, (x0 + x1) / 2, (y0 + y1) / 2, 0, lift);
  };
  // the line you stop at
  slabOn(731, 768, 731 + STREET_W - 2, 771, white, 0.3);
  slabOn(731 - STREET_W + 2, 768, 730, 771, white, 0.3);

  // ---- Houses ----
  const pads = lit(new THREE.MeshLambertMaterial({ color: '#9b9890' }), 'homepad'),
    taken = [],
    house = (kind, x, y, turn, tint, seed) => {
      const S = STRUCT[kind],
        o = add(building(kind, { color: tint, standIn: () => homeStandIn(S), lights: 0.55, seed }), x, y, turn);
      taken.push([x, y, Math.hypot(S.w, S.d) * M5 * 0.5]);
      return { o, w: S.w * M5, d: S.d * M5 };
    },
    drive = (x, y, turn, u, v, wide = 11, far = 0) => {
      // from the house down to the road, straight along the way it looks
      const px = x + Math.cos(turn) * u * M5 + Math.sin(turn) * v * M5,
        py = y - Math.sin(turn) * u * M5 + Math.cos(turn) * v * M5,
        L = far || 92 - v * M5 - STREET_W + 3,
        o = new THREE.Mesh(new THREE.BoxGeometry(wide * 2, 0.3, L), pads);
      o.receiveShadow = true;
      add(o, px + (Math.sin(turn) * L) / 2, py + (Math.cos(turn) * L) / 2, turn, 0.3);
      taken.push([px + (Math.sin(turn) * L) / 2, py + (Math.cos(turn) * L) / 2, 30]);
      return { x: px, y: py };
    },
    car = (kind, color, state, x, y, turn) => {
      const o = add(vehicle(kind, color, state), x, y, turn);
      o.scale.setScalar(CAR_LIFE);
      solid(o, X(x), Y(y), VEHICLES[kind].l * CAR_K, VEHICLES[kind].w * CAR_K, 8, turn, 'car');
    };

  // yours
  const own = house('ranch', RANCH[0], RANCH[1], 0, '', 3),
    b = { kind: 'ranch', at: 'HOME', x: X(RANCH[0]), y: Y(RANCH[1]), r: 0, w: own.w / 2, d: own.d / 2, h: HOME.ground };
  HOME.h = { b, i: 'home', plan: INSIDE.ranch, w: 12, d: 4.5, shell: { o: own.o, h: 25, x: b.x, y: b.y, w: b.w, d: b.d, r: 0, m: 'wood' } };
  drive(RANCH[0], RANCH[1], 0, 8.5, 4.5, 14);
  homeDrives.push([RANCH[0] + 42.5, RANCH[1] - 25, RANCH[0] + 42.5, 0]);
  slabOn(RANCH[0] - 18, RANCH[1] + 24, RANCH[0] - 12, -STREET_W, pads, 0.3);

  // the others, on both sides, each looking at the road
  let far = 0;
  for (let i = 1; i < STREET.length; i++) far += Math.hypot(STREET[i][0] - STREET[i - 1][0], STREET[i][1] - STREET[i - 1][1]);
  const KIND = ['colonial', 'cape', 'colonial', 'ranch', 'cape', 'colonial', 'ranch'],
    TINT = ['', '#bfb3a0', '#9fb0b4', '#b6b99f', '#c2bcae', '#a9a3a0'],
    PARKED = [
      ['sedan', '#7d8a94', 'kept'],
      ['van', '', ''],
      ['sedan', '#8a5a4c', 'kept'],
      ['pickup', '#a3b0a8', 'kept'],
      ['sedan', '#5f6b5c', 'kept'],
    ];
  let n = 0;
  for (const side of [1, -1])
    for (let d = side > 0 ? 62 : 262; d < far - 90; d += 146) {
      const a = smoothAlong(STREET, d),
        x = a.x + Math.cos(a.h) * side * 92,
        y = a.y - Math.sin(a.h) * side * 92,
        turn = Math.atan2(a.x - x, a.y - y),
        kind = KIND[n % KIND.length],
        S = STRUCT[kind];
      if (y > 690 || streetD(x, y) < 86 || taken.some(q => Math.hypot(q[0] - x, q[1] - y) < 118)) continue;
      const q = house(kind, x, y, turn, TINT[n % TINT.length], n * 7 + 5);
      solid(q.o, X(x), Y(y), q.w, q.d, S.h * M5, turn, kind === 'cape' ? 'hard' : 'wood');
      const u = { colonial: 5.75, ranch: 8.5, cape: 8.6 }[kind],
        p = drive(x, y, turn, u, kind === 'cape' ? -2 : S.d / 2, 10);
      if (n % 3 !== 1) {
        const c = PARKED[n % PARKED.length];
        car(c[0], c[1], c[2], p.x + Math.sin(turn) * 24, p.y + Math.cos(turn) * 24, turn + Math.PI / 2 + (n % 2) * Math.PI);
      }
      // a mailbox at the end of the drive
      const mx = p.x + Math.sin(turn) * (92 - (S.d / 2) * M5 - STREET_W - 4) + Math.cos(turn) * 15,
        my = p.y + Math.cos(turn) * (92 - (S.d / 2) * M5 - STREET_W - 4) - Math.sin(turn) * 15;
      if (streetD(mx, my) > STREET_W + 1) add(building('mailbox', { lights: 0 }), mx, my, turn);
      n++;
    }
  add(building('mailbox', { lights: 0 }), RANCH[0] + 60, -STREET_W - 4, 0);

  // ---- Signs, wires, lamps ----
  const post = (x, y, turn, board) => {
      const o = new THREE.Group();
      part(o, new THREE.CylinderGeometry(0.22, 0.22, 13, 6), flat('#7b8084'), 0, 6.5, -0.3);
      board(o);
      add(o, x, y, turn);
      solid(o, X(x), Y(y), 1.2, 1.2, 13, 0, 'wood');
    },
    print = (w, h, f) => new THREE.MeshLambertMaterial({ map: texOf(cvs(w, h, f)), transparent: true });
  post(730 - STREET_W - 7, 762, Math.PI, o => {
    const t = part(o, new THREE.CylinderGeometry(2.1, 2.1, 0.12, 8), flat('#a5241c'), 0, 12, 0);
    t.rotation.set(Math.PI / 2, Math.PI / 8, 0, 'XYZ');
    part(
      o,
      new THREE.PlaneGeometry(3.4, 1.5),
      print(256, 112, c => {
        c.fillStyle = '#f2f0ea';
        c.font = '700 96px Arial, sans-serif';
        c.textAlign = 'center';
        c.fillText('STOP', 128, 92, 250);
      }),
      0,
      12,
      0.1,
    );
  });
  // the sign of the township, by the main road
  const sign = new THREE.Group();
  for (const s of [-1, 1]) part(sign, slab(1, 9, 1), surf('plank', '#5d4a37'), s * 8, 4.5, 0);
  part(sign, slab(17, 6, 0.6), flat('#22402f'), 0, 6, 0);
  for (const s of [1, -1]) {
    const face = part(
      sign,
      new THREE.PlaneGeometry(16, 5.4),
      print(1024, 346, c => {
        c.strokeStyle = c.fillStyle = '#e9dfbf';
        c.lineWidth = 10;
        c.strokeRect(16, 16, 992, 314);
        c.textAlign = 'center';
        c.font = '600 128px Georgia, serif';
        c.fillText('Valley Township', 512, 168, 930);
        c.font = '400 70px Georgia, serif';
        c.fillText('Chester County, Pennsylvania', 512, 268, 930);
      }),
      0,
      6,
      s * 0.36,
    );
    if (s < 0) face.rotation.y = Math.PI;
  }
  add(sign, 640, 762, 0.15);
  solid(sign, X(640), Y(762), 18, 2, 9, 0.15, 'wood');
  for (let x = -700; x < 1900; x += 210) {
    if (Math.abs(x - 730) < 40) continue;
    add(building('powerpole', { lights: 0 }), x, 836, 0);
    solid(new THREE.Object3D(), X(x), Y(836), 2, 2, 40, 0, 'wood');
  }

  // ---- Trees: most of them bare, for it is February ----
  HOME.trees = [];
  const free = (x, y, pad) => streetD(x, y) > pad + STREET_W && !taken.some(q => Math.hypot(q[0] - x, q[1] - y) < q[2] + pad * 0.5) && driveD(x, y) > 1;
  for (let i = 0; i < 90; i++) {
    const x = r() * 1000 - 200,
      y = r() * 950 - 230;
    if (!free(x, y, 24) || HOME.trees.some(q => Math.hypot(q[0] - x, q[1] - y) < 34)) continue;
    HOME.trees.push([x, y, 0.55 + r() * 0.4, r(), r() < 0.2 ? 1 : 0]);
    solid(new THREE.Object3D(), X(x), Y(y), 3, 3, 30, 0, 'wood');
  }
  for (let i = 0; i < 1500; i++) {
    // the woods all round
    const x = r() * 3600 - 1400,
      y = r() * 3000 - 1200,
      d = streetD(x, y);
    if (d < 190 || (d < 300 && r() < 0.5) || taken.some(q => Math.hypot(q[0] - x, q[1] - y) < q[2] + 40)) continue;
    HOME.trees.push([x, y, 0.7 + r() * 0.6, r(), r() < 0.22 ? 1 : 0]);
  }
  scene.add(g);

  // ---- The garage door, shut until you sit in the truck ----
  const gd = new THREE.Group();
  for (let i = 0; i < 4; i++) part(gd, slab(4.9 * M5, 2.7, 0.5), flat('#cdc9bd'), 0, 1.4 + i * 2.8, 0);
  gd.position.set(b.x + 8.5 * M5, HOME.ground + 0.4, b.y + 4.5 * M5);
  g.add(gd);
  solid(gd, gd.position.x, gd.position.z, 4.9 * M5, 1.5, 13, 0, 'board');
  HOME.door = { o: gd, wall: SOLIDS.pop(), up: 0 };
  HOME.solids = SOLIDS.splice(0);
  SOLIDS.push(...keep);
}
// A point along a line of points, with the corners taken off so that roads bend
function smoothAlong(L, d) {
  const a = along(L, Math.max(0, d - 14)),
    b = along(L, d + 14),
    m = along(L, d);
  return { x: (a.x + b.x + 2 * m.x) / 4, y: (a.y + b.y + 2 * m.y) / 4, h: Math.atan2(b.x - a.x, b.y - a.y) };
}
// A plain house, for when there is no model
function homeStandIn(S) {
  const g = new THREE.Group(),
    w = S.w * LIFE,
    d = S.d * LIFE,
    h = S.h * LIFE * 0.62,
    shape = new THREE.Shape([new THREE.Vector2(-d / 2 - 2, 0), new THREE.Vector2(d / 2 + 2, 0), new THREE.Vector2(0, S.h * LIFE * 0.4)]),
    top = new THREE.ExtrudeGeometry(shape, { depth: w + 3, bevelEnabled: false });
  part(g, slab(w, h, d), surf('plank', '#d6d2c4'), 0, h / 2, 0);
  const o = part(g, top, flat('#4a4746'), -w / 2 - 1.5, h, 0);
  o.rotation.y = Math.PI / 2;
  part(g, slab(5, 10.5, 0.5), flat('#6d2a26'), 0, 5.5, d / 2 + 0.1);
  for (const x of [-0.36, -0.18, 0.18, 0.36]) part(g, slab(5, 7, 0.4), flat('#2b3338'), x * w, 9, d / 2 + 0.1);
  return g;
}
function plantHome() {
  // again once the trees made in Blender have arrived
  if (HOME.wood && HOME.made === !!LAND.made) return;
  if (HOME.wood) HOME.grp.remove(HOME.wood);
  HOME.made = !!LAND.made;
  const g = (HOME.wood = new THREE.Group()),
    o = new THREE.Object3D(),
    col = new THREE.Color(),
    bare = 4 - !LAND.made,
    fir = LAND.made ? 5 : 4,
    by = {};
  for (const t of HOME.trees) {
    const near = streetD(t[0], t[1]) < 230,
      k = (t[4] ? fir : bare) + '|' + (near ? 0 : 1);
    (by[k] = by[k] || []).push(t);
  }
  for (const k in by) {
    const [kind, lod] = k.split('|').map(Number),
      m = new THREE.InstancedMesh(LAND.geo.trees[kind][lod], RL.mat.tree, by[k].length);
    by[k].forEach(([x, y, s, t], i) => {
      const px = HOME.x + x,
        py = HOME.y + y;
      o.position.set(px, hAt(px, py) - 0.3, py);
      o.scale.setScalar(s);
      o.rotation.y = t * 37;
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, treeTint(col, kind, px, py, t));
    });
    m.castShadow = !lod;
    m.receiveShadow = true;
    m.frustumCulled = false;
    if (!lod) m.customDepthMaterial = LAND.depth;
    g.add(m);
  }
  HOME.grp.add(g);
}

// ---- Coming and going ----
function enterHome() {
  // called with a new game that has no trucks, posts or patrols
  if (STAGE) return;
  syncHouses();
  syncTrucks(1);
  syncHands();
  STAGE = homeStage;
  if (!HOME.grp) buildHome();
  HOME.saved = SOLIDS.splice(0);
  SOLIDS.push(...HOME.solids);
  const D = HOME.door;
  D.up = 0;
  D.go = false;
  D.o.visible = true;
  D.o.position.y = HOME.ground + 0.4;
  D.o.scale.y = 1;
  SOLIDS.push(D.wall);
  HOME.grp.visible = true;
  G.rooms = { home: { done: [] } };
  openHouse(HOME.h);
  // everything in the storeroom is in the stores, so the Kit screen works here as it does at camp
  const s = homeSpot(2.7, 0);
  Object.assign(G.camp, { x: s.x, y: s.y, food: 8, batt: 6, meds: 4, ammo: 14, parts: 0, decoys: 0, reps: 0, scanner: false, rucks: 1 });
  G.camp.radios = { ...G.camp.radios, ham: 1, frs: 2 };
  for (const k in G.camp.gear) G.camp.gear[k] = 0;
  Object.assign(G.camp.gear, { ar15: 1, rifle: 1, shotgun: 1, pistol: 1, vest: 1 });
  for (const [k, [name, load, lb]] of Object.entries(HOME_GEAR)) {
    GEAR[k] = { name: name.toLowerCase(), many: name.toLowerCase(), load };
    CARRY.lb[k] = lb;
    G.camp.gear[k] = 1;
  }
  const at = homeSpot(8.5, -0.3);
  HOME.truck = newTruck({ x: at.x, y: at.y, h: 0 }, null);
  Object.assign(HOME.truck, { kind: 'f150', color: '', state: 'kept', known: true, ours: true, fuel: 26000, cargo: { food: 0, ammo: 0, meds: 0, batt: 0 } });
}
function leaveHome() {
  if (!STAGE) return;
  G.trucks = [];
  syncTrucks(1); // takes the truck, and its wall, away
  shutHouse(HOME.h);
  G.rooms = {};
  for (const g of ROOM.group.values()) g.visible = false;
  SOLIDS.splice(0, SOLIDS.length, ...HOME.saved);
  HOME.saved = null;
  HOME.grp.visible = false;
  for (const k in HOME_GEAR) {
    delete GEAR[k];
    delete CARRY.lb[k];
  }
  STAGE = null;
  handsKey = '';
}
const homeSpot = (u, v) => spotIn(HOME.h.b, u, v);
// How far the view behind the truck has come past the front of the house, below zero while it is still inside
const homeAway = () => (F.ride ? F.ride.y - HOME.y - 6 : 1);
// The view stays inside the back wall of the garage until the truck has pulled away
const homeBack = far => (F.ride && homeAway() < 0 ? clamp(F.ride.y - HOME.y - RANCH[1] + 19, 12, far) : far);
function homeStep(dt) {
  const D = HOME.door;
  if (!D.go || D.up >= 1) return;
  // the door rolls up under the ceiling
  D.up = Math.min(1, D.up + dt / 2.6);
  D.o.scale.y = 1 - D.up * 0.98;
  D.o.position.y = HOME.ground + 0.4 + D.up * 11;
  if (D.up >= 1) {
    D.o.visible = false;
    SOLIDS.splice(SOLIDS.indexOf(D.wall), 1);
  }
}
// Only the stage is drawn. What was left out comes back after each picture, because the valley decides for itself what it shows
function homeOnly(on) {
  if (!STAGE) return;
  if (!on) {
    for (const o of HOME.hidden) o.visible = true;
    HOME.hidden = [];
    return;
  }
  plantHome();
  const keep = new Set([amb, sun, sun.target, FG, RL.sky, HOME.grp, ...Object.values(truckPool).map(q => q.o), ROOM.group.get(HOME.h)]);
  for (const o of scene.children)
    if (o.visible && !keep.has(o)) {
      o.visible = false;
      HOME.hidden.push(o);
    }
  // the roof is out of the way while you drive out from under it
  const out = homeAway() < 0,
    room = ROOM.group.get(HOME.h);
  if (F.ride) HOME.h.shell.o.visible = !out;
  if (room && F.ride) room.visible = out;
  if (room) room.userData.top.visible = !F.ride;
}

// ---- The neighbor across the street, who waves ----
function homeNeighbor(dt) {
  const L = lead(),
    [x, y] = homeAt(172, 32),
    m = (HOME.neighbor = HOME.neighbor || { x, y, h: Math.PI, v: 0 });
  if (L) m.h += wrap(headTo(m, L) - m.h) * (1 - Math.exp(-dt * 3));
  putPerson('volunteer', 'none', m, dt, { ruck: false, who: 'volnone' });
}

// ---- The phone in your hand ----
const PHONE = { g: null, cv: null, tex: null, key: '' };
const HANDS_OF = {
  // skin and sleeve
  brad: ['#c39a80', '#4c5140'],
  derek: ['#c09077', '#8a6b42'],
  jake: ['#cb9f86', '#35495f'],
  emily: ['#c69a7e', '#565a3c'],
  amanda: ['#d0a58c', '#6f7f86'],
  rachel: ['#7d543e', '#64434b'],
};
function phoneScreen(stage, who) {
  // stage: 0 dark, 1 the locked screen, 2 the message on it, 3 the conversation
  const key = stage + who;
  if (PHONE.key === key) return;
  PHONE.key = key;
  const c = PHONE.cv.getContext('2d'),
    w = 540,
    h = 1140,
    box = (x, y, a, b, r_, fill) => {
      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(x + r_, y);
      c.arcTo(x + a, y, x + a, y + b, r_);
      c.arcTo(x + a, y + b, x, y + b, r_);
      c.arcTo(x, y + b, x, y, r_);
      c.arcTo(x, y, x + a, y, r_);
      c.fill();
    },
    text = (s, x, y, font, fill, align = 'left') => {
      c.font = font + ' Overpass, Arial, sans-serif';
      c.fillStyle = fill;
      c.textAlign = align;
      c.fillText(s, x, y);
    },
    // a plain speech bubble in blue, drawn here
    bubble = (x, y, r_) => {
      box(x - r_, y - r_, r_ * 2, r_ * 2, r_ * 0.45, '#3a76f0');
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(x, y - r_ * 0.04, r_ * 0.56, 0, 7);
      c.fill();
      c.beginPath();
      c.moveTo(x - r_ * 0.55, y + r_ * 0.1);
      c.lineTo(x - r_ * 0.62, y + r_ * 0.64);
      c.lineTo(x - r_ * 0.05, y + r_ * 0.5);
      c.fill();
    };
  c.fillStyle = '#07090b';
  c.fillRect(0, 0, w, h);
  if (stage === 1 || stage === 2) {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#27425c');
    g.addColorStop(0.55, '#8a5f50');
    g.addColorStop(1, '#1c2229');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#1a2126';
    for (const [y, a, k] of [
      [760, 46, 0.012],
      [850, 60, 0.019],
    ]) {
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x += 10) c.lineTo(x, y + Math.sin(x * k + y) * a);
      c.lineTo(w, h);
      c.fill();
      c.fillStyle = '#12181c';
    }
    text('4:47', w / 2, 270, '300 150px', '#f3f4f2', 'center');
  }
  if (stage === 2) {
    box(24, 400, w - 48, 170, 34, 'rgba(238,241,243,.94)');
    bubble(84, 484, 38);
    text('Signal', 142, 452, '600 26px', '#5c6670');
    text('now', w - 52, 452, '400 24px', '#7a838b', 'right');
    text(who, 142, 494, '700 34px', '#14181b');
    text('waterfall', 142, 538, '400 36px', '#14181b');
  }
  if (stage === 3) {
    c.fillStyle = '#f7f8f9';
    c.fillRect(0, 0, w, h);
    text('4:47', 46, 54, '600 28px', '#14181b');
    text('Signal', w - 46, 54, '600 26px', '#3a76f0', 'right');
    c.fillStyle = '#e3e6e9';
    c.fillRect(0, 190, w, 2);
    c.fillStyle = '#c9d6f3';
    c.beginPath();
    c.arc(88, 130, 40, 0, 7);
    c.fill();
    text(who[0], 88, 144, '700 42px', '#2b56b8', 'center');
    text(who, 150, 144, '700 42px', '#14181b');
    text('Today', w / 2, 270, '500 26px', '#7a838b', 'center');
    box(30, 320, 330, 112, 40, '#e4e7ea');
    text('waterfall', 62, 392, '500 56px', '#14181b');
    text('now', 36, 474, '400 24px', '#7a838b');
    box(30, h - 118, w - 60, 74, 37, '#e4e7ea');
    text('Signal message', 70, h - 70, '400 28px', '#8a939b');
  }
  PHONE.tex.needsUpdate = true;
}
function buildPhone() {
  PHONE.cv = cvs(540, 1140, () => {});
  PHONE.tex = texOf(PHONE.cv);
  const g = (PHONE.g = new THREE.Group()),
    skin = (PHONE.skin = new THREE.MeshLambertMaterial({ color: '#c39a80' })),
    nail = (PHONE.nail = new THREE.MeshLambertMaterial({ color: '#d9b3a0' })),
    cloth_ = (PHONE.cloth = new THREE.MeshLambertMaterial({ color: '#4c5140' })),
    black = new THREE.MeshPhongMaterial({ color: '#16181b', shininess: 60 }),
    ball_ = (x, y, z, r, m = skin, sx = 1, sy = 1, sz = 1) => {
      const o = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), m);
      o.position.set(x, y, z);
      o.scale.set(sx, sy, sz);
      g.add(o);
      return o;
    },
    bone = (a, b, r0, r1, m = skin) => {
      const A = V3(...a),
        B = V3(...b),
        o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, A.distanceTo(B), 16), m);
      o.position.copy(A).lerp(B, 0.5);
      o.quaternion.setFromUnitVectors(V3(0, 1, 0), B.clone().sub(A).normalize());
      g.add(o);
      ball_(...a, r0, m);
      ball_(...b, r1, m);
    };
  // in centimetres: the phone stands up, its screen toward +z
  const edge = new THREE.Shape(),
    [w, h, q] = [3.75, 7.9, 0.95];
  edge.moveTo(-w + q, -h);
  edge.lineTo(w - q, -h);
  edge.quadraticCurveTo(w, -h, w, -h + q);
  edge.lineTo(w, h - q);
  edge.quadraticCurveTo(w, h, w - q, h);
  edge.lineTo(-w + q, h);
  edge.quadraticCurveTo(-w, h, -w, h - q);
  edge.lineTo(-w, -h + q);
  edge.quadraticCurveTo(-w, -h, -w + q, -h);
  const case_ = new THREE.Mesh(
    new THREE.ExtrudeGeometry(edge, { depth: 0.7, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 3 }),
    black,
  );
  case_.position.z = -0.75;
  g.add(case_);
  const glass_ = new THREE.Mesh(new THREE.PlaneGeometry(7.1, 15), new THREE.MeshBasicMaterial({ map: PHONE.tex, fog: false }));
  glass_.position.z = 0.1;
  g.add(glass_);
  // a right hand: the palm behind, four fingertips round the left edge, the thumb up the right one
  ball_(1.2, -4.6, -2.3, 3.6, skin, 1.1, 1.35, 0.55);
  bone([3.6, -6.6, -1.7], [4.55, -3.2, -0.4], 1.45, 1.1);
  bone([4.55, -3.2, -0.4], [3.95, -0.2, 0.75], 1.05, 0.88);
  bone([3.95, -0.2, 0.75], [3.2, 1.7, 0.85], 0.86, 0.72);
  const tn = ball_(3.25, 1.75, 1.35, 0.58, nail, 0.85, 1.2, 0.4);
  tn.rotation.z = 0.35;
  [
    [0.6, 0.8, 0.84],
    [-1.35, 1.0, 0.86],
    [-3.25, 0.95, 0.82],
    [-5.0, 0.65, 0.7],
  ].forEach(([y, out, r]) => {
    bone([-1.6, y - 0.5, -2.2], [-4.35, y, -1.1], r * 1.08, r);
    bone([-4.35, y, -1.1], [-4.1 + (1 - out) * 0.3, y + 0.15, 0.35], r, r * 0.88);
    bone([-4.1 + (1 - out) * 0.3, y + 0.15, 0.35], [-3.3, y + 0.25, 0.75], r * 0.86, r * 0.7);
  });
  bone([1.4, -7.6, -2.6], [2.6, -14, -4.4], 2.9, 2.7);
  bone([2.5, -13.4, -4.2], [6.5, -34, -10], 3.7, 5.2, cloth_);
  g.traverse(o => o.isMesh && (o.frustumCulled = false));
  FG.add(g);
}
// The hand comes up into the view. up: 0 to 1
function phoneInHand(up, stage, from, who, s) {
  if (!PHONE.g) buildPhone();
  const g = PHONE.g,
    [skin, sleeve] = HANDS_OF[who];
  PHONE.skin.color.set(skin);
  PHONE.nail.color.set(skin).lerp(new THREE.Color('#ffe9e0'), 0.35);
  PHONE.cloth.color.set(sleeve);
  phoneScreen(stage, from);
  const k = up * up * (3 - 2 * up),
    sway = Math.sin(s * 1.1) * 0.012;
  g.visible = true;
  g.scale.setScalar(0.1);
  g.position.set(lerp(0.9, 0.12, k) + sway, lerp(-3.6, -0.12, k) + Math.sin(s * 1.7) * 0.01, -3.1);
  g.rotation.set(lerp(-1.1, -0.06, k), lerp(0.5, 0.03, k), lerp(-0.5, 0.05, k));
  g.updateMatrix();
  g.position.applyMatrix4(cam3.matrixWorld);
  g.quaternion.premultiply(cam3.quaternion);
}
// Two short buzzes, as on a table
function phoneBuzz() {
  if (!AC || !UI.sound) return;
  const t = AC.currentTime,
    o = AC.createOscillator(),
    g = AC.createGain();
  o.type = 'square';
  o.frequency.value = 152;
  g.gain.setValueAtTime(0, t);
  for (const d of [0, 0.42]) {
    g.gain.linearRampToValueAtTime(0.05, t + d + 0.02);
    g.gain.setValueAtTime(0.05, t + d + 0.26);
    g.gain.linearRampToValueAtTime(0, t + d + 0.3);
  }
  o.connect(g);
  g.connect(soundOut());
  o.start(t);
  o.stop(t + 1);
}
