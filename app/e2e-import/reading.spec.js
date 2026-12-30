import {test,expect} from '@playwright/test';
import {quantity} from '../src/ingredients.js';

// Source text and independent field expectations. Render at runtime so we
// can score text recognition separately from parsing without shipping photos.
const examples=[
 ['Lemon Cream','1 1/2 cups cream','Beat until thick.',1.5,'cup','cream'],
 ['Maple Glaze','1/4 teasp. salt','Stir gently.',.25,'tsp','salt'],
 ['Cocoa Milk','2 tbsp cocoa','Mix until smooth.',2,'tbsp','cocoa'],
 ['Carrot Soup','250 ml water','Bring to a boil.',250,'ml','water'],
 ['Soft Butter','100 g butter, softened','Cream butter.',100,'g','butter','softened'],
 ['Bread Rolls','3 cups flour','Knead thoroughly.',3,'cup','flour'],
 ['Fruit Salad','2 apples, chopped','Combine in a bowl.',2,'whole','apples','chopped'],
 ['Tomato Toast','1 egg yolk (beaten)','Bake for 8 minutes.',1,'whole','egg yolk','beaten'],
 ['Lime Soda','1.5 L water','Serve cold.',1.5,'L','water'],
 ['Sugar Syrup','3 tablespoons sugar','Simmer gently.',3,'tbsp','sugar'],
 ['Cinnamon Tea','1 tsp cinnamon','Stir well.',1,'tsp','cinnamon'],
 ['Potato Mash','2 kg potatoes','Boil until tender.',2,'kg','potatoes'],
 ['Roasted Beans','1 cup beans','Bake for 5-8 minutes.',1,'cup','beans'],
 ['Berry Jam','2 cups berries','Cook until thick.',2,'cup','berries'],
 ['Salad Dressing','1 tbsp oil','Whisk well.',1,'tbsp','oil'],
 ['Morning Oats','1 cup oats','Mix with milk.',1,'cup','oats']
];
const normalize=s=>s.toLowerCase().replace(/\s+/g,' ').trim();
test('score printed cards, screenshots, tilted scans and non-recipes',async({page},info)=>{
 await page.goto('/');
 const results=[];
 for(const [i,[title,ingredient,step,amount,unit,name,notes='']] of examples.entries()){
  const lines=[title,...(i%2?['Ingredients']:[]),ingredient,...(i%2?['Directions']:[]),step];
  const r=await page.evaluate(async({lines,i})=>{
   const {extractFile}=await import('/src/file-import.js');
   const canvas=document.createElement('canvas');
   canvas.width=1050;canvas.height=650;
   const ctx=canvas.getContext('2d');
   ctx.fillStyle=i%3?'white':'#f1e7cc';ctx.fillRect(0,0,1050,650);
   if(i%4===1)ctx.rotate(.023);
   ctx.fillStyle=i%4===2?'#585858':'#141414';
   lines.forEach((s,n)=>{
    ctx.font=(n?'38px ':'bold 46px ')+(i%3?'Arial':'Georgia');
    ctx.fillText(s,90,95+n*100);
   });
   const type=i%2?'image/webp':'image/png';
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,type));
   try{return await extractFile(new File([blob],'scan.'+type.split('/')[1],{type}));}
   catch(error){return {import_text:error.extracted||'',ingredients:[],steps:[]};}
  },{lines,i});
  const row=r.ingredients[0]||{};
  const text=normalize(r.import_text.replace('[Image review required]',''));
  const mapped=r.title===title&&r.ingredients.length===1&&quantity(row.amount)===amount&&row.unit===unit&&row.ingredient===name&&row.notes===notes&&r.steps.join(' ')===step;
  results.push({title,exact:text===normalize(lines.join(' ')),mapped,text,actual:!mapped?r:undefined});
 }
 const exact=results.filter(r=>r.exact).length,mapped=results.filter(r=>r.mapped).length;
 console.log('Exact normalized text',exact,'of',results.length,'Complete field matches',mapped);
 await info.attach('Reading results',{body:JSON.stringify(results,null,2),contentType:'application/json'});
 for(const line of ['Family reunion on Sunday','']){
  expect(await page.evaluate(async line=>{
   const canvas=document.createElement('canvas');canvas.width=900;canvas.height=400;
   const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,900,400);
   ctx.font='48px cursive';ctx.fillStyle='black';ctx.fillText(line,50,135);
   const file=new File([await new Promise(r=>canvas.toBlob(r))],'other.png',{type:'image/png'});
   const {extractFile,unreadable}=await import('/src/file-import.js');
   try{await extractFile(file);return false;}catch(error){return error.message===unreadable;}
  },line)).toBe(true);
 }
 expect(results.filter(r=>!r.mapped)).toEqual([]);
});
