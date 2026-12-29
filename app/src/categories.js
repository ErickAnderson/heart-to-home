import {escapeHTML as e} from './domain.js';
import {icon} from './icons.js';
import {featureDialog} from './feature-dialog.js';

export const initialCategories=['Breakfast','Lunch','Dinner','Appetizers','Sides','Desserts','Drinks'];
const clean=s=>s.trim().replace(/\s+/gu,' ');
const key=s=>clean(s).toLowerCase();

export function normalizeTags(values,existing=[]){
 const known=new Map(),tags=new Map();
 for(const tag of existing)if(!known.has(key(tag)))known.set(key(tag),clean(tag));
 for(const value of values){
  const id=key(value);
  if(!id||tags.has(id))continue;
  const tag=known.get(id)||clean(value);
  if([...tag].length>30)throw Error('Each tag can have up to 30 characters.');
  tags.set(id,tag);
 }
 if(tags.size>10)throw Error('Add up to 10 tags per recipe.');
 return [...tags.values()];
}

// Only old exports and local records used tags for both purposes.
export function splitLegacyLabels(recipe){
 if(Array.isArray(recipe.categories))return recipe;
 const tags=recipe.tags||[],legacyKey=t=>key(t)==='appetisers'?'appetizers':key(t),ids=tags.map(legacyKey);
 return {...recipe,categories:initialCategories.filter(name=>ids.includes(key(name))),
  tags:tags.filter(label=>!initialCategories.some(name=>key(name)===legacyKey(label)))};
}

export function categoryChoices(names,selected=[]){
 return names.map(name=>`<label><input type="checkbox" name="categories" value="${e(name)}" ${selected.includes(name)?'checked':''}><span>${e(name)}</span></label>`).join('');
}

export function categoryPicker(names,selected){
 return `<fieldset class="category-picker"><legend>Categories <span class="hint">· Choose one or more</span></legend>
  <div>${categoryChoices(names,selected)}</div></fieldset>`;
}

export function selectedCategories(form){
 return new FormData(form).getAll('categories');
}

export function chooseCategories(names,description){
 const dialog=featureDialog('Choose categories',`<p>${e(description)}</p>
  <form>${categoryPicker(names)}<button class="btn btn-primary">${icon('check')}Continue</button></form>`);
 return new Promise(resolve=>{
  dialog.addEventListener('close',()=>resolve(null),{once:true});
  dialog.querySelector('form').onsubmit=event=>{
   event.preventDefault();
   const choices=selectedCategories(event.target);
   if(!choices.length){
    dialog.querySelector('.feature-status').textContent='Choose at least one category.';
    return;
   }
   resolve(choices);
   dialog.close();
  };
 });
}

export function recipeLabels(recipe){
 const list=(label,values)=>values?.length?`<div class="recipe-labels"><strong>${label}</strong>${values.map(v=>`<span>${e(v)}</span>`).join('')}</div>`:'';
 return list('Categories',recipe.categories?.map(c=>c==='Appetisers'?'Appetizers':c))+list('Tags',recipe.tags);
}
