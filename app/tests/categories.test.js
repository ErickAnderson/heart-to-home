import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialCategories,normalizeTags,splitLegacyLabels} from '../src/categories.js';
import {libraryResults} from '../src/cookbooks.js';

test('only listed categories appear in the sidebar, while other labels remain searchable',()=>{
 const old={title:'Soup',ingredients:[],tags:['dinner','freaky','healthy','naughty']};
 const recipe=splitLegacyLabels(old);
 assert.deepEqual(recipe.categories,['Dinner']);
 assert.deepEqual(recipe.tags,['freaky','healthy','naughty']);
 const results=query=>libraryResults([recipe],{query,page:1},new Set(),initialCategories);
 assert.deepEqual(results('').options,[{id:'dinner',label:'Dinner',count:1}]);
 for(const tag of old.tags)assert.equal(results(tag.toUpperCase()).total,1);
 assert.deepEqual(splitLegacyLabels({categories:[],tags:['Lunch']}).tags,['Lunch']);
});
test('tag matching ignores case and whitespace, counts characters and limits distinct tags',()=>{
 assert.deepEqual(normalizeTags([' quick  meals ','Quick meals',' vegetarian ',''],['Vegetarian']),['quick meals','Vegetarian']);
 assert.equal(normalizeTags(['🍴'.repeat(30)]).length,1);
 assert.throws(()=>normalizeTags(['🍴'.repeat(31)]),/30/);
 assert.throws(()=>normalizeTags(Array.from({length:11},(_,i)=>String(i))),/10/);
});

test('legacy aliases are exact matches and never rewrite modern tags',()=>{
 const values=['Brunch','Brekkie','mains','Starters','side dish','Baking','beverages','Christmas baking'];
 const imported=splitLegacyLabels({tags:values});
 assert.deepEqual(imported.categories,['Breakfast','Dinner','Appetizers','Sides','Desserts','Drinks']);
 assert.deepEqual(imported.tags,['Christmas baking']);
 assert.deepEqual(splitLegacyLabels({tags:values,categories:['Breakfast']}).tags,values);
});
