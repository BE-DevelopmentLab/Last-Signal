// Puts the calls to squads.js into copies of fight.js and sim.js. node squads-hooks.js <folder with the rule files> [--write]
// Each line looked for must be there exactly once, or nothing is written
const fs = require('fs'),
  path = require('path'),
  HOOKS = {
    'fight.js': [
      ['  if (foe) {\n    m.rel = gunOf(m).reload;', '  if (foe) {\n    if (sqEmpty(m)) return;\n    m.rel = gunOf(m).reload;'],
      ['f.mag = gunOf(f).mag;', 'f.mag = sqLoad(f);'],
      [
        "      if (f.role === 'medic' && medicStep(f, L, dt)) continue;",
        "      if (f.role === 'medic' && medicStep(f, L, dt)) continue;\n      if (sqMove(f, p, L, m, dt)) continue;",
      ],
      ['if (d2 < g.range && firing < FIELD.foeFire && ', 'if (d2 < g.range && firing < FIELD.foeFire && sqFire(f, p, m, d2) && '],
      ['slow: 0.7 + Math.random() * 0.7,', 'slow: (0.7 + Math.random() * 0.7) * sqSlow(f),'],
      ['spread: (isNight()', 'spread: sqWide(f) * (isNight()'],
      [
        'if (A.length <= Math.floor(p.first * SQUAD.quit[w.noLead ? 1 : 0]) ||',
        'if (sqOver(p, A, A.length <= Math.floor(p.first * SQUAD.quit[w.noLead ? 1 : 0])) ||',
      ],
      ['i === 1 ? p.special :', 'i === 1 ? sqHelp(p) :'],
      ['ar: p.band ? 0 : 100,', 'ar: p.band ? 0 : sqPlate(p, role),'],
      ["  const shock = F.rule === 'ambush' && why !== 'seen',", "  sqAlarm(p);\n  const shock = F.rule === 'ambush' && why !== 'seen',"],
      ["  tell('Their squad leader is down.');", "  tell('Their squad leader is down.');\n  sqLeader(p);"],
    ],
    'sim.js': [['  if (p.truck && A !== TROOPS.police) want', '  sqRoles(p, want);\n  if (p.truck && A !== TROOPS.police) want']],
  };
const hook = (name, text) =>
  (HOOKS[name] || []).reduce((s, [a, b]) => {
    if (s.split(a).length !== 2) throw new Error(`${name}: found ${s.split(a).length - 1} times: ${a}`);
    return s.replace(a, () => b);
  }, text);
module.exports = { hook, HOOKS };
if (require.main === module) {
  const dir = process.argv[2],
    out = Object.keys(HOOKS).map(n => [path.join(dir, n), hook(n, fs.readFileSync(path.join(dir, n), 'utf8').replace(/\r\n/g, '\n'))]);
  if (process.argv.includes('--write')) for (const [f, s] of out) fs.writeFileSync(f, s);
  console.log(process.argv.includes('--write') ? 'written' : 'every line found; add --write to write them');
}
