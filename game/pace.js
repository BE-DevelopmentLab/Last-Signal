// How you reach your people when things go wrong: the PACE plan. Primary is the radio, alternate a runner, contingency to wait,
// emergency the cell phone. Nothing here touches the screen. The numbers are in PACE in data.js
function fitPace(g) {
  g.trips = g.trips || []; // written reports, see reports.js
  g.held = g.held || []; // orders waiting at camp until somebody can be reached
  g.en.phones = g.en.phones || []; // calls the enemy has placed, and who is on the way there
}
const heldFor = t => G.held.find(h => t.people.includes(h.who)),
  runnerTo = t => G.teams.find(r => r.tasks.some(k => k.kind === 'deliver' && k.to === t.id)),
  onLine = t => (t.line || 0) > G.t;
// walking home and brushing out their own tracks
const sweeping = t => !t.hunt && !t.truck && !!(t.tasks[0] && t.tasks[0].sweep);
function dropHeld(t) {
  G.held = G.held.filter(h => !t.people.includes(h.who));
}
function holdOrder(t, ks, queue) {
  const old = heldFor(t),
    add = ks.map(k => ({ ...k }));
  if (old && queue) old.tasks.push(...add);
  else {
    dropHeld(t);
    G.held.push({ who: leads(t)[0].id, tasks: add, queue: !!queue, t: G.t });
  }
}
// Gives an order by the first step of the plan that works. by: 'face', 'radio', 'phone' (while the line is open), 'runner' or 'wait'.
// It makes a phone call only when told to, with how: 'phone'. say: what to tell the player when it did not go by voice or radio
function paceOrder(t, task, o = {}) {
  if (G.over) return { ok: false };
  const ks = [].concat(task),
    face = atCamp(t),
    radio = !face && !!teamPath(t);
  if (o.how === 'phone' && !face && !onLine(t)) {
    dropHeld(t); // this order takes its place
    const c = phoneCall(t);
    if (!c.ok) return c;
  }
  const r = o.how === 'runner' ? { ok: false } : order(t, ks, { queue: o.queue });
  if (r.ok) {
    dropHeld(t);
    return { ok: true, by: face ? 'face' : radio ? 'radio' : 'phone' };
  }
  // an empty tent is something to put right, not a reason to send someone out
  if (o.how !== 'runner' && !manned() && campPeople().length) return { ...r, phone: !canPhone(t) };
  const on = runnerTo(t);
  if (!on) {
    const q = sendRunner(t, ks, o);
    if (q.ok) {
      dropHeld(t);
      return { ok: true, by: 'runner', who: q.who, say: `No radio contact with ${t.id}, so ${q.who} is running the order to them.` };
    }
  }
  holdOrder(t, ks, o.queue);
  return {
    ok: true,
    by: 'wait',
    say: `No radio contact with ${t.id}, and ${on ? 'a runner is already on the way' : 'nobody at camp is free to go'}. The order waits until they can be reached.`,
  };
}
// Where a runner should look: the last place they were told to be, because that is where the plan has them wait
function lookFor(t) {
  const k = (t.plan || []).filter(q => q.x && !['return', 'hide', 'halt'].includes(q.kind)).pop();
  return k || t.rep;
}
// What the camp can use for them now, from what your people know. sure: whether the radio should reach them (the screen works that out)
function paceNow(t, sure) {
  if (atCamp(t)) return 'face';
  if (onLine(t)) return 'phone';
  if (sure) return 'radio';
  if (runnerTo(t)) return 'running';
  return freeRunner() ? 'runner' : 'wait';
}
// ---------- The cell phone ----------
function canPhone(t) {
  return atCamp(t) ? 'They are at camp.' : !leads(t).length ? 'They have no phone.' : campPeople().length ? null : 'Nobody is at camp to make the call.';
}
// They tell you everything they know, take any order that was waiting, and stay on the line for a few minutes. The enemy sees where they are
function phoneCall(t) {
  const no = canPhone(t);
  if (no) return { ok: false, why: no };
  const h = heldFor(t);
  log('warn', `Called ${t.id} by cell phone. The enemy can see where that phone is, and soldiers will go there.`, t);
  t.line = G.t + PACE.phone.line;
  if (t.obs.length) deliver(t);
  heard(t, 'On the phone');
  if (h) {
    dropHeld(t);
    order(t, h.tasks, { queue: h.queue });
  }
  heat(t, PACE.phone.heat);
  bheat(t, PACE.phone.heat);
  alertUp(PACE.phone.alert);
  const who = leads(t)[0].id;
  G.en.phones = G.en.phones.filter(c => c.who !== who); // only the last place a phone was used matters
  G.en.phones.push({ id: G.nextId++, who, x: t.x, y: t.y, by: G.t + PACE.phone.within, pid: null });
  truth(`The enemy placed ${t.id}'s phone near ${locName(t)}.`);
  return { ok: true, had: !!h };
}
// Minutes a patrol needs along a path
function walkMins(p, path, sp) {
  let m = 0,
    a = p;
  for (const q of path) {
    m += dist(a, q) / (sp * Math.max(0.05, speedAt(a, q)));
    a = q;
  }
  return m;
}
// Sends whoever can be there first, timed to arrive before the two hours are up
function phoneStep() {
  const L = G.en.phones;
  for (const c of L.slice()) {
    const p = G.patrols.find(q => q.id === c.pid);
    if (p && ((p.order && p.order.phone === c.id) || (p.mode === 'tosearch' && p.goal.phone === c.id))) continue;
    if ((p && p.goal && p.goal.phone === c.id && p.mode === 'search') || G.t > c.by + PACE.phone.giveUp) {
      L.splice(L.indexOf(c), 1);
      continue;
    }
    // everyone else drops what they are doing, except a chase, a raid or a call already being answered
    const best = G.patrols
      .filter(q => !q.out && !q.fight && !isBusy(q) && !L.some(d => d !== c && d.pid === q.id))
      .map(q => ({ q, m: walkMins(q, findPath(q, c, 'foe'), TUNE.walk * 1.05) }))
      .sort((a, b) => a.m - b.m)[0];
    if (!best) continue;
    const left = Math.max(10, c.by - G.t - 10), // a little in hand
      wait = Math.max(0, left - best.m);
    c.pid = best.q.id;
    best.q.readKey = null;
    best.q.order = {
      x: c.x,
      y: c.y,
      r: PACE.phone.r,
      mode: 'search',
      phone: c.id,
      rush: clamp(best.m / left, 1, PACE.phone.rush),
      t: G.t + Math.min(wait, rr(...PACE.phone.leave)),
    };
    enemyTalk(best.q.id + ' PATROL ' + ORDER.search + inWords(c), c, best.q.id);
    truth(`${best.q.id} patrol was sent to where the phone was used.`);
  }
}
// ---------- Every five minutes ----------
function paceStep() {
  phoneStep();
  for (const h of G.held.slice()) {
    const t = G.teams.find(q => q.people.includes(h.who));
    if (!t || atCamp(t)) {
      G.held = G.held.filter(q => q !== h);
      if (t) log('info', `${t.id} is home. The order that was waiting was not sent.`, G.camp);
    } else if (teamPath(t) && order(t, h.tasks, { queue: h.queue }).ok) {
      G.held = G.held.filter(q => q !== h);
      log('good', `The radio reached ${t.id}, and the order that was waiting has gone out.`);
    }
  }
  for (const t of G.teams) {
    // a runner who crosses paths with them need not go on
    const k = t.tasks[0];
    if (k && k.kind === 'deliver' && !k.there) {
      const u = teamOf(k.to);
      if (u && dist(u, t) < PACE.meet) {
        k.there = true;
        t.path = [];
      }
    }
    // cut off with nothing left to do, they lie up for two hours, then brush out their tracks and come home carefully (Brad)
    const idle = !atCamp(t) && !t.tasks.length && !t.hunt && !t.drive && !t.station && !t.relay;
    if (!idle || teamPath(t)) {
      t.cut = 0;
      continue;
    }
    if (!t.cut) t.cut = G.t;
    if (G.t - t.cut < PACE.wait) t.hide = Math.max(t.hide, G.t + 6);
    else {
      t.cut = t.hide = t.work = 0;
      // auto: they chose this themselves, so any order replaces it
      const home = { kind: 'return', how: t.truck ? 'careful' : 'hidden', auto: true, sweep: !t.truck };
      t.tasks = t.truck ? [home] : [{ kind: 'cover', x: t.x, y: t.y, how: 'hidden', auto: true, there: true }, home];
      observe(t, { kind: 'fact', x: t.x, y: t.y, say: 'COMING HOME FROM', text: 'Nobody could reach us for two hours, so we started for home.' });
    }
  }
}
// ---------- What the order bar in ui.js shows ----------
// One line on how they can be reached now, and the phone. sure: whether the radio should reach them, as far as you can tell
function paceBar(t, sure) {
  if (atCamp(t)) return '';
  const h = heldFor(t),
    by = paceNow(t, sure),
    words = {
      radio: '<span class="k-good">Radio reaches them.</span>',
      phone: '<span class="k-good">On the phone. Give the order now.</span>',
      running: '<span class="k-warn">No radio contact. A runner is on the way.</span>',
      runner: '<span class="k-warn">No radio contact. An order would go by runner.</span>',
      wait: `<span class="k-warn">No radio contact, and nobody to send. ${h ? 'Your order waits' : 'An order would wait'} until they can be reached.</span>`,
    },
    call =
      by === 'radio' || by === 'phone' || canPhone(t)
        ? ''
        : ' <button data-pace="phone" title="For emergencies. Soldiers will be where that phone is within two hours, and search around it">Call by cell phone</button>';
  return words[by] + (h && by !== 'wait' ? ' <span class="dim">An order is waiting.</span>' : '') + call;
}
// A click in that bar. Returns what to tell the player
function paceAct(t, what) {
  if (what !== 'phone') return '';
  const r = phoneCall(t);
  if (!r.ok) return r.why;
  return r.had
    ? 'They have the order that was waiting. Get them away from there.'
    : 'They are on the line for a few minutes. Give them an order that takes them away from there.';
}
