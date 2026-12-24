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
  const context = await browser.newContext({ viewport, isMobile:viewport.width < 861, hasTouch:viewport.width < 861 });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  await page.route('https://cdn.jsdelivr.net/**', (r) => r.abort());
  await page.addInitScript((entries) => { localStorage.clear(); sessionStorage.clear(); Object.entries(entries).forEach(([k, v]) => localStorage.setItem(k, v)); }, storage);
  await page.goto(origin, { waitUntil:'domcontentloaded' });
  await page.waitForTimeout(900);
  return { context, page, pageErrors };
}
const display = (page, sel) => page.$eval(sel, (e) => getComputedStyle(e).display);
const days = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('secheapp.default.days.v6') || '[]'));
const count = (page) => page.$eval('#mobileDailyCount', (e) => e.textContent.replace(/\s+/g, ''));
const overflowX = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

const results = [];
function ok(name){ results.push(`✔ ${name}`); console.log(`✔ ${name}`); }

(async () => {
  const server = await startServer();
  const origin = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  try {
    /* 1. Premier lancement mobile : la modale CGU doit être visible et acceptable. */
    {
      const { context, page, pageErrors } = await open(browser, origin, {}, MOBILE);
      assert.equal(await page.$eval('#termsGateModal', (e) => e.classList.contains('is-open')), true, 'CGU ouverte au boot');
      assert.equal(await display(page, '#termsGateModal'), 'block', 'CGU affichée (display:block) à 390px');
      assert.equal(await page.isVisible('#ackTerms'), true, '#ackTerms visible');
      await page.check('#ackTerms');
      await page.waitForTimeout(400);
      assert.equal(await page.evaluate(() => localStorage.getItem('termsAccepted_v1')), '1', 'CGU acceptées persistées');
      assert.equal(await page.$eval('html', (h) => h.classList.contains('app-locked')), false, 'app déverrouillée');
      assert.equal(pageErrors.length, 0, `erreurs JS: ${pageErrors.join(' | ')}`);
      ok('CGU acceptable sur mobile au premier lancement');
      /* Ordre des cartes Réglages : Mes informations avant Utilisateurs. */
      const infosTop = await page.$eval('.settingsCardInfos', (e) => e.getBoundingClientRect().top);
      const usersTop = await page.$eval('.settingsCardUsers', (e) => e.getBoundingClientRect().top);
      assert.ok(infosTop < usersTop, `Mes informations (${infosTop}) doit précéder Utilisateurs (${usersTop})`);
      ok('Réglages mobile : « Mes informations » avant « Utilisateurs »');
      /* Menu → Aide : modale affichée. */
      await page.click('#menuBtn'); await page.waitForTimeout(200);
      await page.click('#btnMobileMenuOpenHelp'); await page.waitForTimeout(300);
      assert.equal(await display(page, '#settingsHelpModal'), 'block', 'modale Aide affichée');
      ok('Menu mobile → Aide ouvre une modale visible');
      await context.close();
    }

    /* 2. Profil complet, mode Simple : parcours d'encodage honnête. */
    {
      const { context, page, pageErrors } = await open(browser, origin, fixture(simpleSettings), MOBILE);
      assert.equal(await page.$eval('body', (b) => b.dataset.tab), 'today');
      assert.equal(await page.$eval('body', (b) => b.dataset.usemode), 'simple');
      assert.equal(await count(page), '0/2', 'journée vide = 0/2');
      /* Décompte visible avant toute saisie (cible calculée). */
      assert.equal(await page.isVisible('#mobileDailyRemaining'), true, 'décompte visible');
      assert.match(await page.$eval('#mobileDailyRemaining', (e) => e.textContent), /Reste\s+\d+\s*kcal/, 'décompte = Reste N kcal');
      const rest0 = Number((await page.$eval('#mobileDailyRemaining strong', (e) => e.textContent)).replace(/\D/g, ''));
      /* Activité : carte non vide en mode Simple. */
      await page.click('[data-mobile-view="journalEntry"]');
      await page.click('[data-mobile-action="activity"]'); await page.waitForTimeout(300);
      assert.equal(await page.isVisible('#btnSportAdd'), true, 'bouton « Ajouter une séance » visible en mode Simple');
      assert.equal(await page.$eval('#sportCard', (e) => e.getAttribute('data-um')), null, 'sport disponible sur mobile');
      ok('Activité : carte utilisable en mode Simple');
      /* Repas (manuel) : 0/2 → 1/2, Activité reste non cochée. */
      await page.click('[data-mobile-action="meals"]'); await page.waitForTimeout(300);
      await page.fill('#mealName', 'Test'); await page.fill('#mealK', '500'); await page.fill('#mealP', '30'); await page.fill('#mealC', '50'); await page.fill('#mealF', '15');
      await page.click('#btnAddMeal'); await page.waitForTimeout(500);
      assert.equal(await count(page), '1/2', 'un repas = 1/2 (Activité non cochée)');
      assert.equal(await page.$eval('#mobileDailyActivityCard', (e) => e.dataset.complete), 'false', 'Activité non complète sans séance');
      const rest1 = Number((await page.$eval('#mobileDailyRemaining strong', (e) => e.textContent)).replace(/\D/g, ''));
      assert.equal(rest1, rest0 - 500, `décompte décrémenté de 500 (${rest0} → ${rest1})`);
      ok('Repas : compteur 1/2 et décompte décrémenté');
      /* Rapide /100 g accessible en mode Simple. */
      await page.click('#mealModeQuick'); await page.waitForTimeout(200);
      assert.equal(await display(page, '#mealPanelQuick'), 'block', 'panneau Rapide affiché en Simple');
      assert.equal(await display(page, '#mealPanelQuickLocked'), 'none', 'aperçu verrouillé jamais affiché');
      await page.fill('#mealName', 'Étiquette'); await page.fill('#qKcal100', '100'); await page.fill('#qWeight', '200');
      await page.click('#btnQuickAddMeal'); await page.waitForTimeout(500);
      const d = await days(page);
      assert.equal(d[0].meals.length, 2, 'deux repas enregistrés');
      assert.equal(d[0].meals[1].k, 200, 'repas étiquette = 200 kcal');
      ok('Rapide /100 g : utilisable en mode Simple, calcul correct');
      /* Dépense : confirmation 1 tap sans changer la valeur. */
      await page.click('[data-mobile-action="spend"]'); await page.waitForTimeout(300);
      assert.equal(await page.$eval('#todaySpendEdit', (e) => e.value), '2600');
      assert.equal(await page.isVisible('#mobileDailySpendConfirm'), true, 'bouton Confirmer visible');
      await page.click('#mobileDailySpendConfirm'); await page.waitForTimeout(600);
      const d2 = await days(page);
      assert.equal(d2[0].energyExplicit, true, 'dépense explicite après confirmation');
      assert.equal(d2[0].montreRaw, 2600, 'valeur inchangée');
      assert.equal(await count(page), '2/2', 'repas + dépense = 2/2, sans séance');
      /* v26.5 : un jour de repos avec dépense et repas est complet. */
      assert.equal(await page.$eval('#mobileDailyStateLabel', (e) => e.textContent), 'Saisies complètes', 'jour de repos = saisies complètes');
      assert.equal(await page.$eval('#mobileDailyState', (e) => e.dataset.tone), 'ok', 'ton « ok » sans séance');
      assert.equal(await page.$eval('#mobileDailyActivityCard', (e) => e.dataset.complete), 'false', 'Activité toujours non cochée sans séance');
      assert.equal(await page.$eval('#mobileDailyActivityStatus', (e) => e.textContent), 'Si tu as bougé, note-le');
      assert.equal(await page.isVisible('#mobileDailySpendConfirm'), false, 'bouton masqué une fois confirmé');
      assert.doesNotMatch(await page.$eval('#mobileDailySpendCard', (e) => e.textContent), /kcal kcal/, 'plus de « kcal kcal »');
      ok('Dépense : confirmable en 1 tap, valeur inchangée, explicite');
      assert.equal(await overflowX(page), 0, 'aucun débordement horizontal');
      assert.equal(pageErrors.length, 0, `erreurs JS: ${pageErrors.join(' | ')}`);
      await context.close();
    }

    /* 3. v26.5 : la séance coche sa carte mais ne change pas le compteur (deux essentiels). */
    {
      const day = { date:today, meals:[{ id:'m1', name:'A', k:500, p:30, c:50, f:15 }], energyExplicit:true, montreRaw:2600, montreAdjusted:2600, sportSessions:[{ id:'s1', type:'course', minutes:30, kcal:300 }], sport:{ minutes:30, kcal:300 } };
      const { context, page } = await open(browser, origin, fixture(simpleSettings, [day]), MOBILE);
      assert.equal(await count(page), '2/2', 'repas + dépense + séance = 2/2');
      assert.equal(await page.$eval('#mobileDailyActivityCard', (e) => e.dataset.complete), 'true', 'carte Activité cochée avec une séance');
      assert.equal(await page.$eval('#mobileDailyCount', (e) => e.getAttribute('aria-label')), '2 saisies essentielles sur 2');
      await context.close();
      ok('Compteur : dépense + repas = 2/2, avec ou sans séance');
    }

    /* 3a. v26.5 : séance seule = journée entamée, pas « Rien noté » ; aucun essentiel compté. */
    {
      const day = { date:today, sportSessions:[{ id:'s1', type:'course', minutes:30, kcal:300 }], sport:{ minutes:30, kcal:300 } };
      const { context, page } = await open(browser, origin, fixture(simpleSettings, [day]), MOBILE);
      assert.equal(await count(page), '0/2', 'séance seule = 0/2');
      assert.equal(await page.$eval('#mobileDailyStateLabel', (e) => e.textContent), 'En cours');
      assert.equal(await page.$eval('#mobileDailyState', (e) => e.dataset.tone), 'warn');
      await context.close();
      ok('Compteur : une séance seule donne « En cours », 0/2');
    }

    /* 3a-bis. v26.5 : « Comment c’est calculé » (affichage Tout) replié par défaut, téléphone et ordinateur. */
    for (const viewport of [MOBILE, DESKTOP]) {
      const { context, page, pageErrors } = await open(browser, origin, fixture({ ...simpleSettings, useMode:'expert' }), viewport);
      assert.equal(await page.$eval('#calFlowCard', (e) => e.tagName + ':' + e.open), 'DETAILS:false', 'volet fermé à l’ouverture');
      assert.equal(await page.isVisible('#calFlowCard > summary'), true, 'titre du volet visible');
      assert.equal(await page.isVisible('#flow_targetKcal'), false, 'contenu masqué tant que le volet est fermé');
      assert.doesNotMatch(await page.$eval('#calFlowCard', (e) => e.textContent), /Bloc analytique|cockpit/, 'plus de note de conception affichée');
      await page.click('#calFlowCard > summary'); await page.waitForTimeout(200);
      assert.equal(await page.isVisible('#flow_targetKcal'), true, 'contenu visible une fois ouvert');
      assert.equal(await page.$eval('#flow_targetKcal', (e) => e.textContent.trim()), '2210', 'valeurs toujours calculées');
      assert.equal(await overflowX(page), 0, 'aucun débordement horizontal, volet ouvert');
      assert.equal(pageErrors.length, 0, `erreurs JS: ${pageErrors.join(' | ')}`);
      await context.close();
    }
    ok('Affichage Tout : « Comment c’est calculé » fermé par défaut, lisible à la demande');
    for (const useMode of ['simple', 'sport']) {
      const { context, page } = await open(browser, origin, fixture({ ...simpleSettings, useMode }), DESKTOP);
      assert.equal(await page.isVisible('#calFlowCard'), false, `volet absent en mode ${useMode}`);
      await context.close();
    }
    ok('Modes Simple et Sport : volet « Comment c’est calculé » absent (inchangé)');

    /* 3b. Repas récents (v23.2) : déduits des journées passées, ajout en 1 tap, dédoublonnés. */
    {
      const d1 = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      const d2 = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
      const past = [
        { date:d2, meals:[{ id:'a', name:'Petit-déj', k:400, p:20, c:50, f:12 }, { id:'b', name:'Pâtes', k:700, p:25, c:100, f:15 }] },
        { date:d1, meals:[{ id:'c', name:'petit-déj', k:450, p:22, c:55, f:14 }, { id:'d', name:'Repas', k:300, p:10, c:30, f:10 }, { id:'e', name:'Repas', k:600, p:30, c:60, f:20 }] }
      ];
      const { context, page, pageErrors } = await open(browser, origin, fixture(simpleSettings, past), MOBILE);
      assert.equal(await count(page), '0/2');
      await page.click('[data-mobile-view="journalEntry"]');
      await page.click('[data-mobile-action="meals"]'); await page.waitForTimeout(300);
      /* v24.6 : liste combinée au champ « Ce que tu as mangé » (chevron = select invisible) ; choisir remplit le formulaire ; corbeille = repas dont le nom est dans le champ. */
      assert.equal(await page.$eval('#mobileDailyRecentMeals .mobileDailyRecentMeals__field', (e) => e.contains(document.getElementById('mealName'))), true, 'le champ du nom est dans la cellule combinée');
      assert.equal(await page.$eval('#mobileDailyRecentMeals', (e) => e.dataset.empty), '0');
      assert.equal(await page.isVisible('#mobileDailyRecentMeals .mobileDailyRecentMeals__chevron'), true, 'chevron visible');
      const options = () => page.$$eval('#mobileDailyRecentMealSelect option', (els) => els.map((e) => e.textContent));
      assert.deepEqual(await options(), ['✎ Écrire autre chose', 'Repas · 600 kcal', 'Repas · 300 kcal', 'petit-déj · 450 kcal', 'Pâtes · 700 kcal'], `récents dédoublonnés, plus récents d'abord (${(await options()).join(', ')})`);
      assert.equal(await page.isVisible('#mobileDailyRecentMealForget'), false, 'corbeille invisible champ vide');
      assert.equal(await page.$eval('#mobileDailyRecentMealSelect', (e) => e.selectedIndex), -1, 'liste sans sélection au repos');
      await page.selectOption('#mobileDailyRecentMealSelect', '3'); await page.waitForTimeout(100);
      assert.equal(await page.$eval('#mealName', (e) => e.value), 'Pâtes', 'choisir met le nom dans le champ');
      assert.equal(await page.$eval('#mobileDailyRecentMealSelect', (e) => e.value), '', 'la liste revient sur l\'invite');
      assert.equal(await page.$eval('#mobileDailyRecentMealForget', (e) => e.disabled), false, 'corbeille active : le champ contient un repas habituel');
      await page.click('#mobileDailyRecentMealForget'); await page.waitForTimeout(300);
      assert.deepEqual(await options(), ['✎ Écrire autre chose', 'Repas · 600 kcal', 'Repas · 300 kcal', 'petit-déj · 450 kcal'], 'repas oublié retiré de la liste');
      assert.match(await page.textContent('#mobileDailyRecentMealNote'), /« Pâtes » : oublié jusqu’à une future note\./);
      assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('secheapp.default.forgottenMeals.v1'))), { 'pâtes':d2 }, 'oubli stocké par profil avec la date de la dernière note');
      assert.deepEqual(await days(page), past, 'oublier ne modifie pas l\'historique');
      assert.equal(await page.$eval('#mealName', (e) => e.value), '', 'oublier vide le champ');
      assert.equal(await page.isVisible('#mobileDailyRecentMealForget'), false, 'corbeille invisible après oubli');
      await page.fill('#mealName', 'petit-déj'); await page.waitForTimeout(100);
      assert.equal(await page.$eval('#mobileDailyRecentMealForget', (e) => e.disabled), false, 'taper un nom connu active la corbeille');
      await page.selectOption('#mobileDailyRecentMealSelect', '__manual'); await page.waitForTimeout(150);
      assert.deepEqual(await page.$$eval('#mealName, #mealK', (els) => els.map((e) => e.value)), ['', '0'], '« Écrire autre chose » vide le formulaire');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'mealName', 'et place le curseur dans le champ');
      await page.selectOption('#mobileDailyRecentMealSelect', '2'); await page.waitForTimeout(150);
      assert.deepEqual(await page.$$eval('#mealName, #mealK, #mealP, #mealC, #mealF', (els) => els.map((e) => e.value)), ['petit-déj', '450', '22', '55', '14'], 'choisir remplit le formulaire');
      assert.equal(await page.$eval('#mealModeManual', (e) => e.classList.contains('is-active')), true, 'onglet Les valeurs actif');
      assert.equal(await count(page), '0/2', 'choisir n\'ajoute rien');
      await page.click('#btnAddMeal'); await page.waitForTimeout(500);
      const d = await days(page);
      const todayDay = d.find((x) => x.date === today);
      assert.ok(todayDay, 'journée du jour créée par l\'ajout');
      assert.equal(todayDay.meals.length, 1);
      assert.deepEqual([todayDay.meals[0].name, todayDay.meals[0].k, todayDay.meals[0].p, todayDay.meals[0].c, todayDay.meals[0].f], ['petit-déj', 450, 22, 55, 14], 'repas ajouté tel quel');
      assert.equal(await count(page), '1/2', 'ajout = 1/2');
      assert.equal(await page.$eval('#mealName', (e) => e.value), '', 'formulaire vidé après ajout (chemin legacy)');
      assert.equal(await page.$eval('#mobileDailyRecentMealSelect', (e) => e.value), '', 'liste remise sur l\'invite après ajout');
      /* Une note ultérieure (aujourd'hui > d2) ramène le repas oublié. */
      await page.fill('#mealName', 'Pâtes'); await page.fill('#mealK', '700'); await page.click('#btnAddMeal'); await page.waitForTimeout(500);
      assert.deepEqual(await options(), ['✎ Écrire autre chose', 'Pâtes · 700 kcal', 'petit-déj · 450 kcal', 'Repas · 600 kcal', 'Repas · 300 kcal'], 'repas oublié de retour après une nouvelle note');
      assert.equal(await overflowX(page), 0);
      assert.equal(pageErrors.length, 0, `erreurs JS: ${pageErrors.join(' | ')}`);
      ok('Repas habituels : cellule combinée, choisir remplit, Ajouter ce repas, corbeille réversible');
      /* Journée vide et aucun historique : bloc masqué. */
      await context.close();
      const empty = await open(browser, origin, fixture(simpleSettings), MOBILE);
      await empty.page.click('[data-mobile-view="journalEntry"]');
      await empty.page.click('[data-mobile-action="meals"]'); await empty.page.waitForTimeout(300);
      assert.equal(await empty.page.$eval('#mobileDailyRecentMeals', (e) => e.dataset.empty), '1', 'sans historique : champ texte simple');
      assert.equal(await empty.page.isVisible('#mobileDailyRecentMeals .mobileDailyRecentMeals__chevron'), false, 'pas de chevron sans historique');
      await empty.context.close();
    }

    /* 3d. v23.4 : chaîne Dépense lisible, cible dans l'en-tête, préremplissage par nom. */
    {
      const prudent = { ...simpleSettings, montre:4000, errPct:20, errMode:'conservative', goalPct:92 };
      const d1 = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      const past = [{ date:d1, meals:[{ id:'a', name:'Petit déj', k:420, p:21, c:52, f:13 }] }];
      const { context, page, pageErrors } = await open(browser, origin, fixture(prudent, past), MOBILE);
      await page.click('[data-mobile-view="journalEntry"]');
      const chain = await page.$eval('#mobileDailySpendChain', (e) => ({ hidden:e.hidden, text:e.textContent.replace(/\s+/g, ' ').trim() }));
      assert.equal(chain.hidden, false, 'chaîne affichée');
      assert.match(chain.text, /^Ta montre dit 4000, l’app retient 3200 kcal ℹ️$/, `chaîne lisible (${chain.text})`);
      const dot = await page.$eval('#mobileDailySpendChain .info-dot', (e) => ({ role:e.getAttribute('role'), text:e.getAttribute('data-modaltext') }));
      assert.equal(dot.role, 'button');
      assert.match(dot.text, /Par prudence, l’app en retire 20 % : elle retient 3200 kcal/, 'explication de la prudence dans l\'info-dot');
      await page.click('#mobileDailySpendChain .info-dot'); await page.waitForTimeout(300);
      assert.equal(await display(page, '#watchInfoModal'), 'block', 'info-dot ouvre la modale');
      await page.evaluate(() => document.querySelector('#watchInfoModal').classList.remove('is-open'));
      assert.equal(await page.$eval('#mobileDailySpendSlot .phase1PulseMeta', (e) => getComputedStyle(e).display), 'none', 'ligne legacy masquée sur mobile');
      const head = await page.$eval('#mobileDailyRemaining', (e) => e.textContent.replace(/\s+/g, ' ').trim());
      assert.match(head, /^Reste \d+ kcal sur cible de \d+ kcal · dépense estimée$/, `en-tête, dépense non confirmée (${head})`);
      const target = Number(head.match(/cible de (\d+)/)[1]);
      assert.equal(target, 2944, 'cible = 92 % de 3200');
      /* v25.5 : suggestions en tapant (remplacent le préremplissage par nom) ; rien n'est choisi tout seul. */
      await page.click('[data-mobile-action="meals"]'); await page.waitForTimeout(300);
      await page.fill('#mealName', 'petit DÉ'); await page.waitForTimeout(150);
      assert.deepEqual(await page.$$eval('#mealSuggest .mealSuggest__item', (e) => e.map((x) => x.textContent)), ['NotéPetit déj420 kcal'], 'suggestion « Noté »');
      assert.equal(await page.$eval('#mealK', (e) => e.value), '0', 'taper ne remplit rien');
      await page.keyboard.press('Enter'); await page.waitForTimeout(100);
      assert.equal(await page.$eval('#mealK', (e) => e.value), '0', 'Entrée sans sélection : rien de choisi');
      await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
      assert.deepEqual(await page.$$eval('#mealName, #mealK, #mealP, #mealC, #mealF', (els) => els.map((e) => e.value)), ['Petit déj', '420', '21', '52', '13'], 'flèche + Entrée : valeurs remplies');
      assert.equal(await page.isVisible('#mealSuggest'), false, 'liste fermée après choix');
      assert.equal(await page.isVisible('#mobileDailyRecentMealForget'), true, 'corbeille visible : repas noté');
      assert.equal(await count(page), '0/2', 'rien ajouté');
      await page.fill('#mealName', 'Mon goûter'); await page.waitForTimeout(150);
      assert.equal(await page.isVisible('#mealSuggest'), false, 'nom nouveau : pas de liste, saisie libre');
      /* Sans prudence : chaîne courte. */
      await context.close();
      const plain = await open(browser, origin, fixture({ ...simpleSettings, errPct:0 }), MOBILE);
      assert.match(await plain.page.$eval('#mobileDailySpendChain', (e) => e.textContent), /L’app retient 2600 kcal/, 'chaîne courte sans prudence');
      assert.equal(await plain.page.$('#mobileDailySpendChain .info-dot'), null, 'pas d\'info-dot sans prudence');
      await plain.context.close();
      assert.equal(pageErrors.length, 0, `erreurs JS: ${pageErrors.join(' | ')}`);
      ok('Dépense : chaîne lisible ; en-tête avec cible ; suggestions en tapant sans choix automatique');
    }

    /* 3d-bis. v26.2 : écart signé, même lecture que l'Historique ; état « estimée » / « confirmée ». */
    {
      const { context, page, pageErrors } = await open(browser, origin, fixture(simpleSettings), MOBILE);
      const headText = () => page.$eval('#mobileDailyRemaining', (e) => e.textContent.replace(/\s+/g, ' ').trim());
      const addMeal = async (k) => { await page.fill('#mealName', 'Test'); await page.fill('#mealK', String(k)); await page.click('#btnAddMeal'); await page.waitForTimeout(500); };
      const target = Number((await headText()).match(/cible de (\d+)/)[1]);
      assert.equal(await page.$eval('#mobileDailySpendStatus', (e) => e.textContent), '2600 kcal · estimée', 'carte Dépense : valeur + estimée');
      await page.click('[data-mobile-view="journalEntry"]');
      await page.click('[data-mobile-action="meals"]'); await page.waitForTimeout(300);
      await addMeal(target);
      assert.equal(await headText(), `Reste 0 kcal sur cible de ${target} kcal · dépense estimée`, 'écart nul sans confirmation : pas de « Cible atteinte »');
      await page.click('[data-mobile-action="spend"]'); await page.waitForTimeout(300);
      await page.click('#mobileDailySpendConfirm'); await page.waitForTimeout(600);
      assert.equal(await headText(), `Cible atteinte ${target} kcal · dépense confirmée`, 'écart nul + dépense confirmée : cible atteinte');
      assert.equal(await page.$eval('#mobileDailySpendStatus', (e) => e.textContent), '2600 kcal · confirmée', 'carte Dépense : valeur + confirmée');
      await page.click('[data-mobile-action="meals"]'); await page.waitForTimeout(300);
      await addMeal(290);
      assert.equal(await headText(), `Dépassement +290 kcal sur cible de ${target} kcal`, 'dépassement signé, non plafonné à zéro');
      assert.equal(await page.$eval('#mobileDailyRemaining', (e) => e.dataset.gap), 'over');
      assert.equal(await overflowX(page), 0);
      await page.click('[data-mobile-view="history"]'); await page.waitForTimeout(600);
      assert.equal(await page.$eval('#histSideSummary .gapReading .mini', (e) => e.textContent.trim()), '+290', 'Historique : même écart signé');
      await page.setViewportSize(DESKTOP); await page.waitForTimeout(600);
      assert.equal(await page.$eval('#rK', (e) => e.textContent.trim()), '-290', 'desktop « Ce qu’il te reste » : solde signé');
      assert.equal(pageErrors.length, 0, `erreurs JS: ${pageErrors.join(' | ')}`);
      ok('Écart signé : reste, cible atteinte (dépense confirmée), dépassement ; Historique et desktop cohérents');
      await context.close();
    }

    /* 3d ter. v26.3 : deux niveaux de lecture sur Aujourd'hui ; Journal = Saisir > Vérifier > Corriger > Supprimer. */
    {
      const { context, page, pageErrors } = await open(browser, origin, fixture(simpleSettings), MOBILE);
      const shown = (sel) => page.$$eval(sel, (els) => els.filter((e) => e.checkVisibility()).length); /* faux dans un <details> fermé */
      /* Premier niveau : consommé, dépense (statut), trois macros. Rien d'autre. */
      assert.deepEqual(await page.$$eval('#dayOverview > div', (els) => els.map((e) => e.dataset.metric)), ['k', 'k', 'p', 'c', 'f'], 'tuiles du premier niveau');
      assert.equal(await page.$eval('#dayOverview [data-confirmed]', (e) => e.dataset.confirmed), 'false', 'statut de la dépense au premier niveau');
      assert.match(await page.$eval('#dayOverview [data-confirmed] b', (e) => e.textContent), /^2600 kcal · estimée$/);
      assert.equal(await page.isVisible('#mobileDailyRemaining'), true, 'reste visible');
      assert.equal(await page.isVisible('#todaySpendLink'), true, 'accès à la confirmation tant que la dépense est estimée');
      /* Second niveau fermé : sport, sommeil, badge et compteur de saisies hors du premier regard. */
      assert.equal(await page.$eval('#mobileDailySecond', (e) => e.open), false, 'second niveau fermé par défaut');
      assert.equal(await shown('#daySecondary > div, #mobileDailyNextBadge, #mobileDailySecond [data-write]'), 0, 'sport, sommeil, badge masqués');
      assert.equal(await page.$eval('#mobileDailyCount', (e) => !!e.closest('#mobileDailySecond > summary')), true, 'compteur de saisies dans l’en-tête du second niveau');
      await page.click('#mobileDailySecond > summary'); await page.waitForTimeout(200);
      assert.deepEqual(await page.$$eval('#daySecondary > div', (els) => els.map((e) => e.dataset.metric)), ['sport', 'sleep']);
      assert.equal(await shown('#daySecondary > div, #mobileDailyNextBadge, #mobileDailySecond [data-write]'), 5, 'second niveau lisible une fois ouvert');
      assert.ok(await overflowX(page) <= 0, 'pas de débordement horizontal (Aujourd’hui)');
      /* Journal : la liste se lit, « Corriger » déplie, « Supprimer » est dans le volet. */
      await page.click('.entryLinks [data-write="meals"]'); await page.waitForTimeout(400);
      assert.equal(await page.$eval('#mobileDailyMealsSlot', (e) => e.hidden), false, '« Noter un repas » ouvre le volet Repas');
      assert.equal(await page.isVisible('#btnClearMeals'), false, '« Vider » absent sans repas');
      for (const [name, k] of [['Poulet riz', '650'], ['Yaourt', '180']]) {
        await page.fill('#mealName', name); await page.fill('#mealK', k); await page.click('#btnAddMeal'); await page.waitForTimeout(350);
      }
      assert.match(await page.$eval('#mealsTotal', (e) => e.textContent), /^2 repas · 830 kcal/, 'total à vérifier');
      assert.equal(await page.$$eval('.mealRow', (els) => els.filter((e) => e.open).length), 0, 'repas en lecture par défaut');
      assert.equal(await shown('#mealsTableWrap input, #mealsTableWrap [data-action="del"]'), 0, 'ni champs ni « Supprimer » avant « Corriger »');
      assert.equal(await page.isVisible('#btnClearMeals'), true, '« Vider » disponible quand il y a des repas');
      const order = await page.evaluate(() => ['#btnAddMeal', '#mealsTotal', '.mealRow', '#btnClearMeals'].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().top)));
      assert.deepEqual([...order].sort((a, b) => a - b), order, `ordre Saisir > Vérifier > Corriger > Supprimer (${order})`);
      await page.click('.mealRow summary'); await page.waitForTimeout(150);
      assert.equal(await page.$eval('.mealRow .mealRow__edit', (e) => e.textContent), 'Fermer');
      assert.equal(await page.isVisible('.mealRow [data-action="del"]'), true, '« Supprimer » dans le volet ouvert');
      await page.fill('.mealRow [data-field="k"]', '600'); await page.locator('.mealRow [data-field="k"]').first().press('Tab'); await page.waitForTimeout(350);
      assert.equal((await days(page))[0].eaten.k, 780, 'correction enregistrée');
      assert.match(await page.$eval('.mealRow .mealRow__vals', (e) => e.textContent), /^600 kcal/, 'ligne du repas mise à jour');
      assert.match(await page.$eval('#mealsTotal', (e) => e.textContent), /^2 repas · 780 kcal/, 'total mis à jour');
      assert.equal(await page.$eval('.mealRow', (e) => e.open), true, 'le volet reste ouvert pendant la correction');
      await page.click('.mealRow [data-action="del"]'); await page.waitForTimeout(350);
      assert.equal((await days(page))[0].meals.length, 1, 'suppression enregistrée');
      assert.ok(await overflowX(page) <= 0, 'pas de débordement horizontal (Journal)');
      /* Dépense confirmée : le raccourci de confirmation quitte le premier niveau. */
      await page.click('[data-mobile-action="spend"]'); await page.click('#mobileDailySpendConfirm'); await page.waitForTimeout(400);
      await page.click('[data-mobile-view="today"]'); await page.waitForTimeout(300);
      assert.equal(await page.isVisible('#todaySpendLink'), false, 'raccourci masqué une fois la dépense confirmée');
      assert.match(await page.$eval('#dayOverview [data-confirmed] b', (e) => e.textContent), /confirmée$/);
      /* Ordinateur : trois cartes au premier niveau, sport / sommeil / badges repliés. */
      await page.setViewportSize(DESKTOP); await page.waitForTimeout(600);
      assert.equal(await page.$$eval('#todayReadingPanel > .phase1PulseGrid > .phase1PulseCard', (els) => els.length), 3, 'trois cartes au premier niveau');
      assert.equal(await page.$eval('[data-eaten]', (e) => e.textContent), '180 kcal', 'consommé affiché');
      assert.equal(await page.$eval('#todaySecond', (e) => e.open), false, 'second niveau fermé (ordinateur)');
      assert.equal(await page.isVisible('#p1TodaySport') || await page.isVisible('#p1TodaySleep') || await page.isVisible('#playfulCockpitPanel'), false, 'sport, sommeil, badges repliés');
      const bleed = await page.evaluate(() => { const card = document.querySelector('.phase1PulseCard--goalSummary').getBoundingClientRect(); return Math.max(...[...document.querySelectorAll('.phase1PulseCard--goalSummary input')].map((e) => e.getBoundingClientRect().right)) - card.right; });
      assert.ok(bleed <= 0, `« Ce qu’il te reste » ne déborde plus de sa carte (${bleed})`);
      await page.click('#todaySecond > summary'); await page.waitForTimeout(200);
      assert.equal(await page.isVisible('#p1TodaySport') && await page.isVisible('#playfulCockpitPanel'), true, 'second niveau lisible une fois ouvert (ordinateur)');
      assert.equal(pageErrors.length, 0, `erreurs JS: ${pageErrors.join(' | ')}`);
      ok('v26.3 : Aujourd’hui en deux niveaux ; Journal lu avant d’être corrigé ; ordinateur cohérent');
      await context.close();
    }

    /* 3e. v23.5 : volets refermables ; libellés mesures scindés ; carte Montre raccourcie. */
    {
      const { context, page, pageErrors } = await open(browser, origin, fixture(simpleSettings), MOBILE);
      assert.equal(await page.$eval('#mobileDailySpendSlot', (e) => e.hidden), false, 'Dépense ouverte au départ');
      await page.click('[data-mobile-view="journalEntry"]');
      await page.tap('[data-mobile-action="spend"]'); await page.waitForTimeout(200);
      assert.equal(await page.$eval('#mobileDailySpendSlot', (e) => e.hidden), true, 're-tap referme le volet');
      assert.equal(await page.$eval('[data-mobile-action="spend"]', (e) => e.getAttribute('aria-expanded')), 'false');
      await page.tap('[data-mobile-action="spend"]'); await page.waitForTimeout(200);
      assert.equal(await page.$eval('#mobileDailySpendSlot', (e) => e.hidden), false, 'tap rouvre le volet');
      await page.tap('[data-mobile-action="meals"]'); await page.waitForTimeout(200);
      assert.equal(await page.$eval('#mobileDailySpendSlot', (e) => e.hidden), true, 'un seul volet ouvert');
      /* Mesures : nom + unité, une ligne, cellules alignées. */
      await page.click('#mobileDailyMore summary'); await page.waitForTimeout(300);
      const labels = await page.$$eval('#phase3BodyCompGrid .accTile label', (els) => els.map((e) => ({ text:e.textContent.trim(), unit:e.querySelector('.mobileLabelUnit')?.textContent, h:Math.round(e.getBoundingClientRect().height) })));
      assert.deepEqual(labels.map((l) => l.text), ['Masse grasse (%)', 'Masse musculaire (%)', 'Masse osseuse (kg)'], 'texte des libellés inchangé');
      assert.deepEqual(labels.map((l) => l.unit), ['(%)', '(%)', '(kg)'], 'unités conservées');
      assert.ok(labels.every((l) => l.h === labels[0].h && l.h < 30), `libellés sur une ligne, même hauteur (${labels.map((l) => l.h)})`);
      const tops = await page.$$eval('#fatPct, #musclePct, #boneKg', (els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
      assert.ok(tops.every((v) => v === tops[0]), `cellules alignées (${tops})`);
      /* Carte Montre : libellés courts, aides masquées, info-dot conservé. */
      await page.click('#menuBtn'); await page.waitForTimeout(200); await page.click('[data-mobile-menu-view="settings"]'); await page.waitForTimeout(300);
      await page.click('[data-mobile-setup="watch"]'); await page.waitForTimeout(400);
      const watchLabels = await page.$$eval('.mobileWatchCard label', (els) => els.filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.textContent.trim()));
      assert.deepEqual(watchLabels, ['Ta montre', 'Défaut (kcal)'], `libellés courts en mode Simple (${watchLabels.join(' | ')})`);
      assert.equal(await page.$eval('#errPct', (e) => e.parentElement.querySelector('label').textContent), 'Marge (%)', 'libellé court même hors affichage');
      assert.equal(await page.$eval('#watchProfileInfo', (e) => e.closest('.muted').classList.contains('mobileWatchHint')), false, 'aide portant l\'info-dot non masquée');
      assert.equal(await page.$$eval('.mobileWatchCard .mobileWatchHint', (els) => els.filter((e) => e.getBoundingClientRect().height > 0).length), 0, 'aides masquées');
      /* Retour desktop : libellés d'origine. */
      await page.setViewportSize(DESKTOP); await page.waitForTimeout(500);
      assert.equal(await page.$eval('#watchBrand', (e) => e.parentElement.querySelector('label').textContent), 'Ta montre', 'libellé restauré sur desktop');
      assert.equal(await page.$eval('#fatPct', (e) => e.previousElementSibling.textContent.trim()), 'Masse grasse (%)');
      assert.equal(pageErrors.length, 0, `erreurs JS: ${pageErrors.join(' | ')}`);
      ok('Volets refermables ; libellés mesures nom+unité ; carte Montre raccourcie');
      await context.close();
    }

    /* 3c. Menu burger → Réglages ferme le menu ; tiroir Contexte : croix et tap extérieur (v23.3). */
    {
      const { context, page, pageErrors } = await open(browser, origin, fixture(simpleSettings), MOBILE);
      const menuOpen = () => page.$eval('#menuPanel', (e) => e.classList.contains('is-open'));
      await page.tap('#menuBtn'); await page.waitForTimeout(200);
      assert.equal(await menuOpen(), true);
      await page.tap('[data-mobile-menu-view="settings"]'); await page.waitForTimeout(400);
      assert.equal(await menuOpen(), false, 'menu fermé après Réglages');
      assert.equal(await page.$eval('#mobileDailySettings', (e) => e.hidden), false, 'vue Réglages affichée');
      const drawerOpen = () => page.$eval('#phase5StatusBar', (e) => e.classList.contains('is-open'));
      await page.tap('#mobileDailyContextBtn'); await page.waitForTimeout(300);
      assert.equal(await drawerOpen(), true, 'tiroir ouvert');
      assert.equal(await page.isVisible('.mobileDailyDrawerClose'), true, 'croix visible');
      await page.tap('.mobileDailyDrawerClose'); await page.waitForTimeout(300);
      assert.equal(await drawerOpen(), false, 'tiroir fermé par la croix');
      await page.tap('#mobileDailyContextBtn'); await page.waitForTimeout(300);
      assert.equal(await drawerOpen(), true);
      await page.touchscreen.tap(30, 700); await page.waitForTimeout(300); /* zone hors tiroir */
      assert.equal(await drawerOpen(), false, 'tiroir fermé par un tap extérieur');
      /* v25.3 : pas de bouton Mon cadre dans le tiroir ; ouvrir ☰ referme le tiroir. */
      await page.tap('#mobileDailyContextBtn'); await page.waitForTimeout(300);
      assert.equal(await page.$('#phase5StatusBar .mobileDailyDrawerSettings'), null, 'pas de bouton Changer mon cadre dans le tiroir');
      await page.tap('#menuBtn'); await page.waitForTimeout(300);
      assert.equal(await menuOpen(), true, 'menu ouvert');
      assert.equal(await drawerOpen(), false, 'ouvrir le menu referme le tiroir');
      await page.tap('#menuBtn'); await page.waitForTimeout(200);
      assert.equal(pageErrors.length, 0, `erreurs JS: ${pageErrors.join(' | ')}`);
      ok('Menu → Réglages ferme le menu ; tiroir Contexte : croix, tap extérieur, fermé à l’ouverture du menu');
      await context.close();
    }

    /* 3f. v24.4 : « Comment ça marche » cachés dans les cartes, regroupés dans la fenêtre du menu ;
       étapes « Ce que tu vises » et « Façon de manger » scindées. */
    {
      const { context, page, pageErrors } = await open(browser, origin, fixture(simpleSettings), MOBILE);
      const visibleTutos = await page.$$eval('details.notice', (els) => els.filter((d) => /^(Mini-tuto|Comment ça marche)/.test(d.querySelector('summary')?.textContent.trim() || '') && d.getBoundingClientRect().height > 0).length);
      assert.equal(visibleTutos, 0, 'aucun « Comment ça marche » visible dans les cartes');
      await page.click('#menuBtn'); await page.waitForTimeout(200);
      assert.equal(await page.isVisible('#btnMobileMenuOpenTuto'), true, 'entrée « Comment ça marche ici » dans le menu mobile');
      await page.click('#btnMobileMenuOpenTuto'); await page.waitForTimeout(300);
      assert.equal(await page.getAttribute('#settingsTutoModal', 'aria-hidden'), 'false', 'fenêtre ouverte');
      assert.equal(await page.textContent('#settingsTutoTitle'), 'Comment ça marche — Aujourd’hui');
      assert.deepEqual(await page.$$eval('.phase5TutoCard__title', (els) => els.map((e) => e.textContent)), ['Synthèse'], 'tutos de la vue Aujourd’hui');
      await page.evaluate(() => document.querySelector('#settingsTutoModal .modal__backdrop').click()); await page.waitForTimeout(200);
      await page.click('#menuBtn'); await page.waitForTimeout(200); await page.click('[data-mobile-menu-view="settings"]'); await page.waitForTimeout(400);
      const headsFor = async (key) => {
        await page.evaluate((k) => { const slot = document.getElementById('mobileDailySettingsSlot'); if (slot.hidden || slot.dataset.mobileSettingsOpen !== k) document.querySelector(`[data-mobile-setup="${k}"]`).click(); }, key);
        await page.waitForTimeout(250);
        return page.$$eval('#mobileDailySettingsSlot h2, #mobileDailySettingsSlot label', (els) => els.filter((e) => e.getBoundingClientRect().height > 0).map((e) => e.textContent.replace(/\s+/g, ' ').trim().replace(/ ℹ️$/, '')));
      };
      const compromise = await headsFor('compromise');
      assert.ok(compromise.includes('Je vise') && !compromise.includes('Ta façon de manger'), `étape Ce que tu vises = le choix seul (${compromise.join(' | ')})`);
      const goals = await headsFor('goals');
      assert.ok(goals.includes('Ta façon de manger') && !goals.includes('Je vise') && !goals.includes('Ce que tu vises'), `étape Façon de manger = sans le choix (${goals.join(' | ')})`);
      await page.click('#menuBtn'); await page.waitForTimeout(200); await page.click('#btnMobileMenuOpenTuto'); await page.waitForTimeout(300);
      assert.deepEqual(await page.$$eval('.phase5TutoCard__title', (els) => els.map((e) => e.textContent)), ['Profil', 'Dépense', 'Objectif', 'Sport et objectif', 'Cadrage glucidique'], 'tutos de Mon cadre (Objectif et Sport et objectif distincts)');
      assert.equal(await overflowX(page), 0);
      assert.equal(pageErrors.length, 0, `erreurs JS: ${pageErrors.join(' | ')}`);
      ok('Comment ça marche : cachés des cartes, fenêtre menu par vue ; étapes 3/4 scindées');
      await context.close();
    }

    /* 3g. Pont NutriApp (lecture seule) — v25.4 : recette cherchée dans « Les valeurs »,
       ingrédient cherché dans « L'étiquette » ; rien n'est écrit dans nutriapp.*. */
    {
      /* v25.2 : recettes recalculées comme NutriApp (ingrédients × quantités, unités converties). */
      const ing = [{ name:'Flocons d’avoine', kcal100:372, p100:13.5, g100:58.7, l100:7 }, { name:'Œuf', kcal:143, p:12.6, carbs:0.7, fat:9.5 }, { id:'lait', name:'Lait', profile:'liquid', allowedUnits:['g', 'ml'], conversions:{ mlWeightG:1.03 }, kcal:47, p:3.4, carbs:4.8, fat:1.6 }];
      const rec = [{ name:'Porridge', parts:2, rows:[{ ingredientName:'Flocons d’avoine', qty:100, unit:'g' }, { ingredientId:'lait', qty:200, unit:'ml' }] }, { id:'soupe-1', name:'Soupe', parts:3, updatedAt:'2026-01-01T00:00:00.000Z', rows:[{ ingredientName:'Œuf', qty:300 }] }];
      const storage = { ...fixture(simpleSettings), 'nutriapp.ingredients.v2':JSON.stringify(ing), 'nutriapp.recipes.v2':JSON.stringify(rec) };
      const { context, page, pageErrors } = await open(browser, origin, storage, MOBILE);
      const nutri = () => page.evaluate(() => [localStorage.getItem('nutriapp.ingredients.v2'), localStorage.getItem('nutriapp.recipes.v2')]);
      const before = await nutri();
      await page.click('[data-mobile-view="journalEntry"]');
      await page.click('[data-mobile-action="meals"]'); await page.waitForTimeout(300);
      /* v25.5 : recettes proposées en tapant dans « Ce que tu as mangé » (étiquette NutriApp), plus de champ dans « Les valeurs ». */
      assert.equal(await page.$('#nutriRecipeSearch'), null, 'plus de recherche de recettes dans « Les valeurs »');
      assert.equal(await page.$eval('#mobileDailyRecentMeals', (e) => e.dataset.empty), '1', 'sans repas noté : pas de ▾');
      await page.click('#mealNameInfo'); await page.waitForTimeout(300);
      assert.match(await page.textContent('#watchInfoBody'), /repas que tu as déjà notés, et tes recettes de NutriApp[\s\S]*case « Suivi » est cochée/, 'ⓘ du champ : origine expliquée');
      await page.evaluate(() => document.querySelector('#watchInfoModal').classList.remove('is-open'));
      await page.fill('#mealName', 'por'); await page.waitForTimeout(150);
      assert.deepEqual(await page.$$eval('#mealSuggest .mealSuggest__item', (e) => e.map((x) => x.textContent)), ['NutriAppPorridge234 kcal / portion']);
      await page.click('#mealSuggest [data-suggest-index="0"]'); await page.waitForTimeout(150);
      assert.deepEqual(await page.$$eval('#mealName, #mealK, #mealP, #mealC, #mealF', (els) => els.map((e) => e.value)), ['Porridge', '234', '10.3', '34.3', '5.1'], 'une portion de recette');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'btnAddMeal', 'curseur sur « Ajouter ce repas »');
      assert.equal(await page.isVisible('#mobileDailyRecentMealForget'), false, 'pas de corbeille pour une recette');
      await page.click('#btnAddMeal'); await page.waitForTimeout(400);
      /* Recette et repas noté du même nom : seule la recette est proposée. */
      await page.fill('#mealName', 'por'); await page.waitForTimeout(150);
      assert.deepEqual(await page.$$eval('#mealSuggest .mealSuggest__tag', (e) => e.map((x) => x.textContent)), ['NutriApp'], 'doublon : la recette gagne');
      await page.keyboard.press('Escape');
      /* Recette retirée avant v25.4 (clé hiddenNutriRecipes) : reste absente. */
      await page.evaluate(() => localStorage.setItem('secheapp.default.hiddenNutriRecipes.v1', JSON.stringify({ 'id:soupe-1':'2026-11-02T08:00:00.000Z' })));
      await page.fill('#mealName', ''); await page.evaluate(() => document.activeElement?.blur()); await page.focus('#mealName'); await page.fill('#mealName', 'sou'); await page.waitForTimeout(150);
      assert.equal(await page.isVisible('#mealSuggest'), false, 'recette retirée : pas proposée');
      await page.fill('#mealName', '');
      assert.equal((await days(page)).find((x) => x.date === today).meals.length, 1, 'le repas noté reste dans la journée');
      /* v25.6 : le champ du nom est en tête de « Les valeurs », puis suit l'onglet « L'étiquette ». */
      assert.equal(await page.$eval('#mealName', (e) => !!e.closest('#mealPanelManual')), true, 'nom dans « Les valeurs »');
      /* v26.3 : plus d'intro sous « Les valeurs » ; le renvoi vers l'étiquette est dans le ⓘ du champ. */
      assert.equal(await page.$('#mealPanelManual > p.muted'), null, 'intro des valeurs retirée');
      assert.match(await page.getAttribute('#mealNameInfo', 'data-modaltext'), /onglet « L’étiquette »/, 'renvoi vers l’étiquette dans le ⓘ');
      assert.equal(await page.$('#nutriSearch'), null, 'plus de champ de recherche séparé');
      await page.click('#mealModeQuick'); await page.waitForTimeout(200);
      assert.equal(await page.$eval('#mealName', (e) => !!e.closest('#mealPanelQuick')), true, 'nom dans « L’étiquette »');
      assert.equal(await page.isVisible('#mealName'), true, 'champ du nom visible dans l’étiquette');
      assert.equal(await page.isVisible('#mobileDailyRecentMealSelect') || await page.isVisible('.mobileDailyRecentMeals__chevron'), false, 'pas de ▾ dans l’étiquette');
      assert.equal(await page.isVisible('#mealNameInfo'), false, 'ⓘ du champ caché (celui du titre suffit)');
      assert.match(await page.getAttribute('#mealName', 'placeholder'), /barre de céréales/);
      /* v25.3 : intro sur une ligne, exemple dans le ⓘ, libellé explicite. */
      const intro = await page.$eval('#mealPanelQuick > p.muted', (e) => ({ text:e.textContent.trim(), lines:Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)) }));
      assert.deepEqual(intro, { text:'Recopie l’étiquette, mets le poids.', lines:1 }, `intro sur une ligne (${JSON.stringify(intro)})`);
      await page.click('#mealQuickInfo'); await page.waitForTimeout(300);
      assert.match(await page.textContent('#watchInfoBody'), /le repas portera ce nom[\s\S]*ingrédient de NutriApp[\s\S]*35 g d’un produit à 420 kcal pour 100 g, ça fait 147 kcal/, 'nom, NutriApp et exemple dans le ⓘ');
      assert.equal(await page.isVisible('#btnQuickAddMeal'), true, '« Calculer et ajouter » visible');
      assert.equal(await page.$eval('#btnQuickAddMeal', (b) => !!b.closest('#mealPanelQuick')), false, 'bouton sorti de la carte');
      assert.equal(await page.isVisible('#btnAddMeal'), false, '« Ajouter ce repas » caché dans L’étiquette');
      await page.evaluate(() => document.querySelector('#watchInfoModal').classList.remove('is-open'));
      await page.fill('#mealName', 'oeu'); await page.waitForTimeout(150);
      assert.deepEqual(await page.$$eval('#mealSuggest .mealSuggest__item', (e) => e.map((x) => x.textContent)), ['NutriAppŒuf143 kcal / 100 g'], 'ingrédients seulement');
      await page.click('#mealSuggest [data-suggest-index="0"]'); await page.waitForTimeout(150);
      assert.deepEqual(await page.$$eval('#mealName, #qKcal100, #qP100, #qC100, #qF100', (els) => els.map((e) => e.value)), ['Œuf', '143', '12.6', '0.7', '9.5']);
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'qWeight', 'curseur sur le poids');
      await page.fill('#qWeight', '120'); await page.click('#btnQuickAddMeal'); await page.waitForTimeout(400);
      /* v25.6 : étiquette recopiée à la main, nom libre → le repas porte ce nom. */
      await page.fill('#mealName', 'Barre de céréales'); await page.waitForTimeout(150);
      assert.equal(await page.isVisible('#mealSuggest'), false, 'nom libre : pas de proposition');
      await page.fill('#qKcal100', '420'); await page.fill('#qWeight', '35'); await page.click('#btnQuickAddMeal'); await page.waitForTimeout(400);
      const todayDay = (await days(page)).find((x) => x.date === today);
      assert.deepEqual(todayDay.meals.map((m) => [m.name, m.k, m.p, m.c, m.f]), [['Porridge', 234, 10.3, 34.3, 5.1], ['Œuf', 172, 15.1, 0.8, 11.4], ['Barre de céréales', 147, 0, 0, 0]], 'repas ajoutés en grammes, avec leur nom');
      /* Retour dans « Les valeurs » : le champ y revient, et la barre est proposée comme repas noté. */
      await page.click('#mealModeManual'); await page.waitForTimeout(200);
      assert.equal(await page.$eval('#mealName', (e) => !!e.closest('#mealPanelManual')), true, 'nom revenu dans « Les valeurs »');
      await page.evaluate(() => document.activeElement?.blur()); await page.focus('#mealName');
      await page.fill('#mealName', 'bar'); await page.waitForTimeout(150);
      assert.deepEqual(await page.$$eval('#mealSuggest .mealSuggest__item', (e) => e.map((x) => x.textContent)), ['NotéBarre de céréales147 kcal'], 'la barre devient un repas noté');
      await page.keyboard.press('Escape'); await page.fill('#mealName', '');
      assert.deepEqual(await nutri(), before, 'nutriapp.* jamais modifié');
      assert.equal(await overflowX(page), 0);
      assert.equal(pageErrors.length, 0, `erreurs JS: ${pageErrors.join(' | ')}`);
      await context.close();
      const none = await open(browser, origin, fixture(simpleSettings), MOBILE);
      await none.page.click('[data-mobile-view="journalEntry"]');
      await none.page.click('[data-mobile-action="meals"]'); await none.page.waitForTimeout(300);
      await none.page.click('#mealModeQuick'); await none.page.waitForTimeout(200);
      assert.equal(await none.page.isVisible('#mealName'), true, 'sans NutriApp : le champ du nom reste (nom libre)');
      await none.page.fill('#mealName', 'oeu'); await none.page.waitForTimeout(150);
      assert.equal(await none.page.isVisible('#mealSuggest'), false, 'sans NutriApp : aucune proposition');
      await none.page.click('#mealModeManual'); await none.page.waitForTimeout(150);
      assert.equal(await none.page.isVisible('#btnQuickAddMeal'), false, '« Calculer et ajouter » caché dans Les valeurs');
      assert.equal(await none.page.isVisible('#btnAddMeal'), true);
      await none.context.close();
      ok('NutriApp : un seul champ du nom qui suit l’onglet ; recettes et repas notés dans « Les valeurs », ingrédients et nom libre dans « L’étiquette » ; lecture seule');
    }

    /* 4. Cycle mobile → desktop → mobile : restauration de data-um et du bouton. */
    {
      const { context, page, pageErrors } = await open(browser, origin, fixture(simpleSettings), MOBILE);
      assert.equal(await page.$eval('#sportCard', (e) => e.getAttribute('data-um')), null);
      await page.setViewportSize(DESKTOP); await page.waitForTimeout(500);
      assert.equal(await page.$eval('#sportCard', (e) => e.getAttribute('data-um')), null, 'sport disponible sur ordinateur');
      assert.equal(await page.$eval('.phase2JournalPanel--activity', (e) => e.classList.contains('hidden')), false, 'Activité disponible en mode Simple');
      assert.notEqual(await page.$eval('.phase2JournalPanel--activity', (e) => e.getAttribute('aria-hidden')), 'true');
      assert.equal(await page.$('#mobileDailySpendConfirm'), null, 'bouton Confirmer retiré sur desktop');
      assert.equal(await page.$('#mobileDailyRecentMeals'), null, 'bloc Récents retiré sur desktop');
      assert.equal(await page.$eval('#mobileDailyApp', (e) => e.hidden), true);
      await page.setViewportSize(MOBILE); await page.waitForTimeout(500);
      assert.equal(await page.$eval('#sportCard', (e) => e.getAttribute('data-um')), null, 'data-um neutralisé à nouveau');
      assert.equal(await page.$eval('.phase2JournalPanel--activity', (e) => e.classList.contains('hidden')), false, 'panneau Activité révélé à nouveau');
      assert.equal(await page.$('#mobileDailySpendConfirm') !== null, true, 'bouton Confirmer recréé');
      assert.equal(pageErrors.length, 0, `erreurs JS: ${pageErrors.join(' | ')}`);
      ok('Cycle mobile → desktop → mobile sans résidu');
      await context.close();
    }

    /* 5. Desktop, premier lancement : CGU visible (inchangé). */
    {
      const { context, page } = await open(browser, origin, {}, DESKTOP);
      assert.equal(await display(page, '#termsGateModal'), 'block');
      assert.equal(await page.isVisible('#ackTerms'), true);
      ok('Desktop : CGU visible au premier lancement (inchangé)');
      await context.close();
    }

    console.log(`\nQA surface mobile réussie (${results.length} groupes).`);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((error) => { console.error('ÉCHEC QA surface mobile :', error); process.exit(1); });
