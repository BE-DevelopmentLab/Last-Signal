// The planning table as the Unreal game paints it: a flat list of entries, and what the mouse and the keys do on it. Loaded after raidplan.js.
// Only entries that DrawHUD in LSFight.cpp knows: 't' text, 'l' line, 'b' box, 'c' circle, 'm' the painted map of the valley.
//   planOpen(at), planShut(), planIsOpen()   at: the soldiers to start with, if there are any
//   planHud(W, H)                    the entries. Call it every picture while the screen is open
//   planMouse(what, x, y)            what: 'down', 'move', 'up', 'right', 'wheel' (y is then the step, -1 or 1, at the last place of the mouse)
//   planKey(c)                       true when the key was for this screen
// The clock of the map should stand still while it is open. Nothing is changed here: every change goes through the functions of raidplan.js.
const PH = {
  open: false,
  tab: 'jobs',
  part: null,
  tool: null,
  x: -1,
  y: -1,
  drag: null,
  hits: [],
  cx: 5000,
  cy: 5000,
  span: 9000,
  say: '',
  sayN: 0,
  ask: null,
  call: null,
  share: 'even',
  blame: null,
  cont: null,
};
const PH_C = {
    back: '#10181a',
    panel: '#18231f',
    square: '#22302b',
    line: '#3b4d45',
    on: '#d9a441',
    ok: '#4f8a55',
    no: '#8f3f36',
    text: '#e9e6da',
    dim: '#94a39a',
    warn: '#e0b25a',
    bad: '#d9705f',
    ink: '#2a1d12',
    foe: '#b3261e',
    brown: '#a9713f',
    index: '#8a5226',
  },
  PH_JOB = { assault: '#b8432f', flank: '#7a3f9d', block: '#1f5fa8', over: '#1d7a4c', divert: '#a8741a' },
  PH_MAP = { x: 0, y: 64, w: 1310, h: 1016 }, // where the map lies, on a screen of 1920 by 1080
  PH_LETTER = 'ABCDEFGH';
const phWide = (q, size) => String(q).length * size * 0.53,
  phCut = (q, size, w) => {
    const n = Math.max(1, Math.floor(w / (size * 0.53)));
    return q.length <= n ? q : q.slice(0, Math.max(1, n - 1)).trimEnd() + '…';
  },
  phLines = (q, size, w, most = 9) => {
    const n = Math.max(4, Math.floor(w / (size * 0.53))),
      L = [''];
    for (const k of String(q).split(' ')) {
      if ((L[L.length - 1] + ' ' + k).trim().length > n) L.push('');
      L[L.length - 1] = (L[L.length - 1] + ' ' + k).trim();
    }
    return L.slice(0, most);
  };

function planOpen(at) {
  const pl = G.plan,
    T = pl ? pl.target : at || planTargets()[0];
  Object.assign(PH, {
    open: true,
    tab: 'jobs',
    part: pl && pl.parts[0] ? pl.parts[0].id : null,
    tool: null,
    drag: null,
    say: '',
    sayN: 0,
    ask: null,
    share: 'even',
    blame: null,
  });
  if (T) Object.assign(PH, { cx: T.x, cy: T.y, span: pl ? 4200 : 9000 });
  PH.call = {
    target: T ? { x: T.x, y: T.y } : null,
    who: liveGroups()
      .filter(g => g.told && !g.rep.over && !ledBy(g))
      .slice(0, 2)
      .map(g => g.id),
    host: null,
    at: null,
  };
  const t = G.teams.find(q => leads(q).length && !atRadio(q) && !q.hunt);
  if (t) PH.call.host = t.id;
  return true;
}
const planShut = () => void Object.assign(PH, { open: false, tool: null, drag: null, hits: [] }),
  planIsOpen = () => PH.open;
const phTell = (no, yes = '') => {
  PH.say = no || yes;
  PH.bad = !!no;
  PH.sayN = PH.say ? 300 : 0; // pictures it stays
  return !no;
};
// Map metres to the screen and back
const phU = () => PH.u,
  phScale = () => (PH_MAP.w * PH.u) / PH.span,
  phAt = q => ({
    x: PH.X + (PH_MAP.x + PH_MAP.w / 2) * PH.u + (q.x - PH.cx) * phScale(),
    y: PH.Y + (PH_MAP.y + PH_MAP.h / 2) * PH.u + (q.y - PH.cy) * phScale(),
  }),
  phFrom = (x, y) => ({
    x: PH.cx + (x - PH.X - (PH_MAP.x + PH_MAP.w / 2) * PH.u) / phScale(),
    y: PH.cy + (y - PH.Y - (PH_MAP.y + PH_MAP.h / 2) * PH.u) / phScale(),
  }),
  phOnMap = (x, y) =>
    x >= PH.X + PH_MAP.x * PH.u && x < PH.X + (PH_MAP.x + PH_MAP.w) * PH.u && y >= PH.Y + PH_MAP.y * PH.u && y < PH.Y + (PH_MAP.y + PH_MAP.h) * PH.u;
function phKeep() {
  PH.span = clamp(PH.span, 1200, 12000);
  const a = PH.span / 2,
    b = (PH.span * PH_MAP.h) / PH_MAP.w / 2;
  PH.cx = a * 2 > W ? W / 2 : clamp(PH.cx, a, W - a);
  PH.cy = b * 2 > W ? W / 2 : clamp(PH.cy, b, W - b);
}
// The lines of equal height in view, as pieces in map metres: [x0, y0, x1, y1, thick]. Worked out when the view has changed
function phContours() {
  const step = PH.span > 6500 ? 0 : PH.span > 3500 ? 20 : 10; // metres between two lines. From far off the painted map has its own
  if (!step) return { step, L: [], T: [] };
  const key = [PH.cx | 0, PH.cy | 0, PH.span | 0].join();
  if (PH.cont && PH.cont.key === key) return PH.cont;
  if (PH.drag && PH.cont) return PH.cont; // while it is being moved
  const n = 60,
    m = Math.ceil((n * PH_MAP.h) / PH_MAP.w),
    s = PH.span / n,
    x0 = PH.cx - PH.span / 2,
    y0 = PH.cy - (m * s) / 2,
    H = new Float32Array((n + 1) * (m + 1)),
    L = [],
    T = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) H[j * (n + 1) + i] = hAt(clamp(x0 + i * s, 0, W), clamp(y0 + j * s, 0, W));
  // steep ground: only every second or fifth line, so that they stay lines
  let use = step;
  for (;;) {
    L.length = T.length = 0;
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const a = H[j * (n + 1) + i],
          b = H[j * (n + 1) + i + 1],
          c = H[(j + 1) * (n + 1) + i + 1],
          d = H[(j + 1) * (n + 1) + i],
          lo = Math.min(a, b, c, d),
          hi = Math.max(a, b, c, d);
        for (let v = Math.ceil(lo / use) * use; v < hi; v += use) {
          const Q = [];
          if (a < v !== b < v) Q.push([i + (v - a) / (b - a), j]);
          if (b < v !== c < v) Q.push([i + 1, j + (v - b) / (c - b)]);
          if (d < v !== c < v) Q.push([i + (v - d) / (c - d), j + 1]);
          if (a < v !== d < v) Q.push([i, j + (v - a) / (d - a)]);
          const big = Math.round(v / use) % 5 === 0;
          for (let k = 0; k + 1 < Q.length; k += 2) L.push([x0 + Q[k][0] * s, y0 + Q[k][1] * s, x0 + Q[k + 1][0] * s, y0 + Q[k + 1][1] * s, big ? 1 : 0]);
          if (big && Q.length && i % 15 === 7 && j % 11 === 5) T.push([x0 + Q[0][0] * s, y0 + Q[0][1] * s, v]);
        }
      }
    if (L.length < 2600 || use > 60) break;
    use *= 2;
  }
  return (PH.cont = { key, step: use, L, T });
}

function planHud(W_, H_) {
  const A = [],
    C = PH_C,
    u = (PH.u = Math.min(W_ / 1920, H_ / 1080)),
    X = (PH.X = (W_ - 1920 * u) / 2),
    Y = (PH.Y = (H_ - 1080 * u) / 2),
    pl = G.plan,
    box = (x, y, w, h, c) => A.push(['b', X + x * u, Y + y * u, w * u, h * u, c]),
    frame = (x, y, w, h, c, d = 1.5) => {
      const [a, b, e, f] = [X + x * u, Y + y * u, X + (x + w) * u, Y + (y + h) * u];
      A.push(['l', a, b, e, b, d * u, c], ['l', e, b, e, f, d * u, c], ['l', e, f, a, f, d * u, c], ['l', a, f, a, b, d * u, c]);
    },
    text = (q, x, y, size, c = C.text, w = 0, to = 'left') => A.push(['t', w ? phCut(String(q), size, w) : String(q), X + x * u, Y + y * u, size * u, c, to]),
    hit = (x, y, w, h, q) => PH.hits.push({ x: X + x * u, y: Y + y * u, w: w * u, h: h * u, ...q }),
    over = (x, y, w, h) => PH.x >= X + x * u && PH.x < X + (x + w) * u && PH.y >= Y + y * u && PH.y < Y + (y + h) * u,
    // on: chosen now. Returns how wide it is
    button = (q, x, y, act, on = false, w = phWide(q, 17) + 24, c) => {
      box(x, y, w, 32, on ? c || C.ok : over(x, y, w, 32) ? C.line : C.square);
      frame(x, y, w, 32, on ? C.on : C.line);
      text(q, x + w / 2, y + 6, 17, C.text, w - 10, 'center');
      hit(x, y, w, 32, { act });
      return w + 8;
    },
    // a row of buttons that goes on in the next line. Returns the y after it
    row = (L, x, y, w = 550) => {
      let a = x;
      for (const [q, act, on, c] of L) {
        const v = phWide(q, 17) + 24;
        if (a + v > x + w) {
          a = x;
          y += 38;
        }
        a += button(q, a, y, act, on, v, c);
      }
      return y + 42;
    },
    para = (q, x, y, size, c, w, most) => {
      for (const l of phLines(q, size, w, most)) {
        text(l, x, y, size, c);
        y += size * 1.35;
      }
      return y;
    };
  phKeep();
  PH.hits = [];
  if (PH.part && !(pl && pl.parts.some(a => a.id === PH.part))) PH.part = pl && pl.parts[0] ? pl.parts[0].id : null;
  if (pl && !PH.part && pl.parts[0]) PH.part = pl.parts[0].id;

  // ---- The map ----
  const k = phScale(),
    o = phAt({ x: 0, y: 0 }),
    line = (a, b, w, c) => A.push(['l', a.x, a.y, b.x, b.y, w * u, c]),
    dash = (a, b, w, c, on = 9, off = 7) => {
      const d = Math.hypot(b.x - a.x, b.y - a.y),
        p = (on + off) * u;
      if (d > 6000 * u) return;
      for (let i = 0; i < d; i += p) {
        const f = i / d,
          g = Math.min(1, (i + on * u) / d);
        line({ x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) }, { x: lerp(a.x, b.x, g), y: lerp(a.y, b.y, g) }, w, c);
      }
    },
    ring = (q, r, w, c) => A.push(['c', q.x, q.y, r * u, w * u, c, 1]),
    // words on the map lie on a strip of paper, so that they can be read over the lines
    tag = (q, x, y, size, c) => {
      const w = phWide(q, size) * u + 8 * u;
      A.push(['b', x - w / 2, y, w, size * 1.35 * u, '#f3f0e4']);
      A.push(['t', q, x, y + 1 * u, size * u, c, 'center']);
    },
    mark = (q, c, letter, grab) => {
      const p = phAt(q);
      A.push(['b', p.x - 12 * u, p.y - 12 * u, 24 * u, 24 * u, c]);
      A.push(['t', letter, p.x, p.y - 9 * u, 17 * u, '#ffffff', 'center']);
      if (grab) PH.hits.push({ x: p.x - 15 * u, y: p.y - 15 * u, w: 30 * u, h: 30 * u, grab });
    },
    flag = (q, c, word, grab) => {
      const p = phAt(q);
      line({ x: p.x, y: p.y }, { x: p.x, y: p.y - 26 * u }, 2.5, c);
      A.push(['b', p.x, p.y - 26 * u, 18 * u, 12 * u, c]);
      tag(word, p.x, p.y + 3 * u, 14, C.ink);
      if (grab) PH.hits.push({ x: p.x - 14 * u, y: p.y - 30 * u, w: 36 * u, h: 38 * u, grab });
    };
  A.push(['b', 0, 0, W_, H_, C.back], ['m', o.x, o.y, W * k, W * k]);
  const cont = phContours();
  for (const [a, b, c, d, big] of cont.L) {
    const p = phAt({ x: a, y: b }),
      q = phAt({ x: c, y: d });
    A.push(['l', p.x, p.y, q.x, q.y, (big ? 1.8 : 0.8) * u, big ? C.index : C.brown]);
  }
  for (const [x, y, v] of cont.T) {
    const p = phAt({ x, y });
    tag(String(Math.round(v)), p.x, p.y - 8 * u, 12, C.index);
  }
  for (const q of PLACES) {
    const p = phAt(q);
    if (phOnMap(p.x, p.y) && (PH.span < 7000 || q.kind === 'town')) tag(q.name, p.x, p.y + 6 * u, 14, C.ink);
  }
  hit(PH_MAP.x, PH_MAP.y, PH_MAP.w, PH_MAP.h, { map: true });

  // what is known of the enemy, and how old it is
  const seen = [];
  for (const T of planTargets()) for (const e of planKnown(T)) if (!seen.some(q => q.what === e.what && dist(q, e) < 60)) seen.push(e);
  for (const id in G.known.enemy) {
    const e = G.known.enemy[id];
    if (e && G.t - e.t < PLAN.stale * 2 && !seen.some(q => dist(q, e) < 60)) seen.push({ ...e, what: 'patrol', old: G.t - e.t > PLAN.stale });
  }
  for (const e of seen) {
    const p = phAt(e);
    if (!phOnMap(p.x, p.y)) continue;
    const c = e.old ? '#8a6a62' : C.foe;
    if (e.what === 'patrol') {
      ring(p, 11, 3, c);
      tag(`${e.n} seen ${ago(e.t)}`, p.x, p.y - 32 * u, 13, c);
    } else if (e.what === 'post') {
      // the sign for a post: a square on its corner
      const r = 15 * u;
      for (const [a, b] of [
        [
          [0, -r],
          [r, 0],
        ],
        [
          [r, 0],
          [0, r],
        ],
        [
          [0, r],
          [-r, 0],
        ],
        [
          [-r, 0],
          [0, -r],
        ],
      ])
        line({ x: p.x + a[0], y: p.y + a[1] }, { x: p.x + b[0], y: p.y + b[1] }, 4, c);
    } else if (e.n !== undefined) tag(`${e.n} guards, ${ago(e.t)}`, p.x, p.y - 54 * u, 14, c);
  }
  const call = !pl ? PH.call : null,
    T = pl ? pl.target : call && call.target;
  if (T) {
    ring(phAt(T), 26, 3.5, C.foe);
    ring(phAt(T), 31, 1.5, C.foe);
  }
  if (call && call.at) flag(call.at, C.ink, 'Meeting', { call: 'at' });
  for (const g of liveGroups()) if (g.told && !g.rep.over && (!pl || !partsOf(g.id).length)) mark(g.rep, '#3f4a44', first(g.leader)[0]);
  if (pl) {
    pl.more.forEach((m, i) => {
      ring(phAt(m), 22, 3, C.foe);
      tag(`Then ${i + 2}`, phAt(m).x, phAt(m).y + 26 * u, 14, C.foe);
    });
    pl.parts.forEach((a, i) => {
      if (!a.pos) return;
      const c = PH_JOB[phJob(a)],
        me = a.id === PH.part;
      let p = phAt(startOf(a));
      if (pl.st === 'meeting' || a.st === 'home')
        for (const l of planLegs(a)) {
          for (const q of l.path) {
            const r = phAt(q);
            (l.how === 'drive' ? line : dash)(p, r, me ? 4 : 2.2, c);
            p = r;
          }
          if (l.at === 'car') tag('Leave the car', p.x, p.y + 15 * u, 13, c);
        }
      if (a.fire && ['assault', 'flank', 'over'].includes(a.job)) {
        const q = phAt(a.pos),
          r = Math.max(60 * u, dist(a.pos, pl.target) * 1.3 * k);
        for (const s of [-PLAN.arc, PLAN.arc]) dash(q, { x: q.x + Math.sin(a.fire.a + s) * r, y: q.y - Math.cos(a.fire.a + s) * r }, me ? 2.4 : 1.4, c, 4, 4);
      }
      (a.route || []).forEach((q, j) => {
        const r = phAt(q);
        ring(r, 7, 3, c);
        if (pl.st === 'meeting') PH.hits.push({ x: r.x - 11 * u, y: r.y - 11 * u, w: 22 * u, h: 22 * u, grab: { route: j, id: a.id } });
      });
      mark(a.told && a.rep ? a.rep : a.pos, c, PH_LETTER[i], pl.st === 'meeting' && { pos: a.id });
      if (me) ring(phAt(a.pos), 19, 2.5, C.ink);
    });
    // parts that share a rally point share its flag
    const R_ = [];
    pl.parts.forEach((a, i) => {
      if (!a.rally) return;
      const q = R_.find(r => dist(r.at, a.rally) < 40);
      q ? q.L.push(i) : R_.push({ at: a.rally, L: [i] });
    });
    for (const q of R_) flag(q.at, '#4a3a86', `Rally ${q.L.map(i => PH_LETTER[i]).join(' ')}`, pl.st === 'meeting' && { rally: q.L.map(i => pl.parts[i].id) });
    if (pl.after) flag(pl.after, '#1d5c3a', 'Afterwards', pl.st === 'meeting' && { set: 'after' });
    if (pl.spare) flag(pl.spare, '#5c5c1d', 'If that is no good', pl.st === 'meeting' && { set: 'spare' });
  }
  if (PH.drag && PH.drag.on && PH.drag.h.grab) ring({ x: PH.x, y: PH.y }, 16, 3, C.ink);
  // a measure, and what the lines are
  const full = [100, 200, 500, 1000, 2000].find(m => m * k > 110 * u) || 2000;
  A.push(['b', X + 16 * u, Y + 1030 * u, full * k + 190 * u, 34 * u, '#f3f0e4']);
  line({ x: X + 26 * u, y: Y + 1054 * u }, { x: X + 26 * u + full * k, y: Y + 1054 * u }, 4, C.ink);
  A.push(['t', full >= 1000 ? full / 1000 + ' km' : full + ' m', X + 26 * u, Y + 1033 * u, 14 * u, C.ink, 'left']);
  A.push(['t', `Lines every ${cont.step || 40} m`, X + 40 * u + full * k, Y + 1040 * u, 15 * u, C.ink, 'left']);

  // ---- Round the map ----
  A.push(
    ['b', 0, 0, W_, Y + PH_MAP.y * u, C.back],
    ['b', X + PH_MAP.w * u, 0, W_, H_, C.back],
    ['b', 0, Y + 1080 * u, W_, Y + 2, C.back],
    ['b', 0, 0, X, H_, C.back],
  );
  text(pl ? `Raid on ${pl.name}` : 'Plan a raid', 24, 16, 26, C.text, 700);
  text('Wheel: zoom    Drag: move    Esc: close', PH_MAP.w - 16, 24, 16, C.dim, 0, 'right');
  box(1322, 16, 582, 1048, C.panel);
  const x = 1338;
  let y = 30;
  if (!pl) phCallPage();
  else if (pl.st === 'offer') phOffer();
  else if (pl.st === 'calling') {
    y = para(`${partName({ who: pl.host })} is on the way to ${locName(pl.meet)}, or waits there.`, x, y, 19, C.text, 550);
    for (const a of pl.asked)
      y = para(
        `${first(grpOf(a.id).leader)}, ${grpOf(a.id).name}: ${a.st === 'none' ? 'could not be asked' : a.by === 'runner' ? 'a runner was sent' : 'was asked'}.`,
        x,
        y + 6,
        18,
        C.dim,
        550,
      );
    y = para('The clock has to go on for everyone to get there. You will be told when they are at the table.', x, y + 12, 17, C.dim, 550);
    row([['Drop it', { end: true }]], x, y + 12);
  } else if (pl.st === 'meeting') phMeeting();
  else if (pl.st === 'after') phAfter();
  else phLive();
  if (PH.tool) {
    const w = phWide(PH.tool.say, 19) + 40;
    box(655 - w / 2, 76, w, 36, C.back);
    frame(655 - w / 2, 76, w, 36, C.on, 2);
    text(PH.tool.say, 655, 83, 19, C.on, 0, 'center');
  }
  if (PH.sayN > 0) {
    PH.sayN--;
    const L = phLines(PH.say, 19, 900, 3),
      w = Math.max(...L.map(q => phWide(q, 19))) + 50;
    box(655 - w / 2, 1000 - L.length * 26, w, L.length * 26 + 14, PH.bad ? C.no : C.ok);
    L.forEach((q, i) => text(q, 655, 1006 - (L.length - i) * 26, 19, C.text, 0, 'center'));
  }
  return A;

  // ---- No plan yet: whom to call, and where to ----
  function phCallPage() {
    const c = PH.call,
      L = planTargets(),
      Q = liveGroups().filter(g => g.told && !g.rep.over);
    text('1. Which soldiers?', x, y, 20);
    y = L.length
      ? row(
          L.map(q => [phCut(q.name, 17, 500), { target: q }, !!c.target && dist(q, c.target) < 100]),
          x,
          y + 32,
        )
      : para('We know of no post yet. Have a place watched first.', x, y + 32, 17, C.warn, 550) + 10;
    if (c.target) {
      const n = planGuess(c.target);
      y = para(n === null ? 'Nobody has counted the guards.' : `About ${n} guards, by our last report.`, x, y, 17, n === null ? C.warn : C.dim, 550) + 14;
    }
    text('2. Whose leaders do we call?', x, y, 20);
    y = Q.length
      ? row(
          Q.map(g => [`${first(g.leader)}, ${g.name} (${g.rep.n})`, { who: g.id }, c.who.includes(g.id)]),
          x,
          y + 32,
        ) + 10
      : para('No town has raised a group yet.', x, y + 32, 17, C.warn, 550) + 14;
    text('3. Who of us goes to meet them?', x, y, 20);
    y =
      row(
        G.teams.filter(t => leads(t).length && !atRadio(t)).map(t => [listOf(t.people.map(first)), { host: t.id }, c.host === t.id]),
        x,
        y + 32,
      ) + 10;
    text('4. Where?', x, y, 20);
    const at = c.at || (c.who[0] && groupHome(grpOf(c.who[0])));
    y =
      para(at ? `Near ${locName(at)}. Never at home: nobody in a group knows where we live.` : 'In the town of the first group.', x, y + 32, 17, C.dim, 550) +
      4;
    y = row([['Choose on the map', { tool: { what: 'meet', say: 'Click where to meet' } }]], x, y) + 16;
    button('Call them in', x, y, { call: true }, true, 260);
  }
  // ---- A leader has a plan of their own ----
  function phOffer() {
    const g = grpOf(pl.from);
    y =
      para(
        `${first(g.leader)} of the ${g.name} wants to raid ${pl.name}, and asks us to be the ${PLAN_JOBS[pl.wants][0].toLowerCase()}.`,
        x,
        y,
        20,
        C.text,
        550,
      ) + 8;
    y = para('Going raises their trust in us. If we say no, they may go without us, and they will remember it.', x, y, 17, C.dim, 550) + 14;
    text('Who goes?', x, y, 20);
    y =
      row(
        G.teams.filter(t => leads(t).length && !atRadio(t)).map(t => [listOf(t.people.map(first)), { host: t.id }, PH.call.host === t.id]),
        x,
        y + 32,
      ) + 14;
    row(
      [
        ['Yes, we are coming', { answer: true }, true],
        ['No', { answer: false }],
      ],
      x,
      y,
    );
  }
  // ---- The table ----
  function phMeeting() {
    let a = x;
    for (const [id, q] of [
      ['goal', 'Goal'],
      ['jobs', 'Jobs'],
      ['times', 'Times'],
      ['orders', 'If and then'],
    ])
      a += button(q, a, y, { tab: id }, PH.tab === id, 131);
    y += 52;
    ({ goal: phGoal, jobs: phJobs, times: phTimes, orders: phOrders })[PH.tab]();
    // what the leaders say to it, always in view
    const S_ = pl.said || {};
    y = 1006 - pl.here.length * 66;
    for (const id of pl.here) {
      const g = grpOf(id),
        q = S_[id];
      box(x, y, 550, 60, C.back);
      box(x, y, 6, 60, !q ? C.line : q.v === 'yes' ? C.ok : q.v === 'change' ? C.on : C.no);
      text(`${first(g.leader)}, ${g.name}`, x + 18, y + 5, 15, C.dim, 520);
      phLines(q ? q.text : partsOf(id).length ? 'Has not said anything to this yet.' : 'Has no job.', 16, 520, 2).forEach((l, i) =>
        text(l, x + 18, y + 22 + i * 18, 16, q ? C.text : C.dim),
      );
      y += 66;
    }
    button('What do you say?', x, 1016, { ask: true }, false, 176);
    button('Shake hands on it', x + 184, 1016, { agree: true }, true, 190);
    button('Drop it', x + 382, 1016, { end: true }, false, 168);
  }
  function phGoal() {
    text('What is it for?', x, y, 20);
    y += 32;
    for (const id in PLAN_GOALS) {
      if (id === 'gen' && !G.known.posts.some(p => dist(p, pl.target) < 500)) continue;
      const on = pl.goal === id;
      box(x, y, 550, 50, on ? '#2c4a35' : over(x, y, 550, 50) ? C.line : C.square);
      frame(x, y, 550, 50, on ? C.on : C.line);
      text(PLAN_GOALS[id][0], x + 14, y + 6, 18);
      text(PLAN_GOALS[id][1], x + 14, y + 28, 15, C.dim);
      hit(x, y, 550, 50, { act: { set: { do: 'goal', v: id } } });
      y += 58;
    }
    y += 8;
    text('What we know', x, y, 20);
    y += 30;
    const K = planKnown(pl.target)
      .filter(e => e.what !== 'post')
      .slice(0, 3);
    if (!K.length) y = para('Only that there is a post. Nobody has counted the guards.', x, y, 17, C.warn, 550) + 6;
    for (const e of K) y = para(`${ago(e.t)}${e.grade ? ', graded ' + e.grade : ''}: ${e.text}`, x, y, 16, e.old ? C.warn : C.text, 550, 2) + 5;
    y += 8;
    text('How much do we tell them?', x, y, 20);
    y = row(
      [
        ['All of it', { set: { do: 'tell', v: 'all' } }, pl.tell === 'all'],
        ['Only their part', { set: { do: 'tell', v: 'part' } }, pl.tell === 'part'],
      ],
      x,
      y + 32,
    );
    y =
      para(
        pl.tell === 'all'
          ? 'They work together better. Anyone taken alive can give all of it away.'
          : 'Little to give away. If it goes wrong, they will not know what the others do.',
        x,
        y,
        16,
        C.dim,
        550,
      ) + 10;
    text('And after that?', x, y, 20);
    y = row(
      [
        ...pl.more.map((m, i) => [`${i + 2}. ${phCut(locName(m), 17, 200)}  ×`, { set: { do: 'more', off: i } }, true]),
        ['Add an objective', { tool: { what: 'more', say: 'Click other soldiers we know of' } }],
      ],
      x,
      y + 32,
    );
  }
  function phJobs() {
    pl.parts.forEach((a, i) => {
      const on = a.id === PH.part,
        w = planTimes(a);
      box(x, y, 550, 46, on ? '#2f4039' : over(x, y, 550, 46) ? C.line : C.square);
      if (on) frame(x, y, 550, 46, C.on);
      box(x + 8, y + 10, 26, 26, PH_JOB[phJob(a)]);
      text(PH_LETTER[i], x + 21, y + 13, 18, '#ffffff', 0, 'center');
      text(`${partName(a)}, ${partPeople(a).length}`, x + 44, y + 5, 17, C.text, 330);
      text(PLAN_JOBS[phJob(a)][0], x + 44, y + 25, 15, C.dim, 330);
      text(w && !w.late ? PLAN_BY[a.by] : w ? 'Too late' : '', x + 538, y + 14, 16, w && w.late ? C.bad : C.dim, 0, 'right');
      hit(x, y, 550, 46, { act: { part: a.id } });
      y += 51;
    });
    y = row(
      [
        ...pl.here.map(id => [
          partsOf(id).length ? `Split the ${grpOf(id).name}` : `Add the ${grpOf(id).name}`,
          { set: { do: 'add', who: id, job: partsOf(id).length ? 'over' : 'assault' } },
        ]),
        ...G.teams
          .filter(t => leads(t).length && !atRadio(t) && !partsOf(t.id).length)
          .map(t => [`+ ${listOf(t.people.map(first))}`, { set: { do: 'add', who: t.id, job: 'over' } }]),
      ],
      x,
      y + 4,
    );
    const a = pl.parts.find(q => q.id === PH.part);
    if (!a) return;
    const set = q => ({ set: { do: 'part', id: a.id, ...q } }),
      tool = (what, say) => ({ tool: { what, id: a.id, say } });
    box(x, y, 550, 2, C.line);
    y += 12;
    text(`${PH_LETTER[pl.parts.indexOf(a)]}: ${PLAN_JOBS[phJob(a)][1]}`, x, y, 17, C.text, 550);
    y = row(
      Object.keys(PLAN_JOBS).map(j => [
        { assault: 'Assault', block: 'Block', flank: 'Sweep and flank', over: 'Overwatch', divert: 'Diversion' }[j],
        set({ job: j }),
        a.job === j,
        PH_JOB[j],
      ]),
      x,
      y + 28,
    );
    y = row(
      Object.keys(PLAN_BY).map(b => [PLAN_BY[b], set({ by: b }), a.by === b]),
      x,
      y,
    );
    y = row(
      [
        ['Their place', tool('pos', 'Click where they wait for the word')],
        ['Rally point', tool('rally', 'Click where they gather on the way')],
        ['Draw the route', tool('route', 'Click along the way. Right click when done')],
        ['Clear route', set({ route: [] })],
      ],
      x,
      y,
    );
    if (a.job === 'block') {
      y = row(
        Object.keys(BLOCK_BY).map(k => [BLOCK_BY[k][0], set({ stop: k }), (a.stop || 'fire') === k, C.ok]),
        x,
        y,
      );
      if (y < 850 - pl.here.length * 66) y = para(blockWords(a), x, y, 15, C.dim, 550, 2) + 6;
    }
    const B = [];
    if (['assault', 'flank', 'over'].includes(a.job))
      B.push([a.fire ? 'Turn area of fire' : 'Mark area of fire', a.fire ? tool('fire', 'Click the way they may shoot') : set({ fire: true }), !!a.fire]);
    const b = !isTeam(a.who) && pl.parts.find(q => q !== a && q.who === a.who);
    if (b) B.push([`One to ${PH_LETTER[pl.parts.indexOf(b)]}`, set({ move: b.id })]);
    if (!isTeam(a.who) && carsOf(grpOf(a.who).town) < 1) B.push(['Have them find a car', { findcar: a.who }]);
    B.push(['Take the job away', set({ off: true })]);
    y = row(B, x, y);
    const X_ = planCross().find(q => q.includes(a));
    if (X_ && y < 880 - pl.here.length * 66)
      para(`${PH_LETTER[pl.parts.indexOf(X_[1])]} stands in the area of fire of ${PH_LETTER[pl.parts.indexOf(X_[0])]}.`, x, y, 17, C.bad, 550);
  }
  function phTimes() {
    const at = v => ({ set: { do: 'at', v: pl.at + v } });
    text('The assault', x, y, 20);
    text(
      `${clock(pl.at)}${day(pl.at) === day() ? ' today' : day(pl.at) === day() + 1 ? ' tomorrow' : ` in ${day(pl.at) - day()} days`}`,
      x + 550,
      y - 4,
      28,
      isNight(pl.at) ? C.text : C.warn,
      0,
      'right',
    );
    y = row(
      [
        ['− 1 day', at(-1440)],
        ['− 1 h', at(-60)],
        ['− 10 min', at(-10)],
        ['+ 10 min', at(10)],
        ['+ 1 h', at(60)],
        ['+ 1 day', at(1440)],
      ],
      x,
      y + 38,
    );
    y =
      para(
        `${isNight(pl.at) ? 'After dark' : 'In daylight: the guards see more, and some leaders will not come'}. Now it is ${clock()}.`,
        x,
        y,
        16,
        C.dim,
        550,
      ) + 8;
    text('Leave home', x + 230, y, 15, C.dim);
    text('Step off', x + 350, y, 15, C.dim);
    text('In place', x + 460, y, 15, C.dim);
    y += 22;
    pl.parts.forEach((a, i) => {
      const w = planTimes(a);
      box(x, y + 1, 22, 22, PH_JOB[phJob(a)]);
      text(PH_LETTER[i], x + 11, y + 3, 15, '#ffffff', 0, 'center');
      text(partName(a), x + 30, y + 3, 16, C.text, 190);
      if (w) {
        text(clock(w.home), x + 230, y + 2, 18, w.late ? C.bad : C.text);
        text(clock(w.off), x + 350, y + 2, 18);
        text(clock(w.place), x + 460, y + 2, 18);
      }
      y += 28;
      if (w && w.late) y = para('Cannot be there in time.', x + 30, y, 15, C.bad, 500);
    });
    const a = pl.parts.find(q => q.id === PH.part);
    if (a)
      y = row(
        [
          [`${PH_LETTER[pl.parts.indexOf(a)]} 15 min earlier`, { set: { do: 'part', id: a.id, early: a.early + 15 } }],
          ['15 min later', { set: { do: 'part', id: a.id, early: a.early - 15 } }],
        ],
        x,
        y + 6,
      );
    text('Practice first', x, y + 6, 18);
    text(pl.drill ? `${pl.drill} hours` : 'none', x + 300, y + 6, 18, C.text, 0, 'right');
    button('−', x + 320, y, { set: { do: 'drill', v: pl.drill - 1 } }, false, 44);
    button('+', x + 370, y, { set: { do: 'drill', v: pl.drill + 1 } }, false, 44);
    y += 44;
    text('Code words. Click one to change it', x, y, 18);
    y = row(
      [
        ['go', 'Start'],
        ['off', 'Call it off'],
        ['back', 'Fall back'],
      ].map(([w, q]) => [`${q}: ${pl.words[w]}`, { word: w }]),
      x,
      y + 28,
    );
    text('A last look before the hour', x, y, 18);
    y = row(
      [
        ['Nobody', { set: { do: 'look', v: null } }, !pl.look],
        ...pl.parts
          .map((q, i) => [`${PH_LETTER[i]} ${phCut(partName(q), 17, 150)}`, { set: { do: 'look', v: q.who } }, pl.look === q.who])
          .filter((q, i) => pl.parts.findIndex(o => o.who === pl.parts[i].who) === i),
      ],
      x,
      y + 28,
    );
  }
  function phOrders() {
    y = para('Two for each at most. A leader told only their part, or one who does as they please, may not keep to them.', x, y, 16, C.dim, 550) + 8;
    row(
      pl.parts.map((q, i) => [`${PH_LETTER[i]} ${phCut(PLAN_JOBS[q.job][0], 17, 130)}`, { part: q.id }, q.id === PH.part, PH_JOB[phJob(q)]]),
      x,
      y,
    );
    y += 42 * Math.ceil(pl.parts.length / 3) + 8;
    const a = pl.parts.find(q => q.id === PH.part);
    if (!a) return;
    for (const c in PLAN_IF) {
      const now = a.ifs.find(q => q.if === c);
      text(`If: ${PLAN_IF[c].toLowerCase()}`, x, y, 19);
      y =
        row(
          [
            ['No order', { set: { do: 'part', id: a.id, if: c, then: null } }, !now],
            ...Object.keys(PLAN_DO)
              .filter(d => d !== 'join' || (a.job === 'block' && c === 'trucks'))
              .map(d => [PLAN_DO[d], { set: { do: 'part', id: a.id, if: c, then: d } }, !!now && now.then === d]),
          ],
          x,
          y + 30,
        ) + 6;
    }
    text('Where to when it is over', x, y, 19);
    y = row(
      [
        ['Rally point', { tool: { what: 'after', say: 'Click where everyone goes afterwards' } }],
        ['The second one', { tool: { what: 'spare', say: 'Click where to go if soldiers are at the first' } }],
      ],
      x,
      y + 30,
    );
  }
  // ---- Agreed, or under way: only what we have heard ----
  function phLive() {
    text(`Assault at ${clock(pl.at)}`, x, y, 24);
    text(`Now ${clock()}`, x + 550, y + 4, 19, C.dim, 0, 'right');
    y += 44;
    pl.parts.forEach((a, i) => {
      box(x, y, 550, 50, C.square);
      box(x + 8, y + 12, 26, 26, PH_JOB[phJob(a)]);
      text(PH_LETTER[i], x + 21, y + 15, 18, '#ffffff', 0, 'center');
      text(partName(a), x + 44, y + 6, 17, C.text, 330);
      text(PLAN_JOBS[phJob(a)][0], x + 44, y + 27, 15, C.dim, 330);
      const s =
        pl.st === 'run'
          ? a.told
            ? 'In the fight'
            : 'Not heard from'
          : a.told
            ? `Ready, ${clock(a.told)}`
            : G.t < a.home
              ? `Leaves ${clock(a.home)}`
              : G.t < a.place
                ? 'On the way'
                : 'Not heard from';
      text(s, x + 538, y + 16, 17, a.told ? '#8fd19a' : s === 'Not heard from' ? C.warn : C.dim, 0, 'right');
      y += 56;
    });
    y += 10;
    text(pl.word ? `The word was ${pl.words[pl.word.w]}, at ${clock(pl.word.t)}` : 'The word', x, y, 20);
    y += 36;
    for (const [w, q, c] of [
      ['go', 'Start', C.ok],
      ['off', 'Call it off', C.square],
      ['back', 'Fall back', C.no],
    ]) {
      if ((w === 'go' && pl.st === 'run') || (w === 'off' && pl.st === 'run')) continue;
      box(x, y, 550, 54, over(x, y, 550, 54) ? C.line : c);
      frame(x, y, 550, 54, C.line);
      text(pl.words[w], x + 18, y + 12, 24);
      text(q, x + 532, y + 16, 19, C.text, 0, 'right');
      hit(x, y, 550, 54, { act: { word_: w } });
      y += 62;
    }
    para('Everyone waits for the word. Whoever hears nothing has to decide alone, and not every leader waits.', x, y + 6, 16, C.dim, 550);
  }
  // ---- Afterwards ----
  function phAfter() {
    const s = pl.sum;
    text(s.win ? 'It worked' : 'It did not work', x, y, 26, s.win ? '#8fd19a' : C.bad);
    y =
      para(
        `${s.down} soldiers down. ${s.lost ? `${s.lost} of ours are missing.` : 'Nobody is missing.'}${s.missing.length ? ` Nobody came back from: ${listOf(s.missing)}.` : ''}`,
        x,
        y + 40,
        18,
        C.text,
        550,
      ) + 12;
    for (const q of pl.tale.slice(0, 5)) {
      text(q.about ? `${q.name}, who watched` : q.name, x, y, 16, q.about ? C.on : C.dim);
      y = para(q.text, x, y + 21, 18, C.text, 550, 3) + 10;
    }
    if (pl.pile) {
      text(`To share: ${loadWords(pl.pile)}`, x, y, 19, C.text, 550);
      y =
        row(
          [
            ['We take it', { share: 'us' }, PH.share === 'us'],
            ['Half each', { share: 'even' }, PH.share === 'even'],
            ['All of it is theirs', { share: 'them' }, PH.share === 'them'],
          ],
          x,
          y + 32,
        ) + 8;
    }
    text('Whose fault was what went wrong?', x, y, 19);
    y =
      row(
        [
          ['Nobody’s', { blame: null }, PH.blame === null],
          ['Mine', { blame: 'me' }, PH.blame === 'me'],
          ...planGroups().map(g => [first(g.leader), { blame: g.id }, PH.blame === g.id]),
        ],
        x,
        y + 32,
      ) + 6;
    y = para('Blame someone who did not earn it, and the others will remember that as well.', x, y, 16, C.dim, 550) + 14;
    button('Go home', x, y, { over: true }, true, 200);
  }
}

// ---------- The mouse and the keys ----------
const phHit = (x, y) => {
  for (let i = PH.hits.length - 1; i >= 0; i--) {
    const h = PH.hits[i];
    if (x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h && (!h.grab || phOnMap(x, y))) return h;
  }
  return null;
};
const phJob = a => a.was || a.job; // what was agreed, not what they made of it
const phSet = q => phTell(planSet(q));
function phAct(a) {
  const c = PH.call,
    pl = G.plan;
  if (a.tab) PH.tab = a.tab;
  else if (a.part) PH.part = a.part;
  else if (a.tool) PH.tool = PH.tool && PH.tool.what === a.tool.what ? null : { ...a.tool, pts: [] };
  else if (a.set) {
    const n = pl.parts.length;
    if (phSet(a.set) && pl.parts.length > n) PH.part = pl.parts[pl.parts.length - 1].id;
  } else if (a.target) Object.assign(PH, { call: { ...c, target: at2(a.target) }, cx: a.target.x, cy: a.target.y, span: 5000 });
  else if (a.who) c.who = c.who.includes(a.who) ? c.who.filter(i => i !== a.who) : [...c.who, a.who];
  else if (a.host) c.host = a.host;
  else if (a.call) {
    if (!c.target) return phTell('Choose the soldiers first.');
    const r = planCall(c.target, c.who, { host: c.host, at: c.at });
    phTell(r.ok ? null : r.why, r.say);
  } else if ('answer' in a) {
    const r = planAnswer(a.answer, c.host);
    phTell(r.ok ? null : r.why, a.answer ? 'We are on our way.' : 'We told them no.');
  } else if (a.ask) planAsk();
  else if (a.agree) {
    const r = planAgree();
    phTell(r.ok ? null : r.why, 'Agreed.');
  } else if (a.end) {
    planEnd('dropped');
    planShut();
  } else if (a.word) {
    const used = Object.values(pl.words),
      i = PLAN_WORDS.indexOf(pl.words[a.word]);
    for (let j = 1; j < PLAN_WORDS.length; j++) {
      const w = PLAN_WORDS[(i + j) % PLAN_WORDS.length];
      if (!used.includes(w)) return void phSet({ do: 'word', k: a.word, v: w });
    }
  } else if (a.word_) {
    const r = planWord(a.word_);
    phTell(r.ok ? null : r.why, `${pl.words[a.word_]} is out.`);
  } else if (a.findcar) {
    const r = groupOrder(grpOf(a.findcar), 'findcar', groupHome(grpOf(a.findcar)), {});
    phTell(r.ok ? null : r.why, 'They will look for one. It can take most of a day.');
  } else if (a.share) PH.share = a.share;
  else if ('blame' in a) PH.blame = a.blame;
  else if (a.over) {
    planShare(PH.share, PH.blame);
    planShut();
  }
}
// A place was clicked on the map while something was to be put there
function phPlace(q) {
  const T = PH.tool;
  if (T.what === 'meet') {
    if (dist(q, G.camp) < 600) return void phTell('Too close to home.');
    PH.call.at = at2(q);
  } else if (T.what === 'route') {
    T.pts.push(at2(q));
    phSet({ do: 'part', id: T.id, route: T.pts });
    if (T.pts.length < 8) return; // until a right click
  } else if (T.what === 'after' || T.what === 'spare') phSet({ do: T.what, ...at2(q) });
  else if (T.what === 'more') phSet({ do: 'more', ...at2(q) });
  else phSet({ do: 'part', id: T.id, [T.what]: at2(q) });
  PH.tool = null;
}
function phGrab(g, q) {
  if (!inMap(q)) return;
  q = at2(q);
  if (g.call) dist(q, G.camp) >= 600 && (PH.call.at = q);
  else if (g.pos) planSet({ do: 'part', id: g.pos, pos: q });
  else if (g.rally) for (const id of g.rally) planSet({ do: 'part', id, rally: q });
  else if (g.set) planSet({ do: g.set, ...q });
  else if (g.id) {
    const a = G.plan.parts.find(o => o.id === g.id),
      L = a.route.slice();
    L[g.route] = q;
    planSet({ do: 'part', id: g.id, route: L });
  }
}
function planMouse(what, x, y) {
  if (!PH.open || PH.u === undefined) return;
  if (what === 'wheel') {
    if (!phOnMap(PH.x, PH.y)) return;
    // what lies under the mouse stays there
    const q = phFrom(PH.x, PH.y);
    PH.span = clamp(PH.span * (y > 0 ? 1.25 : 0.8), 1200, 12000);
    const r = phFrom(PH.x, PH.y);
    PH.cx += q.x - r.x;
    PH.cy += q.y - r.y;
    return void phKeep();
  }
  PH.x = x;
  PH.y = y;
  if (what === 'right') return void (PH.tool = null);
  if (what === 'down') {
    const h = phHit(x, y);
    if (h) PH.drag = { h, x, y, cx: PH.cx, cy: PH.cy, on: false };
  } else if (what === 'move' && PH.drag) {
    const d = PH.drag;
    if (!d.on && Math.hypot(x - d.x, y - d.y) > 6) d.on = true;
    if (d.on && d.h.map) {
      PH.cx = d.cx - (x - d.x) / phScale();
      PH.cy = d.cy - (y - d.y) / phScale();
      phKeep();
    } else if (d.on && d.h.grab) d.to = phFrom(x, y);
  } else if (what === 'up' && PH.drag) {
    const d = PH.drag;
    PH.drag = null;
    if (d.on) return void (d.h.grab && phOnMap(x, y) && phGrab(d.h.grab, phFrom(x, y)));
    if (d.h.act) phAct(d.h.act);
    else if (PH.tool && phOnMap(x, y)) phPlace(phFrom(x, y));
    else if (d.h.grab && d.h.grab.pos) PH.part = d.h.grab.pos;
    else if (d.h.map && !G.plan) {
      const q = planTargets().find(o => dist(o, phFrom(x, y)) < PH.span * 0.03);
      if (q) PH.call.target = at2(q);
    }
  }
}
function planKey(c) {
  if (!PH.open) return false;
  if (c === 'escape') PH.tool ? (PH.tool = null) : planShut();
  else if (G.plan && G.plan.st === 'meeting' && c >= '1' && c <= '8') G.plan.parts[c - 1] && (PH.part = G.plan.parts[c - 1].id);
  else return false;
  return true;
}
