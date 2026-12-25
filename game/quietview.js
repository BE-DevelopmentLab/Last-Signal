// How quiet weapons look: the bow and the arms that draw it, suppressors on the ends of barrels, and arrows left in the ground. The rules are in quiet.js.
// Sizes are those of a person's upper body: 10 to the metre, x to their left, y up from the hips, z ahead.
const BOW = {
  half: 6.2, // from the grip to each tip
  bend: 1.5,
  up: { l: [0.7, 6.9, 5.4], r: [0.1, 7.3, 1.2] }, // the hands when it is drawn
  rest: { l: [1.5, 2.6, 3.4], r: [-1.6, 2.3, 2] },
};
const bowLimb = s => {
  const L = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    L.push(new THREE.Vector3(0, s * u * BOW.half, -BOW.bend * u * u + 0.5 * Math.max(0, u - 0.75) * 4));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L), 10, 0.17, 6);
};
const arrowShape = g => {
  // its point at 0, the shaft behind it
  const wood = rmat('shaft', { color: '#b99d6b', roughness: 0.8 }),
    a = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 6.6, 5), wood),
    p = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 5), rmat('steel2', { color: '#6d7072', roughness: 0.5 }));
  a.rotation.x = p.rotation.x = Math.PI / 2;
  a.position.z = -3.6;
  p.position.z = -0.35;
  g.add(a, p);
  for (const r of [0, 2.1, 4.2]) {
    const f = new THREE.Mesh(B3(0.5, 0.05, 1.3), rmat('fletch', { color: '#a34a33', roughness: 0.9 }));
    f.position.set(Math.cos(r) * 0.27, Math.sin(r) * 0.27, -6);
    f.rotation.z = r;
    g.add(f);
  }
  return g;
};
// A bow for this figure, held in the left hand
function giveBow(g) {
  const o = new THREE.Group(),
    wood = rmat('bow', { color: '#5b3d24', roughness: 0.6 }),
    cord = rmat('cord', { color: '#cfc6b0', roughness: 0.9 });
  for (const s of [-1, 1]) o.add(new THREE.Mesh(bowLimb(s), wood));
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 1.6, 8), rmat('grip', { color: '#2c2019', roughness: 0.95 }));
  o.add(grip);
  o.cords = [-1, 1].map(() => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 4), cord);
    o.add(c);
    return c;
  });
  o.arrow = arrowShape(new THREE.Group());
  o.add(o.arrow);
  o.traverse(m => {
    if (m.isMesh) m.castShadow = true;
  });
  // arrows over the shoulder
  const q = new THREE.Group();
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.5, 4.6, 9), rmat('quiver', { color: '#4a3626', roughness: 0.95 }));
  q.add(tube);
  for (let i = 0; i < 5; i++) {
    const f = new THREE.Mesh(B3(0.3, 1.1, 0.06), rmat('fletch', { color: '#a34a33', roughness: 0.9 }));
    f.position.set(Math.cos(i * 1.3) * 0.32, 2.9, Math.sin(i * 1.3) * 0.32);
    f.rotation.y = i;
    q.add(f);
  }
  q.position.set(-1.7, 5.4, -2.6);
  q.rotation.z = 0.45;
  g.top.add(q);
  g.top.add((g.bow = o));
  poseBow(g, 0, 0, false);
}
// k: from held low, 0, to raised, 1. draw: how far the string is back
function poseBow(g, k, draw, nocked) {
  const o = g.bow,
    mix = (a, b, u) => a.map((v, i) => lerp(v, b[i], u)),
    hold = mix(BOW.rest.l, BOW.up.l, k),
    back = [hold[0] - 0.1, hold[1] + 0.2, hold[2] - lerp(1.6, 4.4, draw)],
    pull = mix(BOW.rest.r, back, k);
  if (bonesOf(g)) {
    reachFor(g, 'l', hold, 1);
    reachFor(g, 'r', pull, 1);
  }
  o.position.set(...hold);
  o.rotation.set(lerp(0.9, 0, k), 0, lerp(0.35, 0.12, k), 'YXZ');
  const tip = -BOW.bend + 0.5,
    mid = k > 0.5 ? -lerp(1.2, 4.4, draw) : tip; // where the fingers have the string
  o.cords.forEach((c, i) => {
    const s = i ? 1 : -1,
      dy = s * BOW.half,
      dz = tip - mid;
    c.position.set(0, dy / 2, (tip + mid) / 2);
    c.scale.y = Math.hypot(dy, dz);
    c.rotation.x = Math.atan2(dz, dy);
  });
  o.arrow.visible = nocked && k > 0.5;
  o.arrow.position.set(-0.25, 0.25, mid + 7);
}
// Called from putPerson for whoever has a bow in their hands
function bowStep(g, m, dt) {
  const want = !m.down && !m.dead && (m.rel > 0 || F.s - (m.shotT ?? -9) < 1.2 || (m === lead() ? F.sights : F.hot() && !!m.foe)) ? 1 : 0,
    e = dt ? 1 - Math.exp(-dt * 10) : 1;
  m.bowUp = lerp(m.bowUp ?? want, want, e);
  const pull = m.rel > 0 ? clamp(1 - m.rel / (GUNS.bow.reload * 0.6), 0, 1) : m.mag > 0 ? 1 : 0;
  m.bowPull = lerp(m.bowPull || 0, pull, dt ? 1 - Math.exp(-dt * (pull ? 14 : 60)) : 1);
  poseBow(g, m.bowUp, m.bowPull, m.mag > 0 || (m.rel > 0 && m.rel < GUNS.bow.reload * 0.6));
}

// A suppressor on the end of a barrel. The barrel is wherever the weapon reaches furthest ahead
function giveCan(g, gun, short) {
  const len = short ? 1.7 : 2.3,
    r = short ? 0.27 : 0.3,
    at = new THREE.Vector3(),
    v = new THREE.Vector3(),
    A = [];
  g.updateMatrixWorld(true);
  const into = g.top.matrixWorld.clone().invert();
  gun.traverse(o => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position,
      m = into.clone().multiply(o.matrixWorld);
    for (let i = 0; i < p.count; i++) A.push(v.fromBufferAttribute(p, i).applyMatrix4(m).clone());
  });
  if (!A.length) return;
  const far = Math.max(...A.map(q => q.z)),
    L = A.filter(q => q.z > far - 0.15);
  for (const k of ['x', 'y']) at[k] = (Math.max(...L.map(q => q[k])) + Math.min(...L.map(q => q[k]))) / 2;
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12), rmat('can', { color: '#26282a', roughness: 0.55, metalness: 0.3 }));
  o.rotation.x = Math.PI / 2;
  o.position.set(at.x, at.y, far + len / 2 - 0.35);
  o.castShadow = true;
  g.top.add(o);
  gun.attach(o); // it goes where the weapon goes
  g.muz += len - 0.35;
  if (g.muzAt) g.muzAt.z += len - 0.35;
}

// Arrows standing in the ground, in walls and in the fallen
const arrowPool = [];
function drawArrows() {
  while (arrowPool.length < F.arrows.length) {
    const g = arrowShape(new THREE.Group());
    g.scale.setScalar(0.62);
    FG.add(g);
    arrowPool.push(g);
  }
  arrowPool.forEach((g, i) => {
    const a = F.arrows[i];
    g.visible = !!a;
    if (!a) return;
    g.position.set(a.x, a.z ?? hAt(a.x, a.y) - 0.3, a.y);
    g.rotation.set(a.z == null ? 0.7 : 0.08, a.h, 0, 'YXZ');
  });
}
