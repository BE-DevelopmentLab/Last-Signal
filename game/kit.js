// What each person has on them: belt, pockets, armor pouches and a ruck, what it weighs, and how it slows them. Rules only, no screen. Numbers are in CARRY in data.js.
// p.pack is what the player wants in this person's ruck when they leave camp. Away from camp a group shares one load, t.carry and t.bag, and layout() says who has which part of it
const gunPer = p => WEAPONS[p.weapon].per || 0, // rounds in one magazine or box
  usualAmmo = w => (WEAPONS[w].per ? WEAPONS[w].rounds / WEAPONS[w].per : 0),
  magsOf = p => (gunPer(p) ? Math.round(p.ammo / gunPer(p)) : 0),
  extraMags = p => Math.max(0, magsOf(p) - usualAmmo(p.weapon)), // more than the belt holds
  spaceOf = k => CARRY.space[k] ?? (GEAR[k] ? GEAR[k].load : 0),
  poundsOf = k => CARRY.lb[k] ?? (WEAPONS[k] ? WEAPONS[k].lb : spaceOf(k) * 4);
const newPack = w => ({ ...SUPPLY.kit, ammo: usualAmmo(w) });
// ---- Sights ----
// What is on someone's gun: a name from SCOPES, or null for iron sights. An AR-15 or M4 comes with one of two, and that one stays on it
const sightOf = p => {
    const g = GUNS[p.weapon];
    return g.scope || (g.sights ? (g.sights.includes(p.sight) ? p.sight : g.sights[0]) : null);
  },
  sightName = p => {
    const k = sightOf(p);
    return k ? SCOPES[k].short : p.weapon === 'none' ? '' : p.weapon === 'bow' ? 'sight pins' : 'iron sights';
  };
// The guns nobody holds: g.sights[weapon] lists what is on them, so that a gun put back and taken again is the same gun
function sightOff(q) {
  if (!GUNS[q.weapon].sights || !q.sight) return;
  G.sights = G.sights || {};
  (G.sights[q.weapon] = G.sights[q.weapon] || []).push(q.sight);
  q.sight = null;
}
// Any other gun has one by chance, from the seed of the game and not from its dice
function sightFor(w, g = G) {
  const L = GUNS[w].sights,
    left = g.sights && g.sights[w];
  if (!L) return null;
  if (left && left.length) return left.shift();
  g.sightN = (g.sightN || 0) + 1;
  return L[Math.floor(mulberry(((g.seed | 0) * 31 + g.sightN * 7919) | 0)() * L.length)];
}
// Rucks and packs for someone new, or from a game saved before there were any
function fitPerson(p, g = G) {
  if (p.ruck == null) p.ruck = true;
  p.pack = p.pack || newPack(p.weapon);
  p.can = p.can || 0; // a suppressor, and the weapon they carry beside the one in their hands: quiet.js
  p.second = p.second || null;
  p.sight = p.sight || sightFor(p.weapon, g);
  return p;
}
function fitKit(g) {
  const c = g.camp;
  c.rucks = c.rucks || 0;
  g.suits = g.suits || Object.fromEntries(Object.keys(SUITS).map(k => [k, 'camp'])); // an older save, where they already had it
  g.spent = g.spent || { decoy: [], rep: [] }; // what is left in the batteries of things that were picked up again
  for (const p of g.people) fitPerson(p, g);
  for (const t of g.teams)
    if (t.kit) {
      // packing used to be chosen for the whole group
      const L = t.people.map(i => g.people.find(p => p.id === i)).filter(Boolean);
      for (const p of L) p.pack.food = t.kit.food || 0;
      if (L[0]) for (const k of ['batt', 'meds', 'ammo']) L[0].pack[k] += t.kit[k] || 0;
      delete t.kit;
    }
  if (!g.mags) {
    // a box of ammunition used to fill any gun. Now one is a magazine or a small box, and there are twice as many
    for (const o of [
      c,
      ...g.teams.flatMap(t => [t.carry, t.took]),
      ...Object.values(g.stock || {}),
      ...(g.caches || []),
      ...(g.known.caches || []).map(q => q.has),
      ...(g.gear || []).map(q => q.carry),
      ...(g.trucks || []).map(q => q.cargo),
    ])
      if (o && o.ammo > 0) o.ammo *= 2;
    g.mags = 1;
  }
}

// ---- Room ----
const pouches = p => ({
    pockets: CARRY.pockets,
    vest: p.armor > 0 ? CARRY.vest : 0,
    ruck: p.ruck ? CARRY.ruck + (p.trade === 'farmhand' ? FOLK.farmhand : 0) : 0,
  }),
  roomOn = p => Object.values(pouches(p)).reduce((s, n) => s + n, 0),
  hasRoom = (t, k, n = 1) => loadOf(t) + spaceOf(k) * n <= capOf(t),
  roomFor = (t, k) => Math.max(0, Math.floor((capOf(t) - loadOf(t)) / spaceOf(k)));
// What the player wants on this person, in spaces
const packSpace = p =>
  ['food', 'batt', 'meds'].reduce((s, k) => s + p.pack[k] * spaceOf(k), 0) + Math.max(0, p.pack.ammo - usualAmmo(p.weapon)) * spaceOf('ammo');

// ---- Weight ----
const gunPounds = q => poundsOf(q.weapon) + magsOf(q) * poundsOf(q.weapon === 'bow' ? 'arrows' : 'ammo') + (q.can ? poundsOf(canFor(q.weapon)) : 0),
  wornPounds = p => gunPounds(p) + (p.second ? gunPounds(p.second) : 0) + (p.armor > 0 ? poundsOf('vest') : 0) + (p.ruck ? poundsOf('ruck') : 0);
// What the group shares. In camp it is what they are going to take
function sharedPounds(t) {
  const L = atCamp(t) && !t.away ? t.people.map(P) : null,
    sum = o => Object.keys(o).reduce((s, k) => s + (o[k] || 0) * poundsOf(k), 0);
  return (
    (L ? L.reduce((s, p) => s + ['food', 'batt', 'meds'].reduce((n, k) => n + p.pack[k] * poundsOf(k), 0), 0) : sum(t.carry)) +
    sum(t.bag) +
    (t.radio ? poundsOf(t.radio) : 0)
  );
}
// Share of their usual pace left under this weight
const paceUnder = lb => 1 - Math.min(CARRY.most, Math.max(0, lb - CARRY.easy) * CARRY.slow);
// They share the load evenly and stay together, so the group is as slow as its load for each person, or as whoever wears the most
function burden(t) {
  if (t.truck) return 1;
  const L = t.people.map(P),
    worn = L.map(wornPounds),
    each = (worn.reduce((s, n) => s + n, 0) + sharedPounds(t)) / Math.max(1, L.length);
  return paceUnder(Math.max(each, ...worn)) * (t.guests ? NAMED.jobs.family.pace : 1); // a family walks slowly
}

// ---- Who has what ----
// A list for each person: { k, n } with what they asked for first, and the rest where there is most room. over: what is left for the truck
function layout(t) {
  const L = t.people.map(P),
    home = atCamp(t) && !t.away,
    on = Object.fromEntries(
      L.map(p => [p.id, { has: {}, room: roomOn(p) - (home ? Math.max(0, p.pack.ammo - usualAmmo(p.weapon)) : extraMags(p)) * spaceOf('ammo') }]),
    ),
    over = {},
    put = (p, k, n) => {
      if (!n) return;
      const o = on[p.id];
      o.has[k] = (o.has[k] || 0) + n;
      o.room -= n * spaceOf(k);
    };
  if (home) for (const p of L) for (const k of ['food', 'batt', 'meds']) put(p, k, p.pack[k]);
  const left = { ...(home ? {} : t.carry), ...Object.fromEntries(Object.entries(t.bag).filter(e => e[1] > 0)) };
  if (dressed(t)) left.uni -= L.length; // they are wearing those
  if (!home)
    for (const p of L)
      for (const k of ['food', 'batt', 'meds']) {
        const n = Math.min(left[k], p.pack[k], Math.max(0, Math.floor(on[p.id].room / spaceOf(k))));
        put(p, k, n);
        left[k] -= n;
      }
  for (const k of Object.keys(left).sort((a, b) => spaceOf(b) - spaceOf(a)))
    for (; left[k] > 0; left[k]--) {
      const p = L.slice().sort((a, b) => on[b.id].room - on[a.id].room)[0];
      if (t.truck && on[p.id].room < spaceOf(k)) over[k] = (over[k] || 0) + 1;
      else put(p, k, 1);
    }
  return { on, over };
}
// The same things, by where on the person they are. Small things go where a hand finds them, the rest in the ruck
function stowed(p, has) {
  const room = pouches(p),
    out = { pockets: [], vest: [], ruck: [] };
  for (const [k, order] of [
    ['mags', ['vest', 'pockets', 'ruck']],
    ['ammo', ['vest', 'pockets', 'ruck']],
    ['meds', ['pockets', 'vest', 'ruck']],
    ...Object.keys(has)
      .filter(k => !['mags', 'ammo', 'meds'].includes(k))
      .sort((a, b) => spaceOf(b) - spaceOf(a))
      .map(k => [k, ['ruck', 'vest', 'pockets']]),
  ]) {
    let n = has[k] || 0;
    const s = spaceOf(k === 'mags' ? 'ammo' : k);
    order.forEach((w, i) => {
      const m = s ? Math.min(n, Math.max(0, Math.floor(room[w] / s))) : i ? 0 : n;
      if (m <= 0) return;
      out[w].push({ k, n: m, s: m * s });
      room[w] -= m * s;
      n -= m;
    });
    if (n > 0) out[p.ruck ? 'ruck' : 'pockets'].push({ k, n, s: n * s, over: true });
  }
  return out;
}

// ---- Packing, at camp ----
// Fills magazines from the stores up to what the player wants, or gives back what is over
function topUp(p) {
  fillUp(p);
  if (!swapHands(p)) return;
  fillUp(p);
  swapHands(p);
}
function fillUp(p) {
  const [pile, k] = ammoPile(p.weapon),
    per = gunPer(p);
  if (!per) return;
  const want = p.pack.ammo * per,
    n = Math.round((want - p.ammo) / per);
  if (n > 0) {
    const got = Math.min(n, Math.floor(pile[k]));
    pile[k] -= got;
    p.ammo = Math.min(want, p.ammo + got * per);
  } else if (n < 0) {
    pile[k] -= n;
    p.ammo += n * per;
  }
}
// Puts a gun in someone's hands, with the ammunition they would usually carry for it
function arm(p, w, rounds = 0) {
  if (canFor(p.weapon) !== canFor(w)) p.can = 0;
  sightOff(p);
  p.sight = sightFor(w);
  p.weapon = w;
  p.ammo = rounds;
  p.pack.ammo = usualAmmo(w);
}
// One more or one less of something in this person's ruck. What is in the stores is only spoken for until they leave
const inStore = k => (k === 'ammo' ? 0 : campTeams().reduce((s, t) => s + t.people.reduce((n, i) => n + P(i).pack[k], 0), 0)),
  // p: whose ammunition it is, for arrows are kept apart
  spare = (k, p) => (k === 'ammo' && p ? (([o, n]) => Math.floor(o[n]))(ammoPile(p.weapon)) : Math.floor(G.camp[k]) - inStore(k));
function packOne(t, p, k, d) {
  if (!atCamp(t) || !(k in p.pack)) return 'Only at camp.';
  if (d > 0) {
    if (spare(k, p) < 1) return 'There is no more of that in the stores.';
    if (k === 'ammo' && !gunPer(p)) return `${first(p.id)} has no gun to use it in.`;
    if (layout(t).on[p.id].room < spaceOf(k) && !(k === 'ammo' && p.pack.ammo < usualAmmo(p.weapon))) return `${first(p.id)} has no room for that.`;
  }
  p.pack[k] = Math.max(0, p.pack[k] + d);
  if (k === 'ammo') topUp(p);
  return null;
}
// What a group is to take: food is days for each person, the rest is for the group. ammo is on top of what they usually have
function setKit(t, kit) {
  const L = t.people.map(P);
  for (const p of L) {
    if (kit.food != null) p.pack.food = kit.food;
    for (const k of ['batt', 'meds']) if (kit[k] != null) p.pack[k] = 0;
    if (kit.ammo != null) p.pack.ammo = usualAmmo(p.weapon);
  }
  for (const k of ['batt', 'meds', 'ammo'])
    for (let n = kit[k] || 0; n > 0; n--) L.sort((a, b) => roomOn(b) - packSpace(b) - (roomOn(a) - packSpace(a)))[0].pack[k]++;
}
const kitOf = t => ({ food: Math.min(...t.people.map(i => P(i).pack.food)), batt: t.people.reduce((s, i) => s + P(i).pack.batt, 0) });
// ---- The gear they find (SUITS). G.suits says where each one's is: a place, '@' and whoever carries it, 'camp', or 'on' ----
const suitAt = k => {
    const at = G.suits[k],
      by = at[0] === '@' && P(at.slice(1));
    return by === undefined || (by && by.st === 'gone') ? SUITS[k].at : at; // lost with whoever carried it: there was more where it came from
  },
  suitsAt = id => Object.keys(G.suits).filter(k => suitAt(k) === id),
  suitWords = L => L.map(k => `${/gear$/.test(SUITS[k].name) ? '' : 'a '}${SUITS[k].name} in ${P(k).name.split(' ')[0]}’s size`);
// A search of a place turns it up, whoever does the searching. Returns the words for what they found
function takeSuits(t, id) {
  const L = suitsAt(id);
  for (const k of L) G.suits[k] = '@' + t.people[0];
  return suitWords(L);
}
function dropSuits(t) {
  const L = Object.keys(G.suits).filter(k => t.people.includes(G.suits[k].slice(1)) && G.suits[k][0] === '@');
  for (const k of L) G.suits[k] = 'camp';
  return suitWords(L);
}
function wearSuit(t, p, on) {
  if (!atCamp(t) || G.suits[p.id] !== (on ? 'camp' : 'on')) return;
  G.suits[p.id] = on ? 'on' : 'camp';
  p.suit = !!on;
}
// The leaf hood and cape of the recon suit can stay off
const veilOn = p => p.veil !== false;
function flipVeil(p) {
  p.veil = !veilOn(p);
}
function wearRuck(t, p, on) {
  const c = G.camp;
  if (!atCamp(t) || !!on === !!p.ruck) return null;
  if (on && !(c.rucks > 0)) return 'There is no spare ruck at camp.';
  c.rucks += on ? -1 : 1;
  p.ruck = !!on;
  // without it, only what the pockets hold comes along
  if (!on)
    for (const k of ['food', 'batt', 'meds', 'ammo']) while (packSpace(p) > roomOn(p) && p.pack[k] > (k === 'ammo' ? usualAmmo(p.weapon) : 0)) p.pack[k]--;
  topUp(p);
  return null;
}

// ---- Things that are left standing: the decoy and the repeater ----
const PLACED = { decoy: ['bag', 'decoy', 'decoys'], repeater: ['bag', 'rep', 'reps'] };
// Who of these can put one up: whoever has it, or anyone at camp who can fetch it from the stores
const carrierOf = (ts, o) => ts.find(t => t.bag[PLACED[o][1]]) || (G.camp[PLACED[o][2]] > 0 ? ts.find(atCamp) : null);
function takeUp(t, k) {
  if (t.work < CARRY.takeUp) return false;
  const near_ = (L, r = 90) => L.filter(q => dist(q, t) < r).sort((a, b) => dist(a, t) - dist(b, t))[0],
    d = near_(G.decoys),
    r = near_(G.repeaters),
    q = d && (!r || dist(d, t) < dist(r, t)) ? d : r,
    known = near_(G.known.reps, 160);
  if (!q)
    observe(t, {
      kind: 'norep',
      id: k.id ?? (known && known.id),
      tone: 'warn',
      x: t.x,
      y: t.y,
      say: 'NOTHING LEFT AT',
      text: 'It is not here any more. Someone took it or smashed it.',
    });
  else {
    if (q === d) {
      G.decoys = G.decoys.filter(o => o !== q);
      t.bag.decoy = (t.bag.decoy || 0) + 1;
      G.spent.decoy.push(Math.max(0, q.end - G.t));
    } else {
      G.repeaters = G.repeaters.filter(o => o !== q);
      t.bag.rep++;
      G.spent.rep.push(Math.max(0, q.life));
    }
    observe(t, {
      kind: 'norep',
      id: q.id,
      tone: 'good',
      x: q.x,
      y: q.y,
      say: q === d ? 'DECOY TAKEN UP AT' : 'REPEATER TAKEN UP AT',
      text: `We have the ${q === d ? 'decoy' : 'repeater'} with us again, and can put it somewhere else.`,
    });
  }
  tryReport(t);
  return true;
}
