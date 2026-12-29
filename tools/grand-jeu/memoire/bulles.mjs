/* Les bulles de l'arbre à souvenirs. Toutes les vraies premières fois, tous les paliers, tous les records et la vie du village, sans limite de nombre.
   Tout est recalculé à chaque lecture : une séance supprimée ou corrigée emporte ou corrige ses bulles. Une séance n'en fait qu'une : la plus grande
   donne le nom, les autres se lisent dedans et comptent quand même pour le tri.
   Jamais inventé : sans le journal complet, aucune première fois ni aucun record. Jamais triste : ni pause, ni retour, ni baisse, ni casse.
   La date, le nom, la phrase et les chiffres sont gratuits. La page d'album derrière suit acces.mjs. Pur. */
import { genreDe } from "../phrases/sports.mjs";
import { chronique } from "./chronique.mjs";
import { duVillage } from "./souvenirs.mjs";
import { langue as parler } from "./langues/index.mjs";
import { enChiffres, remplir } from "./mots.mjs";
import { RECORD_ECART } from "./regles.mjs";
import { PALIERS } from "./mesures.mjs";
import * as T from "./textes-bulles.mjs";

export { TRIS, trier } from "./tri.mjs";
const COMPTES = [10, 25, 50, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000];
const CUMULS = { pied: [50, 100, 250, 500, 1000, 1500, 2000, 3000, 5000], velo: [100, 250, 500, 1000, 2000, 3000, 5000, 7500, 10000], natation: [10, 25, 50, 100, 200] };
const cumulDe = { course: "pied", marche: "pied", velo: "velo", natation: "natation" };
/** Ce que vaut chaque moment : 3 grand, 2 moyen, 1 petit. */
const GRANDS = { "course 10": 3, "course 21.1": 3, "course 42.2": 3, "velo 100": 3, "velo 200": 3, "natation 3": 3, "marche 30": 3 };
const enKm = (s) => (s.famille === "natation" ? (s.metres ? s.metres / 1000 : s.km) : s.km) || null;
const sur = (d, km) => d + 0.005 >= ({ 21.1: 21.0975, 42.2: 42.195 }[km] || Number(km));

export function duree(min) {
  const s = Math.round(min * 60), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h} h ${String(m).padStart(2, "0")}` : r ? `${m} min ${String(r).padStart(2, "0")} s` : `${m} min`;
}
const palier = (m) => (m < 60 ? `${m} minutes` : m % 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : m === 60 ? "une heure" : `${m / 60} heures`);
const longueur = (s) => (s.famille === "natation" ? `${enChiffres(s.metres || s.km * 1000, 0)} m` : `${enChiffres(s.km, 2)} km`);
/** Les vrais chiffres d'une séance, tels qu'ils ont été mesurés ou notés. */
const chiffres = (s) => [enKm(s) && longueur(s), s.minutes && duree(s.minutes), s.denivele >= 50 && !["natation", "muscu"].includes(s.famille) && `${enChiffres(s.denivele, 0)} m de montée`, s.charge && `${enChiffres(s.charge)} kg`, s.series && !enKm(s) && `${s.series} séries`].filter(Boolean).slice(0, 3).map((x) => x.replace(/ /g, " "));

/** Ce que le sport a de datable : { s, id, taille, tri, nom, phrase }. */
function moments(seances, jour, complet, nomDuSport) {
  const c = chronique(seances, { jour, complet }), out = [];
  if (!c.sur) return out;
  const dire = (s, id, taille, tri, nom, phrase, v = {}) => out.push({ s, id, taille, tri, nom: remplir(nom, v), phrase: remplir(phrase, v) });
  const genres = new Set(), loin = {}, vite = {}, total = {};
  c.seances.forEach((s, k) => {
    const g = genreDe(s.sport), cle = g === "yoga" || !T.PREMIER[g] ? s.sport : g, d = enKm(s), n = k + 1;
    if (!genres.has(cle) && s.famille !== "multi") {
      genres.add(cle);
      const [nom, phrase] = s.sport === "yoga" ? T.ARTICLE_YOGA : T.PREMIER[g] || T.PREMIER.autre;
      dire(s, `premier ${cle}`, k ? 2 : 3, "premieres", nom, k ? phrase : `${phrase} ${T.TOUTE_PREMIERE}`, { sport: nomDuSport(s.sport) });
    }
    const x = T.DISTANCE[s.famille];
    if (x && d) {
      const avant = loin[s.famille] || 0, cap = Object.keys(x).map(Number).sort((a, b) => a - b).findLast((km) => sur(d, km) && !sur(avant, km));
      if (cap) dire(s, `distance ${s.famille} ${cap}`, GRANDS[`${s.famille} ${cap}`] || 2, "premieres", ...x[cap]);
      loin[s.famille] = Math.max(avant, d);
    }
    for (const [km, t] of Object.entries(s.temps || {})) {
      const cles = PALIERS[s.famille][km], avant = vite[`${s.famille} ${km}`] ?? Infinity, p = cles.findLast((m) => t < m && avant >= m);
      if (p) dire(s, `temps ${s.famille} ${km} ${p}`, 3, "records premieres", T.SOUS, sur(Number(km) + 0.1, d) ? T.SOUS_PHRASE : t < s.minutes - 0.5 ? T.SOUS_DEDANS : T.SOUS_PHRASE, { quoi: T.QUOI[s.famille][km], temps: palier(p), km: longueur(s) });
      vite[`${s.famille} ${km}`] = Math.min(avant, t);
    }
    if (COMPTES.includes(n)) dire(s, `compte ${n}`, n % 100 ? 1 : 3, "", ...T.COMPTE, { n: enChiffres(n), avant: enChiffres(n - 1) });
    const q = cumulDe[s.famille];
    if (q && d) { const avant = total[q] || 0; total[q] = avant + d; const cap = CUMULS[q].findLast((m) => avant < m && total[q] >= m); if (cap) dire(s, `cumul ${q} ${cap}`, cap >= 1000 ? 3 : 1, "", ...T.CUMUL[q], { valeur: `${enChiffres(cap)} km` }); }
  });
  const dernier = {};
  for (const j of c.jalons) {
    if (!T.RECORD[j.type]) continue;
    const s = j.seance, k = `${j.type} ${j.famille || ""}`, texte = j.type === "plus-loin" ? T.RECORD[j.type][j.famille] : T.RECORD[j.type];
    if (dernier[k] !== undefined && j.n - dernier[k] < RECORD_ECART) continue; // deux records de suite n'en font qu'un
    dernier[k] = j.n;
    dire(s, `${j.type} ${s.id}`, 2, "records", ...texte, { valeur: j.type === "plus-lourd" ? `${enChiffres(j.charge)} kg` : j.type === "plus-haut" ? `${enChiffres(j.denivele, 0)} m` : longueur(s) });
  }
  return out;
}

/** Qui donne son nom à la séance : une première fois passe toujours avant un temps. */
const RANG = ["premier", "distance", "temps", "plus", "cumul", "compte"];
const rang = (m) => RANG.findIndex((r) => m.id.startsWith(r));
/** Ce qui n'a pas sa place dans une bulle : une vague d'ombres raconte des dégâts, une saison revient toute seule. */
const PAS_ICI = /^(vague|saison-)/;

/**
 * Toutes les bulles, de la plus récente à la plus ancienne.
 * @param {object} o
 * @param {object[]} o.seances  Lues par seanceDeSouvenir() de mesures.mjs. Une séance sans « temps » marche aussi : elle n'a pas de bulle de temps.
 * @param {boolean} o.complet  La liste contient tout le journal.
 * @param {string} o.jour  Aujourd'hui, AAAA-MM-JJ.
 * @param {object|null} [o.village]  Comme pour souvenirs(). null : pas de village, seulement le sport.
 * @param {string[]} [o.masques]  Les identifiants masqués par la personne.
 * @param {(sport: string) => string} [o.nomDuSport]
 * @returns {{ id: string, jour: string, nom: string, phrase: string, chiffres: string[], taille: 1|2|3, tris: string[], groupe: string, seance: string|null }[]}
 */
export function bulles({ seances, complet, jour, village = null, masques = [], nomDuSport = (s) => s, langue = "fr" }) {
  const parSeance = new Map(), out = [], caches = new Set(masques);
  for (const m of moments(seances, jour, complet, nomDuSport)) (parSeance.get(m.s.id) || parSeance.set(m.s.id, []).get(m.s.id)).push(m);
  for (const liste of parSeance.values()) {
    const [m, ...reste] = liste.sort((a, b) => rang(a) - rang(b) || b.taille - a.taille), s = m.s;
    const autres = reste.filter((x) => !(x.id.startsWith("plus-loin") && liste.some((y) => y.id.startsWith("distance")))).map((x) => x.nom[0].toLowerCase() + x.nom.slice(1));
    out.push({
      id: `${m.id}@${s.id}`, jour: s.jour, debut: s.debut, nom: m.nom, phrase: autres.length ? `${m.phrase} ${remplir(T.AUSSI, { liste: autres.join(", ") })}` : m.phrase, chiffres: chiffres(s),
      taille: Math.max(...liste.map((x) => x.taille)), tris: ["tout", "sports", ...new Set(liste.flatMap((x) => x.tri.split(" ")).filter(Boolean))], groupe: s.famille, genre: genreDe(s.sport), seance: s.id,
    });
  }
  if (village) for (const v of duVillage(village, jour, parler(langue)).out) {
    if (PAS_ICI.test(v.type) || v.taille < 1) continue;
    out.push({ id: `village ${v.type}`, jour: v.jour, debut: Date.parse(`${v.jour}T21:00:00Z`), nom: remplir(v.titre, {}), phrase: remplir(v.phrase, {}), chiffres: [], taille: v.taille, tris: ["tout", "village"], groupe: "village", genre: "village", seance: null });
  }
  return out.filter((b) => !caches.has(b.id)).sort((a, b) => b.debut - a.debut || (a.id < b.id ? -1 : 1));
}
