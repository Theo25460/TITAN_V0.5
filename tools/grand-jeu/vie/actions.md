# Toutes les actions

Écrit par `node tools/grand-jeu/vie/mesures.mjs --ecrire`. Pour changer un mot, change le fichier de la personne dans `habitants/`, puis relance.

## Le bilan

627 actions, dont 38 pour le renard. 372 répliques. 14 cycles, et 3 pour le renard.

| Village | Habitants | Actions différentes par jour et par personne | Actions communes d'un jour au suivant | Rencontres par personne et par jour | Jours sans rencontre | Temps d'attente |
|---|---|---|---|---|---|---|
| debut (état 1) | 1 | 27,4 | 12 % | 0 | 365 sur 365 | 0 % |
| petit (état 4) | 4 | 20,8 | 49 % | 1,3 | 0 sur 1460 | 4 % |
| moyen (état 7) | 8 | 20,4 | 45 % | 1,7 | 0 sur 2920 | 2 % |
| complet (état 10) | 11 | 20,4 | 41 % | 1,9 | 0 sur 4015 | 1 % |

Village complet, une année :

| Qui | Actions écrites | Vues sans événement | Reconnu à ses gestes, ses lieux et ses objets | Reconnu à ses gestes seuls |
|---|---|---|---|---|
| Isaure | 110 | 44 | 100 % | 96 % |
| Odile | 47 | 40 | 100 % | 92 % |
| Tomaz | 48 | 41 | 100 % | 99 % |
| Perrine | 48 | 41 | 100 % | 95 % |
| Ilde | 48 | 41 | 100 % | 99 % |
| Sacha | 52 | 45 | 100 % | 96 % |
| Joren | 47 | 40 | 100 % | 99 % |
| Marthe | 48 | 41 | 100 % | 99 % |
| Gil | 47 | 40 | 100 % | 96 % |
| Lison | 47 | 40 | 100 % | 99 % |
| Anselme | 47 | 40 | 100 % | 100 % |
| Le renard | 38 | 32 |  |  |

| Cycle | Temps à l'écran | Cumul | Actions jouables sans remplacement |
|---|---|---|---|
| 1. Marcher | 15,7 % | 16 % | 0 % |
| 2. Assis | 18,7 % | 34 % | 13 % |
| 3. Se pencher | 18,2 % | 53 % | 19 % |
| 4. Debout | 12,8 % | 65 % | 35 % |
| 5. Travailler des mains | 12 % | 77 % | 60 % |
| 6. Parler | 5,2 % | 83 % | 75 % |
| 7. Frapper | 4,2 % | 87 % | 80 % |
| 8. Porter en marchant | 2,9 % | 90 % | 81 % |
| 9. Courir | 0,3 % | 90 % | 82 % |
| 10. Tenir un manche | 2,9 % | 93 % | 86 % |
| 11. Tirer | 2,5 % | 96 % | 89 % |
| 12. Lever le bras | 2,4 % | 98 % | 96 % |
| 13. Allongé | 1,7 % | 100 % | 98 % |
| 14. Danser | 0,4 % | 100 % | 100 % |

Une visite de trois minutes, village complet, moyenne de 60 jours :

| À partir de | Dehors | Changements d'activité | Trajets | Rencontres | Saluts en chemin | Répliques |
|---|---|---|---|---|---|---|
| 7 h | 7,1 | 29,5 | 16,3 | 0 | 2 | 1,4 |
| 12 h | 10 | 40,5 | 21 | 0,8 | 3,8 | 2,7 |
| 15 h | 10 | 40,8 | 22,1 | 1,5 | 4,9 | 3,1 |
| 18 h | 8,4 | 31,5 | 18,2 | 0,7 | 2,8 | 2,3 |
| 20 h | 6 | 21 | 11,9 | 0 | 2,5 | 2,6 |
| 22 h | 1,9 | 6,3 | 3,7 | 0 | 0,1 | 0,5 |
| 2 h | 0,4 | 4,6 | 2,8 | 0 | 0 | 0,2 |

La même visite, si l'heure affichée reste la vraie :

| À partir de | Dehors | Changements d'activité | Trajets | Rencontres | Saluts en chemin | Répliques |
|---|---|---|---|---|---|---|
| 7 h | 6,9 | 31,4 | 17,7 | 0 | 1,9 | 0,8 |
| 12 h | 9,9 | 41,5 | 22,6 | 0,3 | 4,2 | 2,3 |
| 15 h | 10,3 | 41,7 | 22,1 | 0,7 | 5,3 | 2,8 |
| 18 h | 10,3 | 42,3 | 23,7 | 0,5 | 4,9 | 2,9 |
| 20 h | 9,2 | 47,9 | 25,3 | 0 | 7,2 | 2,9 |
| 22 h | 2,6 | 14,1 | 7,5 | 0 | 0,9 | 0,9 |
| 2 h | 0,3 | 2,7 | 1,3 | 0 | 0 | 0,1 |

La nuit, de minuit à 5 h 30 :

| Village | Quelqu'un ou le renard dehors | Une fenêtre éclairée |
|---|---|---|
| debut | 18 % du temps | 0 % du temps |
| petit | 53 % du temps | 2 % du temps |
| moyen | 74 % du temps | 13 % du temps |
| complet | 78 % du temps | 16 % du temps |

## Isaure

À la cloche : couvre le feu avant de partir, en dernier. « Rentrez. Je ferme derrière vous. » À l'abri : tient la porte, une main sur le loquet. « On compte. Recomptez. »

| Genre | Ce qu'on voit | Où | Min | Gestes | Réplique |
|---|---|---|---|---|---|
| travail | remet une bûche et attend de voir si elle prend | le feu | 35 | pencher, debout · buche | « Celle-là boude. » |
| travail | rapporte du petit bois, plus qu’elle ne peut en porter | le bois → le feu | 50 | pencher · buche |  |
| travail | épluche, coupe et remue la soupe | le feu | 50 | mains, pencher · marmite | « Officiellement, je suis là pour la soupe. » |
| travail | part devant, regarde, et revient dire ce qu’elle a vu | le chemin → le pré → le vieux mur | 45 | debout | « Rien. C’est bon signe, rien. » |
| travail | coupe les ronces au bord du chemin | le chemin | 45 | manche, pencher · beche |  |
| travail | suit des traces dans l’herbe, à genoux | le pré | 30 | pencher, debout | « Un lièvre. Pressé. » |
| travail | choisit trois pierres pour le tour du feu | le vieux mur → le feu | 35 | pencher · pierre |  |
| travail | refait une corde brin par brin | le banc | 40 | asseoir, mains · corde |  |
| travail (seule) | négocie avec la braise | le feu | 30 | pencher, asseoir · buche | « Une bûche. Pas deux. Bon, deux. » |
| travail (seule) | décroche le lierre du mur et lui laisse un coin | le vieux mur | 40 | mains, tirer | « Celui-là, garde-le. Tu tiens mieux que le mur. » |
| travail (seule) | balaie devant une maison qui n’a plus de porte | la place | 35 | manche · balai | « On ne sait jamais qui passe. » |
| travail (seule) | va chercher l’eau au lac, sans se presser | la rive → le feu | 40 | pencher · seau |  |
| travail (seule) | cueille des orties pour la soupe, et s’excuse | le pré → le feu | 40 | mains, pencher · herbes | « Rien de personnel. » |
| travail (seule) | remet une pierre dans le mur. Une seule | le chemin → le vieux mur | 40 | pencher · pierre | « Et de sept. Ou de six. » |
| travail (seule) | gratte la mousse sur la borne et lit ce qui reste | le chemin | 35 | mains, pencher | « Trois lieues. Ils arrondissaient. » |
| travail (seule, printemps, automne) | ramasse des champignons et en jette la moitié | le bois → le feu | 45 | pencher · panier | « Toi, non. Toi, surtout pas. » |
| travail (seule) | tend une toile entre deux murs. Ça fait presque un toit | le vieux mur | 40 | saluer, mains · couverture |  |
| travail (seule) | porte trois branches au bord du chemin, pour un feu qu’on verrait | le bois → le chemin | 45 | pencher · buche |  |
| travail (seule) | dégage dix pas de chemin. Le reste est encore là demain | le chemin | 40 | manche, debout · beche |  |
| travail (seule) | tire une vieille corde hors de l’eau. Il n’y a rien au bout | la rive | 30 | tirer, debout · corde | « C’est long, pour rien. » |
| travail (seule) | trie ce que le vent a déposé | le tilleul | 30 | pencher, mains |  |
| travail (seule) | lave sa seule couverture et surveille le ciel | la rive → le vieux mur | 45 | frapper, pencher · couverture |  |
| repas (matin) | déjeune debout, puis s’assoit parce qu’on la regarde | le feu | 20 | asseoir · bol |  |
| repas (midi) | finit la soupe d’hier. Elle dit qu’elle est meilleure | le feu | 25 | asseoir · bol |  |
| repas (midi) | mange face au chemin, le dos au vieux mur | le vieux mur | 25 | asseoir · miche |  |
| repas (soir) | sert les autres et mange ce qui reste | le feu | 35 | mains, asseoir · marmite |  |
| repas (table commune) | remplit les bols, sans demander qui a faim | le feu | 50 | mains, asseoir · marmite | « Il en reste. Ce n’est pas une question. » |
| repas (matin, seule) | racle la marmite. C’est le meilleur, paraît-il | le feu | 20 | pencher, asseoir · marmite |  |
| repas (matin, seule) | boit quelque chose de chaud, face au chemin | le vieux mur | 20 | asseoir · tasse |  |
| repas (matin, seule) | grille un croûton sur la braise et souffle dessus | le feu | 20 | asseoir, pencher · miche | « Un peu noir. Comme prévu. » |
| repas (midi, seule) | mange sur le banc, bien au milieu | le banc | 30 | asseoir · bol | « J’ai la meilleure place. Les autres aussi. » |
| repas (midi, seule) | mange au bord de l’eau et partage avec un canard | la rive | 25 | asseoir · miche | « Il n’a pas dit merci. On s’entendra. » |
| repas (soir, seule) | met deux bols, sert les deux, et parle à l’autre | le feu | 35 | mains, asseoir · bol | « Mange. Ça refroidit. » |
| repas (soir, seule) | fait de la soupe pour six. Par habitude | le feu | 35 | mains, asseoir · marmite | « Il en restera. Il en reste toujours. » |
| repas (soir, seule) | dîne debout et tourne autour du feu avec la fumée | le feu | 25 | debout · bol |  |
| pause | regarde la Cime sans la regarder | le chemin | 25 | asseoir |  |
| pause | vide un caillou de sa botte et le garde un moment | le banc | 25 | asseoir, mains |  |
| pause | se chauffe le dos, puis les mains, puis le dos | le feu | 25 | asseoir, debout |  |
| pause (seule, soleil, vent) | s’assoit dans le carré de soleil qui entre par le toit | le vieux mur | 25 | asseoir, debout | « Il a ses avantages, ce toit. » |
| pause (seule) | écoute le tilleul, qui répète toujours la même chose | le tilleul | 30 | asseoir |  |
| pause (seule) | regarde le lac. Le lac fait pareil | la rive | 25 | debout |  |
| pause (seule) | s’allonge dans son manteau. Il y a de la place pour deux | le pré | 25 | dormir · manteau |  |
| pause (seule) | lance un galet. Deux ricochets, et personne pour compter | la rive | 20 | saluer, pencher · galet | « Cinq. J’ai dit cinq. » |
| pause (seule) | tient une conversation avec un merle. Il gagne | le banc | 20 | asseoir |  |
| manie | referme une barrière que personne n’avait remarquée | le feu → le vieux mur → le feu | 20 | mains | « Une porte, ça se ferme. » |
| manie | sort un bol de trop, le regarde, et le laisse là | le feu | 20 | mains, pencher · bol |  |
| manie | compte les fenêtres du doigt et se trompe exprès | la place | 20 | debout | « Je perds le compte. Je ne me plains pas. » |
| manie | goûte la soupe et ne dit rien du tout | le feu | 15 | mains, debout · marmite |  |
| manie | retrousse les manches de son manteau trop grand | le banc | 20 | asseoir, mains · manteau |  |
| manie (seule) | compte les fenêtres éteintes et en salue quelques-unes | la place | 20 | saluer, debout | « Dix-neuf. Au moins, c’est rangé. » |
| manie (seule) | prépare une place de trop, assez près du feu | le feu | 20 | mains, pencher · bol |  |
| manie (seule) | dit bonjour à voix haute, pour entretenir la voix | la place | 15 | parler, debout | « Bonjour. Ça marche encore. » |
| manie (seule) | raconte sa journée au feu, qui crépite au mauvais moment | le feu | 20 | asseoir, parler | « Je n’avais pas fini. » |
| manie (seule) | toque avant d’entrer dans une maison vide | le vieux mur | 15 | mains, debout | « C’est moi. » |
| manie (seule) | grave un petit trait sous le banc, à côté des autres | le banc | 20 | asseoir, mains |  |
| manie (seule) | dit des noms vers la Cime, sans élever la voix | le chemin | 20 | debout, parler |  |
| manie (seule) | déplace une chaise, la regarde, et la remet | le vieux mur → le feu | 15 | pencher · chaise |  |
| manie (seule) | chante un refrain. Elle a oublié le début | le tilleul | 15 | mains, parler |  |
| rencontre | demande des nouvelles du chemin, sans poser la question | le feu | 35 | asseoir, parler · bol | « Alors ? » « Deux ponts, un âne, pas de pluie. » |
| rencontre | réclame de l’eau à Joren, qui en apportait déjà | le feu | 25 | parler, mains · marmite | « Il manque de l’eau. » « Elle est derrière toi. » |
| rencontre | donne à Anselme un nom qu’elle seule connaît encore | le vieux mur | 35 | asseoir, parler · cahier | « Écris-le. Moi, je ne le dirai plus. » « Avec deux l ? » |
| rencontre | discute du sel avec Lison. Aucune ne cède | le feu | 30 | mains, parler · marmite | « Ça va très bien sans. » « Goûte. Voilà. Tu vois. » |
| météo (pluie) | abrite le feu avec son manteau, et se mouille | le feu | 30 | debout, pencher · manteau | « Lui d’abord. Moi, je sèche. » |
| météo (neige) | lit les pas dans la neige comme un journal | le chemin | 30 | debout, pencher | « Sacha. Puis Sacha. Puis une chute de Sacha. » |
| météo (brume) | lève une lanterne dans la brume, au cas où | le chemin | 30 | saluer, debout · lanterne |  |
| météo (pluie, neige) | pose une marmite dehors et l’écoute se remplir | chez soi | 50 | pencher, asseoir · marmite | « Un peu faux. Mais régulier. » |
| météo (pluie, neige) | reprend l’ourlet du manteau, de mémoire | chez soi | 45 | mains, asseoir · manteau |  |
| météo (seule, soleil) | étend tout ce qu’elle a au soleil. Un mur suffit | le vieux mur | 30 | saluer · couverture |  |
| météo (seule, nuages) | annonce la pluie à voix haute, pour avoir raison devant témoins | le pré | 25 | debout | « Retenez l’heure. » |
| météo (seule, vent) | suit son bonnet dans le vent et lui parle | la place → le vieux mur | 30 | pencher, debout | « Reviens. On n’est pas nombreux. » |
| météo (seule, pluie) | pose un bol sous chaque trou du toit. Il manque des bols | le vieux mur | 35 | pencher, mains · bol |  |
| météo (seule, neige) | marche dans la neige, pour qu’il y ait des pas | la place | 30 | pencher, debout | « Voilà. Il y a du monde. » |
| météo (seule, brume) | appelle dans la brume et attend que ça revienne | le chemin | 30 | saluer, parler | « Ho. Oui, moi aussi. » |
| saison (printemps) | sort la cendre de l’hiver et trouve une cuillère | le feu | 35 | manche, pencher · balai | « On l’a cherchée tout l’hiver. » |
| saison (été, soleil, vent) | suit l’ombre du mur en déplaçant sa chaise | le vieux mur | 30 | asseoir |  |
| saison (automne) | commence le tas de bois. Il est déjà trop droit | le bois → le vieux mur | 50 | pencher, frapper · buche |  |
| saison (hiver) | casse la glace de la marmite avec une louche | le feu | 30 | frapper, pencher · marmite | « Soupe croquante. » |
| saison (seule, printemps) | compte les bourgeons du tilleul et lui dit le nombre | le tilleul | 30 | debout, mains |  |
| saison (seule, printemps) | change de côté pour ne pas déranger un nid | le vieux mur | 25 | debout | « J’ai des voisins. » |
| saison (seule, été) | trempe ses pieds dans le lac, le manteau sur les épaules | la rive | 35 | asseoir |  |
| saison (seule, été) | ramasse des mûres. Le panier arrive vide | le chemin → le feu | 40 | mains · panier | « C’est la route. » |
| saison (seule, automne) | fait un tas de feuilles. Le vent donne son avis | la place | 35 | manche · balai |  |
| saison (seule, automne) | partage un noisetier avec un écureuil. Il a commencé | le bois | 35 | pencher, mains · panier |  |
| saison (seule, hiver, neige) | fait un bonhomme de neige et lui prête son bonnet | la place | 35 | pencher, mains | « Tu surveilles la place. » |
| saison (seule, hiver) | fend une bûche en quatre, puis en huit. Ça occupe | le feu | 30 | frapper, asseoir · buche |  |
| nuit | range les bols du plus ébréché au moins ébréché | chez soi | 40 | mains, debout · bol | « Celui-là a vécu. » |
| nuit | veille le feu et parle tout bas à quelqu’un d’absent | le feu | 30 | asseoir, pencher · buche |  |
| nuit | fait le tour des portes, lanterne basse | le feu → le chemin → le feu | 40 | debout · lanterne | « Fermée. Fermée. Sacha. Fermée. » |
| nuit | se lève pour une bûche et reste regarder la braise | le feu | 20 | pencher, debout · buche |  |
| nuit | raconte une vieille route et s’arrête avant la fin | le feu | 45 | asseoir, parler | « La suite ? Elle est restée là-haut. » |
| nuit | garde le feu pour ceux qui dorment déjà | le feu | 50 | asseoir, pencher · bol |  |
| nuit (samedi soir) | écoute la fête depuis le feu, le pied bat la mesure | le feu | 60 | asseoir, debout · bol |  |
| nuit (seule) | pose une lanterne au bord du chemin et recule pour la voir | le chemin | 30 | saluer, debout · lanterne |  |
| nuit (seule, soleil, vent) | compte les étoiles. C’est plus long que les fenêtres | la place | 30 | asseoir, debout |  |
| nuit (seule) | joue aux galets contre elle-même, et triche | le feu | 40 | mains, asseoir · galet | « Je t’ai vue. » |
| nuit (seule) | répète ce qu’elle dira au premier qui arrivera | le feu | 35 | asseoir, parler | « Pose ton sac. Non. Assieds-toi. Non. » |
| nuit (seule) | cherche une lanterne du côté de la Cime | le vieux mur | 30 | debout |  |
| nuit (seule) | vide les poches du manteau. Il y en a toujours une de plus | le feu | 30 | mains, asseoir · manteau |  |
| nuit (seule) | fait le tour des maisons. Personne ne ronfle | le feu → la place → le vieux mur | 30 | debout · lanterne |  |
| nuit (seule) | répond à la chouette, à peu près dans le ton | le tilleul | 20 | debout, parler |  |
| nuit (seule) | se relève pour voir si le feu ne s’ennuie pas | le feu | 20 | pencher, asseoir · buche |  |
| nuit (la ronde) | fait la ronde et essaie chaque loquet, tout doucement | la place → le vieux mur → le chemin | 50 | debout · lanterne | « Fermé. Bien. Fermé. » |
| neuf | fait le tour du bâtiment et essaie la porte deux fois | le bâtiment neuf | 25 | debout, parler | « Elle ferme. Bien. » |
| abîmé | trie ce qui casse encore et ce qui sert encore | ce qui est abîmé | 50 | porter, pencher · planche | « Ça, c’est du bois. Ça, c’est du feu. » |
| trouvaille | retourne la trouvaille pour voir d’où elle vient | la place | 20 | debout, pencher | « Je connais. Je ne dis pas d’où. » |
| renard | pose un fond de soupe par terre et regarde ailleurs | le feu | 20 | asseoir, pencher · bol | « Je n’ai rien donné. C’est tombé. » |
| renard | guette le chemin à côté du renard. Aucun ne bouge | le chemin | 25 | asseoir |  |
| retour | avance un bol vers toi avant de lever la tête | le feu | 25 | debout, mains · bol | « Te voilà. La soupe est chaude. » |
| salut | remarque ton sac, tes chaussures, et pousse une chaise | le feu | 15 | debout, parler | « De la boue. Il y a donc un chemin. » |
| accueil | regarde les chaussures, puis le visage, et fait oui | la place | 20 | debout, mains · bol | « Il y a de la soupe. Le sac, là. » |

## Odile

À la cloche : marche vite, sans courir, et ramasse les retardataires. « Avec moi. Non, laisse le panier. » À l'abri : partage trois pommes entre tous ceux qui sont là. « Ça tombe juste, si personne n’a faim. »

| Genre | Ce qu'on voit | Où | Min | Gestes | Réplique |
|---|---|---|---|---|---|
| travail | trie les lettres par longueur de chemin | le feu | 30 | asseoir, mains · lettres | « Celle-là a marché plus que moi. » |
| travail | fait sa tournée, porte après porte | la première maison → l’atelier → la maison du fil → la grande maison | 60 | mains, parler · lettres | « Une lettre. Elle sent le poisson, elle est pour toi. » |
| travail | part vers la halte et revient par l’autre côté | la place → le chemin | 45 | debout · baton |  |
| travail | rentre avec plus de pommes que de lettres | le bois → la place | 45 | pencher · pomme |  |
| travail | déchiffre une adresse mangée par la pluie | le banc | 30 | asseoir, mains · lettres | « « Au bout, à gauche ». Ça me va. » |
| travail | redresse la borne du chemin et vérifie de loin | le chemin | 35 | frapper, debout · pierre |  |
| travail | porte un colis qui fait un bruit bizarre | le chemin → l’auberge → la grande maison | 40 | pencher · panier | « Je n’ai pas secoué. C’est lui qui secoue. » |
| travail | cloue les nouvelles des autres hameaux au poteau | la place | 35 | mains, debout · lettres |  |
| repas (matin) | déjeune d’une pomme, déjà en route | le chemin | 20 | debout · pomme |  |
| repas (midi) | mange assise sur la borne, les jambes tendues | le chemin | 30 | asseoir · miche |  |
| repas (midi) | mange où on l’invite, et échange contre une pomme | la place | 30 | asseoir, parler · pomme |  |
| repas (soir) | dîne les pieds dans une bassine | chez soi | 35 | asseoir · bol |  |
| repas (table commune) | raconte la route entre deux bouchées | le feu | 50 | asseoir, parler · bol | « Et là, l’âne s’assoit. Au milieu du pont. » |
| pause | regarde l’usure de ses semelles comme une carte | le banc | 25 | asseoir, mains |  |
| pause | s’allonge dans l’herbe, le chapeau de quelqu’un sur les yeux | le pré | 25 | dormir |  |
| pause | taille une encoche de plus dans son bâton | le tilleul | 25 | asseoir, mains · baton |  |
| manie | soupèse une lettre et devine l’humeur | la place | 15 | mains, debout · lettres | « Lourde pour une seule page. » |
| manie | mesure la place en pas. Le nombre change | la place → le chemin → le banc | 20 | debout · baton | « Quarante et un. Hier, elle était plus petite. » |
| manie | frotte la plus belle pomme et la donne au suivant | le banc | 15 | mains, asseoir · pomme |  |
| manie | prend le chemin le plus long, par politesse | le vieux mur → le tilleul → le chemin | 20 | debout · baton |  |
| rencontre | confie à Gil le courrier de l’autre rive | la rive | 35 | parler, asseoir · lettres | « C’est urgent. » « Le lac n’est pas au courant. » |
| rencontre | fait lire à Anselme une écriture impossible | le banc | 30 | asseoir, parler · lettres | « C’est un nom ou une tache ? » « Une tache. Très bien élevée. » |
| rencontre | échange des pommes contre des carottes avec Marthe | le tilleul | 30 | parler, mains · pomme | « Trois contre trois. » « Les tiennes sont plus petites. » |
| météo (pluie) | marche sous la pluie, les lettres sous sa tunique | le chemin → la place | 30 | debout · lettres | « Elles sont sèches. Pas moi. » |
| météo (vent) | profite du vent dans le dos et s’inquiète du retour | la place → le chemin | 30 | debout · baton | « Demain, il faudra le payer. » |
| météo (neige) | ouvre la trace dans la neige, pas après pas | le chemin → la place | 35 | debout, pencher · baton |  |
| météo (pluie, neige) | cire ses chaussures et leur raconte demain | chez soi | 50 | mains, asseoir |  |
| saison (printemps) | s’arrête à chaque bourgeon. La tournée dure | le chemin | 25 | pencher, debout | « Le courrier peut attendre une feuille. » |
| saison (été) | trempe ses pieds dans le lac et compte les hameaux | la rive | 30 | asseoir |  |
| saison (automne) | range les pommes d’hiver, une par une, sans les cogner | le bois → le feu | 45 | pencher · panier | « Celle qui touche sa voisine la gâte. » |
| saison (hiver) | met des pommes à cuire dans la cendre | le feu | 30 | asseoir, pencher · pomme |  |
| nuit | suit une route du doigt sur la table | chez soi | 40 | asseoir, mains | « Là, un pont. Non, une miette. » |
| nuit | rentre à la lanterne, le panier vide | le chemin → la place | 30 | debout · lanterne | « Tout est livré. Sauf la tache. » |
| nuit | prépare le sac du lendemain | chez soi | 30 | asseoir, mains · lettres |  |
| nuit | épluche une pomme au feu, d’un seul ruban | le feu | 45 | asseoir, mains · pomme | « Ne parlez pas. J’y suis presque. » |
| nuit (samedi soir) | danse comme on marche, droit devant | la place | 60 | danser, parler | « Pardon. Je ne sais pas tourner. » |
| nuit (la ronde) | fait la ronde et l’allonge un peu, par goût | la place → le chemin → le vieux mur | 50 | debout · lanterne | « Tant qu’à marcher. » |
| nuit (ne dort pas) | refait son sac à la chandelle. Il était déjà fait | chez soi | 25 | mains, asseoir · lettres |  |
| neuf | note la nouvelle adresse et livre la première lettre | le bâtiment neuf | 25 | debout, mains · lettres | « Une porte de plus. Il me faut un sac. » |
| abîmé | fait la chaîne, une pierre à la fois | ce qui est abîmé | 50 | pencher, porter · pierre | « Passe. Suivante. Passe. » |
| trouvaille | cherche à qui la trouvaille aurait dû être livrée | la place | 20 | debout, parler | « Pas d’adresse. C’est donc pour nous. » |
| renard | marche avec le renard, chacun de son côté du chemin | la place → le chemin | 25 | debout · pomme |  |
| renard | propose une pomme au renard, qui y pose le nez | le banc | 20 | asseoir, parler · pomme | « Il a dit non. Mais gentiment. » |
| retour | te garde une place sur la borne, et une pomme | le chemin | 25 | parler, asseoir · pomme | « Te voilà. J’en ai gardé une rouge. » |
| salut | lève son bâton de loin, puis fait trois pas avec toi | la place | 15 | saluer, parler | « Raconte. Je marche à côté. » |
| arrivée | arrive par la route, pose son bâton et regarde le feu | la place → chez soi | 35 | debout, parler · baton | « On m’a dit que quelqu’un rallumait les feux. J’ai marché deux jours pour voir. » |
| accueil | demande par où c’était, et si le pont tient | la place | 15 | parler, mains | « Le haut ou le bas ? Le bas. Je m’en doutais. » |

## Tomaz

À la cloche : cale l’échelle, vérifie la cale, puis s’en va. « Le toit tiendra. Venez dessous. » À l'abri : s’adosse à la poutre et l’écoute. « Elle a vu pire. »

| Genre | Ce qu'on voit | Où | Min | Gestes | Réplique |
|---|---|---|---|---|---|
| travail | rabote une planche déjà lisse | l’atelier | 60 | mains, debout · planche |  |
| travail | ramène une poutre sur l’épaule | le bois → l’atelier | 55 | pencher · planche | « Attention derrière. » |
| travail | redresse de vieux clous, l’un après l’autre | l’atelier | 40 | frapper · marteau |  |
| travail | remplace une tuile et regarde les autres de travers | la première maison | 55 | frapper, debout · echelle | « Toi, tu es la prochaine. » |
| travail | répare la barrière du chemin | le chemin | 45 | frapper, pencher · marteau |  |
| travail | cale une pierre du vieux mur, puis recule de six pas | le vieux mur | 40 | pencher, frapper · pierre |  |
| travail | fend du bois sans se presser. Aucun coup de trop | le bois | 50 | frapper, pencher · marteau |  |
| travail | tend une corde au sol. Ce sera droit | la place | 35 | pencher, debout · corde | « Personne ne marche dessus. » |
| repas (matin) | déjeune en regardant le plafond | chez soi | 20 | asseoir · bol |  |
| repas (midi) | coupe son pain en parts égales, au millimètre | la place | 25 | asseoir, mains · miche |  |
| repas (midi) | mange assis sur la poutre qu’il va couper | le bois | 30 | asseoir · miche |  |
| repas (soir) | dîne à l’établi, un copeau dans la soupe | chez soi | 35 | asseoir · bol |  |
| repas (table commune) | cale le banc avant de s’asseoir. Puis dit merci | le feu | 50 | asseoir · bol |  |
| pause | taille un petit oiseau dans une chute de bois | le banc | 25 | asseoir, mains |  |
| pause (nuages, vent) | regarde les nuages comme une charpente mal faite | le pré | 25 | asseoir | « Ça ne tient pas, ça. » |
| pause | dort vingt minutes, les bras croisés, bien droit | le vieux mur | 25 | dormir |  |
| manie | toque sur le bois, colle l’oreille, hoche la tête | le vieux mur → le banc → le tilleul | 20 | frapper, debout | « Bon. » |
| manie | ferme un œil pour voir si le village est droit | la place | 15 | debout, pencher · planche | « Presque. » |
| manie | grave une petite marque sous le banc et l’efface du pouce | le banc | 15 | pencher, mains |  |
| manie | promène une planche que personne n’a demandée | la place → le tilleul → la place | 20 | debout · planche | « Ça servira. » |
| rencontre | mesure le métier d’Ilde. Elle mesure derrière lui | la maison du fil | 35 | mains, parler · planche | « Droit. » « D’un cheveu. Enlève le cheveu. » |
| rencontre | soulève une poutre avec Joren. Trois mots en tout | la place | 30 | pencher, debout · planche | « Prêt ? » « Hm. » |
| rencontre | tient l’échelle pendant que Sacha pend une lanterne | le vieux mur | 30 | debout, parler · echelle | « Elle est de travers. » « Oui ! Merci ! » |
| météo (pluie) | écoute la pluie sur le toit, à la recherche d’une fausse note | la première maison | 35 | debout · echelle | « Là. Non. Là. » |
| météo (vent) | cloue tout ce qui claque au vent | le vieux mur | 30 | frapper · marteau | « Silence. » |
| météo (neige) | surveille le poids de la neige sur chaque toit | la place | 30 | debout, manche · balai |  |
| météo (pluie, neige) | taille une cale pour un pied de table. Puis pour l’autre | chez soi | 50 | mains, asseoir · planche |  |
| météo (pluie, neige) | écoute le toit, cherche la fuite et hoche la tête | chez soi | 40 | debout, pencher · seau | « Elle est chez le voisin. » |
| saison (printemps) | choisit l’arbre de l’année et s’excuse à voix basse | le bois | 35 | frapper, debout |  |
| saison (été) | fend des bardeaux en manches courtes | la place | 45 | asseoir, frapper · planche |  |
| saison (automne) | bouche chaque fente avant le froid | le vieux mur | 40 | pencher, frapper | « Le vent est petit. Il passe partout. » |
| saison (hiver) | fabrique une luge. Personne ne sait pour qui | la place | 40 | frapper, mains · planche | « C’est une étagère. » |
| nuit | dessine un toit au charbon, à la chandelle | chez soi | 40 | asseoir, mains · cahier |  |
| nuit | souhaite bonne nuit aux toits, un par un | la place → le vieux mur | 25 | debout · lanterne |  |
| nuit | choisit les bûches par leur bruit, puis s’assoit | le feu | 45 | asseoir, debout · buche | « Du frêne. Il parle trop. » |
| nuit | affûte ses outils, du plus petit au plus grand | chez soi | 35 | mains, asseoir |  |
| nuit (samedi soir) | bat la mesure sur la table, sans sourire | la place | 60 | frapper, asseoir | « La table est bonne. » |
| nuit (la ronde) | fait la ronde et toque à chaque poutre | le vieux mur → la place → le puits | 50 | mains, debout · lanterne | « Bon. Bon. Bon. » |
| nuit (ne dort pas) | se relève pour un craquement. C’était son genou | chez soi | 20 | debout, asseoir |  |
| neuf | toque sur chaque poutre du bâtiment, puis y laisse sa marque | le bâtiment neuf | 30 | frapper, debout | « Il passera l’hiver. Le suivant aussi. » |
| abîmé | refait la charpente sans dire un mot | ce qui est abîmé | 60 | frapper, porter · marteau | « Ça se répare. » |
| trouvaille | cherche comment c’est assemblé | la place | 20 | pencher, mains | « Pas de clou. Du beau travail. » |
| renard | taille du bois. Le renard dort dans les copeaux | le tilleul | 20 | asseoir, mains · planche |  |
| renard | mesure le renard des yeux, pour une niche | la place | 25 | frapper, debout · planche | « Il bouge. » |
| retour | essuie une chaise du plat de la main et te la montre | la place | 20 | debout, parler | « Tes outils sont là. » |
| salut | lève son marteau, ce qui veut dire bonjour | la place | 15 | saluer, debout · marteau | « Chacun son ouvrage. Beau temps. » |
| arrivée | arrive par la route et regarde les toits avant les gens | la place → chez soi | 35 | debout, parler · planche | « Ta charpente tient par habitude. Laisse-moi le mur du fond. » |
| accueil | jauge les épaules, la taille, et pense à un lit | la place | 15 | debout, mains | « Il faudra une planche de plus. » |

## Perrine

À la cloche : termine sa tasse, puis se met en route. « J’arrive. Elle ne va pas courir non plus, la tisane. » À l'abri : sert une tisane à tout l’abri. « Tilleul. Pour la porte aussi, elle tremble. »

| Genre | Ce qu'on voit | Où | Min | Gestes | Réplique |
|---|---|---|---|---|---|
| travail | cueille une tige sur trois, jamais la plus belle | le pré → la place | 60 | pencher, debout · herbes |  |
| travail | suspend des bouquets la tête en bas | le vieux mur | 45 | mains, asseoir · herbes | « Elles réfléchissent mieux comme ça. » |
| travail | écrase des graines au pilon, à son rythme | le banc | 40 | asseoir, mains · bol |  |
| travail | demande la permission à la mousse avant de la prendre | le bois → le banc | 55 | pencher, debout · panier |  |
| travail | trie deux feuilles que tout le monde croit pareilles | le tilleul | 45 | asseoir, mains · herbes | « Celle-ci ment un peu. » |
| travail | écrit des étiquettes que personne d’autre ne comprend | chez soi | 40 | asseoir, mains · cahier | « « Pour les mardis ». C’est clair. » |
| travail | dégage la menthe qui veut tout le puits | le puits | 35 | pencher · herbes |  |
| repas (matin) | boit sa tisane en regardant la vapeur | chez soi | 35 | asseoir · tasse |  |
| repas (midi, soleil, vent) | mange au soleil et suit le soleil sur le banc | le banc | 40 | asseoir · miche |  |
| repas (midi) | déjeune de ce qui pousse à portée de main | le pré | 35 | asseoir, pencher · herbes | « Ça, c’est du fromage. J’en avais. » |
| repas (midi) | mange une soupe verte et ne dit pas ce que c’est | chez soi | 30 | asseoir, pencher · marmite | « C’est vert. Je n’en dirai pas plus. » |
| repas (soir) | dîne lentement et parle au pot de sauge | chez soi | 40 | asseoir · bol |  |
| repas (table commune) | ajoute une feuille dans chaque bol, sans prévenir | le feu | 50 | asseoir, mains · herbes | « Goûte d’abord. Demande après. » |
| pause | écoute les abeilles comme d’autres écoutent aux portes | le tilleul | 35 | asseoir |  |
| pause | s’endort assise, le panier sur les genoux | le banc | 35 | dormir |  |
| pause | ne fait rien, avec application | la rive | 30 | asseoir | « Chut. Je suis très occupée. » |
| manie | prend des nouvelles du tilleul | le tilleul | 20 | parler, debout | « Il a mal dormi. Le vent. » |
| manie | glisse une feuille dans une poche qui n’est pas la sienne | la place | 15 | mains, debout · herbes | « Pour les jours de pluie. » |
| manie | commence une phrase et s’endort avant le verbe | le banc | 15 | asseoir, dormir | « La sauge, vois-tu, c’est surtout… » |
| manie | porte un escargot loin de la sauge. Ils ont la même allure | le vieux mur | 20 | pencher, debout |  |
| rencontre | défend la menthe devant Marthe | le tilleul | 35 | parler, asseoir · herbes | « Elle est invitée. » « Elle a mangé mes fraises. » |
| rencontre | échange une tisane contre un croûton | le four à pain | 35 | asseoir, parler · tasse | « C’est amer. » « C’est pour ça qu’il y a la confiture. » |
| rencontre | se tait avec Anselme. Ils ont l’air d’accord | le banc | 40 | asseoir | « … » « Je le note ? » |
| rencontre | apporte une tisane à Isaure, qui préfère la soupe | le feu | 30 | asseoir, parler · tasse | « Bois. » « C’est de l’eau avec une opinion. » |
| météo (pluie) | sort tous ses pots sous la pluie | le vieux mur | 30 | pencher, debout · bol | « Une averse tiède. On ne jette pas ça. » |
| météo (brume) | marche dans la brume les bras un peu ouverts | le pré | 30 | debout |  |
| météo (neige) | remplit sa tasse de neige et y verse le chaud | le banc | 25 | asseoir, pencher · tasse | « Pile la bonne température. » |
| météo (pluie, neige) | retourne ses feuilles qui sèchent, une par une | chez soi | 50 | pencher, mains · herbes |  |
| météo (pluie, neige) | souffle sur sa tasse jusqu’à ce qu’elle soit froide | chez soi | 40 | asseoir · tasse | « Voilà. C’était trop chaud. » |
| saison (printemps) | salue les premières pousses par leur nom | le pré | 40 | pencher · herbes | « Bonjour, toi. Bonjour, la petite. » |
| saison (été) | récolte les fleurs du tilleul, l’odeur dure trois jours | le tilleul | 45 | saluer, mains · panier |  |
| saison (automne) | déterre une racine et rebouche le trou comme un lit | le bois | 40 | manche, pencher · beche |  |
| saison (hiver) | ouvre ses bocaux et fait sentir l’été à qui passe | le feu | 40 | asseoir, mains · herbes | « Sens. C’était un mercredi. » |
| nuit | cueille ce qui ne se cueille que la nuit | le tilleul | 30 | debout, pencher · herbes |  |
| nuit | tricote trois mailles et déclare que c’est assez | chez soi | 25 | asseoir · couverture |  |
| nuit | fait infuser quelque chose. Tout le monde bâille | le feu | 45 | asseoir · tasse | « Ce n’est pas la tisane. C’est vous. » |
| nuit (samedi soir) | s’endort au deuxième chant et applaudit au troisième | la place | 60 | asseoir, dormir |  |
| nuit (la ronde) | fait la ronde à son allure. La nuit a le temps | le banc → le tilleul → la place | 55 | debout · lanterne |  |
| nuit (ne dort pas) | ne dort pas et n’en fait pas une affaire | chez soi | 25 | asseoir · tasse |  |
| neuf | plante un brin de menthe au pied du mur neuf | le bâtiment neuf | 25 | pencher, debout · herbes | « Pour qu’il se sente chez lui. » |
| abîmé | ramasse les petits morceaux que les autres oublient | ce qui est abîmé | 45 | pencher, mains · panier | « Doucement. Il a eu peur, ce mur. » |
| trouvaille | renifle la trouvaille avant de la regarder | la place | 20 | mains, debout | « De la résine, et quelqu’un de pressé. » |
| renard | fait la sieste. Le renard aussi. Personne n’a commencé | le banc | 30 | asseoir, dormir |  |
| renard | retire une épine au renard, qui regarde ailleurs | le tilleul | 20 | pencher, mains · herbes | « Voilà. On n’en parlera à personne. » |
| retour | verse deux tasses et te tend la plus chaude | le banc | 25 | asseoir, parler · tasse | « La menthe a repoussé toute seule. Assieds-toi. » |
| salut | tapote le banc à côté d’elle | le banc | 15 | saluer, asseoir · tasse | « Bois. C’est chaud, c’est tout. » |
| arrivée | arrive par la route, à petits pas, et essaie le banc | la place → le banc | 35 | asseoir, parler · panier | « Je cherchais un banc au soleil. Le tien fera l’affaire. » |
| accueil | glisse une feuille dans la poche de qui arrive | la place | 15 | mains, parler · herbes | « C’est pour les pieds. » |

## Ilde

À la cloche : finit son rang, puis file tout droit. « Deux mailles. Deux ! » À l'abri : recoud un bouton sur quelqu’un qui attend. « Ne tremble pas, je pique droit. »

| Genre | Ce qu'on voit | Où | Min | Gestes | Réplique |
|---|---|---|---|---|---|
| travail | tisse, un pied qui bat, les lèvres qui comptent | la maison du fil | 75 | mains · fil |  |
| travail | défait un rang presque bon | la maison du fil | 40 | mains, debout · fil | « À un fil près. » |
| travail | rince la laine jusqu’à ce que l’eau soit claire | la maison du fil → le puits | 45 | mains, pencher · fil |  |
| travail | étend la laine par nuances. Deux gris se disputent | le vieux mur | 40 | saluer, mains · fil | « Celui-ci est plus gris. Regarde mieux. » |
| travail | coud un ourlet que personne ne verra | la place | 40 | asseoir, mains · couverture |  |
| travail | range ses bobines, puis les range mieux | la maison du fil | 35 | mains · fil |  |
| travail | mesure le banc pour un coussin. Deux fois | la place → le banc | 35 | pencher, mains · corde |  |
| travail | livre une couverture et vérifie comment on la plie | la maison du fil → la grande maison → la première maison | 40 | mains · couverture | « En quatre. Pas en boule. » |
| repas (matin) | déjeune loin du fil blanc | chez soi | 20 | asseoir · bol |  |
| repas (midi) | aligne son pain, son couteau, sa pomme. Mange | la place | 25 | asseoir, mains · miche |  |
| repas (midi) | mange près de la fenêtre, l’œil sur la trame | chez soi | 25 | asseoir · bol |  |
| repas (soir) | dîne et trouve une solution à la troisième bouchée | chez soi | 35 | asseoir · bol | « Le bleu. Évidemment. » |
| repas (table commune) | redresse les cuillères de toute la rangée | le feu | 50 | asseoir, mains · bol |  |
| pause | laisse ses mains à plat sur ses genoux | le banc | 20 | asseoir |  |
| pause | regarde les rides du lac et y voit un motif | la rive | 30 | asseoir | « Ne bouge plus. Trop tard. » |
| pause | boit son thé froid. Elle l’avait oublié | le tilleul | 20 | debout, asseoir · tasse |  |
| manie | retire un fil de l’épaule de quelqu’un | la place | 15 | mains, debout · fil | « Il me gênait depuis hier. » |
| manie | redresse un pot, recule, le redresse encore | le banc → le vieux mur | 20 | pencher, debout |  |
| manie | compte les mailles de la veille. Refait le compte | la place | 15 | debout | « Il en manque une. Ou j’ai cligné. » |
| manie | défait un nœud qui n’embêtait personne | le banc | 20 | asseoir, mains · corde |  |
| rencontre | reprend le tablier de Lison, sur Lison | le four à pain | 30 | mains, parler · couverture | « Ne respire pas. » « Je sors le pain ou je respire ? » |
| rencontre | teint la laine avec Perrine. La marmite est verte | le feu | 40 | mains, debout · marmite | « Vert comment ? » « Vert comme il voudra. » |
| rencontre | propose de raccourcir le manteau d’Isaure | le feu | 30 | mains, parler · manteau | « Juste les manches. » « Non. » |
| météo (pluie) | tisse au rythme de la pluie et s’arrête quand elle triche | la maison du fil | 35 | debout, mains · fil |  |
| météo (vent) | rattrape une couverture partie sans elle | le vieux mur | 30 | tirer, saluer · couverture | « Reviens. Tu n’es pas finie. » |
| météo (soleil) | sort trois bleus pour les voir au vrai soleil | la place | 30 | debout, mains · fil | « Dedans, ils étaient d’accord. » |
| météo (pluie, neige) | trie ses boutons par couleur, puis par caractère | chez soi | 50 | mains, asseoir | « Toi, tu ne vas avec personne. J’aime bien. » |
| saison (printemps) | trie la laine neuve, encore pleine de pré | le pré | 45 | pencher, mains · fil |  |
| saison (été, soleil, vent) | file dehors, à l’ombre, la porte grande ouverte | le banc | 40 | asseoir, mains · fil |  |
| saison (automne) | ramasse des feuilles pour copier leur rouge | le bois → la maison du fil | 45 | pencher, mains · panier | « Elles y arrivent du premier coup. C’est vexant. » |
| saison (hiver) | finit la dernière écharpe. Il en faudra une autre | le feu | 40 | asseoir, mains · fil |  |
| nuit | finit une chaussette et refuse de parler de l’autre | chez soi | 40 | asseoir, mains · fil |  |
| nuit | fait un dernier rang. Puis un vrai dernier | chez soi | 45 | mains, asseoir · fil | « Celui-là compte pour demain. » |
| nuit (soleil, vent) | cherche l’étoile qui n’est pas alignée | la place | 25 | debout |  |
| nuit | démêle un écheveau autour des mains de son voisin | le feu | 45 | asseoir, mains · fil | « Écarte. Pas comme ça. Comme avant. » |
| nuit | change deux bobines de place et dort mieux | chez soi | 30 | saluer, mains · fil |  |
| nuit (samedi soir) | danse juste, et reprend le pas des autres | la place | 60 | danser, debout | « Gauche. L’autre gauche. » |
| nuit (la ronde) | fait la ronde et redresse ce qui dépasse dans le noir | la place → le puits → le vieux mur | 50 | debout, mains · lanterne | « C’était de travers. Même la nuit. » |
| nuit (ne dort pas) | rallume pour un seul fil | chez soi | 25 | mains · fil | « Voilà. Maintenant, je peux dormir. » |
| neuf | prend les mesures des fenêtres pour les rideaux | le bâtiment neuf | 25 | mains, debout · couverture | « Elles sont toutes différentes. Merci, Tomaz. » |
| abîmé | tend une toile sur le trou, bien droite | ce qui est abîmé | 50 | mains, pencher · couverture | « Provisoire. Mais juste. » |
| trouvaille | inspecte la trouvaille et trouve une couture | la place | 20 | pencher, mains | « Point arrière. Quelqu’un de soigneux. » |
| renard | négocie avec le renard, assis sur la pelote | le banc | 20 | asseoir, parler · fil | « Lève-toi. L’autre patte aussi. » |
| renard | compare le gris du renard à ses quatre gris | le tilleul | 20 | mains, asseoir · fil | « Aucun. Il en faut un cinquième. » |
| retour | déplie une couverture à ta place habituelle | la place | 20 | mains, parler · couverture | « On reprend au même point. » |
| salut | remet ton col droit en passant | la place | 15 | parler, mains · fil | « Voilà. Maintenant, bonjour. » |
| arrivée | arrive par la route avec un métier démonté sur le dos | la place → chez soi | 35 | debout, parler · fil | « Il me faut de la lumière et une table droite. Tu as les deux. » |
| accueil | époussette une épaule qui n’est pas la sienne | la place | 15 | mains, debout | « Là. Bienvenue. » |

## Sacha

À la cloche : part du mauvais côté, s’arrête, et revient en courant. « Par là ! Non ! Par là ! » À l'abri : lance un jeu où le premier qui parle a perdu. « Perdu. »

| Genre | Ce qu'on voit | Où | Min | Gestes | Réplique |
|---|---|---|---|---|---|
| travail | pend des lanternes et recule pour les voir pencher | la place → le vieux mur → le banc | 50 | saluer, debout · lanterne | « De travers. Parfait. » |
| travail | nettoie les verres et se fait des taches au nez | la place | 35 | mains, pencher · lanterne |  |
| travail | trace un terrain. Les règles viendront après | le pré | 45 | pencher, manche · corde | « Là, c’est dehors. Là, c’est très dehors. » |
| travail | choisit douze galets et en garde un pour soi | la rive → la place | 40 | pencher, debout · galet |  |
| travail | va prévenir tout le monde du jeu de ce soir | la première maison → la place → le chemin | 30 | parler | « Ce soir ! Non, je ne sais pas encore quoi. » |
| travail | attache une balançoire et la vérifie sept fois | le tilleul | 35 | tirer, saluer · corde | « Encore une vérification. » |
| travail | porte du bois en équilibre sur la tête | la place → le bois → la place | 45 | pencher · buche |  |
| repas (matin) | déjeune en marchant sur le bord du muret | la place | 15 | debout · miche |  |
| repas (midi) | parie son dessert et le perd | le feu | 25 | asseoir, parler · bol | « Double ou rien. Rien, donc. » |
| repas (midi) | mange en haut du vieux mur, les pieds dans le vide | le vieux mur | 25 | asseoir · miche |  |
| repas (soir) | dîne en trois bouchées et se relève | le feu | 25 | asseoir, debout · bol |  |
| repas (table commune) | fait passer les bols dans le mauvais sens | le feu | 50 | asseoir, parler · bol | « À trois, tout le monde échange ! » |
| pause | s’étale dans l’herbe et tient presque une minute | le pré | 20 | dormir |  |
| pause | lance des galets et donne un nom à chaque rond | la rive | 25 | asseoir, saluer · galet |  |
| pause | se balance, la tête en arrière | le tilleul | 25 | asseoir · corde |  |
| manie | traverse la place sans toucher les joints | la place → le banc → le vieux mur | 15 | courir | « Les traits, c’est de la lave. » |
| manie | défie le premier qui passe à n’importe quoi | la place | 15 | parler, saluer · galet | « Le premier qui cligne. » |
| manie | redresse une lanterne, regrette, la penche de nouveau | le vieux mur | 15 | saluer, debout · lanterne |  |
| manie | crie un mot au lac et répond à sa réponse | la rive | 15 | saluer, debout | « Il dit que non ! » |
| manie | rate une roue et salue le public. Il n’y en a pas | le pré | 15 | danser, pencher |  |
| rencontre | défie Gil aux ricochets. Gil gagne sans se lever | la rive | 30 | saluer, parler · galet | « Sept ! Tu as vu ? Sept ! » « Le mien n’est pas encore retombé. » |
| rencontre | fait la course avec un seau plein. Joren marche | la place | 25 | porter, courir · seau | « J’ai gagné ! » « Il en reste, dans le tien ? » |
| rencontre | laisse la barrière ouverte et demande pardon à Isaure | le feu | 25 | parler, asseoir | « J’allais la fermer. » « Tu y allais de loin. » |
| météo (pluie) | saute dans chaque flaque et donne des notes | la place | 30 | courir, pencher | « Neuf sur dix. Trop de feuilles. » |
| météo (vent) | fait voler un vieux drap. Le drap commande | le pré | 40 | courir, tirer · corde | « Je le promène. Ou l’inverse. » |
| météo (neige) | commence une bataille de neige et la perd contre un mur | la place | 35 | pencher, saluer |  |
| météo (brume) | joue à cache-cache dans la brume. Personne n’est au courant | la place | 30 | debout, courir | « Personne ne me trouve. J’ai un don. » |
| météo (pluie, neige) | bâtit une cabane avec une couverture et deux chaises | chez soi | 50 | mains, asseoir · couverture | « Mot de passe ? Moi aussi, je l’ai oublié. » |
| météo (pluie) | organise une course entre deux gouttes sur la vitre | chez soi | 40 | debout, parler | « La mienne ! Non. C’était l’autre, la mienne. » |
| saison (printemps) | accroche des rubans aux branches les plus hautes | la place | 40 | saluer, tirer · corde |  |
| saison (été) | ouvre une lanterne vide et attend les lucioles | le bois | 35 | debout, pencher · lanterne |  |
| saison (automne) | fait un grand tas de feuilles, puis saute dedans | le tilleul | 35 | manche, courir · balai | « On recommence. C’est pour ranger. » |
| saison (hiver) | ouvre une glissade et la teste onze fois | le chemin | 35 | courir, pencher | « Encore une. C’est technique. » |
| nuit | jongle avec trois chaussettes. Deux tiennent | chez soi | 45 | debout, mains |  |
| nuit | allume les lanternes en courant de l’une à l’autre | la place → le vieux mur → le chemin | 40 | saluer · lanterne |  |
| nuit | fait des ombres de bêtes sur le mur. Une est ratée | le feu | 30 | mains, asseoir | « C’est un cheval. Un cheval assis. » |
| nuit | regarde la nuit du haut du mur, enfin immobile | le vieux mur | 30 | asseoir |  |
| nuit | fait deviner un animal. C’est toujours le renard | le feu | 45 | parler, saluer | « Il est gris, il triche… Oui, bon. » |
| nuit | se balance dans le noir, une lanterne aux pieds | le tilleul | 30 | asseoir · lanterne |  |
| nuit | baisse les lanternes et dit bonne nuit à chacune | la place | 25 | saluer · lanterne | « Bonne nuit, Penchée. Bonne nuit, Très-Penchée. » |
| nuit (samedi soir) | lance la ronde et change les pas au milieu | la place | 60 | danser, saluer · lanterne | « Et maintenant, à l’envers ! » |
| nuit (la ronde) | fait la ronde et joue avec son ombre | la place → le vieux mur → le chemin | 50 | debout, saluer · lanterne | « Elle me suit mal. » |
| nuit (ne dort pas) | invente un jeu pour une seule personne et le perd | chez soi | 25 | mains, asseoir · galet |  |
| neuf | pend la première lanterne du bâtiment | le bâtiment neuf | 25 | saluer, courir · lanterne | « De travers. C’est inauguré. » |
| abîmé | porte des planches en courant, puis cherche où elles vont | ce qui est abîmé | 45 | porter, courir · planche | « Et celle-là ? Et celle-là ? » |
| trouvaille | invente six usages à la trouvaille, dont un bon | la place | 20 | mains, parler | « Un chapeau ! Ou une cloche. Un chapeau-cloche. » |
| renard | joue à chat avec le renard et perd chaque manche | le pré | 25 | courir, pencher | « Il triche. Il a quatre pattes. » |
| renard | lance un galet au renard, qui regarde le galet tomber | la rive | 20 | saluer, debout · galet |  |
| retour | court vers toi, une lanterne dans chaque main | la place | 20 | courir, saluer · lanterne | « Te voilà ! Tiens-moi ça. Non, l’autre. » |
| salut | te fait une haie d’honneur à une seule personne | la place | 15 | saluer, courir | « On applaudit ! Bon, moi, j’applaudis. » |
| arrivée | arrive par la route en marchant sur le bord du fossé | la place → le tilleul | 35 | saluer, parler · lanterne | « Une place, un lac, des voisins. Il ne manque qu’un jeu. » |
| accueil | annonce l’entrée avec roulement de tambour sur un banc | la place | 15 | frapper, saluer | « Et voici… Attends. C’est quoi, ton nom ? » |

## Joren

À la cloche : fuit avec ses deux seaux pleins. Pas une goutte. « Je les pose où ? » À l'abri : s’assoit sur un seau retourné et donne l’autre à boire. « Il paraît qu’il y a une attaque. »

| Genre | Ce qu'on voit | Où | Min | Gestes | Réplique |
|---|---|---|---|---|---|
| travail | remonte l’eau, main sur main, sans se presser | le puits | 40 | tirer, pencher · seau |  |
| travail | porte l’eau du pain, un seau dans chaque main | le puits → le four à pain | 45 | tirer, pencher · seau | « Un seau de chaque côté. On marche droit. » |
| travail | fait le tour des seaux vides et n’en oublie aucun | le puits → le feu → la grande maison | 50 | tirer, pencher · seau |  |
| travail | arrose le bout du rang que Marthe a oublié exprès | le puits → le jardin | 45 | tirer, pencher · seau |  |
| travail | vérifie la corde du puits, nœud après nœud | le puits | 35 | mains, asseoir · corde |  |
| travail | resserre le cercle d’un seau à petits coups | la place | 40 | asseoir, frapper · seau |  |
| travail | va chercher l’eau du bois, pour comparer | le bois → le feu | 50 | pencher · seau | « Elle est bonne. L’autre aussi. » |
| travail | attend les voyageurs avec à boire et des questions | le chemin → le banc | 40 | pencher, parler · seau | « Il paraît que le pont est réparé. » |
| repas (matin) | déjeune et souffle sur un bol déjà froid | chez soi | 20 | asseoir · bol |  |
| repas (midi) | mange sur un seau retourné. Il en propose un | la place | 25 | asseoir · miche | « Assieds-toi. Celui-là ne fuit pas. » |
| repas (midi) | déjeune sur la margelle, les pieds au frais | le puits | 25 | asseoir · miche |  |
| repas (soir) | dîne et raconte une nouvelle que tous connaissent | chez soi | 35 | asseoir · bol | « Au fait. Le four est rallumé. » |
| repas (table commune) | remplit les verres avant qu’ils soient vides | le feu | 50 | asseoir, parler · bol |  |
| pause | pose ses seaux, puis ses mains, puis plus rien | le banc | 25 | asseoir |  |
| pause | regarde son reflet et hoche la tête. Le reflet aussi | la rive | 25 | debout, pencher |  |
| pause | dort le bonnet sur les yeux, un doigt dans l’anse | le tilleul | 30 | dormir |  |
| manie | complète un seau qui était presque plein | la place | 15 | pencher, debout · seau | « Presque, ce n’est pas plein. » |
| manie | annonce une nouvelle de la semaine dernière | le banc → la place | 20 | parler | « Tu ne sais pas ? Le toit est fini. » |
| manie | marche sur une ligne qu’il est seul à voir | la place → le vieux mur → la place | 20 | debout · seau |  |
| manie | retourne sur ses pas pour une goutte tombée | le banc | 15 | pencher, debout · seau | « Une. Je vieillis. » |
| rencontre | échange des nouvelles avec Odile. Les siennes sont plus vieilles | le chemin | 30 | parler, debout · seau | « Il paraît que tu pars au loin. » « J’en reviens, Joren. » |
| rencontre | verse l’eau du pain jusqu’à ce que Lison dise stop | le four à pain | 25 | pencher, parler · seau | « Tu dis stop. » « Stop. Stop ! Bon, on fera deux pains. » |
| rencontre | arrose avec Marthe, chacun son rang | le jardin | 35 | porter, pencher · seau | « Il va pleuvoir. » « Alors pourquoi tu arroses ? » « On m’a dit d’arroser. » |
| météo (pluie) | aligne ses seaux sous la pluie, un peu vexé | la place | 30 | pencher, debout · seau | « Elle fait ça toute seule, maintenant. » |
| météo (neige) | porte de l’eau chaude à qui a froid aux mains | le feu → le banc | 30 | pencher · seau |  |
| météo (soleil) | passe donner à boire, sans demander qui a soif | le puits → la place → le chemin | 35 | pencher, parler · seau |  |
| météo (pluie, neige) | change le seau sous la fuite avant qu’il soit plein | chez soi | 50 | pencher, debout · seau | « Celle du toit a un goût de tuile. » |
| saison (printemps) | plante un bâton pour suivre la montée du lac | la rive | 30 | pencher, debout · baton | « Deux doigts. Un gros doigt. » |
| saison (été) | met le beurre au frais dans un seau et le surveille | le feu | 30 | pencher, asseoir · seau |  |
| saison (automne) | retire les feuilles de ses seaux, puis garde la plus belle | la place | 30 | pencher, mains · seau |  |
| saison (hiver) | démoule un seau de glace et le contemple | la place | 30 | frapper, pencher · seau | « C’est un seau, mais dehors. » |
| nuit | fait briller un seau et se recoiffe dedans | chez soi | 40 | mains, asseoir · seau |  |
| nuit | laisse un seau plein près du feu pour la nuit | la place → le feu | 25 | pencher · seau |  |
| nuit (soleil, vent) | regarde la lune dans son seau | la place | 25 | debout, pencher · seau | « Je l’ai. Personne ne bouge. » |
| nuit | s’assoit près du feu, un seau entre les pieds, au cas où | le feu | 45 | asseoir · seau | « On ne sait jamais. C’est du feu. » |
| nuit (samedi soir) | danse sans bouger les épaules. Rien ne déborde | la place | 60 | debout, danser · bol |  |
| nuit (la ronde) | fait la ronde avec un seau, au cas où | le puits → la place → le chemin | 50 | debout · seau |  |
| nuit (ne dort pas) | se lève vérifier ses seaux. Pleins | chez soi | 20 | debout, pencher · seau |  |
| neuf | apporte le premier seau et annonce que c’est ouvert | le bâtiment neuf | 25 | pencher, parler · seau | « Il paraît que c’est neuf. » |
| abîmé | porte l’eau du mortier, puis les pierres, puis tout | ce qui est abîmé | 50 | porter, pencher · seau | « Hm. Ça ira. » |
| trouvaille | vérifie si la trouvaille tient l’eau | la place | 20 | pencher, debout · seau | « Elle fuit. Dommage, c’est joli. » |
| renard | tend un seau au renard, qui choisit l’autre | le banc | 20 | pencher, debout · seau |  |
| renard | raconte sa journée au renard. Enfin quelqu’un d’étonné | la place | 20 | asseoir, parler | « Et là, il n’y avait plus d’eau. Si. » |
| retour | te tend la première gorgée d’un seau tout neuf | la place | 20 | pencher, debout · seau | « Il paraît que te voilà. » |
| salut | te tend à boire et hoche la tête, deux fois | la place | 15 | debout · seau | « Deux fois. Je ne le fais pas souvent. » |
| arrivée | arrive par la route, un seau à chaque bras, sans rien renverser | la place → le puits | 35 | pencher, parler · seau | « Un puits qui marche, ça se sait de loin. J’ai apporté mes seaux. » |
| accueil | apporte à boire avec un peu de retard | la place | 15 | pencher, parler · seau | « Il paraît que quelqu’un arrive. » |

## Marthe

À la cloche : part avec ses semis dans les bras, et rien d’autre. « Les tomates d’abord ! » À l'abri : aligne ses pots par taille le long du mur. « Personne ne s’assoit là. C’est le persil. »

| Genre | Ce qu'on voit | Où | Min | Gestes | Réplique |
|---|---|---|---|---|---|
| travail | retourne un carré, vers par vers | le jardin | 60 | manche, pencher · beche |  |
| travail | sème, recouvre, et tapote comme une épaule | le jardin | 45 | pencher · graines | « Dormez. On vous appellera. » |
| travail | arrache une mauvaise herbe et lui fait la leçon | le jardin | 45 | pencher · panier | « Toi, tu sais très bien pourquoi. » |
| travail | taille ses piquets et les enfonce d’un coup | le bois → le jardin | 50 | pencher, frapper · marteau |  |
| travail | apporte les légumes du jour, terre comprise | le jardin → le feu | 40 | pencher · panier |  |
| travail | ramasse les épluchures de tout le monde | la place → le jardin | 35 | pencher, manche · panier | « Vous jetez de l’or, ici. » |
| travail | taille la haie du chemin et rend les nids à leur place | le chemin | 40 | frapper, pencher |  |
| travail | plante trois soucis au pied du banc | le banc | 35 | pencher, mains · graines |  |
| repas (matin) | déjeune sur la barrière, avant le soleil | chez soi | 20 | debout, asseoir · bol | « Il est en retard, aujourd’hui. » |
| repas (midi) | déjeune d’une carotte essuyée sur son genou | le jardin | 25 | asseoir |  |
| repas (midi, soleil, vent) | mange à l’ombre et garde les miettes pour quelqu’un | le tilleul | 30 | asseoir · miche |  |
| repas (soir) | dîne tôt et raconte la journée du persil | chez soi | 35 | asseoir · bol |  |
| repas (table commune) | demande qui a mis du sucre dans ses carottes | le feu | 50 | asseoir, parler · bol | « C’est la terre. Pas la cuisinière. » |
| pause | regarde pousser. Elle dit que ça se voit | le tilleul | 25 | asseoir | « Là. Tu l’as vue ? Là. » |
| pause | vide son chapeau de tout ce qui est tombé dedans | le banc | 25 | asseoir, mains |  |
| pause | dort dans l’herbe, debout depuis bien avant tout le monde | le pré | 30 | dormir |  |
| manie | tend la main au rouge-gorge. Il préfère le chapeau | le banc | 15 | debout, parler | « C’est lui qui m’a embauchée. » |
| manie | mesure l’espace entre deux pots avec sa botte | la place → le tilleul | 20 | debout, pencher |  |
| manie | sème une graine trouvée au fond de sa poche | le chemin | 15 | pencher, debout · graines | « On verra bien ce que c’était. » |
| manie | surveille où les gens mettent les pieds | la place | 15 | parler, debout | « Un pas à gauche. Merci. C’était un radis. » |
| rencontre | plante des piquets avec Tomaz. Lui les veut droits | le jardin | 35 | frapper, parler · marteau | « Les haricots s’en fichent. » « Pas moi. » |
| rencontre | échange des vers contre de la vase | la rive | 35 | manche, parler · seau | « Les vers sont pour toi. Pas tous. » « Ceux-là chantent mieux. » |
| rencontre | habille l’épouvantail avec Sacha. Il a l’air ravi | le jardin | 35 | mains, debout · couverture | « Il doit faire peur. » « Il fait peur aux gens tristes. » |
| météo (pluie) | reste sous la pluie, le visage levé, avec ses choux | le jardin | 35 | debout | « Rentrez, vous. Nous, on boit. » |
| météo (neige) | couvre les rangs de paille et borde les coins | le jardin | 35 | pencher, porter · couverture |  |
| météo (vent) | attache tout ce qui dépasse, elle comprise | le jardin | 30 | tirer, pencher · corde |  |
| météo (soleil) | déplace son ombre pour ne pas gêner les salades | le jardin | 30 | debout, mains | « Pardon. Je passe. » |
| météo (pluie, neige) | sème trois graines dans une tasse fendue | chez soi | 50 | pencher, mains · graines | « Ici, vous êtes au sec. Pas un mot au jardin. » |
| météo (pluie, neige) | écoute dehors et compte en arrosoirs | chez soi | 40 | asseoir, debout | « Quatre arrosoirs. Cinq. » |
| saison (printemps) | ouvre la terre et attend qu’elle réponde | le jardin | 45 | pencher, debout · graines | « Elle est tiède. On peut y aller. » |
| saison (été) | goûte une tomate, puis une autre, pour être sûre | le jardin | 45 | pencher, mains · panier |  |
| saison (automne) | roule une courge plus large que le chemin | le jardin → la place | 45 | pencher, tirer | « Elle n’a pas été raisonnable. » |
| saison (hiver) | trie ses graines et rêve à voix haute | le feu | 40 | asseoir, mains · graines | « Celles-ci, personne ne sait. Ce sera là. » |
| nuit | déménage les limaces à la lanterne | le jardin | 25 | pencher, debout · lanterne | « Dehors. Non, l’autre dehors. » |
| nuit | attend le soleil avec sa tasse, comme un rendez-vous | le jardin | 25 | asseoir · tasse |  |
| nuit | écosse des haricots au feu et en lance un à Sacha | le feu | 35 | asseoir, mains · graines | « Il était mûr. » |
| nuit (samedi soir) | danse en sabots et se couche la première | la place | 60 | danser, parler | « Encore une. Les radis dorment, eux. » |
| nuit (la ronde) | fait la ronde et passe trois fois par le jardin | le jardin → la place → le vieux mur | 50 | debout, pencher · lanterne |  |
| nuit (ne dort pas) | se lève une heure trop tôt, et le sait | chez soi | 20 | asseoir · tasse | « Autant attendre. » |
| neuf | gratte la terre autour et décide où ira le rosier | le bâtiment neuf | 25 | pencher, debout · graines | « Le mur est bien. Il manque du vert. » |
| abîmé | déblaie à la bêche et sauve une touffe d’herbe | ce qui est abîmé | 55 | manche, porter · beche | « Ça repousse. Tout repousse. » |
| trouvaille | cherche s’il y a une graine dedans | la place | 20 | pencher, mains | « Il y en a une. Il y en a toujours une. » |
| renard | rebouche le trou du renard, qui en creuse un autre | le jardin | 25 | debout, manche · beche | « À ce rythme, je sème dedans. » |
| renard | nomme le renard gardien des fraises. Il en mange une | le tilleul | 20 | asseoir, parler · panier |  |
| retour | sort de sa poche un sachet avec ton nom | le banc | 25 | parler, pencher · graines | « Je les ai gardées. On sème quand tu veux. » |
| salut | regarde tes chevilles pleines de terre, en connaisseuse | la place | 15 | debout, parler | « Belle boue. Elle vient d’où ? » |
| arrivée | arrive par la route et ramasse un peu de terre pour voir | la place → le jardin | 35 | pencher, parler · graines | « La terre est bonne, ici. Personne ne lui avait rien demandé. » |
| accueil | regarde surtout où se posent les pieds | la place | 15 | debout, parler | « Bienvenue. Pas là. C’est semé. » |

## Gil

À la cloche : écoute d’abord d’où ça vient, puis part à l’opposé. « Ça vient de là. On va par ici. » À l'abri : colle l’oreille à la porte et raconte. « Il cherche. Il hésite. Il s’assoit. »

| Genre | Ce qu'on voit | Où | Min | Gestes | Réplique |
|---|---|---|---|---|---|
| travail | pêche sans regarder la ligne | le ponton | 60 | asseoir · filet |  |
| travail | répare un filet et y laisse un trou pour les petits | le ponton | 45 | asseoir, mains · filet | « Il faut une porte. Pour les jeunes. » |
| travail | sort la barque, rame trois fois, et laisse filer | la rive | 60 | tirer, manche · rame |  |
| travail | calfate la coque à petits coups sourds | la rive | 45 | frapper, pencher · marteau |  |
| travail | apporte deux poissons et parle de celui de trois livres | le ponton → le feu | 40 | pencher · poisson | « Il est resté. Il avait à faire. » |
| travail | coupe des roseaux et en garde un pour siffler | la rive | 40 | frapper, pencher |  |
| travail | ponce une rame, le chapeau sur le nez | la place | 40 | asseoir, mains · rame |  |
| travail | refait le nœud de la barque, en mieux | le ponton | 30 | tirer, mains · corde |  |
| repas (matin) | déjeune au bout du ponton, les pieds pendants | le ponton | 20 | asseoir · tasse |  |
| repas (midi) | mange dans la barque amarrée | la rive | 35 | asseoir · miche | « C’est la meilleure table. Elle bouge un peu. » |
| repas (midi) | grille son poisson et surveille celui des autres | le feu | 30 | pencher, asseoir · poisson |  |
| repas (soir) | dîne dehors, la lampe éteinte pour mieux entendre | le ponton | 35 | asseoir · bol |  |
| repas (table commune) | mange en silence, puis dit une seule phrase | le feu | 50 | asseoir · bol | « Le vent tourne. » |
| pause | dort dans l’herbe, le chapeau de paille sur la figure | la rive | 35 | dormir |  |
| pause | écoute le village de loin, comme on écoute un lac | le vieux mur | 25 | asseoir | « Sacha court. Tomaz tape. Tout va bien. » |
| pause | taille un bouchon en forme de poisson | le banc | 25 | asseoir, mains |  |
| manie | écoute un seau d’eau, l’oreille au bord | la place | 15 | pencher, debout · seau | « Il vient du puits. Il est content. » |
| manie | écoute l’eau et annonce le temps. Il a souvent raison | la rive → la place | 20 | debout | « Beau jusqu’à la soupe. » |
| manie | relâche un poisson et attend qu’il soit loin | la rive | 15 | pencher, saluer · poisson | « À demain. » |
| manie | marche sur la pointe des pieds près de qui dort | le vieux mur → le banc | 20 | debout |  |
| rencontre | tire la barque au sec avec Tomaz | la rive | 40 | tirer, debout · planche | « Elle chante quand elle a mal. » « Je vois la fente. » |
| rencontre | regarde le lac avec Perrine sans rien ajouter | la rive | 40 | asseoir | « Tu as entendu ? » « Non. C’était bien. » |
| rencontre | propose un poisson pour la soupe. Isaure négocie | le feu | 30 | parler, pencher · poisson | « Il est petit, mais sincère. » « Il a des arêtes, ton sincère. » |
| météo (pluie) | pêche sous la pluie, parce que là, ils parlent | le ponton | 40 | asseoir | « Écoute-les. Tous en même temps. » |
| météo (vent) | double les amarres et rassure la coque de la main | la rive | 30 | tirer, debout · corde | « Là. C’est du bruit, c’est tout. » |
| météo (brume) | siffle dans son roseau pour les barques perdues | la rive | 30 | debout, asseoir | « Aucune réponse. Donc aucune perdue. » |
| météo (pluie, neige) | fait un nœud, le défait, et le refait mieux | chez soi | 50 | asseoir, mains · filet |  |
| météo (pluie, neige) | écoute le toit et dit de quelle rive vient le temps | chez soi | 40 | asseoir | « Rive nord. Il a pris son temps. » |
| saison (printemps) | ne pêche pas. Il attend que les petits passent | la rive | 35 | asseoir |  |
| saison (été) | entre dans le lac jusqu’aux genoux et réfléchit au reste | la rive | 30 | debout, asseoir | « Demain, le ventre. » |
| saison (automne) | couvre la barque et lui raconte l’hiver | la rive | 45 | tirer, pencher · couverture |  |
| saison (hiver) | perce un trou dans la glace et s’assoit à côté | la rive | 40 | frapper, asseoir · filet | « J’ouvre. Ils viendront s’ils veulent. » |
| nuit (soleil, vent) | pêche à la nuit, une étoile au bout de la ligne | le ponton | 35 | asseoir |  |
| nuit | se lève parce que le lac a changé de voix | le ponton | 30 | debout, asseoir | « Un brochet qui se retourne. Bon. » |
| nuit | écoute le feu. Il dit que c’est un petit lac sec | le feu | 40 | asseoir | « Il clapote un peu, à gauche. » |
| nuit (samedi soir) | reste au bord, puis danse la dernière, très bien | la place | 60 | asseoir, danser |  |
| nuit (la ronde) | fait la ronde sans lanterne, à l’oreille | la rive → la place → le vieux mur | 50 | debout |  |
| nuit (ne dort pas) | ouvre la fenêtre pour laisser entrer le bruit du lac | chez soi | 25 | debout, asseoir |  |
| neuf | écoute le bâtiment neuf, porte fermée puis ouverte | le bâtiment neuf | 25 | debout | « Il craque en do. C’est bien, en do. » |
| abîmé | hisse les poutres avec ses cordes de barque | ce qui est abîmé | 50 | tirer, porter · corde | « Doucement. Comme une barque. Là. » |
| trouvaille | secoue la trouvaille près de son oreille | la place | 20 | mains, debout | « Il y a du sable. Ou un secret. » |
| renard | compte ses poissons devant le renard. Le compte baisse | la rive | 25 | asseoir, parler · poisson | « Trois. Deux. Je te vois. » |
| renard | attend que le renard monte dans la barque. Il réfléchit | la rive | 25 | manche, asseoir · rame |  |
| retour | retourne la barque et te montre la rame, dessous | la rive | 25 | tirer, parler · rame | « Elle est amarrée. Le lac n’a pas bougé. » |
| salut | soulève son chapeau et se pousse d’un cran | la place | 15 | saluer, asseoir | « J’ai reconnu ton pas. Il sonne bien. » |
| arrivée | arrive par la route, une rame sur l’épaule, et cherche l’eau | la place → la rive | 35 | debout, parler · rame | « Un lac sans barque, ça ne va pas. J’ai apporté la mienne. » |
| accueil | soulève son chapeau et n’ajoute rien | la place | 15 | saluer, debout |  |

## Lison

À la cloche : sauve la fournée, et part avec six pains. « On ne les laisse pas seuls ! » À l'abri : coupe du pain chaud pour tout l’abri. « Quitte à attendre, on mange. »

| Genre | Ce qu'on voit | Où | Min | Gestes | Réplique |
|---|---|---|---|---|---|
| travail | pétrit en chantant. La pâte suit | le four à pain | 55 | mains · pate |  |
| travail | enfourne à la pelle et compte à voix basse | le four à pain | 45 | manche, debout · miche |  |
| travail | sort le pain et tape dessous pour l’écouter | le four à pain | 35 | manche, mains · miche | « Il répond. Il est cuit. » |
| travail | livre le pain et reste discuter à chaque porte | le four à pain → la place → le chemin | 45 | pencher, parler · miche | « Prends le bout. C’est le meilleur, le bout. » |
| travail | rapporte des fagots et parle au four en arrivant | le bois → le four à pain | 50 | pencher, frapper · buche | « Je suis là, je suis là. » |
| travail | traîne un sac de farine. On suit la trace | la place → le four à pain | 35 | pencher, tirer |  |
| travail | tourne la confiture et défend la cuillère | le feu | 45 | mains, pencher · marmite |  |
| travail | balaie la farine d’un côté, puis de l’autre | le four à pain | 30 | manche · balai |  |
| repas (matin) | déjeune du pain raté. Il est très bon | le four à pain | 20 | debout, asseoir · miche | « Raté, raté… Il est penché, c’est tout. » |
| repas (midi) | apporte des tartines pour deux et trouve le deuxième | la place | 30 | asseoir, parler · miche |  |
| repas (midi) | mange contre le mur chaud du four | le four à pain | 30 | asseoir · bol |  |
| repas (soir) | dîne de soupe et de pain, surtout de pain | chez soi | 35 | asseoir · bol |  |
| repas (table commune) | fait passer la miche et regarde les visages | le feu | 50 | mains, asseoir · miche | « Alors ? Noix ou seigle ? Alors ? » |
| pause | enlève ses sabots et rit toute seule d’hier | le banc | 25 | asseoir |  |
| pause | dort en plein jour, de la farine sur le nez | le tilleul | 40 | dormir |  |
| pause | partage une croûte avec le lac | la rive | 25 | saluer, asseoir · miche |  |
| manie | tape dans un dos et y laisse une main blanche | la place | 15 | saluer, parler | « Oh. Ça part au lavage. Presque. » |
| manie | fait goûter un morceau, les yeux fermés | la place → le banc | 20 | parler, mains · miche | « Ferme les yeux. Pas toi, Sacha. » |
| manie | tape sur une miche et la compare au mur | le vieux mur | 15 | frapper, debout · miche |  |
| manie | suit une odeur jusqu’à ce qu’elle dise son nom | la place → le tilleul | 15 | debout | « Pomme. Un peu brûlée. C’est Odile. » |
| rencontre | fait deviner un pain à Sacha, qui triche mal | le four à pain | 25 | parler, mains · miche | « Tu regardes. » « Avec le nez seulement. » |
| rencontre | donne à Odile du pain pour la route, et pour l’âne | le chemin | 25 | parler, mains · miche | « Celui-là est pour l’âne. » « Il va croire que c’est moi. » |
| rencontre | montre à Tomaz une fissure du four. Il la caresse | le four à pain | 35 | debout, parler | « C’est grave ? » « C’est de naissance. » |
| météo (pluie) | invite tout ce qui est mouillé à côté du four | le four à pain | 30 | debout, asseoir · miche | « Entrez, entrez. Pas toi, la flaque. » |
| météo (neige) | fait des brioches et en pose une sur la neige pour rire | le four à pain | 35 | mains, saluer · pate |  |
| météo (vent) | ouvre un sac dans le vent. Le village est blanc | la place | 25 | tirer, debout | « Voilà. C’est fait. Bonjour, tout le monde. » |
| météo (pluie, neige) | soulève le torchon, salue le levain, le recouvre | chez soi | 50 | pencher, asseoir · pate | « Il dort. Chut. » |
| météo (pluie, neige) | écrit une recette et oublie le sel exprès | chez soi | 40 | asseoir, mains · cahier |  |
| saison (printemps) | fait des beignets de fleurs et se brûle les doigts | le feu | 35 | mains, pencher · marmite |  |
| saison (été) | vient au frais, un torchon mouillé sur la nuque | le banc | 30 | asseoir |  |
| saison (automne) | casse des noix. Une pour le pain, une pour elle | le tilleul | 35 | asseoir, frapper · panier | « Le compte y est. À peu près. » |
| saison (hiver) | cache une fève et oublie où | le feu | 40 | mains, asseoir · pate | « Mâchez doucement. Vraiment. » |
| nuit | borde sa pâte sous un linge pour la nuit | le four à pain | 20 | pencher, mains · pate | « Bonne nuit. Gonfle. » |
| nuit | rallume le four. On le voit de tout le village | le four à pain | 25 | pencher, debout · buche |  |
| nuit | fait griller du pain au bout d’un bâton | le feu | 35 | asseoir, parler · miche | « Il est noir d’un seul côté. L’autre est parfait. » |
| nuit (samedi soir) | danse avec chacun et laisse des mains blanches partout | la place | 60 | danser, parler · miche | « Encore toi ! Tant mieux ! » |
| nuit (la ronde) | fait la ronde, un croûton dans chaque poche | la place → le four à pain → le vieux mur | 45 | debout · miche |  |
| nuit (ne dort pas) | descend voir si la pâte a bougé. Elle a bougé | chez soi | 20 | debout, pencher · pate |  |
| neuf | apporte un pain au bâtiment, comme à un voisin | le bâtiment neuf | 25 | parler, mains · miche | « Ça porte bonheur. Et puis ça se mange. » |
| abîmé | porte des pierres d’une main et des tartines de l’autre | ce qui est abîmé | 45 | porter, parler · miche | « On répare mieux la bouche pleine. » |
| trouvaille | demande si ça va au four | la place | 20 | parler, debout | « Non ? Dommage. La forme est belle. » |
| renard | donne au renard une croûte, puis une deuxième | le four à pain | 20 | asseoir, parler · miche | « La dernière. J’ai dit la dernière hier aussi. » |
| renard | brosse la farine sur le renard. Il devient plus gris | la place | 20 | manche, parler · balai | « Tu étais là-dessous, toi. » |
| retour | arrive avec une miche chaude serrée contre elle | la place | 20 | courir, parler · miche | « Elle est pour toi. Attention, elle brûle. » |
| salut | te fait signe avec une baguette et te la donne | la place | 15 | saluer, mains · miche | « Tu tombes bien ! Il sort du four. » |
| arrivée | arrive par la route, déjà un peu blanche de farine | la place → le four à pain | 35 | parler, debout · panier | « Un four froid, ça me rend triste. Donne-moi du bois. » |
| accueil | coupe du pain pour tout le monde avant les présentations | la place | 15 | mains, parler · miche | « On parle mieux la bouche pleine. » |

## Anselme

À la cloche : part, revient chercher le cahier, puis repart. « Le cahier ! Le reste, on s’en souviendra. » À l'abri : note l’heure, le bruit, et qui a eu peur. « Personne ? J’écris « personne ». »

| Genre | Ce qu'on voit | Où | Min | Gestes | Réplique |
|---|---|---|---|---|---|
| travail | écrit la journée dans le cahier, au bon ordre | le banc | 50 | asseoir, mains · cahier | « « Vent d’ouest. Sacha, aussi. » » |
| travail | recolle une page en quatre morceaux. Il en a cinq | chez soi | 50 | asseoir, mains · cahier |  |
| travail | relève un nom gravé sur le vieux mur | le vieux mur | 45 | pencher, mains · cahier | « Il manque une lettre. La plus utile. » |
| travail | demande à chacun ce qu’il a vu, et note tout | la place → le feu → le tilleul | 50 | parler, mains · cahier | « Bleu comment, le bleu ? » |
| travail | fait son encre avec de la suie. La soupe a eu peur | le feu | 35 | mains, pencher · marmite |  |
| travail | dessine le chemin tel qu’il est, pas tel qu’il était | le chemin → la place | 45 | debout, mains · cahier |  |
| travail | relit l’année dernière et corrige une virgule | le tilleul | 40 | asseoir · cahier |  |
| repas (matin) | déjeune en lisant, le pain dans l’encrier | chez soi | 30 | asseoir · tasse |  |
| repas (midi) | mange sur le banc du tailleur de pierre, et le salue | le banc | 35 | asseoir · miche |  |
| repas (midi) | raconte un repas d’il y a trente ans, plat par plat | le feu | 35 | asseoir, parler · bol | « Et là, le fromage. » |
| repas (soir) | dîne avec un dictionnaire ouvert à la lettre S | chez soi | 40 | asseoir · bol |  |
| repas (table commune) | note qui était assis à côté de qui | le feu | 50 | asseoir, mains · cahier | « Plus lentement, le rire. J’écris. » |
| pause (soleil, vent) | ferme les yeux au soleil et dit qu’il réfléchit | le vieux mur | 30 | asseoir |  |
| pause | dort sous le tilleul, le cahier ouvert sur le ventre | le tilleul | 40 | dormir · cahier |  |
| pause | fait son petit tour, les mains dans le dos | la place → le banc | 25 | debout · baton |  |
| manie | cherche ses lunettes partout, sauf sur son front | le banc → la place | 20 | debout, pencher · lunettes | « Elles étaient là. Elles y sont encore ? » |
| manie | note un détail que tout le monde trouve inutile | la place | 15 | mains, debout · cahier | « Quatorze oiseaux. Un regardait ailleurs. » |
| manie | corrige une histoire vraie avec une autre histoire vraie | le banc | 15 | parler, asseoir | « Non, non. C’était un mardi. » |
| manie | taille sa plume si finement qu’il faut en changer | le vieux mur | 15 | asseoir, mains · cahier |  |
| rencontre | écrit les règles du jeu pendant que Sacha les change | la place | 30 | asseoir, mains · cahier | « Règle quatre ? » « Il n’y a plus de règle trois ! » |
| rencontre | montre à Ilde la reliure du cahier. Elle soupire | le banc | 35 | mains, parler · cahier | « Elle tient depuis vingt ans. » « Par gentillesse. » |
| rencontre | met une date sur les nouvelles de Joren | la place | 30 | mains, parler · cahier | « C’était quand ? » « Récemment. » « J’écris « printemps ». » |
| météo (pluie) | écrit à la fenêtre et décrit chaque sorte de pluie | chez soi | 35 | asseoir, mains · cahier | « Celle-ci est oblique. C’est nouveau. » |
| météo (neige) | mesure la neige avec sa canne et date le trait | la place | 25 | pencher, debout · baton |  |
| météo (vent) | court à petits pas après la page de mardi | la place | 25 | pencher, saluer · cahier | « Mardi s’en va ! » |
| météo (pluie, neige) | éloigne le cahier de la fuite, page après page | chez soi | 50 | pencher, mains · cahier |  |
| saison (printemps) | note le retour de la première hirondelle, à la minute | le vieux mur | 30 | debout, mains · cahier | « Deux jours plus tôt que sa grand-mère. » |
| saison (été) | s’évente avec le chapitre des hivers | le banc | 30 | asseoir · cahier |  |
| saison (automne) | glisse une feuille dans le cahier, une par année | le tilleul | 30 | pencher, mains · cahier |  |
| saison (hiver) | raconte l’hiver où le puits a gelé avec le seau | le feu | 40 | asseoir, parler | « Il a fallu attendre mars pour boire. » |
| nuit | relit une vieille page et rit tout seul | chez soi | 40 | asseoir · cahier | « Ah oui. La chèvre. » |
| nuit | écrit à la chandelle, ferme, rouvre, ajoute un mot | chez soi | 45 | asseoir, mains · cahier |  |
| nuit (soleil, vent) | donne aux étoiles leurs anciens noms | le banc | 25 | asseoir, parler | « La Louche. Avant, c’était la Grande Louche. » |
| nuit | lit la page du jour à voix haute. On le corrige | le feu | 45 | asseoir, mains · cahier | « « Le renard a mangé onze fraises. » Douze ? » |
| nuit | recoud un cahier et retrouve une année entière | chez soi | 30 | asseoir, mains · cahier |  |
| nuit (samedi soir) | connaît le début de chaque chant. Invente la fin | la place | 60 | asseoir, parler · cahier | « Personne ne s’en souvient. J’en profite. » |
| nuit (la ronde) | fait la ronde et note l’heure de chaque bruit | la place → le vieux mur → le banc | 50 | debout, mains · cahier | « Minuit et des poussières. La chouette. » |
| nuit (ne dort pas) | cherche un mot depuis minuit et l’écrit sur sa main | chez soi | 30 | asseoir, mains · cahier | « Escarpolette. Enfin. » |
| neuf | écrit la date du bâtiment et le nom de chacun | le bâtiment neuf | 30 | debout, mains · cahier | « Dans cent ans, quelqu’un cherchera. Voilà. » |
| abîmé | tient la liste des dégâts et raye ce qui est réparé | ce qui est abîmé | 40 | asseoir, mains · cahier | « Une cheminée. Rayée. Au suivant. » |
| trouvaille | regarde la trouvaille à la loupe, puis sans | la place | 25 | mains, asseoir · lunettes | « J’ai connu quelqu’un qui avait le même. » |
| renard | lit à voix haute. Le renard écoute les verbes | le tilleul | 30 | asseoir, parler · cahier |  |
| renard | trace le contour de la patte du renard dans la marge | le banc | 20 | mains, debout · cahier | « Signature du témoin. » |
| retour | ouvre le cahier à ta page. L’encre est fraîche | le banc | 25 | asseoir, parler · cahier | « La ligne du bas est libre. Elle est à toi. » |
| salut | trempe sa plume et écrit ton passage | le banc | 15 | saluer, mains · cahier | « « Passage, fin de journée. » C’est assez. » |
| arrivée | arrive par la route avec plus de livres que de linge | la place → le banc | 35 | asseoir, parler · cahier | « On m’a parlé de vieux papiers. Mes yeux peuvent encore servir. » |
| accueil | ouvre une page neuve et demande comment ça s’écrit | la place | 15 | mains, asseoir · cahier | « Avec un y ? Tant mieux. C’est joli, un y. » |

## Le renard

À la cloche : file à l’abri avant la cloche. À l'abri : dort. L’alerte ne le concerne pas.

| Genre | Ce qu'on voit | Où | Min | Gestes | Réplique |
|---|---|---|---|---|---|
| travail | fait le tour du village par les ombres | la tanière du renard → le bois → le chemin → le vieux mur | 45 | fouiner |  |
| travail | suit une piste, la perd, en suit une meilleure | le bois → le pré | 45 | fouiner, assis |  |
| travail | surveille les poissons de Gil, par prudence | la rive | 35 | assis, fouiner |  |
| travail | écoute sous l’herbe, saute, et rate | le pré | 40 | assis, fouiner |  |
| repas (matin) | inspecte le tour du feu, au ras du sol | le feu | 20 | fouiner, assis |  |
| repas (midi) | nettoie sous le banc, sans qu’on le lui demande | le banc | 20 | fouiner |  |
| repas (midi) | mange une pomme tombée et en enterre une autre | le bois | 25 | fouiner, assis |  |
| repas (soir) | attend que quelqu’un fasse tomber quelque chose | le feu | 25 | assis, fouiner |  |
| repas (table commune) | passe sous la table, d’un genou à l’autre | le feu | 50 | assis, fouiner |  |
| pause | tourne deux fois et se couche en rond | le tilleul | 40 | assis |  |
| pause | dort sur la pierre la plus chaude, la patte dans le vide | le vieux mur | 40 | assis |  |
| pause | se couche au milieu du passage. On le contourne | la place | 30 | assis |  |
| manie | découvre sa queue. Encore | la place | 15 | fouiner, assis |  |
| manie | enterre un gant et regarde si on l’a vu | la place → le tilleul | 20 | fouiner |  |
| manie | suit une plume des yeux, puis de la tête, puis tombe | le pré | 15 | assis, fouiner |  |
| manie | fixe un point précis. Il n’y a rien | le banc | 15 | assis |  |
| météo (pluie) | attend la fin de la pluie sous une pierre, vexé | le vieux mur | 40 | assis |  |
| météo (neige) | plonge dans la neige la tête la première | le pré | 35 | fouiner, assis |  |
| météo (brume) | disparaît un peu dans la brume. Il lui ressemble | le chemin | 35 | assis |  |
| météo (pluie, neige) | s’ébroue à l’entrée et choisit le coin le plus sec | chez soi | 50 | assis |  |
| saison (printemps) | renifle chaque fleur et éternue | le bois | 35 | fouiner |  |
| saison (été) | trempe une patte dans le lac, puis réfléchit | la rive | 35 | assis |  |
| saison (automne) | a la couleur des feuilles et croit qu’on ne le voit pas | le tilleul | 35 | fouiner, assis |  |
| saison (hiver) | prend la meilleure place près du feu | le feu | 40 | assis |  |
| nuit | pousse une pomme de pin d’un bout à l’autre | chez soi | 40 | trotter, assis |  |
| nuit | fait sa ronde de nuit, sans lanterne | la place → le chemin | 35 | fouiner, assis |  |
| nuit | s’endort près du feu, le nez sous la queue | le feu | 50 | assis |  |
| nuit (samedi soir) | traverse la danse sans se faire marcher dessus | la place | 60 | assis, fouiner |  |
| nuit | visite le village endormi, porte par porte | la place → le four à pain → la place | 45 | fouiner, assis |  |
| nuit | marche sur le vieux mur, d’un bout à l’autre et retour | le vieux mur | 40 | assis, fouiner |  |
| nuit | s’assoit au milieu de la place et écoute tout le monde dormir | la place | 40 | assis |  |
| nuit | suit une odeur que personne d’autre ne connaît | le pré → le chemin → le banc | 45 | fouiner, assis |  |
| neuf | essaie le bâtiment neuf. Il a choisi son coin | le bâtiment neuf | 25 | fouiner, assis |  |
| abîmé | retrouve un clou, puis un gant, puis son gant | ce qui est abîmé | 30 | fouiner, assis |  |
| trouvaille | renifle la trouvaille et s’assoit dessus | la place | 20 | fouiner, assis |  |
| retour | tourne autour de toi deux fois et se couche | la place | 25 | fouiner, assis |  |
| salut | s’assoit sur ton pied | la place | 15 | assis |  |
| accueil | renifle les bagages, puis donne son accord | la place | 15 | fouiner, assis |  |
