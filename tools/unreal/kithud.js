// The Kit screen as the Unreal game paints it: a flat list of entries, and what the mouse and the keys do on it. Loaded after kitlink.js.
// Entries are the ones DrawHUD in LSFight.cpp knows ('t' text, 'l' line, 'b' box), and one new kind, a picture:
//   ['i', name, x, y, w, h, turned]   name is a file in the item pictures; turned: a quarter turn, w and h are the squares it takes on the screen
//   kitOpen(who), kitShut(), kitIsOpen()
//   kitHud(W, H)                      the entries. Call it every picture while the screen is open
//   kitMouse(what, x, y)              what: 'down', 'move', 'up', 'right', 'wheel' (y is then the step, -1 or 1)
//   kitKey(c)                         true when the key was for this screen
// Nothing is changed here: every change goes through kitDo.
// KH.bench: { may(who), open(who) }, set by the game, for the screen where a rifle's parts are changed. It opens from the weapon slot
const KH = {
  bench: null,
  who: null,
  pick: null,
  slot: null,
  drag: null,
  body: null,
  x: -1,
  y: -1,
  roll: 0,
  most: 0,
  hits: [],
  s: null,
  old: 99,
  say: '',
  sayN: 0,
  u: 1,
};
const KH_COLOR = {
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
  thing: '#2f4039',
  air: '#2b3f4d',
  med: '#4d3030',
  ammo: '#4a4128',
  food: '#3a4526',
  gun: '#39393f',
};
const khKind = k =>
    k === 'food'
      ? 'food'
      : k === 'meds' || k === 'aidbag'
        ? 'med'
        : ['batt', 'carbatt', 'rep', 'decoy', 'ham', 'frs', 'scanner', 'found', 'foundf'].includes(k)
          ? 'air'
          : ['mags', 'ammo', 'arrows', ...KL_BAG].includes(k)
            ? 'ammo'
            : WEAPONS[k]
              ? 'gun'
              : 'thing',
  // the letters are about this wide, so that long words are cut before they run over something
  khWide = (text, size) => String(text).length * size * 0.53,
  khCut = (text, size, w) => {
    const n = Math.max(1, Math.floor(w / (size * 0.53)));
    return text.length <= n ? text : text.slice(0, Math.max(1, n - 1)).trimEnd() + '…';
  },
  khLines = (text, size, w, most) => {
    const n = Math.max(4, Math.floor(w / (size * 0.53))),
      L = [''];
    for (const q of String(text).split(' ')) {
      if ((L[L.length - 1] + ' ' + q).trim().length > n) L.push('');
      L[L.length - 1] = (L[L.length - 1] + ' ' + q).trim();
    }
    if (L.length > most) {
      L.length = most;
      L[most - 1] = khCut(L[most - 1] + ' …………', size, w);
    }
    return L;
  };

function kitOpen(who) {
  if (!kitState(who)) return false;
  Object.assign(KH, { who, pick: null, slot: null, drag: null, body: null, roll: 0, s: null, say: '', sayN: 0 });
  return true;
}
function kitShut() {
  if (KH.who && KH.s && KH.s.body) kitDo(KH.who, { do: 'shut' });
  Object.assign(KH, { who: null, s: null, drag: null, hits: [] });
}
const kitIsOpen = () => !!KH.who;
const khDo = a => {
  KH.say = kitDo(KH.who, a);
  KH.sayN = KH.say ? 240 : 0; // pictures it stays
  KH.s = null;
  return !KH.say;
};
// The state is asked for again after everything done here, and a few times a second for what happens by itself
function khState() {
  if (!KH.s || ++KH.old > 20) {
    KH.s = kitState(KH.who);
    KH.old = 0;
  }
  return KH.s;
}

function kitHud(W, H) {
  const s = khState(),
    A = [];
  KH.hits = [];
  if (!s) {
    kitShut();
    return A;
  }
  const C = KH_COLOR,
    u = Math.min(W / 1920, H / 1080),
    X = (W - 1920 * u) / 2, // wide screens: in the middle
    Y = (H - 1080 * u) / 2,
    // in units of a 1920 by 1080 screen from here on
    box = (x, y, w, h, c) => A.push(['b', X + x * u, Y + y * u, w * u, h * u, c]),
    frame = (x, y, w, h, c, d = 1.5) => {
      const [a, b, e, f] = [X + x * u, Y + y * u, X + (x + w) * u, Y + (y + h) * u];
      A.push(['l', a, b, e, b, d * u, c], ['l', e, b, e, f, d * u, c], ['l', e, f, a, f, d * u, c], ['l', a, f, a, b, d * u, c]);
    },
    text = (q, x, y, size, c = C.text, w = 0, to = 'left') => A.push(['t', w ? khCut(String(q), size, w) : String(q), X + x * u, Y + y * u, size * u, c, to]),
    pic = (name, x, y, w, h, r = 0) => A.push(['i', name, X + x * u, Y + y * u, w * u, h * u, r ? 1 : 0]),
    hit = (x, y, w, h, q) => KH.hits.push({ x: X + x * u, y: Y + y * u, w: w * u, h: h * u, ...q }),
    // a picture inside a frame of another shape, in the middle and as large as it goes
    picIn = (name, x, y, w, h, a, b) => {
      const k = Math.min(w / a, h / b);
      pic(name, x + (w - a * k) / 2, y + (h - b * k) / 2, a * k, b * k);
    },
    over = (x, y, w, h) => KH.x >= X + x * u && KH.x < X + (x + w) * u && KH.y >= Y + y * u && KH.y < Y + (y + h) * u,
    button = (q, x, y, act) => {
      const w = khWide(q, 17) + 26;
      box(x, y, w, 32, over(x, y, w, 32) ? C.line : C.square);
      frame(x, y, w, 32, C.line);
      text(q, x + 13, y + 6, 17);
      hit(x, y, w, 32, { act });
      return w + 8;
    },
    d = KH.drag && KH.drag.on ? KH.drag : null;
  KH.u = u;
  A.push(['b', 0, 0, W, H, C.back]);

  // ---- Names along the top ----
  let x = 60;
  s.people.forEach((p, i) => {
    const w = khWide(p.name, 22) + 54,
      on = p.id === s.who;
    box(x, 28, w, 44, on ? C.thing : C.panel);
    if (on || (d && d.to && d.to.whom === p.id)) frame(x, 28, w, 44, C.on, 2);
    text(i + 1, x + 12, 40, 16, C.dim);
    text(p.name, x + 32, 37, 22, on ? C.text : C.dim);
    hit(x, 28, w, 44, { person: p.id });
    x += w + 10;
  });
  text('Esc: close    R: turn    Drag things, or click one', 1860, 40, 17, C.dim, 0, 'right');

  // ---- What they wear ----
  box(60, 92, 520, 940, C.panel);
  text(s.name, 80, 106, 24, C.text, 480);
  s.slots.forEach((q, i) => {
    const a = 80 + (i % 2) * 242,
      b = 146 + Math.floor(i / 2) * 128,
      open = KH.slot === q.slot,
      land = d && d.to && d.to.slot === q.slot;
    box(a, b, 234, 120, over(a, b, 234, 120) && q.options.length ? C.square : C.back);
    frame(a, b, 234, 120, land ? C.ok : open ? C.on : C.line, land || open ? 3 : 1.5);
    text(q.title, a + 10, b + 7, 15, C.dim);
    if (q.options.some(o => o.k)) text('+', a + 214, b + 4, 20, C.on);
    if (q.now.k) {
      const [w, h] = sizeOf(q.now.k);
      picIn(q.now.k, a + 12, b + 28, 210, 58, w || 2, h || 2);
    }
    text(q.now.name, a + 10, b + 94, 16, q.now.k ? C.text : C.dim, 216);
    hit(a, b, 234, 120, { slot: q.slot });
    if (q.slot === 'gun' && KH.bench && KH.bench.may(s.who)) {
      box(a + 150, b + 88, 76, 26, over(a + 150, b + 88, 76, 26) ? C.line : C.square);
      text('Parts', a + 188, b + 93, 15, C.on, 0, 'center');
      hit(a + 150, b + 88, 76, 26, { bench: true });
    }
  });
  let y = 800;
  if (s.known) {
    if (s.mag) text(`${s.ammo} ${s.mag.unit} in all, ${s.sight}`, 80, y, 17, C.text, 480);
    if (s.armor) text(`Armor ${s.armor}%`, 560, y, 17, C.text, 0, 'right');
    if (s.can) {
      const q = `Suppressor: ${s.can.on ? 'on' : s.can.may ? 'off' : 'none to take'}`;
      if (s.can.may) button(q, 80, y + 28, { do: 'can', on: !s.can.on });
      else text(q, 80, y + 34, 17, C.dim);
    }
    const heavy = s.slower > 15 ? C.bad : s.slower ? C.warn : C.ok;
    text(`${s.lb} pounds`, 80, 912, 24);
    text(
      s.rides ? 'The truck carries it' : s.slower ? `${s.people.length > 1 ? 'The group walks' : 'Walks'} ${s.slower}% slower` : 'Walks at full pace',
      560,
      916,
      18,
      heavy,
      0,
      'right',
    );
    box(80, 950, 480, 10, C.back);
    box(80, 950, Math.max(6, 480 * Math.min(1, s.lb / 80)), 10, heavy);
    if (s.out.length)
      khLines('Does not fit: ' + s.out.map(q => `${q.n} ${q.name}`).join(', '), 16, 480, 2).forEach((q, i) => text(q, 80, 976 + i * 22, 16, C.bad));
    else if (s.truck.length) text('In the truck: ' + s.truck.map(q => `${q.n} ${q.name}`).join(', '), 80, 976, 16, C.dim, 480);
  } else khLines(s.say, 18, 480, 4).forEach((q, i) => text(q, 80, y + i * 26, 18, C.dim));

  // ---- Their squares ----
  box(600, 92, 600, 940, C.panel);
  // squares as large as all their grids leave room for: the small ones side by side, then the pack
  const small = s.grids.filter(g => g.at !== 'pack'),
    big = s.grids.filter(g => g.at === 'pack'),
    fitsAt = n => {
      let a = 0,
        rows = 0,
        high = 0;
      for (const g of small) {
        if (a && a + g.w * n > 560) {
          rows += high;
          a = high = 0;
        }
        high = Math.max(high, g.h * n + 38);
        a += Math.max(g.w * n, 150) + 24;
      }
      return big.every(g => g.w * n <= 560) && 120 + rows + high + big.reduce((m, g) => m + g.h * n + 38, 0) <= 915;
    },
    sq = [58, 54, 50, 46, 42, 38, 34, 30, 26].find(fitsAt) || 24,
    thing = (q, a, b, n, more) => {
      const w = q.w * n,
        h = q.h * n;
      box(a + 1.5, b + 1.5, w - 3, h - 3, C[khKind(q.as || q.k)]);
      pic(q.pic, a + 3, b + 3, w - 6, h - 6, q.r);
      if (more.on) frame(a + 1, b + 1, w - 2, h - 2, C.on, 3);
      hit(a, b, w, h, more.hit);
    },
    grid = (g, things, a, b, n, kind) => {
      const L = things.filter(q => q.at === g.at);
      text(g.name, a, b, 16);
      text(`${L.reduce((m, q) => m + q.w * q.h, 0)} of ${g.w * g.h}`, a + g.w * n, b, 14, C.dim, 0, 'right');
      b += 24;
      box(a, b, g.w * n, g.h * n, C.square);
      for (let i = 0; i <= g.w; i++) A.push(['l', X + (a + i * n) * u, Y + b * u, X + (a + i * n) * u, Y + (b + g.h * n) * u, u, C.line]);
      for (let i = 0; i <= g.h; i++) A.push(['l', X + a * u, Y + (b + i * n) * u, X + (a + g.w * n) * u, Y + (b + i * n) * u, u, C.line]);
      hit(a, b, g.w * n, g.h * n, { grid: g, n: n * u });
      if (kind === 'own' && d && d.to && d.to.at === g.at) {
        const [w, h] = d.to.r ? [d.b, d.a] : [d.a, d.b];
        box(a + d.to.x * n, b + d.to.y * n, Math.min(w, g.w - d.to.x) * n, Math.min(h, g.h - d.to.y) * n, d.to.ok ? C.ok : C.no);
      }
      for (const q of L) if (!(d && d.thing && klSame(d.thing, q))) thing(q, a + q.x * n, b + q.y * n, n, { on: klSame(KH.pick, q), hit: { thing: q } });
      return b + g.h * n + 14;
    };
  if (s.known) {
    let a = 620,
      low = 104;
    if (s.mag) {
      text('Belt', a, low, 16);
      s.belt.forEach((n, i) => {
        const [w, h] = sizeOf('mags', P(s.who)),
          bw = Math.min(56, 540 / Math.max(1, s.belt.length));
        box(a + i * bw, low + 24, bw - 4, 78, C.ammo);
        picIn(s.mag.pic, a + i * bw + 3, low + 27, bw - 10, 52, w, h);
        text(n, a + i * bw + (bw - 4) / 2, low + 82, 14, n < s.mag.per ? C.warn : C.text, 0, 'center');
        if (s.home) hit(a + i * bw, low + 24, bw - 4, 78, { act: { do: 'back', k: 'ammo' } });
      });
      low += 120;
    }
    // the small ones side by side, then the pack
    let end = low;
    for (const g of small) {
      if (a > 620 && a + g.w * sq > 1180) {
        a = 620;
        low = end;
      }
      end = Math.max(end, grid(g, s.things, a, low, sq, 'own'));
      a += Math.max(g.w * sq, 150) + 24;
    }
    for (const g of big) grid(g, s.things, 620, end, sq, 'own');
  }

  // ---- On the right: what a slot could hold, or the body, or the stores ----
  box(1220, 92, 640, 700, C.panel);
  hit(1220, 92, 640, 700, { side: true });
  if (d && d.to && d.to.side) frame(1220, 92, 640, 700, C.ok, 3);
  const top = 134,
    foot = 782,
    row = (b, h) => b >= top - 1 && b + h <= foot, // a row is drawn when all of it can be seen
    roll = KH.roll;
  let b = top - roll;
  const tiles = (title, L, act) => {
    if (!L.length) return;
    if (row(b, 22)) text(title, 1240, b, 17, C.dim);
    b += 28;
    L.forEach((q, i) => {
      const a = 1240 + (i % 5) * 121;
      if (row(b, 112)) {
        box(a, b, 114, 112, over(a, b, 114, 112) && q.ok ? C.square : C.back);
        frame(a, b, 114, 112, C.line);
        picIn(q.pic, a + 8, b + 8, 98, 66, q.w || 1, q.h || 1);
        text(q.name, a + 57, b + 86, 14, q.ok ? C.text : C.dim, 106, 'center');
        text(q.n, a + 106, b + 5, 17, q.ok ? C.on : C.dim, 0, 'right');
        hit(a, b, 114, 112, { store: q, act: act(q) });
      }
      if (i % 5 === 4 || i === L.length - 1) b += 120;
    });
    b += 6;
  };
  const slot = KH.slot && s.slots.find(q => q.slot === KH.slot);
  if (slot && slot.options.length) {
    text(`${slot.title}: choose one`, 1240, 104, 19, C.on);
    for (const q of slot.options) {
      if (row(b, 74)) {
        box(1240, b, 600, 74, over(1240, b, 600, 74) ? C.square : C.back);
        frame(1240, b, 600, 74, C.line);
        if (q.k) picIn(q.k, 1250, b + 7, 130, 60, ...sizeOf(q.k));
        text(q.name, 1396, b + 10, 19, C.text, 430);
        text(q.does, 1396, b + 40, 15, C.dim, 430);
        hit(1240, b, 600, 74, { act: { do: 'put', slot: slot.slot, k: q.k } });
      }
      b += 82;
    }
  } else if (s.body) {
    text(s.body.house ? 'What you found here' : 'The body', 1240, 104, 19, C.on);
    if (s.body.empty) text('There is nothing left.', 1240, b, 17, C.dim);
    for (const g of s.body.bags) {
      if (!g.open) {
        if (row(b, 52)) {
          box(1240, b, 600, 52, over(1240, b, 600, 52) ? C.square : C.back);
          frame(1240, b, 600, 52, C.line);
          text(g.name, 1256, b + 14, 19);
          text('Shut. Click to open', 1824, b + 17, 15, C.dim, 0, 'right');
          hit(1240, b, 600, 52, { act: { do: 'open', at: g.at } });
        }
        b += 60;
        continue;
      }
      const n = Math.min(40, 600 / g.w);
      if (row(b, 24)) {
        text(g.name, 1240, b, 17);
        text('Shut it', 1840, b + 2, 14, C.dim, 0, 'right');
        hit(1240, b - 4, 600, 26, { act: { do: 'open', at: g.at } });
      }
      b += 28;
      for (let i = 0; i < g.h; i++) if (row(b + i * n, n)) box(1240, b + i * n, g.w * n, n - 1, C.square);
      for (const q of g.things)
        if (row(b + q.y * n, q.h * n) && !(d && d.loot && klSame(d.loot, q)))
          thing(q, 1240 + q.x * n, b + q.y * n, n, { on: klSame(KH.body, q), hit: { loot: q } });
      b += g.h * n + 14;
    }
  } else if (s.stores) {
    text('The stores', 1240, 104, 19, C.on);
    tiles('To pack', s.stores.pack, q => ({ do: 'take', k: q.k }));
    tiles('To wear or hold', s.stores.wear, q => ({ do: 'put', slot: q.slot, k: q.k }));
  } else
    khLines(
      'The stores are at camp. Away from it, people can pass things to each other, and change what they wear for what is in the packs.',
      18,
      600,
      5,
    ).forEach((q, i) => text(q, 1240, 108 + i * 26, 18, C.dim));
  KH.most = Math.max(0, b + roll - foot);
  if (KH.roll > KH.most) KH.roll = KH.most;
  if (KH.most > 0) {
    const h = (648 * 648) / (648 + KH.most);
    box(1850, top + ((648 - h) * KH.roll) / KH.most, 5, h, C.line);
  }

  // ---- The one that is picked ----
  box(1220, 806, 640, 226, C.panel);
  const mine = KH.pick && s.things.find(q => klSame(q, KH.pick)),
    theirs = KH.body && s.body && s.body.bags.flatMap(g => g.things).find(q => klSame(q, KH.body)),
    q = mine || theirs;
  if (q) {
    text(q.name, 1240, 818, 22, C.text, 380);
    text(`${q.w} by ${q.h} squares, ${q.lb} pound${q.lb === 1 ? '' : 's'}`, 1840, 822, 16, C.dim, 0, 'right');
    khLines(q.does, 16, 600, 2).forEach((o, i) => text(o, 1240, 850 + i * 22, 16, C.dim));
    let a = 1240,
      e = 902;
    const add = (word, act) => {
      if (a + khWide(word, 17) + 26 > 1840) {
        a = 1240;
        e += 40;
      }
      if (e <= 990) a += button(word, a, e, act);
    };
    if (mine) {
      if (WEARS[q.k]) add('Wear it', { do: 'put', slot: q.slot, k: q.k });
      if (q.w !== q.h) add('Turn it', { do: 'turn', thing: mine });
      if (s.home) add('Put it back', { do: 'back', thing: mine });
      if (s.body && q.k !== 'mags') add('Leave it here', { do: 'leave', thing: mine });
      for (const o of s.people) if (o.id !== s.who) add(`Give to ${o.name}`, { do: 'give', thing: mine, whom: o.id });
    } else {
      add('Take it', { do: 'loot', k: q.k, at: q.at });
      if (q.slot && q.slot !== 'radio') add(WEAPONS[q.as] ? 'Take it in hand' : 'Put it on', { do: 'lootwear', k: q.k, at: q.at, slot: q.slot });
      for (const o of s.people) if (o.id !== s.who) add(`Give to ${o.name}`, { do: 'loot', k: q.k, at: q.at, whom: o.id });
    }
  } else text('Click a thing to see what it is.', 1240, 820, 17, C.dim);
  if (KH.sayN > 0) {
    KH.sayN--;
    const w = khWide(KH.say, 20) + 50;
    box(960 - w / 2, 1040, w, 36, C.no);
    text(KH.say, 960, 1047, 20, C.text, 0, 'center');
  }
  // last, so that it lies over everything
  if (d) {
    const n = sq * u,
      [w, h] = d.r ? [d.b, d.a] : [d.a, d.b];
    A.push(['i', d.pic, KH.x - d.gx * w * n, KH.y - d.gy * h * n, w * n, h * n, d.r ? 1 : 0]);
  }
  KH.sq = sq * u;
  return A;
}

// The last one drawn under the mouse is on top
const khAt = (x, y, ok = () => true) => {
  for (let i = KH.hits.length - 1; i >= 0; i--) {
    const h = KH.hits[i];
    if (x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h && ok(h)) return h;
  }
  return null;
};
// Where what is dragged would land
function khOver() {
  const d = KH.drag,
    s = khState();
  d.to = null;
  if (!s) return;
  const g = khAt(KH.x, KH.y, h => h.grid);
  if (g && s.grids.some(q => q.at === g.grid.at)) {
    const spot = r => {
        const [w, h] = r ? [d.b, d.a] : [d.a, d.b],
          to = {
            at: g.grid.at,
            x: clamp(Math.round((KH.x - g.x) / g.n - d.gx * w), 0, Math.max(0, g.grid.w - w)),
            y: clamp(Math.round((KH.y - g.y) / g.n - d.gy * h), 0, Math.max(0, g.grid.h - h)),
            r,
          };
        return { ...to, ok: kitFits(KH.who, d.k, to, d.thing) };
      },
      one = spot(d.r),
      other = !one.ok && d.a !== d.b && spot(d.r ? 0 : 1);
    d.to = other && other.ok ? other : one;
    return;
  }
  const h = khAt(KH.x, KH.y, q => q.slot || q.person || q.side);
  if (h && h.slot && klSlotOf(d.k, h.slot) === h.slot) d.to = { slot: h.slot };
  else if (h && h.person && !d.store && h.person !== KH.who) d.to = { whom: h.person };
  else if (h && h.side && d.thing && (s.home || s.body)) d.to = { side: true };
}
function khDrop(d) {
  const to = d.to;
  if (!to) return;
  const at = to.at && { at: to.at, x: to.x, y: to.y, r: to.r };
  if (at && !to.ok) {
    KH.say = 'It does not fit there.';
    KH.sayN = 240;
  } else if (d.thing) {
    if (at) khDo({ do: 'move', thing: d.thing, to: at });
    else if (to.slot) khDo({ do: 'put', slot: to.slot, k: d.thing.k });
    else if (to.whom) khDo({ do: 'give', thing: d.thing, whom: to.whom });
    else khDo(khState().body ? { do: 'leave', thing: d.thing } : { do: 'back', thing: d.thing });
  } else if (d.loot) {
    if (to.slot) khDo({ do: 'lootwear', k: d.loot.k, at: d.loot.at, slot: to.slot });
    else khDo({ do: 'loot', k: d.loot.k, at: d.loot.at, ...(at ? { to: at } : { whom: to.whom }) });
  } else if (to.slot) khDo({ do: 'put', slot: to.slot, k: d.store.k });
  else if (at) khDo({ do: 'take', k: d.store.k, to: at });
}
function khClick(h) {
  if (h.bench) {
    const who = KH.who;
    kitShut();
    KH.bench.open(who);
  } else if (h.person) Object.assign(KH, { who: h.person, pick: null, slot: null, body: null, roll: 0, s: null });
  else if (h.slot) {
    const q = khState().slots.find(o => o.slot === h.slot);
    KH.slot = KH.slot === h.slot || !q.options.length ? null : h.slot;
    KH.roll = 0;
  } else if (h.thing) {
    KH.pick = klSame(KH.pick, h.thing) ? null : { ...h.thing };
    KH.body = null;
  } else if (h.loot) {
    KH.body = klSame(KH.body, h.loot) ? null : { ...h.loot };
    KH.pick = null;
  } else if (h.act) {
    const turned = h.act.do === 'turn';
    if (khDo(h.act)) {
      KH.body = null;
      KH.pick = turned ? khLast() : null;
      if (h.act.do === 'put') KH.slot = null;
    }
  }
}
// The thing that was moved last, as it lies now
const khLast = () => {
  const L = P(KH.who).spots;
  return L.length ? { ...L[L.length - 1] } : null;
};
function khTurn() {
  const d = KH.drag;
  if (d && d.on) {
    d.r = d.r ? 0 : 1;
    [d.gx, d.gy] = [d.gy, d.gx];
    khOver();
  } else if (KH.pick) {
    const q = khState().things.find(o => klSame(o, KH.pick));
    if (q && khDo({ do: 'turn', thing: q }) && q.w !== q.h) KH.pick = khLast();
  }
}
function kitMouse(what, x, y) {
  if (!KH.who) return;
  if (what === 'wheel') {
    KH.roll = clamp(KH.roll + y * 60, 0, KH.most);
    return;
  }
  KH.x = x;
  KH.y = y;
  const d = KH.drag;
  if (what === 'right') return void khTurn();
  if (what === 'down') {
    const h = khAt(x, y);
    if (!h) return;
    const q = h.thing || h.loot || (h.store && h.store.ok && h.store);
    KH.drag = { h, x0: x, y0: y, on: false };
    if (q) {
      const k = h.loot ? q.as : q.k,
        [a, b] = sizeOf(k === 'ammo' ? 'mags' : k, P(KH.who));
      Object.assign(KH.drag, {
        k: k === 'ammo' ? 'mags' : k,
        thing: h.thing,
        loot: h.loot,
        store: h.store,
        pic: q.pic,
        a,
        b,
        r: q.r || 0,
        gx: h.store ? 0.5 : (x - h.x) / h.w,
        gy: h.store ? 0.5 : (y - h.y) / h.h,
        can: true,
      });
    }
  } else if (what === 'move' && d) {
    if (!d.on && d.can && Math.hypot(x - d.x0, y - d.y0) > 7) {
      d.on = true;
      KH.slot = null;
    }
    if (d.on) khOver();
  } else if (what === 'up' && d) {
    if (d.on) khOver();
    KH.drag = null;
    if (d.on) {
      khDrop(d);
      KH.pick = KH.body = null;
    } else if (khAt(x, y) && Math.hypot(x - d.x0, y - d.y0) <= 7) khClick(d.h);
  }
}
function kitKey(c) {
  if (!KH.who) return false;
  const L = khState() ? KH.s.people : [];
  if (c === 'escape' || c === 'k') KH.drag ? (KH.drag = null) : KH.slot ? (KH.slot = null) : kitShut();
  else if (c === 'r') khTurn();
  else if (c >= '1' && c <= '9') L[c - 1] && khClick({ person: L[c - 1].id });
  else return false;
  return true;
}
