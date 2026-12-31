import {icon} from './icons.js';
import {escapeHTML as e} from './domain.js';
import {categoryPicker} from './categories.js';
import {originalSystem} from './ingredients.js';
import {imageReview} from './image-import.js';
import {importWarning} from './import-parser.js';

export const readingNotice='Send this recipe through Cloudflare to Google for reading. During testing, Google may review it and use it to improve its products. Use a non-sensitive sample only.';
const consent=kind=>`<label class="image-review-check" ${kind==='photo'?'hidden':''}><input class="checkbox" type="checkbox" id="${kind}-consent"><span>${readingNotice}</span></label>`;
const choice=(value,name,description,symbol)=>`<label><input class="checkbox" type="radio" name="entry-choice" value="${value}" ${value==='manual'?'checked':''}>
 ${icon(symbol)}<strong>${name}</strong><span>${description}</span></label>`;

function importPanel(action,online,connected){
 return `<fieldset class="entry-method"><legend>How would you like to add your recipe?</legend>
 <div>${choice('manual','Enter a recipe','Write out your ingredients and instructions.','edit')}
 ${choice('import','Import a recipe','Add from a website, photo, file or copied text.','import-file')}</div></fieldset>
 <section class="import-box" hidden><h2>Import a recipe</h2>
 <details name="source" id="website-recipe"><summary>${icon('import-url')}From a website</summary>
 <label class="field">Recipe link<input class="input" id="import-url" type="url" inputmode="url"></label>
 ${action('Import recipe','import-url')}</details>
 <details name="source" id="file-recipe"><summary>${icon('import-file')}From a photo or document</summary>
 <label class="field">Choose a photo or document<input class="file-input" id="recipe-import-file" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,application/pdf,image/png,image/jpeg,image/webp,image/heic"></label>
 <p class="hint">Use a clear photo or printed recipe. PDF, PNG, JPG, WebP or HEIC up to 10 MB.</p>
 <div id="file-preview" hidden><img class="scan-preview" alt="Recipe to import">
 <div class="form-actions">${action('Crop & rotate','crop-import','','btn-outline')}${action('Replace or retake','replace-import','','btn-outline')}</div></div>
 ${online?consent('photo'):''}${action('Import recipe','import-file')}</details>
 <details name="source" id="paste-recipe"><summary>${icon('import-paste')}From copied text</summary>
 <label class="field">Paste recipe text<textarea class="textarea" id="import-text" rows="6" aria-describedby="paste-limit"></textarea></label>
 <p class="hint" id="paste-limit">Paste one recipe, up to 50,000 characters.</p>
 ${online?consent('text'):''}${action('Import recipe','import-paste')}</details>
 <p id="import-status" role="status" aria-live="polite"></p>
 ${action('Cancel import','stop-import','hidden','btn-outline')}
 <div class="form-actions" id="photo-recovery" hidden>
 ${action('Try another photo','try-photo','','btn-outline')}${action('Paste recipe text','paste-photo','','btn-outline')}
 ${action('Enter manually','manual-photo','','btn-outline')}${action('Read on this device','local-photo','hidden','btn-outline')}</div>
 <p class="hint">Your imported recipe stays private until you publish it.</p>
 ${!connected?'<p class="hint">Importing and private drafts require real sign-in. They become available when shared accounts are connected.</p>':''}</section>`;
}

export function entryMarkup({r,choices,destination,catalog,connected,online,field,area,action}){
 const review=r.status==='draft',published=r.status==='published',checks=imageReview(r.import_text);
 const extra=r.servings!=null||r.minutes!=null||r.cook_minutes!=null||r.prep_minutes!=null||r.tags?.length||r.entry_measurements||review;
 const system=r.entry_measurements||(r.id?originalSystem(r.ingredients||[]):'auto');
 return `<div class="editor-heading"><h1>${review?'Review your recipe':r.id?'Edit recipe':'Add a recipe'}</h1>
 ${connected?`<a class="btn btn-outline" href="#my-recipes">${icon('drafts')}My recipes</a>`:''}</div>
 <label class="field">${published?'Cookbook':'Add to cookbook'}<select form="recipe-form" name="destination" id="destination" class="select" required ${published?'disabled':''}>
 <option value="">Choose a cookbook</option>${choices.map(b=>`<option value="${e(b.id)}" ${b.id===destination?'selected':''}>${e(b.name)}</option>`).join('')}</select></label>
 <p class="hint destination-name"></p>
 ${!choices.length||r.id&&!destination?`<p role="alert">${r.id?'Your draft is still private. You can no longer add recipes to its cookbook. ':''}Choose a cookbook you can contribute to, or create or join one first.</p><a href="#book" class="btn btn-outline">${icon('book')}Cookbooks</a>`:''}
 ${review?'<p>Private draft · Only you can see this until you publish.</p>':''}
 ${review&&r.import_text?.startsWith('Original yield:')?`<p class="hint">${e(r.import_text)}</p>`:''}
 ${!r.id?importPanel(action,online,connected):''}
 <form id="recipe-form" data-id="${e(r.id||'')}" data-status="${e(r.status||'new')}" data-revision="${r.revision||1}" novalidate>
 <section class="panel"><h2>Recipe details</h2>
 ${field('Recipe name · Required','title',r.title||'','text','required aria-label="Recipe name" maxlength="200"')}
 ${review&&(r.import_text||r.time_mode==='import')?'<p class="suggested">Suggested categories · Confirm your choices before publishing.</p>':''}
 ${categoryPicker(catalog,r.categories)}
 ${field('Recipe photo (optional)','photo','','file','accept="image/jpeg,image/png,image/webp"')}
 <p class="hint">Choose a photo of the finished dish. Select another photo to replace it.</p><img id="photo-preview" class="upload-preview" alt="Recipe photo preview" hidden>
 ${action('Remove recipe photo','remove-photo','hidden','btn-outline danger')}</section>
 <details class="panel" ${extra?'open':''}><summary>Extra details <small>(optional)</small></summary>
 <div class="recipe-basics">
 ${field('Yield','servings',r.servings??'','number','min="0.25" max="1000" step="0.25"')}
 <label class="field">Yield type<select class="select" name="yield_unit" aria-label="Yield type"><option value="">Choose a type</option>
 ${['servings','cookies','pieces'].map(x=>`<option ${r.yield_unit===x?'selected':''}>${x}</option>`).join('')}</select></label></div>
 <div class="recipe-basics">${[['Preparation','prep_minutes'],['Cooking','cook_minutes'],['Total','minutes']].map(([name,key])=>field(name+' time in minutes',key,r[key]??'','number','min="0" max="10080"')).join('')}</div>
 <button type="button" class="btn btn-outline" data-total hidden>${icon('rotate-left')}Use prep plus cooking time</button>
 <label class="field">Tags (optional)<input class="input" name="tags" value="${e((r.tags||[]).join(', '))}" placeholder="e.g. Vegetarian, Quick meals" aria-describedby="tags-help"></label>
 <p class="hint" id="tags-help">Separate tags with commas. Add up to 10 tags, 30 characters each.</p>
 <label class="field">Original measurements<select class="select" name="entry_measurements" aria-label="Original measurements">
 ${Object.entries({auto:'Detect from ingredients',metric:'Metric',home:'Home'}).map(([key,label])=>`<option value="${key}" ${system===key?'selected':''}>${label}</option>`).join('')}</select></label></details>
 <section class="panel"><h2>Ingredients</h2><p class="hint">Add at least one ingredient. Leave amounts and units blank if you don’t need them.</p>
 <div id="ingredient-editor"></div><div class="form-actions">${action('Add ingredient','add-ingredient','','btn-outline')}${action('Add ingredient section','add-section','','btn-outline')}</div></section>
 <section class="panel"><h2><label for="method-text">Instructions</label></h2><p id="method-help" class="hint">Enter one step per line. At least one step is required.</p>
 <textarea class="textarea" name="steps" id="method-text" rows="6" aria-describedby="method-help" required>${e((r.steps||[]).join('\n'))}</textarea>
 ${action('Arrange steps','reorder-steps','','btn-outline')}</section>
 <details class="panel recipe-extras" ${r.source_url||r.source_name||r.source_author||r.story||r.original_id||checks?.checks.some(c=>c.field==='source_author')?'open':''}>
 <summary>Make it yours <small>(optional)</small></summary>
 ${area('The story behind it (optional)','story',r.story||'')}
 <h3>Recipe origins <small>(optional)</small></h3><p>Preserve where this recipe came from and give credit to its original creator.</p>
 ${field('Original recipe author (optional)','source_author',r.source_author||'')}
 ${field('Source name (optional)','source_name',r.source_name||'','text','placeholder="e.g. Grandma’s handwritten cookbook"')}
 ${field('Source link (optional)','source_url',r.source_url||'','url')}
 ${connected?`<label class="field">Original recipe photo or document (optional)<input type="file" class="file-input" name="original" accept="image/jpeg,image/png,image/webp,.heic,application/pdf"></label>
 <p class="hint">Up to 10 MB. Choose another file to replace the original. This won’t scan your recipe.</p>
 <div id="original-tools" hidden><p class="original-name"></p><div class="form-actions">${action('Preview attachment','open-file','','btn-outline')}${action('Remove original','remove-original','','btn-outline danger')}</div>
 <label class="image-review-check"><input class="checkbox" type="checkbox" name="share_original" ${r.share_original?'checked':''}>Share original with cookbook members when published</label></div>`:''}</details>
 ${r.import_text?`<details><summary>Original extracted text</summary><pre class="extracted-text">${e(checks?.text??r.import_text.replace(/^\[(?:File|Image) review required\]\n/,''))}</pre></details>`:''}
 ${review&&r.import_text?.startsWith('[Image review required]')?'<label class="image-review-check"><input class="checkbox" type="checkbox" name="confirm_image_quantities" required><span>I checked the ingredients, amounts, steps and suggested categories against the original.</span></label>':''}
 <p role="status" id="form-status">${review?e(importWarning(r)):''}</p>
 <div class="editor-actions"><button type="submit" class="btn btn-primary">${icon(published?'save':'send')}${published?'Save changes':'Publish recipe'}</button>
 ${published?'':action('Save as draft','draft','','btn-outline')}
 ${action('Discard changes','discard','','btn-outline danger')}
 ${review&&(r.import_text||r.time_mode==='import')?action('Discard draft','delete-draft',`data-id="${e(r.id)}"`,'btn-outline danger'):''}</div></form>`;
}
