// Exécuter avec Node et Playwright. v27.0.20 : P1-1, une journée autre qu'aujourd'hui garde ses cibles enregistrées.
// Seule la correction de sa dépense les recalcule. Aujourd'hui : comportement inchangé.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),http=require('node:http'),fs=require('node:fs');
const appRoot=path.resolve(__dirname,'..');
const mime=p=>({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png'})[path.extname(p).toLowerCase()]||'application/octet-stream';
const serve=()=>new Promise((res,rej)=>{const s=http.createServer((q,r)=>{const rel=decodeURIComponent((q.url||'/').split('?')[0]).replace(/^\/+/,'')||'index.html';const f=path.resolve(appRoot,rel);
  if(!f.startsWith(appRoot+path.sep)){r.writeHead(403).end();return}fs.readFile(f,(e,d)=>{if(e){r.writeHead(404).end();return}r.writeHead(200,{'Content-Type':mime(f),'Cache-Control':'no-store'});r.end(d)})});
  s.once('error',rej);s.listen(0,'127.0.0.1',()=>res(s))});
// Profil du moment : 70 kg. Les journées passées ont été enregistrées à 50 kg (exemple de l'audit).
const base={sex:'M',age:30,height:175,weight:70,watchBrand:'polar',montre:2200,errPct:20,errMode:'none',dietMode:'cut_standard',goalPct:85,protPerKg:2,fatPerKg:1,fatFloorGPerKg:1,
  carbGoal:'none',carbCapGPerKg:0,ratioCP:0,lowCarbEnabled:false,lowCarbLevel:'moderate',useMode:'expert',compromiseId:'',diabEnabled:false,updatedAt:'2026-12-01T08:00:00.000Z'};
const noWatch={...base,watchBrand:'none',errPct:0,errMode:'none',dayKind:'move',lastDayKind:'move'};
const K={profiles:'secheapp.profiles.v1',active:'secheapp.activeProfile.v1',settings:'secheapp.default.settings.v2',days:'secheapp.default.days.v6'};
const store=(settings,days)=>({termsAccepted_v1:'1',[K.profiles]:JSON.stringify([{id:'default',label:'default'}]),[K.active]:'default',[K.settings]:JSON.stringify(settings),...(days?{[K.days]:JSON.stringify(days)}:{})});
function seed(d){ if(localStorage.length)return; Object.entries(d).forEach(([k,v])=>localStorage.setItem(k,v)); }
const TODAY=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Brussels'}).format(new Date());
const ago=n=>new Date(Date.parse(TODAY+'T00:00:00Z')-n*86400000).toISOString().slice(0,10);
const COMPUTED=['watchBrand','montreRaw','montreAdjusted','energyExplicit','errPct','errMode','dietMode','goalPct','protPerKg','fatPerKgEff','targetKcal','targetP','targetC','targetF','targetCraw','carbGoal','carbCapGPerKg','ratioCP','bmr'];
const pick=d=>Object.fromEntries(COMPUTED.filter(k=>k in d).map(k=>[k,d[k]]));
const origin=(date,extra)=>({date,meals:[{id:'m1',name:'Midi',k:600,p:40,c:70,f:15,createdAt:date+'T12:00:00.000Z'}],removedMealIds:[],updatedAt:date+'T12:00:00.000Z',eaten:{k:600,p:40,c:70,f:15},remaining:{k:1270,p:60,c:185,f:35},
  watchBrand:'polar',montreRaw:2200,montreAdjusted:2200,energyExplicit:false,errPct:20,errMode:'none',dietMode:'cut_standard',goalPct:85,protPerKg:2,fatPerKgEff:1,
  targetKcal:1870,targetP:100,targetC:255,targetF:50,targetCraw:255,carbGoal:'none',carbCapGPerKg:0,ratioCP:0,morningWeight:null,fatPct:null,musclePct:null,boneKg:null,bmr:1448.75,...(extra||{})});
const close=(a,b,m)=>assert.ok(Math.abs(a-b)<1e-6,(m||'')+' : '+a+' ≠ '+b);
(async()=>{
 const server=await serve(),url='http://127.0.0.1:'+server.address().port+'/index.html';
 const b=await chromium.launch();
 try{
 for(const width of [390,1440]){
  const open=async data=>{const c=await b.newContext({timezoneId:'Europe/Brussels',locale:'fr-BE',viewport:{width,height:900},isMobile:width<600,hasTouch:width<600});const p=await c.newPage();
    p.errors=[];p.on('pageerror',e=>p.errors.push(String(e)));p.on('dialog',d=>d.accept());p.setDefaultTimeout(5000);
    await p.route(/^https:/,r=>r.abort());await p.addInitScript(seed,data);await p.goto(url);await p.waitForTimeout(1200);
    assert.equal(await p.evaluate(()=>DayDomain.today()),TODAY);return p};
  const done=async p=>{assert.deepEqual(p.errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),0,'débordement horizontal');await p.context().close()};
  const set=async(p,id,v)=>{await p.evaluate(([id,v])=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))},[id,v]);await p.waitForTimeout(450)};
  const go=async(p,date)=>{await set(p,'dayDate',date);assert.equal(await p.evaluate(()=>getSelectedDate()),date)};
  const raw=p=>p.evaluate(k=>localStorage.getItem(k),K.days);
  const settings=p=>p.evaluate(k=>localStorage.getItem(k),K.settings);
  const day=(p,date)=>p.evaluate(([k,d])=>(JSON.parse(localStorage.getItem(k)||'[]')).find(x=>x.date===d)||null,[K.days,date]);
  const bal=p=>p.evaluate(()=>window.dayBalance);
  const meal=async(p,m)=>{await p.evaluate(m=>{const g=id=>document.getElementById(id);g('mealName').value=m.name;g('mealK').value=m.k;g('mealP').value=m.p;g('mealC').value=m.c;g('mealF').value=m.f;g('btnAddMeal').click()},m);await p.waitForTimeout(450)};
  const edit=async(p,field,v)=>{await p.evaluate(([f,v])=>{const i=document.querySelector("[data-mealid] input[data-field='"+f+"']");i.value=v;i.dispatchEvent(new Event('change',{bubbles:true}))},[field,v]);await p.waitForTimeout(450)};
  const click=async(p,id)=>{await p.evaluate(id=>document.getElementById(id).click(),id);await p.waitForTimeout(450)};
  const del=async p=>{await p.evaluate(()=>document.querySelector("button[data-action='del']").click());await p.waitForTimeout(450)};
  const spend=async(p,v)=>{await p.evaluate(v=>{const e=document.getElementById('todaySpendEdit');e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))},v);await p.waitForTimeout(450)};
  // total calorique et total des macros cohérents : consommé = somme des repas, reste = cible enregistrée − consommé
  const coherent=d=>{const sum={k:0,p:0,c:0,f:0};for(const m of d.meals)for(const k in sum)sum[k]+=m[k];assert.deepEqual(d.eaten,sum,'consommé = somme des repas');
    for(const [k,t] of Object.entries({k:'targetKcal',p:'targetP',c:'targetC',f:'targetF'})){if(typeof d[t]==='number')close(d.remaining[k],d[t]-sum[k],'reste '+k);else assert.ok(!(k in (d.remaining||{})),'pas de reste '+k+' sans cible')}};
  const SOIR={name:'Soir',k:500,p:30,c:60,f:12};
  const PAST=ago(9);

  for(const [label,profile,brand] of [['avec montre',base,'polar'],['sans montre',noWatch,'none']]){
   // 1. Exemple de l'audit : journée notée à 50 kg, profil à 70 kg
   const o=origin(PAST,{watchBrand:brand,errPct:brand==='none'?0:20});
   let p=await open(store(profile,[o]));
   const s0=await settings(p);
   await go(p,PAST);assert.equal(await raw(p),JSON.stringify([o]),label+' : ouvrir la journée n\'écrit rien');
   let v=await bal(p);assert.equal(v.date,PAST);close(v.targetKcal,1870);close(v.remP,60,'écran : reste P d\'après la cible gardée');close(v.remC,185);close(v.remF,35);
   await meal(p,SOIR);let d=await day(p,PAST);
   assert.deepEqual(pick(d),pick(o),label+' : repas ajouté, cibles et paramètres gardés');assert.equal(d.meals.length,2);assert.deepEqual(d.remaining,{k:770,p:30,c:125,f:23});coherent(d);
   v=await bal(p);close(v.remP,30,'écran après repas');close(v.remC,125);close(v.remF,23);close(v.remK,770);
   await edit(p,'k',650);d=await day(p,PAST);assert.deepEqual(pick(d),pick(o),'repas corrigé');assert.equal(d.eaten.k,1150);coherent(d);
   await del(p);d=await day(p,PAST);assert.deepEqual(pick(d),pick(o),'repas supprimé');assert.equal(d.meals.length,1);coherent(d);
   await set(p,'morningWeight','69.5');d=await day(p,PAST);assert.deepEqual(pick(d),pick(o),'poids du matin');assert.equal(d.morningWeight,69.5);coherent(d);
   await click(p,'btnClearMeals');d=await day(p,PAST);assert.deepEqual(pick(d),pick(o),'repas vidés');assert.deepEqual(d.meals,[]);assert.deepEqual(d.remaining,{k:1870,p:100,c:255,f:50});coherent(d);
   assert.equal(await settings(p),s0,label+' : réglages du profil non réécrits par ces saisies');
   // retour à aujourd'hui : rien d'écrit, la journée passée ne bouge plus
   const r1=await raw(p);await go(p,TODAY);assert.equal(await raw(p),r1,'retour à aujourd\'hui sans écriture');
   await done(p);

   // 2. Aujourd'hui : comportement inchangé (cibles écrites avec les réglages du moment, réécrites quand ils changent)
   p=await open(store(profile,[o]));
   const m0=+(await p.evaluate(()=>document.getElementById('montre').value));
   await meal(p,SOIR);d=await day(p,TODAY);
   close(d.targetP,140,label+' aujourd\'hui P');close(d.targetF,70);close(d.montreRaw,m0);close(d.targetKcal,d.montreAdjusted*0.85);close(d.targetC,(d.targetKcal-140*4-70*9)/4);
   assert.equal(d.watchBrand,brand);assert.ok(d.bmr>0);coherent(d);
   await meal(p,{name:'Collation',k:200,p:10,c:20,f:8});d=await day(p,TODAY);assert.equal(d.meals.length,2);close(d.targetP,140);coherent(d);
   assert.deepEqual(await day(p,PAST),o,'la journée passée n\'a pas bougé');
   await done(p);
  }

  // 3. Low-carb allumé depuis : les glucides et lipides de la journée passée ne suivent pas
  let o=origin(PAST),p=await open(store({...base,weight:50,lowCarbEnabled:true},[o]));
  await go(p,PAST);await meal(p,SOIR);let d=await day(p,PAST);assert.deepEqual(pick(d),pick(o),'low-carb du profil : cibles gardées');coherent(d);
  await done(p);

  // 4. Dépense d'une journée passée corrigée : seul geste qui recalcule ses cibles
  p=await open(store(base,[o]));await go(p,PAST);await spend(p,2400);d=await day(p,PAST);
  assert.equal(d.montreRaw,2400);assert.equal(d.energyExplicit,true);close(d.montreAdjusted,2400);close(d.targetKcal,2040);close(d.targetP,140);close(d.targetF,70);close(d.targetC,212.5);close(d.bmr,1648.75);coherent(d);
  let after=pick(d);await meal(p,SOIR);d=await day(p,PAST);assert.deepEqual(pick(d),after,'repas après la correction de dépense : nouvelles cibles gardées');coherent(d);
  let v=await bal(p);close(v.targetKcal,2040);close(v.remP,140-70);
  await done(p);

  // 5. Journée récente complète (hier) et anciens formats, sans rien inventer
  const HIER=ago(1),A=ago(400),B=ago(401),C=ago(402);
  const olds=[origin(HIER,{energyExplicit:true}),
    {date:A,eaten:{k:1800,p:120,c:200,f:60}},                                   // total sans liste de repas, sans cibles
    {date:B,sport:{minutes:50,kcal:0}},                                         // agrégat de sport seul
    {date:C,meals:[{id:'x1',name:'Midi',k:700,p:35,c:80,f:20,createdAt:C+'T12:00:00.000Z'}],eaten:{k:700,p:35,c:80,f:20},montreRaw:2500,montreAdjusted:2500,goalPct:90,targetKcal:2250}]; // cible kcal seule
  p=await open(store(base,olds));const r0=await raw(p);
  for(const date of [HIER,A,B,C,TODAY]){await go(p,date);assert.equal(await raw(p),r0,'changement de date sans écriture ('+date+')')}
  await go(p,HIER);await meal(p,SOIR);d=await day(p,HIER);assert.deepEqual(pick(d),pick(olds[0]),'hier : cibles gardées');assert.equal(d.energyExplicit,true);coherent(d);
  for(const [date,src] of [[A,olds[1]],[B,olds[2]],[C,olds[3]]]){
    await go(p,date);v=await bal(p);assert.ok(v.targetKcal>0,'écran : calcul du moment');
    await meal(p,SOIR);d=await day(p,date);
    assert.deepEqual(pick(d),pick(src),'ancien format '+date+' : aucun paramètre ajouté ni modifié');
    for(const k of ['targetP','targetC','targetF','bmr'])assert.ok(!(k in d),k+' non inventé');
    coherent(d);
    if(src.sport)assert.deepEqual(d.sport,src.sport);
  }
  d=await day(p,C);assert.equal(d.targetKcal,2250);close(d.remaining.k,2250-1200);assert.deepEqual(Object.keys(d.remaining),['k']);
  await done(p);

  // 6. Journée passée jamais notée : le repas s'enregistre sans cibles ; la dépense confirmée les écrit
  p=await open(store(base));await go(p,PAST);assert.equal(await raw(p),null,'aucune journée créée par le changement de date');
  await meal(p,SOIR);d=await day(p,PAST);assert.equal(d.meals.length,1);assert.deepEqual(pick(d),{});coherent(d);
  await spend(p,2400);d=await day(p,PAST);close(d.targetKcal,2040);close(d.targetP,140);assert.equal(d.energyExplicit,true);coherent(d);
  assert.equal(await day(p,TODAY),null,'aucune journée créée pour aujourd\'hui');
  await done(p);

  // 7. Réglage modifié pendant la consultation d'une journée passée (déclenché par script) : la journée ne bouge plus
  p=await open(store(base,[o]));await go(p,PAST);await set(p,'protPerKg','2.2');assert.deepEqual(await day(p,PAST),o);
  await done(p);

  // 8. Charge D et tendance sur sept jours : dépense inchangée par la correction d'un repas
  const week=[1,2,3,4,5,6,7].map(n=>origin(ago(n),{energyExplicit:true,montreRaw:2200+n*10,montreAdjusted:2200+n*10,morningWeight:50+n/10}));
  p=await open(store(base,week));
  const load=()=>p.evaluate(([end,k])=>({d:window.__TrainingLoadMatrix.getWeeklyEnergyLoad(end),t:DayDomain.trend(end,JSON.parse(localStorage.getItem(k)))}),[ago(1),K.days]);
  await go(p,ago(1));const before=await load();assert.equal(before.d.validDays,7);assert.equal(before.d.complete,true);
  await go(p,ago(3));await meal(p,SOIR);await edit(p,'k',650);
  await go(p,ago(1));const then=await load();
  assert.deepEqual(then.d,before.d,'charge D identique');
  for(const k of ['spendAvg','avg7','realWkKg','wkVar'])assert.equal(then.t[k],before.t[k],'tendance '+k);
  assert.deepEqual({...then.t.quality},{...before.t.quality});
  close(then.t.eatAvg,before.t.eatAvg+550/7,'consommé moyen : seul le repas ajouté');close(then.t.defAvg,before.t.defAvg-550/7);
  for(const w of week){const now=await day(p,w.date);assert.deepEqual(pick(now),pick(w))}
  await done(p);
 }
 console.log('verification-2720 : réussie (390 et 1440 px)');
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
