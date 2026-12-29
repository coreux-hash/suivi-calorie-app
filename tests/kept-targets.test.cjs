/* v27.0.20 (P1-1) : cibles enregistrées d'une journée, gardées telles quelles hors d'aujourd'hui. */
const test=require('node:test');
const assert=require('node:assert/strict');
const D=require('../js/day-domain.js');
const full={date:'2026-12-20',targetKcal:1870,targetP:100,targetC:255,targetF:50,targetCraw:255,bmr:1448.75,protPerKg:2};

test('journée complète : les cibles enregistrées sont rendues à l\'identique',()=>{
  assert.deepEqual(D.keptTargets(full),{targetKcal:1870,targetP:100,targetC:255,targetF:50,targetCraw:255,bmr:1448.75});
});
test('glucides bruts et métabolisme absents : non déduits',()=>{
  const {targetCraw,bmr,...old}=full;
  assert.deepEqual(D.keptTargets(old),{targetKcal:1870,targetP:100,targetC:255,targetF:50});
});
test('une cible manquante, nulle en kcal, négative ou illisible : rien à garder',()=>{
  for(const k of ['targetKcal','targetP','targetC','targetF']){
    const {[k]:_,...rest}=full;
    assert.equal(D.keptTargets(rest),null,k+' absent');
    assert.equal(D.keptTargets({...full,[k]:null}),null,k+' nul');
    assert.equal(D.keptTargets({...full,[k]:'100'}),null,k+' en texte');
    assert.equal(D.keptTargets({...full,[k]:NaN}),null,k+' illisible');
    assert.equal(D.keptTargets({...full,[k]:-1}),null,k+' négatif');
  }
  assert.equal(D.keptTargets({...full,targetKcal:0}),null);
  assert.equal(D.keptTargets({...full,targetKcal:-595}),null,'journée à dépense négative d\'avant la 27.0.19');
});
test('anciens formats et absence de journée : rien à garder',()=>{
  for(const d of [null,undefined,{},{date:'2024-03-01',eaten:{k:1800,p:120,c:200,f:60}},{date:'2024-03-01',sport:{minutes:50,kcal:0}},{date:'2024-03-01',targetKcal:1900}])
    assert.equal(D.keptTargets(d),null);
});
test('cibles gardées puis repas corrigé : le reste suit le consommé, les cibles ne bougent pas',()=>{
  const day={...full,meals:[{k:600,p:40,c:70,f:15},{k:500,p:30,c:60,f:12}]};
  const out=D.withTotals(day);
  assert.deepEqual(out.eaten,{k:1100,p:70,c:130,f:27});
  assert.deepEqual(out.remaining,{k:770,p:30,c:125,f:23});
  assert.deepEqual(D.keptTargets(out),D.keptTargets(full));
});
test('ancien format sans cibles : le total se recalcule, aucun reste n\'est inventé',()=>{
  const out=D.withTotals({date:'2024-03-01',meals:[{k:500,p:30,c:60,f:12}]});
  assert.deepEqual(out.remaining,{});
  assert.equal(D.keptTargets(out),null);
});
