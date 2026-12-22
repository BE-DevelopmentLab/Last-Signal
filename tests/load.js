const fs = require('fs'),
  vm = require('vm'),
  g = __dirname + '/../game/';
module.exports = (files, extra = '') =>
  vm.runInThisContext('(()=>{' + files.map(f => fs.readFileSync(g + f, 'utf8')).join('\n') + '\n;return ' + extra + '})()');
