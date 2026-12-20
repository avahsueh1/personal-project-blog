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
for(const width of [390,1280]){
    test(`Gallery and closed studio at ${width}px`,async()=>{
      const page=await browser.newPage({viewport:{width,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.goto(base+'/gallery.html');await page.waitForSelector('.photo-card');
      assert.equal(await page.locator('.photo-card').count(),1);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      await page.locator('.photo-card button').click();assert.equal(await page.locator('#photo-viewer').evaluate(x=>x.open),true);
      await page.keyboard.press('Escape');assert.equal(await page.locator('#photo-viewer').evaluate(x=>x.open),false);
      assert.equal(await page.locator('.photo-card button').evaluate(x=>x===document.activeElement),true);
      await page.getByRole('button',{name:'Little adventures',exact:true}).click();assert.equal(await page.locator('.photo-card').count(),1);
      await page.goto(base+'/gallery-admin.html');await page.waitForFunction(()=>document.querySelector('#studio-status').textContent.includes('being set up'));
      assert.equal(await page.locator('#studio-workspace').isVisible(),false);assert.equal(await page.locator('#studio-login').isVisible(),false);
      assert.deepEqual(errors,[]);await page.close();
    });
  }
import { after } from 'node:test';
after(async()=>{await browser.close();await new Promise(resolve=>server.close(resolve));});
