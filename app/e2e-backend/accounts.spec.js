import {test,expect} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import {createClient} from '@supabase/supabase-js';
const s=JSON.parse(execFileSync('supabase',['status','-o','json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const api=()=>createClient(s.API_URL,s.ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
async function account(name){const email='e2e-'+name+'-'+Date.now()+'@example.com',password='Local-test-password-2026';const client=api();const {data,error}=await client.auth.signUp({email,password,options:{data:{name}}});if(error)throw error;return {client,email,password,id:data.user.id};}
async function signIn(page,user){await page.goto('/');await page.getByLabel('Email',{exact:true}).fill(user.email);await page.getByLabel('Password',{exact:true}).fill(user.password);await page.locator('#auth-form').getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.locator('.welcome h1')).toBeVisible();}
async function row(page,index,name,amount,unit,notes=''){const r=page.locator('.ingredient-editor-row').nth(index);await r.locator('[data-part=ingredient]').fill(name);await r.locator('[data-part=amount]').fill(amount);await r.locator('[data-part=unit]').selectOption(unit);await r.locator('[data-part=notes]').fill(notes);}
test('signed-in owner controls recipes; admin cannot edit; imports remain private until Publish',async({browser})=>{
 const owner=await account('Author'),admin=await account('Admin');
 const {data:book,error}=await admin.client.from('cookbooks').insert({name:'Family E2E',owner_id:admin.id}).select().single();if(error)throw error;
 const {data:invite}=await admin.client.from('invites').insert({cookbook_id:book.id,role:'editor'}).select().single();await owner.client.rpc('accept_invite',{invite_token:invite.token});
 const ownerContext=await browser.newContext(),adminContext=await browser.newContext();const page=await ownerContext.newPage(),adminPage=await adminContext.newPage();
 try{
 await signIn(page,owner);await page.getByRole('link',{name:'Add recipe',exact:true}).click();await page.getByRole('checkbox',{name:'Dinner',exact:true}).check();await page.getByLabel('Recipe name',{exact:true}).fill('Butter biscuits');await row(page,0,'butter','100','g','softened');await page.getByRole('button',{name:'Add ingredient',exact:true}).click();await row(page,1,'flour','1/3','cup');
 await page.getByRole('button',{name:'Add ingredient',exact:true}).click();
 await row(page,2,'oil','1','tbsp',', vegetable, peanut or canola');
 await page.getByLabel('Instructions',{exact:true}).fill('Mix.\nBake at 180°C.');await page.getByRole('button',{name:'Publish recipe',exact:true}).click();
 await expect(page).toHaveURL(/#recipe\/butter-biscuits$/);await expect(page.locator('#ingredient-list')).toContainText('15 ml oil, vegetable, peanut or canola');
 await page.reload();
 await expect(page.locator('#ingredient-list')).toContainText('15 ml oil, vegetable, peanut or canola');
 await page.getByLabel('Home',{exact:true}).check();await expect(page.locator('#ingredient-list')).toContainText('1 tbsp oil, vegetable, peanut or canola');await expect(page.locator('#ingredient-list')).toContainText('1/2 cup butter');await expect(page.locator('#ingredient-list')).toContainText('1/3 cup flour');
 await page.getByLabel('Metric',{exact:true}).check();await expect(page.locator('#ingredient-list')).toContainText('40 g flour');
 await expect(page.locator('#ingredient-list')).toContainText('100 g butter softened');
 await expect(page.locator('#ingredient-list')).toContainText('15 ml oil, vegetable, peanut or canola');
 const recipeURL=page.url();const {data:stored}=await owner.client.from('recipes').select().eq('title','Butter biscuits').single();await page.goto(recipeURL.replace('butter-biscuits',stored.id));await expect(page).toHaveURL(/#recipe\/butter-biscuits$/);await expect(page.getByRole('link',{name:'Edit recipe',exact:true})).toBeVisible();await page.getByRole('button',{name:'Copy recipe',exact:true}).click();await expect(page.locator('h1')).toHaveText('Butter biscuits (copy)');await expect(page.getByRole('link',{name:'Edit recipe',exact:true})).toBeVisible();await page.goto(recipeURL);
 await signIn(adminPage,admin);await adminPage.goto(recipeURL);await expect(adminPage.getByRole('link',{name:'Edit recipe',exact:true})).toHaveCount(0);await expect(adminPage.getByRole('button',{name:'Delete recipe',exact:true})).toBeVisible();
 await adminPage.goto(recipeURL.replace('#recipe/','#edit/'));await expect(adminPage.locator('#recipe-form')).toHaveCount(0);await expect(adminPage.locator('main')).toContainText('Only the person');
 await page.getByRole('link',{name:'Add recipe',exact:true}).click();await page.getByRole('radio',{name:/Import a recipe/}).check();await page.locator('#website-recipe summary').click();await page.locator('#import-url').fill('https://ohsheglows.com/in-the-buff-smoothie-bowl/');await page.getByRole('button',{name:'Import recipe',exact:true}).click();await expect(page.getByRole('heading',{name:'Review your recipe'})).toBeVisible({timeout:30000});await expect(page.getByRole('button',{name:'Publish recipe',exact:true})).toBeVisible();await page.screenshot({path:'test-results/import-review-mobile.png',fullPage:true});const reviewURL=page.url();
 const {data:drafts}=await owner.client.from('recipes').select().eq('status','draft');expect(drafts).toHaveLength(1);const draft=drafts[0];
 const {data:hidden}=await admin.client.from('recipes').select().eq('id',draft.id);expect(hidden).toHaveLength(0);
 await page.locator('.dock-nav').getByRole('link',{name:'My recipes',exact:true}).click();await expect(page.locator('.draft-card')).toHaveCount(1);await page.reload();await expect(page.locator('.draft-card')).toHaveCount(1);await page.goto(reviewURL);
 await expect(page.getByLabel('Yield',{exact:true})).toHaveValue('');
 await page.getByLabel('Yield',{exact:true}).fill('2');
 await page.getByRole('button',{name:'Publish recipe',exact:true}).click();await expect(page).toHaveURL(/#recipe\/in-the-buff/);await expect(page.getByRole('link',{name:/Source:/})).toHaveAttribute('href',/ohsheglows.com/);
 const {data:link}=await admin.client.from('recipe_links').insert({recipe_id:draft.id}).select().single();const guestContext=await browser.newContext();const guest=await guestContext.newPage();await guest.goto(page.url().replace(/#.*$/,'#shared/'+draft.slug+'/'+link.token));await expect(guest.locator('h1')).toHaveText(draft.title);await expect(guest.getByRole('link',{name:'Edit recipe',exact:true})).toHaveCount(0);await guest.getByLabel('Metric',{exact:true}).check();await expect(guest.locator('#ingredient-list')).toBeVisible();await guestContext.close();
 const {data:visible}=await admin.client.from('recipes').select().eq('id',draft.id);expect(visible).toHaveLength(1);
 await adminPage.goto('/#book/'+book.id+'/settings');
 await adminPage.getByRole('button',{name:'Invitations'}).click();
 const invitations=adminPage.locator('.invitation-row');
 await expect(invitations).toHaveCount(1);
 await adminPage.getByRole('button',{name:'Create invitation link'}).click();
 await expect(adminPage.getByLabel('Share this invitation')).toBeVisible();await expect(invitations).toHaveCount(2);
 await invitations.last().getByRole('button',{name:'Revoke invitation'}).click();
 await adminPage.getByRole('dialog').getByRole('button',{name:'Revoke invitation'}).click();
 await expect(invitations.last()).toContainText('Revoked');
 await adminPage.getByRole('button',{name:'Manage members'}).click();
 const remove=adminPage.getByRole('button',{name:'Remove member',exact:true});
 await expect(remove.locator('svg')).toHaveCount(1);await remove.click();
 await adminPage.getByRole('button',{name:'Keep member'}).click();await expect(adminPage.locator('.access-row')).toHaveCount(2);
 await remove.click();await adminPage.getByRole('dialog').getByRole('button',{name:'Remove member'}).click();
 await expect(adminPage.locator('.access-row')).toHaveCount(1);
 await adminPage.getByRole('link',{name:'My profile',exact:true}).click();await adminPage.getByText('My account',{exact:true}).click();await expect(adminPage.getByRole('button',{name:'Sign out',exact:true}).locator('svg')).toHaveCount(1);await adminPage.getByRole('button',{name:'Sign out',exact:true}).click();await expect(adminPage.locator('#auth-form')).toBeVisible();

 }finally{await admin.client.from('cookbooks').delete().eq('id',book.id);await ownerContext.close();await adminContext.close();}
});

test('password visibility works by touch and keyboard without submitting or losing the password',async({page},testInfo)=>{
 await page.goto('/');
 for(const [width,autocomplete] of [[320,'current-password'],[390,'new-password'],[1280,'current-password']]){
  await page.setViewportSize({width,height:844});
  if(width!==320)await page.getByRole('button',{name:width===390?'Create account':'Sign in',exact:true}).click();
  const input=page.getByLabel('Password',{exact:true});
  await expect(input).toHaveAttribute('type','password');
  await expect(input).toHaveAttribute('autocomplete',autocomplete);
  await input.fill('Testing & 123');
  const show=page.getByRole('button',{name:'Show password'});
  expect((await show.boundingBox()).width).toBeGreaterThanOrEqual(44);
  await show.tap();
  await expect(input).toHaveAttribute('type','text');
  await expect(input).toHaveValue('Testing & 123');
  const hide=page.getByRole('button',{name:'Hide password'});
  await hide.focus();
  await page.keyboard.press('Space');
  await expect(show).toBeFocused();
  await expect(input).toHaveAttribute('type','password');
  await expect(input).toHaveValue('Testing & 123');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  await page.screenshot({path:testInfo.outputPath('password-'+width+'.png')});
 }
});

test('imported entities are decoded in the saved draft and after publishing and reloading',async({page})=>{
 const owner=await account('Kimchi');
 const {data:book,error}=await owner.client.from('cookbooks').insert({name:'Recipe tests',owner_id:owner.id}).select().single();
 if(error)throw error;
 try{
  await signIn(page,owner);
  await page.getByRole('link',{name:'Add recipe',exact:true}).click();
  const step="Measure kimchi juice – Measure out 3 tablespoons of the kimchi juice and set aside. (Note 3 if you're short).";
  // Exercise responses from the existing hosted importer, including older encoded rows.
  await page.route('**/functions/v1/import-recipe',route=>route.fulfill({json:{recipe:{
   title:'Kimchi &amp; rice',ingredients:[{ingredient:'rice',unit:'cup',amount:'1',notes:'chef&#039;s choice'}],
   steps:[step.replace("'","&#039;")],source_url:'https://www.recipetineats.com/kimchi-fried-rice/'
  }}}));
  await page.getByRole('radio',{name:/Import a recipe/}).check();await page.locator('#website-recipe summary').click();await page.locator('#import-url').fill('https://www.recipetineats.com/kimchi-fried-rice/');
  await page.getByRole('button',{name:'Import recipe',exact:true}).click();
  await expect(page.locator('.category-picker.needs-review')).toBeVisible();
  await expect(page.getByLabel('Yield',{exact:true})).toHaveValue('');
  await page.getByLabel('Yield',{exact:true}).fill('2');
  await page.getByLabel('Dinner').check();
  const instructions=page.getByLabel('Instructions',{exact:true});
  await expect(instructions).toHaveValue(step);
  const stored=async status=>{
   const {data,error}=await owner.client.from('recipes').select().eq('cookbook_id',book.id).eq('status',status).single();
   if(error)throw error;
   expect(data.title).toBe('Kimchi & rice');
   expect(data.ingredients[0].notes).toBe("chef's choice");
   return data.steps;
  };
  expect(await stored('draft')).toEqual([step]);
  await instructions.fill(step+'\nServe &amp; enjoy &#x2014; &lt;b&gt;hot&lt;/b&gt;.');
  await page.getByRole('button',{name:'Publish recipe',exact:true}).click();
  await expect(page).toHaveURL(/#recipe\//);
  await page.reload();
  await expect(page.locator('#method')).toContainText(step);
  await expect(page.locator('#method b')).toHaveCount(0);
  expect(await stored('published')).toEqual([step,'Serve & enjoy — <b>hot</b>.']);
 }finally{await owner.client.from('cookbooks').delete().eq('id',book.id);}
});

test('Cookbooks connects private search, invitations, filtering, pagination and recipe navigation',async({page},testInfo)=>{
 const cook=await account('Taylor'),friend=await account('Alex');
 const ok=async query=>{const {data,error}=await query;if(error)throw error;return data;};
 const created=[];
 async function create(user,name){
  const book=await ok(user.client.from('cookbooks').insert({name,owner_id:user.id}).select().single());
  created.push([user,book.id]);
  return book;
 }
 const shelf=page.locator('.cookbook-card'),cards=page.locator('.recipe-card');
 const category=name=>page.locator('.categories').getByRole('button',{name:new RegExp('^'+name)});
 const action=name=>page.getByRole('button',{name,exact:true});
 const capture=async name=>{
  for(const width of [320,375,390,768,1280]){
   await page.setViewportSize({width,height:width===320?740:844});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   await page.screenshot({path:testInfo.outputPath(name+'-'+width+'.png')});
  }
 };
 try{
  const own=await create(cook,'Weeknight favourites'),shared=await create(friend,'Family dinners');
  const other=await create(friend,'Private book');
  const recipe={categories:['Breakfast'],author_id:friend.id,status:'published',created_at:new Date().toISOString(),ingredients:[{ingredient:'ginger',amount:'1',unit:'g',notes:''}],steps:['Mix.']};
  await ok(friend.client.from('recipes').insert([
   ...Array.from({length:14},(_,i)=>({...recipe,cookbook_id:shared.id,title:'Rice bowl '+(i+1),
    categories:[i<12?'Dinner':'Lunch'],tags:[i%2?'Quick':'Vegetarian'],created_at:new Date(2025,0,i+1).toISOString()})),
   {...recipe,cookbook_id:shared.id,title:'Secret draft',status:'draft',tags:['Private']},
   {...recipe,cookbook_id:other.id,title:'Secret soup',tags:['Hidden']}
  ]));
  await ok(cook.client.from('recipes').insert({...recipe,author_id:cook.id,cookbook_id:own.id,title:'Ginger tea',categories:['Drinks']}));
  const invite=await ok(friend.client.from('invites').insert({cookbook_id:shared.id,role:'viewer'}).select().single());
  await signIn(page,cook);
  await expect(page.locator('h1')).toHaveText(/^(?:What’s cooking, Taylor\?|Welcome back, Taylor\.|Hi Taylor,|Good to see you, Taylor\.)$/);
  await expect(shelf).toHaveCount(1);
  await action('Join a cookbook').click();
  const invitation=page.getByLabel('Invitation link or code');
  await invitation.fill('wrong');
  await action('Join cookbook').click();
  await expect(page.locator('#join-book [role=alert]')).toContainText('invitation link');
  await invitation.fill(page.url().split('#')[0]+'#invite/'+invite.token);
  await action('Join cookbook').click();
  await expect(page.locator('h1')).toHaveText(shared.name);
  await expect(page.getByRole('link',{name:'Add recipe',exact:true})).toBeVisible();
  await page.getByRole('link',{name:'All cookbooks'}).click();
  await action('Create a cookbook').click();
  await page.getByLabel('Cookbook name').fill('Baking together');
  await action('Create cookbook').click();
  await expect(page.locator('h1')).toHaveText('Baking together');
  const newId=new URL(page.url()).hash.split('/')[1];
  created.push([cook,newId]);
  await expect(page.locator('.categories,.sort,.recipe-pages')).toHaveCount(0);
  await capture('empty');
  await page.getByRole('link',{name:'Add the first recipe',exact:true}).click();
  await expect(page.locator('main')).toContainText('Baking together');
  await page.getByRole('link',{name:'Cookbooks',exact:true}).click();
  await expect(shelf.locator('h3')).toHaveText(['Baking together','Weeknight favourites','Family dinners']);
  await expect(shelf.nth(2)).toContainText('Alex · 14 recipes');
  await expect(shelf.nth(2)).toContainText('Shared with you');
  await expect(page.locator('.categories')).not.toContainText(/Private|Hidden|Breakfast|Quick|Vegetarian/);
  await capture('landing');
  const search=page.getByRole('searchbox');
  await search.fill('secret');
  await expect(page.locator('.library-empty')).toContainText('No recipes found');
  await search.fill('ginger');
  await expect(page.locator('.results-summary')).toContainText('15 recipes');
  await expect(cards.first()).toContainText(own.name);
  await category('Lunch').click();
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText(shared.name);
  await cards.first().getByRole('link').click();
  await expect(page.locator('h1')).toHaveText('Rice bowl 13');
  await page.getByRole('link',{name:'Search results'}).click();
  await expect(search).toHaveValue('ginger');
  await expect(cards).toHaveCount(2);
  await action('Clear filters').click();
  await shelf.nth(2).click();
  await expect(cards).toHaveCount(10);
  await expect(cards.first()).toContainText('Rice bowl 14');
  await capture('individual');
  await page.setViewportSize({width:390,height:844});
  await category('Dinner').click();
  const sort=page.getByLabel('Sort by');
  await sort.selectOption('name');
  await expect(category('Dinner')).toHaveAttribute('aria-pressed','true');
  await expect(cards.first().locator('h3')).toHaveText('Rice bowl 1');
  await action('Next page').click();
  await expect(page).toHaveURL(/cat=dinner&sort=az&page=2/);
  await page.reload();
  await expect(action('Page 2')).toHaveAttribute('aria-current','page');
  await expect(cards).toHaveCount(2);
  await cards.first().getByRole('link').click();
  await action('Save favorite').click();
  await expect(action('Remove favorite')).toBeVisible();
  await page.getByRole('link',{name:'Cookbook',exact:true}).click();
  await expect(sort).toHaveValue('name');
  await expect(action('Page 2')).toHaveAttribute('aria-current','page');
  await expect(category('Dinner')).toHaveAttribute('aria-pressed','true');
  await page.getByLabel('Cookbook options').click();
  await action('Favorites').click();
  await expect(cards).toHaveCount(1);
  await expect(page.locator('.recipe-pages')).toHaveCount(0);
  await ok(friend.client.from('recipes').delete().eq('cookbook_id',shared.id));
  await page.reload();
  await expect(page.locator('.library-empty')).toContainText('first recipe');
  await expect(page.locator('.library-empty').getByRole('link',{name:/Add (a )?recipe/})).toHaveCount(0);
 }finally{
  for(const [user,id] of created)await ok(user.client.from('cookbooks').delete().eq('id',id));
 }
});

test('only app admins can append categories, including while another editor is open',async({page,browser})=>{
 const cook=await account('Cook'),admin=await account('Manager');
 const name='Seasonal '+Date.now();
 const sql=query=>execFileSync('supabase',['db','query','--yes',query],{stdio:'pipe'});
 const {data:book,error}=await cook.client.from('cookbooks').insert({owner_id:cook.id,name:'Recipes'}).select().single();
 if(error)throw error;
 const manager=await browser.newPage({viewport:{width:320,height:740}});
 try{
  sql(`insert into public.app_admins values ('${admin.id}')`);
  await signIn(page,cook);
  await page.goto('/#admin');
  await expect(page.locator('.profile-hero')).toBeVisible();
  await expect(page.locator('[href="#admin"],#category-form')).toHaveCount(0);
  await page.getByRole('link',{name:'Add recipe',exact:true}).click();
  const picker=page.locator('.category-picker');
  await expect(picker.locator('input:not([type=checkbox])')).toHaveCount(0);
  await expect(picker.locator('label').first()).toHaveText('Breakfast');
  await picker.getByLabel('Dinner').press('Space');
  await signIn(manager,admin);
  await manager.getByRole('link',{name:'My profile'}).click();await manager.getByText('My account',{exact:true}).click();
  await manager.getByRole('link',{name:'Admin',exact:true}).click();
  await manager.getByLabel('New category').fill(name);
  await manager.getByRole('button',{name:'Add category'}).click();
  await expect(manager.locator('.category-list li').last()).toHaveText(name);
  expect(await manager.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await expect(picker.locator('label').last()).toHaveText(name,{timeout:10000});
  await expect(picker.getByLabel('Dinner')).toBeChecked();
  await picker.getByLabel(name).check();
  await page.locator('#recipe-form details.panel:not([open]) > summary').first().click();
  await page.getByLabel('Tags (optional)').fill('healthy, naughty, freaky, HEALTHY');
  await page.getByRole('button',{name:'Save as draft'}).click();
  await expect(page.locator('#recipe-form')).toHaveAttribute('data-status','draft');
  await page.locator('.dock-nav').getByRole('link',{name:'My recipes',exact:true}).click();
  await expect(page.locator('.draft-card')).toHaveCount(1);
  await page.getByRole('link',{name:'Continue editing'}).click();
  await expect(page.getByLabel('Tags (optional)')).toHaveValue('healthy, naughty, freaky');
  await expect(page.getByLabel(name)).toBeChecked();
  await expect(page.getByLabel('Dinner')).toBeChecked();
 }finally{
  await manager.close();
  await cook.client.from('cookbooks').delete().eq('id',book.id);
  sql(`delete from public.app_admins where user_id='${admin.id}'`);
  sql(`delete from public.recipe_categories where name='${name}'`);
 }
});

test('failed links preserve the source in both manual paths and pasted drafts highlight gaps',async({page})=>{
 const cook=await account('Fallback');
 const {data:book,error}=await cook.client.from('cookbooks').insert({name:'Fallback',owner_id:cook.id}).select().single();
 if(error)throw error;
 try{
  await signIn(page,cook);
  await page.setViewportSize({width:320,height:740});
  await page.getByRole('link',{name:'Add recipe',exact:true}).click();
  const url='https://example.org/kitchen?name=rice&size=2';
  await page.route('**/functions/v1/import-recipe',route=>route.fulfill({status:403,json:{error:'403 CORS technical error'}}));
  await page.getByRole('radio',{name:/Import a recipe/}).check();await page.locator('#website-recipe summary').click();await page.locator('#import-url').fill(url);
  await page.getByRole('button',{name:'Import recipe'}).click();
  await expect(page.locator('#import-status')).toHaveText('We couldn’t automatically import this recipe from the website. You can still add it by pasting the recipe text or entering the details below.');
  await expect(page.locator('body')).not.toContainText('403');
  const source=page.getByLabel('Source link (optional)');
  await expect(source).toHaveValue(url);
  await expect(page.getByLabel('Recipe name',{exact:true})).toHaveValue('');
  await page.getByRole('button',{name:'Paste recipe text'}).click();
  await page.getByLabel('Paste recipe text').fill('Rice bowl\nIngredients\n1 cup rice\nsalt');
  await page.getByRole('button',{name:'Import recipe'}).click();
  await expect(page.locator('h1')).toHaveText('Review your recipe');
  await page.reload();
  await expect(source).toHaveValue(url);
  await expect(page.locator('[data-part=amount]').last()).toHaveValue('');
  await expect(page.locator('[name=steps]')).toHaveClass(/needs-review/);
  await expect(page.locator('[name=servings].needs-review,[name=cook_minutes].needs-review')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.getByLabel('Yield',{exact:true}).fill('2');
  await page.getByLabel('Lunch').check();
  await page.locator('[name=steps]').fill('Cook the rice.');
  await expect(page.locator('[name=steps]')).not.toHaveClass(/needs-review/);
  await page.getByRole('button',{name:'Publish recipe'}).click();
  await expect(page.locator('.source-credit a')).toHaveText('Source: example.org');
  await expect(page.locator('.source-credit a')).toHaveAttribute('href',url);
  await page.getByRole('link',{name:'Cookbook',exact:true}).click();
  await expect(page.locator('.recipe-card')).toBeVisible();
  await expect(page.locator('.recipe-card .source-credit')).toHaveCount(0);
 }finally{await cook.client.from('cookbooks').delete().eq('id',book.id);}
});

test('owner controls the cover, description, roles and named delete confirmation',async({page})=>{
 const owner=await account('Jamie'),guest=await account('Taylor');
 const ok=async query=>{const {data,error}=await query;if(error)throw error;return data;};
 const button=name=>page.getByRole('button',{name,exact:true});
 await signIn(page,owner);
 await button('Create a cookbook').click();
 await page.getByLabel('Cookbook name').fill('Winter meals');
 await page.getByLabel('Description (optional)').fill('Soups for everyone');
 await page.getByLabel('Cover image (optional)').setInputFiles('public/assets/app-icon-192.png');
 await button('Create cookbook').click();
 await expect(page.locator('.book-heading h1')).toHaveText('Winter meals');
 const book=await ok(owner.client.from('cookbooks').select().eq('owner_id',owner.id).single());
 try{
  await expect(page.locator('.book-heading .has-image')).toBeVisible();
  expect(book.cover_path).toMatch(/full\.webp$/);
  expect((await ok(owner.client.storage.from('recipes').download(book.cover_path.replace('/full.','/thumb.')))).type).toBe('image/webp');
  await expect(page.locator('.book-heading')).toContainText('Soups for everyone');
  const invite=await ok(owner.client.from('invites').insert({cookbook_id:book.id,role:'viewer'}).select().single());
  await ok(guest.client.rpc('accept_invite',{invite_token:invite.token}));
  await page.getByRole('link',{name:'Settings',exact:true}).click();
  await button('Manage members').click();
  const role=page.getByLabel('Access level for Taylor');
  await role.selectOption('editor');await button('Change access').click();
  await expect(page.locator('#notice')).toContainText('Role updated.');
  await ok(guest.client.from('recipes').insert({title:'Guest soup',cookbook_id:book.id,author_id:guest.id,categories:['Lunch'],ingredients:['1 carrot'],steps:['Mix.'],tags:['Fresh greens']}));
  await ok(guest.client.from('recipes').insert({title:'Private',cookbook_id:book.id,author_id:guest.id,categories:['Lunch'],status:'draft',tags:['Classified']}));
  for(const width of [320,375,390,768,1280]){
   await page.setViewportSize({width,height:840});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  await button('Cookbook details').click();await page.getByLabel('Cookbook name').fill('Autumn meals');
  await page.getByLabel('Remove cover image').check();
  await button('Save cookbook').click();await expect(page.locator('.book-heading h1')).toHaveText('Autumn meals');
  await page.reload();
  await expect(page.locator('.book-heading img')).toHaveCount(0);
  expect((await owner.client.storage.from('recipes').download(book.cover_path)).error).toBeTruthy();
  await page.getByRole('link',{name:'All cookbooks'}).click();
  const search=page.getByRole('searchbox');
  for(const term of ['TAYL','autum']){
   await search.fill(term);
   await expect(page.locator('.recipe-card')).toHaveCount(1);
   await button('Clear search').click();
  }
  await page.getByRole('link',{name:'Add recipe',exact:true}).click();
  await page.locator('#recipe-form details.panel:not([open]) > summary').first().click();
  await page.getByLabel('Tags (optional)').fill('fresh');
  await button('Fresh greens').click();
  await page.getByLabel('Tags (optional)').fill('class');
  await expect(button('Classified')).toHaveCount(0);
  await page.locator('.dock-nav a[href="#book"]').click();
  await page.getByRole('dialog').getByRole('button',{name:'Discard changes'}).click();
  await page.locator('.cookbook-card').click();
  await page.getByRole('link',{name:'Settings'}).click();
  await button('Delete this cookbook').click();
  await expect(page.getByRole('dialog')).toContainText('Autumn meals');
  await expect(page.getByRole('dialog')).toContainText('2 recipes');
  await button('Keep cookbook').click();
  await expect(page.locator('#book-settings')).toBeVisible();
 }finally{
  if(book.cover_path)await owner.client.storage.from('recipes').remove([book.cover_path]);
  await owner.client.from('cookbooks').delete().eq('id',book.id);
 }
});

test('Admin can moderate a published recipe without access to the cookbook or its drafts',async({page})=>{
 const owner=await account('Morgan'),manager=await account('Robin');
 const ok=async query=>{const {data,error}=await query;if(error)throw error;return data;};
 const book=await ok(owner.client.from('cookbooks').insert({name:'Private shelf',owner_id:owner.id}).select().single());
 const sql=query=>execFileSync('supabase',['db','query','--yes',query],{stdio:'pipe'});
 const title='Soup '+book.id;
 try{
  const row={status:'published',cookbook_id:book.id,author_id:owner.id,title,ingredients:['1 carrot'],categories:['Lunch'],steps:['Mix.']};
  await ok(owner.client.from('recipes').insert([row,{...row,title:'Unfinished '+book.id,status:'draft'}]));
  sql(`insert into public.app_admins values ('${manager.id}')`);
  await signIn(page,manager);
  await expect(page.locator('.cookbook-card')).toHaveCount(0);
  await page.goto('/#admin');
  const section=page.locator('.admin-recipes');
  await expect(section).toContainText(title);
  await expect(section).not.toContainText('Unfinished '+book.id);
  await section.getByText(title,{exact:false}).click();
  await expect(section.locator('details[open]')).toContainText('1 carrot');
  const remove=section.locator('details[open]').getByRole('button',{name:'Delete recipe'});
  page.once('dialog',d=>d.dismiss());await remove.click();
  await expect(remove).toBeVisible();
  page.once('dialog',d=>d.accept());await remove.click();
  await expect(section).not.toContainText(title);
  expect((await ok(owner.client.from('recipes').select().eq('cookbook_id',book.id))).map(r=>r.status)).toEqual(['draft']);
 }finally{
  sql(`delete from public.app_admins where user_id='${manager.id}'`);
  await owner.client.from('cookbooks').delete().eq('id',book.id);
 }
});

test('cookbook routes isolate people, owners, viewers and personal contributions',async({page,browser})=>{
 const ok=async q=>{const {data,error}=await q;expect(error?.message).toBeUndefined();return data;};
 const [owner,writer,reader]=await Promise.all(['Baker','Writer','Reader'].map(account));
 const create=(user,name)=>ok(user.client.from('cookbooks').insert({name,owner_id:user.id}).select().single());
 const a=await create(owner,'First book'),b=await create(reader,'Second book');
 const invite=(user,book,role,extra={})=>ok(user.client.from('invites').insert({cookbook_id:book.id,role,...extra}).select().single());
 const join=(user,link)=>user.client.rpc('accept_invite',{invite_token:link.token});
 const people=(user,book)=>ok(user.client.rpc('book_people',{book:book.id}));
 const visit=(p,book,section='')=>p.goto('/#book/'+book.id+section);
 const click=name=>page.getByRole('button',{name,exact:true}).click();
 const dialog=page.getByRole('dialog');
 const guest=await browser.newPage();
 try{
  expect(await people(writer,a)).toEqual([]);
  const expired=await invite(owner,a,'viewer',{expires_at:'2020-01-01T00:00:00Z'});
  expect((await join(reader,expired)).error).toBeTruthy();
  await ok(join(writer,await invite(owner,a,'editor')));
  await ok(join(reader,await invite(owner,a,'viewer')));
  await ok(join(owner,await invite(reader,b,'viewer')));
  for(const user of [reader,writer]){
   const rows=await people(user,a);
   expect(rows).toHaveLength(3);
   expect(Object.keys(rows[0]).sort()).toEqual(['avatar_path','bio','city','country','id','name']);
   expect(await ok(user.client.from('invites').select().eq('cookbook_id',a.id))).toEqual([]);
   expect((await user.client.from('invites').insert({cookbook_id:a.id,role:'viewer'})).error).toBeTruthy();
   expect(await ok(user.client.from('invites').delete().eq('id',expired.id).select())).toEqual([]);
   const other=user===reader?writer:reader;
   expect(await ok(user.client.from('members').update({role:'editor'}).eq('cookbook_id',a.id).eq('user_id',other.id).select())).toEqual([]);
   expect(await ok(user.client.from('members').delete().eq('cookbook_id',a.id).eq('user_id',other.id).select())).toEqual([]);
  }
  const base={status:'published',tags:[],cookbook_id:a.id,author_id:writer.id,categories:['Desserts'],ingredients:['1 egg'],steps:['Mix.'],source_author:'Reader'};
  await ok(writer.client.from('recipes').insert([{...base,title:'Cupcake'},{...base,title:'Hidden draft',status:'draft',tags:['Bananas']}]));
  await ok(owner.client.from('recipes').insert({...base,author_id:owner.id,title:'Brownies'}));
  await signIn(page,owner);
  await visit(page,b);
  await expect(page.locator('.book-heading h1')).toHaveText(b.name);
  await expect(page.getByRole('link',{name:'Settings'})).toHaveCount(0);
  await visit(page,b,'/settings');
  await expect(page.locator('main h1')).toHaveText('Cookbook unavailable');
  await visit(page,a,'/people');
  await expect(page.locator('.directory-card h2')).toHaveText(['Baker','Reader','Writer']);
  await page.reload();
  await expect(page.locator('.directory-card').nth(1)).toContainText('0 recipes');
  const author=page.locator('.directory-card').last();
  await expect(author).toContainText('1 recipe');
  await author.getByRole('link').click();
  await expect(page.locator('.contributor-filter')).toContainText('Writer');
  await expect(page.locator('.recipe-card')).toHaveCount(1);
  await expect(page.locator('.recipe-card')).toContainText('Cupcake');
  await click('Clear contributor');
  await expect(page.locator('.recipe-card')).toHaveCount(2);
  await page.goBack();
  await expect(page.locator('.directory-card')).toHaveCount(3);
  await signIn(guest,writer);
  await visit(guest,a,'/people');
  await expect(guest.locator('.directory-card')).toHaveCount(3);
  await visit(page,a,'/settings');
  await click('Invitations');
  await expect(page.locator('.invite-list')).toContainText('Expired');
  await page.locator('#invite-role').selectOption('viewer');
  await click('Create invitation link');
  const url=await page.getByLabel('Share this invitation').inputValue();
  const last=page.locator('.invitation-row').last();
  await expect(last).toContainText('Viewer');
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.copied=text}}));
  await last.getByText('Copy link').click();
  expect(await page.evaluate(()=>window.copied)).toBe(url);
  await last.getByText('Revoke invitation').click();
  await dialog.getByText('Revoke invitation',{exact:true}).click();
  await expect(last).toContainText('Revoked');
  expect((await join(reader,{token:url.split('/').at(-1)})).error).toBeTruthy();
  await click('Manage members');
  const role=page.getByLabel('Access level for Writer');
  await role.selectOption('viewer');
  await expect(dialog).toContainText('Contributor to Viewer');
  await click('Keep current access');
  await expect(role).not.toHaveAttribute('aria-busy','true');
  await expect(role).toHaveValue('editor');
  await role.selectOption('viewer');
  await click('Change access');
  await expect(role).toHaveValue('viewer');
  expect((await writer.client.from('recipes').insert({...base,title:'Denied'})).error).toBeTruthy();
  await page.locator('.access-row').filter({hasText:'Writer'}).getByText('Remove member').click();
  await expect(dialog.getByText('Keep member')).toBeFocused();
  await dialog.getByText('Remove member',{exact:true}).click();
  await expect(page.locator('.access-row')).toHaveCount(2);
  await guest.bringToFront();
  await guest.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await expect(guest.locator('main h1')).toHaveText('Cookbook unavailable');
  expect(await people(writer,a)).toEqual([]);
  const draft=await ok(writer.client.from('recipes').select().eq('cookbook_id',a.id).single());
  expect((await writer.client.from('recipes').update({status:'published'}).eq('id',draft.id)).error).toBeTruthy();
  await guest.goto('/#drafts');
  await expect(guest.locator('.personal-results')).toContainText('Unassigned recipes');
  await expect(guest.locator('.personal-card')).toContainText('Hidden draft');
  await expect(guest.locator('[data-tab=published]')).toHaveText('Published (0)');
  await guest.locator('.personal-filters input').fill('BANANAS');
  await expect(guest.locator('.personal-card')).toHaveCount(1);
  await guest.getByText('Delete draft',{exact:true}).click();
  await guest.getByText('Keep draft',{exact:true}).click();
  await expect(guest.locator('dialog')).toHaveCount(0);
  await expect(guest.locator('.personal-card')).toHaveCount(1);
  await guest.getByText('Delete draft',{exact:true}).click();
  await guest.getByRole('dialog').getByText('Delete draft',{exact:true}).click();
  await expect(guest.locator('.personal-card')).toHaveCount(0);
  expect(await ok(writer.client.from('recipes').select().eq('id',draft.id))).toEqual([]);
  await page.bringToFront();
  await visit(page,b);
  await page.getByLabel('Cookbook options').click();
  await click('Leave cookbook');
  await dialog.getByText('Leave cookbook',{exact:true}).click();
  await expect(page.locator('.welcome h1')).toBeVisible();
  expect(await people(owner,b)).toEqual([]);
  await page.goto('/#my-recipes/published');
  await expect(page.locator('.personal-card h3')).toHaveText(['Brownies']);
  await click('Remove recipe');
  await expect(dialog).toContainText(a.name);
  await click('Keep recipe');
  await expect(page.locator('dialog')).toHaveCount(0);
  await page.route('**/rest/v1/recipes?*',route=>route.request().method()==='DELETE'?route.abort():route.continue());
  await click('Remove recipe');
  await dialog.getByText('Remove recipe',{exact:true}).click();
  await expect(page.locator('#problem')).toContainText('Your recipe is still here');await click('Dismiss message');
  await expect(page.locator('.personal-card h3')).toHaveText(['Brownies']);
  await page.unroute('**/rest/v1/recipes?*');
  await click('Remove recipe');
  await dialog.getByText('Remove recipe',{exact:true}).click();
  await expect(page.locator('.personal-card')).toHaveCount(0);
  await visit(page,a);
  await expect(page.locator('.recipe-card').filter({hasText:'Cupcake'})).toContainText('Writer');
  await page.getByRole('link',{name:'Settings'}).click();
  await click('Delete this cookbook');
  await expect(dialog).toContainText('1 recipe');
  await expect(dialog.getByText('Keep cookbook')).toBeFocused();
  await click('Keep cookbook');
  expect((await owner.client.rpc('delete_confirmed_cookbook',{book:a.id,expected_count:2,expected_name:a.name})).error).toBeTruthy();
  await click('Delete this cookbook');
  await dialog.getByText('Delete this cookbook',{exact:true}).click();
  await expect(page.locator('.welcome h1')).toBeVisible();
  expect(await ok(owner.client.from('cookbooks').select().eq('id',a.id))).toEqual([]);
  expect(await people(reader,b)).toHaveLength(1);
 }finally{
  await guest.close();
  await owner.client.from('cookbooks').delete().eq('id',a.id);
  await reader.client.from('cookbooks').delete().eq('id',b.id);
 }
});

test('profile saves independently and grocery changes reach a second shopper in place',async({page},info)=>{
 const ok=async q=>{const {data,error}=await q;expect(error?.message).toBeUndefined();return data;};
 const [owner,shopper,outside]=await Promise.all(['Grocer','Shopper','Outside'].map(account));
 const book=await ok(owner.client.from('cookbooks').insert({owner_id:owner.id,name:'Pantry'}).select().single());
 const button=name=>page.getByRole('button',{name,exact:true});
 const nav=name=>page.locator('.dock-nav').getByText(name,{exact:true});
 let avatar;
 try{
  const link=await ok(owner.client.from('invites').insert({cookbook_id:book.id,role:'editor'}).select().single());
  await ok(shopper.client.rpc('accept_invite',{invite_token:link.token}));
  const base={cookbook_id:book.id,categories:['Dinner'],ingredients:['1 egg'],steps:['Mix.'],author_id:shopper.id,status:'published'};
  await ok(shopper.client.from('recipes').insert([{...base,title:'Eggs'},{...base,title:'Hidden',status:'draft'}]));
  await ok(owner.client.from('recipes').insert({...base,author_id:owner.id,title:'Another',source_author:'Shopper'}));
  await signIn(page,shopper);
  await page.locator('.profile-link').click();
  await expect(page.locator('.profile-stats strong')).toHaveText(['1','1']);
  await button('Edit profile').click();
  await page.getByLabel('Display name').fill('Happy Shopper');
  await page.getByLabel('About me',{exact:true}).fill('I like baking.');
  await page.getByLabel('Country',{exact:true}).fill('Canada');
  await page.locator('#avatar-file').setInputFiles('public/assets/poutine.jpg');
  await expect(page.locator('#profile-form img')).toBeVisible();
  await page.getByText('Cooking preferences',{exact:true}).click();
  await page.getByRole('radio',{name:/Home/}).check();
  await button('Save preferences').click();
  await expect(page.locator('#notice')).toHaveText('Cooking preferences saved.');
  const self=()=>ok(shopper.client.from('profiles').select().eq('id',shopper.id).single());
  expect(await self()).toMatchObject({name:'Shopper',measurements:'kitchen',bio:''});
  await nav('Groceries').click();
  await expect(button('Keep editing')).toBeFocused();
  await button('Keep editing').click();
  await expect(page.getByLabel('Display name')).toHaveValue('Happy Shopper');
  await button('Save profile').click();
  await expect(page.locator('.profile-hero')).toContainText('Canada');
  await expect(page.locator('.profile-link img')).toBeVisible();
  expect(await page.locator('.profile-hero img').evaluate(img=>Math.max(img.naturalWidth,img.naturalHeight))).toBe(512);
  const saved=await self();avatar=saved.avatar_path;
  expect(saved).toMatchObject({country:'CA',measurements:'kitchen',bio:'I like baking.'});
  expect(avatar).toMatch(/\.webp$/);
  const people=await ok(owner.client.rpc('book_people',{book:book.id}));
  expect(people.find(p=>p.id===shopper.id)).toMatchObject({bio:'I like baking.'});
  expect(await ok(outside.client.rpc('book_people',{book:book.id}))).toEqual([]);
  expect(await ok(owner.client.from('profiles').update({bio:'No'}).eq('id',shopper.id).select())).toEqual([]);
  await page.getByText('Recipes shared',{exact:false}).click();
  await expect(page.locator('.personal-card h3')).toHaveText(['Eggs']);
  await ok(owner.client.from('groceries').insert(Array.from({length:22},(_,i)=>({cookbook_id:book.id,text:'List item '+i,aisle:'Pantry'}))));
  expect(await ok(outside.client.from('grocery_updates').select().eq('cookbook_id',book.id))).toEqual([]);
  await nav('Groceries').click();
  await expect(page.locator('.grocery-row')).toHaveCount(22);
  const input=page.getByLabel('Add an item');
  await input.fill('Keep this text');
  await page.evaluate(()=>{window.originalRow=document.querySelector('.grocery-row');window.originalInput=document.activeElement;});
  const before=await page.evaluate(()=>scrollY);
  const added=await ok(owner.client.from('groceries').insert({cookbook_id:book.id,text:'Bananas',aisle:'Produce'}).select().single());
  await expect(page.locator('.grocery-row')).toHaveCount(23,{timeout:8000});
  expect(await page.evaluate(()=>window.originalRow.isConnected&&document.activeElement===window.originalInput)).toBe(true);
  await expect(input).toHaveValue('Keep this text');
  expect(await page.evaluate(()=>scrollY)).toBeGreaterThanOrEqual(before-1);
  await ok(owner.client.from('groceries').update({checked:true}).eq('id',added.id).select('checked').single());
  await expect(page.locator('#grocery-count')).toHaveText('1 of 23 in the bag');
  await ok(owner.client.from('groceries').delete().eq('id',added.id));
  await expect(page.locator('.grocery-row')).toHaveCount(22);
  await expect(input).toBeFocused();
  await nav('Cookbooks').click();await button('Keep editing').click();
  await button('Add').click();
  await expect(input).toHaveValue('');
  await expect(page.locator('.grocery-list')).toContainText('Keep this text');
  await expect(page.locator('#save-state')).toHaveText('Saved');
  await page.screenshot({path:info.outputPath('groceries.png')});
  await nav('Cookbooks').click();await expect(page.locator('.welcome')).toBeVisible();
 }finally{
  await shopper.client.from('profiles').update({avatar_path:null}).eq('id',shopper.id);
  if(avatar)await shopper.client.storage.from('avatars').remove([avatar]);
  await owner.client.from('cookbooks').delete().eq('id',book.id);
 }
});
