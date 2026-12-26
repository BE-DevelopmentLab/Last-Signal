// Writes the shape of each gun, as game/guns.js builds it, for items.py to take its picture: node art/blender/guns-out.js <folder>
// gun_<name>.json holds P (corners, three to a triangle), C (colours) and K (which surface, how worn).
const fs = require('fs'),
  path = require('path'),
  vm = require('vm'),
  out = process.argv[2],
  THREE = require(path.join(__dirname, '../../node_modules/three'));
const box = {
  THREE,
  FXZ: new THREE.Vector3(0, 0, 1),
  FXY: new THREE.Vector3(0, 1, 0),
  lit: m => m,
  clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp: (a, b, t) => a + (b - a) * t,
  console,
};
vm.createContext(box);
vm.runInContext(
  fs.readFileSync(path.join(__dirname, '../../game/guns.js'), 'utf8') + '\nthis.go = { GUN_MAKE, GUN_SIGHT, SIGHT_AT, SIGHT_MAKE, GunShape };',
  box,
);
const { GUN_MAKE, GUN_SIGHT, SIGHT_AT, SIGHT_MAKE, GunShape } = box.go,
  r = a => a.map(v => +v.toFixed(5));
fs.mkdirSync(out, { recursive: true });
for (const k in GUN_MAKE) {
  const q = new GunShape();
  GUN_MAKE[k](q);
  if (SIGHT_AT[k] && SIGHT_MAKE[GUN_SIGHT[k]]) SIGHT_MAKE[GUN_SIGHT[k]](q, ...SIGHT_AT[k]);
  fs.writeFileSync(path.join(out, `gun_${k}.json`), JSON.stringify({ P: r(q.P), C: r(q.C), K: r(q.K) }));
  console.log(k, q.P.length / 9, 'triangles');
}
