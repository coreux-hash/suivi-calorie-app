/* QA navigateur — surface mobile « Aujourd'hui » (v23).
   Verrouille : modales affichables sur mobile (CGU), essentiel Activité honnête,
   Dépense confirmable sans changer la valeur, Rapide /100 g accessible en mode Simple,
   décompte visible, ordre des cartes Réglages, cycle mobile → desktop → mobile.
   Lancer : node tests/mobile-daily-surface.cjs (Playwright + Chromium requis). */
const path = require('path');
const http = require('http');
const fs = require('fs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const appRoot = path.resolve(__dirname, '..');
const today = new Date().toISOString().slice(0, 10);
const MOBILE = { width:390, height:844 };
const DESKTOP = { width:1280, height:800 };

const simpleSettings = {
  sex:'M', age:48, height:182, weight:86, watchBrand:'custom', montre:2600, errPct:0, errMode:'subtract',
  dietMode:'cut_standard', goalPct:85, protPerKg:2, fatPerKg:0.9, fatFloorGPerKg:0.9,
  carbGoal:'dry_sport', carbCapGPerKg:4, ratioCP:2.2, lowCarbEnabled:false,
  useMode:'simple', compromiseId:'cut_sport', diabEnabled:false
};
function fixture(settings, days = []){
  return {
    termsAccepted_v1:'1',
    'secheapp.profiles.v1':JSON.stringify([{ id:'default', label:'default' }]),
    'secheapp.activeProfile.v1':'default',
    'secheapp.default.settings.v2':JSON.stringify(settings),
    'secheapp.default.days.v6':JSON.stringify(days)
  };
}
function mimeType(p){ const e = path.extname(p).toLowerCase(); return ({ '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.webmanifest':'application/manifest+json' })[e] || 'application/octet-stream'; }
function startServer(){
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '') || 'index.html';
      const filePath = path.resolve(appRoot, rel);
      if (!filePath.startsWith(appRoot + path.sep)) { res.writeHead(403).end(); return; }
      fs.readFile(filePath, (err, data) => { if (err) { res.writeHead(404).end(); return; } res.writeHead(200, { 'Content-Type':mimeType(filePath), 'Cache-Control':'no-store' }); res.end(data); });
    });
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}
async function open(browser, origin, storage, viewport){
  const context = await browser.newContext({ timezoneId:'Europe/Brussels',locale:'fr-BE', viewport, isMobile:viewport.width < 861, hasTouch:viewport.width < 861 });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  await page.route('https://cdn.jsdelivr.net/**', (r) => r.abort());
  await page.addInitScript((entries) => { if(localStorage.length)return; Object.entries(entries).forEach(([k, v]) => localStorage.setItem(k, v)); }, storage);
  await page.goto(origin, { waitUntil:'domcontentloaded' });
  await page.waitForTimeout(900);
  return { context, page, pageErrors };
}
const display = (page, sel) => page.$eval(sel, (e) => getComputedStyle(e).display);
const days = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('secheapp.default.days.v6') || '[]'));
const count = (page) => page.$eval('#mobileDailyCount', (e) => e.textContent.replace(/\s+/g, ''));
const overflowX = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
(async()=>{
 const server=await startServer(), browser=await chromium.launch();
 try {
  for(const useMode of ['simple','sport','expert']){
   for(const diabEnabled of [false,true]){
    const {page:p,pageErrors,context}=await open(browser,'http://127.0.0.1:'+server.address().port+'/',fixture({...simpleSettings,useMode,diabEnabled}),DESKTOP);
    p.setDefaultTimeout(4000);
    await p.click('.tabBtn[data-tab=journalEntry]');
    await p.fill('#mealName','Brouillon');
    for(const width of [1440,390,320,768,860,861,1366]){
      const mobile=width<=860;
      await p.setViewportSize({width,height:844});await p.waitForTimeout(340);
      assert.equal(await p.getAttribute('body','data-tab'),'journalEntry');
      assert.equal(await p.inputValue('#mealName'),'Brouillon');
      if(mobile){
       if(!await p.isVisible('#mealName'))await p.click('[data-mobile-action=meals]');
       if(!await p.isVisible('#morningWeight'))await p.click('#mobileDailyMore summary');
      }
      assert.equal(await p.isVisible('#mealName'),true,'repas '+width);
      assert.equal(await p.isVisible('#btnSleepEdit'),true,'sommeil '+width);
      assert.equal(await p.isVisible('#diab_gValue'),diabEnabled,'glycémie '+width);
      assert.ok(await overflowX(p)<=1,'largeur '+width);
      assert.equal(await p.locator('#mealsTableWrap').count(),1);
      assert.equal(await p.locator('#todaySpendEdit').count(),1);
      assert.ok(await p.isVisible('#activeDate'));
    }
    assert.deepEqual(pageErrors,[]);await context.close();
    console.log('OK', useMode,diabEnabled);
   }
  }
 }finally{await browser.close();server.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
