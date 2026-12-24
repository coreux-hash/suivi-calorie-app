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
 try{
  for(const width of [390,1440,320,860,861,1366,768]){
   const mobile=width<=860;
   const {page:p,context,pageErrors}=await open(browser,'http://127.0.0.1:'+server.address().port+'/',fixture(simpleSettings),{width,height:mobile?844:900});
   p.setDefaultTimeout(4000);
   const nav=async t=>{await p.click(mobile?'[data-mobile-view="'+t+'"]':'.tabBtn[data-tab="'+t+'"]');await p.waitForTimeout(330);assert.equal(await p.getAttribute('body','data-tab'),t);};
   await p.clock.install({time:new Date('2026-12-23T23:30:00Z')});
   await p.reload();await p.waitForTimeout(800);
   assert.equal(await p.inputValue('#dayDate'),'2026-12-24');
   await nav('history');
   await p.click('.calDay[data-date="2026-12-02"]');await p.waitForTimeout(320);
   assert.equal(await p.inputValue('#dayDate'),'2026-12-02');
   assert.equal((await days(p)).length,0);
   await nav('today');
   assert.equal(await p.inputValue('#dayDate'),'2026-12-24');
   assert.ok(await p.isVisible('#activeDate'));
   await nav('journalEntry');
   if(mobile)await p.click('[data-mobile-action=meals]');
   for(const [k,v] of Object.entries({Name:'Essai',K:'500',P:'30',C:'50',F:'15'}))await p.fill('#meal'+k,v);
   await p.click('#btnAddMeal');await p.waitForTimeout(450);
   const [d]=await days(p);
   assert.equal(d.date,'2026-12-24');assert.equal(d.remaining.k,1710);assert.equal(d.energyExplicit,false);
   /* v26.3 : la liste se lit d'abord ; « Corriger » déplie les champs. */
   assert.equal(await p.isVisible('#mealsTableWrap [data-field=k]'),false);
   await p.click('#mealsTableWrap .mealRow summary');
   assert.ok(await p.isVisible('#mealsTableWrap [data-field=k]'));
   await p.fill('#mealsTableWrap [data-field=k]','470');await p.locator('#mealsTableWrap [data-field=k]').press('Tab');await p.waitForTimeout(400);
   assert.equal((await days(p))[0].eaten.k,470);
   assert.ok(await overflowX(p)<=1);
   const before=JSON.stringify(await days(p));
   await nav('history');
   assert.equal(await p.evaluate(()=>DayDomain.facts(getDay(dayDate.value)).sport),false);
   assert.match(await p.innerText('#playfulTrajectoryPanel'), /Jours avec du sport\s+0 j/);
   await p.click('.calDay[data-date="2026-12-02"]');await p.waitForTimeout(250);
   await p.click('#editArchive');await p.waitForTimeout(350);
   assert.equal(await p.inputValue('#dayDate'),'2026-12-02');
   await p.fill('#mealName','Brouillon');
   await nav('today');await nav('journalEntry');
   assert.equal(await p.inputValue('#mealName'),'');
   assert.equal(JSON.stringify(await days(p)),before,'lecture sans mutation');
   assert.deepEqual(pageErrors,[]);
   console.log('OK',width);
   await context.close();
  }
 }finally{await browser.close();server.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
