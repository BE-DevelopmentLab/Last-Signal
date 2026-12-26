// The ground and everything that grows on it. Woods are planted in squares around the view, nearest first; beyond them stand simple far trees.
const CH = 100,
  LAND = { squares: new Map(), key: '', R: 0, geo: null };
const GR = {
  rM: { value: null },
  rN: { value: null },
  rA: { value: null },
  rB: { value: null },
  rC: { value: null },
  uCamp: { value: new THREE.Vector2() },
  uClock: { value: 0 },
};

// ---- Ground ----
function groundMask(n) {
  // what covers each spot. R woods, G bare dirt, B stubble field, A paved
  const s = W / n,
    cv = cvs(n, n, c => {
      c.fillStyle = '#000';
      c.fillRect(0, 0, n, n);
      c.lineJoin = c.lineCap = 'round';
      const paved = ROADS.filter(r => r.paved);
      for (const [w, a] of [
        [40, 0.3],
        [27, 0.55],
        [18, 1],
      ])
        for (const r of ROADS) {
          c.strokeStyle = paved.includes(r) && w === 18 ? 'rgb(120,255,0)' : `rgba(255,0,0,${a})`;
          c.lineWidth = (w * r.w) / 9 / s;
          c.beginPath();
          r.forEach((p, i) => (i ? c.lineTo(p.x / s, p.y / s) : c.moveTo(p.x / s, p.y / s)));
          c.stroke();
        }
      // footpath, gravel ramp and paved lots
      for (const [L, w, a] of [
        [TRAIL, 11, 0.95],
        [RAMP, 34, 1],
      ]) {
        c.strokeStyle = `rgba(255,0,0,${a})`;
        c.lineWidth = w / s;
        c.beginPath();
        L.forEach((p, i) => (i ? c.lineTo(p.x / s, p.y / s) : c.moveTo(p.x / s, p.y / s)));
        c.stroke();
      }
      const spot = (x, y, r, a) => {
        const g = c.createRadialGradient(x / s, y / s, 0, x / s, y / s, r / s);
        g.addColorStop(0, `rgba(255,0,0,${a})`);
        g.addColorStop(0.6, `rgba(255,0,0,${a * 0.7})`);
        g.addColorStop(1, 'rgba(255,0,0,0)');
        c.fillStyle = g;
        c.fillRect((x - r) / s, (y - r) / s, (2 * r) / s, (2 * r) / s);
      };
      for (const b of SOLIDS) spot(b.x, b.y, Math.max(b.w, b.d) + 22, 0.75);
      for (const p of PLACES) if (p.kind !== 'town' && p.kind !== 'hide') spot(p.x, p.y, p.id === 'QUARRY' ? 150 : 75, p.id === 'QUARRY' ? 1 : 0.7);
      for (const p of LP_POS) spot(p.x, p.y, 60, 0.6);
      // tar goes over the bare dirt
      c.strokeStyle = 'rgb(120,255,0)';
      for (const r of paved) {
        c.lineWidth = (2 * r.w) / s;
        c.beginPath();
        r.forEach((p, i) => (i ? c.lineTo(p.x / s, p.y / s) : c.moveTo(p.x / s, p.y / s)));
        c.stroke();
      }
      c.fillStyle = 'rgb(120,255,0)';
      for (const l of LOTS) {
        c.save();
        c.translate(l.x / s, l.y / s);
        c.rotate(-l.r);
        c.fillRect(-l.w / s, -l.d / s, (2 * l.w) / s, (2 * l.d) / s);
        c.restore();
      }
    });
  const m = cv.getContext('2d').getImageData(0, 0, n, n).data,
    out = new Uint8Array(n * n * 4),
    wood = (x, y) => {
      x = x / HR - 0.5;
      y = y / HR - 0.5;
      const i = Math.floor(x),
        j = Math.floor(y),
        u = x - i,
        v = y - j,
        g = (a, b) => WOOD[clamp(b, 0, PN - 1) * PN + clamp(a, 0, PN - 1)];
      return lerp(lerp(g(i, j), g(i + 1, j), u), lerp(g(i, j + 1), g(i + 1, j + 1), u), v);
    };
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * s,
        y = (j + 0.5) * s,
        k = (j * n + i) * 4,
        rd = riverD(x, y),
        w = wood(x, y);
      out[k] = w * 255;
      out[k + 1] = Math.max(m[k], 235 * (1 - sstep(RIVER_W + 4, RIVER_W + 18, rd)));
      out[k + 2] = cropAt(x, y, w, rd) * 255;
      out[k + 3] = m[k + 1];
    }
  LAND.mask = out;
  LAND.maskN = n;
  const t = new THREE.DataTexture(out, n, n, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
const fieldAt = (x, y) => LAND.mask[((((y / W) * LAND.maskN) | 0) * LAND.maskN + (((x / W) * LAND.maskN) | 0)) * 4 + 2] / 255;
function noiseTex() {
  const n = 256,
    a = new Uint8Array(n * n * 4),
    r = mulberry(77);
  for (let i = 0; i < a.length; i++) a[i] = r() * 256;
  const t = new THREE.DataTexture(a, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
const GROUND_FHEAD = `uniform sampler2D rM, rN, rA, rB, rC; uniform vec2 uCamp; vec4 nz(vec2 p, float s) { return texture2D(rN, p / (256. * s)); }
vec4 two(sampler2D s, vec2 p, float k) { return mix(texture2D(s, p), texture2D(s, mat2(.8, .6, -.6, .8) * p * .83 + .37), k); }\n`;
const GROUND_F = `{ vec2 p = vFW.xz, uv = p / 46.; vec4 big = nz(p, 90.), a = nz(p, 24.), b = nz(p, 9.), f = nz(p, 2.); vec4 m = texture2D(rM, (p + (b.xy - .5) * 14. + (f.xy - .5) * 5.) / ${W}.); float dc = min(distance(p, uCamp), distance(p, vec2(${CAMP0.x.toFixed(1)}, ${CAMP0.y.toFixed(1)}))), k = smoothstep(.35, .65, a.w); vec4 le = two(rA, uv, k), di = texture2D(rB, uv), gr = two(rC, uv, k);
  float yard = 1. - smoothstep(34., 62., dc + (b.z - .5) * 34. + (f.z - .5) * 9.), path = m.r * (1. - smoothstep(.02, .07, abs(a.x - .5 + (b.y - .5) * .12))) * .55, bare = max(max(yard * 1.15, m.g * 1.25), path);
  float wl = .1 + m.r * 1.05 + (a.y - .5) * .8 + (b.x - .5) * .4 + le.a * .35 - bare * .8, wd = bare + (b.y - .5) * .4 + di.a * .3 - .12, wg = 1. - m.r * .75 + (a.z - .5) * .9 + (b.w - .5) * .5 + gr.a * .35 - bare * .75; float t = max(wl, max(wd, wg)) - .16; wl = max(wl - t, 0.); wd = max(wd - t, 0.); wg = max(wg - t, 0.);
  vec3 grass = gr.rgb * mix(vec3(1.), vec3(1.16, .98, .82), smoothstep(.3, .75, big.x)) * vec3(.93, .87, .9); vec3 c = (le.rgb * mix(vec3(1.), vec3(1.16, .92, .74), smoothstep(.4, .7, big.y)) * wl + di.rgb * wd + grass * wg) / (wl + wd + wg);
  if (m.b > .02) { float w = dot(p, vec2(.94, .34)) * .42, row = mix(.5 + .5 * sin(w * 6.2832), .5, smoothstep(.15, .7, fwidth(w))); vec3 st = mix(di.rgb * .82, vec3(.62, .52, .34) * (.55 + gr.a * .7), smoothstep(.35, .75, row + (f.y - .5) * .7)); c = mix(c, st, smoothstep(.25, .6, m.b + (b.z - .5) * .4)); }
  if (m.a > .02) { float crack = 1. - smoothstep(.0, .02, abs(b.x - .5 + (f.x - .5) * .12)); vec3 tar = vec3(.29, .285, .275) * (.72 + di.a * .45 + (a.x - .5) * .3) * (1. - crack * .22); c = mix(c, tar, smoothstep(.45, .7, m.a + (f.w - .5) * .35)); }
  c *= .74 + big.z * .3 + b.z * .18; c *= .98;
  if (uSnow.y > 0.) { float sd = snowOn(vFW), k = smoothstep(0., .4, sd * 2.1 - .4 - (b.y - .5) * .9 - (f.z - .5) * .5 - m.r * .3 - m.g * .25 - m.a * .35); c = mix(c, ${SNOW_WHITE} * (.93 + b.x * .1 + f.x * .05), k * (1. - m.a * .35) * (.86 + .14 * smoothstep(.5, .9, sd))); }
  diffuseColor.rgb = c; }\n`;
function riverMat() {
  const m = new THREE.MeshPhongMaterial({ color: '#2f3a32', specular: '#7d8a8c', shininess: 60, transparent: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { rN: GR.rN, uClock: GR.uClock });
    s.vertexShader =
      'attribute vec2 side; varying vec2 vSide; varying vec3 vFW;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFW = position; vSide = side;');
    s.fragmentShader =
      'varying vec2 vSide; varying vec3 vFW; uniform sampler2D rN; uniform float uClock;\n' +
      s.fragmentShader
        .replace(
          '#include <normal_fragment_begin>',
          `vec2 q = vFW.xz + vec2(0., -uClock * 5.); vec4 a = texture2D(rN, q / 1400.), b = texture2D(rN, (vFW.xz + vec2(uClock * 1.5, -uClock * 8.)) / 520.); vec4 e = texture2D(rN, (vFW.xz + vec2(-uClock * 2., -uClock * 11.)) / 190.); float near = 1. - smoothstep(.4, 3., fwidth(vFW.x)); vec2 rip = (a.xy + b.xy - 1.) * .5 + (e.xy - .5) * .7 * near; vec3 nw = normalize(vec3(rip.x, 1., rip.y)); vec3 normal = normalize((viewMatrix * vec4(nw, 0.)).xyz); vec3 geometryNormal = normal; vec3 eye = normalize(cameraPosition - vFW); float fr = pow(1. - max(dot(eye, nw), 0.), 3.); float bend = abs(vSide.x) - vSide.y, shore = bend + (a.w - .5) * 9. + (e.w - .5) * 3.; diffuseColor.rgb = mix(diffuseColor.rgb * (.7 + a.z * .6), vec3(.5, .55, .56), .04 + fr * .5 + rip.x * .12); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .38, .28), smoothstep(-8., 4., shore) * .5); diffuseColor.a = 1. - smoothstep(2., 7., shore);`,
        )
        .replace('#include <normal_fragment_maps>', '');
  };
  return m;
}

// ---- Shapes of plants ----
// Cells of the shared plant picture: left, bottom, width, height
const CELL = {
  A: [0.252, 0.502, 0.246, 0.496],
  B: [0.252, 0.002, 0.246, 0.496],
  pine: [0.504, 0.004, 0.117, 0.99],
  C: [0.752, 0.502, 0.246, 0.496],
  D: [0.752, 0.002, 0.246, 0.496],
};
class Geo {
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.c = [];
    this.i = [];
    this.q = [];
  }
  tube(a, b, r0, r1, seg = 6, vs = 1, shade = 1) {
    const id = 2.5 + Math.random() * 0.5,
      d = b.clone().sub(a),
      L = d.length();
    d.normalize();
    const s = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0),
      x = new THREE.Vector3().crossVectors(d, s).normalize(),
      y = new THREE.Vector3().crossVectors(d, x),
      k = this.p.length / 3;
    for (let j = 0; j < 2; j++)
      for (let i = 0; i <= seg; i++) {
        const q = (i / seg) * 6.2832,
          c = Math.cos(q),
          e = Math.sin(q),
          r = j ? r1 : r0,
          o = j ? b : a,
          nx = x.x * c + y.x * e,
          ny = x.y * c + y.y * e,
          nz = x.z * c + y.z * e;
        this.p.push(o.x + nx * r, o.y + ny * r, o.z + nz * r);
        this.n.push(nx, ny, nz);
        this.u.push(0.006 + 0.238 * (1 - Math.abs(1 - (2 * i) / seg)), ((a.y + j * L) / 26) * vs);
        this.c.push(shade, shade, shade);
        this.q.push(id);
      }
    for (let i = 0; i < seg; i++) {
      const m = k + i,
        n = m + seg + 1;
      this.i.push(m, n, m + 1, n, n + 1, m + 1);
    }
  }
  card(o, right, up, w, h, nrm, sh, y0 = -0.5, cell = CELL.A) {
    const id = Math.random(),
      k = this.p.length / 3;
    for (const [a, b] of [
      [-0.5, 0],
      [0.5, 0],
      [0.5, 1],
      [-0.5, 1],
    ]) {
      this.p.push(o.x + right.x * a * w + up.x * (b + y0) * h, o.y + right.y * a * w + up.y * (b + y0) * h, o.z + right.z * a * w + up.z * (b + y0) * h);
      this.n.push(nrm.x, nrm.y, nrm.z);
      this.u.push(cell[0] + (a + 0.5) * cell[2], cell[1] + b * cell[3]);
      const s = typeof sh === 'function' ? sh(b) : sh;
      this.c.push(s, s, s);
      this.q.push(id);
    }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('rnd', new THREE.Float32BufferAttribute(this.q, 1));
    g.setIndex(this.i);
    return g;
  }
  blade(x, z, a, L, w, bend, sh) {
    const id = Math.random(),
      k = this.p.length / 3,
      c = Math.cos(a),
      e = Math.sin(a),
      at = (t, side) => {
        const o = bend * t * t * L,
          y = L * t * (1 - bend * 0.45 * t),
          q = w * (1 - t * 0.92) * side;
        this.p.push(x + c * o - e * q, y - 0.1, z + e * o + c * q);
        this.n.push(c * 0.35, 0.9, e * 0.35);
        this.u.push(side * 0.5 + 0.5, t);
        const v = sh * (0.48 + t * 0.46);
        this.c.push(v, v, v * (1 - t * 0.12));
        this.q.push(id);
      };
    for (const t of [0, 0.4, 0.75]) {
      at(t, -0.5);
      at(t, 0.5);
    }
    at(1, 0);
    this.i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4, k + 3, k + 5, k + 4, k + 4, k + 5, k + 6);
  }
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function growTree(seed, kind, lod = 0) {
  // about 26 m tall, wood and leaves in one shape. lod: 0 close, 1 middle distance, 2 far off
  const r = mulberry(seed),
    wood = new Geo(),
    leaf = wood,
    cell = CELL[seed % 2 ? 'A' : 'B'],
    H_ = 26,
    bare = kind === 'bare',
    tips = [];
  if (kind === 'pine') {
    wood.tube(V3(0, -1, 0), V3(0, H_ * 0.5, 0), 1.05, 0.62, 8);
    wood.tube(V3(0, H_ * 0.5, 0), V3(0, H_, 0), 0.62, 0.06, 6);
    for (let y = 4; y < H_ - 0.5; y += [1.05, 1.9, 4.4][lod]) {
      const u = y / H_,
        L = (1 - u) * 8.6 + 1.1,
        n = Math.round([6 - u * 2, 5 - u * 2, 3][lod]),
        wide = [0.78, 1.15, 2][lod],
        t0 = r() * 6;
      for (let i = 0; i < n; i++) {
        const a = t0 + (i / n) * 6.283 + (r() - 0.5) * 0.4,
          q = L * (0.8 + r() * 0.35),
          dn = -0.24 - (1 - u) * 0.22 + r() * 0.12,
          d = V3(Math.cos(a), dn, Math.sin(a)).normalize(),
          side = V3(-Math.sin(a), 0, Math.cos(a));
        leaf.card(
          V3(0, y, 0),
          side,
          d,
          q * wide,
          q,
          V3(Math.cos(a) * 0.55, 0.8, Math.sin(a) * 0.55).normalize(),
          b => (0.38 + b * 0.62) * (0.72 + u * 0.3),
          0,
          CELL.pine,
        );
      }
    }
    return wood.build();
  }
  let at = V3(0, -1.2, 0),
    dir = V3(0, 1, 0),
    rad = 1.35;
  wood.tube(V3(0, -1.2, 0), V3(0, 1.2, 0), 2.1, 1.35, 9);
  at = V3(0, 1.2, 0);
  const lim = (o, d, L, R0, lvl) => {
    let p = o.clone(),
      v = d.clone(),
      q = R0;
    const n = lod > 1 && !lvl ? 4 : lvl > 1 && !bare ? 2 : lvl ? 3 : 7;
    for (let i = 0; i < n; i++) {
      v.x += (r() - 0.5) * (lvl ? 0.42 : 0.17);
      v.z += (r() - 0.5) * (lvl ? 0.42 : 0.17);
      v.y += lvl ? 0.1 : 0.05;
      v.normalize();
      const e = p.clone().addScaledVector(v, L / n),
        q1 = q * (lvl ? 0.68 : 0.8);
      if (!lod || (lvl < 2 && lod < 2) || !lvl || (bare && lvl < 2)) wood.tube(p, e, q, q1, lod > 1 ? 3 : lvl > 1 ? 3 : lvl ? [5, 3][lod] : [9, 6][lod]);
      if (!lvl && i > (lod > 1 ? 0 : 1)) {
        const k = i > 4 || lod > 1 ? 3 : 2;
        for (let j = 0; j < k; j++) {
          const a = r() * 6.283,
            up_ = 0.35 + r() * 0.5;
          lim(e, V3(Math.cos(a), up_, Math.sin(a)).normalize(), L * (0.46 - i * 0.035) * (0.8 + r() * 0.4), q1 * 0.52, 1);
        }
      } else if (lvl === 1 && i > 0) {
        for (let j = 0; j < 2; j++) {
          const a = r() * 6.283;
          lim(
            e,
            v
              .clone()
              .multiplyScalar(0.9)
              .add(V3(Math.cos(a) * 0.85, 0.25, Math.sin(a) * 0.85))
              .normalize(),
            L * 0.46,
            q1 * 0.55,
            2,
          );
        }
      } else if (lvl === 2 && bare && i === 1 && !lod) {
        for (let j = 0; j < 2; j++) {
          const a = r() * 6.283,
            w = e.clone().addScaledVector(
              v
                .clone()
                .add(V3(Math.cos(a), 0.3, Math.sin(a)))
                .normalize(),
              L * 0.7,
            );
          wood.tube(e, w, q1 * 0.6, 0.03, 3);
        }
      }
      if (lvl) tips.push(e.clone());
      p = e;
      q = q1;
    }
  };
  lim(at, dir, H_ * 0.8, rad, 0);
  if (bare) return wood.build();
  const mid = V3(0, H_ * 0.62, 0);
  for (let i = tips.length - 1; i > 0; i--) {
    const j = (r() * (i + 1)) | 0;
    [tips[i], tips[j]] = [tips[j], tips[i]];
  }
  const far = tips.filter(t => t.y > 6.5).slice(0, [300, 105, 17][lod]);
  for (const t of far) {
    const o = t.clone().sub(mid),
      n = o.clone().normalize(),
      yaw = r() * 6.283,
      tilt = (r() < 0.5 ? -1 : 1) * (0.35 + r() * 1.05),
      right = V3(Math.cos(yaw), 0, Math.sin(yaw)),
      up_ = V3(-Math.sin(yaw) * Math.sin(tilt), Math.cos(tilt), Math.cos(yaw) * Math.sin(tilt)),
      s = (2.9 + r() * 1.9) * [1, 1.6, 3.1][lod],
      out = clamp(Math.hypot(o.x / 9.5, o.y / 9.5, o.z / 9.5), 0, 1);
    n.y = n.y * 0.7 + 0.55;
    n.normalize();
    leaf.card(
      t.clone().add(V3(r() - 0.5, r() - 0.5, r() - 0.5)),
      right,
      up_,
      s,
      s,
      n,
      (0.3 + out * 0.5 + clamp(o.y / 18, -0.14, 0.34)) * (0.72 + r() * 0.56),
      -0.5,
      lod > 1 ? CELL.C : cell,
    );
  }
  return wood.build();
}
const tuftGeo = (n, R_, h, w, seed) => {
  const g = new Geo(),
    r = mulberry(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283,
      q = Math.sqrt(r()) * R_;
    g.blade(Math.cos(a) * q, Math.sin(a) * q, a + (r() - 0.5) * 1.4, h * (0.55 + r() * 0.6), w * (0.7 + r() * 0.6), 0.25 + r() * 0.75, 0.8 + r() * 0.4);
  }
  return g.build();
};
const bushGeo = seed => {
  const g = new Geo(),
    r = mulberry(seed);
  for (let i = 0; i < 30; i++) {
    const a = r() * 6.283,
      q = Math.sqrt(r()) * 2.6,
      y = 0.7 + r() * 3 * (1 - q / 4),
      yaw = r() * 6.28,
      o = V3(Math.cos(a) * q, y, Math.sin(a) * q),
      n = V3(o.x, y + 1, o.z).normalize();
    g.card(
      o,
      V3(Math.cos(yaw), 0, Math.sin(yaw)),
      V3((r() - 0.5) * 0.9, 1, (r() - 0.5) * 0.9).normalize(),
      2.7,
      2.7,
      n,
      0.4 + y / 5 + r() * 0.15,
      -0.5,
      CELL.B,
    );
  }
  return g.build();
};
const rockGeo = seed => {
  const g = new THREE.IcosahedronGeometry(1, 3),
    p = g.attributes.position,
    r = mulberry(seed),
    C = Array.from({ length: 9 }, () => [V3(r() - 0.5, r() - 0.3, r() - 0.5).normalize(), 0.62 + r() * 0.3]);
  for (let i = 0; i < p.count; i++) {
    const v = V3(p.getX(i), p.getY(i), p.getZ(i));
    for (const [n, d] of C) {
      const e = v.dot(n) - d;
      if (e > 0) v.addScaledVector(n, -e * 0.92);
    }
    const q = 1 + (vn(v.x * 3 + seed, v.y * 3 + v.z * 2) - 0.5) * 0.16;
    p.setXYZ(i, v.x * q, v.y * q * 0.8, v.z * q);
  }
  g.setAttribute('rnd', new THREE.Float32BufferAttribute(new Float32Array(p.count).fill(0.7), 1));
  g.computeVertexNormals();
  return g;
};

function plantPicture() {
  // one picture for every plant: bark, two kinds of leaf spray, hemlock, and a thick clump for far trees
  const w = 2048,
    h = 1024,
    out = new Uint8Array(w * h * 4),
    put = (d, sw, sh, x, y, k = 1) => {
      for (let j = 0; j < sh * k; j++)
        for (let i = 0; i < sw * k; i++) {
          const a = (((j / k) | 0) * sw + ((i / k) | 0)) * 4,
            b = ((y + j) * w + x + i) * 4;
          for (let q = 0; q < 4; q++) out[b + q] = d[a + q];
        }
    };
  const bk = RL.skins.bark,
    bd = bk.getContext('2d').getImageData(0, 0, 256, 512).data;
  for (let i = 3; i < bd.length; i += 4) bd[i] = 255;
  put(bd, 256, 512, 0, 0, 2);
  const A = sprayTex(4),
    B = sprayTex(31),
    N = needleTex();
  put(A.d, 512, 512, 512, 512);
  put(B.d, 512, 512, 512, 0);
  for (let j = 1023; j >= 0; j--)
    for (let i = 0; i < 256; i++) {
      const a = ((j >> 1) * 256 + i) * 4,
        b = (j * w + 1024 + i) * 4;
      for (let q = 0; q < 4; q++) out[b + q] = N.d[a + q];
    }
  const clump = seed =>
    cutTex(512, 512, c => {
      const r = mulberry(seed);
      for (let i = 0; i < 900; i++) {
        const q = i / 900,
          a = r() * 6.28,
          d = Math.sqrt(r()) * (200 + 34 * Math.sin(a * 5 + seed)),
          x = 256 + Math.cos(a) * d,
          y = 256 + Math.sin(a) * d,
          L = 20 + r() * 18;
        c.save();
        c.translate(x, y);
        c.rotate(r() * 6.28);
        leafPath(c, L, L * 0.3, i % 2);
        c.fillStyle = hsl(34 + (r() - 0.5) * 26, 16, 28 + q * 30 + r() * 24);
        c.fill();
        c.restore();
      }
    });
  put(clump(3).d, 512, 512, 1536, 512);
  put(clump(8).d, 512, 512, 1536, 0);
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 2;
  t.needsUpdate = true;
  return t;
}
const TINT = [
  ['#a3805a', '#8f6a4a', '#a88c5c', '#84583f', '#8f8454', '#7a7c50'],
  ['#8d8a58', '#727a4c', '#a39259', '#94704a', '#66704a', '#7c5a40'],
].map(L => L.map(c => new THREE.Color(c)));
const SPECIES = [
  [11, 'leaf'],
  [30, 'leaf'],
  [47, 'leaf'],
  [63, 'bare'],
  [5, 'pine'],
];
// The trees made in Blender have more kinds: maple, oak, beech, poplar, nearly bare, hemlock
const MADE = ['maple', 'oak', 'beech', 'poplar', 'bare', 'hemlock'],
  MIX = [1, 0, 3, 1, 2, 0, 1, 3, 2, 1],
  MADE_TINT = [
    [
      [1.05, 1, 0.95],
      [1.02, 0.78, 0.74],
      [1.02, 1.12, 0.88],
      [0.92, 0.86, 0.8],
    ],
    [
      [1, 1, 1],
      [0.9, 0.88, 0.85],
      [0.92, 1.02, 0.86],
      [1.1, 1.02, 0.92],
    ],
    [
      [1, 1, 1],
      [0.92, 1, 0.86],
      [1.06, 0.96, 0.86],
    ],
    [
      [1, 1, 1],
      [0.9, 1, 0.86],
      [1.08, 1.02, 0.94],
    ],
    [[1, 1, 1]],
    [
      [1, 1, 1],
      [0.86, 0.92, 0.9],
      [1.08, 1.06, 0.92],
    ],
  ];
const kindOf = (x, y, t, con) => {
  const v = clamp(nSml(x, y) * 0.5 + t * 0.5, 0, 0.99);
  if (LAND.made) return con ? 5 : v > 0.8 ? 4 : MIX[((t * 90) | 0) % 10];
  return con ? 4 : v > 0.76 ? 3 : ((t * 90) | 0) % 3;
};
const madeTint = (col, k, x, y, t) => {
  const L = MADE_TINT[k];
  return col.fromArray(L[((nSml(x, y) * 0.5 + ((t * 7.3) % 1) * 0.5) * L.length) | 0]).multiplyScalar(0.9 + t * 0.2);
};
const treeTint = (col, k, x, y, t) =>
  LAND.made
    ? madeTint(col, k, x, y, t)
    : k === 4
      ? col.set('#56664c').multiplyScalar(0.85 + t * 0.4)
      : k === 3
        ? col.setScalar(1)
        : col.copy(TINT[k % 2][clamp(((nSml(x, y) * 0.55 + t * 0.45) * 6) | 0, 0, 5)]).multiplyScalar(0.84 + t * 0.25);
const treeSize = (h, s, k) => ((h + s * 1.4) * (k === (LAND.made ? 5 : 4) ? 1.1 : 1.02)) / 26;

const ball = g => {
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 14, 0), CH * 0.71 + 62);
  return g;
};
// Swaps the drawn woods for the ones made in Blender, once those have arrived. Every tree and bush stays where it is
function madeWoods() {
  const { J, body } = openModel(MODEL_DATA.trees),
    { at, size, type } = J.pics[0],
    im = new Image(),
    G_ = {};
  delete MODEL_DATA.trees;
  J.nodes.forEach(q => q.mesh != null && (G_[q.name] = madeGeo(unpackMesh(J.meshes[q.mesh], body), J.meshes[q.mesh].n, q.name)));
  im.onload = () => {
    // colour is the left half of the picture, and how much of each point the leaves cover is the right half
    const n = im.height,
      half = x =>
        cvs(n, n, c => c.drawImage(im, -x, 0))
          .getContext('2d')
          .getImageData(0, 0, n, n).data,
      out = new Uint8Array(half(0).buffer),
      cover = half(n);
    for (let i = 0; i < out.length; i += 4) out[i + 3] = cover[i];
    const t = new THREE.DataTexture(out, n, n, THREE.RGBAFormat);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 2;
    t.needsUpdate = true;
    const leaf = { map: t, alphaTest: 0.42 };
    RL.mat.tree = plant(leaf, 'made', { high: n, fill: 0.1, crisp: 0.8 });
    RL.mat.far = plant(leaf, 'made', { far: 1, high: n, fill: 0.1, crisp: 0.8 });
    LAND.depth.map = LAND.farDepth.map = t;
    LAND.geo.trees = MADE.map(k => [0, 1, 2].map(l => G_[k + l]));
    LAND.geo.bush = [G_.rhodo, G_.brush];
    LAND.made = true;
    farWoods();
    LAND.key = ''; // plant again
    ren.shadowMap.needsUpdate = true;
  };
  im.src = URL.createObjectURL(new Blob([body.slice(at, at + size)], { type }));
}
function madeGeo(p, n, name) {
  // the shade inside the crown, and a number for each spray so that they open up one at a time in front of your people
  const g = new THREE.BufferGeometry(),
    P_ = p.POSITION,
    ix = p.index,
    leafy = i => p.TEXCOORD_0[i * 2] > 65535 * 0.31,
    lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9],
    col = new Float32Array(n * 3),
    rnd = new Float32Array(n),
    r = mulberry(n),
    con = name.startsWith('hemlock'),
    low = name === 'rhodo' || name === 'brush';
  for (let i = 0; i < n; i++)
    if (leafy(i))
      for (let c = 0; c < 3; c++) {
        lo[c] = Math.min(lo[c], P_[i * 3 + c]);
        hi[c] = Math.max(hi[c], P_[i * 3 + c]);
      }
  const shade = i => {
    const [x, y, z] = [0, 1, 2].map(c => P_[i * 3 + c]),
      u = (y - lo[1]) / (hi[1] - lo[1]);
    if (con) return (0.5 + 0.62 * Math.min(1, Math.hypot(x, z) / (hi[0] * (1.08 - u)))) * (0.85 + u * 0.25);
    if (low) return 0.5 + u * 0.65;
    const e = [x, y, z].map((v, c) => (2 * (v - (lo[c] + hi[c]) / 2)) / (hi[c] - lo[c]));
    return 0.42 + 0.55 * Math.min(1, Math.hypot(...e)) + 0.22 * e[1];
  };
  let id = 0,
    wood = 0,
    k = 0;
  for (let t = 0; t < ix.length; t += 3) {
    const leaf = leafy(ix[t]);
    if (leaf && k++ % 2 === 0) id = r();
    if (!leaf && t % 24 === 0) wood = 2.5 + r() * 0.5;
    for (let c = 0; c < 3; c++) {
      const i = ix[t + c],
        s = leaf ? shade(i) * (0.68 + id * 0.56) : P_[i * 3 + 1] > lo[1] + 2 ? 0.72 : 1;
      col.fill(s, i * 3, i * 3 + 3);
      rnd[i] = leaf ? id : wood;
    }
  }
  g.setAttribute('position', new THREE.BufferAttribute(P_, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(p.NORMAL, 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(p.TEXCOORD_0, 2, true));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('rnd', new THREE.BufferAttribute(rnd, 1));
  g.setIndex(new THREE.BufferAttribute(ix, 1));
  return ball(g);
}

function initLand() {
  GR.rN.value = noiseTex();
  GR.rA.value = groundTex('leaves');
  GR.rB.value = groundTex('dirt');
  GR.rC.value = groundTex('grasses');
  GR.rM.value = groundMask(2000);
  const pic = plantPicture(),
    leaf = { map: pic, alphaTest: 0.42 };
  Object.assign(RL.mat, {
    tree: plant(leaf, 'tree'),
    far: plant(leaf, 'tree', { far: 1 }),
    grass: plant({}, 'grass', { sway: '.05' }),
    rock: lit(new THREE.MeshLambertMaterial({ map: texOf(RL.skins.rock, [2, 2]), color: '#99958a' }), 'rock'),
  });
  LAND.farDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: pic, alphaTest: 0.42, side: THREE.DoubleSide });
  LAND.farDepth.onBeforeCompile = s => {
    s.uniforms.uHole = RL.peek.uHole;
    s.uniforms.uGrow = RL.peek.uGrow;
    s.vertexShader =
      'uniform vec3 uHole; uniform float uGrow;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed *= (1. - step(distance((modelMatrix * instanceMatrix[3]).xz, uHole.xy), uHole.z)) * uGrow;',
      );
  };
  LAND.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: pic, alphaTest: 0.42, side: THREE.DoubleSide });
  LAND.geo = {
    trees: SPECIES.map(([s, k]) => [0, 1, 2].map(l => ball(growTree(s, k, l)))),
    tall: [ball(tuftGeo(34, 1.6, 4.5, 0.32, 3)), ball(tuftGeo(12, 1.7, 4.5, 0.7, 4))],
    low: [ball(tuftGeo(18, 1.5, 2.1, 0.24, 7)), ball(tuftGeo(6, 1.6, 2.1, 0.5, 8))],
    bush: [ball(bushGeo(3))],
    rock: [ball(rockGeo(2)), ball(rockGeo(9))],
  };
  LAND.grp = new THREE.Group();
  LAND.farGrp = new THREE.Group();
  scene.add(LAND.grp, LAND.farGrp);
  farWoods();
}
function farWoods() {
  // every big tree in the valley as a simple shape, in blocks of a kilometre
  for (const m of [...LAND.farGrp.children]) {
    LAND.farGrp.remove(m);
    m.dispose();
  }
  const T = trees(),
    S = 1000,
    by = new Map(),
    o = new THREE.Object3D(),
    col = new THREE.Color();
  for (const [L, con] of [
    [T.hard, 0],
    [T.con, 1],
  ])
    for (const q of L) {
      const k = kindOf(q[0], q[2], q[3], con),
        id = ((q[0] / S) | 0) + ',' + ((q[2] / S) | 0) + ',' + k;
      if (!by.has(id)) by.set(id, []);
      by.get(id).push(q);
    }
  for (const [id, L] of by) {
    L.sort((a, b) => ((a[3] * 97) % 1) - ((b[3] * 97) % 1)); // in no order, so that leaving out the last ones thins the woods evenly
    const [i, j, k] = id.split(',').map(Number),
      g = new THREE.BufferGeometry(),
      src = LAND.geo.trees[k][2];
    for (const a in src.attributes) g.setAttribute(a, src.attributes[a]);
    g.setIndex(src.index);
    let lo = 1e9,
      hi = 0;
    for (const q of L) {
      const h = hAt(q[0], q[2]);
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3((i + 0.5) * S, (lo + hi) / 2 + 20, (j + 0.5) * S), Math.hypot(S * 0.71, (hi - lo) / 2 + 60));
    const m = new THREE.InstancedMesh(g, RL.mat.far, L.length);
    m.frustumCulled = true; // three.js r128 draws every instanced mesh, in view or not, unless told
    L.forEach((q, n) => {
      const z = treeSize(20 + q[3] * 6, 9 + q[4] * 4, k);
      o.position.set(q[0], hAt(q[0], q[2]), q[2]);
      o.scale.set(z, z, z);
      o.rotation.set(0, q[3] * 37, 0);
      o.updateMatrix();
      m.setMatrixAt(n, o.matrix);
      m.setColorAt(n, treeTint(col, k, q[0], q[2], q[3]).multiplyScalar(0.9));
    });
    m.customDepthMaterial = LAND.farDepth;
    m.castShadow = m.receiveShadow = true;
    m.userData.at = [(i + 0.5) * S, (j + 0.5) * S];
    LAND.farGrp.add(m);
  }
}
function plantSquare(i, j) {
  // the same plants every time for the same square
  const x0 = i * CH,
    y0 = j * CH,
    cx = x0 + CH / 2,
    cy = y0 + CH / 2,
    base = hAt(cx, cy),
    g = new THREE.Group(),
    o = new THREE.Object3D(),
    col = new THREE.Color(),
    c = G.camp;
  g.position.set(cx, base, cy);
  const sq = { g, i, j, x: cx, y: cy, h: base, trees: [], tall: null, low: null, more: [], lod: -1, gl: -1 };
  const inst = (geo, mat, L, f, cast) => {
    if (!L.length) return null;
    const m = new THREE.InstancedMesh(geo, mat, L.length);
    L.forEach((s, n) => {
      o.rotation.set(0, 0, 0);
      f(s);
      o.position.x -= cx;
      o.position.y -= base;
      o.position.z -= cy;
      o.updateMatrix();
      m.setMatrixAt(n, o.matrix);
      m.setColorAt(n, col);
    });
    m.frustumCulled = true;
    m.castShadow = cast;
    m.receiveShadow = true;
    if (cast && mat === RL.mat.tree) m.customDepthMaterial = LAND.depth;
    g.add(m);
    return m;
  };
  const bins = LAND.geo.trees.map(() => []);
  for (const s of stemCell(i, j)) bins[kindOf(s[0], s[1], s[5], s[6])].push(s);
  bins.forEach((L, k) => {
    const m = inst(
      LAND.geo.trees[k][2],
      RL.mat.tree,
      L,
      ([x, y, , h, s, t]) => {
        const q = treeSize(h, s, k);
        o.position.set(x, hAt(x, y), y);
        o.scale.set(q * (0.92 + t * 0.25), q, q * (0.92 + t * 0.25));
        o.rotation.set((t - 0.5) * 0.08, t * 37, 0);
        treeTint(col, k, x, y, t);
      },
      true,
    );
    if (m) sq.trees.push([m, k]);
  });
  const { tall, low, bush, rk } = plantsIn(i, j);
  const at = s => {
      o.position.set(s[0], hAt(s[0], s[1]) - 0.15, s[1]);
      o.scale.setScalar(s[2]);
      o.rotation.y = s[3] * 6.28;
    },
    dry = s => vn(s[0] * 0.03 + 40, s[1] * 0.03) + (s[3] - 0.5) * 0.5;
  sq.tall = inst(
    LAND.geo.tall[0],
    RL.mat.grass,
    tall,
    s => {
      at(s);
      col.set(dry(s) > 0.5 ? '#9a8562' : '#74774c').multiplyScalar(0.85 + s[3] * 0.3);
    },
    false,
  );
  sq.low = inst(
    LAND.geo.low[0],
    RL.mat.grass,
    low,
    s => {
      at(s);
      col.set(dry(s) > 0.55 ? '#8f7b57' : '#666f41').multiplyScalar(0.85 + s[3] * 0.3);
    },
    false,
  );
  sq.small = [
    ...(sq.bush = LAND.geo.bush.map((g_, n) =>
      inst(
        g_,
        RL.mat.tree,
        LAND.made ? bush.filter(s => s[3] < 0.55 === !n) : bush,
        s => {
          at(s);
          if (LAND.made) col.setScalar(0.9 + ((s[3] * 9) % 1) * 0.25);
          else col.set(s[3] < 0.55 ? '#66734a' : '#95683f').multiplyScalar(1 + s[3] * 0.2);
        },
        true,
      ),
    )),
    ...rk.map((L, n) =>
      inst(
        LAND.geo.rock[n],
        RL.mat.rock,
        L,
        s => {
          at(s);
          o.scale.set(s[2] * 1.3, s[2], s[2] * 1.1);
          o.rotation.set(s[3], s[3] * 9, 0);
          col.setScalar(0.8 + s[3] * 0.3);
        },
        true,
      ),
    ),
  ];
  LAND.grp.add(g);
  return sq;
}
const dropSquare = (k, s) => {
  LAND.grp.remove(s.g);
  for (const m of s.g.children) m.dispose();
  LAND.squares.delete(k);
};
function landUpdate(cam, L) {
  if (STAGE) {
    // the trees there stand still, so they grow everywhere
    RL.peek.uHole.value.set(HOME.x, HOME.y, 1e5);
    RL.peek.uGrow.value = 1;
    return;
  }
  // in a scope or binoculars things far off are drawn as well as if they were that much closer
  const near = L ? clamp(V.sF / FIELD.fov, 0.3, 1) : 1,
    lean = L ? 90 + (1 - near) * 260 : 0,
    c = L ? { x: clamp(V.fx3 + Math.sin(V.fyaw) * lean, 0, W), y: clamp(V.fy3 - Math.cos(V.fyaw) * lean, 0, W) } : { x: V.tx, y: V.ty },
    want = L ? 320 + (1 - near) * 260 : V.D < 900 ? clamp(V.D * 0.75, 350, 600) : 0,
    key = Math.round(G.camp.x) + ',' + Math.round(G.camp.y) + ',' + G.seed,
    P_ = cam.position;
  if (key !== LAND.key) {
    LAND.key = key;
    stemReset();
    for (const [k, s] of [...LAND.squares]) dropSquare(k, s);
  }
  LAND.grp.visible = want > 0;
  RL.peek.uGrow.value = L ? 1 : clamp(1 + (V.D - 1400) / 2600, 1, 2);
  if (!want) {
    for (const m of LAND.farGrp.children) m.visible = true;
    RL.peek.uHole.value.z = 0;
    return;
  }
  const reach = L ? scene.fog.far + 400 : 1e9;
  for (const m of LAND.farGrp.children) {
    const d = Math.hypot(m.userData.at[0] - c.x, m.userData.at[1] - c.y);
    m.visible = d < reach && d + 707 > want;
    m.castShadow = !L;
    m.count = Math.ceil(m.instanceMatrix.count * (!L || near < 1 || d < 1500 ? 1 : d < 2600 ? 0.6 : 0.4)); // on the skyline fewer will do
  }
  const gap = (i, j) => Math.hypot(Math.max(0, Math.abs((i + 0.5) * CH - c.x) - CH / 2), Math.max(0, Math.abs((j + 0.5) * CH - c.y) - CH / 2)),
    miss = [],
    n = W / CH;
  for (let j = Math.max(0, ((c.y - want) / CH) | 0); j <= Math.min(n - 1, ((c.y + want) / CH) | 0); j++)
    for (let i = Math.max(0, ((c.x - want) / CH) | 0); i <= Math.min(n - 1, ((c.x + want) / CH) | 0); i++) {
      const d = gap(i, j);
      if (d < want && !LAND.squares.has(i + ',' + j)) miss.push([d, i, j]);
    }
  miss.sort((a, b) => a[0] - b[0]);
  const t0 = performance.now();
  let k = 0;
  for (; k < miss.length; k++) {
    if (k && !window.__still && miss[k][0] > (L ? 130 : 0) && performance.now() - t0 > 3) break;
    LAND.squares.set(miss[k][1] + ',' + miss[k][2], plantSquare(miss[k][1], miss[k][2]));
  }
  RL.peek.uHole.value.set(c.x, c.y, k < miss.length ? Math.max(1, miss[k][0]) : want);
  const Q = gfx(),
    gr = (L ? 190 : V.D < 650 ? 420 : 0) * Q.grass;
  for (const [id, s] of LAND.squares) {
    const far = gap(s.i, s.j);
    if (far > want + 260) {
      dropSquare(id, s);
      continue;
    }
    s.g.visible = far < want;
    const d = Math.hypot(s.x - P_.x, s.h - P_.y, s.y - P_.z) * near,
      lod = d < (L ? 130 : 175) ? 0 : d < (L ? 290 : 420) ? 1 : 2;
    if (lod !== s.lod) {
      s.lod = lod;
      for (const [m, sp] of s.trees) {
        m.geometry = LAND.geo.trees[sp][lod];
        m.castShadow = lod < 2 || !L;
      }
      for (const m of s.small) if (m) m.castShadow = !lod;
    }
    const gl = d < 170 ? 0 : 1;
    if (gl !== s.gl) {
      s.gl = gl;
      if (s.tall) s.tall.geometry = LAND.geo.tall[gl];
      if (s.low) s.low.geometry = LAND.geo.low[gl];
    }
    if (s.tall) s.tall.visible = far < gr * 1.6;
    if (s.low) s.low.visible = far < gr;
    for (const m of s.bush) if (m) m.visible = lod < 2;
  }
}
