// Weather, and what it does to people and soldiers, without a screen: node weather.test.js
const L = require('./load.js')(
  ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js', 'ballistics.js', 'fight.js'],
  `({WX,SKY,F,PLACE,W,FAIR,skyAt,skyKind,skyAhead,skyWords,weather,frontsTo,fogAt,clearAir,quieter,slog,weatherStep,coldStep,coldCost,shelterOf,newGame,step,fitGame,order,teamOf,visR,snowAt,printsLeft,meltHours,seesFoe,hearRange,spotRange,nerve,dist,hAt,woodAt,wetAt,riverD,BUILT,abed:typeof abed==='function'?abed:null,isNight,fEnter})`,
  true,
);
const { WX, SKY, PLACE } = L;
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const fresh = (seed = 5, force = null) => {
  WX.force = force;
  const G = L.newGame(seed);
  for (const p of G.patrols) Object.assign(p, { out: 1e9, x: -9000, y: -9000 });
  return G;
};
const person = (G, id) => G.people.find(p => p.id === id);
// an open and a wooded spot, away from every roof
const spot = (ok, from) => {
  for (let i = 0; i < 4000; i++) {
    const q = { x: from.x + Math.cos(i) * (500 + i / 3), y: from.y + Math.sin(i) * (500 + i / 3) };
    if (q.x < 300 || q.y < 300 || q.x > L.W - 300 || q.y > L.W - 300 || L.riverD(q.x, q.y) < 60) continue;
    if (!L.BUILT.some(b => L.dist(b, q) < 300) && ok(q)) return q;
  }
  throw new Error('no such spot');
};

{
  // the sky by itself
  const T = {},
    S = [];
  let n = 0,
    jump = 0,
    wrong = 0,
    dayOne = true,
    both = 0,
    upside = 0;
  const white = [];
  for (let s = 1; s <= 40; s++) {
    let was = null,
      days = 0;
    for (let t = 450; t < 1440 * 12; t += 10) {
      const w = L.skyAt(t, s * 7919),
        k = L.skyKind(w);
      T[k] = (T[k] || 0) + 1;
      n++;
      for (const q of ['rain', 'snow', 'lie', 'crest', 'cloud', 'fog', 'wind', 'wet']) if (!(w[q] >= 0 && w[q] <= 1)) wrong++;
      if (was)
        jump = Math.max(
          jump,
          Math.abs(w.rain - was.rain),
          Math.abs(w.fog - was.fog),
          Math.abs(w.snow - was.snow),
          Math.abs(w.lie - was.lie),
          Math.abs(w.temp - was.temp) / 40,
        );
      if (t < 1080 && (w.rain > 0.02 || w.snow > 0.02 || w.fog)) dayOne = false;
      if (w.rain > 0.05 && w.snow > 0.05) both++;
      if (w.lie > w.crest + 1e-9) upside++;
      if (w.lie > 0.25) days += 10 / 1440;
      was = w;
    }
    white.push(days);
    S.push(L.frontsTo(s * 7919, 1440 * 12).filter(q => q.from < 1440 * 12).length);
  }
  const share = k => (T[k] || 0) / n,
    rain = share('rain') + share('heavy rain'),
    snow = share('snow') + share('heavy snow');
  check('every part of the weather stays from 0 to 1', !wrong);
  check('nothing changes from one moment to the next', jump < 0.35, jump.toFixed(2));
  check('the first day is dry and without fog', dayOne);
  check('it rains some of the time', rain > 0.03 && rain < 0.15, (rain * 100).toFixed(0) + '%');
  check('and snows some of the time', snow > 0.03 && snow < 0.15 && !both, (snow * 100).toFixed(0) + '%');
  check('snow lies for days in some games, and for none in others', white.some(n => n > 3) && white.some(n => n < 1), white.map(n => n.toFixed(0)).join());
  check('it stays longest on the crests, and is gone in the end', !upside);
  check('there is fog some mornings', share('fog') > 0.03 && share('fog') < 0.15, (share('fog') * 100).toFixed(0) + '%');
  check('several rains in twelve days', Math.min(...S) >= 2 && Math.max(...S) <= 9, `${Math.min(...S)} to ${Math.max(...S)}`);
  const a = JSON.stringify(L.skyAt(5000, 77));
  L.skyAt(5000, 78);
  L.skyAt(90000, 77);
  check('the same game always has the same weather', JSON.stringify(L.skyAt(5000, 77)) === a);
}
{
  // it draws nothing by chance, so a game without weather is the same game as before
  const G = fresh(5),
    rs = G.rs;
  for (let t = 0; t < 4000; t += 7) {
    G.t = t;
    L.weather();
    L.skyAhead();
  }
  check('looking at the sky changes nothing', G.rs === rs);
}
{
  // sight and sound
  const G = fresh(5, 'clear'),
    t = L.teamOf('BRAD'),
    low = spot(q => L.hAt(q.x, q.y) < 780 && L.woodAt(q.x, q.y) < 0.2, PLACE.FLAGPOND),
    high = spot(q => L.hAt(q.x, q.y) > 1100, PLACE.LOOKOUT);
  Object.assign(t, low);
  G.t = 12 * 60;
  const p = { x: low.x + 100, y: low.y, mode: 'route' },
    m = { id: 'brad', x: low.x, y: low.y, v: 15.5 },
    look = () => {
      WX.key = '';
      return { see: L.visR(p, t), hear: L.hearRange({}, m), nose: L.hearRange({ dog: 1 }, { ...m, v: 0 }), slog: L.slog(low) };
    },
    clear = look();
  WX.force = 'storm';
  const storm = look();
  check('rain hides', storm.see < clear.see * 0.8 && storm.see > clear.see * 0.6, `${clear.see.toFixed(0)} to ${storm.see.toFixed(0)} m`);
  check('rain covers the sound of steps', storm.hear < clear.hear * 0.6, `${clear.hear.toFixed(0)} to ${storm.hear.toFixed(0)}`);
  check('a dog smells less', storm.nose < clear.nose);
  check('mud slows people down', storm.slog < 0.95 && clear.slog === 1);
  WX.force = 'fog';
  const fog = look();
  check('nobody sees far in fog', fog.see < clear.see * 0.4, `${fog.see.toFixed(0)} m`);
  check('but they hear as well as ever', fog.hear === clear.hear);
  check('the ridges stand out of it', L.fogAt(low) === 1 && L.fogAt(high) === 0 && L.clearAir(high) === 1);
  check('nobody on a ridge sees down into it', L.clearAir(high, low) < 0.4 && L.clearAir(low, high) === L.clearAir(high, low));
}
{
  // snow
  const G = fresh(5, 'clear'),
    t = L.teamOf('BRAD'),
    low = spot(q => L.hAt(q.x, q.y) < 780 && L.woodAt(q.x, q.y) < 0.2, PLACE.FLAGPOND),
    high = spot(q => L.hAt(q.x, q.y) > 1200, PLACE.LOOKOUT);
  Object.assign(t, low);
  G.t = 12 * 60;
  const p = { x: low.x + 100, y: low.y, mode: 'route' },
    m = { id: 'brad', x: low.x, y: low.y, v: 15.5 },
    look = k => {
      WX.force = k;
      WX.key = '';
      return { see: L.visR(p, t), hear: L.hearRange({}, m), slog: L.slog(low), print: L.printsLeft(low) };
    },
    clear = look('clear'),
    after = look('white'),
    snow = look('snow');
  check('falling snow hides and muffles', snow.see < clear.see * 0.8 && snow.hear < clear.hear * 0.75, `${snow.see.toFixed(0)} m, ${snow.hear.toFixed(0)}`);
  check('once it stops people see as far as ever', after.see === clear.see);
  check('deep snow is slow going', after.slog < 0.88 && after.slog > 0.75, after.slog.toFixed(2));
  check('and every step shows', after.print > clear.print * 1.6, after.print.toFixed(2));
  Object.assign(SKY.force.white, { lie: 0.2 });
  look('white');
  check('there is more of it up high', L.snowAt(high) > L.snowAt(low) * 2);
  Object.assign(SKY.force.white, { lie: 0.9 });
  const trail = k => {
    look(k);
    G.tracks = [{ id: 'BRAD', x: 1, y: 1, t: G.t, s: 1, cut: 0 }];
    for (let i = 0; i < 12; i++) L.weatherStep(5);
    return G.tracks.length ? G.tracks[0].s : 0;
  };
  check('snow that falls covers a trail, snow that lies keeps it', trail('snow') < 0.45 && trail('white') === 1, trail('snow').toFixed(2) + ' after an hour');
  check('it melts by day more than by night', L.meltHours(1440 + 600, 1440 + 960) > 1.7 * L.meltHours(1440 + 1200, 1440 + 1560));
  look('white');
  check('the clock says that it lies', /snow on the ground/.test(L.skyWords()), L.skyWords());
}
{
  // tracks
  const G = fresh(5, 'storm'),
    lay = () => (G.tracks = [{ id: 'BRAD', x: 1, y: 1, t: G.t, s: 1, cut: 0 }]);
  lay();
  for (let i = 0; i < 6; i++) L.weatherStep(5);
  const half = G.tracks[0].s;
  for (let i = 0; i < 30; i++) L.weatherStep(5);
  check('heavy rain washes tracks out', half < 0.6 && !G.tracks.length, half.toFixed(2) + ' after half an hour');
  WX.force = 'clear';
  lay();
  for (let i = 0; i < 40; i++) L.weatherStep(5);
  check('dry weather leaves them', G.tracks[0].s === 1);
}
{
  // cold
  const night = (force, set, hrs = 10) => {
    const G = fresh(5, force),
      t = L.teamOf('EMILY'),
      q = spot(o => L.woodAt(o.x, o.y) > 0.6 && L.hAt(o.x, o.y) > 1100, PLACE.LOOKOUT);
    Object.assign(t, q, { still: 1, soak: 0 });
    G.t = 1440 + 20 * 60;
    if (set) set(G, t);
    for (let i = 0; i < hrs * 12; i++) {
      G.t += 5;
      L.coldStep(t, 5);
    }
    return { c: person(G, 'emily').cold || 0, p: person(G, 'emily'), t, G };
  };
  const dry = night('cold'),
    three = night('cold', null, 58),
    wet = night('storm', G => (G.t = 1440 + 14 * 60), 16),
    roof = night('cold', (G, t) => {
      const b = L.BUILT.find(o => o.at === 'FARM');
      Object.assign(t, { x: b.x, y: b.y });
    }),
    home = night('storm', (G, t) => {
      Object.assign(t, { x: G.camp.x, y: G.camp.y });
      person(G, 'emily').cold = 90;
    });
  check('a cold night out wears people down', dry.c > 25 && dry.c < 60, dry.c.toFixed(0));
  check('dry clothes keep the worst off', three.c <= SKY.cold.most, three.c.toFixed(0));
  check('a wet night is much worse', wet.c > dry.c + 15 && wet.t.soak > 0.8, wet.c.toFixed(0));
  check('and they say so, once', wet.t.obs.filter(o => /Soaked/.test(o.text)).length === 1);
  check('a roof helps', roof.c < dry.c * 0.75, roof.c.toFixed(0));
  check('the stove in the cabin warms them', home.c === 0);
  check(
    'cold people fight worse, and nobody dies of it',
    L.nerve(wet.p) < L.nerve(home.p) * 0.97 && L.coldCost(wet.p) <= SKY.cold.cost && wet.p.st === 'ok' && !wet.p.wound,
  );
  const camp = night('cold', (G, t) => {
    G.cabin.st = 'left';
    Object.assign(t, { x: G.camp.x, y: G.camp.y });
  });
  check('a camp without a fire is no better than a cold barn', camp.c > 0, camp.c.toFixed(0));
}
{
  // in words, and in a real game
  const G = fresh(7919);
  let rained = 0,
    said = 0,
    right = 0,
    asked = 0;
  for (let i = 0; i < 1440 * 2 * 6; i++) {
    L.step(0.5);
    if (G.over) break;
    if (L.weather().rain > 0.1) rained++;
    if (i % 480 === 0) {
      const soon = /(Rain|Snow) is coming within a couple of hours/.test(L.skyAhead());
      if (soon) {
        asked++;
        for (let m = 0; m < 150; m += 10)
          if (Math.max(L.skyAt(G.t + m).rain, L.skyAt(G.t + m).snow) > 0.08) {
            right++;
            break;
          }
      }
    }
  }
  said = G.log.filter(l => /begun to rain|raining hard/.test(l.text)).length;
  check('rain comes in a real game, and is told', rained > 60 && said > 0 && said < 20, `${said} times`);
  check('what the sky promises comes true', right === asked, `${right} of ${asked}`);
  check('the clock can say it', /^-?\d+°F, [a-z, ]+$/.test(L.skyWords()), L.skyWords());
  const s = JSON.parse(JSON.stringify(G));
  for (const p of s.people) delete p.cold;
  for (const t of s.teams) delete t.soak;
  delete s.skySaid;
  L.fitGame(s);
  check('older saves need nothing', L.skyAt(s.t, s.seed).temp > 0);
  G.wx = 'fair';
  check('the story and the range have fair weather', L.weather() === L.FAIR);
}
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
