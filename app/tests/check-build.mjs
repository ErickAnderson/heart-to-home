import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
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
assert.ok(!(await readFile('dist/sw.js','utf8')).includes('__BUILD__'));
console.log('Repository subpath assets, manifest, icons and offline shell validated.');
