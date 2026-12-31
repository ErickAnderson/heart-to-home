import {appLocale,escapeHTML as e} from './domain.js';
import {ingredientText,recipeSlug} from './ingredients.js';
import {sourceCredit} from './recipe-import-ui.js';
import {icon} from './icons.js';

const perPage=10;
const count=(n,noun='recipe')=>`${n} ${noun}${n===1?'':'s'}`;
const key=text=>text.trim().replace(/\s+/gu,' ').toLowerCase();
const byName=(a,b)=>a.localeCompare(b,appLocale,{sensitivity:'base',numeric:true});

export function invitationToken(value){
 const hash=value.trim().split('#').at(-1);
 const match=/^(?:invite\/)?([a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12})$/i.exec(hash);
 if(!match)throw Error('Paste a cookbook invitation link or its invitation code.');
 return match[1];
}

export function libraryResults(recipes,state,favourites,catalog,people=new Map(),books=new Map()){
 const query=key(state.query);
 const matches=recipes.filter(r=>(!state.contributor||r.author_id===state.contributor)&&(!state.favourites||favourites.has(r.id))&&
  (!query||key([r.title,people.get(r.author_id)?.name,books.get(r.cookbook_id)?.name,...r.ingredients.map(ingredientText),...(r.categories||[]),...(r.tags||[])].join(' ')).includes(query)));
 const options=catalog.map(label=>({label,id:key(label),count:0}));
 const allowed=new Map(options.map(option=>[option.label,option]));
 const filtered=[];
 for(const recipe of matches){
  const assigned=(recipe.categories||[]).map(name=>allowed.get(name)).filter(Boolean);
  if(!state.category||assigned.some(c=>c.id===state.category))filtered.push(recipe);
  for(const category of assigned)category.count++;
 }
 const selected=options.find(c=>c.id===state.category&&c.count);
 if(state.category&&!selected)filtered.push(...matches);
 filtered.sort(state.sort==='name'?(a,b)=>byName(a.title,b.title):(a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));
 const total=filtered.length,pages=Math.ceil(total/perPage),page=Math.min(state.page,pages||1);
 const start=(page-1)*perPage;
 return {options:options.filter(c=>c.count),total,page,pages,start,available:matches.length,title:selected?.label||'All recipes',rows:filtered.slice(start,start+perPage)};
}

function cover(path){
 return `<span class="book-cover" aria-hidden="true" ${path?`data-photo="${e(path)}"`:''}></span>`;
}
function cookbookCard(book,user,owner,n){
 const owned=book.owner_id===user;
 return `<a class="cookbook-card" href="#book/${e(book.id)}">
  ${cover(book.cover_path)}
  <div class="book-copy"><h3>${e(book.name)}</h3><p>${e(owner)} · ${count(n)}</p>
   <span class="ownership ${owned?'mine':''}">${owned?'Owned by you':'Shared with you'}</span>
  </div>
 </a>`;
}
function recipeCard(r,book,author){
 const same=r.source_author&&key(r.source_author)===key(author||'');
 const meta=[same||!author?'':'Added by '+author,r.minutes?`${r.minutes} min`:'',r.servings?`${r.servings} ${r.yield_unit}`:''].filter(Boolean);
 return `<article class="recipe-card"><a href="#recipe/${e(recipeSlug(r))}">
  ${cover(r.photo_path)}
  <div class="book-copy"><h3>${e(r.title)}</h3>${book?`<p class="result-book">${e(book.name)}</p>`:''}
  ${r.source_author?`<p class="recipe-credit">Recipe by ${e(r.source_author)}</p>`:''}
  <p>${e(meta.join(' · '))}</p>
  <div class="category-tags">${(r.categories||[]).map(t=>`<span>${e(t)}</span>`).join('')}</div></div>
 </a>${sourceCredit(r,true)}</article>`;
}
function pager({page,pages,start,total,rows}){
 if(pages<2)return '';
 const button=(n,label,name)=>`<button class="btn btn-outline" data-page="${n}" aria-label="${name}" ${n===page?'aria-current="page"':''} ${n<1||n>pages?'disabled':''}>${label}</button>`;
 const first=Math.max(1,Math.min(page-1,pages-2));
 const numbers=Array.from({length:Math.min(3,pages)},(_,i)=>first+i);
 return `<nav class="recipe-pages" aria-label="Recipe pages">
  ${button(page-1,icon('previous'),'Previous page')}
  ${numbers.map(n=>button(n,n,'Page '+n)).join('')}
  ${button(page+1,icon('next'),'Next page')}</nav>
  <p class="page-info">Showing ${start+1}–${start+rows.length} of ${total} recipes</p>`;
}
function moreMenu(owned){
 return `<details class="book-more"><summary class="btn btn-outline" aria-label="More cookbook options">${icon('options')}<span>More</span></summary>
  <div class="book-menu">
   <button class="btn btn-ghost" data-library="favourites" aria-pressed="false">${icon('favourite')}Favorites</button>

   <button class="btn btn-ghost" data-action="pdf-export">${icon('pdf-export')}Make cookbook PDF</button>
   ${owned?'':`<button class="btn btn-outline danger" data-action="leave-book">${icon('leave-book')}Leave cookbook</button>`}
   <a class="btn btn-ghost" href="#offline">${icon('offline')}Saved offline</a>
  </div></details>`;
}
export function bookFields(book={}){
 return `<label class="field">Cookbook name<input class="input" name="name" required maxlength="60" pattern=".*\\S.*" value="${e(book.name)}"></label>
  <label class="field">Description (optional)<textarea class="textarea" name="description" rows="3" maxlength="200">${e(book.description)}</textarea></label>
  <label class="field">Cover image (optional)<input class="file-input" type="file" name="cover" accept="image/jpeg,image/png"></label>
  <p class="hint">Choose a JPG or PNG up to 5 MB. The center of the photo will fit the cover.</p>
  ${book.cover_path?' <label class="image-review-check"><input class="checkbox" type="checkbox" name="remove_cover">Remove cover image</label>':''}`;
}

export async function coverFile(file){
 if(!file)return null;
 if(!['image/jpeg','image/png'].includes(file.type)||file.size>5*1024*1024)throw Error('Choose a JPG or PNG up to 5 MB.');
 let image;
 try{image=await createImageBitmap(file);}catch{throw Error('Choose another photo. This one could not be opened.');}
 try{
  const w=Math.min(image.width,image.height*4/3),h=w*3/4;
  const resize=async max=>{
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.floor(Math.min(max,w)));canvas.height=Math.max(1,Math.floor(canvas.width*.75));
   const ctx=canvas.getContext('2d');
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(image,(image.width-w)/2,(image.height-h)/2,w,h,0,0,canvas.width,canvas.height);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.83));
   if(!blob)throw Error('Choose another cover photo and try again.');
   return blob;
  };
  return {full:await resize(1600),thumb:await resize(480)};
 }finally{image.close();}
}
function libraryForms(connected){
 const cancel=`<button class="btn btn-outline" type="button" data-library="cancel">${icon('close')}Cancel</button>`;
 return `<form id="new-book" class="panel" hidden>
  ${bookFields()}
  <div class="form-actions"><button type="submit" class="btn btn-primary">${icon('book')}Create cookbook</button>${cancel}</div></form>
  <form id="join-book" class="panel" hidden>
  ${connected?`<label class="field">Invitation link or code<input class="input" name="invite" autocomplete="off" required></label>
   <p>Paste the invitation from the cookbook owner.</p><p class="invite-error" role="alert"></p>`:'<p>Sign in to the connected app to join a shared cookbook.</p>'}
  <div class="form-actions">${connected?`<button type="submit" class="btn btn-primary">${icon('invite')}Join cookbook</button>`:''}${cancel}</div></form>`;
}
function landing(profile,books,connected){
 const name=profile.name?.trim().split(/\s+/)[0];
 const who=name?', '+e(name):'';
 const [hello,message]=[
  ['What’s cooking'+who+'?','Something delicious is always better shared.'],
  ['Welcome back'+who+'.','What are we making today?'],
  ['Hi'+(name?' '+e(name):'')+',','the kitchen’s warm and the cookbooks are open.'],
  ['Good to see you'+who+'.','Who are you cooking for today?']
 ][Math.floor(Math.random()*4)];
 return `<section class="welcome"><h1>${hello}</h1><p>${message}</p></section>
  <label class="search-label" for="search">Search all recipes</label>
  <div class="search-control">${icon('search')}<input class="input" id="search" type="search" placeholder="Recipe, ingredient or tag…"><button class="btn btn-ghost clear-search" data-library="clear" aria-label="Clear search" hidden>${icon('close')}</button></div>
  <div class="categories" role="group" aria-label="Recipe categories"></div>
  <section class="shelf"><div class="shelf-heading">
   <div><h2>Your cookbooks</h2><p>${count(books.length,'cookbook')}</p></div>
   <a class="btn btn-outline" href="#my-recipes">${icon('drafts')}My recipes</a>
   <div class="shelf-actions">
    <button class="btn btn-primary" data-library="new-book" aria-controls="new-book" aria-expanded="false">${icon('plus')}Create a cookbook</button>
    <button class="btn btn-outline" data-library="join-book" aria-controls="join-book" aria-expanded="false">${icon('invite')}Join a cookbook</button>
   </div></div>
   ${libraryForms(connected)}
   ${books.length?'<div class="cookbook-grid"></div>':`<div class="library-empty">${icon('book')}<h2>Make room at your table.</h2><p>Create your first private cookbook or join one with an invitation from a friend.</p></div>`}
  </section>`;
}
function individual(book,owner,n,editable,memberCount,owned){
 return `<a class="btn btn-ghost all-books" href="#book">${icon('back')}All cookbooks</a>
  <section class="book-heading">${cover(book.cover_path)}
   <div><h1>${e(book.name)}</h1><p>By ${e(owner)} · ${count(n)}</p>${book.description?`<p>${e(book.description)}</p>`:''}
   </div>
   <div class="book-links">
    <a class="btn btn-outline people-link" href="#book/${book.id}/people">${icon('people')}Our people · ${memberCount}</a>
    ${owned?`<a class="btn btn-outline" href="#book/${book.id}/settings">${icon('admin')}Settings</a>`:''}
    ${moreMenu(owned)}
   </div>
  </section>
  ${!n?`<section class="library-empty">${icon('favourite')}<h2>Every cookbook starts somewhere.</h2>
   ${editable?`<p>Add your first recipe and start collecting the food and stories you love.</p><a class="btn btn-primary" href="#edit">${icon('plus')}Add the first recipe</a>`:
   '<p>The first recipe will appear here when someone shares it with the cookbook.</p>'}</section>`:''}`;
}

export function renderLibrary({shell,catalog,books,book,recipes,people,profile,editable,connected,roster,favourites,photo,restore,onOpen}){
 const params=new URLSearchParams(location.hash.split('?')[1]);
 const state=restore||{query:'',category:book?params.get('cat')||'':'',all:false,favourites:!!book&&params.has('favorites'),
  sort:!book||params.get('sort')==='az'?'name':'recent',page:book?Math.max(1,parseInt(params.get('page'),10)||1):1};
 const contributor=book&&roster.find(p=>p.id===params.get('by'));
 state.contributor=contributor?.id;
 const bookMap=new Map(books.map(b=>[b.id,b]));
 const owner=b=>people.get(b.owner_id)?.name||'Owner';
 const hasRecipes=!book||recipes.length>0;
 shell(`<div class="library ${book?'individual':'landing'}">
  ${book?individual(book,owner(book),recipes.length,editable,roster.length,book.owner_id===profile.id):landing(profile,books,connected)}
  ${hasRecipes?`<div class="catalogue">
   ${book?'<div class="categories" role="group" aria-label="Recipe categories"></div>':''}
   <section class="results"><div class="results-bar">
    <div tabindex="-1" class="results-summary" aria-live="polite"></div>
    ${book?`<label class="sort">Sort by<select class="select" aria-label="Sort by"><option value="recent">Newest</option><option value="name">A to Z</option></select></label>`:
     `<button class="btn btn-outline" data-library="clear">${icon('close')}Clear filters</button>`}
   </div><div class="result-list"></div></section></div>`:''}</div>`);
 const root=document.querySelector('.library');
 const find=selector=>root.querySelector(selector);
 const menu=find('.book-more');
 const photos=new Map();
 function loadPhotos(container){
  for(const target of container.querySelectorAll('[data-photo]')){
   const path=target.closest('.book-heading')?target.dataset.photo:target.dataset.photo.replace('/full.','/thumb.');
   if(!photos.has(path))photos.set(path,photo(path));
   photos.get(path).then(url=>{
    if(!url||!target.isConnected)return;
    const img=document.createElement('img');
    img.alt='';img.loading='lazy';img.width=480;img.height=360;
    img.onload=()=>target.classList.add('has-image');
    img.src=url;
    target.append(img);
   }).catch(()=>{}); // Leave the branded cover if a private image is unavailable.
  }
 }
 if(books.length&&!book){
  const totals=new Map();
  for(const r of recipes)totals.set(r.cookbook_id,(totals.get(r.cookbook_id)||0)+1);
  find('.cookbook-grid').innerHTML=[...books].sort((a,b)=>Number(b.owner_id===profile.id)-Number(a.owner_id===profile.id)||byName(a.name,b.name))
   .map(b=>cookbookCard(b,profile.id,owner(b),totals.get(b.id)||0)).join('');
 }
 loadPhotos(root);
 if(menu){
  const close=()=>{menu.open=false;menu.querySelector('summary').focus();};
  menu.onkeydown=event=>{if(event.key==='Escape')close();};
  menu.onfocusout=event=>{if(event.relatedTarget&&!menu.contains(event.relatedTarget))menu.open=false;};
  menu.querySelector('.book-menu').onclick=close;
  const toggle=find('[data-library=favourites]');
  toggle.disabled=!recipes.length;
  toggle.onclick=()=>{state.favourites=!state.favourites;state.category='';state.page=1;update();};
 }
 if(!hasRecipes)return;
 const cats=find('.categories'),summary=find('.results-summary'),list=find('.result-list');
 const search=find('#search'),sort=find('.sort select');
 function update(){
  const data=libraryResults(recipes,state,favourites,catalog,people,bookMap);
  if(!data.options.some(c=>c.id===state.category))state.category='';
  if(book){
   const query=new URLSearchParams();
   if(state.contributor)query.set('by',state.contributor);
   if(state.category)query.set('cat',state.category);
   if(state.sort==='name')query.set('sort','az');
   if(data.page>1)query.set('page',data.page);
   if(state.favourites)query.set('favorites','1');
   history.replaceState(history.state,'','#book/'+book.id+(query.size?'?'+query:''));
  }
  state.page=data.page;
  const searching=!!(state.query.trim()||state.category||state.all);
  if(!book){find('.clear-search').hidden=!search.value&&!searching;find('.shelf').hidden=searching;find('.catalogue').hidden=!searching;}
  else find('[data-library=favourites]').setAttribute('aria-pressed',state.favourites);
  const options=[{id:'',label:'All recipes',count:data.available},...data.options];
  const focused=cats.contains(document.activeElement);
  cats.innerHTML=options.map(({id,label,count})=>`<button class="btn" data-category="${e(id)}" aria-pressed="${!!(book||searching)&&state.category===id}">
   ${e(label)}${book?`<small>${count}</small>`:''}</button>`).join('');
  const active=find('[data-category][aria-pressed=true]');
  if(focused)active?.focus({preventScroll:true});
  if(active)cats.scrollLeft=Math.max(0,active.offsetLeft-(cats.clientWidth-active.offsetWidth)/2);
  else cats.scrollLeft=0;
  if(!book&&!searching){list.replaceChildren();return;}
  const label=state.favourites?(state.category?'Favorites · '+data.title:'Favorites'):data.title;
  summary.innerHTML=`<h2>${e(label)}</h2><p>${count(data.total)}</p>`;
  const reset=`<button class="btn btn-outline" data-library="clear">${icon('close')}Clear filters</button>`;
  list.innerHTML=(state.contributor?`<div class="contributor-filter">Recipes added by ${e(contributor.name)}
    <button class="btn btn-outline" data-library="clear-person">${icon('close')}Clear contributor</button></div>`:'')+(state.favourites?reset:'')+(data.total?
   `<div class="recipe-grid">${data.rows.map(r=>recipeCard(r,book?null:bookMap.get(r.cookbook_id),people.get(r.author_id)?.name)).join('')}</div>${pager(data)}`:
   `<div class="library-empty">${icon('search')}<h3>${state.favourites?'No favorites here yet.':'No recipes found.'}</h3>
    <p>${state.favourites?'Save a favorite from a recipe to find it here.':'Try another recipe name or ingredient, or clear the filters.'}</p></div>`);
  loadPhotos(list);
 }
 let timer;
 if(search){
  search.value=state.query;
  search.oninput=()=>{
   clearTimeout(timer);
   find('.clear-search').hidden=!search.value&&!state.category;
   const query=search.value.trim();
   const run=()=>{if(!root.isConnected)return;state.query=query.length>=2?query:'';state.page=1;state.all=false;update();};
   if(query.length>=2)timer=setTimeout(run,300);else run();
  };
 }else{
  sort.value=state.sort;
  sort.onchange=()=>{state.sort=sort.value;state.page=1;update();};
 }
 root.onclick=event=>{
  const button=event.target.closest('button,a');
  if(!button)return;
  if(button.matches('.recipe-card>a'))onOpen({...state,scroll:window.scrollY},button.hash);
  const {library,category,page}=button.dataset;
  if(['new-book','join-book','cancel'].includes(library)){
   const previous=find('.shelf-actions [aria-expanded=true]');
   for(const opener of root.querySelectorAll('.shelf-actions button')){
    const form=find('#'+opener.dataset.library);
    form.hidden=opener!==button||!form.hidden;
    opener.setAttribute('aria-expanded',!form.hidden);
    if(!form.hidden)(form.querySelector('input')||form.querySelector('button')).focus();
   }
   if(library==='cancel')previous?.focus();
  }else if(category!==undefined){
   state.all=!category;state.category=category;state.page=1;update();
  }else if(library==='clear-person'){
   state.contributor=null;state.page=1;update();summary.focus();
  }else if(library==='clear'){
   Object.assign(state,{query:'',category:'',all:false,favourites:false,contributor:null,page:1});
   clearTimeout(timer);if(search)search.value='';
   update();(search||find('[data-category]')).focus();
  }else if(page){
   state.page=Number(page);update();
   summary.focus({preventScroll:true});
   find('.catalogue').scrollIntoView({block:'start'});
  }
 };
 update();
}
