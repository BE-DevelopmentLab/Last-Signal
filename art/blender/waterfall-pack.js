// Puts the pictures of the waterfall scene into game/waterfall-data.js: node art/blender/waterfall-pack.js <folder>
// The folder holds what waterfall.py (room, tv, corners.json), phonehand.py (one hand for each of the six, phone.json) and kyiv.py
// (city, street, tank, truck) wrote. Needs ImageMagick's convert.
const { execFileSync } = require('child_process'),
  fs = require('fs'),
  path = require('path'),
  from = process.argv[2],
  QUALITY = { room: 84, tv: 70, city: 74, street: 74 }, // hands and vehicles are cut out, at 86
  pics = {};
for (const k of ['room', 'tv', 'city', 'street', 'tank', 'truck', 'brad', 'derek', 'jake', 'emily', 'amanda', 'rachel']) {
  const whole = k in QUALITY ? ['-alpha', 'off'] : [];
  const b = execFileSync('convert', [path.join(from, k + '.png'), ...whole, '-quality', String(QUALITY[k] || 86), 'webp:-'], { maxBuffer: 1 << 26 });
  pics[k] = 'data:image/webp;base64,' + b.toString('base64');
  console.log(k, Math.round(b.length / 1024), 'KB');
}
const size = k =>
    execFileSync('identify', ['-format', '%w %h', path.join(from, k + '.png')])
      .toString()
      .split(' ')
      .map(Number),
  read = f => JSON.parse(fs.readFileSync(path.join(from, f), 'utf8'));
fs.writeFileSync(
  path.join(__dirname, '../../game/waterfall-data.js'),
  '// Made by art/blender/waterfall-pack.js\nconst WATERFALL = ' +
    JSON.stringify({ size: { room: size('room'), hand: size('brad') }, tv: read('corners.json'), phone: read('phone.json'), pics }) +
    ';\n',
);
