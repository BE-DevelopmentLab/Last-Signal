// Rifle scopes: the three reticles, drawn to the maker's published measurements in mils. They sit in the first focal plane,
// so they grow and shrink with the picture and a mil on the glass is a mil at every power.
// People, drops and the glass share one measure: figures are drawn LIFE times too tall for the map, so a mil is LIFE thousandths of a radian here
const MIL = LIFE / 1000;
const RETICLES = {
  // the ring and dot of a holographic sight: 68 minutes across with a tick on each side, and a dot of one minute
  holo() {
    const g = glass();
    g.ring = { r: 9.9, w: 0.6, tick: 2.6 };
    g.dots.push([0, 0, 0.55, true]); // twice as large as the real one, or it is lost on a screen
    return g;
  },
  // lines: [from x, from y, to x, to y, width]. fine: only drawn when a mil is wide enough on the screen to tell the marks apart
  pr1() {
    const g = glass(),
      { line, fine, text } = g;
    for (const s of [-1, 1]) {
      line(s * 0.2, 0, s * 5, 0, 0.04);
      line(s * 5, 0, s * 10, 0, 0.15);
      line(s * 10, 0, s * 60, 0, 0.25);
      line(0, s * 0.2, 0, s < 0 ? -5 : 10, 0.04);
      line(0, s < 0 ? -5 : 10, 0, s * (s < 0 ? 10 : 15), 0.15);
      line(0, s * (s < 0 ? 10 : 15), 0, s * 60, 0.25);
      for (let i = 2; i <= 25; i++) (i % 5 ? fine : line)(s * i * 0.2, i % 5 ? -0.1 : -0.2, s * i * 0.2, i % 5 ? 0.1 : 0.2, 0.04);
      for (let i = 5; i <= 10; i++) line(s * i, i % 5 ? -0.25 : -0.5, s * i, i % 5 ? 0.25 : 0.5, 0.06);
      for (let v = 12.5; v <= 30; v += 2.5) line(s * v, -0.5, s * v, 0.5, 0.1);
      for (let v = 5; v <= 30; v += 5) text(v, s * v, 0.95, 0.65);
    }
    for (let i = 2; i <= 25; i++) (i % 5 ? fine : line)(i % 5 ? -0.1 : -0.2, -i * 0.2, i % 5 ? 0.1 : 0.2, -i * 0.2, 0.04);
    for (let i = 2; i <= 50; i++) {
      const w = i % 25 ? (i % 5 ? 0.2 : 0.4 * 0.75) : 0.4;
      (i % 5 ? fine : line)(-w, i * 0.2, w, i * 0.2, 0.04);
    }
    for (let v = 6; v <= 10; v++) line(-0.25, -v, 0.25, -v, 0.06);
    for (let v = 11; v <= 15; v++) line(-0.5, v, 0.5, v, 0.08);
    for (let v = 12.5; v <= 30; v += 2.5) {
      line(-0.5, -v, 0.5, -v, 0.1);
      if (v > 15) line(-0.75, v, 0.75, v, 0.1);
    }
    for (let v = 5; v <= 30; v += 5) (text(v, -1.15, -v, 0.65), text(v, -1.3, v, 0.65));
    g.dots.push([0, 0, 0.05]);
    return g;
  },
  cmr() {
    const g = glass(),
      { line, fine, text } = g;
    for (const s of [-1, 1]) {
      line(s * 1.5, 0, s * 10.3, 0, 0.05);
      for (let i = 4; i <= 20; i++) (i % 2 ? fine : line)(s * i * 0.5, i % 2 ? -0.17 : -0.375, s * i * 0.5, i % 2 ? 0.17 : 0.375, 0.06);
      for (let v = 2; v <= 10; v += 2) text(v, s * v, 0.75, 0.5);
      g.posts.push([s * 10.3, 0, s * 60, 0, 0.12, 1.4]);
    }
    line(0, 1.05, 0, 12, 0.05);
    for (let i = 4; i <= 23; i++) {
      const v = i * 0.5;
      if (i % 2) fine(-0.15, v, 0.15, v, 0.05);
      else if (i % 4) line(-0.24, v, 0.24, v, 0.05);
    }
    for (let v = 2; v <= 10; v += 2) {
      line(-v / 2, v, v / 2, v, 0.05);
      for (let i = -v; i <= v; i++) if (i) (i % 2 ? fine : line)(i * 0.5, v - (i % 2 ? 0.17 : 0.375), i * 0.5, v + (i % 2 ? 0.17 : 0.375), 0.05);
      text(v, v / 2 + 0.4, v, 0.45);
    }
    g.posts.push([0, 11.9, 0, 60, 0.28, 2]);
    g.dots.push([0, 0, 0.1, true]);
    g.shoe = { r: 0.52, w: 0.21, gap: 0.42 }; // the lit horseshoe: 1.25 mil across outside, 0.83 inside
    return g;
  },
  pr2() {
    const g = glass(),
      { line, fine, text } = g,
      // a line broken at every quarter mil, with whole mils crossed and the quarters hanging on alternate sides
      row = (y, from, to, s) => {
        for (let i = from * 4; i < to * 4; i++) {
          const a = i / 4,
            solid = !y && a >= 3 && a < 4;
          line(s * (a + (solid ? 0 : 0.035)), y, s * (a + 0.25 - (solid ? 0 : 0.035)), y, 0.03);
        }
        for (let i = Math.max(1, from * 4); i <= to * 4; i++) {
          const x = (s * i) / 4;
          if (!(i % 4)) line(x, y - 0.25, x, y + 0.25, 0.04);
          else if (y || i < 12 || i > 16) fine(x, y, x, y + (i % 2 ? 0.12 : -0.12), 0.035);
        }
      };
    for (const s of [-1, 1]) {
      row(0, 0.25, 10, s);
      for (let i = 1; i < 10; i++) fine(s * (3 + i / 10), 0, s * (3 + i / 10), i % 2 ? 0.12 : -0.12, 0.03);
      for (let v = 2; v <= 10; v += 2) (text(v, s * v, 0.62, 0.42), row(v, 0, v / 2, s), text(v, s * (v / 2 + 0.55), v, 0.5));
      for (let v = 1; v < 10; v += 2) for (let i = 1; i <= v + 1; i++) g.dots.push([(s * i) / 2, v, i % 2 ? 0.03 : 0.05]);
      g.posts.push([s * 10.4, 0, s * 60, 0, 0.04, 0.4]);
    }
    for (let i = -8; i < 120; i++) {
      if (i === 0 || i === -1) continue;
      const solid = i >= 12 && i < 16 ? 0 : 0.035;
      line(0, i / 4 + solid, 0, i / 4 + 0.25 - solid, 0.03);
    }
    for (let i = 1; i < 10; i++) fine(0, 3 + i / 10, i % 2 ? -0.12 : 0.12, 3 + i / 10, 0.03);
    for (let i = -4; i <= 60; i++) {
      const v = i / 2;
      if (!i || (v > 3 && v < 4)) continue;
      if (i % 2) fine(-0.125, v, 0.125, v, 0.03);
      else line(-0.25, v, 0.25, v, 0.035);
    }
    for (let v = 12; v <= 30; v += 2) text(v, 1.5, v, 0.5);
    g.dots.push([0, 0, 0.05]);
    return g;
  },
};
function glass() {
  const g = { lines: [], fines: [], dots: [], posts: [], texts: [], shoe: null, ring: null };
  g.line = (...a) => g.lines.push(a);
  g.fine = (...a) => g.fines.push(a);
  g.text = (...a) => g.texts.push(a);
  return g;
}
const scopeOf = m => (m && SCOPES[sightOf(P(m.id))]) || null, // sightOf: kit.js
  // the angle seen up and down at a power. 1x is the ordinary view
  powerFov = p => (Math.atan(Math.tan((FIELD.fov * Math.PI) / 360) / p) * 360) / Math.PI;
// What was last chosen for each kind of scope: its power, and over: looking past it, from behind the shoulder
const scopeSet = m => {
  const k = sightOf(P(m.id));
  return (V.scopes[k] = V.scopes[k] || { p: SCOPES[k].start, over: false });
};
// Draws the glass with its middle at X, Y. mil: how many dots on the screen one mil is
function drawReticle(c, kind, X, Y, r, mil, hit) {
  const g = RETICLES[kind].made || (RETICLES[kind].made = RETICLES[kind]()),
    INK = 'rgba(6,8,7,.92)',
    RED = '#ff2a1c',
    edge = r / mil + 1,
    seen = (x, y) => Math.abs(x) < edge && Math.abs(y) < edge;
  c.save();
  c.beginPath();
  c.arc(X, Y, r, 0, 6.2832);
  c.clip();
  c.lineCap = 'butt';
  c.strokeStyle = c.fillStyle = INK;
  const by = new Map(); // lines of one width in one stroke
  for (const L of mil >= 13 ? [g.lines, g.fines] : [g.lines])
    for (const [x0, y0, x1, y1, w] of L) {
      if (!seen(x0, y0) && !seen(x1, y1)) continue;
      const k = Math.max(mil < 20 ? 0.8 : 1.1, w * mil);
      if (!by.has(k)) by.set(k, []);
      by.get(k).push([x0, y0, x1, y1]);
    }
  for (const [w, L] of by) {
    c.lineWidth = w;
    c.beginPath();
    for (const [x0, y0, x1, y1] of L) {
      c.moveTo(X + x0 * mil, Y + y0 * mil);
      c.lineTo(X + x1 * mil, Y + y1 * mil);
    }
    c.stroke();
  }
  for (const [x0, y0, x1, y1, w0, w1] of g.posts) {
    const nx = y1 !== y0 ? 0.5 : 0,
      ny = y1 !== y0 ? 0 : 0.5,
      a = Math.max(1, w0 * mil),
      b = Math.max(1.5, w1 * mil);
    c.beginPath();
    c.moveTo(X + x0 * mil - nx * a, Y + y0 * mil - ny * a);
    c.lineTo(X + x1 * mil - nx * b, Y + y1 * mil - ny * b);
    c.lineTo(X + x1 * mil + nx * b, Y + y1 * mil + ny * b);
    c.lineTo(X + x0 * mil + nx * a, Y + y0 * mil + ny * a);
    c.fill();
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const [t, x, y, s] of g.texts) {
    const px = Math.min(s * mil, 17);
    if (px < 6.5 || !seen(x, y)) continue;
    c.font = `${px.toFixed(1)}px Overpass,sans-serif`;
    c.fillText(t, X + x * mil, Y + y * mil);
  }
  c.textBaseline = 'alphabetic';
  if (g.shoe) {
    c.strokeStyle = RED;
    c.lineWidth = Math.max(1.6, g.shoe.w * mil);
    c.beginPath();
    c.arc(X, Y, Math.max(3.5, g.shoe.r * mil), Math.PI / 2 + g.shoe.gap, Math.PI / 2 - g.shoe.gap + 6.2832);
    c.stroke();
  }
  if (g.ring) {
    const R = g.ring.r * mil;
    c.strokeStyle = RED;
    c.lineWidth = Math.max(1.4, g.ring.w * mil);
    c.beginPath();
    c.arc(X, Y, R, 0, 7);
    for (const [x, y] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      c.moveTo(X + x * R, Y + y * R);
      c.lineTo(X + x * (R + g.ring.tick * mil), Y + y * (R + g.ring.tick * mil));
    }
    c.stroke();
  }
  for (const [x, y, s, red] of g.dots) {
    if (!seen(x, y) || ((x || y) && mil < 20)) continue;
    c.fillStyle = red || (hit && !x && !y) ? RED : INK;
    c.beginPath();
    c.arc(X + x * mil, Y + y * mil, Math.max(x || y ? 0.7 : 1.1, (s * mil) / 2), 0, 7);
    c.fill();
  }
  c.restore();
}
