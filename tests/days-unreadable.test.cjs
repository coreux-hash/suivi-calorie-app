/* v27.0.18 (P0-3) : lecture du journal à trois états. Un contenu illisible n'est ni réécrit ni envoyé.
   Charge legacy-storage-days.js et legacy-cloud-sync.js dans un contexte isolé, avec un faux stockage et un faux client cloud. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const KEY='secheapp.default.days.v6',SET='secheapp.default.settings.v2';
const DAYS=[{date:'2026-11-01',meals:[{id:'a',k:500}]},{date:'2026-11-02',meals:[{id:'b',k:600}]}];
const FULL=JSON.stringify(DAYS),BROKEN=FULL.slice(0,FULL.length-9);

function boot(initial){
  const data=new Map(Object.entries(initial||{})),writes=[],calls=[];
  const query=()=>{const o={select:()=>o,eq:()=>o,maybeSingle:async()=>{calls.push('select');return {data:null,error:null}},upsert:async row=>{calls.push({upsert:row.payload.days.length});return {error:null}}};return o};
  const ctx={console,setTimeout,Promise,JSON,Date,String,Array,Map,Math,Number,Object,URL,
    localStorage:{getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>{writes.push(k);data.set(k,String(v))},removeItem:k=>{writes.push(k);data.delete(k)}},
    DayDomain:require('../js/day-domain.js'),
    supa:{auth:{getUser:async()=>{calls.push('getUser');return {data:{user:{id:'u',email:'e@example.test'}},error:null}},onAuthStateChange(){}},from:()=>{calls.push('from');return query()}},
    location:{protocol:'http:',origin:'http://127.0.0.1',pathname:'/',href:'http://127.0.0.1/'},
    document:{getElementById:()=>null,querySelector:()=>null},
    $:()=>null,active:'default'};
  ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
  const run=f=>vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
  run('js/app-storage.js');
  vm.runInContext(`function getActiveProfile(){return active}
    function daysKeyFor(id){return AppStorage.keys.days(id)} function settingsKeyFor(id){return AppStorage.keys.settings(id)}
    function DAYS_KEY(){return daysKeyFor(getActiveProfile()||'default')}
    function getSelectedDate(){return '2026-12-28'} function renderDaysHistory(){} function cloudRefreshAfterMerge(){}`,ctx);
  run('js/legacy/legacy-storage-days.js');run('js/legacy/legacy-cloud-sync.js');
  return {ctx,data,writes,calls};
}

test('rien d’enregistré : clé absente ou vide, la première journée s’enregistre',()=>{
  for(const initial of [{},{[KEY]:''}]){
    const {ctx,data,writes}=boot(initial);
    assert.equal(ctx.readDaysState().status,'empty');assert.equal(ctx.daysWriteBlocked(),false);assert.equal(ctx.loadDays().length,0);assert.deepEqual(writes,[]);
    ctx.upsertDay({date:'2026-12-28',meals:[]});assert.equal(JSON.parse(data.get(KEY)).length,1);assert.equal(ctx.readDaysState().status,'ok');
  }
});

test('contenu lisible : lecture et écriture inchangées',()=>{
  const {ctx,data,writes}=boot({[KEY]:FULL});
  assert.equal(ctx.readDaysState().status,'ok');assert.equal(JSON.stringify(ctx.loadDays()),FULL);assert.equal(ctx.getDay('2026-11-02').meals[0].k,600);assert.deepEqual(writes,[]);
  assert.equal(ctx.saveDays(ctx.loadDays()),true);assert.equal(data.get(KEY),FULL);
  ctx.upsertDay({date:'2026-11-03',meals:[]});assert.equal(JSON.parse(data.get(KEY)).length,3);
  ctx.deleteDay('2026-11-03');assert.equal(data.get(KEY),FULL);
  assert.equal(JSON.stringify(ctx.buildLocalSnapshot('default').days),FULL);
});

test('contenu illisible : aucune écriture, contenu brut intact',()=>{
  for(const bad of [BROKEN,'{"days":[]}','null','"abc"','42','[{"date":']){
    const {ctx,data,writes}=boot({[KEY]:bad,[SET]:'{"age":48}'});
    const s=ctx.readDaysState();assert.equal(s.status,'unreadable',bad);assert.equal(s.raw,bad);assert.equal(s.days.length,0);
    assert.equal(ctx.daysWriteBlocked(),true);assert.equal(ctx.daysWriteBlocked('default'),true);
    assert.equal(ctx.loadDays().length,0);assert.equal(ctx.getDay('2026-11-01'),null);
    assert.equal(ctx.saveDays([]),false);ctx.upsertDay({date:'2026-12-28',meals:[]});ctx.deleteDay('2026-11-01');ctx.deleteAllDays();
    assert.equal(ctx.importDaysFromText(JSON.stringify({days:[{date:'2026-10-01'}]})),false);
    assert.equal(ctx.writeSnapshotToLocal({profileId:'default',settings:{age:99},days:[]}),false);
    assert.equal(data.get(KEY),bad,bad);assert.equal(data.get(SET),'{"age":48}');assert.deepEqual(writes,[],bad);
    assert.equal(ctx.buildLocalSnapshot('default').days.length,0);
  }
});

test('l’état se lit par profil : un profil illisible ne bloque pas un profil sain',()=>{
  const B='secheapp.beta.days.v6',{ctx,data}=boot({[KEY]:BROKEN,[B]:FULL});
  assert.equal(ctx.readDaysState('beta').status,'ok');assert.equal(ctx.daysWriteBlocked('beta'),false);assert.equal(ctx.daysWriteBlocked('default'),true);
  ctx.active='beta';assert.equal(ctx.loadDays().length,2);ctx.upsertDay({date:'2026-11-03',meals:[]});assert.equal(JSON.parse(data.get(B)).length,3);assert.equal(data.get(KEY),BROKEN);
  ctx.active='default';ctx.upsertDay({date:'2026-11-03',meals:[]});assert.equal(data.get(KEY),BROKEN);
});

test('cloud : aucun appel quand le journal est illisible, appels normaux sinon',async()=>{
  const bad=boot({[KEY]:BROKEN});
  await bad.ctx.cloudPull();await bad.ctx.cloudPush();await bad.ctx.cloudSync();
  assert.deepEqual(bad.calls,[]);assert.equal(bad.data.get(KEY),BROKEN);assert.deepEqual(bad.writes,[]);
  const ok=boot({[KEY]:FULL});
  await ok.ctx.cloudPull();await ok.ctx.cloudPush();await ok.ctx.cloudSync();
  assert.deepEqual(ok.calls.filter(c=>c.upsert!==undefined),[{upsert:2},{upsert:2}]);assert.equal(ok.calls.filter(c=>c==='getUser').length,3);
  assert.equal(JSON.parse(ok.data.get(KEY)).length,2);
});
