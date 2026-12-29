/* D'une séance de TITAN (js/training-store.js, mobile/src/core/types.ts) aux seules choses dont une phrase a besoin.
   Pur : aucune horloge, aucun stockage, aucun appel. Ce qui n'a pas été mesuré vaut null, et n'est jamais deviné.
   Ni note, ni ressenti, ni fréquence cardiaque, ni lieu, ni tracé ne passent d'ici aux phrases. */
const nombre = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const positif = (v) => { const n = nombre(v); return n !== null && n > 0 ? n : null; };
const horloges = new Map();
function horloge(fuseau) {
  if (!horloges.has(fuseau)) {
    let h = null;
    try { h = new Intl.DateTimeFormat("en-US", { timeZone: fuseau, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }); } catch { /* fuseau inconnu */ }
    horloges.set(fuseau, h);
  }
  return horloges.get(fuseau);
}
/** Le jour et la minute du jour, à l'horloge de la séance ; Paris quand son fuseau manque, comme TitanTraining.dayOf. */
function moment(ms, fuseau) {
  const p = {};
  for (const { type, value } of ((fuseau && horloge(fuseau)) || horloge("Europe/Paris")).formatToParts(new Date(ms))) p[type] = value;
  return { jour: `${p.year}-${p.month}-${p.day}`, minute: (Number(p.hour) % 24) * 60 + Number(p.minute) };
}
const lignes = (ex) => (Array.isArray(ex?.setRows) ? ex.setRows : []).filter((r) => ex.kind !== "hold" && positif(r?.reps));
const sansAccent = (v) => String(v ?? "").trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** @param {any} log Une ligne du journal. @returns {object|null} null : effacée, illisible, ou partie d'une séance déjà comptée. */
export function seanceDeTitan(log) {
  const debut = Date.parse(log?.date), d = log?.details || {};
  if (!log || !log.sport || log.archived_at || log.partieDe || !Number.isFinite(debut)) return null;
  const { jour, minute } = moment(debut, d.timezone);
  const minutes = positif(d.duration) ?? positif(d.val2) ?? positif(d.gpxStats?.movingMinutes) ?? (log.unit === "min" ? positif(log.val) : log.unit === "h" ? positif(log.val) && log.val * 60 : null);
  const km = log.unit === "km" && !d.extras?.distance_unknown ? positif(log.val) : null, metres = log.unit === "m" ? positif(log.val) : null;
  const series = (Array.isArray(d.exercises) ? d.exercises : []).flatMap(lignes), charge = Math.max(0, ...series.map((r) => nombre(r.weight) || 0));
  const sports = new Set((Array.isArray(d.structure?.parts) ? d.structure.parts : []).map((p) => p?.sport).filter((s) => s && s !== "transition"));
  const refusee = Boolean(log.is_suspicious) || ["rejected", "flagged", "pending_review"].includes(String(log.status || "")) || log.syncStatus === "error";
  const vite = km && minutes ? km / (minutes / 60) > 120 : false;
  return {
    id: String(log.client_event_id || d.client_event_id || log.id || log.date), sport: String(log.sport), debut, jour,
    /* « Maintenant » compte l'heure depuis la saisie, et une date sans heure devient midi : seule l'heure d'une montre ou du GPS est sûre. */
    minute: ["file", "track"].includes(d.zoneSource) || (d.gps && typeof d.gps === "object") ? minute : null,
    minutes, km, metres, denivele: positif(d.elevation) ?? positif(d.gpxStats?.ascent),
    terrain: `${sansAccent(d.extras?.surface)}|${sansAccent(d.extras?.terrain)}`,
    series: series.length, charge: charge > 0 ? charge : null,
    ensemble: Boolean(d.together), dehors: Boolean(d.hasGpx || d.gps), plusieurs: sports.size > 1,
    /** Une séance refusée, en vérification ou impossible ne se commente pas. Elle empêche seulement de dire « jamais ». */
    valable: !refusee && !vite && !(minutes > 1440),
  };
}
