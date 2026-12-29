// Exécuter avec Node et Playwright. v27.0.24 (lot 6, Journal sur ordinateur).
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),http=require('node:http'),fs=require('node:fs');
const appRoot=path.resolve(__dirname,'..');
const mime=p=>({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png'})[path.extname(p).toLowerCase()]||'application/octet-stream';
const serve=()=>new Promise((res,rej)=>{const s=http.createServer((q,r)=>{const rel=decodeURIComponent((q.url||'/').split('?')[0]).replace(/^\/+/,'')||'index.html';const f=path.resolve(appRoot,rel);
  if(!f.startsWith(appRoot+path.sep)){r.writeHead(403).end();return}fs.readFile(f,(e,d)=>{if(e){r.writeHead(404).end();return}r.writeHead(200,{'Content-Type':mime(f),'Cache-Control':'no-store'});r.end(d)})});
  s.once('error',rej);s.listen(0,'127.0.0.1',()=>res(s))});
const TODAY=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Brussels'}).format(new Date());
const ago=n=>new Date(Date.parse(TODAY+'T00:00:00Z')-n*86400000).toISOString().slice(0,10);
const S={sex:'M',age:30,height:175,weight:70,watchBrand:'polar',montre:3500,errPct:20,errMode:'none',dietMode:'cut_standard',goalPct:85,protPerKg:2,fatPerKg:1,fatFloorGPerKg:1,
  carbGoal:'none',carbCapGPerKg:0,ratioCP:0,lowCarbEnabled:false,lowCarbLevel:'moderate',useMode:'expert',compromiseId:'simple_maintain',diabEnabled:false,updatedAt:'2026-12-01T08:00:00.000Z'};
const day=(raw=3000,o={})=>{const {date=TODAY,factor=1,goal=85,...x}=o,t=raw*factor*goal/100,c=(t-140*4-70*9)/4;
  return {date,meals:[],removedMealIds:[],eaten:{k:0,p:0,c:0,f:0},watchBrand:'polar',montreRaw:raw,montreAdjusted:raw*factor,energyExplicit:true,errPct:20,errMode:'none',dietMode:'cut_standard',goalPct:goal,protPerKg:2,fatPerKgEff:1,
    targetKcal:t,targetP:140,targetC:c,targetF:70,targetCraw:c,carbGoal:'none',carbCapGPerKg:0,ratioCP:0,remaining:{k:t,p:140,c,f:70},bmr:1648.75,updatedAt:date+'T06:00:00.000Z',...x}};
const K={s:id=>'secheapp.'+id+'.settings.v2',d:id=>'secheapp.'+id+'.days.v6'};
const store=(settings,days,more={})=>({termsAccepted_v1:'1','secheapp.profiles.v1':JSON.stringify([{id:'default',label:'default'},...(more.profiles||[])]),'secheapp.activeProfile.v1':more.active||'default',
  ...(settings?{[K.s('default')]:JSON.stringify(settings)}:{}),...(days?{[K.d('default')]:JSON.stringify(days)}:{}),...(more.keys||{})});
function init(d){
  // chaque calcul est noté dès le démarrage ; faux client cloud
  let v;window.__calc=[];Object.defineProperty(window,'dayBalance',{get:()=>v,set(x){v=x;window.__calc.push([x.date,x.montreAdjusted])}});
  const q=()=>{const o={select:()=>o,eq:()=>o,maybeSingle:()=>Promise.resolve({data:window.__cloudPayload?{payload:window.__cloudPayload}:null,error:null}),upsert:()=>Promise.resolve({error:null})};return o};
  window.supabase={createClient:()=>({auth:{getUser:()=>Promise.resolve({data:{user:{id:'u1',email:'essai@example.test'}},error:null}),onAuthStateChange(){},verifyOtp:()=>Promise.resolve({}),signInWithOtp:()=>Promise.resolve({}),signOut:()=>Promise.resolve({})},from:q})};
  if(localStorage.length)return;Object.entries(d).forEach(([k,x])=>localStorage.setItem(k,x));
}
/* v27.0.24 (lot 6) : Journal sur ordinateur. Un cadre et un titre par bloc, clavier, raccourcis, saisies réelles,
   passage ordinateur → mobile → ordinateur (« Confirmer la dépense » reste à droite), aucune écriture sans saisie. */
(async()=>{
 const server=await serve(),url='http://127.0.0.1:'+server.address().port+'/index.html',b=await chromium.launch();
 try{
 const open=async(width,data)=>{const c=await b.newContext({timezoneId:'Europe/Brussels',locale:'fr-BE',viewport:{width,height:900}});const p=await c.newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(String(e)));p.on('dialog',d=>d.accept());p.setDefaultTimeout(5000);
   await p.route(/^https:/,r=>r.abort());await p.addInitScript(init,data);await p.goto(url);await p.waitForTimeout(1000);return p};
 const done=async p=>{assert.deepEqual(p.errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),0,'débordement horizontal');await p.context().close()};
 const tab=async(p,t)=>{await p.click('.tabBtn[data-tab='+t+']');await p.waitForTimeout(350)};
 const all=p=>p.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([k])=>!/activeTab/i.test(k)).sort()));
 const vis=(p,sel)=>p.locator(sel).first().isVisible();
 const txt=(p,sel)=>p.$eval(sel,e=>e.innerText.replace(/\s+/g,' ').trim());
 const M=[{id:'a',name:'Poulet, riz',k:900.4,p:60,c:110,f:20,time:'12:30'},{id:'b',name:'Pomme',k:90,p:0.4,c:21,f:0.3,time:'16:00'}];
 const sum=m=>m.reduce((a,x)=>({k:a.k+x.k,p:a.p+x.p,c:a.c+x.c,f:a.f+x.f}),{k:0,p:0,c:0,f:0});
 const withMeals=(m,o={})=>day(3000,{meals:m,eaten:sum(m),...o});
 const big=[{id:'z',name:'Fête',k:4000,p:150,c:400,f:180,time:'20:00'}];
 const full=(o={})=>withMeals(M,{sleep:{minutes:430,hours:7.17,bed:'23:10',wake:'06:20',score:8},morningWeight:77.4,fatPct:18.5,musclePct:42,boneKg:3.2,sport:{type:'course',minutes:45,rpe:6,kcal:480,intensity:'mod'},sportSessions:[{id:'s1',type:'course',minutes:45,rpe:6,kcal:480,intensity:'mod'}],...o});
 const box=(p,sel)=>p.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:Math.round(r.left),y:Math.round(r.top+scrollY),r:Math.round(r.right),b:Math.round(r.bottom+scrollY),w:Math.round(r.width),h:Math.round(r.height)}},sel);
 const saved=p=>p.evaluate(d=>JSON.parse(localStorage.getItem('secheapp.default.days.v6')).find(x=>x.date===d),TODAY);
 const J='[data-tabsection=journalEntry]';
 for(const width of [861,1024,1440,1920]){
  { // 1. Disposition
   const p=await open(width,store(S,[full()]));const s0=await all(p);await tab(p,'journalEntry');
   const heads=await p.$$eval(J+' :is(h1,h2,h3)',x=>x.filter(e=>e.checkVisibility()).map(e=>e.childNodes[0].textContent.trim()));assert.deepEqual(heads,['Journal','Repas du jour','Activité','Sommeil','Ton poids'],'un titre par bloc');
   for(const s of ['#sportCard h2','#sleepCard h2','#sleepSummary>.muted','.phase2JournalPanel--metrics .phase2MicroHead p','.phase3Hint','.phase3Divider','#phase3WeightGrid .tiny'])assert.equal(await vis(p,s),false,s+' masqué');
   const flat=await p.$$eval('#journalMealsSlot>.card,#mealPanelManual,#phase3BodyMetricsCard,#phase3BodyMetricsCard .accTile',x=>x.map(e=>{const s=getComputedStyle(e);return [s.borderTopWidth,s.paddingTop,s.backgroundImage,s.backgroundColor].join()}));assert.deepEqual([...new Set(flat)],['0px,0px,none,rgba(0, 0, 0, 0)'],'un seul niveau de cadre');
   assert.equal(await p.$eval('.phase2DietNoteDisclosure>summary',e=>getComputedStyle(e,'::after').display),'none','une seule flèche');
   for(const ids of [['mealK','mealP','mealC','mealF'],['morningWeight','fatPct','musclePct','boneKg']]){const bs=await Promise.all(ids.map(i=>box(p,'#'+i)));assert.equal(new Set(bs.map(e=>e.y)).size,1,ids+' sur une ligne');assert.ok(Math.max(...bs.map(e=>e.w))-Math.min(...bs.map(e=>e.w))<=1)}
   const [spend,conf]=await Promise.all([box(p,'#todaySpendEdit'),box(p,'#desktopConfirm')]);assert.ok(conf.x>spend.r);
   if(width>980){const [a,c]=await Promise.all([box(p,'.phase2JournalPanel--activity'),box(p,'.phase2JournalPanel--sleep')]);assert.equal(a.y,c.y);assert.equal(a.b,c.b,'même hauteur')}
   const x=await box(p,'#btnSleepDelete');assert.ok(x.w<=40&&x.h<=40,'✕ du sommeil '+x.w+'×'+x.h);
   const cut=await p.$$eval(J+' :is(button,strong,h1,h2,h3,summary,label)',x=>x.filter(e=>e.checkVisibility()&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.textContent.trim()));assert.deepEqual(cut,[],'texte coupé');
   // 2. Clavier
   await p.focus('#todaySpendEdit');const seq=['todaySpendEdit'];for(let i=0;i<45;i++){await p.keyboard.press('Tab');const id=await p.evaluate(()=>{const a=document.activeElement;return a.id||(a.classList.contains('phase2DietNoteDisclosure__summary')?'cibles':'')});if(id)seq.push(id);if(id==='boneKg')break}
   const want=['todaySpendEdit','desktopConfirm','mealModeManual','mealName','mealK','mealP','mealC','mealF','btnAddMeal','btnClearMeals','cibles','btnSportAdd','btnSleepDelete','btnSleepEdit','morningWeight','fatPct','musclePct','boneKg'];assert.deepEqual(seq.filter(i=>want.includes(i)),want,'ordre du clavier à '+width);
   for(const t of ['today','history','settings','journalEntry'])await tab(p,t);assert.equal(await all(p),s0,'aucune écriture en changeant d\'écran');await done(p);
  }
  { // 3. Raccourcis, glycémie suivie puis non ; pastilles
   for(const diabEnabled of [false,true]){const p=await open(width,store({...S,diabEnabled},[full()]));await tab(p,'journalEntry');
    assert.deepEqual(await p.$$eval('.phase2HeroQuickNav--journal strong',x=>x.filter(e=>e.checkVisibility()).map(e=>e.textContent.trim())),['Activité','Sommeil','Poids',...(diabEnabled?['Glycémie']:[])]);
    for(const k of ['activity','sleep','metrics',...(diabEnabled?['diabetes']:[])]){await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(100);await p.click('.phase2HeroQuickNav--journal [data-journal-jump='+k+']');await p.waitForTimeout(900);const y=await p.evaluate(k=>document.querySelector('.phase2JournalPanel--'+k).getBoundingClientRect().top,k);assert.ok(y>-5&&y<850,k+' à l\'écran ('+Math.round(y)+')')}
    if(!diabEnabled)for(const d of await p.locator(J+' .info-dot:visible').all()){await d.click();await p.waitForTimeout(100);assert.equal(await p.getAttribute('#watchInfoModal','aria-hidden'),'false','pastille');await p.click('#watchInfoOk');await p.waitForTimeout(80)}
    await done(p)}
  }
  { // 4. Saisies réelles
   const p=await open(width,store({...S,errMode:'conservative'},[full({factor:.8,errMode:'conservative'})]));await tab(p,'journalEntry');
   await p.fill('#mealName','Soupe');for(const [i,v] of [['K',200],['P',10],['C',25],['F',5]])await p.fill('#meal'+i,String(v));await p.click('#btnAddMeal');await p.waitForTimeout(400);assert.equal((await saved(p)).meals.length,3);
   await p.click('#mealModeQuick');await p.waitForTimeout(200);assert.equal(await vis(p,'#mealPanelManual'),false);assert.equal(await vis(p,'#mealPanelQuick'),true);
   await p.fill('#mealName','Barre');await p.fill('#qKcal100','420');await p.fill('#qWeight','35');await p.click('#btnQuickAddMeal');await p.waitForTimeout(400);assert.equal((await saved(p)).meals.at(-1).k,147);
   await p.fill('#morningWeight','76.9');await p.press('#morningWeight','Tab');await p.fill('#fatPct','18.1');await p.press('#fatPct','Tab');await p.waitForTimeout(400);let d=await saved(p);assert.equal(d.morningWeight,76.9);assert.equal(d.fatPct,18.1);
   await p.fill('#todaySpendEdit','3200');await p.click('#desktopConfirm');await p.waitForTimeout(400);d=await saved(p);assert.equal(d.montreRaw,3200);assert.equal(d.montreAdjusted,2560);
   await p.click('#btnSportAdd');await p.fill('#sportType','Vélo');await p.fill('#sportMm','30');await p.fill('#sportKcal','250');await p.click('#btnSportSave');await p.waitForTimeout(400);assert.equal((await saved(p)).sportSessions.length,2);
   await p.click('#btnSleepDelete');await p.waitForTimeout(400);assert.equal(await vis(p,'#sleepSummary'),false);assert.equal(await vis(p,'#sleepEmptyNote'),true);await done(p);
  }
  for(const [useMode,brand] of [['simple','polar'],['sport','polar'],['expert','none']]){ // 5. Affichages, ordinateur → mobile → ordinateur
   const p=await open(width,store({...S,useMode,watchBrand:brand},[full({watchBrand:brand})]));await tab(p,'journalEntry');
   const snap=()=>p.evaluate(()=>[...document.querySelectorAll('#journalSpend *,.phase2JournalPanel,#journalMealsSlot>.card>*,#phase3BodyMetricsCard .accTile')].filter(e=>e.checkVisibility()).map(e=>{const r=e.getBoundingClientRect();return (e.id||e.className||e.tagName)+' '+[r.left,r.top+scrollY,r.width,r.height].map(Math.round)}));const l0=await snap(),s0=await all(p);
   for(const w of [820,width,390,width]){await p.setViewportSize({width:w,height:900});await p.waitForTimeout(500);if(w<=860)assert.equal(await p.evaluate(()=>!!document.querySelector('#mobileDailySpendSlot #todaySpendEdit')),true)}
   assert.deepEqual(await snap(),l0,useMode+' : disposition retrouvée');assert.equal(await all(p),s0,'aucune écriture');await done(p);
  }
  console.log('OK',width);
 }
 console.log('verification-2724 : réussie (861, 1024, 1440, 1920 px)');
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
