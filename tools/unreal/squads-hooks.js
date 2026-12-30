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
      ["  const shock = F.rule === 'ambush' && why !== 'seen',", "  sqAlarm(p);\n  loAlarm(p, why);\n  const shock = F.rule === 'ambush' && why !== 'seen',"],
      ["  tell('Their squad leader is down.');", "  tell('Their squad leader is down.');\n  sqLeader(p);"],
      ['function endFight(p) {\n', 'function endFight(p) {\n  sqKeep(p);\n'],
      ['  for (const p of G.patrols) {\n    delete p.fight;', '  for (const p of G.patrols) {\n    if (p.fight) sqKeep(p);\n    delete p.fight;'],
      ['function patrolGone(p, t) {\n', 'function patrolGone(p, t) {\n  loGone(p);\n  delete p.share;\n'],
      ['  if (p.lp) {\n    p.lp.guards = p.n;\n', '  if (p.lp) {\n    p.lp.guards = p.n;\n    if (!p.n) loGone(p);\n'],
      ['const s = p.lp ? sentry(i) :', 'const s = p.lp ? loPost(p, i) :'],
      ['f.beat = sentry(f.i);', 'f.beat = loPost(p, f.i);'],
      ["  if (f && f.role === 'marksman') r *= SQUAD.eyes;", "  if (f && f.role === 'marksman') r *= SQUAD.eyes;\n  r *= loSight(p, m);"],
      ["        f.low = p.mode === 'ambush';", "        f.low = p.mode === 'ambush' || loLow(p);"],
    ],
    'hands.js': [
      ['  const named = namedPapers(t, where);\n', '  const aim = aimPapers(t, where);\n  if (aim) return aim;\n  const named = namedPapers(t, where);\n'],
    ],
    'quiet.js': [['  b.quiet = true;\n', '  b.quiet = true;\n  loQuiet(p);\n']],
    'sim.js': [
      ['function nextStop(p) {\n', 'function nextStop(p) {\n  const mine = sqHome(p) || aimStop(p);\n  if (mine) return mine;\n'],
      ['function burnPost(t, lp) {\n', 'function burnPost(t, lp) {\n  loBurn(t, lp);\n'],
      ['  groupsStep(dt);\n', '  groupsStep(dt);\n  loStep();\n  sqRefill();\n  aimStep();\n'],
      ['fuel cans are left outside the wire.`;', 'fuel cans are left outside the wire.${loSigns(lp)}${aimSigns(lp)}`;'],
      ["if (g) text = (g.text + ' ' + text).trim();", "if (g) text = (g.text + ' ' + text).trim() + loSignsNear(k);"],
      ['  if (p.truck && A !== TROOPS.police) want', '  sqRoles(p, want);\n  if (p.truck && A !== TROOPS.police) want'],
    ],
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
