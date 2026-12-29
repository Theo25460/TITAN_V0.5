// Cyprien : marchand, beau parleur. Il estime tout, ne propose jamais rien à acheter, et s’attache sans l’avouer.
export default {
  id: "cyprien",
  mot: `Cyprien, marchand. Étoffes, casseroles, cartes presque exactes.

Je m’installe jusqu’à demain. Après, on verra bien.`,
  lettres: [
    ["deux-mules", "cumul-pied", "drole", true, `Permets-moi une estimation. C’est mon métier.

J’ai additionné tout ce que tu as fait à pied depuis {mois} : plus de {n} km. J’ai voulu vérifier sur ma balance. Elle n’a pas bougé, mais j’aime bien la sortir.

Un marchand ordinaire t’en offrirait deux mules et un tapis. Moi, je ne t’en offre rien, par respect. C’est la première fois de ma carrière.

Si quelqu’un monte à trois mules, viens me voir avant de dire oui.`],
    ["une-adresse", "bati-marche", "tendre", false, `J’ai une adresse ! Le marché est fini.

Pendant vingt ans, j’ai vendu sur une charrette qui grince. Depuis le {date}, j’ai un toit, un comptoir et un clou pour ma veste.

Le premier jour, j’ai tout rangé par prix. Le lendemain, par couleur. Puis Lison a demandé le sel et on l’a cherché à deux jusqu’au soir.

La charrette est garée derrière. Elle ne grince plus, forcément. Certains soirs, je vais la pousser un peu, pour l’entendre.`, { attendre: 8, avec: ["lison"] }],
    ["l-etalage", "sports", "question", false, `{N} sports différents : j’ai fait l’inventaire de tes séances. C’est un bel étalage.

Moi, j’ai vendu des tapis, des casseroles, des cartes fausses et, une fois, un puits qui n’était pas à moi. On m’a souvent demandé de choisir. Je n’ai jamais su répondre.

Et toi, s’il ne fallait en garder qu’un ? Prends ton temps. Moi, ça fait quarante ans que j’y réfléchis.`],
    ["demain", "an-cyprien", "tendre", false, `Un an que je dis que je repars demain. Je suis arrivé le {date}.

J’ai fait mes comptes. J’ai vendu moins ici que partout ailleurs. J’ai beaucoup donné et, plus grave, j’ai oublié de me faire payer. Un marchand sérieux s’en irait.

Je me suis assis pour y réfléchir. Quelqu’un m’a apporté un bol sans me demander si j’avais faim. J’avais faim.`],
    ["la-fenetre", "jour-fixe", "tendre", false, `Le {jour}, c’est ton jour. Presque toutes les semaines, depuis trois mois.

J’observe, c’est la moitié du métier. J’ai connu une boutique qui n’ouvrait qu’un jour sur sept. Les gens faisaient le détour, parce qu’ils savaient lequel.

Le {jour}, maintenant, je mets ma chaise du côté de la route. Je ne vends rien ces heures-là. Je suis très bien.`],
    ["la-balle", "fois-raquette", "question", true, `{N} séances avec une raquette ! J’ai voulu comprendre l’affaire.

On te lance une balle. Tu la renvoies aussitôt. L’autre aussi. Et à la fin, personne ne la garde. Trente ans de commerce, et j’ai toujours gardé ce qu’on me lançait.

Est-ce qu’on peut commencer à mon âge ?`],
  ],
};
