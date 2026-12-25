// First person: the chair in the radio tent. Everything on the table and walls is a working part of the radio room.
let TS,
  camT,
  tentHits = [],
  tentTex = {},
  tentL = {},
  tentT = 0;
const TV = { yaw: 0, pitch: -0.12, x: 0, y: 0, k: 0, hover: null, drag: null, look: { yaw: 0, pitch: -0.12 } };
// where the view goes when you use something: position, then the point it looks at
const SPOT = {
  radio: ['Radio set', [-0.12, 1.38, 0.05], [0.1, 1.16, -1]],
  map: ['Wall map', [-0.95, 1.72, -0.2], [-1.02, 1.76, -1.84]],
  code: ['Codes and messages', [0.62, 1.5, -0.1], [1.02, 0.92, -0.62]],
  log: ['Logbook', [-0.55, 1.5, -0.05], [-0.42, 0.92, -0.62]],
  contacts: ['People on the air', [1.05, 1.42, 0.1], [1.55, 1.42, -0.55]],
  int: ['Scanner', [0.55, 1.4, -0.05], [1.0, 1.16, -1]],
  intel: ['Field reports', [1.05, 1.42, 0.1], [1.55, 1.42, -0.55]],
};
const SEAT = [0, 1.46, 0.55];
function initTent() {
  TS = new THREE.Scene();
  TS.background = new THREE.Color('#0a0c0a');
  camT = new THREE.PerspectiveCamera(62, 1, 0.05, 60);
  const M = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o }),
    tx = cv => {
      const t = new THREE.CanvasTexture(cv);
      t.anisotropy = 4;
      return t;
    },
    add = (geo, mat, x, y, z, id, p = TS) => {
      const o = new THREE.Mesh(geo, mat);
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      if (id) {
        o.userData.id = id;
        tentHits.push(o);
      }
      p.add(o);
      return o;
    },
    B = (a, b, c) => new THREE.BoxGeometry(a, b, c),
    C = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n);
  const cloth = document.createElement('canvas');
  cloth.width = cloth.height = 256;
  {
    const c = cloth.getContext('2d');
    c.fillStyle = '#6c7051';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = i % 2 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,230,.05)';
      c.fillRect(Math.random() * 256, Math.random() * 256, i % 3 ? 7 : 1, i % 3 ? 1 : 7);
    }
  }
  const ct = tx(cloth);
  ct.wrapS = ct.wrapT = THREE.RepeatWrapping;
  ct.repeat.set(3, 3);
  const canvas_ = new THREE.MeshStandardMaterial({ map: ct, roughness: 1, side: THREE.DoubleSide }),
    wood = M('#7a5a3a'),
    dark = M('#2a2c26'),
    od = M('#59604a', { roughness: 0.6 }),
    steel = M('#8b8d86', { roughness: 0.4, metalness: 0.6 }),
    paper = M('#efe9d6');
  // the walls are canvas, or logs while they live in the cabin: drawTent shows one or the other
  tentL.canvas = new THREE.Group();
  tentL.logs = new THREE.Group();
  TS.add(tentL.canvas, tentL.logs);
  const wall = (w, h, x, y, z, rx, ry) => {
    const o = add(new THREE.PlaneGeometry(w, h, 12, 8), canvas_, x, y, z, null, tentL.canvas);
    const a = o.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 2.2) * 0.03 + Math.sin(a.getY(i) * 3) * 0.02);
    o.geometry.computeVertexNormals();
    o.rotation.set(rx, ry, 0, 'YXZ');
    return o;
  };
  wall(5, 2.3, 0, 1.1, -1.95, 0, 0);
  wall(5, 2.3, -2.1, 1.1, 0.2, 0, Math.PI / 2);
  wall(5, 2.3, 2.1, 1.1, 0.2, 0, -Math.PI / 2);
  wall(5.4, 2.6, -1.1, 2.62, 0, 1.12, Math.PI / 2);
  wall(5.4, 2.6, 1.1, 2.62, 0, 1.12, -Math.PI / 2);
  for (const x of [-1.45, 1.45]) wall(1.5, 3, x, 1.3, 2.4, 0, Math.PI);
  add(new THREE.PlaneGeometry(9, 9), M('#4a3d2c'), 0, 0, 0).rotation.x = -Math.PI / 2;
  for (const z of [-1.8, 2.2]) add(C(0.03, 0.03, 3.2, 8), wood, 0, 1.6, z, null, tentL.canvas); // ground and poles
  logRoom({ add, B, C, M, tx }, tentL.logs);
  add(new THREE.PlaneGeometry(6, 4), (tentL.out = new THREE.MeshBasicMaterial({ color: '#223' })), 0, 1.6, 5); // daylight or dark beyond the flap
  add(B(3, 0.06, 0.95), wood, 0, 0.84, -0.78);
  for (const [x, z] of [
    [-1.4, -0.4],
    [1.4, -0.4],
    [-1.4, -1.15],
    [1.4, -1.15],
  ])
    add(B(0.07, 0.84, 0.07), wood, x, 0.42, z);
  // the military set, with its live dial
  const r = new THREE.Group();
  r.position.set(0.1, 0, -0.98);
  TS.add(r);
  add(B(0.98, 0.52, 0.4), od, 0, 1.13, 0, 'radio', r);
  add(B(1.02, 0.05, 0.44), dark, 0, 1.41, 0, 'radio', r);
  tentTex.dial = tx($('dial'));
  add(new THREE.PlaneGeometry(0.62, 0.242), new THREE.MeshBasicMaterial({ map: tentTex.dial }), -0.12, 1.2, 0.203, 'radio', r);
  add(B(0.66, 0.28, 0.02), dark, -0.12, 1.2, 0.192, 'radio', r);
  tentL.knob = add(C(0.055, 0.06, 0.06), dark, 0.33, 1.2, 0.22, 'radio', r);
  tentL.knob.rotation.x = Math.PI / 2;
  add(B(0.01, 0.05, 0.07), M('#eee'), 0, 0.0, 0.045, null, tentL.knob).rotation.x = 0;
  for (let i = 0; i < 4; i++) {
    const k = add(C(0.03, 0.034, 0.05), steel, -0.36 + i * 0.15, 0.97, 0.215, 'radio', r);
    k.rotation.x = Math.PI / 2;
  }
  tentL.led = add(new THREE.SphereGeometry(0.014, 10, 8), new THREE.MeshBasicMaterial({ color: '#400' }), 0.28, 0.97, 0.205, 'radio', r);
  for (let i = 0; i < 7; i++) add(B(0.13, 0.008, 0.01), dark, 0.38, 0.92 + i * 0.016, 0.202, 'radio', r);
  for (const x of [-0.45, 0.45]) for (const y of [0.9, 1.36]) add(C(0.014, 0.014, 0.02, 8), steel, x, y, 0.2, null, r).rotation.x = Math.PI / 2;
  add(C(0.012, 0.012, 0.9, 8), steel, 0.43, 1.85, -0.1, null, r);
  const mic = add(B(0.07, 0.11, 0.05), dark, -0.68, 0.93, -0.5, 'radio');
  mic.rotation.set(-1.2, 0.4, 0);
  add(C(0.012, 0.012, 0.05, 8), steel, -0.68, 0.96, -0.56, 'radio');
  const key = add(B(0.1, 0.02, 0.16), wood, 0.02, 0.88, -0.42, 'radio');
  add(B(0.02, 0.02, 0.13), steel, 0, 0.03, 0, 'radio', key);
  add(C(0.024, 0.024, 0.02), dark, 0, 0.045, 0.06, 'radio', key);
  tentL.scan = new THREE.Group();
  tentL.scan.position.set(1.0, 0, -1);
  TS.add(tentL.scan);
  add(B(0.36, 0.17, 0.26), dark, 0, 0.96, 0, 'int', tentL.scan);
  tentL.scanOn = new THREE.MeshBasicMaterial({ color: '#ffb35a' });
  add(new THREE.PlaneGeometry(0.18, 0.06), tentL.scanOn, -0.05, 0.98, 0.132, 'int', tentL.scan);
  add(C(0.02, 0.02, 0.03), steel, 0.12, 0.98, 0.14, 'int', tentL.scan).rotation.x = Math.PI / 2;
  add(C(0.004, 0.004, 0.5, 6), steel, 0.14, 1.28, -0.08, null, tentL.scan);
  // map board behind the set, on the left of the back wall
  tentTex.wall = tx(wallSheet);
  add(B(1.12, 1.12, 0.03), wood, -1.02, 1.78, -1.86, 'map');
  add(new THREE.PlaneGeometry(1.04, 1.04), new THREE.MeshStandardMaterial({ map: tentTex.wall, roughness: 1, color: '#a8a496' }), -1.02, 1.78, -1.84, 'map');
  const page = (w, h, f) => {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = Math.round((512 * h) / w);
    const c = cv.getContext('2d'),
      t = tx(cv);
    t.redraw = () => {
      c.fillStyle = '#efe9d6';
      c.fillRect(0, 0, cv.width, cv.height);
      c.strokeStyle = 'rgba(60,90,140,.3)';
      c.lineWidth = 1.5;
      for (let y = 78; y < cv.height; y += 30) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(512, y);
        c.stroke();
      }
      c.fillStyle = '#1d2a4a';
      f(c, cv.height);
      t.needsUpdate = true;
    };
    return t;
  };
  const lines = (c, head, L, max) => {
    c.font = '800 34px Overpass,sans-serif';
    c.fillText(head, 24, 48);
    c.font = '600 20px "Overpass Mono",monospace';
    L.slice(0, max).forEach((s, i) => c.fillText(s.slice(0, 39), 24, 100 + i * 30));
  };
  tentTex.log = page(0.44, 0.32, c =>
    lines(
      c,
      'Logbook',
      G.logbook.length
        ? G.logbook
            .slice(-8)
            .reverse()
            .map(e => `${clock(e.t)} ${e.who}: ${e.text}`)
        : ['No calls yet.'],
      8,
    ),
  );
  const lb = add(B(0.46, 0.03, 0.34), M('#5b2f22'), -0.46, 0.885, -0.58, 'log');
  lb.rotation.y = 0.12;
  const lp = add(new THREE.PlaneGeometry(0.44, 0.32), new THREE.MeshStandardMaterial({ map: tentTex.log, roughness: 1 }), 0, 0.0165, 0, 'log', lb);
  lp.rotation.x = -Math.PI / 2;
  tentTex.code = page(0.34, 0.44, c => {
    const k = keyOf(G.key);
    lines(
      c,
      'Codebook',
      [
        k.name,
        k.cipher === 'pad' ? G.pads + ' pages left' : 'Key ' + k.key,
        'Channel ' + k.freq.toFixed(2),
        k.letters + ' letters sent',
        ...(G.sched.length ? ['Tomorrow: ' + keyOf(G.sched[0]).name] : []),
        '',
        ...Object.entries(G.book).map(([a, b]) => a + ' = ' + b),
        ...(Object.keys(G.book).length ? [] : ['No code words yet']),
      ],
      16,
    );
  });
  const cb = add(B(0.36, 0.035, 0.46), M('#2f4a3a'), 0.86, 0.885, -0.6, 'code');
  cb.rotation.y = -0.14;
  const cp = add(new THREE.PlaneGeometry(0.34, 0.44), new THREE.MeshStandardMaterial({ map: tentTex.code, roughness: 1 }), 0, 0.019, 0, 'code', cb);
  cp.rotation.x = -Math.PI / 2;
  const pen = add(C(0.006, 0.006, 0.16, 8), M('#c8a13a'), 0.62, 0.885, -0.46, 'code');
  pen.rotation.set(Math.PI / 2, 0, 0.5);
  // notice boards on the right wall: who is on the air, and reports from the field
  const board = new THREE.Group();
  board.position.set(2.0, 1.5, -0.55);
  board.rotation.y = -Math.PI / 2;
  TS.add(board);
  add(B(1.25, 0.78, 0.03), M('#9a7650'), 0, 0, 0, 'contacts', board);
  tentTex.con = page(0.5, 0.6, c => {
    const L = G.contacts.filter(q => q.heard || q.met);
    lines(
      c,
      'On the air',
      L.length
        ? L.flatMap(q => [CON[q.id].voice + ', ' + (q.met ? 'met' : 'not met'), '  says ' + PLACE[CON[q.id].place].name, '  we think: ' + q.mark])
        : ['Nobody yet.'],
      14,
    );
  });
  tentTex.rep = page(0.5, 0.6, c =>
    lines(
      c,
      'Field reports',
      G.reports.length + G.trips.length
        ? [...G.reports.map(q => [q.t, q.name + ' ' + q.grade]), ...G.trips.map(q => [q.t, q.who.join(', ') + ' back'])]
            .sort((p, q) => q[0] - p[0])
            .slice(0, 7)
            .flatMap(q => [q[1], '  ' + ago(q[0])])
        : ['None yet.'],
      14,
    ),
  );
  add(new THREE.PlaneGeometry(0.5, 0.6), new THREE.MeshStandardMaterial({ map: tentTex.con, roughness: 1 }), -0.31, 0, 0.02, 'contacts', board).rotation.z =
    0.02;
  add(new THREE.PlaneGeometry(0.5, 0.6), new THREE.MeshStandardMaterial({ map: tentTex.rep, roughness: 1 }), 0.31, -0.01, 0.02, 'intel', board).rotation.z =
    -0.025;
  // lamp, mug, batteries, a cot and a stove for company
  const lamp = add(C(0.05, 0.07, 0.05), dark, -1.12, 0.9, -0.92);
  add(C(0.045, 0.045, 0.14, 16), new THREE.MeshBasicMaterial({ color: '#ffd9a0' }), 0, 0.1, 0, null, lamp).castShadow = false;
  add(C(0.02, 0.07, 0.06), dark, 0, 0.2, 0, null, lamp).castShadow = false;
  tentL.lamp = new THREE.PointLight('#ffb468', 1.5, 7, 1.5);
  tentL.lamp.position.set(-1.05, 1.32, -0.62);
  tentL.lamp.castShadow = true;
  tentL.lamp.shadow.mapSize.set(1024, 1024);
  tentL.lamp.shadow.bias = -0.004;
  TS.add(tentL.lamp);
  const mug = add(C(0.045, 0.04, 0.1), M('#c9d2d6', { roughness: 0.4 }), -0.12, 0.92, -0.36);
  mug.material.side = THREE.DoubleSide;
  for (let i = 0; i < 3; i++) {
    add(B(0.2, 0.24, 0.16), M(['#2e3a34', '#3a2e2a', '#2f3440'][i]), -0.95 + i * 0.24, 0.13, -0.95);
  }
  tentL.day = new THREE.HemisphereLight('#cfd9c8', '#5a4a36', 0.35);
  TS.add(tentL.day);
  tentL.flap = new THREE.DirectionalLight('#dfe8ee', 0.4);
  tentL.flap.position.set(0, 2.2, 4);
  TS.add(tentL.flap);
  tentL.face = new THREE.PointLight('#dff0b0', 0.35, 1.8, 2);
  tentL.face.position.set(0, 1.25, -0.4);
  TS.add(tentL.face);
  const cot = add(B(0.75, 0.06, 1.7), od, -1.55, 0.42, 0.7);
  add(B(0.6, 0.1, 0.3), paper, 0, 0.08, -0.65, null, cot);
}
// The radio room of the cabin, round the same desk: log walls, a plank floor and ceiling, a window over the bed, and the door to the main room
function logRoom({ add, B, C, M, tx }, g) {
  const grain = (c0, dark, n) => {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 128;
    const c = cv.getContext('2d'),
      r = mulberry(n);
    c.fillStyle = c0;
    c.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = i % 3 ? `rgba(${dark},${0.04 + r() * 0.09})` : 'rgba(255,226,180,.05)';
      c.fillRect(r() * 512, r() * 128, 60 + r() * 260, 1 + r() * 1.6);
    }
    for (let i = 0; i < 5; i++) {
      c.fillStyle = `rgba(${dark},.35)`;
      c.beginPath();
      c.ellipse(r() * 512, r() * 128, 7 + r() * 7, 3 + r() * 3, 0, 0, 7);
      c.fill();
    }
    return tx(cv);
  };
  const logs = [1, 2, 3].map(n => new THREE.MeshStandardMaterial({ map: grain('#a07a50', '58,34,16', n), roughness: 0.85 })),
    clay = M('#a89a80', { roughness: 1 }),
    board = new THREE.MeshStandardMaterial({ map: grain('#8a6a48', '40,24,12', 9), roughness: 0.8 }),
    trim = M('#c9bda4'),
    R_ = 0.135;
  // one wall of logs along x or along z, with a gap for a window or a door: [from, to, bottom, top]
  const wall = (x, z, len, alongZ, gap) => {
    const q = new THREE.Group();
    q.position.set(x, 0, z);
    q.rotation.y = alongZ ? Math.PI / 2 : 0;
    g.add(q);
    for (let i = 0; i * R_ * 1.9 < 2.5; i++) {
      const y = 0.12 + i * R_ * 1.9,
        cut = gap && y > gap[2] - 0.05 && y < gap[3] + 0.05,
        runs_ = cut
          ? [
              [-len / 2, gap[0]],
              [gap[1], len / 2],
            ]
          : [[-len / 2, len / 2]];
      for (const [a, b] of runs_) {
        if (b - a < 0.02) continue;
        add(C(R_, R_, b - a, 14), logs[i % 3], (a + b) / 2, y, 0, null, q).rotation.z = Math.PI / 2;
        add(B(b - a, 0.09, 0.14), clay, (a + b) / 2, y + R_ * 0.95, 0, null, q);
      }
    }
    if (gap) {
      const [a, b, y0, y1] = gap;
      for (const x_ of [a, b]) add(B(0.07, y1 - y0, 0.32), trim, x_, (y0 + y1) / 2, 0, null, q);
      add(B(b - a + 0.14, 0.07, 0.34), trim, (a + b) / 2, y1, 0, null, q);
      if (y0 > 0.1) {
        add(B(b - a + 0.2, 0.05, 0.4), trim, (a + b) / 2, y0, 0, null, q);
        add(B(0.03, y1 - y0, 0.05), trim, (a + b) / 2, (y0 + y1) / 2, 0, null, q);
        add(B(b - a, 0.03, 0.05), trim, (a + b) / 2, (y0 + y1) / 2, 0, null, q);
      }
    }
    return q;
  };
  wall(0, -2.03, 4.6, false);
  wall(-2.2, 0.3, 5, true, [-1.35, -0.25, 1.05, 1.95]);
  wall(2.2, 0.3, 5, true);
  wall(0, 2.6, 4.6, false, [-0.5, 0.5, 0, 2.02]);
  for (let i = 0; i < 16; i++) add(B(0.285, 0.04, 5), board, -2.2 + i * 0.29, 0.005, 0.3, null, g);
  for (let i = 0; i < 9; i++) add(B(4.6, 0.04, 0.5), board, 0, 2.62, -1.9 + i * 0.52, null, g);
  for (const z of [-1.2, 0.3, 1.8]) add(B(4.6, 0.16, 0.14), logs[0], 0, 2.5, z, null, g);
  // a glimpse of the main room through the door: the stove is lit
  tentL.warm = new THREE.MeshBasicMaterial({ color: '#3a2415' });
  add(new THREE.PlaneGeometry(1, 2), tentL.warm, 0, 1, 3.1, null, g).rotation.y = Math.PI;
  tentL.pane = new THREE.MeshBasicMaterial({ color: '#223' });
  add(new THREE.PlaneGeometry(1.1, 0.9), tentL.pane, -2.32, 1.5, 1.1, null, g).rotation.y = Math.PI / 2;
  // a coat on a peg, and a shelf with jars
  add(B(0.9, 0.04, 0.2), board, 1.2, 2.02, -1.8, null, g);
  for (let i = 0; i < 6; i++)
    add(C(0.045, 0.045, 0.13, 12), M(['#8a3f2c', '#7d8a4a', '#c2a14c'][i % 3], { roughness: 0.3 }), 0.85 + i * 0.14, 2.11, -1.8, null, g);
}
function focusTent(id) {
  UI.focus = id;
  $('room').dataset.f = id || '';
  if (id) {
    TV.k = Math.min(TV.k, 0.02);
    if (!['radio', 'log', 'map'].includes(id)) UI.tab = id;
  } else {
    UI.all = false;
    $('room').classList.remove('all');
    TV.look = { yaw: 0, pitch: -0.1 };
    TV.yaw = 0;
    TV.pitch = -0.1;
  }
  $('bSit').hidden = !id && !UI.all;
  $('bDesk').textContent = UI.all ? 'Back to the chair' : 'Show everything';
  if (UI.room) drawRoom(true);
}
$('bSit').onclick = () => focusTent(null);
$('bDesk').onclick = () => {
  if (UI.all) {
    focusTent(null);
    return;
  }
  UI.all = true;
  $('room').classList.add('all');
  $('bSit').hidden = true;
  $('bDesk').textContent = 'Back to the chair';
  drawRoom(true);
};
$('tabs').addEventListener('click', e => {
  if (e.target.dataset.t) $('room').dataset.f = UI.focus;
});
function tentPick(x, y) {
  const v = new THREE.Vector2((x / V.W) * 2 - 1, 1 - (y / V.H) * 2),
    r = new THREE.Raycaster();
  r.setFromCamera(v, camT);
  const h = r.intersectObjects(tentHits.filter(o => o.userData.id !== 'int' || G.camp.scanner))[0];
  return h ? h.object.userData.id : null;
}
// the see-through part of the room takes the mouse: drag to look, click to use
const glT = $('gl');
glT.addEventListener('pointerdown', e => {
  if (!UI.room || UI.all) return;
  TV.drag = { x: e.clientX, y: e.clientY, m: 0 };
  glT.setPointerCapture(e.pointerId);
});
glT.addEventListener('pointermove', e => {
  if (!UI.room || UI.all) return;
  if (TV.drag) {
    const dx = e.clientX - TV.drag.x,
      dy = e.clientY - TV.drag.y;
    TV.drag.m += Math.abs(dx) + Math.abs(dy);
    TV.drag.x = e.clientX;
    TV.drag.y = e.clientY;
    if (TV.drag.m > 5) {
      TV.yaw = clamp(TV.yaw + dx * 0.004, -2.9, 2.9);
      TV.pitch = clamp(TV.pitch + dy * 0.004, -1, 0.7);
    }
    return;
  }
  TV.x = e.clientX;
  TV.y = e.clientY;
  TV.hover = tentPick(e.clientX, e.clientY);
  glT.style.cursor = TV.hover ? 'pointer' : 'grab';
});
glT.addEventListener('pointerup', e => {
  if (!TV.drag) return;
  const d = TV.drag;
  TV.drag = null;
  if (d.m > 5) return;
  const id = tentPick(e.clientX, e.clientY);
  if (id) {
    TV.yaw = TV.pitch = 0;
    focusTent(id);
  } else if (UI.focus) focusTent(null);
});
glT.addEventListener('contextmenu', e => e.preventDefault());
function tentKeys(dt) {
  const k = c => keys.has(c);
  if (k('a') || k('arrowleft')) TV.yaw += dt * 1.5;
  if (k('d') || k('arrowright')) TV.yaw -= dt * 1.5;
  if (k('w') || k('arrowup')) TV.pitch += dt;
  if (k('s') || k('arrowdown')) TV.pitch -= dt;
  TV.yaw = clamp(TV.yaw, -2.9, 2.9);
  TV.pitch = clamp(TV.pitch, -1, 0.7);
}
let tentPos = null;
function drawTent(snap) {
  if (UI.all) return;
  const now = performance.now(),
    dt = clamp((now - tentT) / 1000, 0, 0.1);
  tentT = now;
  const f = UI.focus && SPOT[UI.focus],
    from = f ? f[1] : SEAT,
    to = f ? f[2] : null;
  let yaw = TV.yaw,
    pitch = TV.pitch;
  if (to) {
    const dx = to[0] - from[0],
      dy = to[1] - from[1],
      dz = to[2] - from[2];
    yaw = Math.atan2(-dx, -dz) + (V.W > 1000 ? 0 : 0) + TV.yaw;
    pitch = Math.atan2(dy, Math.hypot(dx, dz)) + TV.pitch;
  }
  if (!tentPos || snap) tentPos = [...from, yaw, pitch];
  const e = snap ? 1 : 1 - Math.exp(-dt * 6);
  [...from, yaw, pitch].forEach((v, i) => {
    tentPos[i] += (v - tentPos[i]) * e;
  });
  const b = Math.sin(now / 1600) * 0.004;
  camT.position.set(tentPos[0], tentPos[1] + b, tentPos[2]);
  camT.rotation.set(tentPos[4], tentPos[3], 0, 'YXZ');
  camT.setViewOffset(V.W, V.H, f && V.W > 1000 ? V.W * 0.2 : 0, f && V.W <= 1000 ? V.H * 0.25 : 0, V.W, V.H);
  const on = campRadio(),
    day_ = daylight(),
    air = now < airT;
  tentL.logs.visible = atCabin();
  tentL.canvas.visible = !tentL.logs.visible;
  tentL.pane.color.set('#0a1020').lerp(new THREE.Color('#aebdb4'), day_);
  tentL.day.intensity = lerp(0.1, 0.55, day_);
  tentL.flap.intensity = lerp(0.03, 0.5, day_);
  tentL.out.color.set('#0d1424').lerp(new THREE.Color('#b9c6b8'), day_);
  tentL.lamp.intensity = lerp(1.6, 0.9, day_) + Math.sin(now / 90) * 0.02;
  tentL.face.intensity = on ? 0.5 : 0;
  tentL.led.material.color.set(air ? '#ff3a22' : on ? '#58e06a' : '#331a14');
  tentL.knob.rotation.y = -(G.camp.freq - 146) * 2.4;
  tentL.scan.visible = G.camp.scanner;
  tentTex.dial.needsUpdate = tentTex.wall.needsUpdate = true;
  const kk = `${Math.floor(G.t / 5)}|${G.key}|${G.logbook.length}|${Object.keys(G.book).length}|${G.contacts.map(c => c.mark + c.heard + c.met)}|${keyOf(G.key).letters}|${G.sched}`;
  if (kk !== TV.pages) {
    TV.pages = kk;
    for (const i of ['log', 'code', 'con', 'rep']) tentTex[i].redraw();
  }
  ren.shadowMap.needsUpdate = true;
  ren.render(TS, camT);
  const h = TV.hover && !TV.drag && TV.hover !== UI.focus ? SPOT[TV.hover][0] : '',
    el = $('tenthint');
  if (el.textContent !== h) el.textContent = h;
  el.style.left = TV.x + 'px';
  el.style.top = TV.y + 'px';
}
