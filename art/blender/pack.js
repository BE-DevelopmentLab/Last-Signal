// Puts the light models into game/models-data.js (people), game/models-cars.js, game/models-buildings.js, game/models-trees.js, game/models-scout.js and game/models-family.js (the six in the gear they find) and game/models-fleet.js and game/models-animals.js (fetched once the title is up),
// so that the game still opens from a file with nothing to build. node art/blender/pack.js <folder>
// To change or add a few and leave the rest: node art/blender/pack.js <folder> rachel ranch
const fs = require('fs'),
  path = require('path'),
  zlib = require('zlib'),
  from = process.argv[2],
  CARS = ['pickup', 'pickupkept', 'pickupjunk', 'sedan', 'sedankept', 'sedanjunk', 'truckkept', 'truckhit', 'f150kept'],
  FLEET = ['bus', 'van', 'semi', 'boxtrailer', 'tractor', 'atvkept', 'untruckkept', 'apckept'], // these keep only their colour, as buildings do
  only = process.argv.slice(3),
  BUILDINGS = [
    'ranch',
    'colonial',
    'cape',
    'farmA',
    'farmAboarded',
    'farmB',
    'farmBboarded',
    'trailer',
    'trailerboarded',
    'school',
    'store',
    'pumps',
    'church',
    'cemetery',
    'tobacco',
    'redbarn',
    'silo',
    'sawmill',
    'hamshack',
    'hammast',
    'shelter',
    'post',
    'clinic',
    'garage',
    'station',
    'cabin',
    'cabinburned',
    'firetower',
    'weigh',
    'overlook',
    'repeaterbox',
    'cache',
    'hidantenna',
    'cellar',
    'notices',
    'rations',
    'banner',
    'ledge',
    'tarp',
    'bedroll',
    'fieldpack',
    'waterjug',
    'tin',
    'sparebattery',
    'glasses',
    'listenpost',
    'guardtower',
    'barrier',
    'bags',
    'nest',
    'wire',
    'gate',
    'booth',
    'tent',
    'floodlight',
    'genset',
    'drums',
    'lightpole',
    'mast',
    'woodpile',
    'proptank',
    'mailbox',
    'haybale',
    'laundry',
    'picket',
    'fencepost',
    'powerpole',
    'footbridge',
    'rockA',
    'rockB',
    'logs',
    'lumber',
    'crate',
    'sandbarrel',
    'cone',
  ].filter(n => only.length || fs.existsSync(path.join(from, n + '_game.glb'))),
  PEOPLE = ['emily', 'brad', 'derek', 'amanda', 'jake', 'rachel', 'foe', 'un', 'police', 'gear', 'volrifle', 'volshotgun', 'volpistol', 'volnone', 'volnone2'];
// Stores each shape as steps from one corner to the next, in the order the triangles use them, because small steps compress well.
// Positions keep 14 bits, places on the picture 13, facings and bone weights 8. `unpackMesh` in models.js is the way back
function tight(file, plain) {
  const b = fs.readFileSync(file),
    n = b.readUInt32LE(12),
    J = JSON.parse(b.subarray(20, 20 + n)),
    bin = 28 + n,
    mt = J.materials[0],
    pic = q => {
      if (!q) return undefined;
      const x = J.textures[q.index];
      return ((x.extensions || {}).EXT_texture_webp || x).source;
    },
    out = [];
  let at = 0;
  const add = u => {
      out.push(u);
      at += u.length;
      return at - u.length;
    },
    read = i => {
      const a = J.accessors[i],
        v = J.bufferViews[a.bufferView],
        T = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType],
        k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type],
        s = b.byteOffset + bin + (v.byteOffset || 0) + (a.byteOffset || 0);
      return { t: new T(b.buffer.slice(s, s + a.count * k * T.BYTES_PER_ELEMENT)), k, a };
    },
    // low bytes, then high bytes if there are any. Small steps either way become small numbers
    steps = (L, wide) => {
      const lo = Buffer.alloc(L.length),
        hi = Buffer.alloc(wide ? L.length : 0);
      L.forEach((x, i) => {
        const d = wide ? (x << 16) >> 16 : (x << 24) >> 24,
          z = (d << 1) ^ (d >> 31);
        lo[i] = z & 255;
        if (wide) hi[i] = (z >> 8) & 255;
      });
      add(lo);
      add(hi);
    };
  const pics = (plain ? [J.images[pic(mt.pbrMetallicRoughness.baseColorTexture)]] : J.images).map(im => {
    const v = J.bufferViews[im.bufferView],
      s = bin + (v.byteOffset || 0);
    return { type: im.mimeType, at: add(b.subarray(s, s + v.byteLength)), size: v.byteLength };
  });
  const meshes = J.meshes.map(m => {
    const p = m.primitives[0],
      ix = read(p.indices).t,
      place = new Map(),
      M = { at, tris: ix.length, parts: {} };
    let top = 0;
    const L = Array.from(ix, i => {
      if (!place.has(i)) place.set(i, place.size);
      const r = place.get(i),
        d = top - r;
      if (!d) top++;
      return d;
    });
    if (place.size > 65535) throw new Error(`${file}: too many corners`);
    const order = [...place.keys()];
    M.n = order.length;
    for (const x of [0, 8]) add(Buffer.from(L.map(d => (d >> x) & 255))); // never below zero, so no sign is needed
    for (const [name, i] of Object.entries(p.attributes)) {
      const { t, k, a } = read(i),
        top = { POSITION: 16383, TEXCOORD_0: 8191, NORMAL: 127, WEIGHTS_0: 255 }[name],
        flat = { POSITION: 0, NORMAL: 0, TEXCOORD_0: 0, JOINTS_0: 0, WEIGHTS_0: 0 };
      if (!(name in flat)) continue;
      let q = t;
      if (name === 'POSITION') {
        M.min = a.min;
        M.max = a.max;
        q = Array.from(t, (x, j) => Math.round(((x - a.min[j % 3]) / (a.max[j % 3] - a.min[j % 3] || 1)) * top));
      } else if (name === 'TEXCOORD_0') q = Array.from(t, x => Math.round(Math.min(1, Math.max(0, x)) * top));
      else if (name === 'NORMAL') q = Array.from(t, x => Math.round(x * top));
      else if (name === 'WEIGHTS_0') {
        q = Array.from(t, x => Math.round(x * top));
        for (let j = 0; j < q.length; j += 4) {
          let big = 0;
          for (let c = 1; c < 4; c++) if (t[j + c] > t[j + big]) big = c;
          q[j + big] += 255 - q[j] - q[j + 1] - q[j + 2] - q[j + 3]; // always exactly one in all
        }
      }
      M.parts[name] = k;
      for (let c = 0; c < k; c++) {
        let last = 0;
        steps(
          order.map(o => {
            const d = q[o * k + c] - last;
            last = q[o * k + c];
            return d;
          }),
          name === 'POSITION' || name === 'TEXCOORD_0',
        );
      }
    }
    return M;
  });
  const skins = (J.skins || []).map(s => ({ joints: s.joints, back: Array.from(read(s.inverseBindMatrices).t) })),
    head = Buffer.from(
      JSON.stringify({
        meshes,
        skins,
        pics,
        color: plain ? 0 : pic(mt.pbrMetallicRoughness.baseColorTexture),
        dents: plain ? undefined : pic(mt.normalTexture),
        shine: plain ? undefined : pic(mt.pbrMetallicRoughness.metallicRoughnessTexture),
        nodes: J.nodes.map(({ name, mesh, skin, translation, rotation, scale, children }) => ({ name, mesh, skin, translation, rotation, scale, children })),
        scene: J.scenes[0].nodes,
        lit: fs.existsSync(file.replace('_game.glb', '_lit.json')) ? JSON.parse(fs.readFileSync(file.replace('_game.glb', '_lit.json'))) : undefined,
      }),
    ),
    size = Buffer.alloc(4);
  size.writeUInt32LE(head.length);
  const all = Buffer.concat([size, head, ...out]);
  return `'${all.length} ${zlib.deflateRawSync(all, { level: 9 }).toString('base64')}'`;
}
const write = (file, names, open, close, plain) => {
  const to = path.join(__dirname, '../../game', file),
    line = n => `  ${n}: ${tight(path.join(from, n + '_game.glb'), plain)},`;
  if (only.length) {
    const L = fs.readFileSync(to, 'utf8').split('\n');
    for (const n of names.filter(q => only.includes(q))) {
      const i = L.findIndex(l => l.startsWith(`  ${n}: `));
      if (i < 0) L.splice(L.lastIndexOf(close), 0, line(n));
      else L[i] = line(n);
    }
    fs.writeFileSync(to, L.join('\n'));
    return;
  }
  fs.writeFileSync(to, `// Made by art/blender/pack.js from the Blender models. Do not edit by hand.\n${open}\n${names.map(line).join('\n')}\n${close}\n`);
};
write('models-data.js', PEOPLE, 'const MODEL_DATA = {', '};');
write('models-cars.js', CARS, 'Object.assign(MODEL_DATA, {', '});');
write('models-buildings.js', BUILDINGS, 'Object.assign(MODEL_DATA, {', '});');
write('models-trees.js', ['trees'], 'Object.assign(MODEL_DATA, {', '});', true);
write('models-scout.js', ['scout'], 'Object.assign(MODEL_DATA, {', '});');
write('models-family.js', ['bradwar', 'emilywar', 'jakewar', 'amandawar', 'rachelwar'], 'Object.assign(MODEL_DATA, {', '});');
write('models-fleet.js', FLEET, 'Object.assign(MODEL_DATA, {', '});', true);
write('models-animals.js', ['deer', 'farmdog', 'guarddog'], 'Object.assign(MODEL_DATA, {', '});');
