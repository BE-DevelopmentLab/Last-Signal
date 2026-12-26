// The people of the valley: what towns want, volunteers and the few who inform, how your people bear up, the UN, the deputies,
// and what the resistance does once you have found it. Rules only, no screen. Numbers are in FOLK in data.js.
// True: p.side, G.law, G.cell.turned, a town's trust. Believed: a town's seen, G.known.law, and whatever a report says.
Object.assign(TASK, {
  aid: 'Lining up for UN aid',
  shed: 'Hiding weapons and gear',
  arm: 'Collecting weapons and gear',
  sound: 'Waiting for a deputy',
  friends: 'With the resistance',
});
Object.assign(VERB, { aid: 'GET AID AT', shed: 'HIDE GEAR AT', arm: 'COLLECT GEAR AT', sound: 'TALK TO POLICE AT', friends: 'ASK FRIENDS AT' });
ASK.local = ['Ask what only a local knows', 'WHO RAN THE STORE HERE BEFORE THE WAR'];

// Fills in what a new game, or one saved before this, lacks
function fitFolk(g) {
  for (const p of g.people) {
    p.mood = p.mood ?? FOLK.mood.start;
    p.fame = p.fame ?? 0;
    if (p.vol && !p.trade) Object.assign(p, { trade: 'neighbor', side: 'true' });
  }
  g.known.law = g.known.law || {};
  g.gear = g.gear || [];
  g.known.gear = g.known.gear || [];
  if (g.law) return;
  const was = G;
  G = g; // the log of what is true works on the game in play
  g.law = [
    { id: 'UN', kind: 'un', army: 'un', name: 'the UN aid truck', full: FOLK.un.men, next: g.t + 1440 * rr(...FOLK.un.first) },
    ...FOLK.deputies.map((name, i) => ({
      id: 'CAR' + (i + 1),
      kind: 'police',
      army: 'police',
      name,
      full: 2,
      friend: R() < FOLK.police.friend,
      at: ri(FOLK.police.round.length),
      next: g.t + 1440 * rr(...FOLK.police.first),
    })),
  ].map(u => ({ ...u, guards: u.full, x: -9000, y: -9000, mode: 'off', path: [], until: 0, met: {} }));
  for (const u of g.law) if (u.kind === 'police') truth(`${u.name} was ${u.friend ? 'on your side' : 'working for the occupation'}.`);
  G = was;
}

// ---------- Towns ----------
const townOf = id => G.towns.find(o => o.id === id),
  trustWord = (v, wronged) => (wronged ? 'Against us' : v >= 75 ? 'With us' : v >= 50 ? 'Friendly' : v >= 25 ? 'Listening' : 'Wary'),
  NEED = { food: 'food', meds: 'medicine', batt: 'batteries' },
  needWords = q => `${q.n} ${NEED[q.k]}`;
const trustUp = (o, v) => {
  o.trust = clamp(o.trust + v * (v > 0 && o.wronged ? FOLK.shot.amends : 1), 0, 100);
  if (o.wronged && o.trust >= FOLK.shot.forgiven) o.wronged = 0;
  return o.trust;
};
// Everything someone standing in a town can tell camp about it
const townNews = (o, x = {}) => ({
  kind: 'town',
  id: o.id,
  trust: o.trust,
  pool: o.pool,
  radio: o.radio,
  need: o.need ? { ...o.need } : null,
  wronged: o.wronged || 0,
  ...x,
});
// Can this town call camp right now
const townCall = o => (o.ally && !o.wronged && o.radio && campRadio() ? commPath(node.town(o), node.camp(), 0) : null);
// A town calls camp. Like anyone else on the air, it can be overheard
function townSays(o, text, say, tone = 'info', at) {
  const path = townCall(o);
  if (!path) return false;
  transmit(path.slice(0, -1), `${o.id} ${say}`, { key: G.key, method: 'voice', open: true });
  log(tone, `${PLACE[o.id].name} on the radio: ${text}`, at || PLACE[o.id]);
  return true;
}
// Gifts count for more when they are what the town asked for. Returns the trust won
function gift(o, c) {
  let v = 2 * (c.food + c.meds * 4 + c.batt * 2 + c.ammo * 1.5);
  const q = o.need;
  if (q && c[q.k] > 0) {
    const n = Math.min(q.n, c[q.k]);
    v += (n / q.of) * FOLK.town.met;
    q.n -= n;
    if (q.n <= 0) o.need = null;
  }
  trustUp(o, v);
  return v;
}
function townMorning(o) {
  if (!o.ally) return;
  const T = FOLK.town,
    here = G.teams.some(t => !atCamp(t) && dist(t, PLACE[o.id]) < 260),
    name = PLACE[o.id].name;
  if (here) o.visit = G.t;
  else if (o.trust > T.fadeTo && G.t - (o.visit || 0) > T.fadeAfter) trustUp(o, -T.fade);
  if (o.need && G.t > o.need.by) {
    // you are only blamed for what you were told about
    if (o.seen && o.seen.need && o.seen.need.k === o.need.k) {
      trustUp(o, -T.failed);
      truth(`${name} asked for ${NEED[o.need.k]} and none came.`);
    }
    o.need = null;
    if (o.seen) o.seen.need = null;
  } else if (!o.need && !o.wronged && R() < T.ask) {
    const k = pick(Object.keys(NEED)),
      n = k === 'food' ? 6 + ri(5) : 2 + ri(3);
    o.need = { k, n, of: n, by: G.t + T.wait };
    if (townSays(o, `We need ${needWords(o.need)}. If you can spare it, we will not forget it.`, 'NEEDS ' + NEED[k].toUpperCase(), 'warn')) {
      o.known = true;
      o.seen = { ...townNews(o), t: G.t };
    }
  }
  // where nobody trusts you, somebody talks
  if (here && o.trust < T.wary && !(o.hush > G.t) && R() < T.talk) {
    dispatch(PLACE[o.id], 250, 'search', rr(60, 240));
    truth(`Someone in ${name} told the soldiers your people were there.`);
  }
}
// A friendly town with a radio calls when soldiers come close
function townWatch() {
  for (const o of G.towns) {
    if (o.trust < FOLK.town.friendly || G.t < (o.quiet || 0)) continue;
    const p = G.patrols.find(q => !q.out && dist(q, PLACE[o.id]) < FOLK.town.eyes);
    if (!p || !townSays(o, `${p.n} soldiers close by${DOING[p.mode] || ''}. Stay away for now.`, 'SOLDIERS NEAR', 'warn', p)) continue;
    o.quiet = G.t + FOLK.town.quiet;
    G.known.enemy[p.id] = { x: p.x, y: p.y, n: p.n, t: G.t, src: o.id, doing: doing(p) };
  }
}
// What people who trust you say about the deputies. They are usually right
function townTalk(o, t) {
  if (o.trust < FOLK.town.friendly) return;
  const u = G.law.find(q => q.kind === 'police' && !(q.told || []).includes(o.id));
  if (!u) return;
  u.told = [...(u.told || []), o.id];
  const good = R() < FOLK.police.word ? u.friend : !u.friend;
  observe(t, {
    kind: 'fact',
    tone: 'info',
    folk: { k: 'word', id: u.id, good, by: o.id },
    text: good
      ? `People in ${PLACE[o.id].name} say ${u.name} looks the other way when it matters.`
      : `People in ${PLACE[o.id].name} say to keep clear of ${u.name}. Neighbors have been taken after a visit.`,
  });
}

// ---------- Volunteers ----------
const heldPeople = () => G.people.filter(p => p.st === 'held'),
  volsAtCamp = () => campPeople().filter(p => p.vol),
  teamWith = p => G.teams.find(t => t.people.includes(p.id)),
  tradesOf = (t, k) => t.people.map(P).filter(p => p.vol && p.trade === k && !p.wound).length;
// Who steps forward. The less a town trusts you, the likelier that one of them was sent
function makeVolunteer(p, o, sworn) {
  p.trade = pick(FOLK.trades);
  p.mood = 65;
  p.joined = G.t;
  if (p.trade === 'veteran') p.trained = true;
  const one = G.people.some(q => q !== p && q.side === 'informer' && ['ok', 'held'].includes(q.st));
  p.side =
    !one && !sworn && R() < (o.trust >= 75 ? FOLK.informer.sent[2] : o.trust >= 50 ? FOLK.informer.sent[1] : FOLK.informer.sent[0]) ? 'informer' : 'true';
  p.seems = R() < FOLK.informer.read ? p.side : p.side === 'true' ? 'informer' : 'true'; // how a long talk will come across
  if (p.side === 'informer') truth(`${p.name}, who joined from ${PLACE[o.id].name}, was reporting to the enemy.`);
}
// Two in the morning, when somebody can slip away
function smallHours() {
  const I = FOLK.informer;
  for (const p of G.people) {
    if (!p.vol || p.st !== 'ok') continue;
    const t = teamWith(p);
    if (!t) continue;
    const bad = p.side === 'informer' && !p.confessed,
      home = isIdle(t);
    let went = false;
    if (bad && home) {
      if (p.story && !p.story.done) {
        went = true;
        passOn(p);
      } else if (R() < I.night) {
        went = true;
        p.notes = (p.notes || 0) + 1;
        const to = G.teams.find(q => !atCamp(q) && q.tasks[0]);
        if (p.notes >= I.camp) {
          p.notes = 0;
          dispatch({ x: G.camp.x + rr(-350, 350), y: G.camp.y + rr(-350, 350) }, 350, 'search', rr(120, 420));
          truth(`${p.name} left word of roughly where the camp was.`);
        } else if (to) {
          dispatch(to.tasks[0], 250, 'search', rr(60, 240));
          truth(`${p.name} left word of where ${to.id} was going.`);
        }
      }
    } else if (bad && !t.station && R() < I.away) {
      went = true;
      dispatch(t, 300, 'search', rr(60, 180));
      truth(`${p.name} left a trail for the soldiers to find ${t.id}.`);
    }
    // the same thing an innocent person does when they cannot sleep, only more often
    if (R() < (went ? I.sign : I.alarm)) {
      if (home)
        log(
          'warn',
          `${p.name}'s bedroll was empty at two this morning. ${pick(['Could not sleep, they say.', 'They say they went to relieve themselves.', 'They say they heard something and went to look.'])}`,
          G.camp,
        );
      else observe(t, { kind: 'fact', tone: 'warn', text: `${p.name} dropped behind for a while last night, and did not say why.` });
    }
  }
}
function passOn(p) {
  p.story.done = G.t;
  const q = PLACE[p.story.id];
  dispatch(q, 120, 'ambush', rr(60, 240));
  truth(`${p.name} passed on the story about ${q.name}, and a patrol went there.`);
}
// What you can do about someone at camp. Each returns the line to show the player
function sitDown(p) {
  if (p.talked2) return `You have already talked it through with ${first(p.id)}.`;
  if (!campPeople().some(core)) return 'None of your six are at camp to do it.';
  p.talked2 = G.t;
  cheer(p, -6);
  return log(
    p.seems === 'true' ? 'info' : 'warn',
    p.seems === 'true'
      ? `A long talk with ${p.name}. The names and dates hold together, as far as we can tell.`
      : `A long talk with ${p.name}. Some of it does not fit: who they worked for, and how they got through the roadblocks.`,
    G.camp,
  );
}
// Tell one person, and nobody else, that you are going somewhere. Then see who turns up
function tellStory(p, id) {
  if (p.story && !p.story.done && G.t - p.story.t < 1440) return `Give the last story a night to travel.`;
  p.story = { id, t: G.t };
  log(
    'info',
    `Only ${p.name} has been told that we meet at ${PLACE[id].name} tomorrow. If soldiers turn up there, we know why. Someone has to watch it.`,
    PLACE[id],
  );
  if (p.confessed) passOn(p);
}
function holdPerson(p) {
  const t = teamWith(p);
  if (!t || !atCamp(t)) return 'They are not at camp.';
  t.people = t.people.filter(i => i !== p.id);
  p.st = 'held';
  p.held = G.t;
  cheer(p, -25);
  log('warn', `${p.name} is under guard at camp. They still have to be fed.`, G.camp);
}
function freePerson(p) {
  const t = campTeams().find(q => leads(q).length && room(q) > 0);
  if (!t) return 'Nobody at camp has room to lead them.';
  p.st = 'ok';
  p.held = 0;
  t.people.push(p.id);
  log('info', `${p.name} is free again, and goes with ${first(leads(t)[0].id)}.`, G.camp);
}
function sendHome(p) {
  const t = teamWith(p),
    o = townOf(p.home);
  if (t) {
    if (!atCamp(t)) return 'They are not at camp.';
    t.people = t.people.filter(i => i !== p.id);
  }
  p.st = 'home';
  log('info', `${p.name} was sent home to ${PLACE[p.home].name}. They know where this camp is.`, G.camp);
  if (p.side === 'informer') {
    dispatch({ x: G.camp.x + rr(-150, 150), y: G.camp.y + rr(-150, 150) }, 250, 'search', rr(240, 600));
    truth(`${p.name} went straight to the soldiers with the place of the camp.`);
  } else {
    o.pool++;
    trustUp(o, p.held ? -FOLK.informer.wronged : -4);
    if (p.held) truth(`${p.name} was loyal. ${PLACE[p.home].name} heard how they were treated.`);
  }
}

// ---------- How people bear up ----------
const cheer = (p, v) => (p.mood = clamp((p.mood ?? FOLK.mood.start) + v, 0, 100)),
  moodWord = p => (p.mood >= 65 ? 'Steady' : p.mood >= 40 ? 'Tired' : p.mood >= 20 ? 'Low' : 'At breaking point'),
  nerve = p => clamp(FOLK.mood.floor + ((p.mood ?? FOLK.mood.start) / 65) * (1 - FOLK.mood.floor), FOLK.mood.floor, 1) * (1 - coldCost(p)), // what that does to someone's fighting
  spirit = t => (t.people.length ? t.people.reduce((s, i) => s + nerve(P(i)), 0) / t.people.length : 1);
const cheerAll = v => {
  for (const p of G.people) if (p.st === 'ok') cheer(p, v);
};
// Somebody is dead or taken
function grieve(p, st) {
  const M = FOLK.mood;
  for (const q of G.people) if (q !== p && q.st === 'ok') cheer(q, (st === 'captured' ? M.taken : M.dead) * (p.vol ? 0.5 : 1));
  if (p.vol) trustUp(townOf(p.home), -FOLK.town.lost);
}
function moodMorning() {
  const M = FOLK.mood;
  for (const p of G.people) {
    if (p.st !== 'ok') continue;
    const t = teamWith(p);
    if (!t) continue;
    cheer(p, Math.sign(M.start - p.mood) * Math.min(M.back, Math.abs(M.start - p.mood)));
    if (isIdle(t) || t.station) cheer(p, M.rest);
    if (p.hunger) cheer(p, -M.hungry * Math.min(3, p.hunger));
    if (p.wound) cheer(p, -M.wound);
    const w = moodWord(p);
    if (atCamp(t) && p.said !== w) {
      if (p.said && p.mood < 40)
        log('warn', `${p.name} is ${w === 'Tired' ? 'worn out' : w === 'Low' ? 'in a bad way, and hardly speaks' : 'at breaking point'}.`, G.camp);
      p.said = w;
    }
    if (p.vol && p.mood < M.quit && atCamp(t)) {
      t.people = t.people.filter(i => i !== p.id);
      p.st = 'home';
      townOf(p.home).pool++;
      log('bad', `${p.name} has had enough, and went home to ${PLACE[p.home].name}.`, G.camp);
    }
  }
}
function volunteerMorning() {
  for (const t of G.teams) {
    const store = atCamp(t) ? G.camp : t.carry,
      n = tradesOf(t, 'hunter'),
      m = atCamp(t) ? tradesOf(t, 'mechanic') : 0;
    if (n && (atCamp(t) || hasRoom(t, 'food', n))) store.food += n;
    if (m && day() % 2) G.camp.parts += m;
  }
  for (const p of heldPeople()) {
    if (G.camp.food >= 1) G.camp.food--;
    if (p.side === 'informer' && !p.confessed && R() < FOLK.informer.confess) {
      p.confessed = G.t;
      log(
        'good',
        `${p.name} has admitted it: a sergeant at the truck stop has their brother. They will tell the soldiers whatever we want them to hear.`,
        G.camp,
      );
    } else if (p.side === 'true') {
      cheer(p, -5);
      if (G.t - p.held > 2880 && !p.sore) {
        p.sore = 1;
        trustUp(townOf(p.home), -FOLK.informer.wronged);
        const o = townOf(p.home);
        townSays(o, `Why are you holding ${p.name}? We have known that family all our lives.`, 'LET THEM GO', 'warn');
      }
    }
  }
}

// ---------- Being known, and going without weapons or gear ----------
// p.fame: how well the soldiers know someone. p.hid: the part of it that your people have not heard about
function fameUp(ps, v, hidden) {
  for (const p of ps) {
    p.fame = clamp((p.fame || 0) + v, 0, 100);
    if (hidden) p.hid = (p.hid || 0) + v;
  }
}
const notorious = p => (p.fame || 0) >= FOLK.fame.known,
  wanted = p => (p.fame || 0) - (p.hid || 0) >= FOLK.fame.known, // as far as your people know
  held_ = b => Object.values(b).some(v => v > 0);
// Nobody in the group has anything a soldier would ask about. Food and medicine are no crime
// A pack is no crime either
const gearOn = p => wornList(p).filter(k => WEARS[k].slot !== 'back');
const bare = t =>
  !t.radio &&
  !t.truck &&
  !held_(t.bag) &&
  !t.carry.batt &&
  !t.carry.ammo &&
  !t.carry.parts &&
  alive(t).every(p => p.weapon === 'none' && !p.second && !(p.armor > 0) && !gearOn(p).length);
// By day they pass for people from the valley. After dark nobody has any business being out
const looksPlain = t => !isNight() && bare(t) && !alive(t).some(notorious);
const gearNear = (t, r = 200) => G.gear.filter(g => (g.camp ? atCamp(t) : dist(g, t) < r));
// On foot, what the people on screen hold follows what they have
function handsNow(t) {
  if (typeof F === 'undefined' || !F || F.t !== t) return;
  for (const m of F.men) {
    const p = P(m.id);
    if (p) Object.assign(m, { ar: p.armor || 0, lv: p.lv || LOOT.vestLv, mag: Math.min(p.ammo, GUNS[p.weapon].mag), rel: 0 });
  }
}
function shedGear(t, id = G.nextId++) {
  if (t.truck) parkTruck(t);
  const c = t.carry,
    g = {
      id,
      own: [...t.people],
      x: t.x,
      y: t.y,
      t: G.t,
      camp: atCamp(t),
      who: {},
      bag: { ...t.bag },
      uni: dressed(t),
      radio: t.radio,
      charge: t.charge,
      carry: { batt: c.batt, ammo: c.ammo, parts: c.parts },
    };
  for (const p of alive(t)) {
    if (p.weapon !== 'none' || p.armor > 0 || gearOn(p).length)
      g.who[p.id] = {
        weapon: p.weapon,
        ammo: p.ammo,
        can: p.can,
        sight: p.sight,
        second: p.second,
        armor: p.armor || 0,
        lv: p.lv,
        worn: { ...p.worn, back: null },
      };
    p.worn = { back: packOf(p) };
    p.weapon = 'none';
    p.ammo = p.armor = p.can = 0;
    p.second = p.sight = null;
  }
  for (const k in t.bag) t.bag[k] = 0;
  t.uni = false;
  t.radio = null;
  t.relay = false;
  stopListening(t);
  for (const k in g.carry) use(t, k, c[k]);
  G.gear.push(g);
  handsNow(t);
  return g;
}
// Everyone takes back what is theirs. The rest goes to the group, and what belonged to someone who is gone is shared out
function armUp(t) {
  let n = 0;
  for (const g of gearNear(t)) {
    if (!g.own.some(i => t.people.includes(i)) && g.own.some(i => P(i).st === 'ok')) continue; // they will come for it
    const spare = [];
    for (const id in g.who) {
      const w = g.who[id],
        p = P(id),
        mine = t.people.includes(id);
      if (!mine && p && p.st === 'ok') continue;
      delete g.who[id];
      n++;
      if (mine && p.weapon === 'none') {
        p.weapon = w.weapon;
        p.ammo = w.ammo;
        p.can = w.can || 0;
        p.sight = w.sight || sightFor(w.weapon);
        p.second = w.second || null;
      } else {
        if (w.weapon !== 'none') spare.push(w.weapon);
        sightOff(w);
        if (w.second) sightOff(w.second);
        if (w.can) t.bag[canFor(w.weapon)] = (t.bag[canFor(w.weapon)] || 0) + 1;
        if (w.second) t.bag[w.second.weapon] = (t.bag[w.second.weapon] || 0) + 1;
      }
      if (w.armor > 0) {
        if (mine && !(p.armor > 0)) Object.assign(p, { armor: w.armor, lv: w.lv });
        else if (w.armor >= LOOT.vestMin) spare.push(vestOf(w));
      }
      for (const k of wornList(w))
        if (mine && !p.worn[WEARS[k].slot]) p.worn[WEARS[k].slot] = k;
        else spare.push(k);
    }
    for (const w of spare) {
      const p = alive(t).find(q => q.weapon === 'none' && WEAPONS[w]);
      if (p) arm(p, w);
      else t.bag[w] = (t.bag[w] || 0) + 1;
    }
    if (g.radio || held_(g.bag) || held_(g.carry)) n++;
    for (const k in g.bag) t.bag[k] = (t.bag[k] || 0) + g.bag[k];
    for (const k in g.carry) {
      t.carry[k] += g.carry[k];
      if (t.took) t.took[k] = (t.took[k] || 0) + g.carry[k];
    }
    if (g.uni && (t.bag.uni || 0) >= t.people.length) t.uni = true;
    if (g.radio && !t.radio) Object.assign(t, { radio: g.radio, charge: g.charge });
    else if (g.radio) t.bag[g.radio] = (t.bag[g.radio] || 0) + 1;
    Object.assign(g, { radio: null, bag: {}, carry: {}, uni: false });
    if (!Object.keys(g.who).length) G.gear = G.gear.filter(o => o !== g);
  }
  handsNow(t);
  return n;
}
// A spot in the woods outside a town, on the way in, to leave things
function shedPoint(from, town) {
  const c = PLACE[town.id];
  let best = null,
    bs = -1e9;
  for (let i = 0; i < 24; i++)
    for (const r of [380, 520, 660]) {
      const a = (i / 24) * 6.283,
        q = { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r };
      if (!inMap(q) || wetAt(q.x, q.y)) continue;
      const s = woodAt(q.x, q.y) * 700 - dist(q, from) * 0.5 - (roadNear(q, 90) ? 300 : 0) - Math.abs(r - 520) * 0.3;
      if (s > bs) {
        bs = s;
        best = q;
      }
    }
  return best;
}

// ---------- The UN and the deputies ----------
const lawOf = id => G.law.find(u => u.id === id),
  lawHere = u => u.x > -1000 && u.guards > 0;
const lawSeen = u => ({ k: 'law', id: u.id, x: u.x, y: u.y, n: u.guards, stay: u.mode === 'stay' });
function lawGo(u, at, mode) {
  u.mode = mode;
  u.to = at.id;
  u.path = findPath(u, at, 'fast');
}
const lawOff = u => Object.assign(u, { mode: 'off', x: -9000, y: -9000, path: [] });
function lawStep(dt) {
  const gate = PLACE[GOALS.stop];
  for (const u of G.law) {
    if (u.fight) continue;
    if (u.back) {
      if (G.t < u.back) continue;
      u.back = 0;
      u.guards = u.full;
      lawOff(u);
    }
    if (u.guards < 1) {
      lawLost(u);
      continue;
    }
    if (u.mode === 'off') {
      if (G.t < u.next) continue;
      if (u.kind === 'un') {
        if (!u.plan) planVisit(u);
        if (hour() < 8 || hour() > 12) continue;
        Object.assign(u, { x: gate.x, y: gate.y });
        lawGo(u, PLACE[u.plan], 'go');
      } else if (hour() > FOLK.police.day[0] && hour() < FOLK.police.day[1] - 2) {
        Object.assign(u, { x: gate.x, y: gate.y });
        lawGo(u, nextCall(u), 'go');
      }
      continue;
    }
    let left = TUNE.walk * FOLK.car * dt;
    while (left > 0 && u.path.length) {
      const q = u.path[0],
        d = dist(u, q);
      if (d <= left) {
        u.x = q.x;
        u.y = q.y;
        left -= d;
        u.path.shift();
      } else {
        u.x += ((q.x - u.x) / d) * left;
        u.y += ((q.y - u.y) / d) * left;
        left = 0;
      }
    }
    if (u.path.length) continue;
    if (u.mode === 'home') {
      lawOff(u);
      u.next = u.kind === 'un' ? G.t + 1440 * rr(...FOLK.un.every) : G.t + 1440 * rr(...FOLK.police.every);
    } else if (u.mode === 'go') {
      u.mode = 'stay';
      u.until = G.t + (u.kind === 'un' ? FOLK.un.stay : rr(...FOLK.police.stay));
      if (u.kind === 'un') aidDay(u);
    } else if (G.t > u.until) {
      if (u.kind === 'un') u.plan = null;
      if (u.kind === 'un' || hour() > FOLK.police.day[1] || hour() < FOLK.police.day[0]) lawGo(u, gate, 'home');
      else lawGo(u, nextCall(u), 'go');
    }
  }
}
const nextCall = u => PLACE[FOLK.police.round[(u.at = (u.at + 1) % FOLK.police.round.length)]];
function planVisit(u) {
  u.plan = R() < 0.5 ? 'FLAGPOND' : pick(G.towns).id;
  u.next = Math.max(G.t, (Math.floor(G.t / 1440) + 1) * 1440 + 480); // told the day before
  const o = townOf(u.plan),
    text = 'The UN aid truck is due here tomorrow morning. Food and medicine for anyone who gives a name.';
  for (const t of stationed(o)) {
    observe(t, { kind: 'fact', x: t.x, y: t.y, say: 'UN COMING TO', folk: { k: 'due', id: u.plan, t: u.next }, text });
    tryReport(t);
  }
  if (!stationed(o).length && townSays(o, text, 'UN COMING TOMORROW')) G.known.due = { id: u.plan, t: u.next };
}
function aidDay(u) {
  const o = townOf(u.to);
  if (!o) return;
  // people who eat UN bread have less reason to risk anything
  o.trust = Math.max(Math.min(o.trust, FOLK.un.distrust), o.trust - FOLK.un.sway);
  u.fed = [];
  if (o.need && o.need.k !== 'batt') o.need = null;
}
function lawLost(u) {
  u.back = G.t + 2880;
  u.x = u.y = -9000;
  u.path = [];
  u.mode = 'off';
  u.plan = null;
}
// Killing them has a price that killing soldiers does not
function lawHurt(u, n, at) {
  if (!n) return;
  alertUp(ENEMY.up.lost);
  dispatch(at, 400, 'search', rr(20, 60));
  const v = u.kind === 'un' ? FOLK.un.killed : u.friend ? FOLK.police.killedFriend : FOLK.police.killed;
  for (const o of G.towns) trustUp(o, -v);
  truth(`Word of the ${u.kind === 'un' ? 'dead UN soldiers' : 'dead deputies'} went round, and every town trusted you less.`);
}
// They do not shoot first. They look, and most of them pick up a radio
function lawSees(u, t) {
  t.lawT = G.t + 240;
  u.met[t.id] = G.t;
  if (u.kind === 'police' && u.friend) {
    observe(t, {
      kind: 'fact',
      tone: 'warn',
      folk: { k: 'pass', id: u.id },
      x: t.x,
      y: t.y,
      say: 'POLICE PASSED AT',
      text: `${u.name} looked straight at us and drove on.`,
    });
  } else if (u.kind === 'police' && R() < FOLK.police.shy) {
    observe(t, {
      kind: 'fact',
      tone: 'warn',
      folk: { k: 'pass', id: u.id },
      x: t.x,
      y: t.y,
      say: 'POLICE PASSED AT',
      text: `${u.name} slowed down, looked at us and drove on.`,
    });
    if (R() < 0.6) {
      dispatch(t, 400, 'search', rr(50, 100));
      truth(`${u.name} reported ${t.id} to the occupation an hour later.`);
    }
  } else {
    fameUp(alive(t), FOLK.fame.seen);
    alertUp(ENEMY.up.seen * 0.7);
    heat(t, 10);
    dispatch(t, 400, 'search', rr(30, 80));
    truth(`${u.kind === 'un' ? 'The UN soldiers' : u.name} reported ${t.id} to the occupation.`);
    observe(t, {
      kind: 'fact',
      tone: 'bad',
      folk: { k: 'told', id: u.id },
      x: t.x,
      y: t.y,
      say: u.kind === 'un' ? 'SEEN BY UN AT' : 'SEEN BY POLICE AT',
      text: `${u.kind === 'un' ? 'UN soldiers have' : u.name + ' has'} seen us and is on the radio. Soldiers will come.`.replace(
        'have seen us and is',
        'have seen us and are',
      ),
    });
  }
  tryReport(t);
}
// Looking out for them, and being looked at. Called for each group away from camp
function lawNear(t, dt) {
  for (const u of G.law) {
    if (!lawHere(u) || u.fight) continue;
    const d = dist(u, t);
    if (d > 800 || !canSee(t, u)) continue;
    const busy = t.station || ['aid', 'sound'].includes((t.tasks[0] || {}).kind);
    if (d < (isNight() ? 300 : 700) && G.t - (t.seen[u.id] || -999) > 200) {
      t.seen[u.id] = G.t;
      observe(t, {
        kind: 'fact',
        folk: lawSeen(u),
        x: u.x,
        y: u.y,
        say: u.kind === 'un' ? 'UN TRUCK AT' : 'POLICE AT',
        text:
          u.kind === 'un'
            ? `A white UN truck and ${u.guards} soldiers near ${locName(u)}${u.mode === 'stay' ? ', handing out food and medicine' : ''}.`
            : `${u.name}'s patrol car near ${locName(u)}.`,
      });
      if (d < 250 && u.mode !== 'stay' && t.stance === 'avoid' && !busy && !t.hunt && !t.drive && !atCamp(t)) t.hide = Math.max(t.hide, G.t + 20);
      tryReport(t);
    }
    if (busy || t.drive || t.hunt || atCamp(t) || G.t < (t.lawT || 0)) continue;
    const among = t.still && (G.towns.some(o => dist(PLACE[o.id], t) < 260) || ['observe', 'overwatch'].includes((t.tasks[0] || {}).kind)), // people in a town look like people in a town, and a watcher picked their cover
      r = visR(u, t) * FOLK.look * (among ? FOLK.among : 1);
    if (d < r && R() < dt * 0.03 * (1.1 - d / r)) lawSees(u, t);
  }
}
// A deputy who is with you passes on what the soldiers are about to do
function deputyTip(text, at) {
  const u = G.law && G.law.find(q => q.kind === 'police' && q.friend && q.sworn && q.guards > 0 && !q.back);
  if (!u || R() > FOLK.police.tip) return;
  const o = G.towns.find(townCall);
  if (o) townSays(o, `Word from ${u.name}: ${text}`, 'WORD FROM A FRIEND', 'warn', at);
}
// Why the UN would not feed this group: what they carry, a face on the list, or a town that wants them gone. Null means they get their aid
function aidRefusal(t, o) {
  if (unBlind()) return null;
  if (!bare(t)) return { why: 'gear', who: pick(alive(t)) };
  const list = G.law.some(u => u.sworn && u.friend && !u.back) ? FOLK.fame.friend : 1,
    p = alive(t)
      .filter(q => q.fame * list >= FOLK.fame.known)
      .sort((x, y) => y.fame - x.fame)[0];
  if (p) return { why: 'known', who: p };
  const met = G.towns.filter(q => q.ally),
    low = met.filter(q => q.trust < FOLK.un.distrust);
  return low.includes(o) || low.length > met.length / 2 ? { why: 'distrust' } : null;
}

// ---------- Orders. Each returns true when it is finished ----------
const FOLK_TASK = {
  shed(t) {
    if (!atCamp(t) && t.work < FOLK.shed) return false;
    if (bare(t)) return true;
    const id = G.nextId++;
    if (!atCamp(t)) {
      // the last word before the radio is hidden too
      observe(t, {
        kind: 'fact',
        x: t.x,
        y: t.y,
        say: 'HIDING GEAR AT',
        folk: { k: 'shed', id, x: t.x, y: t.y, who: alive(t).map(p => p.id) },
        text: `Hiding our weapons and gear at ${locName(t)}, the radio too. You will not hear from us until we are back here.`,
      });
      tryReport(t);
    }
    shedGear(t, id);
    return true;
  },
  arm(t, k) {
    if (!atCamp(t) && t.work < FOLK.shed) return false;
    const n = armUp(t),
      left = gearNear(t).map(g => g.id);
    observe(t, {
      kind: 'fact',
      tone: n ? 'good' : 'bad',
      x: t.x,
      y: t.y,
      find: 1,
      say: n ? 'HAVE GEAR AGAIN AT' : left.length ? 'GEAR LEFT AT' : 'GEAR GONE AT',
      folk: { k: 'armed', x: k.x, y: k.y, left },
      text: n
        ? 'We have our weapons and gear back.'
        : left.length
          ? 'What is hidden here belongs to others. We left it for them.'
          : 'Somebody has been here. What we hid is gone.',
    });
    tryReport(t);
    return true;
  },
  aid(t, k) {
    const u = G.law[0],
      o = G.towns.find(q => dist(PLACE[q.id], k) < 260);
    k.t0 = k.t0 || G.t;
    if (!o) {
      observe(t, { kind: 'fact', tone: 'warn', text: 'The UN only comes to the towns.' });
      return true;
    }
    if (u.mode !== 'stay' || u.to !== o.id || !lawHere(u)) {
      k.in = 0;
      if (G.t - k.t0 < FOLK.un.wait) return false;
      observe(t, { kind: 'fact', tone: 'warn', x: t.x, y: t.y, say: 'NO UN AT', text: 'We waited a day and a half. No UN truck came.' });
      tryReport(t);
      return true;
    }
    k.in = k.in || G.t;
    if (G.t - k.in < 45) return false;
    const no = aidRefusal(t, o),
      p = no && no.who;
    if (no && no.why === 'known') p.hid = 0;
    if (no && R() < (FOLK.un.taken[no.why] || 0)) {
      truth(
        no.why === 'gear' ? `The UN searched ${p.name} and handed them to the soldiers.` : `The UN had ${p.name} on a list, and handed them to the soldiers.`,
      );
      drop(t, p, 'captured', true);
      dispatch(t, 300, 'search', rr(10, 30));
      if (endGroup(t)) {
        // nobody is left to say what happened, but the town saw it
        if (!townSays(o, `The UN took ${p.name} out of the line. They were put in a truck for the truck stop.`, 'FRIEND TAKEN', 'bad'))
          log('bad', `${t.id} has not come back.`, t.rep);
        return true;
      }
    }
    if (no) {
      const took = p && p.st === 'captured';
      if (!took) {
        alertUp(ENEMY.up.seen * 0.7);
        dispatch(t, 400, 'search', rr(20, 50));
        truth(`The UN reported ${t.id} to the occupation after turning them away.`);
      }
      observe(t, {
        kind: 'fact',
        tone: 'bad',
        x: t.x,
        y: t.y,
        say: took ? 'TAKEN BY UN AT' : 'NO AID AT',
        text: took
          ? `The UN ${no.why === 'gear' ? 'searched' : 'had a picture of'} ${p.name} and pulled them out of the line. The rest of us got out the back way.`
          : no.why === 'gear'
            ? 'The UN searches everyone in the line. They saw what we carry and turned us away.'
            : no.why === 'known'
              ? `The UN has a picture of ${p.name}. We saw it in time and left with nothing.`
              : 'Someone in the line pointed at us and spoke to the UN. We left with nothing. People here do not trust us.',
      });
      t.tasks = [t.tasks[0], ...t.tasks.slice(1).filter(q => q.kind === 'arm'), { kind: 'return' }];
      tryReport(t);
      return true;
    }
    u.fed = u.fed || [];
    const fresh_ = t.people.filter(i => !u.fed.includes(i));
    if (!fresh_.length) {
      observe(t, { kind: 'fact', tone: 'warn', x: t.x, y: t.y, text: 'The UN has our names for today already. There is no more until they come again.' });
      tryReport(t);
      return true;
    }
    u.fed.push(...fresh_);
    const n = fresh_.length,
      room_ = roomFor(t, 'food'),
      meds = Math.min(FOLK.un.meds, room_),
      food = Math.min(Math.round((FOLK.un.food[0] + FOLK.un.food[1] * n) * (G.named.voss.st === 'out' ? NAMED.expose.food : 1)), room_ - meds);
    t.carry.food += food;
    t.carry.meds += meds;
    observe(t, {
      kind: 'fact',
      tone: 'good',
      x: t.x,
      y: t.y,
      say: 'HAVE AID FROM',
      text: `The UN gave us ${food} food and ${meds} medicine. They wrote down the names we gave.`,
    });
    namedLine(t, o);
    tryReport(t);
    return true;
  },
  sound(t, k) {
    const u = G.law.find(q => q.id === k.who);
    k.t0 = k.t0 || G.t;
    if (!u || u.back || u.sworn) return true;
    if (!lawHere(u) || u.mode !== 'stay' || dist(u, t) > 260) {
      k.in = 0;
      if (G.t - k.t0 < FOLK.police.wait) return false;
      observe(t, { kind: 'fact', tone: 'warn', x: t.x, y: t.y, text: `${u.name} never came by.` });
      tryReport(t);
      return true;
    }
    k.in = k.in || G.t;
    if (G.t - k.in < 20) return false;
    if (u.friend) {
      u.sworn = true;
      observe(t, {
        kind: 'fact',
        tone: 'good',
        folk: { k: 'sworn', id: u.id },
        x: t.x,
        y: t.y,
        say: 'FRIEND WITH A BADGE AT',
        text: `${u.name} is with us. They will pass on what they hear through whichever town can reach us, and keep our names off the UN's list.`,
      });
      tryReport(t);
      return true;
    }
    const name = t.id,
      p = pick(alive(t));
    dispatch(t, 300, 'search', rr(8, 25));
    alertUp(ENEMY.up.seen);
    truth(`${u.name} was working for the occupation, and you walked up to them.`);
    if (R() < FOLK.police.arrest * (alive(t).some(p => p.skill === 'police officer') ? FOLK.police.badge : 1)) {
      drop(t, p, 'captured', true);
      if (endGroup(t)) {
        log('bad', `${name} has not come back on the air.`, t.rep);
        return true;
      }
    }
    observe(t, {
      kind: 'fact',
      tone: 'bad',
      folk: { k: 'foe', id: u.id },
      x: t.x,
      y: t.y,
      say: 'BETRAYED BY POLICE AT',
      text: `${u.name} went for a gun and a radio. ${t.people.includes(p.id) ? 'We ran.' : `They have ${first(p.id)}. The rest of us ran.`}`,
    });
    t.tasks = [{ kind: 'sound' }, { kind: 'return' }];
    tryReport(t);
    return true;
  },
  // Asking the resistance for something, face to face and after dark
  friends(t, k, dt) {
    const c = G.cell,
      F_ = FOLK.cell;
    if (!c.met || dist(t, c) > 150) {
      observe(t, { kind: 'fact', tone: 'warn', text: 'We do not know anyone here.' });
      return true;
    }
    if (c.turned) {
      // the mark on the barn is drawn the wrong way round, if anyone thinks to look
      if (!k.look) {
        k.look = 1;
        if (R() < (has(t, 'scout') || isLocal(t) ? F_.spotLocal : F_.spot)) {
          observe(t, {
            kind: 'fact',
            tone: 'bad',
            folk: { k: 'cell', v: 'turned' },
            x: t.x,
            y: t.y,
            say: 'FRIENDS ARE TAKEN AT',
            text: 'The chalk mark on the barn is drawn the wrong way round. They are taken, and someone is waiting in the cellar. We did not go in.',
          });
          tryReport(t);
          return true;
        }
      }
    }
    if (!isNight() || (k.w = (k.w || 0) + dt) < 25) return false;
    if (c.turned) {
      const p = [...G.patrols].filter(q => !q.out && !q.fight).sort((a, b) => dist(a, t) - dist(b, t))[0];
      truth('Soldiers were waiting in the cellar where the resistance used to meet.');
      if (p) {
        Object.assign(p, { x: t.x + 30, y: t.y, path: [], order: null, mode: 'ambush' });
        observe(t, {
          kind: 'fact',
          tone: 'bad',
          folk: { k: 'cell', v: 'turned' },
          x: t.x,
          y: t.y,
          say: 'TRAP AT',
          text: 'It was a trap. The cellar was full of soldiers.',
        });
        clash(p, t, false);
      }
      return true;
    }
    const o = townOf(GOALS.town),
      say = (tone, text, x = {}) => {
        observe(t, { kind: 'fact', tone, x: t.x, y: t.y, say: 'WITH FRIENDS AT', folk: { k: 'cell', members: c.members, seen: 1 }, text, ...x });
        tryReport(t);
        return true;
      };
    if (c.members < 1) return say('bad', 'Nobody came. There is nobody left to come.');
    if (k.ask !== 'shelter' && c.next > G.t) return say('warn', 'They will do nothing more for a few days. It is too soon.');
    if (k.ask === 'shelter') {
      k.until = k.until || G.t + F_.shelter;
      if (t.hide < G.t + 60) t.hide = G.t + 60;
      if (!k.on) {
        k.on = 1;
        c.risk += F_.cost.shelter;
        observe(t, { kind: 'fact', tone: 'good', x: t.x, y: t.y, text: 'They have put us in the cellar and pulled a dresser over the door.' });
      }
      for (const p of alive(t)) if (p.wound) p.wound = Math.max(1, p.wound - dt * 1.5);
      if (G.t < k.until) return false;
      t.hide = 0;
      for (const p of alive(t)) cheer(p, 8);
      return say('good', 'A day in the cellar. Fed, rested, and nobody came looking.');
    }
    c.risk += F_.cost[k.ask] || 0;
    c.next = G.t + F_.rest;
    if (k.ask === 'spread') {
      c.spread = 3;
      return say('good', 'They will talk to the people they are sure of. Give it three days.');
    }
    if (k.ask === 'names') {
      const s = clue(t, 'friends', 'the resistance, day ' + day(), 'The resistance', ['ri', 'pak', 'voss']);
      return s ? (tryReport(t), true) : say('info', 'They know nothing that we have not heard.');
    }
    if (k.ask === 'eyes') {
      c.eyes = G.t + F_.eyes;
      return say(
        'good',
        `They will count soldiers in and out of Flag Pond for the next ${Math.round(F_.eyes / 1440)} days. ${o.radio ? 'Word comes over the town radio.' : 'Flag Pond has no radio, so someone has to come and ask.'}`,
      );
    }
    if (k.ask === 'join') {
      const n = Math.min(2, c.members - 1, room(t));
      if (n < 1) return say('warn', c.members < 2 ? 'There are too few of them left to spare anyone.' : 'We cannot lead any more people.');
      const got = [];
      for (let i = 0; i < n; i++) {
        const p = volunteer(o, true);
        Object.assign(p, { seems: 'true', mood: 80 });
        arm(p, 'rifle', WEAPONS.rifle.rounds);
        t.people.push(p.id);
        got.push(p.name);
      }
      c.members -= n;
      return say('good', `${got.join(' and ')} came with us, and brought ${n > 1 ? 'the rifles' : 'a rifle'}.`);
    }
    return true;
  },
};
// Every morning: talk spreads, eyes watch, and what was risked may come due
function cellMorning() {
  const c = G.cell,
    F_ = FOLK.cell,
    o = townOf(GOALS.town);
  if (!c.met) return;
  c.members = c.members ?? F_.members;
  c.risk = Math.max(0, (c.risk || 0) - F_.calm);
  if (c.members < 1 || c.turned) return;
  if (c.spread) {
    c.spread--;
    trustUp(o, F_.trust);
    if (!c.spread) o.pool = Math.min(PLACE[o.id].n + 4, o.pool + 2);
  }
  if (R() < (c.risk / 100) * F_.caught) {
    c.members--;
    c.risk *= 0.5;
    c.turned = R() < F_.turn;
    truth(
      `One of the Flag Pond resistance was taken${c.turned ? ', and talked. The rest were taken that night, and soldiers waited in the cellar' : ' and said nothing'}.`,
    );
    if (!c.turned && !townSays(o, 'One of our friends was taken from their bed last night. The rest are lying low.', 'FRIEND TAKEN', 'bad')) c.unsaid = 1;
    c.next = G.t + F_.rest * 2;
  }
}
function cellEyes() {
  const c = G.cell,
    o = townOf(GOALS.town);
  if (!c.met || c.turned || !(c.eyes > G.t) || G.t < (c.eyeT || 0)) return;
  const p = G.patrols.find(q => !q.out && dist(q, PLACE[o.id]) < 1500);
  if (!p) return;
  const text = `Friends counted ${p.n} soldiers near ${locName(p)}${DOING[p.mode] || ''}.`;
  c.eyeT = G.t + 360;
  if (townSays(o, text, 'FRIENDS SEE SOLDIERS', 'warn', p)) G.known.enemy[p.id] = { x: p.x, y: p.y, n: p.n, t: G.t, src: o.id, doing: doing(p) };
  else
    for (const t of stationed(o))
      observe(t, { kind: 'enemy', id: p.id, x: p.x, y: p.y, n: p.n, tone: 'warn', doing: doing(p), say: 'FRIENDS SEE SOLDIERS NEAR', text });
}

// ---------- What reaches camp ----------
function folkHeard(o, t, when) {
  const K = G.known;
  if (o.k === 'due') K.due = { id: o.id, t: o.t };
  else if (o.k === 'shed') K.gear.push({ id: o.id, x: o.x, y: o.y, t: when, who: o.who });
  else if (o.k === 'armed') K.gear = K.gear.filter(g => dist(g, o) > 200 || o.left.includes(g.id));
  else if (o.k === 'cell') G.goal.cellSeen = { ...(G.goal.cellSeen || {}), ...o, t: when };
  else {
    const u = (K.law[o.id] = K.law[o.id] || { passed: 0, told: 0, words: [] });
    if (o.k === 'law') {
      if (!(u.t > when)) Object.assign(u, { x: o.x, y: o.y, n: o.n, t: when, stay: o.stay });
    } else if (o.k === 'word') u.words.push({ good: o.good, by: o.by });
    else if (o.k === 'pass') u.passed++;
    else if (o.k === 'told') u.told++;
    else u.is = o.k; // sworn or foe
  }
}
// What there is to go on about a deputy
function lawWords(id) {
  const u = G.known.law[id] || { passed: 0, told: 0, words: [] },
    L = [];
  if (u.is) return u.is === 'sworn' ? 'With us' : 'Works for the soldiers';
  if (u.told) L.push('Has reported us');
  if (u.passed) L.push(`Has seen us and driven on${u.passed > 1 ? ' ' + u.passed + ' times' : ''}`);
  for (const w of u.words) L.push(`${PLACE[w.by].name} ${w.good ? 'speaks well of them' : 'fears them'}`);
  return L.join('. ') || 'Nothing to go on yet';
}

// ---------- The clock ----------
function folkMorning() {
  for (const p of G.people) {
    p.fame = Math.max(0, (p.fame || 0) - FOLK.fame.fade);
    p.hid = Math.min(p.hid || 0, p.fame);
  }
  for (const o of G.towns) {
    townMorning(o);
    for (const t of stationed(o)) townTalk(o, t);
  }
  cellMorning();
  volunteerMorning();
  moodMorning();
}
function folkStep(dt, was) {
  lawStep(dt);
  for (const t of G.teams) if (!isIdle(t)) lawNear(t, dt);
  if (was < 2 && hour() >= 2) smallHours();
  if (G.t < (G.folkT || 0)) return;
  G.folkT = G.t + 10;
  townWatch();
  wrongedWatch();
  cellEyes();
}
// Something only a local would know. Emily and Derek can judge the answer
function askLocal(c) {
  const q = pick(FOLK.local),
    right = R() < (c.liar ? FOLK.localLiar : FOLK.localTrue);
  return right
    ? { text: q[0], auth: 'right answer' }
    : { text: c.liar ? q[1] : 'I only moved here the year before the war. I could not tell you.', auth: c.liar ? 'wrong answer' : 'did not know' };
}

// ---------- What to offer the player ----------
// Orders that make sense in a town, as [order, name, hint]
function townOrders(o, t) {
  const L =
      o.ally || (o.seen && o.known)
        ? [['job:ask', 'Ask about the men in charge', 'An hour and a half. What they say may be wrong, so ask in more than one place']]
        : [],
    due = G.known.due,
    un = G.known.law.UN,
    there = un && un.stay && dist(un, PLACE[o.id]) < 260 && G.t - un.t < FOLK.un.stay;
  if (there || (due && due.id === o.id && due.t > G.t - 1000)) {
    const when = there ? 'They are there now' : 'The truck is due ' + (day(due.t) > day() ? 'tomorrow' : 'today') + ' after eight',
      face = t && alive(t).find(wanted),
      warn = face
        ? `. But the soldiers know ${first(face.id)}'s face`
        : o.seen && o.ally && o.seen.trust < FOLK.un.distrust
          ? '. But people here want us gone, and may point us out'
          : '';
    if (!t || bare(t) || (t.tasks || []).some(k => k.kind === 'shed'))
      L.push(['aid', 'Line up for UN aid', when + '. Unarmed people with no gear are fed' + warn]);
    else {
      L.push([
        'aid:near',
        'Hide gear nearby, then line up for UN aid',
        `${when}. They leave weapons, armor and radio in the woods outside town, and collect them after. A patrol could find them${warn}`,
      ]);
      if (atCamp(t))
        L.push([
          'aid:home',
          'Leave gear at camp, then line up for UN aid',
          `${when}. Nothing to hide and nothing to find, but no weapon and no radio, there or back${warn}`,
        ]);
    }
  }
  if (FOLK.police.round.includes(o.id))
    for (const id in G.known.law) {
      const u = G.known.law[id];
      if (id !== 'UN' && !u.is && u.t) L.push(['sound:' + id, `Wait for ${lawOf(id).name} and talk`, `${lawWords(id)}. A wrong guess can cost someone`]);
    }
  return L;
}
// What the resistance can be asked for
const friendOrders = () => {
  const s = G.goal.cellSeen || {};
  return G.goal.res && s.v !== 'turned'
    ? [
        ['friends:spread', 'Ask them to win people over', 'Trust and volunteers in Flag Pond over three days. The most dangerous favor'],
        ['friends:eyes', 'Ask them to watch the soldiers', 'Three days of word about patrols near Flag Pond'],
        ['friends:join', 'Ask two of them to join us', 'Loyal, and with rifles. That leaves fewer in town'],
        ['friends:names', 'Ask what they know of the men in charge', 'They hear a good deal, and are usually right'],
        ['friends:shelter', 'Hide in their cellar', 'A day out of sight. Wounds heal'],
      ]
    : [];
};
// The whole route for lining up without gear, or null for any other order
function aidRoute(o, t, at) {
  if (o !== 'aid:near' && o !== 'aid:home') return null;
  const town = G.towns.reduce((a, b) => (dist(PLACE[b.id], at) < dist(PLACE[a.id], at) ? b : a)),
    aid = { kind: 'aid', x: at.x, y: at.y, how: t.how },
    q = o === 'aid:near' ? shedPoint(t.rep, town) : { x: G.camp.x, y: G.camp.y };
  return [{ kind: 'shed', ...q, how: t.how }, aid, o === 'aid:near' ? { kind: 'arm', ...q, how: t.how } : { kind: 'return', how: t.how }];
}
// Turns 'friends:eyes' into the task it stands for
function folkOrder(o) {
  const [kind, x] = o.split(':');
  return kind === 'friends'
    ? { kind, ask: x }
    : kind === 'sound'
      ? { kind, who: x }
      : kind === 'job'
        ? { kind: 'j' + x }
        : kind === 'glead'
          ? { kind, to: x }
          : kind === 'gfind'
            ? { kind: 'gdeliver', to: x, task: null }
            : kind === 'gradio'
              ? { kind: 'gdeliver', to: x, task: null, give: true }
              : { kind };
}
