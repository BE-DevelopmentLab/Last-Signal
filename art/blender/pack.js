// Puts the light models into game/models-data.js, so that the game still opens from a file with nothing to load. node art/blender/pack.js <folder>
const fs = require('fs'),
  path = require('path'),
  from = process.argv[2],
  NAMES = [
    'pickup',
    'pickupkept',
    'pickupjunk',
    'sedan',
    'sedankept',
    'sedanjunk',
    'truckkept',
    'truckhit',
    'ruth',
    'dean',
    'eli',
    'nora',
    'jude',
    'sam',
    'foe',
    'un',
    'police',
    'gear',
    'volrifle',
    'volshotgun',
    'volpistol',
    'volnone',
    'volnone2',
  ];
// Stores each number in as few bytes as it needs. Positions become steps between the smallest and largest, which models.js turns back into metres
function tight(file) {
  const b = fs.readFileSync(file),
    n = b.readUInt32LE(12),
    J = JSON.parse(b.subarray(20, 20 + n)),
    bin = 28 + n,
    out = [],
    views = [];
  let at = 0;
  const add = u => {
      views.push({ buffer: 0, byteOffset: at, byteLength: u.length });
      const pad = -u.length & 3;
      out.push(u, Buffer.alloc(pad));
      at += u.length + pad;
      return views.length - 1;
    },
    bytes = t => Buffer.from(t.buffer, t.byteOffset, t.byteLength),
    use = {};
  for (const m of J.meshes) for (const [k, i] of Object.entries(m.primitives[0].attributes)) use[i] = k;
  for (const im of J.images) {
    const v = J.bufferViews[im.bufferView];
    im.bufferView = add(b.subarray(bin + v.byteOffset, bin + v.byteOffset + v.byteLength));
  }
  J.accessors.forEach((a, i) => {
    const v = J.bufferViews[a.bufferView],
      size = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType],
      k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type],
      s = bin + (v.byteOffset || 0) + (a.byteOffset || 0),
      raw = b.subarray(s, s + a.count * k * size),
      f = a.componentType === 5126 ? new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)) : null;
    let t = raw;
    if (use[i] === 'POSITION') {
      t = bytes(Uint16Array.from(f, (x, q) => Math.round(((x - a.min[q % 3]) / (a.max[q % 3] - a.min[q % 3] || 1)) * 65535)));
      a.componentType = 5123;
    } else if (use[i] === 'NORMAL') {
      const o = new Int8Array(a.count * 4);
      for (let q = 0; q < a.count; q++) for (let c = 0; c < 3; c++) o[q * 4 + c] = Math.round(f[q * 3 + c] * 127);
      t = bytes(o);
      Object.assign(a, { componentType: 5120, type: 'VEC4', normalized: true });
    } else if (use[i] === 'TEXCOORD_0') {
      t = bytes(Uint16Array.from(f, x => Math.round(Math.min(1, Math.max(0, x)) * 65535)));
      Object.assign(a, { componentType: 5123, normalized: true });
    } else if (use[i] === 'WEIGHTS_0') {
      const o = new Uint8Array(f.length);
      for (let q = 0; q < f.length; q += 4) {
        let big = 0,
          sum = 0;
        for (let c = 0; c < 4; c++) {
          sum += o[q + c] = Math.round(f[q + c] * 255);
          if (f[q + c] > f[q + big]) big = c;
        }
        o[q + big] += 255 - sum; // always exactly one in all
      }
      t = bytes(o);
      Object.assign(a, { componentType: 5121, normalized: true });
    }
    delete a.byteOffset;
    a.bufferView = add(t);
  });
  J.bufferViews = views;
  J.buffers = [{ byteLength: at }];
  let j = Buffer.from(JSON.stringify(J));
  j = Buffer.concat([j, Buffer.alloc(-j.length & 3, 32)]);
  const h = Buffer.alloc(28);
  h.write('glTF', 0);
  h.writeUInt32LE(2, 4);
  h.writeUInt32LE(28 + j.length + at, 8);
  h.writeUInt32LE(j.length, 12);
  h.write('JSON', 16);
  const body = Buffer.alloc(8);
  body.writeUInt32LE(at, 0);
  body.write('BIN\0', 4);
  return Buffer.concat([h.subarray(0, 20), j, body, ...out]);
}
const L = NAMES.map(n => `  ${n}: '${tight(path.join(from, n + '_game.glb')).toString('base64')}',`);
fs.writeFileSync(
  path.join(__dirname, '../../game/models-data.js'),
  `// Made by art/blender/pack.js from the Blender models. Do not edit by hand.\nconst MODEL_DATA = {\n${L.join('\n')}\n};\n`,
);
