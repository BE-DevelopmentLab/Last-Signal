const fs = require('fs'),
  vm = require('vm'),
  g = __dirname + '/../game/',
  WITH = {
    'world.js': ['valley.js', 'world.js'],
    'sim.js': [
      'weather.js',
      'stealth.js',
      'sim.js',
      'supplies.js',
      'kit.js',
      'wear.js',
      'pace.js',
      'reports.js',
      'goals.js',
      'folk.js',
      'school.js',
      'hands.js',
      'loot.js',
      'heal.js',
      'climb.js',
      'neighbors.js',
      'crossfire.js',
      'raid.js',
      'cabin.js',
      'captive.js',
      'quiet.js',
      'ambush.js',
      'drone.js',
      'jam.js',
      'convoy.js',
      'reach.js',
      'named.js',
      'living.js',
      'groups.js',
      'range.js',
    ],
  }; // files that need each other
// Every day is fair and nobody is on the road, so that each test is about its own part of the game. weather: true gives them the real weather, and the living valley
module.exports = (files, extra = '', weather = false) =>
  vm.runInThisContext(
    '(()=>{' +
      files
        .flatMap(f => WITH[f] || [f])
        .map(f => fs.readFileSync(g + f, 'utf8'))
        .join('\n') +
      (weather || !files.includes('sim.js') ? '' : "\n;WX.force='fair';S.living=false;S.choose=false") +
      '\n;return ' +
      extra +
      '})()',
  );
