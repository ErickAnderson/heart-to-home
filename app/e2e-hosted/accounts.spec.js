import {sites} from '../tests/recipe-sites.js';
import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createClient} from '@supabase/supabase-js';
const env=Object.fromEntries(readFileSync('.env.hosted','utf8').split('\n').filter(line=>line.includes('=')).map(line=>[line.slice(0,line.indexOf('=')),line.slice(line.indexOf('=')+1)]));
const url=env.VITE_SUPABASE_URL,key=env.VITE_SUPABASE_PUBLISHABLE_KEY,ref=new URL(url).hostname.split('.')[0];
if(readFileSync('supabase/.temp/project-ref','utf8').trim()!==ref)throw Error('Hosted test URL must match the linked Supabase project.');
const client=()=>createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const ok=async promise=>{const {data,error}=await promise;expect(error?.message).toBeUndefined();return data;};
test('hosted password accounts, family privacy, invitations, imports and persistence',async({page,browser},testInfo)=>{
 const tag='hth-setup-'+randomUUID(),password='Test-'+randomUUID()+'-aA9!',clients=[client(),client(),client()],users=[],uploads=[];let book;
 const secondContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const second=await secondContext.newPage();
 try{
  for(let i=0;i<clients.length;i++){
   const data=await ok(clients[i].auth.signUp({email:`${tag}-${i}@example.com`,password,options:{data:{name:['Setup Keeper','Setup Member','Setup Outsider'][i]}}}));
   if(data.user)users.push(data.user);expect(data.session,'Signup must work without email confirmation').toBeTruthy();
  }
  const [keeper,member,outsider]=clients;
  // Exercise the actual hosted app rather than a browser-only identity.
  await page.goto(process.env.E2E_LIVE_URL||'/');await expect(page.locator('#auth-form')).toBeVisible();await expect(page.getByRole('button',{name:'Continue with Google'})).toHaveCount(0);await expect(page.getByRole('button',{name:'Forgot password?'})).toHaveCount(0);
  await page.getByLabel('Email',{exact:true}).fill(users[0].email);await page.getByLabel('Password',{exact:true}).fill(password);await page.locator('#auth-form').getByRole('button',{name:'Sign in',exact:true}).click();await page.getByRole('button',{name:'Create a cookbook'}).click();await expect(page.locator('#new-book')).toBeVisible();
  await page.getByLabel('Cookbook name',{exact:true}).fill(tag);await page.getByRole('button',{name:'Create cookbook',exact:true}).click();await expect(page.locator('.book-heading h1')).toHaveText(tag);book=(await ok(keeper.from('cookbooks').select().eq('name',tag).single()));
  expect(await ok(outsider.from('cookbooks').select().eq('id',book.id))).toHaveLength(0);
  await page.getByRole('link',{name:'My profile'}).click();await page.getByText('Edit profile').click();await page.getByLabel('City or town').fill('Indaiatuba');await page.getByLabel('Country',{exact:true}).fill('Brazil');await page.getByRole('button',{name:'Save profile',exact:true}).click();await page.getByText('My account',{exact:true}).click();await expect(page.locator('#notice')).toHaveText('Your profile has been updated.');await page.reload();await page.getByText('Edit profile').click();await expect(page.getByLabel('City or town')).toHaveValue('Indaiatuba');
  await page.goto(page.url().split('#')[0]+'#book/'+book.id+'/settings');await page.getByRole('button',{name:'Invitations'}).click();await page.getByRole('button',{name:'Create invitation link',exact:true}).click();const inviteURL=await page.getByLabel('Share this invitation').inputValue();
  await second.goto(inviteURL);await second.getByLabel('Email',{exact:true}).fill(users[1].email);await second.getByLabel('Password',{exact:true}).fill(password);await second.locator('#auth-form').getByRole('button',{name:'Sign in',exact:true}).click();await expect(second.locator('.book-heading h1')).toHaveText(tag);
  await page.getByRole('link',{name:'Add recipe',exact:true}).click();await page.getByRole('checkbox',{name:'Dinner',exact:true}).check();await page.locator('#recipe-form details.panel:not([open]) > summary').first().click();await page.getByLabel('Tags (optional)').fill('freaky, healthy, naughty, HEALTHY');await page.getByLabel('Recipe name',{exact:true}).fill('Hosted setup recipe');await page.locator('[data-part=ingredient]').fill('flour');await page.locator('[data-part=amount]').fill('120');await page.locator('[data-part=unit]').selectOption('g');await page.getByLabel('Instructions',{exact:true}).fill('Mix.\nBake at 180°C.');await page.getByRole('button',{name:'Publish recipe',exact:true}).click();await expect(page.locator('h1')).toHaveText('Hosted setup recipe');const recipeURL=page.url();
  const recipe=await ok(keeper.from('recipes').select().eq('cookbook_id',book.id).eq('title','Hosted setup recipe').single());
  expect(recipe.categories).toEqual(['Dinner']);
  expect(recipe.tags).toEqual(['freaky','healthy','naughty']);
  expect((await keeper.from('recipes').update({categories:['healthy']}).eq('id',recipe.id)).error?.message).toContain('category from the list');
  await expect(page.locator('.recipe-labels span')).toHaveText(['Dinner','freaky','healthy','naughty']);
  await page.getByRole('link',{name:'Cookbook',exact:true}).click();
  await expect(page.locator('.categories [data-category=dinner]')).toBeVisible();
  await expect(page.locator('.categories')).not.toContainText(/freaky|healthy|naughty/);
  await page.getByRole('link',{name:'All cookbooks'}).click();
  await page.getByRole('searchbox').fill('NAUGHTY');
  await expect(page.locator('.recipe-card')).toHaveCount(1);
  await page.locator('.recipe-card a').click();
  await expect(page.locator('h1')).toHaveText(recipe.title);
  expect(await ok(outsider.from('recipes').select().eq('id',recipe.id))).toHaveLength(0);expect(await ok(member.from('recipes').update({title:'Forbidden'}).eq('id',recipe.id).select())).toHaveLength(0);
  await second.goto(recipeURL);await expect(second.locator('h1')).toHaveText('Hosted setup recipe');await expect(second.getByRole('link',{name:'Edit recipe',exact:true})).toHaveCount(0);await second.getByLabel('Leave a comment').fill('Hosted comment check');await second.getByRole('button',{name:'Post comment',exact:true}).click();await expect(second.locator('.comment')).toContainText('Hosted comment check');await page.reload();await expect(page.locator('.comment')).toContainText('Hosted comment check');
  await page.getByRole('button',{name:'Add to groceries',exact:true}).click();await expect(page.locator('.grocery-list')).toContainText('120 g flour');
  const draft=await ok(member.from('recipes').insert({categories:['Desserts'],cookbook_id:book.id,author_id:users[1].id,title:'Private hosted draft',status:'draft'}).select().single());expect(await ok(keeper.from('recipes').select().eq('id',draft.id))).toHaveLength(0);
  const otherRecipe=await ok(member.from('recipes').insert({categories:['Desserts'],cookbook_id:book.id,author_id:users[1].id,title:'Member recipe',ingredients:[{ingredient:'egg',amount:'1',unit:'whole',notes:''}],steps:['Cook.']}).select().single());expect(await ok(keeper.from('recipes').update({title:'Forbidden admin edit'}).eq('id',otherRecipe.id).select())).toHaveLength(0);
  for(const [bucket,folder] of [['avatars',users[0].id],['recipes',book.id]]){
   const path=folder+'/'+tag+'.png';await ok(keeper.storage.from(bucket).upload(path,readFileSync('public/assets/app-icon-192.png'),{contentType:'image/png'}));uploads.push({bucket,path});await ok(keeper.storage.from(bucket).createSignedUrl(path,60));expect((await outsider.storage.from(bucket).createSignedUrl(path,60)).error).toBeTruthy();
  }
  if(process.env.E2E_IMPORT_SITES){
   test.setTimeout(240000);
   for(const [source,title] of sites){
    await page.getByRole('link',{name:'Add recipe',exact:true}).click();
    await page.getByRole('radio',{name:/Import a recipe/}).check();await page.locator('#website-recipe summary').click();await page.locator('#import-url').fill(source);
    await page.getByRole('button',{name:'Import recipe'}).click();
    await expect(page.locator('h1'),source).toHaveText('Review your recipe',{timeout:30000});
    const imported=await ok(keeper.from('recipes').select().eq('cookbook_id',book.id).eq('source_url',source).single());
    expect(imported.title).toMatch(title);
    expect(imported.status).toBe('draft');
    expect(imported.source_author).toBeTruthy();
    expect(imported.ingredients.length).toBeGreaterThan(0);
    expect(imported.steps.length).toBeGreaterThan(0);
    expect(imported.photo_path).toBeNull();
    expect(await ok(member.from('recipes').select().eq('id',imported.id))).toHaveLength(0);
    console.log(imported.source_name,imported.ingredients.length,imported.steps.length);
    await expect(page.getByLabel('Source link (optional)')).toHaveValue(source);
    await expect(page.getByLabel('Original recipe author (optional)')).toHaveValue(imported.source_author);
   }
  }else{
   const imported=await ok(keeper.functions.invoke('import-recipe',{body:{url:sites[0][0]}}));
   expect(imported.recipe.ingredients.length).toBeGreaterThan(2);
  }
  const anonymous=client();expect((await anonymous.functions.invoke('import-recipe',{body:{url:'https://ohsheglows.com/in-the-buff-smoothie-bowl/'}})).error).toBeTruthy();
  const link=await ok(keeper.from('recipe_links').insert({recipe_id:recipe.id}).select().single());const shared=await ok(anonymous.rpc('shared_recipe',{link_token:link.token}));expect(shared.title).toBe(recipe.title);expect(shared.author).toBe('Setup Keeper');expect(shared.city).toBeUndefined();
  await page.getByRole('link',{name:'My profile'}).click();await page.getByText('My account',{exact:true}).click();await page.getByRole('button',{name:'Sign out',exact:true}).click();await expect(page.locator('#auth-form')).toBeVisible();await page.getByLabel('Email',{exact:true}).fill(users[0].email);await page.getByLabel('Password',{exact:true}).fill(password);await page.locator('#auth-form').getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.locator('.profile-hero')).toBeVisible();await expect(page.getByLabel('City or town')).toHaveValue('Indaiatuba');await page.getByRole('link',{name:'Cookbooks',exact:true}).click();await page.locator('.cookbook-card').first().click();await expect(page.locator('.book-heading h1')).toHaveText(tag);await page.screenshot({path:testInfo.outputPath('hosted-account.png')});
 }finally{
  await secondContext.close();
  const cleanupErrors=[];
  for(const item of uploads)try{execFileSync('supabase',['storage','rm','--remote='+ref,'--experimental','--yes',`ss:///${item.bucket}/${item.path}`],{stdio:['ignore','pipe','pipe']});}catch(error){cleanupErrors.push(error.message);}
  if(book)try{await ok(clients[0].from('cookbooks').delete().eq('id',book.id));}catch(error){cleanupErrors.push(error.message);}
  for(const c of clients)await c.auth.signOut();
  if(users.length){const ids=users.map(u=>{if(!/^[0-9a-f-]{36}$/i.test(u.id))throw Error('Invalid test user ID');return "'"+u.id+"'";}).join(',');execFileSync('supabase',['db','query','--remote='+ref,'--yes',`delete from auth.users where id in (${ids})`],{stdio:['ignore','pipe','pipe']});}
  expect(cleanupErrors,'Temporary hosted test data must be cleaned up').toEqual([]);
 }
});
test('the signup screen creates a real account without confirmation email',async({page})=>{
 const email='hth-setup-'+randomUUID()+'@example.com',password='Test-'+randomUUID()+'-aA9!',auth=client();
 try{
  await page.goto(process.env.E2E_LIVE_URL||'/');await page.getByRole('button',{name:'Create account',exact:true}).click();await page.getByLabel('Your name',{exact:true}).fill('Setup Signup');await page.getByLabel('Email',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill(password);await page.locator('#auth-form').getByRole('button',{name:'Create account',exact:true}).click();await page.getByRole('button',{name:'Create a cookbook'}).click();await expect(page.locator('#new-book')).toBeVisible();
  const data=await ok(auth.auth.signInWithPassword({email,password}));expect(data.session).toBeTruthy();const profile=await ok(auth.from('profiles').select().eq('id',data.user.id).single());expect(profile.name).toBe('Setup Signup');
 }finally{
  await auth.auth.signOut();execFileSync('supabase',['db','query','--remote='+ref,'--yes',`delete from auth.users where email='${email}'`],{stdio:['ignore','pipe','pipe']});
 }
});
