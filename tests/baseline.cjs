const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = n => fs.readFileSync(path.join(root, n));
const manifest = JSON.parse(read('recovery-manifest.json'));
for (const [file, sha] of Object.entries(manifest.assets)) {
  assert.equal(crypto.createHash('sha256').update(read(file)).digest('hex'), sha, `Recovered baseline changed: ${file}`);
  if (file.endsWith('.js')) new vm.Script(read(file).toString(), {filename: file});
}
const ctx = {window: {}};
vm.runInNewContext(read('movies.js').toString(), ctx);
const movies = ctx.window.CANNES_MOVIES;
assert.equal(movies.length, 197);
assert.equal(new Set(movies.map(m => m.id)).size, 197);
const journey = movies.filter(m => m.journeySelected === true).sort((a,b) => a.year-b.year || a.journeyOrder-b.journeyOrder);
assert.equal(journey.length, 195);
assert.equal(journey[0].year, 1990);
assert.equal(journey.at(-1).year, 2026);
for (const year of new Set(journey.map(m => m.year))) {
  const first = journey.find(m => m.year === year);
  assert.equal(first.palme, true, `${year} does not start with a Palme winner`);
}
console.log('PASS: original assets, JS syntax, 197 unique movie IDs, 195 journey records, Palme-first ordering.');
