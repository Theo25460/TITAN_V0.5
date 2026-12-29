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

Réponds vite. Papa va ranger l’encre.`],
    ["courage", "geant", "tendre", false, `C’est Nine. Le géant est parti. Moi j’ai pas eu peur.

Papa a sonné et tout le monde a couru. Marthe m’a prise par la main, très fort. Sa main tremblait. Alors je lui ai prêté mon caillou, celui qui s’appelle Courage.

Elle l’a encore. Je vais pas lui redemander.`, { avec: ["marthe"] }],
    ["une-vache", "fois-muscu", "question", true, `C’est Nine. Tu as fait {n} fois de la musculation.

Est-ce que tu peux porter une poule ? Et un veau ? Et papa ? Et une vache ?

Marthe dit que pour la vache, on demande d’abord à la vache.`, { avec: ["marthe"] }],
  ],
};
