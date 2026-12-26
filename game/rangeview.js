// How the firing range looks: the field, the targets, the card that shows where the last round landed, and its tab in the demo's panel. The rules are in range.js.
const RV = { grp: null, hid: [], cam: null, title: false, card: '' };
const paperPic = q => {
  // a printed target: rings 10 cm apart, with the holes in it
  const n = 512,
    k = n / RANGE.paper,
    X = u => n / 2 + u * k,
    Y = v => n / 2 - v * k,
    draw = c => {
      c.fillStyle = '#e9e4d2';
      c.fillRect(0, 0, n, n);
      for (let r = 5; r > 0; r--) {
        c.fillStyle = r > 2 ? '#e9e4d2' : '#23251f';
        c.strokeStyle = r > 2 ? '#23251f' : '#e9e4d2';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(n / 2, n / 2, r * 0.1 * k, 0, 7);
        c.fill();
        c.stroke();
      }
      c.fillStyle = '#d8452e';
      c.beginPath();
      c.arc(n / 2, n / 2, 8, 0, 7);
      c.fill();
      q.holes.forEach((h, i) => {
        const last = i === q.holes.length - 1;
        c.fillStyle = last ? '#ff5b2e' : '#0b0c0a';
        c.strokeStyle = last ? '#0b0c0a' : '#f6f2e2';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(X(h.u), Y(h.v), h.id === 'bmg' ? 9 : 6, 0, 7);
        c.fill();
        c.stroke();
      });
    };
  return { n, draw };
};
const rangeSign = text =>
  new THREE.MeshBasicMaterial({
    map: texOf(
      cvs(256, 96, c => {
        c.fillStyle = '#e8e3cf';
        c.fillRect(0, 0, 256, 96);
        c.fillStyle = '#1c1f1a';
        c.font = '800 66px Overpass, sans-serif';
        c.textAlign = 'center';
        c.fillText(text, 128, 71);
      }),
      [1, 1],
    ),
  });

const soil = (kind, a, b) => {
  const t = groundTex(kind);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(a, b);
  t.needsUpdate = true;
  return t;
};
function rangeBuild() {
  const o = F.range,
    { x, y } = RANGE.at,
    h = hAt(x, y),
    g = new THREE.Group(),
    grass = lit(new THREE.MeshLambertMaterial({ map: soil('grasses', 70, 70), color: '#b9b28a' }), 'range'),
    earth = lit(new THREE.MeshLambertMaterial({ map: soil('dirt', 6, 3), color: '#a58d6c' }), 'range'),
    put = (geo, mat, x_, up_, y_) => part(g, geo, mat, x_, h + up_, y_),
    wood = surf('plank', '#a58a63');
  const field = put(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), grass, x, 0, y - 300);
  field.castShadow = false;
  const pad = put(
    new THREE.PlaneGeometry(90, 22).rotateX(-Math.PI / 2),
    lit(new THREE.MeshLambertMaterial({ map: soil('dirt', 5, 1), color: '#b5aa94' }), 'range'),
    x,
    0.08,
    y + 4,
  );
  pad.castShadow = false;
  put(slab(90, 0.1, 0.7), flat('#d9d2bd'), x, 0.12, y - 7).castShadow = false; // the line you shoot from
  // the banks: a ridge of earth, as long as its wall
  for (const b of o.walls)
    if (b.kind === 'bank') {
      const long = b.w > b.d,
        geo = new THREE.CylinderGeometry(0.28, 1, 1, 4, 1).rotateY(Math.PI / 4);
      geo.scale((b.w * 2) / 1.414 + (long ? 9 : 0), b.h, (b.d * 2) / 1.414 + (long ? 0 : 22));
      b.o = put(geo, earth, b.x, b.h / 2 - 0.2, b.y);
    }
  // paper on two posts, with the distance over it
  o.papers.forEach(q => {
    const s = RANGE.paper * LIFE,
      mid = AIM.chest * LIFE,
      pic = paperPic(q),
      cv = cvs(pic.n, pic.n, pic.draw),
      map = texOf(cv, [1, 1]),
      size = clamp(q.d / 125, 0.75, 4),
      sign = new THREE.Mesh(new THREE.PlaneGeometry(8 * size, 3 * size), rangeSign(q.d + ' m'));
    q.pic = { cv, map, draw: pic.draw, n: 0 };
    q.wall.o = put(new THREE.BoxGeometry(s, s, 0.3), new THREE.MeshLambertMaterial({ map }), q.x, mid, q.y);
    lit(q.wall.o.material, 'range');
    for (const i of [-1, 1]) put(slab(0.4, mid + s / 2, 0.4), wood, q.x + (i * s) / 2, (mid + s / 2) / 2, q.y - 0.4);
    sign.position.set(q.x, h + mid + s / 2 + 1 + 1.5 * size, q.y);
    g.add(sign);
  });
  for (const c of o.cover) {
    if (c.m === 'car') {
      c.wall.o = vehicle('sedan', RUSTY[3], 'kept');
      sit(c.wall.o, c.x, c.y, 0);
      g.add(c.wall.o);
    } else if (c.m === 'tree') put(new THREE.CylinderGeometry(c.r * 0.96, c.r, 17, 12), surf('bark'), c.x, 8.5, c.y);
    else c.wall.o = put(slab(9, 6.6, 1), c.m === 'hard' ? surf('brick') : surf('plank', '#b9a27c'), c.x, 3.3, c.y);
  }
  // woods all round, so that the field ends somewhere
  const r = mulberry(3),
    tint = new THREE.Color(),
    t = new THREE.Object3D(),
    spots = Array.from({ length: 420 }, (_, i) => {
      const k = i % 6,
        [l, e] = RANGE.side;
      return k < 3
        ? [x + l - 260 + r() * (e - l + 520), y - RANGE.end - 50 - r() * 170]
        : [k === 3 ? x + l - 40 - r() * 150 : x + e + 40 + r() * 150, y + 130 - r() * (RANGE.end + 220)];
    });
  LAND.geo.trees.forEach((L, k) => {
    const A = spots.filter((_, i) => i % LAND.geo.trees.length === k),
      m = new THREE.InstancedMesh(L[1], RL.mat.far, A.length);
    A.forEach(([a, b], i) => {
      const s = treeSize(21 + r() * 7, 10 + r() * 4, k);
      t.position.set(a, h, b);
      t.scale.setScalar(s);
      t.rotation.y = r() * 6.28;
      t.updateMatrix();
      m.setMatrixAt(i, t.matrix);
      m.setColorAt(i, treeTint(tint, k, a, b, r()));
    });
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    m.customDepthMaterial = LAND.farDepth;
    g.add(m);
  });
  scene.add(g);
  return g;
}
// Only the range is drawn while it is open. Called just before the picture is made, after everything else has had its say
function rangeHide() {
  const stay = [RV.grp, FG, sun, sun.target, amb, RL.sky];
  for (const o of scene.children)
    if (!stay.includes(o) && o.visible) {
      if (!RV.hid.includes(o)) RV.hid.push(o);
      o.visible = false;
    }
  RL.peek.uHole.value.z = 0;
  RL.peek.uGrow.value = 1;
  for (const q of F.range.papers) {
    const n = F.range.n * 1e6 + F.range.shots; // the sheet is painted again only when something changed
    if (q.pic.n === n || (!q.holes.length && !q.pic.n)) continue;
    q.pic.n = n;
    q.pic.draw(q.pic.cv.getContext('2d'));
    q.pic.map.needsUpdate = true;
  }
}

function rangeOpen() {
  if (F.range) return;
  if (UI.field) leaveField();
  if (UI.field) return; // in the middle of a fight
  if (UI.room) showRoom(false);
  if (V.flat) $('bFlat').click();
  save();
  RV.title = UI.title;
  if (UI.title) hideTitle();
  RV.cam = { D: V.D, tx: V.tx, ty: V.ty, yaw: V.yaw, pitch: V.pitch, fyaw: V.fyaw, sel: UI.sel, speed: RV.title ? 0 : UI.speed, made: LAND.made };
  topo = topo || paperMap(1400); // drawn from the real valley, before that is flattened
  F.word = null;
  rangeEnter();
  RV.grp = rangeBuild();
  document.body.classList.add('range');
  goWith(G.teams[0]);
  V.fyaw = 0;
  V.fpitch = 0.02;
  V.edge = null;
  F.rule = 'patrol'; // on their feet
  UI.sneak = false;
  F.lamp = true;
  rangeStart();
  hudKey = '';
  toast(
    '<b>Firing range.</b> Hold the right mouse button to aim, left to shoot. [ and ] change the weapon, U fits a suppressor, R reloads. Tab opens the list of weapons, V leaves.',
    9000,
  );
  drawWatch(true);
  fieldHud();
}
// Called at the end of leaveField
function rangeShut() {
  rangeLeave();
  F.word = null;
  $('toast').textContent = '';
  scene.remove(RV.grp);
  RV.grp.traverse(o => {
    if (o.isInstancedMesh) o.dispose();
  });
  for (const q of RV.hid.splice(0)) q.visible = true;
  document.body.classList.remove('range');
  stemReset();
  const { sel, speed, made, ...cam } = RV.cam;
  Object.assign(V, cam);
  UI.sel = sel;
  UI.logN = -1;
  setSpeed(speed);
  if (made !== LAND.made) farWoods(); // the better trees arrived meanwhile and were planted on flat ground
  sync3D();
  drawTop();
  drawLog();
  drawLeft(true);
  drawWatch(true);
  if (RV.title) showTitle('start');
}

// ---- Keys and buttons ----
function rangeKey(k, e) {
  if (k === '[' || k === ']' || k === 'n') nextGun(k === '[' ? -1 : 1);
  else if (k === 'u') fitRangeCan();
  else if (k === 'o') changeSight();
  else if (k === 'j') {
    if (!flipMode(lead())) return true;
  } else if (k === 'y') wearLevel({ 0: 2, 2: 3, 3: 4, 4: 0 }[F.range.lv]);
  else if ('kcfqhp'.includes(k) || (k >= '0' && k <= '9'))
    return true; // nothing to give orders to
  else return false;
  if (!e || !e.repeat)
    toast(
      `<b>${esc(gunName(P(lead().id)))}</b><br>${cap1(sightName(P(lead().id)))}${modeOf(P(lead().id)) ? ', ' + modeOf(P(lead().id)) : ''}${k === 'y' ? `<br>Targets: ${armorName(F.range.lv)}` : ''}`,
      1600,
    );
  drawWatch(true);
  fieldHud();
  return true;
}
const armorName = lv =>
  lv ? NIJ[lv].name.toLowerCase().replace('level ii', 'level II').replace('level iii', 'level III').replace('level iv', 'level IV') : 'no armor';
function rangeClick(b) {
  const d = b.dataset;
  if (d.gun) takeGun(d.gun);
  else if (d.lv) wearLevel(+d.lv);
  else if (d.r === 'can') fitRangeCan();
  else if (d.r === 'sight') changeSight();
  else if (d.r === 'mode') flipMode(lead());
  else if (d.r === 'side') turnTargets();
  else if (d.r === 'night') {
    F.range.night = !F.range.night;
    G.t = (F.range.night ? 22 : 13) * 60;
  } else if (d.r === 'wipe') wipe();
  else if (d.r === 'line') Object.assign(lead(), RANGE.at);
  drawWatch(true);
  fieldHud();
}
// What the last shot did, in words
function shotWords(k) {
  if (!k) return ['No shots yet', ''];
  const m = Math.round(k.d) + ' m',
    force = `${Math.round(k.speed)} m/s, ${Math.round(k.E)} J`,
    many = k.n > 1 ? ` with ${k.n} pellets` : '';
  if (k.kind === 'miss') return ['Miss', k.what ? `Ended in: ${k.what.toLowerCase()}, ${m}` : 'Nothing in the way'];
  if (k.kind === 'paper') {
    const cm = v => Math.abs(Math.round(v * 100)) + ' cm ';
    return [`Paper at ${k.q.d} m${many}`, `${cm(k.v)}${k.v < 0 ? 'low' : 'high'}, ${cm(k.u)}${k.u < 0 ? 'left' : 'right'}. ${force}`];
  }
  const r = k.r,
    end = r.stopped
      ? r.broke
        ? 'armor stopped it and broke'
        : `armor stopped it, ${Math.round(r.left * 100)}% left`
      : r.fatal || k.f.dead
        ? 'down'
        : r.bleed
          ? 'bleeding'
          : 'wounded';
  return [
    `${WOUND[r.zone].name[0].toUpperCase() + WOUND[r.zone].name.slice(1)} at ${m}${many}: ${k.bled ? `bled out after ${k.bled.toFixed(0)} s` : end}`,
    `${k.f.name === 'Soldier' ? '' : k.f.name + '. '}${force}`,
  ];
}
const gunFacts = w => {
  const g = GUNS[w],
    a = AMMO[g.ammo];
  return `${a.name}${g.pellets ? `, ${g.pellets} pellets` : ''}. ${Math.round(a.fps * FPS)} m/s, ${w === 'bow' ? 'one at a time' : `${g.mag} rounds, ${g.select ? 'one shot each press or automatic' : g.auto ? 'automatic' : 'one shot each press'}`}, ${sightName(P(lead().id))}. Sights true at ${a.zero} m`;
};
function rangePanel() {
  const o = F.range,
    p = P(RANGE.who),
    [a, b] = shotWords(o.last),
    q = o.paper,
    s = q && groupOf(q),
    tog = (k, on, text, off) => `<button data-r="${k}" class="${on ? 'on' : ''}" ${off ? 'disabled' : ''}>${text}</button>`;
  return (
    `<div class="guns">${RANGE.list.map(w => `<button class="foe${o.gun === w ? ' sel' : ''}" data-gun="${w}" aria-pressed="${o.gun === w}"><b>${esc(WEAPONS[w].name)}</b><small>${AMMO[GUNS[w].ammo].name}</small></button>`).join('')}</div>` +
    `<p class="small">${esc(gunFacts(o.gun))}</p>` +
    `<div class="row">${tog('can', p.can, 'Suppressor (U)', !canFor(o.gun))}${GUNS[o.gun].sights ? tog('sight', false, 'Other sight (O)') : ''}${GUNS[o.gun].select ? tog('mode', !p.semi, 'Full auto (J)') : ''}${tog('night', o.night, 'Night')}${tog('side', o.side, 'Targets side on')}</div>` +
    `<h3>Armor on the targets (Y)</h3><div class="grp">${[0, 2, 3, 4].map(v => `<button data-lv="${v}" class="${o.lv === v ? 'on' : ''}">${v ? NIJ[v].short : 'None'}</button>`).join('')}</div>` +
    `<h3>Last shot</h3><p><b>${esc(a)}</b><br>${esc(b)}</p>` +
    (s
      ? `<p class="small">Paper at ${q.d} m: ${s.n} ${s.n > 1 ? `holes, ${Math.round(s.wide)} cm apart at most, middle ${Math.abs(Math.round(s.up))} cm ${s.up < 0 ? 'low' : 'high'}` : 'hole'}</p>`
      : '') +
    `<p class="small">${o.shots} shots, ${o.hits} on target</p><div class="row">${tog('wipe', false, 'New targets')}${tog('line', false, 'Back to the line')}</div>`
  );
}
// The words and buttons at the bottom, in place of the ones for leading a group
function rangeHud() {
  const L = lead(),
    p = P(L.id),
    n = chargesOn(L).length,
    h = [
      `<span><b>${esc(gunName(p))}</b> ${L.rel > 0 ? 'reloading' : `<span class="mono">${L.mag}</span> loaded`}${modeOf(p) ? ', ' + modeOf(p) : ''}</span><span class="dim small">[ ] weapon, U suppressor${GUNS[p.weapon].sights ? ', O sight' : ''}${GUNS[p.weapon].select ? ', J semi or auto' : ''}, Y armor, R reload</span><button data-a="panel" class="small">${V.panel ? 'Back to shooting' : 'Weapons and settings'} (Tab)</button>`,
      '',
      `<button data-a="far" class="${V.glass ? 'on' : ''}">Binoculars (B)</button><button data-a="do:charge">Place a charge (G)</button><button data-a="toss:nade">Throw a grenade (I)</button>${F.range.night ? `<button data-a="lamp" class="${F.lamp ? 'on' : ''}">Light (L)</button>` : ''}${n ? '<button data-a="blow">Set off the charge (T)</button>' : ''}<button data-a="map" style="margin-left:auto">Leave the range (V)</button>`,
      '',
    ],
    j = h.map(q => keyWords(q, 'foot')).join('|');
  $('fhud').classList.toggle('open', V.panel);
  document.body.classList.toggle('orders', V.panel);
  document.body.classList.toggle('narrow', V.glass || (!!scoped() && !scopeOf(lead()).window));
  $('fodds').hidden = true;
  $('fbar').hidden = !F.deed;
  if (F.deed) $('fbar').firstChild.style.width = F.deed.at * 100 + '%';
  if (j === hudKey) return;
  hudKey = j;
  ['fstat', 'fmen', 'ford', 'facts'].forEach((id, i) => ($(id).innerHTML = h[i]));
}
// The card in the corner, where the small map is in the game: the paper or the body that was hit last, and where
let bodyPic = null;
function rangeCard() {
  const o = F.range,
    k = o.last,
    key = [o.n, o.shots, k && k.bled, k && k.f && k.f.dead].join();
  if (RV.card === key) return;
  RV.card = key;
  const c = $('fmap').getContext('2d'),
    n = 340;
  c.fillStyle = '#1a211e';
  c.fillRect(0, 0, n, n);
  if (k && k.kind === 'man') {
    // the parts a round can hit, exactly as the rules have them
    const T = 160,
      at = (u, v) => [n / 2 + u * T, n - 28 - v * T],
      side = Math.abs(Math.cos(k.f.h)) < 0.5,
      col = { head: '#c9563f', heart: '#ff4a30', chest: '#a9805c', belly: '#947152', arm: '#6d7a70', leg: '#5f6b62' };
    for (let v = 0; v < 1.78; v += 0.0125)
      for (let u = -0.3; u < 0.3; u += 0.0125) {
        const z = zoneAt(u, v, false, side);
        if (!z) continue;
        const [X, Y] = at(u, v);
        c.fillStyle = k.lv && covered(k.lv, u, v, false, side) && z !== 'heart' ? '#4f6f94' : col[z];
        c.fillRect(X, Y - 2, 2.6, 2.6);
      }
    const [X, Y] = at(k.u, k.v);
    c.fillStyle = '#ffe48a';
    c.strokeStyle = '#111';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(X, Y, 7, 0, 7);
    c.fill();
    c.stroke();
  } else {
    const q = (k && k.q) || o.paper || o.papers[2];
    c.drawImage(cvs(512, 512, paperPic(q).draw), 26, 10, 288, 288);
  }
  c.fillStyle = '#f4f6ee';
  c.font = '700 20px Overpass, sans-serif';
  c.textAlign = 'center';
  c.fillText(!k ? 'Paper at 100 m' : k.kind === 'miss' ? 'Miss' : k.kind === 'paper' ? `Paper at ${k.q.d} m` : `${Math.round(k.d)} m`, n / 2, n - 8);
}
// Under the cross, for a moment: what the last round did on paper. What it did to a person the game says itself
function rangeMarks(c) {
  const k = F.range.last;
  if (k && F.s - k.t < 2.5 && k.kind !== 'miss' && (k.kind === 'paper' || k.r)) halo(c, shotWords(k).join('. '), V.W / 2, V.H - 26, '#f4f6ee', 14);
}
