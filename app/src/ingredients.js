export const units=['g','kg','ml','L','tsp','tbsp','cup','whole','pinch'];
const unicode={'¼':.25,'½':.5,'¾':.75,'⅓':1/3,'⅔':2/3,'⅛':.125,'⅜':.375,'⅝':.625,'⅞':.875};
export function quantity(value){const s=String(value??'').trim();if(!s)return null;if(unicode[s.at(-1)])return Number(s.slice(0,-1)||0)+unicode[s.at(-1)];if(/^\d+\s+\d+\/\d+$/.test(s)){const [a,b]=s.split(/\s+/);return Number(a)+quantity(b);}if(/^\d+\/\d+$/.test(s)){const[a,b]=s.split('/').map(Number);return b?a/b:NaN;}return /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)?Number(s):NaN;}
const qty='(?:\\d+\\s+[¼½¾⅓⅔⅛⅜⅝⅞]|\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+(?:\\.\\d+)?[¼½¾⅓⅔⅛⅜⅝⅞]?|[¼½¾⅓⅔⅛⅜⅝⅞])';
function parentheticalNotes(value){
 let text='',note='',depth=0;const notes=[];
 for(const char of value){if(char==='('){if(depth++)note+=char;}else if(char===')'&&depth){if(--depth)note+=char;else{if(note.trim())notes.push(note.trim());note='';}}else if(depth)note+=char;else text+=char;}
 if(depth)text+=' ('+note;
 return {text:text.trim(),notes};
}
export function parseIngredient(input){if(input&&typeof input==='object')return {ingredient:String(input.ingredient||''),amount:String(input.amount??''),unit:input.unit===''||units.includes(input.unit)?input.unit:'whole',notes:String(input.notes||''),...(input.section?{section:String(input.section).slice(0,100)}:{})};const original=String(input||'').trim();let rest=original,amount='',unit='whole',notes='';const match=rest.match(new RegExp('^('+qty+')(?:\\s*(?:[–-]|to)\\s*('+qty+'))?\\s*'));if(match){amount=match[1]+(match[2]?'–'+match[2]:'');rest=rest.slice(match[0].length);}const modifier=rest.match(/^(heaping|heaped|scant|level)\s+/i);if(modifier){notes=modifier[1];rest=rest.slice(modifier[0].length);}const u=rest.match(/^(kilograms?|kg|grams?|g|millilit(?:res?|ers?)|ml|lit(?:res?|ers?)|L|teaspoons?|teasp|tsp|tablespoons?|tablesp|tbsp|cups?|whole|pinches?|pinch)\b\.?\s*/i);if(u){const n=u[1].toLowerCase();unit=/^k/.test(n)?'kg':/^(g|gram)/.test(n)?'g':/^(ml|milli)/.test(n)?'ml':/^(l|lit)/.test(n)?'L':/^(tsp|teas)/.test(n)?'tsp':/^(tbsp|tables)/.test(n)?'tbsp':/^cup/.test(n)?'cup':/^pinch/.test(n)?'pinch':'whole';rest=rest.slice(u[0].length);}else{const measure=rest.match(/^(scoops?|slices?|sprigs?|cloves?|oz|ounces?|lbs?|pounds?)\b\.?\s+/i);if(measure){notes=[notes,'measured as '+measure[1]].filter(Boolean).join(', ');rest=rest.slice(measure[0].length);}}// Preserve compound/alternative measurements without treating them as ingredient names.
const extra=rest.match(new RegExp('^('+qty+')\\s*(tsp|teaspoons?|tbsp|tablespoons?|cups?|ml|mL|L|g|kg)\\b\\s*','i'));
const volume={tsp:5,teaspoon:5,teaspoons:5,tbsp:15,tablespoon:15,tablespoons:15,cup:250,cups:250,ml:1,l:1000},weight={g:1,kg:1000};
if(extra&&!amount.includes('–')){const firstUnit=unit.toLowerCase(),nextUnit=extra[2].toLowerCase(),factors=volume[firstUnit]&&volume[nextUnit]?volume:weight[firstUnit]&&weight[nextUnit]?weight:null;if(factors){notes=[notes,'original measure: '+amount+' '+unit+' plus '+extra[1]+' '+extra[2]].filter(Boolean).join(', ');amount=String(Number(((quantity(amount)*factors[firstUnit]+quantity(extra[1])*factors[nextUnit])/factors[firstUnit]).toFixed(6)));rest=rest.slice(extra[0].length);}}
const alternative=rest.match(new RegExp('^or\\s+('+qty+')\\s*(oz|ounces?|g|kg|ml|mL|L|cups?|tsp|tbsp)\\b\\s*','i'));
if(alternative){notes=[notes,'original alternative: '+alternative[1]+' '+alternative[2]].filter(Boolean).join(', ');rest=rest.slice(alternative[0].length);}
const equivalent=rest.match(/^\(([^)]*\d[^)]*)\)\s*/);if(equivalent){notes=[notes,'original equivalent: '+equivalent[1]].filter(Boolean).join(', ');rest=rest.slice(equivalent[0].length);}const parenthetical=parentheticalNotes(rest);rest=parenthetical.text;notes=[notes,...parenthetical.notes].filter(Boolean).join(', ');const comma=rest.indexOf(',');if(comma>=0){notes=[notes,rest.slice(comma+1).trim()].filter(Boolean).join(', ');rest=rest.slice(0,comma).trim();}let prep;while((prep=rest.match(/^(softened|melted|finely chopped|chopped|diced|grated|sifted|sliced|peeled|packed|large|small|medium|frozen|fresh|pitted|unflavou?red|pure)\s+/i))){notes=[prep[1],notes].filter(Boolean).join(', ');rest=rest.slice(prep[0].length);}return {ingredient:rest||original,amount,unit,notes};}
export const normalizeIngredients=items=>(items||[]).map(parseIngredient);
function kitchenFraction(value){const whole=Math.floor(value);let best=0,error=Infinity;for(const denom of [2,3,4,8]){const n=Math.round((value-whole)*denom);const err=Math.abs(value-whole-n/denom);if(err<error){error=err;best=n===0?'':n===denom?'1':n+'/'+denom;}}if(best==='1')return String(whole+1);return [whole||'',best].filter(Boolean).join(' ')||'0';}
const densities=[[/^(?:plain |all[- ]purpose |self[- ]raising |bread )?flour$/i,120,'g'],[/^(?:unsalted |salted )?butter$/i,227,'g'],[/^(?:white |granulated |caster |brown )?sugar$/i,200,'g'],[/^(?:icing|powdered|confectioners') sugar$/i,120,'g'],[/^(?:unsweetened )?cocoa(?: powder)?$/i,85,'g'],[/^(?:sweetened )?condensed milk$/i,306,'g'],[/^golden syrup$/i,340,'g'],[/^(?:grated )?parmesan$/i,100,'g'],[/^(?:chocolate )?sprinkles$/i,160,'g'],[/^(?:whole |skim |oat |almond )?milk$/i,250,'ml'],[/^water$/i,250,'ml'],[/^(?:extra virgin )?olive oil$/i,216,'ml']];
const fmtMetric=v=>v>=10?String(Math.round(v)):String(Number(v.toFixed(1)));
function amountValues(value){return String(value).split(/[–]/).map(quantity);}
function ingredientLine(row,amount=row.amount,unit=row.unit){
 const base=[amount,unit==='whole'?'':unit,row.ingredient].filter(Boolean).join(' ').trim();
 const notes=row.notes.trim();
 if(!notes)return base;
 // Punctuation belongs to the cook. Keep one comma if either field supplies it.
 if(base.endsWith(',')||notes.startsWith(',')){
  return (base.replace(/,+$/,'').trimEnd()+', '+notes.replace(/^(,\s*)+/,'')).trimEnd();
 }
 return [base,notes].filter(Boolean).join(' ');
}
export function formatIngredient(input,ratio=1,system='metric'){
 const r=parseIngredient(input),values=amountValues(r.amount);
 if(typeof input==='string'&&!r.amount)return input.trim();
 if(!r.amount||values.some(v=>v===null||!Number.isFinite(v)))return ingredientLine(r);
 let unit=r.unit,nums=values.map(v=>v*ratio),home=['cup','tbsp','tsp'].includes(unit),metric=['g','kg','ml','L'].includes(unit),approx=false;
 const density=densities.find(([re])=>re.test(r.ingredient));
 if(system==='home'&&metric){let volume=unit==='ml'?nums:unit==='L'?nums.map(x=>x*1000):null;if(!volume&&density)volume=nums.map(x=>x*(unit==='kg'?1000:1)*250/density[1]);if(volume){const min=Math.min(...volume),factor=min>=60?250:min>=15?15:5;unit=factor===250?'cup':factor===15?'tbsp':'tsp';nums=volume.map(v=>v/factor);approx=true;home=true;}}
 if(system==='metric'&&home){const factor=unit==='cup'?250:unit==='tbsp'?15:5;nums=nums.map(x=>x*factor);unit='ml';if(density&&density[2]==='g'){nums=nums.map(v=>v*density[1]/250);unit='g';approx=true;}home=false;}
 if(system==='metric'&&unit==='kg'){nums=nums.map(v=>v*1000);unit='g';}if(system==='metric'&&unit==='L'){nums=nums.map(v=>v*1000);unit='ml';}
 const number=nums.map(v=>home?kitchenFraction(v):!unit||unit==='whole'?String(Number(v.toFixed(2))):fmtMetric(v)).join('–');
 const label=unit==='cup'&&nums.length===1&&nums[0]>1?'cups':unit;
 return ingredientLine(r,(approx?'≈ ':'')+number,label);
}
export function originalSystem(items){const rows=normalizeIngredients(items);const home=rows.filter(r=>['cup','tsp','tbsp'].includes(r.unit)).length,metric=rows.filter(r=>['g','kg','ml','L'].includes(r.unit)).length;return home>metric?'home':'metric';}
export function ingredientText(row){return ingredientLine(parseIngredient(row));}
export function scaleIngredient(row,ratio){const r=parseIngredient(row);r.amount=amountValues(r.amount).map(n=>Number.isFinite(n)&&n!==null?String(Number((n*ratio).toFixed(6))):'').join('–');return r;}
export function validateIngredients(rows){if(!rows.length)throw Error('Add at least one ingredient.');for(const r of rows){if(!r.ingredient.trim())throw Error('Every ingredient needs a name.');if(r.amount&&!amountValues(r.amount).every(v=>Number.isFinite(v)&&v>0))throw Error('Use a positive amount, decimal or fraction such as 1/2.');if(r.unit!==''&&!units.includes(r.unit))throw Error('Choose a listed ingredient unit.');}return rows;}
export function slugify(title){return String(title).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100)||'recipe';}
export const recipeSlug=r=>r.slug||slugify(r.title)+'-'+r.id.slice(0,8);
