// The radio reach on both maps, and planning a repeater on it: a panel, the colored ground, and a word at each place. Rules are in reach.js
const RCH = { kind: 'ham', plan: false, pin: null, hov: null, moved: 0, auto: false, key: '', t: 0, tags: [], info: null, html: '' };
const REACH_COL = [null, [60, 150, 255, 118], [70, 225, 110, 150], [255, 120, 30, 70]];
const placing = () => UI.aim === 'repeater',
  planning = () => !!V.reach && (RCH.plan || placing()),
  planSpot = () => (planning() ? (placing() ? RCH.hov : RCH.pin || RCH.hov) : null),
  anyHam = () => G.camp.radios.ham > 0 || G.teams.some(t => t.radio === 'ham');
function showReach(on, plan = false) {
  V.reach = on ? 1 : null;
  RCH.plan = !!on && plan;
  RCH.pin = RCH.hov = null;
  RCH.auto = false;
  RCH.key = RCH.html = '';
  overlayMesh.visible = !!on;
  $('bReach').classList.toggle('on', !!on);
  $('reach').hidden = !on;
  document.body.classList.toggle('reaching', !!on);
}
// The colored ground. Squares are coarse while the pointer moves, and fine once it rests
function paintReach(n, spot) {
  const map = asBelieved(() => reachMap(RCH.kind, n, spot)),
    c = reachTex.image.getContext('2d'),
    size = reachTex.image.width,
    im = c.createImageData(size, size);
  for (let y = 0, k = 0; y < size; y++)
    for (let x = 0; x < size; x++, k += 4) {
      const a = REACH_COL[map[(((y * n) / size) | 0) * n + (((x * n) / size) | 0)]];
      if (a) im.data.set(a, k);
    }
  c.putImageData(im, 0, 0);
  reachTex.needsUpdate = true;
}
// Called every frame. Works only when something has changed
function reachTick() {
  if (placing() && !V.reach) {
    showReach(true);
    RCH.auto = true;
    RCH.kind = 'ham';
  } else if (RCH.auto && !placing()) showReach(false);
  if (!V.reach) return;
  $('reach').hidden = !!(UI.field || UI.room || UI.title);
  if (UI.field || UI.room) return;
  const now = performance.now(),
    c = G.camp,
    spot = planSpot(),
    n = spot && !(RCH.pin && !placing()) && now - RCH.moved < 160 ? 40 : 80,
    j = G.known.jam,
    key = [
      RCH.kind,
      n,
      spot ? [spot.x | 0, spot.y | 0] : '',
      c.x | 0,
      c.y | 0,
      c.power,
      c.set,
      c.mast,
      c.ant,
      c.ant === 'yagi' ? c.aim | 0 : 0,
      setWeak(),
      G.key,
      knownReps().map(r => r.id),
      G.teams.map(t => (t.relay ? [t.id, t.rep.x | 0, t.rep.y | 0] : '')),
      j ? [j.x | 0, j.y | 0, j.kind] : '',
      G.towns.map(o => +!!o.radio),
    ].join();
  if (key !== RCH.key && now - RCH.t > 50) {
    RCH.key = key;
    RCH.t = now;
    paintReach(n, spot);
    asBelieved(() => {
      const net = netNodes(),
        more = spot && netNodes(spot);
      RCH.info = spot ? planOf(spot, RCH.kind) : null;
      RCH.tags = [...reachPlaces(), PLACE.SCHOOL].map(p => ({ p, now: reachAt(p, RCH.kind, net), then: more ? reachAt(p, RCH.kind, more) : null }));
    });
  }
  reachPanel();
}
const RADIO_WORD = { ham: 'Ham handheld', frs: 'Walkie-talkie' },
  LINK_WORD = { good: 'a strong signal', weak: 'a weak signal' };
// Who would carry one there: whoever is picked, otherwise the first who is free at camp
function repCarrier() {
  const home = G.teams.filter(t => isIdle(t) && !atRadio(t) && !t.people.some(i => P(i).wound)),
    L = [...sels().filter(t => !atRadio(t)), ...home];
  return carrierOf(L, 'repeater') || null;
}
function reachPanel() {
  const c = G.camp,
    i = RCH.info,
    b = (a, text, on, off) => `<button ${a} class="${on ? 'on' : ''}" ${off ? `disabled title="${off}"` : ''}>${text}</button>`,
    pin = RCH.pin && !placing();
  let h = `<div class="row"><b style="flex:1">Radio reach</b>${RCH.auto ? '' : b('data-r="off"', 'Close')}</div><div class="row"><span class="grp">${b('data-r="ham"', 'Ham handheld', RCH.kind === 'ham')}${b('data-r="frs"', 'Walkie-talkie', RCH.kind === 'frs')}</span><span class="grp"><span>Home power</span>${b('data-rp="lo"', '½ W', c.power === 'lo')}${b('data-rp="hi"', '5 W', c.power === 'hi')}${b('data-rp="top"', '20 W', c.power === 'top', c.set ? '' : 'Repair the set in the workshop first')}</span>${placing() ? '' : b('data-r="plan"', 'Plan a repeater', RCH.plan)}</div>
<p class="small keyrow"><span><i class="r1"></i>${RADIO_WORD[RCH.kind]} reaches home</span>${planning() ? '<span><i class="r2"></i>Added by the new repeater</span>' : ''}<span><i class="r3"></i>No contact, but the enemy could hear home</span></p>`;
  if (!manned()) h += '<p class="small k-warn">Nobody is at the radio. This is how far it reaches once someone is.</p>';
  if (planning()) {
    if (RCH.kind === 'frs') h += '<p class="small k-warn">A repeater passes on ham handhelds only, not walkie-talkies.</p>';
    else if (!anyHam()) h += '<p class="small k-warn">We have no ham handheld yet. A repeater does nothing for walkie-talkies.</p>';
    if (!i) h += '<p class="small">Move over the map to see what a repeater would add. Click to mark the spot.</p>';
    else if (!i.link) h += '<p class="small k-bad">A repeater here cannot reach home, so it adds nothing.</p>';
    else
      h += `<p class="small"><span class="${i.link === 'good' ? 'k-good' : 'k-warn'}">Reaches ${i.via ? 'another repeater' : 'home'} with ${LINK_WORD[i.link]}.</span> Covers <b>${Math.round((i.now + i.adds) * 100)}%</b> of the valley, up from ${Math.round(i.now * 100)}%.${i.places.length ? ` New: <b>${i.places.map(p => esc(p.name)).join(', ')}</b>.` : ''}</p>`;
    if (pin) {
      const t = repCarrier();
      h += `<div class="row">${
        t
          ? b('data-r="send"', `Send ${esc(nameOf(t))} with it`, i && i.link)
          : G.camp.reps > 0
            ? '<span class="small dim">Nobody at home is free to carry it.</span>'
            : c.job
              ? `<span class="small dim">We have no repeater. The workshop is busy with: ${BUILDS[c.job.id].name.toLowerCase()}.</span>`
              : b(
                  'data-r="build"',
                  `Build a repeater: ${buildCost('repeater')} parts, ${BUILDS.repeater.batt} batteries`,
                  0,
                  c.parts < buildCost('repeater') || c.batt < BUILDS.repeater.batt ? 'Not enough parts or batteries' : '',
                )
      }${b('data-r="unpin"', 'Try another spot')}</div>`;
    }
  }
  h = homeWords(h);
  if (h === RCH.html) return;
  RCH.html = h;
  $('reach').innerHTML = h;
}
$('reach').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const r = b.dataset.r;
  b.blur();
  if (b.dataset.rp) G.camp.power = b.dataset.rp;
  else if (r === 'off') showReach(false);
  else if (r === 'ham' || r === 'frs') RCH.kind = r;
  else if (r === 'plan') {
    RCH.plan = !RCH.plan;
    if (RCH.plan) RCH.kind = 'ham';
    RCH.pin = RCH.hov = null;
  } else if (r === 'unpin') RCH.pin = RCH.hov = null;
  else if (r === 'build') toast(esc(build('repeater') || `The workshop has started. ${workHours('repeater')}. The spot stays marked.`));
  else if (r === 'send') {
    const t = repCarrier(),
      p = RCH.pin;
    if (!t || !p) return;
    pickTeams([t.id]);
    give('repeater', choices(p), false);
    RCH.plan = false;
    RCH.pin = null;
  }
  RCH.key = '';
  if (V.reach) reachPanel();
  drawLeft(true);
});
// The pointer over the map, and a click on it. True when the click was for the plan
function planOver(sx, sy) {
  if (!planning() || (RCH.pin && !placing())) return;
  const p = groundAt(sx, sy);
  if (!p || (RCH.hov && dist(p, RCH.hov) < 15)) return;
  RCH.hov = p;
  RCH.moved = performance.now();
}
function planClick(sx, sy) {
  if (!V.reach || !RCH.plan || placing()) return false;
  const p = groundAt(sx, sy);
  if (p) RCH.pin = p;
  return !!p;
}
// Over the maps: the marked spot, and at each place whether a radio does there
function reachMarks(c) {
  if (!V.reach || UI.field) return;
  const flat = V.flat,
    put = [];
  c.textAlign = 'center';
  for (const { p, now, then } of RCH.tags) {
    const q = proj(p.x, p.y, p.kind === 'peak' ? 70 : 34);
    // where places stand close together, the first of them speaks for all
    if (!q.ok || put.some(o => Math.abs(o.x - q.x) < 110 && Math.abs(o.y - q.y) < 15)) continue;
    put.push(q);
    const [w, col] = now
      ? now === 'weak'
        ? ['weak signal', flat ? '#8a5a00' : '#ffd27a']
        : ['in reach', flat ? '#0d4f9e' : '#8ecbff']
      : then
        ? [then === 'weak' ? 'weak, with the repeater' : 'in reach with the repeater', flat ? '#14702f' : '#8ff0a4']
        : ['no signal', flat ? '#a01f14' : '#ff9d8f'];
    halo(c, w, q.x, q.y + (flat ? 7 : 13), col, 12, flat);
  }
  const s = planSpot();
  if (!s) return;
  const q = proj(s.x, s.y, 8),
    h = proj(G.camp.x, G.camp.y, 8),
    ok = RCH.info && RCH.info.link;
  if (!q.ok) return;
  c.strokeStyle = ok ? (flat ? '#14702f' : '#8ff0a4') : '#e0392b';
  c.lineWidth = 2.5;
  if (h.ok && ok && !RCH.info.via) {
    c.setLineDash([3, 6]);
    c.beginPath();
    c.moveTo(h.x, h.y);
    c.lineTo(q.x, q.y);
    c.stroke();
    c.setLineDash([]);
  }
  c.beginPath();
  c.moveTo(q.x, q.y - 12);
  c.lineTo(q.x + 10, q.y + 7);
  c.lineTo(q.x - 10, q.y + 7);
  c.closePath();
  c.fillStyle = ok ? '#e8e4d6' : '#5a2a24';
  c.fill();
  c.stroke();
}
// A few words for an order: whether whoever goes there can still be reached
function reachWords(t, p) {
  if (inVoice(p)) return 'Within earshot, no radio needed';
  if (!t.radio) return 'No radio with them';
  const r = asBelieved(() => reachAt(p, t.radio)),
    w = RADIO_WORD[t.radio];
  return r === 'good' ? `${w} reaches home from there` : r === 'weak' ? `${w}: weak signal from there` : `${w}: no signal from there`;
}
// On foot, after the name of the radio they carry: whether it reaches home from where they stand
let homeWas = { t: -1e9 };
function homeLine(t) {
  if (F.range || UI.intro) return '';
  const now = performance.now();
  if (homeWas.id !== t.id || now - homeWas.t > 1500)
    homeWas = { id: t.id, t: now, text: inVoice(t) ? '' : linkTo(t) ? ', in contact with home' : ', no contact with home' };
  return homeWas.text;
}
