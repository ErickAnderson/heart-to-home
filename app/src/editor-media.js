import * as api from './data.js';
import {validateOriginal} from './file-import.js';

async function displayFile(image,edge,transparent){
 const canvas=document.createElement('canvas');
 const scale=Math.min(1,edge/Math.max(image.width,image.height));
 canvas.width=Math.max(1,Math.round(image.width*scale));
 canvas.height=Math.max(1,Math.round(image.height*scale));
 const ctx=canvas.getContext('2d');
 ctx.imageSmoothingQuality='high';
 ctx.drawImage(image,0,0,canvas.width,canvas.height);
 const file=await new Promise(resolve=>canvas.toBlob(resolve,transparent?'image/webp':'image/jpeg',.83));
 if(!file||file.size>5*1024*1024)throw Error('Try a smaller recipe photo.');
 return file;
}
export const thumbnail=path=>path?.replace('/full.','/thumb.');
export async function discardPhoto(path){
 if(api.client&&path?.includes('/dishes/'))await api.client.storage.from('recipes').remove([path,thumbnail(path)]);
}

export async function uploadDish(file,user){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024*1024)throw Error('Choose a JPG, PNG or WebP photo up to 20 MB.');
 let image,path;
 try{
  image=await createImageBitmap(file);
  const transparent=file.type!=='image/jpeg';
  const display=await displayFile(image,1600,transparent);
  if(!api.client)return api.upload(display,user);
  const card=await displayFile(image,480,transparent);
  const folder=user+'/dishes/'+crypto.randomUUID();
  const store=async(name,blob)=>{
   const {error}=await api.client.storage.from('recipes').upload(name,blob,{contentType:blob.type});
   if(error)throw error;
  };
  path=folder+'/full.'+display.type.split('/')[1];
  await store(path,display);
  await store(thumbnail(path),card);
  return path;
 }catch{
  await discardPhoto(path);
  throw Error('We couldn’t save this photo. Try another photo or a smaller file.');
 }finally{image?.close();}
}

export async function setupMedia(f,r){
 const {photo,original,share_original:share}=f.elements;
 const preview=f.querySelector('#photo-preview'),remove=f.querySelector('[data-action=remove-photo]');
 f.removePhoto=f.removeOriginal=false;
 const renderPhoto=src=>{
  if(preview.dataset.url)URL.revokeObjectURL(preview.dataset.url);
  if(src?.startsWith('blob:'))preview.dataset.url=src;
  if(src)preview.src=src;else preview.removeAttribute('src');
  preview.hidden=remove.hidden=!src;
 };
 photo.onchange=()=>{
  if(!photo.files[0])return;
  f.removePhoto=false;
  renderPhoto(URL.createObjectURL(photo.files[0]));
 };
 f.clearPhoto=()=>{photo.value='';f.removePhoto=!!r.photo_path;renderPhoto('');};
 const [savedUrl,files]=await Promise.all([api.photo(r.photo_path),r.id?api.select('recipe_attachments',{recipe_id:r.id}):[]]);
 if(!photo.files[0]&&!f.removePhoto)renderPhoto(savedUrl);
 if(!original)return;
 f.originalRow=files.find(x=>x.id===r.original_id)||files.filter(x=>x.private_source).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at))[0];
 const render=name=>{
  f.querySelector('#original-tools').hidden=!name;
  f.querySelector('.original-name').textContent=name||'';
  if(name)f.querySelector('.recipe-extras').open=true;
 };
 render(f.originalRow?.name);
 original.onchange=()=>{
  if(!original.files[0])return;
  f.removeOriginal=false;share.checked=false;render(original.files[0].name);
 };
 f.clearOriginal=()=>{original.value='';share.checked=false;f.removeOriginal=!!f.originalRow;render('');};
 f.openOriginal=async()=>original.files[0]?await validateOriginal(original.files[0]):api.attachmentBlob(f.originalRow);
}

// New originals are always staged privately. The database commits their
// visibility together with the revision-checked recipe update.
export async function saveWithMedia(f,row,old,user,publish){
 const {photo,original,share_original:share}=f.elements;
 const newOriginal=original?.files[0]?await validateOriginal(original.files[0]):null;
 const previous=f.originalRow;
 let staged,path;
 try{
  if(photo.files[0])path=await uploadDish(photo.files[0],user);
  if(newOriginal){
   if(!old){
    // The attachment bucket requires an existing, author-owned recipe.
    old=await api.saveDraft(row);
    f.dataset.id=old.id;f.dataset.revision=old.revision;f.dataset.status='draft';
   }
   staged=await api.attachFile(old,newOriginal,true);
  }
  const original_id=f.removeOriginal?null:staged?.id||previous?.id||null;
  const payload={...row,photo_path:f.removePhoto?null:path||old?.photo_path||null,
   original_id,share_original:!!(original_id&&share?.checked)};
  const saved=publish?await api.put('recipes',{...payload,status:'published',import_text:'',
    ...(old?{id:old.id}:{author_id:user})},!!old,old?.revision):
   await api.saveDraft(payload,old?.id,old?.revision);
  if(old?.photo_path&&old.photo_path!==payload.photo_path&&old.photo_path.includes('/dishes/')){
   const references=await api.select('recipes',{photo_path:old.photo_path}).catch(()=>null);
   if(references?.length===0)await discardPhoto(old.photo_path).catch(()=>{});
  }
  if(previous&&previous.id!==original_id)await api.deleteAttachment(previous).catch(()=>{});
  return saved;
 }catch(error){
  // A lost response may follow a successful commit. Check first so a retry
  // cannot remove the saved media.
  if(old&&api.client&&(staged||path)){
   const [latest]=await api.select('recipes',{id:old.id}).catch(()=>[]);
   if(latest&&staged&&latest.original_id!==staged.id)await api.deleteAttachment(staged).catch(()=>{});
   if(latest&&path&&latest.photo_path!==path)await discardPhoto(path).catch(()=>{});
  }
  throw error;
 }
}
