// Models made in Blender (see art/blender). Each is one shape with one set of pictures: colour, dents, shine.
// Open the game with ?plain at the end of the address to see the code-drawn ones instead.
const MODEL_TINT = { pickup: '#cfcac0', pickupkept: '#cfcac0', pickupjunk: '#cfcac0', scout: '#a39d90' }, // the game's sun is strong, so pale colours are held back a little
  // the model for each trade. Where there are two, people take turns. Anyone not listed is drawn in code
  MODEL_WHO = {
    scout: 'derek',
    'police officer': 'brad',
    mechanic: 'jake',
    medic: 'emily',
    teacher: 'rachel',
    cryptographer: 'amanda',
    foe: 'foe',
    un: 'un',
    police: 'police',
  },
  // who has each kind of helmet. Emily's gear has one with red crosses
  MODEL_HELM = { helmet: 'scout', unhelmet: 'un' },
  MODEL_VOL = { rifle: 'volrifle', shotgun: 'volshotgun', pistol: 'volpistol', none: ['volnone', 'volnone2'] },
  // whose grip goes with each weapon. The weapon comes from them too, unless it is one of MODEL_KIT, which are in the gear model
  MODEL_GUN = {
    ar15: 'brad',
    ak: 'foe',
    rifle: 'derek',
    shotgun: 'jake',
    lever: 'derek',
    pistol: 'emily',
    none: 'volnone',
    bow: 'volnone',
    m4: 'brad',
    m110: 'brad',
    rpk: 'foe',
    pkm: 'foe',
    m249: 'foe',
    svd: 'foe',
    dshk: 'emily',
    m2: 'emily',
  },
  MODEL_KIT = ['m4', 'm110', 'rpk', 'pkm', 'm249', 'svd', 'dshk', 'm2'],
  // what marks a soldier's job
  MODEL_ROLE = { radio: ['set'], gunner: ['rounds'], leader: ['band', 'maps'], medic: ['cross'] },
  MODEL_HAS = {
    emily: 'pistol',
    brad: 'ar15',
    derek: 'rifle',
    scout: 'rifle',
    bradwar: 'ar15',
    emilywar: 'pistol',
    jakewar: 'shotgun',
    amandawar: 'rifle',
    rachelwar: 'pistol',
    amanda: 'rifle',
    jake: 'shotgun',
    rachel: 'pistol',
    foe: 'ak',
    un: 'none',
    police: 'none',
  },
  MUZZLE = {
    ar15: 9.5,
    ak: 9.3,
    rifle: 10.6,
    shotgun: 9.6,
    lever: 10,
    pistol: 6,
    none: 0,
    bow: 6,
    m4: 8.7,
    m110: 10.6,
    rpk: 10.3,
    pkm: 11,
    m249: 9.9,
    svd: 11.1,
    dshk: 17.4,
    m2: 16.8,
  },
  MODELS = {},
  BLENDER = typeof MODEL_DATA !== 'undefined' && !/plain/.test(location.search);
// Undoes the compression of a packed model (the standard "deflate"), in one go so that the caller need not wait
function inflate(b, size) {
  const out = new Uint8Array(size),
    LEN = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258],
    LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0],
    DIST = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577],
    ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  let at = 0,
    o = 0,
    hold = 0,
    have = 0;
  const bits = n => {
      while (have < n) {
        hold |= b[at++] << have;
        have += 8;
      }
      const v = hold & ((1 << n) - 1);
      hold >>>= n;
      have -= n;
      return v;
    },
    // every pattern of 15 bits, straight to its symbol and length
    table = L => {
      const t = new Uint16Array(32768),
        count = new Uint16Array(16),
        next = new Uint16Array(16);
      for (const l of L) if (l) count[l]++;
      for (let i = 1, c = 0; i < 16; i++) next[i] = c = (c + (i > 1 ? count[i - 1] : 0)) << 1;
      L.forEach((l, s) => {
        if (!l) return;
        let c = next[l]++,
          r = 0;
        for (let i = 0; i < l; i++, c >>= 1) r = (r << 1) | (c & 1);
        for (; r < 32768; r += 1 << l) t[r] = (s << 4) | l;
      });
      return t;
    },
    sym = t => {
      while (have < 15) {
        hold |= (b[at++] || 0) << have; // past the end there is nothing left to read, only to look at
        have += 8;
      }
      const v = t[hold & 32767];
      hold >>>= v & 15;
      have -= v & 15;
      return v >> 4;
    };
  for (let end = 0; !end;) {
    end = bits(1);
    const kind = bits(2);
    if (!kind) {
      at -= have >> 3; // whole bytes already taken go back
      hold = have = 0;
      const n = b[at] | (b[at + 1] << 8);
      out.set(b.subarray(at + 4, at + 4 + n), o);
      at += 4 + n;
      o += n;
      continue;
    }
    let lit, dist;
    if (kind === 1) {
      lit = table(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)));
      dist = table(Array(30).fill(5));
    } else {
      const nl = bits(5) + 257,
        nd = bits(5) + 1,
        nc = bits(4) + 4,
        C = Array(19).fill(0),
        L = [];
      for (let i = 0; i < nc; i++) C[ORDER[i]] = bits(3);
      const ct = table(C);
      while (L.length < nl + nd) {
        const s = sym(ct);
        if (s < 16) L.push(s);
        else {
          const v = s === 16 ? L[L.length - 1] : 0;
          for (let k = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); k; k--) L.push(v);
        }
      }
      lit = table(L.slice(0, nl));
      dist = table(L.slice(nl));
    }
    for (let s; (s = sym(lit)) !== 256;) {
      if (s < 256) {
        out[o++] = s;
        continue;
      }
      let n = LEN[s - 257] + bits(LX[s - 257]);
      const d = sym(dist),
        back = DIST[d] + bits(d < 4 ? 0 : (d >> 1) - 1);
      for (; n; n--, o++) out[o] = out[o - back];
    }
  }
  return out;
}
// Turns the steps written by pack.js back into the lists that three.js wants
function unpackMesh(m, b) {
  let at = m.at;
  const { n, tris } = m,
    out = { index: new Uint16Array(tris) };
  for (let i = 0, top = 0; i < tris; i++) {
    const d = b[at + i] | (b[at + tris + i] << 8);
    out.index[i] = top - d;
    if (!d) top++;
  }
  at += tris * 2;
  for (const name in m.parts) {
    const k = m.parts[name],
      wide = name === 'POSITION' || name === 'TEXCOORD_0',
      pos = name === 'POSITION',
      nor = name === 'NORMAL',
      w = nor ? 4 : k, // the graphics card wants facings in fours
      t = (out[name] = new (pos ? Float32Array : wide ? Uint16Array : nor ? Int8Array : Uint8Array)(n * w));
    for (let c = 0; c < k; c++) {
      const low = pos ? m.min[c] : 0,
        size = pos ? (m.max[c] - low) / 16383 : 1;
      for (let i = 0, v = 0; i < n; i++) {
        const z = b[at + i] | (wide ? b[at + n + i] << 8 : 0);
        v += (z >> 1) ^ -(z & 1);
        if (!wide) v = nor ? (v << 24) >> 24 : v & 255;
        t[i * w + c] = pos ? low + v * size : wide ? (v * 65535) / 8191 + 0.5 : v;
      }
      at += wide ? n * 2 : n;
    }
  }
  return out;
}
function openModel(packed) {
  const cut = packed.indexOf(' '),
    raw = atob(packed.slice(cut + 1)),
    zip = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) zip[i] = raw.charCodeAt(i);
  const buf = inflate(zip, +packed.slice(0, cut)),
    n = new DataView(buf.buffer).getUint32(0, true);
  return { J: JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + n))), body: buf.subarray(4 + n) };
}
// The cloth under a ruck was painted black, since nobody saw it, and on some it is a large patch. This gives those triangles the color of the cloth beside them
function clearBack(a, keep, under, find) {
  const { position, normal, uv } = a.attributes,
    x = i => position.getX(i),
    y = i => position.getY(i),
    back = i => position.getZ(i) < -0.03 && normal.getZ(i) < 0,
    x0 = Math.min(...under.map(b => b.x0)) - 0.03,
    x1 = Math.max(...under.map(b => b.x1)) + 0.03,
    y0 = Math.min(...under.map(b => b.y0)) - 0.03,
    y1 = Math.min(1.5, Math.max(...under.map(b => b.y1)) + 0.03), // below the neck
    hid = i => back(i) && x(i) > x0 && x(i) < x1 && y(i) > y0 && y(i) < y1,
    size = new Map(),
    cloth = new Map();
  for (const i of keep) size.set(find(i), (size.get(find(i)) || 0) + 1);
  // for each piece of clothing, the middle of a triangle beside the ruck
  for (let t = 0; t < keep.length; t += 3) {
    const L = [keep[t], keep[t + 1], keep[t + 2]],
      k = find(L[0]);
    if (size.get(k) < 600 || L.some(i => hid(i) || position.getZ(i) > 0.02)) continue;
    const d = Math.min(...[x0 - 0.05, x1 + 0.05].map(q => Math.hypot(x(L[0]) - q, y(L[0]) - (y0 + y1) / 2)));
    if (!cloth.has(k) || d < cloth.get(k).d) cloth.set(k, { d, L });
  }
  const flat = [],
    out = [];
  for (let t = 0; t < keep.length; t += 3) {
    const c = cloth.get(find(keep[t]));
    for (let e = 0; e < 3; e++) {
      const i = keep[t + e];
      if (c && [0, 1, 2].some(n => hid(keep[t + n]))) {
        out.push(position.count + flat.length);
        flat.push([i, c.L]);
      } else out.push(i);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const k in a.attributes) {
    const o = a.attributes[k],
      w = o.itemSize,
      v = new o.array.constructor((o.count + flat.length) * w);
    v.set(o.array);
    flat.forEach(([i, from], n) => {
      for (let c = 0; c < w; c++) v[(o.count + n) * w + c] = o === uv ? from.reduce((s, m) => s + o.array[m * w + c], 0) / 3 : o.array[i * w + c];
    });
    g.setAttribute(k, new THREE.BufferAttribute(v, w, o.normalized));
  }
  g.setIndex(out);
  return g;
}
// The same corners with only some of the triangles
function shapeOf(a, keep) {
  const g = new THREE.BufferGeometry();
  for (const k in a.attributes) g.setAttribute(k, a.attributes[k]);
  g.setIndex(keep);
  return g;
}
// The loose pieces a shape is made of. find: which piece a corner belongs to. box: how large each is, how many triangles it has (n),
// and whether it hangs on the head. isHead: which bones are the head
function loose(a, isHead) {
  const pos = a.attributes.position.array,
    si = a.attributes.skinIndex,
    sw = a.attributes.skinWeight,
    n = pos.length / 3,
    up = new Uint32Array(n).map((_, i) => i),
    find = i => {
      while (up[i] !== i) i = up[i] = up[up[i]];
      return i;
    },
    same = new Map(),
    ix = a.index.array;
  // corners in the same spot belong together, and so do the corners of a triangle
  for (let i = 0; i < n; i++) {
    const k = pos[i * 3].toFixed(3) + pos[i * 3 + 1].toFixed(3) + pos[i * 3 + 2].toFixed(3);
    if (same.has(k)) up[find(i)] = find(same.get(k));
    else same.set(k, i);
  }
  for (let t = 0; t < ix.length; t += 3) {
    up[find(ix[t])] = find(ix[t + 1]);
    up[find(ix[t + 1])] = find(ix[t + 2]);
  }
  const box = new Map();
  for (const i of ix) {
    const r = find(i),
      b = box.get(r) || { x0: 9, x1: -9, y0: 9, y1: -9, z0: 9, z1: -9, n: 0, head: false };
    b.n += 1 / 3;
    b.x0 = Math.min(b.x0, pos[i * 3]);
    b.x1 = Math.max(b.x1, pos[i * 3]);
    b.y0 = Math.min(b.y0, pos[i * 3 + 1]);
    b.y1 = Math.max(b.y1, pos[i * 3 + 1]);
    b.z0 = Math.min(b.z0, pos[i * 3 + 2]);
    b.z1 = Math.max(b.z1, pos[i * 3 + 2]);
    if (isHead) for (let c = 0; c < 4; c++) if (isHead[si.array[i * 4 + c]] && sw.array[i * 4 + c] > 127) b.head = true;
    box.set(r, b);
  }
  return { find, box };
}
// For the leaves of the scout's cape: seen from both sides, and lit the same on both
function bothSides(m) {
  const f = m.onBeforeCompile;
  m.side = THREE.DoubleSide;
  m.onBeforeCompile = s => {
    f(s);
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'),
    );
  };
  return m;
}
function model(name) {
  if (MODELS[name]) return MODELS[name];
  const { J, body } = openModel(MODEL_DATA[name]);
  delete MODEL_DATA[name]; // unpacked now, so the packed copy only takes up room
  const pic = i => {
    const { at, size, type } = J.pics[i],
      t = new THREE.Texture(),
      o = new Image();
    let s = '';
    for (let k = at; k < at + size; k += 8192) s += String.fromCharCode.apply(null, body.subarray(k, Math.min(k + 8192, at + size)));
    t.flipY = false;
    t.anisotropy = 4;
    o.onload = () => {
      t.image = o;
      t.needsUpdate = true;
      ren.initTexture(t); // hand it to the graphics card now, not when the model first comes into view
    };
    o.src = `data:${type};base64,${btoa(s)}`;
    return t;
  };
  // buildings have only a colour picture, with the shade painted in, and the cheaper light to go with it
  const flatLit = J.dents == null,
    maps = flatLit ? { map: pic(J.color) } : { map: pic(J.color), normalMap: pic(J.dents), roughnessMap: pic(J.shine), roughness: 1 },
    skin = o => (flatLit ? lit(new THREE.MeshLambertMaterial(o), 'build') : std(o, 'glb')),
    still = skin({ ...maps, color: MODEL_TINT[name] || '#c6c2b8' }),
    bent = J.skins.length
      ? (name === 'scout' ? bothSides : q => q)(std({ ...maps, color: still.color, skinning: true }, name === 'scout' ? 'glbleaf' : 'glbskin'))
      : null,
    geo = J.meshes.map(m => {
      const p = unpackMesh(m, body),
        g = new THREE.BufferGeometry();
      for (const [k, q, unit] of [
        ['position', 'POSITION'],
        ['normal', 'NORMAL', true],
        ['uv', 'TEXCOORD_0', true],
        ['skinIndex', 'JOINTS_0'],
        ['skinWeight', 'WEIGHTS_0', true],
      ])
        if (p[q]) g.setAttribute(k, new THREE.BufferAttribute(p[q], p[q].length / m.n, !!unit));
      g.setIndex(new THREE.BufferAttribute(p.index, 1));
      return g;
    }),
    back = J.skins.map(s => s.joints.map((_, i) => new THREE.Matrix4().fromArray(s.back, i * 16)));
  // a fresh copy that shares its shape and pictures with every other
  const copy = () => {
    const by = {},
      N = J.nodes.map(q => {
        const joint = J.skins.some(s => s.joints.includes(J.nodes.indexOf(q))),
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
    J.scene.forEach(i => g.add(N[i]));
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
  copy.lit = J.lit || []; // where lamplight shows in a building's windows: middle, width, height, way it faces
  // the same thing in another colour, for things that do not bend
  const tints = {};
  copy.tinted = c => {
    const q = copy();
    if (c)
      q.g.traverse(o => {
        if (o.isMesh) o.material = tints[c] || (tints[c] = skin({ ...maps, color: c }));
      });
    return q;
  };
  // a shape with only its head, or with everything but the head: the triangles that the head and neck bones move
  const cuts = {};
  copy.cut = (piece, head) => {
    if (cuts[piece + head]) return cuts[piece + head];
    const q = J.nodes.find(n => n.name === piece),
      a = geo[q.mesh],
      up = J.skins[q.skin].joints.map(j => /^(head|neck)$/.test(J.nodes[j].name)),
      { skinIndex: si, skinWeight: sw } = a.attributes,
      isHead = i => {
        let n = 0;
        for (let c = 0; c < 4; c++) if (up[si.array[i * 4 + c]]) n += sw.array[i * 4 + c];
        return n > 127;
      },
      g = new THREE.BufferGeometry(),
      ix = a.index.array,
      keep = [];
    for (let t = 0; t < ix.length; t += 3) if (isHead(ix[t]) + isHead(ix[t + 1]) + isHead(ix[t + 2]) > 1 === head) keep.push(ix[t], ix[t + 1], ix[t + 2]);
    for (const k in a.attributes) g.setAttribute(k, a.attributes[k]);
    g.setIndex(keep);
    return (cuts[piece + head] = g);
  };
  // what is on the shoulders, piece by piece: 'me' is the face, eyes, hair, spectacles and mask, 'gear' is hats, helmets and headsets,
  // 'dome' is only the shell of a helmet, which fills a hood from the inside when there is no helmet under it.
  // Nobody named the pieces, so where they are and how large tells them apart
  copy.headOf = (piece, want) => {
    const key = piece + want;
    if (cuts[key]) return cuts[key];
    const a = copy.cut(piece, true),
      { find, box } = loose(a),
      mine = b => (b.y0 < 1.65 && b.n > 400) || (b.y0 > 1.66 && b.y1 < 1.71 && b.z1 > 0.05 && Math.max(Math.abs(b.x0), Math.abs(b.x1)) < 0.085),
      ix = a.index.array,
      keep = [];
    const dome = b => b.n > 1400 && b.y0 > 1.65 && b.y1 > 1.84;
    for (let t = 0; t < ix.length; t += 3) {
      const b = box.get(find(ix[t]));
      if (want === 'dome' ? dome(b) : mine(b) === (want === 'me')) keep.push(ix[t], ix[t + 1], ix[t + 2]);
    }
    return (cuts[key] = shapeOf(a, keep));
  };
  // the cape of leaves once more, lower down: a skirt of them that moves with the legs, for a ghillie suit
  copy.skirt = piece => {
    const key = piece + 'skirt';
    if (cuts[key]) return cuts[key];
    const q = J.nodes.find(n => n.name === piece),
      a = geo[q.mesh],
      { find, box } = loose(a),
      bone = n => J.skins[q.skin].joints.findIndex(j => J.nodes[j].name === n),
      hips = bone('pelvis'),
      legs = [bone('thigh_l'), bone('thigh_r')],
      { position, normal, uv } = a.attributes,
      ix = a.index.array,
      out = { position: [], normal: [], uv: [], skinIndex: [], skinWeight: [] },
      keep = [];
    // the leaves over the arms, twice: for the sides, and a quarter turn round for the front and back
    for (const turn of [0, 1]) {
      const at = new Map();
      for (const i of ix) {
        const r = find(i);
        if (box.get(r).y0 > SKIRT.below || r % 2 !== turn) continue;
        if (!at.has(i)) {
          const x0 = position.getX(i),
            z0 = position.getZ(i),
            x = turn ? z0 : x0,
            z = turn ? -x0 : z0,
            d = Math.hypot(x, z) || 1,
            k = (SKIRT.in + d * SKIRT.out) / d, // the arms held the cape out, and here there are none
            y = SKIRT.top - (SKIRT.below - position.getY(i)) * SKIRT.long,
            leg = Math.round(255 * clamp((SKIRT.top - 0.08 - y) / 0.25, 0, 1) * clamp(Math.abs(x * k) / 0.06, 0, 1));
          at.set(i, out.position.length / 3);
          out.position.push(x * k, y, z * k);
          out.normal.push(turn ? normal.getZ(i) : normal.getX(i), normal.getY(i), turn ? -normal.getX(i) : normal.getZ(i), 0);
          out.uv.push(uv.getX(i), uv.getY(i));
          out.skinIndex.push(hips, legs[+(x < 0)], 0, 0);
          out.skinWeight.push(255 - leg, leg, 0, 0);
        }
        keep.push(at.get(i));
      }
    }
    const g = new THREE.BufferGeometry();
    for (const k in out) {
      const o = a.attributes[k];
      g.setAttribute(k, new THREE.BufferAttribute(new o.array.constructor(out[k]), o.itemSize, o.normalized));
    }
    g.setIndex(keep);
    return (cuts[key] = g);
  };
  // a shape without the ruck on its back, or only the ruck: the loose pieces that hang behind the shoulders. headless: and without the head
  copy.ruck = (piece, only, headless) => {
    const key = piece + (only ? 'ruck' : 'bare') + (headless ? 'headless' : '');
    if (cuts[key]) return cuts[key];
    const q = J.nodes.find(n => n.name === piece),
      a = headless ? copy.cut(piece, false) : geo[q.mesh],
      { find, box } = loose(
        a,
        J.skins[q.skin].joints.map(j => J.nodes[j].name === 'head'),
      ),
      ix = a.index.array;
    const isRuck = b => !b.head && b.y0 > 1 && b.z1 < 0 && b.z0 + b.z1 < -0.13 && Math.abs(b.x0 + b.x1) < 0.4,
      keep = [];
    for (let t = 0; t < ix.length; t += 3) if (isRuck(box.get(find(ix[t]))) === !!only) keep.push(ix[t], ix[t + 1], ix[t + 2]);
    if (!only && ['jake', 'emily', 'rachel', 'scout', 'bradwar', 'jakewar', 'emilywar', 'rachelwar'].includes(name)) {
      const under = [...box.values()].filter(isRuck);
      return (cuts[key] = clearBack(a, keep, under, find));
    }
    return (cuts[key] = shapeOf(a, keep));
  };
  // one piece of this model for someone else. All the people have the same bones, so what bends goes on their skeleton
  copy.lend = (piece, by, head) => {
    const q = J.nodes.find(n => n.name === piece),
      s = J.skins[q.skin],
      shape =
        head === 'ruck'
          ? copy.ruck(piece, true)
          : head === 'skirt'
            ? copy.skirt(piece)
            : head === 'me' || head === 'gear' || head === 'dome'
              ? copy.headOf(piece, head)
              : head
                ? copy.cut(piece, true)
                : geo[q.mesh],
      o = s ? new THREE.SkinnedMesh(shape, bent) : new THREE.Mesh(shape, still);
    o.castShadow = o.receiveShadow = true;
    o.userData.live = true;
    if (!s) {
      if (q.translation) o.position.fromArray(q.translation);
      if (q.rotation) o.quaternion.fromArray(q.rotation);
      if (q.scale) o.scale.fromArray(q.scale);
      return o;
    }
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
function warmModels() {
  const name = BLENDER && Object.keys(MODEL_DATA)[0];
  if (!name) return;
  model(name);
  setTimeout(warmModels, 30);
}
// The vehicles and buildings come in files of their own once the title is up, so that the game can start sooner
let lateModels = BLENDER ? [] : null; // places waiting for a model. null: everything has arrived, or never will
const hasModel = name => BLENDER && !!(MODELS[name] || MODEL_DATA[name]);
// An empty place that `make` fills from the model, now or when it arrives. If it never does, `standIn` fills it
function lateModel(name, make, standIn) {
  const o = new THREE.Group(),
    fill = () => {
      const q = hasModel(name) ? make(model(name)) : standIn && standIn();
      if (q) o.add(q);
    };
  if (!lateModels || hasModel(name)) fill();
  else lateModels.push({ name, fill });
  return o;
}
function loadLate(
  files = ['models-trees.js', 'models-scout.js', 'models-family.js', 'models-cars.js', 'models-buildings.js', 'models-animals.js', 'models-fleet.js'],
) {
  if (!lateModels) return;
  const s = document.createElement('script'),
    rest = files.slice(1),
    done = () => {
      const L = lateModels.filter(q => !rest.length || hasModel(q.name));
      lateModels = rest.length ? lateModels.filter(q => !L.includes(q)) : null;
      for (const q of L) q.fill();
      if (MODEL_DATA.trees) madeWoods();
      ren.shadowMap.needsUpdate = true;
      warmModels();
      if (rest.length) loadLate(rest);
    };
  s.src = files[0];
  s.onload = s.onerror = done;
  document.body.append(s);
}
// Small things that are built here and hang on one bone: goggles, and what is on a belt. In metres, as someone stands at rest, and one shape each
const HANG_MADE = {},
  hangShape = (key, make) => {
    if (HANG_MADE[key]) return HANG_MADE[key];
    const g = new THREE.Group();
    make((geo, color, x, y, z, rx = 0, ry = 0) => {
      const o = new THREE.Mesh(geo, wear(color));
      o.position.set(x, y, z);
      o.rotation.set(rx, ry, 0);
      g.add(o);
      return o;
    });
    weldPerson(g);
    return (HANG_MADE[key] = g);
  },
  box3 = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  tube3 = (r, l) => new THREE.CylinderGeometry(r, r * 0.92, l, 12),
  HANG = {
    // over the eyes at night, pushed up out of the way by day
    nvg: down =>
      hangShape('nvg' + down, add => {
        const y = down ? 1.69 : 1.825,
          z = down ? 0.15 : 0.155,
          a = Math.PI / 2 + (down ? 0 : -0.75);
        for (const s of [-1, 1]) {
          add(tube3(0.021, 0.07), '#23251f', s * 0.032, y, z, a);
          add(tube3(0.017, 0.074), '#2f4a3c', s * 0.032, y, z, a);
        }
        add(box3(0.05, 0.022, 0.03), '#2c2f27', 0, y + 0.012, z - 0.012, a - Math.PI / 2);
        add(box3(0.018, down ? 0.09 : 0.03, 0.014), '#2c2f27', 0, down ? 1.755 : 1.81, down ? 0.135 : 0.13, down ? -0.25 : 0);
      }),
    aidbag: () =>
      hangShape('aidbag', add => {
        add(box3(0.06, 0.13, 0.13), '#5b5f45', 0.215, 0.93, -0.02);
        add(box3(0.066, 0.03, 0.135), '#4b4f39', 0.215, 0.985, -0.02);
        add(box3(0.004, 0.062, 0.062), '#d9d4c4', 0.247, 0.925, -0.02);
        add(box3(0.004, 0.048, 0.016), '#9b2a22', 0.25, 0.925, -0.02);
        add(box3(0.004, 0.016, 0.048), '#9b2a22', 0.25, 0.925, -0.02);
      }),
    dutybelt: () =>
      hangShape('dutybelt', add => {
        const b = add(new THREE.CylinderGeometry(1, 1, 0.05, 28, 1, true), '#1d1d1f', 0, 0.985, 0.0);
        b.scale.set(0.196, 1, 0.152);
        add(box3(0.05, 0.05, 0.012), '#a8a294', 0, 0.985, 0.155);
        for (const [x, z, w, h] of [
          [0.1, 0.142, 0.05, 0.085],
          [-0.1, 0.142, 0.05, 0.085],
          [-0.19, 0.04, 0.045, 0.1],
        ])
          add(box3(w, h, 0.04), '#262527', x, 0.965, z, 0, Math.atan2(x, z));
        add(tube3(0.018, 0.15), '#1a1a1b', 0.205, 0.93, 0.03);
      }),
  };
function hang(skeleton, bone, shape) {
  const o = shape.clone();
  o.applyMatrix4(skeleton.boneInverses[skeleton.bones.indexOf(bone)]); // from the ground they stand on to the bone
  bone.add(o);
}
let turnN = 0;
const modelWho = (kind, weapon) => (!MODEL_GUN[weapon] ? null : kind === 'volunteer' ? MODEL_VOL[weapon] || 'volrifle' : MODEL_WHO[kind]);
// The models that what they found takes (WEARS in data.js), once those have arrived. suit: the clothes, on anyone, under their own head.
// leaves: the hood and cape, with the face covered. helm: whose helmet. All null when they are in a uniform or in their own things
function foundGear(o) {
  const w = !o.uni && o.suit && WEARS[o.suit].model,
    suit = w && hasModel(w) ? w : null,
    h = o.head && (o.uni ? 'foe' : o.head === 'helmet' && suit === 'emilywar' ? suit : MODEL_HELM[o.head]);
  return { suit, leaves: !!o.leaves && !o.uni && hasModel('scout'), helm: h && hasModel(h) ? h : null };
}
const HATTED = ['bradwar', 'jakewar', 'amandawar', 'rachelwar']; // these come with a cap or a headset
// below: the part of the cape that is used. top: where it hangs from now. in: how close to the body, all in metres. long, out: shares of the cape's own length and width
const SKIRT = { below: 1.42, top: 1.04, long: 1.25, in: 0.13, out: 0.28 };
function modelPerson(name, kind, weapon, o) {
  if (Array.isArray(name)) name = name[turnN++ % name.length];
  const own = name,
    { suit, leaves, helm } = foundGear(o),
    swap = suit || leaves || helm || o.uni; // the head is put together from pieces
  if (o.uni)
    name = 'foe'; // a captured uniform: a soldier's clothes under their own head
  else if (suit) name = suit;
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
    by.rifle = MODEL_KIT.includes(weapon) ? model('gear').lend(weapon) : from.rifle;
    if (by.rifle) body.add(by.rifle);
  }
  // the weapons themselves are built in guns.js; the ones in the models only show where the hands go
  const gun = typeof makeGun === 'function' && makeGun(weapon, o.sight);
  if (gun) {
    if (by.rifle) by.rifle.parent.remove(by.rifle);
    body.add((by.rifle = gun));
  }
  const veiled = kind === 'foe' && o.role === 'marksman',
    bare = o.ruck === false && !o.uni;
  if (veiled) {
    by[name].geometry = model(name).cut(name, false);
    body.add(model('gear').lend('sniper', by));
  } else if (swap) {
    by[name].geometry = bare ? model(name).ruck(name, false, true) : model(name).cut(name, false);
    body.add(leaves ? model('scout').lend('scout', by, 'me') : model(own).lend(own, by, 'me'));
    if (helm) body.add(model(helm).lend(helm, by, 'gear'));
    else if (suit && HATTED.includes(suit)) body.add(model(suit).lend(suit, by, 'gear'));
    else if (!leaves) body.add(model(own).lend(own, by, 'gear'));
    if (leaves && !helm) body.add(model('scout').lend('scout', by, 'dome'));
    if (leaves && !by.veil) body.add((by.veil = model('scout').lend('veil', by)));
    if (leaves && WEARS[o.suit]?.leaves) body.add(model('scout').lend('veil', by, 'skirt'));
  }
  if (by.veil) by.veil.visible = leaves;
  // a ruck of their own comes with the model. Someone without one gets an ordinary one, and someone who left it at camp has a bare back
  const ruckOf = suit || own;
  if (bare && !swap) by[name].geometry = model(name).ruck(name, false);
  else if (o.ruck && (o.uni || !model(ruckOf).ruck(ruckOf, true).index.count)) {
    const from = model(ruckOf).ruck(ruckOf, true).index.count ? ruckOf : 'brad';
    body.add(model(from).lend(from, by, 'ruck'));
  }
  for (const k of MODEL_ROLE[o.role] || []) if (k !== 'band' || kind !== 'police') body.add(model('gear').lend(k, by));
  if (by.vest) by.vest.visible = !!o.vest;
  else if (o.vest) body.add(model('foe').lend('vest', by));
  if (o.eyes) hang(by[name].skeleton, by.head, HANG.nvg(o.eyes === 'down'));
  if (o.belt) hang(by[name].skeleton, by.pelvis, HANG[o.belt]());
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
  g.who = name;
  g.muz = gun ? gun.muzzle * 10 : MUZZLE[weapon];
  if (gun) g.muzAt = new THREE.Vector3(gun.position.x, gun.position.y, gun.position.z + g.muz);
  g.bones = by; // neighborsview.js puts their arms to work
  if (weapon === 'bow') giveBow(g);
  else if (o.can && by.rifle) giveCan(g, by.rifle, weapon === 'pistol');
  g.kind = lookKey(kind, weapon, o);
  return g;
}
