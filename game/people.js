// The people: jointed, in worn clothes, about 18 units tall and facing +z.
const WEAR = {
  scout: ['#5d6247', '#5a4d3d', 'cap', '#4d4a38'],
  'police officer': ['camo', 'camo', 'cap', '#5b5842'],
  mechanic: ['#8f7148', '#48505a', 'beanie', '#7b4a34'],
  medic: ['#6e7a80', '#45474a', 'hair', '#3d2e26'],
  teacher: ['#3d4f63', '#4d4a45', 'hair', '#6b4a32'],
  cryptographer: ['#6a5058', '#4a4238', 'beanie', '#4a4d52'],
  volunteer: ['#77705f', '#4c4840', 'cap', '#5f5648'],
  foe: ['#6a6646', '#625e42', 'helmet', '#53523a'],
  police: ['#33405a', '#2b303a', 'cap', '#232a36'],
  un: ['#6b7466', '#5b6358', 'helmet', '#5f8fb8'],
};
const RM = {};
const rmat = (k, o) => RM[k] || (RM[k] = std(o, o.map ? 'obj' : 'flat')),
  wear = c => (c === 'camo' ? rmat('camo', { map: texOf(RL.skins.camo, [2, 2]) }) : rmat('c' + c, { map: texOf(RL.skins.cloth, [2, 2]), color: c }));
// o.who: one model by name, for people who always look the same. o.role: what a soldier does, from ROLES in data.js. o.vest: wearing plates. o.uni: in a captured uniform. o.suit, leaves, head, eyes, belt: what they found and wear, from wornLook in wear.js. o.plain: drawn in code
function realPerson(kind, weapon, o = {}) {
  const who = BLENDER && (o.who || modelWho(kind, weapon));
  if (who && !o.plain) return modelPerson(who, kind, weapon, o);
  const g = new THREE.Group(),
    [jc, pc, hat, hc] = WEAR[o.uni ? 'foe' : kind] || WEAR.volunteer,
    J = wear(jc),
    Pn = wear(pc),
    HC = wear(hc),
    skin = rmat('skin', { map: texOf(RL.skins.skin, [1, 1]), roughness: 0.7 }),
    boot = rmat('boot', { color: '#2c2621', roughness: 0.7 }),
    pack = wear(kind === 'foe' || o.uni ? '#4d4b36' : '#6b6048'),
    strap = rmat('strap', { color: '#37332a' }),
    steel = rmat('steel', { color: '#2a2b2d', roughness: 0.42, metalness: 0.45 }),
    stock = rmat('stock', { color: '#65432b', roughness: 0.55 });
  const m = (geo, mat, x, y, z, p) => {
      const o = new THREE.Mesh(geo, mat);
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      p.add(o);
      return o;
    },
    G_ = (realPerson.geo = realPerson.geo || {}),
    K = (k, f) => G_[k] || (G_[k] = f()),
    bone = (k, r0, r1, a, b, mat, p) => {
      const d = b.clone().sub(a),
        o = m(
          K(k, () => cap(r0, r1, d.length())),
          mat,
          a.x,
          a.y,
          a.z,
          p,
        );
      o.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
      return o;
    };
  const leg = s => {
    const h = new THREE.Group();
    h.position.set(s * 0.95, 8.9, 0);
    g.add(h);
    m(
      K('thigh', () => cap(0.8, 1.12, 4)),
      Pn,
      0,
      -4.1,
      0,
      h,
    );
    const k = (h.k = new THREE.Group());
    k.position.set(0, -4.1, 0);
    h.add(k);
    m(
      K('shin', () => cap(0.62, 0.8, 3.7)),
      Pn,
      0,
      -3.7,
      0,
      k,
    );
    m(
      K('ankle', () => cap(0.72, 0.74, 1.3)),
      boot,
      0,
      -4,
      0,
      k,
    );
    const f = m(
      K('foot', () => rbox(1.35, 0.95, 3, 0.3)),
      boot,
      0,
      -4.4,
      0.55,
      k,
    );
    f.scale.y = 0.9;
    return h;
  };
  g.L = leg(-1);
  g.R = leg(1);
  const top = (g.top = new THREE.Group());
  top.position.y = 7.6;
  g.add(top);
  const torso = m(
    K(
      'torso',
      () =>
        new THREE.LatheGeometry(
          [
            [0.01, -0.4],
            [1.75, -0.4],
            [1.95, 0.4],
            [1.7, 1.7],
            [1.8, 3.2],
            [2.12, 4.9],
            [2.05, 5.9],
            [1.45, 6.6],
            [0.75, 6.95],
            [0.7, 7.4],
            [0.01, 7.4],
          ].map(q => new THREE.Vector2(...q)),
          18,
        ),
    ),
    J,
    0,
    0.6,
    0,
    top,
  );
  torso.scale.z = 0.7;
  const belt = m(
    K('belt', () => new THREE.TorusGeometry(1.86, 0.22, 6, 20)),
    strap,
    0,
    1.2,
    0,
    top,
  );
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1, 0.74, 1);
  if (o.ruck !== false) {
    m(
      K('pack', () => rbox(3.1, 4.4, 1.7, 0.5)),
      pack,
      0,
      4.1,
      -2.05,
      top,
    );
    m(
      K('pocket', () => rbox(2.2, 1.6, 0.7, 0.28)),
      pack,
      0,
      3,
      -3.1,
      top,
    );
    const roll = m(
      K('roll', () => cap(0.62, 0.62, 2.6)),
      wear('#5a5a4a'),
      -1.3,
      6.9,
      -2,
      top,
    );
    roll.rotation.z = -Math.PI / 2;
    for (const s of [-1, 1]) {
      const q = m(
        K('strap', () => new THREE.TorusGeometry(1.55, 0.17, 5, 14, Math.PI)),
        strap,
        s * 1.15,
        5,
        -0.1,
        top,
      );
      q.rotation.set(0, Math.PI / 2, 0);
      q.scale.y = 1.25;
    }
  }
  if (o.vest) {
    // a plate carrier: front and back plates, side straps, pouches
    const V_ = wear('#4a4a38');
    m(
      K('plate', () => rbox(2.9, 3.7, 0.75, 0.22)),
      V_,
      0,
      4.6,
      1.35,
      top,
    );
    m(
      K('plateb', () => rbox(3, 3.9, 0.6, 0.22)),
      V_,
      0,
      4.6,
      -1.4,
      top,
    );
    for (const s of [-1, 1])
      m(
        K('side', () => rbox(0.5, 1.7, 2.3, 0.15)),
        V_,
        s * 1.85,
        3.8,
        0,
        top,
      );
    for (const x of [-0.95, 0, 0.95])
      m(
        K('pouch', () => rbox(0.8, 1.35, 0.55, 0.12)),
        pack,
        x,
        3.4,
        1.85,
        top,
      );
  }
  const arm = (id, s, hand, elbow) => {
    const sh = V3(s * 2.15, 6.35, 0);
    m(
      K('sh', () => new THREE.SphereGeometry(0.98, 12, 9)),
      J,
      sh.x,
      sh.y,
      0,
      top,
    );
    bone(id + 'u', 0.9, 0.72, sh, elbow, J, top);
    bone(id + 'f', 0.72, 0.52, elbow, hand, J, top);
    m(
      K('hand', () => new THREE.SphereGeometry(0.52, 9, 7)),
      skin,
      hand.x,
      hand.y,
      hand.z,
      top,
    );
  };
  const gun = new THREE.Group();
  top.add(gun);
  if (weapon === 'bow') {
    arm('br', 1, V3(...BOW.up.r).setX(0.6), V3(2.9, 5.6, 0));
    arm('bl', -1, V3(...BOW.up.l).setX(-0.7), V3(-1.8, 6, 2.7));
    g.muz = 6;
  } else if (weapon === 'none') {
    arm('nr', 1, V3(2.7, 0.9, 0.7), V3(2.9, 3.6, -0.3));
    arm('nl', -1, V3(-2.7, 0.9, 0.7), V3(-2.9, 3.6, -0.3));
    g.muz = 0;
  } else if (weapon === 'pistol') {
    arm('pr', 1, V3(0.5, 5.3, 4.5), V3(2.5, 4.3, 2));
    arm('pl', -1, V3(0.05, 5.2, 4.4), V3(-2.4, 4.3, 1.9));
    m(rbox(0.5, 0.62, 2.1, 0.08), steel, 0.35, 5.9, 5.6, gun);
    m(rbox(0.46, 1.2, 0.62, 0.08), steel, 0.35, 5.3, 4.9, gun);
    g.muz = 7;
  } else {
    arm('gr', 1, V3(1, 4.75, 2), V3(2.9, 3.9, 0.2));
    arm('gl', -1, V3(0.75, 5, 5), V3(-1.8, 4, 2.7));
    const ar = ['ar15', 'm4', 'ak', 'rpk'].includes(weapon),
      mg = ['pkm', 'm249', 'dshk', 'm2'].includes(weapon),
      big = weapon === 'dshk' || weapon === 'm2',
      sg = weapon === 'shotgun',
      w = ['ar15', 'm4', 'm249', 'm110', 'dshk', 'm2'].includes(weapon) ? steel : stock,
      tube = (r0, L, x, y, z, mt) => {
        const o = m(new THREE.CylinderGeometry(r0, r0, L, 9), mt, x, y, z + L / 2, gun);
        o.rotation.x = Math.PI / 2;
        return o;
      };
    const st = m(rbox(0.5, 1.25, 3, 0.14), w, 1, 5, -0.1, gun);
    st.rotation.x = 0.12;
    m(rbox(0.6, 0.95, 2.6, 0.1), steel, 1, 5.4, 2.6, gun);
    m(rbox(0.62, 0.72, sg ? 3 : 3.6, 0.16), w, 1, 5.3, 5.3, gun);
    const L = big ? 11 : sg || weapon === 'lever' ? 6 : weapon === 'rpk' ? 7.4 : ar ? 5.4 : mg ? 7 : 7.4;
    tube(sg ? 0.22 : 0.15, L, 1, 5.55, 4.4, steel);
    if (sg || weapon === 'lever') tube(0.2, 4.6, 1, 5.2, 4.4, steel);
    if (ar) {
      const mag = m(rbox(0.42, 1.9, 0.85, 0.08), steel, 1, 4.3, 3.1, gun);
      mag.rotation.x = -0.18;
      m(rbox(0.4, 1.1, 0.5, 0.08), steel, 1, 4.5, 1.6, gun);
      m(rbox(0.3, 0.5, 2, 0.06), steel, 1, 6.05, 2.5, gun);
    }
    if (mg) {
      // a thick barrel, the ammunition box under it, a carrying handle and folded legs
      tube(0.26, 4.6, 1, 5.55, 5, steel);
      m(rbox(1.5, 1.5, 1.7, 0.1), pack, 0.95, 4.1, 3.2, gun);
      m(rbox(0.75, 0.4, 2.2, 0.08), steel, 1, 6, 2.6, gun);
      if (!big) for (const s of [-1, 1]) tube(0.09, 3.2, 1 + s * 0.3, 5.1, 7.4, steel);
    }
    if (weapon === 'rpk') {
      // an AK with a drum and folded legs under a longer barrel
      const d = m(new THREE.CylinderGeometry(0.95, 0.95, 0.9, 14), steel, 1, 3.7, 3.3, gun);
      d.rotation.z = Math.PI / 2;
      for (const s of [-1, 1]) tube(0.08, 3, 1 + s * 0.28, 5.15, 8, steel);
    }
    if (big) {
      // a heavy receiver, a thick barrel and three legs down to the ground
      m(rbox(1.3, 1.6, 5, 0.12), steel, 1, 5.5, 4.2, gun);
      tube(0.34, 7.5, 1, 5.6, 6.4, steel);
      if (weapon === 'dshk') tube(0.6, 1, 1, 5.6, 14.6, steel);
      for (const a of [0.5, 2.6, 4.2]) {
        const l = m(new THREE.CylinderGeometry(0.16, 0.2, 9.5, 6), steel, 1 + Math.sin(a) * 1.9, 0.9, 5 + Math.cos(a) * 1.9, gun);
        l.rotation.set(-Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
      }
    }
    if (weapon === 'svd' || weapon === 'm110') m(rbox(0.4, 1.2, 0.75, 0.08), steel, 1, 4.5, 3, gun);
    if (weapon === 'rifle' || weapon === 'svd' || weapon === 'm110') {
      tube(0.27, 3.2, 1, 6.2, 1.5, steel);
      tube(0.36, 0.7, 1, 6.2, 4.3, steel);
    }
    const sl = m(new THREE.TorusGeometry(3.1, 0.09, 4, 20, 2.2), strap, 0.9, 4.6, 2.8, gun);
    sl.rotation.set(0, Math.PI / 2, -0.4 + Math.PI);
    g.muz = 4.4 + L;
  }
  m(
    K('neck', () => new THREE.CylinderGeometry(0.6, 0.72, 1.2, 10)),
    skin,
    0,
    7.7,
    0.1,
    top,
  );
  const head = m(
    K('head', () => new THREE.SphereGeometry(1.2, 18, 14)),
    skin,
    0,
    9,
    0.25,
    top,
  );
  head.scale.set(0.86, 1.08, 0.98);
  m(
    K('nose', () => new THREE.SphereGeometry(0.24, 6, 5)),
    skin,
    0,
    8.95,
    1.45,
    top,
  );
  if (hat === 'helmet') {
    const h = m(
      K('helm', () => new THREE.SphereGeometry(1.55, 18, 10, 0, 6.2832, 0, 1.75)),
      HC,
      0,
      9.25,
      0.15,
      top,
    );
    h.scale.set(0.94, 1, 1.06);
  } else if (hat === 'hair') {
    const h = m(
      K('hair', () => new THREE.SphereGeometry(1.32, 16, 12)),
      HC,
      0,
      9.25,
      -0.12,
      top,
    );
    h.scale.set(0.92, 1.05, 0.98);
    if (kind === 'medic')
      m(
        K('bun', () => new THREE.SphereGeometry(0.6, 10, 8)),
        HC,
        0,
        9.4,
        -1.5,
        top,
      );
    else {
      const q = m(
        K('tail', () => cap(0.34, 0.2, 1.9)),
        HC,
        0,
        9.1,
        -1.4,
        top,
      );
      q.rotation.x = Math.PI + 0.35;
    }
  } else {
    const h = m(
      K('hat', () => new THREE.SphereGeometry(1.3, 16, 9, 0, 6.2832, 0, 1.62)),
      HC,
      0,
      9.35,
      0.12,
      top,
    );
    h.scale.set(0.92, hat === 'cap' ? 0.95 : 1.12, 1);
    if (hat === 'cap') {
      const b = m(
        K('brim', () => new THREE.CylinderGeometry(1.1, 1.1, 0.12, 16, 1, false, -1.2, 2.4)),
        HC,
        0,
        9.42,
        0.95,
        top,
      );
      b.rotation.x = 0.12;
    } else {
      const b = m(
        K('cuff', () => new THREE.TorusGeometry(1.18, 0.22, 6, 18)),
        HC,
        0,
        9.35,
        0.12,
        top,
      );
      b.rotation.x = Math.PI / 2;
      b.scale.x = 0.94;
    }
  }
  if (o.role === 'radio') {
    // a set on the back with a long whip antenna
    m(rbox(2.3, 2.8, 1.1, 0.12), rmat('set', { color: '#3a3d33', roughness: 0.6 }), 0, 5.1, -3.1, top);
    const a = m(new THREE.CylinderGeometry(0.05, 0.09, 8, 5), steel, 0.9, 10.2, -3.2, top);
    a.rotation.x = -0.12;
  } else if (o.role === 'gunner') {
    // a belt of rounds across the chest
    const b = m(new THREE.TorusGeometry(2.25, 0.3, 5, 26), rmat('brass', { color: '#8d7236', roughness: 0.45, metalness: 0.4 }), 0, 4.9, 0.1, top);
    b.rotation.set(Math.PI / 2, 0.75, 0);
    b.scale.set(1.15, 0.98, 1);
  } else if (o.role === 'marksman') {
    // a wide soft brim that breaks up the outline, and a scarf
    const c = wear('#6f6238'),
      b = m(new THREE.CylinderGeometry(1.45, 2.25, 0.38, 18), c, 0, 9.25, 0.2, top);
    b.rotation.x = 0.06;
    const w = m(new THREE.TorusGeometry(0.95, 0.42, 7, 16), c, 0, 7.55, 0.15, top);
    w.rotation.x = Math.PI / 2;
  } else if (o.role === 'leader') {
    // a pale band round the helmet, a map case and a pistol on the hip
    const b = m(new THREE.TorusGeometry(1.4, 0.1, 5, 22), rmat('band', { color: '#d9cfa4' }), 0, 9.9, 0.15, top);
    b.rotation.x = Math.PI / 2;
    m(rbox(0.5, 1.7, 1.5, 0.08), strap, -2.1, 2.2, 0.3, top);
    m(rbox(0.5, 1.3, 0.8, 0.08), steel, 2.1, 1.9, 0.3, top);
  }
  if (kind === 'medic' || o.role === 'medic') {
    const w = rmat('white', { color: '#d8d4c8' }),
      rd = rmat('red', { color: '#a5342c' });
    const bnd = m(new THREE.CylinderGeometry(0.95, 0.98, 1.1, 12), w, -2.3, 5.2, 0.75, top);
    bnd.rotation.set(-0.6, 0, -0.15);
    m(rbox(1.5, 1.5, 0.1, 0.04), w, 0, 4.7, -2.95, top);
    m(B3(1.1, 0.34, 0.1), rd, 0, 4.7, -3.03, top);
    m(B3(0.34, 1.1, 0.1), rd, 0, 4.7, -3.03, top);
  }
  if (o.can) giveCan(g, gun, weapon === 'pistol');
  for (const o of [g.L.k, g.R.k, top]) weldPerson(o);
  weldPerson(g.L, [g.L.k]);
  weldPerson(g.R, [g.R.k]);
  if (weapon === 'bow') giveBow(g);
  g.kind = lookKey(kind, weapon, o);
  return g;
}
// roles that show
const roleLook = r => (r && !['rifle', 'riot', 'rpk', 'heavy'].includes(r) ? r : '');
// what they found and wear, and whether its models are here yet
const gearLook = o => {
  if (!o.suit && !o.leaves && !o.head && !o.eyes && !o.belt) return '';
  const q = typeof foundGear === 'function' && BLENDER ? foundGear(o) : {};
  return `[${o.suit && q.suit ? o.suit : ''},${q.leaves ? 'leaves' : ''},${q.helm || ''},${o.eyes || ''},${o.belt || ''}]`;
};
const lookKey = (kind, weapon, o) =>
  kind +
  weapon +
  (o.vest ? 'V' : '') +
  (o.uni ? 'U' : '') +
  (o.can ? 'S' : '') +
  gearLook(o) +
  (o.ruck == null ? '' : o.ruck ? 'R' : 'B') +
  roleLook(o.role) +
  (o.kid ? 'K' : '') +
  (o.who || '') +
  (o.sight === undefined ? '' : '+' + o.sight);
const B3 = (a, b, c) => new THREE.BoxGeometry(a, b, c);
// One surface for a whole limb: colours go into the shape itself, so a person is a handful of draws
function weldPerson(o, keep) {
  const cam = RM.camo;
  weld(o, keep, m => (m === cam ? cam : RL.mat.person));
}
// The figures on the commander map: the same people as single shapes, shared between everyone of a kind
const FIG = {};
function mapFigure(kind) {
  if (FIG[kind]) return FIG[kind];
  const g = realPerson(
      kind,
      kind === 'foe' || kind === 'un'
        ? 'ak'
        : kind === 'volunteer'
          ? 'none'
          : { scout: 'rifle', cryptographer: 'rifle', 'police officer': 'ar15', mechanic: 'lever' }[kind] || 'pistol',
      { vest: kind === 'foe' || kind === 'un', plain: true },
    ),
    root = new THREE.Group();
  g.L.rotation.x = 0.18;
  g.R.rotation.x = -0.2;
  root.add(g);
  weld(
    root,
    [],
    () => RL.mat.person,
    m => (m === RM.camo ? '#625e46' : null),
  );
  const o = root.children.find(c => c.isMesh);
  return (FIG[kind] = o.geometry);
}

// A tracking dog on four legs, facing +z, to the same scale as the people
function realDog() {
  const g = new THREE.Group(),
    coat = wear('#5a452d'),
    dark = wear('#2b2520');
  const part = (geo, mat, x, y, z, rx, p = g) => {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z);
    o.rotation.x = rx || 0;
    o.castShadow = o.receiveShadow = true;
    p.add(o);
    return o;
  };
  part(new THREE.CylinderGeometry(1.45, 1.15, 5.8, 8), coat, 0, 4.7, 0, Math.PI / 2 - 0.08);
  part(new THREE.CylinderGeometry(1.44, 1.28, 3.6, 8), dark, 0, 4.98, -0.7, Math.PI / 2 - 0.08);
  part(new THREE.CylinderGeometry(0.85, 1.2, 2, 7), coat, 0, 5.5, 3.2, 1);
  part(new THREE.SphereGeometry(1.1, 8, 6), coat, 0, 6.1, 4.2);
  part(new THREE.CylinderGeometry(0.42, 0.72, 1.9, 7), dark, 0, 5.75, 5.5, Math.PI / 2 + 0.15);
  for (const s of [-1, 1]) part(new THREE.ConeGeometry(0.4, 0.9, 5), dark, s * 0.6, 7.2, 3.95);
  part(new THREE.CylinderGeometry(0.42, 0.22, 3.2, 6), dark, 0, 4.1, -3.9, 0.75);
  g.legs = [];
  for (const [x, z] of [
    [-0.75, 2.1],
    [0.75, 2.1],
    [-0.75, -2.1],
    [0.75, -2.1],
  ]) {
    const h = new THREE.Group();
    h.position.set(x, 4.1, z);
    g.add(h);
    part(new THREE.CylinderGeometry(0.62, 0.36, 4.1, 6), coat, 0, -2.05, 0, 0, h);
    g.legs.push(h);
  }
  return g;
}
