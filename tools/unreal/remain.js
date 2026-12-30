// What stays where it fell: the dead, with what is still on them. Trees and wrecks stay too, see raidblock.js. Loaded after blocks.js.
// G.bodies: { x, y, h, kind, w, role, foe, kit, on, empty, hid, t (when), due (when soldiers come for it) }
const REMAIN = {
  days: 3,
  most: 40, // on the whole map
  see: { day: 140, night: 45 }, // map metres within which a patrol that comes past may find one
  find: 0.12, // chance for each half minute in which it could, in the open
  brush: 0.25, // the share of that in thick brush, and hid: for one that was dragged out of sight
  hid: 0.08,
  fetch: [180, 420], // minutes until they come and carry it away
  back: 1.6, // of FIELD.meet: how far round you they are people's bodies again
};
const remains = () => (G.bodies = G.bodies || []);
const bodyKeep = b => {
  const { x, y, h, kind, who, w, role, vest, foe, kit, look, empty, hid, on, found, quiet, open } = b;
  return JSON.parse(JSON.stringify({ x, y, h, kind, who, w, role, vest, foe, kit, look, empty, hid, on, found, quiet, open, t: b.t ?? G.t, due: b.due }));
};
// Patrols on the map come upon them
function remainStep(dt) {
  if (!G.bodies || !G.bodies.length) return;
  const old = G.t - REMAIN.days * 1440;
  G.bodies = G.bodies.filter(b => b.t > old && !(b.due && G.t >= b.due));
  if (G.bodies.length > REMAIN.most) G.bodies.splice(0, G.bodies.length - REMAIN.most);
  for (const b of G.bodies) {
    if (!b.foe || b.due) continue;
    const r = isNight() ? REMAIN.see.night : REMAIN.see.day,
      p = G.patrols.find(q => !q.out && !q.fight && !q.ride && dist(q, b) < r);
    if (!p || R() > REMAIN.find * dt * 2 * (b.hid ? REMAIN.hid : lerp(1, REMAIN.brush, brushAt(b.x, b.y)))) continue;
    // everyone who lies about here is found with it
    for (const o of G.bodies) if (o.foe && !o.due && !o.hid && dist(o, b) < 150) o.due = G.t + rr(...REMAIN.fetch);
    b.due = b.due || G.t + rr(...REMAIN.fetch);
    if (b.found) continue;
    b.found = true;
    alertUp(ENEMY.up.kill);
    heat(b, 30);
    bheat(b, 20);
    dispatch(b, 250, 'search', rr(4, 15));
    truth(`${p.id} patrol found their dead near ${locName(b)}.`);
  }
}
step = (old => dt => {
  old(dt);
  if (G && !G.over) remainStep(dt);
})(step);
if (typeof fStep === 'function') {
  // the dead of the place you come to lie there again
  const lieHere = t => {
    if (F.range || STAGE) return;
    const near_ = remains().filter(b => dist(b, t) < FIELD.meet * REMAIN.back);
    if (!near_.length) return;
    G.bodies = G.bodies.filter(b => !near_.includes(b));
    for (const b of near_) F.bodies.push({ ...b, t0: F.s - 1e4, was: { x: b.x, y: b.y, h: b.h, dead: true, role: b.role, gun: b.w }, lain: true });
  };
  let last = null;
  fEnter = (old => t => {
    old(t);
    lieHere(t);
    last = { x: t.x, y: t.y };
  })(fEnter);
  fStep = (old => dt => {
    old(dt);
    const L = F.t && lead();
    if (L && last && dist(L, last) > FIELD.meet * 0.4) {
      last = { x: L.x, y: L.y };
      lieHere(L);
    }
  })(fStep);
  fLeave = (old => () => {
    const B = F.t && !F.range && !STAGE ? F.bodies.map(bodyKeep) : [];
    old();
    F.bodies = [];
    remains().push(...B);
    if (G.bodies.length > REMAIN.most) G.bodies.splice(0, G.bodies.length - REMAIN.most);
  })(fLeave);
}
