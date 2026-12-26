// What they do to your radio at high alert. Rules only, no screen. Numbers in JAM and HOURS in data.js.
// Jamming: from one of the listening posts they drown one of your channels, or every channel in one part of the valley, for some hours.
// It ends when that post burns. Another channel, a clear line from high ground or a relay, the walkie-talkies (against one channel) and a runner get round it.
// The officer: whoever commands the valley (the colonel in named.js, then the major who follows him) learns at which hour you usually call.
// G.en.jam and G.en.habit are true. G.known.jam is what your people believe. G.calls is every call from camp, and whether a post heard it.
function fitJam(g) {
  const E = g.en;
  E.jam = E.jam || null;
  E.jamNext = E.jamNext || 0;
  E.habit = E.habit || null;
  g.calls = g.calls || [];
}
const JAMMED = { as: null }; // set for a moment to work something out from what your people believe
const sameAir = (a, b) => Math.abs(a - b) < 0.006;
// Decibels lost at a place, on a kind of radio and a channel
function jamAt(q, kind, freq) {
  const j = JAMMED.as ? JAMMED.as.jam : G.en.jam;
  if (!j) return 0;
  if (j.kind === 'channel') return kind === 'ham' && freq && sameAir(freq, j.freq) ? JAM.channel : 0;
  const d = dist(q, j);
  return d > j.r ? 0 : lerp(JAM.area[1], JAM.area[0], d / j.r);
}
// f, seen with the jamming your people know of in place of the real one
function asBelieved(f) {
  JAMMED.as = { jam: revealed_() ? G.en.jam : G.known.jam || null };
  try {
    return f();
  } finally {
    JAMMED.as = null;
  }
}
const revealed_ = () => typeof revealed === 'function' && revealed();
const freqOf = t => (keyOf(t.key) || {}).freq;
const livePosts = () => G.posts.filter(p => p.down < G.t);

function jamStart() {
  const E = G.en,
    used = [...new Set(G.teams.map(t => t.key).concat(G.key))].map(keyOf).filter(k => k && k.found && k.sec > JAM.used),
    marks = [...E.fixes, ...(E.spots || [])].filter(q => G.t - q.t < JAM.recent).sort((a, b) => b.t - a.t),
    posts = livePosts();
  if (!posts.length || !(used.length || marks.length)) return;
  const until = G.t + rr(...JAM.lasts);
  if (used.length && (!marks.length || R() < 0.5)) {
    const k = pick(used),
      p = pick(posts);
    E.jam = { kind: 'channel', freq: k.freq, post: p.id, t: G.t, until };
    truth(`${p.id} began to drown the channel "${k.name}" was sent on.`);
  } else {
    const q = marks[0],
      p = posts.sort((a, b) => dist(a, q) - dist(b, q))[0];
    E.jam = { kind: 'area', x: q.x, y: q.y, r: JAM.r, post: p.id, t: G.t, until };
    truth(`${p.id} began to drown every channel round ${locName(q)}, where they had last had a trace of you.`);
  }
}
function jamEnd(why) {
  G.en.jam = null;
  G.en.jamNext = G.t + rr(...JAM.every);
  truth(`The jamming stopped${why}.`);
}
// Every five minutes
function jamStep() {
  const E = G.en,
    j = E.jam;
  if (j) {
    if (!livePosts().some(p => p.id === j.post)) jamEnd(', because that post had burned');
    else if (G.t > j.until) jamEnd('');
  } else if (E.alert > JAM.from) {
    if (!E.jamNext) E.jamNext = G.t + rr(...JAM.first);
    else if (G.t > E.jamNext) jamStart();
  }
  jamHeard();
  // cut off by it, people who carry the key list turn to the next key, and with it to the next channel
  for (const t of G.teams) {
    const cut = E.jam && !atCamp(t) && t.radio === 'ham' && t.charge > 0 && E.jam.kind === 'channel' && sameAir(freqOf(t), E.jam.freq);
    if (!cut || !(t.sched || []).length) {
      t.jamT = 0;
      continue;
    }
    t.jamT = t.jamT || G.t;
    if (G.t - t.jamT < JAM.move) continue;
    t.key = t.sched.shift();
    t.ahead = true; // and stays on it when the others turn to it at six
    t.jamT = 0;
    observe(t, {
      kind: 'fact',
      x: t.x,
      y: t.y,
      say: 'NEW CHANNEL',
      text: `Our channel was drowned in noise, so we went on to the next key on the list, ${keyOf(t.key).name}.`,
    });
  }
}
// What the camp and the people outside notice of it
function jamHeard() {
  const j = G.en.jam,
    K = G.known,
    was = K.jam;
  if (campRadio()) {
    const here = j && (j.kind === 'channel' ? sameAir(j.freq, keyOf(G.key).freq) || G.teams.some(t => sameAir(freqOf(t), j.freq)) : dist(j, G.camp) < j.r);
    if (here && !(was && was.from === j.t && was.home)) {
      K.jam =
        j.kind === 'channel'
          ? { kind: 'channel', freq: j.freq, t: G.t, from: j.t, home: 1 }
          : { kind: 'area', x: G.camp.x, y: G.camp.y, r: JAM.guess, t: G.t, from: j.t, home: 1 };
      log(
        'bad',
        j.kind === 'channel'
          ? `A roar has settled on ${j.freq.toFixed(2)}. They are jamming that channel. Make a new key, which brings its own channel, and send a runner with it to whoever is out.`
          : 'Nothing but a roar on every channel here. They are jamming the ground round us. A stronger signal still gets through: high ground, a relay, a better antenna. So does a runner.',
      );
    } else if (here) was.t = G.t;
    else if (was && was.home) {
      K.jam = null;
      log('good', was.kind === 'channel' ? `The roar on ${was.freq.toFixed(2)} has stopped.` : 'The roar on the radio has stopped.');
    }
  }
  if (K.jam && G.t - K.jam.t > JAM.fades) K.jam = null;
  if (!j || j.kind !== 'area') return;
  // people outside find out for themselves when nobody answers, and tell you once they can
  for (const t of G.teams)
    if (!atCamp(t) && t.radio && t.charge > 0 && t.jamSaid !== j.t && jamAt(t, 'ham') > JAM.area[0] + 3 && !(dist(j, G.camp) < j.r)) {
      t.jamSaid = j.t;
      observe(t, {
        kind: 'jam',
        x: t.x,
        y: t.y,
        from: j.t,
        tone: 'warn',
        say: 'NOISE ON ALL CHANNELS AT',
        text: `Nothing but a roar on every channel near ${locName(t)}. They are jamming it.`,
      });
      if (onFoot(t)) tell('Nothing but a roar on the radio. They are jamming every channel here.');
    }
}
function heardJam(e) {
  if (G.t - e.t < JAM.fades && !(G.known.jam && G.known.jam.home)) G.known.jam = { kind: 'area', x: e.x, y: e.y, r: JAM.guess, t: e.t, from: e.from };
}
// For the radio room
function jamWords() {
  const j = G.known.jam;
  return !j
    ? ''
    : j.kind === 'channel'
      ? `They are drowning ${j.freq.toFixed(2)}. Nobody on that channel can be reached. A new key brings a new channel, and people with the key list go on to the next one by themselves after an hour. Walkie-talkies still work close by. A runner always does.`
      : `They are drowning every channel ${j.home ? 'round us' : 'near ' + locName(j)}. A strong signal still gets through: high ground, a relay, the raised antenna. A runner always does.`;
}

// ---------- The officer who learns when you call ----------
// Who sees it, or null between the two of them
const watcher = () => {
  const me = G.named && G.named.ri;
  return !me || me.st !== 'dead' ? 'Colonel Ri' : me.after ? 'Major Choe' : null;
};
function noteCall(heard) {
  const L = G.calls,
    o = L[L.length - 1];
  if (o && G.t - o.t < HOURS.gap) o.heard = o.heard || heard;
  else L.push({ t: Math.round(G.t), heard });
  while (L.length && G.t - L[0].t > HOURS.keeps) L.shift();
}
const awayFrom = (t, h) => Math.abs(((hour(t) - h + 36) % 24) - 12) * 60; // minutes between a time and an hour of the day
// The hour at which most of these calls came, day after day, or null
function habitIn(L) {
  let b = null;
  for (let i = 0; i < 48; i++) {
    const h = i / 2,
      A = L.filter(c => awayFrom(c.t, h) <= HOURS.wide),
      off = A.reduce((s, c) => s + awayFrom(c.t, h), 0) / (A.length || 1), // the middle of them
      days = new Set(A.map(c => Math.floor((c.t - h * 60 + 720) / 1440))).size;
    if (days >= HOURS.days && A.length / L.length >= HOURS.share && (!b || A.length > b.n || (A.length === b.n && off < b.off)))
      b = { h, n: A.length, days, off };
  }
  return b;
}
const oclock = h => String(Math.floor(h)).padStart(2, '0') + ':' + (h % 1 ? '30' : '00');
const hourSaid = h => (Math.floor(h) ? DIGITS_OF(Math.floor(h)) : 'MIDNIGHT') + (h % 1 ? ' THIRTY' : ''),
  DIGITS_OF = n =>
    String(n)
      .split('')
      .map(d => DIGITS[+d])
      .join(' ');
const expectNow = () => !!G.en.habit && awayFrom(G.t, G.en.habit.h) <= HOURS.wide;
// Every five minutes
function hoursStep() {
  const E = G.en,
    who = watcher(),
    b = E.habit;
  if (b) {
    const last = Math.max(b.t, ...G.calls.filter(c => c.heard && awayFrom(c.t, b.h) <= HOURS.wide).map(c => c.t));
    if (!who || G.t - last > HOURS.forget) {
      E.habit = null;
      truth(who ? `${who} gave up waiting for your call at ${oclock(b.h)}.` : 'Nobody was left who knew when you usually call.');
    } else {
      // soldiers are on the ground before you call
      const left = 1440 - ((hour() - b.h + 24) % 24) * 60,
        f = E.fixes.filter(q => G.t - q.t < HOURS.keeps).sort((p, q) => q.t - p.t)[0];
      if (left > HOURS.wide && left < HOURS.early && f && G.t - (b.sent || 0) > 720) {
        b.sent = G.t;
        const p = dispatch(f, Math.max(300, f.r), 'search', rr(1, 6));
        if (p) truth(`${p.id} patrol was sent out before your call at ${oclock(b.h)}.`);
      }
    }
  } else if (who && E.alert > HOURS.from) {
    const n = habitIn(G.calls.filter(c => c.heard));
    if (n) {
      E.habit = { h: n.h, t: G.t, sent: 0 };
      truth(`${who} worked out that you usually call about ${oclock(n.h)}.`);
      enemyTalk(`SEVENTEEN TO ALL POSTS THEY CALL AT ${hourSaid(n.h)} BE READY`, livePosts()[0] || PLACE.TRUCKSTOP, 'HOURS');
    }
  }
  // your own people can count too
  const own = campRadio() && habitIn(G.calls);
  if (own && !(G.hourSaid && awayFrom(G.hourSaid.h * 60, own.h) <= 60 && G.t - G.hourSaid.t < HOURS.keeps)) {
    G.hourSaid = { h: own.h, t: G.t };
    log('warn', `We have called at about ${oclock(own.h)} on ${own.days} days now. Anyone who listens could be ready for us. Better to change the hour.`);
  }
}
// Their order has been read
function hoursRead(it) {
  if (it.pid !== 'HOURS') return false;
  log('bad', `Read enemy traffic: ${it.out}. They know when we usually call, and will be waiting for it. Change the hour, or stay silent then for two days.`);
  return true;
}
function habitWords() {
  const b = habitIn(G.calls);
  return b ? `We usually call at about ${oclock(b.h)}: ${b.n} calls on ${b.days} days. An officer who keeps notes would know. Call at odd hours.` : '';
}
