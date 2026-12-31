# La publicité à 13 et 14 ans : prête, fermée

Décision du propriétaire, 29/12/2026 : tous les comptes gratuits voient la publicité dès 13 ans. À 13 et 14 ans, une publicité ou rien : aucune pièce
n'est donnée à la place. TITAN+ n'en a jamais. Depuis le 31/12/2026, elles attendent l'accord d'un parent, en un seul écran. **Le drapeau `ads.teens` est absent, donc fermé : rien ne change tant que tu ne l'ouvres pas.**

## Ce que fait le code, drapeau ouvert

| | 13 et 14 ans | 15 ans et plus | Âge non déclaré |
|---|---|---|---|
| Publicités | les mêmes emplacements, avec l'accord d'un parent ; sans lui, aucune | comme aujourd'hui | aucune |
| Formulaire de suivi | jamais montré | comme aujourd'hui | aucun |
| Personnalisation | jamais : Google reçoit « adolescent » avant de démarrer | selon la réponse au formulaire | aucune |
| Classement des publicités | G, le plus strict | PG | aucune |
| Pièces du jour | après une pub vue en entier, avec l'accord d'un parent | après une pub vue en entier | aucune |

## L'accord d'un parent

- **Un écran, une fois** (`mobile/src/components/ParentNotice.tsx`) : « Montre cet écran à un de tes parents ». Il vient au plus tôt un jour après la
  déclaration de l'âge, sur un onglet, avec du réseau, jamais pendant une séance, et jamais à un compte TITAN+. « Nous sommes d'accord » et « Non » ont la
  même taille et la même couleur.
- **Non, ou fermé sans réponse** : aucune publicité et aucune demande à Google. L'écran ne revient pas seul.
- **Pour changer d'avis** : Réglages, Confidentialité. Retirer l'accord coupe les publicités aussitôt, même hors ligne ; la réponse rejoint le compte au
  retour du réseau.
- **Ce qui est gardé** : la réponse, sa date et la version du texte (`parent_ads`, dans les métadonnées du compte, à côté de l'âge). Rien sur le parent.
- **C'est une déclaration** : TITAN ne sait pas qui a répondu. Ne jamais écrire que l'accord est vérifié.
- **15 ans déclarés** : le parcours normal de Google reprend, quelle qu'ait été la réponse. Cet accord ne dit rien des données de santé.
- Un texte changé demande une nouvelle réponse : augmenter `PARENT_VERSION` (`js/core/accords.js`) et la version lue par `private.titan_ad_age_v1`.

Le réglage suit le compte ouvert, pas le téléphone : à un changement de compte, les publicités se ferment, puis Google est réglé de nouveau. Le serveur
paie selon la même règle (paquet `v2-44`).

## Ce qui est lu chez Google, et ce qui n'est pas prouvé

Lu le 29/12/2026 par une recherche, les pages elles-mêmes étant bloquées ici. À relire avant d'ouvrir.

- **Lu** : `tagForUnderAgeOfConsent` est remplacé par un réglage d'âge. La valeur « adolescent » coupe la personnalisation et le reciblage
  ([aide d'AdMob](https://support.google.com/admob/answer/6219315)). Dans le formulaire de consentement, l'ancien nom reste, et il n'est pas montré.
- **Pas prouvé** : que Google sert une publicité **avec récompense** avec ce réglage. Aucune page ne le dit ni ne l'exclut. Si Google n'en donne pas,
  la personne lit qu'il n'y a pas de publicité, et ne reçoit rien.
- **Pas prouvé** : que l'**identifiant publicitaire** du téléphone n'est pas envoyé. Google l'écrit pour « enfant », pas pour « adolescent ». Sur
  Android, la permission est dans toute l'application, on ne peut pas la retirer pour un seul compte. Sur iPhone, TITAN ne le demande à personne.
- **À savoir** : Google dit couper la personnalisation avant 18 ans sur ses propres comptes. TITAN ne connaît que « 15 ans ou plus ».

## Avant d'ouvrir, dans cet ordre

1. Un vrai téléphone Android et un iPhone, version `ads=test`, compte de 13-14 ans. Sans réponse, puis avec « Non » : aucune demande ne part. Avec
   l'accord : une bannière et une publicité avec récompense arrivent-elles ? Regarder
   la demande dans l'inspecteur d'annonces de Google : réglage d'âge présent, publicité non personnalisée. Puis passer à un compte de 15 ans et revenir.
2. Publier les textes : la case « ouvert.pubAdos » passe à `true`, avec une nouvelle version des documents (**ACCORD**).
3. Google Play et App Store : corriger les déclarations (**ACCORD**).
4. Ouvrir `ads.teens` (**ACCORD**). Le fermer retire ces publicités tout de suite.

## Les textes, prêts et non publiés

Français, anglais et allemand, dans `tools/content/textes-a-venir.mjs` (lot « ouvert.pubAdos ») : politique de confidentialité, conditions, mentions
légales, centre de confiance. Rien n'en paraît tant que la case est fermée (`tests/textes-a-venir.test.mjs`).

Ne pas écrire que l'identifiant publicitaire n'est jamais envoyé à 13 et 14 ans tant que ce n'est pas prouvé.

**Google Play** : public cible inchangé (13-15, 16-17, 18 et plus). Identifiant publicitaire : Oui. Sécurité des données, lignes AdMob : ajouter
« publicité non personnalisée à 13 et 14 ans ». Dans `mobile/docs/PUBLIER_PLAY_CONSOLE.md`, la ligne « Public cible » dit encore 15 ans : la corriger le même jour.
