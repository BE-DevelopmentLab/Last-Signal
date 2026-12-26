// The weather over the valley and what it does to people. Rules only, no screen. Numbers are in SKY in data.js, how it looks is in weatherview.js.
// It is worked out from the game's own number (G.seed) and the time, so nothing is saved, nothing is drawn by chance, and an old save has weather too.
// Everyone is under the same sky: rain and fog hide your people from soldiers, and soldiers from your people.
// G.wx = 'fair' switches it off for one game (the story, the firing range, most tests). WX.force holds one kind of weather, for a look at it, or 'fair'.
const WX = { force: null, seed: null, fronts: [], key: '', now: null };

// The same number from 0 to 1 every time for one game, one day and one question
function skyDice(seed, n, what) {
  return mulberry((Math.imul(seed | 0, 48271) ^ Math.imul(n + 11, 7919) ^ Math.imul(what + 3, 104729)) | 0)();
}
// Fronts come over the mountains one after the other: when the rain begins, when it ends, how hard it comes down, and whether it is snow
function frontsTo(seed, t) {
  if (WX.seed !== seed) Object.assign(WX, { seed, fronts: [], key: '' });
  const L = WX.fronts;
  while (!L.length || L[L.length - 1].from < t + 2880) {
    const n = L.length,
      dice = k => skyDice(seed, n, k),
      gap = n ? lerp(...SKY.dry, dice(1)) : lerp(...SKY.first, dice(1)),
      from = (n ? L[n - 1].to : 0) + gap * 60;
    L.push({
      from,
      to: from + lerp(...SKY.lasts, dice(2)) * 60,
      amt: lerp(...SKY.hard, dice(3)),
      snow: dice(4) < SKY.snow.odds[Math.min(n, SKY.snow.odds.length - 1)],
    });
  }
  return L;
}
// From 0 to 1 and back: climbs between a and b, falls between c and d
const hump = (t, a, b, c, d) => clamp((t - a) / (b - a), 0, 1) * clamp((d - t) / (d - c), 0, 1);
const smoothDays = (seed, t, what, every) => {
  const u = t / every,
    i = Math.floor(u),
    f = u - i;
  return lerp(skyDice(seed, i, what), skyDice(seed, i + 1, what), f * f * (3 - 2 * f));
};
const FAIR = { rain: 0, snow: 0, lie: 0, crest: 0, cloud: 0.15, fog: 0, wind: 0.25, wet: 0, temp: 50, top: 0 };
// rain, snow, cloud, fog, wind and wet ground go from 0 to 1. lie, crest: how deep snow lies in the valley and on the crests, 1 is ankle-deep. temp is in °F on the valley floor. top: how high the fog reaches, in metres above the sea
function skyAt(t, seed = G.seed) {
  const h = (t / 60) % 24,
    d = Math.floor(t / 1440),
    L = frontsTo(seed, t);
  let rain = 0,
    snow = 0,
    lie = 0,
    crest = 0,
    freeze = 0,
    cloud = SKY.haze * smoothDays(seed, t, 5, 600),
    wind = 0.1 + 0.3 * smoothDays(seed, t, 6, 420),
    wet = 0,
    chill = 0,
    last = -1e9; // when it last rained
  for (const q of L) {
    if (q.from - SKY.before * 60 > t) break;
    cloud = Math.max(cloud, hump(t, q.from - SKY.before * 60, q.from, q.to, q.to + 200));
    wind = Math.max(wind, 0.75 * q.amt * hump(t, q.from - 200, q.from + 30, q.to, q.to + 420));
    if (t < q.from) break;
    const fall = q.amt * hump(t, q.from, q.from + 45, q.to - 60, q.to);
    if (q.snow) {
      snow = Math.max(snow, fall * lerp(0.6, 1, smoothDays(seed, t, 7, 50)));
      freeze = Math.max(freeze, hump(t, q.from, q.from + 45, q.to, q.to + 600));
      // what has come down by now, and what the sun has left of it since
      const deep = clamp((q.amt * (Math.min(t, q.to) - q.from)) / 60 / SKY.snow.deep, 0, 1),
        gone = t > q.to ? meltHours(q.to, t) : 0;
      lie = Math.max(lie, deep * Math.exp(-gone / SKY.snow.stays[0]));
      crest = Math.max(crest, deep * Math.exp(-gone / SKY.snow.stays[1]));
      if (t > q.to) chill = Math.max(chill, Math.exp(-(t - q.to) / 2400));
      last = Math.min(t, q.to);
      continue;
    }
    rain = Math.max(rain, fall * lerp(0.6, 1, smoothDays(seed, t, 7, 50))); // it comes in showers
    // rain on snow is the end of it
    const wash = Math.exp((-q.amt * (Math.min(t, q.to) - q.from)) / 60 / 4);
    lie *= wash;
    crest *= wash;
    wet = Math.max(wet, clamp((t - q.from) / 60, 0, 1) * clamp(q.amt * 1.6, 0, 1) * (t < q.to ? 1 : Math.exp(-(t - q.to) / (SKY.dries * 60))));
    if (t > q.to) {
      chill = Math.max(chill, Math.exp(-(t - q.to) / 2400)); // colder air comes in behind it
      last = q.to;
    } else last = t;
  }
  // Fog gathers in the low ground before dawn after a still, clear night, and most of all after rain
  const how = skyDice(seed, d, 8),
    strong = lerp(0.6, 1, skyDice(seed, d, 9)),
    odds = d < 1 ? 0 : (d * 1440 + 300 - last) / 60 < 20 ? SKY.fog.damp : SKY.fog.dry,
    fog =
      how < odds ? strong * hump(h, 3.5, 5.5, 7.8 + 1.6 * strong, 9.2 + 1.8 * strong) * clamp(1 - (rain + snow) * 4, 0, 1) * clamp(1.6 - cloud * 1.2, 0, 1) : 0,
    T = SKY.temp;
  let temp =
    T.mean +
    T.off * (2 * smoothDays(seed, t, 10, 2000) - 1) -
    T.fall * d -
    T.front * chill +
    T.swing * (1 - 0.55 * cloud) * Math.cos(((h - 15) * Math.PI) / 12);
  if (rain > 0.02) temp = Math.max(temp, T.rain);
  if (freeze) temp = lerp(temp, Math.min(temp, SKY.snow.cold), freeze);
  return { rain, snow, lie, crest, cloud, fog, wind: Math.max(0, wind * (1 - 0.8 * fog)), wet, temp, top: lerp(...SKY.fog.top, strong) };
}
// Hours of melting between two times: the dark counts for less
function meltHours(a, b) {
  const N = SKY.snow.night,
    sunny = t => {
      const d = Math.floor(t / 1440);
      return d * 600 + clamp(t - d * 1440 - 480, 0, 600); // eight in the morning until six
    };
  return ((b - a) * N + (sunny(b) - sunny(a)) * (1 - N)) / 60;
}
// The weather now. Worked out once for each half minute of the game, because every look at anyone asks for it
function weather() {
  if (!G || G.wx === 'fair' || WX.force === 'fair' || STAGE || (typeof F !== 'undefined' && F.range)) return FAIR;
  const key = G.seed + ':' + Math.floor(G.t * 2) + ':' + WX.force;
  if (key !== WX.key) {
    WX.key = key;
    WX.now = skyAt(G.t);
    if (SKY.force[WX.force]) Object.assign(WX.now, SKY.force[WX.force], WX.force === 'cold' ? { temp: Math.min(WX.now.temp, 34) } : {});
  }
  return WX.now;
}

// ---- What it does ----
// How thick the fog is at one place: it lies in the low ground, and the ridges stand out of it
const fogAt = q => {
  const w = weather();
  return w.fog && w.fog * clamp((w.top - hAt(q.x, q.y)) / SKY.fog.edge, 0, 1);
};
// How far anyone sees between two places, as a share of what it is on a clear day. The thicker end counts
const clearAir = (a, b = a) => {
  const w = weather();
  return w.rain || w.snow || w.fog
    ? (1 - SKY.sight.rain * w.rain) * (1 - SKY.sight.snow * w.snow) * lerp(1, SKY.sight.fog, w.fog ? Math.max(fogAt(a), fogAt(b)) : 0)
    : 1;
};
// How deep snow lies at one place. It stays longest on the crests
const snowAt = q => {
  const w = weather();
  return w.crest && lerp(w.lie, w.crest, clamp((hAt(q.x, q.y) - SKY.snow.low) / (SKY.snow.high - SKY.snow.low), 0, 1));
};
const quieter = () => {
    const w = weather();
    return (1 - SKY.quiet * w.rain) * (1 - SKY.hush[0] * w.snow) * (1 - SKY.hush[1] * w.lie);
  }, // how far a sound carries
  noseIn = () => 1 - SKY.nose * Math.max(weather().rain, weather().snow), // and a scent
  // how fast anyone walks there
  slog = q => (1 - SKY.mud * Math.max(weather().wet * 0.6, weather().rain)) * (1 - SKY.wade * snowAt(q) * (ROAD[pIdx(q.x, q.y)] ? 0.5 : 1)),
  sunLeft = () => 1 - SKY.shade * clamp((weather().cloud - 0.2) / 0.8, 0, 1), // what a solar panel makes
  printsLeft = q => 1 + SKY.soft * weather().wet * (1 - weather().rain) + SKY.plain * snowAt(q); // how deep a boot sinks into wet ground or snow
// Rain takes tracks away, and falling snow covers them
function washTracks(dt) {
  const r = SKY.wash * weather().rain + SKY.fills * weather().snow;
  if (r < 0.001 || !G.tracks.length) return;
  const k = Math.exp(-r * dt);
  for (const q of G.tracks) q.s *= k;
  G.tracks = G.tracks.filter(q => q.s > SKY.gone);
}

// ---- Cold and wet ----
// p.cold goes from 0 to 100, t.soak from 0 to 1. Out in the cold people slow down and fight worse until they have been warm again. It never kills
const coldCost = p => SKY.cold.cost * clamp(((p.cold || 0) - SKY.cold.from) / (100 - SKY.cold.from), 0, 1),
  coldest = t => t.people.reduce((s, i) => Math.max(s, P(i).cold || 0), 0),
  coldWord = p => ((p.cold || 0) < SKY.cold.from ? '' : p.cold < SKY.cold.say ? 'Cold' : p.cold < 85 ? 'Cold to the bone' : 'Freezing');
// 2: by a stove or a fire, or among people. 1: a roof, or their own tent. 0: outdoors
function shelterOf(t) {
  if (atCamp(t)) return warmCamp() ? 2 : 1;
  if (t.station || t.truck || fedByTown(t) || safeHouse(t)) return 2;
  if (t.drive ? typeof houseAt === 'function' && OPEN.length && F.t === t && lead() && houseAt(lead()) : t.still && roofNear(t)) return 1;
  return 0;
}
const roofNear = q =>
  BUILT.some(b => Math.abs(b.x - q.x) < 80 && Math.abs(b.y - q.y) < 80 && Math.hypot(b.x - q.x, b.y - q.y) < Math.hypot(b.w, b.d) + SKY.cold.roof);
const airAt = q => weather().temp - (Math.max(0, hAt(q.x, q.y) - SKY.temp.floor) / 100) * SKY.temp.lapse; // it is colder on the ridges
function coldStep(t, dt) {
  const C = SKY.cold,
    s = shelterOf(t),
    r = weather().rain + SKY.cold.flakes * weather().snow,
    hrs = dt / 60;
  t.soak = clamp((t.soak || 0) + (s || r < 0.02 ? -hrs / (s > 1 ? 2 : C.dries) : (r * hrs * lerp(1, C.leaves, woodAt(t.x, t.y))) / C.soaks), 0, 1);
  const felt = airAt(t) + (s ? C.indoors : t.still ? 0 : C.moving) - C.wet * t.soak,
    was = coldest(t);
  for (const p of t.people.map(P)) {
    const c = p.cold || 0;
    // dry clothes keep the worst off: only the wet get really cold
    p.cold =
      s > 1
        ? Math.max(0, c - C.warms * hrs)
        : felt < C.under
          ? Math.max(c, Math.min(lerp(C.most, 100, t.soak), c + (C.under - felt) * C.rate * hrs))
          : Math.max(0, c - C.back * hrs);
  }
  const now = coldest(t);
  if (now < C.from) t.shiver = 0;
  if (now >= C.say && was < C.say && !t.shiver && !atCamp(t)) {
    t.shiver = 1;
    observe(t, {
      kind: 'fact',
      tone: 'warn',
      x: t.x,
      y: t.y,
      say: 'COLD AND WET AT',
      text: `${t.soak > 0.3 ? 'Soaked and' : 'Too long in the cold, and'} getting slow. We need a roof, or a stove.`,
    });
    tryReport(t);
  }
}

// ---- Every five minutes of the game ----
function weatherStep(dt) {
  washTracks(dt);
  if (weather() !== FAIR) for (const t of G.teams) coldStep(t, dt);
  const k = skyKind();
  if (G.skySaid && k !== G.skySaid && SKY.news[k]) log('info', SKY.news[k]);
  else if (/rain/.test(G.skySaid || '') && !/rain|snow/.test(k)) log('info', SKY.news.stops);
  else if (/snow/.test(G.skySaid || '') && !/rain|snow/.test(k)) log('info', SKY.news.clears);
  G.skySaid = k;
}

// ---- In words ----
function skyKind(w = weather()) {
  return w.rain > 0.65
    ? 'heavy rain'
    : w.rain > 0.08
      ? 'rain'
      : w.snow > 0.65
        ? 'heavy snow'
        : w.snow > 0.08
          ? 'snow'
          : w.fog > 0.3
            ? 'fog'
            : w.cloud > 0.6
              ? 'cloudy'
              : 'clear';
}
const skyWords = () => `${Math.round(weather().temp)}°F, ${skyKind()}${weather().lie > 0.15 && !weather().snow ? ', snow on the ground' : ''}`;
// What someone who has lived here all their life would say about the hours ahead. It is right, but not to the hour
function skyAhead() {
  if (weather() === FAIR || WX.force) return '';
  const when = m => {
      const h = hour(G.t + m);
      return m < 150
        ? 'within a couple of hours'
        : h >= 5 && h < 12
          ? hour() < h && m < 720
            ? 'later this morning'
            : 'tomorrow morning'
          : h >= 12 && h < 18
            ? 'by afternoon'
            : 'tonight';
    },
    find = ok => {
      for (let m = 30; m <= SKY.ahead * 60; m += 30) if (ok(skyAt(G.t + m), hour(G.t + m))) return m;
      return 0;
    },
    now = weather(),
    out = [];
  if (now.snow > 0.08) {
    const m = find(w => w.snow < 0.05);
    out.push(m ? `The snow should stop ${when(m)}. Whoever walks after that leaves a trail.` : 'This snow has set in for the day.');
  } else if (now.rain > 0.08) {
    const m = find(w => w.rain < 0.05);
    out.push(m ? `The rain should stop ${when(m)}.` : 'This rain has set in for the day.');
  } else {
    const m = find(w => w.rain > 0.08 || w.snow > 0.08);
    if (m) out.push(`${skyAt(G.t + m).snow > 0.08 ? 'Snow' : 'Rain'} is coming ${when(m)}.`);
  }
  if (now.fog > 0.3) out.push('The fog will lift when the sun gets to it.');
  else if (find(w => w.fog > 0.3)) out.push('Fog is likely in the low ground before dawn.');
  let low = 99;
  for (let m = 0; m <= SKY.ahead * 60; m += 60) if (isNight(G.t + m)) low = Math.min(low, skyAt(G.t + m).temp);
  if (low < SKY.cold.night) out.push(`A cold night ahead, near ${Math.round(low)}°F.`);
  return out.join(' ') || 'It should stay dry.';
}
