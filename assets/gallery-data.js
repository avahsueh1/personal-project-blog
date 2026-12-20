import { galleryConfig } from './gallery-config.js';
export const categories = ['Little adventures', 'Family', 'Dogs', 'Everyday'];
export const configured = Boolean(galleryConfig.url && galleryConfig.publishableKey);
export async function connect(admin = false) {
  if (!configured) return null;
  const { createClient } = await import('./vendor/supabase.js');
  return createClient(galleryConfig.url, galleryConfig.publishableKey, {
    // Keep the owner signed in only while this studio page is open.
    auth: { persistSession: false, autoRefreshToken: admin, detectSessionInUrl: false, storageKey: 'ava-gallery-studio' }
  });
}
export function unwrap(result) { if (result.error) throw result.error; return result.data; }
export async function getPhotos(client) {
  const rows = unwrap(await client.from('gallery_photos').select('*').order('created_at', { ascending: false }).limit(1000));
  if (!rows.length) return [];
  const urls = unwrap(await client.storage.from('gallery').createSignedUrls(rows.map(row => row.path), 600));
  return rows.map(row => ({ ...row, url: urls.find(url => url.path === row.path)?.signedUrl }));
}
export function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
