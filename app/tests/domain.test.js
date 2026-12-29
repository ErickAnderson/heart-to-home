import {parsePastedRecipe,readCookbook} from '../src/recipe-import-ui.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scale,flag,personLabel,ingredientDisplay,temperatureDisplay,escapeHTML} from '../src/domain.js';
test('profile location labels use country flags',()=>{assert.equal(flag('BR'),'🇧🇷');assert.equal(flag('CA'),'🇨🇦');assert.equal(flag('invalid'),'');assert.equal(personLabel({name:'Erick',city:'Indaiatuba',country:'BR'}),'Erick — Indaiatuba 🇧🇷');});
test('servings scale ranges and preserve non-numeric ingredients',()=>{assert.equal(scale('2–3 tsp water',2),'4–6 tsp water');assert.equal(scale('200 g flour',1.5),'300 g flour');assert.equal(scale('Salt to taste',2),'Salt to taste');});
test('kitchen units use ingredient density; unknown weights are preserved',()=>{assert.equal(ingredientDisplay('120 g flour',2,{measurements:'kitchen'}),'≈ 2 cups flour');assert.equal(ingredientDisplay('200 g tomatoes',1,{measurements:'kitchen'}),'200 g tomatoes');assert.equal(ingredientDisplay('2 tbsp oil',1,{measurements:'metric'}),'30 ml oil');});
test('oven preferences are independent of ingredient preferences',()=>{assert.equal(temperatureDisplay('Bake at 180°C for 12 minutes.',{measurements:'metric',temperature:'f'}),'Bake at 356 °F for 12 minutes.');assert.equal(temperatureDisplay('350°F',{temperature:'c'}),'177 °C');});
test('structured import finds recipe graph, preserves instructions',()=>{assert.deepEqual(parsePastedRecipe(JSON.stringify({'@graph':[{'@type':'Recipe',name:'Cake',recipeIngredient:['120 g flour'],recipeInstructions:[{text:'Mix.'}]}]})).steps,['Mix.']);assert.throws(()=>parsePastedRecipe('{}'));assert.equal(escapeHTML('<img onerror="bad">'),'&lt;img onerror=&quot;bad&quot;&gt;');});

test('scaling handles common fractions and mixed quantities',()=>{assert.equal(scale('1/2 cup milk',2),'1 cup milk');assert.equal(scale('1 1/2 cups flour',2),'3 cups flour');assert.equal(scale('½ tsp salt',2),'1 tsp salt');assert.equal(scale('1½ cups milk',2),'3 cups milk');});

test('saved cookbooks accept earlier downloads and pasted copies and give readable errors',async()=>{
 const saved=JSON.stringify({recipes:[{title:'Berry pancakes',ingredients:['1 egg'],steps:['Mix.']}]});
 const [recipe]=await readCookbook(new File([saved],'heart-to-home-recipes.json'));
 assert.equal(recipe.title,'Berry pancakes');
 assert.deepEqual(await readCookbook(saved),[recipe]);
 await assert.rejects(readCookbook(''),/Paste your saved cookbook/);
 await assert.rejects(readCookbook(undefined),/Choose a cookbook file/);
 await assert.rejects(readCookbook('{"recipes":['),/We couldn’t read this copy/);
 await assert.rejects(readCookbook('null'),/No recipes found/);
 await assert.rejects(readCookbook('{"recipes":[null]}'),/read one of the recipes/);
});
