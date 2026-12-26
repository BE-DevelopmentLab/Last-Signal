// "Waterfall": the living room, the news on the television, and the message in the family's chat. The room, the hand and the footage were
// rendered with light paths by our own scripts (art/blender/waterfall.py, phonehand.py, kyiv.py) and are in waterfall-data.js as pictures.
// Here they become a scene: layers over the page, with the television and the phone's screen drawn live. Until the pictures
// have come, or with ?plain, the older scene in 3D (phoneInHand in home.js) stands in. The words of the chat are CHAT.

// ---- The family's chat ----
// [day, who, when, what]. Everyone's own words stand on the right when they are the one you play
const CHAT_NAME = 'The Family',
  CHAT = [
    ['Sunday', 'rachel', '7:02 PM', 'Radio check was good. We had Derek at 40 miles, clear as a bell.'],
    ['', 'brad', '7:05 PM', 'Good. Same time next Sunday. Nothing in writing about where.'],
    ['', 'derek', '7:11 PM', 'I bought 60 lb of rice.'],
    ['', 'amanda', '7:12 PM', 'He did. It is in my closet.'],
    ['', 'jake', '7:20 PM', 'New tires on both trucks. I filled six cans of diesel, they are in the shed.'],
    ['', 'emily', '7:31 PM', 'Trauma bags are packed, one for each car. Please stop using them for band-aids.'],
    ['Yesterday', 'brad', '6:40 AM', 'Ruck check this weekend. If you cannot carry it for an hour, it is too heavy.'],
    ['', 'rachel', '6:52 AM', 'And if the phones go dead?'],
    ['', 'brad', '6:54 AM', 'Then nobody waits for anybody. Everyone drives. You all know where.'],
    ['', 'emily', '6:58 AM', 'My family’s old place is ready. The well works and the woodshed is full.'],
    ['', 'derek', '7:03 AM', 'One word from any of us and we go. No calls, no questions.'],
    ['', 'amanda', '7:04 AM', 'Tank never under half. I mean you, Derek.'],
    ['Today', 'amanda', '3:58 PM', 'Is everyone seeing this? Kyiv.'],
    ['', 'jake', '4:03 PM', 'On at the shop too. Nobody is working.'],
    ['', 'MATE', '4:10 PM', 'AWAY'],
    ['', 'HERO', '4:12 PM', 'Home now, watching it. I will go over the storeroom again.'],
  ],
  // whoever you are married to is at work, and will drive from there
  AWAY = {
    emily: 'I am at the ER until 7. My bag is in the car. If it comes to that, I go from here.',
    brad: 'On shift until 6. My bag is in the trunk. If it comes to that, I go from here.',
    derek: 'Two hours from home. My bag is in the truck. If it comes to that, I go from here.',
    amanda: 'At the office until 6. My bag is under the desk. If it comes to that, I go from here.',
    jake: 'At the shop until 6. My bag is behind the seat. If it comes to that, I go from here.',
    rachel: 'Parents’ night at school. My bag is in the car. If it comes to that, I go from here.',
  },
  SPOUSE = { emily: 'brad', brad: 'emily', derek: 'amanda', amanda: 'derek', jake: 'rachel', rachel: 'jake' },
  CHAT_TINT = { emily: '#a3376b', brad: '#2b56b8', derek: '#34743a', amanda: '#8a4fb0', jake: '#b3541e', rachel: '#167a83' };
const chatFrom = hero => (hero === 'derek' ? 'brad' : 'derek'),
  chatOf = hero => [
    ...CHAT.filter(m => !(m[1] === SPOUSE[hero] && m[2] === '4:03 PM')).map(([day, who, when, what]) => {
      const id = who === 'HERO' ? hero : who === 'MATE' ? SPOUSE[hero] : who;
      return { day, who: id, when, what: what === 'AWAY' ? AWAY[id] : what };
    }),
    { day: '', who: chatFrom(hero), when: '4:46 PM', what: 'waterfall' },
  ];

// ---- The phone's screen, 540 by 1140. stage: 0 dark, 1 locked, 2 the message on it, 3 the chat. up: how far the chat is scrolled back ----
const CHAT_VIEW = { top: 178, foot: 1040, wide: 372 };
function drawPhone(c, stage, hero, up = 0) {
  const w = 540,
    h = 1140,
    font = (px, k = 400) => (c.font = `${k} ${px}px Overpass, "Segoe UI", Roboto, Arial, sans-serif`),
    box = (x, y, a, b, r, fill) => {
      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(x + r, y);
      c.arcTo(x + a, y, x + a, y + b, r);
      c.arcTo(x + a, y + b, x, y + b, r);
      c.arcTo(x, y + b, x, y, r);
      c.arcTo(x, y, x + a, y, r);
      c.fill();
    },
    text = (s, x, y, px, k, fill, align = 'left') => {
      font(px, k);
      c.fillStyle = fill;
      c.textAlign = align;
      c.fillText(s, x, y);
    },
    face = (id, x, y, r) => {
      c.fillStyle = CHAT_TINT[id];
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
      text(first(id)[0], x, y + r * 0.36, r, 600, '#fff', 'center');
    },
    // the top of any phone: the time, bars, the battery
    status = (time, ink) => {
      text(time, 62, 50, 25, 600, ink);
      c.fillStyle = ink;
      for (let i = 0; i < 4; i++) c.fillRect(410 + i * 8, 50 - 7 - i * 4, 5, 7 + i * 4);
      c.strokeStyle = ink;
      c.lineWidth = 2;
      c.strokeRect(452, 32, 36, 18);
      c.fillRect(455, 35, 21, 12);
      c.fillRect(490, 37, 3, 8);
    };
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#050607';
  c.fillRect(0, 0, w, h);
  if (stage === 1 || stage === 2) {
    const g = c.createLinearGradient(0, 0, 0, h);
    for (const [k, col] of [
      [0, '#16263a'],
      [0.42, '#4d5a74'],
      [0.62, '#c08a6a'],
      [0.7, '#e3b183'],
    ])
      g.addColorStop(k, col);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    // ridges at evening, one behind another
    for (let i = 0; i < 5; i++) {
      c.fillStyle = ['#8d7f8b', '#6a6a7e', '#4a5268', '#2c3649', '#141b27'][i];
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x += 6)
        c.lineTo(
          x,
          720 + i * 78 + Math.sin(x * (0.007 + i * 0.002) + i * 2.1) * (46 - i * 5) + Math.sin(x * 0.031 + i) * 7 + Math.sin(x * 0.083 + i * 4) * 2.4,
        );
      c.lineTo(w, h);
      c.fill();
    }
    status('', '#fff');
    text('Thursday, January 21', w / 2, 176, 27, 500, 'rgba(255,255,255,.92)', 'center');
    text('4:46', w / 2, 312, 138, 300, '#fff', 'center');
    box(w / 2 - 82, h - 22, 164, 6, 3, 'rgba(255,255,255,.85)');
  }
  if (stage === 2) {
    box(20, 392, w - 40, 142, 32, 'rgba(236,239,243,.93)');
    // a speech bubble on blue, drawn here
    box(42, 424, 76, 76, 20, '#3a76f0');
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(80, 460, 22, 0, 7);
    c.fill();
    c.beginPath();
    c.moveTo(60, 466);
    c.lineTo(56, 486);
    c.lineTo(76, 481);
    c.fill();
    text(CHAT_NAME, 138, 438, 27, 700, '#14181b');
    text('Signal, now', w - 44, 436, 20, 400, '#6c757e', 'right');
    text(`${first(chatFrom(hero))}: waterfall`, 138, 482, 29, 400, '#14181b');
  }
  if (stage !== 3) return 0;
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, w, h);
  // the talk itself, laid out from the top, then moved up by as much as it is too long
  const L = [],
    { top, foot, wide } = CHAT_VIEW,
    M = chatOf(hero);
  let y = 0,
    last = null;
  for (const m of M) {
    if (m.day) {
      y += 26;
      L.push({ y: y + 22, day: m.day });
      y += 46;
      last = null;
    }
    const big = m.what === 'waterfall',
      mine = m.who === hero,
      px = 26;
    font(px);
    const lines = [''];
    for (const word of m.what.split(' ')) {
      const s = lines[lines.length - 1];
      if (s && c.measureText(s + ' ' + word).width > wide - 40) lines.push(word);
      else lines[lines.length - 1] = s ? s + ' ' + word : word;
    }
    const named = !mine && last !== m.who,
      timeW = 92,
      end = c.measureText(lines[lines.length - 1]).width,
      drop = end + timeW > wide - 40 ? 24 : 0, // the time goes under the words if there is no room beside them
      bw = Math.max(...lines.map(s => c.measureText(s).width), drop ? 0 : end + timeW, named ? 130 : 0) + 40,
      bh = lines.length * 33 + 26 + (named ? 30 : 0) + drop;
    y += last === m.who ? 5 : 14;
    L.push({ y, m, lines, named, mine, bw, bh, big });
    y += bh;
    last = m.who;
  }
  const over = Math.max(0, y + 18 - (foot - top)),
    move = top - over + Math.min(over, up);
  c.save();
  c.beginPath();
  c.rect(0, top, w, foot - top);
  c.clip();
  for (const q of L) {
    const at = q.y + move;
    if (at > foot || at + (q.bh || 30) < top) continue;
    if (q.day) {
      text(q.day, w / 2, at, 21, 500, '#7a838b', 'center');
      continue;
    }
    const x = q.mine ? w - 20 - q.bw : 74;
    if (!q.mine && q.named) face(q.m.who, 42, at + 24, 21);
    box(x, at, q.bw, q.bh, 24, q.mine ? '#2c6bed' : '#e9e9ec');
    if (q.named) text(first(q.m.who), x + 20, at + 32, 21, 700, CHAT_TINT[q.m.who]);
    q.lines.forEach((s, i) => text(s, x + 20, at + 36 + (q.named ? 30 : 0) + i * 33, 26, 400, q.mine ? '#fff' : '#16191c'));
    text(q.m.when, x + q.bw - 18, at + q.bh - 13, 17, 400, q.mine ? 'rgba(255,255,255,.75)' : '#767d85', 'right');
  }
  c.restore();
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, w, top);
  status('4:46', '#14181b');
  c.strokeStyle = '#2c6bed';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(36, 104);
  c.lineTo(22, 122);
  c.lineTo(36, 140);
  c.stroke();
  box(56, 92, 60, 60, 30, '#d4e0fb');
  c.fillStyle = '#2b56b8';
  for (const [x, yy, r] of [
    [78, 116, 7],
    [95, 116, 7],
  ]) {
    c.beginPath();
    c.arc(x, yy, r, 0, 7);
    c.fill();
    c.beginPath();
    c.ellipse(x, yy + 18, r + 3.5, r + 1, 0, Math.PI, 0);
    c.fill();
  }
  text(CHAT_NAME, 132, 118, 29, 700, '#14181b');
  text('6 members', 132, 146, 20, 400, '#6c757e');
  c.fillStyle = '#e3e6e9';
  c.fillRect(0, top - 2, w, 2);
  c.fillRect(0, foot, w, 1);
  box(24, foot + 18, w - 104, 54, 27, '#eef0f2');
  text('Signal message', 50, foot + 53, 24, 400, '#8a939b');
  c.strokeStyle = '#4a5259';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(w - 46, foot + 30);
  c.lineTo(w - 46, foot + 60);
  c.moveTo(w - 61, foot + 45);
  c.lineTo(w - 31, foot + 45);
  c.stroke();
  box(w / 2 - 82, h - 18, 164, 6, 3, '#14181b');
  return over;
}

// ---- The news. The channel is made up ----
const NEWS = {
  name: 'MERIDIAN 24',
  ticker: [
    'NATO ministers called to an emergency session tonight',
    'Oil passes $160 a barrel',
    'Phone and power failures reported in Estonia and Poland',
    'New York markets halted for a second time today',
    'State Department: Americans in the region should leave by any means',
    'Pentagon will not comment on ships reported off Taiwan',
  ],
  // where Ukraine is on the map: east and north, in degrees
  land: '23.6,51.5 25.3,51.9 27.2,51.7 29.2,51.4 30.6,51.3 30.9,52.1 31.8,52.1 33.8,52.35 34.4,51.8 35.1,51.2 36.6,50.3 38,49.9 39.2,49.8 40.1,49.6 39.7,48.6 39.8,47.9 38.3,47.6 38.2,47.1 36.8,46.7 35.3,46.3 35.2,45.6 36.5,45.4 35.4,45 33.8,44.4 32.5,45.35 33.6,46 32,46.2 31.5,46.6 30.8,46.5 29.7,45.3 28.3,45.5 28.9,46.4 30,46.4 29.9,47 29.1,47.9 28.2,48.2 26.7,48.3 24.9,47.7 22.9,48 22.2,48.4 22.6,49.1 23.9,50.5',
};
const REEL = [
  // what is shown, for how many seconds, and the words under it
  { k: 'city', secs: 6.2, line: 'Government leaves the capital. Fires across the city', tag: 'KYIV, UKRAINE' },
  { k: 'street', secs: 6.4, line: 'Russian armor on the main boulevard since noon', tag: 'KYIV, UKRAINE' },
  { k: 'map', secs: 5.4, line: 'Two columns met west of the city overnight', tag: '' },
];
function reelAt(s) {
  const all = REEL.reduce((a, q) => a + q.secs, 0);
  s %= all;
  for (const q of REEL) {
    if (s < q.secs) return { q, s };
    s -= q.secs;
  }
}
// One picture of the broadcast, 960 by 540. Gives back how bright it is, for the light in the room
function drawNews(c, s, pic) {
  const { q, s: u } = reelAt(s),
    W_ = 960,
    H_ = 540,
    rnd = i => {
      const x = Math.sin(i * 127.1) * 43758.5453;
      return x - Math.floor(x);
    },
    label = (t, x, y, px, k, fill, align = 'left') => {
      c.font = `${k} ${px}px Overpass, "Segoe UI", Roboto, Arial, sans-serif`;
      c.textAlign = align;
      c.fillStyle = fill;
      c.fillText(t, x, y);
    };
  c.textBaseline = 'alphabetic';
  c.save();
  let light = 0.7;
  if (q.k === 'map') {
    const g = c.createLinearGradient(0, 0, 0, H_);
    g.addColorStop(0, '#0d1b2c');
    g.addColorStop(1, '#16304a');
    c.fillStyle = g;
    c.fillRect(0, 0, W_, H_);
    const z = 1 + u * 0.012,
      pt = (e, n) => [W_ / 2 + ((e - 31.2) * 41 + 8) * z, 200 - (n - 49.1) * 62 * z],
      shape = () => {
        c.beginPath();
        NEWS.land.split(' ').forEach((k, i) => c[i ? 'lineTo' : 'moveTo'](...pt(...k.split(',').map(Number))));
        c.closePath();
      };
    c.strokeStyle = '#ffffff0d';
    c.lineWidth = 1;
    for (let i = 0; i < 24; i++) {
      c.beginPath();
      c.moveTo(i * 44, 0);
      c.lineTo(i * 44, H_);
      c.moveTo(0, i * 44);
      c.lineTo(W_, i * 44);
      c.stroke();
    }
    c.lineJoin = 'round';
    shape();
    c.fillStyle = '#4c6a86';
    c.fill();
    c.save();
    shape();
    c.clip();
    // what is held, coming in from the north, the east and the south
    c.fillStyle = '#b3241fd0';
    c.beginPath();
    const k = clamp(u / 2.6, 0, 1);
    [
      [41, 44],
      [41, 53],
      [29, 53],
      [lerp(29.6, 29.5, k), lerp(51.4, 50.1, k)],
      [lerp(30.6, 30.3, k), lerp(51.3, 49.9, k)],
      [lerp(32, 31.4, k), lerp(51.6, 50, k)],
      [33.6, 50.1],
      [35.4, 48.7],
      [35, 47.6],
      [33, 47.1],
      [31.4, 46.8],
      [31, 44],
    ].forEach((a, i) => c[i ? 'lineTo' : 'moveTo'](...pt(...a)));
    c.fill();
    c.restore();
    shape();
    c.strokeStyle = '#dfe8f0';
    c.lineWidth = 2.5;
    c.stroke();
    const [x, y] = pt(30.5, 50.45),
      r = (u * 0.9) % 1;
    c.strokeStyle = `rgba(255,255,255,${1 - r})`;
    c.lineWidth = 3;
    c.beginPath();
    c.arc(x, y, 8 + r * 30, 0, 7);
    c.stroke();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(x, y, 7, 0, 7);
    c.fill();
    label('KYIV', x - 20, y + 9, 30, 700, '#fff', 'right');
    label('UKRAINE', ...pt(29.3, 48.6), 24, 600, '#ffffffb0', 'center');
    light = 0.42;
  } else if (pic[q.k]) {
    // held in the hand, from a long way off
    const z = 1.05 + u * (q.k === 'city' ? 0.012 : 0.004),
      jx = Math.sin(u * 1.7) * 3 + Math.sin(u * 5.3) * 0.9,
      jy = Math.sin(u * 2.3 + 1) * 2.2 + Math.sin(u * 7.1) * 0.7;
    c.translate(W_ / 2 + jx, H_ / 2 + jy);
    c.scale(z, z);
    c.translate(-W_ / 2, -H_ / 2);
    c.drawImage(pic[q.k], 0, 0, W_, H_);
    if (q.k === 'city') {
      // guns behind the hills, and smoke that goes on rising
      const f = Math.max(0, 1 - ((u + 0.4) % 2.1) * 5) + Math.max(0, 1 - ((u + 1.3) % 3.3) * 7) * 0.8;
      if (f > 0) {
        const x = 420 + 330 * rnd(Math.floor(u / 2.1) + 3),
          g = c.createRadialGradient(x, 300, 0, x, 300, 260);
        g.addColorStop(0, `rgba(255,214,150,${0.7 * f})`);
        g.addColorStop(1, 'rgba(255,170,90,0)');
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = g;
        c.fillRect(0, 0, W_, 316);
        c.globalCompositeOperation = 'source-over';
        light += 0.25 * f;
      }
    } else {
      const V_ = [
        ['tank', 0],
        ['tank', 13],
        ['truck', 25],
        ['tank', 38],
        ['truck', 50],
        ['truck', 60],
      ];
      for (const [k, back] of V_) {
        const x = 520 + (u * 7.4 - back) * 27,
          im = pic[k];
        if (!im || x < -320 || x > W_ + 40) continue;
        const dip = Math.sin(u * 9 + back) * 0.7,
          ground = k === 'tank' ? 271 : 260;
        // the shadow under it, then the thing, then what it throws up behind
        const g = c.createRadialGradient(x + 130, 0, 10, x + 130, 0, 150);
        g.addColorStop(0, 'rgba(8,9,11,.6)');
        g.addColorStop(1, 'rgba(8,9,11,0)');
        c.save();
        c.translate(0, 386);
        c.scale(1, 0.07);
        c.fillStyle = g;
        c.fillRect(x - 40, -160, 360, 320);
        c.restore();
        c.drawImage(im, x, 386 - ground * 0.52 + dip, 291, 166);
        for (let i = 0; i < 9; i++) {
          const a = (u * 0.8 + rnd(back + i)) % 1,
            r = 8 + a * 34;
          const m = c.createRadialGradient(0, 0, 0, 0, 0, r);
          m.addColorStop(0, `rgba(104,101,96,${0.3 * (1 - a)})`);
          m.addColorStop(1, 'rgba(104,101,96,0)');
          c.save();
          c.translate(x + 22 - a * 70, 372 - a * 34 - rnd(i) * 14);
          c.fillStyle = m;
          c.fillRect(-r, -r, r * 2, r * 2);
          c.restore();
        }
      }
      light = 0.85;
    }
  }
  c.restore();
  // what the channel lays over it
  if (q.tag) {
    c.fillStyle = 'rgba(8,16,28,.82)';
    c.fillRect(40, 66, 232, 32);
    label(q.tag, 52, 89, 21, 600, '#fff');
  }
  c.fillStyle = '#c4161c';
  c.fillRect(40, 30, 78, 32);
  label('LIVE', 79, 54, 23, 800, '#fff', 'center');
  label(NEWS.name, W_ - 40, 56, 27, 800, 'rgba(255,255,255,.9)', 'right');
  c.fillStyle = '#c4161c';
  c.fillRect(40, 382, 230, 31);
  label('BREAKING NEWS', 54, 405, 22, 800, '#fff');
  c.fillStyle = 'rgba(247,248,250,.97)';
  c.fillRect(40, 413, W_ - 80, 54);
  label('RUSSIAN FORCES TAKE KYIV', 56, 453, 38, 800, '#0d1724');
  c.fillStyle = 'rgba(12,26,45,.96)';
  c.fillRect(40, 467, W_ - 80, 33);
  label(q.line, 56, 490, 21, 500, '#fff');
  c.fillStyle = '#081222';
  c.fillRect(0, 508, W_, 32);
  const tape = NEWS.ticker.join('     •     ') + '     •     ';
  c.font = '500 19px Overpass, "Segoe UI", Roboto, Arial, sans-serif';
  const len = c.measureText(tape).width;
  for (let x = -((s * 74) % len) + 20; x < W_; x += len) label(tape, x, 531, 19, 500, '#dfe6ee');
  c.fillStyle = '#c4161c';
  c.fillRect(W_ - 112, 508, 112, 32);
  label('4:46 PM', W_ - 56, 531, 20, 700, '#fff', 'center');
  // a cut from one picture to the next is not quite clean
  if (u < 0.09) {
    c.fillStyle = 'rgba(255,255,255,.18)';
    c.fillRect(0, 0, W_, H_);
  }
  return light;
}

// ---- The layers ----
const REAL = { on: false, ready: null, pic: {}, talkAt: 0, chatUp: 0, pull: 0 };
// Fetches the pictures while the player still chooses who to be
function fetchWaterfall() {
  if (REAL.ready || /[?&]plain/.test(location.search)) return;
  REAL.ready = 'coming';
  const s = document.createElement('script');
  s.src = 'waterfall-data.js';
  s.onload = async () => {
    try {
      const names = ['room', 'tv', 'city', 'street', 'tank', 'truck'];
      await Promise.all(
        [...names, ...CAST].map(async k => {
          const im = new Image();
          im.src = WATERFALL.pics[k];
          await im.decode();
          REAL.pic[k] = im;
        }),
      );
      REAL.ready = 'yes';
    } catch (e) {
      REAL.ready = 'no';
    }
  };
  s.onerror = () => (REAL.ready = 'no');
  document.body.append(s);
}
// The transform that lays a flat w by h box on four corners of a picture (from the top left, clockwise)
function onCorners(w, h, q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q,
    dx1 = x1 - x2,
    dx2 = x3 - x2,
    dx3 = x0 - x1 + x2 - x3,
    dy1 = y1 - y2,
    dy2 = y3 - y2,
    dy3 = y0 - y1 + y2 - y3,
    d = dx1 * dy2 - dx2 * dy1,
    g = (dx3 * dy2 - dx2 * dy3) / d,
    k = (dx1 * dy3 - dx3 * dy1) / d,
    M = [x1 - x0 + g * x1, y1 - y0 + g * y1, 0, g, x3 - x0 + k * x3, y3 - y0 + k * y3, 0, k, 0, 0, 1, 0, x0, y0, 0, 1];
  for (let i = 0; i < 4; i++) {
    M[i] /= w;
    M[4 + i] /= h;
  }
  return `matrix3d(${M.map(v => +v.toFixed(9)).join(',')})`;
}
function openReal(hero) {
  if (REAL.ready !== 'yes') return false;
  const D = WATERFALL,
    el = $('real');
  if (!REAL.tv) {
    el.innerHTML = '<div id="rRoom"></div><div id="rPhone"></div>';
    REAL.tv = cvs(960, 540, () => {});
    REAL.scr = cvs(864, 1824, () => {});
    const lay = (up, im, w, h) => {
      im.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${h}px;transform-origin:0 0`;
      up.append(im);
      return im;
    };
    const [w, h] = D.size.room;
    lay($('rRoom'), REAL.pic.room, w, h);
    lay($('rRoom'), REAL.pic.tv, w, h).style.mixBlendMode = 'screen';
    const dim = lay($('rRoom'), document.createElement('i'), 960, 540); // a lit screen mirrors less
    dim.style.background = 'rgba(0,0,0,.62)';
    lay($('rRoom'), REAL.tv, 960, 540);
    REAL.tv.style.transform = onCorners(
      960,
      540,
      D.tv.map(([x, y]) => [x * w, y * h]),
    );
    dim.style.transform = REAL.tv.style.transform;
    REAL.tv.style.mixBlendMode = 'screen'; // what the glass mirrors stays
    lay($('rPhone'), REAL.scr, 540, 1140);
    const [a, b] = D.size.hand;
    REAL.scr.style.transform = onCorners(
      540,
      1140,
      D.phone.map(([x, y]) => [x * a, y * b]),
    );
    REAL.sheen = document.createElement('i');
    lay($('rPhone'), REAL.sheen, 540, 1140);
    REAL.sheen.id = 'rSheen';
    REAL.sheen.style.transform = REAL.scr.style.transform;
  }
  if (REAL.hero !== hero) {
    if (REAL.hero) REAL.pic[REAL.hero].remove();
    const im = REAL.pic[hero],
      [a, b] = D.size.hand;
    im.style.cssText = `position:absolute;left:0;top:0;width:${a}px;height:${b}px`;
    $('rPhone').append(im);
    REAL.hero = hero;
  }
  REAL.on = true;
  REAL.chatUp = REAL.pull = 0;
  REAL.key = '';
  el.hidden = false;
  return true;
}
function closeReal() {
  if (!REAL.on) return;
  REAL.on = false;
  $('real').hidden = true;
}
// Draws the scene. o: s seconds of news, zoom and dim of the room, blur, phone 0 to 1 (up in the hand), near (how close it is held), stage, up (the chat, scrolled back)
function drawReal(o) {
  const W_ = innerWidth,
    H_ = innerHeight,
    D = WATERFALL,
    [w, h] = D.size.room,
    k = Math.max(W_ / w, H_ / h) * o.zoom,
    tx = ((D.tv[0][0] + D.tv[2][0]) / 2) * w,
    ty = ((D.tv[0][1] + D.tv[2][1]) / 2) * h,
    // the set stays in the middle of what the black bars leave, without showing the edge of the picture
    x = clamp(W_ * 0.5 - tx * k + (o.x || 0), W_ - w * k, 0),
    y = clamp(H_ * 0.44 - ty * k + (o.y || 0), H_ - h * k, 0);
  const light = drawNews(REAL.tv.getContext('2d'), o.s, REAL.pic);
  $('rRoom').style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${k.toFixed(5)})`;
  $('rRoom').style.filter = o.blur > 0.05 ? `blur(${((o.blur * 9) / o.zoom).toFixed(2)}px) brightness(${(1 - 0.22 * o.blur).toFixed(3)})` : '';
  REAL.pic.tv.style.opacity = (light * (0.92 + 0.08 * Math.sin(o.s * 13) * Math.sin(o.s * 7.7))).toFixed(3);
  const P_ = $('rPhone');
  P_.hidden = !(o.phone > 0);
  if (P_.hidden) return;
  const u = o.phone * o.phone * (3 - 2 * o.phone),
    [a, b] = D.size.hand,
    mid = [(D.phone[0][0] + D.phone[2][0]) / 2, (D.phone[0][1] + D.phone[2][1]) / 2],
    tall = (D.phone[3][1] - D.phone[0][1]) * b,
    q = (H_ * lerp(0.74, 1.12, o.near || 0)) / tall,
    sway = [Math.sin(o.s * 1.13) * 3 + Math.sin(o.s * 2.7) * 1.1, Math.sin(o.s * 1.71) * 3.4 + Math.sin(o.s * 3.3) * 0.9],
    // held a little lower than the middle, and nearer the message the closer it comes
    py = H_ * lerp(0.47, 0.2, o.near || 0) + (1 - u) * H_ * 1.25;
  P_.style.transformOrigin = `${mid[0] * a}px ${mid[1] * b}px`;
  P_.style.transform = `translate(${(W_ * 0.5 - mid[0] * a + sway[0] + (1 - u) * W_ * 0.1).toFixed(2)}px,${(py - mid[1] * b + sway[1]).toFixed(2)}px) rotate(${((1 - u) * 16 - 1.2 + Math.sin(o.s * 0.9) * 0.35).toFixed(3)}deg) scale(${q.toFixed(5)})`;
  const c = REAL.scr.getContext('2d'),
    key = o.stage + ':' + Math.round(o.up || 0);
  if (key !== REAL.key) {
    REAL.key = key;
    c.setTransform(1.6, 0, 0, 1.6, 0, 0);
    REAL.over = drawPhone(c, o.stage, REAL.hero, o.up);
  }
  REAL.scr.style.filter = o.stage ? '' : 'brightness(.5)';
}
// The voice on the set, too low to make out. The words are under the picture
function newsVoice(s, loud) {
  if (s < REAL.talkAt && REAL.talkAt - s < 4) return;
  REAL.talkAt = s + tvVoice(loud) + 0.12;
}

// ---- The two shots, for PHONE_CALL in intro.js ----
const WATER_READ = { open: 2.6, scroll: [3.6, 9.4], end: 12.4 }; // seconds into the second shot: the chat opens, and what came before goes by
function waterfallShots() {
  const hero = HERO.id,
    you = first(hero),
    back = s => 1 - clamp((s - WATER_READ.scroll[0]) / (WATER_READ.scroll[1] - WATER_READ.scroll[0]), 0, 1);
  return [
    {
      real: s => {
        const u = clamp((s - 3) / 9, 0, 1),
          k = u * u * (3 - 2 * u);
        drawReal({ s, zoom: lerp(2.05, 1.06, k), blur: 0, phone: 0 });
        newsVoice(s, 0.16);
        if (s > 14.6 && !FILM.buzz) {
          FILM.buzz = true;
          phoneBuzz();
        }
      },
      secs: 15.8,
      drone: 0,
      wind: 0,
      cutOut: true,
      lines: [
        ['Television', 'We are looking at Kyiv, live. The government left the city in the night.'],
        ['Television', 'This is the main boulevard, a few minutes ago. That is Russian armor.'],
        ['Television', 'If you are just joining us: Russian forces have taken Kyiv.'],
      ],
    },
    {
      real: s => {
        drawReal({
          s: s + 15.8,
          zoom: 1.06 + 0.05 * clamp(s / 2, 0, 1),
          blur: clamp((s - 0.3) / 1.1, 0, 1),
          phone: clamp((s - 0.25) / 1.15, 0, 1),
          near: 0.62 * clamp((s - WATER_READ.open) / 1.2, 0, 1),
          stage: s < 0.7 ? 1 : s < WATER_READ.open ? 2 : 3,
          up: REAL.pull + (REAL.over || 0) * easy(back(s)),
        });
        newsVoice(s + 15.8, 0.07);
      },
      secs: WATER_READ.end,
      cut: true,
      cutOut: true,
      drone: 0.12,
      wind: 0,
      wheel: true,
    },
    {
      real: s => {
        const down = clamp((s - 3.6) / 0.8, 0, 1);
        drawReal({ s: s + 28.2, zoom: 1.11, blur: 1 - down, phone: 1 - down, near: lerp(0.62, 1, clamp(s / 0.7, 0, 1)), stage: 3, up: 0 });
        newsVoice(s + 28.2, 0.05);
      },
      secs: 4.9,
      cut: true,
      cutOut: true,
      drone: 0.35,
      wind: 0,
      lines: [[you, 'We need to leave.']],
    },
  ];
}
const easy = u => u * u * (3 - 2 * u);
// The wheel reads back through the chat. The scene waits meanwhile
addEventListener(
  'wheel',
  e => {
    const q = FILM.on && REAL.on && FILM.shots[FILM.i];
    if (!q || !q.wheel || FILM.s < WATER_READ.open) return;
    FILM.s = Math.max(WATER_READ.scroll[1], Math.min(FILM.s, WATER_READ.end - 3.5));
    REAL.pull = clamp(REAL.pull - e.deltaY * 0.8, 0, REAL.over || 0);
  },
  { passive: true },
);
