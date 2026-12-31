import * as api from './data.js';
import {escapeHTML as e,ingredientDisplay} from './domain.js';
import {aisles,aisleFor} from './grocery.js';
import {icon,enhanceSelects} from './icons.js';

const aisleOf=r=>aisles.includes(r.aisle)?r.aisle:aisleFor(r.ingredient?.ingredient||r.text);

function newRow(id,editable){
 const row=document.createElement('div');
 row.className='grocery-row';
 row.innerHTML=`<label class="grocery-item"><input class="checkbox" type="checkbox" data-grocery="${e(id)}" ${editable?'':'disabled'}><span></span></label>
 ${editable?`<label class="aisle-picker"><span class="sr-only"></span><select class="select" data-aisle="${e(id)}">${aisles.map(a=>`<option>${e(a)}</option>`).join('')}</select></label>
 <button class="btn btn-ghost" data-action="delete-grocery" data-id="${e(id)}">${icon('trash')}</button>`:''}`;
 enhanceSelects(row);
 return row;
}

// Retain each row, picker and input across changes from other shoppers.
export function groceryList({book,editable,prefs,field,action,shell,notice,problem,saving}){
 shell(`<h1>Groceries</h1><p>${e(book.name)}</p><p id="grocery-count" role="status">Opening the list…</p>
 <p class="hint">Matching ingredients merge across recipes. Different preparation notes and incompatible measures stay separate.</p>
 <div class="grocery-list">${aisles.map(a=>`<section class="grocery-aisle" hidden><h2>${e(a)}</h2></section>`).join('')}
 <p hidden>${editable?'Add ingredients from a recipe or start your list below.':'No items yet. Your cookbook members can add ingredients from a recipe.'}</p></div>
 ${editable?`<form id="grocery-form" class="add-item">${field('Add an item','text','','text','required maxlength="500" placeholder="250 g butter"')}<button class="btn btn-primary">${icon('plus')}Add</button></form>
 <div class="form-actions">${action('Combine duplicates','combine-groceries','','btn-outline')}${action('Clear purchased items','clear-groceries','','btn-outline')}</div>`:''}`,'groceries');
 const list=document.querySelector('.grocery-list'),count=document.querySelector('#grocery-count');
 const groups=new Map([...list.querySelectorAll('section')].map((section,i)=>[aisles[i],section]));
 const nodes=new Map();
 let sequence=0,writes=0,stopped=false,timer,channel,connected=false;
 const active=()=>!stopped&&list.isConnected;
 function render(rows){
  const ids=new Set(rows.map(r=>r.id));
  const focus=document.activeElement;
  const anchor=scrollY>0&&[...list.querySelectorAll('.grocery-row')].find(el=>ids.has(el.querySelector('input').dataset.grocery)&&el.getBoundingClientRect().bottom>0);
  const top=anchor&&anchor.getBoundingClientRect().top;
  for(const [id,node] of nodes)if(!ids.has(id)){node.remove();nodes.delete(id);}
  const positions=new Map();
  for(const item of rows.sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id))){
   const aisle=aisleOf(item),group=groups.get(aisle);
   const node=nodes.get(item.id)||newRow(item.id,editable);
   nodes.set(item.id,node);
   const label=ingredientDisplay(item.ingredient||item.text,1,prefs);
   const text=node.querySelector('.grocery-item span');
   if(text.textContent!==label){
    text.textContent=label;
    if(editable){
     node.querySelector('.sr-only').textContent='Aisle for '+(item.ingredient?.ingredient||item.text);
     node.querySelector('button').setAttribute('aria-label','Remove '+item.text);
    }
   }
   const box=node.querySelector('input'),picker=node.querySelector('select');
   if(box.checked!==item.checked)box.checked=item.checked;
   if(picker&&picker.value!==aisle)picker.value=aisle;
   const after=positions.get(aisle)||group.firstElementChild;
   if(after.nextElementSibling!==node)after.after(node);
   positions.set(aisle,node);
  }
  for(const [aisle,section] of groups)if(section.hidden===positions.has(aisle))section.hidden=!section.hidden;
  list.lastElementChild.hidden=!!rows.length;
  const next=rows.filter(x=>x.checked).length+' of '+rows.length+' in the bag';
  if(count.textContent!==next)count.textContent=next;
  if(focus?.isConnected&&document.activeElement!==focus)focus.focus({preventScroll:true});
  if(anchor)window.scrollBy(0,anchor.getBoundingClientRect().top-top);
 }
 async function refresh(){
  if(!active()||writes)return;
  const request=++sequence;
  try{
   const rows=await api.select('groceries',{cookbook_id:book.id});
   if(active()&&request===sequence)render(rows);
  }catch{
   if(!active()||request!==sequence)return;
   count.textContent='Waiting for your list. Check your connection.';
   clearTimeout(timer);timer=setTimeout(refresh,10000);
  }
 }
 function schedule(){
  clearTimeout(timer);
  if(!document.hidden&&active())timer=setTimeout(refresh,100);
 }
 // Signals carry no food or account information. Re-read through the normal
 // access rules, including after reconnecting and after a burst of changes.
 if(api.client){
  const filter={schema:'public',table:'grocery_updates',filter:'cookbook_id=eq.'+book.id};
  // Wait for database changes to be flowing before the catch-up read.
  // A socket join alone can precede replication on a cold connection.
  channel=api.client.channel('groceries-'+crypto.randomUUID(),{
   config:{postgres_changes_options:{wait:true}}
  })
   .on('postgres_changes',{...filter,event:'INSERT'},schedule)
   .on('postgres_changes',{...filter,event:'UPDATE'},schedule)
   .subscribe(status=>{connected=status==='SUBSCRIBED';if(connected)schedule();});
 }
 const fallback=api.client&&setInterval(()=>{if(!connected)schedule();},30000);
 document.addEventListener('visibilitychange',schedule);
 window.addEventListener('online',schedule);
 window.addEventListener('focus',schedule);
 async function change(task,message){
  writes++;sequence++;
  try{
   await saving(task);
   if(active())notice(message);
  }finally{
   writes--;
   if(!writes)await refresh();
  }
 }
 list.onchange=async event=>{
  const input=event.target;
  const patch=input.dataset.aisle?{id:input.dataset.aisle,aisle:input.value}:{id:input.dataset.grocery,checked:input.checked};
  const previous=input.dataset.aisle?input.closest('section').querySelector('h2').textContent:!input.checked;
  input.disabled=true;
  try{await change(()=>api.put('groceries',patch,true),input.dataset.aisle?'Aisle updated.':'Grocery list updated.');}
  catch{
   if(input.dataset.aisle)input.value=previous;else input.checked=previous;
   if(active())problem('We couldn’t update this item. Check your connection and try again.');
  }finally{input.disabled=false;}
 };
 return {
  ready:refresh(),
  add:async(form,value)=>{
   if(!value.trim())throw Error('Enter an item first.');
   await change(()=>api.addGroceries(book.id,[value.trim()]),'Item added.');
   if(form.elements.text.value===value)form.reset();
  },
  combine:()=>change(()=>api.addGroceries(book.id,[],true),'Matching items combined.'),
  remove:id=>change(()=>api.removeExact('groceries',{cookbook_id:book.id,id}),'Item removed.'),
  clear:()=>change(()=>api.remove('groceries',{cookbook_id:book.id,checked:true}),'Purchased items removed.'),
  dispose(){
   stopped=true;clearTimeout(timer);clearInterval(fallback);
   if(channel)api.client.removeChannel(channel);
   document.removeEventListener('visibilitychange',schedule);
   window.removeEventListener('online',schedule);
   window.removeEventListener('focus',schedule);
  }
 };
}
