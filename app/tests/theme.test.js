import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {printColors} from '../src/print-colors.js';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const theme=await read('src/theme.css');
const tokens=new Map([...theme.matchAll(/--hth-([\w-]+):\s*([^;]+);/g)].map(([,name,value])=>[name,value]));
function color(name){
 const value=tokens.get(name);
 const alias=/^var\(--hth-([\w-]+)\)$/.exec(value);
 if(alias)return color(alias[1]);
 assert.match(value,/^#[\da-f]{6}$/i,name);
 return value;
}
const channels=role=>color(role).slice(1).match(/../g).map(byte=>parseInt(byte,16));
function luminance(role){
 return channels(role).reduce((sum,channel,index)=>{
  const c=channel/255;
  return sum+[.2126,.7152,.0722][index]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
 },0);
}
function contrast(fg,bg,minimum=4.5){
 const [dark,light]=[luminance(fg),luminance(bg)].sort((a,b)=>a-b);
 const ratio=(light+.05)/(dark+.05);
 assert.ok(ratio>=minimum,`${fg} on ${bg} measures ${ratio.toFixed(2)} to 1`);
}

test('Heirloom Kitchen text, focus and controls meet the minimum contrast for their surfaces',()=>{
 for(const bg of ['background','surface','field','canvas','sage-bg','butter-bg','selected-bg']){
  for(const fg of ['text','text-muted','primary'])contrast(fg,bg);
  for(const fg of ['focus','control-border'])contrast(fg,bg,3);
 }
 for(const bg of ['background','surface','secondary-hover-bg'])contrast('secondary',bg);
 for(const bg of ['primary','primary-hover','primary-pressed','error'])contrast('on-primary',bg);
 for(const state of ['info','success','warning','error'])contrast(state,state+'-bg');
});

test('static brand assets and PDF colors match the theme',async()=>{
 const manifest=JSON.parse(await read('public/manifest.webmanifest'));
 assert.equal(manifest.theme_color,color('primary'));
 assert.equal(manifest.background_color,color('background'));
 assert.ok((await read('index.html')).includes(`name="theme-color" content="${color('primary')}"`));
 for(const name of ['logo-mark','logo-compact','logo-stacked','logo-primary','favicon','app-icon','app-icon-maskable']){
  const svg=await read('public/assets/'+name+'.svg');
  assert.ok(svg.includes(color('primary')),name);
  assert.equal(svg.split(color('butter-bg')).length-1,2,name);
  assert.ok(!svg.includes(color('sage')),name);
 }
 for(const name of ['logo-mark-monochrome','logo-monochrome']){
  const inks=(await read('public/assets/'+name+'.svg')).match(/#[\da-f]{6}/gi);
  assert.deepEqual([...new Set(inks)],[color('text')]);
 }
 assert.deepEqual(manifest.icons.map(icon=>[icon.src,icon.sizes,icon.purpose]),[
  ['assets/app-icon-192.png','192x192','any'],
  ['assets/app-icon-512.png','512x512','any'],
  ['assets/app-icon-maskable-512.png','512x512','maskable']
 ]);
 for(const [role,rgb] of Object.entries(printColors))assert.deepEqual(rgb,channels(role));
});
