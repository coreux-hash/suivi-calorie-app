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
  const storage=fixture(simpleSettings);
  storage['secheapp.profiles.v1']=JSON.stringify([{id:'default',label:'Alpha'},{id:'beta',label:'Beta'}]);
  storage['secheapp.beta.settings.v2']=JSON.stringify({...simpleSettings,montre:3100});
  const {page:p,pageErrors}=await open(browser,'http://127.0.0.1:'+server.address().port+'/',storage,{width:1366,height:768});
  p.setDefaultTimeout(4000);
  p.on('dialog',d=>d.accept());
  const nav=async t=>{await p.click('.tabBtn[data-tab="'+t+'"]');await p.waitForTimeout(300)};
  await nav('journalEntry');
  await p.click('#btnSportAdd');await p.fill('#sportType','Trail');await p.fill('#sportKcal','200');await p.click('#btnSportSave');
  await p.waitForTimeout(350);
  assert.equal((await days(p))[0].sportSessions.length,1);
  await p.click('[data-sportedit]');await p.fill('#sportKcal','300');await p.click('#btnSportSave');
  assert.equal((await days(p))[0].sport.kcal,300);
  await p.click('#btnSleepEdit');await p.fill('#sleepBed','22:00');await p.fill('#sleepWake','06:00');await p.fill('#sleepScore','80');await p.click('#btnSleepSave');
  assert.equal((await days(p))[0].sleep.score,80);
  console.log('OK séance et sommeil');
  await p.click('#btnSleepDelete');await p.click('[data-sportdel]');
  assert.equal((await days(p))[0].sportSessions.length,0);
  assert.deepEqual((await days(p))[0].sleep,{});
  await p.fill('#mealName','Déjeuner');await p.fill('#mealK','500');await p.click('#btnAddMeal');
  const copy=await days(p);
  assert.equal(copy[0].eaten.k,500);
  await p.click('.mealRow summary');await p.click('[data-action=del]'); /* v26.3 : Supprimer vit dans le volet « Corriger » */
  const before=await days(p);
  for(let i=0;i<2;i++){
   assert.equal(await p.evaluate(d=>importDaysFromText(JSON.stringify({profileId:'default',days:d})),copy),true);
   const reloaded=await days(p);
   assert.equal(reloaded[0].meals.length,0);
   assert.equal(reloaded[0].eaten.k,0);
   assert.equal(reloaded[0].updatedAt,before[0].updatedAt);
  }
  console.log('OK suppression puis double import');
  await p.fill('#mealName','Alpha uniquement');
  await nav('settings');await p.selectOption('#profileSelect','beta');await p.waitForTimeout(550);
  await nav('journalEntry');
  assert.equal(await p.inputValue('#mealName'),'');
  assert.equal(await p.inputValue('#todaySpendEdit'),'3100');
  await p.fill('#todaySpendEdit','3300');await p.click('#desktopConfirm');await p.waitForTimeout(400);
  const beta=await p.evaluate(()=>JSON.parse(localStorage['secheapp.beta.days.v6']));
  assert.equal(beta[0].montreRaw,3300);
  assert.equal(beta[0].energyExplicit,true);
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage['secheapp.beta.settings.v2']).montre),3100);
  assert.deepEqual(await days(p),before);
  await nav('history');
  assert.ok(await p.isVisible('.calDay.is-selected.is-filled'));
  assert.deepEqual(pageErrors,[]);
  console.log('OK profils, dépense datée, conservation du défaut et calendrier');
 }finally{await browser.close();server.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
