import {recipeFromHTML} from '../src/web-recipe.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decodeRecipeText,structuredRecipe,recipeFromText,importWarning} from '../src/import-parser.js';
import {parseIngredient,quantity} from '../src/ingredients.js';
import {textFromLayout} from '../src/recipe-layout.js';
import {validateImportFile} from '../src/file-import.js';
test('schema imports preserve prefixed yields and cookbook metadata',()=>{
 const r=structuredRecipe({'@type':'Recipe',name:'Kitchen biscuits',recipeYield:'Makes 12',recipeIngredient:['1 cup flour'],recipeInstructions:['Mix.']});assert.equal(r.servings,12);assert.equal(r.yield_unit,'pieces');
 const copy=structuredRecipe({title:'Kitchen biscuits',servings:24,yield_unit:'cookies',ingredients:[{ingredient:'flour',amount:'100',unit:'g',notes:''}],steps:['Bake.'],source_name:'Family card',story:'First line\nSecond line',tags:['Baking'],entry_measurements:'home',import_text:'Original card'});assert.equal(copy.yield_unit,'cookies');assert.equal(copy.source_name,'Family card');assert.equal(copy.story,'First line\nSecond line');assert.deepEqual(copy.tags,['Baking']);assert.equal(copy.entry_measurements,'home');assert.equal(copy.import_text,'Original card');
});
test('nested schema finds the recipe and volumetric yields require a serving review',()=>{
 const recipe=structuredRecipe({name:'The website',mainEntity:{'@type':'Recipe',name:'Green smoothie',recipeYield:'2 cups',recipeIngredient:['1 banana'],recipeInstructions:[{text:'Blend.'}]}});assert.equal(recipe.title,'Green smoothie');assert.equal(recipe.servings,null);assert.match(recipe.import_text,/Original yield: 2 cups/);
});
test('ingredient notes support nested parentheses and compound quantities',()=>{
 const r=parseIngredient('2 cups flour ((Note 1))');assert.equal(r.ingredient,'flour');assert.equal(r.amount,'2');assert.match(r.notes,/Note 1/);
 assert.equal(quantity(parseIngredient('1 ½ cup oats').amount),1.5);
 const compound=parseIngredient('1 tbsp 1 tsp or 1 oz margarine, softened');assert.equal(compound.ingredient,'margarine');assert.equal(compound.unit,'tbsp');assert.ok(Math.abs(quantity(compound.amount)-4/3)<.000001);assert.match(compound.notes,/original alternative: 1 oz/);
});
test('text imports retain unquantified ingredients and join wrapped steps without creating a step 15',()=>{
 const r=recipeFromText('Warm oats\nPreparation time: 4 minutes\nCooking time: 8 minutes\nIngredients\n1 cup oats\nCinnamon\nFresh fruit\nDirections\n1 Bring water to a boil.\n2 Add oats.\n3 Hold warm for at least\n15 seconds.\n4 Serve.\nMakes 6 servings\nNotes:\nUse a warm bowl.');assert.equal(r.ingredients.length,3);assert.equal(r.steps.length,4);assert.match(r.steps[2],/15 seconds/);assert.equal(r.servings,6);assert.equal(r.minutes,null);assert.equal(r.prep_minutes,4);assert.equal(r.cook_minutes,8);assert.ok(!r.steps.some(s=>s.includes('warm bowl')));
});
test('column geometry separates ingredients from the method and ignores the order of PDF streams',()=>{
 const t=(text,x,y,height=12)=>({text,x,y,height,width:text.length*6});
 const text=textFromLayout([t('Ingredients',30,90),t('Directions',350,90),t('1 cup oats',30,120),t('2 cups water',30,145),t('1 Mix.',350,120),t('2 Serve.',350,145),t('Sunshine oats',30,20,28)],600);const r=recipeFromText(text);assert.equal(r.title,'Sunshine oats');assert.equal(r.ingredients.length,2);assert.equal(r.steps.length,2);assert.deepEqual(r.steps,['Mix.','Serve.']);
});
test('OCR uses printed metric equivalents and warns about reviewing image quantities',()=>{
 const r=recipeFromText('Warm oats\nIngredients\n2 cup    Raisins    125 mL\nDirections\n1. Mix.',{preferMetricEquivalents:true});assert.deepEqual(r.ingredients[0],{ingredient:'Raisins',amount:'125',unit:'ml',notes:'printed kitchen measure: 2 cup'});r.import_text='[Image review required]\n'+r.import_text;assert.match(importWarning(r),/fractions/);
});
test('file boundaries reject unsupported formats, misleading MIME types and oversized uploads',()=>{
 assert.equal(validateImportFile({name:'recipe.webp',type:'image/webp',size:10}),'webp');
 for(const name of ['recipe.gif','recipe.txt'])assert.throws(()=>validateImportFile({name,type:'',size:10}),/Choose a PDF/);
 assert.throws(()=>validateImportFile({name:'recipe.png',type:'text/plain',size:10}),/Choose a PDF/);assert.throws(()=>validateImportFile({name:'recipe.pdf',type:'application/pdf',size:10*1024*1024+1}),/smaller than 10 MB/);
});

test('recipe imports decode decimal, hex, named and double-escaped entities as text',()=>{
 const step='Measure kimchi juice – Measure out 3 tablespoons of the kimchi juice and set aside. (Note 3 if you&#039;re short).';
 const source='https://example.org/kimchi?a=1&b=2';
 const schema={'@type':'Recipe',name:'Kimchi &amp; rice',description:'Caf&eacute; &#x1f35a;',recipeIngredient:['&frac12; cup kimchi, chef&#x27;s choice'],recipeInstructions:[{text:step},'&amp;lt;mix&amp;gt; &ndash; don&amp;#039;t boil.']};
 const recipe=recipeFromHTML('<script type="application/ld+json">'+JSON.stringify(schema)+'</script>',source);
 assert.equal(recipe.title,'Kimchi & rice');
 assert.equal(recipe.story,'Café 🍚');
 assert.equal(recipe.ingredients[0].amount,'½');
 assert.equal(recipe.ingredients[0].notes,"chef's choice");
 assert.deepEqual(recipe.steps,[step.replace('&#039;',"'"),"<mix> – don't boil."]);
 assert.equal(recipe.source_url,source);
 const pasted=recipeFromText('Kimchi &amp; rice\nIngredients\n1 cup rice\nMethod\n'+step);
 assert.deepEqual(pasted.steps,[recipe.steps[0]]);
 assert.equal(pasted.title,recipe.title);
});

test('older recipe rows decode only text fields without changing identifiers or raw URLs',()=>{
 const row={title:'A & B',story:'A &notable example\n&#x2014; serve',ingredients:[{ingredient:'sugar &amp; spice',notes:'&quot;fine&quot;',section:'Chef&#39;s'}],tags:['caf&eacute;'],slug:'a&amp;b',source_url:'https://example.org/?q=a&amp;b',source_name:'A &amp; B'};
 const recipe=decodeRecipeText(row);
 assert.equal(recipe.story,'A &notable example\n— serve');
 assert.deepEqual(recipe.ingredients,[{ingredient:'sugar & spice',notes:'"fine"',section:"Chef's"}]);
 assert.equal(recipe.tags[0],'café');
 assert.equal(recipe.slug,row.slug);
 assert.equal(recipe.source_url,row.source_url);
 assert.equal(recipe.source_name,'A & B');
 assert.deepEqual(decodeRecipeText(recipe),recipe);
});

test('unheaded cards preserve preparation, ranges, attributed source and nested ingredient groups',()=>{
 const r=recipeFromText('Berry Bars\nBy June Lee\nFor the base:\n1½ cups flour\n¼ teasp. salt\n1 egg yolk (beaten)\nFilling:\n2-3 cups berries,\nfinely chopped\n1 oz chocolate\nStir well.\nBake at 350°\nfor 5–8 minutes. Yield 3 doz. Cool completely.');
 assert.equal(r.title,'Berry Bars');
 assert.equal(r.source_author,'June Lee');
 assert.deepEqual(r.ingredients.map(i=>[i.ingredient,i.amount,i.unit,i.notes]),[
  ['flour','1½','cup',''],['salt','¼','tsp',''],['egg yolk','1','whole','beaten'],
  ['berries','2–3','cup','finely chopped'],['chocolate','1','whole','measured as oz']
 ]);
 assert.equal(r.ingredients[3].section,'Filling');
 assert.equal(r.yield_unit,'pieces');assert.equal(r.servings,36);
 assert.equal(r.cook_minutes,null);
 assert.deepEqual(r.steps,['Stir well.','Bake at 350° for 5–8 minutes.','Cool completely.']);
});
test('do not promote methods or recipe credits to titles, or nutrition notes to ingredients',()=>{
 const r=recipeFromText('1/2 cup milk\nBeat until smooth.');
 assert.equal(r.title,'');assert.equal(r.ingredients.length,1);
 assert.deepEqual(r.steps,['Beat until smooth.']);
 assert.equal(recipeFromText('Bake on a cookie sheet.').title,'');
 const headed=recipeFromText('Brown Rice\n2 oz equivalent grains.\nIngredients\n2 cups rice\nMethod\nCook for 20 minutes.');
 assert.equal(headed.ingredients.length,1);assert.equal(headed.cook_minutes,20);
});
test('one metric cup is 250 ml',async()=>{
 const {formatIngredient}=await import('../src/ingredients.js');
 assert.equal(formatIngredient('1 cup water',1,'metric'),'250 ml water');
 assert.equal(formatIngredient('250 ml milk',1,'home'),'≈ 1 cup milk');
});

test('ambiguous scanned fractions leave the amount for review and keep the source',()=>{
 const r=recipeFromText('Scones\nIngredients\n2 % cup milk\n? tsp salt\nDirections\nMix well.',{preferMetricEquivalents:true});
 assert.deepEqual(r.ingredients.map(i=>[i.ingredient,i.amount,i.unit]),[['milk','','cup'],['salt','','tsp']]);
 assert.match(r.import_text,/2 % cup milk/);
});
test('printed labels are distinct from recipe instructions',()=>{
 const r=recipeFromText('Jam Cake\nCategories: Desserts\nKeywords: Fruit, Summer\n1 cup jam\nMix well.');
 assert.deepEqual(r.categories,['Desserts']);assert.deepEqual(r.tags,['Fruit','Summer']);
 assert.deepEqual(r.steps,['Mix well.']);
});
