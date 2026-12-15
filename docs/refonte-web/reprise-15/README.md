# TITAN Ascent · Recette du 15 décembre 2026

Le point de départ de cette passe est [a90657a](https://github.com/Theo25460/TITAN_V0.5/commit/a90657abb99e8291b18d7c03e289c25ea747ea3a). La révision produit contrôlée est [b9bd23f](https://github.com/Theo25460/TITAN_V0.5/commit/b9bd23f1209f08d64ab0b35a484b9be1253fa470). La [recette précédente](../VALIDATION.md) garde la comparaison avec main, cf2710b1. Les chiffres ci-dessous mesurent le travail supplémentaire depuis le 14.

## Ce qui a changé

Hauteur du document en pixels CSS à l’ouverture. Chaque planche présente l’état précédent en haut, la reprise en bas et les vues à 1 440 et 390 px côte à côte. Les vues des sections sont centrées sur l’action contrôlée.

| Écran | 390 px | 1 440 px | Décision et preuve |
|---|---:|---:|---|
| [Catalogue](sports.jpg) | 17 163 → 4 691 | 6 596 → 3 205 | Quatre exemples par [famille](famille.jpg), [liste complète](tous.jpg) à la demande. La [recherche](gravel.jpg) examine les 260 sports et retrouve les familles ouvertes à l’effacement. |
| [TITAN+](titan-plus.jpg) | 11 129 → 9 654 | 7 261 → 6 720 | Le paysage des Aurores porte l’offre. D’abord l’essai gratuit, puis la [comparaison](comparatif.jpg) des 17 critères. Les [deux formules individuelles](offres.jpg) révèlent chacune leur [contenu](inclus.jpg). Les [offres Coach](entraineurs.jpg), [capacités](capacite.jpg) et [exemples](exemples.jpg) restent consultables. |
| [Semaine](stats.jpg) | 9 428 → 5 289 | 6 157 → 3 661 | L’analyse [par discipline](discipline.jpg) se calcule à l’ouverture. Les [périodes](periodes.jpg) gardent leurs totaux. Les [sports du mois](mois.jpg), [comparaisons](analyse.jpg) et [bilans](bilan.jpg) restent accessibles. |
| [Communauté](social.jpg) | 4 866 → 3 830 | 2 638 → 1 921 | Les invitations passent en premier. Les [amis](amis.jpg) et [Moments](moments.jpg) ont un aperçu, les [défis](defis.jpg) terminés sont repliés. Le décor de l’Archipel accompagne les portraits. |
| [Mon Atelier](boutique.jpg) | 5 762 → 5 518 | 4 017 → 3 327 | Pièce, prix et état restent proches. [Cadres](cadres.jpg), [ambiances](ambiances.jpg), [cartes](cartes.jpg) et [essai sans dépense](essai.jpg). |

Le raccourcissement vient en partie du repli des listes. Ces valeurs ne mesurent ni le temps gagné ni la rétention. Sur téléphone, le comparatif et la collection restent longs. Le catalogue et la personnalisation du profil restent deux vues.

## Contrôles et écarts corrigés

- [216 paires](largeurs.csv) sur 27 vues ou états, à 320, 360, 390, 768, 1 024, 1 280, 1 440 et 1 920 px. Aucun débordement horizontal du document sur la dernière série. Vérifications axe WCAG 2.0 et 2.1 A/AA à 390 et 1 440 px. Un texte d’aperçu à contraste insuffisant dans l’Atelier a été repris. Aucun signalement axe sur les reprises finales.
- [744 relevés](moteurs.csv) sur 31 scénarios aux huit largeurs dans Chromium 141, Firefox 142 et WebKit 26 sous Linux. Chaque relevé final a un h1 et zéro débordement horizontal du document. La [planche des trois moteurs](parcours.jpg) suit cet ordre de haut en bas. La revue visuelle porte sur les captures sélectionnées, les mesures portent sur toute la matrice. Les images archivées précèdent la dernière optimisation du calcul de l’analyse repliée. Les relevés et la comparaison de la Semaine dans le navigateur ont été rejoués après celle-ci.
- [Firefox](firefox.jpg) refusait une position de masque CSS. La couleur couvrait tout le bandeau. Avant en haut et après en bas. [WebKit](webkit.jpg) laissait une option de sélection élargir le document de 132 px à 320 et 62 px à 390. Les deux vues à gauche précèdent le correctif, les deux à droite le suivent. Les libellés de la navigation secondaire se touchaient aussi à 320 px. Un test mesure maintenant le texte dans chaque cible.
- Lors d’une réduction rapide de 1 440 à 320 px, WebKit a retourné deux mesures transitoires à +208 px pour Profil et Coaching. Les captures déjà recomposées et la répétition après stabilisation sont conformes. Le protocole attend maintenant la concordance de la largeur et de la requête média, puis deux images. Une éventuelle anomalie pendant le redimensionnement reste à surveiller.
- [32 relevés à échelle constante ou doublée](zoom.csv) et [exemples](zoom.jpg). Résolution de sortie de 1 280 × 940, fenêtres CSS de 1 280 × 940 puis 640 × 470 avec un rapport de pixels de 1 puis 2. Aucun débordement horizontal sur ces 16 écrans. La commande de zoom native n’a pas pu être pilotée dans cet environnement. Vérifier encore le grossissement réel et les commandes vocales.
- [Première visite](premiere.jpg) sur les distributions compilées. Le bandeau de consentement masquait l’action d’inscription à une étape intermédiaire. Le lien gratuit au premier plan est maintenant atteignable aux huit largeurs sans renseigner le consentement. Les deux options de consentement restent disponibles.
- 1 448 tests unitaires réussis après récupération des objets Git historiques requis par les contrôles de migrations. Aucun fichier SQL modifié. Compilation et vérification de types réussies. [Tests navigateur rejoués](tests.csv) sur quatre séries de 21, 150, 30 et 1 contrôles. Les deux contrôles de focus qui lisaient une ancienne référence au moment du rafraîchissement interrogent désormais le document et son élément actif ensemble. Les tests de balayage et de largeur de la passe précédente sont complémentaires. La suite intégrale du dépôt n’a pas été rejouée sur chaque commit.
- [Bouclier SEO](seo.md) sur 207 routes du build local, aucun P0 ou P1 et 32 P2 comme le 14. Restent 13 modifications de contenu, 10 routes ajoutées, 4 changements de h1, 4 titres longs et une réorganisation des intertitres. Le passage du catalogue au-dessus du seuil de poids a été corrigé en condensant les commentaires obsolètes de la feuille commune. Aucun seuil modifié. [Liens et objets JSON-LD](liens.csv) comparés sur onze pages avec main et la version du 14. Aucune destination retirée, mêmes objets après analyse JSON. Sitemap identique à main. Aucune conclusion sur les positions Google.

## Temps d’accès et poids

[Médianes de cinq cycles alternés](temps.csv) sur un serveur local à 390 px. Le délai mesure la première commande affichée et activée. La seconde lecture suit un passage par une page vide. Les images incluent WebP, SVG, PNG et JPEG. Les délais de ces microtests dépendent aussi de la charge de la machine.

| Écran | À froid en ms | Retour en ms | Octets image à froid |
|---|---:|---:|---:|
| Catalogue | 40 → 45 | 28 → 26 | 28 700 → 28 700 |
| TITAN+ | 47 → 42 | 34 → 31 | 28 700 → 68 816 |
| Semaine | 170 → 166 | 94 → 95 | 70 246 → 70 246 |
| Communauté | 190 → 161 | 90 → 86 | 103 088 → 147 726 |
| Mon Atelier | 143 → 140 | 78 → 85 | 167 520 → 167 520 |

Le catalogue plus court déclenchait le chargement prématuré du paysage final. Il attend désormais l’approche du pied de page, ce qui retire 84 022 octets du chargement initial intermédiaire. Les deux nouveaux paysages du haut de page ajoutent environ 40 et 45 ko. Les lectures avec cache n’ont pas retransféré les images. Les variations de quelques millisecondes et le poids des images justifient un contrôle supplémentaire sur réseau contraint et matériel réel.

## Suite et notation

Les dix axes et les notes détaillées du [14 décembre](../VALIDATION.md) restent la référence provisoire de 82/100 pour le public et 79/100 pour l’application. La simplicité et l’adaptation progressent sur les cas mesurés. Pas de nouvelle note globale déduite des seules hauteurs ou du nombre de tests. Les formulaires secondaires, le bas du QG, les parcours Coach selon les droits et la continuité du profil demandent encore une revue. La cible de 90 reste ouverte.

R01 à R05 et R10 progressent en local. R06 et R07 restent hors du périmètre Web. R08 et R09 demandent un environnement isolé pour les comptes, OAuth, facturation, publicité et révocations. R11 reste à réaliser avec cinq novices et cinq utilisateurs expérimentés. Aucun accès aux données d’utilisateurs pour cette recette.

## Reproduire

Depuis la racine, avec les dépendances du projet, les moteurs Playwright et une copie de la branche du 14 dans ../reprise. Utiliser les copies compilées pour le bandeau. Les tests de parcours isolent les services externes et utilisent les données fictives du dépôt. Les captures de la semaine varient avec la date. Le commit local fb1eb91 du rapport SEO et b9bd23f sur GitHub correspondent au même arbre Git 8833629698909f471ddb28b5af8c56799270faf2.

```sh
npm run typecheck
npm test
node tools/build-public.mjs
node tools/seo-guard.mjs check --dist dist --context production --fail-on p1
node --test --import ./tests/e2e/_no-consent-banner.mjs --test-concurrency=2 tests/e2e/{week-focus,discipline-analysis,month-report,progression,weekly-detail}.e2e.mjs
node --test --import ./tests/e2e/_no-consent-banner.mjs --test-concurrency=2 tests/e2e/{one-communaute,social-friends,social-digest,b2-aventure-communaute-atelier-coaching,nav-b1,duel-links,buddy,fair-ranking,one-profil-atelier,atelier-retry,play-billing-client,profile-passport,profile-showcase,profile-title,accessibilite-b2,week-review,week-plan,steps-card,populated-accounts,b2-journal-progres-compte}.e2e.mjs
node --test --import ./tests/e2e/_no-consent-banner.mjs --test-concurrency=2 tests/e2e/{m1-conversion,accessibility-axe,seo-render,activation,csp-browser}.e2e.mjs
node --test --import ./tests/e2e/_no-consent-banner.mjs --test-name-pattern='Titan\+ prices' tests/e2e/smoke.e2e.mjs
views="sports gravel famille tous titan-plus offres inclus entraineurs exemples capacite comparatif stats discipline periodes mois analyse bilan social moments amis defis boutique cadres ambiances cartes essai"
ALL=1 node docs/refonte-web/parcours.mjs ../reprise test-results/avant $views
AXE=1 ALL=1 node docs/refonte-web/parcours.mjs . test-results/apres $views
(cd ../reprise && node tools/build-public.mjs)
ALL=1 node docs/refonte-web/parcours.mjs ../reprise/dist test-results/avant premiere
AXE=1 ALL=1 node docs/refonte-web/parcours.mjs dist test-results/apres premiere
for moteur in chromium firefox webkit
do
  MOTEUR=$moteur ALL=1 node docs/refonte-web/parcours.mjs . test-results/$moteur index trial login signup sports gravel tous titan-plus inclus comparatif aujourdhui start journal empty training course stats discipline mois records objectifs prevoir adventure quests social defis amis profile boutique essai coaching
done
for n in 1 2
do
  SCALE=$n WIDTHS=$((1280/n)) HEIGHT=$((940/n)) ALL=1 node docs/refonte-web/parcours.mjs . test-results/zoom$n index login sports titan-plus aujourdhui journal course stats records prevoir objectifs adventure social profile boutique coaching
done
node docs/refonte-web/mesures.mjs ../reprise stats social boutique sports titan-plus
```
