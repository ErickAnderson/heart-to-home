import {originalSystem,quantity,units} from './ingredients.js';
import {unreadable,originalFile} from './file-import.js';

export const partialImage='We found some of your recipe. Please check the highlighted details before publishing.';
const signIn='Please sign in to import a recipe.';
const marker='[Image review required]\n';
const prefix=marker+'[Photo checks] ';
const clean=value=>typeof value==='string'?value.replace(/\s+/g,' ').trim():'';
const strings=value=>Array.isArray(value)?value.map(clean).filter(Boolean):[];
const evidence=value=>clean(value).toLowerCase().replace(/[‐‑–—]/g,'-').replace(/\s*([,.:;()°-])\s*/g,'$1').replace(/[.,;]$/,'');
const present=(source,value)=>!!clean(value)&&evidence(source).includes(evidence(value));
const positive=value=>Number.isFinite(value)&&value>0;
const aliases={tsp:'tsp',teasp:'tsp',teaspoon:'tsp',teaspoons:'tsp',tbsp:'tbsp',tablespoon:'tbsp',tablespoons:'tbsp',
 c:'cup',cups:'cup',cup:'cup',g:'g',gram:'g',grams:'g',kg:'kg',ml:'ml',l:'L',pinch:'pinch',whole:'whole'};
const number=/^(\d+\s+\d+\/\d+|\d+\/\d+|(?:\d+\s*)?[¼½¾⅓⅔⅛⅜⅝⅞]|\d*\.?\d+)/;
function unitName(word){
 const key=clean(word).toLowerCase().replace(/\.$/,'');
 return Object.hasOwn(aliases,key)?aliases[key]:null;
}

function measure(text){
 const first=text.match(number)?.[0];
 if(!first)return {};
 let rest=text.slice(first.length).trim();
 const range=rest.match(/^(?:[-–—]|to\b)\s*/i);
 const second=range&&rest.slice(range[0].length).match(number)?.[0];
 if(second)rest=rest.slice(range[0].length+second.length).trim();
 return {first,second,word:rest.match(/^[a-z]+/i)?.[0]};
}

function ingredient(row,index,check){
 const name=clean(row?.name),source=clean(row?.source_line),literal=clean(row?.amount_text);
 const location='ingredients['+index+'].';
 if(!name||name.length>200){check('ingredients','Check the original for an unreadable ingredient.');return null;}
 const {first,second,word}=measure(literal||source);
 const observed=measure(source);
 let amount=positive(row.amount)?String(row.amount):'';
 let unit=units.includes(row.unit)?row.unit:unitName(row.unit)||'';
 const notes=clean(row.notes),section=clean(row.section);
 const rowWords=evidence(source).split(/[^\p{L}\p{N}]+/u);
 const supported=value=>evidence(value).split(/[^\p{L}\p{N}]+/u).filter(Boolean).every(word=>rowWords.includes(word));
 if(source&&(!supported(name)||(/\begg yolks?\b/i.test(source)&&!/\byolks?\b/i.test(name)))){
  check('ingredients','Compare this ingredient with the original and add it by hand if needed.',source);
  return null;
 }
 if(observed.first&&first&&(quantity(observed.first)!==quantity(first)||!!observed.second!==!!second||
     (second&&quantity(observed.second)!==quantity(second)))){
  amount='';
 }else if(second&&amount){
  // The numeric field cannot express a range. Keep both endpoints as written.
  amount=positive(quantity(first))&&quantity(second)>=quantity(first)?first+'–'+second:'';
 }else if(first&&amount&&quantity(first)!==row.amount){
  amount='';
 }else if(amount&&!first){
  check(location+'amount','Check the amount against the original.');
 }
 const named=unitName(word),seen=unitName(observed.word);
 if((named&&named!==unit)||(seen&&seen!==unit)||/^(?:oz|ounces?|lbs?|pounds?)$/i.test(word||observed.word))unit='';
 if(!amount||!unit)check(location+(!unit?'unit':'amount'),'Check the original measure.',literal||source||clean(row.unit));
 if(!unit&&!amount)check(location+'amount','Check the amount and unit together.');
 if(source&&notes&&!supported(notes))check(location+'notes','Check the preparation details.',source);
 return {ingredient:name,amount,unit,notes:notes.length<=500&&(!source||supported(notes))?notes:'',
  ...(section&&section.length<=100?{section}:{})};
}

function minutes(text){
 const match=text.match(/^(?:(\d+(?:\.\d+)?)\s*(?:h|hrs?|hours?)\.?\s*)?(?:(\d+)\s*(?:m|mins?|minutes?)\.?)?$/i);
 if(!match||!text)return null;
 const result=Number(match[1]||0)*60+Number(match[2]||0);
 return Number.isInteger(result)&&result<=10080?result:null;
}

const fields={yield:'servings',prep_time:'prep_minutes',cook_time:'cook_minutes',total_time:'minutes',suggested_categories:'categories',author:'source_author',yield_amount:'servings',yield_type:'yield_unit',yield_text:'servings',
 prep_time_text:'prep_minutes',cook_time_text:'cook_minutes',total_time_text:'minutes',
 oven_temperature:'steps',oven_temperature_unit:'steps',instructions:'steps',method:'steps',name:'title'};

export function mapImageRecipe(result,catalog){
 const r=result?.recipe;
 if(result?.ok!==true||r?.is_recipe!==true||!Array.isArray(r.ingredients)||!Array.isArray(r.steps)||
    r.ingredients.length>300||r.steps.length>300)throw Error(unreadable);
 const source=typeof r.source_text==='string'?r.source_text.trim():'';
 const checks=[];
 const check=(field,message,original='')=>{
  checks.push({field,message,original});
 };
 const flagged=[...strings(result.missing),...strings(r.uncertain_fields)];
 let title=clean(r.title);
 if(title.length>200||/^(?:stir|add|bake|pour|roll|preheat|mix|beat|cut|combine|chill|place|heat|serve)\s/i.test(title)||
    (source&&!present(source,title)))title='';
 const ingredients=[];
 for(const row of r.ingredients){
  const mapped=ingredient(row,ingredients.length,check);
  if(mapped)ingredients.push(mapped);
 }
 const steps=strings(r.steps).filter(step=>{
  if(!source||present(source,step))return true;
  check('steps','Check the method against the original for missing steps.');
  return false;
 });
 if(!ingredients.length&&!steps.length)throw Object.assign(Error(unreadable),{extracted:source});
 const labels=strings(r.suggested_categories).map(s=>s.toLowerCase().replace(/^appetisers$/,'appetizers'));
 const categories=catalog.filter(label=>labels.includes(label.toLowerCase()));
 const yieldText=clean(r.yield_text);
 const dozens=yieldText.match(/(\d+(?:\.\d+)?)\s*doz(?:en)?\b/i);
 let servings=positive(r.yield_amount)&&r.yield_amount<=1000&&Number.isInteger(r.yield_amount*4)?r.yield_amount:null;
 const stated=yieldText.match(/\d+(?:\.\d+)?/);
 if(stated&&servings!==null&&servings!==(dozens?Number(dozens[1])*12:Number(stated[0])))servings=null;
 if(/\d\s*(?:to|[-–])\s*\d/i.test(yieldText))servings=null;
 if(yieldText&&source&&!present(source,yieldText))servings=null;
 const yield_unit=r.yield_type==='items'?(/\bcookies?\b/i.test(title+' '+yieldText)?'cookies':'pieces'):
  r.yield_type==='servings'?'servings':'';
 if(!servings&&yieldText)check('servings','Check the yield.',yieldText);
 if(servings&&!yield_unit)check('yield_unit','Choose the yield type from the original.');
 const times={};
 for(const key of ['prep_time_text','cook_time_text','total_time_text']){
  const text=clean(r[key]),field=fields[key];
  times[field]=(!source||present(source,text))?minutes(text):null;
  if(text&&times[field]===null)check(field,'Keep this time in the instructions if it doesn’t fit above.',text);
 }
 const oven=r.oven_temperature;
 if(positive(oven)){
  const unit=['C','F'].includes(r.oven_temperature_unit)?r.oven_temperature_unit:'';
  const literal=oven+'°'+unit;
  if(!unit||!new RegExp(oven+'\\s*°?\\s*'+unit+'\\b','i').test(source||steps.join(' '))){
   check('steps','Please confirm °C or °F.',oven+'°');
  }else if(!present(steps.join(' '),literal))check('steps','Keep the oven temperature in the instructions.',literal);
 }else if(/\d+\s*°(?!\s*[CF]\b)/i.test(steps.join(' ')))check('steps','Please confirm °C or °F.');
 const author=clean(r.author);
 const source_author=flagged.includes('author')||!author||(source&&!present(source,author))?'':author;
 if(author&&!source_author||flagged.includes('author'))check('source_author','The author may be cut off. Leave blank unless you can read the full name.');
 for(const key of flagged){
  const field=Object.hasOwn(fields,key)?fields[key]:key;
  if(!checks.some(c=>c.field===field))check(field,'Compare with the original.');
 }
 const partial=!!result.partial||!!result.missing?.length||!title||!ingredients.length||!steps.length||(servings&&!yield_unit)||
  checks.some(c=>c.field==='ingredients'||(c.field==='steps'&&!c.original&&!c.message.includes('°')))||
  ingredients.some(row=>!row.unit);
 const transcript=source||[title,...r.ingredients.map(row=>clean(row?.source_line)||[row?.amount_text,row?.name,row?.notes].map(clean).filter(Boolean).join(' ')),
   ...steps,yieldText,clean(r.prep_time_text),clean(r.cook_time_text),clean(r.total_time_text)].filter(Boolean).join('\n');
 // Draft-only metadata shares the existing private import_text field. Keep the
 // transcription separate so review never displays serialized implementation data.
 const import_text=prefix+encodeURIComponent(JSON.stringify({checks,partial}))+'\n'+transcript;
 if(import_text.length>100000)throw Object.assign(Error(unreadable),{extracted:transcript});
 return {title,ingredients,steps,servings,yield_unit,...times,source_author,categories,tags:[],
  entry_measurements:originalSystem(ingredients),import_text};
}

export function imageReview(text){
 if(!text?.startsWith(prefix))return null;
 const end=text.indexOf('\n',prefix.length);
 try{
  const data=JSON.parse(decodeURIComponent(text.slice(prefix.length,end)));
  if(end<0||!Array.isArray(data?.checks))return null;
  return {...data,text:text.slice(end+1)};
 }catch{return null;}
}

export function validateText(text){
 if(!text.trim())throw Object.assign(Error('Paste a recipe to get started.'),{photoMessage:true});
 if(text.length>50000)throw Object.assign(Error('Paste up to 50,000 characters at a time.'),{photoMessage:true});
}
export async function requestRecipe(input,token,url,catalog,signal){
 if(!token)throw Object.assign(Error(signIn),{photoMessage:true});
 const body=new FormData();
 if(typeof input==='string'){
  validateText(input);
  body.append('text',input);
 }else{
  const file=originalFile(input);
  body.append('image',file,'recipe.'+file.type.split('/')[1]);
 }
 let response,result;
 try{
  response=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token},body,
   signal:signal?AbortSignal.any([signal,AbortSignal.timeout(60000)]):AbortSignal.timeout(60000),redirect:'error',credentials:'omit',referrerPolicy:'no-referrer'});
  result=await response.json();
 }catch{throw Object.assign(Error(unreadable),{photoMessage:true,unreachable:true});}
 if(!response.ok||result?.ok!==true){
  const message=result?.message;
  const safe=typeof message==='string'&&message.length<=300&&!/json|ocr|gemini|api\b|http|status|server|error:|[<>]|\b\d{3}\b/i.test(message);
  throw Object.assign(Error(safe?message:unreadable),{photoMessage:true,unreachable:response.status===429||response.status>=500});
 }
 if(typeof input==='string'&&result.recipe?.is_recipe)result.recipe.source_text=input;
 return mapImageRecipe(result,catalog);
}
