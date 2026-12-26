// Medicine on foot: held on whoever you look at, or on yourself when you look at nothing else. Numbers in HEAL in data.js.
// Getting up someone who is down, and stopping your own bleeding by standing still, need no medicine: tend in fight.js.
const medsAt = t => Math.floor(t.carry.meds || 0) + (atCamp(t) ? Math.floor(G.camp.meds || 0) : 0),
  // whoever medicine would do any good
  canHeal = m => !m.down && !m.held && (m.hp < HEAL.below || m.bleed > 0 || (P(m.id).wound > 0 && !P(m.id).treated)),
  healSecs = id => (HEAL.secs * (knows(P(id), 'medic') ? HEAL.medic : 1)) / wornBest([P(id)], 'aid');
// What handsNear in hands.js offers. It works in a fight too
function healHands(L, add) {
  if (F.range || L.carry) return;
  const n = medsAt(F.t),
    left = `(hold F), ${n} left`;
  if (n < 1) return;
  for (const m of F.men) {
    const d = m === L ? HEAL.reach : dist(m, L);
    if (canHeal(m) && d <= HEAL.reach)
      add('med:' + m.id, m === L ? `Use medicine on yourself ${left}` : `Give ${first(m.id)} medicine ${left}`, m, d, healSecs(L.id), () => {}, {
        pat: m,
        self: m === L,
        doing: m === L ? 'Using medicine' : `Treating ${first(m.id)}`,
      });
  }
}
// One step of it. Moving, shooting or letting go of the key stops it, and nothing is used up until it is done
function healStep(L, D, moving, dt) {
  const m = D.pat;
  if (
    !(F.tend || D.tap) ||
    moving ||
    F.trigger ||
    F.ride ||
    D.who !== L.id ||
    !F.men.includes(m) ||
    !canHeal(m) ||
    dist(L, m) > HEAL.reach * 1.5 ||
    medsAt(F.t) < 1
  ) {
    F.deed = null;
    return;
  }
  L.low = true;
  D.x = m.x;
  D.y = m.y;
  D.at += dt / D.need;
  if (D.at < 1) return;
  F.deed = null;
  if (F.t.carry.meds >= 1) use(F.t, 'meds', 1);
  else G.camp.meds--;
  const p = P(m.id);
  Object.assign(m, { hp: Math.min(100, m.hp + HEAL.hp), bleed: 0, patch: 0 });
  if (p.wound > 0) p.treated = p.eased = true;
  tell(
    `${m === L ? 'That is better' : `${first(m.id)} is better`}: ${Math.round(m.hp)} of 100.${p.wound > 0 ? ' The wound still needs rest, but it will heal faster now.' : ''} ${medsAt(F.t)} medicine left.`,
  );
}
