// How the drone looks on foot, in the air, falling and on the ground, and the words about it. The rules are in drone.js.
// Only the picture: nothing here may change the game or call R().
const RIG = { size: 1.25, fall: 1.7 }; // how much larger than life it is drawn, so that it can be made out from the ground. Seconds it takes to come down
const DV = { g: null, id: 0, x: 0, y: 0, vx: 0, vy: 0, h: 0, s: 0, down: null };
function droneShape() {
  const g = new THREE.Group(),
    shell = rmat('droneshell', { color: '#4b4f50', roughness: 0.55 }),
    dark = rmat('dronedark', { color: '#17191a', roughness: 0.6 }),
    blur = new THREE.MeshBasicMaterial({ color: '#20242a', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }),
    k = LIFE * RIG.size, // real metres to what is drawn
    put = (geo, mat, x, y, z) => {
      const o = new THREE.Mesh(geo, mat);
      o.position.set(x * k, y * k, z * k);
      g.add(o);
      return o;
    },
    box = (w, h, d) => new THREE.BoxGeometry(w * k, h * k, d * k);
  put(box(0.11, 0.06, 0.24), shell, 0, 0, 0);
  put(box(0.08, 0.03, 0.15), dark, 0, 0.04, -0.02); // the battery
  put(new THREE.SphereGeometry(0.026 * k, 10, 8), dark, 0, -0.045, 0.1); // the camera, hanging in front
  put(box(0.05, 0.02, 0.03), shell, 0, -0.025, 0.1);
  g.rotors = [];
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const arm = put(box(0.2, 0.018, 0.026), shell, x * 0.105, 0.012, z * 0.115);
    arm.rotation.y = -x * z * 0.62;
    put(new THREE.CylinderGeometry(0.016 * k, 0.016 * k, 0.05 * k, 8), dark, x * 0.18, 0.02, z * 0.17);
    put(box(0.01, 0.06, 0.014), dark, x * 0.18, -0.03, z * 0.17);
    const disc = put(new THREE.CircleGeometry(0.12 * k, 20), blur, x * 0.18, 0.052, z * 0.17),
      blade = put(box(0.235, 0.004, 0.018), dark, x * 0.18, 0.05, z * 0.17);
    disc.rotation.x = -Math.PI / 2;
    g.rotors.push({ disc, blade, way: x * z });
  }
  g.lights = [-1, 1].map(x =>
    put(new THREE.SphereGeometry(0.011 * k, 6, 5), new THREE.MeshBasicMaterial({ color: x < 0 ? '#ff4a30' : '#46e06a' }), x * 0.18, -0.005, 0.17),
  );
  return g;
}
// Called for each picture on foot
function drawDrone(dt) {
  const d = F.range || STAGE ? null : G.drone,
    w = F.range || STAGE ? null : G.fallen,
    v = DV;
  if (!v.g) {
    if (!d && !w) return;
    FG.add((v.g = droneShape()));
  }
  const g = v.g;
  g.visible = !!d || (!!w && dist(w, F.t) < 700);
  if (!g.visible) return;
  v.s += dt;
  const q = d || w,
    ground = hAt(q.x, q.y);
  if (d) {
    if (v.id !== d.id) Object.assign(v, { id: d.id, x: d.x, y: d.y, vx: 0, vy: 0, h: 0, down: null });
    if (dt > 0) {
      const e = 1 - Math.exp(-dt * 4);
      v.vx += (clamp((d.x - v.x) / dt, -90, 90) - v.vx) * e;
      v.vy += (clamp((d.y - v.y) / dt, -90, 90) - v.vy) * e;
      if (Math.hypot(v.vx, v.vy) > 3) v.h += wrap(Math.atan2(v.vx, v.vy) - v.h) * (1 - Math.exp(-dt * 2.5));
    }
    v.x = d.x;
    v.y = d.y;
    g.position.set(d.x, ground + DRONE.high + Math.sin(v.s * 1.3) * 0.8, d.y);
    // it leans into the way it goes
    const fw = v.vx * Math.sin(v.h) + v.vy * Math.cos(v.h),
      side = v.vx * Math.cos(v.h) - v.vy * Math.sin(v.h);
    g.rotation.set(clamp(fw * 0.005, -0.35, 0.35), v.h, clamp(-side * 0.005, -0.3, 0.3), 'YXZ');
  } else {
    // only one that was seen to be hit is seen to fall
    if (v.down == null) v.down = v.id === w.id && G.t - w.t < 1 ? 0 : 1;
    v.down = Math.min(1, v.down + dt / RIG.fall);
    v.id = w.id;
    const k = v.down;
    g.position.set(w.x, ground + 0.35 + DRONE.high * (1 - k * k), w.y);
    g.rotation.set(k < 1 ? k * 7 : 2.85, v.h + k * 9, k < 1 ? k * 5 : 0.35, 'YXZ');
    if (k < 1 && dt > 0 && FX.mesh && Math.random() < dt * 40)
      speck({
        at: g.position.clone(),
        v: new THREE.Vector3(fxAny() * 3, 3, fxAny() * 3),
        s: [1, 6],
        life: 1.4,
        drag: 1,
        col: [0.2, 0.2, 0.2],
        a: 0.6,
        cell: oneCell(FXC.puff),
      });
  }
  for (const r of g.rotors) {
    r.disc.visible = !!d;
    if (d) r.blade.rotation.y = v.s * 41 * r.way;
  }
  for (const o of g.lights) o.visible = !!d && Math.sin(v.s * 6) > -0.4;
}
// The line at the top of the screen
function droneWords(n) {
  if (n.on) return `<b class="k-bad">The drone has seen you. ${n.hid ? 'It cannot see you here, so move on under cover.' : 'Get under trees or a roof.'}</b>`;
  if (n.hid) return `<b class="k-good">A drone, to the ${n.dir}. It cannot see you here.</b>`;
  return `<b class="k-warn">A drone, to the ${n.dir}. Get under trees or a roof${n.sure > 0.3 ? ', quickly' : ', or lie flat'}.</b>`;
}
// A small ring round it, which fills as it becomes sure of you
function droneMarks(c, L, at) {
  const n = droneNow(L);
  if (n) {
    const q = at(G.drone.x, G.drone.y, DRONE.high);
    if (q.ok && q.x > 0 && q.x < V.W && q.y > 40 && q.y < V.H && !houseAt(L)) {
      const k = n.on ? 1 : clamp(n.sure, 0, 1);
      c.lineWidth = 2;
      c.strokeStyle = n.on ? '#ff5b47' : 'rgba(255,210,122,.55)';
      c.beginPath();
      c.arc(q.x, q.y, 17, 0, 7);
      c.stroke();
      if (k > 0.02 && !n.on) {
        c.lineWidth = 4;
        c.strokeStyle = '#ffd27a';
        c.beginPath();
        c.arc(q.x, q.y, 17, -1.57, -1.57 + k * 6.28);
        c.stroke();
      }
      halo(c, `Drone, ${Math.round(n.d / 10) * 10} m`, q.x, q.y - 24, n.on ? '#ffb3a8' : '#ffd27a', 12.5);
    }
  }
  const w = G.fallen;
  if (w && dist(w, L) < 500 && DV.down === 1) {
    const q = at(w.x, w.y, 6);
    if (q.ok && dist(w, L) >= 14) halo(c, `The drone, ${Math.round(dist(w, L) / 5) * 5} m`, q.x, q.y, '#bfe8b4', 12.5);
  }
}
