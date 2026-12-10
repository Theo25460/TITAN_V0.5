# Captures App Store (iPhone 6,9")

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
