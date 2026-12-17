'use strict';
// Offline shell for the account pages. API calls always go to the network and are never cached.
const CACHE='portlab-shell-v1';
const SHELL=['carrier.html','dispatcher.html','gate.html','cabinet.js','cabinet.css','pass.js','comments.js','sim.css','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{
  // A page that does not exist yet must not block installation.
  e.waitUntil(caches.open(CACHE).then(c=>Promise.all(SHELL.map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=='GET'||url.pathname.includes('/api/'))return;
  // Network first so a new release is picked up; the cache answers when offline.
  e.respondWith(fetch(e.request).then(r=>{
    if(r.ok&&url.origin===location.origin){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}
    return r;
  }).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
