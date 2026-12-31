// N7 — Les scènes du laboratoire : une par réponse possible. Les mots du site (tests/laboratoire-mots.test.mjs) et le PDF
// (tests/laboratoire-bilan.test.mjs) sont relus sur chacune. Les modules de js/core sont déjà chargés par l'essai qui les demande.
export const NOW = new Date("2026-12-24T12:00:00Z");
const jour = (recul, h = 8) => { const d = new Date(NOW); d.setUTCDate(d.getUTCDate() - recul); d.setUTCHours(h, 0, 0, 0); return d.toISOString(); };
let suite = 0;
export const seance = (recul, { rpe, duree, extras, details, ...reste } = {}) => { const id = `s${++suite}`; return { id, client_event_id: id, date: jour(recul), sport: "running", val: 10, unit: "km", details: { timezone: "UTC", extras: extras || {}, bio: rpe ? { rpe } : {}, ...(duree ? { duration: duree } : {}), ...details }, ...reste }; };
const serie = (n, f) => Array.from({ length: n }, (_, k) => f(k));
const PENTE = 0.02;
/** Une sortie et le résumé de sa trace. */
export const sortie = (recul, { fc = 145, v145 = 2.8, elevation = 40, rpe = 4, coeur = true, pente = null, efforts = null, sport = "running", altitude = true } = {}) => {
  const l = seance(recul, { duree: 50, rpe, sport, details: { elevation } });
  const m = Object.fromEntries([1, 5, 10, 20, 30].map((d) => [d, Math.round(d * 60 * (3.6 - d * 0.02) * (v145 / 2.8))]));
  return { l, r: { v: 1, secondes: 3000, metres: 10000, efforts: efforts || m, puissance: null, pente: altitude ? pente || [[0, 6000, 2100], [4, 1500, 600], [8, 900, 480]] : null, coeur: coeur ? { fc, vit: v145 + (fc - 145) * PENTE, sxx: 400, sxy: 400 * PENTE, n: 40, part: 1 } : null } };
};
const lot = (xs, o = {}) => ({ logs: xs.map((x) => x.l), resumes: Object.fromEntries(xs.map((x) => [x.l.client_event_id, x.r])), sante: true, ...o });
const muscu = (recul, rows, nom = "Développé couché") => seance(recul, { sport: "muscu_gym", unit: "kg", val: 1, duree: 60, details: { exercises: [{ name: nom, variant: "", kind: "weighted", setRows: rows }] } });
const bloc = (recul, max, o = {}) => seance(recul, { sport: "bouldering", unit: "min", val: 90, duree: 90, extras: { grade_system: "Fontainebleau bloc", climbing_discipline: "Bloc", grades: `5×3,${max}×2`, max_done: max, ...o } });
const nage = (recul, duree, sets = null, extras = {}) => seance(recul, { sport: "swimming", unit: "m", val: 2000, duree, extras: { stroke: "Crawl", pool: "25", ...extras }, details: sets ? { structure: { v: 1, parts: [{ sport: "swimming", blocks: [{ name: "100 crawl", kind: "effort", sets: sets.map((s) => ({ plan: { m: 100, s: 90 }, done: { m: 100, s } })) }] }] } } : {} });
const foot = (recul, type, rpe = 6) => seance(recul, { sport: "football", unit: "min", val: 90, duree: 90, rpe, extras: type ? { session_type: type } : {} });
const cycle = { id: "c1", title: "10 km de février", start: "2026-09-07", end: "2026-11-01" };
const autour = (avant, apres) => [...serie(6, (k) => seance(170 - k * 9, { duree: avant + (k % 3) })), ...serie(6, (k) => seance(50 - k * 7, { duree: apres + (k % 3) }))];
const charges = (vs) => vs.flatMap((v, k) => (v ? [seance(3 + 7 * (vs.length - 1 - k), { duree: v / 5, rpe: 5 })] : []));
const semaineCle = (k) => { const d = new Date(Date.UTC(2026, 11, 21)); d.setUTCDate(d.getUTCDate() - 7 * k); return d.toISOString().slice(0, 10); };
const prevu = serie(8, (k) => ({ week: semaineCle(k), occurrences: [{ index: 1, status: k === 3 ? "missed" : "done" }, { index: 5, status: k % 2 ? "done" : "missed" }] }));
const c = (logs, o = {}) => ({ logs, now: NOW, sport: "running", semaines: 26, ...o });
const de = (x, o = {}) => c(x.logs, { ...x, ...o });

/** [nom, analyse ou composition, contexte, clé attendue] */
export const SCENES = [
  ["rythme régulier", "rythme", c(serie(40, (k) => seance(1 + k * 8, { duree: 40 + (k % 5) * 20 }))), "rythme.semaines"],
  ["rythme, premiers jours", "rythme", c([seance(2, { duree: 30 }), seance(1, {})]), "rythme.jours"],
  ["charge au-dessus", "charge", c(charges([300, 300, 310, 290, 300, 305, 500, 100])), "charge.au_dessus"],
  ["charge habituelle", "charge", c(charges([300, 300, 310, 290, 300, 305, 300, 100]), { comparer: true }), "charge.habitude"],
  ["charge en dessous", "charge", c(charges([300, 300, 310, 290, 300, 305, 100, 100])), "charge.en_dessous"],
  ["charge vide", "charge", c(charges([300, 300, 310, 290, 300, 305, 0, 100])), "charge.vide"],
  ["charge sans habitude", "charge", c(charges([300, 300])), "charge.valeur"],
  ["coeur plus vite", "coeur", de(lot(serie(16, (k) => sortie(130 - k * 8, { v145: 2.6 + k * 0.03, fc: 140 + (k % 4) * 3, rpe: k % 3 ? 4 : 8 }))), { comparer: true }), "coeur.plus_vite"],
  ["coeur moins vite", "coeur", de(lot(serie(16, (k) => sortie(130 - k * 8, { v145: 3.1 - k * 0.03, fc: 140 + (k % 4) * 3 })))), "coeur.moins_vite"],
  ["coeur sans changement", "coeur", de(lot(serie(16, (k) => sortie(130 - k * 8, { v145: 2.8 + (k % 2) * 0.1 })))), "coeur.pas_net"],
  ["coeur, peu de sorties", "coeur", de(lot(serie(5, (k) => sortie(40 - k * 8)))), "coeur.valeur"],
  ["efforts comparés", "efforts", de(lot([...serie(4, (k) => sortie(20 + k * 9, { v145: 3 })), ...serie(4, (k) => sortie(200 + k * 9, { v145: 2.8 }))]), { comparer: true }), "efforts.lu"],
  ["efforts à vélo", "efforts", de(lot(serie(4, (k) => sortie(20 + k * 9, { v145: 8, sport: "cycling" }))), { sport: "cycling" }), "efforts.lu"],
  ["pente", "pente", de(lot(serie(4, (k) => sortie(20 + k * 9)))), "pente.monter"],
  ["pente, que du plat", "pente", de(lot(serie(4, (k) => sortie(20 + k * 9, { pente: [[0, 9000, 3000]] })))), "pente.valeur"],
  ["force plus lourde", "force", c(serie(10, (k) => muscu(100 - k * 10, [{ weight: 60 + 2.5 * k, reps: 8, rir: k < 5 ? 3 : 0 }])), { sport: "muscu_gym", comparer: true }), "force.plus_lourd"],
  ["force moins lourde", "force", c(serie(10, (k) => muscu(100 - k * 10, [{ weight: 90 - 2.5 * k, reps: 8 }])), { sport: "muscu_gym" }), "force.moins_lourd"],
  ["force égale", "force", c(serie(10, (k) => muscu(100 - k * 10, [{ weight: 60 + (k % 2) * 5, reps: 8 }])), { sport: "muscu_gym" }), "force.pas_net"],
  ["force, début", "force", c([muscu(3, [{ weight: 60, reps: 1 }])], { sport: "muscu_gym" }), "force.valeur"],
  ["au poids du corps", "force", c(serie(10, (k) => muscu(100 - k * 10, [{ weight: 0, reps: 10 + k }], "Pompes")), { sport: "muscu_gym" }), "force.plus_de_reps"],
  ["au poids du corps, en baisse", "force", c(serie(10, (k) => muscu(100 - k * 10, [{ weight: 0, reps: 30 - k }], "Pompes")), { sport: "muscu_gym" }), "force.moins_de_reps"],
  ["muscles", "muscles", c([...serie(8, (k) => muscu(5 + k * 7, serie(4, () => ({ weight: 60, reps: 8 })))), muscu(4, [{ weight: 5, reps: 5 }], "Mon exercice à moi")], { sport: "muscu_gym" }), "muscles.lu"],
  ["cotations en hausse", "cotations", c(["5", "5", "5", "6A", "5", "6A", "6B", "6B", "6B+", "6C", "7A"].map((m, k) => bloc(110 - k * 10, m)), { sport: "bouldering" }), "cotations.plus_haut"],
  ["cotations en baisse", "cotations", c(["7A", "7A", "6C", "6C", "6C", "6A", "6A", "5", "5", "5", "5"].map((m, k) => bloc(110 - k * 10, m)), { sport: "bouldering" }), "cotations.moins_haut"],
  ["cotations stables", "cotations", c(["5", "6A", "5", "6A", "5", "6A", "5", "6A", "5", "7A"].map((m, k) => bloc(110 - k * 10, m)), { sport: "bouldering" }), "cotations.pas_net"],
  ["cotations, début", "cotations", c([bloc(3, "6A")], { sport: "bouldering" }), "cotations.lu"],
  ["nage plus vite", "nage", c(serie(10, (k) => nage(100 - k * 10, 44 - k * 0.6)), { sport: "swimming" }), "nage.plus_vite"],
  ["nage moins vite", "nage", c(serie(10, (k) => nage(100 - k * 10, 38 + k * 0.6)), { sport: "swimming" }), "nage.moins_vite"],
  ["nage égale, plusieurs nages", "nage", c(serie(10, (k) => nage(100 - k * 10, 40 + (k % 2), null, { stroke: k % 2 ? "Crawl" : "Brasse", pool: k % 2 ? "25" : "50" })), { sport: "swimming" }), "nage.pas_net"],
  ["nage qui change, plusieurs nages", "nage", c(serie(10, (k) => nage(100 - k * 10, 44 - k * 0.8, null, { stroke: k % 2 ? "Brasse" : "Crawl" })), { sport: "swimming" }), "nage.melange"],
  ["nage, début", "nage", c([nage(3, 40, [90, 90, 90])], { sport: "swimming" }), "nage.valeur"],
  ["série qui ralentit", "nage", c([nage(3, 40, [90, 92, 95, 99])], { sport: "swimming" }), "nage.ralentit"],
  ["série qui accélère", "nage", c([nage(3, 40, [99, 95, 92, 91])], { sport: "swimming" }), "nage.accelere"],
  ["série régulière", "nage", c([nage(3, 40, [90, 91, 91, 91])], { sport: "swimming" }), "nage.reguliere"],
  ["série variée", "nage", c([nage(3, 40, [90, 101, 89, 90.5])], { sport: "swimming" }), "nage.varie"],
  ["cycle qui aide", "cycle", c(autour(60, 54), { cycle }), "cycle.mieux"],
  ["cycle, moins bien", "cycle", c(autour(54, 60), { cycle }), "cycle.moins_bien"],
  ["cycle sans effet", "cycle", c(autour(57, 57), { cycle }), "cycle.pas_net"],
  ["cycle, peu de séances", "cycle", c(autour(57, 57).slice(0, 8), { cycle }), "cycle.valeur"],
  ["cycle au football", "cycle", c([...serie(6, (k) => foot(170 - k * 9, "Match", 5)), ...serie(6, (k) => foot(50 - k * 7, "Match", 8))], { cycle, sport: "football" }), "cycle.plus"],
  ["cycle au football, ressenti plus bas", "cycle", c([...serie(6, (k) => foot(170 - k * 9, "Match", 8)), ...serie(6, (k) => foot(50 - k * 7, "Match", 5))], { cycle, sport: "football" }), "cycle.moins"],
  ["jours tenus", "jours", c(serie(20, (k) => seance(2 + k * 7, { duree: 50 })), { prevu }), "jours.prevu"],
  ["jours sans programme", "jours", c(serie(20, (k) => seance(2 + k * 7, { duree: 50 }))), "jours.fait"],
  ["jours, début", "jours", c([seance(2, { duree: 50 })]), "jours.valeur"],
  ["jours à égalité", "jours", c(serie(20, (k) => seance((k % 2 ? 2 : 4) + 7 * Math.floor(k / 2), { duree: 50 }))), "jours.fait"],
  ["jours, début à égalité", "jours", c([seance(2, { duree: 50 }), seance(4, { duree: 30 }), seance(6, { duree: 40 })]), "jours.valeur"],
  ["jours, rien ne se détache", "jours", c(serie(20, (k) => seance(1 + (k % 5) + 7 * Math.floor(k / 5), { duree: 50 }))), "jours.fait"],
  ["jours tenus à égalité", "jours", c(serie(20, (k) => seance(2 + k * 7, { duree: 50 })), { prevu: prevu.map((s) => ({ ...s, occurrences: [0, 3].map((index) => ({ index, status: "done" })) })) }), "jours.prevu"],
  ["muscles à égalité", "muscles", c(serie(8, (k) => muscu(5 + k * 7, serie(4, () => ({ weight: 60, reps: 8 })), k % 2 ? "Squat" : "Développé couché")), { sport: "muscu_gym" }), "muscles.lu"],
  ["types à égalité", "equilibre", c(serie(6, (k) => seance(3 + k * 7, { sport: "football", duree: 60, extras: { session_type: k % 2 ? "Match" : "Entraînement" } })), { sport: "football" }), "equilibre.lu"],
  ["sommeil lié", "sommeil", c(serie(10, (k) => seance(3 + 7 * k, { duree: 50, rpe: 2 + (k % 5) })), { sport: null, sante: true, points: serie(10, (k) => ({ week: semaineCle(k), sleep: 5 - (k % 5) })) }), "sommeil.oppose"],
  ["sommeil lié à l'effort", "sommeil", c(serie(10, (k) => seance(3 + 7 * k, { duree: 50, rpe: 2 + (k % 5) })), { sport: null, sante: true, points: serie(10, (k) => ({ week: semaineCle(k), sleep: 1 + (k % 5) })) }), "sommeil.ensemble"],
  ["sommeil sans lien", "sommeil", c(serie(12, (k) => seance(3 + 7 * k, { duree: 50, rpe: [3, 7, 5, 6][k % 4] })), { sport: null, sante: true, points: serie(12, (k) => ({ week: semaineCle(k), sleep: [3, 4, 5][k % 3] })) }), "sommeil.aucun"],
  ["sommeil, peu de semaines", "sommeil", c(serie(3, (k) => seance(3 + 7 * k, { duree: 50, rpe: 5 })), { sport: null, sante: true, points: serie(3, (k) => ({ week: semaineCle(k), sleep: 3 })) }), "sommeil.peu"],
  ["équilibre", "equilibre", c([...serie(6, (k) => foot(3 + k * 7, "Entrainement")), ...serie(3, (k) => foot(5 + k * 7, "Match")), foot(2, "")], { sport: "football" }), "equilibre.lu"],
  ["composer : deux mesures", { x: "duree", y: "ressenti" }, c(serie(12, (k) => seance(3 + 7 * k, { duree: 30 + k * 5, rpe: 1 + Math.floor(k / 1.4) }))), "composer.ensemble"],
  ["composer : opposées", { x: "duree", y: "ressenti" }, c(serie(12, (k) => seance(3 + 7 * k, { duree: 90 - k * 5, rpe: 1 + Math.floor(k / 1.4) }))), "composer.oppose"],
  ["composer : sans lien", { x: "duree", y: "ressenti" }, c(serie(12, (k) => seance(3 + 7 * k, { duree: [30, 60, 45][k % 3], rpe: [3, 7, 5, 6][k % 4] }))), "composer.aucun"],
  ["composer : peu", { x: "temps", y: "duree" }, c(serie(3, (k) => seance(3 + 7 * k, { duree: 60 }))), "composer.peu"],
  ["composer : un groupe devant", { x: "type", y: "ressenti" }, c([...serie(8, (k) => foot(3 + k * 7, "Match", 8 + (k % 2))), ...serie(8, (k) => foot(5 + k * 7, "Entrainement", 3 + (k % 2)))]), "composer.groupes_net"],
  ["composer : des jours pareils", { x: "jour", y: "duree" }, c(serie(16, (k) => seance(3 + k * 3.5, { duree: 50 + (k % 3) }))), "composer.groupes_pas_net"],
  ["composer : allure qui baisse", { x: "temps", y: "allure", filtres: { sport: "running" } }, c(serie(12, (k) => seance(90 - 7 * k, { duree: 62 - k }))), "composer.dates_moins"],
  ["composer : durée qui monte", { x: "temps", y: "duree" }, c(serie(12, (k) => seance(90 - 7 * k, { duree: 40 + 3 * k }))), "composer.dates_plus"],
  ["composer : durée stable", { x: "temps", y: "duree" }, c(serie(12, (k) => seance(90 - 7 * k, { duree: 50 + 10 * (k % 2) }))), "composer.dates_pas_net"],
  ["composer : la même mesure", { x: "duree", y: "duree" }, c([]), "refus.meme"],
  ["composer : l'une contient l'autre", { x: "duree", y: "charge" }, c([]), "refus.contient"],
  ["composer : allure sans sport", { x: "temps", y: "allure" }, c([]), "refus.un_sport"],
  ["composer : sommeil en premier", { x: "duree", y: "sommeil" }, c([]), "refus.sommeil_en_second"],
];
/** Ce qui manque, sans rien à dessiner. */
export const VIDES = [
  ...["rythme", "charge", "coeur", "efforts", "pente", "jours"].map((id) => [`${id} vide`, id, c([], { sante: true }), "seance"]),
  ["coeur sans accord", "coeur", c([seance(3, { duree: 50 })]), "accord_sante"], ["coeur avant 15 ans", "coeur", c([seance(3, { duree: 50 })], { sante: "non" }), "sante_quinze"], ["coeur à lire", "coeur", c([seance(3, { duree: 50 })], { sante: true }), "a_lire"],
  ["coeur sans cardio", "coeur", de(lot([sortie(3, { coeur: false })])), "cardio"], ["pente sans altitude", "pente", de(lot([sortie(3, { altitude: false })])), "altitude"],
  ["charge sans ressenti", "charge", c([seance(3, { duree: 50 })]), "ressenti"], ["cycle sans cycle", "cycle", c([seance(3, { duree: 50 })]), "cycle"],
  ["force sans série", "force", c([seance(3, { sport: "muscu_gym", duree: 50 })], { sport: "muscu_gym" }), "series"], ["muscles inconnus", "muscles", c([muscu(3, [{ weight: 5, reps: 5 }], "Mon exercice à moi")], { sport: "muscu_gym" }), "exercices_connus"],
  ["sans cotation", "cotations", c([seance(3, { sport: "bouldering", unit: "min", val: 60, duree: 60 })], { sport: "bouldering" }), "cotation"], ["sans type", "equilibre", c([foot(3, "")], { sport: "football" }), "type"],
  ["sommeil jamais noté", "sommeil", c([seance(3, { duree: 50, rpe: 4 })], { sport: null, sante: true }), "sommeil"], ["composer sans la mesure", { x: "temps", y: "ressenti" }, c([seance(3, { duree: 50 })]), "mesures"],
];
export const calculer = (L, quoi, ctx) => (typeof quoi === "string" ? L.analyser(quoi, ctx) : L.composer(quoi, ctx));
