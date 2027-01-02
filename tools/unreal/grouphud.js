// The page of the groups as the Unreal game paints it, in the same flat list as planhud.js: every group you know of, what it was doing when
// it was last heard, its last calls, and what you can ask of it. A voice on an old code is answered here too, and the hills are searched.
// Loaded after planhud.js, ridge.js and fate.js. Nothing is decided here: every button goes through their functions.
//   groupOpen(id), groupShut(), groupIsOpen()
//   groupHud(W, H)               the entries. Call it every picture while it is open
//   groupMouse(what, x, y)       'move', 'down', 'up'
//   groupKey(c)                  true when the key was for this page
//   groupCallsYou()              words for a button on the map when something waits for an answer here, or null
const GH = { open: false, id: null, who: null, x: -1, y: -1, hits: [], down: null, say: '', bad: false, u: 1 };
const groupShut = () => void Object.assign(GH, { open: false, hits: [], down: null }),
  groupIsOpen = () => GH.open,
  groupCallsYou = () =>
    visitAsks()
      ? `The ${grpOf(G.visit.g).name} is in the yard, and asks for help`
      : G.hail
        ? `A voice says it is the ${grpOf(G.hail.g).name}`
        : G.known.ridge && !ridgeGroup()
          ? 'Somebody is in the hills'
          : null,
  ghList = () => G.groups.filter(g => g.told && (!g.rep.over || g.rep.doubt)),
  ghTeams = () => G.teams.filter(t => leads(t).length && !atRadio(t) && !t.hunt && !(t.tasks[0] && t.tasks[0].kind === 'hstay')),
  ghName = t => listOf(t.people.slice(0, 3).map(first)) + (t.people.length > 3 ? ` and ${t.people.length - 3} more` : '');
function groupOpen(id) {
  Object.assign(GH, { open: true, id: id || (visitAsks() ? 'visit' : G.hail ? 'hail' : null), say: '', down: null });
  return true;
}
const ghTell = (r, yes) => {
  GH.bad = !r.ok;
  GH.say = r.ok ? r.say || r.text || yes || '' : r.why;
  return r.ok;
};
function groupHud(W_, H_) {
  const A = [],
    C = PH_C,
    u = (GH.u = Math.min(W_ / 1920, H_ / 1080)),
    X = (W_ - 1920 * u) / 2,
    Y = (H_ - 1080 * u) / 2,
    box = (x, y, w, h, c) => A.push(['b', X + x * u, Y + y * u, w * u, h * u, c]),
    text = (q, x, y, size, c = C.text, w = 0, to = 'left') => A.push(['t', w ? phCut(String(q), size, w) : String(q), X + x * u, Y + y * u, size * u, c, to]),
    over = (x, y, w, h) => GH.x >= X + x * u && GH.x < X + (x + w) * u && GH.y >= Y + y * u && GH.y < Y + (y + h) * u,
    button = (q, x, y, act, on = false, w = phWide(q, 17) + 24) => {
      box(x, y, w, 32, on ? C.ok : over(x, y, w, 32) ? C.line : C.square);
      box(x, y + 31, w, 1, on ? C.on : C.line);
      text(q, x + w / 2, y + 6, 17, C.text, w - 10, 'center');
      GH.hits.push({ x: X + x * u, y: Y + y * u, w: w * u, h: 32 * u, act });
      return w + 8;
    },
    row = (L, x, y, w) => {
      let a = x;
      for (const [q, act, on] of L) {
        const v = Math.min(w, phWide(q, 17) + 24);
        if (a + v > x + w) {
          a = x;
          y += 38;
        }
        a += button(q, a, y, act, on, v);
      }
      return y + 46;
    },
    para = (q, x, y, size, c, w, most) => {
      for (const l of phLines(q, size, w, most)) {
        text(l, x, y, size, c);
        y += size * 1.35;
      }
      return y;
    };
  GH.hits = [];
  const L = ghList(),
    hills = G.known.ridge && !ridgeGroup(),
    guests = visitAsks(),
    ids = [...(guests ? ['visit'] : []), ...(G.hail ? ['hail'] : []), ...L.map(g => g.id), ...(hills ? ['hills'] : [])],
    T = ghTeams();
  if (!ids.includes(GH.id)) GH.id = ids[0] || null;
  if (!T.some(t => t.id === GH.who)) GH.who = T[0] ? T[0].id : null;
  box(-X / u, -Y / u, W_ / u, H_ / u, C.back);
  box(60, 60, 1800, 960, C.panel);
  text('The groups', 90, 82, 32);
  button('Back to the map', 1660, 84, { shut: true }, false, 170);
  // whom you know of
  let y = 150;
  const item = (id, name, line, c = C.dim) => {
    const on = GH.id === id;
    box(90, y, 480, 74, on ? C.line : over(90, y, 480, 74) ? C.line : C.square);
    if (on) box(90, y, 5, 74, C.on);
    text(name, 110, y + 11, 21, C.text, 440);
    text(line, 110, y + 42, 16, c, 440);
    GH.hits.push({ x: X + 90 * u, y: Y + y * u, w: 480 * u, h: 74 * u, act: { id } });
    y += 82;
  };
  if (guests) item('visit', 'In the yard', `The ${grpOf(guests.g).name} asks for help`, C.warn);
  if (G.hail) item('hail', 'A voice on the radio', `Says it is the ${grpOf(G.hail.g).name}`, C.warn);
  for (const g of L.slice(0, 7))
    item(g.id, g.name, g.rep.doubt ? 'We do not answer them' : `${g.rep.note}, ${ago(g.rep.t)}`, g.rep.doubt || g.rep.missed ? C.warn : C.dim);
  if (hills) item('hills', 'Somebody in the hills', 'Nobody has met them yet');
  if (!ids.length) para('There are no groups yet. A town that trusts us enough can raise one.', 90, y, 19, C.dim, 470);
  const x = 620,
    w = 1200,
    pickTeam = y => {
      text('Who goes?', x, y, 19, C.dim);
      return T.length
        ? row(
            T.map(t => [ghName(t), { who: t.id }, GH.who === t.id]),
            x,
            y + 30,
            w,
          )
        : para('None of the six is free to go.', x, y + 30, 17, C.warn, w) + 10;
    };
  y = 150;
  if (GH.id === 'visit') visitPage();
  else if (GH.id === 'hail') hailPage();
  else if (GH.id === 'hills') hillsPage();
  else if (GH.id) groupPage(grpOf(GH.id));
  if (GH.say) {
    const S_ = phLines(GH.say, 19, 1150, 3);
    box(x, 1000 - S_.length * 26, w, S_.length * 26 + 12, GH.bad ? C.no : C.ok);
    S_.forEach((q, i) => text(q, x + 18, 1006 - (S_.length - i) * 26, 19));
  }
  return A;

  function visitPage() {
    const v = guests,
      g = grpOf(v.g),
      raid = v.kind === 'raid';
    text(raid ? `The ${g.name} wants to raid with us` : `The ${g.name} asks us to look at a place`, x, y, 27);
    text(
      `${listOf(v.who.map(i => P(i).name))} came on foot. They can stay for ${Math.max(5, Math.round((v.until - G.t) / 5) * 5)} more minutes.`,
      x,
      y + 40,
      19,
      C.dim,
    );
    y = para(visitWords(v), x, y + 82, 20, C.text, w) + 8;
    y = para(
      `That is ${(dist(G.camp, v) / 1000).toFixed(1)} km to the ${compass(G.camp, v)} of us.${raid ? ' The plan is made here, over the map, and you can still change it or say no.' : ` We would have ${VISIT.favor.days} days for it.`}`,
      x,
      y,
      18,
      C.dim,
      w,
    );
    y = pickTeam(y + 20);
    row(
      [
        [raid ? 'Sit down with them and plan it' : 'Go and look', { visit: true }],
        ['We cannot help now', { visit: false }],
      ],
      x,
      y,
      w,
    );
  }
  function hailPage() {
    const c = G.hail,
      g = grpOf(c.g);
    text(`A voice says it is the ${g.name}`, x, y, 27);
    y = para(
      `"${c.who} is dead and we went to ground. ${c.name} leads us now. What do we do?" It may be them. It may be soldiers who found their radio. They will wait on the air for ${Math.max(0, Math.round((c.until - G.t) / 5) * 5)} more minutes.`,
      x,
      y + 44,
      19,
      C.text,
      w,
    );
    text(`Test them. They will stand for ${FATE.hail.asks} questions.`, x, y + 20, 19, C.dim);
    y = row(
      Object.entries(GH_TESTS)
        .filter(([k]) => !c.asked.includes(k))
        .map(([k, q]) => [q, { hail: k }]),
      x,
      y + 52,
      w,
    );
    for (const q of c.said) y = para(q, x, y, 18, C.warn, w) + 6;
    text('Your answer', x, y + 16, 19, C.dim);
    y = row(
      [
        ['Give them the code and take them back', { reply: 'code' }],
        [`Meet us at ${groupHome(g).name}`, { reply: 'meet' }],
        ['Stay off the air', { reply: 'no' }],
      ],
      x,
      y + 48,
      w,
    );
    para(
      'If it is soldiers, the code lets them read us and answer in the name of the group, and they will be waiting wherever you agree to meet. Someone can be there first, and watch from far off.',
      x,
      y,
      17,
      C.dim,
      w,
    );
  }
  function hillsPage() {
    const K = G.known.ridge,
      n = Object.keys(K.signs).length;
    text('Somebody lives in the hills', x, y, 27);
    y = para(
      `${n} ${n > 1 ? 'signs' : 'sign'} of them so far. They must be within ${(K.r / 1000).toFixed(1)} km of ${locName(K)}, to the ${compass(G.camp, K)} of us. They are not soldiers. The more signs we have, the quicker someone finds them.`,
      x,
      y + 44,
      19,
      C.text,
      w,
    );
    y = pickTeam(y + 24);
    row([['Go and look for them', { seek: true }]], x, y, w);
  }
  function groupPage(g) {
    const r = g.rep,
      lt = r.led && ledBy(g),
      friend = g.ridge && ridgeFriend(g);
    text(g.name, x, y, 27);
    text(`${r.n} people, led by ${lt ? first(r.led) : P(g.leader).name}`, x, y + 40, 19, C.dim);
    y =
      para(
        `Last heard ${ago(r.t)} near ${locName(r)}: ${r.note}.${r.missed ? ` They have missed ${r.missed} ${r.missed > 1 ? 'calls' : 'call'}.` : ''}`,
        x,
        y + 72,
        19,
        r.missed ? C.warn : C.text,
        w,
      ) + 14;
    if (r.doubt) {
      y = para('We do not answer them any more. If it was them after all, someone has to bring them the code.', x, y, 18, C.warn, w) + 8;
      return void row([['Hear them again', { doubt: false }]], x, y, w);
    }
    // the last calls, one under the other, so that a greeting that is not like the others shows
    const calls = callsOf(g.id).slice(-6).reverse();
    text('Their last calls', x, y, 19, C.dim);
    text(`Agreed greeting: "${hailOf(g)}"`, x + w, y, 17, C.dim, 0, 'right');
    y += 32;
    if (!calls.length) y = para('None yet.', x, y, 17, C.dim, w);
    for (const c of calls) {
      box(x, y, w, 30, C.square);
      text(`Day ${day(c.t)}, ${clock(c.t)}`, x + 12, y + 6, 16, C.dim, 170);
      text(`"${c.hi}"`, x + 200, y + 6, 16, C.text, 250);
      text(`${c.note}, near ${locName(c)}`, x + 470, y + 6, 16, C.text, 710);
      y += 34;
    }
    y += 14;
    if (lt) {
      const M = members(g).filter(p => p.vol);
      text(`Who takes over if ${first(r.led)} falls?`, x, y, 19, C.dim);
      y = row(
        M.map(p => [first(p.id), { second: p.id }, g.second === p.id]),
        x,
        y + 30,
        w,
      );
      para('A group that knows whom to follow is far more likely to stay together.', x, y, 17, C.dim, w);
      return;
    }
    text('Is it really them?', x, y, 19, C.dim);
    y = row([...Object.entries(GH_TESTS).map(([k, q]) => [q, { test: k }]), ['Stop trusting them', { doubt: true }]], x, y + 30, w);
    if (!g.ridge) return;
    y =
      para(
        `They take no orders from us, but we can ask. To watch a place: ${ridgeHope(g, 'watch').toLowerCase()}. To raid one: ${ridgeHope(g, 'raid').toLowerCase()}.`,
        x,
        y + 6,
        18,
        C.text,
        w,
      ) + 14;
    if (friend) y = para(`${first(friend.people[0])} lives with them. An order to ${first(friend.people[0])} brings them home.`, x, y, 18, C.ok, w) + 10;
    y = pickTeam(y);
    row([...(friend ? [] : [['Go and live with them', { join: true }]]), ['Take them food and ammunition', { gift: true }]], x, y, w);
  }
}
const GH_TESTS = { hi: 'Ask for the greeting', name: 'Ask what only they can know', listen: 'Listen where the signal comes from' };
function ghAct(a) {
  const t = teamOf(GH.who);
  GH.say = '';
  if (a.shut) groupShut();
  else if (a.id) GH.id = a.id;
  else if (a.who) GH.who = a.who;
  else if ('visit' in a) {
    const r = visitAnswer(a.visit, GH.who);
    ghTell(r);
    if (r.plan) groupShut(); // the planning table opens by itself
  } else if (a.hail) ghTell(hailAsk(a.hail));
  else if (a.reply) ghTell(hailAnswer(a.reply), { code: 'They have our code.', meet: 'They will be there.', no: 'We told them to stay off the air.' }[a.reply]);
  else if (a.seek) ghTell(ridgeSeek(t), 'They are on their way to the hills.');
  else if (a.join) ghTell(ridgeJoin(t), 'They are on their way.');
  else if (a.gift) ghTell(ridgeGift(t), 'They are on their way.');
  else if (a.second) ghTell(nameSecond(GH.id, a.second), `${first(a.second)} knows.`);
  else if (a.test) ghTell(groupTest(GH.id, a.test));
  else if ('doubt' in a) ghTell(groupDoubt(GH.id, a.doubt), a.doubt ? 'We do not answer them any more.' : 'We will hear them again.');
}
function groupMouse(what, x, y) {
  if (!GH.open || what === 'wheel') return;
  GH.x = x;
  GH.y = y;
  const h = GH.hits.find(q => x >= q.x && y >= q.y && x < q.x + q.w && y < q.y + q.h);
  if (what === 'down') GH.down = h ? JSON.stringify(h.act) : null;
  else if (what === 'up') {
    if (h && GH.down === JSON.stringify(h.act)) ghAct(h.act);
    GH.down = null;
  }
}
function groupKey(c) {
  if (!GH.open || c !== 'escape') return false;
  groupShut();
  return true;
}
