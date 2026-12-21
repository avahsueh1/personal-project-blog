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
// Simulate studio results without logging in to production.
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
      await page.goto(base+'/gallery.html');
      await page.getByRole('button',{name:'Open On the trail'}).waitFor();
      assert.equal(await page.locator('input,select,textarea,.studio-link,[contenteditable]').count(),0);
      assert.equal(await page.locator('.intro p, #pick, #edit-caption').count(),0);
      const pinboard = [
        'The best matcha in LA!', 'Doggies sunbathing', 'A pop of pink',
        'Five more minutes…', 'Camera in tow', 'A sunbeam for teddy',
        'Hoodie hitchhiker', 'Two cooks, one mess', 'Goodnight, sunshine!',
        'My ride’s here!', 'My café plus-one', 'Found the good lighting',
        'My little movie date', 'Seeing double', 'Castle crew',
        'All dressed up for a nap', 'Table for six, please!', 'Boop to snooze',
        'Saving you a spot', 'My weighted blanket', 'Extra sprinkles, please',
        'One more minute before dark', 'One water bottle tall', 'Pancakes, powdered sugar & matcha',
        'Three under the trees', 'A handful of trouble', 'Will pose for snacks',
        'When the lights come on', 'Solar powered', 'Best photobomb ever',
        'Did someone say treats?', 'One more song!', 'Just a trim, please!',
        'On the trail'
      ];
      assert.deepEqual(await page.locator('.print span').allTextContents(), pinboard);
      await page.click('[data-view=filmstrip]');
      assert.deepEqual(await page.locator('#strip button').evaluateAll(items => items.map(b => b.getAttribute('aria-label'))), pinboard.map(c => 'Show ' + c));
      await page.click('[data-view=grid]');
      assert.deepEqual(await page.locator('.print span').allTextContents(), pinboard);
      await page.click('[data-view=pinboard]');
      await page.setViewportSize({width, height: 665});
      await page.getByRole('tab',{name:'Travel'}).click();
      assert.equal(await page.locator('.map-pin').count(), 8);
      const mapLayout = await page.evaluate(() => {
        const frame = document.querySelector('.atlas').getBoundingClientRect();
        const prints = [...document.querySelectorAll('.map-print')];
        return {
          fits: frame.top >= 0 && frame.bottom + scrollY <= innerHeight,
          visible: prints.every(el => {
            const r = el.getBoundingClientRect();
            return r.left >= frame.left && r.right <= frame.right && r.top >= frame.top && r.bottom <= frame.bottom;
          }),
          sizes: new Set(prints.map(el => el.offsetWidth)).size
        };
      });
      assert.ok(mapLayout.fits && mapLayout.visible && mapLayout.sizes >= 3, JSON.stringify(mapLayout));
      assert.equal(await page.locator('.central-america').getAttribute('aria-label'), 'Costa Rica, View 3 photos');
      assert.equal(await page.locator('.south').getAttribute('aria-label'), 'Africa, View 3 photos');
      assert.equal(await page.locator('.east').getAttribute('aria-label'), 'The Philippines, View 2 photos');
      assert.equal(await page.locator('.middle').getAttribute('aria-label'), 'Nairobi, Kenya, Play video');
      assert.equal(await page.locator('.west').getAttribute('aria-label'), 'Western US, Explore Seattle, WA, San Francisco, Point Lobos, Grand Teton');
      assert.equal(await page.locator('.bahamas').getAttribute('aria-label'), 'Bahamas, View 4 photos');
      assert.equal(await page.locator('.map-print small, #capture-details').count(), 0);
      assert.equal(await page.locator('#pinboard-panel').isVisible(),false);
      const newPhotos = new Set();
      for (const [region, stops] of [
        ['europe', { Iceland: 11, London: 6, Paris: 4 }],
        ['middle-east', { Egypt: 10, Jordan: 8, Galilee: 6 }],
        ['west', { 'San Francisco': 5, 'Point Lobos': 5 }]
      ]) {
        await page.locator('.map-pin.' + region + ' .map-print').click();
        assert.equal(await page.locator('.map-pin').count(), region === 'west' ? 4 : 3);
        for (const [name, total] of Object.entries(stops)) {
          await page.locator('.map-pin[aria-label^="' + name + ',"] .map-print').click();
          const image = page.locator('#photo-viewer img');
          const counter = page.locator('#photo-viewer .caption small');
          for (let i = 1; i <= total; i++) {
            await image.evaluate(img => img.decode());
            assert.equal(await counter.textContent(), i + ' / ' + total);
            assert.ok(await image.getAttribute('alt'));
            newPhotos.add(await image.getAttribute('src'));
            await page.keyboard.press('ArrowRight');
          }
          assert.equal(await counter.textContent(), '1 / ' + total);
          await page.keyboard.press('Escape');
        }
        await page.click('#map-back');
        assert.equal(await page.locator('.map-pin').count(), 8);
      }
      assert.equal(newPhotos.size, 55);
      await page.locator('.map-pin.east .map-print').click();
      const tripCaption = page.locator('#photo-viewer .caption');
      assert.match(await tripCaption.textContent(), /The Philippines · Clouds over the bay.*1 \/ 2/);
      await page.keyboard.press('ArrowRight');
      assert.match(await tripCaption.textContent(), /The Philippines · Beach day.*2 \/ 2/);
      await page.keyboard.press('ArrowRight');
      assert.match(await tripCaption.textContent(), /Clouds over the bay/);
      await page.keyboard.press('Escape');
      for (const [place, folder, names] of [
        ['Bahamas', 'bahamas', ['market', 'aquarium', 'tabby', 'marina']],
        ['Costa Rica', 'costa-rica', ['sunset', 'forest', 'road']],
        ['Africa', 'africa', ['valley', 'giraffe', 'elephants']]
      ]) {
        await page.locator('.map-pin[aria-label^="' + place + ',"] .map-print').click();
        for (const [i, name] of names.entries()) {
          assert.ok((await tripCaption.textContent()).startsWith(place + ' · '));
          assert.equal(await tripCaption.locator('small').textContent(), (i + 1) + ' / ' + names.length);
          const image = page.locator('#photo-viewer img');
          assert.equal(await image.getAttribute('src'), 'assets/gallery/' + folder + '/' + name + '.jpg');
          await image.evaluate(img => img.decode());
          await page.keyboard.press('ArrowRight');
        }
        assert.equal(await tripCaption.locator('small').textContent(), '1 / ' + names.length);
        await page.keyboard.press('Escape');
      }
      await page.locator('.map-pin.west .map-print').click();
      await page.locator('.map-pin[aria-label="Grand Teton, View photo"] .map-print').click();
      await page.locator('#photo-viewer img').evaluate(img => img.decode());
      assert.equal(await tripCaption.textContent(), 'Grand Teton National Park, Wyoming · A skyline with no buildings');
      await page.keyboard.press('Escape');
      await page.locator('.map-pin[aria-label="Seattle, WA, View 12 photos"] .map-print').click();
      const seen = new Set();
      for (let index = 1; index <= 12; index++) {
        assert.match(await tripCaption.textContent(), /^Seattle, WA · /);
        assert.equal(await tripCaption.locator('small').textContent(), index + ' / 12');
        const image = page.locator('#photo-viewer img');
        await image.evaluate(img => img.decode());
        seen.add(await image.getAttribute('src'));
        assert.equal(await page.locator('#play-live').isVisible(), index === 11);
        await page.keyboard.press('ArrowRight');
      }
      assert.equal(seen.size, 12);
      assert.equal(await tripCaption.locator('small').textContent(), '1 / 12');
      await page.keyboard.press('Escape');
      await page.getByRole('tab',{name:'Pinboard'}).click();
      await page.setViewportSize({width, height: 900});
      assert.deepEqual(await page.locator('.print span').allTextContents(), pinboard);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      const matcha = page.getByRole('button',{name:'Open The best matcha in LA!'});
      await matcha.click();
      assert.equal(await page.locator('#photo-viewer').evaluate(x=>x.open),true);
      assert.match(await page.locator('#photo-viewer .caption').textContent(),/The best matcha in LA!/);
      await page.keyboard.press('ArrowRight');
      assert.match(await page.locator('#photo-viewer .caption').textContent(),/Doggies sunbathing/);
      const livePins = new Set(['hoodie', 'baking', 'castle', 'stripes', 'lake', 'beach', 'concert', 'ride', 'sprinkles']);
      for (const caption of pinboard.slice(2)) {
        await page.keyboard.press('ArrowRight');
        const image = page.locator('#photo-viewer img');
        await image.evaluate(img => img.decode());
        const name = (await image.getAttribute('src')).split('/').pop().split('.')[0];
        assert.equal(await page.locator('#play-live').isVisible(), livePins.delete(name), caption);
        assert.ok((await page.locator('#photo-viewer .caption').textContent()).startsWith(caption));
      }
      assert.equal(livePins.size, 0);
      await page.keyboard.press('Escape');assert.equal(await page.locator('#photo-viewer').evaluate(x=>x.open),false);
      assert.equal(await matcha.evaluate(x=>x===document.activeElement),true);
      await page.getByRole('button',{name:'Little adventures',exact:true}).click();
      assert.deepEqual(await page.locator('.print span').allTextContents(), ['On the trail']);
      await page.getByRole('button',{name:'All',exact:true}).click();
      assert.deepEqual(await page.locator('.print span').allTextContents(), pinboard);
      await page.goto(base+'/index.html');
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
      await page.waitForSelector('.print');
      await page.goto(base+'/index.html');
      await dog.focus();
      await page.keyboard.press('Enter');
      await page.locator('#studio-login').waitFor();
      assert.equal(await page.locator('#studio-workspace').isVisible(),false);
      assert.deepEqual(errors,[]);await page.close();
    });
  }
import { after } from 'node:test';
after(async()=>{await browser.close();await new Promise(resolve=>server.close(resolve));});
