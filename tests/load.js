const fs = require('fs'),
  vm = require('vm'),
  g = __dirname + '/../game/',
  WITH = {
    'world.js': ['valley.js', 'world.js'],
    'sim.js': [
      'stealth.js',
      'sim.js',
      'supplies.js',
      'kit.js',
      'pace.js',
      'reports.js',
      'goals.js',
      'folk.js',
      'school.js',
      'hands.js',
      'climb.js',
      'neighbors.js',
      'crossfire.js',
      'raid.js',
      'cabin.js',
      'captive.js',
      'quiet.js',
      'named.js',
      'range.js',
    ],
  }; // files that need each other
module.exports = (files, extra = '') =>
  vm.runInThisContext(
    '(()=>{' +
      files
        .flatMap(f => WITH[f] || [f])
        .map(f => fs.readFileSync(g + f, 'utf8'))
        .join('\n') +
      '\n;return ' +
      extra +
      '})()',
  );
