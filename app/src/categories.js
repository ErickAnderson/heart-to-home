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
 const aliases=new Map(Object.entries({brekkie:'breakfast',brunch:'breakfast',dinners:'dinner',mains:'dinner',
  starters:'appetizers',entrees:'appetizers',appetisers:'appetizers',snacks:'appetizers',side:'sides','side dish':'sides',
  dessert:'desserts',sweets:'desserts',baking:'desserts',drink:'drinks',beverages:'drinks',smoothies:'drinks'}));
 const tags=recipe.tags||[],legacyKey=t=>aliases.get(key(t))||key(t),ids=tags.map(legacyKey);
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

export function suggestCategories(recipe,names){
 const source=[recipe.title,...(recipe.tags||[])].join(' ');
 const clues={Desserts:/\b(cookies?|cakes?|desserts?|brownies|pudding|ice cream|biscuits?)\b/i,
  Breakfast:/\b(breakfast|pancakes?|oatmeal|granola)\b/i,Drinks:/\b(drinks?|smoothies?|lemonade|cocktails?)\b/i,
  Appetizers:/\b(appeti[sz]ers?|starters?)\b/i,Sides:/\bside dish\b/i};
 return names.filter(name=>clues[name]?.test(source)||source.toLowerCase().split(/\s+/).includes(name.toLowerCase()));
}
export function suggestTags(input,recipes){
 const known=new Map();
 for(const r of recipes)for(const tag of r.tags||[])known.set(key(tag),tag);
 const list=document.createElement('div');
 list.className='tag-suggestions';
 input.closest('label').after(list);
 input.addEventListener('input',()=>{
  list.replaceChildren();
  const tags=input.value.split(','),query=key(tags.pop());
  if(!query||tags.length>=10)return;
  const selected=tags.map(key);
  for(const [id,tag] of known){
   if(!id.includes(query)||selected.includes(id))continue;
   const button=document.createElement('button');
   button.type='button';button.className='btn btn-outline';
   button.innerHTML=icon('plus')+e(tag);
   button.onclick=()=>{input.value=[...tags.map(clean),tag,''].join(', ');input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();};
   list.append(button);
   if(list.children.length>=6)break;
  }
 });
}
