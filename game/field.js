// Third person: the view from behind the shoulder of whoever you lead, with free aim. Movement and shooting are in fight.js; this draws them and reads the controls.
let FG = null,
  people = [],
  fT = 0,
  stick = null,
  thumb = null,
  hudKey = '';
// fyaw and fpitch: where you look. fD: how far back the view is. ads: the gun is up. glass: binoculars. panel: the orders are open and the mouse is free.
// sD, sU, sS, sF: how far back, up and to the side the view is and how wide it sees, following those smoothly
Object.assign(V, { fyaw: 0.5, fpitch: FIELD.pitch, fD: FIELD.dist, sD: FIELD.dist, sU: 0, sS: 0, sF: FIELD.fov, sH: 0, fx3: 0, fy3: 0 });
Object.assign(V, { ads: false, glass: false, panel: false, za: FIELD.fovAim[0], zg: FIELD.glass[0], rise: 0, riseX: 0, scopes: {}, side: 1, edge: null });

// Where people take their places in a raid: near the radio tent, toward the raiders, with nothing in the way of them or of the view behind them
function raidSpot() {
  if (atCabin()) return cabinSpot(CABIN.stand);
  const c = radioTent(),
    from = G.raid.from,
    d = dist(from, c),
    back = { x: ((from.x - c.x) / d) * -FIELD.dist, y: ((from.y - c.y) / d) * -FIELD.dist },
    things = campGrp.props.children.filter(o => o.visible).map(o => ({ x: G.camp.x + o.position.x * 0.8, y: G.camp.y + o.position.z * 0.8 })),
    room = p => Math.min(24, ...things.map(o => dist(o, p)));
  let b = c,
    bs = -1e9;
  for (let r = 14; r < 36; r += 4)
    for (let i = 0; i < 24; i++) {
      const p = { x: c.x + Math.cos(i * 0.2618) * r, y: c.y + Math.sin(i * 0.2618) * r },
        s = Math.min(room(p), room({ x: p.x + back.x, y: p.y + back.y })) - dist(p, from) * 0.1;
      if (s > bs) {
        bs = s;
        b = p;
      }
    }
  return b;
}
function goWith(t) {
  if (t.people.length > FIELD.maxPeople) {
    toast(`Groups of up to ${FIELD.maxPeople} can be led on foot. Split this one first.`);
    return;
  }
  if (!FIELD.anyTime && !F.range && !atCamp(t) && !teamPath(t)) {
    toast(`${esc(t.id)}: you have no contact with them. You can join a team at camp or in radio reach.`);
    return;
  }
  if (isIdle(t)) {
    const a = G.teams.indexOf(t) * 1.05 + 0.4;
    t.x = G.camp.x + Math.cos(a) * 20;
    t.y = G.camp.y + Math.sin(a) * 20;
    if (raidOn()) Object.assign(t, raidSpot());
  }
  if (V.flat) $('bFlat').click();
  if (V.reach) $('bReach').click();
  $('menu').hidden = true;
  setAfoot(t);
  toast(
    PAD.on
      ? 'Left stick to move, press it to run. Right stick to look. LT aims, RT shoots. The View button opens the orders, and the way back to the map.'
      : `W A S D to move, Shift to run, Z to sneak, Space to climb over what is in front of you. Hold the right mouse button to aim, left to shoot. The wheel zooms, X changes shoulder, B for binoculars, Tab for orders. ${t.people.length > 1 ? 'Press 1 to ' + t.people.length + ' to be one person, 0 to move everyone.' : ''} V goes back to the map.`,
    9000,
  );
  holdMouse();
  fieldHud();
}
// From the map to the ground, for a player or for a scene
function setAfoot(t) {
  UI.wp = [];
  UI.hover = null;
  UI.camp = false;
  UI.field = t;
  UI.kit = false;
  fEnter(t);
  if (LITTER.brass) LITTER.brass.list.length = LITTER.blood.list.length = 0;
  fxClear();
  V.fx3 = 9e4; // the first picture starts on them
  V.fpitch = FIELD.pitch;
  V.fyaw = raidOn() ? Math.atan2(G.raid.from.x - t.x, t.y - G.raid.from.y) : V.yaw;
  V.ads = V.glass = V.panel = false;
  V.rise = 0;
  keys.clear();
  hudKey = '';
  UI.sneak = RULES[F.rule].gait === 'hidden';
  document.body.classList.add('onfoot');
  $('fhud').hidden = $('fmap').hidden = false;
  LU.uFoot.value = 1;
  pacer = 1;
  if (UI.speed !== 1) setSpeed(1); // walking starts at walking pace, however fast the map was running
}
function leaveField(why) {
  const t = UI.field;
  if (!t) return;
  if (!why && raidOn()) {
    toast(G.raid.set ? 'Not yet. Get clear of the camp first.' : 'Not while the camp is under attack. Hold it, or pack the radio (P) and get out.');
    return;
  }
  if (!why && F.hot()) {
    toast('Not while they are shooting at you. Win it, or get out of their sight.');
    return;
  }
  fLeave();
  freeMouse();
  UI.field = null;
  FG.visible = false;
  LU.uN.value = 0;
  LU.uFoot.value = 0;
  LU.uDark.value = 1;
  sun.castShadow = false;
  sun.target.position.set(0, 0, 0);
  sun.target.updateMatrixWorld();
  document.body.classList.remove('onfoot');
  ov.style.cursor = '';
  $('fhud').hidden = $('fmap').hidden = true;
  $('fodds').hidden = true;
  keys.clear();
  stick = thumb = null;
  dyn.visible = true;
  V.tx = t.x;
  V.ty = t.y;
  V.D = 2000;
  V.yaw = V.fyaw;
  cam3.fov = 38;
  for (const b of SOLIDS) if (!Object.values(truckPool).some(q => q.wall === b)) b.o.visible = true;
  if (G.teams.includes(t)) heard(t, atCamp(t) ? 'At camp' : 'Last seen');
  if (F.range) rangeShut();
  if (why) toast(esc(why), 7000);
  drawLeft(true);
}
const working = t => !t.drive.x && !t.drive.y && !!(t.tasks.length || t.hide > G.t),
  inSight = () => F.foes.some(f => f.seen && !f.dead) || !!droneNow(lead()); // a drone slows the clock like soldiers do
const fieldRate = () => {
  const t = UI.field,
    u = Math.min(1, UI.speed);
  if (F.range) return 0; // no time passes there
  if (F.hot()) return u * FIELD.fightPerSec;
  if (inSight()) return u * FIELD.minPerSec;
  return working(t) ? UI.speed * TUNE.minPerSec : UI.speed * FIELD.minPerSec;
};
let pacer = 1,
  slowT = 0;
function fieldTick(dt) {
  // time slows at once when soldiers come into sight. It speeds up again gently, and only when they have been gone a while
  if (F.hot() || inSight()) slowT = F.s + 2;
  const want = F.s < slowT ? 1 : clamp(UI.speed, 1, 3);
  pacer = want < pacer ? want : Math.min(want, pacer + dt * 1.5);
  const n = pacer;
  let left = dt * n;
  while (left > 0 && UI.field) {
    const s = Math.min(0.034, left);
    fieldAim();
    fStep(s);
    if (V.let) F.trigger = V.let = false; // a quick click still fires once
    left -= s;
    if (!G.teams.includes(UI.field) || !F.men.length) {
      leaveField('You have lost them.');
      return;
    }
    if (G.over) return;
    if (G.raid && G.raid.state === 'out') {
      leaveField('You got away with the radio. Everyone is on the way to the fallback, and the camp goes up there.');
      return;
    }
  }
}
// Where the middle of the view lands: on the ground, a wall, a trunk or a person. F.aim is that spot and F.pick the soldier
function fieldAim() {
  const L = lead();
  if (!L) return;
  if (V.look) {
    // looking round: the aim stays where it was, ahead of them
    F.aim = { x: L.x + Math.sin(V.look.yaw) * 300, y: L.y - Math.cos(V.look.yaw) * 300, z: F.aim ? F.aim.z : undefined };
    F.pick = null;
    F.game = null;
    return;
  }
  const o = cam3.position,
    d = cam3.getWorldDirection(V.v).clone(),
    flat = Math.hypot(d.x, d.z) || 1e-6,
    // only what is beyond the person counts, not what stands between them and the view
    from = Math.max(0, (L.x - o.x) * d.x + (hAt(L.x, L.y) + 7 - o.y) * d.y + (L.y - o.z) * d.z) + (V.sD > 3 ? 2 : 0),
    yAt = t => o.y + d.y * t;
  let far = 1400;
  for (let t = from, st = 0; t < far; t += st) {
    st = Math.max(2, t * 0.02);
    const under = q => inMap({ x: o.x + d.x * q, y: o.z + d.z * q }) && yAt(q) < hAt(o.x + d.x * q, o.z + d.z * q);
    if (!under(t + st)) continue;
    let a = t,
      b = t + st;
    for (let i = 0; i < 9; i++) under((a + b) / 2) ? (b = (a + b) / 2) : (a = (a + b) / 2);
    far = b;
  }
  const dx = d.x / flat,
    dy = d.z / flat;
  for (const b of SOLIDS) {
    const t = wallHit(o.x, o.z, dx, dy, far * flat, b) / flat,
      g = hAt(b.x, b.y);
    if (t > from && t < far && yAt(t) < g + b.h) far = t;
  }
  for (const q of farStems()) {
    const ex = q[0] - o.x,
      ey = q[1] - o.z,
      t = (ex * dx + ey * dy) / flat;
    if (t > from && t < far && Math.abs(ex * dy - ey * dx) < q[2] && yAt(t) < hAt(q[0], q[1]) + q[3]) far = t;
  }
  // a soldier counts as pointed at a little outside the body too, or the word under the sights would flicker
  F.pick = null;
  let near = 1;
  const room = 9 / pxPerRad();
  for (const f of F.foes) {
    if (f.dead || !f.seen) continue;
    const ex = f.x - o.x,
      ey = f.y - o.z,
      t = (ex * dx + ey * dy) / flat;
    if (t < from || t > far + 1.5) continue;
    const pad = room * t,
      up_ = yAt(t) - footAt(f),
      off = Math.max((Math.abs(ex * dy - ey * dx) - 1.3) / pad, (up_ - (f.low ? 5.9 : 8.9)) / pad, -up_ / pad, 0);
    if (off < near || (off === 0 && near === 0 && t < far)) {
      near = off;
      F.pick = f;
      F.pickT = t;
    }
  }
  if (F.pick) far = Math.min(far, F.pickT);
  // and so does whoever lives here, when the cross is on them
  for (const m of folkAbout(L)) {
    const ex = m.x - o.x,
      ey = m.y - o.z,
      t = (ex * dx + ey * dy) / flat,
      up_ = yAt(t) - footAt(m);
    if (t < from || t > far || Math.abs(ex * dy - ey * dx) > 1.3 || up_ < 0 || up_ > (m.low ? 5.9 : 8.9)) continue;
    far = t;
    F.pick = null;
  }
  // and a deer
  F.game = null;
  if (F.wild)
    for (const e of F.wild.herds.values())
      for (const m of e.A) {
        const ex = m.x - o.x,
          ey = m.y - o.z,
          t = (ex * dx + ey * dy) / flat,
          up_ = yAt(t) - hAt(m.x, m.y);
        if (m.mood === 'down' || t < from || t > far || Math.abs(ex * dy - ey * dx) > 2.6 || up_ < 0 || up_ > 6) continue;
        far = t;
        F.pick = null;
        F.game = m;
      }
  // up in the sky there is only the drone to be on, or a round would pass beside it
  const fly = F.range ? null : G.drone;
  if (fly) {
    const t = ((fly.x - o.x) * dx + (fly.y - o.z) * dy) / flat,
      off = Math.hypot((fly.x - o.x) * dy - (fly.y - o.z) * dx, (yAt(t) - hAt(fly.x, fly.y) - DRONE.high) * flat);
    if (t > from && t < far && off < DRONE.shot.size + 0.5 * room * t) {
      far = t;
      F.pick = null;
      F.game = null;
    }
  }
  F.aim = { x: o.x + d.x * far, y: o.z + d.z * far, z: yAt(far) };
}
const pxPerRad = () => V.H / 2 / Math.tan((cam3.fov * Math.PI) / 360),
  // how many dots on the screen one map metre is at that place
  pxAt = p => pxPerRad() / Math.max(3, Math.hypot(p.x - cam3.position.x, p.y - cam3.position.z));

// ---- Controls ----
// The mouse turns the view, so the page holds on to it. Where a page may not (some frames forbid it), the view also turns while the pointer is at the edge
const heldMouse = () => document.pointerLockElement === ov,
  busy = () => UI.kit || UI.room || V.panel || meetAsks();
// Only a page inside another page can be forbidden to hold the mouse for good. A page of its own is refused for a moment at most
function framed() {
  try {
    return window.__framed ?? window.top !== window.self;
  } catch (e) {
    return true;
  }
}
function holdMouse() {
  V.panel = false;
  if (!ov.requestPointerLock) V.noLock = true;
  if (V.touch || heldMouse() || V.noLock) return;
  // Only a page that may never hold it goes on without. A refusal because nobody has clicked yet, or too soon after Esc, is asked again at the next click
  const no = e => {
      if (e && e.name === 'SecurityError' && !V.hadLock && framed()) V.noLock = true;
    },
    ask = o => {
      try {
        const q = ov.requestPointerLock(o);
        if (q && q.catch) q.catch(e => (o && e && e.name === 'NotSupportedError' ? ask() : no(e)));
      } catch (e) {
        no(e);
      }
    };
  // the mouse as it moves, before Windows speeds it up or puts the pointer back in the middle, which some computers report as a jump
  ask({ unadjustedMovement: true });
}
function freeMouse() {
  V.ads = false;
  F.trigger = V.let = false;
  if (heldMouse()) document.exitPointerLock();
}
document.addEventListener('pointerlockchange', () => {
  V.edge = null;
  if (heldMouse()) V.hadLock = true;
  else if (UI.field && F.talk) talkKey('escape');
  else if (UI.field && !busy() && !FILM.on) openPanel(true); // Esc gives the mouse back
});
function openPanel(on = !V.panel) {
  V.panel = on;
  if (on) freeMouse();
  else holdMouse();
  fieldHud();
}
const scoped = () => V.ads && !V.glass && !!scopeOf(lead()) && !scopeSet(lead()).over;
function turnView(dx, dy) {
  const k = FIELD.turn * Math.min(1, V.sF / FIELD.fov);
  V.fyaw += dx * k;
  V.fpitch = clamp(V.fpitch + dy * k, -FIELD.pitchMax, FIELD.pitchMax);
  if (dx) V.turnT = performance.now() + 4000; // at the wheel the view waits this long before it swings back
}
function fieldZoom(f) {
  if (V.glass) V.zg = clamp(V.zg * f, FIELD.glass[1], FIELD.glass[2]);
  else if (V.ads) {
    const q = scopeOf(lead()),
      s = q && scopeSet(lead()),
      now = performance.now(),
      rest = now - (V.zoomT || 0) > 220; // one long turn of the wheel stops at the end of the scope
    V.zoomT = now;
    if (!q) V.za = clamp(V.za * f, FIELD.fovAim[1], FIELD.fovAim[2]);
    else if (s.over) s.over = f > 1 || !rest;
    else if (f > 1 && s.p <= q.power[0] && rest) s.over = true;
    else s.p = clamp(s.p / f, q.power[0], q.power[1]);
  } else V.fD = clamp(V.fD * f, FIELD.distMin, FIELD.distMax);
}
function lookFar(on = !V.glass) {
  V.glass = on && !F.ride;
  if (V.glass) V.ads = false;
  fieldHud();
}
function fieldKeys(dt) {
  const t = UI.field,
    k = c => (keys.has(c) ? 1 : 0);
  if (busy() && heldMouse()) freeMouse();
  if (F.ride) V.ads = V.glass = false;
  if (k('+') || k('=')) fieldZoom(1 - dt);
  if (k('-')) fieldZoom(1 + dt);
  const px = 620 * dt;
  turnView((k('arrowright') + k('.') - k('arrowleft') - k(',')) * px, (k('arrowdown') - k('arrowup')) * px * 0.6);
  // where the page may not hold the mouse: only while a hand is on it. A pointer left lying at the edge turns nothing
  if (!heldMouse() && V.edge && !busy() && performance.now() - (V.moveT || 0) < FIELD.edgeSecs * 1000) turnView(V.edge.x * px, V.edge.y * px * 0.6);
  let f = k('w') - k('s'),
    r = k('d') - k('a');
  const st = stick || (F.ride ? null : PAD.stick); // a finger, or the left stick of a controller
  if (st) {
    r = st.x;
    f = -st.y;
  } else if (F.ride && PAD.on) {
    f = clamp(f + PAD.gas, -1, 1);
    r = clamp(r + PAD.steer, -1, 1);
  }
  // Held: the view turns alone, and the body, the weapon and the way they walk stay as they were. Let go, the view comes back
  const free = k('alt') && !F.ride && !V.ads && !V.glass && !busy();
  if (free && !V.look) V.look = { yaw: V.fyaw, pitch: V.fpitch };
  else if (!free && V.look) {
    V.fyaw = V.look.yaw;
    V.fpitch = V.look.pitch;
    V.look = null;
  }
  const way = V.look ? V.look.yaw : V.fyaw,
    s = Math.sin(way),
    c = Math.cos(way); // forward on the ground is (sin, -cos)
  if (F.ride) {
    // at the wheel: W and S are the pedals. With a finger, the car heads the way it points
    const h = F.ride.h,
      off = stick ? wrap(Math.atan2(f * s + r * c, -f * c + r * s) - h) : 0;
    t.drive.gas = stick ? (Math.hypot(f, r) > 0.1 ? 1 : 0) : f;
    t.drive.steer = stick ? clamp(-off * 1.5, -1, 1) : r;
    const v = F.ride.v || 0;
    t.drive.x = Math.abs(v) > 1 || t.drive.gas ? Math.sin(h) : 0;
    t.drive.y = Math.abs(v) > 1 || t.drive.gas ? Math.cos(h) : 0;
    t.drive.gait = 'fast';
    // the view swings round behind the car, unless you are turning it yourself
    if (v > 8 && performance.now() > (V.turnT || 0)) V.fyaw += wrap(Math.PI - h - V.fyaw) * (1 - Math.exp(-dt * 1.6));
    F.sights = F.follow = false;
    F.tend = false;
    return;
  }
  t.drive.x = f * s + r * c;
  t.drive.y = -f * c + r * s;
  // nobody runs with the gun up or with binoculars
  t.drive.gait = UI.sneak ? 'hidden' : (k('shift') || (st && st.far)) && !V.ads && !V.glass ? 'fast' : 'careful';
  // the body and the weapon face where the view points (Brad, Dec 26, 2026), except while the key to look round is held
  F.follow = !V.look && !V.touch && !OFF.has('follow');
  F.heading = OFF.has('face') ? null : wrap(Math.PI - way);
  F.sights = V.ads || V.glass || F.trigger || (lead() && lead().shotT > F.s - 1);
  F.ads = V.ads;
  F.tend = k('e');
  if ((t.drive.x || t.drive.y) && t.gait !== t.drive.gait) t.gait = t.drive.gait;
}
const troops = n => n + (n === 1 ? ' soldier' : ' soldiers');
const setRule = r => {
  F.rule = r;
  F.sprung = false;
  F.flee = false;
  UI.sneak = RULES[r].gait === 'hidden';
  UI.field.stance = r === 'ambush' ? 'fight' : 'avoid';
  toast(`<b>${RULES[r].name}.</b> ${RULES[r].text}`, 2600);
  fieldHud();
};
const bePerson = id => {
  const m = F.men.find(q => q.id === id);
  if (id && (!m || m.down)) {
    toast(`${esc(first(id))} is down.`);
    return;
  }
  F.who = id;
  fieldHud();
};
function fieldKey(k, e) {
  if (talkKey(k)) return true;
  if (F.range && rangeKey(k, e)) return true;
  if (k === 'k' || (k === 'escape' && UI.kit)) {
    openKit(k === 'k' ? undefined : false);
    UI.kit ? freeMouse() : holdMouse();
  } else if (k === 'escape' && V.panel) openPanel(false);
  else if (k === 'escape' && V.glass) lookFar(false);
  else if (k === 'v' || k === 'escape') leaveField();
  else if (k === 'f') runNow();
  else if (k === 'q') fireTogether();
  else if (k === 'p' && raidOn()) {
    if (!e || !e.repeat) fieldAct('pack');
  } else if (k === 'r') {
    const L = lead();
    for (const m of F.who ? [L] : F.men) if (m && up(m)) reload(m);
  } else if (k === 'b') lookFar();
  else if (k === 'x') V.glass ? lookFar(false) : (V.side = -V.side);
  else if (k === 'z') {
    UI.sneak = !UI.sneak;
    fieldHud();
  } else if (k === 'c') {
    const o = Object.keys(RULES);
    setRule(o[(o.indexOf(F.rule) + 1) % o.length]);
  } else if (k === 'h') {
    F.stay = !F.stay;
    fieldHud();
  } else if (k === 'l') {
    F.lamp = !F.lamp;
    fieldHud();
  } else if (k === 'e') {
    if (e && e.repeat) return false;
    const q = F.men.some(m => m.down) ? null : firstHand();
    if (q && q.do === 'loot') bodyStart(false);
    else if (q) {
      fieldAct('do:' + q.do);
      if (F.deed) F.deed.tap = false;
    }
    return false;
  } else if (k === 'n') otherWeapon();
  else if (k === 'j') {
    if (!e || !e.repeat) selector();
  } else if (k === 'g') fieldAct('do:charge');
  else if (k === 'i' || k === 'o') {
    if (!e || !e.repeat) tossNow(k === 'i' ? 'nade' : 'smoke');
  } else if (k === 'u') fieldAct('do:wire');
  else if (k === 'y') {
    if (!e || !e.repeat) fieldAct(F.drag ? 'do:drop' : 'do:drag');
  } else if (k === 't') {
    if (!e || !e.repeat) fieldAct('blow');
  } else if (k === '0' || k === '`') bePerson(null);
  else if (k === 'tab') openPanel();
  else if (k >= '1' && k <= '6') {
    const m = F.men[k - 1];
    if (m) bePerson(m.id);
  } else if (k === 'm') {
    // on the map this is the flat map: on foot, the hatchet or the axe
    if (!e || !e.repeat) fieldAct('do:hack');
  } else return false;
  return true;
}
F.say = s => toast(esc(s), Math.max(5000, s.length * 70)); // longer lines stay longer
// Whoever is led on foot sees at once what a search turns up. The camp hears of it when they report
S.onFind = (t, e) => {
  if (UI.field !== t) return false;
  toast(esc(e.text), 8000);
  return true;
};
// N: the other weapon, for whoever is led, or for everyone who has one
function otherWeapon() {
  const L = (F.who ? [lead()] : F.men).filter(m => m && changeWeapon(m));
  toast(
    L.length ? L.map(m => `${esc(first(m.id))}: ${esc(gunName(P(m.id)))}`).join('<br>') : 'No second weapon. Give them one on the Kit screen at camp.',
    2200,
  );
  fieldHud();
}
// J: one shot at a time, or as long as the trigger is held
function selector() {
  const L = (F.who ? [lead()] : F.men).filter(m => m && flipMode(m));
  toast(L.length ? L.map(m => `${esc(first(m.id))}: ${modeOf(P(m.id))}`).join('<br>') : 'Only an M4 has a switch for full auto.', 1800);
  fieldHud();
}
function runNow() {
  if (!F.hot()) toast('Nobody is after you. F breaks away once a fight has started.', 2500);
  else {
    breakAway();
    toast(
      F.flee ? '<b>Break away.</b> They run and take turns to shoot back. Steer with W A S D, or let go and they pick the way out.' : 'Standing your ground.',
      3500,
    );
  }
  fieldHud();
}
function fireTogether() {
  if (!volley()) toast('Nobody in sight to shoot at.', 2000);
  fieldHud();
}
addEventListener('keydown', e => {
  if (UI.field && !UI.room && (e.key === 'Tab' || e.key === 'Alt')) e.preventDefault(); // it opens the orders and must not step through the buttons
});
// Mouse: it turns the view, right holds the gun up, left shoots. Both can be down at once, and then only pointermove tells.
// Fingers: left half walks, right half turns the view. The buttons on the screen aim and shoot
function mouseButtons(e) {
  const on = !!(e.buttons & 1);
  if (on && !V.lb) {
    F.trigger = true;
    V.let = false;
  } else if (!on && V.lb) V.let = true;
  V.lb = on;
  // the wheel pressed down changes between the scope and the view over the shoulder
  const mid = !!(e.buttons & 4);
  if (mid && !V.mb && V.ads && scopeOf(lead())) scopeSet(lead()).over = !scopeSet(lead()).over;
  V.mb = mid;
  V.ads = !!(e.buttons & 2) && !V.glass && !F.ride;
}
function fieldDown(e) {
  V.touch = e.pointerType === 'touch';
  document.body.classList.toggle('touch', V.touch);
  if (V.panel) {
    // back to looking round: this click does not shoot
    openPanel(false);
    return true;
  }
  if (UI.kit) return true;
  if (V.touch) {
    const c = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 };
    if (e.clientX < V.W * 0.45) stick = c;
    else thumb = c;
    ov.setPointerCapture(e.pointerId);
    return true;
  }
  if (!heldMouse() && !V.noLock) {
    holdMouse();
    if (V.hadLock) return true;
  }
  if (V.noLock) ov.setPointerCapture(e.pointerId);
  mouseButtons(e);
  return true;
}
// Turns the view by what the mouse reports. Some mice and drivers now and then report one jump of hundreds of dots: a hand speeds up over several reports
function lookBy(x, y) {
  const d = Math.hypot(x, y),
    was = performance.now() - (V.moveT || 0) < 150 ? V.moveD : 0;
  V.moveT = performance.now();
  V.moveD = Math.max(d, was * 0.7);
  if (d > 150 && d > was * 6 + 60) return;
  // However the reports arrive (a burst after a picture that took long, a driver that repeats itself), the view turns no faster than a quick hand does
  const now = performance.now(),
    k = FIELD.turn * Math.min(1, V.sF / FIELD.fov) || 1e-9,
    s = V.ads || V.glass ? SET.aim : SET.mouse;
  V.lookLeft = Math.min(FIELD.turnMost[1], (V.lookLeft ?? FIELD.turnMost[1]) + ((now - (V.lookT || now)) / 1000) * FIELD.turnMost[0]);
  V.lookT = now;
  x = clamp(x, -300, 300) * s;
  y = clamp(y, -300, 300) * s;
  const want = Math.hypot(x, y) * k,
    f = want > V.lookLeft && !OFF.has('cap') ? V.lookLeft / want : 1;
  V.lookLeft -= want * f;
  turnView(x * f, y * f * (SET.flip ? -1 : 1));
}
ov.addEventListener('mousedown', e => UI.field && e.button === 1 && e.preventDefault()); // or some browsers start to scroll
// off the picture, the view must not go on turning
ov.addEventListener('pointerleave', () => (V.edge = null));
function fieldMove(e) {
  if (thumb && thumb.id === e.pointerId) {
    turnView((e.clientX - thumb.x0) * 2.2, (e.clientY - thumb.y0) * 2.2);
    thumb.x0 = e.clientX;
    thumb.y0 = e.clientY;
    return true;
  }
  if (stick && stick.id === e.pointerId) {
    const dx = e.clientX - stick.x0,
      dy = e.clientY - stick.y0,
      d = Math.hypot(dx, dy) || 1;
    stick.x = d > 12 ? dx / d : 0;
    stick.y = d > 12 ? dy / d : 0;
    stick.far = d > 90;
    return true;
  }
  if (e.pointerType === 'touch' || busy()) return true;
  lookBy(e.movementX || 0, e.movementY || 0);
  const at = (v, n) => (v < 14 ? -1 : v > n - 14 ? 1 : 0) * 0.6;
  V.edge = V.noLock ? { x: at(e.clientX, V.W), y: at(e.clientY, V.H) } : null;
  if (e.button !== -1 || !e.buttons) mouseButtons(e);
  return true;
}
function fieldUp(e) {
  if (stick && stick.id === e.pointerId) stick = null;
  else if (thumb && thumb.id === e.pointerId) thumb = null;
  else if (e.pointerType !== 'touch') mouseButtons(e);
  return true;
}
$('faim').addEventListener('pointerdown', () => (V.ads = !V.ads));
$('ffire').addEventListener('pointerdown', () => ((F.trigger = true), (V.let = false)));
for (const k of ['pointerup', 'pointercancel', 'pointerleave']) $('ffire').addEventListener(k, () => (V.let = true));
addEventListener('blur', () => {
  F.trigger = V.lb = V.ads = false;
  V.edge = null;
});

// What E does: the closest thing, with the dead first when a body is closer than anything else
function firstHand() {
  if (F.drag) return handsNear()[0];
  const q = handsNear()[0],
    L = lead(),
    b = !F.hot() && bodyNear();
  return b && (F.look || !q || dist(b, L) < q.d + 2) ? { do: 'loot', x: b.x, y: b.y } : q;
}
// The buttons for doors, drawers, cars and charges
function handActs(t) {
  const a = [],
    hot = F.hot(),
    one = firstHand(),
    seen = new Set();
  for (const q of handsNear()) {
    if (seen.has(q.do)) continue;
    seen.add(q.do);
    a.push(['do:' + q.do, q.label + (one === q || (one && one.do === q.do) ? ' (E)' : '')]);
  }
  const h = !F.ride && !hot && lead() && houseAt(lead());
  if (h && spotsLeft(h).length)
    a.push(['do:ransack', F.ransack ? 'Stop searching' : F.men.length > 1 ? `Everyone search the ${houseName(h)}` : `Search the whole ${houseName(h)}`]);
  if (overAhead()) a.push(['over', 'Climb over (Space)']);
  if (!F.ride && !hot && t.bag.charge) a.push(['do:charge', `Place a charge (G), ${t.bag.charge} left`]);
  a.push(...ambushActs(t));
  if (!F.ride && atCamp(t))
    for (const k of KIT_BANGS)
      if (G.camp.gear[k] > 0 && hasRoom(t, k))
        a.push([`take:${k}`, `Take ${/^[aeiou]/.test(GEAR[k].name) ? 'an' : 'a'} ${GEAR[k].name}, ${G.camp.gear[k]} here`]);
  const n = lead() ? chargesOn(lead()).length : 0;
  if (n) a.push(['blow', `Set off ${n > 1 ? n + ' charges' : 'the charge'} (T)`]);
  return a;
}
function fieldActs(t) {
  // what can be done from where they stand
  const a = [],
    pl = placeNear(t, 170),
    town = pl && G.towns.find(o => o.id === pl.id),
    post = G.posts.find(p => dist(p, t) < 480 && t.seen[p.id]);
  const tr = truckNear(),
    body = bodyNear();
  if (raidOn() && !G.raid.burned && (F.pack || canPack()))
    a.push(['pack', F.pack ? 'Stop packing (P)' : G.raid.set ? 'Pack stores (P)' : 'Pack the military radio (P)']);
  a.push(...handActs(t));
  if (F.ride) return [...a, ['drive', 'Drive it home']];
  if (tr) a.push(['drive', F.hot() ? 'Drive off' : 'Drive it home']);
  if (F.hot()) return a;
  if (body) a.push(['loot', F.look ? 'Going through the body' : body.seen ? 'Go through the body again (hold E)' : 'Search the body (hold E)']);
  if (tr && Object.values(tr.cargo).some(v => v > 0)) a.push(['cargo', 'Unload the truck']);
  if ((t.bag.uni || 0) >= t.people.length) a.push(['uni', dressed(t) ? 'Take off the uniforms' : 'Put on their uniforms']);
  if (working(t)) return [['stop', 'Stop']];
  if (pl && G.stock[pl.id] && !houseAt(t)) a.push(['scavenge', `Search all of ${pl.name} (75 min)`]);
  if (pl && (town || G.contacts.some(c => CON[c.id].place === pl.id))) {
    if (!town || !town.known) a.push(['meet', 'Meet the people here']);
    else {
      a.push(['station', 'Stay and help'], ['recruit', 'Ask for volunteers']);
      if (carrying(t) > ownFood(t)) a.push(['give', 'Give what we carry']);
      if (!town.radio && t.bag.ham) a.push(['meet', 'Leave the ham handheld']);
    }
  }
  if (pl && pl.id === GOALS.town) a.push(['signs', 'Look for signs of a resistance']);
  if (town && town.known) a.push(...townOrders(town, t).filter(q => !/^aid:/.test(q[0])));
  a.push(...jobOrders(t).filter(q => !a.some(b => b[0] === q[0])));
  if (G.goal.cell && dist(G.goal.cell, t) < 100) a.push(...friendOrders());
  if (G.goal.cell && !G.goal.res && dist(G.goal.cell, t) < 100) a.push(['cell', 'Wait for whoever left the note']);
  if (dist(t, PLACE[GOALS.gap]) < GOALS.near) a.push(['overwatch', 'Keep overwatch from here']);
  if (t.carry.batt && G.known.reps.some(r => !r.decoy && dist(r, t) < 100)) a.push(['battery', "Change the repeater's battery"]);
  if (postNear()) a.push(['burn', 'Burn the generator']);
  if (post) a.push(['observe', 'Watch the post']);
  else if (pl && !atCamp(t)) a.push(['observe', 'Watch from hiding']);
  if (t.bag.rep) a.push(['repeater', 'Place the repeater']);
  if (t.bag.decoy) a.push(['decoy', 'Place the decoy here']);
  if ([...G.decoys, ...G.repeaters].some(q => dist(q, t) < 60)) a.push(['takeup', `Pick up the ${G.decoys.some(q => dist(q, t) < 60) ? 'decoy' : 'repeater'}`]);
  if (t.radio === 'ham' && !atCamp(t)) a.push(['relay', 'Relay from here']);
  const q = cacheNear(t, 200),
    mate = G.teams.find(u => u !== t && !atCamp(u) && dist(u, t) < 200);
  if (q && t.obs.concat(G.known.caches).some(o => o.id === q.id)) a.push(['fetch', 'Empty the cache']);
  if (
    gearNear(t).length &&
    t.obs.concat(G.known.gear.map(g => ({ folk: { ...g, k: 'shed' } }))).some(e => e.folk && e.folk.k === 'shed' && dist(e.folk, t) < 200)
  )
    a.push(['arm', 'Collect weapons and gear']);
  if (!bare(t) && !atCamp(t)) a.push(['shed', 'Hide weapons and gear here']);
  if (!atCamp(t)) {
    if (carrying(t) > ownFood(t)) {
      if (mate) a.push(['resupply', 'Give supplies to ' + mate.id]);
      a.push(['stash', 'Hide a cache']);
    }
    if (!pl) a.push(['forage', 'Trap and gather'], ['hunt', 'Hunt deer for some hours']);
    a.push(['hide', 'Lie low 3 hours'], ['cover', 'Cover our tracks']);
    if (t.obs.length) a.push(['report', 'Report to camp']);
    a.push(['return', 'Head home']);
  }
  return a;
}
function fieldAct(o) {
  const t = UI.field;
  let w = null;
  if (o === 'pack') {
    if (F.pack) F.pack = false;
    else if (canPack()) F.pack = true;
    else toast(packers().length ? 'There is nothing more you can carry.' : 'Stand by the radio tent to pack.', 2500);
    fieldHud();
    return;
  }
  if (o === 'over') return void climbNow();
  if (o.startsWith('toss:')) return void tossNow(o.slice(5));
  if (o.startsWith('do:') || o === 'blow' || o.startsWith('take:')) {
    if (o === 'blow') {
      w = blow();
      if (!UI.field || !F.t) return;
    } else if (o.startsWith('take:')) {
      const k = o.slice(5);
      G.camp.gear[k]--;
      t.bag[k] = (t.bag[k] || 0) + 1;
    } else {
      if (t.tasks.length && o !== 'do:out') {
        t.tasks = [];
        t.path = [];
        t.work = 0;
      }
      handsDo(o.slice(3));
      if (F.deed) F.deed.tap = true; // a click or a finger cannot be held like a key
    }
    if (w) toast(esc(w), 5000);
    fieldHud();
    return;
  }
  if (o === 'loot') {
    F.look ? (F.look = null) : bodyStart(true); // a click or a finger cannot be held like a key
  } else if (o === 'cargo') {
    const tr = truckNear(),
      h = haulText(loadTruck(t, tr)),
      left = loadWords(tr.cargo);
    w = `${h ? `Took ${h}.` : 'You cannot carry any more.'}${left ? ` Still in the truck: ${left}.` : ''}`;
  } else if (o === 'drive') {
    w = F.ride ? null : driveOff();
    if (!w) {
      t.tasks = [{ kind: 'return' }];
      t.path = [];
      leaveField(`You are away in the ${rideName(truckOf(t))}, heading for camp. Give an order on the map to go somewhere else.`);
      return;
    }
  } else if (o === 'uni') {
    wearUni(t, !dressed(t));
    w = dressed(t) ? 'In their uniforms. From a distance you look like a patrol, until you fire.' : 'Back in your own clothes.';
  } else if (o === 'burn') {
    F.burn = 0.001;
    w = 'Stand still while it is done.';
  } else if (o === 'stop') {
    t.tasks = [];
    t.path = [];
    t.hide = 0;
    t.work = 0;
  } else if (o === 'hide') {
    t.tasks = [];
    t.hide = G.t + 180;
  } else if (o === 'report') {
    const n = t.obs.length;
    tryReport(t, true);
    if (t.obs.length === n) w = 'No signal from here, or nobody is in the radio tent.';
  } else {
    const pl = placeNear(t, 170),
      post = G.posts.find(p => dist(p, t) < 480 && t.seen[p.id]),
      at =
        o === 'observe' && post
          ? post
          : /^(friends|job)/.test(o) ||
              [
                'relay',
                'repeater',
                'decoy',
                'return',
                'cell',
                'overwatch',
                'battery',
                'takeup',
                'stash',
                'fetch',
                'forage',
                'hunt',
                'resupply',
                'shed',
                'arm',
              ].includes(o)
            ? t
            : pl || t;
    t.tasks = [
      {
        ...folkOrder(o),
        x: at.x,
        y: at.y,
        how: RULES[F.rule].gait,
        ...(o === 'resupply' ? { to: G.teams.find(u => u !== t && !atCamp(u) && dist(u, t) < 200)?.id } : {}),
        ...(o === 'observe' && dist(t, at) > 150 ? { spot: { x: t.x, y: t.y } } : {}),
      },
    ];
    t.path = [];
    t.work = 0;
    t.hide = 0;
    if (!UI.speed) setSpeed(1);
  }
  if (w) toast(esc(w));
  fieldHud();
}
$('fhud').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  b.blur();
  if ('who' in d) bePerson(d.who || null);
  else if (d.rule) setRule(d.rule);
  else if (d.a === 'map') leaveField();
  else if (d.a === 'far') lookFar();
  else if (d.a === 'volley') fireTogether();
  else if (d.a === 'kit') openKit();
  else if (d.a === 'swap') otherWeapon();
  else if (d.a === 'mode') selector();
  else if (d.a === 'panel') openPanel();
  else if (d.a === 'run') runNow();
  else if (d.a === 'stay') {
    F.stay = !F.stay;
    fieldHud();
  } else if (d.a === 'lamp') {
    F.lamp = !F.lamp;
    fieldHud();
  } else if (d.a) fieldAct(d.a);
});
// How well your people are hidden where they are now
function hiddenText(L) {
  if (F.ride) return 'An engine can be heard from far off, and everyone looks at a car';
  if (houseAt(L))
    return houseAt(L) === CABIN_HOUSE
      ? 'Indoors. Only someone in line with a window or a door can see you'
      : 'Indoors. Only someone in line with the door can see you';
  const b = brushAt(L.x, L.y),
    r = Math.max(10, Math.round(seenFrom() / 10) * 10);
  return `${b > 0.6 ? 'Thick brush' : b > 0.2 ? 'Some brush' : woodAt(L.x, L.y) > 0.5 ? 'Under trees, no brush' : 'No brush'}. A soldier could see you from about ${r} m`;
}
function fieldHud() {
  const t = UI.field;
  if (!t || !G.teams.includes(t)) return;
  if (F.range) return rangeHud();
  const L = lead(),
    seen = F.foes.filter(f => f.seen && !f.dead),
    nr = L && seen.length ? Math.min(...seen.map(f => dist(f, L))) : 0,
    note = Math.max(0, ...squads().map(p => (p.fight ? 0 : p.note || 0))),
    k = t.tasks[0],
    need =
      k &&
      {
        ...SUPPLY.work,
        scavenge: 75,
        observe: 240,
        cover: STEALTH.cover.mins,
        meet: 30,
        recruit: 45,
        give: 45,
        repeater: 40,
        decoy: ONAIR.decoy.place,
        takeup: CARRY.takeUp,
        listen: ONAIR.listen,
      }[k.kind],
    down = F.men.find(m => m.down && !m.held),
    odds = F.flee ? null : oddsNow(),
    late = F.after ? F.after.at - F.s : Math.max(-1, ...squads().map(p => (p.fight && p.fight.help ? p.fight.help - F.s : -1)));
  const st = down
    ? `<b class="k-bad">${esc(first(down.id))} is down. Get someone to them: ${Math.ceil(down.down)} s. Hold E when close.</b>`
    : F.flee && F.hot()
      ? '<b class="k-warn">Breaking away. Get out of their sight and keep going.</b>'
      : F.hot()
        ? `<b class="k-bad">${seen.length ? `Contact. ${seen.length} in sight.` : 'They know you are here. Stay out of sight.'}</b>`
        : squads().some(isWary)
          ? '<b class="k-warn">They stopped, and are coming to look. Slip away or lie still in thick brush.</b>'
          : droneNow(L) && !seen.length
            ? droneWords(droneNow(L))
            : note > 0.05
              ? '<b class="k-warn">Someone has noticed something. Get out of sight.</b>'
              : seen.length
                ? `<b class="k-warn">${seen.every(f => squadOf(f)?.band) ? `${seen.length} looter${seen.length > 1 ? 's' : ''}` : troops(seen.length)}, ${Math.round(nr / 5) * 5} m away. They have not seen you.</b>`
                : t.hide > G.t
                  ? 'Lying low'
                  : F.ride
                    ? `At the wheel, ${Math.round(Math.abs(F.ride.v || 0) * 0.72)} km/h, ${Math.max(0, F.ride.fuel / 1000).toFixed(1)} km of fuel`
                    : F.deed
                      ? esc(F.deed.label)
                      : k
                        ? TASK[k.kind]
                        : wetAt(t.x, t.y)
                          ? 'Wading'
                          : 'Nobody in sight';
  const card = (m, i) => {
    const p = P(m.id),
      g = GUNS[p.weapon];
    return `<button data-who="${m.id}" class="fman ${F.who === m.id ? 'on' : ''} ${m.down ? 'down' : ''}"><b>${i + 1} ${esc(first(m.id))}</b><span>${gunName(p)}${modeOf(p) ? ', ' + modeOf(p) : ''}</span><span class="mono">${m.held ? 'carried' : m.down ? 'down' : m.carry ? 'carrying' : m.bleed ? 'bleeding' : m.rel > 0 ? 'reloading' : `${m.mag} / ${Math.max(0, p.ammo - m.mag)}`}${m.ar > 0 ? ', vest' : ''}</span><i style="width:${Math.max(0, m.hp)}%;background:${m.hp < 60 ? 'var(--bad)' : 'var(--good)'}"></i></button>`;
  };
  const h = [
    `<span>${st}</span>${F.hot() || !L ? '' : `<span class="dim small" id="fseen">${/rain|snow/.test(skyKind()) ? cap1(skyKind()) + '. ' : fogAt(L) > 0.3 ? 'Fog. ' : ''}${hiddenText(L)}${coldWord(P(L.id)) ? `. ${coldWord(P(L.id))}` : ''}</span>`}<span class="dim small">${t.radio ? (t.radio === 'frs' ? 'Walkie-talkie' : 'Ham handheld') + homeLine(t) : 'No radio'}${loadOf(t) ? `, carrying ${loadOf(t)} of ${capOf(t)}` : ''}${dressed(t) ? ', in uniform' : ''}</span><button data-a="panel" class="small">${V.panel ? 'Close orders' : 'Orders'} (Tab)</button>`,
    (F.men.length > 1 && (V.panel || !F.who) ? `<button data-who="" class="fman ${F.who ? '' : 'on'}"><b>0 Everyone</b><span>Whole team</span></button>` : '') +
      F.men.map(card).join(''),
    `<span class="grp">${Object.entries(RULES)
      .map(([i, r]) => `<button data-rule="${i}" class="${F.rule === i ? 'on' : ''}" title="${r.text}">${r.name}</button>`)
      .join(
        '',
      )}</span><button data-a="run" class="${F.flee ? 'on' : ''}" ${F.hot() ? '' : 'disabled'}>Break away (F)</button>${F.men.length > 1 ? `<button data-a="volley" class="${F.volley > F.s ? 'on' : ''}">Fire with me (Q)</button><button data-a="stay" class="${F.stay ? 'on' : ''}">${F.stay ? 'Holding here (H)' : 'Following (H)'}</button>` : ''}<button data-a="far" class="${V.glass ? 'on' : ''}">Binoculars (B)</button><button data-a="kit" class="${UI.kit ? 'on' : ''}">Kit (K)</button>${F.men.some(m => P(m.id).second) ? '<button data-a="swap">Other weapon (N)</button>' : ''}${(F.who ? [lead()] : F.men).some(m => m && GUNS[P(m.id).weapon].select) ? '<button data-a="mode">Semi or full auto (J)</button>' : ''}${isNight() ? `<button data-a="lamp" class="${F.lamp ? 'on' : ''}">${F.lamp ? 'Light on (L)' : 'Light off (L)'}</button>` : ''}`,
    fieldActs(t)
      .map(x => `<button data-a="${x[0]}">${esc(x[1])}</button>`)
      .join('') + '<button data-a="map" style="margin-left:auto">Back to the map (V)</button>',
  ];
  $('fhud').classList.toggle('open', V.panel || !!F.talk);
  document.body.classList.toggle('orders', V.panel);
  document.body.classList.toggle('narrow', V.glass || (!!scoped() && !scopeOf(lead()).window));
  document.body.classList.toggle('goggles', isNight() && !!lead() && seesDark(P(lead().id)));
  h.forEach((q, i) => (h[i] = keyWords(homeWords(q), 'foot')));
  const j = h.join('|');
  if (j !== hudKey) {
    hudKey = j;
    ['fstat', 'fmen', 'ford', 'facts'].forEach((id, i) => {
      if ($(id).innerHTML !== h[i]) $(id).innerHTML = h[i];
    });
  }
  const b = F.look
    ? Math.max(0.01, F.look.look)
    : F.strip
      ? Math.max(0, ...F.bodies.filter(b => !b.empty).map(b => b.look || 0))
      : F.deed
        ? F.deed.at
        : F.pack
          ? Math.max(0.01, G.raid.work)
          : F.burn;
  $('fbar').hidden = !(b || (need && k.there));
  $('fbar').firstChild.style.width = b ? b * 100 + '%' : need ? clamp((t.work / need) * 100, 0, 100) + '%' : 0;
  // the odds, from the soldiers your people have seen
  const od = $('fodds'),
    tip = !odds
      ? ''
      : odds === 'good'
        ? F.hot()
          ? seen.every(f => f.folk)
            ? 'These are townspeople. Better to leave.'
            : 'Finish it, take what they have, and go.'
          : 'Worth an ambush. Fire first.'
        : F.hot()
          ? 'Break away (F).'
          : F.rule !== 'ambush' && oddsNow('ambush') === 'good'
            ? 'Better from an ambush: lie still in cover.'
            : odds === 'even'
              ? 'Shoot and run, or let them pass.'
              : 'Let them pass.',
    o2 = keyWords(
      homeWords(
        raidLine(L) +
          (odds && !(raidOn() && !F.hot())
            ? `<b class="${{ good: 'k-good', even: 'k-warn', bad: 'k-bad' }[odds]}">${ODDS.words[odds]}</b> <span>${tip}</span>`
            : '') +
          (late > 0 ? `<span class="k-warn">More soldiers in about ${Math.ceil(late / 10) * 10} s</span>` : ''),
      ),
      'foot',
    );
  od.hidden = !o2;
  if (od.innerHTML !== o2) od.innerHTML = o2;
}
// What matters most in a raid on the camp, over the odds
function raidLine(L) {
  if (!raidOn() || !L) return '';
  const r = G.raid,
    go = `Fallback ${Math.round(dist(L, r.fall) / 10) * 10} m ${compass(L, r.fall)}.`,
    t = UI.field;
  if (r.take > 1)
    return `<b class="k-bad">They are in the ${homeName()}. ${Math.ceil(RAID.hold - r.take)} s to drive them out${r.set ? '' : ', or the radio is lost and the game with it'}.</b>`;
  if (!r.set) return `<b class="k-bad">${F.pack ? 'Packing the radio.' : homeWords('The radio is still in the tent. Press P beside it to get it out.')}</b>`;
  return `<b class="k-good">You have the radio.</b> <span>${F.pack ? `Packing stores: ${loadWords(t.carry) || 'nothing yet'}.` : go}</span>`;
}
function drawMini(t) {
  if (F.range) return rangeCard();
  topo = topo || paperMap(1400);
  const cv = $('fmap'),
    c = cv.getContext('2d'),
    R_ = 420,
    s = 1400 / W,
    k = 170 / R_,
    L = lead() || t;
  c.save();
  c.clearRect(0, 0, 340, 340);
  c.fillStyle = '#cfd2c6';
  c.fillRect(0, 0, 340, 340);
  c.translate(170, 170);
  c.rotate(-V.fyaw);
  c.drawImage(topo, (L.x - R_ * 1.45) * s, (L.y - R_ * 1.45) * s, R_ * 2.9 * s, R_ * 2.9 * s, -R_ * 1.45 * k, -R_ * 1.45 * k, R_ * 2.9 * k, R_ * 2.9 * k);
  const dot = (p, col, r) => {
    const x = (p.x - L.x) * k,
      y = (p.y - L.y) * k;
    if (Math.hypot(x, y) > 160) return;
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = '#fff';
    c.stroke();
  };
  dot(G.camp, '#17508f', 8);
  if (raidOn()) {
    const a = headTo(L, G.raid.fall),
      d = Math.min(dist(L, G.raid.fall), 155 / k);
    dot({ x: L.x + Math.sin(a) * d, y: L.y + Math.cos(a) * d }, '#3f9b5a', 8);
  }
  for (const m of F.men) if (m !== L) dot(m, '#3c79b5', 5);
  for (const f of F.foes) if ((f.seen || revealed()) && !f.dead) dot(f, '#d3301f', 6);
  c.font = '800 24px Overpass,sans-serif';
  c.textAlign = 'center';
  c.fillStyle = '#b5301f';
  c.fillText('N', 0, -142);
  c.restore();
  c.save();
  c.translate(170, 170);
  c.rotate(Math.PI - (L.ah ?? L.h ?? 0) - V.fyaw);
  c.fillStyle = '#ff7a3d';
  c.strokeStyle = '#1a2420';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(0, -15);
  c.lineTo(11, 12);
  c.lineTo(0, 6);
  c.lineTo(-11, 12);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
}

// ---- People and ground, close up ----
function initField() {
  FG = new THREE.Group();
  FG.visible = false;
  scene.add(FG);
}
// The patrol with a dog has it out in front of its first soldier in sight
let dogM = null; // the tracking dog of the nearest patrol, as it is drawn
function drawDog(t, dt) {
  const p = G.patrols.find(q => q.dog && !q.out && dist(q, t) < 1000);
  let at = null;
  if (p) {
    const f = F.foes.find(q => q.p === p.id && !q.dead && q.seen);
    if (f) at = { x: f.x, y: f.y, h: f.h || 0, v: f.v || 0 };
    else if (!p.fight && !F.foes.some(q => q.p === p.id) && seesFoe(t, p)) at = { x: p.x, y: p.y, h: p.path[0] ? headTo(p, p.path[0]) : 0, v: 0 };
  }
  if (!at) return void (dogM = null);
  const x = at.x + Math.sin(at.h + 0.35) * 7,
    y = at.y + Math.cos(at.h + 0.35) * 7;
  if (!dogM || dogM.p !== p.id) dogM = { p: p.id };
  drawBeast('guarddog', Object.assign(dogM, { x, y, h: at.h, v: at.v, mood: p.fight ? 'bark' : at.v > 1 ? 'walk' : 'look' }), dt);
}
let peopleN = 0;
function putPerson(kind, weapon, m, dt, o = {}) {
  // whoever is down or dead falls as dying.js says, from however they stood
  if ((o.dead || m.down) && !o.stand && BLENDER) {
    const n = peopleN,
      was = { ...(m.was || m), down: 0, fall: null },
      as = (q, e) => {
        peopleN = n;
        return putPerson(kind, weapon, q, 0, { ...o, ...e, stand: true });
      },
      g = lieDown(
        m,
        dt,
        () => as(was, { dead: false }),
        () => as(was, { dead: false }),
      );
    if (g) return g;
    peopleN = n;
  }
  let i = peopleN,
    p = people.find((q, j) => j >= i && q.g.kind === lookKey(kind, weapon, o));
  if (!p) {
    p = { g: realPerson(kind, weapon, o) };
    FG.add(p.g);
    people.push(p);
  }
  const j = people.indexOf(p);
  people[j] = people[i];
  people[i] = p;
  peopleN++;
  if (p.g.fell) backTogether(p.g);
  const lie = (o.dead || m.down) && !(o.stand && o.dead === false),
    low = m.low && !lie,
    // poses change over a moment, not from one frame to the next
    soft = (key, want, rate) => (m[key] = m[key] == null ? want : m[key] + (want - m[key]) * (1 - Math.exp(-dt * rate))),
    // sneaking they bend low over their knees, unless they have the sights up
    stoop = soft('stp', low && (m.v || 0) > 1 && !aiming(m) ? GAIT.stoop : 0, 7),
    v = soft('sv', m.v || 0, 12),
    lo = soft('slo', low ? 1 : 0, 10),
    // with the weapon up they stand ready: knees bent and the weight forward
    ready = soft('rdy', !lie && !o.stand && weapon !== 'none' && aiming(m) && !OFF.has('ready') ? 1 : 0, 8),
    kick = lie ? 0 : kickOf(m, weapon); // the shot they have just fired: moves.js
  const real = GAIT.on && !!p.g.bones && !lie; // recorded motion: gait.js
  if (GAIT.on && p.g.bones && p.g.hold === undefined) {
    // what the figure is like as built, before anything moves it
    restPose(p.g);
    holdOf(p.g);
    buildOf(p.g);
  }
  if (real) m.ph = m.ph ?? 0;
  else {
    restPose(p.g);
    m.ph = (m.ph || 0) + v * dt * 0.55;
  }
  let S_ = Math.sin(m.ph);
  const sw = clamp(v / 13, 0, 1.2) * 0.7,
    k = FIELD.scale,
    g = p.g;
  // the feet may go another way than the eyes: the hips turn part of the way, and the legs step sideways or back for the rest
  const way = m.dir != null && (m.v || 0) > 1 && !lie ? wrap(m.dir - (m.h || 0)) : 0;
  if (Math.abs(way) > 1.9) m.bk = true;
  else if (Math.abs(way) < 1.25) m.bk = false;
  const turn = m.bk ? wrap(way - Math.PI) : way,
    hip = soft('ship', clamp(turn * 0.6, -0.8, 0.8), 10),
    fwd = soft('sfw', (m.bk ? -1 : 1) * Math.cos(turn - hip), 10),
    side = soft('ssd', (m.bk ? -1 : 1) * Math.sin(turn - hip), 10);
  S_ *= fwd;
  g.L.rotation.z = Math.sin(m.ph) * sw * side * 0.6 * (1 - lo);
  g.R.rotation.z = -g.L.rotation.z;
  g.L.rotation.x = lerp(S_ * sw, -1.25 + S_ * sw * 0.4, lo);
  g.R.rotation.x = lerp(-S_ * sw, -0.35 - S_ * sw * 0.4, lo);
  g.L.k.rotation.x = lerp(Math.max(0, -S_) * sw * 1.5 + 0.06, 1.75, lo);
  g.R.k.rotation.x = lerp(Math.max(0, S_) * sw * 1.5 + 0.06, 1.75, lo);
  g.top.rotation.x =
    soft('sb', low ? 0.3 + stoop : (m.v || 0) > FIELD.ours * 1.19 ? 0.26 : 0, 10) -
    (low ? 0.01 : 0.022) * kick +
    ready * GAIT.ready[1] * (1 - lo) +
    (lie ? 0 : (m.tilt || 0) + leanTo(m, dt));
  g.top.position.y = 7.6;
  const firing = F.s - (m.shotT ?? -9) < 0.8;
  const aside = firing ? wrap((m.ah ?? m.h) - m.h) : 0,
    round = aside - clamp(aside, -1.2, 1.2); // further round than a waist turns, the feet go along
  if (firing && F.s - m.shotT < 0.05) {
    // the barrel is on the target when the round leaves it
    m.stw = aside - round;
    m.srd = round;
  }
  const tw = m.ah != null && ((m.v || 0) > 1 || firing) && !lie ? clamp(wrap(m.ah - m.h), -1.2, 1.2) : 0;
  g.top.rotation.y = soft('stw', tw, 12) - hip - kick * 0.02; // the shoulder with the gun at it goes back
  g.rotation.set(lie ? -1.5 : 0, (m.h || 0) + hip + soft('srd', round, 12), 0, 'YXZ');
  g.scale.set(k, k * 1, k);
  // up on the planks of a footbridge, or down in the water
  const lift = floorAt(m) || onPlanks(m.x, m.y) || (wetAt(m.x, m.y) ? -1.5 : 0);
  g.position.set(m.x, hAt(m.x, m.y) + (real ? 0 : (lie ? 0.9 : Math.abs(S_) * sw * 0.4) - 3.4 * k * lo) + soft('sw', lift, 8), m.y);
  if (real)
    moveBody(g, m, dt, {
      v,
      lo,
      hip,
      fwd,
      side,
      pitch: g.top.rotation.x,
      turn: g.top.rotation.y,
      lift,
      free: weapon === 'none',
      steady: m === lead() && F.sights ? 1 : 0,
      ready,
      talk: o.talk || 0,
      work: o.work,
      calm: F.men.includes(m) && !OFF.has('calm'),
    });
  if (real) moveStep(g, m, dt, { v, lo, stoop, free: weapon === 'none', kick });
  g.visible = true;
  m.fig = g;
  m.figN = FX.n;
  if (!lie && !o.stand) {
    flinch(g, m);
    if (m.fall) getUp(g, m, dt);
  }
  if (weapon === 'bow') bowStep(g, m, dt);
  if (GAIT.on && g.bones && !o.kid) dress(g, m, g.who, dt, weapon !== 'none');
  return g;
}
let lampN = 0;
function lampAt(x, y, up_, range, h, cone, power, col) {
  if (lampN >= LAMPS) return;
  const i = lampN++;
  LU.uA.value[i].set(x, hAt(x, y) + up_, y, range);
  LU.uB.value[i].set(Math.sin(h), Math.cos(h), cone, power);
  LU.uC.value[i].set(...col);
}
const COOL = [0.82, 0.92, 1.1],
  WARM = [1.25, 0.78, 0.36],
  FLASH = [1.4, 1.05, 0.6];
function lamps(t, nt) {
  // the first lamp is the one you aim: its beam is cut by tree trunks
  lampN = 0;
  const L = lead();
  if (nt && F.lamp && L) {
    const g = L.ah ?? L.h;
    lampAt(L.x + Math.sin(g) * 3, L.y + Math.cos(g) * 3, 5, 150, g, 0.9, 2.1, COOL);
    lampAt(L.x + Math.sin(g) * 3, L.y + Math.cos(g) * 3, 7, 34, 0, -1, 0.75, WARM);
  } else lampAt(0, 0, 0, 1, 0, 1, 0, COOL);
  for (const s of F.shots)
    if (s.first && !s.hush && s.gun !== 'bow' && F.s - s.t < SHOTS.lit) {
      // the flame lights whoever fired and the ground round them, for a moment: more from a big gun, and far more at night
      const big = FLAME[s.gun] || 1.05,
        u = 1 - ((F.s - s.t) / SHOTS.lit) ** 2;
      lampAt(s.x0 + Math.sin(s.a || 0) * 5, s.y0 + Math.cos(s.a || 0) * 5, 7, SHOTS.reach * big, 0, -1, lerp(SHOTS.day, SHOTS.night, nt) * big * u, FLASH);
    }
  boomLamps(nt);
  if (nt) {
    const c = G.camp;
    if (L && dist(c, L) < 200) lampAt(c.x, c.y, 9, 95, 0, -1, 1.5 + Math.sin(F.s * 9) * 0.12, WARM);
    // the ruin while it still burns, and the lamp and the stove in the main room
    if (L && cabinBurns() && dist(CABIN_AT, L) < 300) lampAt(CABIN_AT.x, CABIN_AT.y, 14, 190, 0, -1, 2 + Math.sin(F.s * 8) * 0.3, WARM);
    if (L && atCabin() && dist(CABIN_AT, L) < 60) lampAt(CABIN_AT.x - 2, CABIN_AT.y - 4, 9, 60, 0, -1, 1.1, WARM);
    if (F.lamp) for (const m of F.men) if (m !== L && up(m) && lampN < 7) lampAt(m.x, m.y, 5, 95, m.ah ?? m.h, 0.9, 0.9, COOL);
    for (const p of squads())
      if (p.mode !== 'ambush')
        for (const f of F.foes) if (f.p === p.id && !f.dead && f.i % 2 === 0 && f.seen) lampAt(f.x, f.y, 5, 95, f.ah ?? f.h, 0.9, 1.1, [1.1, 1, 0.8]);
  }
  if (FILM.on) filmLamps();
  for (let i = lampN; i < LAMPS; i++) LU.uB.value[i].w = 0;
  LU.uN.value = lampN > 1 || (nt && F.lamp) ? lampN : 0;
  let n = 0;
  if (nt && L)
    for (const s of F.stems) {
      if (n >= STEMS) break;
      const d = Math.hypot(s[0] - L.x, s[1] - L.y);
      if (d > 5 && d < 140 && Math.abs(wrap(headTo(L, { x: s[0], y: s[1] }) - (L.ah ?? L.h))) < 0.55 + s[2] / d) LU.uT.value[n++].set(s[0], s[1], s[2]);
    }
  if (n < STEMS) LU.uT.value[n].z = 0;
}
// A patrol too far off to meet is one spot on the map. Its soldiers walk after their places round it, and turn corners instead of jumping round them
const marchers = new WeakMap();
function farOff(p, dt) {
  const h = p.path[0] ? headTo(p, p.path[0]) : (p.fh ?? 0),
    A = marchers.get(p) || [];
  marchers.set(p, A);
  A.h = A.h == null ? h : A.h + wrap(h - A.h) * (1 - Math.exp(-dt * 3));
  for (let i = 0; i < Math.min(8, p.n); i++) {
    const s = slot(i, A.h),
      x = p.x + s.x,
      y = p.y + s.y,
      m = (A[i] = A[i] || { x, y, h, v: 0 });
    if (Math.hypot(x - m.x, y - m.y) > 40) Object.assign(m, { x, y, h });
    const e = 1 - Math.exp(-dt * 6),
      dx = (x - m.x) * e,
      dy = (y - m.y) * e;
    if (!dt) continue;
    m.x += dx;
    m.y += dy;
    m.v = Math.hypot(dx, dy) / dt;
    if (m.v > 1) m.h += wrap(Math.atan2(dx, dy) - m.h) * (1 - Math.exp(-dt * 8));
  }
  return A;
}
let sunDir = null;
function drawField() {
  const t = UI.field,
    L = lead() || F.men[0];
  if (!L || !G.teams.includes(t)) return;
  const now = performance.now(),
    rdt = V.dt ?? clamp((now - fT) / 1000, 0, 0.1),
    dt = rdt * (UI.speed ? 1 : 0);
  fT = now;
  V.dt = null;
  sync3D();
  homeOnly(true);
  dyn.visible = false;
  FG.visible = true;
  campGrp.scale.set(0.8, 0.8, 0.8);
  campGrp.fire.intensity = 0;
  light();
  const nt = isNight(),
    day_ = daylight();
  LU.uDark.value = lerp(0.2, 1, day_);
  amb.intensity *= lerp(1, 0.86, day_);
  sun.intensity *= lerp(1, 1.35, day_);
  const now_ = scene.background;
  scene.fog.near = 260;
  scene.fog.far = lerp(1200, 4200, day_);
  if (nt) {
    now_.set('#070b16');
    scene.fog.color.set('#070b16');
    scene.fog.near = 90;
    scene.fog.far = 620;
  }
  const whole = !F.who && F.men.length > 1;
  fieldCam(L, rdt);
  // shadows fall where you look: close by, or round the spot in the scope
  const ahead = clamp(V.sF < 20 ? dist(L, F.aim) : 90, 60, 420),
    cx = V.fx3 + Math.sin(V.fyaw) * ahead,
    cz = V.fy3 - Math.cos(V.fyaw) * ahead,
    sr = 165,
    sc = sun.shadow.camera;
  if (Math.abs(sc.right - sr) > 12 || sc.far !== 1100) {
    sc.near = 10;
    sc.far = 1100;
    sc.left = sc.bottom = -sr;
    sc.right = sc.top = sr;
    sc.updateProjectionMatrix();
  }
  const dir = V.v.copy(sun.position).normalize();
  dir.y *= 0.62;
  dir.normalize();
  // The shadow picture moves in whole dots, and the sun in small steps, or every shadow's edge crawls while you walk
  if (!sunDir || sunDir.angleTo(dir) > 0.004) sunDir = dir.clone();
  const dot = (sr * 2) / gfx().shadow,
    S1 = new THREE.Vector3(0, 1, 0).cross(sunDir).normalize(),
    S2 = sunDir.clone().cross(S1),
    at = new THREE.Vector3(cx, hAt(clamp(cx, 0, W), clamp(cz, 0, W)), cz);
  for (const s of [S1, S2]) {
    const q = at.dot(s);
    at.addScaledVector(s, Math.round(q / dot) * dot - q);
  }
  sun.target.position.copy(at);
  sun.position.copy(at).addScaledVector(sunDir, 500);
  sun.target.updateMatrixWorld();
  sun.castShadow = true;
  lamps(L, nt);
  // the outside of a building is left out while you are in it. Otherwise nothing is: the view itself keeps out of walls
  const room = houseAt(L);
  for (const b of SOLIDS.concat(OPEN.map(q => q.shell).filter(Boolean)))
    if (!Object.values(truckPool).some(q => q.wall === b)) b.o.visible = !(room && b === room.shell);
  cabinView(room);
  shotLines();
  peopleN = 0;
  drapesStart();
  FX.n = (FX.n || 0) + 1;
  for (const b of F.bodies)
    putPerson(b.kind, b.empty && b.kit && !b.kit[b.w] ? 'none' : b.w, b, dt, {
      dead: true,
      role: b.role,
      who: b.who,
      ...b.on,
      ruck: b.who ? false : undefined,
      vest: b.vest && !(b.empty && b.kit && !b.kit.vest),
    });
  if (!F.ride)
    for (const m of F.men) {
      const p = P(m.id);
      m.tilt = lerp(m.tilt || 0, m === L && F.sights && F.s - (m.shotT ?? -9) > 0.8 ? V.fpitch * 0.75 : 0, 1 - Math.exp(-dt * 12));
      if (!m.down && V.near < 5 && (m === L || (V.sF < 20 && dist(m, L) < 26))) continue; // the view is at their own eyes, or right behind a friend's back
      if (m !== L && !m.down && Math.hypot(m.x - cam3.position.x, m.y - cam3.position.z) < Math.min(9, V.near * 0.7)) continue; // nor may a friend stand in front of it
      putPerson(p.skill, p.weapon, m, dt, { vest: m.ar > 0, uni: dressed(t), ruck: !!packOf(p), can: !!p.can, sight: sightOf(p), ...wornLook(p) });
    }
  drawGuests(t, dt);
  for (const c of F.caught) putPerson(TROOPS[c.army || 'coalition'].look, 'none', c, dt, { vest: !c.done, role: c.role });
  for (const c of F.tied) if (c.seen || revealed()) putPerson(P(c.id).skill, 'none', c, dt, { ruck: false, ...wornLook(P(c.id)) });
  drawHands(room, dt);
  for (const f of F.foes)
    if (F.range || (!f.dead && (f.seen || revealed() || F.s - (f.seenT ?? -9) < 0.6)))
      // a trunk that hides them for an instant does not make them blink
      putPerson(TROOPS[squadOf(f)?.army || 'coalition'].look, FOE_GUNS[f.gun].tripod && !f.set ? 'none' : f.gun, f, dt, {
        vest: F.range ? !!F.range.lv : !f.folk && !squadOf(f)?.band,
        dead: f.dead,
        role: f.role,
        who: f.who,
        ruck: f.folk || squadOf(f)?.band ? false : undefined,
      });
  for (const p of G.patrols)
    if (!p.fight && !F.foes.some(f => f.p === p.id) && (seesFoe(t, p) || (revealed() && !p.out && dist(t, p) < WATCHED.foot)) && standing().length) {
      const R_ = rolesOf(p),
        A = farOff(p, dt);
      for (let i = 0; i < Math.min(8, p.n); i++)
        putPerson(TROOPS[p.army || 'coalition'].look, R_[i] === 'heavy' ? 'none' : roleGun(R_[i], p.army), A[i], dt, { vest: true, role: R_[i] });
    }
  drawDog(t, dt);
  if (UI.intro) drawDeer(dt);
  drawLiving(dt);
  beastsEnd();
  if (FILM.on) filmCast(rdt);
  else if (!STAGE) drawNeighbors(dt);
  if (STAGE) homeNeighbor(dt);
  for (let i = peopleN; i < people.length; i++) people[i].g.visible = false;
  drapesEnd(dt);
  drawAmbush(dt);
  drawDrone(dt);
  fxStep(dt);
  litterStep();
  drawArrows();
  renderScene(cam3, L);
  homeOnly(false);
  if (FILM.on) {
    octx.clearRect(0, 0, V.W, V.H);
    return;
  }
  drawMini(t);
  fieldMarks(octx, t, L, nt, whole);
  if (UI.intro) introMarks(octx);
  if (revealed()) watchFoot(octx, t, L);
}
// Puts the view behind a shoulder of whoever you lead, or at their eyes with binoculars or a scope. Walls, vehicles and rises push it closer
function fieldCam(L, rdt) {
  if (FILM.on) {
    filmCam();
    return;
  }
  const car = F.ride,
    eye1 = V.glass || scoped(),
    indoors = !car && !!houseAt(L),
    k_ = clamp(V.fD / FIELD.dist, 0.7, 1),
    gun = car
      ? { ...FIELD.car, dist: FIELD.car.dist * clamp(V.fD / FIELD.dist, ...FIELD.car.zoom) }
      : V.ads
        ? { ...FIELD.gunUp, dist: Math.min(FIELD.gunUp.dist, V.fD) }
        : { dist: indoors ? Math.min(V.fD, FIELD.distIn) : V.fD, up: FIELD.over.up * k_, side: FIELD.over.side * k_ },
    snap = window.__still || Math.hypot(L.x - V.fx3, L.y - V.fy3) > 60,
    // the person moved during this frame too. Counting that keeps them still on the screen when frames take uneven time
    chase = (x, from, to, rate) => {
      const u = rdt > 1e-4 ? (to - from) / (rdt * rate) : 0;
      return to - u + (x - from + u) * Math.exp(-rdt * rate);
    },
    e = snap ? 1 : 1 - Math.exp(-rdt * 13),
    foot = hAt(L.x, L.y) + (car ? 0 : L.sw || 0) + (car ? 8 : FIELD.eyes[L.low ? 1 : 0]);
  for (const [k, to] of [
    ['sD', eye1 ? 0 : gun.dist],
    ['sU', eye1 ? 0 : gun.up + (L.low && !car ? FIELD.over.low : 0)],
    ['sS', eye1 || car ? 0 : gun.side * V.side],
    [
      'sF',
      V.glass
        ? V.zg
        : scoped() && !scopeOf(L).window
          ? powerFov(scopeSet(L).p)
          : V.ads
            ? V.za
            : (indoors ? FIELD.fovIn : FIELD.fov) + (L.v > FIELD.ours * 1.2 && !car ? 5 : 0),
    ],
  ])
    V[k] += (to - V[k]) * e;
  V.fx3 = snap ? L.x : chase(V.fx3, V.gx, L.x, 14);
  V.fy3 = snap ? L.y : chase(V.fy3, V.gy, L.y, 14);
  V.sH = snap || V.gh == null ? foot : chase(V.sH, V.gh, foot, 14);
  V.gx = L.x;
  V.gy = L.y;
  V.gh = foot;
  // each shot lifts the gun, by as much as that gun comes back at the shoulder, and a part of that comes back by itself: quickly from a light
  // gun, slowly from a shotgun or a big rifle (recoilOf in ballistics.js)
  const kicks = recoilOf(P(L.id).weapon);
  if (L.shotT !== V.kickT) {
    if (V.kickT != null && L.shotT > F.s - 0.2 && !OFF.has('recoil')) {
      const k = RECOIL.climb * kicks.v * (L.low ? 0.7 : 1);
      V.fpitch -= k;
      const x = (Math.random() - 0.5) * k * RECOIL.side;
      V.fyaw += x;
      V.riseX += x; // to the side it all comes back, or a long fight would slowly turn you
      V.rise += k * RECOIL.back;
      // and the whole view is shaken for a moment
      V.jolt = Math.min(0.03, (V.jolt || 0) + k * 0.45);
      V.joltZ = (Math.random() - 0.5) * k * 1.6;
    }
    V.kickT = L.shotT;
  }
  const back = V.rise * (1 - Math.exp(-rdt * kicks.settle));
  V.rise -= back;
  const backX = V.riseX * (1 - Math.exp(-rdt * kicks.settle));
  V.riseX -= backX;
  V.fyaw -= backX;
  V.jolt = (V.jolt || 0) * Math.exp(-rdt * 16);
  V.joltZ = (V.joltZ || 0) * Math.exp(-rdt * 11);
  V.fpitch = clamp(V.fpitch + back, -FIELD.pitchMax, FIELD.pitchMax);
  // nobody holds a gun quite still. Lying low helps, and walking, wounds and running do not
  V.tired = lerp(V.tired || 0, L.v > FIELD.ours * 1.2 ? 1 : 0, 1 - Math.exp(-rdt * 0.5));
  const sway =
      window.__still || !(V.ads || V.glass) ? 0 : FIELD.sway * (L.low ? 0.3 : 1) * (L.v > 1 ? 3 : 1) * (P(L.id).wound || L.arm ? 2 : 1) * (1 + 2 * V.tired),
    yaw = V.fyaw + sway * (Math.sin(F.s * 0.83) + 0.5 * Math.sin(F.s * 2.1 + 1)),
    pitch = V.fpitch + sway * (Math.sin(F.s * 1.27 + 2) + 0.4 * Math.sin(F.s * 2.9)),
    cp = Math.cos(pitch),
    d = { x: cp * Math.sin(yaw), y: -Math.sin(pitch), z: -cp * Math.cos(yaw) },
    H = { x: V.fx3, y: V.sH, z: V.fy3 },
    // from the head first to the side, then back
    lid = eye1 ? Infinity : lidOver(),
    // inside, the view stays in the building they are in: it does not slip out through the door and jump back in at the next wall
    room = car || eye1 || OFF.has('room') ? null : houseAt({ x: V.fx3, y: V.fy3 }),
    keep = (a, b, slide) => (room ? inRoom(room, a, b, slide) : b),
    T1 = clearTo(H, { x: H.x + Math.cos(yaw) * V.sS, y: Math.min(H.y + V.sU, lid), z: H.z + Math.sin(yaw) * V.sS }),
    // (and for a moment after stepping out, so that the door is no jump either)
    P1 = keep(H, inGently(H, T1, !snap && (room ? ((V.roomT = F.s), true) : F.s - (V.roomT ?? -9) < 0.6), rdt), true),
    B = { x: P1.x - d.x * V.sD, y: P1.y - d.y * V.sD, z: P1.z - d.z * V.sD },
    open = keep(P1, clearTo(P1, B)),
    // under a ceiling, looking down brings it closer, but not into the person's back
    under = d.y < 0 && !car ? Math.max(FIELD.nearIn, (lid - P1.y) / -d.y) : Infinity,
    far = eye1
      ? 0
      : Math.min(under, Math.hypot(open.x - P1.x, open.y - P1.y, open.z - P1.z), STAGE && F.ride ? homeBack(V.sD) : thingsBehind(P1, d, V.sD, yaw));
  // it comes closer at once, and goes back out gently
  // (inside, past a shelf or a doorpost, it comes closer quickly instead: the outer walls hold it in any case)
  V.back = snap || eye1 ? far : far < V.back ? (room ? Math.max(far, V.back - rdt * FIELD.easeIn[1]) : far) : Math.min(far, V.back + rdt * 14);
  const P2 = keep(P1, { x: P1.x - d.x * V.back, y: P1.y - d.y * V.back, z: P1.z - d.z * V.back });
  // looking up or going downhill, it slides along the ground, gently over bumps
  const low = hAt(clamp(P2.x, 0, W), clamp(P2.z, 0, W)),
    lift = eye1 ? 0 : Math.max(0, low + 2.6 - P2.y);
  V.lift = snap || eye1 ? lift : (V.lift || 0) + (lift - (V.lift || 0)) * (1 - Math.exp(-rdt * 5));
  P2.y = eye1 ? P2.y : Math.min(lid, Math.max(P2.y + V.lift, low + 1.2));
  V.near = Math.hypot(P2.x - H.x, P2.y - H.y, P2.z - H.z);
  cam3.fov = V.sF;
  cam3.near = 1;
  cam3.position.set(P2.x, P2.y, P2.z);
  cam3.lookAt(P2.x + d.x * 100, P2.y + d.y * 100, P2.z + d.z * 100);
  if (V.jolt > 1e-4 && !snap) {
    cam3.rotateX(V.jolt);
    cam3.rotateZ(V.joltZ);
  }
  cam3.updateProjectionMatrix();
  cam3.updateMatrixWorld();
}
// How far behind a point the view can go before crates, porches and the like fill it. Posts and rails are too thin to matter
const PEEK = { ray: new THREE.Raycaster(), list: [], at: null, s: -9 };
function thingsBehind(a, d, far, yaw) {
  if (far < 1 || houseAt({ x: V.fx3, y: V.fy3 })) return far;
  if (!PEEK.at || Math.hypot(a.x - PEEK.at.x, a.z - PEEK.at.z) > 20 || Math.abs(F.s - PEEK.s) > 2) {
    PEEK.at = { x: a.x, z: a.z };
    PEEK.s = F.s;
    PEEK.list = [];
    const c = new THREE.Vector3(),
      skip = [LAND.grp, LAND.farGrp, FG, ground, RL.sky],
      add = o => {
        if (skip.includes(o) || !o.visible) return;
        if (o.isMesh && !o.isInstancedMesh && !o.material.transparent) {
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          const q = o.geometry.boundingSphere;
          c.copy(q.center).applyMatrix4(o.matrixWorld);
          if (Math.hypot(c.x - a.x, c.z - a.z) < q.radius * o.matrixWorld.getMaxScaleOnAxis() + 45) PEEK.list.push(o);
        }
        o.children.forEach(add);
      };
    add(scene);
  }
  if (!PEEK.list.length) return far;
  let k = 0;
  for (const side of [0, -1, 1]) {
    PEEK.ray.ray.origin.set(a.x + Math.cos(yaw) * side, a.y, a.z + Math.sin(yaw) * side);
    PEEK.ray.ray.direction.set(-d.x, -d.y, -d.z);
    PEEK.ray.far = far + 1;
    const q = PEEK.ray.intersectObjects(PEEK.list, false)[0];
    if (!q) return far;
    k = Math.max(k, q.distance - 1);
  }
  return Math.max(0, k);
}
// As far from a toward b as nothing solid is in between
function clearTo(a, b) {
  const h = Math.hypot(b.x - a.x, b.z - a.z);
  let k = 1;
  if (h > 0.2)
    for (const q of SOLIDS) {
      if (q.low || (q.tr && F.ride && q.tr === F.ride.id) || Math.abs(q.x - a.x) > h + 90 || Math.abs(q.y - a.z) > h + 90) continue;
      const t = wallHit(a.x, a.z, (b.x - a.x) / h, (b.z - a.z) / h, h + 1.2, q, true);
      if (t < h + 1.2 && lerp(a.y, b.y, t / h) < hAt(q.x, q.y) + q.h + 1) k = Math.min(k, Math.max(0, t - 1.2) / h);
    }
  return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) };
}
// Inside, the spot over the shoulder moves over quickly where a wall or a shelf pushes it, and does not jump
function inGently(H, T, on, rdt) {
  const o = (V.p1 = V.p1 || { x: 0, y: 0, z: 0 }),
    e = on ? 1 - Math.exp(-rdt * FIELD.easeIn[0]) : 1;
  for (const c of ['x', 'y', 'z']) o[c] += (T[c] - H[c] - o[c]) * e;
  return { x: H.x + o.x, y: H.y + o.y, z: H.z + o.z };
}
// As far from a toward b as stays inside the outer walls of a building, a little off them
function inRoom(h, a, b, slide) {
  const A = inPlan(h.b, { x: a.x, y: a.z }),
    B = inPlan(h.b, { x: b.x, y: b.z });
  if (slide) {
    // the spot over the shoulder slides along the wall instead of falling back on the head
    const lim = (c, half) => Math.max(0.1, half - FIELD.wallIn, Math.abs(A[c])),
      q = spotIn(h.b, clamp(B.u, -lim('u', h.w), lim('u', h.w)), clamp(B.v, -lim('v', h.d), lim('v', h.d)));
    return { x: q.x, y: b.y, z: q.y };
  }
  let k = 1;
  for (const [c, half] of [
    ['u', h.w],
    ['v', h.d],
  ]) {
    const lim = Math.max(0.1, half - FIELD.wallIn, Math.abs(A[c])); // someone with their back to the wall: no further out than they are
    if (Math.abs(B[c]) > lim && B[c] !== A[c]) k = Math.min(k, clamp((Math.sign(B[c]) * lim - A[c]) / (B[c] - A[c]), 0, 1));
  }
  return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) };
}
// How high the view may be: just under the ceiling of the room, or of the garage at home while the truck backs out
function lidOver() {
  const room = STAGE && F.ride ? homeAway() < 0 && HOME.h : !F.ride && houseAt({ x: V.fx3, y: V.fy3 });
  return room && room.floor != null ? room.floor + ROOM.cut * LIFE - 1.4 : Infinity;
}
function fieldMarks(c, t, L, nt, whole) {
  c.clearRect(0, 0, V.W, V.H);
  c.textAlign = 'center';
  c.lineCap = 'round';
  const now = F.s,
    at = (x, y, u) => {
      const q = proj(x, y, u);
      return q.ok ? q : { x: -9999, y: -9999, ok: false }; // behind you
    };
  // the nearest name wins where two would overlap, and nobody sees the valley through a wall
  const named = [];
  for (const p of houseAt(L) || STAGE || F.range
    ? []
    : [...PLACES, { ...G.camp, name: atCabin() ? 'The cabin' : 'Camp' }].sort((a, b) => dist(a, L) - dist(b, L))) {
    const m = dist(p, L);
    if (m > 70 && m < 1500) {
      const q = at(p.x, p.y, 24);
      if (!q.ok || q.x < 0 || q.x > V.W || q.y < 60 || q.y > V.H - 150 || named.some(o => Math.abs(o.x - q.x) < 170 && Math.abs(o.y - q.y) < 18)) continue;
      named.push(q);
      halo(c, `${p.name}, ${Math.round(m / 10) * 10} m`, q.x, q.y, '#f4f6ee', 13);
    }
  }
  if (!F.ride)
    F.men.forEach((m, i) => {
      if (m.down) {
        const q = at(m.x, m.y, 8),
          k = m.patch > 0 ? m.patch : m.down / FIELD.downTime;
        c.lineWidth = 4;
        c.strokeStyle = m.patch > 0 ? '#a5dd9a' : '#ff8b7d';
        c.beginPath();
        c.arc(q.x, q.y - 14, 12, -1.57, -1.57 + k * 6.28);
        c.stroke();
        halo(c, first(m.id) + ' is down', q.x, q.y - 34, '#ffb3a8', 13);
        return;
      }
      const q = at(m.x, m.y, m.low ? 6.4 : 10);
      if (m !== L) halo(c, first(m.id), q.x, q.y, whole ? '#ffc7a6' : '#eef2ea', 11.5);
      if (now - (m.hurtT ?? -9) < 1.2) {
        c.fillStyle = '#0b110f';
        c.fillRect(q.x - 18, q.y - 24, 36, 5);
        c.fillStyle = m.hp < 60 ? '#ff8b7d' : '#a5dd9a';
        c.fillRect(q.x - 18, q.y - 24, (36 * m.hp) / 100, 5);
      }
    });
  for (const p of squads()) {
    const A = F.foes.filter(f => f.p === p.id && f.seen && !f.dead);
    if (!A.length) continue;
    const n = p.note || 0;
    let off = 0;
    for (const f of A) {
      const q = at(f.x, f.y, 8.5);
      if (q.x < 0 || q.x > V.W || q.y < 50 || q.y > V.H - 20) {
        off++;
        continue;
      }
      if (f !== F.on) {
        // the one aimed at is named under the sights
        c.strokeStyle = p.fight ? '#ff5b47' : '#ffd27a';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(q.x - 5, q.y - 11);
        c.lineTo(q.x, q.y - 5);
        c.lineTo(q.x + 5, q.y - 11);
        c.stroke();
      }
      if (f !== F.on && namedTag(f.named) && dist(f, L) < 320) halo(c, namedTag(f.named), q.x, q.y - 26, '#f0cdfb', 12.5);
      else if (f !== F.on && ROLES[f.role].mark && dist(f, L) < 260) halo(c, ROLES[f.role].mark, q.x, q.y - 26, '#ffe48a', 11.5);
      if (F.volley > now && F.mark === f) halo(c, 'target', q.x, q.y - 16, '#ff5b47', 12);
      if (now - (f.hurtT ?? -9) < 1) {
        c.fillStyle = '#0b110f';
        c.fillRect(q.x - 14, q.y - 20, 28, 4);
        c.fillStyle = '#ff5b47';
        c.fillRect(q.x - 14, q.y - 20, 28 * clamp(f.hp / 100, 0, 1), 4);
      }
    }
    const f0 = A.slice().sort((a, b) => dist(a, L) - dist(b, L))[0];
    if (off === A.length)
      edge(
        c,
        f0,
        L,
        `${p.town ? A.length + ' with guns from town' : p.band ? `${A.length} looter${A.length > 1 ? 's' : ''}` : troops(A.length)}, ${Math.round(dist(f0, L) / 5) * 5} m`,
        p.fight ? '#ff8b7d' : '#ffd27a',
        13,
      );
    if (n > 0.02 && !p.fight) {
      const q = at(f0.x, f0.y, 8.5);
      c.lineWidth = 4;
      c.strokeStyle = 'rgba(12,18,16,.7)';
      c.beginPath();
      c.arc(q.x, q.y - 30, 11, 0, 7);
      c.stroke();
      c.strokeStyle = '#ffd27a';
      c.beginPath();
      c.arc(q.x, q.y - 30, 11, -1.57, -1.57 + n * 6.28);
      c.stroke();
      halo(c, '?', q.x, q.y - 25, '#ffd27a', 14);
    }
  }
  if (nt) {
    const g = c.createRadialGradient(V.W / 2, V.H / 2, V.H * 0.3, V.W / 2, V.H / 2, V.H * 0.95);
    g.addColorStop(0, 'rgba(5,8,18,0)');
    g.addColorStop(1, 'rgba(5,8,18,.7)');
    c.globalCompositeOperation = 'destination-over';
    c.fillStyle = g;
    c.fillRect(0, 0, V.W, V.H);
    c.globalCompositeOperation = 'source-over';
  }
  for (const p of G.patrols)
    if (!p.fight && !F.foes.some(f => f.p === p.id) && seesFoe(t, p)) {
      const q = at(p.x, p.y, 12);
      if (q.x > 0 && q.x < V.W && q.y > 50 && q.y < V.H) halo(c, `${troops(p.n)}, ${Math.round(dist(p, L) / 10) * 10} m`, q.x, q.y - 14, '#ffd27a', 13);
      else edge(c, p, L, `${troops(p.n)}, ${Math.round(dist(p, L) / 10) * 10} m`, '#ffd27a', 13);
    }
  for (const p of G.posts)
    if (t.seen[p.id] && dist(p, L) < 1100) {
      const q = at(p.x, p.y, 40);
      if (q.ok && q.x > 0 && q.x < V.W && q.y > 50 && q.y < V.H)
        halo(
          c,
          p.down > G.t ? 'Listening post, burned' : dist(p, L) < 200 ? 'Listening post. Get to the generator to burn it' : 'Listening post',
          q.x,
          q.y,
          '#ffb3a8',
          13,
        );
    }
  for (const b of F.bodies)
    if (b.foe && !b.empty && dist(b, L) < 130) {
      const q = at(b.x, b.y, 3);
      c.lineWidth = 3;
      c.strokeStyle = 'rgba(165,221,154,.9)';
      c.beginPath();
      c.arc(q.x, q.y, 7, -1.57, -1.57 + (b.look > 0 ? clamp(b.look, 0, 1) : 1) * 6.28);
      c.stroke();
    }
  for (const p of G.trucks)
    if (p.known && p !== F.ride && dist(p, L) < 600 && !STAGE) {
      const q = at(p.x, p.y, 14);
      if (q.ok && q.x > 0 && q.x < V.W && q.y > 50 && q.y < V.H)
        halo(c, `${sentence(rideName(p))}${p.dead ? ', wrecked' : ''}, ${Math.round(dist(p, L) / 5) * 5} m`, q.x, q.y, '#bfe8b4', 13);
    }
  if (raidOn()) {
    const r = G.raid,
      show = (p, u, text, col) => {
        const q = at(p.x, p.y, u);
        if (q.ok && q.x > 40 && q.x < V.W - 40 && q.y > 50 && q.y < V.H - 40) halo(c, text, q.x, q.y, col, 13);
        else edge(c, p, L, text, col, 13);
      };
    if (!r.set) show(radioTent(), 16, `${atCabin() ? 'The radio' : 'Radio tent'}, ${Math.round(dist(L, radioTent()) / 5) * 5} m`, '#ffd27a');
    else show(r.fall, 12, `Fallback, ${Math.round(dist(L, r.fall) / 10) * 10} m`, '#bfe8b4');
  }
  handMarks(c, L, at);
  ambushMarks(c, L, at);
  droneMarks(c, L, at);
  neighborMarks(c, L, at);
  livingMarks(c, L, at);
  compassStrip(c);
  // how much is left in the gun, beside the one who fires, for a moment after each shot
  if (F.who && up(L) && L.shotT > now - 1.6 && !L.rel) {
    const q = { x: V.W / 2 + 26, y: V.H / 2 + 30 },
      text = L.mag + ' left';
    c.font = '700 12px Overpass,sans-serif';
    const w = c.measureText(text).width + 14;
    c.fillStyle = 'rgba(12,18,16,.78)';
    c.beginPath();
    c.roundRect(q.x + 24, q.y - 6, w, 19, 9);
    c.fill();
    c.fillStyle = L.mag <= GUNS[P(L.id).weapon].mag * 0.25 ? '#ffb28c' : '#f4f6ee';
    c.fillText(text, q.x + 24 + w / 2, q.y + 8);
  }
  if (F.range) rangeMarks(c);
  sights(c, L, at);
}
// Which way you look, along the top of the screen
function compassStrip(c) {
  if (UI.room || V.panel || (scoped() && !scopeOf(lead()).window)) return;
  const X = V.W / 2,
    wide = 210,
    now_ = (((V.fyaw * 180) / Math.PI) % 360) + 360;
  for (let a = Math.ceil((now_ - 60) / 15) * 15; a <= now_ + 60; a += 15) {
    const k = (a - now_) / 60,
      name = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[a % 360];
    c.globalAlpha = 1 - Math.abs(k) ** 3;
    halo(c, name || String(a % 360), X + k * wide, 24, '#f4f6ee', name ? 14 : 10);
    c.fillStyle = '#f4f6ee';
    c.fillRect(X + k * wide - 0.5, 29, 1, name ? 6 : 4);
  }
  c.globalAlpha = 1;
  c.beginPath();
  c.moveTo(X, 38);
  c.lineTo(X - 4, 44);
  c.lineTo(X + 4, 44);
  c.fill();
}
// A holographic sight, with both eyes open: a square window in its hood, and the valley plain to see all round it
function sightWindow(c, X, Y) {
  const w = V.H * 0.25,
    h = V.H * 0.2,
    e = V.H * 0.02,
    box = (x, y, a, b, r) => c.roundRect(X - x, Y - y, a, b, r);
  c.save();
  c.shadowColor = 'rgba(0,0,0,.5)';
  c.shadowBlur = V.H * 0.03;
  c.fillStyle = '#0c0f0e';
  c.beginPath();
  box(w + e, h + e, (w + e) * 2, h * 2 + e * 3.2, e * 1.5);
  box(w, h, w * 2, h * 2, e * 0.8);
  c.fill('evenodd');
  c.restore();
  c.strokeStyle = 'rgba(190,205,196,.22)';
  c.lineWidth = 1.5;
  c.beginPath();
  box(w + e, h + e, (w + e) * 2, h * 2 + e * 3.2, e * 1.5);
  c.stroke();
  c.fillStyle = 'rgba(120,150,170,.05)'; // the glass
  c.fillRect(X - w, Y - h, w * 2, h * 2);
}
// The cross in the middle shows how wide the shots go. With a scope or binoculars the rest of the screen goes dark
function sights(c, L, at) {
  const now = F.s,
    X = V.W / 2,
    Y = V.H / 2,
    p = P(L.id),
    g = GUNS[p.weapon],
    armed = !UI.room && !F.ride && p.weapon !== 'none' && up(L),
    scope = scoped() && V.near < 5,
    rad = pxPerRad(),
    on = F.on && !F.on.dead ? F.on : null,
    far = dist(L, on || F.aim),
    RED = '#ff5b47',
    AMBER = '#ffd27a',
    line = (x0, y0, x1, y1, col, w) => {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    };
  if (F.loot && !UI.kit && UI.field) {
    // they have seen what is on the body: it is laid out beside their own
    KIT.who = lead() ? lead().id : KIT.who;
    openKit(true);
  }
  ov.style.cursor = busy() ? 'default' : 'none';
  if (!busy() && !V.touch && !V.noLock && !heldMouse() && ov.requestPointerLock && !UI.title && !FILM.on && !PAD.on)
    halo(c, 'Click to look round with the mouse', X, V.H * 0.3, '#ffe48a', 14);
  if (V.edge && (V.edge.x || V.edge.y) && !heldMouse()) {
    // the page may not hold the mouse: a mark shows why the view goes on turning
    const x = V.edge.x ? (V.edge.x < 0 ? 26 : V.W - 26) : X,
      y = V.edge.x ? Y : V.edge.y < 0 ? 60 : V.H - 40;
    halo(c, V.edge.x ? (V.edge.x < 0 ? '◀' : '▶') : V.edge.y < 0 ? '▲' : '▼', x, y, '#ffe48a', 22);
  }
  if (scope && scopeOf(L).window) sightWindow(c, X, Y);
  else if (scope || V.glass) {
    const r = V.H * 0.46;
    const p_ = scope ? scopeSet(L).p : 9;
    // at 1x, with both eyes open, you still see past the scope
    c.fillStyle = `rgba(5,7,6,${clamp(0.3 + (p_ - 1) * 0.7, 0.3, 1)})`;
    c.beginPath();
    c.rect(0, 0, V.W, V.H);
    if (scope) c.arc(X, Y, r, 0, 6.2832, true);
    else {
      // two round pictures that overlap
      const a = Math.acos(0.55);
      c.moveTo(X, Y - r * Math.sin(a));
      c.arc(X - r * 0.55, Y, r, -a, a, true);
      c.arc(X + r * 0.55, Y, r, Math.PI - a, Math.PI + a, true);
      c.closePath();
    }
    c.fill('evenodd');
    if (p_ > 2) c.fill('evenodd'); // once more, or a hair of light shows where the browser joins the shape
    if (scope) {
      c.strokeStyle = '#050706';
      c.lineWidth = V.H * 0.022;
      c.beginPath();
      c.arc(X, Y, r + V.H * 0.01, 0, 7);
      c.stroke();
    }
    halo(
      c,
      scope ? `${p_.toFixed(p_ < 10 ? 1 : 0)}x` : `${(Math.tan((FIELD.fov * Math.PI) / 360) / Math.tan((V.sF * Math.PI) / 360)).toFixed(0)}x`,
      scope ? X + r * 0.8 : X,
      scope ? Y + r * 0.86 : Y + r - 14,
      '#cfd6cf',
      12,
    );
  }
  let under = Y + 34;
  const name = f => {
    const n = F.range ? f.name : namedTag(f.named) ? namedTag(f.named) : f.folk || far < 260 || V.sF < 20 ? ROLES[f.role]?.name || 'soldier' : 'soldier';
    return `${n[0].toUpperCase() + n.slice(1)}, ${Math.round(far / 5) * 5} m`;
  };
  if (!armed || V.glass) {
    under = Y + V.H * 0.33;
    if (V.glass) halo(c, on ? name(on) : far < 1300 ? `${Math.round(far / 10) * 10} m` : '', X, under, '#f4f6ee', 13);
    return;
  }
  if (L.carry || (F.flee && F.hot() && L.v > 3)) return;
  const shot = lineOfFire(L, L.ah ?? L.h, F.aim),
    // the gun is beside the view, not in it: something may stop the round that you can see past. Ground in front of a far spot is only the round dropping
    block = !shot.q && shot.what && shot.d < far - Math.max(4, far * 0.03) && (shot.what !== 'The ground' || on || shot.d < far * 0.6) ? shot.what : null,
    hit = now - F.hitT < 0.18,
    folk = shot.q?.town ? shot.q : null, // someone who lives here would be hit
    col = folk ? AMBER : hit || (on && !block) ? RED : '#ffffff';
  if (scope) {
    drawReticle(c, sightOf(p), X, Y, V.H * 0.46, rad * MIL, hit);
    c.textAlign = 'center';
    if (scopeOf(L).window) under = Y + V.H * 0.27;
    else under = Y - V.H * 0.36; // above, because the marks to hold with are below
  } else {
    const px = Math.min(V.H * 0.2, F.wide * rad) + 3 + (L.kick || 0) * 4;
    for (const [k, w] of [
      ['rgba(8,12,10,.7)', 4],
      [col, 2],
    ])
      for (const [x, y] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        line(X + x * px, Y + y * px, X + x * (px + 8), Y + y * (px + 8), k, w);
    if (p.weapon === 'bow' && V.ads) {
      // like the pins on a bow sight: where to hold at each distance
      c.textAlign = 'left';
      for (const d of QUIET.pins) {
        const y = Y - ((pathAt(g.ammo, d) * LIFE) / d) * rad;
        if (y > Y + V.H * 0.4) continue;
        line(X + 12, y, X + 30, y, 'rgba(8,12,10,.8)', 4);
        line(X + 12, y, X + 30, y, '#ffe48a', 2);
        halo(c, String(d), X + 34, y + 3, '#ffe48a', 10);
      }
      c.textAlign = 'center';
    }
    c.fillStyle = col;
    c.beginPath();
    c.arc(X, Y, 1.6, 0, 7);
    c.fill();
    under = Math.max(under, Y + px + 26);
  }
  if (block) {
    const s = V.v.set(L.x + Math.sin(L.ah) * shot.d, shot.z, L.y + Math.cos(L.ah) * shot.d).project(cam3),
      x = ((s.x + 1) / 2) * V.W,
      y = ((1 - s.y) / 2) * V.H;
    for (const [k, w] of [
      ['rgba(8,12,10,.8)', 5],
      [AMBER, 2.5],
    ]) {
      line(x - 6, y - 6, x + 6, y + 6, k, w);
      line(x + 6, y - 6, x - 6, y + 6, k, w);
    }
  }
  if (on) {
    // how far the round will have dropped there, in the mils of the glass. The sights are true at 100 m
    const drop = scope && !scopeOf(L).window && far > 130 ? (-pathAt(g.ammo, far) / far) * 1000 : 0;
    halo(c, name(on) + (drop >= 0.1 ? `, hold ${drop.toFixed(1)}` : ''), X, under, '#ffffff', 13);
    under += 16;
  }
  if (F.game && !on && !block) {
    halo(c, `Deer, ${Math.round(far / 5) * 5} m`, X, under, '#ffffff', 13);
    under += 16;
  }
  if (folk) {
    halo(c, on ? 'A neighbor is in the way' : 'A neighbor, not a soldier', X, under, AMBER, 13);
    under += 16;
  }
  if (L.rel > 0) halo(c, p.weapon === 'bow' ? `next arrow, ${p.ammo} left` : 'reloading', X, under, AMBER, 12);
  else if (F.word && F.s - F.word.t < 1.6) {
    const r = F.word.r,
      dead = r.fatal || F.word.q.dead;
    halo(
      c,
      r.stopped ? (r.broke ? 'armor broken' : 'armor stopped it') : `${WOUND[r.zone].name}${dead ? ', down' : r.bleed ? ', bleeding' : ''}`,
      X,
      under,
      r.stopped ? AMBER : '#ff8b7d',
      13,
    );
  } else if (!L.mag) halo(c, p.ammo ? keyWords('press R to reload', 'foot') : 'out of ammunition', X, under, '#ff8b7d', 12);
  else if (block) halo(c, block + ' is in the way', X, under, AMBER, 12);
}
function edge(c, p, L, text, col, size) {
  const a = Math.atan2(p.x - L.x, -(p.y - L.y)) - V.fyaw, // the way to turn: up is straight ahead
    dx = Math.sin(a),
    dy = -Math.cos(a),
    hw = V.W / 2 - 120,
    hh = V.H / 2 - 150,
    k = Math.min(hw / Math.abs(dx || 0.001), hh / Math.abs(dy || 0.001)),
    x = V.W / 2 + dx * k,
    y = V.H / 2 - 40 + dy * k;
  c.fillStyle = col;
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.beginPath();
  c.moveTo(0, -9);
  c.lineTo(7, 5);
  c.lineTo(-7, 5);
  c.fill();
  c.restore();
  halo(c, text, x, y + 22, col, size);
}
