# Défauts visuels : le registre

Une ligne par image, personnage, animal, décor, objet ou mouvement, **y compris ceux qui paraissent bons**. Tenu par l'atelier de finition (branche `claude/finition-visuelle`).
Règle : après chaque rendu, on cherche les défauts à la taille du téléphone, à 200 %, en silhouette noire, en niveaux de gris, puis image par image pour un mouvement.
Un élément est « fini » après deux passes de suite sans défaut visible, la seconde par quelqu'un qui n'a vu ni le travail ni cette liste. Rien ici n'est dit parfait.

État : **à faire** · **en cours** · **repris** (nettement mieux, il reste des défauts connus) · **fini** (deux passes sans défaut) · **autre atelier** (le défaut est noté, l'image appartient à une autre branche).

## 1. Le jeu jouable (F29) : `tools/grand-jeu/jouable/images/gens`

Source d'avant : `rendu/personnes.py` (branche `claude/f29-jouable`, 3eb1016b). Source nouvelle : `rendu/gens_cousus.py`, mêmes gestes, mêmes noms, même format.

| Élément | Défauts de l'image d'avant | État | Reste à corriger | Commit |
|---|---|---|---|---|
| Isaure | capuche en pointe raide, cape en plastique, moignon qui traverse la manche, mains en crochet, pas qui glisse, visage plat ; puis, vus dans le jeu : cape en panneau raide sous le bras levé, bottes fendues, bâton caché, assise immobile ; vus de près : cheveux éclairés en bleu, trou noir sous la boucle, mèche qui perce la nuque | repris | épaules larges et tête petite de face ; main presque avalée par la manche au feu ; bosse anguleuse derrière la capuche ; pan de cape qui se retourne vite quand Isaure se penche ; assise, le bâton semble partir du poignet ; pointe de cape à gauche quand Isaure se penche | b438cb8c7 |
| Joueur | cape fendue en deux ailes raides, main posée hors du bras, sac collé, pieds qui glissent ; puis coude et doigts qui perçaient la cape, sac décollé du dos ; manche coupée net à l'épaule en marchant | repris | visage peu lisible de trois quarts ; capuche en bloc de profil ; main du dialogue sans but ; bretelle qui ressort en pointe quand il se penche ; bord de cape froissé en marche | d2a7a2fa3 |
| Joren | épaules en ballon, barbe en bloc noir, trous dans le pantalon, bottes en tuyau ; puis manche tordue en marche d'escalier, vue de dos ; plaques claires sur le cuir, trou dans le pan de chemise (vus par l'œil neuf) | repris | pan de chemise au bord irrégulier ; bonnet lisse, sans maille ; accroupi, les mains ne tiennent rien | d2a7a2fa3 |
| Tomaz | cheveux et barbe en casque, chemise et gilet fondus l'un dans l'autre, taille étranglée ; pan de chemise dressé dans le dos ; fil blanc à la taille | repris | cheveux coupés droit sur la tempe, sans oreille ; barbe à bord net ; main du dialogue raide ; gilet et pantalon presque du même gris | d2a7a2fa3 |
| Odile | cheveux en bonnet, châle en carton dentelé, tunique qui coupe la cuisse ; manche coupée en deux ; assise ou penchée, les genoux traversaient la robe ; châle remonté jusqu'au menton, chignon en boule grise (vus par l'œil neuf et de près) | repris | encolure du châle qui bâille derrière la nuque ; ourlet de robe déchiqueté quand Odile se penche ; visage sombre sous la frange | d2a7a2fa3 |
| Lison | jupe en cloche rigide, tablier en tôle ; tablier déchiré par la jupe à chaque pas ; mains cachées sous le tablier quand Lison s'assoit ; penchée, tablier en planche et bras qui paraît plié à l'envers | repris | vus par l'œil neuf : mains peu lisibles penchée, jupe froissée à la hanche en marche, main du fond cachée ; en course, la jupe longue reste fragile ; bord du tablier un peu denté à la taille, vu de très près | d2a7a2fa3 |
| Sacha | pantalon d'une pièce, ceinture brisée, cheveux en casque ; trou noir à la taille, manche accrochée à la main, boule de tissu sous le bras ; penché, l'autre avant-bras se lisait comme une déchirure de la manche (vu par l'œil neuf) | repris | poignet gauche un peu cassé ; pull sans maille ni pli à la taille ; épaules très rondes | d2a7a2fa3 |
| Héron | images et relief très lourds, plumes en écailles sur le cou | à faire | à juger en mouvement | |
| Village vu de haut : Isaure, Joren, Marthe, Lison (`tools/grand-jeu/village-habitants`) | même corps et même gilet chez les hommes, Lison en tache blanche, personne avec son outil ; puis eau des seaux en aplat, pains en pommes de terre, mains de Marthe dans son chapeau | repris | cape et jupe suivent les jambes sans flotter ; rangée basse des doigts simplifiée ; au moment où le pied part, la pointe de la botte de Joren s'enfonce de 2 cm | `b2eaa4600` |
| Village vu de haut : Tomaz, Odile, Sacha, Gil, Anselme (même dossier) | Tomaz et Joren sans rien pour les distinguer, Gil et Anselme absents en 3D ; bâtons (celui d'Isaure aussi) à 5 ou 16 cm au-dessus du sol, et qui glissaient en marchant ; puis Tomaz et Joren semblables de dos, poutre en bloc lisse | repris | visage de Gil caché par son chapeau vu de haut ; châle et jupe d'Odile sans flottement ; bout de la canne d'Anselme jusqu'à 2 cm du sol | `e675bc30b` |
| Village vu de haut : le Grand Héron de l'attaque (même dossier) | ancien modèle maigre et pâle vu de haut ; ailes ouvertes par déformation, plumes détachées du corps (« désarticulé ») ; brin rouge que rien n'explique | repris | racine de l'aile qui entre dans l'épaule sous les plumes ; pieds qui glissent de 5 cm à l'arrêt de la marche ; retour des couleurs pas encore vu dans le jeu | `96b965a65` |
| Village vu de haut : Anselme, bras levés | les avant-bras manquaient dès qu'il levait les bras : les mains flottaient ; manche mêlée au gilet sous l'aisselle | repris | dents de scie au bord des manches, de près | `b74e71049` |
| Village vu de haut : Ruben, Solène, Basile, Thaïs, Cyprien, Maïa, Nine, et `ciel` chez les seize | nouveaux | repris | bord des tabliers en dents de scie ; petit point sombre au bas du tablier de Thaïs dans `marche` ; plis de la jupe de Maïa par-dessus le bas du luth quand elle est assise ; `caresser` sans renard | `b74e71049` |
| Village vu de haut : renard et chat | nouveaux | repris | deux pattes avant raides au milieu de `coucher` | |
| Village vu de haut : le héron retrouve ses couleurs | plumage presque aussi gris que l'Effacé, le retour ne se voyait qu'au bec et aux pattes | repris | pattes grises fines sur le chemin clair | |
| Feu du village | flamme plate, calculée par une formule | repris (dans le jeu) | base très claire, à revoir de nuit ; braise du début à juger | 2655db94b |
| Roche de la vallée et des fonds | rangées de pics semblables, matière lisse, bord en dents de scie au ras du lac, grande falaise de droite noire ; jour copié sur le matin, falaise de droite noire de jour, plis répétés et creux ronds dans la roche proche (vus dans le jeu) | en cours | le jour a maintenant son propre soleil (rendu en cours) ; soir et nuit à refaire avec la même roche ; ligne horizontale au ras du lac : à départager avec la brume du jeu | ca7213b46 |
| Barque, cairns, bancs, charrette, camp | à juger de près | à faire | | |
| Bottes de tous les personnages (source commune) | bout fendu comme un sabot, semelle trop relevée, lacets qui percent la tige | repris | bas de pantalon bouffant, cranté au genou ; mollets étroits dessous | d2a7a2fa3 |
| Ombre au sol dans le jeu | même ovale flou pour tous, sans contact sous les semelles | autre atelier | corrigé par F29 : une ombre sous chaque semelle | b48e5556 (F29) |
| Visages de tous, à la taille du jeu | yeux, sourcils et bouche effacés : un œil fait quatre points | en cours | traits appuyés pour ces petites images ; à juger sur un vrai téléphone | |
| Bords de tous, à la taille du jeu | marches d'escalier sur les jambes quand le téléphone agrandit l'image | en cours | bord adouci d'un demi-point dans `ranger` | |
| Herbe du premier plan, dans le jeu | bande coupée net, comme collée en bas | autre atelier | pose du jeu : signalé à F29 | |
| Gens près du feu, la nuit, dans le jeu | trois ou quatre personnages se chevauchent | autre atelier | placement : signalé à F29 | |
| Maison en chantier, dans le jeu | murs et volets flous derrière un échafaudage net | autre atelier | mesuré : ses couches sont calculées à 0,8 point pour un point de décor, un téléphone les agrandit d'un tiers ; à refaire plus grandes par F29 | |

## 2. L'ouverture : `docs/human-design-iii/grand-jeu/ouverture`

| Élément | Défauts vus | État | Reste à corriger | Commit |
|---|---|---|---|---|
| 1, le village s'efface | bord de l'effacement dur, toit et sol en silhouette, ligne blanche en éclair | repris | le chaume du milieu reste sombre ; fumées en tubes lisses ; dôme blanc illisible derrière la maison ; arbre, haie et ruine se confondent à droite | 61a2220e1 |
| 2, le feu au loin | roche en pâte, voyageur en bloc ; le feu cachait Isaure et l'abri ; feuillage noir à droite | repris | Isaure est petite : à juger sur un vrai téléphone ; feu trop clair au centre ; visage près du feu brûlé ; bord vertical de la brume au milieu du lac ; pan de cape raide sur la bûche | f8312b571 |
| 3, Isaure au feu | visage plat, main dans la flamme, cape en morceaux | repris | bout de cape à droite raide comme un boudin, deux pointes rouges à gauche, un pied passe derrière la pierre | 8be7f0160 |
| 4, elle lève la main | cape effondrée, visage pâle, main coupée | repris | avant-bras trop large pour la main, gilet raide comme une cuirasse, étoffe gonflée sous le genou | 9def2edba |
| 5, le Héron passe | corps en sac, cape en triangle ; bas presque noir | repris | le Héron paraît encore un peu collé sur la brume ; plaques blanches sur l'aile et le poitrail ; aucune main sur le bâton ; tiers bas vide | 7b3d145c7 |
| 6, on descend | deux silhouettes jumelles, vallée floue ; fleurs qui flottaient devant les bottes ; cape rouge en aplat | repris | aucun bras visible sous les capes ; bord courbe entre deux teintes tout en haut du ciel ; fleurs sans tiges visibles | 122962902 |

## 3. Les planches du grand jeu

| Élément | Défauts vus | État | Reste à corriger | Commit |
|---|---|---|---|---|
| `anim/isaure` (webp, mp4) | buste raide, main molle, cape figée | à faire | à refaire avec le modèle de l'ouverture 4 ; version calme | |
| `anim/heron` | lent et triste, bon | autre atelier | raccord de boucle à vérifier image par image | |
| `pieces/corps, tete, bras` | corps en sac, visage de poupée | à faire | suivre le nouveau modèle | |
| `effaces/` chemin, héron, métier, matin et nuit | silhouettes bonnes | fini | une passe neuve après la refonte des gens | |
| `effaces/` cloche, lanterne, seau, silhouettes | bons | fini | id. | |
| `marees/` | roche en pâte, mer plate | à faire | même roche que les autres versants | |

## 4. Les scènes de l'application : `assets/atlas/scenes`, `epreuves`

| Élément | Défauts vus | État | Reste à corriger | Commit |
|---|---|---|---|---|
| bivouac | corps illisible, feu en autocollant, renard trop petit ; bas de l'image vide et noir | en cours | le pré descend maintenant jusqu'à nous, rendu final en attente ; flamme haute pour trois bûches, base brûlée en blanc ; bras et genou se confondent ; renard trop lisse | 256b0c25b |
| refuge | cape en cloche, neige sans poids | repris | sac très grand, ourlet trop régulier, pieds peu ancrés, fenêtres blanches, bas vide | 9def2edba |
| halte | cape en plastique avec un double col en l'air, main fondue dans le bâton, roche en pâte | repris | vus par l'œil neuf : bande rayée au-dessus de la main (lien du bâton, corrigé), sol vide en bas (corrigé dans l'outil, à recalculer) ; doigts peu lisibles ; tente noire dedans ; cheveux coupés net | d2a7a2fa3 |
| belvedere | coussin sur les épaules, cape en sac sans pieds, roche en pâte | repris | vus par l'œil neuf : premier plan illisible (corrigé dans l'outil, à recalculer) ; lanterne sans flamme, à demi cachée ; tas de pierres à facettes ; cheveux lisses | 9782f4214 |
| cercle | cape en plastique, pierres dressées en pâte lisse, roche en pâte | repris | vus par l'œil neuf : trou au sommet de la pierre qui luit, pieds posés sans terre, sol vide (corrigés dans l'outil, à recalculer) ; lueur sans creux dans la pierre ; montagne aux rides répétées | efb9943dd |
| ouvert | cape en plastique ; le ciel passait entre les pierres de la porte ; pierres en pâte ; bas presque noir | repris | tiers bas sombre (voulu, pour le texte) ; versants lisses à contre-jour ; passe neuve à faire | |
| clairiere, atelier | cape en plastique, roche en pâte, feu plat | en cours | calcul en attente | |
| debut, pont, porte | cape en plastique, roche en pâte, socle de terre flou en bas ; yeux de la Montagne en pastilles collées ; bâton d'Osmin dans son chapeau, cheveux au carré (vus en épreuve) | en cours | épreuves bonnes, rendu final en attente | |
| epreuves : cerf, pierres, renard, veilleur et leurs regards | roche molle, renard trop loin | en cours | | |

## 5. Les animaux

| Élément | Défauts vus | État | Reste à corriger | Commit |
|---|---|---|---|---|
| Renard, quatre âges, sept gestes | aimé de Théo | repris | ne pas changer la silhouette ; pelage lisse au bivouac ; pattes à regarder à 200 % | |
| Renard de brume | tache blanche | repris | | 8c1c97044 |
| Chouette du compagnon | boule sans cou, ailes collées | repris | une passe neuve | 46940b40e |
| Hermine, loutre | à regarder à 200 % | à faire | | |
| Chevêche du carnet | | autre atelier | ne pas y toucher | |
| Cerf d'épreuve | bon en essai | en cours | rendu final | |
| Animaux des trouvailles : hirondelle, corbeau | ailes en carton, plumage uni | à faire | | |
| Autres animaux des trouvailles | bons à la taille de la vignette | à faire | passe à 200 % | |

## 6. Les objets et trouvailles

| Élément | Défauts vus | État | Reste à corriger | Commit |
|---|---|---|---|---|
| pyrite, météorite | roche en pâte sans éclat | à faire | | |
| trèfle, rose, ruban, perle | matière plastique, bords épais | à faire | | |
| lanterne | flamme peinte, verre opaque | en cours | la lanterne commune a maintenant une vraie flamme et un verre clair ; l'image reste à recalculer | |
| les autres trouvailles | bonnes | à faire | passe à 200 % | |
| `objets/`, `ouvrages/` | bons à la taille de l'écran | à faire | passe à 200 % | |
| Tas de pierres de F15 (`assets/atlas/cairn`, design/hd3 2e821c6f) | tour régulière comme une ruche, pierres toutes semblables et taillées au couteau, herbe et neige découpées en dents sur les bords | à faire | pierres de tailles variées, vraie roche, bords fondus | |

## 7. Le hameau et les bâtiments

| Élément | Défauts vus | État | Reste à corriger | Commit |
|---|---|---|---|---|
| Hameau de l'application, saisons et heures | village aimé de Théo ; habitants en pantins | en cours | y poser les nouveaux corps : Joren, Lison, Balt faits ; Marthe, Perrine, Ilde, Anselme, Gil, Tomaz, Odile, Sacha à venir | 9def2edba |
| Huit bâtiments (`claude/grand-jeu-batiments`, 3c609f26) | finis par leur atelier, défauts relevés ci-dessous | en cours | échelle des portes face aux gens, chaume, joints : passe neuve | |
| Flanc droit de la vallée derrière remparts, marché, tanière (`lointain.py`) | roche et herbe étirées en traînées floues à l'ombre | à faire | même roche que les fonds du jeu ; recalculer les vues rapprochées une seule fois | |
| Lac derrière tanière, forge, serre | reflets rayés à la verticale | à faire | la vue du village n'en a plus : même réglage | |
| Écurie, infirmerie, auberge abîmée | ombre à bord trop net au premier plan | à faire | adoucir le bord | |
| Personnages posés près des bâtiments | visages et mains très simples à 200 % | à faire | y poser les nouveaux corps | |
| Cheval gris de l'écurie | air de statue : robe trop lisse, crinière et queue presque absentes ; au niveau 3, l'auberge le cache dans la vue du village | à faire | pelage, crinière, queue | |
| Remparts | croix de fer trop nombreuses et trop régulières | à faire | en garder peu, à des hauteurs différentes | |
| Tour, niveau 2 | cloche à demi cachée par la rambarde | à faire |  | |
| Forge, niveau 3 | le petit toit de la roue entre dans le grand toit sans solin | à faire |  | |
| Marché, niveau 1 | l'herbe pousse jusque sous les étals | à faire | sol battu | |
| États abîmé et réparé | dessinés à un seul niveau par bâtiment, le matin seulement | à faire | hors de cet atelier : ce serait de nouvelles images | |
| Cartes et monuments (`carte`, `monde`) | bons à la taille de la carte | à faire | passe à 200 % | |

## 8. Le personnage et les sportifs

| Élément | Défauts vus | État | Reste à corriger | Commit |
|---|---|---|---|---|
| Personnage de dos, cinq aides, dix-sept pièces | aimé de Théo | à faire | cape très lisse, passe à 200 % ; ne pas changer la silhouette | |
| Pion de la carte | bon | à faire | passe à la taille réelle | |
| Vitrine : aube, force, nage, vélo, crêtes | montagnes en rangée de pics rouge orangé, rocher en miche de pain | à faire | la capture de mouvement d'origine manque sur cette machine : seuls le décor et la lumière peuvent être repris ici | |

## 9. Les anciennes images peintes, à remplacer par des rendus (accord de Théo, relayé par la session de suivi le 28/12/2026)

Une image pour une image, mêmes noms, mêmes tailles ; l'ancienne reste en place tant que la nouvelle n'est pas réussie. Un portrait est montré à Théo avant les cinq autres.

| Élément | Défauts vus | État | Reste à corriger | Commit |
|---|---|---|---|---|
| Portraits : artisan | style d'image faite par une IA | en cours | troisième essai devant la forge ; jugé deux fois à l'aveugle, l'ancien préféré nettement : regard perdu, traits sans os, cheveux et sourcils posés, foulard trop orange, feu trop vif au bord ; cadrage jugé meilleur que l'ancien. Rien n'est remplacé, décision de Théo attendue | |
| Portraits : scout, ranger, keeper, navigator, sentinel | id. | à faire | après l'accord sur l'artisan | |
| Mondes : valley, archipelago, forge, aurora | id. | à faire | le sentier et les balises se posent par-dessus : garder le sol au même endroit | |
| Gardiens : aube, marees, forge, aurores | id. | à faire | même créature | |
| `assets/ranks`, `image/avatar`, `image/boss`, `image/mob`, `image/editorial`, `valley-hero`, `og-titan-os`, `hero-small` de l'application | d'après F39, ces images ne sont plus affichées | à signaler | rien n'est supprimé | |

## 10. Les personnages du jeu en 3D (`tools/grand-jeu/chapitre-1/personnages/`, pour la branche `claude/vrai-jeu`)

| Élément | Défauts vus | État | Reste à corriger | Commit |
|---|---|---|---|---|
| Isaure : visage | bouche noire, peau lisse, vieux globes derrière les yeux, cils en pointillé | repris | cheveux en masse lisse sur le crâne | 6a31c7eb4 |
| Isaure : mains | fentes noires dans la paume, poignet étranglé, bouts de doigts brisés, pas d'ongles | repris | au repos, elles flottent un peu au-dessus des genoux | 13f712b1b |
| Isaure : cape assise | le bras levé passait au travers ; elle gonflait en deux ailes, « on dirait un fauteuil » | repris | un bout de coude sort dessous quand les mains sont jointes | fc05c9ddc |
| Isaure : capuche debout | trop étroite, les cheveux en sortaient | repris | | cd18b8d2e |
| Isaure : cape debout et en marche | lambeaux aux coudes, vue de dos | repris | un éclat du gilet perce encore dans le dos par instants | 297c1b6de |
| Isaure : col | tache bleue au creux du cou, plaque lisse à facettes | repris | | 6995bee0d |
| Isaure : manches | gros plis raides | en cours | la droite est assouplie, la gauche s'ouvre au creux du coude si on la détend | 6995bee0d |
| Joueur : encolure | déchiquetée, la peau et la bretelle traversaient la chemise | repris | | e59d2d29e |
| Joueur : chemise et poignets | manches coupées net, tissu sans matière | repris | petit trou au creux du coude droit quand le bras se plie | a0e61d07d |
| Joueur : cape | en marchant, la manche gauche la traverse un peu, de face ; bords du drap en pointe sur la bretelle | à faire | | |
| Joueur : visage | très simple, sourcils en bloc | à faire | utile seulement si une caméra le montre de face | |
| Héron | œil de jouet, tête en goutte, cou coupé | repris | cou lisse comme un tuyau de tout près | 6c5925293 |
| Forge du village | cour à l'ombre de deux arbres du décor, qui la cachent aussi vue de loin | à faire | arbres à déplacer par la session du jeu | |
| Âne de Joren : tête | œil en bille blanche, tête trop petite, museau coupé net, oreilles raides (vu par Théo) | repris | crinière en dents de scie de tout près | 524d86b1f |
| Cheval : œil | petite bille ronde posée sur la peau | repris | naseaux et bouche encore simples | 524d86b1f |
| Écurie : balai | un cône jaune qui semblait flotter | repris | | 524d86b1f |
| Aventurier plâtré : rendu du Profil | plaque de peau sans cheveux derrière l'oreille, doigts dans le bois, ceinture à travers le bras | repris | un petit pli déchiré au poignet droit, de tout près | 524d86b1f |
| Aventurier plâtré : dans le jeu | manche déchirée au coude droit, assis | repris | revers roulé porté par le haut du bras ; petit jour blanc à l'épaule de la grande silhouette, assise | c01214844 |
| Aventurier du joueur : visage et choix | mains et pieds plus foncés que le visage, regard vide, ni peau ni cheveux au choix | repris | six peaux, six cheveux, trois coupes, léger sourire gêné ; de tout près, les cheveux du jeu sont un volume anguleux et les sourcils restent un peu flous | c01214844 |
| Parures du renard | anneaux rigides trop larges qui flottaient autour du cou ; trait blanc sur une oreille | repris |  quelques mèches blanches par-dessus le foulard ; pas encore dans le village | fc7d3acd9 |
| Aventurier : tenues et visages | seule la chemise changeait ; yeux et relief perdus sur les peaux foncées ; sourcils larges et flous | repris | rayures sombres au bord du col de la petite silhouette ; pas encore dans le village | fc7d3acd9 |
| Auberge, niveaux 2 et 3 : matières | poutres devant les fenêtres, vitres jaunes, fleurs en pyramides, bois tout jaune, chaume réglé à la règle | repris | la nuit n'a pas été regardée ; le niveau 1 vient du jeu et garde l'ancien aspect ; le crépi montre encore sa trame de près | 96775f023 |
| Arbre à souvenirs | aucun arbre avant ; écorce grosse pendant la plongée, creux timide de jour | retouché | le feuillage est fait de cartes, visibles de tout près ; une bosse d'écorce garde une arête nette près du creux pendant la plongée | 80d0da8ef |
| Cerf du brouillard | dans le jeu : facettes, jambes en pointe, pas de sabots | premier rendu | le ventre montre ses facettes de tout près | 0b299abf9 |
| Chien de berger du brouillard | museau en cône, oreilles en papier, poitrail en triangles (vu par la session de suivi) | repris | l'oreille du fond montre un petit jour quand on la voit de côté | 8c3a55714 |
| Personne voûtée du brouillard | yeux vides, facettes, cheveux en bonnet ; main fermée derrière le bâton (vu par la session de suivi) | repris | de profil, le coude sort de la cape par une fente déchirée ; bord de cape déchiqueté ; 9 636 triangles, une seule à la fois | 8c3a55714 |
| Auberge, niveaux 2 et 3 | aucun modèle avant | premier rendu | les tuiles côté gauche sont dans l'ombre une grande partie du jour ; une clôture et deux arbres du décor à retirer | dba17caf9 |
| Tour, niveaux 2 et 3 | aucun modèle avant ; guetteur caché sous le toit au premier essai | premier rendu | le haut sort de l'image de près | dba17caf9 |
| Four, moulin, petite scène | aucun modèle avant | premier rendu | le blanc du moulin est uni de près ; les ailes ne sont pas encore essayées dans le vent du jeu | dba17caf9 |
| Auberge, tour, moulin : reprises | l'escalier croisait le balcon ; trou du toit net et noir ; blanc du moulin tout plat (vu par la session de suivi) | repris | aux trous de l'auberge, le plancher se voit mais pas de chevrons cassés (budget de triangles atteint) ; le guetteur et l'escalier n'ont pas été essayés avec un villageois qui monte | 5c0933a2c |
| Auberge, niveaux 1 à 3 : matières | bardeaux en damier, chaume en bandes égales, vitres éteintes la nuit, niveau 1 resté à l'ancien aspect | repris | loin du feu, les vitres du soir tirent sur le blanc ; un rang de chaume se voit encore au milieu du toit | fc7d3acd9 |
| Tour, niveaux 1 à 3 : matières | planches neuves toutes pareilles, toit raide, lanternes en cubes, toiles rouges unies | repris | la grande planche du toit de la cloche reste raide ; les braises du sommet attendent les flammes du jeu | fc7d3acd9 |
| Aventurier : cheveux dans le jeu | casques épais, visage caché par la coupe au carré | repris | de tout près, une ou deux mèches montrent leur envers | f48075a3f |
| Renard endormi : écharpe | deux bandes détachées | repris | | f48075a3f |
| Tour, auberge, écurie : la nuit | vitres et lanternes pâles, qui n'éclairaient rien | repris | demande trois lignes et deux lampes du côté du jeu (`nuit-jeu.patch`) | f48075a3f |
| Écurie, trois niveaux | bois neuf d'une seule couleur, bardeaux réguliers | repris | dessin du bois encore un peu répété sur l'appentis | f48075a3f |
| Forge, trois niveaux | bois neuf et fer clair, cheminée propre | repris | cour encore à l'ombre ; à voir dans une vraie partie | 4f7143050 |
| Four | coupole orange, lisse | repris : lauzes en rangs | les pierres de la coupole restent anguleuses de près | 4f7143050 |
| Moulin | blanc uni, bardeaux trop longs | repris | auvent de l'axe encore fait de longues planches | 4f7143050 |
| Tour et auberge : dégâts | un trou rond pour tout dégât ; pignon tombé en grand triangle blanc, envers du toit gris | deux états par niveau, pignon en morceaux, bois sous les toits, poteaux tous différents | attaque et réparation jouées dans la page du jeu au niveau 3 seulement | voir la branche |
| Puits, remparts, forge, écurie : dégâts | aucun état abîmé ; à l'écurie, deux fers à cheval restaient suspendus sans leur pignon | deux états par niveau ; ce qui perd son appui tombe | les règles du jeu ne cassent jamais le puits : ses dégâts sont prêts mais ne servent pas ; le sapin devant les remparts n’existe que dans mes images : le jeu le retire (« degage » dans fiche-remparts.mjs) | voir la branche |
| Tanière, infirmerie, marché, four, moulin, scène : dégâts | aucun état abîmé ; porte de l'infirmerie en rectangle noir, toiles coupées en bandes droites | deux états par niveau, une chambre avec un lit derrière la porte, des déchirures irrégulières | terre du terrier un peu anguleuse | voir la branche |
| Scène, marché, infirmerie, tanière, remparts (sains) | bois et bardeaux tous pareils, dôme de la tanière lisse et jaune, étals trop rangés | bois vieilli, mousse, bardeaux inégaux, dôme bosselé avec terre à nu, cageots de travers | les fruits restent des petits cubes de près ; à la tanière 1, le dôme est encore un galet ; rideau de scène un peu raide | voir la branche |
