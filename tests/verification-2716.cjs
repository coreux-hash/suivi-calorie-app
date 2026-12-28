// Exécuter avec Node et Playwright. v27.0.16 (P0-1) : un profil sans réglage enregistré repart des valeurs d'origine
// de index.html au lieu d'hériter du formulaire du profil précédent. La référence est le premier lancement sur un appareil vide.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href;
const alpha={sex:'M',age:30,height:175,weight:70,watchBrand:'polar',montre:3500,errPct:20,errMode:'conservative',dietMode:'maintain',goalPct:100,protPerKg:1.6,fatPerKg:1,fatFloorGPerKg:1,carbGoal:'none',carbCapGPerKg:0,ratioCP:0,lowCarbEnabled:true,lowCarbLevel:'strict',compromiseId:'simple_maintain',diabEnabled:true,useMode:'expert',updatedAt:'2026-12-01T08:00:00.000Z'};
const alphaDays=[{date:'2026-12-20',montreRaw:3400,spendConfirmed:true,meals:[{id:'m1',name:'Repas',kcal:650,p:40,c:60,f:20}],updatedAt:'2026-12-20T19:00:00.000Z'}];
const gamma={sex:'F',age:52,height:168,weight:61}; // ancien profil partiel
const K={profiles:'secheapp.profiles.v1',active:'secheapp.activeProfile.v1',settings:id=>'secheapp.'+id+'.settings.v2',days:id=>'secheapp.'+id+'.days.v6'};
const store=(profiles,active,extra)=>Object.assign({termsAccepted_v1:'1',[K.profiles]:JSON.stringify(profiles),[K.active]:active},extra);
const alphaStore=extra=>store([{id:'default',label:'default'}].concat(extra?.profiles||[]),'default',Object.assign({[K.settings('default')]:JSON.stringify(alpha),[K.days('default')]:JSON.stringify(alphaDays)},extra?.keys));
function seed(d){ if(localStorage.length)return; Object.entries(d).forEach(([k,v])=>localStorage.setItem(k,v)); }
const IDS=['sex','age','height','weight','watchBrand','watchDefault','montre','errPct','errMode','dayKind','lastDayKind','watchMontre','dietMode','goalPct','protPerKg','fatPerKg','fatFloorGPerKg','carbGoal','carbCapGPerKg','ratioCP','lowCarbEnabled','lowCarbLevel','lowCarbStep','useMode','diabEnabled','compromiseSelect'];
const noTime=s=>{const o=JSON.parse(s);delete o.updatedAt;return o};
(async()=>{
 const b=await chromium.launch();
 try{
 for(const width of [390,820,1440]){
  const open=async data=>{const c=await b.newContext({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600});const p=await c.newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(String(e)));p.on('dialog',d=>d.accept());p.setDefaultTimeout(5000);
    await p.route(/^https:/,r=>r.abort());await p.addInitScript(seed,data);await p.goto(url);await p.waitForTimeout(1200);return p};
  const read=p=>p.evaluate(ids=>{const g=id=>document.getElementById(id);const f={};for(const id of ids){const e=g(id);f[id]=e.type==='checkbox'?e.checked:e.value}
    const ls={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);ls[k]=localStorage.getItem(k)}
    return {f,ls,tab:document.body.dataset.tab,setup:document.body.dataset.setupState,usemode:document.body.dataset.usemode,keptPct:g('errPct').dataset.keptPct??null,
      status:[...document.querySelectorAll('.phase2HeroQuickNav__state,[id^="settingsQuickStatus"],.mobileSetupStep')].map(x=>(x.textContent||'').trim().replace(/\s+/g,' ')),
      disabled:['errPct','errMode'].map(id=>g(id).disabled),segHidden:g('dayKindSeg').hidden,pressed:[...document.querySelectorAll('#dayKindSeg [aria-pressed="true"]')].length,
      lowCarbRange:g('lowCarbStep').min+'-'+g('lowCarbStep').max,lowCarbHelp:g('lowCarbHelp').textContent,summary:g('compromiseSummary').textContent.trim(),
      spend:g('todaySpendEdit').value,active:g('profileSelect').value}},IDS);
  const set=async(p,id,v)=>{await p.evaluate(([id,v])=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))},[id,v]);await p.waitForTimeout(500)};
  const mobile=width<=860;
  const show=async p=>{await p.click((mobile?'[data-mobile-view=':'.tabBtn[data-tab=')+'settings]').catch(()=>{});await p.waitForTimeout(400);
    if(mobile){for(const s of await p.$$('.mobileSetupStep')){if(await p.locator('#profileName').isVisible())break;await s.click().catch(()=>{});await p.waitForTimeout(350)}}};
  const create=async(p,name)=>{await show(p);const real=await p.locator('#btnCreateProfile').isVisible();
    if(real){await p.fill('#profileName',name);await p.click('#btnCreateProfile')}
    else await p.evaluate(n=>{document.getElementById('profileName').value=n;document.getElementById('btnCreateProfile').click()},name);
    await p.waitForTimeout(1000);return real};
  const tab=async(p,t)=>{await p.click((mobile?'[data-mobile-view=':'.tabBtn[data-tab=')+t+']');await p.waitForTimeout(350);assert.equal(await p.evaluate(()=>document.body.dataset.tab),t)};
  const date=async(p,offset)=>{await p.evaluate(o=>{const e=document.getElementById('dayDate');const d=new Date(DayDomain.today()+'T12:00:00');d.setDate(d.getDate()+o);
    e.value=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');e.dispatchEvent(new Event('change',{bubbles:true}))},offset);await p.waitForTimeout(500)};
  const tour=async p=>{for(const t of ['today','journalEntry','history'])await tab(p,t);await date(p,-3);await tab(p,'journalEntry');await date(p,0);await tab(p,'settings');await p.waitForTimeout(300)};
  const activate=(p,id)=>set(p,'profileSelect',id).then(()=>p.waitForTimeout(600));
  const remove=async p=>{await p.evaluate(()=>document.getElementById('btnDeleteProfile').click());await p.waitForTimeout(1000)};
  const view=r=>({f:r.f,setup:r.setup,usemode:r.usemode,keptPct:r.keptPct,status:r.status,disabled:r.disabled,segHidden:r.segHidden,pressed:r.pressed,lowCarbRange:r.lowCarbRange,lowCarbHelp:r.lowCarbHelp,summary:r.summary,spend:r.spend});
  const shot=async(p,name)=>{if(!process.env.QA_DIR)return;for(const id of ['profileSelect','watchBrand']){await p.evaluate(i=>document.getElementById(i).scrollIntoView({block:'center'}),id);await p.waitForTimeout(250);await p.screenshot({path:process.env.QA_DIR+'/2716-'+width+'-'+name+'-'+id+'.png'})}};

  // 0. Référence : premier lancement sur un appareil vide
  let p=await open({termsAccepted_v1:'1'});const REF=await read(p);
  assert.equal(REF.f.watchBrand,'none');assert.equal(REF.f.watchDefault,'2600');assert.equal(REF.f.age,'0');assert.equal(REF.f.dietMode,'cut_standard');assert.equal(REF.f.compromiseSelect,'');
  assert.equal(REF.tab,'settings','profil incomplet -> Réglages');assert.equal(REF.setup,'profile_incomplete');
  assert.ok(!(K.settings('default') in REF.ls),'premier lancement : aucun réglage écrit');assert.ok(!(K.days('default') in REF.ls));
  await set(p,'age','45');const REFSAVE=noTime((await read(p)).ls[K.settings('default')]);
  assert.equal(REFSAVE.watchBrand,'none');assert.equal(REFSAVE.montre,2600);assert.equal(REFSAVE.age,45);
  assert.deepEqual(p.errors,[]);await p.context().close();

  // 1. Création depuis un profil rempli
  p=await open(alphaStore());const A=await read(p);
  assert.equal(A.tab,'today','profil complet -> Pilotage');assert.equal(A.f.watchBrand,'polar');assert.equal(A.f.watchDefault,'3500');assert.equal(A.f.lowCarbEnabled,true);assert.equal(A.f.compromiseSelect,'simple_maintain');assert.equal(A.usemode,'expert');
  const realClick=await create(p,'Beta');let r=await read(p);
  assert.equal(r.active,'beta');
  assert.deepEqual(view(r),view(REF),'Beta démarre comme un premier lancement');
  assert.ok(!(K.settings('beta') in r.ls),'rien enregistré pour Beta tant qu’on ne touche à rien');assert.ok(!(K.days('beta') in r.ls),'aucune journée créée pour Beta');
  assert.equal(r.ls[K.settings('default')],A.ls[K.settings('default')],'réglages du profil d’origine intacts');assert.equal(r.ls[K.days('default')],A.ls[K.days('default')],'journées du profil d’origine intactes');
  await shot(p,'beta-neuf');
  // 1 bis. Parcourir les espaces et changer de date n'enregistre rien et ne ramène pas les valeurs de l'autre profil
  await tour(p);r=await read(p);
  assert.deepEqual(r.f,REF.f,'après parcours : toujours les valeurs d’origine');assert.ok(!(K.settings('beta') in r.ls),'après parcours : rien enregistré');assert.ok(!(K.days('beta') in r.ls),'après parcours : aucune journée');
  assert.equal(r.ls[K.settings('default')],A.ls[K.settings('default')]);assert.equal(r.ls[K.days('default')],A.ls[K.days('default')]);
  // 2. Un seul champ modifié : seul lui diffère des valeurs d'origine
  await set(p,'age','45');r=await read(p);
  assert.deepEqual(noTime(r.ls[K.settings('beta')]),REFSAVE,'réglages de Beta = valeurs d’origine + âge');
  assert.deepEqual(Object.keys(r.f).filter(k=>r.f[k]!==REF.f[k]),['age']);
  assert.ok(!(K.days('beta') in r.ls));assert.equal(r.ls[K.settings('default')],A.ls[K.settings('default')]);assert.equal(r.ls[K.days('default')],A.ls[K.days('default')]);
  const betaStored=r.ls[K.settings('beta')];
  // 3. Retour au profil d'origine : ses valeurs reviennent, rien n'est écrit
  await activate(p,'default');r=await read(p);
  assert.deepEqual(view(r),view(A),'le profil d’origine retrouve son formulaire');
  assert.equal(r.ls[K.settings('default')],A.ls[K.settings('default')]);assert.equal(r.ls[K.days('default')],A.ls[K.days('default')]);assert.equal(r.ls[K.settings('beta')],betaStored);
  // 4. Retour à Beta : valeurs d'origine + âge, sans écriture
  await activate(p,'beta');r=await read(p);
  assert.deepEqual(Object.keys(r.f).filter(k=>r.f[k]!==REF.f[k]),['age']);assert.equal(r.f.age,'45');assert.equal(r.ls[K.settings('beta')],betaStored);assert.ok(!(K.days('beta') in r.ls));
  // 5. Suppression puis recréation du même nom
  await remove(p);r=await read(p);
  assert.equal(r.active,'default');assert.ok(!(K.settings('beta') in r.ls));assert.deepEqual(r.f,A.f,'après suppression, le profil d’origine est affiché');
  assert.equal(r.ls[K.settings('default')],A.ls[K.settings('default')]);
  await create(p,'Beta');r=await read(p);
  assert.deepEqual(view(r),view(REF),'Beta recréé démarre aux valeurs d’origine');assert.ok(!(K.settings('beta') in r.ls));assert.ok(!(K.days('beta') in r.ls));
  assert.equal(r.ls[K.settings('default')],A.ls[K.settings('default')]);assert.equal(r.ls[K.days('default')],A.ls[K.days('default')]);
  const dump=r.ls;assert.deepEqual(p.errors,[]);await p.context().close();
  // 6. Destination initiale : Beta (incomplet) -> Réglages ; profil d'origine (complet) -> Pilotage
  p=await open(dump);r=await read(p);assert.equal(r.active,'beta');assert.equal(r.tab,'settings');assert.deepEqual(view(r),view(REF));assert.ok(!(K.settings('beta') in r.ls));await p.context().close();
  p=await open(Object.assign({},dump,{[K.active]:'default'}));r=await read(p);assert.equal(r.tab,'today');assert.deepEqual(view(r),view(A));await p.context().close();

  // 7. Profil existant partiel : même formulaire qu'en l'ouvrant seul au démarrage, rien n'est écrit
  const gammaKeys={profiles:[{id:'gamma',label:'Gamma'}],keys:{[K.settings('gamma')]:JSON.stringify(gamma)}};
  p=await open(Object.assign(alphaStore(gammaKeys),{[K.active]:'gamma'}));const G=await read(p);
  assert.equal(G.f.sex,'F');assert.equal(G.f.age,'52');assert.equal(G.f.watchBrand,'none');assert.equal(G.f.watchDefault,'2600');assert.equal(G.f.lowCarbEnabled,false);assert.equal(G.f.diabEnabled,false);
  await p.context().close();
  p=await open(alphaStore(gammaKeys));await activate(p,'gamma');r=await read(p);
  assert.deepEqual(view(r),view(G),'profil partiel : même formulaire après bascule qu’au démarrage');
  assert.equal(r.ls[K.settings('gamma')],JSON.stringify(gamma),'profil partiel : rien écrit à la bascule');assert.equal(r.ls[K.settings('default')],A.ls[K.settings('default')]);
  await activate(p,'default');r=await read(p);assert.deepEqual(view(r),view(A));
  assert.deepEqual(p.errors,[]);await p.context().close();
  // 8. Palier low-carb (pas encore enregistré, P1-3) : gardé à la relecture du même profil, remis à l'origine pour un autre
  p=await open(alphaStore());await show(p);await set(p,'lowCarbStep','0.7');assert.equal((await read(p)).f.lowCarbStep,'0.7');
  await tour(p);r=await read(p);assert.equal(r.f.lowCarbStep,'0.7','même profil : palier gardé après une journée passée');
  await create(p,'Beta');r=await read(p);assert.equal(r.f.lowCarbStep,'1.5','autre profil : palier d’origine');assert.equal(r.lowCarbRange,'1.5-2');
  assert.deepEqual(p.errors,[]);await p.context().close();
  console.log(width+' px OK (création par '+(realClick?'saisie et clic réels':'clic programmé, bouton non visible')+')');
 }
 console.log('verification-2716 OK');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
