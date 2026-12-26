# Fiche Google Play — français (langue de référence)

**La seule fiche Play française du dépôt.** Textes choisis par l'audit d'acquisition de décembre 2026 (mission R10). L'anglais
(`play-store.en.md`) et l'allemand (`play-store.de.md`) la traduisent. Coller chaque bloc `text` tel quel dans la Play Console, puis garder ce
fichier identique à la fiche en ligne : toute retouche faite là-bas se recopie ici.

- `node mobile/docs/store/check-store-limits.mjs` vérifie les limites ; `tests/fiche-play.test.mjs` vérifie que les trois langues se suivent.
- L'application publiée affiche des publicités (`ads=live`) : ne jamais écrire « sans publicité » ici.
- Ne pas citer de prix (Google Play l'affiche), ni Garmin tant que la connexion n'a pas été validée avec un compte réel.
- La politique de confidentialité est unique pour l'application : `https://titan-app.fr/legal_privacy`.

## Nom — `title` (30 caractères max)

```text
TITAN Ascent : journal sportif
```

## Description courte — `short_description` (80 caractères max)

```text
Carnet de tous tes sports : séances, GPS, records et aventure RPG.
```

## Description complète — `full_description` (4000 caractères max)

```text
TITAN Ascent est un journal d'entraînement pour tous tes sports. Tu notes ce que tu as vraiment fait, tu vois tes progrès, et chaque séance fait avancer une aventure.

UN SEUL CARNET POUR TOUS TES SPORTS
• 260 sports : musculation, course à pied, vélo, natation, escalade, randonnée, sports collectifs et bien d'autres.
• Chaque sport a ses mesures : séries, répétitions et charges en musculation, distance et allure en course, cotations de blocs et de voies en escalade.
• Tu saisis ta séance après l'effort, même sans réseau. Tu peux aussi enregistrer ta sortie avec le GPS.
• Tu as déjà un historique ? Importe-le à partir du fichier d'activités d'un export Strava.

DES PROGRÈS QUE TU COMPRENDS
• Un bilan de ta semaine et des réponses à des questions simples : est-ce que je m'entraîne plus qu'avant ? où va mon temps ?
• Tes records par sport et des objectifs avec une date.
• Le détail des séances derrière chaque chiffre.

UNE AVENTURE QUI SUIT TES SÉANCES
• Tu gagnes de l'expérience grâce à la durée et au ressenti de tes séances, avec les mêmes plafonds pour tout le monde.
• Tu montes en rang et tu traverses quatre mondes à ton rythme.
• L'aventure est facultative : le journal fonctionne sans elle.

AVEC TES AMIS, SI TU LE VEUX
• Tes amis sont ceux que tu acceptes. Rien n'est public par défaut.
• Lancez-vous un défi sans mise ou avancez à plusieurs vers un objectif commun, chacun avec son sport.

VERSION GRATUITE ET ABONNEMENT
• Le journal, les records et l'aventure sont accessibles sans abonnement.
• La version gratuite peut afficher des publicités. L'abonnement facultatif TITAN+ les retire et ajoute des analyses détaillées.
• Aucun abonnement ne donne d'expérience ni d'avance dans l'aventure.

TES DONNÉES
• Tes parcours GPS restent privés.
• Tu peux exporter ton journal et supprimer ton compte depuis l'application.
• Ton compte fonctionne aussi sur le site titan-app.fr.

TITAN Ascent n'est pas un dispositif médical et ne remplace pas l'avis d'un professionnel de santé.
```
