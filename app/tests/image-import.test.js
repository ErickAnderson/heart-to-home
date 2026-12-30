import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../worker/image-import.js';
import {mapImageRecipe,imageReview,requestImage} from '../src/image-import.js';
import {validateImportFile,unreadable} from '../src/file-import.js';
import {normalizeIngredients,validateIngredients} from '../src/ingredients.js';

const catalog=['Breakfast','Desserts','Lunch'];
const sample=()=>({
 is_recipe:true,title:'Tea Cookies',source_text:'Tea Cookies\n1 1/2 c. flour\n1 egg yolk (beaten)\nMix together.\nBake at 375° for 5–8 minutes.\nYield 3 doz.',
 ingredients:[
  {name:'flour',amount:1.5,unit:'cup',amount_text:'1 1/2 c.',source_line:'1 1/2 c. flour',section:'Dough'},
  {name:'egg yolk',amount:1,unit:'whole',amount_text:'1',notes:'beaten',source_line:'1 egg yolk (beaten)'}
 ],
 steps:['Mix together.','Bake at 375° for 5–8 minutes.'],
 yield_type:'items',yield_amount:36,yield_text:'3 doz.',cook_time_text:'5–8 minutes',
 oven_temperature:375,oven_temperature_unit:null,author:null,uncertain_fields:['author','oven_temperature'],
 suggested_categories:['Desserts','Healthy'],tags:['Vegan']
});
const read=recipe=>mapImageRecipe({ok:true,recipe},catalog);
const image=new File([Uint8Array.from([255,216,255,1,2,3])],'test.jpg',{type:'image/jpeg'});
const origin='https://erickanderson.github.io';

test('the review keeps original amounts, notes, order, section, item yield, and uncertainty',()=>{
 const r=sample(),draft=read(r),review=imageReview(draft.import_text);
 assert.deepEqual(draft.steps,r.steps);
 assert.deepEqual(draft.ingredients,[{ingredient:'flour',amount:'1.5',unit:'cup',notes:'',section:'Dough'},
  {ingredient:'egg yolk',amount:'1',unit:'whole',notes:'beaten'}]);
 assert.deepEqual(draft.categories,['Desserts']);assert.deepEqual(draft.tags,[]);
 assert.deepEqual([draft.servings,draft.yield_unit,draft.prep_minutes,draft.cook_minutes,draft.minutes,draft.source_author],[36,'cookies',null,null,null,'']);
 assert.equal(review.text,r.source_text);
 assert.deepEqual(review.checks.map(c=>c.field),['cook_minutes','steps','source_author']);
 assert.equal(review.checks[0].original,'5–8 minutes');
 assert.match(review.checks[1].message,/confirm °C or °F/);
 assert.equal(review.partial,false);
});

test('suspicious claims and unsupported units remain unresolved and cannot publish as whole items',()=>{
 const r=sample();r.title=r.steps[1];r.author='Invented Name';r.yield_amount=3;
 r.ingredients[0].amount=15;r.ingredients[1].name='egg';
 r.ingredients.push({name:'cocoa',amount:2,amount_text:'2 oz',unit:null,source_line:'2 oz cocoa'});
 r.source_text+='\n2 oz cocoa';
 const draft=read(r),review=imageReview(draft.import_text);
 assert.equal(draft.title,'');assert.equal(draft.source_author,'');assert.equal(draft.servings,null);
 assert.equal(draft.ingredients[0].amount,'');
 assert.equal(draft.ingredients[1].ingredient,'cocoa');
 assert.equal(draft.ingredients[1].amount,'2');
 assert.equal(normalizeIngredients(draft.ingredients)[1].unit,'');
 assert.throws(()=>validateIngredients(draft.ingredients),/unit/);
 assert.ok(review.partial);assert.ok(review.checks.some(c=>c.original==='2 oz'));
});

test('partial photo results preserve available details, exact times and omitted values',()=>{
 const r=sample();
 Object.assign(r,{title:null,ingredients:[],yield_amount:null,yield_type:null,prep_time_text:'1 hour 10 minutes',
  total_time_text:'90 minutes',source_text:r.source_text+'\nPrep 1 hour 10 minutes\nTotal 90 minutes'});
 const draft=read(r);
 assert.deepEqual([draft.title,draft.prep_minutes,draft.minutes,draft.servings,draft.yield_unit],['',70,90,null,'']);
 assert.equal(imageReview(draft.import_text).partial,true);
 assert.throws(()=>read({...r,steps:[]}),/read enough/);
 assert.throws(()=>read({...r,is_recipe:false}),/read enough/);
 assert.throws(()=>validateImportFile({name:'photo.jpg',size:0,type:'image/jpeg'}),/read enough/);
});

test('a failed photo request never leaks technical details or retries without a user action',async t=>{
 const stub=t.mock.method(globalThis,'fetch',async()=>new Response('oops',{status:502}));
 await assert.rejects(requestImage(image,'','https://example.invalid',catalog),/sign in/);
 await assert.rejects(requestImage(new File(['x'],'x.pdf',{type:'application/pdf'}),'session','https://example.invalid',catalog));
 assert.equal(stub.mock.callCount(),0);
 const send=()=>requestImage(image,'session','https://example.invalid',catalog);
 await assert.rejects(send(),{message:unreadable,unreachable:true});
 assert.equal(stub.mock.callCount(),1);
 const [,options]=stub.mock.calls[0].arguments;
 assert.deepEqual(options.headers,{Authorization:'Bearer session'});
 assert.deepEqual([...options.body.keys()],['image']);
 assert.equal(options.body.get('image').name,'recipe.jpeg');
 stub.mock.mockImplementation(async()=>Response.json({ok:false,message:'JSON API error: 502'},{status:502}));
 await assert.rejects(send(),{message:unreadable});
 stub.mock.mockImplementation(async()=>Response.json({ok:false,message:'Choose a clearer photo.'},{status:422}));
 await assert.rejects(send(),{message:'Choose a clearer photo.'});
});

test('Worker rejects invalid sessions, unapproved testers and invalid files before any provider call',async t=>{
 const env={SUPABASE_URL:'https://project.supabase.co',SUPABASE_PUBLISHABLE_KEY:'public',GEMINI_API_KEY:'test',IMAGE_IMPORT_TESTERS:'tester'};
 const call=async(token,photo=image,source=origin,size=500)=>{
  const body=new FormData();body.append('image',photo);
  const headers={Origin:source,'Content-Length':String(size)};
  if(token)headers.Authorization='Bearer '+token;
  return worker.fetch(new Request('https://worker.invalid',{method:'POST',body,headers}),env);
 };
 let upstream=0;
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  if(String(url).startsWith(env.SUPABASE_URL)){
   assert.equal(String(url),env.SUPABASE_URL+'/auth/v1/user');
   assert.equal(init.headers.apikey,'public');
   if(init.headers.Authorization==='Bearer invalid')return new Response(null,{status:401});
   return Response.json({role:'authenticated',id:init.headers.Authorization.slice(7)});
  }
  assert.ok(!init.headers.Authorization);
  assert.ok(!init.body.includes('tester'));
  upstream++;
  const recipe=sample();
  recipe.steps.push('Invented extra step.');
  return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(recipe)}]}}]});
 });
 for(const token of ['', 'invalid']){
  const response=await call(token);
  assert.equal(response.status,401);assert.deepEqual(await response.json(),{ok:false,message:'Please sign in to import a recipe.'});
 }
 assert.equal((await call('stranger')).status,403);
 assert.equal((await call('tester',image,'https://example.invalid')).status,403);
 assert.equal((await call('tester',image,origin,12*1024*1024)).status,413);
 assert.equal((await call('tester',new File(['text'],'bad.jpg',{type:'image/jpeg'}))).status,400);
 assert.equal(upstream,0);
 const response=await call('tester');
 assert.equal(response.headers.get('Access-Control-Allow-Origin'),origin);
 assert.equal(response.headers.get('cache-control'),'no-store');
 const data=await response.json();
 assert.equal(data.partial,true);assert.deepEqual(data.recipe.steps,sample().steps);
 for(let i=0;i<3;i++)assert.equal((await call('tester')).status,200);
 assert.equal((await call('tester')).status,429);assert.equal(upstream,4);
});
