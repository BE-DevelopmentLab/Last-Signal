// The demo: open the game with ?demo at the end of the address. It is the same game with the same rules, saved apart from the normal one,
// but the map shows what is true: every patrol and where it is going, posts, police, the UN, tracks and your own people.
// Nothing here changes the game or draws on its chance, so the enemy does what it would have done unwatched.
const WATCH = {
  on: /[?&]demo\b/.test(location.search),
  show: true, // off: the map as a player of the normal game would see it
  follow: null, // the patrol, deputy or UN group the view stays with
  game: null,
  log: [], // what the enemy did, newest last: { t, text, x, y }
  trail: {}, // where each has been: id -> [{ x, y, t }]
  was: {}, // what each patrol was doing at the last step
  truthN: 0,
  key: '',
};
const WATCHED = { start: { tx: 4600, ty: 5200, D: 11000, yaw: 0, pitch: 1.15 }, trail: 240, step: 60, log: 80, listed: 7, fix: 720, foot: 1300 }; // minutes of trail, metres between its points, events kept and listed, minutes a radio fix stays, metres shown on foot
const revealed = () => WATCH.on && WATCH.show;
const DOES = {
  route: 'on its round',
  rest: 'resting',
  tosearch: 'going to search',
  search: 'searching',
  toambush: 'going to lie in wait',
  ambush: 'lying in wait',
  toblock: 'going to close the road',
  block: 'closing the road',
  tosweep: 'going to search houses',
  sweep: 'searching houses',
  hunt: 'chasing',
  track: 'following tracks',
  gather: 'gathering to raid the camp',
  raid: 'attacking the camp',
  report: 'going to report your camp',
  refit: 'going back for replacements',
};
const LAW_DOES = { go: 'driving out', stay: 'stopped', home: 'driving home' };
const inHours = m => (m < 90 ? Math.max(1, Math.round(m)) + ' min' : Math.round(m / 60) + ' h');
const isRest = p => p.mode === 'rest' && !p.path.length;
const patrolDoes = p => {
  if (p.out > G.t) return `wiped out, new soldiers in ${inHours(p.out - G.t)}`;
  if (p.fight) return 'in a firefight';
  if (p.convoy && p.ride) return `driving to ${convoyEnd(p).name}`;
  if (p.convoy && isRest(p))
    return p.leg === 'back'
      ? `stopped in ${PLACE[CONVOY.to].name}`
      : p.n < ENEMY.weak
        ? 'waiting for new soldiers'
        : `at the truck stop, leaves in ${inHours(nextRun(p))}`;
  const who = p.mode === 'hunt' ? p.hunt : p.mode === 'track' && p.tk ? (p.tk.id === 'CAMP' ? 'from the camp' : 'of ' + p.tk.id) : '';
  return (DOES[p.mode] || p.mode) + (who ? ' ' + who : '');
};
const orderWords = o =>
  `ordered to ${{ ambush: 'lie in wait', block: 'close the road', sweep: 'search houses', search: 'search' }[o.mode]} near ${locName(o)}, ${o.t > G.t ? 'sets off in ' + inHours(o.t - G.t) : 'setting off'}`;
const watchable = () => [...G.patrols.filter(p => !p.out), ...G.law.filter(lawHere)];
const lawName = u => (u.kind === 'un' ? 'UN aid truck' : u.name);

// ---------- Keeping track. Called after every step of the clock ----------
function watchNew() {
  Object.assign(WATCH, { game: G, follow: null, log: [], trail: {}, was: {}, truthN: 0, alert: 0, key: '' });
}
function watchNote(text, at) {
  WATCH.log.push({ t: G.t, text, x: at && at.x, y: at && at.y });
  if (WATCH.log.length > WATCHED.log) WATCH.log.shift();
}
const alertLevel = () => [ENEMY.block0, JAM.from, DRONE.from, ENEMY.dogs, ENEMY.allOut].filter(v => G.en.alert > v).length;
const ALERT = [
  'calm',
  'they close roads ahead of you and learn when you call',
  'and they jam your radio',
  'and a drone flies by day',
  'and one patrol gets a dog',
  'and the soldiers of the convoy join raids',
];
function watchStep() {
  if (!WATCH.on) return;
  if (WATCH.game !== G) watchNew();
  for (const p of watchable()) {
    const L = (WATCH.trail[p.id] = WATCH.trail[p.id] || []),
      o = L[L.length - 1];
    if (!o || dist(o, p) > WATCHED.step) L.push({ x: p.x, y: p.y, t: G.t });
    while (L.length && G.t - L[0].t > WATCHED.trail) L.shift();
  }
  for (const p of G.patrols) {
    if (p.out) delete WATCH.trail[p.id]; // the new ones start from the truck stop
    const mode = p.out ? 'out' : p.fight ? 'fight' : p.mode,
      w = WATCH.was[p.id],
      order = p.order ? p.order.mode + Math.round(p.order.x) + Math.round(p.order.y) : '';
    if (w) {
      if (order && order !== w.order) watchNote(`${p.id} ${orderWords(p.order)}.`, p.order);
      if (mode !== w.mode && !['route', 'rest', 'out'].includes(mode)) watchNote(`${p.id}: ${patrolDoes(p)}, near ${locName(p)}.`, p);
      else if (mode !== w.mode && !['route', 'rest', 'out'].includes(w.mode) && mode !== 'out') watchNote(`${p.id} went back to its round.`, p);
      if (p.n < w.n && mode !== 'out') watchNote(`${p.id} lost ${w.n - p.n}, ${p.n} left.`, p);
    }
    WATCH.was[p.id] = { mode, order, n: p.n };
  }
  const a = alertLevel();
  if (a !== WATCH.alert) watchNote(a > WATCH.alert ? `Alert rose: ${ALERT[a].replace('and ', '')}.` : `Alert fell: ${ALERT[a].replace('and ', '')}.`);
  WATCH.alert = a;
  // the notes the game keeps for its last page, as they happen
  for (; WATCH.truthN < G.truth.length; WATCH.truthN++) {
    const k = G.truth[WATCH.truthN],
      p = G.patrols.find(q => !q.out && k.text.startsWith(q.id));
    watchNote(k.text, p);
    WATCH.log[WATCH.log.length - 1].t = k.t;
  }
}

// ---------- The map ----------
// Little people where everybody really is. Called from sync3D
function watchFigures() {
  for (const p of G.patrols) if (!p.out) figure(p.x, p.y, new Array(Math.min(9, p.n)).fill('foe'), 1);
  for (const h of liveHolds()) figure(h.x, h.y, new Array(Math.min(9, h.guards)).fill('foe'), 1);
  for (const u of Object.values(G.named.u)) if (unitOut(u)) figure(u.x, u.y, new Array(u.guards).fill(u.army ? 'un' : 'foe'), 1);
  for (const u of G.law) if (lawHere(u)) figure(u.x, u.y, new Array(Math.min(9, u.guards)).fill(u.kind === 'un' ? 'un' : 'police'), 1);
}
// Drawn with the same tools as the rest of the map, so that labels keep clear of each other. Called from drawMarks
function watchMarks({ c, pr, mark, label, line, flat, ink, paper }) {
  const red = flat ? '#a01f14' : '#ffb3a8',
    path = flat ? '#b41e14' : '#ff6a55',
    amber = flat ? '#9a5200' : '#ffcf96',
    close = V.D < 5200 || flat,
    ring = (p, r, col, w, dash) => {
      const L = [];
      for (let i = 0; i <= 36; i++) L.push({ x: clamp(p.x + Math.cos((i / 36) * 6.2832) * r, 0, W), y: clamp(p.y + Math.sin((i / 36) * 6.2832) * r, 0, W) });
      line(L, col, w, dash);
    };
  // tracks that can still be followed, fading as they age
  for (const k of G.tracks) {
    const u = 1 - (G.t - k.t) / ENEMY.fade;
    if (u <= 0) continue;
    const q = pr(k.x, k.y, 3);
    if (!q.ok) continue;
    c.fillStyle = flat ? `rgba(20,60,150,${0.2 + u * 0.6})` : `rgba(127,224,255,${0.15 + u * 0.6})`;
    c.fillRect(q.x - 1.5, q.y - 1.5, 3, 3);
  }
  // where the enemy believes your radio is
  for (const f of G.en.fixes) {
    if (G.t - f.t > WATCHED.fix) continue;
    ring(f, f.r, amber, 1.5, [3, 4]);
    const q = pr(f.x, f.y, 6);
    if (q.ok && close) label(`They heard a radio here, ${ago(f.t)}`, q.x, q.y, amber, 11);
  }
  if (G.en.camp) {
    const q = mark(G.en.camp, COL.plan, 'dia', 9);
    if (q) label(`They know of a camp here${G.en.raid > G.t ? '. Raid gathers in ' + inHours(G.en.raid - G.t) : ''}`, q.x, q.y + 42, amber, 12.5);
  }
  if (G.en.asm) {
    const q = mark(G.en.asm, COL.plan, 'tri', 8);
    if (q) label('Raiders gather here', q.x, q.y + 20, amber, 12.5);
  }
  const f = WATCH.follow && G.patrols.find(p => p.id === WATCH.follow);
  if (f && f.beat) {
    line([...f.beat, f.beat[0]], flat ? 'rgba(160,31,20,.45)' : 'rgba(255,179,168,.5)', 1.2, [2, 6]);
    f.beat.forEach((b, i) => {
      const q = mark(b, path, '', 3.5);
      if (q) label('Stop ' + (i + 1), q.x + 24, q.y + 4, red, 11);
    });
  }
  for (const p of watchable()) {
    const law = !!p.kind,
      un = p.kind === 'un',
      col = law ? (un ? '#4d9fe0' : '#8f8ce0') : '#e0392b',
      words = law ? (flat ? '#1d4f80' : '#b9dcff') : red,
      on = WATCH.follow === p.id,
      been = WATCH.trail[p.id];
    if (been && been.length > 1) line([...been, p], law ? col : flat ? 'rgba(180,30,20,.4)' : 'rgba(255,106,85,.45)', on ? 2.5 : 1.5, [1, 5]);
    if (p.path.length) {
      line([p, ...p.path], law ? col : path, on ? 3 : 2);
      const e = p.path[p.path.length - 1];
      if (dist(e, p) > 120) mark(e, col, '', 4);
    }
    if (p.order) {
      line([p, p.order], amber, 1.5, [6, 5]);
      ring(p.order, p.order.r || 100, amber, 1.5, [6, 5]);
    }
    if (p.goal && p.goal.r && ['tosearch', 'search'].includes(p.mode)) ring(p.goal, p.goal.r, path, 1.2, [6, 5]);
    // how close your nearest people have to be before this patrol can notice them
    const t = G.teams.filter(q => !atCamp(q) && !q.station && dist(q, p) < 1500).sort((a, b) => dist(a, p) - dist(b, p))[0];
    if (t) ring(p, visR(p, t) * (law ? FOLK.look : 1), flat ? 'rgba(154,82,0,.8)' : 'rgba(255,210,122,.75)', 1.4);
    const q = mark(p, col, 'dia', on ? 10 : 8);
    if (!q) continue;
    const n = law ? p.guards : p.n;
    label(law ? lawName(p) : `${p.id}, ${n}${p.dog ? ' and a dog' : ''}`, q.x, q.y + 22, words, 13.5);
    if (close || on || !['route', 'rest'].includes(p.mode)) label(law ? LAW_DOES[p.mode] || p.mode : patrolDoes(p), q.x, q.y + 37, words, 12);
  }
  for (const p of G.posts) {
    const q = pr(p.x, p.y, 40),
      dn = p.down > G.t;
    if (flat) mark(p, '#a01f14', 'tri', 8);
    if (q.ok)
      label(dn ? `Listening post, burned, back in ${inHours(p.down - G.t)}` : `Listening post, ${p.guards} guards`, q.x, q.y + (flat ? 22 : -34), red, 13);
  }
  for (const h of liveHolds()) {
    const q = mark(h, '#e0392b', '', 5);
    if (q && close) label(`${h.guards} soldiers stay here`, q.x, q.y + 19, red, 12);
  }
  for (const k of G.contacts) {
    if (!k.liar || !close || paper) continue;
    const q = pr(k.x, k.y, 10);
    if (q.ok) label(`${CON[k.id].voice} calls from here, and lies`, q.x, q.y + 14, amber, 11);
  }
  for (const p of G.people) {
    const q = isHeld(p) && !(G.known.taken[p.id] || {}).at && mark(siteOf(p.cap.site), '#ffd27a', 'dia', 7);
    if (q) label(`${p.name} is held here`, q.x, q.y - 14, amber, 12.5);
  }
  const d = G.drone,
    j = G.en.jam;
  if (d) {
    line([d, d.mode === 'home' ? d.home : d.mode === 'watch' ? d.last : d.at], path, 1.5, [2, 5]);
    ring(d, DRONE.see, flat ? 'rgba(154,82,0,.8)' : 'rgba(255,210,122,.75)', 1.4);
    const q = mark(d, '#ff6a55', '', 6);
    if (q)
      label(
        `Drone, ${d.mode === 'watch' ? 'has seen ' + d.on : d.mode === 'home' ? 'flying back' : 'looking for you'}, ${Math.max(0, Math.round(d.air))} min of battery`,
        q.x,
        q.y + 20,
        red,
        12.5,
      );
  }
  if (j) {
    const at = j.kind === 'area' ? j : G.posts.find(p => p.id === j.post);
    if (j.kind === 'area') ring(j, j.r, amber, 2, [2, 5]);
    const q = pr(at.x, at.y, 10);
    if (q.ok)
      label(`${j.kind === 'area' ? 'Every channel jammed here' : `Jams ${j.freq.toFixed(2)}`}, ${inHours(j.until - G.t)} more`, q.x, q.y + 36, amber, 12);
  }
  namedTrue({ c, pr, mark, label, line, flat });
  livingTrue({ mark, label, line, flat });
  groupsTrue({ mark, label, line, flat });
  if (!G.goal.cell) {
    const q = mark(G.cell, '#6fd08c', '', 5);
    if (q && close) label('The resistance meets here', q.x, q.y + 19, ink, 12);
  }
}
// On foot: everyone within reach, also those your people cannot see. Called at the end of drawField
function watchFoot(c, t, L) {
  c.textAlign = 'center';
  const say = (p, text, col) => {
    const m = dist(p, L);
    if (m > WATCHED.foot) return;
    const q = proj(p.x, p.y, 16),
      words = `${text}, ${Math.round(m / 10) * 10} m`;
    if (q.ok && q.x > 0 && q.x < V.W && q.y > 50 && q.y < V.H - 20) halo(c, words, q.x, q.y - 14, col, 12.5);
    else edge(c, p, L, words, col, 12);
  };
  const FOE = '#ff9d8f';
  for (const p of G.patrols)
    if (!p.out && !F.foes.some(f => f.p === p.id && f.seen && !f.dead) && !seesFoe(t, p)) say(p, `${p.id}, ${p.n}, ${patrolDoes(p)}, unseen`, FOE);
  for (const p of G.posts) if (!t.seen[p.id]) say(p, 'Listening post', FOE);
  for (const h of liveHolds()) if (!F.foes.some(f => f.p === h.id && f.seen && !f.dead)) say(h, `${h.guards} soldiers at ${h.id}`, FOE);
  for (const u of G.law) if (lawHere(u) && !F.foes.some(f => f.p === u.id && f.seen && !f.dead)) say(u, lawName(u), '#b9dcff');
  for (const u of namedHere()) if (NAMED.people[u.who] && !F.foes.some(f => f.p === u.id && f.seen && !f.dead)) say(u, NAMED.people[u.who].short, '#f0cdfb');
  for (const f of F.foes) {
    if (f.dead || f.seen) continue;
    const q = proj(f.x, f.y, 8.5);
    if (!q.ok) continue;
    c.strokeStyle = FOE;
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(q.x, q.y - 8, 4, 0, 7);
    c.stroke();
  }
}

// ---------- Staying with someone ----------
function watchCam(dt) {
  if (!WATCH.follow || !revealed()) return;
  const p = watchable().find(q => q.id === WATCH.follow);
  if (!p) {
    WATCH.follow = null;
    return;
  }
  const e = 1 - Math.exp(-dt * 6);
  V.tx = lerp(V.tx, p.x, e);
  V.ty = lerp(V.ty, p.y, e);
  V.fx = lerp(V.fx, p.x, e);
  V.fy = lerp(V.fy, p.y, e);
}
function watchFollow(id) {
  WATCH.follow = WATCH.follow === id ? null : id;
  if (WATCH.follow) {
    V.D = Math.min(V.D, 3000);
    V.fz = Math.max(V.fz, 2.5);
  }
  drawWatch(true);
}
// A click on the map near one of them. True if it hit
function watchPick(x, y) {
  if (!revealed()) return false;
  const near_ = watchable()
    .map(p => ({ p, q: proj(p.x, p.y, 10) }))
    .filter(k => k.q.ok)
    .map(k => ({ id: k.p.id, d: Math.hypot(k.q.x - x, k.q.y - y) }))
    .sort((a, b) => a.d - b.d)[0];
  if (!near_ || near_.d > 26) return false;
  watchFollow(near_.id);
  return true;
}

// ---------- The panel ----------
function drawWatch(force) {
  if (!WATCH.on) return;
  const tab = (id, name, on) => `<button data-w="${id}" class="${on ? 'on' : ''}" aria-pressed="${on}">${name}</button>`,
    tabs = `<h2>Demo</h2><div class="grp tabs">${tab('enemy', 'Enemy', !F.range)}${tab('range', 'Firing range', !!F.range)}</div>`;
  if (!F.range && WATCH.game !== G) watchStep();
  let h = F.range ? tabs + rangePanel() : tabs + `<button class="wide" data-w="show">${WATCH.show ? 'Show only what we know' : 'Show everything'}</button>`;
  if (WATCH.show && !F.range) {
    const a = Math.round(G.en.alert),
      row = (id, name, n, text) =>
        `<button class="foe${WATCH.follow === id ? ' sel' : ''}" data-f="${esc(id)}" aria-pressed="${WATCH.follow === id}"><b>${esc(name)}</b><span class="st">${n}</span><small>${esc(text)}</small></button>`;
    h += `<p class="small">Alert ${a} of 100: ${ALERT.slice(alertLevel() ? 1 : 0, alertLevel() + 1).join(', ')}</p><div class="meter"><i style="width:${a}%"></i></div>`;
    if (G.en.habit) h += `<p class="small">They expect your call at about ${oclock(G.en.habit.h)}.</p>`;
    for (const p of G.patrols) {
      const e = !p.out && p.path.length ? p.path[p.path.length - 1] : null;
      h += row(
        p.id,
        p.id,
        p.out ? '' : p.n + ' soldiers',
        sentence(patrolDoes(p)) + (e && p.mode !== 'hunt' ? ', to ' + locName(e) : '') + (p.order ? `. ${sentence(orderWords(p.order))}` : ''),
      );
    }
    for (const u of G.law) if (lawHere(u)) h += row(u.id, lawName(u), '', `${sentence(LAW_DOES[u.mode] || u.mode)}, near ${locName(u)}`);
    h += `<p class="small dim">Click one to stay with it.</p><h3>What the enemy just did</h3>`;
    h += `<div class="did">${WATCH.log
      .slice(-WATCHED.listed)
      .reverse()
      .map(k => {
        const b = `<time>D${day(k.t)} ${clock(k.t)}</time>${esc(k.text)}`;
        return k.x == null || k.x < 0 ? `<p>${b}</p>` : `<button data-x="${Math.round(k.x)}" data-y="${Math.round(k.y)}">${b}</button>`;
      })
      .join('')}</div>`;
  }
  if (h === WATCH.key && !force) return;
  $('watch').innerHTML = WATCH.key = h;
}
function initWatch() {
  if (!WATCH.on) return;
  document.title = 'Last Signal demo';
  document.body.classList.add('demo');
  $('watch').hidden = false;
  for (const id of ['speed', 'speed2']) $(id).insertAdjacentHTML('beforeend', '<button data-s="20">20×</button>');
  $('watch').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.w === 'range') rangeOpen();
    else if (b.dataset.w === 'enemy') F.range && leaveField();
    else if (F.range) rangeClick(b);
    else if (b.dataset.w) {
      WATCH.show = !WATCH.show;
      WATCH.follow = null;
      drawWatch(true);
    } else if (b.dataset.f) {
      if (watchable().some(p => p.id === b.dataset.f)) watchFollow(b.dataset.f);
    } else {
      WATCH.follow = null;
      V.tx = V.fx = +b.dataset.x;
      V.ty = V.fy = +b.dataset.y;
      V.D = Math.min(V.D, 3200);
      drawWatch(true);
    }
  });
}
