# La première ouverture

Le texte exact, réplique par réplique. La source que lira le code est `ouverture.json`, à côté. Chaque réplique fait 64 signes au plus : deux lignes sur un téléphone de
360 points de large.

## Les règles de la scène

- Un appui passe à la réplique suivante. Sans appui, elle avance seule.
- Le bouton « Passer » est visible dès la première seconde. Il mène droit au premier geste.
- Elle se revoit plus tard, dans Histoire : « Revoir le début ».
- Animations réduites : chaque plan devient une image fixe, avec les mêmes répliques.
- Lecteur d'écran : la description du plan est lue avant la réplique.
- Son coupé par défaut. S'il est actif : le vent, la braise, puis la soupe qui bout.

## L'animation, 40 secondes

| Temps | Ce qu'on voit | Isaure |
|---|---|---|
| 0 à 3 s | La nuit. Quatre murs sans toit, du lierre, une braise au milieu. | (rien) |
| 3 à 7 s | Une femme de dos, un manteau trop grand, une gamelle à la main. Elle ne se retourne pas. | « Quatre murs, une braise et moi. C’est tout le village. » |
| 7 à 16 s | Au loin, une file de lanternes monte vers la Cime. Elles s’éteignent une à une. | « Avant, il y avait les passeurs. Ils tenaient les chemins. »<br>« Les meilleurs sont partis vers la Cime. Sans une halte. » |
| 16 à 25 s | Les couleurs quittent le pré, puis le chemin, puis le mur le plus proche. | « Personne n’est revenu. Alors plus personne n’a marché. »<br>« Un chemin vide s’efface. Les couleurs partent en premier. » |
| 25 à 32 s | Une grande bête grise passe sur la crête. Elle s’arrête, regarde la braise, puis repart. | « Ne bouge pas. Celle-là ne fait que passer. »<br>« On l’a oubliée. Elle cherche qui s’en souvient. » |
| 32 à 40 s | Isaure se retourne enfin. Dans tes mains, une page de l’Atlas a encore un coin de couleur. | « Tu as l’Atlas. Alors il en reste un. »<br>« Pose ton sac. On va commencer petit. » |

« Tu as l’Atlas. Alors il en reste un. » est la première réplique du jeu actuel. Elle est gardée telle quelle.

## Les trois premiers gestes

Un seul bouton à l'écran à chaque fois. Compter trois minutes en tout, ouverture comprise.

### 1. Le feu (gratuit)

> « Le feu, d’abord. On souffle, mais pas trop fort. »

Bouton : **Ranimer le feu**. Un appui suffit. La braise prend, le mur du fond retrouve sa couleur.

> « Voilà. On nous verra de loin. »
> « J’espère que c’est une bonne nouvelle. »

### 2. Le puits (3 Élan)

> « Le puits, maintenant. Pour bâtir, il faut de l’Élan. »
> « Tiens, quatre. C’est tout ce qui me restait. »

Le compteur d'Élan apparaît, et passe de 0 à 4. C'est un cadeau d'Isaure, une seule fois. Bouton : **Relever le puits**.

> « De l’eau. J’avais oublié le bruit que ça fait. »

### 3. Le chemin (1 Élan)

> « Le chemin du pont est encore là, sous les ronces. »
> « Une fois ouvert, il reste ouvert. Même si tu dors un mois. »

Bouton : **Ouvrir le chemin du pont**. La nuit se lève sur le torrent, et le compteur arrive à zéro. C'est là que la règle se dit.

> « Voilà, plus d’Élan. On a tout dépensé. »
> « Il revient les jours où tu bouges. Dix minutes suffisent. »
> « Va voir Osmin, au pont. Il grogne, c’est normal. »
> « Moi, je garde le feu. Quelqu’un doit surveiller la soupe. »

Le personnage part. L'ouverture est finie, et personne n'a été arrêté en route.

## Ensuite, au retour près d'Isaure : la balise (3 Élan)

> « Rallume la balise. Avec six, la porte de la montagne s’ouvre. »

Bouton : **Allumer la balise**.

> « On la voit du pont. Osmin va encore grogner. »

**Si l'Élan manque**, le bouton devient « Noter une séance », et Isaure dit à la place :

> « Il te manque de l’Élan. Bouge dix minutes, comme tu veux. »
> « La balise ne va pas s’envoler. »

## La version courte, 24 secondes

Pour une personne qui a déjà relevé quelque chose : au moins une balise allumée, un ouvrage bâti, ou un village qui a quitté la ruine. Aucun geste à faire après.

| Temps | Ce qu'on voit | Isaure |
|---|---|---|
| 0 à 8 s | Ton village, tel qu’il est aujourd’hui. Isaure est assise près du feu. | « Assieds-toi. On n’a jamais pris le temps. »<br>« Avant toi, ici, il y avait quatre murs et une braise. » |
| 8 à 16 s | Le même endroit, avant : la nuit, les quatre murs, la braise. Puis les lumières reviennent, une par une. | « Le soir, je comptais les fenêtres éclairées. C’était vite fait. »<br>« Maintenant, je perds le compte. Je ne me plains pas. » |
| 16 à 24 s | Une grande bête grise passe sur la crête. Elle s’arrête, regarde les lumières, puis repart. | « Tu l’as vue ? On l’a oubliée. Elle cherche qui s’en souvient. »<br>« On les appelle les Effacés. Ta lumière les intrigue. » |

Bouton : **Je garde l’œil ouvert**.

> « Moi aussi. Et la soupe est prête, si tu passes. »

## Pour le code (F29)

- La fin de l'ouverture répond toute seule à la scène `debut` de l'Aube, avec le choix `commencer` : elle est gratuite et dit la même chose. Sans cela, Isaure se présenterait deux fois.
- Les quatre Élan d'Isaure sont un gain unique par compte, à écrire dans le livre d'Élan côté serveur. Une personne qui a déjà des séances les reçoit aussi : la scène est la même pour tous.
- Le feu n'est pas un ouvrage. C'est un geste d'écran, gardé sur l'appareil avec « ouverture vue ».
- La bête n'a pas de nom dans le texte. La planche des Effacés de l'Aube peut en faire un cerf ou autre chose, sans changer une réplique, tant que c'est une bête.
- Le puits relevé vaut cinq jours actifs dans le village. Il en faut six pour que le village le montre : sans séance, il manque un point. Pendant l'ouverture, l'écran doit montrer le puits relevé quand même.
