// Screens, controls and the main loop.
const $ = id => document.getElementById(id),
  esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const UI = {
  speed: 0,
  last: 1,
  sel: [],
  wp: [],
  aim: null,
  queue: false,
  kit: false,
  open: {},
  note: null,
  allLog: false,
  hover: null,
  box: null,
  back: true,
  camp: false,
  room: false,
  tab: 'code',
  sound: 1, // how loud: 1, SOUND.low or 0
  title: true,
  logN: -1,
  bear: null,
  pile: 0,
  test: {},
  draft: { cipher: 'keyword', key: '', name: '' },
  msg: '',
  msgKey: 'cur',
  hand: { key: '' },
  seed: 1,
};
const SAVE = WATCH.on ? 'last-signal-demo' : 'last-signal-save-2'; // games saved by the first version used fixed teams and cannot be carried over

// ---- The code breaker in the background ----
let worker = null,
  jobs = {},
  jobN = 0;
try {
  worker = new Worker(URL.createObjectURL(new Blob([solverMain.toString() + '\nsolverMain(self);'], { type: 'text/javascript' })));
  worker.onmessage = e => {
    const f = jobs[e.data.id];
    delete jobs[e.data.id];
    if (f) f(e.data);
  };
  worker.postMessage({ init: { b64: QUAD_B64, lo: QUAD_LO, s: QUAD_S, mono: MONO, words: WORDS.split(' ') } });
} catch (e) {
  worker = null;
}
let local = null;
S.solve = (msgs, cipher, cb) => {
  if (worker) {
    jobs[++jobN] = cb;
    worker.postMessage({ id: jobN, msgs, cipher });
  } else {
    if (!local) {
      local = solverMain();
      local.init({ b64: QUAD_B64, lo: QUAD_LO, s: QUAD_S, mono: MONO, words: WORDS.split(' ') });
    }
    setTimeout(() => cb(local.solve(msgs, cipher)), 30);
  }
};

// ---- Sound: Morse for coded traffic, a burst of static for voice ----
let AC = null;
const MORSE = {
  A: '.-',
  B: '-...',
  C: '-.-.',
  D: '-..',
  E: '.',
  F: '..-.',
  G: '--.',
  H: '....',
  I: '..',
  J: '.---',
  K: '-.-',
  L: '.-..',
  M: '--',
  N: '-.',
  O: '---',
  P: '.--.',
  Q: '--.-',
  R: '.-.',
  S: '...',
  T: '-',
  U: '..-',
  V: '...-',
  W: '.--',
  X: '-..-',
  Y: '-.--',
  Z: '--..',
};
function beep(cipher, voice) {
  if (!UI.sound || !AC) return;
  const t0 = AC.currentTime + 0.02,
    g = AC.createGain();
  g.connect(soundOut());
  g.gain.value = 0;
  const n = AC.createBufferSource(),
    b = AC.createBuffer(1, AC.sampleRate * 1.3, AC.sampleRate),
    d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  n.buffer = b;
  const f = AC.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1700;
  const ng = AC.createGain();
  ng.gain.setValueAtTime(voice ? 0.07 : 0.025, t0);
  ng.gain.linearRampToValueAtTime(0, t0 + 1.2);
  n.connect(f);
  f.connect(ng);
  ng.connect(soundOut());
  n.start(t0);
  if (voice) return;
  const o = AC.createOscillator();
  o.frequency.value = 640;
  o.connect(g);
  let t = t0;
  for (const ch of cipher.slice(0, 5)) {
    for (const s of MORSE[ch] || '') {
      const L = s === '.' ? 0.045 : 0.13;
      g.gain.setValueAtTime(0.09, t);
      g.gain.setValueAtTime(0, t + L);
      t += L + 0.045;
    }
    t += 0.09;
  }
  o.start(t0);
  o.stop(t + 0.1);
}
let airT = 0;
S.onAir = (tx, nodes) => {
  if (nodes[0].id !== 'camp' && !G.teams.some(t => t.id === nodes[0].id)) return;
  $('air').hidden = false;
  $('air').innerHTML =
    `On the air for ${tx.sec.toFixed(0)} seconds, ${esc(tx.key === 'none' ? 'in the clear' : tx.key)}<span>${esc((tx.cipher.match(/.{1,5}/g) || []).slice(0, 9).join(' '))}</span>`;
  airT = performance.now() + 2600;
  beep(tx.cipher, tx.key === 'none' || G.method === 'voice');
};
let toastT = 0;
function toast(html, ms = 4500) {
  $('toast').innerHTML = keyWords(homeWords(html));
  toastT = performance.now() + ms;
}

function setSpeed(s) {
  if (s) UI.last = s;
  UI.speed = s;
  for (const b of document.querySelectorAll('[data-s]')) b.classList.toggle('on', +b.dataset.s === s);
}
const save = () => {
  try {
    if (G && !G.over && !UI.title && !UI.intro && !F.range) localStorage.setItem(SAVE, JSON.stringify(G));
  } catch (e) {
    if (UI.noSave) return; // storage is off or full: said once
    UI.noSave = true;
    toast('<b class="k-bad">This game is not being saved.</b> The browser is out of room, or keeps nothing for this page.', 12000);
  }
};
// The six have had other names. Games saved before carry over, once. June became Jude, and is now Jake; June Lee Ratliff, a volunteer, is still called June
const OLD_NAMES = { june: 'jake', jude: 'jake', ruth: 'emily', dean: 'brad', eli: 'derek', nora: 'amanda', sam: 'rachel' },
  renamed = s => {
    if (!s) return s;
    if (!s.includes('"id":"ruth"')) return family(s);
    const up = w => w[0].toUpperCase() + w.slice(1);
    for (const [a, b] of Object.entries(OLD_NAMES))
      s = s
        .replace(new RegExp(`\\b${a}\\b`, 'g'), b)
        .replace(new RegExp(`\\b${a.toUpperCase()}\\b`, 'g'), b.toUpperCase())
        .replace(new RegExp(`\\b${up(a)}\\b(?! Lee)`, 'g'), up(b));
    return family(s);
  },
  // before December 24, 2026 the six were not one family
  family = s =>
    s
      .replace(/\b(Emily) Calloway\b|\b(Derek) Stroud\b|\b(Amanda) Voss\b/g, (_, a, b, c) => (a || b || c) + ' Marsh')
      .replace(/\bRachel Okafor\b/g, 'Rachel Ashby');
const loadSave = (key = SAVE) => {
  try {
    const s = JSON.parse(renamed(localStorage.getItem(key)));
    return s && s.v === 1 ? s : null;
  } catch (e) {
    return null;
  }
};
function useSave(s) {
  G = s;
  fitGame(G);
  for (const t of G.teams) delete t.drive;
  for (const p of G.patrols) delete p.fight;
  G.trucks = G.trucks.filter(q => !q.owner);
  for (const p of Object.values(G.en.piles)) p.busy = false;
  if (G.job) G.job.busy = false;
  raidLoad(G);
}

// ---- Left panel ----
let leftKey = '',
  barKey = '';
const planText = t =>
  t.plan && t.plan.length
    ? t.plan.map(k => TASK[k.kind] + (k.x && !['return', 'hide', 'halt'].includes(k.kind) ? ' (' + locName(k) + ')' : '')).join(', then ')
    : t.station
      ? 'Living in ' + PLACE[t.station].name
      : 'Waiting for orders';
const sels = () => UI.sel.map(teamOf).filter(Boolean),
  pickTeams = (ids, add) => {
    if (ids.length > 1) ids = ids.filter(i => !atRadio(teamOf(i))); // whoever is at the radio stays there
    UI.sel = add ? (ids.length === 1 && UI.sel.includes(ids[0]) ? UI.sel.filter(i => i !== ids[0]) : [...new Set([...UI.sel, ...ids])]) : ids;
    UI.camp = false;
    UI.grp = UI.gaim = null;
    UI.wp = [];
    UI.aim = null;
    UI.queue = false;
    UI.hover = null;
    $('menu').hidden = true;
    drawLeft(true);
  };
const names = t => t.people.map(i => first(i)).join(', '),
  fresh = t => atCamp(t) || G.t - t.rep.t < 20;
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
// A word or two for the list: what they are doing, and how old the news is
const nowDoing = t =>
  t.people.includes(G.camp.operator) && isIdle(t)
    ? 'on the radio'
    : isIdle(t)
      ? 'at camp'
      : t.hunt && fresh(t)
        ? '<span class="k-bad">being chased</span>'
        : (t.plan && t.plan.length ? TASK[t.plan[0].kind] : t.station ? 'Living in ' + PLACE[t.station].name : 'Waiting') +
          (fresh(t) ? '' : ', ' + ago(t.rep.t));
const nameOf = t => (t.people.length > 1 ? `${first(leads(t)[0].id)} and ${t.people.length - 1} more` : leads(t)[0].name);
// What the picked people are good at, under their name
const specialties = t => {
  const L = t.people.map(P),
    trade = p => (p.vol ? p.trade || 'volunteer' : p.skill);
  return `<span class="spec">${
    L.length === 1
      ? `<em>${esc(cap1(trade(L[0])))}.</em>${core(L[0]) ? ' ' + SKILL[L[0].skill] + '.' : ''}${alsoCan(L[0])}`
      : L.map(p => `${esc(first(p.id))}, <em>${esc(trade(p))}</em>`).join('<br>')
  }</span>`;
};
function drawLeft(force) {
  const c = G.camp;
  UI.sel = UI.sel.filter(teamOf);
  if (UI.field || !UI.sel.length) UI.aim = null;
  const S_ = sels();
  const ae = document.activeElement;
  if (!force && ae && ($('left').contains(ae) || $('orders').contains(ae)) && /SELECT|INPUT/.test(ae.tagName)) return;
  let h = `<div id="who"><button class="team ${UI.camp ? 'sel' : ''}" data-camp><b>${atCabin() ? 'Cabin' : 'Camp'}</b><span class="st">${c.move ? 'moving' : c.batt <= 0 ? '<span class="k-bad">no power</span>' : c.cond <= 0 ? '<span class="k-bad">radio dead</span>' : manned() ? esc(first(c.operator)) + ' on the radio' : '<span class="k-warn">radio unmanned</span>'}</span></button>`;
  for (const t of G.teams)
    h += `<button class="team ${S_.includes(t) ? 'sel' : ''}" data-team="${esc(t.id)}" title="${esc(names(t) + (isIdle(t) ? '' : '. ' + planText(t)))}"><b><i style="background:${SHIRT[leads(t)[0].skill]}"></i>${esc(nameOf(t))}</b><span class="st">${nowDoing(t)}</span>${S_.includes(t) ? specialties(t) : ''}</button>`;
  h += '</div>' + groupList();
  for (const [id, k] of Object.entries(G.known.taken))
    h += `<p class="small k-bad">${esc(P(id).name)}: captured, ${hoursLeft(k)} h left. ${k.at ? `Held at ${esc(siteName(siteOf(k.at.id)))}` : 'We do not know where'}</p>`;
  for (const p of G.people)
    if (!G.known.taken[p.id] && knownLost(p))
      h += `<p class="small k-bad">${esc(p.name)}: ${G.log.some(l => l.text.includes(p.name + ' is dead')) ? 'dead' : 'lost'}</p>`;
  if (UI.camp) h += campPanel();
  else if (!S_.length && !UI.grp) h += '<p class="small dim">Click a person, or drag a box around several.</p>';
  drawKit();
  h = homeWords(h);
  if (h !== leftKey) {
    leftKey = h;
    const y = $('left').scrollTop;
    $('left').innerHTML = h;
    $('left').scrollTop = y;
  }
  const o = keyWords(homeWords(orderBar(S_) || groupBar()), 'map');
  if (o !== barKey) {
    barKey = o;
    $('orders').innerHTML = o;
    $('orders').hidden = !o;
    document.body.style.setProperty('--bar', $('orders').offsetHeight + 'px'); // notices sit above it
  }
}

// ---- The order bar: whoever is picked, and what they can be told to do ----
// Orders that need a place wait for a click on the map. [button, what to click, tip, when the place is wrong]
const AIMS = {
  move: ['Go', 'Click where they should go', 'Or just right-click the map'],
  path: ['Pick a path', 'Click each point of the path in turn', 'Or hold Shift and right-click each point'],
  scavenge: ['Search', 'Click the place to search', 'Look for food, batteries and parts', 'There is nothing to search there. Pick one of the ringed places.'],
  observe: ['Watch', 'Click what to watch from hiding', 'Four hours. Files a graded report'],
  meet: ['Meet people', 'Click the place where people are', 'Go and talk, face to face', 'There is nobody to meet there. Pick one of the ringed places.'],
  rescue: ['Rescue', 'Click where they are held', 'They wait in cover until dark, then go in', 'None of ours is held there, as far as we know.'],
  decoy: ['Place decoy', 'Click where the decoy repeater should go', 'It sends noise that sounds like us, and draws patrols there for two days'],
  repeater: ['Place repeater', 'Click where the repeater should go', 'Green shows what it would add'],
  menu: ['Other', 'Click any spot to see everything they can do there', 'Caches, hunting, listening, relaying, a rally point and more'],
};
const aimSpots = () =>
  UI.aim === 'scavenge'
    ? PLACES.filter(p => G.stock[p.id] && G.known.places[p.id] !== 'empty')
    : UI.aim === 'meet'
      ? PLACES.filter(p => G.towns.some(o => o.id === p.id) || G.contacts.some(c => (c.heard || c.met) && CON[c.id].place === p.id))
      : UI.aim === 'observe'
        ? [...PLACES.filter(p => p.kind === 'town' || p.id === GOALS.stop), ...G.known.posts]
        : UI.aim === 'rescue'
          ? Object.values(G.known.taken)
              .map(k => k.at)
              .filter(Boolean)
          : [];
const hours = m => (m < 90 ? Math.round(m) + ' min' : (m / 60).toFixed(1) + ' h');
const reachLine = t =>
  typeof paceBar === 'function'
    ? paceBar(t, teamPathMemo(t))
    : teamPathMemo(t)
      ? '<span class="k-good">You can reach them now.</span>'
      : `<span class="k-warn">${manned() ? 'Out of reach, as far as you can tell.' : 'Nobody is in the radio tent to call them.'}</span>`;
function orderBar(ts) {
  if (!ts.length || UI.camp || UI.field) return '';
  if (ts.length === 1 && atRadio(ts[0]))
    return `<div class="ohead"><b>${esc(nameOf(ts[0]))}</b><span>At the radio, inside. Has to leave it before going anywhere</span></div><div class="row"><button data-now="room" title="R">Radio room</button><button data-now="leave">Leave the radio</button><button data-kit-open title="K" class="${UI.kit ? 'on' : ''}">Kit</button></div>`;
  const t = ts[0],
    one = ts.length === 1,
    home = ts.every(isIdle),
    many = t.people.length > 1,
    f = fresh(t),
    b = (attr, text, tip, on) => `<button ${attr} ${tip ? `title="${esc(tip)}"` : ''} class="${on ? 'on' : ''}">${text}</button>`;
  let h = `<div class="ohead"><b>${one ? esc(nameOf(t)) : ts.length + ' picked'}</b><span>${one ? (isIdle(t) ? (t.people.includes(G.camp.operator) ? 'In the radio tent' : 'At camp') : esc(planText(t))) : esc(ts.map(q => first(leads(q)[0].id)).join(', '))}</span>${one && !isIdle(t) ? `<span class="reach">${reachLine(t)}</span>` : ''}</div>`;
  if (one && !isIdle(t) && ((f && hungry(t)) || daysLeft(t) < 1)) h += supplyLine(t, f);
  if (one && t.hunt && f)
    h += `<div class="row chase"><b class="k-bad">They are being chased</b>${Object.entries(CHASE)
      .filter(([k]) => k !== 'smoke' || t.bag.smoke > 0)
      .map(([k, c]) => b(`data-chase="${k}"`, c.name, c.tip))
      .join('')}${many ? b('data-now="scatter"', 'Scatter', 'Every one for themselves. Harder to follow, and if they are caught only one is') : ''}</div>`;
  if (UI.wp.length || UI.aim) {
    const w = UI.wp[UI.wp.length - 1],
      job = UI.aim && !['move', 'path', 'menu'].includes(UI.aim);
    h += `<div class="row aim"><b>${w && (!UI.aim || UI.aim === 'path') ? `Path of ${UI.wp.length} point${UI.wp.length > 1 ? 's' : ''}, ${hours(w.min)}` : AIMS[UI.aim][1]}</b>${
      w && !job ? b('data-path="send"', 'Send them', 'Enter. Or right-click the last stop', 1) + b('data-path="undo"', 'Undo point') : ''
    }${job ? `<label><input type="checkbox" data-opt="back" ${UI.back ? 'checked' : ''}> then come home</label>` : ''}${
      job && ts.some(q => q.plan && q.plan.length)
        ? `<label><input type="checkbox" data-opt="queue" ${UI.queue ? 'checked' : ''}> after current orders</label>`
        : ''
    }${b('data-path="clear"', 'Cancel', 'Esc')}</div>`;
  }
  h += `<div class="row">${Object.entries(AIMS)
    .filter(([k]) => (k === 'rescue' ? Object.values(G.known.taken).some(q => q.at) : !PLACED[k] || carrierOf(ts, k)))
    .map(([k, a]) => b(`data-aim="${k}"`, a[0], a[2], UI.aim === k))
    .join('')}<span class="grp travel"><span>Travel</span>${Object.entries(TRAVEL)
    .filter(([k]) => k !== 'drive')
    .map(([k, v]) =>
      b(
        `data-how="${k}"`,
        v.name,
        v.text + ' For the next order. T',
        ts.every(q => q.how === k),
      ),
    )
    .join('')}</span></div><div class="row">`;
  if (!home)
    h +=
      b('data-now="halt"', 'Hold here', 'H') +
      b('data-now="hide"', 'Hide') +
      (one && !(t.hunt && f)
        ? b('data-now="cover"', 'Cover tracks', '25 minutes. Brushes out the trail behind them, so patrols find it harder to follow')
        : '') +
      b('data-now="return"', 'Come home');
  if (!one) h += b('data-now="group"', 'Form one group', 'G');
  else {
    if (home && !many && !t.people.includes(G.camp.operator)) h += b('data-now="man"', 'Man the radio');
    h +=
      b('data-now="with"', 'Go on foot', 'V. See it from the ground, beside them') +
      b('data-kit-open', many ? 'Kit and people' : 'Kit', 'K. What they wear and carry, and their standing orders', UI.kit);
  }
  return h + '</div>';
}
// Supplies of someone who is away: exact when fresh, otherwise what is left if nothing has changed
function supplyLine(t, f) {
  const d = daysLeft(t),
    h = f && hungry(t);
  return `<p class="small">${f ? 'Carrying ' + (loadWords(t.carry) || 'nothing') + '. ' : ''}${h ? `<span class="k-bad">${h} day${h > 1 ? 's' : ''} without food.</span>` : d > 90 ? '' : d <= 0 ? '<span class="k-bad">Should be out of food or radio power by now.</span>' : `<span class="${d < 1 ? 'k-warn' : 'dim'}">Food and radio power for about ${d < 1 ? Math.max(1, Math.round(d * 24)) + ' hours' : Math.round(d * 2) / 2 + (d < 1.25 ? ' day' : ' days')}.</span>`}</p>`;
}
let tpm = { t: -99 };
function teamPathMemo(t) {
  if (tpm.id !== t.id || tpm.op !== G.camp.operator || Math.abs(G.t - tpm.t) > 6) {
    const e = estimate(t);
    tpm = {
      id: t.id,
      op: G.camp.operator,
      t: G.t,
      v: asBelieved(() => !!linkTo(t, e, estimate)),
    };
  }
  return tpm.v;
}
// The towns as last heard of, and the volunteers at camp
function folkPanel() {
  const T = G.towns.filter(o => o.known && o.seen),
    V_ = [...volsAtCamp(), ...heldPeople()];
  let h = '';
  if (T.length)
    h += fold(
      'towns',
      'Towns',
      T.map(
        o =>
          `<p class="small"><b>${PLACE[o.id].name}</b>: ${trustWord(o.seen.trust, o.seen.wronged).toLowerCase()}, ${Math.round(o.seen.trust)} of 100 <span class="dim">(${ago(o.seen.t)})</span>${o.seen.need ? `<br><span class="k-warn">Asked for ${needWords(o.seen.need)}</span>` : ''}</p>`,
      ).join(''),
      true,
    );
  if (V_.length) {
    const sites = PLACES.filter(q => q.kind === 'loot' && dist(q, G.camp) > 1200);
    UI.tale = UI.tale || sites[0].id;
    h += fold(
      'vols',
      `Volunteers<span class="st">${V_.length} at camp</span>`,
      `${V_.map(
        p =>
          `<div class="vol small"><b>${esc(p.name)}</b>, ${esc(p.trade)} from ${PLACE[p.home].name}. <span class="dim">${p.st === 'held' ? 'Under guard' : moodWord(p)}${p.talked2 ? (p.seems === 'true' ? '. Seemed honest' : '. Something did not fit') : ''}${p.confessed ? '. <b class="k-bad">Works for the enemy</b>' : ''}${p.story ? `. Told about ${PLACE[p.story.id].name}` : ''}.</span><div class="row"><button data-folk="talk:${p.id}" ${p.talked2 ? 'disabled' : ''}>Talk</button><button data-folk="tale:${p.id}">Tell a story</button><button data-folk="${p.st === 'held' ? 'free' : 'hold'}:${p.id}">${p.st === 'held' ? 'Release' : 'Hold'}</button><button data-folk="home:${p.id}">Send home</button></div></div>`,
      ).join(
        '',
      )}<div class="row small"><span style="flex:1">The story: we meet at</span><select data-tale aria-label="Place in the story">${sites.map(q => `<option value="${q.id}" ${UI.tale === q.id ? 'selected' : ''}>${esc(q.name)}</option>`).join('')}</select></div><p class="small dim">Tell one person a place, and nobody else. Then have someone watch it.</p>`,
      true,
    );
  }
  return h;
}
const FOLK_ACT = { talk: sitDown, tale: p => tellStory(p, UI.tale), hold: holdPerson, free: freePerson, home: sendHome };
// A part of the Camp panel that folds away
const fold = (id, title, body, open) =>
  `<button class="fold" data-fold="${id}" aria-expanded="${!!(UI.open[id] ?? open)}">${title}</button>${(UI.open[id] ?? open) ? body : ''}`;
// Rachel's lessons: who learns what
const alsoCan = p =>
  learned(p).length
    ? ` Has learned ${learned(p)
        .map(k => ROLE_DOES[k])
        .join(', ')}.`
    : '';
function lessonPanel() {
  const T = teacher(),
    l = G.lesson;
  if (!T) return '';
  const L = campPeople().filter(p => rolesFor(p).length);
  let b;
  if (l)
    b = `<p class="small">${esc(l.who === T.id ? `${first(T.id)} is learning ${ROLE_DOES[l.role]}` : `${first(T.id)} is teaching ${first(l.who)} ${ROLE_DOES[l.role]}`)}. About ${Math.max(1, Math.ceil(l.left / 60))} h of lessons left.</p><button data-lesson="stop">Stop</button>`;
  else if (!L.length)
    b = `<p class="small dim">${campPeople().includes(T) ? 'Nobody here has anything to learn from' : 'Lessons need'} ${esc(first(T.id))}${campPeople().includes(T) ? '' : ' at camp, and well'}.</p>`;
  else {
    const p = L.find(q => q.id === UI.pupil) || L.find(q => q === T) || L[0],
      R_ = rolesFor(p),
      k = R_.includes(UI.role) ? UI.role : R_[0];
    b = `<div class="row"><select data-pupil aria-label="Who learns">${L.map(q => `<option value="${q.id}" ${q === p ? 'selected' : ''}>${esc(q.name)}</option>`).join('')}</select><select data-role aria-label="What they learn">${R_.map(q => `<option value="${q}" ${q === k ? 'selected' : ''}>${esc(cap1(ROLE_DOES[q]))}</option>`).join('')}</select></div><p class="small dim">${esc(SKILL[k])}. ${lessonHours(p, k)} hours of lessons, by day, with both at camp${G.camp.operator === T.id ? '. It goes at half speed while ' + esc(first(T.id)) + ' has the radio' : ''}.</p><button data-lesson="${p.id}:${k}">Start the lessons</button>`;
  }
  return fold('school', `Lessons<span class="st">${l ? 'going on' : 'free'}</span>`, b);
}
function campPanel() {
  const c = G.camp;
  const home = atCabin();
  let h = `<h3>${home ? 'Radio room' : 'Radio tent'}</h3><div class="row"><select data-op aria-label="Who is in the radio tent"><option value="">Nobody. Radio off, nothing heard or sent</option>${campPeople()
    .filter(core)
    .map(p => `<option value="${p.id}" ${c.operator === p.id ? 'selected' : ''}>${esc(p.name)}, ${esc(p.skill)}</option>`)
    .join(
      '',
    )}</select></div><p class="small dim">Whoever is in the tent sits at the radio and cannot be sent anywhere. Without a radio you reach people up to ${RADIO.voice} m away. ${home ? 'An empty room' : 'An empty tent'} saves batteries and gives nothing away.</p>`;
  const fd = campDays(),
    sky = skyAhead();
  if (sky) h += `<h3>The sky</h3><p class="small">${sky}</p>`;
  h += `<h3>Food and warmth</h3><p class="small ${fd < 2 ? 'k-warn' : ''}">${fd > 90 ? 'Nobody here to feed.' : `Food for the people here lasts about ${fd < 1 ? 'less than a day' : Math.floor(fd) + (fd < 2 ? ' day' : ' days')}.`}</p><div class="row"><select data-ration aria-label="Meals"><option value="full" ${c.ration === 'full' ? 'selected' : ''}>Full meals</option><option value="half" ${c.ration === 'half' ? 'selected' : ''}>Half meals. Everyone is slower and weaker</option></select></div>${home ? '<p class="small dim">The wood stove keeps people warm, and in real beds wounds heal faster. Its smoke and light can be noticed from further away.</p>' : c.stove ? '<p class="small dim">The hidden stove keeps people warm.</p>' : `<div class="row"><label><input type="checkbox" data-fire ${c.fire ? 'checked' : ''}> Keep a fire at night</label></div><p class="small dim">${c.fire ? 'Patrols can notice the camp from further away.' : 'In the cold people eat a quarter more and heal at half speed.'}</p>`}`;
  h += fold(
    'shop',
    `Workshop<span class="st">${c.cond < SUPPLY.set.low ? '<span class="k-bad">radio failing</span>' : c.job ? 'busy' : 'free'}</span>`,
    `<p class="small ${c.cond < SUPPLY.set.low ? 'k-bad' : 'dim'}">The military set is ${c.cond <= 0 ? 'dead' : c.cond < SUPPLY.set.low ? 'failing' : c.cond < 60 ? 'worn' : 'working well'}, ${Math.round(c.cond)}%.</p>${
      c.job
        ? `<p class="small">Working on: ${BUILDS[c.job.id].name}, about ${Math.max(1, Math.ceil((c.job.t - G.t) / 60))} h left.</p>`
        : Object.entries(BUILDS)
            .filter(([k, b]) => !(c[k] === true) && !cabinHas(k) && (home ? k !== 'stove' : !b.cabin) && (k !== 'service' || c.cond < 90))
            .map(
              ([k, b]) =>
                `<button class="team" data-build="${k}"><span class="st">${buildCost(k)} parts${b.batt ? ', ' + b.batt + ' batt' : ''}</span><b>${b.name}</b><br><span class="small dim">${b.text}</span></button>`,
            )
            .join('')
    }`,
  );
  h += lessonPanel() + folkPanel();
  const g = Object.keys(GEAR).filter(k => c.gear[k] > 0);
  if (g.length) h += `<h3>Weapons and gear</h3><p class="small">${g.map(k => gearWords(k, c.gear[k])).join(', ')}. Pick someone at camp to hand it out.</p>`;
  const built = Object.keys(G.cabin.built).filter(k => cabinHas(k));
  if (built.length) h += `<h3>Built here</h3><p class="small">${built.map(k => BUILDS[k].name).join(', ')}.</p>`;
  return (
    h +
    (home
      ? '<p class="small dim">If the cabin is lost, you live in a camp. To leave it by choice, keep Cabin picked and right-click wooded ground. The same menu sets the fallback, where everyone meets if a raid drives you out.</p>'
      : `<p class="small dim">To move the whole camp, keep Camp picked and right-click wooded ground. The same menu sets the fallback, where everyone meets if a raid drives you out.${cabinBelieved() === 'left' ? ' The cabin still stands. Move back into it the same way.' : ''}</p>`)
  );
}
const panelClick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset,
    S_ = sels(),
    t = S_[0];
  let w = null;
  if (groupClick(d, e)) return;
  if (d.aim) {
    UI.aim = UI.aim === d.aim ? null : d.aim;
    UI.kit = false; // it would cover the place to click
    UI.queue = false;
    UI.hover = null;
    $('menu').hidden = true;
  } else if (d.path) {
    if (d.path === 'send') {
      sendPath();
      return;
    }
    if (d.path === 'undo') UI.wp.pop();
    else dropPath();
    UI.hover = null;
  } else if ('kitOpen' in d) openKit();
  else if (d.fold) UI.open[d.fold] = b.getAttribute('aria-expanded') !== 'true';
  else if (d.pace) {
    w = paceAct(t, d.pace);
    setSpeed(0); // an open line is short, so leave time to give the order
  } else if (d.team) {
    pickTeams([d.team], e.shiftKey || e.ctrlKey);
    if (e.detail > 1) {
      const q = showPos(teamOf(d.team));
      V.tx = V.fx = q.x;
      V.ty = V.fy = q.y;
    }
    return;
  } else if ('camp' in d) {
    UI.camp = !UI.camp;
    UI.sel = [];
    UI.wp = [];
    UI.aim = null;
    UI.hover = null;
  } else if (d.lesson) {
    if (d.lesson === 'stop') G.lesson = null;
    else w = startLesson(...d.lesson.split(':'));
  } else if (d.build) w = build(d.build) || `The workshop has started. ${workHours(d.build)}.`;
  else if (d.folk) {
    const [a, id] = d.folk.split(':');
    w = FOLK_ACT[a](P(id)) || G.log[G.log.length - 1].text;
  } else if (d.how) for (const q of S_) q.how = d.how;
  else if (d.chase) w = chaseOrder(t, d.chase) || `${t.id}: ${CHASE[d.chase].name.toLowerCase()}. Sent.`;
  else if (d.off) {
    w = split(t, [d.off]);
  } else if (d.now === 'group') {
    w = group(S_);
    if (!w) UI.sel = [S_[0].id];
  } else if (d.now === 'with') {
    goWith(t);
    return;
  } else if (d.now === 'room') {
    showRoom(true);
    return;
  } else if (d.now === 'leave') {
    manRadio(null);
    w = 'The radio tent is empty. Nobody out of earshot can call you until someone sits down there.';
  } else if (d.now === 'man') {
    manRadio(t.people[0]);
    w = first(t.people[0]) + ' is in the radio tent.';
  } else if (d.now === 'scatter') {
    const p = teamPath(t);
    if (p || atCamp(t)) {
      t.split = true;
      if (!atCamp(t)) transmit(p.slice(0, -1), t.id + ' SCATTER', { key: t.key });
    } else w = 'They cannot hear you.';
  } else if (d.now)
    giveAll(
      S_.filter(q => !isIdle(q)),
      q => [{ kind: d.now, x: q.rep.x, y: q.rep.y }],
    );
  if (w) toast(esc(w));
  drawLeft(true);
};
const workHours = id => {
  const h = Math.round((buildTime(id) / 60) * 2) / 2;
  return h < 1 ? 'Half an hour' : h === 1 ? 'One hour' : h + ' hours';
};
const panelChange = e => {
  const d = e.target.dataset,
    t = (UI.kit && kitTeam()) || sels()[0]; // on foot, whoever you are with
  let w = null;
  if (d.opt) UI[d.opt] = e.target.checked;
  else if ('op' in d) {
    manRadio(e.target.value);
  } else if ('ration' in d) G.camp.ration = e.target.value;
  else if ('tale' in d) UI.tale = e.target.value;
  else if ('pupil' in d) UI.pupil = e.target.value;
  else if ('role' in d) UI.role = e.target.value;
  else if ('fire' in d) G.camp.fire = e.target.checked;
  else if (d.can) w = fitCan(t, P(d.can), e.target.checked);
  else if ('uni' in d) wearUni(t, e.target.checked);
  else if ('want' in d) t.want = e.target.value;
  else if ('policy' in d || 'stance' in d) {
    if (!atCamp(t)) {
      const p = teamPath(t);
      if (!p) w = 'They cannot hear you, so nothing changed.';
      else transmit(p.slice(0, -1), t.id + ('policy' in d ? ' REPORTING ' : ' CONTACT ') + e.target.value, { key: t.key });
    }
    if (!w) t['policy' in d ? 'policy' : 'stance'] = e.target.value;
  }
  if (w) toast(esc(w));
  e.target.blur();
  leftKey = '';
  drawLeft(true);
};
for (const id of ['left', 'orders']) {
  $(id).addEventListener('click', panelClick);
  $(id).addEventListener('change', panelChange);
}

function drawLog() {
  if (UI.logN === G.logN) return;
  // what a search found, as the camp hears of it. A question that is waiting for a click stays
  const finds = UI.logN < 0 || UI.logN > G.logN ? [] : G.log.slice(Math.max(-60, UI.logN - G.logN)).filter(l => l.find);
  if (finds.length && !$('toast').querySelector('button'))
    toast(
      finds
        .slice(-3)
        .map(l => esc(l.text))
        .join('<br>'),
      8000,
    );
  UI.logN = G.logN;
  $('bLog').textContent = UI.allLog ? 'Latest only' : 'Show all';
  $('log').classList.toggle('all', UI.allLog);
  $('log').innerHTML = G.log
    .slice(UI.allLog ? -60 : -4)
    .reverse()
    .map((l, i) => `<button data-l="${G.log.length - 1 - i}" class="k-${l.kind}"><time>D${day(l.t)} ${clock(l.t)}</time>${esc(l.text)}</button>`)
    .join('');
}
$('log').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const l = G.log[b.dataset.l];
  if (l && l.trip) {
    UI.trip = l.trip;
    UI.tripTop = G.trips[G.trips.length - 1].id;
    showRoom(true);
    if (UI.room) focusTent('intel');
    return;
  }
  if (l && l.x) {
    V.tx = V.fx = l.x;
    V.ty = V.fy = l.y;
    V.D = Math.min(V.D, 3200);
  }
});
function drawTop() {
  const c = G.camp,
    ch = `Day ${day()}, ${date()} · ${clock()}${isNight() ? ' night' : ''} · ${skyWords()}`;
  $('clock').textContent = $('rclock').textContent = ch;
  $('stores').innerHTML =
    `<span><b>${Math.floor(c.food)}</b> food</span><span><b>${Math.floor(c.batt)}</b> batteries</span><span><b>${c.parts}</b> parts</span><span><b>${c.meds}</b> medicine</span><span><b>${c.ammo}</b> ammo</span>`;
  const L = goalList(),
    h =
      `<h2>Objectives<span class="st">${L.filter(o => o.done).length} of ${L.length}</span></h2>` +
      L.map(
        o =>
          `<button class="obj${o.done ? ' done' : ''}" data-obj="${o.id}" title="${esc(o.done ? '' : o.note)}"><i>${o.done ? '✓' : ''}</i><span>${esc(o.text)}${o.done || !(UI.note === o.id || (o.id === 'watch' && G.goal.watch.mins)) ? '' : `<small>${esc(o.note)}</small>`}</span></button>`,
      ).join('');
  if (h + namedList() !== UI.goalKey) $('goal').innerHTML = UI.goalKey = h + namedList();
}

$('goal').addEventListener('click', e => {
  const b = e.target.closest('[data-obj]');
  if (!b) return;
  UI.note = UI.note === b.dataset.obj ? null : b.dataset.obj;
  drawTop();
});
$('bLog').onclick = () => {
  UI.allLog = !UI.allLog;
  UI.logN = -1;
  drawLog();
};

// ---- Orders ----
// By the PACE plan once it is in the game, otherwise by radio
const send = (t, ks, o) => (typeof paceOrder === 'function' ? paceOrder : order)(t, ks, o);
// Sends each picked person or group its own orders. make(t, i) returns the list of tasks.
function giveAll(ts, make, queue) {
  const bad = [],
    said = [];
  ts.forEach((t, i) => {
    const ks = make(t, i),
      r = send(t, ks, { queue });
    if (!r.ok) bad.push({ t, ks, r });
    else if (r.say) said.push(r.say);
  });
  UI.wp = [];
  UI.aim = null;
  UI.queue = false;
  UI.hover = null;
  if (bad.length) {
    const b = bad[0],
      ways = [
        ['runner', 'Send a runner'],
        ['phone', 'Call by cell phone'],
      ].filter(w => b.r[w[0]]);
    toast(`${esc(bad.map(x => x.t.id).join(', '))}: ${esc(b.r.why || 'No.')} ${ways.map(w => `<button data-way="${w[0]}">${w[1]}</button>`).join('')}`, 9000);
    for (const w of $('toast').querySelectorAll('[data-way]'))
      w.onclick = () => {
        const q = send(b.t, b.ks, { how: w.dataset.way, queue });
        toast(esc(q.ok ? q.say || (q.who ? q.who + ' is on the way with the order.' : 'Sent.') : q.why));
        drawLeft(true);
      };
  } else if (said.length) toast(esc(said.join(' ')));
  else if (ts.length && UI.speed === 0 && !UI.said) {
    UI.said = 1;
    toast('Order given. Time is paused: press Space to run it.');
  }
  drawLeft(true);
}
const spread = (p, i, n) => (n < 2 ? p : { x: p.x + Math.cos(i * 2.4) * (12 + i * 6), y: p.y + Math.sin(i * 2.4) * (12 + i * 6) });
const legs = t => UI.wp.map(w => ({ kind: 'move', x: w.x, y: w.y, how: t.how, straight: w.straight, picked: true }));
const picking = () => UI.wp.length > 0 || UI.aim === 'path';
const addPoint = (p, straight) => {
  UI.wp.push(routeTo(p, straight, true));
  UI.hover = null;
  drawLeft(true);
};
const sendPath = () => giveAll(sels(), t => legs(t));
const dropPath = () => {
  UI.wp = [];
  UI.aim = null;
  UI.hover = null;
};
function routeTo(p, straight, near = picking()) {
  const t = sels()[0],
    w = UI.wp[UI.wp.length - 1],
    a = w || showPos(t),
    how = t.how,
    pts = [{ x: a.x, y: a.y }, ...(straight ? [p] : findPath(a, p, how, near))];
  let min = w ? w.min : 0;
  for (let i = 1; i < pts.length; i++)
    min +=
      dist(pts[i - 1], pts[i]) /
      (TUNE.ours * TRAVEL[how].speed * burden(t) * (isNight() ? 0.75 : 1) * slog(pts[i]) * Math.max(0.25, speedAt(pts[i - 1], pts[i])));
  return {
    x: p.x,
    y: p.y,
    pts,
    put: PLACED[UI.aim] ? UI.aim : null,
    min,
    straight,
    text: `${UI.aim === 'decoy' ? 'Decoy here. ' : UI.aim === 'repeater' ? 'Repeater here. ' : ''}${TRAVEL[how].name}${straight ? ', straight' : ''}, ${hours(min)}. ${reachWords(t, p)}${!airWords([t], p) ? '' : '. ' + airWords([t], p)}`,
  };
}
// What it costs to say it by radio, for people who have already left
const airWords = (ts, p) => {
  const out = ts.filter(t => !atCamp(t) && !inVoice(estimate(t)));
  if (!out.length || !campRadio()) return '';
  const r = out.map(t =>
    risk(orderText(t, [...legs(t), { kind: 'move', x: p.x, y: p.y, how: t.how }]), { key: t.key, kind: t.radio === 'frs' ? 'frs' : 'ham' }),
  );
  return riskWords({ ...r[0], sec: r.reduce((s, q) => s + q.sec, 0), ears: Math.max(...r.map(q => q.ears)) });
};
const spotAt = p => {
  const near = placeNear(p, clamp(V.flat ? 190 : V.D / 18, 130, 330)),
    post = [...G.known.posts, ...G.claims.filter(c => c.kind === 'post' && c.verdict !== 'contradicted')].find(q => dist(q, p) < 300);
  const truck = G.trucks.find(
    q => q.known && !q.owner && !q.dead && !G.teams.some(t => t.truck === q.id) && dist(q, p) < clamp(V.flat ? 120 : V.D / 22, 60, 200),
  );
  const r = clamp(V.flat ? 120 : V.D / 22, 60, 200),
    rep = G.known.reps.find(q => !q.decoy && dist(q, p) < r),
    note = G.goal.cell && dist(G.goal.cell, p) < r ? G.goal.cell : null;
  const placed = G.known.reps.filter(q => dist(q, p) < r).sort((a, b) => dist(a, p) - dist(b, p))[0];
  return { near, post, truck, rep, placed, cell: G.goal.res ? null : note, friends: G.goal.res ? note : null };
};
// Right-click: go there. On a place, or with a finger, a menu says what else can be done.
function command(sx, sy, e) {
  const p = groundAt(sx, sy);
  if (!p) return;
  const ts = sels();
  if (!ts.length && !UI.camp && groupCommand(sx, sy)) return;
  if (!ts.length && !UI.camp) {
    toast('Pick someone first: click them, or drag a box.');
    return;
  }
  if (UI.camp) {
    openMenu(sx, sy, p);
    return;
  }
  if (atRadio(ts[0])) {
    toast(`${esc(first(ts[0].people[0]))} is at the radio. Press Leave the radio first, or pick someone else.`);
    return;
  }
  if (e.shiftKey) {
    addPoint(p, e.altKey);
    return;
  }
  const s = spotAt(p);
  if (
    s.near ||
    s.post ||
    s.truck ||
    s.placed ||
    s.cell ||
    jobsAt(p).length ||
    e.touch ||
    G.known.caches.concat(G.known.gear).some(q => dist(q, p) < 200) ||
    G.teams.some(q => !ts.includes(q) && !isIdle(q) && dist(showPos(q), p) < 120)
  ) {
    openMenu(sx, sy, p);
    return;
  }
  giveAll(ts, (t, i) => [...legs(t), { kind: 'move', ...spread(p, i, ts.length), how: t.how, straight: e.altKey, picked: picking() }]);
}
// Everything the picked people could be told to do at a spot, as far as you know. [order, name, what it means]
function choices(p) {
  const ts = sels(),
    t = ts[0],
    { near, post, truck, rep, placed, cell, friends } = spotAt(p),
    mate = G.teams
      .filter(q => !ts.includes(q) && !isIdle(q) && dist(showPos(q), p) < clamp(V.flat ? 150 : V.D / 18, 90, 300))
      .sort((a, b) => dist(showPos(a), p) - dist(showPos(b), p))[0],
    cache = G.known.caches.filter(q => dist(q, p) < 200).sort((a, b) => dist(a, p) - dist(b, p))[0],
    at = friends || post || near || truck || p,
    town = near && G.towns.find(o => o.id === near.id);
  let its = [];
  if (UI.camp)
    its = [
      atCabin()
        ? ['camp', 'Leave the cabin for a camp here', 'A third of the stores stays behind in the cellar. Radio off while moving']
        : nearCabin(p) && !['burned', 'post'].includes(cabinBelieved())
          ? ['camp', 'Move back into the cabin', 'Costs a third of the stores. Radio off while moving']
          : ['camp', 'Move the camp here', 'Costs a third of the stores. Radio off while moving.'],
      ['fall', 'Make this the fallback', 'Where everyone meets if a raid drives you out of the camp'],
    ];
  else {
    its.push(['move', 'Go here', ''], ...jobOrders(p));
    if (truck) its.push(['truck', 'Take the truck', 'Fast by road, carries 40 more, easy to spot']);
    if (cell) its.push(['cell', 'Meet whoever left the note', 'They come only after dark']);
    if (friends) its.push(...friendOrders());
    if (rep) its.push(['battery', "Change the repeater's battery", 'Takes one battery they carry']);
    if (placed) its.push(['takeup', `Pick up the ${placed.decoy ? 'decoy' : 'repeater'}`, 'Ten minutes. Then it can go somewhere else']);
    if (near && near.id === GOALS.town) its.push(['signs', 'Look for signs of a resistance', 'Three hours, asking quietly. By day someone may talk']);
    if (dist(at, PLACE[GOALS.gap]) < GOALS.near)
      its.push([
        'overwatch',
        'Keep overwatch from here',
        `They stay hidden and call every six hours, until you call them off. From camp they pack ${GOALS.pack.food} days of food`,
      ]);
    if (town && town.known) {
      const s = town.seen;
      its.push(
        ['station', 'Stay and help here', 'Builds trust. A medic builds it fastest'],
        [
          'recruit',
          'Ask for volunteers',
          `${trustWord(s.trust, s.wronged)}: trust ${Math.round(s.trust)} of 100 when last seen. Each volunteer costs 15. The less they trust us, the less we know who is coming`,
        ],
        [
          'give',
          'Give them what we carry',
          s.need ? `They asked for ${needWords(s.need)}, and will not forget who brought it` : 'Food, medicine, batteries and ammunition build trust',
        ],
        ...townOrders(town, t),
      );
    }
    its.push(...groupOrders(p, town && town.known ? town : null, ts));
    if (near && !post && G.stock[near.id])
      its.push(['scavenge', 'Search it', G.known.places[near.id] ? `Last seen: ${G.known.places[near.id]}` : 'About an hour and a quarter']);
    if (mate) its.push(['resupply', `Take supplies to ${mate.id}`, 'Hands over all but a day of food each, and brings their news home']);
    if (G.known.gear.some(g => dist(g, p) < 200)) its.push(['arm', 'Collect weapons and gear', 'What was hidden here']);
    if (!bare(t))
      its.push(['shed', 'Hide weapons and gear here', 'Radio, armor and packs too. They can go among people unarmed, but cannot call you or fight']);
    if (cache) its.push(['fetch', 'Collect the cache', loadWords(cache.has)]);
    its.push(['stash', cache ? 'Add to the cache' : 'Hide a cache here', 'Leaves all but a day of food each. People close by can live off it']);
    if (!town && !post)
      its.push([
        'forage',
        'Trap and gather',
        `Snares, roots and small game, without a sound. Five hours. ${woodAt(p.x, p.y) > 0.5 ? 'Good woods for it' : 'Better in the woods'}${ts.some(q => has(q, 'scout')) ? '' : '. A scout finds far more'}`,
      ]);
    if (!town && !post)
      its.push([
        'hunt',
        'Hunt deer',
        `Three and a half hours, and much more food. A gun is heard a long way off, a bow is not${ts.some(q => has(q, 'scout')) ? '' : '. A scout does better'}`,
      ]);
    if (near && (G.contacts.some(c => CON[c.id].place === near.id) || town))
      its.push(['meet', town ? 'Meet the people here' : 'Meet whoever is here', town ? 'Bring a spare ham handheld if they need one' : 'Face to face']);
    its.push(['observe', 'Watch from hiding', 'Four hours. Files a graded report']);
    const held = takenNear(at);
    if (held.length)
      its.push([
        'rescue',
        `Get ${held.map(k => first(k.id)).join(' and ')} out`,
        `${hoursLeft(held[0])} hours left. Waits for dark. Watch the place first, or go in on foot yourself`,
      ]);
    if (post) its.push(['sabotage', 'Hit the generator', 'Waits for dark. Watch the post first']);
    if (t.radio === 'ham') its.push(['relay', 'Relay from here', 'High ground works best']);
    if (carrierOf(ts, 'repeater')) its.push(['repeater', 'Place the repeater', '']);
    if (carrierOf(ts, 'decoy')) its.push(['decoy', 'Place the decoy', 'Sends noise for two days. Patrols come looking, so get clear']);
    if (t.radio === 'ham' || t.bag.scanner) its.push(['listen', 'Listen from here', 'Six hours. Takes bearings; they cross with the ones from the tent']);
    its.push(['rally', 'Set the rally point', 'Where they run if hunted']);
  }
  return { p, ts, t, near, post, truck, placed, mate, cache, at, its };
}
// Orders for special occasions wait behind "More choices"
const RARE = ['shed', 'stash', 'forage', 'hunt', 'relay', 'listen', 'rally'];
function openMenu(sx, sy, p, all) {
  const m = $('menu'),
    c = choices(p),
    { ts, t, near, post, truck, cache, at } = c,
    item = i => `<button data-o="${i[0]}">${homeWords(i[1])}${i[2] ? `<small>${homeWords(i[2])}</small>` : ''}</button>`,
    rare = i => !all && RARE.includes(i[0]) && !(i[0] === 'stash' && cache),
    short = c.its.filter(i => !rare(i)),
    more = short.length > 2 ? c.its.filter(rare) : [], // open ground has little else to offer
    main = more.length ? short : c.its;
  const elev = Math.round(hAt(at.x, at.y) * 3.281).toLocaleString('en-US');
  m.innerHTML =
    `<b>${esc(post ? 'Listening post' : near ? near.name : truck ? 'Army truck' : 'Grid ' + gridRef(p).slice(0, 2) + ' ' + gridRef(p).slice(2))}</b> <span class="dim small">${elev} ft up</span>` +
    main.map(item).join('') +
    (more.length ? `<button data-more class="dim">More choices</button><div id="mmore" hidden>${more.map(item).join('')}</div>` : '') +
    (t
      ? `<div class="row small"><label><input type="checkbox" id="mback" ${UI.back ? 'checked' : ''}> then come home</label><label><input type="checkbox" id="mq" ${ts.some(q => q.plan && q.plan.length) ? '' : 'disabled'}> after current orders</label></div>`
      : '');
  const air = UI.camp ? '' : airWords(ts, at);
  if (air) m.innerHTML += `<p class="small dim">Said by radio: about ${esc(air)}.</p>`;
  if (t && !UI.camp) m.innerHTML += `<p class="small">${esc(reachWords(t, at))}.</p>`;
  UI.hover = null;
  toast(''); // it would cover the end of a long menu
  m.hidden = false;
  const fit = () => {
    m.style.left = clamp(sx, 8, innerWidth - 275) + 'px';
    m.style.top = clamp(sy, 60, Math.max(60, innerHeight - m.offsetHeight - 10)) + 'px';
  };
  fit();
  m.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if ('more' in b.dataset) {
      b.hidden = true;
      $('mmore').hidden = false;
      fit();
      return;
    }
    if ($('mback')) UI.back = $('mback').checked;
    give(b.dataset.o, c, !!$('mq') && $('mq').checked);
    m.hidden = true;
    drawLeft(true);
  };
}
// Gives the picked people one of the orders from choices()
function give(o, { p, ts, near, truck, placed, mate, cache, at }, queue) {
  if (PLACED[o]) {
    // one of them takes it, from the stores if it is still at camp
    const q = carrierOf(ts, o),
      k = PLACED[o][1];
    if (!q) return;
    if (!q.bag[k]) pack(q, k, true);
    ts = [q];
  } else if (o === 'takeup') ts = [ts[0]];
  if (o === 'camp') {
    const w = moveCamp(p);
    toast(w ? esc(w) : 'Everyone is packing up.');
  } else if (o === 'fall') toast(esc(setFallback(p) || 'Fallback set. In a raid, get the radio out and go there.'));
  else if (o === 'rally') {
    for (const q of ts) {
      if (!atCamp(q)) {
        const r = teamPath(q);
        if (!r) {
          toast(q.id + ' cannot hear you.');
          continue;
        }
        transmit(r.slice(0, -1), `${q.id} RALLY ${locWords(p)}`, { key: q.key });
      }
      q.rally = { x: p.x, y: p.y };
      toast('Rally point set.');
    }
  } else {
    const job = folkOrder(o),
      back = UI.back && !['move', 'relay', 'station', 'overwatch'].includes(o),
      to =
        jobAt(o) ||
        groupSpot(o) ||
        (o === 'truck'
          ? truck
          : o === 'takeup'
            ? placed
            : o === 'resupply'
              ? { ...showPos(mate) }
              : o === 'arm'
                ? G.known.gear.filter(g => dist(g, p) < 200).sort((a, b) => dist(a, p) - dist(b, p))[0]
                : cache && ['fetch', 'stash'].includes(o)
                  ? cache
                  : ['forage', 'hunt', 'stash', 'shed', 'move', 'relay', 'repeater', 'decoy', 'listen', 'overwatch'].includes(o) &&
                      (UI.aim === o || !(near && ['peak', 'hide'].includes(near.kind)))
                    ? p
                    : at);
    if (o === 'job:give') jobPack((ts = [ts[0]])[0]);
    // A long watch needs more than a day's food, so they pack it unless the player chose more
    if (o === 'overwatch')
      for (const t of ts.filter(atCamp)) {
        const k = kitOf(t);
        setKit(t, { food: Math.max(k.food, GOALS.pack.food), batt: Math.max(k.batt, GOALS.pack.batt) });
      }
    giveAll(
      ts,
      (t, i) => [
        ...legs(t),
        ...(aidRoute(o, t, to) || [
          {
            ...job,
            ...(o === 'move' ? spread(to, i, ts.length) : { x: to.x, y: to.y }),
            ...(o === 'truck' ? { id: truck.id } : {}),
            ...(o === 'takeup' ? { id: placed.id } : {}),
            ...(o === 'resupply' ? { to: mate.id } : {}),
            how: t.how,
            picked: UI.wp.length > 0,
          },
        ]),
        ...(back && o !== 'aid:home' ? [{ kind: 'return', how: t.how }] : []),
      ],
      queue,
    );
  }
}
// A click on the map while an order waits for its place
function aimAt(sx, sy) {
  const p = groundAt(sx, sy),
    o = UI.aim;
  if (!p) return;
  if (o === 'path') {
    addPoint(p);
    return;
  }
  if (o === 'menu') {
    UI.aim = null;
    drawLeft(true);
    openMenu(sx, sy, p, true);
    return;
  }
  const c = choices(p);
  if (c.its.some(i => i[0] === o)) give(o, c, UI.queue);
  else toast(AIMS[o][3]);
}

// ---- Map input ----
// Left: click or box to pick. Right: order, or drag to orbit. Middle, WASD or one finger: move the view.
const ov = $('ov'),
  octx = ov.getContext('2d'),
  ptr = new Map();
let drag = null,
  keys = new Set(),
  pinch = 0,
  hovT = 0;
const pan = (dx, dy) => {
  WATCH.follow = null;
  if (V.flat) {
    const s = (V.fz * Math.min(V.W, V.H)) / W;
    V.fx = clamp(V.fx - dx / s, 0, W);
    V.fy = clamp(V.fy - dy / s, 0, W);
    return;
  }
  const k = (V.D / V.H) * 0.72,
    c = Math.cos(V.yaw),
    s = Math.sin(V.yaw),
    y = dy / Math.max(0.45, Math.sin(V.pitch));
  V.tx = clamp(V.tx - (dx * c - y * s) * k, 0, W);
  V.ty = clamp(V.ty - (dx * s + y * c) * k, 0, W);
};
const zoom = f => {
  if (UI.field) fieldZoom(f);
  else if (V.flat) V.fz = clamp(V.fz / f, 0.8, 7);
  else V.D = clamp(V.D * f, 300, 11000);
};
const onScreen = t => {
  const q = showPos(t),
    s = proj(q.x, q.y, 9 * figScale());
  return s.ok ? s : { x: -999, y: -999 };
};
ov.addEventListener('pointerdown', e => {
  if (UI.field && fieldDown(e)) return;
  ov.setPointerCapture(e.pointerId);
  ptr.set(e.pointerId, e);
  $('menu').hidden = true;
  if (ptr.size === 2) {
    const [a, b] = [...ptr.values()];
    pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  }
  drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, b: e.button, moved: false, touch: e.pointerType === 'touch' };
  if (e.button === 1) e.preventDefault();
});
ov.addEventListener('pointermove', e => {
  if (UI.field && fieldMove(e)) return;
  if (!UI.field && !drag) planOver(e.clientX, e.clientY);
  if (!ptr.has(e.pointerId) || !drag) {
    if (UI.field || e.pointerType === 'touch' || !UI.sel.length || UI.title || !$('menu').hidden || performance.now() < hovT) return;
    hovT = performance.now() + 60;
    const p = groundAt(e.clientX, e.clientY);
    UI.hover = p && sels().length && !atRadio(sels()[0]) ? routeTo(p, e.altKey, e.shiftKey || picking()) : null;
    return;
  }
  ptr.set(e.pointerId, e);
  if (ptr.size === 2) {
    const [a, b] = [...ptr.values()],
      d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (pinch) zoom(pinch / d);
    pinch = d;
    drag.moved = true;
    return;
  }
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 6) return;
  drag.moved = true;
  drag.x = e.clientX;
  drag.y = e.clientY;
  UI.hover = null;
  if (drag.b === 1 || drag.touch) pan(dx, dy);
  else if (drag.b === 2) {
    if (V.flat) pan(dx, dy);
    else {
      V.yaw -= dx * 0.006;
      V.pitch = clamp(V.pitch + dy * 0.005, 0.22, 1.5);
    }
  } else UI.box = { x0: Math.min(drag.sx, drag.x), y0: Math.min(drag.sy, drag.y), x1: Math.max(drag.sx, drag.x), y1: Math.max(drag.sy, drag.y) };
});
ov.addEventListener('pointerup', e => {
  if (UI.field && fieldUp(e)) return;
  ptr.delete(e.pointerId);
  if (!drag) return;
  const d = drag;
  drag = null;
  if (UI.box) {
    const b = UI.box;
    UI.box = null;
    const ids = G.teams
      .filter(t => {
        if (atRadio(t)) return false; // inside, not in the yard
        const s = onScreen(t);
        return s.x > b.x0 && s.x < b.x1 && s.y > b.y0 && s.y < b.y1;
      })
      .map(t => t.id);
    pickTeams(ids, e.shiftKey);
    return;
  }
  if (d.moved || UI.field) return;
  if (d.b === 2) {
    command(e.clientX, e.clientY, e);
    return;
  }
  if (d.b === 1) return;
  if (groupAim(e.clientX, e.clientY)) return;
  if (UI.aim) {
    aimAt(e.clientX, e.clientY);
    return;
  }
  if (planClick(e.clientX, e.clientY)) return;
  let hit = null,
    bd = 24;
  for (const t of G.teams) {
    if (atRadio(t)) continue;
    const s = onScreen(t),
      q = Math.hypot(s.x - e.clientX, s.y - e.clientY);
    if (q < bd) {
      bd = q;
      hit = t;
    }
  }
  if (hit) pickTeams([hit.id], e.shiftKey);
  else if (groupPick(e.clientX, e.clientY)) return;
  else if (watchPick(e.clientX, e.clientY)) return;
  else if (d.touch && (UI.sel.length || UI.camp)) command(e.clientX, e.clientY, { touch: true });
  else {
    const s = proj(G.camp.x, G.camp.y, 10);
    pickTeams([], false);
    if (Math.hypot(s.x - e.clientX, s.y - 12 - e.clientY) < 34) {
      UI.camp = true;
      drawLeft(true);
    }
  }
});
ov.addEventListener('pointercancel', e => {
  if (UI.field) fieldUp(e);
  ptr.delete(e.pointerId);
  drag = null;
  UI.box = null;
});
ov.addEventListener('pointerleave', () => (UI.hover = null));
ov.addEventListener('contextmenu', e => e.preventDefault());
ov.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0016));
  },
  { passive: false },
);
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || UI.title) return;
  if (e.key === ' ') e.preventDefault(); // or it would also press the last button clicked
  const k = keyFor(e);
  if ((e.ctrlKey || e.metaKey) && k === 'a') {
    e.preventDefault();
    pickTeams(G.teams.map(t => t.id));
    return;
  }
  if (e.ctrlKey || e.metaKey) return;
  if (introKey(k)) {
    e.preventDefault();
    return;
  }
  const S_ = sels();
  if (k === ' ') {
    e.preventDefault();
    // on foot it gets you over what is right in front of you. Otherwise it stops the clock
    if (UI.field && !UI.room && UI.speed && !F.talk && !e.repeat && climbNow()) return;
    if (UI.field && lead()?.over) return;
    setSpeed(UI.speed ? 0 : UI.last);
  } else if (UI.field && !UI.room && fieldKey(k, e)) return;
  else if (k === 'r') showRoom(!UI.room);
  else if (k === 'v' && !UI.room) {
    const t = S_[0];
    if (t && atRadio(t)) toast(homeWords(`${esc(first(t.people[0]))} is at the radio. Press Leave the radio first.`));
    else if (t) goWith(t);
    else toast('Pick someone first, then press V to go with them.');
  } else if (k === 'escape') {
    if (UI.room) showRoom(false);
    $('menu').hidden = true;
    if (UI.named) return openNamed(false);
    if (UI.kit && !UI.aim) openKit(false);
    else if (UI.wp.length || UI.aim || UI.gaim) {
      UI.gaim = null;
      dropPath();
      drawLeft(true);
    } else {
      UI.camp = false;
      pickTeams([]);
    }
  } else if (k === 'k' && S_.length === 1) openKit();
  else if (k === 'm') $('bFlat').click();
  else if (k === 'c') $('bReach').click();
  else if (k >= '1' && k <= '6') {
    const t = G.teams.find(t => t.people.includes(PEOPLE[k - 1].id));
    if (t) pickTeams([t.id], e.shiftKey);
  } else if (k === 'g' && S_.length > 1) {
    const w = group(S_);
    if (w) toast(esc(w));
    else UI.sel = [S_[0].id];
    drawLeft(true);
  } else if (k === 't' && S_.length) {
    const o = Object.keys(TRAVEL),
      h = o[(o.indexOf(S_[0].how) + 1) % 3];
    for (const t of S_) t.how = h;
    UI.hover = null;
    toast('Travel: ' + TRAVEL[h].name + '. ' + TRAVEL[h].text, 2500);
    drawLeft(true);
  } else if (k === 'h' && S_.length)
    giveAll(
      S_.filter(q => !isIdle(q)),
      q => [{ kind: 'halt', x: q.rep.x, y: q.rep.y }],
    );
  else if (k === 'enter' && UI.wp.length) sendPath();
  else keys.add(k);
});
// A key can go down as one letter and come up as another, when Shift is pressed in between. Without this it would stay down, and the view would turn by itself
const keyWas = {};
addEventListener(
  'keydown',
  e => {
    const k = keyFor(e);
    if (e.code && keyWas[e.code] && keyWas[e.code] !== k) keys.delete(keyWas[e.code]);
    if (e.code) keyWas[e.code] = k;
  },
  true,
);
addEventListener('keyup', e => {
  keys.delete(keyFor(e));
  if (keyWas[e.code]) keys.delete(keyWas[e.code]);
  delete keyWas[e.code];
});
addEventListener('blur', () => keys.clear());
function camKeys(dt) {
  const k = c => keys.has(c),
    s = 700 * dt;
  if (k('w') || k('arrowup')) pan(0, s);
  if (k('s') || k('arrowdown')) pan(0, -s);
  if (k('a') || k('arrowleft')) pan(s, 0);
  if (k('d') || k('arrowright')) pan(-s, 0);
  if (k('q')) V.yaw += dt * 1.4;
  if (k('e')) V.yaw -= dt * 1.4;
  if (k('z')) V.pitch = clamp(V.pitch - dt, 0.22, 1.5);
  if (k('x')) V.pitch = clamp(V.pitch + dt, 0.22, 1.5);
  if (k('+') || k('=')) zoom(1 - dt);
  if (k('-')) zoom(1 + dt);
}
for (const id of ['speed', 'speed2'])
  $(id).addEventListener('click', e => {
    if (e.target.dataset.s) setSpeed(+e.target.dataset.s);
  });
$('bFlat').onclick = () => {
  V.flat = !V.flat;
  if (V.flat) {
    V.fx = V.tx;
    V.fy = V.ty;
    V.fz = 1.4;
  } else {
    V.tx = V.fx;
    V.ty = V.fy;
  }
  $('bFlat').classList.toggle('on', V.flat);
  $('gl').style.visibility = V.flat ? 'hidden' : '';
};
$('bReach').onclick = () => showReach(!V.reach || RV.auto);
$('bSnd').onclick = () => soundNext();
$('bMore').onclick = () => {
  $('more').hidden = !$('more').hidden;
};
addEventListener('pointerdown', e => {
  if (!e.target.closest('#more, #bMore')) $('more').hidden = true;
});
$('bNews').onclick = () => document.body.classList.toggle('news');
$('bHelp').onclick = () => showTitle('help');
$('bGfx').onclick = gfxNext;
$('bRoom').onclick = () => showRoom(true);
$('bLeave').onclick = () => showRoom(false);

// ---- Radio room ----
function showRoom(on) {
  if (on && UI.field && F.hot()) {
    toast('Not while they are shooting at you.');
    return;
  }
  UI.room = on;
  $('room').hidden = !on;
  $('menu').hidden = true;
  document.body.classList.toggle('inroom', on);
  if (on) focusTent(null);
  if (on) {
    UI.roomKey = '';
    drawRoom(true);
  }
}
const BAND = [144, 156],
  dial = $('dial'),
  fx = f => 30 + ((f - BAND[0]) / (BAND[1] - BAND[0])) * 580;
function drawDial() {
  const c = dial.getContext('2d'),
    w = 640,
    h = 250,
    on = campRadio(),
    night = !on;
  c.fillStyle = on ? '#e4edc6' : '#7d8372';
  c.fillRect(0, 0, w, h);
  if (on) {
    const g = c.createRadialGradient(320, 260, 20, 320, 200, 380);
    g.addColorStop(0, '#fbffe2');
    g.addColorStop(1, '#c9d6a4');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  c.fillStyle = 'rgba(180,70,30,.12)';
  c.fillRect(fx(148), 0, w, h);
  c.fillStyle = '#1b2016';
  c.strokeStyle = '#1b2016';
  c.textAlign = 'center';
  c.font = '800 28px Overpass,sans-serif';
  for (let f = 144; f <= 156; f += 0.5) {
    const x = fx(f),
      M = f % 2 === 0;
    c.lineWidth = M ? 3 : 1.5;
    c.beginPath();
    c.moveTo(x, 194);
    c.lineTo(x, M ? 172 : 183);
    c.stroke();
    if (M && f > 144 && f < 156) c.fillText(f, x, 222);
  }
  c.font = '600 24px Overpass,sans-serif';
  c.fillText('Ham band', fx(146), 26);
  c.fillText(G.camp.scanner ? 'Scanner band' : 'Scanner band (none)', fx(152), 26);
  if (on)
    for (const s of G.signals) {
      const a = G.t - s.t;
      if (a > 360 || s.freq > 156 || s.m < 0 || (s.freq > 148 && !G.camp.scanner && s.who === 'enemy')) continue;
      const y = 160 - (a / 360) * 112;
      c.fillStyle = s.who === 'us' ? 'rgba(40,90,150,.8)' : s.who === 'enemy' ? 'rgba(190,40,25,.85)' : 'rgba(20,24,16,.9)';
      c.fillRect(fx(s.freq) - 5, y - clamp(s.sec / 6, 2, 9), 10, clamp(s.sec / 3, 4, 18));
    }
  const jam = on && G.known.jam;
  if (jam && (jam.kind === 'channel' || jam.home)) {
    // a roar that never lets up, on one channel or all over the band
    const [a, b] = jam.kind === 'channel' ? [fx(jam.freq) - 9, fx(jam.freq) + 9] : [fx(144), fx(148)];
    c.fillStyle = 'rgba(120,28,16,.55)';
    for (let y = 66; y < 164; y += 4) for (let x = a; x < b; x += 6) if ((x * 7 + y * 13 + Math.floor(G.t * 3)) % 5 < 3) c.fillRect(x, y, 4, 2.5);
    c.fillStyle = '#6d1509';
    c.textAlign = 'center';
    c.font = '700 21px Overpass,sans-serif';
    c.fillText('Jammed', clamp((a + b) / 2, 70, 570), 60);
  }
  c.font = '600 21px Overpass,sans-serif';
  c.textAlign = 'right';
  c.fillStyle = '#4d5540';
  c.fillText('now', 634, 166);
  c.fillText('6 h ago', 634, 56);
  c.strokeStyle = '#d02a17';
  c.lineWidth = 3;
  const x = fx(G.camp.freq);
  c.beginPath();
  c.moveTo(x, 6);
  c.lineTo(x, 196);
  c.stroke();
}
const tune = e => {
  const r = dial.getBoundingClientRect(),
    f = BAND[0] + ((((e.clientX - r.left) / r.width) * 640 - 30) / 580) * 12;
  if (f > 148.2) {
    if (e.type === 'pointerdown')
      toast(
        G.camp.scanner
          ? 'The scanner sweeps this band on its own and saves what it copies.'
          : 'You need a scanner to hear this band. Ham operators often had one.',
      );
    return;
  }
  let best = Math.round(f * 100) / 100;
  const near = G.signals
    .filter(s => s.freq < 148 && s.who !== 'us' && s.m >= 0 && G.t - s.t < 360 && Math.abs(s.freq - f) < 0.16)
    .sort((a, b) => Math.abs(a.freq - f) - Math.abs(b.freq - f))[0];
  if (near) best = near.freq;
  G.camp.freq = clamp(best, 144, 148);
  drawRoom(true);
};
dial.addEventListener('pointerdown', e => {
  dial.setPointerCapture(e.pointerId);
  tune(e);
});
dial.addEventListener('pointermove', e => {
  if (e.buttons) tune(e);
});
function drawKnobs() {
  const c = G.camp;
  $('setName').textContent = `Beat-up military set, ${c.freq.toFixed(2)}`;
  $('knobs').innerHTML =
    `<div class="row"><span>Tuning</span><span class="grp"><button data-f="-.01">−</button><button data-f=".01">+</button><button data-f="0" title="National calling channel">146.52</button></span></div><div class="row"><span>In the tent</span><select id="opsel" style="width:170px" aria-label="Who is in the radio tent"><option value="">Nobody, set off</option>${campPeople()
      .filter(core)
      .map(p => `<option value="${p.id}" ${c.operator === p.id ? 'selected' : ''}>${esc(p.name)}</option>`)
      .join(
        '',
      )}</select></div><div class="row"><span>Power</span><span class="grp"><button data-pw="lo" class="${c.power === 'lo' ? 'on' : ''}">½ W</button><button data-pw="hi" class="${c.power === 'hi' ? 'on' : ''}">5 W</button><button data-pw="top" class="${c.power === 'top' ? 'on' : ''}" ${c.set ? '' : 'disabled title="Repair the set in the workshop first"'}>20 W</button></span></div><div class="row"><span>Antenna</span><span class="grp"><button data-an="wire" class="${c.ant === 'wire' ? 'on' : ''}">${c.mast ? 'Raised' : 'Wire'}</button>${c.yagi ? `<button data-an="yagi" class="${c.ant === 'yagi' ? 'on' : ''}">Directional</button>` : ''}</span></div>${c.ant === 'yagi' ? `<div class="row"><span>Aim ${Math.round(c.aim)}°</span><input type="range" id="aim" min="0" max="359" value="${c.aim}" aria-label="Antenna direction"></div>` : ''}<div class="row"><span>Send by</span><span class="grp"><button data-m="voice" class="${G.method === 'voice' ? 'on' : ''}">Voice</button><button data-m="morse" class="${G.method === 'morse' ? 'on' : ''}" ${canMorse() ? '' : 'disabled title="Needs a radio operator in the tent"'}>Morse</button></span></div>`;
  const a = $('aim');
  if (a) {
    a.oninput = () => {
      G.camp.aim = +a.value;
      a.previousElementSibling.textContent = `Aim ${a.value}°`;
      drawWall();
    };
  }
}
$('knobs').addEventListener('click', e => {
  const d = e.target.dataset,
    c = G.camp;
  if (d.f) c.freq = +d.f ? clamp(Math.round((c.freq + +d.f) * 100) / 100, 144, 148) : 146.52;
  else if (d.pw) c.power = d.pw;
  else if (d.an) c.ant = d.an;
  else if (d.m) G.method = d.m;
  else return;
  drawRoom(true);
});
$('knobs').addEventListener('change', e => {
  if (e.target.id === 'opsel') {
    manRadio(e.target.value);
    e.target.blur();
    drawRoom(true);
  }
});
$('tabs').addEventListener('click', e => {
  if (e.target.dataset.t) {
    UI.focus = e.target.dataset.t;
    UI.tab = e.target.dataset.t;
    drawPane(true);
  }
});
const CIPH = {
  shift: ['Shift', 'Every letter moves by the same amount. Key: a number from 1 to 25.'],
  keyword: ['Keyword', 'Each letter moves by the next letter of the key. Longer and more random is stronger.'],
  columns: ['Columns', 'Letters are written in rows and read down columns, in the order of the key.'],
  scramble: ['Scrambled alphabet', 'Each letter always becomes the same other letter.'],
  pad: ['One-time pad', 'Uses a fresh page for every message. Unbreakable until the pages run out and get reused.'],
};
const randKey = c =>
  c === 'shift'
    ? String((1 + Math.random() * 25) | 0)
    : c === 'scramble'
      ? [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
          .map(x => [Math.random(), x])
          .sort((a, b) => a[0] - b[0])
          .map(x => x[1])
          .join('')
      : Array.from({ length: c === 'columns' ? 8 : 12 }, () => String.fromCharCode((65 + Math.random() * 26) | 0)).join('');
function badKey(c, k) {
  if (c === 'pad') return null;
  if (c === 'shift') return +k >= 1 && +k <= 25 && Number.isInteger(+k) ? null : 'Use a whole number from 1 to 25.';
  if (!/^[A-Z]+$/.test(k)) return 'Use letters only.';
  if (c === 'scramble') return new Set(k).size === 26 && k.length === 26 ? null : 'Use all 26 letters once each, or press Random.';
  if (c === 'columns') return k.length > 1 && k.length < 13 ? null : 'Use 2 to 12 letters.';
  return k.length < 31 ? null : 'Use up to 30 letters.';
}
const five = s => (s.match(/.{1,5}/g) || []).join(' ');
function drawPane(force) {
  for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.t === UI.tab);
  const ae = document.activeElement;
  if (!force && ae && $('pane').contains(ae) && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)) return;
  let h = '';
  const k = keyOf(G.key),
    d = UI.draft;
  if (UI.tab === 'code') {
    const T = UI.test[k.id];
    h = `${jamWords() ? `<p class="k-bad">${esc(jamWords())}</p>` : ''}${habitWords() ? `<p class="k-warn">${esc(habitWords())}</p>` : ''}<h2>${esc(k.name)}</h2><p>${CIPH[k.cipher][0]}${k.cipher === 'pad' ? `, ${G.pads} fresh pages left${k.reused ? '. <b class="k-bad">You are reusing a page.</b>' : ''}` : `, key <b class="mono">${esc(k.key)}</b>`}. In use since ${k.t ? 'day ' + day(k.t) : 'before the war'}. <b>${k.letters}</b> letters sent on it so far; the more there are, the easier it breaks.</p><p>Channel <b class="mono">${k.freq.toFixed(2)}</b>, ${k.sec < 1 ? 'not used yet' : Math.round(k.sec) + ' seconds of talk so far'}. The enemy has to find a channel before they can hear it, and the more you talk the sooner they do.</p>`;
    const wait = (G.known.waited || []).filter(w => w.key === k.id),
      lost = G.people.filter(p => knownLost(p) && (p.keys || []).includes(k.id));
    if (wait.length)
      h += `<p class="k-bad">Patrols were waiting for us ${wait.length > 1 ? wait.length + ' times' : 'once'} while we used this key, last at ${esc(wait[wait.length - 1].at)}. They may be reading it.</p>`;
    if (lost.length) h += `<p class="k-bad">${esc(lost.map(p => first(p.id)).join(' and '))} carried this key and did not come back.</p>`;
    h += `<h3>Key list</h3><p class="small dim">Everyone moves to the next key at six each morning, and nobody has to say a word. People take the list as it is when they leave camp. If one of them is caught, every key on their list is lost.</p>${G.sched
      .map(
        (i, n) =>
          `<div class="row"><span style="flex:1">${n ? 'In ' + (n + 1) + ' mornings' : 'Next morning'}: <b>${esc(keyOf(i).name)}</b>, ${CIPH[keyOf(i).cipher][0].toLowerCase()}, ${keyOf(i).freq.toFixed(2)}</span><button data-unsched="${n}">Take off</button></div>`,
      )
      .join('')}${G.sched.length ? '' : '<p>Empty. This key stays in use until you change it.</p>'}`;
    h += campHas('cryptographer')
      ? `<button data-a="test">Have Rachel attack our own traffic</button>${T ? `<div class="pad">${T.wait ? 'Working…' : T.none ? 'Nothing has been sent on this key yet.' : `From ${T.n} letters Rachel recovered <b>${Math.round(T.share * 100)}%</b>. ${T.share >= 0.9 ? 'If the enemy heard all of it, they can read this key. Change it.' : T.share > 0.3 ? 'Partly open. It will not hold much longer.' : 'It holds, for now.'}<br><span class="mono">${esc(five(T.text.slice(0, 60)))}</span>`}</div>` : ''}`
      : '<p class="dim">With a cryptographer at camp you could test this key.</p>';
    h += `<h3>Make a new key</h3><div class="pad"><div class="row"><select id="nc" style="flex:1" aria-label="Cipher">${Object.entries(CIPH)
      .map(([i, c]) => `<option value="${i}" ${d.cipher === i ? 'selected' : ''}>${c[0]}</option>`)
      .join(
        '',
      )}</select><input id="nn" style="flex:1" placeholder="Name for the key" maxlength="24" value="${esc(d.name)}" aria-label="Key name"></div><p class="small dim">${CIPH[d.cipher][1]}</p>${d.cipher === 'pad' ? '' : `<div class="row"><input id="nk" class="mono" style="flex:1" value="${esc(d.key)}" placeholder="Key" aria-label="Key"><button data-a="rand">Random</button></div>`}<div class="mono" id="nprev"></div><div class="row"><button data-a="make">Start using it now</button><button data-a="later" ${G.sched.length >= ONAIR.book ? 'disabled title="The list is full"' : ''}>Add to the key list</button></div><p class="small dim">Started now, people in the field keep the old key until they are back at camp. Every key gets its own channel.</p></div>`;
    h += `<h3>Codebook</h3><p class="small dim">Your own words for places and things. They stay hidden even if the key breaks, and a short word saves time on the air.</p><table>${Object.entries(
      G.book,
    )
      .map(([a, b]) => `<tr><td class="mono">${a}</td><td class="mono">${esc(b)}</td><td><button data-unbook="${a}">Remove</button></td></tr>`)
      .join('')}</table><div class="row"><select id="bw" style="flex:1" aria-label="Word">${[...PLACES.map(p => p.id), 'PATROL', 'CAMP', 'REPEATER']
      .filter(w => !G.book[w])
      .map(w => `<option>${w}</option>`)
      .join(
        '',
      )}</select><input id="bc" class="mono" style="flex:1" placeholder="Say instead" maxlength="10" aria-label="Code word"><button data-a="book">Add</button></div>`;
    h += `<h3>Safe word</h3><p class="small dim">Your people add it to every report. Someone who calls without it may have a soldier beside them. It makes every report a little longer, and people learn it before they leave camp.</p><div class="row"><input id="sw" class="mono" style="flex:1" placeholder="None" maxlength="10" value="${esc(G.safe)}" aria-label="Safe word"><button data-a="safe">Set</button></div>`;
    h += `<h3>Send any message</h3><p class="small dim">Goes out from camp to whoever is listening. False orders in a key you know is broken can pull patrols away.</p><div class="pad"><textarea id="mt" rows="2" placeholder="DEREK MOVE QUARRY" aria-label="Message">${esc(UI.msg)}</textarea><div class="row"><select id="mk" style="flex:1" aria-label="Key"><option value="0">In the clear</option>${G.keys.map(q => `<option value="${q.id}" ${(UI.msgKey === 'cur' ? G.key : +UI.msgKey) === q.id ? 'selected' : ''}>${esc(q.name)}</option>`).join('')}</select><button data-a="send">Send</button></div><div class="mono" id="mprev"></div></div>`;
  } else if (UI.tab === 'contacts') {
    const known = G.contacts.filter(c => c.heard || c.met);
    h = `${callBox()}<p>One of the voices on this band is lying to you. Compare what they say with what your teams see, take bearings, and challenge them.</p><p class="small dim">Until your team meets someone in person there is no shared key, so your questions go out in the clear.</p>`;
    if (!known.length) h += '<p>Nobody has called yet. Keep the radio on and tuned to 146.52, and watch the dial for marks on other frequencies.</p>';
    for (const c of known) {
      const D = CON[c.id],
        cl = G.claims.filter(q => q.con === c.id),
        bs = G.bearings.filter(b => b.label === D.voice).slice(-1)[0];
      h += `<div class="con"><h3>${D.voice} <span class="dim small">${D.who}. Says they are at ${PLACE[D.place].name}.</span></h3><div class="small">${bs ? `Last bearing from camp ${Math.round(bs.deg)}°, give or take ${Math.round(bs.err)}°. ${PLACE[D.place].name} is at ${Math.round(bearing(G.camp, PLACE[D.place]))}°. ` : ''}${cl.filter(q => q.verdict === 'confirmed').length} claims confirmed, ${cl.filter(q => q.verdict === 'contradicted').length} contradicted, ${cl.filter(q => !q.verdict).length} open.${c.met ? ' <b class="k-good">Met in person.</b>' : ''}</div><div class="row">${['trusted', 'unsure', 'suspect'].map(m => `<button data-mark="${c.id}:${m}" class="${c.mark === m ? 'on' : ''}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}</div>${c.reply ? '<p class="k-radio">Waiting for an answer…</p>' : `<div class="row">${(c.asks === 'camp' ? ['camp', 'fake', 'no'] : ['patrol', 'post', 'cache', 'place', ...(campPeople().some(p => GOALS.locals.who.includes(p.id)) ? ['local'] : []), 'resist', 'auth', 'meet']).map(q => `<button data-ask="${c.id}:${q}">${ASK[q][0]}</button>`).join('')}</div>${c.asks === 'camp' ? '<p class="small k-warn">They want to know where you are camped.</p>' : ''}`}</div>`;
    }
    const cars = Object.keys(G.known.law).filter(id => id !== 'UN');
    if (cars.length)
      h += `<h3>Sheriff's deputies</h3><p class="small dim">Most work with the UN, who hand people like us to the soldiers. Some are said to help the resistance.</p>${cars.map(id => `<div class="con"><b>${lawOf(id).name}</b><div class="small">${esc(lawWords(id))}.</div></div>`).join('')}`;
  } else if (UI.tab === 'int') {
    if (!G.intercepts.length)
      h = `<p>${G.camp.scanner ? 'The scanner is sweeping. Enemy traffic will collect here.' : 'You need a scanner to copy enemy traffic. The Ham Shack is the place to look.'}</p>`;
    else {
      const ks = [...new Set(G.intercepts.map(i => i.k))];
      if (!ks.includes(UI.pile)) UI.pile = ks[ks.length - 1];
      const its = G.intercepts.filter(i => i.k === UI.pile),
        key = G.ekeys[UI.pile];
      h = `<div class="row">${ks.map(q => `<button data-pile="${q}" class="${q === UI.pile ? 'on' : ''}">${G.intercepts.find(i => i.k === q).freq.toFixed(2)} MHz</button>`).join('')}</div><p>${its.length} messages, ${its.reduce((s, i) => s + i.c.length, 0)} letters. ${key.known ? '<b class="k-good">You can read this key.</b>' : `It looks like a ${key.cipher === 'shift' ? 'shift' : 'keyword'} cipher.`}</p>`;
      if (!key.known)
        h += `<button data-a="attack" ${G.job ? 'disabled' : ''}>${G.job ? 'Working on it, about ' + Math.max(1, Math.ceil(G.job.t - G.t)) + ' min' : 'Put someone to work on it'}</button><h3>Or solve it by hand</h3><div class="pad"><div class="row">${key.cipher === 'shift' ? `<input type="range" id="hs" min="0" max="25" value="${+UI.hand.key || 0}" style="flex:1" aria-label="Shift"><b id="hsv">${+UI.hand.key || 0}</b>` : `<input id="hk" class="mono" value="${esc(UI.hand.key)}" placeholder="Try a key" aria-label="Key to try">`}</div><div class="mono" id="hout"></div></div>`;
      h += its
        .slice()
        .reverse()
        .map(
          i =>
            `<div class="lb"><time>D${day(i.t)} ${clock(i.t)}</time><span class="mono">${esc(i.out ? (key.known ? i.out : five(i.out)) : five(N2A(i.c)))}</span></div>`,
        )
        .join('');
    }
  } else {
    h =
      tripList() +
      '<h3>Places watched</h3><p class="small dim">The letter says how well it was seen, from A. The number falls toward 1 as other sources agree, and climbs again as the report gets old.</p>' +
      (G.reports.length
        ? G.reports
            .slice()
            .reverse()
            .map(
              r =>
                `<div class="con"><h3>${esc(r.name)} <span class="k-warn">${r.grade}</span></h3><div class="small dim">${esc(r.team)}, watched until day ${day(r.t)} ${clock(r.t)}, ${ago(r.t)}</div>${esc(r.text)}<div class="small dim">${esc(gradeWhy(r))}</div></div>`,
            )
            .join('')
        : '<p class="dim">None yet. Send someone to watch something from hiding.</p>');
  }
  h = homeWords(h);
  if (h === UI.paneKey && !force) return;
  UI.paneKey = h;
  $('pane').innerHTML = h;
  previews();
}
// What teams wrote down when they came home. The newest is open, until you open another
function tripList() {
  if (!G.trips.length) return '<h3>Written reports</h3><p class="dim">None yet. Teams write down everything that happened when they are back at camp.</p>';
  const top = G.trips[G.trips.length - 1].id;
  if (UI.tripTop !== top) UI.trip = UI.tripTop = top;
  const at = q => `<time>D${day(q)} ${clock(q)}</time>`;
  return `<h3>Written reports</h3>${G.trips
    .slice()
    .reverse()
    .map(r => {
      const on = r.id === UI.trip;
      return `<div class="con trip"><button data-trip="${r.id}" aria-expanded="${on}"><b>${esc(r.who.join(', '))}</b><span class="small dim">Day ${day(r.from)} ${clock(r.from)} to day ${day(r.t)} ${clock(r.t)}</span></button>${
        on
          ? `${r.orders ? `<div class="lb">${at(r.from)}Left camp. Orders: ${esc(r.orders)}.</div>` : ''}${r.notes.map(n => `<div class="lb k-${n.tone}">${at(n.t)}${esc(n.text)}</div>`).join('')}<div class="lb">${at(r.t)}Back at camp${r.got ? ` with ${esc(r.got)}` : ', carrying nothing new'}.${r.hurt.length ? ` <span class="k-bad">Wounded: ${esc(r.hurt.join(', '))}.</span>` : ''}${r.lost.length ? ` <span class="k-bad">Did not come back: ${esc(r.lost.join(', '))}.</span>` : ''}</div>`
          : ''
      }</div>`;
    })
    .join('')}`;
}
// Someone who was captured is on the air and says they got away
function callBox() {
  const c = G.call;
  if (!c || !c.heard) return '';
  const p = P(c.p),
    b = G.bearings.filter(q => q.label === first(p.id)).slice(-1)[0];
  return `<div class="pad"><h3>${esc(p.name)} is calling</h3><p class="mono">${esc(c.heard)}</p><p class="small">${p.safe ? `The safe word when ${esc(first(p.id))} left was <b class="mono">${esc(p.safe)}</b>.` : `There was no safe word when ${esc(first(p.id))} left.`}${b ? ` The signal comes from ${Math.round(b.deg)}°, give or take ${Math.round(b.err)}°.` : ''}</p>${
    c.reply
      ? '<p class="k-radio">Waiting for an answer…</p>'
      : `<div class="row"><button data-call="safe">Ask for the safe word</button><button data-call="no">Say nothing</button></div><div class="row"><select id="cp" style="flex:1" aria-label="Meeting place">${PLACES.filter(
          q => q.kind !== 'town',
        )
          .sort((q, r) => dist(q, G.camp) - dist(r, G.camp))
          .map(q => `<option value="${q.id}">${esc(q.name)}</option>`)
          .join(
            '',
          )}</select><button data-call="meet">Tell them to wait there</button></div><p class="small dim">They will wait a day. You can watch the place from hiding before anyone shows themselves.</p>`
  }</div>`;
}
function previews() {
  const a = $('nprev');
  if (a) {
    const d = UI.draft,
      bad = badKey(d.cipher, d.cipher === 'shift' ? d.key : d.key.toUpperCase());
    a.textContent =
      d.cipher === 'pad' ? '' : !d.key ? '' : bad ? bad : 'MEET AT DAWN becomes ' + five(N2A(encipher('MEETATDAWN', d.cipher, d.key.toUpperCase())));
  }
  const m = $('mprev');
  if (m) {
    const p = lettersOnly(applyBook(UI.msg));
    if (!p) m.textContent = '';
    else {
      const kid = UI.msgKey === 'cur' ? G.key : +UI.msgKey,
        q = kid && keyOf(kid);
      m.textContent = `${q && q.cipher !== 'pad' ? five(N2A(encipher(p, q.cipher, q.key))) : five(p)} (${p.length} letters. ${riskWords(risk(UI.msg, { key: kid || null }))}.)`;
    }
  }
  const o = $('hout');
  if (o) {
    const its = G.intercepts.filter(i => i.k === UI.pile).slice(-3),
      key = G.ekeys[UI.pile],
      kk = key.cipher === 'shift' ? +UI.hand.key || 0 : UI.hand.key.toUpperCase().replace(/[^A-Z]/g, '');
    o.innerHTML = its.map(i => esc(five(N2A(kk || key.cipher === 'shift' ? decipher(i.c, key.cipher, kk) : i.c)))).join('<br>');
    if (String(kk) === String(key.key) && !key.known) {
      gotKey(UI.pile, 'by hand');
      toast('You broke it.');
      drawPane(true);
    }
  }
}
$('pane').addEventListener('input', e => {
  const v = e.target.value;
  switch (e.target.id) {
    case 'nk':
      UI.draft.key = v;
      break;
    case 'nn':
      UI.draft.name = v;
      break;
    case 'mt':
      UI.msg = v;
      break;
    case 'hs':
      UI.hand.key = v;
      $('hsv').textContent = v;
      break;
    case 'hk':
      UI.hand.key = v;
      break;
  }
  previews();
});
$('pane').addEventListener('change', e => {
  if (e.target.id === 'nc') {
    UI.draft.cipher = e.target.value;
    UI.draft.key = '';
    drawPane(true);
  }
  if (e.target.id === 'mk') {
    UI.msgKey = e.target.value;
    previews();
  }
});
$('pane').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const s = b.dataset,
    d = UI.draft;
  let w = null;
  if (s.trip) UI.trip = UI.trip === +s.trip ? 0 : +s.trip;
  else if (s.a === 'rand') d.key = randKey(d.cipher);
  else if (s.a === 'make' || s.a === 'later') {
    const key = d.cipher === 'shift' ? String(+d.key) : d.key.toUpperCase().trim();
    w = badKey(d.cipher, key);
    if (!w) {
      const later = s.a === 'later';
      newKey(d.name.trim() || `Key ${G.keys.length + 1}`, d.cipher, key, later);
      UI.draft = { cipher: d.cipher, key: '', name: '' };
      UI.msgKey = 'cur';
      w = later ? 'Added to the key list.' : 'New key in use.';
    }
  } else if (s.a === 'test') {
    const id = G.key;
    UI.test[id] = { wait: 1 };
    if (
      !testKey(keyOf(id), r => {
        UI.test[id] = r;
        drawPane(true);
      })
    )
      UI.test[id] = { none: 1 };
  } else if (s.a === 'book') {
    const v = $('bc')
      .value.toUpperCase()
      .replace(/[^A-Z]/g, '');
    if (v.length < 3) w = 'Use at least three letters.';
    else if (PLACE[v] || Object.values(G.book).includes(v)) w = 'That word is already taken.';
    else G.book[$('bw').value] = v;
  } else if (s.unbook) delete G.book[s.unbook];
  else if (s.unsched) G.sched.splice(+s.unsched, 1);
  else if (s.a === 'safe') {
    const v = $('sw')
      .value.toUpperCase()
      .replace(/[^A-Z]/g, '');
    if (v && v.length < 3) w = 'Use at least three letters.';
    else {
      G.safe = v;
      w = v ? 'People at camp have learned it.' : 'No safe word.';
    }
  } else if (s.call) {
    const r = answerCall(s.call, s.call === 'meet' ? $('cp').value : null);
    w = r.ok ? (s.call === 'no' ? 'You said nothing.' : UI.speed ? 'Sent.' : 'Sent. Time is paused, so run it to see what happens.') : r.why;
  } else if (s.a === 'send') {
    const kid = UI.msgKey === 'cur' ? G.key : +UI.msgKey,
      r = sendFree(UI.msg, kid || null);
    w = r.ok ? 'Sent.' : r.why;
    if (r.ok) UI.msg = '';
  } else if (s.mark) {
    const [c, m] = s.mark.split(':');
    G.contacts.find(q => q.id === c).mark = m;
  } else if (s.ask) {
    const [c, q] = s.ask.split(':'),
      r = ask(
        G.contacts.find(x => x.id === c),
        q,
      );
    if (!r.ok) w = r.why;
    else if (!UI.speed) w = 'Sent. Time is paused, so run it to hear the answer.';
  } else if (s.pile) {
    UI.pile = +s.pile;
    UI.hand.key = '';
  } else if (s.a === 'attack') w = attackEnemy(UI.pile) || 'They are on it.';
  else return;
  if (w) toast(esc(w));
  drawRoom(true);
});
// The wall map. The sheet pinned up in the tent always shows the whole valley. The one you lean in to can be zoomed.
// z: how many times closer. x, y: what is in the middle
const WALL = 900,
  WV = { z: 1, x: W / 2, y: W / 2 },
  wallSheet = document.createElement('canvas');
wallSheet.width = wallSheet.height = WALL;
let wallBase = null,
  wallNear = null, // a sharp drawing of the part last looked at closely
  wallWait = 0;
const nearIs = v => wallNear && wallNear.z === v.z && wallNear.x === v.x && wallNear.y === v.y;
function drawWall() {
  paintWall(wallSheet, { z: 1, x: W / 2, y: W / 2 });
  drawWallView();
  $('wnote').textContent = G.bearings.some(b => G.t - b.t < 1440)
    ? 'Each line is the latest direction a signal came from. The wedge is how wrong it could be. Where two people hear the same signal, the lines cross and a ring shows where it came from.'
    : 'When a voice or enemy signal is heard, its direction is drawn here.';
}
function drawWallView() {
  paintWall($('wall'), WV);
  $('wIn').disabled = WV.z >= 8;
  $('wOut').disabled = $('wAll').disabled = WV.z <= 1;
  clearTimeout(wallWait);
  if (WV.z > 1 && !nearIs(WV))
    wallWait = setTimeout(() => {
      const v = { ...WV },
        span = W / v.z;
      wallNear = { ...v, cv: paperMap(WALL, v.x - span / 2, v.y - span / 2, span) };
      paintWall($('wall'), WV);
    }, 140);
}
// k: how many times closer to go. px, py: the spot on the map, in its own pixels, that stays put
function wallZoom(k, px = WALL / 2, py = WALL / 2) {
  const z = clamp(WV.z * k, 1, 8),
    d = W / WALL / WV.z - W / WALL / z;
  WV.x += (px - WALL / 2) * d;
  WV.y += (py - WALL / 2) * d;
  WV.z = z;
  wallMove(0, 0);
}
function wallMove(dx, dy) {
  const s = W / WALL / WV.z,
    half = W / WV.z / 2;
  WV.x = clamp(WV.x - dx * s, half, W - half);
  WV.y = clamp(WV.y - dy * s, half, W - half);
  drawWallView();
}
{
  const cv = $('wall'),
    fingers = new Map(),
    // from the screen to the map's own pixels, inside its white border
    at = e => {
      const r = cv.getBoundingClientRect(),
        k = WALL / cv.clientWidth;
      return { x: (e.clientX - r.left - cv.clientLeft) * k, y: (e.clientY - r.top - cv.clientTop) * k };
    },
    wheel = e => Math.exp(-clamp(e.deltaY, -120, 120) * 0.0022);
  cv.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      const p = at(e);
      wallZoom(wheel(e), p.x, p.y);
    },
    { passive: false },
  );
  $('gl').addEventListener('wheel', e => {
    if (UI.room && UI.focus === 'map') wallZoom(wheel(e)); // over the sheet in the tent itself
  });
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, at(e));
  });
  cv.addEventListener('pointermove', e => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    const p = at(e),
      other = [...fingers].find(f => f[0] !== e.pointerId);
    fingers.set(e.pointerId, p);
    if (other) {
      const o = other[1];
      wallZoom(Math.hypot(p.x - o.x, p.y - o.y) / (Math.hypot(was.x - o.x, was.y - o.y) || 1), (p.x + o.x) / 2, (p.y + o.y) / 2);
      wallMove((p.x - was.x) / 2, (p.y - was.y) / 2);
    } else wallMove(p.x - was.x, p.y - was.y);
  });
  for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, e => fingers.delete(e.pointerId));
  cv.addEventListener('dblclick', e => {
    const p = at(e);
    wallZoom(2, p.x, p.y);
  });
  $('wIn').onclick = () => wallZoom(1.6);
  $('wOut').onclick = () => wallZoom(1 / 1.6);
  $('wAll').onclick = () => wallZoom(0);
}
function paintWall(cv, v) {
  const c = cv.getContext('2d'),
    s = (WALL / W) * v.z,
    x0 = v.x - W / v.z / 2,
    y0 = v.y - W / v.z / 2,
    pr = (x, y) => ({ x: (x - x0) * s, y: (y - y0) * s, ok: true });
  pr.z = v.z;
  wallBase = wallBase || paperMap(WALL);
  c.drawImage(wallBase, (x0 * WALL) / W, (y0 * WALL) / W, WALL / v.z, WALL / v.z, 0, 0, WALL, WALL);
  // the sharp drawing slides along while the map is dragged, until a new one is ready
  if (v.z > 1 && wallNear && wallNear.z === v.z) c.drawImage(wallNear.cv, (wallNear.x - v.x) * s, (wallNear.y - v.y) * s);
  const bs = G.bearings.filter(b => G.t - b.t < 1440);
  const lines = {};
  for (const b of bs) lines[b.label + b.x] = b;
  for (const b of Object.values(lines)) {
    const col = b.label.startsWith('Enemy') ? '180,30,20' : '20,60,150';
    const L = 12000,
      at = pr(b.x, b.y),
      e = d => pr(b.x + Math.sin((d * Math.PI) / 180) * L, b.y - Math.cos((d * Math.PI) / 180) * L),
      p = e(b.deg - b.err),
      q = e(b.deg + b.err),
      m = e(b.deg);
    c.fillStyle = `rgba(${col},.1)`;
    c.beginPath();
    c.moveTo(at.x, at.y);
    c.lineTo(p.x, p.y);
    c.lineTo(q.x, q.y);
    c.fill();
    c.strokeStyle = `rgba(${col},.8)`;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(at.x, at.y);
    c.lineTo(m.x, m.y);
    c.stroke();
    c.textAlign = 'center';
    for (let r = v.z > 1 ? 1300 : 340; r > 60; r -= 40) {
      const tx = at.x + Math.sin((b.deg * Math.PI) / 180) * r,
        ty = at.y - Math.cos((b.deg * Math.PI) / 180) * r;
      if (tx > 60 && ty > 20 && tx < 840 && ty < 880) {
        halo(c, b.label, tx, ty, `rgb(${col})`, 15, true);
        break;
      }
    }
  }
  if (G.camp.ant === 'yagi') {
    const a = (G.camp.aim * Math.PI) / 180,
      at = pr(G.camp.x, G.camp.y);
    c.strokeStyle = '#ff7a3d';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(at.x, at.y);
    c.lineTo(at.x + Math.sin(a) * 110, at.y - Math.cos(a) * 110);
    c.stroke();
  }
  drawMarks(c, pr, null, 'wall');
}
function drawRoom(force) {
  drawDial();
  if (force || UI.kt !== Math.floor(G.t / 10)) {
    UI.kt = Math.floor(G.t / 10);
    if (!['aim', 'opsel'].includes(document.activeElement?.id)) drawKnobs();
    drawWall();
  }
  drawPane(force);
  const l =
    G.logbook
      .slice(-30)
      .reverse()
      .map(
        e =>
          `<div class="lb"><time>D${day(e.t)} ${clock(e.t)}</time><b>${esc(e.who)}</b> ${e.freq.toFixed(2)}, ${esc(e.key)}${e.auth ? ', ' + esc(e.auth) : ''}<br>${esc(e.text)}</div>`,
      )
      .join('') || '<p>No calls yet.</p>';
  if (l !== UI.lk) {
    UI.lk = l;
    $('lbook').innerHTML = l;
  }
  const a = G.log.filter(x => x.kind !== 'radio').slice(-1)[0];
  $('ralert').innerHTML = a ? `<span class="k-${a.kind}">${esc(a.text)}</span>` : '';
}

// ---- Title, help and the end ----
const HELP = `<ul><li><b>You control your six people,</b> one at a time or in groups you form. Click or drag a box to pick them, then right-click the map to send them. To choose the path yourself, hold Shift and right-click each point, then press Enter. The bar at the bottom has the other orders: press one, then click the place. T changes how they travel.</li><li><b>Someone has to sit at the radio</b> for you to call anyone who has left camp. The enemy may hear every order.</li><li><b>The cabin is your home.</b> It is warm, people heal faster in it, there is a garden and a cellar, and log walls to fight from. You can build on to it. Its smoke is easier to notice than a camp. Lose it and you live in tents. Lose the radio with it and the game is over.</li><li><b>To lead more people,</b> send one of your six to live in a town. Once the town trusts them, volunteers will follow that person. Lose that person and the volunteers go home. Bring a town what it asks for. A town that hardly knows you may send someone who reports to the enemy: watch for empty bedrolls, and test people from the Cabin or Camp panel.</li><li><b>Not everyone in uniform shoots.</b> The UN feeds anyone who comes unarmed and without gear, but hands over the resistance. Hide your things near the town first, or leave them at camp and walk the whole way without. They turn away people the soldiers know by sight, and people the town distrusts. Most deputies call in what they see. One may be a friend, so watch what they do and ask around before you walk up to them.</li><li><b>Learn who they are.</b> Three people on the other side can be known by name. Ask in towns, read what is in desks and pockets, listen to their radio, and watch. Some of what you hear is wrong, so trust a thing once two sources agree. Under More, People of interest shows what you know and which side missions it opens.</li><li><b>See it from the ground.</b> Pick a team of up to six and press V to go with them. W A S D moves, Shift runs, Z sneaks, and the mouse looks round. Hold the right button to aim and press the left to shoot: the round goes where the cross is, and drops over a long distance, so hold high. A rifle with a scope or a holographic sight looks through it. An AR-15 fires once for each press; J sets an M4 to semi or full auto. The wheel changes its power, and turned all the way back it looks past the scope, over the shoulder. Pressing the wheel changes between the two. Without the gun up, the wheel moves the view closer or further back. Tab looks over the other shoulder. Run at a low wall, a fence or the hood of a car to get over it in your stride, or press Space in front of it. B looks through binoculars. The \` key, left of 1, opens the orders and frees the mouse. Press 1 to 6 to be someone else, 0 to move everyone. The ; key has everyone fire with you. Soldiers wear plates that stop rifle rounds until they crack, but only on the chest, so shoot from the side or aim high. Anyone bleeding has to stand still for a few seconds, or be helped, to stop it. Medicine gives health back: look at a teammate and hold F, or look at nothing in reach and hold F to use it on yourself. C changes their orders: Stealth, Patrol, Attack or Ambush. You can join anyone at camp or in radio contact.</li><li><b>Kill quietly.</b> Come up behind a soldier who has not noticed you, sneaking, look at them and press F. It works on a sentry standing alone: anyone close hears the body fall, and anyone looking that way sees it. A bow is silent, but an arrow does not go through a plate, so aim at the head or shoot from the side, and hold high past 30 metres. A suppressor makes a rifle carry a quarter as far and a pistol much less. Fit one on the Kit screen, and give people a bow or a pistol as a second weapon there. N swaps weapons. Arrows that did not break can be picked up by walking over them. The rest of a patrol soon misses whoever is gone, and one that finds a body searches for you. The workshop makes suppressors, bows and arrows, and marksmen and squad leaders sometimes carry a suppressor.</li><li><b>Hit and run.</b> Soldiers wear plates and win a fair fight. Lie still on Ambush, fire first, then finish it or press X to break away before help comes. Drop the one marked radio and no help is called. Hold F on the dead to search them for rifles, vests, uniforms, radios, medicine and food. A soldier left behind hurt or alone may give up, and can be searched too.</li><li><b>Use your hands.</b> On foot, F does whatever you look at: open a door, search a cupboard or a neighbor, get into a car, cut the wires of an army truck. The buttons at the bottom show everything else in reach. Walk through an open door to go in. Empty houses are free to search, but taking from a home costs you that town. G places an explosive charge and T sets it off once everyone is clear. The workshop makes charges, and the quarry may still have some. At the wheel, W and S are the pedals, A and D steer. Engines are heard from far off.</li><li><b>Plan an ambush.</b> U puts up a tripwire across the way you face, with a hand grenade or a charge on its end. Your people step over it, and so do neighbors, but soldiers may find it, more easily by day, in the open or with a dog. The buttons also leave a charge on a timer. I throws a grenade at the cross and O throws smoke, which nobody sees through: use it to break away, on the map too when a patrol is after a team. Some soldiers throw grenades at people who stay in one place, so move. Y takes hold of a body: drag it into thick brush or indoors, and the others take far longer to find it. The workshop makes tripwires and smoke. Hand grenades come from soldiers and the wrecked convoy.</li><li><b>You are not alone out there.</b> Deer lift their heads before they run: stand still, and they go back to grazing. Deer that run and dogs that bark tell soldiers where you are, and tell you where the soldiers are. A dog you have fed, or one from a town that trusts you, stays quiet. A deer feeds the family for days, but a shot is heard far off. On the roads you may meet families looking for a home, and looters. The clock stops while you choose what to do.</li><li><b>Sit in the radio tent.</b> Press R, look around with the mouse and click what you want to use. On the wall map, scroll to zoom in and drag to move around.</li><li><b>The map shows reports, not the truth.</b> A faded figure is only where you think they are.</li><li><b>Patrols walk rounds and learn.</b> Watch a place to learn how often they come. Anyone on foot leaves tracks they can follow, even home: move hidden, or cross water to lose them. A patrol that finds your camp has to carry the news in, so stop it or move. Attacks near a town bring soldiers down on that town.</li><li><b>If soldiers find the camp, they come for it.</b> You can fight the raid on foot. Few camps hold, so pack the military radio and get out to the fallback, a spot in the woods where everyone meets. If they take the camp with the radio still in it, the game is over.</li><li><b>You have 48 hours to rescue someone who was captured.</b> Find out where they are held, then pick people and press Rescue, or go on foot and press F to cut them loose. After 48 hours they are lost, and a large force goes to the camp they knew. Move it before then.</li><li><b>Everyone away from camp lives on what they carry.</b> Pick someone at camp and press Kit to choose what they wear and take. A full ruck and armor slow them down. When they run low, send someone with more, or hide a cache where they can reach it. The woods feed you slowly, and Emily is best at it. Pick Camp to see to the fire, meals and repairs.</li><li><b>Two enemy posts that hear you can find you.</b> Keep messages short, power low, and send teams out in radio silence.</li><li><b>The more you send on one key, the easier it breaks.</b> A real code breaker is working on your traffic. Each key has its own channel, which the enemy must find first, so put a few on the key list and change every morning.</li><li><b>Turn their tricks on them.</b> Tell someone with a ham handheld or a scanner to listen from a hill, and their bearings cross with the tent's to show where a post or a voice really is. A decoy repeater draws patrols away: build one at camp, press Place decoy, and click where it should stand. If someone who was captured calls you, ask for the safe word.</li><li><b>To open the road to Asheville,</b> finish the five objectives, in any order and with no last day. A watch over the gap needs a repeater near it, and someone with a ham handheld where they can see both the gap and the truck stop. They need food and batteries, and the longer they stay in one hide the likelier a patrol walks onto them. Change people, or move the hide.</li></ul><p class="dim small">Space pauses. 1 to 6 pick a person, Shift adds, Ctrl+A picks all, G groups, H holds, Alt+right-click goes in a straight line. WASD or middle-drag moves the view, right-drag, Q and E turn it, Z and X tilt, the wheel zooms. R radio room, M flat map, C radio reach. Graphics, under More, picks a sharper or a smoother picture.</p>`;
function showTitle(mode) {
  document.body.classList.add('titled');
  if (!UI.title) UI.was = UI.speed;
  UI.title = true;
  setSpeed(0);
  $('title').hidden = false;
  const s = loadSave(),
    c = $('titleCard');
  delete c.dataset.page;
  c.dataset.mode = mode;
  if (mode === 'help') {
    c.innerHTML = `<h1>How to play</h1>${helpText()}<button class="big on" id="tb">Back to the game</button><button class="big" id="tn">Start over</button>`;
    $('tb').onclick = () => {
      hideTitle();
      setSpeed(UI.was);
    };
    $('tn').onclick = () => {
      c.innerHTML =
        '<h1>Start over?</h1><p>This game will be lost.</p><button class="big on" id="ty">Start over</button><button class="big" id="tz">Keep playing</button>';
      $('ty').onclick = begin;
      $('tz').onclick = hideTitle;
    };
  } else if (mode === 'end') {
    const o = G.over,
      L = G.contacts.find(q => q.liar),
      right = G.contacts.filter(q => q.heard);
    c.innerHTML = `<h1>${o.win ? 'The road to Asheville' : 'Off the air'}</h1><p>${esc(o.text)}</p><p>${G.sent} transmissions. The enemy worked out a location ${G.nfix || 0} times. ${Object.values(G.en.piles).filter(p => p.broken).length} of your keys broken. ${G.people.filter(p => core(p) && p.st === 'ok').length} of your six are still with you, and ${G.people.filter(p => p.vol && p.st === 'ok').length} volunteers. The liar was ${CON[L.id].voice}${L.heard ? `, and you had them down as ${L.mark}` : ', and you never heard from them'}.</p><h2>What really happened</h2><div class="truth">${G.truth.map(t => `<div class="lb"><time>D${day(t.t)} ${clock(t.t)}</time>${esc(t.text)}</div>`).join('')}</div><button class="big on" id="tn">Play again</button>${anySlot() ? '<button class="big" id="tl">Load a saved game</button>' : ''}`;
    try {
      localStorage.removeItem(SAVE);
    } catch (e) {
      /* fine */
    }
    $('tn').onclick = begin;
    if ($('tl')) $('tl').onclick = openSaves;
  } else {
    c.innerHTML = `<h1>Last Signal</h1><p>The war lasted three years and was lost eight months ago. You have a family of six, a cabin in the woods above Flag Pond, Tennessee, that Emily's family built, a military radio from a wrecked National Guard truck, and two walkie-talkies. It is October 25, 2030. Make contact with Flag Pond, find out who there still resists, and learn what comes through the gap on I-26. That opens the road to Asheville.</p><p>You can only command what your radio can reach, and anyone may be listening.</p>${WATCH.on ? '<p class="demo"><b>Demo.</b> The whole map is shown: every patrol and where it is going, listening posts, police, the UN, tracks and your own people. The enemy plays by the normal rules. This game is saved apart from your normal one.</p>' : ''}${s ? `<button class="big on" id="tc">Continue, day ${day(s.t)}</button>` : ''}${WATCH.on ? '' : `<button class="big ${s ? '' : 'on'}" id="ti">${s ? 'New game with the story' : 'Start the story'}</button>`}<button class="big ${WATCH.on && !s ? 'on' : ''}" id="tn">${WATCH.on ? 'New game' : 'New game, skip the intro'}</button>${WATCH.on ? '<button class="big" id="tr">Firing range</button>' : ''}${s || anySlot() ? '<button class="big" id="tl">Saved games</button>' : ''}<button class="big" id="ts">Settings</button>${WATCH.on ? '' : `<p class="dim small" style="margin-top:12px">The story teaches you the game as you play. It takes about fifteen minutes.${s ? ' Your automatic save is replaced when day 1 begins. To keep that game, put it in a slot under Saved games.' : ''}</p>`}<h2 style="margin-top:22px">How to play</h2>${helpText()}`;
    if (s)
      $('tc').onclick = () => {
        useSave(s);
        resetUI();
        hideTitle();
      };
    if ($('ti')) $('ti').onclick = startIntro;
    $('tn').onclick = begin;
    if (WATCH.on) $('tr').onclick = rangeOpen;
    if ($('tl')) $('tl').onclick = openSaves;
    $('ts').onclick = openSettings;
  }
}
function resetUI() {
  if (UI.field) leaveField(' '); // also out of a fight: that game is gone
  Object.assign(UI, {
    sel: [],
    wp: [],
    hover: null,
    box: null,
    aim: null,
    queue: false,
    camp: false,
    named: false,
    namedSeen: -1,
    logN: -1,
    test: {},
    pile: 0,
    ended: false,
    lk: '',
    paneKey: '',
    msgKey: 'cur',
  });
  leftKey = '';
  V.tx = V.fx = G.camp.x + 700;
  V.ty = V.fy = G.camp.y + 350;
  showRoom(false);
}
function hideTitle() {
  document.body.classList.remove('titled');
  UI.title = false;
  $('title').hidden = true;
  if (!AC)
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      /* no sound */
    }
}
function begin() {
  if (F.range) leaveField();
  newGame(Date.now() % 1e9);
  resetUI();
  hideTitle();
  setSpeed(0);
  V.D = 720;
  V.tx = G.camp.x + 10;
  V.ty = G.camp.y + 20;
  V.pitch = 0.8;
  if (WATCH.on) Object.assign(V, WATCHED.start); // the demo opens on the whole valley
  drawLeft(true);
  toast(
    `Time is paused. Pick someone and right-click where they should go. Press Kit to hand out the two walkie-talkies. ${first(G.camp.operator) || 'Nobody'} is in the radio tent.`,
    12000,
  );
}

// ---- A raid on the camp: how do you meet it? The clock waits for the answer. The rules are in raid.js ----
S.raidAsk = true;
function raidCard() {
  const el = $('raid'),
    on = raidAsks() && !UI.title;
  if (on === !el.hidden) return;
  el.hidden = !on;
  if (!on) return;
  if (UI.room) showRoom(false);
  if (UI.field) freeMouse();
  $('menu').hidden = true;
  const r = G.raid,
    L = campPeople(),
    odds = oddsOf(L, foeStrength(r.n));
  el.innerHTML = homeWords(
    `<h2>They are attacking the camp</h2><p>About ${r.n} soldiers, coming from the ${compass(G.camp, r.from)}. You have ${L.length} ${L.length > 1 ? 'people' : 'person'} at camp. <b class="${{ good: 'k-good', even: 'k-warn', bad: 'k-bad' }[odds]}">${ODDS.words[odds]}</b></p><button class="on" data-raid="foot">Go on foot<small>Hold them off, or get the radio and stores out to the fallback.</small></button><button data-raid="auto">Let them fight without you<small>They stay and defend the camp. ${cabinHas('tunnel') ? 'If they lose, they get out by the hidden way with the radio, and little else.' : 'If they lose, the game is over.'}</small></button>`,
  );
}
$('raid').addEventListener('click', e => {
  const b = e.target.closest('[data-raid]');
  if (!b || !raidAsks()) return;
  if (UI.field) leaveField(homeWords('You are needed at camp.'));
  if (b.dataset.raid === 'auto') raidAuto();
  else {
    const t = raidFight();
    if (t) {
      goWith(t);
      setRule('ambush');
      toast(
        atCabin()
          ? '<b>Raid.</b> The others hold the windows. Stand behind a sill with Z and you can shoot over it. If it goes badly, press P in the radio room to get the military radio out, then run for the fallback. F breaks away.'
          : '<b>Raid.</b> Stand by the tent and press P to get the military radio out, then pack stores for as long as you dare. Shift runs. F breaks away and heads for the fallback.',
        12000,
      );
    } else raidAuto();
  }
  if (!UI.speed) setSpeed(1);
  raidCard();
});

// ---- Main loop ----
let last = 0,
  uiT = 0,
  saveT = 0;
function resize() {
  V.W = innerWidth;
  V.H = innerHeight;
  const d = Math.min(devicePixelRatio || 1, 2);
  ov.width = V.W * d;
  ov.height = V.H * d;
  octx.setTransform(d, 0, 0, d, 0, 0);
  ren.setSize(V.W, V.H, false);
  cam3.aspect = V.W / V.H;
  cam3.updateProjectionMatrix();
  camT.aspect = V.W / V.H;
  camT.updateProjectionMatrix();
}
function advance(min) {
  while (min > 0 && !G.over && !raidAsks() && !meetAsks()) {
    const d = Math.min(0.5, min);
    step(d);
    watchStep();
    min -= d;
  }
}
function draw() {
  if (UI.room) {
    drawTent();
    return;
  }
  if (UI.field) {
    drawField();
    return;
  }
  if (!UI.room) {
    if (!V.flat) {
      light();
      placeCam();
      sync3D();
      renderScene(cam3, null);
    }
    reachTick();
    drawOverlay(octx, UI.title ? [] : sels());
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  padStep(dt);
  V.dt = dt; // the picture moves by the same time step as the people in it
  if (UI.title && !G.over) V.yaw += dt * 0.025;
  else if (FILM.on) filmStep(dt);
  else if (UI.room) tentKeys(dt);
  else if (UI.field) fieldKeys(dt);
  else {
    camKeys(dt);
    watchCam(dt);
  }
  if (UI.intro) {
    // time stands still in the story: only people on foot move
    if (!UI.title) introStep(dt);
    if (!UI.title && UI.field && !UI.room && !FILM.on) fieldTick(dt);
  } else if (UI.speed && !UI.title && !FILM.on) {
    const n0 = G.logN;
    if (UI.field && !UI.room && !raidAsks() && !meetAsks()) fieldTick(dt);
    advance(dt * (UI.field ? fieldRate() : UI.speed * TUNE.minPerSec));
    if (UI.speed > 1 && G.logN > n0 && G.log.slice(n0 - G.logN).some(l => l.kind === 'bad')) setSpeed(1);
  }
  raidCard();
  meetCard();
  groupCard();
  if (G.over && !UI.ended) {
    UI.ended = true;
    if (UI.field) leaveField(G.over.text);
    showRoom(false);
    showTitle('end');
  }
  kitPicture(now);
  castPictures(now);
  draw();
  hear(dt);
  if (now > uiT) {
    uiT = now + 250;
    if (UI.field) {
      fieldHud();
      drawKit();
    }
    drawNamed();
    drawTop();
    drawLog();
    drawWatch();
    drawLeft();
    guideStep();
    if (UI.room) drawRoom(false);
  }
  if (now > airT) $('air').hidden = true;
  if (now > toastT) $('toast').textContent = '';
  if (now > saveT) {
    saveT = now + 8000;
    save();
  }
}
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) save();
});
function boot() {
  // called once every file has loaded
  if (typeof THREE === 'undefined')
    $('titleCard').innerHTML = '<h1>Last Signal</h1><p>The 3D library did not load. Check your connection and reload the page.</p>';
  else {
    newGame(4);
    init3D($('gl'));
    initField();
    gfxLabel();
    initTent();
    initWatch();
    soundLabel();
    addEventListener('resize', resize);
    resize();
    showTitle('start');
    setTimeout(warmModels, 200);
    loadLate();
    requestAnimationFrame(t => {
      last = t;
      if (!window.__still) frame(t);
    });
  }
}
window.__ls = {
  get G() {
    return G;
  },
  UI,
  V,
  advance,
  draw,
  begin,
  order,
  showRoom,
  drawTop,
  drawLog,
  drawLeft,
  drawRoom,
  frame,
};
