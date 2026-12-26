// What the browser tests need: Playwright, and a local copy of three.js so they run without the internet
const fs = require('fs'),
  path = require('path');
const pick = L => {
  for (const n of L)
    try {
      return require(n);
    } catch (e) {
      /* try the next */
    }
  throw new Error('Run npm install first');
};
const { chromium } = pick(['playwright', '/opt/node-tools/node_modules/playwright']);
const file = [process.env.THREE_JS, path.join(__dirname, '../node_modules/three/build/three.min.js'), '/home/user/ls/lib/package/build/three.min.js'].find(
  f => f && fs.existsSync(f),
);
// For p.evaluate: looks at places on foot from above, as if from a crane. V.fpitch is how steeply and V.fD from how far
const crane = () => {
  window.fieldCam = L => {
    const c = Math.cos(V.fpitch) * V.fD;
    V.fx3 = L.x;
    V.fy3 = L.y;
    V.near = 99;
    V.sF = 38;
    cam3.fov = 38;
    cam3.near = 4;
    const h = hAt(L.x, L.y) + 6,
      x = L.x - Math.sin(V.fyaw) * c,
      z = L.y + Math.cos(V.fyaw) * c;
    cam3.position.set(x, Math.max(h + Math.sin(V.fpitch) * V.fD, hAt(clamp(x, 0, W), clamp(z, 0, W)) + 5), z);
    cam3.lookAt(L.x, h, L.y);
    cam3.updateProjectionMatrix();
    cam3.updateMatrixWorld();
  };
};
// A browser without a screen floods itself with mouse messages while a page holds the mouse, until it runs out of memory.
// So a page may only hold it where a test sets window.__lock. Everywhere else this is like a frame that forbids it
const launch = chromium.launch.bind(chromium);
chromium.launch = async o => {
  const b = await launch(o),
    page = b.newPage.bind(b);
  b.newPage = async q => {
    const p = await page(q);
    await p.addInitScript(() => {
      window.__kin = false; // nor on somebody at camp who wants a word
      window.__choose = false; // a search inside a building takes what it finds at once, without asking
      window.__living = false; // nor on deer, dogs or whoever is on the road
      window.__sky = 'fair'; // so that no test depends on the weather. ?weather= in the address goes first
      const f = Element.prototype.requestPointerLock;
      Element.prototype.requestPointerLock = function () {
        return window.__lock ? f.call(this) : Promise.reject(new DOMException('not in this test', 'SecurityError'));
      };
    });
    return p;
  };
  return b;
};
module.exports = { crane, chromium, three: fs.readFileSync(file) };
