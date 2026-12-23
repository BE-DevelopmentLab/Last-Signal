// A game saved in the valley from before Flag Pond (old-save.json) loads on this map and can be played on: node save.test.js
const fs = require('fs'),
  L = require('./load.js')(
    ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
    `(()=>{S.solve=(m,c,cb)=>cb({text:m.map(q=>q.map(()=>-1))});return {step,fitGame,inMap,wetAt,PLACE,dist,use(g){G=g}}})()`,
  );
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const text = fs.readFileSync(__dirname + '/old-save.json', 'utf8'),
  was = JSON.parse(text),
  g = JSON.parse(text),
  OLD = /HARLOW|PINEFORK|CUTLER|"LAUREL"|Harlow|Pine Fork|Cutler|Laurel Camp/;
check('the saved game is from the old valley', !was.map && OLD.test(text));
L.fitGame(g);
L.use(g);
check('it is marked as moved, once', g.map === 2 && g.moved);
check('no old place names are left', !OLD.test(JSON.stringify(g)));
check(
  'camp and teams are on the map and dry',
  [g.camp, ...g.teams].every(o => L.inMap(o) && !L.wetAt(o.x, o.y)),
);
check(
  'everyone who was at camp still is',
  was.teams.every((t, i) => L.dist(t, was.camp) > 100 || L.dist(g.teams[i], g.camp) < 110),
);
check(
  'people and supplies are the same',
  was.people.every((p, i) => Object.keys(p).every(k => JSON.stringify(g.people[i][k]) === JSON.stringify(p[k]))) &&
    ['food', 'batt', 'parts', 'meds'].every(k => g.camp[k] === was.camp[k]) &&
    g.camp.ammo === was.camp.ammo * 2, // a box became two magazines
);
const at = JSON.stringify([g.camp, g.teams]);
L.fitGame(g);
check('loading it again moves nothing', JSON.stringify([g.camp, g.teams]) === at);
const t = g.t;
for (let i = 0; i < 2880 && !g.over; i++) L.step(0.5);
check('a day passes without trouble', g.t > t && !/null,"y"/.test(JSON.stringify(g)));
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
