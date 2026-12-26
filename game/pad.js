// A game controller (Xbox, PlayStation and others the browser knows). On foot the sticks walk and look and the buttons stand for keys.
// Everywhere else the left stick moves a pointer that clicks whatever it is on, so every screen works without its own controls.
const PAD = { on: false, was: [], stick: null, gas: 0, steer: 0, run: false, x: 0, y: 0, down: null, held: new Map(), id: '' };
// on: false, because for now the game is played with keyboard and mouse alone (Brad, Dec 26, 2026: "no other controllers are allowed at this time").
// Nothing is read from any device then. Set it to true to bring controllers back
const PADSET = { on: false, stuck: 0.5, wake: 0.35, dead: 0.18, look: 900, point: 950, edge: 26, zoom: 1.2, scroll: 900 };
// Button number: [name, normal key or what it does, in words]. The numbers are the browser's own order
const PADS = {
    foot: {
      0: ['A button', ' ', 'Climb over'],
      1: ['B button', 'z', 'Sneak'],
      2: ['X button', 'e', 'Use what is closest'],
      3: ['Y button', 'n', 'Other weapon'],
      4: ['LB', 'b', 'Binoculars'],
      5: ['RB', 'r', 'Reload'],
      6: ['LT', '', 'Aim, or brake'],
      7: ['RT', '', 'Shoot, or the gas pedal'],
      8: ['View button', 'tab', 'Orders and everything else'],
      9: ['Menu button', 'pause', 'Pause'],
      10: ['Left stick pressed', 'shift', 'Run, until you stop'],
      11: ['Right stick pressed', 'x', 'Other shoulder'],
      12: ['Up on the cross', 'q', 'Fire with me'],
      13: ['Down on the cross', 'f', 'Break away'],
      14: ['Left on the cross', 'c', 'Stealth, Patrol, Attack, Ambush'],
      15: ['Right on the cross', 'i', 'Throw a grenade'],
    },
    map: {
      0: ['A button', '', 'Click'],
      1: ['B button', 'escape', 'Back, or let go of whoever is picked'],
      2: ['X button', '', 'Send them here (right click)'],
      3: ['Y button', 'v', 'Go on foot with them'],
      4: ['LB', '', 'Hold it for Shift: pick more people, or a path'],
      5: ['RB', 'k', 'Kit'],
      6: ['LT', '-', 'Zoom out'],
      7: ['RT', '+', 'Zoom in'],
      8: ['View button', 'r', 'Radio room'],
      9: ['Menu button', ' ', 'Pause'],
      10: ['Left stick pressed', 'm', 'Flat map'],
      11: ['Right stick pressed', 'g', 'Make a group'],
      12: ['Up on the cross', 't', 'How they travel'],
      13: ['Down on the cross', 'h', 'Hold'],
      14: ['Left on the cross', 'prev', 'The one before'],
      15: ['Right on the cross', 'next', 'The next person'],
    },
  },
  padName = (k, at) => PAD.on && (Object.values(PADS[at]).find(b => b[1] === k) || [])[0];
const padTable = () =>
  [
    ['foot', 'On foot', 'Left stick walks, right stick looks.'],
    ['map', 'On the map and in every menu', 'Left stick moves the pointer, and the map at its edges. Right stick turns the map, or scrolls a page.'],
  ]
    .map(
      ([at, name, sticks]) =>
        `<h3>${name}</h3><p class="small">${sticks}</p><div class="setkeys">${Object.values(PADS[at])
          .map(b => `<div><span>${b[2]}</span><b>${b[0]}</b></div>`)
          .join('')}</div>`,
    )
    .join('') +
  '<p class="small dim">Names are from an Xbox controller; the others have the same buttons in the same places. Typing a message or a key still needs the keyboard.</p>';
// Only what the browser knows to be laid out like a game controller. Windows also reports wheels, flight sticks, some headsets and drawing tablets
// as controllers, and their axes rest anywhere: one of those once walked the character and turned the view by itself
function pads(all) {
  if (!PADSET.on) return [];
  try {
    return [...(navigator.getGamepads() || [])].filter(p => p && p.connected && (all || p.mapping === 'standard'));
  } catch (e) {
    PAD.barred = true; // a page inside another page may not be allowed to see it
    return [];
  }
}
const padFound = () => {
  const p = pads()[0];
  if (!PADSET.on) return 'Controllers are switched off for now. The game is played with keyboard and mouse.';
  return p
    ? 'Connected: ' + p.id.replace(/\s*\(.*/, '')
    : pads(true).length
      ? 'Found ' + pads(true)[0].id.replace(/\s*\(.*/, '') + ', which is not a game controller the browser knows. It is left alone.'
      : PAD.barred
        ? 'This page is not allowed to use a controller. The game on its own page is.'
        : 'None found. Connect one, then press a button on it.';
};

// ---- What it stands for ----
function padKey(type, k, shift) {
  const e = new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true, shiftKey: !!shift });
  e.normal = k;
  dispatchEvent(e);
}
function padHold(i, k) {
  PAD.held.set(i, k);
  padKey('keydown', k);
}
function padLet(i) {
  if (!PAD.held.has(i)) return;
  padKey('keyup', PAD.held.get(i));
  PAD.held.delete(i);
}
const padPoints = () =>
  UI.title || UI.cast || FILM.on || UI.room || !UI.field || busy() || !!F.talk || !!document.querySelector('[role=alertdialog]:not([hidden])');
const padUnder = () => document.elementFromPoint(PAD.x, PAD.y) || document.body;
function padMouse(type, el, button, buttons, shift) {
  // a made-up pointer cannot be captured, and does not need to be: it goes on to where it was pressed
  el.setPointerCapture = () => {};
  try {
    el.dispatchEvent(
      new PointerEvent(type, {
        pointerId: 9001,
        pointerType: 'mouse',
        isPrimary: true,
        bubbles: true,
        cancelable: true,
        clientX: PAD.x,
        clientY: PAD.y,
        button,
        buttons,
        shiftKey: !!shift,
      }),
    );
  } finally {
    delete el.setPointerCapture;
  }
}
function padPress(button, shift) {
  const el = padUnder();
  PAD.down = { el, button, x: PAD.x, y: PAD.y };
  padMouse('pointerdown', el, button, button ? 2 : 1, shift);
  padSlide();
}
// Sliders follow the pointer while it is pressed
function padSlide() {
  const q = PAD.down && PAD.down.el;
  if (!q || q.type !== 'range') return;
  const r = q.getBoundingClientRect();
  q.value = +q.min + clamp((PAD.x - r.left) / r.width, 0, 1) * (q.max - q.min);
  q.dispatchEvent(new Event('input', { bubbles: true }));
}
function padRelease(shift) {
  const d = PAD.down;
  if (!d) return;
  PAD.down = null;
  padMouse('pointerup', d.el, d.button, 0, shift);
  if (d.button || !d.el.isConnected || !(padUnder() === d.el || d.el.contains(padUnder()))) return;
  const s = d.el.closest('select');
  if (s) {
    // its list cannot be opened from a script, so each press takes the next choice
    const n = s.options.length;
    for (let i = 1, k = s.selectedIndex; i <= n; i++)
      if (!s.options[(k + i) % n].disabled) {
        s.selectedIndex = (k + i) % n;
        break;
      }
    s.dispatchEvent(new Event('input', { bubbles: true }));
    s.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (d.el.type === 'range') s || d.el.dispatchEvent(new Event('change', { bubbles: true }));
  else d.el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: PAD.x, clientY: PAD.y, shiftKey: !!shift, view: window }));
}
function padPerson(by) {
  const L = PEOPLE.map(p => G.teams.find(t => t.people.includes(p.id))).filter((t, i, a) => t && a.indexOf(t) === i),
    i = L.findIndex(t => UI.sel.includes(t.id));
  if (L.length) pickTeams([L[i < 0 ? (by > 0 ? 0 : L.length - 1) : (i + by + L.length) % L.length].id]);
}
// Lets go of everything, when the screen changes under it or the controller is gone
function padClear() {
  for (const i of [...PAD.held.keys()]) padLet(i);
  if (PAD.down) padMouse('pointercancel', PAD.down.el, PAD.down.button, 0);
  PAD.down = PAD.stick = null;
  PAD.gas = PAD.steer = 0;
  PAD.run = false;
  if (PAD.aims) V.ads = false;
  if (PAD.fires) V.let = true;
  PAD.aims = PAD.fires = false;
}
function padOff() {
  if (!PAD.on) return;
  const p = pads()[0];
  if (p) PAD.asleep = [0, 1, 2, 3].map(i => p.axes[i] || 0);
  padClear();
  PAD.on = false;
  $('padcur').hidden = true;
}
function padStep(dt) {
  const p = pads()[0];
  if (!p) return void (padOff(), (PAD.was = []), (PAD.rest = null));
  const raw = [0, 1, 2, 3].map(i => p.axes[i] || 0);
  // where its sticks lie when nobody touches them: a worn stick rests a little off the middle, and one that rests far off is not read at all
  if (PAD.id !== p.id + p.index || !PAD.rest) {
    PAD.id = p.id + p.index;
    PAD.rest = raw.slice();
    PAD.asleep = raw.slice();
    PAD.was = p.buttons.map(b => b.pressed || b.value > 0.4);
  }
  const cut = v => (Math.abs(v) < PADSET.dead ? 0 : (v - Math.sign(v) * PADSET.dead) / (1 - PADSET.dead)),
    [lx, ly, rx, ry] = raw.map((v, i) => (Math.abs(PAD.rest[i]) > PADSET.stuck ? 0 : cut(clamp(v - PAD.rest[i], -1, 1)))),
    down = p.buttons.map(b => b.pressed || b.value > 0.4),
    was = PAD.was,
    hit = i => down[i] && !was[i],
    up_ = i => !down[i] && was[i];
  PAD.was = down;
  if (!PAD.on) {
    // it takes over only when someone uses it: a button, or a stick pushed away from where it lay when the keyboard or mouse took over.
    // A stick that merely lies off the middle wakes nothing
    const moved = (lx || ly || rx || ry) && raw.some((v, i) => Math.abs(v - PAD.asleep[i]) > PADSET.wake);
    if (!(moved || down.some((d, i) => d && !was[i]))) return;
    PAD.on = true;
    PAD.x = PAD.x || innerWidth / 2;
    PAD.y = PAD.y || innerHeight / 2;
  }
  const points = !!padPoints();
  if (points !== PAD.points) {
    padClear();
    PAD.points = points;
  }
  $('padcur').hidden = !points;
  for (let i = 0; i < down.length; i++) if (up_(i)) padLet(i);
  if (points) padPointer(dt, lx, ly, rx, ry, down, hit, up_);
  else padFoot(dt, lx, ly, rx, ry, down, hit, up_, p);
}
function padPointer(dt, lx, ly, rx, ry, down, hit, up_) {
  const curve = v => v * Math.abs(v),
    onMap = !UI.title && !UI.field && !UI.room && !FILM.on && !UI.cast,
    shift = down[4];
  if (lx || ly) {
    PAD.x = clamp(PAD.x + curve(lx) * PADSET.point * dt, 2, innerWidth - 2);
    PAD.y = clamp(PAD.y + curve(ly) * PADSET.point * dt, 2, innerHeight - 2);
    padMouse('pointermove', PAD.down ? PAD.down.el : padUnder(), -1, PAD.down ? (PAD.down.button ? 2 : 1) : 0, shift);
    padSlide();
  }
  if (onMap && !PAD.down) {
    // at the edge of the screen the map moves on
    const e = PADSET.edge,
      s = 700 * dt;
    if (lx < 0 && PAD.x < e) pan(s * -lx, 0);
    if (lx > 0 && PAD.x > innerWidth - e) pan(-s * lx, 0);
    if (ly < 0 && PAD.y < e) pan(0, s * -ly);
    if (ly > 0 && PAD.y > innerHeight - e) pan(0, -s * ly);
  }
  $('padcur').style.transform = `translate(${PAD.x}px,${PAD.y}px)`;
  if (rx || ry) {
    const el = padUnder();
    if (el === $('ov') && onMap) {
      V.yaw -= rx * dt * 1.4;
      V.pitch = clamp(V.pitch + ry * dt, 0.22, 1.5);
    } else if (el === $('gl') && UI.room) {
      TV.yaw = clamp(TV.yaw - rx * dt * 1.5, -2.9, 2.9);
      TV.pitch = clamp(TV.pitch - ry * dt, -1, 0.7);
    } else {
      let q = el;
      while (q && !(q.scrollHeight > q.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(q).overflowY))) q = q.parentElement;
      if (q) q.scrollTop += ry * PADSET.scroll * dt;
    }
  }
  if (FILM.on) {
    // one press goes on, but where there is something to choose the pointer chooses
    if (hit(0) && !padUnder().closest('button') && $('filmAsk').children.length < 2) return void padKey('keydown', ' ');
  }
  if (hit(0)) padPress(0, shift);
  else if (hit(2) && !PAD.down) padPress(2, shift);
  else if (PAD.down && up_(PAD.down.button)) padRelease(shift);
  if (UI.title) {
    const b = $('titleCard').querySelector('[data-page-back], #tb');
    if (hit(1) && b) b.click();
    return;
  }
  if (FILM.on || UI.cast) return;
  for (const i in PADS.map) {
    const k = PADS.map[i][1];
    if (!k || !hit(i)) continue;
    if (UI.field && !UI.room) {
      // the orders, the Kit screen or a talk is open on foot
      if (k === 'escape' || +i === 8) padKey('keydown', UI.kit || F.talk || k === 'escape' ? 'escape' : 'tab');
    } else if (k === 'prev' || k === 'next') UI.room || padPerson(k === 'next' ? 1 : -1);
    else if (!UI.room || 'escape r'.includes(k) || k === ' ') +i === 6 || +i === 7 ? padHold(i, k) : padKey('keydown', k);
  }
}
function padFoot(dt, lx, ly, rx, ry, down, hit, up_, p) {
  const l = Math.hypot(lx, ly),
    curve = v => v * Math.sqrt(Math.abs(v)),
    px = PADSET.look * SET.stick * dt;
  if (rx || ry) turnView(curve(rx) * px, curve(ry) * px * 0.7 * (SET.stickFlip ? -1 : 1));
  if (l < 0.1) PAD.run = false;
  else if (hit(10)) PAD.run = !PAD.run;
  PAD.stick = l > 0.1 ? { x: lx / l, y: ly / l, far: PAD.run } : null;
  PAD.gas = F.ride ? (p.buttons[7]?.value || 0) - (p.buttons[6]?.value || 0) : 0;
  PAD.steer = lx;
  const aims = !!down[6] && !V.glass && !F.ride,
    fires = !!down[7] && !F.ride;
  if (aims !== !!PAD.aims) V.ads = PAD.aims = aims;
  if (fires && !PAD.fires) {
    F.trigger = true;
    V.let = false;
  } else if (!fires && PAD.fires) V.let = true;
  PAD.fires = fires;
  for (const i in PADS.foot) {
    const k = PADS.foot[i][1];
    if (!k || !hit(i) || k === 'shift') continue;
    if (k === 'pause') {
      if (!UI.intro) setSpeed(UI.speed ? 0 : UI.last);
    } else if (k === ' ') {
      if (UI.speed && !UI.intro) climbNow(); // it only climbs: the other button pauses
    } else if (k === 'e') padHold(i, k);
    else padKey('keydown', k);
  }
}
for (const n of ['gamepadconnected', 'gamepaddisconnected'])
  addEventListener(n, () => UI.title && $('titleCard').dataset.page === 'settings' && !SETUI.wait && drawSettings());
// A browser may hold back the sound until a key or the mouse is used, and a controller does not count everywhere
for (const n of ['pointerdown', 'keydown']) addEventListener(n, e => e.isTrusted && AC && AC.state === 'suspended' && AC.resume(), true);
// Back to the mouse and keyboard as soon as either is used
addEventListener('keydown', e => e.isTrusted && padOff(), true);
addEventListener('pointerdown', e => e.isTrusted && padOff(), true);
addEventListener('mousemove', e => e.isTrusted && Math.abs(e.movementX) + Math.abs(e.movementY) > 3 && padOff(), true);
