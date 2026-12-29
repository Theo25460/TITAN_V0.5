// Isaure : sèche et tendre. Elle constate. Ni « bravo », ni « il faut », ni point d’exclamation. C’est elle aussi qui écrit le bilan du mois.
export default {
  id: "isaure",
  mot: `Il y a un puits, un feu et de la soupe.

Le reste est à refaire. On n’est pas pressés.`,
  lettres: [
    ["barriere", "retour", "tendre", false, `Tu as repris {jour}. Je l’ai su au bruit de la barrière.

Ta place est du côté où la fumée ne va pas. Viens quand tu veux.`],
    ["couvercle", "an-village", "tendre", false, `Il y a un an, il n’y avait ici qu’un puits cassé et moi.

Je parlais au feu. Il répondait peu. Je faisais de la soupe pour deux, par habitude, et je finissais l’autre bol le lendemain.

Hier, il n’y avait plus assez de bols. J’ai mangé dans le couvercle, debout, contre le mur. Quelqu’un racontait une histoire que je connaissais déjà. Je l’ai écoutée jusqu’au bout.`],
    ["trois-pas", "vague-casse", "inquiet", false, `Les ombres sont passées le {date}. Elles ont cassé des choses, et ça se répare.

Au refuge, j’étais près de la porte. Par la fente, je voyais mon feu. Toute la vague est passée à côté, sauf une ombre, plus petite. Elle s’est arrêtée à trois pas. Elle n’a rien touché.

Je crois qu’elle avait froid. La prochaine fois, je mettrai une bûche de plus avant de partir.`],
    ["chaise-route", "longue-marche", "fier", false, `{km} km à pied, le {date}. C’est ta plus longue marche.

J’ai été éclaireuse. Quand on rentre de loin, on a encore le bruit des pas dans les oreilles et aucune envie de répondre aux questions. Alors je n’en pose pas.

J’ai mis de l’eau à chauffer et une chaise face à la route. De là, on voit bien d’où on vient.`],
    ["poireaux", "fete-soupe", "recette", false, `Depuis la longue soupe, on me demande ma recette. La voici, pour toi seulement.

Deux poireaux, trois pommes de terre, une carotte. Fais fondre les poireaux dans du beurre, dix minutes, doucement. Ajoute le reste en morceaux, puis de l’eau, deux doigts au-dessus. Du sel. Vingt-cinq minutes. Écrase à la fourchette, pas trop.

Je ne l’ai jamais écrite avant. Elle est à toi.`, { attendre: 1 }],
    ["tour-du-village", "une-par-semaine", "fier", false, `Une séance par semaine, et ça fait deux mois.

Moi, une fois par semaine, je fais le tour du village. Je regarde les portes, le bois, le puits. Ça prend une heure.

Le reste de la semaine, je dors bien.`],
    ["la-lumiere", "debut", "tendre", false, `{N} séances depuis que le puits marche.

J’ai été éclaireuse. Quand quelqu’un prend une nouvelle route, on ne lui demande pas jusqu’où. On laisse une lumière allumée, et on garde la soupe au chaud.

La lumière est là. La soupe aussi. Prends ton temps.`],
    ["samedi", "weekend", "tendre", false, `Tes séances, c’est surtout le samedi et le dimanche.

Toute la semaine, les gens posent leurs affaires sur le tronc près du feu. Des paniers, un manteau, une fois un chou. Le vendredi soir, tout disparaît, et il y a une place.

Je n’ai rien demandé à personne. Je crois qu’ils se sont mis d’accord.`],
    ["qui-s-en-souvient", "premiere-deux-ans", "tendre", false, `Il y a deux ans, le {date}, tu faisais ta première séance ici.

Hier, à table, j’ai demandé qui s’en souvenait. Tout le monde a levé la main.

La plupart n’étaient pas encore arrivés. Je leur ai tant raconté ce jour-là qu’ils croient l’avoir vu. Je n’ai rien dit. Ils le racontent mieux que moi.`],
    ["la-louche", "grande-ombre", "tendre", false, `La grande ombre est passée le {date}. Quand on a rouvert le refuge, personne n’avait envie de rentrer chez soi.

On s’est assis autour du feu, serrés, sans beaucoup parler. Quelqu’un a repris de la soupe. Puis quelqu’un d’autre. À la fin, il ne restait que le fond de la marmite, et on se disputait la louche.

C’est là que j’ai su que c’était fini.`],
    ["la-carotte", "bati-ecurie", "tendre", false, `L’écurie est finie depuis le {date}. Avant, l’âne dormait contre mon mur. Je l’entendais respirer à travers les planches.

Maintenant, c’est très silencieux. J’ai mis deux nuits à comprendre ce qui me manquait.

Hier soir, tard, je lui ai porté une carotte. Je suis restée un moment. Je n’en ai pas parlé à Joren.`, { attendre: 4 }],
  ],
};
