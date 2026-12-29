// Server only. Parse inert HTML without running scripts or requesting page assets.
import {parseHTML} from 'linkedom';
import {cleanText,structuredRecipe} from './import-parser.js';

const list=value=>[value??[]].flat();
const hasType=(node,type)=>list(node?.['@type']).some(t=>String(t).split('/').pop()===type);
const valueOf=el=>cleanText(el?.getAttribute('content')??el?.getAttribute('datetime')??el?.textContent);
const values=(root,selector)=>Array.from(root.querySelectorAll(selector),valueOf).filter(Boolean);
const text=(root,selector)=>valueOf(root.querySelector(selector));
const unavailable=()=>{throw Error('Unavailable recipe');};

function graph(document){
 const nodes=[],ids=new Map();
 for(const script of document.querySelectorAll('script[type]')){
  if(!/^application\/ld\+json\b/i.test(script.getAttribute('type').trim()))continue;
  let data;
  try{data=JSON.parse(script.textContent.trim());}catch{
   // Some publishers put literal tabs or line breaks inside JSON strings.
   try{data=JSON.parse(script.textContent.replace(/[\t\r\n]/g,' '));}catch{continue;}
  }
  const stack=[data];
  while(stack.length){
   const node=stack.pop();
   if(!node||typeof node!=='object')continue;
   if(node.isAccessibleForFree===false||/^(false|0)$/i.test(String(node.isAccessibleForFree)))unavailable();
   if(node['@id']&&Object.keys(node).length>1)ids.set(node['@id'],node);
   if(node['@type'])nodes.push(node);
   for(const child of Object.values(node).reverse())if(child&&typeof child==='object')stack.push(child);
  }
 }
 const resolve=x=>ids.get(x?.['@id'])||x;
 const names=v=>list(v).map(resolve).map(x=>cleanText(typeof x==='string'?x:x?.name)).filter(Boolean).join(', ');
 const recipe=nodes.find(x=>hasType(x,'Recipe')&&(x.recipeIngredient||x.recipeInstructions))||nodes.find(x=>hasType(x,'Recipe'));
 const site=nodes.find(x=>hasType(x,'WebSite'));
 const page=nodes.find(x=>hasType(x,'WebPage')||hasType(x,'Article'));
 return {recipe,resolve,author:names(recipe?.author)||names(page?.author),
  publisher:names(recipe?.publisher)||names(site)||names(page?.publisher)};
}

function microdata(document){
 const root=Array.from(document.querySelectorAll('[itemtype]')).find(el=>/schema\.org\/Recipe(?:\s|$)/i.test(el.getAttribute('itemtype')));
 if(!root)return {};
 const fields=name=>Array.from(root.querySelectorAll(`[itemprop~="${name}"]`)).filter(el=>el.parentElement.closest('[itemscope]')===root||!el.parentElement.closest('[itemscope]'));
 const one=name=>valueOf(fields(name)[0]);
 const person=name=>fields(name).map(el=>text(el,'[itemprop~="name"]')||valueOf(el)).filter(Boolean).join(', ');
 const rows=name=>fields(name).flatMap(el=>{
  const items=values(el,'[itemprop~="text"],li:not(:has([itemprop~="text"]))');
  return items.length?items:[valueOf(el)];
 }).filter(Boolean);
 return {name:one('name'),recipeIngredient:[...rows('recipeIngredient'),...rows('ingredients')],
  recipeInstructions:rows('recipeInstructions'),recipeYield:one('recipeYield'),prepTime:one('prepTime'),
  cookTime:one('cookTime'),totalTime:one('totalTime'),author:person('author'),publisher:person('publisher'),
  recipeCategory:rows('recipeCategory'),keywords:rows('keywords'),recipeCuisine:rows('recipeCuisine')};
}

// Prefer explicit recipe-card markup, then tightly scoped lists under recipe headings.
function section(root,heading,selectors){
 for(const selector of selectors){
  const rows=values(root,selector);
  if(rows.length)return rows;
 }
 const h=Array.from(root.querySelectorAll('h2,h3,h4,h5,strong')).find(el=>heading.test(valueOf(el)));
 if(!h)return [];
 const rows=[];
 let el=h.nextElementSibling||h.parentElement?.nextElementSibling;
 for(;el&&!/^H[1-6]$/.test(el.tagName);el=el.nextElementSibling){
  if(el.matches('ul,ol'))rows.push(...values(el,'li'));
  else if(el.matches('p')&&!el.querySelector('strong'))rows.push(valueOf(el));
  else if(!rows.length&&el.querySelector('li'))rows.push(...values(el,'li'));
  else break;
 }
 return rows.filter(Boolean);
}

function suggestions(categories,keywords,cuisine,catalog){
 const parts=v=>list(v).flatMap(x=>typeof x==='string'?cleanText(x).split(/[,;]/):[]).map(cleanText).filter(Boolean);
 const aliases={dessert:'Desserts',drink:'Drinks',beverage:'Drinks',beverages:'Drinks',smoothie:'Drinks',
  'smoothie & shake':'Drinks','side dish':'Sides',side:'Sides',appetizer:'Appetizers',appetizers:'Appetizers',
  appetisers:'Appetizers',appetiser:'Appetizers',starter:'Appetizers','main course':'Dinner','main dish':'Dinner'};
 const selected=new Set(),tags=new Map();
 for(const label of [...parts(categories),...parts(keywords),...parts(cuisine)]){
  const id=label.toLowerCase();
  const name=catalog.find(c=>c.toLowerCase()===id||c===aliases[id]);
  if(name)selected.add(name);
  else if(tags.size<10&&[...label].length<=30&&!tags.has(id))tags.set(id,label);
 }
 return {categories:catalog.filter(c=>selected.has(c)),tags:[...tags.values()]};
}

export function recipeFromHTML(html,url,catalog=[]){
 const {document}=parseHTML(html);
 if(document.querySelector('[data-paywall="true"], .paywall, #paywall, .subscription-required, [data-testid="paywall"]'))unavailable();
 const ld=graph(document);
 for(const el of document.querySelectorAll('script,style,noscript,template,svg,nav,footer,aside'))el.remove();
 const root=document.querySelector('main,article,body')||document;
 const gate=/\b(?:log ?in|sign ?in|subscribe|register|join now|unlock)\s+(?:now\s+)?to\s+(?:continue|(?:read|access|view|see|unlock)(?: the| this| full| recipe| article))|\b(?:members|subscribers)[ -]only (?:content|recipe|article)/i;
 if(document.querySelector('[itemprop="isAccessibleForFree"][content="false" i]')||
    gate.test(cleanText(root.textContent??document.toString()))||/^(?:log ?in|sign ?in|subscribe|access denied)\b/i.test(text(document,'h1'))||
    root.querySelector('form input[type="password"]')||/^(?:log ?in|sign ?in|subscribe|access denied)\b/i.test(text(document,'title')))unavailable();

 const raw=ld.recipe||{},micro=microdata(document);
 const get=key=>list(raw[key]).some(x=>x!=null&&x!=='')?raw[key]:micro[key];
 const card=document.querySelector('.wprm-recipe-container,.tasty-recipes,.recipe-card,.recipe-block')||root;
 const ingredients=get('recipeIngredient')||raw.ingredients;
 const method=get('recipeInstructions');
 const rows=list(ingredients).length?list(ingredients).map(ld.resolve):section(card,/^ingredients?\s*:?$/i,
  ['.wprm-recipe-ingredient','.tasty-recipes-ingredients li','.itr-ingredients p','.recipe-ingredients li','.ingredients li','.ingredient-list li']);
 const steps=list(method).length?list(method).map(ld.resolve):section(card,/^(?:instructions?|directions?|method|preparation|steps?|how to make it)\s*:?$/i,
  ['.wprm-recipe-instruction-text','.tasty-recipes-instructions li','.itr-directions p','.recipe-instructions li','.instructions li','.directions li','.method li']);
 if(!ld.recipe&&!micro.name&&!rows.length&&!steps.length)unavailable();
 const title=cleanText(get('name')||raw.headline)||text(card,'.wprm-recipe-name,.recipe-title')||text(document,'h1,meta[property="og:title"]');
 // Plain recipe pages often use short labeled paragraphs or definition lists.
 const details=Array.from(card.querySelectorAll('p,li,dt')).filter(el=>el.textContent.length<140);
 function labeled(pattern){
  for(const el of details){
   const label=valueOf(el);
   if(!pattern.test(label))continue;
   const detail=label.replace(pattern,'').trim();
   if(detail)return detail;
   if(el.matches('dt')&&el.nextElementSibling?.matches('dd'))return valueOf(el.nextElementSibling);
  }
  return '';
 }
 const data={name:title,description:raw.description,recipeIngredient:rows,recipeInstructions:steps,
  recipeYield:get('recipeYield')||text(card,'.wprm-recipe-servings,.recipe-yield,.servings,.yield')||labeled(/^(?:serves|servings|yield|makes)\b\s*:?\s*/i),
  prepTime:get('prepTime')||text(card,'.wprm-recipe-prep_time,.prep-time')||labeled(/^prep(?:aration)?(?: time)?\b\s*:?\s*/i),
  cookTime:get('cookTime')||text(card,'.wprm-recipe-cook_time,.cook-time')||labeled(/^cook(?:ing)? time\b\s*:?\s*/i),
  totalTime:get('totalTime')||text(card,'.wprm-recipe-total_time,.total-time')||labeled(/^total time\b\s*:?\s*/i)};
 const recipe=structuredRecipe(data);
 if(!recipe.title&&!recipe.ingredients.length&&!recipe.steps.length)unavailable();
 if(recipe.servings>1000||recipe.servings<0.25)recipe.servings=null;
 recipe.title=[...recipe.title].slice(0,200).join('');
 recipe.source_url=url;
 recipe.source_name=ld.publisher||micro.publisher||text(document,'meta[property="og:site_name"]')||new URL(url).hostname.replace(/^www\./,'');
 recipe.source_author=ld.author||micro.author||text(document,'meta[name="author"],[rel="author"],.wprm-recipe-author,.recipe-author');
 return {...recipe,...suggestions(get('recipeCategory'),get('keywords'),get('recipeCuisine'),catalog)};
}
