// What each person has on them: belt, pockets, armor pouches and a pack, what it weighs, and how it slows them. Rules only, no screen. Numbers are in CARRY in data.js.
// Pockets, pouches and packs are grids of squares, and everything has a size.
// p.pack is what the player wants on this person when they leave camp. Away from camp a group shares one load, t.carry and t.bag. layout() says who has which part
// of it, and in which squares. p.spots is where the player put things by hand: [{ k, at, x, y, r }], r when it is turned
const gunPer = p => WEAPONS[p.weapon].per || 0, // rounds in one magazine or box
  usualAmmo = w => (WEAPONS[w].per ? WEAPONS[w].rounds / WEAPONS[w].per : 0),
  magsOf = p => (gunPer(p) ? Math.round(p.ammo / gunPer(p)) : 0),
  extraMags = p => Math.max(0, magsOf(p) - usualAmmo(p.weapon)), // more than the belt holds
  // how many squares, [wide, high]. mags: what goes in this person's gun
  sizeOf = (k, p) => (k === 'mags' ? CARRY.mags[p.weapon] || CARRY.mag : CARRY.size[k] || (GEAR[k] && GEAR[k].size) || [0, 0]),
  spaceOf = (k, p) => {
    const [w, h] = sizeOf(k, p);
    return w * h;
  },
  poundsOf = k => CARRY.lb[k] ?? (WEAPONS[k] ? WEAPONS[k].lb : WEARS[k] ? WEARS[k].lb : 0),
  packOf = p => wornIn(p, 'back');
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
  p.worn = p.worn || {}; // wear.js
  if (!p.spots) {
    // before Dec 26, 2026 there was one kind of pack, and p.ruck said whether it was on
    p.spots = [];
    p.worn.back = p.ruck == null ? PACK_START[p.id] || 'backpack' : p.ruck ? 'ruck' : null;
    delete p.ruck;
  }
  p.pack = p.pack || newPack(p.weapon);
  p.can = p.can || 0; // a suppressor, and the weapon they carry beside the one in their hands: quiet.js
  p.second = p.second || null;
  p.sight = p.sight || sightFor(p.weapon, g);
  return p;
}
function fitKit(g) {
  const c = g.camp;
  if (c.rucks != null) {
    c.gear.ruck = (c.gear.ruck || 0) + c.rucks;
    delete c.rucks;
  }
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
// Everything on this person that holds things, the quickest to reach first
function gridsOf(p) {
  const L = [{ at: 'pockets', name: 'Pockets', size: CARRY.pockets }],
    pack = packOf(p);
  if (p.armor > 0 && p.lv !== 2) L.unshift({ at: 'vest', name: 'Armor pouches', size: CARRY.vest });
  for (const s of ['belt', 'suit'])
    if (WEARS[wornIn(p, s)]?.grid) L.push({ at: s, name: s === 'belt' ? 'Belt pouches' : 'Pouches', size: WEARS[wornIn(p, s)].grid });
  if (pack) {
    const [w, h] = WEARS[pack].grid;
    L.push({ at: 'pack', name: WEARS[pack].name[0].toUpperCase() + WEARS[pack].name.slice(1), size: [w, h + (p.trade === 'farmhand' ? FOLK.farmhand : 0)] });
  }
  return L;
}
const roomOn = p => gridsOf(p).reduce((s, g) => s + g.size[0] * g.size[1], 0),
  // Whether n more of this fit, with everything they have. Things move over to make room, but a big thing needs its squares side by side
  hasRoom = (t, k, n = 1) => n <= 0 || (loadOf(t) + spaceOf(k) * n <= capOf(t) && !layout(t, { more: { [k]: n }, plan: false }).out),
  roomFor = (t, k) => {
    let n = Math.max(0, Math.floor((capOf(t) - loadOf(t)) / spaceOf(k)));
    while (n > 0 && !hasRoom(t, k, n)) n--;
    return n;
  };
// What the player wants on this person, in squares
const packSpace = p =>
  ['food', 'batt', 'meds'].reduce((s, k) => s + p.pack[k] * spaceOf(k), 0) + Math.max(0, p.pack.ammo - usualAmmo(p.weapon)) * spaceOf('mags', p);

// One grid while it is being filled. A row is a number with a bit for each square that is taken
const newGrid = g => ({ ...g, w: g.size[0], h: g.size[1], rows: Array(g.size[1]).fill(0) }),
  freeAt = (g, x, y, w, h) => {
    if (x < 0 || y < 0 || x + w > g.w || y + h > g.h) return false;
    const m = ((1 << w) - 1) << x;
    for (let i = y; i < y + h; i++) if (g.rows[i] & m) return false;
    return true;
  };
function fillAt(g, x, y, w, h) {
  const m = ((1 << w) - 1) << x;
  for (let i = y; i < y + h; i++) g.rows[i] |= m;
}
// The first free place for something w wide and h high, turned if it only fits that way
function findIn(g, w, h) {
  for (const [a, b, r] of w === h
    ? [[w, h, 0]]
    : [
        [w, h, 0],
        [h, w, 1],
      ])
    for (let y = 0; y + b <= g.h; y++) for (let x = 0; x + a <= g.w; x++) if (freeAt(g, x, y, a, b)) return { x, y, w: a, h: b, r };
  return null;
}

// ---- Weight ----
const gunPounds = q => poundsOf(q.weapon) + magsOf(q) * poundsOf(q.weapon === 'bow' ? 'arrows' : 'ammo') + (q.can ? poundsOf(canFor(q.weapon)) : 0),
  wornPounds = p => gunPounds(p) + (p.second ? gunPounds(p.second) : 0) + (p.armor > 0 ? poundsOf(vestOf(p)) : 0) + wornSum(p, 'lb');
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

// ---- Who has what, and where ----
// For each person: has (how many of each), put (every single thing with its squares), room (squares left), out (what does not fit).
// over: what lies in the truck. out: how many things fit nowhere. What the player placed by hand stays there, as long as that leaves room for the rest.
// plan: at camp, what they are going to take. more: count these in as well
function layout(t, { plan = atCamp(t) && !t.away, more = {} } = {}) {
  const first = tryLayout(t, plan, more, true);
  if (!first.out) return first;
  const again = tryLayout(t, plan, more, false);
  return again.out < first.out ? again : first;
}
function tryLayout(t, plan, more, byHand) {
  const L = t.people.map(P),
    on = {},
    // what is one person's own: their magazines, and at camp what was packed for them. The rest goes to whoever has room
    own = {},
    left = {},
    over = {};
  let out = 0,
    bed = t.truck ? VEHICLES[truckOf(t)?.kind || 'truck'].load : 0;
  for (const p of L) {
    on[p.id] = { has: {}, put: [], out: {}, grids: gridsOf(p).map(newGrid), room: 0 };
    on[p.id].room = roomOn(p);
    own[p.id] = { mags: plan ? Math.max(0, p.pack.ammo - usualAmmo(p.weapon)) : extraMags(p) };
    if (plan) for (const k of ['food', 'batt', 'meds']) own[p.id][k] = p.pack[k];
  }
  for (const k in t.carry) left[k] = plan && ['food', 'batt', 'meds'].includes(k) ? Math.max(0, t.carry[k] - L.reduce((s, p) => s + p.pack[k], 0)) : t.carry[k];
  // in one order whichever of the two a thing comes from, so that what is said to fit lies the same way once it is taken
  for (const k of [...new Set([...Object.keys(t.bag), ...Object.keys(more)])].sort()) {
    const n = (t.bag[k] > 0 ? t.bag[k] : 0) + (more[k] > 0 ? more[k] : 0);
    if (n > 0) left[k] = (left[k] || 0) + n;
  }
  if (dressed(t)) left.uni -= L.length; // they are wearing those
  const put = (p, k, g, q) => {
      const o = on[p.id];
      fillAt(g, q.x, q.y, q.w, q.h);
      o.put.push({ k, at: g.at, ...q });
      if (k !== 'mags') o.has[k] = (o.has[k] || 0) + 1;
      o.room -= q.w * q.h;
      return true;
    },
    // small things go where a hand finds them, the rest in the pack
    place = (p, k) => {
      const [w, h] = sizeOf(k, p),
        G_ = on[p.id].grids,
        quick = w * h <= 2;
      if (!w) return true; // nothing that takes room
      for (const g of quick ? G_ : [...G_].reverse()) {
        const q = findIn(g, w, h);
        if (q) return put(p, k, g, q);
      }
      return false;
    };
  if (byHand)
    for (const p of L)
      for (const s of p.spots || []) {
        const o = own[p.id][s.k] > 0 ? own[p.id] : left[s.k] > 0 ? left : null,
          g = o && on[p.id].grids.find(q => q.at === s.at);
        if (!g) continue;
        const [a, b] = sizeOf(s.k, p),
          [w, h] = s.r ? [b, a] : [a, b];
        if (!w || !freeAt(g, s.x, s.y, w, h)) continue;
        o[s.k]--;
        put(p, s.k, g, { x: s.x, y: s.y, w, h, r: s.r });
      }
  const biggest = (o, p) =>
    Object.keys(o)
      .filter(k => o[k] > 0)
      .sort((a, b) => spaceOf(b, p) - spaceOf(a, p));
  // the big things that belong to the group go in before small things take their squares
  const shared = k => {
    for (; left[k] > 0; left[k]--) {
      if (
        L.slice()
          .sort((a, b) => on[b.id].room - on[a.id].room)
          .some(p => place(p, k))
      )
        continue;
      if (spaceOf(k) <= bed) {
        bed -= spaceOf(k);
        over[k] = (over[k] || 0) + 1;
        continue;
      }
      const p = L[0];
      out++;
      if (p) on[p.id].out[k] = (on[p.id].out[k] || 0) + 1;
    }
  };
  for (const k of biggest(left)) if (spaceOf(k) > 4) shared(k);
  for (const p of L) {
    if (!plan)
      // away from camp everyone has what they asked for first
      for (const k of ['food', 'batt', 'meds']) {
        const n = Math.min(left[k] || 0, Math.max(0, p.pack[k] - (on[p.id].has[k] || 0)));
        own[p.id][k] = n;
        left[k] = (left[k] || 0) - n;
      }
    for (const k of biggest(own[p.id], p))
      for (; own[p.id][k] > 0; own[p.id][k]--)
        if (!place(p, k)) {
          if (!plan && k !== 'mags')
            left[k]++; // someone else may have room
          else {
            out++;
            on[p.id].out[k] = (on[p.id].out[k] || 0) + 1;
          }
        }
  }
  for (const k of biggest(left)) shared(k);
  return { on, over, out };
}
// ---- Moving things about by hand ----
// Everything stays where it is now, so that moving one thing does not stir the rest
function keepSpots(t) {
  const L = layout(t);
  for (const i of t.people) P(i).spots = L.on[i].put.map(({ k, at, x, y, r }) => ({ k, at, x, y, r }));
  return L;
}
// from: the thing, as layout() put it. to: { at, x, y, r } on q, or nothing to let it find a place. Returns words when it cannot be done
function moveThing(t, p, from, q, to) {
  const L = layout(t),
    o = L.on[p.id].put.find(i => i.k === from.k && i.at === from.at && i.x === from.x && i.y === from.y),
    grids = L.on[q.id].grids.map(g => ({ ...g, rows: g.rows.slice() }));
  if (!o) return 'It is not there any more.';
  if (p !== q && o.k === 'mags' && p.weapon !== q.weapon) return `${q.name.split(' ')[0]}’s gun does not take those.`;
  if (p === q) {
    // its own squares count as free
    const g = grids.find(i => i.at === o.at);
    for (let y = o.y; y < o.y + o.h; y++) g.rows[y] &= ~(((1 << o.w) - 1) << o.x);
  }
  const [a, b] = sizeOf(o.k, q);
  let at = null;
  if (to) {
    const g = grids.find(i => i.at === to.at),
      [w, h] = to.r ? [b, a] : [a, b];
    if (!g || !freeAt(g, to.x, to.y, w, h)) return 'It does not fit there.';
    at = { at: to.at, x: to.x, y: to.y, r: to.r ? 1 : 0 };
  } else
    for (const g of grids) {
      const f = !at && findIn(g, a, b);
      if (f) at = { at: g.at, x: f.x, y: f.y, r: f.r };
    }
  if (!at) return `${q.name.split(' ')[0]} has no room for that.`;
  keepSpots(t);
  p.spots.splice(
    p.spots.findIndex(i => i.k === o.k && i.at === o.at && i.x === o.x && i.y === o.y),
    1,
  );
  q.spots.push({ k: o.k, ...at });
  if (p === q) return null;
  const plan = atCamp(t) && !t.away;
  if (o.k === 'mags') {
    const n = Math.min(gunPer(p), p.ammo);
    p.ammo -= n;
    q.ammo += n;
    if (plan) {
      p.pack.ammo--;
      q.pack.ammo++;
    }
  } else if (p.pack[o.k] > 0) {
    p.pack[o.k]--;
    q.pack[o.k]++;
  }
  return null;
}
// One more from the stores, into these squares. k as in packOne, or anything for the group's bag. Returns words when it cannot be done
function packAt(t, p, k, to) {
  const g = layout(t).on[p.id].grids.find(i => i.at === to.at),
    as = k === 'ammo' ? 'mags' : k,
    [a, b] = sizeOf(as, p),
    [w, h] = to.r ? [b, a] : [a, b];
  if (k === 'ammo' && p.pack.ammo < usualAmmo(p.weapon)) return packOne(t, p, k, 1); // onto the belt
  if (!g || !w || !freeAt(g, to.x, to.y, w, h)) return 'It does not fit there.';
  keepSpots(t);
  p.spots.push({ k: as, at: to.at, x: to.x, y: to.y, r: to.r ? 1 : 0 });
  const no = k in p.pack ? packOne(t, p, k, 1) : packBag(t, p, k);
  if (no) p.spots.pop();
  return no;
}
// One more for the group's bag, and one back
function packBag(t, p, k) {
  if (!canTake(t, p, k)) return `${first(p.id)} has no room for that.`;
  if (HOME_GEAR[k]) {
    if (!(G.camp.gear[k] > 0)) return 'There is no more of that in the stores.';
    G.camp.gear[k]--;
    t.bag[k] = 1;
  } else {
    const n = t.bag[k] || 0;
    pack(t, k, true);
    if (!(t.bag[k] > n)) return 'There is no more of that in the stores.';
  }
  return null;
}
function backBag(t, k) {
  if (!atCamp(t) || !(t.bag[k] > 0)) return;
  if (GEAR[k]) {
    G.camp.gear[k] = (G.camp.gear[k] || 0) + 1;
    t.bag[k]--;
  } else pack(t, k, false);
}
// Turned where it lies, or else wherever it fits turned
function turnThing(t, p, from) {
  const r = from.r ? 0 : 1,
    [a, b] = sizeOf(from.k, p),
    [w, h] = r ? [b, a] : [a, b],
    g = layout(t).on[p.id].grids.find(i => i.at === from.at);
  if (w === h) return null;
  if (!g) return 'It is not there any more.';
  const tries = [[from.x, from.y]];
  for (let y = 0; y + h <= g.h; y++) for (let x = 0; x + w <= g.w; x++) tries.push([x, y]);
  tries.sort((i, j) => Math.hypot(i[0] - from.x, i[1] - from.y) - Math.hypot(j[0] - from.x, j[1] - from.y));
  for (const [x, y] of tries) if (!moveThing(t, p, from, p, { at: from.at, x, y, r })) return null;
  return 'There is no room to turn it.';
}
// At camp, once there is less room than before: what does not fit any more stays in the stores
function trimPacks(t) {
  if (!atCamp(t) || t.away) return;
  for (let L = layout(t), i = 0; L.out && i < 200; L = layout(t), i++) {
    const [id, o] = Object.entries(L.on).find(e => Object.keys(e[1].out).length),
      k = Object.keys(o.out)[0],
      p = P(id);
    if (k === 'mags') {
      p.pack.ammo--;
      topUp(p);
    } else if (p.pack[k] > 0) p.pack[k]--;
    else if (t.bag[k] > 0) pack(t, k, false);
    else return;
  }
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
const inStore = k => (k === 'ammo' ? 0 : campTeams().reduce((s, t) => s + t.people.reduce((n, i) => n + P(i).pack[k], 0), 0)),
  // p: whose ammunition it is, for arrows are kept apart
  spare = (k, p) => (k === 'ammo' && p ? (([o, n]) => Math.floor(o[n]))(ammoPile(p.weapon)) : Math.floor(G.camp[k]) - inStore(k));
// Whether one more of something from the stores fits on this person, or for k in the group's bag on anyone. Their belt holds the first magazines
const canTake = (t, p, k) => {
  if (!(k in p.pack)) return layout(t, { more: { [k]: 1 } }).out <= layout(t).out;
  if (k === 'ammo' && p.pack.ammo < usualAmmo(p.weapon)) return true;
  const was = layout(t).out;
  p.pack[k]++;
  const ok = layout(t).out <= was;
  p.pack[k]--;
  return ok;
};
// One more or one less of something for this person. What is in the stores is only spoken for until they leave
function packOne(t, p, k, d) {
  if (!atCamp(t) || !(k in p.pack)) return 'Only at camp.';
  if (d > 0) {
    if (spare(k, p) < 1) return 'There is no more of that in the stores.';
    if (k === 'ammo' && !gunPer(p)) return `${first(p.id)} has no gun to use it in.`;
    if (!canTake(t, p, k)) return `${first(p.id)} has no room for that.`;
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
