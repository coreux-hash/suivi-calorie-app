// Exécuter avec Node et Playwright. Test de contrastes sur fonds unis.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href;
function seed(){
const simpleSettings = {
  sex:'M', age:48, height:182, weight:86, watchBrand:'custom', montre:2600, errPct:0, errMode:'subtract',
  dietMode:'cut_standard', goalPct:85, protPerKg:2, fatPerKg:0.9, fatFloorGPerKg:0.9,
  carbGoal:'dry_sport', carbCapGPerKg:4, ratioCP:2.2, lowCarbEnabled:false,
  useMode:'simple', compromiseId:'cut_sport', diabEnabled:false
};
function fixture(settings, days = []){
  return {
    termsAccepted_v1:'1',
    'secheapp.profiles.v1':JSON.stringify([{ id:'default', label:'default' }]),
    'secheapp.activeProfile.v1':'default',
    'secheapp.default.settings.v2':JSON.stringify(settings),
    'secheapp.default.days.v6':JSON.stringify(days)
  };
}
if(!localStorage.length) Object.entries(fixture(simpleSettings)).forEach(([k,v])=>localStorage.setItem(k,v))
}
async function check(p, selector){
  const pair=await p.locator(selector).first().evaluate(el=>{
    const css=getComputedStyle;
    const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    function rgb(color){ctx.clearRect(0,0,1,1);ctx.fillStyle=color;ctx.fillRect(0,0,1,1);return Array.from(ctx.getImageData(0,0,1,1).data)}
    let bg=el;
    while(bg&&rgb(css(bg).backgroundColor)[3]===0)bg=bg.parentElement;
    if(!bg||!el.offsetWidth||css(bg).backgroundImage!=='none')throw new Error('Surface non mesurable '+el.outerHTML.slice(0,100));
    return [rgb(css(el).color),rgb(css(bg).backgroundColor)];
  });
  const l=pair.map(c=>{
    assert.equal(c[3],255,selector);
    const [r,g,b]=c.map(n=>n/255).map(n=>n<=0.04045?n/12.92:((n+.055)/1.055)**2.4);
    return .2126*r+.7152*g+.0722*b;
  });
  const ratio=(Math.max(...l)+.05)/(Math.min(...l)+.05);
  console.log(p.viewportSize().width,selector,ratio.toFixed(2));
  assert.ok(ratio>=4.5,selector);
  return pair[1].join();
}
(async()=>{
 const b=await chromium.launch();
 try{
 for(const width of [390,1440,320]){
  const mobile=width<861;
  const p=await b.newPage({viewport:{width,height:900},isMobile:mobile,hasTouch:mobile,timezoneId:'Europe/Brussels'});
  await p.route('https://**/*',r=>r.abort());
  await p.addInitScript(seed);await p.goto(url);await p.waitForTimeout(700);
  const attr=mobile?'data-mobile-view':'data-tab';
  const colors=new Set();
  for(const t of ['today','journalEntry','history','settings']){
   const nav=(mobile?'':'.tabBtn')+'['+attr+'='+t+']';
   await p.click(nav);await p.waitForTimeout(500);
   assert.equal(await p.getAttribute(nav,'aria-current'),'page');
   colors.add(await check(p,nav+(mobile?'':' strong')));
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(t==='today'&&mobile){
    for(const s of ['.entryLinks [data-write=meals]','#dayOverview small','#dayOverview [data-confirmed=false] b'])await check(p,s);
   }
   if(t==='journalEntry'){
    const confirm=mobile?'#mobileDailySpendConfirm':'#desktopConfirm';
    if(mobile&&!await p.isVisible(confirm))await p.click('[data-mobile-action=spend]');
    await check(p,confirm);
    await p.click(confirm);await p.waitForTimeout(350);
    if(mobile&&!await p.isVisible('#mealK'))await p.click('[data-mobile-action=meals]');
    await p.fill('#mealName','Déjeuner');await p.fill('#mealK','500');await p.click('#btnAddMeal');await p.waitForTimeout(450);
    for(const s of ['#btnAddMeal','#mealK','.mealRow__name','.mealRow__vals','.mealRow__edit','#mealsTableWrap [data-action=del]','#btnClearMeals'])await check(p,s);
   }
   if(t==='history'){
    for(const s of ['#editArchive','.calDay.is-selected .calNum','.calDay.is-empty:not(.is-out) .calNum','#histSideSummary [data-confirmed=true]'])await check(p,s);
    assert(await p.isVisible('.gapReading:not(.bad):not(.warn)'));
   }
  }
  assert.equal(colors.size,4);await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
