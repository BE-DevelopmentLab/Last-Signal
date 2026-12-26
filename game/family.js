// Family moments: talks by the stove or the fire, arguments over risky orders, grief, and a husband or wife who begs to go on the rescue.
// Rules only, no screen: familyview.js plays them as scenes. Numbers and words are in KIN in data.js.
// They follow what happened in this game, act through mood (cheer in folk.js), and only happen where somebody can answer: S.kin is set by the page.
// G.kin: now is the moment that waits for you. said: talks that were had. ev: what happened, and when. lost, mourn, rest: the dead and those who miss them.
// plea: by the id of whoever was taken, what you said to their husband or wife. stake: by the id of someone sent out over an objection, who objected.
// graves: markers in the woods. Whoever is lost is only mourned once the news has reached camp (knownLost). Nobody of the six ever leaves over any of this.
S.kin = false;

function fitKin(g) {
  if (g.kin) return;
  g.kin = {
    rs: (g.rs ^ 0x2c1b3f) | 0,
    now: null,
    next: g.t + KIN.fire.first,
    said: {},
    miss: {},
    ev: {},
    lost: {},
    mourn: {},
    rest: {},
    plea: {},
    stake: {},
    graves: [],
    quarrel: -1e9,
  };
  // whoever was lost in a game saved before this has been mourned already
  for (const p of g.people) if (!p.vol && p.st === 'gone') g.kin.lost[p.id] = { t: g.t, done: 1, later: 1 };
}
// Chance here has its own thread, so that the rest of a game goes as it would have gone without it
function kinChance(f) {
  const was = G.rs;
  G.rs = G.kin.rs;
  try {
    return f();
  } finally {
    G.kin.rs = G.rs;
    G.rs = was;
  }
}
// Something happened that they may talk about: raid, freed or fight, and who was in it
const kinNote = (what, ids = []) => {
  if (G.kin) G.kin.ev[what] = { t: G.t, ids: [...ids] };
};
// One of your six is gone, and somebody has told you or you noticed
const knownLost = p =>
  core(p) &&
  p.st !== 'ok' &&
  !G.teams.some(t => t.people.includes(p.id)) &&
  G.log.some(
    l =>
      l.text.includes(p.name + (p.st === 'captured' ? ' was captured' : ' is dead')) ||
      l.text.includes(p.name + ' is lost') ||
      l.text.includes(p.name + ' left') ||
      l.text.startsWith(p.id.toUpperCase() + ' has not') ||
      l.text.startsWith(p.id.toUpperCase() + "'s group is gone"),
  );

// ---- Who they are to each other ----
const spouseOf = id => (KIN.couples.find(c => c.includes(id)) || []).find(q => q !== id),
  bloodOf = id => (KIN.blood.includes(id) ? KIN.blood.filter(q => q !== id) : []),
  she = id => KIN.women.includes(id),
  kinWord = (of, to) => (spouseOf(to) === of ? (she(of) ? 'wife' : 'husband') : bloodOf(to).includes(of) ? (she(of) ? 'sister' : 'brother') : 'family'),
  // at camp, on no errand, and free to talk
  atHearth = id => campPeople().some(p => p.id === id),
  sixHome = () => campPeople().filter(core),
  mourns = p => !!G.kin && (G.kin.mourn[p.id] || 0) > G.t,
  bearsUp = p => (mourns(p) ? 'Grieving' : moodWord(p));
// Fills in the names. about: the one it is about, if that is not the second one there
function kinWords(s, m) {
  const b = m.about || m.ids[1] || m.ids[0],
    w = she(b) ? { he: 'she', him: 'her', his: 'her' } : { he: 'he', him: 'him', his: 'his' },
    k = m.about && G.known.taken[m.about];
  return s.replace(/\{(\w+)\}/g, (_, q) => {
    if (q === 'a') return first(m.ids[0]);
    if (q === 'b') return first(b);
    if (q === 'He') return kinCap(w.he);
    if (q === 'kin') return kinWord(b, m.ids[0]);
    if (q === 'hours') return k ? hoursLeft(k) : 0;
    if (q === 'place') return k && k.at ? siteName(siteOf(k.at.id)) : 'a place we do not know';
    return w[q];
  });
}
const kinCap = s => s[0].toUpperCase() + s.slice(1);

// ---- As time passes ----
function kinStep() {
  const K = G.kin;
  if (!S.kin || !K) return;
  kinNews();
  if (K.now && !kinHolds(K.now)) {
    const m = K.now;
    K.now = null;
    if (m.kind === 'talk' && (K.miss[m.key] = (K.miss[m.key] || 0) + 1) >= KIN.fire.tries) K.said[m.key] = G.t;
  }
  if (K.now || G.raid || G.camp.move) return;
  K.now = kinChance(() => pleaDue() || griefDue() || talkDue());
  const m = K.now;
  if (!m) return;
  const at = atCabin() ? 'by the stove' : 'by the fire';
  if (m.kind === 'plea') log('warn', `${first(m.ids[0])} wants to talk to you about ${first(m.about)}.`, G.camp);
  else if (m.kind === 'grief') log('info', `${first(m.ids[0])} is sitting ${at} and has not said a word.`, G.camp);
  else log('info', `${m.ids.map(first).join(' and ')} ${m.ids.length > 1 ? 'are' : 'is'} still up ${at}.`, G.camp);
}
// Still there, and still worth coming to
const kinHolds = m =>
  G.t <= m.until &&
  (m.kind === 'argue'
    ? !!teamOf(m.team) && atCamp(teamOf(m.team)) && teamOf(m.team).tasks.length > 0 && teamOf(m.team).people.includes(m.ids[1]) && atHearth(m.ids[0])
    : m.ids.every(atHearth) && (m.kind !== 'plea' || !!G.known.taken[m.about]));

// What has become of the promises, the warnings and the missing
function kinNews() {
  const K = G.kin;
  for (const p of G.people) {
    if (K.lost[p.id] || p.st === 'captured' || !knownLost(p)) continue;
    const ran = G.log.some(l => l.text.includes(p.name + ' left in the night'));
    K.lost[p.id] = { t: G.t, away: G.log.some(l => l.text.includes(p.name + ' is lost')), done: ran, later: ran };
    if (ran) continue;
    const s = spouseOf(p.id);
    K.mourn[s] = G.t + KIN.grief.mourn[0];
    for (const q of bloodOf(p.id)) K.mourn[q] = Math.max(K.mourn[q] || 0, G.t + KIN.grief.mourn[1]);
  }
  for (const id in K.plea) pleaNews(id, K.plea[id]);
  for (const id in K.stake) stakeNews(id, K.stake[id]);
  for (const id in K.rest) {
    const p = P(id),
      R_ = KIN.grief.rest;
    if (p.st !== 'ok') delete K.rest[id];
    else if (G.t > K.rest[id]) {
      delete K.rest[id];
      cheer(p, R_[1]);
      log('good', `${p.name} was up before anyone this morning, and has asked what there is to do.`, G.camp);
    } else if (!atHearth(id) && !atCamp(teamWith(p) || G.camp)) {
      delete K.rest[id];
      cheer(p, R_[2]);
      log('warn', `You told ${first(id)} there would be time. ${first(id)} went, and did not look back.`, G.camp);
    }
  }
}
// The husband or wife goes, or has gone, to get them out
const onRescue = (s, k) => {
  const t = teamWith(P(s));
  return !!t && (t.tasks.some(q => q.kind === 'rescue') || (!!k && !!k.at && !atCamp(t) && dist(t, k.at) < 500));
};
function pleaNews(id, q) {
  const K = G.kin,
    N = KIN.plea,
    p = P(id),
    s = P(spouseOf(id)),
    k = G.known.taken[id];
  if (s.st !== 'ok') return void delete K.plea[id];
  if (k) {
    if (onRescue(s.id, k)) q.gone = true;
    if (q.st === 'yes' && k.at && !q.by) q.by = Math.min(G.t + N.keep, k.until - 60);
    if (q.st === 'yes' && q.by && G.t > q.by && !q.gone && !q.broke) {
      q.broke = true;
      cheer(s, N.broken);
      log('bad', `"You said I could go." ${s.name} has not spoken to anyone since.`, G.camp);
    }
    return;
  }
  if (p.st === 'ok') {
    if (!atHearth(id) && !atHearth(s.id)) return; // on the way home
    delete K.plea[id];
    cheer(s, q.gone ? N.together : N.others);
    cheer(p, q.gone ? N.together : N.others);
    log(
      'good',
      q.gone
        ? `${s.name} went and got ${first(id)}, and has not let go of ${first(id)} since.`
        : `${p.name} is home. ${first(s.id)} was the first one out to meet them.`,
      G.camp,
    );
  } else if (K.lost[id]) {
    delete K.plea[id];
    cheer(s, N.lost[q.gone ? 0 : 1]);
    if (!q.gone) log('bad', `${s.name} was never sent to get ${first(id)}, and will not forget it.`, G.camp);
  } else if (p.st === 'gone') delete K.plea[id];
}
function stakeNews(id, q) {
  const K = G.kin,
    A = KIN.argue,
    p = P(id),
    by = P(q.by);
  if (by.st !== 'ok') return void delete K.stake[id];
  if (K.lost[id] || G.known.taken[id]) {
    delete K.stake[id];
    cheer(by, A.worst);
    log('bad', `${by.name} told you not to send ${first(id)}.`, G.camp);
  } else if (p.st !== 'ok') return;
  else if (!atCamp(teamWith(p))) q.out = true;
  else if (q.out && atHearth(id)) {
    delete K.stake[id];
    if (p.wound > q.wound) {
      cheer(by, A.hurt);
      log('warn', `${by.name} is cleaning ${first(id)}'s wound, and has not looked at you.`, G.camp);
    } else {
      cheer(p, A.back);
      cheer(by, A.back);
      log('good', `${first(id)} is back in one piece. ${first(q.by)} had the kettle on.`, G.camp);
    }
  } else if (!q.out && atHearth(id)) delete K.stake[id]; // called off after all
}

// ---- What is due ----
const watched = k => !!k.at && G.reports.some(r => dist(r, k.at) < 500);
function pleaDue() {
  const K = G.kin,
    N = KIN.plea;
  for (const [id, k] of Object.entries(G.known.taken)) {
    const s = spouseOf(id),
      q = K.plea[id];
    if (!s || !atHearth(s) || hoursLeft(k) < 1) continue;
    const again = q && ((q.st === 'wait' && (G.t > q.again || watched(k))) || (q.st === 'no' && !q.twice && hoursLeft(k) <= N.last));
    if (q && !again) continue;
    return { kind: 'plea', ids: [s], about: id, again: q ? q.st : null, t: G.t, until: k.until };
  }
  return null;
}
function griefDue() {
  const K = G.kin,
    N = KIN.grief,
    h = hour();
  for (const [id, q] of Object.entries(K.lost)) {
    if (q.done && q.later) continue;
    const evening = h >= KIN.fire.hours[0] && h < KIN.fire.hours[1];
    if (q.done ? G.t < q.t + N.later || !evening : G.t < q.t + N.after || h < 6 || h > 23) continue;
    // the one it hits hardest speaks: husband or wife, then brothers and sister
    const L = [spouseOf(id), ...bloodOf(id)],
      a = L.find(i => P(i).st === 'ok');
    if (!a) {
      q.done = q.later = 1;
      continue;
    }
    if (!atHearth(a)) continue;
    const b = L.find(i => i !== a && atHearth(i)) || (sixHome().find(p => p.id !== a) || {}).id;
    if (q.done) return { kind: 'table', ids: [a], about: id, t: G.t, until: G.t + KIN.fire.lasts };
    return { kind: 'grief', ids: b ? [a, b] : [a], about: id, away: q.away, blood: spouseOf(id) !== a, t: G.t, until: G.t + 1440 };
  }
  return null;
}
// Whether a talk fits this game now. True for whoever is named in KIN, or the people it is between
const TALK_WHEN = {
  cabin: () => atCabin() && day() < 4,
  raid: () => since('raid', 2880),
  tents: () => !atCabin() && ['burned', 'post', 'left'].includes(cabinBelieved()) && G.known.cabin != null,
  freed: () => {
    const e = since('freed', 4320),
      a = e && e.ids.find(atHearth);
    return a && [a, [spouseOf(a), ...bloodOf(a)].find(i => i && atHearth(i))];
  },
  hunger: () => G.camp.hungry > 0 || G.camp.food < campPeople().length,
  hurt: () => {
    const p = sixHome().find(p => p.wound > 0 && p.id !== 'emily');
    return p && ['emily', p.id];
  },
  fight: () => {
    const e = since('fight', 2880),
      a = e && e.ids.find(i => i !== 'brad' && atHearth(i));
    return a && [a, [spouseOf(a), ...bloodOf(a)].find(i => i && atHearth(i))];
  },
  suit: () => ['recon', 'ghillie'].includes(wornIn(P('derek'), 'suit')),
  contact: () => !!G.goal.contact,
  friends: () => !!G.goal.res,
  lesson: () => {
    const p = sixHome().find(p => p.id !== 'rachel' && learned(p).length);
    return p && ['rachel', p.id];
  },
  colonel: () => !!knownOf('ri') && !!believed('ri', 'name'),
  guilt: () => G.towns.some(o => o.seen && o.seen.wronged),
  rain: () => weather().rain > 0.3,
};
const since = (what, t) => {
  const e = G.kin.ev[what];
  return e && G.t - e.t < t ? e : null;
};
function talkDue() {
  const K = G.kin,
    N = KIN.fire,
    h = hour();
  if (G.guide || h < N.hours[0] || h >= N.hours[1] || sixHome().length < 2) return null;
  // nobody makes small talk in the days after a death, or while one of them is held
  const heavy = Object.keys(G.known.taken).some(i => core(P(i))) || Object.values(K.lost).some(q => G.t - q.t < KIN.grief.mourn[1] && !q.later);
  const L = [];
  for (const [key, T] of Object.entries(KIN.talks)) {
    if (
      K.said[key] ||
      (T.from || 0) > day() ||
      (T.whole && sixHome().length < PEOPLE.length) ||
      (heavy && !T.on) ||
      G.t < K.next - (T.on ? N.gap[1] - N.gap[0] : 0)
    )
      continue;
    const w = TALK_WHEN[key] ? TALK_WHEN[key]() : true,
      ids = Array.isArray(w) ? w : w ? T.who : null;
    if (ids && ids.length > 1 && ids.every(i => i && atHearth(i))) L.push({ key, on: T.on, ids });
  }
  const now = L.filter(q => q.on),
    q = L.length && pick(now.length ? now : L);
  if (!q) return null;
  K.next = G.t + N.gap[1];
  return { kind: 'talk', key: q.key, ids: q.ids, t: G.t, until: G.t + N.lasts };
}

// ---- Arguments ----
// Called by the page once an order has been given at camp. Why somebody might object to it: { p, why }, or null
function riskOf(t) {
  const A = KIN.argue,
    k = t.tasks.find(q => !['return', 'hide', 'halt'].includes(q.kind));
  if (!k) return null;
  const L = leads(t),
    hurt_ = L.find(p => p.wound > 0),
    worn = L.find(p => (p.mood ?? FOLK.mood.start) < A.worn);
  if (hurt_) return { p: hurt_, why: 'hurt', k };
  if (worn) return { p: worn, why: 'worn', k };
  if (A.jobs.includes(k.kind)) return { p: L.find(p => atHearth(spouseOf(p.id))) || L[0], why: 'danger', k };
  if (t.people.length === 1 && isNight() && Object.values(G.known.enemy).some(e => G.t - e.t < A.fresh && dist(e, k) < A.near))
    return { p: L[0], why: 'alone', k };
  return null;
}
function kinArgue(ts) {
  const K = G.kin;
  if (!S.kin || !K || G.over || G.raid || G.guide || G.t - K.quarrel < KIN.argue.gap) return null;
  for (const t of ts) {
    if (!G.teams.includes(t) || !atCamp(t) || !t.tasks.length) continue;
    const r = riskOf(t),
      by = r && [spouseOf(r.p.id), ...bloodOf(r.p.id)].find(i => i && atHearth(i));
    if (!by) continue;
    K.quarrel = G.t;
    return (K.now = { kind: 'argue', ids: [by, r.p.id], why: r.why, team: t.id, t: G.t, until: G.t + 60 });
  }
  return null;
}

// ---- What is said ----
// The lines of a moment, as [id, words]
function kinLines(m) {
  const as = L => L.filter(l => m.ids[l[0]] || !l[0]).map(l => [m.ids[l[0]], kinWords(l[1], m)]);
  if (m.kind === 'talk') return as(KIN.talks[m.key].lines);
  if (m.kind === 'table') return as(KIN.table.lines);
  if (m.kind === 'argue') return as(KIN.argument[m.why]);
  if (m.kind === 'grief') {
    const M_ = KIN.mourners,
      L = m.ids.length > 1 ? M_[m.blood ? 'blood' : 'couple'] : [M_[m.blood ? 'blood' : 'couple'][0], M_.alone];
    return as(m.away ? [M_.away, ...L] : L);
  }
  // begging: '' is what you know and say yourself
  const B = KIN.begging,
    s = m.ids[0],
    k = G.known.taken[m.about],
    L = [];
  if (k.at) L.push(['', B.know]);
  if (m.again) L.push([s, m.again === 'no' ? B.again : B.seen]);
  else L.push([s, B[s]]);
  if (!k.at) L.push(['', B.where], [s, B.then]);
  if (P(s).wound > 0) L.push(['', B.hurt], [s, B.walk]);
  return L.map(l => [l[0], kinWords(l[1], m)]);
}
// What you can answer: { key, label, note }
function kinChoices(m) {
  const w = s => kinWords(s, m),
    a = first(m.ids[0]),
    b = first(m.about || m.ids[1] || m.ids[0]);
  if (m.kind === 'talk' || m.kind === 'table')
    return (m.kind === 'talk' ? KIN.talks[m.key] : KIN.table).ask
      .map(([label, note, , fx], i) => ({ key: i, label: w(label), note: w(note), fx }))
      .filter(c => !c.fx.food || G.camp.food >= c.fx.food);
  if (m.kind === 'argue') {
    const L = [{ key: 'go', label: `${b} goes as ordered`, note: `${a} will not forget it, either way` }];
    if (!P(m.ids[0]).wound && teamOf(m.team).people.length < FIELD.maxPeople)
      L.push({
        key: 'along',
        label: `Let ${a} go too`,
        note: G.camp.operator === m.ids[0] ? 'Nobody is left at the radio until you choose someone' : 'They go together',
      });
    return [...L, { key: 'off', label: 'Call it off', note: `${b} stays, and is not happy about it` }];
  }
  if (m.kind === 'plea') {
    const k = G.known.taken[m.about],
      L = [
        {
          key: 'yes',
          label: `Yes. ${a} goes`,
          note: k.at ? `A promise: send ${a} with the rescue within ${Math.round(KIN.plea.keep / 60)} hours` : 'A promise, for as soon as we know where',
        },
      ];
    if (!m.again) L.push({ key: 'wait', label: 'Not yet', note: k.at ? 'We watch the place first' : 'We find out where first' });
    return [...L, { key: 'no', label: `No. ${a} stays here`, note: 'Others will go' }];
  }
  return [
    { key: 'bye', label: 'Say goodbye together', note: 'Work stops for three hours, and there will be a marker' },
    { key: 'time', label: `Give ${a} time`, note: `A promise: ${a} stays home for two days` },
    { key: 'work', label: 'There is work to do', note: 'It is true, and it is hard to hear' },
  ];
}
// Your answer. Returns the last line, as [id, words]
function kinChoose(key) {
  const K = G.kin,
    m = K.now;
  if (!m || !kinChoices(m).some(c => c.key === key)) return null;
  const said = l => [m.ids[l[0]] || m.ids[0], kinWords(l[1], m)],
    a = P(m.ids[0]),
    b = m.ids[1] && P(m.ids[1]);
  K.now = null;
  if (m.kind === 'talk' || m.kind === 'table') {
    const [, , answer, fx] = (m.kind === 'talk' ? KIN.talks[m.key] : KIN.table).ask[key];
    if (m.kind === 'talk') K.said[m.key] = G.t;
    else K.lost[m.about].later = 1;
    if (fx.food) G.camp.food -= fx.food;
    if (fx.trust) trustUp(townOf(GOALS.town), fx.trust);
    for (const i of m.ids) cheer(P(i), fx.pair || 0);
    for (const p of campPeople()) cheer(p, fx.all || 0);
    return said(answer);
  }
  if (m.kind === 'argue') {
    const A = KIN.argue,
      t = teamOf(m.team);
    if (key === 'go') {
      cheer(a, A.go);
      K.stake[b.id] = { by: a.id, t: G.t, wound: b.wound || 0 };
    } else if (key === 'along') {
      cheer(a, A.along);
      const q = teamWith(a);
      if (leads(q).length > 1) split(q, [a.id]);
      if (G.camp.operator === a.id) {
        G.camp.operator = null;
        log('warn', 'The radio tent is empty. Nobody can call you, and you can call nobody, until you put someone in it.');
      }
      group([t, teamWith(a)]);
    } else {
      cheer(a, A.off[0]);
      cheer(b, A.off[1]);
      Object.assign(t, { tasks: [], path: [] });
      heard(t, 'At camp');
    }
    return said(KIN.argument[key]);
  }
  if (m.kind === 'plea') {
    const N = KIN.plea,
      q = (K.plea[m.about] = { ...K.plea[m.about], st: key, t: G.t });
    if (m.again) q.twice = true;
    if (key === 'wait') q.again = G.t + N.wait[1];
    cheer(a, key === 'wait' ? N.wait[0] : N[key]);
    return [a.id, kinWords(KIN.begging[key], m)];
  }
  const N = KIN.grief;
  K.lost[m.about].done = 1;
  K.lost[m.about].t = G.t;
  if (key === 'bye') {
    for (const p of campPeople()) cheer(p, N.bye);
    if (G.camp.job) G.camp.job.t += N.stop;
    const i = K.graves.length,
      q = atCabin() ? cabinSpot([N.at[0] + i * N.apart, N.at[1]]) : { x: G.camp.x + 34 + i * 9, y: G.camp.y - 34 };
    K.graves.push({ id: m.about, x: q.x, y: q.y, t: G.t });
    log('info', `Everyone stood together for a while. There is a marker for ${P(m.about).name} under the trees.`, q);
  } else if (key === 'time') K.rest[a.id] = G.t + N.rest[0];
  else cheer(a, N.work);
  return said(KIN.mourners[key]);
}
// Whether someone here was promised they could come for one of those held in this place: captive.js
const kinComes = (t, L) => !!G.kin && L.some(p => (G.kin.plea[p.id] || {}).st === 'yes' && t.people.includes(spouseOf(p.id)));
