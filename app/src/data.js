import {initialCategories,normalizeTags,splitLegacyLabels} from './categories.js';
import {decodeRecipeText} from './import-parser.js';
import {slugify,normalizeIngredients,originalSystem} from './ingredients.js';
import {createClient} from '@supabase/supabase-js';
import {groceryIngredient,aisleFor,mergeGroceries} from './grocery.js';
import {sampleURL} from './photos.js';
const url=import.meta.env.VITE_SUPABASE_URL,key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const IMAGE_IMPORT_URL='https://heart-to-home-import.tarajeanmc.workers.dev';
// Local previews are outside the deployed Worker's origin list.
const origin=globalThis.location?.origin;
export const onlineRecipeReader=origin==='https://erickanderson.github.io'||
 (import.meta.env.MODE==='backend'&&origin==='http://127.0.0.1:5175'&&origin===import.meta.env.VITE_IMAGE_IMPORT_ORIGIN);
export const connected=!!(url&&key&&!key.startsWith('your-'));
export const client=connected?createClient(url,key):null;
let db,state;
const uuid=()=>crypto.randomUUID();
async function local(){if(state)return state;db=await new Promise((resolve,reject)=>{const r=indexedDB.open('heart-to-home-local',1);r.onupgradeneeded=()=>r.result.createObjectStore('app');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});state=await new Promise((resolve,reject)=>{const r=db.transaction('app').objectStore('app').get('state');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});if(!state){const {default:samples}=await import('./sample-recipes.json');const people=[['Erick','Indaiatuba','BR'],['Tara','Barrie','CA'],['Sandy','',''],['Haley','','']].map(([name,city,country])=>({id:uuid(),name,city,country,measurements:'metric',temperature:'c'}));const book={id:uuid(),name:'The Sunday Table',owner_id:people[0].id};state={profiles:people,cookbooks:[book],members:people.slice(1).map(p=>({cookbook_id:book.id,user_id:p.id,role:'editor'})),recipes:Object.entries(samples).map(([slug,r])=>({id:uuid(),cookbook_id:book.id,author_id:people.find(p=>p.name===r.author).id,title:r.name,story:r.story,ingredients:r.ingredients,steps:r.steps,servings:slug==='christmas'?24:slug==='brigadeiro'?20:4,yield_unit:slug==='christmas'?'cookies':slug==='brigadeiro'?'pieces':'servings',minutes:r.time.includes('hr')?75:parseInt(r.time)||20,tags:[r.diet||'Favorite'],photo_path:'sample:'+r.photo,source_url:'',revision:1,created_at:new Date().toISOString()})),recipe_attachments:[],recipe_links:[],comments:[],groceries:[],favourites:[],invites:[]};await persist();}state.recipe_attachments||=[];let changed=false;const seen=new Set();for(const r of state.recipes){if(r.categories?.includes('Appetisers')){r.categories=r.categories.map(c=>c==='Appetisers'?'Appetizers':c);changed=true;}if(!r.categories){Object.assign(r,splitLegacyLabels(r));changed=true;}if(!r.slug){let base=slugify(r.title),candidate=base,n=1;while(seen.has(candidate))candidate=base+'-'+(++n);r.slug=candidate;changed=true;}seen.add(r.slug);if(!r.status){r.status='published';changed=true;}if(!r.entry_measurements){r.entry_measurements=originalSystem(r.ingredients);changed=true;}}if(changed)await persist();return state;}
async function persist(){await new Promise((resolve,reject)=>{const tx=db.transaction('app','readwrite');tx.objectStore('app').put(state,'state');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
export async function user(){if(client){const {data,error}=await client.auth.getSession();if(error)throw error;return data.session?.user;}await local();return {id:state.profiles[0].id};}
export async function select(table,filters={}){
 let rows=[];
 if(client){
  // A library can span more than one API page. Read it in a stable order
  // before applying the user's category, sort and ten-recipe page.
  const paged=table==='groceries'||table==='recipe_categories'||table==='recipes'||table==='cookbooks'||table==='members'||table==='invites';
  const size=500;
  for(let start=0;;start+=size){
   let q=client.from(table).select('*');
   for(const [k,v]of Object.entries(filters))q=q.eq(k,v);
   if(paged)q=(table==='members'?q.order('cookbook_id').order('user_id'):q.order('id')).range(start,start+size-1);
   const {data,error}=await q;if(error)throw error;
   rows.push(...data);
   if(!paged||data.length<size)break;
  }
 }else{
  await local();
  rows=structuredClone(state[table].filter(r=>Object.entries(filters).every(([k,v])=>r[k]===v)));
 }
 return table==='recipes'?rows.map(decodeRecipeText):rows;
}
export async function categoryNames(){
 if(!client)return initialCategories;
 const rows=await select('recipe_categories');
 return rows.sort((a,b)=>a.id-b.id).map(row=>row.name);
}
export async function isAdmin(id){
 return connected&&(await select('app_admins',{user_id:id})).length===1;
}
export async function put(table,row,existing=false,revision){
 if(table==='recipes')row=decodeRecipeText(row);
 if(client){let q=existing?client.from(table).update(row).eq('id',row.id):client.from(table).insert(row);if(revision!==undefined)q=q.eq('revision',revision);const {data,error}=await q.select().single();if(error)throw error;return data;}await local();
 if(table==='recipes'){
  const original=existing&&state.recipes.find(r=>r.id===row.id);
  if(original)row={...original,...row};
  if(!row.categories?.length||row.categories.some(c=>!initialCategories.includes(c)))throw Error('Choose at least one category from the list.');
  row.tags=normalizeTags(row.tags||[],state.recipes.filter(r=>r.cookbook_id===row.cookbook_id).flatMap(r=>r.tags));
 }
 const saved={id:uuid(),revision:1,created_at:new Date().toISOString(),...row};if(table==='recipes'&&!existing){const base=slugify(row.title);let slug=base,n=1;while(state.recipes.some(r=>r.slug===slug))slug=base+'-'+(++n);saved.slug=slug;saved.entry_measurements=row.entry_measurements||originalSystem(row.ingredients);saved.status=row.status||'published';}if(existing){const i=state[table].findIndex(x=>x.id===row.id);if(i<0)throw Error('This item no longer exists');if(revision!==undefined&&state[table][i].revision!==revision)throw Error('This recipe changed. Reopen it before saving.');saved.revision=(state[table][i].revision||0)+1;state[table][i]={...state[table][i],...row,revision:saved.revision};}else state[table].push(saved);await persist();return saved;}
export async function remove(table,filters){if(client){let q=client.from(table).delete();for(const[k,v]of Object.entries(filters))q=q.eq(k,v);const {error}=await q;if(error)throw error;return;}await local();state[table]=state[table].filter(r=>!Object.entries(filters).every(([k,v])=>r[k]===v));if(table==='recipes'){const ids=new Set(state.recipes.map(r=>r.id));state.comments=state.comments.filter(r=>ids.has(r.recipe_id));state.favourites=state.favourites.filter(r=>ids.has(r.recipe_id));}if(table==='cookbooks'){const ids=new Set(state.cookbooks.map(r=>r.id));for(const t of ['recipes','members','groceries','invites'])state[t]=state[t].filter(r=>ids.has(r.cookbook_id));const recipes=new Set(state.recipes.map(r=>r.id));state.comments=state.comments.filter(r=>recipes.has(r.recipe_id));state.favourites=state.favourites.filter(r=>recipes.has(r.recipe_id));}await persist();}
export async function people(book){if(!client){await local();const owner=state.cookbooks.find(b=>b.id===book)?.owner_id;const ids=new Set([owner,...state.members.filter(m=>m.cookbook_id===book).map(m=>m.user_id)]);return structuredClone(state.profiles.filter(p=>ids.has(p.id)));}const {data,error}=await client.rpc('book_people',{book});if(error)throw error;return data;}
export async function acceptInvite(token){if(!client)throw Error('Invitations between accounts become available when shared sign-in is connected.');const {data,error}=await client.rpc('accept_invite',{invite_token:token});if(error)throw error;return data;}
export async function photo(path,bucket='recipes'){if(!path)return '';if(path.startsWith('sample:'))return sampleURL(path);if(!client)return path;const {data,error}=await client.storage.from(bucket).createSignedUrl(path,900);return error?'':data.signedUrl;}
export async function upload(file,folder,bucket='recipes'){if(!file)return null;if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)throw Error('Choose a JPG, PNG or WebP photo under 5 MB.');if(!client)return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});const name=folder+'/'+uuid()+'.'+file.type.split('/')[1];const {error}=await client.storage.from(bucket).upload(name,file);if(error)throw error;return name;}

export function requireAccount(){if(!connected)throw Error('Sign in with a real account to import, review drafts, edit or delete recipes. Shared accounts must be connected first.');}
export async function importURL(url){
 requireAccount();
 const {data,error}=await client.functions.invoke('import-recipe',{body:{url}});
 if(error||!data?.recipe)throw Error('Recipe unavailable.');
 return data.recipe;
}
export async function saveDraft(recipe,id,revision){requireAccount();const me=await user();if(!me)throw Error('Sign in to save your private draft.');return put('recipes',{...recipe,status:'draft',...(id?{id}:{author_id:me.id})},!!id,revision);}

export async function addGroceries(book,items,combine=false){const incoming=items.map(input=>{const ingredient=groceryIngredient(input);return {ingredient,aisle:aisleFor(ingredient.ingredient)};});if(client){const {error}=await client.rpc('merge_grocery_items',{book,items:incoming,combine_existing:combine});if(error)throw error;return;}await local();const existing=state.groceries.filter(r=>r.cookbook_id===book),others=state.groceries.filter(r=>r.cookbook_id!==book);let merged=combine?mergeGroceries(existing.filter(r=>r.checked),existing.filter(r=>!r.checked).map(r=>({...r,ingredient:groceryIngredient(r.ingredient||r.text)}))):mergeGroceries(existing,incoming);state.groceries=[...others,...merged.map(r=>({id:uuid(),created_at:new Date().toISOString(),cookbook_id:book,author_id:state.profiles[0].id,text:r.ingredient?.ingredient||r.text,...r}))];await persist();}
export async function attachFile(recipe,file,private_source=false){if(!['application/pdf','image/png','image/jpeg','image/webp','image/heic'].includes(file.type)||!file.size||file.size>10*1024*1024)throw Error('Choose a PDF, PNG, JPG or WebP file up to 10 MB.');const id=uuid(),path=recipe.id+'/'+id+'/original.'+({ 'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/heic':'heic'}[file.type]);let original_path=path;if(client){const {error}=await client.storage.from('attachments').upload(path,file);if(error)throw error;}else original_path=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});try{return await put('recipe_attachments',{id,recipe_id:recipe.id,author_id:(await user()).id,name:file.name.slice(0,240),mime:file.type,original_path,private_source});}catch(error){if(client)await client.storage.from('attachments').remove([path]);throw error;}}
export async function attachmentBlob(row,edited=false){const path=edited&&row.edited_path?row.edited_path:row.original_path;if(client){const {data,error}=await client.storage.from('attachments').download(path);if(error)throw error;return data;}return (await fetch(path)).blob();}
export async function saveAttachmentEdit(row,blob,page){const path=row.recipe_id+'/'+row.id+'/'+uuid()+'.jpg';let edited_path=path;if(client){const {error}=await client.storage.from('attachments').upload(path,blob,{contentType:'image/jpeg'});if(error)throw error;}else edited_path=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);});try{const saved=await put('recipe_attachments',{id:row.id,edited_path,page_number:page||null},true);if(client&&row.edited_path)await client.storage.from('attachments').remove([row.edited_path]);return saved;}catch(error){if(client)await client.storage.from('attachments').remove([path]);throw error;}}
export async function deleteAttachment(row){if(client){const {error}=await client.storage.from('attachments').remove([row.original_path,row.edited_path].filter(Boolean));if(error)throw error;}await remove('recipe_attachments',{id:row.id});}
export async function clearRecipeAttachments(id){for(const row of await select('recipe_attachments',{recipe_id:id}))await deleteAttachment(row);}

export async function credits(book){
 if(!client)return state.profiles;
 const {data,error}=await client.rpc('cookbook_credits',{book});
 if(error)throw error;
 return data;
}
export async function deleteCount(book){
 if(!client)return (await select('recipes',{cookbook_id:book})).length;
 const {data,error}=await client.rpc('cookbook_delete_count',{book});
 if(error)throw error;
 return data;
}
export async function setRole(book,user,role,previous){
 if(client){
  const {error}=await client.from('members').update({role}).eq('cookbook_id',book).eq('user_id',user).eq('role',previous).select().single();
  if(error)throw error;
 }else{
  const row=state.members.find(m=>m.cookbook_id===book&&m.user_id===user);
  if(row?.role!==previous)throw Error('Check this member’s access and try again.');
  row.role=role;await persist();
 }
}

export async function uploadCover(images,book){
 if(!client)return upload(images.thumb,book+'/covers');
 const folder=book+'/covers/'+uuid();
 if(images.full.type!==images.thumb.type)throw Error('Choose another cover photo and try again.');
 const extension='.'+images.full.type.split('/')[1];
 const full=folder+'/full'+extension;
 for(const [key,file] of Object.entries(images)){
  const {error}=await client.storage.from('recipes').upload(folder+'/'+key+extension,file,{contentType:file.type});
  if(error){await removeCover(book,full);throw error;}
 }
 return full;
}
export async function removeCover(book,path){
 if(client&&path?.startsWith(book+'/covers/'))await client.storage.from('recipes').remove([...new Set([path,path.replace('/full.','/thumb.')])]);
}

// A filtered delete can succeed without touching any rows under row security.
export async function removeExact(table,filters){
 if(!client){
  if((await select(table,filters)).length!==1)throw Error('This item is no longer available.');
  return remove(table,filters);
 }
 let q=client.from(table).delete();
 for(const [key,value] of Object.entries(filters))q=q.eq(key,value);
 const {error}=await q.select(table==='members'?'user_id':'id').single();
 if(error)throw error;
}

async function removeUnused(bucket,paths){
 if(!client)return;
 const unused=[];
 for(const path of new Set(paths.filter(Boolean))){
  const {data,error}=await client.rpc('unused_upload',{bucket,path});
  if(!error&&data===true)unused.push(path);
 }
 if(unused.length)await client.storage.from(bucket).remove(unused);
}
export async function removeContribution(recipe){
 const {id,status,author_id,cookbook_id,revision,photo_path}=recipe;
 const originals=await select('recipe_attachments',{recipe_id:id});
 await removeExact('recipes',{id,status,author_id,cookbook_id,revision});
 // Never remove media before the revision and access checks have succeeded.
 await Promise.allSettled([
  removeUnused('attachments',originals.flatMap(a=>[a.original_path,a.edited_path])),
  removeUnused('recipes',[photo_path,photo_path?.replace('/full.','/thumb.')])
 ]);
}

export async function deleteCookbook(book,expected_count){
 if(!client)return removeExact('cookbooks',{id:book.id,owner_id:book.owner_id});
 const {error}=await client.rpc('delete_confirmed_cookbook',{book:book.id,expected_name:book.name,expected_count});
 if(error)throw error;
 await removeCover(book.id,book.cover_path).catch(()=>{});
}

export async function contributions(user){
 const filters={author_id:user,status:'published'};
 if(!client)return select('recipes',filters);
 // Only book identifiers are needed for the private profile total.
 const rows=[];
 for(let start=0;;start+=500){
  const {data,error}=await client.from('recipes').select('cookbook_id').match(filters).order('id').range(start,start+499);
  if(error)throw error;
  rows.push(...data);
  if(data.length<500)return rows;
 }
}
