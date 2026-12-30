// The rule files as they will be in the Unreal copy: hooks in, squads.js and learn.js behind the last of them. For the tests here
const fs = require('fs'),
  { hook } = require('./squads-hooks.js'),
  FILES = ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'];
module.exports = (names, plain) => {
  const read = fs.readFileSync,
    mine = f => read(__dirname + '/' + f, 'utf8');
  if (!plain)
    fs.readFileSync = (f, ...a) => {
      const s = read(f, ...a),
        n = String(f).split('/').pop();
      return hook(n, s) + (n === 'fight.js' ? '\n' + mine('squads.js') + mine('learn.js') + mine('aims.js') : '');
    };
  try {
    return require('../../tests/load.js')(FILES, `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {${names}}})()`);
  } finally {
    fs.readFileSync = read;
  }
};
