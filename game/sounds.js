// Sounds worked out from noise and simple waves, once, the first time each is needed. Nothing here is a recording.
// They are heard until the recordings in sounds-rec.js have arrived, and where there is no recording (the chickadee). A name used in hear.js needs a sound here.
// No screen and no loudspeaker, so it can be tested without a browser. When they are heard is in hear.js.
// SOUNDS[name] = { n: how many slightly different versions, loop: it runs on without a seam, make(rate, r) }. r gives numbers from 0 to 1
const { SOUNDS, soundOf } = (() => {
  const TAU = 6.283185;
  // Noise, a filter and a few shapes to build them from. Times are in seconds
  const blank = (rate, secs) => new Float32Array(Math.round(rate * secs));
  function hiss(rate, secs, r) {
    const a = blank(rate, secs);
    for (let i = 0; i < a.length; i++) a[i] = r() * 2 - 1;
    return a;
  }
  // kind: low, high or band. f may be a number or a function of time
  function sift(a, rate, kind, f, q = 0.7) {
    const out = new Float32Array(a.length);
    let x1 = 0,
      x2 = 0,
      y1 = 0,
      y2 = 0,
      b0,
      b1,
      b2,
      a1,
      a2;
    for (let i = 0; i < a.length; i++) {
      if (!(i & 31) && (!i || typeof f === 'function')) {
        const w = (TAU * clamp(typeof f === 'function' ? f(i / rate) : f, 15, rate * 0.45)) / rate,
          c = Math.cos(w),
          s = Math.sin(w) / (2 * q),
          n = 1 + s;
        if (kind === 'band') [b0, b1, b2] = [s / n, 0, -s / n];
        else if (kind === 'low') [b0, b1, b2] = [(1 - c) / 2 / n, (1 - c) / n, (1 - c) / 2 / n];
        else [b0, b1, b2] = [(1 + c) / 2 / n, -(1 + c) / n, (1 + c) / 2 / n];
        a1 = (-2 * c) / n;
        a2 = (1 - s) / n;
      }
      const y = b0 * a[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = a[i];
      y2 = y1;
      y1 = y;
      out[i] = y;
    }
    return out;
  }
  const shaped = (a, rate, env) => {
    for (let i = 0; i < a.length; i++) a[i] *= env(i / rate);
    return a;
  };
  function mix(a, b, k = 1, at = 0, rate = 1) {
    const o = Math.round(at * rate);
    for (let i = 0; i < b.length && i + o < a.length; i++) a[i + o] += b[i] * k;
    return a;
  }
  // Something struck: each part is [how high, how loud, how long it rings]
  function ring(a, rate, at, k, parts) {
    const o = Math.round(at * rate);
    for (const [f, g, len] of parts)
      for (let i = 0, n = Math.min(a.length - o, rate * len * 6); i < n; i++) {
        const t = i / rate;
        a[i + o] += Math.sin(TAU * f * t) * Math.exp(-t / len) * g * k * Math.min(1, t * 2000);
      }
    return a;
  }
  // Many tiny cracks, as of dry leaves or small stones. when: where in time each falls
  function grains(a, rate, r, n, when, lo, hi, len, k = 1) {
    for (let j = 0; j < n; j++) {
      const o = Math.floor(when(r()) * rate),
        L = len * (0.4 + r() * 1.6),
        m = Math.min(a.length - o, Math.floor(rate * L * 5));
      if (m < 8) continue;
      const g = new Float32Array(m);
      for (let i = 0; i < m; i++) g[i] = (r() * 2 - 1) * Math.exp(-i / rate / L);
      mix(a, sift(g, rate, 'band', lerp(lo, hi, r()), 1.6), k * (0.25 + r() * r() * 1.4), o);
    }
    return a;
  }
  // Runs the end of a sound into its beginning
  function seamless(a, rate, over) {
    const n = Math.round(over * rate),
      L = a.length - n,
      out = a.slice(0, L);
    for (let i = 0; i < n; i++) {
      const k = i / n;
      out[i] = a[i] * Math.sqrt(k) + a[L + i] * Math.sqrt(1 - k);
    }
    return out;
  }
  function level(a) {
    let m = 1e-6;
    for (const v of a) m = Math.max(m, Math.abs(v));
    for (let i = 0; i < a.length; i++) a[i] /= m;
    return a;
  }
  // A foot comes down heel first, then rolls over the toes
  const heelToe = u => (u < 0.4 ? u * 0.05 : 0.055 + (u - 0.4) * 0.16),
    thump = (a, rate, k, f = 85) =>
      ring(a, rate, 0, k, [
        [f, 1, 0.022],
        [f * 1.7, 0.4, 0.014],
      ]),
    roll = t => Math.exp(-(((t - 0.02) / 0.022) ** 2)) + 0.6 * Math.exp(-(((t - 0.1) / 0.035) ** 2));

  // A voice too far off to make out: a buzz from the throat, shaped by a mouth that moves from vowel to vowel
  const VOWELS = [
    [730, 1090, 2440],
    [530, 1840, 2480],
    [570, 840, 2410],
    [440, 1020, 2240],
    [390, 1990, 2550],
    [640, 1190, 2390],
  ];
  function voice(rate, r, o) {
    const syl = [];
    let end = 0.03;
    for (let i = 0; i < o.syl; i++) {
      const len = lerp(...o.len, r()) * (i === o.syl - 1 ? 1.35 : 1);
      syl.push({ at: end, len, v: VOWELS[Math.floor(r() * VOWELS.length)], up: 1 + (r() - 0.5) * 0.22, k: 0.65 + r() * 0.35, s: r() });
      end += len + (r() < 0.18 ? 0.14 : 0.015 + r() * 0.03);
    }
    const a = blank(rate, end + 0.08),
      now = t => syl.findLast(s => t >= s.at - 0.02) || syl[0],
      size = o.high ? 1.16 : 1,
      mouth = [500, 1200, 2450];
    let ph = 0,
      last = 0,
      f = o.f0;
    for (let i = 0; i < a.length; i++) {
      const t = i / rate,
        s = now(t),
        u = (t - s.at) / s.len,
        env = u < 0 || u > 1 ? 0 : Math.min(1, u * 7, (1 - u) * 4) * s.k;
      // the pitch sinks through the sentence, and jumps up and falls in a shout
      f += (o.f0 * s.up * (o.shout ? 1.25 - 0.4 * u : 1.12 - (0.28 * t) / end) - f) * 0.0012;
      ph = (ph + (f * (1 + (r() - 0.5) * 0.02)) / rate) % 1;
      const open = o.shout ? 0.3 : 0.45,
        g = ph < open ? 0.5 - 0.5 * Math.cos((Math.PI * ph) / open) : ph < open * 1.35 ? Math.cos((Math.PI / 2) * ((ph - open) / (open * 0.35))) : 0;
      a[i] = ((g - last) * 9 + (r() - 0.5) * 0.05) * env;
      last = g;
    }
    const out = blank(rate, end + 0.08);
    for (let k = 0; k < 3; k++)
      mix(
        out,
        sift(a, rate, 'band', t => (mouth[k] += (now(t).v[k] * size - mouth[k]) * 0.035), [6, 9, 12][k]),
        (o.shout ? [1, 0.9, 0.5] : [1, 0.5, 0.2])[k],
      );
    // the consonants between them
    for (const s of syl)
      if (s.s < 0.6)
        mix(
          out,
          shaped(sift(hiss(rate, 0.06, r), rate, 'band', s.s < 0.3 ? 4200 : 1900, 1.2), rate, t => Math.sin((Math.PI * t) / 0.06)),
          0.06,
          Math.max(0, s.at - 0.035),
          rate,
        );
    return out;
  }
  const talk = (f0, high) => (rate, r) => voice(rate, r, { f0: f0 * (0.92 + r() * 0.16), high, syl: 4 + Math.floor(r() * 7), len: [0.09, 0.19] });

  const SOUNDS = {
    // ---- One footstep on each kind of ground ----
    leaves: {
      n: 6,
      make(rate, r) {
        const a = grains(blank(rate, 0.32), rate, r, 46, heelToe, 1300, 6200, 0.0035);
        mix(a, shaped(sift(hiss(rate, 0.3, r), rate, 'band', 2600, 0.6), rate, roll), 0.55);
        return thump(a, rate, 0.4);
      },
    },
    snow: {
      // it packs together under the boot: a dull crunch without any clicks
      n: 5,
      make(rate, r) {
        const a = grains(blank(rate, 0.36), rate, r, 60, heelToe, 500, 2400, 0.006);
        mix(a, shaped(sift(hiss(rate, 0.34, r), rate, 'band', 900, 0.6), rate, roll), 0.6);
        return thump(a, rate, 0.35);
      },
    },
    grass: {
      n: 5,
      make(rate, r) {
        const a = shaped(sift(hiss(rate, 0.28, r), rate, 'band', 1100, 0.5), rate, roll);
        return thump(grains(a, rate, r, 9, heelToe, 1500, 4200, 0.003, 0.3), rate, 0.75, 75);
      },
    },
    gravel: {
      n: 6,
      make(rate, r) {
        const a = grains(blank(rate, 0.3), rate, r, 60, heelToe, 1900, 5200, 0.0018, 1.2);
        mix(a, shaped(sift(hiss(rate, 0.28, r), rate, 'high', 1800), rate, roll), 0.16);
        return thump(a, rate, 0.5, 110);
      },
    },
    hard: {
      n: 5,
      make(rate, r) {
        const a = shaped(sift(hiss(rate, 0.26, r), rate, 'band', 1500, 0.6), rate, t => Math.exp(-t / 0.012) + 0.22 * Math.exp(-(((t - 0.09) / 0.03) ** 2)));
        return ring(a, rate, 0, 0.8, [
          [140 + r() * 25, 1, 0.012],
          [420 + r() * 60, 0.35, 0.007],
        ]);
      },
    },
    wood: {
      n: 5,
      make(rate, r) {
        const a = shaped(sift(hiss(rate, 0.4, r), rate, 'low', 1400), rate, t => Math.exp(-t / 0.01) * 0.7),
          k = 0.92 + r() * 0.16;
        return ring(a, rate, 0, 1, [
          [92 * k, 1, 0.045],
          [178 * k, 0.7, 0.032],
          [305 * k, 0.35, 0.02],
          [520 * k, 0.15, 0.012],
        ]);
      },
    },
    water: {
      n: 5,
      make(rate, r) {
        const a = shaped(
          sift(hiss(rate, 0.6, r), rate, 'band', t => 1900 - 1500 * Math.min(1, t / 0.35), 0.7),
          rate,
          t => Math.min(1, t / 0.012) * Math.exp(-t / 0.12),
        );
        for (let j = 0; j < 9; j++) {
          // bubbles closing
          const o = Math.floor((0.05 + r() * 0.35) * rate),
            f = 380 + r() * 900,
            len = 0.012 + r() * 0.03;
          let ph = 0;
          for (let i = 0; i < rate * len * 4 && i + o < a.length; i++) {
            const t = i / rate;
            ph += (TAU * f * (1 + t * 9)) / rate;
            a[i + o] += Math.sin(ph) * Math.exp(-t / len) * 0.16;
          }
        }
        return a;
      },
    },
    brush: {
      // twigs and stalks dragged along cloth
      n: 5,
      make(rate, r) {
        const a = shaped(
          sift(hiss(rate, 0.42, r), rate, 'band', t => 2100 + 1400 * Math.sin(t * 7), 0.7),
          rate,
          t => Math.sin((Math.PI * t) / 0.42) ** 2 * (0.6 + 0.4 * Math.sin(t * 70)),
        );
        return grains(a, rate, r, 24, u => 0.04 + u * 0.3, 1700, 5400, 0.003, 0.7);
      },
    },
    // ---- People ----
    man: { n: 6, make: talk(108) },
    woman: { n: 5, make: talk(188, true) },
    shout: { n: 6, make: (rate, r) => voice(rate, r, { f0: 172 + r() * 50, syl: 1 + Math.floor(r() * 3), len: [0.16, 0.3], shout: true }) },
    fall: {
      n: 3,
      make(rate, r) {
        const a = shaped(sift(hiss(rate, 0.6, r), rate, 'low', 700), rate, t => Math.exp(-t / 0.05) + 0.5 * Math.exp(-(((t - 0.17) / 0.04) ** 2)));
        ring(a, rate, 0.16, 0.7, [[62, 1, 0.05]]);
        return ring(a, rate, 0, 1, [
          [70, 1, 0.05],
          [115, 0.5, 0.03],
        ]);
      },
    },
    // ---- Weapons ----
    magOut: {
      n: 2,
      make(rate, r) {
        const a = shaped(sift(hiss(rate, 0.3, r), rate, 'band', 2600, 0.8), rate, t => 0.25 * Math.exp(-(((t - 0.1) / 0.05) ** 2)));
        for (const at of [0, 0.17])
          ring(a, rate, at, 1, [
            [1850 + r() * 200, 0.5, 0.006],
            [3100, 0.4, 0.004],
            [620, 0.6, 0.008],
          ]);
        return a;
      },
    },
    magIn: {
      n: 2,
      make(rate, r) {
        // the magazine seats, then the bolt runs home
        const a = shaped(sift(hiss(rate, 0.6, r), rate, 'band', 3000, 0.8), rate, t => 0.3 * Math.exp(-(((t - 0.3) / 0.045) ** 2)));
        ring(a, rate, 0, 1, [
          [520, 1, 0.01],
          [1500, 0.4, 0.006],
        ]);
        return ring(a, rate, 0.38, 1.2, [
          [880, 0.8, 0.012],
          [2150, 0.6, 0.01],
          [3900, 0.35, 0.007],
        ]);
      },
    },
    twang: {
      // a bowstring let go
      n: 3,
      make(rate, r) {
        const a = shaped(
            sift(hiss(rate, 0.4, r), rate, 'band', t => 1500 - 2200 * t, 0.8),
            rate,
            t => 0.5 * Math.exp(-t / 0.02) + 0.15 * Math.exp(-t / 0.07),
          ),
          k = 0.94 + r() * 0.12;
        return ring(a, rate, 0, 0.8, [
          [118 * k, 1, 0.05],
          [237 * k, 0.5, 0.035],
          [410 * k, 0.25, 0.02],
        ]);
      },
    },
    thud: {
      // an arrow going into wood or earth
      n: 3,
      make(rate, r) {
        const a = shaped(sift(hiss(rate, 0.3, r), rate, 'low', 1300), rate, t => Math.exp(-t / 0.012));
        return ring(a, rate, 0, 0.9, [
          [150 + r() * 40, 1, 0.022],
          [340 + r() * 50, 0.4, 0.03],
        ]);
      },
    },
    cough: {
      // a shot through a suppressor: a dull puff, and the action
      n: 3,
      make(rate, r) {
        const a = shaped(
          sift(hiss(rate, 0.35, r), rate, 'low', t => 500 + 2600 * Math.exp(-t / 0.02)),
          rate,
          t => Math.min(1, t * 1500) * (Math.exp(-t / 0.028) + 0.12 * Math.exp(-t / 0.09)),
        );
        level(a);
        ring(a, rate, 0, 0.4, [[95, 1, 0.03]]);
        return ring(a, rate, 0.055, 0.22, [
          [1700 + r() * 200, 1, 0.006],
          [2900, 0.6, 0.004],
        ]);
      },
    },
    whip: {
      // a round going by faster than its own sound
      n: 4,
      make(rate, r) {
        const a = shaped(
            sift(hiss(rate, 0.3, r), rate, 'band', t => 5200 - 9000 * t, 1),
            rate,
            t => 0.35 * Math.exp(-t / 0.05),
          ),
          n = Math.round(rate * 0.0009);
        for (let i = 0; i < n * 2; i++) a[i] += 1 - i / n;
        return sift(a, rate, 'high', 500);
      },
    },
    boom: {
      n: 2,
      make(rate, r) {
        const a = shaped(
            sift(hiss(rate, 4, r), rate, 'low', t => 90 + 7000 * Math.exp(-t / 0.09)),
            rate,
            t => Math.min(1, t * 900) * (Math.exp(-t / 0.16) + 0.3 * Math.exp(-t / 0.9)),
          ),
          low = blank(rate, 4);
        let ph = 0;
        for (let i = 0; i < low.length; i++) {
          const t = i / rate;
          ph += (TAU * (30 + 75 * Math.exp(-t / 0.12))) / rate;
          low[i] = Math.sin(ph) * Math.exp(-t / 0.38);
        }
        mix(level(a), low, 0.9);
        // the rumble comes back off the slopes, and what went up comes down
        mix(
          a,
          shaped(sift(hiss(rate, 4, r), rate, 'low', 130, 0.9), rate, t => sstep(0.15, 0.6, t) * Math.exp(-t / 1.1) * (0.7 + 0.3 * Math.sin(t * 9))),
          2.6,
        );
        grains(a, rate, r, 60, u => 0.5 + u * u * 2.6, 500, 3800, 0.005, 0.22);
        return shaped(a, rate, t => clamp((4 - t) * 2, 0, 1));
      },
    },
    // ---- Animals ----
    bark: {
      n: 4,
      make(rate, r) {
        const a = blank(rate, 0.3),
          f0 = 330 + r() * 90,
          len = 0.15 + r() * 0.05;
        let ph = 0;
        for (let i = 0; i < a.length; i++) {
          const t = i / rate,
            u = t / len;
          ph = (ph + (f0 * (0.75 + 0.6 * Math.sin(Math.PI * Math.min(1, u * 1.1)))) / rate) % 1;
          a[i] = u > 1 ? 0 : ((1 - 2 * ph) * 0.7 + (r() * 2 - 1) * 0.5) * Math.min(1, u * 14) * (1 - u) ** 0.7;
        }
        const o = sift(a, rate, 'band', t => 650 + 500 * Math.sin((Math.PI * Math.min(t, len)) / len), 2.5);
        mix(o, sift(a, rate, 'band', 1650, 3), 0.7);
        return mix(o, sift(a, rate, 'band', 2900, 3), 0.3);
      },
    },
    pant: {
      n: 3,
      make(rate, r) {
        const a = hiss(rate, 1.5, r),
          w = 3.8 + r() * 0.8;
        return shaped(
          sift(a, rate, 'band', t => ((t * w) % 1 < 0.5 ? 1500 : 950), 1.6),
          rate,
          t => Math.abs(Math.sin(Math.PI * t * w * 2)) ** 1.5 * ((t * w) % 1 < 0.5 ? 1 : 0.6) * Math.min(1, t * 6, (1.5 - t) * 4),
        );
      },
    },
    crow: {
      n: 3,
      make(rate, r) {
        const calls = 2 + Math.floor(r() * 2),
          a = blank(rate, calls * 0.52),
          f0 = 480 + r() * 80;
        let ph = 0;
        for (let i = 0; i < a.length; i++) {
          const u = ((i / rate) % 0.52) / 0.3;
          ph = (ph + (f0 * (1.08 - 0.22 * u) * (1 + 0.05 * Math.sin((i / rate) * 420))) / rate) % 1;
          a[i] = u > 1 ? 0 : (1 - 2 * ph + (r() - 0.5) * 0.9) * Math.min(1, u * 9, (1 - u) * 5);
        }
        return mix(sift(a, rate, 'band', 1250, 2.2), sift(a, rate, 'band', 2300, 3), 0.6);
      },
    },
    chickadee: {
      n: 4,
      make(rate, r) {
        const a = blank(rate, 1.25),
          dees = 2 + Math.floor(r() * 4),
          f = 3500 + r() * 300;
        const note = (at, len, f1, f2, k, rough) => {
          let ph = 0;
          for (let i = 0; i < len * rate; i++) {
            const u = i / (len * rate);
            ph += (TAU * lerp(f1, f2, u)) / rate;
            a[Math.floor(at * rate) + i] += Math.sin(ph) * Math.sin(Math.PI * u) * k * (rough ? 0.5 + 0.5 * Math.sin((i / rate) * TAU * 420) : 1);
          }
        };
        note(0, 0.06, 7200, 6300, 0.5);
        note(0.09, 0.07, 6500, 4600, 0.7);
        for (let i = 0; i < dees; i++) note(0.2 + i * 0.17, 0.13, f, f * 0.97, 1, true);
        return a;
      },
    },
    owl: {
      // a great horned owl: who's awake, me too
      n: 2,
      make(rate, r) {
        const a = blank(rate, 2.9),
          f0 = 300 + r() * 40;
        for (const [at, len, k] of [
          [0, 0.22, 0.7],
          [0.36, 0.16, 0.6],
          [0.6, 0.42, 1],
          [1.45, 0.4, 0.95],
          [2.25, 0.45, 0.9],
        ]) {
          let ph = 0;
          for (let i = 0; i < len * rate; i++) {
            const u = i / (len * rate);
            ph += (TAU * f0 * (1 + 0.05 * Math.sin(Math.PI * u))) / rate;
            a[Math.floor(at * rate) + i] += (Math.sin(ph) + 0.12 * Math.sin(2 * ph)) * Math.sin(Math.PI * u) ** 0.7 * k;
          }
        }
        return mix(a, sift(hiss(rate, 2.9, r), rate, 'band', 330, 3), 0.01);
      },
    },
    // ---- Work ----
    chop: {
      n: 3,
      make(rate, r) {
        const a = shaped(sift(hiss(rate, 0.45, r), rate, 'band', 1700, 0.6), rate, t => Math.exp(-t / 0.014));
        ring(a, rate, 0, 0.9, [
          [210 + r() * 40, 1, 0.03],
          [470, 0.6, 0.02],
          [980, 0.35, 0.012],
        ]);
        return grains(a, rate, r, 10, u => 0.03 + u * 0.12, 900, 3600, 0.004, 0.5);
      },
    },
    hammer: {
      n: 3,
      make: (rate, r) =>
        ring(
          shaped(sift(hiss(rate, 0.35, r), rate, 'high', 2500), rate, t => 0.5 * Math.exp(-t / 0.004)),
          rate,
          0,
          1,
          [
            [330, 0.8, 0.014],
            [1720 + r() * 260, 0.5, 0.022],
            [3650, 0.3, 0.012],
          ],
        ),
    },
    // ---- What goes on and on ----
    wind: {
      n: 1,
      loop: true,
      make(rate, r) {
        const a = mix(
          sift(hiss(rate, 11, r), rate, 'low', t => 260 + 120 * Math.sin(t * 0.9)),
          sift(hiss(rate, 11, r), rate, 'band', t => 480 + 170 * Math.sin(t * 0.6 + 1), 2.2),
          0.35,
        );
        return seamless(a, rate, 1.5);
      },
    },
    rustle: {
      // dry fall leaves still on the branch
      n: 1,
      loop: true,
      make(rate, r) {
        const a = shaped(
          sift(sift(hiss(rate, 9, r), rate, 'high', 1900), rate, 'low', 6500),
          rate,
          t => 0.55 + 0.28 * Math.sin(t * 1.7) + 0.17 * Math.sin(t * 4.3 + 2),
        );
        return seamless(
          grains(a, rate, r, 500, u => u * 8.9, 2200, 6500, 0.004, 1.1),
          rate,
          1.5,
        );
      },
    },
    drone: {
      // four small rotors, never quite in step
      n: 1,
      loop: true,
      make(rate, r) {
        const a = sift(hiss(rate, 5, r), rate, 'band', 2600, 0.6).map(v => v * 0.18);
        for (const f of [188, 193, 201, 207]) {
          let ph = r();
          for (let i = 0; i < a.length; i++) {
            const t = i / rate;
            ph += (f * (1 + 0.012 * Math.sin(t * 5.1 + f) + 0.007 * Math.sin(t * 13 + f * 2))) / rate;
            for (let k = 1; k < 13; k++) a[i] += (Math.sin(TAU * ph * k) * 0.09) / Math.sqrt(k);
          }
        }
        return seamless(a, rate, 0.6);
      },
    },
    fizz: {
      // smoke pouring out of a can
      n: 1,
      loop: true,
      make: (rate, r) =>
        seamless(
          shaped(sift(hiss(rate, 5, r), rate, 'band', 3100, 0.8), rate, t => 0.8 + 0.12 * Math.sin(t * 23) + 0.08 * Math.sin(t * 61 + 1)),
          rate,
          0.6,
        ),
    },
    creek: {
      n: 1,
      loop: true,
      make(rate, r) {
        const a = mix(sift(hiss(rate, 8, r), rate, 'band', 700, 0.5), sift(hiss(rate, 8, r), rate, 'band', 2300, 0.7), 0.35);
        for (let j = 0; j < 420; j++) {
          const o = Math.floor(r() * 7.9 * rate),
            f = 320 + r() * r() * 1500,
            len = 0.01 + r() * 0.035;
          let ph = 0;
          for (let i = 0; i < rate * len * 4 && i + o < a.length; i++) {
            const t = i / rate;
            ph += (TAU * f * (1 + t * 6)) / rate;
            a[i + o] += Math.sin(ph) * Math.exp(-t / len) * Math.min(1, t * 400) * 0.16 * r();
          }
        }
        return seamless(a, rate, 1);
      },
    },
    crickets: {
      // it is late October: a few, and slow with the cold
      n: 1,
      loop: true,
      make(rate, r) {
        const a = blank(rate, 9);
        for (let c = 0; c < 7; c++) {
          const f = 3900 + r() * 900,
            every = 0.62 + r() * 0.5,
            k = 0.25 + r() * 0.75,
            pulses = 3 + Math.floor(r() * 2);
          for (let at = r() * every; at < 8.8; at += every * (0.97 + r() * 0.06))
            for (let p = 0; p < pulses; p++) {
              const o = Math.floor((at + p * 0.038) * rate);
              for (let i = 0; i < rate * 0.022 && o + i < a.length; i++)
                a[o + i] += Math.sin((TAU * f * i) / rate) * Math.sin((Math.PI * i) / (rate * 0.022)) * k;
            }
        }
        return seamless(a, rate, 0.6);
      },
    },
    fire: {
      n: 1,
      loop: true,
      make(rate, r) {
        const a = shaped(sift(hiss(rate, 7, r), rate, 'low', 320), rate, t => 1.2 + 0.5 * Math.sin(t * 5) * Math.sin(t * 2.3));
        return seamless(
          grains(a, rate, r, 110, u => u * 6.8, 900, 4800, 0.003, 1.5),
          rate,
          0.8,
        );
      },
    },
    rain: {
      // drops on leaves, more than anyone could count
      n: 1,
      loop: true,
      make(rate, r) {
        const a = shaped(sift(sift(hiss(rate, 7, r), rate, 'high', 700), rate, 'low', 7000), rate, t => 0.5 + 0.04 * Math.sin(t * 2.1));
        return seamless(
          grains(a, rate, r, 900, u => u * 6.8, 1500, 6000, 0.003, 0.9),
          rate,
          1.2,
        );
      },
    },
    thunder: {
      n: 1,
      make(rate, r) {
        const a = shaped(
          sift(hiss(rate, 7, r), rate, 'low', t => 60 + 260 * Math.exp(-t / 0.9)),
          rate,
          t => Math.min(1, t * 6) * (0.65 + 0.35 * Math.sin(t * 5.3) * Math.sin(t * 2.1)) * Math.exp(-t / 1.6),
        );
        for (let i = 0, n = Math.round(rate * 0.3); i < n; i++) a[a.length - 1 - i] *= i / n;
        return a;
      },
    },
    engine: {
      // a diesel ticking over: 26 strokes a second, no two alike. Played faster as it speeds up
      n: 1,
      loop: true,
      make(rate, r) {
        const a = blank(rate, 3),
          beat = rate / 26,
          k = Array.from({ length: 8 }, () => 0.75 + r() * 0.5);
        for (let i = 0; i < a.length; i++) {
          const n = Math.floor(i / beat),
            t = (i - n * beat) / rate;
          a[i] = (Math.sin(TAU * 78 * t) * Math.exp(-t / 0.013) + (r() * 2 - 1) * 0.35 * Math.exp(-t / 0.004)) * k[n % 8];
        }
        return mix(sift(sift(a, rate, 'low', 1500), rate, 'high', 32), sift(hiss(rate, 3, r), rate, 'band', 300, 0.8), 0.12);
      },
    },
  };
  // The samples of one version of a sound, at full height. The same every time
  function soundOf(name, i, rate) {
    return level(SOUNDS[name].make(rate, mulberry([...name].reduce((s, c) => s * 31 + c.charCodeAt(0), i * 977 + 5) | 0)));
  }
  return { SOUNDS, soundOf };
})();
