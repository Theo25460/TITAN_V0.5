# Preuves : un essai, ou une raison, pour chaque problème du registre

Le registre (`03-registre-des-problemes.md`) compte {total} problèmes. Leur état : {etats}.

Ce tableau est produit par `node docs/human-design-iii/outils/preuves.mjs`, à rejouer quand un essai change de nom. Le script cherche le numéro
du problème dans le titre des essais. Il garde un essai du site, un essai de l'application, ou les deux, selon la plateforme du problème.
Chaque ligne a ensuite été relue avec le critère « Validé quand » du registre. Les corrections sont dans `donnees/preuves.json` ; le script
s'arrête si un essai cité n'existe plus. Il ne dit pas si l'essai est vert : les nombres joués sont dans les journaux des lots.

| État | Ce qu'il veut dire |
|---|---|
| fait | l'essai cité vérifie le critère du registre |
| en partie | le critère tient quelque part, pas partout : la note dit où il manque |
| à confirmer | c'est fait dans le code, mais le critère demande aussi une personne, un vrai téléphone ou un lecteur d'écran |
| reste | pas fait, avec la raison |

Un essai `….e2e.mjs` est un parcours du site (`tests/e2e/`), `….test.mjs` un essai du site (`tests/`), `….test.tsx` ou `….test.ts` un essai de
l'application (`mobile/__tests__/`). Un titre avec `${…}` est joué plusieurs fois, une fois par valeur.
