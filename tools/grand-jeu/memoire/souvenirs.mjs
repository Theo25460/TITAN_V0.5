/* Les souvenirs : ce qui mérite d'être gardé, un par jour au plus, deux à six par mois. Le village et le sport du même jour ne font qu'une page.
   On les recalcule à chaque lecture, pour tout le monde. Deux conséquences voulues :
     - une séance supprimée corrige ou retire ce qui en parlait, sans rien à défaire ;
     - le choix d'un jour ne regarde que les jours d'avant : une page ne disparaît jamais parce que le mois a continué. Pur. */
import { lundi, nombre, plus } from "../economie/regles.mjs";
import { ESPACE, GARDER, MOYENS, PAR_MOIS, RECORD_ECART, REGLES_DU_VILLAGE, VERSION } from "./regles.mjs";
import { ENTRE_DEUX, chronique } from "./chronique.mjs";
import { duVillage } from "./vie-du-village.mjs";
import { remplir } from "./mots.mjs";
import { langue as parler } from "./langues/index.mjs";

export const TAILLES = ["petit", "moyen", "grand"];
const CAPS = [
  { quoi: "pied", de: (s) => (["course", "marche"].includes(s.famille) ? s.km : 0), caps: [100, 250, 500, 1000, 1500, 2000, 3000] },
  { quoi: "velo", de: (s) => (s.famille === "velo" ? s.km : 0), caps: [250, 500, 1000, 2000, 3000, 5000, 7500, 10000] },
];
const SEMAINES = [10, 25, 50, 75, 100, 150, 200, 250];

/** Ce que le sport a de datable, jour par jour : { jour, seance, taille, texte, aussi }. */
function duSport(seances, { ouvert, jour, complet }, { mots: { dateDe, depuisMois, enChiffres, enLettres, grand, nomDuJour }, souvenirs: { CAP, SPORT } }) {
  const c = chronique(seances, { jour, complet }), out = [], dernier = {}, fois = {};
  if (!c.sur) return { c, out };
  const dire = (s, taille, type, v, o = {}) => { const [titre, phrase, aussi, reste] = SPORT[type]({ jour: nomDuJour(s.jour), k: (fois[type] = (fois[type] ?? -1) + 1), ...v }); out.push({ jour: s.jour, seance: s.id, taille, type, titre, phrase, aussi, reste, ...o }); };
  const mesure = (s) => (s.famille === "natation" ? `${enChiffres(s.metres, 0)} m` : `${enChiffres(s.km)} km`), premiere = c.seances.find((s) => s.jour >= ouvert);
  for (const j of c.jalons) {
    const s = j.seance;
    if (j.jour < ouvert) { dernier[`${j.type} ${j.famille || ""}`] = j.n; continue; }
    if (j.type === "premiere") dire(s, 2, "premiere", {});
    if (j.type === "compte" && !ENTRE_DEUX.includes(j.combien)) dire(s, j.combien >= 50 ? 2 : 1, "compte", { nombre: grand(enLettres(j.combien)), date: `${dateDe(c.seances[0].jour)}${nombre(j.jour) - nombre(c.seances[0].jour) > 300 ? ` ${c.seances[0].jour.slice(0, 4)}` : ""}` });
    if (j.type === "retour" && j.pause >= 21) dire(s, 2, "retour", {}, { prive: true });
    if (j.type === "nouveau-sport") dire(s, 1, "nouveau-sport", { famille: j.famille });
    if (j.type === "seuil") dire(s, 2, "seuil", { famille: j.famille, seuil: enChiffres(j.seuil, 0), valeur: mesure(s) });
    if (["plus-loin", "plus-lourd", "plus-haut"].includes(j.type)) {
      const k = `${j.type} ${j.famille || ""}`;
      if (dernier[k] !== undefined && j.n - dernier[k] < RECORD_ECART) continue; // deux records de suite n'en font qu'un
      dernier[k] = j.n;
      dire(s, 1, j.type, { famille: j.famille, valeur: j.type === "plus-lourd" ? `${enChiffres(j.charge)} kg` : j.type === "plus-haut" ? `${enChiffres(j.denivele, 0)} m` : mesure(s) });
    }
  }
  const total = CAPS.map(() => 0), semaines = new Set(), annees = {};
  for (const s of c.seances) {
    const an = s.jour.slice(0, 4), connue = annees[s.famille];
    if (["course", "marche", "velo", "natation"].includes(s.famille) && connue && !connue.has(an) && s.jour >= ouvert) dire(s, 0, "annee", { famille: s.famille, an });
    (annees[s.famille] ??= new Set()).add(an);
    if (s.jour < ouvert) continue;
    CAPS.forEach((x, i) => { const avant = total[i]; total[i] += x.de(s) || 0; const cap = x.caps.findLast((k) => avant < k && total[i] >= k); if (cap) dire(s, 1, "cap", { quoi: CAP[x.quoi], valeur: `${enChiffres(cap)} km`, mois: depuisMois(premiere.jour, s.jour) }); });
    const l = lundi(s.jour);
    if (!semaines.has(l)) { semaines.add(l); if (SEMAINES.includes(semaines.size)) dire(s, 1, "semaines", { nombre: grand(enLettres(semaines.size)) }); }
  }
  return { c, out };
}

/** Le village et le sport du même jour, en une page. Le plus important donne le titre ; à égalité, le sport. */
function fondre(village, sport, T) {
  const s = [...sport].sort((a, b) => b.taille - a.taille)[0] || null, v = [...village].sort((a, b) => b.taille - a.taille || (b.fort || 0) - (a.fort || 0))[0] || null;
  if (!s) return { ...v, sujet: v.type };
  if (!v) return { ...s, sujet: s.type, village: null };
  const seul = { titre: v.titre, phrase: v.phrase };
  if (s.taille >= v.taille) return { ...s, taille: Math.max(s.taille, v.taille), phrase: `${s.reste ? `${s.reste} ` : ""}${suite(v, T)}`, sujet: s.type, village: seul };
  return { ...v, seance: s.seance, prive: s.prive, sujet: v.type, village: seul, phrase: s.aussi ? T.memeJour(s.aussi) : v.phrase };
}
/** Ce que faisait le village ce jour-là, quand le titre est pris par le sport. */
const suite = (v, T) => (v.type.startsWith("arrive-") ? T.memeJour(T.AUSSI[v.qui]) : T.suite(v.titre, v.phrase, /^(bati|vague|grande-ombre|complet)/.test(v.type)));

/**
 * Tous les souvenirs, du plus ancien au plus récent.
 * @param {object} o  village, seances, complet, jour : comme lettreDuJour() de choisir.mjs.
 * @param {string[]} [o.gardes]  Les jours des pages déjà ouvertes : elles restent, même si le choix a changé depuis.
 * @param {"fr"|"en"|"de"} [o.langue]
 * @returns {{ jour: string, titre: string, phrase: string, taille: string, sujet: string, seance: string|null, regles: object, partage: object|null }[]}
 *   regles : la version des règles, pour redessiner ce jour-là avec villageAu(village, jour). partage : ce qu'on peut montrer à d'autres, ou null.
 */
export function souvenirs({ village, seances, complet, jour, gardes = [], langue }) {
  const L = parler(langue), T = L.souvenirs, { c, out: sport } = duSport(seances, { ouvert: village.ouvert, jour, complet }, L), { v, out: la } = duVillage(village, jour, L), ouvert = nombre(village.ouvert);
  const vecus = new Set(c.seances.filter((s) => s.jour >= village.ouvert).map((s) => s.jour)), seanceDu = (le) => [...c.seances].filter((s) => s.jour === le).sort((a, b) => (b.minutes || 0) - (a.minutes || 0))[0]?.id || null;
  // Une année de plus : le premier jour où l'on a bougé ensuite, dans les deux semaines.
  T.AN.forEach(([titre, phrase], i) => { const de = plus(village.ouvert, 365 * (i + 1)), le = [...vecus, ...Object.keys(v.changes).filter((k) => ["anniversaire", "deux-ans"].includes(k)).map((k) => v.changes[k])].sort().find((d) => d >= de && nombre(d) - nombre(de) <= 14); if (le) la.push({ jour: le, taille: 3, type: `an-${i + 1}`, titre, phrase: remplir(phrase, { n: L.mots.enLettres(Object.values(v.arrivees).filter((d) => d <= le).length) }) }); });
  const parJour = new Map();
  for (const x of la) (parJour.get(x.jour) || parJour.set(x.jour, [[], []]).get(x.jour))[0].push(x);
  for (const x of sport) (parJour.get(x.jour) || parJour.set(x.jour, [[], []]).get(x.jour))[1].push(x);
  for (const le of vecus) if (!parJour.has(le)) parJour.set(le, [[], []]);

  const pages = [], sujets = {};
  let mois = null, compte = 0, ordinaires = 0, dernier = -Infinity;
  for (const le of [...parJour.keys()].sort()) {
    const n = nombre(le), d = Number(le.slice(8)), [x, y] = parJour.get(le);
    if (le.slice(0, 7) !== mois) { mois = le.slice(0, 7); compte = 0; ordinaires = 0; }
    let p = x.length || y.length ? fondre(x, y, T) : null;
    const garde = gardes.includes(le), manque = compte < 1 ? d >= GARDER[0] : compte < 2 && d >= GARDER[1];
    // La sixième place du mois attend un grand moment de sport jusqu'au 25.
    const place = compte < PAR_MOIS - (d < 25 && !(p && y.some((s) => s.taille === 2)) ? 1 : 0), calme = n - dernier;
    const oui = p && (p.taille >= 2 ? place : p.taille === 1 ? compte < MOYENS && calme >= ESPACE.moyen : compte < 2 && calme >= ESPACE.petit);
    if (!oui && !garde) {
      if (!manque || calme < ESPACE.moyen || compte >= PAR_MOIS) continue;
      p ||= vecus.has(le) && ordinaires < 2 ? { taille: 0, type: "ordinaire", sujet: "ordinaire", titre: T.jourDe(le), phrase: T.ORDINAIRE[Number(le.slice(5, 7)) - 1][((Number(le.slice(0, 4)) - Number(village.ouvert.slice(0, 4))) * 2 + ordinaires++) % 6] } : null;
      if (!p) continue;
    }
    if (!p) continue; // une page gardée qui ne parlait que d'une séance supprimée
    compte++; dernier = n; sujets[p.sujet] = n;
    const montre = p.prive ? p.village : { titre: p.titre, phrase: p.phrase };
    pages.push({ jour: le, titre: remplir(p.titre, {}), phrase: remplir(p.phrase, {}), taille: TAILLES[Math.min(2, p.taille)], poids: p.taille, sujet: p.sujet, seance: p.seance || seanceDu(le), regles: { village: REGLES_DU_VILLAGE, memoire: VERSION }, partage: montre && { titre: remplir(montre.titre, {}), phrase: remplir(montre.phrase, {}) } });
  }
  return pages;
}

