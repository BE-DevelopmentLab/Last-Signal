const fs = require('fs'),
  vm = require('vm'),
  g = __dirname + '/../game/';
module.exports = (files, extra = '') =>
  vm.runInThisContext(
    '(()=>{' +
      files
        .flatMap(f => (f === 'world.js' ? ['valley.js', f] : [f]))
        .map(f => fs.readFileSync(g + f, 'utf8'))
        .join('\n') +
      '\n;return ' +
      extra +
      '})()',
  );
