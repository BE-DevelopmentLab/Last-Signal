// The Kit screen: one person at a time, how they look, what they wear (slots), what they carry (grids of squares) and what is in the stores. The rules are in kit.js.
// Things are dragged, or picked with a click or a tap. KIT.pick is the one that is picked, KIT.slot the slot that is open, KIT.drag what is being dragged.
const KIT_NAME = {
    food: ['food', 'food', 'A day of food for one person'],
    batt: ['radio battery', 'radio batteries', 'A spare battery for the radio'],
    meds: ['medicine', 'medicine', 'Treats one wound'],
    parts: ['part', 'parts', 'For the workshop'],
    ammo: ['ammo', 'ammo', 'One magazine or box for any gun'],
    rep: ['repeater', 'repeaters', 'Passes radio calls on. Place it on high ground'],
    decoy: ['decoy repeater', 'decoy repeaters', 'Sends noise that sounds like us, and draws patrols to it'],
    ham: ['spare ham radio', 'spare ham radios', 'To leave with a town'],
    frs: ['walkie-talkie', 'walkie-talkies', 'A spare one'],
    scanner: ['scanner', 'scanner', 'Hears enemy traffic, and never gives you away'],
    found: ['captured radio', 'captured radios', 'Worth parts, or a radio'],
    uni: ['uniform', 'uniforms', 'A soldier’s'],
    charge: ['explosive charge', 'explosive charges', 'Placed on foot with G, set off with T'],
    nade: ['hand grenade', 'hand grenades', 'Thrown on foot with I, or put on the end of a tripwire'],
    smoke: ['smoke grenade', 'smoke grenades', 'Thrown on foot with O, to get away behind'],
    trip: ['tripwire', 'tripwires', 'Put up on foot with U. Needs a hand grenade or a charge on its end'],
    hatchet: ['hatchet', 'hatchets', 'Hand to hand with M, on a soldier who has seen you. Quick'],
    fellaxe: ['axe', 'axes', 'Hand to hand with M. Reaches further and lands more surely than the hatchet, and is slow'],
    ...Object.fromEntries(Object.keys(WEARS).map(k => [k, [WEARS[k].name, WEARS[k].many, WEARS[k].does]])),
    soft: ['soft vest', 'soft vests', 'What the police wear: stops handguns and buckshot, no rifle. Light, without pouches'],
    vest: ['plate vest', 'plate vests', 'Stops most rifle rounds. Three pouches for magazines'],
    foundf: ['captured walkie-talkie', 'captured walkie-talkies', 'A spare one, once it is at camp'],
    carbatt: ['car battery', 'car batteries', 'Starts a car that has stood too long. At camp it charges 4 radio batteries'],
    arrows: ['bundle of arrows', 'bundles of arrows', 'Six arrows for a bow'],
    canr: ['rifle suppressor', 'rifle suppressors', 'Fits any rifle, but no shotgun or machine gun'],
    canp: ['pistol suppressor', 'pistol suppressors', 'Fits a pistol'],
  },
  // simple line pictures, 24 by 24
  KIT_ICON = {
    food: 'M7 5h10v15H7zM7 8h10M7 17h10M10 5V3h4v2',
    batt: 'M5 8h13v9H5zM18 11h2v3h-2M8 12.5h3M14 11v3M12.5 12.5h3',
    meds: 'M4 8h16v12H4zM9 8V5h6v3M12 11v6M9 14h6',
    parts: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1',
    mag: 'M8 3h7l1 9-2 9H8l1.5-9zM9 6h6M10 9h5',
    box: 'M4 11h16v9H4zM6 11V6.5a1.5 1.5 0 0 1 3 0V11M10.5 11V6.5a1.5 1.5 0 0 1 3 0V11M15 11V6.5a1.5 1.5 0 0 1 3 0V11',
    rep: 'M5 13h14v7H5zM12 13V3M8 5a5 5 0 0 0 0 5M16 5a5 5 0 0 1 0 5M8 17h3',
    decoy: 'M5 14h14v6H5zM12 14V8M12 6.5v.1M7 3a8 8 0 0 0 0 7M17 3a8 8 0 0 1 0 7M9 16l6 2',
    ham: 'M8 8h8v13H8zM10 8V2M10 11h4M10 14h4',
    scanner: 'M4 9h16v10H4zM7 9l9-6M7 13h6M7 16h6M17 14.5v.1',
    vest: 'M7 4l2 3h6l2-3 2 5-1 11H6L5 9zM9 12h6v5H9z',
    uni: 'M8 4L3 8l3 4 1-1v9h10v-9l1 1 3-4-5-4-4 2z',
    charge: 'M4 10h14v10H4zM4 13h14M4 17h14M11 10V7a3 3 0 0 1 6 0M18.5 3v2M21 5l-1.5 1M21 8.5l-1.7-.6',
    nade: 'M12 8a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM10 8V5h4v3M14 5l5 2 1 5M12 8v12M6 14h12',
    smoke: 'M8 9h8v12H8zM10 9V6h4v3M8 13h8M8 17h8M11 3.5a2 2 0 0 1 3-1.5M16 5a2.5 2.5 0 0 1 4-1',
    trip: 'M4 6v15M20 6v15M4 13c5 2 11 2 16 0M9 14.2v3.3M7.5 17.5h3v2.5h-3z',
    gun: 'M2 9h14l5 1v2h-9l-2 6H7l1-6H2z',
    sleeping: 'M4 9h16v8H4zM8 9v8M16 9v8M4 13a2 2 0 0 0 0-4',
    tentbag: 'M12 4L3 20h18zM12 10l-4 10M12 10l4 10',
    tarpbag: 'M3 8l18-3-2 14H5z',
    stove: 'M5 12h14v7H5zM8 12V9h8v3M10 6v.1M14 6v.1',
    filter: 'M8 3h8v5H8zM9 8l1 6v7h4v-7l1-6',
    water: 'M6 8h12v13H6zM9 8V4h6v4M9 13h6',
    cans: 'M4 10h7v10H4zM13 10h7v10h-7zM8 3h8v7H8z',
    coat: 'M9 3h6l5 4-1 13H5L4 7zM12 5v15',
    rope: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM18 15l3 5',
    axe: 'M6 21L16 6M13 4l7 5-3 4-6-5z',
    hatchet: 'M6 21L16 6M13 4l7 5-3 4-6-5z',
    fellaxe: 'M4 22L17 4M14 2l7 5-3 5-7-5z',
    maps: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
    crank: 'M4 9h14v10H4zM18 14h3v-3M7 9l8-5M7 13h5M7 16h5',
    laptop: 'M5 5h14v10H5zM2 19h20l-2-4H4z',
    album: 'M5 4h14v16H5zM8 8h8v6H8zM8 17h8',
    bow: 'M7 3c9 4 9 14 0 18M7 3v18M3 12h17M17 9.5l3 2.5-3 2.5',
    arrows: 'M4 20L18 6M14 5l5 0 0 5M8 20L20 8M4 20l-1-3M4 20l3 1',
    canr: 'M2 10h14v4H2zM16 11h6v2h-6zM5 10v4M8 10v4',
    suit: 'M9 3h6l5 4-1 6h-3v8h-3v-6h-2v6H8v-8H5L4 7zM9 3l3 4 3-4',
    over: 'M12 3c5 0 6 5 6 9l3 7-4-1-2 3-3-2-3 2-2-3-4 1 3-7c0-4 1-9 6-9zM9 9a3 3 0 0 1 6 0v3a3 3 0 0 1-6 0z',
    head: 'M4 14a8 8 0 0 1 16 0v2H4zM6 16v3M18 16v3M4 12h16',
    eyes: 'M4 8h6v9H4zM14 8h6v9h-6zM10 11h4M5.5 8V5h3v3M15.5 8V5h3v3',
    belt: 'M2 9h20v5H2zM10 8h4v7h-4zM4 14v4h4v-4M16 14v4h4v-4',
    carbatt: 'M3 9h18v11H3zM6 9V6h3v3M15 9V6h3v3M6 14h3M15 14h3M16.5 12.5v3',
    back: 'M7 8a5 5 0 0 1 10 0v12H7zM9 13h6v5H9zM10 4V2h4v2M7 11H4v7h3M17 11h3v7h-3',
  };
const kitIcon = (k, p) => {
    const i =
      k === 'canp'
        ? 'canr'
        : k === 'ammo' || k === 'mags'
          ? p && p.weapon === 'bow'
            ? 'arrows'
            : p && WEAPONS[p.weapon].pack && WEAPONS[p.weapon].pack[0] !== 'box'
              ? 'mag'
              : 'box'
          : WEARS[k]
            ? WEARS[k].slot
            : KIT_ICON[k]
              ? k
              : k === 'frs' || k === 'found' || k === 'foundf'
                ? 'ham'
                : k === 'soft'
                  ? 'vest'
                  : WEAPONS[k]
                    ? 'gun'
                    : 'parts';
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${KIT_ICON[i]}"/></svg>`;
  },
  kitWord = (k, n, p) => {
    if (k === 'mags') return WEAPONS[p.weapon].pack[+(n !== 1)];
    const q = KIT_NAME[k];
    return q ? q[+(n !== 1)] : GEAR[k] ? (n > 1 ? GEAR[k].many : GEAR[k].name) : k;
  },
  cap1 = s => s[0].toUpperCase() + s.slice(1),
  // clothes first, then whatever else they have on
  wears = (t, p) => {
    const own = (PEOPLE.find(q => q.id === p.id) || p).wears || 'Their own work clothes',
      suit = wornIn(p, 'suit'),
      more = wornList(p).filter(k => k !== suit && !(dressed(t) && WEARS[k].slot === 'over'));
    return [dressed(t) ? 'A captured uniform' : suit ? WEARS[suit].wears : own, ...more.map(k => WEARS[k].wears)].join(', ');
  },
  // "30 rounds each", said once so that nobody has to guess what a magazine or a box holds
  unitOf = w => (w === 'shotgun' ? 'shells' : w === 'bow' ? 'arrows' : 'rounds'),
  magLine = p => (gunPer(p) ? `${WEAPONS[p.weapon].pack[0]} of ${gunPer(p)} ${unitOf(p.weapon)}` : '');

const KIT = { key: '', turn: 0.45, who: null, at: 0, shown: '', pick: null, slot: null, drag: null, pics: {} };
const kitTeam = () => (UI.field ? UI.field : sels().length === 1 ? sels()[0] : null);
function openKit(on = !UI.kit) {
  itemPictures();
  if (!on && UI.field && F.loot) bodyShut();
  KIT.body = null;
  KIT.loot = !!(on && UI.field && F.loot);
  UI.kit = on;
  KIT.key = '';
  KIT.pick = KIT.slot = null;
  dropKit();
  drawKit(true);
}
// ---- Grids ----
const kitName = (k, n, p) => cap1(kitWord(k, n, p)),
  gridBox = (w, h) => `--w:${w};--h:${h}`,
  samePick = (a, b) => a && b && a.k === b.k && a.at === b.at && a.x === b.x && a.y === b.y,
  KIT_KIND = {
    food: 'food',
    meds: 'med',
    aidbag: 'med',
    batt: 'air',
    carbatt: 'air',
    rep: 'air',
    decoy: 'air',
    ham: 'air',
    frs: 'air',
    scanner: 'air',
    found: 'air',
    foundf: 'air',
  },
  tintOf = k => KIT_KIND[k] || (k === 'mags' || k === 'ammo' || k === 'arrows' || KIT_BANGS.includes(k) ? 'ammo' : WEAPONS[k] ? 'gun' : ''),
  // Guns that take the same magazine
  ITEM_AS = { m4: 'ar15' },
  // The picture of the thing itself, made in Blender (art/blender/items.py). ?plain, or before they have arrived: none
  itemPic = (k, p) => {
    if (typeof ITEM_PICS === 'undefined') return null;
    const w = p && p.weapon;
    if (k === 'mags' || (k === 'ammo' && w && w !== 'none')) k = w === 'bow' ? 'arrows' : 'mag_' + (ITEM_AS[w] || w);
    return ITEM_PICS[k] || null;
  },
  kitFace = (k, p) => {
    const src = itemPic(k, p) || KIT.pics[k]; // or the gun as the page itself drew it
    return src ? `<img src="${src}" alt="" draggable="false">` : kitIcon(k, p);
  };
// Fetched once the page is up, so that the title does not wait for them
function itemPictures() {
  if (KIT.asked || /plain/.test(location.search)) return;
  KIT.asked = true;
  const s = document.createElement('script');
  s.src = 'items-data.js';
  s.onload = () => {
    KIT.key = '';
    if (UI.kit) drawKit(true);
  };
  document.head.appendChild(s);
}
if (typeof window !== 'undefined') window.addEventListener('load', () => setTimeout(itemPictures, 1500));
if (typeof window !== 'undefined' && window.__choose === false) S.choose = false; // for tests of other things: a search takes all it can at once

// One thing in its squares. hands: it can be moved
function kitThing(p, q, hands) {
  const name = kitName(q.k, 1, p),
    on = samePick(KIT.pick, q),
    in_ = `class="kthing ${tintOf(q.k)}${on ? ' on' : ''}${q.r ? ' turned' : ''}" style="--x:${q.x};--y:${q.y};${gridBox(q.w, q.h)}" title="${esc(name)}, ${q.w} by ${q.h}" aria-label="${esc(name)}"`,
    pic = kitFace(q.k, p),
    face = pic + (pic[1] === 's' && q.w * q.h > 3 && q.w > 1 ? `<span>${esc(name)}</span>` : '');
  return hands
    ? `<button ${in_} data-thing="${q.k}" data-at="${q.at}" data-x="${q.x}" data-y="${q.y}" data-r="${q.r || 0}" aria-pressed="${on}">${face}</button>`
    : `<div ${in_}>${face}</div>`;
}
function kitGrid(p, g, put, hands) {
  const L = put.filter(q => q.at === g.at),
    used = L.reduce((s, q) => s + q.w * q.h, 0);
  return `<div class="kbag"><h4>${g.name}<span class="dim">${used} of ${g.w * g.h}</span></h4><div class="kgrid" data-grid="${g.at}" style="${gridBox(g.w, g.h)}">${L.map(q => kitThing(p, q, hands)).join('')}</div></div>`;
}
// The belt, one magazine or box at a time, so that a half-used one shows
function kitBelt(p, n, home) {
  const per = gunPer(p),
    [w, h] = sizeOf('mags', p),
    one = i => {
      const left = home ? per : Math.max(0, Math.min(per, p.ammo - i * per)),
        name = `One ${WEAPONS[p.weapon].pack[0]}, ${left} ${unitOf(p.weapon)}`,
        in_ = `class="kthing ammo" style="--x:${i * w};--y:0;${gridBox(w, h)}"`,
        text = `${kitFace('mags', p)}<b>${left}</b>`;
      return home
        ? `<button ${in_} data-less="ammo" title="${name}. Click to put it back in the stores">${text}</button>`
        : `<div ${in_} title="${name}">${text}</div>`;
    };
  return `<div class="kbag"><h4>Belt<span class="dim">${n} ${kitWord('mags', n, p)}</span></h4><div class="kgrid" style="${gridBox(Math.max(n, usualAmmo(p.weapon)) * w, h)}">${Array.from({ length: n }, (_, i) => one(i)).join('')}</div></div>`;
}
// What can be done with the thing that is picked
function kitPick(t, p, L, home) {
  const q = KIT.pick && L.on[p.id].put.find(o => samePick(o, KIT.pick));
  if (!q) return '<p class="small dim kpick">Drag things to where you want them, or click one to see what it is.</p>';
  const key = q.k === 'mags' ? 'ammo' : q.k,
    b = (d, text) => `<button ${d}>${text}</button>`,
    does = q.k === 'mags' ? magLine(p).replace(/^./, c => c.toUpperCase()) : (KIT_NAME[q.k] || ['', '', GEAR[q.k] ? `A ${GEAR[q.k].name}` : ''])[2];
  return `<div class="kpick"><p><b>${esc(kitName(q.k, 1, p))}.</b> ${esc(does)}. <span class="dim">${q.w} by ${q.h} squares, ${poundsOf(key)} pound${poundsOf(key) === 1 ? '' : 's'}</span></p><div class="row">${q.w !== q.h ? b('data-turn title="R while you drag it"', 'Turn it') : ''}${WEARS[q.k] ? b(`data-put="${WEARS[q.k].slot}" data-k="${q.k}"`, 'Wear it') : ''}${home ? (key in p.pack ? b(`data-less="${key}"`, 'Put it back') : b(`data-back="${q.k}"`, 'Put it back')) : ''}${t.people
    .filter(i => i !== p.id)
    .map(i => b(`data-give="${i}"`, `Give to ${esc(first(i))}`))
    .join('')}</div></div>`;
}

// ---- Slots: what is in their hands and what they wear. A click opens one, and shows what else could go there ----
const SLOT_NAME = { gun: 'Weapon', second: 'Second', vest: 'Armor', ...WEAR_SLOTS, radio: 'Radio' },
  SLOT_NONE = {
    second: 'No second weapon',
    vest: 'No armor',
    suit: 'Their own clothes',
    over: 'No hood',
    head: 'Nothing on the head',
    eyes: 'Nothing on the eyes',
    belt: 'Only their own belt',
    back: 'No pack',
    radio: 'No radio',
  };
// [what is there now, what else there is to choose from, with '' for nothing]
function slotHas(t, p, s, home, hands) {
  const c = G.camp,
    g = gearOf(t);
  if (s === 'gun') return [p.weapon === 'none' ? '' : p.weapon, home ? Object.keys(WEAPONS).filter(k => k !== p.weapon && g[k] > 0) : []];
  if (s === 'second') {
    const now = p.second ? p.second.weapon : '';
    return [now, hands && p.weapon !== 'none' ? [...QUIET.second.filter(w => w !== now && g[w] > 0 && w !== p.weapon), ...(now ? [''] : [])] : []];
  }
  if (s === 'vest') {
    const now = p.armor > 0 ? vestOf(p) : '';
    return [now, home ? [...['vest', 'soft'].filter(k => k !== now && g[k] > 0), ...(now ? [''] : [])] : []];
  }
  if (s === 'radio') return [t.radio || '', home ? [...['ham', 'frs'].filter(k => k !== t.radio && c.radios[k] > 0), ...(t.radio ? [''] : [])] : []];
  const now = wornIn(p, s) || '';
  return [now, hands ? [...Object.keys(WEARS).filter(k => WEARS[k].slot === s && k !== now && g[k] > 0), ...(now ? [''] : [])] : []];
}
const slotWord = (s, k) =>
    !k ? SLOT_NONE[s] : s === 'gun' || s === 'second' ? WEAPONS[k].name : s === 'radio' ? (k === 'frs' ? 'Walkie-talkie' : RADIO[k].name) : cap1(GEAR[k].name),
  slotDoes = (s, k) =>
    !k
      ? ''
      : s === 'gun'
        ? `${cap1(AMMO[GUNS[k].ammo].name)}, ${gunWorks(k)}`
        : s === 'second'
          ? 'Carried beside the first. N swaps on foot'
          : s === 'radio'
            ? 'For the whole group'
            : WEARS[k]
              ? WEARS[k].does
              : KIT_NAME[k][2];
function kitSlots(t, p, home, hands) {
  let open = '';
  const one = s => {
    const [now, L] = slotHas(t, p, s, home, hands),
      on = KIT.slot === s && L.length;
    if (on)
      open = `<div class="kopen"><h4>${SLOT_NAME[s]}<span class="dim">${now ? slotDoes(s, now) : 'Choose one'}</span></h4>${L.map(
        k =>
          `<button data-put="${s}" data-k="${k}">${k ? kitFace(k) : ''}<span><b>${esc(slotWord(s, k))}</b>${k ? `<small>${esc(slotDoes(s, k))}${s !== 'radio' && gearOf(t)[k] > 1 ? `. ${gearOf(t)[k]} of them` : ''}</small>` : ''}</span></button>`,
      ).join('')}</div>`;
    const word = slotWord(s, now || (s === 'gun' ? 'none' : '')),
      face = now
        ? kitFace(now)
        : kitIcon(s === 'gun' || s === 'second' ? 'ak' : s === 'vest' ? 'vest' : s === 'radio' ? 'ham' : Object.keys(WEARS).find(k => WEARS[k].slot === s));
    return `<button class="kslot${now ? '' : ' none'}${on ? ' on' : ''}" data-slot="${s}" ${L.length ? `aria-expanded="${!!on}"` : 'disabled'} title="${esc(word)}${now ? '. ' + esc(slotDoes(s, now)) : ''}"><small>${SLOT_NAME[s]}${L.filter(Boolean).length ? '<i></i>' : ''}</small>${face}<span>${esc(now || s === 'gun' ? word : 'None')}</span></button>`;
  };
  const list = UI.intro ? ['gun', 'vest', 'back'] : Object.keys(SLOT_NAME);
  return `<div class="kslots">${list.map(one).join('')}</div>${open}`;
}
// Puts k in a slot, or empties it
function putIn(t, p, s, k) {
  if ((s === 'gun' || s === 'vest' || s === 'radio') && !atCamp(t)) return 'That can only be changed at camp.';
  if (s === 'gun') return k ? void giveWeapon(t, p, k) : null;
  if (s === 'second') return giveSecond(t, p, k);
  if (s === 'vest') return void giveVest(t, p, k);
  if (s === 'radio') return void giveRadio(t, k || null);
  return wearIt(t, p, s, k || null);
}
// The slot this goes in, if any
const slotFor = (k, s) =>
  WEARS[k]
    ? WEARS[k].slot
    : k === 'vest' || k === 'soft'
      ? 'vest'
      : k === 'ham' || k === 'frs'
        ? 'radio'
        : WEAPONS[k]
          ? s === 'second' && QUIET.second.includes(k)
            ? 'second'
            : 'gun'
          : null;
// How it fires, in a word or two
const HAND_WORKED = { rifle: 'bolt action', shotgun: 'pump action', lever: 'lever action' };
const gunWorks = w => (w === 'bow' ? 'one at a time' : GUNS[w].select ? 'semi or full auto' : GUNS[w].auto ? 'full auto' : HAND_WORKED[w] || 'semi-auto');
// The suppressor, wherever there is one that fits: in the stores at camp, or in the group's packs on foot
const kitHands = (t, sure) => sure && ((atCamp(t) && !t.away) || !!UI.field);
function kitCan(t, p, sure) {
  const k = canFor(p.weapon);
  return k && kitHands(t, sure) && (p.can || gearOf(t)[k] > 0)
    ? `<label title="${KIT_NAME[k][2]}"><input type="checkbox" data-can="${p.id}" ${p.can ? 'checked' : ''}> Suppressor</label>`
    : p.can
      ? '<span class="dim small">Suppressed</span>'
      : '';
}
function kitPerson(t, p, home, sure) {
  const w = WEAPONS[p.weapon],
    hands = kitHands(t, sure),
    mags = home ? p.pack.ammo : Math.ceil(p.ammo / (gunPer(p) || 1)),
    belt = Math.min(mags, usualAmmo(p.weapon)),
    L = layout(t),
    o = L.on[p.id],
    lb = Math.round(
      wornPounds(p) + Object.keys(o.has).reduce((n, k) => n + o.has[k] * poundsOf(k), 0) + (t.radio && t.people[0] === p.id ? poundsOf(t.radio) : 0),
    ),
    slow = Math.round((1 - burden(t)) * 100),
    names = q =>
      esc(
        Object.keys(q)
          .map(k => `${q[k]} ${kitWord(k, q[k], p)}`)
          .join(', '),
      );
  let h = kitSlots(t, p, home, hands);
  h += `<div class="kabout"><p class="small"><b>${w.name}.</b> ${gunPer(p) ? (sure ? `${p.ammo} ${unitOf(p.weapon)} in all, ${gunPer(p)} to a ${w.pack[0]}` : 'One ' + magLine(p)) : 'Nothing to shoot with'}${p.weapon === 'none' ? '' : `. ${cap1(AMMO[GUNS[p.weapon].ammo].name)}, ${gunWorks(p.weapon)}, ${sightName(p)}`}.${p.second && sure ? ` <b>${WEAPONS[p.second.weapon].name}</b> beside it, ${p.second.ammo} ${unitOf(p.second.weapon)}.` : ''} ${p.armor > 0 ? `<b>Level ${NIJ[p.lv || LOOT.vestLv].short} armor</b>, ${Math.round(p.armor)}%.` : ''}</p>${kitCan(t, p, sure)}</div>`;
  if (!sure) return h + '<p class="small dim">You will know what is left in their pack when you next hear from them.</p>';
  h += `<div class="kbags">${gunPer(p) ? kitBelt(p, belt, home) : ''}${o.grids.map(g => kitGrid(p, g, o.put, hands)).join('')}</div>`;
  if (held_(o.out))
    h += `<p class="small k-bad">Does not fit: ${names(o.out)}. ${home ? 'Put something back, or take a bigger pack.' : 'They have it in their hands.'}</p>`;
  if (hands) h += kitPick(t, p, L, home);
  h += `<div class="kload"><b>${lb} pounds</b><span class="${slow ? 'k-warn' : 'k-good'}">${t.truck ? 'The truck carries it' : slow ? `${t.people.length > 1 ? 'The group walks' : 'Walks'} ${slow}% slower` : 'Walks at full pace'}</span><i><u style="width:${clamp((lb / 80) * 100, 2, 100)}%;background:var(--${slow > 15 ? 'bad' : slow ? 'warn' : 'good'})"></u></i></div>`;
  if (held_(L.over)) h += `<p class="small">In the truck: ${names(L.over)}.</p>`;
  if (home && !UI.intro)
    h +=
      kitHints() +
      kitShoots(
        p,
        Object.keys(WEAPONS).filter(k => k === p.weapon || G.camp.gear[k] > 0),
      );
  return h;
}
function kitHints() {
  const look = wearHints();
  return look.length
    ? `<details class="kshoot"><summary>Gear anyone can wear, still to be found</summary>${look.map(k => `<p class="small"><b>${cap1(WEARS[k].name)}.</b> ${does_(k)}. <span class="dim">${esc(WEARS[k].hint)}</span></p>`).join('')}<p class="small dim">Soldiers, peacekeepers and police wear helmets, night vision goggles and belts worth taking.</p></details>`
    : '';
}
const does_ = k => esc(WEARS[k].does);
const KIT_BANGS = ['charge', 'nade', 'smoke', 'trip', 'hatchet', 'fellaxe'];
// The guns there are to choose from: what each weighs, how its bullet falls and what it still does far away. From ballistics.js
function kitShoots(p, guns) {
  const L = guns.filter(k => k !== 'none');
  if (L.length < 2 && !UI.intro) return '';
  const X = d => 34 + d * 0.62,
    Y = y => 16 + -y * 34,
    C = ['#ffb58a', '#8fc7ff', '#a5dd9a', '#ffe48a', '#e0a0ff', '#ff8b7d'],
    curve = (k, i) => {
      const id = GUNS[k].ammo;
      let q = '';
      for (let d = 0; d <= 400; d += 10) {
        const y = pathAt(id, d);
        if (y < -2.6) break;
        q += (q ? 'L' : 'M') + X(d).toFixed(1) + ' ' + Y(y).toFixed(1);
      }
      return `<path d="${q}" fill="none" stroke="${C[i % 6]}" stroke-width="${k === p.weapon ? 3 : 1.6}" opacity="${p.weapon === 'none' || k === p.weapon ? 1 : 0.55}"/>`;
    },
    armor = a => ({ 2: 'Stopped by any vest', 3: 'Stopped by hard plates', 4: 'Goes through most plates' })[a.cls] || 'Goes through plates',
    row = (k, i) => {
      const a = AMMO[GUNS[k].ammo],
        j = d => Math.round((joules(GUNS[k].ammo, flown(GUNS[k].ammo, d).v) * (GUNS[k].pellets || 1)) / 10) * 10,
        fall = pathAt(GUNS[k].ammo, 200);
      return `<tr class="${k === p.weapon ? 'on' : ''}"><td><button data-take="${k}" style="border-left:4px solid ${C[i % 6]}">${WEAPONS[k].name}</button></td><td>${a.name}</td><td>${WEAPONS[k].lb} lb</td><td>${fall < -9 ? 'Out of reach' : Math.round(-fall * 100) + ' cm'}</td><td>${j(25)} / ${fall < -9 ? 0 : j(200)} J</td><td>${armor(a)}</td></tr>`;
    };
  return `<details class="kshoot" ${UI.intro && IN && IN.steps[IN.i].guns ? 'open' : ''}><summary>How they shoot</summary><table><tr><th>Weapon</th><th>Round</th><th>Weight</th><th>Falls by 200 m</th><th>Force at 25 / 200 m</th><th>Against armor</th></tr>${L.map(row).join('')}</table><svg viewBox="0 0 300 112" role="img" aria-label="How far each bullet falls below the aim out to 400 meters"><path d="M34 16H290" stroke="#889" stroke-dasharray="3 3"/>${[0, 100, 200, 300, 400].map(d => `<path d="M${X(d)} 13V100" stroke="#3a4a46"/><text x="${X(d)}" y="110" text-anchor="middle">${d} m</text>`).join('')}<text x="30" y="19" text-anchor="end">aim</text><text x="30" y="53" text-anchor="end">1 m</text><text x="30" y="87" text-anchor="end">2 m</text>${L.map(curve).join('')}</svg></details>`;
}
// The stores: everything there with its size, to click or to drag onto the person
function kitStores(t, p) {
  const c = G.camp,
    tile = (k, n, d, ok, name, on) => {
      const as = k === 'ammo' ? 'mags' : k,
        [w, h] = sizeOf(as, p),
        slot = d.startsWith('data-put'),
        no = slot || UI.intro ? '' : ok ? '' : n > 0 ? 'No room for one' : 'None left';
      return `<button class="ktile${on ? ' on' : ''}" ${d} data-from="${k}" ${ok ? '' : 'disabled'} title="${esc(name)}, ${w} by ${h}. ${esc(no || (slot ? 'Click to put it on' : (KIT_NAME[k] || ['', '', 'Click to pack it'])[2]))}"><span class="kshape ${tintOf(k)}" style="${gridBox(w, h)}">${kitFace(k, p)}</span><b>${on ? 'packed' : Math.max(0, n)}</b><small>${esc(name)}</small></button>`;
    },
    set = (title, L) => (L.filter(Boolean).length ? `<h4>${title}</h4><div class="kstore">${L.join('')}</div>` : ''),
    ammo = gunPer(p) ? cap1(WEAPONS[p.weapon].pack[1]) + (p.weapon === 'shotgun' ? ' of shells' : p.weapon === 'bow' ? ' of arrows' : '') : 'Ammo',
    gear = (k, have) => (have > 0 ? tile(k, +have, `data-gear="${k}"`, canTake(t, p, k), kitName(k, 2)) : '');
  let h = `<h4>In the stores <span class="dim">click or drag</span></h4><div class="kstore">${['food', 'batt', 'meds'].map(k => tile(k, spare(k), `data-more="${k}"`, spare(k) > 0 && canTake(t, p, k), kitName(k, 2))).join('')}${tile('ammo', spare('ammo', p), 'data-more="ammo"', spare('ammo', p) > 0 && !!gunPer(p) && canTake(t, p, 'ammo'), ammo)}${gear('decoy', c.decoys)}${gear('rep', c.reps)}${gear('ham', c.radios.ham)}${gear('scanner', +!!c.scanner)}${KIT_BANGS.map(k => gear(k, c.gear[k])).join('')}</div>`;
  if (UI.intro)
    // the storeroom at home holds more than the camp ever will
    h += set(
      'For the road',
      Object.keys(HOME_GEAR).map(k => tile(k, 1, `data-home="${k}"`, !!t.bag[k] || canTake(t, p, k), `${HOME_GEAR[k][0]}, ${HOME_GEAR[k][2]} lb`, !!t.bag[k])),
    );
  else
    h += set(
      'To wear or hold',
      [...Object.keys(WEAPONS), 'vest', 'soft', ...Object.keys(WEARS)]
        .filter(k => c.gear[k] > 0)
        .map(k => tile(k, c.gear[k], `data-put="${slotFor(k)}" data-k="${k}"`, true, cap1(GEAR[k].name))),
    );
  if (UI.intro) return h;
  if (!c.decoys && !t.bag.decoy)
    h += `<div class="row small"><span class="dim" style="flex:1">${c.job && c.job.id === 'decoy' ? 'The workshop is building a decoy repeater.' : `No decoy repeater yet: ${BUILDS.decoy.parts} parts, ${BUILDS.decoy.batt} battery.`}</span>${c.job ? '' : '<button data-build="decoy">Build one</button>'}</div>`;
  if (dressed(t) || c.gear.uni + (t.bag.uni || 0) >= t.people.length)
    h += `<div class="row small"><label><input type="checkbox" data-uni ${dressed(t) ? 'checked' : ''}> Wear captured uniforms. Harder to pick out from a distance</label></div>`;
  return h;
}
// ---- A body that is being gone through (loot.js): each of its bags is shut until it is opened, and its things are dragged over ----
// A thing in a building while it is shut, as a few lines
const CASE_ICON = {
    cupboard: 'M5 3h14v18H5zM12 3v18M10 12h.01M14 12h.01',
    shelves: 'M4 3h16v18H4zM4 9h16M4 15h16',
    chest: 'M4 6h16v13H4zM4 10.5h16M4 15h16M11 8.2h2M11 12.7h2M11 17h2',
    bed: 'M3 18V8M3 13h18v5M21 18v-5a3 3 0 0 0-3-3h-7v3M6.5 11.5h1',
    desk: 'M3 8h18M4 8v11M20 8v11M13 8v6h7M16 11h1',
    table: 'M3 9h18M5 9v10M19 9v10',
    bench: 'M2 9h20M4 9v10M20 9v10M4 14h16M8 9V6h5v3',
    crate: 'M4 6h16v13H4zM4 6l16 13M20 6L4 19',
    locker: 'M4 3h16v18H4zM12 3v18M7 7h2M15 7h2M10 13h.01M14 13h.01',
    safe: 'M5 4h14v16H5zM12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 9v3',
    bales: 'M3 8h18v11H3zM8 8v11M16 8v11',
  },
  caseIcon = kind => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${CASE_ICON[kind] || CASE_ICON.crate}"/></svg>`;
const bodyWho = b => ({ weapon: b.w && WEAPONS[b.w] ? b.w : 'ak' }),
  samePut = (a, b) => a && b && a.k === b.k && a.at === b.at && a.x === b.x && a.y === b.y;
function kitBody(t, p) {
  const b = F.loot,
    L = bodyLayout(b, p),
    who = b.house ? p : bodyWho(b),
    pick = KIT.body && L.put.find(q => samePut(q, KIT.body)),
    thing = q => {
      const name = kitName(q.as, 1, who),
        on = samePut(q, KIT.body);
      return `<button class="kthing ${tintOf(q.as)}${on ? ' on' : ''}${q.r ? ' turned' : ''}" style="--x:${q.x};--y:${q.y};${gridBox(q.w, q.h)}" title="${esc(name)}, ${q.w} by ${q.h}" aria-label="${esc(name)}" aria-pressed="${on}" data-loot="${q.k}" data-as="${q.as}" data-at="${q.at}" data-x="${q.x}" data-y="${q.y}" data-r="${q.r || 0}">${kitFace(q.as, who)}</button>`;
    },
    bag = g => {
      const in_ = L.put.filter(q => q.at === g.at);
      if (!b.open[g.at])
        return `<button class="kcase" data-case="${g.at}" aria-expanded="false" title="Click to open"><span class="kshape" style="${gridBox(2, 2)}">${g.kind ? caseIcon(g.kind) : kitFace(g.pic, who)}</span><b>${g.name}</b><small>Shut. Click to open</small></button>`;
      return `<div class="kbag kopened"><h4><button class="klid" data-case="${g.at}" aria-expanded="true" title="Click to shut">${g.name}</button><span class="dim">${in_.length ? in_.length + (in_.length > 1 ? ' things' : ' thing') : 'empty'}</span></h4><div class="kgrid" data-body="${g.at}" style="${gridBox(g.w, g.h)};--sq:min(32px, calc(236px / ${g.w}))">${in_.map(thing).join('')}</div></div>`;
    };
  let h = `<h4>${b.house ? cap1(houseName(b.house)) : 'The body'}</h4><p class="small dim">Open each, then drag what you want to your own squares.</p><div class="kcases">${L.grids.map(bag).join('')}</div>`;
  if (pick) {
    const as = pick.as,
      slot = slotFor(as),
      lb = poundsOf(as);
    h += `<div class="kpick"><p><b>${esc(kitName(as, 1, who))}.</b> <span class="dim">${pick.w} by ${pick.h} squares, ${lb} pound${lb === 1 ? '' : 's'}</span></p><div class="row"><button data-body-take>Take it</button>${slot && slot !== 'radio' ? `<button data-body-wear="${slot}">${WEAPONS[as] ? 'Take it in hand' : 'Put it on'}</button>` : ''}${t.people
      .filter(i => i !== p.id)
      .map(i => `<button data-body-take="${i}">Give to ${esc(first(i))}</button>`)
      .join('')}</div></div>`;
  } else if (lootEmpty(b)) h += `<p class="small dim">There is nothing left ${b.house ? 'here' : 'on them'}.</p>`;
  return h + `<h4>Supplies</h4>${supplyLine(t, true)}`;
}
function kitOrders(t) {
  const opt = (v, now, text) => `<option value="${v}" ${v === now ? 'selected' : ''}>${text}</option>`;
  let h = '';
  if (UI.field) return h;
  h += `<h4>Standing orders</h4><select data-policy aria-label="Reporting">${opt('report', t.policy, 'Report by radio')}${opt('silent', t.policy, 'Radio silence until home')}</select><select data-stance aria-label="On contact">${opt('avoid', t.stance, 'Hide from patrols')}${opt('push', t.stance, 'Avoid them, keep moving')}${opt('fight', t.stance, 'Ambush at good odds')}</select>`;
  return (
    h +
    `<h4>When searching, take first</h4><select data-want aria-label="What to take first">${[['', 'Medicine, then batteries'], ...['food', 'batt', 'parts', 'ammo'].map(k => [k, cap1(KIT_NAME[k][1])])].map(([k, v]) => opt(k, t.want || '', v)).join('')}</select>`
  );
}
function drawKit(force) {
  const el = $('kit'),
    t = kitTeam();
  if (!UI.kit || !t || UI.room || UI.title || !t.people.length) {
    if (!el.hidden) el.hidden = true;
    KIT.key = '';
    return;
  }
  const ae = document.activeElement;
  if (KIT.drag || (!force && ae && el.contains(ae) && ae.tagName === 'SELECT')) return;
  if (!t.people.includes(KIT.who)) KIT.who = t.people[0];
  if (KIT.loot && !(UI.field && F.loot)) {
    // they stepped away from the body, or shooting began
    KIT.loot = false;
    return openKit(false);
  }
  KIT.loot = !!(UI.field && F.loot);
  const p = P(KIT.who),
    home = atCamp(t) && !t.away,
    sure = !!UI.field || fresh(t),
    many = t.people.length > 1;
  const trade = p.vol ? `${cap1(p.trade || 'volunteer')} from ${PLACE[p.home].name}` : cap1(p.skill);
  let h = `<header>${many ? t.people.map(i => `<button data-person="${i}" class="${i === p.id ? 'on' : ''}">${esc(first(i))}</button>`).join('') : `<b>${esc(p.name)}</b>`}<button data-kit-close aria-label="Close" title="Esc">×</button></header>
    <div class="kbody">${
      UI.intro && home
        ? kitShoots(
            p,
            Object.keys(WEAPONS).filter(k => k === p.weapon || G.camp.gear[k] > 0),
          )
        : ''
    }<div class="klook"><canvas id="kitpic" width="420" height="600" aria-label="${esc(p.name)}, seen from the front. Drag to turn"></canvas><h3>${esc(p.name)}</h3><p class="small"><b>${esc(trade)}.</b> ${core(p) ? SKILL[p.skill] + '.' : ''}${esc(alsoCan(p))}</p><p class="small dim">Wears: ${esc(wears(t, p).replace(/^./, c => c.toLowerCase()))}.${p.kit ? ` Always has: ${esc(p.kit.toLowerCase().replace('morse', 'Morse'))}.` : ''}</p><p class="small">${sure && p.wound ? '<span class="k-bad">Wounded.</span> ' : ''}${wanted(p) ? '<span class="k-bad">The soldiers know this face.</span> ' : ''}${sure ? `<span class="${p.mood < 40 ? 'k-warn' : 'dim'}">${moodWord(p)}.</span>` : ''}${sure && hungry(t) ? ' <span class="k-bad">Hungry.</span>' : ''}${sure && coldWord(p) ? ` <span class="k-bad" title="They walk slower and fight worse until they have been warm">${coldWord(p)}.</span>` : ''}</p>${many && core(p) && leads(t).length > 1 && !UI.field ? `<button data-off="${p.id}">Split off from the group</button>` : ''}</div>
    <div class="kman">${kitPerson(t, p, home, sure)}</div><div class="kside${UI.field && F.loot ? ' kloot' : ''}">${home ? kitStores(t, p) : UI.field && F.loot ? kitBody(t, p) : `<h4>Supplies</h4>${supplyLine(t, sure)}`}${kitOrders(t)}</div></div>`;
  el.hidden = false;
  h = keyWords(homeWords(h), 'foot');
  if (h !== KIT.key) {
    const cols = () => ['.kbody', '.klook', '.kman', '.kside'].map(q => el.querySelector(q)),
      y = cols().map(q => (q ? q.scrollTop : 0));
    KIT.key = h;
    el.innerHTML = h;
    cols().forEach((q, i) => (q.scrollTop = y[i]));
    KIT.shown = '';
  }
}
// Clicks that only this screen has. The rest are the same as in the panels
function kitClick(e) {
  const b = e.target.closest('button'),
    t = kitTeam();
  if (!b || !t || KIT.dragged) return;
  const d = b.dataset,
    p = P(KIT.who);
  let w = null;
  b.blur();
  const pick = KIT.pick;
  if ('kitClose' in d) return openKit(false);
  if (d.person) {
    KIT.who = d.person;
    KIT.pick = KIT.slot = null;
  } else if (d.slot) KIT.slot = KIT.slot === d.slot ? null : d.slot;
  else if (d.put) {
    w = putIn(t, p, d.put, d.k);
    KIT.slot = KIT.pick = null;
  } else if (d.thing) {
    const q = { k: d.thing, at: d.at, x: +d.x, y: +d.y, r: +d.r };
    KIT.pick = samePick(pick, q) ? null : q;
  } else if ('turn' in d) {
    if (pick) w = turnThing(t, p, pick);
    KIT.pick = !w && pick ? lastPut(p) : pick;
  } else if (d.give) {
    w = moveThing(t, p, pick, P(d.give));
    if (!w) KIT.pick = null;
  } else if (d.back) {
    UI.intro && HOME_GEAR[d.back] ? homeGear(t, p, d.back) : backBag(t, d.back);
    KIT.pick = null;
  } else if (d.case) {
    F.loot.open[d.case] = !F.loot.open[d.case];
    KIT.body = null;
  } else if (d.loot) {
    const q = { k: d.loot, at: d.at, x: +d.x, y: +d.y };
    KIT.body = samePut(KIT.body, q) ? null : q;
    KIT.pick = null;
  } else if ('bodyTake' in d || d.bodyWear) {
    const q = KIT.body;
    w =
      !q || !F.loot ? null : d.bodyWear ? bodyWear(t, p, F.loot, q.k, d.bodyWear, q.at) : bodyTake(t, d.bodyTake ? P(d.bodyTake) : p, F.loot, q.k, null, q.at);
    if (!w) KIT.body = null;
  } else if (d.more) w = packOne(t, p, d.more, 1);
  else if (d.less) w = putBack(t, p, d.less, pick);
  else if (d.gear) w = packBag(t, p, d.gear);
  else if (d.take) giveWeapon(t, p, d.take);
  else if (d.home) w = homeGear(t, p, d.home);
  else return panelClick(e);
  kitDone(p, w);
}
function kitDone(p, w) {
  if (w) UI.intro ? say(first(p.id), w) : toast(esc(w));
  KIT.key = '';
  drawKit(true);
  drawTop();
}
// The thing that was moved last, as it lies now
const lastPut = p => {
  const s = (p.spots || [])[p.spots.length - 1];
  return s ? { ...s } : null;
};
// The very one that was picked goes back, not another of its kind
function putBack(t, p, k, pick) {
  if (pick && (pick.k === k || (pick.k === 'mags' && k === 'ammo' && p.pack.ammo > usualAmmo(p.weapon)))) {
    keepSpots(t);
    p.spots = p.spots.filter(q => !samePick(q, pick));
  }
  KIT.pick = null;
  return packOne(t, p, k, -1);
}
function homeGear(t, p, k) {
  if (t.bag[k]) {
    t.bag[k] = 0;
    G.camp.gear[k] = 1;
    return null;
  }
  const no = packBag(t, p, k);
  if (!no) say(first(p.id), HOME_GEAR[k][3]);
  return no;
}

// ---- Dragging ----
// from: a thing in a grid, or k from the stores. It is drawn at its real size under the finger, and the squares it would take light up
function dropKit() {
  const d = KIT.drag;
  KIT.drag = null;
  if (d && d.ghost) d.ghost.remove();
  if (d) clearInterval(d.roll);
  $('kit').classList.remove('dragging');
  for (const e of document.querySelectorAll('#kit .kland, #kit .kover')) e.classList.contains('kland') ? e.remove() : e.classList.remove('kover');
}
function dragStart(e) {
  const b = e.target.closest('.kthing[data-thing], .kthing[data-loot], .ktile[data-from]'),
    t = kitTeam();
  if (!b || b.disabled || e.button || !t || KIT.drag) return;
  const d = b.dataset,
    box = b.getBoundingClientRect(),
    thing = d.thing && { k: d.thing, at: d.at, x: +d.x, y: +d.y, r: +d.r },
    loot = d.loot && { k: d.loot, as: d.as, r: +d.r, at: d.at };
  KIT.drag = {
    loot,
    id: e.pointerId,
    el: b,
    thing,
    k: thing ? thing.k : loot ? loot.as : d.from === 'ammo' ? 'mags' : d.from,
    from: d.from,
    r: thing ? thing.r : loot ? loot.r : 0,
    // where in it the finger is, in squares
    gx: thing || loot ? (e.clientX - box.left) / box.width : 0.5,
    gy: thing || loot ? (e.clientY - box.top) / box.height : 0.5,
    x0: e.clientX,
    y0: e.clientY,
    on: false,
  };
}
function dragMove(e) {
  const d = KIT.drag,
    p = P(KIT.who);
  if (!d || (e && e.pointerId !== d.id)) return;
  if (e) Object.assign(d, { x: e.clientX, y: e.clientY });
  if (!d.on) {
    if (Math.hypot(d.x - d.x0, d.y - d.y0) < 7) return;
    d.on = true;
    $('kit').classList.add('dragging');
    KIT.slot = null;
    d.ghost = document.createElement('div');
    d.ghost.className = 'kghost kthing ' + tintOf(d.k);
    d.ghost.innerHTML = kitFace(d.k, d.loot && !F.loot.house ? bodyWho(F.loot) : p);
    $('kit').appendChild(d.ghost);
    // held near the top or the bottom, what is there scrolls
    d.roll = setInterval(() => {
      let q = document.elementsFromPoint(d.x, d.y).find(i => i.closest('.kbody'));
      while (q && !(q.scrollHeight > q.clientHeight + 2 && getComputedStyle(q).overflowY === 'auto')) q = q.id === 'kit' ? null : q.parentElement;
      if (!q) return;
      const b = q.getBoundingClientRect(),
        by = d.y < b.top + 36 ? -9 : d.y > b.bottom - 36 ? 9 : 0,
        was = q.scrollTop;
      if (by) q.scrollTop += by;
      if (q.scrollTop !== was) dragMove();
    }, 16);
    try {
      $('kit').setPointerCapture(d.id);
    } catch {}
  }
  const any = document.querySelector('#kit .kgrid[data-grid]'),
    sq = any ? any.offsetWidth / +any.style.getPropertyValue('--w') : 30,
    size = r => {
      const [a, b] = sizeOf(d.k, p);
      return r ? [b, a] : [a, b];
    },
    [w, h] = size(d.r),
    root = $('kit').getBoundingClientRect(),
    left = d.x - d.gx * w * sq,
    top = d.y - d.gy * h * sq;
  d.ghost.classList.toggle('turned', !!d.r);
  d.ghost.style.cssText = `width:${w * sq}px;height:${h * sq}px;left:${left - root.left}px;top:${top - root.top}px`;
  for (const q of document.querySelectorAll('#kit .kland, #kit .kover')) q.classList.contains('kland') ? q.remove() : q.classList.remove('kover');
  d.to = null;
  const under = document.elementsFromPoint(d.x, d.y),
    find = s => under.map(q => q.closest('#kit ' + s)).find(Boolean),
    grid = find('.kgrid[data-grid]');
  if (grid) {
    const box = grid.getBoundingClientRect(),
      g = layout(kitTeam()).on[p.id].grids.find(q => q.at === grid.dataset.grid);
    if (!g) return;
    if (d.thing && d.thing.at === g.at) {
      const [a, b] = size(d.thing.r);
      for (let y = d.thing.y; y < d.thing.y + b; y++) g.rows[y] &= ~(((1 << a) - 1) << d.thing.x);
    }
    const spot = r => {
        const [a, b] = size(r);
        return {
          x: clamp(Math.round((d.x - box.left) / sq - d.gx * a), 0, Math.max(0, g.w - a)),
          y: clamp(Math.round((d.y - box.top) / sq - d.gy * b), 0, Math.max(0, g.h - b)),
          a,
          b,
          r,
        };
      },
      fits = q => freeAt(g, q.x, q.y, q.a, q.b);
    let q = spot(d.r);
    // turned the other way, if it only goes there like that
    if (!fits(q) && fits(spot(d.r ? 0 : 1))) q = spot(d.r ? 0 : 1);
    const ok = fits(q),
      land = document.createElement('i');
    land.className = 'kland' + (ok ? '' : ' no');
    land.style.cssText = `--x:${q.x};--y:${q.y};${gridBox(Math.min(q.a, g.w), Math.min(q.b, g.h))}`;
    grid.appendChild(land);
    d.to = ok ? { at: g.at, x: q.x, y: q.y, r: q.r } : { no: 1 };
    return;
  }
  const slot = find('.kslot'),
    who = find('header [data-person]'),
    side = d.thing && find('.kside');
  if (slot && slotFor(d.thing || d.loot ? d.k : d.from, slot.dataset.slot) === slot.dataset.slot) d.to = { slot: slot.dataset.slot };
  else if (who && (d.thing || d.loot) && who.dataset.person !== p.id) d.to = { who: who.dataset.person };
  else if (side && UI.field && F.loot) d.to = { body: 1 };
  else if (side && atCamp(kitTeam()) && !kitTeam().away) d.to = { store: 1 };
  if (d.to) (slot || who || side).classList.add('kover');
}
function dragEnd(e) {
  const d = KIT.drag,
    t = kitTeam(),
    p = P(KIT.who);
  if (!d || e.pointerId !== d.id) return;
  dropKit();
  if (!d.on || !t) return;
  KIT.dragged = true; // the click that follows is not one
  setTimeout(() => (KIT.dragged = false), 10);
  if (e.type === 'pointercancel') return;
  const to = d.to;
  let w = null;
  KIT.pick = null;
  if (d.loot) {
    const b = UI.field && F.loot;
    KIT.body = null;
    if (b && to && to.at) w = bodyTake(t, p, b, d.loot.k, to, d.loot.at);
    else if (b && to && to.slot) w = bodyWear(t, p, b, d.loot.k, to.slot, d.loot.at);
    else if (b && to && to.who) w = bodyTake(t, P(to.who), b, d.loot.k, null, d.loot.at);
  } else if (to && to.body) w = bodyLeave(t, p, F.loot, d.thing);
  else if (to && to.at) {
    if (d.thing) w = moveThing(t, p, d.thing, p, to);
    else if (UI.intro && HOME_GEAR[d.from]) {
      w = packAt(t, p, d.from, to);
      if (!w) say(first(p.id), HOME_GEAR[d.from][3]);
    } else w = packAt(t, p, d.from, to);
  } else if (to && to.slot) w = putIn(t, p, to.slot, d.thing ? d.k : d.from);
  else if (to && to.who) w = moveThing(t, p, d.thing, P(to.who));
  else if (to && to.store) {
    if (d.k === 'mags') w = putBack(t, p, 'ammo', d.thing);
    else if (d.k in p.pack) w = putBack(t, p, d.k, d.thing);
    else if (UI.intro && HOME_GEAR[d.k]) w = homeGear(t, p, d.k);
    else backBag(t, d.k);
  }
  kitDone(p, w);
}

// ---- The person, standing in their own light. Drawn on the game's canvas just before the next picture of the map, and copied over ----
let kitS = null,
  kitCam = null;
function kitScene() {
  kitS = new THREE.Scene();
  kitS.background = new THREE.Color('#26332f');
  kitCam = new THREE.PerspectiveCamera(23, 0.7, 1, 200);
  const key = new THREE.DirectionalLight('#ffe9cf', 1.5),
    rim = new THREE.DirectionalLight('#a9c6e8', 0.8);
  key.position.set(6, 14, 16);
  rim.position.set(-10, 12, -12);
  kitS.add(new THREE.HemisphereLight('#dfe7ea', '#5a5044', 0.75), key, rim);
  KIT.stand = new THREE.Group();
  kitS.add(KIT.stand);
}
function kitPicture(now) {
  const el = $('kitpic'),
    t = kitTeam(),
    p = P(KIT.who);
  if (!UI.kit || $('kit').hidden || !el || !t || !p || !RL.skins) return false;
  if (!kitS) kitScene();
  const o = { vest: p.armor > 0, uni: dressed(t), ruck: !!packOf(p), can: !!p.can, sight: sightOf(p), ...wornLook(p) },
    look = lookKey(p.skill, p.weapon, o) + p.id;
  gunPictures();
  if (look !== KIT.look) {
    KIT.look = look;
    if (KIT.g) KIT.stand.remove(KIT.g);
    KIT.stand.add((KIT.g = realPerson(p.skill, p.weapon, o)));
    KIT.at = now;
  }
  // its pictures arrive a moment after the shape, so keep drawing for a little while
  const shown = look + KIT.turn.toFixed(2);
  if (shown === KIT.shown && now - KIT.at > 2500) return false;
  if (shown !== KIT.shown) KIT.at = Math.max(KIT.at, now - 2200);
  KIT.shown = shown;
  KIT.stand.rotation.y = KIT.turn;
  personShot(el, 48);
  return true;
}
// Each gun from the side, for the squares it takes. They are drawn once, when the Kit screen is first open
function gunPictures() {
  if (KIT.pics.ak || typeof makeGun !== 'function') return;
  const cv = document.createElement('canvas'),
    cx = cv.getContext('2d', { willReadFrequently: true }),
    was = KIT.g,
    turn = KIT.stand.rotation.y,
    back = kitS.background;
  if (was) KIT.stand.remove(was);
  KIT.stand.rotation.y = 0;
  for (const k in WEAPONS) {
    const g = GEAR[k] && makeGun(k);
    if (!g) continue;
    const [w, h] = sizeOf(k),
      box = new THREE.Box3().setFromObject(g),
      s = box.getSize(new THREE.Vector3()),
      m = box.getCenter(new THREE.Vector3()),
      half = Math.max(s.z / 2, ((s.y / 2) * w) / h) * 1.04,
      cam = new THREE.OrthographicCamera(-half, half, (half * h) / w, (-half * h) / w, 0.01, 40);
    cam.position.set(m.x - 10, m.y, m.z);
    cam.lookAt(m);
    cv.width = w * 60;
    cv.height = h * 60;
    KIT.stand.add(g);
    // drawn on black and on white: what differs is the empty part
    const on = ['#000000', '#ffffff'].map(c => {
      kitS.background = new THREE.Color(c);
      kitShot(cv, cam);
      return cx.getImageData(0, 0, cv.width, cv.height);
    });
    KIT.stand.remove(g);
    const [a, b] = on.map(i => i.data);
    for (let i = 0; i < a.length; i += 4) {
      const al = 255 - Math.max(0, b[i + 1] - a[i + 1]);
      for (let j = 0; j < 3; j++) a[i + j] = al ? Math.min(255, (a[i + j] * 255 * 1.5) / al + 22) : 0; // lighter, to stand out on the squares
      a[i + 3] = al;
    }
    cx.putImageData(on[0], 0, 0);
    KIT.pics[k] = cv.toDataURL();
  }
  kitS.background = back;
  KIT.stand.rotation.y = turn;
  if (was) KIT.stand.add(was);
  KIT.key = '';
}
// A picture of anyone, on any canvas: who you may be in the story
function personPicture(el, g, turn, far) {
  if (!kitS) kitScene();
  const was = KIT.g;
  if (was) KIT.stand.remove(was);
  KIT.stand.add(g);
  KIT.stand.rotation.y = turn;
  personShot(el, far, 14);
  KIT.stand.remove(g);
  if (was) KIT.stand.add(was);
}
// far and high: where the camera stands. It looks at the waist, or at `at`
function personShot(el, far, at = 9.3) {
  kitCam.position.set(0, at + 2.7, far);
  kitCam.lookAt(0, at, 0);
  kitShot(el, kitCam);
}
function kitShot(el, cam) {
  const pr = ren.getPixelRatio(),
    was = ren.getViewport(new THREE.Vector4()),
    big = ren.domElement,
    k = Math.min(1, big.width / el.width, big.height / el.height),
    w = el.width * k,
    h = el.height * k,
    shade = ren.shadowMap.needsUpdate;
  ren.shadowMap.needsUpdate = false;
  ren.setRenderTarget(null);
  ren.setViewport(0, 0, w / pr, h / pr);
  ren.render(kitS, cam);
  el.getContext('2d').drawImage(big, 0, big.height - h, w, h, 0, 0, el.width, el.height);
  ren.setViewport(was);
  ren.shadowMap.needsUpdate = shade;
}
{
  let x = null;
  $('kit').addEventListener('pointerdown', e => {
    if (e.target.id !== 'kitpic') return;
    x = e.clientX;
    e.target.setPointerCapture(e.pointerId);
  });
  $('kit').addEventListener('pointermove', e => {
    if (x == null) return;
    KIT.turn += (e.clientX - x) * 0.012;
    x = e.clientX;
  });
  for (const k of ['pointerup', 'pointercancel']) $('kit').addEventListener(k, () => (x = null));
  $('kit').addEventListener('click', kitClick);
  $('kit').addEventListener('pointerdown', dragStart);
  $('kit').addEventListener('pointermove', dragMove);
  $('kit').addEventListener('pointerup', dragEnd);
  $('kit').addEventListener('pointercancel', dragEnd);
  $('kit').addEventListener('dragstart', e => e.preventDefault());
  const turnIt = () => {
    if (KIT.drag && KIT.drag.on) {
      KIT.drag.r = KIT.drag.r ? 0 : 1;
      [KIT.drag.gx, KIT.drag.gy] = [KIT.drag.gy, KIT.drag.gx];
      dragMove();
    } else if (KIT.pick && kitTeam()) {
      const p = P(KIT.who),
        w = turnThing(kitTeam(), p, KIT.pick);
      if (!w) KIT.pick = lastPut(p);
      kitDone(p, w);
    } else return false;
    return true;
  };
  // R turns what is dragged or picked, before the game takes the key for something else
  addEventListener(
    'keydown',
    e => {
      if (UI.kit && (e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey && turnIt()) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  $('kit').addEventListener('contextmenu', e => {
    if (KIT.drag || e.target.closest('.kthing')) {
      e.preventDefault();
      if (KIT.drag && KIT.drag.on) turnIt();
    }
  });
  $('kit').addEventListener('change', e => {
    KIT.key = '';
    panelChange(e);
    drawKit(true);
  });
}
