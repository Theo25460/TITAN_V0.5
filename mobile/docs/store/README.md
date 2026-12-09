# Fiches des stores — App Store (FR, EN, DE) et Google Play (EN, DE)

> **Les textes anglais et allemands de ce dossier sont des traductions automatiques. Aucune personne ne les a relus.**
> **The English and German texts in this folder are machine translations, NOT reviewed by a person.**
> **Die englischen und deutschen Texte in diesem Ordner sind maschinelle Übersetzungen, von keinem Menschen geprüft.**
> Faire relire chaque fiche par une personne de langue maternelle avant de la coller dans App Store Connect ou la Play Console.

Le français est la langue de référence. La source de vérité est la fiche Google Play française de
`mobile/docs/PUBLIER_PLAY_CONSOLE.md` §3 (variante `ads=off`) : nom `TITAN — Ton sport réel` (22/30), description courte (73/80),
description longue. Les fiches d'ici la reprennent sans rien ajouter. La description App Store française est **identique** à la
description longue Play.

| Fichier | Store | Langue |
|---|---|---|
| `app-store.fr.md` | App Store | français (référence) |
| `app-store.en.md` | App Store | anglais (en-GB), traduction automatique |
| `app-store.de.md` | App Store | allemand (de-DE, « du »), traduction automatique |
| `play-store.en.md` | Google Play | anglais (en-GB), traduction automatique |
| `play-store.de.md` | Google Play | allemand (de-DE, « du »), traduction automatique |

La fiche Play française reste dans `PUBLIER_PLAY_CONSOLE.md` §3 : elle n'est pas dupliquée ici.

## Format

Chaque champ est le bloc ```` ```text ```` placé sous un titre `## …` qui nomme la clé du champ entre accents graves
(`` `name` ``, `` `keywords` ``…). On copie le contenu du bloc tel quel, sans les balises.

## Champs et limites

App Store Connect (par langue) :

| Clé | Champ App Store Connect | Limite | Remarque |
|---|---|---|---|
| `name` | Nom | 30 caractères | doit être libre sur l'App Store (non vérifié : aucun compte Apple) |
| `subtitle` | Sous-titre | 30 caractères | |
| `promotional_text` | Texte promotionnel | 170 caractères | modifiable sans nouvelle version |
| `description` | Description | 4000 caractères | |
| `keywords` | Mots-clés | **100 octets** UTF-8 | séparés par des virgules **sans espace** ; un accent compte 2 octets ; inutile de répéter les mots du nom |
| `whats_new` | Nouveautés de cette version | 4000 caractères | |
| `support_url` | URL d'assistance | URL | page du site dans la langue de la fiche |
| `privacy_url` | URL de la politique de confidentialité | URL | page du site dans la langue de la fiche (la version française prévaut) |
| `marketing_url` | URL marketing | URL | accueil du site dans la langue de la fiche |

Google Play (par langue) :

| Clé | Champ Play Console | Limite |
|---|---|---|
| `title` | Nom de l'application | 30 caractères |
| `short_description` | Description courte | 80 caractères |
| `full_description` | Description complète | 4000 caractères |

Dans la Play Console, l'URL de la politique de confidentialité est unique pour l'application : garder
`https://titan-app.fr/legal_privacy`.

## Nombre de caractères

Calculés par `node mobile/docs/store/check-store-limits.mjs` (caractères = points de code Unicode ; mots-clés en octets UTF-8).
Le script fait foi : relancer après chaque modification. Il sort en erreur (code 1) au moindre dépassement.

| Champ | Limite | FR | EN | DE |
|---|---:|---:|---:|---:|
| App Store `name` | 30 | 22 | 23 | 25 |
| App Store `subtitle` | 30 | 24 | 19 | 27 |
| App Store `promotional_text` | 170 | 136 | 105 | 140 |
| App Store `description` | 4000 | 1078 | 1024 | 1186 |
| App Store `keywords` | 100 octets | 97 | 94 | 97 |
| App Store `whats_new` | 4000 | 38 | 34 | 39 |
| Play `title` | 30 | 22 ¹ | 23 | 25 |
| Play `short_description` | 80 | 73 ¹ | 58 | 75 |
| Play `full_description` | 4000 | ¹ | 1024 | 1186 |

¹ Fiche française dans `PUBLIER_PLAY_CONSOLE.md` §3, non relue par le script.

Le script refuse aussi :

- un champ absent, vide ou inconnu ; des mots-clés avec une espace autour d'une virgule, vides ou répétés ;
- une URL hors de `https://titan-app.fr/` ou dont la page n'existe pas dans le dépôt ;
- dans une fiche **App Store**, tout ce que le lancement iOS n'a pas : achats, abonnements, TITAN+, prix, publicité (seul « sans
  publicité / no ads / ohne Werbung » est permis), Google, HealthKit, Health Connect, Garmin, Strava, compteur de pas, Android ;
- en anglais et en allemand, un synonyme interdit par `mobile/src/i18n/glossary.ts` (lu, jamais modifié).

## Ce que les fiches ne promettent pas

Lancement iOS **gratuit** : aucun achat ni abonnement sur iOS, aucune publicité, pas de connexion Google sur iOS (compte TITAN seul),
pas de HealthKit, pas de Health Connect sur iOS. E5 : l'iPhone compte les pas avec son podomètre (Core Motion, rien ne quitte le téléphone),
mais les fiches n'en font pas un argument (le contrôle refuse toujours « compteur de pas » dans une fiche App Store). Les fiches
Play (EN, DE) ne parlent pas non plus des pas ni des offres : elles traduisent la fiche française telle quelle. « Gratuit » reste vrai
sur Play même si les offres TITAN+ existent (facultatives, Play affiche « Achats intégrés ») ; « sans publicité » n'est vrai qu'avec
`ads=off` (sinon reprendre les textes de `docs/play-store/README.md` et les faire traduire).

## À vérifier avant de soumettre

1. **Relecture humaine** de chaque fiche EN et DE (ton : « du » en allemand, anglais britannique informel ; glossaire).
2. **Disponibilité du nom** `TITAN — Ton sport réel` / `TITAN — Your real sport` / `TITAN — Dein echter Sport` sur l'App Store (le nom
   est unique sur l'App Store ; non vérifiable sans compte Apple).
3. **Langue de l'interface** : l'app iOS doit réellement s'afficher en anglais et en allemand avant de publier une fiche EN ou DE.
4. **GPS écran verrouillé sur iPhone** : configuré (décision A3) mais pas encore testé sur un appareil. Les fiches ne parlent pas du
   GPS ; n'en rien dire tant que ce test n'est pas fait.
5. **Chat de guilde sur iOS** (règle Apple 1.2, `IOS_ARCHITECTURE_C1.md` P1-1 / A7) : les fiches citent « rejoins une guilde » ;
   s'assurer que la guilde est bien présente sur iOS au lancement, sinon retirer ce membre de phrase des trois fiches App Store.
6. **Pages du site** : les URL EN et DE (`/en/support`, `/en/privacy`, `/en/`, `/de/hilfe`, `/de/datenschutz`, `/de/`) doivent être en
   ligne avant la soumission (elles sont dans le dépôt, pas encore déployées). Les politiques de confidentialité traduites ne
   mentionnent pas iOS : la politique française ne le fait pas non plus.
7. **Captures d'écran iPhone** : à produire (les captures de `mobile/docs/play-store/` sont des écrans Android).
