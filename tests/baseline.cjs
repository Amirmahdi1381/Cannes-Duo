const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = n => fs.readFileSync(path.join(root, n));
const manifest = JSON.parse(read('recovery-manifest.json'));
for (const [file, sha] of Object.entries(manifest.assets)) {
  if (file === 'movies.js' || file.startsWith('icons/') || file === 'manifest.webmanifest')
    assert.equal(crypto.createHash('sha256').update(read(file)).digest('hex'), sha, `Recovered asset changed: ${file}`);
  if (file.endsWith('.js')) new vm.Script(read(file).toString(), {filename: file});
}
for (const file of ['sync.js','account.js','sw.js']) new vm.Script(read(file).toString(), {filename:file});
assert.equal(crypto.createHash('sha256').update(read('vendor/supabase-2.108.2.js')).digest('hex'),
  'c123f7e874934778b7d89fee7dce8de26c858a2c3a92fd7a3f870394a6a2f91f');
const cfg = {window:{}};
vm.runInNewContext(read('config.js').toString(), cfg);
const {supabaseUrl, supabaseAnonKey} = cfg.window.CANNES_CONFIG;
assert.ok((supabaseUrl === '' && supabaseAnonKey === '') ||
  (/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(supabaseUrl) && /^sb_publishable_[A-Za-z0-9_-]+$/.test(supabaseAnonKey)),
  'Only a public hosted project URL and publishable key may be packaged');
const ctx = {window: {}};
vm.runInNewContext(read('movies.js').toString(), ctx);
const movies = ctx.window.CANNES_MOVIES;
assert.equal(movies.length, 197);
assert.equal(new Set(movies.map(m => m.id)).size, 197);
const journey = movies.filter(m => m.journeySelected === true).sort((a,b) => a.year-b.year || a.journeyOrder-b.journeyOrder);
assert.equal(journey.length, 195);
assert.equal(crypto.createHash('sha256').update(journey.map(m => m.id).join('|')).digest('hex'),
  'e7c214d405af5df38c195a725e3927d1e051b4f7f81d41826f1248ff09a291e8');
const sql = read('supabase/migrations/202612010001_duo.sql').toString();
assert.deepEqual([...sql.matchAll(/^  \('([a-z0-9-]+)'\)[,;]/gm)].map(match => match[1]), Array.from(movies, m => m.id));
assert.equal(journey[0].year, 1990);
assert.equal(journey.at(-1).year, 2026);
for (const year of new Set(journey.map(m => m.year))) {
  const first = journey.find(m => m.year === year);
  assert.equal(first.palme, true, `${year} does not start with a Palme winner`);
}
console.log('PASS: catalog and icon hashes, SDK integrity, public config, 197 SQL film IDs and exact 195-film journey.');
