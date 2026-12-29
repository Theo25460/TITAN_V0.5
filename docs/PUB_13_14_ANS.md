# La publicité à 13 et 14 ans : prête, fermée

Décision du propriétaire, 29/12/2026 : tous les comptes gratuits voient la publicité dès 13 ans. À 13 et 14 ans, une publicité ou rien : aucune pièce
n'est donnée à la place. TITAN+ n'en a jamais. **Le drapeau `ads.teens` est absent, donc fermé : rien ne change tant que tu ne l'ouvres pas.**

## Ce que fait le code, drapeau ouvert

| | 13 et 14 ans | 15 ans et plus | Âge non déclaré |
|---|---|---|---|
| Publicités | les mêmes emplacements | comme aujourd'hui | aucune |
| Formulaire de suivi | jamais montré | comme aujourd'hui | aucun |
| Personnalisation | jamais : Google reçoit « adolescent » avant de démarrer | selon la réponse au formulaire | aucune |
| Classement des publicités | G, le plus strict | PG | aucune |
| Pièces du jour | après une pub vue en entier | pareil | aucune |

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

1. **Un avocat relit** : la publicité à 13 et 14 ans en France, sans accord d'un parent ; en Allemagne, où l'âge pour consentir seul est 16 ans ; la
   publicité sans formulaire ; l'identifiant publicitaire ; les textes ci-dessous, en trois langues.
   Et une question : de 15 à 17 ans, une bannière peut-elle être personnalisée ? TITAN ne connaît que « 15 ans ou plus », et compte sur Google pour couper
   la personnalisation avant 18 ans sur ses propres comptes. Rien n'est changé en attendant la réponse.
2. Un vrai téléphone Android et un iPhone, version `ads=test`, compte de 13-14 ans : une bannière et une publicité avec récompense arrivent-elles ? Regarder
   la demande dans l'inspecteur d'annonces de Google : réglage d'âge présent, publicité non personnalisée. Puis passer à un compte de 15 ans et revenir.
3. Publier les textes, avec une nouvelle version des documents (**ACCORD**).
4. Google Play et App Store : corriger les déclarations (**ACCORD**).
5. Ouvrir `ads.teens` (**ACCORD**). Le fermer retire ces publicités tout de suite.

## Les textes, prêts et non publiés

**Confidentialité et conditions, à la place de « Aucune publicité n'est demandée pour un compte qui n'a pas déclaré 15 ans ou plus. »**

- fr : « Aucune publicité n'est demandée pour un compte sans âge déclaré. À 13 et 14 ans, les publicités ne sont jamais personnalisées et leur contenu est
  limité à tous les publics. Aucun formulaire ne demande d'accepter un suivi. »
- en : “No ad is requested for an account without a declared age. At 13 and 14, ads are never personalised and their content is limited to general
  audiences. No form asks for consent to tracking.”
- de : „Für ein Konto ohne Altersangabe wird keine Werbung angefragt. Mit 13 und 14 Jahren ist Werbung nie personalisiert und ihr Inhalt für alle
  Altersgruppen geeignet. Kein Formular fragt nach einer Einwilligung in Tracking.“

**Confidentialité, introduction et tableau, après « seulement après ta réponse au formulaire de consentement de Google »**

- fr : « (à partir de 15 ans ; avant, aucun formulaire et aucune personnalisation) »
- en : “(from the age of 15; before that, no form and no personalisation)”
- de : „(ab 15 Jahren; davor kein Formular und keine Personalisierung)“

Ne pas écrire que l'identifiant publicitaire n'est jamais envoyé à 13 et 14 ans tant que ce n'est pas prouvé.

**Google Play** : public cible inchangé (13-15, 16-17, 18 et plus). Identifiant publicitaire : Oui. Sécurité des données, lignes AdMob : ajouter
« publicité non personnalisée à 13 et 14 ans ». Dans `mobile/docs/PUBLIER_PLAY_CONSOLE.md`, la ligne « Public cible » dit encore 15 ans : la corriger le même jour.
