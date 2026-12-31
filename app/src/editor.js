import {icon,stepButtons,enhanceSelects} from './icons.js';
import {escapeHTML as e} from './domain.js';
import {units,parseIngredient,normalizeIngredients,validateIngredients,originalSystem} from './ingredients.js';
import {featureDialog} from './feature-dialog.js';

export function confirmChange(title,message,label,safe='Cancel',destructive=true){
 const dialog=featureDialog(title,`<p>${e(message)}</p><div class="form-actions">
  <button class="btn btn-primary" type="button">${icon('back')}${e(safe)}</button>
  <button class="btn btn-outline ${destructive?'danger':''}" type="button">${icon(destructive?'trash':'check')}${e(label)}</button></div>`);
 const [cancel,confirm]=dialog.querySelectorAll('.form-actions button');
 cancel.focus();cancel.onclick=()=>dialog.close();confirm.onclick=()=>dialog.close('confirmed');
 return new Promise(resolve=>dialog.addEventListener('close',()=>resolve(dialog.returnValue==='confirmed'),{once:true}));
}
const moveButtons=what=>['up','down'].map(dir=>`<button type="button" class="btn btn-outline" data-move="${dir}" aria-label="Move ${what} ${dir}" title="Move ${what} ${dir}">${icon(dir)}</button>`).join('');
let serial=0;
export function ingredientRow(input={unit:''}){
 const r=parseIngredient(input),id=++serial;
 return `<div class="ingredient-editor-row">
 <label>Ingredient<input class="input" data-part="ingredient" aria-label="Ingredient ${id}" value="${e(r.ingredient)}" maxlength="200"></label>
 <div class="amount-field"><label for="ingredient-amount-${id}">Amount</label><div class="quantity-control join">
 <input class="input join-item" id="ingredient-amount-${id}" data-part="amount" aria-label="Amount ${id}" value="${e(r.amount)}" maxlength="50" inputmode="text">${stepButtons(`ingredient amount ${id}`)}</div></div>
 <label>Unit<select class="select" data-part="unit" aria-label="Unit ${id}"><option value="">Select unit</option>${units.map(u=>`<option value="${u}" ${u===r.unit?'selected':''}>${u}</option>`).join('')}</select></label>
 <label>Notes <small>(optional)</small><input class="input" data-part="notes" aria-label="Notes ${id}" value="${e(r.notes)}" placeholder="e.g. softened" maxlength="500"></label>
 <div class="row-tools">${moveButtons('ingredient')}<button class="btn btn-outline danger remove-ingredient" type="button" data-action="remove-ingredient" aria-label="Remove ingredient ${id}">${icon('trash')}Remove ingredient</button></div></div>`;
}
export function readIngredientRows(container,validate=true){
 const rows=[];
 for(const el of container.querySelectorAll('.ingredient-editor-row')){
  const row=Object.fromEntries([...el.querySelectorAll('[data-part]')].map(input=>[input.dataset.part,input.value.trim()]));
  if(!Object.values(row).some(Boolean))continue;
  const section=el.closest('.ingredient-section')?.querySelector('[data-section]')?.value.trim();
  if(section)row.section=section;
  rows.push(row);
 }
 return validate?validateIngredients(rows):rows;
}
function group(container,name){
 const node=document.createElement('div');node.className='ingredient-section';
 const named=name!==undefined;
 node.innerHTML=(named?`<div class="section-editor-heading"><label>Section name<input class="input" data-section maxlength="100" value="${e(name)}" placeholder="e.g. Sauce"></label>
 <div class="row-tools">${moveButtons('section')}<button type="button" class="btn btn-outline danger" data-action="remove-section">${icon('trash')}Remove section</button></div></div>`:'')+
 '<div class="section-rows"></div>'+(named?' <button type="button" class="btn btn-outline section-add" data-action="add-section-ingredient">'+icon('plus')+'Add to this section</button>':'');
 container.append(node);
 return node;
}
export function fillIngredients(container,rows){
 const list=rows?.length?normalizeIngredients(rows):[{unit:''}];
 container.innerHTML='';
 let node,last;
 for(const row of list){
  if(!node||row.section!==last)node=group(container,row.section);
  last=row.section;
  node.querySelector('.section-rows').insertAdjacentHTML('beforeend',ingredientRow(row));
 }
 enhanceSelects(container);
 container.onclick=event=>{
  const button=event.target.closest('[data-move]');
  if(!button)return;
  const item=button.closest('.ingredient-editor-row,.ingredient-section');
  const up=button.dataset.move==='up',other=up?item.previousElementSibling:item.nextElementSibling;
  if(!other)return;
  if(up)other.before(item);else other.after(item);
  button.focus();
  const index=[...item.parentNode.children].indexOf(item)+1;
  container.closest('form').querySelector('#form-status').textContent='Moved to position '+index+'.';
 };
}
export function enteredSystem(rows){return originalSystem(rows);}
export function addSection(container){
 const node=group(container,'');
 node.querySelector('.section-rows').innerHTML=ingredientRow();
 enhanceSelects(node);node.querySelector('[data-section]').focus();
}

export function editorState(f,includeDestination=true){
 const parts=[...f.querySelectorAll('input,textarea,select')]
  .filter(el=>el.type!=='checkbox'||el.checked)
  .map(el=>[el.value,el.checked,el.files?.[0]?.lastModified,el.files?.[0]?.size]);
 return JSON.stringify([includeDestination?f.elements.destination.value:'',f.timeMode,f.removePhoto,f.removeOriginal,parts]);
}
export function setupTimes(f,r){
 const {minutes,prep_minutes:prep,cook_minutes:cook,servings,yield_unit:unit}=f.elements;
 const reset=f.querySelector('[data-total]');
 f.timeMode=r.time_mode||(r.import_text||r.source_url&&r.status==='draft'?'import':r.minutes!=null?'manual':'auto');
 function calculate(){
  if(f.timeMode==='auto')minutes.value=prep.value&&cook.value?Number(prep.value)+Number(cook.value):'';
  reset.hidden=f.timeMode!=='manual'||!prep.value||!cook.value;
 }
 f.oninput=event=>{
  if(event.target===servings&&servings.value&&!unit.value)unit.value='servings';
  if(event.target===minutes&&f.timeMode!=='import')f.timeMode='manual';
  if([prep,cook,minutes].includes(event.target))calculate();
 };
 reset.onclick=()=>{f.timeMode='auto';calculate();};
 reset.hidden=f.timeMode!=='manual'||!prep.value||!cook.value;
}
