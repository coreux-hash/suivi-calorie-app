/* v27.0.21 (lot 5 bis) : règle unique de la dépense du formulaire (DailyUI.bindSpend), avec un faux document. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const D=require('../js/day-domain.js');
const TODAY=D.today(),PAST='2025-03-04';
function run(day,date=TODAY,def='3500'){
  const fields={montre:{value:def},todaySpendEdit:{value:def},watchDefault:{value:def},dayDate:{value:date}},writes=[];
  const window={};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/daily-ui.js'),'utf8'),{window,DayDomain:D,Intl,
    document:{getElementById:id=>fields[id]||null,addEventListener(){}},getDay:d=>day&&day.date===d?day:undefined,
    upsertDay:d=>writes.push(d),saveProfileSettings:()=>writes.push('profil')});
  window.DailyUI.bindSpend();
  assert.deepEqual(writes,[],'aucune écriture');assert.equal(fields.watchDefault.value,def,'estimation par défaut intacte');
  assert.equal(fields.todaySpendEdit.value,fields.montre.value,'les deux champs disent la même chose');
  return Number(fields.montre.value);
}
test('aujourd\'hui, dépense confirmée : elle est gardée',()=>assert.equal(run({date:TODAY,montreRaw:3000,energyExplicit:true}),3000));
test('aujourd\'hui, dépense non confirmée : estimation par défaut',()=>{
  assert.equal(run({date:TODAY,montreRaw:3100,energyExplicit:false}),3500);
  assert.equal(run({date:TODAY,montreRaw:3100}),3500);
});
test('aujourd\'hui, journée absente ou sans dépense : estimation par défaut',()=>{
  assert.equal(run(null),3500);assert.equal(run({date:TODAY,meals:[]}),3500);
  assert.equal(run({date:TODAY,energyExplicit:true,montreRaw:0}),3500);
  assert.equal(run({date:TODAY,energyExplicit:true,montreAdjusted:2400}),3500,'chiffre brut absent : rien n\'est déduit');
});
test('journée passée : la dépense déjà notée est gardée, confirmée ou non',()=>{
  assert.equal(run({date:PAST,montreRaw:2800,energyExplicit:true},PAST),2800);
  assert.equal(run({date:PAST,montreRaw:2700,energyExplicit:false},PAST),2700);
  assert.equal(run({date:PAST,sport:{minutes:50}},PAST),3500);
});
