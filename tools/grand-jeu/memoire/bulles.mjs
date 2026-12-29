/* Les bulles de l'arbre à souvenirs. Toutes les vraies premières fois, tous les paliers, tous les records et la vie du village, sans limite de nombre.
   Tout est recalculé à chaque lecture : une séance supprimée ou corrigée emporte ou corrige ses bulles. Une séance n'en fait qu'une : la plus grande
   donne le nom, les autres se lisent dedans et comptent quand même pour le tri.
   Jamais inventé : sans le journal complet, aucune première fois ni aucun record. Jamais triste : ni pause, ni retour, ni baisse, ni casse.
   La langue ne choisit rien : mêmes bulles, mêmes identifiants. L'appelant donne son paquet (langues/arbre/), pour ne charger que la sienne. Pur. */
import { genreDe } from "../phrases/sports.mjs";
import { chronique } from "./chronique.mjs";
import { duVillage } from "./vie-du-village.mjs";
import { remplir } from "./mots.mjs";
import { RECORD_ECART } from "./regles.mjs";
import { PALIERS } from "./mesures.mjs";
import { fr } from "./langues/arbre/fr.mjs";
import { TRIS, trier } from "./tri.mjs";

export { TRIS, trier };
const COMPTES = [10, 25, 50, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000];
const CUMULS = { pied: [50, 100, 250, 500, 1000, 1500, 2000, 3000, 5000], velo: [100, 250, 500, 1000, 2000, 3000, 5000, 7500, 10000], natation: [10, 25, 50, 100, 200] };
const cumulDe = { course: "pied", marche: "pied", velo: "velo", natation: "natation" };
/** Ce que vaut chaque moment : 3 grand, 2 moyen, 1 petit. */
const GRANDS = { "course 10": 3, "course 21.1": 3, "course 42.2": 3, "velo 100": 3, "velo 200": 3, "natation 3": 3, "marche 30": 3 };
const enKm = (s) => (s.famille === "natation" ? (s.metres ? s.metres / 1000 : s.km) : s.km) || null;
const sur = (d, km) => d + 0.005 >= ({ 21.1: 21.0975, 42.2: 42.195 }[km] || Number(km));

/** Les vrais chiffres d'une séance, tels qu'ils ont été mesurés ou notés. */
function chiffres(s, { mots: { enChiffres }, bulles: T }) {
  return [enKm(s) && longueur(s, enChiffres), s.minutes && T.duree(s.minutes), s.denivele >= 50 && !["natation", "muscu"].includes(s.famille) && T.montee(s.denivele), s.charge && `${enChiffres(s.charge)} kg`, s.series && !enKm(s) && T.series(s.series)].filter(Boolean).slice(0, 3).map((x) => x.replace(/ /g, "\u00a0"));
}
const longueur = (s, enChiffres) => (s.famille === "natation" ? `${enChiffres(s.metres || s.km * 1000, 0)} m` : `${enChiffres(s.km, 2)} km`);

/** Ce que le sport a de datable : { s, id, taille, tri, nom, phrase }. */
function moments(seances, jour, complet, nomDuSport, { mots: { enChiffres }, bulles: T }) {
  const c = chronique(seances, { jour, complet }), out = [];
  if (!c.sur) return out;
  const dire = (s, id, taille, tri, nom, phrase, v = {}) => out.push({ s, id, taille, tri, nom: remplir(nom, v), phrase: remplir(phrase, v) });
  const genres = new Set(), loin = {}, vite = {}, total = {};
  c.seances.forEach((s, k) => {
    const g = genreDe(s.sport), cle = g === "yoga" || !T.PREMIER[g] ? s.sport : g, d = enKm(s), n = k + 1;
    if (!genres.has(cle) && s.famille !== "multi") {
      genres.add(cle);
      const [nom, phrase] = s.sport === "yoga" ? T.ARTICLE_YOGA : T.PREMIER[g] || T.PREMIER.autre;
      dire(s, `premier ${cle}`, k ? 2 : 3, "premieres", nom, k ? phrase : `${phrase} ${T.TOUTE_PREMIERE}`, T.sport(nomDuSport(s.sport)));
    }
    const x = T.DISTANCE[s.famille];
    if (x && d) {
      const avant = loin[s.famille] || 0, cap = Object.keys(x).map(Number).sort((a, b) => a - b).findLast((km) => sur(d, km) && !sur(avant, km));
      if (cap) dire(s, `distance ${s.famille} ${cap}`, GRANDS[`${s.famille} ${cap}`] || 2, "premieres", ...x[cap]);
      loin[s.famille] = Math.max(avant, d);
    }
    for (const [km, t] of Object.entries(s.temps || {})) {
      const cles = PALIERS[s.famille][km], avant = vite[`${s.famille} ${km}`] ?? Infinity, p = cles.findLast((m) => t < m && avant >= m);
      if (p) dire(s, `temps ${s.famille} ${km} ${p}`, 3, "records premieres", T.SOUS, sur(Number(km) + 0.1, d) ? T.SOUS_PHRASE : t < s.minutes - 0.5 ? T.SOUS_DEDANS : T.SOUS_PHRASE, { quoi: T.QUOI[s.famille][km], temps: T.palier(p), km: longueur(s, enChiffres) });
      vite[`${s.famille} ${km}`] = Math.min(avant, t);
    }
    if (COMPTES.includes(n)) dire(s, `compte ${n}`, n % 100 ? 1 : 3, "", ...T.COMPTE, { n: T.ORDINAL(n), avant: enChiffres(n - 1) });
    const q = cumulDe[s.famille];
    if (q && d) { const avant = total[q] || 0; total[q] = avant + d; const cap = CUMULS[q].findLast((m) => avant < m && total[q] >= m); if (cap) dire(s, `cumul ${q} ${cap}`, cap >= 1000 ? 3 : 1, "", ...T.CUMUL[q], { valeur: `${enChiffres(cap)} km` }); }
  });
  const dernier = {};
  for (const j of c.jalons) {
    if (!T.RECORD[j.type]) continue;
    const s = j.seance, k = `${j.type} ${j.famille || ""}`, texte = j.type === "plus-loin" ? T.RECORD[j.type][j.famille] : T.RECORD[j.type];
    if (dernier[k] !== undefined && j.n - dernier[k] < RECORD_ECART) continue; // deux records de suite n'en font qu'un
    dernier[k] = j.n;
    dire(s, `${j.type} ${s.id}`, 2, "records", ...texte, { valeur: j.type === "plus-lourd" ? `${enChiffres(j.charge)} kg` : j.type === "plus-haut" ? `${enChiffres(j.denivele, 0)} m` : longueur(s, enChiffres) });
    // « 1 575 m à la nage, ton record » : seulement si rien n'a été plus long depuis.
    if (j.type === "plus-loin" && enKm(s) >= loin[j.famille]) out.at(-1).record = true;
  }
  return out;
}

/** Qui donne son nom à la séance : une première fois passe toujours avant un temps. */
const RANG = ["premier", "distance", "temps", "plus", "cumul", "compte"];
const rang = (m) => RANG.findIndex((r) => m.id.startsWith(r));
/** Ce qui n'a pas sa place dans une bulle : une vague de monstres raconte des dégâts, une saison revient toute seule. */
const PAS_ICI = /^(vague|saison-)/;

/**
 * Toutes les bulles, de la plus récente à la plus ancienne.
 * @param {object} o
 * @param {object[]} o.seances  Lues par seanceDeSouvenir() de mesures.mjs. Une séance sans « temps » marche aussi : elle n'a pas de bulle de temps.
 * @param {boolean} o.complet  La liste contient tout le journal.
 * @param {string} o.jour  Aujourd'hui, AAAA-MM-JJ.
 * @param {object|null} [o.village]  Comme pour souvenirs(). null : pas de village, seulement le sport.
 * @param {string[]} [o.masques]  Les identifiants masqués par la personne.
 * @param {(sport: string) => string} [o.nomDuSport]  Le nom d'un sport, dans la langue du paquet.
 * @param {object} [o.langue]  Le paquet de langue : fr, en ou de de langues/arbre/.
 * @returns {{ id: string, quoi: string, jour: string, nom: string, phrase: string, chiffres: string[], taille: 1|2|3, tris: string[], groupe: string, seance: string|null }[]}
 *   id : la séance ou le moment du village. Il ne change pas quand le nom de la bulle change : un souvenir masqué le reste. quoi : ce qui lui donne son nom.
 */
export function bulles({ seances, complet, jour, village = null, masques = [], nomDuSport = (s) => s, langue = fr }) {
  const T = langue.bulles;
  const parSeance = new Map(), out = [], caches = new Set(masques);
  for (const m of moments(seances, jour, complet, nomDuSport, langue)) (parSeance.get(m.s.id) || parSeance.set(m.s.id, []).get(m.s.id)).push(m);
  for (const liste of parSeance.values()) {
    const [m, ...reste] = liste.sort((a, b) => rang(a) - rang(b) || b.taille - a.taille), s = m.s;
    const autres = reste.filter((x) => !(x.id.startsWith("plus-loin") && liste.some((y) => y.id.startsWith("distance")))).map((x) => T.petit(x.nom));
    out.push({
      id: `seance ${s.id}`, quoi: m.id, jour: s.jour, debut: s.debut, nom: m.record ? remplir(T.TON_RECORD, { nom: m.nom }) : m.nom, phrase: autres.length ? `${m.phrase} ${remplir(T.AUSSI, { liste: autres.join(", ") })}` : m.phrase, chiffres: chiffres(s, langue),
      taille: Math.max(...liste.map((x) => x.taille)), tris: ["tout", "sports", ...new Set(liste.flatMap((x) => x.tri.split(" ")).filter(Boolean))], groupe: s.famille, genre: genreDe(s.sport), seance: s.id,
    });
  }
  if (village) for (const v of duVillage(village, jour, langue).out) {
    if (PAS_ICI.test(v.type) || v.taille < 1) continue;
    out.push({ id: `village ${v.type}`, quoi: `village ${v.type}`, jour: v.jour, debut: Date.parse(`${v.jour}T21:00:00Z`), nom: remplir(v.titre, {}), phrase: remplir(v.phrase, {}), chiffres: [], taille: v.taille, tris: ["tout", "village"], groupe: "village", genre: "village", seance: null });
  }
  return out.filter((b) => !caches.has(b.id)).sort((a, b) => b.debut - a.debut || (a.id < b.id ? -1 : 1));
}

/**
 * Ce que l'écran de l'arbre reçoit (arbre/vue.mjs) : tout est déjà écrit, rien à calculer, et l'objet passe tel quel dans un message.
 * @param {object} o  Comme bulles(), sauf masques, et :
 * @param {string[]} [o.masques]  Rendus tels quels à l'écran, qui sait les remettre. Un souvenir masqué part avec les autres, jamais ailleurs.
 * @param {string[]} [o.pages]  Les jours des pages de l'album, dans l'ordre. Vide : aucun bouton « Page de l'album ».
 */
export function arbreSouvenirs({ masques = [], pages = [], langue = fr, nomDuSport = (s) => s, ...o }) {
  const { mots: { dateDe, grand, moisDe }, bulles: T } = langue, la = new Set(pages);
  const souvenirs = bulles({ ...o, nomDuSport, langue }).map(({ debut, ...b }) => {
    const an = b.jour.slice(0, 4);
    return { ...b, date: `${dateDe(b.jour)} ${an}`, mois: `${grand(moisDe(b.jour))} ${an}`, rayon: T.GROUPES[b.groupe] || grand(nomDuSport(b.groupe)), page: la.has(b.jour) };
  });
  const ids = new Set(souvenirs.map((b) => b.id));
  return { langue: langue.code, textes: T.ECRAN, attend: !o.complet, souvenirs, masques: masques.filter((id) => ids.has(id)) };
}
