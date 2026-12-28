const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../js/nutrition-engine.js');
const golden = require('./fixtures/nutrition-golden.json');

/* Oracle : les valeurs enregistrées par compute() dans la v26.5 d'origine, relevées dans un navigateur
   (tests/fixtures/nutrition-golden.json). Le moteur pur doit rendre exactement les mêmes nombres. */
test('moteur : mêmes cibles et mêmes restes que compute() v26.5, à la décimale près', () => {
  assert.ok(golden.cases.length >= 100);
  for (const [index, c] of golden.cases.entries()) {
    const label = `cas ${index} ${JSON.stringify(c.raw)}`;
    const input = E.normalize(c.raw);
    const fat = E.effectiveFat(input, c.floorMin);
    let calls = 0;
    const plan = E.plan(input, fat, { ratioPolicy: () => { calls += 1; return c.policy; } });
    const rem = E.remaining(plan, c.stored.eaten);
    assert.equal(calls, c.policyCalls, label + ' : appels à la politique de ratio');
    assert.equal(input.goalPct, c.stored.goalPct, label);
    assert.equal(input.errPct, c.stored.errPct, label);
    assert.equal(input.errMode, c.stored.errMode, label);
    assert.equal(input.dietMode, c.stored.dietMode, label);
    assert.equal(fat, c.stored.fatPerKgEff, label + ' : lipides effectifs');
    for (const key of ['montreAdjusted', 'targetKcal', 'targetP', 'targetC', 'targetF', 'targetCraw', 'carbCapGPerKg', 'ratioCP', 'bmr']) {
      assert.equal(plan[key], c.stored[key], `${label} : ${key}`);
    }
    assert.deepEqual(rem, c.stored.remaining, label + ' : restes');
    assert.deepEqual({ montreAdjusted: plan.montreAdjusted, targetKcal: plan.targetKcal, remK: rem.k, remP: rem.p, remC: rem.c, remF: rem.f },
      { montreAdjusted: c.balance.montreAdjusted, targetKcal: c.balance.targetKcal, remK: c.balance.remK, remP: c.balance.remP, remC: c.balance.remC, remF: c.balance.remF }, label + ' : dayBalance');
  }
});

test('moteur : la matrice couvre low-carb, plafonds, ratio on / soft / off', () => {
  const modes = new Set(golden.cases.map(c => c.policy && c.policy.mode));
  for (const mode of ['on', 'soft', 'off']) assert.ok(modes.has(mode), 'politique ' + mode);
  assert.ok(golden.cases.some(c => c.raw.lowCarbEnabled));
  assert.ok(golden.cases.some(c => c.raw.carbGuardEnabled && c.stored.targetC < c.stored.targetCraw), 'plafond qui mord');
  assert.ok(golden.cases.some(c => c.raw.dietMode === 'custom'));
});

test('moteur : saisie normalisée hors DOM', () => {
  const n = E.normalize({ sex: 'F', age: '33', height: '165', weight: '61,5', montre: ' 2400 ', goalPct: '155', errPct: '-3', protPerKg: 'abc', fatPerKg: '1', fatFloorGPerKg: undefined, carbGuardEnabled: 1, lowCarbEnabled: 0 });
  assert.equal(n.w, 61.5);
  assert.equal(n.montre, 2400);
  assert.equal(n.goalPctRaw, 155);
  assert.equal(n.goalPct, 130);
  assert.equal(n.errPct, 0);
  assert.equal(n.protPerKg, 0);
  assert.equal(n.fatFloorChosen, 0);
  assert.equal(n.errMode, 'conservative');
  assert.equal(n.dietMode, 'cut_standard');
  assert.equal(n.carbGoalKey, 'off');
  assert.equal(n.carbGuardEnabled, true);
  assert.equal(n.lowCarbEnabled, false);
  assert.equal(E.normalize({ goalPct: '40' }).goalPct, 60);
});

test('moteur : lipides effectifs', () => {
  const base = { fatPerKg: 0.7, fatFloorChosen: 0.9, dietMode: 'cut_standard' };
  assert.equal(E.effectiveFat(base, 0.8), 0.9);
  assert.equal(E.effectiveFat({ ...base, fatFloorChosen: 0 }, 1), 1);
  assert.equal(E.effectiveFat({ ...base, fatFloorChosen: 0 }, undefined), 0.7);
  assert.equal(E.effectiveFat({ ...base, dietMode: 'custom' }, 1), 0.7, 'mode personnalisé : aucun plancher imposé');
});

test('moteur : low-carb incompatible, le plancher lipides tient et les glucides remontent', () => {
  const input = E.normalize({ sex: 'M', age: '40', height: '180', weight: '80', montre: '2000', errPct: '0', goalPct: '100', protPerKg: '2', fatPerKg: '1.5', lowCarbEnabled: true, lowCarbStep: '1' });
  const plan = E.plan(input, 1.5, {});
  // 2000 kcal ; P 160 g = 640 ; glucides 80 g = 320 ; lipides nécessaires (2000-640-320)/9 = 115,6 g < plancher 120 g.
  assert.equal(plan.lowCarbImpossible, true);
  assert.equal(plan.targetF, 120);
  assert.equal(plan.targetC, (2000 - 640 - 1080) / 4);
  assert.equal(plan.targetP * 4 + plan.targetC * 4 + plan.targetF * 9, 2000);
});

test('moteur : plafond glucidique, les kcal libérées passent aux lipides', () => {
  const input = E.normalize({ sex: 'M', age: '40', height: '180', weight: '80', montre: '3000', errPct: '0', goalPct: '100', protPerKg: '2', fatPerKg: '1', carbGuardEnabled: true, carbCapGPerKg: '3', ratioCP: '0' });
  const plan = E.plan(input, 1, { ratioPolicy: () => null });
  assert.equal(plan.targetCraw, (3000 - 640 - 720) / 4);
  assert.equal(plan.carbCapG, 240);
  assert.equal(plan.targetC, 240);
  assert.equal(plan.kcalRemaining, 3000 - (640 + 960 + 720));
  assert.equal(plan.targetF, 80 + (3000 - 2320) / 9);
});

test('moteur : politique de ratio off et soft', () => {
  const raw = { sex: 'M', age: '40', height: '180', weight: '80', montre: '3000', errPct: '0', goalPct: '100', protPerKg: '2', fatPerKg: '1', carbGuardEnabled: false, carbCapGPerKg: '0', ratioCP: '1' };
  const input = E.normalize(raw);
  const on = E.plan(input, 1, { ratioPolicy: () => ({ mode: 'on', effectiveRatio: 1 }) });
  assert.equal(on.ratioCPApplied, 1);
  assert.equal(on.carbCapG, 160);
  const off = E.plan(input, 1, { ratioPolicy: () => ({ mode: 'off', effectiveRatio: 0 }) });
  assert.equal(off.ratioCPApplied, 0);
  assert.equal(off.carbCapG, null);
  assert.equal(off.targetC, off.targetCraw);
  const soft = E.plan(input, 1, { ratioPolicy: () => ({ mode: 'soft', effectiveRatio: 2.2 }) });
  assert.equal(soft.ratioCPApplied, 2.2);
  assert.equal(soft.carbCapG, 2.2 * 160);
  const seen = [];
  E.plan(input, 1, { ratioPolicy: (ctx) => { seen.push(ctx); return null; } });
  assert.deepEqual(seen, [{ compromiseId: '', carbGoal: '', ratioCP: 1, targetP: 160, weightKg: 80, carbGuardEnabled: false, lowCarbEnabled: false }]);
});

test('moteur : métabolisme de base, nuit et portion', () => {
  assert.equal(E.bmr('M', 86, 182, 48), 10 * 86 + 6.25 * 182 - 5 * 48 + 5);
  assert.equal(E.bmr('F', 61, 165, 33), 10 * 61 + 6.25 * 165 - 5 * 33 - 161);
  assert.equal(E.sleepMinutes('23:10', '06:30'), 440);
  assert.equal(E.sleepMinutes('01:00', '08:15'), 435);
  assert.equal(E.sleepMinutes('', '06:30'), null);
  assert.equal(E.sleepMinutes('aa:bb', '06:30'), null);
  assert.equal(E.portion(62, 250), 155);
});

test('moteur : aucune dépendance au DOM ni au stockage', () => {
  const source = require('node:fs').readFileSync(require.resolve('../js/nutrition-engine.js'), 'utf8');
  assert.doesNotMatch(source, /document\.|getElementById|querySelector|localStorage|sessionStorage|window\./);
});

/* v27.0.13 : dépense estimée sans montre. */
test('moteur : estimation sans montre selon la journée habituelle', () => {
  // homme, 30 ans, 70 kg, 175 cm : métabolisme de base 1 648,75
  assert.equal(E.estimateSpend('M', 70, 175, 30, 'sit'), 1980);
  assert.equal(E.estimateSpend('M', 70, 175, 30, 'move'), 2270);
  assert.equal(E.estimateSpend('M', 70, 175, 30, 'sport'), 2560);
  // femme, mêmes mesures : 1 482,75
  assert.equal(E.estimateSpend('F', 70, 175, 30, 'move'), 2040);
  assert.deepEqual(E.DAY_KIND_FACTORS, { sit: 1.2, move: 1.375, sport: 1.55 });
});
test('moteur : estimation sans montre refusée si le type ou le profil manque', () => {
  for (const kind of ['', 'none', 'toString', undefined, null]) assert.equal(E.estimateSpend('M', 70, 175, 30, kind), null);
  assert.equal(E.estimateSpend('M', 0, 175, 30, 'move'), null);
  assert.equal(E.estimateSpend('M', 70, 0, 30, 'move'), null);
  assert.equal(E.estimateSpend('M', 70, 175, 0, 'move'), null);
  assert.equal(E.estimateSpend('F', 20, 100, 90, 'sit'), 260); // valeurs extrêmes : 214 × 1,2 arrondi à 10
});
