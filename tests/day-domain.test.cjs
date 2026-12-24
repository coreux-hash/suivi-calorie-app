const test=require('node:test');
const assert=require('node:assert/strict');
const D=require('../js/day-domain.js');
const meal={id:'a',k:500,p:30,c:50,f:15};
const older={date:'2026-12-01',updatedAt:'2026-12-01',meals:[meal]};
const latest={...older,updatedAt:'2026-12-02',meals:[],targetKcal:2210};
test('Jour civil belge, hiver, été et fin de mois',()=>{
 const tz=process.env.TZ;
 try{
  process.env.TZ='Europe/Brussels';
  for(const [stamp,day] of [['2026-12-23T23:30Z','2026-12-24'],['2026-06-30T22:30Z','2026-07-01'],['2026-06-30T21:59Z','2026-06-30'],['2026-12-31T23:30Z','2027-01-01']])assert.equal(D.today(new Date(stamp)),day);
 }finally{if(tz)process.env.TZ=tz;else delete process.env.TZ}
});
test('Montre, repas et activité restent indépendants',()=>{
 const d={montreAdjusted:2600,meals:[meal]};
 assert.equal(D.facts(d).sport,false);assert.equal(D.facts(d).spend,false);
 assert.equal(D.facts({...d,energyExplicit:true}).sport,false);
 assert.equal(D.facts({sportSessions:[{minutes:45}]}).sport,true);
 assert.equal(D.facts({sport:{minutes:30}}).sport,true);
});
test('Présence de données sans repas',()=>{
 for(const item of [{morningWeight:80},{fatPct:15},{sleep:{minutes:410}},{energyExplicit:true,montreRaw:1800},{diabGlucose:[{mgdl:100}]}])assert.ok(D.facts(item).recorded);
 for(const item of [{},{montreRaw:2500},{energyExplicit:false,montreRaw:2500},{diabSettings:{unit:'mgdl'}}])assert.equal(D.facts(item).recorded,false);
});
test('Cible corrigée et solde recalculé',()=>{
 assert.equal(D.energy(2600,'conservative',0,85).targetKcal,2210);
 assert.equal(D.energy(3000,'conservative',10,80).targetKcal,2160);
 assert.ok(Math.abs(D.energy(3000,'optimistic',10,80).targetKcal-2640)<1e-9);
 assert.equal(D.withTotals({...older,targetKcal:2210}).remaining.k,1710);
});
test('Ancienne sauvegarde, suppression et égalité',()=>{
 for(const [x,y] of [[older,latest],[latest,older],[latest,{...older,updatedAt:latest.updatedAt}]]){
  const merged=D.reconcile(x,y);assert.deepEqual(merged.meals,[]);assert.equal(merged.eaten.k,0);assert.equal(merged.remaining.k,2210);
 }
});
test('Ajouts concurrents, suppression et réimportation',()=>{
 const a={...older,removedMealIds:[],meals:[meal,{id:'b',k:220}]};
 const b={...latest,removedMealIds:['a'],meals:[{id:'c',k:100}]};
 const out=D.reconcile(a,b);assert.equal(out.eaten.k,320);assert.equal(out.remaining.k,1890);
 assert.deepEqual(D.reconcile(out,b),out);
 assert.deepEqual(D.reconcile(out,a),out);
});
test('Repas sans identifiant et doublons légitimes conservés',()=>{
 const d={...latest,meals:[{k:160},{k:160}]};
 assert.equal(D.reconcile(d,older).eaten.k,320);
});
