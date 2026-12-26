// The family cabin in the woods above Flag Pond, where the game begins. Rules only, nothing here draws. Numbers are in CABIN in data.js.
// True: G.cabin.st: 'home' while the six live in it, 'left' when it stands empty, 'burned', or 'post' when soldiers have moved in.
// Believed: G.known.cabin, what the player has been told about it. G.cabin.built: what was built there, which stays there. G.cabin.store: what was left in the cellar.
// While they live in it, G.camp stands in its yard (CAMP0) and everything that a camp does goes on as before. When it is lost they live in a camp.
const CABIN_AT = BUILT.find(b => b.kind === 'cabin'),
  CABIN_HOUSE = HOUSES.find(h => h.b === CABIN_AT),
  inCabin = p => within(CABIN_HOUSE, p, 0.2),
  cabinSpot = ([u, v]) => spotIn(CABIN_AT, u, v),
  // where the hidden way comes out: in the woods behind, on dry ground
  CABIN_EXIT = CABIN.exits.map(cabinSpot).find(q => !wetAt(q.x, q.y) && riverD(q.x, q.y) > RIVER_W + 15) || cabinSpot(CABIN.exits[0]);
const atCabin = () => !!G && !!G.cabin && G.cabin.st === 'home',
  cabinHas = k => atCabin() && !!G.cabin.built[k],
  cabinStands = () => !!G && !!G.cabin && G.cabin.st !== 'burned',
  nearCabin = p => dist(p, CAMP0) < CABIN.near,
  cabinBelieved = () => (atCabin() ? 'home' : (G.known && G.known.cabin) || 'left'),
  // part of the place a raid is about: the yard, and the house itself
  inCamp = p => dist(p, G.camp) < RAID.camp || (atCabin() && inCabin(p));

function fitCabin(g) {
  if (!g.cabin) {
    // a game from before there was a cabin: whoever is still where the first camp stood lives in it now, and everyone else has left it behind
    const home = dist(g.camp, CAMP0) < 90 && !g.camp.move;
    g.cabin = { st: home ? 'home' : 'left', built: {} };
    if (home) Object.assign(g.camp, { x: CAMP0.x, y: CAMP0.y });
  }
  g.cabin.built = g.cabin.built || {};
  g.rooms = g.rooms || {};
  g.rooms[CABIN_HOUSE.i] = g.rooms[CABIN_HOUSE.i] || { done: [] }; // known from the start, so that drawing it changes nothing
}

// ---- What it is called ----
// Where whoever is on the radio sits: on the stool at the desk in the cabin, or in the radio tent. h: facing the set
function radioSeat() {
  if (!atCabin()) return { x: G.camp.x + 26.5, y: G.camp.y - 11, h: Math.PI };
  const at = cabinSpot([CABIN.radio[0] + CABIN.stool, CABIN.radio[1]]),
    set = cabinSpot(CABIN.radio);
  return { ...at, h: Math.atan2(set.x - at.x, set.y - at.y) };
}
// Most of the game speaks of a camp and a radio tent. While they live in the cabin, those words mean the cabin and its radio room
const HOME_WORDS = [
  [/\b(radio )?tent\b/g, 'radio room'],
  [/\bthe raised camp\b/g, 'the cabin'],
  [/\b([Tt]he|[Oo]ur|[Yy]our|[Tt]his|[Aa]) camp\b(?! radio)/g, '$1 cabin'],
  [
    /\b([Aa]t|[Tt]o|[Ff]rom|[Oo]f|[Oo]n|[Ii]n|[Ll]eft|[Ll]eave|[Rr]each|[Rr]eaches|[Rr]eached|[Bb]ehind|[Nn]ear|[Bb]y|[Oo]utside) camp\b(?! radio)/g,
    '$1 the cabin',
  ],
  [/\bcamp radio\b/g, 'cabin radio'],
];
const homeWords = s => (atCabin() && typeof s === 'string' && /camp|tent\b/.test(s) ? HOME_WORDS.reduce((w, [a, b]) => w.replace(a, b), s) : s);
const homeName = () => (atCabin() ? 'cabin' : 'camp');

// ---- What it gives ----
// Against one comparison of strength (raidArrives in sim.js), and how much sooner they know who is coming
const cabinStrength = () => (atCabin() ? Object.keys(CABIN.strength).reduce((s, k) => s + (cabinHas(k) ? CABIN.strength[k] : 0), CABIN.walls) : 1),
  cabinEyes = () => (cabinHas('lookout') ? CABIN.lookout.notice : 1),
  raidNotice = () => (isNight() && !cabinHas('wires') ? RAID.notice[1] : RAID.notice[0]) * cabinEyes() * clearAir(G.camp),
  cabinHeal = () => CABIN.heal * (cabinHas('infirmary') ? CABIN.infirmary : 1);
function cabinStep() {
  const k = G.cabin,
    c = G.camp;
  if (atCabin()) {
    // whoever is up there sees patrols pass long before they see the smoke
    if (cabinHas('lookout') && campPeople().length && !isNight() && G.t > (k.look || 0)) {
      k.look = G.t + CABIN.lookout.every;
      for (const p of G.patrols)
        if (!p.out && dist(p, c) < CABIN.lookout.sees * clearAir(c, p) && canSee({ x: c.x, y: c.y }, p, CABIN.lookout.up))
          G.known.enemy[p.id] = { x: p.x, y: p.y, n: p.n, t: G.t, src: 'camp', doing: '' };
    }
  }
  if (k.st !== 'post') return;
  // some of them move in once the raid is over
  const h = G.holds.find(q => q.at === 'CABIN');
  if (!h && !k.held && G.t > k.t + CABIN.settle) {
    const n = CABIN.guards[0] + ri(CABIN.guards[1]);
    G.holds.push({ id: 'the cabin', at: 'CABIN', x: CAMP0.x, y: CAMP0.y, full: n, guards: n, change: 17 + ri(4), down: 0 });
    k.held = true;
  } else if (h && h.guards < 1 && !G.teams.some(t => t.drive)) {
    // nobody is left of them: it is empty again, and yours if you want it
    G.holds = G.holds.filter(q => q !== h);
    Object.assign(k, { st: 'left', held: false });
    G.known.cabin = 'left';
    truth('Your people drove the soldiers out of the cabin.');
    log('good', 'The soldiers in the cabin are gone. We can move back in, if we want to live with everyone knowing where it is.', CAMP0);
  }
}
// Before breakfast: what the garden gave, or what a camp without a cellar lost to damp, mice and frost
function cabinMorning() {
  const c = G.camp;
  if (!atCabin()) c.food = Math.max(0, c.food - Math.round(c.food * CABIN.spoil));
  else if (campPeople().length) c.food += CABIN.garden;
}
// What anyone who comes close sees of it. Called for each group now and then
function cabinLook(t) {
  if (atCabin() || !G.known || dist(t, CAMP0) > (isNight() ? CABIN.seen[1] : CABIN.seen[0]) || !canSee(t, CAMP0)) return;
  const k = G.cabin,
    is = k.st === 'post' && !k.held ? 'left' : k.st;
  if (cabinBelieved() === is || t.sawCabin === is) return;
  t.sawCabin = is;
  observe(t, {
    kind: 'cabin',
    is,
    x: CAMP0.x,
    y: CAMP0.y,
    tone: is === 'left' ? 'good' : 'bad',
    say: { left: 'CABIN STANDS EMPTY AT', burned: 'CABIN BURNED AT', post: 'SOLDIERS IN OUR CABIN AT' }[is],
    text: {
      left: 'The cabin still stands, and nobody is in it.',
      burned: 'The cabin is burned to the ground.',
      post: 'There are soldiers living in our cabin.',
    }[is],
  });
}

// ---- Leaving it, losing it, and coming back ----
// By choice, with time to pack. What does not go along waits in the cellar
function cabinLeave(left) {
  const k = G.cabin;
  Object.assign(k, { st: 'left', store: left, mast: G.camp.mast });
  G.known.cabin = 'left';
}
// The enemy is in it and nobody defends it. They burn it, or some of them stay
function cabinFalls() {
  const k = G.cabin;
  if (k.st === 'burned' || k.st === 'post') return;
  const post = R() < CABIN.post;
  Object.assign(k, { st: post ? 'post' : 'burned', t: G.t, was: k.built, built: {}, store: null, mast: false, held: false });
  truth(post ? 'The enemy took the cabin, and some of them moved in.' : 'The enemy burned the cabin down.');
  return k.st;
}
// The camp has reached the yard again
function cabinBack() {
  const k = G.cabin,
    c = G.camp;
  if (k.st === 'left') {
    Object.assign(c, { x: CAMP0.x, y: CAMP0.y, fire: false });
    k.st = 'home';
    let got = '';
    if (k.store) {
      for (const q in k.store) c[q] += k.store[q];
      got = loadWords(k.store);
    }
    if (k.mast) c.mast = true;
    Object.assign(k, { store: null, mast: false });
    log('good', `We are home. The stove is lit.${got ? ` What we left in the cellar is still there: ${got}.` : ''}`, c);
    return true;
  }
  if (k.st !== 'post') return false;
  // they walk up to their own door, and there is a light in the window
  G.known.cabin = 'post';
  const q = fallback();
  c.move = { path: findPath(c, q, false), pack: G.t };
  log(
    'bad',
    `There are soldiers in the cabin. Nobody saw us, and we have turned back into the woods, toward ${locName(q)}. The cabin has to be cleared before anyone can live in it.`,
    c,
  );
  return true;
}
// Out by the hidden way when a raid that was left to them goes badly. The radio goes along, and what each can carry. Returns false if nobody gets out
function cabinSlip(foe, us) {
  if (!cabinHas('tunnel')) return false;
  for (const t of campTeams()) casualties(t, (foe / (foe + us)) * 0.6, true);
  const L = campPeople(),
    c = G.camp;
  if (!L.some(core)) return false;
  const take = {};
  let n = L.length * CABIN.sack;
  for (const k of ['meds', 'batt', 'ammo', 'food']) {
    take[k] = Math.min(n, Math.floor(c[k]));
    n -= take[k];
  }
  emptyStores();
  for (const k in take) c[k] += take[k];
  c.batt += 1;
  const q = fallback(),
    lost = cabinFalls();
  c.fall = null;
  c.move = { path: findPath(c, q, false), pack: G.t };
  G.known.cabin = lost;
  log(
    'bad',
    `They broke into the cabin. Everyone who could still walk went out by the hidden way with the radio, and is on the way to ${locName(q)}. ${lost === 'burned' ? 'Behind us the cabin is burning.' : 'There are lights in our windows, and they are not ours.'}`,
    c,
  );
  return true;
}

// ---- The house on foot ----
// Its doors stand open to those who live there, so its inside is always part of the valley. When it has burned only the footings and the chimney are left
const cabinOpen = () => cabinStands() && !STAGE,
  cabinKey = () => (G.cabin ? G.cabin.st + Object.keys(G.cabin.built).join() : '');
let SILLS = [], // what people can kneel behind and shoot over: windowsills, and the trenches in the yard
  cabinExtra = [];
function cabinShut() {
  for (const q of cabinExtra) if (SOLIDS.includes(q)) SOLIDS.splice(SOLIDS.indexOf(q), 1);
  cabinExtra = [];
  SILLS = [];
  if (OPEN.includes(CABIN_HOUSE)) shutHouse(CABIN_HOUSE);
}
function syncCabin() {
  const h = CABIN_HOUSE,
    up_ = cabinOpen(),
    shutters = !!(G.cabin && G.cabin.built.shutters);
  if (OPEN.includes(h) && (!up_ || h.shutters !== shutters)) shutHouse(h);
  for (const q of cabinExtra) if (SOLIDS.includes(q)) SOLIDS.splice(SOLIDS.indexOf(q), 1);
  cabinExtra = [];
  const shell = h.shell || SOLIDS.find(s => s.built === h.i);
  if (up_) {
    h.shutters = shutters;
    openHouse(h);
  } else if (shell && !STAGE) {
    // the walls that stop people are gone. The picture is seen to in cabinview.js
    h.shell = shell;
    if (SOLIDS.includes(shell)) SOLIDS.splice(SOLIDS.indexOf(shell), 1);
  }
  if (!STAGE && G.cabin) {
    if (!cabinStands())
      for (const [u, v, w, d, tall, m] of CABIN.ruin)
        cabinExtra.push({
          o: still,
          h: tall * LIFE,
          ...cabinSpot([u, v]),
          w: (w * LIFE) / 2,
          d: (d * LIFE) / 2,
          r: CABIN_AT.r,
          m,
          low: tall < 1.4,
          sill: tall < 1.4,
        });
    if (G.cabin.built.trench)
      for (const [u, v, turn] of CABIN.trench.at)
        cabinExtra.push({
          o: still,
          h: CABIN.trench.high * LIFE,
          ...cabinSpot([u, v]),
          w: (CABIN.trench.long * LIFE) / 2,
          d: (CABIN.trench.thick * LIFE) / 2,
          r: CABIN_AT.r + turn,
          m: 'hard',
          low: true,
          sill: true,
          trench: true,
        });
    if (G.cabin.built.lookout) cabinExtra.push({ o: still, h: 30 * LIFE, ...cabinSpot(CABIN.lookout.at), w: 2, d: 2, r: CABIN_AT.r, m: 'wood' }); // the trunk it is built round
    SOLIDS.push(...cabinExtra);
  }
  SILLS = cabinExtra.concat(OPEN.includes(h) ? h.parts : []).filter(q => q.sill);
}
// The sill or bank someone is right behind, or undefined. Kneeling there they rest the gun on it, and only their head shows
const sillBy = m => (SILLS.length ? SILLS.find(b => Math.abs(b.x - m.x) < 60 && Math.abs(b.y - m.y) < 60 && inBox(b, m, CABIN.rest)) : undefined);

// Where everyone stands when a raid on the cabin is fought on foot: the leader in the middle, the others at the windows, those toward the raiders first
const windowTo = at => {
  // how well each window looks out on a spot: 1 is straight ahead
  return CABIN.posts.map((p, win) => {
    const q = cabinSpot(p),
      h = CABIN_AT.r + p[2];
    return { ...q, h, win, good: Math.cos(h - headTo(q, at)) };
  });
};
function raidStand() {
  if (!raidOn() || !atCabin()) return;
  const from = G.raid.from,
    W_ = windowTo(from).sort((a, b) => b.good - a.good),
    L = lead();
  Object.assign(L, cabinSpot(CABIN.stand), { h: headTo(L, from), v: 0 });
  Object.assign(F.t, { x: L.x, y: L.y });
  // a couple of them go out to the trenches, if there are any on that side
  const dug = G.cabin.built.trench
    ? CABIN.trench.at
        .map(([u, v, turn]) => {
          const h = CABIN_AT.r + turn, // away from the house
            q = cabinSpot([u - Math.sin(turn) * 1.3, v - Math.cos(turn) * 1.3]);
          return { ...q, h, good: Math.cos(h - headTo(q, from)) };
        })
        .filter(q => q.good > 0.5)
        .sort((a, b) => b.good - a.good)
        .slice(0, CABIN.digIn)
    : [];
  let i = 0;
  for (const m of F.men) {
    if (m === L) continue;
    const { x, y, h, win } = dug.pop() || W_[i++ % W_.length];
    Object.assign(m, { x, y, h, ah: h, post: { x, y, win }, halt: null, goal: null });
  }
  F.stay = true;
}
// Whoever has nobody to shoot at goes to a free window that looks out on the closest soldier they know of. Only those who were told to hold a window
function raidShift() {
  if (!atCabin() || !F.stay || F.s < (F.shiftT || 0)) return;
  F.shiftT = F.s + CABIN.shift;
  const foes = F.foes.filter(f => !f.dead && F.s - (f.seenT ?? -99) < 12);
  if (!foes.length) return;
  for (const m of F.men) {
    if (!m.post || m.post.win == null || !up(m) || F.s - (m.shotT ?? -9) < CABIN.shift || foes.some(f => f.seen && clearLine(m, f))) continue;
    const f = foes.slice().sort((a, b) => dist(a, m) - dist(b, m))[0],
      q = windowTo(f)
        .filter(w => w.good > 0.6 && !F.men.some(o => o !== m && up(o) && o.post && o.post.win === w.win))
        .sort((a, b) => dist(a, m) - dist(b, m))[0];
    if (q && q.win !== m.post.win) m.post = { x: q.x, y: q.y, win: q.win };
  }
}
// The hidden way out: a hatch in the bunk room, and a crawl to the woods behind
const tunnelBuilt = () => cabinStands() && !!G.cabin.built.tunnel && !STAGE,
  hatchAt = () => cabinSpot(CABIN.hatch);
function crawl(out) {
  const L = lead(),
    from = out ? hatchAt() : CABIN_EXIT,
    to = out ? CABIN_EXIT : hatchAt(),
    go = F.men.filter(m => dist(m, from) < CABIN.crawl);
  go.forEach((m, i) => {
    const s = out ? slot(i, CABIN_AT.r + Math.PI) : { x: (i % 3) * 4 - 4, y: Math.floor(i / 3) * 4 };
    offOver(m);
    Object.assign(m, { x: to.x + s.x, y: to.y + s.y, v: 0, halt: null, goal: null, was: null, post: null, cov: null });
    stepOut(m);
  });
  F.stay = false;
  F.cell = ''; // the trees round here have to be looked up again
  Object.assign(F.t, { x: L.x, y: L.y });
  stemsNear(F.t);
  // they go on to where you were last seen
  for (const f of F.foes) if (!f.dead && f.last) f.last = { x: from.x, y: from.y };
  tell(
    out
      ? `You come out in the woods behind the cabin.${F.men.length > go.length ? ' Not everyone was close enough to follow.' : ''}`
      : 'You are back in the bunk room.',
  );
}
function cabinHands(L, h, hot, add) {
  if (!tunnelBuilt()) return;
  const a = hatchAt(),
    b = CABIN_EXIT;
  if (h === CABIN_HOUSE && dist(L, a) < CABIN.hatchReach) add('tunnel', 'Leave by the hidden way', a, dist(L, a), 0, () => crawl(true));
  if (!hot && dist(L, b) < CABIN.hatchReach && !(G.cabin.st === 'post' && G.cabin.held && !G.known.cabin))
    add('tunnel', 'Go in by the hidden way', b, dist(L, b), 0, () => crawl(false));
}
