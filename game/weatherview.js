// How the weather looks: rain, the fog that lies in the valley, a gray sky and lightning. Rules are in weather.js, sounds in hear.js.
// It only watches: like watch.js it never changes the game and never calls R(). ?weather=rain (or storm, fog, cloudy, clear, cold) in the address holds one kind.
WX.force = (location.search.match(/[?&]weather=(\w+)/) || [])[1] || window.__sky || null; // __sky: set by the tests, where every day is fair
const DROPS = {
  most: 6000, // drops drawn at once, all in one go by the graphics card. Fewer on the lower graphics levels
  box: [120, 74], // the space round the camera that they fill on foot, across and up, in map metres
  fall: 46, // metres a second, in map metres
  flash: [18, 60], // seconds between two flashes in the worst of it
  murk: { foot: 300, clear: 60 }, // on foot: how far off things are gone in thick fog, and how close it begins
  sea: 72, // corners along each side of the sheet of fog that lies in the valley
};
const wetU = {
  wetEye: { value: new THREE.Vector3() },
  wetBox: { value: new THREE.Vector3(130, 80, 130) },
  wetFell: { value: new THREE.Vector3() },
  wetLean: { value: new THREE.Vector3() },
  wetThick: { value: 0.05 },
  wetTone: { value: new THREE.Vector4() },
  wetRoom: { value: new THREE.Vector4() },
  wetTurn: { value: new THREE.Vector4() },
  seaTop: { value: 0 },
  seaTone: { value: new THREE.Vector4() },
  seaClock: { value: 0 },
};
const SKYV = { rain: null, sea: null, s: 0, flash: 0, next: 20, struck: null, dim: 0 };
function wetStart() {
  const g = new THREE.InstancedBufferGeometry(),
    at = new Float32Array(DROPS.most * 3),
    r = mulberry(11);
  for (let i = 0; i < at.length; i++) at[i] = r();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('drop', new THREE.InstancedBufferAttribute(at, 3));
  SKYV.rain = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: wetU,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      // every drop keeps its place in a box that goes along with the camera, and comes in again at the top
      vertexShader: `attribute vec3 drop; uniform vec3 wetEye, wetBox, wetFell, wetLean; uniform float wetThick; uniform vec4 wetRoom, wetTurn; varying float vFade, vAlong;
        void main() { vec3 p = mod(drop * wetBox + wetFell - wetEye, wetBox) - wetBox * .5 + wetEye;
          float own = fract(drop.x * 71. + drop.z * 37.); vec3 q = p - wetLean * position.y * (.6 + own * .8);
          vec3 side = normalize(cross(wetLean, p - cameraPosition)); float far = distance(p, cameraPosition);
          q += side * position.x * max(wetThick, far * .0006);
          vFade = smoothstep(wetBox.x * .5, wetBox.x * .3, far) * smoothstep(wetBox.x * .05, wetBox.x * .17, far) * (.5 + own * .5); vAlong = position.y;
          vec2 u = p.xz - wetRoom.xy; u = vec2(u.x * wetTurn.x - u.y * wetTurn.y, u.x * wetTurn.y + u.y * wetTurn.x);
          if (wetTurn.w > 0. && abs(u.x) < wetRoom.z && abs(u.y) < wetRoom.w) vFade = 0.;
          gl_Position = vFade > 0. ? projectionMatrix * viewMatrix * vec4(q, 1.) : vec4(2., 2., 2., 1.); }`,
      fragmentShader: `uniform vec4 wetTone; varying float vFade, vAlong; void main() { gl_FragColor = vec4(wetTone.rgb, wetTone.a * vFade * (1. - vAlong * .7)); }`,
    }),
  );
  SKYV.rain.frustumCulled = false;
  SKYV.rain.renderOrder = 8;
  // the fog in the valley, seen from above: one sheet, thin where the ground comes up through it
  const n = DROPS.sea,
    s = new THREE.PlaneGeometry(W, W, n, n).rotateX(-Math.PI / 2).translate(W / 2, 0, W / 2),
    P_ = s.attributes.position,
    low = new Float32Array(P_.count);
  for (let i = 0; i < P_.count; i++) low[i] = hAt(clamp(P_.getX(i), 0, W - 1), clamp(P_.getZ(i), 0, W - 1));
  s.setAttribute('low', new THREE.BufferAttribute(low, 1));
  SKYV.sea = new THREE.Mesh(
    s,
    new THREE.ShaderMaterial({
      uniforms: wetU,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `attribute float low; uniform float seaTop; varying float vDeep; varying vec2 vAt; varying float vFar;
        void main() { vDeep = seaTop - low; vAt = position.xz; vec4 m = viewMatrix * vec4(position.x, seaTop, position.z, 1.); vFar = -m.z; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `uniform vec4 seaTone; uniform float seaClock; varying float vDeep, vFar; varying vec2 vAt;
        float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
        void main() { vec2 p = vAt * .004 + seaClock * vec2(.012, .005); float k = n(p) * .6 + n(p * 2.7) * .4;
          float a = smoothstep(-6., 95., vDeep) * mix(.55, 1., k) * smoothstep(20., 160., vFar); gl_FragColor = vec4(seaTone.rgb * mix(.93, 1.05, k), a * seaTone.a); }`,
    }),
  );
  SKYV.sea.frustumCulled = false;
  SKYV.sea.renderOrder = 7;
  scene.add(SKYV.rain, SKYV.sea);
}
const wetC = new THREE.Color();
// Called for every picture, once the light and the haze of the day are set. L is whoever you lead, or null on the map
function skyDraw(cam, L) {
  if (!SKYV.rain) wetStart();
  const w = weather(),
    now = performance.now() / 1000,
    dt = clamp(now - SKYV.s, 0, 0.1),
    day_ = daylight(),
    foot = !!L,
    fog = foot ? fogAt(L) : 0,
    dull = clamp((w.cloud - 0.25) / 0.75, 0, 1);
  SKYV.s = now;
  // ---- Light: clouds take the sun and spread what is left, so shadows fade ----
  sun.intensity *= 1 - 0.9 * Math.max(dull, fog * 0.9);
  amb.intensity *= 1 + (0.3 * dull + 0.25 * fog - 0.12 * w.rain - 0.1 * w.wet) * (day_ > 0.3 ? 1 : -0.6);
  const gray = Math.max(dull * 0.8, fog),
    tone = wetC.set('#8f979c').lerp(new THREE.Color('#aeb3b3'), fog * (1 - w.rain));
  tone.lerp(new THREE.Color('#0b0f18'), 1 - day_);
  scene.fog.color.lerp(tone, gray * (day_ > 0.05 ? 1 : 0.6));
  // ---- Haze ----
  if (foot) {
    const murk = Math.max(fog, 0.42 * w.rain);
    if (murk > 0.01) {
      // the first of it already takes the far hills
      const k = 1 - (1 - murk) ** 2.2,
        q = fog > 0.42 * w.rain ? 1 : 2.6;
      scene.fog.far = Math.min(scene.fog.far, Math.exp(lerp(Math.log(scene.fog.far), Math.log(DROPS.murk.foot * q), Math.min(1, k * (q > 1 ? 1.6 : 1)))));
      scene.fog.near = Math.min(scene.fog.near, lerp(scene.fog.near, DROPS.murk.clear * q, k), scene.fog.far * 0.3);
    }
  } else if (w.rain) {
    scene.fog.near = lerp(scene.fog.near, V.D * 0.5, w.rain);
    scene.fog.far = lerp(scene.fog.far, V.D * 3.4 + 2500, Math.min(1, w.rain * 1.5));
  }
  // ---- Lightning: once, softly, and the thunder after it ----
  if (w.rain > 0.72 && !window.__still) {
    SKYV.next -= dt;
    if (SKYV.next < 0) {
      SKYV.next = lerp(...DROPS.flash, Math.random());
      SKYV.flash = 1;
      SKYV.struck = { wait: 0.8 + Math.random() * 4 };
    }
  }
  if (SKYV.flash > 0) {
    amb.intensity *= 1 + SKYV.flash * 1.1;
    scene.fog.color.lerp(wetC.set('#cfd8e6'), SKYV.flash * 0.35);
    SKYV.flash = Math.max(0, SKYV.flash - dt * 3);
  }
  scene.background.copy(scene.fog.color);
  RL.U.haze.value.set(scene.fog.near, scene.fog.far);
  if (RL.sky && foot) {
    const u = RL.sky.material.uniforms;
    u.low.value.copy(scene.fog.color);
    u.gray.value = Math.max(dull, fog);
    u.plain.value = fog;
  }
  // ---- Rain ----
  const on = w.rain > 0.02;
  SKYV.rain.visible = on;
  if (on) {
    const k = foot ? 1 : clamp(V.D / 260, 1, 9), // on the map the drops are as large as they have to be to be seen
      lean = wetU.wetLean.value.set(-0.1 - 0.3 * w.wind, 1, -0.04 - 0.12 * w.wind);
    SKYV.rain.geometry.instanceCount = Math.round(DROPS.most * clamp(0.25 + w.rain, 0, 1) * (foot ? 1 : 0.55) * [1, 1, 0.8, 0.6, 0.45][gfxLevel()]);
    wetU.wetBox.value.set(DROPS.box[0] * k, DROPS.box[1] * k, DROPS.box[0] * k);
    const f = wetU.wetFell.value,
      v = DROPS.fall * k * dt;
    // kept small: numbers that grow all day would make the drops jump
    f.set((f.x - lean.x * v) % wetU.wetBox.value.x, (f.y - v) % wetU.wetBox.value.y, (f.z - lean.z * v) % wetU.wetBox.value.z);
    lean.multiplyScalar(2.6 * k);
    // looking through a scope or on the map the box is filled where the camera looks
    cam
      .getWorldDirection(wetU.wetEye.value)
      .multiplyScalar(foot ? 34 : 60 * k)
      .add(cam.position);
    wetU.wetThick.value = 0.018 * k;
    const c = lerp(0.16, 0.86, day_);
    wetU.wetTone.value.set(c, c * 1.02, c * 1.05, lerp(0.16, 0.34, w.rain) * (foot ? 1 : 0.6) * lerp(0.7, 1, day_));
    const h = foot && !STAGE && houseAt(L),
      b = h && h.b;
    wetU.wetTurn.value.set(b ? Math.cos(b.r) : 1, b ? Math.sin(b.r) : 0, 0, b ? 1 : 0);
    if (b) wetU.wetRoom.value.set(b.x, b.y, b.w + 1, b.d + 1);
  }
  // ---- Fog in the valley ----
  const over = w.fog * (foot ? 1 - fog : 1);
  SKYV.sea.visible = over > 0.02 && !STAGE && !(F.range && foot);
  if (SKYV.sea.visible) {
    wetU.seaTop.value = w.top;
    wetU.seaClock.value = now;
    const c = wetC.set('#c4c8c8').lerp(new THREE.Color('#232a38'), 1 - day_);
    wetU.seaTone.value.set(c.r, c.g, c.b, over * (foot ? 0.95 : 0.5)); // on the map the ground still has to be read
  }
  // smoke and flashes fade into the same haze
  if (FX.mesh) {
    FX.mesh.material.uniforms.fxFog.value.copy(scene.fog.color);
    FX.mesh.material.uniforms.fxFar.value.set(scene.fog.near, scene.fog.far);
  }
}
