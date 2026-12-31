import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import * as lucide from 'lucide';
import {decodeHTMLStrict} from 'entities';
import {JSDOM} from 'jsdom';
import {IDBFactory} from 'fake-indexeddb';
const root=new URL('../',import.meta.url);
async function app(indexedDB=new IDBFactory(),hash='#book'){
 const dom=new JSDOM('<div id="app"></div><div id="save-state"></div><div id="notice" hidden></div>',{url:'http://localhost:5173/'+hash,runScripts:'outside-only'});
 const w=dom.window;w.indexedDB=indexedDB;w.structuredClone=structuredClone;w.scrollTo=()=>{};w.confirm=()=>true;
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
 const context=dom.getInternalVMContext(),cache=new Map();
 async function load(name){if(cache.has(name))return cache.get(name);const pending=(async()=>{let m;
 if(name==='@supabase/supabase-js')m=new vm.SyntheticModule(['createClient'],function(){this.setExport('createClient',()=>{throw Error('Cloud client called in local review');});},{context});
 else if(name==='entities')m=new vm.SyntheticModule(['decodeHTMLStrict'],function(){this.setExport('decodeHTMLStrict',decodeHTMLStrict);},{context});
 else if(name==='lucide')m=new vm.SyntheticModule(Object.keys(lucide),function(){for(const [key,value] of Object.entries(lucide))this.setExport(key,value);},{context});
 else if(name.endsWith('.json')){const data=JSON.parse(await readFile(new URL('src/'+name.replace('./',''),root),'utf8'));m=new vm.SyntheticModule(['default'],function(){this.setExport('default',data);},{context});}
 else {let code=await readFile(new URL('src/'+name.replace('./',''),root),'utf8');code=code.replace("import './style.css';",'');m=new vm.SourceTextModule(code,{context,identifier:name,async importModuleDynamically(specifier){
  const dependency=await load(specifier);
  if(dependency.status==='unlinked')await dependency.link(load);
  await dependency.evaluate();
  return dependency;
 },initializeImportMeta(meta){meta.env={BASE_URL:'/',PROD:false};}});}
 return m;})();cache.set(name,pending);return pending;}
 const entry=await load('./main.js');await entry.link(load);await entry.evaluate();
 const wait=async predicate=>{for(let i=0;i<100;i++){if(predicate())return;await new Promise(r=>setTimeout(r,5));}throw Error('UI did not reach expected state: '+w.document.querySelector('#notice').textContent);};
 const q=s=>w.document.querySelector(s);await wait(()=>q('.cookbook-card'));
 async function route(hash,selector){w.location.hash=hash;await wait(()=>q(selector));}
 async function submit(id,values){const f=q(id);Object.entries(values).forEach(([k,v])=>f.elements[k].value=v);f.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));}
 return {w,dom,q,wait,route,submit,api:(await cache.get('./data.js')).namespace};
}
test('local recipe/profile/comment/grocery/cooking flows persist through reopening',async()=>{
 const factory=new IDBFactory(),a=await app(factory);
 try{
 await a.route(a.q('.cookbook-card').hash,'.recipe-card');
 assert.equal(a.w.document.querySelectorAll('.recipe-card').length,6);
 await a.route('#profile','.profile-hero');
 a.q('.profile-hero button').click();
 await a.submit('#profile-form',{name:'Erick',city:'Indaiatuba',country:'Brazil'});
 await a.wait(()=>a.q('#notice').textContent==='Your profile has been updated.');
 await a.submit('#preference-form',{measurements:'kitchen',temperature:'f'});
 await a.wait(()=>a.q('#notice').textContent==='Cooking preferences saved.');
 assert.equal((await a.api.select('profiles',{id:(await a.api.user()).id}))[0].temperature,'f');
 await a.route('#edit','#recipe-form');a.q('[value=Dinner]').checked=true;a.q('[data-part=ingredient]').value='flour';a.q('[data-part=amount]').value='120';a.q('[data-part=unit]').value='g';await a.submit('#recipe-form',{title:'Family test cake',steps:'Mix.\nBake at 180°C.',servings:'4',yield_unit:'servings',story:'A family memory',tags:'Baking'});
 await a.wait(()=>a.q('#comment-form'));assert.equal(a.q('h1').textContent,'Family test cake');
 assert.ok(a.q('[name=recipe-measurements][value=home]').checked);
 a.q('[name=recipe-measurements][value=metric]').click();
 a.q('[data-action=more]').click();assert.ok(a.q('#ingredient-list').textContent.includes('150 g flour'));
 a.q('[data-action=cook]').click();await a.wait(()=>a.q('#cook-dialog').open);a.q('[data-action=next]').click();await a.wait(()=>!a.q('[data-action=next]').disabled);assert.ok(a.q('#cook-text').textContent.includes('356 °F'));a.q('[data-action=next]').click();await a.wait(()=>!a.q('#cook-dialog').open);
 await a.submit('#comment-form',{body:'<script>alert(1)</script> Delicious!'});await a.wait(()=>a.q('.comment'));assert.equal(a.q('.comment script'),null);assert.ok(a.q('.comment time').getAttribute('datetime'));
 a.q('[data-action=add-groceries]').click();await a.wait(()=>a.q('.grocery-row'));assert.ok(a.q('.grocery-row').textContent.includes('1 1/4 cups'));
 const input=a.q('[data-grocery]');input.checked=true;input.dispatchEvent(new a.w.Event('change',{bubbles:true}));await a.wait(()=>!input.disabled);
 const recipe=(await a.api.select('recipes')).find(r=>r.title==='Family test cake');assert.equal(recipe.ingredients[0].ingredient,'flour');assert.equal(recipe.ingredients[0].amount,'120');
 const b=await app(factory);try{await b.route(b.q('.cookbook-card').hash,'.recipe-card');assert.equal(b.w.document.querySelectorAll('.recipe-card').length,7);assert.equal((await b.api.select('comments',{recipe_id:recipe.id})).length,1);assert.equal((await b.api.select('groceries')).filter(x=>x.checked).length,1);await b.api.put('recipes',{id:recipe.id,title:'Edited cake'},true,1);await assert.rejects(b.api.put('recipes',{id:recipe.id,title:'Stale cake'},true,1));}finally{b.dom.window.close();}
 }finally{a.dom.window.close();}
});
test('new cookbook is private to its creator in local review; delete removes child recipes',async()=>{
 const a=await app();try{a.q('[data-library=new-book]').click();assert.equal(a.q('#new-book').hidden,false);await a.submit('#new-book',{name:'Private recipes'});await a.wait(()=>a.q('.book-heading h1')?.textContent==='Private recipes');const b=(await a.api.select('cookbooks')).find(x=>x.name==='Private recipes');assert.equal((await a.api.people(b.id)).length,1);const uid=(await a.api.user()).id;const r=await a.api.put('recipes',{cookbook_id:b.id,author_id:uid,categories:['Dinner'],title:'Only here',ingredients:['1 egg'],steps:['Cook.'],servings:1,yield_unit:'servings',tags:[]});await a.api.put('comments',{recipe_id:r.id,author_id:uid,body:'Note'});await a.api.remove('cookbooks',{id:b.id});assert.equal((await a.api.select('recipes',{id:r.id})).length,0);assert.equal((await a.api.select('comments',{recipe_id:r.id})).length,0);}finally{a.dom.window.close();}
});
