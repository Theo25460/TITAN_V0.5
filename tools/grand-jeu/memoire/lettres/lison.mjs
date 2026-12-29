// Lison : boulangère. Elle rit et s’exclame, et de temps en temps elle avoue quelque chose.
export default {
  id: "lison",
  mot: `Ça sentait le feu, alors je suis entrée ! Il paraît qu’on peut cuire dessus.

Le premier pain est pour toi. Le côté noir, c’est le mien.`,
  lettres: [
    ["four", "bati-four", "drole", true, `Ça y est, j’ai un four ! Un vrai, avec une porte !

Tu l’as fini le {date} et le soir même, j’ai mis six pains dedans. Avant, je cuisais au bord du feu et chaque pain avait un côté noir. Je tournais ce côté-là vers le mur quand quelqu’un entrait. Là, ils sont sortis dorés partout. J’en ai retourné un pour vérifier, puis les cinq autres.

Tomaz a goûté le premier. Il n’a rien dit. Il en a repris deux fois.`, { attendre: 2, avec: ["tomaz"] }],
    ["papier-gras", "seuil-six-mois", "drole", true, `En rangeant la réserve, j’ai retrouvé un papier gras. Dessus, de ma main : « {km} km !!! » Trois points d’exclamation et une trace de beurre.

C’était le {date}, ton premier {km} km. Je l’avais noté pour ne pas l’oublier, et après j’ai oublié le papier. Six mois sous un sac de seigle !

Je l’ai accroché au-dessus du pétrin. Marthe a cru que c’était une recette. Elle m’a demandé combien de temps au four.`, { avec: ["marthe"] }],
    ["pot-vide", "fete-pommes", "desaccord", false, `Marthe t’a écrit pour la cannelle. Je le sais, elle me l’a dit.

J’en ai mis une pincée. Une ! Elle trouvait ses pommes un peu tristes cette année, j’ai voulu aider. J’ai compris trop tard qu’on n’aide pas une pomme de Marthe.

Ce matin, j’ai laissé devant sa porte un pot de compote sans rien dedans que des pommes. Il est revenu vide, et lavé. Je crois que c’est fini. On n’en parlera jamais.`, { avec: ["marthe"], apres: "marthe/cannelle" }],
    ["crepes", "fete-crepes", "recette", true, `Tu as vu le concours de crêpes ! Voici ma pâte.

250 g de farine, quatre œufs, une pincée de sel. Mélange, puis verse un demi-litre de lait, petit à petit : c’est comme ça qu’on évite les grumeaux. Ajoute 50 g de beurre fondu et laisse reposer une heure.

La première est toujours ratée. Mange-la debout, sans témoin. C’est la tradition.`],
    ["seigle", "une-par-semaine", "tendre", false, `Une séance par semaine depuis deux mois ! Ça m’a fait penser à mon pain de seigle.

Je n’en fais qu’une fois par semaine. Les autres jours, personne n’en parle. Mais la veille au soir, il y a toujours quelqu’un qui passe la tête et qui demande si c’est bien pour demain.

Si j’arrêtais un pain, c’est celui-là qu’on viendrait me réclamer.`],
    ["un-qui-reste", "an-lison", "tendre", false, `Un an que je fais du pain ici ! Je suis arrivée le {date}, et je peux bien te l’avouer maintenant.

Le premier mois, j’avais peur que personne ne revienne. Le soir, je comptais les pains qui restaient et je les rangeais vite, pour qu’on ne les voie pas.

Hier, il en restait un. Je l’ai laissé sur la table, bien en vue, et je suis allée me coucher.`],
    ["attends", "ensemble", "question", true, `{N} séances à plusieurs ces deux derniers mois ! J’ai une question.

Vous parlez de quoi ? Moi, quand je cours avec quelqu’un, je n’arrive à dire que « attends ».`],
    ["main-libre", "debut", "court", false, `Déjà {n} séances ! Je voulais t’écrire à la première, mais j’avais de la pâte jusqu’aux coudes. Après aussi.

J’ai enfin une main libre. Alors bonjour, et bienvenue.`],
  ],
};
