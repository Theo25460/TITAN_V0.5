// Basile : aubergiste, grosse voix. Ses histoires grossissent, ses silences aussi. Jamais d’alcool.
export default {
  id: "basile",
  mot: `Vous êtes combien ? Bon. Je sors la grande marmite.

Et une chaise de plus. On ne sait jamais.`,
  lettres: [
    ["debout", "an-basile", "tendre", false, `Un an que je tiens l’auberge. Le premier soir, le {date}, j’avais trois couverts et vingt chaises.

J’ai fait du bruit avec les casseroles, pour qu’on croie qu’il y avait du monde.

Hier, tout était pris. J’ai mangé debout, contre la porte de la cuisine, avec une assiette que je tenais à la main. Je ne sais plus ce qu’il y avait dedans. J’espère que c’était bon.`],
    ["la-riviere", "longue-velo", "drole", true, `{km} km à vélo, ta plus longue sortie ! Je l’ai racontée hier soir à l’auberge.

J’avoue que j’en ai ajouté un peu. Au dessert, tu traversais une rivière à la nage en portant ton vélo. Ruben a voulu savoir laquelle. J’ai resservi de la soupe.

Le vrai chiffre me plaît beaucoup aussi. Je le garde pour les gens sérieux.`],
    ["pommes-de-terre", "fete-table", "recette", false, `La grande table est rangée. On m’a demandé trois fois la salade de pommes de terre, alors voilà.

Un kilo de pommes de terre, cuites avec la peau dans l’eau salée. Épluche-les chaudes, coupe-les, et verse tout de suite trois cuillères de vinaigre. C’est là que tout se joue : froides, elles ne le boivent plus. Ensuite de l’huile, de la moutarde, une échalote, du persil.

On la mange tiède. Le lendemain, elle est encore meilleure.`, { attendre: 2 }],
    ["l-ardoise", "semaines", "fier", false, `Sur mon ardoise, j’ai tracé {n} barres : une pour chaque semaine où tu as bougé depuis le début. On m’a donné le compte, je l’ai recopié.

D’habitude, une ardoise, c’est ce que les gens me doivent. Je l’efface quand c’est réglé.

Celle-là, je ne sais pas quand je suis censé l’effacer. Je l’ai mise en haut, là où le torchon ne va pas.`],
    ["ta-place", "seize", "question", false, `Nous voilà seize au village. J’ai compté seize bols et seize chaises, et pour une fois, ça tombait juste.

J’ai donc rangé celle que j’ajoute toujours, au cas où. Je suis allé jusqu’à la réserve. Puis je suis revenu la remettre.

Dis-moi : tu t’assieds plutôt près de la porte, ou près de la marmite ?`, { choix: [
      ["porte", "Près de la porte", "Ta place est près de la porte, comme tu m’as dit. J’ai bouché le courant d’air."],
      ["marmite", "Près de la marmite", "Ta place est près de la marmite, comme tu m’as dit. C’est aussi la mienne, on se serrera."],
    ] }],
    ["un-couvert", "retour", "court", true, `J’ai su pour ta séance de {jour}. J’ai mis un couvert de plus.

Il y a de la soupe et du fromage. Personne ne te posera de questions. Moi si, mais au dessert.`],
    ["la-nappe", "ensemble", "tendre", false, `{N} séances à plusieurs en deux mois.

À l’auberge, je sais quand une table se connaît bien. Au début, ils se passent le sel en disant s’il te plaît. Plus tard, ils le prennent dans l’assiette du voisin.

Je n’écoute pas ce qu’on se dit. Je regarde la nappe, quand ils sont partis. Les belles soirées, elle est bonne à laver.`],
    ["le-tour-de-la-salle", "fois-multi", "drole", true, `{N} séances avec plusieurs sports à la suite ! À l’auberge, ça s’appelle une entrée, un plat et un dessert.

J’ai voulu essayer. J’ai mangé la soupe, je me suis levé, j’ai fait le tour de la salle en courant, et je suis revenu pour le fromage.

Au troisième tour, on m’a apporté l’addition. À moi. Dans mon auberge.`],
    ["la-soupe-de-deux-heures", "midi", "tendre", false, `Tes séances, c’est souvent à l’heure du déjeuner. Je suis aubergiste, j’ai dû m’asseoir.

À midi, chez moi, on noue sa serviette et on ne parle plus. Alors j’ai réfléchi, et j’ai inventé la soupe de deux heures. C’est celle de midi, qui a attendu. Elle est meilleure.

Il y en a toujours un bol sous une assiette. On sait que c’est le tien.`],
    ["jour-de-fermeture", "repos", "drole", true, `Tu te reposes, ces jours-ci. J’ai voulu faire pareil. J’ai fermé l’auberge.

À dix heures, j’avais recompté les cuillères. À onze heures, j’ai mis mon tablier, juste pour voir. À midi, il y avait une omelette pour neuf.

J’espère que tu t’y prends mieux que moi.`],
  ],
};
