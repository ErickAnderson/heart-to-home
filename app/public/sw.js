// Cache only the application shell. Private recipes, photos and API responses are never cached.
const CACHE='heart-home-shell-__BUILD__';
self.addEventListener('install',event=>event.waitUntil((async()=>{const list=await(await fetch('./precache.json',{cache:'no-store'})).json();const cache=await caches.open(CACHE);await cache.addAll(list);})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==self.location.origin)return;event.respondWith(fetch(event.request).catch(async()=>{const cache=await caches.open(CACHE);return await cache.match(event.request)||(event.request.mode==='navigate'?await cache.match('./index.html'):Response.error());}));});
