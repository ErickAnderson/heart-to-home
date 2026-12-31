import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createClient} from '@supabase/supabase-js';
const enabled=process.env.TEST_BACKEND==='1';
test('real Auth + database enforce author ownership, private drafts, sharing and stable slugs',{skip:!enabled},async()=>{
 const status=JSON.parse(execFileSync('supabase',['status','-o','json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
 const client=()=>createClient(status.API_URL,status.ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const clients=[client(),client(),client()];const suffix=Date.now();const users=[];
 for(let i=0;i<3;i++){const {data,error}=await clients[i].auth.signUp({email:`hth-test-${suffix}-${i}@example.com`,password:'Local-test-password-2026',options:{data:{name:['Keeper','Author','Other'][i]}}});assert.ifError(error);assert.ok(data.session,'Local email confirmations must be off for this test');users.push(data.user);}
 const [keeper,author,other]=clients;
 const result=async promise=>{const {data,error}=await promise;assert.ifError(error);return data;};
 const book=await result(keeper.from('cookbooks').insert({name:'RLS test '+suffix,owner_id:users[0].id}).select().single());
 try{
  for(const c of [author,other]){const invite=await result(keeper.from('invites').insert({cookbook_id:book.id,role:'editor'}).select().single());await result(c.rpc('accept_invite',{invite_token:invite.token}));}
  const base={categories:['Dinner'],tags:['Vegetarian'],cookbook_id:book.id,author_id:users[1].id,title:'Brazilian brigadeiro',ingredients:[{ingredient:'butter',amount:'100',unit:'g',notes:'softened'}],steps:['Cook carefully.'],servings:4};
  assert.ok((await keeper.from('app_admins').insert({user_id:users[0].id})).error);
  assert.ok((await keeper.from('recipe_categories').insert({name:'Sneaky'})).error);
  assert.ok((await keeper.rpc('add_recipe_category',{category_name:'Sneaky'})).error);
  for(const categories of [[],['dinner'],['Dinner','healthy'],[null]]){
   const {error}=await author.from('recipes').insert({...base,categories});
   assert.match(error?.message,/category from the list/);
  }
  for(const tags of [['x'.repeat(31)],Array.from({length:11},(_,i)=>String(i))]){
   const {error}=await author.from('recipes').insert({...base,tags});
   assert.match(error?.message,/tag/i);
  }
  const published=await result(author.from('recipes').insert(base).select().single());assert.equal(published.slug.startsWith('brazilian-brigadeiro'),true);
  assert.ok((await author.from('recipes').update({categories:[]}).eq('id',published.id)).error);
  const duplicate=await result(author.from('recipes').insert({...base,categories:['Dinner','Lunch','Dinner'],tags:[' vegetarian ', ' Quick   meals ','QUICK meals']}).select().single());
  assert.deepEqual(duplicate.categories,['Lunch','Dinner']);
  assert.deepEqual(duplicate.tags,['Vegetarian','Quick meals']);
  assert.notEqual(duplicate.slug,published.slug);const hiddenBook=await result(other.from('cookbooks').insert({name:'Unrelated private book',owner_id:users[2].id}).select().single());try{const privateCopy=await result(other.from('recipes').insert({...base,cookbook_id:hiddenBook.id,author_id:users[2].id}).select().single());assert.notEqual(privateCopy.slug,published.slug,'Slug collisions also work across private cookbooks');}finally{await other.from('cookbooks').delete().eq('id',hiddenBook.id);}
  for(const c of [keeper,other]){const edited=await result(c.from('recipes').update({title:'Forbidden edit'}).eq('id',published.id).select());assert.equal(edited.length,0,'Only author may edit, including when the other user is admin');}
  const changed=await result(author.from('recipes').update({title:'Renamed recipe'}).eq('id',published.id).select().single());assert.equal(changed.slug,published.slug,'Renaming preserves existing links');
  const forged=await author.from('recipes').update({author_id:users[0].id}).eq('id',published.id);assert.ok(forged.error,'Author cannot be reassigned');
  const partial=await result(author.from('recipes').insert({...base,title:'',categories:[],servings:null,
   source_url:'https://example.org/recipe',source_author:'Recipe writer',status:'draft'}).select().single());
  assert.equal(partial.servings,null);
  assert.equal((await result(keeper.from('recipes').select().eq('id',partial.id))).length,0);
  for(const changes of [{categories:['unknown']},{status:'published',title:'Test',servings:1},
   {status:'published',title:'Test',categories:['Lunch'],steps:['  ']}]){
   assert.ok((await author.from('recipes').update(changes).eq('id',partial.id)).error);
  }
  const optional=await result(author.from('recipes').insert({...base,servings:null,status:'published',title:'Optional yield',categories:['Lunch'],ingredients:[{ingredient:'Salt',amount:'',unit:''}]}).select().single());
  assert.equal(optional.servings,null);
  await result(author.from('recipes').delete().eq('id',optional.id));
  const draft=await result(author.from('recipes').insert({...base,title:'Private import',status:'draft'}).select().single());
  for(const c of [keeper,other,client()]){const data=await result(c.from('recipes').select().eq('id',draft.id));assert.equal(data.length,0,'Private drafts are visible only to uploader');}
  const notDeleted=await result(keeper.from('recipes').delete().eq('id',draft.id).select());assert.equal(notDeleted.length,0,'Admin cannot access private drafts');
  const link=await result(keeper.from('recipe_links').insert({recipe_id:published.id}).select().single());const anonymous=client();
  const shared=await result(anonymous.rpc('shared_recipe',{link_token:link.token}));assert.equal(shared.title,'Renamed recipe');assert.equal(shared.slug,published.slug);assert.equal(shared.author,'Author');assert.equal(shared.status,undefined);assert.deepEqual(shared.categories,['Dinner']);assert.deepEqual(shared.tags,['Vegetarian']);
  const deniedDraftShare=await keeper.from('recipe_links').insert({recipe_id:draft.id});assert.ok(deniedDraftShare.error);
  const readDraft=await result(author.from('recipes').select().eq('id',draft.id).single());assert.equal(readDraft.status,'draft');
  const nowPublished=await result(author.from('recipes').update({status:'published'}).eq('id',draft.id).select().single());assert.equal(nowPublished.status,'published');assert.equal((await result(other.from('recipes').select().eq('id',draft.id))).length,1);
  const changeRole=(c,role)=>result(c.from('members').update({role}).eq('cookbook_id',book.id).eq('user_id',users[1].id).select());
  assert.equal((await changeRole(other,'viewer')).length,0);
  assert.equal((await changeRole(keeper,'viewer'))[0].role,'viewer');
  assert.equal((await result(author.from('recipes').update({title:'No edit'}).eq('id',published.id).select())).length,0);
  assert.equal((await result(author.from('recipes').delete().eq('id',published.id).select())).length,0);
  assert.ok((await author.from('recipes').insert(base)).error);
  assert.equal((await changeRole(keeper,'editor'))[0].role,'editor');
  const count=await result(keeper.rpc('cookbook_delete_count',{book:book.id}));
  assert.equal(count,4);
  const permanent=await result(keeper.from('invites').insert({cookbook_id:book.id,role:'viewer'}).select().single());
  assert.equal(permanent.expires_at,'infinity');
  await result(keeper.from('invites').delete().eq('id',permanent.id));
  assert.ok((await other.rpc('accept_invite',{invite_token:permanent.token})).error);
  assert.equal((await result(other.rpc('admin_published_recipes'))).length,0);
  assert.ok((await other.rpc('admin_delete_published',{recipe:duplicate.id})).error);
  const deniedDelete=await result(other.from('recipes').delete().eq('id',published.id).select());assert.equal(deniedDelete.length,0);
  assert.equal((await result(keeper.from('recipes').delete().eq('id',published.id).select())).length,1,'Admin may delete published recipes');
  assert.equal((await result(author.from('recipes').delete().eq('id',draft.id).select())).length,1,'Owner may delete own recipe');
  await result(other.from('members').delete().eq('cookbook_id',book.id).eq('user_id',users[2].id));
  assert.equal((await result(other.from('recipes').select().eq('id',duplicate.id))).length,0);
  const sql=statement=>execFileSync('supabase',['db','query','--yes',statement],{stdio:'pipe'});
  sql(`insert into public.app_admins values ('${users[2].id}')`);
  try{
   const visible=await result(other.rpc('admin_published_recipes').eq('id',duplicate.id));
   assert.equal(visible.length,1);
   assert.equal(visible[0].recipe.import_text,undefined);
   assert.equal((await result(other.rpc('admin_published_recipes').eq('id',partial.id))).length,0);
   assert.ok((await other.rpc('admin_delete_published',{recipe:partial.id})).error);
   assert.equal((await result(other.from('recipes').update({title:'No edit'}).eq('id',duplicate.id).select())).length,0);
   await result(other.rpc('admin_delete_published',{recipe:duplicate.id}));
   assert.equal((await result(author.from('recipes').select().eq('id',duplicate.id))).length,0);
  }finally{sql(`delete from public.app_admins where user_id='${users[2].id}'`);}
 }finally{await keeper.from('cookbooks').delete().eq('id',book.id);for(const c of clients)await c.auth.signOut();}
});
