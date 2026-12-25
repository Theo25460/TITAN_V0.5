# Images de la fiche Google Play

Six captures de téléphone, **1080 × 2160** (rapport 2:1, le plus haut que la Play Console accepte), PNG 24 bits sans transparence.

| Fichier | Ce qu'il montre |
|---|---|
| `phone-01-accueil.png` | L’accueil : la semaine en cours et les douze dernières. |
| `phone-02-seance.png` | Noter une course : la distance, la durée, le ressenti. |
| `phone-03-statistiques.png` | Les statistiques de course, en une phrase par graphique. |
| `phone-04-records.png` | Les records de course, du plus récent au plus ancien. |
| `phone-05-aventure.png` | L’aventure : la carte du monde et la prochaine balise. |
| `phone-06-communaute.png` | La communauté : les séances des amis. |

Elles viennent des **vrais écrans React Native** de l'application, affichés dans un navigateur, réseau coupé, avec un compte et des séances
**inventés**. Aucun compte réel, aucune donnée de production. Le jour est fixe : deux passages donnent les mêmes images.

Refaire les images (elles ne partent nulle part) :

```bash
(cd mobile && TITAN_PREVIEW=1 EXPO_OFFLINE=1 npx expo export --platform web --output-dir /tmp/apercu)
node tools/build-public.mjs && node tools/play-screenshots.mjs --application /tmp/apercu
```

Vérification : `node --test tests/play-screenshots.test.mjs`.

Ce ne sont pas des photos d'un appareil. Pour des visuels pris sur un téléphone, refaire les mêmes écrans avec l'APK d'essai et un compte de
test. L'image de présentation 1024 × 500 est `docs/play-store/feature-graphic-1024x500.png`, l'icône 512 × 512 est `image/logo-512.png`.
