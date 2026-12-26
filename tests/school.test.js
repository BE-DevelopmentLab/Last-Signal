// The jobs of the six, and Rachel's lessons: node school.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,step,fitGame,teamOf,has,campHas,canMorse,build,rolesFor,startLesson,lessonHours,learned,volunteer,P,PEOPLE,LESSON,campPeople}})()`,
);
let bad = 0;
const check = (name, ok, note = '') => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', name, note);
  },
  { P, LESSON } = L;
const run = (G, hours, until = () => false) => {
  for (let i = 0; i < hours * 60 && !until(); i++) {
    Object.assign(G.camp, { food: 60, batt: 20 });
    for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
    L.step(1);
  }
};
let G = L.newGame(5);
const job = id => P(id).skill;
check(
  'who does what',
  job('amanda') === 'cryptographer' &&
    job('emily') === 'medic' &&
    job('rachel') === 'teacher' &&
    job('jake') === 'mechanic' &&
    job('derek') === 'scout' &&
    job('brad') === 'police officer',
);
check('Rachel has the radio at the start', G.camp.operator === 'rachel' && L.canMorse(null));
G.camp.operator = 'jake';
check('and Jake cannot send Morse', !L.canMorse(null));
G.camp.operator = null;

check('Rachel can learn every other role', L.rolesFor(P('rachel')).length === 5);
check('she only teaches what she knows', L.rolesFor(P('emily')).join() === 'radio operator');
check('nobody is taught a role she lacks', !!L.startLesson('emily', 'scout') && !G.lesson);
check('a lesson from Emily takes less than one from books', L.lessonHours(P('rachel'), 'medic') === LESSON.learn);
P('emily').wound = 100;
check('without Emily it is books', L.lessonHours(P('rachel'), 'medic') === LESSON.books);
P('emily').wound = 0;
check('it starts', L.startLesson('rachel', 'medic') === null && !!G.lesson);
check('one at a time', !!L.startLesson('emily', 'radio operator'));
run(G, 9);
check('and is not over in nine hours', !!G.lesson);
run(G, 40, () => !G.lesson);
check('Rachel is a medic too', P('rachel').roles.includes('medic') && L.learned(P('rachel')).join() === 'medic');
check(
  'and it is in the log',
  G.log.some(l => /Rachel Ashby has learned medicine/.test(l.text)),
);

check('then she teaches Derek', L.startLesson('derek', 'medic') === null);
run(G, 60, () => !G.lesson);
const t = G.teams.find(q => q.people.includes('derek'));
check('who can treat wounds in the field', L.has(t, 'medic') && L.has(t, 'scout'));
check('nobody but her has more than two roles', !L.rolesFor(P('derek')).length);

L.startLesson('jake', 'medic');
const left = G.lesson.left;
P('rachel').wound = 2000;
run(G, 5);
check('nothing is taught while she is hurt', G.lesson.left === left);

G = L.newGame(6);
const cost = G.camp.parts;
L.build('service');
check('Jake works twice as fast, and faster still at the bench in the cabin', G.camp.job && G.camp.job.t - G.t === 30 * 0.75, G.camp.job && G.camp.job.t - G.t);

// a game saved when they had other jobs
G = L.newGame(7);
for (const p of G.people) delete p.roles;
Object.assign(P('emily'), { skill: 'scout', weapon: 'rifle' });
P('jake').skill = 'radio operator';
L.fitGame(G);
check('an older game gets the new jobs', P('emily').skill === 'medic' && P('jake').roles[0] === 'mechanic' && P('emily').weapon === 'rifle');
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
