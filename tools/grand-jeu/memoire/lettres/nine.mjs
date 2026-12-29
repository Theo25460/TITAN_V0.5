// Nine, sept ans. Elle dicte à son père, puis elle écrit seule quand Anselme lui a appris (moment nine-5). Drôle et sérieuse, jamais mièvre.
export default {
  id: "nine",
  mot: `Moi c’est Nine, et ça c’est mon papa. C’est lui qui écrit.

J’ai choisi un caillou ici. Il s’appelle Ici.`,
  lettres: [
    ["cinquante-cailloux", "compte-50", "drole", true, `C’est Nine. C’est papa qui écrit parce que moi, je fais les N à l’envers.

Tu as fait cinquante séances. J’ai voulu mettre un caillou pour chaque. J’en avais trente-deux. Alors j’ai mis aussi des boutons, deux noix et une dent. La dent est à moi, tu me la rendras.

Papa dit qu’il en manque un. C’est parce qu’il a marché dessus.

Voilà, c’est fini. Non, ça, tu l’écris pas.`],
    ["semelle", "semaines", "drole", true, `Bonjour c’est Nine et j’écris SEULE.

Anselme dit qu’on commence par la date. J’ai oublié de demander c’est quand.

Toi tu as bougé {n} semaines depuis le début. J’ai écrit le mot semaine {n} fois pour voir si c’était long. C’est long. À la fin j’écrivais semelle.

J’ai plus de place alors au rev`, { avec: ["anselme"], si: "nine-ecrit" }],
    ["bernard", "arbre", "drole", true, `C’est Nine, et papa écrit. L’arbre de la place a une nouvelle branche !

C’est moi qui l’ai vue la première. Je lui ai donné un nom : Bernard. Tomaz a demandé qui s’appelait Bernard, l’arbre ou la branche.

C’est la branche. L’arbre, il a déjà un nom, mais il ne veut pas le dire.`, { attendre: 2 }],
    ["une-botte", "longue-nage", "question", true, `C’est Nine. Tu as nagé {km} m, c’est ton plus loin !

Est-ce que tu ouvres les yeux sous l’eau ? Moi oui. J’ai vu une botte.

C’est important, parce que Papa dit que c’était un poisson.`, { choix: [
      ["ouverts", "Ouverts", "Tu ouvres les yeux sous l’eau, tu l’as dit ! Si tu vois la botte, elle est à moi."],
      ["fermes", "Fermés", "Tu fermes les yeux sous l’eau, tu l’as dit. C’est pas grave, je te dirai ce qu’il y a."],
    ] }],
    ["courage", "grande-ombre", "tendre", false, `C’est Nine. La grande ombre est partie. Moi j’ai pas eu peur.

Dans le refuge, il fait noir et tout le monde chuchote. Marthe me tenait la main, très fort. Sa main tremblait. Alors je lui ai prêté mon caillou, celui qui s’appelle Courage.

Elle l’a encore. Je vais pas lui redemander.`, { avec: ["marthe"] }],
    ["une-vache", "fois-muscu", "drole", true, `C’est Nine. Tu as fait {n} fois de la musculation.

J’ai fait la liste de ce que tu peux porter, je crois. Une poule, facile. Un veau. Papa. Et une vache, mais pas longtemps.

Marthe dit que pour la vache, on demande d’abord à la vache.`, { avec: ["marthe"] }],
    ["un-chapeau", "debut", "drole", true, `C’est Nine. C’est papa qui tient la plume.

Il dit que tu as fait {n} séances depuis que le puits marche. J’ai demandé si c’était beaucoup. Il a dit que c’était un début. J’ai demandé combien ça dure, un début. Il réfléchit encore.

Moi, j’ai fait ton portrait dans la terre, avec un bâton. J’ai pas su pour les cheveux, alors tu as un chapeau.`, { si: "peu-de-seances" }],
    ["les-plumes", "fois-badminton", "drole", true, `C’est Nine. Tu as joué {n} fois au badminton, et papa dit que la balle a des plumes.

J’ai demandé à qui elles étaient. Il ne sait pas. Alors j’ai cherché un oiseau pour lui demander. Il est parti avant la fin de la question.

C’est louche.`],
    ["ma-pierre", "rempart-pierre", "tendre", false, `C’est Nine. Le rempart est en pierre, maintenant !

J’ai choisi la mienne. Elle est tout en bas, près de la porte, elle ressemble à un pain. Lison dit que non, mais elle a pas bien regardé.

La tienne est juste à côté. Elle est plate. Comme ça, si tu as quelque chose dans les mains, tu peux le poser.`, { avec: ["lison"] }],
    ["des-cheveux", "an-nine", "drole", true, `C’est Nine. Ça fait un an que je suis au village, alors papa m’a laissée monter tout en haut de la tour !

De là-haut, les gens ont plus de jambes. Ils ont juste des cheveux. Marthe, c’est un chapeau. J’ai crié bonjour, et tout le monde a cherché par terre.

Maintenant, je sais pourquoi papa trébuche. En bas, c’est plein de pieds.`, { si: "tour" }],
  ],
};
