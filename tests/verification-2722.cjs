// Exécuter avec Node et Playwright. v27.0.22 (lot 6, Réglages sur ordinateur).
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
/* v27.0.22 (lot 6) : Réglages sur ordinateur. Disposition, clavier, raccourcis, pastilles, marges, passage ordinateur → mobile → ordinateur,
   aucune écriture en changeant d'écran. Vrais clics et clavier ; menus déroulants par selectOption. */
(async()=>{
 const server=await serve(),url='http://127.0.0.1:'+server.address().port+'/index.html',b=await chromium.launch();
 try{
 const open=async(width,data)=>{const c=await b.newContext({timezoneId:'Europe/Brussels',locale:'fr-BE',viewport:{width,height:900}});const p=await c.newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(String(e)));p.on('dialog',d=>d.accept());p.setDefaultTimeout(5000);
   await p.route(/^https:/,r=>r.abort());await p.addInitScript(init,data);await p.goto(url);await p.waitForTimeout(1000);return p};
 const done=async p=>{assert.deepEqual(p.errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),0,'débordement horizontal');await p.context().close()};
 const tab=async(p,t)=>{await p.click('.tabBtn[data-tab='+t+']');await p.waitForTimeout(350)};
 const all=p=>p.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([k])=>!/activeTab/i.test(k)).sort()));
 const box=(p,sel)=>p.evaluate(s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();return {x:Math.round(r.left),y:Math.round(r.top+scrollY),r:Math.round(r.right),b:Math.round(r.bottom+scrollY),shown:e.getClientRects().length>0}},sel);
 const vis=(p,sel)=>p.locator(sel).first().isVisible();
 const near=(a,c,m,t=6)=>assert.ok(Math.abs(a-c)<=t,m+' : '+a+' / '+c);
 const FIELDS=['sex','age','height','weight','watchBrand','watchDefault','errPct','errMode','useMode','profileSelect','compromiseSelect','dietMode','goalPct','protPerKg','fatFloorGPerKg','ratioCP','carbGoal','carbCapGPerKg','montre'];
 const values=p=>p.evaluate(f=>Object.fromEntries(f.map(i=>[i,document.getElementById(i).value])),FIELDS);
 /* place de chaque bloc dans le document : doit revenir après un passage en mobile */
 const places=p=>p.evaluate(()=>['settingsModeBlock','settingsUsersHost','watchProfileInfo','errMode','settingsDietTitle','profileSelect','watchBrand','settingsProfileSlot'].map(i=>{let e=document.getElementById(i),o=[];while(e&&e.id!=='settingsProfileSlot'||o.length<1){const q=e.parentElement;o.push((e.id||e.className)+'#'+[...q.children].indexOf(e));e=q;if(!e||e.tagName==='SECTION')break}return o.join(' < ')}));

 for(const width of [861,1024,1440,1920]){
  const wide=width>980;
  { // 1. Disposition
   const p=await open(width,store({...S,errMode:'conservative'},[day(3000,{factor:.8,errMode:'conservative'})]));await tab(p,'settings');
   const [mode,toi,watch,goals,users]=await Promise.all(['#settingsModeBlock','.settingsPanel--profile','.settingsPanel--watch','.settingsPanel--goals','.settingsCardUsers'].map(s=>box(p,s)));
   assert.ok(mode.b<=toi.y&&goals.b<=users.y&&Math.max(toi.b,watch.b)<=goals.y,'ordre des blocs');
   if(wide){near(toi.y,watch.y,'Toi et Ce que tu brûles côte à côte');near(toi.b,watch.b,'même hauteur, pas de vide')}else assert.ok(toi.b<=watch.y);
   const [wb,em,wd,ep]=await Promise.all(['#watchBrand','#errMode','#watchDefault','#errPct'].map(s=>box(p,s)));
   near(wb.y,em.y,'marge à côté de Ta montre',10);near(wd.y,ep.y,'pourcentage à côté de l\'estimation');assert.ok(em.x>=wb.r&&ep.x>=wd.r&&wd.y>=wb.b);
   const [cs,dm]=await Promise.all(['#compromiseSelect','#dietMode'].map(s=>box(p,s)));if(wide)assert.ok(dm.x>cs.r,'Façon de manger à droite');else assert.ok(dm.y>cs.b);
   const heads=await p.$$eval('[data-tabsection=settings] :is(h2,h3)',x=>x.filter(e=>e.getClientRects().length).map(e=>[...e.childNodes].filter(n=>n.nodeType===3||(n.getClientRects&&n.getClientRects().length&&!n.classList.contains('info-dot'))).map(n=>n.textContent).join('').trim()));
   assert.deepEqual(heads,['Toi','Ce que tu brûles','Ce que tu vises','Façon de manger','Qui utilise l’app'],'un titre par bloc, sans double');
   for(const s of ['.watchRetainedHint','#errPctHint','.watchOnlyHint','.watchProfileText','.settingsCarbOptionsPanel__note'])assert.equal(await vis(p,s),false,s+' masqué');
   const cut=await p.$$eval('[data-tabsection=settings] :is(label,button,h2,strong,summary)',x=>x.filter(e=>e.getClientRects().length&&e.scrollWidth>e.clientWidth+1).map(e=>e.textContent.trim()));assert.deepEqual(cut,[],'texte coupé');
   await p.click('.settingsCarbOptionsPanel summary');await p.click('#lowCarbEnabled');await p.waitForTimeout(300);
   const long=await p.evaluate(()=>{const c=document.createElement('canvas').getContext('2d');return [...document.querySelectorAll('[data-tabsection=settings] select')].filter(e=>e.getClientRects().length&&e.id!=='profileSelect').flatMap(e=>{const s=getComputedStyle(e);c.font=s.font;const room=e.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)-18;return [...e.options].filter(o=>c.measureText(o.textContent).width>room).map(o=>e.id+' : '+o.textContent+' '+Math.round(c.measureText(o.textContent).width-room))})});
   assert.deepEqual(long,[],'choix de menu coupé');await p.click('#lowCarbEnabled');await p.waitForTimeout(200);await p.click('.settingsCarbOptionsPanel summary');
   assert.equal(await p.$eval('#errPct',e=>e.getAttribute('aria-describedby')),'errPctHint');
   // 2. Clavier : l'ordre suit l'écran
   await p.focus('#settingsModeBlock summary');const seq=['#settingsModeBlock summary'];
   for(let i=0;i<60;i++){await p.keyboard.press('Tab');const id=await p.evaluate(()=>document.activeElement.id);if(id)seq.push(id);if(id==='btnDeleteProfile')break}
   const want=['sex','age','height','weight','watchBrand','watchProfileInfo','errMode','watchDefault','errPct','compromiseSelect','dietMode','goalPct','protPerKg','fatFloorGPerKg','ratioCP','carbGuardEnabled','carbGoal','carbCapGPerKg','profileSelect','profileName','btnCreateProfile','btnDeleteProfile'];
   assert.deepEqual(seq.filter(i=>want.includes(i)),want,'ordre du clavier à '+width);
   await done(p);
  }
  { // 3. Raccourcis et pastilles, profil complet sans charge
   const p=await open(width,store(S)),s0=await all(p);await tab(p,'settings');
   assert.deepEqual(await p.$$eval('.phase2HeroQuickNav--settings strong',x=>x.filter(e=>e.getClientRects().length).map(e=>e.textContent.trim())),['Toi','Ce que tu brûles','Ce que tu vises','Façon de manger','Sport *']);
   for(const [k,sel] of [['profile','.settingsPanel--profile'],['watch','.settingsPanel--watch'],['compromise','#settingsCompromiseCard'],['goals','#settingsDietTitle']]){
    await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(150);await p.click('.phase2HeroQuickNav--settings [data-settings-jump='+k+']');await p.waitForTimeout(900);
    const r=await p.evaluate(s=>{const e=document.querySelector(s),r=e.getBoundingClientRect(),bar=document.querySelector('.appbar').getBoundingClientRect().bottom;return {flash:e.classList.contains('phase5TargetFlash'),top:r.top-bar,h:innerHeight}},sel);
    assert.ok(r.flash,k+' : bonne cible');assert.ok(r.top>=-2&&r.top<r.h*.75,k+' : visible sous la barre ('+Math.round(r.top)+')');
   }
   for(const click of ['#settingsQuickLoadBtn','#loadSeedNudge']){await tab(p,'settings');await p.click(click);await p.waitForTimeout(1100);assert.equal(await p.evaluate(()=>document.body.dataset.tab),'history',click);
    const y=await p.evaluate(()=>document.querySelector('#historyMainPanel').getBoundingClientRect().top);assert.ok(y>0&&y<700,click+' : calendrier à l\'écran ('+Math.round(y)+')')}
   await tab(p,'settings');for(const t of ['today','journalEntry','history','settings'])await tab(p,t);assert.equal(await all(p),s0,'aucune écriture en changeant d\'écran');
   const dots=p.locator('[data-tabsection=settings] .phase2Grid .info-dot:visible');const n=await dots.count();assert.ok(n>=9,'pastilles visibles : '+n);
   for(let i=0;i<n;i++){await dots.nth(i).click();await p.waitForTimeout(80);assert.equal(await p.getAttribute('#watchInfoModal','aria-hidden'),'false','pastille '+i);assert.ok((await p.textContent('#watchInfoBody')).trim().length>10);await p.click('#watchInfoOk');await p.waitForTimeout(60)}
   await done(p);
  }
  { // 4. Profil neuf : ce qui manque se voit ; complet : rien
   const p=await open(width,store(null));await tab(p,'settings');const st=()=>p.$$eval('.phase2HeroQuickNav--settings .phase2HeroQuickNav__state',x=>x.filter(e=>e.getClientRects().length).map(e=>e.innerText.trim()));
   assert.deepEqual(await st(),['1/4 requis','requis']);
   await p.fill('#age','30');await p.fill('#height','175');await p.fill('#weight','70');await p.press('#weight','Tab');await p.waitForTimeout(300);await p.selectOption('#compromiseSelect','recomp');await p.waitForTimeout(400);assert.deepEqual(await st(),[]);await done(p);
  }
  { // 5. Montre / sans montre, trois modes de marge
   const p=await open(width,store(S));await tab(p,'settings');const adj=()=>p.evaluate(()=>Math.round(window.dayBalance.montreAdjusted));
   for(const [m,v,pct] of [['none',3500,'0'],['conservative',2800,'20'],['optimistic',4200,'20']]){await p.selectOption('#errMode',m);await p.waitForTimeout(350);assert.equal(await adj(),v,m);assert.equal(await p.inputValue('#errPct'),pct)}
   assert.ok(await vis(p,'#watchProfileInfo'));
   await p.selectOption('#watchBrand','none');await p.waitForTimeout(400);assert.equal(await vis(p,'#watchProfileInfo'),false,'pastille masquée sans montre');assert.equal(await vis(p,'#dayKindSeg'),true);
   assert.deepEqual(await p.$$eval('#errMode,#errPct',x=>x.map(e=>[e.disabled,e.getClientRects().length>0])),[[true,true],[true,true]]);
   const [seg,wb,wd]=await Promise.all(['#dayKindSeg','#watchBrand','#watchDefault'].map(s=>box(p,s)));assert.ok(seg.y>=wb.b&&seg.b<=wd.y,'trois boutons entre la montre et l\'estimation');
   await p.selectOption('#watchBrand','polar');await p.waitForTimeout(400);assert.equal(await p.inputValue('#watchDefault'),'3500');assert.ok(await vis(p,'#watchProfileInfo'));await done(p);
  }
  for(const useMode of ['simple','sport','expert']){ // 6. Trois affichages, puis ordinateur → mobile → ordinateur
   const p=await open(width,store({...S,errMode:'conservative',useMode},[day(3000,{factor:.8,errMode:'conservative'})]));await tab(p,'settings');
   const shown=useMode!=='simple';for(const s of ['#errMode','#errPct','#watchProfileInfo'])assert.equal(await vis(p,s),shown,useMode+' '+s);
   if(!shown){const [a,c]=await Promise.all(['#watchBrand','#watchDefault'].map(s=>box(p,s)));near(a.y,c.y,'L\'essentiel : montre et estimation sur une ligne')}
   const v0=await values(p),l0=await places(p),s0=await all(p),g0=await box(p,'.settingsCardUsers');
   for(const w of [820,width,390,width]){await p.setViewportSize({width:w,height:900});await p.waitForTimeout(500);assert.deepEqual(await values(p),v0,useMode+' valeurs à '+w);
    if(w<=860){assert.equal(await p.evaluate(()=>!!document.querySelector('#mobileSetupModeSlot #useMode')&&!!document.querySelector('#settingsProfileSlot #profileSelect')),true,'blocs portés sur mobile');assert.equal(await vis(p,'#settingsDietTitle'),false)}}
   assert.deepEqual(await places(p),l0,useMode+' : chaque bloc à sa place');assert.deepEqual(await box(p,'.settingsCardUsers'),g0);assert.equal(await all(p),s0,'aucune écriture');
   assert.equal(await p.$eval('#errMode',e=>e.parentElement.querySelector('label').textContent),'Comment appliquer la marge');await done(p);
  }
  console.log('OK',width);
 }
 { // 7. Mobile : textes d'ordinateur absents
  const p=await open(390,store(S));await p.click('[data-mobile-view=settings]');await p.waitForTimeout(300);assert.equal(await p.locator('.onPc:visible,.settingsPcHost:visible').count(),0);await done(p);
 }
 console.log('verification-2722 : réussie (861, 1024, 1440, 1920 px)');
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
