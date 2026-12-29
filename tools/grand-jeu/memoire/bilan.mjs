/* Le bilan du mois : une lettre d'Isaure, cinq lignes au plus. Des phrases à la suite, jamais une liste de chiffres. Deux faits de sport quand le mois en a,
   un seul sinon, aucun quand la personne n'a pas bougé : elle ne le relève pas. Une baisse n'est jamais dite, une absence non plus. Pur. */
import { FETES } from "../progression/annee.mjs";
import { REGLES_DU_VILLAGE, VERSION } from "./regles.mjs";
import { chronique, distance } from "./chronique.mjs";
import { villageAu } from "./journal.mjs";
import { enChiffres, enLettres, grand, remplir } from "./mots.mjs";
import * as T from "./textes-bilan.mjs";

const numeroDe = (mois) => Number(mois.slice(0, 4)) * 12 + Number(mois.slice(5, 7)) - 1;
const FORCE = ["premiere", "retour", "seuil", "compte", "plus-loin", "plus-haut", "plus-lourd", "nouveau-sport", "sport-retrouve"];
/** Le premier d'une liste, à tour de rôle : jamais deux fois de suite le même. */
const tour = (liste, k) => liste[((k % liste.length) + liste.length) % liste.length];
const le = (jour) => (jour.endsWith("-01") ? "le 1er" : `le ${Number(jour.slice(8))}`);

function faitDeSport(j, k) {
  const v = { le: le(j.jour), Le: grand(le(j.jour)) };
  if (j.type === "seuil") { v.quoi = T.SEUIL[j.famille].replace("{x}", enChiffres(j.seuil, 0)); v.Quoi = grand(v.quoi); }
  if (j.type === "compte") v.rang = T.RANG[j.combien];
  if (j.type === "plus-loin") Object.assign(v, { quoi: T.FEM[j.famille], valeur: j.famille === "natation" ? `${enChiffres(j.distance, 0)} m` : `${enChiffres(j.distance)} km` });
  if (j.type === "plus-lourd") v.valeur = `${enChiffres(j.charge)} kg`;
  if (j.type === "plus-haut") v.valeur = `${enChiffres(j.denivele, 0)} m`;
  return remplir(tour(T.FAIT[j.type], k), v);
}

/**
 * @param {object} o  village, seances, complet : comme lettreDuJour() de choisir.mjs. mois : « 2027-03 », un mois fini.
 * @returns {{ id: string, qui: "isaure", mois: string, texte: string, lignes: string[], regles: object } | null}  null : le village n'existait pas encore.
 */
export function bilan({ village, seances, complet, mois }) {
  if (mois < village.ouvert.slice(0, 7)) return null;
  const fin = `${mois}-${new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5, 7)), 0)).getUTCDate()}`, v = villageAu(village, fin), c = chronique(seances, { jour: fin, complet });
  const k = numeroDe(mois) - numeroDe(village.ouvert), an = Math.floor(k / 12), m = Number(mois.slice(5, 7)) - 1, du = (x) => x.jour.startsWith(mois), la = (l) => (Array.isArray(l) ? l.slice(1).every((q) => v.arrivees[q]) : true), texte = (l) => (Array.isArray(l) ? l[0] : l);
  const lignes = [], faites = c.sur ? c.seances.filter(du) : [], n = faites.length;

  /* Le sport : le compte, puis le plus grand jour du mois. */
  if (n === 1) lignes.push(tour(T.COMPTE_UNE, k));
  else if (n) lignes.push(remplir(tour(T.COMPTE.filter((x) => (v.arrivees.lison || !x.includes("Lison")) && (v.arrivees.marthe || !x.includes("Marthe"))), k), { N: grand(enLettres(n)) }));
  const [j] = c.jalons.filter((x) => du(x) && FORCE.includes(x.type) && (x.type !== "retour" || x.pause >= 21) && (x.type !== "compte" || T.RANG[x.combien]) && !(x.type === "plus-loin" && c.seances.some((s) => s.famille === x.famille && s.debut > x.seance.debut && distance(s) >= x.distance))).sort((a, b) => FORCE.indexOf(a.type) - FORCE.indexOf(b.type) || b.n - a.n);
  if (j) lignes.push(faitDeSport(j, c.jalons.filter((x) => x.type === j.type && x.n < j.n).length));

  /* Le village : ce qu'on a bâti, qui est arrivé, la fête, la visite. Deux au plus avec du sport, trois sans. */
  const choses = [];
  const premiers = v.finis.filter((b) => du(b) && b.niveau === 1), autres = v.finis.filter((b) => du(b) && b.niveau > 1), venus = Object.entries(v.arrivees).filter(([id, d]) => d.startsWith(mois) && T.ARRIVE[id]);
  if (v.complet?.startsWith(mois)) choses.push(T.COMPLET);
  if (venus.length) choses.push(T.ARRIVE[venus.at(-1)[0]] || T.ARRIVE.ruben);
  if (premiers.length) choses.push(T.BATI[premiers.at(-1).id][0]);
  const [fete] = Object.entries(v.changes).filter(([id, d]) => id.startsWith("fete-") && d.startsWith(mois)).map(([id]) => id.split("-"));
  if (fete && FETES.some((f) => f.id === fete[1])) choses.push(tour(T.FETE[fete[1]], an));
  if (autres.length && !v.finis.some((b) => b.id === autres.at(-1).id && b.niveau === 2 && b.jour < `${mois}-01`)) choses.push(T.BATI[autres.at(-1).id][1]);
  const visite = v.attaques.filter(du).at(-1);
  // Le premier passage, puis un mois sur quatre : c'est la vie du village, pas une nouvelle.
  if (visite && choses.length < 2 && (v.attaques[0].jour.startsWith(mois) || k % 4 === 2)) choses.push(tour(visite.crans ? T.CASSE : T.TIENT, Math.ceil(k / 4)));
  const calme = !n && !choses.length;
  if (!n && choses.length < 2) lignes.push(tour(T.CALME, k));
  lignes.push(...choses.slice(0, lignes.length ? 2 : 3));

  /* Un mois léger se remplit de petites choses du village, jamais d'un reproche. */
  const reserve = [0, 1].map((i) => T.DETAILS[m][(an * 2 + i) % 6]).filter(la).map(texte);
  while (lignes.length < (calme ? 4 : 3) && reserve.length) lignes.push(reserve.shift());
  lignes.splice(4);
  lignes.push(tour(T.APRES[m], an));
  return { id: `bilan/${mois}`, qui: "isaure", mois, texte: lignes.join(" "), lignes, regles: { village: REGLES_DU_VILLAGE, memoire: VERSION } };
}
