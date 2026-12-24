const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const appRoot = path.resolve(__dirname, '..');
const memory = new Map();
globalThis.localStorage = {
  getItem: (key) => (memory.has(key) ? memory.get(key) : null),
  setItem: (key, value) => { memory.set(key, String(value)); },
  removeItem: (key) => { memory.delete(key); }
};
const S = require('../js/app-storage.js');

test('stockage : les clés sont celles des versions précédentes, au caractère près', () => {
  assert.equal(S.keys.terms, 'termsAccepted_v1');
  assert.equal(S.keys.profiles, 'secheapp.profiles.v1');
  assert.equal(S.keys.activeProfile, 'secheapp.activeProfile.v1');
  assert.equal(S.keys.activeTab, 'secheapp.ui.activeTab');
  assert.equal(S.keys.cloudSyncMeta, 'nutriapp.cloudsync.meta.v1');
  assert.equal(S.keys.days('default'), 'secheapp.default.days.v6');
  assert.equal(S.keys.settings('beta'), 'secheapp.beta.settings.v2');
  assert.equal(S.keys.loadOnboarding('beta'), 'secheapp.beta.loadOnboarding.v1');
  assert.equal(S.keys.loadOnboardingSession('beta'), 'secheapp.beta.loadOnboarding.v1.newSession');
  assert.equal(S.keys.customCompromises('default', 'v1'), 'secheapp.default.customCompromises.v1');
  assert.equal(S.keys.forgottenMeals('default'), 'secheapp.default.forgottenMeals.v1');
  assert.equal(S.keys.hiddenNutriRecipes('default'), 'secheapp.default.hiddenNutriRecipes.v1');
  assert.equal(S.keys.settings('default') + S.keys.ratioCPFreeSuffix, 'secheapp.default.settings.v2.ratioCP_free');
  assert.equal(S.keys.ratioCPFreeFallback, 'ratioCP_free');
  assert.ok(Object.isFrozen(S.keys));
});

test('stockage : lecture, écriture et suppression transmises telles quelles', () => {
  assert.equal(S.get('absent'), null);
  S.set(S.keys.days('default'), '[{"date":"2026-12-24"}]');
  assert.equal(memory.get('secheapp.default.days.v6'), '[{"date":"2026-12-24"}]');
  assert.equal(S.get(S.keys.days('default')), '[{"date":"2026-12-24"}]');
  S.remove(S.keys.days('default'));
  assert.equal(S.get(S.keys.days('default')), null);
});

test('stockage : une exception de localStorage remonte à l’appelant', () => {
  const original = globalThis.localStorage.setItem;
  globalThis.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  assert.throws(() => S.set('x', '1'), /QuotaExceededError/);
  globalThis.localStorage.setItem = original;
});

function scripts(directory){
  return fs.readdirSync(directory, { withFileTypes:true }).flatMap(entry => {
    const target = path.join(directory, entry.name);
    return entry.isDirectory() ? scripts(target) : (target.endsWith('.js') ? [target] : []);
  });
}

test('architecture : localStorage n’est atteint que par AppStorage et par le pont NutriApp', () => {
  /* Le pont NutriApp reçoit son stockage en argument (lecture seule des clés nutriapp.*) ;
     phase6-meal-suggest.js le lui transmet. Partout ailleurs, passage obligé par AppStorage. */
  const allowed = new Set(['js/app-storage.js', 'js/phase6/phase6-nutriapp-bridge.js', 'js/phase6/phase6-meal-suggest.js']);
  for (const file of scripts(path.join(appRoot, 'js'))) {
    const rel = path.relative(appRoot, file).split(path.sep).join('/');
    if (allowed.has(rel)) continue;
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /localStorage/, rel);
  }
});

test('architecture : les couches pures ne lisent ni le DOM ni le stockage', () => {
  for (const rel of ['js/day-domain.js', 'js/nutrition-engine.js', 'js/legacy/legacy-app-state-navigation.js']) {
    assert.doesNotMatch(fs.readFileSync(path.join(appRoot, rel), 'utf8'), /getElementById|querySelector|localStorage|sessionStorage/, rel);
  }
  assert.doesNotMatch(fs.readFileSync(path.join(appRoot, 'js/app-storage.js'), 'utf8'), /getElementById|querySelector|document\./);
});

test('architecture : les couches pures sont chargées avant tout script qui les utilise', () => {
  const html = fs.readFileSync(path.join(appRoot, 'index.html'), 'utf8');
  const order = Array.from(html.matchAll(/<script src="\.\/(js\/[^"?]+)/g), match => match[1]);
  assert.deepEqual(order.slice(0, 4), ['js/app-storage.js', 'js/viewport.js', 'js/day-domain.js', 'js/nutrition-engine.js']);
});

test('architecture : compute() ne lit les champs du moteur qu’à travers readComputeFields()', () => {
  const source = fs.readFileSync(path.join(appRoot, 'js/legacy/legacy-engine-core.js'), 'utf8');
  const body = source.slice(source.indexOf('function compute('), source.indexOf('// 5) Restes'));
  for (const id of ['sex', 'age', 'height', 'montre', 'errPct', 'errMode', 'protPerKg', 'fatPerKg', 'fatFloorGPerKg', 'carbGuardEnabled', 'lowCarbEnabled', 'lowCarbStep', 'carbCapGPerKg', 'compromiseSelect']) {
    assert.doesNotMatch(body, new RegExp('\\$\\("' + id + '"\\)'), id);
  }
  assert.match(source, /NutritionEngine\.normalize\(readComputeFields\(\)\)/);
  assert.match(source, /NutritionEngine\.plan\(input, fatPerKgEff, \{ ratioPolicy \}\)/);
});
