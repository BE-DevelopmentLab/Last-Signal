// When a bullet or a charge hurts someone who lives here. Your doing: their town is done with you, tells the soldiers about you, and those with
// guns come out. The soldiers' doing: the town turns to you and the resistance, and those with guns come out against them.
// Rules only, no screen. Numbers are in FOLK.shot in data.js. True: a town's wronged (when, or 0). Believed: the same in its seen.
const FOLK_GUNS = { volrifle: 'rifle', volshotgun: 'shotgun', volpistol: 'pistol' };
const armedFolk = S_ => S_.people.filter(m => FOLK_GUNS[m.who] && !m.down && !gone(m) && !m.posse && !m.help && !(m.hp < 100)),
  nearestOf = (A, q) => A.sort((a, b) => dist(a, q) - dist(b, q)).slice(0, FOLK.shot.guns),
  isTown = f => (squadOf(f) || {}).town;
// Everyone from the towns who is out of doors near q, and could be hit
function folkAbout(q) {
  if (LIVES.game !== G) return [];
  return [...LIVES.sets.values()]
    .filter(S_ => !S_.camp && dist(S_, q) < DAILY.near)
    .flatMap(S_ => S_.people.filter(m => !m.in && !m.down && !gone(m)))
    .concat(roadFolk());
}
const helpersNear = q => folkAbout(q).filter(m => m.help);
// Would a shot at something d away pass close to one of them, or go on into them? Your people hold their fire then. You can still take the shot
function folkInLine(who, a, d) {
  const dx = Math.sin(a),
    dy = Math.cos(a);
  return folkAbout(who).some(m => {
    const ex = m.x - who.x,
      ey = m.y - who.y,
      al = ex * dx + ey * dy;
    return al > 0 && al < d + 90 && Math.abs(ex * dy - ey * dx) < 2 + al * 0.035;
  });
}

// ---- Someone is hit ----
// dies: whether it kills them. Otherwise they are hurt, and not about for ten days
function folkHit(m, ours, dies) {
  if (m.road) return roadHit(m, ours); // a family on the road: living.js
  const S_ = peopleSet(m.town),
    o = townOf(m.town),
    N = FOLK.shot,
    name = PLACE[m.town].name,
    t = F.t;
  if (m.chat) endChat(S_, m.chat);
  m.help = null;
  struck(m);
  if (dies) {
    noted(m).dead = G.t;
    m.dead = true;
  }
  if (ours) {
    const again = o.wronged;
    turnTown(o);
    S_.posse = S_.posse || LIVES.s + span(N.come);
    truth(`${m.name} of ${name} was ${dies ? 'killed' : 'hurt'} by your people${again ? '' : ', and the town turned on you'}.`);
  } else {
    // however many are hit, a town can only be won over once a day
    if (!(o.saved > G.t - 1440)) {
      o.saved = G.t;
      o.trust = clamp(o.trust + N.theirs, 0, 100);
      if (o.trust >= N.forgiven) o.wronged = 0;
      o.pool = Math.min(PLACE[o.id].n + 4, o.pool + N.join);
      o.hush = Math.max(o.hush || 0, G.t + N.hush); // nobody there talks to the soldiers for a while
      const c = G.cell;
      if (o.id === GOALS.town && c && c.met && !c.turned) c.members = (c.members ?? FOLK.cell.members) + 1;
    }
    S_.help = S_.help || LIVES.s + span(N.come);
    truth(`${m.name} of ${name} was ${dies ? 'killed' : 'hurt'} by a soldier's bullet, and the town turned against the occupation.`);
  }
  if (!t) return;
  const text = ours
    ? `We ${dies ? 'killed' : 'hurt'} ${m.name}, who lives in ${name}. The people here are against us now.`
    : `The soldiers ${dies ? 'killed' : 'hurt'} ${m.name}, who lives in ${name}. ${o.wronged ? 'People here hate them for it.' : 'People here want to help us now.'}`;
  observe(t, { kind: 'fact', tone: 'bad', x: m.x, y: m.y, say: ours ? 'WE SHOT A NEIGHBOR AT' : 'SOLDIERS SHOT A NEIGHBOR AT', text });
  observe(t, townNews(o));
  tell(text);
}
// A town that wants nothing more to do with you
function turnTown(o) {
  if (!o.wronged) for (const p of G.people) if (p.vol && p.home === o.id && p.st === 'ok') cheer(p, -FOLK.shot.grief);
  o.trust = 0;
  o.wronged = G.t || 1;
  o.need = null;
  o.told = 0;
  putOut(o);
  informs(o, FOLK.shot.word);
}
const putOut = o => {
  for (const t of stationed(o)) {
    t.station = null;
    observe(t, {
      kind: 'fact',
      tone: 'bad',
      x: t.x,
      y: t.y,
      say: 'PUT OUT OF',
      text: `${PLACE[o.id].name} has told us to go. They know what was done to one of theirs.`,
    });
    observe(t, townNews(o));
    tryReport(t);
  }
};
function informs(o, delay) {
  if (o.told > G.t - FOLK.shot.tell) return;
  o.told = G.t || 1;
  dispatch(PLACE[o.id], 200, 'search', rr(...delay));
  truth(`People in ${PLACE[o.id].name} told the soldiers that yours were there.`);
}
// On the map: by day, a town that is against you reports any group of yours that comes near
function wrongedWatch() {
  for (const o of G.towns) {
    if (!o.wronged) continue;
    if (o.trust >= FOLK.shot.forgiven) {
      o.wronged = 0;
      continue;
    }
    if (stationed(o).length) putOut(o);
    if (!isNight() && G.teams.some(t => !atCamp(t) && !(t.hide > G.t) && dist(t, PLACE[o.id]) < FOLK.shot.eyes)) informs(o, FOLK.shot.word);
  }
}

// ---- Those with guns ----
function crossfireStep(S_, L) {
  if (S_.camp) return;
  const o = townOf(S_.id);
  if (S_.posse && LIVES.s > S_.posse) {
    S_.posse = 0;
    if (dist(S_, L) < DAILY.near) posseOut(S_, L);
  }
  if (S_.help && LIVES.s > S_.help) {
    S_.help = 0;
    if (!o.wronged && soldiersOf(L).length) helpOut(S_, L);
  }
  // coming back to a town you have wronged: whoever sees your faces raises the alarm
  if (!o.wronged || S_.posse || LIVES.s < (S_.rest || 0) || squads().some(p => p.town === S_.id)) return;
  const m = S_.people.find(m => !m.in && !m.down && !gone(m) && standing().some(q => dist(q, m) < FOLK.shot.knows && clearLine(q, m)));
  if (!m) return;
  speak(m, oneOf(TALK.greet.wronged));
  S_.posse = LIVES.s + span(FOLK.shot.come);
  informs(o, FOLK.shot.word);
}
// Neighbors with guns, coming for you. They fight as a squad of their own, see foesStep() in fight.js
function posseOut(S_, L) {
  const A = nearestOf(armedFolk(S_), L);
  S_.rest = LIVES.s + FOLK.shot.rest;
  if (!A.length || !F.t) return;
  const id = 'TOWN ' + S_.id,
    n = A.length,
    mid = k => A.reduce((s, m) => s + m[k], 0) / n,
    p = { id, town: S_.id, army: 'town', x: mid('x'), y: mid('y'), n, mode: 'guard', path: [], lp: { id, guards: n } };
  A.forEach((m, i) => {
    if (m.chat) endChat(S_, m.chat);
    leaveSpot(m);
    const gun = FOLK_GUNS[m.who];
    F.foes.push({
      p: id,
      i,
      folk: m,
      who: m.who,
      role: 'neighbor',
      gun,
      mag: FOE_GUNS[gun].mag,
      ar: 0,
      lv: TROOPS.town.lv,
      x: m.in ? m.step.x : m.x,
      y: m.in ? m.step.y : m.y,
      h: m.h,
      v: 0,
      hp: 100,
      cd: Math.random(),
      rel: 0,
      react: 0,
      plan: 0,
      kick: 0,
      see: false,
      seen: false,
      chk: Math.random() * 0.2,
    });
    stepOut(F.foes[F.foes.length - 1]);
    goIn(m);
    m.posse = true;
  });
  F.guards.push(p);
  alarm(p, 'seen');
  tell(`People from ${PLACE[S_.id].name} are coming with guns.`);
}
// It is over: they are down, or have lost you, or have had enough
function posseEnds(p) {
  const t = F.t,
    S_ = peopleSet(p.town),
    lost = p.lost || 0,
    left = F.foes.filter(f => f.p === p.id && !f.dead);
  for (const f of left) {
    f.folk.posse = false;
    goIn(f.folk);
    f.folk.until = LIVES.s + FOLK.shot.rest;
    if (f.hp < 60) noted(f.folk).hurt = G.t;
  }
  S_.rest = LIVES.s + FOLK.shot.rest;
  p.lp.guards = p.n = 0;
  calm(p, 0);
  F.guards = F.guards.filter(q => q !== p);
  F.foes = F.foes.filter(f => f.p !== p.id);
  if (!F.hot()) F.flee = F.sprung = false;
  if (lost)
    observe(t, {
      kind: 'fact',
      tone: 'bad',
      x: t.x,
      y: t.y,
      say: 'FOUGHT NEIGHBORS AT',
      text: `People from ${PLACE[p.town].name} came at us with guns. ${lost} of them ${lost > 1 ? 'are' : 'is'} dead.`,
    });
  tell(left.length ? 'The people from the town have pulled back.' : 'Nobody from the town is still shooting.');
  tryReport(t);
}
// Soldiers in a fight near here
const soldiersOf = q => F.foes.filter(f => !f.dead && dist(f, q) < FOLK.shot.join_ && (squadOf(f) || {}).fight && !isTown(f) && !squadOf(f).law);
function helpOut(S_, L) {
  const A = nearestOf(armedFolk(S_), L);
  for (const m of A) {
    if (m.chat) endChat(S_, m.chat);
    leaveSpot(m);
    if (m.in) Object.assign(m, { x: m.step.x, y: m.step.y });
    Object.assign(m, { in: false, help: true, path: [], job: 'stand', carry: null, fear: 0, gun: FOLK_GUNS[m.who], cd: 1, rel: 0, kick: 0, chk: 0, foe: null });
    m.mag = FOE_GUNS[m.gun].mag;
  }
  if (A.length) tell(`People from ${PLACE[S_.id].name} have come out with guns, to help us.`);
}
function helpStep(S_, m, dt) {
  m.cd = Math.max(0, m.cd - dt);
  m.kick = Math.max(0, m.kick - dt * 7);
  if (m.rel > 0 && (m.rel -= dt) <= 0) {
    m.rel = 0;
    m.mag = gunOf(m).mag;
  }
  m.chk -= dt;
  if (m.chk <= 0) {
    m.chk = 0.4;
    const A = soldiersOf(m).sort((a, b) => dist(a, m) - dist(b, m));
    m.foe = A.find(f => clearLine(m, f)) || A[0];
    m.clear = !!m.foe && clearLine(m, m.foe);
  }
  const f = m.foe;
  if (!f || f.dead || !F.foes.includes(f)) {
    if (soldiersOf(m).length) return;
    // nobody left to shoot at: home again
    m.help = null;
    m.low = false;
    m.ah = m.dir = null;
    if (!goHome(S_, m)) goIn(m);
    return;
  }
  const d = dist(m, f),
    g = gunOf(m);
  if (!m.clear || d > g.range * 0.8) {
    m.low = false;
    return void goTo(m, f, FIELD.walk * FIELD.chase, dt, 10);
  }
  m.v = 0;
  m.low = true;
  m.ah = headTo(m, f);
  m.h += wrap(m.ah - m.h) * (1 - Math.exp(-dt * 9));
  if (Math.abs(wrap(m.ah - m.h)) > 0.2 || F.men.some(q => up(q) && dist(q, m) < d && Math.abs(wrap(headTo(m, q) - m.ah)) < 0.12)) return;
  shoot(m, m.ah, true, { far: d, slow: 1 + Math.random() * 0.8 });
}
