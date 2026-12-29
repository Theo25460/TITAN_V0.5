/* Ce que le sport a de datable : la première séance, le premier 10 km, la plus longue marche, un retour. Une seule lecture du journal, du plus ancien
   au plus récent. Les règles sont celles de ../phrases/faits.mjs (RECUL) : tests/grand-jeu-memoire.test.mjs refait chaque calcul avec faits() et compare.
   Pur. Ni note, ni ressenti, ni fréquence cardiaque, ni lieu : ../phrases/depuis-titan.mjs ne les laisse pas passer. */
import { RECENTE, RECUL, numero } from "../phrases/faits.mjs";
import { familleDe, genreDe } from "../phrases/sports.mjs";

/** Les distances dont on fête la première, par famille : [seuil, plafond]. Kilomètres, sauf la nage, en mètres. */
export const SEUILS = Object.freeze({
  course: [[5, 7.5], [10, 15], [21, 25], [42, 45]], velo: [[30, 45], [50, 75], [100, 130]], marche: [[8, 12], [15, 22]], natation: [[1000, 1500], [2000, 3000]],
});
export const COMPTES = [10, 25, 50, 75, 100, 150, 200, 300, 400, 500, 750, 1000];
/** Entre deux grands comptes : une lettre peut en parler, l'album et le bilan n'en font pas une page. */
export const ENTRE_DEUX = [75, 150];
const MELANGE = Object.keys(SEUILS);
export const distance = (s) => (s.famille === "natation" ? s.metres : s.km);

/** Un cumul : combien, depuis quand, le plus grand, et si une mesure manque. */
const cumul = () => ({ n: 0, de: null, max: 0, manque: false });
const ajouter = (c, s, valeur) => { c.n++; c.de ??= s.n; if (valeur) c.max = Math.max(c.max, valeur); else c.manque = true; };
const assez = (c, s) => c.n >= RECUL.seances && s.n - c.de >= RECUL.jours;
const jamais = (c, s, valeur, marge = 1) => assez(c, s) && Boolean(valeur) && !c.manque && c.max * marge < valeur;

/**
 * @param {object[]} seances Lues par depuis-titan.mjs, dans n'importe quel ordre.
 * @param {{ jour: string, complet: boolean }} o  complet : la liste contient tout le journal. Sinon, aucun jalon : on ne sait pas ce qui manque.
 * @returns {{ sur: boolean, seances: object[], jalons: object[] }}  séances valables, de la plus ancienne à la plus récente.
 */
export function chronique(seances, { jour, complet }) {
  const auj = numero(jour), vues = new Set(), toutes = [];
  for (const s of seances) {
    if (!s || vues.has(s.id)) continue;
    vues.add(s.id);
    const x = { ...s, n: numero(s.jour), genre: genreDe(s.sport), famille: s.plusieurs ? "multi" : familleDe(s.sport) };
    if (x.n <= auj) toutes.push(x);
  }
  toutes.sort((a, b) => a.debut - b.debut || (a.id < b.id ? -1 : 1));
  const bonnes = toutes.filter((s) => s.valable), jalons = [];
  if (!complet) return { sur: false, seances: bonnes, jalons };

  const familles = {}, sports = {}, montee = cumul(), fonte = cumul();
  let melange = false, cardio = false, charge = 0, avant = null, total = 0;
  for (const s of toutes) {
    const f = (familles[s.famille] ??= { ...cumul(), dernier: null }), sp = (sports[s.sport] ??= cumul()), brouille = melange && MELANGE.includes(s.famille), d = distance(s);
    const grimpe = ["course", "marche", "velo"].includes(s.famille) && !["tapis", "velo-salle"].includes(s.genre);
    if (s.valable) {
      const dire = (type, o = {}) => jalons.push({ type, jour: s.jour, n: s.n, seance: s, ...o });
      total++;
      if (total === 1 && !avant) dire("premiere");
      if (COMPTES.includes(total)) dire("compte", { combien: total });
      if (avant && s.n - avant.n > RECENTE) dire("retour", { pause: s.n - avant.n });
      if (avant && !f.n && !brouille) dire("nouveau-sport", { famille: s.famille });
      if (avant && f.dernier !== null && avant.famille !== s.famille && s.n - f.dernier >= 45) dire("sport-retrouve", { famille: s.famille, pause: s.n - f.dernier });
      const seuil = brouille || !d || !assez(f, s) || f.manque ? null : (SEUILS[s.famille] || []).find(([a, b]) => d >= a && d < b && f.max < a);
      if (seuil) dire("seuil", { famille: s.famille, seuil: seuil[0] });
      if (!brouille && MELANGE.includes(s.famille) && jamais(f, s, d, 1.02)) dire("plus-loin", { famille: s.famille, distance: d });
      if (s.minutes >= 20 && !s.km && !s.metres && !brouille && jamais(sp, s, s.minutes, 1.05)) dire("plus-long", { sport: s.sport });
      if (s.genre === "muscu" && !s.plusieurs && jamais(fonte, s, s.charge) && !cardio && !(charge >= s.charge)) dire("plus-lourd", { charge: s.charge });
      if (s.denivele >= 100 && !s.plusieurs && ["course", "trail", "marche", "rando", "velo"].includes(s.genre) && !brouille && jamais(montee, s, s.denivele, 1.02)) dire("plus-haut", { denivele: s.denivele });
    }
    ajouter(f, s, d);
    f.dernier = s.n;
    ajouter(sp, s, s.minutes);
    if (grimpe) ajouter(montee, s, s.denivele);
    if (s.genre === "muscu" && !s.plusieurs) ajouter(fonte, s, s.charge);
    if (s.genre === "cardio") cardio = true;
    if (s.charge) charge = Math.max(charge, s.charge);
    if (s.plusieurs || s.genre === "multi") melange = true;
    avant = s;
  }
  return { sur: true, seances: bonnes, jalons };
}
