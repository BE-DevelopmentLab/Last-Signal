// Going through a body by hand. Rules only: nothing here touches the screen.
// Whoever you lead kneels by a body while E is held (F.tend), and after FIELD.strip seconds knows what is there: F.loot is that body.
// What the body has is b.kit, as it always was. Where each thing lies (pockets, pouches, pack) is worked out from that, like layout() does for your own people.
// Nothing changes hands by itself: bodyTake moves one thing into someone's squares, bodyWear puts it on, bodyLeave lays one of yours down.
// The automatic player still sends everyone through the bodies at once (F.strip, search in fight.js).

// As it is called once it is yours. The first of their radios stays tuned to their traffic, the next are worth more as radios
const bodyAs = k => (k === 'rad' ? (G.camp.scanner || G.teams.some(q => q.bag.scanner) ? 'found' : 'scanner') : k),
  bodyKeys = b =>
    Object.keys(b.kit)
      .filter(k => b.kit[k] > 0 && (k === 'rad' || GEAR[k] || HAULS.includes(k)))
      .sort(),
  bodyReach = (L, b) => dist(L, b) < HANDS.body.reach,
  // the closest body with anything left on it
  bodyNear = () => {
    const L = lead();
    return (L && !F.ride && F.bodies.filter(b => b.foe && !b.empty && bodyReach(L, b)).sort((a, b) => dist(a, L) - dist(b, L))[0]) || null;
  };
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
function bodyLayout(b) {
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
// E held by a body. tap: a button or a finger started it, and it goes on by itself
function bodyStart(tap) {
  const b = bodyNear();
  if (!b || F.hot() || F.men.some(m => m.down)) return false;
  F.look = b;
  b.tap = !!tap;
  return true;
}
function bodyStep(L, moving, dt) {
  if (F.loot && (!F.bodies.includes(F.loot) || F.hot() || F.ride || L.down || dist(L, F.loot) > HANDS.body.reach * 1.6)) bodyShut();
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
  if (!b) return;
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
const bodyGot = (b, k) => {
  b.kit[k]--;
  F.haul[k] = (F.haul[k] || 0) + 1;
  if (WEARS[bodyAs(k)]) knowWear(bodyAs(k));
};
// One thing from the body into p's squares. to: { at, x, y, r }, or nothing for wherever it fits on p. Returns words when it cannot be done
function bodyTake(t, p, b, k, to) {
  if (!(b.kit[k] > 0)) return 'It is not there any more.';
  const as = bodyAs(k),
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
  bodyGot(b, k);
  return null;
}
// Straight from the body onto p: armor for someone who has none, a long gun for someone with a pistol or nothing, anything else that is worn
function bodyWear(t, p, b, k, slot) {
  if (!(b.kit[k] > 0)) return 'It is not there any more.';
  const kit = b.kit;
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
  bodyGot(b, k);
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
  b.kit[k] = (b.kit[k] || 0) + 1;
  b.empty = false;
  if (F.haul[k] > 0) F.haul[k]--;
  return null;
}
