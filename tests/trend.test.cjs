// v27.0.2 : fenêtre civile, écart sur jours appariés, signe de la projection, repas à 0 kcal.
const test=require('node:test');
const assert=require('node:assert/strict');
const D=require('../js/day-domain.js');
const end='2026-03-31';
const sp=k=>({energyExplicit:true,montreRaw:k,montreAdjusted:k});
const fixture=Array.from({length:14},(_,i)=>({date:'2026-03-'+(18+i),morningWeight:i<7?86:85.5,...sp(2550),meals:[{k:2000}]}));
test('sept dates civiles, pas les sept dernières saisies',()=>{
  assert.deepEqual(D.windowDays(end,[...fixture.slice(0,8),{date:'2026-04-01'}]).map(x=>x.date),['2026-03-25']);
  assert.equal(D.windowDays('2027-01-02',[{date:'2026-12-27'},{date:'2026-12-26'}]).length,1);
  assert.deepEqual(D.windowDays('2026-03-31',[{date:'2026-03-24'},{date:'2026-03-25'},{date:'2026-03-29'},{date:'2026-03-31'}]).map(x=>x.date),['2026-03-25','2026-03-29','2026-03-31']);
  assert.deepEqual(D.windowDays('pas-une-date',fixture),[]);
});
test('écart calculé jour par jour, jamais entre deux moyennes de dates différentes',()=>{
  const t=D.trend('2026-12-23',[{date:'2026-12-21',...sp(3200)},{date:'2026-12-22',meals:[{k:2100}]},{date:'2026-12-23',...sp(3000),meals:[{k:2500}]}]);
  assert.equal(t.defAvg,500);assert.equal(t.spendAvg,3100);assert.equal(t.eatAvg,2300);assert.equal(t.quality.paired,1);assert.equal(t.projWkKg,null);
  const none=D.trend(end,[{...fixture[9],meals:[]},{...fixture[10],energyExplicit:false}]);
  assert.equal(none.defAvg,null);assert.equal(none.spendAvg,2550);assert.equal(none.eatAvg,2000);
});
test('dépense non confirmée exclue, comme pour la charge D',()=>{
  const t=D.trend(end,fixture.map(d=>({...d,energyExplicit:false})));
  assert.equal(t.spendAvg,null);assert.equal(t.quality.spendDays,0);assert.equal(t.eatAvg,2000);assert.equal(t.projWkKg,null);
});
test('projection dès 5 jours comparables, négative quand on perd',()=>{
  assert.equal(D.trend(end,fixture).projWkKg,-0.5);
  assert.equal(D.trend(end,fixture.map(x=>({...x,meals:[{k:3100}]}))).projWkKg,0.5);
  const five=fixture.map((d,i)=>i>=12?{...d,energyExplicit:false}:d), four=fixture.map((d,i)=>i>=11?{...d,energyExplicit:false}:d);
  assert.equal(D.trend(end,five).quality.paired,5);assert.equal(D.trend(end,five).projWkKg,-0.5);
  assert.equal(D.trend(end,four).quality.paired,4);assert.equal(D.trend(end,four).projWkKg,null);assert.equal(D.trend(end,four).defAvg,550);
});
test('poids : 4 pesées cette semaine et 3 la précédente, même signe que la projection',()=>{
  const t=D.trend(end,fixture);
  assert.equal(t.realWkKg,-0.5);assert.equal(t.avg7,85.5);assert.ok(Math.abs(t.wkVar-(-0.5/86*100))<1e-9);
  assert.equal(D.trend(end,fixture.slice(5)).realWkKg,null);
  assert.equal(D.trend(end,fixture.slice(4)).realWkKg,-0.5);
  assert.equal(D.trend(end,fixture.slice(0,10)).realWkKg,null);
  assert.equal(D.trend(end,[]).n,0);
});
test('un repas à 0 kcal ne bloque rien ; seule une ligne incohérente est signalée',()=>{
  const coffee={name:'Café',k:0,p:0,c:0,f:0};
  const week=fixture.map(d=>({...d,meals:[...d.meals,coffee]}));
  assert.equal(D.trend(end,week).quality.paired,7);assert.equal(D.trend(end,week).eatAvg,2000);
  assert.equal(D.mealNeedsCheck(coffee),false);
  assert.equal(D.mealNeedsCheck({k:0,p:10}),true);
  assert.equal(D.mealNeedsCheck({k:120,p:0,c:0,f:0}),false);
});
