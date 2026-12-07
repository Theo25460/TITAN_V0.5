# M1 — Baseline au SHA B2 et carte de parcours

- **SHA de départ (B2 final)** : `16f38804b1958bb8ad7512563a183a2ff340a8d8` (branche B2 `claude/fervent-galileo-mp6xmi`). Branche M1 : `claude/amazing-ride-nc1rhe`.
- **Date des preuves** : 07/12/2026. Mesures sur `dist/` construit localement (`node tools/build-public.mjs`), Chromium (Playwright), réseau externe coupé, navigateur vierge, aucun compte, flags par défaut du dépôt.
- **Outil reproductible** : `tools/v2/m1-journeys.mjs` (`node tools/build-public.mjs && node tools/v2/m1-journeys.mjs <dossier>`). Captures et rapport : `captures/avant/` (baseline) et `captures/apres/` (fin M1). Viewports 390 × 844 et 1440 × 900.
- **Limites** : aucun trafic réel, aucune mesure d'audience consultée (pas d'accès GA4 ni à `analytics_events` de production). Les temps sont ceux de cette machine, pas d'un téléphone. **Android** n'a pas été lancé sur appareil ni émulateur dans cette session : son état est lu dans le code (`mobile/src/screens/auth/WelcomeScreen.tsx`). La fiche Play n'a pas été ouverte (domaine non autorisé par le proxy).

## 1. Inventaire utile au parcours (code effectif)

| Élément | Où | État au SHA B2 |
|---|---|---|
| Accueil public, pages sport (SEO) | `tools/build-public-site.mjs`, `tools/build-public-docs.mjs`, `tools/lib/public-template.mjs` → HTML commités | H1 de marque, maquette statique « données fictives », 4 liens « Commencer » vers `/onboarding` |
| Scripts autorisés sur les pages publiques | `tools/lib/seo-guard.mjs` (`SCRIPT_ALLOW`) | `pwa.js`, `passage.js`, `ga4-consent.js`, `play-store.js` |
| Premier écran | `js/app/onboarding.js` (« Par quoi commences-tu ? ») | Puces de sports populaires, course en premier, statut « sans compte » sous la ligne de flottaison à 390 px |
| Mode découverte Web | `js/state.js` (`titanGuestId`, clé `titan_guest_device_id_v1`), `js/training-store.js` (IndexedDB `titan-training`) | Vraies séances locales, sans compte ; import explicite et idempotent (`js/app/data.js`, `client_event_id`, `titan_guest_imported_v1`) |
| Authentification | `js/app/auth.js` (`nextUrl()` même origine) | Connexion respecte `next` ; **création de compte l'ignorait** (toujours `/onboarding`) |
| Android | `mobile/src/screens/auth/WelcomeScreen.tsx` | « Essayer sans compte » seulement si le flag `auth.anonymous` est ouvert (comptes Supabase anonymes) : **fermé**. Visite guidée (Tour) accessible avant compte |
| Mesure | `js/app/analytics.js` (`analytics_events`, noms fermés par RLS — `docs/ANALYTICS_EVENTS_V300.md`), `js/ga4-consent.js` (GA4 sur accord explicite) | Conversions GA4 : `sign_up`, `first_session_confirmed`, `second_session_confirmed` |
| Stockage local de la découverte | `localStorage`, IndexedDB | Aucune action pour l'effacer depuis l'app ; durée de conservation non dite |

## 2. Carte de parcours par entrée (baseline)

Actions utiles = gestes nécessaires pour atteindre l'étape suivante. Données demandées = ce que l'étape exige de saisir.

| Entrée | Étapes observées | Actions utiles | Données demandées | Défaut prouvé | Gravité |
|---|---|---|---|---|---|
| Recherche générique → `/` | H1 → « Commencer · 2 minutes » ou « Voir comment ça marche » (ancre texte) | 1 (Commencer) | aucune | F1, F7 | P1 / P3 |
| Recherche sport → `/suivi-velo` | CTA « Commencer » → `/onboarding` → puces (course en premier) → choisir vélo | 3 | aucune | F2 | P1 |
| Accès direct / Play → `/onboarding` | Sport → formulaire → enregistrer | 5 (J5, 1,7 à 2,2 s sur cette machine) | valeurs de séance | F3 | P2 |
| Après séance de découverte → QG → « Créer un compte » | `/login?mode=signup` → formulaire 3 champs + 2 cases → `/onboarding` | 5 | nom affiché, e-mail, mot de passe | F4 | P1 |
| Profil invité | « Garder tes séances » | — | — | F5 | P2 |
| Android neuf | Welcome → Tour ou compte (découverte fermée par flag) | — | — | F8 (contrainte honnête) | P3 |
| Publicité / social / QR / invitation / lien de séance | **Aucune campagne ni URL dédiée n'existe** ; mêmes destinations que ci-dessus. Matrice préparée : `M1_ACQUISITION.md` | — | — | — | — |

## 3. Dix frictions, classées (preuve, hypothèse ou contrainte)

| # | Friction | Nature | Preuve (rapport `captures/avant/report.json`) | Gravité | Suite M1 |
|---|---|---|---|---|---|
| F1 | Aucune démonstration tangible sans engagement : la maquette du héros est statique, « Voir comment ça marche » mène à un texte | Défaut prouvé | J3 `present: false` | P1 | Corrigé : « Essayer un exemple » |
| F2 | L'intention sport est perdue : `/suivi-velo` → `/onboarding`, course en premier | Défaut prouvé | J4 `ctaHref: /onboarding`, `firstChip: running`, `highlighted: 0` | P1 | Corrigé : `?sport=` jusqu'au premier écran |
| F3 | Le statut « sans compte » et « J'ai déjà un compte » ne sont pas dans la première vue à 390 px | Défaut prouvé | J2 @390 `discoveryNoticeInView: false` | P2 | Corrigé |
| F4 | La création de compte ignore `next` ; le lien du QG invité ne porte pas de retour | Défaut prouvé | `js/app/auth.js` (code), J5 `signupHref: /login?mode=signup` | P1 | Corrigé |
| F5 | Pas d'effacement des données de découverte, pas de durée dite | Défaut prouvé | J5 `eraseAction: 0` | P2 | Corrigé |
| F6 | Le bandeau de consentement couvre le bas de la première vue | Contrainte légitime | captures | P3 | Conservé (refuser aussi simple qu'accepter) |
| F7 | 4 liens « Commencer » identiques sur l'accueil | Observation | J1 `onboarding-links: 4` | P3 | Non modifié : hypothèse d'expérience (backlog) |
| F8 | Android : pas de découverte sans compte | Contrainte (flag fermé, comptes anonymes) | `WelcomeScreen.tsx` | P3 | Non modifié ; Tour honnête conservé |
| F9 | L'inscription exige un nom affiché | Observation | J6 `fields: 3` | P3 | Conservé (contrat d'auth existant) |
| F10 | La maquette du héros montre XP et niveau d'abord | Hypothèse marketing | captures J1 | — | Non modifié : expérience H1 (`M1_MESURE.md`) |

Aucun P0 (sécurité/données) relevé au SHA B2 sur ces parcours.

## 4. Visite récurrente, compte existant, interruption, réseau

| Cas | Constat (automatisé, cette machine) |
|---|---|
| Visite récurrente sans compte avec séances | `/onboarding` conserve le choix « Plus tard » et la reprise de brouillon B2 (`tests/e2e/onboarding-resume.e2e.mjs`) |
| Compte existant | Connexion directe depuis l'en-tête (2 liens) et le premier écran (1 lien) — J6 |
| Session interrompue | Brouillon de séance conservé (B2, `tests/e2e/onboarding-resume.e2e.mjs`) |
| Hors ligne / réseau lent | Couverts par B2 (`tests/e2e/viewports.e2e.mjs`, PWA) ; **pas re-mesurés sur appareil en M1** |
