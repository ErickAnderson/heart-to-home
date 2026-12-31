import assert from 'node:assert/strict';
import { readFile, access, stat } from 'node:fs/promises';
const html=await readFile('dist/index.html','utf8');
for(const match of html.matchAll(/(?:src|href)="([^"]+)"/g)){
 const url=match[1];
 if(/^(https?:|data:|#)/.test(url))continue;
 assert.ok(!url.startsWith('/'),'Asset must work under a repository subpath: '+url);
 await access('dist/'+url.replace(/^\.\//,''));
}
const manifest=JSON.parse(await readFile('dist/manifest.webmanifest','utf8'));
assert.equal(manifest.start_url,'./');assert.equal(manifest.scope,'./');
for(const icon of manifest.icons)await access('dist/'+icon.src);
const precache=JSON.parse(await readFile('dist/precache.json','utf8'));
for(const path of precache){assert.ok(path.startsWith('./'));await access('dist/'+path.slice(2));}
for(const name of ['logo-primary.svg','logo-compact.svg','logo-mark.svg','logo-stacked.svg',
 'logo-monochrome.svg','logo-mark-monochrome.svg','logo-monochrome.png',
 'favicon.ico','favicon.svg','favicon-16.png','favicon-32.png','favicon-48.png',
 ...manifest.icons.map(icon=>icon.src.split('/').pop())]){
 const path='./assets/'+name;
 assert.ok(precache.includes(path),'Branding missing offline: '+name);
 if(name.startsWith('favicon'))assert.ok(html.includes(path),'Missing browser icon: '+name);
}
const worker=await readFile('dist/sw.js','utf8');
assert.ok(!worker.includes('__BUILD__'));
const printing=JSON.parse(worker.match(/const printAssets=(\[.*\]);/)[1]);
assert.ok(printing.some(file=>file.includes('fontkit')));
assert.ok(printing.some(file=>file.endsWith('.ttf')));
for(const path of printing){
 assert.ok(!precache.includes(path));
 await access('dist/'+path.slice(2));
}
let bytes=0,css=0;
for(const path of precache){
 assert.doesNotMatch(path,/daisyui|pdf[.-]|fontkit|\.ttf$|\.(webp|jpe?g)$/i);
 const {size}=await stat('dist/'+path.slice(2));
 bytes+=size;
 if(path.endsWith('.css'))css+=size;
}
assert.ok(bytes<1_000_000,'Review offline shell size: '+bytes);
assert.ok(css<90_000,'Review theme size: '+css);
console.log('Validated app paths, manifest, icons, offline printing and shell ('+bytes+' bytes, including '+css+' bytes CSS).');
