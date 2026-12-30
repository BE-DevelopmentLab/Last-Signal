// The commander's intent, for the Unreal game (Brad, Dec 29, 2026). Loaded after learn.js; the calls are in squads-hooks.js.
// Every day or two the colonel picks one aim, and the patrol, the ambushes and the searches serve it. He decides from what his people
// have seen and passed on (G.en.spots, G.lore), never from where you are. The numbers are Claude's.
// True: G.aim, which is saved. Your people learn of it from his radio orders, from papers and prisoners, and from what a post looks like
const INTENT = {
  on: typeof TRUE_SCALE === 'undefined' || !!TRUE_SCALE,
  lasts: [1440, 2880],
  wake: 12, // alert from which he does more than have them walk their round
  // how much each man likes each aim. choe: the major who follows him
  ri: { camp: 1, road: 1, towns: 0.7, trap: 1, sit: 1 },
  choe: { camp: 0.6, road: 0.8, towns: 1.6, trap: 1.8, sit: 0.4 },
  again: 0.4, // the same aim twice in a row is this much less likely
  area: 1900, // how wide a part of the valley they search for the camp
  trap: { off: [260, 420], delay: [30, 120] },
  after: [60, 240], // minutes until a town is searched, or a road is watched
};
const INTENTS = {
  camp: { radio: a => 'ALL PATROLS SEARCH ROUND ' + inWords(a), says: a => `find our camp. They are searching the country round ${locName(a)}` },
  road: { radio: () => 'KEEP THE ROAD OPEN GUARD THE TRUCKS', says: () => 'protect the road. They are waiting where the trucks were stopped' },
  towns: { radio: a => 'CUT THEM OFF FROM ' + inWords(a), says: a => `cut us off from the towns, ${locName(a)} first` },
  trap: { radio: a => 'STAY HIDDEN NEAR ' + inWords(a), says: a => `bait us. Soldiers lie hidden beside the post at ${locName(a)}` },
  sit: { radio: () => 'ALL PATROLS COME IN AND REST', says: () => 'pull everyone in after their losses. The valley will be quiet for a day or so' },
};
const aimMan = () => {
    const me = G.named && G.named.ri;
    return !me || me.st !== 'dead' ? 'ri' : me.after ? 'choe' : null;
  },
  aimNow = k => (INTENT.on && G.aim && G.aim.kind === k && G.aim.till > G.t ? G.aim : null),
  aimRoll = (k, r) => loRoll(G.t + k * 101, r);
function aimPick(who) {
  const raids = loOf().raids.filter(r => r.told <= G.t && G.t - r.t < 5760),
    spots = (G.en.spots || []).filter(q => G.t - q.t < ENEMY.recall),
    posts = raids.filter(r => r.kind === 'post'),
    trucks = raids.filter(r => r.kind === 'convoy'),
    lost = G.patrols.filter(p => p.out > G.t).length,
    seen = spots.concat(raids).sort((a, b) => b.t - a.t)[0],
    bait = posts.map(r => G.posts.find(p => p.id === r.id)).find(p => p && p.guards > 0),
    town = seen && G.towns.map(o => PLACE[o.id]).sort((a, b) => dist(a, seen) - dist(b, seen))[0],
    want = {
      camp: seen ? 1 + spots.length * 0.4 : 0,
      road: trucks.length * 1.5,
      towns: town && raids.length ? 0.9 : 0,
      trap: bait ? posts.length * 0.9 : 0,
      sit: lost * 3 + (raids.filter(r => G.t - r.t < 2880).length > 2 ? 1.5 : 0),
    },
    L = Object.keys(want).map(k => [k, want[k] * INTENT[who][k] * (G.aim && G.aim.kind === k ? INTENT.again : 1)]);
  let v = aimRoll(1, [0, 1]) * L.reduce((s, q) => s + q[1], 0);
  const kind = (L.find(q => q[1] > 0 && (v -= q[1]) <= 0) || [])[0];
  if (!kind) return null;
  const at = { camp: seen, road: trucks[trucks.length - 1], towns: town, trap: bait, sit: PLACE.TRUCKSTOP }[kind];
  return { kind, x: at.x, y: at.y };
}
function aimStep() {
  if (!INTENT.on || G.t < (G.aimT || 0)) return;
  G.aimT = G.t + 10;
  const who = aimMan();
  if (!who || (G.en.alert < INTENT.wake && !loOf().raids.some(r => r.told <= G.t && G.t - r.t < 5760))) {
    if (G.aim && G.aim.till <= G.t) G.aim = null;
    return;
  }
  if (!G.aim || G.aim.till <= G.t || G.aim.who !== who) {
    const q = aimPick(who);
    G.aim = q && { ...q, who, from: G.t, till: G.t + aimRoll(2, INTENT.lasts) };
    if (!q) return;
    truth(`${who === 'ri' ? 'The colonel' : 'The major'} meant to ${INTENTS[q.kind].says(q)}.`);
    enemyTalk('SEVENTEEN ' + INTENTS[q.kind].radio(q), q, 'AIM');
  }
  const a = G.aim;
  if (a.done) return;
  if (a.kind === 'trap') {
    const h = aimRoll(3, [0, 6.28]),
      r = aimRoll(4, INTENT.trap.off),
      at = { x: clamp(a.x + Math.sin(h) * r, 80, W - 80), y: clamp(a.y + Math.cos(h) * r, 80, W - 80) },
      p = dispatch(at, 60, 'ambush', aimRoll(5, INTENT.trap.delay));
    if (p) Object.assign(a, { done: true, hid: { ...at, id: p.id } });
  } else if (a.kind === 'road') a.done = !!dispatch(a, 100, 'ambush', aimRoll(5, INTENT.after));
  else if (a.kind === 'towns') {
    if (G.t < (G.en.nextSweep || 0)) return;
    a.done = !!dispatch(a, 150, 'sweep', aimRoll(5, INTENT.after));
    if (a.done) G.en.nextSweep = G.t + 2880;
  } else a.done = true;
}
// Where a patrol goes next, if the aim says so
function aimStop(p) {
  if (!sqIs(p) || p.convoy) return null;
  if (aimNow('sit')) return { x: PLACE.TRUCKSTOP.x, y: PLACE.TRUCKSTOP.y };
  const a = aimNow('camp');
  if (!a) return null;
  a.leg = (a.leg || 0) + 1;
  const near_ = roundOf(p).filter(q => dist(q, a) < INTENT.area && dist(q, p) > 200);
  if (near_.length && a.leg % 2) return near_[a.leg % near_.length];
  const h = a.leg * 2.4,
    r = INTENT.area * Math.sqrt(((a.leg * 0.618) % 1) * 0.9 + 0.1);
  return { x: clamp(a.x + Math.sin(h) * r, 80, W - 80), y: clamp(a.y + Math.cos(h) * r, 80, W - 80) };
}
// Papers on a dead leader, or what a prisoner says
function aimPapers(t, where) {
  const a = INTENT.on && G.aim && G.aim.till > G.t ? G.aim : null;
  if (!a || a.read) return null;
  a.read = true;
  const text = `Orders from ${where}, signed Seventeen: they mean to ${INTENTS[a.kind].says(a)}.`;
  observe(t, { kind: 'fact', x: a.x, y: a.y, tone: 'warn', say: 'THEIR ORDERS READ', text });
  return text;
}
// A careful look at a post shows that something is wrong
function aimSigns(lp) {
  const a = aimNow('trap');
  if (!a || !a.hid || !lp || dist(a, lp) > 100) return '';
  const p = G.patrols.find(q => q.id === a.hid.id);
  return p && p.mode === 'ambush' && dist(p, a.hid) < 250 ? ` Many fresh boot prints go into the woods to the ${compass(lp, a.hid)}, and none come out.` : '';
}
