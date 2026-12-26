// The Kit screen: one person at a time, how they look, what is on them, and what is in the stores. The rules are in kit.js.
const KIT_NAME = {
    food: ['food', 'food', 'A day of food for one person'],
    batt: ['battery', 'batteries', 'A spare battery for the radio'],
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
    vest: ['plate vest', 'plate vests', 'Not worn, only carried'],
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
    ruck: 'M7 8a5 5 0 0 1 10 0v12H7zM9 13h6v5H9zM10 4V2h4v2M7 11H4v7h3M17 11h3v7h-3',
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
              : k === 'frs' || k === 'found'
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

const KIT = { key: '', turn: 0.45, who: null, at: 0, shown: '' };
const kitTeam = () => (UI.field ? UI.field : sels().length === 1 ? sels()[0] : null);
function openKit(on = !UI.kit) {
  UI.kit = on;
  KIT.key = '';
  drawKit(true);
}
// One row of spaces, with what is in them. Things that can be put back at camp are buttons
function kitRow(p, name, list, size, home, note = '') {
  const used = list.reduce((s, q) => s + q.s, 0),
    item = q => {
      const word = cap1(kitWord(q.k, q.n, p)),
        text = `${kitIcon(q.k, p)}<b>${q.n}</b><span>${esc(word)}</span>`,
        css = `style="flex:${Math.max(1, q.s)} 1 0"`;
      const key = q.k === 'mags' ? 'ammo' : q.k;
      return home && !GEAR[key]
        ? `<button class="kitem" ${css} data-less="${key}" title="Put one back in the stores">${text}</button>`
        : `<div class="kitem" ${css} title="${esc(KIT_NAME[key] ? KIT_NAME[key][2] : word)}">${text}</div>`;
    },
    left = Math.max(0, size - used);
  return `<div class="krow"><h4>${name}<span class="dim">${size ? `${+used.toFixed(1)} of ${size}` : note}</span></h4><div class="kslots ${used > size && size ? 'over' : ''}">${list.map(item).join('')}${Array.from({ length: Math.ceil(left) }, (_, i) => (left - i < 1 ? `<i style="flex-grow:${left - i}"></i>` : '<i></i>')).join('')}</div></div>`;
}
// The belt, one magazine or box at a time, so that a half-used one shows
function kitBelt(p, n, home) {
  const per = gunPer(p),
    unit = unitOf(p.weapon),
    one = i => {
      const left = home ? per : Math.min(per, p.ammo - i * per),
        text = `${kitIcon('mags', p)}<b>${left}</b><span>${unit}</span>`,
        name = `One ${WEAPONS[p.weapon].pack[0]}`;
      return home
        ? `<button class="kitem" data-less="ammo" title="${name}. Click to put one back in the stores">${text}</button>`
        : `<div class="kitem" title="${name}">${text}</div>`;
    };
  return `<div class="krow"><h4>Belt<span class="dim">${n} ${kitWord('mags', n, p)}</span></h4><div class="kslots belt">${Array.from({ length: n }, (_, i) => one(i)).join('') || '<i></i>'}</div></div>`;
}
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
function kitSecond(t, p, sure) {
  const s = gearOf(t),
    now = p.second ? p.second.weapon : '',
    can = kitHands(t, sure) && p.weapon !== 'none' ? QUIET.second.filter(w => w === now || (s[w] > 0 && w !== p.weapon)) : [];
  if (!now && !can.length) return '';
  return `<div class="kgun">${kitIcon(now || 'bow')}<div>${
    can.length
      ? `<select data-second="${p.id}" aria-label="Second weapon for ${esc(p.name)}"><option value="">No second weapon</option>${can.map(w => `<option value="${w}" ${w === now ? 'selected' : ''}>${WEAPONS[w].name}${w === now ? '' : ` (${s[w]})`}</option>`).join('')}</select>`
      : `<b>${WEAPONS[now].name}</b>`
  }<span class="dim small">${now ? `Second weapon${sure ? `, ${p.second.ammo} ${unitOf(now)}` : ''}. N swaps on foot` : 'Carried beside the first'}</span></div></div>`;
}
function kitPerson(t, p, home, sure) {
  const w = WEAPONS[p.weapon],
    g = G.camp.gear,
    guns = home ? Object.keys(WEAPONS).filter(k => k === p.weapon || g[k] > 0) : [],
    lv = p.armor > 0 ? `Level ${NIJ[p.lv || LOOT.vestLv].short} armor, ${Math.round(p.armor)}%` : 'No armor',
    mags = home ? p.pack.ammo : Math.ceil(p.ammo / (gunPer(p) || 1)),
    belt = Math.min(mags, usualAmmo(p.weapon)),
    L = layout(t),
    has = { ...L.on[p.id].has, mags: Math.max(0, mags - usualAmmo(p.weapon)) },
    s = stowed(p, has),
    room = pouches(p),
    lb = Math.round(
      wornPounds(p) +
        Object.keys(L.on[p.id].has).reduce((n, k) => n + L.on[p.id].has[k] * poundsOf(k), 0) +
        (t.radio && t.people[0] === p.id ? poundsOf(t.radio) : 0),
    ),
    slow = Math.round((1 - burden(t)) * 100);
  let h = `<div class="kgun">${kitIcon(p.weapon === 'none' ? 'parts' : p.weapon)}<div>${
    guns.length > 1 && !UI.intro
      ? `<select data-gun="${p.id}" aria-label="Weapon for ${esc(p.name)}">${guns.map(k => `<option value="${k}" ${k === p.weapon ? 'selected' : ''}>${WEAPONS[k].name}${k === p.weapon ? '' : ` (${g[k]})`}</option>`).join('')}</select>`
      : `<b>${w.name}</b>`
  }<span class="dim small">${gunPer(p) ? (sure ? `${p.ammo} ${unitOf(p.weapon)} in all, ${gunPer(p)} to a ${WEAPONS[p.weapon].pack[0]}` : 'One ' + magLine(p)) : 'Nothing to shoot with'}</span>${p.weapon === 'none' ? '' : `<span class="dim small">${cap1(AMMO[GUNS[p.weapon].ammo].name)}, ${gunWorks(p.weapon)}, ${sightName(p)}</span>`}</div>${kitCan(t, p, sure)}</div>${kitSecond(t, p, sure)}`;
  const vests = home && !UI.intro ? ['vest', 'soft'].filter(k => g[k] > 0 || (p.armor > 0 && vestOf(p) === k)) : [],
    line =
      p.armor > 0
        ? room.vest
          ? `Its pouches hold ${CARRY.vest} more`
          : 'Stops handguns, no rifle. No pouches'
        : UI.intro
          ? 'Your old vest hangs in the cabinet'
          : 'Taken from soldiers and police, when you find some';
  h += `<div class="kgun">${kitIcon('vest')}<div>${
    vests.length
      ? `<select data-vest="${p.id}" aria-label="Armor for ${esc(p.name)}"><option value="">No armor</option>${vests.map(k => (p.armor > 0 && vestOf(p) === k ? `<option value="${k}" selected>${lv}</option>` : `<option value="${k}">${cap1(GEAR[k].name)} (${g[k]})</option>`)).join('')}</select>`
      : `<b>${lv}</b>`
  }<span class="dim small">${line}</span></div>${UI.intro && home && (p.armor > 0 || g.vest > 0) ? `<label><input type="checkbox" data-vest="${p.id}" ${p.armor > 0 ? 'checked' : ''}> Wear</label>` : ''}</div>`;
  if (!UI.intro) h += kitWorn(t, p, sure);
  if (!sure) return h + '<p class="small dim">You will know what is left in their ruck when you next hear from them.</p>';
  if (home && !UI.intro) h += kitShoots(p, guns);
  if (gunPer(p)) h += kitBelt(p, belt, home);
  h += kitRow(p, 'Pockets', s.pockets, room.pockets, home);
  if (room.vest) h += kitRow(p, 'Armor pouches', s.vest, room.vest, home);
  h += p.ruck
    ? kitRow(p, `Ruck${home ? `<button data-ruck="0">${UI.intro ? 'Leave it' : 'Leave it at camp'}</button>` : ''}`, s.ruck, room.ruck, home)
    : `<div class="krow"><h4>No ruck${home && G.camp.rucks > 0 ? '<button data-ruck="1">Take a ruck</button>' : ''}</h4><p class="small dim">Pockets and belt only. Lighter, but little room for what they find.</p></div>`;
  h += `<div class="kload"><b>${lb} pounds</b><span class="${slow ? 'k-warn' : 'k-good'}">${t.truck ? 'The truck carries it' : slow ? `${t.people.length > 1 ? 'The group walks' : 'Walks'} ${slow}% slower` : 'Walks at full pace'}</span><i><u style="width:${clamp((lb / 80) * 100, 2, 100)}%;background:var(--${slow > 15 ? 'bad' : slow ? 'warn' : 'good'})"></u></i></div>`;
  if (held_(L.over))
    h += `<p class="small">In the truck: ${esc(
      Object.keys(L.over)
        .map(k => `${L.over[k]} ${kitWord(k, L.over[k], p)}`)
        .join(', '),
    )}.</p>`;
  return h;
}
// What was found and can go on anyone: a line for each part of the body, with what there is to put on it and what that does
function kitWorn(t, p, sure) {
  const s = gearOf(t),
    can = kitHands(t, sure),
    rows = Object.keys(WEAR_SLOTS).map(slot => {
      const now = wornIn(p, slot),
        L = Object.keys(WEARS).filter(k => WEARS[k].slot === slot && (k === now || (can && s[k] > 0)));
      if (!L.length) return '';
      const none = slot === 'suit' ? 'Their own clothes' : `Nothing on the ${slot === 'over' ? 'shoulders' : slot}`,
        does = does_;
      return `<div class="kgun">${kitIcon(L[0])}<div>${
        can
          ? `<select data-wear="${slot}" data-on="${p.id}" aria-label="${WEAR_SLOTS[slot]} for ${esc(p.name)}"><option value="">${none}</option>${L.map(k => `<option value="${k}" title="${does(k)}" ${k === now ? 'selected' : ''}>${cap1(WEARS[k].name)}${s[k] > 1 && k !== now ? ` (${s[k]})` : ''}: ${WEARS[k].short}</option>`).join('')}</select>`
          : `<b>${cap1(WEARS[now].name)}</b>`
      }<span class="dim small">${now ? `${does(now)}. ${WEARS[now].lb} pound${WEARS[now].lb > 1 ? 's' : ''}` : `${cap1(WEAR_SLOTS[slot].toLowerCase())}: ${L.length} to choose from`}</span></div></div>`;
    }),
    look = atCamp(t) ? wearHints() : [];
  return (
    rows.join('') +
    (look.length
      ? `<details class="kshoot"><summary>Gear anyone can wear, still to be found</summary>${look.map(k => `<p class="small"><b>${cap1(WEARS[k].name)}.</b> ${does_(k)}. <span class="dim">${esc(WEARS[k].hint)}</span></p>`).join('')}<p class="small dim">Soldiers, peacekeepers and police wear helmets, night vision goggles and belts worth taking.</p></details>`
      : '')
  );
}
const does_ = k => esc(WEARS[k].does);
const KIT_BANGS = ['charge', 'nade', 'smoke', 'trip', 'hatchet', 'fellaxe'];
// Charges, grenades and wires are packed one click at a time. When no more can go in, the next click puts them all back
const moreBangs = (t, k) => G.camp.gear[k] > 0 && Object.values(layout(t).on).some(o => o.room >= GEAR[k].load);
function kitBang(t, k) {
  const n = t.bag[k] || 0,
    left = G.camp.gear[k];
  return n || left
    ? `<button class="kadd ${n ? 'on' : ''}" data-gear="${k}" ${n || moreBangs(t, k) ? '' : 'disabled'} title="${KIT_NAME[k][2]}. ${moreBangs(t, k) ? 'Click to pack one' : n ? 'Click to put them back' : 'No room for one'}">${kitIcon(k)}<span>${cap1(KIT_NAME[k][1])}</span><b>${n ? `${n} packed` : left}</b></button>`
    : '';
}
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
function kitStores(t, p) {
  const c = G.camp,
    full = layout(t).on[p.id].room,
    add = (k, name, n) =>
      `<button class="kadd" data-more="${k}" ${n < 1 || (full < spaceOf(k) && !(k === 'ammo' && p.pack.ammo < usualAmmo(p.weapon))) || (k === 'ammo' && !gunPer(p)) ? 'disabled' : ''} title="${esc(KIT_NAME[k][2])}">${kitIcon(k, p)}<span>${name}</span><b>${Math.max(0, n)}</b></button>`,
    gear = (k, name, have) =>
      have || t.bag[k]
        ? `<button class="kadd ${t.bag[k] ? 'on' : ''}" data-gear="${k}" title="${esc(KIT_NAME[k][2])}">${kitIcon(k)}<span>${name}</span><b>${t.bag[k] ? 'packed' : +have}</b></button>`
        : '';
  let h = '<h4>In the stores <span class="dim">click to pack</span></h4><div class="kstore">';
  for (const k of ['food', 'batt', 'meds']) h += add(k, cap1(KIT_NAME[k][1]), spare(k));
  h += add(
    'ammo',
    gunPer(p) ? cap1(WEAPONS[p.weapon].pack[1]) + (p.weapon === 'shotgun' ? ' of shells' : p.weapon === 'bow' ? ' of arrows' : '') : 'Ammo',
    spare('ammo', p),
  );
  h +=
    gear('decoy', 'Decoy repeater', c.decoys) +
    gear('rep', 'Repeater', c.reps) +
    gear('ham', 'Spare ham radio', c.radios.ham) +
    gear('scanner', 'Scanner', c.scanner) +
    KIT_BANGS.map(k => kitBang(t, k)).join('');
  if (UI.intro)
    // the storeroom at home holds more than the camp ever will
    for (const k in HOME_GEAR) {
      const [name, load, lb] = HOME_GEAR[k],
        on = t.bag[k];
      h += `<button class="kadd ${on ? 'on' : ''}" data-home="${k}" ${on || full >= load ? '' : 'disabled'} title="${lb} pounds, ${load} space${load > 1 ? 's' : ''}">${kitIcon(k)}<span>${name}</span><b>${on ? 'packed' : lb + ' lb'}</b></button>`;
    }
  h += '</div>';
  if (UI.intro) return h;
  if (!c.decoys && !t.bag.decoy)
    h += `<div class="row small"><span class="dim" style="flex:1">${c.job && c.job.id === 'decoy' ? 'The workshop is building a decoy repeater.' : `No decoy repeater yet: ${BUILDS.decoy.parts} parts, ${BUILDS.decoy.batt} battery.`}</span>${c.job ? '' : '<button data-build="decoy">Build one</button>'}</div>`;
  if (dressed(t) || c.gear.uni + (t.bag.uni || 0) >= t.people.length)
    h += `<div class="row small"><label><input type="checkbox" data-uni ${dressed(t) ? 'checked' : ''}> Wear captured uniforms. Harder to pick out from a distance</label></div>`;
  return h;
}
function kitOrders(t, home) {
  const r = G.camp.radios,
    opt = (v, now, text) => `<option value="${v}" ${v === now ? 'selected' : ''}>${text}</option>`;
  let h = `<h4>Radio</h4>${
    home
      ? `<select data-radio aria-label="Radio">${opt('', t.radio || '', 'No radio')}${['ham', 'frs'].map(k => (t.radio === k || r[k] ? opt(k, t.radio, k === 'frs' ? 'Walkie-talkie (FRS)' : RADIO[k].name) : '')).join('')}</select>`
      : `<p class="small">${t.radio ? (t.radio === 'frs' ? 'Walkie-talkie' : RADIO[t.radio].name) : 'No radio'}</p>`
  }`;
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
  if (!force && ae && el.contains(ae) && ae.tagName === 'SELECT') return;
  if (!t.people.includes(KIT.who)) KIT.who = t.people[0];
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
    }<div class="klook"><canvas id="kitpic" width="420" height="600" aria-label="${esc(p.name)}, seen from the front. Drag to turn"></canvas><h3>${esc(p.name)}</h3><p class="small"><b>${esc(trade)}.</b> ${core(p) ? SKILL[p.skill] + '.' : ''}${esc(alsoCan(p))}</p><p class="small dim">Wears: ${esc(wears(t, p).replace(/^./, c => c.toLowerCase()))}.${p.kit ? ` Always has: ${esc(p.kit.toLowerCase().replace('morse', 'Morse'))}.` : ''}</p><p class="small">${sure && p.wound ? '<span class="k-bad">Wounded.</span> ' : ''}${wanted(p) ? '<span class="k-bad">The soldiers know this face.</span> ' : ''}${sure ? `<span class="${p.mood < 40 ? 'k-warn' : 'dim'}">${bearsUp(p)}.</span>` : ''}${sure && hungry(t) ? ' <span class="k-bad">Hungry.</span>' : ''}${sure && coldWord(p) ? ` <span class="k-bad" title="They walk slower and fight worse until they have been warm">${coldWord(p)}.</span>` : ''}</p>${many && core(p) && leads(t).length > 1 && !UI.field ? `<button data-off="${p.id}">Split off from the group</button>` : ''}</div>
    <div class="kman">${kitPerson(t, p, home, sure)}</div><div class="kside">${home ? kitStores(t, p) : `<h4>Supplies</h4>${supplyLine(t, sure)}`}${kitOrders(t, home)}</div></div>`;
  el.hidden = false;
  h = keyWords(homeWords(h), 'foot');
  if (h !== KIT.key) {
    const y = el.querySelector('.kbody') ? el.querySelector('.kbody').scrollTop : 0;
    KIT.key = h;
    el.innerHTML = h;
    el.querySelector('.kbody').scrollTop = y;
    KIT.shown = '';
  }
}
// Clicks that only this screen has. The rest are the same as in the panels
function kitClick(e) {
  const b = e.target.closest('button'),
    t = kitTeam();
  if (!b || !t) return;
  const d = b.dataset,
    p = P(KIT.who);
  let w = null;
  b.blur();
  if ('kitClose' in d) return openKit(false);
  if (d.person) KIT.who = d.person;
  else if (d.more) w = packOne(t, p, d.more, 1);
  else if (d.less) w = packOne(t, p, d.less, -1);
  else if (d.gear) w = pack(t, d.gear, KIT_BANGS.includes(d.gear) ? moreBangs(t, d.gear) : !t.bag[d.gear]);
  else if (d.take) giveWeapon(t, p, d.take);
  else if (d.home) {
    const on = !t.bag[d.home];
    t.bag[d.home] = on ? 1 : 0;
    G.camp.gear[d.home] = on ? 0 : 1;
    if (on) say(first(p.id), HOME_GEAR[d.home][3]);
  } else if (d.ruck) w = wearRuck(t, p, d.ruck === '1');
  else return panelClick(e);
  if (w) UI.intro ? say(first(p.id), w) : toast(esc(w));
  KIT.key = '';
  drawKit(true);
  drawTop();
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
  const o = { vest: p.armor > 0, uni: dressed(t), ruck: !!p.ruck, can: !!p.can, sight: sightOf(p), ...wornLook(p) },
    look = lookKey(p.skill, p.weapon, o) + p.id;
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
  ren.render(kitS, kitCam);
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
  $('kit').addEventListener('change', e => {
    KIT.key = '';
    panelChange(e);
    drawKit(true);
  });
}
