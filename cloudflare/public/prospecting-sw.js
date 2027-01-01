// Universal Hub Bot — Prospecting PWA : network-first (données toujours fraîches), fallback hors-ligne.
const CACHE='prospecting-bot-v1'
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['/prospecting-icon-512.png','/prospecting-icon-192.png'])).then(()=>self.skipWaiting()))})
self.addEventListener('activate',e=>{e.waitUntil(self.clients.claim())})
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return
  e.respondWith(fetch(e.request).then(r=>{
    if(r.ok&&new URL(e.request.url).pathname==='/prospection'){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}
    return r
  }).catch(()=>caches.match(e.request).then(m=>m||new Response('Hors ligne — Prospecting Bot : reconnectez-vous puis réessayez.',{headers:{'content-type':'text/plain; charset=utf-8'}}))))
})
