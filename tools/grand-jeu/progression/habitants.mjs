/* Les seize habitants : qui ils sont, comment ils arrivent, à qui ils tiennent, et leurs six moments de vie.
   Un moment se vit une fois, dans l'ordre, et attend la personne : rien ne se perd si elle ne vient pas. Il ne donne aucune pièce.
   reste : ce qui se voit ensuite pour toujours. dessin : ce que le prototype ne sait pas encore montrer. Pur. */
import { nombre } from "../economie/regles.mjs";
import { MOMENT_DEBUT, MOMENT_ECART, MOMENT_REPOS } from "./regles.mjs";

/** m("texte", ["avec"], "gestes", "objets", { reste, dessin }) */
const m = (texte, avec = [], gestes = "", objets = "", o = {}) => ({ texte, avec, gestes: gestes.split(" ").filter(Boolean), objets: objets.split(" ").filter(Boolean), ...o });

export const HABITANTS = Object.freeze({
  isaure: { nom: "Isaure", metier: "éclaireuse, garde le feu", manie: "remet une bûche dès qu’on la regarde", manque: "son frère, parti par la route", arrive: "Elle est là depuis toujours. Elle garde le feu, seule.",
    liens: { joren: "il remplit son bol sans rien demander", nine: "elle lui confie le feu" }, fil: ["seule près du feu", "laisse sa porte ouverte le jour", "partage la garde du feu avec Nine"],
    moments: [
      m("Isaure pose deux bols près du feu. Personne ne prend le deuxième.", [], "pencher assis", "", { reste: "un deuxième bol près du feu", dessin: "bol" }),
      m("Isaure regarde la route, longtemps. Elle dit qu’elle surveille le temps.", [], "guette debout", "baton"),
      m("Joren remplit le deuxième bol d’Isaure. Il ne pose pas de question.", ["joren"], "seau pencher assis", "seau"),
      m("Isaure confie une lettre à Odile. Elle ne dit pas pour qui.", ["odile"], "parler debout", "", { dessin: "lettre" }),
      m("Tomaz répare la porte d’Isaure. Pour une fois, elle reste ouverte.", ["tomaz"], "marteau debout", "marteau", { reste: "sa porte ouverte le jour", dessin: "porte ouverte" }),
      m("Isaure apprend à Nine à garder le feu.", ["nine"], "parler pencher", "", { reste: "Nine garde parfois le feu" }),
    ] },
  joren: { nom: "Joren", metier: "porteur d’eau et de nouvelles", manie: "arrive toujours un peu en retard", manque: "un seau, perdu il y a longtemps", arrive: "Le puits marche. Il pose ses seaux et ne repart plus.",
    liens: { isaure: "il s’inquiète pour elle en silence", gil: "ils parlent d’eau pendant des heures" }, fil: ["compte ses seaux", "ses nouvelles arrivent un peu plus tôt", "ses nouvelles sont écrites, avec la date"],
    moments: [
      m("Joren compte ses seaux. Il en manque un, comme toujours.", [], "pencher debout", "seau"),
      m("Joren arrose un rang pour Marthe. C’était le mauvais rang.", ["marthe"], "seau pencher parler", "seau"),
      m("Joren annonce à Lison que son pain est cuit. Elle le mange déjà.", ["lison"], "parler outil", "pain"),
      m("Odile donne une nouvelle à Joren. Pour une fois, elle est toute fraîche.", ["odile"], "parler saluer", "baton"),
      m("Sacha retrouve le seau perdu de Joren. Il servait de tambour.", ["sacha"], "ouvrage joie", "seau", { reste: "un tambour près du feu", dessin: "tambour posé" }),
      m("Anselme écrit les nouvelles de Joren, avec la bonne date.", ["anselme"], "parler ouvrage", "cahier", { reste: "un panneau de nouvelles au puits", dessin: "panneau" }),
    ] },
  marthe: { nom: "Marthe", metier: "jardinière", manie: "fait la leçon aux mauvaises herbes", manque: "quelqu’un à qui apprendre", arrive: "Elle a vu de l’eau. Elle a sorti ses graines.",
    liens: { lison: "des pommes contre du pain", nine: "elle lui donne un rang" }, fil: ["jardine seule, tôt le matin", "échange ses récoltes", "apprend à Nine"],
    moments: [
      m("Un rouge-gorge suit Marthe partout. Elle fait semblant de ne rien voir.", [], "outil_marche pencher", "beche", { reste: "le rouge-gorge de Marthe", dessin: "rouge-gorge" }),
      m("Marthe apporte des pommes à Lison. Elle repart avec du pain.", ["lison"], "seau parler", "pommes pain"),
      m("Marthe sème une rangée de plus. Elle ne dit pas pour qui.", [], "pencher outil", "beche", { reste: "une rangée de plus au potager", dessin: "rangée de semis" }),
      m("Marthe et Solène veulent la même menthe. Elles coupent le pied en deux.", ["solene"], "pencher parler", ""),
      m("Nine marche sur les semis. Marthe lui donne un rang à elle.", ["nine"], "pencher parler", "beche", { reste: "le rang de Nine", dessin: "petit rang" }),
      m("Marthe pose un banc au bord du potager. Le rouge-gorge arrive avant elle.", [], "tirer assis", "", { reste: "un banc au potager", dessin: "banc, rouge-gorge" }),
    ] },
  lison: { nom: "Lison", metier: "boulangère", manie: "fait goûter tout le monde", manque: "un vrai four", arrive: "Elle sent le feu et demande si on peut y cuire.",
    liens: { marthe: "du pain contre des pommes", basile: "il commande, elle rit" }, fil: ["cuit au bord du feu", "nourrit tout le village", "apprend le pain à Nine"],
    moments: [
      m("Lison fait goûter son premier pain. Il est noir d’un côté.", [], "outil parler", "pain"),
      m("Lison garde un pain chaud pour Joren. Il arrive quand il est froid.", ["joren"], "outil parler debout", "pain"),
      m("Lison demande un vrai four à Tomaz. Il mesure la place sans répondre.", ["tomaz"], "parler ouvrage", "poutre"),
      m("Lison cuit un pain en forme de village. Personne n’ose le couper.", [], "outil joie", "pain", { dessin: "pain en forme de village" }),
      m("Basile commande vingt pains. Lison recompte trois fois, puis elle rit.", ["basile"], "parler joie", "pain"),
      m("Nine pétrit son premier pain. Lison le pose au milieu des autres.", ["nine"], "ouvrage outil", "pain", { reste: "le pain de Nine, plus petit, dans la corbeille" }),
    ] },
  tomaz: { nom: "Tomaz", metier: "charpentier", manie: "tape le bois pour l’écouter", manque: "le dire, quand il est content", arrive: "Il descend de la forêt, une poutre sur l’épaule.",
    liens: { thais: "son bois, son fer", nine: "elle lit ses marques" }, fil: ["parle à ses poutres", "travaille avec Thaïs", "explique enfin ses marques"],
    moments: [
      m("Tomaz tape sur une poutre et l’écoute. Celle-là lui plaît.", [], "marteau debout", "marteau poutre"),
      m("Marthe trouve une marque sous une poutre. Tomaz regarde ailleurs.", ["marthe"], "guette debout", "", { reste: "une marque sous chaque toit", dessin: "marque gravée" }),
      m("Tomaz apporte un clou tordu à Thaïs. Elle le redresse d’un coup.", ["thais"], "parler marteau", "marteau"),
      m("Sacha grimpe sur un toit neuf. Tomaz reste dessous, les bras ouverts.", ["sacha"], "guette debout", "", { dessin: "quelqu’un sur un toit" }),
      m("Nine demande ce que veut dire la marque. Tomaz répond : « Merci. »", ["nine"], "parler debout", ""),
      m("Tomaz et Thaïs finissent un banc : son bois, son fer.", ["thais"], "marteau assis", "marteau poutre", { reste: "leur banc sur la place", dessin: "banc de bois et de fer" }),
    ] },
  thais: { nom: "Thaïs", metier: "forgeronne", manie: "donne un prénom à ses marteaux", manque: "un air à suivre en travaillant", arrive: "On l’entend avant de la voir : elle traîne une enclume.",
    liens: { tomaz: "ils travaillent sans un mot", maia: "elles battent la mesure ensemble" }, fil: ["parle fort, travaille seule", "forge pour les autres", "ses coups de marteau suivent la musique"],
    moments: [
      m("Thaïs pose son enclume avant son sac. Le sol tremble un peu.", [], "tirer debout", "", { dessin: "enclume" }),
      m("Thaïs refait l’anse d’un seau de Joren. Elle y grave un poisson.", ["joren"], "marteau parler", "marteau seau"),
      m("Tomaz et Thaïs travaillent côte à côte. Ils n’ont pas dit un mot.", ["tomaz"], "marteau ouvrage", "marteau"),
      m("Thaïs forge une louche pour Solène. Elle voulait une petite cuillère.", ["solene"], "marteau parler", "marteau louche"),
      m("Cyprien veut vendre une clé de Thaïs. Elle n’ouvre rien, dit-elle.", ["cyprien"], "parler debout", "", { dessin: "clé" }),
      m("Maïa joue près de la forge. Les coups de marteau tombent en mesure.", ["maia"], "marteau joie", "marteau", { reste: "le marteau suit la musique", dessin: "flûte" }),
    ] },
  odile: { nom: "Odile", metier: "messagère", manie: "une pomme dans chaque poche", manque: "un endroit où poser son sac", arrive: "Elle passait. Elle a demandé s’il restait de la soupe.",
    liens: { basile: "il lui garde une chambre", gil: "ils attendent bien ensemble" }, fil: ["repart chaque matin", "laisse des choses derrière elle", "pose son sac pour de bon"],
    moments: [
      m("Odile vide ses poches : trois pommes, deux lettres, un caillou.", [], "pencher debout", "pommes", { dessin: "lettre" }),
      m("Odile rapporte des graines d’un autre hameau. Marthe ne les connaît pas.", ["marthe"], "parler pencher", "panier", { reste: "des fleurs inconnues au potager", dessin: "fleurs bleues" }),
      m("Odile part à l’aube. Joren lui souhaite bon voyage à midi.", ["joren"], "outil_marche saluer", "baton"),
      m("Basile garde une chambre pour Odile. Elle y laisse son bâton.", ["basile"], "parler debout", "baton", { reste: "son bâton contre le mur" }),
      m("Odile et Gil attendent la fin de la pluie. Il fait beau depuis longtemps.", ["gil"], "assis parler", ""),
      m("Odile pose son sac pour de bon. Elle garde une pomme en poche.", [], "pencher assis", "pommes", { reste: "son sac pendu à un clou", dessin: "sac pendu" }),
    ] },
  solene: { nom: "Solène", metier: "guérisseuse", manie: "sent tout avant d’y toucher", manque: "une tisane que quelqu’un finirait", arrive: "Elle suit une odeur de menthe jusqu’au potager.",
    liens: { marthe: "la moitié d’un pied de menthe", isaure: "elles se taisent bien ensemble" }, fil: ["fait boire tout le monde", "connaît le goût de chacun", "laisse Nine soigner les branches"],
    moments: [
      m("Solène étend ses herbes au soleil. Tout le village sent la menthe.", [], "etendre", "gerbe", { reste: "des herbes qui sèchent" }),
      m("Solène fait boire une tisane à Tomaz. Il finit le bol par politesse.", ["tomaz"], "parler assis", "", { dessin: "bol" }),
      m("Solène s’assoit près d’Isaure. Elles se taisent, et c’est très bien.", ["isaure"], "assis", ""),
      m("Sacha goûte toutes les tisanes. Solène note chaque grimace.", ["sacha"], "ouvrage joie", "cahier", { dessin: "bol" }),
      m("Solène sert de l’eau chaude à Basile. Il la trouve très réussie.", ["basile"], "parler assis", "", { dessin: "bol" }),
      m("Nine soigne une branche cassée. Solène lui prête son fil.", ["nine"], "ouvrage pencher", "", { reste: "une branche avec un fil rouge", dessin: "branche et fil" }),
    ] },
  cyprien: { nom: "Cyprien", metier: "marchand", manie: "marchande même quand c’est offert", manque: "des gens qui le connaissent par son nom", arrive: "Sa charrette grince. Il dit que c’est un modèle rare.",
    liens: { lison: "il paie toujours le double", nine: "elle vend mieux que lui" }, fil: ["vend des choses inutiles", "perd ses paris et reste", "laisse son étal à Nine"],
    moments: [
      m("Cyprien déballe son étal. Il garde le plus beau pour lui.", [], "pencher ouvrage", "panier", { dessin: "étal" }),
      m("Cyprien marchande un pain avec Lison. Il finit par payer le double.", ["lison"], "parler outil", "pain"),
      m("Cyprien perd un pari contre Sacha. Il balaie la place jusqu’à midi.", ["sacha"], "balayer joie", "balai"),
      m("Odile regarde la carte de Cyprien. Elle est fausse, et il le savait.", ["odile"], "parler guette", "", { dessin: "carte" }),
      m("Cyprien offre à Thaïs une enclume de poche. Elle la porte en collier.", ["thais"], "parler joie", "", { reste: "l’enclume en collier de Thaïs", dessin: "collier" }),
      m("Nine tient l’étal de Cyprien. Elle vend tout contre des cailloux.", ["nine"], "parler joie", "panier", { reste: "un tas de cailloux sur l’étal", dessin: "étal" }),
    ] },
  sacha: { nom: "Sacha", metier: "invente des jeux, pend les lanternes", manie: "tout de travers, exprès", manque: "un jeu où l’on gagne tous ensemble", arrive: "Une lanterne avance toute seule dans le noir. C’est Sacha.",
    liens: { isaure: "elle redresse ses lanternes", gil: "une minute de silence" }, fil: ["joue à tout, tout le temps", "invente des jeux pour les autres", "laisse Nine gagner"],
    moments: [
      m("Sacha pend une lanterne de travers. Exprès.", [], "outil etendre", "lanterne", { reste: "une lanterne penchée sur la place", dessin: "lanterne pendue" }),
      m("Isaure redresse la lanterne de Sacha. Le lendemain, elle penche encore.", ["isaure"], "etendre debout", "lanterne"),
      m("Sacha invente un jeu. Personne ne connaît les règles, et Joren gagne.", ["joren"], "joie parler", "pierre"),
      m("Sacha imite la cloche de Ruben. Tout le monde sort pour rien.", ["ruben"], "course saluer joie", "casserole"),
      m("Gil apprend à Sacha à se taire. Cela dure presque une minute.", ["gil"], "assis debout", "canne"),
      m("Sacha laisse Nine gagner. Nine l’a vu, et ne dit rien.", ["nine"], "joie parler", "pierre", { reste: "un jeu tracé sur la place", dessin: "tracé au sol" }),
    ] },
  basile: { nom: "Basile", metier: "aubergiste", manie: "ajoute une chaise, au cas où", manque: "une salle pleine", arrive: "Il demande combien on est, et sort une marmite de plus.",
    liens: { ruben: "un bol chaud, chaque soir", odile: "une chambre toujours prête" }, fil: ["compte les chaises vides", "connaît le plat préféré de chacun", "n’a plus de chaise libre"],
    moments: [
      m("Basile compte les chaises. Il en ajoute une, au cas où.", [], "tirer debout", "", { reste: "une chaise de plus devant l’auberge", dessin: "chaise" }),
      m("Basile et Lison comparent leurs soupes. Isaure gagne sans avoir joué.", ["lison", "isaure"], "ouvrage parler", "louche casserole"),
      m("Basile reconnaît une assiette sur l’étal de Cyprien. C’était la sienne.", ["cyprien"], "parler guette", "", { dessin: "assiette" }),
      m("Basile porte un bol à Ruben. Il redescend avec une histoire d’étoiles.", ["ruben"], "porte raconte", "", { dessin: "bol" }),
      m("Basile demande un air à Maïa. Il s’essuie les yeux avec son torchon.", ["maia"], "assis debout", "linge", { dessin: "flûte" }),
      m("Anselme lit à Basile ses premiers menus. Il se souvient de chaque plat.", ["anselme"], "raconte assis", "cahier"),
    ] },
  ruben: { nom: "Ruben", metier: "guetteur", manie: "voit très loin, trébuche de près", manque: "une nuit entière de sommeil", arrive: "Il choisit le point le plus haut. Sa fille choisit un caillou.",
    liens: { nine: "c’est sa fille", basile: "un bol chaud contre une histoire" }, fil: ["reste là-haut", "descend quand on l’appelle", "descend tout seul pour la soupe"],
    moments: [
      m("Ruben voit une barque à l’autre bout du lac. Il rate la marche.", [], "guette pencher", ""),
      m("Isaure et Ruben guettent ensemble. Elle voit le nuage avant lui.", ["isaure"], "guette parler", "baton"),
      m("Ruben s’endort debout. Solène pose un drap sur ses épaules.", ["solene"], "debout etendre", "linge"),
      m("Nine prête un caillou à son père. Il le garde avec lui là-haut.", ["nine"], "parler saluer", "", { reste: "un caillou sur le rebord de la tour", dessin: "caillou" }),
      m("Ruben annonce la pluie. Gil l’avait entendue une heure plus tôt.", ["gil"], "saluer guette", ""),
      m("Ruben descend pour la soupe. Personne ne l’avait appelé.", [], "marche assis", "", { reste: "sa place au coin du feu" }),
    ] },
  nine: { nom: "Nine", metier: "sept ans", manie: "donne un nom à ses cailloux", manque: "savoir écrire le sien", arrive: "Elle descend des épaules de son père. Elle compte les gens.",
    liens: { ruben: "c’est son père", tomaz: "il grave sa taille" }, fil: ["cache ses cailloux partout", "aide à tout, surtout à goûter", "a grandi, et sait écrire son nom"],
    moments: [
      m("Nine trie ses cailloux. « Ruben m’a trouvée en guettant. C’est sa meilleure trouvaille, il dit. »", ["ruben"], "pencher parler", "", { dessin: "cailloux" }),
      m("Nine a planté un caillou. Marthe l’arrose sans rien dire.", ["marthe"], "seau pencher", "seau", { reste: "un caillou planté au potager", dessin: "caillou planté" }),
      m("Tomaz grave la taille de Nine sur un poteau.", ["tomaz"], "ouvrage debout", "", { reste: "une première marque sur le poteau", dessin: "poteau marqué" }),
      m("Thaïs forge un marteau à la taille de Nine. Il tient dans une poche.", ["thais"], "marteau joie", "marteau"),
      m("Anselme apprend à Nine à écrire son nom. Elle l’écrit partout.", ["anselme"], "assis ouvrage", "cahier", { reste: "« Nine » écrit un peu partout", dessin: "lettres à la craie" }),
      m("Tomaz fait une marque plus haute. Nine vérifie deux fois.", ["tomaz"], "ouvrage joie", "", { reste: "une deuxième marque, plus haute", dessin: "poteau marqué" }),
    ] },
  gil: { nom: "Gil", metier: "pêcheur", manie: "relâche presque tout", manque: "quelqu’un qui écoute le lac avec lui", arrive: "Un matin, une barque est là. Il dort dedans.",
    liens: { joren: "l’eau du puits contre l’eau du lac", isaure: "une seule sortie en barque" }, fil: ["pêche seul au ponton", "emmène Nine écouter", "emmène Isaure sur le lac"],
    moments: [
      m("Gil relâche un poisson. Il lui dit à demain.", [], "pecher pencher", "canne", { dessin: "poisson" }),
      m("Gil et Joren parlent d’eau pendant une heure. Pas de la même.", ["joren"], "assis parler", "seau"),
      m("Gil apprend à Nine à écouter le lac. Elle entend surtout son ventre.", ["nine"], "assis guette", ""),
      m("Cyprien achète un poisson que Gil n’a pas encore pêché.", ["cyprien"], "parler pecher", "canne"),
      m("Gil apporte des algues au potager. Marthe les renifle, puis dit oui.", ["marthe"], "seau pencher", "panier"),
      m("Gil emmène Isaure sur le lac. Elle rame, il écoute.", ["isaure"], "assis outil", "rame", { reste: "deux places dans la barque", dessin: "barque sur l’eau" }),
    ] },
  maia: { nom: "Maïa", metier: "musicienne", manie: "cherche une note dans chaque objet", manque: "un air qui parle d’ici", arrive: "On entend un air sur la route, puis on la voit.",
    liens: { thais: "le marteau donne la mesure", ruben: "il siffle, elle répond" }, fil: ["joue les airs des autres", "joue avec chacun", "a écrit l’air du village"],
    moments: [
      m("Maïa cherche une note. Elle la trouve dans un seau de Joren.", ["joren"], "pencher joie", "seau"),
      m("Maïa joue vite. Sacha danse lentement, exprès.", ["sacha"], "joie debout", "", { dessin: "flûte" }),
      m("Maïa joue pour le lac. Gil affirme que les poissons ont aimé.", ["gil"], "debout assis", "", { dessin: "flûte" }),
      m("Ruben siffle un air de là-haut. Maïa le reprend d’en bas.", ["ruben"], "guette saluer", "", { dessin: "flûte" }),
      m("Maïa joue un air ancien. Isaure connaît les paroles, et se tait.", ["isaure"], "assis debout", "", { dessin: "flûte" }),
      m("Maïa a écrit l’air du village. Chacun y reconnaît son bruit.", [], "debout joie", "", { reste: "l’air du village, certains soirs", dessin: "flûte, et une musique" }),
    ] },
  anselme: { nom: "Anselme", metier: "écrit ce que le village oublierait", manie: "cherche ses lunettes, sur son front", manque: "une histoire qui finit bien", arrive: "Il s’arrête devant le puits et demande qui l’a réparé.",
    liens: { isaure: "il lui lit un nom", nine: "il lui apprend à écrire" }, fil: ["pose des questions à tous", "connaît les secrets, n’en dit aucun", "lit l’histoire du village à voix haute"],
    moments: [
      m("Anselme cherche ses lunettes. Elles sont sur son front.", [], "guette ouvrage", "cahier"),
      m("Anselme demande à Joren son premier souvenir d’ici. Il en a deux.", ["joren"], "parler ouvrage", "cahier"),
      m("Lison trouve les lunettes d’Anselme dans la farine.", ["lison"], "parler joie", ""),
      m("Anselme lit à Isaure un nom gravé sur le vieux mur. Elle écoute.", ["isaure"], "raconte debout", "cahier"),
      m("Anselme a trouvé toutes les marques de Tomaz. Il garde le secret.", ["tomaz"], "guette ouvrage", "cahier"),
      m("Anselme lit l’histoire du village, depuis le puits. Tout le monde est là.", [], "raconte assis joie", "cahier", { reste: "un livre sur la table de l’auberge", dessin: "livre", dernier: true }),
    ] },
});
export const MOMENTS = Object.freeze(Object.entries(HABITANTS).flatMap(([qui, h]) => h.moments.map((x, i) => ({ id: `${qui}-${i + 1}`, rang: i, ...x, qui: [qui, ...x.avec] }))));

/** Le moment de vie qui attend aujourd'hui, ou null. Il reste là jusqu'à ce qu'on le voie. s : l'état d'une partie, voir partie.mjs. */
export function momentPret(s, jour) {
  const p = s.progres, la = Object.keys(p.habitants), n = nombre(jour);
  const age = n - nombre(s.ouvert);
  if (age < MOMENT_DEBUT || (p.moment && n - nombre(p.moment) < MOMENT_ECART[age < 365 ? 0 : 1])) return null;
  const restants = MOMENTS.length - Object.values(p.moments).reduce((t, x) => t + x.vus, 0);
  const prets = la.map((id) => ({ id, vus: p.moments[id]?.vus || 0, dernier: p.moments[id]?.jour || null })).filter((h) => h.vus < HABITANTS[h.id].moments.length)
    .map((h) => ({ ...h, m: MOMENTS.find((x) => x.id === `${h.id}-${h.vus + 1}`) })).filter((h) => h.m.avec.every((a) => p.habitants[a]) && (!h.m.dernier || restants === 1));
  const reposes = prets.filter((h) => !h.dernier || n - nombre(h.dernier) >= MOMENT_REPOS), liste = reposes.length ? reposes : prets;
  // La personne à qui il reste le plus à vivre d'abord ; à égalité, celle qu'on n'a pas vue depuis longtemps, puis la première arrivée.
  liste.sort((a, b) => a.vus - b.vus || (a.dernier || "").localeCompare(b.dernier || "") || la.indexOf(a.id) - la.indexOf(b.id));
  return liste[0]?.m || null;
}
/** On l'a regardé : il est vécu. Rend un nouvel état. */
export function vivre(etat, moment, jour) {
  const s = JSON.parse(JSON.stringify(etat)), [qui] = moment.qui, vus = s.progres.moments[qui]?.vus || 0;
  if (moment.rang !== vus) throw Object.assign(new Error("DANS_L_ORDRE"), { code: "DANS_L_ORDRE" });
  s.progres.moments[qui] = { vus: vus + 1, jour };
  s.progres.moment = jour;
  return s;
}
