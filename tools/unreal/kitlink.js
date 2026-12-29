// The Kit screen without a page: what it shows, as plain data, and everything the player can do on it.
// Loaded after the rule files, in the same script as them (it uses G, F, P, layout and the rest). It draws nothing.
// The rules are kit.js, wear.js, quiet.js and loot.js of the browser game, unchanged. This is what kitview.js does there around them.
//   kitState(who)      all that is to be drawn for one person (an id such as 'brad')
//   kitDo(who, what)   does one thing. Returns '' when done, or words saying why not
//   kitFits(who, ...)  whether a dragged thing would go in those squares, for coloring them
// Moves the screen makes are calls to kitDo and nothing else, so nothing on the screen can put the game out of step.
const KL_NAME = {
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
    foundf: ['captured walkie-talkie', 'captured walkie-talkies', 'A spare one, once it is at camp'],
    uni: ['uniform', 'uniforms', 'A soldier’s'],
    // these do something by hand on foot. No key is named here: which keys Unreal has is for its own help to say
    charge: ['explosive charge', 'explosive charges', 'Placed on foot, and set off from far away'],
    nade: ['hand grenade', 'hand grenades', 'Thrown on foot, or put on the end of a tripwire'],
    smoke: ['smoke grenade', 'smoke grenades', 'Thrown on foot, to get away behind'],
    trip: ['tripwire', 'tripwires', 'Needs a hand grenade or a charge on its end'],
    hatchet: ['hatchet', 'hatchets', 'Hand to hand, on a soldier who has seen you. Quick'],
    fellaxe: ['axe', 'axes', 'Hand to hand. Reaches further than the hatchet, and is slow'],
    soft: ['soft vest', 'soft vests', 'What the police wear: stops handguns and buckshot, no rifle. Light, without pouches'],
    vest: ['plate vest', 'plate vests', 'Stops most rifle rounds. Three pouches for magazines'],
    carbatt: ['car battery', 'car batteries', 'Starts a car that has stood too long. At camp it charges 4 radio batteries'],
    arrows: ['bundle of arrows', 'bundles of arrows', 'Six arrows for a bow'],
    canr: ['rifle suppressor', 'rifle suppressors', 'Fits any rifle, but no shotgun or machine gun'],
    canp: ['pistol suppressor', 'pistol suppressors', 'Fits a pistol'],
  },
  KL_SLOTS = { gun: 'Weapon', second: 'Second', vest: 'Armor', ...WEAR_SLOTS, radio: 'Radio' },
  KL_NONE = {
    gun: 'No weapon',
    second: 'No second weapon',
    vest: 'No armor',
    suit: 'Their own clothes',
    over: 'No hood',
    head: 'Nothing on the head',
    eyes: 'Nothing on the eyes',
    belt: 'Only their own belt',
    back: 'No pack',
    radio: 'No radio',
  },
  KL_BAG = ['charge', 'nade', 'smoke', 'trip', 'hatchet', 'fellaxe'],
  KL_PACK = ['food', 'batt', 'meds'];
// The kinds of ammunition this person's gun takes, best first. One shared kind for now: only this and klName, klDoes and klPic change when each weapon has its own
const klKinds = p => ['ammo'];
const klCap = s => s[0].toUpperCase() + s.slice(1),
  klFirst = id => P(id).name.split(' ')[0],
  klUnit = w => (w === 'shotgun' ? 'shells' : w === 'bow' ? 'arrows' : 'rounds'),
  klGun = k => klCap(WEAPONS[k].name),
  // what one of something is called. mags: what goes in this person's gun
  klName = (k, p) =>
    klCap(
      k === 'mags' || (k === 'ammo' && p && gunPer(p))
        ? WEAPONS[p.weapon].pack[0]
        : KL_NAME[k]
          ? KL_NAME[k][0]
          : WEARS[k]
            ? WEARS[k].name
            : GEAR[k]
              ? GEAR[k].name
              : k,
    ),
  klDoes = (k, p) =>
    k === 'mags' || (k === 'ammo' && p && gunPer(p)) ? `${gunPer(p)} ${klUnit(p.weapon)}` : KL_NAME[k] ? KL_NAME[k][2] : WEARS[k] ? WEARS[k].does : '',
  // which picture: a name in items-data.js, so mag_m4 is asked for as mag_ar15. A gun has the name of the gun
  klPic = (k, p) => {
    const w = p && p.weapon;
    if (k !== 'mags' && !(k === 'ammo' && w && w !== 'none')) return k;
    return w === 'bow' ? 'arrows' : 'mag_' + (w === 'm4' ? 'ar15' : w);
  },
  klTeam = who => G.teams.find(t => t.people.includes(who)),
  klHome = t => atCamp(t) && !t.away,
  klFoot = t => typeof F !== 'undefined' && !!F.t && F.t === t && !F.range,
  // away from camp, on the map, the player knows only what was last reported: nothing of what is in their packs
  klSure = t => klHome(t) || klFoot(t),
  klSame = (a, b) => !!a && !!b && a.k === b.k && a.at === b.at && a.x === b.x && a.y === b.y,
  klSlotOf = (k, s) =>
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
            : '';

// ---- What is shown ----
// [what is in a slot now, what else could go there, '' for taking it off]
function klSlot(t, p, s) {
  const g = gearOf(t),
    home = klHome(t),
    hands = klSure(t);
  let now,
    L = [];
  if (s === 'gun') {
    now = p.weapon === 'none' ? '' : p.weapon;
    if (home) L = Object.keys(WEAPONS).filter(k => k !== p.weapon && g[k] > 0);
  } else if (s === 'second') {
    now = p.second ? p.second.weapon : '';
    if (hands && p.weapon !== 'none') L = QUIET.second.filter(w => w !== now && w !== p.weapon && g[w] > 0);
    if (hands && now) L.push('');
  } else if (s === 'vest') {
    now = p.armor > 0 ? vestOf(p) : '';
    if (home) L = ['vest', 'soft'].filter(k => k !== now && g[k] > 0);
    if (home && now) L.push('');
  } else if (s === 'radio') {
    now = t.radio || '';
    if (home) L = ['ham', 'frs'].filter(k => k !== now && G.camp.radios[k] > 0);
    if (home && now) L.push('');
  } else {
    now = wornIn(p, s) || '';
    if (hands) L = Object.keys(WEARS).filter(k => WEARS[k].slot === s && k !== now && g[k] > 0);
    if (hands && now) L.push('');
  }
  const word = k =>
      !k ? KL_NONE[s] : s === 'gun' || s === 'second' ? klGun(k) : s === 'radio' ? (k === 'frs' ? 'Walkie-talkie' : klCap(RADIO[k].name)) : klName(k, p),
    one = k => ({
      k,
      name: word(k),
      does: !k ? '' : s === 'gun' || s === 'second' ? klCap(AMMO[GUNS[k].ammo].name) : s === 'radio' ? 'For the whole group' : klDoes(k, p),
    });
  return { slot: s, title: KL_SLOTS[s], now: one(now), options: L.map(one) };
}
const klThing = (q, p, k = q.k) => ({
  k: q.k,
  as: k,
  at: q.at,
  x: q.x,
  y: q.y,
  w: q.w,
  h: q.h,
  r: q.r || 0,
  name: klName(k, p),
  does: klDoes(k, p),
  pic: klPic(k, p),
  lb: poundsOf(k === 'mags' ? (p.weapon === 'bow' ? 'arrows' : 'ammo') : k),
  slot: klSlotOf(k),
});
const klGrid = g => ({ at: g.at, name: g.name, w: g.w, h: g.h });
// The stores at camp, for this person
function klStores(t, p) {
  const c = G.camp,
    one = (k, n, ok) => {
      const [w, h] = sizeOf(k === 'ammo' ? 'mags' : k, p);
      return { k, n: Math.max(0, Math.floor(n)), ok: n > 0 && ok, name: klName(k, p), does: klDoes(k, p), pic: klPic(k, p), w, h, slot: klSlotOf(k) };
    },
    bag = (k, n) => (n > 0 ? [one(k, n, canTake(t, p, k))] : []);
  return {
    pack: [
      ...KL_PACK.map(k => one(k, spare(k, p), canTake(t, p, k))),
      ...klKinds(p).map(k => one(k, spare(k, p), !!gunPer(p) && canTake(t, p, k))),
      ...bag('decoy', c.decoys),
      ...bag('rep', c.reps),
      ...bag('ham', c.radios.ham),
      ...bag('scanner', +!!c.scanner),
      ...KL_BAG.flatMap(k => bag(k, c.gear[k])),
    ],
    wear: [...Object.keys(WEAPONS), 'vest', 'soft', ...Object.keys(WEARS)].filter(k => c.gear[k] > 0).map(k => one(k, c.gear[k], true)),
  };
}
// The body, desk or shelf that is being gone through. Its bags are shut until opened, and a shut one says nothing of what is in it
function klBody(t, p) {
  const b = klFoot(t) && F.loot;
  if (!b) return null;
  const L = bodyLayout(b, p),
    who = b.house ? p : { weapon: b.w && WEAPONS[b.w] ? b.w : 'ak' };
  return {
    house: !!b.house,
    empty: lootEmpty(b),
    bags: L.grids.map(g => ({
      ...klGrid(g),
      open: !!b.open[g.at],
      things: b.open[g.at] ? L.put.filter(q => q.at === g.at).map(q => klThing(q, who, q.as)) : [],
    })),
  };
}
function kitState(who) {
  const t = klTeam(who),
    p = t && P(who);
  if (!p) return null;
  const home = klHome(t),
    sure = klSure(t),
    per = gunPer(p),
    s = {
      who,
      name: p.name,
      people: t.people.map(id => ({ id, name: klFirst(id) })),
      home,
      foot: klFoot(t),
      known: sure,
      busy: !!inFight(t),
      slots: Object.keys(KL_SLOTS).map(k => klSlot(t, p, k)),
      grids: [],
      things: [],
      out: [],
      belt: [],
      stores: home ? klStores(t, p) : null,
      body: klBody(t, p),
    };
  if (!sure) return { ...s, say: 'You will know what is left in their pack when you next hear from them.' };
  const L = layout(t),
    o = L.on[who],
    mags = home ? p.pack.ammo : Math.ceil(p.ammo / (per || 1)),
    can = canFor(p.weapon),
    lb = wornPounds(p) + Object.keys(o.has).reduce((n, k) => n + o.has[k] * poundsOf(k), 0) + (t.radio && t.people[0] === who ? poundsOf(t.radio) : 0),
    list = q => Object.keys(q).map(k => ({ k, n: q[k], name: klName(k, p) }));
  return {
    ...s,
    grids: o.grids.map(klGrid),
    things: o.put.map(q => klThing(q, p)),
    out: list(o.out), // does not fit anywhere
    truck: list(L.over), // rides in the truck
    // one magazine or box at a time, so that a half-used one shows
    belt: per ? Array.from({ length: Math.min(mags, usualAmmo(p.weapon)) }, (_, i) => (home ? per : Math.max(0, Math.min(per, p.ammo - i * per)))) : [],
    mag: per ? { name: klName('mags', p), pic: klPic('mags', p), per, unit: klUnit(p.weapon), usual: usualAmmo(p.weapon) } : null,
    ammo: p.ammo,
    sight: sightName(p),
    can: can ? { on: !!p.can, may: !!p.can || gearOf(t)[can] > 0 } : null,
    armor: p.armor > 0 ? Math.round(p.armor) : 0,
    lb: Math.round(lb),
    easy: CARRY.easy,
    slower: Math.round((1 - burden(t)) * 100), // percent, for the whole group
    rides: !!t.truck,
  };
}

// ---- What can be done ----
// what.do is one of:
//   move  { thing, to }   to: { at, x, y, r } in the same person's squares
//   turn  { thing }
//   give  { thing, whom } to another in the group
//   take  { k, to? }      one from the stores, into these squares or wherever it fits
//   back  { thing } or { k: 'ammo' } back to the stores
//   put   { slot, k }     wear it or take it in hand; k '' takes it off
//   can   { on }          the suppressor
//   open  { at }          opens or shuts one bag of the body
//   loot  { k, at, to?, whom? }  from the body into the squares
//   lootwear { k, at, slot }     from the body straight on
//   leave { thing }       lays one of theirs down by the body
//   shut                  done with the body
const KL_DO = {
  move: (t, p, a) => moveThing(t, p, a.thing, p, a.to),
  turn: (t, p, a) => turnThing(t, p, { ...a.thing, r: a.thing.r || 0 }),
  give: (t, p, a) => (t.people.includes(a.whom) && a.whom !== p.id ? moveThing(t, p, a.thing, P(a.whom)) : 'They are not here.'),
  take(t, p, a) {
    if (!klHome(t)) return 'Only at camp.';
    if (!klStores(t, p).pack.some(q => q.k === a.k && q.n > 0)) return 'There is no more of that in the stores.';
    return a.to ? packAt(t, p, a.k, a.to) : a.k in p.pack ? packOne(t, p, a.k, 1) : packBag(t, p, a.k);
  },
  back(t, p, a) {
    if (!klHome(t)) return 'Only at camp.';
    const k = a.thing ? (a.thing.k === 'mags' ? 'ammo' : a.thing.k) : a.k;
    if (a.thing && !layout(t).on[p.id].put.some(q => klSame(q, a.thing))) return 'It is not there any more.';
    if (!(k in p.pack)) return void backBag(t, k);
    if (!(p.pack[k] > 0)) return 'It is not there any more.';
    if (a.thing) {
      // the very one that was picked, not another of its kind
      keepSpots(t);
      p.spots = p.spots.filter(q => !klSame(q, a.thing));
    }
    return packOne(t, p, k, -1);
  },
  put(t, p, a) {
    const s = klSlot(t, p, a.slot),
      k = a.k || '';
    if (s.now.k === k) return null;
    if (['gun', 'vest', 'radio'].includes(a.slot) && !klHome(t)) return 'That can only be changed at camp.';
    if (!s.options.some(q => q.k === k)) return k ? 'There is none to take.' : 'That stays on.';
    if (a.slot === 'gun') return void giveWeapon(t, p, k);
    if (a.slot === 'second') return giveSecond(t, p, k);
    if (a.slot === 'vest') return void giveVest(t, p, k);
    if (a.slot === 'radio') return void giveRadio(t, k || null);
    return wearIt(t, p, a.slot, k || null);
  },
  can: (t, p, a) => fitCan(t, p, a.on),
  open(t, p, a) {
    F.loot.open[a.at] = !F.loot.open[a.at];
  },
  loot: (t, p, a) => bodyTake(t, a.whom && t.people.includes(a.whom) ? P(a.whom) : p, F.loot, a.k, a.to || null, a.at),
  lootwear: (t, p, a) => bodyWear(t, p, F.loot, a.k, a.slot, a.at),
  leave: (t, p, a) => bodyLeave(t, p, F.loot, a.thing),
  shut: () => void bodyShut(),
};
function kitDo(who, a) {
  const t = klTeam(who),
    p = t && P(who);
  if (!p || !Object.hasOwn(KL_DO, a.do)) return 'That cannot be done.';
  if (!klSure(t)) return 'They are too far away.';
  if (['open', 'loot', 'lootwear', 'leave', 'shut'].includes(a.do)) {
    if (!klFoot(t) || !F.loot) return 'It is not there any more.';
    // nothing out of a bag that is still shut
    if ((a.do === 'loot' || a.do === 'lootwear') && !F.loot.open[a.at]) return 'Open it first.';
  }
  const guns = Object.fromEntries(t.people.map(i => [i, P(i).weapon])),
    no = KL_DO[a.do](t, p, a) || '';
  if (!no) klSync(t, guns);
  return no;
}
// On foot the figures hold their own magazine and armor: they follow what the person has now
function klSync(t, guns) {
  if (!klFoot(t)) return;
  for (const m of F.men) {
    const p = t.people.includes(m.id) && P(m.id);
    if (!p) continue;
    const full = GUNS[p.weapon].mag || 0;
    if (guns[m.id] !== p.weapon) Object.assign(m, { rel: 0, mag: Math.min(p.ammo, full) });
    else m.mag = Math.min(m.mag || 0, p.ammo);
    m.ar = p.armor || 0;
    m.lv = p.lv || LOOT.vestLv;
  }
}
// Whether k (w and h as sizeOf has it) goes in these squares. thing: what is being moved, whose own squares count as free
function kitFits(who, k, to, thing) {
  const t = klTeam(who),
    p = t && P(who);
  if (!p) return false;
  const g = layout(t).on[who].grids.find(q => q.at === to.at),
    [a, b] = sizeOf(k === 'ammo' ? 'mags' : k, p),
    [w, h] = to.r ? [b, a] : [a, b];
  if (!g || !w) return false;
  if (thing && thing.at === to.at) {
    const [c, d] = thing.r ? [b, a] : [a, b];
    for (let y = thing.y; y < thing.y + d; y++) g.rows[y] &= ~(((1 << c) - 1) << thing.x);
  }
  return freeAt(g, to.x, to.y, w, h);
}
