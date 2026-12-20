import { connect, getPhotos, element } from './gallery-data.js';
const grid = document.getElementById('gallery-grid');
const status = document.getElementById('gallery-status');
const filters = document.getElementById('gallery-filters');
const viewer = document.getElementById('photo-viewer');
let opener;
viewer.querySelector('button').onclick = () => viewer.close();
viewer.addEventListener('click', e => { if (e.target === viewer) { const r=viewer.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) viewer.close(); } });
viewer.addEventListener('close', () => { document.body.style.overflow=''; opener?.focus(); });
function render(photos) {
  grid.replaceChildren();
  for (const photo of photos) {
    if (!photo.url) continue;
    const figure=element('figure', '', 'photo-card');
    const button=element('button'); button.type='button'; button.setAttribute('aria-label', 'Open photo: '+photo.caption);
    const img=element('img'); img.src=photo.url; img.alt=photo.alt_text; img.loading='lazy'; img.decoding='async';
    const caption=element('figcaption', photo.caption); caption.append(element('small', photo.category));
    button.append(img); figure.append(button,caption); grid.append(figure);
    button.onclick=()=>{ opener=button; document.getElementById('viewer-image').src=photo.url; document.getElementById('viewer-image').alt=photo.alt_text; document.getElementById('viewer-caption').textContent=photo.caption; viewer.showModal(); document.body.style.overflow='hidden'; };
  }
}
try {
  const client=await connect();
  const photos=client ? await getPhotos(client) : [{url:'/assets/ava-strawberry-portrait.jpg',caption:'A day in the strawberry fields.',alt_text:'Ava holding a bucket of strawberries in a strawberry field.',category:'Little adventures'}];
  render(photos);
  status.textContent=photos.length ? '' : 'More little moments to come.';
  if(photos.length){
    filters.hidden=false;
    for(const category of ['All',...new Set(photos.map(p=>p.category))]){
      const b=element('button',category); b.type='button'; b.setAttribute('aria-pressed',String(category==='All'));
      b.onclick=()=>{ filters.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));render(category==='All'?photos:photos.filter(p=>p.category===category)); };
      filters.append(b);
    }
  }
} catch { status.textContent='The photos couldn’t load just now. Please refresh to try again.'; }
