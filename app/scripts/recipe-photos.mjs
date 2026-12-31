// Regenerate the public display copies from the unmodified sample photographs.
import {chromium} from '@playwright/test';
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
const out='public/assets/recipes';
await mkdir(out,{recursive:true});
const browser=await chromium.launch();
try{
 const page=await browser.newPage();
 for(const file of await readdir('public/assets')){
  if(!file.endsWith('.jpg'))continue;
  const input=await readFile('public/assets/'+file);
  const variants=await page.evaluate(async data=>{
   const image=await createImageBitmap(await (await fetch('data:image/jpeg;base64,'+data)).blob());
   const variants={};
   for(const [size,edge,quality] of [['thumb',400,.76],['full',1600,.84]]){
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,edge/Math.max(image.width,image.height));
    canvas.width=Math.round(image.width*scale);
    canvas.height=Math.round(image.height*scale);
    const context=canvas.getContext('2d');
    context.imageSmoothingQuality='high';
    context.drawImage(image,0,0,canvas.width,canvas.height);
    variants[size]=canvas.toDataURL('image/webp',quality).split(',')[1];
   }
   image.close();
   return variants;
  },input.toString('base64'));
  for(const [size,data] of Object.entries(variants)){
   await writeFile(out+'/'+file.slice(0,-4)+'-'+size+'.webp',Buffer.from(data,'base64'));
  }
 }
}finally{await browser.close();}
