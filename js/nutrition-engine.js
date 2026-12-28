/* Moteur nutritionnel : cible énergétique, cibles P/L/G, restes du jour.
   Couche pure. Aucune lecture du DOM, du stockage ni de l'horloge ; les valeurs brutes des champs arrivent
   par un objet, les règles extérieures (plancher lipides, politique de ratio) par injection.
   Formules reprises à l'identique de compute() (v26.5), dans le même ordre d'opérations. */
(function(root){
  'use strict';
  const DayDomain = root.DayDomain || (typeof require === 'function' ? require('./day-domain.js') : null);

  const toNum = (v) => {
    const s = String(v ?? '').replace(',', '.').trim();
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : 0;
  };
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  /* Valeurs brutes des champs -> entrées du calcul. `raw` porte les chaînes telles que saisies. */
  function normalize(raw){
    const goalPctRaw = toNum(raw.goalPct);
    return {
      sex: raw.sex,
      age: toNum(raw.age),
      h: toNum(raw.height),
      w: toNum(raw.weight),
      montre: toNum(raw.montre),
      errPct: DayDomain.clampErrPct(toNum(raw.errPct)), // v27.0.19 (P1-2) : 0–50 %
      errMode: raw.errMode || 'conservative',
      dietMode: raw.dietMode || 'cut_standard',
      goalPctRaw,
      goalPct: clamp(goalPctRaw, 60, 130),
      protPerKg: Math.max(0, toNum(raw.protPerKg)),
      fatPerKg: Math.max(0, toNum(raw.fatPerKg)),
      fatFloorChosen: Math.max(0, toNum(raw.fatFloorGPerKg)),
      carbGuardEnabled: !!raw.carbGuardEnabled,
      lowCarbEnabled: !!raw.lowCarbEnabled,
      carbGoalKey: raw.carbGoal || 'off',
      carbGoal: raw.carbGoal,
      compromiseId: raw.compromiseId || '',
      lowCarbStep: raw.lowCarbStep,
      carbCapGPerKg: raw.carbCapGPerKg,
      ratioCP: raw.ratioCP
    };
  }

  /* Lipides effectifs (g/kg) : la valeur choisie, relevée au plancher saisi puis au plancher de l'objectif.
     `floorMin` est le minimum de l'objectif glucidique (0 ou absent s'il n'y en a pas). */
  function effectiveFat(input, floorMin){
    let fatPerKgEff = input.fatPerKg;
    if (input.dietMode !== 'custom') {
      if (input.fatFloorChosen > 0) fatPerKgEff = Math.max(fatPerKgEff, input.fatFloorChosen);
      if (floorMin > 0) fatPerKgEff = Math.max(fatPerKgEff, floorMin);
    }
    return fatPerKgEff;
  }

  /* Dépense ajustée, cible kcal, cibles P/L/G et contexte des plafonds.
     deps.ratioPolicy(ctx) -> {mode:'on'|'off'|'soft', effectiveRatio} ou null. Elle n'est interrogée que hors
     low-carb, comme dans compute(). */
  function plan(input, fatPerKgEff, deps){
    const { w, goalPct, protPerKg, carbGuardEnabled, lowCarbEnabled } = input;
    const { montreAdjusted, targetKcal } = DayDomain.energy(input.montre, input.errMode, input.errPct, goalPct);

    const targetP = protPerKg * w;
    const targetFbase = fatPerKgEff * w;
    const kcalFromPFbase = (targetP * 4) + (targetFbase * 9);
    const kcalLeftForCbase = targetKcal - kcalFromPFbase;
    const targetCraw = kcalLeftForCbase / 4;

    let targetC = targetCraw;
    let targetF = targetFbase;
    let carbCapGPerKg = 0;
    let ratioCP = 0;
    let carbCapGPerKgApplied = 0;
    let ratioCPApplied = 0;
    let capFromGkg = null;
    let capFromRatio = null;
    let carbCapG = null;
    let kcalRemaining = 0;
    let lowCarbKg = 0;
    let lowCarbImpossible = false;
    let ratioFloorGPerKg = 0;

    if (lowCarbEnabled) {
      // Low-carb : glucides fixés bas, les lipides complètent jusqu'à la cible kcal.
      lowCarbKg = Math.max(0, toNum(input.lowCarbStep));
      const targetClc = lowCarbKg * w;
      const fatNeeded = (targetKcal - (targetP * 4) - (targetClc * 4)) / 9;
      targetC = Math.max(0, targetClc);
      const fatMin = targetFbase;
      if (!Number.isFinite(fatNeeded)) {
        targetF = fatMin;
      } else if (fatNeeded >= fatMin) {
        targetF = fatNeeded;
      } else {
        // Incompatible avec la cible kcal et le plancher : plancher lipides conservé, les glucides prennent ce qui reste
        // (moins que le palier demandé, jamais plus). v27.0.19 : commentaire corrigé, calcul inchangé.
        lowCarbImpossible = true;
        targetF = fatMin;
        targetC = Math.max(0, (targetKcal - (targetP * 4) - (targetF * 9)) / 4);
      }
    } else {
      // Repères glucidiques : plafond en g/kg et/ou ratio glucides/protéines.
      carbCapGPerKg = Math.max(0, toNum(input.carbCapGPerKg));
      ratioCP = Math.max(0, toNum(input.ratioCP));
      ratioCPApplied = (!lowCarbEnabled && ratioCP > 0) ? ratioCP : 0;
      carbCapGPerKgApplied = carbGuardEnabled ? carbCapGPerKg : 0;

      const ratioPolicy = (deps && typeof deps.ratioPolicy === 'function')
        ? deps.ratioPolicy({
            compromiseId: input.compromiseId,
            carbGoal: input.carbGoal || '',
            ratioCP,
            targetP,
            weightKg: w,
            carbGuardEnabled,
            lowCarbEnabled
          })
        : null;
      if (ratioPolicy && ratioPolicy.mode === 'off') {
        ratioCPApplied = 0;
      } else if (ratioPolicy && ratioPolicy.mode === 'soft') {
        const eff = Math.max(0, toNum(ratioPolicy.effectiveRatio));
        if (eff > 0) ratioCPApplied = Math.max(ratioCPApplied || 0, eff);
      }

      if (carbCapGPerKgApplied > 0) capFromGkg = carbCapGPerKgApplied * w;
      if (ratioCPApplied > 0) capFromRatio = ratioCPApplied * targetP;
      /* v27.0.6 : le ratio ne fait plus descendre les glucides sous le bas de la fourchette de l'objectif.
         Le seuil (g/kg) est fourni par la politique de ratio ; sans seuil, rien ne change. */
      const floorGPerKg = ratioPolicy ? Math.max(0, toNum(ratioPolicy.minCapGPerKg)) : 0;
      if (capFromRatio != null && floorGPerKg > 0 && capFromRatio < floorGPerKg * w) {
        capFromRatio = floorGPerKg * w;
        ratioFloorGPerKg = floorGPerKg;
      }
      for (const v of [capFromGkg, capFromRatio]) {
        if (v != null && Number.isFinite(v) && v >= 0) {
          carbCapG = (carbCapG == null) ? v : Math.min(carbCapG, v);
        }
      }

      targetC = targetCraw;
      if (carbCapG != null) targetC = Math.min(targetCraw, carbCapG);
      targetC = Math.max(0, targetC);

      // Glucides plafonnés : les kcal libérées passent aux lipides pour tenir la cible.
      const kcalUsedWithCap = (targetP * 4) + (targetC * 4) + (targetFbase * 9);
      targetF = targetFbase;
      kcalRemaining = targetKcal - kcalUsedWithCap;
      if (kcalRemaining > 0) targetF = targetFbase + (kcalRemaining / 9);
    }

    return {
      montreAdjusted, targetKcal,
      targetP, targetFbase, kcalLeftForCbase, targetCraw, targetC, targetF,
      carbCapGPerKg, ratioCP, carbCapGPerKgApplied, ratioCPApplied,
      capFromGkg, capFromRatio, carbCapG, kcalRemaining, ratioFloorGPerKg,
      lowCarbKg, lowCarbImpossible,
      bmr: bmr(input.sex, w, input.h, input.age)
    };
  }

  /* Restes signés : cible moins consommé. Un dépassement est négatif. */
  function remaining(targets, eaten){
    return {
      k: targets.targetKcal - eaten.k,
      p: targets.targetP - eaten.p,
      c: targets.targetC - eaten.c,
      f: targets.targetF - eaten.f
    };
  }

  /* Métabolisme de base, Mifflin-St Jeor. */
  function bmr(sex, weightKg, heightCm, ageY){
    if (sex === 'M') return 10*weightKg + 6.25*heightCm - 5*ageY + 5;
    return 10*weightKg + 6.25*heightCm - 5*ageY - 161;
  }

  /* v27.0.13 : dépense journalière estimée sans montre = métabolisme de base × facteur de la journée habituelle,
     arrondie à 10 kcal. null si le type de journée est inconnu ou si le profil ne permet pas le calcul. */
  const DAY_KIND_FACTORS = Object.freeze({ sit: 1.2, move: 1.375, sport: 1.55 });
  function estimateSpend(sex, weightKg, heightCm, ageY, kind){
    const factor = Object.prototype.hasOwnProperty.call(DAY_KIND_FACTORS, kind) ? DAY_KIND_FACTORS[kind] : 0;
    if (!factor || !(weightKg > 0) || !(heightCm > 0) || !(ageY > 0)) return null;
    const value = Math.round(bmr(sex, weightKg, heightCm, ageY) * factor / 10) * 10;
    return value > 0 ? value : null;
  }

  /* Durée d'une nuit entre deux heures « HH:MM ». null si l'une des deux est illisible. */
  function sleepMinutes(bed, wake){
    if (!bed || !wake) return null;
    const [bh, bm] = String(bed).split(':').map(n => parseInt(n, 10));
    const [wh, wm] = String(wake).split(':').map(n => parseInt(n, 10));
    if (![bh, bm, wh, wm].every(n => Number.isFinite(n))) return null;
    let diff = (wh*60 + wm) - (bh*60 + bm);
    if (diff < 0) diff += 24*60; // nuit qui passe minuit
    return diff;
  }

  /* Valeur d'une portion à partir d'une valeur pour 100 g. */
  function portion(per100, grams){
    return per100 * grams / 100;
  }

  const api = Object.freeze({ toNum, clamp, normalize, effectiveFat, plan, remaining, bmr, sleepMinutes, portion, DAY_KIND_FACTORS, estimateSpend });
  root.NutritionEngine = api;
  if (typeof module === 'object') module.exports = api;
})(globalThis);
