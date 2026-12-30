import {escapeHTML as e} from './domain.js';
import {recipeFromText,structuredRecipe,reviewChecks} from './import-parser.js';
import {splitLegacyLabels} from './categories.js';

export const importFailure='We couldn’t automatically import this recipe from the website. You can still add it by pasting the recipe text or entering the details below.';

export function sourceCredit(recipe){
 let url;
 try{url=new URL(recipe.source_url);}catch{return '';}
 if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return '';
 const website=recipe.source_name||url.hostname.replace(/^www\./,'');
 return `<p class="source-credit"><a href="${e(url.href)}" rel="noopener noreferrer" target="_blank">Source: ${e(website)}${recipe.source_author?', recipe by '+e(recipe.source_author):''}</a></p>`;
}

export function offerFallback(form,url,status){
 status.dataset.tone='error';
 status.textContent=importFailure;
 const paste=document.querySelector('#paste-recipe');
 paste.open=true;
 form.elements.source_url.value=url;
 form.dataset.failedUrl=url;
 if(form.elements.servings.value===form.elements.servings.defaultValue)form.elements.servings.value='';
 status.scrollIntoView({block:'center'});
}

export function highlightMissing(form,recipe){
 const file=/^\[(Image|File) review required\]/.test(recipe.import_text||'');
 const image=recipe.import_text?.startsWith('[Image review required]');
 const checks=file?reviewChecks(recipe):[];
 if(file){
  const guidance=document.createElement('div');guidance.className='review-guidance';
  guidance.innerHTML=`<p>${image?'Check each highlighted amount and unit against your original. ':''}Confirm the suggested categories and tags before publishing.</p>`;
  for(const [name,text] of checks){
   const el=name==='units'?form.querySelector('[data-part=unit]'):form.elements[name],p=document.createElement('p');
   p.textContent=text;p.id='review-'+name+'-'+guidance.children.length;
   el.setAttribute('aria-describedby',p.id);
   guidance.append(p);
  }
  form.prepend(guidance);
 }

 const summary=document.createElement('p');
 summary.className='review-summary';
 summary.setAttribute('role','status');
 form.prepend(summary);
 function update(){
  const fields=new Set();
  function mark(el,name,missing=!el.value.trim()){
   el.classList.toggle('needs-review',missing);
   el.classList.toggle('optional-blank',missing&&['total time','prep time','cook time','tags','amounts'].includes(name));
   if(missing)fields.add(name);
  }
  for(const [field,name] of Object.entries({title:'recipe name',servings:'yield',minutes:'total time',
    prep_minutes:'prep time',cook_minutes:'cook time',steps:'instructions',tags:'tags'})){
   if(!file||['title','servings','steps'].includes(field))mark(form.elements[field],name);
  }
  mark(form.querySelector('.category-picker'),'categories',!form.querySelector('[name=categories]:checked'));
  for(const input of form.querySelectorAll('[data-part=ingredient],[data-part=amount]')){
   mark(input,input.dataset.part==='ingredient'?'ingredients':'amounts');
  }
  for(const [name] of checks){
   if(name==='units')form.querySelectorAll('[data-part=unit]').forEach(el=>el.classList.add('needs-review'));
   else if(name!=='source_author')form.elements[name].classList.add('needs-review');
  }
  if(image)for(const el of form.querySelectorAll('[data-part=amount],[data-part=unit],[name=minutes],[name=cook_minutes],[name=prep_minutes]')){
   if(el.value)el.classList.add('needs-review');
  }
  summary.hidden=!fields.size;
  summary.textContent=file?'We found some of your recipe. Please check the highlighted details before publishing.':fields.size?'Check the highlighted fields for missing '+[...fields].join(', ')+'. Times, tags and amounts are optional.':'';
 }
 update();
 form.addEventListener('input',update);
 form.addEventListener('change',update);
 form.addEventListener('click',event=>{
  if(event.target.closest('[data-action]'))queueMicrotask(update);
 });
}

export function parsePastedRecipe(text){
 return /^[\[{]/.test(text)?structuredRecipe(JSON.parse(text)):recipeFromText(text);
}

export async function readCookbook(source){
 if(source==='')throw Error('Paste your saved cookbook first.');
 if(!source)throw Error('Choose a cookbook file first.');
 let recipes;
 try{
  const text=typeof source==='string'?source:await source.text();
  recipes=JSON.parse(text)?.recipes;
 }catch{
  throw Error('We couldn’t read this copy. Try a cookbook downloaded from Heart to Home.');
 }
 if(!Array.isArray(recipes)||!recipes.length)throw Error('No recipes found. Choose a saved cookbook that contains recipes.');
 if(recipes.length>200)throw Error('You can import up to 200 recipes at a time.');
 try{
  return recipes.map(recipe=>splitLegacyLabels(structuredRecipe(recipe)));
 }catch{
  throw Error('We couldn’t read one of the recipes. Try downloading the cookbook again.');
 }
}
