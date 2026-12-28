/* La vie du village : où l'on peut aller, et par où l'on passe. Vu de haut, sur un plan de 100 sur 72. Pur : aucune horloge, aucun hasard.
   Les états 1 à 10 viennent de js/core/hameau.js, les bâtiments de l'économie (tools/grand-jeu/economie/regles.mjs). Le plan, lui, est provisoire :
   l'artiste peut déplacer un lieu sans toucher aux journées. */

/** x, y : le centre. stade : l'état du village qui le fait exister. batiment : ou bien ce bâtiment, au niveau 1. couvert : à l'abri de la pluie.
    dedans : on n'y voit plus la personne. abri : on s'y réfugie quand la cloche sonne. */
export const LIEUX = {
  foyer: { nom: "Le feu", x: 50, y: 37, stade: 1 },
  place: { nom: "La place", x: 54, y: 45, stade: 1 },
  mur: { nom: "Le vieux mur", x: 42, y: 47, stade: 1, abri: true },
  banc: { nom: "Le banc", x: 61, y: 50, stade: 1 },
  tilleul: { nom: "Le tilleul", x: 69, y: 48, stade: 1 },
  chemin: { nom: "Le chemin", x: 50, y: 67, stade: 1 },
  rive: { nom: "La rive", x: 21, y: 33, stade: 1 },
  pre: { nom: "Le pré", x: 27, y: 62, stade: 1 },
  bois: { nom: "Le bois", x: 93, y: 61, stade: 1 },
  toit: { nom: "La première maison", x: 40, y: 31, stade: 2, couvert: true, dedans: true, abri: true },
  puits: { nom: "Le puits", x: 60, y: 34, stade: 3 },
  atelier: { nom: "L’atelier", x: 71, y: 29, stade: 4, couvert: true, dedans: true, abri: true },
  fil: { nom: "La maison du fil", x: 65, y: 19, stade: 4, couvert: true, dedans: true, abri: true },
  jardin: { nom: "Le jardin", x: 80, y: 45, stade: 5 },
  ponton: { nom: "Le ponton", x: 14, y: 22, stade: 6 },
  four: { nom: "Le four à pain", x: 41, y: 18, stade: 7, couvert: true, abri: true },
  troisieme: { nom: "La troisième maison", x: 31, y: 44, stade: 7, couvert: true, dedans: true, abri: true },
  maison: { nom: "La grande maison", x: 53, y: 14, stade: 8, couvert: true, dedans: true, abri: true },
  tour: { nom: "La tour de guet", x: 88, y: 13, stade: 9, batiment: "tour", couvert: true, dedans: true, abri: true },
  auberge: { nom: "L’auberge", x: 39, y: 58, batiment: "auberge", couvert: true, dedans: true, abri: true },
  forge: { nom: "La forge", x: 84, y: 30, batiment: "forge", couvert: true },
  ecurie: { nom: "L’écurie", x: 13, y: 52, batiment: "ecurie", couvert: true },
  infirmerie: { nom: "L’infirmerie", x: 28, y: 22, batiment: "infirmerie", couvert: true, dedans: true, abri: true },
  taniere: { nom: "La tanière du renard", x: 86, y: 55, batiment: "renard" },
  marche: { nom: "Le marché", x: 65, y: 59, batiment: "marche", couvert: true },
  remparts: { nom: "Les remparts", x: 74, y: 66, batiment: "remparts" },
};
/** Ce qu'un Effacé peut abîmer : ce qui a été bâti. */
export const BATIS = Object.keys(LIEUX).filter((id) => (LIEUX[id].stade ?? 2) > 1);

/** Les sentiers. Un sentier existe même si la maison au bout n'est pas encore debout : on y voit alors une ruine. */
const SENTIERS = `foyer-place foyer-toit foyer-puits foyer-mur foyer-maison place-mur place-banc place-puits banc-tilleul banc-marche tilleul-jardin tilleul-marche tilleul-puits
  puits-atelier atelier-fil atelier-forge fil-maison maison-four four-toit four-infirmerie infirmerie-rive infirmerie-toit rive-ponton rive-troisieme rive-ecurie troisieme-toit troisieme-mur
  troisieme-pre pre-ecurie pre-auberge auberge-mur auberge-chemin chemin-place chemin-remparts chemin-marche marche-remparts remparts-taniere taniere-jardin taniere-bois jardin-forge
  forge-tour atelier-tour`.split(/\s+/).map((s) => s.split("-"));
export { SENTIERS };

/** Chacun a sa place dans chaque lieu, toujours la même : deux personnes ne se superposent pas, et personne ne saute d'un point à l'autre. */
export const RANGS = ["isaure", "odile", "tomaz", "perrine", "ilde", "sacha", "joren", "marthe", "gil", "lison", "anselme", "renard"];
const arrondi = (n) => Math.round(n * 100) / 100;
export function place(lieu, qui) {
  const l = LIEUX[lieu], i = Math.max(0, RANGS.indexOf(qui)), a = (i * 5) / RANGS.length * 2 * Math.PI, r = 1.6 + (i % 3) * 0.9;
  return [arrondi(l.x + Math.cos(a) * r * 1.25), arrondi(l.y + Math.sin(a) * r)];
}
export const distance = ([a, b], [c, d]) => Math.hypot(a - c, b - d);

const voisins = {};
for (const [a, b] of SENTIERS) for (const [x, y] of [[a, b], [b, a]]) (voisins[x] ||= []).push([y, distance([LIEUX[x].x, LIEUX[x].y], [LIEUX[y].x, LIEUX[y].y])]);
/** Le plus court chemin entre deux lieux, comme une suite de lieux. Calculé une fois pour toutes. */
const ROUTES = {};
for (const depart of Object.keys(LIEUX)) {
  const loin = { [depart]: 0 }, avant = {}, reste = new Set(Object.keys(LIEUX));
  while (reste.size) {
    const u = [...reste].reduce((m, k) => ((loin[k] ?? Infinity) < (loin[m] ?? Infinity) ? k : m));
    reste.delete(u);
    for (const [v, d] of voisins[u] || []) if (loin[u] + d < (loin[v] ?? Infinity)) { loin[v] = loin[u] + d; avant[v] = u; }
  }
  for (const fin of Object.keys(LIEUX)) { const r = [fin]; while (r[0] !== depart) r.unshift(avant[r[0]]); ROUTES[`${depart}>${fin}`] = r; }
}
export const route = (a, b) => ROUTES[`${a}>${b}`];
const centre = (l) => [LIEUX[l].x, LIEUX[l].y];
/** Les points d'un trajet, de la place de quelqu'un ici à sa place là-bas. */
export const trace = (a, b, qui) => (a === b ? [place(a, qui)] : [place(a, qui), ...route(a, b).slice(1, -1).map(centre), place(b, qui)]);
/** Le bord du plan, là où la route arrive. */
export const SEUIL = [50, 75.5];
export const longueur = (points) => points.slice(1).reduce((t, p, i) => t + distance(points[i], p), 0);
/** Depuis un point quelconque d'un trajet, le plus court chemin vers un lieu. autour : les lieux aux deux bouts du morceau de sentier où l'on est. */
export function traceDepuis(point, autour, but, qui) {
  const choix = autour.map((l) => [point, ...route(l, but).slice(0, l === but ? 0 : -1).map(centre), place(but, qui)]);
  return choix.reduce((m, c) => (longueur(c) < longueur(m) ? c : m));
}
/** Où l'on est sur un trajet après une certaine distance : { point, rang } ; rang : le morceau de trajet. */
export function avancer(points, d) {
  for (let i = 1; i < points.length; i++) {
    const l = distance(points[i - 1], points[i]);
    if (d < l) { const q = d / l; return { point: [points[i - 1][0] + (points[i][0] - points[i - 1][0]) * q, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * q], rang: i }; }
    d -= l;
  }
  return { point: points.at(-1), rang: points.length - 1 };
}
/** Ce qui existe dans ce village. */
export function existe(lieu, village) {
  const l = LIEUX[lieu];
  return Boolean(l) && ((l.stade !== undefined && (village.stade || 1) >= l.stade) || (l.batiment !== undefined && (village.batiments?.[l.batiment] || 0) > 0));
}
