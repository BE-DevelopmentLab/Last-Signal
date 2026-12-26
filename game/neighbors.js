// The people of the towns, and your own at camp, going about their day while you are close to them on foot: jobs, walks, talk among themselves
// and talk with you. Rules only, nothing here draws: neighborsview.js shows them. Numbers and words are in DAILY and TALK in data.js.
// Where they stand is not saved. G.said is: for each town, what each of them has told you and when.
const LIVES = { s: 0, sets: new Map(), game: null, at: -1e9 };
const oneOf = L => L[Math.floor(Math.random() * L.length)],
  span = ([a, b]) => a + Math.random() * (b - a);

// ---- The ground they walk on ----
// Squares of 6 m round the middle of a place: which are clear, and which of those can be reached from each other
const STEP = 6;
function clearGround(c, R) {
  const n = Math.ceil((R * 2) / STEP),
    N = { n, x0: c.x - R, y0: c.y - R, ok: new Uint8Array(n * n).fill(1), part: new Int16Array(n * n) },
    at = (i, j) => ({ x: N.x0 + (i + 0.5) * STEP, y: N.y0 + (j + 0.5) * STEP });
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const q = at(i, j);
      if (wetAt(q.x, q.y) || !inMap(q)) N.ok[j * n + i] = 0;
    }
  const shut = (x, y, r, hit) => {
    for (let j = Math.max(0, Math.floor((y - r - N.y0) / STEP)); j <= Math.min(n - 1, Math.floor((y + r - N.y0) / STEP)); j++)
      for (let i = Math.max(0, Math.floor((x - r - N.x0) / STEP)); i <= Math.min(n - 1, Math.floor((x + r - N.x0) / STEP)); i++) {
        const q = at(i, j);
        if (hit(q.x - x, q.y - y)) N.ok[j * n + i] = 0;
      }
  };
  for (const b of SOLIDS) {
    const r = Math.hypot(b.w, b.d) + 3;
    if (Math.abs(b.x - c.x) > R + r || Math.abs(b.y - c.y) > R + r) continue;
    const k = Math.cos(b.r),
      s = Math.sin(b.r);
    shut(b.x, b.y, r, (dx, dy) => Math.abs(dx * k - dy * s) < b.w + 2.4 && Math.abs(dx * s + dy * k) < b.d + 2.4);
  }
  for (const q of stemList(c, R)) shut(q[0], q[1], q[2] + 2, (dx, dy) => Math.hypot(dx, dy) < q[2] + 2);
  let k = 0;
  for (let a = 0; a < n * n; a++) {
    if (!N.ok[a] || N.part[a]) continue;
    k++;
    const L = [a];
    N.part[a] = k;
    while (L.length) {
      const q = L.pop(),
        i = q % n;
      for (const [b, fine] of [
        [q - 1, i > 0],
        [q + 1, i < n - 1],
        [q - n, q >= n],
        [q + n, q < n * (n - 1)],
      ])
        if (fine && N.ok[b] && !N.part[b]) {
          N.part[b] = k;
          L.push(b);
        }
    }
  }
  return N;
}
// The clear square closest to a spot, or -1
function squareAt(N, p) {
  const i0 = Math.floor((p.x - N.x0) / STEP),
    j0 = Math.floor((p.y - N.y0) / STEP);
  let best = -1,
    bd = 1e9;
  for (let j = Math.max(0, j0 - 3); j <= Math.min(N.n - 1, j0 + 3); j++)
    for (let i = Math.max(0, i0 - 3); i <= Math.min(N.n - 1, i0 + 3); i++) {
      const d = Math.hypot(i - i0, j - j0);
      if (N.ok[j * N.n + i] && d < bd) {
        bd = d;
        best = j * N.n + i;
      }
    }
  return best;
}
const partOf = (N, p) => {
  const a = squareAt(N, p);
  return a < 0 ? 0 : N.part[a];
};
// Corners of a way from a to b, or null
function wayThrough(N, a, b) {
  const n = N.n,
    from = squareAt(N, a),
    to = squareAt(N, b);
  if (from < 0 || to < 0 || N.part[from] !== N.part[to]) return null;
  const ti = to % n,
    tj = (to / n) | 0,
    far = q => Math.hypot((q % n) - ti, ((q / n) | 0) - tj),
    g = new Map([[from, 0]]),
    up_ = new Map(),
    done = new Set(),
    open = [[far(from), from]], // a heap, least first
    push = e => {
      let i = open.push(e) - 1;
      for (let u; i && open[(u = (i - 1) >> 1)][0] > e[0]; i = u) open[i] = open[u];
      open[i] = e;
    },
    pop = () => {
      const top = open[0],
        e = open.pop();
      if (!open.length) return top;
      let i = 0;
      for (;;) {
        let k = i * 2 + 1;
        if (k >= open.length) break;
        if (k + 1 < open.length && open[k + 1][0] < open[k][0]) k++;
        if (open[k][0] >= e[0]) break;
        open[i] = open[k];
        i = k;
      }
      open[i] = e;
      return top;
    };
  while (open.length) {
    const q = pop()[1];
    if (q === to) break;
    if (done.has(q)) continue;
    done.add(q);
    const i = q % n,
      j = (q / n) | 0;
    for (let y = -1; y <= 1; y++)
      for (let x = -1; x <= 1; x++) {
        if ((!x && !y) || i + x < 0 || j + y < 0 || i + x >= n || j + y >= n) continue;
        const o = q + x + y * n;
        if (!N.ok[o] || (x && y && (!N.ok[q + x] || !N.ok[q + y * n]))) continue;
        const v = g.get(q) + Math.hypot(x, y);
        if (v >= (g.get(o) ?? 1e9)) continue;
        g.set(o, v);
        up_.set(o, q);
        push([v + far(o), o]);
      }
  }
  if (to !== from && !up_.has(to)) return null;
  const L = [];
  for (let q = to; q !== from; q = up_.get(q)) L.unshift({ x: N.x0 + ((q % n) + 0.5) * STEP, y: N.y0 + (((q / n) | 0) + 0.5) * STEP });
  // straight on wherever nothing stands in between
  const free = (a, b) => {
      const d = dist(a, b);
      for (let s = 0; s <= d; s += STEP / 3) {
        const i = Math.floor((lerp(a.x, b.x, s / (d || 1)) - N.x0) / STEP),
          j = Math.floor((lerp(a.y, b.y, s / (d || 1)) - N.y0) / STEP);
        if (i < 0 || j < 0 || i >= n || j >= n || !N.ok[j * n + i]) return false;
      }
      return true;
    },
    out = [];
  let at = a,
    k = 0;
  while (k < L.length) {
    let far_ = k;
    for (let i = Math.min(L.length - 1, k + 30); i > k; i--)
      if (free(at, L[i])) {
        far_ = i;
        break;
      }
    out.push((at = L[far_]));
    k = far_ + 1;
  }
  return out;
}

// ---- What there is to do, and who lives here ----
const LOOKS = [
  ['volnone', 'm'],
  ['volnone2', 'w'],
  ['volrifle', 'm'],
  ['volshotgun', 'w'],
  ['volpistol', 'm'],
];
// A place to work: where to stand, which way to face, and the thing worked on
const spotFor = (job, p, h, x = {}) => ({ job, x: p.x, y: p.y, h, by: null, ...x });
function townJobs(p, homes) {
  const L = [],
    dry = q => !onBuilt(q.x, q.y, 3) && !inWall(q.x, q.y, 2) && riverD(q.x, q.y) > RIVER_W + 5 && roadD(q.x, q.y) > 13;
  for (const o of homes) {
    const { b, w, d, i } = o,
      front = d + (STRUCT[b.kind].porch || 0),
      add = (job, u, v, turn, x) => {
        const q = spotIn(b, u, v);
        if (dry(q)) L.push(spotFor(job, q, b.r + turn, { home: i, ...x }));
      };
    add('chop', -w - 3.6, -d * 0.3, Math.PI / 2, { prop: 'block' });
    // the washing line and the gas tank stand where yards() in places.js puts them
    if (!(i % 2)) add('hang', -w * 0.2, -d - 4.6, 0);
    else add('hoe', -w * 0.4, -d - 4.4, Math.PI, { prop: 'garden' });
    add('sweep', o.plan.door[0], front + 1, Math.PI);
    add('sit', w * 0.62, front + 0.8, 0, { prop: 'stool' });
    add('mend', -w * 0.6, front + 2.7, Math.PI);
  }
  BUILT.forEach((b, i) => {
    if (b.at !== p.id) return;
    if (b.kind === 'cemetery') for (const u of [-0.5, 0.4]) L.push(spotFor('grave', spotIn(b, (b.w / LIFE) * u, b.d / LIFE + 1), b.r + Math.PI));
    if (b.kind === 'church') L.push(spotFor('stand', spotIn(b, 2.4, b.d / LIFE + 4), b.r));
  });
  if (p.id === GOALS.town) {
    const n = SIGNS.NOTICES,
      r = SIGNS.RATIONS,
      by = (s, u, v) => ({ x: s.x + (Math.cos(s.r) * u + Math.sin(s.r) * v) * LIFE, y: s.y + (Math.cos(s.r) * v - Math.sin(s.r) * u) * LIFE });
    for (const u of [-0.7, 0.8]) L.push(spotFor('read', by(n, u, 1.7), n.r + Math.PI));
    // along the rope that runs off to one side of the table
    for (let k = 0; k < 4; k++) L.push(spotFor('queue', by(r, -1.2 - k * 1.15, 1.9), k ? r.r + Math.PI / 2 : r.r + Math.PI));
  }
  const n = roadNear(p);
  if (n.d < 250)
    for (const s of [-1, 1]) L.push(spotFor('stand', { x: n.x + Math.cos(n.h) * s * 17, y: n.y - Math.sin(n.h) * s * 17 }, n.h - (s * Math.PI) / 2));
  // two spots on the bank of the closest creek
  const bank = [];
  for (let r = 40; r < DAILY.area - 20 && bank.length < 2; r += 8)
    for (let a = 0; a < 40 && bank.length < 2; a++) {
      const q = { x: p.x + Math.cos(a * 0.157) * r, y: p.y + Math.sin(a * 0.157) * r },
        e = riverD(q.x, q.y) - RIVER_W;
      if (e < 2 || e > 6 || roadD(q.x, q.y) < 20 || onBuilt(q.x, q.y, 6) || bank.some(o => dist(o, q) < 70)) continue;
      let h = 0,
        low = 1e9;
      for (let k = 0; k < 16; k++) {
        const v = riverD(q.x + Math.sin(k * 0.393) * 6, q.y + Math.cos(k * 0.393) * 6);
        if (v < low) [low, h] = [v, k * 0.393];
      }
      bank.push(spotFor('water', q, h));
    }
  return L.concat(bank);
}
// Jobs round the fire, and a watch at the edge. The radio is in the tent
function campJobs(c) {
  const at = (x, y) => ({ x: c.x + x, y: c.y + y }),
    L = [];
  // on the two logs by the fire, see campBuild() in build.js, which is drawn at 0.8 on foot
  for (const [x, y, job] of [
    [-3.4, 8.8, 'sit'],
    [1.8, 8.8, 'clean'],
    [-9.6, -4.8, 'clean'],
    [-9.6, 0.2, 'sit'],
  ])
    L.push(spotFor(job, at(x, y), Math.atan2(-x, -y)));
  L.push(spotFor('cook', at(4, -5), Math.atan2(-4, 5)));
  L.push(spotFor('chop', at(-34, 10), 0.6, { prop: 'block' }));
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257 + 1.1,
      q = at(Math.sin(a) * 62, Math.cos(a) * 62);
    L.push(spotFor('guard', q, a));
  }
  return L.filter(q => !inWall(q.x, q.y, 2) && !wetAt(q.x, q.y) && !(atCabin() && boxD(CABIN_AT, q) < 16));
}
// Everyone in one town, or everyone at camp who is not with you. Made when you come near, and kept while you are about
function peopleSet(id) {
  let S_ = LIVES.sets.get(id);
  if (S_) return S_;
  const camp = id === 'CAMP',
    p = camp ? { x: G.camp.x, y: G.camp.y } : PLACE[id],
    homes = camp ? [] : HOUSES.filter(h => h.b.at === id && /^(farmA|farmB|trailer)$/.test(h.b.kind) && ownerOf(h) !== 'empty');
  S_ = { id, camp, x: p.x, y: p.y, nav: clearGround(p, camp ? 120 : DAILY.area), jobs: camp ? campJobs(p) : townJobs(p, homes), people: [], chats: [], homes };
  LIVES.sets.set(id, S_);
  if (camp) return S_;
  // the same names and faces in every game, and no name twice in the valley
  const r = mulberry([...id].reduce((s, c) => s * 31 + c.charCodeAt(0), 7) | 0),
    sexOf = (p, k) => LOOKS[(k + p.n) % LOOKS.length][1],
    used = { m: 0, w: 0 };
  for (const q of PLACES) {
    if (q.id === id) break;
    if (q.kind === 'town') for (let k = 0; k < q.n; k++) used[sexOf(q, k)]++;
  }
  for (let k = 0; k < p.n; k++) {
    const [who, sex] = LOOKS[(k + p.n) % LOOKS.length],
      name = TALK.names[sex][used[sex]++ % TALK.names[sex].length],
      o = homes.length ? homes[k % homes.length] : null,
      door = o ? spotIn(o.b, o.plan.door[0], o.d + 0.2) : { x: p.x + 20, y: p.y },
      step_ = o ? spotIn(o.b, o.plan.door[0], o.d + (STRUCT[o.b.kind].porch || 0) + 0.9) : door;
    const m = {
      town: id,
      k,
      name,
      sex,
      who,
      home: o ? o.i : -1,
      door,
      step: step_,
      tall: 0.94 + r() * 0.09,
      sp: lerp(...DAILY.walk, r()),
      late: r() * DAILY.out,
    };
    Object.assign(m, { x: step_.x, y: step_.y, h: 0, v: 0, path: [], job: null, at: null, until: 0 });
    S_.people.push(m);
  }
  for (const m of S_.people) settle(S_, m);
  return S_;
}
// Puts someone in the middle of what they are doing, as they would be when you come upon them
function settle(S_, m) {
  if (abed(m)) return void goIn(m);
  nextJob(S_, m, true);
  if (!m.path.length) return;
  const to = m.path[m.path.length - 1];
  if (m.job !== 'home' && Math.random() < 0.7) {
    Object.assign(m, { x: to.x, y: to.y, path: [] });
    arrive(S_, m);
    m.until = LIVES.s + Math.random() * (m.until - LIVES.s);
  } else {
    const q = m.path[Math.floor(Math.random() * m.path.length)];
    m.path = m.path.slice(m.path.indexOf(q));
    Object.assign(m, { x: q.x, y: q.y });
  }
}
// People stay in after dark, because there is a curfew, and out of the rain and snow
const abed = m =>
  !m.id && (Math.max(weather().rain, weather().snow) > SKY.indoors || hour() < SUN.first + m.late || hour() > SUN.last - DAILY.out + m.late * 0.8);
const goIn = m =>
  Object.assign(m, {
    in: true,
    x: m.door.x,
    y: m.door.y,
    path: [],
    job: 'home',
    v: 0,
    low: false,
    carry: null,
    until: Math.max(m.fear || 0, LIVES.s + span(DAILY.jobs.home.secs)),
  });
const townsfolk = p => peopleSet(p.id).people,
  gone = m => {
    const n = m.town && (G.said[m.town] || {})[m.k];
    return !!n && (!!n.dead || (n.hurt || -1e9) > G.t - 14400);
  },
  outside = p => townsfolk(p).filter(m => !m.in && !m.down && !gone(m));
const doingNow = m =>
  m.fear > LIVES.s
    ? 'running for cover'
    : m.path.length && m.job !== 'chat'
      ? m.carry
        ? 'carrying water'
        : m.job === 'home'
          ? 'on the way home'
          : 'out walking'
      : (DAILY.jobs[m.job] || DAILY.jobs.stand).doing;

// ---- Going about ----
const leaveSpot = m => {
  if (m.at && m.at.by === m) m.at.by = null;
  m.at = null;
};
function setOff(S_, m, to, job, then = []) {
  const way = wayThrough(S_.nav, m, to);
  if (!way) return false;
  leaveSpot(m);
  // the last square is not quite the spot
  m.path = [...way.slice(0, -1), { x: to.x, y: to.y }, ...then];
  m.job = job;
  m.low = false;
  m.until = LIVES.s + 120;
  return true;
}
const goHome = (S_, m) => setOff(S_, m, m.step, 'home', [m.door]) || (m.until = LIVES.s + 6);
function nextJob(S_, m, first_) {
  m.in = false;
  if (m.id === G.camp.operator && S_.camp) {
    // whoever has the radio stays by it
    leaveSpot(m);
    Object.assign(m, { ...radioSeat(), job: 'radio', path: [], v: 0, low: false, until: LIVES.s + 900 });
    return;
  }
  if (m.job === 'radio') Object.assign(m, atCabin() ? cabinSpot([0, 7.6]) : { x: S_.x + 14, y: S_.y + 8 }, { job: null }); // up from the radio, and out of the door
  if (m.carry) {
    m.carry = null;
    if (m.job === 'water' && setOff(S_, m, m.step, 'pour')) return void (m.carry = 'bucket');
  }
  if (!S_.camp && m.job !== 'home' && !first_ && Math.random() < DAILY.inside && goHome(S_, m)) return;
  if (!first_ && Math.random() < DAILY.visit && visit(S_, m)) return;
  const here = partOf(S_.nav, m),
    from = S_.camp ? m : m.step,
    free = S_.jobs.filter(
      q => !q.by && q !== m.last && (q.part ?? (q.part = partOf(S_.nav, q))) === here && (q.home == null || q.home === m.home || dist(q, from) < 160),
    ),
    // their own yard first, then what is close
    w = q => (DAILY.jobs[q.job].often * (q.home === m.home && !S_.camp ? 2.5 : 1)) / (60 + dist(q, from));
  let r = Math.random() * free.reduce((s, q) => s + w(q), 0);
  const q = free.find(q => (r -= w(q)) <= 0) || free[0];
  if (q && setOff(S_, m, q, q.job)) {
    m.at = m.last = q;
    q.by = m;
    if (q.job === 'water') m.carry = 'bucket';
    return;
  }
  m.job = 'stand';
  m.path = [];
  m.until = LIVES.s + span(DAILY.jobs.stand.secs);
}
function arrive(S_, m) {
  m.v = 0;
  if (m.job === 'home') return goIn(m);
  if (m.at) Object.assign(m, { x: m.at.x, y: m.at.y, want: m.at.h });
  m.low = ['mend', 'water', 'cook'].includes(m.job);
  m.until = LIVES.s + span((DAILY.jobs[m.job] || DAILY.jobs.stand).secs);
}
// One of them walks over to another, who stops for it
function visit(S_, m) {
  const o = S_.people
    .filter(q => q !== m && !q.in && !q.down && !gone(q) && !q.chat && !q.path.length && q.job !== 'radio' && dist(q, m) < 170 && !(q.fear > LIVES.s))
    .sort((a, b) => dist(a, m) - dist(b, m))
    .slice(0, 3);
  if (!o.length) return false;
  const q = oneOf(o),
    a = headTo(q, m),
    to = [0, 0.7, -0.7, 1.5, -1.5].map(k => ({ x: q.x + Math.sin(a + k) * 5.5, y: q.y + Math.cos(a + k) * 5.5 })).find(p => !inWall(p.x, p.y, 2));
  if (!to || !setOff(S_, m, to, 'chat')) return false;
  const c = { a: m, b: q, lines: null, i: 0, t: 0 };
  m.chat = q.chat = c;
  q.until = Math.max(q.until, LIVES.s + 40);
  S_.chats.push(c);
  return true;
}
const endChat = (S_, c) => {
  S_.chats = S_.chats.filter(q => q !== c);
  for (const m of [c.a, c.b]) {
    m.chat = null;
    m.until = LIVES.s + 1 + Math.random() * 6;
  }
};
const speak = (m, text) => (m.say = { text, till: LIVES.s + 1.8 + text.length * 0.055 });
// The patrol that people in a place would have heard about, which is not always where they think
function rumor(at) {
  const p = G.patrols.filter(q => !q.out && dist(q, at) < TALK.knows).sort((a, b) => dist(a, at) - dist(b, at))[0];
  if (!p) return null;
  const a = Math.random() * 6.28,
    d = Math.random() * TALK.off,
    q = { x: clamp(p.x + Math.cos(a) * d, 60, W - 60), y: clamp(p.y + Math.sin(a) * d, 60, W - 60) };
  return { id: p.id, ...q, n: Math.max(2, p.n + Math.round((Math.random() - 0.5) * 2)), where: locName(q) };
}
const heardOf = (t, r, text) => observe(t, { kind: 'enemy', id: r.id, x: r.x, y: r.y, n: r.n, sure: false, tone: 'warn', say: 'PATROL NEAR', text });
function chatStep(S_, c, L, hush) {
  if (c.a.path.length) {
    if (c.b.path.length || c.b.in) endChat(S_, c); // the other one has gone
    return;
  }
  if (!c.lines) {
    const r = !S_.camp && Math.random() < TALK.news ? rumor(S_) : null;
    c.news = r;
    c.lines = hush
      ? TALK.wary
      : r
        ? ['Did you hear? Soldiers again.', `Where?`, `About ${r.n} of them, by ${r.where}.`, 'Then I will keep the children in.']
        : S_.camp
          ? [oneOf(TALK.camp.fair), oneOf(TALK.camp.good)]
          : oneOf(TALK.small);
  }
  c.a.want = headTo(c.a, c.b);
  c.b.want = headTo(c.b, c.a);
  if (LIVES.s < c.t) return;
  if (c.i >= c.lines.length) return endChat(S_, c);
  const m = c.i % 2 ? c.b : c.a;
  speak(m, c.lines[c.i++]);
  c.t = m.say.till + 0.3;
  if (c.news && c.i === 3 && L && dist(L, m) < TALK.overhear)
    heardOf(F.t, c.news, `We overheard two people in ${PLACE[S_.id].name}: about ${c.news.n} soldiers by ${c.news.where}.`);
}
// Shots or an explosion: everyone runs for the closest way home. Someone hurt by one does not get up while you are there
function scareAll(at) {
  for (const S_ of LIVES.sets.values())
    if (!S_.camp && dist(S_, at) < DAILY.hear + DAILY.area)
      for (const m of S_.people) {
        if (m.help) continue;
        if (m.in || m.down || m.fear > LIVES.s || dist(m, at) > DAILY.hear) {
          if (m.in) m.until = Math.max(m.until, LIVES.s + span(DAILY.scared));
          continue;
        }
        if (m.chat) endChat(S_, m.chat);
        m.fear = LIVES.s + span(DAILY.scared);
        m.carry = null;
        goHome(S_, m);
        if (F.t && lead() && dist(m, lead()) < 90 && Math.random() < 0.6) speak(m, oneOf(TALK.greet.scared));
      }
}
function struck(m) {
  leaveSpot(m);
  Object.assign(m, { down: true, path: [], v: 0, chat: null, say: null });
  noted(m).hurt = G.t;
}
const armedNow = t => t.people.some(i => P(i).weapon !== 'none');
function meetYou(m, L, hush) {
  // a word as you come by, once each time you come
  if (m.greeted || m.id || dist(m, L) > DAILY.greet || (m.say && m.say.till > LIVES.s) || m.chat) return;
  m.greeted = true;
  if (LIVES.s < (LIVES.hailed || 0)) return; // not all at once
  LIVES.hailed = LIVES.s + 5;
  if (m.town && townOf(m.town).wronged) return; // crossfire.js has the words for that
  const w = warmth(m),
    G_ = TALK.greet;
  speak(m, oneOf(hush ? G_.hush : w > 1 ? G_.friend : armedNow(F.t) && Math.random() < 0.5 ? G_.armed : w ? G_.warm : G_.cold));
}
function personStep(S_, m, L, dt, hush) {
  if (m.down || gone(m)) return;
  if (m.help) return helpStep(S_, m, dt);
  if (m.in) {
    if (m.posse || LIVES.s < m.until || abed(m) || hush) return;
    m.fear = 0;
    m.in = false;
    m.x = m.door.x;
    m.y = m.door.y;
    nextJob(S_, m);
    if (m.path.length) m.path.unshift({ x: m.step.x, y: m.step.y });
    return;
  }
  const scared = m.fear > LIVES.s,
    you = L && !scared && dist(m, L) < DAILY.reach && (F.talk ? F.talk.m === m : L.v < 1 && m.path.length && !F.ride && m.job !== 'chat');
  if (you) {
    // they stop for someone who stands there waiting for them
    m.held = (m.held || 0) + dt;
    if (F.talk || m.held < 6) {
      m.v = 0;
      m.low = false;
      m.h += wrap(headTo(m, L) - m.h) * (1 - Math.exp(-dt * 6));
      m.until = Math.max(m.until, LIVES.s + 2);
      return;
    }
  } else if (!L || dist(m, L) > DAILY.reach * 1.5) m.held = 0;
  if (L) meetYou(m, L, hush);
  if (m.path.length) {
    const q = m.path[0],
      d = dist(m, q),
      last = m.path.length === 1,
      sp = (scared ? DAILY.run : m.sp || 6.4) * clamp(speedAt(m, q), 0.5, 1.05),
      go = Math.min(d, sp * dt);
    if (d < (last ? 0.4 : 2)) {
      m.path.shift();
      if (!m.path.length) arrive(S_, m);
      return;
    }
    let dx = (q.x - m.x) / d,
      dy = (q.y - m.y) / d;
    // a step to the right for whoever is coming the other way
    for (const o of L ? [...S_.people, ...F.men] : S_.people) {
      if (o === m || o.in || Math.abs(o.x - m.x) > 5 || Math.abs(o.y - m.y) > 5) continue;
      const e = dist(o, m) || 0.1,
        ahead = ((o.x - m.x) * dx + (o.y - m.y) * dy) / e;
      if (e < 5 && ahead > 0.3 && d > 5) {
        [dx, dy] = [dx - dy * 0.9, dy + dx * 0.9];
        break;
      }
    }
    const n = Math.hypot(dx, dy),
      x = m.x + (dx / n) * go,
      y = m.y + (dy / n) * go,
      door = m.job === 'home' || dist(m, m.step || m) < 14;
    if (!door && inWall(x, y, 1)) {
      // squeezed against something: straight for the next corner
      m.x += ((q.x - m.x) / d) * go;
      m.y += ((q.y - m.y) / d) * go;
    } else {
      m.x = x;
      m.y = y;
    }
    m.v = dt ? go / dt : 0;
    m.h += wrap(Math.atan2(dx, dy) - m.h) * (1 - Math.exp(-dt * 8));
    if (LIVES.s > m.until) {
      m.path = [];
      nextJob(S_, m);
    }
    return;
  }
  m.v = 0;
  if (m.want != null) m.h += wrap(m.want - m.h) * (1 - Math.exp(-dt * 6));
  if (m.chat) return;
  if (scared) {
    // nowhere to run to: down on the ground
    m.low = true;
    return;
  }
  if (abed(m) || (hush && Math.random() < dt * 0.03)) return void goHome(S_, m);
  if (LIVES.s > m.until) nextJob(S_, m);
}
// Everyone at camp who is not going with you
function campFolk() {
  const S_ = peopleSet('CAMP'),
    ids = G.teams.filter(q => q !== F.t && isIdle(q)).flatMap(q => q.people);
  for (const m of S_.people) if (!ids.includes(m.id)) (leaveSpot(m), m.chat && endChat(S_, m.chat));
  S_.people = S_.people.filter(m => ids.includes(m.id));
  for (const id of ids) {
    if (S_.people.some(m => m.id === id)) continue;
    const a = S_.people.length * 1.05 + 0.4,
      m = { id, name: first(id), x: S_.x + Math.cos(a) * 24, y: S_.y + Math.sin(a) * 24, h: a, v: 0, path: [], sp: 6.6, until: 0 };
    S_.people.push(m);
    settle(S_, m);
  }
  return S_;
}
const setsNear = L => {
  const A = PLACES.filter(p => p.kind === 'town' && dist(p, L) < DAILY.near).map(p => peopleSet(p.id));
  if (dist(G.camp, L) < 260) A.push(campFolk());
  return A;
};
function freshLives() {
  // coming back a little later finds them where they were
  const same = LIVES.game === G && Math.abs(G.t - LIVES.at) < 15;
  if (!same) LIVES.sets.clear();
  const c = LIVES.sets.get('CAMP');
  if (c && dist(c, G.camp) > 1) LIVES.sets.delete('CAMP');
  LIVES.game = G;
  LIVES.at = G.t;
  LIVES.hailed = 0;
}
function neighborsStep(L, dt) {
  if (LIVES.men !== F.t || LIVES.game !== G || G.t < LIVES.at) {
    freshLives();
    LIVES.men = F.t;
    for (const S_ of LIVES.sets.values()) {
      S_.posse = S_.help = S_.rest = 0;
      for (const m of S_.people) m.greeted = m.posse = m.help = false;
    }
  }
  LIVES.at = G.t;
  LIVES.s += dt;
  if (F.hot() || F.s - F.noiseT < 1) scareAll(L);
  for (const b of F.booms) if (F.s - b.t < 0.5) scareAll(b);
  for (const S_ of setsNear(L)) {
    const hush = !S_.camp && soldiersIn(S_);
    for (const c of S_.chats.slice()) chatStep(S_, c, L, hush);
    for (const m of S_.people) personStep(S_, m, L, dt, hush);
    crossfireStep(S_, L);
  }
  const T = F.talk;
  if (T && (F.hot() || F.ride || T.m.in || T.m.down || T.m.fear > LIVES.s || dist(T.m, L) > DAILY.reach * 1.7)) endTalk();
}
const soldiersIn = S_ => squads().some(p => !p.out && !p.law && dist(p, S_) < DAILY.soldiers);
const peopleNear = L => (F.hot() ? [] : setsNear(L).flatMap(S_ => S_.people.filter(m => !m.in && !m.down && !gone(m) && !m.help && !(m.fear > LIVES.s)))),
  folkNear = L => peopleNear(L).filter(m => m.town && !(G.frisked[m.town] || []).includes(m.k));

// ---- Talking with you ----
const noted = m => {
    const o = (G.said[m.town] = G.said[m.town] || {});
    return (o[m.k] = o[m.k] || {});
  },
  // 0 wary, 1 listening, 2 friendly. Emily and Derek are known here, and get a warmer welcome
  warmth = m => {
    const v = townOf(m.town).trust + (lead() && GOALS.locals.who.includes(lead().id) ? 12 : 0);
    return v >= FOLK.town.friendly ? 2 : v >= 25 ? 1 : 0;
  },
  // the one who works for the soldiers, while they still do
  listener = m => m.k === talkerIn(m.town) && townOf(m.town).trust < FOLK.town.friendly && !(townOf(m.town).hush > G.t);
function startTalk(m) {
  const w = m.id ? 1 : warmth(m);
  if (m.town && soldiersIn(peopleSet(m.town))) return void speak(m, oneOf(TALK.greet.hush));
  if (m.town && townOf(m.town).wronged) return void speak(m, oneOf(TALK.greet.wronged));
  if (m.chat) endChat(peopleSet(m.town || 'CAMP'), m.chat);
  F.talk = { m, text: '' };
  m.greeted = true;
  if (m.id) return void reply(campWord(P(m.id)));
  reply(oneOf(w > 1 ? TALK.greet.friend : w ? TALK.greet.warm : TALK.greet.cold));
}
function endTalk() {
  const T = F.talk;
  F.talk = null;
  if (!T || !T.m.town) return;
  const m = T.m,
    n = noted(m);
  m.until = LIVES.s + 2;
  // the one who informs has learned that you were here, and perhaps more
  if (!T.asked || !listener(m) || n.sold > G.t - 1440) return;
  n.sold = G.t;
  if (R() > TALK.informs) return;
  dispatch(PLACE[m.town], 250, 'search', rr(60, 240));
  truth(`${m.name} in ${PLACE[m.town].name} talked with your people, and then with the soldiers.`);
}
const reply = text => {
  F.talk.text = text;
  F.talk.n = (F.talk.n || 0) + 1;
  speak(F.talk.m, text);
};
function campWord(p) {
  const C = TALK.camp,
    v = p.mood ?? 65;
  if (mourns(p)) return oneOf(KIN.mourning);
  return oneOf(p.wound ? C.wound : v < 35 ? C.low : v < 70 ? C.fair : C.good);
}
// What there is to say to them, as [what, how it reads]
function talkChoices() {
  const m = F.talk.m;
  if (m.id) return [['bye', 'Leave them to it']];
  const L = [
    ['life', 'Ask how they are holding up'],
    ['soldiers', 'Ask about soldiers'],
    ['need', 'Ask what people need'],
    ['who', 'Ask who can be trusted'],
    ['named', 'Ask about the men in charge'],
  ];
  if (F.t.carry.food > 0) L.push(['food', `Give them a day's food (${F.t.carry.food} carried)`]);
  if (!(G.frisked[m.town] || []).includes(m.k)) L.push(['search', 'Search them']);
  L.push(['bye', 'Say goodbye']);
  return L;
}
const TOPIC = {
  life(m, n, o, w) {
    const day_ = (G.said[m.town].day = G.said[m.town].day || {});
    if (day_.d !== day()) Object.assign(day_, { d: day(), n: 0 });
    if (day_.n < TALK.most && !listener(m)) {
      day_.n += TALK.kind;
      trustUp(o, TALK.kind);
    }
    const s = TALK.life[(m.k * 5 + m.town.length) % TALK.life.length];
    return listener(m) ? `${s} And you? How many of you are there now?` : s;
  },
  soldiers(m, n, o, w) {
    if (listener(m)) return 'Not a one, all week. You could walk down the middle of the road.';
    if (R() > TALK.tells[w]) {
      n.shy = { t: G.t, w };
      return oneOf(TALK.shy);
    }
    const r = rumor(PLACE[m.town]);
    if (!r) return 'None that I have seen, and I have been looking.';
    heardOf(F.t, r, `${m.name} in ${PLACE[m.town].name} told us of about ${r.n} soldiers near ${r.where}.`);
    return `About ${r.n} of them, near ${r.where}. That is what I heard, not what I saw.`;
  },
  need(m, n, o) {
    if (!o.ally) return 'The same as everybody. But nobody here will ask strangers for it. Sit down with us a while first.';
    observe(F.t, townNews(o));
    return o.need ? `We need ${needWords(o.need)}. If you can get it to us, people will remember.` : 'We are managing. Food always helps.';
  },
  who(m, n, o, w) {
    if (!w) return 'You, for a start? I could not say.';
    const k0 = talkerIn(m.town),
      on = o.trust < FOLK.town.friendly && !(o.hush > G.t),
      had = F.t.obs.length;
    if (w > 1) townTalk(o, F.t);
    if (F.t.obs.length > had) return F.t.obs[F.t.obs.length - 1].text;
    if (!on) return 'Everyone who is left. We have been through too much together.';
    const L = townsfolk(PLACE[m.town]),
      others = L.filter(q => q !== m && q.k !== k0),
      q = m.k !== k0 && R() < TALK.right ? L[k0] : others[Math.floor(R() * others.length)];
    if (!q) return 'I keep to myself.';
    observe(F.t, { kind: 'fact', tone: 'info', x: m.x, y: m.y, text: `${m.name} in ${PLACE[m.town].name} does not trust ${q.name}. It may be talk.` });
    return `Watch what you say round ${q.name}. ${oneOf(['Never short of flour, and never says why.', 'New boots. Who here has new boots?', 'Always asking who was here, and when.'])}`;
  },
  named(m, n, o, w) {
    if (!w || listener(m)) return 'Soldiers are soldiers. I do not ask their names.';
    const text = askNamed(F.t, o);
    if (own(() => offerJob(o, F.t))) return `${text ? text + ' ' : ''}And there is something you could do for us. ${G.named.job.text}`;
    return text || 'I have told you what I know. Try somebody in the next town.';
  },
  food(m, n, o) {
    F.t.carry.food--;
    gift(o, { food: 1, meds: 0, batt: 0, ammo: 0 });
    return oneOf(['I will not forget this.', 'You are sure? Then thank you.', 'That is supper for the little ones.']);
  },
};
function talkSay(what) {
  const T = F.talk;
  if (!T || !talkChoices().some(q => q[0] === what)) return;
  if (what === 'bye') return endTalk();
  const m = T.m,
    L = lead();
  if (what === 'search') {
    endTalk();
    F.deed = { do: 'folk', label: 'Search this neighbor', x: m.x, y: m.y, need: HANDS.frisk, at: 0, who: L.id, go: () => frisked(lead(), m) };
    return;
  }
  const n = noted(m),
    o = townOf(m.town),
    w = warmth(m);
  T.asked = true;
  // the same question gets nothing new the same day, unless they would not answer before and like you better now
  if (n[what] > G.t - TALK.again && !(what === 'soldiers' && n.shy && w > n.shy.w))
    return reply(what === 'food' ? 'You have done enough for me. Give it to the others.' : oneOf(TALK.told));
  n[what] = G.t;
  if (what === 'soldiers') n.shy = null;
  reply(TOPIC[what](m, n, o, w));
}
