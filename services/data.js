const fs = require('node:fs');
const path = require('node:path');
const cache = new Map();
const dataPath = path.join(__dirname, '..', 'data');
function readData(filename) {
  if (!/^[a-z]+\.json$/.test(filename)) throw new Error('Invalid data filename');
  if (!cache.has(filename)) cache.set(filename, JSON.parse(fs.readFileSync(path.join(dataPath, filename), 'utf8')));
  return cache.get(filename);
}
module.exports = { readData };
