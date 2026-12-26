// Family moments: talks by the fire, arguments over risky orders, grief, and who begs to go on the rescue. No screen: node family.test.js
const fs = require('fs'),
  L = require('./load.js')(
    ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
    `(()=>{S.solve=(m,c,cb)=>cb({text:m});S.kin=true;return {S,newGame,step,order,group,teamOf,teamWith,drop,deliver,P,dist,setFree,takeAway,knowTaken,siteOf,rescueOdds,fitGame,kinStep,kinArgue,kinLines,kinChoices,kinChoose,kinNote,kinWords,spouseOf,knownLost,mourns,moodMorning,atCabin,isIdle,atCamp,ONAIR,KIN,PEOPLE,PLACE,use(g){G=g}}})()`,
  );
const { KIN, P, PLACE } = L;
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const said = (G, re) => G.log.some(l => re.test(l.text));
// A game with no patrols about, at a day and an hour
function fresh(seed = 5, d = 1, h = 12) {
  L.ONAIR.escape = 0;
  const G = L.newGame(seed);
  for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000, path: [] });
  G.t = (d - 1) * 1440 + h * 60;
  return G;
}
const pass = (G, mins) => {
  const end = G.t + mins;
  while (G.t < end && !G.over) {
    G.camp.food = Math.max(G.camp.food, 20);
    G.camp.batt = 9;
    L.step(0.5);
  }
};
const moods = G => Object.fromEntries(G.people.map(p => [p.id, p.mood]));
const plain = s => !/[{}]|undefined|null|NaN|—/.test(s);

{
  const pairs = KIN.couples.flat();
  check('six people, three couples', pairs.length === 6 && L.PEOPLE.every(p => L.spouseOf(L.spouseOf(p.id)) === p.id));
}
{
  // every talk, every answer: words complete, mood moves, heard once
  let ok = true,
    n = 0;
  for (const [key, T] of Object.entries(KIN.talks))
    for (let i = 0; i < T.ask.length; i++) {
      const G = fresh();
      G.camp.food = 20;
      const m = (G.kin.now = { kind: 'talk', key, ids: T.who && T.who.length > 1 ? [...T.who] : ['rachel', 'jake'], t: G.t, until: G.t + 100 }),
        words = [...L.kinLines(m).map(l => l[1]), ...L.kinChoices(m).flatMap(c => [c.label, c.note])],
        was = moods(G),
        a = L.kinChoose(i);
      n++;
      if (!words.every(plain) || !a || !plain(a[1]) || !G.kin.said[key] || G.kin.now || JSON.stringify(was) === JSON.stringify(moods(G))) {
        ok = false;
        console.log(key, i, words, a);
      }
    }
  check('every talk can be answered, and does something', ok, n + ' answers');
}
{
  const G = fresh(5, 2, 18.9);
  pass(G, 15);
  const m = G.kin.now;
  check('in the evening somebody sits up', !!m && m.kind === 'talk' && m.key === 'cabin' && said(G, /still up by the stove/), m && m.key);
  L.kinChoose(0);
  pass(G, 200);
  check('one evening, one talk', !G.kin.now);
  let n = 0;
  for (let d = 0; d < 6; d++) {
    pass(G, 1440 - (G.t % 1440) + 20 * 60);
    if (G.kin.now) {
      n++;
      L.kinChoose(0);
    }
  }
  check('they come rarely', n >= 1 && n <= 3, n + ' in six days');
}
{
  // what happened comes first, and a raid where someone was lost is no evening for peaches
  const G = fresh(5, 6, 18.9);
  L.kinNote('raid');
  pass(G, 15);
  check('after a raid they talk about the raid', G.kin.now && G.kin.now.key === 'raid', G.kin.now && G.kin.now.key);
  const H = fresh(5, 6, 18.9);
  H.camp.operator = null;
  L.kinNote('raid');
  L.drop(L.teamWith(P('derek')), P('derek'), 'gone');
  H.teams = H.teams.filter(t => t.people.length);
  H.log.push({ t: H.t, kind: 'bad', text: 'DEREK: Derek Marsh is dead.' });
  pass(H, 15);
  const none = !H.kin.now;
  pass(H, 30);
  check('but not when one of them was lost', none && H.kin.now && H.kin.now.kind === 'grief', H.kin.now && (H.kin.now.key || H.kin.now.kind));
}
{
  const G = fresh();
  L.S.kin = false;
  G.t = 1440 + 20 * 60;
  pass(G, 30);
  L.order(L.teamOf('BRAD'), { kind: 'sabotage', ...G.posts[0] });
  check('nothing happens where nobody can answer', !G.kin.now && !L.kinArgue([L.teamOf('BRAD')]));
  L.S.kin = true;
}
// ---- Arguments
const sent = (who, kind, x = {}) => {
  const G = fresh(5, 3, 12);
  Object.assign(P(who), x);
  const t = L.teamWith(P(who));
  L.order(t, [{ kind, x: G.posts[0].x, y: G.posts[0].y }, { kind: 'return' }]);
  return { G, t, m: L.kinArgue([t]) };
};
{
  const { G, t, m } = sent('brad', 'sabotage');
  check('a dangerous order: the wife objects', m && m.ids[0] === 'emily' && m.ids[1] === 'brad' && m.why === 'danger');
  check(
    'in whole sentences',
    L.kinLines(m).every(l => plain(l[1])),
    L.kinLines(m)[0][1],
  );
  const was = P('emily').mood;
  L.kinChoose('go');
  check('overruled: Brad still goes, and she is unhappy', t.tasks.length === 2 && P('emily').mood < was);
  Object.assign(t, { x: t.x + 600, tasks: [], path: [], away: true });
  L.kinStep();
  const low = P('emily').mood;
  Object.assign(t, { x: G.camp.x, y: G.camp.y, away: false });
  L.kinStep();
  check('home in one piece: made up', P('emily').mood > low && !G.kin.stake.brad && said(G, /back in one piece/));
  L.order(t, { kind: 'sabotage', ...G.posts[0] });
  check('no second argument the same day', !L.kinArgue([t]));
}
{
  const { G, t } = sent('jake', 'sabotage');
  L.kinChoose('along');
  check('Rachel goes too, and the radio is empty', t.people.includes('rachel') && t.tasks.length === 2 && G.camp.operator === null && G.teams.length === 5);
}
{
  const { G, t, m } = sent('derek', 'move', { wound: 900 });
  check('sending out someone who is hurt', m && m.why === 'hurt' && m.ids[0] === 'amanda');
  L.kinChoose('off');
  check('called off', !t.tasks.length && L.isIdle(t));
  check('nobody minds an ordinary errand', !sent('derek', 'forage').m);
}
{
  const { G, t } = sent('brad', 'sabotage');
  L.kinChoose('go');
  const was = P('emily').mood;
  Object.assign(t, { x: t.x + 900, away: true, tasks: [] });
  G.teams.push(G.teams.shift());
  L.drop(t, P('brad'), 'captured');
  L.deliver(t);
  G.teams = G.teams.filter(q => q.people.length);
  L.kinStep();
  check('taken after all: she told you so', said(G, /Emily Marsh told you not to send Brad/) && P('emily').mood < was - 9);
}
// ---- The rescue
function taken() {
  const G = fresh(9, 3, 9);
  L.group([L.teamOf('EMILY'), L.teamOf('DEREK')]);
  const t = L.teamWith(P('derek'));
  Object.assign(t, { x: G.camp.x + 900, y: G.camp.y, away: true });
  L.drop(t, P('emily'), 'captured');
  t.id = 'DEREK';
  Object.assign(t, { x: G.camp.x, y: G.camp.y, away: false });
  return { G, t };
}
{
  const { G, t } = taken();
  L.kinStep();
  check('nobody begs before the news is home', !G.kin.now && !G.known.taken.emily);
  L.deliver(t);
  L.kinStep();
  const m = G.kin.now;
  check('then Brad does', m && m.kind === 'plea' && m.ids[0] === 'brad' && m.about === 'emily');
  check(
    'nobody knows where yet, and the words say so',
    L.kinLines(m).some(l => /do not even know where they have her/.test(l[1])) && L.kinLines(m).every(l => plain(l[1])),
  );
  L.kinChoose('yes');
  L.kinStep();
  check('no clock runs on the promise until the place is known', !G.kin.plea.emily.by);
  const c = P('emily').cap,
    s = L.siteOf(c.site);
  L.knowTaken(P('emily'), s);
  L.kinStep();
  check('then it does', G.kin.plea.emily.by > G.t);
  const b = L.teamWith(P('brad')),
    plain_ = L.rescueOdds(L.teamWith(P('amanda')), s).ch;
  G.t = c.there + 1;
  L.kinStep();
  G.reports = [];
  const with_ = L.rescueOdds({ ...b, obs: [] }, s).ch,
    soldier = 0.15;
  check('a rescue goes better with the husband', Math.abs(with_ - plain_ - KIN.plea.odds - soldier) < 0.001, with_ + ' ' + plain_);
  L.order(b, [{ kind: 'rescue', x: s.x, y: s.y }]);
  L.kinStep();
  check('sent: the promise is kept', G.kin.plea.emily.gone);
  Object.assign(b, { x: s.x, y: s.y, tasks: [], away: true });
  L.setFree(b, [P('emily')]);
  L.kinStep();
  check('nothing at camp until they are back', !!G.kin.plea.emily);
  const was = P('brad').mood;
  Object.assign(b, { x: G.camp.x, y: G.camp.y, away: false });
  L.kinStep();
  check('home together', !G.kin.plea.emily && P('brad').mood >= Math.min(100, was + 14) && said(G, /went and got Emily/));
}
{
  const { G, t } = taken();
  L.deliver(t);
  L.knowTaken(P('emily'), L.siteOf(P('emily').cap.site));
  L.kinStep();
  L.kinChoose('yes');
  L.kinStep();
  const was = P('brad').mood;
  G.t = G.kin.plea.emily.by + 5;
  L.kinStep();
  check('a broken promise', said(G, /You said I could go/) && P('brad').mood === was + KIN.plea.broken);
}
{
  const { G, t } = taken();
  L.deliver(t);
  L.kinStep();
  L.kinChoose('no');
  L.kinStep();
  check('refused, and quiet', !G.kin.now);
  G.t = G.known.taken.emily.until - 15 * 60;
  L.kinStep();
  check('asks once more near the end', G.kin.now && G.kin.now.again === 'no', JSON.stringify(G.kin.now));
  L.kinChoose('no');
  const was = P('brad').mood;
  P('emily').cap.there = G.t;
  G.t = G.known.taken.emily.until + 1;
  L.step(0.5);
  L.kinStep();
  check('lost: he was never sent', P('emily').st === 'gone' && said(G, /was never sent to get Emily/) && P('brad').mood < was - 10);
  check('and he mourns her', L.mourns(P('brad')) && L.mourns({ id: 'derek' }) === false);
}
// ---- Grief
function dead(d = 4, h = 12) {
  const G = fresh(3, d, h),
    t = L.teamWith(P('derek'));
  L.drop(t, P('derek'), 'gone');
  G.teams = G.teams.filter(q => q.people.length);
  G.camp.operator = null;
  return { G, t };
}
{
  const { G, t } = dead();
  L.kinStep();
  check('no grief before the news', !L.mourns(P('amanda')) && !G.kin.now);
  L.deliver(t);
  L.kinStep();
  check('his wife, brother and sister mourn', ['amanda', 'brad', 'rachel'].every(i => L.mourns(P(i))) && !L.mourns(P('jake')));
  P('amanda').mood = P('jake').mood = 40;
  L.moodMorning();
  check('it does not pass by itself', P('jake').mood > P('amanda').mood, `${P('jake').mood} ${P('amanda').mood}`);
  G.t += 40;
  L.kinStep();
  const m = G.kin.now;
  check('she sits by the stove', m && m.kind === 'grief' && m.ids[0] === 'amanda' && L.kinLines(m).every(l => plain(l[1])));
  const was = moods(G);
  L.kinChoose('bye');
  check('a marker, and everyone is there', G.kin.graves.length === 1 && P('jake').mood === was.jake + KIN.grief.bye);
  G.t = (Math.floor(G.t / 1440) + 4) * 1440 + 19.5 * 60;
  L.kinStep();
  check('days later there is the coat', G.kin.now && G.kin.now.kind === 'table' && /his coat/.test(L.kinLines(G.kin.now)[0][1]));
  L.kinChoose(0);
  L.kinStep();
  check('and then it is over', !G.kin.now || G.kin.now.kind === 'talk');
}
for (const kept of [true, false]) {
  const { G, t } = dead();
  L.deliver(t);
  L.kinStep();
  G.t += 40;
  L.kinStep();
  L.kinChoose('time');
  const was = P('amanda').mood,
    q = L.teamWith(P('amanda'));
  if (kept) G.t += 2890;
  else Object.assign(q, { x: q.x + 500, away: true, tasks: [{ kind: 'forage', x: q.x + 900, y: q.y }] });
  L.kinStep();
  check(
    kept ? 'time given' : 'time promised, and not given',
    kept ? P('amanda').mood === was + 14 : P('amanda').mood === was - 14 && said(G, /You told Amanda/),
  );
}
{
  // saves: a moment that waits, and a game from before there were any
  const G = fresh(5, 2, 18.9);
  pass(G, 15);
  const g = JSON.parse(JSON.stringify(G));
  L.fitGame(g);
  L.use(g);
  check('a moment is still there after loading', !!g.kin.now && !!L.kinChoose(0));
  const old = JSON.parse(fs.readFileSync(__dirname + '/old-save.json', 'utf8'));
  L.fitGame(old);
  L.use(old);
  check('a game from before this has none yet', !!old.kin && !old.kin.now);
  const H = dead().G,
    h = JSON.parse(JSON.stringify(H));
  delete h.kin;
  L.fitGame(h);
  L.use(h);
  h.log.push({ t: h.t, text: 'Derek Marsh is dead.' });
  h.t += 100;
  L.kinStep();
  check('old losses are not mourned again', !h.kin.now);
}
{
  // chance here does not disturb the rest: the same game with and without, as long as nobody answers
  const run = kin => {
    L.S.kin = kin;
    const G = L.newGame(77);
    for (let i = 0; i < 5000; i++) L.step(0.5);
    return JSON.stringify([G.rs, G.patrols, G.teams, G.people]);
  };
  check('the rest of the game goes as it would have', run(true) === run(false));
}
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
