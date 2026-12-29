// Gil : pêcheur. Il parle bas, il écoute, il reconnaît les gens à leur bruit.
export default {
  id: "gil",
  mot: `La barque est à moi. J’espère qu’elle ne gêne pas.

Le lac fait un bruit que je ne connaissais pas. Je reste un peu pour l’écouter.`,
  lettres: [
    ["pas-merci", "retour", "drole", true, `{Jour}, j’étais sur l’eau. J’ai entendu quelque chose et j’ai posé la rame. C’était toi, qui reprenais.

Je reconnais tout le monde au bruit. Joren, c’est deux seaux qui se cognent. Lison, on l’entend avant de la voir. Toi, je ne sais pas l’expliquer, mais je ne me trompe jamais.

J’avais un poisson au bout de la ligne. Je l’ai relâché, pour marquer le coup. Il n’a pas dit merci.`, { avec: ["joren", "lison"] }],
    ["canards", "mois-nage", "drole", true, `En {mois} l’an dernier, tu nageais environ {a} m à chaque fois. Cette année, c’est {b}.

J’ai voulu voir ce que ça faisait. J’ai pris la barque. Le premier chiffre m’a mené à l’île aux sapins. Le deuxième, bien après. Je n’y vais jamais, à cause des canards. Ils ont mauvais caractère.

J’y suis allé quand même. Ils n’ont pas changé.`],
    ["sous-l-eau", "fois-nage", "tendre", false, `Tu as nagé {n} fois depuis {mois}. Je peux donc te parler de quelque chose.

Les gens disent que l’eau est silencieuse. C’est faux, elle est pleine de petits bruits. Seulement, il faut avoir les oreilles dedans.

J’ai essayé d’en parler à Joren. Lui, il connaît l’eau des seaux. Ça me fait plaisir que quelqu’un d’autre sache.`],
    ["trois-fois", "an-gil", "drole", true, `Un an que ma barque est là. Je suis arrivé le {date}. On m’avait demandé combien de temps je restais, et j’avais dit : jusqu’à ce que ça morde.

Ça a mordu trois fois. Je n’en ai parlé à personne.

Garde-le pour toi.`],
    ["moitie-de-banc", "repos", "court", false, `Tu te reposes, ces jours-ci. Le lac aussi, il est tout plat.

J’ai coupé mon pain en deux, et j’ai une moitié de banc.`],
    ["a-quoi", "cumul-heures", "question", false, `Plus de {n} heures de sport depuis {mois}. J’ai dû en passer autant au bout du ponton.

On me demande souvent à quoi je pense, tout ce temps. Au début, je pensais à ce que j’avais à faire. Puis à des gens. Maintenant, il y a des matins où je ne pense à rien, et j’entends les gouttes tomber de la ligne.

Et toi, en bougeant, tu penses à quoi ?`, { choix: [
      ["tout", "À plein de choses", "Tu penses à plein de choses en bougeant, m’as-tu dit. Je t’en donne une de plus : le lac est beau."],
      ["rien", "À rien du tout", "Tu ne penses à rien en bougeant, m’as-tu dit. On est deux. C’est déjà beaucoup."],
    ] }],
    ["plus-petit", "longue-nage", "court", false, `{km} m. Tu n’avais jamais nagé aussi loin.

J’ai regardé le lac un bon moment, après. Il m’a paru plus petit.`],
    ["le-chemin-long", "fois-bateau", "tendre", false, `{N} sorties sur l’eau depuis {mois}. Alors tu connais ça, toi aussi.

On pose le pied par terre, et la terre bouge encore un peu. Ça dure le temps de rentrer. Les gens croient qu’on marche de travers.

Moi, je prends le chemin le plus long, pour que ça dure.`],
    ["la-barque-seche", "nage-retrouvee", "tendre", false, `Tu as repris la natation {jour}, après plusieurs mois.

Quand je remets la barque à l’eau au printemps, elle fuit. Le bois a séché, il y a du jour entre les planches. Je ne répare rien. Je la laisse flotter. Au bout d’un moment, le bois gonfle et tout se referme.

On me demande souvent mon secret. C’est l’eau.`],
  ],
};
