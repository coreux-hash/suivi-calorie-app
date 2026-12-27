// v27.0.6 : le ratio glucides/protéines ne descend plus sous le bas de la fourchette de l'objectif.
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../js/nutrition-engine.js');
const base={sex:'M',age:49,height:182,weight:85,montre:3465,errPct:20,errMode:'none',dietMode:'cut_standard',goalPct:85,protPerKg:2,fatPerKg:.9,fatFloorGPerKg:.9,carbGoal:'dry_sport',carbGuardEnabled:true,carbCapGPerKg:3.5,ratioCP:1.1};
const plan=(raw,policy)=>{const i=E.normalize({...base,...raw});return E.plan(i,E.effectiveFat(i,0),policy?{ratioPolicy:()=>policy}:undefined)};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`);
test('sans seuil, le ratio plafonne comme avant',()=>{
  const t=plan({}, {mode:'on',effectiveRatio:1.1});
  close(t.targetC,1.1*170);assert.equal(t.ratioFloorGPerKg,0);
  close(plan({}).targetC,1.1*170);
});
test('avec seuil, le ratio remonte au bas de la fourchette, pas au plafond choisi',()=>{
  const t=plan({}, {mode:'on',effectiveRatio:1.1,minCapGPerKg:3});
  close(t.targetC,3*85);assert.equal(t.ratioFloorGPerKg,3);close(t.capFromGkg,3.5*85);
  close(t.targetP*4+t.targetC*4+t.targetF*9,t.targetKcal);
});
test('un ratio déjà au-dessus du seuil n’est pas modifié',()=>{
  const t=plan({}, {mode:'soft',effectiveRatio:2.2,minCapGPerKg:3});
  close(t.targetC,3.5*85);assert.equal(t.ratioFloorGPerKg,0);
});
test('ratio coupé, low-carb et cible kcal trop basse : le seuil ne force rien',()=>{
  close(plan({}, {mode:'off',effectiveRatio:0,minCapGPerKg:3}).targetC,3.5*85);
  close(plan({lowCarbEnabled:true,lowCarbStep:1.5}, {mode:'on',effectiveRatio:1.1,minCapGPerKg:3}).targetC,1.5*85);
  const low=plan({montre:1800}, {mode:'on',effectiveRatio:1.1,minCapGPerKg:3});
  assert.ok(low.targetC<3*85);close(low.targetC,low.targetCraw);
});
