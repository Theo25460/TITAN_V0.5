// Odile : messagère. Elle marche beaucoup et s’intéresse aux gens plus qu’aux chiffres. Des pommes dans les poches.
export default {
  id: "odile",
  mot: `Je ne fais que passer. J’ai une pomme, une lettre pour quelqu’un d’autre, et mal nulle part.

S’il reste de la soupe, je peux passer lentement.`,
  lettres: [
    ["pommiers", "cumul-velo", "tendre", false, `Tu as fait plus de {n} km à vélo depuis {mois}. C’est plus que ma tournée.

Moi, je la fais à pied, avec le sac. Je connais chaque banc et chaque chien. Toi, tu dois passer trop vite pour qu’ils aient le temps d’aboyer.

Si un jour tu t’arrêtes, regarde derrière les murs, du côté du soleil. Il y a souvent un pommier. À vélo, on doit voir par-dessus.`],
    ["la-pluie", "an-odile", "tendre", false, `Il y a un an, le {date}, j’étais de passage.

On m’a proposé une assiette, puis un lit. Le lendemain, il pleuvait. Depuis, quand on me demande, je dis que j’attends que ça se calme.

Il a fait beau tout le mois. Personne ne me l’a fait remarquer. Ils sont gentils, ici.`],
    ["bonne-porte", "velo-retrouve", "tendre", false, `Tu as repris le vélo {jour}, après plusieurs mois.

Chez les messagers, on garde les lettres qu’on n’a pas pu remettre. J’en avais une depuis longtemps, la maison était vide. Je l’ai ressortie du sac ce matin et j’ai retenté ma chance.

Il y avait de la lumière. La dame l’a lue sur le pas de la porte. Elle a dit : « Elle arrive très bien. »`],
    ["volets", "soir", "tendre", false, `Tes séances, c’est souvent après vingt heures.

C’est l’heure où je rentre de tournée, d’un village à l’autre. Les volets se ferment les uns après les autres, et il y a une odeur de soupe à chaque porte, jamais la même.

Ça me fait plaisir de savoir que je ne suis pas la dernière à rentrer.`],
    ["flaques", "fois-marche", "drole", true, `Tu as marché {n} fois depuis {mois}. J’ai demandé aux portes ce qu’on en pensait.

Marthe dit que c’est bon pour les idées. Joren dit que c’est mauvais pour les seaux. Nine demande si tu as marché dans des flaques.

C’est la seule vraie question, je trouve. J’ai répondu que oui, sûrement, et elle a eu l’air soulagée.`, { avec: ["nine"] }],
    ["pommes-four", "automne", "recette", false, `C’est l’automne et j’ai onze pommes dans les poches. Voilà ce que j’en fais.

Creuse le cœur. Mets à la place une noix de beurre, une cuillère de miel, quelques noisettes. Au four, quarante minutes, à 180 °C. La peau se fend, c’est normal. Mange-les tièdes.

Garde les pépins. Moi, je les sème au bord des routes. J’ai déjà revu trois arbres.`],
    ["ah-oui", "habitude-velo", "fier", false, `Le {date}, ta première sortie de {km} km à vélo, c’était une grande nouvelle. Depuis, il y en a eu {n} autres.

Une grande nouvelle, on pose ses outils pour l’entendre. Hier, j’ai dit au puits que tu avais encore roulé loin. On m’a répondu : « Ah oui, bien sûr », sans lever la tête.

J’en étais fière tout le reste de la journée.`],
    ["la-mousse", "fois-rando", "tendre", false, `Tu as fait {n} randonnées depuis {mois}. Moi, en tournée, je prends la route. Mais quand rien ne presse dans le sac, je prends le sentier.

L’autre jour, j’ai trouvé un coin de mousse où quelqu’un s’était assis. Elle n’était pas encore relevée.

J’ai fait comme si c’était toi. Je me suis assise à côté.`],
  ],
};
