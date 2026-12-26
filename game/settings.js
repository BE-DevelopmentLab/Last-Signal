// Settings: which key does what, mouse and stick speed, text size. They belong to the player, not to a game, so they are kept apart from saved games.
// The rest of the game only ever sees the normal keys: keyFor turns the key that was pressed into the one it stands for,
// and keyWords turns the normal keys in a text into the ones the player has chosen.
const SET_AT = 'last-signal-settings',
  SET_NEW = { keys: {}, mouse: 1, aim: 1, flip: false, stick: 1, stickFlip: false, text: 1 },
  TEXT_SIZES = [
    [1, 'Normal'],
    [1.15, 'Large'],
    [1.35, 'Largest'],
  ];
const SET = { ...SET_NEW };
// 2: on foot, F uses things and X breaks away, and Q and E do nothing: they are kept for leaning (Brad, Dec 26, 2026)
const KEYS_AS = 2,
  KEYS_MOVED = ['foot:e', 'foot:f', 'foot:x', 'foot:q', 'foot:tab'];

// Every key a player may change: [normal key, what it does]. A new key in field.js or ui.js needs a line here. The same letter may do one thing on foot and another on the map
const KEYS = [
  {
    name: 'On foot: moving and looking',
    at: 'foot',
    list: [
      ['w', 'Forward, or the gas pedal'],
      ['s', 'Backward, or the brake'],
      ['a', 'Left'],
      ['d', 'Right'],
      ['shift', 'Run'],
      ['z', 'Sneak'],
      [' ', 'Climb over, or pause'],
      ['tab', 'Other shoulder'],
      ['alt', 'Hold to look round: the view turns, the body and the aim stay'],
      ['b', 'Binoculars'],
      ['l', 'Light'],
    ],
  },
  {
    name: 'On foot: hands and weapons',
    at: 'foot',
    list: [
      ['f', 'Function: use what you look at'],
      ['r', 'Reload'],
      ['n', 'Other weapon'],
      ['j', 'Semi or full auto'],
      ['i', 'Throw a grenade'],
      ['o', 'Throw smoke'],
      ['g', 'Place a charge'],
      ['t', 'Set off the charge'],
      ['u', 'Put up a tripwire'],
      ['y', 'Drag a body'],
      ['m', 'Strike with the hatchet or the axe'],
      ['p', 'Pack the radio in a raid'],
    ],
  },
  {
    name: 'On foot: orders',
    at: 'foot',
    list: [
      ['`', 'Open the orders, free the mouse'],
      [';', 'Fire with me'],
      ['x', 'Break away'],
      ['c', 'Stealth, Patrol, Attack, Ambush'],
      ['h', 'Hold here or follow'],
    ],
  },
  {
    name: 'On the map',
    at: 'map',
    list: [
      ['w', 'Move the view up'],
      ['s', 'Move the view down'],
      ['a', 'Move the view left'],
      ['d', 'Move the view right'],
      ['q', 'Turn the view left'],
      ['e', 'Turn the view right'],
      ['z', 'Tilt the view down'],
      ['x', 'Tilt the view up'],
      [' ', 'Pause'],
      ['r', 'Radio room'],
      ['m', 'Flat map'],
      ['c', 'Radio reach'],
      ['g', 'Make a group'],
      ['t', 'How they travel'],
      ['h', 'Hold'],
    ],
  },
  {
    name: 'Everywhere',
    at: 'both',
    list: [
      ['v', 'Go on foot, or back to the map'],
      ['k', 'Kit'],
    ],
  },
];
const BINDS = KEYS.flatMap(s => s.list.map(([k, name]) => ({ id: s.at + ':' + k, at: s.at, k, name }))),
  // these always do the same thing
  FIXED =
    /^(escape|enter|[0-9]|\+|-|=|f[0-9]+|control|alt|altgraph|meta|capslock|numlock|scrolllock|contextmenu|dead|process|unidentified|compose|printscreen|pause)$/,
  bindOf = id => BINDS.find(b => b.id === id),
  boundTo = b => SET.keys[b.id] || b.k;
// For each place: from the key pressed to the normal one, and from the normal one to the key to press
const KEYMAP = { foot: {}, map: {} };
function keysReady() {
  for (const at of ['foot', 'map']) {
    const L = BINDS.filter(b => b.at === at || b.at === 'both'),
      m = { from: new Map(), to: new Map(), changed: false };
    for (const b of L) if (boundTo(b) !== b.k) ((m.changed = true), m.from.set(b.k, '')); // its normal key does nothing now, unless something else took it
    for (const b of L) {
      m.from.set(boundTo(b), b.k);
      m.to.set(b.k, boundTo(b));
    }
    KEYMAP[at] = m;
  }
}
// Gives an action a key. Whatever had that key gets the old one, so that nothing is ever without a key
function bindKey(id, key) {
  const b = bindOf(id),
    old = boundTo(b);
  if (old === key) return;
  if (key === b.k) delete SET.keys[id];
  else SET.keys[id] = key;
  for (const o of BINDS) if (o !== b && (o.at === b.at || o.at === 'both' || b.at === 'both') && boundTo(o) === key) bindKey(o.id, old);
}
// In a scene, in a menu and while choosing who you are, keys are what they are
const keyPlace = () => (UI.title || UI.cast || FILM.on ? null : UI.field && !UI.room ? 'foot' : 'map');
function keyFor(e) {
  if (e.normal != null) return e.normal; // from the controller
  const k = (e.key || '').toLowerCase(),
    at = keyPlace(),
    m = at && KEYMAP[at].from;
  return m && m.has(k) ? m.get(k) : k;
}

// ---- The keys in words ----
const KEY_WORDS = {
    ' ': 'Space',
    arrowup: 'Up arrow',
    arrowdown: 'Down arrow',
    arrowleft: 'Left arrow',
    arrowright: 'Right arrow',
    pageup: 'Page up',
    pagedown: 'Page down',
  },
  keyLabel = k => KEY_WORDS[k] || (k.length === 1 ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1)),
  keyName = (k, at = keyPlace() || 'foot') => padName(k, at) || keyLabel(KEYMAP[at].to.get(k) || k);
const KEY_TEXT =
  /<[^>]*>|\bW A S D\b|\bA (?=and D\b)|\((?:A|I|;)\)|`|\b[Pp]ress I\b|\bI(?= throws)|(?<![\w'’.&#/-])[B-HJ-Z](?![\w'’/-]|\.\w)|\b(?:Space|Tab|Shift)\b/g;
function keyWords(s, at = keyPlace() || 'foot') {
  if (typeof s !== 'string' || (!KEYMAP[at].changed && !PAD.on)) return s;
  const one = w => esc(keyName(w === 'Space' ? ' ' : w.toLowerCase(), at));
  return s.replace(KEY_TEXT, w => {
    if (w[0] === '<') return w;
    if (w === 'W A S D') return PAD.on ? 'Left stick' : [...'WASD'].map(one).join(' ');
    if (w === 'A ') return one('A') + ' ';
    if (w[0] === '(') return `(${one(w[1])})`;
    if (/ress I$/.test(w)) return w.slice(0, -1) + one('I');
    return one(w);
  });
}
// How to play speaks of the map in some points and of being on foot in others
const HELP_MAP = /^<li><b>(You control your six|Sit in the radio)/;
const helpText = () =>
  homeWords(HELP)
    .split(/(?=<li>|<p )/)
    .map(q => keyWords(q, HELP_MAP.test(q) || q.startsWith('<p ') ? 'map' : 'foot'))
    .join('') +
  '<p class="dim small">Under More you can save the game in one of three slots, load it again, and change keys, mouse speed, text size and sound.</p>';

// ---- Keeping them ----
function applySettings() {
  keysReady();
  document.documentElement.style.setProperty('--text', SET.text);
  for (const [id, k] of [
    ['bRoom', 'r'],
    ['bFlat', 'm'],
    ['bReach', 'c'],
  ])
    $(id).title = keyLabel(KEYMAP.map.to.get(k));
  leftKey = barKey = hudKey = '';
}
function keepSettings() {
  applySettings();
  try {
    localStorage.setItem(SET_AT, JSON.stringify({ ...SET, as: KEYS_AS }));
  } catch (e) {
    /* storage may be off: they last until the page is closed */
  }
}
// Only what makes sense is taken over, so that a damaged or older entry cannot leave someone without keys
function readSettings(o) {
  const num = (v, a, b) => (typeof v === 'number' && v >= a && v <= b ? v : 1);
  Object.assign(SET, SET_NEW, { keys: {} });
  if (!o || typeof o !== 'object') return;
  SET.mouse = num(o.mouse, 0.2, 3);
  SET.aim = num(o.aim, 0.2, 3);
  SET.stick = num(o.stick, 0.2, 3);
  SET.flip = !!o.flip;
  SET.stickFlip = !!o.stickFlip;
  SET.text = TEXT_SIZES.some(t => t[0] === o.text) ? o.text : 1;
  const was = { ...o.keys };
  // kept before those actions got other keys: they start from the new ones
  if (o.as !== KEYS_AS) for (const id of KEYS_MOVED) delete was[id];
  for (const b of BINDS) {
    const k = was[b.id];
    if (typeof k === 'string' && k && k !== b.k && k === k.toLowerCase() && !FIXED.test(k)) SET.keys[b.id] = k;
  }
  // two actions on one key, for example after an update brought a new one: back to the normal keys
  for (const at of ['foot', 'map']) {
    const L = BINDS.filter(b => b.at === at || b.at === 'both').map(boundTo);
    if (new Set(L).size < L.length) SET.keys = {};
  }
}
try {
  readSettings(JSON.parse(localStorage.getItem(SET_AT)));
} catch (e) {
  /* storage may be off */
}
applySettings();

// ---- The page ----
const SETUI = { wait: null, from: null };
// Back to where it was opened from: the title, the end of a game, or the game itself
function pageFrom() {
  if (!UI.title) SETUI.from = null;
  else if (!$('titleCard').dataset.page) SETUI.from = $('titleCard').dataset.mode || 'start';
}
function pageOpen(name, html) {
  if (!UI.title) {
    document.body.classList.add('titled');
    UI.title = true;
    UI.was = UI.speed;
    setSpeed(0);
    $('title').hidden = false;
    $('more').hidden = true;
  }
  const c = $('titleCard'),
    y = c.dataset.page === name ? $('title').scrollTop : 0;
  c.dataset.page = name;
  c.innerHTML = html;
  $('title').scrollTop = y;
}
function pageBack() {
  SETUI.wait = null;
  if (SETUI.from) return showTitle(SETUI.from);
  hideTitle();
  setSpeed(UI.was || 0);
}
const pageBackWord = () => (SETUI.from ? 'Back' : 'Back to the game');
function openSettings() {
  pageFrom();
  drawSettings();
}
function drawSettings() {
  const pick = (name, now, L) =>
      `<span class="grp">${L.map(([v, w]) => `<button data-set="${name}" data-v="${v}" class="${String(v) === String(now) ? 'on' : ''}">${w}</button>`).join('')}</span>`,
    slide = (name, v, a, b, word) =>
      `<input type="range" data-slide="${name}" min="${a}" max="${b}" step="5" value="${Math.round(v * 100)}" aria-label="${word}"><output>${Math.round(v * 100)}%</output>`,
    row = (word, what) => `<div class="setrow"><span>${word}</span>${what}</div>`,
    yes = [
      [false, 'Normal'],
      [true, 'Upside down'],
    ];
  pageOpen(
    'settings',
    `<h1>Settings</h1><button class="big on" data-page-back>${pageBackWord()}</button>
    <h2>Sound, picture and text</h2>
    ${row('Volume', slide('sound', UI.sound, 0, 100, 'Volume'))}
    ${row(
      'Graphics',
      pick('gfx', GFX.mode, [
        ['auto', 'Automatic'],
        ['smooth', 'Smooth'],
        ['best', 'Best'],
      ]),
    )}
    ${row('Text size', pick('text', SET.text, TEXT_SIZES))}
    <h2>Mouse, on foot</h2>
    ${row('Speed', slide('mouse', SET.mouse, 20, 300, 'Mouse speed'))}
    ${row('Speed while aiming', slide('aim', SET.aim, 20, 300, 'Mouse speed while aiming'))}
    ${row('Up and down', pick('flip', SET.flip, yes))}
    <h2>Controller</h2>
    <p class="small dim">${esc(padFound())}</p>
    ${
      PADSET.on
        ? row('Stick speed', slide('stick', SET.stick, 20, 300, 'Stick speed')) +
          row('Up and down', pick('stickFlip', SET.stickFlip, yes)) +
          `<details><summary>What the buttons do</summary>${padTable()}</details>`
        : ''
    }
    <h2>Keys</h2>
    <p class="small dim">Click a key, then press the new one. If something else uses it, the two trade places. Esc, Enter, the numbers, + and − cannot be changed.</p>
    ${KEYS.map(
      s =>
        `<h3>${s.name}</h3><div class="setkeys">${s.list
          .map(([k, name]) => {
            const id = s.at + ':' + k,
              b = bindOf(id);
            return `<div><span>${name}</span><button data-key="${id}" aria-label="${esc(name)}: ${esc(keyLabel(boundTo(b)))}. Change" class="${SETUI.wait === id ? 'on' : boundTo(b) !== k ? 'changed' : ''}">${SETUI.wait === id ? 'Press a key' : esc(keyLabel(boundTo(b)))}</button></div>`;
          })
          .join('')}</div>`,
    ).join('')}
    <div class="row" style="margin-top:14px"><button data-set="reset">Put all keys back to normal</button></div>
    <button class="big on" data-page-back>${pageBackWord()}</button>`,
  );
}
$('titleCard').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if ('pageBack' in d) return pageBack();
  if (d.key) {
    SETUI.wait = SETUI.wait === d.key ? null : d.key;
    drawSettings();
    const again = document.querySelector(`[data-key="${d.key}"]`);
    if (again) again.focus();
  } else if (d.set) {
    if (d.set === 'gfx') {
      GFX.mode = d.v;
      if (d.v === 'auto') GFX.level = 1;
      GFX.wait = 90;
      gfxSave();
      gfxLabel();
    } else if (d.set === 'text') SET.text = +d.v;
    else if (d.set === 'flip' || d.set === 'stickFlip') SET[d.set] = d.v === 'true';
    else if (d.set === 'reset') SET.keys = {};
    SETUI.wait = null;
    keepSettings();
    drawSettings();
  }
});
$('titleCard').addEventListener('input', e => {
  const n = e.target.dataset.slide;
  if (!n) return;
  const v = e.target.value / 100;
  e.target.nextElementSibling.textContent = e.target.value + '%';
  if (n === 'sound') setSound(v);
  else {
    SET[n] = v;
    keepSettings();
  }
});
// While a key is being chosen nothing else hears the keyboard
addEventListener(
  'keydown',
  e => {
    if (!UI.title) return;
    if (SETUI.wait) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const k = (e.key || '').toLowerCase(),
        id = SETUI.wait;
      if (k !== 'escape' && FIXED.test(k)) return;
      SETUI.wait = null;
      if (k !== 'escape') {
        bindKey(id, k);
        keepSettings();
      }
      drawSettings();
      document.querySelector(`[data-key="${id}"]`).focus();
    } else if (e.key === 'Escape' && $('titleCard').dataset.page) {
      e.stopImmediatePropagation(); // the game must not hear it as well
      pageBack();
    }
  },
  true,
);
$('bSet').onclick = openSettings;
