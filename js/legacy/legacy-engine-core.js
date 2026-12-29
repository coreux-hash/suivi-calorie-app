/* Extracted from legacy-engine-compute.js — compute engine */
/* v27.0.19 (P1-4) : low-carb impossible = protéines et lipides minimums laissent moins de glucides que le palier demandé.
   Grammes entiers ; une décimale si les deux arrondis coïncident. */
function lowCarbShortfallText(targetC, askedC) {
  const whole = Math.round(targetC) !== Math.round(askedC);
  const g = (v) => whole ? String(Math.round(v)) : (Math.round(v * 10) / 10).toFixed(1).replace(".", ",");
  return `Avec ces minimums, il reste ${g(targetC)} g de glucides sur les ${g(askedC)} demandés.`;
}
function updateCarbCalcPanel(ctx){
  const rawEl = $("carbCalcRawG");
  const capEl = $("carbCalcCapG");
  const capKgEl = $("carbCalcCapKg");
  const srcEl = $("carbCalcCapSrc");
  const stEl  = $("carbCalcStatus");
  if (!rawEl || !capEl || !stEl) return;

  const w = Math.max(0, toNum($("weight")?.value));
  const goalRaw = $("carbGoal")?.value || "none";
  const goalKey = (typeof normCarbGoalKey === "function") ? normCarbGoalKey(goalRaw) : goalRaw;

  // Ranges "objectif" (g/kg/j) : sert à contextualiser le plafond choisi (cap g/kg)
  const GOAL_RANGES = {
    strict:   { min: 2.0,  max: 3.0,  label: "Sèche stricte" },
    sport:    { min: 3.0,  max: 4.0,  label: "Sèche modérée" },
    recomp:   { min: 4.0,  max: 5.0,  label: "Recomposition" },
    maintain: { min: 4.0,  max: 6.0,  label: "Maintien actif" },
    volume:   { min: 6.0,  max: 8.0,  label: "Endurance / volume" },
    endurance:{ min: 6.0,  max: 8.0,  label: "Endurance / volume" }, // compat ancienne clé
    carbload: { min: 8.0,  max: 12.0, label: "Carb-loading" }
  };
  const gr = GOAL_RANGES[goalKey] || null;

  const targetCraw = ctx?.targetCraw;
  const targetC    = ctx?.targetC;
  const lowCarbEnabled    = !!ctx?.lowCarbEnabled;
  const lowCarbImpossible = !!ctx?.lowCarbImpossible;

  rawEl.textContent = (Number.isFinite(targetCraw) ? String(round(targetCraw, 1)) : "—");

  // Low-carb : on sort volontairement du modèle "plafond"
  if (lowCarbEnabled){
    capEl.textContent = (Number.isFinite(targetC) ? String(round(targetC, 1)) : "—");
    if (capKgEl){
      const kg = (w > 0 && Number.isFinite(targetC)) ? (targetC / w) : NaN;
      capKgEl.textContent = (w > 0 && Number.isFinite(kg)) ? ` (${round(kg, 2)} g/kg)` : "";
    }
    if (srcEl) srcEl.textContent = " (low-carb)";
    stEl.textContent = lowCarbImpossible
      ? lowCarbShortfallText(targetC, toNum(ctx?.lowCarbKg) * w)
      : "Low-carb : glucides plafonnés, lipides ajustés.";
    return;
  }

  const carbCapG = ctx?.carbCapG;                 // cap effectif final en g/j
  const capFromGkg   = ctx?.capFromGkg;           // g/j (si repères ON et cap g/kg)
  const capFromRatio = ctx?.capFromRatio;         // g/j (si ratio actif)
  const carbCapGPerKgApplied = ctx?.carbCapGPerKgApplied || 0; // g/kg/j réellement pris en compte
  const ratioCPApplied       = ctx?.ratioCPApplied || 0;       // ratio réellement pris en compte
  const ratioFloorGPerKg     = ctx?.ratioFloorGPerKg || 0;     // v27.0.6 : bas de fourchette qui a remplacé le ratio

  // Pas de plafond actif => aucune limitation : glucides = calories restantes (après P+F)
  if (!(Number.isFinite(carbCapG) && carbCapG > 0)){
    capEl.textContent = "—";
    if (capKgEl) capKgEl.textContent = "";
    if (srcEl) srcEl.textContent = "";
    // Contexte : si un objectif est sélectionné mais repères OFF, on le rappelle
    const goalLine = (gr && w > 0 && Number.isFinite(toNum($("carbCapGPerKg")?.value)))
      ? `Objectif ${gr.label} : ${gr.min.toFixed(1)}–${gr.max.toFixed(1)} g/kg/j (plafond non appliqué si repères OFF).`
      : "";
    stEl.textContent =
      "Aucun plafond actif : les glucides sont déterminés par les calories restantes après protéines et lipides."
      + (goalLine ? "\n" + goalLine : "");
    return;
  }

  capEl.textContent = String(round(carbCapG, 1));
  if (capKgEl){
    const kg = (w > 0 && Number.isFinite(carbCapG)) ? (carbCapG / w) : NaN;
    capKgEl.textContent = (w > 0 && Number.isFinite(kg)) ? ` (${round(kg, 2)} g/kg)` : "";
  }

  // Source(s) du cap effectif (g/kg et/ou ratio). On affiche ceux qui « mordent » réellement.
  const srcs = [];
  const eps = 0.06; // tolérance d'arrondi (g)
  if (Number.isFinite(capFromGkg) && Math.abs(carbCapG - capFromGkg) <= eps && carbCapGPerKgApplied > 0){
    srcs.push(`${round(carbCapGPerKgApplied, 1)} g/kg`);
  }
  if (Number.isFinite(capFromRatio) && Math.abs(carbCapG - capFromRatio) <= eps && ratioCPApplied > 0){
    const sameAsGkg = ratioFloorGPerKg > 0 && Math.abs(ratioFloorGPerKg - carbCapGPerKgApplied) < 1e-9 && srcs.length > 0;
    if (ratioFloorGPerKg > 0) { if (!sameAsGkg) srcs.push(`bas de la fourchette ${round(ratioFloorGPerKg, 1)} g/kg`); }
    else srcs.push(`ratio ${round(ratioCPApplied, 2)}`);
  }
  if (srcEl) srcEl.textContent = srcs.length ? ` (${srcs.join(" ; ")})` : "";

  // Statut : le plafond ne fait baisser les glucides que s'il est < aux glucides "bruts"
  const isBinding = (Number.isFinite(targetCraw) && targetCraw > (carbCapG + eps));
  const bindLine = isBinding
    ? "Plafond actif : Les glucides sont limités (les calories restantes basculent vers les lipides)."
    : "Plafond non bloquant : Les glucides calculés sont déjà sous le repère fixé.";

  // Contexte objectif : où se situe ton plafond g/kg dans la plage de l’objectif
  let goalLine = "";
  if (gr && w > 0){
    const capKgNow = (carbCapGPerKgApplied > 0) ? carbCapGPerKgApplied : toNum($("carbCapGPerKg")?.value);
    if (Number.isFinite(capKgNow) && capKgNow > 0){
      const capGNow = capKgNow * w;
      goalLine =
        `Objectif ${gr.label} : ${gr.min.toFixed(1)}–${gr.max.toFixed(1)} g/kg/j. ` +
        `Plafond choisi : ${round(capKgNow, 1)} g/kg (≈ ${Math.round(capGNow)} g/j).`;
    } else {
      goalLine = `Objectif ${gr.label} : ${gr.min.toFixed(1)}–${gr.max.toFixed(1)} g/kg/j.`;
    }
  }

  const capKgTaken = (w > 0 && Number.isFinite(carbCapG)) ? (carbCapG / w) : NaN;
  const capTakenLine = (w > 0 && Number.isFinite(capKgTaken))
    ? `Plafond pris en compte : ${round(capKgTaken, 2)} g/kg/j (≈ ${round(carbCapG, 1)} g/j).`
    : "";

  stEl.textContent = bindLine
    + (capTakenLine ? "\n" + capTakenLine : "")
    + (goalLine ? "\n" + goalLine : "");
}


/* Lecture des champs du moteur. C'est le seul endroit où le calcul touche le DOM : les valeurs partent
   brutes vers NutritionEngine, qui les normalise et calcule sans rien lire d'autre. */
function readComputeFields() {
  return {
    sex: $("sex").value,
    age: $("age").value,
    height: $("height").value,
    weight: $("weight").value,
    montre: $("montre").value,
    errPct: $("errPct")?.dataset.keptPct ?? $("errPct")?.value, // v27.0.14 : valeur réelle quand le champ grisé affiche 0
    errMode: $("errMode")?.value,
    dietMode: $("dietMode")?.value,
    goalPct: $("goalPct")?.value,
    protPerKg: $("protPerKg")?.value,
    fatPerKg: $("fatPerKg")?.value,
    fatFloorGPerKg: $("fatFloorGPerKg")?.value,
    carbGuardEnabled: !!$("carbGuardEnabled")?.checked,
    lowCarbEnabled: !!$("lowCarbEnabled")?.checked,
    carbGoal: $("carbGoal")?.value,
    compromiseId: $("compromiseSelect")?.value,
    lowCarbStep: $("lowCarbStep")?.value,
    carbCapGPerKg: $("carbCapGPerKg").value,
    ratioCP: $("ratioCP").value
  };
}

function compute(saveToJournal = true, scrollToResults = false) {
  // ============================================================
  // 0) Lecture des champs, puis normalisation hors DOM
  // ============================================================
  const input = NutritionEngine.normalize(readComputeFields());
  const { w, montre, errPct, errMode, dietMode, goalPct, protPerKg, fatPerKg,
          carbGuardEnabled, lowCarbEnabled, carbGoalKey } = input;
  if ($("goalPct") && goalPct !== input.goalPctRaw) $("goalPct").value = goalPct;

  // ============================================================
  // 1) Lipides effectifs (planchers)
  // ============================================================
  const fatFloor = fatFloorForGoal(carbGoalKey); // objet {min,max,...} ; min peut valoir 0 si "off"
  const fatPerKgEff = NutritionEngine.effectiveFat(input, fatFloor?.min);

  // UI : box "lipides effectifs"
  const effBox = $("fatPerKgEffBox");
  const effTxt = $("fatPerKgEffTxt");

  if (effBox && effTxt) {
    const isConstraining =
      (carbGuardEnabled || lowCarbEnabled) &&
      (fatPerKgEff > fatPerKg + 1e-9);

    if (isConstraining) {
      effTxt.textContent = round(fatPerKgEff, 2);
      effBox.style.display = "block";
    } else {
      effBox.style.display = "none";
    }
  }

  // ============================================================
  // 2) Contexte jour + ingestion (repas)
  // ============================================================
  const dateForDay = getSelectedDate();
  $("dayDate").value = dateForDay;

  const eaten = syncEatenFromMeals(dateForDay);
  const eatenK = eaten.k, eatenP = eaten.p, eatenC = eaten.c, eatenF = eaten.f;

  // ============================================================
  // 3-4) Dépense ajustée, cible kcal, cibles P/L/G et plafonds glucidiques (calcul pur)
  // ============================================================
  const ratioPolicy = (typeof window !== 'undefined' && window.__TrainingLoadMatrix && typeof window.__TrainingLoadMatrix.getRuntimeRatioPolicy === 'function')
    ? (ctx) => window.__TrainingLoadMatrix.getRuntimeRatioPolicy(ctx)
    : null;
  const targets = NutritionEngine.plan(input, fatPerKgEff, { ratioPolicy });
  const { montreAdjusted, targetFbase, kcalLeftForCbase,
          carbCapGPerKg, ratioCP, carbCapGPerKgApplied, capFromGkg, capFromRatio, carbCapG, kcalRemaining,
          lowCarbKg, lowCarbImpossible } = targets;
  let { targetKcal, targetP, targetCraw, targetC, targetF, bmr } = targets;

  /* v27.0.20 (P1-1) : une journée autre qu'aujourd'hui garde ses cibles enregistrées. Le calcul ci-dessus part du formulaire,
     donc du poids, de l'âge et du low-carb du profil du moment ; il ne remplace plus les cibles de cette journée, ni à l'écran
     ni dans le journal. Seule exception : la dépense de cette journée vient d'être corrigée (la cible kcal en dépend).
     Journée sans cibles complètes : l'écran montre le calcul du moment, rien n'en est écrit. */
  const spendCommitted = window.__scaEnergyExplicitCommitDate === dateForDay;
  const dayKept = dateForDay !== DayDomain.today() && !spendCommitted;
  const kept = dayKept ? DayDomain.keptTargets(getDay(dateForDay)) : null;
  if (kept) {
    ({ targetKcal, targetP, targetC, targetF } = kept);
    targetCraw = kept.targetCraw ?? targetC;
    bmr = kept.bmr ?? bmr;
  }

  // ---- UI : repères glucidiques (pédagogie)
  // v27.0.2 : la source « ratio » du plafond est transmise (elle valait toujours 0 auparavant).
  updateCarbCalcPanel({
    targetCraw,
    targetC,
    lowCarbEnabled,
    lowCarbKg,
    lowCarbImpossible,
    carbCapG,
    capFromGkg,
    capFromRatio,
    carbCapGPerKgApplied,
    ratioCPApplied: targets.ratioCPApplied,
    ratioFloorGPerKg: targets.ratioFloorGPerKg
  });

  // ============================================================
  // 5) Restes (cibles - consommé)
  // ============================================================
  const rem = NutritionEngine.remaining(kept ? { ...targets, ...kept } : targets, eaten);
  const remK = rem.k, remP = rem.p, remC = rem.c, remF = rem.f;

  window.dayBalance={date:dateForDay,montreAdjusted,targetKcal,eatenK,remK,remP,remC,remF};
  const remKShow = remK; // v26.2 : solde signé, plus de plafonnement à zéro (dépassement visible)
  const remPShow = remP;
  const remCShow = remC;
  const remFShow = remF;

  // ============================================================
  // 6) BMR (calculé par le moteur) + UI annexe
  // ============================================================
  updateBodyCompUI(dateForDay);

  // ============================================================
  // 7) Affichage sortie + KPI groups
  // ============================================================
// ✅ Ne jamais forcer l’affichage du panneau résultats ici.
// L’affichage + montage dépend uniquement de l’onglet actif (mountResultsPanel).
const activeTab =
  document.body.getAttribute("data-tab") ||
  document.querySelector(".menuItem.is-active")?.dataset.tab ||
  AppStorage.get(AppStorage.keys.activeTab) ||
  "dash";

mountResultsPanel(activeTab);

if (scrollToResults && (activeTab === "goal" || activeTab === "repas")) {
  $("out")?.scrollIntoView({ behavior: "smooth", block: "start" });
}


  const kpis = $("kpis");
  const todayExpertKpis = $("todayExpertKpis");
  if (todayExpertKpis) todayExpertKpis.innerHTML = "";
  if (kpis) {
    kpis.innerHTML = "";

    const mk = (title, value, cls = "") => {
      const d = document.createElement("div");
      if (cls) d.className = cls;
      d.innerHTML = `<b>${title}</b>${value}`;
      return d;
    };

    // Groupe 1 : Régime + Objectif
    const groupDiet = document.createElement("div");
    groupDiet.className = "kpis-group kpis-group-diet";
    groupDiet.appendChild(mk("Régime", makeDietBadge(dietMode, goalPct)));
    groupDiet.appendChild(mk("Cible énergétique (%)", round(goalPct, 0) + "%", "kpiGoalPct"));
    kpis.appendChild(groupDiet);

    // Groupe 2 : Dépenses & cible kcal
    const groupEnergy = document.createElement("div");
    groupEnergy.className = "kpis-group kpis-group-energy";
    groupEnergy.appendChild(mk("Dépense montre (kcal)", round(montre, 0)));
    groupEnergy.appendChild(mk("Dépense ajustée (kcal)", round(montreAdjusted, 0), "energy"));
    groupEnergy.appendChild(mk("Cible du jour (kcal)", round(targetKcal, 0), "energy"));
    kpis.appendChild(groupEnergy);

// Groupe 3 : BMR (2 bulles, pleine largeur)
const groupBmr = document.createElement("div");
groupBmr.className = "kpis-group";
groupBmr.setAttribute("data-um", "expert");

// ✅ Force ce groupe à occuper toute la ligne du conteneur .kpi (flex-wrap)
groupBmr.style.flex = "1 1 100%";
groupBmr.style.width = "100%";

const bmrText =
`Repère de dépense minimale au repos. Ce n’est pas ta dépense du jour.`;

const deltaBmr = round(targetKcal - bmr, 0);
const deltaSign = deltaBmr > 0 ? "+" : "";
const deltaText =
`Écart entre cible et métabolisme de base. À lire comme un repère de prudence.`;

// 1) BMR
groupBmr.appendChild(
  mk(
    "BMR estimé (kcal)",
    `${round(bmr,0)} <span class="info-dot" role="button" tabindex="0" data-modaltext="${escapeHtml(bmrText)}">ℹ️</span>`
  )
);

// 2) Écart cible - BMR
groupBmr.appendChild(
  mk(
    "Écart cible − BMR (kcal)",
    `${deltaSign}${deltaBmr} <span class="info-dot" role="button" tabindex="0" data-modaltext="${escapeHtml(deltaText)}">ℹ️</span>`
  )
);

const expertKpis = todayExpertKpis || $("todayExpertKpis");
if (expertKpis) expertKpis.appendChild(groupBmr);
else kpis.appendChild(groupBmr);
}

  // ============================================================
  // 8) Remplissage tableaux Résultats (targets / eaten / remaining)
  // ============================================================
  if ($("tK")) $("tK").textContent = round(targetKcal, 0);
  document.querySelectorAll("[data-day-target]").forEach(x => { x.textContent = round(targetKcal, 0); });
  if ($("tP")) $("tP").textContent = round(targetP, 1);
  if ($("tC")) $("tC").textContent = round(targetC, 1);

  // UI : "Glucides : calcul auto" = affichage de la cible calculée (sans modifier le calcul)
  if ($("carbAutoHint")) {
    const wNow = Math.max(0, toNum($("weight")?.value));
    const gkg  = (wNow > 0) ? (targetC / wNow) : 0;
    $("carbAutoHint").value = `${round(targetC, 1)} g/j (≈ ${round(gkg, 2)} g/kg)`;
  }

  if ($("dietMode")?.value === "none") {
    // laisse le hint en mode neutre
    if ($("carbAutoHint")) $("carbAutoHint").value = "0";
    if ($("goalPct")) $("goalPct").value = "0";
    return; // IMPORTANT : stoppe l’UI qui écrase
  }

  if ($("tF")) $("tF").textContent = round(targetF, 1);

  if ($("eK"))  $("eK").textContent  = round(eatenK, 0);
  if ($("eP2")) $("eP2").textContent = round(eatenP, 1);
  if ($("eC2")) $("eC2").textContent = round(eatenC, 1);
  if ($("eF2")) $("eF2").textContent = round(eatenF, 1);

  if ($("rK")) $("rK").textContent = round(remKShow, 0);
  if ($("rP")) $("rP").textContent = round(remPShow, 1);
  if ($("rC")) $("rC").textContent = round(remCShow, 1);
  if ($("rF")) $("rF").textContent = round(remFShow, 1);

  // ============================================================
  // 8bis) Mini synthèse (Objectif/Repas) — feedback minimal + cohérent
  // ============================================================
  const setMini = (prefix) => {
    const k = $(prefix + "_remK");
    const p = $(prefix + "_remP");
    const c = $(prefix + "_remC");
    const f = $(prefix + "_remF");
    if (k) k.value = String(round(remKShow, 0));
    if (p) p.value = String(round(remPShow, 1));
    if (c) c.value = String(round(remCShow, 1));
    if (f) f.value = String(round(remFShow, 1));
  };
  document.querySelectorAll("[data-day-remaining]").forEach(x => { x.textContent = round(remKShow, 0); });
  setMini("miniGoal");
  setMini("miniRepas");

  // ============================================================
  // 9) Note (texte explicatif) + panneau pédagogique
  // ============================================================
  let note = `Valeurs indicatives pour le reste de la journée. Il n’est pas nécessaire d’atteindre chaque chiffre exactement.`;

  if (dietMode !== "custom" && fatFloor.min > 0) note += ` Plancher lipides: ${fatFloor.min} g/kg.`;

  if (kcalLeftForCbase < 0) {
    note += " ⚠️ Protéines + lipides (plancher) dépassent déjà les calories cibles : le plan est incohérent (baisse P/F ou hausse kcal).";
  } else {
    // Modes
    if (lowCarbEnabled) {
      note += ` Mode low-carb: ${round(lowCarbKg, 2)} g/kg/j.`;
      if (lowCarbImpossible) note += " ⚠️ " + lowCarbShortfallText(targetC, lowCarbKg * w);
    } else if (!carbGuardEnabled) {
      note += " Repères glucidiques: désactivés.";
    }

    // Repères glucidiques
    const caps = [];
    if (carbCapGPerKg > 0) caps.push(`${round(carbCapGPerKg, 1)} g/kg/j`);
    if (ratioCP > 0)      caps.push(`Ratio glucides/protéines ≤ ${round(ratioCP, 2)}`);

    if (caps.length > 0) {
      note += ` Plafond glucides actif (${caps.join(" ; ")}).`;
      if (targetCraw > targetC + 0.01) {
        note += ` Glucides bruts ${round(targetCraw, 1)} g → plafonnés à ${round(targetC, 1)} g.`;
        note += " Les calories restantes ont été basculées vers les lipides pour garder la cible kcal.";
      }
    }
  }

  $("notes").textContent = note;

  // PATCH v17.1 — dietNote = résumé dynamique des options choisies
  const dn = $("dietNote");
  if (dn) {
    const parts = [];
    parts.push(`Objectif ${Math.round(goalPct)}%`);
    parts.push(`Prot ${round(protPerKg, 1)} g/kg`);
    parts.push(`Lip ${round(fatPerKgEff, 2)} g/kg`);
    const rcp = toNum($("ratioCP")?.value || 0);
    if (rcp > 0) parts.push(`Ratio C/P ≤ ${round(rcp, 2)}`);
    parts.push(carbGuardEnabled ? "Repères glucidiques ON" : "Repères glucidiques OFF");
    if (lowCarbEnabled) parts.push(`Low-carb ON (${round(lowCarbKg, 2)} g/kg/j)`);
    else parts.push("Low-carb OFF");
    dn.textContent = parts.join(" · ");
  }

  // Panneau pédagogique : décomposition des calories (pure UI)
  updateCalorieFlowViz({
    targetKcal,
    montreAdjusted,
    goalPct,
    w,
    protPerKg,
    fatPerKgEff,
    targetP,
    targetC,
    targetF,
    targetFbase,
    targetCraw,
    carbGuardEnabled,
    carbCapG,
    kcalRemaining,
    lowCarbEnabled,
    lowCarbKg,
    lowCarbLevel: ($("lowCarbLevel")?.value || ""),
    lowCarbImpossible
  });

  // ============================================================
  // 10) Sauvegarde journal + settings (si demandé)
  // ============================================================
  if (saveToJournal && !dayKept) { // v27.0.20 (P1-1) : repas et mesures d'une autre journée sont déjà enregistrés par leur propre écriture
    const existing = getDay(dateForDay) || { date: dateForDay };
    const meals    = getMealsForDay(dateForDay);
    const energyExplicit = window.__scaEnergyExplicitCommitDate === dateForDay
      ? true
      : (existing.energyExplicit === true ? true : false);

    const dayObj = {
      ...existing,
      date: dateForDay,

      watchBrand: $("watchBrand").value,
      montreRaw: montre,
      montreAdjusted,
      energyExplicit,
      errPct,
      errMode,

      dietMode: dietMode,
      goalPct,

      protPerKg,
      fatPerKgEff,

      meals,
      eaten: { k: eatenK, p: eatenP, c: eatenC, f: eatenF },

      targetKcal, targetP, targetC, targetF, targetCraw,

      carbGoal: $("carbGoal")?.value || "sport",
      carbCapGPerKg,
      ratioCP,
      remaining: { k: remK, p: remP, c: remC, f: remF },

      morningWeight: (toNum($("morningWeight")?.value) > 0) ? toNum($("morningWeight").value) : (existing.morningWeight ?? null),
      fatPct: (toNum($("fatPct")?.value) > 0) ? toNum($("fatPct").value) : (existing.fatPct ?? null),
      musclePct: (toNum($("musclePct")?.value) > 0) ? toNum($("musclePct").value) : (existing.musclePct ?? null),
      boneKg: (toNum($("boneKg")?.value) > 0) ? toNum($("boneKg").value) : (existing.boneKg ?? null),

      bmr,
      updatedAt: new Date().toISOString()
    };

    upsertDay(dayObj);

  }

  // ============================================================
  // 11) Post-actions UI + diab module (si présent)
  // ============================================================
  window.DailyUI?.refresh();
  applyUseMode($("useMode")?.value || "simple");
  window.__LegacyCompatUI?.syncSettingsHints?.(); // v27.0.5 : repères Taille et marge de la montre

  try {
    if (typeof diab_updateQuickKpis === "function") diab_updateQuickKpis(getSelectedDate());
  } catch (e) {}
}


/* =====================================================================
   13) Wire Events (TOUT AU MÊME ENDROIT)
   Ici tu vois immédiatement : (UI id) -> (fonction)
   ===================================================================== */
