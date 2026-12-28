// Exécuter avec Node et Playwright. v27.0.13 : mode « Sans montre » — journée habituelle, estimation par défaut,
// marge et kcal de séance grisés, profils existants inchangés.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href;
const base={sex:'M',age:30,height:175,weight:70,watchBrand:'none',montre:2600,errPct:0,errMode:'none',dietMode:'cut_standard',goalPct:85,protPerKg:2,fatPerKg:0.9,fatFloorGPerKg:0.9,carbGoal:'dry_sport',carbCapGPerKg:3,ratioCP:1.1,lowCarbEnabled:false,compromiseId:'recovery',diabEnabled:false,useMode:'expert'};
function seed([s,days]){ if(localStorage.length)return; const d={termsAccepted_v1:'1'};
  if(s){Object.assign(d,{'secheapp.profiles.v1':JSON.stringify([{id:'default',label:'default'}]),'secheapp.activeProfile.v1':'default','secheapp.default.settings.v2':JSON.stringify(s),'secheapp.default.days.v6':JSON.stringify(days||[])})}
  Object.entries(d).forEach(([k,v])=>localStorage.setItem(k,v)); }
const iso=(offset)=>{const d=new Date();d.setDate(d.getDate()+offset);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
(async()=>{
 const b=await chromium.launch();
 try{
 for(const width of [390,820,1440]){
  const mobile=width<=860;
  const open=async(settings,days)=>{const p=await b.newPage({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600});p.errors=[];p.on('pageerror',e=>p.errors.push(String(e)));p.setDefaultTimeout(5000);
    await p.route(/^https:/,r=>r.abort());await p.addInitScript(seed,[settings,days]);await p.goto(url);await p.waitForTimeout(1000);
    await p.click((mobile?'[data-mobile-view=':'.tabBtn[data-tab=')+'settings]').catch(()=>{});await p.waitForTimeout(400);
    if(mobile){for(const s of await p.$$('.mobileSetupStep')){if(await p.locator('#watchBrand').isVisible())break;await s.click().catch(()=>{});await p.waitForTimeout(350)}}
    return p};
  const read=p=>p.evaluate(()=>{const g=id=>document.getElementById(id);const st=JSON.parse(localStorage.getItem('secheapp.default.settings.v2')||'null');
    return {brand:g('watchBrand').value,label:g('watchBrand').selectedOptions[0].textContent,kind:g('dayKind').value,def:g('watchDefault').value,montre:g('montre').value,
      mode:g('errMode').value,modeOff:g('errMode').disabled,pctOff:g('errPct').disabled,segHidden:g('dayKindSeg').hidden,
      pressed:[...document.querySelectorAll('#dayKindSeg [aria-pressed="true"]')].map(x=>x.dataset.dayKind),
      kcalOff:g('sportKcal').disabled,kcalPh:g('sportKcal').placeholder,kcalVal:g('sportKcal').value,
      adj:Math.round(window.dayBalance?.montreAdjusted||0),stored:st,days:JSON.parse(localStorage.getItem('secheapp.default.days.v6')||'[]').length}});
  const set=async(p,id,v)=>{await p.evaluate(([id,v])=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))},[id,v]);await p.waitForTimeout(350)};
  const tap=async(p,kind)=>{await p.click('#dayKindSeg [data-day-kind="'+kind+'"]');await p.waitForTimeout(350)};
  const shot=async(p,name,id)=>{if(!process.env.QA_DIR)return;await p.evaluate(id=>document.getElementById(id).scrollIntoView({block:'center'}),id||'watchBrand');await p.waitForTimeout(200);await p.screenshot({path:process.env.QA_DIR+'/'+width+'-'+name+'.png'})};

  // 1. Nouveau profil : « Sans montre » par défaut, rien d'allumé, rien d'écrit
  let p=await open(null);let r=await read(p);
  assert.equal(r.brand,'none');assert.equal(r.label,'Sans montre');assert.equal(r.segHidden,false);assert.deepEqual(r.pressed,[]);
  assert.equal(r.def,'2600');assert.equal(r.modeOff,true);assert.equal(r.pctOff,true);assert.equal(r.kcalOff,true);assert.equal(r.kcalPh,'Sans montre');assert.equal(r.kcalVal,'');
  assert.equal(await p.locator('#dayKindSeg').isVisible(),true);
  assert.equal(r.days,0,'aucune journée créée');
  await shot(p,'nouveau-profil');
  // 2. Les trois boutons fixent l'estimation par défaut (homme, 30 ans, 70 kg, 175 cm : repos 1 648,75)
  await set(p,'age','30');await set(p,'height','175');await set(p,'weight','70');
  for(const [kind,kcal] of [['move','2270'],['sit','1980'],['sport','2560']]){await tap(p,kind);r=await read(p);
    assert.equal(r.def,kcal,kind);assert.equal(r.montre,kcal,kind);assert.deepEqual(r.pressed,[kind]);assert.equal(r.adj,Number(kcal));
    assert.equal(r.stored.dayKind,kind);assert.equal(r.stored.montre,Number(kcal));assert.equal(r.stored.watchBrand,'none');assert.equal(r.stored.errMode,'none')}
  assert.equal(r.days,0,'aucune journée créée par le choix');
  await shot(p,'avec-sport');
  // 3. Le profil change : l'estimation suit
  await set(p,'weight','80');r=await read(p);assert.equal(r.def,'2710');assert.equal(r.stored.montre,2710);assert.deepEqual(r.pressed,['sport']);
  await set(p,'sex','F');r=await read(p);assert.equal(r.def,'2450');await set(p,'sex','M');
  // 4. Chiffre tapé à la main : il prime, les boutons s'éteignent, le profil ne le recalcule plus
  await set(p,'watchDefault','2400');r=await read(p);assert.equal(r.def,'2400');assert.deepEqual(r.pressed,[]);assert.equal(r.stored.dayKind,'');assert.equal(r.stored.montre,2400);
  await set(p,'weight','90');r=await read(p);assert.equal(r.def,'2400');
  // 5. Passage à une marque puis retour : marges et kcal de séance rétablis, aucun bouton rallumé
  await tap(p,'move');r=await read(p);assert.deepEqual(r.pressed,['move']);
  await set(p,'watchBrand','polar');r=await read(p);
  assert.equal(r.segHidden,true);assert.equal(r.modeOff,false);assert.equal(r.kcalOff,false);assert.equal(r.kcalVal,'0');assert.equal(r.kcalPh,'');assert.equal(r.kind,'');assert.equal(r.stored.dayKind,'');
  assert.equal(await p.locator('#dayKindSeg').isVisible(),false);
  await shot(p,'polar');
  await set(p,'watchBrand','none');r=await read(p);assert.equal(r.segHidden,false);assert.deepEqual(r.pressed,['move']);/* v27.0.15 : dernier choix rallumé */assert.equal(r.modeOff,true);assert.equal(r.mode,'none');assert.equal(r.kcalOff,true);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'pas de débordement horizontal');
  assert.deepEqual(p.errors,[]);await p.close();

  // 6. Profil existant « Pas de montre / autre » (custom) avec marge : rien ne change, libellé « Autre montre »
  p=await open({...base,watchBrand:'custom',montre:3000,errPct:20,errMode:'conservative'});r=await read(p);
  assert.equal(r.brand,'custom');assert.equal(r.label,'Autre montre');assert.equal(r.segHidden,true);assert.equal(r.modeOff,false);assert.equal(r.pctOff,false);
  assert.equal(r.mode,'conservative');assert.equal(r.def,'3000');assert.equal(r.adj,2400);assert.equal(r.kcalOff,false);
  assert.equal(r.stored.watchBrand,'custom');assert.equal(r.stored.errMode,'conservative');assert.equal(r.stored.errPct,20);assert.equal(r.stored.montre,3000);assert.ok(!r.stored.dayKind);
  assert.deepEqual(p.errors,[]);await p.close();
  // 7. Profil avec marque : rien ne change
  p=await open({...base,watchBrand:'polar',montre:3000,errPct:20,errMode:'optimistic'});r=await read(p);
  assert.equal(r.brand,'polar');assert.equal(r.segHidden,true);assert.equal(r.mode,'optimistic');assert.equal(r.adj,3600);assert.equal(r.kcalOff,false);assert.ok(!r.stored.dayKind);await p.close();

  // 8. Rechargement : le bouton choisi est rallumé, la valeur n'est pas réécrite
  p=await open({...base,dayKind:'move',montre:2270});r=await read(p);
  assert.deepEqual(r.pressed,['move']);assert.equal(r.def,'2270');assert.equal(r.stored.montre,2270);assert.equal(r.days,0);
  // un type de journée enregistré sous une marque est ignoré
  await p.close();p=await open({...base,watchBrand:'garmin',dayKind:'sport',montre:3000});r=await read(p);assert.equal(r.kind,'');assert.deepEqual(r.pressed,[]);await p.close();

  // 9. Journée passée notée avec une montre : la consulter ne change pas le profil enregistré
  const old={date:iso(-1),watchBrand:'polar',montreRaw:3000,montreAdjusted:3000,energyExplicit:true,errPct:20,errMode:'none',meals:[]};
  p=await open({...base,dayKind:'move',montre:2270},[old]);
  await set(p,'dayDate',iso(-1));r=await read(p);
  assert.equal(r.brand,'polar','le formulaire affiche la montre de ce jour-là');assert.equal(r.stored.watchBrand,'none');assert.equal(r.stored.dayKind,'move');assert.equal(r.stored.montre,2270);
  await set(p,'dayDate',iso(0));r=await read(p);
  assert.equal(r.brand,'none');assert.deepEqual(r.pressed,['move']);assert.equal(r.def,'2270');assert.equal(r.stored.watchBrand,'none');assert.equal(r.stored.dayKind,'move');
  assert.deepEqual(p.errors,[]);await p.close();
 }
 console.log('OK verification-2713');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
