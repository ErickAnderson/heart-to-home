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
 const result=decodeFields(recipe,['title','story','source_name','source_author','import_text']);
 if(recipe.ingredients)result.ingredients=recipe.ingredients.map(row=>decodeFields(row,['ingredient','amount','notes','section']));
 if(recipe.steps)result.steps=recipe.steps.map(decodeText);
 if(recipe.tags)result.tags=recipe.tags.map(decodeText);
 return result;
}
function duration(value){
 if(value==null||value==='')return null;
 const text=String(value).trim();
 const iso=text.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
 if(iso&&iso[0].length>2)return (+iso[1]||0)*60+(+iso[2]||0)+Math.round((+iso[3]||0)/60);
 const hours=text.match(/(\d+)\s*(?:h|hours?|hrs?)\b/i),minutes=text.match(/(\d+)\s*(?:m|minutes?|mins?)\b/i);
 if(hours||minutes)return Number(hours?.[1]||0)*60+Number(minutes?.[1]||0);
 return /^\d+$/.test(text)?Number(text):null;
}
function instructions(items){
 return [items||[]].flat().flatMap(x=>{
  if(x?.itemListElement)return instructions(x.itemListElement);
  const text=typeof x==='string'?x:x?.text||x?.item?.text||x?.name||'';
  return String(text).split(/\n+|<br\s*\/?>|<\/(?:p|li)>/i).map(cleanText);
 }).filter(Boolean);
}
export function structuredRecipe(data){
 const candidates=[];function walk(x){if(!x||typeof x!=='object')return;if(Array.isArray(x)){x.forEach(walk);return;}candidates.push(x);Object.values(x).filter(v=>v&&typeof v==='object').forEach(walk);}walk(data);
 const r=candidates.find(x=>[x['@type']].flat().includes('Recipe'))||data;
 if(!r||(!r.name&&!r.title&&!r.recipeIngredient&&!r.recipeInstructions&&!r.steps&&!r.ingredients))throw Error('No recipe found in the imported data.');
 const ingredients=[r.recipeIngredient||r.ingredients||[]].flat().flatMap(x=>{
  if(x&&typeof x==='object'&&'ingredient' in x)return [parseIngredient(x)];
  return String(x?.text||x?.name||(typeof x==='string'?x:'')).split(/\n+|<br\s*\/?>/i).map(cleanText).filter(Boolean).map(parseIngredient);
 });
 const sourceYield=cleanText([r.recipeYield??r.servings??''].flat().join(' '));
 const yieldNumber=sourceYield.match(/\d+(?:\.\d+)?/);
 const yieldUnit=['servings','cookies','pieces'].includes(r.yield_unit)?r.yield_unit:/cookies?/i.test(sourceYield)?'cookies':/pancakes?|muffins?|pieces?|makes/i.test(sourceYield)?'pieces':'servings';
 const result={title:cleanText(r.name||r.title),story:r.description?cleanText(r.description):String(r.story||'').trim(),ingredients,steps:instructions(r.recipeInstructions||r.steps),servings:Number(yieldNumber?.[0])||null,yield_unit:yieldUnit,minutes:duration(r.totalTime)??r.minutes??null,prep_minutes:duration(r.prepTime)??r.prep_minutes??null,cook_minutes:duration(r.cookTime)??r.cook_minutes??null,source_url:typeof r.url==='string'?r.url:r.source_url||'',source_name:cleanText(r.publisher?.name||r.source_name||''),source_author:cleanText(r.source_author),tags:[r.tags||[]].flat().map(cleanText),...(Array.isArray(r.categories)?{categories:r.categories.filter(c=>typeof c==='string')}:{}),import_text:String(r.import_text||''),entry_measurements:['metric','home'].includes(r.entry_measurements)?r.entry_measurements:originalSystem(ingredients)};
 if(r.recipeYield&&/cup|ml|litre|liter|gram|\bg\b/i.test(sourceYield)){result.import_text='Original yield: '+sourceYield+'\nConfirm the number of servings or pieces in the review form.';result.servings=Number(r.servings)||null;}
 return decodeRecipeText(result);
}
const action=/^(?:(?:\d+[.)]|\d+\s)\s*)?(?:stir|cream (?:the |butter)|add|beat|chill|roll|cut|ice |frost |mix|bake|cook|fry|saute|sauté|serve|preheat|heat|melt|fold|combine|blend|whisk|place|put|pour|wash|let|leave|spread|bring|boil|simmer|slice|chop|drain|season|knead|divide|shape|cool|transfer|remove|cover|top with|in a |using )\b/i;
const measured=/^(?:[•●▪*-]\s*)?(?:\d+(?:\.\d+)?(?:\s+\d+\/\d+|\/\d+)?|[¼½¾⅓⅔⅛⅜⅝⅞])(?=[\s¼½¾⅓⅔⅛⅜⅝⅞a-z–-])/i;
const yieldPattern=/\b(serves?|servings?|portions?|yields?|makes)\s*:?\s*(\d+(?:\.\d+)?)(?![\d/]|[.]\d|\s*[-–]|\s+(?:to\s+\d|\d+\/|\w*cups?|ml|g|kg)\b)\s*(doz(?:en)?\.?)?\s*(cookies?|biscuits?|pieces?|muffins?|rolls?|pancakes?|slices?|items?|servings?|portions?)?\b/i;
const cookDuration=/\b(?:bake|cook|fry|simmer|roast|boil|grill|steam)\b[^.!?]*?\b(\d+(?:\s*(?:to|[-–])\s*\d+)?\s*(?:minutes?|mins?|hours?|hrs?))\b/i;
export function reviewChecks(recipe){
 const text=recipe.import_text||'',method=recipe.steps.join(' ');
 const checks=[];
 const range=(method+' '+text).match(/\b\d+\s*(?:to|[-–])\s*\d+\s*(?:minutes?|mins?|hours?|hrs?)\b/i);
 if(range)checks.push(['cook_minutes','Check the time range of '+range[0]+'. Keep the range in the instructions.']);
 const oven=(method+' '+text).match(/\b\d{2,3}\s*[°%](?!\s*[CF]\b)/i);
 if(oven)checks.push(['steps','Check the oven temperature ('+oven[0]+') and confirm °F or °C against the original.']);
 if(/\b(?:serves?|yields?|makes|portions?)\s*:?\s*\d/i.test(text)&&!recipe.servings)checks.push(['servings','Check the yield in the original.']);
 if(text.startsWith('[Image review required]')&&recipe.ingredients.some(i=>!i.amount))checks.push(['units','Check blank amounts against the original. Some fractions may be hard to read.']);
 if(recipe.ingredients.some(i=>/\bmeasured as\b/i.test(i.notes)))checks.push(['units','Some measures are in Notes. Check their units before publishing.']);
 if(!recipe.source_author&&text.startsWith('[Image review required]'))checks.push(['source_author','Check the edges for a cut-off author name. Leave it blank if unclear.']);
 return checks;
}

export function recipeFromText(text,{preferMetricEquivalents=false}={}){
 text=decodeText(text);
 let lines=String(text).replace(/\r/g,'').split('\n').map(s=>s.trim()).filter(Boolean);
 let section='',rawIngredients=[],steps=[],title=lines[0]||'',servings=null,minutes=null,prep_minutes=null,cook_minutes=null,numbered=false,lastStepNumber=0;
 const ingredientHeading=/^ingredients?\s*:?$/i,stepHeading=/^(instructions?|directions?|method|preparation)\s*:?$/i;
 const stopHeading=/^(?:notes?|recipe notes?|tips?|optional additions.*|nutrition.*|nutrients.*|source|food and nutrition service|buy eat live better|alberta health services|table of contents|recipe index)\s*:?$/i;
 const headed=lines.some(line=>ingredientHeading.test(line));
 const firstAmount=lines.findIndex(s=>measured.test(s)&&!action.test(s));
 const titleLike=s=>s&&s.length<=200&&/\p{L}{2}/u.test(s)&&!ingredientHeading.test(s)&&!stepHeading.test(s)&&
  !stopHeading.test(s)&&!measured.test(s)&&!action.test(s)&&!/^(?:by |author:|source:|serves?\b|yield\b|makes\b|(?:prep|cook|total) time\b)/i.test(s);
 if(!titleLike(title))title='';
 if(!headed&&firstAmount>0&&!title)title=lines.slice(0,firstAmount).find(titleLike)||'';
 let yield_unit='servings',source_author='',source_name='',group='',stopped=false;
 const tags=[],categories=[];
 const metadata=text.match(yieldPattern);
 if(metadata){
  const [,kind,number,dozen,item]=metadata;
  const n=Number(number)*(dozen?12:1);
  if(n>=.25&&n<=1000)servings=n;
  if(/^cookie/i.test(item)||(!item&&/cookies?\b/i.test(title)&&!!dozen))yield_unit='cookies';
  else if(dozen||item&&!/^(serving|portion)/i.test(item)||/^makes/i.test(kind))yield_unit='pieces';
 }
 if(title)lines.splice(lines.indexOf(title),1);
 const methodHeaded=lines.some(l=>stepHeading.test(l));
 for(let line of lines){
  const labels=line.match(/^(tags?|keywords?|categor(?:y|ies)):\s*(.+)$/i);
  if(labels){
   const target=/^cat/i.test(labels[1])?categories:tags;
   target.push(...labels[2].split(/[,;]/).map(cleanText).filter(Boolean));
   continue;
  }
  const credit=line.match(/^(?:recipe )?(by |author:|source:)\s*(.+)$/i);
  if(credit){if(!/[.…-]{2,}$/.test(credit[2])){if(/^source/i.test(credit[1]))source_name=credit[2];else source_author=credit[2];}continue;}
  if(ingredientHeading.test(line)){section='ingredients';stopped=false;continue;}
  if(stepHeading.test(line)){section='steps';stopped=false;continue;}
  if(stopHeading.test(line)||/^(?:source:|nutrients per|nutrition facts|copyright|this institution|this material|expanded food)/i.test(line)){section='';stopped=true;continue;}
  if(stopped)continue;
  if(line===title){section='';continue;}
  if(/^(?:serves?|servings?|yield|portions?|makes)\s*:?\s*\d/i.test(line)&&!/[.]\s+[A-Z]/.test(line))continue;
  if(metadata&&line.includes(metadata[0]))line=line.replace(yieldPattern,' ').replace(/^\s*\.\s*/,'').trim();
  if(!line)continue;
  const time=line.match(/(?:^|\s{2,})(total time|time|prep(?:aration)?(?: time)?|cook(?:ing)?(?: time)?)\s*:?\s*(\d+)\s*(?:min|minutes)/i);
  if(time){if(/^prep/i.test(time[1]))prep_minutes=+time[2];else if(/^cook/i.test(time[1]))cook_minutes=+time[2];else minutes=+time[2];continue;}
  if(section!=='steps'&&(!headed||section==='ingredients')&&/^(?:for (?:the )?.{1,80}:?|[^:]{2,80}:)$/i.test(line)&&!action.test(line)){
   group=line.replace(/:$/,'');section='ingredients';continue;
  }
  if(!headed&&!section&&measured.test(line))section='ingredients';
  if(section!=='steps'&&action.test(line)&&(!headed||!methodHeaded))section='steps';
  if(section==='ingredients'){
   let value=line.replace(/^[•●▪*-]\s*/,'');
   if(preferMetricEquivalents){value=value.replace(/^[|\\]+|[|\\]+$/g,'').trim();if(!value||!/\p{L}/u.test(value))continue;}
   const columns=value.split(/\s{2,}|\t+/).filter(Boolean);
   const metric=columns.length>=3?columns.at(-1).match(/^(\d+(?:\.\d+)?|[Il])\s*(ml|g|kg|L)$/i):null;
   if(preferMetricEquivalents&&metric){const amount=/^[Il]$/.test(metric[1])?'1':metric[1];rawIngredients.push(amount+' '+metric[2]+' '+columns.slice(1,-1).join(' ')+' (printed kitchen measure: '+columns[0]+')');continue;}

   // Parallel metric equivalents belong in notes, not the ingredient name.
   value=value.replace(/\s{2,}(\d[\d .¼½¾⅓⅔⅛⅜⅝⅞/]*\s*(?:mL|ml|g|kg|large|small|whole))\s*$/,' ($1)');
   const prev=rawIngredients.at(-1);
   if(prev&&!measured.test(value)&&(/[,–-]$/.test(prev.value||prev)||/^(?:and |or |finely |roughly |thinly |to taste\b|at room |softened\b|chopped\b|divided\b|plus |for |of )/i.test(value)||/^\d[\d ./]*\s*(?:cups?|tbsp|tsp|g|ml|oz)\.?$/i.test(prev.value||prev))){
    if(typeof prev==='string')rawIngredients[rawIngredients.length-1]+=' '+value;else prev.value+=' '+value;
   }else rawIngredients.push({value,group});
  }else if(section==='steps'){
   if(/^(?:stove\s*top|microwave|oven|for serving)\s*:?$/i.test(line)){lastStepNumber=0;continue;}
   const match=line.match(/^(\d+)(?:[.)]\s*|\s+(?=[A-Z]))(.*)/);
   if(match&&(Number(match[1])===lastStepNumber+1||line.match(/^\d+[.)]/))){steps.push(match[2]);numbered=true;lastStepNumber=Number(match[1]);}
   else if(numbered&&steps.length)steps[steps.length-1]+=' '+line;
   else if(steps.length&&!action.test(line)&&/^[a-z]/.test(line)&&!/[.!?]$/.test(steps.at(-1)))steps[steps.length-1]+=' '+line;
   else steps.push(line.replace(/^\d+[.)]\s*/,''));
  }
 }
 const ingredients=rawIngredients.map(item=>{
  const original=item.value||item;
  // Never turn an unreadable mixed fraction into just its whole-number part.
  // Keep the line in the source text and expose only the legible unit and food.
  const unclear=preferMetricEquivalents&&original.match(/^(?:\d+\s*)?(?:[a-z%?]{1,2})\s+((?:cups?|teasp\.?|tsp|tbsp|g|ml|kg)\s+.+)$/i);
  const row=parseIngredient(unclear?unclear[1].replace(/\bor\s+\d+\s+\d+\s+oz\s+/i,''):original);
  if(unclear)row.amount='';
  if(item.group)row.section=item.group;
  return row;
 });
 if(!headed)steps=steps.flatMap(step=>step.split(/(?<=[.!?])\s+(?=[A-Z])/).reduce((parts,s)=>{
  if(!parts.length||action.test(s))parts.push(s);else parts[parts.length-1]+=' '+s;
  return parts;
 },[]));
 const cooking=steps.join(' ').match(cookDuration)?.[1];
 if(cook_minutes==null&&cooking&&!/[-–]|to/.test(cooking))cook_minutes=duration(cooking);
 if(!headed&&title===title.toUpperCase())title=title.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase());
 return {title,ingredients,steps,servings,minutes,prep_minutes,cook_minutes,yield_unit,source_name,source_author,tags,categories,entry_measurements:originalSystem(ingredients),import_text:text};
}
export function importWarning(recipe){const missing=[];if(!recipe.ingredients?.length)missing.push('ingredients');if(!recipe.steps?.length)missing.push('method steps');return missing.length?'Some '+missing.join(' and ')+' could not be identified. Use the original text to complete them before publishing.':recipe.import_text?.startsWith('[Image review required]')?'Image reading can misread fractions. Check every ingredient amount and method step against the original before publishing.':'Review all quantities, preparation notes and method steps before publishing.';}
