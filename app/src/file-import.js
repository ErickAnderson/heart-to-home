import {recipeFromText} from './import-parser.js';
import {pdfTextLayout,ocrTextLayout} from './recipe-layout.js';
export const unreadable='We couldn’t read enough of this recipe. Try a clearer photo, crop the page or enter the recipe manually.';
export function originalFile(file){
 const ext=validateImportFile(file);
 if(file.type)return file;
 const type=ext==='pdf'?'application/pdf':/^jpe?g$/.test(ext)?'image/jpeg':'image/'+ext;
 return new File([file],file.name,{type});
}
// Validate originals without any display resizing or recompression.
export async function validateOriginal(input){
 const file=originalFile(input);
 if(file.type==='application/pdf'){
  if(!(await file.slice(0,5).text()).startsWith('%PDF-'))throw Error(unreadable);
 }else if(file.type==='image/heic'){
  if(!/^ftyp(heic|heix|mif1|hevc|hevx)/.test(await file.slice(4,12).text()))throw Error(unreadable);
 }else{
  try{(await createImageBitmap(file)).close();}catch{throw Error(unreadable);}
 }
 return file;
}
export async function preparePhoto(file){
 file=originalFile(file);
 const ext=validateImportFile(file);
 if(ext==='pdf')return validateOriginal(file);
 let image;
 try{image=await createImageBitmap(file);}
 catch{throw Error(/^hei/.test(ext)?'Save this photo as a JPG, then try again.':unreadable);}
 try{
  if(!/^hei/.test(ext))return file.type?file:new File([file],file.name,{type:/^jpe?g$/.test(ext)?'image/jpeg':'image/'+ext});
  const canvas=photoCanvas(image);
  const jpg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.94));
  if(!jpg||jpg.size>10*1024*1024)throw Error('Save this photo as a JPG under 10 MB, then try again.');
  return new File([jpg],'recipe.jpg',{type:jpg.type});
 }finally{image.close();}
}
function photoCanvas(image,contrast=false){
 const canvas=document.createElement('canvas');
 const factor=Math.min(1,Math.sqrt(16000000/(image.width*image.height)));
 canvas.width=Math.round(image.width*factor);canvas.height=Math.round(image.height*factor);
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
 if(contrast)ctx.filter='grayscale(1) contrast(135%)';
 ctx.drawImage(image,0,0,canvas.width,canvas.height);
 return canvas;
}
export function validateImportFile(file){const ext=file.name.split('.').pop().toLowerCase();if(!file.size)throw Error(unreadable);const types={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',heic:'image/heic'};if(!Object.hasOwn(types,ext)||(file.type&&file.type!==types[ext]))throw Error('Choose a PDF, PNG, JPG, WebP or HEIC recipe file.');if(file.size>10*1024*1024)throw Error('Choose a recipe file smaller than 10 MB.');return ext;}
export async function extractFile(file,onProgress=()=>{}){
 const ext=validateImportFile(file);let worker,text='',usedOCR=false;
 const ocr=async(image,width,height)=>{
  if(!worker){const {createWorker}=await import('tesseract.js');worker=await createWorker('eng',1,{logger:()=>onProgress('Reading your recipe…')});}
  await worker.setParameters({tessedit_pageseg_mode:'3',preserve_interword_spaces:'1'});
  usedOCR=true;const {data}=await worker.recognize(image,{},{text:true,blocks:true});
  let formatted=ocrTextLayout(data,width);
  const words=(data.blocks||[]).flatMap(b=>b.paragraphs||[]).flatMap(p=>p.lines||[]).flatMap(l=>l.words||[]);
  const ingredients=words.find(w=>/^ingredients?:?$/i.test(w.text)),directions=words.find(w=>/^(?:directions?|instructions?|method):?$/i.test(w.text));
  // The engine has already grouped words along sloping baselines. Rebuilding
  // rows from y coordinates on a headingless card splits mixed fractions.
  if(!ingredients||!/^ingredients?[ \t]*:?[ \t]*(?:(?:directions?|instructions?|method):?)?[ \t]*$/im.test(data.text)){
   formatted=data.text;
   if(/\b\d{2,3}%/.test(formatted)&&/oven|bake|preheat/i.test(formatted)){
    await worker.setParameters({tessedit_pageseg_mode:'6'});
    const alternate=(await worker.recognize(image)).data.text;
    formatted=formatted.replace(/\b(\d{2,3})%/g,(original,n)=>alternate.includes(n+'°')?n+'°':original);
   }
  }
  if(ingredients&&directions&&directions.bbox.x0>ingredients.bbox.x0+width*.25&&Math.abs(directions.bbox.y0-ingredients.bbox.y0)<Math.max(ingredients.bbox.y1-ingredients.bbox.y0,30)*2){
   // Read independent columns separately so steps cannot drift into ingredient rows.
   const top=Math.max(0,Math.min(ingredients.bbox.y0,directions.bbox.y0)-8),left=Math.max(0,ingredients.bbox.x0-6),split=directions.bbox.x0-16;
   await worker.setParameters({tessedit_pageseg_mode:'6'});
   const footer=w=>/^(?:source:|notes:|nutrition|nutrients|tips:)$/i.test(w.text)&&w.bbox.y0>top+30;
   const leftBottom=Math.min(height,...words.filter(w=>footer(w)&&w.bbox.x0<left+60).map(w=>w.bbox.y0-6));
   const rightBottom=Math.min(height,...words.filter(w=>footer(w)&&w.bbox.x0>=split&&w.bbox.x0<split+100).map(w=>w.bbox.y0-6));
   const first=await worker.recognize(image,{rectangle:{left,top,width:split-left,height:leftBottom-top}},{text:true});
   const second=await worker.recognize(image,{rectangle:{left:split,top,width:width-split,height:rightBottom-top}},{text:true});
   const header=formatted.split(/^Ingredients\s*:?$/mi)[0];
   formatted=[header,'Ingredients',first.data.text.replace(/^\s*ingredients?\s*:?/i,''),'Directions',second.data.text.replace(/^\s*(?:directions?|instructions?|method)\s*:?/i,'')].join('\n');
  }
  // Some fonts produce one word for "1 1/2". Split only when the actual
  // digit boxes show a word-sized gap, never from the numeric value alone.
  const runs=words.filter(w=>/^\d{2,}\/\d+$/.test(w.text));
  return formatted.replace(/^(\d{2,}\/\d+)(?=\s)/gm,value=>{
   const index=runs.findIndex(w=>w.text===value);
   if(index===-1)return value;
   const symbols=runs.splice(index,1)[0].symbols||[];
   const split=value.indexOf('/')-1;
   const left=symbols[split-1]?.bbox,right=symbols[split]?.bbox;
   return left&&right&&right.x0-left.x1>(right.y1-right.y0)*.42?
    value.slice(0,split)+' '+value.slice(split):value;
  });
 };
 try{
  if(ext==='pdf'){
   const pdfjs=await import('pdfjs-dist');const {default:workerURL}=await import('pdfjs-dist/build/pdf.worker.min.mjs?url');pdfjs.GlobalWorkerOptions.workerSrc=workerURL;
   const task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,maxImageSize:16000000});const pdf=await task.promise;
   try{
    if(pdf.numPages>10)throw Error('Choose a recipe PDF with 10 pages or fewer.');
    for(let i=1;i<=pdf.numPages;i++){
     onProgress('Reading page '+i+' of '+pdf.numPages);const page=await pdf.getPage(i),initial=page.getViewport({scale:1}),content=await page.getTextContent();let pageText=pdfTextLayout(content,initial);
     if(pageText.trim().length<30){const viewport=page.getViewport({scale:Math.min(3,2400/Math.max(initial.width,initial.height))}),canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;pageText=await ocr(canvas,canvas.width,canvas.height);canvas.width=canvas.height=0;}
     text+=pageText+'\n';page.cleanup();
    }
   }finally{await task.destroy();}
  }else{
   onProgress('Reading your recipe…');
   const image=await createImageBitmap(file);
   try{
    const {width,height}=image;
    const initial=width*height>16000000?photoCanvas(image):file;
    text=await ocr(initial,initial.width||width,initial.height||height);
    const score=r=>Math.min(5,r.ingredients.filter(i=>i.amount).length)+Math.min(3,r.steps.length);
    const first=score(recipeFromText(text));
    if(first<3){
     const enhanced=photoCanvas(image,true);
     const second=await ocr(enhanced,enhanced.width,enhanced.height);
     if(score(recipeFromText(second))>first)text=second;
    }
   }finally{image.close();}
  }
  const recipe=recipeFromText(text,{preferMetricEquivalents:usedOCR});
  const useful=recipe.ingredients.some(row=>/\p{L}{2}/u.test(row.ingredient))||recipe.steps.some(step=>/\p{L}{3}/u.test(step));
  if(!useful)throw Object.assign(Error(unreadable),{extracted:text});
  recipe.import_text=(usedOCR?'[Image review required]\n':'[File review required]\n')+recipe.import_text;
  return recipe;
 }finally{if(worker)await worker.terminate();}
}
