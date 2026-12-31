// Preserve stored sample identifiers and the paired full/thumb convention
// used for private dish photos and cookbook covers.
export function thumbnail(path){
 if(path?.startsWith('sample:'))return path.replace(/\.jpg$/, '-thumb.webp');
 return path?.replace('/full.','/thumb.');
}
export function sampleURL(path){
 const name=path.slice(7).replace(/\.jpg$/, '-full.webp');
 return /^[a-z0-9-]+-(full|thumb)\.webp$/.test(name)?import.meta.env.BASE_URL+'assets/recipes/'+name:'';
}

// Re-encoding the displayed pixels omits EXIF and location metadata.
// Recipe scans and source attachments never enter this pipeline.
export async function encodeDisplay(canvas,quality,opaque){
 const encode=type=>new Promise(resolve=>canvas.toBlob(resolve,type,quality));
 let file=await encode('image/webp');
 // Some browsers fall back to PNG when a requested encoder is unavailable.
 if(file?.type!=='image/webp')file=await encode(opaque?'image/jpeg':'image/png');

 if(!file||file.size>5*1024*1024)throw Error('Try a smaller recipe photo.');
 return file;
}
