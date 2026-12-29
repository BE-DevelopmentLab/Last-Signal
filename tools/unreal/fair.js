// What the player must be able to see to be treated fairly. Loaded after the rule files, in the same script as them.
//   fairView()        grenades on their way or on the ground, clouds of smoke and what has just gone off, for view() to send out. Places in map metres
//   FAIR.folk         while the towns' people are not drawn: nobody can be hit who cannot be seen, and nobody shoots from nowhere
// Set FAIR.folk to true once they are drawn, and all is as in the rules again.
const FAIR = { folk: false, n: 0 };
{
  // bullets ask folkAbout, blasts ask folkHit for those who stood near
  const all = folkAbout,
    hit = folkHit;
  folkAbout = q => (FAIR.folk ? all(q) : []);
  folkHit = (m, ours, dies) => (FAIR.folk ? hit(m, ours, dies) : undefined);
}
const fairId = q => (q.fair_ = q.fair_ || ++FAIR.n); // stays with it for as long as it is there
function fairView() {
  const r3 = v => Math.round(v * 1000) / 1000,
    hand = 1.6; // metres up, where it leaves the hand
  return {
    nades: F.nades
      .filter(n => F.s >= n.t)
      .map(n => {
        const k = n.k || 0,
          up = lerp(hAt(n.x0, n.y0) + hand, hAt(n.x1, n.y1) + 0.06, k) + (9.8 * n.fly * n.fly * k * (1 - k)) / 2;
        // left: seconds until it goes off, once it is down
        return {
          id: fairId(n),
          x: r3(n.x),
          y: r3(n.y),
          z: r3(up),
          smoke: +(n.kind === 'smoke'),
          foe: +!!n.foe,
          down: +!!n.down,
          left: n.down ? r3(Math.max(0, n.fuse - (F.s - n.down))) : -1,
        };
      }),
    // r: how far the cloud reaches now
    smokes: F.smokes.map(s => ({ id: fairId(s), x: r3(s.x), y: r3(s.y), z: r3(hAt(s.x, s.y)), r: r3(smokeSize(s)), age: r3(F.s - s.t) })),
    booms: F.booms
      .filter(b => F.s - b.t < 1.5)
      .map(b => ({ id: fairId(b), x: r3(b.x), y: r3(b.y), z: r3(hAt(b.x, b.y)), age: r3(F.s - b.t), small: +!!b.small })),
  };
}
