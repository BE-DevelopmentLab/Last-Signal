// How planned ambushes look: wires between their stakes, grenades on their way, clouds of smoke, and people who throw or pull a body along. The rules are in
// ambush.js; what goes off is drawn in rooms.js. Only the picture: nothing here may change the game or call R().
const HAUL = { ahead: 2.1, up: 2.9, apart: 0.95 }; // where whoever pulls a body holds it by the shoulders, in map metres from their feet
const PUFFS = { every: 0.085, life: 5.5, a: 0.92 }; // a cloud is made of these: seconds between two, how long each lasts, how thick it is
const wirePool = [],
  nadePool = [];
function wireShape() {
  const g = new THREE.Group(),
    wood = surf('plank', '#5f4c36'),
    steel = new THREE.MeshBasicMaterial({ color: '#8d9a94' });
  g.stakes = [0, 1].map(() => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 2, 6), wood);
    o.castShadow = true;
    g.add(o);
    return o;
  });
  g.line = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 4), steel);
  g.nade = nadeShape();
  g.add(g.line, g.nade);
  return g;
}
function nadeShape() {
  const g = new THREE.Group(),
    body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), rmat('nade', { color: '#3e4a34', roughness: 0.8 })),
    cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.16, 8), rmat('steel2', { color: '#6d7072', roughness: 0.5 })),
    can = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.6, 10), rmat('smokecan', { color: '#7b8078', roughness: 0.6 }));
  cap.position.y = 0.24;
  g.add(body, cap, can);
  // smoke comes in a can, not a ball
  g.as = smoke => {
    body.visible = cap.visible = !smoke;
    can.visible = smoke;
  };
  g.as(false);
  return g;
}
const pooled = (pool, n, make) => {
  while (pool.length < n) {
    const g = make();
    FG.add(g);
    pool.push(g);
  }
  return pool;
};
// Called for each picture on foot, before the specks are drawn (fxStep in shotfx.js)
function drawAmbush(dt) {
  const W_ = G.charges.filter(c => c.how === 'wire' && dist(c, F.t) < FIELD.meet);
  pooled(wirePool, W_.length, wireShape).forEach((g, i) => {
    const c = W_[i];
    g.visible = !!c;
    if (!c) return;
    const [a, b] = wireEnds(c).map(q => new THREE.Vector3(q.x, hAt(q.x, q.y) + floorAt(q) + 1.1, q.y)),
      d = b.clone().sub(a);
    g.stakes.forEach((s, k) => s.position.copy(k ? b : a).add(new THREE.Vector3(0, -0.4, 0)));
    g.line.position.copy(a).addScaledVector(d, 0.5);
    g.line.scale.y = d.length();
    g.line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    g.nade.visible = c.load === 'nade';
    g.nade.position.copy(a).addScaledVector(d, 0.3);
    g.nade.position.y -= 0.1;
  });
  pooled(nadePool, F.nades.length, nadeShape).forEach((g, i) => {
    const n = F.nades[i];
    g.visible = !!n && F.s >= n.t;
    if (!g.visible) return;
    g.as(n.kind === 'smoke');
    const k = n.k || 0,
      from = hAt(n.x0, n.y0) + 8.5,
      to = hAt(n.x1, n.y1) + 0.2;
    g.position.set(n.x, lerp(from, to, k) + (FALL.heavy * n.fly * n.fly * k * (1 - k)) / 2, n.y);
    g.rotation.set(n.down ? 1.4 : F.s * 11, i, 0);
  });
  if (!FX.mesh) return;
  for (const s of F.smokes) {
    // seen for the first time after a while, the cloud is there already
    const age = F.s - s.t,
      big = smokeSize(s);
    if (s.puffT == null) s.puffT = Math.max(s.t, F.s - PUFFS.life * 0.8);
    for (; s.puffT < F.s; s.puffT += PUFFS.every) {
      if (AMBUSH.smoke.lasts - (s.puffT - s.t) < PUFFS.life * 0.6) continue;
      const a = Math.random() * 6.28,
        r = Math.sqrt(Math.random()) * big * 0.72,
        x = s.x + Math.cos(a) * r,
        y = s.y + Math.sin(a) * r,
        l = 0.8 + Math.random() * 0.12;
      speck({
        at: new THREE.Vector3(x, hAt(clamp(x, 0, W), clamp(y, 0, W)) - 3 + Math.random() * 11, y),
        v: new THREE.Vector3(Math.cos(a) * 1.5, 1.2, Math.sin(a) * 1.5),
        s: [Math.min(8, big * 0.4), 19 + Math.random() * 9],
        life: PUFFS.life * (0.8 + Math.random() * 0.4),
        t: Math.min(PUFFS.life * 0.5, F.s - s.puffT),
        col: [l, l, l * 1.02],
        a: PUFFS.a,
        cell: oneCell(FXC.puff),
        spin: fxAny() * 0.3,
      });
    }
    // the can, still pouring
    if (age < AMBUSH.smoke.lasts - AMBUSH.smoke.fades && Math.random() < dt * 9)
      speck({
        at: new THREE.Vector3(s.x, hAt(s.x, s.y) - 0.5, s.y),
        v: new THREE.Vector3(fxAny() * 9, 5, fxAny() * 9),
        s: [1, 9],
        life: 1.6,
        drag: 1.5,
        col: [0.9, 0.9, 0.91],
        a: 0.7,
        cell: oneCell(FXC.puff),
      });
  }
}
// The flash of anything that has just gone off, on the ground and on people. Called from lamps in field.js
function boomLamps(nt) {
  for (const b of F.booms) {
    const a = F.s - b.t,
      long = b.small ? 0.16 : 0.3;
    if (a < long) lampAt(b.x, b.y, 9, b.small ? 170 : 300, 0, -1, lerp(1.2, 3, nt) * (1 - (a / long) ** 2), FLASH);
  }
}
// Words over traps, and a warning for a grenade that has come close
function ambushMarks(c, L, at) {
  for (const p of G.charges) {
    const m = dist(p, L);
    if (!p.how || m > (p.how === 'wire' ? 130 : CHARGE.wire)) continue;
    const o = at(p.x, p.y, 3),
      far = `${Math.round(m / LIFE)} m`,
      s = Math.max(0, Math.ceil(p.left || 0));
    if (o.ok)
      halo(
        c,
        p.how === 'wire' ? `Your tripwire, ${far}` : `Goes off in ${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}, ${far}`,
        o.x,
        o.y - 16,
        '#ffd27a',
        12,
      );
  }
  for (const n of F.nades) {
    if (n.kind !== 'nade' || F.s < n.t || !(n.foe || n.down) || dist(n, L) > AMBUSH.foe.warn) continue;
    const o = at(n.x, n.y, 4),
      text = `Grenade, ${Math.round(dist(n, L) / LIFE)} m`;
    if (o.ok && o.x > 40 && o.x < V.W - 40 && o.y > 50 && o.y < V.H - 40) halo(c, text, o.x, o.y - 14, '#ff8b7d', 15);
    else edge(c, n, L, text, '#ff8b7d', 15);
  }
}
// I and O: throws at the spot under the cross
function tossNow(kind) {
  const w = throwIt(lead(), kind, F.aim);
  if (w) toast(esc(w), 2600);
  fieldHud();
}
// The buttons for all of it
function ambushActs(t) {
  const a = [],
    b = t.bag,
    calm = !F.ride && !F.hot() && !F.drag;
  if (F.ride) return a;
  if (b.nade > 0) a.push(['toss:nade', `Throw a grenade (I), ${b.nade} left`]);
  if (b.smoke > 0) a.push(['toss:smoke', `Throw smoke (O), ${b.smoke} left`]);
  if (!calm) return a;
  const load = wireLoad(t);
  if (b.trip > 0) a.push(['do:wire', load ? `Put up a tripwire with a ${GEAR[load].name} (U)` : 'Put up a tripwire (U)']);
  if (b.trip > 0 && load === 'nade' && b.charge > 0) a.push(['do:wire:charge', 'Put up a tripwire with a charge']);
  if (b.charge > 0) for (const s of AMBUSH.timers) a.push([`do:timer:${s}`, `Leave a charge set to ${secsWords(s)}`]);
  return a;
}

// ---- People ----
// The arm that throws, measured from the waist, and how far the chest is turned to its left: ready, drawn back, let go, followed through
const THROW = {
  secs: 0.95,
  arm: [
    { t: 0, at: [-1.6, 3.6, 3.2], turn: 0 },
    { t: 0.24, at: [-3.6, 7.8, -1.8], turn: -0.6 },
    { t: 0.38, at: [-2, 10.4, 3], turn: 0.25 },
    { t: 0.62, at: [0.4, 4.4, 4.6], turn: 0.5 },
    { t: 1, at: [-1.4, 3.4, 3], turn: 0 },
  ],
};
// Called from moveStep in moves.js, once the body and the weapon are where they should be
function throwPose(g, t) {
  const L = THROW.arm;
  let i = 0;
  while (i < L.length - 2 && t > L[i + 1].t) i++;
  const a = L[i],
    b = L[i + 1],
    k = sstep(a.t, b.t, t),
    soft = Math.min(1, t * 8, (1 - t) * 5);
  if (g.hold) holdGun(g, MV[3].fromArray(MOVES.carry.low.at), MV[5].fromArray(MOVES.carry.low.to), soft, 'l');
  g.top.rotateY(lerp(a.turn, b.turn, k) * soft);
  g.updateMatrixWorld(true);
  reachFor(
    g,
    'r',
    a.at.map((v, j) => lerp(v, b.at[j], k)),
    soft,
  );
}
// Bent over the body, with both hands under its shoulders
function haulPose(g, m, k) {
  if (g.hold) holdGun(g, MV[3].fromArray(MOVES.carry.sling.at), MV[5].set(-0.3, -0.85, 0.35), k, '');
  g.top.rotateX(0.85 * k);
  nodBy(g, -0.5 * k);
  g.updateMatrixWorld(true);
  const b = F.drag && F.drag.b,
    [l, r] = haulAt(m, b || { x: m.x + Math.sin(m.h) * 4, y: m.y + Math.cos(m.h) * 4 });
  for (const [s, p] of [
    ['l', l],
    ['r', r],
  ])
    reachFor(g, s, g.top.worldToLocal(p.clone()), k);
}
// Where the hands of whoever pulls it are: left and right
function haulAt(m, b) {
  const a = headTo(m, b),
    x = m.x + Math.sin(a) * HAUL.ahead,
    y = m.y + Math.cos(a) * HAUL.ahead,
    up_ = hAt(m.x, m.y) + floorAt(m) + HAUL.up;
  return [1, -1].map(s => new THREE.Vector3(x + Math.cos(a) * HAUL.apart * s, up_, y - Math.sin(a) * HAUL.apart * s));
}
const hauled = m => !!F.drag && F.drag.b === m && !!F.men.find(q => q.id === F.drag.who);
// Called from fallOn in dying.js for each short step of a body that is being pulled: it hangs by its shoulders, and the rest trails after
function haulBody(S_, m) {
  const [l, r] = haulAt(
    F.men.find(q => q.id === F.drag.who),
    m,
  );
  // its left is on whichever side it is nearer to
  const turned = S_.p.sl.distanceToSquared(l) + S_.p.sr.distanceToSquared(r) > S_.p.sl.distanceToSquared(r) + S_.p.sr.distanceToSquared(l);
  for (const [n, to] of [
    ['sl', turned ? r : l],
    ['sr', turned ? l : r],
  ]) {
    const p = S_.p[n],
      d = to.clone().sub(p),
      far = d.length();
    p.add(d.multiplyScalar(Math.min(1, 0.35 / Math.max(far, 1e-4)))); // taken up gently, not all at once
    S_.o[n].copy(p);
  }
}
