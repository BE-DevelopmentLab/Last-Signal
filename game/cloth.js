// Cloth that hangs, swings and is pushed aside: coat tails, the ends of scarves, washing. Each piece is a net of points with weight, held by
// threads that do not stretch. Gravity, the wind and the way they were already moving carry them; legs and bodies push them out.
// It only draws: nothing here may change the game or call R(). Lengths are those of the map (5 to the metre), except where it says "model".
const DRAPE = {
  step: 1 / 75, // seconds. Always the same, however fast the pictures come, or the cloth would grow stiffer and softer
  most: 4, // steps in one picture
  give: 1.12, // how far a thread can be drawn out, in its own length
  pulls: 4, // how often each step the threads are made their right length again
  fall: 49, // gravity: 9.8 metres
  air: 2.1, // how fast the wind takes cloth with it
  wind: [5, 2], // map units a second, on a mild day
  far: 330, // beyond this from the eye it is not drawn
  jerk: 7, // when what holds it has moved further than this in one picture, it starts again at rest
};
// Who wears what. long and out in model lengths (10 to the metre): how far a coat reaches below the belt, and how wide it hangs
const GARB = {
  amanda: { coat: { color: '#432e32', long: 4.6, out: 1.2 } },
  volnone: { coat: { color: '#534d41', long: 3.2, out: 1.12, some: 0.6 } },
  volnone2: { coat: { color: '#655951', long: 5.2, out: 1.24 }, scarf: { color: '#74817b' } },
  volrifle: { coat: { color: '#514538', long: 3.4, out: 1.14, some: 0.7 } },
  volshotgun: { coat: { color: '#665e4d', long: 4.4, out: 1.2 }, scarf: { color: '#877f70' } },
  volpistol: { coat: { color: '#4e4f53', long: 3, out: 1.12, some: 0.5 } },
};
const DRAPES = new Map(); // owner to its pieces: a person, or a thing the washing hangs on
const CP = Array.from({ length: 10 }, () => new THREE.Vector3()),
  CM = new THREE.Matrix4();
let drapeN = 0;

// A net of cols by rows points. at(i, j) says where each one is at the start. The first row is held
function netOf(cols, rows, color, at) {
  const n = cols * rows,
    c = {
      cols,
      rows,
      n,
      p: new Float32Array(n * 3),
      q: new Float32Array(n * 3),
      held: new Float32Array(cols * 3),
      a: [],
      b: [],
      l: [],
      s: [],
      left: 0,
      rub: 0.4,
    },
    v = new THREE.Vector3(),
    thread = (i, j, k, m, s) => {
      if (k >= cols || m >= rows || k < 0) return;
      const a = j * cols + i,
        b = m * cols + k;
      c.a.push(a);
      c.b.push(b);
      c.s.push(s);
      c.l.push(Math.hypot(c.p[a * 3] - c.p[b * 3], c.p[a * 3 + 1] - c.p[b * 3 + 1], c.p[a * 3 + 2] - c.p[b * 3 + 2]));
    };
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      at(i, j, v);
      v.toArray(c.p, (j * cols + i) * 3);
    }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      thread(i, j, i, j + 1, 1);
      thread(i, j, i + 1, j, 0.9);
      thread(i, j, i + 1, j + 1, 0.35); // on the slant cloth gives
      thread(i, j, i - 1, j + 1, 0.35);
      thread(i, j, i + 2, j, 0.12); // and it does not like to fold sharply
      thread(i, j, i, j + 2, 0.15);
    }
  c.q.set(c.p);
  c.held.set(c.p.subarray(0, cols * 3));
  const g = new THREE.BufferGeometry(),
    uv = [],
    ix = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      uv.push((j / (rows - 1)) * 1.4, (i / (cols - 1)) * 1.4);
      if (i < cols - 1 && j < rows - 1) {
        const a = j * cols + i;
        ix.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
      }
    }
  c.at = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', c.at);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  c.o = new THREE.Mesh(g, rmat('drape' + color, { map: texOf(RL.skins.cloth, [1, 1]), color, side: THREE.DoubleSide }));
  c.o.castShadow = c.o.receiveShadow = true;
  c.o.frustumCulled = false;
  FG.add(c.o);
  return c;
}
// The breeze at a place: it comes and goes, and not everywhere at once
function breeze(x, y, s, out) {
  const k =
    (0.55 + 0.45 * Math.sin(s * 0.7 + x * 0.013) * Math.sin(s * 0.31 + y * 0.017) + 0.3 * Math.sin(s * 2.3 + x * 0.05 + y * 0.03)) *
    (0.6 + 1.6 * weather().wind);
  return out.set(DRAPE.wind[0] * k, 0.5 * Math.sin(s * 1.9 + x), DRAPE.wind[1] * k + 1.4 * Math.sin(s * 1.3 + y * 0.04));
}
// One moment for one net. solids: [from, to, thickness at each end], in map lengths. k: how far along from the last held row to this one
function netStep(c, was, k, h, wind, solids, floor) {
  const { p, q, n, cols, a, b, l, s, held } = c,
    drag = Math.exp(-DRAPE.air * h),
    g = DRAPE.fall * h * h;
  for (let i = cols; i < n; i++) {
    const o = i * 3;
    for (let e = 0; e < 3; e++) {
      const x = p[o + e],
        w = (e ? (e === 1 ? wind.y : wind.z) : wind.x) * h;
      p[o + e] = x + w + (x - q[o + e] - w) * drag - (e === 1 ? g : 0);
      q[o + e] = x;
    }
  }
  for (let i = 0; i < cols * 3; i++) {
    q[i] = p[i];
    p[i] = was[i] + (held[i] - was[i]) * k;
  }
  for (let r = 0; r < DRAPE.pulls; r++) {
    for (let t = 0; t < a.length; t++) {
      const i = a[t] * 3,
        j = b[t] * 3,
        x = p[j] - p[i],
        y = p[j + 1] - p[i + 1],
        z = p[j + 2] - p[i + 2],
        d = Math.sqrt(x * x + y * y + z * z) || 1e-6,
        fi = a[t] < cols ? 0 : 1,
        fj = b[t] < cols ? 0 : 1;
      if (!(fi + fj)) continue;
      const f = (((d - l[t]) / d) * s[t]) / (fi + fj);
      p[i] += x * f * fi;
      p[i + 1] += y * f * fi;
      p[i + 2] += z * f * fi;
      p[j] -= x * f * fj;
      p[j + 1] -= y * f * fj;
      p[j + 2] -= z * f * fj;
    }
    if (r % 2 === 0 && r < DRAPE.pulls - 1) continue;
    for (const [A, B, ra, rb] of solids) {
      const ux = B.x - A.x,
        uy = B.y - A.y,
        uz = B.z - A.z,
        uu = ux * ux + uy * uy + uz * uz || 1e-6;
      for (let i = cols; i < n; i++) {
        const o = i * 3,
          dx = p[o] - A.x,
          dy = p[o + 1] - A.y,
          dz = p[o + 2] - A.z,
          t = clamp((dx * ux + dy * uy + dz * uz) / uu, 0, 1),
          ex = dx - ux * t,
          ey = dy - uy * t,
          ez = dz - uz * t,
          d2 = ex * ex + ey * ey + ez * ez,
          R_ = ra + (rb - ra) * t;
        if (d2 >= R_ * R_ || d2 < 1e-9) continue;
        const f = R_ / Math.sqrt(d2) - 1;
        p[o] += ex * f;
        p[o + 1] += ey * f;
        p[o + 2] += ez * f;
        // it drags along what it lies on
        for (let e = 0; e < 3; e++) q[o + e] += (p[o + e] - q[o + e]) * c.rub * 0.3;
      }
    }
    if (floor != null) for (let i = cols; i < n; i++) if (p[i * 3 + 1] < floor) p[i * 3 + 1] = floor;
  }
  // cloth gives a little and then no more: what is left is taken up from the
  // held row down, each thread bringing its lower end along
  for (let r = 0; r < 2; r++)
    for (let t = 0; t < a.length; t++) {
      if (s[t] < 0.9) continue;
      const i = a[t] * 3,
        j = b[t] * 3,
        d = Math.hypot(p[j] - p[i], p[j + 1] - p[i + 1], p[j + 2] - p[i + 2]),
        most = l[t] * DRAPE.give;
      if (d <= most || b[t] < cols) continue;
      const side = b[t] - a[t] === 1 && a[t] >= cols ? 0.5 : 0, // along a row both ends move
        f = 1 - most / d;
      for (let e = 0; e < 3; e++) {
        const x = (p[j + e] - p[i + e]) * f;
        p[j + e] -= x * (1 - side);
        q[j + e] -= x * (1 - side) * 0.8;
        p[i + e] += x * side;
        q[i + e] += x * side * 0.8;
      }
    }
}
// One picture. c.held is where the held row is now, `solids` what is in the way
function netTick(c, dt, solids, floor) {
  const cols3 = c.cols * 3,
    was = c.was || (c.was = new Float32Array(cols3));
  was.set(c.p.subarray(0, cols3));
  const jump = Math.hypot(c.held[0] - was[0], c.held[1] - was[1], c.held[2] - was[2]);
  if (jump > DRAPE.jerk) {
    // carried off somewhere: it goes along as it was, and settles there
    const d = [0, 1, 2].map(e => c.held[e] - was[e]);
    for (let i = 0; i < c.n * 3; i++) {
      c.p[i] += d[i % 3];
      c.q[i] = c.p[i];
    }
    was.set(c.held);
  }
  let left = c.left + Math.min(dt, 0.1),
    N = Math.min(DRAPE.most, Math.floor(left / DRAPE.step));
  c.left = Math.min(left - N * DRAPE.step, DRAPE.step);
  if (c.fresh !== false) {
    c.fresh = false;
    N = 45; // let it fall into place before it is first seen
    was.set(c.held);
  }
  const wind = breeze(c.held[0], c.held[2], F.s, CP[9]);
  for (let i = 1; i <= N; i++) netStep(c, was, i / N, DRAPE.step, wind, solids, floor);
  if (!N) c.p.set(c.held); // the held row stays on what holds it
  // drawn from a point close by, because the map is large
  const o = c.o.position.set(c.held[0], c.held[1], c.held[2]),
    A = c.at.array;
  for (let i = 0; i < c.n; i++) {
    A[i * 3] = c.p[i * 3] - o.x;
    A[i * 3 + 1] = c.p[i * 3 + 1] - o.y;
    A[i * 3 + 2] = c.p[i * 3 + 2] - o.z;
  }
  c.at.needsUpdate = true;
  c.o.geometry.computeVertexNormals();
  c.o.visible = true;
}
function drapesOf(owner, make) {
  let d = DRAPES.get(owner);
  if (!d) DRAPES.set(owner, (d = make()));
  d.seen = drapeN;
  return d;
}

// ---- What people wear ----
// Where a point of the body as built is now, when it goes with one bone
function skinned(g, bone, v) {
  const R_ = rigOf(g);
  return v.multiplyScalar(0.1).applyMatrix4(CM.multiplyMatrices(g.bones[bone].matrixWorld, R_.inv[bone]));
}
const LIMBS = [];
function limbsOf(g) {
  let i = 0;
  const seg = (bone, x0, y0, z0, x1, y1, z1, ra, rb) => {
    const s = LIMBS[i] || (LIMBS[i] = [new THREE.Vector3(), new THREE.Vector3(), 0, 0]);
    i++;
    skinned(g, bone, s[0].set(x0, y0, z0));
    skinned(g, bone, s[1].set(x1, y1, z1));
    s[2] = ra * FIELD.scale;
    s[3] = rb * FIELD.scale;
  };
  seg('thigh_r', -0.95, 9.1, 0, -1.05, 5.1, 0.12, 1.24, 1);
  seg('thigh_l', 0.95, 9.1, 0, 1.05, 5.1, 0.12, 1.24, 1);
  seg('shin_r', -1.05, 5.1, 0.12, -1.1, 1.6, -0.3, 0.92, 0.75);
  seg('shin_l', 1.05, 5.1, 0.12, 1.1, 1.6, -0.3, 0.92, 0.75);
  seg('chest', -0.3, 11, -0.3, -0.3, 14.4, -0.15, 1.72, 1.62);
  seg('chest', 0.3, 11, -0.3, 0.3, 14.4, -0.15, 1.72, 1.62);
  // between the legs, so that no corner of a coat is caught there
  const mid = LIMBS[i] || (LIMBS[i] = [new THREE.Vector3(), new THREE.Vector3(), 1.15 * FIELD.scale, 0.75 * FIELD.scale]);
  mid[0].copy(LIMBS[0][0]).lerp(LIMBS[1][0], 0.5);
  mid[1].copy(LIMBS[0][1]).lerp(LIMBS[1][1], 0.5);
  return LIMBS;
}
// Called for everyone drawn, living or not, once they are posed. who: the model they are drawn from
function dress(g, m, who, dt, armed) {
  const W_ = GARB[who];
  if (!W_ || Math.hypot(m.x - cam3.position.x, m.y - cam3.position.z) > DRAPE.far) return;
  const seed = bodyOf(m).seed,
    k = FIELD.scale;
  g.updateMatrixWorld(true);
  const old = DRAPES.get(m);
  if (old && old.who !== who) undrape(m);
  const ring = (i, v, d, down = 0) => {
      // open in front, from one side of the buttons round to the other
      const a = 0.16 + (i / 14) * (6.2832 - 0.32),
        s = Math.sin(a),
        c = Math.cos(a),
        w = 1 + (d.out - 1) * (down / d.long);
      return v.set(s * 1.86 * w, 9.85 - down, (c * 1.34 - 0.08) * w);
    },
    tail = (i, side, v) => v.set((side ? 0.2 : -0.95) + i * 0.4, 14.55 - Math.abs(i - 1) * 0.1, 1.62);
  const D = drapesOf(m, () => {
    const d = { who, nets: [] },
      c = W_.coat,
      s = W_.scarf;
    if (c && (!c.some || (seed * 17) % 1 < c.some)) {
      const net = netOf(15, 7, c.color, (i, j, v) => skinned(g, 'pelvis', ring(i, v, c, (j / 6) * c.long)));
      d.nets.push(net);
    }
    if (s)
      for (const side of [0, 1]) {
        const net = netOf(3, 8, s.color, (i, j, v) => {
          skinned(g, 'chest', tail(i, side, v));
          v.y -= j * (side ? 0.5 : 0.4) * k;
        });
        net.end = side + 1; // which end of the scarf
        d.nets.push(net);
      }
    return d;
  });
  if (!D.nets.length) return;
  const solids = limbsOf(g),
    floor = hAt(m.x, m.y) + 0.12;
  for (const c of D.nets) {
    if (c.end && armed) {
      c.o.visible = false; // tucked in, out of the way of the weapon
      continue;
    }
    for (let i = 0; i < c.cols; i++)
      (c.end ? skinned(g, 'chest', tail(i, c.end - 1, CP[0])) : skinned(g, 'pelvis', ring(i, CP[0], W_.coat))).toArray(c.held, i * 3);
    netTick(c, dt, c.end ? solids.slice(4, 6) : [...solids.slice(0, 4), solids[6]], floor);
  }
}

// ---- A cloth held in two hands ----
function heldCloth(g, m, dt, on) {
  if (!on) return;
  const key = bodyOf(m);
  const R_ = g.bones.hand_r.localToWorld(CP[1].set(0, 0.09, 0)),
    L = g.bones.hand_l.localToWorld(CP[2].set(0, 0.09, 0)),
    n = 8;
  const c = drapesOf(key, () => {
    const wide = Math.max(R_.distanceTo(L), 1.3) * 1.25;
    return {
      nets: [
        netOf(n, 8, ['#a9a08a', '#8f9aa0', '#a58a7a'][((key.seed * 91) % 3) | 0], (i, j, v) =>
          v
            .copy(R_)
            .lerp(L, 0.5)
            .add(
              CP[3]
                .copy(L)
                .sub(R_)
                .normalize()
                .multiplyScalar((i / (n - 1) - 0.5) * wide),
            )
            .setY(R_.y - j * 0.3),
        ),
      ],
    };
  }).nets[0];
  // it sags a little between the hands
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    CP[3].copy(R_).lerp(L, t);
    CP[3].y -= Math.sin(t * Math.PI) * 0.18;
    CP[3].toArray(c.held, i * 3);
  }
  netTick(c, dt, limbsOf(g), hAt(m.x, m.y) + 0.1);
}

// ---- Washing on a line ----
const LINES = []; // the washing lines that stand in the yards (places.js)
// The model of the line has stiff washing on it: that is left out, and ours hangs there instead
const BARE = new Map();
function bareLine(o) {
  o.updateMatrixWorld(true);
  const into = o.matrixWorld.clone().invert(),
    v = new THREE.Vector3();
  o.traverse(q => {
    if (!q.isMesh) return;
    let g = BARE.get(q.geometry);
    if (!g) {
      const p = q.geometry.attributes.position,
        ix = q.geometry.index.array,
        m = into.clone().multiply(q.matrixWorld),
        s = o.scale.y,
        cloth = i => {
          v.fromBufferAttribute(p, i).applyMatrix4(m);
          return Math.abs(v.x) < 1.95 && v.y > 0.6 && v.y < 1.835 && v.z > 0.12;
        },
        keep = [];
      for (let t = 0; t < ix.length; t += 3) if (!(cloth(ix[t]) && cloth(ix[t + 1]) && cloth(ix[t + 2]))) keep.push(ix[t], ix[t + 1], ix[t + 2]);
      g = q.geometry.clone();
      g.setIndex(keep);
      BARE.set(q.geometry, g);
    }
    q.geometry = g;
  });
  LINES.push(o);
}
const WASHING = [
  // where along the line, how wide, how long, in metres, which line, color
  [-1.2, 1.15, 1.15, 1, '#a19d90'],
  [0.05, 0.6, 0.66, 1, '#5f6b7b'],
  [1.15, 0.95, 0.9, 1, '#8a6355'],
  [-0.55, 0.9, 0.7, -1, '#8f8b80'],
  [0.85, 1.2, 1.2, -1, '#9aa09a'],
];
function drawWashing(dt) {
  for (const o of LINES) {
    if (!o.parent) continue;
    o.getWorldPosition(CP[4]);
    if (Math.hypot(CP[4].x - cam3.position.x, CP[4].z - cam3.position.z) > DRAPE.far) continue;
    const near = F.men
        .concat(LIVES.sets.size ? setsNear(lead() || F.men[0]).flatMap(q => q.people) : [])
        .filter(m => !m.in && Math.hypot(m.x - CP[4].x, m.y - CP[4].z) < 16),
      solids = near.map(m => [new THREE.Vector3(m.x, hAt(m.x, m.y), m.y), new THREE.Vector3(m.x, hAt(m.x, m.y) + 8, m.y), 1.3, 1.1]),
      spot = (q, i, n, v) => {
        const x = q[0] + (i / (n - 1) - 0.5) * q[1] * 0.97;
        return v.set(x, 1.885 - 0.12 * (1 - (x / 2.2) ** 2) - Math.abs(Math.sin((i / (n - 1)) * Math.PI * 3)) * 0.02, q[3] * 0.33);
      };
    const D = drapesOf(o, () => ({
      nets: WASHING.map(q => {
        const n = Math.max(5, Math.round(q[1] * 9)),
          r = Math.max(5, Math.round(q[2] * 8));
        return netOf(n, r, q[4], (i, j, v) => {
          spot(q, i, n, v);
          v.y -= (j / (r - 1)) * q[2];
          v.applyMatrix4(o.matrixWorld);
        });
      }),
    }));
    D.nets.forEach((c, e) => {
      if (c.fresh === false && !dt) return void (c.o.visible = true);
      for (let i = 0; i < c.cols; i++)
        spot(WASHING[e], i, c.cols, CP[0])
          .applyMatrix4(o.matrixWorld)
          .toArray(c.held, i * 3);
      netTick(c, dt, solids, null);
    });
  }
}
function undrape(owner) {
  const d = DRAPES.get(owner);
  if (!d) return;
  for (const c of d.nets) {
    FG.remove(c.o);
    c.o.geometry.dispose();
  }
  DRAPES.delete(owner);
}
// Before anyone is drawn, and after: whatever belongs to someone who was not is put away
function drapesStart() {
  drapeN++;
}
function drapesEnd(dt) {
  drawWashing(dt);
  for (const [o, d] of DRAPES)
    if (d.seen !== drapeN) {
      for (const c of d.nets) c.o.visible = false;
      if (drapeN - d.seen > 200) undrape(o);
    }
}
