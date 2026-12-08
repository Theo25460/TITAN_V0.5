# M1 — Handoff B3, backlog résiduel et rollback

## 1. Candidat

- Branche : `claude/amazing-ride-nc1rhe`. **Non fusionnée, non publiée, aucune PR ouverte.**
- SHA de départ (B2) : `16f38804b1958bb8ad7512563a183a2ff340a8d8`.
- Commits M1, dans l'ordre :
  - `ec8122b` vague 0 (baseline, benchmark) ;
  - `8351243` vague 2 (exemple, intention de sport) ;
  - `8e3abb0` vague 3 (retour après inscription, effacement, événements consentis) ;
  - puis le commit de documentation de la vague 4.
- **SHA final M1** : le dernier commit de la branche, tel qu'il figure dans le statut de l'onglet M1. B3 reprend exactement ce SHA.
- Flags : **aucun ajouté ni modifié**. `auth.anonymous` (Android) reste fermé.
- Migrations : **aucune**. Dépendances : **aucune**. Coût : aucun.

## 2. Chemins modifiés

| Domaine | Fichiers |
|---|---|
| Exemple (build) | `tools/lib/m1-preview.mjs` (nouveau), `tools/build-public-site.mjs`, `tools/build-public-docs.mjs`, `tools/lib/public-template.mjs`, `css/public.css` |
| Pages générées | `index.html`, `suivi-velo.html`, `journal-course-a-pied.html`, `carnet-musculation.html`, `suivi-escalade.html` |
| Application | `js/app/onboarding.js`, `js/app/auth.js`, `js/app/qg.js`, `js/app/profil.js`, `css/one-entree.css` |
| Mesure | `js/ga4-consent.js` |
| Bouclier SEO | `tools/lib/seo-guard.mjs`, `tools/seo-render.mjs`, `tests/seo-crawl.test.mjs` |
| Tests et outils | `tests/e2e/m1-conversion.e2e.mjs`, `package.json` (liste e2e), `tools/v2/m1-journeys.mjs`, `tools/v2/m1-variants.mjs` |
| Dossier | `docs/v2/marketing/` |

## 3. Ce que B3 doit recetter (sans abaisser les exigences)

1. MREC-01, 02, 04, 15 avec des personnes et des appareils réels : compréhension à 5 s (R comparée à A et C), non-RPG, lecteur d'écran, police agrandie, réseau lent, Android neuf.
2. MREC-08 et 10 contre un **vrai** Supabase de recette : inscription, retour `next`, import des séances de découverte, deux comptes sur un appareil, effacement.
3. MREC-11 depuis les navigateurs intégrés (Instagram, TikTok) et le retour arrière.
4. Seuil B3 : première séance simple en 60 s pour au moins 80 % des novices, à mesurer sur personnes réelles depuis `/` → exemple → séance.
5. Bouclier SEO en contexte production sur le build de recette.

## 4. Backlog résiduel (hors M1 ou décision du propriétaire)

| # | Élément | Raison du report | Décideur |
|---|---|---|---|
| R-1 | Événements « inscription démarrée/abandonnée » et « retour à l'intention » | Nouveau nom maison, donc migration RLS, ou nouvel événement GA4 | Propriétaire |
| R-2 | Expériences H1 à H4 (`M1_MESURE.md`) | Accord et volume de trafic requis ; tests qualitatifs d'abord | Propriétaire |
| R-3 | Découverte Android sans compte anonyme (locale) | Chantier mobile, pas une retouche M1 | Propriétaire / C1 |
| R-4 | Appareil partagé : demander « ces séances sont-elles les tiennes ? » avant import | Changement du flux d'import B2 | B3 / propriétaire |
| R-5 | Réduire les 4 « Commencer » de l'accueil (F7) | À trancher par H4, pas par goût | Propriétaire |
| R-6 | Filtre « trafic interne » GA4 et rétention GA4 | Réglage de la console GA4 | Propriétaire |
| R-7 | Exemple sur `/aventures-sportives` et `/pour-les-coachs` | Contenu coach à valider (droits réels) | Propriétaire |
| R-8 | Benchmark en parcours réels (domaines bloqués par le proxy) | Accès réseau | Propriétaire |
| R-9 | Inscription avec confirmation par e-mail : `next` n'est pas transporté (le lien de confirmation ouvre `/onboarding`, liste de redirection Supabase) ; seule la note « séances de découverte » du premier écran guide vers l'import | Changement de configuration Auth (redirections autorisées) | Propriétaire / B3 |

## 5. Rollback

Aucun flag, aucune migration, aucune donnée serveur touchée : le retour arrière se fait par Git, sans effet sur les comptes.

- Tout M1 : `git revert` des commits M1 du plus récent au plus ancien, puis `node tools/build-public.mjs` et le Bouclier SEO.
- Partiel :
  - revert de `8e3abb0` seul : retire le retour `next` à l'inscription, l'effacement et les événements, et garde l'exemple ;
  - revert de `8351243` seul : retire l'exemple et l'intention de sport, puis régénérer les pages.
- Données locales après rollback : les séances de découverte restent lisibles par B2 (même stockage). L'événement `m1_*` disparaît de GA4 sans autre effet.
