import {photoContract,checkConsentAndRecovery} from './photo-contract.js';
import {sites} from '../tests/recipe-sites.js';
import {test,expect} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {normalizeIngredients,quantity} from '../src/ingredients.js';
const root=path.resolve('../_internal_notes/import-e2e/fixtures'),report=path.resolve('../_internal_notes/import-e2e/scenarios.jsonl');
const sources=JSON.parse(fs.readFileSync('e2e-import/sources.json','utf8')),samples=JSON.parse(fs.readFileSync('src/sample-recipes.json','utf8'));
const status=JSON.parse(execFileSync('supabase',['status','--output-format','json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
if(status.API_URL!=='http://127.0.0.1:54421')throw Error('These tests must use the dedicated local Heart to Home backend.');
const makeClient=()=>createClient(status.API_URL,status.PUBLISHABLE_KEY||status.ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const ok=async promise=>{const {data,error}=await promise;expect(error?.message).toBeUndefined();return data;};
const password='Local-import-'+randomUUID()+'-Aa9!';let author,observer,authorUser,observerUser;
test.beforeAll(async()=>{
 author=makeClient();observer=makeClient();
 authorUser=(await ok(author.auth.signUp({email:'import-author-'+randomUUID()+'@example.com',password,options:{data:{name:'Import Author'}}}))).user;
 observerUser=(await ok(observer.auth.signUp({email:'import-reader-'+randomUUID()+'@example.com',password,options:{data:{name:'Import Reader'}}}))).user;
 fs.mkdirSync(path.dirname(report),{recursive:true});
});
test.afterAll(async()=>{
 await author?.auth.signOut();await observer?.auth.signOut();const ids=[authorUser?.id,observerUser?.id].filter(Boolean);if(ids.length)execFileSync('supabase',['db','query','--yes',`delete from auth.users where id in (${ids.map(id=>"'"+id+"'").join(',')})`],{stdio:['ignore','pipe','pipe']});
});
const manualCases=['christmas','poutine','brigadeiro'].map(id=>{const s=samples[id];return {id,title:s.name,rows:normalizeIngredients(s.ingredients),stepsText:s.steps,ingredients:s.ingredients.length,steps:s.steps.length,servings:id==='christmas'?24:id==='brigadeiro'?20:4,yield_unit:id==='christmas'?'cookies':id==='brigadeiro'?'pieces':'servings'};});
const clean=x=>String(x).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
function schemaSteps(items){return [items||[]].flat().flatMap(x=>typeof x==='string'?[clean(x)]:x.itemListElement?schemaSteps(x.itemListElement):x.text?[clean(x.text)]:[]);}
function payload(source){return JSON.parse(fs.readFileSync(path.join(root,source.id+'-schema.json'),'utf8'));}
async function login(page,book){await page.goto('/');await expect(page.locator('#auth-form,.welcome').first()).toBeVisible();if(await page.locator('#auth-form').count()){await page.getByLabel('Email',{exact:true}).fill(authorUser.email);await page.getByLabel('Password',{exact:true}).fill(password);await page.locator('#auth-form').getByRole('button',{name:'Sign in',exact:true}).click();}await page.locator('.cookbook-card').filter({hasText:book.name}).click();await expect(page.locator('.book-heading h1')).toHaveText(book.name);}
async function typeRecipe(page,c){await page.getByRole('link',{name:'Add recipe',exact:true}).click();await page.getByRole('checkbox',{name:'Dinner',exact:true}).check();await page.getByLabel('Recipe name',{exact:true}).fill(c.title);await page.locator('#recipe-form details.panel summary').first().click();await page.getByLabel('Yield',{exact:true}).fill(String(c.servings));await page.getByLabel('Yield type',{exact:true}).selectOption(c.yield_unit||'servings');for(let i=0;i<c.rows.length;i++){if(i)await page.getByRole('button',{name:'Add ingredient',exact:true}).click();const row=page.locator('.ingredient-editor-row').nth(i);for(const part of ['ingredient','amount','notes'])await row.locator(`[data-part=${part}]`).fill(c.rows[i][part]);await row.locator('[data-part=unit]').selectOption(c.rows[i].unit);}await page.getByLabel('Instructions',{exact:true}).fill(c.stepsText.join('\n'));await page.getByRole('button',{name:'Publish recipe',exact:true}).click();await expect(page.locator('h1')).toHaveText(c.title);}
async function verifyPublished(page,c,book){
 await expect(page.locator('h1')).toHaveText(c.title);await expect(page.locator('#ingredient-list li')).toHaveCount(c.ingredients);await expect(page.locator('#method li')).toHaveCount(c.steps);await page.reload();await expect(page.locator('h1')).toHaveText(c.title);
 const row=await ok(author.from('recipes').select().eq('cookbook_id',book.id).eq('title',c.title).single());expect(row.status).toBe('published');expect(row.author_id).toBe(authorUser.id);expect(row.servings).toBe(c.servings);if(c.yield_unit)expect(row.yield_unit).toBe(c.yield_unit);
 expect((await ok(observer.from('recipes').select().eq('id',row.id)))).toHaveLength(1);expect(row.ingredients).toHaveLength(c.ingredients);expect(row.steps).toHaveLength(c.steps);for(const item of row.ingredients){expect(item.ingredient.trim()).not.toBe('');expect(item.ingredient).not.toMatch(/nutrition|calories|% daily|sodium|food and nutrition service/i);}
 if(c.check){const item=row.ingredients.find(x=>x.ingredient.toLowerCase().includes(c.check.ingredient));expect(item,'Key ingredient must survive extraction').toBeTruthy();expect(quantity(item.amount)).toBeCloseTo(quantity(c.check.amount),2);expect(item.unit).toBe(c.check.unit);}
 if(c.reviewRows&&row.import_text?.startsWith('[Image review required]'))for(const [ingredient,amount,unit] of c.reviewRows){const item=row.ingredients.find(r=>r.ingredient.toLowerCase().includes(ingredient.toLowerCase()));expect(item).toBeTruthy();expect(quantity(item.amount)).toBeCloseTo(quantity(amount),4);expect(item.unit).toBe(unit);}
 if(c.reviewSteps&&row.import_text?.startsWith('[Image review required]'))for(const [index,value] of Object.entries(c.reviewSteps))expect(row.steps[Number(index)]).toBe(value);
 if(c.id==='recipetineats')expect(row.ingredients[0].ingredient).not.toMatch(/[()]/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 return row;
}
async function reviewAndPublish(page,c,book,testInfo,method){
 await expect(page.getByRole('heading',{name:'Review your recipe'})).toBeVisible({timeout:90000});
 const draft=await ok(author.from('recipes').select().eq('cookbook_id',book.id).eq('status','draft').single());
 fs.writeFileSync(testInfo.outputPath(method+'-'+c.id+'-extracted.json'),JSON.stringify(draft,null,2));
 await expect(page.getByLabel('Recipe name',{exact:true})).toHaveValue(new RegExp(c.title.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i'));
 expect(draft.ingredients).toHaveLength(c.ingredients);expect(draft.steps).toHaveLength(c.steps);const missingYield=!!c.ambiguousYield&&['link','paste-json'].includes(method);
 expect(draft.servings).toBe(missingYield?null:c.servings);expect(await ok(observer.from('recipes').select().eq('id',draft.id))).toHaveLength(0);
 await page.reload();await expect(page.getByRole('heading',{name:'Review your recipe'})).toBeVisible();
 if(missingYield)await page.getByLabel('Yield',{exact:true}).fill(String(c.servings));
 if(['png','jpg','scanned-pdf'].includes(method)){
  const confirmation=page.getByLabel('I checked the ingredients, amounts, steps and suggested categories against the original.',{exact:true});await expect(confirmation).not.toBeChecked();await page.getByRole('button',{name:'Publish recipe',exact:true}).click();await expect(page.getByRole('heading',{name:'Review your recipe'})).toBeVisible();
  const corrections=[];
  for(const [ingredient,amount,unit,correctedName] of c.reviewRows){const index=draft.ingredients.findIndex(r=>r.ingredient.toLowerCase().includes(ingredient.toLowerCase()));expect(index,'OCR must identify '+ingredient).toBeGreaterThanOrEqual(0);const row=page.locator('.ingredient-editor-row').nth(index),before=draft.ingredients[index];if(before.amount!==amount||before.unit!==unit)corrections.push({ingredient,before:{amount:before.amount,unit:before.unit},after:{amount,unit}});await row.locator('[data-part=amount]').fill(amount);await row.locator('[data-part=unit]').selectOption(unit);if(correctedName)await row.locator('[data-part=ingredient]').fill(correctedName);}
  if(c.reviewSteps){const steps=[...draft.steps];for(const [index,value] of Object.entries(c.reviewSteps)){if(steps[Number(index)]!==value)corrections.push({field:'step',step:Number(index)+1,before:steps[Number(index)],after:value});steps[Number(index)]=value;}await page.getByLabel('Instructions',{exact:true}).fill(steps.join('\n'));}
  fs.writeFileSync(testInfo.outputPath(method+'-'+c.id+'-review-corrections.json'),JSON.stringify(corrections,null,2));await confirmation.check();
 }
 if(!await page.locator('[name=categories]:checked').count())await page.getByLabel('Dinner',{exact:true}).check();
 await page.getByRole('button',{name:'Publish recipe',exact:true}).click();await verifyPublished(page,c,book);
}
for(const method of ['manual','link','paste-text','paste-json','pdf','png','jpg','scanned-pdf','copy','cookbook-json'])test('three '+method+' recipes reach a persistent published recipe',async({page},testInfo)=>{
 const cases=['manual','copy','cookbook-json'].includes(method)?manualCases:['pdf','png','jpg','scanned-pdf'].includes(method)?sources.documents:sources.links;
 for(const original of cases.filter(c=>!process.env.IMPORT_CASE||c.id===process.env.IMPORT_CASE)){
  const c=['png','jpg','scanned-pdf'].includes(method)&&original.ocrCheck?{...original,check:original.ocrCheck}:original;
  const book=await ok(author.from('cookbooks').insert({name:(method==='cookbook-json'?'Saved recipes':method)+' '+c.id,owner_id:authorUser.id}).select().single());const invite=await ok(author.from('invites').insert({cookbook_id:book.id,role:'viewer'}).select().single());await ok(observer.rpc('accept_invite',{invite_token:invite.token}));
  const started=Date.now();try{
   await login(page,book);
   if(['manual','copy','cookbook-json'].includes(method)){
    await typeRecipe(page,c);await verifyPublished(page,c,book);
    if(method==='copy'){await page.getByRole('button',{name:'Copy recipe',exact:true}).click();await verifyPublished(page,{...c,title:c.title+' (copy)'},book);}
    if(method==='cookbook-json'){
     await page.goto('/#book/'+book.id);await page.getByLabel('Cookbook options').click();const promise=page.waitForEvent('download');await page.getByRole('button',{name:'Download cookbook recipes',exact:true}).click();const download=await promise;const exported=fs.readFileSync(await download.path(),'utf8');
     const original=(await ok(author.from('recipes').select().eq('cookbook_id',book.id)))[0];await ok(author.from('recipes').delete().eq('id',original.id));
     await page.goto('/#book/'+book.id+'/settings');await page.getByRole('button',{name:'Cookbook files'}).click();
     await page.getByText('Import saved recipes',{exact:true}).click();
     const file=page.getByLabel('Cookbook file',{exact:true});
     const button=page.getByRole('button',{name:'Import recipes',exact:true});
     if(c.id==='christmas'){
      await file.setInputFiles({name:'broken.cookbook',mimeType:'application/octet-stream',buffer:Buffer.from('{')});
      await button.click();
      await expect(page.locator('#problem')).toContainText('We couldn’t read this copy.');
      await page.getByRole('button',{name:'Dismiss message'}).click();
      await expect(page.locator('body')).not.toContainText(/json/i);
     }
     if(c.id==='poutine'){
      await page.getByText('Paste a saved copy instead').click();
      await page.getByLabel('Paste your saved cookbook').fill(exported);
      page.once('dialog',d=>d.accept());
      await page.getByRole('button',{name:'Import pasted recipes',exact:true}).click();
     }else{
      const legacy=c.id==='brigadeiro';
      await file.setInputFiles({name:legacy?'heart-to-home-recipes.json':download.suggestedFilename(),
       mimeType:legacy?'application/json':'application/octet-stream',buffer:Buffer.from(exported)});
      page.once('dialog',d=>d.accept());
      await button.click();
     }
     await expect(page.locator('.draft-card')).toHaveCount(1);expect(await ok(observer.from('recipes').select().eq('cookbook_id',book.id))).toHaveLength(0);await page.getByRole('link',{name:'Review recipe',exact:true}).click();await reviewAndPublish(page,c,book,testInfo,method);
    }
   }else{
    await page.getByRole('link',{name:'Add recipe',exact:true}).click();
    if(method==='link'){await page.getByRole('radio',{name:/Import a recipe/}).check();await page.locator('#website-recipe summary').click();await page.locator('#import-url').fill(c.url);await page.getByRole('button',{name:'Import recipe',exact:true}).click();}
    else if(method.startsWith('paste')){await page.getByRole('radio',{name:/Import a recipe/}).check();await page.locator('#paste-recipe summary').click();const r=payload(c),text=method==='paste-json'?JSON.stringify(r):[r.name,'Serves: '+c.servings,'Ingredients',...r.recipeIngredient.map(clean),'Directions',...schemaSteps(r.recipeInstructions).map((x,i)=>(i+1)+'. '+x)].join('\n');await page.locator('#import-text').fill(text);await page.getByRole('button',{name:'Import recipe',exact:true}).click();}
    else{const file=c.id+(method==='scanned-pdf'?'-scan.pdf':'.'+method);await page.getByRole('radio',{name:/Import a recipe/}).check();await page.locator('#file-recipe summary').click();await page.locator('#recipe-import-file').setInputFiles(method==='jpg'&&c.id==='alberta'?{name:c.id+'.jpeg',mimeType:'image/jpeg',buffer:fs.readFileSync(path.join(root,file))}:path.join(root,file));await page.getByRole('button',{name:'Import recipe',exact:true}).click();}
    await reviewAndPublish(page,c,book,testInfo,method);
    if(method==='link')await expect(page.getByRole('link',{name:/Source:/})).toHaveAttribute('href',c.url);
   }
   fs.appendFileSync(report,JSON.stringify({method,case:c.id,status:'passed',ms:Date.now()-started})+'\n');
  }catch(error){fs.appendFileSync(report,JSON.stringify({method,case:c.id,status:'failed',error:error.message,ms:Date.now()-started})+'\n');throw error;}
  finally{await ok(author.from('cookbooks').delete().eq('id',book.id));}
 }
});
for(const group of ['unsupported','oversized','corrupt','unsafe-links','partial-text'])test('three '+group+' imports fail safely or recover through private review',async({page})=>{
 const book=await ok(author.from('cookbooks').insert({name:'Invalid '+group,owner_id:authorUser.id}).select().single());
 try{
  await login(page,book);
  for(let i=0;i<3;i++){
   await page.getByRole('link',{name:'Add recipe',exact:true}).click();
   if(group==='unsafe-links'){
    const url=['http://127.0.0.1:54421/','https://example.com/recipe','https://169.254.169.254/latest/meta-data/'][i];await page.getByRole('radio',{name:/Import a recipe/}).check();await page.locator('#website-recipe summary').click();await page.locator('#import-url').fill(url);await page.getByRole('button',{name:'Import recipe',exact:true}).click();await expect(page.locator('#import-status')).toContainText('We couldn’t automatically import');
   }else if(group==='partial-text'){
    const input=['Partial ingredients\nIngredients\n1 cup water','Partial method\nDirections\n1. Mix.','Partial title'][i];await page.getByRole('radio',{name:/Import a recipe/}).check();await page.locator('#paste-recipe summary').click();await page.locator('#import-text').fill(input);await page.getByRole('button',{name:'Import recipe',exact:true}).click();await expect(page.getByRole('heading',{name:'Review your recipe'})).toBeVisible();await expect(page.locator('#form-status')).toContainText('could not be identified');
    await page.getByRole('button',{name:'Publish recipe',exact:true}).click();await expect(page.getByRole('heading',{name:'Review your recipe'})).toBeVisible();
    await page.getByRole('checkbox',{name:'Dinner',exact:true}).check();
    await page.getByLabel('Yield',{exact:true}).fill('1');const row=page.locator('.ingredient-editor-row').first();await row.locator('[data-part=ingredient]').fill('water');await row.locator('[data-part=amount]').fill('1');await row.locator('[data-part=unit]').selectOption('cup');await page.getByLabel('Instructions',{exact:true}).fill('Mix carefully.');await page.getByRole('button',{name:'Publish recipe',exact:true}).click();await expect(page.locator('#ingredient-list')).toContainText('water');
   }else{
    const ext=group==='unsupported'?['txt','gif','bmp'][i]:['pdf','png','jpg'][i],mime={txt:'text/plain',gif:'image/gif',bmp:'image/bmp',pdf:'application/pdf',png:'image/png',jpg:'image/jpeg'}[ext];const buffer=group==='oversized'?Buffer.alloc(10*1024*1024+1,1):Buffer.from('This is not a readable recipe file');
    await page.getByRole('radio',{name:/Import a recipe/}).check();await page.locator('#file-recipe summary').click();await page.locator('#recipe-import-file').setInputFiles({name:'invalid.'+ext,mimeType:mime,buffer});await page.getByRole('button',{name:'Import recipe',exact:true}).click();await expect(page.locator('#import-status')).toContainText(group==='unsupported'?'Choose a PDF':group==='oversized'?'smaller than 10 MB':/couldn’t read enough/i);
   }
   if(group!=='partial-text'){
    expect(await ok(author.from('recipes').select().eq('cookbook_id',book.id))).toHaveLength(0);
    await page.getByRole('radio',{name:/Enter a recipe/}).check();
    await page.getByRole('button',{name:'Discard changes'}).click();
    await page.getByRole('dialog').getByRole('button',{name:'Discard changes'}).click();
    await expect(page.locator('.book-heading')).toBeVisible();
   }
   fs.appendFileSync(report,JSON.stringify({method:group,case:String(i+1),status:'passed',expectedRejection:group!=='partial-text'})+'\n');
  }
 }finally{await ok(author.from('cookbooks').delete().eq('id',book.id));}
});

test('public recipe links from multiple publishers open attributable private drafts',async({page})=>{
 const book=await ok(author.from('cookbooks').insert({name:'Website tests',owner_id:authorUser.id}).select().single());
 const invite=await ok(author.from('invites').insert({cookbook_id:book.id,role:'viewer'}).select().single());
 await ok(observer.rpc('accept_invite',{invite_token:invite.token}));
 try{
  await login(page,book);
  const localSites=[...sites,['https://www.simplyrecipes.com/recipes/banana_bread/',/banana bread/i]];
  for(const [url,title] of localSites){
   await page.getByRole('link',{name:'Add recipe',exact:true}).click();
   await page.getByRole('radio',{name:/Import a recipe/}).check();await page.locator('#website-recipe summary').click();await page.locator('#import-url').fill(url);
   await page.getByRole('button',{name:'Import recipe'}).click();
   await expect(page.locator('h1'),url).toHaveText('Review your recipe',{timeout:25000});
   await expect(page.getByLabel('Recipe name',{exact:true})).toHaveValue(title);
   const row=await ok(author.from('recipes').select().eq('cookbook_id',book.id).eq('source_url',url).single());
   expect(row.status).toBe('draft');
   expect(row.source_name).toBeTruthy();
   expect(row.source_author).toBeTruthy();
   expect(row.photo_path).toBeNull();
   expect(row.ingredients.length).toBeGreaterThan(0);
   expect(row.steps.length).toBeGreaterThan(0);
   expect(row.tags.length).toBeGreaterThan(0);
   expect(await ok(observer.from('recipes').select().eq('id',row.id))).toHaveLength(0);
   console.log(row.source_name,row.ingredients.length,row.steps.length);
  }
 }finally{await ok(author.from('cookbooks').delete().eq('id',book.id));}
});

const mockReading=process.env.VITE_IMAGE_IMPORT_ORIGIN==='http://127.0.0.1:5175';
test((mockReading?'Simulated Worker • ':'Local reader • ')+'headingless family photo keeps the recipe private through correction and publication',async({page},info)=>{
 const contract=mockReading?await photoContract(page,author,authorUser.id):null;
 const file=path.resolve('../_internal_notes/feedback-30/example recipe - sugar cookies.jpeg');
 test.skip(!fs.existsSync(file),'Private regression photo is only available locally.');
 const book=await ok(author.from('cookbooks').insert({name:'Photo review',owner_id:authorUser.id}).select().single());
 const invite=await ok(author.from('invites').insert({cookbook_id:book.id,role:'viewer'}).select().single());
 await ok(observer.rpc('accept_invite',{invite_token:invite.token}));
 let original;
 try{
  await login(page,book);
  await page.getByRole('link',{name:'Add recipe',exact:true}).click();
  await page.getByRole('radio',{name:/Import a recipe/}).check();await page.locator('#file-recipe summary').click();
  await page.locator('#recipe-import-file').setInputFiles(file);
  await expect(page.locator('.scan-preview')).toBeVisible();
  await page.getByRole('button',{name:'Crop & rotate'}).click();
  await expect(page.getByRole('button',{name:'Use this crop'})).toBeEnabled();
  await page.getByRole('button',{name:'Close dialog'}).click();
  if(contract)await checkConsentAndRecovery(page,contract);
  await page.getByRole('button',{name:'Import recipe'}).click();
  await expect(page.locator('.review-original')).toBeVisible({timeout:45000});
  const r=await ok(author.from('recipes').select().eq('cookbook_id',book.id).single());
  fs.writeFileSync(info.outputPath('review-fields.json'),JSON.stringify({
   title:r.title,categories:r.categories,servings:r.servings,unit:r.yield_unit,author:r.source_author,
   prep:r.prep_minutes,cook:r.cook_minutes,total:r.minutes,ingredients:r.ingredients,steps:r.steps,
   guidance:await page.locator('.photo-check,.review-guidance').allTextContents(),status:r.status
  },null,2));
  expect([r.status,r.title,r.categories,r.servings,r.yield_unit,r.source_author,r.prep_minutes,r.minutes,r.cook_minutes])
   .toEqual(['draft','Sugar Cookies',['Desserts'],36,'cookies','',null,null,null]);
  expect(r.ingredients.map(i=>[i.ingredient.toLowerCase(),quantity(i.amount),i.unit,i.notes])).toEqual([
   ['flour',1.5,'cup',''],['baking powder',1.5,'tsp',''],['salt',.25,'tsp',''],['vanilla',.5,'tsp',''],
   ['butter',.5,'cup',''],['sugar',.5,'cup','white'],['egg yolk',1,'whole','beaten'],['milk',3,'tbsp','']
  ]);
  expect(r.steps.map(s=>s.split(' ')[0])).toEqual(['Stir','Cream','Add','Add','Chill','Roll','Cut','Bake','Ice']);
  expect(r.steps[4]).toContain('overnight is good');
  expect(r.steps[7]).toContain('375°) for 5-8 minutes');
  expect(await ok(observer.from('recipes').select().eq('id',r.id))).toHaveLength(0);
  original=await ok(author.from('recipe_attachments').select().eq('recipe_id',r.id).single());
  expect(original.private_source).toBe(true);
  if(contract){
   expect(contract.requests()).toBe(2);
   expect(r.steps).toEqual(contract.recipe.steps);
   await expect(page.locator('.extracted-text')).toHaveText(contract.recipe.source_text);
   await expect(page.locator('[name=steps]')).toHaveAccessibleDescription(/Please confirm °C or °F/);
   await expect(page.locator('[name=source_author]')).toHaveAccessibleDescription(/cut off/);
   await expect(page.locator('[name=cook_minutes]')).toHaveAccessibleDescription(/5-8 minutes/);
   await expect(page.locator('main')).not.toContainText(/JSON|OCR|Gemini|API error|Photo checks/i);
  }else{
   await expect(page.locator('.review-guidance')).toContainText('°F or °C');
   await expect(page.locator('.review-guidance')).toContainText('5-8 minutes');
  }
  await expect(page.locator('[name=minutes].needs-review,[name=prep_minutes].needs-review,[name=tags].needs-review')).toHaveCount(0);
  for(const width of [320,375,390,768,1280]){
   await page.setViewportSize({width,height:844});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   if(width===375){
    await page.getByRole('button',{name:'View original'}).click();
    await expect(page.locator('.original-view img')).toBeVisible();
    await page.getByRole('button',{name:'Close dialog'}).click();
   }
  }
  await page.reload();await expect(page.locator('.original-inline img')).toBeVisible();
  await page.screenshot({path:info.outputPath(contract?'simulated-review.png':'local-review.png'),fullPage:true});
  const title=page.getByLabel('Recipe name',{exact:true});
  await title.fill('Checked cookies');
  page.once('dialog',d=>d.dismiss());
  await page.getByRole('button',{name:'Read again'}).click();
  await expect(title).toHaveValue('Checked cookies');
  await page.getByRole('button',{name:'Save as draft'}).click();
  await expect(page.locator('#notice')).toContainText('Private draft saved');
  await page.reload();await expect(title).toHaveValue('Checked cookies');
  await page.getByLabel(/I checked the ingredients/).check();
  await page.getByRole('button',{name:'Publish recipe',exact:true}).click();
  await expect(page.locator('#method li')).toHaveCount(9);
  expect((await ok(observer.from('recipes').select().eq('id',r.id).single())).photo_path).toBeNull();
  expect(await ok(observer.from('recipe_attachments').select().eq('recipe_id',r.id))).toHaveLength(0);
  expect((await observer.storage.from('attachments').download(original.original_path)).error).toBeTruthy();
 }finally{
  if(original)await author.storage.from('attachments').remove([original.original_path]);
  await author.from('cookbooks').delete().eq('id',book.id);
 }
});

if(mockReading)for(const kind of ['pdf','text'])test('document consent and private review • '+kind,async({page},info)=>{
 const text='Tea Cookies\n1 cup flour\nMix well.\nPrep 5 minutes\nCook 10 minutes';
 // Browser interception omits bytes of file-backed multipart parts. Verify
 // those bytes at the fetch boundary, then intercept the request as usual.
 const pdf=fs.readFileSync('e2e-backend/fixtures/recipe.pdf');
 await page.addInitScript(()=>{
  const send=window.fetch;
  window.fetch=async (url,init)=>{
   if(init?.body instanceof FormData&&init.body.has('image'))
    window.sentFile=Array.from(new Uint8Array(await init.body.get('image').arrayBuffer()));
   return send(url,init);
  };
 });
 const book=await ok(author.from('cookbooks').insert({name:'Read '+kind,owner_id:authorUser.id}).select().single());
 const invite=await ok(author.from('invites').insert({cookbook_id:book.id,role:'viewer'}).select().single());
 await ok(observer.rpc('accept_invite',{invite_token:invite.token}));
 let sends=0;
 await page.route('https://*.workers.dev/**',async route=>{
  const request=route.request();
  const headers={'Access-Control-Allow-Origin':new URL(page.url()).origin,'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS'};
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
  sends++;
  const {data}=await author.auth.getUser(request.headers().authorization.slice(7));
  expect(data.user.id).toBe(authorUser.id);
  const body=request.postDataBuffer();
  expect(body.includes(Buffer.from('name="image"'))).toBe(kind==='pdf');
  expect(body.includes(Buffer.from('name="text"'))).toBe(kind==='text');
  if(kind==='pdf')expect(await page.evaluate(()=>window.sentFile)).toEqual([...pdf]);
  else expect(body.includes(Buffer.from(text.replaceAll('\n','\r\n')))).toBe(true);
  return route.fulfill({headers,json:{ok:true,partial:true,missing:['title'],recipe:{is_recipe:true,title:null,
   ingredients:[{name:'flour',amount:1,amount_text:'1 cup',unit:'cup'}],steps:['Mix well.'],source_text:text,
   prep_time_text:'5 minutes',cook_time_text:'10 minutes',total_time_text:null,suggested_categories:['Desserts']}}});
 });
 try{
  await login(page,book);
  await page.getByRole('link',{name:'Add recipe',exact:true}).click();
  await page.getByRole('radio',{name:/Import a recipe/}).check();
  const file=kind==='pdf';
  await page.locator(file?'#file-recipe summary':'#paste-recipe summary').click();
  const consent=page.locator(file?'#photo-consent':'#text-consent');
  const start=page.getByRole('button',{name:'Import recipe',exact:true});
  if(file)await page.locator('#recipe-import-file').setInputFiles('e2e-backend/fixtures/recipe.pdf');
  else{
   await start.click();await expect(page.locator('#import-status')).toContainText('Paste a recipe');
   await page.locator('#import-text').fill('first');await consent.check();
   await page.locator('#import-text').fill(text);await expect(consent).not.toBeChecked();
  }
  await consent.check();await consent.uncheck();await start.click();
  await expect(page.locator('#import-status')).toContainText('permission');
  expect(sends).toBe(0);await consent.check();
  await page.screenshot({path:info.outputPath('consent.png'),fullPage:true});
  await start.click();
  await expect(page.locator('#recipe-form[data-status=draft]')).toBeVisible();
  await expect(page.locator('.review-summary')).toContainText('We found some of your recipe.');
  await expect(page.locator('[name=title]')).toHaveClass(/needs-review/);
  await expect(page.locator('[name=minutes]')).toHaveValue('');
  await expect(page.locator('[name=minutes]')).not.toHaveClass(/needs-review/);
  const draft=await ok(author.from('recipes').select().eq('cookbook_id',book.id).single());
  expect([draft.status,draft.minutes,draft.prep_minutes,draft.cook_minutes,draft.photo_path]).toEqual(['draft',null,5,10,null]);
  expect(await ok(observer.from('recipes').select().eq('id',draft.id))).toHaveLength(0);
  expect(sends).toBe(1);
  await page.locator('[name=prep_minutes]').fill('12');await expect(page.locator('[name=minutes]')).toHaveValue('');
  const originals=await ok(author.from('recipe_attachments').select().eq('recipe_id',draft.id));
  expect(originals.length).toBe(file?1:0);
  if(file){
   expect(originals[0].private_source).toBe(true);
   await author.storage.from('attachments').remove([originals[0].original_path]);
  }
 }finally{await author.from('cookbooks').delete().eq('id',book.id);}
});

test('editor saves incomplete drafts, respects permissions and shares originals only by choice',async({page},info)=>{
 const own=await ok(author.from('cookbooks').insert({name:'My recipes',owner_id:authorUser.id}).select().single());
 const shared=await ok(observer.from('cookbooks').insert({name:'Long family cookbook name to test narrow screens',owner_id:observerUser.id}).select().single());
 const readOnly=await ok(observer.from('cookbooks').insert({name:'View only',owner_id:observerUser.id}).select().single());
 let origin,photo;
 try{
  for(const [book,role] of [[shared,'editor'],[readOnly,'viewer']]){
   const invite=await ok(observer.from('invites').insert({cookbook_id:book.id,role}).select().single());
   await ok(author.rpc('accept_invite',{invite_token:invite.token}));
  }
  await login(page,own);
  await page.getByRole('link',{name:'Add recipe',exact:true}).click();
  const dest=page.locator('#destination'),save=page.getByRole('button',{name:'Save as draft'});
  const title=page.locator('[name=title]'),total=page.locator('[name=minutes]');
  await expect(dest).toHaveValue(own.id);
  await expect(dest.locator('option')).toHaveCount(3);
  await expect(dest).not.toContainText('View only');
  await expect(page.locator('[data-part=unit]')).toHaveValue('');
  await expect(page.locator('[name=servings]')).toHaveValue('');
  for(const width of [320,375,390,1280]){
   await page.setViewportSize({width,height:850});
   await dest.selectOption(shared.id);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   await page.screenshot({path:info.outputPath('manual-'+width+'.png'),fullPage:true});
  }
  await page.setViewportSize({width:375,height:812});
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
  await page.setViewportSize({width:1280,height:850});
  await title.fill('Holiday toast');
  await page.locator('.dock-nav').getByRole('link',{name:'My recipes'}).click();
  await page.getByRole('button',{name:'Keep editing'}).click();
  await expect(title).toHaveValue('Holiday toast');
  await page.locator('#recipe-form details.panel summary').first().click();
  await page.locator('[name=prep_minutes]').fill('6');
  await expect(total).toHaveValue('');
  await page.locator('[name=cook_minutes]').fill('7');await expect(total).toHaveValue('13');
  await total.fill('24');
  await save.click();
  await expect(page.locator('h1')).toHaveText('Review your recipe');
  const first=await ok(author.from('recipes').select().eq('cookbook_id',shared.id).single());
  expect(first.categories).toEqual([]);expect(first.servings).toBeNull();
  expect((await author.from('recipes').update({cookbook_id:readOnly.id}).eq('id',first.id)).error).toBeTruthy();
  await observer.from('members').update({role:'viewer'}).eq('user_id',authorUser.id).eq('cookbook_id',shared.id);
  await page.reload();
  await expect(dest).toHaveValue('');await expect(title).toHaveValue('Holiday toast');
  await dest.selectOption(own.id);
  await page.locator('[name=prep_minutes]').fill('8');await expect(total).toHaveValue('24');
  await page.getByRole('button',{name:'Use prep plus cooking time'}).click();await expect(total).toHaveValue('15');
  await page.getByLabel('Breakfast',{exact:true}).check();
  await page.locator('[name=steps]').fill('Toast.\n\nServe.');
  await page.locator('[data-part=ingredient]').fill('salt');
  for(const name of ['Butter','Bread']){
   await page.getByRole('button',{name:'Add ingredient section'}).click();
   await page.locator('[data-section]').last().fill(name+' layer');
   await page.locator('[data-part=ingredient]').last().fill(name);
   await page.locator('[data-part=amount]').last().fill('1½');
  }
  await page.getByRole('button',{name:'Move section up'}).last().click();
  await page.getByRole('button',{name:'Remove section'}).first().click();
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(page.locator('[data-section]').first()).toHaveValue('Bread layer');
  await page.locator('.recipe-extras summary').click();
  await page.locator('[name=source_author]').fill('Jean');
  await page.locator('[name=original]').setInputFiles('e2e-backend/fixtures/recipe.pdf');
  const bytes=await page.evaluate(async()=>{
   const c=document.createElement('canvas');c.width=1950;c.height=2500;c.getContext('2d').fillRect(0,0,c.width,c.height);
   return c.toDataURL('image/jpeg').split(',')[1];
  });
  await page.locator('[name=photo]').setInputFiles({name:'dish.jpg',mimeType:'image/jpeg',buffer:Buffer.from(bytes,'base64')});
  await save.click();await expect(page.locator('#recipe-form')).toHaveAttribute('data-revision','2');await expect(dest).toHaveValue(own.id);
  await expect(page.locator('.original-name')).toHaveText('recipe.pdf');
  const draft=await ok(author.from('recipes').select().eq('id',first.id).single());
  expect(draft.ingredients.map(r=>r.ingredient)).toEqual(['salt','Bread','Butter']);
  expect(draft.ingredients[1].amount).toBe('1½');
  expect(draft.steps).toEqual(['Toast.','Serve.']);
  origin=await ok(author.from('recipe_attachments').select().eq('id',draft.original_id).single());
  expect(origin.private_source).toBe(true);
  photo=draft.photo_path;
  expect(photo).toContain('/dishes/');
  expect(photo).toMatch(/full\.webp$/);
  const thumb=await ok(author.storage.from('recipes').download(photo.replace('/full.','/thumb.')));
  expect(thumb.type).toBe('image/webp');
  expect(await page.evaluate(async bytes=>{
   const image=await createImageBitmap(new Blob([new Uint8Array(bytes)]));
   return [image.width,image.height];
  },[...new Uint8Array(await thumb.arrayBuffer())])).toEqual([312,400]);
  const stored=await ok(author.storage.from('attachments').download(origin.original_path));
  expect(Buffer.from(await stored.arrayBuffer()).equals(fs.readFileSync('e2e-backend/fixtures/recipe.pdf'))).toBe(true);
  await expect(page.locator('#photo-preview')).toBeVisible();
  await expect.poll(()=>page.locator('#photo-preview').evaluate(el=>el.naturalHeight)).toBe(1600);
  await observer.from('members').update({role:'editor'}).eq('user_id',authorUser.id).eq('cookbook_id',shared.id);
  await page.reload();await dest.selectOption(shared.id);
  const publish=page.getByRole('button',{name:'Publish recipe'});
  await page.route('**/rest/v1/recipes?*',route=>route.request().method()==='PATCH'?route.abort('failed'):route.continue(),{times:2});
  await publish.click();
  await expect(page.locator('#form-status')).toHaveAttribute('data-tone','error');
  await page.unroute('**/rest/v1/recipes?*');
  await expect(title).toHaveValue('Holiday toast');
  expect((await ok(author.from('recipes').select().eq('id',first.id).single())).status).toBe('draft');
  await publish.dblclick();
  await expect(page.locator('.recipe-detail')).toContainText('Recipe by Jean');
  expect(await ok(observer.from('recipe_attachments').select().eq('id',origin.id))).toHaveLength(0);
  expect((await observer.storage.from('attachments').download(origin.original_path)).error).toBeTruthy();
  expect((await author.from('recipes').update({cookbook_id:own.id}).eq('id',draft.id)).error).toBeTruthy();
  await page.getByRole('link',{name:'Edit recipe'}).click();
  await page.locator('[name=share_original]').check();
  await page.getByRole('button',{name:'Save changes'}).click();
  await expect(page.locator('.recipe-detail')).toBeVisible();
  expect((await ok(observer.storage.from('attachments').download(origin.original_path))).size).toBe(fs.statSync('e2e-backend/fixtures/recipe.pdf').size);
  await page.goto('/#book/'+shared.id);
  const card=page.locator('.recipe-card').filter({hasText:'Holiday toast'});
  await expect(card).toContainText('Recipe by Jean');
  await expect.poll(()=>card.locator('img').evaluate(el=>el.naturalHeight)).toBe(400);
  expect(await ok(author.from('recipes').select().eq('cookbook_id',shared.id))).toHaveLength(1);
 }finally{
  if(origin)await author.storage.from('attachments').remove([origin.original_path]);
  if(photo)await author.storage.from('recipes').remove([photo,photo.replace('/full.','/thumb.')]);
  await author.from('cookbooks').delete().eq('id',own.id);
  await observer.from('cookbooks').delete().in('id',[shared.id,readOnly.id]);
 }
});
