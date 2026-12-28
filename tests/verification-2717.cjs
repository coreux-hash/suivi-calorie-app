// Exécuter avec Node et Playwright. v27.0.17 (P0-2) : à la fusion de deux copies d'une même journée (import, synchronisation),
// une rubrique absente de la copie récente est reprise de l'ancienne ; une rubrique vidée reste vide.
// Deux « appareils » = deux contextes de navigateur ; le transfert passe par buildExportSnapshot puis importDaysFromText.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href;
const settings={sex:'M',age:48,height:182,weight:86,watchBrand:'custom',montre:2600,errPct:0,errMode:'subtract',dietMode:'cut_standard',goalPct:85,protPerKg:2,fatPerKg:0.9,fatFloorGPerKg:0.9,
  carbGoal:'dry_sport',carbCapGPerKg:4,ratioCP:2.2,lowCarbEnabled:false,useMode:'expert',compromiseId:'cut_sport',diabEnabled:true,updatedAt:'2026-12-01T08:00:00.000Z'};
const KEY='secheapp.default.days.v6';
const store=days=>({termsAccepted_v1:'1','secheapp.profiles.v1':JSON.stringify([{id:'default',label:'default'}]),'secheapp.activeProfile.v1':'default','secheapp.default.settings.v2':JSON.stringify(settings),[KEY]:JSON.stringify(days||[])});
function seed(d){ if(localStorage.length)return; Object.entries(d).forEach(([k,v])=>localStorage.setItem(k,v)); }
const iso=(base,offset)=>{const d=new Date(base+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)};
(async()=>{
 const b=await chromium.launch();
 try{
 for(const width of [390,820,1440]){
  const pages=[];
  const open=async days=>{const c=await b.newContext({timezoneId:'Europe/Brussels',locale:'fr-BE',viewport:{width,height:900},isMobile:width<600,hasTouch:width<600});const p=await c.newPage();
    p.errors=[];p.dialogs=[];p.on('pageerror',e=>p.errors.push(String(e)));p.on('dialog',d=>{p.dialogs.push(d.message());d.accept()});p.setDefaultTimeout(5000);
    await p.route(/^https:/,r=>r.abort());await p.addInitScript(seed,store(days));await p.goto(url);await p.waitForTimeout(1200);pages.push(p);return p};
  const days=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)||'[]'),KEY);
  const raw=p=>p.evaluate(k=>localStorage.getItem(k),KEY);
  const day=async(p,date)=>(await days(p)).find(d=>d.date===date);
  const exported=p=>p.evaluate(()=>JSON.stringify(buildExportSnapshot()));
  const imported=async(p,text)=>{const before=p.dialogs.length;const ok=await p.evaluate(t=>importDaysFromText(t),typeof text==='string'?text:JSON.stringify(text));await p.waitForTimeout(500);
    assert.equal(ok,true,'import accepté');assert.match(p.dialogs.slice(before).join('\n'),/Import réussi/);return ok};
  const run=async(p,fn,arg)=>{await p.evaluate(fn,arg);await p.waitForTimeout(350)};
  const meal=(p,name,k)=>run(p,([n,k])=>{mealName.value=n;mealK.value=k;addMealFromInputs()},[name,k]);
  const load=p=>p.evaluate(()=>{const s=__TrainingLoadMatrix.sync(),shown=id=>{const e=document.getElementById(id);return !!e&&getComputedStyle(e).display!=='none'&&!e.hidden};
    return {minutes:s.minutes,L:s.sportLevel,D:s.energyLoad.id,complete:s.energyLoad.complete,valid:s.energyLoad.validDays,text:s.energyLoad.text,level:s.level,source:s.combined.source,
      sportIndex:s.combined.sportIndex,energyIndex:s.combined.energyIndex,finalIndex:s.combined.finalIndex,available:s.availability.loadAvailable,ready:settingsQuickLoadBtn.dataset.ready,
      nudges:[shown('loadSeedNudge'),shown('pilotageSettingsLoadNudge')]}});
  const today=await (await open()).evaluate(()=>DayDomain.today());

  { // 1. L'exemple du constat, copies posées telles quelles, dans les deux sens.
   const date='2027-01-11';
   const A={date,updatedAt:date+'T13:00:00.000Z',sportSessions:[{id:'s1',type:'Course',minutes:40,kcal:400,createdAt:date+'T08:00:00.000Z'}],sport:{minutes:40,kcal:400,type:'Course'},
     meals:[{id:'a1',name:'Midi',k:450,p:30,c:40,f:15,createdAt:date+'T12:00:00.000Z'}],removedMealIds:[]};
   const B={date,updatedAt:date+'T20:00:00.000Z',sleep:{minutes:420,hours:0,score:0,bed:'',wake:''},meals:[{id:'b1',name:'Soir',k:300,p:20,c:30,f:10,createdAt:date+'T19:00:00.000Z'}],removedMealIds:[]};
   for(const [local,incoming] of [[B,A],[A,B]]){
    const p=await open([local]);await imported(p,{days:[incoming]});
    const all=await days(p),d=all[0];assert.equal(all.length,1);
    assert.deepEqual(d.meals.map(m=>m.k),[450,300]);assert.equal(d.eaten.k,750);assert.equal(d.sleep.minutes,420);
    assert.deepEqual(d.sportSessions.map(s=>s.minutes),[40]);assert.equal(d.sport.minutes,40);assert.equal(d.updatedAt,B.updatedAt);
    const again=await raw(p);await imported(p,{days:[incoming]});await imported(p,{days:[local]});assert.equal(await raw(p),again,'double import : rien ne change');
    await run(p,d=>{dayDate.value=d;dayDate.dispatchEvent(new Event('change',{bubbles:true}))},date);
    assert.equal(await p.locator('#sportSessionsList .sportSessionRow').count(),1);assert.equal(await p.evaluate(()=>sleepSummaryDur.textContent.trim()!=='—'),true);
    assert.equal(await raw(p),again,'ouvrir la journée fusionnée n\'écrit rien');
   }
  }

  { // 2. Saisies réelles sur deux appareils : séance et repas d'un côté, sommeil et repas de l'autre.
   const P=await open(),C=await open();
   await run(P,d=>{sportMin.value=40;sportKcal.value=400;sportType.value='Course';addSportSessionFromInputs(d)},today);await meal(P,'Midi',450);
   const E1=await exported(P);
   await run(C,d=>{sleepHh.value=7;sleepMm.value=0;saveSleepForDay(d)},today);await meal(C,'Soir',300);
   let c=await day(C,today);assert.equal(c.morningWeight,null);assert.equal(c.energyExplicit,false);assert.equal('sport' in c,false);
   await imported(C,E1);c=await day(C,today);
   assert.deepEqual(c.meals.map(m=>m.k).sort(),[300,450]);assert.equal(c.sleep.minutes,420);assert.deepEqual(c.sportSessions.map(s=>[s.type,s.minutes,s.kcal]),[['Course',40,400]]);assert.equal(c.sport.minutes,40);
   assert.equal((await days(C)).length,1);assert.equal((await load(C)).minutes,40);
   assert.equal(await C.locator('#sportSessionsList .sportSessionRow').count(),1);
   const E2=await exported(C);
   await imported(P,E2);let p=await day(P,today);assert.equal(p.sleep.minutes,420);assert.equal(p.meals.length,2);assert.equal(p.sportSessions.length,1);
   // suppression du sommeil sur P, puis réimport de la copie plus ancienne qui le porte encore
   await run(P,d=>deleteSleepForDay(d),today);await imported(P,E2);p=await day(P,today);assert.deepEqual(p.sleep,{});assert.equal(p.sportSessions.length,1);assert.equal(p.meals.length,2);
   // suppression de la séance et d'un repas sur C, puis réimport de la copie plus ancienne
   const sid=c.sportSessions[0].id;
   await run(C,([d,id])=>{deleteSportSession(d,id);setMealsForDay(d,getMealsForDay(d).filter(m=>m.k!==450))},[today,sid]);await imported(C,E1);c=await day(C,today);
   assert.deepEqual(c.sportSessions,[]);assert.equal(c.sport.minutes,0);assert.deepEqual(c.meals.map(m=>m.k),[300]);assert.equal(c.sleep.minutes,420);assert.equal((await load(C)).minutes,0);
   const stable=await raw(C);await imported(C,E1);await imported(C,E2);assert.equal(await raw(C),stable,'réimports : rien ne change');
   // aucune journée créée par un changement de date après la fusion
   await run(C,d=>{dayDate.value=d;dayDate.dispatchEvent(new Event('change',{bubbles:true}))},iso(today,-3));assert.equal(await raw(C),stable);
  }

  { // 3. Dépense confirmée et poids sur l'ancienne copie ; la récente n'a qu'une estimation.
   const P=await open(),C=await open();
   await run(P,()=>{todaySpendEdit.value=3100;todaySpendEdit.dispatchEvent(new Event('change',{bubbles:true}))});
   await run(P,d=>{morningWeight.value=80.4;saveBodyCompForDay(d)},today);
   const p=await day(P,today);assert.equal(p.energyExplicit,true);assert.equal(p.montreRaw,3100);assert.equal(p.morningWeight,80.4);
   const E=await exported(P);
   await meal(C,'Soir',300);let c=await day(C,today);assert.equal(c.energyExplicit,false);assert.equal(c.montreRaw,2600);assert.equal((await load(C)).valid,0);
   await imported(C,E);c=await day(C,today);
   for(const k of ['montreRaw','montreAdjusted','energyExplicit','errPct','errMode','goalPct','targetKcal','targetP','targetC','targetF','bmr'])assert.equal(c[k],p[k],k);
   assert.equal(c.morningWeight,80.4);assert.deepEqual(c.meals.map(m=>m.k),[300]);assert.ok(Math.abs(c.remaining.k-(p.targetKcal-300))<1e-9);assert.equal((await load(C)).valid,1);
   assert.equal(await C.evaluate(()=>Number(montre.value)),3100,'le formulaire reprend la dépense confirmée');
   // les deux côtés ont confirmé : la récente gagne
   await run(C,()=>{todaySpendEdit.value=2900;todaySpendEdit.dispatchEvent(new Event('change',{bubbles:true}))});await imported(C,E);c=await day(C,today);assert.equal(c.montreRaw,2900);assert.equal(c.morningWeight,80.4);
  }

  { // 4. Glycémie : reprise quand elle manque, suppression respectée.
   const P=await open(),C=await open();
   await run(P,d=>{diab_setGlucoseForDay(d,[{mgdl:110,time:'08:00'}]);diab_dayNoteFree.value='à jeun';diab_saveMetaFromUI(d)},today);
   const E=await exported(P);
   await meal(C,'Soir',300);await imported(C,E);let c=await day(C,today);assert.equal(c.diabGlucose.length,1);assert.equal(c.diabGlucose[0].mgdl,110);assert.equal(c.diabMeta.note,'à jeun');
   await run(C,d=>diab_deleteDiabDataForDay(d),today);c=await day(C,today);assert.deepEqual([c.diabGlucose,c.diabMeta,c.diabMeals],[[],{},[]]);
   await imported(C,E);c=await day(C,today);assert.deepEqual([c.diabGlucose,c.diabMeta,c.diabMeals],[[],{},[]]);assert.deepEqual(c.meals.map(m=>m.k),[300]);
   assert.equal(await C.evaluate(d=>DayDomain.facts(getDay(d)).glucose,today),false);
   // suppression depuis l'historique diabète (retire aussi l'unité du jour)
   const H=await open();await imported(H,E);await run(H,d=>{diab_glucoseUnit.value='mmol';diab_saveSettings()},today);
   await run(H,d=>diab_deleteDiabHistoryRow(d),today);await imported(H,E);const h=await day(H,today);assert.deepEqual([h.diabGlucose,h.diabMeta,h.diabSettings,h.diabMeals],[[],{},{},[]]);
   assert.match(await H.evaluate(()=>{diab_renderDaysHistory('diab_daysHistory_suivi');return document.getElementById('diab_daysHistory_suivi')?.textContent||'Aucune journée diabète'}),/Aucune journée diabète/);
  }

  { // 5. Charge sur sept jours après fusion : L, D 7/7, D 6/7, règle max(L,D), pastilles.
   const dates=Array.from({length:7},(_,i)=>iso(today,i-6));
   const pc=dates.map((date,i)=>({date,updatedAt:date+'T21:00:00.000Z',meals:[{id:'m'+i,name:'Soir',k:600,p:40,c:60,f:20,createdAt:date+'T19:00:00.000Z'}],removedMealIds:[],montreRaw:2600,montreAdjusted:2600,energyExplicit:false,bmr:1760,targetKcal:2210}));
   const phone=(skip)=>dates.map((date,i)=>Object.assign({date,updatedAt:date+'T09:00:00.000Z',sportSessions:[{id:'s'+i,type:'Course',minutes:60,kcal:600,createdAt:date+'T08:00:00.000Z'}],sport:{minutes:60,kcal:600,type:'Course'}},
     i===skip?{}:{montreRaw:3400,montreAdjusted:3400,energyExplicit:true,bmr:1750,targetKcal:2890}));
   for(const skip of [-1,3]){
    const p=await open(pc);const before=await load(p);
    assert.deepEqual([before.minutes,before.valid,before.complete,before.available,before.ready],[0,0,false,false,'missing']);assert.equal(before.nudges[0],before.nudges[1],'pastilles synchronisées avant');
    await imported(p,{days:phone(skip)});const after=await load(p);
    assert.equal((await days(p)).length,7);assert.equal(after.minutes,420);assert.equal(after.L,await p.evaluate(()=>__TrainingLoadMatrix.getLoadLevel(7)));
    assert.deepEqual([after.available,after.ready],[true,'ready']);assert.equal(after.nudges[0],after.nudges[1],'pastilles synchronisées après');
    if(skip<0){assert.deepEqual([after.valid,after.complete],[7,true]);assert.match(after.text,/7\/7 j/);assert.equal(after.finalIndex,Math.max(after.sportIndex,after.energyIndex));
      assert.equal(after.D,await p.evaluate(()=>{const pal=3400/1750,E=__TrainingLoadMatrix.ENERGY_LOAD_LEVELS;return ['D0','D1','D2','D3'].find(k=>pal<E[k].maxPal)||'D4'}));}
    else{assert.deepEqual([after.valid,after.complete,after.D],[6,false,null]);assert.match(after.text,/6\/7 jours/);assert.equal(after.source,'sport');assert.equal(after.level,after.L);
      assert.equal((await day(p,dates[3])).montreRaw,2600);assert.equal((await day(p,dates[3])).energyExplicit,false);}
    for(const d of await days(p))assert.equal(d.meals.length,1);
   }
  }

  { // 6. Anciennes sauvegardes sans date de modification : la copie locale reste la base et est complétée.
   const date='2026-03-02';
   const p=await open([{date,sleep:{minutes:400,hours:0,score:0,bed:'',wake:''},meals:[{name:'Soir',k:300,p:0,c:0,f:0}]}]);
   await imported(p,{days:[{date,sport:{minutes:50,kcal:0},morningWeight:81,meals:[{name:'Midi',k:450,p:0,c:0,f:0}]}]});
   const d=await day(p,date);assert.deepEqual(d.meals.map(m=>m.k),[300]);assert.equal(d.sleep.minutes,400);assert.deepEqual(d.sport,{minutes:50,kcal:0});assert.equal(d.morningWeight,81);
  }

  for(const p of pages){assert.deepEqual(p.errors,[],'aucune erreur de page');await p.context().close()}
  console.log('✔ '+width+' px : exemple du constat, saisies réelles, suppressions, dépense confirmée, glycémie, charge 7 jours, sauvegardes sans date');
 }
 }finally{await b.close()}
 console.log('verification-2717 réussie');
})().catch(e=>{console.error(e);process.exit(1)});
