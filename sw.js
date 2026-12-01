'use strict';
// Only the public application shell is eligible for caching.
const cacheName = 'cannes-duo-shell-2.1.1';
const shell = ['./','index.html','styles.css','config.js','movies.js','app.js','journey.js',
  'sync.js','account.js','vendor/supabase-2.108.2.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon.svg'];
const urls = new Set(shell.map(path => new URL(path, self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('cannes-duo-shell-') && key !== cacheName).map(key => caches.delete(key)))));
});
self.addEventListener('fetch', event => {
  if (event.request.method === 'GET' && urls.has(event.request.url)) {
    event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(event.request)) || fetch(event.request)));
  }
});
