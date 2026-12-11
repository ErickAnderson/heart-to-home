// Private, explicit device copies. Never cache authenticated API responses in the service worker.
let opening;
function database(){return opening||=new Promise((resolve,reject)=>{const r=indexedDB.open('heart-to-home-offline',1);r.onupgradeneeded=()=>{r.result.createObjectStore('recipes',{keyPath:'key'});r.result.createObjectStore('meta');};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function request(store,mode,fn){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction(store,mode),r=fn(tx.objectStore(store));let value;r.onsuccess=()=>value=r.result;tx.oncomplete=()=>resolve(value);tx.onabort=tx.onerror=()=>reject(tx.error||r.error);});}
export async function offlineIdentity(){return request('meta','readonly',s=>s.get('active'));}
export async function rememberIdentity(profile){return request('meta','readwrite',s=>s.put(profile,'active'));}
export async function listOffline(owner){return (await request('recipes','readonly',s=>s.getAll())).filter(r=>r.owner===owner);}
export async function saveOffline(owner,recipe,book,author,cover,attachments=[]){const row={key:owner+':'+recipe.id,owner,recipe:structuredClone(recipe),book:structuredClone(book),author:structuredClone(author),cover,attachments,saved_at:new Date().toISOString()};await request('recipes','readwrite',s=>s.put(row));return row;}
export async function removeOffline(owner,id){await request('recipes','readwrite',s=>s.delete(owner+':'+id));}
export async function clearOffline(){const db=await database();await new Promise((resolve,reject)=>{const tx=db.transaction(['recipes','meta'],'readwrite');tx.objectStore('recipes').clear();tx.objectStore('meta').clear();tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error);});}
export async function pruneOffline(owner,visible){const allowed=new Set(visible);for(const row of await listOffline(owner))if(!allowed.has(row.recipe.id))await removeOffline(owner,row.recipe.id);}
