import * as api from './data.js';
import {escapeHTML as e,appLocale} from './domain.js';
import {icon} from './icons.js';
import {initials,showPortrait} from './identity.js';
import {confirmChange} from './editor.js';
import {displayFile} from './editor-media.js';
import {rememberIdentity} from './offline.js';
import {settingsDirty} from './unsaved.js';

const regions=new Intl.DisplayNames([appLocale],{type:'region',fallback:'none'});
const country=code=>/^[A-Z]{2}$/.test(code)?regions.of(code)||code:'';
// Offer current region codes only. A saved legacy code remains intact
// when the user leaves the displayed country unchanged.
const codes=`AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ
 BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ
 CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ
 DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR
 GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY
 HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP
 KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY
 MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ
 NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY
 QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ
 TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ
 VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW`.split(/\s+/);
function countries(){
 return codes.map(code=>[country(code),code]).sort(([a],[b])=>a.localeCompare(b,appLocale));
}
const accordion=(symbol,label,body)=>`<details class="panel profile-section"><summary>${icon(symbol)}${label}${icon('down')}</summary>${body}</details>`;
const radios=(name,legend,values,selected)=>`<fieldset><legend>${legend}</legend>${values.map(([key,title])=>
 `<label><input type="radio" name="${name}" value="${key}" ${selected===key?'checked':''}>${title}</label>`).join('')}</fieldset>`;
function preferences(prefs){
 return `<form id="preference-form"><p>Choose how measurements appear when you’re following a recipe.</p>
 ${radios('measurements','Ingredient measurements',[['metric','Metric (g & ml)'],['kitchen','Home (cups & spoons)']],prefs.measurements)}
 ${radios('temperature','Oven temperature',[['c','Celsius (°C)'],['f','Fahrenheit (°F)']],prefs.temperature)}
 <p>Measurements are converted where possible. Some conversions are approximate, depending on the ingredient. Your original recipe measurements are always preserved.</p>
 <details><summary>About measurements</summary><p>A cup is 250 ml, a tablespoon is 15 ml and a teaspoon is 5 ml. Weights convert to cups only when an ingredient equivalent is available.</p></details>
 <button class="btn btn-primary" type="submit">${icon('save')}Save preferences</button></form>`;
}
function account(me,admin,action){
 return `${me.email?`<p>Email<br><strong>${e(me.email)}</strong></p>`:''}
 ${admin?`<a class="btn btn-outline" href="#admin">${icon('admin')}Admin</a>`:''}
 ${api.connected&&import.meta.env.VITE_AUTH_EMAIL_RECOVERY_ENABLED==='true'?`<a class="btn btn-outline" href="#recovery">${icon('reset')}Change password</a>`:''}
 ${api.connected?`<p>To request account deletion, contact the Heart to Home project owner.</p>${action('Sign out','signout','','btn-outline')}`:'<p>You’re reviewing locally. Your changes stay on this device.</p>'}`;
}
async function removeAvatar(path,user){
 if(api.client&&path?.startsWith(user+'/'))await api.client.storage.from('avatars').remove([path]).catch(()=>{});
}
export async function profileView({shell,profile,me,admin,prefs,action,notice,problem,saving,active,update}){
 const [books,recipes]=await Promise.all([api.select('cookbooks'),api.contributions(me.id)]);
 if(!active())return;
 const ids=new Set(books.map(b=>b.id));
 const shared=recipes.filter(r=>ids.has(r.cookbook_id)).length;
 shell(`<div class="my-profile"><h1>My profile</h1><section class="profile-hero"></section>
 <div class="profile-editor"></div>
 ${accordion('cook','Cooking preferences',preferences(prefs))}
 ${accordion('account','My account',account(me,admin,action))}</div>`,'profile');
 const root=document.querySelector('.my-profile');
 const hero=root.querySelector('.profile-hero'),editor=root.querySelector('.profile-editor');
 const pref=root.querySelector('#preference-form');
 const badge=()=>`<span class="profile-photo" aria-hidden="true">${e(initials(profile.name))}</span>`;
 function summary(focus){
  const location=[profile.city,country(profile.country)].filter(Boolean).join(', ');
  hero.innerHTML=`${badge()}<h2>${e(profile.name)}</h2>
   ${location?`<p>${e(location)}</p>`:''}
   ${profile.bio?`<p class="bio"><strong>About me</strong><br>${e(profile.bio)}</p>`:''}
   <button class="btn btn-primary" type="button">${icon('edit')}Edit profile</button>
   <div class="profile-stats"><div><strong>${ids.size}</strong>Cookbooks joined</div>
   <a href="#my-recipes/published"><strong>${shared}</strong>Recipes shared</a></div>`;
  showPortrait(hero.querySelector('.profile-photo'),profile);
  hero.querySelector('button').onclick=edit;
  hero.hidden=false;
  editor.replaceChildren();
  if(focus)hero.querySelector('button').focus();
 }
 summary(false);
 function edit(){
  const choices=countries(),original=country(profile.country);
  hero.hidden=true;
  editor.innerHTML=`<form id="profile-form" class="panel">
   <h2>Edit profile</h2><p>Your name, photo, location and About me can be seen by people in your shared cookbooks. Your email and account details are private.</p>
   <div class="avatar-edit">${badge()}
   <input id="avatar-file" type="file" hidden accept="image/jpeg,image/png,image/webp">
   <button type="button" class="btn btn-outline" data-choose></button>
   <button type="button" class="btn btn-outline" data-undo hidden>${icon('back')}Cancel photo change</button>
   <button type="button" class="btn btn-outline danger" data-remove>${icon('trash')}Remove photo</button></div>
   <p class="hint">Choose a JPG, PNG or WebP photo up to 5 MB.</p>
   <label class="field">Display name<input class="input" name="name" required maxlength="80" pattern=".*\\S.*" value="${e(profile.name)}"></label>
   <label class="field">City or town<input class="input" name="city" maxlength="100" value="${e(profile.city)}"></label>
   <label class="field">Country<input class="input" type="search" name="country" list="countries" autocomplete="off" placeholder="Search countries" value="${e(original)}"></label>
   <datalist id="countries">${choices.map(([name])=>`<option value="${e(name)}"></option>`).join('')}</datalist>
   <label class="field">About me<textarea class="textarea" name="bio" maxlength="200" rows="3" aria-describedby="bio-count" placeholder="e.g. I love baking with my grandchildren.">${e(profile.bio)}</textarea></label>
   <small id="bio-count"></small>
   <p role="alert" hidden></p><div class="form-actions"><button class="btn btn-primary" type="submit">${icon('save')}Save profile</button>
   <button type="button" class="btn btn-outline" data-cancel>${icon('close')}Cancel</button></div></form>`;
  const form=editor.querySelector('form'),find=q=>form.querySelector(q),fields=form.elements;
  const file=find('#avatar-file'),error=find('[role=alert]');
  const fail=message=>{error.hidden=false;error.textContent=message;};
  const count=()=>find('#bio-count').textContent=fields.bio.value.length+' / 200 characters';
  fields.bio.oninput=count;count();
  fields.country.oninput=()=>fields.country.setCustomValidity('');
  let preview=null,version=0;
  const render=()=>{
   const current=++version;
   const visible=preview||(!form.removeAvatar&&profile.avatar_path);
   const old=find('.profile-photo');old.outerHTML=badge();
   const photo=find('.profile-photo');
   if(preview){
    const img=new Image();img.alt='';img.src=URL.createObjectURL(preview);
    img.onload=img.onerror=()=>URL.revokeObjectURL(img.src);photo.replaceChildren(img);
   }else if(visible)showPortrait(photo,profile);
   find('[data-choose]').innerHTML=icon('camera')+(visible?'Change photo':'Add photo');
   find('[data-remove]').hidden=!visible;
   find('[data-undo]').hidden=!preview&&!form.removeAvatar;
   form.photoChanged=!!preview||!!form.removeAvatar;
   return current;
  };
  render();
  find('[data-choose]').onclick=()=>file.click();
  find('[data-remove]').onclick=()=>{preview=null;form.removeAvatar=!!profile.avatar_path;render();};
  find('[data-undo]').onclick=()=>{preview=null;form.removeAvatar=false;render();};
  file.onchange=async()=>{
   const input=file.files[0];if(!input)return;
   file.value='';error.hidden=true;
   if(!['image/jpeg','image/png','image/webp'].includes(input.type)||input.size>5*1024*1024)return fail('Choose a JPG, PNG or WebP photo up to 5 MB.');
   const request=++version;
   let image;
   find('[type=submit]').disabled=true;
   try{
    image=await createImageBitmap(input);
    const blob=await displayFile(image,512,.84,input.type==='image/jpeg');
    if(request===version){preview=blob;form.removeAvatar=false;render();}
   }catch{fail('We couldn’t open that photo. Try another picture.');}
   finally{image?.close();find('[type=submit]').disabled=false;}
  };
  find('[data-cancel]').onclick=async()=>{
   if(settingsDirty(form)&&!await confirmChange('Discard profile changes?','Your unsaved profile edits will be lost.','Discard changes','Keep editing'))return;
   summary(true);
  };
  form.onsubmit=async event=>{
   event.preventDefault();event.stopPropagation();
   if(form.inert)return;
   const typed=fields.country.value.trim(),key=typed.toLowerCase();
   const code=typed===original?profile.country||'':typed?choices.find(([n,c])=>[n.toLowerCase(),c.toLowerCase()].includes(key))?.[1]:'';
   if(code===undefined){fields.country.setCustomValidity('Choose a country from the list or clear this field.');fields.country.reportValidity();return;}
   const old=profile.avatar_path;
   let path;
   error.hidden=true;
   form.inert=true;
   try{
    const saved=await saving(async()=>{
     if(preview)path=await api.upload(preview,me.id,'avatars');
     return api.put('profiles',{id:me.id,name:fields.name.value.trim(),city:fields.city.value.trim(),country:code,
      bio:fields.bio.value.trim(),avatar_path:path||(form.removeAvatar?null:old)},true);
    });
    if(old!==saved.avatar_path)removeAvatar(old,me.id);
    if(!active())return;
    for(const key of ['name','city','country','bio','avatar_path'])profile[key]=saved[key];
    update();rememberIdentity(profile).catch(()=>{});
    summary(true);notice('Your profile has been updated.');
   }catch{if(path)removeAvatar(path,me.id);fail('We couldn’t save your profile. Check your connection and try again.');}
   finally{form.inert=false;}
  };
  fields.name.focus();
 }
 pref.onsubmit=async event=>{
  event.preventDefault();event.stopPropagation();
  if(pref.inert)return;
  pref.inert=true;
  try{
   const {measurements,temperature}=pref.elements;
   const saved=await saving(()=>api.put('profiles',{id:me.id,measurements:measurements.value,temperature:temperature.value},true));
   if(!active())return;
   Object.assign(prefs,{measurements:saved.measurements,temperature:saved.temperature});
   Object.assign(profile,prefs);rememberIdentity(profile).catch(()=>{});
   for(const input of pref.querySelectorAll('input'))input.defaultChecked=input.checked;
   notice('Cooking preferences saved.');
  }catch{problem('We couldn’t save your preferences. Check your connection and try again.');}
  finally{pref.inert=false;}
 };
}
