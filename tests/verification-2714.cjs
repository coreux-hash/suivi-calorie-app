// Exécuter avec Node et Playwright. v27.0.14 : (1) quitter « Sans montre » pour une montre reprend l'estimation « Avec sport » ;
// (2) le pourcentage de marge affiche 0 tant que la marge n'est pas appliquée, sans perdre le pourcentage enregistré.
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
    return {brand:g('watchBrand').value,kind:g('dayKind').value,def:g('watchDefault').value,mode:g('errMode').value,pct:g('errPct').value,pctOff:g('errPct').disabled,
      pressed:[...document.querySelectorAll('#dayKindSeg [aria-pressed="true"]')].map(x=>x.dataset.dayKind),
      adj:Math.round(window.dayBalance?.montreAdjusted||0),stored:st,days:JSON.parse(localStorage.getItem('secheapp.default.days.v6')||'[]').length}});
  const set=async(p,id,v)=>{await p.evaluate(([id,v])=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))},[id,v]);await p.waitForTimeout(350)};
  const shot=async(p,name)=>{if(!process.env.QA_DIR)return;await p.evaluate(()=>document.getElementById('watchBrand').scrollIntoView({block:'center'}));await p.waitForTimeout(200);await p.screenshot({path:process.env.QA_DIR+'/'+width+'-'+name+'.png'})};

  // 1. Sans montre -> montre : l'estimation par défaut devient celle d'« Avec sport » (homme, 30 ans, 70 kg, 175 cm : 2 560)
  let p=await open({...base,dayKind:'sit',montre:1980});let r=await read(p);
  assert.equal(r.def,'1980');assert.deepEqual(r.pressed,['sit']);assert.equal(r.stored.montre,1980,'rien réécrit au chargement');
  await set(p,'watchBrand','apple');r=await read(p);
  assert.equal(r.def,'2560');assert.equal(r.adj,2560);assert.equal(r.stored.montre,2560);assert.equal(r.stored.watchBrand,'apple');assert.equal(r.stored.dayKind,'');
  assert.equal(r.mode,'none');assert.equal(r.pct,'0','0 affiché, marge non appliquée');assert.equal(r.pctOff,true);assert.equal(r.stored.errPct,25,'25 % reste la marge proposée');
  assert.equal(r.days,0,'aucune journée créée');
  await shot(p,'apple-garder');
  // 2. D'une montre à une autre : l'estimation par défaut ne bouge pas
  await set(p,'watchDefault','3100');await set(p,'watchBrand','garmin');r=await read(p);assert.equal(r.def,'3100');assert.equal(r.stored.montre,3100);assert.equal(r.pct,'0');assert.equal(r.stored.errPct,20);
  // 3. Marge appliquée : le pourcentage proposé revient ; non appliquée : 0 affiché, pourcentage conservé
  await set(p,'errMode','conservative');r=await read(p);assert.equal(r.pct,'20');assert.equal(r.pctOff,false);assert.equal(r.adj,2480);assert.equal(r.stored.errPct,20);
  await set(p,'errPct','15');r=await read(p);assert.equal(r.adj,2635);assert.equal(r.stored.errPct,15);
  await shot(p,'garmin-retirer');
  await set(p,'errMode','none');r=await read(p);assert.equal(r.pct,'0');assert.equal(r.pctOff,true);assert.equal(r.adj,3100);assert.equal(r.stored.errPct,15,'pourcentage personnel conservé');assert.equal(r.stored.errMode,'none');
  await set(p,'errMode','optimistic');r=await read(p);assert.equal(r.pct,'15');assert.equal(r.adj,3565);
  // 4. Retour à « Sans montre » (v27.0.15) : dernier choix rallumé, estimation recalculée, 0 affiché
  await set(p,'watchBrand','none');r=await read(p);assert.equal(r.def,'1980');assert.deepEqual(r.pressed,['sit']);assert.equal(r.pct,'0');assert.equal(r.mode,'none');assert.equal(r.adj,1980);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  assert.deepEqual(p.errors,[]);await p.close();

  // 5. Profil existant avec montre, marge non appliquée, 20 % enregistrés : 0 affiché, rien de réécrit
  p=await open({...base,watchBrand:'polar',montre:3000,errPct:20,errMode:'none'});r=await read(p);
  assert.equal(r.pct,'0');assert.equal(r.pctOff,true);assert.equal(r.adj,3000);assert.equal(r.def,'3000');assert.equal(r.stored.errPct,20);assert.equal(r.stored.montre,3000);
  await set(p,'weight','71');r=await read(p);assert.equal(r.stored.errPct,20,'une autre sauvegarde ne remet pas le pourcentage à 0');assert.equal(r.def,'3000');
  await set(p,'errMode','conservative');r=await read(p);assert.equal(r.pct,'20');assert.equal(r.adj,2400);await p.close();
  // 6. Profil existant avec marge appliquée : inchangé
  p=await open({...base,watchBrand:'custom',montre:3000,errPct:20,errMode:'conservative'});r=await read(p);
  assert.equal(r.pct,'20');assert.equal(r.pctOff,false);assert.equal(r.adj,2400);assert.equal(r.stored.errPct,20);await p.close();
  // 7. Profil incomplet : pas d'estimation possible, la valeur par défaut reste
  p=await open({...base,weight:0,montre:2600});await set(p,'watchBrand','polar');r=await read(p);assert.equal(r.def,'2600');assert.equal(r.pct,'0');await p.close();
  // 8. Journée passée notée avec marge retirée : affichée et calculée avec sa marge, profil intact au retour
  const old={date:iso(-1),watchBrand:'polar',montreRaw:3000,montreAdjusted:2400,energyExplicit:true,errPct:20,errMode:'conservative',meals:[]};
  p=await open({...base,watchBrand:'polar',montre:3000,errPct:25,errMode:'none'},[old]);
  await set(p,'dayDate',iso(-1));r=await read(p);assert.equal(r.pct,'20');assert.equal(r.mode,'conservative');assert.equal(r.adj,2400);
  await set(p,'dayDate',iso(0));r=await read(p);assert.equal(r.pct,'0');assert.equal(r.mode,'none');assert.equal(r.adj,3000);assert.equal(r.stored.errPct,25);assert.equal(r.stored.errMode,'none');
  assert.deepEqual(p.errors,[]);await p.close();
 }
 console.log('OK verification-2714');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
