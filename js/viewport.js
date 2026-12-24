/* Largeur d'écran et type de pointeur : registre unique des requêtes média lues par le JavaScript.
   Le seuil `mobile` est celui de css/screens/mobile-daily.css (@media (max-width:860px)) : les deux se
   changent ensemble.

   Ordre au passage téléphone ↔ ordinateur. Le navigateur prévient les listes de requêtes dans l'ordre où
   elles ont été créées. L'app en dépend :
     1. legacy-mobile-discrete-steppers.js (680 px) habille ou déshabille les champs ;
     2. phase6-mobile-daily.js (860 px) porte les panneaux vers la surface mobile ou les ramène ;
     3. daily-ui.js (860 px) replace les outils de données, la glycémie rapide et « Comment c'est calculé ».
   Chaque script crée donc toujours sa propre liste, au même moment qu'avant ; seul le texte des requêtes
   est centralisé ici. */
window.Viewport = (() => {
  const QUERIES = Object.freeze({
    mobile: '(max-width: 860px)',
    steppers: '(max-width: 680px)',
    historyNarrow: '(max-width: 880px)',
    roomy: '(min-width: 641px)',
    touch: '(hover: none), (pointer: coarse)',
    finePointer: '(hover: hover) and (pointer: fine)'
  });
  const list = (name) => window.matchMedia(QUERIES[name]);
  return Object.freeze({ QUERIES, list, matches: (name) => list(name).matches });
})();
