// People the enemy has taken: where they are held, getting them back, and what happens after 48 hours. Numbers are in RESCUE in data.js.
// Nothing here draws. True: p.cap on the person, { t, until, there, site, camp }. Believed: G.known.taken[id], { until, at }, which only news that reaches camp can change.
// site is the id of a listening post, or of the truck stop. camp is where the camp was when they were taken, or where it was moving to: all they can give away.
Object.assign(TASK, { rescue: 'Getting someone out' });
Object.assign(VERB, { rescue: 'BRING OUT OUR FRIEND AT' });

function fitCaptives(g) {
  g.known.taken = g.known.taken || {};
  g.en.force = g.en.force || [];
  const was = G;
  G = g;
  // someone taken in a game saved before they could be rescued
  for (const p of g.people)
    if (p.st === 'captured' && !p.cap) {
      takeAway(p, g.camp);
      knowTaken(p);
    }
  G = was;
}
const stopHold = () => G.holds.find(h => h.at === GOALS.stop),
  siteOf = id => G.posts.find(p => p.id === id) || G.holds.find(h => h.id === id),
  isHeld = p => p.st === 'captured' && !!p.cap && !p.real && G.t >= p.cap.there,
  heldAt = s => (s ? G.people.filter(p => isHeld(p) && p.cap.site === s.id) : []),
  // the place near a spot where people can be held
  siteNear = q => [...G.posts, stopHold()].find(s => dist(s, q) < 400),
  siteName = s => (s === stopHold() ? 'the truck stop' : `the listening post near ${locName(s)}`);
function siteFor(at) {
  const L = [...G.posts.filter(p => p.down < G.t && p.guards > 0), ...[stopHold()].filter(h => h.guards > 0)];
  return L.sort((a, b) => dist(a, at) - dist(b, at))[0] || stopHold();
}
// stop: straight to the truck stop, in someone's truck
function takeAway(p, at, stop) {
  const m = G.camp.move,
    to = (m && m.path[m.path.length - 1]) || G.camp,
    s = stop ? stopHold() : siteFor(at);
  p.cap = { t: G.t, until: G.t + RESCUE.hours * 60, there: G.t + dist(at, s) / RESCUE.walk, site: s.id, camp: { x: to.x, y: to.y }, word: 0 };
  return s;
}
function knowTaken(p, s) {
  if (p.st !== 'captured' || !p.cap) return;
  const k = (G.known.taken[p.id] = G.known.taken[p.id] || { at: null });
  k.until = p.cap.until;
  if (!s) return;
  k.at = { id: s.id, x: s.x, y: s.y };
  if (G.posts.includes(s) && !G.known.posts.some(q => q.id === s.id)) G.known.posts.push({ id: s.id, x: s.x, y: s.y, t: G.t });
}
// Part of a report that reached camp: e.cap is a list of { id, site }
const capHeard = L => L.forEach(c => knowTaken(P(c.id), c.site && siteOf(c.site)));
const capNews = L => L.map(p => ({ id: p.id, site: p.cap.site })),
  namesOf = L => L.map(p => p.name).join(' and '),
  // known to be held within r of a spot, as far as the player knows
  takenNear = (q, r = 300) =>
    Object.entries(G.known.taken)
      .filter(([, k]) => k.at && dist(k.at, q) < r)
      .map(([id, k]) => ({ id, ...k })),
  hoursLeft = k => Math.max(0, Math.ceil((k.until - G.t) / 60));

// Out, hurt and with an empty weapon
function setFree(t, L) {
  for (const p of L) {
    p.st = 'ok';
    p.call = p.real = 0;
    p.wound = Math.max(p.wound || 0, RESCUE.hurt);
    p.treated = false;
    p.ammo = 0;
    if (p.second) p.second.ammo = 0;
    if (G.call && G.call.p === p.id) G.call = null;
    truth(`${p.name} was brought out after ${Math.round((G.t - p.cap.t) / 60)} hours.`);
    endTaken(p);
    if (!t.people.includes(p.id)) t.people.push(p.id);
  }
  if (L.length)
    kinNote(
      'freed',
      L.map(p => p.id),
    );
  if (L.length) observe(t, { kind: 'fact', tone: 'good', x: t.x, y: t.y, say: 'FRIEND FREE AT', text: `We got ${namesOf(L)} out.` });
}
function endTaken(p) {
  delete p.cap;
  delete G.known.taken[p.id];
}

// ---- As time passes ----
function captiveStep() {
  for (const p of G.people) {
    const c = p.cap;
    if (p.st !== 'captured' || !c || p.real) continue; // someone who got away is not theirs to question
    if (G.t < c.there) continue;
    if (!c.word) {
      // that place may have burned while they were on the way
      const s = siteOf(c.site);
      if (s.down > G.t) {
        const to = siteFor(s);
        c.site = to.id;
        c.there = G.t + dist(s, to) / RESCUE.walk;
        continue;
      }
      c.word = G.t + rr(...RESCUE.word);
      truth(`${p.name} was locked up at ${siteName(s)}.`);
      enemyTalk('PRISONER TAKEN TO ' + inWords(s), s, 'CAP-' + p.id);
    }
    const k = G.known.taken[p.id];
    if (G.t > c.word && !(k && k.at) && !wordOf(p)) c.word = G.t + 60;
    if (k && !c.warned && c.until - G.t < RESCUE.warn * 60) {
      c.warned = true;
      log('bad', `${p.name} has about ${RESCUE.warn} hours left.${k.at ? '' : ' We still do not know where they are held.'}`, k.at || undefined);
    }
    if (G.t > c.until) lostForGood(p);
  }
  forceStep();
}
// Where they are held comes out sooner or later: a town that is with you tells you, or the enemy says so itself, to draw you in
function wordOf(p) {
  const s = siteOf(p.cap.site);
  for (const o of G.towns.filter(q => q.ally && !q.wronged).sort((a, b) => dist(PLACE[a.id], s) - dist(PLACE[b.id], s)))
    if (townSays(o, `Soldiers are holding ${p.name} at ${siteName(s)}. Someone here saw them brought in.`, 'YOUR FRIEND IS HELD', 'warn', s)) {
      knowTaken(p, s);
      return true;
    }
  if (!campRadio()) return false;
  const text = `We have ${p.name} at ${siteName(s)}. Come in and give yourselves up, and nobody gets hurt.`;
  G.logbook.push({ t: G.t, who: 'The enemy', freq: G.camp.freq, key: 'in the clear', auth: '', text });
  log('warn', `The enemy, on an open channel: "${text}"`, s);
  knowTaken(p, s);
  return true;
}
function lostForGood(p) {
  const c = p.cap,
    told = !!G.known.taken[p.id],
    moved = dist(G.camp, c.camp) > RAID.same || !!G.camp.move;
  p.st = 'gone';
  p.call = p.real = 0;
  if (G.call && G.call.p === p.id) G.call = null;
  if (!G.en.force.some(f => dist(f, c.camp) < RAID.same)) G.en.force.push({ ...c.camp });
  truth(`After ${RESCUE.hours} hours ${p.name} gave them the camp at ${locName(c.camp)}, and was sent away to Asheville. A large force was called up.`);
  if (told)
    log(
      'bad',
      `${p.name} is lost. ${RESCUE.hours} hours have passed, and they will have told the enemy where the camp was. A large force will go to ${locName(c.camp)}.${moved ? ' We are no longer there.' : ' Move the camp now.'}`,
      c.camp,
    );
  endTaken(p);
}
// The large force goes where that person last knew the camp to be. raidStep in sim.js gathers it and sends it in
function forceStep() {
  const E = G.en,
    raiding = !!E.asm || !!G.raid || G.patrols.some(p => p.mode === 'raid');
  if (raiding) return;
  if (E.force.length && !E.big) {
    const at = E.force.shift();
    // a raid planned on another place waits until this one is over
    if (E.camp && dist(E.camp, at) > RAID.same) E.next = E.camp;
    E.camp = at;
    E.raid = G.t;
    E.big = true;
  } else if (E.next && !E.camp) {
    E.camp = E.next;
    E.raid = 0;
    E.next = null;
  }
}
// Which patrols come, each brought up to strength
function forceOf(L) {
  const N = L.slice(0, RESCUE.force.patrols);
  for (const p of N) {
    p.n = Math.max(p.n, RESCUE.force.squad);
    p.had = p.n;
  }
  return N;
}

// ---- Getting them out by order. They watch from cover until dark, then go in ----
function rescueOdds(t, s) {
  const seen = o => dist(o, s) < 500,
    rep = G.reports.some(seen) || t.obs.some(o => o.report && seen(o.report)),
    O = RESCUE.odds;
  return {
    rep,
    ch:
      O.base +
      (rep ? O.report : 0) +
      (has(t, 'soldier') ? O.soldier : 0) +
      (has(t, 'scout') ? O.scout : 0) +
      Math.min(O.most, (t.people.length - 2) * O.each) +
      (kinComes(t, heldAt(s)) ? KIN.plea.odds : 0) -
      (s.guards - 5) * O.guard,
  };
}
GOAL_TASK.rescue = (t, k, dt) => {
  const s = siteNear(k);
  if (!s) {
    observe(t, { kind: 'fact', tone: 'warn', text: `Nobody is held at ${locName(k)}.` });
    return true;
  }
  if (!k.close) {
    if (!isNight() && s.guards > 1) return false;
    k.close = true;
    k.there = false;
    return false;
  }
  if ((k.w = (k.w || 0) + dt) < RESCUE.takes) return false;
  const L = heldAt(s);
  if (!L.length) {
    observe(t, { kind: 'fact', tone: 'warn', x: s.x, y: s.y, say: 'NOBODY HELD AT', text: `We looked through ${siteName(s)}. None of ours is there.` });
    tryReport(t);
    return true;
  }
  const { rep, ch } = rescueOdds(t, s),
    home = t.rally ? { kind: 'move', ...t.rally } : { kind: 'return', how: k.how },
    win = s.guards < 2 || R() < ch;
  heat(s, 45);
  bheat(s, 45);
  alertUp(ENEMY.up.seen);
  if (win) {
    setFree(t, L);
    dispatch(s, 500, 'search', rr(20, 60)); // until somebody looks in on them
  } else {
    observe(t, {
      kind: 'fact',
      tone: 'bad',
      x: s.x,
      y: s.y,
      say: 'RESCUE FAILED AT',
      cap: capNews(L),
      text: `We could not get to ${namesOf(L)}${rep ? '' : '. We went in without watching it first'}. They know we were there.`,
    });
    const p = G.patrols.filter(q => !q.out && !q.fight && !isBusy(q)).sort((a, b) => dist(a, s) - dist(b, s))[0];
    if (p && dist(p, s) < 1800) {
      t.tasks = [home]; // what they go on with once they have lost them
      startHunt(p, t);
      tryReport(t);
      return false;
    }
    hurt(t, 0.35 + (kinComes(t, L) ? KIN.plea.hurt : 0));
    dispatch(s, 600, 'search', 12);
  }
  t.tasks = [k, home];
  tryReport(t);
  return true;
};

// ---- On foot: they sit tied up among the guards ----
function captivesNear(L) {
  F.tied = F.tied.filter(c => isHeld(P(c.id)));
  for (const s of [...G.posts, stopHold()]) {
    if (dist(s, L) > FIELD.meet) continue;
    heldAt(s).forEach((p, i) => {
      if (F.tied.some(c => c.id === p.id)) return;
      // at a listening post that is between the mast and the sandbags, clear of the tent and the generator
      const c = { id: p.id, x: s.x + [0, 8, -8][i % 3], y: s.y + RESCUE.off + Math.floor(i / 3) * 7, h: Math.PI, v: 0, low: true, seen: false };
      stepOut(c);
      F.tied.push(c);
    });
  }
  for (const c of F.tied) {
    if (c.seen || !standing().some(m => dist(m, c) < RESCUE.see[+isNight()] && clearLine(m, c))) continue;
    c.seen = true;
    const p = P(c.id);
    observe(F.t, {
      kind: 'fact',
      tone: 'warn',
      x: c.x,
      y: c.y,
      say: 'FRIEND HELD AT',
      cap: capNews([p]),
      text: `We can see ${p.name}, tied up at ${siteName(siteOf(p.cap.site))}.`,
    });
    tryReport(F.t);
    tell(`${p.name} is there, tied up. Get to them and cut them loose.`);
  }
}
function cutLoose(c) {
  const p = P(c.id);
  if (!isHeld(p)) return;
  setFree(F.t, [p]);
  F.tied = F.tied.filter(q => q !== c);
  syncMen();
  const m = F.men.find(q => q.id === p.id);
  if (m) Object.assign(m, { x: c.x, y: c.y, h: c.h });
  tryReport(F.t);
  tell(`${p.name} is loose, hurt and out of ammunition. Get them home.`);
}
