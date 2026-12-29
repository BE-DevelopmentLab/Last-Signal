// node fair.test.js [the game repository]
const fs = require('fs'),
  repo = require('path').resolve(process.argv[2] || __dirname + '/../..');
const L = require(repo + '/tests/load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});\n${fs.readFileSync(__dirname + '/fair.js', 'utf8')}\nreturn {FAIR,burst,townOf,outside,fairView,toss,folkAbout:q=>folkAbout(q),folkInLine,newGame,teamOf,F,fEnter,fStep,lead,LIVES,PLACE,hAt,AMBUSH,livesStep:typeof livesStep==='function'?livesStep:null,get G(){return G}}})()`,
);
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const G = L.newGame(5),
  t = L.teamOf('BRAD');
for (const p of G.patrols) Object.assign(p, { x: 100, y: 100, path: [], mode: 'rest', until: 1e9 });
G.t = 12 * 60;
Object.assign(t, { x: L.PLACE.FLAGPOND.x + 20, y: L.PLACE.FLAGPOND.y + 20 });
L.fEnter(t);
for (let i = 0; i < 40; i++) L.fStep(1 / 20);
const me = L.lead();
L.FAIR.folk = true;
const there = L.folkAbout(me).length;
L.FAIR.folk = false;
check('people of the town are about, and cannot be hit while they are not drawn', there > 0 && !L.folkAbout(me).length, `${there} of them`);
L.toss({ x: me.x + 60, y: me.y + 60, cd: 0 }, 'nade', { x: me.x + 30, y: me.y + 30 }, 3.2, true);
let top = 0,
  down = 0,
  seen = 0,
  id = new Set(),
  boom = 0,
  jump = 0,
  last = null;
for (let i = 0; i < 20 * 8; i++) {
  L.fStep(1 / 20);
  const v = L.fairView();
  if (JSON.stringify(v).includes('null')) bad++;
  for (const n of v.nades) {
    seen++;
    id.add(n.id);
    top = Math.max(top, n.z - L.hAt(n.x, n.y));
    if (n.down) down++;
    if (last) jump = Math.max(jump, Math.hypot(n.x - last.x, n.y - last.y));
    last = n;
  }
  boom += v.booms.length > 0;
}
check(
  'an enemy grenade is sent out all the way: thrown, lying there, gone off',
  seen > 60 && down > 50 && boom > 5 && id.size === 1,
  `${seen} pictures, ${down} on the ground`,
);
check('in an arc over the ground', top > 1.6 && top < 8, `${top.toFixed(1)} m at the highest`);
L.toss(me, 'smoke', { x: me.x + 30, y: me.y }, 0, false);
for (let i = 0; i < 20 * 6; i++) L.fStep(1 / 20);
const s = L.fairView().smokes[0];
check('smoke grows to its size', s && s.r > 10, s && `${s.r} m`);
{
  const p = L.PLACE.FLAGPOND,
    q = L.outside(p)[0],
    o = L.townOf('FLAGPOND'),
    trust = o.trust;
  L.burst({ x: q.x, y: q.y }, { foes: 0, folk: 0 }, {});
  check('nor by a blast beside them', !q.dead && !o.wronged && o.trust === trust, q.name);
  L.FAIR.folk = true;
  L.burst({ x: q.x, y: q.y }, { foes: 0, folk: 0 }, {});
  check('once they are drawn, it is as in the rules', !!o.wronged);
  L.FAIR.folk = false;
}
console.log(bad ? `${bad} FAILED` : 'all ok');
process.exit(bad ? 1 : 0);
