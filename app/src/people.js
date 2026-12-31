import * as api from './data.js';
import {appLocale,escapeHTML as e} from './domain.js';
import {icon,enhanceSelects} from './icons.js';
import {bookFields} from './cookbooks.js';
import {confirmChange} from './editor.js';

const roleName=role=>({owner:'Owner',editor:'Contributor',viewer:'Viewer'})[role];
const count=(n,what)=>n+' '+what+(n===1?'':'s');
const levels=role=>['editor','viewer'].map(k=>`<option value="${k}" ${k===role?'selected':''}>${roleName(k)}</option>`).join('');
const badge=role=>`<span class="role-badge ${role==='owner'?'owner':''}">${roleName(role)}</span>`;
const button=(action,label,symbol,variant='btn-outline')=>
 `<button type="button" class="btn ${variant}" data-setting="${action}">${icon(symbol)}${label}</button>`;

export function directory(book,profiles,members,recipes){
 const roles=new Map(members.filter(m=>m.cookbook_id===book.id).map(m=>[m.user_id,m.role]));
 roles.set(book.owner_id,'owner');
 const totals=new Map();
 for(const r of recipes)if(r.cookbook_id===book.id&&r.status==='published')totals.set(r.author_id,(totals.get(r.author_id)||0)+1);
 return profiles.filter(p=>roles.has(p.id)).map(p=>({
  ...p,name:p.name?.trim()||'Cookbook member',role:roles.get(p.id),total:totals.get(p.id)||0
 })).sort((a,b)=>Number(b.role==='owner')-Number(a.role==='owner')||a.name.localeCompare(b.name,appLocale,{sensitivity:'base'}));
}

function portrait(p){
 const words=p.name.split(/\s+/);
 const initials=[words[0],...(words.length>1?[words.at(-1)]:[])].map(w=>Array.from(w)[0]).join('').toLocaleUpperCase(appLocale);
 return `<span class="portrait ${p.role==='owner'?'owner':''}" aria-hidden="true">${e(initials)}</span>`;
}
function portraits(root,people){
 root.querySelectorAll('.portrait').forEach(async(el,i)=>{
  const path=people[i]?.avatar_path;
  if(!path)return;
  const src=await api.photo(path,'avatars').catch(()=>'');
  if(!src||!el.isConnected)return;
  const image=new Image();
  image.alt='';image.onload=()=>el.replaceChildren(image);image.src=src;
 });
}
const heading=(book,title)=>`<a class="btn btn-ghost" href="#book/${book.id}">${icon('back')}Back to cookbook</a>
 <p class="context-name">${e(book.name)}</p><h1>${title}</h1>`;

export function peoplePage({shell,book,people}){
 const regions=new Intl.DisplayNames([appLocale],{type:'region'});
 const cards=people.map(p=>{
  const country=/^[A-Z]{2}$/.test(p.country)?regions.of(p.country):'';
  const location=[p.city,country].filter(Boolean).join(', ');
  return `<article class="directory-card panel">
   <div class="member-heading">${portrait(p)}<div><h2>${e(p.name)}</h2>${badge(p.role)}</div></div>
   ${location?`<p>${e(location)}</p>`:''}${p.bio?`<p>${e(p.bio)}</p>`:''}
   <footer><div><strong>${count(p.total,'recipe')}</strong><small>Shared in this cookbook</small></div>
   ${p.total?`<a class="btn btn-outline" href="#book/${book.id}?by=${encodeURIComponent(p.id)}">${icon('book')}View recipes<span class="sr-only"> added by ${e(p.name)}</span></a>`:''}</footer>
  </article>`;
 }).join('');
 shell(`<div class="book-space">${heading(book,'Our people')}
  <div class="directory-intro"><p>The people behind our shared cookbook.</p><p>${count(people.length,'member')}</p></div>
  ${people.length===1?'<p>It’s just you for now. Invite people from Cookbook settings.</p>':''}
  <div class="directory-grid">${cards}</div></div>`);
 portraits(document.querySelector('.directory-grid'),people);
}

function memberRows(people){
 return people.map((p,i)=>`<article class="access-row" data-index="${i}">
  <div class="member-heading">${portrait(p)}<div><strong>${e(p.name)}</strong>${p.role==='owner'?'<small>You</small>':''}</div></div>
  ${p.role==='owner'?badge(p.role):`<label class="member-role">Access level<select class="select" aria-label="Access level for ${e(p.name)}">${levels(p.role)}</select></label>
   ${button('remove','Remove member','trash','btn-outline danger')}`}
 </article>`).join('');
}

export function invitationStatus(invite,now=Date.now()){
 if(invite.revoked)return 'Revoked';
 if(invite.expires_at==='infinity')return 'Active until revoked';
 const time=Date.parse(invite.expires_at);
 if(!Number.isFinite(time))return 'Check expiry';
 if(time<=now)return 'Expired';
 return 'Expires '+new Date(time).toLocaleString(appLocale,{dateStyle:'medium',timeStyle:'short'});
}
function invitationRows(invites){
 return invites.map((inv,i)=>{
  const state=invitationStatus(inv);
  return `<div class="invitation-row" data-index="${i}"><div><strong>Invitation ${i+1} · ${roleName(inv.role)}</strong><p>${e(state)}</p></div>
   ${!inv.revoked&&state!=='Expired'?button('copy','Copy link','duplicate'):''}
   ${inv.revoked?'':button('revoke','Revoke invitation','revoke-invite','btn-outline danger')}</div>`;
 }).join('')||'<p>No invitations yet.</p>';
}
function files(action){
 return `<details id="cookbook-import"><summary>Import saved recipes</summary>
 <p class="hint">Choose a cookbook you downloaded from Heart to Home. You’ll review the recipes as private drafts before sharing them.</p>
 <label class="field">Cookbook file<input id="cookbook-file" type="file" class="file-input"></label>
 ${action('Import recipes','import-collection','','btn-outline')}
 <details><summary>Paste a saved copy instead</summary>
 <label class="field">Paste your saved cookbook<textarea id="cookbook-copy" class="textarea" rows="3"></textarea></label>
 ${action('Import pasted recipes','import-collection','data-paste="true"','btn-outline')}</details></details>
 ${action('Download cookbook','export','','btn-outline')}`;
}
export function settingsDirty(form){
 if(!form||form.saved)return false;
 return [...form.elements].some(el=>el.type==='file'?el.files.length:el.type==='checkbox'?el.checked!==el.defaultChecked:
  ['INPUT','TEXTAREA'].includes(el.tagName)&&el.value!==el.defaultValue);
}
function setupCover(form,book){
 const {cover,remove_cover:remove}=form.elements;
 const preview=form.querySelector('img');
 let url;
 async function render(){
  if(url)URL.revokeObjectURL(url);
  const file=cover.files[0];
  const source=file?(url=URL.createObjectURL(file)):await api.photo(book.cover_path).catch(()=>'');
  if(!form.isConnected||file!==cover.files[0])return;
  preview.hidden=!source||!!remove?.checked;
  if(source)preview.src=source;
 }
 preview.onerror=()=>{preview.hidden=true;};
 cover.onchange=()=>{
  const file=cover.files[0];
  if(remove&&file)remove.checked=false;
  render();
 };
 if(remove)remove.onchange=()=>{if(remove.checked)cover.value='';render();};
 form.dispose=()=>{if(url)URL.revokeObjectURL(url);};
 render();
}
const sections=['Cookbook details','Manage members','Invitations','Cookbook files'];
export function settingsPage({shell,book,people,action,notice,problem,refresh}){
 const panels=[
  `<form id="book-settings" data-book="${book.id}">${bookFields(book)}
    <img class="cover-preview" alt="Cookbook cover preview" hidden>
    <button type="submit" class="btn btn-primary">${icon('save')}Save cookbook</button></form>`,
  `<p>Choose who can access and contribute to this cookbook.</p><div class="access-list">${memberRows(people)}</div>
    <p class="hint">Contributors can add recipes. Viewers can browse recipes.</p>`,
  api.connected?`<label class="field">Invitation access<select class="select" id="invite-role">${levels('editor')}</select></label>
    ${button('invite','Create invitation link','invite','btn-primary')}<div id="invite-result"></div><div class="invite-list"></div>`
    :'<p>Sign in to the connected app to invite people.</p>',
  files(action)
 ];
 shell(`<div class="book-space settings">${heading(book,'Cookbook settings')}
  <div class="settings-layout">
  <div class="section-picker" role="group" aria-label="Cookbook settings sections">
  ${sections.map((name,i)=>`<button class="btn btn-outline" aria-pressed="${!i}" aria-controls="settings-${i}" data-panel="${i}">${name}</button>`).join('')}</div>
  <div>${panels.map((content,i)=>`<section id="settings-${i}" class="panel settings-panel" ${i?'hidden':''} aria-labelledby="section-${i}">
   <h2 id="section-${i}">${i===2?'Pull up a chair.':sections[i]}</h2>${content}</section>`).join('')}
  <aside class="delete-area"><p>Deleting this cookbook permanently removes its recipes for everyone.</p>${button('delete','Delete this cookbook','trash','btn-outline danger')}</aside>
  </div></div></div>`);
 const root=document.querySelector('.settings');
 const form=root.querySelector('#book-settings');
 form.route=location.hash;
 setupCover(form,book);
 const list=root.querySelector('.access-list'),links=root.querySelector('.invite-list'),result=root.querySelector('#invite-result');
 portraits(list,people);
 const active=()=>root.isConnected&&location.hash===form.route;
 let invites=[],busy=false;
 function showMembers(){
  list.innerHTML=memberRows(people);
  enhanceSelects(list);portraits(list,people);
 }
 async function loadInvites(){
  if(!links)return;
  result.replaceChildren();
  links.innerHTML='<p role="status">Opening invitations…</p>';
  root.querySelector('[data-setting=invite]').disabled=true;
  try{
   const rows=await api.select('invites',{cookbook_id:book.id});
   if(!active())return;
   invites=rows;
   links.innerHTML=invitationRows(invites);
   root.querySelector('[data-setting=invite]').disabled=false;
  }catch{links.innerHTML=`<p role="alert">We couldn’t open your invitations.</p>${button('retry','Try again','reconnect')}`;}
 }
 async function run(control,task){
  if(busy||!active())return;
  busy=true;
  control.setAttribute('aria-busy','true');
  try{await task();}
  catch{if(active()){problem('We couldn’t save that change. Check your access and try again.');refresh();}}
  finally{busy=false;control.removeAttribute('aria-busy');}
 }
 root.onchange=ev=>{
  const select=ev.target.closest('.member-role select');
  if(!select)return;
  const person=people[select.closest('article').dataset.index],role=select.value;
  select.value=person.role;
  run(select,async()=>{
   const effect=role==='viewer'?'Viewers can read recipes but can’t add or edit them.':'Contributors can add recipes and manage their own contributions.';
   if(!await confirmChange('Change access for '+person.name+'?',`In “${book.name}”, change ${person.name} from ${roleName(person.role)} to ${roleName(role)}? ${effect}`,'Change access','Keep current access',false)||!active())return;
   await api.setRole(book.id,person.id,role,person.role);
   if(!active())return;
   person.role=role;select.value=role;notice('Role updated.');
  });
 };
 function reveal(invite){
  const link=location.href.split('#')[0]+'#invite/'+invite.token;
  result.innerHTML=`<label class="field">Share this invitation<input class="input" readonly value="${e(link)}"></label>`;
  return link;
 }
 root.onclick=ev=>{
  const control=ev.target.closest('button');
  if(!control||busy)return;
  if(control.dataset.panel){
   const index=Number(control.dataset.panel);
   root.querySelectorAll('[data-panel]').forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
   root.querySelectorAll('.settings-panel').forEach((p,i)=>p.hidden=i!==index);
   if(index===1)refresh();
   if(index===2)run(control,loadInvites);
   return;
  }
  const task=control.dataset.setting;
  if(!task)return;
  run(control,async()=>{
   const index=control.closest('[data-index]')?.dataset.index;
   if(task==='retry')return loadInvites();
   if(task==='remove'){
    const person=people[index];
    if(!await confirmChange(`Remove ${person.name} from ${book.name}?`,'They will no longer be able to access this cookbook. Recipes they have already shared will remain.','Remove member','Keep member')||!active())return;
    await api.removeExact('members',{cookbook_id:book.id,user_id:person.id,role:person.role});
    if(active()){
     people.splice(index,1);showMembers();notice('Member removed.');
     root.querySelector('[data-panel="1"]').focus();
    }
   }else if(task==='invite'){
    const inv=await api.put('invites',{cookbook_id:book.id,role:root.querySelector('#invite-role').value});
    if(!active())return;
    invites.push(inv);links.innerHTML=invitationRows(invites);reveal(inv);notice('Invitation created.');
   }else if(task==='copy'){
    const link=reveal(invites[index]);
    try{await navigator.clipboard.writeText(link);notice('Invitation link copied.');}
    catch{result.querySelector('input').select();notice('Select and copy your invitation link.','info');}
   }else if(task==='revoke'){
    const inv=invites[index];
    if(!await confirmChange('Revoke invitation '+(Number(index)+1)+'?',`This ${roleName(inv.role)} link for “${book.name}” will no longer work. Existing members will keep their access.`,'Revoke invitation','Keep invitation')||!active())return;
    await api.removeExact('invites',{cookbook_id:book.id,id:inv.id});
    if(!active())return;
    inv.revoked=true;result.replaceChildren();links.innerHTML=invitationRows(invites);
    root.querySelector('#invite-role').focus();notice('Invitation revoked.');
   }else if(task==='delete'){
    const n=await api.deleteCount(book.id);
    if(!active()||!await confirmChange('Delete “'+book.name+'”?',`All ${count(n,'recipe')} and the grocery list will be permanently deleted. Other members will lose access. This can’t be undone.`,'Delete this cookbook','Keep cookbook')||!active())return;
    await api.deleteCookbook(book,n);
    if(active()){form.saved=true;notice('Cookbook deleted.');location.hash='#book';}
   }
  });
 };
 // Refresh the roster without replacing unsaved cookbook details or the cover.
 return next=>{
  if(!active()||busy)return false;
  if(next.some((p,i)=>p.id!==people[i]?.id||p.role!==people[i]?.role)||next.length!==people.length){
   const restore=list.contains(document.activeElement);
   people.splice(0,people.length,...next);
   showMembers();
   if(restore)root.querySelector('[data-panel="1"]').focus();
   notice('The member list has changed.','info');
  }
  return true;
 };
}
