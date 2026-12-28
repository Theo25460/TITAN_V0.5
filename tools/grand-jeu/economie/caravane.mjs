/* LE GRAND JEU, la caravane : ce que les pas font avancer. Proposition du 28/12/2026, branchée nulle part.
   Pur : ni page, ni capteur, ni réseau, ni horloge. Le nombre de pas est toujours donné, jamais lu ici.
   Les pas ne donnent ni pièce, ni Élan, ni XP. Rien ne se perd, rien ne recule : la caravane s'arrête et attend. */
import { nombre } from "./regles.mjs";

export const PLAFOND_JOUR = 8000; // au-delà, la caravane est arrivée pour aujourd'hui
export const ETAPE = 35000; // une arrivée par semaine environ, à 4 000 ou 5 000 pas par jour
/** Une minute d'activité vaut deux cents pas : 175 minutes font une étape, sans aucun capteur. */
export const PAS_PAR_MINUTE = 200;
export const RELECTURE = 30; // jours relus. Les sources gardent moins : une semaine pour l'iPhone et Santé Connect
export const PAS_MAX = 100000; // au-delà, le nombre est une erreur de capteur

/** Les routes, dans l'ordre, et leur nombre d'étapes. Une route parcourue garde ses couleurs. Noms provisoires. */
export const ROUTES = Object.freeze([["aube-1", 3], ["aube-2", 4], ["marees-1", 5], ["marees-2", 6], ["forge-1", 7], ["forge-2", 8], ["aurores-1", 9], ["aurores-2", 10]].map(([id, etapes]) => ({ id, etapes })));
export const ETAPES_TOTAL = ROUTES.reduce((t, r) => t + r.etapes, 0);
export const TROUVAILLES_PAR_ROUTE = 3;
export const VOYAGEURS = 20;
export const RUMEUR_TOUS = 3; // un voyageur sur trois indique un lieu caché
export const HABITANT_TOUS = 5; // un voyageur sur cinq reste au village
/** Des planches paient une partie d'une réparation, en pièces. Une réparation entière, à chaque fois, finirait le village quatre à six semaines plus tôt : essayé. */
export const PLANCHES = 25;
export const AIDE_TOUS = 2; // une arrivée sur deux propose une aide au village
export const AIDES = Object.freeze(["planches", "renseignement"]); // ce qui touche au village : une seule des deux par arrivée, chacune son tour

/** Ce que vaut une journée : le plus grand des deux, pas ou minutes, jamais la somme. Les pas d'une séance ne comptent donc pas deux fois.
    pas : un nombre, ou un par source (téléphone, montre) : le plus grand. minutes : les séances du jour, et ce que la personne déclare en plus. */
export function journee({ pas = 0, minutes = 0 }) {
  const bon = (n, max) => (Number.isFinite(n) && n > 0 && n <= max ? Math.floor(n) : 0);
  const marche = Math.max(0, ...[].concat(pas).map((n) => bon(n, PAS_MAX)));
  return Math.min(PLAFOND_JOUR, Math.max(marche, bon(minutes, 1440) * PAS_PAR_MINUTE));
}

/** Une caravane neuve. mondes : ceux où les « Sentiers du Titan » avaient déjà fait découvrir un lieu ; leur première route est en couleurs dès le départ.
    La caravane y passera quand même : ses rencontres et ses trouvailles restent à vivre. */
export const neuve = (mondes = []) => ({ acquises: ROUTES.map((r) => r.id).filter((id) => mondes.some((m) => id === `${m}-1`)), livre: {}, total: 0, choisies: 0, planches: 0, renseigne: false, voyageurs: 0, trouvailles: {} });

/** Compte les jours donnés, [{ jour, pas, minutes }]. Relire le même jour n'ajoute que la différence ; un nombre plus petit ne reprend rien. */
export function marcher(caravane, jours, { ouvert, aujourdhui }) {
  const c = { ...caravane, livre: {} }, garde = (j) => j >= ouvert && j <= aujourdhui && nombre(aujourdhui) - nombre(j) < RELECTURE;
  for (const [j, n] of Object.entries(caravane.livre)) if (garde(j)) c.livre[j] = n;
  for (const x of jours) {
    if (!garde(x.jour)) continue;
    const plus = journee(x) - (c.livre[x.jour] || 0);
    if (plus > 0) { c.livre[x.jour] = (c.livre[x.jour] || 0) + plus; c.total += plus; }
  }
  return c;
}

export const arrivees = (c) => Math.floor(c.total / ETAPE);
export const enAttente = (c) => arrivees(c) - c.choisies;
/** Où mène la n-ième arrivée (à partir de 1) : { route, etape, fin }. Toutes les routes finies, la caravane les refait dans le même ordre. */
export function lieu(n) {
  let e = (n - 1) % ETAPES_TOTAL;
  for (const r of ROUTES) { if (e < r.etapes) return { route: r.id, etape: e + 1, fin: e + 1 === r.etapes }; e -= r.etapes; }
}
/** Les routes qui ont repris leurs couleurs, pour toujours. */
export function couleurs(c) {
  let reste = arrivees(c);
  return ROUTES.filter((r) => (reste -= r.etapes) >= 0 || c.acquises.includes(r.id)).map((r) => r.id);
}
/** Les trois choses proposées à la prochaine arrivée à ouvrir. Sans hasard. Rien d'inutile : ni planches en double, ni renseignement déjà connu. Un récit prend la place de ce qui est épuisé. */
export function offre(c, { devine = false } = {}) {
  if (enAttente(c) <= 0) return [];
  const n = c.choisies + 1, { route } = lieu(n), utile = { planches: !c.planches, renseignement: !c.renseigne && !devine };
  const tour = Math.floor(n / AIDE_TOUS), aides = n % AIDE_TOUS ? [] : [AIDES[tour % 2], AIDES[(tour + 1) % 2]].filter((x) => utile[x]), sort = aides.slice(0, 1);
  if (c.voyageurs < VOYAGEURS) sort.push("voyageur");
  if ((c.trouvailles[route] || 0) < TROUVAILLES_PAR_ROUTE) sort.push("trouvaille");
  if (sort.length < 3) sort.push(...aides.slice(1), "recit");
  return sort.slice(0, 3);
}
/** Prend une des choses proposées. Rend { caravane, evenement }. */
export function choisir(c, quoi, o) {
  if (!offre(c, o).includes(quoi)) return null;
  const n = c.choisies + 1, { route, fin } = lieu(n), s = { ...c, choisies: n, trouvailles: { ...c.trouvailles } }, evenement = { type: "arrivee", quoi, route, fin };
  if (quoi === "planches") s.planches = 1;
  if (quoi === "renseignement") s.renseigne = true;
  if (quoi === "trouvaille") s.trouvailles[route] = (s.trouvailles[route] || 0) + 1;
  if (quoi === "voyageur") { s.voyageurs++; evenement.rumeur = s.voyageurs % RUMEUR_TOUS === 0; evenement.habitant = s.voyageurs % HABITANT_TOUS === 0; }
  return { caravane: s, evenement };
}
/** Les habitants venus par la route, et les lieux cachés qu'ils ont indiqués. */
export const venus = (c) => Math.floor(c.voyageurs / HABITANT_TOUS);
export const rumeurs = (c) => Math.floor(c.voyageurs / RUMEUR_TOUS);
