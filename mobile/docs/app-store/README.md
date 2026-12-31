# Captures App Store (iPhone 6,9")

**Ne plus envoyer ces captures.** Celles du village, en trois langues, se font avec `tools/store-screenshots.mjs` : voir la fin de
`../play-store/README.md`.

**Captures du 10/12/2026, avec l'interface d'avant HUMAN DESIGN III.** Avant d'envoyer à Apple un build qui porte la nouvelle
interface, les refaire avec les commandes ci-dessous. Les vues ont changé de nom : `Progress?tab=stats` remplace `Progress|click=Tendances`.

Six captures **1320 × 2868** (format 6,9" exigé par App Store Connect), PNG RGB sans transparence.

Même banc que `../play-store/README.md` : vrais écrans React Native affichés par l'aperçu `TITAN_PREVIEW=1`, données
synthétiques (compte fictif « Camille »), aucun compte réel, aucune donnée de production, aucun appel réseau.

Régénérer :

```bash
cd mobile
TITAN_PREVIEW=1 EXPO_OFFLINE=1 npx expo export --platform web --output-dir /tmp/preview
IOS_STORE=1 node scripts/preview-shots.mjs /tmp/preview /tmp/shots QG "SessionResult?eventId=record" \
  "Progress|click=Tendances" "World?id=aube" Adventure Records
```

`PW_CHROMIUM=<chemin>` utilise un Chromium déjà installé si celui de Playwright ne peut pas être téléchargé.
Ce ne sont pas des captures d'un appareil : la barre d'état iOS n'y figure pas.

## Captures pour l'examen des abonnements

`abonnement-01-titan-plus.png`, `abonnement-02-coach.png`, `abonnement-03-coach-ultra.png` : la page d'achat iPhone
(`TitanPlusIos`), une par abonnement (`titan01`, `titan02`, `titan03`), à joindre dans App Store Connect › Abonnements ›
« Informations pour la vérification ». Aperçu `#TitanPlusIos` : faux StoreKit aux prix 4,99 €, 19,99 € et 39,99 € par mois.
Les avantages « sans publicité » n'y figurent pas (l'aperçu Web ne se déclare pas iPhone avec publicité).

Variante 1290 × 2796 (`iphone-1290-*.png`, `IOS_SIZE=1290`), au cas où App Store Connect refuse le 1320 × 2868.
Variante 6,3" 1206 × 2622 (`iphone-63-*.png`, `IOS_SIZE=1206`).
