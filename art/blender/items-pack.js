// Puts the pictures of everything that can be packed into game/items-data.js: node art/blender/items-pack.js <folder>
// The folder holds what items.py wrote: <name>.png and sizes.json. A picture must be as many squares as game/data.js gives the thing, and nothing
// that can be packed may be without one. Needs ImageMagick's convert.
const { execFileSync } = require('child_process'),
  fs = require('fs'),
  path = require('path'),
  vm = require('vm'),
  from = process.argv[2],
  PX = 112, // for each square
  game = f => path.join(__dirname, '../../game', f),
  box = {};
vm.createContext(box);
vm.runInContext(fs.readFileSync(game('data.js'), 'utf8') + '\nthis.go = { GEAR, CARRY, HOME_GEAR, WEAPONS };', box);
const { GEAR, CARRY, HOME_GEAR, WEAPONS } = box.go,
  made = JSON.parse(fs.readFileSync(path.join(from, 'sizes.json'), 'utf8')),
  want = {};
for (const k in GEAR) want[k] = GEAR[k].size;
for (const k in CARRY.size) if (k !== 'ammo') want[k] = CARRY.size[k];
for (const k in HOME_GEAR) want[k] = HOME_GEAR[k][1];
want.ammo = CARRY.size.ammo;
// a magazine or box for each gun that people carry. Guns that share one are in ITEM_AS in kitview.js
const SAME = { m4: 'ar15' };
for (const k in WEAPONS) if (GEAR[k] && k !== 'bow' && !SAME[k]) want['mag_' + k] = CARRY.mags[k] || CARRY.mag;
let bad = 0;
for (const k in want)
  if (!made[k] || String(made[k]) !== String(want[k])) {
    console.log(made[k] ? `${k}: the picture is ${made[k]}, the game says ${want[k]}` : `${k}: no picture`);
    bad++;
  }
if (bad) process.exit(1);
const pics = {};
let all = 0;
for (const k of Object.keys(want).sort()) {
  const [w, h] = want[k],
    b = execFileSync(
      'convert',
      [path.join(from, k + '.png'), '-resize', `${w * PX}x${h * PX}!`, '-quality', '84', '-define', 'webp:alpha-quality=90', 'webp:-'],
      {
        maxBuffer: 1 << 26,
      },
    );
  pics[k] = 'data:image/webp;base64,' + b.toString('base64');
  all += b.length;
}
fs.writeFileSync(game('items-data.js'), '// Made by art/blender/items-pack.js\nconst ITEM_PICS = ' + JSON.stringify(pics) + ';\n');
console.log(Object.keys(pics).length, 'pictures,', Math.round(all / 1024), 'KB');
