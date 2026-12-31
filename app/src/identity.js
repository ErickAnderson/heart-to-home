import {photo} from './data.js';

export function initials(name){
 const words=name?.trim().split(/\s+/)||[];
 return [words[0],...(words.length>1?[words.at(-1)]:[])].map(w=>Array.from(w||'')[0]).join('').toUpperCase()||'♡';
}
let cached;
export async function showPortrait(el,p){
 const path=p?.avatar_path;
 const current=()=>el.isConnected&&p.avatar_path===path;
 if(!path||!navigator.onLine){cached=null;return;}
 if(cached?.path!==path||cached.expires<Date.now()){
  cached={path,expires:Date.now()+600000,url:photo(path,'avatars').catch(()=>'')};
 }
 const url=await cached.url;
 if(!url||!current())return;
 const img=new Image();
 img.alt='';
 img.onload=()=>{if(current())el.replaceChildren(img);};
 img.src=url;
}
