// The living valley: deer and dogs that give people away, hunting, and those met between towns: families on the road, and looters.
// Rules only, no screen. Numbers are in WILDS in data.js. livingview.js draws them.
// True: G.living. bands: who is on the road; gone: the herds that have run or been shot; fed: which dogs know you; ask: a meeting that waits for an answer.
// Believed: G.known.bands, which only news that reaches camp can change.
// On foot, F.wild holds the animals and people near you. It is made anew each time, and never saved.
// Children are drawn and nothing else: they are in no list of people who can be shot at, talked to or marked.
S.living = true; // off: an empty valley, for tests of other things
S.meetAsk = false; // set by the page: can ask what to do when a group meets someone
Object.assign(TASK, { hunt: 'Hunting' });
Object.assign(VERB, { hunt: 'HUNT DEER AT' });

// Chance here has its own thread, so that the rest of a game goes as it would have gone without it
let wilding = false;
function wild(f) {
  if (wilding) return f();
  const was = G.rs;
  G.rs = G.living.rs;
  wilding = true;
  try {
    return f();
  } finally {
    wilding = false;
    G.living.rs = G.rs;
    G.rs = was;
  }
}
const between = ([a, b]) => a + Math.floor(R() * (b - a + 1));
function fitLiving(g) {
  g.known.bands = g.known.bands || [];
  if (g.living) return;
  const was = G;
  G = g;
  g.living = { rs: (g.rs ^ 0x3a7c15) | 0, bands: [], gone: {}, fed: {}, next: {}, ask: null };
  wild(() => {
    for (const k in WILDS.bands.first) g.living.next[k] = g.t + rr(...WILDS.bands.first[k]);
  });
  G = was;
}
// What a group has lately run into. ids of herds, dogs, patrols and people: when
const wildOf = t => (t.wild = t.wild || { deer: -999, dogs: {}, met: {}, heard: {} }),
  capital = s => s[0].toUpperCase() + s.slice(1);

// ---------- Deer ----------
// Where they are is worked out from the game's own number and the hour, so nothing is saved but the ones that ran
const HERDS = { key: '', map: new Map() };
function herdIn(i, j, s) {
  const key = i + ',' + j + ',' + s,
    had = HERDS.map.get(key);
  if (had !== undefined) return had;
  const D = WILDS.deer,
    r = mulberry(((G.seed | 0) * 131 + i * 73856093 + j * 19349663 + s * 83492791) | 0),
    q = { id: key, r: r(), n: D.n[0] + Math.floor(r() * (D.n[1] - D.n[0] + 1)), buck: r() < D.buck };
  let at = null;
  for (let k = 0; k < 8 && !at; k++) {
    const p = { x: (i + r()) * D.cell, y: (j + r()) * D.cell },
      w = inMap(p) ? woodAt(p.x, p.y) : 0;
    if (w > 0.25 && !wetAt(p.x, p.y) && roadD(p.x, p.y) > D.clear.road && PLACES.every(o => dist(o, p) > (o.kind === 'town' ? D.clear.town : D.clear.place)))
      at = p;
  }
  const h = at ? { ...q, ...at } : null;
  if (HERDS.map.size > 1500) HERDS.map.clear();
  HERDS.map.set(key, h);
  return h;
}
const deerChance = (h = hour()) => WILDS.deer.chance[Math.abs(h - SUN.first) < 1.5 || Math.abs(h - SUN.last) < 1.5 ? 'dusk' : isNight() ? 'night' : 'day'];
function herdsNear(q, r) {
  if (!S.living || !G.living) return [];
  if (HERDS.key !== G.seed) {
    HERDS.key = G.seed;
    HERDS.map.clear();
  }
  const D = WILDS.deer,
    c = deerChance(),
    L = [];
  for (let j = Math.floor((q.y - r) / D.cell); j <= Math.floor((q.y + r) / D.cell); j++)
    for (let i = Math.floor((q.x - r) / D.cell); i <= Math.floor((q.x + r) / D.cell); i++) {
      // the squares do not all change at the same minute
      const h = herdIn(i, j, Math.floor((G.t + (((i * 37 + j * 71) % 180) + 180)) / D.stay));
      if (h && h.r < c && !G.living.gone[h.id] && dist(h, q) < r && dist(h, G.camp) > D.clear.camp) L.push(h);
    }
  return L.sort((a, b) => dist(a, q) - dist(b, q));
}
const deerWords = n => (n > 1 ? `${NUM[n] || n} deer` : 'A deer'),
  NUM = { 2: 'Two', 3: 'Three', 4: 'Four' },
  toward = (a, b) => compass(a, b);
// Soldiers who saw or heard something go to look. They are free to, and they only know roughly where
function comeLook(at, reach, chance, off) {
  const p = G.patrols.filter(q => isFree(q) && dist(q, at) < reach).sort((a, b) => dist(a, at) - dist(b, at))[0];
  if (!p || R() > chance) return null;
  const spot = { x: clamp(at.x + rr(-off, off), 80, W - 80), y: clamp(at.y + rr(-off, off), 80, W - 80) };
  p.order = { ...spot, r: 220, mode: 'search', t: G.t + 3 };
  return p;
}
function deerStep_(t, dt) {
  const D = WILDS.deer,
    m = wildOf(t);
  if (G.t - m.deer < D.rest) return;
  const h = herdsNear(t, D.near)[0];
  if (!h || R() > dt * (D.rate[t.gait] ?? D.rate.careful) * (1 - dist(h, t) / D.near) * 1.6) return;
  m.deer = G.t;
  G.living.gone[h.id] = G.t;
  const reach = D.tell * clearAir(h) * (isNight() ? 0.5 : 1),
    p = G.patrols.find(q => !q.out && dist(q, h) < reach && canSee(q, h, 4)) && comeLook(h, reach, D.come, D.off);
  if (p) truth(`${p.id} patrol saw deer run near ${locName(h)}, and went to see what had moved them.`);
  observe(t, {
    kind: 'fact',
    tone: 'warn',
    x: t.x,
    y: t.y,
    say: 'STARTLED DEER AT',
    text: `${deerWords(h.n)} broke cover in front of us and ran. Anyone who was watching saw that.`,
  });
}
// The other way round: soldiers walk into deer, and your people see them come running
function deerWarn(dt) {
  const D = WILDS.deer;
  for (const p of G.patrols) {
    if (p.out || !p.path.length) continue;
    const L = G.teams.filter(t => !atCamp(t) && !isIdle(t) && !t.drive && !t.hunt && dist(t, p) < D.warn + D.near && !(wildOf(t).heard[p.id] > G.t - 150));
    if (!L.length) continue;
    const h = herdsNear(p, D.near)[0];
    if (!h || R() > dt * D.rate.careful * (1 - dist(h, p) / D.near) * 1.6) continue;
    G.living.gone[h.id] = G.t;
    for (const t of L) {
      if (dist(t, h) > D.warn * clearAir(t, h) * (isNight() ? 0.4 : 1) || !canSee(t, h, 4)) continue;
      wildOf(t).heard[p.id] = G.t;
      if (seesFoe(t, p)) continue;
      observe(t, {
        kind: 'fact',
        tone: 'warn',
        x: h.x,
        y: h.y,
        say: 'DEER RUNNING AT',
        text: `Deer came running from the ${toward(t, h)}. Something moved them.`,
      });
      if (t.stance === 'avoid') t.hide = Math.max(t.hide, G.t + 12);
      tryReport(t);
    }
  }
}

// ---------- Dogs ----------
const dogTown = id => G.towns.find(o => o.id === id),
  // whether the dogs of a place take you for a friend
  dogsKnow = (id, t) => {
    const o = dogTown(id);
    return G.living.fed[id] > G.t - WILDS.dogs.fed || (!!o && !o.wronged && ((o.ally && o.trust >= WILDS.dogs.know) || (!!t && t.station === id)));
  };
function dogsStep_(t) {
  const N = WILDS.dogs,
    m = wildOf(t);
  for (const id in N.homes) {
    const p = PLACE[id],
      d = dist(p, t);
    if (d > N.near) continue;
    // soldiers close by: whoever is in the town hears it first
    if (dogTown(id))
      for (const q of G.patrols)
        if (!q.out && dist(q, p) < N.warn * quieter() && !(m.heard[q.id] > G.t - 150) && !(t.seen[q.id] > G.t - 150)) {
          m.heard[q.id] = G.t;
          observe(t, {
            kind: 'fact',
            tone: 'warn',
            x: t.x,
            y: t.y,
            say: 'DOGS BARKING AT',
            text: `The dogs of ${p.name} are barking at something to the ${toward(p, q)}.`,
          });
          if (t.stance === 'avoid' && t.path.length) t.hide = Math.max(t.hide, G.t + 12);
          tryReport(t);
        }
    if (t.still || !t.path.length || m.dogs[id] > G.t - N.again) continue;
    m.dogs[id] = G.t;
    if (dogsKnow(id, t) || R() > (N.rate[t.gait] ?? N.rate.careful) * (isNight() ? 1 : N.day)) continue;
    const q = comeLook(t, N.hear * quieter(), N.come, 70);
    if (q) truth(`${q.id} patrol heard a dog barking in ${p.name} and came to look.`);
    observe(t, {
      kind: 'fact',
      tone: 'warn',
      x: t.x,
      y: t.y,
      say: 'DOG BARKED AT',
      text: `A dog barked at us all the way ${dogTown(id) ? 'into' : 'past'} ${p.name}. It carries a long way${isNight() ? ' at night' : ''}.`,
    });
  }
}

// ---------- Hunting ----------
// Louder and quicker than snares, and better for those who are not scouts
const canHunt = p => !p.wound && GUNS[p.weapon] && p.weapon !== 'none' && p.ammo > 0;
function huntOdds(t) {
  const H = WILDS.hunt,
    L = alive(t).filter(canHunt);
  if (!L.length) return 0;
  const quiet = L.filter(p => hushOf(p)),
    w = lerp(H.open, 1, woodAt(t.x, t.y));
  return clamp(
    (H.base + (L.some(p => knows(p, 'scout')) ? H.scout : 0) + Math.min(2, L.length - 1) * H.each + (herdsNear(t, 600).length ? H.herd : 0)) *
      w *
      (isNight() ? H.night : 1) *
      (1 - H.rain * Math.max(weather().rain, weather().snow)) *
      (1 + H.trail * snowAt(t) * (1 - weather().snow)) *
      (quiet.length === L.length && L.every(p => p.weapon === 'bow') ? H.bow : 1),
    0,
    0.95,
  );
}
// Meat goes into the packs, and what does not fit is hung up out of reach, as a cache
function takeMeat(t, n, words) {
  const got = Math.min(n, roomFor(t, 'food')),
    left = n - got;
  t.carry.food += got;
  if (left > 0) {
    let q = cacheNear(t);
    if (!q) G.caches.push((q = { id: G.nextId++, x: t.x, y: t.y, t: G.t, food: 0, batt: 0, meds: 0, ammo: 0, parts: 0 }));
    q.food += left;
    sawCache(t, q, {
      tone: 'good',
      find: 1,
      say: 'MEAT AT',
      text: `${words} ${got ? `${got} food in our packs, and ` : ''}${left} hung in a tree at ${locName(q)}.`,
    });
  } else observe(t, { kind: 'fact', tone: 'good', find: 1, x: t.x, y: t.y, say: 'SHOT A DEER AT', text: `${words} ${got} food.` });
}
GOAL_TASK.hunt = (t, k) => {
  const H = WILDS.hunt,
    say = (tone, text, say_) => (observe(t, { kind: 'fact', tone, x: t.x, y: t.y, say: say_, text }), tryReport(t), true),
    L = alive(t).filter(canHunt);
  if (!L.length) return say('warn', 'Nobody here has a gun or a bow to hunt with.');
  const pl = PLACES.find(p => dist(p, t) < H.least && p.kind !== 'sight' && p.kind !== 'peak');
  if (pl) return say('warn', `There is no game this close to ${pl.name}.`);
  if (t.work < H.work) return false;
  return wild(() => {
    const got = R() < huntOdds(t),
      // with a choice, the quiet one shoots
      p = L.find(q => hushOf(q)) || L.find(q => knows(q, 'scout')) || L[0],
      loud = !hushOf(p);
    if (!got && R() < 0.5) return say('info', 'Tracks and droppings, and not one deer.', 'NO DEER AT');
    p.ammo = Math.max(0, p.ammo - 1);
    const h = herdsNear(t, 600)[0];
    if (h) G.living.gone[h.id] = G.t;
    let heard = null;
    if (loud) {
      heat(t, H.heat);
      const near = G.patrols.filter(q => isFree(q) && dist(q, t) < noiseOf(p) * quieter());
      if (near.length && R() < H.heard) heard = dispatch(t, 300, 'search', rr(...H.come), noiseOf(p) * quieter());
      if (heard) truth(`${heard.id} patrol heard ${first(p.id)} shoot at a deer near ${locName(t)}.`);
    }
    const shot = loud ? ' That shot will have been heard. We should not stay.' : '';
    if (!got) return say('info', `${first(p.id)} had one deer in sight, and missed.${shot}`, 'NO DEER AT');
    G.picked.push({ x: t.x, y: t.y, t: G.t });
    takeMeat(t, between(H.food), `${first(p.id)} got a deer.${shot}`);
    tryReport(t);
    return true;
  });
};

// ---------- People on the road ----------
const bandOf = id => G.living.bands.find(b => b.id === id),
  bandWords = b =>
    b.kind === 'looters'
      ? `${b.n} looters with guns`
      : `A family on the road: ${b.n} grown${b.n > 1 ? '' : '-up'}${b.kids ? ` and ${b.kids > 1 ? b.kids + ' children' : 'a child'}` : ''}`,
  dropBand = b => (G.living.bands = G.living.bands.filter(q => q !== b)),
  ROADEND = [
    { x: 3600, y: 160 },
    { x: 3300, y: 9700 },
    { x: 300, y: 5600 },
    { x: 7600, y: 4700 },
  ],
  LOOT_AT = PLACES.filter(p => p.kind === 'loot').map(p => p.id);
function makeBand(kind) {
  const B = WILDS.bands,
    towns = PLACES.filter(p => p.kind === 'town'),
    b = { id: G.nextId++, kind, t: G.t, path: [], until: 0 };
  if (kind === 'refugees') {
    const to = pick(towns),
      from = pick([...ROADEND, ...towns].filter(q => dist(q, to) > 1800));
    Object.assign(b, { n: between(B.out.n), kids: between(B.out.kids), x: from.x, y: from.y, to: to.id, tail: R() < B.tail });
  } else {
    const from = pick(ROADEND);
    Object.assign(b, { n: between(WILDS.looters.n), x: from.x, y: from.y, to: pick(LOOT_AT) });
    b.guards = b.n; // so that they can be met on foot as a squad
    b.name = 'looters';
  }
  b.path = findPath(b, PLACE[b.to], 'careful');
  G.living.bands.push(b);
  return b;
}
const footNear = b => typeof F !== 'undefined' && F.t && !F.range && lead() && dist(b, lead()) < WILDS.bands.foot;
function walkBand(b, dt) {
  let left = WILDS.bands.pace * dt * (isNight() ? 0.8 : 1) * slog(b);
  while (left > 0 && b.path.length) {
    const q = b.path[0],
      d = dist(b, q);
    if (d <= left) {
      b.x = q.x;
      b.y = q.y;
      b.path.shift();
      left -= d;
    } else {
      b.h = Math.atan2(q.x - b.x, q.y - b.y);
      b.x += ((q.x - b.x) / d) * left;
      b.y += ((q.y - b.y) / d) * left;
      left = 0;
    }
  }
}
function bandsStep(dt) {
  const B = WILDS.bands,
    V_ = G.living;
  for (const k in B.first)
    if (G.t >= V_.next[k]) {
      V_.next[k] = G.t + rr(...B.every[k]);
      if (V_.bands.length < B.most) makeBand(k);
    }
  for (const b of V_.bands.slice()) {
    const foot = footNear(b);
    // looters who are near you stay where they are, and so does a family while you talk with them
    if (b.stop > G.t || (foot && b.kind === 'looters' && !b.off) || (V_.ask && V_.ask.id === b.id)) continue;
    if (b.until > G.t) continue;
    if (b.path.length) walkBand(b, dt);
    else if (b.off) dropBand(b);
    else if (b.kind === 'refugees') arrived(b);
    else lootOn(b);
    if (b.kind === 'looters')
      for (const c of G.caches)
        if (dist(c, b) < WILDS.looters.cache) {
          G.caches = G.caches.filter(q => q !== c);
          truth(`Looters found the cache near ${locName(c)} and took it.`);
        }
  }
  meetings();
}
// A family reaches the town they were going to
function arrived(b) {
  const T = WILDS.bands.trust,
    o = dogTown(b.to);
  dropBand(b);
  if (!o || o.wronged || !(b.fed || b.sent)) return;
  trustUp(o, (b.fed ? T.feed : 0) + (b.sent ? T.point : 0));
  if (R() < WILDS.bands.stays) o.pool = Math.min(PLACE[o.id].n + 3, o.pool + 1);
  truth(`A family that ${b.fed ? 'you had fed' : 'you had sent there'} reached ${PLACE[o.id].name} and spoke well of you.`);
}
// Looters go through a place, then on to the next
function lootOn(b) {
  const N = WILDS.looters,
    s = G.stock[b.to];
  if (!b.in) {
    b.in = 1;
    b.until = G.t + rr(...N.stay);
    if (s && HAULS.some(k => s[k] > 0) && !G.teams.some(t => near(t, PLACE[b.to], 300))) {
      for (const k of HAULS) if (s[k] > 0) s[k] = Math.floor(s[k] * N.keep);
      truth(`Looters went through ${PLACE[b.to].name}.`);
    }
    return;
  }
  b.in = 0;
  if (G.t - b.t > N.lives) return sendOff(b);
  b.to = pick(LOOT_AT.filter(id => id !== b.to));
  b.path = findPath(b, PLACE[b.to], 'careful');
}
// Away from here and out of the valley
function sendOff(b, from) {
  const to = ROADEND.slice().sort((p, q) => dist(q, from || b) - dist(q, b) * 1.3 - (dist(p, from || b) - dist(p, b) * 1.3))[0];
  Object.assign(b, { off: 1, in: 0, until: 0, stop: 0, path: findPath(b, to, 'careful') });
}

// ---------- Meeting them ----------
function meetings() {
  const B = WILDS.bands;
  for (const b of G.living.bands) {
    if (b.off || G.living.ask) continue;
    for (const t of G.teams) {
      if (atCamp(t) || isIdle(t) || t.drive || t.hunt || t.truck || !alive(t).length) continue;
      const m = wildOf(t).met,
        d = dist(t, b);
      if (d > B.meet * clearAir(t, b) * (isNight() ? 0.6 : 1) || m[b.id] > G.t - B.wait || !canSee(t, b)) continue;
      m[b.id] = G.t;
      meet(t, b);
      break;
    }
  }
}
const bandNews = b => ({ id: b.id, kind: b.kind, n: b.n, kids: b.kids || 0 });
function meet(t, b) {
  const N = WILDS.looters,
    bad = b.kind === 'looters',
    lying = t.hide > G.t,
    seen = bad && !lying && R() < (N.sees[t.gait] ?? N.sees.careful) * (t.still ? 0.4 : 1) * (isNight() ? 0.6 : 1);
  observe(t, {
    kind: 'fact',
    tone: bad ? 'warn' : 'info',
    x: b.x,
    y: b.y,
    say: bad ? 'LOOTERS AT' : 'FAMILY ON ROAD AT',
    band: bandNews(b),
    text: bad
      ? `${capital(String(b.n))} looters with guns near ${locName(b)}, heading ${toward(t, b)} of us.${seen ? ' They have seen us.' : ''}`
      : `${bandWords(b)}, near ${locName(b)}.`,
  });
  if (lying) return;
  tryReport(t);
  // told at once, camp can answer. Otherwise they have to decide for themselves
  const ask = { who: t.people[0], id: b.id, seen, t: G.t };
  if (S.meetAsk && !t.obs.length) G.living.ask = ask;
  else meetDo(t, b, onTheirOwn(t, b, ask), ask);
}
const askTeam = a => G.teams.find(t => t.people.includes(a.who)),
  // one asked on foot is gone once you have left there, or the game was opened again
  meetAsks = () => !!(G && G.living && G.living.ask && !(G.living.ask.foot && !F.t)),
  // the friendliest town you know of, to send a family to
  haven = () =>
    G.towns
      .filter(o => o.ally && o.known && !o.wronged && (o.seen ? o.seen.trust : o.trust) >= 25)
      .sort((a, b) => (b.seen || b).trust - (a.seen || a).trust)[0];
function onTheirOwn(t, b, a) {
  const spare = t.carry.food - t.people.length;
  if (b.kind === 'refugees') return spare >= WILDS.bands.feed ? 'feed' : t.stance === 'avoid' ? 'slip' : haven() ? 'point' : 'slip';
  const foe = foeStrength(b.n, 'looters');
  if (!a.seen) return t.stance === 'fight' && oddsOf(alive(t), foe, true) === 'good' ? 'ambush' : 'slip';
  return oddsOf(alive(t), foe) === 'good' ? 'scare' : spare >= 1 ? 'pay' : 'away';
}
// What there is to choose, as [what, the button, what it means]
function meetChoices(a = G.living.ask) {
  const t = askTeam(a),
    b = bandOf(a.id),
    L = [];
  if (!t || !b) return L;
  const food = t.carry.food,
    B = WILDS.bands;
  if (b.kind === 'refugees') {
    if (food > 0)
      L.push([
        'feed',
        `Give them ${Math.min(food, B.feed)} food`,
        `${food} carried. ${PLACE[b.to].name}, where they are going, will hear of it, and they tell you what they have seen.`,
      ]);
    const o = haven();
    if (o && o.id !== b.to)
      L.push(['point', `Send them to ${PLACE[o.id].name}`, 'People there know us and will take them in. It tells strangers who our friends are.']);
    L.push(
      a.foot
        ? ['pass', 'Wish them luck', 'It costs nothing. They will remember a face.']
        : ['slip', 'Stay out of sight', 'Nobody learns that we were here, and nobody is helped.'],
    );
    return L;
  }
  const foe = foeStrength(b.n, 'looters'),
    odds = oddsOf(alive(t), foe),
    first_ = oddsOf(alive(t), foe, true);
  if (!a.seen) {
    L.push(['ambush', 'Shoot first', `${ODDS.words[first_]}. It is loud, and their packs are full of what they took.`]);
    L.push(['scare', 'Step out and make them drop it', `${ODDS.words[odds]} if they fight. Without a shot, if they give in.`]);
    L.push(['slip', 'Stay hidden', 'They go on to the next place that has something left.']);
    return L;
  }
  if (food > 0) L.push(['pay', `Give them ${Math.min(food, WILDS.looters.pay)} food`, `${food} carried. They take it and go.`]);
  L.push(['scare', 'Raise your guns and tell them to leave', `${ODDS.words[odds]} if they fight.`]);
  if (a.foot) L.push(['fight', 'Shoot', 'No more talk.']);
  L.push(['away', 'Back away', 'They may let you. They may not.']);
  return L;
}
// The answer from the player
function meetAnswer(what) {
  const a = G.living.ask;
  if (!a) return '';
  const t = askTeam(a),
    b = bandOf(a.id);
  if (t && b && !meetChoices(a).some(q => q[0] === what)) return '';
  G.living.ask = null;
  return t && b ? wild(() => meetDo(t, b, what, a)) : '';
}
// Somebody tells the soldiers
function sold(b, t, what) {
  if (R() > (WILDS.bands.sells[what] || 0)) return;
  if (dispatch(t, 260, 'search', rr(20, 90))) truth(`Someone from a family on the road told the soldiers where they had met you.`);
}
function meetDo(t, b, what, a) {
  const B = WILDS.bands,
    N = WILDS.looters,
    say = (tone, text, x = {}) => {
      observe(t, { kind: 'fact', tone, x: t.x, y: t.y, text, ...x });
      if (!a.foot) tryReport(t);
      return text;
    };
  wildOf(t).met[b.id] = G.t;
  if (b.kind === 'refugees') {
    b.met = 1;
    if (what === 'slip') return say('info', 'We stayed in the trees until they had gone by.');
    let words = 'We wished them luck.';
    if (what === 'feed') {
      const n = Math.min(t.carry.food, B.feed);
      use(t, 'food', n);
      b.fed = 1;
      words = `We gave them ${n} food. They are going to ${PLACE[b.to].name}, and they will not forget it.`;
      const p = G.patrols.filter(q => !q.out && dist(q, b) < B.news).sort((x, y) => dist(x, b) - dist(y, b))[0];
      if (p) {
        const q = { x: clamp(p.x + rr(-B.off, B.off), 60, W - 60), y: clamp(p.y + rr(-B.off, B.off), 60, W - 60) },
          n_ = Math.max(2, p.n + ri(3) - 1);
        observe(t, {
          kind: 'enemy',
          id: p.id,
          ...q,
          n: n_,
          sure: false,
          tone: 'warn',
          say: 'PATROL NEAR',
          text: `The family passed about ${n_} soldiers near ${locName(q)}.`,
        });
        words += ` They passed about ${n_} soldiers near ${locName(q)}.`;
      }
    } else if (what === 'point') {
      const o = haven();
      if (o) {
        b.to = o.id;
        b.path = findPath(b, PLACE[o.id], 'careful');
        b.sent = 1;
        words = `We sent them to ${PLACE[o.id].name}, to our friends there.`;
      }
    }
    if (b.tail) {
      b.tail = false;
      words += ' One of them kept looking back the way they had come.';
      if (comeLook(t, 6000, 1, B.tailed / 3)) truth('Soldiers were following that family, and found your tracks instead.');
    } else sold(b, t, what);
    return say('info', words, { say: 'MET A FAMILY AT' });
  }
  // looters
  const us = strength(alive(t)),
    foe = foeStrength(b.n, 'looters');
  if (what === 'slip') return say('info', 'We let the looters go by. They did not see us.');
  if (what === 'pay') {
    const n = Math.min(t.carry.food, N.pay);
    use(t, 'food', n);
    if (a.foot) sendOff(b, t);
    return say('warn', `We gave the looters ${n} food, and they let us be.`, { say: 'PAID LOOTERS AT' });
  }
  if (what === 'away') {
    if (R() < N.away.base + (t.gait === 'hidden' ? N.away.hidden : 0) + (isNight() ? 0.1 : 0))
      return say('info', 'We backed away from the looters, and they let us go.');
    return a.foot ? standOff(b, 'seen', 'They are not letting you go.') : bandFight(t, b, false, 'The looters came after us.');
  }
  if (what === 'scare') {
    const r = us / (foe || 0.01);
    if (R() < clamp(N.scare.base + N.scare.each * r, 0.05, N.scare.most)) {
      const got = bandLoot(t, b);
      endBand(b, t, true);
      return say('good', `The looters put down what they had and ran.${got ? ` Took ${got}.` : ''}`, { find: 1, say: 'LOOTERS GONE AT' });
    }
    return a.foot ? standOff(b, 'seen', 'They are not afraid of you.') : bandFight(t, b, false, 'The looters would not give in.');
  }
  if (what === 'fight') return standOff(b, 'shot', '');
  return bandFight(t, b, true, 'We shot first.');
}
function bandLoot(t, b) {
  const got = {};
  for (const [k, q] of Object.entries(WILDS.looters.loot)) {
    got[k] = Math.min(roomFor(t, k), between(q) + (k === 'food' ? b.n - 2 : 0));
    got[k] = Math.max(0, got[k]);
    t.carry[k] += got[k];
  }
  return loadWords(got);
}
// They are finished, or have run for it. scared: still alive, and leaving
function endBand(b, at, scared) {
  const N = WILDS.looters;
  if (scared && footNear(b)) sendOff(b, at);
  else dropBand(b);
  G.known.bands = G.known.bands.filter(q => q.id !== b.id);
  const o = G.towns.filter(q => dist(PLACE[q.id], b) < N.thanksReach).sort((p, q) => dist(PLACE[p.id], b) - dist(PLACE[q.id], b))[0];
  if (!o) return;
  trustUp(o, scared ? N.thanks / 2 : N.thanks);
  truth(`${PLACE[o.id].name} heard that you had dealt with the looters.`);
}
// On the map: a short fight with people who have no armor and no radio
function bandFight(t, b, first_, why) {
  const N = WILDS.looters,
    us = strength(alive(t)) * (first_ ? ODDS.ambush : 1),
    foe = foeStrength(b.n, 'looters'),
    won = R() < Math.min(0.95, (us / (us + foe)) * 1.25),
    risk = (foe / (foe + us)) * (won ? N.risk.won : N.risk.lost),
    L = alive(t).map(noiseOf),
    far = Math.max(0, ...L) * quieter(),
    name = t.id,
    where = locName(t);
  heat(t, far > 1000 ? 20 : 6);
  bheat(t, far > 1000 ? 20 : 6);
  for (const q of alive(t)) {
    const v = R() * (q.armor > 0 ? 1.6 : 1);
    q.ammo = Math.max(0, q.ammo - Math.ceil(WEAPONS[q.weapon].use / 2));
    if (v < risk * N.shot) drop(t, q, 'gone');
    else if (v < risk * N.wound) {
      q.wound = 2880;
      observe(t, { kind: 'fact', tone: 'bad', text: `${q.name} is wounded.` });
    }
  }
  if (G.patrols.some(p => isFree(p) && dist(p, t) < far)) dispatch(t, 300, 'search', rr(5, 15), far);
  if (won) {
    fameUp(alive(t), FOLK.fame.kill);
    endBand(b, t);
  } else {
    b.n = b.guards = Math.max(1, b.n - 1);
    sendOff(b, t);
  }
  if (endGroup(t)) {
    log('bad', `${name} has not come back on the air.`, t.rep);
    G.known.lost = G.known.lost || [];
    G.known.lost.push({ id: name, x: t.rep.x, y: t.rep.y, t: G.t });
    truth(`${name} was lost in a fight with looters near ${where}.`);
    return '';
  }
  kinNote('fight', t.people);
  const got = won && bandLoot(t, b),
    text = `${why} ${won ? `They are finished.${got ? ` Took ${got}.` : ''}` : 'We drove them off, and lost sight of them.'}${far > 1000 ? ' The shooting will have been heard.' : ''}`;
  observe(t, { kind: 'fact', tone: won ? 'good' : 'warn', find: 1, x: t.x, y: t.y, say: 'FOUGHT LOOTERS AT', text });
  tryReport(t);
  return text;
}
// What reaches camp about them
function bandHeard(q, e) {
  G.known.bands = G.known.bands.filter(o => o.id !== q.id);
  G.known.bands.push({ ...q, x: e.x, y: e.y, t: e.t });
}

// ---------- Every step ----------
function livingStep(dt) {
  if (!S.living || !G.living) return;
  wild(() => {
    for (const t of G.teams.slice()) {
      if (atCamp(t) || isIdle(t) || t.drive || t.hunt) continue;
      if (t.path.length && !t.still && !(t.hide > G.t)) deerStep_(t, dt);
      dogsStep_(t);
    }
    deerWarn(dt);
    bandsStep(dt);
    const a = G.living.ask;
    if (a && a.foot && !(typeof F !== 'undefined' && F.t)) G.living.ask = null;
    else if (a && (!S.meetAsk || !askTeam(a) || !bandOf(a.id))) {
      G.living.ask = null;
      if (askTeam(a) && bandOf(a.id)) meetDo(askTeam(a), bandOf(a.id), onTheirOwn(askTeam(a), bandOf(a.id), a), a);
    }
    G.known.bands = G.known.bands.filter(q => G.t - q.t < WILDS.bands.known);
  });
}
function livingDay() {
  if (!G.living) return;
  for (const id in G.living.gone) if (G.t - G.living.gone[id] > 1440) delete G.living.gone[id];
}

// ========== On foot ==========
const wildFresh = () => ({ herds: new Map(), dogs: new Map(), walkers: new Map(), meat: [], barks: [], bark3: 0, warned: -99, hush: 0 });
const gaitOf = m => (m.v < 2 ? 'still' : m.v > FIELD.ours * 1.15 ? 'fast' : m.v < FIELD.ours * 0.62 || m.low ? 'hidden' : 'careful'),
  shotNow = () => F.s - F.noiseT < 0.6 || F.shots.some(s => !s.hush && F.s - s.t < 0.3) || F.booms.some(b => F.s - b.t < 0.5);
// Soldiers near something that ran or barked look that way
function drawEyes(at, reach, chance, you) {
  let any = false;
  for (const p of squads()) {
    if (p.fight || p.law || p.town || p.band || dist(p, at) > reach || Math.random() > chance) continue;
    notice(p, you);
    any = true;
  }
  return any;
}
function wildStep(L, dt) {
  const W_ = (F.wild = F.wild || wildFresh());
  if (!S.living || !G.living || F.range || (typeof STAGE !== 'undefined' && STAGE)) return;
  const bang = shotNow();
  herdsStep(W_, L, dt, bang);
  dogsStep(W_, L, dt, bang);
  walkersStep(W_, L, dt, bang);
  kidsStep(L, dt, bang);
  W_.barks = W_.barks.filter(b => F.s - b.t < 1);
}
// ---- Deer on foot ----
function herdsStep(W_, L, dt, bang) {
  const D = WILDS.deer;
  if (F.s > (W_.look || 0)) {
    W_.look = F.s + 0.7;
    for (const h of herdsNear(L, D.see)) {
      if (W_.herds.has(h.id)) continue;
      const first_ = F.s < 1.5,
        k = first_ && dist(h, L) < 190 ? 190 / Math.max(1, dist(h, L)) : 1, // nobody starts in the middle of them
        c = { x: L.x + (h.x - L.x) * k, y: L.y + (h.y - L.y) * k },
        A = [];
      for (let i = 0; i < h.n; i++) {
        const a = i * 2.4 + h.r * 20,
          q = { x: c.x + Math.sin(a) * i * 9, y: c.y + Math.cos(a) * i * 9 };
        if (inWall(q.x, q.y, 4) || wetAt(q.x, q.y)) continue;
        A.push({
          x: q.x,
          y: q.y,
          h: a * 3,
          v: 0,
          mood: 'graze',
          s: Math.random() * 9,
          buck: h.buck && !i,
          size: h.buck && !i ? 1.06 : 0.88 + ((i * 37) % 10) / 80,
          next: F.s + Math.random() * 5,
        });
      }
      if (A.length) W_.herds.set(h.id, { id: h.id, A, ran: 0, up: 0, at: c });
    }
  }
  for (const h of W_.herds.values()) {
    const A = h.A.filter(d => d.mood !== 'down');
    if (!h.ran) herdLooks(W_, h, A, L, dt, bang);
    for (const d of A) deerMove(d, h, L, dt);
    if (h.ran && F.s - h.ran > 3) h.A = h.A.filter(d => d.mood === 'down' || dist(d, L) < D.see);
    if (!h.A.length || (!h.ran && dist(h.at, L) > D.see * 1.6)) W_.herds.delete(h.id);
  }
}
function herdLooks(W_, h, A, L, dt, bang) {
  const D = WILDS.deer;
  if (!A.length) return;
  if (bang && dist(h.at, L) < D.shot) return herdRuns(W_, h, L, 'shot');
  let best = 0,
    by = null,
    foe = false;
  const look = (m, reach, isFoe) => {
    for (const d of A) {
      const e = dist(d, m) / reach;
      if (1 / e > best && (e < 0.5 || clearLine(d, m))) [best, by, foe] = [1 / e, m, isFoe];
    }
  };
  if (F.s > (h.chk || 0)) {
    h.chk = F.s + 0.25;
    const k = (isNight() ? 0.75 : 1) * quieter();
    for (const m of standing()) look(m, D.foot[F.ride ? 'fast' : gaitOf(m)] * k * (1 - 0.25 * brushAt(m.x, m.y)), false);
    for (const f of F.foes) if (!f.dead && dist(f, h.at) < 260) look(f, D.foot[f.v > 2 ? 'careful' : 'still'] * k, true);
    h.best = best;
    if (by) h.by = by;
    h.foe = foe;
  }
  const near = h.best || 0;
  // heads up first. Stand still then, and they go back to grazing
  if (near > 1 / D.look && near < 1) h.up = Math.max(h.up, F.s + 2.5);
  if (near >= 1) {
    h.up = F.s + 3;
    h.run = h.run || F.s + lerp(...D.think, Math.random());
    if (F.s > h.run) herdRuns(W_, h, h.by || L, h.foe ? 'foe' : 'you');
  } else if (h.run && near < 0.85) h.run = 0;
}
function herdRuns(W_, h, from, why) {
  const D = WILDS.deer,
    t = F.t;
  h.ran = F.s;
  G.living.gone[h.id] = G.t;
  for (const d of h.A)
    if (d.mood !== 'down') Object.assign(d, { mood: 'run', s: 0, to: headTo(from, d) + (Math.random() - 0.5) * 0.5, wait: Math.random() * 0.5 });
  if (why === 'you') {
    const seen = drawEyes(h.at, D.note * clearAir(h.at), D.noteCome, lead() || from);
    // patrols too far off to be here as people
    const p =
      !seen &&
      wild(
        () =>
          G.patrols.some(q => !q.out && !q.fight && dist(q, h.at) > FIELD.meet && dist(q, h.at) < D.tell * clearAir(h.at) && canSee(q, h.at, 4)) &&
          comeLook(h.at, D.tell, D.come, D.off),
      );
    if (p) truth(`${p.id} patrol saw deer run near ${locName(h.at)}, and went to see what had moved them.`);
    wildOf(t).deer = G.t;
    tell(seen ? 'The deer ran, and soldiers saw them go.' : 'The deer have seen you and run. Anyone watching the woods saw that.');
  } else if (why === 'foe' && !F.hot()) tell(`Deer are running from the ${toward(lead(), h.at)}. Something moved them.`);
}
function deerMove(d, h, L, dt) {
  const D = WILDS.deer;
  d.s += dt;
  if (d.mood === 'run') {
    if (d.s < d.wait) return;
    d.v += (D.run - d.v) * (1 - Math.exp(-dt * 3));
    // round houses, water is no trouble, and off to the side of anyone in front
    for (let k = 0; k < 6; k++) {
      const a = d.to + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.5;
      if (!inWall(d.x + Math.sin(a) * 14, d.y + Math.cos(a) * 14, 4)) {
        d.to = a;
        break;
      }
    }
    d.h += wrap(d.to - d.h) * (1 - Math.exp(-dt * 5));
    d.x += Math.sin(d.h) * d.v * dt;
    d.y += Math.cos(d.h) * d.v * dt;
    for (const q of F.stems) {
      const e = Math.hypot(d.x - q[0], d.y - q[1]) || 0.1,
        r = q[2] + 2;
      if (e < r) {
        d.x = q[0] + ((d.x - q[0]) / e) * r;
        d.y = q[1] + ((d.y - q[1]) / e) * r;
      }
    }
    return;
  }
  if (h.up > F.s) {
    d.v = 0;
    d.mood = 'look';
    const by = h.by || L;
    if (h.run) d.h += wrap(headTo(d, by) - d.h) * (1 - Math.exp(-dt * 1.5));
    return;
  }
  // a few steps, then the head goes down again
  if (F.s > d.next) {
    d.next = F.s + 4 + Math.random() * 7;
    d.mood = Math.random() < 0.35 ? 'walk' : 'graze';
    d.to = dist(d, h.at) > 26 ? headTo(d, h.at) : d.h + (Math.random() - 0.5) * 2;
    if (d.mood === 'walk') d.next = F.s + 1.5 + Math.random() * 2;
  }
  if (d.mood === 'look') d.mood = 'graze';
  d.v = d.mood === 'walk' ? 5 : 0;
  if (!d.v) return;
  d.h += wrap(d.to - d.h) * (1 - Math.exp(-dt * 2));
  const x = d.x + Math.sin(d.h) * d.v * dt,
    y = d.y + Math.cos(d.h) * d.v * dt;
  if (inWall(x, y, 4) || F.stems.some(q => Math.hypot(x - q[0], y - q[1]) < q[2] + 2.5)) d.to = d.h + 1.5;
  else Object.assign(d, { x, y });
}
// Whether a round along heading h meets a deer before it stops. o: what bullet() said, which this changes
function deerHit(who, h, o) {
  if (!F.wild || o.q) return null;
  const H = WILDS.deer.hits,
    dx = Math.sin(h),
    dy = Math.cos(h);
  let best = null;
  for (const e of F.wild.herds.values())
    for (const d of e.A) {
      if (d.mood === 'down') continue;
      const ex = d.x - who.x,
        ey = d.y - who.y,
        al = ex * dx + ey * dy,
        off = Math.abs(ex * dy - ey * dx),
        side = Math.abs(Math.sin(d.h - h));
      if (al < 2 || al > o.d || (best && al > best.al) || off > lerp(H.wide, H.half, side) * d.size) continue;
      const z = o.path ? o.path(al) - hAt(d.x, d.y) : 4;
      if (z > H.low * d.size && z < H.top * d.size) best = { d, e, al, z };
    }
  return best;
}
function deerDown({ d, e }) {
  Object.assign(d, { mood: 'down', s: 0, v: 0, fall: Math.random() < 0.5 ? 1 : -1 });
  G.living.gone[e.id] = G.t;
  F.wild.meat.push(d);
  tell('The deer is down.');
}
function dressDeer(d) {
  const t = F.t;
  d.done = true;
  F.wild.meat = F.wild.meat.filter(q => q !== d);
  G.picked.push({ x: d.x, y: d.y, t: G.t });
  wild(() => takeMeat(t, between(WILDS.hunt.food), 'We dressed the deer:'));
}

// ---- Dogs on foot ----
function dogPlace(id) {
  // beside a door, and always the same one
  const L = HOUSES.filter(h => h.b.at === id && !/^(church|silo)$/.test(h.b.kind)),
    n = WILDS.dogs.homes[id];
  return Array.from({ length: n }, (_, k) => {
    const h = L[Math.floor(((k + 0.5) / n) * L.length)];
    if (!h) return { x: PLACE[id].x + 20 + k * 15, y: PLACE[id].y + 10 };
    const q = spotIn(h.b, h.plan.door[0] + 1.6, h.d + (STRUCT[h.b.kind].porch || 0) + 1.6),
      m = { ...q };
    stepOut(m);
    return { x: m.x, y: m.y };
  });
}
function dogsStep(W_, L, dt, bang) {
  const N = WILDS.dogs;
  for (const id in N.homes) {
    const p = PLACE[id],
      d = dist(p, L);
    if (d > 620) {
      W_.dogs.delete(id);
      continue;
    }
    if (d < 520 && !W_.dogs.has(id))
      W_.dogs.set(
        id,
        dogPlace(id).map((q, k) => ({
          id,
          k,
          name: N.names[id][k],
          x: q.x,
          y: q.y,
          home: q,
          h: k * 2 + 1,
          v: 0,
          mood: 'lie',
          s: 0,
          next: F.s + 3 + Math.random() * 8,
          bark: 0,
          barked: 0,
        })),
      );
    for (const g of W_.dogs.get(id) || []) dogStep(W_, g, L, dt, bang);
  }
}
function dogStep(W_, g, L, dt, bang) {
  const N = WILDS.dogs;
  g.s += dt;
  g.jerk = Math.max(0, (g.jerk || 0) - dt * 4);
  if ((bang || F.hot()) && dist(g, L) < 700) {
    if (g.mood !== 'flee') Object.assign(g, { mood: 'flee', s: 0 });
    g.calm = F.s + 25 + g.k * 6;
  }
  const go = (q, sp, stop) => {
    const d = dist(g, q);
    if (d < stop) return void (g.v = 0);
    let a = headTo(g, q);
    for (let k = 0; k < 7; k++) {
      const b = a + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.55;
      if (!inWall(g.x + Math.sin(b) * 6, g.y + Math.cos(b) * 6, 2)) {
        a = b;
        break;
      }
    }
    g.v += (Math.min(sp, d * 3) - g.v) * (1 - Math.exp(-dt * 5));
    g.h += wrap(a - g.h) * (1 - Math.exp(-dt * 8));
    g.x += Math.sin(g.h) * g.v * dt;
    g.y += Math.cos(g.h) * g.v * dt;
  };
  if (g.mood === 'flee') {
    go(g.home, N.run, 3);
    if (F.s > g.calm) g.mood = 'lie';
    return;
  }
  const known = dogsKnow(g.id, F.t);
  // who is it that comes?
  if (F.s > (g.chk || 0)) {
    g.chk = F.s + 0.3;
    const k = (isNight() ? N.dark : 1) * noiseless();
    g.at = null;
    let best = 1;
    const smell = (m, reach, foe) => {
      const e = dist(g, m) / reach;
      if (e < best && (e < 0.6 || clearLine(g, m))) {
        best = e;
        g.at = m;
        g.foe = foe;
      }
    };
    if (!known) for (const m of standing()) smell(m, N.foot[F.ride ? 'fast' : gaitOf(m)] * k, false);
    for (const f of F.foes) if (!f.dead) smell(f, N.foot[f.v > 2 ? 'careful' : 'still'] * k, true);
  }
  if (g.at) {
    if (g.mood !== 'bark') Object.assign(g, { mood: 'bark', s: 0, bark: F.s + 0.25 });
    g.till = F.s + 3;
  }
  if (g.mood === 'bark') {
    const m = g.at || g.last || L;
    g.last = m;
    // it comes a little way toward them, and no further
    if (dist(g, g.home) < 45 && dist(g, m) > 26) go(m, N.walk, 22);
    else {
      g.v = 0;
      g.h += wrap(headTo(g, m) - g.h) * (1 - Math.exp(-dt * 7));
    }
    if (F.s > g.bark) {
      g.bark = F.s + lerp(...N.bark, Math.random());
      g.jerk = 1;
      W_.barks.push({ x: g.x, y: g.y, t: F.s });
      barkHeard(W_, g, L);
    }
    if (F.s > g.till) Object.assign(g, { mood: 'lie', s: 0, next: F.s + 5 });
    return;
  }
  if (known && dist(g, L) < 90 && dist(L, g.home) < 110) {
    // a friend: it comes along for a bit
    g.mood = 'friend';
    go(L, N.walk * 1.7, 9);
    if (g.v < 0.5) g.h += wrap(headTo(g, L) - g.h) * (1 - Math.exp(-dt * 4));
    return;
  }
  if (g.mood === 'friend') Object.assign(g, { mood: 'walk', to: g.home, next: F.s + 12 });
  if (F.s > g.next) {
    g.mood = g.mood === 'walk' ? (Math.random() < 0.5 ? 'sit' : 'lie') : 'walk';
    g.next = F.s + (g.mood === 'walk' ? 4 : 9) + Math.random() * 9;
    const a = Math.random() * 6.28;
    g.to = { x: g.home.x + Math.sin(a) * 18, y: g.home.y + Math.cos(a) * 18 };
    if (inWall(g.to.x, g.to.y, 3)) g.to = g.home;
  }
  if (g.mood === 'walk') go(g.to || g.home, N.walk, 2);
  else g.v = 0;
}
const noiseless = () => 0.5 + 0.5 * noseIn();
function barkHeard(W_, g, L) {
  const N = WILDS.dogs;
  if (g.foe) {
    if (F.s - W_.warned > 40 && !F.foes.some(f => f.seen && !f.dead)) {
      W_.warned = F.s;
      tell(`A dog is barking at something to the ${toward(L, g.last)}. It is not you.`);
    }
    return;
  }
  if (!g.barked) {
    g.barked = 1;
    tell(`${PLACE[g.id].name}'s dog has noticed you. ${F.t.carry.food > 0 ? 'Give it something to eat, or go' : 'Go'}, before someone comes to see.`);
    // a patrol too far off to be here as people
    const p = wild(
      () => !(wildOf(F.t).dogs[g.id] > G.t - N.again) && G.patrols.every(q => q.out || dist(q, g) > FIELD.meet) && comeLook(L, N.hear * quieter(), N.come, 70),
    );
    wildOf(F.t).dogs[g.id] = G.t;
    if (p) truth(`${p.id} patrol heard a dog barking in ${PLACE[g.id].name} and came to look.`);
  }
  if (F.s - W_.bark3 < 3) return;
  W_.bark3 = F.s;
  if (drawEyes(g, N.note * quieter(), N.noteCome, L)) tell('Soldiers have heard the dog.');
}
const dogNear = L => (F.wild ? [...F.wild.dogs.values()].flat().filter(g => g.mood !== 'flee' && dist(g, L) < 42) : []);
function feedDog(g) {
  use(F.t, 'food', 1);
  G.living.fed[g.id] = G.t;
  for (const q of F.wild.dogs.get(g.id) || []) Object.assign(q, { mood: 'lie', at: null, s: 0, next: F.s + 6 });
  tell(`${g.name} takes it and lies down. The dogs of ${PLACE[g.id].name} will know you for a few days.`);
}

// ---- Families and looters on foot ----
const roadFolk = () => (F.wild ? [...F.wild.walkers.values()].flatMap(w => w.A.filter(m => !m.kid && !m.down)) : []);
function walkersStep(W_, L, dt, bang) {
  const B = WILDS.bands;
  for (const b of G.living.bands) {
    if (b.kind !== 'refugees') continue;
    if (dist(b, L) > B.foot * 1.2) {
      W_.walkers.delete(b.id);
      continue;
    }
    let w = W_.walkers.get(b.id);
    if (!w && dist(b, L) < B.foot) {
      const looks = ['volnone', 'volnone2'];
      w = { id: b.id, A: [], scared: 0 };
      for (let i = 0; i < b.n + b.kids; i++) {
        const s = slot(i, b.h || 0),
          kid = i >= b.n;
        w.A.push({
          i,
          kid,
          town: 'ROAD',
          road: b.id,
          name: 'Someone from the family',
          who: looks[(b.id + i) % 2],
          x: b.x + s.x * 0.8,
          y: b.y + s.y * 0.8,
          h: b.h || 0,
          v: 0,
          tall: kid ? 0.62 + ((b.id + i) % 3) * 0.07 : 0.95 + ((b.id * 7 + i) % 5) * 0.02,
        });
        stepOut(w.A[w.A.length - 1]);
      }
      W_.walkers.set(b.id, w);
    }
    if (!w) continue;
    if (bang && dist(b, L) < 420) {
      if (!w.scared && !b.off) sendOff(b, L);
      w.scared = F.s + 40;
    }
    const run = w.scared > F.s,
      near = !run && dist(b, L) < 60 && !b.met && !F.hot();
    if (near) b.stop = G.t + 0.4; // they stop, and wait to see what you want
    for (const m of w.A) {
      if (m.down) continue;
      const s = slot(m.i, b.h || 0),
        q = { x: b.x + s.x * 0.8, y: b.y + s.y * 0.8 },
        d = dist(m, q);
      if (d < 2.5) {
        m.v = 0;
        if (near) m.h += wrap(headTo(m, L) - m.h) * (1 - Math.exp(-dt * 5));
        continue;
      }
      let a = headTo(m, q);
      for (let k = 0; k < 7; k++) {
        const e = a + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.5;
        if (!inWall(m.x + Math.sin(e) * 5, m.y + Math.cos(e) * 5, 1.5)) {
          a = e;
          break;
        }
      }
      m.v = Math.min(run ? 24 : 13, d * 2);
      m.h += wrap(a - m.h) * (1 - Math.exp(-dt * 8));
      m.x += Math.sin(a) * m.v * dt;
      m.y += Math.cos(a) * m.v * dt;
    }
  }
  for (const id of W_.walkers.keys()) if (!bandOf(id)) W_.walkers.delete(id);
}
// A round hits someone of a family on the road. Every town hears whose it was
function roadHit(m, ours) {
  const b = bandOf(m.road);
  m.down = true;
  m.dead = true;
  m.v = 0;
  if (b) {
    b.n = Math.max(1, b.n - 1);
    sendOff(b, m);
    b.fed = b.sent = 0;
  }
  if (ours) for (const o of G.towns) trustUp(o, WILDS.bands.trust.shot);
  else for (const o of G.towns) trustUp(o, -WILDS.bands.trust.shot / 4);
  const text = ours ? 'We shot someone who was only walking past. Every town will hear of it.' : 'The soldiers shot someone from a family on the road.';
  observe(F.t, { kind: 'fact', tone: 'bad', x: m.x, y: m.y, say: 'BYSTANDER SHOT AT', text });
  truth(ours ? 'Someone from a family on the road was killed by your people.' : 'Someone from a family on the road was killed by soldiers.');
  tell(text);
}
const familyNear = L =>
  F.wild
    ? G.living.bands.filter(
        b =>
          b.kind === 'refugees' &&
          !b.met &&
          !b.off &&
          F.wild.walkers.has(b.id) &&
          F.wild.walkers.get(b.id).A.some(m => !m.kid && dist(m, L) < WILDS.bands.talk),
      )
    : [];
// Opens the question on foot
function askOnFoot(b, seen) {
  if (G.living.ask) return;
  const a = { who: F.t.people[0], id: b.id, seen: !!seen, t: G.t, foot: 1 };
  if (S.meetAsk) G.living.ask = a;
  else wild(() => meetDo(F.t, b, onTheirOwn(F.t, b, a), a));
}
// Looters near you are a squad like any other, see guardsNear() and foesStep() in fight.js. They would rather have your food than a fight
const bandsHere = () => (S.living && G.living ? G.living.bands.filter(b => b.kind === 'looters' && b.guards > 0) : []);
function bandSees(p) {
  const b = p.lp;
  p.note = 0;
  if (b.off || b.asked > G.t || G.living.ask) return;
  b.asked = G.t + 6; // half a minute, on foot
  tell('Looters. They have seen you, and their guns are up.');
  askOnFoot(b, true);
}
function standOff(b, why, text) {
  const p = F.guards.find(q => q.lp === b);
  if (text) tell(text);
  if (p) alarm(p, why);
  return text;
}
// After a fight on foot
function bandEnds(p) {
  const b = p.lp;
  b.n = b.guards = p.n;
  if (!bandOf(b.id)) return;
  if (p.n < 1) endBand(b, F.t);
  else sendOff(b, F.t);
}

// ---- Children ----
// In the towns by day, close to their own door. They run inside when strangers with guns, soldiers or shots come near
function kidsOf(S_) {
  if (S_.kids) return S_.kids;
  const K = WILDS.kids,
    n = Math.min(K.most, Math.max(1, Math.round(S_.people.length / K.of))),
    L = S_.homes.length ? S_.homes : [];
  S_.kids = Array.from({ length: L.length ? n : 0 }, (_, i) => {
    // two at the same house play together
    const o = L[Math.floor(i / 2) % L.length],
      step = spotIn(o.b, o.plan.door[0], o.d + (STRUCT[o.b.kind].porch || 0) + 0.9),
      yard = spotIn(o.b, o.plan.door[0] + (i % 2 ? 1 : -1), o.d + (STRUCT[o.b.kind].porch || 0) + 3.4);
    return {
      i,
      step,
      yard,
      x: yard.x,
      y: yard.y,
      h: i * 2,
      v: 0,
      in: !kidsOut(),
      tall: 0.6 + ((i * 7 + S_.people.length) % 4) * 0.06,
      who: i % 2 ? 'volnone2' : 'volnone',
      next: 0,
      until: 0,
      play: 'run',
    };
  });
  return S_.kids;
}
const kidsOut = () => hour() > WILDS.kids.out[0] && hour() < WILDS.kids.out[1] && Math.max(weather().rain, weather().snow) < SKY.indoors;
function kidsStep(L, dt, bang) {
  const K = WILDS.kids;
  for (const S_ of setsNear(L)) {
    if (S_.camp) continue;
    const o = dogTown(S_.id),
      friend = o && !o.wronged && o.trust >= FOLK.town.friendly,
      guns = armedNow(F.t) && !friend,
      soldiers_ = squads().some(p => !p.out && !p.law && dist(p, S_) < K.soldiers);
    for (const m of kidsOf(S_)) {
      const flee = bang || F.hot() || soldiers_ || !kidsOut() || (guns && dist(m, L) < K.shy);
      if (m.in) {
        if (flee) m.until = Math.max(m.until, F.s + span(K.in));
        else if (F.s > m.until) Object.assign(m, { in: false, x: m.step.x, y: m.step.y, to: m.yard, next: F.s + 5 });
        continue;
      }
      if (flee) m.home = true;
      if (m.home) m.to = m.step;
      else if (F.s > m.next) {
        m.next = F.s + 2 + Math.random() * 5;
        const a = Math.random() * 6.28,
          q = { x: m.yard.x + Math.sin(a) * K.from * Math.random(), y: m.yard.y + Math.cos(a) * K.from * Math.random() };
        m.play = Math.random() < 0.55 ? 'run' : 'walk';
        m.to =
          Math.random() < 0.75 && !inWall(q.x, q.y, 2) && wallHit(m.x, m.y, Math.sin(headTo(m, q)), Math.cos(headTo(m, q)), dist(m, q)) >= dist(m, q)
            ? q
            : null;
      }
      const d = m.to ? dist(m, m.to) : 0;
      if (d < 1.2) {
        m.v = 0;
        if (m.home) Object.assign(m, { in: true, home: false, until: F.s + span(K.in) });
        continue;
      }
      m.v = Math.min(m.home || m.play === 'run' ? K.run : K.walk, d * 4);
      m.h += wrap(headTo(m, m.to) - m.h) * (1 - Math.exp(-dt * 9));
      m.x += ((m.to.x - m.x) / d) * m.v * dt;
      m.y += ((m.to.y - m.y) / d) * m.v * dt;
    }
  }
}
// ---- What can be done with your hands ----
function wildHands(L, hot, add) {
  if (!F.wild || hot || L.carry || !S.living) return;
  for (const d of F.wild.meat) {
    const e = dist(d, L);
    if (e < 12) add('dress', 'Dress the deer', d, e, WILDS.hunt.dress, () => dressDeer(d));
  }
  for (const b of familyNear(L).slice(0, 1)) add('family', 'Talk with the family', F.wild.walkers.get(b.id).A[0], 5, 0, () => askOnFoot(b));
  if (F.t.carry.food > 0)
    for (const g of dogNear(L)
      .filter(g => !(G.living.fed[g.id] > G.t - 1440))
      .slice(0, 1))
      add('dog', `Give ${dogsKnow(g.id, F.t) ? g.name : 'the dog'} something to eat (1 food)`, g, dist(g, L) / 3, WILDS.dogs.feed, () => feedDog(g));
}
