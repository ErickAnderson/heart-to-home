import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recipeFromHTML} from '../src/web-recipe.js';
import {publicPage,publicURL,publicAddress} from '../supabase/functions/import-recipe/public-page.js';
import {initialCategories} from '../src/categories.js';
import {sourceCredit} from '../src/recipe-import-ui.js';

const url='https://example.org/soup';
const parse=html=>recipeFromHTML(html,url,initialCategories);
const json=data=>`<script type="application/ld+json">${JSON.stringify(data)}</script>`;
const schema={'@type':'Recipe',name:'Soup',recipeIngredient:['salt','1 cup peas'],image:'https://example.org/photo.jpg'};
test('use Recipe graph references, categories and tags and supplement only missing fields',()=>{
 const result=parse(json({'@graph':[{'@id':'#a','@type':'Person',name:'Jo &amp; Sam'},
  {...schema,author:{'@id':'#a'},recipeCategory:['appetiser','Lunch'],keywords:'Quick, quick, weeknight',cookTime:'PT0M'}]})+
  '<div class="ingredients"><li>unrelated</li></div><h2>Method</h2><ol><li>Mix.</li></ol>');
 assert.deepEqual(result.categories,['Lunch','Appetizers']);
 assert.deepEqual(result.tags,['Quick','weeknight']);
 assert.equal(result.source_author,'Jo & Sam');
 assert.equal(result.source_name,'example.org');
 assert.equal(result.source_url,url);
 assert.equal(result.ingredients[0].amount,'');
 assert.equal(result.ingredients.length,2);
 assert.deepEqual(result.steps,['Mix.']);
 assert.equal(result.cook_minutes,0);
 assert.equal(result.prep_minutes,null);
 assert.equal(result.minutes,null);
 assert.equal(result.servings,null);
 assert.doesNotMatch(JSON.stringify(result),/photo\.jpg/);
 assert.match(sourceCredit(result),/Source: example.org, recipe by Jo &amp; Sam/);
 assert.equal(sourceCredit({source_url:'javascript:alert(1)'}),'');
});
test('microdata scopes, visible HTML fallback and genuinely partial recipes',()=>{
 const result=parse(`<article itemscope itemtype="https://schema.org/Recipe">
 <div itemprop="author" itemscope itemtype="https://schema.org/Person"><b itemprop="name">Sam</b></div>
 <h1 itemprop="name">Oats</h1><meta itemprop="recipeYield" content="2 servings">
 <time itemprop="prepTime" datetime="PT5M">five minutes</time>
 <span itemprop="recipeIngredient">1 cup oats</span>
 <ol itemprop="recipeInstructions"><li>Stir</li><li>Serve</li></ol></article>`);
 assert.deepEqual([result.title,result.source_author,result.prep_minutes,result.servings],['Oats','Sam',5,2]);
 assert.deepEqual(result.steps,['Stir','Serve']);
 assert.equal(result.ingredients[0].unit,'cup');
 const plain=parse('<article><h1>Pie</h1><p>Prep time: 10 minutes</p><p>Serves 3</p><h2>Ingredients</h2><ul><li>apples</li></ul></article>');
 assert.deepEqual(plain.steps,[]);
 assert.equal(plain.prep_minutes,10);
 assert.equal(plain.servings,3);
 assert.equal(plain.ingredients[0].ingredient,'apples');
 assert.doesNotMatch(sourceCredit(plain),/recipe by/);
 assert.equal(parse(json({'@type':'Recipe',recipeInstructions:['Mix.']})).title,'');
 assert.throws(()=>parse('<h1>Home page</h1>'));
 assert.equal(parse(json(schema).replace('Soup','Hot\nSoup')).title,'Hot Soup');
});
test('reject access restrictions even with recipe metadata',()=>{
 for(const markup of ['<main>Sign in to view the recipe</main>','<div class="paywall"></div>',
  '<form><input type="password"></form>',json({'@type':'Article',isAccessibleForFree:false})]){
  assert.throws(()=>parse(markup+json(schema)));
 }
});
test('check robot rules on every destination and stop before a blocked request',async()=>{
 const calls=[];
 const request=async u=>{
  calls.push(u.href);
  if(u.pathname==='/robots.txt')return {status:200,text:'User-agent: *\nDisallow: /blocked'};
  return {status:302,location:'https://other.example.org/blocked'};
 };
 await assert.rejects(publicPage(url,request));
 assert.deepEqual(calls,['https://example.org/robots.txt',url,'https://other.example.org/robots.txt']);
 for(const status of [401,403,429,500])await assert.rejects(publicPage(url,async()=>({status})));
 for(const host of ['127.0.0.1','169.254.169.254','localhost','[::1]','example.org:8080','user@example.org']){
  assert.throws(()=>publicURL('https://'+host));
 }
 for(const address of ['10.1.2.3','192.168.1.1','::1','fe80::1','::ffff:127.0.0.1'])assert.equal(publicAddress(address),false);
});
