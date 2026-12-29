# Le grand jeu, chapitre 1 : La vallée de l'Aube

Un vrai chapitre jouable en 3D temps réel, trois à cinq minutes, au toucher. Il ne dépend de rien d'extérieur : ni CDN, ni serveur de TITAN.

## Jouer

Servir ce dossier (par exemple `python3 -m http.server`) et ouvrir `index.html`. Ouvert en `file://`, il ne démarre pas.

- `?ips=1` (ou `#ips` dans une page privée) : compteur d'images par seconde, qualité, appels de dessin, triangles, poids reçu.
- `?acte=3` : partir d'une étape. 0 ouverture, 1 le feu, 2 le puits, 3 le lac, 4 la barque, 5 le chemin.
- `mesure.html` : une minute de mesure à faire sur un vrai téléphone.

## Ce qu'il y a dedans

| Dossier | Contenu |
|---|---|
| `jeu/` | Le jeu. `jeu.mjs` : le déroulé. `moteur.mjs` : le rendu et la qualité qui s'adapte. `lumiere.mjs` : les matières. `lieu.mjs`, `objets.mjs`, `heron.mjs`, `gens.mjs`, `feu.mjs` : le monde. `ui.mjs` : sous-titres, anneau, manette |
| `donnees/` | Le lieu, les personnages, les textures et la lumière cuite |
| `sons/` | Les sons et leur fiche `sons.json` |
| `lib/` | three.js, réduit à ce qui sert, et le décodeur de textures |
| `atelier/` | Ce qui fabrique `donnees/` et `sons/`, et ce qui filme et joue le chapitre |

Les textes viennent de la branche `claude/grand-jeu-histoire`. Ils sont tous dans `jeu/textes.mjs`.

## Vérifier

- `node atelier/toucher.mjs dossier 0` : joue tout le chapitre au doigt et échoue si un appui reste sans effet plus de 6 secondes, si rien ne guide pendant 9 secondes ou si une étape dure trop.
- `node atelier/film.mjs dossier acte secondes pas` : photographie le chapitre et donne le maximum d'appels de dessin et de triangles.
- Budgets : moins de 100 appels de dessin, moins de 150 000 triangles, moins de 6 Mo reçus avant le titre (serveur qui compresse), définition plafonnée à 1,5.

Ces outils tournent sans carte graphique : ils ne disent rien de la vitesse sur un téléphone.

## Changer un personnage

Les personnages sont faits par la session « finition visuelle » (`tools/atlas-3d/`). Déposer le modèle d'origine puis lancer `node atelier/alleger.mjs isaure` : il resserre les textures et le maillage et écrit `donnees/isaure.glb`.

## L'application mobile

Voir `EXPO.md`. Les licences sont dans `LICENCES.md`.
