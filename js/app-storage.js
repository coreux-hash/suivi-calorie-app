/* Stockage local : registre unique des clés et point de passage unique des lectures et écritures.
   Aucune clé, aucun format n'est modifié : les fonctions transmettent telles quelles à localStorage,
   exceptions comprises. Les clés `nutriapp.*` de la bibliothèque NutriApp restent déclarées et lues
   par js/phase6/phase6-nutriapp-bridge.js, en lecture seule. */
(function(root){
  'use strict';
  const profileId = (id) => String(id);

  const keys = Object.freeze({
    terms: 'termsAccepted_v1',
    profiles: 'secheapp.profiles.v1',
    activeProfile: 'secheapp.activeProfile.v1',
    activeTab: 'secheapp.ui.activeTab',
    cloudSyncMeta: 'nutriapp.cloudsync.meta.v1',
    days: (id) => `secheapp.${profileId(id)}.days.v6`,
    settings: (id) => `secheapp.${profileId(id)}.settings.v2`,
    loadOnboarding: (id) => `secheapp.${profileId(id)}.loadOnboarding.v1`,
    loadOnboardingSession: (id) => `secheapp.${profileId(id)}.loadOnboarding.v1.newSession`,
    customCompromises: (id, version) => `secheapp.${profileId(id)}.customCompromises.${version}`,
    forgottenMeals: (id) => `secheapp.${profileId(id)}.forgottenMeals.v1`,
    hiddenNutriRecipes: (id) => `secheapp.${profileId(id)}.hiddenNutriRecipes.v1`,
    // Ratio glucides/protéines saisi librement : clé des réglages du profil + ce suffixe.
    ratioCPFreeSuffix: '.ratioCP_free',
    ratioCPFreeFallback: 'ratioCP_free'
  });

  const api = Object.freeze({
    keys,
    get: (key) => root.localStorage.getItem(key),
    set: (key, value) => root.localStorage.setItem(key, value),
    remove: (key) => root.localStorage.removeItem(key)
  });
  root.AppStorage = api;
  if (typeof module === 'object') module.exports = api;
})(globalThis);
