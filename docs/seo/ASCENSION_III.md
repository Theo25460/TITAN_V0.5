# SEO ASCENSION III — registre (23 décembre 2026)

Reprise des opérations I (PR #173, déjà dans `main`) et II (PR #174, ouverte, parcours navigateur en échec, jamais publiée).

## État trouvé

| Sujet | État réel au 23/12 |
|---|---|
| Ascension I : cotations de bloc, volume de musculation, conversions consenties | Terminé, dans `main` (84f7f81e) |
| Ascension II : `/outils-sport`, 16 calculateurs, notice v19 | Écrit, non publié. Deux échecs : liens non soulignés sur 17 pages (axe `link-in-text-block`), bouton principal couvert sur `/sports` mobile |
| Dates `lastmod` du sitemap | Absentes |
| « Alternative à Strava », « carnet à imprimer », cotations de voie | Aucune page |
| PR #172 (design) | Hors mission, non intégrée |

## Fait

- Les deux échecs d'Ascension II sont corrigés dans les gabarits (`css/sports-tools.css`, `tools/build-public-docs.mjs`).
- Trois pages, une intention chacune : `/alternative-strava`, `/modele-carnet-entrainement` (3 feuilles A4 et un CSV relu par l'import de TITAN),
  `/cotations-voies-escalade` (français ↔ YDS).
- `/aventures-sportives` vise « application de sport gamifiée » ; `/suivi-sportif` vise « application multisport » (l'accueil garde
  « application de suivi sportif »). Approbations dans `tools/seo/approvals.json`.
- Marque : nom de site « TITAN Ascent », variantes « TITAN » et « TITAN App », lien vers la fiche Google Play dans les données structurées.
- `lastmod` par page : `tools/data/page-dates.json`, empreinte du texte. Une date ne bouge que si le texte bouge.

Après une modification de texte : régénérer (`build-public-site`, `build-public-docs`, `build-public-i18n`), lancer
`node tools/update-page-dates.mjs`, puis régénérer une seconde fois.

## Sources et limites

- L'offre Strava et les équivalences de cotation ont été vérifiées par extraits de moteur de recherche, pas par lecture directe des pages.
  Les relire tous les trimestres.
- La colonne UIAA est absente à dessein : les tables publiées se contredisent.
- `/sortie` (GPS) est derrière le drapeau `screens.gps`, fermé : ne pas l'annoncer sur une page publique.

## Mesures avant (Observatoire du 21/12, données au 19/12)

| | 7 jours (13–19/12) | 28 jours |
|---|---:|---:|
| Impressions | 507 | 1 232 |
| Clics | 6 | 24 |
| CTR | 1,18 % | 1,95 % |
| Position moyenne | 15,76 | 17,98 |

Clics hors marque identifiables : 0. `/suivi-escalade` : 135 impressions, 0 clic. GA4 sur le mois : 26 utilisateurs, 41 sessions, environ 93 % en
direct, 2 sessions `google / organic`.

## Publication

Contrôles avant envoi : 1 384 parcours navigateur et 1 453 tests unitaires réussis, bouclier SEO sans P0 ni P1 sur 270 routes, aucun secret dans
l'historique.

Pousser sur `main` ne suffit pas. `tools/check-release-guard.mjs` refuse le build de production tant que `TITAN_APPROVED_RELEASE_SHA` (Netlify,
contexte production, portée Builds) ne vaut pas le commit exact. Ordre à suivre : créer le commit, inscrire son SHA dans la variable, pousser,
puis lancer la sonde « Sonde production » avec `expect_commit`. Le premier envoi (`263b1a34`) a échoué faute de cette étape ; l'ancienne version
est restée en ligne. Déploiement précédent, pour un retour arrière : `6b2bd50de4d7280675ace924` (commit `84f7f81e`).

## À surveiller

| Échéance | Indicateur | Lecture |
|---|---|---|
| J+7 | Sitemap relu, nouvelles pages explorées dans Search Console | Une page « détectée, non indexée » à J+7 est normale |
| J+30 | Impressions hors marque ; CTR et position de `/suivi-escalade` ; premières impressions des calculateurs | Comparer aux 28 jours ci-dessus |
| J+90 | Clics hors marque, inscriptions venues de `google / organic`, pages sans impression | Réécrire ou fusionner les pages sans impression |

## Reste au propriétaire

1. Search Console : renvoyer `https://titan-app.fr/sitemap.xml` (dernière lecture visible : 24 mai), puis demander l'indexation des pages nouvelles.
2. AdSense : lire le motif exact du refus dans la console (les e-mails ne le donnent pas).
3. Trancher : les pages promettent « Site sans publicité » alors qu'une demande AdSense existe. L'un des deux doit changer.
