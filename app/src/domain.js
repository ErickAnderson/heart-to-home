import {formatIngredient} from './ingredients.js';
export const appLocale='en-US';
export const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function flag(code){return /^[A-Z]{2}$/.test(code)?[...code].map(c=>String.fromCodePoint(c.charCodeAt(0)+127397)).join(''):'';}
export function personLabel(p){return p?.name+(p?.city?' — '+p.city:'')+(p?.country?' '+flag(p.country):'');}
export function scale(text,ratio){
 const fraction={'¼':.25,'½':.5,'¾':.75,'⅓':1/3,'⅔':2/3,'⅛':.125,'⅜':.375,'⅝':.625,'⅞':.875};
 const quantity='(?:\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+(?:\\.\\d+)?[¼½¾⅓⅔⅛⅜⅝⅞]?|[¼½¾⅓⅔⅛⅜⅝⅞])';
 const number=s=>{const unicode=s.at(-1);if(fraction[unicode])return Number(s.slice(0,-1)||0)+fraction[unicode];if(s.includes('/')){const parts=s.split(/\s+/),f=parts.pop().split('/').map(Number);return (Number(parts[0])||0)+f[0]/f[1];}return Number(s);};
 return text.replace(new RegExp('^('+quantity+')(?:\\s*[–-]\\s*('+quantity+'))?'),(_,a,b)=>{const fmt=n=>{const value=number(n)*ratio;return Number.isFinite(value)?+value.toFixed(2):n;};return fmt(a)+(b?'–'+fmt(b):'');});
}

export function convert(text,system){return text.replace(/(\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d+(?:\.\d+)?))?\s*(kg|g|ml|mL|litres?|liters?|cups?|tbsp|tsp|oz|lb|fl oz|mm|°C|°F)\b/g,(all,a,b,u)=>{const metric=system==='metric',mass={kg:1000,g:1,oz:28.349523125,lb:453.59237},vol={ml:1,mL:1,litre:1000,litres:1000,liter:1000,liters:1000,cup:240,cups:240,tbsp:15,tsp:5,'fl oz':29.5735295625};let factor=1,offset=0,label=u;if(u in mass){factor=mass[u]/(metric?1:28.349523125);label=metric?'g':'oz';}else if(u in vol){factor=vol[u]/(metric?1:29.5735295625);label=metric?'ml':'fl oz';}else if(u==='°C'&&!metric){factor=1.8;offset=32;label='°F';}else if(u==='°F'&&metric){factor=5/9;offset=-32*5/9;label='°C';}else if(u==='mm'&&!metric){factor=1/25.4;label='in';}const fmt=x=>label.startsWith('°')?Math.round(x*factor+offset):+(x*factor+offset).toFixed(2);return fmt(a)+(b?'–'+fmt(b):'')+' '+label;});}
export function parseRecipeJSON(text){const data=JSON.parse(text),raw=Array.isArray(data)?data:[data];let candidates=raw.flatMap(x=>[x,...(x['@graph']||[])]);const r=candidates.find(x=>[x['@type']].flat().includes('Recipe'))||data;if(!r.name&&!r.title)throw Error('No recipe found. Paste Recipe JSON or enter it by hand.');const steps=(r.recipeInstructions||r.steps||[]).flatMap(x=>typeof x==='string'?[x]:x.itemListElement?x.itemListElement.map(i=>i.text):[x.text]).filter(Boolean);return {title:r.name||r.title,story:typeof r.description==='string'?r.description:'',ingredients:r.recipeIngredient||r.ingredients||[],steps,source_url:r.url||'',servings:4};}
export const lines=text=>text.split('\n').map(s=>s.trim()).filter(Boolean);
export function ingredientDisplay(input,ratio,prefs){return formatIngredient(input,ratio,prefs.measurements==='kitchen'||prefs.measurements==='home'?'home':'metric');}
export function temperatureDisplay(text,prefs){return text.replace(/\d+(?:\.\d+)?\s*°[CF]\b/g,s=>convert(s,prefs.temperature==='f'?'us':'metric'));}
