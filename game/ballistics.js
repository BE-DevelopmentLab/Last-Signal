// What a bullet does: how it slows and drops, what stops it, what armor does, and where it lands. No screen and no game state, so it can be tested alone.
// The flight maths is Brad's Celestial Ballistics solver (web/solver.js), cut down to still air and a level shot.
const AIR = { density: 1.225, sound: 340.3 }; // standard sea-level air, as ammunition makers' tables use
const FPS = 0.3048,
  BSTEP = 5,
  BMAX = 700;
// G1 standard drag: Mach number, drag coefficient
// prettier-ignore
const G1 = [0,.2629,.05,.2558,.1,.2487,.15,.2413,.2,.2344,.25,.2278,.3,.2214,.35,.2155,.4,.2104,.45,.2061,.5,.2032,.55,.202,
  .6,.2034,.7,.2165,.725,.223,.75,.2313,.775,.2417,.8,.2546,.825,.2706,.85,.2901,.875,.3136,.9,.3415,.925,.3734,.95,.4084,
  .975,.4448,1,.4805,1.025,.5136,1.05,.5427,1.075,.5677,1.1,.5883,1.125,.6053,1.15,.6191,1.2,.6393,1.25,.6518,1.3,.6589,
  1.35,.6621,1.4,.6625,1.45,.6607,1.5,.6573,1.55,.6528,1.6,.6474,1.65,.6413,1.7,.6347,1.75,.628,1.8,.621,1.85,.6141,
  1.9,.6072,1.95,.6003,2,.5934,2.05,.5867,2.1,.5804,2.15,.5743,2.2,.5685,2.25,.563,2.3,.5577,2.35,.5527,2.4,.5481,
  2.45,.5438,2.5,.5397,2.6,.5325,2.7,.5264,2.8,.5211,2.9,.5168,3,.5133,3.1,.5105,3.2,.5084,3.3,.5067,3.4,.5054,3.5,.504];
function dragG1(mach) {
  let i = 2;
  while (i < G1.length - 2 && G1[i] < mach) i += 2;
  const f = Math.min(1, (mach - G1[i - 2]) / (G1[i] - G1[i - 2]));
  return G1[i - 1] + f * (G1[i + 1] - G1[i - 1]);
}
// Flown once for each round, then looked up. y is the drop below the bore line
const flights = {};
function flight(id) {
  if (flights[id]) return flights[id];
  const a = AMMO[id],
    k0 = ((Math.PI / 8) * AIR.density) / (a.bc * 703.0696),
    der = s => {
      const v = Math.hypot(s[2], s[3]),
        k = k0 * dragG1(v / AIR.sound) * v;
      return [s[2], s[3], -k * s[2], -k * s[3] - 9.80665];
    },
    adv = (s, d, h) => s.map((v, i) => v + d[i] * h),
    out = [{ v: a.fps * FPS, y: 0, t: 0 }];
  let s = [0, 0, a.fps * FPS, 0],
    t = 0;
  while (out.length <= BMAX / BSTEP && t < 15) {
    // an arrow falls to the ground long before that
    const p = s,
      h = 0.001,
      k1 = der(s),
      k2 = der(adv(s, k1, h / 2)),
      k3 = der(adv(s, k2, h / 2)),
      k4 = der(adv(s, k3, h));
    s = s.map((v, i) => v + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    t += h;
    const x = out.length * BSTEP;
    if (s[0] >= x) {
      const f = (x - p[0]) / (s[0] - p[0]);
      out.push({ v: Math.hypot(p[2] + f * (s[2] - p[2]), p[3] + f * (s[3] - p[3])), y: p[1] + f * (s[1] - p[1]), t: t - h + f * h });
    }
  }
  return (flights[id] = out);
}
function flown(id, d) {
  const T = flight(id),
    q = Math.min(Math.max(d, 0) / BSTEP, T.length - 1.001),
    i = Math.floor(q),
    f = q - i,
    mix = k => T[i][k] + f * (T[i + 1][k] - T[i][k]);
  return { v: mix('v'), y: mix('y'), t: mix('t') };
}
const joules = (id, v) => 0.5 * AMMO[id].gr * 6.479891e-5 * v * v;
// How hard a gun comes back at whoever fires it. What leaves the barrel (the bullet, or all of the shot, and the powder gas behind it) pushes the
// gun back as hard as it was pushed forward, and a heavy gun moves less for the same push. In real units: push in kg m/s, v in m/s (the speed the
// gun comes back at), J in joules (what the shoulder takes), and settle: how many times a second the sights come back by themselves
const RECOILS = {};
function recoilOf(weapon) {
  if (RECOILS[weapon]) return RECOILS[weapon];
  const g = GUNS[weapon] || {},
    f = (typeof FOE_GUNS !== 'undefined' && FOE_GUNS[weapon]) || {},
    a = AMMO[g.ammo || f.ammo];
  if (!a || !(g.mag || f.mag) || a.stuck) return (RECOILS[weapon] = { push: 0, v: 0, J: 0, settle: RECOIL.settle });
  const kg = a.gr * 6.479891e-5 * (g.pellets || 1),
    v0 = a.fps * 0.3048,
    powder = (0.5 * kg * v0 * v0) / RECOIL.heat,
    push = kg * v0 + powder * RECOIL.gas,
    gun = (f.tripod ? RECOIL.tripod : (WEAPONS[weapon] || {}).lb || 8) * 0.4536,
    J = (push * push) / (2 * gun);
  return (RECOILS[weapon] = { push, v: push / gun, J, settle: RECOIL.settle / (1 + J / RECOIL.heavy) });
}
// Where the bullet is against the line of sight at distance d, in metres; below is negative. The sights are true at the round's zero
function pathAt(id, d) {
  const a = AMMO[id],
    z = flown(id, a.zero).y,
    rise = (a.sight - z) / a.zero;
  return flown(id, d).y - a.sight + rise * d;
}

// ---- The body, in real metres: u across from the middle, z up from the ground. side: seen from the side, so narrower and with no plate in the way ----
function zoneAt(u, z, low, side) {
  if (low) {
    if (z < 0) return null;
    if (z < 0.25) return Math.abs(u) < 0.2 ? 'leg' : null;
    z += 0.6;
  }
  const a = Math.abs(u),
    w = side ? 0.13 : 0.17;
  if (z < 0 || z > 1.77) return null;
  if (z > 1.47) return a < 0.09 ? 'head' : null;
  if (((u - (side ? 0 : 0.02)) / 0.05) ** 2 + ((z - 1.3) / 0.06) ** 2 < 1) return 'heart';
  if (z > 0.85) return a < w ? (z > 1.15 ? 'chest' : 'belly') : !side && a < 0.26 ? 'arm' : null;
  return a < w ? 'leg' : null;
}
// Is this spot behind the armor? A plate is 25 by 30 cm. low: the body is folded down by 60 cm
function covered(lv, u, z, low, side) {
  if (!lv || (low && z < 0.25)) return false;
  if (low) z += 0.6;
  return NIJ[lv].plate ? !side && Math.abs(u) < 0.127 && z > 1.08 && z < 1.4 : Math.abs(u) < 0.17 && z > 0.9 && z < 1.45;
}
// One bullet reaching a person. vest: { lv, left } with left from 1 (new) to 0 (beaten), or null. Returns what happened and never changes anything.
function strike(id, v, u, z, { low = false, side = false, vest = null, helm = false } = {}) {
  const zone = zoneAt(u, z, low, side);
  if (!zone) return null;
  const a = AMMO[id],
    E = joules(id, v),
    W = WOUND[zone],
    r = { zone, E, stopped: false, broke: false, fatal: false, dmg: 0, bleed: 0, left: vest ? vest.left : 0 };
  if (vest && vest.left > 0 && covered(vest.lv, u, z, low, side)) {
    const N = NIJ[vest.lv];
    r.left = Math.max(0, vest.left - (E * (N.plate ? a.crack : 1)) / N.joules);
    r.broke = !r.left;
    if (a.cls <= vest.lv) {
      r.stopped = true;
      r.dmg = Math.sqrt(E) * WOUND.blunt;
      return r;
    }
  }
  if (helm && zone === 'head' && a.cls <= 2) return Object.assign(r, { stopped: true, helm: true, dmg: Math.sqrt(E) * WOUND.blunt * 1.5 });
  if (W.fatal) {
    r.fatal = true;
    r.dmg = 100;
    return r;
  }
  r.dmg = Math.sqrt(r.left < (vest ? vest.left : 0) ? E * 0.6 : E) * W.hurt * (a.cut || 1); // armor that is beaten still takes something out of it
  r.bleed = W.limb ? 0 : r.dmg * W.bleed;
  return r;
}
