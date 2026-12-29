/* TITAN · Le village : les habitants, les surprises, les fêtes et les saisons. PRODUIT par tools/build-village.mjs depuis tools/grand-jeu/ : ne pas modifier ici.
   Pur : ni page, ni réseau, ni horloge, ni hasard. Sert au site et à l'application (copie dans mobile/src/core/web/). */
(function (root) {
  "use strict";
  const M = root.TitanVillageMoteur.M;
  M["progression/bibliotheque.mjs"] = (() => {
/* La bibliothèque des petites choses à voir : une ligne par surprise.
     [nom, rareté, "texte", "qui", "gestes", "objets", { conditions, dessin }]
   Rareté : c courante, r rare, t très rare. {a} et {b} : n'importe qui de présent ; {de a} écrit « de Joren » ou « d’Isaure ».
   Conditions : saison, temps, heure, batiment, jour ("seance" ou "repos"), apres (un moment de vie déjà vu), sauf (qui ne le fait pas), connu (un Effacé déjà rencontré).
   dessin : ce que le prototype ne sait pas montrer. Les personnes, les bâtiments, la nuit et la pluie se comptent tout seuls (dessins.mjs). */
const petit = { sauf: ["nine"] };
const LIGNES = {
  "À deux": [
    ["poutre", "c", "{a} et {b} portent une poutre. Pas dans le même sens.", "a b", "porte", "poutre", petit],
    ["panier", "c", "{a} et {b} portent le même panier, au même pas.", "a b", "seau", "panier"],
    ["eau", "c", "{a} apporte de l’eau à {b}.", "a b", "seau parler", "seau"],
    ["histoire", "c", "{a} raconte une histoire à {b}. La fin change encore.", "a b", "raconte assis", ""],
    ["nuage", "c", "{a} montre un nuage à {b}. Ce n’est jamais le bon.", "a b", "saluer guette", "", { temps: ["soleil", "nuages", "vent"] }],
    ["milieu", "c", "{a} et {b} bavardent en plein milieu du chemin.", "a b", "parler", ""],
    ["demarche", "r", "{a} imite la démarche {de b}. {b} s’en aperçoit.", "a b", "marche debout joie", ""],
    ["banc", "c", "{a} et {b} veulent le même banc. Il y a deux places.", "a b", "assis parler", ""],
    ["place", "c", "{a} garde une place à {b} près du feu.", "a b", "assis saluer", ""],
    ["outil", "c", "{a} prête son marteau à {b}, avec trois conseils.", "a b", "parler marteau", "marteau"],
    ["balais", "c", "{a} balaie vers la gauche, {b} vers la droite.", "a b", "balayer", "balai"],
    ["salut", "c", "{a} salue {b} de loin. {b} se retourne pour voir qui.", "a b", "saluer debout", ""],
    ["mouettes-deux", "c", "{a} et {b} comptent les mouettes. Les deux comptes diffèrent.", "a b", "guette parler", ""],
    ["cherche", "r", "{a} cherche {b}. {b} cherche {a}.", "a b", "marche guette", ""],
    ["pain", "c", "{a} partage son pain avec {b}.", "a b", "assis outil", "pain"],
    ["course", "r", "{a} et {b} font la course jusqu’au puits.", "a b", "course joie", ""],
    ["corde", "c", "{a} remonte un seau. {b} encourage beaucoup.", "a b", "manivelle parler", "seau"],
    ["drap", "c", "{a} et {b} plient un drap. Le vent veut aider.", "a b", "etendre", "linge", { temps: ["vent"] }],
    ["pierres", "c", "{a} et {b} trient des pierres : les plates, et les autres.", "a b", "pencher", "pierre"],
    ["rire", "r", "{a} et {b} rient. On ne saura pas pourquoi.", "a b", "joie parler", ""],
    ["buche", "c", "{a} fend du bois. {b} range et compte tout haut.", "a b", "fendre pencher", "hache", petit],
    ["siffler", "r", "{a} apprend à {b} à siffler. Ce sera long.", "a b", "debout parler", ""],
    ["perdu", "r", "{a} et {b} cherchent le balai. {a} le tient.", "a b", "guette debout", "balai"],
    ["rendu", "r", "{a} rend à {b} un seau emprunté l’an dernier.", "a b", "seau parler", "seau", { semaine: 8 }],
    ["route", "c", "{a} et {b} regardent la route sans rien dire.", "a b", "guette debout", ""],
    ["raccourci", "r", "{a} montre un raccourci à {b}. Il est plus long.", "a b", "marche parler", ""],
    ["sieste-garde", "r", "{a} fait la sieste. {b} monte la garde.", "a b", "assis guette", ""],
    ["soupe-deux", "c", "{a} et {b} goûtent la soupe. Il manque quelque chose.", "a b", "ouvrage parler", "louche"],
  ],
  "En solitaire": [
    ["passe", "c", "{a} regarde passer le village depuis le banc.", "a", "assis", ""],
    ["phrase", "r", "{a} répète une phrase importante, sans personne en face.", "a", "parler debout", ""],
    ["plate", "c", "{a} trouve une pierre parfaite et la met de côté.", "a", "pencher", "pierre"],
    ["tour-puits", "c", "{a} fait deux fois le tour du puits. Pour vérifier.", "a", "marche", ""],
    ["chante", "c", "{a} chante en balayant. L’air n’existe pas.", "a", "balayer", "balai"],
    ["places", "c", "{a} change trois fois de place autour du feu.", "a", "assis marche", ""],
    ["oubli", "c", "{a} cherche quelque chose, oublie quoi, et cherche encore.", "a", "guette pencher", ""],
    ["buches", "c", "{a} range les bûches par taille, puis par couleur.", "a", "pencher debout", ""],
    ["sieste", "c", "{a} fait la sieste au soleil.", "a", "assis", "", { temps: ["soleil"] }],
    ["seau-son", "r", "{a} tape sur un seau, écoute, et recommence.", "a", "ouvrage debout", "seau"],
    ["reculons", "r", "{a} traverse la place en évitant toutes les ombres.", "a", "marche", ""],
    ["discours", "r", "{a} fait un discours au tas de bois.", "a", "raconte parler", ""],
    ["muret", "r", "{a} pose une pierre sur le muret. Il y en a déjà sept.", "a", "pencher", "pierre"],
    ["linge", "c", "{a} étend son linge et recule pour admirer.", "a", "etendre debout", "linge"],
  ],
  "Chacun sa manie": [
    ["isaure-buche", "c", "Isaure parle à une bûche qui ne veut pas prendre.", "isaure", "pencher parler", ""],
    ["isaure-guet", "c", "Isaure part devant, regarde, et revient. Rien. C’est bon signe.", "isaure", "guette marche", "baton"],
    ["joren-nouvelle", "c", "Joren annonce une grande nouvelle. Tout le monde la connaît.", "joren", "parler saluer", "seau"],
    ["joren-goutte", "c", "Joren traverse la place sans perdre une goutte.", "joren", "seau", "seau"],
    ["marthe-plants", "c", "Marthe aligne ses plants et surveille qui marche où.", "marthe", "pencher guette", "beche"],
    ["marthe-lecon", "c", "Marthe arrache une mauvaise herbe et lui explique pourquoi.", "marthe", "pencher parler", ""],
    ["lison-seuils", "c", "Lison dépose un pain devant chaque porte.", "lison", "outil pencher", "pain"],
    ["lison-ecoute", "r", "Lison tape sous un pain et écoute. Il répond.", "lison", "ouvrage", "pain"],
    ["tomaz-six", "c", "Tomaz recule de six pas, penche la tête, et revient.", "tomaz", "marche debout", ""],
    ["thais-merci", "c", "Thaïs remercie son marteau à la fin du travail.", "thais", "marteau parler", "marteau"],
    ["odile-pomme", "c", "Odile offre une pomme à chaque personne qu’elle croise.", "odile", "seau parler", "pommes"],
    ["solene-nez", "r", "Solène ferme les yeux et devine qui passe.", "solene", "debout", ""],
    ["cyprien-trou", "r", "Cyprien vend un trou. Le seau autour est offert.", "cyprien", "parler ouvrage", "seau"],
    ["sacha-pari", "c", "Sacha parie son dessert et le perd.", "sacha", "parler joie", ""],
    ["sacha-equilibre", "c", "Sacha porte un panier en marchant à cloche-pied.", "sacha", "marche", "panier", { dessin: "marcher à cloche-pied" }],
    ["basile-table", "c", "Basile appelle à table. La moitié du village attendait déjà.", "basile", "saluer parler", "louche"],
    ["ruben-signe", "c", "Ruben fait de grands signes à quelqu’un qui ne regarde pas.", "ruben", "saluer guette", ""],
    ["nine-pas", "c", "Nine suit {a} en posant ses pieds dans ses pas.", "nine a", "marche", ""],
    ["gil-sol", "r", "Gil écoute le chemin : une charrette, dans une heure.", "gil", "pencher debout", ""],
    ["maia-porte", "r", "Maïa fait grincer la porte de l’auberge, en rythme.", "maia", "tirer joie", "", { batiment: "auberge" }],
    ["anselme-rien", "c", "Anselme écrit : « Rien à signaler. » Il souligne.", "anselme", "ouvrage", "cahier"],
    ["anselme-heure", "r", "Anselme demande l’heure à {a}, puis la corrige.", "anselme a", "parler debout", "cahier"],
  ],
  "Animaux": [
    ["mouettes", "c", "Les mouettes tournent au-dessus des toits.", "", "", ""],
    ["mouette-pain", "r", "Une mouette vole un bout de pain à {a}.", "a", "outil saluer", "pain", { dessin: "mouette posée" }],
    ["renard-pain", "r", "Le renard traverse la place, un pain dans la gueule.", "", "", "", { dessin: "renard" }],
    ["renard-dort", "r", "Le renard dort devant la porte d’Isaure. Elle marche doucement.", "isaure", "marche", "", { dessin: "renard" }],
    ["renardeaux", "t", "Deux renardeaux regardent le feu depuis les buissons.", "", "", "", { saison: "printemps", dessin: "renardeaux" }],
    ["herisson", "r", "Un hérisson traverse le chemin. {a} attend qu’il ait fini.", "a", "debout", "", { dessin: "hérisson" }],
    ["oie", "r", "Une oie suit {a} depuis ce matin. Elle a un plan.", "a", "marche", "", { dessin: "oie" }],
    ["chat", "t", "Un chat inconnu choisit les genoux {de a}.", "a", "assis", "", { dessin: "chat" }],
    ["chouette", "r", "Une chouette se pose sur le vieux mur.", "", "", "", { heure: "nuit", dessin: "chouette" }],
    ["cerf", "t", "Un cerf s’arrête au bord du bois, puis s’en va.", "", "", "", { heure: "matin", dessin: "cerf" }],
    ["canards", "r", "Une famille de canards traverse la place en file.", "", "", "", { saison: "printemps", dessin: "canards" }],
    ["grenouille", "r", "Une grenouille s’installe dans un seau de Joren.", "joren", "pencher debout", "seau", { dessin: "grenouille" }],
    ["ecureuil", "r", "Un écureuil cache une noix dans la charrette.", "", "", "", { saison: "automne", dessin: "écureuil" }],
    ["papillon", "r", "Un papillon se pose sur l’épaule {de a}. {a} ne bouge plus.", "a", "debout", "", { saison: "ete", dessin: "papillon" }],
    ["hirondelles", "r", "Les hirondelles reviennent sous le même toit.", "", "", "", { saison: "printemps", dessin: "hirondelles" }],
    ["heron", "t", "Le héron a retrouvé ses couleurs. Il boit au bord du lac.", "", "", "", { connu: true }],
  ],
  "Printemps": [
    ["fleurs", "r", "Des fleurs poussent entre les pavés. {a} passe à côté.", "a", "marche", "", { saison: "printemps", dessin: "petites fleurs" }],
    ["semis", "c", "Marthe sort ses semis au soleil, puis les rentre.", "marthe", "porte pencher", "panier", { saison: "printemps" }],
    ["portes", "c", "{a} et {b} secouent les draps de tout l’hiver.", "a b", "etendre", "linge", { saison: "printemps" }],
    ["nid", "r", "{a} remet un nid tombé à sa place.", "a", "pencher etendre", "", { saison: "printemps", dessin: "nid" }],
    ["bourgeon", "r", "{a} appelle tout le monde pour un bourgeon.", "a", "saluer joie", "", { saison: "printemps" }],
    ["menage", "c", "Grand ménage : {a} balaie, {b} salit juste derrière.", "a b", "balayer marche", "balai", { saison: "printemps" }],
  ],
  "Été": [
    ["pieds", "c", "{a} trempe ses pieds dans le lac.", "a", "assis", "", { saison: "ete" }],
    ["ombre", "c", "{a} et {b} se partagent un tout petit coin d’ombre.", "a b", "assis debout", "", { saison: "ete", temps: ["soleil"] }],
    ["belle-etoile", "r", "{a} dort dehors, près du feu éteint.", "a", "assis", "", { saison: "ete", heure: "nuit", dessin: "dormir allongé" }],
    ["tomates", "c", "Marthe distribue ses légumes. Elle en a beaucoup trop.", "marthe a", "seau parler", "panier", { saison: "ete" }],
    ["tard", "c", "On mange dehors. {a} raconte, {b} ressert.", "a b", "raconte porte", "", { saison: "ete", heure: "soir" }],
    ["lucioles", "t", "Des lucioles s’allument au bord du bois.", "", "", "", { saison: "ete", heure: "nuit", dessin: "lucioles" }],
    ["eau-jeu", "r", "{a} arrose {b}. {b} avait un seau aussi.", "a b", "seau joie", "seau", { saison: "ete" }],
  ],
  "Automne": [
    ["feuilles", "c", "{a} balaie les feuilles. Le vent les remet.", "a", "balayer", "balai", { saison: "automne", temps: ["vent"], dessin: "feuilles qui volent" }],
    ["bois-hiver", "c", "{a} et {b} rentrent du bois pour l’hiver.", "a b", "fendre pencher", "hache", { saison: "automne", ...petit }],
    ["trop-pommes", "c", "Odile a ramassé tant de pommes qu’elle en sème.", "odile", "seau pencher", "pommes", { saison: "automne" }],
    ["oies-sud", "r", "Un vol d’oies passe vers le sud. {a} leur dit au revoir.", "a", "saluer guette", "", { saison: "automne", dessin: "vol d’oies" }],
    ["champignon", "r", "{a} montre un champignon à {b}. {b} dit non, vite.", "a b", "parler pencher", "", { saison: "automne", dessin: "champignon" }],
    ["paille", "c", "{a} met la paille à l’abri, brin après brin.", "a", "porte pencher", "gerbe", { saison: "automne" }],
    ["confiture", "c", "{a} tourne la confiture. {b} défend la louche.", "a b", "ouvrage debout", "louche", { saison: "automne" }],
  ],
  "Hiver": [
    ["premiere-trace", "r", "Première neige. {a} hésite à marcher dessus.", "a", "debout marche", "", { saison: "hiver", temps: ["neige"] }],
    ["bonhomme", "t", "Un bonhomme de neige ressemble beaucoup à {a}.", "a", "debout", "", { saison: "hiver", temps: ["neige"], dessin: "bonhomme de neige" }],
    ["glace", "c", "{a} casse la glace d’un seau avec le coude.", "a", "pencher", "seau", { saison: "hiver" }],
    ["serre", "c", "{a} et {b} poussent les bancs plus près du feu.", "a b", "tirer assis", "", { saison: "hiver" }],
    ["langue", "r", "Nine attrape des flocons avec la langue.", "nine", "debout joie", "", { saison: "hiver", temps: ["neige"] }],
    ["soupe-hiver", "c", "La soupe est épaisse. La louche {de a} tient debout.", "a", "ouvrage", "louche", { saison: "hiver" }],
    ["couches", "r", "{a} porte trois manteaux et ne peut plus s’asseoir.", "a", "debout marche", "", { saison: "hiver", dessin: "gros manteau" }],
  ],
  "Matin et soir": [
    ["premier-seau", "c", "Joren tire le premier seau du jour.", "joren", "manivelle", "seau", { heure: "matin" }],
    ["trop-tot", "c", "{a} et {b} se croisent très tôt. Personne ne parle encore.", "a b", "marche debout", "", { heure: "matin" }],
    ["etire", "c", "{a} s’étire longtemps devant sa porte.", "a", "saluer debout", "", { heure: "matin" }],
    ["fenetres", "c", "Une fenêtre s’allume, puis toutes les autres.", "", "", "", { heure: "soir" }],
    ["compte-fenetres", "c", "Isaure compte les fenêtres allumées. Le compte est bon.", "isaure", "guette", "baton", { heure: "soir" }],
    ["raccompagne", "c", "{a} raccompagne {b} avec une lanterne.", "a b", "outil marche", "lanterne", { heure: "soir" }],
    ["faux", "r", "On chante autour du feu. {a} chante faux, et fort.", "a", "assis joie", "", { heure: "soir" }],
    ["ombres", "r", "{a} fait un lapin avec son ombre. {b} fait un loup.", "a b", "debout joie", "", { heure: "soir", dessin: "ombres sur le mur" }],
    ["insomnie", "c", "{a} ne dort pas et tient compagnie au feu.", "a", "assis", "", { heure: "nuit" }],
    ["lanterne-ronde", "c", "Une lanterne fait le tour du village. C’est {a}.", "a", "outil marche", "lanterne", { heure: "nuit" }],
    ["etoile", "t", "Une étoile filante. {a} fait un vœu et le garde.", "a", "guette", "", { heure: "nuit", dessin: "étoile filante" }],
    ["ronfle", "r", "Quelqu’un ronfle très fort. {a} accuse {b}.", "a b", "parler debout", "", { heure: "nuit" }],
  ],
  "Le temps qu’il fait": [
    ["gerbe-toit", "c", "{a} et {b} s’abritent sous une seule gerbe.", "a b", "abri debout", "gerbe", { temps: ["pluie"] }],
    ["seaux-pluie", "c", "{a} sort tous les seaux. La pluie travaille.", "a", "pencher seau", "seau", { temps: ["pluie"] }],
    ["arc", "t", "Un arc-en-ciel se pose au bord du lac.", "", "", "", { temps: ["pluie"], dessin: "arc-en-ciel" }],
    ["flaque", "r", "{a} saute dans une flaque et vérifie que personne n’a vu.", "a", "joie guette", "", { temps: ["pluie"], dessin: "flaque" }],
    ["drap-vole", "r", "Le vent emporte un drap. {a} court derrière.", "a", "course", "linge", { temps: ["vent"] }],
    ["vent-penche", "c", "{a} marche contre le vent et n’avance presque pas.", "a", "marche", "", { temps: ["vent"] }],
    ["brume-poteau", "r", "Dans la brume, {a} salue un poteau.", "a", "saluer", "", { temps: ["brume"] }],
    ["brume-voix", "c", "{a} et {b} se parlent dans la brume, sans se voir.", "a b", "parler guette", "", { temps: ["brume"] }],
    ["neige-boules", "r", "{a} lance de la neige à {b}. {b} avait commencé.", "a b", "joie course", "", { temps: ["neige"], dessin: "boule de neige" }],
    ["neige-balai", "c", "{a} ouvre un petit chemin dans la neige.", "a", "balayer", "balai", { temps: ["neige"] }],
    ["orage", "r", "L’orage gronde. {a} compte entre l’éclair et le bruit.", "a", "abri guette", "", { temps: ["orage"], saison: "ete" }],
    ["apres-orage", "r", "{a} fait le tour des toits après l’orage. Tout tient.", "a", "guette marche", "", { temps: ["orage"], saison: "ete" }],
    ["linge-soleil", "c", "Grand soleil : tout le linge du village est dehors.", "a", "etendre", "linge", { temps: ["soleil"] }],
    ["chaleur-pierre", "c", "{a} teste chaque pierre pour trouver la plus chaude.", "a", "pencher assis", "", { temps: ["soleil"] }],
  ],
  "Autour des bâtiments": [
    ["echo", "r", "{a} crie son nom dans le puits. Le puits répond.", "a", "pencher joie", ""],
    ["odeur-soupe", "c", "L’auberge sent la soupe. {a} passe devant quatre fois.", "a", "marche", "", { batiment: "auberge" }],
    ["voyageur", "r", "Un voyageur quitte l’auberge en chantant.", "", "marche", "", { batiment: "auberge", dessin: "voyageur" }],
    ["enseigne", "r", "{a} redresse l’enseigne de l’auberge. {b} la préférait avant.", "a b", "etendre parler", "", { batiment: "auberge" }],
    ["toits", "c", "{a} compte les toits depuis la tour. Il y en a plus.", "a", "guette", "", { batiment: "tour" }],
    ["coucou-tour", "r", "{a} fait coucou depuis la tour. {b} répond avec le balai.", "a b", "saluer", "balai", { batiment: "tour" }],
    ["etincelles", "c", "Des étincelles sortent de la forge. {a} applaudit.", "a", "joie", "", { batiment: "forge", dessin: "étincelles" }],
    ["chaud-forge", "c", "{a} et {b} se réchauffent les mains à la forge.", "a b", "debout parler", "", { batiment: "forge" }],
    ["cheval-pomme", "c", "Le cheval n’avance pas sans sa pomme. {a} négocie.", "a", "parler tirer", "pommes", { batiment: "ecurie", dessin: "cheval" }],
    ["foin", "c", "{a} porte du foin à l’écurie. La moitié arrive.", "a", "porte", "gerbe", { batiment: "ecurie" }],
    ["baillement", "r", "{a} va à l’infirmerie pour un bâillement.", "a", "marche debout", "", { batiment: "infirmerie" }],
    ["draps-infirmerie", "c", "{a} étend des draps blancs devant l’infirmerie.", "a", "etendre", "linge", { batiment: "infirmerie" }],
    ["renard-gant", "r", "Le renard a posé un gant devant sa tanière.", "", "", "", { batiment: "renard", dessin: "renard, gant" }],
    ["echange", "c", "{a} achète un panier au marché, puis le revend à {b}.", "a b", "parler seau", "panier", { batiment: "marche" }],
    ["jour-marche", "c", "Jour de marché. {a} porte les achats {de b}.", "a b", "porte marche", "panier", { batiment: "marche" }],
    ["fleur-rempart", "r", "Une fleur pousse dans le rempart. {a} travaille autour.", "a", "marteau pencher", "marteau", { batiment: "remparts", dessin: "fleur" }],
    ["tour-rempart", "c", "{a} fait le tour des remparts et tape sur chaque pierre.", "a", "marche ouvrage", "", { batiment: "remparts" }],
    ["fournee", "c", "Une fournée sort du four. {a} et {b} arrivent en courant.", "a b", "course outil", "pain", { batiment: "four" }],
    ["four-chaud", "c", "Le four est encore chaud. {a} s’adosse et ferme les yeux.", "a", "assis", "", { batiment: "four" }],
    ["ailes", "c", "Les ailes du moulin tournent. La tête {de a} aussi.", "a", "guette", "", { batiment: "moulin", temps: ["vent"] }],
    ["farine", "c", "{a} rapporte un sac du moulin, avec de la farine jusqu’aux cils.", "a", "porte", "", { batiment: "moulin", dessin: "sac de farine" }],
    ["scene-salut", "c", "{a} monte sur la scène, salue, et redescend.", "a", "saluer marche", "", { batiment: "scene" }],
    ["repetition", "r", "{a} et {b} répètent une pièce. Personne ne sait son texte.", "a b", "parler joie", "", { batiment: "scene" }],
  ],
  "Fausses alertes": [
    ["ombre-lac", "r", "Une grande ombre passe au-dessus du lac. Elle ne s’arrête pas.", "", "", "", { connu: true }],
    ["cloche-nuage", "c", "Ruben tape sur sa casserole. C’était un nuage.", "ruben", "ouvrage guette", "casserole"],
    ["branche", "c", "{a} entend un bruit dans le bois. C’était une branche.", "a", "guette abri", "", { connu: true }],
    ["traces", "r", "De grandes traces au bord du lac. Elles repartent.", "a", "pencher guette", "", { connu: true, dessin: "traces au sol" }],
    ["loin", "t", "Une forme grise regarde le village de loin, puis s’en va.", "", "", "", { connu: true, dessin: "silhouette d’Effacé" }],
    ["exercice", "r", "Exercice d’alerte : tout le monde à l’abri, sauf {a}.", "a", "abri course debout", "", { connu: true }],
    ["garde-louche", "c", "{a} monte la garde avec une louche.", "a", "guette debout", "louche", { connu: true }],
    ["feu-baisse", "r", "Le feu baisse d’un coup, puis repart. Isaure ne dit rien.", "isaure", "guette", "baton", { connu: true }],
    ["cordes", "c", "{a} vérifie les cordes de défense. {b} vérifie {a}.", "a b", "tirer debout", "", { connu: true }],
  ],
  "Un jour où l’on a bougé": [
    ["tour-course", "c", "{a} fait un tour de place en courant, pour t’imiter.", "a", "course joie", "", { jour: "seance" }],
    ["tous-saluent", "r", "{a} te salue, puis {b}, puis tout le village.", "a b", "saluer", "", { jour: "seance" }],
    ["muscles", "c", "{a} montre ses muscles à {b}. {b} cherche lesquels.", "a b", "debout parler", "", { jour: "seance" }],
    ["etirement", "c", "{a} s’étire au milieu de la place, très au sérieux.", "a", "saluer debout", "", { jour: "seance" }],
    ["eau-fraiche", "c", "{a} a posé un seau d’eau fraîche pour toi.", "a", "seau pencher", "seau", { jour: "seance" }],
    ["buche-toi", "c", "Isaure ajoute une bûche en ton honneur. Elle niera.", "isaure", "pencher debout", "", { jour: "seance" }],
  ],
  "Un jour de repos": [
    ["lent", "c", "Jour lent. {a} n’a rien fait, et c’est réussi.", "a", "assis", "", { jour: "repos" }],
    ["banc-long", "c", "{a} et {b} ont passé la journée sur le banc.", "a b", "assis parler", "", { jour: "repos" }],
    ["feu-lent", "c", "Personne ne court. Même le feu prend son temps.", "", "", "", { jour: "repos" }],
    ["demain", "c", "{a} remet tout à demain, et s’assoit.", "a", "assis", "", { jour: "repos" }],
    ["rien", "r", "{a} apprend à {b} à ne rien faire. {b} a un vrai talent.", "a b", "assis debout", "", { jour: "repos" }],
  ],
  "Des liens qui se voient": [
    ["bols", "c", "Isaure et Joren mangent côte à côte, sans parler.", "isaure joren", "assis", "", { apres: "isaure-3" }],
    ["nine-feu", "r", "Nine garde le feu. Isaure fait semblant de dormir.", "nine isaure", "assis pencher", "", { apres: "isaure-6" }],
    ["tambour", "c", "Joren joue du seau. Sacha bat des mains, à côté du rythme.", "joren sacha", "ouvrage joie", "seau", { apres: "joren-5" }],
    ["rouge-gorge", "c", "Marthe laisse un ver à son rouge-gorge. Par hasard.", "marthe", "pencher", "beche", { apres: "marthe-1", dessin: "rouge-gorge" }],
    ["rang-nine", "c", "Nine arrose son rang. Marthe arrose le reste.", "nine marthe", "seau pencher", "seau", { apres: "marthe-5" }],
    ["petit-pain", "c", "Lison vend d’abord les pains de Nine.", "lison", "outil parler", "pain", { apres: "lison-6" }],
    ["tomaz-thais", "c", "Tomaz tend un marteau. Thaïs le demandait justement.", "tomaz thais", "marteau debout", "marteau", { apres: "thais-3" }],
    ["couvert", "c", "Basile met une place pour Odile avant de la voir.", "basile", "porte saluer", "", { apres: "odile-4" }],
    ["eau-chaude", "c", "Basile redemande de sa tisane préférée. Solène met de l’eau à chauffer.", "basile solene", "parler ouvrage", "casserole", { apres: "solene-5" }],
    ["conseil", "c", "Cyprien demande un prix à Nine. Elle répond en cailloux.", "cyprien nine", "parler", "", { apres: "cyprien-6" }],
    ["regles", "c", "Nine explique les règles. Sacha découvre son propre jeu.", "nine sacha", "parler joie", "pierre", { apres: "sacha-6" }],
    ["pere-fille", "c", "Ruben et Nine guettent ensemble. Elle voit tout en premier.", "ruben nine", "guette saluer", "", { apres: "ruben-4" }],
    ["retour-lac", "r", "Isaure et Gil reviennent du lac. Isaure sourit presque.", "isaure gil", "marche outil_marche", "rame", { apres: "gil-6" }],
    ["mesure", "c", "Maïa joue, Thaïs frappe. {a} marche en mesure sans le vouloir.", "maia thais a", "marteau joie marche", "marteau", { apres: "thais-6", dessin: "flûte" }],
    ["dictee", "c", "Anselme dicte, Nine écrit. Elle corrige Anselme.", "anselme nine", "parler ouvrage", "cahier", { apres: "nine-5" }],
  ],
};
const RARETES = { c: "courante", r: "rare", t: "très rare" };
const SURPRISES = Object.freeze(Object.entries(LIGNES).flatMap(([famille, L]) => L.map(([id, rarete, texte, qui, gestes, objets, o = {}]) =>
  ({ id, famille, rarete, texte, qui: qui.split(" ").filter(Boolean), gestes: gestes.split(" ").filter(Boolean), objets: objets.split(" ").filter(Boolean), ...o }))));
const FAMILLES = Object.keys(LIGNES);
/** Pose les noms dans le texte : « {a} », et « {de a} » pour « de Joren » ou « d’Isaure ». */
const ecrire = (texte, noms) => texte.replace(/\{(de )?([ab])\}/g, (_, de, k) => (de ? (/^[AEIOUYÉH]/.test(noms[k]) ? "d’" : "de ") : "") + noms[k]);
return { RARETES, SURPRISES, FAMILLES, ecrire };
  })();
  M["progression/dessins.mjs"] = (() => {
/* Ce que le prototype du village sait déjà montrer (claude/vrai-jeu et claude/finition-visuelle, relevé le 29/12/2026). Le reste demande du dessin.
   À mettre à jour quand un geste, un objet ou une personne arrive : les listes de travail se recalculent toutes seules. */
const GESTES = ["debout", "parler", "marche", "course", "porte", "seau", "assis", "raconte", "pencher", "marteau", "fendre", "balayer", "pecher", "saluer", "joie", "abri", "guette", "ouvrage", "etendre", "manivelle", "tirer", "outil", "outil_marche"];
const OBJETS = ["hache", "marteau", "balai", "louche", "canne", "baton", "seau", "panier", "poutre", "pierre", "gerbe", "linge", "casserole", "beche", "rame", "cahier", "lanterne", "pommes", "pain"];
const PERSONNES = ["isaure", "joren", "marthe", "lison", "tomaz", "odile", "sacha", "gil", "anselme"];
const BATIS = ["puits", "auberge", "tour"];
/** Le prototype n'a qu'une lumière, celle du matin, et un seul temps, le beau. */
const HEURES = ["matin", "jour"], TEMPS = ["soleil", "nuages", "vent"];

/** Ce qu'il faut encore dessiner pour montrer une chose. Une liste vide : faisable aujourd'hui. qui : les personnes choisies, quand la chose en laisse le choix. */
function aDessiner(m, qui = m.qui || []) {
  const L = m.dessin ? [m.dessin] : [];
  for (const q of qui) if (!PERSONNES.includes(q)) L.push(`personne : ${q}`);
  if (m.batiment && !BATIS.includes(m.batiment)) L.push(`bâtiment : ${m.batiment}`);
  if (m.heure && !HEURES.includes(m.heure)) L.push(`lumière : ${m.heure}`);
  if (m.temps && !TEMPS.includes(m.temps)) L.push(`temps : ${m.temps}`);
  return L;
}
return { GESTES, OBJETS, PERSONNES, BATIS, HEURES, TEMPS, aDessiner };
  })();
  M["progression/surprises.mjs"] = (() => {
/* Le moteur des surprises : ce qu'il y a de petit à voir aujourd'hui. Une ou deux choses, jamais une récompense.
   Fonction pure : même village, même jour, même mémoire, même réponse. Ni horloge, ni hasard, ni réseau, ni lieu de la personne. */
const { nombre, tirage } = M["economie/regles.mjs"];
const { HABITANTS } = M["progression/habitants.mjs"];
const { SURPRISES, ecrire } = M["progression/bibliotheque.mjs"];
const { aDessiner } = M["progression/dessins.mjs"];

const DEUX = 0.45; // la part des jours avec deux choses au lieu d'une
const DECOUVERTE = 28; // jours pendant lesquels tout peut être inédit
const INEDIT = 5; // ensuite, une chose jamais vue tous les cinq jours au plus : la réserve dure deux ans
const REVOIR = { c: 24, r: 60, t: 200 }; // jours avant de revoir la même chose
const DISTANCE = 14; // jamais moins, même quand le village est petit
const POIDS = { c: 6, r: 2.5, t: 0.8 };

const SAISONS = ["hiver", "hiver", "printemps", "printemps", "printemps", "ete", "ete", "ete", "automne", "automne", "automne", "hiver"];
const saisonDe = (jour) => SAISONS[Number(jour.slice(5, 7)) - 1];
/** Le temps qu'il fait au village : inventé, d'après la saison et la graine. Il tient deux jours au moins. Aucune localisation. */
const CIEL = { hiver: "neige neige pluie nuages nuages brume soleil vent", printemps: "pluie pluie soleil soleil soleil nuages vent brume", ete: "soleil soleil soleil soleil nuages vent orage pluie", automne: "pluie pluie vent vent brume nuages soleil soleil" };
function tempsDe(graine, jour) {
  const ciel = CIEL[saisonDe(jour)].split(" ");
  return ciel[Math.floor(tirage(graine ^ 0x3e7, Math.floor(nombre(jour) / 2)) * ciel.length)];
}

/** Une chose peut-elle se voir ici, aujourd'hui, à cette heure ? */
function possible(x, c) {
  const la = (id) => c.habitants.includes(id), fixes = x.qui.filter((q) => q.length > 1), libres = x.qui.length - fixes.length;
  return fixes.every(la) && c.habitants.filter((h) => !fixes.includes(h) && !x.sauf?.includes(h)).length >= libres
    && (!x.saison || x.saison === saisonDe(c.jour)) && (!x.temps || x.temps.includes(c.temps)) && (!x.heure || x.heure === c.heure) && (!x.batiment || Boolean(c.batiments[x.batiment]))
    && (!x.jour || x.jour === (c.bouge ? "seance" : "repos")) && (!x.apres || c.moments.includes(x.apres)) && (!x.connu || c.connus) && (!x.semaine || c.age >= x.semaine * 7);
}

/**
 * Ce qu'il y a à voir ce jour-là.
 * @param {{ graine: number, ouvert: string, jour: string, heure?: "matin"|"jour"|"soir"|"nuit", habitants: string[], batiments?: object, moments?: string[], connus?: boolean, bouge?: boolean, memoire?: object, dessine?: boolean }} o
 *   heure : celle de la première visite du jour. memoire : ce que rend retenir(), gardé par l'appelant. dessine : ne montrer que ce que le prototype sait déjà faire.
 * @returns {{ id: string, texte: string, qui: string[], neuve: boolean, rarete: string }[]}
 */
function surprises({ graine, ouvert, jour, heure = "jour", habitants, batiments = {}, moments = [], connus = false, bouge = false, memoire = {}, dessine = false }) {
  const n = nombre(jour), age = n - nombre(ouvert), c = { jour, heure, habitants, batiments, moments, connus, bouge, age, temps: tempsDe(graine, jour) };
  // Rouvrir le jeu le même jour montre la même chose, même si l'heure a tourné.
  if (memoire.jour === jour) return memoire.prises;
  const vu = memoire.vues || {}, des = (k) => tirage(graine ^ 0x5eed, n * 32 + k), premieres = memoire.inedit ? n - nombre(memoire.inedit) : Infinity;
  const combien = des(0) < DEUX ? 2 : 1, prises = [], familles = [];
  for (let i = 0; i < combien; i++) {
    const la = SURPRISES.filter((x) => possible(x, c) && !prises.some((p) => p.id === x.id) && !familles.includes(x.famille)), age_ = (x) => (vu[x.id] ? n - nombre(vu[x.id]) : Infinity);
    const inedites = la.filter((x) => !vu[x.id]), revues = la.filter((x) => vu[x.id] && age_(x) >= REVOIR[x.rarete]);
    const neuf = inedites.length && (age < DECOUVERTE || (premieres >= INEDIT && !prises.some((p) => p.neuve)) || !revues.length);
    let choix = neuf ? inedites : revues;
    if (!choix.length) choix = la.filter((x) => age_(x) >= DISTANCE);
    if (dessine) choix = choix.filter((x) => !aDessiner(x, x.qui.filter((q) => q.length > 1)).length);
    if (!choix.length) break;
    // Un tirage au poids : une chose de la saison, de l'heure ou du temps passe plus souvent, parce qu'elle ne peut pas attendre.
    const poids = choix.map((x) => POIDS[x.rarete] * (x.saison || x.temps || x.heure ? 2 : 1) * (x.apres ? 2 : 1));
    let r = des(1 + i * 8) * poids.reduce((a, b) => a + b, 0), k = 0;
    while (k < choix.length - 1 && (r -= poids[k]) > 0) k++;
    const x = choix[k], fixes = x.qui.filter((q) => q.length > 1);
    // Qui joue la scène : des personnes présentes, pas deux fois les mêmes dans la journée.
    const libres = habitants.filter((h) => !fixes.includes(h) && !x.sauf?.includes(h) && (!dessine || !aDessiner({}, [h]).length));
    const ordre = libres.map((h, j) => [des(2 + i * 8 + (j % 6)) + tirage(graine, n * 16 + j) + (prises.some((p) => p.qui.includes(h)) ? 2 : 0), h]).sort((a, b) => a[0] - b[0]).map((y) => y[1]);
    const lettres = x.qui.filter((q) => q.length === 1);
    if (ordre.length < lettres.length) break;
    const noms = Object.fromEntries(lettres.map((l, j) => [l, HABITANTS[ordre[j]].nom]));
    prises.push({ id: x.id, texte: ecrire(x.texte, noms), qui: [...fixes, ...lettres.map((_, j) => ordre[j])], neuve: !vu[x.id], rarete: x.rarete });
    familles.push(x.famille);
  }
  return prises;
}
/** La mémoire après la visite, à garder : le dernier jour de chaque chose vue, celui du dernier inédit, et ce qu'on a montré aujourd'hui. */
const retenir = (memoire, jour, prises) => ({ vues: { ...memoire.vues, ...Object.fromEntries(prises.map((p) => [p.id, jour])) }, inedit: prises.some((p) => p.neuve) ? jour : memoire.inedit, jour, prises });
return { DEUX, DECOUVERTE, INEDIT, REVOIR, DISTANCE, saisonDe, tempsDe, possible, surprises, retenir };
  })();
  M["progression/annee.mjs"] = (() => {
/* Ce qui change tout seul au village, sans rien acheter : les fêtes, les saisons, le temps qui passe. C'est ce qui porte la deuxième année.
   Tout attend la personne : rien n'est perdu quand elle s'absente, et une seule chose se montre par jour. Fonction pure. */
const { nombre } = M["economie/regles.mjs"];
const { saisonDe } = M["progression/surprises.mjs"];

const FETE_ATTEND = 30; // jours pendant lesquels une fête attend qu'on passe ; elle a lieu ce jour-là
/** Neuf fêtes inventées. date : quand elle peut commencer. Une ligne par année au village, puis on recommence. avec : qui doit être là. */
const FETES = Object.freeze([
  { id: "lanternes", nom: "La nuit des lanternes", date: "01-20", ans: ["Une lanterne devant chaque porte. Personne ne dort tôt.", "Cette année, les lanternes descendent jusqu’au lac.", "Chacun accroche une lanterne pour quelqu’un d’autre."], dessin: "lumière du soir" },
  { id: "crepes", nom: "Le concours de crêpes", date: "02-20", ans: ["Tout le monde fait sauter une crêpe. Le toit en garde une.", "Isaure gagne le concours. Elle demande qu’on n’en parle pas.", "On retrouve la crêpe du toit. Elle a gelé."], dessin: "crêpes" },
  { id: "semis", nom: "Le premier semis", date: "03-28", ans: ["Chacun plante une graine sans dire laquelle.", "Les graines de l’an passé ont fleuri. Marthe reconnaît tout.", "On sème un grand rond au milieu du pré."], dessin: "fleurs" },
  { id: "peinture", nom: "Le jour des volets", date: "05-10", ans: ["On repeint les volets. Il y a plus de peinture sur les gens.", "Les volets changent de couleur. Tomaz demande une seule teinte.", "Chacun peint le volet de son voisin. En secret."], dessin: "volets de couleur" },
  { id: "courte", nom: "La nuit la plus courte", date: "06-19", ans: ["On attend le jour autour du feu. Il arrive vite.", "On attend le jour au bord du lac, les pieds dans l’eau.", "Cette fois, tout le monde s’endort avant le jour."], dessin: "lumière de l’aube" },
  { id: "table", nom: "La grande table", date: "08-08", ans: ["Une seule table traverse la place. Il manque trois chaises.", "La table est plus longue que la place. On mange dans le pré.", "Chaque chaise porte un nom. La tienne aussi."], dessin: "longue table" },
  { id: "pommes", nom: "La fête des pommes", date: "09-25", ans: ["On presse les pommes. Les abeilles s’invitent.", "La plus grosse pomme porte un chapeau.", "On plante un pépin de la première récolte."], dessin: "pressoir" },
  { id: "courges", nom: "Les grimaces", date: "10-28", ans: ["On creuse des courges. Une ressemble à Joren.", "Cette année, les courges sourient toutes.", "Les courges ont des chapeaux. Personne ne sait qui a fait ça."], dessin: "courges creusées" },
  { id: "soupe", nom: "La longue soupe", date: "12-18", ans: ["Chacun met un légume dans la marmite. Elle déborde.", "La soupe a cuit trois jours. Elle a presque un prénom.", "On garde un bol pour qui passera sur la route."], dessin: "marmite" },
]);
/** Une saison ne revient pas pareille : trois visages chacune, à tour de rôle. */
const SAISONS = Object.freeze({
  hiver: ["Il a neigé sur les toits. Le village parle plus bas.", "Un hiver de gel : le bord du lac craque le matin.", "Un hiver doux : la brume monte du lac tous les matins."],
  printemps: ["Le pré est jaune d’un bord à l’autre.", "Le ruisseau a débordé un peu. Il y a des reflets partout.", "Les arbres sont en fleurs avant tout le monde."],
  ete: ["L’herbe est haute. On y perd un seau, puis Joren.", "Un été sec : le lac laisse voir une petite plage.", "Un été d’orages : tout est très vert."],
  automne: ["Les arbres sont rouges, tous le même jour.", "Un automne de vent : des feuilles volent jusque dans le puits.", "Un automne d’or, qui n’en finit pas."],
});
/** Ce que le temps fait, tout seul. ans et jours : depuis l'ouverture, ou depuis l'arrivée de « qui ». */
const TEMPS_QUI_PASSE = Object.freeze([
  ["sentier", 20, "Un sentier se dessine là où tout le monde passe.", {}],
  ["mousse", 75, "De la mousse pousse sur la margelle du puits.", {}],
  ["arbre-1", 120, "Le petit arbre de la place a gagné une branche.", {}],
  ["nid", 190, "Un nid est apparu sous le toit le plus haut.", {}],
  ["lierre", 255, "Du lierre grimpe sur le vieux mur.", {}],
  ["arbre-2", 330, "L’arbre de la place fait enfin de l’ombre à quelqu’un.", {}],
  ["anniversaire", 365, "Il y a un an, il n’y avait ici qu’un puits cassé.", { dessin: null }],
  ["volets", 400, "Le bois des portes a pris la couleur des mains.", {}],
  ["taille-1", 180, "Nine n’atteint toujours pas la corde. Il manque un doigt.", { qui: "nine", dessin: "Nine un peu plus grande" }],
  ["verger", 450, "Les pépins d’Odile ont fait de petits arbres.", { avec: "odile" }],
  ["banc", 480, "Le banc du puits a deux creux, là où l’on s’assoit.", {}],
  ["abeilles", 520, "Un essaim s’est installé dans le mur, plein sud.", {}],
  ["arbre-3", 560, "L’arbre de la place porte ses premiers fruits.", {}],
  ["taille-2", 500, "Nine touche la corde du puits. Tout le village l’a su.", { qui: "nine", dessin: "Nine un peu plus grande" }],
  ["famille-renard", 620, "On compte plus de renards qu’avant. Ils comptent aussi.", { dessin: "renards" }],
  ["chemin-lac", 660, "Le chemin du lac est devenu une vraie route.", {}],
  ["deux-ans", 730, "Deux ans. Personne ne se souvient du silence.", { dessin: null }],
].map(([id, jours, texte, o]) => ({ id, jours, texte, dessin: "décor qui change avec le temps", ...o })));

/** L'hiver commence en décembre et porte le numéro de l'année qui vient. */
const anneeDe = (jour) => Number(jour.slice(0, 4)) + (jour.slice(5, 7) === "12" ? 1 : 0);

/**
 * Ce qui a changé depuis la dernière fois : une chose, ou null.
 * @param {{ ouvert: string, jour: string, habitants: Record<string, string>, vus?: Record<string, string> }} o  habitants : { id: jour d'arrivée } ; vus : { id: jour où on l'a vu }, gardé par l'appelant.
 */
function change({ ouvert, jour, habitants, vus = {} }) {
  const n = nombre(jour), an = Number(jour.slice(0, 4)), age = n - nombre(ouvert), premiere = Number(ouvert.slice(0, 4)), neuf = (id) => !vus[id];
  if (Object.values(vus).includes(jour)) return null;
  for (const a of [an, an - 1]) for (const f of FETES) {
    const debut = `${a}-${f.date}`, depuis = n - nombre(debut), id = `fete-${f.id}-${a}`;
    // La fête tombe au moins une semaine après l'ouverture : la première semaine a déjà ses arrivées.
    if (depuis >= 0 && depuis < FETE_ATTEND && nombre(debut) - nombre(ouvert) >= 7 && neuf(id)) return { id, genre: "fete", nom: f.nom, texte: f.ans[(a - premiere) % f.ans.length], dessin: f.dessin };
  }
  // La saison de l'ouverture n'est pas une nouveauté : on ne connaît qu'elle.
  const saison = saisonDe(jour), annee = anneeDe(jour), id = `saison-${saison}-${annee}`;
  if (neuf(id) && id !== `saison-${saisonDe(ouvert)}-${anneeDe(ouvert)}`) return { id, genre: "saison", texte: SAISONS[saison][(annee - premiere) % 3], dessin: `décor : ${saison}` };
  const t = TEMPS_QUI_PASSE.find((x) => neuf(x.id) && (x.qui ? habitants[x.qui] && n - nombre(habitants[x.qui]) >= x.jours : age >= x.jours) && (!x.avec || habitants[x.avec]));
  return t ? { id: t.id, genre: "temps", texte: t.texte, dessin: t.dessin || undefined } : null;
}
return { FETE_ATTEND, FETES, SAISONS, TEMPS_QUI_PASSE, change };
  })();
  M["progression/visite.mjs"] = (() => {
/* Ce qu'il y a à voir aujourd'hui, et ce qu'on a vu. Les trois moteurs (année, moments, surprises) derrière deux fonctions pures.
   Le village d'une personne : { partie, memoire, changes }. partie : voir partie.mjs. memoire et changes : ce qu'elle a déjà vu. Tout se range en JSON. */
const { nouvelle } = M["progression/partie.mjs"];
const { MOMENTS, momentPret, vivre } = M["progression/habitants.mjs"];
const { retenir, surprises } = M["progression/surprises.mjs"];
const { change } = M["progression/annee.mjs"];

const village = (o) => ({ partie: nouvelle(o), memoire: {}, changes: {} });

/**
 * @param {{ jour: string, heure?: "matin"|"jour"|"soir"|"nuit", bouge?: boolean, dessine?: boolean }} o  bouge : une séance aujourd'hui. dessine : seulement ce que le prototype sait montrer.
 * @returns {{ change: object|null, moment: object|null, surprises: object[] }}  à montrer dans cet ordre : le changement, le moment, puis les surprises, au hasard d'une balade.
 */
function aVoir({ partie: s, memoire, changes }, { jour, heure = "jour", bouge = false, dessine = false }) {
  const { habitants, moments } = s.progres;
  return {
    change: change({ ouvert: s.ouvert, jour, habitants, vus: changes }),
    moment: momentPret(s, jour),
    surprises: surprises({ graine: s.graine, ouvert: s.ouvert, jour, heure, habitants: Object.keys(habitants), batiments: s.batiments, moments: MOMENTS.filter((m) => (moments[m.qui[0]]?.vus || 0) > m.rang).map((m) => m.id), connus: s.connus.length > 0, bouge, memoire, dessine }),
  };
}
/** À appeler quand la personne a vraiment vu la chose. Ce qui n'est pas passé ici attend : rien ne se perd. */
function vu(v, jour, { change: c, moment, surprises: p }) {
  return { partie: moment ? vivre(v.partie, moment, jour) : v.partie, memoire: p ? retenir(v.memoire, jour, p) : v.memoire, changes: c ? { ...v.changes, [c.id]: jour } : v.changes };
}
return { village, aVoir, vu };
  })();
  const api = Object.assign({ M }, M["progression/surprises.mjs"], M["progression/habitants.mjs"], M["progression/visite.mjs"]);
  root.TitanVillageVie = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
