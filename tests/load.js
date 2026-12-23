const fs = require('fs'),
  vm = require('vm'),
  g = __dirname + '/../game/';
module.exports = (files, extra = '') => {
  files = files.flatMap(f => (f === 'sim.js' ? [f, 'supplies.js'] : [f])); // the two halves of the rules need each other
  return vm.runInThisContext('(()=>{' + files.map(f => fs.readFileSync(g + f, 'utf8')).join('\n') + '\n;return ' + extra + '})()');
};
