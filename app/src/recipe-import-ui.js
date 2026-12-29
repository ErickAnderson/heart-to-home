import {escapeHTML as e} from './domain.js';

export const importFailure='We couldn’t automatically import this recipe from the website. You can still add it by pasting the recipe text or entering the details below.';

export function sourceCredit(recipe){
 let url;
 try{url=new URL(recipe.source_url);}catch{return '';}
 if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return '';
 const website=recipe.source_name||url.hostname.replace(/^www\./,'');
 return `<p class="source-credit"><a href="${e(url.href)}" rel="noopener noreferrer" target="_blank">Source: ${e(website)}${recipe.source_author?', recipe by '+e(recipe.source_author):''}</a></p>`;
}

export function offerFallback(form,url,status){
 status.textContent=importFailure;
 const paste=document.querySelector('#paste-recipe');
 paste.open=true;
 paste.querySelector('summary').textContent='Paste recipe text';
 form.elements.source_url.value=url;
 form.dataset.failedUrl=url;
 if(form.elements.servings.value===form.elements.servings.defaultValue)form.elements.servings.value='';
 status.scrollIntoView({block:'center'});
}

export function highlightMissing(form){
 const summary=document.createElement('p');
 summary.className='review-summary';
 summary.setAttribute('role','status');
 form.prepend(summary);
 function update(){
  const fields=new Set();
  function mark(el,name,missing=!el.value.trim()){
   el.classList.toggle('needs-review',missing);
   if(missing)fields.add(name);
  }
  for(const [field,name] of Object.entries({title:'recipe name',servings:'yield',minutes:'total time',
    prep_minutes:'prep time',cook_minutes:'cook time',steps:'instructions',tags:'tags'})){
   mark(form.elements[field],name);
  }
  mark(form.querySelector('.category-picker'),'categories',!form.querySelector('[name=categories]:checked'));
  for(const input of form.querySelectorAll('[data-part=ingredient],[data-part=amount]')){
   mark(input,input.dataset.part==='ingredient'?'ingredients':'amounts');
  }
  summary.hidden=!fields.size;
  summary.textContent=fields.size?'Check the highlighted fields for missing '+[...fields].join(', ')+'. Times, tags and amounts are optional.':'';
 }
 update();
 form.addEventListener('input',update);
 form.addEventListener('change',update);
 form.addEventListener('click',event=>{
  if(event.target.closest('[data-action]'))queueMicrotask(update);
 });
}
