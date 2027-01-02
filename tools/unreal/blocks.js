// Explosives in blocks: you choose how many to stack, and what they do depends on it. Brad's wish of Dec 29, 2026. Loaded after raidblock.js.
// One "charge" in a bag is one block of C4, 1.25 lb. c.n: how many a placed charge holds. One from before this has two, for it did what two do now
const BLOCKS = {
  most: 12,
  lb: 1.25,
  gen: { stop: 1, end: 3, days: [9, 14] }, // for a listening post's generator. days: until there is another, when it is destroyed
  car: { stop: 1, end: 2 },
  tree: { re: 1.34, formula: 40 }, // the Army's: pounds of TNT = inches through, squared, / 40, for a charge on the outside. re: C4 against TNT
};
if (typeof GEAR !== 'undefined' && GEAR.charge) {
  Object.assign(GEAR.charge, { name: 'block of explosive', many: 'blocks of explosive', size: [1, 2] });
  if (typeof CARRY !== 'undefined' && CARRY.lb) CARRY.lb.charge = BLOCKS.lb;
  Object.assign(BUILDS.charge, {
    name: 'Block of explosive',
    parts: 2,
    text: 'Carry it on foot, choose how many to stack, place them, get clear and set them off. One stops an engine, two destroy a truck.',
  });
}
// Blocks to cut a tree through, thick in metres
const treeBlocks = thick => Math.max(1, Math.round((thick / 0.0254) ** 2 / BLOCKS.tree.formula / BLOCKS.tree.re / BLOCKS.lb)),
  blocksIn = c => (c.load === 'nade' ? 0 : (c.n ?? (c.how === 'wire' ? 1 : 2))),
  blastK = n => Math.cbrt(n / 2); // how much further it reaches than two
// How many are to be placed. d: one more or one less
function blocksPick(d = 0) {
  const have = (F.t && F.t.bag.charge) || 0;
  F.blocks = clamp((F.blocks || 1) + d, 1, Math.max(1, Math.min(BLOCKS.most, have)));
  return F.blocks;
}
// The trunk a charge here would lie against
const trunkAt = (q, L = F.stems) => {
  let b = null,
    bd = LIFE * 1.3;
  for (const s of L) {
    const d = Math.hypot(s[0] - q.x, s[1] - q.y) - s[2];
    if (d < bd) {
      bd = d;
      b = s;
    }
  }
  return b;
};
// What so many do where they stand now, for the screen
function blocksSay() {
  const L = lead(),
    n = blocksPick();
  if (!L || !(F.t.bag.charge > 0)) return null;
  const words = `${n} block${n > 1 ? 's' : ''}`,
    at = { x: L.x + Math.sin(L.h) * 2.5, y: L.y + Math.cos(L.h) * 2.5 },
    v = vehicleNear(L),
    p = G.posts.find(o => o.down < G.t && dist(o, at) < 45),
    s = trunkAt(at);
  if (v) return `${words}: ${n >= BLOCKS.car.end ? 'destroys' : 'stops'} the ${VEHICLES[v.kind].name}`;
  if (p) return `${words}: ${n >= BLOCKS.gen.end ? 'destroys the generator' : 'stops the generator for a few days'}`;
  if (s) {
    const c = cuts()[treeKey(s)],
      need = Math.max(1, Math.ceil(treeBlocks(treeThick(s[2])) * (1 - (c ? c.at : 0))));
    return `${words}: ${n >= need ? 'brings this tree down, toward the side the charge is on' : `not enough for this tree, it takes ${need}`}`;
  }
  return `${words}. Get ${Math.round((CHARGE.safe * blastK(n)) / LIFE)} m clear`;
}
if (typeof fStep === 'function') {
  setCharge = (old => (L, secs) => {
    const t = F.t,
      n = Math.min(blocksPick(), t.bag.charge || 0),
      had = G.charges.length;
    const safe = CHARGE.safe;
    CHARGE.safe = safe * blastK(n); // for the words
    try {
      old(L, secs);
    } finally {
      CHARGE.safe = safe;
    }
    if (G.charges.length === had) return;
    t.bag.charge -= n - 1;
    G.charges[G.charges.length - 1].n = n;
  })(setCharge);
  blow = (old => () => {
    const L = lead(),
      C = L ? chargesOn(L) : [],
      safe = CHARGE.safe;
    CHARGE.safe = safe * Math.max(...C.map(c => blastK(blocksIn(c))), 0.5);
    try {
      return old();
    } finally {
      CHARGE.safe = safe;
    }
  })(blow);
  // all of them come back when a charge is taken up
  handsAll = (old => () => {
    const A = old();
    for (const q of A)
      if (q.do === 'lift') {
        const c = G.charges.find(o => o.x === q.x && o.y === q.y),
          go = q.go;
        if (!c || c.how === 'wire') continue;
        q.go = () => {
          const t = F.t;
          go();
          if (!G.charges.includes(c)) t.bag.charge += blocksIn(c) - 1;
        };
      }
    return A;
  })(handsAll);
  explode = (old => (c, w) => {
    const n = blocksIn(c) || 2,
      k = blastK(n),
      was = { kill: CHARGE.kill, hurt: CHARGE.hurt, wreck: CHARGE.wreck },
      tr0 = c.tr && G.trucks.find(q => q.id === c.tr),
      at = tr0 ? { x: tr0.x, y: tr0.y } : { x: c.x, y: c.y },
      small = n < BLOCKS.car.end,
      wayTo = b => (typeof blastReach === 'function' ? blastReach(c, at, b) / (CHARGE.wreck * 0.6) : 1),
      by = small
        ? [
            ...G.trucks.filter(q => boxD(trBox(q), at) < was.wreck * 0.35 * wayTo(trBox(q))).map(tr => ({ tr })),
            ...CARS.filter(q => VEHICLES[q.kind] && !/gone|burnt/.test(G.cars[q.key] || '') && boxD(q.wall, at) < was.wreck * 0.35 * wayTo(q.wall)).map(
              car => ({ car }),
            ),
          ]
        : [],
      posts = G.posts.filter(p => p.down < G.t && dist(p, at) < 45),
      stood = F.t ? stemList(at, 60) : [];
    // one block leaves vehicles where they are, with a hole in the engine
    Object.assign(CHARGE, { kill: was.kill * k, hurt: was.hurt * k, wreck: small ? -1 : was.wreck });
    try {
      old(c, w);
    } finally {
      Object.assign(CHARGE, was);
    }
    for (const q of by)
      if (q.tr) {
        if (!q.tr.kind || q.tr.kind === 'truck') G.wheels = (G.wheels || 0) + (q.tr.dead ? 0 : 1);
        Object.assign(q.tr, { stopped: 'charge', eng: 1 });
        if (!q.tr.col) q.tr.dead = true;
        const p = G.patrols.find(o => o.id === q.tr.owner);
        if (p && !p.convoy) p.truck = false;
      } else if (runs_(q.car)) G.cars[q.car.key] = 'dead';
    if (n >= BLOCKS.gen.end) for (const p of posts) if (p.down > G.t) p.down = G.t + rr(...BLOCKS.gen.days) * 1440;
    // a trunk it lay against. It goes toward the charge, where the wood is gone
    const s = F.t && trunkAt(at, stood);
    if (!s || cuts()[treeKey(s)]?.down) return;
    const q = cuts()[treeKey(s)] || (G.cut[treeKey(s)] = { x: s[0], y: s[1], r: s[2], tall: s[3], at: 0, a: 0 }),
      need = treeBlocks(treeThick(s[2]));
    if (n >= need * (1 - q.at) - 0.01) Object.assign(q, { at: 1, a: Math.atan2(at.x - s[0], at.y - s[1]), fall: F.s });
    else {
      q.at = Math.min(FELL.hinge * 0.95, q.at + n / need);
      tell('It tore into the trunk, and the tree still stands. An axe or more blocks will finish it.');
    }
  })(explode);
}
