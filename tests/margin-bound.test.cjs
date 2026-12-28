/* v27.0.19 (P1-2) : marge bornée à 0–50 % dans DayDomain.energy et NutritionEngine.normalize.
   (P1-4) : le cas low-carb impossible garde les mêmes nombres ; seul le texte affiché change (contrôlé dans verification-2719). */
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../js/day-domain.js');
const E = require('../js/nutrition-engine.js');
const golden = require('./fixtures/nutrition-golden.json');

test('borne de la marge : 0 à 50 %', () => {
  assert.equal(D.ERR_PCT_MAX, 50);
  for (const [value, kept] of [[0, 0], [20, 20], [50, 50], [50.5, 50], [100, 50], [120, 50], [-3, 0], ['', 0], [null, 0], [undefined, 0], ['abc', 0], [NaN, 0], [Infinity, 0], ['35', 35]]) {
    assert.equal(D.clampErrPct(value), kept, JSON.stringify(value));
  }
});

test('dépense retenue : jamais négative ni nulle, dans les trois modes', () => {
  const factor = { conservative: (x) => 1 - x / 100, optimistic: (x) => 1 + x / 100, none: () => 1 };
  for (const mode of Object.keys(factor)) for (const [pct, kept] of [[0, 0], [50, 50], [100, 50], [120, 50], ['', 0], [1000, 50]]) {
    const r = D.energy(3500, mode, pct, 85);
    assert.equal(r.montreAdjusted, 3500 * factor[mode](kept), mode + ' ' + pct);
    assert.equal(r.targetKcal, r.montreAdjusted * 0.85);
    assert.ok(r.montreAdjusted > 0 && r.targetKcal > 0);
  }
  // le constat de l'audit : Polar, marge retirée, 3 500 kcal, 120 %
  assert.deepEqual(D.energy(3500, 'conservative', 120, 85), { montreAdjusted: 1750, targetKcal: 1487.5 });
});

test('normalize : la marge sort bornée, le reste est inchangé', () => {
  const raw = { sex: 'M', age: '30', height: '175', weight: '70', montre: '3500', errMode: 'conservative', goalPct: '85', protPerKg: '2', fatPerKg: '0.9', fatFloorGPerKg: '0.9' };
  for (const [errPct, kept] of [['0', 0], ['50', 50], ['100', 50], ['120', 50], ['', 0], ['-4', 0], ['12,5', 12.5]]) assert.equal(E.normalize({ ...raw, errPct }).errPct, kept);
  const a = E.normalize({ ...raw, errPct: '120' }), b = E.normalize({ ...raw, errPct: '50' });
  assert.deepEqual(a, b);
  const plan = E.plan(a, E.effectiveFat(a, 0), {});
  assert.equal(plan.montreAdjusted, 1750);
  assert.equal(plan.targetKcal, 1487.5);
});

test('aucun jeu de référence ne dépasse la borne : les 117 jeux ne sont pas touchés par elle', () => {
  assert.equal(golden.cases.length, 117);
  for (const c of golden.cases) assert.ok(c.stored.errPct >= 0 && c.stored.errPct <= D.ERR_PCT_MAX);
});

test('low-carb impossible : nombres inchangés (70 kg, 1 400 kcal, 140 g P, 63 g L)', () => {
  const input = E.normalize({ sex: 'M', age: '30', height: '175', weight: '70', montre: '1400', errPct: '0', errMode: 'none', goalPct: '100', protPerKg: '2', fatPerKg: '0.9', fatFloorGPerKg: '0.9', lowCarbEnabled: true, lowCarbStep: '1.5' });
  const plan = E.plan(input, E.effectiveFat(input, 0), {});
  assert.equal(plan.targetKcal, 1400);
  assert.equal(plan.targetP, 140);
  assert.ok(Math.abs(plan.targetF - 63) < 1e-9);
  assert.ok(Math.abs(plan.targetC - 68.25) < 1e-9);
  assert.equal(plan.lowCarbImpossible, true);
  assert.ok(Math.abs(plan.lowCarbKg * input.w - 105) < 1e-9);
  assert.ok(plan.targetC < plan.lowCarbKg * input.w, 'il reste moins que demandé, jamais plus');
});
