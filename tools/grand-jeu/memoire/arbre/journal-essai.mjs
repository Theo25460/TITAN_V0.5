/* Le journal d'une personne inventée, au format de TITAN : deux ans et trois mois de course, de vélo, de nage et de muscu. Aucune vraie séance.
   Les bulles de l'essai sortent toutes de ce journal, par les vraies règles : aucune n'est écrite à la main. */
import { tirage, plus, nombre } from "../../economie/regles.mjs";
import { PROFILS, vivreTroisAns } from "../simulation.mjs";

export const JOUR = "2026-12-29", DEBUT = "2024-09-21", VILLAGE = "2026-02-09";
/** Les seuls sports de ce journal qui se nomment. Dans TITAN : TitanSports.label(id), dans la langue de la personne. */
const NOMS = { fr: { bouldering: "Bloc" }, en: { bouldering: "Bouldering" }, de: { bouldering: "Bouldern" } };
export const nomDuSport = (langue = "fr") => (s) => NOMS[langue][s] || s;
const log = (i, jour, sport, o) => ({ id: `essai-${i}`, sport, date: `${jour}T${o.a || "17:30"}:00Z`, unit: o.km ? "km" : o.metres ? "m" : "min", val: o.km || o.metres || o.min, details: { duration: o.min, timezone: "Europe/Paris", ...(o.haut ? { elevation: o.haut } : {}), ...(o.kg ? { exercises: [{ name: "Squat", setRows: [1, 2, 3, 4].map(() => ({ reps: 8, weight: o.kg })) }] } : {}), ...o.plus } });
/** Une montre qui a compté chaque kilomètre. */
const montre = (allures, reste = 0) => { const s = allures.map((a, i) => ({ index: i + 1, distanceKm: 1, durationSeconds: a })), t = allures.reduce((a, b) => a + b, 0) / 60 + reste; return { gpxStats: { splits: s, movingMinutes: t, elapsedMinutes: t } }; };

export function journal() {
  const out = [];
  let i = 0;
  const ajouter = (jour, sport, o) => out.push(log(++i, jour, sport, o));
  const fixes = {
    "2024-09-21": ["running", { km: 2.4, min: 19 }], "2024-10-19": ["running", { km: 5.02, min: 38.5 }], "2024-12-07": ["cycling_road", { km: 18, min: 55 }],
    "2025-01-15": ["muscu_gym", { min: 45, kg: 40 }], "2025-02-22": ["running", { km: 5.1, min: 33.2 }], "2025-04-12": ["running", { km: 10.05, min: 71 }],
    "2025-05-10": ["cycling_road", { km: 52.4, min: 145, haut: 420 }], "2025-06-03": ["swimming", { metres: 600, min: 24 }], "2025-07-19": ["hiking", { km: 13.2, min: 260, haut: 860 }],
    "2025-09-06": ["running", { km: 5.01, min: 28.68, a: "08:10" }], "2025-10-11": ["trail", { km: 12.6, min: 96, haut: 410 }], "2025-11-08": ["swimming", { metres: 1000, min: 33 }],
    "2026-01-17": ["bouldering", { min: 75 }], "2026-03-14": ["running", { km: 14.2, min: 88 }], "2026-04-25": ["running", { km: 21.14, min: 128, haut: 90 }],
    "2026-05-23": ["cycling_road", { km: 102.3, min: 262, haut: 940 }], "2026-07-11": ["yoga", { min: 40 }], "2026-08-15": ["hiking", { km: 21.4, min: 402, haut: 1240 }],
    "2026-09-19": ["running", { km: 10.02, min: 54.4, a: "08:05" }], "2026-10-24": ["running", { km: 12.3, min: 63.4, plus: montre([330, 325, 318, 296, 295, 294, 296, 297, 312, 320, 326, 330], 1.1) }],
    "2026-12-12": ["running", { km: 21.12, min: 117.6, haut: 120, a: "09:00" }],
  };
  for (let k = 0, jour = DEBUT; jour <= JOUR; jour = plus(DEBUT, ++k)) {
    if (fixes[jour]) { ajouter(jour, ...fixes[jour]); continue; }
    const t = k / (nombre(JOUR) - nombre(DEBUT)), h = tirage(41, k), s = (nombre(jour) + 3) % 7;
    if (h > 0.62 + 0.25 * t) continue;
    if (s === 1) ajouter(jour, "running", { km: Math.round((3 + 5.5 * t + 1.2 * h) * 100) / 100, min: Math.round((3 + 5.5 * t + 1.2 * h) * (7.6 - 1.5 * t)) });
    if (s === 3 && t > 0.14) ajouter(jour, "muscu_gym", { min: 45 + Math.round(h * 15), kg: Math.round((40 + 45 * t + 6 * h) / 2.5) * 2.5 });
    if (s === 5 && t > 0.1) ajouter(jour, t > 0.35 && k % 3 === 0 ? "swimming" : "cycling_road", t > 0.35 && k % 3 === 0 ? { metres: 600 + Math.min(39, Math.round(t * 40)) * 25, min: 35 } : { km: Math.round((20 + 26 * t + 8 * h) * 10) / 10, min: 90, haut: 180 });
  }
  return out;
}
/** Le village de la même personne, joué avec les vraies règles depuis son ouverture. */
export const village = (jour = JOUR) => vivreTroisAns(PROFILS.find((p) => p.id === "trois"), { ouvert: VILLAGE, jours: nombre(jour) - nombre(VILLAGE) + 1 }).village;
