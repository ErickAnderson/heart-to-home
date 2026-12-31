// Private, explicit device copies. Never cache authenticated API responses in the service worker.
let opening;
function database(){return opening||=new Promise((resolve,reject)=>{const r=indexedDB.open('heart-to-home-offline',1);r.onupgradeneeded=()=>{r.result.createObjectStore('recipes',{keyPath:'key'});r.result.createObjectStore('meta');};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function request(store,mode,fn){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction(store,mode),r=fn(tx.objectStore(store));let value;r.onsuccess=()=>value=r.result;tx.oncomplete=()=>resolve(value);tx.onabort=tx.onerror=()=>reject(tx.error||r.error);});}
export async function offlineIdentity(){return request('meta','readonly',s=>s.get('active'));}
export async function rememberIdentity(profile){return request('meta','readwrite',s=>s.put(profile,'active'));}
export async function listOffline(owner){return (await request('recipes','readonly',s=>s.getAll())).filter(r=>r.owner===owner);}
export async function saveOffline(owner,recipe,book,author,cover,attachments=[]){const row={key:owner+':'+recipe.id,owner,recipe:structuredClone(recipe),book:structuredClone(book),author:structuredClone(author),cover,attachments,saved_at:new Date().toISOString()};await request('recipes','readwrite',s=>s.put(row));return row;}
export async function removeOffline(owner,id){await request('recipes','readwrite',s=>s.delete(owner+':'+id));}
export async function clearOffline(owner){
 const db=await database();
 await new Promise((resolve,reject)=>{
  const tx=db.transaction(['recipes','meta'],'readwrite');
  const meta=tx.objectStore('meta');
  const identity=meta.get('active');
  identity.onsuccess=()=>{if(identity.result?.id===owner)meta.delete('active');};
  const recipes=tx.objectStore('recipes').openCursor();
  recipes.onsuccess=()=>{
   const row=recipes.result;
   if(!row)return;
   if(row.value.owner===owner)row.delete();
   row.continue();
  };
  tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error);
 });
}
export async function pruneOffline(owner,visible){const allowed=new Set(visible);let kept=false;for(const row of await listOffline(owner)){if(!allowed.has(row.recipe.id))await removeOffline(owner,row.recipe.id);else kept=true;}return kept;}

// Offline readers can generate a PDF without making every visitor download
// the print engine and its font files at install time.
export async function preparePrint(){
 if(!import.meta.env.PROD||!('serviceWorker' in navigator))return;
 const {active}=await navigator.serviceWorker.ready;
 if(!active)return;
 await new Promise((resolve,reject)=>{
  const channel=new MessageChannel();
  const finish=ok=>{
   clearTimeout(timeout);
   channel.port1.close();
   if(ok)resolve();
   else reject(Error('We couldn’t save the printing tools. Check your connection and try again.'));
  };
  const timeout=setTimeout(()=>finish(false),30000);
  channel.port1.onmessage=event=>finish(event.data);
  active.postMessage('prepare-print',[channel.port2]);
 });
}

// Sign-out locks device copies. Only a signed-in owner can reactivate them.
export function lockOffline(){return request('meta','readwrite',store=>store.delete('active'));}
