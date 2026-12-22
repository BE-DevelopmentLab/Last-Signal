// Models made in Blender (see art/blender). Each is one shape with one set of pictures: colour, dents, shine.
// Open the game with ?plain at the end of the address to see the code-drawn ones instead.
const MODEL_TINT = { pickup: '#cfcac0' }, // the game's sun is strong, so pale colours are held back a little
  // the model for each trade. Where there are two, people take turns. Anyone not listed is drawn in code
  MODEL_WHO = {
    scout: 'ruth',
    soldier: 'dean',
    engineer: 'eli',
    medic: 'nora',
    'radio operator': 'jude',
    cryptographer: 'sam',
    foe: 'foe',
  },
  MODEL_VOL = { rifle: 'volrifle', shotgun: 'volshotgun', pistol: 'volpistol', none: ['volnone', 'volnone2'] },
  // who holds each weapon as built. Anyone else given one borrows the weapon and the grip from them
  MODEL_GUN = { ar15: 'dean', ak: 'foe', rifle: 'ruth', shotgun: 'eli', pistol: 'nora', none: 'volnone' },
  MODEL_HAS = { ruth: 'rifle', dean: 'ar15', eli: 'shotgun', nora: 'pistol', jude: 'pistol', sam: 'rifle', foe: 'ak' },
  MUZZLE = { ar15: 9.5, ak: 9.3, rifle: 10.6, shotgun: 9.6, pistol: 6, none: 0 },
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
      T = { 5120: Int8Array, 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType],
      k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type],
      at = bin + (v.byteOffset || 0) + (a.byteOffset || 0);
    let t = new T(buf.buffer.slice(at, at + a.count * k * T.BYTES_PER_ELEMENT));
    if (a.min && k === 3 && T === Uint16Array) t = Float32Array.from(t, (x, q) => a.min[q % 3] + (x / 65535) * (a.max[q % 3] - a.min[q % 3])); // see pack.js
    return new THREE.BufferAttribute(t, k, !!a.normalized);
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
      ren.initTexture(t); // hand it to the graphics card now, not when the model first comes into view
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
  const copy = () => {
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
  };
  // puts one skinned piece of this model on someone else's skeleton: all the people have the same bones
  copy.lend = (piece, by) => {
    const q = J.nodes.find(n => n.name === piece),
      s = J.skins[q.skin],
      o = new THREE.SkinnedMesh(geo[q.mesh], bent);
    o.castShadow = o.receiveShadow = true;
    o.userData.live = true;
    o.bind(
      new THREE.Skeleton(
        s.joints.map(j => by[J.nodes[j].name]),
        back[q.skin],
      ),
      new THREE.Matrix4(),
    );
    return o;
  };
  return (MODELS[name] = copy);
}
// Unpacks every model while the title is up, one at a time. A model first unpacked in play stops the picture and shows black for a moment
function warmModels(names = BLENDER ? Object.keys(MODEL_DATA) : []) {
  if (!names.length) return;
  model(names[0]);
  setTimeout(warmModels, 30, names.slice(1));
}
let turnN = 0;
const modelWho = (kind, weapon) => (!MODEL_GUN[weapon] ? null : kind === 'volunteer' ? MODEL_VOL[weapon] || 'volrifle' : MODEL_WHO[kind]);
function modelPerson(name, kind, weapon, o) {
  if (Array.isArray(name)) name = name[turnN++ % name.length];
  // hangs the skeleton on the same hips, knees and waist that the code-drawn people move by
  const { g: body, by } = model(name)(),
    g = new THREE.Group(),
    joint = (up, x, y, z) => {
      const o = new THREE.Group();
      o.position.set(x, y, z);
      up.add(o);
      return o;
    };
  if (weapon !== (MODEL_HAS[name] || name.slice(3).replace('2', ''))) {
    const from = model(MODEL_GUN[weapon])().by;
    for (const k in by) if (by[k].isBone && from[k]) by[k].quaternion.copy(from[k].quaternion);
    if (by.rifle) by.rifle.parent.remove(by.rifle);
    by.rifle = from.rifle;
    if (by.rifle) body.add(by.rifle);
  }
  if (by.vest) by.vest.visible = !!o.vest;
  else if (o.vest) body.add(model('foe').lend('vest', by));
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
  g.kind = lookKey(kind, weapon, o);
  return g;
}
