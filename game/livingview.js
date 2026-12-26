// The living valley as it is drawn: deer and dogs on their feet, families and children, marks on the map, and the card that asks
// what to do when a group meets someone. The rules are in living.js, the numbers in WILDS in data.js, the models from art/blender/animals.py.
// Nothing here may change the game or call R(), apart from the player's answer on the card.
S.meetAsk = true;
if (window.__living === false) S.living = false;

// ---------- Animals ----------
// They move by the ground they cover: a foot that is down goes back as fast as the body goes forward. Lengths are those of the model, in metres.
// sides: when each foot comes down, as parts of a stride: hind left, fore left, hind right, fore right. down: how much of a stride it stays there
const GAITS = {
    walk: { sides: [0, 0.25, 0.5, 0.75], down: 0.62, reach: 0.36, bend: 1 },
    trot: { sides: [0, 0.5, 0.5, 0], down: 0.45, reach: 0.46, bend: 1.25 },
    run: { sides: [0, 0.48, 0.09, 0.57], down: 0.27, reach: 0.72, bend: 1.55 },
  },
  BEASTS = {
    deer: { leg: 0.86, trot: 12, run: 24, hop: 0.34, tail: 2.3, radius: { hips: 0.2, chest: 0.19, neck: 0.11, head: 0.09, tail: 0.03 } },
    farmdog: { leg: 0.5, trot: 6, run: 24, hop: 0.12, tail: 0, radius: { hips: 0.13, chest: 0.13, neck: 0.08, head: 0.07, tail: 0.02 } },
    guarddog: { leg: 0.56, trot: 6, run: 24, hop: 0.13, tail: 0.9, radius: { hips: 0.15, chest: 0.15, neck: 0.09, head: 0.08, tail: 0.03 } },
  },
  FEET = ['hind_l', 'fore_l', 'hind_r', 'fore_r'],
  herd = {}, // the figures there are, by kind. Shared, as those of people are
  moving = new WeakMap(), // how each animal is held at this moment
  BQ1 = new THREE.Quaternion();

function beastFigure(kind) {
  const g = new THREE.Group(),
    M = hasModel(kind) && model(kind)();
  if (!M) {
    // drawn in code, until the model is there, or with ?plain
    const b = kind === 'deer' ? realDeer() : realDog();
    g.add((g.body = b));
    if (kind === 'farmdog') b.scale.setScalar(0.82);
    g.plain = true;
    return g;
  }
  g.body = new THREE.Group();
  M.g.scale.setScalar(10);
  g.body.add(M.g);
  g.add(g.body);
  g.antlers = M.by.antlers;
  g.updateMatrixWorld(true);
  const names = ['hips', 'chest', 'neck', 'head', 'tail', ...FEET.flatMap(f => ['', 'low', 'foot', 'toe'].map(p => f.replace('_', p + '_')))];
  g.joints = {};
  for (const n of names) {
    const o = M.by[n];
    if (!o) continue;
    const up = o.parent.getWorldQuaternion(new THREE.Quaternion()).invert(),
      axis = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(up);
    // turns are given as seen from the whole animal: x nods, y looks aside, z leans
    g.joints[n] = { o, rest: o.quaternion.clone(), x: axis(1, 0, 0), y: axis(0, 1, 0), z: axis(0, 0, 1), high: o.getWorldPosition(new THREE.Vector3()).y };
  }
  return g;
}
const bendJoint = (g, n, x, y = 0, z = 0) => {
  const j = g.joints[n];
  if (!j) return;
  j.o.quaternion.copy(j.rest);
  if (x) j.o.quaternion.premultiply(BQ1.setFromAxisAngle(j.x, x));
  if (z) j.o.quaternion.premultiply(BQ1.setFromAxisAngle(j.z, z));
  if (y) j.o.quaternion.premultiply(BQ1.setFromAxisAngle(j.y, y));
};
// How they hold themselves in each mood. neck, head and tail: nods. pitch: the whole body, up at the front. fold: 1 sits, 2 lies
const HELD = {
  graze: { neck: 1.62, head: -0.55 },
  look: { neck: -0.12, head: 0.05 },
  walk: { neck: 0.28, head: -0.12 },
  run: { neck: 0.42, head: -0.25 },
  lie: { neck: 0.25, head: 0, fold: 2 },
  sit: { neck: 0.1, head: 0, fold: 1 },
  bark: { neck: -0.05, head: -0.08 },
  friend: { neck: 0.05, head: -0.1 },
  flee: { neck: 0.45, head: -0.2 },
  down: { neck: 0.35, head: 0.15 },
};
function drawBeast(kind, m, dt, o = {}) {
  const Z = BEASTS[kind],
    k = FIELD.scale * (m.size || 1);
  let s = moving.get(m);
  if (!s)
    moving.set(m, (s = { ph: Math.random(), t: Math.random() * 20, v: m.v || 0, neck: 0, head: 0, sit: 0, lie: 0, fell: m.mood === 'down' ? 9 : 0, on: null }));
  const L = (herd[kind] = herd[kind] || []),
    model_ = hasModel(kind);
  // one that is still drawn in code gives way to the model when that arrives
  for (let i = L.length - 1; i >= 0; i--)
    if (L[i].plain && model_) {
      FG.remove(L[i]);
      L.splice(i, 1);
    }
  let g = L.includes(s.on) && s.on.n !== FX.n ? s.on : L.find(q => q.n !== FX.n && q.last !== FX.n - 1) || L.find(q => q.n !== FX.n);
  if (!g) {
    g = beastFigure(kind);
    FG.add(g);
    L.push(g);
  }
  s.on = g;
  g.n = g.last = FX.n;
  g.visible = true;
  s.t += dt;
  const ease = (key, want, rate) => (s[key] += (want - s[key]) * (dt ? 1 - Math.exp(-dt * rate) : 0)),
    H_ = HELD[m.mood] || HELD.look,
    down = m.mood === 'down',
    v = ease('v', down ? 0 : m.v || 0, 9);
  if (down) s.fell += dt;
  const fall = down ? clamp(s.fell / 0.75, 0, 1) ** 2 : 0,
    run = clamp((v - Z.run * 0.6) / (Z.run * 0.6), 0, 1),
    trot = clamp((v - Z.trot * 0.7) / (Z.trot * 0.6), 0, 1) * (1 - run),
    walk = 1 - run - trot,
    mix = key => GAITS.walk[key] * walk + GAITS.trot[key] * trot + GAITS.run[key] * run,
    go = clamp(v / 3, 0, 1),
    reach = mix('reach') * go,
    stay = mix('down'),
    stride = (2 * Z.leg * Math.sin(Math.max(0.1, mix('reach'))) * 10 * k) / stay; // map units in one round of the legs
  s.ph = (s.ph + (v * dt) / stride) % 1;
  // for the prints they leave in snow: weatherview.js
  m.figN = FX.n;
  m.ph = (m.ph || 0) + ((v * dt) / stride) * 6.283;
  m.paw = kind === 'deer' ? 0.5 : 0.42;
  // the lie of the land under them
  const e = 3.4 * k,
    slope = Math.atan2(hAt(m.x - Math.sin(m.h) * e, m.y - Math.cos(m.h) * e) - hAt(m.x + Math.sin(m.h) * e, m.y + Math.cos(m.h) * e), 2 * e);
  g.rotation.y = m.h;
  g.scale.setScalar(k);
  g.position.set(m.x, hAt(m.x, m.y), m.y);
  if (g.plain) {
    const b = g.body;
    b.rotation.z = fall * 1.45;
    b.rotation.x = slope;
    b.position.y = fall * 0.9 + run * Math.abs(Math.sin(s.ph * 6.28)) * 2;
    b.legs.forEach((l, i) => (l.rotation.x = Math.sin(s.ph * 6.28 + (i % 3 ? Math.PI : 0)) * reach * 1.5));
    if (b.neck) b.neck.rotation.x = ease('neck', m.mood === 'graze' ? 1.9 : 0, 4);
    return g;
  }
  if (g.antlers) g.antlers.visible = !!m.buck;
  const far = Math.hypot(m.x - cam3.position.x, m.y - cam3.position.z) / (V.fzoom || 1) > 520,
    sit = ease('sit', H_.fold === 1 ? 1 : 0, 3.5),
    lie = ease('lie', H_.fold === 2 ? 1 : 0, 3),
    jerk = (m.jerk || 0) ** 2,
    nib = m.mood === 'graze' ? Math.sin(s.t * 5) * 0.03 + (Math.sin(s.t * 0.45) > 0.86 ? -0.35 : 0) : 0,
    neck = ease('neck', H_.neck + nib, m.mood === 'look' ? 9 : 3.2),
    head = ease('head', H_.head, 5),
    // looking at someone, as far as a neck turns
    face = ease('face', o.at && !down ? clamp(wrap(headTo(m, o.at) - m.h), -1.3, 1.3) : 0, 5) || 0,
    beat = Math.sin(s.ph * 6.283),
    fold = Math.max(sit, lie);
  s.face = s.face || 0;
  // running, the back bends and stretches with every bound
  const arch = run * beat * 0.16;
  bendJoint(g, 'hips', -sit * 0.72 + arch * 0.6);
  bendJoint(g, 'chest', sit * 0.1 - arch, 0, 0);
  bendJoint(g, 'neck', neck + sit * 0.5 - jerk * 0.3 + run * beat * 0.08 + walk * go * Math.sin(s.ph * 12.57) * 0.04, face * 0.55);
  bendJoint(g, 'head', head - jerk * 0.3 + fall * 0.2, face * 0.5);
  const flag =
      ease(
        'flag',
        kind === 'deer' ? (m.mood === 'run' ? Z.tail : m.mood === 'look' ? 0.5 : 0) : m.mood === 'flee' ? -0.7 : m.mood === 'bark' ? Z.tail + 0.2 : 0,
        8,
      ) || 0,
    wag =
      m.mood === 'friend' ? Math.sin(s.t * 14) * 0.6 : m.mood === 'run' ? Math.sin(s.t * 11) * 0.25 : Math.sin(s.t * 1.7) > 0.93 ? Math.sin(s.t * 18) * 0.3 : 0;
  s.flag = flag;
  bendJoint(g, 'tail', flag + sit * 0.9, wag);
  FEET.forEach((f, i) => {
    const fore = f[0] === 'f',
      off = GAITS.walk.sides[i] * walk + GAITS.trot.sides[i] * trot + GAITS.run.sides[i] * run,
      p = (s.ph - off + 2) % 1,
      up = p > stay ? (p - stay) / (1 - stay) : 0,
      swing = p > stay ? lerp(reach, -reach, up * up * (3 - 2 * up)) : lerp(-reach, reach, p / stay),
      lift = p > stay ? Math.sin(up * Math.PI) * mix('bend') * go : 0,
      name = n => f.replace('_', n + '_'),
      // on its side the legs lie loosely
      loose = fall * (i % 2 ? 0.25 : -0.2);
    let a, b, c, d;
    if (fore) {
      a = swing + lift * 0.18;
      b = -lift * 0.75;
      c = lift * 1.25;
      d = lift * 0.5 + Math.max(0, swing) * -0.3;
      // sitting: straight down, though the body leans back. Lying: folded, the forearms ahead on the ground
      a = lerp(a, 0.62, sit);
      a = lerp(a, 0.55, lie);
      b = lerp(b, -1.62, lie);
      c = lerp(c, -0.35, lie);
      d = lerp(d, 0, fold);
    } else {
      a = swing - lift * 0.3;
      b = lift * 0.85;
      c = -lift * 0.75;
      d = lift * 0.45;
      a = lerp(lerp(a, -0.42, sit), -1.0, lie);
      b = lerp(lerp(b, 1.05, sit), 1.25, lie);
      c = lerp(lerp(c, -1.25, sit), -1.72, lie);
      d = lerp(d, 0, fold);
    }
    bendJoint(g, name(''), a + loose);
    bendJoint(g, name('low'), b + (fore ? -loose : loose));
    bendJoint(g, name('foot'), c + (fore ? loose : -loose));
    bendJoint(g, name('toe'), d);
  });
  const B = g.body;
  B.rotation.set(slope + run * beat * 0.05, 0, fall * 1.5 * (m.fall || 1));
  B.position.y = 0;
  // whatever is lowest is on the ground: feet, or the belly, or a flank
  const air = run * (1 - fall);
  let low = 0;
  if (!far && air < 1) {
    g.updateMatrixWorld(true);
    low = Infinity;
    for (const n in g.joints) {
      const j = g.joints[n],
        M = j.o.matrixWorld.elements,
        r = n.includes('toe') ? j.high : (Z.radius[n] || 0.035) * 10 * 1;
      low = Math.min(low, (M[13] - hAt(M[12], M[14])) / k - r);
    }
    B.position.y = -low * (1 - air);
  }
  if (air) B.position.y += air * (Math.max(0, Math.sin(s.ph * 12.566 - 1.9)) * Z.hop * 10 - 0.6);
  return g;
}
// All who are near you on foot and are neither yours nor soldiers
const wildAbout = () =>
  F.wild ? [...[...F.wild.herds.values()].flatMap(h => h.A), ...[...F.wild.dogs.values()].flat(), ...[...F.wild.walkers.values()].flatMap(w => w.A)] : [];
function beastsEnd() {
  for (const k in herd) for (const g of herd[k]) if (g.n !== FX.n) g.visible = false;
}

// ---------- Everyone and everything out there, called from drawField ----------
function drawLiving(dt) {
  const W_ = F.wild,
    L = lead();
  if (!W_ || !L || STAGE || FILM.on || F.range) return;
  for (const h of W_.herds.values()) for (const d of h.A) drawBeast('deer', d, dt, { at: d.mood === 'look' ? h.by || L : null });
  for (const A of W_.dogs.values())
    for (const g of A)
      if (dist(g, L) < 420)
        drawBeast('farmdog', g, dt, { at: g.mood === 'bark' ? g.at || g.last : g.mood === 'friend' || (g.mood === 'sit' && dist(g, L) < 90) ? L : null });
  for (const w of W_.walkers.values()) for (const m of w.A) drawWalker(m, dt);
  if (S.living) for (const S_ of setsNear(L)) for (const m of S_.kids || []) if (!m.in) drawWalker({ __proto__: m, kid: true }, dt, m);
}
// A child is a smaller figure with the head of one. They have a figure of their own, so that nobody else is ever given it
function drawWalker(m, dt, keep = m) {
  const v = keep.v;
  keep.v = v / m.tall; // shorter legs, quicker steps
  const g = putPerson('volunteer', 'none', keep, dt, { ruck: false, who: m.who, kid: m.kid });
  keep.v = v;
  if (!g || g.fell) return;
  if (!m.kid) atWork(g, null, keep, dt); // the figure may have been somebody with a broom a moment ago
  g.scale.multiplyScalar(m.tall);
  if (m.kid && g.bones && g.bones.head) g.bones.head.scale.setScalar(1.22);
}
// The names over a family, and a deer you have shot
function livingMarks(c, L, at) {
  if (!F.wild || STAGE) return;
  for (const w of F.wild.walkers.values()) {
    const b = bandOf(w.id),
      m = w.A.find(q => !q.kid && !q.down);
    if (!b || !m || b.met || b.off || dist(m, L) > 230 || !clearLine(L, m)) continue;
    const q = at(m.x, m.y, 11);
    if (q.ok) halo(c, 'A family on the road', q.x, q.y - 6, '#eef2ea', 12);
  }
  for (const d of F.wild.meat) {
    const q = at(d.x, d.y, 5);
    if (q.ok && dist(d, L) < 500) halo(c, `Deer, ${Math.round(dist(d, L) / 5) * 5} m`, q.x, q.y - 8, '#a5dd9a', 12);
  }
}

// ---------- The map ----------
const agoWords = t => (t < 60 ? 'just now' : t < 90 ? 'an hour ago' : `${Math.round(t / 60)} hours ago`);
function bandMarks({ mark, label, flat }) {
  if (UI.intro) return;
  for (const b of G.known.bands) {
    const bad = b.kind === 'looters',
      q = mark(b, bad ? '#ff9a5c' : '#e8dfc4', bad ? 'dia' : '', bad ? 6 : 4);
    if (q)
      label(
        `${bad ? `${b.n} looters` : 'Family on the road'}, ${agoWords(G.t - b.t)}`,
        q.x,
        q.y + 20,
        bad ? (flat ? '#a2480e' : '#ffc39c') : flat ? '#4a4433' : '#f0ead6',
        12,
      );
  }
}
// The demo: where they all really are
function livingTrue({ mark, label, line, flat }) {
  if (!S.living || !G.living) return;
  for (const b of G.living.bands) {
    const bad = b.kind === 'looters',
      col = bad ? '#ff9a5c' : '#e8dfc4';
    if (b.path.length) line([b, ...b.path], col, 1.5);
    const q = mark(b, col, bad ? 'dia' : '', 6);
    if (q) label(bad ? `${b.n} looters${b.off ? ', leaving' : ''}` : `A family, going to ${PLACE[b.to].name}`, q.x, q.y - 14, flat ? '#5a4a22' : '#ffe9c9', 12);
  }
  if (V.D > 5200) return;
  for (const h of herdsNear({ x: V.tx, y: V.ty }, Math.min(3200, V.D))) {
    const q = mark(h, '#b98d5e', '', 3.5);
    if (q) label(`${h.n} deer`, q.x, q.y + 15, flat ? '#5b3d1c' : '#e2c39c', 11);
  }
}

// ---------- The card: whom you have met, and what now. The clock waits for the answer ----------
const meetBox = document.createElement('section');
meetBox.id = 'meet';
meetBox.setAttribute('role', 'alertdialog');
meetBox.setAttribute('aria-label', 'You have met someone');
meetBox.hidden = true;
$('raid').after(meetBox);
let meetShown = null;
function meetCard() {
  const on = meetAsks() && !UI.title && !raidAsks() && !FILM.on,
    a = on ? G.living.ask : null;
  if (a === meetShown) return;
  meetShown = a;
  meetBox.hidden = !a;
  if (!a) return;
  if (UI.field) freeMouse();
  $('menu').hidden = true;
  const t = askTeam(a),
    b = bandOf(a.id),
    bad = b.kind === 'looters',
    who = a.foot
      ? 'You'
      : t.people
          .map(first)
          .join(', ')
          .replace(/, ([^,]*)$/, ' and $1'),
    does = a.foot || t.people.length > 1 ? 'have' : 'has';
  meetBox.classList.toggle('bad', bad);
  meetBox.innerHTML =
    `<h2>${bad ? 'Looters' : 'A family on the road'}</h2><p>${esc(who)} ${does} met ${
      bad
        ? `${b.n} people with guns and full packs`
        : `${b.n} grown-ups${b.kids ? ` and ${b.kids > 1 ? b.kids + ' children' : 'a child'}` : ''} walking to ${esc(PLACE[b.to].name)}`
    }${a.foot ? '' : `, near ${esc(locName(b))}`}. ${
      bad ? (a.seen ? 'They have seen you.' : 'They have not seen you yet.') : 'They are tired, and they have little with them.'
    }</p>` +
    meetChoices(a)
      .map(([k, name, note]) => `<button data-meet="${k}">${esc(name)}<small>${esc(note)}</small></button>`)
      .join('');
}
meetBox.addEventListener('click', e => {
  e.stopPropagation();
  const b = e.target.closest('[data-meet]');
  if (!b || !meetAsks()) return;
  const foot = G.living.ask.foot,
    w = meetAnswer(b.dataset.meet);
  if (w && UI.field) toast(esc(w), 6000);
  meetCard();
  if (foot && UI.field) holdMouse();
  else if (!UI.speed) setSpeed(1);
  drawLeft(true);
});
