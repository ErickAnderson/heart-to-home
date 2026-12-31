import { readdir, writeFile, readFile, unlink } from 'node:fs/promises';
async function files(dir){
 const out=[];
 for(const e of await readdir(dir,{withFileTypes:true})){
  const path=dir+'/'+e.name;
  if(e.isDirectory())out.push(...await files(path));
  else out.push(path.replace('dist/','./'));
 }
 return out;
}
// Use module identities rather than hashed filenames to find feature dependencies.
const manifest=JSON.parse(await readFile('dist/.vite/manifest.json','utf8'));
await unlink('dist/.vite/manifest.json');
const shell=new Set(['./index.html','./manifest.webmanifest']);
const printing=new Set(['./assets/fonts/NotoSans-Regular.ttf','./assets/fonts/NotoSerif-Regular.ttf']);
function include(key,group){
 const {file,imports=[],css=[],assets=[]}=manifest[key];
 if(group.has('./'+file))return;
 for(const path of [file,...css,...assets])group.add('./'+path);
 for(const id of imports)include(id,group);
}
include('index.html',shell);
include('src/attachments.js',shell);
include('src/cookbook-pdf.js',printing);
// Resolve the exporter's lazy libraries even when packages are symlinked.
for(const key of manifest['src/cookbook-pdf.js'].dynamicImports||[])include(key,printing);
for(const file of await files('dist/assets')){
 if(/^\.\/assets\/(logo-.*\.svg|logo-monochrome\.png|app-icon-.*\.png|favicon.*)$/.test(file))shell.add(file);
}
const offline=[...printing].filter(file=>!shell.has(file));
await writeFile('dist/precache.json',JSON.stringify([...shell]));
const worker=(await readFile('public/sw.js','utf8'))
 .replace('__BUILD__',Date.now().toString())
 .replace("'__PRINT_ASSETS__'",JSON.stringify(offline));
await writeFile('dist/sw.js',worker);
