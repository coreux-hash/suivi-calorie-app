// Exécuter avec Node et Playwright. v27.0.15 : chaque mode retrouve sa valeur — la valeur réglée avec une montre survit à un
// passage par « Sans montre », et le retour à « Sans montre » rallume le dernier type de journée (« Avec sport » à défaut).
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href;
const base={sex:'M',age:30,height:175,weight:70,watchBrand:'polar',montre:3500,errPct:20,errMode:'none',dietMode:'cut_standard',goalPct:85,protPerKg:2,fatPerKg:0.9,fatFloorGPerKg:0.9,carbGoal:'dry_sport',carbCapGPerKg:3,ratioCP:1.1,lowCarbEnabled:false,compromiseId:'recovery',diabEnabled:false,useMode:'expert'};
function seed([s,days]){ if(localStorage.length)return; const d={termsAccepted_v1:'1'};
  if(s){Object.assign(d,{'secheapp.profiles.v1':JSON.stringify([{id:'default',label:'default'}]),'secheapp.activeProfile.v1':'default','secheapp.default.settings.v2':JSON.stringify(s),'secheapp.default.days.v6':JSON.stringify(days||[])})}
  Object.entries(d).forEach(([k,v])=>localStorage.setItem(k,v)); }
(async()=>{
 const b=await chromium.launch();
 try{
 for(const width of [390,820,1440]){
  const mobile=width<=860;
  const show=async p=>{await p.waitForTimeout(1000);await p.click((mobile?'[data-mobile-view=':'.tabBtn[data-tab=')+'settings]').catch(()=>{});await p.waitForTimeout(400);
    if(mobile){for(const s of await p.$$('.mobileSetupStep')){if(await p.locator('#watchBrand').isVisible())break;await s.click().catch(()=>{});await p.waitForTimeout(350)}}};
  const open=async(settings,days)=>{const c=await b.newContext({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600});const p=await c.newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(String(e)));p.setDefaultTimeout(5000);
    await p.route(/^https:/,r=>r.abort());await p.addInitScript(seed,[settings,days]);await p.goto(url);await show(p);return p};
  const read=p=>p.evaluate(()=>{const g=id=>document.getElementById(id);const st=JSON.parse(localStorage.getItem('secheapp.default.settings.v2')||'null');
    return {brand:g('watchBrand').value,def:g('watchDefault').value,mode:g('errMode').value,pct:g('errPct').value,
      pressed:[...document.querySelectorAll('#dayKindSeg [aria-pressed="true"]')].map(x=>x.dataset.dayKind),
      adj:Math.round(window.dayBalance?.montreAdjusted||0),stored:st,days:JSON.parse(localStorage.getItem('secheapp.default.days.v6')||'[]').length}});
  const set=async(p,id,v)=>{await p.evaluate(([id,v])=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))},[id,v]);await p.waitForTimeout(350)};
  const tap=async(p,kind)=>{await p.click('#dayKindSeg [data-day-kind="'+kind+'"]');await p.waitForTimeout(350)};
  const shot=async(p,name)=>{if(!process.env.QA_DIR)return;await p.evaluate(()=>document.getElementById('watchBrand').scrollIntoView({block:'center'}));await p.waitForTimeout(200);await p.screenshot({path:process.env.QA_DIR+'/'+width+'-'+name+'.png'})};

  // 1. Profil Polar à 3 500 : rien n'est écrit au chargement
  let p=await open(base);let r=await read(p);
  assert.equal(r.def,'3500');assert.equal(r.stored.montre,3500);assert.ok(!r.stored.watchMontre);assert.ok(!r.stored.dayKind);
  // 2. Polar -> Sans montre : « Avec sport » rallumé, estimation (homme, 30 ans, 70 kg, 175 cm : 2 560), 3 500 mémorisés
  await set(p,'watchBrand','none');r=await read(p);
  assert.deepEqual(r.pressed,['sport']);assert.equal(r.def,'2560');assert.equal(r.adj,2560);
  assert.equal(r.stored.watchBrand,'none');assert.equal(r.stored.montre,2560);assert.equal(r.stored.dayKind,'sport');assert.equal(r.stored.lastDayKind,'sport');assert.equal(r.stored.watchMontre,3500);
  assert.equal(r.days,0,'aucune journée créée');
  await shot(p,'retour-sans-montre');
  // 3. Sans montre -> Polar : les 3 500 reviennent
  await set(p,'watchBrand','polar');r=await read(p);
  assert.equal(r.def,'3500');assert.equal(r.adj,3500);assert.deepEqual(r.pressed,[]);assert.equal(r.stored.montre,3500);assert.equal(r.stored.dayKind,'');assert.equal(r.stored.watchMontre,3500);
  assert.equal(r.pct,'0');assert.equal(r.stored.errPct,20);
  await shot(p,'retour-polar');
  // 4. Les réglages enregistrés, rouverts dans une session neuve : la mémoire tient
  //    (pas de p.reload() : en file://, le stockage peut être vide au rechargement et le jeu d'essai réécrit)
  assert.deepEqual(p.errors,[]);const saved=r.stored;await p.context().close();
  p=await open(saved);r=await read(p);assert.equal(r.def,'3500');assert.equal(r.brand,'polar');assert.equal(r.stored.watchMontre,3500);assert.equal(r.stored.lastDayKind,'sport');
  assert.deepEqual(await p.evaluate(()=>['watchMontre','lastDayKind','dayKind'].map(id=>document.getElementById(id).value)),['3500','sport','']);
  // 5. Le choix de journée est retenu d'un passage à l'autre ; la valeur de montre aussi, même si elle a changé entre-temps
  await set(p,'watchBrand','none');await tap(p,'sit');r=await read(p);assert.equal(r.def,'1980');assert.deepEqual(r.pressed,['sit']);
  await set(p,'watchBrand','garmin');r=await read(p);assert.equal(r.def,'3500');
  await set(p,'watchDefault','3200');await set(p,'watchBrand','apple');r=await read(p);assert.equal(r.def,'3200','d\'une montre à une autre : rien ne bouge');
  await set(p,'watchBrand','none');r=await read(p);assert.deepEqual(r.pressed,['sit']);assert.equal(r.def,'1980');assert.equal(r.stored.watchMontre,3200);
  // 6. Chiffre tapé sans montre (boutons éteints) puis aller-retour : le dernier bouton choisi est rallumé
  await set(p,'watchDefault','2400');r=await read(p);assert.deepEqual(r.pressed,[]);
  await set(p,'watchBrand','polar');r=await read(p);assert.equal(r.def,'3200');
  await set(p,'watchBrand','none');r=await read(p);assert.deepEqual(r.pressed,['sit']);assert.equal(r.def,'1980');
  assert.equal(r.days,0);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  assert.deepEqual(p.errors,[]);await p.context().close();

  // 7. Jamais de valeur de montre : Sans montre -> montre prend l'estimation « Avec sport » (v27.0.14)
  p=await open({...base,watchBrand:'none',montre:1980,dayKind:'sit',errPct:0});await set(p,'watchBrand','apple');r=await read(p);
  assert.equal(r.def,'2560');assert.ok(!r.stored.watchMontre);
  // profil 27.0.13/27.0.14 sans lastDayKind : son dayKind en tient lieu
  await set(p,'watchBrand','none');r=await read(p);assert.deepEqual(r.pressed,['sit']);assert.equal(r.def,'1980');assert.equal(r.stored.watchMontre,2560);await p.context().close();
  // 8. Profil sans poids : pas d'estimation possible, la valeur reste, le bouton est allumé, les 3 000 sont mémorisés
  p=await open({...base,weight:0,montre:3000});await set(p,'watchBrand','none');r=await read(p);
  assert.deepEqual(r.pressed,['sport']);assert.equal(r.def,'3000');assert.equal(r.stored.watchMontre,3000);
  await set(p,'weight','70');r=await read(p);assert.equal(r.def,'2560','l\'estimation arrive dès que le profil est complet');
  await set(p,'watchBrand','polar');r=await read(p);assert.equal(r.def,'3000');
  assert.deepEqual(p.errors,[]);await p.context().close();
  // 9. Changement de profil : la mémoire de l'un ne passe pas à l'autre, et revient avec le sien
  {const c=await b.newContext({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600});p=await c.newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(String(e)));p.setDefaultTimeout(5000);
   const alpha={...base,watchMontre:3500,watchBrand:'none',dayKind:'move',lastDayKind:'move',montre:2270,errPct:0};
   await p.route(/^https:/,r=>r.abort());await p.addInitScript(([a,bt])=>{if(localStorage.length)return;const d={termsAccepted_v1:'1','secheapp.profiles.v1':JSON.stringify([{id:'default',label:'Alpha'},{id:'beta',label:'Beta'}]),'secheapp.activeProfile.v1':'default',
     'secheapp.default.settings.v2':JSON.stringify(a),'secheapp.default.days.v6':'[]','secheapp.beta.settings.v2':JSON.stringify(bt),'secheapp.beta.days.v6':'[]'};Object.entries(d).forEach(([k,v])=>localStorage.setItem(k,v))},[alpha,{...base,watchBrand:'none',montre:2600,errPct:0}]);
   await p.goto(url);await show(p);
   const mem=()=>p.evaluate(()=>['watchMontre','lastDayKind','dayKind','watchDefault'].map(id=>document.getElementById(id).value));
   assert.deepEqual(await mem(),['3500','move','move','2270']);
   await p.evaluate(()=>{const e=document.getElementById('profileSelect');e.value='beta';e.dispatchEvent(new Event('change',{bubbles:true}))});await p.waitForTimeout(700);
   assert.deepEqual(await mem(),['','','','2600']);
   await p.evaluate(()=>{const e=document.getElementById('profileSelect');e.value='default';e.dispatchEvent(new Event('change',{bubbles:true}))});await p.waitForTimeout(700);
   assert.deepEqual(await mem(),['3500','move','move','2270']);
   const st=await p.evaluate(()=>[JSON.parse(localStorage['secheapp.default.settings.v2']),JSON.parse(localStorage['secheapp.beta.settings.v2'])]);
   assert.equal(st[0].watchMontre,3500);assert.equal(st[0].dayKind,'move');assert.ok(!st[1].watchMontre);assert.ok(!st[1].dayKind);assert.equal(st[1].montre,2600);
   assert.deepEqual(p.errors,[]);await c.close();}
 }
 console.log('OK verification-2715');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
