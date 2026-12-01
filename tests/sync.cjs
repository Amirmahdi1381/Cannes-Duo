const assert = require('node:assert/strict');
const test = require('node:test');
const sync = require('../sync.js');
const owner = crypto.randomUUID();
const film = 'wild-at-heart-1990';
const snapshot = watches => ({profile:{user_id:owner}, pair:null, partner:null, watches});
function row(watched, revision, operation_id) { return {user_id:owner, film_id:film, watched, revision, operation_id}; }

test('offline unwatch survives restart and a delayed watched acknowledgement', () => {
  let doc = sync.empty();
  sync.toggle(doc, film);
  sync.begin(doc);
  const sent = doc.flight, first = sent.changes[film];
  sync.toggle(doc, film);
  doc = JSON.parse(JSON.stringify(doc));
  sync.begin(doc);
  assert.deepEqual(doc.flight, sent);
  sync.finish(doc, sent, snapshot([row(true, 1, first.operation_id)]), owner);
  assert.equal(sync.seen(doc, film), false);
  assert.equal(doc.pending[film].base, 1);
  sync.begin(doc);
  sync.finish(doc, doc.flight, snapshot([row(false, 2, doc.flight.changes[film].operation_id)]), owner);
  assert.equal(doc.flight, null);
  assert.equal(doc.conflict, false);
  assert.equal(sync.seen(doc, film), false);
});

test('server tombstone wins a stale offline change and migration preserves it', () => {
  const doc = sync.empty();
  sync.toggle(doc, film);
  sync.begin(doc);
  sync.finish(doc, doc.flight, snapshot([row(false, 2, crypto.randomUUID())]), owner);
  assert.ok(doc.conflict);
  assert.equal(sync.seen(doc, film), false);
  const legacy = [film, 'naked-1993'];
  sync.copyLocal(doc, legacy, legacy[1]);
  assert.deepEqual(Object.keys(doc.pending), [legacy[1]]);
  assert.equal(doc.lastWatched, legacy[1]);
  const first = structuredClone(doc);
  sync.copyLocal(doc, legacy, null);
  assert.deepEqual(doc, first);
  assert.equal(legacy.length, 2);
});

test('old batch or wrong account cannot replace a current snapshot', () => {
  const doc = sync.empty();
  sync.begin(doc);
  const sent = doc.flight;
  assert.throws(() => sync.finish(doc, sent, {profile:{user_id:crypto.randomUUID()}}, owner));
  sync.finish(doc, sent, snapshot([]), owner);
  sync.begin(doc);
  sync.finish(doc, sent, snapshot([row(true, 5, crypto.randomUUID())]), owner);
  assert.equal(sync.seen(doc, film), false);
  assert.notEqual(doc.flight.id, sent.id);
});
