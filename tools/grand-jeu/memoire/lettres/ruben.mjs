// Ruben : guetteur. Il annonce tout avec un grand sérieux. Il voit loin, et surtout sa fille.
export default {
  id: "ruben",
  mot: `J’annonce : un guetteur, un cor, une longue-vue.

Et Nine, sept ans. Elle a demandé si elle pouvait garder un caillou de votre chemin. C’est déjà fait.`,
  lettres: [
    ["les-faits", "compte-50", "desaccord", false, `Je tiens à rétablir les faits. Tes cinquante séances, je les ai annoncées avant Joren.

J’étais en haut, j’ai sonné. Il a entendu mon cor et il est parti en courant. Il est arrivé aux portes avant le son, parce que le vent était contre moi.

Nous en avons parlé longtemps, puis nous avons partagé un fromage. La prochaine grande nouvelle, nous l’annoncerons ensemble : lui les mots, moi le cor.`, { apres: "joren/annonce" }],
    ["ma-tour", "cumul-montee", "drole", true, `J’annonce : plus de {n} m de montée depuis {mois}.

Je n’ai qu’une tour. J’ai voulu la monter autant de fois qu’il faudrait, pour me rendre compte. À la quatrième, Nine m’a demandé ce que je cherchais.

J’ai répondu : ma longue-vue. C’était elle qui l’avait. Elle regardait une fourmi.`, { si: "tour" }],
    ["ronfler", "vague-casse", "inquiet", false, `La vague du {date} a cassé des choses, et c’était moi le guetteur.

Je l’avais vue sortir du brouillard. J’avais sonné, allumé la lumière de la tour, et compté tout le monde à la porte du refuge. J’avais tout fait, et des planches ont cassé quand même.

La nuit d’après, je suis remonté. Il n’y avait plus de brouillard. J’ai écouté le village ronfler. Ils étaient tous là, et c’est ce que je guette.`, { si: "tour" }],
    ["la-notre", "an-ruben", "tendre", false, `Un an que nous sommes arrivés, Nine et moi. C’était le {date}.

Elle avait des cailloux plein les poches. Elle en a toujours. Pour le reste, elle a grandi : ses manches s’arrêtent avant ses mains.

J’ai choisi la tour pour voir loin. Depuis quelque temps, le soir, je regarde surtout en bas. Il y a une lanterne allumée, et c’est la nôtre.`],
    ["a-l-ouest", "longue-course", "fier", false, `J’annonce : {km} km, le {date}. C’est ta plus longue course.

Je l’ai crié au nord, au sud et à l’est. Du côté ouest, Nine dormait. Je l’ai dit tout bas.`],
    ["sur-la-chaise", "mois-velo", "drole", true, `En {mois} l’an dernier, tu faisais environ {a} km à chaque sortie à vélo. Cette année, {b}.

Pour un guetteur, c’est un vrai problème. J’ai demandé à Tomaz d’ajouter un étage à la tour. Il a dit non. J’ai demandé un demi-étage. Il a apporté une chaise.

Je monte donc sur la chaise.`, { si: "tour" }],
    ["quoi-guetter", "debut", "fier", false, `J’annonce : {n} séances depuis que le puits marche.

En arrivant ici, je me suis demandé ce qu’il y aurait à guetter. La route est vide et le lac est calme. Maintenant, je sais de quel côté regarder.`],
    ["l-echo", "compte-150", "fier", false, `J’annonce : cent cinquante séances.

J’ai sonné du cor, face à la montagne, et j’ai attendu l’écho. Il met un moment à revenir. Nine compte sur ses doigts.

Ce soir-là, il est revenu deux fois. Je guette depuis longtemps et je n’ai pas d’explication. J’ai salué la montagne, à tout hasard.`],
    ["le-lit", "bati-infirmerie", "drole", true, `L’infirmerie est finie depuis le {date}. Solène m’a demandé d’essayer un lit, pour savoir s’il grinçait.

Il ne grince pas. Je l’ai essayé de dix heures à midi. Ensuite, j’ai essayé celui d’à côté, par honnêteté.

Je recommande les deux. Pour ce qui est de guetter, je n’ai rien vu venir de toute la matinée.`, { avec: ["solene"], attendre: 3 }],
  ],
};
