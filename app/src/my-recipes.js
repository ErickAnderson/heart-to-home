import {appLocale,escapeHTML as e} from './domain.js';
import {icon,enhanceSelects} from './icons.js';
import {confirmChange} from './editor.js';
import {validateIngredients,normalizeIngredients,recipeSlug} from './ingredients.js';
import {thumbnail} from './editor-media.js';
import {removeOffline} from './offline.js';
import * as api from './data.js';

const title=r=>r.title?.trim()||'Untitled recipe';
const edited=r=>r.updated_at||r.created_at;
const compare=(a,b)=>a.localeCompare(b,appLocale,{sensitivity:'base',numeric:true});
const key=value=>value.toLocaleLowerCase(appLocale).trim().replace(/\s+/g,' ');
const link=(route,label,symbol,style='btn-outline')=>`<a class="btn ${style}" href="#${e(route)}">${icon(symbol)}${e(label)}</a>`;
const add=()=>link('edit','Add a recipe','plus','btn-primary');

export function draftStatus(r,writable){
 if(r.time_mode==='import'||r.import_text)return 'Needs review';
 if(!writable||!r.title?.trim()||!r.categories?.length||!r.steps?.some(s=>s.trim()))return 'In progress';
 try{validateIngredients(normalizeIngredients(r.ingredients));}catch{return 'In progress';}
 return 'Ready to publish';
}

function card(r,canWrite){
 const draft=r.status==='draft',slug=recipeSlug(r);
 const status=draft?draftStatus(r,canWrite):'';
 const review=status==='Needs review';
 const button=draft?'Delete draft':'Remove recipe';
 return `<article class="personal-card ${draft?'draft-card':''}" data-id="${r.id}">
  <span class="book-cover" aria-hidden="true"></span>
  <div class="personal-info">
   <h3>${e(title(r))}</h3>
   ${r.source_author?`<p>Recipe by ${e(r.source_author)}</p>`:''}
   ${r.categories?.length?`<p>${e(r.categories.join(' · '))}</p>`:''}
   <small>Last edited ${e(new Date(edited(r)).toLocaleDateString(appLocale,{dateStyle:'medium'}))}</small>
   ${draft?`<span class="recipe-status ${review?'review':''}">${icon(review?'view-original':status==='In progress'?'edit':'check')}${status}</span>`:''}
   ${draft&&!canWrite?'<p>Choose a new cookbook before publishing.</p>':''}
  </div>
  <div class="personal-actions">
   ${draft?link('review/'+slug,review?'Review recipe':'Continue editing','edit','btn-primary'):
    link('recipe/'+slug,'View recipe','book','btn-primary')+(canWrite?link('edit/'+slug,'Edit recipe','edit'):'')}
   ${draft||canWrite?`<button class="btn btn-outline danger" data-remove>${icon('trash')}${button}</button>`:''}
  </div></article>`;
}

export async function myRecipes({shell,user,notice,problem,onOpen,active}){
 const [books,members,rows]=await Promise.all([api.select('cookbooks'),api.select('members',{user_id:user}),api.select('recipes',{author_id:user})]);
 if(!active())return;
 const names=new Map(books.map(b=>[b.id,b.name]));
 const writable=new Set(books.filter(b=>b.owner_id===user).map(b=>b.id));
 for(const m of members)if(m.role==='editor'&&names.has(m.cookbook_id))writable.add(m.cookbook_id);
 const recipes=new Map(rows.filter(r=>r.author_id===user&&(r.status==='draft'||names.has(r.cookbook_id))).map(r=>[r.id,r]));
 const restored=history.state?.workspace;
 const state=restored?.user===user?{...restored}:{user,tab:location.hash==='#my-recipes/published'?'published':'draft',query:'',book:'',sort:'edited'};
 if(location.hash==='#drafts')state.tab='draft';
 shell(`<div class="book-space personal">
  <div class="section-title"><h1>My recipes</h1>${add()}</div><p>Manage the recipes you’ve added to your cookbooks.</p>
  <div role="group" aria-label="Recipe status" class="personal-tabs">
  <button class="btn btn-outline" data-tab="draft"></button><button class="btn btn-outline" data-tab="published"></button></div>
  <p class="privacy">Your drafts are private until you publish them.</p>
  <div class="personal-filters">
   <label class="field">Search my recipes<input class="input" type="search"></label>
   <label class="field">Cookbook<select class="select" name="book"></select></label>
   <label class="field">Sort<select class="select" name="sort"><option value="edited">Last edited</option><option value="recent">Recently added</option><option value="name">A to Z</option></select></label>
  </div><p class="sr-only" role="status"></p><div class="personal-results"></div></div>`,'my-recipes');
 const root=document.querySelector('.personal'),find=s=>root.querySelector(s);
 const search=find('input'),filter=find('[name=book]'),sort=find('[name=sort]'),results=find('.personal-results');
 const photos=new Map();
 const current=()=>root.isConnected&&active();
 const group=r=>r.status==='draft'&&!writable.has(r.cookbook_id)?'unassigned':r.cookbook_id;
 const groupName=id=>names.get(id)||'Unassigned recipes';
 const saveState=()=>history.replaceState({...history.state,workspace:state},'','#my-recipes'+(state.tab==='published'?'/published':''));
 search.value=state.query;sort.value=state.sort;
 function render(){
  const draft=state.tab==='draft',all=[...recipes.values()],eligible=all.filter(r=>r.status===state.tab);
  const ids=[...new Set(eligible.map(group))].sort((a,b)=>Number(a==='unassigned')-Number(b==='unassigned')||compare(groupName(a),groupName(b)));
  for(const button of root.querySelectorAll('[data-tab]')){
   const tab=button.dataset.tab;
   button.setAttribute('aria-pressed',tab===state.tab);
   button.textContent=(tab==='draft'?'Drafts':'Published')+' ('+all.filter(r=>r.status===tab).length+')';
  }
  find('.privacy').hidden=!draft;
  if(!ids.includes(state.book))state.book='';
  filter.replaceChildren(new Option('All cookbooks',''),...ids.map(id=>new Option(groupName(id),id)));
  filter.value=state.book;
  saveState();
  const query=key(state.query),groups=new Map(ids.map(id=>[id,[]]));
  let total=0;
  for(const r of eligible){
   if(state.book&&group(r)!==state.book)continue;
   if(query&&!key([title(r),...r.categories||[],...r.tags||[]].join(' ')).includes(query))continue;
   groups.get(group(r)).push(r);total++;
  }
  const date=state.sort==='recent'?r=>r.created_at:edited;
  find('[role=status]').textContent=total+' matching '+(total===1?'recipe':'recipes');
  results.innerHTML=[...groups].map(([id,items])=>{
   if(!items.length)return '';
   items.sort(state.sort==='name'?(a,b)=>compare(title(a),title(b)):(a,b)=>Date.parse(date(b))-Date.parse(date(a)));
   return `<section><h2>${e(groupName(id))} <small>· ${items.length} ${items.length===1?'recipe':'recipes'}</small></h2>
    ${items.map(r=>card(r,writable.has(id))).join('')}</section>`;
  }).join('')||(eligible.length?`<div class="library-empty"><h2>No matching recipes.</h2><p>Try another search or clear your filters.</p>
   <button class="btn btn-outline" data-reset>${icon('close')}Clear filters</button></div>`:
   `<div class="library-empty"><h2>${draft?'No drafts yet.':'You haven’t published any recipes yet.'}</h2>
    <p>${draft?'Start a recipe or import one and save it for later.':'Share a recipe with one of your cookbooks when you’re ready.'}</p>${add()}</div>`);
  for(const el of results.querySelectorAll('[data-id]')){
   const path=thumbnail(recipes.get(el.dataset.id).photo_path);
   if(!path)continue;
   if(!photos.has(path))photos.set(path,api.photo(path).catch(()=>''));
   photos.get(path).then(url=>{
    if(!url||!el.isConnected)return;
    const img=new Image();img.alt='';img.loading='lazy';img.onerror=()=>img.remove();img.src=url;
    el.querySelector('.book-cover').append(img);
   });
  }
 }
 function update(){state.query=search.value;state.book=filter.value;state.sort=sort.value;render();}
 search.oninput=filter.onchange=sort.onchange=update;
 let removing=false;
 root.onclick=async ev=>{
  const b=ev.target.closest('button,a');
  if(!b)return;
  if(b.dataset.tab){state.tab=b.dataset.tab;render();return;}
  if(b.hasAttribute('data-reset')){search.value=filter.value='';update();search.focus();return;}
  if(b.hash){onOpen(b.hash,location.hash);return;}
  if(!b.hasAttribute('data-remove')||removing)return;
  const r=recipes.get(b.closest('[data-id]').dataset.id),draft=r.status==='draft';
  removing=true;
  try{
   const others=!draft&&(await api.select('members',{cookbook_id:r.cookbook_id})).length>0;
   if(!current())return;
   const confirmed=draft?await confirmChange('Delete this draft?',`“${title(r)}” will be permanently deleted. This cannot be undone.`,'Delete draft','Keep draft'):
    await confirmChange('Remove this recipe?',`“${title(r)}” will be permanently removed from “${names.get(r.cookbook_id)}”${others?' and will no longer be available to its members':''}. This cannot be undone.`,'Remove recipe','Keep recipe');
   if(!confirmed||!current())return;
   b.disabled=true;b.setAttribute('aria-busy','true');
   await api.removeContribution(r);
   if(!draft)await removeOffline(user,r.id).catch(()=>{});
   if(!current())return;
   recipes.delete(r.id);render();find('[aria-pressed=true]').focus();notice(draft?'Draft deleted.':'Recipe removed.');
  }catch{if(current())problem(draft?'We couldn’t delete this draft. Your draft is still here. Please try again.':'We couldn’t remove this recipe. Your recipe is still here. Please try again.');}
  finally{removing=false;b.disabled=false;b.removeAttribute('aria-busy');}
 };
 enhanceSelects(root);render();
}
