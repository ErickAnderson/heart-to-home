import {decodeHTMLStrict} from 'entities';
import {parseIngredient,originalSystem} from './ingredients.js';

// Some publishers escape the same text twice in JSON-LD. Only decode complete
// references and keep the result as plain text, escaped at the point of display.
function decodeText(value){
 if(typeof value!=='string'||!value.includes('&'))return value;
 const decoded=decodeHTMLStrict(value);
 return (decoded===value?value:decodeHTMLStrict(decoded)).replace(/\u00a0/g,' ');
}
export const cleanText=value=>decodeText(String(value||'').replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();

function decodeFields(row,fields){
 if(typeof row==='string')return decodeText(row);
 const result={...row};
 for(const field of fields)if(typeof result[field]==='string')result[field]=decodeText(result[field]);
 return result;
}

// Also covers rows imported by older clients. Keep URLs, slugs and IDs intact.
export function decodeRecipeText(recipe){
 const result=decodeFields(recipe,['title','story','source_name','import_text']);
 if(recipe.ingredients)result.ingredients=recipe.ingredients.map(row=>decodeFields(row,['ingredient','amount','notes','section']));
 if(recipe.steps)result.steps=recipe.steps.map(decodeText);
 if(recipe.tags)result.tags=recipe.tags.map(decodeText);
 return result;
}
function duration(s){if(typeof s==='number')return s;const m=String(s||'').match(/PT(?:(\d+)H)?(?:(\d+)M)?/i);return m?Number(m[1]||0)*60+Number(m[2]||0):null;}
function instructions(items){return [items||[]].flat().flatMap(x=>typeof x==='string'?x.split(/\n+/).map(cleanText):x?.itemListElement?instructions(x.itemListElement):x?.text?[cleanText(x.text)]:[]).filter(Boolean);}
export function structuredRecipe(data){
 const candidates=[];function walk(x){if(!x||typeof x!=='object')return;if(Array.isArray(x)){x.forEach(walk);return;}candidates.push(x);Object.values(x).filter(v=>v&&typeof v==='object').forEach(walk);}walk(data);
 const r=candidates.find(x=>[x['@type']].flat().includes('Recipe'))||data;
 if(!r||(!r.name&&!r.title))throw Error('No recipe found in the imported data.');
 const ingredients=(r.recipeIngredient||r.ingredients||[]).map(x=>typeof x==='string'?parseIngredient(cleanText(x)):parseIngredient(x));
 const sourceYield=cleanText([r.recipeYield??r.servings??'4'].flat().join(' '));
 const yieldNumber=sourceYield.match(/\d+(?:\.\d+)?/);
 const yieldUnit=['servings','cookies','pieces'].includes(r.yield_unit)?r.yield_unit:/cookies?/i.test(sourceYield)?'cookies':/pancakes?|muffins?|pieces?|makes/i.test(sourceYield)?'pieces':'servings';
 const result={title:cleanText(r.name||r.title),story:r.description?cleanText(r.description):String(r.story||'').trim(),ingredients,steps:instructions(r.recipeInstructions||r.steps),servings:Number(yieldNumber?.[0])||4,yield_unit:yieldUnit,minutes:duration(r.totalTime)||((duration(r.prepTime)||0)+(duration(r.cookTime)||0))||r.minutes||null,prep_minutes:duration(r.prepTime)??r.prep_minutes??null,cook_minutes:duration(r.cookTime)??r.cook_minutes??null,source_url:typeof r.url==='string'?r.url:r.source_url||'',source_name:cleanText(r.publisher?.name||r.source_name||''),tags:(r.tags||[]).map(cleanText),...(Array.isArray(r.categories)?{categories:r.categories.filter(c=>typeof c==='string')}:{}),import_text:String(r.import_text||''),entry_measurements:['metric','home'].includes(r.entry_measurements)?r.entry_measurements:originalSystem(ingredients)};
 if(r.recipeYield&&/cup|ml|litre|liter|gram|\bg\b/i.test(sourceYield)){result.import_text='Original yield: '+sourceYield+'\nConfirm the number of servings or pieces in the review form.';result.servings=Number(r.servings)||4;}
 return decodeRecipeText(result);
}
export function recipeFromHTML(html,url){let first;for(const m of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){try{const data=JSON.parse(m[1]);const hasRecipe=x=>!!x&&typeof x==='object'&&(Array.isArray(x)?x.some(hasRecipe):[x['@type']].flat().includes('Recipe')||Object.values(x).some(v=>v&&typeof v==='object'&&hasRecipe(v)));if(!hasRecipe(data))continue;first=structuredRecipe(data);break;}catch{}}if(!first)throw Error('This page does not expose a supported recipe. Paste its recipe text below or enter it by hand.');first.source_url=url;first.source_name ||=new URL(url).hostname.replace(/^www\./,'');return first;}
export function recipeFromText(text,{preferMetricEquivalents=false}={}){
 text=decodeText(text);
 const lines=String(text).replace(/\r/g,'').split('\n').map(s=>s.trim()).filter(Boolean);
 let section='',rawIngredients=[],steps=[],title=lines[0]||'',servings=4,minutes=null,prep_minutes=null,cook_minutes=null,numbered=false,lastStepNumber=0;
 const ingredientHeading=/^ingredients?\s*:?$/i,stepHeading=/^(instructions?|directions?|method|preparation)\s*:?$/i;
 const stopHeading=/^(?:notes?|recipe notes?|tips?|optional additions.*|nutrition.*|nutrients.*|source|food and nutrition service|buy eat live better|alberta health services|table of contents|recipe index)\s*:?$/i;
 for(const line of lines.slice(1)){
  if(ingredientHeading.test(line)){section='ingredients';continue;}
  if(stepHeading.test(line)){section='steps';continue;}
  if(stopHeading.test(line)||/^(?:source:|nutrients per|nutrition facts|copyright|this institution|this material|expanded food)/i.test(line)){section='';continue;}
  if(line===title){section='';continue;}
  const yieldMatch=line.match(/^(?:serves?|servings?|yield|makes)\s*:?\s*(\d+(?:\.\d+)?)/i);if(yieldMatch){servings=+yieldMatch[1];continue;}
  const time=line.match(/(?:^|\s{2,})(total time|time|prep(?:aration)?(?: time)?|cook(?:ing)?(?: time)?)\s*:?\s*(\d+)\s*(?:min|minutes)/i);
  if(time){if(/^prep/i.test(time[1]))prep_minutes=+time[2];else if(/^cook/i.test(time[1]))cook_minutes=+time[2];else minutes=+time[2];continue;}
  if(section==='ingredients'){
   let value=line.replace(/^[•●▪*-]\s*/,'');
   if(preferMetricEquivalents){value=value.replace(/^[|\\]+|[|\\]+$/g,'').trim();if(!value||!/\p{L}/u.test(value))continue;}
   const columns=value.split(/\s{2,}|\t+/).filter(Boolean);
   const metric=columns.length>=3?columns.at(-1).match(/^(\d+(?:\.\d+)?|[Il])\s*(ml|g|kg|L)$/i):null;
   if(preferMetricEquivalents&&metric){const amount=/^[Il]$/.test(metric[1])?'1':metric[1];rawIngredients.push(amount+' '+metric[2]+' '+columns.slice(1,-1).join(' ')+' (printed kitchen measure: '+columns[0]+')');continue;}

   // Parallel metric equivalents belong in notes, not the ingredient name.
   value=value.replace(/\s{2,}(\d[\d .¼½¾⅓⅔⅛⅜⅝⅞/]*\s*(?:mL|ml|g|kg|large|small|whole))\s*$/,' ($1)');
   rawIngredients.push(value);
  }else if(section==='steps'){
   if(/^(?:stove\s*top|microwave|oven|for serving)\s*:?$/i.test(line)){lastStepNumber=0;continue;}
   const match=line.match(/^(\d+)(?:[.)]\s*|\s+(?=[A-Z]))(.*)/);
   if(match&&(Number(match[1])===lastStepNumber+1||line.match(/^\d+[.)]/))){steps.push(match[2]);numbered=true;lastStepNumber=Number(match[1]);}
   else if(numbered&&steps.length)steps[steps.length-1]+=' '+line;
   else steps.push(line.replace(/^\d+[.)]\s*/,''));
  }
 }
 const ingredients=rawIngredients.map(parseIngredient);
 return {title,ingredients,steps,servings,minutes:minutes??((prep_minutes||cook_minutes)?(prep_minutes||0)+(cook_minutes||0):null),prep_minutes,cook_minutes,yield_unit:'servings',entry_measurements:originalSystem(ingredients),import_text:text};
}
export function importWarning(recipe){const missing=[];if(!recipe.ingredients?.length)missing.push('ingredients');if(!recipe.steps?.length)missing.push('method steps');return missing.length?'Some '+missing.join(' and ')+' could not be identified. Use the original text to complete them before publishing.':recipe.import_text?.startsWith('[Image review required]')?'Image reading can misread fractions. Check every ingredient amount and method step against the original before publishing.':'Review all quantities, preparation notes and method steps before publishing.';}
