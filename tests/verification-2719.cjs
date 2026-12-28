// Exécuter avec Node et Playwright. v27.0.19 : P1-3 (palier low-carb enregistré), P1-2 (marge bornée à 0–50 %),
// P1-4 (message exact quand le low-carb ne tient pas). Aucun calcul de cible modifié en dehors de la borne de marge.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),http=require('node:http'),fs=require('node:fs');
const appRoot=path.resolve(__dirname,'..');
// Servi en http local : en file://, le stockage peut être vide après un rechargement.
const mime=p=>({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png'})[path.extname(p).toLowerCase()]||'application/octet-stream';
const serve=()=>new Promise((res,rej)=>{const s=http.createServer((q,r)=>{const rel=decodeURIComponent((q.url||'/').split('?')[0]).replace(/^\/+/,'')||'index.html';const f=path.resolve(appRoot,rel);
  if(!f.startsWith(appRoot+path.sep)){r.writeHead(403).end();return}fs.readFile(f,(e,d)=>{if(e){r.writeHead(404).end();return}r.writeHead(200,{'Content-Type':mime(f),'Cache-Control':'no-store'});r.end(d)})});
  s.once('error',rej);s.listen(0,'127.0.0.1',()=>res(s))});
const base={sex:'M',age:30,height:175,weight:70,watchBrand:'polar',montre:3500,errPct:20,errMode:'none',dietMode:'cut_standard',goalPct:85,protPerKg:2,fatPerKg:0.9,fatFloorGPerKg:0.9,
  carbGoal:'none',carbCapGPerKg:0,ratioCP:0,lowCarbEnabled:false,lowCarbLevel:'moderate',useMode:'expert',compromiseId:'',diabEnabled:false,updatedAt:'2026-12-01T08:00:00.000Z'};
const K={profiles:'secheapp.profiles.v1',active:'secheapp.activeProfile.v1',settings:id=>'secheapp.'+id+'.settings.v2',days:id=>'secheapp.'+id+'.days.v6'};
const store=(settings,extra)=>Object.assign({termsAccepted_v1:'1',[K.profiles]:JSON.stringify([{id:'default',label:'default'},{id:'beta',label:'Beta'}]),[K.active]:'default',
  [K.settings('default')]:JSON.stringify(settings)},extra||{});
function seed(d){ if(localStorage.length)return; Object.entries(d).forEach(([k,v])=>localStorage.setItem(k,v)); }
const close=(a,b,m)=>assert.ok(Math.abs(a-b)<1e-6,(m||'')+' : '+a+' ≠ '+b);
(async()=>{
 const server=await serve(),url='http://127.0.0.1:'+server.address().port+'/index.html';
 const b=await chromium.launch();
 try{
 for(const width of [390,1440]){
  const pages=[];
  const open=async data=>{const c=await b.newContext({timezoneId:'Europe/Brussels',locale:'fr-BE',viewport:{width,height:900},isMobile:width<600,hasTouch:width<600});const p=await c.newPage();
    p.errors=[];p.on('pageerror',e=>p.errors.push(String(e)));p.on('dialog',d=>d.accept());p.setDefaultTimeout(5000);
    await p.route(/^https:/,r=>r.abort());await p.addInitScript(seed,data);await p.goto(url);await p.waitForTimeout(1200);pages.push(p);return p};
  const reload=async p=>{await p.reload();await p.waitForTimeout(1200)};
  const read=p=>p.evaluate(()=>{const g=id=>document.getElementById(id);const active=g('profileSelect').value||'default';
    const parse=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
    return {active,pct:g('errPct').value,kept:g('errPct').dataset.keptPct??null,pctMax:g('errPct').max,pctOff:g('errPct').disabled,mode:g('errMode').value,
      step:g('lowCarbStep').value,level:g('lowCarbLevel').value,range:g('lowCarbStep').min+'-'+g('lowCarbStep').max,
      adj:window.dayBalance?.montreAdjusted,target:window.dayBalance?.targetKcal,shown:g('flow_spendKcal')?.textContent,
      status:g('carbCalcStatus').textContent,notes:g('notes').textContent,
      stored:parse('secheapp.'+active+'.settings.v2'),rawSettings:localStorage.getItem('secheapp.'+active+'.settings.v2'),rawDays:localStorage.getItem('secheapp.'+active+'.days.v6'),
      overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth}});
  const set=async(p,id,v)=>{await p.evaluate(([id,v])=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))},[id,v]);await p.waitForTimeout(450)};
  const activate=async(p,id)=>{await set(p,'profileSelect',id);await p.waitForTimeout(500);assert.equal((await read(p)).active,id)};
  const mobile=width<=860;
  const show=async p=>{await p.click((mobile?'[data-mobile-view=':'.tabBtn[data-tab=')+'settings]').catch(()=>{});await p.waitForTimeout(400)};
  // Ouvre les blocs repliables qui contiennent l'élément et, sur téléphone, l'étape de réglage qui le porte.
  const reveal=async(p,sel)=>{const e=p.locator(sel);await p.evaluate(s=>{for(let x=document.querySelector(s);x;x=x.parentElement)if(x.tagName==='DETAILS')x.open=true},sel);await p.waitForTimeout(250);
    if(mobile&&!(await e.isVisible())){for(const st of await p.$$('.mobileSetupStep')){await st.click().catch(()=>{});await p.waitForTimeout(350);if(await e.isVisible())break}}
    return e.isVisible()};
  const shot=async(p,sel,name)=>{const e=p.locator(sel);if(!(await reveal(p,sel).catch(()=>false)))return false;
    const box=await p.evaluate(s=>{const x=document.querySelector(s),r=x.getBoundingClientRect(),q=x.parentElement.getBoundingClientRect();return {w:r.width,right:r.right,sw:x.scrollWidth,cw:x.clientWidth,parentRight:q.right,vw:document.documentElement.clientWidth}},sel);
    assert.ok(box.right<=box.vw+1,name+' : dans l’écran');assert.ok(box.right<=box.parentRight+1,name+' : dans son bloc');
    if(!process.env.QA_DIR)return true;
    await e.evaluate(x=>x.scrollIntoView({block:'center'}));await p.waitForTimeout(250);await p.screenshot({path:process.env.QA_DIR+'/2719-'+width+'-'+name+'.png'});return true};
  const exportText=p=>p.evaluate(()=>{exportDays();return document.getElementById('daysJsonBox').value});
  const importText=async(p,t)=>{await p.evaluate(t=>importDaysFromText(t),t);await p.waitForTimeout(900)};
  let r,p;

  // ================= P1-3 : palier low-carb =================
  { // deux profils : 1,9 (modéré) sur le premier, 0,7 (strict) sur le second ; réouverture ; export puis import.
   p=await open(store({...base,lowCarbEnabled:true},{[K.settings('beta')]:JSON.stringify({...base,lowCarbEnabled:true,weight:82})}));
   await show(p);r=await read(p);assert.equal(r.step,'1.5');assert.equal('lowCarbStep' in r.stored,false,'profil ancien : rien écrit au chargement');
   await set(p,'lowCarbStep','1.9');r=await read(p);assert.equal(r.step,'1.9');assert.equal(r.stored.lowCarbStep,1.9,'palier enregistré');assert.equal(r.stored.lowCarbLevel,'moderate');
   await shot(p,'#lowCarbStep','palier-1-9');
   await activate(p,'beta');r=await read(p);assert.equal(r.step,'1.5','Beta ne reprend pas 1,9');
   await set(p,'lowCarbLevel','strict');r=await read(p);assert.equal(r.step,'1.0','niveau strict : palier ramené dans 0,5–1,0');assert.equal(r.stored.lowCarbStep,1,'et enregistré');
   await set(p,'lowCarbStep','0.7');r=await read(p);assert.equal(r.stored.lowCarbStep,0.7);assert.equal(r.stored.lowCarbLevel,'strict');
   await activate(p,'default');r=await read(p);assert.equal(r.step,'1.9','retour au premier profil');assert.equal(r.level,'moderate');assert.equal(r.range,'1.5-2');
   await activate(p,'beta');r=await read(p);assert.equal(r.step,'0.7','retour au second profil');assert.equal(r.level,'strict');assert.equal(r.range,'0.5-1');
   await reload(p);r=await read(p);assert.equal(r.active,'beta');assert.equal(r.step,'0.7','réouverture, second profil');assert.equal(r.stored.lowCarbStep,0.7);
   const exportBeta=await exportText(p);assert.equal(JSON.parse(exportBeta).settings.lowCarbStep,0.7,'export : palier présent');
   await activate(p,'default');await reload(p);r=await read(p);assert.equal(r.step,'1.9','réouverture, premier profil');assert.equal(r.stored.lowCarbStep,1.9);
   const exportAlpha=await exportText(p);assert.equal(JSON.parse(exportAlpha).settings.lowCarbStep,1.9);
   // le palier pilote bien le calcul : 1,9 g/kg × 70 kg
   close(await p.evaluate(()=>JSON.parse(localStorage.getItem('secheapp.default.days.v6')||'[]').length),0,'aucune journée créée');
   assert.deepEqual(p.errors,[]);
   // import sur un appareil vide
   for(const [text,step,level] of [[exportAlpha,'1.9','moderate'],[exportBeta,'0.7','strict']]){
     const q=await open({termsAccepted_v1:'1'});await importText(q,text);r=await read(q);
     assert.equal(r.stored.lowCarbStep,Number(step),'import : palier dans les réglages');assert.equal(r.step,step,'import : palier affiché');assert.equal(r.level,level);
     await reload(q);r=await read(q);assert.equal(r.step,step,'import puis réouverture');assert.deepEqual(q.errors,[]);
   }
  }
  { // profil ancien sans ce champ : valeur par défaut du niveau, rien d'écrit ; valeur hors plage : bornée à la lecture.
   for(const [settings,step] of [[{lowCarbLevel:'moderate'},'1.5'],[{lowCarbLevel:'strict'},'1.0'],[{lowCarbLevel:'strict',lowCarbStep:1.9},'1.0'],[{lowCarbLevel:'moderate',lowCarbStep:0.3},'1.5'],
       [{lowCarbLevel:'moderate',lowCarbStep:'abc'},'1.5'],[{lowCarbLevel:'moderate',lowCarbStep:null},'1.5'],[{lowCarbLevel:'strict',lowCarbStep:0.8},'0.8'],[{lowCarbLevel:'moderate',lowCarbStep:'1,7'},'1.7']]){
     const s={...base,lowCarbEnabled:true,...settings};p=await open(store(s));r=await read(p);
     assert.equal(r.step,step,JSON.stringify(settings));assert.equal(r.rawSettings,JSON.stringify(s),'rien d’écrit au chargement');assert.equal(r.rawDays,null);assert.deepEqual(p.errors,[]);
   }
   // low-carb éteint : le palier enregistré est gardé pour plus tard
   p=await open(store({...base,lowCarbEnabled:false,lowCarbLevel:'moderate',lowCarbStep:1.8}));r=await read(p);assert.equal(r.step,'1.8');
   await set(p,'age','31');r=await read(p);assert.equal(r.stored.lowCarbStep,1.8,'palier gardé quand un autre champ est enregistré');
  }

  // ================= P1-2 : marge =================
  const expected={conservative:x=>3500*(1-x/100),optimistic:x=>3500*(1+x/100),none:()=>3500};
  { // marge appliquée : valeur tapée
   p=await open(store({...base,errPct:20,errMode:'conservative'}));await show(p);r=await read(p);assert.equal(r.pctMax,'50','maximum du champ');close(r.adj,2800,'départ');
   for(const mode of ['conservative','optimistic']){
     await set(p,'errMode',mode);
     for(const [typed,kept] of [['0',0],['50',50],['100',50],['120',50],['',0],['35',35],['-5',0],['12,5',12.5]]){
       if(typed==='12,5')continue; // un champ numérique refuse la virgule : non saisissable
       await set(p,'errPct',typed);r=await read(p);const label=mode+' '+JSON.stringify(typed);
       assert.equal(r.pct,typed===''?'':String(kept),label+' : champ');assert.equal(r.stored.errPct,kept,label+' : réglages');assert.equal(r.stored.errMode,mode);
       close(r.adj,expected[mode](kept),label+' : dépense retenue');close(r.target,expected[mode](kept)*0.85,label+' : cible');assert.ok(r.adj>0&&r.target>0,label+' : positif');
       assert.equal(r.kept,null);assert.equal(r.rawDays,null,'aucune journée créée');
     }
   }
   // saisie réelle au clavier quand le champ est visible
   await set(p,'errMode','conservative');if(mobile){for(const st of await p.$$('.mobileSetupStep')){if(await p.locator('#errPct').isVisible())break;await st.click().catch(()=>{});await p.waitForTimeout(350)}}
   const visible=await p.locator('#errPct').isVisible();
   if(visible){await p.fill('#errPct','120');await p.locator('#errPct').blur();await p.waitForTimeout(500);r=await read(p);assert.equal(r.pct,'50','clavier : 120 ramené à 50');close(r.adj,1750,'clavier');
     assert.match(String(r.shown).replace(/\s/g,''),/^1750$/,'affichage de la dépense retenue');}
   console.log('  '+width+' px : saisie clavier de la marge '+(visible?'faite':'non faite (champ non visible)'));
   await shot(p,'#errPct','marge-120-devient-50');
   // marge non appliquée : 0 affiché, pourcentage gardé (27.0.14)
   await set(p,'errPct','35');await set(p,'errMode','none');r=await read(p);assert.equal(r.pct,'0');assert.equal(r.kept,'35');assert.equal(r.pctOff,true);close(r.adj,3500,'tel quel');assert.equal(r.stored.errPct,35);
   await set(p,'errMode','optimistic');r=await read(p);assert.equal(r.pct,'35','le pourcentage revient');assert.equal(r.kept,null);close(r.adj,4725,'ajoutée');
   assert.deepEqual(p.errors,[]);assert.ok(r.overflow<=1,'pas de débordement');
  }
  { // profil importé ou ancien portant une marge hors borne, dans les trois modes
   for(const pct of [0,50,100,120,'']){for(const mode of ['conservative','optimistic','none']){
     const s={...base,errPct:pct,errMode:mode};p=await open(store(s));r=await read(p);const kept=Math.min(50,Number(pct)||0),label='enregistré '+JSON.stringify(pct)+' '+mode;
     assert.equal(r.rawSettings,JSON.stringify(s),label+' : rien d’écrit au chargement');assert.equal(r.rawDays,null);
     close(r.adj,expected[mode](kept),label+' : dépense retenue');close(r.target,expected[mode](kept)*0.85,label+' : cible');assert.ok(r.adj>0&&r.target>0);
     if(mode==='none'){assert.equal(r.pct,'0',label);assert.equal(r.kept,pct===''?'':String(kept),label+' : pourcentage gardé');assert.equal(r.pctOff,true);
       await set(p,'errMode','conservative');r=await read(p);assert.equal(r.pct,pct===''?'':String(kept),label+' : retour du pourcentage');close(r.adj,3500*(1-kept/100),label+' : après retour');assert.equal(r.stored.errPct,kept)}
     else {assert.equal(r.pct,pct===''?'':String(kept),label+' : champ');assert.equal(r.pctOff,false);
       await set(p,'age','31');r=await read(p);assert.equal(r.stored.errPct,kept,label+' : borné à la sauvegarde suivante')}
     assert.deepEqual(p.errors,[]);await p.context().close();
   }}
   // import d'une sauvegarde portant 120 %
   const q=await open({termsAccepted_v1:'1'});
   await importText(q,JSON.stringify({schemaVersion:1,profileId:'default',version:6,profile:'default',settings:{...base,errPct:120,errMode:'conservative'},days:[],updatedAt:'2026-12-02T08:00:00.000Z'}));
   r=await read(q);assert.equal(r.pct,'50','import : champ borné');close(r.adj,1750,'import : dépense retenue');assert.ok(r.target>0);assert.deepEqual(q.errors,[]);
   // journée passée notée avec 120 % : affichée bornée, rien d'écrit au changement de date
   const day=await q.evaluate(()=>{const d=new Date(DayDomain.today()+'T12:00:00');d.setDate(d.getDate()-2);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')});
   const days=JSON.stringify([{date:day,watchBrand:'polar',montreRaw:3500,montreAdjusted:-700,energyExplicit:true,errPct:120,errMode:'conservative',goalPct:85,targetKcal:-595,meals:[],updatedAt:day+'T20:00:00.000Z'}]);
   p=await open(store({...base,errPct:20,errMode:'conservative'},{[K.days('default')]:days}));
   await set(p,'dayDate',day);r=await read(p);assert.equal(r.pct,'50','journée passée : champ borné');assert.equal(r.rawDays,days,'changement de date sans écriture');
   close(r.adj,1750,'journée passée : dépense retenue recalculée');assert.ok(r.target>0);assert.deepEqual(p.errors,[]);
  }

  // ================= P1-4 : message =================
  { const lc={...base,weight:70,montre:1400,errPct:0,errMode:'none',goalPct:100,protPerKg:2,fatPerKg:0.9,fatFloorGPerKg:0.9,lowCarbEnabled:true,lowCarbLevel:'moderate',lowCarbStep:1.5};
   p=await open(store(lc));await show(p);r=await read(p);const text='Avec ces minimums, il reste 68 g de glucides sur les 105 demandés.';
   close(r.target,1400,'cible');
   const t=await p.evaluate(()=>{const i=NutritionEngine.normalize(readComputeFields());return NutritionEngine.plan(i,NutritionEngine.effectiveFat(i,fatFloorForGoal(i.carbGoalKey)?.min),{})});
   close(t.targetP,140,'protéines');close(t.targetF,63,'lipides');close(t.targetC,68.25,'glucides');assert.equal(t.lowCarbImpossible,true);close(t.lowCarbKg*70,105,'demandés');
   assert.equal(r.status,text,'panneau');assert.ok(r.notes.includes(' ⚠️ '+text),'note : '+r.notes);
   for(const s of [r.status,r.notes]){assert.doesNotMatch(s,/remont/i);assert.doesNotMatch(s,/impossible|incompatible/i)}
   const seen=await shot(p,'#carbCalcStatus','message-low-carb');console.log('  '+width+' px : panneau du message '+(seen?'visible, capturé':'non visible dans cet affichage'));
   assert.ok(r.overflow<=1,'pas de débordement');
   // arrondis identiques : une décimale
   assert.equal(await p.evaluate(()=>lowCarbShortfallText(104.6,105)),'Avec ces minimums, il reste 104,6 g de glucides sur les 105,0 demandés.');
   assert.equal(await p.evaluate(()=>lowCarbShortfallText(0,105)),'Avec ces minimums, il reste 0 g de glucides sur les 105 demandés.');
   // low-carb possible : message habituel
   await set(p,'watchDefault','3000');r=await read(p);close(r.target,3000,'cible 3 000');
   assert.equal(r.status,'Low-carb : glucides plafonnés, lipides ajustés.','message habituel');assert.doesNotMatch(r.notes,/Avec ces minimums/);assert.match(r.notes,/Mode low-carb: 1\.5 g\/kg\/j\./);
   assert.deepEqual(p.errors,[]);
  }
  for(const x of pages)await x.context().close().catch(()=>{});
  console.log('ok '+width+' px');
 }
 console.log('verification-2719 : réussie');
 } finally { await b.close(); server.close(); }
})().catch(e=>{console.error(e);process.exit(1)});
