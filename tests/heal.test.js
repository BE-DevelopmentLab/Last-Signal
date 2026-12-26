// Medicine on foot and what the view points at, without a screen. node heal.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `(()=>{S.solve=(m,c,cb)=>cb({text:m});return {newGame,teamOf,P,F,HEAL,LIFE,THINGS,fEnter,fStep,fLeave,lead,ROADS,woodAt,riverD,hAt,handsNear,handFirst,handsDo,houseAt,boxD,spotIn,HOUSES,openHouse,syncHouses,group,eatDay,hitMan,ensureFoes,S,get G(){return G}}})()`,
);
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const { F, P, HEAL } = L;
const open = L.ROADS.flat().find(o => [0, 60, 120].every(d => L.woodAt(o.x + d, o.y) < 0.1 && L.woodAt(o.x, o.y + d) < 0.1) && L.riverD(o.x, o.y) > 250);
let G, t;
function scene(meds = 2, who = ['BRAD', 'JAKE']) {
  G = L.newGame(7);
  L.group(who.map(L.teamOf));
  t = L.teamOf(who[0]);
  G.t = 13 * 60;
  for (const p of G.patrols) Object.assign(p, { x: 100, y: 100, path: [], mode: 'rest', until: 1e9, truck: false, dog: 0 });
  Object.assign(t, { x: open.x, y: open.y });
  t.carry.meds = meds;
  L.fEnter(t);
  F.say = () => {};
  t.drive = { x: 0, y: 0, gait: 'careful' };
  F.who = who[0].toLowerCase();
  L.fStep(1 / 30);
  return F.men.find(m => m.id === F.who);
}
const run = s => {
    for (let i = 0; i < s * 30 && F.t; i++) L.fStep(1 / 30);
  },
  med = m => L.handsNear().find(q => q.do === 'med:' + m.id),
  start = m => {
    F.tend = true;
    L.handsDo('med:' + m.id);
  };

// ---- Medicine ----
{
  let m = scene();
  check('nobody hurt: nothing is offered', !med(m));
  m.hp = 40;
  check('hurt: medicine for yourself is offered', !!med(m), med(m) && med(m).label);
  start(m);
  run(HEAL.secs / 2);
  F.tend = false;
  run(0.2);
  check('letting go early uses nothing', !F.deed && t.carry.meds === 2 && m.hp === 40);
  start(m);
  run(HEAL.secs + 0.3);
  check('held to the end it gives health back and uses one', m.hp === 40 + HEAL.hp && t.carry.meds === 1, `${m.hp}, ${t.carry.meds} left`);
  m.hp = 40;
  start(m);
  run(0.5);
  t.drive.x = 1;
  run(0.2);
  t.drive.x = 0;
  check('walking off stops it', !F.deed && t.carry.meds === 1);

  m = scene(0);
  m.hp = 40;
  check('without medicine it is not offered', !med(m));

  m = scene();
  const pal = F.men.find(q => q !== m);
  Object.assign(pal, { x: m.x + 6, y: m.y, hp: 30 });
  P(pal.id).wound = 2880;
  check('a teammate can be given it', /Jake/.test(med(pal).label), med(pal).label);
  start(pal);
  run(HEAL.secs + 0.3);
  check('and is better, with the wound treated', pal.hp === 30 + HEAL.hp && P(pal.id).treated && t.carry.meds === 1);
  L.fLeave();
  L.fEnter(t);
  L.fStep(1 / 30);
  check('and still is the next time', F.men.find(q => q.id === pal.id).hp === HEAL.eased);
  const again = F.men.find(q => q.id === pal.id);
  again.hp = 50;
  L.hitMan(again);
  check('until hit again', !P(pal.id).treated && !P(pal.id).eased);

  m = scene(2, ['EMILY', 'JAKE']);
  m.hp = 40;
  start(m);
  run(HEAL.secs * HEAL.medic + 0.3);
  check('a medic is quicker', m.hp === 40 + HEAL.hp);

  // under fire
  m = scene();
  m.hp = 40;
  const hot = F.hot;
  F.hot = () => true;
  start(m);
  run(HEAL.secs + 0.3);
  F.hot = hot;
  check('it works in a fight', m.hp === 40 + HEAL.hp);
}

// ---- What the view points at ----
{
  const m = scene();
  // the view over the shoulder, turned to a spot
  const look = (x, y, z = 4) => {
    const g = L.hAt(m.x, m.y),
      d0 = Math.hypot(x - m.x, y - m.y) || 1,
      c = { x: m.x - ((x - m.x) / d0) * 14, y: m.y - ((y - m.y) / d0) * 14, z: g + 11 },
      v = [x - c.x, y - c.y, g + z - c.z],
      n = Math.hypot(...v);
    F.gaze = { ...c, dx: v[0] / n, dy: v[1] / n, dz: v[2] / n };
  };
  const pal = F.men.find(q => q !== m);
  Object.assign(pal, { x: m.x + 7, y: m.y, hp: 30 });
  m.hp = 40;
  G.charges.push({ id: 991, x: m.x - 3, y: m.y, tr: null }, { id: 992, x: m.x, y: m.y + 7, tr: null });
  look(pal.x, pal.y, 6);
  check('looking at a teammate, they come first, though a charge is closer', L.handFirst().do === 'med:jake', L.handFirst().do);
  look(m.x - 3, m.y, 0);
  check('looking at one charge picks that one', L.handFirst().do === 'lift' && L.handFirst().x < m.x);
  look(m.x, m.y + 7, 0);
  check('and at the other, the other', L.handFirst().do === 'lift' && L.handFirst().y > m.y + 5);
  L.handsDo('lift');
  run(6);
  check('and that is the one it is done to', G.charges.length === 1 && G.charges[0].id === 991);
  G.charges = [];
  look(m.x - 2, m.y - 30, 8);
  check('looking at nothing, medicine goes to yourself', L.handFirst() && L.handFirst().self);
  m.hp = 100;
  check('and unhurt, nothing happens', !L.handFirst());
  F.gaze = null;
  check('without a screen it is the closest', L.handFirst().do === 'med:jake');

  // two things in a building
  L.S.choose = true;
  let pairs = 0,
    right = 0;
  for (const h of ['store', 'farmA', 'farmB', 'clinic'].map(k => L.HOUSES.find(o => o.b.kind === k)).filter(Boolean)) {
    L.openHouse(h);
    L.syncHouses();
    for (let i = -h.w + 1; i < h.w; i += 0.5)
      for (let j = -h.d + 1; j < h.d; j += 0.5) {
        F.gaze = null;
        Object.assign(m, L.spotIn(h.b, i, j));
        if (h.spots.some(s => L.boxD(s.box, m) < 1.5)) continue; // nobody can stand in a shelf
        const near = L.handsNear().filter(q => q.spot);
        if (near.length < 2) continue;
        for (const q of near) {
          pairs++;
          look(q.x, q.y, (L.THINGS[q.spot.kind].size[2] * L.LIFE) / 2);
          const got = L.handFirst();
          if (got && got.spot === q.spot) right++;
        }
      }
  }
  check('of two shelves side by side it is the one looked at', pairs > 0 && right > pairs * 0.97, `${right} of ${pairs}`);
}
console.log(bad ? `${bad} FAILED` : 'all ok');
process.exit(bad ? 1 : 0);
