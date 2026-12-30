// The enemy learns your style, for the Unreal game. Loaded after the rule files and squads.js; the calls are in squads-hooks.js.
// Decided by Brad (Dec 29, 2026): after about three alike raids the next post is ready for it, slowly, and with signs you can see before you attack.
// Changing the hour, the side or the way you open keeps them guessing. The numbers are Claude's.
// True: G.lore, which is saved. Nobody on your side is told it: it shows in what scouts and towns report
const LO = {
  on: typeof TRUE_SCALE === 'undefined' || !!TRUE_SCALE,
  hint: 2, // raids alike before they begin to talk about it, and before they act
  need: 3,
  of: 4, // among this many of the last ones they know about
  fades: 10080, // a week
  apart: 90, // minutes: what happens within this of the first shot is one raid
  wide: 0.87, // radians: this close together is the same side
  radio: [30, 120], // minutes until the others hear of it from people who got away, by radio and on foot
  runner: [360, 1440],
  scene: [240, 720], // and until somebody has read the traces, if nobody got away
  spread: [360, 1080], // from the third raid until the posts have changed
  long: 200, // from this far, a first shot counts as a sniper
  sharp: 1.3, // how much further they see where they expect you, and the share where they do not
  dull: 0.7,
  tired: 0.8,
  toward: 0.6, // share of the guards on the side they expect
  trap: { off: 1100, reach: 4500, delay: [5, 15], every: 1440 },
};
const loOf = () => (G.lore = G.lore || { raids: [], ready: {}, said: {} }),
  loRoll = (k, r) => lerp(r[0], r[1], mulberry(((G.seed | 0) * 31 + Math.floor(k) * 7919) | 0)()),
  loTurn = (a, b) => Math.abs(wrap(a - b)),
  loHour = () => (isNight() ? 'night' : 'day'),
  loArmy = p => LO.on && !!p && (p.army || (p.lp && p.lp.army) || 'coalition') === 'coalition' && !p.law && !p.town && !p.band && !p.raid,
  loKind = p => (p.convoy ? 'convoy' : p.lp ? 'post' : 'patrol');

// ---- What happened, as the enemy could know it ----
function loNote(at, kind, id, more) {
  const M = loOf(),
    last = M.raids[M.raids.length - 1];
  if (last && G.t - last.t < LO.apart) return (Object.assign(last, more.open === 'quiet' ? {} : { loud: true }), last);
  const r = { t: G.t, x: at.x, y: at.y, kind, id, hour: loHour(), side: null, open: null, out: null, told: G.t + loRoll(G.t, LO.scene), scene: true, ...more };
  M.raids.push(r);
  M.raids = M.raids.slice(-12);
  loExit(r);
  return r;
}
// The first shot of a fight that your people began
function loAlarm(p, why) {
  if (!loArmy(p)) return;
  if (why === 'seen') return loCaught(p);
  const L = lead(),
    at = p.lp || p;
  if (!L) return;
  const shot = [...F.shots].reverse().find(s => !s.foe && F.s - s.t < 1),
    far = shot ? dist({ x: shot.x0, y: shot.y0 }, at) : 0,
    open = !shot ? 'charge' : far > LO.long * (typeof FOOT_K === 'undefined' ? 1 : FOOT_K) ? 'sniper' : 'rush';
  const r = loNote(at, loKind(p), p.id, { side: headTo(at, L), open });
  // somebody lived to tell it, until the last of them falls: loGone
  if (r.scene) Object.assign(r, { scene: false, told: G.t + loRoll(G.t, G.posts.some(q => q.down < G.t) ? LO.radio : LO.runner) });
}
// Killed without a sound. They find the body, not where you came from
const loQuiet = p => loArmy(p) && loNote(p.lp || p, loKind(p), p.id, { open: 'quiet' });
// A post burned by order from the map
function loBurn(t, lp) {
  if (!LO.on) return;
  const last = loOf().raids.slice(-1)[0];
  if (last && G.t - last.t < LO.apart) return;
  loNote(lp, 'post', lp.id, { open: t ? 'rush' : 'charge', side: t && loOf().near?.[t.id]?.id === lp.id ? headTo(lp, loOf().near[t.id]) : null });
}
// Nobody is left of them: whoever would have told it is dead, and only the traces speak
function loGone(p) {
  if (!LO.on) return;
  for (const r of loOf().raids)
    if (r.id === p.id && r.told > G.t && !r.scene) Object.assign(r, { scene: true, side: null, out: null, told: G.t + loRoll(G.t, LO.scene) });
}

// ---- What they make of it ----
const loKnown = () =>
  loOf()
    .raids.filter(r => r.told <= G.t && G.t - r.t < LO.fades)
    .slice(-LO.of);
// How many of the last raids they know of were like the newest one
function loAlike(k) {
  const L = loKnown().filter(r => r[k] != null),
    a = L[L.length - 1];
  if (!a) return { n: 0 };
  const n = L.filter(r => (typeof a[k] === 'number' ? loTurn(r[k], a[k]) < LO.wide : r[k] === a[k])).length;
  return { n, v: a[k], at: a };
}
const loReady = k => {
  const q = LO.on && G.lore && G.lore.ready[k];
  return q && q.from <= G.t ? q : null;
};
const LO_TALK = {
  side: q => `that whoever hits them always comes from the ${loWay(q.v)}`,
  hour: q => (q.v === 'night' ? 'that it always happens at night' : 'that it always happens in broad daylight'),
  open: q =>
    ({
      sniper: 'about a rifle that shoots from far off',
      quiet: 'about men found dead whom nobody heard fall',
      charge: 'about bombs before every attack',
      rush: 'that the attackers always come in close',
    })[q.v],
  kind: q =>
    ({ convoy: 'that the trucks are always the target', post: 'that the posts are always the target', patrol: 'that patrols are always the target' })[q.v],
  out: q => `that the attackers always get away to the ${loWay(q.v)}`,
};
const loWay = a => compass({ x: 0, y: 0 }, { x: Math.sin(a) * 1000, y: Math.cos(a) * 1000 });
function loStep() {
  if (!LO.on || G.t < (loOf().next || 0)) return;
  const M = G.lore;
  M.next = G.t + 10;
  // from which side each group came up to a post, for attacks by order from the map
  M.near = M.near || {};
  for (const t of G.teams) {
    const p = G.posts.find(q => dist(q, t) < 1500);
    if (p && dist(p, t) > 350) M.near[t.id] = { id: p.id, x: t.x, y: t.y };
  }
  // which way your people went, if anybody was left to see it
  for (const r of M.raids)
    if (!r.scene && r.out == null && !r.left && G.t - r.t > 12) {
      r.left = true;
      const t = G.teams.filter(q => dist(q, r) < 3000 && !(G.camp && dist(q, G.camp) < 300)).sort((a, b) => dist(a, r) - dist(b, r))[0];
      if (t && dist(t, r) > 60) r.out = headTo(r, t);
    }
  for (const k of ['side', 'hour', 'open', 'kind', 'out']) {
    const q = loAlike(k),
      now = M.ready[k],
      same = now && (typeof q.v === 'number' ? loTurn(now.v, q.v) < LO.wide : now.v === q.v);
    if (q.n >= LO.need && !same) {
      M.ready[k] = { v: q.v, from: G.t + loRoll(G.t + k.length, LO.spread) };
      truth(`The enemy noticed a habit (${k}) and got ready for it.`);
    } else if (now && q.n < LO.hint) delete M.ready[k];
    // their talk reaches a town that trusts you, before they have acted on it
    if (q.n >= LO.hint && LO_TALK[k](q) && !(M.said[k] > G.t - LO.fades)) {
      const o = G.towns.find(townCall);
      if (o) {
        M.said[k] = G.t;
        townSays(o, `The soldiers talk ${LO_TALK[k](q)}.`, 'WORD FROM A FRIEND', 'warn');
      }
    }
  }
  const c = loReady('kind');
  if (c && c.v === 'convoy' && !(M.guardT > G.t - LO.trap.every)) {
    const at = M.raids.filter(r => r.kind === 'convoy').pop();
    if (at && dispatch(at, 100, 'ambush', loRoll(G.t, LO.trap.delay))) M.guardT = G.t; // they wait where you like to stop it
  }
}
// They cut you off on the way you always leave
function loExit(r) {
  const q = loReady('out');
  if (!q) return;
  const at = { x: clamp(r.x + Math.sin(q.v) * LO.trap.off, 80, W - 80), y: clamp(r.y + Math.cos(q.v) * LO.trap.off, 80, W - 80) };
  if (dispatch(at, 90, 'ambush', loRoll(G.t, LO.trap.delay), LO.trap.reach)) r.cut = true;
}

// ---- What it changes at a post ----
// Most of them stand on the side they expect you, so the other side is thin
function loPost(p, i) {
  const s = sentry(i),
    q = loArmy(p) && loReady('side'),
    pairs = loArmy(p) && loReady('open')?.v === 'quiet';
  if (pairs && i % 2) {
    const f = F.foes.find(o => o.p === p.id && o.i === i - 1 && !o.dead && o.beat); // two by two, so that nobody dies unseen
    if (f) return { x: f.beat.x + 5 * (typeof FOOT_K === 'undefined' ? 1 : FOOT_K), y: f.beat.y };
  }
  if (!q || (i * 0.618) % 1 >= LO.toward) return s;
  const r = Math.hypot(s.x, s.y),
    a = q.v + (((i * 0.37) % 1) - 0.5) * 0.9;
  return { x: Math.sin(a) * r, y: Math.cos(a) * r };
}
// How far guards notice someone, against the usual
function loSight(p, m) {
  if (!loArmy(p) || !p.lp || p.fight) return 1;
  const s = loReady('side'),
    h = loReady('hour');
  return (s ? (loTurn(headTo(p, m), s.v) < LO.wide ? LO.sharp : LO.dull) : 1) * (h ? (h.v === loHour() ? LO.sharp : LO.tired) : 1);
}
// Against a rifle far off they stay low
const loLow = p => loArmy(p) && !!p.lp && loReady('open')?.v === 'sniper';
// What someone who watches the place can see of it: the clear sign, before you attack
function loSigns(at) {
  if (!LO.on || !at) return '';
  const s = loReady('side'),
    h = loReady('hour'),
    o = loReady('open'),
    L = [];
  if (s) L.push(`New sandbags face ${loWay(s.v)}, and most of the guards stand there. The other side looks thin.`);
  if (h) L.push(h.v === 'night' ? 'They have put up lamps and sleep by day.' : 'They are wide awake by day, and tired after dark.');
  if (o && o.v === 'sniper') L.push('The guards keep low and never stand still in the open.');
  if (o && o.v === 'quiet') L.push('The guards go in pairs now.');
  return L.length ? ' ' + L.join(' ') : '';
}
const loSignsNear = k => loSigns((G.holds || []).find(h => h.guards > 0 && dist(h, k) < 500));
// Seen before you began, where they were waiting for it: the report says why
function loCaught(p) {
  if (!p.lp || !F.t || !lead() || loSight({ ...p, fight: null }, lead()) <= 1) return;
  const s = loReady('side');
  observe(F.t, {
    kind: 'fact',
    tone: 'warn',
    x: p.x,
    y: p.y,
    say: 'THEY EXPECTED US AT',
    text:
      s && loTurn(headTo(p, lead()), s.v) < LO.wide
        ? `They were waiting for us. We have come from the ${loWay(s.v)} too often.`
        : `They were waiting for us. We have come by ${loHour()} too often.`,
  });
}
