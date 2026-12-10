// Run with jsdom available to Node: node prototype/tests/recipe-flows.cjs
const {JSDOM}=require('jsdom');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const Measures=require('../measurements.js');
const source=fs.readFileSync(path.join(root,'measurements.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'app.js'),'utf8');
function page(file,query='',storage={}){
 const dom=new JSDOM(fs.readFileSync(path.join(root,file),'utf8'),{url:'https://prototype.test/'+file+query,runScripts:'outside-only'});
 const w=dom.window;Object.entries(storage).forEach(([k,v])=>w.localStorage.setItem(k,v));
 // Emulate native dialog open/close only; visual layout and focus trapping require browser QA.
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
 w.eval(source.replace("location.href='groceries.html'","window.groceryNavigationRequested=true"));return dom;
}
for(const [variant,base] of [['',4],['pancakes',4],['toast',4],['christmas',24],['poutine',4],['brigadeiro',20]]){
 const dom=page('recipe.html',variant?'?recipe='+variant:''),w=dom.window,d=w.document,q=s=>d.querySelector(s);
 assert.equal(q('#servings').textContent,String(base));assert.equal(q('.servings').hidden,false);
 const original=q('#ingredients .ingredient > span').textContent;
 q('[data-serving="1"]').click();assert.equal(q('#servings').textContent,String(base+1));assert.notEqual(q('#ingredients .ingredient > span').textContent,original);
 q('[data-serving="-1"]').click();assert.equal(q('#ingredients .ingredient > span').textContent,original);
 if(variant==='christmas'){
  for(let i=0;i<24;i++)q('[data-serving="1"]').click();
  assert.ok(q('#ingredients').textContent.includes('20–30 ml water'));
 }
 const metric=q('#ingredients .ingredient > span').textContent;
 q('#measurement-system').value='us';q('#measurement-system').dispatchEvent(new w.Event('change'));
 if(variant!=='toast')assert.notEqual(q('#ingredients .ingredient > span').textContent,metric);
 q('#start-cooking').click();assert.equal(q('#cooking-mode').open,true);
 assert.equal(q('#cooking-previous').disabled,true);
 assert.equal(q('#cooking-ingredients li').textContent,q('#ingredients .ingredient > span').textContent);
 assert.equal(q('#cooking-yield').textContent,q('.recipe-facts span:nth-child(2)').textContent);
 q('#cooking-next').click();assert.ok(q('#cooking-progress').textContent.startsWith('Step 2'));
 q('#cooking-previous').click();assert.ok(q('#cooking-progress').textContent.startsWith('Step 1'));
 const count=d.querySelectorAll('#steps > li').length;
 for(let i=1;i<count;i++)q('#cooking-next').click();
 assert.equal(q('#cooking-next').textContent,'Finish cooking');q('#cooking-next').click();assert.equal(q('#cooking-mode').open,false);
 q('#measurement-system').value='metric';q('#measurement-system').dispatchEvent(new w.Event('change'));assert.equal(q('#ingredients .ingredient > span').textContent,metric);
 // Capture the real click handler's snapshot without asking jsdom to navigate.
 w.eval("const addHandlerTarget=document.querySelector('#add-groceries');");
 q('#add-groceries').click();
 assert.equal(w.groceryNavigationRequested,true);
 const snapshot=w.localStorage.getItem('hth-grocery-recipe');assert.ok(snapshot);
 const groceries=page('groceries.html','',{'hth-grocery-recipe':snapshot,'hth-measurement-system':'"us"'});
 const saved=JSON.parse(snapshot);assert.equal(groceries.window.document.querySelector('.source-recipe small').textContent,variant?saved.yield:saved.servings+' servings');
 assert.equal(groceries.window.document.querySelector('#grocery-items strong').textContent,Measures.convert(saved.items[0],'us'));
 groceries.window.close();dom.window.close();console.log('PASS',variant||'pasta');
}
for(const name of ['index.html','add.html','people.html','credits.html']){const dom=page(name);dom.window.close();}
console.log('All six recipe flows and other page initialization passed.');
