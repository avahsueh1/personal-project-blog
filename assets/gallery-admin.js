import { connect, configured, getPhotos, unwrap, categories, element } from './gallery-data.js';
const status=document.getElementById('studio-status');
const login=document.getElementById('studio-login');
const workspace=document.getElementById('studio-workspace');
const upload=document.getElementById('studio-upload');
const photos=document.getElementById('studio-photos');
let client, previewUrl;
// Back/forward navigation can restore the whole page, including its in-memory session.
window.addEventListener('pagehide', () => { workspace.hidden = true; });
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});
function message(text){status.textContent=text;}
function busy(form, state){form.querySelectorAll('button,input,textarea,select').forEach(el=>el.disabled=state);}
async function authorize(){
  workspace.hidden=true; photos.replaceChildren(); login.hidden=false;
  const { data, error }=await client.auth.getUser();
  if(error || !data.user){message('Sign in to manage your photos.'); return;}
  const owner=unwrap(await client.from('gallery_owners').select('owner_id').eq('owner_id',data.user.id).maybeSingle());
  if(!owner){await client.auth.signOut(); message('This account does not have access to the photo studio.');return;}
  login.hidden=true; workspace.hidden=false; message('You’re signed in. Only published photos appear in your gallery.');
  await refresh();
}
function field(form,labelText,name,value,type='input'){
  const label=element('label',labelText),input=element(type);input.name=name;input.value=value;input.required=true;
  if(type==='select')categories.forEach(c=>{const opt=element('option',c);opt.value=c;input.append(opt);});
  input.value=value;if(type!=='select')input.maxLength=name==='caption'?300:500;
  label.append(input);form.append(label);return input;
}
async function refresh(){
  const rows=await getPhotos(client);photos.replaceChildren();
  if(!rows.length){photos.append(element('p','No photos yet. Add your first one above.'));return;}
  for(const row of rows){
    const form=element('form','','photo-editor');
    const img=element('img');if(row.url)img.src=row.url;img.alt=row.alt_text;img.loading='lazy';form.append(img,element('strong',row.published?'Published':'Private draft'));
    const caption=field(form,'Caption','caption',row.caption);
    const alt=field(form,'Photo description','alt_text',row.alt_text,'textarea');
    const category=field(form,'Album','category',row.category,'select');
    const actions=element('div','','photo-editor-actions');
    const save=element('button','Save changes');save.type='submit';
    const publish=element('button',row.published?'Unpublish':'Publish');publish.type='button';
    const remove=element('button','Delete');remove.type='button';actions.append(save,publish,remove);form.append(actions);photos.append(form);
    async function run(action){busy(form,true);try{await action();await refresh();}catch(e){message(e.message||'Could not save. Please try again.');}finally{busy(form,false);}}
    form.onsubmit=e=>{e.preventDefault();run(async()=>{unwrap(await client.from('gallery_photos').update({caption:caption.value.trim(),alt_text:alt.value.trim(),category:category.value}).eq('id',row.id).select().single());message('Changes saved.');});};
    publish.onclick=()=>run(async()=>{unwrap(await client.from('gallery_photos').update({published:!row.published}).eq('id',row.id).select().single());message(row.published?'Photo unpublished. Previously opened image links can remain valid for up to 10 minutes.':'Photo published to your gallery.');});
    remove.onclick=()=>{if(!confirm('Delete this photo from your gallery and storage?'))return;run(async()=>{
      unwrap(await client.from('gallery_photos').delete().eq('id',row.id).select().single());
      const {error}=await client.storage.from('gallery').remove([row.path]);
      message(error?'Removed from the gallery, but the stored file could not be deleted. Please retry cleanup in Supabase Storage.':'Photo deleted.');
    });};
  }
}
async function preparePhoto(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPG, PNG, or WebP photo. Export HEIC photos as JPG first.');
  if(file.size>20*1024*1024)throw Error('Choose a photo smaller than 20 MB.');
  const bitmap=await createImageBitmap(file);
  try{
    const scale=Math.min(1,2048/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const ctx=canvas.getContext('2d');ctx.fillStyle='#fff8f6';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.86));
    if(!blob || blob.size>6*1024*1024)throw Error('This photo is too large to upload. Please choose a smaller copy.');return blob;
  }finally{bitmap.close();}
}
login.onsubmit=async e=>{
  e.preventDefault();const data=new FormData(login);busy(login,true);message('Signing in…');
  try{unwrap(await client.auth.signInWithPassword({email:data.get('email').trim(),password:data.get('password')}));login.reset();await authorize();}
  catch{message('Sign-in failed. Check your email and password and try again.');}
  finally{busy(login,false);}
};
document.getElementById('studio-signout').onclick=async()=>{try{unwrap(await client.auth.signOut());workspace.hidden=true;photos.replaceChildren();login.hidden=false;message('Signed out.');}catch{message('Could not sign out. Please try again.');}};
upload.elements.photo.onchange=()=>{if(previewUrl)URL.revokeObjectURL(previewUrl);const f=upload.elements.photo.files[0],img=document.getElementById('upload-preview');img.hidden=!f;if(f){previewUrl=URL.createObjectURL(f);img.src=previewUrl;}};
upload.onsubmit=async e=>{
  e.preventDefault();const data=new FormData(upload);busy(upload,true);message('Preparing your photo…');let path=null;
  try{
    const blob=await preparePhoto(data.get('photo'));
    const {user}=unwrap(await client.auth.getUser());if(!user)throw Error('Please sign in again.');
    path=user.id+'/'+crypto.randomUUID()+'.jpg';message('Uploading your photo…');
    unwrap(await client.storage.from('gallery').upload(path,blob,{contentType:'image/jpeg',upsert:false}));
    const result=await client.from('gallery_photos').insert({path,caption:data.get('caption').trim(),alt_text:data.get('alt_text').trim(),category:data.get('category'),published:false});
    if(result.error){await client.storage.from('gallery').remove([path]);throw result.error;}
    upload.reset();document.getElementById('upload-preview').hidden=true;if(previewUrl)URL.revokeObjectURL(previewUrl);
    message('Draft saved. Publish it below when you’re ready.');await refresh();
  }catch(e){message(e.message||'Upload failed. Please try again.');}finally{busy(upload,false);}
};
if(!configured){message('Your photo studio is being set up. Uploads will be available after your private account is connected.');}
else{
 try{client=await connect(true);await authorize();client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){workspace.hidden=true;photos.replaceChildren();login.hidden=false;message('Please sign in.');}});}
 catch{workspace.hidden=true;message('The photo studio couldn’t connect. Please refresh to try again.');}
}
