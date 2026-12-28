# Le son du grand jeu

Première palette, faite le 28 décembre 2026 pour F29. Douze sons, 919 Ko avec leur liste. Aucun écran ne les utilise encore.

**Personne ne les a écoutés.** Ils sont fabriqués et mesurés par le calcul. Dire s'ils sont beaux revient à Théo.

## Ce qu'il y a

Tout est dans `tools/grand-jeu/son/`.

| Fichier | Rôle |
|---|---|
| `recettes.mjs` | Les douze sons, écrits en code |
| `synthese.mjs` | Bruit, filtres, matières qui sonnent, écho, mesures |
| `fabriquer.mjs` | Écrit `palette/*.mp3` et `palette/palette.json`. Demande ffmpeg. `node tools/grand-jeu/son/fabriquer.mjs feu` refait un seul son |
| `verifier.mjs` | Niveau, crêtes, raccords, petit haut-parleur, poids, scène mélangée |
| `moteur.mjs` | Le lecteur du site, avec ses règles. À reprendre dans `js/` avec F29 |
| `verifier-moteur.mjs` | Essaie ces règles dans Chromium, sans appeler d'hôte extérieur |
| `scene.mjs`, `ecouter.html`, `ecouter.mjs` | La scène d'une minute et la page d'écoute |

## Les sons et leur source

Tous calculés par `recettes.mjs`. Aucun enregistrement, aucune banque de sons, aucun service, aucune IA. Il n'y a donc aucune licence à citer. Si un
enregistrement entre un jour dans la palette, il doit être sous CC0, avec son auteur et son adresse dans ce tableau, et `source` changé dans `palette.json`.

| Fichier | Son | Durée | Tourne | Source |
|---|---|---|---|---|
| `vent.mp3` | Le vent sur le village en ruine | 16 s | oui | code |
| `feu.mp3` | Le feu | 12 s | oui | code |
| `puits.mp3` | Le puits | 6,4 s | non | code |
| `forge.mp3` | La forge | 9,6 s | oui | code |
| `pluie.mp3` | La pluie | 12 s | oui | code |
| `mer.mp3` | La mer | 20 s | oui | code |
| `cloche.mp3` | La cloche d'alerte | 7,2 s | non | code |
| `efface.mp3` | L'approche d'un Effacé | 9 s | non | code |
| `impact.mp3` | L'impact sur un rempart | 2,3 s | non | code |
| `apaisement.mp3` | L'apaisement | 8,5 s | non | code |
| `piece.mp3` | Une pièce gagnée | 1,1 s | non | code |
| `aube.mp3` | La nappe de l'Aube | 24 s | oui | code |

Une même note relie l'ensemble. La cloche sonne en ré. L'Effacé frotte un mi bémol contre ce ré, puis tout s'efface d'un coup : c'est sa signature.
L'apaisement fait glisser le mi bémol jusqu'au ré. La nappe et la pièce restent dans cet accord. Un nouvel Effacé peut garder ce frottement et changer de voix.

## Ce qui est mesuré

Sur les MP3 terminés, pas sur les calculs d'origine. `verifier.mjs` échoue si une limite est dépassée.

| Point | Limite | Obtenu |
|---|---|---|
| Niveau des fonds et de la musique | -26 LUFS, à 1 près | -26,2 à -26,4 |
| Moment le plus fort des autres sons | -17 à -22 LUFS selon leur rôle, à 1 près | écart de 0,5 au plus |
| Crête vraie | -1,5 dB | -3,0 au plus haut |
| Scène mélangée | -1 dB | -3,5 |
| Perte sur un petit haut-parleur (coupe sous 420 Hz et au-dessus de 10 kHz) | 8 dB | 6,5 pour l'Effacé, 5,8 pour la nappe, 5,4 pour l'impact, moins de 3 pour les autres |
| Raccord des boucles | pas plus brusque que le reste du son | respecté pour les six |
| Poids | 1 Mo | 919 Ko |

Le niveau est recoupé avec celui de ffmpeg. Le contrôle des raccords a été essayé sur des boucles cassées exprès : il les refuse toutes. Les spectrogrammes se
refont avec `node tools/grand-jeu/son/verifier.mjs --images dossier` ; ils ne sont pas gardés dans le dépôt.

Le petit haut-parleur est un filtre, pas un vrai téléphone. La nappe et l'impact y perdent leurs graves : ce sont les deux à écouter d'abord sur un téléphone.

## Les règles

1. Coupé par défaut. Un bouton du village l'allume en un appui, le même le coupe. Le choix est gardé sur l'appareil.
2. Silence pendant une séance. Un son demandé à ce moment est perdu, il ne sort pas plus tard.
3. La musique de la personne continue, sans être baissée.
4. Le mode silencieux est respecté là où le système le permet : voir les limites.
5. Tout ce que dit un son est aussi écrit ou visible. La cloche a sa phrase, l'attaque a son image.
6. Silence quand l'écran est caché ou verrouillé. Aucun son dans une notification.

## Sur le site

- `moteur.mjs` utilise Web Audio, et non une balise `<audio>` : une balise peut couper la musique de la personne et afficher des commandes de lecture.
- Les MP3 iront dans `assets/`, sur le même domaine. La règle de sécurité actuelle (`default-src 'self'`) les accepte ; `data:` et `blob:` seraient refusés.
- Charger les sons au premier appui, pas avant. Décodés, les douze prennent environ 26 Mo de mémoire : ne préparer que ceux de l'écran. Ne pas les mettre dans
  la réserve hors ligne : sans réseau, le jeu reste muet et rien ne casse.
- Une boucle tourne entre `debut` et `fin`. `souder()` rend le raccord exact, même quand le navigateur garde le retard ajouté par le MP3.
- Une séance se reconnaît à l'enregistrement `titan.gps.rec.v2:<compte>` dont l'état n'est pas `ended`, à la séance en direct (`en-direct.js`) et au repos
  de `seance.js`. Appeler `seance(true)` puis `seance(false)`.

| Système | Limite réelle |
|---|---|
| Tous | Le son demande un appui à chaque ouverture de page, même si la personne l'avait allumé la veille. Il reprend à son premier appui |
| iPhone et iPad | `navigator.audioSession.type = "ambient"` (Safari 16.4 et après) suit le bouton silencieux et laisse jouer la musique. Des rapports de défaut existent sur certaines versions : à essayer sur un vrai iPhone |
| Android | Une page web ne peut pas savoir que le téléphone est en silencieux : le son suit le volume des médias. Il peut donc sortir en mode silencieux si la personne l'a allumé. Chrome ne demande pas la priorité audio pour Web Audio, donc la musique devrait continuer : à essayer sur un vrai Android |

## Dans l'application Expo

L'application ne contient aujourd'hui que la voix du coach (`expo-speech`). Lire un son demande `expo-audio`, gratuit, de la même version que l'Expo du projet
(57). C'est un module natif : il faut une nouvelle version en boutique, une mise à jour à distance ne suffit pas.

Par défaut, son réglage ajoute le micro et la lecture en arrière-plan. TITAN n'en a pas besoin, et la boutique poserait des questions :

```ts
["expo-audio", { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: false }]
```

Au premier appui sur le bouton, et jamais au démarrage :

```ts
await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers", shouldPlayInBackground: false });
```

`playsInSilentMode` vaut `true` si on l'oublie : le jeu sonnerait en mode silencieux.

| Système | Ce que fait `expo-audio` 57.0.5, lu dans son code |
|---|---|
| iPhone | Catégorie « ambient » : suit le bouton silencieux et se mêle à la musique |
| Android | Refuse de jouer en silencieux **et en vibreur**, et ne demande pas la priorité audio, donc la musique continue. Quand la sonnerie revient, les sons arrêtés ne repartent pas seuls : l'écran doit les relancer |
| Les deux | La boucle intégrée relit le fichier entier. Nos fichiers ont une seconde de trop à la fin : elle ferait un saut. Utiliser deux lecteurs qui se croisent : quand le premier atteint `fin`, lancer le second à `debut`, puis monter l'un et baisser l'autre en 0,6 s |

`react-native-audio-api` (MIT) sait boucler entre deux points comme le site. Il pèse plus lourd et ne dit pas si un Android est en silencieux. À garder pour le jour
où le croisement ne suffirait pas.

La voix du coach et le jeu partagent la même session audio sur iPhone. Avant une séance : arrêter les lecteurs, puis vérifier sur un vrai iPhone que la voix
se comporte comme avant. Une séance se lit dans `useGpsRecording()`, `useRest()` et la séance en direct.

## Ce qui reste

- Théo écoute, au téléphone puis au casque, et dit quoi garder ou refaire.
- Essais sur un vrai iPhone et un vrai Android : mode silencieux, musique en cours, appel reçu, voix du coach.
- Plus tard : un fond par région et une voix par Effacé, avec les missions de chaque région.
