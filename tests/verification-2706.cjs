// Exécuter avec Node et Playwright. v27.0.6 : bas de fourchette garanti quand les repères sont actifs ; texte honnête en low-carb.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href;
const common={sex:'M',age:49,height:182,weight:85,watchBrand:'polar',montre:3465,errPct:20,errMode:'none',fatPerKg:0.9,useMode:'expert',diabEnabled:false};
const CASES={
  recovery:{...common,dietMode:'cut_standard',goalPct:85,protPerKg:2,fatFloorGPerKg:0.9,carbGoal:'dry_sport',carbCapGPerKg:3.5,ratioCP:1.1,lowCarbEnabled:false,compromiseId:'recovery'},
  protect_cut:{...common,dietMode:'recomp',goalPct:92,protPerKg:2,fatFloorGPerKg:0.9,carbGoal:'recomp',carbCapGPerKg:4,ratioCP:1.25,lowCarbEnabled:false,compromiseId:'protect_cut'},
  cut_sport:{...common,dietMode:'cut_standard',goalPct:85,protPerKg:2,fatFloorGPerKg:0.9,carbGoal:'dry_sport',carbCapGPerKg:3,ratioCP:1.1,lowCarbEnabled:true,lowCarbLevel:'moderate',compromiseId:'cut_sport'}
};
function seed(s){ if(localStorage.length)return;
  Object.entries({termsAccepted_v1:'1','secheapp.profiles.v1':JSON.stringify([{id:'default',label:'default'}]),'secheapp.activeProfile.v1':'default','secheapp.default.settings.v2':JSON.stringify(s),'secheapp.default.days.v6':'[]'}).forEach(([k,v])=>localStorage.setItem(k,v)); }
(async()=>{
 const b=await chromium.launch();
 try{
 for(const width of [390,1440]) for(const [name,settings] of Object.entries(CASES)){
  const mobile=width<=860;
  const p=await b.newPage({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600});
  const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  p.setDefaultTimeout(5000);
  await p.route(/^https:/,r=>r.abort());
  await p.addInitScript(seed,settings);await p.goto(url);await p.waitForTimeout(1000);
  await p.click((mobile?'[data-mobile-view=':'.tabBtn[data-tab=')+'settings]').catch(()=>{});await p.waitForTimeout(500);
  const r=await p.evaluate(()=>{const t=id=>document.getElementById(id)?.textContent.trim()||'';
    const adv=[...document.querySelectorAll('.uxAdvisorDecision')].map(e=>e.parentElement.textContent.replace(/\s+/g,' ').trim())[0]||'';
    return {tK:t('tK'),tP:t('tP'),tC:t('tC'),tF:t('tF'),src:t('carbCalcCapSrc'),cap:t('carbCalcCap'),adv,compromise:document.getElementById('compromiseSelect')?.value,guard:document.getElementById('carbGuardEnabled')?.checked,ratio:document.getElementById('ratioCP')?.value,
      stored:JSON.parse(localStorage.getItem('secheapp.default.settings.v2'))}});
  console.log(width,name,JSON.stringify({tK:r.tK,tP:r.tP,tC:r.tC,tF:r.tF,src:r.src,compromise:r.compromise,ratio:r.ratio,adv:r.adv.slice(0,150)}));
  assert.equal(r.compromise,name);assert.equal(r.tK,String(name==='protect_cut'?3188:2945));assert.equal(r.tP,'170');
  if(name==='recovery'){assert.equal(r.tC,'255');assert.match(r.src,/bas de la fourchette 3 g\/kg/);assert.match(r.adv,/Glucides conseillés : Sèche progressive/)}
  if(name==='protect_cut'){assert.equal(r.tC,'340');assert.doesNotMatch(r.src,/ratio/)}
  if(name==='cut_sport'){assert.equal(r.tC,'127.5');assert.match(r.adv,/Glucides : Low-carb modéré \(1,5–2,0 g\/kg\/j\), à la place du repère Sèche progressive/)}
  assert.equal(r.stored.compromiseId,name);
  assert.deepEqual(errors,[]);
  if(process.env.QA_DIR&&name!=='protect_cut'){const a=p.locator('.uxAdvisorDecision').first();if(await a.isVisible()){await a.scrollIntoViewIfNeeded();await p.screenshot({path:process.env.QA_DIR+'/'+width+'-'+name+'.png'})}}
  await p.close();
 }
 console.log('OK verification-2706');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
