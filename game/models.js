// Models made in Blender (see art/blender). Each is one shape with one set of pictures: colour, dents, shine.
// Open the game with ?plain at the end of the address to see the code-drawn ones instead.
const MODEL_TINT = { pickup: '#cfcac0' }, // the game's sun is strong, so pale colours are held back a little
  // which of the six each trade and weapon belongs to. Volunteers and the enemy are still drawn in code
  MODEL_WHO = {
    scoutrifle: 'ruth',
    soldierar15: 'dean',
    engineershotgun: 'eli',
    medicpistol: 'nora',
    'radio operatorpistol': 'june',
    cryptographerrifle: 'sam',
  },
  MUZZLE = { ar15: 9.5, rifle: 10.6, shotgun: 9.6, pistol: 6 },
  MODELS = {},
  BLENDER = typeof MODEL_DATA !== 'undefined' && !/plain/.test(location.search);
function model(name) {
  if (MODELS[name]) return MODELS[name];
  const raw = atob(MODEL_DATA[name]),
    buf = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) buf[i] = raw.charCodeAt(i);
  const n = new DataView(buf.buffer).getUint32(12, true),
    J = JSON.parse(new TextDecoder().decode(buf.subarray(20, 20 + n))),
    bin = 28 + n;
  const read = i => {
    const a = J.accessors[i],
      v = J.bufferViews[a.bufferView],
      T = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType],
      k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type],
      at = bin + (v.byteOffset || 0) + (a.byteOffset || 0);
    return new THREE.BufferAttribute(new T(buf.buffer.slice(at, at + a.count * k * T.BYTES_PER_ELEMENT)), k, !!a.normalized);
  };
  const pic = i => {
    const im = J.images[J.textures[i].source],
      v = J.bufferViews[im.bufferView],
      t = new THREE.Texture(),
      o = new Image();
    let s = '';
    const b = buf.subarray(bin + (v.byteOffset || 0), bin + (v.byteOffset || 0) + v.byteLength);
    for (let k = 0; k < b.length; k += 8192) s += String.fromCharCode.apply(null, b.subarray(k, k + 8192));
    t.flipY = false;
    t.anisotropy = 4;
    o.onload = () => {
      t.image = o;
      t.needsUpdate = true;
    };
    o.src = `data:${im.mimeType};base64,${btoa(s)}`;
    return t;
  };
  const mt = J.materials[0],
    pb = mt.pbrMetallicRoughness,
    maps = { map: pic(pb.baseColorTexture.index), normalMap: pic(mt.normalTexture.index), roughnessMap: pic(pb.metallicRoughnessTexture.index), roughness: 1 },
    still = std({ ...maps, color: MODEL_TINT[name] || '#c6c2b8' }, 'glb'),
    bent = J.skins ? std({ ...maps, color: still.color, skinning: true }, 'glbskin') : null,
    geo = J.meshes.map(m => {
      const p = m.primitives[0],
        A = p.attributes,
        g = new THREE.BufferGeometry();
      for (const [k, q] of [
        ['position', 'POSITION'],
        ['normal', 'NORMAL'],
        ['uv', 'TEXCOORD_0'],
        ['skinIndex', 'JOINTS_0'],
        ['skinWeight', 'WEIGHTS_0'],
      ])
        if (A[q] != null) g.setAttribute(k, read(A[q]));
      g.setIndex(read(p.indices));
      return g;
    }),
    back = (J.skins || []).map(s => {
      const a = read(s.inverseBindMatrices).array;
      return s.joints.map((_, i) => new THREE.Matrix4().fromArray(a, i * 16));
    });
  // a fresh copy that shares its shape and pictures with every other
  return (MODELS[name] = () => {
    const by = {},
      N = J.nodes.map(q => {
        const joint = J.skins && J.skins.some(s => s.joints.includes(J.nodes.indexOf(q))),
          o = joint
            ? new THREE.Bone()
            : q.mesh == null
              ? new THREE.Group()
              : q.skin == null
                ? new THREE.Mesh(geo[q.mesh], still)
                : new THREE.SkinnedMesh(geo[q.mesh], bent);
        if (q.translation) o.position.fromArray(q.translation);
        if (q.rotation) o.quaternion.fromArray(q.rotation);
        if (q.scale) o.scale.fromArray(q.scale);
        if (o.isMesh) {
          o.castShadow = o.receiveShadow = true;
          o.userData.live = true;
        }
        by[q.name] = o;
        return o;
      }),
      g = new THREE.Group();
    J.nodes.forEach((q, i) => (q.children || []).forEach(c => N[i].add(N[c])));
    J.scenes[0].nodes.forEach(i => g.add(N[i]));
    J.nodes.forEach((q, i) => {
      if (q.skin != null)
        N[i].bind(
          new THREE.Skeleton(
            J.skins[q.skin].joints.map(j => N[j]),
            back[q.skin],
          ),
          new THREE.Matrix4(),
        );
    });
    return { g, by };
  });
}
function modelPerson(name, kind, weapon) {
  // hangs the skeleton on the same hips, knees and waist that the code-drawn people move by
  const { g: body, by } = model(name)(),
    g = new THREE.Group(),
    joint = (up, x, y, z) => {
      const o = new THREE.Group();
      o.position.set(x, y, z);
      up.add(o);
      return o;
    };
  body.scale.setScalar(10);
  g.add(body);
  g.updateMatrixWorld(true);
  const v = new THREE.Vector3(),
    leg = q => {
      by['thigh_' + q].getWorldPosition(v);
      const h = joint(g, v.x, v.y, v.z),
        a = v.clone();
      by['shin_' + q].getWorldPosition(v);
      h.k = joint(h, v.x - a.x, v.y - a.y, v.z - a.z);
      h.updateMatrixWorld(true);
      h.attach(by['thigh_' + q]);
      h.k.attach(by['shin_' + q]);
      return h;
    };
  g.L = leg('r');
  g.R = leg('l');
  g.top = joint(g, 0, 7.6, 0);
  g.top.updateMatrixWorld(true);
  g.top.attach(by.spine);
  if (by.rifle) g.top.attach(by.rifle);
  g.muz = MUZZLE[weapon];
  g.kind = kind + weapon;
  return g;
}
