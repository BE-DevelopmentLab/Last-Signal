// The rules. G holds everything as plain data so a game can be saved. What is true lives in
// G.teams, G.patrols, G.posts and G.en; what the player believes lives in rep, G.known and G.log.
let G = null;
const S = { solve: null, onAir: null, onFind: null, raidAsk: false }; // set by the page: runs the code breaker in the background, hears radio calls, shows what a search found, can ask how to meet a raid
const R = () => {
  G.rs = (G.rs + 0x6d2b79f5) | 0;
  let t = Math.imul(G.rs ^ (G.rs >>> 15), 1 | G.rs);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const ri = n => Math.floor(R() * n),
  pick = a => a[ri(a.length)],
  rr = (a, b) => a + R() * (b - a),
  gauss = () => {
    let s = 0;
    for (let i = 0; i < 6; i++) s += R();
    return (s - 3) / 0.707;
  };
const hour = (t = G.t) => (t / 60) % 24,
  day = (t = G.t) => Math.floor(t / 1440) + 1,
  isNight = (t = G.t) => hour(t) < SUN.first || hour(t) >= SUN.last;
const date = (t = G.t) =>
  new Date(Date.UTC(DATE.y, DATE.m, DATE.d + day(t) - 1)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
// Where the sun stands: x east, y south, up. All between -1 and 1. up is 0 at sunrise and sunset
function sunAt(t = G.t) {
  const a = ((hour(t) - SUN.noon) * Math.PI) / 12,
    f = (SUN.lat * Math.PI) / 180,
    d = (SUN.decl * Math.PI) / 180;
  return {
    x: -Math.cos(d) * Math.sin(a),
    y: Math.sin(f) * Math.cos(d) * Math.cos(a) - Math.cos(f) * Math.sin(d),
    up: Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(a),
  };
}
const daylight = (t = G.t) => clamp(sunAt(t).up * 2.6 + 0.62, 0, 1); // 1 by day, 0 in the dark
const clock = (t = G.t) => String(Math.floor(hour(t))).padStart(2, '0') + ':' + String(Math.floor(t % 60)).padStart(2, '0');
const ago = t => {
  const m = G.t - t;
  return m < 2 ? 'now' : m < 60 ? Math.round(m) + ' min ago' : m < 2880 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago';
};
const P = id => G.people.find(p => p.id === id),
  first = id => P(id).name.split(' ')[0];
const teamOf = id => G.teams.find(t => t.id === id),
  alive = t => t.people.map(P).filter(p => p.st !== 'gone');
const knows = (p, ...roles) => !!p.roles && roles.some(k => p.roles.includes(k)); // a volunteer has none until taught
const has = (t, skill) => alive(t).some(p => knows(p, skill) && !p.wound);
const core = p => !p.vol,
  isIdle = t => atCamp(t) && !t.tasks.length && !t.hunt;
const campTeams = () => G.teams.filter(isIdle),
  campPeople = () => campTeams().flatMap(t => t.people.map(P)),
  campHas = s => campPeople().some(p => knows(p, s) && !p.wound);
const atCamp = t => dist(t, G.camp) < 90;
const near = (a, b, r) => Math.abs(a.x - b.x) < r && Math.abs(a.y - b.y) < r && dist(a, b) < r;
const spell = s => [...s].map(d => DIGITS[+d]).join(' ');

function log(kind, text, at) {
  text = homeWords(text);
  G.log.push({ t: G.t, kind, text, x: at && at.x, y: at && at.y });
  if (G.log.length > 400) G.log.shift();
  G.logN++;
}
function truth(text) {
  G.truth.push({ t: G.t, text: homeWords(text) });
} // shown only when the game is over

function newGame(seed) {
  G = {
    v: 1,
    map: 2, // 2 is Flag Pond. Games saved before it have none
    seed,
    rs: seed | 0,
    t: 7.5 * 60,
    log: [],
    logN: 0,
    truth: [],
    teams: [],
    patrols: [],
    reports: [],
    claims: [],
    bearings: [],
    intercepts: [],
    signals: [],
    logbook: [],
    repeaters: [],
    nextId: 1,
    over: null,
    sent: 0,
    own: {},
    job: null,
  };
  G.people = PEOPLE.map(p => fitPerson({ ...p, roles: [...p.roles], st: 'ok', wound: 0, ammo: WEAPONS[p.weapon].rounds }));
  G.mags = 1;
  G.camp = {
    x: CAMP0.x,
    y: CAMP0.y,
    operator: 'rachel',
    food: TUNE.startFood,
    batt: TUNE.startBatt,
    parts: TUNE.startParts,
    meds: TUNE.startMeds,
    ammo: TUNE.startAmmo,
    radios: { ham: 0, frs: 2 },
    reps: 0,
    set: false,
    power: 'lo',
    ant: 'wire',
    aim: 90,
    mast: false,
    yagi: false,
    scanner: false,
    freq: 146.52,
    sfreq: 0,
    hungry: 0,
    job: null,
    move: null,
    net: 'ham',
  };
  G.stock = Object.fromEntries(
    PLACES.filter(p => p.loot).map(p => {
      const l = {};
      for (const k in p.loot) l[k] = ['ham', 'scanner', 'frs'].includes(k) ? p.loot[k] : Math.max(0, Math.round(p.loot[k] * rr(0.7, 1.3)));
      return [p.id, l];
    }),
  );
  const stripped = pick(['FARM', 'ORCHARD', 'SAWMILL', 'QUARRY']);
  G.stock[stripped] = {};
  G.wear = 0; // wear.js puts the gear out
  truth(PLACE[stripped].name + ' had already been stripped by looters.');
  for (const p of PEOPLE) addTeam(p.id.toUpperCase(), [p.id]);
  G.posts = [ri(2), 2 + ri(2)].map((i, k) => ({ id: 'LP' + (k + 1), spot: i, x: LP_POS[i].x, y: LP_POS[i].y, down: 0, guards: newSquad(), fuel: 1 + ri(4) }));
  G.patrols = FACTION.patrol.map((name, i) => {
    const at = name === FACTION.convoy ? PLACE[CONVOY.from] : PLACE.BRIDGE,
      p = { id: name, x: at.x, y: at.y, n: newSquad(), mode: 'route', path: [], until: 0, home: i, army: 'coalition' };
    return name === FACTION.convoy ? setConvoy(p) : p;
  });
  fitGame(G);
  G.known = { enemy: {}, posts: [], places: {}, plans: [], reps: [] };
  fitSupplies(G);
  G.en = { heat: new Array(100).fill(0), fixes: [], piles: {}, camp: null, raid: 0, queue: [], reads: 0, nextSolve: 690, nextTalk: 590, alert: 0, spots: [] };
  G.bheat = new Array(100).fill(0);
  G.keys = [{ id: 1, name: 'Found codebook', cipher: 'keyword', key: 'VALLEY', t: 0, letters: 0 }];
  G.key = 1;
  G.method = 'voice';
  G.book = {};
  fitAir(G);
  G.pads = 6;
  G.table = Object.fromEntries('ABCDEFGHJK'.split('').map(c => [c, String.fromCharCode(65 + ri(26))]));
  G.ekeys = [
    { cipher: 'shift', key: 1 + ri(25) },
    { cipher: 'keyword', key: pick(WORDS.split(' ').filter(w => w.length > 4 && w.length < 8)) },
    { cipher: 'keyword', key: Array.from({ length: 6 }, () => String.fromCharCode(65 + ri(26))).join('') },
  ].map((k, i) => ({ ...k, id: i, p: i, freq: EFREQ[i], known: false }));
  const liar = pick(CONTACT_DEFS).id;
  G.contacts = CONTACT_DEFS.map((c, i) => ({
    id: c.id,
    liar: c.id === liar,
    x: 0,
    y: 0,
    heard: false,
    met: false,
    table: false,
    mark: 'unsure',
    next: G.t + 70 + i * 160 + ri(80),
    wants: null,
    told: 0,
    slips: 0,
    busy: 0,
  }));
  for (const c of G.contacts) {
    const d = CON[c.id],
      at = c.liar ? pick(G.posts) : PLACE[d.place];
    c.x = at.x + rr(-40, 40);
    c.y = at.y + rr(-40, 40);
    if (c.liar) {
      c.post = at.id;
      truth(`${d.voice} was the liar: an enemy operator talking from a listening post, not from ${PLACE[d.place].name}.`);
    }
  }
  G.towns = ['FLAGPOND', 'RICEBEND', 'RICECREEK', 'HIGGINS'].map(id => ({ id, ally: false, radio: false, known: false, trust: 0, pool: PLACE[id].n }));
  fitGoals(G);
  fitFolk(G);
  fitPace(G);
  fitDrone(G);
  fitJam(G);
  fitHands(G);
  fitCaptives(G);
  fitNamed(G);
  fitLiving(G);
  fitGroups(G);
  log(
    'info',
    'Dawn, October 25. The six of your family, a beat-up military radio that a National Guard unit left in its wreck, two walkie-talkies and food for three days. Somewhere on the ridges the enemy is listening.',
  );
  log('info', 'Jake: "The code we found with the radio is one ordinary word, VALLEY. I would not trust it. We can make a better one in the radio room."');
  return G;
}
// Fills in what a game saved before captured gear lacks
function fitGame(g) {
  if (!g.map) moveGame(g);
  fitRoles(g);
  g.trucks = g.trucks || [];
  g.camp.gear = g.camp.gear || {};
  for (const k in GEAR) g.camp.gear[k] = g.camp.gear[k] || 0;
  for (const t of g.teams) if (/^LP/.test(t.hunt || '')) t.hunt = null;
  g.tracks = g.tracks || [];
  if (g.en) g.en.alert = g.en.alert || 0;
  if (g.known) fitSupplies(g);
  if (g.keys) fitAir(g);
  if (g.goal) fitGoals(g, true);
  if (g.goal) fitFolk(g);
  if (g.en) fitPace(g);
  if (g.en) fitDrone(g);
  if (g.en) fitJam(g);
  if (g.camp) fitCabin(g);
  if (g.camp && g.stock) fitHands(g);
  if (g.holds && g.known) fitCaptives(g);
  if (g.law && g.towns) fitNamed(g);
  if (g.law && g.towns) fitLiving(g);
  if (g.law && g.towns) fitGroups(g);
  if (g.en) fitConvoy(g);
  delete g.kin; // talks and arguments in the family, which were in the game for a day
}
// Games saved before October 2030 at Flag Pond were played in an invented valley, 8 km across. Everything on that map moves with the
// place it was nearest to, so a camp stays in its hollow and a team at the store stays at the store. The invented towns took the names of the real ones
const RENAMED = {
  HARLOW: 'FLAGPOND',
  PINEFORK: 'RICEBEND',
  CUTLER: 'RICECREEK',
  LAUREL: 'HIGGINS',
  Harlow: 'Flag Pond',
  'Pine Fork': 'Rice Bend',
  Cutler: 'Rice Creek',
  'Laurel Camp': 'Higgins Creek',
};
const OLD_MAP = [
  ['FLAGPOND', 5143, 1150],
  ['RICEBEND', 2988, 6900],
  ['RICECREEK', 3141, 5150],
  ['HIGGINS', 5486, 2900],
  ['BRIDGE', 3809, 4180],
  ['SCHOOL', 5059, 2250],
  ['CLINIC', 3950, 5700],
  ['STORE', 4471, 3300],
  ['GARAGE', 3969, 4950],
  ['HAMSHACK', 3531, 2500],
  ['FARM', 3212, 3750],
  ['ORCHARD', 2645, 5500],
  ['SAWMILL', 4173, 1750],
  ['QUARRY', 4485, 6300],
  ['STATION', 3931, 7300],
  ['CONVOY', 4769, 4700],
  ['TOWER', 1577, 4010],
  ['EASTTOP', 5611, 4360],
  ['LP0', 6408, 2210],
  ['LP1', 2765, 1360],
  ['LP2', 5437, 5610],
  ['LP3', 1498, 5860],
  ['CAMP', 2918, 3180],
];
function moveGame(g) {
  const now = { ...PLACE, CAMP: CAMP0, ...Object.fromEntries(LP_POS.map((p, i) => ['LP' + i, p])) },
    was = { x: g.camp.x, y: g.camp.y },
    done = new Set();
  const to = p => {
    let u = 0,
      v = 0,
      s = 0;
    for (const [id, x, y] of OLD_MAP) {
      const w = 1 / (Math.hypot(p.x - x, p.y - y) + 1) ** 4;
      u += (now[id].x - x) * w;
      v += (now[id].y - y) * w;
      s += w;
    }
    return { x: clamp(p.x + u / s, 100, W - 100), y: clamp(p.y + v / s, 100, W - 100) };
  };
  const camp = to(was),
    walk = (o, name) => {
      if (!o || typeof o !== 'object' || done.has(o)) return;
      done.add(o);
      if (Number.isFinite(o.x) && Number.isFinite(o.y) && o.x > -1000 && !(o.x === 0 && o.y === 0))
        Object.assign(o, Math.hypot(o.x - was.x, o.y - was.y) < 160 ? { x: o.x - was.x + camp.x, y: o.y - was.y + camp.y } : to(o));
      for (const k of Object.keys(o)) {
        if (k === 'path')
          o.path = []; // they find a new way
        else walk(o[k], k);
        if (typeof o[k] === 'string' && name !== 'people')
          o[k] = o[k].replace(/\b(HARLOW|PINEFORK|CUTLER|LAUREL|Harlow|Pine Fork|Cutler|Laurel Camp)\b/g, w => RENAMED[w]);
        if (Object.hasOwn(RENAMED, k)) {
          o[RENAMED[k]] = o[k];
          delete o[k];
        }
      }
    };
  walk(g);
  g.posts.forEach(p => Object.assign(p, { x: LP_POS[p.spot].x, y: LP_POS[p.spot].y }));
  for (const p of g.patrols) delete p.beat;
  g.bearings = [];
  g.en.heat = new Array(100).fill(0);
  g.bheat = new Array(100).fill(0);
  g.map = 2;
  g.moved = true;
  g.log.push({
    t: g.t,
    kind: 'info',
    text: 'This game was saved before the map became Flag Pond, Tennessee. Your camp, people and supplies are the same, on new ground.',
  });
  g.logN++;
}
// The same for a game saved before keys had channels
function fitAir(g) {
  for (const k of g.keys) {
    k.freq = k.freq || newChannel(k.id);
    k.sec = k.sec || 0;
  }
  g.sched = g.sched || [];
  g.safe = g.safe || '';
  g.decoys = g.decoys || [];
  g.camp.decoys = g.camp.decoys || 0;
  g.call = g.call || null;
  (g.ekeys || []).forEach((k, i) => {
    k.p = k.p ?? i;
    k.freq = k.freq || EFREQ[k.p];
  });
}
const CON = Object.fromEntries(CONTACT_DEFS.map(c => [c.id, c]));
function addTeam(id, people, radio = null, at = null) {
  const t = {
    id,
    people,
    radio,
    how: 'careful',
    x: at ? at.x : G.camp.x + rr(-20, 20),
    y: at ? at.y : G.camp.y + rr(-20, 20),
    tasks: [],
    path: [],
    charge: 100,
    carry: { food: 0, batt: 0, parts: 0, meds: 0, ammo: 0 },
    bag: { ham: 0, frs: 0, rep: 0, scanner: 0 },
    policy: 'report',
    station: null,
    stance: 'avoid',
    rally: null,
    hunt: null,
    hide: 0,
    still: 0,
    relay: false,
    key: G.key || 1,
    sched: [...(G.sched || [])],
    safe: G.safe || '',
    obs: [],
    work: 0,
    away: false,
    seen: {},
    grace: 0,
  };
  t.rep = { x: t.x, y: t.y, t: G.t, note: at ? 'On their own' : 'At camp' };
  G.teams.push(t);
  return t;
}

// ---------- Radio ----------
const pw = (kind, p) => (p === 'top' ? RADIO.camp.top : RADIO[kind][p]);
const campAnt = () => (G.camp.mast ? 10 : 4);
const node = {
  camp: () => ({
    id: 'camp',
    x: G.camp.x,
    y: G.camp.y,
    h: campAnt(),
    kinds: ['ham', 'frs'],
    camp: true,
    pw: G.camp.power,
    weak: setWeak(),
    ear: G.camp.set ? RADIO.camp.ear : 0,
    aim: G.camp.ant === 'yagi' ? G.camp.aim : null,
  }),
  team: t => ({
    id: t.id,
    x: t.x,
    y: t.y,
    h: t.still && has(t, 'radio operator') ? 4 : 1.6,
    kinds: t.radio === 'ham' ? ['ham', 'frs'] : ['frs'],
    pw: 'hi',
    // a better antenna on someone's chest works both ways, and for whoever listens
    weak: t.radio ? -wornBest(t, 'gain', 0) : 0,
    gain: t.radio ? wornBest(t, 'gain', 0) : 0,
    relay: t.relay,
    freq: freqOf(t),
  }),
  rep: r => ({ id: 'rep' + r.id, x: r.x, y: r.y, h: 5, kinds: ['ham'], pw: 'hi', relay: true }),
  contact: c => ({ id: c.id, x: c.x, y: c.y, h: 4, kinds: ['ham'], pw: 'hi' }),
  town: o => ({ id: o.id, relay: true, x: PLACE[o.id].x, y: PLACE[o.id].y, h: 4, kinds: ['ham'], pw: 'hi' }),
};
function yagiGain(n, to) {
  if (n.aim == null) return 0;
  const d = Math.abs(((bearing(n, to) - n.aim + 540) % 360) - 180);
  return d < 30 ? 8 : d < 60 ? 1 : -14;
}
const lossMemo = new Map();
function loss(a, ha, b, hb, mhz) {
  const k = [(a.x / 15) | 0, (a.y / 15) | 0, ha, (b.x / 15) | 0, (b.y / 15) | 0, hb, mhz > 300 ? 1 : 0].join();
  let v = lossMemo.get(k);
  if (v === undefined) {
    v = pathLoss(a, ha, b, hb, mhz);
    if (lossMemo.size > 60000) lossMemo.clear();
    lossMemo.set(k, v);
  }
  return v;
}
// freq: the channel, where one of the two is on a key's own channel
function marginOn(a, b, kind, freq = a.freq || b.freq) {
  return (
    pw(kind, a.pw) -
    (a.weak || 0) -
    jamAt(b, kind, freq) -
    loss(a, a.h, b, b.h, RADIO[kind].mhz) -
    RADIO[kind].rx +
    (b.gain || 0) +
    (b.ear || 0) +
    yagiGain(a, b) +
    yagiGain(b, a)
  );
}
function bandFor(a, b, freq) {
  let best = null;
  for (const k of ['ham', 'frs'])
    if (a.kinds.includes(k) && b.kinds.includes(k)) {
      const m = marginOn(a, b, k, freq);
      if (!best || m > best.m) best = { kind: k, m };
    }
  return best;
}
function relays() {
  return [
    ...G.repeaters.filter(r => r.life > 0).map(node.rep),
    ...G.teams.filter(t => t.relay && t.radio === 'ham' && t.charge > 0 && !t.tasks.length).map(node.team),
    ...G.towns.filter(o => o.radio && townHas(o, 'radio operator')).map(node.town),
  ];
}
// Finds a way from a to b, directly or through relays. need = signal margin wanted on every hop, in dB.
function commPath(a, b, need = 3) {
  const all = [a, b, ...relays().filter(r => r.id !== a.id && r.id !== b.id)],
    q = [[a]],
    freq = a.freq || b.freq,
    seen = new Set([a.id]);
  while (q.length) {
    const p = q.shift(),
      u = p[p.length - 1];
    for (const v of all) {
      if (seen.has(v.id)) continue;
      const f = bandFor(u, v, freq),
        g = bandFor(v, u, freq);
      if (!f || !g || Math.min(f.m, g.m) < need) continue;
      if (v === b) return [...p, v];
      if (v.relay) {
        seen.add(v.id);
        q.push([...p, v]);
      }
    }
  }
  return null;
}
// The tent works only while someone you put there is sitting in it
const manned = () => G.camp.operator && campTeams().some(t => t.people.includes(G.camp.operator));
const campRadio = () => !!(G.camp.batt > 0 && G.camp.cond > 0 && !G.camp.move && manned());
const stationed = o => G.teams.filter(t => t.station === o.id && dist(t, PLACE[o.id]) < 250),
  townHas = (o, sk) => stationed(o).some(t => has(t, sk));
// Close enough to the cabin or the camp to be called to, without a radio
const inVoice = p => !G.camp.move && dist(p, G.camp) < RADIO.voice;
// Whoever sits at the radio is inside, and is nobody's to pick until they leave it
const atRadio = t => t.people.length === 1 && t.people[0] === G.camp.operator && isIdle(t);
// Sits someone down at the radio. Out of a group they go by themselves
function manRadio(id) {
  const t = id && G.teams.find(q => q.people.includes(id));
  if (t && t.people.length > 1) split(t, [id]);
  G.camp.operator = id || null;
}
// A way to reach someone at a place: by voice near camp, by their own radio, by a shout from one of ours standing close to them, or from
// someone with a ham handheld to a walkie-talkie. The last one on it is who it is for, so a way of one is somebody within earshot.
// where: the place of everyone else, for the screen, which knows only what was reported
function linkTo(t, at = t, where = u => u) {
  const me = { ...node.team(t), x: at.x, y: at.y };
  if (inVoice(at)) return [me];
  if (!campRadio()) return null;
  const on = t.radio && t.charge > 0,
    p = on && commPath(node.camp(), me);
  if (p) return p;
  const L = G.teams
    .filter(u => u !== t && u.radio && u.charge > 0 && !isIdle(u))
    .map(u => {
      const w = where(u);
      return { u: { ...node.team(u), x: w.x, y: w.y }, ham: u.radio === 'ham', d: dist(w, at) };
    })
    .sort((a, b) => a.d - b.d);
  for (const q of L) {
    if (q.d >= 160 && !(on && q.ham && q.d < RADIO.pass && Math.min(marginOn(q.u, me, 'frs'), marginOn(me, q.u, 'frs')) >= 3)) continue;
    const way = commPath(node.camp(), q.u);
    // they hear it on their own radio and say it again, by voice or over the walkie-talkies
    if (way) return q.d < 160 ? way : [...way.slice(0, -1), { ...q.u, kinds: ['frs'], pass: true }, { ...me, kinds: ['frs'] }];
  }
  return null;
}
const teamPath = t => linkTo(t);
// The same way back: whoever passes it on uses the ham handheld toward camp
const wayBack = path => [...path].reverse().map(n => (n.pass ? { ...n, kinds: ['ham'] } : n));

const applyBook = text =>
  text
    .toUpperCase()
    .split(/\s+/)
    .map(w => G.book[w] || w)
    .join(' ');
const keyOf = id => G.keys.find(k => k.id === id);
const canMorse = t => (t ? has(t, 'radio operator') : manned() && knows(P(G.camp.operator), 'radio operator'));
function airtime(n, method, plain) {
  return Math.max(2, (n / (plain ? TUNE.plainRate : method === 'morse' ? TUNE.morseRate : TUNE.voiceRate)) * 60);
}
const bearingErr = sec => clamp(10 * Math.pow(sec / 5, -0.65), 1.2, 14);

// Puts a message on the air from one or more places and lets the enemy have it.
function transmit(nodes, text, o = {}) {
  if (!nodes.length) return { t: G.t, text, sec: 0, n: 0, heard: 0, voice: true }; // called across the yard: nothing goes on the air
  const key = o.key ? keyOf(o.key) : null,
    plain = lettersOnly(applyBook(text));
  let c,
    pileId = null,
    shown;
  if (key && key.cipher === 'pad') {
    if (G.pads > 0) {
      G.pads--;
      key.page = 'P' + G.pads;
      key.pages = key.pages || {};
      key.pages[key.page] = Array.from({ length: 260 }, () => String.fromCharCode(65 + ri(26))).join('');
    } else key.reused = true;
    c = encipher(plain, 'pad', key.pages[key.page]);
    pileId = key.id + key.page;
  } else {
    c = key ? encipher(plain, key.cipher, key.key) : A2N(plain);
    pileId = key ? String(key.id) : 'plain';
  }
  if (key) {
    const o = G.own[key.id] || (G.own[key.id] = { c: [], p: [] });
    o.c.push(c);
    o.p.push(A2N(plain));
    if (o.c.length > 20) {
      o.c.shift();
      o.p.shift();
    }
  }
  if (key) {
    key.letters += plain.length;
  }
  const method = o.method || G.method,
    sec = airtime(plain.length, method === 'morse' && !(o.morse ?? canMorse()) ? 'voice' : method, !key),
    open = !key || o.open || key.found, // a channel they already watch
    heardBy = new Set(),
    ready = expectNow(); // they are waiting for this call
  shown = N2A(c);
  for (const n of nodes) {
    const kind = o.kind || (n.kinds.includes('ham') ? 'ham' : 'frs'),
      ears = [];
    for (const p of G.posts)
      if (p.down < G.t) {
        const m = pw(kind, n.pw) - (n.weak || 0) - loss(n, n.h, p, LP_ANT, RADIO[kind].mhz) - LP_RX + yagiGain(n, p) - jamAt(p, kind, key && key.freq);
        if (m > 0 && (open || R() < 1 - Math.exp((-sec * (ready ? HOURS.ears : 1)) / ONAIR.search))) {
          ears.push({ p, m });
          heardBy.add(p.id);
        }
      }
    if (ears.length) enemyHears(n, ears, sec, c, plain, text, pileId, key);
    signal(n, kind === 'ham' ? (o.open || !key ? G.camp.freq : key.freq) : 462.56, sec, 'us');
  }
  if (key && !o.open) {
    key.sec += sec;
    if (!key.found && heardBy.size) {
      key.found = true;
      truth(`The enemy found the channel "${key.name}" was sent on, after ${Math.round(key.sec)} seconds of traffic.`);
    }
  }
  if (nodes[0].camp) noteCall(heardBy.size > 0);
  G.sent++;
  bheat(nodes[0], Math.min(12, sec / 4));
  G.lastTx = { t: G.t, text, cipher: shown, sec, n: plain.length, heard: heardBy.size, key: key ? key.name : 'none' };
  if (S.onAir) S.onAir(G.lastTx, nodes);
  return G.lastTx;
}
function signal(n, freq, sec, who, m) {
  G.signals.push({ t: G.t, freq, sec, who, m: m ?? 40 });
  if (G.signals.length > 80) G.signals.shift();
}

// ---------- Enemy ----------
const hc = p => clamp((p.y / 1000) | 0, 0, 9) * 10 + clamp((p.x / 1000) | 0, 0, 9);
const heat = (p, v) => {
    G.en.heat[hc(p)] = Math.min(100, G.en.heat[hc(p)] + v);
  },
  bheat = (p, v) => {
    G.bheat[hc(p)] = Math.min(100, G.bheat[hc(p)] + v);
  };
// What they have collected on one key. If someone who carried it has talked, they can read it from the start
function pileOf(key, id = String(key.id)) {
  return (
    G.en.piles[id] ||
    (G.en.piles[id] = {
      id,
      cipher: key.cipher,
      name: key.name,
      msgs: [],
      real: [],
      text: [],
      at: [],
      n: 0,
      broken: !!key.burned,
      solved: 0,
      use: key.burned ? G.t - 1 : 0,
    })
  );
}
function enemyHears(n, ears, sec, c, plain, text, pileId, key) {
  const best = Math.max(...ears.map(e => e.m)),
    copy = clamp(0.6 + best / 40, 0.6, 1),
    got = c.map(v => (R() < copy ? v : -1));
  if (G.en.lastQ === text + G.t) {
    /* the other end of a relay, already read */
  } else if (pileId === 'plain') G.en.queue.push({ t: G.t + rr(5, 25), text, sent: G.t });
  else {
    const p = pileOf(key, pileId);
    if (n.id !== p.lastFrom || G.t !== p.at[p.at.length - 1]) {
      p.msgs.push(got);
      p.real.push(A2N(plain));
      p.text.push(text);
      p.at.push(G.t);
      p.n += got.filter(v => v >= 0).length;
      p.lastFrom = n.id;
      if (p.broken && G.t > p.use) G.en.queue.push({ t: G.t + rr(5, 20), text, sent: G.t, key: p.name });
    }
  }
  G.en.lastQ = text + G.t;
  enemyLocates(n, ears, sec);
}
function enemyLocates(n, ears, sec) {
  const ready = expectNow(),
    err = bearingErr(sec) * (ready ? HOURS.sharp : 1);
  heat(n, 3 + sec / 10);
  if (ears.length > 1) {
    const d = (dist(n, ears[0].p) + dist(n, ears[1].p)) / 2,
      sd = d * Math.tan((err * Math.PI) / 180) * 0.7,
      f = { x: clamp(n.x + gauss() * sd, 100, W - 100), y: clamp(n.y + gauss() * sd, 100, W - 100), r: sd + 120, t: G.t, who: n.id };
    const old = G.en.fixes.filter(q => dist(q, f) < q.r + f.r && G.t - q.t < 1440);
    if (old.length) {
      const k = old.length;
      f.x = (f.x + old.reduce((s, q) => s + q.x, 0)) / (k + 1);
      f.y = (f.y + old.reduce((s, q) => s + q.y, 0)) / (k + 1);
      f.r = Math.max(200, f.r / Math.sqrt(k + 1));
    }
    G.en.fixes.push(f);
    G.nfix = (G.nfix || 0) + 1;
    truth(`Two posts fixed a transmission from ${n.id === 'camp' ? 'camp' : /^decoy/.test(n.id) ? 'the decoy' : n.id} to within about ${Math.round(f.r)} m.`);
    if (!G.en.fixes.some(q => q.acted && G.t - q.acted < 600 && dist(q, f) < 700) && dispatch(f, f.r, 'search', rr(...(ready ? HOURS.react : TUNE.react))))
      f.acted = G.t;
  } else if (R() < 0.3) {
    const e = ears[0],
      a = ((bearing(e.p, n) + gauss() * err) * Math.PI) / 180,
      d = dist(e.p, n) * rr(0.6, 1.45);
    const g = { x: clamp(e.p.x + Math.sin(a) * d, 150, W - 150), y: clamp(e.p.y - Math.cos(a) * d, 150, W - 150) };
    dispatch(g, 450, 'search', ready ? rr(...HOURS.react) : rr(30, 80));
  }
}
const ORDER = { ambush: 'WAIT HIDDEN AT ', block: 'CLOSE THE ROAD AT ', sweep: 'SEARCH THE HOUSES AT ', search: 'MOVE AND SEARCH ' };
const isFree = p => (p.mode === 'route' || p.mode === 'rest') && !p.order && !p.out && !p.convoy; // the convoy keeps to its road
const inWords = at => {
  const pl = placeNear(at);
  return pl ? pl.id : 'GRID ' + spell(gridRef(at));
};
// Sends the nearest free patrol. reach: how far away it may be
function dispatch(at, r, mode, delay, reach = 1e9) {
  // word of where you will be is worth more than a search that has begun
  const can = q =>
      isFree(q) || (mode === 'ambush' && !q.convoy && !q.out && /^(route|rest|(to)?search)$/.test(q.mode) && (!q.order || q.order.mode === 'search')),
    p = G.patrols.filter(q => can(q) && dist(q, at) < reach).sort((a, b) => dist(a, at) - dist(b, at))[0];
  if (!p) return null;
  // with every post burned, orders have to go by hand
  if (!G.posts.some(q => q.down < G.t)) delay *= ENEMY.deaf;
  delay *= ordersLate();
  p.order = { x: at.x, y: at.y, r, mode, t: G.t + delay };
  enemyTalk(p.id + ' PATROL ' + ORDER[mode] + inWords(at), at, p.id);
  if (mode === 'sweep') deputyTip(`soldiers will search ${locName(at)} in a few hours.`, at);
  if (mode === 'ambush') deputyTip(`soldiers have been told to lie in wait near ${locName(at)}.`, at);
  return p;
}
function enemyTalk(text, at, pid) {
  const live = G.posts.filter(p => p.down < G.t);
  if (!live.length) return;
  const src = pick(live),
    key = enemyKey(),
    k = key.id,
    c = encipher(lettersOnly(text), key.cipher, key.key),
    freq = key.freq,
    sec = (c.length / 80) * 60,
    tx = G.nextId++;
  listeners(src, LP_ANT, ENEMY_TX, 152, sec, 'Enemy ' + freq.toFixed(2), tx);
  const ears = G.teams.filter(t => t.bag.scanner && t.charge > 0).map(t => ({ x: t.x, y: t.y, h: 1.6, t }));
  if (G.camp.scanner && campRadio()) ears.push({ x: G.camp.x, y: G.camp.y, h: campAnt() });
  let bestM = -99,
    e = null;
  for (const q of ears) {
    const m = ENEMY_TX - loss(src, LP_ANT, q, q.h, 152) - RADIO.scanner.rx;
    if (m > bestM) {
      bestM = m;
      e = q;
    }
  }
  if (bestM < 0) return;
  signal(src, freq, sec, 'enemy', bestM);
  if (e.t && !atCamp(e.t) && !teamPath(e.t)) {
    e.t.obs.push({ t: G.t, kind: 'int', c, k, freq, at: { x: at.x, y: at.y }, pid, plain: text });
    return;
  }
  // the tent takes its own bearing, even when someone in the field copied the message better
  if (e.t && G.camp.scanner && campRadio() && ENEMY_TX - loss(src, LP_ANT, G.camp, campAnt(), 152) - RADIO.scanner.rx >= 0)
    addBearing(G.camp, src, sec, 'Enemy ' + freq.toFixed(2), true, tx);
  addIntercept({ t: G.t, c, k, freq, at, pid, plain: text }, e, src, sec, tx);
}
const EFREQ = [151.2, 152.45, 154.1];
// They change codes every three days, and sooner once they suspect you read them
function enemyKey() {
  const p = Math.min(2, Math.floor((day() - 1) / 3));
  return G.ekeys.filter(k => k.p === p).pop();
}
function enemyRekey() {
  const o = enemyKey(),
    n = G.ekeys.filter(k => k.p === o.p).length;
  G.en.rekey = 0;
  G.en.acted = 0;
  G.ekeys.push({
    id: G.ekeys.length,
    p: o.p,
    freq: +(EFREQ[o.p] + 0.15 * n).toFixed(2),
    cipher: 'keyword',
    key: Array.from({ length: Math.min(9, 5 + n) }, () => String.fromCharCode(65 + ri(26))).join(''),
    known: false,
    after: o.id,
  });
  truth('The enemy changed its code, because you had acted on what you read too often.');
}
// Soldiers were hurt where only their own radio had said they would be
function actedOn(p) {
  const w = (G.known.plans || []).find(q => q.pid === p.id && !q.used && G.t - q.t < 360);
  if (!w || G.en.rekey || w.k !== enemyKey().id) return;
  w.used = true;
  G.en.acted = (G.en.acted || 0) + 1;
  if (G.en.acted >= ONAIR.acted) G.en.rekey = G.t + rr(...ONAIR.rekey);
}
// People told to listen write down where a signal came from, and tell you when they are done
function listeners(src, h, dbm, mhz, sec, label, tx) {
  for (const t of G.teams) {
    if (!t.listen || !(t.bag.scanner || t.radio === 'ham') || t.charge <= 0) continue;
    if (dbm - loss(src, h, t, 1.6, mhz) - RADIO.ham.rx < 0) continue;
    t.ears = t.ears || [];
    t.ears.push(makeBearing(t, src, sec, label, ONAIR.earErr, tx));
  }
}

function addIntercept(o, e, src, sec, tx) {
  const it = { id: G.nextId++, t: o.t, c: o.c, k: o.k, freq: o.freq, at: { x: o.at.x, y: o.at.y }, pid: o.pid, plain: o.plain, out: null };
  G.intercepts.push(it);
  if (G.intercepts.length > 60) G.intercepts.shift();
  if (e && src) addBearing(e, src, sec, 'Enemy ' + o.freq.toFixed(2), !e.t, tx);
  const k = G.ekeys[o.k];
  if (k.after != null && G.ekeys[k.after].known && !k.told) {
    k.told = true;
    log('warn', `Their traffic has moved to ${o.freq.toFixed(2)} and the old key does not open it. They must have guessed that we were reading them.`);
  }
  if (k.known) reveal(it);
  else log('radio', `Scanner: coded traffic on ${o.freq.toFixed(2)}, ${o.c.length} letters. Saved to the intercept pile.`);
}
function reveal(it) {
  const k = G.ekeys[it.k];
  it.out = it.plain;
  if (G.t - it.t < 4320 && (hoursRead(it) || namedRead(it))) return;
  const who = /^CAP-(.*)/.exec(it.pid || '');
  if (who && P(who[1]).cap) knowTaken(P(who[1]), siteOf(P(who[1]).cap.site));
  if (G.t - it.t < 360) {
    G.known.plans = G.known.plans.filter(p => p.pid !== it.pid);
    G.known.plans.push({ x: it.at.x, y: it.at.y, t: it.t, pid: it.pid, text: it.out, k: it.k });
    log('good', `Read enemy traffic: ${it.out}`, it.at);
  }
}
function makeBearing(from, src, sec, label, k, tx) {
  const sd = k * bearingErr(sec);
  return { id: G.nextId++, t: G.t, x: from.x, y: from.y, deg: (bearing(from, src) + gauss() * sd + 360) % 360, err: sd * 1.5, label, tx };
}
function addBearing(from, src, sec, label, camp, tx) {
  G.bearings.push(makeBearing(from, src, sec, label, camp && G.camp.ant === 'yagi' ? 0.5 : 1, tx));
  while (G.bearings.length > 60) G.bearings.shift();
}
// Where two bearings on the same transmission meet. r is how far off that could be. Crossings of the same voice or channel that agree are drawn together
function crossings() {
  const B = G.bearings,
    L = [];
  for (let i = 0; i < B.length; i++)
    for (let j = i + 1; j < B.length; j++) {
      const a = B[i],
        b = B[j];
      if (!a.tx || a.tx !== b.tx || dist(a, b) < 300) continue;
      const A = (a.deg * Math.PI) / 180,
        C = (b.deg * Math.PI) / 180,
        s = Math.sin(C - A);
      if (Math.abs(s) < Math.sin((ONAIR.cross * Math.PI) / 180)) continue;
      const dx = b.x - a.x,
        dy = b.y - a.y,
        u = (dx * -Math.cos(C) - dy * Math.sin(C)) / s,
        v = (dx * -Math.cos(A) - dy * Math.sin(A)) / s,
        q = { x: a.x + Math.sin(A) * u, y: a.y - Math.cos(A) * u };
      if (u < 0 || v < 0 || !inMap(q)) continue;
      const r = (Math.max(u * Math.tan((a.err * Math.PI) / 180), v * Math.tan((b.err * Math.PI) / 180)) * 0.8) / Math.abs(s);
      if (r < 2200) L.push({ ...q, r: Math.max(120, r), label: a.label, t: a.t, n: 1 });
    }
  const out = [];
  for (const c of L.sort((a, b) => a.r - b.r)) {
    const o = out.find(q => q.label === c.label && dist(q, c) < q.r0 + c.r);
    if (!o) {
      out.push({ ...c, r0: c.r, w: 1 / c.r ** 2 });
      continue;
    }
    const w = 1 / c.r ** 2;
    o.x = (o.x * o.w + c.x * w) / (o.w + w);
    o.y = (o.y * o.w + c.y * w) / (o.w + w);
    o.w += w;
    o.n++;
    o.t = Math.max(o.t, c.t);
    o.r = Math.max(100, 1 / Math.sqrt(o.w));
  }
  return out;
}
// What sending something would cost, from what your people know. They only count posts they have found
function risk(text, o = {}) {
  const key = o.key ? keyOf(o.key) : null,
    n = lettersOnly(applyBook(text)).length,
    method = o.method || G.method,
    from = o.from || node.camp(),
    kind = o.kind || 'ham',
    posts = G.known.posts.filter(p => !(G.known.down && G.t - G.known.down[p.id] < ONAIR.downFor)),
    ears = posts.filter(p => pw(kind, from.pw) - (from.weak || 0) - loss(from, from.h, p, LP_ANT, RADIO[kind].mhz) - LP_RX + yagiGain(from, p) > 0).length;
  return { n, sec: airtime(n, method === 'morse' && !canMorse() ? 'voice' : method, !key), ears, found: G.known.posts.length };
}
const riskWords = r =>
  `${Math.round(r.sec)} s on the air. ` +
  (r.ears > 1
    ? 'Both posts we know of are in range, enough to find us'
    : r.ears
      ? 'One post we know of is in range'
      : r.found > 1
        ? 'Out of range of both posts, or they are burned'
        : r.found
          ? 'Out of range of the one post we have found'
          : 'We have not found their posts yet');

// The enemy reads a message: it looks for a place it knows or a grid reference, exactly as sent.
function findPlace(text) {
  const w = applyBook(text).split(' ');
  for (const x of w) if (PLACE[x]) return { ...PLACE[x], word: x };
  const i = w.indexOf('GRID');
  if (i >= 0) {
    const d = w.slice(i + 1, i + 5).map(v => DIGITS.indexOf(v));
    if (d.length === 4 && d.every(v => v >= 0)) return { x: (d[0] * 10 + d[1]) * 100 + 50, y: (d[2] * 10 + d[3]) * 100 + 50 };
  }
  const cw = Object.entries(G.book).find(([k, v]) => PLACE[k] && w.includes(v));
  if (cw) {
    G.en.words = G.en.words || {};
    const n = (G.en.words[cw[1]] = (G.en.words[cw[1]] || 0) + 1);
    if (n > 4) return { ...PLACE[cw[0]], word: cw[1] };
  }
  return null;
}
function enemyRead(m) {
  const at = findPlace(m.text);
  G.en.reads++;
  if (!at || G.t - m.sent > 480) return;
  const camp = /\bCAMP\b/.test(m.text) && !/RETURN/.test(m.text);
  if (camp) {
    dispatch(at, 200, 'search', rr(10, 30));
    return;
  }
  const p = dispatch(at, 120, 'ambush', rr(2, 12));
  if (p) {
    p.readKey = m.key || 'plain speech';
    truth(`${p.id} patrol went to ${at.name || 'grid ' + gridRef(at)} because it read "${m.text}" (${m.key ? 'key: ' + m.key : 'sent in the clear'}).`);
  }
}
function enemySolve() {
  for (const p of Object.values(G.en.piles)) {
    if (p.broken || p.busy || p.n < 12 || p.n < p.solved * 1.15) continue;
    p.busy = true;
    p.solved = p.n;
    const msgs = p.msgs.slice(-14),
      real = p.real.slice(-14);
    S.solve(msgs, p.cipher, r => {
      p.busy = false;
      if (!G || G.en.piles[p.id] !== p) return;
      let ok = 0,
        n = 0;
      r.text.forEach((m, i) =>
        m.forEach((v, j) => {
          if (v >= 0) {
            n++;
            ok += v === real[i][j];
          }
        }),
      );
      if (n && ok / n >= 0.9) crack(p, `after collecting ${p.n} letters`);
    });
  }
}
function crack(p, how, quick) {
  if (p.broken) return;
  p.broken = true;
  p.use = G.t + (quick ? 10 : rr(...TUNE.breakDelay));
  truth(`The enemy broke "${p.name}" ${how}.`);
  p.text.forEach((text, i) => {
    if (G.t - p.at[i] < 300) G.en.queue.push({ t: p.use, text, sent: p.at[i], key: p.name });
  });
}

function enemyStep(dt) {
  const E = G.en;
  for (const p of G.posts) freshGuards(p, ENEMY.squad[1]);
  if (G.trucks.length)
    G.trucks = G.trucks.filter(q => {
      if (q.owner || q.ours) return true;
      if (!q.until) q.until = G.t + TRUCK.stay;
      return G.t < q.until;
    });
  for (let i = 0; i < E.heat.length; i++) {
    E.heat[i] = Math.max(0, E.heat[i] - dt * 0.012);
    G.bheat[i] = Math.max(0, G.bheat[i] - dt * 0.012);
  }
  if (G.t > E.nextSolve) {
    E.nextSolve = G.t + TUNE.solveEvery;
    enemySolve();
  }
  for (let i = E.queue.length - 1; i >= 0; i--) if (E.queue[i].t <= G.t) enemyRead(E.queue.splice(i, 1)[0]);
  if (G.t > E.nextTalk) {
    E.nextTalk = G.t + rr(200, 420);
    const p = pick(G.patrols.filter(q => !q.out).concat(G.patrols.every(q => q.out) ? G.patrols : [])),
      at = p.path.length ? p.path[p.path.length - 1] : p,
      pl = placeNear(at, 600);
    enemyTalk(`${p.id} PATROL ${pl ? 'PASSING ' + pl.id : 'AT GRID ' + spell(gridRef(at))} NOTHING SEEN`, at, p.id);
  }
  if (E.rekey && G.t > E.rekey) enemyRekey();
  decoyStep(dt);
  layTracks();
  alertStep(dt);
  for (const p of G.patrols) patrolStep(p, dt);
  droneStep(dt);
  raidStep(dt);
}
// ---------- How the enemy thinks. The numbers are in ENEMY in data.js ----------
// Alert is how worried they are across the whole valley. It climbs when you are seen or hurt them, and quiet days bring it down.
// Nobody on your side is told the number: it shows in what patrols are seen doing.
const compass = (a, b) =>
  ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round(((bearing(a, b) + 360) % 360) / 45) % 8];
const alertUp = v => (G.en.alert = Math.min(100, G.en.alert + v)),
  isBusy = p => ['hunt', 'raid', 'gather', 'report', 'refit'].includes(p.mode) || !!p.hunt;
function alertStep(dt) {
  const E = G.en;
  E.alert = Math.max(0, (E.alert || 0) - (dt * ENEMY.calm * calmUnder()) / 1440);
  for (const p of G.patrols) if (p.dog && G.t > p.dog) p.dog = 0;
  if (E.alert > ENEMY.dogs && !G.patrols.some(p => p.dog)) {
    const p = G.patrols.find(isFree);
    if (p) {
      p.dog = G.t + ENEMY.dogStay;
      truth(`${p.id} patrol was given a tracking dog.`);
    }
  }
}
function countLosses(p) {
  if (p.had == null) p.had = p.n;
  if (p.n < p.had) {
    owe(p, p.had - p.n);
    alertUp((p.had - p.n) * ENEMY.up.kill);
    actedOn(p);
  }
  p.had = p.n;
  if (p.n < ENEMY.weak && isFree(p)) {
    // too few to go on: back to the truck stop at the gap, where replacements come in from Asheville
    p.mode = 'refit';
    goPatrol(p, PLACE.TRUCKSTOP);
  }
}
// A patrol that is wiped out misses its next call. The others go to see why, and somebody pays for it.
function patrolLost(p, at) {
  namedPatrolLost(p);
  actedOn(p);
  alertUp(ENEMY.up.lost);
  p.out = G.t + ENEMY.fresh;
  p.owed = p.parked = p.leg = null;
  p.ride = p.afoot = false;
  p.x = p.y = -9000; // nobody to meet until the new ones come
  p.path = [];
  p.order = p.hunt = p.readKey = p.spot = null;
  p.dog = 0;
  delete p.roles; // the new ones are other people
  delete p.special;
  p.mode = 'rest';
  dispatch(at, 500, 'search', rr(...ENEMY.missed));
  reprisal(at, `${p.id} patrol was lost`);
}
// Each patrol walks the same round of places in the same order, so watching pays. A worried enemy sometimes turns it about.
// One patrol walks the whole valley, so the order has to make a short way round
function shortRound(L) {
  const n = L.length;
  for (let better = true; better;) {
    better = false;
    for (let i = 0; i < n - 1; i++)
      for (let j = i + 2; j < n; j++) {
        const [a, b, c, d] = [L[i], L[i + 1], L[j], L[(j + 1) % n]];
        if (a !== d && dist(a, c) + dist(b, d) < dist(a, b) + dist(c, d) - 1) {
          L = [...L.slice(0, i + 1), ...L.slice(i + 1, j + 1).reverse(), ...L.slice(j + 1)];
          better = true;
        }
      }
  }
  return L;
}
function roundOf(p) {
  if (!p.beat) {
    p.beat = shortRound([...PLACES.filter(q => !offRound(q)), ...G.posts].map(q => ({ x: q.x, y: q.y })));
    p.at = ri(p.beat.length);
  }
  return p.beat;
}
function nextStop(p) {
  const b = roundOf(p);
  if (G.en.alert > ENEMY.block0 && R() < 0.08) b.reverse();
  // now and then they climb a hill, looking for whoever is relaying messages
  if (R() < ENEMY.climb) return pick(PLACES.filter(q => q.kind === 'peak'));
  p.at = (p.at + 1) % b.length;
  return b[p.at];
}
// Hours between visits to this place by a patrol on its round, or 0
function roundAt(k) {
  for (const p of G.patrols) {
    if (p.convoy) continue;
    const b = roundOf(p);
    if (!b.some(q => dist(q, k) < 300)) continue;
    const m = b.reduce((s, q, i) => s + (dist(q, b[(i + 1) % b.length]) * 1.2) / (TUNE.walk * 0.8) + (ENEMY.rest[0] + ENEMY.rest[1]) / 2, 0);
    return Math.max(2, Math.round(m / 60));
  }
  return 0;
}
// They search outward from where you were, first the way you were going
function searchLeg(g) {
  const k = (g.leg = (g.leg || 0) + 1),
    out = g.run ? ENEMY.spread : 1,
    r = g.r * Math.min(out, 0.35 + k * 0.13),
    a = g.run && k % 3 ? g.a + (k % 3 === 1 ? 0.5 : -0.5) * R() * 1.6 : (g.a || 0) + k * 2.4;
  return { x: clamp(g.x + Math.cos(a) * r, 80, W - 80), y: clamp(g.y + Math.sin(a) * r, 80, W - 80) };
}
// Called once at the start of each hunt, on the map or on foot
function seenBy(p, t) {
  const E = G.en;
  alertUp(ENEMY.up.seen);
  p.from = { x: t.x, y: t.y };
  E.spots = (E.spots || []).filter(q => G.t - q.t < ENEMY.recall);
  const s = E.spots.find(q => dist(q, t) < 600);
  if (s) {
    s.n++;
    s.t = G.t;
  } else E.spots.push({ x: t.x, y: t.y, n: 1, t: G.t });
  if (E.alert < ENEMY.block0) return;
  // another patrol closes the road ahead of them: the nearest bridge, or the road on the far side
  const d = dist(p, t) || 1,
    ahead = { x: clamp(t.x + ((t.x - p.x) / d) * 1100, 80, W - 80), y: clamp(t.y + ((t.y - p.y) / d) * 1100, 80, W - 80) },
    br = BRIDGES.filter(b => dist(b, t) < 2200 && dist(b, t) < dist(b, p)).sort((a, b) => dist(a, t) - dist(b, t))[0],
    at = br || roadNear(ahead, 700);
  if (at) dispatch(at, 80, 'block', rr(4, 14), ENEMY.blockReach);
}
// A place where your people have been seen more than once is worth lying in wait at
function waitForYou(p) {
  const s = (G.en.spots || []).find(q => q.n > 1 && G.t - q.t < ENEMY.recall && dist(q, G.camp) > 500);
  if (!s || R() > ENEMY.wait || G.patrols.some(q => /ambush/.test(q.mode))) return false;
  p.mode = 'toambush';
  p.goal = { x: s.x, y: s.y, r: 100 };
  goPatrol(p, s);
  truth(`${p.id} patrol lay in wait near ${locName(s)}, because your people had been seen there ${s.n} times.`);
  s.n = 0;
  return true;
}

// ---- Tracks: anyone on foot leaves them, and water and pavement hide them ----
function layTracks() {
  const T = G.tracks,
    drop = (id, q, n, f) => {
      const L = (G.tlast = G.tlast || {}),
        o = L[id];
      if (o && dist(o, q) < ENEMY.step) return;
      const wet = wetAt(q.x, q.y);
      if (!wet)
        T.push({
          id,
          x: Math.round(q.x),
          y: Math.round(q.y),
          t: Math.round(G.t),
          s: +(f * (ROAD[pIdx(q.x, q.y)] ? 0.3 : 1) * (0.7 + n * 0.15)).toFixed(2),
          cut: o && o.wet ? 1 : 0,
        });
      L[id] = { x: q.x, y: q.y, wet };
    };
  for (const t of G.teams) {
    if (t.truck || t.station) continue;
    // people are careful close to home
    if (dist(t, G.camp) < ENEMY.tidy) {
      if (G.tlast) delete G.tlast[t.id];
      continue;
    }
    drop(t.id, t, t.people.length, (t.gait === 'hidden' ? 0.4 : t.gait === 'fast' || t.hunt ? 1.4 : 1) * (sweeping(t) ? PACE.sweep.left : 1) * printsLeft(t));
  }
  if (G.camp.move && G.t > G.camp.move.pack) drop('CAMP', G.camp, 8, 1);
  while (T.length && G.t - T[0].t > ENEMY.fade * 1.7) T.shift();
}
const lasts = p => ENEMY.fade * (p.dog || snowAt(p) > 0.4 ? 1.7 : 1); // prints in snow can be read as long as a dog can smell them
function freshTrack(p, r, ok = () => true) {
  let b = null;
  for (const k of G.tracks) if (G.t - k.t < lasts(p) && near(k, p, r) && ok(k) && (!b || k.t > b.t)) b = k;
  return b;
}
function startTrack(p, k) {
  p.mode = 'track';
  p.tk = { id: k.id, t: k.t, n: 0 };
  p.path = [{ x: k.x, y: k.y }];
  p.order = null;
}
function findTracks(p, dt) {
  if (!['route', 'tosearch', 'search', 'toblock'].includes(p.mode) || G.t < (p.tkNext || 0) || (p.mode === 'tosearch' && p.goal.phone)) return;
  const k = freshTrack(p, p.dog ? ENEMY.nose : ENEMY.eye);
  if (!k) return;
  const ch = ENEMY.notice * k.s * (1 - (G.t - k.t) / lasts(p)) * (p.dog ? 3 : isNight() ? 0.35 : 1) * (p.mode === 'route' ? 1 : 2);
  if (R() < ch * dt) startTrack(p, k);
}
// At one mark, looking for the next. They follow the way the feet point
function followTracks(p) {
  const f = p.tk,
    k = G.tracks.find(q => q.id === f.id && q.t > f.t),
    lost =
      k &&
      R() < ((k.cut ? ENEMY.water : ENEMY.slip * (1 + (2 * (G.t - k.t)) / lasts(p))) * (p.dog ? 0.5 : isNight() ? 1.8 : 1)) / (k.cut ? 1 : Math.max(0.4, k.s));
  if (k && !lost && G.t - k.t < lasts(p)) {
    f.t = k.t;
    f.n++;
    p.path = [{ x: k.x, y: k.y }];
    return;
  }
  if (f.n > 7)
    truth(
      `${p.id} patrol followed ${f.id === 'CAMP' ? 'the tracks of the moving camp' : f.id + "'s tracks"} for ${((f.n * ENEMY.step) / 1000).toFixed(1)} km${lost && k.cut ? ', and lost them at the water' : ''}.`,
    );
  p.tkNext = G.t + ENEMY.again;
  p.mode = 'search';
  p.goal = { x: p.x, y: p.y, r: 260, leg: 0, a: R() * 6.28 };
  p.until = G.t + rr(50, 110);
}

// ---- Raids: a patrol has to carry the news in, then they gather out of sight and come together ----
function reportCamp(p) {
  G.en.camp = p.spot;
  G.en.raid = G.t + rr(...TUNE.raidDelay) * ENEMY.plan * (1 - G.en.alert / 250);
  p.spot = null;
  p.mode = 'rest';
  p.until = G.t + 60;
  truth(`${p.id} patrol reported where the camp was, and the enemy began to plan a raid.`);
}
function raidStep(dt) {
  const E = G.en;
  if (raidOn()) return;
  if (!E.camp) {
    E.asm = null;
    return;
  }
  if (!E.raid) E.raid = G.t + rr(...TUNE.raidDelay);
  if (G.t < E.raid || G.patrols.some(p => p.mode === 'raid')) return;
  const all = E.big || E.alert > ENEMY.allOut;
  if (!E.asm) {
    const near_ = G.patrols.filter(p => !p.out && !isBusy(p) && (all || !p.convoy)).sort((a, b) => dist(a, E.camp) - dist(b, E.camp)),
      L = E.big ? forceOf(near_) : near_;
    if (!L.length) {
      E.raid = G.t + 120;
      return;
    }
    let b = null,
      bs = 1e9;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283,
        q = { x: E.camp.x + Math.cos(a) * ENEMY.gather, y: E.camp.y + Math.sin(a) * ENEMY.gather };
      if (!inMap(q) || wetAt(q.x, q.y)) continue;
      const s = dist(q, L[0]) - woodAt(q.x, q.y) * 900;
      if (s < bs) {
        bs = s;
        b = q;
      }
    }
    E.asm = { ...b, by: G.t + 300, go: 0 };
    for (const p of L) {
      getDown(p);
      p.mode = 'gather';
      p.order = null;
      p.readKey = null;
      goPatrol(p, b);
    }
    enemyTalk('ALL PATROLS ASSEMBLE AT ' + inWords(b), b, L[0].id);
    truth(`${L.map(p => p.id).join(' and ')} began to gather near ${locName(b)} to raid the camp.`);
    deputyTip('the patrols are gathering. They know where your camp is.', G.camp);
    return;
  }
  const M = G.patrols.filter(p => p.mode === 'gather'),
    here = M.filter(p => !p.path.length);
  if (!M.length) {
    // you broke it up before it started
    E.asm = null;
    E.raid = G.t + rr(300, 600);
    return;
  }
  if (!here.length || (here.length < M.length && G.t < E.asm.by)) return;
  if (!E.asm.go) E.asm.go = G.t + rr(...ENEMY.hold);
  if (
    !E.asm.warned &&
    campPeople().length &&
    dist(E.asm, G.camp) < 1500 &&
    R() < dt * ENEMY.lookout * (campHas('scout') ? 2 : 1) * (cabinHas('lookout') ? CABIN.lookout.warn : 1) * (isNight() ? 0.5 : 1) * clearAir(G.camp, E.asm)
  ) {
    E.asm.warned = true;
    const n = here.reduce((s, p) => s + p.n, 0);
    for (const p of here) G.known.enemy[p.id] = { x: p.x, y: p.y, n: p.n, t: G.t, src: 'camp', doing: ', gathering' };
    log(
      'bad',
      `Our lookout sees about ${n} soldiers gathering in the trees to the ${compass(G.camp, E.asm)}. They are coming for the camp. Break it up, fight, or get out now.`,
      E.asm,
    );
  }
  if (G.t < E.asm.go) return;
  G.raid = null;
  E.big = false;
  for (const p of here) {
    p.mode = 'raid';
    p.path = findPath(p, E.camp, 'foe');
    p.goal = { ...E.camp };
  }
  for (const p of M)
    if (p.mode === 'gather') {
      p.mode = 'rest';
      p.path = [];
      p.until = G.t + 30;
    }
  E.asm = null;
}

// ---- Reprisals: hurting them near a town costs the town ----
function reprisal(at, why) {
  const E = G.en,
    o = G.towns.map(q => ({ q, d: dist(PLACE[q.id], at) })).sort((a, b) => a.d - b.d)[0];
  if (o.d > ENEMY.blame || G.t < (E.nextSweep || 0)) return;
  if (dispatch(PLACE[o.q.id], 150, 'sweep', rr(...ENEMY.sweepAfter))) {
    E.nextSweep = G.t + 2880;
    truth(`Soldiers went to search ${PLACE[o.q.id].name} because ${why} close by.`);
  }
}
function sweepTown(p) {
  p.mode = 'sweep';
  p.until = G.t + rr(...ENEMY.sweep);
  const o = G.towns.find(q => dist(PLACE[q.id], p) < 400);
  if (!o) return;
  o.trust = Math.max(0, o.trust - ENEMY.sweepTrust);
  o.pool = Math.max(0, o.pool - 1);
  const text = `Soldiers are going house to house in ${PLACE[o.id].name}, looking for whoever hit them. People here are afraid, and some blame us.`,
    in_ = stationed(o);
  for (const t of in_) {
    observe(t, { kind: 'enemy', id: p.id, x: p.x, y: p.y, n: p.n, doing: DOING.sweep, tone: 'bad', say: 'SOLDIERS SEARCHING', text });
    observe(t, townNews(o));
    tryReport(t);
  }
  if (!in_.length && o.ally && !o.wronged && o.radio && campRadio() && commPath(node.town(o), node.camp(), 0))
    log('bad', `${PLACE[o.id].name} on the radio: ${text}`, p);
}
// What your people can tell from looking at a patrol
const DOING = {
  ambush: ', lying in wait',
  search: ', searching the ground',
  track: ', following tracks',
  block: ', stopping everyone on the road',
  gather: ', gathering for something',
  report: ', in a hurry',
  sweep: ', searching houses',
  refit: ', battered and heading for the truck stop',
};
const doing = p => (p.ride ? `, driving in ${CONVOY.trucks} trucks` : (p.dog ? ' with a dog' : '') + (DOING[p.mode] || ''));
function goPatrol(p, at) {
  p.path = findPath(p, at, 'foe');
}
function patrolStep(p, dt) {
  if (p.fight) return; // fight.js has them
  if (p.mode === 'raid' && raidNear(p)) return;
  if (p.out) {
    if (G.t < p.out) return;
    p.out = 0;
    p.x = PLACE.TRUCKSTOP.x;
    p.y = PLACE.TRUCKSTOP.y;
    p.mode = 'rest';
    p.until = G.t;
    p.had = p.n;
  }
  countLosses(p);
  sendBack(p);
  const more = freshMen(p);
  if (more) p.had = p.n = Math.max(p.n, Math.min(ENEMY.squad[1], p.n + more));
  if (p.convoy && !p.order && convoyStep(p, dt)) return;
  if (p.order && G.t >= p.order.t && isBusy(p)) p.order = null;
  if (p.order && G.t >= p.order.t) {
    const o = p.order;
    p.order = null;
    p.mode = 'to' + o.mode;
    p.goal = { ...o, leg: 0, a: R() * 6.28 };
    goPatrol(p, o);
  }
  const night = isNight();
  let sp = TUNE.walk * (p.mode === 'hunt' ? 1.04 : p.mode === 'track' ? 0.85 : p.mode === 'route' ? (night && G.en.alert < ENEMY.dogs ? 0.6 : 0.9) : 1.05);
  sp *= slog(p);
  if (p.raid && raidOn()) sp *= RAID.rush;
  if (p.mode === 'tosearch' && p.goal.rush) sp *= p.goal.rush;
  if (p.mode === 'hunt') {
    const t = teamOf(p.hunt);
    if (!t) {
      p.mode = 'route';
      p.hunt = null;
    } else {
      if (p.cut !== t.id) {
        p.cut = t.id;
        seenBy(p, t);
      }
      const d = dist(p, t),
        see = d < visR(p, t) * 1.4 && canSee(p, t);
      if (see) {
        p.lastK = { x: t.x, y: t.y, t: G.t };
        t.trail = G.t;
      } else {
        if (R() < loseChance(p, t) * dt) {
          endHunt(p, t, true);
          return;
        }
        // they guess which way you went, unless you have stopped: then only a dog can tell
        if (R() < 0.5 * dt && (t.hide <= G.t || p.dog)) p.lastK = guessAt(p, t);
      }
      if (G.t > (p.re || 0)) {
        p.re = G.t + 4;
        p.path = d < 160 && see ? [{ x: t.x, y: t.y }] : findPath(p, p.lastK, 'foe');
      }
      if (d < 38 && t.grace < G.t && !t.drive) {
        clash(p, t, false);
        return;
      }
    }
  }
  let left = p.pause > G.t ? 0 : sp * dt; // on foot, they stop when they half notice someone
  while (left > 0 && p.path.length) {
    const q = p.path[0],
      d = dist(p, q),
      v = left * speedAt(p, q);
    if (v >= d) {
      p.x = q.x;
      p.y = q.y;
      p.path.shift();
      left -= d / Math.max(0.05, v / left);
    } else {
      p.x += ((q.x - p.x) / d) * v;
      p.y += ((q.y - p.y) / d) * v;
      left = 0;
    }
  }
  if (!p.path.length) {
    if (p.mode === 'route') {
      p.mode = 'rest';
      p.until = G.t + rr(...ENEMY.rest) * (1 - G.en.alert / 200);
    } else if (p.mode === 'rest' && G.t > p.until) {
      p.mode = 'route';
      const hot = pick(
        G.en.heat
          .map((h, i) => [h, i])
          .sort((a, b) => b[0] - a[0])
          .slice(0, 4),
      );
      if (waitForYou(p)) return;
      let at = nextStop(p);
      if (hot[0] > 14 && R() < 0.3) at = { x: ((hot[1] % 10) + R()) * 1000, y: (((hot[1] / 10) | 0) + R()) * 1000 };
      goPatrol(p, { x: clamp(at.x + rr(-120, 120), 80, W - 80), y: clamp(at.y + rr(-120, 120), 80, W - 80) });
    } else if (p.mode === 'toambush') {
      p.mode = 'ambush';
      p.until = G.t + rr(240, 420);
    } else if (p.mode === 'tosearch') {
      p.mode = 'search';
      p.until = G.t + rr(100, 170) + G.en.heat[hc(p)] + G.en.alert;
    } else if (p.mode === 'search') goPatrol(p, searchLeg(p.goal));
    else if (p.mode === 'toblock') {
      p.mode = 'block';
      p.until = G.t + rr(...ENEMY.block);
    } else if (p.mode === 'tosweep') sweepTown(p);
    else if (p.mode === 'track') followTracks(p);
    else if (p.mode === 'report') reportCamp(p);
    else if (p.mode === 'refit') {
      // they wait here for the new ones
      if (p.n >= ENEMY.weak) {
        p.mode = 'rest';
        p.until = G.t + 60;
      }
    } else if (p.mode === 'raid') {
      if (!raidOn()) raidArrives(p);
      return;
    }
  }
  if (['search', 'ambush', 'block', 'sweep'].includes(p.mode) && G.t > p.until) {
    p.mode = 'rest';
    p.until = G.t + 20;
    p.path = [];
    p.readKey = null;
  }
  findTracks(p, dt);
  if (
    !G.camp.move &&
    !raidOn() &&
    !isBusy(p) &&
    !G.en.camp &&
    !G.patrols.some(q => q.mode === 'report') &&
    near(p, G.camp, TUNE.campSee * campGlow() * clearAir(p, G.camp)) &&
    R() < dt * (p.mode === 'search' ? 0.011 : 0.006) * (night ? 0.7 : 1)
  ) {
    const to = [...G.posts.filter(q => q.down < G.t), PLACE.BRIDGE].sort((a, b) => dist(a, p) - dist(b, p))[0];
    p.mode = 'report';
    p.order = null;
    p.spot = { x: G.camp.x, y: G.camp.y };
    goPatrol(p, to);
    if (campPeople().length && R() < (cabinHas('lookout') ? 1 : 0.8)) {
      log(
        'bad',
        `An enemy patrol came close to camp and turned back in a hurry, heading ${compass(p, to)}. Assume they saw it. Stop them before they can report, move the camp, or be ready to lose it.`,
        G.camp,
      );
      G.known.enemy[p.id] = { x: p.x, y: p.y, n: p.n, t: G.t, src: 'camp', doing: ', hurrying off to report' };
    }
  }
  for (let i = G.repeaters.length - 1; i >= 0; i--)
    if (near(p, G.repeaters[i], 70) && R() < dt * GOALS.smash) {
      truth('A patrol found and smashed a repeater.');
      G.repeaters.splice(i, 1);
    }
}
function raidArrives(p) {
  const E = G.en,
    all = G.patrols.filter(q => q.mode === 'raid' && dist(q, p) < 700),
    end = (q, m) => {
      q.mode = 'rest';
      q.path = [];
      q.until = G.t + m;
      q.raid = false;
    };
  if (G.raid && G.raid.state === 'auto') G.raid = null;
  if (dist(G.camp, p) < RAID.same) {
    const us = strength(campTeams().flatMap(t => alive(t))) * 1.3 * cabinStrength(),
      foe = all.reduce((s, q) => s + q.n, 0) * 0.8;
    if (us < foe * (0.8 + R() * 0.6)) {
      if (cabinSlip(foe, us)) {
        E.camp = null;
        E.raid = 0;
        for (const q of G.patrols) if (q.mode === 'raid') end(q, 90);
        return;
      }
      lose('camp', campPeople().length ? 'The enemy found the camp and took it, and the radio with it.' : 'The enemy walked into an empty camp and burned it.');
      return;
    }
    for (const t of campTeams()) casualties(t, (foe / (foe + us)) * 0.6, true);
    for (const q of all) q.n = Math.max(2, q.n - 2 - ri(3));
    for (const q of G.patrols) if (q.mode === 'raid') end(q, 120);
    E.raid = G.t + rr(...RAID.again) * (atCabin() ? CABIN.again : 1);
    E.camp = { x: G.camp.x, y: G.camp.y };
    log('bad', 'A raid on the camp was beaten off. They know where you are and will be back within the day. Move the camp.', G.camp);
    return;
  }
  E.camp = null;
  E.raid = 0;
  for (const q of G.patrols) if (q.mode === 'raid') end(q, 60);
  // whoever left did not leave long ago
  const c = freshTrack(p, 450, k => k.id === 'CAMP');
  if (c) {
    startTrack(p, c);
    truth(`${p.id} patrol raided the empty camp and followed the tracks of the people who had left it.`);
  }
  if (G.cabin.st === 'left' && nearCabin(p)) {
    // smoke is all that anyone sees from far off. Without any, nobody knows
    const lost = cabinFalls();
    if (lost === 'burned') G.known.cabin = lost;
    log(
      'bad',
      lost === 'burned'
        ? 'There is black smoke over the ridge where the cabin stands. They found it empty and burned it.'
        : 'They have been to the cabin and found nobody. There is no smoke.',
      p,
    );
    return;
  }
  log('good', 'Smoke from the old campsite. They raided it and found nobody.', p);
}
// ---------- Teams ----------
const TASK = {
  move: 'Moving',
  scavenge: 'Scavenging',
  observe: 'Watching',
  meet: 'Making contact',
  sabotage: 'Sabotage',
  truck: 'Take the truck',
  relay: 'Relaying',
  repeater: 'Placing repeater',
  decoy: 'Placing the decoy',
  takeup: 'Picking it up',
  listen: 'Listening',
  wait: 'Waiting to be met',
  hide: 'Hiding',
  return: 'Returning to camp',
  deliver: 'Carrying a message',
  forage: 'Hunting and gathering',
  stash: 'Hiding a cache',
  fetch: 'Emptying a cache',
  resupply: 'Taking supplies',
  station: 'Staying to help',
  recruit: 'Asking for volunteers',
  give: 'Handing over supplies',
  halt: 'Holding',
  cover: 'Covering tracks',
};
const VERB = {
  move: 'MOVE',
  scavenge: 'SEARCH',
  observe: 'WATCH',
  meet: 'MEET',
  sabotage: 'HIT',
  truck: 'TAKE TRUCK',
  relay: 'RELAY FROM',
  repeater: 'PLACE REPEATER',
  decoy: 'PLACE DECOY',
  takeup: 'PICK UP DEVICE AT',
  listen: 'LISTEN FROM',
  wait: 'WAIT AT',
  hide: 'HIDE NOW',
  return: 'RETURN',
  forage: 'FIND FOOD',
  stash: 'HIDE SUPPLIES',
  fetch: 'COLLECT CACHE',
  resupply: 'TAKE SUPPLIES TO',
  station: 'STAY AT',
  recruit: 'RECRUIT AT',
  give: 'GIVE SUPPLIES AT',
  halt: 'HOLD',
  cover: 'COVER TRACKS',
};
const locWords = p => {
  const q = placeNear(p);
  return q ? q.id : 'GRID ' + spell(gridRef(p));
};
const locName = p => {
  const q = placeNear(p);
  return q ? q.name : 'grid ' + gridRef(p).slice(0, 2) + ' ' + gridRef(p).slice(2);
};
const orderText = (t, ks) =>
  t.id +
  ' ' +
  ks
    .map(
      k =>
        `${VERB[k.kind]}${k.how && TRAVEL[k.how].word && !['hide', 'halt'].includes(k.kind) ? ' ' + TRAVEL[k.how].word : ''}${['hide', 'return', 'halt'].includes(k.kind) ? '' : ' ' + locWords(k)}`,
    )
    .join(' THEN ');

// Gives one order or a whole route. It is spoken face to face at camp, goes by radio if that reaches, and otherwise says why not.
function order(t, task, o = {}) {
  if (G.over) return { ok: false };
  const face = atCamp(t),
    ks = [].concat(task);
  if (!face && !o.byRunner) {
    if (o.how === 'runner') return sendRunner(t, ks, o);
    const path = teamPath(t);
    if (!path && !onLine(t))
      return {
        ok: false,
        why: !manned()
          ? 'Nobody is in the radio tent.'
          : !campRadio()
            ? G.camp.cond > 0
              ? 'The camp radio has no power.'
              : 'The military set is dead. The workshop can service it.'
            : !t.radio
              ? 'They have no radio.'
              : 'No signal reaches them.',
        runner: !!freeRunner(),
      };
    if (path) {
      const tx = transmit(path.slice(0, -1), orderText(t, ks), { key: t.key, method: G.method });
      if (!tx.voice) t.charge -= 0.5;
      log(tx.voice ? 'info' : 'radio', tx.voice ? `Called to ${t.id}: ${tx.text}.` : `To ${t.id}: ${tx.text}. ${tx.sec.toFixed(0)} seconds on the air.`);
    } else log('info', `To ${t.id} by phone: ${orderText(t, ks)}.`);
    heard(t, 'Order received');
  }
  if (!o.queue || t.tasks.some(k => k.auto)) {
    t.tasks = [];
    t.path = [];
    t.work = 0;
    t.relay = false;
    t.hide = 0;
    t.station = null;
    stopListening(t);
  }
  t.tasks.push(...ks.map(k => ({ ...k })));
  if (!o.byRunner || t.rep.t === G.t) heard(t, face ? 'At camp' : 'Order received');
  if (face && t.people.includes(G.camp.operator)) {
    G.camp.operator = null;
    log('warn', 'The radio tent is empty. Nobody can call you, and you can call nobody, until you put someone in it.');
  }
  return { ok: true };
}
const freeRunner = () => campTeams().find(t => t.people.length === 1 && !P(t.people[0]).wound && t.people[0] !== G.camp.operator);
function sendRunner(t, ks, o) {
  const r = freeRunner();
  if (!r) return { ok: false, why: 'Nobody at camp is free to go.' };
  const at = lookFor(t);
  order(r, [{ kind: 'deliver', x: at.x, y: at.y, to: t.id, task: ks, queue: !!o.queue, how: 'careful' }]);
  log('info', `${first(r.people[0])} left camp on foot with an order for ${t.id}.`);
  return { ok: true, who: first(r.people[0]) };
}

// ---------- People and groups ----------
const leads = t => t.people.map(P).filter(core),
  room = t => leads(t).reduce((s, p) => s + TUNE.followers + (knows(p, 'soldier') ? 2 : 0), 0) - t.people.filter(i => P(i).vol && !P(i).group).length; // a group comes whole: groups.js
function rename(t) {
  const id = leads(t)[0].id.toUpperCase();
  if (t.id === id) return;
  for (const p of G.patrols) if (p.hunt === t.id) p.hunt = id;
  for (const q of G.teams) for (const k of q.tasks) if (k.to === t.id) k.to = id;
  t.id = id;
}
// Only people standing together can form up. Away from camp it takes a radio message.
function group(ts) {
  if (ts.length < 2) return 'Pick two or more people.';
  const a = ts[0];
  if (ts.some(t => dist(t, a) > 170)) return 'They have to be in the same place to form up.';
  if (ts.some(t => t.hunt)) return 'Not while they are being chased.';
  if (!atCamp(a)) {
    const p = teamPath(a);
    if (!p) return 'They cannot hear you.';
    transmit(p.slice(0, -1), ts.map(t => t.id).join(' ') + ' FORM UP', { key: a.key });
  }
  for (const t of ts.slice(1)) {
    a.people.push(...t.people);
    a.obs.push(...t.obs);
    joinTrips(a, t);
    for (const k in t.carry) a.carry[k] += t.carry[k];
    if (a.took) for (const k in t.took || {}) a.took[k] = (a.took[k] || 0) + t.took[k];
    for (const k in t.bag) a.bag[k] = (a.bag[k] || 0) + t.bag[k];
    if (t.radio) {
      if (!a.radio) {
        a.radio = t.radio;
        a.charge = t.charge;
      } else if (t.radio === 'ham' && a.radio === 'frs') {
        a.bag.frs++;
        a.radio = 'ham';
        a.charge = t.charge;
      } else a.bag[t.radio]++;
    }
    if (t.truck) {
      if (a.truck) parkTruck(t);
      else a.truck = t.truck;
    }
    Object.assign(a.seen, t.seen);
    G.teams = G.teams.filter(q => q !== t);
  }
  if (atCamp(a)) {
    G.camp.radios.ham += a.bag.ham;
    G.camp.radios.frs += a.bag.frs;
    a.bag.ham = a.bag.frs = 0;
  }
  heard(a, atCamp(a) ? 'At camp' : 'Formed up');
  return null;
}
function split(t, ids) {
  // these of your six step out of the group, each on their own; volunteers stay with whoever is left
  ids = ids.filter(i => t.people.includes(i) && core(P(i)));
  if (ids.length >= leads(t).length) ids = ids.slice(0, leads(t).length - 1);
  if (!ids.length) return 'There is nobody to split off.';
  if (t.hunt) return 'Not while they are being chased.';
  if (!atCamp(t)) {
    const p = teamPath(t);
    if (!p) return 'They cannot hear you.';
    transmit(p.slice(0, -1), t.id + ' SPLIT ' + ids.join(' ').toUpperCase(), { key: t.key });
  }
  t.people = t.people.filter(i => !ids.includes(i));
  rename(t);
  const out = [];
  for (const i of ids) {
    const n = addTeam(i.toUpperCase(), [i], null, t);
    out.push(n);
    n.key = t.key;
    n.sched = [...(t.sched || [])];
    n.ahead = t.ahead;
    n.safe = t.safe;
    n.away = !atCamp(t);
    n.trip = copyTrip(t);
    n.seen = { ...t.seen };
    if (t.bag.frs) {
      t.bag.frs--;
      n.radio = 'frs';
    } else if (t.bag.ham) {
      t.bag.ham--;
      n.radio = 'ham';
    }
  }
  shareFood(t, out);
  heard(t, atCamp(t) ? 'At camp' : 'Split up');
  return null;
}
function volunteer(o, sworn) {
  const used = new Set(G.people.map(p => p.name)),
    n = pick(NAMES.filter(x => !used.has(x)).concat(used.size > 30 ? ['A neighbour'] : [])) || 'A neighbour',
    w = pick(['rifle', 'rifle', 'shotgun', 'pistol']),
    p = {
      id: 'v' + G.nextId++,
      name: n,
      skill: 'volunteer',
      vol: true,
      home: o.id,
      weapon: w,
      trained: townHas(o, 'soldier'),
      ammo: WEAPONS[w].rounds,
      st: 'ok',
      wound: 0,
    };
  fitPerson(p);
  makeVolunteer(p, o, sworn);
  G.people.push(p);
  return p;
}
// How a group measures up, before the ground and the surprise. Armor counts
const strength = ps =>
  ps.reduce(
    (s, p) =>
      s +
      WEAPONS[p.weapon].fire *
        nerve(p) *
        (p.ammo > 0 ? 1 : 0.15) *
        (knows(p, 'soldier') ? 1.4 : 1) *
        (p.wound ? 0.5 : 1) *
        (p.vol && !p.trained ? 0.6 : 1) *
        (1 - 0.1 * Math.min(4, p.hunger || 0)) *
        (p.armor > 0 ? 1.25 : 1),
    0,
  );
const foeStrength = (n, army) => n * TROOPS[army || 'coalition'].power;
const oddsOf = (ps, foe, ambush) => {
  const r = (strength(ps) * (ambush ? ODDS.ambush : 1)) / (foe || 0.01);
  return r >= ODDS.good ? 'good' : r >= ODDS.even ? 'even' : 'bad';
};
function casualties(t, risk, home) {
  for (const q of alive(t)) {
    const v = R() * (q.armor > 0 ? 1.6 : 1),
      w = WEAPONS[q.weapon];
    q.ammo = Math.max(0, q.ammo - w.use);
    if (v < risk * 0.13) drop(t, q, 'gone');
    else if (v < risk * 0.3 && !home) drop(t, q, 'captured');
    else if (v < risk * 0.65) {
      q.wound = 2880;
      observe(t, { kind: 'fact', tone: 'bad', text: `${q.name} is wounded.` });
    }
    if (t.split) break;
  }
  if (home) {
    if (!t.people.length) G.teams = G.teams.filter(q => q !== t);
    else endGroup(t);
  }
}
// Volunteers follow the person they know. With none of your six left they go home.
function endGroup(t) {
  if (leads(t).length) {
    rename(t);
    return false;
  }
  if (t.truck) parkTruck(t);
  groupsOrphaned(t); // a group that walked with them goes its own way
  for (const i of t.people) {
    const p = P(i);
    p.st = 'home';
  }
  t.people = [];
  G.teams = G.teams.filter(q => q !== t);
  return true;
}
function heard(t, note) {
  t.rep = { x: t.x, y: t.y, t: G.t, note, sup: supplyDays(t) };
  t.plan = t.tasks.map(k => ({ kind: k.kind, x: k.x, y: k.y, how: t.truck && k.how !== 'hidden' ? 'drive' : k.how, straight: k.straight, picked: k.picked }));
  t.planT = G.t;
}

// quiet: it is all in their written report, so it is not read out line by line
function deliver(t, face, quiet) {
  // hand over everything the team has seen
  const last = {};
  for (const e of t.obs) if (e.kind === 'enemy' && e.tone === 'warn') last[e.id] = e;
  const o = t.obs.filter(e => e.kind !== 'enemy' || e.tone !== 'warn' || last[e.id] === e);
  t.obs = [];
  for (const e of o) {
    if (e.kind === 'enemy') {
      const k = G.known.enemy[e.id];
      if (!k || k.t < e.t) G.known.enemy[e.id] = { x: e.x, y: e.y, n: e.n, sure: e.sure, t: e.t, src: t.id, doing: e.doing };
      bheat(e, 6);
    } else if (e.kind === 'post') {
      if (!G.known.posts.find(p => p.id === e.id)) G.known.posts.push({ id: e.id, x: e.x, y: e.y, t: e.t });
    } else if (e.kind === 'report') {
      G.reports.push(e.report);
    } else if (e.kind === 'int') {
      addIntercept(e, null);
      continue;
    } else if (e.kind === 'ears') {
      G.bearings.push(...e.list);
      G.bearings.sort((a, b) => a.t - b.t);
      while (G.bearings.length > 60) G.bearings.shift();
    } else if (e.kind === 'claim') {
      const c = G.claims.find(q => q.id === e.id);
      if (c && !c.verdict) c.verdict = e.v;
    } else if (e.kind === 'town') {
      const o = G.towns.find(q => q.id === e.id);
      o.known = true;
      o.seen = { t: e.t, trust: e.trust, pool: e.pool, radio: e.radio, need: e.need, wronged: e.wronged };
    } else if (e.kind === 'place') G.known.places[e.id] = e.v;
    else if (e.kind === 'rep') {
      G.known.reps = G.known.reps.filter(r => r.id !== e.id);
      G.known.reps.push({ id: e.id, x: e.x, y: e.y, t: e.born ?? e.t, decoy: e.decoy });
    } else if (e.kind === 'norep') G.known.reps = G.known.reps.filter(r => r.id !== e.id);
    else if (e.kind === 'drone') heardDrone(e);
    else if (e.kind === 'jam') heardJam(e);
    else if (e.kind === 'trap' || e.kind === 'notrap') heardTrap(e);
    else heardSupply(e);
    if (e.goal) goalHeard(e.goal, t, e.t);
    if (e.folk) folkHeard(e.folk, t, e.t);
    if (e.cap) capHeard(e.cap);
    if (e.named) namedHeard(e.named, t, e.t);
    if (e.band) bandHeard(e.band, e);
    if (e.group) groupHeard(e.group, t, e.t);
    if (e.key_ != null) gotKey(e.key_, 'in their own codebook');
    if (e.text && !quiet) {
      log(e.tone || 'info', `${t.id}: ${e.text}${G.t - e.t > 30 ? ' (' + ago(e.t) + ')' : ''}`, e.x ? e : t);
      if (e.find && !e.told) G.log[G.log.length - 1].find = 1;
    }
  }
  regrade();
  heard(t, face ? 'At camp' : 'Reported in');
}
// find: what a search turned up. told: the player was there and saw it
function observe(t, e) {
  const o = { t: G.t, ...e };
  t.obs.push(o);
  tripNote(t, o);
  if (o.find && S.onFind && S.onFind(t, o)) o.told = 1;
}
function tryReport(t, force) {
  // sends what the team knows, if it is allowed to and can reach camp
  if (atCamp(t)) {
    if (t.away) return; // just walking in: comeHome() has them write it down
    if (t.obs.length) deliver(t, true);
    else heard(t, 'At camp');
    return;
  }
  if (!t.obs.length || t.hide > G.t || (t.policy === 'silent' && !force)) return;
  const path = teamPath(t);
  if (!path) return;
  const e = t.obs[t.obs.length - 1],
    text = `${t.id} ${e.say || 'REPORT'} ${locWords(e.x ? e : t)}${t.safe ? ' ' + t.safe : ''}`;
  if (!transmit(wayBack(path).slice(0, -1), text, { key: t.key, method: G.method, morse: canMorse(t) }).voice) t.charge -= 0.8;
  deliver(t);
}
const carrying = t => t.carry.food + t.carry.batt + t.carry.parts + t.carry.meds + t.carry.ammo;
const dressed = t => !!t.uni && (t.bag.uni || 0) >= t.people.length; // everyone is in a captured uniform
// In squares, see CARRY in data.js. Gear takes room too, except uniforms being worn. Whether something really fits is hasRoom in kit.js
const loadOf = t =>
    HAULS.reduce((s, k) => s + t.carry[k] * spaceOf(k), 0) +
    t.people.reduce((s, i) => s + extraMags(P(i)) * spaceOf('mags', P(i)), 0) +
    Object.keys(t.bag).reduce((s, k) => s + (t.bag[k] || 0) * spaceOf(k), 0) -
    (dressed(t) ? t.people.length * spaceOf('uni') : 0),
  capOf = t => t.people.reduce((s, i) => s + roomOn(P(i)), 0) + (t.truck ? VEHICLES[truckOf(t)?.kind || 'truck'].load : 0),
  gearWords = (k, n) => `${n} ${n > 1 ? GEAR[k].many : GEAR[k].name}`;

// ---------- Who is in a patrol ----------
// p.roles names everyone in the patrol who is alive, and follows p.n
function rolesOf(p) {
  const L = (p.roles = p.roles || []),
    A = TROOPS[p.army || 'coalition'];
  p.special = p.special || pick(A.special);
  const want = A.squad.map(q => (q === 'special' ? p.special : q));
  if (p.truck && A !== TROOPS.police) want.splice(3, 0, 'heavy');
  while (L.length < p.n) {
    // whoever the squad is short of comes first
    const left = L.slice();
    let r = want.find(q => (left.includes(q) ? (left.splice(left.indexOf(q), 1), false) : true));
    L.push(r || 'rifle');
  }
  L.length = Math.max(0, p.n);
  return L;
}
const roleGun = (role, army) => TROOPS[army || 'coalition'].guns?.[ROLES[role].gun] || ROLES[role].gun;

// ---------- Captured gear ----------
// What one soldier has on them. vest: what is left of the plates
function newKit(role, army, vest, lv = TROOPS[army || 'coalition'].lv, gun = roleGun(role, army)) {
  const side = ROLES[role].side;
  return {
    lv,
    [gun]: 1,
    ...(side && side !== gun ? { [side]: 1 } : {}),
    ammo: 2 * +(R() < LOOT.ammo),
    meds: role === 'medic' ? LOOT.kit : +(R() < LOOT.meds),
    food: +(R() < LOOT.food),
    uni: army && army !== 'coalition' ? 0 : +(R() < LOOT.uni),
    ...wornBy(role, army || 'coalition'), // wear.js
    ...(army && army !== 'coalition' ? {} : { nade: +(R() < LOOT.nade), smoke: +(R() < LOOT.smoke) }),
    rad: +(role === 'radio'),
    ...(role === 'marksman' ? { canr: +(R() < LOOT.canr) } : side === 'pistol' ? { canp: +(R() < LOOT.canp) } : {}),
    vest: +(vest >= LOOT.vestMin),
    left: vest,
  };
}
// p goes through a kit. What p can use goes on p, the rest is carried as far as there is room, most useful first
function takeKit(t, kit, p, haul = {}) {
  const got = k => (haul[k] = (haul[k] || 0) + 1);
  if (kit.vest && kit.lv === 2) Object.assign(kit, { soft: 1, vest: 0 });
  if ((kit.vest || kit.soft) && !(p.armor > 0)) {
    p.armor = kit.left;
    p.lv = kit.lv;
    got(kit.vest ? 'vest' : 'soft');
    kit.vest = kit.soft = 0;
  }
  const bare_ = p.weapon === 'none',
    w = ['m4', 'ak', 'm110', 'svd', 'rpk', 'lever', 'shotgun', ...(bare_ ? ['pistol'] : [])].find(k => kit[k]); // a machine gun is given to someone on purpose, at camp
  if (w && (bare_ || (p.weapon === 'pistol' && !p.can))) {
    // whoever has a suppressor on theirs keeps it
    arm(p, w, WEAPONS[w].rounds);
    if (!bare_) hasRoom(t, 'pistol') ? (t.bag.pistol = (t.bag.pistol || 0) + 1) : (kit.pistol = (kit.pistol || 0) + 1);
    kit[w] = 0;
    got(w);
  }
  if (kit.rad && hasRoom(t, 'scanner')) {
    // the first one stays tuned to their traffic, the next are worth more as radios
    kit.rad = 0;
    if (G.camp.scanner || G.teams.some(q => q.bag.scanner)) t.bag.found = (t.bag.found || 0) + 1;
    else t.bag.scanner = 1;
    got('rad');
  }
  for (const k of [
    'meds',
    'ammo',
    'm110',
    'svd',
    'rpk',
    'm249',
    'pkm',
    'canr',
    'canp',
    'nade',
    'smoke',
    'nvg',
    'leafhood',
    'aidbag',
    'dutybelt',
    'ruck',
    'vest',
    'm4',
    'ak',
    'lever',
    'shotgun',
    'pistol',
    'helmet',
    'soft',
    'uni',
    'food',
  ])
    while (kit[k] > 0 && hasRoom(t, k)) {
      kit[k]--;
      if (GEAR[k]) t.bag[k] = (t.bag[k] || 0) + 1;
      else t.carry[k]++;
      got(k);
    }
  return haul;
}
const haulText = h =>
  Object.entries(h)
    .filter(e => e[1])
    .map(([k, n]) =>
      GEAR[k]
        ? gearWords(k, n)
        : `${n} ${{ rad: n > 1 ? 'enemy radios' : 'enemy radio', ammo: 'ammo', meds: 'medicine', food: 'food', batt: n > 1 ? 'batteries' : 'battery', parts: n > 1 ? 'spare parts' : 'spare part' }[k] ?? k}`,
    )
    .join(', ');
// Handing gear out at camp
function giveWeapon(t, p, w) {
  const s = G.camp.gear;
  if (!atCamp(t) || w === p.weapon || !(s[w] > 0)) return;
  s[w]--;
  canOff(s, p, w);
  if (p.weapon !== 'none') s[p.weapon]++;
  const [pile, k] = ammoPile(p.weapon);
  if (gunPer(p)) pile[k] += Math.floor(p.ammo / gunPer(p)); // the old gun's ammunition goes back to the stores
  arm(p, w);
  topUp(p);
}
// k: 'vest' for plates, 'soft' for a police vest, or nothing to take it off
const vestOf = p => (p.lv === 2 ? 'soft' : 'vest');
function giveVest(t, p, k) {
  const s = G.camp.gear;
  if (k === true) k = s.vest > 0 ? 'vest' : 'soft';
  if (!atCamp(t) || (k && !(s[k] > 0)) || (k && p.armor > 0 && vestOf(p) === k)) return;
  if (p.armor > 0) {
    if (p.armor >= LOOT.vestMin) s[vestOf(p)]++;
    p.armor = 0;
  }
  if (k) {
    s[k]--;
    p.armor = LOOT.vest;
    p.lv = k === 'soft' ? 2 : LOOT.vestLv;
  }
  trimPacks(t); // its pouches may have held something
}
function wearUni(t, on) {
  // all of them or none: one person in the wrong coat gives it away
  const n = t.people.length;
  if (atCamp(t) && on) {
    const need = n - (t.bag.uni || 0);
    if (need > G.camp.gear.uni) return;
    G.camp.gear.uni -= Math.max(0, need);
    t.bag.uni = Math.max(n, t.bag.uni || 0);
  }
  t.uni = on && (t.bag.uni || 0) >= n;
  if (atCamp(t) && !t.uni) {
    G.camp.gear.uni += t.bag.uni || 0;
    t.bag.uni = 0;
  }
}
// ---------- Trucks. They stay where they are left; tr.known means your people have seen it ----------
const truckOf = t => G.trucks.find(q => q.id === t.truck);
function newTruck(q, owner) {
  const tr = {
    id: 'T' + G.nextId++,
    x: q.x,
    y: q.y,
    h: q.h,
    owner,
    known: false,
    fuel: TRUCK.range,
    until: 0,
    cargo: { food: 2 + ri(5), ammo: 2 * (1 + ri(3)), meds: ri(3), batt: 1 + ri(3) },
  };
  G.trucks.push(tr);
  return tr;
}
function loadTruck(t, tr, haul = {}) {
  for (const k of ['meds', 'ammo', 'batt', 'food'])
    while (tr.cargo[k] > 0 && hasRoom(t, k)) {
      tr.cargo[k]--;
      t.carry[k]++;
      haul[k] = (haul[k] || 0) + 1;
    }
  return haul;
}
function boardTruck(t, tr) {
  if (t.truck || G.teams.some(q => q.truck === tr.id)) return false;
  t.truck = tr.id;
  tr.owner = null;
  tr.known = tr.ours = true;
  t.x = tr.x;
  t.y = tr.y;
  t.path = [];
  loadTruck(t, tr);
  return true;
}
function parkTruck(t) {
  const tr = truckOf(t);
  t.truck = null;
  if (tr) {
    const q = roadNear(t, 120);
    tr.x = q ? q.x : t.x;
    tr.y = q ? q.y : t.y;
    if (q) tr.h = q.h;
    tr.until = 0;
  }
}
function unload(t) {
  const c = t.carry,
    more = loadWords(Object.fromEntries(HAULS.map(k => [k, c[k] - ((t.took || {})[k] || 0)]))), // what they left with is no news
    got = more ? [more] : [];
  t.took = null;
  for (const k in c) {
    G.camp[k] += c[k];
    c[k] = 0;
  }
  if (t.bag.carbatt) {
    G.camp.batt += t.bag.carbatt * CARRY.car;
    got.push(`${gearWords('carbatt', t.bag.carbatt)}, enough to charge ${t.bag.carbatt * CARRY.car} radio batteries`);
    t.bag.carbatt = 0;
  }
  for (const k in GEAR) {
    const n = (t.bag[k] || 0) - (k === 'uni' && dressed(t) ? t.people.length : 0);
    if (n > 0) {
      G.camp.gear[k] = (G.camp.gear[k] || 0) + n;
      knowWear(k);
      t.bag[k] -= n;
      got.push(gearWords(k, n));
    }
  }
  if (t.bag.scanner && !G.camp.scanner) {
    G.camp.scanner = true;
    t.bag.scanner = 0;
    got.push('a scanner');
  }
  if (t.bag.found) {
    G.camp.radios.ham += t.bag.found;
    got.push('a ham handheld');
    t.bag.found = 0;
  }
  if (t.bag.foundf) {
    G.camp.radios.frs += t.bag.foundf;
    got.push('an FRS handheld');
    t.bag.foundf = 0;
  }
  got.push(...dropNamed(t));
  return got;
}

const seesFoe = (t, p) => {
  const d = dist(t, p);
  return (
    d < 1000 &&
    d <
      (has(t, 'scout') ? 1.35 : 1) *
        lerp(820, 330, woodAt(t.x, t.y)) *
        (isNight() ? nightEyes(t, 0.5) : 1) *
        wornBest(t, 'eyes') *
        clearAir(t, p) *
        (p.mode === 'ambush' ? 0.28 : 1) &&
    canSee(t, p)
  );
};
// The player is on foot with this team. drive holds the direction being pressed; fight.js moves the people
function driveStep(t, dt) {
  const v = t.drive;
  if (!v.x && !v.y) return false;
  if (t.truck && !v.ride) parkTruck(t);
  t.tasks = [];
  t.path = [];
  t.work = 0;
  t.hide = 0;
  t.relay = false;
  t.station = null;
  stopListening(t);
  t.gait = v.gait;
  if (t.people.includes(G.camp.operator)) {
    G.camp.operator = null;
    log('warn', 'The radio tent is empty. Nobody can call you, and you can call nobody, until you put someone in it.');
  }
  return true;
}
function teamStep(t, dt) {
  const walked = t.drive && driveStep(t, dt);
  const home = atCamp(t);
  if (t.radio) t.charge = Math.max(0, t.charge - dt * (t.relay ? 0.055 : 0.028));
  if (home) {
    t.key = G.key;
    t.sched = [...G.sched];
    t.ahead = false;
    t.safe = G.safe;
    stopListening(t);
    alive(t).forEach(topUp);
    if (t.away) {
      t.away = false;
      armUp(t);
      comeHome(t);
    }
    if (t.charge < 90 && G.camp.batt >= 1 && t.radio) {
      G.camp.batt -= (100 - t.charge) / 100;
      t.charge = 100;
    }
    if (!t.tasks.length && G.gear.some(g => g.camp)) armUp(t);
    if (!t.tasks.length && !t.hunt) heard(t, 'At camp');
  } else {
    if (!t.away) {
      loadUp(t);
      startTrip(t);
    }
    t.away = true;
  }
  supplyStep(t);
  if (isIdle(t)) return;
  droneAlarm(t);
  // Looking out for patrols
  const night = isNight();
  for (const p of G.patrols) {
    const d = dist(t, p);
    if (d > 1000) continue;
    const sees = seesFoe(t, p);
    if (sees && G.t - (t.seen[p.id] || -999) > 150) {
      t.seen[p.id] = G.t;
      const c = countOf(t, p);
      observe(t, {
        kind: 'enemy',
        id: p.id,
        x: p.x,
        y: p.y,
        n: c.n,
        sure: c.sure,
        tone: 'warn',
        say: p.ride ? 'CONVOY NEAR' : 'PATROL NEAR',
        doing: doing(p),
        text: `${p.ride ? 'Convoy' : 'Patrol'} of ${about(c)}${p.ride ? ` in ${CONVOY.trucks} trucks` : ''}${p.dog ? ' with a dog' : ''} near ${locName(p)}${DOING[p.mode] || ''}.`,
      });
      for (const c of G.claims)
        if (c.kind === 'patrol' && !c.verdict && dist(c, p) < 700 && G.t - c.t < 300) observe(t, { kind: 'claim', id: c.id, v: 'confirmed' });
      if (t.stance === 'avoid' && !t.hunt && !home && !t.drive) t.hide = Math.max(t.hide, G.t + 25);
      tryReport(t);
    } else if (sees && !atRest(p) && t.stance === 'avoid' && !t.hunt && !home && !t.drive && d < 480) t.hide = Math.max(t.hide, G.t + 12);
    if (p.ride) {
      if (convoyMeets(p, t)) return;
      continue;
    }
    if (t.drive || p.mode === 'raid' || p.raid || p.hunt || t.hunt || t.grace > G.t) continue;
    // an ambush is sprung on a patrol that walks into it, and only when it is worth it
    if (t.stance === 'fight' && sees && t.still && d < 160 && p.mode !== 'ambush' && oddsOf(alive(t), foeStrength(p.n, p.army), true) === 'good') {
      clash(p, t, true);
      return;
    }
    if (atRest(p) && d > CONVOY.idle) continue; // at the truck stop its sentries keep the watch, see holdStep in goals.js
    if (d < visR(p, t) && R() < dt * (0.012 + 0.13 * (1 - d / visR(p, t))) && canSee(p, t)) {
      if (t.stance === 'fight' && !t.drive && sees && d < 260 && oddsOf(alive(t), foeStrength(p.n, p.army), true) === 'good') {
        clash(p, t, true);
        return;
      }
      startHunt(p, t);
      if (!t.people.length) return;
    }
    if (d < 45 && p.mode === 'ambush' && !t.hide) {
      clash(p, t, false);
      return;
    }
  }
  holdStep(t, dt);
  cabinLook(t);
  for (const q of G.trucks)
    if (!q.known && !q.owner && near(t, q, 350) && canSee(t, q)) {
      q.known = true;
      observe(t, { kind: 'fact', tone: 'good', x: q.x, y: q.y, say: 'TRUCK AT', text: `An empty ${rideName(q)} at ${locName(q)}.` });
    }
  for (const p of G.posts)
    if (!t.seen[p.id] && near(t, p, 1000) && canSee(t, p)) {
      t.seen[p.id] = G.t;
      observe(t, {
        kind: 'post',
        id: p.id,
        x: p.x,
        y: p.y,
        tone: 'good',
        say: 'POST AT',
        text: `Listening post at ${locName(p)}: a mast, a generator and tents.`,
      });
      for (const c of G.claims) if (c.kind === 'post' && !c.verdict && dist(c, p) < 600) observe(t, { kind: 'claim', id: c.id, v: 'confirmed' });
      tryReport(t);
    }
  for (const c of G.claims)
    if (!c.verdict && !c.chk && (c.kind === 'post' ? near(t, c, 550) : near(t, c, 260))) {
      c.chk = 1;
      if (c.kind === 'post' && !G.posts.some(p => dist(p, c) < 600))
        observe(t, {
          kind: 'claim',
          id: c.id,
          v: 'contradicted',
          x: c.x,
          y: c.y,
          tone: 'warn',
          say: 'NOTHING AT',
          text: `Nothing at ${locName(c)}. ${CON[c.con].voice} said there was a listening post here.`,
        });
      else if (c.kind === 'cell')
        observe(t, {
          kind: 'claim',
          id: c.id,
          v: 'contradicted',
          x: c.x,
          y: c.y,
          tone: 'warn',
          say: 'NOBODY MEETS AT',
          text: `Nobody has met at ${locName(c)}: dust on the floor and no footprints. ${CON[c.con].voice} said the resistance did.`,
        });
      else if (c.kind === 'cache') {
        const s = G.stock[c.place];
        observe(t, { kind: 'claim', id: c.id, v: s && Object.values(s).some(v => v > 0) ? 'confirmed' : 'contradicted' });
      }
    }
  t.still = 0;
  if (walked) return;
  if (t.hide > G.t && !(t.hunt && t.run)) {
    t.still = 1;
    if (isWatching(t)) watchOn(t, t.tasks[0], dt);
    return;
  }
  let sp = (t.truck ? TUNE.walk : TUNE.ours) * pace(t) * (alive(t).some(p => p.wound) ? 0.6 : 1) * (night ? 0.75 : 1) * burden(t) * slog(t);
  const k = t.tasks[0];
  if (t.truck && k && k.how === 'hidden') parkTruck(t);
  const how = t.truck ? 'drive' : (k && k.how) || 'careful';
  if (!t.truck) sp *= t.hunt ? 1.1 : TRAVEL[how].speed;
  if (sweeping(t)) sp *= PACE.sweep.speed;
  t.gait = t.truck ? 'drive' : k && !t.hunt ? how : 'careful';
  if (!k) {
    t.still = 1;
    return;
  }
  if (!t.path.length && !k.there) {
    let to = k.kind === 'return' ? G.camp : k;
    if (k.kind === 'observe') to = hidePoint(k, t);
    else if (CLOSE_IN.includes(k.kind) && !k.close) to = hidePoint(k, t);
    else if (k.kind === 'overwatch') to = lookPoint(k);
    if (dist(t, to) < 25) k.there = true;
    else t.path = k.straight ? [{ x: to.x, y: to.y }] : findPath(t, to, how, k.picked);
  }
  if (t.path.length) {
    let left = sp * dt;
    if (t.truck) {
      const tr = truckOf(t);
      if (!tr || tr.fuel <= 0 || (!ROAD[pIdx(t.x, t.y)] && !t.path.some(q => ROAD[pIdx(q.x, q.y)]))) {
        // no more road ahead, or no fuel: the rest is on foot
        if (tr && tr.fuel <= 0) G.trucks = G.trucks.filter(q => q !== tr);
        observe(t, {
          kind: 'fact',
          x: t.x,
          y: t.y,
          say: 'TRUCK LEFT AT',
          text: tr && tr.fuel > 0 ? `Left the truck at ${locName(t)}. The rest is on foot.` : 'The truck is out of fuel. We are walking.',
        });
        parkTruck(t);
        return;
      }
      if (ROAD[pIdx(t.x, t.y)]) left *= TRAVEL.drive.speed * VEHICLES[tr.kind || 'truck'].speed;
      tr.fuel -= left;
      if (R() < dt * 0.1) heat(t, 4);
    }
    while (left > 0 && t.path.length) {
      const q = t.path[0],
        d = dist(t, q),
        v = left * speedAt(t, q);
      if (v >= d) {
        t.x = q.x;
        t.y = q.y;
        t.path.shift();
        left -= d / Math.max(0.05, v / left);
      } else {
        t.x += ((q.x - t.x) / d) * v;
        t.y += ((q.y - t.y) / d) * v;
        left = 0;
      }
    }
    if (t.truck) {
      const tr = truckOf(t);
      if (dist(t, tr) > 0.1) tr.h = Math.atan2(t.x - tr.x, t.y - tr.y);
      tr.x = t.x;
      tr.y = t.y;
    }
    if (!t.path.length) k.there = true;
    return;
  }
  if (k.there) {
    t.still = 1;
    if (doTask(t, k, dt)) {
      t.tasks.shift();
      t.work = 0;
      t.path = [];
    }
  }
}
// A spot in cover with a view of the target, 200 to 380 m out
function hidePoint(k, t) {
  if (k.spot) return k.spot;
  let b = null,
    bs = -1e9;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * 6.283,
      r = 200 + (i % 4) * 60,
      q = { x: k.x + Math.cos(a) * r, y: k.y + Math.sin(a) * r };
    if (!inMap(q) || wetAt(q.x, q.y)) continue;
    const s = (canSee(q, k) ? 500 : 0) + woodAt(q.x, q.y) * 300 + brushAt(q.x, q.y) * 150 - dist(q, t) * 0.15;
    if (s > bs) {
      bs = s;
      b = q;
    }
  }
  return (k.spot = b || { x: k.x, y: k.y });
}
const postAt = p => G.posts.find(q => dist(q, p) < 500);

function doTask(t, k, dt) {
  t.work += dt;
  if (GOAL_TASK[k.kind]) return GOAL_TASK[k.kind](t, k, dt);
  if (FOLK_TASK[k.kind]) return FOLK_TASK[k.kind](t, k, dt);
  if (isSupply(k.kind)) return supplyTask(t, k);
  const pl = placeNear(k, 200);
  switch (k.kind) {
    case 'truck': {
      const tr = G.trucks.find(q => q.id === k.id && !q.owner && !q.dead && dist(q, t) < 80);
      observe(
        t,
        tr && boardTruck(t, tr)
          ? { kind: 'fact', tone: 'good', x: t.x, y: t.y, say: 'HAVE TRUCK AT', text: 'We have the truck. It will take us wherever the roads go.' }
          : { kind: 'fact', tone: 'warn', x: t.x, y: t.y, text: 'The truck is gone.' },
      );
      tryReport(t);
      return true;
    }
    case 'halt':
      return true;
    case 'move':
      if (t.tasks.length > 1 && !t.hunt) return true;
      observe(t, { kind: 'fact', x: t.x, y: t.y, say: 'AT', text: `In position at ${locName(t)}.` });
      tryReport(t);
      return true;
    case 'return':
      return true;
    case 'relay':
      if (!t.relay) {
        t.relay = true;
        observe(t, { kind: 'fact', x: t.x, y: t.y, say: 'RELAY READY AT', text: `Relay is up at ${locName(t)}.` });
        tryReport(t);
      }
      return true;
    case 'hide':
      goToGround(t, k);
      t.hide = G.t + (t.hunt ? 90 : 180);
      return true;
    case 'cover': {
      if (t.work < STEALTH.cover.mins) return false;
      const n = coverTracks(t);
      observe(t, {
        kind: 'fact',
        x: t.x,
        y: t.y,
        text: n ? 'We have brushed out our tracks and doubled back over stones.' : 'We have left no tracks here worth covering.',
      });
      tryReport(t);
      return true;
    }
    case 'takeup':
      return takeUp(t, k);
    case 'repeater': {
      if (t.work < 40) return false;
      if (!t.bag.rep) {
        observe(t, { kind: 'fact', text: 'We have no repeater with us.', tone: 'warn' });
        return true;
      }
      t.bag.rep--;
      const life = G.spent.rep.pop() ?? GOALS.repLife;
      G.repeaters.push({ id: G.nextId++, x: t.x, y: t.y, life, t: G.t });
      observe(t, {
        kind: 'rep',
        id: G.repeaters[G.repeaters.length - 1].id,
        x: t.x,
        y: t.y,
        say: 'REPEATER UP',
        tone: 'good',
        born: G.t + life - GOALS.repLife,
        text: `Repeater is running at ${locName(t)}. Battery for ${life > GOALS.repLife - 60 ? 'five days' : `about ${Math.max(1, Math.round(life / 1440))} more day${life > 2160 ? 's' : ''}`}.`,
      });
      tryReport(t);
      return true;
    }
    case 'decoy':
      if (t.work < ONAIR.decoy.place) return false;
      if (!t.bag.decoy) {
        observe(t, { kind: 'fact', text: 'We have no decoy with us.', tone: 'warn' });
        return true;
      }
      t.bag.decoy--;
      G.decoys.push({ id: G.nextId++, x: t.x, y: t.y, end: G.t + (G.spent.decoy.pop() ?? ONAIR.decoy.life), next: G.t + rr(...ONAIR.decoy.every) });
      observe(t, {
        kind: 'rep',
        decoy: 1,
        id: G.decoys[G.decoys.length - 1].id,
        x: t.x,
        y: t.y,
        say: 'DECOY UP',
        tone: 'good',
        text: `The decoy is set at ${locName(t)}. It starts sending in a few hours, so we have time to get clear.`,
      });
      tryReport(t);
      return true;
    case 'listen':
      if (!t.bag.scanner && t.radio !== 'ham') {
        observe(t, { kind: 'fact', tone: 'warn', text: 'We need a ham handheld or a scanner to listen with.' });
        return true;
      }
      t.listen = true;
      if (t.work < ONAIR.listen) return false;
      stopListening(t);
      tryReport(t);
      return true;
    case 'wait':
      return t.work > ONAIR.wait;
    case 'deliver': {
      const u = teamOf(k.to);
      if (u && dist(u, t) < 380) {
        order(u, k.task, { byRunner: true, queue: k.queue });
        carryNews(t, u);
        observe(t, { kind: 'fact', text: `Found ${u.id} and passed on the order.`, tone: 'good' });
        u.key = t.key;
        u.sched = [...(t.sched || [])];
        u.safe = t.safe;
        t.tasks.push({ kind: 'return' });
        return true;
      }
      if (t.work > 90) {
        observe(t, { kind: 'fact', text: `Could not find ${k.to}. The order will have to wait for the radio.`, tone: 'warn' });
        if (u) holdOrder(u, k.task, k.queue);
        t.tasks.push({ kind: 'return' });
        return true;
      }
      return false;
    }
    case 'scavenge': {
      if (!pl || !G.stock[pl.id]) {
        observe(t, { kind: 'fact', find: 1, text: `Nothing worth taking at ${locName(k)}.` });
        return true;
      }
      if (t.work < 75) return false;
      const s = G.stock[pl.id],
        haul = {},
        got = [];
      for (const i in WEARS)
        // first, for nobody else will have it
        for (; s[i] > 0 && hasRoom(t, i); s[i]--) {
          t.bag[i] = (t.bag[i] || 0) + 1;
          got.push(gearWords(i, 1));
        }
      for (const i of takeOrder(t))
        while (s[i] > 0 && hasRoom(t, i)) {
          s[i]--;
          t.carry[i]++;
          haul[i] = (haul[i] || 0) + 1;
        }
      if (loadWords(haul)) got.push(loadWords(haul));
      for (const i in GEAR) {
        let n = 0;
        for (; s[i] > 0 && hasRoom(t, i); n++) {
          s[i]--;
          t.bag[i] = (t.bag[i] || 0) + 1;
        }
        if (n) got.push(gearWords(i, n));
      }
      if (s.scanner && hasRoom(t, 'scanner')) {
        s.scanner = 0;
        t.bag.scanner = 1;
        got.push('a scanner');
      }
      if (s.ham && hasRoom(t, 'found')) {
        s.ham = 0;
        t.bag.found = (t.bag.found || 0) + 1;
        got.push('a ham handheld');
      }
      if (s.frs && hasRoom(t, 'foundf')) {
        s.frs = 0;
        t.bag.foundf = 1;
        got.push('a walkie-talkie');
      }
      const left = Object.values(s).some(v => v > 0),
        rest = left ? ` Still here: ${foundWords(s) || 'a little'}.` : '';
      observe(t, {
        kind: 'place',
        find: 1,
        id: pl.id,
        v: left ? loadWords(s) || 'some left' : 'empty',
        x: k.x,
        y: k.y,
        say: got.length ? 'LOADED AT' : 'NOTHING AT',
        text: got.length
          ? `Searched ${pl.name}. Took ${got.join(', ')}.${got.includes('a scanner') ? ' It can hear enemy traffic and never gives us away.' : ''}${rest}`
          : left
            ? `Searched ${pl.name}. Our packs are full, so we took nothing.${rest}`
            : `Searched ${pl.name}. It is empty.`,
      });
      tryReport(t);
      return true;
    }
    case 'observe': {
      const need = 240,
        lp = postAt(k);
      watchTick(t, k, dt);
      if (t.work < need) return false;
      const rel = lookLetter(k),
        post = lp && dist(lp, k) < 500;
      let text,
        goal,
        facts = {};
      if (post) {
        facts = { post: lp.id };
        text = `Listening post. ${rel === 'C' ? 'Guards, we could not count them' : lp.guards + ' guards'}. The generator is refuelled around ${String(lp.fuel).padStart(2, '0')}:00 and the fuel cans are left outside the wire.`;
      } else {
        const g = goalLook(k),
          blind = !canSee(t, k);
        goal = g && g.goal;
        text = metText(k) || (g ? '' : blind ? 'We could not get a clear view, and heard nobody.' : 'Four hours and no soldiers seen.');
        if (g) text = (g.text + ' ' + text).trim();
        const every = roundAt(k);
        if (
          theConvoy() &&
          t.seen[theConvoy().id] > G.t - 1440 &&
          passed(theConvoy(), k) < 1e9 &&
          roadNear(k, 400) &&
          [CONVOY.from, CONVOY.to].some(id => near(k, PLACE[id], 500))
        )
          text += ' A convoy of trucks comes and goes by day, two or three times.';
        if (every) text += ` Boot prints and cigarette ends: a patrol stops here on its round, about every ${every} hours.`;
        const c = G.contacts.find(q => CON[q.id].place === (pl && pl.id));
        if (pl && pl.kind === 'town') text += ` People live here, ${pl.n} houses with smoke.`;
        if (c) {
          const real = near(c, k, 400);
          text += real ? ' There is a wire antenna on one roof.' : ' No radio antenna anywhere.';
        }
      }
      const held = heldAt(siteNear(k));
      if (held.length) text += ` They are holding ${namesOf(held)} here.`;
      const rep = {
        id: G.nextId++,
        t: G.t,
        x: k.x,
        y: k.y,
        name: post ? 'Listening post' : pl ? pl.name : locName(k),
        rel,
        grade: rel + 3,
        team: t.id,
        text,
        ...facts,
      };
      rep.grade = gradeOf(rep);
      observe(t, {
        kind: 'report',
        report: rep,
        goal,
        cap: held.length ? capNews(held) : undefined,
        x: k.x,
        y: k.y,
        tone: 'good',
        say: 'WATCHED',
        text: `Report on ${rep.name}, graded ${rep.grade}. ${text}`,
      });
      if (post && !t.seen[lp.id]) {
        t.seen[lp.id] = 1;
        observe(t, { kind: 'post', id: lp.id, x: lp.x, y: lp.y });
      }
      tryReport(t);
      return true;
    }
    case 'meet': {
      if (t.work < 30) return false;
      const c = G.contacts.find(q => CON[q.id].place === (pl && pl.id)),
        town = G.towns.find(o => o.id === (pl && pl.id));
      if (town && town.wronged) {
        // what they need can still be brought to them
        town.ally = true;
        observe(t, {
          kind: 'fact',
          tone: 'bad',
          x: k.x,
          y: k.y,
          say: 'NOT WELCOME AT',
          text: `Nobody at ${pl.name} will sit down with us. They know we shot one of theirs. Bringing them what they need is the only way back.`,
        });
        observe(t, townNews(town));
        tryReport(t);
        return true;
      }
      if (town && !town.ally) {
        town.ally = true;
        town.trust = Math.min(40, 25 + town.trust) + (town.id === GOALS.town && isLocal(t) ? GOALS.locals.trust : 0);
      }
      const tell = () => {
        if (town) observe(t, townNews(town));
      };
      if (!c && town) {
        observe(t, {
          kind: 'fact',
          tone: 'good',
          say: 'MET FRIENDS AT',
          x: k.x,
          y: k.y,
          text: `${pl.name} is ${pl.id === 'HIGGINS' ? 'a camp of families hiding in the trees' : 'a handful of houses'}. They will hear us out. Help them and some may follow us.`,
        });
        tell();
        tryReport(t);
        return true;
      }
      if (!c) {
        observe(t, { kind: 'fact', text: 'Nobody here to meet.' });
        return true;
      }
      const v = CON[c.id].voice;
      if (!c.liar) {
        if (!c.met) {
          c.met = c.table = true;
          const g = pick(['food', 'meds', 'batt']),
            n = g === 'food' ? 8 : 3;
          t.carry[g] += n;
          if (town) town.trust += 15;
          observe(t, {
            kind: 'fact',
            tone: 'good',
            say: 'MET FRIEND AT',
            x: k.x,
            y: k.y,
            text: `Met ${v} face to face at ${pl.name}. Same voice. Left our key and an authentication table. They gave us ${n} ${g === 'batt' ? 'batteries' : g === 'meds' ? 'medicine' : 'food'}.`,
          });
        }
        if (town) {
          town.ally = town.radio = true;
        } else if (!c.gift) {
          c.gift = 1;
          t.carry.parts += 5;
          for (const p of G.posts) observe(t, { kind: 'post', id: p.id, x: p.x, y: p.y });
          observe(t, { kind: 'fact', tone: 'good', text: `${v} gave us 5 parts and marked both listening posts on our map.` });
        }
      } else {
        observe(t, {
          kind: 'fact',
          tone: 'bad',
          say: 'NOBODY KNOWS THEM AT',
          x: k.x,
          y: k.y,
          text: `Nobody at ${pl.name} has heard of ${v}. ${town ? 'The people here are real, and wary.' : 'The place is empty.'}`,
        });
        if (town) {
          town.ally = true;
        }
      }
      if (town && !town.radio) {
        if (t.bag.ham > 0) {
          t.bag.ham--;
          town.radio = true;
          observe(t, { kind: 'fact', tone: 'good', text: `${pl.name} is with us. We left them a ham handheld and our key.` });
        } else observe(t, { kind: 'fact', tone: 'warn', text: `${pl.name} will join, but they have no radio. Bring them a ham handheld.` });
      }
      tell();
      tryReport(t);
      return true;
    }
    case 'station':
    case 'recruit':
    case 'give': {
      const o = G.towns.find(q => pl && q.id === pl.id);
      if (!o || !o.ally) {
        observe(t, { kind: 'fact', tone: 'warn', text: `Nobody at ${locName(k)} knows us yet. We have to meet them first.` });
        return true;
      }
      const tell = () => observe(t, townNews(o));
      if (o.wronged && k.kind !== 'give') {
        observe(t, { kind: 'fact', tone: 'bad', x: k.x, y: k.y, say: 'NOT WELCOME AT', text: `${pl.name} wants us gone. They know we shot one of theirs.` });
        tell();
        tryReport(t);
        return true;
      }
      if (k.kind === 'station') {
        t.station = o.id;
        tell();
        observe(t, {
          kind: 'fact',
          tone: 'good',
          x: k.x,
          y: k.y,
          say: 'STAYING AT',
          text: `Settled in at ${pl.name}. ${leads(t)
            .map(p => first(p.id))
            .join(' and ')} will work with the people here.`,
        });
        tryReport(t);
        return true;
      }
      if (t.work < 45) return false;
      if (k.kind === 'give') {
        const c = t.carry,
          own = ownFood(t);
        c.food -= own;
        const n = gift(o, c);
        c.meds = c.batt = c.ammo = 0;
        c.food = own;
        t.took = { food: own };
        trustUp(o, n * 2);
        tell();
        observe(t, {
          kind: 'fact',
          tone: n ? 'good' : 'warn',
          x: k.x,
          y: k.y,
          say: 'GAVE SUPPLIES AT',
          text: n
            ? `Gave ${pl.name} what we were carrying. ${o.wronged ? 'They took it and shut the door.' : 'They will remember it.'}`
            : 'We had nothing to spare.',
        });
        tryReport(t);
        return true;
      }
      const n = Math.min(room(t), o.pool, Math.floor(o.trust / 15));
      const got = [];
      for (let i = 0; i < n; i++) {
        const p = volunteer(o);
        t.people.push(p.id);
        got.push(first(p.id));
      }
      o.pool -= n;
      o.trust -= n * 15;
      tell();
      observe(t, {
        kind: 'fact',
        tone: n ? 'good' : 'warn',
        x: k.x,
        y: k.y,
        say: n ? 'VOLUNTEERS FROM' : 'NO VOLUNTEERS AT',
        text: n
          ? `${got.join(', ')} from ${pl.name} will follow ${first(leads(t)[0].id)}.`
          : room(t) <= 0
            ? 'We cannot lead any more people.'
            : `Nobody at ${pl.name} is ready to follow us. We need to do more for them first.`,
      });
      tryReport(t);
      return true;
    }
    case 'sabotage': {
      const lp = postAt(k);
      if (!lp) {
        observe(t, { kind: 'fact', tone: 'warn', text: `There is no listening post at ${locName(k)}.` });
        return true;
      }
      if (!isNight() && !k.now && lp.guards > 1) return false;
      if ((k.w = (k.w || 0) + dt) < 25) return false;
      const rep = G.reports.some(r => r.post === lp.id) || t.obs.some(o => o.report && o.report.post === lp.id),
        ch =
          0.3 +
          (rep ? 0.3 : 0) +
          (has(t, 'soldier') ? 0.15 : 0) +
          (has(t, 'mechanic') ? 0.15 : 0) +
          Math.min(0.2, (t.people.length - 2) * 0.03) -
          (lp.guards - 5) * 0.03;
      const win = lp.guards < 2 || R() < ch;
      heat(lp, 45);
      bheat(lp, 45);
      if (win) {
        burnPost(t, lp);
      } else
        observe(t, { kind: 'fact', tone: 'bad', text: `The attack failed${rep ? '' : '. We went in without watching it first'}. They know we were there.` });
      const p = [...G.patrols].sort((a, b) => dist(a, lp) - dist(b, lp))[0];
      if (!win && dist(p, lp) < 1800 && !p.hunt) startHunt(p, t);
      else if (!win && R() < 0.5) hurt(t, 0.35);
      else dispatch(lp, 600, 'search', 12);
      t.tasks = [{ kind: 'sab' }];
      if (t.rally) t.tasks.push({ kind: 'move', ...t.rally });
      else t.tasks.push({ kind: 'return' });
      tryReport(t);
      return true;
    }
  }
  return true;
}
function burnPost(t, lp) {
  lp.down = G.t + rr(2, 3) * 1440;
  alertUp(ENEMY.up.post);
  reprisal(lp, 'a listening post burned');
  truth(`${lp.id} was knocked out until day ${day(lp.down)}.`);
  if (!t) return; // a timer did it, and nobody saw
  observe(t, {
    kind: 'fact',
    tone: 'good',
    x: lp.x,
    y: lp.y,
    say: 'GENERATOR BURNED AT',
    text: 'The generator is burning. That post is deaf until they replace it, two days at least.',
  });
  G.known.down = G.known.down || {};
  G.known.down[lp.id] = G.t;
  setFree(t, heldAt(lp));
}
function startHunt(p, t) {
  if (caughtWatching(p, t)) return;
  p.mode = 'hunt';
  p.hunt = t.id;
  p.order = null;
  p.lastK = { x: t.x, y: t.y, t: G.t };
  p.re = 0;
  t.hunt = p.id;
  t.run = true;
  t.hide = 0;
  t.relay = false;
  heat(t, 18);
  fameUp(alive(t), FOLK.fame.seen);
  t.saved = t.tasks.map(k => ({ ...k, there: false }));
  observe(t, {
    kind: 'enemy',
    id: p.id,
    x: p.x,
    y: p.y,
    n: p.n,
    tone: 'bad',
    say: 'SEEN BY PATROL NEAR',
    text: `They have seen us near ${locName(t)}. We are running.`,
  });
  runAway(t, p);
  tryReport(t);
}
function runAway(t, p) {
  if (t.drive) {
    t.tasks = [];
    t.path = [];
    return;
  }
  let to = t.rally;
  if (!to || dist(to, p) < 500) {
    let bs = -1e9;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283,
        q = { x: t.x + Math.cos(a) * 1300, y: t.y + Math.sin(a) * 1300 };
      if (!inMap(q)) continue;
      const s = dist(q, p) + woodAt(q.x, q.y) * 500 - dist(q, G.camp) * 0 + (dist(q, G.camp) < 900 ? -900 : 0) + (overWater(t, q) ? 250 : 0);
      if (s > bs) {
        bs = s;
        to = q;
      }
    }
  }
  t.tasks = [{ kind: 'move', x: to.x, y: to.y }];
  t.path = [];
  t.station = null;
}
function endHunt(p, t, lost) {
  if (lost) afterChase(t);
  p.hunt = null;
  t.hunt = null;
  t.run = false;
  t.split = false;
  t.grace = G.t + 30;
  p.mode = 'tosearch';
  p.cut = null;
  // where they lost you, and which way you were going
  p.goal = { x: p.lastK.x, y: p.lastK.y, r: 350, run: true, leg: 0, a: p.from ? Math.atan2(p.lastK.y - p.from.y, p.lastK.x - p.from.x) : R() * 6.28 };
  goPatrol(p, p.goal);
  if (lost) {
    observe(t, { kind: 'fact', tone: 'good', x: t.x, y: t.y, say: 'CLEAR AT', text: 'We have lost them.' });
    t.tasks = t.saved && t.saved.length && !t.drive && !['sab'].includes(t.saved[0].kind) ? [...t.tasks, ...t.saved] : t.tasks;
    tryReport(t);
  }
}
function hurt(t, ch) {
  const p = pick(alive(t));
  if (p && R() < ch + 0.3) {
    p.wound = 2880;
    observe(t, { kind: 'fact', tone: 'bad', text: `${p.name} is wounded.` });
  }
}
// stop: taken straight to the truck stop
function drop(t, p, st, stop) {
  p.st = st;
  t.people = t.people.filter(i => i !== p.id);
  if (t.away) tripOf(t).lost.push(first(p.id));
  if (G.camp.operator === p.id) G.camp.operator = null;
  p.keys = [t.key, ...(t.sched || [])];
  p.safe = t.safe || '';
  p.call = p.real = p.talked = 0;
  grieve(p, st);
  if (st === 'captured') {
    p.when = G.t + rr(600, 1400);
    const s = takeAway(p, t, stop);
    observe(t, {
      kind: 'fact',
      tone: 'bad',
      cap: [{ id: p.id }],
      text: `${p.name} was captured, and led off to the ${compass(t, s)}. We have ${RESCUE.hours} hours to get them back, before they give away the camp. Assume the enemy will learn our keys sooner.`,
    });
  } else {
    const L = leaveWorn(t, p);
    observe(t, { kind: 'fact', tone: 'bad', text: `${p.name} is dead.${L.length ? ` We brought away ${L.map(k => gearWords(k, 1)).join(', ')}.` : ''}` });
  }
}
function clash(p, t, ours) {
  const read = p.readKey;
  if (read) foreknown(t);
  const had = p.n,
    trucks = p.ride,
    us = strength(alive(t)) * (ours ? ODDS.ambush : 1),
    foe = foeStrength(p.n, p.army) * (p.mode === 'ambush' ? 1.5 : 1),
    noise = Math.max(...alive(t).map(noiseOf)) * quieter(),
    loud = noise > 1000,
    name = t.id;
  heat(t, loud ? 25 : 10);
  bheat(t, loud ? 25 : 10);
  casualties(t, (foe / (foe + us)) * (ours ? 0.5 : 1));
  const down = Math.min(p.n, Math.round((us / foe) * p.n * (ours ? 0.5 : 0.25) * (0.4 + R())));
  const dead = rolesOf(p).splice(p.n - down);
  p.n -= down;
  fameUp(alive(t), down * FOLK.fame.kill);
  if (down && t.people.length) {
    // time to search the dead only after an ambush
    const h = {};
    if (ours) for (const r of dead) takeKit(t, newKit(r, p.army, 100 * R()), pick(alive(t)), h);
    observe(t, { kind: 'fact', tone: 'good', text: `We put ${down} of them down.${haulText(h) ? ` Took ${haulText(h)}.` : ''}` });
  }
  if (p.n < 2) {
    p.n = newSquad();
    patrolLost(p, t);
    truth(`${p.id} patrol was wiped out, and replaced a week later.`);
  }
  if (trucks && ours) convoyBroken(p, t, had);
  const other = G.patrols.filter(q => q !== p && dist(q, t) < noise);
  if (other.length) dispatch(t, 300, 'search', 6);
  p.hunt = null;
  t.hunt = null;
  t.run = false;
  t.split = false;
  p.mode = 'rest';
  p.until = G.t + 70;
  p.cut = null;
  p.path = [];
  p.readKey = null;
  t.grace = G.t + 90;
  t.hide = 0;
  const nm = locName(t);
  if (endGroup(t)) {
    log('bad', `${name} has not come back on the air.`, t.rep);
    G.known.lost = G.known.lost || [];
    G.known.lost.push({ id: name, x: t.rep.x, y: t.rep.y, t: G.t });
    truth(`${name} was caught by ${p.id} patrol at ${nm}${read ? ', which had read your message' : ''}.`);
    return;
  }
  observe(t, { kind: 'fact', tone: 'bad', x: t.x, y: t.y, say: 'CONTACT AT', text: `Fight at ${locName(t)}. We broke away.` });
  const q = t.rally || G.camp;
  t.tasks = t.drive ? [] : [t.rally ? { kind: 'move', x: q.x, y: q.y } : { kind: 'return' }];
  t.path = [];
  tryReport(t);
}

// ---------- Contacts ----------
function sayFrom(c, text, o = {}) {
  // a contact speaks. Returns true if the camp or a team with a relay path hears it
  const n = node.contact(c),
    d = CON[c.id],
    freq = o.freq || d.freq,
    sec = airtime(lettersOnly(text).length, 'voice', !c.table);
  let m = -99,
    via = null;
  const camp = node.camp();
  if (campRadio()) {
    m = marginOn(n, camp, 'ham');
    if (m < 3) {
      const p = commPath(n, camp, 3);
      if (p) {
        m = 12;
        via = p;
      }
    }
  }
  const tx = G.nextId++;
  signal(n, freq, sec, c.id, m);
  listeners(n, n.h, RADIO.ham.hi, RADIO.ham.mhz, Math.max(sec, 12), d.voice, tx);
  if (m < 0) return false;
  if (Math.abs(G.camp.freq - freq) > 0.006 && !o.reply) {
    G.missed = { t: G.t, freq };
    return false;
  }
  const clear = clamp(0.72 + m / 25, 0.72, 1),
    out =
      clear >= 0.99
        ? text
        : text
            .split(' ')
            .map(w => (R() < clear ? w : '...'))
            .join(' ');
  const auth = o.auth;
  G.logbook.push({ t: G.t, who: d.voice, freq, key: c.table ? 'our key' : 'in the clear', auth: auth || '', text: out });
  c.heard = true;
  if (!via) addBearing(G.camp, c, Math.max(sec, 12), d.voice, true, tx);
  log('radio', `${d.voice}: "${out}"`);
  return true;
}
function contactStep() {
  for (const c of G.contacts) {
    if (c.reply && G.t >= c.reply.t) {
      const r = c.reply;
      c.reply = null;
      if (sayFrom(c, r.text, { reply: true, auth: r.auth })) {
        if (r.claim) addClaim(c, r.claim);
        c.asks = r.asks || null;
      }
    }
    if (G.t < c.next || (isNight() && R() < 0.7)) continue;
    c.next = G.t + rr(300, 620);
    const d = CON[c.id],
      pl = PLACE[d.place];
    if (!c.heard) {
      if (sayFrom(c, `Anyone on this channel, this is ${d.voice} at ${pl.name}. If you can hear me, answer.`)) {
        log('info', `First contact: ${d.voice}, ${d.who}. Open the radio room to answer.`);
      }
      continue;
    }
    if (c.liar && !c.cell) {
      c.cell = 1;
      const cl = makeClaim(c, 'cell');
      if (sayFrom(c, cl.text)) addClaim(c, cl);
      continue;
    }
    const r = R();
    if (r < 0.45) {
      const cl = makeClaim(c, pick(['cache', 'patrol', 'post']));
      if (cl && sayFrom(c, cl.text)) addClaim(c, cl);
    } else if (r < 0.7 && !c.told) {
      if (sayFrom(c, pick(['We could send you food. Where are you camped?', 'My people want to help. Where should they come?']))) c.asks = 'camp';
    } else if (c.liar && Object.values(G.en.piles).some(p => p.broken && G.t > p.use) && c.slips < 2) {
      const t = G.teams.find(q => !atCamp(q)) || G.teams[0];
      if (t && sayFrom(c, `Tell your ${t.id[0] + t.id.slice(1).toLowerCase()} team to be careful out there.`)) {
        c.slips++;
        c.slip = t.id;
      }
    } else sayFrom(c, pick(['Still here. Nothing new. Out.', 'Cold night. Everyone is holding on.', 'Trucks on the road before dawn. Did not count them.']));
  }
}
function makeClaim(c, kind) {
  if (kind === 'cell') return cellClaim();
  if (kind === 'post') {
    const p = c.liar ? pick(LP_POS.filter(q => !G.posts.some(s => dist(s, q) < 200))) : pick(G.posts),
      a = { x: p.x + rr(-180, 180), y: p.y + rr(-180, 180) };
    return { kind, x: a.x, y: a.y, text: `They have a listening post on the high ground near grid ${gridRef(a)}. Mast and a generator.` };
  }
  if (kind === 'cache') {
    const full = PLACES.filter(p => G.stock[p.id] && p.kind !== 'peak' && Object.values(G.stock[p.id]).reduce((a, b) => a + b, 0) > 3),
      any = PLACES.filter(p => G.stock[p.id] && p.kind !== 'peak');
    const p = pick(c.liar ? any : full);
    if (!p) return null;
    return {
      kind,
      place: p.id,
      x: p.x,
      y: p.y,
      trap: c.liar,
      text: `There are supplies at the ${p.name}. ${c.liar ? 'Road is clear, go today.' : 'Nobody has been through it yet.'}`,
    };
  }
  const about = G.patrols.filter(q => !q.out);
  if (!about.length) return null;
  const p = pick(about),
    at = c.liar ? pick(PLACES.filter(q => dist(q, p) > 1500)) : p;
  return {
    kind: 'patrol',
    x: at.x + rr(-250, 250),
    y: at.y + rr(-250, 250),
    text: `Patrol near ${locName(at)}, ${c.liar ? 4 + ri(5) : p.n} soldiers, this past hour.`,
  };
}
function addClaim(c, cl) {
  G.claims.push({ id: G.nextId++, con: c.id, t: G.t, kind: cl.kind, x: cl.x, y: cl.y, place: cl.place, text: cl.text, verdict: null });
  if (G.claims.length > 30) G.claims.shift();
  if (cl.trap && R() < 0.8) {
    dispatch(cl, 100, 'ambush', rr(20, 60));
    truth(`${CON[c.id].voice} sent you toward ${locName(cl)}, where a patrol was told to wait.`);
  }
}
const ASK = {
  patrol: ['Ask about patrols', 'WHERE ARE THE PATROLS'],
  post: ['Ask about listening posts', 'WHERE ARE THEY LISTENING FROM'],
  cache: ['Ask about supplies', 'WHERE CAN WE FIND SUPPLIES'],
  place: ['Ask them to describe where they are', 'DESCRIBE WHERE YOU ARE'],
  auth: ['Challenge them', 'AUTHENTICATE'],
  meet: ['Say you are coming to meet them', 'WE ARE COMING TO MEET YOU'],
  camp: ['Tell them where the camp is', 'OUR CAMP IS AT GRID'],
  fake: ['Give them a false location', 'OUR CAMP IS AT GRID'],
  no: ['Refuse to say', 'WE WILL NOT SAY WHERE'],
};
const canTalk = c => (inVoice(node.contact(c)) && (c.met || c.heard) ? [node.contact(c)] : campRadio() ? commPath(node.camp(), node.contact(c), 0) : null);
function ask(c, q) {
  const path = canTalk(c);
  if (!path && !campRadio()) return { ok: false, why: manned() ? 'The camp radio has no power.' : 'Nobody is in the radio tent.' };
  if (!path) return { ok: false, why: 'They cannot hear you. More power, a better antenna or a repeater would help.' };
  if (c.reply) return { ok: false, why: 'Wait for their answer.' };
  const d = CON[c.id],
    pl = PLACE[d.place];
  let text = ASK[q][1],
    ch = null,
    fake = null;
  if (q === 'auth') {
    ch = pick(Object.keys(G.table));
    text += ' ' + ch;
  }
  if (q === 'camp') text += ' ' + spell(gridRef(G.camp));
  if (q === 'fake') {
    do fake = pick(PLACES.filter(p => p.kind !== 'town'));
    while (dist(fake, G.camp) < 1800);
    fake = { x: fake.x + rr(-300, 300), y: fake.y + rr(-300, 300) };
    text += ' ' + spell(gridRef(fake));
  }
  // Until you have met, there is no shared key, so this goes out in the clear.
  const tx = transmit(path.slice(0, -1), text, { key: c.table ? G.key : null, method: 'voice', open: true });
  G.logbook.push({
    t: G.t,
    who: 'You to ' + d.voice,
    freq: G.camp.freq,
    key: c.table ? keyOf(G.key).name : 'in the clear',
    auth: ch ? 'challenge ' + ch : '',
    text,
  });
  const say = (text, x = {}) => {
    c.reply = { t: G.t + rr(2, 8), text, ...x };
  };
  c.asks = null;
  if (q === 'auth') {
    const right = c.table || c.stole;
    if (right) {
      if (R() < 0.95) say(`I authenticate ${G.table[ch]}.`, { auth: 'passed' });
    } else if (c.liar)
      say(
        pick([
          'My copy got wet. You know my voice.',
          `I authenticate ${String.fromCharCode(65 + ((G.table[ch].charCodeAt(0) - 64 + ri(20)) % 26))}.`,
          'Let us not do this on the air.',
        ]),
        { auth: 'failed' },
      );
    else say('I do not have your table. Come and see me and bring one.', { auth: 'no table' });
  } else if (q === 'place') {
    const side = pl.dr > 0 ? 'east' : 'west',
      other = side === 'east' ? 'west' : 'east',
      lie = c.liar && R() < 0.75,
      flip = R() < 0.5;
    const s = lie && flip ? other : side,
      church = lie && !flip ? !pl.church : !!pl.church;
    say(
      c.liar && !lie
        ? 'I would rather not describe it on the air.'
        : `We are on the ${s} bank. ${church ? 'There is a church with a steeple.' : 'No church here.'} About ${Math.max(1, pl.n + (c.liar ? ri(9) - 4 : 0))} buildings.`,
    );
  } else if (q === 'local') {
    const a = askLocal(c);
    say(a.text, { auth: a.auth });
  } else if (q === 'resist') {
    if (c.liar) {
      const old = G.claims.find(x => x.con === c.id && x.kind === 'cell'),
        k = old ? null : makeClaim(c, 'cell');
      c.cell = 1;
      say(k ? k.text : old.text, { claim: k });
    } else say(pick(['Not on the air. Ask in Flag Pond, in person.', 'I have heard talk. I would not swear to it, and not on the radio.']));
  } else if (q === 'meet') {
    say(c.liar ? 'Good. Come by the road, it is quicker.' : 'Good. Come through the trees and stay off the road.');
    if (c.liar) {
      dispatch(pl, 120, 'ambush', rr(30, 80));
      truth(`You told ${d.voice} you were coming, so a patrol was sent to wait at ${pl.name}.`);
    }
  } else if (q === 'camp') {
    c.told = 1;
    if (c.liar) {
      G.en.queue.push({ t: G.t + 20, text, sent: G.t });
      truth(`You told ${d.voice} where the camp was.`);
      say('Got it. Help is coming.');
    } else {
      say('Got it. We will send what we can spare.');
      c.giftT = G.t + 1200;
    }
  } else if (q === 'fake') {
    c.told = 1;
    say(c.liar ? 'Got it. Help is coming.' : 'Got it. We will send someone.');
    if (c.liar) {
      dispatch(fake, 300, 'search', 20);
      truth(`You gave ${d.voice} a false location and a patrol went to search it.`);
    }
  } else if (q === 'no') {
    c.told = 1;
    say(
      c.liar
        ? pick(['You can trust me. Just the nearest road, then.', 'Suit yourself. People will go hungry.'])
        : pick(['Smart. I would not say either.', 'Fair enough.']),
    );
  } else {
    const k = R() < 0.75 ? makeClaim(c, q) : null;
    say(k ? k.text : 'I have not seen anything I would swear to.', { claim: k });
  }
  return { ok: true, tx };
}
function sendFree(text, keyId, node0) {
  const n = lettersOnly(applyBook(text)).length;
  if (n < 4) return { ok: false, why: 'Write a longer message.' };
  if (n > 250) return { ok: false, why: 'Too long. Keep it under 250 letters.' };
  if (!campRadio()) return { ok: false, why: manned() ? 'The camp radio has no power.' : 'Nobody is in the radio tent.' };
  const tx = transmit(
    [node.camp()],
    text
      .toUpperCase()
      .replace(/[0-9]/g, d => ' ' + DIGITS[d] + ' ')
      .replace(/[^A-Z ]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
    { key: keyId },
  );
  log('radio', `Sent to nobody in particular: ${tx.text}. ${tx.sec.toFixed(0)} seconds on the air.`);
  return { ok: true, tx };
}
// A channel nobody in the valley uses. Every key comes with its own, so a new key also means a fresh start on the air
const newChannel = id => +(144.2 + ((id * 0.37) % 2.2)).toFixed(2);
// later: put it on the key list, which everyone moves along at six each morning
function newKey(name, cipher, key, later) {
  if (later && G.sched.length >= ONAIR.book) return null;
  const id = G.keys.length + 1,
    k = { id, name, cipher, key, t: G.t, letters: 0, freq: newChannel(id), sec: 0 };
  G.keys.push(k);
  if (later) {
    G.sched.push(k.id);
    const out = G.teams.filter(t => !atCamp(t));
    log('info', `${name} is on the key list.${out.length ? ' ' + out.map(t => t.id).join(' and ') + ' left without it.' : ''}`);
    return k;
  }
  G.key = k.id;
  for (const t of G.teams) if (atCamp(t)) t.key = k.id;
  const out = G.teams.filter(t => !atCamp(t));
  log('info', `New key in use: ${name}.${out.length ? ' ' + out.map(t => t.id).join(' and ') + ' still use the old one until they come home.' : ''}`);
  return k;
}
// Six in the morning: everyone who has the list moves to the next key on it
function keyDay() {
  groupKeyDay();
  for (const t of G.teams) {
    if (!t.ahead && !atCamp(t) && t.sched && t.sched.length) t.key = t.sched.shift();
    t.ahead = false; // whoever turned to it early because of the jamming is on it already
  }
  if (!G.sched.length) return;
  G.key = G.sched.shift();
  const k = keyOf(G.key);
  k.t = G.t;
  const old = G.teams.filter(t => !atCamp(t) && t.key !== G.key);
  log(
    'info',
    `New day, new key: ${k.name}, on ${k.freq.toFixed(2)}.${old.length ? ' ' + old.map(t => t.id).join(' and ') + ' did not have the list, and still use an old one.' : ''}`,
  );
}
// A patrol was waiting where one of your messages said you would be. Kept so you can see which key it happens on
function foreknown(t) {
  log('bad', `A patrol was already waiting for ${t.id}. How did they know?`, t);
  G.warned = true;
  G.known.waited = G.known.waited || [];
  G.known.waited.push({ t: G.t, key: t.key, at: locName(t) });
}
function stopListening(t) {
  t.listen = false;
  const L = t.ears || [];
  if (!L.length) return;
  t.ears = [];
  const n = new Set(L.map(b => b.label)).size;
  observe(t, {
    kind: 'ears',
    list: L,
    tone: 'good',
    x: t.x,
    y: t.y,
    say: 'BEARINGS FROM',
    text: `Took ${L.length} bearing${L.length > 1 ? 's' : ''} on ${n > 1 ? n + ' different stations' : L[0].label}. They are on the wall map.`,
  });
}

// ---------- Decoys: noise that sounds like you, sent from somewhere you are not ----------
function decoyStep(dt) {
  for (const d of G.decoys.slice()) {
    if (G.t > d.end) {
      G.decoys = G.decoys.filter(q => q !== d);
      truth('A decoy ran out of battery.');
      continue;
    }
    if (G.t > d.next) {
      d.next = G.t + rr(...ONAIR.decoy.every);
      const n = { id: 'decoy' + d.id, x: d.x, y: d.y, h: 3, pw: 'hi' },
        sec = rr(...ONAIR.decoy.sec),
        ears = G.posts.filter(p => p.down < G.t && RADIO.ham.hi - loss(n, n.h, p, LP_ANT, RADIO.ham.mhz) - LP_RX > 0).map(p => ({ p }));
      if (ears.length) enemyLocates(n, ears, sec);
      if (campRadio()) signal(n, 145.9, sec, 'us', RADIO.ham.hi - loss(n, n.h, G.camp, campAnt(), RADIO.ham.mhz) - RADIO.ham.rx);
    }
    if (G.patrols.some(p => !p.out && near(p, d, 90)) && R() < dt * ONAIR.decoy.found) {
      G.decoys = G.decoys.filter(q => q !== d);
      truth('A patrol found the decoy and smashed it.');
    }
  }
}

// ---------- A voice you know, asking to be let in ----------
// Someone who was captured calls. Either they got away, or a soldier is standing beside them.
// Only the safe word, and where the signal comes from, tell the two apart.
function callStep() {
  const c = G.call;
  if (c) {
    if (c.reply && G.t > c.reply.t) {
      hearCall(c, c.reply.text);
      c.reply = null;
    }
    if (G.t > c.until) {
      const p = P(c.p);
      G.call = null;
      log('info', `${first(p.id)} has stopped calling.`);
      if (c.real) {
        p.real = 0;
        p.when = G.t + 600;
        p.cap.until = Math.max(p.cap.until, p.when);
        truth(`${p.name} really had got away. Nobody came, and they were caught again.`);
      } else truth(`The call from ${p.name} was made with a soldier standing by.`);
    }
    return;
  }
  const p = G.people.find(q => q.call && q.st === 'captured' && G.t > q.call);
  if (!p) return;
  let at = null;
  const post = pick(G.posts.filter(q => q.down < G.t).concat(G.posts.every(q => q.down >= G.t) ? [PLACE.BRIDGE] : []));
  if (campRadio())
    for (let i = 0; i < 20 && !at; i++) {
      const a = R() * 6.283,
        r = p.real ? rr(1300, 2600) : 40,
        q = { x: post.x + Math.cos(a) * r, y: post.y + Math.sin(a) * r };
      if (inMap(q) && !wetAt(q.x, q.y) && commPath(node.camp(), callNode(q), 0)) at = q;
    }
  if (!at) {
    p.call = G.t + 90;
    p.tries = (p.tries || 0) + 1;
    if (p.tries > 12) {
      p.call = p.tries = p.real = 0;
      p.when = G.t + 600;
      p.cap.until = Math.max(p.cap.until, p.when);
    }
    return;
  }
  p.call = p.tries = 0;
  const N = p.id.toUpperCase(),
    word = p.real && p.safe && R() > ONAIR.slip ? ' ' + p.safe : '';
  G.call = { p: p.id, real: !!p.real, x: at.x, y: at.y, until: G.t + ONAIR.callFor, asked: false, reply: null };
  hearCall(G.call, `THIS IS ${N}. ${pick(['I GOT AWAY FROM THEM.', 'I AM OUT. I RAN.', 'THEY LOST ME IN THE DARK.'])} I AM HURT. TELL ME WHERE TO GO.${word}`);
  log('warn', `${first(p.id)} is calling, and says they got away. Open the radio room to answer, or say nothing.`);
}
const callNode = q => ({ id: 'caller', x: q.x, y: q.y, h: 1.6, kinds: ['ham'], pw: 'hi' });
function hearCall(c, text) {
  if (!campRadio()) return;
  const tx = G.nextId++,
    p = P(c.p);
  const k = keyOf(p.keys[0]);
  signal(callNode(c), k.freq, 20, 'call', 20);
  listeners(c, 1.6, RADIO.ham.hi, RADIO.ham.mhz, 20, first(p.id), tx);
  addBearing(G.camp, c, 20, first(p.id), true, tx);
  G.logbook.push({ t: G.t, who: first(p.id), freq: k.freq, key: k.name, auth: '', text });
  c.heard = text;
}
// what: 'safe' asks for the safe word, 'meet' names a place, 'no' stays silent
function answerCall(what, place) {
  const c = G.call;
  if (!c) return { ok: false, why: 'Nobody is calling.' };
  const p = P(c.p),
    N = p.id.toUpperCase();
  if (what === 'no') {
    c.until = G.t;
    return { ok: true };
  }
  if (c.reply) return { ok: false, why: 'Wait for the answer.' };
  const path = campRadio() && commPath(node.camp(), callNode(c), 0);
  if (!path) return { ok: false, why: campRadio() ? 'They cannot hear you.' : 'The radio is off.' };
  const text = what === 'safe' ? `${N} GIVE THE SAFE WORD` : `${N} GO TO ${place} AND WAIT`;
  transmit(path.slice(0, -1), text, { key: p.keys[0] });
  G.logbook.push({ t: G.t, who: 'You to ' + first(p.id), freq: keyOf(p.keys[0]).freq, key: keyOf(p.keys[0]).name, auth: '', text });
  if (what === 'safe') {
    c.asked = true;
    c.reply = {
      t: G.t + rr(2, 6),
      text: !p.safe
        ? 'WE NEVER AGREED ON ONE. YOU KNOW MY VOICE.'
        : c.real
          ? `${p.safe}. IT IS ${p.safe}. PLEASE HURRY.`
          : pick(['I CAN NOT REMEMBER IT. PLEASE JUST TELL ME WHERE.', 'THERE IS NO TIME FOR THAT.', 'YOU KNOW MY VOICE. WHERE ARE YOU CAMPED']),
    };
    return { ok: true };
  }
  const at = PLACE[place];
  G.call = null;
  if (!c.real) {
    dispatch(at, 120, 'ambush', rr(5, 25));
    truth(`You told ${p.name} to go to ${at.name}. A soldier was listening, and a patrol went there to wait.`);
    return { ok: true };
  }
  p.st = 'ok';
  p.real = 0;
  endTaken(p);
  p.wound = 1440;
  p.ammo = 0;
  const t = addTeam(N, [p.id], null, c);
  Object.assign(t, {
    key: p.keys[0],
    sched: [],
    policy: 'silent',
    away: true,
    grace: G.t + 60,
    tasks: [
      { kind: 'move', x: at.x, y: at.y, how: 'hidden' },
      { kind: 'wait', x: at.x, y: at.y },
      { kind: 'return', how: 'hidden' },
    ],
  });
  heard(t, 'Said they would go');
  t.rep = { x: at.x, y: at.y, t: G.t, note: 'Should be going there' };
  t.plan = [{ kind: 'wait', x: at.x, y: at.y }];
  truth(`${p.name} really had got away, and went to ${at.name} to wait for you.`);
  return { ok: true };
}
// Our own cryptographer attacks our own traffic with the same solver the enemy has.
// cb gets the share of letters recovered, as if the enemy had heard every message clearly.
function testKey(k, cb) {
  const o = G.own[k.id];
  if (!o || !o.c.length) return false;
  S.solve(o.c.slice(-14), k.cipher, r => {
    let ok = 0,
      n = 0;
    r.text.forEach((m, i) =>
      m.forEach((v, j) => {
        n++;
        ok += v === o.p[o.p.length - r.text.length + i][j];
      }),
    );
    cb({ share: ok / n, n: o.c.reduce((a, b) => a + b.length, 0), text: N2A(r.text[r.text.length - 1]) });
  });
  return true;
}
// Works on the enemy's pile for one of their keys. Needs an analyst's time; the cryptographer is quicker.
function attackEnemy(k) {
  if (G.job) return 'Already working on a pile.';
  if (!campPeople().length) return 'Nobody is at camp to work on it.';
  const its = G.intercepts.filter(i => i.k === k);
  if (!its.length) return 'Nothing in this pile.';
  G.job = { k, t: G.t + (campHas('cryptographer') ? 40 : 120), n: its.length };
  return null;
}
function jobStep() {
  if (!G.job || G.job.busy || G.t < G.job.t) return;
  const k = G.job.k,
    its = G.intercepts.filter(i => i.k === k).slice(-14),
    key = G.ekeys[k];
  if (!its.length) {
    G.job = null;
    return;
  }
  G.job.busy = true;
  const g = G;
  S.solve(
    its.map(i => i.c),
    key.cipher,
    r => {
      if (G !== g) return;
      G.job = null;
      let ok = 0,
        n = 0;
      r.text.forEach((m, i) => {
        const real = decipher(its[i].c, key.cipher, key.key);
        m.forEach((v, j) => {
          n++;
          ok += v === real[j];
        });
      });
      if (n && ok / n >= 0.9) gotKey(k, 'worked out');
      else {
        its.forEach((it, i) => (it.out = N2A(r.text[i])));
        log('warn', 'No clean break on that pile. More intercepts on the same frequency would help.');
      }
    },
  );
}
function gotKey(k, how) {
  const key = G.ekeys[k];
  if (key.known) return;
  key.known = true;
  G.intercepts.filter(i => i.k === k).forEach(i => (i.out = i.plain));
  log(
    'good',
    `${how === 'by hand' ? 'You broke the enemy key by hand' : 'The enemy key is ' + how}: ${key.cipher === 'shift' ? 'every letter moved by ' + key.key : key.key}. New traffic on it will be read as it arrives.`,
  );
  G.intercepts
    .filter(i => i.k === k && G.t - i.t < 360)
    .slice(-1)
    .forEach(reveal);
}

// ---------- Camp ----------
function build(id) {
  const b = BUILDS[id],
    cost = Math.max(1, b.parts - (campHas('mechanic') ? 1 : 0));
  if (G.camp.job) return 'The workshop is busy.';
  if (b.cabin && !atCabin()) return 'That can only be built at the cabin.';
  if ((['mast', 'yagi', 'set', 'solar', 'stove'].includes(id) && G.camp[id]) || cabinHas(id)) return 'Already built.';
  if (G.camp.parts < cost || G.camp.batt < b.batt) return `Needs ${cost} parts${b.batt ? ` and ${b.batt} batteries` : ''}.`;
  if (!campPeople().length) return 'Nobody is at camp.';
  G.camp.parts -= cost;
  G.camp.batt -= b.batt;
  G.camp.job = { id, t: G.t + buildTime(id) };
  return null;
}
const buildTime = id => (BUILDS[id].time || 180) * (campHas('mechanic') ? 0.5 : 1) * (atCabin() ? CABIN.bench : 1);
const buildCost = id => Math.max(1, BUILDS[id].parts - (campHas('mechanic') ? 1 : 0));
function campStep(dt) {
  const c = G.camp;
  campKeep(dt);
  lessonStep(dt);
  if (c.job && G.t > c.job.t) {
    const id = c.job.id;
    c.job = null;
    if (id === 'mast') c.mast = true;
    else if (id === 'set') {
      c.set = true;
      c.cond = 100;
    } else if (id === 'yagi') {
      c.yagi = true;
      c.ant = 'yagi';
    } else if (id === 'repeater') c.reps++;
    else if (id === 'decoy') c.decoys++;
    else if (GEAR[id]) c.gear[id]++;
    else if (campBuilt(id));
    else c.radios.ham++;
    log('good', `Workshop: ${BUILDS[id].name.toLowerCase()} finished.`, c);
  }
  if (campRadio()) {
    c.batt = Math.max(0, c.batt - (dt / 1440) * (0.8 + (c.scanner ? 0.4 : 0) + (c.power === 'top' ? 0.8 : 0)));
    if (c.batt <= 0) log('bad', 'The batteries are flat. The camp radio is dead.', c);
  }
  for (const p of G.people)
    if (p.wound > 0 && p.st === 'ok') {
      const t = G.teams.find(q => q.people.includes(p.id));
      if (!t) continue;
      const o = t.station && G.towns.find(q => q.id === t.station),
        home = atCamp(t) || has(t, 'medic') || (o && townHas(o, 'medic'));
      if (home) {
        if (!p.treated && (has(t, 'medic') || c.meds > 0)) {
          if (atCamp(t) && c.meds > 0) c.meds--;
          p.treated = true;
        }
        p.wound -= dt * (p.treated ? 1.5 : 0.6) * (atCamp(t) ? (campHas('medic') ? 2 : 1) * healRate() : 1) * (tradesOf(t, 'nurse') ? FOLK.nurse : 1);
        if (p.wound <= 0) {
          p.wound = 0;
          p.treated = p.eased = false;
          log('good', `${p.name} is fit again.`);
        }
      }
    }
  for (const p of G.people)
    if (p.st === 'captured' && !p.talked && !p.real && G.t > p.when) {
      p.keys = p.keys || [G.key];
      if (core(p) && R() < ONAIR.escape) {
        p.real = 1;
        p.call = G.t + rr(...ONAIR.callAfter) / 4;
        continue;
      }
      p.talked = true;
      fameUp(
        G.people.filter(q => core(q) && q.st === 'ok'),
        FOLK.fame.named,
        true,
      );
      // whoever carried the key list gives away every key on it
      const ks = [...new Set(p.keys)].map(keyOf).filter(Boolean);
      truth(`${p.name} was made to talk. The enemy learned ${ks.map(k => `"${k.name}"`).join(', ')}.`);
      for (const k of ks) {
        k.burned = k.found = true;
        if (k.cipher !== 'pad') crack(pileOf(k), 'by questioning a prisoner', true);
      }
      if (core(p) && R() < ONAIR.baited) p.call = G.t + rr(...ONAIR.callAfter);
      G.contacts.forEach(q => {
        if (q.liar) q.stole = true;
      });
    }
  if (c.move && !raidOn()) {
    const m = c.move;
    if (G.t < m.pack) return;
    const with_ = campTeams();
    let left = TUNE.ours * 0.5 * dt;
    while (left > 0 && m.path.length) {
      const q = m.path[0],
        d = dist(c, q),
        v = left * speedAt(c, q);
      if (v >= d) {
        c.x = q.x;
        c.y = q.y;
        m.path.shift();
        left -= d / Math.max(0.05, v / left);
      } else {
        c.x += ((q.x - c.x) / d) * v;
        c.y += ((q.y - c.y) / d) * v;
        left = 0;
      }
    }
    for (const t of with_) {
      t.x = c.x;
      t.y = c.y;
      heard(t, 'At camp');
    }
    if (!m.path.length) {
      c.move = null;
      if (!(nearCabin(c) && cabinBack())) log('good', `The new camp is set up at ${locName(c)}.`, c);
    }
  }
  for (const q of G.contacts)
    if (q.giftT && G.t > q.giftT) {
      q.giftT = 0;
      c.food += 8;
      log('good', `Two people from ${PLACE[CON[q.id].place].name} left 8 food at the edge of camp.`, c);
    }
}
function moveCamp(at) {
  const c = G.camp;
  if (c.move) return 'Already moving.';
  if (!campPeople().length) return 'Nobody is at camp to move it.';
  const home = atCabin(),
    back = !home && nearCabin(at) && !['burned', 'post'].includes(cabinBelieved());
  if (home && nearCabin(at)) return 'They live there already.';
  if (back) at = CAMP0;
  else if (woodAt(at.x, at.y) < 0.35) return 'Choose somewhere in the trees.';
  const p = findPath(c, at, false),
    left = {};
  for (const k in CABIN.leaves) {
    const keep = Math.floor(c[k] * (1 - CABIN.leaves[k]));
    left[k] = Math.floor(c[k]) - keep;
    c[k] = keep;
  }
  if (home) cabinLeave(left);
  c.mast = c.stove = false;
  c.job = null;
  c.ant = 'wire';
  c.move = { path: p, pack: G.t + 60 };
  if (home) {
    log(
      'warn',
      'We are leaving the cabin. A third of the stores stays in the cellar, and the raised antenna on its roof. The radio is off until the camp is up.',
      c,
    );
    return null;
  }
  log('warn', 'Packing up. A third of the stores and the raised antenna stay behind. The radio is off until the new camp is up.', c);
  return null;
}
// Equipment, handed out at camp
function giveRadio(t, kind) {
  if (!atCamp(t)) return;
  if (t.radio) G.camp.radios[t.radio]++;
  t.radio = null;
  if (kind && G.camp.radios[kind] > 0) {
    G.camp.radios[kind]--;
    t.radio = kind;
    t.charge = 100;
  }
}
function pack(t, item, on) {
  if (!atCamp(t)) return;
  if (item === 'ham') {
    if (on && G.camp.radios.ham > 0) {
      G.camp.radios.ham--;
      t.bag.ham++;
    } else if (!on && t.bag.ham) {
      t.bag.ham--;
      G.camp.radios.ham++;
    }
  }
  if (item === 'rep') {
    if (on && G.camp.reps > 0) {
      G.camp.reps--;
      t.bag.rep++;
    } else if (!on && t.bag.rep) {
      t.bag.rep--;
      G.camp.reps++;
    }
  }
  if (['charge', 'nade', 'smoke', 'trip', 'hatchet', 'fellaxe'].includes(item) || WEARS[item]) {
    if (on && G.camp.gear[item] > 0) {
      G.camp.gear[item]--;
      t.bag[item] = (t.bag[item] || 0) + 1;
    } else if (!on && t.bag[item]) {
      G.camp.gear[item] += t.bag[item];
      t.bag[item] = 0;
    }
  }
  if (item === 'decoy') {
    if (on && G.camp.decoys > 0) {
      G.camp.decoys--;
      t.bag.decoy = (t.bag.decoy || 0) + 1;
    } else if (!on && t.bag.decoy) {
      t.bag.decoy--;
      G.camp.decoys++;
    }
  }
  if (item === 'scanner') {
    if (on && G.camp.scanner) {
      G.camp.scanner = false;
      t.bag.scanner = 1;
    } else if (!on && t.bag.scanner) {
      t.bag.scanner = 0;
      G.camp.scanner = true;
    }
  }
}
function morning() {
  const c = G.camp;
  townDay();
  cabinMorning();
  eatDay();
  folkMorning();
  namedMorning();
  livingDay();
  if (c.hungry > 3) {
    const t = pick(campTeams()),
      p = t && P(pick(t.people));
    if (p) {
      p.st = 'gone';
      t.people = t.people.filter(i => i !== p.id);
      endGroup(t);
      if (c.operator === p.id) c.operator = null;
      log('bad', `${p.name} left in the night.`);
    }
  }
  G.pads = Math.min(8, G.pads + (campHas('cryptographer') ? 1 : 0));
  log('info', `Day ${day()}. ${Math.floor(c.food)} food, ${Math.floor(c.batt)} batteries.`);
}
// What each of your people does for a town they are living in
function townDay() {
  for (const o of G.towns)
    for (const t of stationed(o)) {
      const sk = leads(t).flatMap(p => p.roles);
      o.trust = Math.min(100, o.trust + 18 * leads(t).length + (sk.includes('medic') ? 17 : 0));
      if (sk.includes('mechanic')) {
        t.carry.parts += 2;
        if (!o.radio) {
          o.fix = (o.fix || 0) + 1;
          {
            o.radio = true;
            observe(t, { kind: 'fact', tone: 'good', text: `Got an old ham set working at ${PLACE[o.id].name}.` });
          }
        }
      }
      if (sk.includes('soldier')) o.pool = Math.min(PLACE[o.id].n + 3, o.pool + 1);
      if (sk.includes('scout'))
        for (const p of G.patrols)
          if (dist(p, t) < 2200)
            observe(t, { kind: 'enemy', id: p.id, x: p.x, y: p.y, n: p.n, tone: 'warn', say: 'PATROL NEAR', text: `Patrol of ${p.n} near ${locName(p)}.` });
      observe(t, townNews(o, { say: 'ALL WELL AT', x: t.x, y: t.y }));
    }
}
function lose(why, text) {
  if (G.over) return;
  text = homeWords(text);
  G.over = { win: false, why, text, t: G.t };
  log('bad', text);
}

function step(dt) {
  if (!G || G.over) return;
  const d0 = day(),
    h0 = hour();
  G.t += dt;
  if ((h0 | 0) !== (hour() | 0)) regrade();
  if (h0 < SUN.first && hour() >= SUN.first) {
    keyDay();
    morning();
  }
  if (hour(G.t - dt) < SUN.last && hour() >= SUN.last) log('info', 'Dark. Patrols see less, and so do you.');
  campStep(dt);
  for (const t of G.teams.slice()) if (G.teams.includes(t)) teamStep(t, dt);
  enemyStep(dt);
  trapsStep(dt);
  if (G.over) return;
  folkStep(dt, h0);
  contactStep();
  callStep();
  captiveStep();
  namedStep();
  if (G.over) return;
  livingStep(dt);
  if (G.over) return;
  groupsStep(dt);
  jobStep();
  G.acc = (G.acc || 0) + dt;
  if (G.acc >= 5) {
    G.acc -= 5;
    weatherStep(5);
    paceStep();
    jamStep();
    hoursStep();
    goalStep(5);
    groupsTick();
    for (const t of G.teams) {
      if (t.obs.length) tryReport(t);
    }
  }
  if (!G.people.some(p => core(p) && p.st === 'ok')) lose('people', 'None of your six are left.');
}
