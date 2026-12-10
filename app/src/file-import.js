import {recipeFromText} from './import-parser.js';
import {pdfTextLayout,ocrTextLayout} from './recipe-layout.js';
export function validateImportFile(file){const ext=file.name.split('.').pop().toLowerCase();const types={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg'};if(!types[ext]||(file.type&&file.type!==types[ext]))throw Error('Choose a PDF, PNG or JPG/JPEG recipe file.');if(file.size>10*1024*1024)throw Error('Choose a recipe file smaller than 10 MB.');return ext;}
export async function extractFile(file,onProgress=()=>{}){
 const ext=validateImportFile(file);let worker,text='',usedOCR=false;
 const ocr=async(image,width,height)=>{
  if(!worker){const {createWorker}=await import('tesseract.js');worker=await createWorker('eng',1,{logger:m=>onProgress(m.status+(m.progress?' '+Math.round(m.progress*100)+'%':''))});}
  await worker.setParameters({tessedit_pageseg_mode:'3',preserve_interword_spaces:'1'});
  usedOCR=true;const {data}=await worker.recognize(image,{},{text:true,blocks:true});
  let formatted=ocrTextLayout(data,width);
  const words=(data.blocks||[]).flatMap(b=>b.paragraphs||[]).flatMap(p=>p.lines||[]).flatMap(l=>l.words||[]);
  const ingredients=words.find(w=>/^ingredients?:?$/i.test(w.text)),directions=words.find(w=>/^(?:directions?|instructions?|method):?$/i.test(w.text));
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
  return formatted;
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
   onProgress('Reading recipe image…');let image;try{image=await createImageBitmap(file);}catch{throw Error('This image could not be read. Choose a readable PNG or JPG recipe image.');}const width=image.width,height=image.height;image.close();text=await ocr(file,width,height);
  }
  if(!text.trim())throw Error('No readable text found. Try a clearer file or enter the recipe by hand.');const recipe=recipeFromText(text,{preferMetricEquivalents:usedOCR});if(usedOCR)recipe.import_text='[Image review required]\n'+recipe.import_text;return recipe;
 }finally{if(worker)await worker.terminate();}
}
