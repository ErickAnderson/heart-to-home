import {createClient} from 'npm:@supabase/supabase-js@2';
import {recipeFromHTML} from '../../../src/web-recipe.js';
import {publicPage} from './public-page.js';

const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json'};
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
Deno.serve(async request=>{
 if(request.method==='OPTIONS')return new Response('ok',{headers});
 if(request.method!=='POST')return reply({error:'Use POST.'},405);
 try{
  const authorization=request.headers.get('Authorization')||'';
  const client=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:authorization}},auth:{persistSession:false}});
  const {data,error}=await client.auth.getUser();
  if(error||!data.user)return reply({error:'Sign in to import recipes.'},401);
  const input=await request.text();
  if(input.length>4096)throw Error('Length');
  const {url}=JSON.parse(input);
  const html=await publicPage(url);
  const {data:categories,error:categoryError}=await client.from('recipe_categories').select('name').order('id');
  if(categoryError)throw categoryError;
  return reply({recipe:recipeFromHTML(html,url,categories.map(c=>c.name))});
 }catch{
  return reply({error:'Unable to import this recipe.'},400);
 }
});
