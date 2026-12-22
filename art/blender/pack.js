// Puts the light models into game/models-data.js, so that the game still opens from a file with nothing to load. node art/blender/pack.js <folder>
const fs = require('fs'),
  path = require('path'),
  from = process.argv[2],
  L = ['pickup', 'ruth', 'dean', 'eli', 'nora', 'june', 'sam'].map(n => `  ${n}: '${fs.readFileSync(path.join(from, n + '_game.glb')).toString('base64')}',`);
fs.writeFileSync(
  path.join(__dirname, '../../game/models-data.js'),
  `// Made by art/blender/pack.js from the Blender models. Do not edit by hand.\nconst MODEL_DATA = {\n${L.join('\n')}\n};\n`,
);
