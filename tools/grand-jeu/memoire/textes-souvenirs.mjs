/* Les titres et les phrases des souvenirs. Une page doit rester belle relue seule, sans connaître personne : on y voit une scène, jamais une explication.
   Rien ici ne parle du corps, de la santé ni d'un lieu réel. Aucun nombre n'est écrit à la main : ceux qui changent sont entre accolades. */
export const PREMIER_JOUR = ["Le premier jour", "Un feu, un puits, et Isaure qui fait de la place sur le banc."];
/** L'arrivée de chacun : le titre, la phrase. Joren est là dès le premier jour, avec Isaure. */
export const ARRIVE = {
  isaure: PREMIER_JOUR, joren: ["Joren pose ses seaux", "Il venait dire bonjour. Il n’est pas reparti."],
  marthe: ["Marthe sort ses graines", "Elle a regardé la terre avant de regarder les gens."],
  lison: ["Lison arrive", "Elle a demandé si on pouvait cuire sur le feu. On pouvait."],
  tomaz: ["Tomaz arrive", "Il a dit bonjour, puis il a posé une poutre. C’était tout son bagage."],
  ruben: ["Ruben et Nine arrivent", "Il a choisi le point le plus haut. Elle a choisi un caillou."], nine: ["Nine arrive", "Elle a choisi un caillou."],
  thais: ["Thaïs arrive", "On l’a entendue de loin : elle traînait une enclume."],
  odile: ["Odile arrive", "Elle ne faisait que passer. Elle a demandé s’il restait de la soupe."],
  solene: ["Solène arrive", "Elle suivait une odeur de menthe."],
  cyprien: ["Cyprien arrive", "Une charrette qui grince, et quelqu’un dessus qui salue tout le monde."],
  sacha: ["Sacha arrive", "On a vu une lanterne avancer toute seule dans le noir."],
  basile: ["Basile arrive", "Il a demandé combien on était. Il a sorti une marmite plus grande."],
  gil: ["Gil arrive", "Un matin, il y avait une barque au bord de l’eau, et quelqu’un qui dormait dedans."],
  maia: ["Maïa arrive", "On a d’abord entendu l’air. Elle est venue après."],
  anselme: ["Anselme arrive", "Il a demandé qui avait réparé le puits, et il a ouvert un cahier."],
};
/** Un bâtiment fini : premier, deuxième, troisième niveau. */
export const BATI = {
  tour: [["La tour est debout", "On monte y voir la route. On redescend pour la soupe."], ["La tour prend un étage", "De là-haut, on compte les cheminées."], ["La tour est finie", "On voit venir la pluie, et aussi les amis."]],
  remparts: [["Le premier rempart", "Des pieux bien droits et une porte de planches. C’est chez nous, de ce côté-là."], ["Le rempart passe à la pierre", "Aux deux angles, on a gardé les vieux pieux. La pierre avait manqué."], ["Le rempart est fini", "Quelqu’un a déjà posé un pot de fleurs dessus."]],
  auberge: [["L’auberge ouvre", "Un toit de chaume, deux tables dehors, et déjà quelqu’un qui demande ce qu’on mange."], ["L’auberge s’agrandit", "On a poussé le mur. Les histoires aussi ont pris de la place."], ["L’auberge est finie", "Il y a de la lumière jusque tard."]],
  ecurie: [["L’écurie est debout", "L’âne a regardé la porte longtemps avant d’entrer."], ["L’écurie s’agrandit", "Il y a de la place pour qui viendrait."], ["L’écurie est finie", "Le matin, ça sent la paille et le pain."]],
  renard: [["Une tanière pour le renard", "Il a fait semblant de ne pas la voir. Le lendemain, il dormait dedans."], ["La tanière a grandi", "Le renard en a fait le tour, comme si c’était normal."], ["La tanière est finie", "Certains soirs, on voit deux oreilles dépasser tout en haut."]],
  forge: [["La forge est debout", "Thaïs a déjà donné un prénom à l’enclume."], ["La forge s’agrandit", "On l’entend jusqu’au bout du pré."], ["La forge est finie", "Le soir, elle reste rouge longtemps."]],
  infirmerie: [["L’infirmerie ouvre", "Trois lits, des bocaux, et de la menthe partout."], ["L’infirmerie s’agrandit", "Il y a maintenant plus de tasses que de bocaux."], ["L’infirmerie est finie", "On y vient surtout pour parler."]],
  marche: [["Le marché ouvre", "Le sel est resté introuvable jusqu’au soir."], ["Le marché s’agrandit", "Il y a une allée de plus, et on s’y perd volontiers."], ["Le marché est fini", "On vient acheter du fil. On repart deux heures après."]],
  four: [["Le four est prêt", "Six pains, dorés de tous les côtés."]],
  moulin: [["Le moulin tourne", "Il tourne même quand personne ne regarde."]],
  scene: [["La scène est montée", "Personne n’osait monter dessus le premier."]],
};
export const HUITIEME = "C’est le {rang} bâtiment. On commence à pouvoir s’y perdre.";
export const RANGS = { 6: "sixième", 7: "septième", 8: "huitième", 9: "neuvième", 10: "dixième", 11: "onzième" };
export const COMPLET = ["Tout est bâti", "Quelqu’un balayait des copeaux. Quelqu’un d’autre demandait ce qu’on mangeait."];
/** Les vagues d’ombres : la première, puis la première que mène une grande ombre. */
export const ATTAQUE = {
  tient: ["La première vague d’ombres", "Elle est sortie du brouillard. On a attendu au refuge, et le rempart a tenu."], tientSans: ["La première vague d’ombres", "Elle est sortie du brouillard. On a attendu au refuge, et rien n’a cassé."],
  casse: ["La première vague d’ombres", "Elle est sortie du brouillard. On a attendu au refuge, puis tout le monde a pris un marteau."],
  geant: ["La grande ombre", "Toute une vague la suivait. Au refuge, on s’est comptés trois fois. On était tous là."],
};
/** Une année de plus. {n} : combien de personnes vivent ici. */
export const AN = [["Un an", "Il y a un an, il n’y avait ici qu’un puits cassé. Aujourd’hui, {n} personnes viennent y boire."], ["Deux ans", "Personne ne se souvient du silence."], ["Trois ans", "Les enfants des premières graines font de l’ombre."], ["Quatre ans", "On ne dit plus « le village ». On dit « chez nous »."]];
export const SAISON = { hiver: "C’est l’hiver", printemps: "C’est le printemps", ete: "C’est l’été", automne: "C’est l’automne" };
/** Ce que le temps a fait tout seul (../progression/annee.mjs). Le texte vient de là ; ici, le titre. */
export const TEMPS = {
  sentier: "Un sentier", mousse: "De la mousse sur le puits", "arbre-1": "Une branche de plus", nid: "Un nid", lierre: "Du lierre", "arbre-2": "De l’ombre", volets: "La couleur des portes", "taille-1": "Il manque un doigt", verger: "Un petit verger",
  banc: "Deux creux dans le banc", abeilles: "Des abeilles", "arbre-3": "Les premiers fruits", "taille-2": "Nine touche la corde", "famille-renard": "D’autres renards", "chemin-lac": "Une vraie route",
};
/** Le titre des six moments de vie de chacun ; la phrase est celle du moment (../progression/habitants.mjs). */
export const MOMENT = {
  isaure: ["Deux bols", "La route", "Le deuxième bol", "Une lettre", "La porte ouverte", "Garder le feu"], joren: ["Les seaux", "Le mauvais rang", "Le pain de Lison", "Une nouvelle toute fraîche", "Le seau perdu", "La bonne date"],
  marthe: ["Le rouge-gorge", "Des pommes contre du pain", "Une rangée de plus", "La menthe partagée", "Le rang de Nine", "Un banc au potager"], lison: ["Le premier pain", "Un pain gardé au chaud", "Un vrai four", "Le pain en forme de village", "Vingt pains", "Le pain de Nine"],
  tomaz: ["Une bonne poutre", "Une marque", "Le clou tordu", "Les bras ouverts", "« Merci. »", "Son bois, son fer"], thais: ["L’enclume", "Le seau au poisson", "Sans un mot", "La louche", "La clé", "En mesure"],
  odile: ["Le fond des poches", "Des graines d’ailleurs", "Bon voyage, à midi", "Une chambre", "Après la pluie", "Le sac d’Odile"], solene: ["L’odeur de la menthe", "Par politesse", "Se taire à deux", "Les grimaces de Sacha", "De l’eau chaude", "Le fil rouge"],
  cyprien: ["Le plus beau", "Le prix du pain", "Un pari perdu", "La fausse carte", "L’enclume de poche", "Contre des cailloux"], sacha: ["De travers", "La lanterne", "Un jeu sans règles", "Pour rien", "Presque une minute", "Laisser gagner"],
  basile: ["Une chaise de plus", "Deux soupes", "L’assiette", "Une histoire d’étoiles", "Le torchon", "Les premiers menus"], ruben: ["La barque au loin", "Le nuage", "Endormi debout", "Un caillou là-haut", "La pluie", "Descendre pour la soupe"],
  nine: ["Des cailloux", "Le caillou planté", "La taille de Nine", "Un marteau de poche", "Écrire son nom", "Une marque plus haute"], gil: ["À demain", "Parler d’eau", "Écouter le lac", "Le poisson de demain", "Des algues", "Deux places dans la barque"],
  maia: ["La note du seau", "Danser lentement", "Pour le lac", "D’en haut et d’en bas", "Un air ancien", "L’air du village"], anselme: ["Les lunettes", "Deux souvenirs", "Dans la farine", "Un nom sur le mur", "Le secret de Tomaz", "Depuis le puits"],
};

/** La même arrivée, quand la page a déjà le titre d'un grand jour de sport. */
export const AUSSI = {
  marthe: "Marthe est arrivée. Elle a regardé la terre avant de regarder les gens.", lison: "Lison est arrivée. Elle a demandé si on pouvait cuire sur le feu.", tomaz: "Tomaz est arrivé. Il a posé une poutre.",
  ruben: "Ruben et Nine sont arrivés. Il a choisi le point le plus haut, elle a choisi un caillou.", nine: "Nine est arrivée. Elle a choisi un caillou.", thais: "Thaïs est arrivée. Elle traînait une enclume.",
  odile: "Odile est arrivée. Elle a demandé s’il restait de la soupe.", solene: "Solène est arrivée. Elle suivait une odeur de menthe.", cyprien: "Cyprien est arrivé, sur une charrette qui grince.",
  sacha: "une lanterne a avancé toute seule dans le noir. C’était Sacha.", basile: "Basile est arrivé. Il a sorti une marmite plus grande.", gil: "Gil est arrivé. Il dormait dans sa barque.",
  maia: "Maïa est arrivée. On avait entendu sa musique avant.", anselme: "Anselme est arrivé. Il a demandé qui avait réparé le puits.",
};

/* ---------------------------------------------------------------- le sport */
const FEM = { course: "course", marche: "marche", velo: "sortie à vélo", natation: "nage" };
const EN = { course: "en courant", marche: "en marchant", velo: "à vélo", natation: "à la nage" };
const PREMIERE = { course: "Une première course", marche: "Une première marche", velo: "Une première sortie à vélo", natation: "Une première nage", muscu: "Une première séance de musculation", yoga: "Une première séance de yoga", danse: "Une première séance de danse", grimpe: "Une première séance d’escalade" };
const NOUVELLE = { course: "La première course", marche: "La première marche", velo: "La première sortie à vélo", natation: "La première nage" };
const maj = (t) => t[0].toUpperCase() + t.slice(1), min = (t) => t[0].toLowerCase() + t.slice(1);
/** À tour de rôle : la deuxième « plus longue course » n'a pas la phrase de la première. */
const tour = (k, ...l) => l[k % l.length];
/** k : la combien de ce genre. Rend [titre, phrase, la même chose quand le village a le titre (« Le même jour, … ») ou null, ce qui reste devant une phrase du village]. */
export const SPORT = {
  premiere: () => ["Ta première séance", "Le feu était déjà allumé.", "ta première séance."],
  compte: ({ nombre, date, k }) => [`${nombre} séances`, tour(k, `La toute première, c’était le ${date}.`, `Tout a commencé le ${date}, sans faire de bruit.`, `Il y a eu le ${date}. Et puis toutes les autres.`, `Depuis le ${date}, chacune a laissé quelque chose ici.`, `La première date du ${date}. Celle-ci lui ressemble un peu.`), null],
  retour: ({ k }) => ["Te revoilà", tour(k, "Quelqu’un a poussé le banc pour te faire de la place.", "Il restait de la soupe, comme par hasard.", "Ta chaise n’avait pas bougé."), "tu reprenais. On avait gardé ta place."],
  "nouveau-sport": ({ famille, jour, k }) => [PREMIERE[famille] || "Un sport tout neuf", tour(k, `C’était un ${jour}. On a ouvert une page exprès.`, `Un ${jour}. On ne savait pas encore ce que ça donnerait.`, `Un ${jour}, juste pour voir.`), PREMIERE[famille] ? `${min(PREMIERE[famille])}.` : "un sport tout neuf."],
  seuil: ({ famille, seuil, valeur, jour }) => { const x = { course: `ton premier ${seuil} km`, marche: `ta première marche de ${seuil} km`, velo: `ta première sortie de ${seuil} km à vélo`, natation: `tes premiers ${seuil} m à la nage` }[famille]; return [maj(x), `${valeur} exactement, un ${jour}.`, `${x}.`]; },
  "plus-loin": ({ famille, valeur, jour, k }) => [`${valeur} ${EN[famille]}`, `Un ${jour}, ta plus longue ${FEM[famille]} jusque-là. ${tour(k, "On avait laissé une lanterne allumée.", "On en a parlé jusqu’au dessert.", "Il restait du pain, et on l’avait gardé.", "La route avait l’air plus courte, au retour.", "Quelqu’un a voulu voir ça sur une carte.", "Le banc n’a jamais semblé aussi bon.", "Tout le monde a demandé comment c’était, là-bas.", "Personne n’a rien dit, mais on a sorti le fromage.", "Le soir, on t’a laissé le meilleur bout du banc.", "On a voulu savoir ce qu’il y avait au bout.", "La soupe avait attendu au chaud.", "Quelqu’un avait compté les virages. Pas toi.")}`, `ta plus longue ${FEM[famille]} : ${valeur}.`, `Ta plus longue ${FEM[famille]} jusque-là.`],
  "plus-lourd": ({ valeur, jour, k }) => [`${valeur} soulevés`, `Un ${jour}, ta plus grosse charge jusque-là. ${tour(k, "Le sol n’a rien dit.", "Une poutre s’est sentie légère.", "Reposée tout doucement.", "Même l’enclume a regardé.", "Deux personnes ont essayé de soulever pareil. Elles se sont assises.", "On a pesé Joren et ses deux seaux, pour comparer.", "Un petit bruit sourd, puis le calme.")}`, `ta plus grosse charge : ${valeur}.`, "Ta plus grosse charge jusque-là."],
  "plus-haut": ({ valeur, jour, k }) => [`${valeur} de montée`, `Un ${jour}, ta plus grande montée jusque-là. ${tour(k, "Et puis la descente.", "De là-haut, on devait tout voir.", "Le vent était du voyage.")}`, `ta plus grande montée : ${valeur}.`, "Ta plus grande montée jusque-là."],
  cap: ({ quoi, valeur, mois, k }) => [`${valeur} ${quoi}`, tour(k, `En tout, depuis ${mois}. Sans se presser.`, `Depuis ${mois}, un bout de chemin après l’autre.`, `Tout ça depuis ${mois}. Bout à bout, ça ferait une belle route.`, `Depuis ${mois}. On a cherché sur une carte : ça dépasse.`, `Depuis ${mois}. Personne ne l’a vu passer, sauf la route.`), `${valeur} ${quoi} en tout, depuis ${mois}.`],
  semaines: ({ nombre, k }) => [`${nombre} semaines`, tour(k, "C’est le nombre de semaines où tu as bougé. Pas forcément de suite.", "Autant de semaines où tu as bougé, et autant de dimanches pour en parler.", "Des semaines où tu as bougé, une par une, chacune à sa façon.", "Des pleines, des petites : toutes les semaines où tu as bougé comptent pareil.", "Des semaines où tu as bougé. Celles d’avant et celles d’après attendent leur tour."), null],
  annee: ({ famille, an, jour, k }) => [`${NOUVELLE[famille]} de ${an}`, tour(k, `Un ${jour}. On n’avait rien oublié.`, `Un ${jour}. L’année pouvait commencer.`, `Un ${jour}. Ça sentait le neuf.`), null],
};
/** Un mois où il ne s'est presque rien passé garde quand même un jour. Six par mois, à tour de rôle : trois ans sans reprise. */
export const ORDINAIRE = [
  ["Des traces de pattes dans la neige faisaient le tour de la marmite.", "Il faisait nuit tôt. Il y avait de la lumière partout.", "Le puits avait un chapeau de neige, ou presque.", "On a trouvé un gant. Personne ne l’a réclamé.", "Le pain était encore chaud. La journée était faite.", "On entendait la neige tomber du toit, par paquets."],
  ["Une odeur de beurre, sans qu’on sache d’où.", "Le ciel est resté blanc jusqu’au soir. On a joué aux cartes.", "Les bottes séchaient en rang devant le feu.", "Un rouge-gorge est entré, a fait le tour, est ressorti.", "Il a fait jour un peu plus longtemps. Tout le monde l’a remarqué.", "On a raconté trois fois la même histoire. Elle change toujours."],
  ["On a ressorti le banc au soleil. Il y a eu la queue.", "Il a plu, puis non, puis si. On a laissé le linge.", "Un seau oublié dehors s’est rempli tout seul.", "La boue gardait les pas de tout le monde.", "On a mis le nez dehors, et on y est resté.", "Une giboulée. On s’est serrés à cinq sous le même toit."],
  ["Le pré a changé de vert dans la semaine.", "On a mangé dehors, avec les manteaux.", "Quelqu’un sifflait. On n’a jamais su qui.", "Il y avait des pétales jusque dans la soupe.", "On a cherché le coucou. Il chantait juste au-dessus.", "Un merle a découvert le potager. Il a invité du monde."],
  ["On a dormi sans rien fermer. L’air sentait l’herbe.", "Une chaise a passé la journée à suivre le soleil.", "Il y avait des hannetons, et beaucoup d’avis sur les hannetons.", "Ça sentait l’herbe coupée d’un bout à l’autre.", "On a oublié d’allumer les lanternes. Il faisait trop beau.", "Quelqu’un a dormi contre le mur, puis de l’autre côté du mur, pour l’ombre."],
  ["À dix heures du soir, il faisait encore jour.", "Il y avait des noyaux de cerise partout.", "On a parlé bas, parce que quelqu’un dormait déjà dehors.", "Quelqu’un a dit qu’il ferait chaud. Il a fait chaud.", "On a mis les pieds dans l’eau. Personne n’est allé plus loin.", "Des lucioles, cinq ou six. On a éteint pour les voir."],
  ["Le puits était l’endroit le plus frais. Tout le monde y avait à faire.", "Un orage est passé à côté. On a quand même rentré les chaises.", "La poussière du chemin gardait la trace des pas.", "On a mangé des tomates comme des pommes.", "La sieste a duré jusqu’au soir. On ne s’est pas excusés.", "Il y avait des grillons. Quand on approchait, il n’y en avait plus."],
  ["Personne ne s’est pressé. Même l’âne.", "On a compté des étoiles filantes, avec des erreurs.", "Le banc était chaud jusqu’à la nuit.", "On a ramassé des mûres. Il en est arrivé la moitié.", "Le lac était si plat qu’on voyait deux villages.", "Une guêpe a voulu goûter à tout. On l’a laissée faire."],
  ["La lumière est devenue un peu plus dorée.", "On a rentré du bois, en riant de le faire si tôt.", "Il y avait une araignée sur la porte. On a pris l’autre.", "Les hirondelles se sont mises en rang, puis elles sont parties.", "On a fait des confitures. Il y en a une qui n’a pas pris.", "Le matin, l’herbe mouillait les chaussures."],
  ["Les feuilles tombaient plus vite qu’on ne balayait.", "On a ressorti les couvertures. Elles sentaient encore l’hiver d’avant.", "La soupe est revenue. Personne ne s’est plaint.", "On a trouvé un hérisson dans le tas de feuilles. On a gardé le tas.", "Des châtaignes ont sauté hors du feu. On a sauté aussi.", "Le vent a emporté un chapeau. On l’a vu passer deux fois."],
  ["Le brouillard a mangé la route, puis l’a rendue.", "On se reconnaissait aux lanternes.", "Il a plu toute la journée. On a réparé des paniers.", "Quelqu’un a toussé dans le noir. C’était l’âne.", "On est restés à table longtemps après avoir fini.", "Il ne restait qu’une feuille à l’arbre. On a parié dessus."],
  ["Le feu a brûlé du matin au soir.", "On parlait d’une fête, à voix basse.", "Il y avait du givre sur la corde du puits.", "On a compté les couvertures. Il y en avait une de trop, et c’était très bien.", "Il a fait nuit à cinq heures. On a mangé à six.", "Une étoile très basse. C’était la lanterne d’en face."],
];
