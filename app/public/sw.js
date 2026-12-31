// Only public build assets are eligible. Device copies remain in IndexedDB.
const CACHE='heart-home-shell-__BUILD__';
const printAssets='__PRINT_ASSETS__';
let printing;
function preparePrint(){
 if(!printing)printing=(async()=>{
  const cache=await caches.open(CACHE);
  const missing=[];
  for(const path of printAssets)if(!await cache.match(path))missing.push(path);
  if(missing.length)await cache.addAll(missing);
 })().catch(error=>{printing=null;throw error;});
 return printing;
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const list=await(await fetch('./precache.json',{cache:'no-store'})).json();
 const cache=await caches.open(CACHE);
 await cache.addAll(list.map(path=>new Request(path,{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('message',event=>{
 if(event.data!=='prepare-print'||!event.ports[0])return;
 event.waitUntil(preparePrint().then(()=>event.ports[0].postMessage(true),()=>event.ports[0].postMessage(false)));
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys()){
  if(key!==CACHE&&key.startsWith('heart-home-shell-'))await caches.delete(key);
 }
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const saved=await cache.match(req,{ignoreVary:true});
  if(saved&&req.mode!=='navigate')return saved;
  try{return await fetch(req);}
  catch{return saved||(req.mode==='navigate'?await cache.match('./index.html',{ignoreVary:true}):Response.error());}
 })());
});
