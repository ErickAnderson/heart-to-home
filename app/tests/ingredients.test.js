import {recipeFromHTML} from '../src/web-recipe.js';
import {test} from 'node:test';import assert from 'node:assert/strict';
import {parseIngredient,quantity,formatIngredient,ingredientText,originalSystem,slugify,validateIngredients} from '../src/ingredients.js';
import {structuredRecipe,recipeFromText} from '../src/import-parser.js';
test('structured rows parse fractions, preparation and count units',()=>{assert.equal(quantity('1/2'),.5);assert.equal(quantity('1 1/2'),1.5);assert.equal(quantity('½'),.5);assert.deepEqual(parseIngredient('100 g softened butter'),{ingredient:'butter',amount:'100',unit:'g',notes:'softened'});assert.deepEqual(parseIngredient('1 onion, finely chopped'),{ingredient:'onion',amount:'1',unit:'whole',notes:'finely chopped'});assert.throws(()=>validateIngredients([{ingredient:'butter',amount:'1/0',unit:'g',notes:''}]));});
test('Metric and Home convert both directions with density and useful fractions',()=>{assert.equal(formatIngredient('80 ml water',1,'home'),'≈ 1/3 cup water');assert.equal(formatIngredient('1 L milk',1,'home'),'≈ 4 1/8 cups milk');assert.equal(formatIngredient('1/3 cup water',1,'metric'),'80 ml water');assert.equal(formatIngredient('1 cup butter',1,'metric'),'≈ 227 g butter');assert.equal(formatIngredient('1 cup flour',1,'metric'),'≈ 120 g flour');assert.equal(formatIngredient('100 g butter',1,'home'),'≈ 1/2 cup butter');assert.equal(formatIngredient('100 g flour',1,'home'),'≈ 7/8 cup flour');assert.equal(formatIngredient('100 g mystery ingredient',1,'home'),'100 g mystery ingredient');assert.equal(formatIngredient('1 pinch salt',1,'home'),'1 pinch salt');assert.equal(formatIngredient('1 whole onion',1,'metric'),'1 onion');assert.equal(originalSystem(['1 cup flour','1 tsp salt']),'home');});
test('conversion leaves saved structured rows unchanged',()=>{const row={ingredient:'butter',amount:'100',unit:'g',notes:'softened'},before=JSON.stringify(row);formatIngredient(row,2,'home');assert.equal(JSON.stringify(row),before);});
test('imports map title, times, servings, structured ingredients and source',()=>{const data={'@type':'Recipe',name:'Test cake',recipeYield:'6 servings',totalTime:'PT1H15M',prepTime:'PT15M',cookTime:'PT1H',recipeIngredient:['100 g butter, softened'],recipeInstructions:[{text:'Mix.'}]};const html='<script type="application/ld+json">'+JSON.stringify(data)+'</script>';const r=recipeFromHTML(html,'https://example.com/cake');assert.equal(r.minutes,75);assert.equal(r.servings,6);assert.equal(r.ingredients[0].notes,'softened');assert.equal(r.source_url,'https://example.com/cake');const text=recipeFromText('Test cake\nServes 4\nIngredients\n1/2 cup flour\nMethod\nMix and bake.');assert.equal(text.ingredients[0].amount,'1/2');assert.equal(text.steps[0],'Mix and bake.');});
test('slugs are readable and accents normalize',()=>{assert.equal(slugify('Brazilian brigadeiro'),'brazilian-brigadeiro');assert.equal(slugify('Pão de queijo!'),'pao-de-queijo');});

test('imported ranges and parenthetical equivalents map into clean row fields',()=>{const r=parseIngredient('1 to 1 1/4 cups (250 to 310 mL) almond milk, as needed');assert.equal(r.amount,'1–1 1/4');assert.equal(r.unit,'cup');assert.equal(r.ingredient,'almond milk');assert.ok(r.notes.includes('as needed'));const banana=parseIngredient('1 large frozen banana, broken into chunks');assert.equal(banana.ingredient,'banana');assert.ok(banana.notes.includes('frozen'));const scoop=parseIngredient('1 scoop (25 g or 1/4 cup) unflavoured protein powder (optional)');assert.equal(scoop.ingredient,'protein powder');assert.ok(scoop.notes.includes('scoop'));});

test('URL importer skips site/person metadata before the Recipe record',()=>{const html='<script type="application/ld+json">{"@type":"WebSite","name":"A cooking blog"}</script><script type="application/ld+json">{"@type":"Recipe","name":"Actual recipe","recipeIngredient":["100 g butter"],"recipeInstructions":["Mix."]}</script>';assert.equal(recipeFromHTML(html,'https://example.com/recipe').title,'Actual recipe');});

test('ingredient notes keep supplied commas without adding a separator',()=>{
 const oil={amount:'1',unit:'tbsp',ingredient:'oil',notes:', vegetable, peanut or canola'};
 for(const row of [oil,{...oil,ingredient:'oil,',notes:'vegetable, peanut or canola'},{...oil,ingredient:'oil,'}]){
  assert.equal(formatIngredient(row,1,'home'),'1 tbsp oil, vegetable, peanut or canola');
  assert.equal(formatIngredient(row,2,'metric'),'30 ml oil, vegetable, peanut or canola');
  assert.equal(ingredientText(row),'1 tbsp oil, vegetable, peanut or canola');
 }
 assert.equal(formatIngredient({...oil,notes:'for frying'},1,'home'),'1 tbsp oil for frying');
 assert.equal(formatIngredient({...oil,amount:'',unit:'whole',notes:'to taste'}),'oil to taste');
 assert.equal(formatIngredient({...oil,amount:'a little',unit:'whole'}),'a little oil, vegetable, peanut or canola');
 assert.equal(ingredientText({...oil,notes:''}),'1 tbsp oil');
 assert.equal(oil.notes,', vegetable, peanut or canola');
});
