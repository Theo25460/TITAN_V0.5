# Visuels Google Play (GP03)

**Les six captures de téléphone sont dans [`mobile/docs/play-store/`](../../mobile/docs/play-store/README.md)** : l'application publiée est native,
la fiche montre donc ses écrans à elle. Celles de l'ancien site, qui étaient ici, sont retirées.

Ici reste l'image de présentation, `feature-graphic-1024x500.png` (1024 × 500, RGB sans transparence) : logo, « Ton sport réel. Une progression
qui dure. », les deux sportifs de la page d'accueil (`image/vitrine/aube-1600.webp`, `image/logo-512.png`, police Archivo). La refaire, réseau coupé :

```
node tools/build-public.mjs && node tools/play-screenshots.mjs feature-graphic-1024x500.png
```

Limites Play : 2 à 8 captures de téléphone, côtés 320 à 3 840 px, 8 Mo au plus par fichier ; image de présentation 1024 × 500, JPEG ou PNG
24 bits sans transparence. Vérification : `node --test tests/play-screenshots.test.mjs`. Pas de capture de tablette.

## Textes de la fiche

La seule fiche française est [`mobile/docs/store/play-store.fr.md`](../../mobile/docs/store/play-store.fr.md), avec ses traductions anglaise et
allemande à côté. Vocabulaire : [`../v131/vocabulaire.md`](../v131/vocabulaire.md).

Avant d'envoyer la fiche : retirer la ligne des abonnements tant que les produits ne sont pas actifs dans la Play Console ; ne pas ajouter Garmin tant que la connexion n'a pas été validée avec un compte réel ; ne citer aucun prix (Google Play l'affiche).
