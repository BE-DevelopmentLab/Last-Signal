const fs = require('fs'),
  vm = require('vm'),
  g = __dirname + '/../game/';
module.exports = (files, extra = '') => {
  // world.js reads the valley, and the two halves of the rules need each other
  files = files.flatMap(f => (f === 'world.js' ? ['valley.js', f] : f === 'sim.js' ? [f, 'supplies.js'] : [f]));
  return vm.runInThisContext('(()=>{' + files.map(f => fs.readFileSync(g + f, 'utf8')).join('\n') + '\n;return ' + extra + '})()');
};
