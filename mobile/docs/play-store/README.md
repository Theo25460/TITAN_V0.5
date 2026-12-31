# Images des deux fiches : Google Play et App Store

Six captures par langue (`fr`, `en`, `de`) et par magasin, le village ouvert. JPEG, donc sans transparence.

| Magasin | Dossier | Taille |
|---|---|---|
| Google Play | `mobile/docs/play-store/<langue>/` | 1080 × 2160, le rapport 2:1, le plus haut que la Play Console accepte |
| App Store | `mobile/docs/app-store/<langue>/` | 1320 × 2868, l'iPhone de 6,9 pouces. Apple la réduit pour les autres iPhone |

| Dans l'ordre de la fiche | Ce qu'il montre |
|---|---|
| `01-accueil.jpg` | L’accueil : la semaine en cours et la dernière séance. |
| `02-village.jpg` | Le village, bâti par dix mois de sport. |
| `03-seance.jpg` | Noter une course : la distance, la durée, le ressenti. |
| `04-statistiques.jpg` | Les statistiques de course, en une phrase par graphique. |
| `05-records.jpg` | Les records de course, le dernier battu en grand. |
| `06-communaute.jpg` | La communauté : les séances des amis. |

**Ne les envoyer que pour la sortie avec le village.** Tant qu'il est fermé, l'image `02-village.jpg` montrerait un écran que personne n'a.

Elles viennent des **vrais écrans React Native** de l'application et du **vrai jeu**, affichés dans un navigateur, réseau coupé, avec un compte et des
séances **inventés**. Le village est joué par ses vraies règles : trois séances par semaine pendant dix mois. Aucun compte réel, aucune donnée de
production. Le jour est fixe.

Refaire les images (elles ne partent nulle part) :

```bash
(cd mobile && TITAN_PREVIEW=1 EXPO_OFFLINE=1 npx expo export --platform web --output-dir /tmp/apercu)
node tools/store-screenshots.mjs --application /tmp/apercu
```

Vérification : `node --test tests/play-screenshots.test.mjs tests/store-screenshots.test.mjs`.

Ce ne sont pas des photos d'un appareil : la barre d'état du téléphone n'y est pas. L'image de présentation 1024 × 500 est
`docs/play-store/feature-graphic-1024x500.png`, l'icône 512 × 512 est `image/logo-512.png`.
