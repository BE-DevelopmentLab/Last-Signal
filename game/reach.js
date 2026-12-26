// Where the radio reaches, as far as your people know, and what a new repeater would add. Nothing here draws or changes the game.
// The picture of it is in reachview.js, the rules it follows are marginOn and commPath in sim.js
const REACH = { memo: new Map() };
// Repeaters that should still be running
const knownReps = () => (G.known.reps || []).filter(r => !r.decoy && r.low !== 2 && G.t < r.t + GOALS.repLife);
// Stations that hold a line to camp, camp itself first. plus: a repeater that is only being thought about
function netNodes(plus) {
  const L = [
      ...knownReps().map(node.rep),
      ...G.teams.filter(t => t.relay && t.radio === 'ham').map(t => ({ ...node.team(t), x: t.rep.x, y: t.rep.y })),
      ...G.towns.filter(o => o.radio && townHas(o, 'radio operator')).map(node.town),
      ...(plus ? [node.rep({ id: 'plan', x: plus.x, y: plus.y })] : []),
    ],
    net = [node.camp()],
    freq = (keyOf(G.key) || {}).freq;
  for (let i = 0; i < net.length; i++)
    for (const n of L)
      if (!net.includes(n) && Math.min(marginOn(net[i], n, 'ham', freq), marginOn(n, net[i], 'ham', freq)) >= 3) {
        net.push(n);
        n.via = net[i];
      }
  return net;
}
// Decibels in hand between one station and a radio someone carries, the worse of the two ways. 3 is enough to talk
const carried = (p, kind) => ({ id: 'hand', x: p.x, y: p.y, h: 1.6, kinds: kind === 'ham' ? ['ham', 'frs'] : ['frs'], pw: 'hi' });
const talkOn = (n, p, kind) => {
  const h = carried(p, kind),
    freq = (keyOf(G.key) || {}).freq,
    best = n.kinds
      .filter(k => h.kinds.includes(k))
      .map(k => Math.min(marginOn(n.pw === 'top' && k === 'frs' ? { ...n, pw: 'hi' } : n, h, k, freq), marginOn(h, n, k, freq)));
  return best.length ? Math.max(...best) : -99;
};
// How well a radio of this kind would reach home from there: 'voice', 'good', 'weak' or null
function reachAt(p, kind, net = netNodes()) {
  if (inVoice(p)) return 'voice';
  if (!kind) return null;
  const m = Math.max(...net.map(n => talkOn(n, p, kind)));
  return m >= RADIO.weak ? 'good' : m >= 3 ? 'weak' : null;
}
// Path loss from one station to every square of an n by n map
function lossMap(s, ha, hb, mhz, n) {
  const k = [s.x | 0, s.y | 0, ha, hb, mhz, n].join();
  let m = REACH.memo.get(k);
  if (m) return m;
  m = new Float32Array(n * n);
  const q = W / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) m[j * n + i] = pathLoss(s, ha, { x: (i + 0.5) * q, y: (j + 0.5) * q }, hb, mhz);
  if (REACH.memo.size > 60) REACH.memo.clear();
  REACH.memo.set(k, m);
  return m;
}
// Which squares each station covers for a radio of this kind: true where someone there could talk with it
function coverOf(s, kind, n) {
  const out = new Uint8Array(n * n),
    q = W / n,
    freq = (keyOf(G.key) || {}).freq;
  for (const k of kind === 'ham' ? ['ham', 'frs'] : ['frs']) {
    if (!s.kinds.includes(k)) continue;
    const L = lossMap(s, s.h, 1.6, RADIO[k].mhz, n),
      there = pw(k, s.pw === 'top' && k === 'frs' ? 'hi' : s.pw) - (s.weak || 0),
      back = RADIO[k].hi + (s.gain || 0) + (s.ear || 0) - jamAt(s, k, freq);
    for (let j = 0, c = 0; j < n; j++)
      for (let i = 0; i < n; i++, c++) {
        if (out[c]) continue;
        const p = { x: (i + 0.5) * q, y: (j + 0.5) * q };
        if (Math.min(there - jamAt(p, k, freq), back) - L[c] - RADIO[k].rx + yagiGain(s, p) >= 3) out[c] = 1;
      }
  }
  return out;
}
// The whole valley: 1 within reach now, 2 only with the planned repeater, 3 where nobody can talk but an enemy post would hear the camp
function reachMap(kind, n, plan) {
  const now = netNodes(),
    out = new Uint8Array(n * n),
    fill = (s, v) => coverOf(s, kind, n).forEach((on, c) => on && !out[c] && (out[c] = v)),
    camp = now[0],
    q = W / n,
    loud = lossMap(camp, camp.h, LP_ANT, RADIO.ham.mhz, n);
  for (const s of now) fill(s, 1);
  // what is behind the new one counts too: it may bring an old repeater back into the net
  if (plan) for (const s of netNodes(plan)) if (!now.some(o => o.id === s.id)) fill(s, 2);
  for (let c = 0; c < out.length; c++)
    if (!out[c] && pw('ham', camp.pw) - camp.weak - loud[c] - LP_RX + yagiGain(camp, { x: ((c % n) + 0.5) * q, y: (((c / n) | 0) + 0.5) * q }) > 0) out[c] = 3;
  return out;
}
// Places worth naming when asking whether a radio will do
const reachPlaces = () => PLACES.filter(p => p.kind === 'town' || p.kind === 'hide' || p.kind === 'checkpoint' || p.kind === 'sight' || p.kind === 'peak');
// What a repeater at p would do: whether it reaches home, how much it adds, and which places come within reach
function planOf(p, kind, n = 40) {
  const now = netNodes(),
    net = netNodes(p),
    it = net.find(s => s.id === 'repplan'),
    freq = (keyOf(G.key) || {}).freq,
    link = it
      ? Math.max(...net.filter(s => s !== it && now.some(o => o.id === s.id)).map(s => Math.min(marginOn(s, it, 'ham', freq), marginOn(it, s, 'ham', freq))))
      : -99,
    map = reachMap(kind, n, p),
    share = v => map.reduce((s, q) => s + (q === v), 0) / map.length;
  return {
    link: !it ? null : link >= RADIO.weak ? 'good' : 'weak',
    via: it && it.via && !it.via.camp ? it.via.id : null,
    now: share(1),
    adds: share(2),
    places: it ? reachPlaces().filter(q => !reachAt(q, kind, now) && reachAt(q, kind, net)) : [],
  };
}
