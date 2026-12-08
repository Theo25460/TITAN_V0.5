# A3 → B1 — Baseline UX/UI du produit consolidé (référence avant simplification)

**SHA de référence fonctionnel** : la tête de la branche `claude/nice-rubin-ea0jrw` remise par A3 (candidat A2 `a4feab3` + correctifs
de recette ; le SHA exact est celui de la PR de consolidation et du compte rendu A3). Relevé du **1er décembre 2026**.

Ce document **mesure** le produit tel qu’il est ; il ne propose aucune refonte (c’est B1). Aucune maquette n’est une référence : la
maquette exploratoire du 25/11 a des défauts reconnus (pas absents du QG Android, catalogue sportif réduit, Communauté et Boutique
hors des accès principaux, espace Coach non représenté, Aventure Web confuse, identité générique, décor montagnard répétitif) ; ce
relevé dit lesquels existent aussi dans le produit réel.

## 1. Méthode et limites (à lire avant les chiffres)

| Mesure | Outil | Conditions | Limite |
|---|---|---|---|
| Web : captures, temps jusqu’à page utilisable, tas JS, requêtes/poids, débordement, axe WCAG 2.1 A/AA, navigation visible, cibles < 24 px | `tools/v2/a3-ux-baseline.mjs` (reproductible : `pnpm run build` puis `node tools/v2/a3-ux-baseline.mjs docs/v2/a3 --shots`) | `dist/` local, Chromium headless, réseau extérieur coupé (mode invité/local, pas de Supabase), horloge fixée au 30/11/2026, animations réduites, 2 états (nouvel invité, compte local de 400 séances sur 12 sports), largeurs 320/390/414/768/1440 | conteneur 4 cœurs chargé par d’autres tests : valeurs **relatives** pour comparer B1/B3, pas des mesures téléphone ; les écrans qui exigent un compte serveur (Coach actif, clubs réels) sont vus dans leur état invité |
| Android : captures des écrans natifs | `mobile/scripts/preview-shots.mjs` sur l’export Web `TITAN_PREVIEW=1` (vrais écrans React Native, données fictives « Camille ») | 412 × 915 dp | **ce n’est pas un appareil** : polices, ombres, gestes, permissions, GPS, mémoire et TalkBack ne sont pas mesurés ; les captures d’émulateur (Maestro) de la CI Android sont dans les artefacts du run de la PR |
| Poids des ressources | `du`/`find` sur `dist/` et bundle Metro `expo export:embed` (release) | build local du SHA | — |
| Accessibilité | axe-core 4.10.2 | 31 pages × 5 largeurs | axe ne remplace ni TalkBack ni un test humain |

Rien ici n’est une validation humaine. Les captures pleine page Web montrent la barre d’onglets fixe au milieu de l’image : artefact de
capture (élément `position: fixed`), pas un défaut.

## 2. Captures

- Web : `docs/v2/a3/web/<page>-<guest|populated>-<390|1440>.jpg` — 31 pages × 2 largeurs (application : 2 états).
- Android : `docs/v2/a3/android/<Écran>.jpg` (premier écran) et `<Écran>-long.jpg` (écran entier) — 65 écrans/états, dont les quatre
  mondes (`World_id_aube`, `World_id_marees`, `World_id_forge`, `World_id_givre`), `QG`, `QG_state_empty`, `QG_state_steps`, `Steps`,
  `Community`, `Atelier`, `TitanPlus`, `WebHub`, `GpsRecord`, `Routes`, `Places`, `RoutePlanner`, `Sources`, `HistoryImport`, `Pending`,
  `SessionForm_*`, `SessionResult_*`, `Onboarding_state_new`, `Welcome`, `Login`, `Signup`, `Settings`, `Privacy`, `DeleteAccount`.
- Mesures brutes : `docs/v2/a3/web-baseline.json` (199 mesures).

## 3. Carte de navigation réelle

### Web (`js/app/shell-nav.js`)
- **Territoires principaux** (barre d’onglets du téléphone, rail du bureau) : QG `/aujourdhui` · Progrès `/stats` · Séance `/training`
  (« Nouvelle séance » sur le rail) · Aventure `/adventure` · Profil `/profile`.
- **Secondaires** : Communauté `/social`, Coaching `/coaching`, Atelier `/boutique`, Assistance `/service`. Sur le **bureau** ils sont
  dans le rail (1 clic). Sur **téléphone** ils sont derrière le bouton « Plus » de l’en-tête (2 touchers) ; Communauté a aussi une
  entrée sur le QG (« Ma communauté »).
- Sous-navigation Progrès : Semaine · Journal · Records · Carrière · Objectifs. Séance : Enregistrer · Prévoir · Sortie GPS (si
  `screens.gps`, fermé par défaut ; la page `/sortie` dit « bientôt »). LIVE : `/seance-live`.

### Android (`mobile/src/navigation`)
- 5 onglets : QG · Progrès · **Séance** (bouton central) · Aventure · Profil ; 52 écrans de pile.
- Communauté : entrée « Ma communauté » du QG et Profil ; onglets internes Amis · Moments · Défis · Guilde ; Cordée et clubs dans
  `CommunityPanels` (saison/rencontre/agenda derrière leurs drapeaux, fermés).
- Boutique : `Atelier` depuis Profil ; TITAN+ : `TitanPlus`.
- **Coach** : pas d’espace coach natif. Côté sportif : « Mes suivis de coaching » (Communauté) → propositions, retours, programmes,
  bilans (drapeaux `screens.coach_*` fermés). Côté coach : `WebHub` ouvre le site.

### Nombre d’actions (relevé sur les contrôles réellement présents, invité, téléphone)
| Tâche | Web téléphone | Android | Note |
|---|---|---|---|
| Ouvrir Communauté depuis le QG | 1 (lien « Ma communauté ») ou 2 (Plus → Communauté) | 1 (« Ma communauté ») | |
| Ouvrir Coaching | 2 (Plus → Coaching) | 2–3 (Communauté → Mes suivis) ; espace coach : Web | **écart de plateforme** |
| Ouvrir la Boutique (Atelier) | 2 (Plus → Atelier) | 2 (Profil → Atelier) | non visible dans les accès principaux |
| Enregistrer une séance manuelle | 4 (Séance → sport → durée → Enregistrer) + confirmation | 4 (Séance → sport → durée → Enregistrer) | 260 sports au catalogue Web (Endurance 106, Force 23, Technique 44, Jeu & combat 81, Mobilité 6), 12 raccourcis |
| Lancer une sortie GPS | Séance → Sortie GPS (drapeau fermé : page « bientôt ») | Séance → Suivre ma sortie en GPS | GPS réel non testé (pas d’appareil) |
| Voir ses pas du jour | **absent du QG Web** | carte des pas du QG **seulement si le compteur TITAN est activé** (`QG_state_steps`) ; écran `Steps` | défaut F5 bis confirmé côté Web ; Android conditionnel |

## 4. Piliers visibles (F5 bis) — produit réel vs maquette

| Pilier | Web | Android | Constat pour B1 |
|---|---|---|---|
| Pas (jour, objectif, historique, provenance, synchro) | aucune carte de pas au QG (invité et compte de 400 séances) | `StepsCard` au QG si compteur activé ; écran `Steps` (historique, provenance, paliers) | à rendre visible sans masquer la règle XP existante |
| Catalogue sportif | complet (260 sports, 5 familles, recherche) | `SportPicker` / `Sports` sur le même moteur copié | la maquette réduisait le catalogue : **ne pas réduire** |
| Communauté (amis, Moments, défis, binômes, Cordées, guildes/clubs, saisons, rencontres, agenda, classements, partage) | `/social` + entrée QG ; secondaire sur téléphone | onglets Amis/Moments/Défis/Guilde + panneaux | accès principal absent sur téléphone Web |
| Boutique (solde, catalogue, acquisition, équipement, droits, inventaire) | `/boutique` (secondaire) | `Atelier` depuis Profil | absente des accès principaux sur les deux plateformes |
| Coach / Coach Ultra | `/coaching` complet (espace coach + sportif), `/athlete` | sportif seulement ; coach via Web | **espace coach conditionnel non représenté sur Android** |
| Quatre mondes RPG | `/adventure` | `Adventure`, `World` (aube, marées, forge, givre), `Camp`, `Sentiers` | Aventure Web jugée confuse par la revue maquette : à recetter auprès de novices (B1/B3) |

## 5. Mesures Web (mode invité/local, conteneur, 01/12/2026)

Synthèse : **0 violation axe** WCAG 2.1 A/AA sur 199 mesures ; **0 débordement horizontal** de 320 à 1440 px ; **0 erreur JS** ;
tas JS ≤ 6 Mo ; p95 « page utilisable » des pages applicatives **431 ms** ; poids transféré d’une page applicative 1,8 à 2,7 Mo
(fond illustré + scripts ; sans cache). Les pages publiques ont 23 à 26 cibles < 24 px (liens de pied de page, à revoir en B1).

| Page | Route | prêt 390 invité (ms) | prêt 390 400 séances (ms) | prêt 1440 (ms) | tas JS 390 (Mo) | requêtes / Ko (390) | débordement horizontal | violations axe (ids, 390) | entrées de navigation visibles (390) | éléments interactifs 390 / cibles < 24 px | erreurs JS |
|---|---|---|---|---|---|---|---|---|---|---|---|
| assistance | `/service` | 88 | 123 | 98 | 1.4 | 11 / 283 | non | 0 | Fonctionnalités · Progression · Aventure · Coachs · TITAN+ · Bien démarrer · Comprendre mes données · Se connecter · Bug ou problème techniqueSéance en attente, installation ou mesure à corriger. | 73 / 25 | 0 |
| atelier-boutique | `/boutique` | 280 | 237 | 292 | 3.8 | 43 / 1992 | non | 0 | QG · Progrès · Séance · Aventure · Profil | 11 / 0 | 0 |
| athlete | `/athlete` | 138 | 162 | 172 | 2.7 | 26 / 1297 | non | 0 |  | 3 / 0 | 0 |
| aventure | `/adventure` | 302 | 289 | 384 | 4.7 | 65 / 2504 | non | 0 | QG · Progrès · Séance · Aventure · Profil | 29 / 0 | 0 |
| carriere | `/carriere` | 255 | 319 | 214 | 3.8 | 51 / 2008 | non | 0 | Semaine · Journal · Records · Carrière · Objectifs · QG · Progrès · Séance · Aventure | 18 / 0 | 0 |
| coaching | `/coaching` | 225 | 263 | 283 | 4.7 | 52 / 2187 | non | 0 | QG · Progrès · Séance · Aventure · Profil | 10 / 0 | 0 |
| communaute | `/social` | 636 | 351 | 253 | 4.9 | 61 / 2264 | non | 0 | QG · Progrès · Séance · Aventure · Profil | 10 / 0 | 0 |
| defi | `/defi` | 194 | 294 | 283 | 4.1 | 40 / 1901 | non | 0 | QG · Progrès · Séance · Aventure · Profil | 9 / 0 | 0 |
| journal | `/journal` | 253 | 282 | 271 | 5 | 64 / 2490 | non | 0 | Semaine · Journal · Records · Carrière · Objectifs · QG · Progrès · Séance · Aventure | 28 / 0 | 0 |
| live | `/seance-live` | 174 | 146 | 170 | 5 | 45 / 2081 | non | 0 | QG · Progrès · Séance · Aventure · Profil | 9 / 0 | 0 |
| login | `/login` | 72 | 95 | 117 | 2.1 | 15 / 724 | non | 0 | Conditions · Confidentialité · Assistance | 13 / 0 | 0 |
| objectifs | `/objectifs` | 185 | 242 | 358 | 4.6 | 43 / 1939 | non | 0 | Semaine · Journal · Records · Carrière · Objectifs · QG · Progrès · Séance · Aventure | 21 / 0 | 0 |
| onboarding | `/onboarding` | 205 | 174 | 230 | 4.6 | 41 / 1911 | non | 0 |  | 20 / 0 | 0 |
| prevoir | `/prevoir` | 596 | 320 | 301 | 4.8 | 51 / 2159 | non | 0 | Enregistrer · Prévoir · QG · Progrès · Séance · Aventure · Profil | 29 / 0 | 0 |
| profil | `/profile` | 320 | 368 | 302 | 5 | 56 / 2112 | non | 0 | Personnaliser · Insignes d’aventureUn insigne par chapitre terminé0 / 36 · Mes objectifs · Mon historique · QG · Progrès · Séance · Aventure · Profil | 50 / 2 | 0 |
| progres | `/stats` | 344 | 339 | 344 | 4.8 | 69 / 2437 | non | 0 | Semaine · Journal · Records · Carrière · Objectifs · QG · Progrès · Séance · Aventure | 25 / 0 | 0 |
| qg | `/aujourdhui` | 210 | 162 | 242 | 4.3 | 55 / 2127 | non | 0 | Ma communautéAmis, défis, clubs · Prévoir ma semaineTes jours de sport, à l’avance · QG · Progrès · Séance · Aventure · Profil | 17 / 1 | 0 |
| records | `/records` | 191 | 193 | 346 | 5 | 51 / 2067 | non | 0 | Semaine · Journal · Records · Carrière · Objectifs · QG · Progrès · Séance · Aventure | 20 / 0 | 0 |
| recours | `/recours` | 269 | 149 | 219 | 4.1 | 38 / 1824 | non | 0 | QG · Progrès · Séance · Aventure · Profil | 9 / 0 | 0 |
| seance | `/training` | 210 | 172 | 173 | 5 | 50 / 2163 | non | 0 | Enregistrer · Prévoir · QG · Progrès · Séance · Aventure · Profil | 37 / 0 | 0 |
| sortie-gps | `/sortie` | 391 | 189 | 453 | 4.8 | 52 / 2274 | non | 0 | Enregistrer · Prévoir · Sortie GPS · QG · Progrès · Séance · Aventure · Profil | 12 / 0 | 0 |
| titan-plus | `/titan-plus` | 104 | 112 | 138 | 0.9 | 9 / 290 | non | 0 | Fonctionnalités · Progression · Aventure · Coachs · TITAN+ · Bien démarrer · Comprendre mes données · Se connecter · TITAN+ · bientôt | 53 / 23 | 0 |
| accueil | `/` | 107 | — | 73 | 0.9 | 10 / 320 | non | 0 | Fonctionnalités · Progression · Aventure · Coachs · TITAN+ · Bien démarrer · Comprendre mes données · Se connecter · TITAN+ · bientôt | 58 / 24 | 0 |
| changelog | `/changelog` | 76 | — | 95 | 1.4 | 8 / 238 | non | 0 | Fonctionnalités · Progression · Aventure · Coachs · TITAN+ · Bien démarrer · Comprendre mes données · Se connecter · TITAN+ · bientôt | 37 / 23 | 0 |
| debuter | `/debuter-titan` | 62 | — | 51 | 1.4 | 8 / 237 | non | 0 | Fonctionnalités · Progression · Aventure · Coachs · TITAN+ · Bien démarrer · Comprendre mes données · Se connecter · Accueil | 45 / 23 | 0 |
| fonctionnalites | `/fonctionnalites` | 50 | — | 79 | 1.4 | 8 / 245 | non | 0 | Fonctionnalités · Progression · Aventure · Coachs · TITAN+ · Bien démarrer · Comprendre mes données · Se connecter · TITAN+ · bientôt | 48 / 23 | 0 |
| legal-confidentialite | `/legal_privacy` | 57 | — | 90 | 0.9 | 8 / 259 | non | 0 | Fonctionnalités · Progression · Aventure · Coachs · TITAN+ · Bien démarrer · Comprendre mes données · Se connecter · Confidentialité | 50 / 26 | 0 |
| niveaux-xp | `/niveaux-et-xp` | 79 | — | 98 | 1.4 | 8 / 242 | non | 0 | Fonctionnalités · Progression · Aventure · Coachs · TITAN+ · Bien démarrer · Comprendre mes données · Se connecter · Accueil | 50 / 23 | 0 |
| pour-les-coachs | `/pour-les-coachs` | 62 | — | 77 | 1.4 | 8 / 239 | non | 0 | Fonctionnalités · Progression · Aventure · Coachs · TITAN+ · Bien démarrer · Comprendre mes données · Se connecter · Accueil | 46 / 24 | 0 |
| sports | `/sports` | 69 | — | 73 | 1.4 | 8 / 242 | non | 0 | Fonctionnalités · Progression · Aventure · Coachs · TITAN+ · Bien démarrer · Comprendre mes données · Se connecter · TITAN+ · bientôt | 44 / 23 | 0 |
| supprimer-compte | `/supprimer-mon-compte` | 131 | — | 59 | 1.4 | 8 / 237 | non | 0 | Fonctionnalités · Progression · Aventure · Coachs · TITAN+ · Bien démarrer · Comprendre mes données · Se connecter · Confidentialité | 48 / 26 | 0 |


## 6. Poids des ressources

| Ressource | Poids |
|---|---|
| `dist/` complet | 18 Mo (169 JS = 4,6 Mo ; 24 CSS = 750 Ko ; 110 WebP = 10,7 Mo ; 2 polices WOFF2 = 228 Ko ; 53 HTML = 574 Ko) |
| Plus gros fichiers | `js/core/sports-catalog.js` 416 Ko ; décors `assets/renaissance/*.webp` 278–386 Ko ; `image/boss/*.webp` 220–296 Ko ; `js/titan_features.js` 224 Ko |
| Android : bundle JS Metro release | 4,66 Mo + 50 ressources (1,3 Mo) |
| Android : APK/AAB | mesuré par la CI (job « APK et AAB release », artefact du run de la PR) |

## 7. Inventaire du système visuel (existant, à reprendre par B1)

- **Charte de référence** : `DESIGN.md` (« Programme », 16/11/2026) — fond nuit, une couleur plate par espace (QG cyan `#3DD9E8`,
  Séance lime `#D7F25A`, Progrès azur `#9CC3FF`, Aventure mousse `#7FE0B0`, Profil craie `#E9EDE8`, Communauté corail `#FF9B7A`),
  cyan = progression, ambre `#F4BB54` = records ; une famille de caractères en trois chasses.
- **Tokens** : Android `mobile/src/theme/tokens.ts` (couleurs, polices) ; Web `css/ascension.css` + `css/ascension-app.css`
  (182 propriétés personnalisées dans `css/`). Test `tests/css-tokens.test.mjs`.
- **Composants Android** : 85 composants `mobile/src/components/*` (Button, Card, Chip, Dialog, Sheet, Segmented, Toggle, Field,
  Picker, Toast, States, ListRow, Section, Screen, Progress, Charts, StepsCard, SyncCard, Gps*, Adventure*, Coach/Community panels…).
- **Web** : 25 feuilles de style, dont des couches historiques (`style.css`, `design-system.css`, `signature.css`, `one-*.css`,
  `profile-v13.css`, `journey-v13.css`).
- **Ressources officielles existantes** : logos `image/titan-mark.svg`, `image/titan-plus-logo.svg`, `image/titan-coach-logo.svg`,
  `image/titan-coach-ultra-logo.svg`, icônes PWA `image/logo-*.png` ; insignes de rang `assets/ranks/*` ; avatars
  `assets/renaissance/*-s.webp` ; décors des mondes `assets/renaissance/*.webp` ; boss `image/boss/*` ; icônes de sport
  (`js/app/sport-icons.js`, `mobile` `sportIcons`) ; polices `css/fonts/`. Les icônes provisoires de #147 **ne sont pas** des
  ressources validées.

### Incohérences et défauts constatés
1. **226 couleurs hexadécimales distinctes** dans `css/` pour une charte qui en définit une vingtaine : couches historiques non
   retirées.
2. Police **« Russo One »** codée en dur à 14 endroits de `css/style.css` hors des tokens (`--font-display`, `--font-ui`).
3. Navigation secondaire différente selon la plateforme (Web : menu « Plus » ; Android : Communauté par le QG, Atelier par le Profil,
   Coach sur le Web).
4. Pas absents du QG Web ; conditionnels sur Android.
5. Cibles tactiles < 24 px sur les pages publiques (pied de page).
6. Captures fixées au 30/11 : les textes dépendent de la date ; B1 doit garder l’horloge figée pour comparer.

## 8. GPS / LIVE

- Web `/sortie` : drapeau `screens.gps` fermé par défaut → page explicative (« bientôt ») ; LIVE `/seance-live` disponible.
- Android : `GpsRecord`, `Routes`, `RoutePlanner` (sans fournisseur de routage : panneau explicatif, aucun faux itinéraire),
  `Places`, `LiveSession`.
- **Non mesurés** : précision GPS, arrière-plan, écran verrouillé, arrêt de 20 min, batterie, mémoire : exigent le S23
  (`docs/V177_RECETTE_S23.md`). Les moteurs sont couverts par des tests sur sorties synthétiques (`tests/gps-*.test.mjs`, Jest `gps*`).

## 9. Ce que B1 reçoit

- SHA fonctionnel unique (§ en-tête), parcours et droits testés (`V20_MATRICE_NON_REGRESSION.md`), écarts ouverts
  (`V20_RAPPORT_FINAL.md` § anomalies), cette baseline, les captures et `web-baseline.json` pour la comparaison B3.
- Après toute modification, B1/B2 rejouent `pnpm run verify`, `test:db`, la suite Playwright, Jest et ce script de baseline.
