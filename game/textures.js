// Every surface texture in the game, drawn in code once at the start. Nothing is loaded from outside.
const vn = (x, y) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    a = x - i,
    b = y - j,
    h = (p, q) => {
      const s = Math.sin(p * 127.1 + q * 311.7) * 43758.5453;
      return s - Math.floor(s);
    },
    u = a * a * (3 - 2 * a),
    v = b * b * (3 - 2 * b);
  return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v);
};
const cvs = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  return c;
};
const texOf = (cv, rep) => {
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 4;
  if (rep) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rep[0], rep[1]);
  }
  return t;
};
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
function mottle(c, w, h, r, base, amp, cells = [4, 9, 21, 47, 101]) {
  // soft cloudy noise that repeats without a seam
  const im = c.createImageData(w, h),
    d = im.data,
    L = cells.map(n => {
      const a = new Float32Array(n * n);
      for (let i = 0; i < a.length; i++) a[i] = r();
      return a;
    }),
    row = new Float32Array(w * cells.length);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let s = 0,
        t = 0;
      for (let o = 0; o < cells.length; o++) {
        const n = cells[o],
          u = (x / w) * n,
          v = (y / h) * n,
          i = u | 0,
          j = v | 0,
          a = u - i,
          b = v - j,
          p = a * a * (3 - 2 * a),
          q = b * b * (3 - 2 * b),
          i1 = (i + 1) % n,
          j1 = (j + 1) % n,
          g = L[o],
          k = 1 / (1 + o * 0.55);
        s += k * ((g[j * n + i] * (1 - p) + g[j * n + i1] * p) * (1 - q) + (g[j1 * n + i] * (1 - p) + g[j1 * n + i1] * p) * q);
        t += k;
      }
      const v = (s / t - 0.5) * 2 * amp + (r() - 0.5) * amp * 0.5,
        k = (y * w + x) * 4;
      d[k] = base[0] * (1 + v);
      d[k + 1] = base[1] * (1 + v);
      d[k + 2] = base[2] * (1 + v * 0.92);
      d[k + 3] = 255;
    }
  c.putImageData(im, 0, 0);
}
const wrapDraw = (w, x, y, m, f) => {
  for (const a of x < m ? [0, w] : x > w - m ? [0, -w] : [0]) for (const b of y < m ? [0, w] : y > w - m ? [0, -w] : [0]) f(x + a, y + b);
};
function leafPath(c, L, wd, lobes) {
  c.beginPath();
  c.moveTo(0, 0);
  if (lobes) {
    const n = 3;
    for (let s = 1; s >= -1; s -= 2)
      for (let i = 0; i < n; i++) {
        const q = s > 0 ? i : n - 1 - i,
          a = (q + 0.35) / n,
          b = (q + 0.85) / n;
        if (s > 0) {
          c.quadraticCurveTo(L * a, wd * 1.25, L * b, wd * 0.35);
        } else {
          c.quadraticCurveTo(L * a, -wd * 1.25, L * (q / n), -wd * 0.3);
        }
        if (s > 0 && i === n - 1) c.lineTo(L * 1.08, 0);
      }
  } else {
    c.quadraticCurveTo(L * 0.45, wd * 1.5, L, 0);
    c.quadraticCurveTo(L * 0.45, -wd * 1.5, 0, 0);
  }
  c.closePath();
}
function groundTex(kind) {
  // the alpha channel holds height, so leaves and stones break the edges between surfaces
  const W0 = 1024,
    r = mulberry(kind.length * 91),
    cv = cvs(W0, W0, c => {
      if (kind === 'leaves') {
        mottle(c, W0, W0, r, [62, 49, 37], 0.5);
        for (let i = 0; i < 26000; i++) {
          const x = r() * W0,
            y = r() * W0,
            L = 4 + r() * r() * 9,
            a = r() * 6.28,
            q = i / 26000,
            h = [24, 27, 31, 20, 36, 16][(r() * 6) | 0] + r() * 6,
            s = 14 + r() * 24,
            l = 13 + q * 11 + r() * r() * 19;
          wrapDraw(W0, x, y, 16, (u, v) => {
            c.save();
            c.translate(u + 1.6, v + 1.8);
            c.rotate(a);
            leafPath(c, L, L * 0.36, i % 3 !== 0);
            c.fillStyle = 'rgba(18,12,8,.5)';
            c.fill();
            c.restore();
            c.save();
            c.translate(u, v);
            c.rotate(a);
            leafPath(c, L, L * 0.36, i % 3 !== 0);
            c.fillStyle = hsl(h, s, l);
            c.fill();
            c.strokeStyle = hsl(h, s, l * 1.4, 0.55);
            c.lineWidth = 0.7;
            c.beginPath();
            c.moveTo(0, 0);
            c.lineTo(L * 0.9, 0);
            c.stroke();
            c.restore();
          });
        }
        for (let i = 0; i < 240; i++) {
          const x = r() * W0,
            y = r() * W0,
            a = r() * 6.28,
            L = 16 + r() * 44;
          for (const [o, col, w] of [
            [1.6, 'rgba(15,10,8,.55)', 2.6],
            [0, hsl(28, 14, 26 + r() * 18), 2],
          ]) {
            c.strokeStyle = col;
            c.lineWidth = w;
            c.beginPath();
            c.moveTo(x + o, y + o);
            c.quadraticCurveTo(x + o + Math.cos(a) * L * 0.5 + 4, y + o + Math.sin(a) * L * 0.5 - 4, x + o + Math.cos(a) * L, y + o + Math.sin(a) * L);
            c.stroke();
          }
        }
      } else if (kind === 'dirt') {
        mottle(c, W0, W0, r, [98, 76, 57], 0.5);
        for (let i = 0; i < 70; i++) {
          const x = r() * W0,
            y = r() * W0,
            s = 20 + r() * 60;
          wrapDraw(W0, x, y, 80, (u, v) => {
            const g = c.createRadialGradient(u, v, 0, u, v, s);
            g.addColorStop(0, r() < 0.5 ? 'rgba(52,40,30,.22)' : 'rgba(168,144,112,.16)');
            g.addColorStop(1, 'rgba(90,70,50,0)');
            c.fillStyle = g;
            c.fillRect(u - s, v - s, s * 2, s * 2);
          });
        }
        for (let i = 0; i < 16000; i++) {
          const x = r() * W0,
            y = r() * W0,
            s = 0.6 + r() * r() * 2;
          c.fillStyle = hsl(24 + r() * 12, 12 + r() * 14, 16 + r() * 36, 0.75);
          c.fillRect(x, y, s, s);
        }
        for (let i = 0; i < 850; i++) {
          const x = r() * W0,
            y = r() * W0,
            s = 1.3 + r() * r() * 5,
            a = r() * 3,
            h = 26 + r() * 20,
            l = 26 + r() * 22;
          wrapDraw(W0, x, y, 9, (u, v) => {
            c.fillStyle = 'rgba(28,20,14,.5)';
            c.beginPath();
            c.ellipse(u + s * 0.4, v + s * 0.5, s * 1.1, s * 0.85, a, 0, 7);
            c.fill();
            const g = c.createRadialGradient(u - s * 0.3, v - s * 0.35, 0, u, v, s * 1.2);
            g.addColorStop(0, hsl(h, 9, l + 14));
            g.addColorStop(1, hsl(h, 11, l - 12));
            c.fillStyle = g;
            c.beginPath();
            c.ellipse(u, v, s, s * 0.76, a, 0, 7);
            c.fill();
          });
        }
        for (let i = 0; i < 260; i++) {
          const x = 12 + r() * 1000,
            y = 12 + r() * 1000;
          c.save();
          c.translate(x, y);
          c.rotate(r() * 6);
          leafPath(c, 6 + r() * 7, 3, i % 2);
          c.shadowColor = 'rgba(20,12,8,.6)';
          c.shadowBlur = 2;
          c.shadowOffsetX = c.shadowOffsetY = 1.5;
          c.fillStyle = hsl(24 + r() * 14, 34, 26 + r() * 16);
          c.fill();
          c.restore();
        }
      } else {
        mottle(c, W0, W0, r, [72, 74, 44], 0.45);
        for (let i = 0; i < 26000; i++) {
          const x = r() * W0,
            y = r() * W0,
            q = i / 26000,
            a = -1.57 + (r() - 0.5) * 2.6,
            L = 6 + r() * 12,
            dry = r() < 0.32,
            h = dry ? 42 + r() * 8 : 62 + r() * 22,
            s = dry ? 26 : 24 + r() * 10;
          c.strokeStyle = hsl(h, s, 14 + q * 20 + r() * 12, 0.85);
          c.lineWidth = 0.8 + r() * 0.9;
          const u = x + Math.cos(a) * L,
            v = y + Math.sin(a) * L;
          c.beginPath();
          c.moveTo(x, y);
          c.quadraticCurveTo(x + Math.cos(a) * L * 0.4, y - L * 0.6, u, v);
          c.stroke();
        }
        for (let i = 0; i < 700; i++) {
          c.save();
          c.translate(12 + r() * 1000, 12 + r() * 1000);
          c.rotate(r() * 6);
          leafPath(c, 6 + r() * 7, 2.7, i % 2);
          c.fillStyle = hsl(22 + r() * 16, 38, 22 + r() * 18);
          c.fill();
          c.restore();
        }
      }
    });
  const c = cv.getContext('2d'),
    im = c.getImageData(0, 0, W0, W0),
    d = im.data,
    out = new Uint8Array(d.length);
  for (let i = 0; i < d.length; i += 4) {
    out[i] = d[i];
    out[i + 1] = d[i + 1];
    out[i + 2] = d[i + 2];
    out[i + 3] = clamp((d[i] * 0.4 + d[i + 1] * 0.5 + d[i + 2] * 0.1) * 1.7, 0, 255);
  }
  const t = new THREE.DataTexture(out, W0, W0, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
function cutTex(w, h, f) {
  // a cut-out: empty parts take the average colour, so edges do not turn dark at a distance
  const cv = cvs(w, h, f),
    d = cv.getContext('2d').getImageData(0, 0, w, h).data,
    o = new Uint8Array(d.length);
  let s = [0, 0, 0],
    n = 0;
  for (let i = 0; i < d.length; i += 4)
    if (d[i + 3] > 200) {
      s[0] += d[i];
      s[1] += d[i + 1];
      s[2] += d[i + 2];
      n++;
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4,
        k = ((h - 1 - y) * w + x) * 4,
        a = d[i + 3];
      for (let j = 0; j < 3; j++) o[k + j] = a > 40 ? d[i + j] : s[j] / n;
      o[k + 3] = a;
    }
  return { w, h, d: o };
}
const sprayTex = seed =>
  cutTex(512, 512, c => {
    const r = mulberry(seed),
      twigs = [];
    c.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i - 4) * 0.36 + (r() - 0.5) * 0.2,
        L = 150 + r() * 80,
        x = 256 + Math.cos(a) * L,
        y = 330 + Math.sin(a) * L;
      c.strokeStyle = 'rgb(92,78,64)';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(256, 440);
      c.quadraticCurveTo(256 + Math.cos(a) * 40, 330, x, y);
      c.stroke();
      twigs.push([x, y, a]);
    }
    for (let i = 0; i < 230; i++) {
      const q = i / 230,
        t = twigs[(r() * 9) | 0],
        u = 0.12 + r() * 0.95,
        x = lerp(256, t[0], u) + (r() - 0.5) * 90,
        y = lerp(410, t[1], u) + (r() - 0.5) * 90,
        L = 30 + r() * 26,
        a = t[2] + (r() - 0.5) * 2.8;
      if (Math.hypot(x - 256, y - 262) > 215) continue;
      const l = 34 + q * 34 + r() * 18,
        h = 34 + (r() - 0.5) * 26;
      c.save();
      c.translate(x, y);
      c.rotate(a);
      leafPath(c, L, L * 0.27, i % 2);
      c.fillStyle = hsl(h, 16, l);
      c.fill();
      c.strokeStyle = hsl(h, 14, l * 0.72, 0.8);
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(L * 0.95, 0);
      c.stroke();
      c.restore();
    }
  });
const needleTex = () =>
  cutTex(256, 512, c => {
    const r = mulberry(8);
    c.lineCap = 'round';
    c.strokeStyle = 'rgb(82,68,54)';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(128, 505);
    c.lineTo(128, 20);
    c.stroke();
    for (let i = 0; i < 26; i++) {
      const y = 490 - i * 18,
        s = i % 2 ? 1 : -1,
        L = (1 - i / 29) * 100 + 14,
        x1 = 128 + s * L,
        y1 = y - L * 0.5;
      c.strokeStyle = 'rgb(88,74,58)';
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(128, y);
      c.lineTo(x1, y1);
      c.stroke();
      for (let k = 0; k < L * 1.25; k++) {
        const u = r(),
          x = lerp(128, x1, u),
          v = lerp(y, y1, u),
          a = r() * 6.28,
          n = 8 + r() * 8;
        c.strokeStyle = hsl(95 + r() * 30, 14, 34 + r() * 40, 0.95);
        c.lineWidth = 1.7;
        c.beginPath();
        c.moveTo(x, v);
        c.lineTo(x + Math.cos(a) * n, v + Math.sin(a) * n);
        c.stroke();
      }
    }
  });
function skins() {
  const R = (w, h, seed, f) => {
      const r = mulberry(seed);
      return cvs(w, h, c => f(c, r, w, h));
    },
    grime = (c, r, w, h, n, col, s = 30) => {
      for (let i = 0; i < n; i++) {
        const x = r() * w,
          y = r() * h,
          q = s * (0.3 + r()),
          g = c.createRadialGradient(x, y, 0, x, y, q);
        g.addColorStop(0, col);
        g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
        c.fillStyle = g;
        c.fillRect(x - q, y - q, q * 2, q * 2);
      }
    };
  const S = {};
  S.bark = R(256, 512, 3, (c, r, w, h) => {
    mottle(c, w, h, r, [142, 128, 112], 0.35);
    for (let i = 0; i < 520; i++) {
      const x = r() * w,
        y = r() * h,
        L = 20 + r() * 90;
      c.strokeStyle = i % 3 ? `rgba(46,38,32,${0.22 + r() * 0.4})` : `rgba(158,146,128,${0.15 + r() * 0.3})`;
      c.lineWidth = 1 + r() * 4;
      c.beginPath();
      c.moveTo(x, y);
      c.bezierCurveTo(x + (r() - 0.5) * 18, y + L * 0.3, x + (r() - 0.5) * 18, y + L * 0.7, x + (r() - 0.5) * 8, y + L);
      c.stroke();
    }
    grime(c, r, w, h, 14, 'rgba(92,106,58,.3)', 34);
  });
  S.plank = R(512, 512, 5, (c, r, w, h) => {
    mottle(c, w, h, r, [122, 100, 78], 0.2);
    for (let y = 0; y < h; y += 64) {
      const l = r() * 0.3;
      c.fillStyle = r() < 0.5 ? `rgba(40,28,20,${l})` : `rgba(190,164,130,${l * 0.6})`;
      c.fillRect(0, y, w, 64);
      for (let i = 0; i < 80; i++) {
        c.strokeStyle = r() < 0.6 ? `rgba(48,34,24,${0.1 + r() * 0.3})` : `rgba(196,172,140,${0.08 + r() * 0.2})`;
        c.lineWidth = 0.6 + r() * 1.6;
        const v = y + r() * 62;
        c.beginPath();
        c.moveTo(r() * w * 0.5 - 40, v);
        c.bezierCurveTo(w * 0.3, v + r() * 5 - 2, w * 0.6, v + r() * 5 - 2, w * (0.6 + r() * 0.5), v);
        c.stroke();
      }
      for (let i = 0; i < 2; i++) {
        const x = r() * w,
          v = y + 14 + r() * 36;
        c.fillStyle = 'rgba(46,30,20,.7)';
        c.beginPath();
        c.ellipse(x, v, 9, 5, 0, 0, 7);
        c.fill();
      }
      c.fillStyle = 'rgba(16,11,8,.9)';
      c.fillRect(0, y + 61, w, 4);
      c.fillStyle = 'rgba(214,190,156,.3)';
      c.fillRect(0, y + 1, w, 1.5);
      for (const x of [14, w - 14]) {
        c.fillStyle = 'rgba(40,30,26,.95)';
        c.beginPath();
        c.arc(x, y + 30, 3, 0, 7);
        c.fill();
      }
    }
    grime(c, r, w, h, 18, 'rgba(30,24,18,.25)', 70);
  });
  S.canvas = R(512, 512, 7, (c, r, w, h) => {
    mottle(c, w, h, r, [214, 210, 196], 0.1);
    for (let i = 0; i < 26; i++) {
      const x = r() * w;
      for (const [o, col] of [
        [0, 'rgba(30,30,24,.11)'],
        [5, 'rgba(255,255,240,.12)'],
      ]) {
        c.strokeStyle = col;
        c.lineWidth = 3 + r() * 8;
        c.beginPath();
        c.moveTo(x + o, -10);
        c.bezierCurveTo(x + o + 40 * (r() - 0.5), h * 0.3, x + o + 70 * (r() - 0.5), h * 0.7, x + o + 40 * (r() - 0.5), h + 10);
        c.stroke();
      }
    }
    for (let y = 0; y < h; y += 3) {
      c.fillStyle = `rgba(20,20,16,${0.03 + r() * 0.04})`;
      c.fillRect(0, y, w, 1);
    }
    grime(c, r, w, h, 26, 'rgba(70,56,40,.2)', 60);
    const g = c.createLinearGradient(0, h * 0.72, 0, h);
    g.addColorStop(0, 'rgba(70,54,38,0)');
    g.addColorStop(1, 'rgba(70,54,38,.55)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  S.dome = R(1024, 512, 9, (c, r, w, h) => {
    c.drawImage(S.canvas, 0, 0, w, h);
    for (const i of [1, 3, 5, 7]) {
      const x = (i * w) / 8;
      c.fillStyle = 'rgba(24,22,20,.42)';
      c.fillRect(x - 3, 0, 6, h);
      c.fillStyle = 'rgba(255,255,245,.22)';
      c.fillRect(x + 4, 0, 2, h);
    }
    const x = w * 0.25;
    c.strokeStyle = 'rgba(20,18,16,.75)';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(x - 52, h);
    c.bezierCurveTo(x - 50, h * 0.35, x - 26, h * 0.26, x, h * 0.26);
    c.bezierCurveTo(x + 26, h * 0.26, x + 50, h * 0.35, x + 52, h);
    c.stroke();
    c.fillStyle = 'rgba(16,15,14,.62)';
    c.beginPath();
    c.moveTo(x - 6, h);
    c.lineTo(x, h * 0.33);
    c.quadraticCurveTo(x + 40, h * 0.42, x + 46, h);
    c.fill();
    c.fillStyle = 'rgba(30,30,30,.5)';
    c.fillRect(w * 0.75 - 34, h * 0.4, 68, 60);
  });
  S.cloth = R(128, 128, 11, (c, r, w, h) => {
    mottle(c, w, h, r, [212, 210, 204], 0.16, [3, 7, 17, 40]);
    for (let y = 0; y < h; y += 2) {
      c.fillStyle = 'rgba(0,0,0,.05)';
      c.fillRect(0, y, w, 1);
    }
    for (let i = 0; i < 12; i++) {
      c.strokeStyle = i % 2 ? 'rgba(20,18,16,.18)' : 'rgba(255,255,250,.14)';
      c.lineWidth = 2 + r() * 3;
      const y = r() * h;
      c.beginPath();
      c.moveTo(0, y);
      c.quadraticCurveTo(w / 2, y + (r() - 0.5) * 40, w, y + (r() - 0.5) * 20);
      c.stroke();
    }
  });
  S.camo = R(128, 128, 13, (c, r, w, h) => {
    c.fillStyle = '#6f6a4e';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 54; i++) {
      c.fillStyle = ['#4b5036', '#3c3c2c', '#5b4e39', '#807a5e'][i % 4];
      c.beginPath();
      c.ellipse(r() * w, r() * h, 5 + r() * 12, 3 + r() * 6, r() * 3, 0, 7);
      c.fill();
    }
    for (let y = 0; y < h; y += 2) {
      c.fillStyle = 'rgba(0,0,0,.06)';
      c.fillRect(0, y, w, 1);
    }
  });
  S.rust = R(512, 512, 17, (c, r, w, h) => {
    mottle(c, w, h, r, [112, 124, 122], 0.14);
    for (let i = 0; i < 90; i++) {
      const x = r() * w,
        y = r() * h,
        s = 6 + r() * r() * 60;
      c.fillStyle = `rgba(${(96 + r() * 50) | 0},${(52 + r() * 22) | 0},${(28 + r() * 14) | 0},${0.25 + r() * 0.5})`;
      c.beginPath();
      for (let k = 0; k < 11; k++) {
        const a = (k / 11) * 6.28,
          q = s * (0.5 + r() * 0.6);
        c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
      }
      c.fill();
    }
    for (let i = 0; i < 130; i++) {
      const x = r() * w,
        y = r() * h;
      c.fillStyle = `rgba(88,48,28,${0.12 + r() * 0.3})`;
      c.fillRect(x, y, 1 + r() * 3, 16 + r() * 60);
    }
    grime(c, r, w, h, 30, 'rgba(48,38,28,.35)', 70);
  });
  S.rock = R(256, 256, 19, (c, r, w, h) => {
    mottle(c, w, h, r, [128, 124, 116], 0.42);
    for (let i = 0; i < 40; i++) {
      c.strokeStyle = `rgba(28,26,24,${0.15 + r() * 0.35})`;
      c.lineWidth = 0.6 + r() * 2;
      c.beginPath();
      let x = r() * w,
        y = r() * h;
      c.moveTo(x, y);
      for (let k = 0; k < 5; k++) c.lineTo((x += (r() - 0.5) * 60), (y += (r() - 0.5) * 60));
      c.stroke();
    }
    grime(c, r, w, h, 16, 'rgba(84,98,52,.5)', 34);
  });
  S.siding = R(256, 256, 29, (c, r, w, h) => {
    mottle(c, w, h, r, [214, 210, 200], 0.12);
    for (let y = 0; y < h; y += 16) {
      const g = c.createLinearGradient(0, y, 0, y + 16);
      g.addColorStop(0, 'rgba(20,18,16,.5)');
      g.addColorStop(0.18, 'rgba(255,255,250,.14)');
      g.addColorStop(1, 'rgba(60,50,40,.14)');
      c.fillStyle = g;
      c.fillRect(0, y, w, 16);
      for (let i = 0; i < 3; i++) {
        const x = r() * w;
        c.fillStyle = 'rgba(60,46,34,.5)';
        c.fillRect(x, y, 1, 16);
      }
      if (r() < 0.35) {
        c.fillStyle = `rgba(92,72,52,${0.15 + r() * 0.25})`;
        c.fillRect(r() * w, y + 1, 20 + r() * 70, 14);
      }
    }
    grime(c, r, w, h, 16, 'rgba(66,56,42,.3)', 44);
  });
  S.brick = R(256, 256, 31, (c, r, w, h) => {
    mottle(c, w, h, r, [150, 142, 130], 0.2);
    for (let y = 0, k = 0; y < h; y += 16, k++)
      for (let x = -16; x < w; x += 32) {
        c.fillStyle = hsl(12 + r() * 10, 26 + r() * 14, 27 + r() * 14);
        c.fillRect(x + (k % 2) * 16 + 1, y + 1, 30, 14);
      }
    grime(c, r, w, h, 18, 'rgba(30,26,22,.35)', 50);
  });
  S.shingle = R(256, 256, 37, (c, r, w, h) => {
    mottle(c, w, h, r, [120, 118, 114], 0.3);
    for (let y = 0, k = 0; y < h; y += 16, k++) {
      for (let x = -16; x < w; x += 16) {
        const l = 38 + r() * 26;
        c.fillStyle = hsl(30 + r() * 20, 5, l, 0.7);
        c.fillRect(x + (k % 2) * 8, y, 15, 15);
      }
      c.fillStyle = 'rgba(12,12,12,.55)';
      c.fillRect(0, y + 14, w, 2);
    }
    for (let i = 0; i < 500; i++) {
      c.fillStyle = `rgba(${r() < 0.5 ? '20,20,20' : '190,186,176'},.25)`;
      c.fillRect(r() * w, r() * h, 2, 1);
    }
    grime(c, r, w, h, 14, 'rgba(70,80,44,.4)', 40);
  });
  S.metal = R(256, 256, 41, (c, r, w, h) => {
    mottle(c, w, h, r, [158, 158, 152], 0.12);
    for (let x = 0; x < w; x += 16) {
      const g = c.createLinearGradient(x, 0, x + 16, 0);
      g.addColorStop(0, 'rgba(20,20,20,.45)');
      g.addColorStop(0.4, 'rgba(255,255,255,.2)');
      g.addColorStop(1, 'rgba(20,20,20,.25)');
      c.fillStyle = g;
      c.fillRect(x, 0, 16, h);
    }
    for (let i = 0; i < 90; i++) {
      c.fillStyle = `rgba(${(110 + r() * 40) | 0},${(58 + r() * 20) | 0},32,${0.12 + r() * 0.35})`;
      c.fillRect(r() * w, r() * h, 3 + r() * 12, 14 + r() * 70);
    }
  });
  S.window = R(128, 160, 43, (c, r, w, h) => {
    c.fillStyle = '#b9b3a4';
    c.fillRect(0, 0, w, h);
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#46535a');
    g.addColorStop(0.5, '#222b30');
    g.addColorStop(1, '#161b1f');
    c.fillStyle = g;
    c.fillRect(12, 12, w - 24, h - 24);
    c.fillStyle = 'rgba(190,206,210,.16)';
    c.beginPath();
    c.moveTo(20, 90);
    c.lineTo(70, 14);
    c.lineTo(96, 14);
    c.lineTo(30, 116);
    c.fill();
    c.fillStyle = '#a8a294';
    c.fillRect(w / 2 - 3, 12, 6, h - 24);
    c.fillRect(12, h / 2 - 3, w - 24, 7);
    grime(c, r, w, h, 8, 'rgba(60,48,36,.4)', 40);
  });
  S.boards = R(128, 160, 47, (c, r, w, h) => {
    c.fillStyle = '#1c1b1a';
    c.fillRect(0, 0, w, h);
    c.drawImage(S.plank, 0, 0, 256, 192, 4, 8, w - 8, 44);
    c.save();
    c.translate(w / 2, 80);
    c.rotate(0.12);
    c.drawImage(S.plank, 60, 192, 256, 192, -w / 2, -20, w, 42);
    c.restore();
    c.drawImage(S.plank, 100, 300, 256, 192, 4, 112, w - 8, 40);
  });
  S.door = R(96, 192, 53, (c, r, w, h) => {
    c.drawImage(S.plank, 0, 0, w, h);
    c.fillStyle = 'rgba(40,30,24,.45)';
    c.fillRect(0, 0, w, h);
    for (const [x, y, a, b] of [
      [14, 16, 30, 64],
      [52, 16, 30, 64],
      [14, 98, 30, 76],
      [52, 98, 30, 76],
    ]) {
      c.fillStyle = 'rgba(12,10,8,.5)';
      c.fillRect(x, y, a, b);
      c.fillStyle = 'rgba(200,180,150,.12)';
      c.fillRect(x + 3, y + 3, a - 5, b - 5);
    }
    c.fillStyle = '#b39a62';
    c.beginPath();
    c.arc(w - 9, h / 2 + 6, 4, 0, 7);
    c.fill();
  });
  S.skin = R(64, 64, 23, (c, r, w, h) => mottle(c, w, h, r, [198, 152, 122], 0.08, [3, 9, 20]));
  return S;
}
