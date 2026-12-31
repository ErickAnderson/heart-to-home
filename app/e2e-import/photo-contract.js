import {expect} from '@playwright/test';

// Browser contract only. Intercept every outbound Worker request, verify the
// token against local Auth and return a known transcription. No cloud reads.
export async function photoContract(page,author,authorId){
 const lines=[
  ['Flour',1.5,'cup','1 1/2 cups','flour'],
  ['Baking powder',1.5,'tsp','1 1/2 teasp.','baking powder'],
  ['Salt',.25,'tsp','1/4 teasp.','salt'],
  ['Vanilla',.5,'tsp','1/2 teasp.','vanilla'],
  ['Butter',.5,'cup','1/2 cup','butter'],
  ['Sugar',.5,'cup','1/2 cup','sugar (white)','white'],
  ['Egg yolk',1,'whole','1','egg yolk (beaten)','beaten'],
  ['Milk',3,'tbsp','3 tablespoons','milk']
 ];
 const ingredients=lines.map(([name,amount,unit,amount_text,label,notes])=>({
  name,amount,unit,amount_text,notes,source_line:amount_text+' '+label
 }));
 const steps=['Stir flour, baking powder and salt together.',
  'Cream butter, add sugar gradually, beating between additions.',
  'Add egg yolk, mix well.','Add dry ingredients alternately with milk, add vanilla.',
  'Chill dough thoroughly (overnight is good).','Roll 1/4" thick on lightly floured board.',
  'Cut with fancy cookie cutters.','Bake on ungreased cookie sheet in moderate oven (375°) for 5-8 minutes.',
  'Ice if desired.'];
 const recipe={is_recipe:true,title:'Sugar Cookies',ingredients,steps,yield_amount:36,yield_type:'items',yield_text:'3 doz.',
  source_text:['SUGAR COOKIES',...ingredients.map(i=>i.source_line),...steps,'Yield 3 doz.'].join('\n'),
  prep_time_text:null,cook_time_text:'5-8 minutes',total_time_text:null,oven_temperature:375,
  oven_temperature_unit:null,author:null,suggested_categories:['Desserts'],uncertain_fields:['oven_temperature','author']};
 let requests=0;
 await page.route('https://*.workers.dev/**',async route=>{
  const request=route.request();
  const headers={'Access-Control-Allow-Origin':new URL(page.url()).origin,'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS'};
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
  requests++;
  const {data}=await author.auth.getUser(request.headers().authorization.slice(7));
  expect(data.user.id).toBe(authorId);
  expect(request.headers()['content-type']).toContain('multipart/form-data; boundary=');
  expect(request.postDataBuffer().includes(Buffer.from('name="image"'))).toBe(true);
  if(requests===1)return route.abort('failed');
  return route.fulfill({headers,json:{ok:true,recipe,missing:[],partial:false}});
 });
 return {recipe,requests:()=>requests};
}

export async function checkConsentAndRecovery(page,contract){
 const start=page.getByRole('button',{name:'Import recipe'});
 await start.click();
 await expect(page.locator('#import-status')).toContainText('permission');
 expect(contract.requests()).toBe(0);
 await page.locator('#photo-consent').check();
 await start.click();
 await expect(page.locator('#import-status')).toHaveText('We couldn’t read enough of this recipe. Try a clearer photo, crop the page or enter the recipe manually.');
 for(const name of ['Try another photo','Enter manually','Read on this device']){
  await expect(page.getByRole('button',{name,exact:true})).toBeVisible();
 }
 await expect(page.getByRole('button',{name:'Paste recipe text'})).toBeVisible();
 await page.getByRole('button',{name:'Enter manually'}).click();
 await expect(page.locator('[name=title]')).toBeFocused();
 await page.getByRole('radio',{name:/Import a recipe/}).check();
 expect(contract.requests()).toBe(1);
}
