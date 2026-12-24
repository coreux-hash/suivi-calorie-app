/* QA navigateur — Historique en deux zones (v26.4).
   Verrouille : ordre Analyse (semaine, tendances, poids, activité et charge) puis Archives (calendrier
   et jour choisi, glycémie, badges) sur téléphone et ordinateur, en modes Simple et Tout ; ordre conservé
   après un aller-retour de largeur ; accès au calendrier (bouton mobile, pastille de charge) ; aucun
   débordement horizontal ; aucune écriture des journées en consultant l'Historique.
   Lancer : node tests/history-zones.cjs (Playwright + Chromium requis). */
const path = require('path');
const http = require('http');
const fs = require('fs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const appRoot = path.resolve(__dirname, '..');
const settings = (useMode, diabEnabled = false) => ({
  sex:'M', age:48, height:182, weight:86, watchBrand:'custom', montre:2600, errPct:0, errMode:'subtract',
  dietMode:'cut_standard', goalPct:85, protPerKg:2, fatPerKg:0.9, fatFloorGPerKg:0.9,
  carbGoal:'dry_sport', carbCapGPerKg:4, ratioCP:2.2, lowCarbEnabled:false,
  useMode, compromiseId:'cut_sport', diabEnabled
});
function fixture(s){
  return {
    termsAccepted_v1:'1',
    'secheapp.profiles.v1':JSON.stringify([{ id:'default', label:'default' }]),
    'secheapp.activeProfile.v1':'default',
    'secheapp.default.settings.v2':JSON.stringify(s),
    'secheapp.default.days.v6':JSON.stringify([])
  };
}
const mime = (p) => ({ '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.webmanifest':'application/manifest+json' })[path.extname(p).toLowerCase()] || 'application/octet-stream';
function startServer(){
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '') || 'index.html';
      const filePath = path.resolve(appRoot, rel);
      if (!filePath.startsWith(appRoot + path.sep)) { res.writeHead(403).end(); return; }
      fs.readFile(filePath, (err, data) => { if (err) { res.writeHead(404).end(); return; } res.writeHead(200, { 'Content-Type':mime(filePath), 'Cache-Control':'no-store' }); res.end(data); });
    });
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}
async function open(browser, origin, storage, width){
  const mobile = width < 861;
  const context = await browser.newContext({ timezoneId:'Europe/Brussels', locale:'fr-BE', viewport:{ width, height:mobile ? 844 : 900 }, isMobile:mobile, hasTouch:mobile });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  await page.route('https://cdn.jsdelivr.net/**', (r) => r.abort());
  await page.addInitScript((entries) => { if (localStorage.length) return; Object.entries(entries).forEach(([k, v]) => localStorage.setItem(k, v)); }, storage);
  await page.goto(origin, { waitUntil:'domcontentloaded' });
  await page.waitForTimeout(900);
  return { context, page, pageErrors };
}
async function goHistory(page, width){
  await page.click(width < 861 ? '[data-mobile-view="history"]' : '.tabBtn[data-tab="history"]');
  await page.waitForTimeout(500);
}
const ORDER = ['#playfulTrajectoryPanel', '#historyTrendPanel', '#historyHealthPanel', '#historyActivityPanel', '#historyMainPanel', '#historyDiabPanel', '#playfulBadgesPanel'];
const ANALYSIS = ['#playfulTrajectoryPanel', '#historyTrendPanel', '#historyHealthPanel', '#historyActivityPanel'];
/* Position et zone de chaque panneau visible. */
const layout = (page) => page.evaluate((sels) => sels.map((sel) => {
  const el = document.querySelector(sel);
  const r = el.getBoundingClientRect();
  const visible = getComputedStyle(el).display !== 'none' && r.height > 0;
  const zone = el.closest('.histZone');
  return { sel, visible, top:Math.round(r.top + scrollY), bottom:Math.round(r.bottom + scrollY), zone:zone ? (zone.classList.contains('histZone--analysis') ? 'analysis' : 'archives') : null };
}), ORDER);
function assertOrder(items, label, expectedVisible){
  const shown = items.filter((i) => i.visible);
  assert.deepEqual(shown.map((i) => i.sel), expectedVisible, `${label}: panneaux visibles`);
  for (let i = 1; i < shown.length; i++) {
    assert.ok(shown[i].top >= shown[i - 1].top, `${label}: ${shown[i].sel} avant ${shown[i - 1].sel}`);
  }
  shown.forEach((i) => assert.equal(i.zone, ANALYSIS.includes(i.sel) ? 'analysis' : 'archives', `${label}: zone de ${i.sel}`));
  const lastAnalysis = Math.max(...shown.filter((i) => i.zone === 'analysis').map((i) => i.bottom));
  const firstArchive = Math.min(...shown.filter((i) => i.zone === 'archives').map((i) => i.top));
  assert.ok(firstArchive > lastAnalysis, `${label}: les Archives commencent sous l'Analyse`);
}
const overflowX = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const inViewport = (page, sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= -2 && r.top < innerHeight * 0.6; }, sel);
const days = (page) => page.evaluate(() => localStorage.getItem('secheapp.default.days.v6'));

(async () => {
  const server = await startServer();
  const origin = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  let groups = 0;
  try {
    const all = ORDER.filter((s) => s !== '#historyDiabPanel');
    const cases = [
      { mode:'expert', diab:false, expected:all },
      { mode:'simple', diab:false, expected:all.filter((s) => s !== '#historyTrendPanel') },
      { mode:'sport', diab:false, expected:all.filter((s) => s !== '#historyTrendPanel') },
      { mode:'expert', diab:true, expected:ORDER }
    ];
    for (const c of cases) {
      for (const width of [320, 390, 768, 900, 1280, 1440]) {
        const { context, page, pageErrors } = await open(browser, origin, fixture(settings(c.mode, c.diab)), width);
        const before = await days(page);
        await goHistory(page, width);
        const label = `${c.mode}${c.diab ? '+diab' : ''} ${width}px`;
        assertOrder(await layout(page), label, c.expected);
        assert.ok(await overflowX(page) <= 0, `${label}: débordement horizontal`);
        assert.equal(await page.evaluate(() => { const b = document.getElementById('sportSleep7d'); return !!b && !!b.closest('#historyActivityPanel') && b.textContent.includes('Synthèse 7 jours'); }), true, `${label}: synthèse 7 jours dans Activité et charge`);
        assert.equal(await page.evaluate(() => !!document.querySelector('#histSideSummary')?.closest('#historyMainPanel') && !!document.querySelector('#histCalendar')?.closest('#historyMainPanel')), true, `${label}: calendrier et jour choisi ensemble`);
        assert.equal(await days(page), before, `${label}: aucune écriture des journées`);
        assert.deepEqual(pageErrors, [], `${label}: erreurs JS`);
        await context.close();
      }
      console.log(`✔ Ordre des deux zones — ${c.mode}${c.diab ? ' + glycémie' : ''} (6 largeurs)`); groups++;
    }

    { /* Aller-retour de largeur : l'ordre ne dépend pas de l'ordre des déplacements. */
      const { context, page, pageErrors } = await open(browser, origin, fixture(settings('expert', true)), 390);
      await goHistory(page, 390);
      for (const width of [1280, 390, 1280]) {
        await page.setViewportSize({ width, height:900 });
        await page.waitForTimeout(700);
        assertOrder(await layout(page), `aller-retour ${width}px`, ORDER);
        assert.ok(await overflowX(page) <= 0, `aller-retour ${width}px: débordement`);
      }
      assert.deepEqual(pageErrors, []);
      await context.close();
      console.log('✔ Ordre conservé après téléphone → ordinateur → téléphone → ordinateur'); groups++;
    }

    { /* Accès au calendrier : bouton de la zone Analyse (téléphone), accès rapide (ordinateur), pastille de charge. */
      const m = await open(browser, origin, fixture(settings('expert')), 390);
      await goHistory(m.page, 390);
      assert.equal(await inViewport(m.page, '#historyMainPanel'), false, 'téléphone: le calendrier est sous l’Analyse');
      await m.page.click('#mobileHistoryGoCalendar'); await m.page.waitForTimeout(1200);
      assert.equal(await inViewport(m.page, '#historyMainPanel'), true, 'téléphone: « Calendrier ↓ » amène au calendrier');
      assert.deepEqual(m.pageErrors, []); await m.context.close();

      const d = await open(browser, origin, fixture(settings('expert')), 1280);
      await goHistory(d.page, 1280);
      await d.page.click('#btnHistoryGoCalendar'); await d.page.waitForTimeout(1200);
      assert.equal(await inViewport(d.page, '#historyMainPanel'), true, 'ordinateur: accès rapide Calendrier');
      assert.deepEqual(d.pageErrors, []); await d.context.close();

      for (const width of [390, 1280]) {
        const n = await open(browser, origin, fixture(settings('sport')), width);
        await n.page.evaluate(() => window.__Phase6.NavigationFacade.openTab('settings', { delay:0 })); await n.page.waitForTimeout(200);
        await n.page.evaluate(() => document.getElementById('loadSeedNudge')?.click()); await n.page.waitForTimeout(1500);
        assert.equal(await n.page.getAttribute('body', 'data-tab'), 'history', `pastille ${width}px: espace Historique`);
        assert.equal(await inViewport(n.page, '#historyMainPanel'), true, `pastille ${width}px: calendrier à l’écran`);
        assert.deepEqual(n.pageErrors, []); await n.context.close();
      }
      console.log('✔ Calendrier atteint par le bouton mobile, l’accès rapide et la pastille de charge'); groups++;
    }
    console.log(`\nQA Historique réussie (${groups} groupes).`);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
