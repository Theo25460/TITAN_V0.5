// L'après : ce que chacun dit une fois l'histoire finie, et ce qui continue. Rien ici n'est une tâche : pas de liste, pas de compteur, pas de date.
// Pour un habitant : « monte » est dans fin.mjs. « fin » se dit une fois, au retour. « calme » et « projet » viennent ensuite, un jour ou l'autre.
// « ensuite » arrive à la saison d'après, que l'on soit revenu ou non entre-temps. Les phrases du Hameau (séance, retour, calme) restent, et tournent avec celles-ci.
export const HABITANTS = {
  odile: {
    fin: "J’ai enfin livré la lettre de la Cime. C’était une réclamation.",
    calme: "Avant, je faisais demi-tour au dernier virage. Maintenant, j’y prends un café.",
    projet: "Là-haut, ils demandent des pommes. J’y vais dimanche. Ou un autre dimanche.",
    ensuite: "Ils avaient déjà des pommes. On a fait de la compote.",
  },
  tomaz: {
    fin: "Ton mur est de travers. N’y touche pas.",
    calme: "J’ai mesuré la Cime. Plate, au pouce près. Je suis resté un moment.",
    projet: "Il me reste une planche. Je me demande ce qu’elle veut devenir.",
    ensuite: "La planche est devenue un banc. Elle a l’air soulagée.",
  },
  perrine: {
    fin: "Trois jours de sommeil. Le tilleul en prend tout un hiver, et personne ne s’inquiète.",
    calme: "Une petite plante pousse derrière votre mur. Je ne la connais pas.",
    projet: "Elle a une deuxième feuille. J’attends la troisième pour lui donner un nom.",
    ensuite: "Troisième feuille. Je l’ai appelée « On verra ».",
  },
  ilde: {
    fin: "La couverture est restée là-haut. J’en recommence une. La même, en mieux.",
    calme: "J’avais toujours tissé la Cime en gris. J’ai tout défait.",
    projet: "Il me manque une couleur. Si tu la croises, regarde-la bien pour moi.",
    ensuite: "J’ai trouvé la couleur. Elle était sur le toit, un matin de givre.",
  },
  sacha: {
    fin: "De la Cime au village, en luge. J’ai compté les virages. Puis j’ai crié.",
    calme: "Il ne connaissait aucun jeu, ton marcheur. Il perd très bien.",
    projet: "J’invente un jeu. Pour l’instant, il n’a que des pauses.",
    ensuite: "Mon jeu est fini. On y joue à deux, assis. Le premier qui se lève fait le thé.",
  },
  joren: {
    fin: "L’eau de là-haut n’a aucun goût. C’est la meilleure.",
    calme: "On me demande des nouvelles. Tout le monde va bien. Ça fait des tournées courtes.",
    projet: "Un ruisseau sans nom part derrière la Cime. Je vais voir où il va. Doucement.",
    ensuite: "Le ruisseau va jusqu’au lac. Il aurait pu le dire.",
  },
  marthe: {
    fin: "J’ai laissé trois haricots là-haut. Ils font ce qu’ils veulent.",
    calme: "Les limaces sont revenues aussi. Personne ne les avait réclamées.",
    projet: "Un haricot a levé. Je ne dirai pas lequel, les autres écoutent.",
    ensuite: "On a mangé les haricots de la Cime. Un chacun. Très bons.",
  },
  gil: {
    fin: "Pas de lac, là-haut. J’ai bien regardé. J’ai gardé la rame quand même.",
    calme: "Le lac fait moins de bruit, depuis. Je crois qu’il écoute.",
    projet: "Il y a un poisson sous le ponton. Toujours le même. On prend notre temps.",
    ensuite: "J’ai eu le poisson. On s’est regardés. Il est reparti.",
  },
  lison: {
    fin: "À son réveil, il a mangé une miche entière. Assis. J’étais fière.",
    calme: "J’ai fait un pain qui s’appelle la Cime. Il est tout plat.",
    projet: "J’essaie une brioche. Elle doit lever toute la nuit. Moi non.",
    ensuite: "La brioche a levé. Elle a poussé le couvercle et réveillé le chat.",
  },
  anselme: {
    fin: "J’ai écrit « fin » en bas de la page. Puis j’ai vu qu’il restait la moitié du cahier.",
    calme: "J’ai tout relu depuis le début. Il y a beaucoup de soupe.",
    projet: "Raconte-moi une chose que je n’ai pas notée. Petite, si possible.",
    ensuite: "Le cahier est plein. J’en ai un plus gros. J’ai commencé par la soupe.",
  },
};

/** Ceux qui ne sont pas des habitants du Hameau, ou pas encore. « ou » : où on les trouve après la fin. */
export const LES_NOTRES = {
  isaure: {
    ou: "Au village. Elle garde le feu, et n’a plus besoin d’excuse.",
    fin: "Il ronfle. J’avais oublié.",
    calme: "Douze chaises. Il va falloir une table plus longue.",
    projet: "Un chemin part derrière le puits. Il n’est sur aucune page. Moi, je ne dis rien.",
    ensuite: "J’ai marché dessus dix minutes. Puis je suis rentrée. C’était bien, dix minutes.",
  },
  aurel: {
    ou: "Au village. Il vient habiter chez sa sœur, quels que soient les choix.",
    fin: "J’ai dormi dans mon ancien lit. Isaure y rangeait ses bûches. Je n’ai rien senti.",
    calme: "Isaure dit que je mange pour deux. C’est vrai, mais je m’arrête entre les deux.",
    projet: "Je refais le tour du pays. Toutes les haltes, cette fois. Je commence par la première.",
    ensuite: "J’en suis à la deuxième. Elle est très bien, la deuxième.",
  },
  premier: {
    ou: "Dans une de ses haltes. Jamais la même à chaque saison.",
    fin: "On m’a montré un banc. J’y suis resté tout l’après-midi. Quelle invention.",
    calme: "J’ai allumé mon troisième feu. Je suis resté jusqu’au bout. C’est joli, le bout.",
    projet: "Il m’en reste quelques-uns à essayer. Passez, si c’est sur votre chemin.",
    ensuite: "On a recousu mon col. Il y avait un nom dedans : Constant. Ma mère trouvait ça rassurant.",
  },
  osmin: {
    ou: "À la halte, ou au village si on l’a invité.",
    fin: "Firmin est passé. On a parlé du vote. J’ai été très bien : je n’ai rien dit.",
    calme: "Mon carnet est plein. J’en ouvre un autre. Il commence par un jour d’arrêt.",
    projet: "On refait une réunion de passeurs. Un seul sujet : où on mange.",
    ensuite: "La réunion a duré quatre heures. On a mangé là où on était.",
  },
};
/** Ailleurs dans le pays : une phrase, la première fois que l'on repasse. */
export const VOISINS = {
  balt: "Rien n’est cassé, en ce moment. Je cherche.",
  solenne: "Il y a un feu tout en haut, qui ne cligne pas. Je m’y fais.",
  yuna: "J’ai dessiné la Cime vue de la mer. Elle a l’air occupée.",
  kelig: "Un homme a pris ma barque. Il l’a rapportée. J’ai dû m’asseoir.",
  mahaut: "Des gens descendent de la Cime, maintenant. Ils perdent de très bonnes choses.",
  brune: "Le maître est venu voir mes clous. Il a dit : « Pas mal. » Je suis sortie prendre l’air.",
  sidonie: "On a essayé de jouer face à face. Il fait des têtes. On a repris le tuyau.",
  marceau: "Elle dit que je fais des têtes. Je réfléchis, c’est tout.",
  edda: "Hermine est venue. On a coupé le citron en deux.",
};

/** Les saisons : la première page qui suit la dernière. À chaque saison, il est arrêté quelque part, et c'est là que l'histoire courte commence.
    Une page par saison : un lieu, un Effacé, un habitant. Elle reste ouverte ensuite, on la lit quand on veut, dans l'ordre que l'on veut. */
export const SAISONS = {
  printemps: {
    page: "Le ruisseau sans nom", ou: "Au bord d’un ruisseau, les pieds dedans.", habitant: "joren",
    efface: "Le moulin à pied", faible: "eau",
    origine: "On a déplacé la rivière. Le moulin est parti la chercher.", geste: "Il tourne à vide, et trempe sa roue dans tous les puits.",
    ouverture: ["« Un moulin est passé ce matin », dit le Premier Passeur. « Il avait l’air pressé. »", "Il réfléchit. « Je connais. »"],
    apaise: "Il est assis au bord du ruisseau. Sa roue fait un bruit de quelqu’un qui boit.", reste: "Un petit moulin, au pied du jardin.",
  },
  ete: {
    page: "Le bal du pont", ou: "Sous un pont, à l’ombre.", habitant: "sacha",
    efface: "L’accordéon", faible: "bruit",
    origine: "Il faisait danser le pont, un soir par an. Un été, personne n’est venu.", geste: "Il respire, très fort, sous les fenêtres. Il ne trouve plus l’air.",
    ouverture: ["« On m’a invité à un bal », dit le Premier Passeur. « Je ne sais pas danser. »", "« Il paraît qu’on peut rester assis. »"],
    apaise: "Il joue trois notes, puis un silence. Les gens dansent surtout dans le silence.", reste: "Des lampions, le long du pont.",
  },
  automne: {
    page: "Le verger derrière la Cime", ou: "Sous un pommier, avec une couverture.", habitant: "marthe",
    efface: "Le grand épouvantail", faible: "lumiere",
    origine: "Il gardait un champ. Le champ est redevenu une forêt.", geste: "Il se plante au milieu des places, les bras ouverts. Plus personne ne passe.",
    ouverture: ["« J’ai craché un pépin ici, autrefois », dit le Premier Passeur.", "« Je ne m’étais pas retourné. C’est un verger. »"],
    apaise: "Il se tient au bout du verger. Les oiseaux dorment sur ses bras.", reste: "Un pommier, au bord du chemin.",
  },
  hiver: {
    page: "La lessive gelée", ou: "Dans un refuge, près du poêle.", habitant: "ilde",
    efface: "Les draps raides", faible: "corde",
    origine: "Une grande lessive, étendue un matin de gel. On a déménagé avant midi.", geste: "Ils marchent en rang, tout raides, et cherchent un fil.",
    ouverture: ["« Des draps ont frappé », dit le Premier Passeur. « Je leur ai ouvert. »", "« Ils ne plient pas. On est restés debout. C’était long. »"],
    apaise: "Ils sont sur leur fil. À midi, ils ont dégelé. Ils sentent le froid.", reste: "Une corde à linge, avec un drap brodé à ton nom.",
  },
};

/** Ce qui donne envie de rester. Chaque ligne se voit dans le village, et aucune n'attend personne. */
export const CE_QUI_RESTE = [
  "La dernière page est blanche. La saison en cours y dessine la sienne.",
  "Quelqu’un du village a commencé quelque chose. La suite vient toute seule.",
  "Il est arrêté quelque part. On peut aller s’asseoir avec lui.",
  "Des formes grises regardent encore le feu. Elles viendront, ou on ira.",
  "Il reste des noms à trouver, des toits à finir. Et ce chemin derrière le puits.",
];
/** Une scène que l'on n'avait pas jouée, et que la fin a changée. Celle de l'Aube se ferme alors (« !cime:scene.loin »), et celle-ci prend sa place :
    un autre nom, pour que la fin déjà jouée ne change pas après coup. */
export const APRES_COUP = {
  lettrestard: {
    region: "aube", titre: "Les lettres, enfin",
    l1: "Tu poses les trois lettres sur la table. Aurel rougit.",
    l2: "« Ne les lis pas à voix haute. » Isaure les lit à voix haute.",
    donner: "Rester pour écouter", donnerSuite: "Dans la troisième, il dit qu’il rentrera bientôt. Tout le monde regarde Aurel.",
    bruler: "Proposer de les brûler", brulerSuite: "« Oui », dit Aurel. « Non », dit Isaure. Elles sont clouées au mur de la cuisine.",
  },
};
