// The code breaker. A JavaScript rewrite of last_signal_code_breaker.c that works on a pile of
// separate messages sent on one key, and copes with letters lost to weak signals (value -1).
// It lives inside one function so the page can start it as a background worker from its own source.
function solverMain(scope) {
  let Q = null,
    MONO = null,
    WORDS = [],
    LO = 0;
  let s = 88172645 >>> 0;
  const rnd = n => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s % n;
  };
  const U = () => rnd(1000000) / 1e6;

  function init(d) {
    const bin = atob(d.b64);
    Q = new Float32Array(bin.length);
    for (let i = 0; i < bin.length; i++) Q[i] = d.lo + bin.charCodeAt(i) / d.s;
    LO = d.lo;
    MONO = d.mono;
    WORDS = d.words.map(w => [...w].map(c => c.charCodeAt(0) - 65));
  }

  // All messages are laid end to end. pos[i] is the letter's place in its own message.
  // win[] lists the starts of four-letter groups with no gap in them and no message boundary.
  function pack(msgs) {
    const c = [],
      pos = [],
      start = [];
    for (const m of msgs) {
      start.push(c.length);
      m.forEach((v, i) => {
        c.push(v);
        pos.push(i);
      });
    }
    const n = c.length,
      win = [];
    for (let i = 0; i + 3 < n; i++) if (pos[i + 3] === pos[i] + 3 && c[i] >= 0 && c[i + 1] >= 0 && c[i + 2] >= 0 && c[i + 3] >= 0) win.push(i);
    return { c: Int16Array.from(c), pos: Int32Array.from(pos), start, len: msgs.map(m => m.length), n, win: Int32Array.from(win) };
  }
  const score = (p, d) => {
    let t = 0;
    const w = p.win;
    for (let k = 0; k < w.length; k++) {
      const i = w[k];
      t += Q[((d[i] * 26 + d[i + 1]) * 26 + d[i + 2]) * 26 + d[i + 3]];
    }
    return t;
  };
  // For rearranged letters the gaps move about, so this one tests each group as it goes.
  const scoreGaps = (p, d) => {
    let t = 0;
    for (let i = 0; i + 3 < p.n; i++) {
      if (p.pos[i + 3] !== p.pos[i] + 3) continue;
      t += d[i] < 0 || d[i + 1] < 0 || d[i + 2] < 0 || d[i + 3] < 0 ? LO * 0.75 : Q[((d[i] * 26 + d[i + 1]) * 26 + d[i + 2]) * 26 + d[i + 3]];
    }
    return t;
  };
  const mk = p => ({ sc: -1e18, d: new Int16Array(p.n), key: null });
  const keep = (b, d, sc, key) => {
    if (sc > b.sc) {
      b.sc = sc;
      b.d.set(d);
      b.key = [...key];
    }
  };

  function vigDec(p, k, L, d) {
    for (let i = 0; i < p.n; i++) {
      const c = p.c[i];
      d[i] = c < 0 ? -1 : (c - k[p.pos[i] % L] + 26) % 26;
    }
  }

  function shift(p) {
    const b = mk(p),
      d = new Int16Array(p.n);
    for (let k = 0; k < 26; k++) {
      vigDec(p, [k], 1, d);
      keep(b, d, score(p, d), [k]);
    }
    return b;
  }

  function words(p) {
    const b = mk(p),
      d = new Int16Array(p.n);
    for (const w of WORDS) {
      vigDec(p, w, w.length, d);
      keep(b, d, score(p, d), w);
    }
    return b;
  }

  function keyword(p, maxL) {
    const longest = Math.max(...p.len);
    let g = null,
      gs = -1e18;
    const d = new Int16Array(p.n);
    for (let L = 1; L <= maxL && L <= p.n / 2 && L <= longest; L++) {
      const b = mk(p),
        k = new Array(L).fill(0);
      // Which groups each key letter touches, so a change is scored without redoing everything
      const cols = Array.from({ length: L }, () => []),
        touch = Array.from({ length: L }, () => []);
      for (let i = 0; i < p.n; i++) if (p.c[i] >= 0) cols[p.pos[i] % L].push(i);
      for (const i of p.win) for (const j of new Set([0, 1, 2, 3].map(q => (p.pos[i] + q) % L))) touch[j].push(i);
      for (let r = 0; r < 12; r++) {
        for (let j = 0; j < L; j++) {
          if (r) {
            k[j] = rnd(26);
            continue;
          }
          let bs = -1e18;
          for (let q = 0; q < 26; q++) {
            let z = 0;
            for (const i of cols[j]) z += MONO[(p.c[i] - q + 26) % 26];
            if (z > bs) {
              bs = z;
              k[j] = q;
            }
          }
        }
        vigDec(p, k, L, d);
        let imp = true;
        while (imp) {
          imp = false;
          for (let j = 0; j < L; j++) {
            const o = k[j];
            let bq = o,
              bs = -1e18,
              os = 0;
            for (let q = 0; q < 26; q++) {
              for (const i of cols[j]) d[i] = (p.c[i] - q + 26) % 26;
              let t = 0;
              for (const i of touch[j]) t += Q[((d[i] * 26 + d[i + 1]) * 26 + d[i + 2]) * 26 + d[i + 3]];
              if (q === o) os = t;
              if (t > bs) {
                bs = t;
                bq = q;
              }
            }
            if (bs > os + 1e-6) {
              k[j] = bq;
              imp = true;
            }
            for (const i of cols[j]) d[i] = (p.c[i] - k[j] + 26) % 26;
          }
        }
        keep(b, d, score(p, d), k);
      }
      const pen = b.sc - L * 3.3;
      if (pen > gs) {
        gs = pen;
        g = b;
      }
    }
    return g || mk(p);
  }

  function scrambled(p) {
    const b = mk(p),
      d = new Int16Array(p.n),
      iters = 12000;
    for (let r = 0; r < 25; r++) {
      const k = [...Array(26).keys()];
      for (let i = 25; i > 0; i--) {
        const j = rnd(i + 1);
        [k[i], k[j]] = [k[j], k[i]];
      }
      const dec = () => {
        for (let i = 0; i < p.n; i++) d[i] = p.c[i] < 0 ? -1 : k[p.c[i]];
      };
      dec();
      let cur = score(p, d);
      for (let it = 0; it < iters; it++) {
        const T = 12 * (1 - it / iters) + 0.05,
          x = rnd(26),
          y = rnd(26);
        if (x === y) continue;
        [k[x], k[y]] = [k[y], k[x]];
        dec();
        const v = score(p, d);
        if (v >= cur || U() < Math.exp((v - cur) / T)) {
          cur = v;
          if (v > b.sc) keep(b, d, v, k);
        } else [k[x], k[y]] = [k[y], k[x]];
      }
    }
    return b;
  }

  function columns(p) {
    const b = mk(p),
      d = new Int16Array(p.n),
      shortest = Math.min(...p.len);
    const dec = (k, L) => {
      for (let m = 0; m < p.len.length; m++) {
        const o = p.start[m],
          n = p.len[m];
        let x = 0;
        for (let a = 0; a < L; a++) for (let i = k[a]; i < n; i += L) d[o + i] = p.c[o + x++];
      }
    };
    for (let L = 2; L <= 12 && L < shortest; L++)
      for (let r = 0; r < 8; r++) {
        let k = [...Array(L).keys()];
        for (let i = L - 1; i > 0; i--) {
          const j = rnd(i + 1);
          [k[i], k[j]] = [k[j], k[i]];
        }
        dec(k, L);
        let cur = scoreGaps(p, d);
        for (let it = 0; it < 2500; it++) {
          const T = 10 * (1 - it / 2500) + 0.05,
            o = k.slice(),
            m = rnd(3);
          if (m === 0) {
            const x = rnd(L),
              y = rnd(L);
            [k[x], k[y]] = [k[y], k[x]];
          } else if (m === 1) {
            const [t] = k.splice(rnd(L), 1);
            k.splice(rnd(L), 0, t);
          } else {
            const f = 1 + rnd(L - 1);
            k = o.map((_, i) => o[(i + f) % L]);
          }
          dec(k, L);
          const v = scoreGaps(p, d);
          if (v >= cur || U() < Math.exp((v - cur) / T)) {
            cur = v;
            keep(b, d, v, k);
          } else k = o;
        }
      }
    return b;
  }

  // cipher: which attack to run. The solver is told the type of cipher, as in the C test.
  function solve(msgs, cipher) {
    const p = pack(msgs);
    if (p.n < 8) return { text: msgs.map(m => m.map(() => -1)), per: -99, key: null };
    let b;
    if (cipher === 'shift') b = shift(p);
    else if (cipher === 'keyword') {
      b = words(p);
      const v = keyword(p, 15);
      if (v.sc - v.key?.length * 3.3 > b.sc) b = v;
    } else if (cipher === 'scramble') b = scrambled(p);
    else if (cipher === 'columns') b = columns(p);
    else b = keyword(p, 15); // one-time pad: it can only try
    return { text: p.start.map((o, m) => Array.from(b.d.slice(o, o + p.len[m]))), per: b.sc / Math.max(1, p.win.length), key: b.key };
  }

  if (scope)
    scope.onmessage = e => {
      const m = e.data;
      if (m.init) init(m.init);
      else scope.postMessage({ id: m.id, ...solve(m.msgs, m.cipher) });
    };
  return { init, solve };
}

// ---- Ciphers the player and the enemy use ----
const A2N = t => [...t].map(c => c.charCodeAt(0) - 65);
const N2A = a => a.map(v => (v < 0 ? '·' : String.fromCharCode(65 + v))).join('');
const lettersOnly = t =>
  t
    .toUpperCase()
    .replace(/[0-9]/g, d => ' ' + DIGITS[d] + ' ')
    .replace(/[^A-Z]/g, '');
const DIGITS = ['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE'];
// Column order from a word: letters are taken in alphabetical order
const colOrder = w =>
  [...w]
    .map((c, i) => [c, i])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]))
    .map(x => x[1]);
const scrambleAlpha = w => [...new Set(w + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')].join('');
function encipher(plain, cipher, key) {
  const p = A2N(plain);
  if (cipher === 'plain') return p;
  if (cipher === 'shift') return p.map(v => (v + +key) % 26);
  if (cipher === 'keyword' || cipher === 'pad') {
    const k = A2N(key);
    return p.map((v, i) => (v + k[i % k.length]) % 26);
  }
  if (cipher === 'scramble') {
    const k = A2N(key);
    return p.map(v => k[v]);
  }
  if (cipher === 'columns') {
    const o = colOrder(key),
      c = [];
    for (const a of o) for (let i = a; i < p.length; i += o.length) c.push(p[i]);
    return c;
  }
}
function decipher(c, cipher, key) {
  if (cipher === 'plain') return c.slice();
  if (cipher === 'shift') return c.map(v => (v < 0 ? -1 : (v - +key + 26) % 26));
  if (cipher === 'keyword' || cipher === 'pad') {
    const k = A2N(key);
    return c.map((v, i) => (v < 0 ? -1 : (v - k[i % k.length] + 26) % 26));
  }
  if (cipher === 'scramble') {
    const k = A2N(key),
      inv = [];
    k.forEach((v, i) => (inv[v] = i));
    return c.map(v => (v < 0 ? -1 : inv[v]));
  }
  if (cipher === 'columns') {
    const o = colOrder(key),
      p = [];
    let x = 0;
    for (const a of o) for (let i = a; i < c.length; i += o.length) p[i] = c[x++];
    return p;
  }
}
