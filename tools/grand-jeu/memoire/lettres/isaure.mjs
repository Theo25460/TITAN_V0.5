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
    ["trois-pas", "efface-casse", "inquiet", false, `Un Effacé est passé le {date}. Il a cassé des choses, et ça se répare.

Ce qui m’est resté, c’est après. Il s’est arrêté devant mon feu, à trois pas. Il a regardé un bon moment. Je n’ai pas bougé, lui non plus.

Je crois qu’il avait froid. La prochaine fois, je mettrai une bûche de plus.`, { attendre: 2 }],
    ["chaise-route", "longue-marche", "fier", false, `{km} km à pied, le {date}. C’est ta plus longue marche.

J’ai été éclaireuse. Quand on rentre de loin, on a encore le bruit des pas dans les oreilles et aucune envie de répondre aux questions. Alors je n’en pose pas.

J’ai mis de l’eau à chauffer et une chaise face à la route. De là, on voit bien d’où on vient.`],
    ["poireaux", "fete-soupe", "recette", false, `Depuis la longue soupe, on me demande ma recette. La voici, pour toi seulement.

Deux poireaux, trois pommes de terre, une carotte. Fais fondre les poireaux dans du beurre, dix minutes, doucement. Ajoute le reste en morceaux, puis de l’eau, deux doigts au-dessus. Du sel. Vingt-cinq minutes. Écrase à la fourchette, pas trop.

Je ne l’ai jamais écrite avant. Elle est à toi.`, { attendre: 1 }],
    ["tour-du-village", "une-par-semaine", "fier", false, `Une séance par semaine, et ça fait deux mois.

Moi, une fois par semaine, je fais le tour du village. Je regarde les portes, le bois, le puits. Ça prend une heure.

Le reste de la semaine, je dors bien.`],
  ],
};
