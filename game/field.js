// Third person: a high, tilted view close over a small team. Movement and shooting are in fight.js; this draws them and reads the controls.
let FG = null,
  people = [],
  fT = 0,
  stick = null,
  thumb = null,
  hudKey = '';
// sD, sP and sH follow the distance, the tilt and the ground under the view smoothly
Object.assign(V, { fyaw: 0.5, fpitch: FIELD.pitch, fD: FIELD.dist, sD: FIELD.dist, sP: FIELD.pitch, sH: 0, fx3: 0, fy3: 0, mx: 0, my: 0, ox: 0, oy: 0 });

function goWith(t) {
  if (t.people.length > FIELD.maxPeople) {
    toast(`Groups of up to ${FIELD.maxPeople} can be led on foot. Split this one first.`);
    return;
  }
  if (!FIELD.anyTime && !atCamp(t) && !teamPath(t)) {
    toast(`${esc(t.id)}: you have no contact with them. You can join a team at camp or in radio reach.`);
    return;
  }
  if (isIdle(t)) {
    const a = G.teams.indexOf(t) * 1.05 + 0.4;
    t.x = G.camp.x + Math.cos(a) * 20;
    t.y = G.camp.y + Math.sin(a) * 20;
  }
  if (V.flat) $('bFlat').click();
  if (V.reach) $('bReach').click();
  $('menu').hidden = true;
  UI.wp = [];
  UI.hover = null;
  UI.camp = false;
  UI.field = t;
  UI.kit = false;
  fEnter(t);
  if (LITTER.brass) LITTER.brass.list.length = LITTER.blood.list.length = 0;
  V.fx3 = 9e4; // the first picture starts on them
  V.fpitch = FIELD.pitch;
  V.fD = FIELD.dist;
  V.ox = V.oy = 0;
  V.fyaw = V.yaw;
  V.mx = V.W / 2;
  V.my = V.H * 0.3;
  keys.clear();
  hudKey = '';
  UI.sneak = RULES[F.rule].gait === 'hidden';
  document.body.classList.add('onfoot');
  $('fhud').hidden = $('fmap').hidden = false;
  LU.uFoot.value = 1;
  pacer = 1;
  if (UI.speed !== 1) setSpeed(1); // walking starts at walking pace, however fast the map was running
  toast(
    `W A S D to move, Shift to run, Z to sneak. Aim with the mouse, click to shoot. ${t.people.length > 1 ? 'Press 1 to ' + t.people.length + ' to be one person, 0 to move everyone.' : ''} V goes back to the map.`,
    9000,
  );
  fieldHud();
}
function leaveField(why) {
  const t = UI.field;
  if (!t) return;
  if (!why && F.hot()) {
    toast('Not while they are shooting at you. Win it, or get out of their sight.');
    return;
  }
  fLeave();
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
  cam3.clearViewOffset();
  for (const b of SOLIDS) if (!Object.values(truckPool).some(q => q.wall === b)) b.o.visible = true;
  if (G.teams.includes(t)) heard(t, atCamp(t) ? 'At camp' : 'Last seen');
  if (why) toast(esc(why), 7000);
  drawLeft(true);
}
const working = t => !t.drive.x && !t.drive.y && !!(t.tasks.length || t.hide > G.t),
  inSight = () => F.foes.some(f => f.seen && !f.dead);
const fieldRate = () => {
  const t = UI.field,
    u = Math.min(1, UI.speed);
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
    left -= s;
    if (!G.teams.includes(UI.field) || !F.men.length) {
      leaveField('You have lost them.');
      return;
    }
  }
}
// The soldier under the pointer, going by the body on the screen and not the ground behind it. Whoever is picked is kept until the pointer clearly leaves
function underPointer() {
  let best = null,
    bd = 1;
  for (const f of F.foes) {
    if (f.dead || !f.seen) continue;
    const b = bodyBox(f),
      far = Math.hypot(Math.max(0, Math.abs(V.mx - b.x) - b.w), Math.max(0, Math.abs(V.my - b.y) - b.h)) / (F.pick === f ? 22 : 12);
    if (b.ok && far < bd) {
      bd = far;
      best = f;
    }
  }
  return best;
}
// Where a person is on the screen: middle, half width, half height, and the spots for head and chest
function bodyBox(f) {
  const tall = f.low ? 5.5 : 8.5,
    a = proj(f.x, f.y, 0),
    b = proj(f.x, f.y, tall),
    chest = proj(f.x, f.y, tall * 0.68),
    head = proj(f.x, f.y, tall * 0.93),
    w = Math.max(9, (V.H / V.sD) * 2.1);
  return {
    ok: a.ok && b.ok,
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    w: Math.max(w, Math.abs(a.x - b.x) / 2 + w * 0.6),
    h: Math.max(w, Math.abs(a.y - b.y) / 2 + 5),
    chest,
    head,
  };
}
function fieldAim() {
  // where the pointer meets the ground
  if (thumb && thumb.d) {
    const L = lead();
    if (!L) return;
    F.aim = { x: L.x + thumb.x * 70, y: L.y + thumb.y * 70 };
    // a thumb points only roughly, so it takes the soldier nearest to that line
    const way = headTo(L, F.aim),
      off = f => Math.abs(wrap(headTo(L, f) - way));
    F.pick = F.foes.filter(f => f.seen && !f.dead && off(f) < 0.14).sort((a, b) => off(a) - off(b))[0] || null;
    return;
  }
  F.pick = V.touch ? null : underPointer();
  const o = cam3.position,
    d = V.v
      .set((V.mx / V.W) * 2 - 1, 1 - (V.my / V.H) * 2, 0.5)
      .unproject(cam3)
      .sub(o)
      .normalize();
  if (d.y > -0.05) return;
  let h = hAt(V.fx3, V.fy3),
    x = 0,
    z = 0;
  for (let i = 0; i < 4; i++) {
    const k = (h + 4 - o.y) / d.y;
    x = o.x + d.x * k;
    z = o.z + d.z * k;
    h = hAt(clamp(x, 0, W), clamp(z, 0, W));
  }
  F.aim = { x, y: z };
}

// ---- Controls ----
// Scouting: the view can leave the person you control and go up to FIELD.reconMax metres off
function slide(dx, dy) {
  const k = (V.fD / V.H) * 0.75,
    s = Math.sin(V.fyaw),
    c = Math.cos(V.fyaw),
    y = dy / Math.sin(V.fpitch);
  V.ox -= (dx * c - y * s) * k;
  V.oy -= (dx * s + y * c) * k;
  const d = Math.hypot(V.ox, V.oy);
  if (d > FIELD.reconMax) {
    V.ox *= FIELD.reconMax / d;
    V.oy *= FIELD.reconMax / d;
  }
}
const recon = () => V.fD > 160 || Math.hypot(V.ox, V.oy) > 25;
function lookFar() {
  if (recon()) lookBack();
  else {
    V.fD = FIELD.recon.dist;
    V.fpitch = FIELD.recon.pitch;
    toast('Arrow keys or middle-drag slide the view. W A S D still moves your person. X brings the view back.', 5000);
  }
  fieldHud();
}
function lookBack() {
  V.ox = V.oy = 0;
  V.fD = FIELD.dist;
  V.fpitch = FIELD.pitch;
}
function fieldKeys(dt) {
  if (V.seat !== F.ride) seatView(); // getting a car going takes a while
  const t = UI.field,
    k = c => (keys.has(c) ? 1 : 0);
  if (k('+') || k('=')) zoom(1 - dt);
  if (k('-')) zoom(1 + dt);
  if (k(',')) V.fyaw += dt * 1.6;
  if (k('.')) V.fyaw -= dt * 1.6;
  const px = 620 * dt;
  if (k('arrowup')) slide(0, px);
  if (k('arrowdown')) slide(0, -px);
  if (k('arrowleft')) slide(px, 0);
  if (k('arrowright')) slide(-px, 0);
  let f = k('w') - k('s'),
    r = k('d') - k('a');
  if (stick) {
    r = stick.x;
    f = -stick.y;
  }
  const s = Math.sin(V.fyaw),
    c = Math.cos(V.fyaw); // forward on the ground is (sin, -cos)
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
    if (v > 8 && !(k(',') || k('.')) && performance.now() > (V.turnT || 0)) V.fyaw += wrap(Math.PI - h - V.fyaw) * (1 - Math.exp(-dt * 1.6));
    F.sights = false;
    F.tend = false;
    return;
  }
  t.drive.x = f * s + r * c;
  t.drive.y = -f * c + r * s;
  t.drive.gait = k('shift') || (stick && stick.far) ? 'fast' : UI.sneak ? 'hidden' : 'careful';
  F.sights = !V.touch || !!(thumb && thumb.d);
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
  if (k === 'k') openKit();
  else if (k === 'escape' && UI.kit) openKit(false);
  else if (k === 'v' || k === 'escape') leaveField();
  else if (k === 'f') runNow();
  else if (k === 'q') fireTogether();
  else if (k === 'r') {
    const L = lead();
    for (const m of F.who ? [L] : F.men) if (m && up(m)) reload(m);
  } else if (k === 'b') lookFar();
  else if (k === 'x') {
    lookBack();
    fieldHud();
  } else if (k === 'z') {
    UI.sneak = !UI.sneak;
    fieldHud();
  } else if (k === 'c') {
    const o = Object.keys(RULES);
    setRule(o[(o.indexOf(F.rule) + 1) % o.length]);
  } else if (k === 'h') {
    F.stay = !F.stay;
    fieldHud();
  } else if (k === 'n') {
    aimHigh();
  } else if (k === 'l') {
    F.lamp = !F.lamp;
    fieldHud();
  } else if (k === 'e') {
    if (e && e.repeat) return false;
    const q = F.men.some(m => m.down) ? null : firstHand();
    if (q) fieldAct(q.do === 'loot' ? 'loot' : 'do:' + q.do);
    return false;
  } else if (k === 'g') fieldAct('do:charge');
  else if (k === 't') {
    if (!e || !e.repeat) fieldAct('blow');
  } else if (k === '0' || k === '`') bePerson(null);
  else if (k === 'tab') {
    const L = standing();
    if (L.length > 1) bePerson(L[(L.findIndex(m => m.id === F.who) + 1) % L.length].id);
  } else if (k >= '1' && k <= '6') {
    const m = F.men[k - 1];
    if (m) bePerson(m.id);
  } else if (k === 'm') return true;
  else return false;
  return true;
}
F.say = s => toast(esc(s), Math.max(5000, s.length * 70)); // longer lines stay longer
// Whoever is led on foot sees at once what a search turns up. The camp hears of it when they report
S.onFind = (t, e) => {
  if (UI.field !== t) return false;
  toast(esc(e.text), 8000);
  return true;
};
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
function aimHigh() {
  F.aimAt = F.aimAt === 'head' ? 'chest' : 'head';
  toast(F.aimAt === 'head' ? 'Aiming at the head. Hard to hit, and no plate covers it.' : 'Aiming at the chest.', 2200);
  fieldHud();
}
function fireTogether() {
  if (!volley()) toast('Nobody in sight to shoot at.', 2000);
  fieldHud();
}
addEventListener('keydown', e => {
  if (UI.field && !UI.room && e.key === 'Tab') {
    e.preventDefault();
    fieldKey('tab');
  }
});
function fieldDown(e) {
  // mouse: left shoots, right turns the view. Fingers: left half walks, right half aims and shoots
  V.touch = e.pointerType === 'touch';
  if (V.touch) {
    const c = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0, d: 0 };
    if (e.clientX < V.W * 0.45) stick = c;
    else thumb = c;
    ov.setPointerCapture(e.pointerId);
    return true;
  }
  V.mx = e.clientX;
  V.my = e.clientY;
  if (e.button === 0) {
    F.trigger = true;
    ov.setPointerCapture(e.pointerId);
    return true;
  }
  return false;
}
function fieldMove(e) {
  for (const c of [stick, thumb])
    if (c && c.id === e.pointerId) {
      const dx = e.clientX - c.x0,
        dy = e.clientY - c.y0,
        d = Math.hypot(dx, dy) || 1;
      if (c === stick) {
        c.x = d > 12 ? dx / d : 0;
        c.y = d > 12 ? dy / d : 0;
        c.far = d > 90;
      } else {
        const s = Math.sin(V.fyaw),
          k = Math.cos(V.fyaw),
          f = -dy / d,
          r = dx / d;
        c.d = d > 18 ? 1 : 0;
        c.x = f * s + r * k;
        c.y = -f * k + r * s;
        F.trigger = d > 48;
      }
      return true;
    }
  if (e.pointerType !== 'touch') {
    V.mx = e.clientX;
    V.my = e.clientY;
  }
  return !(e.buttons & 6);
}
function fieldUp(e) {
  if (stick && stick.id === e.pointerId) {
    stick = null;
    return true;
  }
  if (thumb && thumb.id === e.pointerId) {
    F.trigger = false;
    thumb = null;
    return true;
  }
  if (e.button === 0) {
    F.trigger = false;
    return true;
  }
  return false;
}
addEventListener('blur', () => {
  F.trigger = false;
});

// What E does: the closest thing, with the dead first when a body is closer than anything else
function firstHand() {
  const q = handsNear()[0],
    L = lead(),
    b = !F.ride && !F.hot() && lootNear().sort((x, y) => dist(x, L) - dist(y, L))[0];
  return b && (F.strip || !q || dist(b, L) < q.d + 2) ? { do: 'loot', x: b.x, y: b.y } : q;
}
// At the wheel the view is further off, to see what is coming
function seatView() {
  if (F.ride) V.fD = Math.max(V.fD, FIELD.dist * 1.7);
  else if (V.fD < FIELD.dist * 1.8) V.fD = FIELD.dist;
  V.seat = F.ride;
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
  if (!F.ride && !hot && t.bag.charge) a.push(['do:charge', `Place a charge (G), ${t.bag.charge} left`]);
  if (!F.ride && atCamp(t) && G.camp.gear.charge && hasRoom(t, 'charge')) a.push(['take', `Take an explosive charge, ${G.camp.gear.charge} here`]);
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
    bodies = F.ride ? 0 : lootNear().length;
  a.push(...handActs(t));
  if (F.ride) return [...a, ['drive', 'Drive it home']];
  if (tr) a.push(['drive', F.hot() ? 'Drive off' : 'Drive it home']);
  if (F.hot()) return a;
  if (bodies) a.push(['loot', F.strip ? 'Leave the bodies' : `Search ${bodies > 1 ? bodies + ' bodies' : 'the body'} (E)`]);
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
    if (!pl) a.push(['forage', 'Hunt and gather']);
    a.push(['hide', 'Lie low 3 hours'], ['cover', 'Cover our tracks']);
    if (t.obs.length) a.push(['report', 'Report to camp']);
    a.push(['return', 'Head home']);
  }
  return a;
}
function fieldAct(o) {
  const t = UI.field;
  let w = null;
  if (o.startsWith('do:') || o === 'blow' || o === 'take') {
    if (o === 'blow') {
      w = blow();
      if (!UI.field || !F.t) return;
    } else if (o === 'take') {
      G.camp.gear.charge--;
      t.bag.charge = (t.bag.charge || 0) + 1;
    } else {
      if (t.tasks.length && o !== 'do:out') {
        t.tasks = [];
        t.path = [];
        t.work = 0;
      }
      const was = F.ride;
      handsDo(o.slice(3));
      if (was !== F.ride) seatView();
    }
    if (w) toast(esc(w), 5000);
    fieldHud();
    return;
  }
  if (o === 'loot') {
    F.strip = !F.strip;
    if (!F.strip) stripDone();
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
          : /^friends/.test(o) ||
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
  else if (d.a === 'aim') aimHigh();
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
  if (houseAt(L)) return 'Indoors. Only someone in line with the door can see you';
  const b = brushAt(L.x, L.y),
    r = Math.max(10, Math.round(seenFrom() / 10) * 10);
  return `${b > 0.6 ? 'Thick brush' : b > 0.2 ? 'Some brush' : woodAt(L.x, L.y) > 0.5 ? 'Under trees, no brush' : 'No brush'}. A soldier could see you from about ${r} m`;
}
function fieldHud() {
  const t = UI.field;
  if (!t || !G.teams.includes(t)) return;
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
          : note > 0.05
            ? '<b class="k-warn">Someone has noticed something. Get out of sight.</b>'
            : seen.length
              ? `<b class="k-warn">${troops(seen.length)}, ${Math.round(nr / 5) * 5} m away. They have not seen you.</b>`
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
    return `<button data-who="${m.id}" class="fman ${F.who === m.id ? 'on' : ''} ${m.down ? 'down' : ''}"><b>${i + 1} ${esc(first(m.id))}</b><span>${WEAPONS[p.weapon].name}</span><span class="mono">${m.held ? 'carried' : m.down ? 'down' : m.carry ? 'carrying' : m.bleed ? 'bleeding' : m.rel > 0 ? 'reloading' : `${m.mag} / ${Math.max(0, p.ammo - m.mag)}`}${m.ar > 0 ? ', vest' : ''}</span><i style="width:${Math.max(0, m.hp)}%;background:${m.hp < 60 ? 'var(--bad)' : 'var(--good)'}"></i></button>`;
  };
  const h = [
    `<span>${st}</span>${F.hot() || !L ? '' : `<span class="dim small" id="fseen">${hiddenText(L)}</span>`}<span class="dim small">${t.radio ? (t.radio === 'frs' ? 'Walkie-talkie' : 'Ham handheld') : 'No radio'}${loadOf(t) ? `, carrying ${loadOf(t)} of ${capOf(t)}` : ''}${dressed(t) ? ', in uniform' : ''}</span>`,
    (F.men.length > 1 ? `<button data-who="" class="fman ${F.who ? '' : 'on'}"><b>0 Everyone</b><span>Whole team</span></button>` : '') +
      F.men.map(card).join(''),
    `<span class="grp">${Object.entries(RULES)
      .map(([i, r]) => `<button data-rule="${i}" class="${F.rule === i ? 'on' : ''}" title="${r.text}">${r.name}</button>`)
      .join(
        '',
      )}</span><button data-a="run" class="${F.flee ? 'on' : ''}" ${F.hot() ? '' : 'disabled'}>Break away (F)</button>${F.men.length > 1 ? `<button data-a="volley" class="${F.volley > F.s ? 'on' : ''}">Fire with me (Q)</button><button data-a="stay" class="${F.stay ? 'on' : ''}">${F.stay ? 'Holding here (H)' : 'Following (H)'}</button>` : ''}<button data-a="aim" class="${F.aimAt === 'head' ? 'on' : ''}">Aim: ${F.aimAt} (N)</button><button data-a="far" class="${recon() ? 'on' : ''}">${recon() ? 'View back (X)' : 'Look further (B)'}</button><button data-a="kit" class="${UI.kit ? 'on' : ''}">Kit (K)</button>${isNight() ? `<button data-a="lamp" class="${F.lamp ? 'on' : ''}">${F.lamp ? 'Light on (L)' : 'Light off (L)'}</button>` : ''}`,
    fieldActs(t)
      .map(x => `<button data-a="${x[0]}">${esc(x[1])}</button>`)
      .join('') + '<button data-a="map" style="margin-left:auto">Back to the map (V)</button>',
  ];
  const j = h.join('|');
  if (j !== hudKey) {
    hudKey = j;
    ['fstat', 'fmen', 'ford', 'facts'].forEach((id, i) => {
      if ($(id).innerHTML !== h[i]) $(id).innerHTML = h[i];
    });
  }
  const b = F.strip ? Math.max(0, ...F.bodies.filter(b => !b.empty).map(b => b.look || 0)) : F.deed ? F.deed.at : F.burn;
  $('fbar').hidden = !(b || (need && k.there));
  $('fbar').firstChild.style.width = b ? b * 100 + '%' : need ? clamp((t.work / need) * 100, 0, 100) + '%' : 0;
  // the odds, from the soldiers your people have seen
  const od = $('fodds'),
    tip = !odds
      ? ''
      : odds === 'good'
        ? F.hot()
          ? 'Finish it, take what they have, and go.'
          : 'Worth an ambush. Fire first.'
        : F.hot()
          ? 'Break away (F).'
          : F.rule !== 'ambush' && oddsNow('ambush') === 'good'
            ? 'Better from an ambush: lie still in cover.'
            : odds === 'even'
              ? 'Shoot and run, or let them pass.'
              : 'Let them pass.',
    o2 =
      (odds ? `<b class="${{ good: 'k-good', even: 'k-warn', bad: 'k-bad' }[odds]}">${ODDS.words[odds]}</b> <span>${tip}</span>` : '') +
      (late > 0 ? `<span class="k-warn">More soldiers in about ${Math.ceil(late / 10) * 10} s</span>` : '');
  od.hidden = !o2;
  if (od.innerHTML !== o2) od.innerHTML = o2;
}
function drawMini(t) {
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
  for (const m of F.men) if (m !== L) dot(m, '#3c79b5', 5);
  for (const f of F.foes) if (f.seen && !f.dead) dot(f, '#d3301f', 6);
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
let dogG = null;
function drawDog(t, dt) {
  const p = G.patrols.find(q => q.dog && !q.out && dist(q, t) < 1000);
  let at = null;
  if (p) {
    const f = F.foes.find(q => q.p === p.id && !q.dead && q.seen);
    if (f) at = { x: f.x, y: f.y, h: f.h || 0, v: f.v || 0 };
    else if (!p.fight && !F.foes.some(q => q.p === p.id) && seesFoe(t, p)) at = { x: p.x, y: p.y, h: p.path[0] ? headTo(p, p.path[0]) : 0, v: 0 };
  }
  if (!at) {
    if (dogG) dogG.visible = false;
    return;
  }
  if (!dogG) FG.add((dogG = realDog()));
  const x = at.x + Math.sin(at.h + 0.35) * 7,
    y = at.y + Math.cos(at.h + 0.35) * 7;
  dogG.visible = true;
  dogG.ph = (dogG.ph || 0) + at.v * dt * 0.9;
  dogG.position.set(x, hAt(x, y), y);
  dogG.rotation.y = at.h;
  dogG.scale.setScalar(FIELD.scale);
  dogG.legs.forEach((l, i) => (l.rotation.x = Math.sin(dogG.ph + (i % 3 ? Math.PI : 0)) * clamp(at.v / 13, 0, 1) * 0.6));
}
let peopleN = 0;
function putPerson(kind, weapon, m, dt, o = {}) {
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
  const lie = o.dead || m.down,
    low = m.low && !lie,
    // poses change over a moment, not from one frame to the next
    soft = (key, want, rate) => (m[key] = m[key] == null ? want : m[key] + (want - m[key]) * (1 - Math.exp(-dt * rate))),
    v = soft('sv', m.v || 0, 12),
    lo = soft('slo', low ? 1 : 0, 10);
  m.ph = (m.ph || 0) + v * dt * 0.55;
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
  g.top.rotation.x = soft('sb', low ? 0.3 : (m.v || 0) > FIELD.ours * 1.19 ? 0.2 : 0, 10) - (low ? 0 : 0.12 * (m.kick || 0));
  g.top.position.y = 7.6;
  const tw = m.ah != null && (m.v || 0) > 1 && !lie ? clamp(wrap(m.ah - m.h), -1.2, 1.2) : 0;
  g.top.rotation.y = soft('stw', tw, 12) - hip;
  g.rotation.set(lie ? -1.5 : 0, (m.h || 0) + hip, 0, 'YXZ');
  g.scale.set(k, k * 1, k);
  // up on the planks of a footbridge, or down in the water
  const lift = floorAt(m) || onPlanks(m.x, m.y) || (wetAt(m.x, m.y) ? -1.5 : 0);
  g.position.set(m.x, hAt(m.x, m.y) - 3.4 * k * lo + (lie ? 0.9 : Math.abs(S_) * sw * 0.4) + soft('sw', lift, 8), m.y);
  g.visible = true;
  m.mz = g.muz * k;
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
  for (const s of F.shots) if (s.first && F.s - s.t < 0.06) lampAt(s.x0, s.y0, 6, 60, 0, -1, nt ? 2 : 0.45, FLASH);
  if (nt) {
    const c = G.camp;
    if (L && dist(c, L) < 200) lampAt(c.x, c.y, 9, 95, 0, -1, 1.5 + Math.sin(F.s * 9) * 0.12, WARM);
    if (F.lamp) for (const m of F.men) if (m !== L && up(m) && lampN < 7) lampAt(m.x, m.y, 5, 95, m.ah ?? m.h, 0.9, 0.9, COOL);
    for (const p of squads())
      if (p.mode !== 'ambush')
        for (const f of F.foes) if (f.p === p.id && !f.dead && f.i % 2 === 0 && f.seen) lampAt(f.x, f.y, 5, 95, f.ah ?? f.h, 0.9, 1.1, [1.1, 1, 0.8]);
  }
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
  scene.fog.near = 260 + V.sD * 5;
  scene.fog.far = 900 + V.sD * 14;
  if (nt) {
    scene.background.set('#070b16');
    scene.fog.color.set('#070b16');
    scene.fog.near = 110 + V.sD;
    scene.fog.far = 330 + V.sD * 2;
  }
  // the view leans toward where you aim, and turns with the right mouse button
  // How far it leans comes from the pointer's place on the screen. The spot it points at jumps about on rough ground
  const reach = V.fD * FIELD.leadMax,
    k_ = (V.fD / V.H) * FIELD.lead,
    px = (V.mx - V.W / 2) * k_,
    py = ((V.my - V.H / 2) * k_) / Math.sin(V.fpitch),
    ys = Math.sin(V.fyaw),
    yc = Math.cos(V.fyaw),
    touch = V.touch && !(thumb && thumb.d) ? { x: 0, y: 0 } : thumb;
  let ax = touch ? touch.x * reach : px * yc - py * ys,
    ay = touch ? touch.y * reach : px * ys + py * yc;
  const lean = Math.min(1, reach / (Math.hypot(ax, ay) || 1)),
    whole = !F.who && F.men.length > 1,
    mean = whole ? standing().reduce((s, m, i, A) => ({ x: s.x + m.x / A.length, y: s.y + m.y / A.length }), { x: 0, y: 0 }) : L,
    // toward the middle of the group, but slowly, so that someone catching up or falling does not tug the view off the one in front
    drift = window.__still ? 1 : 1 - Math.exp(-rdt * 2),
    mid = { x: L.x + (V.wx = lerp(V.wx ?? 0, mean.x - L.x, drift)), y: L.y + (V.wy = lerp(V.wy ?? 0, mean.y - L.y, drift)) },
    off = Math.hypot(V.ox, V.oy) > 1,
    gx = clamp(mid.x + V.ox + (off ? 0 : ax * lean), 20, W - 20),
    gy = clamp(mid.y + V.oy + (off ? 0 : ay * lean), 20, W - 20),
    snap = window.__still || Math.hypot(gx - V.fx3, gy - V.fy3) > 520,
    // The place being followed moved during this frame too. Counting that keeps people still on the screen when frames take uneven time
    chase = (x, from, to, rate) => {
      const u = rdt > 1e-4 ? (to - from) / (rdt * rate) : 0;
      return to - u + (x - from + u) * Math.exp(-rdt * rate);
    },
    e = snap ? 1 : 1 - Math.exp(-rdt * 12);
  if (Math.hypot(gx - V.fx3, gy - V.fy3) > 520) {
    V.fx3 = gx;
    V.fy3 = gy;
  } else {
    V.fx3 = chase(V.fx3, V.gx ?? gx, gx, 7);
    V.fy3 = chase(V.fy3, V.gy ?? gy, gy, 7);
  }
  V.gx = gx;
  V.gy = gy;
  V.sD += (V.fD - V.sD) * e;
  V.sP += (V.fpitch - V.sP) * e;
  // it rides at the height of the person, not of the ground out ahead, so they stay still on the screen while they walk over rises
  const gh = (off ? hAt(V.fx3, V.fy3) : hAt(mid.x, mid.y)) + 3,
    h = (V.sH = snap || V.gh == null ? gh : chase(V.sH, V.gh, gh, 12)),
    D = V.sD,
    cp = Math.cos(V.sP),
    cx = V.fx3 - D * cp * Math.sin(V.fyaw),
    cz = V.fy3 + D * cp * Math.cos(V.fyaw),
    cy = Math.max(h + D * Math.sin(V.sP), hAt(clamp(cx, 0, W), clamp(cz, 0, W)) + 28);
  V.gh = gh;
  cam3.fov = FIELD.fov;
  cam3.near = 4;
  cam3.setViewOffset(V.W, V.H, 0, V.H * 0.085, V.W, V.H);
  cam3.position.set(cx, cy, cz);
  cam3.lookAt(V.fx3, h, V.fy3);
  cam3.updateProjectionMatrix();
  cam3.updateMatrixWorld();
  const sr = clamp(D * 1.2, 115, 330),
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
    at = new THREE.Vector3(V.fx3, h, V.fy3);
  for (const s of [S1, S2]) {
    const q = at.dot(s);
    at.addScaledVector(s, Math.round(q / dot) * dot - q);
  }
  sun.target.position.copy(at);
  sun.position.copy(at).addScaledVector(sunDir, 500);
  sun.target.updateMatrixWorld();
  sun.castShadow = true;
  lamps(L, nt);
  const shells = OPEN.map(q => q.shell).filter(Boolean),
    room = houseAt(L);
  for (const b of SOLIDS.concat(shells)) {
    if (!Object.values(truckPool).some(q => q.wall === b)) b.o.visible = window.__still || now - (b.hidT ?? -1e9) > 400;
    if (room && b === room.shell) b.o.visible = false;
    if (dist(b, L) > 200 || b === room?.shell || (b.tr && b.tr === F.ride?.id)) continue;
    const dx = cx - L.x,
      dz = cz - L.y,
      d = Math.hypot(dx, dz),
      hit = wallHit(L.x, L.y, dx / d, dz / d, d, b);
    if (hit < d && (hit * (cy - hAt(L.x, L.y))) / d < b.h) {
      b.o.visible = false;
      b.hidT = now;
    }
  } // a building between you and the camera is left out, and comes back once it has been clear a moment
  peopleN = 0;
  for (const b of F.bodies)
    putPerson(b.kind, b.empty && b.kit && !b.kit[b.w] ? 'none' : b.w, b, 0, { dead: true, role: b.role, vest: b.vest && !(b.empty && b.kit && !b.kit.vest) });
  if (!F.ride)
    for (const m of F.men) {
      const p = P(m.id);
      putPerson(p.skill, p.weapon, m, dt, { vest: m.ar > 0, uni: dressed(t), ruck: p.ruck });
    }
  for (const c of F.caught) putPerson(TROOPS[c.army || 'coalition'].look, 'none', c, dt, { vest: !c.done, role: c.role });
  drawHands(room, dt);
  for (const f of F.foes)
    if (!f.dead && (f.seen || F.s - (f.seenT ?? -9) < 0.6))
      // a trunk that hides them for an instant does not make them blink
      putPerson(TROOPS[squadOf(f)?.army || 'coalition'].look, FOE_GUNS[f.gun].tripod && !f.set ? 'none' : f.gun, f, dt, { vest: true, role: f.role });
  for (const p of G.patrols)
    if (!p.fight && !F.foes.some(f => f.p === p.id) && seesFoe(t, p) && standing().length) {
      const R_ = rolesOf(p),
        A = farOff(p, dt);
      for (let i = 0; i < Math.min(8, p.n); i++)
        putPerson(TROOPS[p.army || 'coalition'].look, R_[i] === 'heavy' ? 'none' : roleGun(R_[i], p.army), A[i], dt, { vest: true, role: R_[i] });
    }
  drawDog(t, dt);
  for (const p of PLACES) if (p.kind === 'town' && dist(p, L) < 520 && !nt) for (const m of townsfolk(p)) putPerson('volunteer', 'none', m, 0);
  for (const q of G.teams) {
    if (q === t) continue;
    const idle = isIdle(q),
      a = G.teams.indexOf(q) * 1.05 + 0.4,
      tent_ = q.people.includes(G.camp.operator) && idle,
      x = idle ? G.camp.x + (tent_ ? 24 : Math.cos(a) * 20) : q.x,
      y = idle ? G.camp.y + (tent_ ? -8 : Math.sin(a) * 20) : q.y;
    if (Math.hypot(x - L.x, y - L.y) > 260) continue;
    q.people.forEach((i, n) => {
      const s = slot(n, 0),
        p = P(i);
      putPerson(p.skill, p.weapon, { x: x + s.x, y: y + s.y, h: headTo({ x, y }, G.camp), v: 0, low: q.hide > G.t }, 0, { vest: p.armor > 0, ruck: p.ruck });
    });
  }
  for (let i = peopleN; i < people.length; i++) people[i].g.visible = false;
  litterStep();
  renderScene(cam3, L);
  drawMini(t);
  fieldMarks(octx, t, L, nt, whole);
}
// How shots look. speed and streak in metres, flash in seconds. Who is hit is settled at once in fight.js: this is only the picture
const SHOT = { speed: 650, streak: 16, flash: 0.05 };
function muzzleFlash(c, p, q, s) {
  // a ragged star, longest the way the round went, and different each time
  if (!p.ok || !q.ok) return;
  const a = Math.atan2(q.y - p.y, q.x - p.x),
    size = (V.H / V.sD) * 1.5,
    r = mulberry((s.t * 1e4) | 0);
  c.save();
  c.translate(p.x, p.y);
  c.rotate(a);
  c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(0, 0, 0, 0, 0, size * 1.6);
  g.addColorStop(0, 'rgba(255,210,130,.75)');
  g.addColorStop(1, 'rgba(255,150,60,0)');
  c.fillStyle = g;
  c.fillRect(-size * 2, -size * 2, size * 4, size * 4);
  c.fillStyle = 'rgba(255,240,200,.95)';
  c.beginPath();
  for (let i = 0; i < 14; i++) {
    const b = (i / 14) * 6.2832,
      far = i % 2 ? 0.22 : (0.45 + r() * 0.5) * (i ? (Math.cos(b) > 0.5 ? 1.2 : 0.7) : 2.1);
    c.lineTo(Math.cos(b) * size * far, Math.sin(b) * size * far);
  }
  c.fill();
  c.restore();
}
// Empty cases and blood stay on the ground until you leave: two shapes, each drawn once however many there are
const LITTER = { most: 240, brass: null, blood: null, put: null };
function litterStep() {
  if (!LITTER.brass) {
    const make = (geo, mat) => {
      const m = new THREE.InstancedMesh(geo, mat, LITTER.most);
      m.frustumCulled = false;
      m.receiveShadow = true;
      m.list = [];
      FG.add(m);
      return m;
    };
    LITTER.brass = make(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6), lit(new THREE.MeshLambertMaterial({ color: '#c79a45' }), 'brass'));
    LITTER.blood = make(
      new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2),
      lit(new THREE.MeshLambertMaterial({ color: '#3a0a08', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 'blood'),
    );
    LITTER.put = new THREE.Object3D();
  }
  const { brass, blood, put: o } = LITTER;
  const add = (m, q) => {
      m.fresh = true;
      if (m.list.length >= LITTER.most) m.list.shift();
      m.list.push(q);
    },
    spot = (x, y, r) => add(blood, { x, y, r, a: Math.random() * 6.28, w: 0.6 + Math.random() * 0.8 });
  for (const s of F.shots) {
    const far = Math.hypot(s.x1 - s.x0, s.y1 - s.y0) || 1,
      dx = (s.x1 - s.x0) / far,
      dy = (s.y1 - s.y0) / far;
    if (s.first && !s.cased) {
      // out to the right of the gun
      s.cased = true;
      const out = 1 + Math.random() * 3.5,
        x = s.x0 - dx * 2.4,
        y = s.y0 - dy * 2.4;
      add(brass, { x, y, x1: x - dy * out + (Math.random() - 0.5) * 3, y1: y + dx * out + (Math.random() - 0.5) * 3, t: s.t, a: Math.random() * 6.28 });
    }
    if (s.blood && !s.bled && F.s - s.t > far / SHOT.speed) {
      s.bled = true;
      for (let i = 0; i < 3; i++)
        spot(s.x1 + dx * (0.5 + i * 1.1) + (Math.random() - 0.5) * 1.6, s.y1 + dy * (0.5 + i * 1.1) + (Math.random() - 0.5) * 1.6, 0.16 + Math.random() * 0.3);
    }
  }
  for (const b of F.bodies)
    if (!b.pool) {
      b.pool = true;
      spot(b.x - Math.sin(b.h || 0) * 3.4, b.y - Math.cos(b.h || 0) * 3.4, 1.1);
    }
  if (brass.fresh || brass.fly) {
    brass.fly = brass.fresh = false;
    brass.list.forEach((q, i) => {
      const k = clamp((F.s - q.t) / 0.4, 0, 1);
      if (k < 1) brass.fly = true;
      const x = lerp(q.x, q.x1, k),
        y = lerp(q.y, q.y1, k);
      o.position.set(x, hAt(x, y) + 0.12 + 4 * (1 - k * k), y);
      o.rotation.set(Math.PI / 2, 0, q.a + (1 - k) * 14);
      o.scale.setScalar(1);
      o.updateMatrix();
      brass.setMatrixAt(i, o.matrix);
    });
    brass.instanceMatrix.needsUpdate = true;
  }
  if (blood.fresh) {
    blood.fresh = false;
    blood.list.forEach((q, i) => {
      o.position.set(q.x, hAt(q.x, q.y) + 0.12, q.y);
      o.rotation.set(Math.atan((hAt(q.x, q.y + 2) - hAt(q.x, q.y - 2)) / 4), 0, Math.atan((hAt(q.x + 2, q.y) - hAt(q.x - 2, q.y)) / 4), 'YXZ');
      o.scale.set(q.r * q.w, 1, q.r / q.w);
      o.updateMatrix();
      blood.setMatrixAt(i, o.matrix);
    });
    blood.instanceMatrix.needsUpdate = true;
  }
  brass.count = brass.list.length;
  blood.count = blood.list.length;
}
function fieldMarks(c, t, L, nt, whole) {
  c.clearRect(0, 0, V.W, V.H);
  c.textAlign = 'center';
  c.lineCap = 'round';
  const now = F.s,
    at = (x, y, u) => proj(x, y, u);
  for (const s of F.shots) {
    const a = now - s.t;
    // the round is a short streak that flies from the muzzle to where it hits, and the dust or blood waits for it
    const far = Math.hypot(s.x1 - s.x0, s.y1 - s.y0) || 1,
      h0 = hAt(s.x0, s.y0) + 4.4,
      h1 = hAt(s.x1, s.y1) + 3.5,
      along = d => {
        const k = clamp(d / far, 0, 1),
          v = V.v.set(lerp(s.x0, s.x1, k), lerp(h0, h1, k), lerp(s.y0, s.y1, k)).project(cam3);
        return { x: ((v.x + 1) / 2) * V.W, y: ((1 - v.y) / 2) * V.H, ok: v.z < 1 && v.z > -1 };
      },
      tip = a * SHOT.speed;
    if (tip - SHOT.streak < far) {
      const p = along(tip - SHOT.streak),
        q = along(tip);
      if (p.ok && q.ok) {
        const g = c.createLinearGradient(p.x, p.y, q.x, q.y);
        g.addColorStop(0, s.foe ? 'rgba(255,150,100,0)' : 'rgba(255,236,190,0)');
        g.addColorStop(1, s.foe ? 'rgba(255,190,150,.95)' : 'rgba(255,248,224,1)');
        c.strokeStyle = g;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(q.x, q.y);
        c.stroke();
      }
    }
    if (a < SHOT.flash && s.first) muzzleFlash(c, along(0), along(Math.min(far, 3)), s);
    const late = a - far / SHOT.speed;
    if (late >= 0 && late < 0.35) {
      const q = at(s.x1, s.y1, 2),
        k = late / 0.35;
      c.fillStyle = s.hit ? `rgba(200,70,50,${0.7 - k * 0.7})` : `rgba(205,190,160,${0.6 - k * 0.6})`;
      c.beginPath();
      c.arc(q.x, q.y, 3 + k * 9, 0, 7);
      c.fill();
    }
  }
  for (const p of [...PLACES, { ...G.camp, name: 'Camp' }]) {
    const m = dist(p, L);
    if (m > 70 && m < 1300) {
      const q = at(p.x, p.y, 24);
      if (q.ok && q.x > 0 && q.x < V.W && q.y > 60 && q.y < V.H - 150) halo(c, `${p.name}, ${Math.round(m / 10) * 10} m`, q.x, q.y, '#f4f6ee', 13);
      else if (m < 700) edge(c, p, L, p.name + ', ' + Math.round(m / 10) * 10 + ' m', '#f4f6ee', 12);
    }
  }
  const ring = (m, col, w, r) => {
    const q = at(m.x, m.y, 0.5),
      k = (V.H / V.sD) * 0.72;
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.ellipse(q.x, q.y, r * k, r * k * Math.sin(V.sP), 0, 0, 7);
    c.stroke();
    return q;
  };
  if (!F.ride)
    F.men.forEach((m, i) => {
      const mine = whole || m === L;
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
      const q = ring(m, mine ? 'rgba(255,122,61,.95)' : 'rgba(255,255,255,.45)', mine ? 2 : 1.2, 3);
      if (F.men.length > 1) halo(c, first(m.id), q.x, q.y + 26, mine ? '#ffc7a6' : '#eef2ea', 11.5);
      if (now - (m.hurtT ?? -9) < 1.2) {
        c.fillStyle = '#0b110f';
        c.fillRect(q.x - 18, q.y - 46, 36, 5);
        c.fillStyle = m.hp < 60 ? '#ff8b7d' : '#a5dd9a';
        c.fillRect(q.x - 18, q.y - 46, (36 * m.hp) / 100, 5);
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
        // the one aimed at has corners and a label of their own
        c.strokeStyle = p.fight ? '#ff5b47' : '#ffd27a';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(q.x - 5, q.y - 11);
        c.lineTo(q.x, q.y - 5);
        c.lineTo(q.x + 5, q.y - 11);
        c.stroke();
      }
      if (f !== F.on && ROLES[f.role].mark && dist(f, L) < 260) halo(c, ROLES[f.role].mark, q.x, q.y - 26, '#ffe48a', 11.5);
      if (F.volley > now && F.mark === f) ring(f, '#ff5b47', 2, 3.4);
      if (now - (f.hurtT ?? -9) < 1) {
        c.fillStyle = '#0b110f';
        c.fillRect(q.x - 14, q.y - 20, 28, 4);
        c.fillStyle = '#ff5b47';
        c.fillRect(q.x - 14, q.y - 20, 28 * clamp(f.hp / 100, 0, 1), 4);
      }
    }
    const f0 = A.slice().sort((a, b) => dist(a, L) - dist(b, L))[0];
    if (off === A.length) edge(c, f0, L, `${troops(A.length)}, ${Math.round(dist(f0, L) / 5) * 5} m`, p.fight ? '#ff8b7d' : '#ffd27a', 13);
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
  {
    const q = at(L.x, L.y, 4);
    if (q.x < 0 || q.x > V.W || q.y < 40 || q.y > V.H - 20) edge(c, L, { x: V.fx3, y: V.fy3 }, first(L.id), '#ff9a68', 13);
  }
  for (const p of G.patrols)
    if (!p.fight && !F.foes.some(f => f.p === p.id) && seesFoe(t, p)) {
      const q = at(p.x, p.y, 12);
      if (q.x > 0 && q.x < V.W && q.y > 50 && q.y < V.H) halo(c, `${troops(p.n)}, ${Math.round(dist(p, L) / 10) * 10} m`, q.x, q.y - 14, '#ffd27a', 13);
      else edge(c, p, { x: V.fx3, y: V.fy3 }, `${troops(p.n)}, ${Math.round(dist(p, L) / 10) * 10} m`, '#ffd27a', 13);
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
    if (p.known && p !== F.ride && dist(p, L) < 600) {
      const q = at(p.x, p.y, 14);
      if (q.ok && q.x > 0 && q.x < V.W && q.y > 50 && q.y < V.H)
        halo(c, `${sentence(rideName(p))}${p.dead ? ', wrecked' : ''}, ${Math.round(dist(p, L) / 5) * 5} m`, q.x, q.y, '#bfe8b4', 13);
    }
  handMarks(c, L, at);
  // how much is left in the gun, beside the one who fires, for a moment after each shot
  if (F.who && up(L) && L.shotT > now - 1.6 && !L.rel) {
    const q = at(L.x, L.y, 1),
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
  // sights: a cross that opens as aim gets worse
  const armed = !UI.room && !F.ride && !(stick && !thumb) && P(L.id).weapon !== 'none';
  ov.style.cursor = armed ? 'none' : ''; // one cross, not the computer's as well
  if (!armed) return;
  const g = GUNS[P(L.id).weapon],
    a = V.touch ? at(F.aim.x, F.aim.y, 4) : { x: V.mx, y: V.my }, // under the pointer itself, so that it never trails or shakes
    on = F.on && !F.on.dead ? F.on : null,
    far = dist(L, on || F.aim),
    over = far > g.range * 1.1,
    line = lineOfFire(L, on ? headTo(L, on) : (L.ah ?? 0)),
    // a tree a step short of someone still counts as in the way. Beyond the spot aimed at, nothing is
    block = line.what && line.d < far - 1 ? line.what : null,
    other = line.q && line.q !== on && (!on || line.d < far) ? line.q : null, // someone else who would be hit first, or behind the spot aimed at
    m = at(L.x + Math.sin(L.ah || 0) * (L.mz || 4), L.y + Math.cos(L.ah || 0) * (L.mz || 4), 4.4),
    hit = now - F.hitT < 0.18,
    RED = '#ff5b47',
    AMBER = '#ffd27a',
    GREY = '#b4bdb6';
  const corners = (f, col, w) => {
    const b = bodyBox(f),
      k = Math.min(b.w, b.h) * 0.6;
    c.strokeStyle = 'rgba(8,12,10,.75)';
    c.lineWidth = w + 2.5;
    for (let i = 0; i < 2; i++) {
      c.beginPath();
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        c.moveTo(b.x + x * b.w, b.y + y * (b.h - k));
        c.lineTo(b.x + x * b.w, b.y + y * b.h);
        c.lineTo(b.x + x * (b.w - k), b.y + y * b.h);
      }
      c.stroke();
      c.strokeStyle = col;
      c.lineWidth = w;
    }
    return b;
  };
  let under = a.y + 30;
  if (on) {
    // the one you will shoot at: corners round them, a dot on the part aimed at, who they are and whether the shot is clear
    const col = over ? GREY : block || other ? AMBER : RED,
      b = corners(on, col, 2.5),
      dot = b[F.aimAt] || b.chest,
      drop = -pathAt(g.ammo, far) * 39.37,
      left = joules(g.ammo, flown(g.ammo, far).v) / joules(g.ammo, flown(g.ammo, 0).v),
      top = b.y - b.h - 24 > 66 ? b.y - b.h - 24 : b.y + b.h + 18, // below them when the bar at the top would cover it
      who = far < 260 && ROLES[on.role] ? ROLES[on.role].name : 'soldier';
    c.fillStyle = col;
    c.beginPath();
    c.arc(dot.x, dot.y, 3.5, 0, 7);
    c.fill();
    c.strokeStyle = 'rgba(8,12,10,.8)';
    c.lineWidth = 1.2;
    c.stroke();
    halo(c, `${who[0].toUpperCase() + who.slice(1)}, ${Math.round(far / 5) * 5} m, ${F.aimAt}`, b.x, top, '#ffffff', 13);
    halo(
      c,
      over
        ? 'A long shot for this gun'
        : other
          ? 'Someone else is in the way'
          : block
            ? block + ' is in the way'
            : drop >= 6 || left < 0.5
              ? `Clear shot, but the round drops ${Math.max(0, Math.round(drop))} in and keeps ${Math.round(left * 100)}% of its force`
              : 'Clear shot',
      b.x,
      top + 15,
      col === RED ? '#ffb3a8' : col,
      12,
    );
    under = Math.max(b.y + b.h + 18, top > b.y ? top + 32 : 0);
  }
  if (other) corners(other, on ? RED : AMBER, 1.5);
  if (block && !over) {
    // where the round would really stop
    const s = at(L.x + Math.sin(L.ah || 0) * line.d, L.y + Math.cos(L.ah || 0) * line.d, 4.4);
    for (const [col, w] of [
      ['rgba(8,12,10,.8)', 5],
      [AMBER, 2.5],
    ]) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(s.x - 6, s.y - 6);
      c.lineTo(s.x + 6, s.y + 6);
      c.moveTo(s.x + 6, s.y - 6);
      c.lineTo(s.x - 6, s.y + 6);
      c.stroke();
    }
    if (!on) halo(c, block + ' is in the way', s.x, s.y - 14, AMBER, 12);
  }
  // the cross opens as aim gets worse. On someone it closes to a point, because the corners say the rest
  const px = Math.hypot(a.x - m.x, a.y - m.y) * g.spread * (L.v > 3 ? 2.2 : 0.8) + 5 + (L.kick || 0) * 7,
    arm = on ? 5 : 9;
  for (const [col, w] of [
    ['rgba(8,12,10,.7)', 4],
    [hit ? RED : over || block ? GREY : '#ffffff', 2],
  ]) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    for (const [x, y] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      c.moveTo(a.x + x * px, a.y + y * px);
      c.lineTo(a.x + x * (px + arm), a.y + y * (px + arm));
    }
    c.stroke();
  }
  if (!on) under = a.y + px + 26;
  if (L.rel > 0) halo(c, 'reloading', a.x, under, AMBER, 12);
  else if (F.word && F.s - F.word.t < 1.6) {
    const r = F.word.r,
      dead = r.fatal || F.word.q.dead;
    halo(
      c,
      r.stopped ? (r.broke ? 'armor broken' : 'armor stopped it') : `${WOUND[r.zone].name}${dead ? ', down' : r.bleed ? ', bleeding' : ''}`,
      a.x,
      under,
      r.stopped ? AMBER : '#ff8b7d',
      13,
    );
  } else if (!L.mag) halo(c, P(L.id).ammo ? 'press R to reload' : 'out of ammunition', a.x, under, '#ff8b7d', 12);
  else if (over && !on) halo(c, 'out of range', a.x, under, GREY, 11.5);
}
function edge(c, p, L, text, col, size) {
  const a = Math.atan2(p.x - L.x, -(p.y - L.y)) - V.fyaw,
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
F.sound = (w, d) => {
  // a crack, a thump and a tail, quieter with distance
  if (!UI.sound || !AC) return;
  const n = AC.currentTime,
    v =
      clamp(1 - d / 380, 0.08, 1) *
      ({ pistol: 0.28, ak: 0.3, ar15: 0.3, m4: 0.3, rpk: 0.35, pkm: 0.4, m249: 0.35, m110: 0.5, dshk: 0.8, m2: 0.8, svd: 0.5, rifle: 0.5, shotgun: 0.55 }[w] ||
        0.3),
    len = ['rifle', 'svd', 'm110', 'dshk', 'm2', 'shotgun'].includes(w) ? 0.5 : 0.22;
  const b = (F.nb =
    F.nb ||
    (() => {
      const q = AC.createBuffer(1, AC.sampleRate * 0.6, AC.sampleRate),
        a = q.getChannelData(0);
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
      return q;
    })());
  const s = AC.createBufferSource(),
    f = AC.createBiquadFilter(),
    g = AC.createGain();
  s.buffer = b;
  f.type = 'lowpass';
  f.frequency.setValueAtTime(clamp(7000 - d * 18, 900, 7000), n);
  f.frequency.exponentialRampToValueAtTime(320, n + len);
  g.gain.setValueAtTime(v, n);
  g.gain.exponentialRampToValueAtTime(0.001, n + len);
  s.connect(f);
  f.connect(g);
  g.connect(AC.destination);
  s.start(n, Math.random() * 0.05, len + 0.02);
};
