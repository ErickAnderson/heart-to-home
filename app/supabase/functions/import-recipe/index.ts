import {createClient} from 'npm:@supabase/supabase-js@2';
import {recipeFromHTML} from '../../../src/import-parser.js';
// The fetcher intentionally accepts known recipe publishers only. No arbitrary-host proxy.
const publishers=['ohsheglows.com','allrecipes.com','bbcgoodfood.com','sallysbakingaddiction.com','budgetbytes.com','recipetineats.com','minimalistbaker.com','seriouseats.com','foodnetwork.com'];
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json'};
function allowed(raw:string){const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port||!publishers.some(h=>u.hostname===h||u.hostname==='www.'+h))throw Error('This recipe website is not supported yet. Try Oh She Glows, Allrecipes, BBC Good Food, Sally’s Baking Addiction, Budget Bytes, RecipeTin Eats, Minimalist Baker, Serious Eats or Food Network, or paste the recipe text.');return u;}
Deno.serve(async request=>{if(request.method==='OPTIONS')return new Response('ok',{headers});try{
 if(request.method!=='POST')return new Response(JSON.stringify({error:'Use POST.'}),{status:405,headers});
 const authorization=request.headers.get('Authorization')||'';
 const client=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:authorization}},auth:{persistSession:false}});
 const {data,error}=await client.auth.getUser();if(error||!data.user)return new Response(JSON.stringify({error:'Sign in to import recipes.'}),{status:401,headers});
 const input=await request.text();if(input.length>4096)throw Error('Recipe link is too long.');let current=allowed(JSON.parse(input).url);let response;
 for(let redirects=0;redirects<=3;redirects++){
 response=await fetch(current,{redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'Accept':'text/html','User-Agent':'HeartToHome-RecipeImport/1.0'}});
 if([301,302,303,307,308].includes(response.status)){const next=response.headers.get('location');await response.body?.cancel();if(!next)throw Error('The recipe page redirected without a destination.');current=allowed(new URL(next,current).href);continue;}break;
 }
 if(!response?.ok)throw Error('The website could not be read. Paste its recipe text or upload a file instead.');
 if(!response.headers.get('content-type')?.includes('text/html'))throw Error('That link is not a recipe webpage.');
 const reader=response.body!.getReader();let size=0;const chunks=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2000000)throw Error('Recipe page is too large. Paste the recipe text instead.');chunks.push(value);}}finally{await reader.cancel();}
 const bytes=new Uint8Array(size);let offset=0;for(const part of chunks){bytes.set(part,offset);offset+=part.length;}
 const recipe=recipeFromHTML(new TextDecoder().decode(bytes),current.href);
 return new Response(JSON.stringify({recipe}),{headers});
 }catch(error){return new Response(JSON.stringify({error:error instanceof Error?error.message:'Import failed. You can still enter the recipe by hand.'}),{status:400,headers});}});
