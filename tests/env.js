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
module.exports = { chromium, three: fs.readFileSync(file) };
