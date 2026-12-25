// What stands where: every building in BUILT, and the things around it. The highway and its signs, the truck stop, the overlook and the gap.
// Lengths in STRUCT and in the helpers below are real metres; LIFE turns them into the size they are drawn.
const SIDING = ['#e0dac8', '#a9b3b0', '#c9b78f', '#b08a78', '#9aa58c', '#cfcabd'];
const M = LIFE;
const DECK = 1.8; // how far a bridge stands above the ground it is drawn over

// ---- Signs with words on ----
function wordsTex(lines, back, ink = '#e9e6da', edge = ink, w = 512, h = 256) {
  return texOf(
    cvs(w, h, c => {
      c.fillStyle = back;
      c.fillRect(0, 0, w, h);
      c.strokeStyle = edge;
      c.lineWidth = 8;
      c.strokeRect(12, 12, w - 24, h - 24);
      c.fillStyle = ink;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      lines.forEach((t, i) => {
        c.font = `bold ${Math.min((h * 0.72) / lines.length, 88)}px Arial, sans-serif`;
        c.fillText(t, w / 2, (h * (i + 0.5)) / lines.length, w - 60);
      });
    }),
    [1, 1],
  );
}
const sign = (g, lines, w, h, x, y, z, turn = 0, back = '#25563f') => {
  const o = part(
    g,
    new THREE.PlaneGeometry(w * M, h * M),
    bm('sign' + lines.join() + back, () => lit(new THREE.MeshLambertMaterial({ map: wordsTex(lines, back) }), 'build')),
    x * M,
    y * M,
    z * M,
  );
  o.rotation.y = turn;
  return o;
};

// ---- Buildings drawn in code, used until there is a model of the same name ----
// Like the models: the middle of the walls at ground level is the origin and the front is +z
function drawnBuilding(name, color = '', seed = 1) {
  const o = new THREE.Group(),
    s = STRUCT[name],
    w = s.w * M,
    d = s.d * M,
    H = s.h * M,
    look = s.look,
    r = mulberry(seed | 0),
    trim = flat('#b8b1a2'),
    base = surf('rock', '#8f8a82'),
    dark = flat('#1d1c1b'),
    box = (a, b, c, m, x, y, z, k) => part(o, slab(a, b, c, k), m, x, y, z);
  if (DRAWN[look]) {
    DRAWN[look]({ o, w, d, H, r, trim, base, dark, box });
    weld(o);
    return o;
  }
  const flatRoof = look === 'brick' || look === 'bays',
    church = look === 'church',
    plank = look === 'tobacco' || look === 'barn' || look === 'shed',
    h = flatRoof ? H - 2.4 : church ? 22 : H / 1.75, // to the eaves
    wall = flatRoof
      ? surf('brick', look === 'bays' ? '#d8cfc4' : '#ffffff')
      : look === 'barn'
        ? surf('plank', color || '#a85a48')
        : look === 'tobacco'
          ? surf('plank', '#6e6358')
          : look === 'shed'
            ? surf('plank', '#b5a58e')
            : surf('siding', church ? '#efece2' : color || '#d8d2c2'),
    roof =
      plank || look === 'store' ? surf('metal', look === 'tobacco' ? '#8d7467' : '#a89a8c') : surf('shingle', ['#8a8580', '#8a7466', '#70767a'][(r() * 3) | 0]);
  box(w, h, d, wall, 0, h / 2, 0);
  if (flatRoof) {
    box(w + 1, 1, d + 1, surf('rock', '#9d978c'), 0, h + 0.4, 0);
    for (const k of [-1, 1]) {
      box(w + 1.6, 2.2, 0.9, trim, 0, h + 1.2, k * (d / 2 + 0.3));
      box(0.9, 2.2, d + 1.6, trim, k * (w / 2 + 0.3), h + 1.2, 0);
    }
    box(5, 3, 4, surf('metal'), w * 0.2, h + 2.4, -d * 0.2);
  } else {
    const rise = church ? 17 : h * 0.75,
      sl = Math.hypot(w / 2 + 1.8, rise * (1 + 3.6 / w)),
      a = Math.atan2(rise, w / 2);
    for (const k of [-1, 1]) {
      box(sl, 0.7, d + 3.4, roof, k * (w / 4 + 0.85), h + rise / 2 - 0.45, 0, 11).rotation.z = -k * a;
      for (const e of [-1, 1]) box(sl, 0.9, 0.5, trim, k * (w / 4 + 0.85), h + rise / 2 - 0.7, e * (d / 2 + 1.7)).rotation.z = -k * a;
    }
    const p = new THREE.Shape();
    p.moveTo(-w / 2, 0);
    p.lineTo(0, rise);
    p.lineTo(w / 2, 0);
    const gg = new THREE.ShapeGeometry(p),
      u = gg.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 12, u.getY(i) / 12);
    part(o, gg, wall, 0, h, d / 2);
    part(o, gg, wall, 0, h, -d / 2).rotation.y = Math.PI;
    box(0.9, 0.7, d + 3.6, trim, 0, h + rise + 0.1, 0);
  }
  const win = (x, y, z, turn, a = 4.4, b = 6) => {
    const q = r(),
      live = look === 'house' && q < 0.28,
      m = q > 0.78 || (seed && look === 'brick' && name === 'school' && q > 0.4) ? surf('boards') : live ? RL.mat.glow : surf('window'),
      t = new THREE.Group();
    t.position.set(x, y, z);
    t.rotation.y = turn;
    o.add(t);
    part(t, new THREE.PlaneGeometry(a, b), m, 0, 0, 0.14);
    part(t, slab(a + 0.9, 0.45, 0.5), trim, 0, -b / 2 - 0.2, 0.2);
    part(t, slab(a + 0.9, 0.45, 0.4), trim, 0, b / 2 + 0.2, 0.15);
    for (const k of [-1, 1]) part(t, slab(0.4, b, 0.4), trim, k * (a / 2 + 0.2), 0, 0.15);
  };
  const row = (len, f, gap = 13) => {
      const n = Math.max(1, Math.round(len / gap));
      for (let i = 0; i < n; i++) f(((i + 0.5) / n) * len - len / 2, i);
    },
    floors = name === 'school' ? [0.26, 0.72] : [Math.min(0.55, 9 / h)];
  if (look !== 'barn' && look !== 'tobacco')
    for (const f of floors)
      for (const k of [-1, 1]) {
        row(d - 3, v => win((k * w) / 2, h * f, v, (k * Math.PI) / 2, church ? 3 : 4.4, church ? 11 : 6));
        if (!church)
          row(w - 3, v => {
            if (k > 0 && (look === 'bays' || look === 'store' || (f < 0.6 && Math.abs(v) < 6))) return;
            win(v, h * f, (k * d) / 2, k > 0 ? 0 : Math.PI);
          });
      }
  const door = (x, a = 5, b = 10.4) => {
    part(o, new THREE.PlaneGeometry(a, b), surf('door', ['#c9b9a0', '#8fa09a', '#b5796a'][(r() * 3) | 0]), x, b / 2 + 0.2, d / 2 + 0.16);
    box(a + 1, 0.5, 0.5, trim, x, b + 0.4, d / 2 + 0.2);
    for (const k of [-1, 1]) box(0.5, b, 0.5, trim, x + k * (a / 2 + 0.3), b / 2, d / 2 + 0.2);
  };
  if (look === 'bays') {
    row(
      w - 4,
      v => {
        box(15, 17, 0.4, surf('metal', '#a5564a'), v, 8.6, d / 2 + 0.2);
        box(16, 0.9, 0.8, trim, v, 17.4, d / 2 + 0.3);
      },
      19,
    );
    sign(
      o,
      name === 'station' ? ['FLAG POND FIRE'] : ['TATE GARAGE'],
      5,
      0.9,
      0,
      (h - 2.4) / M,
      d / 2 / M + 0.08,
      0,
      name === 'station' ? '#7a2f28' : '#4a4d48',
    );
  } else if (look === 'barn') {
    box(18, 20, 0.4, surf('plank', '#7d4a3e'), 0, 10, d / 2 + 0.2);
    for (const k of [-1, 1]) {
      box(26, 0.8, 0.3, trim, 0, 10, d / 2 + 0.5).rotation.z = k * 0.83;
      box(0.8, 20, 0.3, trim, k * 9, 10, d / 2 + 0.5);
    }
    box(6, 6, 0.3, dark, 0, h + 5, d / 2 + 0.1);
  } else if (look === 'tobacco') {
    // tall doors, and long slots left open to dry the leaf
    box(15, 19, 0.3, dark, 0, 9.5, d / 2 + 0.05);
    for (const k of [-1, 1]) box(7.2, 19, 0.4, wall, k * (k > 0 ? 11 : 4.4), 9.5, d / 2 + 0.4);
    for (const k of [-1, 1]) for (let v = -d / 2 + 5; v < d / 2 - 3; v += 7) box(0.3, h - 5, 0.8, dark, (k * w) / 2, h / 2, v);
    box(5, 5, 0.3, dark, 0, h + 6, d / 2 + 0.05);
  } else if (!church) door(0);
  const porch = (deep, posts) => {
    const pw = w * (look === 'store' ? 1 : 0.86);
    box(pw, 1, deep, surf('plank', '#a59a88'), 0, 0.6, d / 2 + deep / 2);
    const rf = box(pw + 1.6, 0.5, deep + 1.6, roof, 0, 13.6, d / 2 + deep / 2 + 0.2, 11);
    rf.rotation.x = 0.16;
    for (let i = 0; i < posts; i++) box(0.8, 12.4, 0.8, trim, (i / (posts - 1) - 0.5) * (pw - 1), 7, d / 2 + deep - 0.6);
    if (look === 'house') for (const k of [-1, 1]) for (const y of [4.6, 2]) box(pw * 0.3, 0.4, 0.4, trim, k * pw * 0.34, y, d / 2 + deep - 0.6);
    box(7, 0.7, 2.4, base, 0, 0, d / 2 + deep + 1);
  };
  if (look === 'house') {
    porch(s.porch * M, 4);
    box(4, h * 0.75 + 10, 4, surf('brick'), w * 0.26, h + h * 0.2, -d * 0.28, 8);
    box(4.8, 0.7, 4.8, base, w * 0.26, h + h * 0.575 + 5, -d * 0.28);
  }
  if (look === 'store') {
    // the false front, with the name across it
    box(w + 1, 11, 0.9, wall, 0, h + 4.6, d / 2 + 0.3);
    sign(o, ['FLAG POND', 'GENERAL STORE'], 7.5, 1.6, 0, (h + 5) / M, d / 2 / M + 0.18, 0, '#6d3b2e');
    for (const k of [-1, 1]) win(k * w * 0.3, 7, d / 2, 0, 11, 7);
    porch(s.porch * M, 5);
  }
  if (name === 'school') {
    box(24, 14, 1.2, wall, 0, h + 4, d / 2 + 0.6);
    sign(o, ['FLAG POND SCHOOL'], 4.4, 0.8, 0, (h + 5) / M, d / 2 / M + 0.27, 0, '#8d8778');
    box(18, 1, 9, base, 0, 0.4, d / 2 + 5);
    for (const k of [-1, 1]) box(1.6, 15, 1.6, trim, k * 8, 8, d / 2 + 8.6);
    box(19, 1.4, 10, trim, 0, 15.6, d / 2 + 5);
  }
  if (name === 'post') sign(o, ['POST OFFICE', 'FLAG POND TN'], 3.6, 0.9, 0, (h - 3.4) / M, d / 2 / M + 0.08, 0, '#33496b');
  if (name === 'clinic') sign(o, ['VALLEY CLINIC'], 4, 0.8, 0, (h - 3) / M, d / 2 / M + 0.08, 0, '#3f6a73');
  if (name === 'weigh') sign(o, ['INSPECTION', 'STATION'], 3.6, 0.9, 0, (h - 3.4) / M, d / 2 / M + 0.08, 0, '#4a4d48');
  if (church) {
    // a square tower over the door, with louvres and a spire
    box(13, 46, 13, wall, 0, 23, d / 2 - 2);
    part(o, new THREE.ConeGeometry(10.4, 23, 4), roof, 0, 57.5, d / 2 - 2).rotation.y = Math.PI / 4;
    for (const k of [0, 1, 2, 3]) {
      const t = box(4.4, 7, 0.3, dark, Math.sin(k * 1.571) * 6.6, 38, d / 2 - 2 + Math.cos(k * 1.571) * 6.6);
      t.rotation.y = k * 1.571;
    }
    box(0.5, 7, 0.5, trim, 0, 71, d / 2 - 2);
    box(3.6, 0.5, 0.5, trim, 0, 72, d / 2 - 2);
    part(o, new THREE.PlaneGeometry(7, 12), surf('door', '#b5796a'), 0, 6.2, d / 2 + 4.65);
    box(10, 1, 5, base, 0, 0.4, d / 2 + 7);
  }
  weld(o);
  return o;
}
// The ones that are not four walls and a roof
const DRAWN = {
  trailer({ o, w, d, H, r, trim, dark, box }) {
    const skin = surf('metal', ['#d9d6c8', '#b9c4c4', '#cdbf9f'][(r() * 3) | 0]);
    box(w, H - 4, d, skin, 0, (H - 4) / 2 + 3.4, 0);
    box(w - 1, 3.6, d - 1, dark, 0, 1.7, 0);
    box(w + 0.8, 0.8, d + 0.8, surf('metal', '#9a9a94'), 0, H - 0.4, 0);
    box(w + 0.1, 1.6, d + 0.1, surf('metal', '#7d6a58'), 0, 8, 0);
    for (const x of [-0.4, -0.2, 0.3, 0.42]) {
      part(o, new THREE.PlaneGeometry(5, 4.4), r() < 0.3 ? RL.mat.glow : surf(r() < 0.2 ? 'boards' : 'window'), x * w, 11, d / 2 + 0.16);
      part(o, new THREE.PlaneGeometry(5, 4.4), surf('window'), -x * w, 11, -d / 2 - 0.16).rotation.y = Math.PI;
    }
    part(o, new THREE.PlaneGeometry(4.6, 10), surf('door', '#8fa09a'), 0.05 * w, 8.6, d / 2 + 0.17);
    box(12, 0.7, 6, surf('plank', '#a59a88'), 0.05 * w, 3.2, d / 2 + 3);
    for (const k of [-1, 1]) {
      box(0.6, 6.6, 0.6, trim, 0.05 * w + k * 5.7, 3.2, d / 2 + 5.7);
      box(0.4, 0.4, 5.6, trim, 0.05 * w + k * 5.7, 6.4, d / 2 + 3);
    }
    for (const [y, z] of [
      [2.2, 7],
      [1.1, 8.6],
    ])
      box(5, 0.6, 2, surf('plank', '#a59a88'), 0.05 * w, y, d / 2 + z);
  },
  pumps({ o, box }) {
    box(24, 0.7, 9, surf('rock', '#b5b0a4'), 0, 0.3, 0);
    for (const k of [-1, 1]) {
      part(o, rbox(4, 8.6, 2.8, 0.3), surf('rust', k > 0 ? '#a8463a' : '#c9c2ae'), k * 6, 5, 0);
      box(3, 2, 0.3, flat('#d9d4c0'), k * 6, 7.4, 1.5);
      box(3, 2, 0.3, flat('#d9d4c0'), k * 6, 7.4, -1.5);
      beam(o, V3(k * 8, 7, 0), V3(k * 8.6, 2, 0.6), 0.2, flat('#232426'));
    }
  },
  cemetery({ o, w, d, r }) {
    const st = [surf('rock', '#c4c0b6'), surf('rock', '#98948a')];
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 4; j++) {
        if (r() < 0.16) continue;
        const h = 2.6 + r() * 2.6,
          q = part(
            o,
            r() < 0.12 ? slab(0.8, h * 1.7, 0.8) : rbox(2.6 + r(), h, 0.8, 0.2),
            st[(r() * 2) | 0],
            (i - 2.5) * (w / 6.4) + r() * 2,
            h / 2 - 0.3,
            (j - 1.5) * (d / 4.4) + r(),
          );
        q.rotation.set((r() - 0.5) * 0.2, (r() - 0.5) * 0.3, (r() - 0.5) * 0.16);
      }
    const iron = flat('#33332f');
    for (const k of [-1, 1]) {
      for (const y of [1.6, 4.4]) {
        part(o, slab(w, 0.25, 0.25), iron, 0, y, (k * d) / 2);
        part(o, slab(0.25, 0.25, d), iron, (k * w) / 2, y, 0);
      }
      for (let x = -w / 2; x <= w / 2; x += 4.6) part(o, slab(0.3, 6.6, 0.3), iron, x, 2.4, (k * d) / 2);
      for (let z = -d / 2; z <= d / 2; z += 4.6) part(o, slab(0.3, 6.6, 0.3), iron, (k * w) / 2, 2.4, z);
    }
  },
  silo({ o, w, H }) {
    const R_ = w / 2;
    part(o, new THREE.CylinderGeometry(R_, R_, H - R_, 24), surf('rock', '#c9c5ba'), 0, (H - R_) / 2, 0);
    for (let y = 4; y < H - R_; y += 5) part(o, new THREE.TorusGeometry(R_ + 0.05, 0.16, 4, 24), flat('#77756e'), 0, y, 0).rotation.x = Math.PI / 2;
    part(o, new THREE.SphereGeometry(R_ + 0.1, 20, 8, 0, 6.3, 0, 1.57), surf('metal', '#a8a298'), 0, H - R_, 0);
  },
  sawmill({ o, w, d, H, box }) {
    // open sides, a long roof on posts, the saw and its carriage
    const wd = surf('plank', '#a08c70'),
      h = H * 0.66;
    for (let z = -d / 2 + 2; z <= d / 2 - 1; z += (d - 3) / 6) for (const k of [-1, 1]) box(1.4, h, 1.4, wd, k * (w / 2 - 1), h / 2, z);
    const a = Math.atan2(H - h, w / 2),
      sl = Math.hypot(w / 2 + 3, H - h) + 1;
    for (const k of [-1, 1]) box(sl, 0.6, d + 5, surf('metal', '#9a7a66'), k * (w / 4 + 0.7), (H + h) / 2, 0, 11).rotation.z = -k * a;
    box(w - 3, 1, d - 6, surf('plank', '#8d7a62'), 0, 0.6, 0);
    box(5, 5, d * 0.6, surf('rust', '#7d8668'), -4, 3.4, 0);
    const s = part(o, new THREE.CylinderGeometry(6, 6, 0.3, 28), flat('#8d8c84'), 2, 6, 4);
    s.rotation.z = Math.PI / 2;
    for (let i = 0; i < 3; i++)
      part(o, new THREE.CylinderGeometry(1.9, 1.9, 34, 10), surf('bark', '#c9b79c'), 9, 3 + (i > 1 ? 3 : 0), -20 + (i % 2) * 4).rotation.x = Math.PI / 2;
  },
  hammast({ o }) {
    o.add(lattice(48, 2.6, 0.8));
    for (let i = 0; i < 5; i++) part(o, slab(14 - i * 1.6, 0.3, 0.3), flat('#77756e'), 0, 47, -5 + i * 2.6);
    part(o, slab(0.3, 0.3, 13), flat('#77756e'), 0, 47, 0);
  },
  shelter({ o, w, d, H, box }) {
    // logs on three sides, a sleeping floor, and the front open
    const log = surf('bark', '#b09a7c'),
      hb = H * 0.62,
      L = (x, y, z, len, turn) => {
        const q = part(o, new THREE.CylinderGeometry(0.75, 0.75, len, 8), log, x, y, z);
        q.rotation.set(turn ? Math.PI / 2 : 0, 0, turn ? 0 : Math.PI / 2);
      };
    for (let y = 0.8; y < hb; y += 1.45) {
      L(0, y, -d / 2, w + 2, 0);
      for (const k of [-1, 1]) L((k * w) / 2, y + 0.4, 0, d + 2, 1);
    }
    box(w - 1, 0.8, d - 1, surf('plank', '#a08c70'), 0, 2.4, 0);
    for (const k of [-1, 1]) box(1.2, H - 1, 1.2, log, k * (w / 2 - 0.4), H / 2 - 0.5, d / 2);
    const rf = box(w + 5, 0.6, d + 9, surf('metal', '#6f7a68'), 0, (H + hb) / 2 + 0.6, 1.5, 11);
    rf.rotation.x = -Math.atan2(H - hb, d);
  },
};

// ---- Putting them on the ground ----
// Each place collects its small things in one group, joined at the end, so a town costs a few dozen draws and not hundreds
function placer(turn = 0, x0 = 0, y0 = 0) {
  const g = new THREE.Group(),
    c = Math.cos(turn),
    s = Math.sin(turn),
    // metres to the right and metres in front, to the map
    to = (u, v) => ({ x: x0 + (c * u + s * v) * M, y: y0 + (-s * u + c * v) * M });
  g.position.set(x0, hAt(x0, y0), y0);
  return {
    g,
    to,
    put(u, v, a, f, lift = 0) {
      const p = to(u, v),
        o = new THREE.Group();
      f(o);
      sit(o, p.x, p.y, turn + a, lift);
      o.position.sub(g.position);
      g.add(o);
      return p;
    },
    // a thing that stops bullets and people. w and d in metres
    wall(u, v, a, f, w, d, h, m = 'hard') {
      const p = this.put(u, v, a, f);
      solid(new THREE.Object3D(), p.x, p.y, w * M, d * M, h * M, turn + a, m);
    },
    done() {
      weld(g);
      scene.add(g);
      return g;
    },
  };
}
function sound(b, i) {
  // stands one building, on a footing deep enough for the slope
  const boarded = boardedUp(b, i),
    s = STRUCT[b.kind],
    c = Math.cos(b.r),
    q = Math.sin(b.r),
    hs = [
      [0, 0],
      [0, 1],
      [0.8, 0.8],
      [-0.8, 0.8],
      [0.8, -0.8],
      [-0.8, -0.8],
    ].map(([u, v]) => hAt(b.x + c * u * b.w + q * v * b.d, b.y - q * u * b.w + c * v * b.d)),
    y = lerp(hs[0], Math.max(hs[0], hs[1], hs[2], hs[3]), 0.7),
    color = SIDING[(i * 5) % 6],
    o = building(b.kind, {
      state: boarded ? 'boarded' : '',
      standIn: () => drawnBuilding(b.kind, color, i * 31 + 7),
      seed: i * 31 + 7,
      ...(b.kind === 'cabin' ? { lights: 1 } : {}),
    });
  o.position.set(b.x, y, b.y);
  o.rotation.y = b.r;
  scene.add(o);
  b.h = y;
  if (!s.open) {
    solid(o, b.x, b.y, b.w * 2, b.d * 2, s.h * M, b.r, s.m || 'wood');
    SOLIDS[SOLIDS.length - 1].built = i; // hands.js finds it by this when someone opens the door
  }
  footing(o, b, y - Math.min(...hs));
}
function footing(o, b, drop) {
  // part of the building, so that it goes too when the building is left out of the picture
  const s = STRUCT[b.kind],
    f = (s.porch || 0) * M;
  if (s.open && b.kind !== 'sawmill') return;
  part(o, slab(b.w * 2 + 0.8, drop + 5, b.d * 2 + f + 0.8), surf('rock', '#8f8a82'), 0, 0.25 - (drop + 5) / 2, f / 2);
}

// ---- Small things ----
// A thing with a model from Blender, or `drawn` when there is none. n of them side by side, `step` metres apart, each `wide` times its own width
const made =
  (name, drawn, { turn = 0, n = 1, step = 0, wide = 1, size = 1, after } = {}) =>
  o =>
    o.add(
      lateModel(
        name,
        () => {
          const g = new THREE.Group();
          for (let i = 0; i < n; i++) {
            const q = building(name, { lights: 1 });
            q.position.x = (i - (n - 1) / 2) * step * M;
            q.rotation.y = turn;
            q.scale.set(wide * size, size, size);
            g.add(q);
            if (after) after(q);
          }
          return g;
        },
        () => {
          const g = new THREE.Group();
          drawn(g);
          weld(g);
          return g;
        },
      ),
    );
// Many of one thing, drawn in one go. L: empty groups in `up` that mark where each stands. Returns the group they are in
function crowd(up, name, L, drawn) {
  for (const o of L) {
    o.updateMatrix();
    if (o.parent) o.parent.remove(o);
  }
  if (!L.length) return null;
  const fill = src => {
    const g = new THREE.Group(),
      m = new THREE.Matrix4();
    src.updateMatrixWorld(true);
    src.traverse(o => {
      if (!o.isMesh) return;
      const geo = new THREE.BufferGeometry(),
        q = new THREE.InstancedMesh(geo, o.material, L.length),
        ball = new THREE.Box3();
      for (const k in o.geometry.attributes) geo.setAttribute(k, o.geometry.attributes[k]);
      geo.setIndex(o.geometry.index);
      o.geometry.computeBoundingBox();
      L.forEach((s, i) => {
        q.setMatrixAt(i, m.multiplyMatrices(s.matrix, o.matrixWorld));
        ball.union(o.geometry.boundingBox.clone().applyMatrix4(m));
      });
      geo.boundingSphere = ball.getBoundingSphere(new THREE.Sphere()); // round all of them, so that they are left out when none is in view
      q.frustumCulled = true;
      q.castShadow = q.receiveShadow = true;
      q.userData.live = true;
      g.add(q);
    });
    return g;
  };
  const g = lateModel(
    name,
    m => {
      const q = m.tinted('#aaa69d').g; // a colour of its own, so that these do not share a material with things that stand alone
      q.scale.setScalar(10 * FIELD.scale);
      return fill(q);
    },
    () => {
      const q = new THREE.Group();
      drawn(q);
      weld(q);
      return fill(q);
    },
  );
  up.add(g);
  return g;
}
const THING = {
  woodpile: o => {
    const m = surf('bark', '#c9b79c');
    for (let i = 0; i < 22; i++) {
      const row = (i / 6) | 0;
      part(o, new THREE.CylinderGeometry(0.85, 0.85, 7, 7), m, ((i % 6) - 2.5) * 1.75 + (row % 2) * 0.8, 0.8 + row * 1.5, 0).rotation.x = Math.PI / 2;
    }
  },
  tank: o => {
    const q = part(o, cap(2.6, 2.6, 9, 14), surf('metal', '#dcdcd4'), 4.5, 4, 0);
    q.rotation.z = Math.PI / 2;
    for (const x of [-3, 3]) part(o, slab(1, 2, 4), surf('rock', '#b5b0a4'), x, 0.8, 0);
    part(o, new THREE.CylinderGeometry(0.9, 0.9, 1.4, 10), flat('#8d8c84'), 0, 6.8, 0);
  },
  mailbox: o => {
    part(o, slab(0.5, 6, 0.5), surf('plank', '#a59a88'), 0, 2.6, 0);
    part(o, rbox(1.5, 1.5, 3, 0.3), surf('metal', '#a9adab'), 0, 5.8, 0);
    part(o, slab(0.1, 1.2, 0.6), flat('#a5382c'), 0.85, 6.6, 0.6);
  },
  bale: o => (part(o, new THREE.CylinderGeometry(3.7, 3.7, 6, 16), surf('canvas', '#a8925c'), 0, 3.4, 0).rotation.x = Math.PI / 2),
  laundry: o => {
    const m = surf('bark', '#a89a86');
    for (const x of [-11, 11]) part(o, slab(0.6, 10, 0.6), m, x, 4.6, 0);
    beam(o, V3(-11, 9.2, 0), V3(11, 9.2, 0), 0.08, flat('#d8d0bc'), 3);
    for (const [x, c] of [
      [-6, '#8d8b7c'],
      [-1, '#6b7580'],
      [4.5, '#8a6b58'],
    ])
      part(o, slab(3.6, 4.6, 0.14), surf('canvas', c), x, 6.8, 0);
  },
  crate: s => o => part(o, slab(s, s * 0.8, s, 8), surf('plank'), 0, s * 0.4, 0),
  logs: (n, L) => o => {
    for (let i = 0; i < n; i++) {
      const row = i < n * 0.5 ? 0 : i < n * 0.85 ? 1 : 2,
        k = i - [0, Math.ceil(n * 0.5), Math.ceil(n * 0.85)][row];
      part(o, new THREE.CylinderGeometry(1.8, 1.8, L, 10), surf('bark', '#c9b79c'), 0, 1.7 + row * 3.1, k * 3.6 + row * 1.8).rotation.z = Math.PI / 2;
    }
  },
  lumber: o => {
    for (let k = 0; k < 5; k++) part(o, slab(11, 1, 20, 9), surf('plank', '#c9b08c'), 0, 0.7 + k * 1.3, 0);
  },
  // the enemy's
  sandbags:
    (len, bend = 0) =>
    o => {
      const m = surf('canvas', '#a3966f'),
        n = Math.round(len / 1.15);
      for (let k = 0; k < 3; k++)
        for (let i = 0; i < n - (k === 2 ? 1 : 0); i++) {
          const u = (i - (n - 1) / 2 + (k % 2) * 0.5) * 5.6,
            a = bend ? u / bend : 0;
          part(o, rbox(6, 1.9, 3, 0.6), m, bend ? Math.sin(a) * bend : u, 0.9 + k * 1.7, bend ? (Math.cos(a) - 1) * bend : 0).rotation.y = a;
        }
    },
  block: o => {
    // a concrete barrier, wide at the foot
    const s = new THREE.Shape();
    for (const [i, [x, y]] of [
      [-1.6, 0],
      [-1.6, 1],
      [-0.7, 2.2],
      [-0.5, 4.6],
      [0.5, 4.6],
      [0.7, 2.2],
      [1.6, 1],
      [1.6, 0],
    ].entries())
      i ? s.lineTo(x, y) : s.moveTo(x, y);
    const e = new THREE.ExtrudeGeometry(s, { depth: 15, bevelEnabled: false }),
      u = e.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 12, u.getY(i) / 12);
    e.translate(0, 0, -7.5);
    part(o, e, surf('rock', '#cdc8bc'), 0, 0, 0).rotation.y = Math.PI / 2;
  },
  wire: len => o => {
    // coils of razor wire
    const m = flat('#8d8c84');
    for (let i = 0; i < len / 0.5; i++) {
      const q = part(o, new THREE.TorusGeometry(2.2, 0.07, 3, 12), m, (i - len) * 2.5, 2, 0);
      q.rotation.set(0, 1.2 + (i % 2) * 0.7, 0);
    }
    for (let x = -len / 2; x <= len / 2; x += 3) part(o, slab(0.3, 5, 0.3), flat('#4a4d48'), x * M, 2.2, 0);
  },
  lamp: o => {
    // a floodlight on a pole
    part(o, new THREE.CylinderGeometry(0.4, 0.6, 40, 8), surf('metal', '#8d8c84'), 0, 20, 0);
    part(o, slab(8, 0.6, 0.6), surf('metal', '#8d8c84'), 0, 39, 0);
    for (const x of [-3.4, 3.4]) {
      part(o, rbox(3, 1.4, 2.6, 0.2), flat('#33332f'), x, 38.6, 1).rotation.x = 0.7;
      part(o, new THREE.PlaneGeometry(2.4, 2), lampMat(), x, 37.7, 1.4).rotation.x = -Math.PI / 2 + 0.7;
    }
  },
  generator: o => {
    const blk = flat('#232426');
    part(o, rbox(10, 5.4, 6, 0.3), surf('rust', '#77805c'), 0, 3.6, 0);
    part(o, slab(9, 0.8, 6.6), blk, 0, 0.5, 0);
    part(o, new THREE.CylinderGeometry(0.45, 0.45, 3.6, 8), blk, 3.4, 7.6, 0);
  },
  mast: o => {
    o.add(lattice(60, 3.2, 1));
    for (let i = 0; i < 3; i++) part(o, slab(11 - i * 2, 0.35, 0.35), flat('#232426'), 0, 58 - i * 5, 0).rotation.y = i * 0.4;
    part(o, slab(0.3, 10, 0.3), flat('#232426'), 0, 64, 0);
    for (const a of [0.4, 2.5, 4.6]) beam(o, V3(0, 50, 0), V3(Math.cos(a) * 22, 0, Math.sin(a) * 22), 0.07, flat('#232426'), 3);
  },
  tent: o => {
    const c = surf('camo', '#d0cdb8', { side: THREE.DoubleSide });
    for (const k of [-1, 1]) {
      part(o, slab(26, 13.4, 0.4, 14), c, 0, 12.4, k * 5.2).rotation.x = -k * 1.02;
      part(o, slab(26, 9, 0.4, 14), c, 0, 4.5, k * 10.6);
      const s = new THREE.Shape();
      s.moveTo(-10.6, 0);
      s.lineTo(-10.6, 9);
      s.lineTo(0, 15.8);
      s.lineTo(10.6, 9);
      s.lineTo(10.6, 0);
      const e = new THREE.ShapeGeometry(s),
        u = e.attributes.uv;
      for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 14, u.getY(i) / 14);
      part(o, e, c, k * 13, 0, 0).rotation.y = Math.PI / 2;
    }
    part(o, slab(0.3, 8.4, 6), flat('#191a18'), 13.2, 4.2, 0);
  },
  tower: o => {
    // a guard box on legs, with a ladder and a searchlight
    const wd = surf('plank', '#8d8068'),
      t = 34;
    for (const x of [-6, 6]) for (const z of [-6, 6]) beam(o, V3(x * 1.35, 0, z * 1.35), V3(x, t, z), 0.6, wd, 6);
    for (const k of [-1, 1]) {
      beam(o, V3(-7.6, 6, k * 7.6), V3(6.4, 28, k * 6.4), 0.3, wd, 4);
      beam(o, V3(k * 7.6, 6, 7.6), V3(k * 6.4, 28, -6.4), 0.3, wd, 4);
    }
    part(o, slab(16, 1, 16), wd, 0, t, 0);
    for (const k of [0, 1, 2, 3]) {
      const q = part(o, slab(15, 5, 0.6), surf('metal', '#6d745a'), Math.sin(k * 1.571) * 7.5, t + 3, Math.cos(k * 1.571) * 7.5);
      q.rotation.y = k * 1.571;
    }
    for (const x of [-7, 7]) for (const z of [-7, 7]) part(o, slab(0.7, 12, 0.7), wd, x, t + 6, z);
    part(o, slab(19, 0.6, 19), surf('metal', '#77756e'), 0, t + 12.4, 0);
    for (let y = 1; y < t; y += 2) part(o, slab(3.4, 0.3, 0.4), wd, 0, y, 8.6 - y * 0.05);
    for (const k of [-1, 1]) beam(o, V3(k * 1.7, 0, 8.8), V3(k * 1.7, t, 7.2), 0.2, wd, 4);
    part(o, new THREE.CylinderGeometry(1.5, 1.2, 2.2, 12), flat('#33332f'), 5, t + 7, 7.6).rotation.x = 1.4;
  },
  gate: len => o => {
    part(o, slab(2, 7, 2), surf('rock', '#c9c4b8'), 0, 3, 0);
    for (let i = 0; i < 8; i++) part(o, slab((len * M) / 8, 1, 0.6), flat(i % 2 ? '#d9d4c0' : '#a5483a'), ((i + 0.5) * len * M) / 8, 5.4, 0);
    part(o, slab(4, 3, 2.4), surf('rock', '#c9c4b8'), -3.4, 5.6, 0);
  },
  cone: o => part(o, new THREE.ConeGeometry(0.9, 3, 10), flat('#c0602f'), 0, 1.4, 0),
  barrel: o => part(o, new THREE.CylinderGeometry(2.4, 2.4, 7, 16), surf('rust', '#8b5a45'), 0, 3.4, 0),
  boulder: (s, k) => o => part(o, rockGeo(k), surf('rock', '#a8a49a'), 0, s * 0.35, 0).scale.set(s, s * 0.8, s),
  bench: o => {
    part(o, slab(9, 0.5, 2.6), surf('plank', '#a59a88'), 0, 2.6, 0);
    for (const x of [-3.4, 3.4]) part(o, slab(0.8, 2.6, 2.2), surf('rock', '#b5b0a4'), x, 1.2, 0);
  },
  post: o => {
    // the white mark that shows the way on the Appalachian Trail
    part(o, slab(1, 7, 1), surf('bark', '#a89a86'), 0, 3, 0);
    part(o, slab(0.7, 1.9, 1.1), flat('#efece2'), 0, 5.2, 0);
    part(o, slab(1.1, 1.9, 0.7), flat('#efece2'), 0, 5.2, 0);
  },
};
{
  const {
    block,
    lamp,
    generator,
    mast,
    tent,
    tower,
    gate,
    sandbags,
    wire,
    woodpile,
    tank,
    mailbox,
    bale,
    laundry,
    crate,
    logs,
    lumber,
    cone,
    barrel,
    boulder,
  } = THING;
  Object.assign(THING, {
    woodpile: made('woodpile', woodpile),
    tank: made('proptank', tank),
    mailbox: made('mailbox', mailbox),
    bale: made('haybale', bale),
    laundry: made('laundry', laundry, { after: o => bareLine(o.children[0]) }), // its washing swings: cloth.js
    crate: s => made('crate', crate(s), { size: s / 4 }),
    logs: (n, L) => made('logs', logs(n, L), { wide: L / 30 }),
    lumber: made('lumber', lumber),
    cone: made('cone', cone),
    barrel: made('sandbarrel', barrel),
    boulder: (s, k) => made(k % 2 ? 'rockA' : 'rockB', boulder(s, k), { size: s / 5 }),
    block: made('barrier', block),
    lamp: made('lightpole', lamp),
    generator: made('genset', generator),
    mast: made('mast', mast),
    tent: made('tent', tent, { turn: Math.PI / 2 }),
    tower: made('guardtower', tower),
    gate: len => made('gate', gate(len), { wide: len / 4.6 }),
    sandbags: (len, bend) => (bend ? made('nest', sandbags(len, bend), { wide: len / 6 }) : made('bags', sandbags(len), { wide: len / 3 })),
    wire: len => {
      const n = Math.max(1, Math.round(len / 5));
      return made('wire', wire(len), { n, step: len / n, wide: len / n / 5 });
    },
    // these have no drawn version
    floodlight: made('floodlight', () => {}),
    booth: made('booth', () => {}),
    stores: made('drums', () => {}),
  });
}
function runs(L, step, f) {
  // walks along a line of points, calling f every so many units
  let left = step / 2;
  for (let i = 1; i < L.length; i++) {
    const a = L[i - 1],
      b = L[i],
      n = dist(a, b),
      h = Math.atan2(b.x - a.x, b.y - a.y);
    for (; left < n; left += step) f(lerp(a.x, b.x, left / n), lerp(a.y, b.y, left / n), h);
    left -= n;
  }
}
function parked(p, u, v, a, kind, state, color) {
  const q = p.to(u, v);
  if (inWall(q.x, q.y, 9)) return;
  wreck(scene, q.x, q.y, p.turn + a, kind, color, state);
}

// tries each spot in turn until one has room: [across, along, turn], in metres from the middle of p
function standBy(p, turn, kind, spots) {
  for (const [u, v, a] of spots) {
    const q = p.to(u, v);
    if (fits(q.x, q.y, turn + a, kind)) return stand(scene, q.x, q.y, turn + a, kind);
  }
}
// a road tractor with its trailer on, u metres from the middle of the interstate near p. They stand or not together
function rig(p, u, way) {
  const n = nearOn([ROADS[1]], p),
    a = n.h - (way * Math.PI) / 2,
    q = placer(n.h, n.x, n.y).to(u, 0),
    x = q.x - Math.cos(a) * 7.7 * 5.25,
    y = q.y + Math.sin(a) * 7.7 * 5.25;
  if (!fits(q.x, q.y, a, 'semi') || !fits(x, y, a, 'boxtrailer')) return;
  stand(scene, q.x, q.y, a, 'semi');
  stand(scene, x, y, a, 'boxtrailer');
}
function buildPlaces() {
  RL.mat.glow = new THREE.MeshBasicMaterial({ color: '#1c1a17' });
  const by = new Map();
  BUILT.forEach((b, i) => {
    if (!by.has(b.at)) by.set(b.at, []);
    sound(b, i);
    by.get(b.at).push([b, i]);
  });
  for (const p of PLACES) {
    const own = by.get(p.id) || [],
      b = own.length ? own[0][0] : null,
      r = mulberry((p.x | 0) + 7),
      near = roadNear(p),
      turn = p.kind === 'town' || !b ? near.h : b.r,
      q = placer(turn, p.x, p.y);
    q.turn = turn;
    if (p.kind === 'town') yards(own, r);
    if (b && p.kind === 'loot') yards(own.slice(0, 1), r, true);
    if (SITE[p.id]) SITE[p.id](q, p, r, b);
    q.done();
  }
  cabinYard();
  flagPondSigns();
  highway();
  roadside();
  footbridges();
  creekRocks();
}
function yards(own, r, single) {
  // woodpiles, gas tanks, washing, a car, a mailbox by the road, and what is left of the fences
  for (const [b, i] of own) {
    if (b.kind === 'church')
      standBy(placer(b.r, b.x, b.y), b.r, 'van', [
        [b.w / M + 3, -7, 1.5], // back from the road, where the army's truck may stand
        [-b.w / M - 3, -3, 1.6],
        [b.w / M + 3, -3, 1.5],
        [0, b.d / M + 4, 0.1],
      ]);
    if (!/^(farmA|farmB|trailer)$/.test(b.kind)) {
      if (single && r() < 0.8) {
        const p = placer(b.r, b.x, b.y);
        p.turn = b.r;
        const u = [b.w / M + 3, -b.w / M - 3].find(u => {
          const q = p.to(u, b.d / M - 1);
          return !BUILT.some(o => o !== b && dist(o, q) < Math.max(o.w, o.d) + 18);
        });
        if (u) parked(p, u, b.d / M - 1, r() * 0.6 + 1.2, r() < 0.5 ? 'pickup' : 'sedan');
      }
      continue;
    }
    const p = placer(b.r, b.x, b.y),
      w = b.w / M,
      d = b.d / M,
      free = (u, v, pad = 5) => {
        const q = p.to(u, v);
        return !onBuilt(q.x, q.y, pad) && !inWall(q.x, q.y, pad) && roadD(q.x, q.y) > 13 && riverD(q.x, q.y) > RIVER_W + 8;
      },
      some = (u, v, a, f, pad) => free(u, v, pad) && p.put(u, v, a, f);
    p.turn = b.r;
    some(-w - 1.2, -d * 0.3, Math.PI / 2, THING.woodpile);
    if (i % 2) some(w + 2, -d - 1.6, 0.2, THING.tank);
    else some(-w * 0.2, -d - 3.4, r() - 0.5, THING.laundry, 9);
    if (r() < 0.6 && free(w + 3.4, d - 1, 16)) parked(p, w + 3.4, d - 1, Math.PI / 2 + (r() - 0.5) * 0.5, r() < 0.45 ? 'pickup' : 'sedan');
    const n = roadNear(p.to(0, d + 2));
    if (n.d < 60) {
      const e = placer(b.r, n.x, n.y);
      e.g.position.copy(p.g.position);
      const out = 2.7,
        q = e.to(2.6, -out);
      if (!inWall(q.x, q.y, 4)) {
        const o = new THREE.Group();
        THING.mailbox(o);
        sit(o, q.x, q.y, b.r);
        o.position.sub(p.g.position);
        p.g.add(o);
      }
    }
    // pickets along the front
    const L = [];
    for (let u = -w - 1; u < w + 1.4; u += 1.72) {
      const v = d + (STRUCT[b.kind].porch || 0) + 1.6;
      if (Math.abs(u) < 1.5 || r() < 0.2 || !free(u, v, 5)) continue;
      const q = p.put(u, v, (r() - 0.5) * 0.06, o => L.push(o));
      HURDLES.push({ x: q.x, y: q.y, w: 4.3, d: 0.25, r: b.r, h: 4.4, m: 'fence' });
    }
    crowd(p.g, 'picket', L, o => {
      const m = surf('plank', '#c9c2b4');
      for (const x of [-2.2, 2.2]) part(o, slab(0.5, 4.6, 0.5), m, x, 1.9, 0);
      for (const y of [1.5, 3.3]) part(o, slab(8.6, 0.5, 0.3), m, 0, y, 0);
    });
    p.done();
  }
}
function drawnOverlook(w, d) {
  const o = new THREE.Group();
  for (let u = -w + 1; u < w; u += 2) {
    part(o, slab(10.4, 6, 3, 9), surf('rock', '#a39d90'), u * M, 1.6, (0.4 - d) * M);
    part(o, slab(10.4, 0.7, 3.8, 9), surf('rock', '#bdb7a8'), u * M, 4.8, (0.4 - d) * M);
  }
  const q = new THREE.Group();
  THING.bench(q);
  q.position.set(w * 0.4 * M, 0, (2 - d) * M);
  o.add(q);
  return o;
}
function drawnTower() {
  const o = lattice(46, 9, 6.4),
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
  part(o, new THREE.ConeGeometry(15, 7, 4), surf('metal', '#8d6a58'), 0, 59, 0).rotation.y = 0.785;
  for (let i = 0; i < 22; i++) part(o, slab(4, 0.3, 1.2), pl, 13, 1 + i * 2.05, -11 + i * 1.05);
  o.scale.setScalar(1.42); // 18 metres to the peak of its roof
  o.position.y = -0.8;
  return o;
}
const SITE = {
  TRUCKSTOP(q, p, r, b) {
    // The inspection stop at the state line. The lot lies along the interstate; out is away from it
    const n = nearOn([ROADS[1]], p),
      side = Math.sign((b.x - n.x) * Math.cos(n.h) - (b.y - n.y) * Math.sin(n.h)) || 1,
      e = placer(n.h, n.x, n.y),
      free = (u, v, pad) => {
        const c = e.to(u, v);
        return !inWall(c.x, c.y, pad) && !onBuilt(c.x, c.y, pad) && riverD(c.x, c.y) > RIVER_W + 6;
      },
      put = (u, v, a, f, pad = 4) => free(side * u, v, pad) && e.put(side * u, v, a, f),
      wall = (u, v, a, f, w, d, h, m) => free(side * u, v, 3) && e.wall(side * u, v, a, f, w, d, h, m);
    e.turn = n.h;
    // one barrier across each way, with blocks to slow the trucks
    for (const k of [-1, 1]) {
      e.put(k * 5.4, k * 3, k > 0 ? Math.PI : 0, THING.gate(4.4));
      for (const v of [9, 15, 21]) e.wall(k * (v === 15 ? 1.9 : 4.1), k * v, 0.12, THING.block, 3, 0.7, 0.95);
      for (let i = 0; i < 5; i++) e.put(k * 3, k * (26 + i * 3), 0, THING.cone);
    }
    wall(7.6, 4, side * 0.5, THING.sandbags(6, 14), 6, 0.8, 1.05);
    wall(7.6, -14, side * 2.6, THING.sandbags(6, 14), 6, 0.8, 1.05);
    put(9.5, 24, 0, THING.lamp);
    put(9.5, -20, Math.PI, THING.lamp);
    put(21, 27, side * -1.2, THING.floodlight);
    put(15.5, 31, 0, THING.tower, 9);
    put(23, -17, side * 1.5, THING.tent, 14);
    put(24, 20, side * 1.5, THING.tent, 14);
    put(16.5, -21, 0.4, THING.generator);
    put(19, 33, 0, THING.mast, 6);
    for (let i = 0; i < 3; i++) put(13 + i * 2.6, -25 + (i % 2), i * 0.8, THING.stores);
    for (const v of [-32, -14, 14, 30]) put(29, v, Math.PI / 2, THING.wire(16), 2);
    put(17, 40, 0, THING.wire(18), 2);
    for (const [u, v] of [
      [13, -9],
      [13, 14],
      [16.4, 14],
      [13, 25],
    ])
      if (free(side * u, v, 14)) parked(e, side * u, v, Math.PI / 2, 'truck', 'kept', '#6d7058');
    rig(e.to(0, -52), -2.9, 1); // held in the line since the border closed
    e.put(side * 7.4, -34, Math.PI, o => {
      for (const x of [-1.6, 1.6]) part(o, slab(0.6, 20, 0.6), surf('metal', '#8d8c84'), x * M, 9, 0);
      sign(o, ['ALL VEHICLES', 'STOP AHEAD'], 5, 2.2, 0, 3.2, 0.08, 0, '#7a2f28');
    });
    e.done();
  },
  BRIDGE(q, p, r, b) {
    const n = roadNear(p),
      e = placer(n.h, n.x, n.y),
      k = Math.sign((b.x - n.x) * Math.cos(n.h) - (b.y - n.y) * Math.sin(n.h)) || 1,
      wet = (u, v) => {
        const c = e.to(u, v);
        return riverD(c.x, c.y) < RIVER_W + 12;
      },
      dry = (u, v) => {
        // along the road from v, away from the middle, to where the bank starts
        const way = Math.sign(v);
        for (let i = 0; i < 30 && wet(u, v); i++) v += way;
        return v;
      };
    e.turn = n.h;
    e.put(-k * 2.4, 0, k > 0 ? 0 : Math.PI, THING.gate(4.8));
    for (const [u, v, a] of [
      [-1.2, 9, 0.2],
      [1.2, 14, -0.2],
      [1.2, -9, 0.2],
    ])
      e.wall(u, v, a, THING.block, 3, 0.7, 0.95);
    e.wall(k * 4.6, dry(k * 4.6, 3), k * 1.2, THING.sandbags(5, 13), 5, 0.8, 1.05);
    e.wall(-k * 4.6, dry(-k * 4.6, -3), -k * 1.2, THING.sandbags(5, 13), 5, 0.8, 1.05);
    e.put(k * 4.4, dry(k * 4.4, -7), 0, THING.lamp);
    // the soldiers' things stand together at whichever corner of the bridge has the most dry ground, clear of the shed
    const kit = [
        [11, -11, 0.3, THING.tent],
        [6, -17, 0.2, THING.generator],
        [8.4, -14, 1.1, THING.stores],
        [9, -20, 0.1, THING.wire(9)],
        [9, 14, 0.1, THING.wire(9)],
      ],
      free = (u, v) => {
        const c = e.to(u, v);
        return !wet(u, v) && dist(c, b) > Math.max(b.w, b.d) + 3 * M;
      },
      room = ([i, j]) => kit.filter(([u, v]) => free(i * u, j * v)).length,
      [i, j] = [
        [k, 1],
        [-k, 1],
        [k, -1],
        [-k, -1],
      ].reduce((a, c) => (room(c) > room(a) ? c : a));
    for (const [u, v, a, f] of kit) if (free(i * u, j * v)) e.put(i * u, j * v, a, f);
    e.done();
  },
  GAP(q, p, r) {
    // The Appalachian Trail comes over the gap: a footpath, white marks, a board, and a log shelter in the trees
    runs(TRAIL, 130, (x, y, h) => {
      const u = x + Math.cos(h) * 7,
        v = y - Math.sin(h) * 7,
        o = new THREE.Group();
      if (roadD(u, v) < 22 || ROADS.big.d(u, v) < 10) return;
      THING.post(o);
      sit(o, u, v, h);
      o.position.sub(q.g.position);
      q.g.add(o);
    });
    const c = closest(TRAIL, p),
      e = placer(roadNear(p).h, c.x, c.y);
    e.put(3, 3, Math.PI / 2, o => {
      for (const x of [-1.5, 1.5]) part(o, slab(0.8, 11, 0.8), surf('bark', '#8d7a62'), x * M, 5, 0);
      sign(o, ['SAMS GAP', 'ELEV 3,760 FT'], 3.4, 1.4, 0, 1.6, 0.1, 0, '#5a4330');
      part(o, slab(17.6, 7.4, 0.4), surf('plank', '#6d5a48'), 0, 8, 0.1);
    });
    e.done();
  },
  OVERLOOK(q, p, r) {
    // cars parked along a low stone wall, over the long view north
    const L = LOTS.find(l => l.at === p.id),
      e = placer(L.r, L.x, L.y),
      w = L.w / M,
      d = L.d / M;
    e.turn = L.r;
    // the model's front is its road side, so it is turned round. The wall runs along the far side and bends in at both ends
    e.put(0, 0, Math.PI, o => o.add(building('overlook', { standIn: () => drawnOverlook(w, d), lights: 0 })));
    const W_ = [
      [-11.7, -1],
      [-11.3, 2.6],
      [-8.6, 5.3],
      [0, 5.65],
      [8.6, 5.3],
      [11.3, 2.6],
      [11.7, -1],
    ];
    for (let i = 1; i < W_.length; i++) {
      const [a, c] = W_[i - 1],
        [f, h] = W_[i],
        m = e.to((a + f) / 2, (c + h) / 2);
      solid(new THREE.Object3D(), m.x, m.y, Math.hypot(f - a, h - c) * M, 0.6 * M, 0.95 * M, L.r - Math.atan2(h - c, f - a), 'hard');
    }
    parked(e, -w * 0.55, -0.5, Math.PI / 2, 'sedan');
    parked(e, w * 0.62, 0, Math.PI / 2 + 0.1, 'pickup');
    e.done();
  },
  LOOKOUT(q, p) {
    // a ledge of rock among the trees, open towards the gap
    const t = PLACE.TRUCKSTOP,
      a = Math.atan2((t.x + PLACE.GAP.x) / 2 - p.x, (t.y + PLACE.GAP.y) / 2 - p.y),
      e = placer(a, p.x, p.y);
    e.put(
      0,
      3,
      0,
      made('ledge', o => {
        for (const [u, v, s, k] of [
          [-4.6, -0.6, 13, 3],
          [-1.6, 0.2, 9, 5],
          [1.7, 0, 10, 8],
          [4.8, -1.2, 14, 11],
        ]) {
          const q = new THREE.Group();
          THING.boulder(s, k)(q);
          q.position.set(u * M, -s * 0.22, v * M);
          o.add(q);
        }
      }),
      -0.6,
    );
    for (const [u, v, s, k] of [
      [6.4, -1.4, 7, 14],
      [-6.6, -1, 8, 17],
    ])
      e.put(u, v, k, THING.boulder(s, k), -s * 0.22);
    const c = e.to(0, 3);
    solid(new THREE.Object3D(), c.x, c.y, 11.4 * M, 2 * M, 1.05 * M, a, 'hard');
    e.done();
    // what a watcher leaves on the ledge, seen only while someone is there. What they eat and burn is apart, so that it can run down
    const h = placer(a, p.x, p.y),
      none = () => {};
    RL.hide = h.done();
    h.put(0, -1.5, 0, made('tarp', hideSite));
    for (const [name, u, v, r] of [
      ['bedroll', -0.45, -1.7, Math.PI],
      ['fieldpack', 0.75, -3.1, 0.3],
      ['glasses', -0.15, 0.3, 2.8],
    ])
      h.put(u, v, r, made(name, none));
    const stock = (name, L) =>
      L.map(([u, v, r]) => {
        h.put(u, v, r, made(name, none));
        return RL.hide.children[RL.hide.children.length - 1];
      });
    RL.stock = {
      jug: stock('waterjug', [
        [0.35, -0.1, 0],
        [0.72, -0.02, 1],
        [0.5, 0.22, 2],
      ]),
      tin: stock('tin', [
        [0.95, 0.1, 0],
        [1.08, 0.04, 1],
        [1.02, 0.22, 2],
        [1.16, 0.18, 3],
        [1.22, 0.04, 4],
        [0.9, 0.24, 5],
      ]),
      batt: stock('sparebattery', [
        [1.45, 0, 0.2],
        [1.5, 0.2, -0.3],
        [1.7, 0.08, 0.5],
      ]),
    };
    RL.hide.visible = false;
  },
  TOWER(q, p) {
    // four steel legs stop people and bullets, the air between them does not
    const o = building('firetower', { standIn: drawnTower, lights: 0 }),
      e = placer(0, p.x, p.y);
    e.g.add(o);
    for (const x of [-1, 1]) for (const z of [-1, 1]) e.wall(x * 2.65, z * 2.65, 0, () => {}, 0.5, 0.5, 14);
    e.done();
  },
  CONVOY(q, p, r) {
    const n = nearOn([ROADS[1]], p),
      e = placer(n.h, n.x, n.y);
    e.turn = n.h;
    for (let i = 0; i < 4; i++) parked(e, (i % 2 ? 2 : 3.4) - (i === 2 ? 6 : 0), i * 10 - 15, Math.PI / 2 + r() * 0.7 - 0.35, 'truck', 'hit', '#6d7058');
    for (let i = 0; i < 7; i++) e.put(6.4 + r() * 3, r() * 24 - 12, r() * 3, THING.crate(3.6 + r() * 2.4));
    e.done();
  },
  SAWMILL(q, p, r, b) {
    const e = placer(b.r, b.x, b.y),
      w = b.w / M;
    e.put(-w - 5, -6, Math.PI / 2, THING.logs(13, 30));
    e.put(-w - 5, 5, Math.PI / 2, THING.logs(11, 26));
    for (let i = 0; i < 3; i++) e.put(w + 3.4, 2 - i * 4.6, 0.1, THING.lumber);
    e.done();
  },
  QUARRY(q) {
    for (const [u, v, s] of [
      [14, -4, 24],
      [-13, -7, 19],
      [4, -15, 15],
    ])
      q.put(u, v, 0, o => {
        const g = part(o, new THREE.ConeGeometry(s, s * 0.62, 18, 3), surf('rock', '#a8a49a'), 0, s * 0.28, 0).geometry,
          a = g.attributes.position;
        for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * (0.92 + 0.16 * vn(i * 0.7, s)));
        g.computeVertexNormals();
      });
    for (let i = 0; i < 5; i++) q.put(8 + i * 1.6, 2 + (i % 2) * 2, i, THING.boulder(3 + (i % 3), 20 + i));
  },
  SCHOOL(q, p, r, b) {
    const w = b.w / M,
      d = b.d / M;
    standBy(placer(b.r, b.x, b.y), b.r, 'bus', [
      [w * 0.4, d + 6, 0.05],
      [-w * 0.4, d + 6, 0.05],
      [w + 5, 0, 1.5],
      [-w - 5, 0, 1.6],
    ]);
  },
  FARM(q, p, r, b) {
    const e = placer(b.r, b.x, b.y);
    for (const k of BUILT.filter(o => o.at === p.id && /redbarn|tobacco/.test(o.kind))) {
      const c = placer(k.r, k.x, k.y),
        w = k.w / M,
        d = k.d / M;
      standBy(c, k.r, k.kind === 'redbarn' ? 'tractor' : 'atv', [
        [w * 0.3, d + 4, -1.2],
        [w + 3, 2, -1.4],
        [-w - 3, 2, -1.7],
      ]);
    }
    for (let i = 0; i < 8; i++) {
      const c = e.to(-11 + (i % 4) * 2.4, -16 - ((i / 4) | 0) * 2);
      if (!onBuilt(c.x, c.y, 5)) e.put(-11 + (i % 4) * 2.4, -16 - ((i / 4) | 0) * 2, i, THING.bale);
    }
    wireFence(e, [
      [-22, -24],
      [16, -24],
      [16, -36],
      [-22, -36],
      [-22, -24],
    ]);
    e.done();
  },
  ORCHARD(q, p, r, b) {
    const e = placer(b.r, b.x, b.y);
    for (let i = 0; i < 6; i++) e.put(7 + r() * 3, r() * 5 - 2, r() * 3, THING.crate(4));
    wireFence(e, [
      [-8, 9],
      [-8, -20],
      [14, -20],
    ]);
    e.done();
  },
};
function wireFence(p, L) {
  // wood posts and three strands, broken here and there
  const line = flat('#6d6a62'),
    posts = [];
  let last = null;
  runs(
    L.map(([u, v]) => p.to(u, v)),
    16,
    (x, y) => {
      const ok = !onBuilt(x, y, 4) && roadD(x, y) > 14 && riverD(x, y) > RIVER_W + 6,
        c = V3(x, hAt(x, y), y).sub(p.g.position);
      if (ok) {
        const o = new THREE.Group();
        o.position.copy(c);
        o.rotation.y = x + y;
        posts.push(o);
        if (last && last.distanceTo(c) < 24) {
          const a = last.clone().add(p.g.position);
          HURDLES.push({
            x: (a.x + x) / 2,
            y: (a.z + y) / 2,
            w: Math.hypot(x - a.x, y - a.z) / 2,
            d: 0.2,
            r: -Math.atan2(y - a.z, x - a.x),
            h: 6.2,
            m: 'fence',
          });
        }
        if (last && last.distanceTo(c) < 24) for (const h of [2.2, 4, 5.8]) beam(p.g, last.clone().setY(last.y + h), c.clone().setY(c.y + h), 0.07, line, 3);
      }
      last = ok ? c : null;
    },
  );
  crowd(p.g, 'fencepost', posts, o => part(o, slab(0.7, 7, 0.7), surf('bark', '#a89a86'), 0, 3, 0));
}
function hideStock(t) {
  // t: who is at the hide. Their food and spare batteries lie there, as many as they still have
  RL.hide.visible = !!t;
  if (!t) return;
  const food = t.carry.food / Math.max(1, t.people.length),
    show = (L, n) => L.forEach((o, i) => (o.visible = i < n));
  show(RL.stock.jug, Math.ceil(food / 2));
  show(RL.stock.tin, Math.ceil(food * 1.5));
  show(RL.stock.batt, t.carry.batt);
}
function hideSite(o) {
  // a low tarp in camouflage, and a few days of living under it
  const camo = surf('camo', '#b9b79c', { side: THREE.DoubleSide }),
    blk = flat('#232426'),
    g = new THREE.PlaneGeometry(17, 13, 8, 6),
    a = g.attributes.position;
  for (let i = 0; i < a.count; i++) a.setZ(i, -Math.abs(a.getX(i)) * 0.32 - Math.sin(a.getY(i) * 1.1) * 0.2);
  g.rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  part(o, g, camo, 0, 5.2, -4);
  beam(o, V3(0, 5.2, -11), V3(0, 5.2, 3), 0.16, surf('bark'));
  for (const z of [-11, 3]) beam(o, V3(0, 0, z), V3(0, 5.2, z), 0.2, surf('bark'));
  part(o, rbox(3.6, 0.6, 9.6, 0.25), surf('canvas', '#6d7050'), -2, 0.3, -5);
  part(o, rbox(3, 1, 1.6, 0.4), surf('canvas', '#8d8b7c'), -2, 0.9, -9);
  part(o, rbox(2.6, 3.8, 1.8, 0.5), surf('canvas', '#59664f'), 3.2, 1.9, -8.6);
  for (const x of [2.4, 4]) part(o, new THREE.CylinderGeometry(0.75, 0.75, 1.9, 10), surf('canvas', '#a9b8bd'), x, 0.95, -5.4);
  for (let i = 0; i < 4; i++) part(o, new THREE.CylinderGeometry(0.28, 0.28, 0.55, 8), flat('#9a978c'), 1.8 + (i % 2) * 0.7, 0.28, -3 + i * 0.5);
  for (let i = 0; i < 3; i++) part(o, slab(0.5, 0.4, 0.8), blk, 3.6 + i * 0.6, 0.2, -2.6);
  for (const k of [-1, 1]) part(o, new THREE.CylinderGeometry(0.24, 0.32, 1.2, 8), blk, k * 0.32 - 0.6, 0.5, 2.6).rotation.x = Math.PI / 2;
}
function flagPondSigns() {
  // Traces in Flag Pond of the resistance and of the enemy. The player finds these on foot, so they show only there
  const g = (RL.signs = new THREE.Group()),
    put = (id, f, turn = 0) => {
      const s = SIGNS[id],
        o = new THREE.Group();
      f(o, s);
      weld(o);
      sit(o, s.x, s.y, s.r + turn);
      g.add(o);
    };
  put('CHALK', o => {
    const m = flat('#e4e0d4'),
      L = (x0, y0, x1, y1) => beam(o, V3(x0 + 12.2, y0, 1), V3(x1 + 12.2, y1, 1), 0.12, m, 4);
    // a dipper: seven strokes, low on the right-hand door
    L(-2.4, 8.4, -1.2, 8);
    L(-1.2, 8, 0, 7.4);
    L(0, 7.4, 0.3, 6);
    L(0.3, 6, 2.2, 5.8);
    L(2.2, 5.8, 2.5, 7.3);
    L(2.5, 7.3, 0, 7.4);
  });
  put(
    'CACHE',
    made('cache', o => {
      for (const [x, z, s] of [
        [0, 0, 4.6],
        [4.4, 1, 3.6],
        [1.4, 4, 3.4],
      ])
        part(o, slab(s, s * 0.8, s, 8), surf('plank'), x, s * 0.4, z);
      const t = part(o, new THREE.ConeGeometry(6.4, 4.4, 9, 2), surf('camo', '#b9b79c'), 1.6, 2.2, 1.4);
      t.rotation.y = 0.4;
      for (let i = 0; i < 9; i++)
        beam(o, V3(Math.cos(i) * 7, 0.2, Math.sin(i) * 7), V3(Math.cos(i + 2.4) * 3, 4, Math.sin(i + 2.4) * 3), 0.18, surf('bark', '#8d7a62'), 4);
    }),
  );
  put(
    'ANTENNA',
    made('hidantenna', o => {
      part(o, new THREE.CylinderGeometry(0.4, 0.55, 26, 7), surf('bark'), 0, 13, 0);
      for (const y of [17, 21, 25]) part(o, slab(9 - (y - 17) * 0.5, 0.2, 0.2), flat('#8d8c84'), 0, y, 0);
      part(o, new THREE.ConeGeometry(4.4, 9, 8, 1, true), surf('camo', '#a9a78c', { side: THREE.DoubleSide }), 0, 20.6, 0);
      beam(o, V3(0, 14, 0), V3(5, 3, 14), 0.08, flat('#232426'), 3);
    }),
  );
  put(
    'CELLAR',
    made('cellar', o => {
      part(o, slab(9.6, 3, 10, 9), surf('rock', '#a39d90'), 0, 0.8, 0).rotation.x = 0.14;
      for (const k of [-1, 1]) {
        const q = part(o, slab(4, 0.5, 8.6, 9), surf('plank', '#8d7a62'), k * 2.1, 2.6, 0.2);
        q.rotation.x = 0.14;
        part(o, slab(1.4, 0.3, 0.3), flat('#33332f'), k * 0.9, 3, 1.4);
      }
    }),
  );
  put('GUARDED', o => {
    for (const k of [-1, 1]) {
      const q = new THREE.Group();
      THING.sandbags(3)(q);
      q.position.set(k * 13, 0, 0);
      o.add(q);
    }
    const w = new THREE.Group();
    THING.wire(3)(w);
    w.position.set(22, 0, -4);
    w.rotation.y = 1.4;
    o.add(w);
    const f = new THREE.Group();
    made('banner', q => {
      part(q, slab(0.4, 26, 0.4), surf('metal', '#8d8c84'), 0, 12, 0);
      part(q, slab(9, 5, 0.12), surf('canvas', '#8a3a32'), 4.6, 22, 0);
    })(f);
    f.position.set(-17, 0, -9);
    o.add(f);
  });
  put(
    'NOTICES',
    made('notices', o => {
      for (const x of [-4.4, 4.4]) part(o, slab(0.8, 11, 0.8), surf('bark', '#8d7a62'), x, 5, 0);
      part(o, slab(9.6, 6, 0.4, 9), surf('plank', '#a59a88'), 0, 7.6, 0);
      for (const [x, y, t] of [
        [-2.9, 7.9, ['CURFEW', 'DUSK TO DAWN']],
        [0.2, 7.5, ['RADIOS', 'FORBIDDEN']],
        [3, 7.8, ['RATION', 'CARDS']],
      ])
        sign(o, t, 0.5, 0.62, x / M, y / M, 0.05, 0, '#d9d2bd');
    }),
    0,
  );
  put(
    'RATIONS',
    made('rations', o => {
      part(o, slab(14, 0.5, 4.4), surf('plank'), 0, 4.4, 0);
      for (const x of [-6, 6]) part(o, slab(0.5, 4.2, 3.6), surf('plank'), x, 2.1, 0);
      for (let i = 0; i < 6; i++) part(o, rbox(4, 1.8, 2.6, 0.6), surf('canvas', '#d9d0b4'), -4 + (i % 3) * 4, 0.9 + ((i / 3) | 0) * 1.7, -5);
      for (let i = 0; i < 4; i++) part(o, slab(2.4, 1.8, 2.4, 8), surf('plank', '#c9b08c'), -4.8 + i * 3.1, 5.6, 0);
      for (let i = 0; i < 5; i++) {
        part(o, slab(0.4, 5, 0.4), surf('metal', '#8d8c84'), -9 - i * 6, 2.4, 6);
        if (i) beam(o, V3(-3 - i * 6, 4.6, 6), V3(-9 - i * 6, 4.6, 6), 0.1, flat('#a5483a'), 3);
      }
    }),
  );
  scene.add(g);
  const s = SIGNS.PARKED;
  wreck(scene, s.x, s.y, s.r + Math.PI / 2, 'truck', '#6d7058', 'kept');
}

// ---- Roads ----
function sweep(line, prof, mat, { off = 0, lift = 0, on = 0, gap = 0, skip = () => false, chunk = 1400, cast = false } = {}) {
  // draws a cross-section along a road: a painted line, or the concrete divider. on and gap make dashes. prof: [across, up]
  let P_ = [],
    U_ = [],
    I = [],
    run = 0,
    prev = -1;
  const flush = () => {
      if (I.length) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P_, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(U_, 2));
        g.setIndex(I);
        g.computeVertexNormals();
        const o = new THREE.Mesh(g, mat);
        o.castShadow = cast;
        o.receiveShadow = true;
        scene.add(o);
      }
      P_ = [];
      U_ = [];
      I = [];
      prev = -1;
    },
    step = on ? on / 2 : 20,
    pts = [];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i],
      n = Math.max(1, Math.ceil(dist(a, b) / step));
    for (let k = 0; k < n; k++) pts.push({ x: lerp(a.x, b.x, k / n), y: lerp(a.y, b.y, k / n) });
  }
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 2)],
      b = pts[Math.min(pts.length - 1, i + 2)],
      L = dist(a, b) || 1,
      nx = (b.y - a.y) / L,
      ny = -(b.x - a.x) / L;
    if (i) run += dist(p, pts[i - 1]);
    if (run % chunk < 12 && P_.length > 60) {
      const keep = prev >= 0;
      flush();
      if (keep) i--; // a hair's gap is hidden by the next piece starting one step back
    }
    const x0 = p.x + nx * off,
      y0 = p.y + ny * off;
    if (skip(x0, y0) || (on && run % (on + gap) > on)) {
      prev = -1;
      return;
    }
    const k = P_.length / 3;
    prof.forEach(([u, h], j) => {
      const x = x0 + nx * u,
        y = y0 + ny * u;
      P_.push(x, hAt(x, y) + lift + h, y);
      U_.push(run / 14, j / 2);
    });
    if (prev >= 0)
      for (let j = 0; j < prof.length - 1; j++) {
        const q = prev + j,
          e = k + j;
        I.push(q, q + 1, e, q + 1, e + 1, e);
      }
    prev = k;
  });
  flush();
}
const paintMat = c =>
  bm('paint' + c, () =>
    lit(new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 'buildflat'),
  );
function highway() {
  const big = ROADS[1],
    white = paintMat('#b9b7ad'),
    yellow = paintMat('#a8924a'),
    onBridge = (x, y) => BRIDGES.some(b => Math.hypot(b.x - x, b.y - y) < b.len / 2 + 4),
    stop = nearOn([big], PLACE.TRUCKSTOP),
    cross = nearOn([big], closest(TRAIL, nearOn([big], PLACE.GAP))),
    open = (x, y) => Math.hypot(x - stop.x, y - stop.y) < 130 || Math.hypot(x - cross.x, y - cross.y) < 26,
    line = [
      [-0.45, 0],
      [0.45, 0],
    ];
  // Interstate 26: a concrete divider down the middle, two lanes each way
  sweep(
    big,
    [
      [-1.7, 0],
      [-1.7, 0.8],
      [-0.8, 2],
      [-0.5, 5],
      [0.5, 5],
      [0.8, 2],
      [1.7, 0.8],
      [1.7, 0],
    ],
    surf('rock', '#c9c4b8', { side: THREE.DoubleSide }),
    { skip: open, cast: true },
  );
  for (const k of [-1, 1]) {
    sweep(big, line, yellow, { off: k * 3.4, lift: 0.4, skip: (x, y) => onBridge(x, y) });
    sweep(big, line, white, { off: k * 13.6, lift: 0.4, on: 12, gap: 32, skip: onBridge });
    sweep(big, line, white, { off: k * 24, lift: 0.4, skip: onBridge });
  }
  for (const r of ROADS)
    if (r.paved && r !== big)
      for (const k of [-1, 1])
        sweep(
          r,
          [
            [-0.25, 0],
            [0.25, 0],
          ],
          yellow,
          { off: k * 0.6, lift: 0.4, skip: onBridge },
        );
  // green signs, on two posts at the side
  const post = (at, side, lines, back, w = 5.4, h = 2.4) => {
    const n = nearOn([big], at),
      e = placer(n.h, n.x, n.y);
    e.put(side * 7.4, 0, side > 0 ? 0 : Math.PI, o => {
      for (const x of [-0.36, 0.36]) part(o, slab(0.6, 21, 0.6), surf('metal', '#8d8c84'), x * w * M, 9.6, 0);
      sign(o, lines, w, h, 0, 3.4, 0.08, 0, back);
      part(o, slab(w * M, h * M, 0.3), surf('metal', '#8d8c84'), 0, 3.4 * M, 0);
    });
    e.done();
  };
  const pt = i => big[clamp(i, 1, big.length - 2)];
  post(pt(10), 1, ['Flag Pond', 'EXIT  1 MILE']);
  post(pt(15), 1, ['Flag Pond', 'NEXT RIGHT']);
  post(pt(28), 1, ['Sams Gap  4', 'Asheville  32']);
  post(pt(57), 1, ['Scenic Overlook', 'NEXT RIGHT'], '#5a4330');
  post(pt(61), -1, ['Tennessee', 'Unicoi County']);
  post({ x: stop.x + Math.sin(stop.h) * 330, y: stop.y + Math.cos(stop.h) * 330 }, -1, ['TRUCKS', 'MUST STOP']);
  post({ x: RAMP[0].x, y: RAMP[0].y }, -1, ['RUNAWAY', 'TRUCK RAMP'], '#8d7a2e');
  // the ramp: a bed of gravel climbing away from the road, with barrels of sand at its end
  const e = RAMP[RAMP.length - 1],
    d = RAMP[RAMP.length - 2],
    q = placer(Math.atan2(e.x - d.x, e.y - d.y), e.x, e.y);
  for (let i = 0; i < 9; i++) q.put(((i % 3) - 1) * 1.3, ((i / 3) | 0) * 1.3, 0, THING.barrel);
  q.done();
}
// Planks across the smaller creeks, one near each of the towns with a church. deck: how high they are
const PLANKS = [];
function footbridges() {
  for (const id of ['FLAGPOND', 'RICECREEK']) {
    const t = PLACE[id];
    let best = null;
    for (const s of WATER.segs) {
      const x = (s.a.x + s.b.x) / 2,
        y = (s.a.y + s.b.y) / 2,
        d = Math.hypot(x - t.x, y - t.y),
        h = Math.atan2(s.dx, s.dy) + Math.PI / 2;
      if (d < 130 || d > 1100 || s.w1 > 13 || roadD(x, y) < 50 || onBuilt(x, y, 24) || BRIDGES.some(b => Math.hypot(b.x - x, b.y - y) < 90)) continue;
      const ends = [-1, 1].map(k => hAt(x + Math.sin(h) * 19 * k, y + Math.cos(h) * 19 * k)),
        score = d + Math.abs(ends[0] - ends[1]) * 150;
      if (!best || score < best.score) best = { x, y, h, score, deck: Math.max(...ends) + 2.9 };
    }
    if (!best) continue;
    PLANKS.push(best);
    const o = lateModel(
      'footbridge',
      () => building('footbridge'),
      () => {
        const q = new THREE.Group(),
          m = surf('plank', '#a59a88');
        part(q, slab(38, 0.6, 6), m, 0, 2.7, 0);
        weld(q);
        return q;
      },
    );
    o.position.set(best.x, best.deck - 2.9, best.y);
    o.rotation.y = best.h - Math.PI / 2;
    scene.add(o);
  }
}
// how far above the ground someone on the planks stands, or 0
function onPlanks(x, y) {
  for (const b of PLANKS) {
    const dx = x - b.x,
      dy = y - b.y,
      u = dx * Math.sin(b.h) + dy * Math.cos(b.h),
      v = dx * Math.cos(b.h) - dy * Math.sin(b.h);
    if (Math.abs(u) < 19 && Math.abs(v) < 3.6) return b.deck - hAt(x, y);
  }
  return 0;
}
function creekRocks() {
  // boulders along the edges of the creeks, drawn only while somebody is on foot
  RL.rocks = new THREE.Group();
  scene.add(RL.rocks);
  const r = mulberry(77),
    by = new Map();
  let left = 40;
  for (const s of WATER.segs) {
    const n = Math.hypot(s.dx, s.dy);
    for (; left < n; left += 45 + r() * 130) {
      const t = left / n,
        k = (r() < 0.5 ? -1 : 1) * s.w1 * (0.55 + r() * 0.6),
        x = s.a.x + s.dx * t + (s.dy / n) * k,
        y = s.a.y + s.dy * t - (s.dx / n) * k,
        z = 0.55 + r() * r() * 1.3;
      if (roadD(x, y) < 26 || BRIDGES.some(b => Math.hypot(b.x - x, b.y - y) < b.len) || PLANKS.some(b => Math.hypot(b.x - x, b.y - y) < 30)) continue;
      const o = new THREE.Group(),
        id = `${(x / 1800) | 0},${(y / 1800) | 0},${r() < 0.5 ? 'A' : 'B'}`;
      o.position.set(x, hAt(x, y) - z * 0.5, y);
      o.rotation.set((r() - 0.5) * 0.4, r() * 6.28, (r() - 0.5) * 0.4);
      o.scale.set(z, z * (0.7 + r() * 0.4), z);
      if (!by.has(id)) by.set(id, []);
      by.get(id).push(o);
    }
    left -= n;
  }
  for (const [id, L] of by)
    crowd(RL.rocks, 'rock' + id.slice(-1), L, o => part(o, rockGeo(id.endsWith('A') ? 3 : 8), surf('rock', '#a8a49a'), 0, 1, 0).scale.setScalar(5));
}
function roadside() {
  // bridges, power poles with sagging wires, and a few cars that never got home
  const g = new THREE.Group();
  scene.add(g);
  for (const b of BRIDGES) {
    const o = new THREE.Group(),
      con = surf('rock', '#b5b0a4'),
      st = surf('rust', '#8d8a80'),
      w = b.w * 2 + (b.big ? 4 : 5),
      L = b.len;
    part(o, slab(w, 3, L), con, 0, -1.5, 0);
    if (b.big || ROADS.find(r => r.name === b.road).paved) part(o, slab(b.w * 2, 0.2, L), surf('rock', '#55544f'), 0, 0.02, 0);
    for (const k of [-1, 1]) {
      const x = k * (w / 2 - 0.6);
      if (b.big) part(o, slab(1.6, 4.6, L), con, x, 2.2, 0);
      else {
        part(o, slab(0.8, 0.8, L), st, x, 4.8, 0);
        part(o, slab(0.6, 0.6, L), st, x, 2.8, 0);
        for (let z = -L / 2 + 1; z <= L / 2; z += (L - 2) / Math.round(L / 11)) part(o, slab(0.8, 5, 0.8), st, x, 2.4, z);
      }
      part(o, slab(w, 14, 4), con, 0, -8, k * (L / 2 - 2));
    }
    weld(o);
    o.position.set(b.x, hAt(b.x, b.y) + DECK, b.y);
    o.rotation.y = b.h;
    g.add(o);
  }
  const main = ROADS[0],
    ps = [];
  for (let i = 1; i < main.length - 1; i += 1) {
    const a = main[i - 1],
      b = main[i + 1],
      h = Math.atan2(b.x - a.x, b.y - a.y),
      x = main[i].x + Math.cos(h) * 19,
      y = main[i].y - Math.sin(h) * 19;
    if (riverD(x, y) < RIVER_W + 10 || roadD(x, y) < 14 || ROADS.big.d(x, y) < 12 || inWall(x, y, 6) || onBuilt(x, y, 8)) {
      ps.push(null);
      continue;
    }
    ps.push({ x, y, h, z: hAt(x, y) });
  }
  const good = ps.filter(Boolean);
  const poles = good.map((p, i) => {
    const o = new THREE.Group();
    o.position.set(p.x, p.z, p.y);
    o.rotation.set((((i * 7) % 5) - 2) * 0.012, p.h, (((i * 13) % 5) - 2) * 0.015);
    return o;
  });
  for (let i = 0; i < poles.length; i += 12)
    crowd(g, 'powerpole', poles.slice(i, i + 12), pole => {
      const wd = surf('bark', '#a89a86');
      part(pole, new THREE.CylinderGeometry(0.5, 0.75, 46, 7), wd, 0, 22, 0);
      part(pole, slab(12, 0.8, 0.8), wd, 0, 41, 0);
      for (const x of [-5, -1.8, 1.8, 5]) part(pole, new THREE.CylinderGeometry(0.25, 0.25, 1, 6), flat('#5d6a68'), x, 42, 0);
    });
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
            lerp(a.z, b.z, t) + 42.4 - Math.sin(t * Math.PI) * 4.5,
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
  for (const [road, off, every] of [
    [main, 11, 7],
    [ROADS[1], 21, 5],
  ])
    for (let i = 5; i < road.length - 3; i += every + ((r() * 5) | 0)) {
      const p = road[i],
        q = road[i + 1],
        h = Math.atan2(q.x - p.x, q.y - p.y),
        s = r() < 0.5 ? -1 : 1,
        x = p.x + Math.cos(h) * off * s,
        y = p.y - Math.sin(h) * off * s;
      if (
        riverD(x, y) > RIVER_W + 24 &&
        !inWall(x, y, 24) &&
        !BRIDGES.some(b => Math.hypot(b.x - x, b.y - y) < b.len) &&
        Math.hypot(x - PLACE.TRUCKSTOP.x, y - PLACE.TRUCKSTOP.y) > 260
      )
        wreck(g, x, y, h - Math.PI / 2 + (r() - 0.5) * 0.7, r() < 0.35 ? 'pickup' : 'sedan');
    }
}
