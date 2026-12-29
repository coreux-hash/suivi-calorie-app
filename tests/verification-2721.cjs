// Exécuter avec Node et Playwright. v27.0.21 (lot 5 bis) : la dépense confirmée du jour n'est plus remplacée par la valeur par
// défaut du profil au chargement des réglages. Saisies au clavier et vrais clics. Deux exceptions : le fichier d'import est posé
// dans son champ, et les deux boutons cloud (faux client) sont cliqués par script.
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
const close=(a,b,m)=>assert.ok(Math.abs(a-b)<1e-6,(m||'')+' : '+a+' ≠ '+b);
(async()=>{
 const server=await serve(),url='http://127.0.0.1:'+server.address().port+'/index.html';
 const b=await chromium.launch();
 try{
 for(const width of [390,820,1440]){
  const mobile=width<=860;
  const open=async data=>{const c=await b.newContext({timezoneId:'Europe/Brussels',locale:'fr-BE',viewport:{width,height:900},isMobile:width<600,hasTouch:width<600});const p=await c.newPage();
    p.errors=[];p.on('pageerror',e=>p.errors.push(String(e)));p.on('dialog',d=>d.accept());p.setDefaultTimeout(5000);
    await p.route(/^https:/,r=>r.abort());await p.addInitScript(init,data);await p.goto(url);await p.waitForTimeout(1000);return p};
  const done=async p=>{assert.deepEqual(p.errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),0,'débordement horizontal');await p.context().close()};
  const raw=(p,id='default')=>p.evaluate(k=>localStorage.getItem(k),K.d(id));
  const prof=(p,id='default')=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),K.s(id));
  const saved=async(p,date=TODAY,id='default')=>JSON.parse(await raw(p,id)||'[]').find(d=>d.date===date);
  const tab=async(p,t)=>{await p.click((mobile?'[data-mobile-view=':'.tabBtn[data-tab=')+t+']');await p.waitForTimeout(350)};
  const step={sex:'profile',age:'profile',height:'profile',weight:'profile',profileSelect:'profile',watchBrand:'watch',watchDefault:'watch',errMode:'watch',errPct:'watch',dayKindSeg:'watch',compromiseSelect:'compromise',goalPct:'goals',dietMode:'goals'};
  const reach=async(p,id)=>{if(mobile&&!await p.locator('#'+id).isVisible()){await p.click('[data-mobile-setup='+step[id]+']');await p.waitForTimeout(300)}assert.ok(await p.locator('#'+id).isVisible(),id+' visible à '+width)};
  const fill=async(p,id,v)=>{await reach(p,id);await p.click('#'+id);await p.fill('#'+id,String(v));await p.press('#'+id,'Tab');await p.waitForTimeout(450)};
  const pick=async(p,id,v)=>{await reach(p,id);await p.selectOption('#'+id,v);await p.waitForTimeout(id==='profileSelect'?700:450)};
  const change=(p,id,v)=>['sex','watchBrand','errMode','compromiseSelect','dietMode','profileSelect'].includes(id)?pick(p,id,v):fill(p,id,v);
  const confirm=async(p,v)=>{await tab(p,'journalEntry');await p.fill('#todaySpendEdit',String(v));await p.press('#todaySpendEdit','Tab');await p.waitForTimeout(450)};
  const view=p=>p.evaluate(()=>{const g=i=>document.getElementById(i),v=window.dayBalance;return {tab:document.body.dataset.tab,date:v.date,montre:+g('montre').value,edit:+g('todaySpendEdit').value,def:+g('watchDefault').value,spend:v.montreAdjusted,target:v.targetKcal,
    labels:[...new Set([...document.querySelectorAll('[data-spend]')].map(x=>x.textContent))]}});
  // l'écran dit partout la même chose
  const says=async(p,rawSpend,spend,target,word,m)=>{const v=await view(p);assert.equal(v.montre,rawSpend,m+' : dépense du formulaire');assert.equal(v.edit,rawSpend,m+' : champ du Journal');close(v.spend,spend,m+' : dépense retenue');close(v.target,target,m+' : cible');
    assert.deepEqual(v.labels,[Math.round(spend)+' kcal · '+word],m+' : texte affiché');return v};
  const keeps=async(p,rawSpend,spend,target,m,flag=true)=>{const d=await saved(p);assert.equal(d.montreRaw,rawSpend,m+' : dépense enregistrée');close(d.montreAdjusted,spend,m);close(d.targetKcal,target,m+' : cible enregistrée');assert.equal(d.energyExplicit,flag,m+' : confirmation');return d};

  { // 1. Ouverture : Aujourd'hui, Journal et journée enregistrée d'accord ; aucun calcul avec la valeur par défaut ; rien d'écrit
   const p=await open(store(S,[day()])),r0=await raw(p),s0=JSON.stringify(await prof(p));
   let v=await says(p,3000,3000,2550,'confirmée','ouverture');assert.equal(v.tab,'today','destination inchangée');assert.equal(v.def,3500,'estimation par défaut du profil');
   assert.ok((await p.evaluate(()=>window.__calc)).every(x=>x[1]===3000),'aucun calcul à 3 500 au démarrage');
   if(process.env.QA_DIR)await p.screenshot({path:process.env.QA_DIR+'/2721-'+width+'-ouverture.png'});
   for(const t of ['settings','today','journalEntry','history','today']){await tab(p,t);await says(p,3000,3000,2550,'confirmée',t)}
   assert.equal(await raw(p),r0,'visite sans écriture');assert.equal(JSON.stringify(await prof(p)),s0);
   await p.reload();await p.waitForTimeout(1000);await says(p,3000,3000,2550,'confirmée','rechargement');assert.equal(await raw(p),r0);
   await done(p);
  }
  // 2. Un réglage changé, sans puis avec passage par le Journal : la dépense confirmée reste
  for(const [id,value,target] of [['weight',71,2550],['sex','F',2550],['age',31,2550],['height',176,2550],['goalPct',90,2700],['dietMode','maintain',3000],['compromiseSelect','simple_recomp',null]])for(const first of [false,true]){
   const p=await open(store(S,[day()]));if(first)await tab(p,'journalEntry');await tab(p,'settings');await change(p,id,value);
   const d=await saved(p),m=id+(first?' après le Journal':' sans le Journal');assert.ok(d.updatedAt>day().updatedAt,m+' : journée recalculée');
   await keeps(p,3000,3000,target??3000*d.goalPct/100,m);const s=await prof(p);assert.equal(s.montre,3500,m+' : estimation par défaut du profil');
   await says(p,3000,3000,d.targetKcal,'confirmée',m);await tab(p,'today');await says(p,3000,3000,d.targetKcal,'confirmée',m);await done(p);
  }
  // 3. Non confirmée, sans dépense, aucune journée, aucun réglage : valeur par défaut, rien d'enregistré, jamais « confirmée »
  for(const [m,days] of [['non confirmée',[day(3500,{energyExplicit:false})]],['repas sans dépense',[{date:TODAY,meals:[],sleep:{minutes:420},updatedAt:TODAY+'T06:00:00.000Z'}]],['aucune journée',undefined]]){
   const p=await open(store(S,days)),r0=await raw(p);await says(p,3500,3500,2975,'estimée',m);for(const t of ['journalEntry','history','settings','today'])await tab(p,t);
   await says(p,3500,3500,2975,'estimée',m+' après visite');assert.equal(await raw(p),r0,m+' : rien d\'enregistré');
   await tab(p,'settings');await fill(p,'weight',71);
   if(days)await keeps(p,3500,3500,2975,m+', poids changé',false);else assert.equal(await raw(p),null,'aucune journée créée par un réglage');
   await done(p);
  }
  { // 3 bis. Profil sans réglage enregistré mais avec une dépense confirmée
   const p=await open(store(null,[day()])),r0=await raw(p),v=await view(p);assert.equal(v.montre,3000);assert.equal(v.def,2600);assert.equal(v.tab,'settings','profil incomplet : Réglages');assert.equal(await raw(p),r0);await done(p);
  }
  { // 4. « Estimation par défaut » changée : journée confirmée intacte ; non confirmée, l'écran suit et reste « estimée »
   let p=await open(store(S,[day()]));const r0=await raw(p);await tab(p,'settings');await fill(p,'watchDefault',3200);
   assert.equal(await raw(p),r0,'journée confirmée identique');assert.equal((await prof(p)).montre,3200);await says(p,3000,3000,2550,'confirmée','défaut changé');
   await p.reload();await p.waitForTimeout(1000);const v=await says(p,3000,3000,2550,'confirmée','défaut changé, rechargé');assert.equal(v.def,3200);await done(p);
   p=await open(store(S));await tab(p,'settings');await fill(p,'watchDefault',3200);await says(p,3200,3200,2720,'estimée','défaut changé, aucune journée');assert.equal(await raw(p),null);await done(p);
  }
  { // 5. Deux profils, une dépense confirmée différente dans chacun, aller-retour par le menu
   const beta={...S,sex:'F',weight:60,montre:2400,goalPct:100,dietMode:'maintain'},bd=day(2100,{goal:100});
   const p=await open(store(S,[day()],{profiles:[{id:'beta',label:'Beta'}],keys:{[K.s('beta')]:JSON.stringify(beta),[K.d('beta')]:JSON.stringify([bd])}}));
   const r=[await raw(p),await raw(p,'beta')];
   for(const [id,a,t,def] of [['beta',2100,2100,2400],['default',3000,2550,3500],['beta',2100,2100,2400]]){
    await tab(p,'settings');await pick(p,'profileSelect',id);const v=await says(p,a,a,t,'confirmée','profil '+id);assert.equal(v.def,def);await tab(p,'today');await says(p,a,a,t,'confirmée','profil '+id);
    assert.deepEqual([await raw(p),await raw(p,'beta')],r,'changement de profil sans écriture');}
   await p.reload();await p.waitForTimeout(1000);await says(p,2100,2100,2100,'confirmée','rechargé sur beta');
   await tab(p,'settings');await fill(p,'weight',61);const d=await saved(p,TODAY,'beta');assert.equal(d.montreRaw,2100);assert.equal(d.energyExplicit,true);assert.equal(await raw(p),r[0],'profil default intact');await done(p);
  }
  for(const flag of [true,false]){ // 6. Journée passée ouverte depuis l'Historique, puis retour à aujourd'hui
   const Y=ago(1),past=day(2700,{date:Y,energyExplicit:flag,targetP:100,targetF:50,targetC:273.75,remaining:{k:2295,p:100,c:273.75,f:50}});
   const p=await open(store(S,[past,day()])),r0=await raw(p);
   await tab(p,'history');await p.click('.calDay[data-date="'+Y+'"]');await p.waitForTimeout(500);await p.click('#editArchive');await p.waitForTimeout(500);
   const v=await view(p);assert.equal(v.date,Y);assert.equal(v.montre,2700);assert.equal(v.edit,2700);close(v.target,2295);assert.equal(await raw(p),r0);
   await tab(p,'today');await says(p,3000,3000,2550,'confirmée','retour à aujourd\'hui');assert.equal(await raw(p),r0,'aller-retour sans écriture');
   await tab(p,'settings');await fill(p,'weight',71);assert.deepEqual(await saved(p,Y),past,'journée passée intacte');await keeps(p,3000,3000,2550,'après retour');await done(p);
  }
  { // 7. Sans montre : ouverture, trois boutons, sexe modifié (l'estimation suit), passage à une montre et retour
   const p=await open(store({...S,watchBrand:'none',errPct:0,montre:2260,dayKind:'move',lastDayKind:'move'},[day(3000,{watchBrand:'none',errPct:0})]));
   await says(p,3000,3000,2550,'confirmée','sans montre');const seen=new Set();await tab(p,'settings');await reach(p,'dayKindSeg');
   for(const kind of ['sit','sport','move']){await p.click('#dayKindSeg [data-day-kind='+kind+']');await p.waitForTimeout(400);seen.add((await view(p)).def);await says(p,3000,3000,2550,'confirmée','bouton '+kind);await keeps(p,3000,3000,2550,'bouton '+kind)}
   assert.equal(seen.size,3,'trois estimations différentes');
   const before=(await view(p)).def;await pick(p,'sex','F');assert.notEqual((await view(p)).def,before,'l\'estimation suit le profil');await keeps(p,3000,3000,2550,'sexe, sans montre');
   for(const brand of ['garmin','none','polar']){await pick(p,'watchBrand',brand);await says(p,3000,3000,2550,'confirmée','passage à '+brand);const d=await keeps(p,3000,3000,2550,'passage à '+brand);assert.equal(d.watchBrand,brand)}
   await p.reload();await p.waitForTimeout(1000);await says(p,3000,3000,2550,'confirmée','rechargé');await done(p);
  }
  // 8. Trois modes de marge : choisis dans l'app, rechargés, puis un réglage changé
  for(const [mode,factor,shown] of [['none',1,'0'],['conservative',0.8,'20'],['optimistic',1.2,'20']]){
   const p=await open(store({...S,errMode:mode==='none'?'conservative':'none'},[day()]));await tab(p,'settings');await pick(p,'errMode',mode);
   const spend=3000*factor;await keeps(p,3000,spend,spend*.85,'marge '+mode);await p.reload();await p.waitForTimeout(1000);await says(p,3000,spend,spend*.85,'confirmée','marge '+mode+' rechargée');
   assert.equal(await p.inputValue('#errPct'),shown,'pourcentage affiché');assert.equal((await prof(p)).errPct,20,'pourcentage gardé');
   await tab(p,'settings');await fill(p,'weight',71);await keeps(p,3000,spend,spend*.85,'marge '+mode+', poids changé');await tab(p,'journalEntry');await says(p,3000,spend,spend*.85,'confirmée','Journal, marge '+mode);await done(p);
  }
  { // 9. Import d'un fichier et retour de synchronisation (faux client), réglages et journée plus récents
   const at=new Date(Date.now()+60000).toISOString(),snap={schemaVersion:1,profileId:'default',settings:{...S,montre:3300,updatedAt:at},days:[day(2800,{updatedAt:at})]};
   for(const how of ['import','btnCloudPull','btnCloudSync']){
    const p=await open(store(S,[day()]));await p.evaluate(()=>{window.__calc.length=0});
    if(how==='import')await p.setInputFiles('#daysJsonFile',{name:'sauvegarde.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(snap))});
    else await p.evaluate(([s,id])=>{window.__cloudPayload=s;document.getElementById(id).click()},[snap,how]);
    await p.waitForTimeout(700);let v=await says(p,2800,2800,2380,'confirmée',how);assert.equal(v.def,3300);
    assert.ok((await p.evaluate(()=>window.__calc)).every(x=>x[1]===2800),how+' : aucun calcul à 3 300');
    await tab(p,'settings');await fill(p,'weight',71);await keeps(p,2800,2800,2380,how+', poids changé');await done(p);
   }
  }
  // 10. Charge D 6/7 et 7/7 : identique avant et après un réglage changé, aucune estimation comptée
  for(const n of [6,7]){
   const p=await open(store(S,Array.from({length:7},(_,i)=>day(3000+i*10,{date:ago(i),energyExplicit:i<n}))));
   const load=()=>p.evaluate(()=>window.__TrainingLoadMatrix.sync().energyLoad),a=await load();assert.equal(a.validDays,n);assert.equal(a.complete,n===7);
   await tab(p,'today');assert.deepEqual(await load(),a);await tab(p,'settings');await fill(p,'age',30);assert.deepEqual(await load(),a,'charge D '+n+'/7');
   const w=(await saved(p)).montreAdjusted;assert.equal(w,3000);await done(p);
  }
  { // 11. Confirmation réelle, rechargement, nouvelle confirmation
   const p=await open(store(S));await confirm(p,3000);await keeps(p,3000,3000,2550,'confirmée au clavier');await p.reload();await p.waitForTimeout(1000);await says(p,3000,3000,2550,'confirmée','rechargé');
   await confirm(p,3100);await keeps(p,3100,3100,2635,'corrigée');await p.reload();await p.waitForTimeout(1000);await says(p,3100,3100,2635,'confirmée','corrigée puis rechargée');await done(p);
  }
 }
 console.log('verification-2721 : réussie (390, 820 et 1440 px)');
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
