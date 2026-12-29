// Exécuter avec Node et Playwright. v27.0.25 (lot 6, Historique sur ordinateur).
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
/* v27.0.25 (lot 6) : Historique sur ordinateur. Résultats en texte, guide de charge seulement s'il manque une charge, date écrite
   comme dans la barre du haut (aussi sur mobile), calendrier, raccourcis, clavier, ordinateur → mobile → ordinateur, aucune écriture. */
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
 const H='[data-tabsection=history]';
 const days=(n,o={})=>Array.from({length:n},(_,i)=>withMeals(M,{date:ago(i),morningWeight:77+i/10,sleep:{minutes:430,hours:7.17,bed:'23:10',wake:'06:20',score:8},...(i===0?{sport:{type:'course',minutes:45,rpe:6,kcal:480},sportSessions:[{id:'s1',type:'course',minutes:45,rpe:6,kcal:480}]}:{}),...o}));
 const label=d=>new Intl.DateTimeFormat('fr-BE',{day:'numeric',month:'short',year:'numeric'}).format(new Date(d+'T12:00:00'));
 const box=(p,sel)=>p.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:Math.round(r.left),y:Math.round(r.top+scrollY),r:Math.round(r.right),b:Math.round(r.bottom+scrollY)}},sel);
 const RES=['avg7SpendKcal','avg7EatKcal','avg7DefKcal','projWkKg','deltaRealVsTheo','dataQuality7','avg7Weight','wkVarPct','bmiVal','bmiCat','bmiWeightUsed'];
 for(const width of [861,1024,1440,1920]){
  { // 1. Disposition, résultats en texte entiers, date
   const p=await open(width,store(S,days(14)));const s0=await all(p);await tab(p,'history');
   const r=await p.evaluate(ids=>{const c=document.createElement('canvas').getContext('2d');return ids.map(i=>{const e=document.getElementById(i),s=getComputedStyle(e);c.font=s.font;return {i,v:e.value,flat:[s.borderTopWidth,s.paddingLeft,s.backgroundColor,s.backgroundImage,s.boxShadow].join(),fits:c.measureText(e.value).width<=e.clientWidth+1,shown:e.checkVisibility(),dis:e.disabled}})},RES);
   for(const x of r){assert.ok(x.shown&&x.dis&&x.v&&x.v!=='-',x.i+' rempli');assert.equal(x.flat,'0px,0px,rgba(0, 0, 0, 0),none,none',x.i+' en texte');assert.ok(x.fits,x.i+' entier')}
   for(const s of ['.phase2HeroCard--history .phase2HeroQuickNavNote','#historyHealthSlot .phase1SplitNote','.histChargeGuide',H+' .histZone .phase2Panel__desc'])assert.equal(await vis(p,s),false,s+' masqué');
   assert.deepEqual(await p.$$eval('#accTrendExpert>summary,#accHistAdvanced>summary',x=>x.map(e=>getComputedStyle(e,'::after').display)),['none','none'],'une seule flèche');
   const [w,t,h,a]=await Promise.all(['#playfulTrajectoryPanel','#historyTrendPanel','#historyHealthPanel','#historyActivityPanel'].map(s=>box(p,s)));
   if(width>980){assert.ok(w.b<=t.y);assert.equal(t.y,h.y);assert.ok(h.x>=t.r&&a.x===h.x&&a.y>=h.b);assert.ok(Math.abs(a.b-t.b)<=1,'pas de colonne vide')}else assert.ok(w.b<=t.y&&t.b<=h.y&&h.b<=a.y);
   const [m,d,e]=await Promise.all(['#histMonth','#dayDate','#editArchive'].map(s=>box(p,s)));const mid=x=>(x.y+x.b)/2;assert.ok(Math.abs(mid(m)-mid(d))<=3&&Math.abs(mid(d)-mid(e))<=3,'mois, date et Modifier sur une ligne');assert.ok(m.r<=d.x&&d.r<=e.x);
   assert.equal(await txt(p,'#histSideSummary h3'),label(TODAY));assert.equal(await txt(p,'#activeDate'),label(TODAY));
   const cut=await p.$$eval(H+' :is(button,strong,h1,h2,h3,summary,label:not(.sr-only))',x=>x.filter(e=>e.checkVisibility()&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.textContent.trim()));assert.deepEqual(cut,[],'texte coupé');
   // 2. Clavier
   await p.focus('#phase2HeroInfoHistory');const seq=[];for(let i=0;i<30;i++){await p.keyboard.press('Tab');const id=await p.evaluate(()=>{const a=document.activeElement;return a.id||(a.tagName==='SUMMARY'?a.parentElement.id:'')});if(id)seq.push(id);if(id==='editArchive')break}
   const want=['btnHistoryGoCalendar','btnHistoryGoActivity','btnHistoryGoSpend','playfulTrajectoryInfo','accTrendExpert','accHistAdvanced','histPrevMonth','histMonth','histNextMonth','dayDate','editArchive'];assert.deepEqual([...new Set(seq)].filter(i=>want.includes(i)||/GoTrend|GoHealth/.test(i)),want,'clavier à '+width);
   // 3. Calendrier : un jour noté, un jour vide ; rien d'enregistré
   for(const [n,has] of [[1,true],[40,false]]){await p.fill('#dayDate',ago(n));await p.press('#dayDate','Tab');await p.waitForTimeout(500);assert.equal(await txt(p,'#histSideSummary h3'),label(ago(n)));assert.equal((await txt(p,'#histSideSummary')).includes('Aucune donnée'),!has);assert.ok((await txt(p,'#editArchive')).includes(label(ago(n))));assert.equal(await p.inputValue('#histMonth'),ago(n).slice(0,7))}
   const cell=p.locator('#histCalendar .calDay:not(.is-out)').nth(9);await cell.click();await p.waitForTimeout(400);assert.equal(await txt(p,'#histSideSummary h3'),label(ago(40).slice(0,8)+'10'));
   for(const t of ['today','journalEntry','settings','history'])await tab(p,t);assert.equal(await all(p),s0,'aucune écriture');await done(p);
  }
  { // 4. Guide : visible sans charge (D 6/7), masqué avec D 7/7 ou une séance
   for(const [n,o,show] of [[0,{},true],[6,{sport:undefined,sportSessions:undefined},true],[7,{sport:undefined,sportSessions:undefined},false],[1,{},false]]){const p=await open(width,store(S,n?days(n,o):null));await tab(p,'history');const dot=await p.getAttribute('#loadSeedNudge','data-onboarding-visible');assert.equal(dot,show?'1':'0',n+' j : pastille');assert.equal(await vis(p,'.histChargeGuide'),show,n+' j : guide comme la pastille');if(show){await p.click('#historyChargeGuideInfo');await p.waitForTimeout(100);assert.equal(await p.getAttribute('#watchInfoModal','aria-hidden'),'false');await p.click('#watchInfoOk')}await done(p)}
  }
  { // 5. Raccourcis
   const p=await open(width,store({...S,diabEnabled:true},days(8)));await tab(p,'history');assert.deepEqual(await p.$$eval('.phase2HeroQuickNav--history strong',x=>x.filter(e=>e.checkVisibility()).map(e=>e.textContent.trim())),['Calendrier','Activité *','Dépense *','Glycémie, jours passés']);
   for(const [s,t,target] of [['#btnHistoryGoCalendar','history','#historyMainPanel'],['#btnHistoryGoDiab','history','#historyDiabPanel'],['#btnHistoryGoActivity','journalEntry','.phase2JournalPanel--activity'],['#btnHistoryGoSpend','journalEntry','#journalSpend'],['#editArchive','journalEntry','#journalMealsSlot']]){await tab(p,'history');await p.click(s);await p.waitForTimeout(1100);assert.equal(await p.evaluate(()=>document.body.dataset.tab),t,s);const y=await p.evaluate(q=>document.querySelector(q).getBoundingClientRect().top,target);assert.ok(y>-20&&y<850,s+' ('+Math.round(y)+')')}
   await done(p);
  }
  for(const useMode of ['simple','sport','expert']){ // 6. Affichages, ordinateur → mobile → ordinateur
   const p=await open(width,store({...S,useMode,watchBrand:useMode==='expert'?'none':'polar'},days(9)));await tab(p,'history');assert.equal(await vis(p,'#historyTrendPanel'),useMode==='expert');
   if(useMode!=='expert'&&width>980){const [h,a]=await Promise.all([box(p,'#historyHealthPanel'),box(p,'#historyActivityPanel')]);assert.equal(h.y,a.y);assert.ok(a.x>=h.r)}
   const snap=()=>p.evaluate(()=>[...document.querySelectorAll('#historyAnalysisZone .phase2Panel,#historyV2Card *,#playfulBadgesPanel')].filter(e=>e.checkVisibility()).map(e=>{const r=e.getBoundingClientRect();return (e.id||e.className||e.tagName)+' '+[r.left,r.top+scrollY,r.width,r.height].map(Math.round)}));
   /* la hauteur du bilan du jour est posée au rendu : premier rendu identique avant et après */
   const l0=await snap(),s0=await all(p);for(const w of [820,width,390,width]){await p.setViewportSize({width:w,height:900});await p.waitForTimeout(600);if(w<=860)assert.equal(await txt(p,'#histSideSummary h3'),label(TODAY),'date sur mobile')}
   assert.deepEqual(await snap(),l0,useMode+' : disposition retrouvée');assert.equal(await all(p),s0,'aucune écriture');await done(p);
  }
  console.log('OK',width);
 }
 console.log('verification-2725 : réussie (861, 1024, 1440, 1920 px)');
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
