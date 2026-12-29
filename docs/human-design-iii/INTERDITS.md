# Ce qu'on ne doit pas voir dans TITAN

Une personne qui installe TITAN ne doit jamais se demander si une IA l'a fait. Cette liste sert à relire un écran avant de le livrer. Chaque
ligne se vérifie en regardant l'écran ou en lançant `node --test tests/interdits.test.mjs`.

Elle vient de catalogues de défauts lus le 29/12/2026 (`pixelslop` 0.3.8 et `@wystack/agent-kit` 0.12.0 sur npm, `impeccable` 4.13) et d'une visite
complète du site et de l'application. Les deux pages proposées au départ (supercharge.design et mintlify.com) étaient bloquées par le réseau.

Le sombre et le cyan sont le choix de Théo. Comme beaucoup de sites faits par une IA sont aussi sombres et cyan, le reste doit être irréprochable :
le cyan ne sert qu'à l'action, au tracé et à ce qui est en cours.

## Décor

| Interdit | À la place |
|---|---|
| Dégradé de décor, texte en dégradé, lueur, effet verre | Un fond uni de la charte. Seul un fondu qui rend un texte lisible sur une vue est permis |
| Ombre sous un bloc posé dans la page | Un filet, ou rien. L'ombre reste à ce qui passe vraiment au-dessus |
| Bloc dans un bloc ; trois blocs égaux côte à côte pour remplir | Une liste, ou un grand et des petits |
| Trophée ou ambre sans record | L'ambre veut dire « record battu », rien d'autre |
| Grande icône seule, icône dans un rond gris, emoji | Un vrai dessin, une vraie donnée, ou rien |
| Image peinte par une IA | Un rendu maison, une carte, une capture |
| Crème, lettres à empattement, faux « fait main » | C'est l'autre cliché |

## Mots

| Interdit | À la place |
|---|---|
| Slogan en deux temps (« Tes sports. Ta progression. »), triade, « pas X, mais Y » | Dire ce que fait l'écran |
| Titre qui promet sans rien dire (« Prends du recul ») | Le fait : « Compare 26 semaines » |
| Mots de rédacteur : honnête, toxique, vraiment, sans se brûler, qui racontent | Le fait seul |
| Nom d'une étape du jeu sans dire que c'est le jeu | « Aventure : Les voiles familières » |
| Mot d'atelier : champ, source, haptique, intégré | Le mot de tous les jours : photo, montre, vibration |
| Phrase qui explique l'écran, ou qui répète le titre | L'enlever. Si on ne comprend plus, revoir l'écran |
| Étiquette au-dessus d'un titre, majuscules espacées, points médians en série, flèche au bout d'un bouton | Le titre, une virgule, le bouton |
| Félicitation sans raison | Le résultat, comparé au précédent |
| Exemple présenté comme vrai, chiffre inventé | « Exemple », écrit à côté |

## Usage

| Interdit | À la place |
|---|---|
| Écran vide qui imite un chargement (barres grises) | Une phrase, un bouton |
| Valeur grise qui a l'air déjà remplie | Dire « La dernière fois : 15,8 km » et laisser le champ vide |
| Menu qui mène à une page d'un autre nom | Le même mot dans le menu et en titre |
| Deux boutons pleins sur un écran | Un seul, l'autre en creux ou en lien |
| Moitié d'écran vide sur un ordinateur | Composer la page sur sa largeur |
| Mot coupé au milieu, texte qui passe sur un autre | Passer à la ligne entre les mots, jusqu'à 200 % |
| Page qui se présente comme à un inconnu quand on est connecté | « Ouvrir TITAN » au lieu de « Commencer » |
