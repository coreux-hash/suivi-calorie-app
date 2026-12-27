// Exécuter avec Node et Playwright. v27.0.5 : repère de taille (cm) et phrase de la marge selon le mode.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href;
function seed(){
  if(localStorage.length)return;
  const s={sex:'M',age:49,height:82,weight:85,watchBrand:'polar',montre:3000,errPct:20,errMode:'none',dietMode:'cut_standard',goalPct:85,protPerKg:2,fatPerKg:0.9,fatFloorGPerKg:0.9,carbGoal:'dry_sport',carbCapGPerKg:3,ratioCP:1.25,lowCarbEnabled:true,lowCarbLevel:'moderate',useMode:'expert',compromiseId:'cut_sport',diabEnabled:false};
  Object.entries({termsAccepted_v1:'1','secheapp.profiles.v1':JSON.stringify([{id:'default',label:'default'}]),'secheapp.activeProfile.v1':'default','secheapp.default.settings.v2':JSON.stringify(s),'secheapp.default.days.v6':'[]'}).forEach(([k,v])=>localStorage.setItem(k,v));
}
(async()=>{
 const b=await chromium.launch();
 try{
 for(const width of [390,820,1440]){
  const mobile=width<=860;
  const p=await b.newPage({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600});
  const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  p.setDefaultTimeout(5000);
  await p.route(/^https:/,r=>r.abort());
  await p.addInitScript(seed);await p.goto(url);await p.waitForTimeout(900);
  await p.click((mobile?'[data-mobile-view=':'.tabBtn[data-tab=')+'settings]').catch(()=>{});await p.waitForTimeout(400);
  const read=()=>p.evaluate(()=>({check:document.getElementById('heightCheck').hidden?'':document.getElementById('heightCheck').textContent,invalid:document.getElementById('height').getAttribute('aria-invalid'),
    label:document.querySelector('label[for=height]').textContent,pctDisabled:document.getElementById('errPct').disabled,hint:document.getElementById('errPctHint').textContent.trim(),adj:Math.round(window.dayBalance?.montreAdjusted||0),stored:JSON.parse(localStorage.getItem('secheapp.default.settings.v2'))}));
  let r=await read();
  assert.equal(r.label,'Taille (cm)');assert.match(r.check,/Avec 82 cm/);assert.equal(r.invalid,'true');
  assert.equal(r.pctDisabled,true);assert.match(r.hint,/Aucune marge appliquée/);assert.equal(r.adj,3000);
  if(process.env.QA_DIR){const h=p.locator('#height');if(await h.isVisible()){await h.scrollIntoViewIfNeeded();await p.screenshot({path:process.env.QA_DIR+'/'+width+'-taille.png'})}
    const e=p.locator('#errPct');if(await e.isVisible()){await e.scrollIntoViewIfNeeded();await p.screenshot({path:process.env.QA_DIR+'/'+width+'-marge.png'})}}
  const set=(id,v)=>p.evaluate(([id,v])=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))},[id,v]);
  await set('height','182');await p.waitForTimeout(400);r=await read();
  assert.equal(r.check,'');assert.equal(r.invalid,null);assert.equal(Number(r.stored.height),182);
  await set('errMode','conservative');await p.waitForTimeout(400);r=await read();
  assert.equal(r.pctDisabled,false);assert.match(r.hint,/retire/);assert.equal(r.adj,2400);assert.equal(Number(r.stored.errPct),20);
  await set('errMode','optimistic');await p.waitForTimeout(400);r=await read();
  assert.equal(r.pctDisabled,false);assert.match(r.hint,/ajoute/);assert.equal(r.adj,3600);
  await set('errMode','none');await p.waitForTimeout(400);r=await read();
  assert.equal(r.pctDisabled,true);assert.equal(r.adj,3000);assert.equal(Number(r.stored.errPct),20);assert.equal(r.stored.errMode,'none');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  assert.deepEqual(errors,[]);
  await p.close();
 }
 console.log('OK verification-2705');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
