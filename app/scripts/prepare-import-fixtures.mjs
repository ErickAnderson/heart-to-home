import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const app=fileURLToPath(new URL('../',import.meta.url)),root=path.resolve(app,'../_internal_notes/import-e2e/fixtures');
const sources=JSON.parse(await fs.readFile(path.join(app,'e2e-import/sources.json'),'utf8'));
await fs.mkdir(root,{recursive:true});
const provenance=[];
function findRecipe(x){if(!x||typeof x!=='object')return;if([x['@type']].flat().includes('Recipe'))return x;for(const value of Object.values(x)){const found=findRecipe(value);if(found)return found;}}
for(const source of [...sources.documents,...sources.links]){
 const ext=sources.documents.includes(source)?'pdf':'html',file=source.id+'.'+ext,full=path.join(root,file);let data;
 try{data=await fs.readFile(full);}catch{const response=await fetch(source.url,{headers:{'User-Agent':'HeartToHome-RecipeImport/1.0'},signal:AbortSignal.timeout(45000)});if(!response.ok)throw Error(source.id+': HTTP '+response.status);data=Buffer.from(await response.arrayBuffer());await fs.writeFile(full,data);}
 if(ext==='pdf'){
  if(data.subarray(0,4).toString()!=='%PDF')throw Error(source.id+' is not a PDF');
  execFileSync('pdftotext',['-layout',full,path.join(root,source.id+'.txt')]);
  for(const format of ['png','jpeg'])execFileSync('pdftoppm',['-f','1','-singlefile','-scale-to','2000','-'+format,full,path.join(root,source.id)]);
  execFileSync('magick',[path.join(root,source.id+'.png'),'-units','PixelsPerInch','-density','150',path.join(root,source.id+'-scan.pdf')]);
 }else{
  let recipe;for(const match of data.toString().matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){try{recipe=findRecipe(JSON.parse(match[1]));if(recipe)break;}catch{}}
  if(!recipe)throw Error(source.id+' has no Recipe JSON-LD');await fs.writeFile(path.join(root,source.id+'-schema.json'),JSON.stringify(recipe,null,2));
 }
 provenance.push({id:source.id,url:source.url,file,sha256:createHash('sha256').update(data).digest('hex'),bytes:data.length});
 console.log('Prepared '+source.id+' ('+data.length+' bytes)');
}
await fs.writeFile(path.join(root,'provenance.json'),JSON.stringify(provenance,null,2));
console.log('PDF originals, PNG/JPG page renders, image-only PDFs and website snapshots saved to '+root);
