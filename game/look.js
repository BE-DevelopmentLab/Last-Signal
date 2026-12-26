// How things are lit and drawn: shared materials, the picture's last steps (corner shade, clean edges, film colour)
// and the graphics level, which steps down by itself on a slow machine.
const RL = {
  mat: {},
  fire: [],
  last: 0,
  n: 0,
  peek: {
    uWho2: { value: new THREE.Vector3() },
    uPk: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
    uCam: { value: new THREE.Vector3() },
    uWind: { value: 0 },
    uHole: { value: new THREE.Vector3() },
    uGrow: { value: 1 },
  },
};
// scale: share of the screen's pixels. ao: corner shade. shadow: size of the shadow picture. thin: how much simpler trees are in their shadows. grass: how far it grows, as a share. far: how far off land and woods are drawn on foot, as a share
const LEVELS = [
  { scale: 1, dpr: 1.5, ao: true, shadow: 2048, thin: 1, grass: 1, far: 1 },
  { scale: 1, dpr: 1, ao: true, shadow: 2048, thin: 1, grass: 1, far: 1 },
  { scale: 0.85, dpr: 1, ao: false, shadow: 1536, thin: 1, grass: 0.8, far: 0.85 },
  { scale: 0.7, dpr: 1, ao: false, shadow: 1024, thin: 2, grass: 0.6, far: 0.65 },
  { scale: 0.55, dpr: 1, ao: false, shadow: 1024, thin: 2, grass: 0.45, far: 0.5 },
];
const GFX = { mode: 'auto', level: 1, ms: 16, wait: 90 };
try {
  const g = JSON.parse(localStorage.getItem('last-signal-graphics') || '{}');
  if (['auto', 'smooth', 'best'].includes(g.mode)) GFX.mode = g.mode;
  if (g.level >= 0 && g.level < LEVELS.length) GFX.level = g.level | 0;
} catch (e) {
  /* storage may be off */
}
const gfxLevel = () => (GFX.mode === 'best' ? 0 : GFX.mode === 'smooth' ? Math.max(3, GFX.level) : GFX.level),
  gfx = () => LEVELS[gfxLevel()];
const gfxSave = () => {
  try {
    localStorage.setItem('last-signal-graphics', JSON.stringify({ mode: GFX.mode, level: GFX.level }));
  } catch (e) {
    /* fine */
  }
};
function gfxNext() {
  const M = ['auto', 'smooth', 'best'];
  GFX.mode = M[(M.indexOf(GFX.mode) + 1) % 3];
  if (GFX.mode === 'auto') GFX.level = 1;
  GFX.wait = 90;
  gfxSave();
  gfxLabel();
  toast(
    {
      auto: 'Graphics: automatic. The picture gets a little softer if your computer falls behind.',
      smooth: 'Graphics: smooth. Softer picture, less work.',
      best: 'Graphics: best. Full detail at any cost.',
    }[GFX.mode],
    3500,
  );
}
function gfxLabel() {
  const b = $('bGfx');
  if (b) b.textContent = 'Graphics: ' + GFX.mode;
}
function gfxWatch(ms) {
  // aims for about 45 frames a second or better
  if (GFX.mode !== 'auto' || ms > 400) return;
  GFX.ms = lerp(GFX.ms, ms, 0.06);
  if (GFX.wait-- > 0) return;
  if (GFX.ms > 23 && GFX.level < LEVELS.length - 1) {
    GFX.level++;
    GFX.wait = 90;
    GFX.ms = 16;
    gfxSave();
  }
}

// ---- Materials ----
// Trees and brush open up between the view and whoever you lead, a whole spray at a time
const PEEKH = 'uniform vec3 uCam, uWho2; uniform vec3 uPk[6]; varying vec3 vBase; varying float vRnd;\n';
const PEEKF = `if (uWho2.z > 0.) { vec2 f = gl_FragCoord.xy; float front = dot(vBase.xz - uWho2.xy, normalize(uCam.xz - uWho2.xy)), k = 9., rn = vRnd > 1.5 ? vRnd - 2. : vRnd; for (int i = 0; i < 6; i++) if (uPk[i].z > 0. && (i > 0 || front > .5)) k = min(k, distance(f, uPk[i].xy) / uPk[i].z); float full = distance(uCam, vec3(uWho2.x, vBase.y, uWho2.y)); if ((front > .5 && distance(uCam, vBase + vec3(0., clamp(uCam.y - vBase.y, 4., 34.), 0.)) < full * .42 + 16.) || smoothstep(.6, 1.2, k) < .02 + rn * .96) discard; }\n`;
const std = (o, key) => lit(new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, ...o }), 'std' + key);
// Plants are lit the same on both sides and use a cheap shadow. far: 0 stands inside the planted circle, 1 only outside it
function plant(o, key, { far = 0, sway = '.012', high = 1024, fill = 0.3, crisp = 0 } = {}) {
  const m = lit(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true, ...o }), 'plant' + key + far, {
    uniforms: RL.peek,
    head: 'attribute float rnd; varying float vRnd; varying vec3 vBase; uniform float uWind, uGrow; uniform vec3 uHole;\n',
    fhead: PEEKH,
    vert: `#include <begin_vertex>\nvRnd = rnd; vBase = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz; float inHole = step(distance(vBase.xz, uHole.xy), uHole.z); transformed *= ${far ? '(1. - inHole) * uGrow' : 'inHole'}; { float s = sin(uWind * 1.4 + vBase.x * .06 + vBase.z * .04 + position.y * .2) * ${sway} * max(position.y, 0.) * step(rnd, 1.5); transformed.x += s; transformed.z += s * .6; }`,
    frag:
      (o.map ? `vec2 tw = fwidth(vUv) * vec2(2048., ${high}.); if (vRnd < 1.5) diffuseColor.a *= 1. + ${fill} * max(0., log2(max(tw.x, tw.y)));\n` : '') +
      (far ? '' : PEEKF),
  });
  const f = m.onBeforeCompile;
  m.onBeforeCompile = s => {
    f(s);
    s.vertexShader = s.vertexShader.replace(
      '#include <color_vertex>',
      'vColor = color;\n#ifdef USE_INSTANCING_COLOR\nvColor *= mix(instanceColor, vec3(.82), step(1.5, rnd));\n#endif',
    );
    s.fragmentShader = '#undef SHADOWMAP_TYPE_PCF_SOFT\n' + s.fragmentShader.replaceAll('( gl_FrontFacing )', '( true )');
    if (crisp) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `diffuseColor *= texture2D(map, vUv, -${crisp.toFixed(1)});`);
  };
  return m;
}

// ---- The camera's last steps: shade in corners, clean edges, film colour ----
const QUAD_V = 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
function initLook() {
  thinShadows();
  RL.rt = new THREE.WebGLRenderTarget(8, 8, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  RL.rt.depthTexture = new THREE.DepthTexture(8, 8, THREE.UnsignedIntType);
  RL.ao = new THREE.WebGLRenderTarget(8, 8, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const U = (RL.U = {
      t: { value: RL.rt.texture },
      d: { value: RL.rt.depthTexture },
      ao: { value: RL.ao.texture },
      px: { value: new THREE.Vector2() },
      nf: { value: new THREE.Vector2() },
      tn: { value: new THREE.Vector2() },
      day: { value: 1 },
      aoR: { value: 3 },
      aoOn: { value: 1 },
      haze: { value: new THREE.Vector2(1e5, 2e5) },
      white: { value: 0 }, // how much snow lies: on it the faint stripes that corner shade leaves on flat ground would show
    }),
    LIN = 'uniform vec2 nf; float lin(float z) { return nf.x * nf.y / (nf.y - z * (nf.y - nf.x)); }\n';
  const pass = f => {
    const s = new THREE.Scene(),
      m = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({ uniforms: U, vertexShader: QUAD_V, fragmentShader: LIN + f, depthTest: false, depthWrite: false }),
      );
    m.frustumCulled = false;
    s.add(m);
    return s;
  };
  RL.aoPass = pass(
    `uniform sampler2D d; uniform vec2 tn, px; uniform float aoR; varying vec2 v; vec3 pos(vec2 u) { float z = lin(texture2D(d, u).x); return vec3((u * 2. - 1.) * tn * z, -z); } void main() { vec3 p = pos(v); if (-p.z > nf.y * .9) { gl_FragColor = vec4(1.); return; } vec3 n = normalize(cross(dFdx(p), dFdy(p))); float r = aoR / (-p.z * tn.y) * .5, a0 = mod(mod(floor(gl_FragCoord.x), 4.) * 5. + mod(floor(gl_FragCoord.y), 4.) * 7. + floor(mod(gl_FragCoord.y, 4.) * .5) * 2., 16.) * .3927, s = 0.; for (int i = 0; i < 9; i++) { float k = (float(i) + .5) / 9., a = a0 + float(i) * 2.4; vec2 o = vec2(cos(a) * tn.y / tn.x, sin(a)) * r * sqrt(k); vec3 q = pos(v + o) - p; float l = length(q); s += max(0., dot(q / (l + .001), n) - .12) * smoothstep(aoR * 2., aoR * .4, l); } gl_FragColor = vec4(vec3(clamp(1. - s / 9. * 2.1, 0., 1.)), 1.); }`,
  );
  RL.outPass =
    pass(`uniform sampler2D t, d, ao; uniform vec2 px; uniform vec2 haze; uniform float day, aoOn, white; varying vec2 v; float lum(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
    vec3 clean(vec2 u) { vec3 c = texture2D(t, u).rgb; float m = lum(c), a = lum(texture2D(t, u + px * vec2(-1., -1.)).rgb), b = lum(texture2D(t, u + px * vec2(1., -1.)).rgb), e = lum(texture2D(t, u + px * vec2(-1., 1.)).rgb), f = lum(texture2D(t, u + px).rgb), lo = min(m, min(min(a, b), min(e, f))), hi = max(m, max(max(a, b), max(e, f))); if (hi - lo < .05) return c; vec2 g = vec2(-((a + b) - (e + f)), (a + e) - (b + f)); g = clamp(g / (min(abs(g.x), abs(g.y)) + .02), -5., 5.) * px; vec3 q = .5 * (texture2D(t, u + g * -.166).rgb + texture2D(t, u + g * .166).rgb), w = q * .5 + .25 * (texture2D(t, u - g * .5).rgb + texture2D(t, u + g * .5).rgb); float l = lum(w); return l < lo || l > hi ? q : w; }
    void main() { float z = lin(texture2D(d, v).x), o = 0.; if (aoOn > 0.) { for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) o += texture2D(ao, v + (vec2(float(i), float(j)) - 1.5) * px * 2.).x; o = mix(o / 16., 1., smoothstep(haze.x, haze.y, z)); } else o = 1.; o = min(1., o + .14 * white); vec3 c = clean(v);
    c *= mix(1., o, .85) * mix(vec3(.94, .97, 1.05), vec3(1.), o); c = max(c, 0.) * mix(1.12, 1.24, day); c = (c * (2.2 * c + .1)) / (c * (1.9 * c + .62) + .13); float l = lum(c); c = mix(vec3(l), c, .92); c += (1. - l) * (1. - l) * vec3(.004, .009, .016); c *= mix(vec3(.94, .98, 1.08), vec3(1.03, 1., .95), smoothstep(.1, .7, l) * day); vec2 q = v - .5; c *= 1. - dot(q, q) * .42; gl_FragColor = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9, 78.2))) * 43758.) - .5) * .012, 1.); }`);
}
// Trees use a simpler shape for their shadows than for themselves
function thinShadows() {
  const all = ren.shadowMap.render;
  ren.shadowMap.render = (lights, s, cam) => {
    const thin = UI.field && ren.shadowMap.needsUpdate ? gfx().thin : 0,
      put = n => {
        for (const q of LAND.squares.values()) for (const [m, sp] of q.trees) m.geometry = LAND.geo.trees[sp][Math.min(2, q.lod + n)];
      };
    if (thin) put(thin);
    all.call(ren.shadowMap, lights, s, cam);
    if (thin) put(0);
  };
}
// The sky, seen on foot: pale at the skyline, with thin clouds, a glow round the sun, and stars at night
function skyDome() {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        low: { value: new THREE.Color() },
        sunAt_: { value: new THREE.Vector3() },
        lightness: { value: 1 },
        clock: { value: 0 },
        gray: { value: 0 },
        plain: { value: 0 },
      },
      vertexShader: 'varying vec3 dir; void main() { dir = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 50., 1.); }',
      fragmentShader: `uniform vec3 low, sunAt_; uniform float lightness, clock, gray, plain; varying vec3 dir;
        float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
        void main() { vec3 d = normalize(dir); float up = max(d.y, 0.); vec3 c = mix(low, mix(vec3(.02, .03, .07), vec3(.17, .33, .60), lightness), pow(smoothstep(0., .62, up), .6));
          vec2 p = d.xz / (up + .16) * 1.3 + clock * .003; float f = n(p) * .5 + n(p * 2.1 + 3.) * .27 + n(p * 4.3 + 7.) * .15 + n(p * 9.1) * .08;
          float cl = smoothstep(.5 - gray * .5, .8 - gray * .35, f) * smoothstep(.015, .2, up); c = mix(c, mix(vec3(.05, .06, .09), vec3(.80, .79, .77), lightness), cl * .62);
          float s = max(dot(d, normalize(sunAt_)), 0.); c += lightness * vec3(1., .82, .55) * (pow(s, 24.) * .16 + pow(s, 900.) * 1.2) * (1. - cl * .6);
          vec2 g = floor(d.xz / (up + .3) * 190.); c += (1. - lightness) * (1. - cl) * step(.9972, h(g)) * h(g + 5.) * smoothstep(.02, .25, up) * .8;
          c = mix(c, low * mix(1., .72 + f * .5, smoothstep(.03, .5, up) * (1. - plain)), max(gray * .85, plain));
          gl_FragColor = vec4(c, 1.); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -10;
  scene.add(m);
  return m;
}
const pcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function renderScene(cam, L) {
  // one frame. L is the person you lead, or null on the commander map
  const c = G.camp,
    Q = gfx(),
    now = performance.now() / 1000,
    P_ = RL.peek,
    day_ = daylight();
  homeOnly(true);
  gfxWatch((now - RL.last) * 1000);
  RL.last = now;
  RL.n++;
  campUpdate(c);
  if (!F.range) landUpdate(cam, L);
  GR.uCamp.value.set(c.x, c.y);
  P_.uCam.value.copy(cam.position);
  P_.uWind.value = GR.uClock.value = now;
  RL.signs.visible = !!UI.field && !STAGE;
  hideStock(G.teams.find(t => dist(t, PLACE.LOOKOUT) < 25));
  if (RL.mat.lamp) RL.mat.lamp.color.set('#a05a1c').multiplyScalar(1 - day_);
  if (RL.mat.glow) RL.mat.glow.color.setRGB(0.08, 0.07, 0.06).lerp(new THREE.Color('#e8a85a'), 1 - day_);
  RL.fire.forEach((o, i) => {
    const k = 0.7 + 0.5 * Math.abs(Math.sin(now * (5 + i) + i * 2));
    o.scale.set(0.8 + k * 0.3, k, 0.8 + k * 0.3);
    o.position.y = 0.7 + k * 1.2;
  });
  const dpr = Math.min(devicePixelRatio || 1, Q.dpr) * Q.scale,
    w = Math.max(8, Math.round(V.W * dpr)),
    h = Math.max(8, Math.round(V.H * dpr));
  if (L) {
    const k = h / V.H,
      z = V.near < 5 ? 0 : clamp(pxAt(L) * 9, 40, 300) * k,
      a = proj(L.x, L.y, 5);
    for (let i = 1; i < 6; i++) P_.uPk.value[i].z = 0;
    P_.uPk.value[0].set(a.x * k, h - a.y * k, z);
    P_.uWho2.value.set(L.x, L.y, z);
  } else P_.uWho2.value.z = 0;
  sun.color.lerp(new THREE.Color('#ffe3bd'), day_ * 0.5);
  amb.color.lerp(new THREE.Color('#c9d6e2'), day_ * 0.6);
  amb.groundColor.set('#5a5044');
  sun.intensity *= lerp(1, 1.18, day_);
  amb.intensity *= lerp(1, 1.05, day_);
  const haze = lerp(0, 0.7, day_);
  scene.fog.color.lerp(new THREE.Color('#b9b8ad'), haze);
  scene.background.copy(scene.fog.color);
  RL.sky = RL.sky || skyDome();
  RL.sky.visible = !!L;
  if (L) {
    const u = RL.sky.material.uniforms;
    u.low.value.copy(scene.fog.color);
    u.sunAt_.value.copy(sunDir || sun.position);
    u.lightness.value = day_;
    u.clock.value = now;
  }
  if (L && day_ > 0.4) {
    scene.fog.near = 120;
    scene.fog.far = 4600 * Q.far;
  }
  skyDraw(cam, L);
  sun.shadow.normalBias = 0.4;
  if (!L && V.D < 2600) {
    const d = V.v.copy(sun.position).normalize(),
      y = hAt(V.tx, V.ty),
      r = clamp(V.D * 0.75, 260, 1500),
      s = sun.shadow.camera;
    d.y *= 0.62;
    d.normalize();
    sun.target.position.set(V.tx, y, V.ty);
    sun.position.set(V.tx + d.x * 1700, y + d.y * 1700, V.ty + d.z * 1700);
    sun.target.updateMatrixWorld();
    sun.castShadow = true;
    sun.shadow.normalBias = 2.6;
    if (Math.abs(s.right - r) > 25) {
      s.left = s.bottom = -r;
      s.right = s.top = r;
      s.near = 1;
      s.far = 3400;
      s.updateProjectionMatrix();
    }
  } else if (!L) {
    sun.castShadow = false;
    sun.target.position.set(0, 0, 0);
    sun.target.updateMatrixWorld();
  }
  if (sun.shadow.mapSize.x !== Q.shadow) {
    sun.shadow.mapSize.set(Q.shadow, Q.shadow);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
  }
  ren.shadowMap.autoUpdate = false;
  // on foot shadows are drawn every frame: skipping some makes frames take turns being quick and slow, and people's shadows trail behind them
  if (L || window.__still || !sun.shadow.map || RL.n % 4 === 0) ren.shadowMap.needsUpdate = true;
  if (RL.rt.width !== w || RL.rt.height !== h) {
    RL.rt.setSize(w, h);
    RL.ao.setSize(w >> 1, h >> 1);
  }
  const U = RL.U;
  U.px.value.set(1 / w, 1 / h);
  U.nf.value.set(cam.near, cam.far);
  U.tn.value.set(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect, Math.tan((cam.fov * Math.PI) / 360));
  U.day.value = day_;
  U.aoR.value = L ? 4.5 : 9;
  const ao = Q.ao && (L || V.D < 1500);
  U.aoOn.value = ao ? 1 : 0;
  if (F.range) rangeHide();
  ren.setRenderTarget(RL.rt);
  ren.render(scene, cam);
  if (ao) {
    ren.setRenderTarget(RL.ao);
    ren.render(RL.aoPass, pcam);
  }
  ren.setRenderTarget(null);
  ren.render(RL.outPass, pcam);
}
