// Exécuter avec Node et Playwright. v27.0.7 : marge de la montre non appliquée d'office ; choix du mode visible en Sportif.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href;
const base={sex:'M',age:49,height:182,weight:85,watchBrand:'polar',montre:3000,dietMode:'cut_standard',goalPct:85,protPerKg:2,fatPerKg:0.9,fatFloorGPerKg:0.9,carbGoal:'dry_sport',carbCapGPerKg:3,ratioCP:1.1,lowCarbEnabled:false,compromiseId:'recovery',diabEnabled:false};
function seed(s){ if(localStorage.length)return; const d={termsAccepted_v1:'1'};
  if(s){Object.assign(d,{'secheapp.profiles.v1':JSON.stringify([{id:'default',label:'default'}]),'secheapp.activeProfile.v1':'default','secheapp.default.settings.v2':JSON.stringify(s),'secheapp.default.days.v6':'[]'})}
  Object.entries(d).forEach(([k,v])=>localStorage.setItem(k,v)); }
(async()=>{
 const b=await chromium.launch();
 try{
 for(const width of [390,1440]){
  const mobile=width<=860;
  const open=async(settings)=>{const p=await b.newPage({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600});p.errors=[];p.on('pageerror',e=>p.errors.push(String(e)));p.setDefaultTimeout(5000);
    await p.route(/^https:/,r=>r.abort());await p.addInitScript(seed,settings);await p.goto(url);await p.waitForTimeout(1000);
    await p.click((mobile?'[data-mobile-view=':'.tabBtn[data-tab=')+'settings]').catch(()=>{});await p.waitForTimeout(400);return p};
  const read=p=>p.evaluate(()=>({mode:document.getElementById('errMode').value,pct:document.getElementById('errPct').value,disabled:document.getElementById('errPct').disabled,brand:document.getElementById('watchBrand').value,
    adj:Math.round(window.dayBalance?.montreAdjusted||0),info:document.getElementById('watchProfileInfo')?.getAttribute('data-modaltext')||''}));
  const set=(p,id,v)=>p.evaluate(([id,v])=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))},[id,v]);
  // 1. Nouveau profil : aucune marge d'office, même après le choix d'une marque
  let p=await open(null);let r=await read(p);
  assert.equal(r.mode,'none');assert.equal(r.disabled,true);
  for(const brand of ['polar','garmin','apple']){await set(p,'watchBrand',brand);await p.waitForTimeout(400);r=await read(p);
    assert.equal(r.brand,brand);assert.equal(r.mode,'none',brand);assert.equal(r.disabled,true);assert.match(r.info,/Marge proposée : \d+ %/)}
  assert.equal(r.pct,'0'); // v27.0.14 : 0 affiché tant que la marge n'est pas appliquée (25 % reste proposé)
  assert.deepEqual(p.errors,[]);await p.close();
  // 2. Profil existant : son choix de marge est conservé au chargement
  for(const [mode,adj] of [['conservative',2400],['optimistic',3600],['none',3000]]){
    p=await open({...base,errPct:20,errMode:mode,useMode:'expert'});r=await read(p);
    assert.equal(r.mode,mode);assert.equal(r.pct,mode==='none'?'0':'20');assert.equal(r.adj,adj);assert.equal(r.disabled,mode==='none');
    assert.deepEqual(p.errors,[]);await p.close();
  }
  // 3. Mode Sportif : le choix du mode est visible, et retirer la marge fonctionne
  p=await open({...base,errPct:20,errMode:'none',useMode:'sport'});
  if(mobile){for(const s of await p.$$('.mobileSetupStep')){await s.click().catch(()=>{});await p.waitForTimeout(350);if(await p.locator('#errMode').isVisible())break}}
  assert.equal(await p.locator('#errMode').isVisible(),true);assert.equal(await p.locator('#errPct').isVisible(),true);
  await p.selectOption('#errMode','conservative');await p.waitForTimeout(500);r=await read(p);
  assert.equal(r.adj,2400);assert.equal(r.disabled,false);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  if(process.env.QA_DIR){await p.evaluate(()=>document.getElementById('errMode').scrollIntoView({block:'center'}));await p.waitForTimeout(200);await p.screenshot({path:process.env.QA_DIR+'/'+width+'-sportif.png'})}
  assert.deepEqual(p.errors,[]);await p.close();
  // 4. Mode Simple : ni pourcentage ni mode affichés
  p=await open({...base,errPct:20,errMode:'none',useMode:'simple'});
  if(mobile){for(const s of await p.$$('.mobileSetupStep')){await s.click().catch(()=>{});await p.waitForTimeout(350);if(await p.locator('#watchBrand').isVisible())break}}
  assert.equal(await p.locator('#errMode').isVisible(),false);assert.equal(await p.locator('#errPct').isVisible(),false);await p.close();
 }
 console.log('OK verification-2707');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
