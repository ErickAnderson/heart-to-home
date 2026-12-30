import {imageReview,partialImage} from './image-import.js';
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

function showPhotoChecks(form,review){
 const rows=[...form.querySelectorAll('.ingredient-editor-row')];
 // Example quantities and preparation notes can be mistaken for source facts.
 for(const input of form.querySelectorAll('[placeholder]'))input.removeAttribute('placeholder');
 const method=form.elements.steps;
 method.rows=Math.max(5,Math.min(24,method.value.split('\n').length+3));
 const fields=new Set(['title','yield_unit','servings','steps','minutes','cook_minutes','prep_minutes','source_author']);
 for(const [index,check] of review.checks.entries()){
  if(typeof check?.field!=='string'||typeof check.message!=='string')continue;
  const match=check.field.match(/^ingredients\[(\d+)\]\.(amount|unit|name|notes|section)$/);
  const row=match&&rows[Number(match[1])];
  const part=match?.[2]==='name'?'ingredient':match?.[2];
  const control=row?.querySelector('[data-part="'+part+'"]')||
   (fields.has(check.field)?form.elements[check.field]:null);
  const help=document.createElement('p');
  help.id='photo-check-'+index;
  help.className='photo-check';
  help.textContent=(check.message.startsWith('Please confirm')?'':'Please check. ')+check.message+(check.original?' Original wording — '+check.original:'');
  if(control){
   control.classList.add('needs-review');
   control.setAttribute('aria-describedby',[control.getAttribute('aria-describedby'),help.id].filter(Boolean).join(' '));
  }
  if(row)row.append(help);
  else if(control?.closest('.recipe-basics'))control.closest('.recipe-basics').append(help);
  else if(control)(control.closest('.field')||control).after(help);
  else form.querySelector('.review-guidance').append(help);
 }
}

export function highlightMissing(form,recipe){
 const file=/^\[(Image|File) review required\]/.test(recipe.import_text||'');
 const image=recipe.import_text?.startsWith('[Image review required]');
 const review=imageReview(recipe.import_text);
 const checks=file&&!review?reviewChecks(recipe):[];
 if(file){
  const guidance=document.createElement('div');guidance.className='review-guidance';
  guidance.innerHTML=review?'<p>Compare the draft with the original photo. Check any highlighted details before publishing.</p>':`<p>${image?'Check each highlighted amount and unit against your original. ':''}Confirm the suggested categories and tags before publishing.</p>`;
  for(const [name,text] of checks){
   const el=name==='units'?form.querySelector('[data-part=unit]'):form.elements[name],p=document.createElement('p');
   p.textContent=text;p.id='review-'+name+'-'+guidance.children.length;
   el.setAttribute('aria-describedby',p.id);
   guidance.append(p);
  }
  form.prepend(guidance);
  if(review)showPhotoChecks(form,review);
 }

 const summary=document.createElement('p');
 summary.className='review-summary';
 summary.setAttribute('role','status');
 form.prepend(summary);
 function update(){
  const fields=new Set();
  function mark(el,name,missing=!el.value.trim()){
   const flagged=review&&el.getAttribute('aria-describedby')?.includes('photo-check-');
   el.classList.toggle('needs-review',!!(flagged||missing));
   el.classList.toggle('optional-blank',missing&&!flagged&&['total time','prep time','cook time','tags','amounts'].includes(name));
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
  if(image&&!review)for(const el of form.querySelectorAll('[data-part=amount],[data-part=unit],[name=minutes],[name=cook_minutes],[name=prep_minutes]')){
   if(el.value)el.classList.add('needs-review');
  }
  summary.hidden=!fields.size&&!review?.partial;
  summary.textContent=file?partialImage:fields.size?'Check the highlighted fields for missing '+[...fields].join(', ')+'. Times, tags and amounts are optional.':'';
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
