 /* =====================================================================
   5) Profils / Storage (profil actif, settings, days)
   UI piloté: #profileSelect, #btnCreateProfile, #btnDeleteProfile
   ===================================================================== */

const PROFILES_KEY = AppStorage.keys.profiles;
const ACTIVE_PROFILE_KEY = AppStorage.keys.activeProfile;

      function slugProfile(name) {
        return String(name ?? "")
          .trim()
          .toLowerCase()
          .replace(/\s+/g, "-")
          .replace(/[^a-z0-9\-_]/g, "")
          .slice(0, 40);
      }
      function loadProfiles() {
        try { return JSON.parse(AppStorage.get(PROFILES_KEY) || "[]"); }
        catch { return []; }
      }
      function saveProfiles(list) { AppStorage.set(PROFILES_KEY, JSON.stringify(list)); }
      function getActiveProfile() { return AppStorage.get(ACTIVE_PROFILE_KEY) || ""; }
      function setActiveProfile(id) { AppStorage.set(ACTIVE_PROFILE_KEY, id); }

      function ensureDefaultProfile() {
        let profiles = loadProfiles();
        if (profiles.length === 0) {
          profiles = [{ id: "default", label: "default" }];
          saveProfiles(profiles);
          setActiveProfile("default");
          try {
            AppStorage.set(AppStorage.keys.loadOnboarding("default"), JSON.stringify({
              audience: "new",
              stage: "seed",
              updatedAt: new Date().toISOString()
            }));
          } catch (_) {}
        }
        if (!getActiveProfile()) setActiveProfile(profiles[0].id);
      }

      function refreshProfileSelect() {
        const sel = $("profileSelect");
        if (!sel) return;
        const profiles = loadProfiles();
        const active = getActiveProfile();
        sel.innerHTML = "";
        for (const p of profiles) {
          const opt = document.createElement("option");
          opt.value = p.id;
          opt.textContent = p.label;
          if (p.id === active) opt.selected = true;
          sel.appendChild(opt);
        }
      }

      function daysKeyFor(profileId) { return AppStorage.keys.days(profileId); }
      function settingsKeyFor(profileId) { return AppStorage.keys.settings(profileId); }
      function DAYS_KEY() { return daysKeyFor(getActiveProfile() || "default"); }
      function SETTINGS_KEY() { return settingsKeyFor(getActiveProfile() || "default"); }
      function createOrActivateProfile(label) {
        return window.__Phase6.Contracts.require('ProfileEntryPoints', 'createOrActivate')(label);
      }

      function deleteActiveProfile() {
        return window.__Phase6.Contracts.require('ProfileEntryPoints', 'deleteActive')();
      }

      function saveProfileSettings() {
          const payload = {
          sex: $("sex").value,
          age: toNum($("age").value),
          height: toNum($("height").value),
          weight: toNum($("weight").value),

          watchBrand: $("watchBrand").value,
          montre: toNum($("watchDefault").value),
          errPct: DayDomain.clampErrPct(toNum($("errPct")?.dataset.keptPct ?? $("errPct")?.value)), // v27.0.14 ; v27.0.19 : 0–50 %
          errMode: $("errMode")?.value,
          dayKind: $("dayKind")?.value || "", // v27.0.13 : journée habituelle, sans montre
          lastDayKind: $("lastDayKind")?.value || "", // v27.0.15 : dernier type de journée choisi
          watchMontre: toNum($("watchMontre")?.value), // v27.0.15 : dernière valeur par défaut réglée avec une montre

          dietMode: $("dietMode")?.value,
          goalPct: toNum($("goalPct")?.value),

          protPerKg: toNum($("protPerKg")?.value),
          fatPerKg: toNum($("fatPerKg")?.value),
          fatFloorGPerKg: toNum($("fatFloorGPerKg")?.value),

          carbGoal: $("carbGoal")?.value || "none",
          carbCapGPerKg: toNum($("carbCapGPerKg")?.value),
          ratioCP: toNum($("ratioCP")?.value),
          lowCarbEnabled: !!$("lowCarbEnabled")?.checked,
          lowCarbLevel: $("lowCarbLevel")?.value || "moderate",
          lowCarbStep: toNum($("lowCarbStep")?.value), // v27.0.19 (P1-3)

          useMode: $("useMode")?.value || "simple",
          compromiseId: $("compromiseSelect")?.value || "",


          diabEnabled: !!$("diabEnabled")?.checked,
          updatedAt: new Date().toISOString()
        };
        AppStorage.set(SETTINGS_KEY(), JSON.stringify(payload));
      }

      /* v27.0.16 (P0-1) : avant de lire les réglages d'un profil, le formulaire est remis aux valeurs d'origine
         de index.html (attributs value, selected et checked), dont « Sans montre » et 2 600. Avant, un champ
         absent des réglages lus gardait la valeur du profil précédent : un profil neuf héritait de tout, un ancien
         profil partiel de ce qui lui manquait, et la première modification l'enregistrait chez lui.
         Le résultat est le même qu'à l'ouverture de l'app sur ce profil. Rien n'est enregistré ici : aucun
         événement n'est émis, saveProfileSettings n'est pas appelé.
         v27.0.19 (P1-3) : #lowCarbStep est enregistré ; il suit la même règle que les autres champs. */
      const PROFILE_SETTINGS_FIELD_IDS = [
        "sex", "age", "height", "weight",
        "watchBrand", "watchDefault", "montre", "errPct", "errMode", "dayKind", "lastDayKind", "watchMontre",
        "dietMode", "goalPct", "protPerKg", "fatPerKg", "fatFloorGPerKg",
        "carbGoal", "carbCapGPerKg", "ratioCP", "lowCarbEnabled", "lowCarbLevel", "lowCarbStep",
        "useMode", "diabEnabled"
      ];
      function resetProfileSettingsForm() {
        for (const id of PROFILE_SETTINGS_FIELD_IDS) {
          const field = $(id);
          if (!field) continue;
          if (field.type === "checkbox") field.checked = field.defaultChecked;
          else if (field.tagName === "SELECT") {
            const initial = Array.from(field.options).findIndex(option => option.defaultSelected);
            field.selectedIndex = initial >= 0 ? initial : 0;
          } else field.value = field.defaultValue;
        }
        if ($("compromiseSelect")) {
          $("compromiseSelect").dataset.pendingCompromiseId = "";
          window.__CompromiseUI?.reloadCustomCompromises?.({ preferredValue: "" });
          $("compromiseSelect").value = "";
        }
        applyBrandPreset($("watchBrand")?.value, true, { fresh: true }); // comme au démarrage (afterAppBoot)
      }

      function loadProfileSettings() {
        let payload = null;
        let hasPersistedSettings = false;
        try {
          const raw = AppStorage.get(SETTINGS_KEY());
          hasPersistedSettings = !!raw;
          payload = raw ? JSON.parse(raw) : null;
        } catch {}

        /* v27.0.16 (P0-1). Réglages présents mais illisibles : comportement inchangé, le formulaire n'est pas touché. */
        if (payload || !hasPersistedSettings) resetProfileSettingsForm();
        if ($("dayKind")) $("dayKind").value = ""; // v27.0.13 : jamais hérité du profil précédent
        if ($("lastDayKind")) $("lastDayKind").value = ""; // v27.0.15
        if ($("watchMontre")) $("watchMontre").value = ""; // v27.0.15
        if ($("errPct")) delete $("errPct").dataset.keptPct; // v27.0.14
        if (!payload && !hasPersistedSettings) {
          const defaultDietMode = 'cut_standard';
          if ($('dietMode')) $('dietMode').value = defaultDietMode;
          applyDietPreset(defaultDietMode);
          if (typeof setDietNote === 'function') setDietNote(defaultDietMode);
          if (typeof setProtRangeUI === 'function') setProtRangeUI(defaultDietMode, false);
          if (typeof updateFatFloorUI === 'function') updateFatFloorUI($('carbGoal')?.value || 'none');
          if (typeof lockMacroControls === 'function') lockMacroControls(false);
          window.normalizeDietPresetInputs?.(defaultDietMode);
          /* v27.0.16 : mêmes rafraîchissements que pour un profil enregistré (plus bas), sinon l'affichage
             dérivé (fourchette low-carb, fiche du compromis, glycémie, niveau d'affichage) reste celui du profil précédent. */
          window.__CompromiseUI?.refresh?.({ openOnChange:false });
          if (typeof window.syncCarbUiZone === 'function') window.syncCarbUiZone({ reason:'profile-load', refreshGoalOptions:false, keepGoalValue:true, closeHelp:true });
          applyDiabMode($("diabEnabled")?.checked);
          applyUseMode($("useMode")?.value || "simple");
          return;
        }
        if (!payload) return;

        const has = (k) => Object.prototype.hasOwnProperty.call(payload, k);
        const hadCompromiseId = has("compromiseId");

        if (has("sex") && payload.sex) $("sex").value = payload.sex;
        if (has("age")) $("age").value = payload.age;
        if (has("height")) $("height").value = payload.height;
        if (has("weight")) $("weight").value = payload.weight;

        if (has("watchBrand") && payload.watchBrand) $("watchBrand").value = payload.watchBrand;
        applyBrandPreset($("watchBrand").value, false);

        if (has("montre")) $("watchDefault").value = $("montre").value = payload.montre;
        if (has("errPct") && $("errPct")) { $("errPct").value = payload.errPct; window.__LegacyCompatUI?.clampErrPctField?.(); } // v27.0.19 (P1-2)
        if (has("errMode") && payload.errMode && $("errMode")) $("errMode").value = payload.errMode;
        if ($("dayKind") && ["sit","move","sport"].includes(payload.dayKind) && $("watchBrand").value === "none") $("dayKind").value = payload.dayKind;
        /* v27.0.15 : un profil 27.0.13/27.0.14 n'a pas lastDayKind ; son dayKind en tient lieu. */
        if ($("lastDayKind")) $("lastDayKind").value = ["sit","move","sport"].includes(payload.lastDayKind) ? payload.lastDayKind : (["sit","move","sport"].includes(payload.dayKind) ? payload.dayKind : "");
        if ($("watchMontre") && toNum(payload.watchMontre) > 0) $("watchMontre").value = String(toNum(payload.watchMontre));

        if (has("dietMode") && payload.dietMode && $("dietMode")) $("dietMode").value = payload.dietMode;

        if (has("useMode") && $("useMode")) {
          const v = payload.useMode;
          $("useMode").value = (v === "sport" || v === "expert") ? v : "simple";
        }

        if (has("goalPct") && $("goalPct")) $("goalPct").value = payload.goalPct;
        if (has("protPerKg") && $("protPerKg")) $("protPerKg").value = payload.protPerKg;
        if (has("fatPerKg") && $("fatPerKg")) $("fatPerKg").value = payload.fatPerKg;
        if (has("fatFloorGPerKg") && $("fatFloorGPerKg")) $("fatFloorGPerKg").value = payload.fatFloorGPerKg ?? $("fatFloorGPerKg").value;

        if (has("carbGoal") && $("carbGoal")) $("carbGoal").value = payload.carbGoal || $("carbGoal").value;
        if (has("carbCapGPerKg") && $("carbCapGPerKg")) $("carbCapGPerKg").value = payload.carbCapGPerKg ?? 0;
        if (has("ratioCP") && $("ratioCP")) $("ratioCP").value = payload.ratioCP ?? 0;
        if (has("lowCarbEnabled") && $("lowCarbEnabled")) $("lowCarbEnabled").checked = !!payload.lowCarbEnabled;
        if (has("lowCarbLevel") && $("lowCarbLevel") && payload.lowCarbLevel) $("lowCarbLevel").value = payload.lowCarbLevel;
        /* v27.0.19 (P1-3) : palier relu, borné à la plage du niveau. Absent ou illisible : valeur d'origine, que
           l'affichage ramène ensuite dans la plage du niveau (comme avant). */
        if (has("lowCarbStep") && $("lowCarbStep")) {
          const range = window.__LegacyCompatUI?.LOW_CARB_GOALS?.[$("lowCarbLevel")?.value || "moderate"]?.range;
          const step = toNum(payload.lowCarbStep);
          if (range && step > 0) $("lowCarbStep").value = (Math.round(Math.max(range[0], Math.min(range[1], step)) * 10) / 10).toFixed(1);
        }
        if (hadCompromiseId && $("compromiseSelect")) {
          $("compromiseSelect").dataset.pendingCompromiseId = payload.compromiseId || "";
          window.__CompromiseUI?.reloadCustomCompromises?.({ preferredValue: payload.compromiseId || '' });
          $("compromiseSelect").value = payload.compromiseId || "";
        } else if ($("compromiseSelect")) {
          // Évite de conserver visuellement le compromis du profil précédent.
          $("compromiseSelect").dataset.pendingCompromiseId = "";
          $("compromiseSelect").value = "";
        }
        window.__CompromiseUI?.refresh?.({ openOnChange:false });
        normalizeCarbCapIntegerStep?.();
        ensureCarbGoalDefaultOption?.();
        if ($("carbGoal")) { updateCarbGoalOptions(true, false); ensureCarbGoalDefaultOption?.(); updateCarbSteps(); lockCarbControls(); syncCarbGuardsFromUI(); }
        if (typeof window.syncCarbUiZone === 'function') window.syncCarbUiZone({ reason:'profile-load', refreshGoalOptions:false, keepGoalValue:true, closeHelp:true });
        if (!hadCompromiseId) {
          const legacySignatureComplete = ['dietMode','carbGoal','fatFloorGPerKg','lowCarbEnabled']
            .every(key => has(key));
          const migratedId = legacySignatureComplete
            ? (window.__CompromiseUI?.findUniqueExactCompromiseId?.() || '')
            : '';
          if (migratedId && $("compromiseSelect")) {
            $("compromiseSelect").value = migratedId;
            payload.compromiseId = migratedId;
            payload.compromiseIdMigratedAt = new Date().toISOString();
            payload.updatedAt = payload.compromiseIdMigratedAt;
            try { AppStorage.set(SETTINGS_KEY(), JSON.stringify(payload)); } catch {}
          }
          window.__CompromiseUI?.refresh?.({ openOnChange:false });
        }
        if (typeof updateFatFloorUI === 'function') updateFatFloorUI();
        if ($("dietMode")) setDietNote($("dietMode").value, false);
        if (typeof lockMacroControls === 'function') {
          const restoredMode = $("dietMode")?.value || 'none';
          lockMacroControls(restoredMode === 'none' || restoredMode === '');
        }
        window.normalizeDietPresetInputs?.($("dietMode")?.value || 'none');
        if (has("diabEnabled") && $("diabEnabled")) $("diabEnabled").checked = !!payload.diabEnabled;
        applyDiabMode($("diabEnabled")?.checked);
        applyUseMode($("useMode")?.value || "simple");
// ✅ Rejouer les UI dérivées du régime au chargement (sinon protRangeHint reste sur "—")
try{
  const mode = $("dietMode")?.value || "none";
  if (mode === "none" || mode === "") {
    // Important : ne pas appeler setDietNoneUI() ici si tu veux garder les valeurs restaurées.
    // On met juste le hint cohérent.
    if ($("protRangeHint")) $("protRangeHint").textContent = "Plage protéines : —";
  } else {
    setProtRangeUI(mode, false); // clampValue=false : on respecte protPerKg restauré
  }
}catch(e){}

      }


function refreshDietDerivedUI(...args){
  return window.__LegacyCompatUI?.refreshDietDerivedUI?.(...args);
}
