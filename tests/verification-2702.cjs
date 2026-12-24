// Exécuter avec Node et Playwright. v27.0.2 : source ratio, libellés des indicateurs Expert, tuile Sport après clic lent,
// repas à 0 kcal (décompte conservé, ligne incohérente signalée), tendance 7 jours sur dates civiles.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href;
function seed(days){
  const settings={sex:'M',age:48,height:182,weight:86,watchBrand:'custom',montre:2600,errPct:0,errMode:'subtract',
    dietMode:'cut_standard',goalPct:85,protPerKg:2,fatPerKg:0.9,fatFloorGPerKg:0.9,carbGoal:'dry_sport',carbCapGPerKg:4,ratioCP:2.2,
    lowCarbEnabled:false,useMode:'expert',compromiseId:'cut_sport',diabEnabled:false};
  if(localStorage.length)return;
  const data={termsAccepted_v1:'1','secheapp.profiles.v1':JSON.stringify([{id:'default',label:'default'}]),'secheapp.activeProfile.v1':'default',
    'secheapp.default.settings.v2':JSON.stringify(settings),'secheapp.default.days.v6':JSON.stringify(days)};
  Object.entries(data).forEach(([k,v])=>localStorage.setItem(k,v));
}
const iso=n=>{const d=new Date(Date.now()-n*86400000);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
// 13 jours passés : 2 550 kcal confirmées, 2 000 kcal mangées, 86 kg puis 85,5 kg. Aujourd'hui reste vide.
const past=Array.from({length:13},(_,i)=>({date:iso(13-i),morningWeight:i<6?86:85.5,energyExplicit:true,montreRaw:2550,montreAdjusted:2550,
  meals:[{id:'m'+i,name:'Repas',k:2000,p:150,c:200,f:60,createdAt:iso(13-i)+'T12:00:00.000Z'}],eaten:{k:2000,p:150,c:200,f:60}}));
(async()=>{
 const b=await chromium.launch();
 try{
 for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600,timezoneId:'Europe/Brussels'});
  const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  p.setDefaultTimeout(5000);
  await p.route('https://**/*',r=>r.abort());
  await p.addInitScript(seed,past);await p.goto(url);await p.waitForTimeout(800);
  const mobile=width===390;
  const proof=await p.evaluate(()=>{
    const input=(key,v)=>document.getElementById(key).value=String(v);
    const before=[document.getElementById('ratioCP').value,document.getElementById('carbCapGPerKg').value,document.getElementById('carbGuardEnabled').checked];
    input('ratioCP',1);input('carbCapGPerKg',8);document.getElementById('carbGuardEnabled').checked=true;
    compute(false);
    const src=document.getElementById('carbCalcCapSrc').textContent;
    input('ratioCP',before[0]);input('carbCapGPerKg',before[1]);document.getElementById('carbGuardEnabled').checked=before[2];compute(false);
    const label=id=>document.getElementById(id).parentNode.querySelector('label').textContent;
    return [src,label('avg7DefKcal'),label('deltaRealVsTheo')];
  });
  assert.match(proof[0],/ratio/);assert.match(proof[1],/Écart/);assert.match(proof[2],/Poids/);
  const nav=async t=>{await p.click((mobile?'[data-mobile-view=':'.tabBtn[data-tab=')+t+']');await p.waitForTimeout(400)};
  await nav('journalEntry');
  if(mobile)await p.click('[data-mobile-action=activity]');
  await p.click('#btnSportAdd');await p.fill('#sportType','Trail');await p.fill('#sportKcal','200');
  await p.click('#btnSportSave',{delay:180});
  assert.match(await p.textContent('#daySecondary [data-metric=sport] b'),/Séance notée/);
  if(mobile&&!await p.isVisible('#mealK'))await p.click('[data-mobile-action=meals]');
  await p.fill('#mealName','Déjeuner');await p.fill('#mealK','700');await p.fill('#mealP','40');await p.click('#btnAddMeal');await p.waitForTimeout(300);
  await p.fill('#mealName','Café');await p.fill('#mealK','0');await p.click('#btnAddMeal');await p.waitForTimeout(300);
  await p.fill('#mealName','Oubli kcal');await p.fill('#mealK','0');await p.fill('#mealP','10');await p.click('#btnAddMeal');await p.waitForTimeout(400);
  const rows=await p.$$eval('.mealRow__vals',l=>l.map(x=>x.textContent));
  assert.match(rows[0],/^700 kcal/);assert.match(rows[1],/^0 kcal/);assert.match(rows[2],/^kcal à vérifier/);
  const bal=await p.evaluate(()=>window.dayBalance);
  assert.equal(Math.round(bal.eatenK),700);
  assert.equal(await p.textContent('#rK'),String(Math.round(bal.remK)));
  if(mobile){
    assert.match(await p.textContent('#mobileDailyRemaining'),new RegExp('Reste\\s*'+(Math.round(bal.targetKcal)-700)+' kcal'));
    assert.match(await p.getAttribute('#mobileDailyCount','aria-label'),/^1 saisies essentielles sur 2/);
  }
  if(process.env.QA_DIR)await p.screenshot({path:process.env.QA_DIR+'/'+width+'-repas.png',fullPage:false});
  // Tendance sur la veille : fenêtre complète de sept dates civiles
  const t=await p.evaluate(d=>{render7dEnergyTrendUI(d);updateBodyCompUI(d);const v=id=>document.getElementById(id).value;
    return {spend:v('avg7SpendKcal'),eat:v('avg7EatKcal'),def:v('avg7DefKcal'),proj:v('projWkKg'),cmp:v('deltaRealVsTheo'),qual:v('dataQuality7'),avg:v('avg7Weight'),note:document.getElementById('trend7Note').textContent}},iso(1));
  console.log(width,JSON.stringify(t));
  assert.equal(t.spend,'2550');assert.equal(t.eat,'2000');assert.equal(t.def,'550');assert.equal(t.proj,'-0.5 kg/sem');
  assert.match(t.cmp,/réel -0\.5 vs théorique -0\.5 \(écart 0\)/);assert.equal(t.avg,'85.5');
  await nav('history');await p.waitForTimeout(300);
  await p.evaluate(d=>render7dEnergyTrendUI(d),iso(1));
  const acc=p.locator('#accTrendExpert');
  if(await acc.isVisible()){await acc.scrollIntoViewIfNeeded();
    const over=await acc.evaluate(el=>[...el.querySelectorAll('.accTile')].filter(t=>t.scrollWidth>t.clientWidth+1).length);
    assert.equal(over,0);
    if(process.env.QA_DIR)await acc.screenshot({path:process.env.QA_DIR+'/'+width+'-tendance.png'});
  } else console.log(width,'accTrendExpert non visible dans cet espace');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  assert.deepEqual(errors,[]);
  await p.close();
 }
 console.log('OK verification-2702');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
