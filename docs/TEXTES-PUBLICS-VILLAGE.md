# Village : textes publics prêts, non publiés

Rien ici n'est sur le site. Chaque texte part **le jour où sa fonction s'ouvre**, jamais avant : une page publique n'annonce pas une fonction fermée.
Avant cela : relecture par un avocat (données de santé, abonnement), puis par des personnes de langue maternelle anglaise et allemande.
Où les poser : TITAN+ dans `tools/build-public-site.mjs` (`neverChanges` et la carte de TITAN+), la confidentialité dans `legal_privacy.html`,
`en/privacy.html` et `de/datenschutz.html`, la suppression dans `supprimer-mon-compte.html`, `en/delete-account.html` et `de/konto-loeschen.html`.
Monter alors le numéro de version de la politique et sa date dans les trois langues.

## 1. TITAN+ : ce qu'il ne change jamais

Vrai dès aujourd'hui, et le reste. Remplace « pas d'avance sur les gardiens, les classements ou les défis communs ».

- **Français** : Aucun avantage dans les défis ni dans les classements.
- **English**: No advantage in challenges or in rankings.
- **Deutsch**: Kein Vorteil bei Herausforderungen und in Ranglisten.

## 2. TITAN+ : l'album du village

À publier avec le drapeau `screens.village`, sur la page TITAN+ seulement. Dans TITAN, l'invitation reste unique, au bout de l'album.

- **Français** : Avec TITAN+, les grands jours de ton village ont leur page. Tu y retrouves ta séance de ce jour-là. Les habitants t'écrivent aussi des
  lettres. Si tu arrêtes, ce que tu as déjà ouvert et reçu reste à toi.
- **English**: With TITAN+, the big days of your village get their own page. You find your session of that day there. The villagers write you letters
  too. If you stop, what you have already opened and received stays yours.
- **Deutsch**: Mit TITAN+ bekommen die großen Tage deines Dorfes eine eigene Seite. Du findest dort dein Training von diesem Tag. Die Bewohner
  schreiben dir auch Briefe. Wenn du aufhörst, bleibt dir, was du schon geöffnet und erhalten hast.

## 3. Confidentialité : le village et sa mémoire

Une ligne du tableau « Données traitées et finalités », à la place de celle de l'Atlas si l'Atlas reste fermé.

| | Catégorie | Données | Pourquoi | Base légale |
|---|---|---|---|---|
| **Français** | Village | Ta partie : tes bâtiments, tes habitants et leur jour d'arrivée, tes styles, tes pièces et le journal de tes gestes. Tes jours actifs, tirés de tes séances. Sa mémoire : les lettres reçues et ta réponse, les pages et les bilans ouverts, les souvenirs que tu masques, par leur nom et leur jour. Les textes sont écrits sur ton appareil et ne nous sont pas envoyés | Te laisser jouer et retrouver ton village sur chacun de tes appareils | Exécution du service, à ton initiative |
| **English** | Village | Your game: your buildings, your villagers and the day they arrived, your styles, your coins and the log of your actions. Your active days, taken from your sessions. Its memory: the letters received and your answer, the pages and reports opened, the memories you hide, by name and day. The texts are written on your device and are not sent to us | Let you play and find your village on each of your devices | Performance of the service, at your initiative |
| **Deutsch** | Dorf | Dein Spiel: deine Gebäude, deine Bewohner und der Tag ihrer Ankunft, deine Stile, deine Taler und das Protokoll deiner Aktionen. Deine aktiven Tage, aus deinen Trainings. Sein Gedächtnis: die erhaltenen Briefe und deine Antwort, die geöffneten Seiten und Berichte, die Erinnerungen, die du ausblendest, mit Name und Tag. Die Texte entstehen auf deinem Gerät und werden uns nicht gesendet | Dich spielen lassen und dein Dorf auf jedem deiner Geräte wiederfinden | Erbringung des Dienstes, auf deine Veranlassung |

## 4. Confidentialité : le repos

Donnée de santé. À ajouter à la fin de la case « Données » de la ligne « Données de santé (facultatives) ». Sa base ne change pas : consentement
explicite, demandé à part, retirable à tout moment.

- **Français** : Si tu dis que tu te reposes après une blessure : la date du début, et rien d'autre. Ni la blessure, ni l'endroit, ni un commentaire.
  Toi seul la vois : ni tes amis, ni ton club, ni ton coach. Elle ne sert à aucune mesure d'usage ni à aucune publicité. Elle s'efface dès que tu
  reprends. Le journal de ton village garde seulement qu'il y a eu un repos, sans dire pourquoi.
- **English**: If you say you are resting after an injury: the start date, and nothing else. Not the injury, not where it is, not a comment. Only you
  see it: not your friends, not your club, not your coach. It is used for no usage statistics and no advertising. It is erased as soon as you start
  again. Your village's log only keeps that there was a rest, without saying why.
- **Deutsch**: Wenn du angibst, dass du dich nach einer Verletzung ausruhst: das Anfangsdatum, sonst nichts. Weder die Verletzung noch die Stelle noch
  ein Kommentar. Nur du siehst es: weder deine Freunde noch dein Club noch dein Coach. Es dient keiner Nutzungsstatistik und keiner Werbung. Es wird
  gelöscht, sobald du wieder anfängst. Das Protokoll deines Dorfes hält nur fest, dass es eine Ruhezeit gab, ohne den Grund.

## 5. Export et suppression du compte

À ajouter à la liste de ce qui est effacé avec le compte. L'export contient déjà les deux (clé `village`).

- **Français** : Ton village, son journal, sa mémoire et, si tu l'as notée, la date de ton repos.
- **English**: Your village, its log, its memory and, if you noted it, the date your rest began.
- **Deutsch**: Dein Dorf, sein Protokoll, sein Gedächtnis und, falls eingetragen, das Anfangsdatum deiner Ruhezeit.

## Ce qui a été vérifié dans le code

- Les lettres, les pages et les souvenirs masqués sont gardés par un nom et un jour, sans texte ; export et suppression : `sql/tests/300_village.sql`.
- La date de repos est effacée à la reprise, au retrait de l'accord et avec le compte : `docs/DATA_RETENTION.md`.
- Les trois tables et la date ne sont pas en production : la migration `v2-43` n'est pas appliquée.
