// Exécuter avec Node et Playwright. v27.0.18 (P0-3) : un journal illisible n'est plus écrasé.
// Trois états de lecture : rien d'enregistré, liste lisible, contenu illisible. Dans le troisième : aucune écriture
// dans la clé des journées, aucun transfert cloud, contenu brut intact et téléchargeable, un seul message.
// Servi en http (le cloud est désactivé en file://) ; Supabase est remplacé par un faux client qui note chaque appel.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),http=require('node:http'),fs=require('node:fs');
const appRoot=path.resolve(__dirname,'..');
const settings={sex:'M',age:48,height:182,weight:86,watchBrand:'custom',montre:2600,errPct:0,errMode:'subtract',dietMode:'cut_standard',goalPct:85,protPerKg:2,fatPerKg:0.9,fatFloorGPerKg:0.9,
  carbGoal:'dry_sport',carbCapGPerKg:4,ratioCP:2.2,lowCarbEnabled:false,useMode:'expert',compromiseId:'cut_sport',diabEnabled:true,updatedAt:'2026-12-01T08:00:00.000Z'};
const KEY='secheapp.default.days.v6',BETA='secheapp.beta.days.v6';
const hist=[];for(let i=1;i<=30;i++){const date='2026-11-'+String(i).padStart(2,'0');
  hist.push({date,updatedAt:date+'T20:00:00.000Z',meals:[{id:'m'+i,name:'Dîner — pâtes',k:600,p:40,c:60,f:20,createdAt:date+'T19:00:00.000Z'}],removedMealIds:[],montreRaw:3000,montreAdjusted:3000,energyExplicit:true})}
const FULL=JSON.stringify(hist),BROKEN=FULL.slice(0,Math.floor(FULL.length*0.8));
assert.throws(()=>JSON.parse(BROKEN));
const store=(days,extra)=>Object.assign({termsAccepted_v1:'1','secheapp.profiles.v1':JSON.stringify([{id:'default',label:'default'}]),'secheapp.activeProfile.v1':'default',
  'secheapp.default.settings.v2':JSON.stringify(settings)},days===undefined?{}:{[KEY]:days},extra||{});
function init(d){
  window.__cloudCalls=[];
  const query=()=>{const o={select(){return o},eq(){return o},maybeSingle(){window.__cloudCalls.push({op:'select'});return Promise.resolve({data:null,error:null})},
    upsert(row){window.__cloudCalls.push({op:'upsert',days:row&&row.payload&&row.payload.days?row.payload.days.length:null});return Promise.resolve({error:null})}};return o};
  window.supabase={createClient:()=>({auth:{getUser(){window.__cloudCalls.push({op:'getUser'});return Promise.resolve({data:{user:{id:'u1',email:'essai@example.test'}},error:null})},
    onAuthStateChange(){},verifyOtp(){return Promise.resolve({})},signInWithOtp(){return Promise.resolve({})},signOut(){return Promise.resolve({})}},from(t){window.__cloudCalls.push({op:'from',table:t});return query()}})};
  if(localStorage.length)return; Object.entries(d).forEach(([k,v])=>localStorage.setItem(k,v));
}
const mime=p=>({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png'})[path.extname(p).toLowerCase()]||'application/octet-stream';
const serve=()=>new Promise((res,rej)=>{const s=http.createServer((q,r)=>{const rel=decodeURIComponent((q.url||'/').split('?')[0]).replace(/^\/+/,'')||'index.html';const f=path.resolve(appRoot,rel);
  if(!f.startsWith(appRoot+path.sep)){r.writeHead(403).end();return}fs.readFile(f,(e,d)=>{if(e){r.writeHead(404).end();return}r.writeHead(200,{'Content-Type':mime(f),'Cache-Control':'no-store'});r.end(d)})});
  s.once('error',rej);s.listen(0,'127.0.0.1',()=>res(s))});
(async()=>{
 const server=await serve(),origin='http://127.0.0.1:'+server.address().port+'/index.html';
 const b=await chromium.launch();
 try{
 for(const width of [390,1440]){
  const pages=[];
  const open=async data=>{const c=await b.newContext({timezoneId:'Europe/Brussels',locale:'fr-BE',viewport:{width,height:900},isMobile:width<600,hasTouch:width<600,acceptDownloads:true});const p=await c.newPage();
    p.errors=[];p.dialogs=[];p.remote=[];p.on('pageerror',e=>p.errors.push(String(e)));p.on('dialog',d=>{p.dialogs.push(d.message());d.accept()});p.setDefaultTimeout(5000);
    await p.route(/^https:/,r=>{p.remote.push(r.request().url());r.abort()});await p.addInitScript(init,data);await p.goto(origin);await p.waitForTimeout(1200);pages.push(p);return p};
  const raw=(p,k)=>p.evaluate(k=>localStorage.getItem(k),k||KEY);
  const run=async(p,fn,arg)=>{const r=await p.evaluate(fn,arg);await p.waitForTimeout(350);return r};
  const meal=(p,name,k)=>run(p,([n,k])=>{mealName.value=n;mealK.value=k;addMealFromInputs()},[name,k]);
  const setDate=(p,d)=>run(p,d=>{dayDate.value=d;dayDate.dispatchEvent(new Event('change',{bubbles:true}))},d);
  const notice=p=>p.evaluate(()=>{const e=document.getElementById('daysUnreadableNotice'),vis=x=>!!x&&!x.hidden&&x.getClientRects().length>0&&getComputedStyle(x).visibility!=='hidden';
    const a=document.querySelector('.appbar').getBoundingClientRect();
    let first=null;for(const x of document.querySelectorAll('.container *')){const s=getComputedStyle(x);if(s.position==='fixed'||s.visibility==='hidden')continue;const r=x.getBoundingClientRect();
      if(r.width>50&&r.height>10&&x.children.length===0&&x.textContent.trim()){first=r.top;break}}
    return {shown:vis(e),text:e.querySelector('p').textContent,button:vis(document.getElementById('btnDownloadRawDays')),alerts:[...document.querySelectorAll('[role="alert"]')].filter(vis).length,
      appbarBottom:a.bottom,first,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
      btnH:document.getElementById('btnDownloadRawDays').getBoundingClientRect().height}});
  const cloud=async p=>{await p.evaluate(()=>{window.__cloudCalls.length=0});for(const id of ['btnCloudPull','btnCloudPush','btnCloudSync']){await p.evaluate(i=>document.getElementById(i).click(),id);await p.waitForTimeout(250)}
    return p.evaluate(()=>window.__cloudCalls.slice())};
  const dayKeys=p=>p.evaluate(()=>Object.keys(localStorage).filter(k=>/days/i.test(k)).sort());
  const today=await (await open(store('[]'))).evaluate(()=>DayDomain.today());
  const healthyBar=await pages[0].evaluate(()=>document.querySelector('.appbar').getBoundingClientRect().height);

  { // 1. Contenu tronqué : rien n'est écrit, rien n'est envoyé, un seul message, contenu brut téléchargeable.
   const p=await open(store(BROKEN));
   assert.equal(await raw(p),BROKEN,'chargement sans écriture');
   let n=await notice(p);assert.equal(n.shown,true,'message affiché');assert.equal(n.button,true);assert.equal(n.alerts,1,'un seul message');
   assert.equal(n.text,'Le journal de ce profil est illisible. Rien n’est enregistré ni envoyé.');
   assert.ok(n.first>=n.appbarBottom,'le message ne recouvre pas le contenu ('+n.first+' / '+n.appbarBottom+')');assert.equal(n.overflow,0,'pas de débordement');assert.ok(n.btnH>=44,'cible tactile');
   const settingsBefore=await raw(p,'secheapp.default.settings.v2');
   await meal(p,'Midi',450);assert.equal(await raw(p),BROKEN,'ajout de repas');
   await run(p,()=>{todaySpendEdit.value=3100;todaySpendEdit.dispatchEvent(new Event('change',{bubbles:true}))});assert.equal(await raw(p),BROKEN,'confirmation de dépense');
   await run(p,d=>{sportMin.value=40;sportKcal.value=400;sportType.value='Course';addSportSessionFromInputs(d)},today);assert.equal(await raw(p),BROKEN,'séance');
   await run(p,d=>{sleepHh.value=7;sleepMm.value=0;saveSleepForDay(d)},today);assert.equal(await raw(p),BROKEN,'sommeil');
   await run(p,d=>{morningWeight.value=80.4;saveBodyCompForDay(d)},today);assert.equal(await raw(p),BROKEN,'poids');
   await setDate(p,'2026-11-03');assert.equal(await raw(p),BROKEN,'changement de date');
   await meal(p,'Soir',300);assert.equal(await raw(p),BROKEN,'repas sur une journée passée');
   await setDate(p,today);assert.equal(await raw(p),BROKEN,'retour à aujourd’hui');
   await run(p,()=>{deleteDay('2026-11-01');deleteAllDays()});assert.equal(await raw(p),BROKEN,'suppressions');
   assert.equal(await run(p,t=>importDaysFromText(t),JSON.stringify({days:[{date:'2026-10-01',meals:[]}]})),false,'import refusé');assert.equal(await raw(p),BROKEN,'import');
   assert.equal(await run(p,s=>writeSnapshotToLocal({profileId:'default',settings:{...s,age:99},days:[]}),settings),false);assert.equal(await raw(p),BROKEN);
   assert.equal(await raw(p,'secheapp.default.settings.v2'),settingsBefore,'réglages non remplacés par un transfert bloqué');
   assert.deepEqual(await p.evaluate(()=>[saveDays([]),daysWriteBlocked(),readDaysState().status,loadDays().length,buildLocalSnapshot('default').days.length]),[false,true,'unreadable',0,0]);
   // aucun envoi cloud : les trois boutons, client connecté simulé
   assert.deepEqual(await cloud(p),[],'aucun appel au client cloud');assert.deepEqual(p.remote.filter(u=>!/cdn\.jsdelivr\.net/.test(u)),[],'aucune requête distante');assert.equal(await raw(p),BROKEN,'cloud');
   // téléchargement du contenu brut, par un vrai clic
   const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#btnDownloadRawDays')]);
   assert.match(dl.suggestedFilename(),/^suivicalorieapp-default-journal-brut-\d{4}-\d{2}-\d{2}\.txt$/);
   assert.ok(fs.readFileSync(await dl.path()).equals(Buffer.from(BROKEN,'utf8')),'fichier téléchargé identique octet pour octet');assert.equal(await raw(p),BROKEN,'téléchargement');
   assert.deepEqual(await dayKeys(p),[KEY],'pas de double stockage');
   n=await notice(p);assert.equal(n.shown,true);assert.equal(n.alerts,1);assert.deepEqual(p.dialogs,[],'aucune boîte de dialogue');
   if(process.env.QA_DIR)await p.screenshot({path:process.env.QA_DIR+'/2718-'+width+'-illisible.png'});
   await p.reload();await p.waitForTimeout(1200);assert.equal(await raw(p),BROKEN,'après rechargement');assert.equal((await notice(p)).shown,true);
   // sortie volontaire : « Tout effacer (profil) », confirmé, retire la clé ; l'app réenregistre ensuite normalement
   await run(p,()=>clearDays());assert.equal(p.dialogs.length,1);assert.match(p.dialogs[0],/Effacer toutes les journées/);assert.equal(await raw(p),null);
   n=await notice(p);assert.equal(n.shown,false,'message retiré');assert.equal(await p.evaluate(()=>document.querySelector('.appbar').getBoundingClientRect().height),healthyBar,'barre revenue à sa hauteur');
   await meal(p,'Midi',450);const d=JSON.parse(await raw(p));assert.equal(d.length,1);assert.equal(d[0].date,today);assert.equal(d[0].meals[0].k,450);
   assert.deepEqual(p.errors,[]);
  }

  { // 2. Autres contenus qui ne sont pas une liste : même traitement.
   for(const bad of ['{"days":[]}','null','"abc"','[{"date":','42']){
    const p=await open(store(bad));assert.equal((await notice(p)).shown,true,bad);await meal(p,'Midi',450);
    await run(p,()=>{todaySpendEdit.value=3100;todaySpendEdit.dispatchEvent(new Event('change',{bubbles:true}))});
    assert.equal(await raw(p),bad,bad);assert.deepEqual(await cloud(p),[]);assert.deepEqual(p.errors,[],bad);assert.deepEqual(p.dialogs,[]);await p.context().close();}
  }

  { // 3. Journal absent (premier lancement) et clé vide : inchangé, la première journée s'enregistre, aucun message.
   for(const [label,data] of [['appareil vide',{}],['profil réglé sans journal',store(undefined)],['clé vide',store('')]]){
    const p=await open(data);assert.equal((await notice(p)).shown,false,label);assert.equal(await p.evaluate(()=>readDaysState().status),'empty',label);
    const before=await raw(p);assert.ok(before===null||before==='',label+' : rien écrit au chargement');
    await meal(p,'Midi',450);const d=JSON.parse(await raw(p));assert.equal(d.length,1,label);assert.equal(d[0].date,today);assert.equal(d[0].meals.length,1);
    assert.equal((await notice(p)).shown,false);assert.equal((await notice(p)).alerts,0);assert.deepEqual(p.dialogs,[],label);assert.deepEqual(p.errors,[],label);await p.context().close();}
  }

  { // 4. Journal sain : aucun changement, aucun message ; le cloud passe (témoin du faux client).
   const p=await open(store(FULL));assert.equal(await raw(p),FULL);let n=await notice(p);assert.equal(n.shown,false);assert.equal(n.alerts,0);assert.equal(n.overflow,0);
   assert.equal(await p.evaluate(()=>document.querySelector('.appbar').getBoundingClientRect().height),healthyBar);
   assert.deepEqual(await p.evaluate(()=>[readDaysState().status,daysWriteBlocked(),loadDays().length,buildLocalSnapshot('default').days.length]),['ok',false,30,30]);
   await setDate(p,'2026-11-03');await setDate(p,today);assert.equal(await raw(p),FULL,'changement de date sans écriture');
   await meal(p,'Midi',450);const d=JSON.parse(await raw(p));assert.equal(d.length,31);assert.deepEqual(d.slice(0,30),hist,'les 30 journées précédentes sont intactes');assert.equal(d[30].date,today);
   await run(p,()=>{todaySpendEdit.value=3100;todaySpendEdit.dispatchEvent(new Event('change',{bubbles:true}))});
   await run(p,d=>{sportMin.value=40;sportKcal.value=400;sportType.value='Course';addSportSessionFromInputs(d)},today);
   const t=JSON.parse(await raw(p)).find(x=>x.date===today);assert.equal(t.energyExplicit,true);assert.equal(t.montreRaw,3100);assert.equal(t.sportSessions.length,1);
   const calls=await cloud(p);assert.ok(calls.filter(c=>c.op==='getUser').length>=3,'les trois actions atteignent le client');
   assert.deepEqual(calls.filter(c=>c.op==='upsert').map(c=>c.days),[31,31],'sauvegarde et synchronisation envoient les 31 journées');
   assert.equal(JSON.parse(await raw(p)).length,31);assert.equal((await notice(p)).shown,false);assert.deepEqual(p.dialogs,[]);assert.deepEqual(p.errors,[]);
  }

  { // 5. Deux profils : « default » illisible, « beta » sain ; aller, saisie, retour.
   const betaDays=JSON.stringify(hist.slice(0,2));
   const p=await open(store(BROKEN,{'secheapp.profiles.v1':JSON.stringify([{id:'default',label:'default'},{id:'beta',label:'beta'}]),'secheapp.beta.settings.v2':JSON.stringify({...settings,age:35}),[BETA]:betaDays}));
   const activate=id=>run(p,i=>{profileSelect.value=i;profileSelect.dispatchEvent(new Event('change',{bubbles:true}))},id).then(()=>p.waitForTimeout(500));
   assert.equal((await notice(p)).shown,true);
   await activate('beta');assert.equal(await p.evaluate(()=>getActiveProfile()),'beta');let n=await notice(p);assert.equal(n.shown,false,'profil sain : pas de message');assert.ok(n.first>=n.appbarBottom);
   assert.equal(await raw(p),BROKEN);assert.equal(await raw(p,BETA),betaDays,'changement de profil sans écriture');
   await meal(p,'Midi',450);const beta=await raw(p,BETA);assert.equal(JSON.parse(beta).length,3,'le profil sain enregistre');assert.equal(await raw(p),BROKEN);
   const sent=await cloud(p);assert.deepEqual(sent.filter(c=>c.op==='upsert').map(c=>c.days),[3,3],'le profil sain n’est pas bloqué');
   const betaAfter=await raw(p,BETA);
   await activate('default');assert.equal(await p.evaluate(()=>getActiveProfile()),'default');n=await notice(p);assert.equal(n.shown,true,'retour : message de nouveau affiché');assert.equal(n.alerts,1);assert.ok(n.first>=n.appbarBottom);
   await meal(p,'Soir',300);assert.equal(await raw(p),BROKEN,'retour au profil illisible');assert.equal(await raw(p,BETA),betaAfter);assert.deepEqual(await cloud(p),[]);
   assert.deepEqual(await dayKeys(p),[BETA,KEY].sort());assert.deepEqual(p.dialogs,[]);assert.deepEqual(p.errors,[]);
  }
  for(const p of pages)await p.context().close().catch(()=>{});
  console.log('✔ '+width+' px : contenu tronqué (repas, dépense, séance, sommeil, poids, date, suppressions, import, cloud, téléchargement), autres contenus illisibles, journal absent, journal sain, deux profils');
 }
 console.log('verification-2718 : OK');
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
