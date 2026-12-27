// F6 : huit sports inventés, un par réponse du repère : trois progressent, un stagne, deux baissent, deux ne se comparent pas encore.
// Lu par les essais du site, de l'application et par les parcours.
const JOUR = 86400000;
const HUIT = {
  golf: { minutes: 230, faire: (strokes) => ({ holes: 18, strokes }), valeurs: [104, 105, 102, 103, 101, 97, 98, 95, 96, 93] },
  plank: { minutes: 15, exercice: "Planche", valeurs: [60, 65, 60, 70, 65, 75, 80, 85, 80, 95] },
  tennis: { minutes: 85, faire: (match_result) => ({ match_result }), valeurs: ["Defaite", "Victoire", "Defaite", "Defaite", "Defaite", "Victoire", "Victoire", "Defaite", "Victoire", "Victoire"] },
  archery: { minutes: 75, faire: (avg_score) => ({ arrows: 72, distance_m: 30, bow: "Arc nu", avg_score }), valeurs: [7.4, 7.7, 7.5, 7.8, 7.5, 7.6, 7.4, 7.7, 7.6, 7.5] },
  rowing_machine: { temps: true, faire: () => ({ distance_m: 2000 }), valeurs: [7.6, 7.65, 7.6, 7.7, 7.65, 7.9, 8.02, 8.05, 8.02, 8.1] },
  football: { minutes: 90, faire: ([score_for, score_against]) => ({ score_for, score_against }), valeurs: [[2, 1], [3, 0], [1, 1], [2, 0], [2, 1], [0, 1], [1, 3], [1, 1], [0, 2], [1, 2]] },
  shooting: { minutes: 60, faire: ([distance_m, score]) => ({ shots: 60, distance_m, score, position: "Debout" }), valeurs: [[10, 540], [25, 480], [50, 430], [10, 548], [25, 492], [50, 441], [10, 545]] },
  disc_golf: { minutes: 95, faire: () => ({ holes: 18 }), valeurs: [1, 2, 3, 4] },
};
const SPORTS = Object.keys(HUIT);

/** Le journal d'un de ces sports, une séance tous les six jours. valeurs : en choisir d'autres. */
function journal(sport, now, { valeurs = HUIT[sport].valeurs, pas = 6, faire = HUIT[sport].faire } = {}) {
  const s = HUIT[sport], rang = SPORTS.indexOf(sport);
  return valeurs.map((v, k) => {
    const at = new Date(now.getTime() - (valeurs.length - 1 - k) * pas * JOUR - (rang + 1) * JOUR / 4 - JOUR), minutes = s.temps ? v : s.minutes, id = `00000000-0000-4000-8000-${String((rang + 1) * 1000 + k).padStart(12, "0")}`;
    const exercises = s.exercice ? [{ name: s.exercice, kind: "hold", weight: 0, sets: 3, reps: 0, seconds: v, volume: 0, totalReps: 0, setRows: [{ weight: 0, seconds: v - 10 }, { weight: 0, seconds: v }, { weight: 0, seconds: v - 15 }] }] : [];
    const details = { note: "", tags: [], extras: faire ? faire(v) : {}, bio: { rpe: 5 }, exercises, elevation: 0, performedAt: at.toISOString(), client_event_id: id, schemaVersion: 2, timezone: "Europe/Paris", val1: minutes, val2: minutes, duration: minutes, serverReward: true };
    return { id, client_event_id: id, sport, category: "training", val: minutes, unit: "min", date: at.toISOString(), xp: Math.round(minutes * 10), credits: Math.round(minutes), details, revision: 1, archived_at: null, created_at: at.toISOString() };
  });
}
/** Remplace le journal d'un compte simulé (tools/visual/profils.mjs) par ces huit sports. */
function avecReperes(d, now, sports = SPORTS) {
  d.history = sports.flatMap((s) => journal(s, now)).sort((a, b) => (a.date < b.date ? 1 : -1));
  const s = d.rpc.titan_get_progression_snapshot[0];
  s.training_total = d.history.length; s.last_training_at = d.history[0].date;
  return d;
}
module.exports = { SPORTS, journal, avecReperes };
