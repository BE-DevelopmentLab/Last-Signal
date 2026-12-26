// The command map: 3D valley, camera, and everything the player believes, drawn on top.
const V = { yaw: 0.5, pitch: 0.82, D: 5200, tx: CAMP0.x + 900, ty: CAMP0.y + 500, flat: false, fz: 1, fx: W / 2, fy: W / 2, W: 1, H: 1, reach: null };
let ren, scene, cam3, sun, amb, overlayMesh, reachTex, campGrp, dyn, ground, topo;
const COL = { us: '#ffffff', foe: '#ff4d3d', claim: '#ffd23e', plan: '#ff9d2e', link: '#7fe0ff' };

// woodAt with its squares smoothed away, for a close look
function leafy(x, y) {
  const u = x / HR - 0.5,
    v = y / HR - 0.5,
    i = Math.floor(u),
    j = Math.floor(v),
    at = (a, b) => woodAt(clamp((a + 0.5) * HR, 0, W - 1), clamp((b + 0.5) * HR, 0, W - 1));
  return lerp(lerp(at(i, j), at(i + 1, j), u - i), lerp(at(i, j + 1), at(i + 1, j + 1), u - i), v - j);
}
// The paper map: woods tint, contours, water, roads. Used by the flat view and the radio room wall.
// n: its size in pixels. x0, y0, span: the square of the valley to draw, all of it if left out
function paperMap(n, x0 = 0, y0 = 0, span = W) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const c = cv.getContext('2d'),
    im = c.createImageData(n, n),
    d = im.data,
    s = span / n,
    big_ = Math.sqrt(W / span), // things drawn in ink grow a little on a closer map
    H = new Float32Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) H[j * (n + 1) + i] = hAt(x0 + i * s, y0 + j * s);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = (j * n + i) * 4,
        a = j * (n + 1) + i,
        h = H[a],
        hx = H[a + 1],
        hy = H[a + n + 1],
        w = (s < HR / 2 ? leafy(x0 + i * s, y0 + j * s) : woodAt(x0 + i * s, y0 + j * s)) > 0.5;
      let r = w ? 206 : 244,
        g = w ? 222 : 243,
        b = w ? 188 : 232;
      const sh = clamp(((hx - h + hy - h) / s) * 26, -22, 16);
      r += sh;
      g += sh;
      b += sh;
      const lv = v => Math.floor(v / 40);
      if (lv(h) !== lv(hx) || lv(h) !== lv(hy)) {
        const big = Math.max(lv(h), lv(hx), lv(hy)) % 5 === 0,
          t = big ? 0.85 : 0.42;
        r = lerp(r, 160, t);
        g = lerp(g, 98, t);
        b = lerp(b, 52, t);
      }
      if (riverD(x0 + i * s, y0 + j * s) < RIVER_W + 3) {
        r = 92;
        g = 156;
        b = 200;
      }
      d[k] = r;
      d[k + 1] = g;
      d[k + 2] = b;
      d[k + 3] = 255;
    }
  c.putImageData(im, 0, 0);
  const qx = v => (v - x0) / s,
    qy = v => (v - y0) / s;
  c.lineJoin = 'round';
  for (const [col, w] of [
    ['#7d2a1e', 4],
    ['#e5b9a4', 2],
  ]) {
    c.strokeStyle = col;
    for (const r of ROADS) {
      c.lineWidth = ((r.w > 12 ? w + 2 : r.paved ? w : w * 0.7) * n * big_) / 1400;
      c.beginPath();
      r.forEach((p, i) => (i ? c.lineTo(qx(p.x), qy(p.y)) : c.moveTo(qx(p.x), qy(p.y))));
      c.stroke();
    }
  }
  c.strokeStyle = 'rgba(40,60,90,.22)';
  c.fillStyle = 'rgba(30,45,70,.75)';
  c.lineWidth = 1;
  c.font = `600 ${n / 95}px Overpass, sans-serif`;
  for (let i = 1; i < W / 1000; i++) {
    const x = qx(i * 1000),
      y = qy(i * 1000);
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, n);
    c.moveTo(0, y);
    c.lineTo(n, y);
    c.stroke();
    c.fillText(i + '0', x + 3, n / 80);
    c.fillText(i + '0', 3, y - 3);
  }
  c.fillStyle = '#1d1d1b';
  for (const p of PLACES)
    for (let i = 0; i < Math.max(1, p.n); i++) {
      const a = i * 2.4,
        r = p.kind === 'town' ? 26 + i * 13 : i * 26;
      if (p.kind === 'peak') {
        c.beginPath();
        c.moveTo(qx(p.x), qy(p.y) - 6);
        c.lineTo(qx(p.x) + 5, qy(p.y) + 4);
        c.lineTo(qx(p.x) - 5, qy(p.y) + 4);
        c.fill();
      } else c.fillRect(qx(p.x + Math.cos(a) * r) - 2 * big_, qy(p.y + Math.sin(a) * r) - 2 * big_, 4 * big_, 4 * big_);
    }
  return cv;
}
function terrainGeo(lift) {
  const g = new THREE.PlaneGeometry(W, W, HN - 1, HN - 1);
  g.rotateX(-Math.PI / 2);
  const a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    a.setX(i, a.getX(i) + W / 2);
    a.setZ(i, a.getZ(i) + W / 2);
    a.setY(i, HGT[i] + lift);
  }
  g.computeVertexNormals();
  return g;
}
// On foot, lamps and muzzle flashes light the ground pixel by pixel. A: position and range. B: direction, cone, strength. C: colour
const LAMPS = 12,
  STEMS = 28,
  vecs = (n, f) => ({ value: Array.from({ length: n }, f) });
const LU = {
  uN: { value: 0 },
  uFoot: { value: 0 },
  uDark: { value: 1 },
  uA: vecs(LAMPS, () => new THREE.Vector4()),
  uB: vecs(LAMPS, () => new THREE.Vector4()),
  uC: vecs(LAMPS, () => new THREE.Vector3()),
  uT: vecs(STEMS, () => new THREE.Vector3()),
  // snow that lies: how deep in the valley and on the crests. uRoom, uTurn: the building your people are in, where none lies
  uSnow: { value: new THREE.Vector2() },
  uRoom: { value: new THREE.Vector4() },
  uTurn: { value: new THREE.Vector4() },
};
// Snow settles on whatever looks up. Nothing of this is worked out while there is none
const SNOW_HEAD = `uniform vec2 uSnow; uniform vec4 uRoom, uTurn;
float snowOn(vec3 p) { vec2 u = p.xz - uRoom.xy; u = vec2(u.x * uTurn.x - u.y * uTurn.y, u.x * uTurn.y + u.y * uTurn.x);
  return uTurn.w > 0. && abs(u.x) < uRoom.z && abs(u.y) < uRoom.w ? 0. : mix(uSnow.x, uSnow.y, clamp((p.y - ${SKY.snow.low}.) / ${SKY.snow.high - SKY.snow.low}., 0., 1.)); }\n`,
  SNOW_WHITE = 'vec3(.78, .82, .88)',
  // roofs, cars, stones, stacks of wood
  SNOW_FLAT = `if (uSnow.y > 0.) { vec3 sn = normalize(cross(dFdx(vFW), dFdy(vFW))); float sd = snowOn(vFW), sw = sin(vFW.x * .9 + vFW.y) * sin(vFW.z * 1.1) * .12; diffuseColor.rgb = mix(diffuseColor.rgb, ${SNOW_WHITE}, smoothstep(.42, .7, sn.y + sw) * smoothstep(.06, .4, sd + sw) * .94); }\n`,
  // each spray of leaves and blade by itself, and trunks on the side the wind blew from. Kept short, because leaves are drawn many times over
  SNOW_PLANT = `if (uSnow.y > 0.) { float sd = mix(uSnow.x, uSnow.y, clamp((vFW.y - ${SKY.snow.low}.) / ${SKY.snow.high - SKY.snow.low}., 0., 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, ${SNOW_WHITE}, smoothstep(.05, .75, sd) * (vRnd > 1.5 ? .08 + .5 * step(.3, vBase.x - vFW.x) : .2 + .62 * fract(vRnd * 17.3))); }\n`,
  snowKind = key => (key === 'ground' ? '' : /^plant/.test(key) ? SNOW_PLANT : /^(plain|build|buildflat|rock|stdglb|stdobj2)$/.test(key) ? SNOW_FLAT : null);
const LIT_HEAD = `uniform int uN; uniform float uFoot, uDark; uniform vec4 uA[${LAMPS}], uB[${LAMPS}]; uniform vec3 uC[${LAMPS}], uT[${STEMS}]; varying vec3 vFW;\n`;
const LIT = `if (uFoot > 0.) { vec3 add = vec3(0.), n = normalize(cross(dFdx(vFW), dFdy(vFW)));
  for (int i = 0; i < ${LAMPS}; i++) { if (i >= uN) break; vec3 L = uA[i].xyz - vFW; if (uB[i].w <= 0.) continue; float d = length(L), a = max(0., 1. - d / uA[i].w); if (a <= 0.) continue; a *= a; float c = uB[i].z < -.9 ? 1. : smoothstep(uB[i].z - .06, uB[i].z + .05, dot(normalize(-L.xz + 1e-4), uB[i].xy)); if (c <= 0.) continue;
    if (i == 0) { vec2 o = uA[0].xz, r = vFW.xz - o; float rr = max(1., dot(r, r)), len = sqrt(rr); for (int k = 0; k < ${STEMS}; k++) { if (uT[k].z <= 0.) break; float t = dot(uT[k].xy - o, r) / rr; if (t > 0. && (1. - t) * len > uT[k].z + .6) c *= mix(.06, 1., smoothstep(uT[k].z * .8, uT[k].z * 1.3, distance(uT[k].xy, o + r * t))); } }
    add += uC[i] * uB[i].w * a * c * (.3 + .7 * max(dot(n, L / d), n.y * .75)); }
  gl_FragColor.rgb = gl_FragColor.rgb * uDark + diffuseColor.rgb * add; }`;
function lit(mat, key, o = {}) {
  const snow = snowKind(key);
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, LU, o.uniforms || {});
    s.vertexShader =
      'varying vec3 vFW;\n' +
      (o.head || '') +
      s.vertexShader
        .replace('#include <begin_vertex>', o.vert || '#include <begin_vertex>')
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>\nvec4 fw = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nfw = instanceMatrix * fw;\n#endif\nvFW = (modelMatrix * fw).xyz;`,
        );
    s.fragmentShader =
      LIT_HEAD +
      (snow == null ? '' : SNOW_HEAD) +
      (o.fhead || '') +
      s.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\n' + (o.frag || ''))
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + (snow || ''))
        .replace('#include <tonemapping_fragment>', LIT + '\n#include <tonemapping_fragment>');
  };
  mat.customProgramCacheKey = () => 'lit' + key;
  return mat;
}
const lam = (c, o) => lit(new THREE.MeshLambertMaterial({ color: c, ...o }), 'plain');
function init3D(canvas) {
  ren = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  ren.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  scene = new THREE.Scene();
  cam3 = new THREE.PerspectiveCamera(38, 1, 20, 24000);
  initLook();
  RL.skins = skins();
  ground = new THREE.Mesh(terrainGeo(0), lit(new THREE.MeshLambertMaterial(), 'ground', { uniforms: GR, fhead: GROUND_FHEAD, frag: GROUND_F }));
  ground.receiveShadow = true;
  scene.add(ground);
  // cut edge of the model
  const skirt = [];
  const side = (a, b) => {
    const ha = hAt(a[0], a[1]),
      hb = hAt(b[0], b[1]);
    skirt.push(a[0], ha, a[1], a[0], 480, a[1], b[0], hb, b[1], b[0], hb, b[1], a[0], 480, a[1], b[0], 480, b[1]);
  };
  for (let i = 0; i < W; i += 40) {
    side([i, W], [i + 40, W]);
    side([i + 40, 0], [i, 0]);
    side([0, i], [0, i + 40]);
    side([W, i + 40], [W, i]);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(skirt, 3));
  sg.computeVertexNormals();
  scene.add(new THREE.Mesh(sg, lam('#5b4636', { side: THREE.DoubleSide })));
  // river
  const rv = [],
    side_ = [],
    idx = [];
  for (const c of CREEKS) {
    const P_ = [];
    for (let i = 1; i < c.length; i++) {
      const n = Math.ceil(dist(c[i - 1], c[i]) / 20);
      for (let k = i > 1 ? 1 : 0; k <= n; k++) P_.push({ x: lerp(c[i - 1].x, c[i].x, k / n), y: lerp(c[i - 1].y, c[i].y, k / n) });
    }
    P_.forEach((p, i) => {
      const a = P_[Math.max(0, i - 1)],
        b = P_[Math.min(P_.length - 1, i + 1)],
        L = dist(a, b) || 1,
        w = lerp(c.w0, c.w, i / (P_.length - 1)) + 9,
        u = (-(b.y - a.y) / L) * w,
        v = ((b.x - a.x) / L) * w,
        h = Math.max(hAt(p.x, p.y), hAt(p.x + u * 0.7, p.y + v * 0.7), hAt(p.x - u * 0.7, p.y - v * 0.7)) + 1;
      for (const e of [-1, 1]) {
        rv.push(p.x + e * u, h, p.y + e * v);
        side_.push(e * w, w - 9);
      }
      if (i) {
        const q = rv.length / 3 - 4;
        idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
    });
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('side', new THREE.Float32BufferAttribute(side_, 2));
  rg.setAttribute('position', new THREE.Float32BufferAttribute(rv, 3));
  rg.setIndex(idx);
  rg.computeVertexNormals();
  scene.add(new THREE.Mesh(rg, riverMat()));
  buildPlaces();
  initLand();
  reachTex = new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: 80, height: 80 }));
  overlayMesh = new THREE.Mesh(terrainGeo(16), new THREE.MeshBasicMaterial({ map: reachTex, transparent: true, depthWrite: false }));
  overlayMesh.visible = false;
  scene.add(overlayMesh);
  campGrp = new THREE.Group();
  campGrp.fire = new THREE.PointLight('#ff9a4a', 0, 420, 1.6);
  campGrp.fire.position.set(0, 18, 0);
  campGrp.add(campGrp.fire);
  scene.add(campGrp);
  RL.mat.person = std({ map: tex(RL.skins.cloth, 2, 2), vertexColors: true, roughness: 0.85 }, 'person');
  campBuild();
  dyn = new THREE.Group();
  scene.add(dyn);
  amb = new THREE.HemisphereLight('#dfe9f2', '#6b5a44', 0.75);
  scene.add(amb);
  sun = new THREE.DirectionalLight('#fff1d8', 0.9);
  scene.add(sun, sun.target);
  ren.shadowMap.enabled = true;
  ren.shadowMap.type = THREE.PCFSoftShadowMap;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 10, far: 1100 });
  sun.shadow.bias = -0.0012;
  sun.shadow.normalBias = 0.4;
  scene.fog = new THREE.Fog('#c3cfd3', 9000, 22000);
  V.v = new THREE.Vector3();
}
const figPool = [];
let figN = 0;
const FM = {};
const figMat = a =>
  FM[a] ||
  (FM[a] = std(
    {
      map: tex(RL.skins.cloth, 2, 2),
      vertexColors: true,
      transparent: a < 1,
      opacity: a,
      emissive: '#ffffff',
      emissiveMap: tex(RL.skins.cloth, 2, 2),
      emissiveIntensity: 0.1,
    },
    'figure',
  ));
function figure(x, y, kinds, alpha) {
  // one little person for each entry in kinds, armed
  let g = figPool[figN];
  if (!g) {
    g = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const o = new THREE.Mesh(mapFigure('volunteer'), null),
        a = i * 2.4,
        r = i ? 9 + i * 1.6 : 0;
      o.castShadow = true;
      o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      o.rotation.y = i * 1.3;
      g.add(o);
    }
    dyn.add(g);
    figPool.push(g);
  }
  figN++;
  const m = figMat(Math.round(alpha * 5) / 5);
  g.children.forEach((o, i) => {
    o.visible = i < kinds.length;
    if (o.visible) {
      o.geometry = mapFigure(kinds[i]);
      o.material = m;
    }
  });
  const s = figScale();
  g.scale.set(s, s, s);
  g.position.set(x, hAt(x, y), y);
  g.visible = true;
}
const figScale = () => clamp(V.D / 760, 0.9, 5);
// Where to draw someone: around the fire or in the radio tent at camp, otherwise where you think they are
function showPos(t) {
  if (!isIdle(t)) return revealed() ? { x: t.x, y: t.y, age: 0 } : estimate(t);
  const c = G.camp,
    k = clamp(V.D / 2600, 1, 2.4),
    age = 0;
  if (t.people.includes(c.operator)) return { x: c.x + 38 * k, y: c.y + 2 * k, age };
  const L = G.teams.filter(q => isIdle(q) && !q.people.includes(c.operator)),
    n = L.indexOf(t) / L.length,
    a = atCabin() ? n * 3.3 + 0.2 : n * 6.283 + 0.4, // in the yard, and not on the roof of the house
    r = 20 * figScale() + 34;
  return { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r, age };
}
const postPool = {},
  repPool = {},
  truckPool = {};
function syncTrucks(s) {
  for (const id in truckPool) if (!G.trucks.some(t => t.id === id)) dropTruck(id);
  for (const t of G.trucks) {
    const driver = G.teams.find(q => q.truck === t.id),
      at = driver && !UI.field ? showPos(driver) : t;
    let q = truckPool[t.id];
    if (!q) {
      q = truckPool[t.id] = { o: vehicle(t.kind || 'truck', t.kind ? t.color : '#5c6147', t.state) };
      scene.add(q.o);
      solid(q.o, t.x, t.y, 36, 10.6, 15, 0, 'car');
      q.wall = SOLIDS[SOLIDS.length - 1];
      q.wall.tr = t.id;
    }
    // on the road it faces the way it is seen to go, which is only where you think it is
    if (!driver || UI.field) q.was = q.h = null;
    else if (!q.was) q.was = at;
    else if (dist(at, q.was) > 1) {
      q.h = headTo(q.was, at);
      q.was = at;
    }
    sit(q.o, at.x, at.y, (q.h ?? (t.h || 0)) - Math.PI / 2);
    q.o.scale.setScalar(UI.field ? CAR_LIFE : s);
    // walls are only for the spot it stands on, and only up close
    Object.assign(q.wall, trBox(t), { h: 15 * CAR_LIFE });
    q.o.visible = t.known || revealed();
  }
}
// Cars that were driven off or burnt, and what is left of the burnt ones
let handsKey = '';
const wreckPool = [];
function syncHands() {
  const key =
    G.seed +
    '|' +
    Object.keys(G.cars).length +
    '|' +
    Object.values(G.cars).join() +
    '|' +
    G.wrecks.length +
    '|' +
    Object.keys(G.rooms).join() +
    '|' +
    cabinKey();
  if (key === handsKey) return;
  handsKey = key;
  syncCars();
  syncHouses();
  for (const q of wreckPool.splice(0)) {
    scene.remove(q.o);
    SOLIDS.splice(SOLIDS.indexOf(q), 1);
  }
  for (const w of G.wrecks) {
    const o = vehicle(w.kind, w.kind === 'truck' ? '#6d7058' : '#5f6b5c', { truck: 'hit', pickup: 'junk', sedan: 'junk' }[w.kind]);
    sit(o, w.x, w.y, w.h - Math.PI / 2);
    scene.add(o);
    solid(o, w.x, w.y, 1, 1, 10, 0, 'car');
    wreckPool.push(Object.assign(SOLIDS[SOLIDS.length - 1], trBox(w)));
  }
}
const sentence = s => s[0].toUpperCase() + s.slice(1);
// The UN's aid truck and the armored carrier that follows it, wherever your people last saw them
let aid;
function syncAid(s) {
  const un = revealed() && G.law.find(u => u.kind === 'un' && lawHere(u)),
    k = un ? { x: un.x, y: un.y, t: G.t } : G.known.law.UN,
    on = !!k && G.t - k.t < 300;
  if (!aid) {
    if (!on) return;
    aid = ['untruck', 'apc'].map(kind => {
      const o = vehicle(kind);
      scene.add(o);
      solid(o, k.x, k.y, 1, 1, 1, 0, 'car');
      return { o, kind, wall: SOLIDS[SOLIDS.length - 1] };
    });
  }
  const n = on && roadNear(k),
    by = n && n.d < 60 ? n : k,
    h = n ? n.h : 0;
  aid.forEach((q, i) => {
    q.o.visible = on;
    const [l, w, t] = FLEET[q.kind].map(m => m * 5.25),
      at = size => ({
        x: on ? by.x + (Math.sin(h) * (i ? -24 : 24) + Math.cos(h) * 9) * size : -9000,
        y: on ? by.y + (Math.cos(h) * (i ? -24 : 24) - Math.sin(h) * 9) * size : -9000,
      }),
      o = at(s),
      wall = at(1); // the size it is on foot, also while you look at the map
    if (on) sit(q.o, o.x, o.y, h - Math.PI / 2);
    else q.o.position.set(-9000, 0, -9000); // on foot, whatever has walls is shown
    q.o.scale.setScalar(s);
    const moved = dist(q.wall, wall) > 1;
    Object.assign(q.wall, wall, { w: l / 2, d: w / 2, h: t, r: h - Math.PI / 2 });
    if (moved && UI.field) F.foes.concat(F.men).forEach(stepOut);
  });
}
function dropTruck(id) {
  const q = truckPool[id];
  scene.remove(q.o);
  SOLIDS.splice(SOLIDS.indexOf(q.wall), 1);
  delete truckPool[id];
}
function sync3D() {
  figN = 0;
  const c = G.camp;
  campGrp.position.set(c.x, hAt(c.x, c.y), c.y);
  const s = atCabin() ? 0.8 : clamp(V.D / 2600, 1, 2.4); // beside the house it has to keep its size
  campGrp.scale.set(s, s, s);
  campGrp.fire.intensity = isNight() ? 1.6 : 0;
  RL.rocks.visible = !!UI.field;
  for (const t of G.teams) {
    const e = showPos(t);
    figure(
      e.x,
      e.y,
      t.people.map(i => P(i).skill),
      e.age < 12 ? 1 : clamp(1 - e.age / 600, 0.35, 0.8),
    );
  }
  const told = revealed() ? { enemy: {}, law: {}, posts: G.posts } : G.known; // the demo shows what is true in place of what was reported
  if (revealed()) watchFigures();
  for (const id in told.enemy) {
    const k = told.enemy[id],
      a = G.t - k.t;
    if (a < 480) figure(k.x, k.y, new Array(Math.min(9, k.n)).fill('foe'), a < 20 ? 1 : clamp(1 - a / 480, 0.2, 0.8));
  }
  for (const id in told.law) {
    const k = told.law[id],
      a = G.t - k.t;
    if (a < 300) figure(k.x, k.y, new Array(k.n).fill(id === 'UN' ? 'un' : 'police'), a < 20 ? 1 : clamp(1 - a / 300, 0.2, 0.8));
  }
  for (; figN < figPool.length; figN++) figPool[figN].visible = false;
  // posts your people can see on foot show before anyone has reported them
  const seen = UI.field ? G.posts.filter(p => UI.field.seen[p.id] && !told.posts.some(q => q.id === p.id)) : [];
  for (const p of [...told.posts, ...seen]) {
    let o = postPool[p.id];
    if (!o) {
      o = postPool[p.id] = postSite();
      scene.add(o);
    }
    o.position.set(p.x, hAt(p.x, p.y), p.y);
    o.scale.setScalar(UI.field ? 1 : s); // life size up close, so its sandbags stand where bullets meet them
  }
  for (const k in postPool) postPool[k].visible = told.posts.some(p => p.id === k) || seen.some(p => p.id === k);
  syncHands();
  if (!UI.field) cabinView();
  syncTrucks(UI.field ? 1 : s);
  syncAid(UI.field ? 1 : s);
  for (const r of G.known.reps || []) {
    let o = repPool[r.id];
    if (!o) {
      o = repPool[r.id] = repSite();
      scene.add(o);
    }
    o.position.set(r.x, hAt(r.x, r.y), r.y);
    o.scale.set(s, s, s);
  }
  for (const k in repPool) repPool[k].visible = (G.known.reps || []).some(r => r.id == k);
}
// Where the player thinks a team is: last report, moved along the plan they were given
function estimate(t) {
  const age = G.t - t.rep.t;
  if (atCamp(t) || !t.plan || !t.plan.length) return { x: t.rep.x, y: t.rep.y, age };
  const base = Math.max(t.rep.t, t.planT || 0),
    key = t.rep.t + '|' + t.planT;
  if (t._k !== key) {
    t._k = key;
    let q = { x: t.rep.x, y: t.rep.y };
    t._p = [q];
    for (const k of t.plan) {
      const to = k.kind === 'return' ? G.camp : k;
      if (k.kind !== 'hide') {
        t._p.push(...(k.straight ? [{ x: to.x, y: to.y }] : findPath(q, to, k.how || 'careful', k.picked)).map(p => ({ ...p, how: k.how })));
        q = to;
      }
      t._p.push({
        wait:
          {
            ...SUPPLY.work,
            ...JOB_WAIT,
            scavenge: 75,
            observe: 240,
            meet: 30,
            hide: 180,
            repeater: 40,
            sabotage: 240,
            rescue: 240,
            recruit: 45,
            give: 45,
            decoy: ONAIR.decoy.place,
            takeup: CARRY.takeUp,
            listen: ONAIR.listen,
            wait: ONAIR.wait,
          }[k.kind] || 0,
        x: q.x,
        y: q.y,
      });
    }
  }
  let left = G.t - base;
  const P = t._p;
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1],
      b = P[i];
    if (b.wait !== undefined) {
      left -= b.wait;
      if (left <= 0) return { x: b.x, y: b.y, age };
      continue;
    }
    const sp =
        (b.how === 'drive' ? TUNE.walk : TUNE.ours) *
        (b.how === 'drive' && !ROAD[pIdx(a.x, a.y)] ? 1 : TRAVEL[b.how || 'careful'].speed) *
        Math.max(0.3, speedAt(a, b)),
      T = dist(a, b) / sp;
    if (left <= T) {
      const u = left / (T || 1);
      return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), age };
    }
    left -= T;
  }
  const e = P[P.length - 1];
  return { x: e.x, y: e.y, age };
}
function placeCam() {
  const h = hAt(V.tx, V.ty);
  cam3.position.set(V.tx - V.D * Math.cos(V.pitch) * Math.sin(V.yaw), h + V.D * Math.sin(V.pitch), V.ty + V.D * Math.cos(V.pitch) * Math.cos(V.yaw));
  const g = hAt(cam3.position.x, cam3.position.z) + 40;
  if (inMap({ x: cam3.position.x, y: cam3.position.z }) && cam3.position.y < g) cam3.position.y = g;
  cam3.lookAt(V.tx, h, V.ty);
  cam3.near = Math.max(5, V.D / 60);
  cam3.updateProjectionMatrix();
  cam3.updateMatrixWorld();
}
function light() {
  const s = sunAt(),
    el = s.up,
    dayl = daylight();
  const warm = clamp(1 - Math.abs(el) * 2.4, 0, 1) * (dayl > 0.05 ? 1 : 0);
  // by night the moon lights the valley from the south-east
  if (dayl > 0.3) sun.position.set(s.x * 9000, Math.max(0.24, el) * 9000, s.y * 9000);
  else sun.position.set(5000, 5000, 4000);
  sun.color.set(dayl > 0.3 ? '#fff1d8' : '#9db8e6').lerp(new THREE.Color('#ff9a55'), warm * 0.7);
  sun.intensity = lerp(0.34, 0.82, dayl);
  amb.intensity = lerp(0.42, 0.56, dayl);
  amb.color.set('#7288b8').lerp(new THREE.Color('#dfe9f2'), dayl);
  const sky = new THREE.Color('#1b2740').lerp(new THREE.Color('#b9cdd6'), dayl).lerp(new THREE.Color('#e3a47c'), warm * 0.45);
  scene.background = sky;
  scene.fog.color = sky;
  scene.fog.near = 6000 + V.D;
  scene.fog.far = 19000 + V.D;
}
function proj(x, y, up = 0) {
  if (V.flat) {
    const s = (V.fz * Math.min(V.W, V.H)) / W;
    return { x: V.W / 2 + (x - V.fx) * s, y: V.H / 2 + (y - V.fy) * s, ok: true };
  }
  const v = V.v.set(x, hAt(x, y) + up, y).project(cam3);
  return { x: ((v.x + 1) / 2) * V.W, y: ((1 - v.y) / 2) * V.H, ok: v.z < 1 && v.z > -1 };
}
function groundAt(sx, sy) {
  if (V.flat) {
    const s = (V.fz * Math.min(V.W, V.H)) / W,
      p = { x: (sx - V.W / 2) / s + V.fx, y: (sy - V.H / 2) / s + V.fy };
    return inMap(p) ? p : null;
  }
  const o = cam3.position,
    d = new THREE.Vector3((sx / V.W) * 2 - 1, 1 - (sy / V.H) * 2, 0.5).unproject(cam3).sub(o).normalize(),
    st = Math.max(6, V.D / 200);
  const below = t => o.y + d.y * t <= hAt(o.x + d.x * t, o.z + d.z * t);
  for (let t = st; t < V.D * 5; t += st)
    if (below(t)) {
      let a = t - st,
        b = t;
      for (let i = 0; i < 10; i++) {
        const m = (a + b) / 2;
        if (below(m)) b = m;
        else a = m;
      }
      const p = { x: o.x + d.x * b, y: o.z + d.z * b };
      return inMap(p) ? p : null;
    }
  return null;
}

function computeReach(src, kind) {
  // blue: a handheld there can talk with you. Orange: an enemy post there would hear you
  const n = 80,
    c = reachTex.image.getContext('2d'),
    im = c.createImageData(n, n),
    s = W / n;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const p = { x: (i + 0.5) * s, y: (j + 0.5) * s, h: 1.6 },
        k = (j * n + i) * 4,
        g = yagiGain(src, p),
        two = RADIO[kind][src.pw] - pathLoss(src, src.h, p, 1.6, RADIO[kind].mhz) - RADIO[kind].rx + g,
        foe = RADIO[kind][src.pw] - pathLoss(src, src.h, p, LP_ANT, RADIO[kind].mhz) - LP_RX + g;
      const a = two >= 3 ? [70, 170, 255, 120] : foe > 0 ? [255, 120, 30, 95] : [0, 0, 0, 0];
      im.data.set(a, k);
    }
  c.putImageData(im, 0, 0);
  reachTex.needsUpdate = true;
}
function drawOverlay(c, sel) {
  c.clearRect(0, 0, V.W, V.H);
  if (V.flat) {
    const s = V.fz * Math.min(V.W, V.H),
      o = proj(0, 0);
    c.fillStyle = '#cfd2c6';
    c.fillRect(0, 0, V.W, V.H);
    c.imageSmoothingEnabled = true;
    topo = topo || paperMap(1400);
    c.drawImage(topo, o.x, o.y, s, s);
    if (V.reach) {
      c.imageSmoothingEnabled = false;
      c.drawImage(reachTex.image, o.x, o.y, s, s);
    }
  }
  if (!UI.title) {
    drawMarks(c, proj, sel);
    drawDraft(c);
  }
}
// The route being planned: waypoints already placed, then the way to the cursor and how long it will take
function drawDraft(c) {
  const col = V.flat ? '#b8430a' : '#ffb27a',
    path = (pts, dash) => {
      c.strokeStyle = col;
      c.lineWidth = 2.5;
      c.setLineDash(dash);
      c.beginPath();
      pts.forEach((p, i) => {
        const q = proj(p.x, p.y, 8);
        i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y);
      });
      c.stroke();
      c.setLineDash([]);
    };
  // while an order waits for its target, ring the places it can be given for
  for (const p of aimSpots()) {
    const q = proj(p.x, p.y, 8);
    if (!q.ok) continue;
    c.strokeStyle = col;
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(q.x, q.y, 17, 0, 7);
    c.stroke();
  }
  for (const w of UI.wp) {
    path(w.pts, []);
    const q = proj(w.x, w.y, 8);
    c.fillStyle = col;
    c.beginPath();
    c.arc(q.x, q.y, 6, 0, 7);
    c.fill();
  }
  const h = UI.hover;
  if (h) {
    path(h.pts, [3, 5]);
    const q = proj(h.x, h.y, 8);
    c.textAlign = 'left';
    halo(c, h.text, q.x + 16, q.y - 12, V.flat ? '#1a2420' : '#fff', 13, V.flat);
  }
  const b = UI.box;
  if (b) {
    c.strokeStyle = '#ff7a3d';
    c.lineWidth = 1.5;
    c.fillStyle = 'rgba(255,122,61,.14)';
    c.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
    c.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
  }
}
const halo = (c, text, x, y, col, size = 13, dark) => {
  size *= SET.text;
  c.font = `700 ${size}px Overpass, sans-serif`;
  c.lineWidth = size / 3.6;
  c.strokeStyle = dark ? 'rgba(255,255,255,.85)' : 'rgba(12,18,16,.8)';
  c.lineJoin = 'round';
  c.strokeText(text, x, y);
  c.fillStyle = col;
  c.fillText(text, x, y);
};
function drawMarks(c, pr, sel, paper) {
  const flat = V.flat || paper === 'wall',
    ink = flat ? '#1a2420' : '#f4f6ee';
  c.textAlign = 'center';
  const boxes = [],
    K = paper === 'wall' ? 1.6 : 1;
  const label = (text, x, y, col, size) => {
    size *= K;
    const s = size * SET.text; // as halo draws it
    c.font = `700 ${s}px Overpass, sans-serif`;
    const w = c.measureText(text).width / 2 + 3;
    for (let n = 0; n < 4 && boxes.some(b => Math.abs(b[0] - x) < b[2] + w && Math.abs(b[1] - y) < s); n++) y += s;
    boxes.push([x, y, w]);
    halo(c, text, x, y, col, size, flat);
  };
  const line = (pts, col, w, dash) => {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.setLineDash(dash || []);
    c.beginPath();
    let on = false;
    for (const p of pts) {
      const q = pr(p.x, p.y, 6);
      if (!q.ok) {
        on = false;
        continue;
      }
      on ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y);
      on = true;
    }
    c.stroke();
    c.setLineDash([]);
  };
  if (paper !== 'wall')
    for (const t of G.teams) {
      if (isIdle(t) || (t.station && !t.tasks.length)) continue;
      estimate(t);
      const on = sel && sel.includes(t);
      if (t._p && (on || !sel || !sel.length))
        line(
          revealed() ? [t, ...t.path] : t._p,
          on ? (flat ? '#17508f' : '#ffffff') : flat ? 'rgba(23,80,143,.5)' : 'rgba(255,255,255,.4)',
          on ? 2.5 : 1.5,
          [7, 6],
        );
    }
  const mark = (p, col, shape, r = 7) => {
    const q = pr(p.x, p.y, 10);
    if (!q.ok) return null;
    c.beginPath();
    if (shape === 'dia') {
      c.moveTo(q.x, q.y - r);
      c.lineTo(q.x + r, q.y);
      c.lineTo(q.x, q.y + r);
      c.lineTo(q.x - r, q.y);
      c.closePath();
    } else if (shape === 'tri') {
      c.moveTo(q.x, q.y - r);
      c.lineTo(q.x + r, q.y + r * 0.8);
      c.lineTo(q.x - r, q.y + r * 0.8);
      c.closePath();
    } else c.arc(q.x, q.y, r, 0, 7);
    c.fillStyle = col;
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = 'rgba(10,14,12,.8)';
    c.stroke();
    return q;
  };
  const cp = pr(G.camp.x, G.camp.y, 10);
  if (cp.ok) label(G.camp.move ? 'Camp, moving' : atCabin() ? 'The cabin' : 'Camp', cp.x, cp.y + 24, flat ? '#17508f' : '#bfe0ff', 15);
  if (!atCabin()) {
    const q = pr(CAMP0.x, CAMP0.y, 10);
    if (q.ok)
      label(
        { burned: 'The cabin, burned', post: 'The cabin, soldiers in it' }[cabinBelieved()] || 'The cabin, empty',
        q.x,
        q.y + 24,
        cabinBelieved() === 'left' ? ink : '#e0392b',
        13,
      );
  }
  if (paper === 'wall') mark(G.camp, '#17508f', 'tri');
  if (G.camp.fall) {
    const q = mark(G.camp.fall, '#3f9b5a', 'dia', 6);
    if (q) label('Fallback', q.x, q.y + 20, ink, 12);
  }
  for (const r of G.known.reps || []) {
    const q = mark(r, '#e8e4d6', 'tri', 6);
    if (q) label(r.decoy ? 'Decoy' : `Repeater, ${r.low === 2 ? 'flat' : 'battery to day ' + day(r.t + GOALS.repLife)}`, q.x, q.y + 20, ink, 12);
  }
  if (V.D < 2600 || flat)
    for (const id of G.goal.marks) {
      const q = mark(SIGNS[id], SIGNS[id].side === 'enemy' ? '#e0392b' : '#6fd08c', '', 3.5);
      if (q && (!paper || pr.z > 2)) label(SIGNS[id].name, q.x, q.y + 16, ink, 11);
    }
  if (G.goal.cell && !G.goal.res) {
    const q = mark(G.goal.cell, '#6fd08c', '', 5);
    if (q) label('Come after dark', q.x, q.y + 19, ink, 12);
  }
  if (!revealed()) {
    namedMarks({ mark, label, flat, ink });
    bandMarks({ mark, label, flat });
  }
  for (const [id, k] of Object.entries(G.known.taken)) {
    const q = k.at && mark(k.at, '#ffd27a', 'dia', 7);
    if (q) label(`${first(id)} held here, ${hoursLeft(k)} h left`, q.x, q.y - 14, ink, 13);
  }
  for (const r of G.known.caches) {
    const q = mark(r, '#d9b45a', 'dia', 6);
    if (q) label('Cache: ' + loadWords(r.has), q.x, q.y + 20, ink, 12);
  }
  for (const r of G.known.traps || []) {
    const q = mark(r, '#e08a4a', 'dia', 5);
    if (q) label(r.how === 'wire' ? 'Tripwire' : r.goes > G.t ? `Charge, goes off about ${clock(r.goes)}` : 'Charge on a timer', q.x, q.y + 19, ink, 12);
  }
  for (const r of G.known.gear) {
    const q = mark(r, '#c9c2ae', 'dia', 6);
    if (q) label('Weapons and gear of ' + r.who.map(first).join(', '), q.x, q.y + 20, ink, 12);
  }
  // where bearings on the same transmission cross: that is where it came from
  for (const x of crossings()) {
    if (G.t - x.t > 4320) continue;
    const foe = x.label.startsWith('Enemy'),
      col = foe ? (flat ? '#b41e14' : '#ff8a70') : flat ? '#143c96' : '#a8c8ff',
      ring = [];
    for (let i = 0; i <= 28; i++)
      ring.push({ x: clamp(x.x + Math.cos((i / 28) * 6.2832) * x.r, 0, W), y: clamp(x.y + Math.sin((i / 28) * 6.2832) * x.r, 0, W) });
    line(ring, col, 2, [5, 4]);
    const q = pr(x.x, x.y, 10);
    if (q.ok) label((foe ? 'Enemy radio, ' : x.label + ' calls from here, ') + (x.n > 1 ? x.n + ' crossings' : '1 crossing'), q.x, q.y, col, 12);
  }
  for (const t of G.teams) {
    const idle = isIdle(t),
      on = sel && sel.includes(t);
    if (paper === 'wall' && idle) continue;
    const e = showPos(t),
      q = pr(e.x, e.y, 30);
    if (!q.ok) continue;
    if (e.age > 12) {
      c.globalAlpha = 0.7;
      mark(t.rep, '#8fb7dc', '', 3.5);
      c.globalAlpha = 1;
    }
    if (flat) mark(e, e.age < 12 ? '#17508f' : '#7ea3c9', '', 6);
    if (on) {
      c.strokeStyle = '#ff7a3d';
      c.lineWidth = 2.5;
      c.beginPath();
      c.ellipse(q.x, q.y + (flat ? 0 : 9), 18, flat ? 18 : 11, 0, 0, 7);
      c.stroke();
    }
    if (!idle || on || (V.D < 1700 && !flat))
      label(t.id + (t.people.length > 1 ? ' +' + (t.people.length - 1) : ''), q.x, q.y - 17, flat ? '#17508f' : '#fff', 14);
    if (e.age > 12) label('heard ' + ago(t.rep.t), q.x, q.y + 32, ink, 11);
    if (t.rally && on) {
      const m = mark(t.rally, '#6fd08c', 'tri', 7);
      if (m) label('Rally', m.x, m.y + 19, ink, 12);
    }
  }
  const told = revealed() ? { enemy: {}, law: {}, posts: [], plans: [] } : G.known;
  if (revealed()) watchMarks({ c, pr, mark, label, line, flat, ink, paper });
  for (const id in told.enemy) {
    const k = told.enemy[id],
      a = G.t - k.t;
    if (a > 480) continue;
    c.globalAlpha = clamp(1.1 - a / 480, 0.35, 1);
    const q = mark(k, '#e0392b', 'dia', 8);
    if (q) label(`${k.sure === false ? 'About ' : ''}${k.n} soldiers${k.doing || ''}, ${ago(k.t)}`, q.x, q.y + 21, flat ? '#a01f14' : '#ffb3a8', 12);
    c.globalAlpha = 1;
  }
  for (const id in told.law) {
    const k = told.law[id];
    if (!(G.t - k.t < 300)) continue;
    const q = mark(k, id === 'UN' ? '#4d9fe0' : '#8f8ce0', 'dia', 8);
    if (q) label(`${id === 'UN' ? 'UN aid truck' : lawOf(id).name}, ${ago(k.t)}`, q.x, q.y + 21, flat ? '#1d4f80' : '#b9dcff', 12);
  }
  for (const p of told.posts) {
    const q = pr(p.x, p.y, 40),
      dn = G.known.down && G.known.down[p.id] && G.t - G.known.down[p.id] < 2880;
    if (flat) mark(p, '#a01f14', 'tri', 8);
    if (q.ok) label(dn ? 'Listening post, burned' : 'Listening post', q.x, q.y + (flat ? 22 : -34), flat ? '#a01f14' : '#ffb3a8', 13);
  }
  for (const p of G.trucks) {
    if (!p.known || G.teams.some(t => t.truck === p.id)) continue;
    const q = mark(p, '#6fd08c', '', 5);
    if (q) label(`${sentence(rideName(p))}${p.dead ? ', wrecked' : ''}, ${Math.max(1, Math.round(p.fuel / 1000))} km of fuel`, q.x, q.y + 19, ink, 12);
  }
  if (!revealed()) {
    const d = G.known.drone,
      j = G.known.jam;
    if (d && G.t - d.t < 90) {
      const q = mark(d, '#e0392b', '', 5);
      if (q) label('Drone, ' + ago(d.t), q.x, q.y + 18, flat ? '#a01f14' : '#ffb3a8', 12);
    }
    if (j && j.kind === 'area') {
      const ring = [];
      for (let i = 0; i <= 36; i++)
        ring.push({ x: clamp(j.x + Math.cos((i / 36) * 6.2832) * j.r, 0, W), y: clamp(j.y + Math.sin((i / 36) * 6.2832) * j.r, 0, W) });
      line(ring, flat ? '#9a5200' : '#ffcf96', 2, [2, 5]);
      const q = pr(j.x, clamp(j.y - j.r, 0, W), 10);
      if (q.ok) label('Radio jammed here, ' + ago(j.t), q.x, q.y, flat ? '#9a5200' : '#ffcf96', 12);
    }
  }
  for (const p of told.plans) {
    if (G.t - p.t > 420) continue;
    const q = mark(p, COL.plan, 'dia', 6);
    if (q) label(p.pid + ' patrol ordered here, ' + ago(p.t), q.x, q.y + 20, flat ? '#9a5200' : '#ffcf96', 12);
  }
  for (const k of G.claims) {
    if (k.verdict || G.t - k.t > (k.kind === 'patrol' ? 360 : k.kind === 'cell' ? 14400 : 2880)) continue;
    const q = mark(k, COL.claim, '', 6);
    if (q)
      label(
        `${CON[k.con].voice} says: ${{ post: 'listening post', cache: 'supplies', patrol: 'patrol', cell: 'the resistance meets here' }[k.kind]}`,
        q.x,
        q.y + 19,
        flat ? '#7a5b00' : '#ffe48a',
        12,
      );
  }
  for (const p of PLACES) {
    const q = pr(p.x, p.y, p.kind === 'peak' ? 70 : 34);
    if (!q.ok) continue;
    if (!flat && V.D > 6500 && p.kind === 'loot') continue;
    const s = G.known.places[p.id];
    label(
      p.name + (!s ? '' : s === 'empty' ? ', empty' : flat && (pr.z || V.fz) > 2.2 ? ': ' + s : ''),
      q.x,
      q.y - (flat ? 9 : 2),
      s === 'empty' ? (flat ? '#777' : '#b7bcb2') : ink,
      p.kind === 'town' ? 15 : 12.5,
    );
  }
}
