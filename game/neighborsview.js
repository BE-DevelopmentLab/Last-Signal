// How the people of the towns and those at camp look while they go about their day (the rules are in neighbors.js): arms at work, the tools in their
// hands, what they work on, what they say over their heads, and the panel for talking with them.
// Arms are posed in the space of a person's upper body: 10 to the metre, x to their left, y up from the hips, z ahead.
const LIMB = { out: [0.55, -1, -0.5] };
const Q0 = new THREE.Quaternion(),
  Q1 = new THREE.Quaternion(),
  Q2 = new THREE.Quaternion(),
  A0 = new THREE.Vector3(),
  A1 = new THREE.Vector3(),
  A2 = new THREE.Vector3(),
  A3 = new THREE.Vector3(),
  AXIS = new THREE.Vector3(0, 1, 0);
// The bones of a model that move here, with how they rest
function bonesOf(g) {
  if (g.limbs !== undefined) return g.limbs;
  const by = g.bones;
  if (!by) return (g.limbs = null); // drawn in code: the arms are one piece with the body
  const L = {};
  for (const q of ['r', 'l']) {
    const a = by['upperarm_' + q],
      f = by['forearm_' + q],
      h = by['hand_' + q];
    L[q] = {
      a,
      f,
      a0: a.quaternion.clone(),
      f0: f.quaternion.clone(),
      a1: new THREE.Quaternion(),
      f1: new THREE.Quaternion(),
      h1: new THREE.Quaternion(),
      l1: f.position.length() * 10,
      l2: h.position.length() * 10,
      h,
    };
  }
  return (g.limbs = L);
}
// The turn of a bone's parent, seen from the upper body
function turnUnder(o, top, out) {
  out.identity();
  for (let p = o.parent; p && p !== top; p = p.parent) out.premultiply(p.quaternion);
  return out;
}
function aimBone(b, rest, way, top) {
  turnUnder(b, top, Q0);
  A3.copy(AXIS).applyQuaternion(Q1.copy(Q0).multiply(rest)); // the way it points at rest
  Q2.setFromUnitVectors(A3, way).multiply(Q1);
  b.quaternion.copy(Q0.invert().multiply(Q2));
}
// Puts one hand at a spot, with the elbow down and out. k: how much of the way, from wherever the arm was
function reachFor(g, side, to, k) {
  const L = g.limbs[side],
    s = side === 'r' ? -1 : 1,
    d = A1.copy(to).sub(g.top.worldToLocal(L.a.getWorldPosition(A0))),
    far = Math.min(d.length(), (L.l1 + L.l2) * 0.985);
  d.normalize();
  const x = (L.l1 * L.l1 - L.l2 * L.l2 + far * far) / (2 * far),
    o = A2.set(LIMB.out[0] * s, LIMB.out[1], LIMB.out[2]);
  o.addScaledVector(d, -o.dot(d)).normalize();
  const elbow = o.multiplyScalar(Math.sqrt(Math.max(0, L.l1 * L.l1 - x * x))).addScaledVector(d, x),
    up_ = elbow.clone().normalize(),
    down = d.clone().multiplyScalar(far).sub(elbow).normalize();
  L.a1.copy(L.a.quaternion);
  L.f1.copy(L.f.quaternion);
  aimBone(L.a, L.a0, up_, g.top);
  aimBone(L.f, L.f0, down, g.top);
  if (k < 1) {
    L.a.quaternion.copy(Q1.copy(L.a1).slerp(Q2.copy(L.a.quaternion), k));
    L.f.quaternion.copy(Q1.copy(L.f1).slerp(Q2.copy(L.f.quaternion), k));
  }
}
// The middle of a palm, seen from the upper body
function palmAt(g, side, out) {
  const h = g.limbs[side].h;
  h.updateWorldMatrix(true, false);
  return g.top.worldToLocal(h.localToWorld(out.set(0, 0.075, 0)));
}
const to_ = new THREE.Vector3(),
  aim_ = new THREE.Vector3();
// Closes a hand round a handle that points along `dir`: the fingers go across it, as near to the way the forearm points as they can
function gripOn(g, side, dir, k) {
  const L = g.limbs[side],
    up_ = turnUnder(L.h, g.top, Q0),
    arm = A2.copy(AXIS).applyQuaternion(up_), // a bone points along its own y
    d = A1.set(...dir).normalize(),
    n = A0.copy(arm)
      .addScaledVector(d, -arm.dot(d) * 0.75)
      .normalize(),
    was = Q1.copy(up_).multiply(L.h.quaternion);
  A3.copy(AXIS).applyQuaternion(was);
  was.premultiply(Q2.setFromUnitVectors(A3, n));
  L.h.quaternion.slerp(up_.invert().multiply(was), k);
}

// Tools, each with its handle along y and the hand at 0
const TOOLS = {
  axe(g) {
    part(g, new THREE.CylinderGeometry(0.16, 0.18, 7.6, 7), surf('plank', '#b08d5c'), 0, 1.6, 0);
    part(g, slab(0.5, 1.5, 2.6), surf('metal', '#8b8f92'), 0, 4.9, 0.8);
  },
  hoe(g) {
    part(g, new THREE.CylinderGeometry(0.15, 0.17, 13, 7), surf('plank', '#a88a60'), 0, 3, 0);
    part(g, slab(1.8, 0.2, 1.4), surf('metal', '#6f7274'), 0, 9.4, 0.7);
  },
  broom(g) {
    part(g, new THREE.CylinderGeometry(0.15, 0.15, 12, 7), surf('plank', '#a88a60'), 0, 2.4, 0);
    part(g, new THREE.CylinderGeometry(0.45, 1, 2.6, 8), surf('canvas', '#b99a52'), 0, 9.2, 0);
  },
  hammer(g) {
    part(g, new THREE.CylinderGeometry(0.15, 0.17, 3, 7), surf('plank', '#b08d5c'), 0, 0.7, 0);
    part(g, slab(0.55, 0.6, 1.7), surf('metal', '#6f7274'), 0, 2.3, 0.1);
  },
  bucket(g) {
    // hangs from the hand
    part(g, new THREE.CylinderGeometry(1.35, 1.05, 2.4, 14), surf('metal', '#a3a7a6'), 0, -3.4, 0);
    const h = part(g, new THREE.TorusGeometry(1.3, 0.08, 5, 14, Math.PI), flat('#55585a'), 0, -2.2, 0);
    h.scale.y = 1.5;
  },
  cloth: g => part(g, slab(3, 3.6, 0.2), surf('canvas', '#a9a08a'), 0, -1.6, 0),
  rag: g => part(g, slab(1.1, 0.25, 1.1), surf('canvas', '#8f8772'), 0, 0, 0),
  ladle: g => part(g, new THREE.CylinderGeometry(0.12, 0.2, 5, 6), surf('plank', '#a88a60'), 0, 1.6, 0),
};
function toolFor(g, name) {
  g.tools = g.tools || {};
  if (name && !g.tools[name]) {
    const o = new THREE.Group();
    TOOLS[name](o);
    weld(o);
    g.top.add((g.tools[name] = o));
  }
  for (const k in g.tools) g.tools[k].visible = k === name;
  return name ? g.tools[name] : null;
}
const swing = (s, every) => ((s / every) % 1) * 6.2832;
// What each job looks like at a moment s: both hands, how far they bend, the tool and which way it points from the right hand
const POSE = {
  chop(s) {
    // slowly up, fast down, and a breath in between
    const k = (s / 2.1) % 1,
      u = k < 0.5 ? sstep(0, 0.5, k) : k < 0.62 ? 1 - ((k - 0.5) / 0.12) ** 2 : 0,
      y = lerp(3.3, 9.4, u),
      z = lerp(4.4, 1.6, u);
    return {
      r: [-0.5, y, z],
      l: [0.5, y - 0.9 * (1 - u), z - 0.9],
      bend: lerp(0.42, -0.12, u),
      tool: 'axe',
      both: -1.3,
      dir: [0, lerp(-0.2, 0.7, u), lerp(1, -0.7, u)],
    };
  },
  hoe(s) {
    const a = swing(s, 1.5),
      z = 3.2 + Math.sin(a) * 1.1,
      y = 3.6 + Math.max(0, Math.cos(a)) * 0.9;
    return { r: [-0.9, y, z], l: [0.6, y + 1.7, z - 1.9], bend: 0.38 + Math.sin(a) * 0.05, tool: 'hoe', both: -2.9, dir: [0.1, -0.86, 0.62] };
  },
  sweep(s) {
    const x = Math.sin(swing(s, 1.4));
    return { r: [-0.6 + x * 0.9, 3.3, 3], l: [0.5 + x * 0.4, 5.6, 2.1], bend: 0.14, turn: x * 0.16, tool: 'broom', both: -2.9, dir: [x * 0.35, -0.95, 0.42] };
  },
  hang(s) {
    // down to the basket every few seconds, then up to the line
    const k = (s / 6) % 1,
      u = sstep(0.05, 0.22, k) * (1 - sstep(0.86, 1, k)),
      w = Math.sin(s * 5) * 0.2 * u;
    return {
      r: [-1.2 - w, lerp(0.6, 9.2, u), lerp(4, 3, u)],
      l: [1.2 + w, lerp(0.6, 9.2, u), lerp(4, 3, u)],
      bend: lerp(0.85, 0, u),
      tool: k > 0.8 ? null : 'cloth',
      dir: [0, 1, 0],
    };
  },
  mend(s) {
    const k = (s / 0.75) % 1,
      up_ = (s % 6 < 4.2 ? 1 : 0) * (k < 0.6 ? sstep(0, 0.6, k) : 1 - (k - 0.6) / 0.4);
    return { r: [-0.7, 4.2 + up_ * 2.3, 3.6 - up_ * 0.6], l: [0.8, 4, 4.2], bend: 0.12, tool: 'hammer', dir: [0, 0.35 + up_ * 0.6, 0.9 - up_ * 0.5] };
  },
  water: s => ({ r: [-1.1, 0.6 + Math.sin(s * 1.6) * 0.5, 4], l: [1.1, 1.6, 3.4], bend: 0.5, tool: 'bucket', dir: [0, 1, 0] }),
  pour: s => ({ r: [-1.2, 3.4, 3.2], l: [0.4, 2.6, 3.8], bend: 0.35, tool: 'bucket', dir: [0, 0.3, -0.9] }),
  carry: () => ({ r: [-2.7, 1.7, 0.3], l: null, lean: 0.07, tool: 'bucket', dir: [0, 1, 0] }),
  read: s => ({ r: s % 9 < 3 ? [-0.7, 7.6 + Math.sin(s) * 0.4, 4] : [-0.9, 2.6, 2], l: [1, 2.6, 2], bend: 0.05 }),
  queue: s => ({ r: [0.9, 4.5, 2.1], l: [-0.8, 4.1, 2.3], bend: 0.04, turn: Math.sin(s * 0.5) * 0.25 }),
  stand: s => ({ r: [0.9, 4.5, 2.1], l: [-0.8, 4.1, 2.3], turn: Math.sin(s * 0.35) * 0.5 }),
  grave: () => ({ r: [-0.35, 2.4, 2.6], l: [0.35, 2.5, 2.6], bend: 0.2 }),
  sit: s => ({ r: [-1, 1.7, 3.6], l: [1, 1.7, 3.6], bend: 0.25, turn: Math.sin(s * 0.3) * 0.3, sit: true }),
  clean: s => ({ r: [-0.6 + Math.sin(s * 5) * 0.8, 3.1, 3.4], l: [1.2, 2.8, 3.2], bend: 0.3, sit: true, tool: 'rag', dir: [0, 1, 0] }),
  cook: s => ({ r: [-0.5 + Math.cos(s * 2) * 0.5, 3.4, 3.9 + Math.sin(s * 2) * 0.5], l: [1.4, 1.8, 2.6], bend: 0.25, tool: 'ladle', dir: [0, -0.8, 0.6] }),
  radio: s => ({ r: [-1, 3 + Math.max(0, Math.sin(s * 9)) * 0.15, 3.9], l: [1.5, 7.4, 1.4], bend: 0.12, sit: true }),
  // talking: a hand goes up now and then. fear: arms over the head
  talk: s => ({ r: [-1.5, 3.7 + Math.sin(s * 2.3) * 0.9, 3 + Math.sin(s * 3.1) * 0.5], l: s % 5 < 2 ? [1.5, 3.4 + Math.sin(s * 2.7) * 0.6, 3] : null }),
  fear: () => ({ r: [-0.8, 8.4, 1.4], l: [0.8, 8.4, 1.4], bend: 0.5 }),
};
function poseOf(m) {
  if (m.down) return null;
  if (m.fear > LIVES.s && !m.path.length) return 'fear';
  if (m.say && m.say.till > LIVES.s && !m.path.length) return 'talk';
  if (m.carry) return m.path.length ? 'carry' : m.job;
  if (m.path.length || m.chat || (F.talk && F.talk.m === m) || (m.held > 0 && m.held < 6)) return null;
  return POSE[m.job] ? m.job : null;
}
// What someone's job asks of their body at this moment, and how far into it they are (k). putPerson hands it on to gait.js
function workOf(m, dt) {
  const name = poseOf(m),
    ease = dt ? 1 - Math.exp(-dt * 7) : m.pk == null ? 1 : 0;
  m.seed = m.seed ?? Math.random() * 9;
  // out of one job and into the next: hands go down in between
  if (name !== m.pose && (m.pk || 0) < 0.08) m.pose = name;
  m.pk = lerp(m.pk || 0, name && name === m.pose ? 1 : 0, ease);
  if (!m.pose) return null;
  if (GAIT.on && m.pose === 'talk') return { talk: m.pk }; // the recorded man talks with his own hands
  const q = POSE[m.pose](LIVES.s + m.seed);
  return { q, k: m.pk, bend: q.bend, turn: q.turn, lean: q.lean, sit: q.sit ? 1 : 0 };
}
// Their hands, and what is in them. Called for everyone drawn here, because the figures are shared and may have been somebody else a moment ago
function atWork(g, w, m, dt) {
  const L = bonesOf(g),
    real = GAIT.on && !!L, // gait.js has set the arms and the hips already
    q = w && w.q,
    k = q ? w.k : 0;
  if (real) g.updateMatrixWorld(true);
  else g.top.rotation.z = 0;
  if (L)
    for (const s of ['r', 'l']) {
      if (!real) {
        L[s].a.quaternion.copy(L[s].a0);
        L[s].f.quaternion.copy(L[s].f0);
      }
      if (!q || !q[s] || k <= 0.01) continue;
      const tool = q.tool && q.tool !== 'cloth' && (s === 'r' || q.both);
      // the other hand of a tool held in both is on its handle too
      if (s === 'l' && q.both)
        to_
          .set(...q.dir)
          .setLength(Math.abs(q.both))
          .multiplyScalar(Math.sign(q.both))
          .add(palmAt(g, 'r', A3));
      else to_.set(...q[s]);
      if (!tool) {
        reachFor(g, s, to_, k);
        continue;
      }
      // it is the palm that has to be there, not the wrist
      aim_.copy(to_);
      for (let i = 0; i < 3; i++) {
        L[s].a.quaternion.copy(i ? L[s].a1 : L[s].a.quaternion);
        L[s].f.quaternion.copy(i ? L[s].f1 : L[s].f.quaternion);
        L[s].h.quaternion.copy(i ? L[s].h1 : L[s].h1.copy(L[s].h.quaternion));
        reachFor(g, s, aim_, k);
        gripOn(g, s, q.dir, k);
        aim_.add(A3.copy(to_).sub(palmAt(g, s, A2)));
      }
    }
  const cloth = real && q && q.tool === 'cloth' && k > 0.4; // hangs from both hands: cloth.js
  if (real) {
    g.updateMatrixWorld(true);
    heldCloth(g, m, dt, cloth);
  }
  const tool = toolFor(g, L && q && k > 0.4 && !cloth ? q.tool : null);
  if (tool) {
    const h = L.r.h;
    g.top.updateMatrixWorld(true);
    tool.position.copy(g.top.worldToLocal(h.localToWorld(A0.set(0, 0.075, 0))));
    tool.quaternion.setFromUnitVectors(AXIS, A1.set(...q.dir).normalize());
  }
  if (real || !q) return;
  g.top.rotation.x += (q.bend || 0) * k;
  g.top.rotation.y += (q.turn || 0) * k;
  g.top.rotation.z = (q.lean || 0) * k;
  if (!q.sit) return;
  for (const l of [g.L, g.R]) {
    l.rotation.x = lerp(l.rotation.x, -1.45, k);
    l.k.rotation.x = lerp(l.k.rotation.x, 1.4, k);
  }
  g.position.y -= 4.3 * FIELD.scale * k;
}

// What stands where they work: a block to split wood on, a dug bed, a stool
const WORKS = {
  block(o) {
    part(o, new THREE.CylinderGeometry(1.5, 1.7, 1.8, 12), surf('bark', '#c9b79c'), 0, 0.8, 4.7);
    part(o, new THREE.CylinderGeometry(0.7, 0.7, 1.6, 7), surf('bark', '#d8c8a8'), 0, 2.5, 4.7);
    for (const [x, z, a] of [
      [-2.6, 5, 0.4],
      [2.9, 4.4, 1.3],
      [2.2, 6.3, 2.2],
      [-1.8, 6.6, 2.9],
      [-3.3, 3.2, 1.9],
    ]) {
      const q = part(o, new THREE.CylinderGeometry(0.6, 0.6, 2.4, 5), surf('plank', '#cdb387'), x, 0.5, z);
      q.rotation.set(Math.PI / 2, 0, a);
    }
  },
  garden(o) {
    for (let i = 0; i < 4; i++) {
      const q = part(o, new THREE.CylinderGeometry(0.95, 0.95, 13, 8), flat('#3d2c1d'), 0, -0.25, 3.4 + i * 2.3);
      q.rotation.z = Math.PI / 2;
      q.scale.x = 0.55;
      if (i % 2)
        for (let k = 0; k < 5; k++)
          part(o, new THREE.SphereGeometry(0.62, 7, 5), flat(k % 2 ? '#5d7343' : '#6d8250'), -5 + k * 2.4, 0.5, 3.4 + i * 2.3).scale.y = 0.7;
    }
  },
  stool(o) {
    part(o, new THREE.CylinderGeometry(1.2, 1.35, 3.8, 11), surf('bark', '#c9b79c'), 0, 1.9, -0.4);
  },
};
function standWorks(S_) {
  if (S_.g) return;
  S_.g = new THREE.Group();
  for (const q of S_.jobs) {
    if (!q.prop) continue;
    const o = new THREE.Group();
    WORKS[q.prop](o);
    sit(o, q.x, q.y, q.h);
    S_.g.add(o);
  }
  weld(S_.g);
  FG.add(S_.g);
}
const drawnSets = new Set();
function drawNeighbors(dt) {
  const L = lead(),
    t = F.t,
    near = L ? setsNear(L) : [];
  for (const S_ of drawnSets)
    if (!near.includes(S_)) {
      // gone from the rules as well: another game, or the camp has moved
      if (S_.g) S_.g.visible = false;
      if (![...LIVES.sets.values()].includes(S_)) {
        FG.remove(S_.g);
        drawnSets.delete(S_);
      }
    }
  for (const S_ of near) {
    standWorks(S_);
    S_.g.visible = true;
    drawnSets.add(S_);
    for (const m of S_.people) {
      if (m.in || (gone(m) && !m.down)) continue;
      const p = m.id && P(m.id),
        armed = p && m.job === 'guard',
        work = !armed && !m.help ? workOf(m, dt) : null,
        talk = work ? work.talk : 0,
        g = p
          ? putPerson(p.skill, armed ? p.weapon : 'none', m, dt, {
              vest: armed && p.armor > 0,
              ruck: false,
              sight: armed ? sightOf(p) : undefined,
              suit: !!p.suit,
              veil: armed && veilOn(p),
              who: !armed && p.skill === 'volunteer' ? (BLENDER && modelWho(p.skill, p.weapon)) || undefined : undefined,
              talk,
              work: work && work.q ? work : null,
            })
          : putPerson('volunteer', m.help ? m.gun : 'none', m, dt, { ruck: false, who: m.who, talk, work: work && work.q ? work : null });
      if (!armed && !m.help) atWork(g, work, m, dt);
    }
  }
  // groups that stand about somewhere near, on some other errand
  for (const q of G.teams) {
    if (q === t || isIdle(q) || !L || dist(q, L) > 260) continue;
    q.people.forEach((i, n) => {
      const s = slot(n, 0),
        p = P(i);
      putPerson(p.skill, p.weapon, { x: q.x + s.x, y: q.y + s.y, h: headTo(q, G.camp), v: 0, low: q.hide > G.t }, 0, {
        vest: p.armor > 0,
        ruck: p.ruck,
        sight: sightOf(p),
        suit: !!p.suit,
        veil: veilOn(p),
      });
    });
  }
}

// ---- Words over their heads, and the panel ----
function neighborMarks(c, L, at) {
  const T = F.talk;
  for (const S_ of setsNear(L))
    for (const m of S_.people) {
      if (m.in || !m.say || m.say.till < LIVES.s || (T && T.m === m) || dist(m, L) > 150) continue;
      const q = at(m.x, m.y, 11);
      if (!q.ok || q.x < 0 || q.x > V.W || q.y < 50 || q.y > V.H) continue;
      const k = SET.text;
      c.font = `600 ${13 * k}px Overpass, sans-serif`;
      const w = c.measureText(m.say.text).width + 18,
        x = clamp(q.x, w / 2 + 6, V.W - w / 2 - 6);
      c.globalAlpha = clamp((m.say.till - LIVES.s) * 3, 0, 1) * clamp(1.6 - dist(m, L) / 150, 0.35, 1);
      c.fillStyle = 'rgba(12,18,16,.8)';
      c.beginPath();
      c.roundRect(x - w / 2, q.y - 1 - 23 * k, w, 23 * k, 8);
      c.moveTo(q.x - 5, q.y - 1);
      c.lineTo(q.x, q.y + 6);
      c.lineTo(q.x + 5, q.y - 1);
      c.fill();
      c.fillStyle = '#f4f6ee';
      c.fillText(m.say.text, x, q.y - 1 - 7 * k);
      c.globalAlpha = 1;
    }
  talkPanel();
}
let talkBox = null,
  talkShown = null;
function talkPanel() {
  const T = F.talk;
  if (!talkBox) {
    talkBox = document.createElement('div');
    talkBox.id = 'ftalk';
    $('fhud').prepend(talkBox);
    talkBox.addEventListener('click', e => {
      e.stopPropagation(); // the buttons below have a listener of their own on the whole panel
      const b = e.target.closest('button');
      if (!b) return;
      b.blur();
      talkSay(b.dataset.say);
      talkPanel();
    });
  }
  const key = T ? T.m.name + T.n + talkChoices().map(q => q[1]) : '';
  if (key === talkShown) return;
  talkShown = key;
  talkBox.hidden = !T;
  $('fhud').classList.toggle('talking', !!T);
  if (!T) return void (talkBox.innerHTML = '');
  const m = T.m;
  talkBox.innerHTML = `<b>${esc(m.name)}</b><span>${esc(m.town ? PLACE[m.town].name : homeWords('At camp'))}</span><p>${esc(homeWords(T.text))}</p><div class="row">${talkChoices()
    .map(([k, s], i) => `<button data-say="${k}">${i + 1}. ${esc(s)}</button>`)
    .join('')}</div>`;
}
// While you talk, the number keys pick what to say. Escape or walking off ends it
function talkKey(k) {
  if (!F.talk) return false;
  const q = k === 'escape' ? ['bye'] : k >= '1' && k <= '9' ? talkChoices()[k - 1] : null;
  if (!q) return (k >= '1' && k <= '9') || k === 'e';
  talkSay(q[0]);
  return true;
}
