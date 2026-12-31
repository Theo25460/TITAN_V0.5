/* Un temps sur une distance, seulement quand la séance le prouve. Rien n'est estimé : ni allure moyenne prolongée, ni règle de trois.
   Deux preuves, et pas une de plus. « En 29 min au plus » veut dire : cette distance a vraiment été couverte dans ce temps, arrêts compris.
     1. La séance entière : 5,2 km en 29 min contiennent forcément 5 km en moins de 29 min.
     2. Les kilomètres d'une montre (details.gpxStats.splits) : cinq kilomètres entiers qui se suivent. Une montre en pause n'y compte pas le temps
        d'arrêt : on ajoute donc toute la pause de la séance. Sans la durée totale, on ne sait pas : rien.
   Une sortie enregistrée par le GPS de TITAN ne garde pas ses kilomètres avec la séance (js/app/sortie-model.js) : seule la première preuve lui sert.
   Pur : aucune horloge, aucun stockage, aucun appel. */
import { seanceDeTitan } from "../phrases/depuis-titan.mjs";
import { genreDe } from "../phrases/sports.mjs";

const positif = (v) => (v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : null);
/** Un GPS qui affiche 5,00 km a pu mesurer 4,996 : l'arrondi de l'écran, rien de plus. */
const ARRONDI = 0.005;

/** @param {any} log Une ligne du journal. @returns {(km: number) => number|null} Des minutes, arrêts compris, ou null quand rien ne le prouve. */
export function tempsSur(log) {
  const d = log?.details || {}, g = d.gpxStats || {}, note = positif(d.duration) ?? positif(d.val2), ecoule = positif(g.elapsedMinutes), bouge = positif(g.movingMinutes);
  const km = log?.unit === "km" && !d.extras?.distance_unknown ? positif(log.val) : log?.unit === "m" ? positif(log.val) && log.val / 1000 : null;
  // Arrêts compris : la montre d'abord. Une durée notée à la main n'est jamais raccourcie par le fichier, ni l'inverse : la plus longue des deux.
  const total = ecoule || note ? Math.max(ecoule || 0, note || 0) : null;
  const pause = ecoule && bouge ? Math.max(0, ecoule - bouge) : null;
  const entiers = (Array.isArray(g.splits) ? g.splits : []).map((s) => ({ i: Number(s?.index), km: Number(s?.distanceKm), s: positif(s?.durationSeconds) }));
  return (sur) => {
    const preuves = [];
    if (km && total && km + ARRONDI >= sur) preuves.push(total);
    if (pause !== null) {
      const n = Math.ceil(sur);
      for (let k = 0; k + n <= entiers.length; k++) {
        const suite = entiers.slice(k, k + n);
        if (suite.every((x, j) => x.s && x.km >= 0.999 && x.km <= 1.001 && x.i === suite[0].i + j)) preuves.push(suite.reduce((a, x) => a + x.s, 0) / 60 + pause);
      }
    }
    return preuves.length ? Math.min(...preuves) : null;
  };
}

/** Les distances dont on garde un temps, et les paliers, en minutes. Le tapis n'en a pas : la machine ne mesure pas la personne. */
export const PALIERS = Object.freeze({
  course: { 5: [40, 35, 30, 25, 22, 20, 18, 16], 10: [80, 70, 60, 55, 50, 45, 40, 36, 33], 21.1: [150, 135, 120, 105, 90, 80, 72], 42.2: [300, 270, 240, 210, 180, 160] },
  natation: { 1: [35, 30, 25, 20, 17, 15] },
});
const VRAIE = { 21.1: 21.0975, 42.2: 42.195 };
/** Plus vite que les meilleurs du monde : une erreur de montre, on n'en parle pas. */
const PLANCHER = { course: 2.4, natation: 8 }; // minutes par kilomètre

/** Une séance telle que la mémoire la lit : celle des phrases, avec les temps prouvés. { "5": 28.7, … } */
export function seanceDeSouvenir(log) {
  const s = seanceDeTitan(log);
  if (!s) return null;
  const f = { course: "course", trail: "course", natation: "natation", "eau-libre": "natation" }[genreDe(s.sport)], temps = {};
  if (f && !s.plusieurs) {
    const lire = tempsSur(log);
    for (const sur of Object.keys(PALIERS[f])) { const km = VRAIE[sur] || Number(sur), t = lire(km); if (t && t / km >= PLANCHER[f]) temps[sur] = Math.round(t * 100) / 100; }
  }
  return { ...s, temps };
}
