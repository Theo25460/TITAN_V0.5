# M1 — Preuves avant / après (Web ; Android non modifié)

Conditions identiques : `tools/v2/m1-journeys.mjs`, `dist/` local, Chromium, 390 × 844 et 1440 × 900, réseau externe coupé, navigateur vierge, consentement selon le parcours. Rapports : `captures/avant/report.json` (SHA `16f3880`) et `captures/apres/report.json` (SHA `8e3abb0`, code de la vague 3 compris).

| Parcours | Avant | Après | Captures |
|---|---|---|---|
| J1 — première vue de l'accueil | Action secondaire « Voir comment ça marche » (ancre texte) ; aucun aperçu (`preview: false`) | « Essayer un exemple » → aperçu interactif (`preview: true`) ; à 1440 px l'aperçu est dans la première vue | `avant/J1-accueil-*.jpg`, `apres/J1-accueil-*.jpg` |
| J3 — exemple | Absent | 2 gestes (vélo, intense) → carte vélo, CTA « Enregistrer une vraie séance de vélo » → `/onboarding?sport=cycling` ; XP cachée puis « ≈ 930 XP estimés pour 75 min d'effort intense. » ; `localStorage` vide | `apres/J3-exemple-*.jpg`, `apres/J3-exemple-aventure-*.jpg` |
| J4 — `/suivi-velo` → premier écran | CTA `/onboarding`, première puce course, aucune mise en avant | CTA `/onboarding?sport=cycling`, bouton « Saisir ma séance · Vélo » en tête (`highlighted: 1`), statut « sans compte » dans la première vue | `avant/J4-velo-*.jpg`, `apres/J4-velo-*.jpg` |
| J2 — « Commencer » → premier écran (390 px) | Statut découverte hors première vue | Statut et « J'ai déjà un compte » dans la première vue | `*/J2-commencer-*.jpg` |
| J5 — séance de découverte → QG → Profil | Lien d'inscription sans retour ; aucun effacement (`eraseAction: 0`) | `/login?mode=signup&next=%2Faujourdhui` ; durée de conservation dite ; « Effacer la découverte » (`eraseAction: 1`) ; première séance toujours en 5 actions | `*/J5-*.jpg` |
| J6 — inscription | 3 champs, 2 cases, 0 pré-cochée | inchangé ; retour `next` désormais respecté | `*/J6-inscription-*.jpg` |

Variantes de première impression : `captures/variantes/` (R, A, B, C), commentées dans `M1_PARCOURS_VARIANTES.md`.

Le bandeau GA4 apparaît dans les captures « après » parce que le sélecteur de l'outil a été corrigé pour le détecter. Les captures « avant » le montrent aussi à l'image, mais leur rapport indiquait `consentBannerInView: false` à cause de ce sélecteur.

**Android** : aucun changement de code (`git diff 16f3880 -- mobile` vide), aucune capture refaite. Les preuves Android restent celles de B2.
