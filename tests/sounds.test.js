// How each sound is made: it is sound, it is clean, and it is quick. No browser.
// With a folder, it also saves each one there as a .wav to listen to.
const fs = require('fs'),
  { SOUNDS, soundOf } = require('./load.js')(['data.js', 'world.js', 'sounds.js'], '{SOUNDS,soundOf}'),
  RATE = 44100,
  out = process.argv[2];
let bad = 0,
  ms = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  if (!ok || note) console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
if (out) fs.mkdirSync(out, { recursive: true });
for (const [name, s] of Object.entries(SOUNDS))
  for (let i = 0; i < s.n; i++) {
    const t = Date.now(),
      a = soundOf(name, i, RATE);
    ms += Date.now() - t;
    const top = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0),
      sum = a.reduce((m, v) => m + v * v, 0),
      mean = a.reduce((m, v) => m + v, 0) / a.length;
    check(name + ' is a sound', Number.isFinite(sum) && Math.abs(top - 1) < 1e-3 && Math.sqrt(sum / a.length) > 0.02);
    check(name + ' sits level', Math.abs(mean) < 0.03, Math.abs(mean) < 0.03 ? '' : mean);
    if (s.loop) check(name + ' has no seam', Math.abs(a[0] - a[a.length - 1]) < 0.1, Math.abs(a[0] - a[a.length - 1]) < 0.1 ? '' : 'jump');
    else check(name + ' does not end with a click', Math.abs(a[a.length - 1]) < 0.02);
    check(name + ' is the same every time', i || soundOf(name, 0, RATE).every((v, j) => v === a[j]));
    if (out && !i) {
      const b = Buffer.alloc(44 + a.length * 2);
      b.write('RIFF');
      b.writeUInt32LE(36 + a.length * 2, 4);
      b.write('WAVEfmt ', 8);
      [16, 1 | (1 << 16), RATE, RATE * 2, 2 | (16 << 16)].forEach((v, k) => b.writeUInt32LE(v, 16 + k * 4));
      b.write('data', 36);
      b.writeUInt32LE(a.length * 2, 40);
      a.forEach((v, k) => b.writeInt16LE(Math.round(v * 32000), 44 + k * 2));
      fs.writeFileSync(`${out}/${name}.wav`, b);
    }
  }
check('all of them together are made in a moment', ms < 6000, ms + ' ms');

// The recordings: there is one for every gun and for everything else that is heard but the chickadee
const { SOUND_DATA: REC, RANGE, SOUND } = require('./load.js')(['data.js', 'sounds-rec.js'], '{SOUND_DATA,RANGE,SOUND}'),
  guns = RANGE.list.filter(w => w !== 'bow'),
  lacks = [
    ...guns.map(w => 'gun_' + w),
    ...Object.keys(SOUNDS).filter(n => !['chickadee', 'cough'].includes(n)),
    'soldier',
    'can_pistol',
    'can_rifle',
    'pump',
    'bolt',
  ].filter(n => !REC[n] || !REC[n].length);
check('every gun and everything else has a recording', !lacks.length, lacks.join() || guns.join());
check(
  'and each gun says how loud it is',
  guns.every(w => SOUND.guns[w] > 0),
);
const size = JSON.stringify(REC).length;
check(
  'they are mp3 and not too big to fetch',
  Object.values(REC).every(L => L.every(b => /^(SUQz|\/\+|\/\/)/.test(b))) && size < 3e6,
  (size / 1e6).toFixed(1) + ' MB',
);
const credits = fs.readFileSync(__dirname + '/../tools/sound/CREDITS.md', 'utf8');
check(
  'and it is written down where each comes from',
  Object.keys(REC).every(n => new RegExp(`[|,] ${n}[ ,]`).test(credits)),
);
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
