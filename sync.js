'use strict';
// Each IndexedDB transaction changes one account on one Supabase project.
// A sent batch survives a lost response. Later local edits stay in a separate
// queue until that batch is acknowledged.
const DuoSync = (() => {
  function empty() {
    return {snapshot:null, pending:{}, flight:null, lastWatched:null, imported:false, conflict:false};
  }
  function ownRow(doc, film) {
    return doc.snapshot?.watches.find(row => row.user_id === doc.snapshot.profile.user_id && row.film_id === film);
  }
  function seen(doc, film) {
    return doc.pending[film]?.watched ?? doc.flight?.changes[film]?.watched ?? ownRow(doc, film)?.watched ?? false;
  }
  function enqueue(doc, film, watched, base = ownRow(doc, film)?.revision || 0) {
    doc.pending[film] = {film_id:film, watched, base, operation_id:crypto.randomUUID()};
  }
  function toggle(doc, film) {
    const value = !seen(doc, film);
    enqueue(doc, film, value);
    if (value) doc.lastWatched = film;
    else if (doc.lastWatched === film) doc.lastWatched = null;
  }
  function copyLocal(doc, ids, last) {
    if (doc.imported) return;
    for (const id of ids) {
      if (!ownRow(doc, id) && !doc.pending[id] && !doc.flight?.changes[id]) enqueue(doc, id, true, 0);
    }
    if (!doc.lastWatched && ids.includes(last) && seen(doc, last)) doc.lastWatched = last;
    doc.imported = true;
  }
  function begin(doc) {
    if (doc.flight) return;
    doc.flight = {id:crypto.randomUUID(), changes:doc.pending};
    doc.pending = {};
  }
  function finish(doc, batch, snapshot, owner) {
    if (doc.flight?.id !== batch.id) return;
    if (snapshot?.profile?.user_id !== owner) throw Error('Account mismatch');
    doc.snapshot = snapshot;
    for (const item of Object.values(batch.changes)) {
      const row = ownRow(doc, item.film_id);
      if (row?.operation_id === item.operation_id) {
        const next = doc.pending[item.film_id];
        if (next) next.base = row.revision;
      } else if (row?.watched !== item.watched) {
        doc.conflict = true;
      }
    }
    doc.flight = null;
    if (doc.lastWatched && !seen(doc, doc.lastWatched)) doc.lastWatched = null;
  }
  let db;
  function database() {
    if (!db) db = new Promise((resolve, reject) => {
      const request = indexedDB.open('cannes-duo-2.1', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('accounts');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => { db = null; reject(request.error); };
    });
    return db;
  }
  async function transaction(key, change) {
    const connection = await database();
    return new Promise((resolve, reject) => {
      const tx = connection.transaction('accounts', change ? 'readwrite' : 'readonly');
      const accounts = tx.objectStore('accounts');
      const req = accounts.get(key);
      let value, error;
      req.onsuccess = () => {
        value = req.result ?? empty();
        if (change) {
          try { change(value); accounts.put(value, key); }
          catch (e) { error = e; tx.abort(); }
        }
      };
      tx.oncomplete = () => resolve(value);
      tx.onabort = () => reject(error || tx.error);
    });
  }
  return {empty, seen, toggle, copyLocal, begin, finish, transaction};
})();
if (typeof module !== 'undefined') module.exports = DuoSync;
