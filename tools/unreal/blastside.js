// A charge on a tree, a vehicle or a wall goes off where it sits, and outward from there: what it sits on shields what is behind it. Brad, Jan 2, 2027:
// "c4 blasts on trees and objects should be directional and from where the charge is placed". Loaded after blocks.js. On open ground nothing changes.
// explode in hands.js asks S.way and S.reach, if they are there: SIDE_LINES says which of its lines change, for whoever puts this in.
// c.up: metres above the ground. c.a: the way it goes out. c.on: 'tree', 'car' or 'wall'. c.back: how much gets behind, 0 to 1. c.rel: where on a truck
const SIDE = {
  on: true,
  up: 0.6, // two feet
  onCar: { truck: 1.45, pickup: 0.85, f150: 0.85 }, // on the bed or the door: two feet up is between an army truck's wheels
  near: 1.3, // metres to what it is put on
  bark: 1.11, // at true scale a trunk is drawn that much wider than s[2] at this height, measured on 11 of Unreal's trees
  gap: 0.08, // metres between the surface and the middle of the charge
  front: 0.15, // that much more straight out
  full: 0.5, // cosine of the angle up to which all of it arrives
  none: -0.35, // and from which only what gets round
  tree: { thin: 0.35, per: 0.4, least: 0.12 }, // a thicker trunk holds back more
  car: 0.12,
  wall: { hard: 0.08, soft: 0.3 },
  // once it is cut through, a little comes out of the back, pushed through from the front: in line with the charge, and not far
  out: { cos: 0.93, far: 8, most: 0.45 }, // within 21 degrees, metres, and how much of it close by
  low: 0.35, // over something lower than a metre
};
const SIDE_LINES = [
  ['CHARGE.hurt - CHARGE.kill))) * k;', 'CHARGE.hurt - CHARGE.kill))) * (S.way ? S.way(c, at, q, k) : k);'],
  [
    'if (boxD(trBox(q), at) < CHARGE.wreck * 0.6 && q !== F.ride)',
    'if (boxD(trBox(q), at) < (S.reach ? S.reach(c, at, trBox(q)) : CHARGE.wreck * 0.6) && q !== F.ride)',
  ],
  ['boxD(q.wall, at) < CHARGE.wreck * 0.6)', 'boxD(q.wall, at) < (S.reach ? S.reach(c, at, q.wall) : CHARGE.wreck * 0.6))'],
];
// How much of it goes toward q. k: what is left behind brick and stone, 1 when nothing is in between
function blastWay(c, at, q, k = 1) {
  if (c.a == null || !SIDE.on) return k;
  const d = Math.max(0.1, dist(at, q)),
    u = ((q.x - at.x) * Math.sin(c.a) + (q.y - at.y) * Math.cos(c.a)) / d,
    s = clamp((u - SIDE.none) / (SIDE.full - SIDE.none), 0, 1),
    way = c.back + (1 - c.back) * s * s * (3 - 2 * s) + SIDE.front * Math.max(0, u);
  if (c.cut && -u > SIDE.out.cos && d < SIDE.out.far * LIFE) return Math.min(k, Math.max(way, SIDE.out.most * (1 - d / (SIDE.out.far * LIFE))));
  return k < 1 ? Math.min(k, way) : way;
}
// How far off it still destroys a vehicle. The one it sits on always
const blastReach = (c, at, b) => CHARGE.wreck * 0.6 * (c.a == null || boxD(b, at) < SIDE.gap * LIFE * 3 ? 1 : Math.min(1, blastWay(c, at, b)));
// The point of a box nearest to q, and the way out from there
function boxFace(b, q) {
  const c = Math.cos(b.r),
    s = Math.sin(b.r),
    dx = q.x - b.x,
    dy = q.y - b.y,
    u = dx * c - dy * s,
    v = dx * s + dy * c;
  let pu = clamp(u, -b.w, b.w),
    pv = clamp(v, -b.d, b.d);
  // which side: the one q stands off furthest
  const long = Math.abs(u) - b.w > Math.abs(v) - b.d,
    nu = long ? Math.sign(u) || 1 : 0,
    nv = long ? 0 : Math.sign(v) || 1;
  if (long) pu = nu * b.w;
  else pv = nv * b.d;
  const out = (a, o) => ({ x: a * c + o * s, y: -a * s + o * c }),
    p = out(pu, pv),
    n = out(nu, nv);
  return { x: b.x + p.x, y: b.y + p.y, a: Math.atan2(n.x, n.y), deep: (2 * (long ? b.w : b.d)) / LIFE };
}
// Does it go through what it sits on
function cutsThrough(c) {
  const n = blocksIn(c) || 2;
  if (c.on === 'car') return n >= BLOCKS.car.end;
  if (c.on === 'wall') return c.back >= SIDE.wall.soft;
  const s = F.t && trunkAt(c, stemList(c, 60));
  return !!s && n >= treeBlocks(treeThick(s[2])) * (1 - (cuts()[treeKey(s)]?.at || 0)) - 0.01;
}
// What a charge at q is put on, by someone standing at L
function sideOf(c, L) {
  const v = vehicleNear(L),
    gap = SIDE.gap * LIFE,
    put = (f, on, back, high, up = SIDE.up) => ({
      x: f.x + Math.sin(f.a) * gap,
      y: f.y + Math.cos(f.a) * gap,
      a: f.a,
      deep: f.deep, // metres to the far side
      on,
      back: high < 1 ? Math.max(back, SIDE.low) : back,
      up: Math.min(up, high * 0.7),
    });
  if (v) return put(boxFace(v.tr ? trBox(v.tr) : v.car.wall, L), 'car', SIDE.car, 9, SIDE.onCar[v.kind]);
  const s = trunkAt(c);
  if (s) {
    const thick = treeThick(s[2]),
      a = Math.hypot(L.x - s[0], L.y - s[1]) > 0.1 ? Math.atan2(L.x - s[0], L.y - s[1]) : wrap(L.h + Math.PI),
      r = typeof TRUE_SCALE !== 'undefined' && TRUE_SCALE ? s[2] * SIDE.bark : (thick / 2) * LIFE;
    return put(
      { x: s[0] + Math.sin(a) * r, y: s[1] + Math.cos(a) * r, a, deep: (2 * r) / LIFE },
      'tree',
      Math.max(SIDE.tree.least, SIDE.tree.thin - SIDE.tree.per * thick),
      9,
    );
  }
  let b = null,
    bd = SIDE.near * LIFE;
  for (const o of SOLIDS) {
    if (Math.abs(o.x - c.x) > 90 || Math.abs(o.y - c.y) > 90 || !(o.h > 0)) continue;
    const d = boxD(o, c);
    if (d < bd) {
      bd = d;
      b = o;
    }
  }
  return b && put(boxFace(b, L), 'wall', b.m === 'hard' ? SIDE.wall.hard : SIDE.wall.soft, b.h / LIFE);
}
if (typeof fStep === 'function') {
  S.way = blastWay;
  S.reach = blastReach;
  setCharge = (old => (L, secs) => {
    const had = G.charges.length;
    old(L, secs);
    const c = G.charges[had];
    if (!c || !SIDE.on) return;
    const f = sideOf(c, L);
    if (!f) return;
    Object.assign(c, f);
    const tr = c.tr && G.trucks.find(q => q.id === c.tr);
    if (tr) {
      // it goes where the truck goes
      const d = dist(tr, c),
        a = Math.atan2(c.x - tr.x, c.y - tr.y);
      c.rel = { d, at: wrap(a - (tr.h || 0)), a: wrap(c.a - (tr.h || 0)) };
    }
  })(setCharge);
  explode = (old => (c, w) => {
    if (c.a == null || !SIDE.on) return old(c, w);
    const n = F.booms.length,
      tr = c.tr,
      q = c.rel && tr && G.trucks.find(o => o.id === tr);
    if (q) {
      const h = q.h || 0;
      Object.assign(c, { x: q.x + Math.sin(h + c.rel.at) * c.rel.d, y: q.y + Math.cos(h + c.rel.at) * c.rel.d, a: wrap(h + c.rel.a) });
    }
    c.cut = cutsThrough(c);
    c.tr = null; // from where it sits, not from the middle of the truck
    try {
      old(c, w);
    } finally {
      c.tr = tr;
    }
    if (F.booms[n]) Object.assign(F.booms[n], { up: c.up, a: c.a, side: 1 - c.back, on: c.on, cut: c.cut, deep: c.deep });
  })(explode);
}
