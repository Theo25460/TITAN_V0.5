/* Ce qui change tout seul au village, sans rien acheter : les fêtes, les saisons, le temps qui passe. C'est ce qui porte la deuxième année.
   Tout attend la personne : rien n'est perdu quand elle s'absente, et une seule chose se montre par jour. Fonction pure. */
import { nombre } from "../economie/regles.mjs";
import { saisonDe } from "./surprises.mjs";

export const FETE_ATTEND = 30; // jours pendant lesquels une fête attend qu'on passe ; elle a lieu ce jour-là
/** Neuf fêtes inventées. date : quand elle peut commencer. Une ligne par année au village, puis on recommence. avec : qui doit être là. */
export const FETES = Object.freeze([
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
export const SAISONS = Object.freeze({
  hiver: ["Il a neigé sur les toits. Le village parle plus bas.", "Un hiver de gel : le bord du lac craque le matin.", "Un hiver doux : la brume monte du lac tous les matins."],
  printemps: ["Le pré est jaune d’un bord à l’autre.", "Le ruisseau a débordé un peu. Il y a des reflets partout.", "Les arbres sont en fleurs avant tout le monde."],
  ete: ["L’herbe est haute. On y perd un seau, puis Joren.", "Un été sec : le lac laisse voir une petite plage.", "Un été d’orages : tout est très vert."],
  automne: ["Les arbres sont rouges, tous le même jour.", "Un automne de vent : des feuilles volent jusque dans le puits.", "Un automne d’or, qui n’en finit pas."],
});
/** Ce que le temps fait, tout seul. ans et jours : depuis l'ouverture, ou depuis l'arrivée de « qui ». */
export const TEMPS_QUI_PASSE = Object.freeze([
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
export function change({ ouvert, jour, habitants, vus = {} }) {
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
