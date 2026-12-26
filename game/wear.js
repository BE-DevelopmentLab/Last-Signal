// What people wear beside armor, a ruck and a uniform: found, taken from the dead, and given to whoever the player likes. Rules only, no screen.
// What there is, what each does and where it is are WEARS, WEAR_AT and LOOT.worn in data.js. Each is also ordinary GEAR, so packs, stores and bodies hold it like the rest.
// p.worn[slot] is what someone has on: suit, head, eyes, belt. p.veil === false: the leaf hood and cape of the recon suit are off
const wornIn = (p, slot) => (p && p.worn && WEARS[p.worn[slot]] ? p.worn[slot] : null),
  wornList = p =>
    Object.keys(WEAR_SLOTS)
      .map(s => wornIn(p, s))
      .filter(Boolean),
  wornSum = (p, key) => wornList(p).reduce((s, k) => s + (WEARS[k][key] || 0), 0),
  // the best that any of them has, for things that do not add up. ps: a group, or a list of people
  wornBest = (ps, key, none = 1) => {
    let b = none;
    for (const p of ps.people ? alive(ps) : ps)
      for (const k of wornList(p)) if (WEARS[k][key] != null) b = key === 'handy' ? Math.min(b, WEARS[k][key]) : Math.max(b, WEARS[k][key]);
    return b;
  },
  seesDark = p => wornList(p).some(k => WEARS[k].night),
  // what is left of a group's sight at night
  nightEyes = (t, dark) => (alive(t).some(seesDark) ? lerp(dark, 1, 0.6) : dark);
// How far off someone is seen in what they wear, as a share. The best counts, not all of it together. uni: they have a uniform over it
function hideBy(p, still, uni) {
  let r = 1;
  for (const k of wornList(p)) {
    const w = WEARS[k];
    if (w.hide && !(uni && w.slot === 'suit')) r = Math.min(r, w.veil && !veilOn(p) ? w.bare : w.hide[still ? 0 : 1]);
  }
  return r;
}
// A whole group on the map: halfway between the average and whoever stands out most
function hideOf(t, still) {
  const L = alive(t).map(p => hideBy(p, still, dressed(t)));
  return L.length ? (L.reduce((s, v) => s + v, 0) / L.length + Math.max(...L)) / 2 : 1;
}
// The leaf hood and cape of the recon suit can stay off
const veilOn = p => p.veil !== false;
function flipVeil(p) {
  p.veil = !veilOn(p);
}
// A helmet, on one of your own. It stops one round and is done for
const helmOf = q => {
  const p = q.id && P(q.id);
  return p && wornIn(p, 'head') === 'helmet' ? p : null;
};
function helmGone(q) {
  const p = helmOf(q);
  if (!p) return;
  p.worn.head = null;
  tell(`${p.name.split(' ')[0]}’s helmet stopped that one. It will not stop another.`);
}
// What a soldier has on that is worth taking
function wornBy(role, army) {
  const L = LOOT.worn[army] || {},
    r = {};
  for (const [k, c] of Object.entries({ ...L.all, ...L[role] })) r[k] = +(R() < c);
  return r;
}

// ---- Putting things on: out of the stores at camp, or out of the group's packs anywhere else ----
// k: what to wear, or nothing to take it off. Returns words when it cannot be done
function wearIt(t, p, slot, k) {
  const s = gearOf(t),
    was = wornIn(p, slot);
  if ((k || null) === was) return null;
  if (k && (!WEARS[k] || WEARS[k].slot !== slot || !(s[k] > 0))) return 'There is none to take.';
  if (inFight(t)) return 'Not in the middle of a fight.';
  if (k) {
    s[k]--;
    knowWear(k);
  }
  p.worn[slot] = k || null;
  if (was) s[was] = (s[was] || 0) + 1;
  if (s === t.bag && loadOf(t) > capOf(t) + 0.01 && was) {
    // nowhere to put what came off, or what its pouches held
    s[was]--;
    if (k) s[k]++;
    p.worn[slot] = was;
    return 'There is no room in the packs for that.';
  }
  if (s !== t.bag) for (const q of ['food', 'batt', 'meds']) while (packSpace(p) > roomOn(p) && p.pack[q] > 0) p.pack[q]--;
  return null;
}
// What your people have had in their hands, so that the Kit screen stops telling where to look for it
function knowWear(k) {
  if (!WEARS[k] || !G.known) return;
  G.known.wear = G.known.wear || {};
  G.known.wear[k] = 1;
}
const wearHints = () => Object.keys(WEARS).filter(k => WEARS[k].hint && !(G.known.wear || {})[k]);

// ---- Putting it out in the valley, once in every game ----
// Before Dec 26, 2026 each of the six had one set that only they could wear: g.suits said where it was, and p.suit that it was on
const SUIT_WAS = { derek: 'recon', brad: 'patrol', emily: 'medgear', jake: 'mechgear', amanda: 'mapgear', rachel: 'radiogear' };
function fitWear(g) {
  if (g.wear) return;
  const old = g.wear === undefined,
    put = (id, k, n = 1) => {
      if (g.stock[id]) g.stock[id][k] = (g.stock[id][k] || 0) + n;
    };
  g.wear = 1;
  for (const p of g.people) p.worn = p.worn || {};
  for (const id in WEAR_AT) for (const k in WEAR_AT[id]) if (!old || !Object.values(SUIT_WAS).includes(k)) put(id, k, WEAR_AT[id][k]);
  if (!old) return;
  g.known.wear = g.known.wear || {};
  for (const who in SUIT_WAS) {
    const k = SUIT_WAS[who],
      at = g.suits ? g.suits[who] : 'camp', // a game from before they had to be found
      p = g.people.find(q => q.id === who),
      by = at && at[0] === '@' && g.teams.find(t => t.people.includes(at.slice(1)));
    if (at === 'on' && p) p.worn.suit = k;
    else if (at === 'camp') g.camp.gear[k] = (g.camp.gear[k] || 0) + 1;
    else if (by) by.bag[k] = (by.bag[k] || 0) + 1;
    else put(at && g.stock[at] ? at : Object.keys(WEAR_AT).find(id => WEAR_AT[id][k]), k);
    if (at === 'on' || at === 'camp') g.known.wear[k] = 1;
    if (p) delete p.suit;
  }
  delete g.suits;
}
