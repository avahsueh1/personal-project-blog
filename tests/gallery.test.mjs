import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
import http from 'node:http';
import path from 'node:path';
const root=process.cwd();
const server=http.createServer((req,res)=>{
  const p=path.join(root,decodeURIComponent(req.url.split('?')[0]));
  if(!p.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(p,(err,body)=>{if(err){res.writeHead(404).end();return;}const ext=path.extname(p);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.svg':'image/svg+xml'})[ext]||'application/octet-stream');res.end(body);});
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
// Simulate the configured site without logging in to production or using personal photos.
async function mockGallery(page) {
  const user = { id: '11111111-1111-4111-8111-111111111111', email: 'owner@example.test' };
  const photo = { path: 'example.jpg', caption: 'On the trail', alt_text: 'A trail', category: 'Little adventures', published: true };
  await page.route('https://fonts.**', route => route.abort());
  await page.route('https://*.supabase.co/**', route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === '/rest/v1/gallery_photos') return route.fulfill({ json: [photo] });
    if (path === '/storage/v1/object/sign/gallery') {
      return route.fulfill({ json: [{ path: photo.path, signedURL: '/example.svg' }] });
    }
    if (path === '/storage/v1/example.svg') return route.fulfill({ path: 'assets/favicon.svg' });
    if (path === '/auth/v1/token') {
      return route.fulfill({ json: { access_token: 'test-access', refresh_token: 'test-refresh', expires_in: 3600, token_type: 'bearer', user } });
    }
    if (path === '/auth/v1/user') return route.fulfill({ json: user });
    if (path === '/rest/v1/gallery_owners') return route.fulfill({ json: [{ owner_id: user.id }] });
    return route.abort();
  });
}
for(const width of [390,1280]){
    test(`Public gallery and private studio at ${width}px`,async()=>{
      const page=await browser.newPage({viewport:{width,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(5000);
      await mockGallery(page);
      const dog = page.getByRole('link', { name: 'Sign in to photo studio' });
      await page.goto(base+'/index.html');
      assert.equal(await dog.getAttribute('href'), '/gallery-admin.html');
      await page.goto(base+'/gallery.html');await page.waitForSelector('.photo-card');
      assert.equal(await page.locator('.photo-card').count(),1);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      await page.locator('.photo-card button').click();assert.equal(await page.locator('#photo-viewer').evaluate(x=>x.open),true);
      await page.keyboard.press('Escape');assert.equal(await page.locator('#photo-viewer').evaluate(x=>x.open),false);
      assert.equal(await page.locator('.photo-card button').evaluate(x=>x===document.activeElement),true);
      await page.getByRole('button',{name:'Little adventures',exact:true}).click();assert.equal(await page.locator('.photo-card').count(),1);
      await dog.scrollIntoViewIfNeeded();
      const email = await page.locator('footer a[href^="mailto:"]').boundingBox();
      const icon = await dog.boundingBox();
      assert.ok(icon.x >= email.x + email.width - 1 && Math.abs(icon.y - email.y) < 2);
      assert.ok(await dog.locator('img').evaluate(img => img.naturalWidth > 0));
      await dog.click();
      await page.getByLabel('Email', {exact:true}).fill('owner@example.test');
      assert.equal(await page.locator('#studio-workspace').isVisible(),false);
      await page.getByLabel('Password').fill('test-only');
      await page.getByRole('button', {name:'Sign in', exact:true}).click();
      await page.getByRole('button', {name:'Save draft'}).waitFor();
      await page.getByRole('link', {name:/View gallery/}).click();
      await dog.focus();
      await page.keyboard.press('Enter');
      await page.locator('#studio-login').waitFor();
      assert.equal(await page.locator('#studio-workspace').isVisible(),false);
      assert.deepEqual(errors,[]);await page.close();
    });
  }
import { after } from 'node:test';
after(async()=>{await browser.close();await new Promise(resolve=>server.close(resolve));});
