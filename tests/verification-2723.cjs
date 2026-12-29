// Exécuter avec Node et Playwright. v27.0.23 (lot 6, Aujourd'hui sur ordinateur).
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
/* v27.0.23 (lot 6) : Aujourd'hui sur ordinateur. Une valeur à un seul endroit, nombres du moteur, clavier, raccourcis, pastilles,
   passage ordinateur → mobile → ordinateur, aucune écriture. Vrais clics et clavier ; menus déroulants par selectOption. */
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
 /* chaque nombre affiché vient du moteur */
 const check=async(p,m)=>{const v=await p.evaluate(()=>{const v=window.dayBalance,t=i=>document.getElementById(i).textContent;return {target:Math.round(v.targetKcal),rem:Math.round(v.remK),spend:Math.round(v.montreAdjusted),eatenC:document.getElementById('eatenC').value,eC2:t('eC2'),rows:[...document.querySelectorAll('#out .uxResponsiveTable tr')].map(r=>[...r.children].filter(c=>c.getClientRects().length).map(c=>c.innerText.trim())),ids:[['tP','tC','tF'],['eP2','eC2','eF2'],['rP','rC','rF']].map(r=>r.map(t)),mini:document.getElementById('miniGoal_remK').value}});
   const [a,c,d]=await p.$$eval('#todayReadingPanel .phase1PulseCard',x=>x.map(e=>e.innerText.replace(/\s+/g,' ').trim()));
   assert.match(a,new RegExp('^CE QU’IL TE RESTE '+v.rem+' kcal sur cible de '+v.target+' kcal$','i'));assert.match(c,new RegExp('^CONSOMMÉ '+Math.round(sum(m).k)+' kcal','i'));assert.ok(d.includes(v.spend+' kcal'));
   assert.equal(String(v.rem),v.mini);assert.equal(Number(v.eatenC),Number(v.eC2),'#eatenC toujours écrit');
   assert.deepEqual(v.rows,[['','Protéines (g)','Glucides (g)','Lipides (g)'],['Objectif du jour',...v.ids[0]],['Déjà consommé',...v.ids[1]],['Ce qu’il te reste',...v.ids[2]]]);return v};

 for(const width of [861,1024,1440,1920]){
  { // 1. Disposition et nombres
   const p=await open(width,store({...S,errMode:'conservative'},[withMeals(M,{factor:.8,errMode:'conservative'})]));const s0=await all(p);await tab(p,'today');await check(p,M);
   const heads=await p.$$eval('[data-tabsection=today] :is(h1,h2,h3)',x=>x.filter(e=>e.checkVisibility()).map(e=>e.textContent.trim()));assert.deepEqual(heads,['Aujourd’hui','Ta journée'],'un titre par bloc');
   for(const s of ['.phase2HeroCard--today .phase2HeroQuickNavNote','#todayGoalSummarySlot','#eatenKcal','#eatenC','#out .phase2MicroHead','#out>h2','#out .modeTeaser','#todayReadingPanel .phase2Panel__desc'])assert.equal(await vis(p,s),false,s+' masqué');
   const y=await p.$$eval('#todayReadingPanel .phase1PulseGrid,#out .uxResponsiveTable,#todayMacroExpert,#calFlowCard,#todaySecond',x=>x.map(e=>[e.id||e.className,Math.round(e.getBoundingClientRect().top+scrollY)]));assert.deepEqual(y.map(e=>e[1]),y.map(e=>e[1]).sort((a,b)=>a-b),JSON.stringify(y));
   const v=await p.$$eval('#todayReadingPanel .phase1PulseCard:not(.spendLink) .phase1PulseValue',x=>x.map(e=>e.getBoundingClientRect().top));assert.ok(Math.abs(v[0]-v[1])<=1,'valeurs alignées');
   assert.equal(await vis(p,'#kpis'),false,'détail fermé');await p.click('#todayMacroExpert>summary');assert.equal(await vis(p,'#kpis'),true);
   const k=await txt(p,'#kpis');for(const n of ['Régime','Dépense montre (kcal) 3000','Dépense ajustée (kcal) 2400','Cible du jour (kcal) 2040'])assert.ok(k.includes(n),n+' / '+k);assert.ok(!k.includes('Cible énergétique'));assert.ok(await vis(p,'#todayExpertKpis'));assert.ok(await vis(p,'#notes'));
   const cut=await p.$$eval('[data-tabsection=today] :is(button,strong,h1,h2,summary,td,th,b,.phase1PulseValue,.phase1PulseMeta)',x=>x.filter(e=>e.getClientRects().length&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.textContent.trim()));assert.deepEqual(cut,[],'texte coupé');
   // 2. Clavier : l'ordre suit l'écran
   await p.focus('#phase2HeroInfoToday');const seq=[];for(let i=0;i<30;i++){await p.keyboard.press('Tab');const id=await p.evaluate(()=>{const a=document.activeElement;return a.id||a.dataset.write||(a.tagName==='SUMMARY'?a.parentElement.id:'')});seq.push(id);if(id==='todaySecond')break}
   const want=['btnTodayQuickMeal','btnTodayQuickSport','btnTodayQuickSleep','btnTodayQuickSettings','spend','todayMacroExpert','calFlowCard','todaySecond'];assert.deepEqual(seq.filter(i=>want.includes(i)||/QuickReading|QuickSummary/.test(i)),want,'ordre du clavier à '+width);
   for(const d of await p.locator('[data-tabsection=today] .info-dot:visible').all()){await d.click();await p.waitForTimeout(100);assert.equal(await p.getAttribute('#watchInfoModal','aria-hidden'),'false','pastille');await p.click('#watchInfoOk');await p.waitForTimeout(80)}
   for(const t of ['journalEntry','history','settings','today'])await tab(p,t);assert.equal(await all(p),s0,'aucune écriture en changeant d\'écran');await done(p);
  }
  { // 3. Raccourcis et pastille, profil complet sans charge
   const p=await open(width,store(S));await tab(p,'today');await check(p,[]);
   assert.deepEqual(await p.$$eval('.phase2HeroQuickNav--today strong',x=>x.filter(e=>e.getClientRects().length).map(e=>e.textContent.trim())),['Repas *','Activité *','Sommeil *','Réglages *']);
   for(const [s,t,target] of [['#btnTodayQuickMeal','journalEntry','.phase2JournalPanel--meals'],['#btnTodayQuickSport','journalEntry','.phase2JournalPanel--activity'],['#btnTodayQuickSleep','journalEntry','.phase2JournalPanel--sleep'],['#btnTodayQuickSettings','settings','.settingsPanel--goals'],['#pilotageSettingsLoadNudge','history','#historyMainPanel'],['.spendLink','journalEntry','#journalSpend']]){
    await tab(p,'today');await p.click(s);await p.waitForTimeout(1100);assert.equal(await p.evaluate(()=>document.body.dataset.tab),t,s);const y=await p.evaluate(q=>document.querySelector(q).getBoundingClientRect().top,target);assert.ok(y>-20&&y<800,s+' : cible à l\'écran ('+Math.round(y)+')')}
   await done(p);
  }
  { // 4. Dépassement : reste comme le moteur ; dépense confirmée au Journal : Aujourd'hui suit
   const p=await open(width,store(S,[withMeals(big)]));await tab(p,'today');await check(p,big);await tab(p,'journalEntry');await p.fill('#todaySpendEdit','3300');await p.click('#desktopConfirm');await p.waitForTimeout(500);await tab(p,'today');const v=await check(p,big);assert.equal(v.target,2805);await done(p);
  }
  for(const [useMode,brand] of [['simple','polar'],['sport','polar'],['expert','polar'],['expert','none']]){ // 5. Affichages, sans montre, ordinateur → mobile → ordinateur
   const p=await open(width,store({...S,useMode,watchBrand:brand},[withMeals(M,{watchBrand:brand})]));await tab(p,'today');await check(p,M);assert.equal(await vis(p,'#calFlowCard'),useMode==='expert');assert.equal(await vis(p,'#out .modeTeaser'),false);
   await p.click('#todayMacroExpert>summary');assert.equal(await vis(p,'#todayExpertKpis>.kpis-group'),useMode==='expert','BMR réservé à l\'affichage Tout');await p.click('#todayMacroExpert>summary');
   const snap=()=>p.evaluate(()=>[...document.querySelectorAll('#todayMainSlot>*,#out>*,#todayMacroExpert>*')].map(e=>(e.id||e.className)+':'+Math.round(e.getBoundingClientRect().height)));const l0=await snap(),s0=await all(p);
   for(const w of [820,width,390,width]){await p.setViewportSize({width:w,height:900});await p.waitForTimeout(500);if(w<=860)assert.equal(await vis(p,'#out'),false,'shell ordinateur masqué')}
   assert.deepEqual(await snap(),l0,useMode+' : disposition retrouvée');await check(p,M);assert.equal(await all(p),s0,'aucune écriture');await done(p);
  }
  { // 6. Trois modes de marge
   const p=await open(width,store(S));for(const [m,adj] of [['none',3500],['conservative',2800],['optimistic',4200]]){await tab(p,'settings');await p.selectOption('#errMode',m);await p.waitForTimeout(350);await tab(p,'today');const v=await check(p,[]);assert.equal(v.spend,adj)}await done(p);
  }
  console.log('OK',width);
 }
 console.log('verification-2723 : réussie (861, 1024, 1440, 1920 px)');
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
