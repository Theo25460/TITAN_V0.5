# Images de la fiche Google Play

Six captures de téléphone, **1080 × 2160** (rapport 2:1, le plus haut que la Play Console accepte), PNG 24 bits sans transparence.

| Fichier | Ce qu'il montre |
|---|---|
| `phone-01-accueil.png` | L’accueil : la semaine en cours et la dernière séance. |
| `phone-02-seance.png` | Noter une course : la distance, la durée, le ressenti. |
| `phone-03-statistiques.png` | Les statistiques de course, en une phrase par graphique. |
| `phone-04-records.png` | Les records de course, le dernier battu en grand. |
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

## Le jeu suivant, avec le village

Quand le village est ouvert, ces images sont remplacées par celles de `tools/store-screenshots.mjs` : six écrans, le vrai village compris, en
français, en anglais et en allemand, pour Google (1080 × 2160) et pour Apple (1320 × 2868), soit 36 images JPEG. À lancer une seule fois, après
l'installation des nouvelles images de profil :

```bash
(cd mobile && TITAN_PREVIEW=1 EXPO_OFFLINE=1 npx expo export --platform web --output-dir /tmp/apercu)
node tools/store-screenshots.mjs --application /tmp/apercu --sortie /tmp/magasins
```

| Dans l'ordre de la fiche | Ce qu'il montre |
|---|---|
| `01-accueil` | L’accueil : la semaine en cours et la dernière séance. |
| `02-village` | Le village, bâti par dix mois de sport. |
| `03-seance` | Noter une course : la distance, la durée, le ressenti. |
| `04-statistiques` | Les statistiques de course, en une phrase par graphique. |
| `05-records` | Les records de course, le dernier battu en grand. |
| `06-communaute` | La communauté : les séances des amis. |
