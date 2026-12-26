// Going through a body by hand. Rules only: nothing here touches the screen.
// Whoever you lead kneels by a body while F is held (F.tend), and after FIELD.strip seconds knows what is there: F.loot is that body.
// What the body has is b.kit, as it always was. Where each thing lies (pockets, pouches, pack) is worked out from that, like layout() does for your own people.
// Nothing changes hands by itself: bodyTake moves one thing into someone's squares, bodyWear puts it on, bodyLeave lays one of yours down.
// The automatic player still sends everyone through the bodies at once (F.strip, search in fight.js).
// A desk, a shelf or a cupboard is gone through the same way (Brad, Dec 26, 2026): what a search finds waits in it, in G.rooms[i].left by the number of the thing,
// and F.loot is then { house, open }: each thing that was searched and holds something is one bag. S.choose off: searchSpot in hands.js takes it all at once, as it did.
S.choose = true;

// As it is called once it is yours. The first of their radios stays tuned to their traffic, the next are worth more as radios
const bodyAs = k => (k === 'rad' ? (G.camp.scanner || G.teams.some(q => q.bag.scanner) ? 'found' : 'scanner') : k),
  bodyKeys = b =>
    Object.keys(b.kit)
      .filter(k => b.kit[k] > 0 && (k === 'rad' || GEAR[k] || HAULS.includes(k)))
      .sort(),
  bodyReach = (L, b) => dist(L, b) < HANDS.body.reach,
  bodyKey = b => gazeAt({ do: 'loot', x: b.x, y: b.y }),
  // the body you look at with anything left on it, or the closest
  bodyNear = () => {
    const L = lead();
    return (
      (L &&
        !F.ride &&
        F.bodies.filter(b => b.foe && !b.empty && bodyReach(L, b)).sort((a, b) => (bodyKey(a) ?? 9) - (bodyKey(b) ?? 9) || dist(a, L) - dist(b, L))[0]) ||
      null
    );
  };
// ---- Things in a building ----
const SPOT_AS = { ham: 'found', frs: 'foundf' },
  lootAs = (b, k) => (b.house ? SPOT_AS[k] || k : bodyAs(k)),
  lootKit = (b, at) => (b.house ? houseKit(b.house, +String(at).slice(1)) : b.kit),
  houseSpots = h => h.spots.filter(s => Object.values(houseKit(h, s.k)).some(n => n > 0)),
  lootEmpty = b => (b.house ? !houseSpots(b.house).length : !bodyKeys(b).length);
// What still lies in one thing. At a place with a stock it is never more than the place has left
function houseKit(h, sk) {
  const room = G.rooms[h.i],
    o = room && room.left && room.left[sk],
    st = ownerOf(h) === 'stock' && G.stock[h.b.at];
  if (!o) return {};
  if (st) for (const k in o) o[k] = Math.min(o[k], Math.max(0, Math.floor(st[k] || 0)));
  return o;
}
function houseLeft(h) {
  const all = {};
  for (const s of houseSpots(h)) for (const [k, n] of Object.entries(houseKit(h, s.k))) if (n > 0) all[k] = (all[k] || 0) + n;
  return all;
}
// sk: the thing that was just searched, which stands open
function houseOpen(h, sk) {
  const b = (h.loot = h.loot || { house: h, open: {} });
  if (sk !== undefined) {
    b.open['s' + sk] = true;
    b.last = sk;
  }
  F.look = null;
  F.loot = b;
}
function houseLayout(b, p) {
  const grids = [],
    put = [];
  for (const s of houseSpots(b.house)) {
    const at = 's' + s.k,
      kit = houseKit(b.house, s.k),
      name = THINGS[s.kind].name,
      g = newGrid({ at, name: name[0].toUpperCase() + name.slice(1), kind: s.kind, size: [6, 40] });
    for (const k of Object.keys(kit).sort()) {
      const as = lootAs(b, k),
        [w, h] = sizeOf(as, p);
      for (let n = w ? kit[k] : 0; n > 0; n--) {
        const q = findIn(g, w, h);
        if (!q) break;
        fillAt(g, q.x, q.y, q.w, q.h);
        put.push({ k, as, at, ...q });
      }
    }
    g.h = Math.max(1, ...put.filter(q => q.at === at).map(q => q.y + q.h));
    g.size = [g.w, g.h];
    g.rows.length = g.h;
    grids.push(g);
  }
  return { grids, put };
}
// What on them holds things. worn is not a bag: it is what they have on and in their hands, and is as long as it needs to be
function bodyBags(b) {
  const k = b.kit,
    L = [{ at: 'worn', name: 'Worn and in their hands', pic: b.w && k[b.w] > 0 ? b.w : 'uni', size: [8, 0] }];
  if (k.vest > 0) L.push({ at: 'vest', name: 'Armor pouches', pic: 'vest', size: CARRY.vest });
  if (k.dutybelt > 0) L.push({ at: 'belt', name: 'Belt pouches', pic: 'dutybelt', size: WEARS.dutybelt.grid });
  L.push({ at: 'pockets', name: 'Pockets', pic: 'uni', size: CARRY.pockets });
  if (k.aidbag > 0) L.push({ at: 'aidbag', name: 'Aid pouch', pic: 'aidbag', size: WEARS.aidbag.grid || [2, 2] });
  if (k.ruck > 0) L.push({ at: 'pack', name: 'Ruck', pic: 'ruck', size: WEARS.ruck.grid });
  return L;
}
// Where a thing is looked for first
const BODY_IN = { meds: ['aidbag', 'pockets', 'pack'], food: ['pack', 'pockets'], ammo: ['vest', 'belt', 'pockets', 'pack'], rad: ['pack', 'pockets'] },
  BODY_SMALL = ['vest', 'belt', 'pockets', 'pack', 'aidbag'],
  bodyWorn = k => !!(WEAPONS[k] || WEARS[k] || k === 'vest' || k === 'soft' || k === 'uni');
// grids: each bag with its squares. put: every single thing, { k (in b.kit), as (once it is yours), at, x, y, w, h, r }
function bodyLayout(b, p) {
  if (b.house) return houseLayout(b, p);
  const grids = bodyBags(b).map(g => newGrid({ ...g, size: g.at === 'worn' ? [8, 40] : g.size })),
    put = [],
    who = { weapon: b.w && WEAPONS[b.w] ? b.w : 'ak' };
  for (const k of bodyKeys(b)) {
    const as = bodyAs(k),
      [w, h] = sizeOf(as, who);
    if (!w) continue;
    const order = [...(bodyWorn(k) ? [] : BODY_IN[k] || BODY_SMALL), 'worn'];
    for (let n = b.kit[k]; n > 0; n--)
      for (const at of order) {
        const g = grids.find(q => q.at === at),
          q = g && findIn(g, w, h);
        if (!q) continue;
        fillAt(g, q.x, q.y, q.w, q.h);
        put.push({ k, as, at, ...q });
        break;
      }
  }
  const worn = grids[0];
  worn.h = Math.max(1, ...put.filter(q => q.at === 'worn').map(q => q.y + q.h));
  worn.size = [worn.w, worn.h];
  worn.rows.length = worn.h;
  return { grids, put };
}
// F held by a body. tap: a button or a finger started it, and it goes on by itself
function bodyStart(tap) {
  const b = bodyNear();
  if (!b || F.hot() || F.men.some(m => m.down)) return false;
  F.look = b;
  b.tap = !!tap;
  return true;
}
function bodyStep(L, moving, dt) {
  const o = F.loot;
  if (o && (F.hot() || F.ride || L.down || (o.house ? houseAt(L) !== o.house : !F.bodies.includes(o) || dist(L, o) > HANDS.body.reach * 1.6))) bodyShut();
  const b = F.look;
  if (!b) return;
  if (!(F.tend || b.tap) || moving || F.hot() || F.ride || L.down || !F.bodies.includes(b) || b.empty || !bodyReach(L, b)) {
    b.look = 0;
    F.look = null;
    return;
  }
  L.low = true;
  b.by = L.id;
  b.look += dt / (b.seen ? HANDS.body.again : FIELD.strip);
  if (b.look < 1) return;
  b.look = 0;
  F.look = null;
  bodyOpen(b);
}
function bodyOpen(b) {
  const k = b.kit;
  if (k.vest && k.lv === 2) Object.assign(k, { soft: 1, vest: 0 });
  if (!b.seen) {
    b.seen = true;
    b.open = {};
  }
  F.searched++;
  F.looked = F.looked || [];
  if (!F.looked.includes(b)) F.looked.push(b);
  F.loot = b;
}
function bodyShut() {
  const b = F.loot;
  F.loot = null;
  if (!b || b.house) return; // a building is written up when they leave it (sumRoom)
  if (!bodyKeys(b).length) b.empty = true;
  // what was taken is told once they are done with this one. Looking again and taking nothing is not worth a word
  if (b.told && !Object.values(F.haul).some(n => n > 0)) Object.assign(F, { searched: 0, looked: [], left: {} });
  else sumHaul();
  b.told = true;
}
// What is still on the bodies you went through, for the words when it is over. Called by sumHaul
function bodyLeft() {
  for (const b of F.looked || []) {
    for (const k of bodyKeys(b)) F.left[bodyAs(k)] = (F.left[bodyAs(k)] || 0) + b.kit[k];
    if (b !== F.loot) b.empty = b.empty || !bodyKeys(b).length;
  }
  F.looked = F.loot ? [F.loot] : [];
}
function bodyGot(b, k, at) {
  lootKit(b, at)[k]--;
  if (WEARS[lootAs(b, k)]) knowWear(lootAs(b, k));
  if (!b.house) return void (F.haul[k] = (F.haul[k] || 0) + 1);
  const h = b.house,
    sk = +String(at).slice(1),
    room = G.rooms[h.i],
    H = (F.rooms[h.i] = F.rooms[h.i] || { h, haul: {}, n: 0 }),
    own = ownerOf(h);
  H.haul[k] = (H.haul[k] || 0) + 1;
  H.n = H.n || 1;
  if (own === 'stock' && G.stock[h.b.at][k] > 0) G.stock[h.b.at][k]--;
  room.took = room.took || [];
  if (own === 'lived' && !room.took.includes(sk)) {
    // once for each cupboard, as it was when everything in it was taken at once
    room.took.push(sk);
    const o = G.towns.find(q => q.id === h.b.at);
    if (o) o.trust = Math.max(0, o.trust - HANDS.home);
    H.stole = true;
    tell('The people who live here saw you take it.');
  }
}
// One thing from the body into p's squares. to: { at, x, y, r }, or nothing for wherever it fits on p. Returns words when it cannot be done
// bag: which of its bags, where a bag has things of its own (a building's)
function bodyTake(t, p, b, k, to, bag) {
  if (!(lootKit(b, bag)[k] > 0)) return 'It is not there any more.';
  const as = lootAs(b, k),
    [a, c] = sizeOf(as, p),
    grids = layout(t).on[p.id].grids;
  let at = null;
  if (to) {
    const g = grids.find(i => i.at === to.at),
      [w, h] = to.r ? [c, a] : [a, c];
    if (!g || !freeAt(g, to.x, to.y, w, h)) return 'It does not fit there.';
    at = { at: to.at, x: to.x, y: to.y, r: to.r ? 1 : 0 };
  } else
    for (const g of a * c <= 2 ? grids : [...grids].reverse()) {
      const f = !at && findIn(g, a, c);
      if (f) at = { at: g.at, x: f.x, y: f.y, r: f.r };
    }
  if (!at) return `${first(p.id)} has no room for that.`;
  keepSpots(t);
  p.spots.push({ k: as, ...at });
  if (HAULS.includes(as)) t.carry[as] = (t.carry[as] || 0) + 1;
  else t.bag[as] = (t.bag[as] || 0) + 1;
  bodyGot(b, k, bag);
  return null;
}
// Straight from the body onto p: armor for someone who has none, a long gun for someone with a pistol or nothing, anything else that is worn
function bodyWear(t, p, b, k, slot, at) {
  const kit = lootKit(b, at);
  if (!(kit[k] > 0)) return 'It is not there any more.';
  if (b.house && !WEARS[k]) return 'Put it in a pack. Weapons and armor are changed over at camp.';
  if (k === 'vest' || k === 'soft') {
    if (p.armor > 0) return `${first(p.id)} has armor on already.`;
    p.armor = kit.left;
    p.lv = kit.lv;
    bodyGot(b, k);
    return null;
  }
  if (WEAPONS[k]) {
    const bare_ = p.weapon === 'none';
    if (!bare_ && (p.weapon !== 'pistol' || p.can))
      return `${first(p.id)} keeps the ${WEAPONS[p.weapon].name}. Put this one in a pack, and change over at camp.`;
    arm(p, k, WEAPONS[k].rounds);
    if (!bare_) hasRoom(t, 'pistol') ? (t.bag.pistol = (t.bag.pistol || 0) + 1) : (kit.pistol = (kit.pistol || 0) + 1);
    bodyGot(b, k);
    const m = F.men.find(q => q.id === p.id);
    if (m) m.mag = Math.min(p.ammo, GUNS[p.weapon].mag);
    return null;
  }
  if (!WEARS[k] || WEARS[k].slot !== slot) return 'That does not go there.';
  // through the pack and on: what came off needs a place
  t.bag[k] = (t.bag[k] || 0) + 1;
  const no = wearIt(t, p, slot, k);
  if (no) {
    t.bag[k]--;
    return no;
  }
  bodyGot(b, k, at);
  return null;
}
// One of yours laid down by the body. thing: as layout() put it
function bodyLeave(t, p, b, thing) {
  const k = thing.k;
  const own = HAULS.includes(k);
  if (k === 'mags' || !(own ? t.carry[k] > 0 : t.bag[k] > 0) || !(own || GEAR[k])) return 'That stays with you.';
  keepSpots(t);
  const i = p.spots.findIndex(q => q.k === k && q.at === thing.at && q.x === thing.x && q.y === thing.y);
  if (i < 0) return 'It is not there any more.';
  p.spots.splice(i, 1);
  if (!own) t.bag[k]--;
  else {
    t.carry[k]--;
    if (p.pack[k] > 0) p.pack[k]--;
  }
  if (b.house) {
    // into the thing that was opened last
    const h = b.house,
      room = G.rooms[h.i],
      sk = b.last ?? (houseSpots(h)[0] || h.spots[0]).k,
      was = Object.keys(SPOT_AS).find(i => SPOT_AS[i] === k) || k,
      H = F.rooms[h.i];
    room.left = room.left || {};
    // counted in first, so that what the place has left does not cut it off
    if (ownerOf(h) === 'stock') G.stock[h.b.at][was] = (G.stock[h.b.at][was] || 0) + 1;
    (room.left[sk] = room.left[sk] || {})[was] = (room.left[sk][was] || 0) + 1;
    if (H && H.haul[was] > 0) H.haul[was]--;
    return null;
  }
  b.kit[k] = (b.kit[k] || 0) + 1;
  b.empty = false;
  if (F.haul[k] > 0) F.haul[k]--;
  return null;
}
