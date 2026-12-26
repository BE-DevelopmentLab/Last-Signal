// Food, batteries, foraging, caches and the work of keeping a camp going. Rules only, no screen. Numbers are in SUPPLY in data.js.
// Whoever is away from camp lives on what their group carries. sim.js calls in here from teamStep, doTask, campStep and morning.
const HAULS = ['food', 'batt', 'meds', 'ammo', 'parts'],
  LOADS = {
    food: ['food', 'food'],
    batt: ['battery', 'batteries'],
    meds: ['medicine', 'medicine'],
    ammo: ['ammo', 'ammo'],
    parts: ['part', 'parts'],
  };
const loadWords = q =>
  HAULS.filter(k => q[k] > 0)
    .map(k => `${q[k]} ${LOADS[k][+(q[k] !== 1)]}`)
    .join(', ');

// Fills in what older saves lack
function fitSupplies(g) {
  const c = g.camp;
  c.cond = c.cond ?? SUPPLY.set.start;
  c.ration = c.ration || 'full';
  for (const k of ['fire', 'stove', 'solar']) c[k] = !!c[k];
  c.sky = c.sky ?? 0.6;
  g.caches = g.caches || [];
  g.picked = g.picked || [];
  g.known.caches = g.known.caches || [];
  fitKit(g);
}

// ---- What a group has with it ----
const hungry = t => t.people.reduce((s, i) => Math.max(s, P(i).hunger || 0), 0),
  toMorning = () => ((30 - hour()) % 24 || 24) / 24, // days until six o'clock, when people eat
  fedByTown = t => G.towns.some(o => o.ally && !o.wronged && dist(t, PLACE[o.id]) < 260),
  cacheNear = (t, r = SUPPLY.reach) => G.caches.filter(q => dist(q, t) < r).sort((a, b) => dist(a, t) - dist(b, t))[0],
  ownFood = t => Math.min(t.carry.food, t.people.length); // a day each, kept back for the way home
const foodDays = t => (fedByTown(t) ? SUPPLY.ample : toMorning() + Math.floor((t.carry.food + (cacheNear(t)?.food || 0)) / Math.max(1, t.people.length))),
  powerDays = t => (t.radio ? (t.charge / 100 + t.carry.batt + (cacheNear(t)?.batt || 0)) / ((t.relay ? 0.055 : 0.028) * 14.4) : SUPPLY.ample);
// Days until a group goes without a meal or its radio dies, whichever is first
const supplyDays = t => Math.min(SUPPLY.ample, atCamp(t) ? SUPPLY.ample : Math.min(foodDays(t), powerDays(t)));
const pace = t => (1 - SUPPLY.weak * Math.min(4, hungry(t))) * (0.5 + spirit(t) / 2);

function use(t, k, n) {
  t.carry[k] -= n;
  if (t.took) t.took[k] = Math.max(0, (t.took[k] || 0) - n);
}
// Uses n of something from the packs, then from a cache close by. Returns how many there were
function draw(t, k, n) {
  const a = Math.min(n, t.carry[k]),
    q = cacheNear(t),
    b = q ? Math.min(n - a, q[k] || 0) : 0;
  use(t, k, a);
  if (b) q[k] -= b;
  return a + b;
}
const feed = (t, h = 0) => t.people.forEach(i => (P(i).hunger = h));

// ---- Leaving camp and coming back ----
// Packs what the player asked for, as far as the stores and their backs allow
function loadUp(t) {
  const c = G.camp,
    want = { food: 0, batt: 0, meds: 0 };
  for (const p of t.people.map(P)) for (const k in want) want[k] += p.pack[k];
  if (bare(t)) want.batt = 0; // nothing on them that a soldier would ask about
  t.took = {};
  t.low = null;
  for (const k in want) {
    const v = Math.max(0, Math.min(want[k] - t.carry[k], Math.floor(c[k]), roomFor(t, k)));
    c[k] -= v;
    t.carry[k] += v;
    t.took[k] = t.carry[k];
  }
  Object.assign(t.rep, { sup: supplyDays(t), supT: G.t });
  if (t.carry.food < want.food) log('warn', `${t.id} left with ${t.carry.food ? 'only ' + t.carry.food : 'no'} food.`, c);
}
// People stepping out of a group take their share of the food
function shareFood(t, ns) {
  const each = Math.floor(t.carry.food / (t.people.length + ns.length));
  for (const n of ns) {
    use(t, 'food', each);
    n.carry.food = each;
  }
}

// ---- Every step, for each group ----
function supplyStep(t) {
  const c = G.camp;
  if (atCamp(t)) {
    t.low = null;
    for (const p of t.people.map(P))
      if ((p.hunger || 0) > (c.ration === 'half' ? 1 : 0) && c.food >= 1) {
        c.food--;
        p.hunger = 0;
      }
    return;
  }
  if (t.radio && t.charge <= SUPPLY.swap && draw(t, 'batt', 1)) t.charge = 100;
  const n = t.people.length;
  if (hungry(t) && t.carry.food + (cacheNear(t)?.food || 0) >= n) {
    draw(t, 'food', n);
    feed(t);
  }
  for (const p of alive(t))
    // on foot it is up to the player: heal.js
    if (!t.drive && p.wound > 0 && !p.treated && !has(t, 'medic') && t.carry.meds > 0) {
      use(t, 'meds', 1);
      p.treated = true;
      observe(t, { kind: 'fact', text: `Used medicine on ${p.name}.` });
    }
  if (t.station || t.drive || (t.tasks[0] && t.tasks[0].kind === 'return')) return;
  const f = foodDays(t),
    w = powerDays(t),
    s = Math.min(f, w);
  if (s > SUPPLY.warn) t.low = null;
  else if (!t.low) {
    t.low = f <= w ? 'food' : 'power';
    observe(t, {
      kind: 'fact',
      tone: 'warn',
      x: t.x,
      y: t.y,
      say: t.low === 'food' ? 'LOW ON FOOD AT' : 'LOW ON POWER AT',
      text: t.low === 'food' ? 'There is no food left for the morning.' : 'The radio battery is nearly flat and we have no spare.',
    });
    tryReport(t);
  }
}

// ---- Six in the morning ----
function eatDay() {
  const c = G.camp,
    here = G.teams.filter(atCamp),
    n = here.reduce((s, t) => s + t.people.length, 0),
    half = c.ration === 'half',
    warm = warmCamp(),
    need = n * TUNE.foodPerPerson * (half ? 0.5 : 1) * (warm ? 1 : SUPPLY.cold.eat);
  for (const t of G.teams) {
    if (atCamp(t)) continue;
    const k = t.people.length;
    if (fedByTown(t)) feed(t);
    else {
      const got = draw(t, 'food', k);
      if (got >= k) feed(t);
      else if (got * 2 < k) starve(t); // on half a meal they get no worse
    }
  }
  if (c.food >= need) {
    c.food -= need;
    c.hungry = 0;
    for (const t of here) feed(t, half ? Math.max(1, Math.min(2, hungry(t))) : 0);
  } else {
    c.food = 0;
    c.hungry++;
    log('bad', c.hungry > 2 ? 'Nobody has eaten properly for days.' : 'There is not enough food this morning.', c);
    for (const t of here) starve(t);
  }
  for (const k of ['stock', 'ground', 'sky']) supplyDay[k]();
}
function starve(t) {
  for (const p of t.people.map(P)) {
    p.hunger = (p.hunger || 0) + 1;
    if (p.hunger >= SUPPLY.collapse && !(p.wound > 0)) {
      p.wound = 1440;
      observe(t, { kind: 'fact', tone: 'bad', text: `${p.name} is too weak from hunger to go on.` });
    }
  }
  if (!atCamp(t))
    observe(t, {
      kind: 'fact',
      tone: 'bad',
      say: 'NO FOOD AT',
      x: t.x,
      y: t.y,
      text: hungry(t) > 1 ? `No food for ${hungry(t)} days.` : 'We had nothing to eat this morning.',
    });
}
const supplyDay = {
  // looters and soldiers get to places before you do. Nobody tells you
  stock() {
    for (const id in G.stock) {
      const s = G.stock[id];
      if (!HAULS.some(k => s[k] > 0) || G.teams.some(t => near(t, PLACE[id], 300)) || R() > SUPPLY.looted) continue;
      for (const k of HAULS) if (s[k] > 0) s[k] = Math.floor(s[k] / 2);
      truth(`Someone else went through ${PLACE[id].name} and took about half of what was there.`);
    }
  },
  ground() {
    G.picked = G.picked.filter(q => G.t - q.t < SUPPLY.forage.back);
  },
  sky() {
    G.camp.sky = rr(...SUPPLY.solar.sky);
  },
};

// ---- Orders away from camp ----
const takeOrder = t => [t.want, 'meds', 'batt', 'ammo', 'parts', 'food'].filter((k, i, a) => k && a.indexOf(k) === i);
const isSupply = k => k in SUPPLY.work;
function supplyTask(t, k) {
  if (t.work < SUPPLY.work[k.kind]) return false;
  const say = e => {
      observe(t, { kind: 'fact', x: t.x, y: t.y, ...e });
    },
    room = k => roomFor(t, k);
  if (k.kind === 'forage') {
    const f = SUPPLY.forage,
      fresh = G.picked.reduce((m, q) => (dist(q, t) < f.area ? m * (f.left + (1 - f.left) * Math.min(1, (G.t - q.t) / f.back)) : m), 1),
      each = alive(t).reduce((s, p) => s + (p.wound ? 0 : knows(p, 'scout') ? f.scout : f.other), 0),
      n = Math.min(
        room('food'),
        Math.round(
          each *
            fresh *
            lerp(f.open, 1, woodAt(t.x, t.y)) *
            (isNight() ? f.night : 1) *
            (1 - SKY.forage * weather().rain) *
            (1 - SKY.buried * snowAt(t)) *
            rr(0.7, 1.3),
        ),
      );
    G.picked.push({ x: t.x, y: t.y, t: G.t });
    t.carry.food += n;
    say({
      tone: n ? 'good' : 'info',
      find: 1,
      say: n ? 'FOUND FOOD AT' : 'NO FOOD AT',
      text: n
        ? `Snares, nuts and apples: ${n} food.${fresh < 0.7 ? ' This ground is getting picked over.' : ''}`
        : 'Hunted and gathered, and came up with nothing.',
    });
  } else if (k.kind === 'stash') {
    const keep = { food: ownFood(t) },
      give = Object.fromEntries(HAULS.map(i => [i, t.carry[i] - (keep[i] || 0)]));
    if (!loadWords(give)) say({ tone: 'warn', text: 'We had nothing to spare for a cache.' });
    else {
      let q = cacheNear(t);
      if (!q) G.caches.push((q = { id: G.nextId++, x: t.x, y: t.y, t: G.t, food: 0, batt: 0, meds: 0, ammo: 0, parts: 0 }));
      for (const i of HAULS) {
        q[i] += give[i];
        use(t, i, give[i]);
      }
      sawCache(t, q, { tone: 'good', say: 'CACHE AT', text: `Hid ${loadWords(give)} at ${locName(q)}.` });
    }
  } else if (k.kind === 'fetch') {
    const q = cacheNear(t, 200),
      got = {};
    if (!q || !loadWords(q)) {
      if (q) G.caches = G.caches.filter(o => o !== q);
      observe(t, { kind: 'cache', x: k.x, y: k.y, gone: 1, find: 1, tone: 'warn', say: 'CACHE EMPTY AT', text: 'The cache is empty.' });
    } else {
      for (const i of takeOrder(t)) {
        got[i] = Math.max(0, Math.min(q[i], room(i)));
        q[i] -= got[i];
        t.carry[i] += got[i];
      }
      const left = loadWords(q);
      if (!left) G.caches = G.caches.filter(o => o !== q);
      sawCache(
        t,
        q,
        { find: 1, say: 'LOADED AT', text: `Took ${loadWords(got) || 'nothing: our packs are full'} from the cache.${left ? ` Still there: ${left}.` : ''}` },
        !left,
      );
    }
  } else if (k.kind === 'resupply') {
    const u = teamOf(k.to);
    if (!u || u === t || dist(u, t) > 380 || atCamp(u)) {
      if (t.work < SUPPLY.look) return false;
      say({ tone: 'warn', text: `Could not find ${k.to}. We still have their supplies.` });
    } else {
      const gave = {},
        keep = { food: ownFood(t), parts: t.carry.parts };
      for (const i of ['food', 'batt', 'meds', 'ammo']) {
        gave[i] = Math.max(0, Math.min(t.carry[i] - (keep[i] || 0), roomFor(u, i)));
        use(t, i, gave[i]);
        u.carry[i] += gave[i];
      }
      u.low = null;
      carryNews(t, u); // and bring their news home
      const w = loadWords(gave);
      say({ tone: w ? 'good' : 'warn', say: 'SUPPLIED ' + u.id + ' AT', text: w ? `Gave ${u.id} ${w}.` : `Found ${u.id}, but we had nothing to spare.` });
      if (w) {
        supplyStep(u);
        observe(t, { kind: 'supplied', id: u.id, days: supplyDays(u) });
      }
    }
  }
  tryReport(t);
  return true;
}
function sawCache(t, q, e, gone) {
  observe(t, { kind: 'cache', id: q.id, x: q.x, y: q.y, gone: gone ? 1 : 0, has: Object.fromEntries(HAULS.map(k => [k, q[k]])), ...e });
}
// What a report tells the camp about supplies
function heardSupply(e) {
  const K = G.known;
  if (e.kind === 'cache') {
    K.caches = K.caches.filter(q => (e.id ? q.id !== e.id : dist(q, e) > 200));
    if (!e.gone) K.caches.push({ id: e.id, x: e.x, y: e.y, t: e.t, has: e.has });
  } else if (e.kind === 'cabin') {
    if (!atCabin()) K.cabin = e.is;
  } else if (e.kind === 'supplied') {
    const u = teamOf(e.id);
    if (u && u.rep.t <= e.t) Object.assign(u.rep, { sup: e.days, supT: e.t });
  }
}
// What the camp believes a group has left, in days
const daysLeft = t => Math.max(0, (t.rep.sup ?? SUPPLY.ample) - (G.t - (t.rep.supT ?? t.rep.t)) / 1440);

// ---- Camp ----
const warmCamp = () => atCabin() || G.camp.fire || G.camp.stove,
  campGlow = () => (atCabin() ? CABIN.glow : isNight() && G.camp.fire && !G.camp.stove ? SUPPLY.cold.glow : 1), // how much further off a fire gives the camp away
  healRate = () => (atCabin() ? cabinHeal() : isNight() && !warmCamp() ? SUPPLY.cold.heal : 1),
  setWeak = () => (G.camp.cond < SUPPLY.set.low ? SUPPLY.set.loss : 0); // decibels lost by a set that needs work
function campKeep(dt) {
  const c = G.camp,
    d = dt / 1440;
  cabinStep();
  if (c.job && !campPeople().length) c.job.t += dt; // the workshop stops while everyone is away
  if (campRadio()) {
    const S = SUPPLY.set,
      was = c.cond;
    c.cond = Math.max(0, c.cond - d * (S.wear[c.power] || S.wear.lo) * (c.set ? 0.5 : 1));
    if (was >= S.low && c.cond < S.low) log('warn', 'The military set is crackling and losing power. It needs work before it dies.', c);
    if (was > 0 && !c.cond) log('bad', 'The military set has died. The workshop can bring it back for one part.', c);
  }
  const h = hour();
  if (c.solar && !c.move && h >= 9 && h < 17) c.batt += d * 3 * SUPPLY.solar.day * c.sky * sunLeft();
  for (const p of G.patrols) {
    const g = !p.out && G.gear.find(o => !o.camp && near(p, o, SUPPLY.found.near));
    if (g && R() < dt * SUPPLY.found.rate) {
      G.gear = G.gear.filter(o => o !== g);
      truth(`${p.id} patrol found the weapons and gear hidden near ${locName(g)} and took them.`);
    }
    if (!G.caches.length || p.out) break;
    const q = G.caches.find(o => near(p, o, SUPPLY.found.near));
    if (!q || R() > dt * SUPPLY.found.rate) continue;
    G.caches = G.caches.filter(o => o !== q);
    truth(`${p.id} patrol found the cache near ${locName(q)} and took it.`);
  }
}
function campBuilt(id) {
  const c = G.camp;
  if (id === 'service') c.cond = campHas('mechanic') ? 100 : SUPPLY.set.fixed;
  else if (id === 'cells') c.batt += SUPPLY.cells;
  else if (id === 'solar' || id === 'stove') c[id] = true;
  else if (BUILDS[id].cabin) G.cabin.built[id] = true;
  else return false;
  return true;
}
// How long the camp's food lasts the people who are there now
function campDays() {
  const c = G.camp,
    n = G.teams.filter(atCamp).reduce((s, t) => s + t.people.length, 0);
  return n ? c.food / (n * TUNE.foodPerPerson * (c.ration === 'half' ? 0.5 : 1) * (warmCamp() ? 1 : SUPPLY.cold.eat)) : SUPPLY.ample;
}
