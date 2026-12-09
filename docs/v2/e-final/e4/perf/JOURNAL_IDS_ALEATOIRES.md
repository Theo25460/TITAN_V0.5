# Journal longue durée : mesure avec des identifiants aléatoires (E4.1, 09/12/2026)

Points du registre : V166-03 et V166-06.

## Ce qui a été mesuré

- Jeu : les 10 000 séances de V1.6.6, avec les mêmes dates et les mêmes valeurs.
- Identifiants : chaque identifiant est remplacé par un UUID v4 pseudo-aléatoire, comme en production (option `--random-ids` de `tools/journal-profile/dataset.mjs`).
- Réseau : « faible », un modèle à 300 ms d'aller-retour et 1,6 Mbit/s.
- Serveur : faux serveur local. La base réelle n'est pas utilisée.
- Navigateur : Chromium du conteneur, 2 passages.

| Mesure | Résultat |
|---|---|
| Rafraîchissement à chaud : volume compressé (manifeste et lignes changées) | 0,22 Mo |
| Rafraîchissement à chaud : journal complet | 6,1 à 6,2 s |
| Rafraîchissement à chaud : première ligne | 0,8 s |
| Premier chargement : journal complet | 23,8 à 23,9 s (2,84 Mo compressés) |
| Premier chargement : première ligne | 2,2 à 2,4 s |
| Correction du dénivelé d'une séance ancienne, jusqu'au journal redessiné | 444 à 479 ms |
| Filtre par famille (p95) | 119 ms |
| Recherche (p95) | 186 ms |

## Lecture

- Le manifeste pèse bien 0,22 Mo, comme l'estimait V1.6.6.
- Le rafraîchissement à chaud dure environ 6 s, et non les 4,1 s estimés. L'écart vient des allers-retours (10 requêtes) et du calcul dans la page, pas du volume.
- La première ligne s'affiche en moins d'une seconde.

Les chiffres bruts sont dans `journal-faible-ids-aleatoires.json`.

## Rejouer

```
node tools/build-public.mjs
node tools/journal-profile/bench-web.mjs --tree . --net faible --runs 2 --random-ids --edit elevation --out docs/v2/e-final/e4/perf/journal-faible-ids-aleatoires.json
```

## Limites

- Le réseau est un modèle, pas une mesure radio.
- Il n'y a ni téléphone réel ni compte réel.

## Poids transféré d'une page applicative (REPO-B2-16)

Mesure faite sur `dist/` le 09/12/2026. Elle compte la page HTML, plus les CSS et JS qu'elle charge, compressés en gzip niveau 9.

| Page | Fichiers | Brut | Compressé |
|---|---|---|---|
| /journal | 57 | 2 417 Ko | 658 Ko |
| /training | 44 | 2 115 Ko | 557 Ko |
| /adventure | 55 | 2 150 Ko | 566 Ko |

Décision : aucune compression n'est à ajouter côté dépôt.

- Netlify compresse déjà les fichiers texte à la volée, en Brotli ou en gzip selon le navigateur. Le poids réellement transféré est donc proche de la colonne « compressé », ou plus bas avec Brotli.
- Depuis E4.1 (D1-08), le service worker garde ces fichiers d'une version à l'autre et ne retélécharge que ceux qui ont changé.
