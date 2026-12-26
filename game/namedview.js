// The page of people of interest and side missions, their marks on the map, and who is who on foot. The rules are in named.js.
// Everything here is drawn from what has been told (G.known.named, G.known.job), except the part for the demo, which shows what is true.
const NAMED_UI = { key: '', list: '' };
const NEWS_FOR = 720; // minutes that something counts as new
const namedNew = id => {
  const k = knownOf(id);
  return !!k && k.new > (UI.namedSeen || -1) && G.t - k.new < NEWS_FOR;
};
// Under the objectives: one line for each, once there is anything to say
function namedList() {
  const ids = Object.keys(NAMED.people).filter(knownOf),
    job = G.known.job,
    n = jobsKnown().length;
  if (!ids.length && !job) return '';
  return (
    `<h2 class="side">Side missions<span class="st">${n ? n + ' open' : ''}</span></h2>` +
    ids
      .map(id => {
        const T = NAMED.people[id].topics,
          got = T.filter(k => believed(id, k)).length,
          st = knownOf(id).st;
        return `<button class="obj who${st ? ' done' : ''}" data-named="${id}"><i>${namedNew(id) ? '!' : ''}</i><span>${esc(callName(id))}<small>${st ? esc(st) : `${got} of ${T.length} things known`}</small></span></button>`;
      })
      .join('') +
    (job
      ? jobsKnown()
          .filter(j => !j.who)
          .map(j => `<button class="obj" data-named="job"><i></i><span>${esc(j.text)}<small>${esc(j.hint)}</small></span></button>`)
          .join('')
      : '')
  );
}
function openNamed(on = !UI.named) {
  UI.named = on;
  if (on) {
    if (UI.kit) openKit(false);
    UI.namedWas = UI.namedSeen || -1;
    UI.namedSeen = G.t;
    toast('');
  }
  NAMED_UI.key = '';
  drawNamed(true);
}
function jobCard(j) {
  const some = sels().length > 0;
  return `<div class="njob"><b>${esc(j.text)}</b><p class="small dim">${esc(j.hint)}</p>${j.orders
    .map(o => `<button class="wide" data-send="${o[0]}" ${some ? '' : 'disabled'}>${esc(o[1])}<small>${esc(homeWords(o[2]))}</small></button>`)
    .join('')}<button data-see="${j.x},${j.y}">Show it on the map</button></div>`;
}
// A row already says what it is about, so it leaves the verb out
const rowWords = (k, v) => {
  const w = factWords(k, v).replace(
    {
      stay: 'Sleeps ',
      trip: 'Is driven ',
      patrol: 'Walks with ',
      town: 'Robs homes in ',
      stash: 'Hides what he takes ',
      sells: 'Sells ',
      deal: 'Meets buyers ',
      name: 'Is called ',
    }[k] || '',
    '',
  );
  return w[0].toUpperCase() + w.slice(1);
};
function personCard(id) {
  const D = NAMED.people[id],
    K = knownOf(id);
  if (!K)
    return `<section class="nman unknown"><h3>Nobody yet</h3><p class="dim">There is talk of ${{ ri: 'whoever gives the orders', pak: 'a soldier people are afraid of', voss: 'something wrong with the UN aid' }[id]}. Ask in the towns.</p></section>`;
  const rows = D.topics.map(k => {
    const b = believed(id, k),
      no = ruledOut(id, k);
    if (!b)
      return `<div class="nfact"><span>${NAMED.topic[k]}</span><p class="dim">${no.length ? `Not ${esc(no.map(v => (k === 'trip' ? 'as we were told' : rowWords(k, v).replace(/^At /, 'at ').replace(/,.*/, ''))).pop())}. ` : ''}Not known</p></div>`;
    const said = b.src.includes('seen') ? 'We saw it ourselves' : `${b.sure ? 'Agreed by' : 'Only from'} ${b.src.join(' and ')}`,
      say = rowWords(k, b.v);
    return `<div class="nfact"><span>${NAMED.topic[k]}</span><p>${esc(say)}<small class="${b.sure ? 'k-good' : 'k-warn'}">${esc(said)}</small>${b.others.length ? `<small class="dim">Others say: ${esc(b.others.map(v => rowWords(k, v)).join('. '))}</small>` : ''}</p></div>`;
  });
  const N = G.named,
    ledger =
      id === 'voss' && !K.st && N.items.ledger === 'camp'
        ? `<div class="njob"><b>We have his ledger</b><button class="wide" data-voss="expose">Show it to everyone<small>He is sent home. More aid, nobody handed over, and every town trusts us more.</small></button><button class="wide" data-voss="squeeze">Make him look away<small>The UN leaves us alone, and he says where our people are held. One day he will have had enough.</small></button></div>`
        : '',
    loot = id === 'pak' && N.items.loot === 'camp' ? '<p class="k-warn">What he stole is in our stores.</p>' : '',
    plans =
      id === 'ri' && K.wants
        ? `<p>Asheville wants the people with the radio alive, and a quiet valley before the snow.${K.open && !K.st ? ' Leave him alone, and we go on reading what he sends.' : ''}</p>`
        : '';
  return `<section class="nman${K.st ? ' over' : ''}" id="n-${id}"><h3>${esc(callName(id))}${namedNew(id) || K.new > UI.namedWas ? '<span class="new">New</span>' : ''}</h3><p class="small dim">${esc(D.was)}${K.st ? `. <b>${esc(K.st)}</b>` : ''}</p>${rows.join('')}${plans}${loot}${ledger}${jobsKnown()
    .filter(j => j.who === id)
    .map(jobCard)
    .join('')}</section>`;
}
function drawNamed(force) {
  const el = $('named');
  if (!UI.named || UI.room || UI.title || UI.field) {
    if (!el.hidden) el.hidden = true;
    NAMED_UI.key = '';
    return;
  }
  const L = jobsKnown().filter(j => !j.who),
    who = sels().map(t => t.id);
  const h = `<header><b>People of interest</b><span class="dim small">${who.length ? `Orders here go to ${esc(who.join(', '))}` : 'Pick someone first to send them from here'}</span><button data-named-close aria-label="Close" title="Esc">×</button></header>
    <div class="nbody">${Object.keys(NAMED.people).map(personCard).join('')}</div>
    <div class="nfoot"><h3>What towns ask of us</h3>${L.length ? `<p>${esc((G.known.job && G.known.job.text) || '')}</p>${L.map(jobCard).join('')}` : '<p class="dim">Nothing now. Towns that trust you will ask, over the radio or through whoever lives there.</p>'}</div>`;
  el.hidden = false;
  if (h === NAMED_UI.key && !force) return;
  const top = el.querySelector('.nscroll')?.scrollTop;
  NAMED_UI.key = h;
  el.innerHTML = h.replace('<div class="nbody">', '<div class="nscroll"><div class="nbody">') + '</div>';
  if (top) el.querySelector('.nscroll').scrollTop = top;
}
$('named').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if ('namedClose' in d) openNamed(false);
  else if (d.voss) {
    const w = vossEnds(d.voss);
    if (w) toast(esc(w));
    drawNamed(true);
  } else if (d.see) {
    const [x, y] = d.see.split(',').map(Number);
    openNamed(false);
    lookTo({ x, y });
  } else if (d.send) {
    const at = jobAt(d.send),
      ts = sels();
    if (!at || !ts.length) return;
    openNamed(false);
    give(d.send, { p: at, ts: [ts[0]], at });
    drawLeft(true);
  }
});
$('goal').addEventListener('click', e => {
  const b = e.target.closest('[data-named]');
  if (!b) return;
  openNamed(true);
  const at = $('n-' + b.dataset.named) || $('named').querySelector('.nfoot');
  at.scrollIntoView({ block: 'nearest' });
});
$('bNamed').onclick = () => {
  $('more').hidden = true;
  openNamed();
};
function lookTo(p) {
  V.tx = V.fx = p.x;
  V.ty = V.fy = p.y;
  V.D = Math.min(V.D, 3200);
  UI.named = false;
}

// ---------- The map ----------
function namedMarks({ mark, label, flat, ink }) {
  if (UI.intro) return;
  const done = [];
  for (const j of jobsKnown()) {
    const same = done.find(q => dist(q, j) < 60),
      q = mark(j, '#c98bdb', 'dia', 7);
    if (q && !same) label(j.text, q.x, q.y + 20, flat ? '#6b2f80' : '#e9c4f4', 12.5);
    done.push(j);
  }
}
// The demo: where each of them really is
function namedTrue({ c, pr, mark, label, line, flat }) {
  const N = G.named,
    col = '#c98bdb',
    words = flat ? '#6b2f80' : '#f0cdfb';
  for (const id of ['ri', 'pak', 'voss', 'truck']) {
    const u = N.u[id];
    if (!unitOut(u)) continue;
    if (u.path.length) line([u, ...u.path], col, 2);
    const q = mark(u, col, 'dia', 8);
    if (q) label(id === 'truck' ? 'Supply truck' : NAMED.people[id].short, q.x, q.y - 14, words, 13);
  }
  if (N.items.loot === N.pak.stash) {
    const q = mark(PLACE[N.pak.stash], col, '', 4);
    if (q && V.D < 6000) label(`${NAMED.people.pak.short} hides what he steals here`, q.x, q.y + 34, words, 11.5);
  }
}

// ---------- On foot ----------
// A family being walked to safety keeps close behind. Only a picture: named.js knows how many there are
const FAMILY_LOOKS = ['volunteer', 'medic', 'volunteer', 'volunteer'];
let walkers = [];
function drawGuests(t, dt) {
  const L = lead();
  if (!t.guests || !L) return void (walkers = []);
  while (walkers.length < t.guests.n) walkers.push({ x: L.x - 12, y: L.y - 12 - walkers.length * 7, h: L.h, v: 0, i: walkers.length });
  walkers.length = t.guests.n;
  walkers.forEach((m, i) => {
    const goal = i ? walkers[i - 1] : L,
      d = dist(m, goal),
      gap = i ? 9 : 26;
    m.v = 0;
    if (d > 400) Object.assign(m, { x: goal.x - 10, y: goal.y - 10 });
    else if (d > gap) {
      const s = Math.min(d - gap, FIELD.walk * (d > gap * 3 ? 1.7 : 1) * dt);
      m.h = headTo(m, goal);
      m.x += ((goal.x - m.x) / d) * s;
      m.y += ((goal.y - m.y) / d) * s;
      m.v = dt ? s / dt : 0;
    }
    putPerson(FAMILY_LOOKS[i % 4], 'none', m, dt, { ruck: false, vest: false });
  });
}
