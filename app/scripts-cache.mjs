import { readdir, writeFile, readFile } from 'node:fs/promises';
async function files(dir){let out=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=dir+'/'+e.name;if(e.isDirectory())out.push(...await files(p));else out.push(p.replace('dist/','./'));}return out;}
const assets=(await files('dist')).filter(x=>!x.endsWith('sw.js'));
await writeFile('dist/precache.json',JSON.stringify(assets));

await writeFile('dist/sw.js',(await readFile('dist/sw.js','utf8')).replace('__BUILD__',Date.now().toString()));
