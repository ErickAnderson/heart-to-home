export function settingsDirty(form){
 if(!form||form.saved===true)return false;
 return !!form.photoChanged||[...form.elements].some(el=>el.type==='file'?el.files.length:
  ['checkbox','radio'].includes(el.type)?el.checked!==el.defaultChecked:
  ['INPUT','TEXTAREA'].includes(el.tagName)&&el.value!==el.defaultValue);
}
export function unsaved(){
 return [...document.querySelectorAll('#book-settings,#profile-form,#preference-form,#new-book,#grocery-form,#comment-form')].find(settingsDirty);
}
let pending=0,failed=false,timer;
export function isSaving(){return pending>0;}
export async function saving(task){
 const indicator=document.querySelector('#save-state');
 clearTimeout(timer);
 if(!pending)failed=false;
 pending++;
 indicator.dataset.tone='info';indicator.textContent='Saving…';
 try{return await task();}
 catch(error){failed=true;throw error;}
 finally{
  if(!--pending){
   indicator.dataset.tone='success';indicator.textContent=failed?'':'Saved';
   timer=setTimeout(()=>indicator.textContent='',2000);
  }
 }
}
