// People taken by the enemy: held, found, got out, or lost after 48 hours. No screen: node captive.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {S,newGame,step,group,teamOf,drop,deliver,P,dist,order,setFree,heldAt,siteOf,siteNear,stopHold,takenNear,burnPost,fitGame,raidArrives,rescueOdds,papers,RESCUE,RAID,ONAIR,PLACE,F,fEnter,fStep,fLeave,handsNear,handsDo,use(g){G=g}}})()`,
);
const { RESCUE, dist } = L;
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const said = (G, re) => G.log.some(l => re.test(l.text)),
  true_ = (G, re) => G.truth.some(l => re.test(l.text));
// Emily is taken while out with Brad. quiet: no patrols about, and the questioning cannot end in an escape
function taken(seed, quiet = true, at = null) {
  L.ONAIR.escape = 0;
  L.S.raidAsk = false;
  const G = L.newGame(seed);
  if (quiet) for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000, path: [] });
  L.group([L.teamOf('EMILY'), L.teamOf('BRAD')]);
  const t = G.teams.find(q => q.people.includes('emily'));
  const from = at || { x: G.camp.x + 900, y: G.camp.y + 300 };
  Object.assign(t, { x: from.x, y: from.y, away: true, grace: 1e9, radio: null });
  G.t = 600;
  L.drop(t, L.P('emily'), 'captured');
  return { G, t, p: L.P('emily') };
}
const until = (G, t) => {
  while (G.t < t && !G.over) {
    G.camp.food = 40; // nobody starves in the meantime
    G.camp.batt = 9;
    L.step(0.5);
  }
};

{
  const { G, t, p } = taken(3);
  const c = { ...p.cap };
  check('48 hours, counted from the capture', c.until - c.t === 2880);
  check('held at a listening post or the truck stop', !!L.siteOf(c.site), c.site);
  check('nobody at camp knows before the report', !G.known.taken.emily);
  L.deliver(t);
  check('the report starts the clock, without the place', G.known.taken.emily.until === c.until && !G.known.taken.emily.at);
  check('not there yet: nobody to free', !L.heldAt(L.siteOf(c.site)).length);
  until(G, c.there + 370);
  check('where they are held becomes known', !!G.known.taken.emily.at && L.takenNear(L.siteOf(c.site)).length === 1);
  check('the keys go first, the camp does not', !G.en.camp);
  until(G, c.until - 5);
  check('questioned about the keys', true_(G, /was made to talk/));
  check('a warning before the end', said(G, /about 12 hours left/));
  check('no force before the 48 hours', p.st === 'captured' && !G.en.camp && !G.en.big);
  until(G, c.until + 2);
  check('lost after 48 hours', p.st === 'gone' && !G.known.taken.emily && said(G, /is lost\. 48 hours/));
  check('the force is meant for the camp', G.en.big && dist(G.en.camp, G.camp) < 1);
}
{
  // the camp moves away in time
  const { G, t, p } = taken(3, false);
  L.deliver(t);
  const old = { x: G.camp.x, y: G.camp.y },
    end = p.cap.until;
  until(G, end - 60);
  G.camp.x += 1500;
  Object.assign(t, { x: G.camp.x, y: G.camp.y });
  for (const q of G.teams) Object.assign(q, { x: G.camp.x, y: G.camp.y, tasks: [], path: [], hunt: null });
  G.en.camp = null;
  G.en.asm = null;
  G.en.raid = 0;
  for (const q of G.patrols) Object.assign(q, { mode: 'rest', until: G.t, hunt: null, order: null, out: 0, path: [], n: 5 });
  until(G, end + 1);
  check('told that the camp is no longer there', said(G, /We are no longer there/));
  check('it goes to where the camp was', !!G.en.camp && dist(G.en.camp, old) < 1);
  let n = 0,
    men = 0;
  while (G.t < end + 1440 && !G.over && !said(G, /raided it and found nobody/)) {
    L.step(0.5);
    const R = G.patrols.filter(q => ['gather', 'raid'].includes(q.mode));
    if (R.length >= n) {
      n = R.length;
      men = Math.max(
        men,
        R.reduce((s, q) => s + q.n, 0),
      );
    }
  }
  check('a large force: more patrols than a raid brings', n >= 2 && men >= 16, `${n} patrols, ${men} soldiers`);
  check('it finds an empty campsite', !G.over && said(G, /raided it and found nobody/));
}
{
  // a raid that was planned on the new camp goes on afterwards
  const { G, p } = taken(5, false),
    spot = { x: G.camp.x + 2000, y: G.camp.y };
  p.cap.until = G.t + 1;
  p.cap.there = p.cap.word = G.t;
  p.cap.word = G.t + 100;
  G.camp.x += 2000;
  for (const q of G.teams) Object.assign(q, { x: G.camp.x, y: G.camp.y, tasks: [], path: [] });
  G.en.camp = spot;
  G.en.raid = G.t + 900;
  until(G, G.t + 5);
  check('the force comes first', G.en.big && dist(G.en.next, spot) < 1);
  G.en.camp = null;
  G.en.asm = null;
  G.en.big = false;
  L.step(0.5);
  check('the other raid is still coming', dist(G.en.camp, spot) < 1 && !G.en.next);
}
{
  // got out by order
  let won = 0,
    far = 0;
  const N = 40;
  for (let i = 0; i < N; i++) {
    const { G, t, p } = taken(100 + i);
    L.deliver(t);
    until(G, p.cap.there + 1);
    const s = L.siteOf(p.cap.site);
    Object.assign(t, { x: s.x + 300, y: s.y, tasks: [], path: [] });
    G.reports.push({ id: 1, t: G.t, x: s.x, y: s.y, post: s.id, grade: 'A1', text: '' });
    L.order(t, { kind: 'rescue', x: s.x, y: s.y }, { byRunner: 1 });
    G.t = 1440 + 13 * 60;
    until(G, G.t + 60);
    if (p.st === 'captured') far++; // still daylight
    for (const end = G.t + 720; G.t < end && p.st === 'captured' && !G.over;) until(G, G.t + 0.5);
    if (p.st === 'ok') {
      won++;
      if (won === 1) {
        check('back with the group, hurt and with an empty weapon', t.people.includes('emily') && p.wound > 0 && p.ammo === 0 && !p.cap);
        check('and off the list', !G.known.taken.emily);
      }
    }
  }
  check('nobody goes in by day', far === N, `${far} of ${N}`);
  check('two people who watched first often succeed, not always', won > N * 0.4 && won < N * 0.95, `${won} of ${N}`);
}
{
  const { G, t, p } = taken(8);
  until(G, p.cap.there + 1);
  const other = [...G.posts, L.stopHold()].find(s => s.id !== p.cap.site),
    here = L.siteOf(p.cap.site);
  if (G.posts.includes(other)) L.burnPost(t, other);
  check('burning another post frees nobody', p.st === 'captured');
  L.setFree(t, L.heldAt(here));
  check('the right place does', p.st === 'ok');
}
{
  // papers and prisoners give the place away
  const { G, t, p } = taken(9);
  until(G, p.cap.there + 1);
  check('papers name the place', /Emily.* is held at/.test(L.papers(t, 'a desk') || ''));
  L.deliver(t);
  check('and it reaches the map with the report', !!G.known.taken.emily.at);
}
{
  // on foot
  const { G, t, p } = taken(11);
  until(G, p.cap.there + 1);
  const s = L.siteOf(p.cap.site);
  s.guards = 0;
  G.t = 1440 + 12 * 60;
  Object.assign(t, { x: s.x + 60, y: s.y + 60, tasks: [], path: [] });
  L.fEnter(t);
  for (let i = 0; i < 20; i++) L.fStep(1 / 30);
  const c = L.F.tied[0];
  check('on foot they sit there, tied up', !!c && dist(c, s) < 60);
  check('and are seen from close by', c && c.seen);
  Object.assign(L.F.men[0], { x: c.x + 5, y: c.y });
  for (let i = 0; i < 5; i++) L.fStep(1 / 30);
  const q = L.handsNear().find(o => o.do === 'free');
  check('E cuts them loose', !!q && /Emily/.test(q.label));
  L.handsDo('free');
  for (let i = 0; i < 30 * (RESCUE.cut + 1); i++) L.fStep(1 / 30);
  check('and they walk out with you', p.st === 'ok' && L.F.men.some(m => m.id === 'emily') && !L.F.tied.length);
  L.fLeave();
}
{
  // saves: in the middle, and from before there was a rescue
  const { G, t, p } = taken(12);
  L.deliver(t);
  delete p.cap;
  delete G.known.taken;
  delete G.en.force;
  const H = JSON.parse(JSON.stringify(G));
  L.use(H);
  L.fitGame(H);
  const q = H.people.find(o => o.id === 'emily');
  check('an old save gives them 48 hours', q.cap.until === H.t + 2880 && !!H.known.taken.emily);
  until(H, q.cap.until + 5);
  check('and plays on to the end of them', q.st === 'gone');
}
console.log(bad ? bad + ' failed' : 'all passed');
process.exit(bad ? 1 : 0);
