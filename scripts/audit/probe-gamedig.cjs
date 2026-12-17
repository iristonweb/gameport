const m = require('gamedig');
const info = {
  keys: Object.keys(m),
  typeofModule: typeof m,
  query: typeof m.query,
  GameDig: typeof m.GameDig,
  default: typeof m.default
};
if (m.default && typeof m.default === 'object') info.defaultKeys = Object.keys(m.default);
if (m.GameDig && typeof m.GameDig === 'object') info.GameDigKeys = Object.keys(m.GameDig);
console.log(JSON.stringify(info, null, 2));