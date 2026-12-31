import {directory,peoplePage,settingsPage,settingsDirty} from './people.js';
import {myRecipes} from './my-recipes.js';
import {entryMarkup,readingNotice} from './recipe-entry.js';
import {setupMedia,saveWithMedia} from './editor-media.js';
import {imageReview,requestRecipe,validateText} from './image-import.js';
import {sourceCredit,offerFallback,highlightMissing,readCookbook,parsePastedRecipe} from './recipe-import-ui.js';
import {renderLibrary,invitationToken,bookFields,coverFile} from './cookbooks.js';
import {suggestCategories,suggestTags,categoryPicker,categoryChoices,selectedCategories,chooseCategories,normalizeTags,recipeLabels} from './categories.js';
import {icon,iconAction,stepButtons,enhanceSelects} from './icons.js';
import * as api from './data.js';
import {ingredientRow,readIngredientRows,fillIngredients,addSection,confirmChange,editorState,setupTimes} from './editor.js';
import {ingredientText,normalizeIngredients,formatIngredient,originalSystem,recipeSlug,scaleIngredient,quantity} from './ingredients.js';
import {decodeRecipeText} from './import-parser.js';
import {appLocale,escapeHTML as e,personLabel,lines,scale,ingredientDisplay,temperatureDisplay} from './domain.js';
import {attachmentsPanel,cropAttachment} from './attachments.js';
import * as offline from './offline.js';
import {aisles,aisleFor} from './grocery.js';
import {featureDialog,closeFeatureDialog} from './feature-dialog.js';
let offlineGeneration=0,offlineMode=false,offlineRows=[],offlineSnapshot=null,offlineURLs=[];
const $=s=>document.querySelector(s),root=$('#app');
let appAdmin=false,credits=[],categoryChannel,catalog=[],me,profile,books=[],book,roster=[],recipes=[],fav=[],prefs={},current,amount,recipeMeasurements,editingDraft=null,step=0,wakeLock,noticeTimer,poll;
const base=import.meta.env.BASE_URL;
const splash=root.querySelector('.splash');
function brandLink(destination){
 return `<a class="brand" href="${e(destination)}" aria-label="Heart to Home">
  <img class="brand-primary" src="${base}assets/logo-primary.svg" alt="">
  <img class="brand-compact" src="${base}assets/logo-compact.svg" alt="">
  <img class="brand-mark" src="${base}assets/logo-mark.svg" alt="">
  <img class="brand-print" src="${base}assets/logo-monochrome.svg" alt="">
 </a>`;
}
// Keep touch feedback immediate, including browsers with delayed :active styling.
let pressedControl;
function clearPressed(){pressedControl?.classList.remove('is-pressed');pressedControl=null;}
root.addEventListener('pointerdown',ev=>{
 if(!['touch','pen'].includes(ev.pointerType))return;
 const control=ev.target.closest('button:enabled,a[href],summary,.measurement-toggle label,.image-review-check');
 if(!control||control.closest('[inert]'))return;
 clearPressed();pressedControl=control;control.classList.add('is-pressed');
});
window.addEventListener('pointerup',clearPressed);
window.addEventListener('pointercancel',clearPressed);
window.addEventListener('blur',clearPressed);

const formData=f=>Object.fromEntries(new FormData(f));
const action=(label,name,extra='',style='btn-primary')=>`<button type="button" class="btn ${style}" data-action="${name}" ${extra}>${icon(name)}${label}</button>`;
const field=(label,name,value='',type='text',extra='')=>type==='number'?`<div class="field"><label for="field-${name}">${label}</label><div class="quantity-control join"><input class="input join-item" id="field-${name}" type="number" inputmode="decimal" name="${name}" value="${e(value)}" ${extra}>${stepButtons(label.toLowerCase())}</div></div>`:`<label class="field">${label}<input class="${type==='file'?'file-input':'input'}" type="${type}" name="${name}" value="${e(value)}" ${extra}></label>`;
const area=(label,name,value='',extra='')=>`<label class="field">${label}<textarea class="textarea" name="${name}" rows="5" ${extra}>${e(value)}</textarea></label>`;
function notice(text,tone='success'){
 const box=$('#notice');
 box.dataset.tone=tone;box.textContent=text;box.hidden=false;
 clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>box.hidden=true,4000);
}
function friendly(error){
 const message=error?.message||'';
 if(/invalid login credentials/i.test(message))return 'Check your email and password and try again.';
 if(/invitation/i.test(message))return 'Check the invitation link or ask the Owner for a new one.';
 if(/fetch|network|offline/i.test(message))return 'Check your internet connection and try again.';
 if(/^(?:Only |You |Your |This |Choose |Paste |Each |Every |Enter |Use |Check |Add |Sign |A |We |Recipe |No |Please |The |An |Select |Keep |Open |Category |That |Email |Password |Save |Import |Invitation |Up to )/i.test(message)&&
  !/json|api\b|schema|payload|database|sync\b|backup file|file format|server|request|constraint|policy|token|status code|supabase|error:|https?:/i.test(message))return message;
 return 'We couldn’t finish that. Reopen the page and try again.';
}
// Keep the browser's native validation and leave a persistent, associated hint.
let errorSequence=0;
function fieldError(input,message){
 if(input.dataset.errorId)return;
 const error=document.createElement('span');
 error.className='field-error';
 error.id='field-error-'+(++errorSequence);
 error.textContent=message;
 input.dataset.errorId=error.id;
 input.setAttribute('aria-invalid','true');
 input.setAttribute('aria-describedby',[input.getAttribute('aria-describedby'),error.id].filter(Boolean).join(' '));
 const group=input.closest('.category-picker,.password-control,.quantity-control,.select-control,.image-review-check');
 if(group?.matches('.category-picker'))group.append(error);
 else (group||input).after(error);
}
root.addEventListener('invalid',event=>fieldError(event.target,event.target.validationMessage),true);
root.addEventListener('input',event=>{
 const input=event.target.closest('.category-picker')?.querySelector('[aria-invalid]')||event.target;
 const id=input.dataset.errorId;
 if(!id)return;
 document.getElementById(id)?.remove();
 input.removeAttribute('aria-invalid');
 const prior=input.getAttribute('aria-describedby')?.split(' ').filter(value=>value!==id).join(' ');
 if(prior)input.setAttribute('aria-describedby',prior);
 else input.removeAttribute('aria-describedby');
 delete input.dataset.errorId;
});
function problem(message){
 let alert=$('#problem');
 if(!alert){alert=document.createElement('div');alert.id='problem';alert.setAttribute('role','alert');document.body.append(alert);}
 alert.innerHTML=`<span>${e(message)}</span><button class="btn btn-outline" aria-label="Dismiss message">${icon('close')}Dismiss</button>`;
 alert.querySelector('button').onclick=()=>alert.remove();
}
function go(route){if(location.hash===route)routePage();else location.hash=route;}

const navIcon=name=>icon(name==='edit'?'plus':name==='my-recipes'?'drafts':name);
function shell(content,active='book'){root.innerHTML=`<div class="app"><header>${brandLink('#book')}<a class="profile-link" href="#profile" aria-label="Your profile">${e(profile?.name?.[0]||'♡')}</a></header>${!api.connected?'<details class="local-banner"><summary>Local review · Saved on this device</summary><p>Shared accounts are not connected yet. Recipes and changes stay in this browser.</p></details>':''}<div id="connection" ${navigator.onLine?'hidden':''}>You’re offline. Open your saved recipes for cooking and reading.</div><main>${content}</main><nav class="dock-nav" aria-label="Main navigation">${(offlineMode?[['offline','Saved offline']]:[['book','Cookbooks'],['edit','Add recipe'],['groceries','Groceries'],['my-recipes','My recipes']]).map(([r,l])=>`<a href="#${r}" ${active===r?'aria-current="page"':''}>${navIcon(r)}<span>${l}</span></a>`).join('')}</nav></div>`;enhanceSelects(root);}
async function avatar(p){const src=await api.photo(p?.avatar_path,'avatars');return src?`<img class="avatar" src="${e(src)}" alt="${e(p.name)}">`:`<span class="avatar initial" aria-hidden="true">${e(p?.name?.[0]||'?')}</span>`;}
function member(id){return roster.find(p=>p.id===id)||credits.find(p=>p.id===id)||{name:'Contributor'};}
function canEdit(){return !offlineMode&&!!me&&(book?.owner_id===me.id||members.find(m=>m.user_id===me.id)?.role==='editor');}
function canEditRecipe(r){return api.connected&&canEdit()&&r.cookbook_id===book.id&&r.author_id===me.id;}
function canDeleteRecipe(r){return canEditRecipe(r)||(!offlineMode&&api.connected&&!!me&&r.status==='published'&&(book?.owner_id===me.id||appAdmin));}
let members=[];
let published=[],returnView=null,libraryVersion=0;
async function loadBook(requested,recipeId,initial=false){
 const version=++libraryVersion;
 // A direct link or the initial offline access check needs the full library.
 // Once browsing, refresh just the chosen cookbook when its ID is known.
 const known=recipeId&&published.find(r=>r.id===recipeId||recipeSlug(r)===recipeId);
 const scope=!initial&&(known?.cookbook_id||books?.find(b=>b.id===requested)?.id);
 const filters={status:'published'};
 if(scope)filters.cookbook_id=scope;
 const [available,all,names]=await Promise.all([api.select('cookbooks'),api.select('recipes',filters),api.categoryNames()]);
 if(version!==libraryVersion)return false;
 const ids=new Set(available.map(b=>b.id));
 const visible=all.filter(r=>ids.has(r.cookbook_id));
 const target=recipeId&&visible.find(r=>r.id===recipeId||recipeSlug(r)===recipeId);
 const chosen=target?.cookbook_id||requested||book?.id||localStorage.getItem('hth-active-book');
 if(scope&&!ids.has(scope))return loadBook(requested,recipeId,true);
 const next=available.find(b=>b.id===chosen)||(requested?null:available[0]);
 const [people,roles,stars,authors]=next?await Promise.all([
  api.people(next.id),api.select('members',{cookbook_id:next.id}),api.select('favourites',{user_id:me.id}),api.credits(next.id)
 ]):[[],[],[],[]];
 if(version!==libraryVersion)return false;
 catalog=names;books=available;book=next;published=visible;
 roster=people;credits=authors;members=roles;fav=stars;
 recipes=visible.filter(r=>r.cookbook_id===book?.id);
 if(book){
  localStorage.setItem('hth-active-book',book.id);
  if(canEdit()&&(target||requested))localStorage.setItem('hth-writable-'+me.id,book.id);
 }
 else localStorage.removeItem('hth-active-book');
 return true;
}
async function loadRouteBook(initial=false){
 const [route,id]=location.hash.slice(1).split('?')[0].split('/');
 return loadBook(route==='book'?id:null,route==='recipe'?id:null,initial);
}
async function joinBook(token){
 const id=await api.acceptInvite(invitationToken(token));
 localStorage.removeItem('hth-pending-invite');
 notice('Cookbook joined.');return '#book/'+id;
}
async function boot(){try{offlineMode=false;offlineSnapshot=null;if(!navigator.onLine&&!location.hash.startsWith('#shared/')){const identity=await offline.offlineIdentity();if(identity){me={id:identity.id};profile=identity;prefs={measurements:profile.measurements||'metric',temperature:profile.temperature||'c'};offlineMode=true;await offlinePage(location.hash.split('/')[0]==='#offline'?location.hash.split('/')[1]:null);return;}}if(location.hash.startsWith('#shared/')){await sharedPage(location.hash.split('/').at(-1));return;}me=await api.user();if(!me){authPage();return;}appAdmin=await api.isAdmin(me.id);profile=(await api.select('profiles',{id:me.id}))[0];if(!profile)throw Error('Your profile could not be loaded.');prefs={measurements:profile.measurements||'metric',temperature:profile.temperature||'c'};const pending=localStorage.getItem('hth-pending-invite');if(pending&&api.connected){try{history.replaceState(null,'',await joinBook(pending));}
 catch(err){localStorage.removeItem('hth-pending-invite');history.replaceState(null,'','#book');problem(friendly(err));}}if(!await loadRouteBook(true))return;
 await offline.rememberIdentity(profile);
 await offline.pruneOffline(me.id,published.map(r=>r.id));
 await routePage(true);}catch(err){shell(`<h1>Let’s try again.</h1><p role="alert">${e(friendly(err))}</p>${action('Retry','retry')}<a class="btn btn-outline" href="#offline">${icon('offline')}Open saved recipes</a>`);}}
function passwordField(label,autocomplete){
 return `<div class="field"><label for="field-password">${label}</label>
  <div class="password-control">
   <input class="input" id="field-password" type="password" name="password" required minlength="8" autocomplete="${autocomplete}">
   <span class="tooltip" data-tip="Show password">
    <button type="button" class="btn btn-square btn-ghost icon-button" data-action="toggle-password" aria-controls="field-password" aria-label="Show password">${icon('show-password')}</button>
   </span>
  </div></div>`;
}
function togglePassword(button){
 const input=button.form.elements.password;
 const reveal=input.type==='password';
 input.type=reveal?'text':'password';
 const label=reveal?'Hide password':'Show password';
 button.setAttribute('aria-label',label);
 button.parentElement.dataset.tip=label;
 button.innerHTML=icon(reveal?'hide-password':'show-password');
}
function authPage(mode='login'){
 stopAccessWatch();
 stopCategoryUpdates();
 libraryVersion++;published=[];returnView=null;books=[];book=null;recipes=[];members=[];roster=[];fav=[];
 root.innerHTML=`<div class="auth app"><img class="welcome-logo" src="${base}assets/logo-stacked.svg" width="390" height="258" alt="Heart to Home"><h1>Your recipes.<br>Your people.</h1><p>A cookbook for the food and stories you share.</p><h2>${mode==='signup'?'Create your account':mode==='reset'?'Reset your password':'Welcome back'}</h2><form id="auth-form" data-mode="${mode}">${mode==='signup'?field('Your name','name','','text','required maxlength="80"'):''}${field('Email','email','','email','required autocomplete="email"')}${mode!=='reset'?passwordField('Password',mode==='signup'?'new-password':'current-password'):''}<button class="btn btn-primary wide">${icon(mode)}${mode==='signup'?'Create account':mode==='reset'?'Send reset email':'Sign in'}</button></form>${import.meta.env.VITE_AUTH_GOOGLE_ENABLED==='true'?action('Continue with Google','google','','btn-outline'):''}<div class="auth-links">${mode!=='login'?action('Sign in','login','','btn-ghost'):''}${mode==='signup'?'':action('Create account','signup','','btn-ghost')}${import.meta.env.VITE_AUTH_EMAIL_RECOVERY_ENABLED==='true'?action('Forgot password?','reset','','btn-ghost'):''}</div><p id="auth-message" role="status"></p></div>`;}
async function bookPage(id){
 if(id&&book?.id!==id){
  history.replaceState(null,'','#book');
  problem('That cookbook is no longer available.');id=null;
 }
 const version=libraryVersion;
 const people=new Map([...credits,...roster].map(p=>[p.id,p]));
 if(!id){
  const others=books.filter(b=>b.id!==book?.id);
  for(const group of await Promise.all(others.map(async b=>[...await api.credits(b.id),...await api.people(b.id)]))){
   for(const person of group)people.set(person.id,person);
  }
 }
 if(version!==libraryVersion)return;
 const href=id?location.hash:'#book';
 const restore=returnView?.href===href?returnView.state:null;
 returnView=null;
 if(id)document.title=book.name+' · Heart to Home';
 renderLibrary({shell,catalog,books,book:id?book:null,recipes:id?recipes:published,people,profile,
  editable:canEdit(),roster,connected:api.connected,photo:api.photo,favourites:new Set(fav.map(f=>f.recipe_id)),
  restore,onOpen:(state,recipe)=>{returnView={state,recipe,href:location.hash};}});
 if(id)watchAccess(book,'book');
 window.scrollTo(0,restore?.scroll||0);
}
async function recipePage(id){current=offlineSnapshot?.recipe||recipes.find(r=>r.id===id||recipeSlug(r)===id);if(!current)throw Error('Recipe unavailable. It may have been removed or belong to another cookbook.');amount=Number(current.servings);recipeMeasurements=current.entry_measurements||originalSystem(current.ingredients);history.replaceState(null,'','#'+(offlineMode?'offline/':'recipe/')+recipeSlug(current));document.title=current.title+' · Heart to Home';const back=returnView?.recipe===location.hash?returnView.href:'#book/'+book.id;
 const author=member(current.author_id),photo=offlineSnapshot?.cover?offlineURL(offlineSnapshot.cover):offlineMode?'':await api.photo(current.photo_path);shell(`<div class="recipe-toolbar"><a href="${offlineMode?'#offline':e(back)}" class="back">${icon('back')} ${offlineMode?'Saved recipes':back==='#book'?'Search results':back?.startsWith('#my-recipes')?'My recipes':'Cookbook'}</a><div class="recipe-quick-actions" role="group" aria-label="Recipe actions">${iconAction('Print recipe','print')}${canEdit()?iconAction('Copy recipe','duplicate'):''}${!offlineMode&&api.connected&&book.owner_id===me.id?iconAction('Share recipe','share'):''}${canEditRecipe(current)?`<span class="tooltip tooltip-bottom" data-tip="Edit recipe"><a class="btn btn-ghost btn-square icon-button" aria-label="Edit recipe" href="#edit/${recipeSlug(current)}">${icon('edit')}</a></span>`:''}${canDeleteRecipe(current)?iconAction('Delete recipe','delete-recipe','','btn-ghost danger'):''}</div></div><article class="recipe-detail">${photo?`<img class="detail-photo" src="${e(photo)}" alt="${e(current.title)}">`:''}<h1>${e(current.title)}</h1><div class="byline">${current.source_author?`<strong>Recipe by ${e(current.source_author)}</strong>`:''}${current.source_author?.toLowerCase()===personLabel(author).toLowerCase()?'':`${await avatar(author)}<span>Added by ${e(personLabel(author))}</span>`}</div>${recipeLabels(current)}<p class="recipe-meta">${current.minutes?e(current.minutes)+' minutes · ':''}<span id="yield"></span></p><div class="recipe-actions">${action('Start cooking','cook')}${!offlineMode?action(fav.some(f=>f.recipe_id===current.id)?'Saved':'Save','favourite',`aria-label="${fav.some(f=>f.recipe_id===current.id)?'Remove favorite':'Save favorite'}" aria-pressed="${fav.some(f=>f.recipe_id===current.id)}"`,'btn-outline'):''}${action(offlineMode?'Remove device copy':'Save offline',offlineMode?'remove-offline':'save-offline','','btn-outline')}</div>${offlineMode?`<p class="hint offline-copy">Saved copy · ${e(new Date(offlineSnapshot.saved_at).toLocaleString(appLocale))}. Changes and comments need a connection.</p>`:''}${current.story?`<details class="recipe-story"><summary>The story behind this recipe</summary><p class="story">${e(current.story)}</p></details>`:''}<div id="share-result"></div><div class="section-title"><h2>Ingredients</h2><fieldset class="measurement-toggle"><legend class="sr-only">Recipe measurements</legend><label><input type="radio" name="recipe-measurements" value="metric" ${recipeMeasurements==='metric'?'checked':''}>Metric</label><label><input type="radio" name="recipe-measurements" value="home" ${recipeMeasurements==='home'?'checked':''}>Home</label></fieldset></div><div class="yield-panel" ${current.servings?'':'hidden'}><span>How much are we making?</span><div class="serving-controls">${action('','less','aria-label="Fewer servings"','btn-outline')}<span id="amount" aria-live="polite"></span>${action('','more','aria-label="More servings"','btn-outline')}</div></div><details class="measurement-help"><summary>Measurements &amp; substitutions</summary><p class="hint">Conversions are approximate. Cup size: 250 mL; tablespoon: 15 mL; teaspoon: 5 mL. Ingredients without a known weight-to-volume equivalent stay in their original units. Cooking times are unchanged.</p>${!offlineMode?`<a class="btn btn-outline" href="#profile">${icon('edit')}Measurement preferences</a>`:''}</details>${!offlineMode?'<p class="hint pantry-hint">Tick ingredients you already have to leave them off your shopping list.</p>':''}<ul id="ingredient-list" class="ingredients"></ul>${canEdit()?action('Add to groceries','add-groceries'):''}<h2>Let’s make it</h2><ol class="method" id="method"></ol>${sourceCredit(current,true)}<div id="recipe-attachments"></div><section class="comments" ${offlineMode?'hidden':''}><h2>Around the table</h2><p>Cooking notes and memories, shared with this cookbook.</p><div id="comments-list">Loading comments…</div><form id="comment-form">${area('Leave a comment','body','','required maxlength="2000" placeholder="How did it turn out? Share a tip or a memory…"')}<button class="btn btn-primary comment-submit">${icon('send')}Post comment</button></form></section></article><dialog id="cook-dialog" aria-labelledby="cook-title"><div class="cook-shell"><header><span>Cooking mode</span>${action('Close','close-cook','','btn-ghost')}</header><h2 id="cook-title">${e(current.title)}</h2><p id="cook-progress" aria-live="polite"></p><progress id="cook-meter" aria-label="Cooking progress" value="1" max="1"></progress><div id="cook-text" tabindex="-1"></div><details><summary>Check ingredients</summary><ul id="cook-ingredients"></ul></details><p id="wake-status" class="hint"></p><footer>${action('Previous','previous','','btn-outline')}${action('Next step','next')}</footer></div></dialog>`);renderIngredients();await attachmentsPanel($('#recipe-attachments'),current,canEditRecipe(current),offlineMode?offlineSnapshot.attachments:null,notice);if(offlineMode)return;await comments();poll=setInterval(()=>{if(!document.hidden&&!$('#comment-form textarea')?.value)comments().catch(()=>{});},15000);}
function renderIngredients(){const display=current.ingredients.map(x=>formatIngredient(x,current.servings?amount/current.servings:1,recipeMeasurements));$('#ingredient-list').innerHTML=display.map((x,i)=>`${current.ingredients[i]?.section&&current.ingredients[i].section!==current.ingredients[i-1]?.section?`<li class="ingredient-section-title"><h3>${e(current.ingredients[i].section)}</h3></li>`:''}<li><label><input class="checkbox" type="checkbox"><span>${e(x)}</span></label></li>`).join('');$('#amount').textContent=$('#yield').textContent=current.servings?(amount+' '+current.yield_unit).trim():'';$('#method').innerHTML=current.steps.map(s=>`<li>${e(temperatureDisplay(s,prefs))}</li>`).join('');}
async function comments(){const rows=(await api.select('comments',{recipe_id:current.id})).sort((a,b)=>a.created_at.localeCompare(b.created_at));const html=await Promise.all(rows.map(async c=>{const p=member(c.author_id);return `<article class="comment">${await avatar(p)}<div><strong>${e(personLabel(p))}</strong><time datetime="${e(c.created_at)}">${e(new Date(c.created_at).toLocaleString(appLocale,{dateStyle:'medium',timeStyle:'short'}))}</time><p>${e(c.body)}</p>${c.author_id===me.id?action('Remove','remove-comment',`data-id="${c.id}" aria-label="Remove your comment"`,'btn-outline danger'):''}</div></article>`;}));if($('#comments-list'))$('#comments-list').innerHTML=html.join('')||'<p>No comments yet. Be the first to leave a note.</p>';}
async function writableBooks(){
 const [available,roles]=await Promise.all([api.select('cookbooks'),api.select('members',{user_id:me.id})]);
 return available.filter(b=>b.owner_id===me.id||roles.some(m=>m.cookbook_id===b.id&&m.role==='editor'));
}
async function editPage(id){
 let r={};
 if(id){
  api.requireAccount();
  const own=await api.select('recipes',{author_id:me.id});
  r=own.find(x=>x.id===id||recipeSlug(x)===id);
  if(!r)throw Error('Only the person who created this recipe can edit it.');
  history.replaceState(null,'','#'+(r.status==='draft'?'review':'edit')+'/'+recipeSlug(r));
 }
 const choices=await writableBooks();
 const recent=localStorage.getItem('hth-writable-'+me.id);
 const destination=choices.find(b=>b.id===(id?r.cookbook_id:recent))?.id||(!id&&choices.length===1?choices[0].id:'');
 if(r.status==='published'&&!destination)throw Error('You no longer have permission to edit this recipe.');
 editingDraft=r.status==='draft'?r:null;
 catalog=await api.categoryNames();
 document.title=(editingDraft?'Review your recipe':id?'Edit recipe':'Add a recipe')+' · Heart to Home';
 shell(entryMarkup({r,choices,destination,catalog,connected:api.connected,online:api.onlineRecipeReader,field,area,action}),'edit');
 if(api.client){
  categoryChannel=api.client.channel('categories-'+crypto.randomUUID())
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'recipe_categories'},refreshPicker)
   .subscribe(status=>{if(status==='SUBSCRIBED')refreshPicker();});
 }
 fillIngredients($('#ingredient-editor'),r.ingredients||[]);
 const form=$('#recipe-form');
 setupTimes(form,r);
 if(editingDraft&&(r.import_text||r.time_mode==='import'||r.source_url))highlightMissing(form,r);
 const destinationName=()=>{
  const label=choices.find(b=>b.id===$('#destination').value)?.name||'';
  $('.destination-name').textContent=label.length>22?label:'';
 };
 $('#destination').onchange=destinationName;destinationName();
 if(!id)setupPreview(form);
 form.saved=r;
 form.route=location.hash;
 form.mediaReady=setupMedia(form,r);
 form.snapshot=editorState(form);
 form.manualSnapshot=editorState(form,false);
 form.sourceSnapshot=sourceState();
 const [tags]=await Promise.all([api.select('recipes',{status:'published'}).catch(()=>[]),form.mediaReady]);
 if(!form.isConnected)return;
 suggestTags(form.elements.tags,tags);
 if(editingDraft&&r.import_text)await showOriginal(form,r);
}
function sourceState(){
 return JSON.stringify([$('#import-url')?.value,$('#import-text')?.value,$('#recipe-import-file')?.value]);
}
function dirty(form){
 return !!form?.snapshot&&(form.snapshot!==editorState(form)||form.sourceSnapshot!==sourceState());
}
function discardPrompt(){
 return confirmChange('Discard your changes?','Your unsaved recipe changes will be lost.','Discard changes','Keep editing');
}
window.addEventListener('beforeunload',event=>{
 if(dirty($('#recipe-form'))||settingsDirty($('#book-settings'))){event.preventDefault();event.returnValue=true;}
});
function selectEntry(importing){
 $('.import-box').hidden=!importing;
 $('#recipe-form').hidden=importing;
 $('input[name=entry-choice][value='+(importing?'import':'manual')+']').checked=true;
}
function setupPreview(form){
 const input=$('#recipe-import-file'),preview=$('#file-preview'),status=$('#import-status');
 for(const consent of document.querySelectorAll('#photo-consent,#text-consent')){
  consent.onchange=()=>{if(status.dataset.tone==='warning')status.textContent='';};
 }
 for(const radio of document.querySelectorAll('[name=entry-choice]'))radio.onchange=()=>selectEntry(radio.value==='import');
 $('#import-text').oninput=()=>{
  if($('#text-consent'))$('#text-consent').checked=false;
  $('#photo-recovery').hidden=true;
 };
 input.onchange=()=>{
  const file=input.files[0];
  if($('#photo-consent'))$('#photo-consent').parentNode.hidden=true;
  $('#photo-recovery').hidden=true;
  if($('#photo-consent'))$('#photo-consent').checked=false;
  preview.hidden=true;form.upload=null;form.scanFile=null;status.dataset.error='';status.textContent='';
  if(!file)return;
  form.upload=(async()=>{
   try{
    const {preparePhoto,validateOriginal}=await import('./file-import.js');
    const raw=await validateOriginal(file);
    let ready=raw;
    if(raw.type==='image/heic'){
     try{ready=await preparePhoto(raw);}catch{status.textContent='This device can’t preview the photo. Save a JPG if you’d like to crop it.';}
    }
    if(!form.isConnected||input.files[0]!==file)return;
    if(!['application/pdf','image/heic'].includes(ready.type)){
     preview.querySelector('img').src=offlineURL(ready);preview.hidden=false;
    }
    form.workerFile=raw;
    if($('#photo-consent'))$('#photo-consent').parentNode.hidden=false;
    return ready;
   }catch(error){if(input.files[0]!==file||!form.isConnected)return;
    $('#photo-recovery').hidden=false;$('#photo-recovery [data-action=local-photo]').hidden=true;
    status.dataset.tone='error';status.dataset.error=status.textContent=friendly(error);}
  })();
 };
}
async function readUpload(input,local=false,signal){
 if(local||!api.onlineRecipeReader){
  if(typeof input==='string')return parsePastedRecipe(input.trim());
  return (await import('./file-import.js')).extractFile(input);
 }
 const {data,error}=await api.client.auth.getSession();
 if(error||!data?.session?.access_token||data.session.user.id!==me?.id)throw Object.assign(Error('Please sign in to import a recipe.'),{photoMessage:true});
 signal?.throwIfAborted();
 return requestRecipe(input,data.session.access_token,api.IMAGE_IMPORT_URL,catalog,signal);
}
async function showOriginal(form,r){
 const source=form.originalRow;
 if(!source||!form.isConnected)return;
 const aside=document.createElement('aside');aside.className='review-original';
 const pdf=source.mime==='application/pdf';
 aside.innerHTML=`<h2>Original recipe</h2><p>Only you can see this original.</p>
  <div class="original-inline"></div>
  <div class="form-actions">${action('View original','view-original','','btn-outline')}${action('Read again','retry-import','','btn-outline')}${action('Replace file','replace-import','','btn-outline')}</div>
  <input type="file" accept="image/jpeg,image/png,image/webp,.heic,application/pdf" hidden>
  <p class="feature-status" role="status"></p>`;
 const wrapper=document.createElement('div');wrapper.className='review-layout';
 form.before(wrapper);wrapper.append(aside,form);
 const status=aside.querySelector('[role=status]');
 const open=async()=>{
  const blob=await api.attachmentBlob(source);
  return new File([blob],source.name,{type:source.mime});
 };
 const view=async target=>{
  const file=await open();
  if(file.type==='image/heic'){
   try{(await createImageBitmap(file)).close();}catch{
    if(target.isConnected)target.textContent='This device can’t preview HEIC photos. Use the original on your phone to check the recipe.';
    return;
   }
  }
  const url=offlineURL(file);
  if(target.isConnected)target.innerHTML=pdf?`<iframe title="Original recipe" src="${url}"></iframe>`:`<img alt="Original recipe" src="${url}">`;
 };
 const retry=async replacement=>{
  if(form.saving||form.reading||!confirm('Replace the fields in this draft with a new reading? Your changes to these fields will be lost.'))return;
  if(api.onlineRecipeReader&&!confirm(readingNotice)){status.textContent='Your draft is unchanged.';return;}
  const before=editorState(form),controller=form.reading=new AbortController();
  const actions=aside.querySelectorAll('button:not([data-action=view-original])');
  actions.forEach(button=>button.disabled=true);
  status.dataset.tone='info';status.textContent='Reading your recipe…';
  try{
   const {validateOriginal}=await import('./file-import.js');
   const file=replacement?await validateOriginal(replacement):await open();
   const row=await readUpload(file,false,controller.signal);
   if(!form.isConnected||!await prepareImports([row])||!form.isConnected)return;
   if(before!==editorState(form)&&!confirm('You edited the draft while the recipe was being read. Replace those edits too?')){
    status.textContent='Your changes are still here.';return;
   }
   const dest=await ensureDestination(form);
   if(!form.isConnected)return;
   form.saving=true;form.inert=true;
   if(replacement){
    const attachment=await api.attachFile(r,file,true);
    row.original_id=attachment.id;row.share_original=false;
   }
   await api.saveDraft({...row,cookbook_id:dest.id,source_url:form.elements.source_url.value,time_mode:'import'},r.id,Number(form.dataset.revision));
   form.snapshot=null;
   await routePage();notice('Draft updated.');
  }catch(error){status.dataset.tone='error';status.textContent=error.photoMessage?error.message:friendly(error);}
  finally{
   form.reading=null;form.saving=false;form.inert=false;
   actions.forEach(button=>button.disabled=false);
  }
 };
 const input=aside.querySelector('input');
 input.onchange=()=>{if(input.files[0])retry(input.files[0]);};
 aside.retry=()=>retry();
 aside.open=()=>view(featureDialog('Original recipe','<div class="original-view"></div>').querySelector('.original-view'));
 const inline=aside.querySelector('.original-inline');
 const display=matchMedia('(min-width: 1000px)');
 const render=()=>{if(display.matches&&!inline.children.length)view(inline).catch(()=>{status.textContent='Open the original again to check it.';});};
 display.addEventListener('change',render);
 aside.dispose=()=>display.removeEventListener('change',render);
 render();
}
function stopCategoryUpdates(){
 if(categoryChannel)api.client.removeChannel(categoryChannel);
 categoryChannel=null;
}
async function refreshPicker(){
 const picker=$('#recipe-form .category-picker>div');
 if(!picker||!api.connected||document.hidden)return;
 try{
  const names=await api.categoryNames();
  if(!picker.isConnected||names.length<=catalog.length)return;
  picker.insertAdjacentHTML('beforeend',categoryChoices(names.filter(name=>!catalog.includes(name))));
  catalog=names;
 }catch{ /* Keep the current choices while reconnecting. */ }
}
window.addEventListener('focus',refreshPicker);
document.addEventListener('visibilitychange',refreshPicker);

function failField(input,message){
 const panel=input.closest('details');
 if(panel)panel.open=true;
 fieldError(input,message);
 input.focus();
 throw Error(message);
}
async function ensureDestination(f){
 const select=f.elements.destination;
 if(!select.value)failField(select,'Choose a cookbook before saving.');
 const destination=(await writableBooks()).find(b=>b.id===select.value);
 if(!destination)failField(select,'You can no longer add recipes here. Choose another cookbook.');
 return destination;
}
function recipeFormValue(f,publish){
 const controls=f.elements,d=formData(f),categories=selectedCategories(f);
 if(publish&&!d.title.trim())failField(controls.title,'Enter a recipe name.');
 if(publish&&!categories.length)failField(f.querySelector('[name=categories]'),'Choose at least one category.');
 for(const el of f.querySelectorAll('.ingredient-editor-row')){
  const [name,amount,unit,notes]=el.querySelectorAll('[data-part]');
  if(![name,amount,unit,notes].some(x=>x.value.trim()))continue;
  if(publish&&!name.value.trim())failField(name,'Enter an ingredient name or clear this row.');
  if(amount.value.trim()&&!amount.value.split('–').every(a=>Number.isFinite(quantity(a))&&quantity(a)>0))
   failField(amount,'Use a positive number or fraction such as 1/2, or leave the amount blank.');
 }
 const ingredients=readIngredientRows(f,false);
 if(publish&&!ingredients.length)failField(f.querySelector('[data-part=ingredient]'),'Add at least one ingredient.');
 const steps=lines(d.steps);
 if(publish&&!steps.length)failField(controls.steps,'Enter at least one instruction.');
 for(const el of f.querySelectorAll('[type=number]'))if(!el.validity.valid)
  failField(el,el.name==='servings'?'Use a yield between 0.25 and 1,000 in quarter steps.':'Use whole minutes between 0 and 10,080.');
 let tags;
 try{tags=normalizeTags(d.tags.split(','));}catch(err){failField(controls.tags,friendly(err));}
 if(d.source_url.trim()){
  let url;
  try{url=new URL(d.source_url);}catch{}
  if(!url||!['http:','https:'].includes(url.protocol)||url.username||url.password)failField(controls.source_url,'Enter a complete website link beginning with https:// or http://.');
 }
 if(publish&&controls.confirm_image_quantities&&!controls.confirm_image_quantities.checked)
  failField(controls.confirm_image_quantities,'Check the recipe against the original before publishing.');
 const num=value=>value?Number(value):null;
 return {title:d.title.trim(),story:d.story.trim(),servings:num(d.servings),yield_unit:d.yield_unit,
  minutes:num(d.minutes),prep_minutes:num(d.prep_minutes),cook_minutes:num(d.cook_minutes),time_mode:f.timeMode,
  ingredients,steps,categories,tags,source_url:d.source_url.trim(),source_name:d.source_name.trim(),
  source_author:d.source_author.trim(),entry_measurements:d.entry_measurements==='auto'?originalSystem(ingredients):d.entry_measurements};
}
async function saveEditor(f,publish){
 if(f.saving||f.reading)return;
 if(!publish)api.requireAccount();
 f.saving=true;
 const status=f.querySelector('#form-status');
 const buttons=f.querySelectorAll('.editor-actions button');
 buttons.forEach(b=>b.disabled=true);
 status.dataset.tone='info';status.textContent=publish?'Saving recipe…':'Saving private draft…';
 try{
  await f.mediaReady;
  const destination=await ensureDestination(f);
  const row={...recipeFormValue(f,publish),cookbook_id:destination.id};
  f.inert=true;f.elements.destination.disabled=true;
  const old=f.dataset.id?(await api.select('recipes',{id:f.dataset.id}))[0]:null;
  if(f.dataset.id&&(!old||old.author_id!==me.id||old.revision!==Number(f.dataset.revision)))
   throw Error('This recipe changed while you were editing. Reopen the latest version.');
  if(old?.status==='published'&&(!publish||destination.id!==old.cookbook_id))throw Error('This published recipe cannot be moved.');
  if(!f.isConnected)return;
  const saved=await saveWithMedia(f,row,old,me.id,publish);
  f.snapshot=null;editingDraft=null;
  localStorage.setItem('hth-writable-'+me.id,destination.id);
  if(!publish){
   history.replaceState(null,'','#review/'+recipeSlug(saved));
   await routePage();
   notice('Private draft saved. Continue editing or open My recipes.');
  }else{
   go('#recipe/'+recipeSlug(saved));
   notice((old?.status==='published'?'Saved ':'Published ')+saved.title+' in '+destination.name+'.');
  }
 }catch(err){
  status.dataset.tone='error';status.textContent=friendly(err);
  throw err;
 }finally{
  f.saving=false;
  if(f.isConnected&&f.snapshot){
   f.inert=false;f.elements.destination.disabled=f.dataset.status==='published';buttons.forEach(b=>b.disabled=false);
  }
 }
}
async function prepareImports(rows,selection=[]){
 const names=await api.categoryNames();
 for(const row of rows){
  const labels=(row.categories||[]).map(name=>name.trim().replace(/^appetisers$/i,'Appetizers'));
  const photo=imageReview(row.import_text);
  const requested=labels.map(name=>name.toLowerCase());
  row.categories=names.filter(name=>requested.includes(name.toLowerCase()));
  const extras=labels.filter(label=>!names.some(name=>name.toLowerCase()===label.toLowerCase()));
  const tags=[...(row.tags||[]),...extras];
  row.tags=normalizeTags(/^\[(?:Image|File) review required\]/.test(row.import_text||'')?
   tags.filter(tag=>[...tag].length<=30).slice(0,10):tags);
  if(!photo&&!row.categories.length)row.categories=selection.length?selection:suggestCategories(row,names);
 }
 return true;
}
async function saveImportedDraft(r,file){
 api.requireAccount();if(!me)throw Error('Sign in to import a recipe.');
 const form=$('#recipe-form');
 if(!form||!await prepareImports([r])||!form.isConnected){
  if(form?.isConnected)$('#import-status').textContent='Import canceled.';
  return;
 }
 const destination=await ensureDestination(form);
 if(!form.isConnected||form.reading.signal.aborted)return;
 form.saving=true;
 const saved=await api.saveDraft({...r,title:r.title||'',servings:r.servings??null,cookbook_id:destination.id,
  time_mode:'import',ingredients:normalizeIngredients(r.ingredients||[]),steps:r.steps||[]});
 if(file)try{await api.attachFile(saved,file,true);}catch{problem('Draft saved. We couldn’t save the original. Keep a copy to check your recipe.');}
 form.snapshot=null;form.saving=false;
 go('#review/'+recipeSlug(saved));if(!imageReview(r.import_text)?.partial)notice('Saved as a private draft.');
}
async function performImport(kind,local=false){
 const status=$('#import-status'),form=$('#recipe-form'),url=$('#import-url').value.trim();
 if(form.reading||form.saving)return;
 const controller=form.reading=new AbortController();
 const panel=$('.import-box'),stop=panel.querySelector('[data-action=stop-import]');
 const buttons=[...panel.querySelectorAll('button:not([data-action=stop-import]),input,textarea'),...document.querySelectorAll('[name=entry-choice],#destination')];
 let file,result,started=false;
 try{
  api.requireAccount();
  if(!form.elements.destination.value)failField(form.elements.destination,'Choose a cookbook for this private draft.');
  const isText=kind==='paste',text=$('#import-text').value;
  if(isText)validateText(text);
  if(kind==='file'){
   const upload=form.upload;
   file=await upload;
   if(!form.isConnected||upload!==form.upload)return;
   if(!file){status.dataset.tone='error';status.textContent=status.dataset.error||'Choose a recipe file first.';return;}
  }
  if(kind!=='url'&&api.onlineRecipeReader&&!local){
   const consent=$(isText?'#text-consent':'#photo-consent');
   if(!consent.checked){
    status.dataset.tone='warning';status.textContent='Check the permission box to send your recipe, or enter it manually.';
    consent.focus();return;
   }
  }
  const manual=editorState(form,false);
  if(form.manualSnapshot!==manual&&!await confirmChange('Replace your recipe?','Your entries and selected photos will be replaced by the imported recipe.','Replace recipe','Keep editing')){
   selectEntry(false);return;
  }
  if(!form.isConnected||controller.signal.aborted)return;
  if(kind!=='url'&&api.onlineRecipeReader&&!local&&(!$(isText?'#text-consent':'#photo-consent').checked||
     isText&&text!==$('#import-text').value))return;
  started=true;
  buttons.forEach(b=>b.disabled=true);
  $('#photo-recovery').hidden=true;stop.hidden=false;
  status.dataset.tone='info';status.textContent='Reading your recipe…';
  if(kind==='url'){
   result=await api.importURL(url);
   result.source_url=url;
  }else{
   const input=isText?text:local||!api.onlineRecipeReader?file:form.workerFile;
   result=await readUpload(input,local,controller.signal);
   if(isText&&form.dataset.failedUrl){
    result.source_url=form.dataset.failedUrl;
    try{result.source_name=new URL(result.source_url).hostname.replace(/^www\./,'');}catch{}
   }
  }
  if(!form.isConnected||controller.signal.aborted)return;
  stop.hidden=true;status.textContent='Saving your private draft…';
  await saveImportedDraft(result,file&&(form.scanFile||form.workerFile));
 }catch(err){
  if(!form.isConnected||controller.signal.aborted)return;
  if(kind==='url'&&started&&!result){const empty=form.manualSnapshot===editorState(form,false);offerFallback(form,url,status);if(empty)form.manualSnapshot=editorState(form,false);return;}
  if(started&&!result){
   $('#photo-recovery').hidden=false;
   const fallback=$('#photo-recovery [data-action=local-photo]');
   fallback.hidden=!err.unreachable;fallback.dataset.kind=kind;
  }
  if(err.extracted&&!$('#import-text').value){
   $('#import-text').value=err.extracted;
   if($('#text-consent'))$('#text-consent').checked=false;
  }
  status.dataset.tone='error';status.textContent=err.photoMessage?err.message:result||!started?friendly(err):'We couldn’t read enough of this recipe. Try a clearer photo, crop the page or enter the recipe manually.';
 }finally{
  if(controller.signal.aborted)status.textContent='Import canceled.';
  buttons.forEach(b=>b.disabled=false);
  form.reading=null;form.saving=false;stop.hidden=true;
 }
}
async function groceriesPage(){clearInterval(poll);if(!book){go('#book');return;}const rows=(await api.select('groceries',{cookbook_id:book.id})).sort((a,b)=>a.created_at.localeCompare(b.created_at));shell(`<h1>Groceries</h1><p>${e(book.name)}</p><p id="grocery-count">${rows.filter(x=>x.checked).length} of ${rows.length} in the bag</p><p class="hint">Matching ingredients merge across recipes. Different preparation notes and incompatible measures stay separate.</p><div class="grocery-list">${aisles.map(aisle=>{const group=rows.filter(r=>(r.aisle||aisleFor(r.ingredient?.ingredient||r.text))===aisle);return group.length?`<section class="grocery-aisle"><h2>${e(aisle)}</h2>${group.map(r=>`<div class="grocery-row"><label class="grocery-item"><input class="checkbox" type="checkbox" data-grocery="${r.id}" ${r.checked?'checked':''} ${canEdit()?'':'disabled'}><span>${e(ingredientDisplay(r.ingredient||r.text,1,prefs))}</span></label>${canEdit()?`<label class="aisle-picker"><span class="sr-only">Aisle for ${e(r.ingredient?.ingredient||r.text)}</span><select class="select" data-aisle="${r.id}">${aisles.map(a=>`<option ${a===aisle?'selected':''}>${e(a)}</option>`).join('')}</select></label><button class="btn btn-ghost" data-action="delete-grocery" data-id="${r.id}" aria-label="Remove ${e(r.text)}">${icon('trash')}</button>`:''}</div>`).join('')}</section>`:'';}).join('')||'<p>Add ingredients from a recipe or start your list below.</p>'}</div>${canEdit()?`<form id="grocery-form" class="add-item">${field('Add an item','text','','text','required maxlength="500" placeholder="250 g butter"')}<button class="btn btn-primary">${icon('plus')}Add</button></form><div class="form-actions">${action('Combine duplicates','combine-groceries','','btn-outline')}${action('Clear purchased items','clear-groceries','','btn-outline')}</div>`:''}`,'groceries');poll=setInterval(()=>{if(!document.hidden&&!$('#grocery-form input')?.value&&!document.activeElement?.closest('.grocery-row'))routePage().catch(()=>{});},15000);}
async function adminPage(){
 if(!await api.isAdmin(me.id)){go('#profile');return;}
 const names=await api.categoryNames();
 const publishedRows=[];
 for(let start=0;;start+=100){
  const {data,error}=await api.client.rpc('admin_published_recipes').order('title').order('id').range(start,start+99);
  if(error)throw error;
  publishedRows.push(...data);
  if(data.length<100)break;
 }
 if(location.hash!=='#admin')return;
 shell(`<a class="btn btn-outline" href="#profile">${icon('back')}Your profile</a>
  <h1>Admin</h1><h2>Recipe categories</h2>
  <p>These categories are available in every cookbook. New categories appear at the end of the list.</p>
  <ol class="category-list">${names.map(name=>`<li>${e(name)}</li>`).join('')}</ol>
  <form id="category-form">${field('New category','category','','text','required')}
  <button class="btn btn-primary">${icon('plus')}Add category</button></form>
  <h2>Published recipes</h2>
  <p>View or delete published recipes from all cookbooks. Only the person who added a recipe can edit it.</p>
  <section class="admin-recipes">${publishedRows.map(({id,title,cookbook,recipe:r})=>`<details class="panel">
   <summary>${e(title)} · ${e(cookbook)}</summary>
   <p>${e(r.story)}</p>${recipeLabels(r)}
   <p>${e([r.servings?r.servings+' '+r.yield_unit:'',r.prep_minutes!=null?'Prep '+r.prep_minutes+' min':'',r.cook_minutes!=null?'Cook '+r.cook_minutes+' min':'',r.minutes!=null?'Total '+r.minutes+' min':''].filter(Boolean).join(' · '))}</p>
   <ul>${r.ingredients.map(row=>`<li>${e(ingredientText(row))}</li>`).join('')}</ul>
   <ol>${r.steps.map(step=>`<li>${e(step)}</li>`).join('')}</ol>${sourceCredit(r)}
   <button class="btn btn-outline danger" data-action="admin-delete" data-id="${e(id)}">${icon('trash')}Delete recipe</button>
  </details>`).join('')||'<p>No published recipes yet.</p>'}</section>`);
}
async function profilePage(){
 const admin=await api.isAdmin(me.id);
 shell(`<div class="section-title"><h1>Your profile</h1><a class="btn btn-outline" href="#my-recipes">${icon('drafts')}My recipes</a>${admin?`<a class="btn btn-outline" href="#admin">${icon('admin')}Admin</a>`:''}</div><div class="byline">${await avatar(profile)}<p>${e(personLabel(profile))}</p></div><form id="profile-form"><h2>Your details</h2>${field('Your name','name',profile.name,'text','required maxlength="80"')}${field('City or town','city',profile.city,'text','maxlength="100"')}<label class="field">Country<select class="select" name="country" aria-label="Country"><option value="">Choose a country</option>${Intl.supportedValuesOf?countryOptions():''}</select></label><p class="hint">Your name and location appear beside recipes and comments, for example Erick — Indaiatuba 🇧🇷.</p>${field('Your photo','avatar','','file','accept="image/jpeg,image/png,image/webp"')}<section class="panel preferences-panel"><h2>Choose your preferred measurements</h2><details class="preference-help"><summary>About your measurement preferences</summary><p>Switch between metric measurements (grams and milliliters) and everyday kitchen measurements (cups and spoons). Ingredient quantities, grocery lists and printed recipes will reflect your preference. Conversions are approximate.</p></details><label class="field">Ingredients<select class="select" name="measurements" aria-label="Ingredients"><option value="metric" ${prefs.measurements==='metric'?'selected':''}>Grams &amp; mL</option><option value="kitchen" ${prefs.measurements==='kitchen'?'selected':''}>Cups &amp; spoons</option></select></label><label class="field">Oven temperature<select class="select" name="temperature" aria-label="Oven temperature"><option value="c" ${prefs.temperature==='c'?'selected':''}>°C</option><option value="f" ${prefs.temperature==='f'?'selected':''}>°F</option></select></label><p class="hint">Weights convert to cups only when an ingredient equivalent is available. A cup is 250 mL; a tablespoon is 15 mL.</p></section><div class="profile-save"><button class="btn btn-primary wide">${icon('save')}Save profile</button></div></form><section class="panel account-panel"><h2>Your account</h2>${api.connected?action('Sign out','signout','','btn-outline'):'<p>You’re reviewing locally as Erick. Your data stays on this device.</p>'}${action('Make cookbook PDF','pdf-export','','btn-outline')}<a class="btn btn-outline" href="#offline">${icon('offline')}Manage device copies</a>${action('Download cookbook recipes','export','','btn-outline')}${api.connected?'<p>Account deletion is handled through the project owner during the local pilot.</p>':''}</section>`,'profile');$('[name=country]').value=profile.country||'';}
function countryOptions(){const names=new Intl.DisplayNames([appLocale],{type:'region'});const codes=[];for(let a=65;a<=90;a++)for(let b=65;b<=90;b++){const c=String.fromCharCode(a,b);let n;try{n=names.of(c);}catch{continue;}if(n!==c&&!['EU','UN','XA','XB','ZZ'].includes(c))codes.push([c,n]);}return codes.sort((a,b)=>a[1].localeCompare(b[1],appLocale)).map(([c,n])=>`<option value="${c}">${e(n)}</option>`).join('');}
function unavailable(section){
 closeFeatureDialog();
 shell(`<h1>Cookbook unavailable</h1><p role="alert">${section==='settings'?'Only the owner can open cookbook settings.':'You no longer have access to this cookbook.'}</p>
  <a class="btn btn-outline" href="#book">${icon('back')}All cookbooks</a>`);
}
let accessTimer,checkAccess=()=>{};
function stopAccessWatch(){
 clearInterval(accessTimer);window.removeEventListener('focus',checkAccess);
 document.removeEventListener('visibilitychange',checkAccess);
}
function watchAccess(target,section,updateMembers){
 if(!api.client)return;
 const version=libraryVersion;
 const signature=rows=>rows.map(m=>m.user_id+m.role).sort().join();
 let previous=signature(members);
 let pending=false;
 checkAccess=async()=>{
  if(document.hidden||pending||version!==libraryVersion||!me)return;
  pending=true;
  try{
   const [available,roles]=await Promise.all([api.select('cookbooks',{id:target.id}),api.select('members',{cookbook_id:target.id})]);
   if(version!==libraryVersion)return;
   if(!available.length||section==='settings'&&available[0].owner_id!==me.id){
    stopAccessWatch();unavailable(section);return;
   }
   const next=signature(roles);
   if(previous===next)return;
   if(!updateMembers){
    const role=rows=>rows.find(m=>m.user_id===me.id)?.role;
    if(role(members)!==role(roles))notice('Your cookbook access has changed.','info');
    await routePage();
   }else{
    const profiles=await api.people(target.id);
    if(version!==libraryVersion||!profiles.some(p=>p.id===me.id))return;
    if(updateMembers(directory(target,profiles,roles,recipes)))previous=next;
   }
  }catch{if(version===libraryVersion)notice('We couldn’t refresh access. Check your connection.','warning');}
  finally{pending=false;}
 };
 window.addEventListener('focus',checkAccess);
 document.addEventListener('visibilitychange',checkAccess);
 accessTimer=setInterval(checkAccess,15000);
}
async function routePage(loaded=false){
 const indicator=document.createElement('div');indicator.className='loading-page';indicator.setAttribute('role','status');indicator.textContent='Loading…';
 const delay=setTimeout(()=>document.body.append(indicator),200);
 try{await showPage(loaded);}finally{clearTimeout(delay);indicator.remove();}
}
async function showPage(loaded){
 stopAccessWatch();
 $('#book-settings')?.dispose?.();
 stopCategoryUpdates();libraryVersion++;clearPressed();closeFeatureDialog();document.querySelectorAll('#recipe-attachments,#editor-attachments,.review-original').forEach(el=>el.dispose?.());offlineURLs.splice(0).forEach(url=>URL.revokeObjectURL(url));clearInterval(poll);await releaseWake();let [route,id,token]=location.hash.slice(1).split('?')[0].split('/');if(!route)route='book';if(route!=='recipe')document.title=({book:'Cookbooks',edit:'Add recipe',drafts:'My recipes','my-recipes':'My recipes',profile:'Your profile',admin:'Admin',people:'Our people',groceries:'Groceries'}[route]||'Cookbook')+' · Heart to Home';if(route==='offline'){if(!me){profile=await offline.offlineIdentity();if(profile){me={id:profile.id};prefs={measurements:profile.measurements||'metric',temperature:profile.temperature||'c'};}}await offlinePage(id);return;}if(offlineMode||!navigator.onLine){await offlinePage();return;}if(route==='invite'){localStorage.setItem('hth-pending-invite',id);if(!me){authPage();return;}try{go(await joinBook(id));}catch(err){localStorage.removeItem('hth-pending-invite');problem(friendly(err));go('#book');}return;}if(route==='shared'){await sharedPage(token||id);return;}if(!me){if(api.connected&&await api.user()){await boot();return;}authPage();return;}if(route==='recovery'){shell(`<h1>A fresh start.</h1><form id="password-form">${passwordField('New password','new-password')}<button class="btn btn-primary">${icon('save')}Save password</button></form>`);return;}
 if(route==='people'||route==='settings'){
  if(id)history.replaceState(null,'','#book/'+encodeURIComponent(id)+'/'+route);
  else{history.replaceState(null,'','#book');notice('Open a cookbook to find its people and settings.','info');}
  token=id?route:null;route='book';loaded=false;
 }
 if(route==='book'&&id&&token){
  const hash=location.hash;
  try{
   if(!loaded){
    shell('<p role="status">Opening cookbook…</p>');
    if(!await loadRouteBook()||hash!==location.hash)return;
   }
   if(!book||book.id!==id||!['people','settings'].includes(token)||token==='settings'&&book.owner_id!==me.id){
    return unavailable(token);
   }
   const people=directory(book,roster,members,recipes);
   if(!people.some(p=>p.id===me.id)||!people.some(p=>p.id===book.owner_id))return unavailable(token);
   let updateMembers;
   if(token==='people')peoplePage({shell,book,people});
   else updateMembers=settingsPage({shell,book,people,action,notice,problem,refresh:()=>checkAccess()});
   document.title=(token==='people'?'Our people':'Cookbook settings')+' · '+book.name;
   watchAccess(book,token,updateMembers);window.scrollTo(0,0);
  }catch{
   if(hash===location.hash)shell(`<h1>We couldn’t open this cookbook.</h1><p role="alert">Check your connection and try again.</p>${action('Try again','retry')}`);
  }
  return;
 }
 if(!loaded&&['book','recipe'].includes(route)&&!await loadRouteBook())return;
 if(route!=='recipe'&&route!=='book')returnView=null;
 if(route==='admin')await adminPage();else if(route==='drafts'||route==='my-recipes'){
  const version=libraryVersion,active=()=>version===libraryVersion;
  shell('<p role="status">Opening your recipes…</p>','my-recipes');
  try{
   await myRecipes({shell,user:me.id,notice,problem,active,onOpen:(recipe,href)=>{returnView={recipe,href};}});
  }catch{if(active())shell(`<h1>My recipes</h1><p role="alert">We couldn’t load your recipes. Please try again.</p>${action('Retry','retry')}`,'my-recipes');}
 }else if(route==='review')await editPage(id,true);else if(route==='recipe')await recipePage(id);else if(route==='edit')await editPage(id);else if(route==='groceries')await groceriesPage();else if(route==='profile')await profilePage();else return bookPage(route==='book'?id:null);window.scrollTo(0,0);}
async function releaseWake(){if(wakeLock){await wakeLock.release().catch(()=>{});wakeLock=null;}}
async function keepAwake(){if('wakeLock'in navigator&&document.visibilityState==='visible'){try{wakeLock=await navigator.wakeLock.request('screen');$('#wake-status').textContent='Screen stays awake while cooking mode is open.';wakeLock.addEventListener('release',()=>{if($('#wake-status'))$('#wake-status').textContent='Screen lock follows your device settings.';});}catch{if($('#wake-status'))$('#wake-status').textContent='Screen lock follows your device settings.';}}else if($('#wake-status'))$('#wake-status').textContent='Screen lock follows your device settings.';}
function cookingStep(){const steps=current.steps;$('#cook-progress').textContent=`Step ${step+1} of ${steps.length}${current.servings?' · '+amount+' '+current.yield_unit:''}`;$('#cook-meter').value=step+1;$('#cook-meter').max=steps.length;$('#cook-text').textContent=temperatureDisplay(steps[step],prefs);$('#cook-ingredients').innerHTML=current.ingredients.map(x=>`<li>${e(formatIngredient(x,current.servings?amount/current.servings:1,recipeMeasurements))}</li>`).join('');$('[data-action=previous]').disabled=step===0;$('[data-action=next]').innerHTML=icon(step===steps.length-1?'check':'next')+(step===steps.length-1?'Finish cooking':'Next step');$('#cook-text').focus();}
async function doAction(name,button){switch(name){
case 'quantity-up':case 'quantity-down':{const input=button.closest('.quantity-control').querySelector('input');const direction=name==='quantity-up'?1:-1;if(input.type==='number'){if(!input.value)input.value='0';if(direction>0)input.stepUp();else input.stepDown();}else{const value=quantity(input.value||'0');if(!Number.isFinite(value))throw Error('Enter a number or fraction before adjusting the amount.');const unit=button.closest('.ingredient-editor-row').querySelector('[data-part=unit]').value;const increment=['cup','tbsp','tsp'].includes(unit)||value%1!==0 ? .25 : 1;input.value=String(Math.max(0,Math.round((value+direction*increment)*100)/100));}input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));break;}
case 'retry':return boot();case 'login':case 'signup':case 'reset':return authPage(name);
case 'google':{const {error}=await api.client.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.href.split('#')[0]}});if(error)throw error;break;}
case 'signout':offlineGeneration++;await offline.clearOffline();await api.client.auth.signOut();me=null;current=null;roster=[];recipes=[];authPage();break;
case 'less':case 'more':amount=Math.max(.25,Math.min(1000,amount+(name==='more'?1:-1)));renderIngredients();break;
case 'cook':step=0;cookingStep();$('#cook-dialog').showModal();$('#cook-dialog').onclose=()=>{releaseWake();$('[data-action=cook]').focus();};await keepAwake();break;
case 'close-cook':$('#cook-dialog').close();break;
case 'previous':if(step>0)step--;cookingStep();break;
case 'next':if(step===current.steps.length-1){$('#cook-dialog').close();notice('Made with love. Enjoy!');}else{step++;cookingStep();}break;
case 'print':window.print();break;
case 'favourite':{const exists=fav.some(f=>f.recipe_id===current.id);if(exists)await api.remove('favourites',{user_id:me.id,recipe_id:current.id});else await api.put('favourites',{user_id:me.id,recipe_id:current.id});fav=await api.select('favourites',{user_id:me.id});button.innerHTML=icon('favourite')+(exists?'Save':'Saved');button.setAttribute('aria-label',exists?'Save favorite':'Remove favorite');button.setAttribute('aria-pressed',String(!exists));notice(exists?'Favorite removed.':'Favorite saved.');break;}
case 'add-groceries':{const items=[];const selected=[...$('#ingredient-list').querySelectorAll('input')];for(let i=0;i<current.ingredients.length;i++)if(!selected[i].checked)items.push(scaleIngredient(current.ingredients[i],current.servings?amount/current.servings:1));await api.addGroceries(book.id,items);notice('Added to groceries.');go('#groceries');break;}
case 'remove-comment':await api.remove('comments',{id:button.dataset.id,author_id:me.id});await comments();notice('Comment removed.');break;
case 'admin-delete':{
 const label=button.closest('details').querySelector('summary').textContent;
 if(!confirm('Delete “'+label+'” and its comments permanently? This can’t be undone.'))break;
 const {error}=await api.client.rpc('admin_delete_published',{recipe:button.dataset.id});
 if(error)throw error;
 await adminPage();notice('Recipe deleted.');break;
}
case 'delete-recipe':api.requireAccount();if(!canDeleteRecipe(current))throw Error('You don’t have permission to delete this recipe.');if(confirm('Delete “'+current.title+'” and its comments permanently? This can’t be undone.')){await api.clearRecipeAttachments(current.id);await offline.removeOffline(me.id,current.id);await api.remove('recipes',{id:current.id});notice('Recipe deleted.');go('#book/'+book.id);}break;
case 'add-ingredient':{const rows=$('#ingredient-editor .ingredient-section:last-child .section-rows')||$('#ingredient-editor');rows.insertAdjacentHTML('beforeend',ingredientRow());enhanceSelects(rows);rows.lastElementChild.querySelector('input').focus();break;}
case 'add-section-ingredient':{const rows=button.closest('.ingredient-section').querySelector('.section-rows');rows.insertAdjacentHTML('beforeend',ingredientRow());enhanceSelects(rows);rows.lastElementChild.querySelector('input').focus();break;}
case 'add-section':addSection($('#ingredient-editor'));break;
case 'remove-section':{
 const group=button.closest('.ingredient-section');
 if(readIngredientRows(group,false).length&&!await confirmChange('Remove this section?','The section and its ingredients will be removed from your recipe.','Remove section'))break;
 group.remove();
 if(!$('#ingredient-editor').children.length)fillIngredients($('#ingredient-editor'),[]);
 $('[data-action=add-section]').focus();break;
}
case 'reorder-steps':{const {reorderSteps}=await import('./steps.js');await reorderSteps($('[name=steps]'));break;}
case 'combine-groceries':await api.addGroceries(book.id,[],true);await groceriesPage();notice('Matching items combined.');break;
case 'save-offline':await cacheCurrentRecipe(button);break;
case 'remove-offline':if(!confirm('Remove this recipe and its original files from this device?'))break;await offline.removeOffline(me.id,current.id);go('#offline');notice('Device copy removed.');break;
case 'clear-offline':if(confirm('Remove all downloaded recipes and original files from this device?')){offlineGeneration++;await offline.clearOffline();offlineMode=false;offlineSnapshot=null;offlineRows=[];if(!navigator.onLine){me=null;authPage();}else await boot();}break;
case 'reconnect':
 history.replaceState(null,'',book?'#book/'+book.id:'#book');
 root.replaceChildren(splash);
 await boot();break;
case 'pdf-export':await makeCookbookPDF();break;
case 'remove-ingredient':{const row=button.closest('.ingredient-editor-row'),parent=row.parentElement;row.remove();if(!parent.children.length)parent.innerHTML=ingredientRow();enhanceSelects(parent);parent.querySelector('input').focus();break;}
case 'import-url':await performImport('url');break;
case 'view-original':return button.closest('aside').open();
case 'retry-import':return button.closest('aside').retry();
case 'replace-import':(button.closest('aside')?.querySelector('input')||$('#recipe-import-file')).click();break;
case 'crop-import':{
 const form=$('#recipe-form'),file=await form.upload;
 if(file)await cropAttachment({mime:file.type},file,async blob=>{
  const photo=new File([blob],'recipe.jpg',{type:'image/jpeg'});
  form.scanFile||=form.workerFile;form.upload=Promise.resolve(photo);form.workerFile=photo;if($('#photo-consent'))$('#photo-consent').checked=false;$('#file-preview img').src=offlineURL(photo);
 },true);
 break;
}
case 'stop-import':$('#recipe-form').reading?.abort();break;
case 'try-photo':$('#file-recipe').open=true;$('#recipe-import-file').click();break;
case 'paste-photo':$('#paste-recipe').open=true;$('#import-text').focus();break;
case 'manual-photo':selectEntry(false);$('#recipe-form [name=title]').focus();break;
case 'local-photo':await performImport(button.dataset.kind,true);break;
case 'remove-photo':$('#recipe-form').clearPhoto();break;
case 'remove-original':$('#recipe-form').clearOriginal();break;
case 'open-file':{
 const file=await $('#recipe-form').openOriginal(),src=offlineURL(file);
 featureDialog('Original recipe',file.type==='application/pdf'?`<iframe class="original-view" title="Original recipe" src="${src}"></iframe>`:`<img class="scan-preview" alt="Original recipe" src="${src}">`);
 break;
}
case 'discard':{
 const form=$('#recipe-form');
 if(dirty(form)&&!await discardPrompt())break;
 form.snapshot=null;
 go(form.dataset.status==='draft'?'#drafts':form.dataset.id?'#recipe/'+recipeSlug(form.saved):book?'#book/'+book.id:'#book');break;
}
case 'delete-draft':{
 if(!await confirmChange('Discard draft?','This will delete the entire private draft and its originals.','Discard draft','Keep draft'))break;
 const id=button.dataset.id;
 const [draft]=await api.select('recipes',{id,status:'draft',author_id:me.id});
 if(!draft)throw Error('This draft could not be deleted. Check My recipes and try again.');
 await api.removeContribution(draft);
 if($('#recipe-form'))$('#recipe-form').snapshot=null;
 go('#drafts');notice('Draft deleted.');break;
}
case 'import-file':await performImport('file');break;
case 'import-paste':await performImport('paste');break;
case 'draft':await saveEditor($('#recipe-form'),false);break;
case 'delete-grocery':await api.remove('groceries',{id:button.dataset.id});await groceriesPage();notice('Item removed.');break;
case 'clear-groceries':if(confirm('Remove purchased items from this list?')){const rows=await api.select('groceries',{cookbook_id:book.id,checked:true});for(const r of rows)await api.remove('groceries',{id:r.id});await groceriesPage();notice('Purchased items removed.');}break;
case 'leave-book':{
 const target=book;
 if(!target||target.owner_id===me.id||location.hash.split('?')[0]!=='#book/'+target.id)break;
 if(!await confirmChange('Leave “'+target.name+'”?','You’ll lose access to this cookbook. Recipes you’ve shared will remain. Your drafts will stay private.','Leave cookbook','Keep membership')||!button.isConnected)break;
 await api.removeExact('members',{cookbook_id:target.id,user_id:me.id});
 if(button.isConnected){notice('You left the cookbook.');go('#book');}
 break;
}
case 'duplicate':{api.requireAccount();const {id,revision,created_at,updated_at,original_id,share_original,...copy}=current;
 if(!copy.categories?.length){
  copy.categories=await chooseCategories(await api.categoryNames(),'Choose where the new copy belongs.');
  if(!copy.categories)break;
 }
 const saved=await api.put('recipes',{...copy,title:copy.title+' (copy)',author_id:me.id});notice('Recipe copied.');go('#recipe/'+recipeSlug(saved));break;}
case 'share':{let link=(await api.select('recipe_links',{recipe_id:current.id}))[0];if(!link)link=await api.put('recipe_links',{recipe_id:current.id});const url=location.href.split('#')[0]+'#shared/'+recipeSlug(current)+'/'+link.token;$('#share-result').innerHTML=`<section class="panel"><h2>A recipe to pass along</h2><p>Anyone with this link can read and print the recipe, story and contributor name. Photos, comments and profile locations stay private.</p>${field('Recipe link','share_url',url,'text','readonly')}${action('Revoke link','revoke-share',`data-id="${link.id}"`,'btn-outline')}</section>`;break;}
case 'revoke-share':await api.remove('recipe_links',{id:button.dataset.id});$('#share-result').replaceChildren();notice('Recipe link revoked.');break;
case 'import-collection':{
 api.requireAccount();
 const cookbook=book;
 if(!cookbook||cookbook.owner_id!==me.id||location.hash!=='#book/'+cookbook.id+'/settings')throw Error('Open cookbook settings to import recipes.');
 const source=button.dataset.paste?$('#cookbook-copy').value.trim():$('#cookbook-file').files[0];
 const rows=await readCookbook(source);
 if(!button.isConnected||!confirm(rows.length===1?'Import this recipe as a private draft?':'Import '+rows.length+' recipes as private drafts?'))break;
 if(!await prepareImports(rows)||!button.isConnected)break;
 for(const row of rows)await api.saveDraft({...row,time_mode:'import',title:row.title||'',cookbook_id:cookbook.id});
 go('#drafts');
 notice(rows.length===1?'Recipe saved as a private draft.':'Recipes saved as private drafts for your review.');
 break;
}
case 'export':{
 const target=book;
 if(!target)throw Error('Open a cookbook to download its recipes.');
 if(button.closest('.settings')&&(target.owner_id!==me.id||location.hash!=='#book/'+target.id+'/settings'))return;
 const items=await api.select('recipes',{cookbook_id:target.id,status:'published'});
 if(!button.isConnected||!(await api.select('cookbooks',{id:target.id})).length)throw Error('This cookbook is no longer available.');
 const data=JSON.stringify({name:target.name,exported_at:new Date().toISOString(),recipes:items.map(({photo_path,import_text,original_id,share_original,...r})=>r)},null,2);const url=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));const a=document.createElement('a');a.href=url;a.download='Heart to Home recipes.cookbook';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);break;}
}}
root.addEventListener('click',async ev=>{const button=ev.target.closest('[data-action]');if(!button)return;ev.preventDefault();
 // Keep keyboard focus on the toggle. It needs no asynchronous action lock.
 if(button.dataset.action==='toggle-password')return togglePassword(button);
 button.disabled=true;button.setAttribute('aria-busy','true');try{await doAction(button.dataset.action,button);}catch(err){problem(friendly(err));}finally{button.removeAttribute('aria-busy');button.disabled=button.dataset.action==='previous'&&step===0;}});
root.addEventListener('submit',async ev=>{ev.preventDefault();const f=ev.target,submit=f.querySelector('[type=submit],button:not([type])');if(submit){submit.disabled=true;submit.setAttribute('aria-busy','true');}try{const d=formData(f);switch(f.id){
case 'auth-form':{const mode=f.dataset.mode;let result;if(mode==='signup')result=await api.client.auth.signUp({email:d.email,password:d.password,options:{data:{name:d.name},emailRedirectTo:location.href.split('#')[0]}});else if(mode==='reset')result=await api.client.auth.resetPasswordForEmail(d.email,{redirectTo:location.href.split('#')[0]+'#recovery'});else result=await api.client.auth.signInWithPassword({email:d.email,password:d.password});if(result.error)throw result.error;if(mode==='reset'||mode==='signup'&&!result.data.session)$('#auth-message').textContent='Check your email to continue.';else await boot();break;}
case 'password-form':{const {error}=await api.client.auth.updateUser({password:d.password});if(error)throw error;notice('Password updated.');go('#book');break;}
case 'join-book':{
 const error=f.querySelector('.invite-error');
 error.textContent='';
 try{go(await joinBook(d.invite));}
 catch(err){error.textContent=friendly(err);f.elements.invite.focus();}
 break;
}
case 'new-book':case 'book-settings':{
 const updating=f.id==='book-settings',target=book;
 if(updating&&(!target||target.id!==f.dataset.book||location.hash!==f.route))throw Error('Open this cookbook again to save your changes.');
 if(updating&&book.owner_id!==me.id)throw Error('Only the Owner can change cookbook settings.');
 const name=d.name.trim(),description=d.description.trim();
 if(!name||name.length>60)throw Error('Enter a cookbook name up to 60 characters.');
 const file=await coverFile(f.elements.cover.files[0]);
 if(!f.isConnected)return;
 const id=updating?target.id:crypto.randomUUID();
 let cover_path=d.remove_cover||!updating?null:target.cover_path;
 // Storage requires an existing cookbook, so a new cover follows creation.
 if(!updating)await api.put('cookbooks',{id,name,description,owner_id:me.id});
 if(file){
  try{cover_path=await api.uploadCover(file,id);}
  catch(error){if(updating)throw error;go('#book/'+id);problem('Cookbook created. Add the cover again in Settings.');break;}
 }
 try{
  if(updating||file)await api.put('cookbooks',{id,name,description,cover_path},true);
 }catch(error){
  if(file)await api.removeCover(id,cover_path);
  if(updating)throw error;
  go('#book/'+id);problem('Cookbook created. Add the cover again in Settings.');break;
 }
 if(updating&&target.cover_path!==cover_path)await api.removeCover(id,target.cover_path);
 if(!f.isConnected)return;
 f.saved=true;
 go('#book/'+id);notice(updating?'Cookbook updated.':'Cookbook created.');break;
}
case 'recipe-form':await saveEditor(f,true);break;
case 'comment-form':await api.put('comments',{recipe_id:current.id,author_id:me.id,body:d.body.trim()});f.reset();await comments();notice('Comment posted.');break;
case 'grocery-form':await api.addGroceries(book.id,[d.text.trim()]);await groceriesPage();notice('Item added.');break;
case 'category-form':{
 const {error}=await api.client.rpc('add_recipe_category',{category_name:d.category});
 if(error)throw error;
 if(f.isConnected){await adminPage();$('#category-form input')?.focus();notice('Category added.');}
 break;
}
case 'profile-form':{const avatarFile=f.elements.avatar.files[0];const avatar_path=avatarFile?await api.upload(avatarFile,me.id,'avatars'):profile.avatar_path;profile=await api.put('profiles',{id:me.id,name:d.name.trim(),city:d.city.trim(),country:d.country,measurements:d.measurements,temperature:d.temperature,avatar_path:avatar_path||null},true);prefs={measurements:profile.measurements,temperature:profile.temperature};await offline.rememberIdentity(profile);await loadBook();await profilePage();notice('Profile saved.');break;}
}}catch(err){problem(friendly(err));}finally{if(submit){submit.disabled=false;submit.removeAttribute('aria-busy');}}});
root.addEventListener('change',async ev=>{try{
 if(ev.target.name==='recipe-measurements'){recipeMeasurements=ev.target.value;renderIngredients();}if(ev.target.dataset.aisle){await api.put('groceries',{id:ev.target.dataset.aisle,aisle:ev.target.value},true);await groceriesPage();notice('Aisle updated.');}if(ev.target.dataset.grocery){const input=ev.target;input.disabled=true;try{await api.put('groceries',{id:input.dataset.grocery,checked:input.checked},true);const boxes=[...document.querySelectorAll('[data-grocery]')];$('#grocery-count').textContent=boxes.filter(x=>x.checked).length+' of '+boxes.length+' in the bag';notice('Grocery list updated.');}catch(err){input.checked=!input.checked;throw err;}finally{input.disabled=false;}}}catch(err){problem(friendly(err));}});
root.addEventListener('click',event=>{
 const menu=$('.book-more[open]');
 if(menu&&!menu.contains(event.target))menu.open=false;
 if(event.target.closest('a[href="#book"]')&&location.hash==='#book'){
  event.preventDefault();go('#book');
 }
});
window.addEventListener('hashchange',async()=>{
 const settings=$('#book-settings');
 if(settings&&settings.route!==location.hash&&settingsDirty(settings)){
  if(settings.querySelector('[aria-busy=true]')||!await confirmChange('Discard cookbook changes?','Your unsaved cookbook details will be lost.','Discard changes','Keep editing')){
   history.replaceState(null,'',settings.route);return;
  }
 }
 const f=$('#recipe-form');
 if(f?.route&&f.route!==location.hash){
  if(f.saving||dirty(f)&&!await discardPrompt()){
   history.replaceState(null,'',f.route);return;
  }
  f.snapshot=null;f.reading?.abort();
 }
 return routePage().catch(err=>{shell(`<h1>Recipe unavailable.</h1><p role="alert">${e(friendly(err))}</p><a class="btn btn-primary" href="#book">${icon('back')}Back to cookbooks</a>`);});});
window.addEventListener('online',()=>{if($('#connection'))$('#connection').hidden=true;});window.addEventListener('offline',()=>{if($('#connection'))$('#connection').hidden=false;});
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseWake();else if($('#cook-dialog')?.open)keepAwake();});
if(api.client){api.client.auth.onAuthStateChange((event,session)=>{if(event==='PASSWORD_RECOVERY')setTimeout(()=>go('#recovery'),0);else if(event==='SIGNED_IN'&&me&&session?.user?.id!==me.id){offlineGeneration++;setTimeout(()=>offline.clearOffline().then(()=>boot()).catch(err=>problem(friendly(err))),0);}else if(event==='SIGNED_OUT'){offlineGeneration++;me=null;offlineMode=false;offlineSnapshot=null;closeFeatureDialog();offline.clearOffline().catch(()=>{});clearInterval(poll);authPage();}});}
if(location.hash.startsWith('#invite/'))localStorage.setItem('hth-pending-invite',location.hash.split('/')[1]);
if('serviceWorker'in navigator&&import.meta.env.PROD){
 // A fully cached upgrade reloads existing clients onto its matching assets.
 if(navigator.serviceWorker.controller)navigator.serviceWorker.addEventListener('controllerchange',()=>{
  const dirty=[...root.querySelectorAll('form input,form textarea,form select')].some(el=>el.type==='file'?el.files.length:el.type==='checkbox'||el.type==='radio'?el.checked!==el.defaultChecked:el.tagName==='SELECT'?[...el.options].some(option=>option.selected!==option.defaultSelected):el.value!==el.defaultValue);
  if(dirty)notice('An app update is ready. Save your changes, then reopen the app.','info');else location.reload();
 },{once:true});
 navigator.serviceWorker.register(base+'sw.js',{updateViaCache:'none'}).catch(()=>notice('Home-screen offline support could not be enabled.','warning'));
}
boot();

async function sharedPage(token){
 if(!api.client){shell('<h1>Shared recipes</h1><p>Connect shared accounts to open recipe links.</p>');return;}
 const {data,error}=await api.client.rpc('shared_recipe',{link_token:token});if(error)throw error;if(!data)throw Error('This recipe link has been revoked or is unavailable.');
 const r=decodeRecipeText(data);
 current=r;amount=Number(r.servings);recipeMeasurements=r.entry_measurements||originalSystem(r.ingredients);document.title=r.title+' · Heart to Home';
 history.replaceState(null,'','#shared/'+(r.slug||'recipe')+'/'+token);
 root.innerHTML=`<div class="app"><header>${brandLink(location.href.split('#')[0])}</header><main><article class="recipe-detail"><h1>${e(r.title)}</h1>${r.source_author?`<p>Recipe by ${e(r.source_author)}</p>`:''}${r.source_author===r.author?'':`<p>Shared by ${e(r.author)}</p>`}${recipeLabels(r)}<p class="story">${e(r.story)}</p><p><span id="yield"></span></p><div class="section-title"><h2>Ingredients</h2><fieldset class="measurement-toggle"><legend class="sr-only">Recipe measurements</legend><label><input type="radio" name="recipe-measurements" value="metric" ${recipeMeasurements==='metric'?'checked':''}>Metric</label><label><input type="radio" name="recipe-measurements" value="home" ${recipeMeasurements==='home'?'checked':''}>Home</label></fieldset></div><span id="amount" class="sr-only"></span><ul id="ingredient-list" class="ingredients"></ul><h2>Instructions</h2><ol id="method" class="method"></ol>${sourceCredit(r)}${action('Print','print','','btn-outline')}<p><a class="btn btn-outline" href="${location.href.split('#')[0]}">${icon('book')}Open your cookbook</a></p></article></main></div>`;
 renderIngredients();
}

let printDetails=[];
window.addEventListener('beforeprint',()=>{printDetails=[...document.querySelectorAll('.recipe-story')].map(el=>({el,open:el.open}));printDetails.forEach(({el})=>el.open=true);});
window.addEventListener('afterprint',()=>{printDetails.forEach(({el,open})=>el.open=open);printDetails=[];});

function offlineURL(blob){const url=URL.createObjectURL(blob);offlineURLs.push(url);return url;}
async function cacheCurrentRecipe(button){const owner=me.id,generation=offlineGeneration,r=structuredClone(current),savedBook=structuredClone(book),savedAuthor=structuredClone(member(r.author_id)),savedProfile=structuredClone(profile);button.textContent='Saving device copy…';try{if(import.meta.env.PROD){if(!('serviceWorker'in navigator))throw Error('Offline saving is unavailable in this browser.');await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('The offline app is still downloading. Keep this page open and try again.')),15000))]);}const source=await api.photo(r.photo_path),cover=source?await fetchBlob(source):null,attachments=[];for(const row of await api.select('recipe_attachments',{recipe_id:r.id})){attachments.push({...row,original_blob:await api.attachmentBlob(row),edited_blob:row.edited_path?await api.attachmentBlob(row,true):null});}if(me?.id!==owner||generation!==offlineGeneration)throw Error('Device saving canceled because the account changed.');await offline.rememberIdentity(savedProfile);if(me?.id!==owner||generation!==offlineGeneration)throw Error('Device saving canceled because the account changed.');await offline.saveOffline(owner,r,savedBook,savedAuthor,cover,attachments);button.innerHTML=icon('check')+'Saved offline';notice('Recipe and original files saved on this device. Open Saved offline to use them.');}catch(err){button.innerHTML=icon('save-offline')+'Save offline';throw err;}}

async function fetchBlob(url){const response=await fetch(url);if(!response.ok)throw Error('A recipe photo or original could not be downloaded. Try again.');return response.blob();}
async function offlinePage(slug){clearInterval(poll);if(navigator.onLine&&api.connected&&me){try{await offline.pruneOffline(me.id,(await api.select('recipes',{status:'published'})).map(r=>r.id));}catch{notice('Access could not be refreshed. Showing device copies.','warning');}}offlineRows=me?(await offline.listOffline(me.id)).map(row=>({...row,recipe:decodeRecipeText(row.recipe)})):[];offlineMode=true;offlineSnapshot=slug?offlineRows.find(x=>recipeSlug(x.recipe)===slug||x.recipe.id===slug):null;if(slug&&!offlineSnapshot){notice('This recipe has not been saved on this device.','info');}if(offlineSnapshot){book=offlineSnapshot.book;roster=[{...offlineSnapshot.author,avatar_path:null}];await recipePage(slug);return;}shell(`<h1>Recipes to take along.</h1><p>Device copies for reading, cooking and printing without a connection.</p><p class="hint">These private copies stay on this device until you remove them or sign out. Reconnect regularly to refresh access. Signing out removes every device copy.</p><div class="form-actions">${navigator.onLine?action('Back to shared cookbook','reconnect','','btn-outline'):''}${offlineRows.length?action('Make cookbook PDF','pdf-export','','btn-outline')+action('Clear device copies','clear-offline','','btn-outline danger'):''}</div><div class="offline-library">${offlineRows.map(row=>`<article class="draft-card"><small>${e(row.book.name)}</small><h2>${e(row.recipe.title)}</h2><p>Saved ${e(new Date(row.saved_at).toLocaleDateString(appLocale))}</p><a class="btn btn-primary" href="#offline/${recipeSlug(row.recipe)}">${icon('book')}Open saved recipe</a></article>`).join('')||'<p>No recipes saved here yet. Open a recipe while connected and choose Save offline.</p>'}</div>`,'offline');}
async function makeCookbookPDF(){
 const target=book,version=libraryVersion;
 const {exportCookbook,jpegPhoto}=await import('./cookbook-pdf.js');
 const list=offlineMode?offlineRows.map(row=>row.recipe):await api.select('recipes',{cookbook_id:target.id,status:'published'});
 if(!offlineMode&&!(await api.select('cookbooks',{id:target.id})).length)throw Error('This cookbook is no longer available.');
 if(version!==libraryVersion)return;
 await exportCookbook({book:offlineMode?{name:'Our family recipes'}:target,recipes:list,prefs,authorName:r=>{const p=offlineMode?offlineRows.find(row=>row.recipe.id===r.id)?.author:member(r.author_id);return [p?.name,[p?.city,p?.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ');},photo:async r=>{const blob=offlineMode?offlineRows.find(row=>row.recipe.id===r.id)?.cover:r.photo_path?await fetchBlob(await api.photo(r.photo_path)):null;return jpegPhoto(blob);}});}
