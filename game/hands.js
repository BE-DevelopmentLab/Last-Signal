// What people do with their hands on foot: going into buildings, searching rooms and people, placing charges, wrecking and driving vehicles.
// Rules only, nothing here draws. fight.js calls handsStep each step, field.js shows it. Numbers are in HANDS, CHARGE, VEHICLES and INSIDE in data.js.
// Saved: G.rooms[i] for each building of BUILT that was opened, G.cars for vehicles that no longer stand as they were built,
// G.wrecks for burnt ones, G.charges, G.frisked for each town, and G.said for what its people told you (neighbors.js).
function fitHands(g) {
  g.rooms = g.rooms || {};
  g.cars = g.cars || {};
  g.wrecks = g.wrecks || [];
  g.frisked = g.frisked || {};
  g.said = g.said || {};
  if (g.stock) fitQuiet(g);
  if (g.stock) fitAmbush(g);
  if (g.stock) fitWear(g);
  if (g.charges) return;
  g.charges = [];
  // the quarry kept some for blasting, and the convoy was carrying some
  if (g.stock) for (const [id, n] of Object.entries({ QUARRY: 3, CONVOY: 1 })) if (g.stock[id]) g.stock[id].charge = n;
}
const handy = id => (knows(P(id), 'mechanic', 'soldier') ? HANDS.handy : 1) * wornBest([P(id)], 'handy'),
  fixer = id => knows(P(id), 'mechanic');
// Always the same number from 0 to 1 for the same thing in the same game
const lot = (a, b = 0) => mulberry(((G.seed | 0) * 31 + a * 7919 + b * 104729) | 0)();

// ---- Buildings with an inside ----
const HOUSES = BUILT.map((b, i) => ({ b, i, plan: INSIDE[b.kind], w: b.w / LIFE, d: b.d / LIFE })).filter(h => h.plan),
  WALL_M = 0.3; // how thick, in metres
let OPEN = []; // the ones whose door has been opened, with their walls and furniture in SOLIDS
const inPlan = (b, p) => {
    const dx = p.x - b.x,
      dy = p.y - b.y;
    return { u: (dx * Math.cos(b.r) - dy * Math.sin(b.r)) / LIFE, v: (dx * Math.sin(b.r) + dy * Math.cos(b.r)) / LIFE };
  },
  spotIn = (b, u, v) => ({ x: b.x + (Math.cos(b.r) * u + Math.sin(b.r) * v) * LIFE, y: b.y + (Math.cos(b.r) * v - Math.sin(b.r) * u) * LIFE }),
  within = (h, p, pad = 0) => {
    const q = inPlan(h.b, p);
    return Math.abs(q.u) < h.w + pad && Math.abs(q.v) < h.d + pad;
  },
  houseAt = p => OPEN.find(h => Math.abs(p.x - h.b.x) < 90 && Math.abs(p.y - h.b.y) < 90 && within(h, p)),
  // whose it is: a home people live in, an empty house, a shed, the army's, or a place with a stock of its own
  ownerOf = h =>
    G.stock[h.b.at]
      ? 'stock'
      : h.plan.papers || /^(TRUCKSTOP|BRIDGE)$/.test(h.b.at)
        ? 'army'
        : /^(farmA|farmB|trailer)$/.test(h.b.kind)
          ? boardedUp(h.b, h.i)
            ? 'empty'
            : 'lived'
          : 'shed',
  houseName = h => HOUSE_WORDS[h.b.kind] || 'building',
  HOUSE_WORDS = {
    farmA: 'house',
    farmB: 'house',
    trailer: 'trailer',
    school: 'school',
    store: 'store',
    church: 'church',
    tobacco: 'tobacco barn',
    redbarn: 'barn',
    post: 'post office',
    clinic: 'clinic',
    garage: 'garage',
    station: 'fire station',
    hamshack: 'ham shack',
    shed: 'shed',
    weigh: 'inspection building',
    cabin: 'cabin',
  };
const still = { visible: true }; // stands in for a picture where only the wall counts
function openHouse(h) {
  // the solid block becomes four walls with a door in the front, inner walls and furniture
  if (OPEN.includes(h)) return h;
  G.rooms[h.i] = G.rooms[h.i] || { done: [] };
  h.shell = h.shell || SOLIDS.find(s => s.built === h.i) || null;
  if (h.shell && SOLIDS.includes(h.shell)) SOLIDS.splice(SOLIDS.indexOf(h.shell), 1);
  const { b, w, d, plan } = h,
    hard = { hard: 'hard', log: 'log' }[STRUCT[b.kind].m] || 'board',
    [du, dw] = plan.door,
    parts = [],
    wall = (u0, v0, u1, v1, m = hard) => {
      const c = spotIn(b, (u0 + u1) / 2, (v0 + v1) / 2),
        L = Math.hypot(u1 - u0, v1 - v0);
      if (L < 0.05) return;
      parts.push({
        o: still,
        h: 13,
        x: c.x,
        y: c.y,
        w: (L * LIFE) / 2,
        d: (WALL_M * LIFE) / 2,
        r: b.r - Math.atan2(v1 - v0, u1 - u0),
        m,
        inner: [u0, v0, u1, v1],
      });
    };
  // a side of the house, less its doors and any window that is a gap with a sill under it. line: from a distance along it to a point
  const side = (from, to, line, doors, face) => {
    const L = doors.map(([at, gap]) => [at, gap]);
    if (plan.gaps) for (const [f, at, gap] of plan.panes) if (f === face) L.push([at, h.shutters ? CABIN.slit : gap, true]);
    for (const [at, gap, sill] of L.sort((a, b) => a[0] - b[0])) {
      wall(...line(from), ...line(at - gap / 2));
      from = at + gap / 2;
      if (!sill) continue;
      wall(...line(at - gap / 2), ...line(from));
      Object.assign(parts[parts.length - 1], { h: plan.gaps * LIFE, low: true, sill: true, shut: !!h.shutters });
    }
    wall(...line(from), ...line(to));
  };
  side(-w, w, u => [u, d], [[du, dw], ...(plan.open || [])], 'front');
  side(-w, w, u => [u, -d], plan.back ? [plan.back] : [], 'back');
  side(-d, d, v => [-w, v], [], 'left');
  side(-d, d, v => [w, v], [], 'right');
  for (const [k, at, mid, gap] of plan.rooms)
    if (k === 'v') {
      wall(-w, at, mid - gap / 2, at, 'board');
      wall(mid + gap / 2, at, w, at, 'board');
    } else {
      wall(at, -d, at, mid - gap / 2, 'board');
      wall(at, mid + gap / 2, at, d, 'board');
    }
  const thing = ([k, u, v, turn]) => {
    const { size, low } = THINGS[k],
      p = spotIn(b, u, v),
      q = {
        o: still,
        h: size[2] * LIFE,
        ...p,
        w: (size[0] * LIFE) / 2,
        d: (size[1] * LIFE) / 2,
        r: b.r + (turn * Math.PI) / 2,
        m: 'board',
        low: !!low,
        thing: k,
        u,
        v,
        turn,
      };
    parts.push(q);
    return q;
  };
  h.spots = plan.spots.map((s, k) => {
    const q = thing(s),
      a = (s[3] * Math.PI) / 2,
      out = THINGS[s[0]].size[1] / 2 + 0.55,
      // in front of it, or beside it or behind it when that is a wall
      stand = [
        [0, out],
        [THINGS[s[0]].size[0] / 2 + 0.55, 0],
        [-THINGS[s[0]].size[0] / 2 - 0.55, 0],
        [0, -out],
      ]
        .map(([i, j]) => ({ u: s[1] + Math.cos(a) * i + Math.sin(a) * j, v: s[2] - Math.sin(a) * i + Math.cos(a) * j }))
        .find(p => Math.abs(p.u) < w - 0.45 && Math.abs(p.v) < d - 0.45 && !parts.some(o => o !== q && inBox(o, spotIn(b, p.u, p.v), 1.4))) || {
        u: s[1],
        v: s[2],
      };
    return { h, k, kind: s[0], x: q.x, y: q.y, box: q, stand: spotIn(b, stand.u, stand.v), look: 0 };
  });
  for (const m of plan.more || []) thing(m);
  h.parts = parts;
  SOLIDS.push(...parts);
  OPEN.push(h);
  return h;
}
const inBox = (b, p, pad) => {
  const dx = p.x - b.x,
    dy = p.y - b.y,
    c = Math.cos(b.r),
    s = Math.sin(b.r);
  return Math.abs(dx * c - dy * s) < b.w + pad && Math.abs(dx * s + dy * c) < b.d + pad;
};
function shutHouse(h) {
  for (const q of h.parts) SOLIDS.splice(SOLIDS.indexOf(q), 1);
  if (h.shell) SOLIDS.push(h.shell);
  OPEN = OPEN.filter(o => o !== h);
}
// Makes the valley match the game being played: another game may have been loaded
function syncHouses() {
  for (const h of OPEN.slice()) if (!G.rooms[h.i]) shutHouse(h);
  for (const h of HOUSES) if (G.rooms[h.i] && h !== CABIN_HOUSE) openHouse(h);
  syncCabin();
}
// The way from m to q through whichever door or opening lies between them. Returns q itself when nothing does
function viaDoor(m, q) {
  if (!OPEN.length) return q;
  const a = houseAt(m),
    b = houseAt(q),
    h = a || b;
  if (!h) return q;
  const p = inPlan(h.b, m);
  let [du, dw] = h.plan.door,
    s = 1; // the front door, or the one at the back when that is the shorter way
  if (a !== b) {
    if (h.plan.back) {
      const o = inPlan(h.b, q),
        way = (u, v) => Math.hypot(p.u - u, p.v - v) + Math.hypot(o.u - u, o.v - v);
      if (way(h.plan.back[0], -h.d) < way(du, h.d)) {
        [du, dw] = h.plan.back;
        s = -1;
      }
    }
    // straight through once they are in line with it
    const past = a ? -1 : 1;
    if (Math.abs(p.u - du) < dw / 2 - 0.3 && Math.abs(p.v - s * h.d) < 1.7) return spotIn(h.b, du, s * (h.d - past * 1.3));
    const near = { u: du, v: s * (h.d + past * 1.1) };
    if (a) return within2(h, p, near) || spotIn(h.b, near.u, near.v);
    return spotIn(h.b, near.u, near.v);
  }
  return within2(h, p, inPlan(h.b, q)) || q;
}
// The same for the inner walls. p and to are in the building's own metres
function within2(h, p, to) {
  let best = null;
  for (const [k, at, mid, gap] of h.plan.rooms) {
    const [i, j] = k === 'v' ? ['v', 'u'] : ['u', 'v'],
      side = Math.sign(p[i] - at) || 1;
    if (side === Math.sign(to[i] - at)) continue;
    const d = Math.abs(p[i] - at);
    if (best && best.d < d) continue;
    const through = Math.abs(p[j] - mid) < gap / 2 - 0.3 && d < 1.5;
    best = { d, [i]: at + (through ? -side : side) * 0.9, [j]: mid };
  }
  return best && spotIn(h.b, best.u, best.v);
}
// A place beside the leader on the same side of the walls, for people keeping up with them. want: where they would stand in the open
function besideIn(L, want, k) {
  if (!OPEN.some(h => dist(h.b, L) < 130)) return want;
  const h = houseAt(L),
    ok = p => {
      if (houseAt(p) !== h || inWall(p.x, p.y, 1.6)) return false;
      return !h || !within2(h, inPlan(h.b, L), inPlan(h.b, p));
    };
  if (ok(want)) return want;
  for (const r of [6, 9, 12, 16, 21])
    for (let i = 0; i < 12; i++) {
      const a = k * 2.4 + i * 0.5236,
        p = { x: L.x + Math.sin(a) * r, y: L.y + Math.cos(a) * r };
      if (ok(p)) return p;
    }
  return { x: L.x, y: L.y };
}

// ---- Going through a room ----
const spotsLeft = h => h.spots.filter(s => !G.rooms[h.i].done.includes(s.k)),
  // everything still to be searched at a place with a stock, in open buildings and shut ones
  placeSpots = at => HOUSES.filter(h => h.b.at === at).reduce((n, h) => n + h.plan.spots.length - (G.rooms[h.i] ? G.rooms[h.i].done.length : 0), 0);
// Takes what there is room for, and says what. from loses what was taken
function takeSome(t, from, haul) {
  const got = (k, n = 1) => (haul[k] = (haul[k] || 0) + n);
  for (const k of [...Object.keys(GEAR), ...takeOrder(t)])
    while (from[k] > 0 && hasRoom(t, k)) {
      from[k]--;
      if (GEAR[k]) t.bag[k] = (t.bag[k] || 0) + 1;
      else t.carry[k]++;
      got(k);
    }
  for (const [k, bag] of [
    ['scanner', 'scanner'],
    ['ham', 'found'],
    ['frs', 'foundf'],
  ])
    if (from[k] > 0 && hasRoom(t, bag, from[k])) {
      t.bag[bag] = (t.bag[bag] || 0) + from[k];
      got(k, from[k]);
      from[k] = 0;
    }
  return haul;
}
const foundWords = h =>
  [
    loadWords(h),
    ...Object.keys(GEAR).map(k => (h[k] > 0 ? gearWords(k, h[k]) : '')),
    h.scanner ? 'a scanner' : '',
    h.ham ? 'a ham handheld' : '',
    h.frs ? 'a walkie-talkie' : '',
  ]
    .filter(Boolean)
    .join(', ');
function drawLot(kind, n) {
  const L = FINDS[kind],
    all = L.reduce((s, q) => s + q[1], 0);
  let r = n * all;
  return (L.find(q => (r -= q[1]) < 0) || L[0])[0];
}
function searchSpot(m, s, dt) {
  const t = F.t,
    room = G.rooms[s.h.i],
    who = ownerOf(s.h);
  s.by = m.id;
  s.look += dt / HANDS.look;
  m.v = 0;
  m.h += wrap(headTo(m, s) - m.h) * (1 - Math.exp(-dt * 10));
  if (s.look < 1) return;
  s.look = 0;
  const H = (F.rooms[s.h.i] = F.rooms[s.h.i] || { h: s.h, haul: {}, n: 0 }),
    name = THINGS[s.kind].name;
  let here = {},
    stock = null;
  if (who === 'stock') {
    // a share of what the place still has, so that searching by hand and by the clock come to the same
    stock = G.stock[s.h.b.at];
    const left = placeSpots(s.h.b.at);
    for (const k in stock) here[k] = left < 2 ? stock[k] : Math.min(stock[k], Math.floor((stock[k] / left) * 2 * R() + R() * 0.8));
  } else if (lot(s.h.i, s.k) < (who === 'lived' ? HANDS.lived : HANDS.found)) {
    const k = drawLot(who, lot(s.h.i, s.k + 50));
    here[k] = (1 + (lot(s.h.i, s.k + 90) < 0.35 ? 1 : 0)) * (k === 'ammo' ? 2 : 1); // magazines are small
  }
  const total = Object.values(here).reduce((a, b) => a + b, 0),
    // by hand, nothing is taken yet: it waits in the thing until someone chooses (loot.js). At a place with a stock it stays in the stock until then
    haul = S.choose ? {} : takeSome(t, stock ? { ...here } : here, {}),
    took = Object.values(haul).reduce((a, b) => a + b, 0);
  if (S.choose && total) (room.left = room.left || {})[s.k] = { ...here };
  if (!S.choose && total && !took) {
    F.ransack = false;
    H.full = true;
    tell('There is something here, but nobody can carry any more.');
    return;
  }
  for (const k in haul) {
    H.haul[k] = (H.haul[k] || 0) + haul[k];
    if (stock) stock[k] -= haul[k];
  }
  room.done.push(s.k);
  H.n++;
  const found = foundWords(haul);
  let say = found ? `Found ${found} in the ${name}.` : `Nothing in the ${name}.`;
  if (S.choose && total) say = m === lead() ? '' : `${first(m.id)} found something in the ${name}.`;
  if (took && who === 'lived') {
    const o = G.towns.find(q => q.id === s.h.b.at);
    if (o) o.trust = Math.max(0, o.trust - HANDS.home);
    H.stole = true;
    say += ' The people who live here saw you take it.';
  }
  if (s.h.plan.papers && s.h.plan.papers.includes(s.kind) && !room.read && R() < HANDS.papers) {
    room.read = true;
    say = (s.h.b.at === 'TRUCKSTOP' && deskOfRi(t)) || papers(t, `the ${name} in the ${houseName(s.h)}`) || say;
  }
  if (say) tell(say);
  if (S.choose && total && m === lead()) houseOpen(s.h, s.k);
  if (!spotsLeft(s.h).length) {
    F.ransack = false;
    // by hand it is written up when they leave, once they have chosen
    if (!S.choose) sumRoom(s.h.i);
    else if (!F.loot && houseSpots(s.h).length) houseOpen(s.h);
  }
}
// Written up when they leave a building or finish with it
function sumRoom(i) {
  const H = F.rooms[i];
  if (!H) return;
  delete F.rooms[i];
  if (!H.n && !H.full) return;
  const { h, haul } = H,
    pl = PLACE[h.b.at],
    own = ownerOf(h),
    all = !spotsLeft(h).length,
    stock = own === 'stock' && G.stock[h.b.at],
    empty = stock && !Object.values(stock).some(v => v > 0),
    got = foundWords(haul),
    left = S.choose ? foundWords(houseLeft(h)) : '';
  observe(F.t, {
    ...(stock ? { kind: 'place', id: h.b.at, v: empty ? 'empty' : loadWords(stock) || 'some left' } : { kind: 'fact' }),
    x: h.b.x,
    y: h.b.y,
    say: got ? 'LOADED AT' : 'NOTHING AT',
    text:
      `Searched ${all ? '' : 'part of '}${stock && placeOne(h) ? pl.name : `the ${houseName(h)} at ${pl.name}`}. ` +
      (got ? `Took ${got}.` : left ? 'Took nothing.' : 'Nothing worth taking.') +
      (left ? ` Left there: ${left}.` : '') +
      (H.stole ? ' People live there, and they will not forget it.' : '') +
      (H.full ? ' There is more than we could carry.' : ''),
  });
}
const placeOne = h => HOUSES.filter(o => o.b.at === h.b.at).length === 1;
// Papers of theirs: where a listening post is, or where a patrol is. Returns what they say, or null when they say nothing new
function papers(t, where) {
  const c = G.people.find(
    p => isHeld(p) && !(G.known.taken[p.id] && G.known.taken[p.id].at) && !t.obs.some(e => e.cap && e.cap.some(q => q.id === p.id && q.site)),
  );
  if (c) {
    const s = siteOf(c.cap.site),
      text = `Word from ${where}: ${c.name} is held at ${siteName(s)}.`;
    observe(t, { kind: 'fact', x: s.x, y: s.y, tone: 'good', say: 'FRIEND HELD AT', cap: capNews([c]), text });
    return text;
  }
  const named = namedPapers(t, where);
  if (named) return named;
  const post = G.posts.filter(p => !t.seen[p.id] && !G.known.posts.some(q => q.id === p.id) && !t.obs.some(e => e.kind === 'post' && e.id === p.id))[0];
  if (post) {
    const text = `A map from ${where} marks a listening post at ${locName(post)}.`;
    observe(t, { kind: 'post', id: post.id, x: post.x, y: post.y, tone: 'good', say: 'THEIR MAP SHOWS A POST AT', text });
    return text;
  }
  const p = G.patrols.filter(q => !q.out && !q.fight && dist(q, t) > 500).sort((a, b) => dist(a, t) - dist(b, t))[0];
  if (!p) return null;
  const text = `Orders from ${where} put a patrol of ${p.n} at ${locName(p)}${p.truck ? ', with a truck' : ''}.`;
  observe(t, { kind: 'enemy', id: p.id, x: p.x, y: p.y, n: p.n, sure: true, tone: 'warn', say: 'THEIR ORDERS SHOW A PATROL AT', text });
  return text;
}

// ---- People ----
// One of them tells the soldiers about you, as long as the town does not trust you
const talkerIn = id => Math.floor(lot(id.length * 13 + id.charCodeAt(0), 7) * PLACE[id].n);
function frisked(m, who) {
  const t = F.t,
    o = G.towns.find(q => q.id === who.town),
    L = (G.frisked[who.town] = G.frisked[who.town] || []);
  L.push(who.k);
  if (who.k === talkerIn(who.town) && o.trust < FOLK.town.friendly && !(o.hush > G.t)) {
    o.hush = G.t + HANDS.hush;
    const text = `A neighbor in ${PLACE[o.id].name} had army ration cards and a list of the days we were seen. They will not be telling the soldiers any more.`;
    observe(t, { kind: 'fact', tone: 'good', x: m.x, y: m.y, say: 'INFORMER FOUND AT', text });
    truth(`Your people searched the one who was informing on them in ${PLACE[o.id].name}.`);
    tell(text);
    return;
  }
  o.trust = Math.max(0, o.trust - HANDS.rude);
  tell(
    pick(['House keys and a photograph. Nothing to do with the army.', 'A pocket knife and some string.', 'Seeds in a twist of paper, and nothing else.']) +
      ' People here did not like that.',
  );
}
// Soldiers who are left behind, hurt or alone, when the rest pull back
function giveUps(p, gone) {
  F.caught = F.caught || [];
  if (!gone || p.law || (p.lp && p.lp.who !== 'pak') || !lead()) return;
  const L = F.foes.filter(f => f.p === p.id && !f.dead);
  for (const f of L) {
    if ((f.hp > 60 && L.length > 1) || dist(f, lead()) > 160 || Math.random() > HANDS.yield) continue;
    F.foes = F.foes.filter(q => q !== f);
    F.caught.push({
      x: f.x,
      y: f.y,
      h: headTo(f, lead()),
      v: 0,
      low: true,
      role: f.role,
      named: f.named,
      army: p.army,
      kit: newKit(f.role, p.army, f.ar, f.lv, FOE_GUNS[f.gun].tripod ? roleGun('rifle', p.army) : f.gun),
    });
    tell('One of them has thrown down their weapon and given up. Search them.');
  }
}
function friskSoldier(m, q) {
  const haul = {};
  q.done = true;
  const who = q.named || (q.was && q.was.named);
  takeKit(F.t, q.kit, P(m.id), haul);
  F.searched++;
  for (const k in haul) F.haul[k] = (F.haul[k] || 0) + haul[k];
  const news = q.role === 'leader' || R() < HANDS.papers ? papers(F.t, 'the prisoner') : null,
    w = haulText(haul);
  if (who) namedCaught(who, F.t);
  if (who) return void (tell(caughtWords(who)), sumHaul());
  tell(`${w ? `Took ${w}.` : 'Nothing worth taking.'}${news ? ' ' + news : ''} You tied their hands. Someone will find them.`);
  sumHaul();
}

// ---- Vehicles ----
// Every car and truck that was built where it stands. build.js adds them: { key, kind, color, state, x, y, r, o, wall }
const CARS = [];
const runs_ = c => VEHICLES[c.kind] && !/junk|hit/.test(c.state) && G.cars[c.key] !== 'dead',
  army = c => c.kind === 'truck',
  boxD = (b, p) => {
    const dx = p.x - b.x,
      dy = p.y - b.y,
      c = Math.cos(b.r),
      s = Math.sin(b.r);
    return Math.hypot(Math.max(0, Math.abs(dx * c - dy * s) - b.w), Math.max(0, Math.abs(dx * s + dy * c) - b.d));
  },
  rideSpec = tr => VEHICLES[tr.kind || 'truck'],
  trBox = tr => ({ x: tr.x, y: tr.y, r: (tr.h || 0) - Math.PI / 2, w: (rideSpec(tr).l * CAR_K) / 2, d: (rideSpec(tr).w * CAR_K) / 2 }),
  CAR_K = (10 * FIELD.scale) / 5.25, // the same as CAR_LIFE in build.js
  rideName = tr => rideSpec(tr).name;
// Hides the ones that were driven off or blown up, and puts them back when another game is loaded
function syncCars() {
  for (const c of CARS) {
    const gone = ['gone', 'burnt'].includes(G.cars[c.key]),
      in_ = SOLIDS.includes(c.wall);
    if (gone && in_) SOLIDS.splice(SOLIDS.indexOf(c.wall), 1);
    else if (!gone && !in_) SOLIDS.push(c.wall);
    if (gone || !in_) c.o.visible = !gone;
  }
}
// Someone else's truck, with its people beside it
const withCrew = tr => tr.owner && F.foes.some(f => f.p === tr.owner && !f.dead && dist(f, tr) < 70);
// The closest vehicle within reach: { tr } for one that has been driven, { car } for one that stands where it was built
function vehicleNear(L) {
  const A = [
    ...G.trucks.map(tr => ({ tr, d: boxD(trBox(tr), L), kind: tr.kind || 'truck', id: tr.id })),
    ...CARS.filter(c => VEHICLES[c.kind] && !G.cars[c.key]?.match?.(/gone|burnt/) && Math.abs(c.x - L.x) < 60 && Math.abs(c.y - L.y) < 60).map(car => ({
      car,
      d: boxD(car.wall, L),
      kind: car.kind,
      id: car.key,
    })),
  ];
  return A.filter(q => q.d < HANDS.reach).sort((a, b) => a.d - b.d)[0];
}
function takeCar(c) {
  // from here on it is one of G.trucks, so the map, the orders and the fuel all work as they do for a captured truck
  const n = lot(Math.round(c.x), Math.round(c.y)),
    tr = newTruck({ x: c.x, y: c.y, h: c.r + Math.PI / 2 }, null);
  Object.assign(tr, { kind: c.kind, color: c.color, state: c.state, known: true, ours: true });
  if (!army(c)) {
    tr.fuel = 3000 + Math.round(n * 9000);
    tr.cargo = { food: 0, ammo: 0, meds: 0, batt: 0 };
  }
  G.cars[c.key] = 'gone';
  syncCars();
  return tr;
}
// Why they cannot drive off in it now, or null
function cannotRide(q) {
  const spec = VEHICLES[q.kind],
    at = q.tr || q.car;
  if (q.tr ? q.tr.dead : !runs_(q.car)) return `The ${spec.name} will not run again.`;
  if (q.tr && q.tr.fuel <= 0) return `The ${spec.name} is out of fuel.`;
  if (q.tr && G.teams.some(o => o !== F.t && o.truck === q.tr.id)) return 'Someone else has it.';
  if (F.men.some(m => m.down)) return 'Someone is down. Get them up first.';
  if (F.men.length > spec.seats) return `There is room for ${spec.seats} in the ${spec.name}.`;
  if (F.men.some(m => dist(m, at) > 60)) return `Not everyone is at the ${spec.name} yet.`;
  if ((q.tr && withCrew(q.tr)) || F.foes.some(f => f.seen && !f.dead && dist(f, at) < 45)) return `They are too close to the ${spec.name}.`;
  return null;
}
function getIn(tr) {
  const t = F.t;
  if (!boardTruck(t, tr)) return 'Someone else has it.';
  F.ride = tr;
  tr.v = 0;
  t.drive.ride = true;
  F.strip = F.ransack = false;
  F.deed = null;
  for (const m of F.men) Object.assign(m, { x: tr.x, y: tr.y, v: 0, low: false, carry: null });
  tell(
    `In the ${rideName(tr)}. W and S for the pedals, A and D to steer, F to get out. About ${Math.max(1, Math.round(tr.fuel / 1000))} km of fuel. Engines are heard from far off.`,
  );
  return null;
}
function getOut() {
  const tr = F.ride,
    t = F.t;
  if (!tr) return;
  if (Math.abs(tr.v || 0) > 12) return void tell('Slow down first.');
  F.ride = null;
  t.truck = null;
  t.drive.ride = false;
  tr.v = 0;
  tr.until = 0;
  const side = trBox(tr).d + 5;
  F.men.forEach((m, i) => {
    const s = i % 2 ? 1 : -1,
      a = (Math.floor(i / 2) - 1) * 6;
    m.x = tr.x + Math.cos(tr.h) * side * s + Math.sin(tr.h) * a;
    m.y = tr.y - Math.sin(tr.h) * side * s + Math.cos(tr.h) * a;
    m.halt = m.goal = m.was = null;
    if (inBox(trBox(tr), m, 2)) m.x += side;
    stepOut(m);
  });
  const L = lead();
  t.x = L.x;
  t.y = L.y;
}
const onRoad = (x, y) => roadD(x, y) < 15 || ROADS.big.d(x, y) < 4 || inLot(x, y);
// One step at the wheel. t.drive.gas and t.drive.steer run from -1 to 1
function rideStep(dt) {
  const tr = F.ride,
    t = F.t,
    S = rideSpec(tr),
    gas = tr.fuel > 0 && !tr.dead ? t.drive.gas || 0 : 0,
    steer = t.drive.steer || 0,
    v0 = tr.v || 0,
    ahead = { x: tr.x + Math.sin(tr.h) * 20, y: tr.y + Math.cos(tr.h) * 20 },
    top = 5 * FIELD.walk * S.speed * (onRoad(tr.x, tr.y) ? 1 : S.off) * (wetAt(tr.x, tr.y) ? 0.35 : 1) * clamp(speedAt(tr, ahead) * 1.1, 0.5, 1.05);
  let v = v0;
  if (gas) v += gas * (gas * v < 0 ? 70 : 30) * dt;
  else v -= Math.sign(v) * Math.min(Math.abs(v), 14 * dt);
  const most = v < 0 ? top * 0.35 : top;
  if (Math.abs(v) > most) v = Math.sign(v) * Math.max(most, Math.abs(v) - 60 * dt);
  tr.h = wrap(tr.h - steer * Math.sign(v) * Math.min(1, Math.abs(v) / 14) * S.turn * (1 - 0.45 * Math.min(1, Math.abs(v) / 80)) * dt);
  const b = trBox(tr),
    x = tr.x + Math.sin(tr.h) * v * dt,
    y = tr.y + Math.cos(tr.h) * v * dt,
    // the nose or the tail, whichever leads, and both its corners
    hits = [-0.8, 0, 0.8].some(k => {
      const e = Math.sign(v || 1) * b.w * 0.95,
        px = x + Math.sin(tr.h) * e + Math.cos(tr.h) * k * b.d,
        py = y + Math.cos(tr.h) * e - Math.sin(tr.h) * k * b.d;
      return inWall(px, py, 0.6) || F.stems.some(q => Math.hypot(q[0] - px, q[1] - py) < q[2] + 1.2);
    });
  if (hits || !inMap({ x, y })) {
    if (Math.abs(v) > 30) noiseAt(tr, 200);
    v = -v * 0.15;
  } else {
    tr.x = x;
    tr.y = y;
    const far = Math.abs(v) * dt,
      had = tr.fuel;
    tr.fuel = Math.max(0, tr.fuel - far);
    if (had > 0 && !tr.fuel) tell(`The ${rideName(tr)} has run out of fuel.`);
    if (Math.random() < far * 0.0009) heat(t, 4);
  }
  tr.v = v;
  for (const m of F.men) if (!m.down) Object.assign(m, { x: tr.x, y: tr.y, v: Math.abs(v), h: tr.h, dir: null, low: false });
  t.x = tr.x;
  t.y = tr.y;
  if (Math.abs(v) > 20)
    for (const f of F.foes.slice())
      if (!f.dead && inBox(b, f, 1.5)) {
        f.hp -= Math.abs(v) * 1.6;
        f.hitBy = { zone: 'car', a: tr.h + (v < 0 ? Math.PI : 0), v: Math.abs(v), t: F.s };
        if (f.hp <= 0) killFoe(f);
        else if (squadOf(f)) alarm(squadOf(f), 'shot');
        tr.v *= 0.8;
      }
}
const noiseAt = (at, r) => {
  for (const p of squads()) if (!p.fight && dist(p, at) < r) p.note = Math.max(p.note || 0, 0.5);
};
function sabotage(q) {
  const at = q.tr || q.car;
  if (q.tr) {
    q.tr.dead = true;
    const p = G.patrols.find(o => o.id === q.tr.owner);
    if (p) p.truck = false;
    q.tr.owner = null;
    q.tr.ours = false;
  } else G.cars[q.car.key] = 'dead';
  G.wheels = (G.wheels || 0) + 1;
  observe(F.t, {
    kind: 'fact',
    tone: 'good',
    x: at.x,
    y: at.y,
    say: 'ARMY TRUCK OUT OF ACTION AT',
    text: `We cut the wires and the fuel line of an army truck at ${locName(at)}. It is going nowhere.`,
  });
  tell('Wires cut and the fuel line open. It is going nowhere. Fewer trucks means their help comes slower.');
}
// How likely their help still is to have wheels
const wheels = () => Math.max(0.2, 1 - (G.wheels || 0) * HANDS.noWheels);

// ---- Charges ----
// Those that wait for your hand. Tripwires and timers go off by themselves: c.how, in ambush.js
const chargesOn = L => G.charges.filter(c => !c.how && dist(c, L) < CHARGE.wire);
function setCharge(L, secs) {
  const t = F.t;
  if (!t.bag.charge) return;
  t.bag.charge--;
  const q = vehicleNear(L);
  G.charges.push({ id: G.nextId++, x: L.x + Math.sin(L.h) * 2.5, y: L.y + Math.cos(L.h) * 2.5, tr: q && q.tr ? q.tr.id : null });
  if (secs) return void startTimer(G.charges[G.charges.length - 1], secs, q);
  tell(
    `The charge is set${q ? ` under the ${VEHICLES[q.kind].name}` : ''}. Get at least ${Math.round(CHARGE.safe / LIFE)} m clear, behind something solid if you can, then press T.`,
  );
}
function blow() {
  const L = lead(),
    C = L && chargesOn(L);
  if (!C || !C.length) return 'No charge close enough to set off.';
  const near = Math.min(...C.flatMap(c => F.men.map(m => dist(m, c))));
  if (near < CHARGE.safe) return `Too close: one of you is ${Math.round(near / LIFE)} m from it. Get ${Math.round(CHARGE.safe / LIFE)} m clear first.`;
  G.charges = G.charges.filter(c => !C.includes(c));
  const w = { foes: 0, cars: 0, folk: 0, posts: 0 };
  for (const c of C) explode(c, w);
  const said = [
    w.foes ? `${w.foes} soldier${w.foes > 1 ? 's' : ''} down` : '',
    w.cars ? `${w.cars} vehicle${w.cars > 1 ? 's' : ''} destroyed` : '',
    w.posts ? 'the generator is burning' : '',
    w.folk ? `${w.folk} of the neighbors hurt` : '',
  ].filter(Boolean);
  if (!F.t || !G.teams.includes(F.t)) return null;
  observe(F.t, {
    kind: 'fact',
    tone: w.folk ? 'bad' : 'good',
    x: C[0].x,
    y: C[0].y,
    say: 'EXPLOSION AT',
    text: `We set off ${C.length > 1 ? C.length + ' charges' : 'a charge'} at ${locName(C[0])}${said.length ? ': ' + said.join(', ') : ''}.`,
  });
  tell(`${said.length ? said.join(', ').replace(/^./, c => c.toUpperCase()) + '. ' : ''}The whole valley heard that. Go.`);
  return null;
}
function explode(c, w) {
  const t = F.t,
    tr0 = c.tr && G.trucks.find(q => q.id === c.tr),
    at = tr0 ? { x: tr0.x, y: tr0.y } : c;
  F.booms.push({ x: at.x, y: at.y, t: F.s });
  if (c.how) F.trap = c; // nobody is there to be blamed for it: killFoe
  // brick and stone hold most of it back
  const force = q => {
    const d = Math.max(0.1, dist(at, q));
    let k = 1;
    for (const b of SOLIDS) if (b.m === 'hard' && wallHit(at.x, at.y, (q.x - at.x) / d, (q.y - at.y) / d, d, b) < d - 0.5) k = 0.3;
    return (d < CHARGE.kill ? 250 : 170 * Math.max(0, 1 - (d - CHARGE.kill) / (CHARGE.hurt - CHARGE.kill))) * k;
  };
  for (const f of F.foes.slice()) {
    if (f.dead) continue;
    const v = force(f);
    if (!v) continue;
    f.hp -= v;
    f.hitBy = { zone: 'blast', a: headTo(at, f), d: dist(at, f), t: F.s };
    f.sup = F.s + 4;
    if (f.hp <= 0) {
      w.foes++;
      killFoe(f);
    } else {
      f.bleed = (f.bleed || 0) + v * 0.012;
      f.hurtT = F.s;
    }
  }
  for (const m of F.men.slice()) {
    // they are all clear of the worst of it
    const v = c.how ? 0 : Math.min(15, force(m) * 0.15); // and nobody of yours is ever hurt by a trap of their own
    if (v > 4 && !m.down) {
      m.hp = Math.max(20, m.hp - v);
      m.hurtT = F.s;
    }
  }
  if (F.t && !isNight())
    for (const p of PLACES)
      if (p.kind === 'town' && dist(p, at) < 500)
        for (const q of outside(p))
          if (force(q) > 45) {
            folkHit(q, true, force(q) > 90);
            w.folk++;
          }
  for (const q of G.trucks.slice())
    if (boxD(trBox(q), at) < CHARGE.wreck * 0.6 && q !== F.ride) {
      const p = G.patrols.find(o => o.id === q.owner);
      if (p) p.truck = false;
      if (!q.kind || q.kind === 'truck') G.wheels = (G.wheels || 0) + (q.dead ? 0 : 1);
      G.trucks = G.trucks.filter(o => o !== q);
      G.wrecks.push({ x: q.x, y: q.y, h: q.h || 0, kind: q.kind || 'truck' });
      w.cars++;
    }
  for (const q of CARS)
    if (VEHICLES[q.kind] && !/gone|burnt/.test(G.cars[q.key] || '') && boxD(q.wall, at) < CHARGE.wreck * 0.6) {
      if (army(q) && runs_(q)) G.wheels = (G.wheels || 0) + 1;
      G.cars[q.key] = 'burnt';
      G.wrecks.push({ x: q.x, y: q.y, h: q.r + Math.PI / 2, kind: q.kind });
      w.cars++;
    }
  syncCars();
  for (const p of G.posts)
    if (p.down < G.t && dist(p, at) < 45) {
      burnPost(t, p);
      w.posts++;
    }
  for (const h of HOUSES)
    if (boxD(h.b, at) < 14 && h !== CABIN_HOUSE) {
      // nothing inside is worth having after that, and the door is off
      const own = ownerOf(h),
        was = G.rooms[h.i];
      openHouse(h);
      G.rooms[h.i].done = h.plan.spots.map((_, k) => k);
      if (own === 'lived' && !(was && was.blown)) {
        const o = G.towns.find(q => q.id === h.b.at);
        if (o) o.trust = Math.max(0, o.trust - 40);
      }
      G.rooms[h.i].blown = true;
    }
  F.trap = null;
  if (c.how) {
    if (F.t) shaken(at, CHARGE.hear);
  } else
    for (const p of squads().slice()) if (!p.fight && !p.law && dist(p, at) < CHARGE.hear) p.n > 0 && (dist(p, at) < 420 ? alarm(p, 'noise') : (p.note = 0.6));
  heat(at, 60);
  bheat(at, 40);
  alertUp(ENEMY.up.post / 2);
  dispatch(at, 300, 'search', 6);
  reprisal(at, 'a bomb went off');
}

// ---- What is within reach ----
// How well the view points at something, less is better: under 1 when it is right on it (the nearer of two wins), over 1 when it is beside it, null when
// it is somewhere else. box, or r and h: how wide and high it is
const gazeKey = (q, off = GAZE.off) => {
  const z = F.gaze,
    L = lead();
  if (!z || !L) return null;
  const in_ = houseAt(q),
    base = in_ && in_.floor != null ? in_.floor : hAt(q.x, q.y),
    from = Math.max(1, Math.hypot(z.x - L.x, z.y - L.y) - 2), // nothing between the view and the one you lead
    to = from + GAZE.past;
  let best = Infinity;
  for (let s = from; s < to; s += 0.5) {
    const p = { x: z.x + z.dx * s, y: z.y + z.dy * s },
      up_ = z.z + z.dz * s - base,
      side = q.box ? boxD(q.box, p) : Math.max(0, dist(p, q) - q.r),
      over = Math.max(0, up_ - q.h, -up_);
    if (side + over < 0.05) return s / 1000;
    best = Math.min(best, Math.hypot(side, over * GAZE.down) / s);
  }
  return best < off ? 1 + best : null;
};
// How large each thing is that has no box of its own: [half its width, height]. Everything else is a person
const GAZE_SIZE = { door: [3.5, 11], loot: [4, 3], drag: [4, 3], dress: [4, 4], dog: [2.5, 6], lift: [2, 2], wreck: [3, 3], tunnel: [4, 3] },
  gazeAt = q => {
    const [r, h] = GAZE_SIZE[q.do] || [2.5, 11];
    return gazeKey({ x: q.x, y: q.y, r, h, ...q.size }, q.foe ? GAZE.foe : GAZE.off);
  };
// Everything whoever leads could do from where they stand: { do, label, x, y, d, need (seconds), go }. What the view points at comes first and has
// a key (gazeKey); after that, and without a screen, the nearest
function handsNear() {
  const A = handsAll();
  for (const q of A) q.key = q.self ? null : gazeAt(q);
  return A.sort((a, b) => !!a.self - !!b.self || (a.key ?? 9) - (b.key ?? 9) || a.d - b.d);
}
// The one that F does. With a screen it is what you look at, or medicine for yourself when you look at nothing
function handFirst() {
  const A = handsNear(),
    q = A[0];
  if (!q || !F.gaze || q.key != null || ['out', 'drop'].includes(q.do)) return q;
  return A.find(o => o.self);
}
function handsAll() {
  const L = lead(),
    A = [];
  if (!L || !F.t) return A;
  if (F.talk) return A;
  const hot = F.hot(),
    add = (what, label, at, d, need, go, more) => A.push({ do: what, label, x: at.x, y: at.y, d, need, go, ...more });
  if (F.ride) {
    add('out', `Get out of the ${rideName(F.ride)}`, F.ride, 0, 0, getOut);
    return A;
  }
  if (F.drag) {
    add('drop', 'Let go of the body', F.drag.b, 0, 0, letGo);
    return A;
  }
  // first of all, whatever else is close
  if (!L.carry && !hot)
    for (const f of knifeNear(L).slice(0, 1)) {
      add('knife', knifeWords(f), f, -1, knifeSecs(L.id), () => {});
      A[A.length - 1].foe = f;
    }
  // someone who has seen you, within arm's reach: quiet.js
  if (!L.carry)
    for (const f of tackleNear(L).slice(0, 1)) {
      add('tackle', tackleWords(L, f), f, -1, QUIET.tackle.secs, () => {});
      A[A.length - 1].foe = f;
    }
  // and the same soldier, with a hatchet or an axe: quiet.js
  if (!L.carry)
    for (const f of hackNear(L).slice(0, 1)) {
      add('hack', hackWords(L, f) + ' (M)', f, -1, QUIET[bladeOf(F.t)].secs, () => {});
      A[A.length - 1].foe = f;
    }
  healHands(L, add);
  const h = houseAt(L);
  cabinHands(L, h, hot, add);
  wildHands(L, hot, add);
  if (h && !hot)
    for (const s of [...spotsLeft(h), ...(S.choose ? houseSpots(h) : [])]) {
      const d = Math.min(dist(L, s.stand), boxD(s.box, L)),
        again = G.rooms[h.i].done.includes(s.k);
      if (d < HANDS.reach * 0.8 && !within2(h, inPlan(h.b, L), inPlan(h.b, s.stand)))
        (add(
          'spot',
          `${again ? 'Go through' : 'Search'} the ${THINGS[s.kind].name}${again ? ' again' : ''}${S.choose ? ' (hold F)' : ''}${ownerOf(h) === 'lived' ? ". This is someone's home" : ''}`,
          s,
          d,
          again ? HANDS.body.again : HANDS.look,
          () => {},
        ),
          (A[A.length - 1].spot = s),
          (A[A.length - 1].size = { box: s.box, h: THINGS[s.kind].size[2] * LIFE }));
    }
  if (!h)
    for (const o of HOUSES) {
      if (OPEN.includes(o) || o === CABIN_HOUSE || Math.abs(o.b.x - L.x) > 120 || Math.abs(o.b.y - L.y) > 120) continue;
      const door = spotIn(o.b, o.plan.door[0], o.d + (STRUCT[o.b.kind].porch ? 0.6 : 0.4)),
        d = dist(L, door),
        shut = ownerOf(o) === 'empty';
      if (d < HANDS.door)
        add('door', shut ? `Pry the boards off the ${houseName(o)}` : `Open the ${houseName(o)}`, door, d, shut ? HANDS.pry * handy(L.id) : 0.5, () => {
          openHouse(o);
          for (const m of F.men) m.was = null;
          tell(`The ${houseName(o)} is open. Walk in.${ownerOf(o) === 'lived' ? ' People live here. Taking their things will cost you their trust.' : ''}`);
        });
    }
  const q = vehicleNear(L);
  if (q && (!h || q.d < 3)) {
    const S = VEHICLES[q.kind],
      ok = q.tr ? !q.tr.dead : runs_(q.car),
      at = q.tr || q.car,
      flat = q.car && q.car.state === '', // it has stood too long
      d = q.d + 1,
      size = { box: q.tr ? trBox(q.tr) : q.car.wall, h: 11 };
    if (ok && !(q.tr && withCrew(q.tr)))
      add(
        'ride',
        flat ? `Get the ${S.name} running${fixer(L.id) ? '' : F.t.bag.carbatt > 0 ? ' (with the car battery)' : ' (1 battery)'}` : `Drive the ${S.name}`,
        at,
        d,
        hot && !flat ? 0 : flat ? HANDS.start * (fixer(L.id) ? HANDS.mechanic : handy(L.id)) : q.car ? 3 : 0,
        () => {
          const no =
            cannotRide(q) ||
            (flat && !fixer(L.id) && F.t.carry.batt < 1 && !(F.t.bag.carbatt > 0)
              ? `Its battery is dead. Bring one, or Jake, and the ${S.name} may run.`
              : null);
          if (no) return void tell(no);
          if (flat && !fixer(L.id)) F.t.bag.carbatt > 0 ? F.t.bag.carbatt-- : F.t.carry.batt--;
          getIn(q.tr || takeCar(q.car));
        },
        { size },
      );
    if (ok && !hot && q.kind === 'truck') add('sabotage', 'Cut its wires and fuel line', at, d + 1, HANDS.sab * handy(L.id), () => sabotage(q), { size });
  }
  if (hot) return A;
  for (const c of F.tied) if (dist(c, L) < 12) add('free', `Cut ${P(c.id).name} loose`, c, 0, RESCUE.cut, () => cutLoose(c));
  for (const c of F.caught || []) if (!c.done && dist(c, L) < 12) add('frisk', 'Search the prisoner', c, dist(c, L), HANDS.frisk, () => friskSoldier(L, c));
  for (const m of peopleNear(L)) {
    const d = dist(m, L),
      now = m.id && S.onKin && G.kin && G.kin.now;
    if (now && now.ids.includes(m.id) && d < DAILY.reach && kinHolds(now))
      add('kin', `Sit down with ${now.ids.map(first).join(' and ')}`, m, d - 1, 0, S.onKin);
    if (d < DAILY.reach) add('talk', `Talk to ${m.name}, ${doingNow(m)}`, m, d, 0, () => startTalk(m));
  }
  for (const m of folkNear(L)) if (dist(m, L) < 9) add('folk', 'Search this neighbor', m, dist(m, L) + 3, HANDS.frisk, () => frisked(L, m));
  for (const b of dragNear(L).slice(0, 1)) {
    add('drag', 'Drag the body away', b, dist(b, L) + 2, AMBUSH.drag.secs, () => takeHold(lead(), b));
  }
  droneHands(L, hot, add);
  for (const c of G.charges)
    if (dist(c, L) < 9)
      add(
        'lift',
        c.how === 'wire' ? 'Take the tripwire down' : c.how ? 'Stop the timer and take the charge' : 'Take the charge back up',
        c,
        dist(c, L) + 4,
        CHARGE.set * 0.5 * handy(L.id),
        () => {
          G.charges = G.charges.filter(o => o !== c);
          if (c.how) return void tookUp(c);
          F.t.bag.charge = (F.t.bag.charge || 0) + 1;
          tell('You have the charge back.');
        },
      );
  return A;
}
// Starts one of them. Anything that takes time goes on as long as they stand still
function handsDo(what) {
  const L = lead();
  if (!L) return;
  if (F.deed && F.deed.do === what) return;
  if (what === 'charge') {
    if (F.ride || F.hot() || !(F.t.bag.charge > 0)) return;
    F.deed = { do: 'charge', label: 'Setting the charge', x: L.x, y: L.y, need: CHARGE.set * handy(L.id), at: 0, who: L.id, go: () => setCharge(lead()) };
    return;
  }
  if (/^(wire|timer)/.test(what)) return void startTrap(L, what);
  if (what === 'ransack') {
    F.ransack = !F.ransack;
    return;
  }
  const q = handsNear().find(o => o.do === what);
  if (!q) return;
  if (what === 'tackle') return tackleStart(L, q.foe);
  if (what === 'hack') return hackStart(L, q.foe);
  if (!q.need) return q.go();
  F.deed = { ...q, label: q.doing || q.label, at: 0, who: L.id };
}
function handsStep(L, moving, dt) {
  const h = !F.ride && houseAt(L);
  for (const i in F.rooms) if (!h || h.i !== +i) sumRoom(i);
  if (F.ransack && (!h || F.hot() || !spotsLeft(h).length || F.loot)) F.ransack = false;
  if (F.ransack && !moving) ransackStep(L, h, dt);
  for (const c of G.charges) {
    const tr = c.tr && G.trucks.find(q => q.id === c.tr);
    if (tr) Object.assign(c, { x: tr.x, y: tr.y });
  }
  dragStep(L);
  const D = F.deed;
  if (!D) return;
  if (D.do === 'hack') return hackStep(L, D, dt);
  if (D.pat) return healStep(L, D, moving, dt); // in a fight too
  if (D.do === 'tackle') return tackleStep(L, D, dt); // once you have hold of them there is no stepping away
  if (moving || F.hot() || F.ride || D.who !== L.id || dist(L, D) > 40) {
    F.deed = null;
    return;
  }
  if (D.foe) return knifeStep(L, D, dt);
  L.low = !['door', 'folk', 'frisk'].includes(D.do) && D.do !== 'spot';
  if (D.spot) {
    if (S.choose && !(F.tend || D.tap)) {
      // the key was let go
      D.spot.look = 0;
      F.deed = null;
      return;
    }
    if (G.rooms[D.spot.h.i].done.includes(D.spot.k)) {
      // gone through before: only opened again
      D.at += dt / HANDS.body.again;
      if (D.at < 1) return;
      F.deed = null;
      houseOpen(D.spot.h, D.spot.k);
      return;
    }
    searchSpot(L, D.spot, dt);
    D.at = D.spot.look;
    if (!D.spot.look) F.deed = null;
    return;
  }
  D.at += dt / D.need;
  if (D.at < 1) return;
  F.deed = null;
  D.go();
}
// Everyone goes through the house: each takes the nearest thing that nobody else is at
function ransackStep(m, h, dt) {
  const s = spotsLeft(h)
    .filter(s => !F.men.some(o => o !== m && up(o) && o.spot === s))
    .sort((a, b) => dist(a.stand, m) - dist(b.stand, m))[0];
  m.spot = s || null;
  if (!s) {
    m.v = 0;
    return false;
  }
  if (goTo(m, s.stand, FIELD.ours, dt, 3.5) || (boxD(s.box, m) < 4 && !within2(h, inPlan(h.b, m), inPlan(h.b, s.stand)))) searchSpot(m, s, dt);
  return true;
}
function handsLeave() {
  for (const i in F.rooms) sumRoom(i);
  if (F.caught && F.caught.length) dispatch(F.caught[0], 300, 'search', rr(...HANDS.told));
  F.ride = null;
}
