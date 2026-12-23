// What a team writes down while it is away, and the written report it hands in at camp. The rules only, nothing here touches the screen.
// t.trip is the notebook of a team that is out. G.trips are the reports in the radio tent, oldest first
const TRIPS = { keep: 40, notes: 120, short: 20 }; // reports kept, lines in one, and minutes away under which an empty trip is not written up
const blankTrip = () => ({ t: G.t, orders: '', notes: [], lost: [] });
const tripOf = t => (t.trip = t.trip || blankTrip());
const taskWords = ks =>
  ks.map(k => TASK[k.kind].toLowerCase() + (Number.isFinite(k.x) && !['return', 'hide', 'halt'].includes(k.kind) ? ` (${locName(k)})` : '')).join(', then ');
function startTrip(t) {
  tripOf(t).orders = taskWords(t.tasks);
}
// Everything they see, whether or not it also went out by radio
function tripNote(t, e, from) {
  if (!e.text || (atCamp(t) && !t.away)) return;
  const L = tripOf(t).notes;
  L.push({ t: e.t, text: (from ? from + ' told us: ' : '') + e.text, tone: e.tone || 'info' });
  if (L.length > TRIPS.notes) L.shift();
}
// Another group's news, carried home by whoever met them
function carryNews(t, u) {
  for (const e of u.obs) tripNote(t, e, u.id);
  t.obs.push(...u.obs);
  u.obs = [];
}
function joinTrips(a, b) {
  if (!b.trip) return;
  const T = tripOf(a);
  T.t = Math.min(T.t, b.trip.t);
  T.notes = [...T.notes, ...b.trip.notes].sort((p, q) => p.t - q.t);
  T.lost.push(...b.trip.lost);
}
const copyTrip = t => (t.trip ? JSON.parse(JSON.stringify(t.trip)) : null);
// They walk into camp: what they carry goes to the stores, what they know goes on paper, and nothing goes on the air
function comeHome(t) {
  const got = unload(t),
    T = tripOf(t),
    bad = t.obs.filter(e => e.tone === 'bad' && e.text).pop(), // the worst that camp has not heard yet
    hurt = alive(t).filter(p => p.wound);
  t.trip = null;
  if (!T.notes.length && !got.length && !T.lost.length && G.t - T.t < TRIPS.short) {
    tryReport(t);
    return;
  }
  if (t.obs.length) deliver(t, true, true);
  else heard(t, 'At camp');
  const r = {
    id: G.nextId++,
    who: t.people.map(i => first(i)),
    from: T.t,
    t: G.t,
    orders: T.orders,
    notes: T.notes.sort((p, q) => p.t - q.t),
    got: got.join(', '),
    lost: T.lost,
    hurt: hurt.map(p => first(p.id)),
  };
  G.trips.push(r);
  if (G.trips.length > TRIPS.keep) G.trips.shift();
  log(
    bad || r.lost.length ? 'bad' : got.length ? 'good' : 'info',
    `${t.id} is back${got.length ? ` with ${r.got}` : ''}.${bad ? ` ${bad.text}` : ''} The written report is in the radio tent.`,
    G.camp,
  );
  Object.assign(G.log[G.log.length - 1], { trip: r.id, find: 1 });
}
