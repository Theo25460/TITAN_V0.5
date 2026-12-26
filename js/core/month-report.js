/* V11-14: the monthly report (and, COM-B8, the weekly one: Monday to Sunday), free, computed on the device from the confirmed journal. Pure: nothing is sent anywhere.
   Volumes are never mixed across units (time is the common measure, distance is shown only for distance sports), a month in progress
   is compared with the same days of the previous month, and estimated durations are always flagged. */
/**
 * @typedef {{ date: string | number | Date, sport?: string, unit?: string, val?: number | string, status?: string, syncStatus?: string, archived_at?: unknown, is_suspicious?: boolean, details?: { distance_unknown?: boolean } | null }} JournalLog
 * @typedef {{ minutes: number, estimated?: boolean }} Minutes
 * @typedef {(log: JournalLog) => Minutes | null | undefined} MinutesOf
 * @typedef {{ sport: string, label: string, sessions: number, minutes: number, distanceKm: number | null }} SportSlice
 * @typedef {{ sessions: number, activeDays: number, minutes: number, estimatedMinutes: number, sports: SportSlice[] }} Slice
 */
(function (root) {
  "use strict";
  const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  /** The session's own clock: the zone it was recorded in (js/training-store.js). @param {JournalLog} l @returns {Date} */
  const at = (l) => (/** @type {any} */ (root).TitanTraining?.at ? /** @type {any} */ (root).TitanTraining.at(l) : new Date(l.date));
  /** @param {JournalLog | null | undefined} l */
  // E4.1 (E1-R-02): the same rule as TitanTraining.counted (js/training-store.js): a refused session or one whose sending failed counts
  // in no report.
  const counted = (l) => l && !l.archived_at && !l.is_suspicious && !["rejected", "flagged", "pending_review"].includes(String(l.status)) && l.syncStatus !== "error" && Number.isFinite(new Date(l.date).getTime());

  /** The end of the same day in another month, never past its last one: 31 March stops at 28 February, 29 February at 28 February 2027.
   * @param {number} year @param {number} month @param {number} day */
  const sameDate = (year, month, day) => new Date(year, month, Math.min(day, new Date(year, month + 1, 0).getDate()) + 1);

  /** @param {JournalLog[]} logs @param {Date} from @param {Date} to @param {MinutesOf} minutesOf @param {(sport: string) => string} label @returns {Slice} */
  function slice(logs, from, to, minutesOf, label) {
    const kept = [], sports = new Map();
    /** @type {Slice} */
    const out = { sessions: 0, activeDays: 0, minutes: 0, estimatedMinutes: 0, sports: [] };
    for (const l of logs) {
      const t = at(l).getTime();
      if (t < from.getTime() || t >= to.getTime()) continue;
      kept.push(l);
      const m = minutesOf(l) || { minutes: 0, estimated: true };
      const minutes = Number.isFinite(m.minutes) ? m.minutes : 0;
      out.sessions++;
      out.minutes += minutes;
      if (m.estimated) out.estimatedMinutes += minutes;
      const key = String(l.sport);
      const s = sports.get(key) || { sport: key, label: label(key), sessions: 0, minutes: 0, distanceKm: 0, hasDistance: false };
      s.sessions++;
      s.minutes += minutes;
      // Une nage se note en mètres : elle compte ici en kilomètres, comme dans un objectif.
      const km = l.details?.distance_unknown ? null : /** @type {any} */ (root).TitanTraining.distanceKm(l);
      if (km > 0) { s.distanceKm += km; s.hasDistance = true; }
      sports.set(key, s);
    }
    out.activeDays = /** @type {any} */ (root).TitanTraining.activeDays(kept, (/** @type {JournalLog} */ l) => minutesOf(l)?.minutes).size;
    out.minutes = Math.round(out.minutes);
    out.estimatedMinutes = Math.round(out.estimatedMinutes);
    out.sports = [...sports.values()].map((s) => ({ sport: s.sport, label: s.label, sessions: s.sessions, minutes: Math.round(s.minutes), distanceKm: s.hasDistance ? Math.round(s.distanceKm * 10) / 10 : null }))
      .sort((a, b) => b.minutes - a.minutes || b.sessions - a.sessions || a.label.localeCompare(b.label, "fr"));
    return out;
  }

  /** period "month" (default) or "year"; offset 0 = the one in progress, 1 = the one before…
   * @param {unknown} logs
   * @param {{ now?: Date, offset?: number, period?: string, minutesOf: MinutesOf, label?: (sport: string) => string, recordsOf?: (from: number, to: number) => unknown[], adventureOf?: (from: number, to: number) => unknown[] }} options */
  function build(logs, { now = new Date(), offset = 0, period = "month", minutesOf, label = (s) => s, recordsOf = () => [], adventureOf = () => [] }) {
    const list = (Array.isArray(logs) ? /** @type {JournalLog[]} */ (logs) : []).filter(counted).filter((l) => new Date(l.date).getTime() <= now.getTime() + 10 * 60000);
    const year = period === "year", week = period === "week";
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) - offset * 7);
    const from = week ? monday : year ? new Date(now.getFullYear() - offset, 0, 1) : new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const fullTo = week ? new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7) : year ? new Date(from.getFullYear() + 1, 0, 1) : new Date(now.getFullYear(), now.getMonth() - offset + 1, 1);
    const current = offset === 0;
    const to = current ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) : fullTo;
    const prevFrom = week ? new Date(from.getFullYear(), from.getMonth(), from.getDate() - 7) : year ? new Date(from.getFullYear() - 1, 0, 1) : new Date(from.getFullYear(), from.getMonth() - 1, 1);
    const prevFull = from;
    // The same stretch of days as elapsed in a period in progress, never more than the previous one has.
    let prevTo = prevFull;
    if (current) {
      const same = week ? new Date(prevFrom.getFullYear(), prevFrom.getMonth(), prevFrom.getDate() + Math.round((to.getTime() - from.getTime()) / 86400000)) : sameDate(prevFrom.getFullYear(), year ? now.getMonth() : prevFrom.getMonth(), now.getDate());
      prevTo = same < prevFull ? same : prevFull;
    }
    const cur = slice(list, from, to, minutesOf, label);
    const prev = slice(list, prevFrom, prevTo, minutesOf, label);
    // E4.1 (E1-R-07): « première semaine / premier mois mesuré » only when nothing was recorded before; a previous stretch with no
    // session in a longer journal is a real comparison with zero (a rest Monday), not a first time.
    // A first mark beats nothing: it is counted apart. Both are counted before the lists are cut to five.
    const marks = /** @type {{ first?: boolean }[]} */ (recordsOf(from.getTime(), to.getTime()) || []);
    const beaten = marks.filter((r) => !r?.first), firsts = marks.filter((r) => r?.first);
    const comparable = prev.sessions > 0 || list.some((l) => at(l).getTime() < from.getTime());
    /** @param {Date} d */
    const name = (d) => (week ? `la semaine du ${d.getDate()} ${MONTHS[d.getMonth()]}` : year ? String(d.getFullYear()) : MONTHS[d.getMonth()]);
    return {
      period: week ? "week" : year ? "year" : "month",
      from, to: fullTo, current, label: week ? `semaine du ${from.getDate()} ${MONTHS[from.getMonth()]}` : year ? String(from.getFullYear()) : `${MONTHS[from.getMonth()]} ${from.getFullYear()}`,
      ...cur,
      distanceKm: Math.round(cur.sports.reduce((a, s) => a + (s.distanceKm || 0), 0) * 10) / 10,
      records: beaten.slice(0, 5), recordCount: beaten.length,
      firsts: firsts.slice(0, 5), firstCount: firsts.length,
      adventure: (adventureOf(from.getTime(), fullTo.getTime()) || []).slice(0, 5),
      estimatedShare: cur.minutes > 0 ? cur.estimatedMinutes / cur.minutes : 0,
      previous: comparable ? { label: name(prevFrom), sessions: prev.sessions, activeDays: prev.activeDays, minutes: prev.minutes, estimatedMinutes: prev.estimatedMinutes } : null,
      comparison: comparable ? { minutes: cur.minutes - prev.minutes, activeDays: cur.activeDays - prev.activeDays, sessions: cur.sessions - prev.sessions, sameDays: current } : null,
    };
  }

  /** Words for the screen and the card. Never a verdict: a quieter month is described, not judged. */
  /** @param {any} r @param {{ duration?: (minutes: number) => string }} [options] */
  function describe(r, { duration = (m) => `${m} min` } = {}) {
    /** @param {number} n @param {string} one @param {string} many */
    const s = (n, one, many) => `${n} ${n > 1 ? many : one}`;
    const week = r?.period === "week";
    const unit = week ? "semaine" : r?.period === "year" ? "année" : "mois";
    if (!r || r.sessions === 0) return week ? { title: r?.current ? "La semaine commence." : "Une semaine de repos.", text: "Aucune séance enregistrée sur cette semaine.", notes: [] } : { title: r?.period === "year" ? (r.current ? "L’année commence." : "Une année sans séance enregistrée.") : r?.current ? "Le mois commence." : "Un mois de repos.", text: `Aucune séance enregistrée sur cette ${unit}.`.replace("cette mois", "ce mois"), notes: [] };
    const title = `${s(r.activeDays, "jour actif", "jours actifs")}, ${s(r.sports.length, "sport", "sports")}.`;
    let text;
    if (!r.comparison) text = week ? "Première semaine mesurée : la comparaison viendra avec la suivante." : r.period === "year" ? "Première année mesurée : la comparaison viendra avec la suivante." : "Premier mois mesuré : la comparaison viendra avec le suivant.";
    else {
      const d = r.comparison.minutes, since = r.comparison.sameDays ? ` sur les mêmes jours de ${r.previous.label}` : week ? ` que ${r.previous.label}` : r.period === "year" ? ` qu’en ${r.previous.label}` : ` qu’en ${r.previous.label}`;
      text = Math.abs(d) < 10 ? `${week ? "Dans le même rythme que" : "Dans ton rythme de"} ${r.previous.label}.` : d > 0 ? `${duration(d)} de plus${since}.` : `${duration(-d)} de moins${since}.`;
    }
    const notes = [];
    const during = week ? "cette semaine" : r.period === "year" ? "cette année" : "ce mois-ci";
    if (r.recordCount) notes.push(`${s(r.recordCount, "record battu", "records battus")} ${during}.`);
    if (r.firstCount) notes.push(`${s(r.firstCount, "premier repère", "premiers repères")} ${during}.`);
    if (r.estimatedMinutes > 0) notes.push(`Dont ${duration(r.estimatedMinutes)} estimées pour des séances sans durée.`);
    if (r.current) notes.push(`${week ? "Semaine" : r.period === "year" ? "Année" : "Mois"} en cours : le bilan évolue avec tes séances.`);
    return { title, text, notes };
  }

  const api = { build, describe, MONTHS };
  /** @type {any} */ (root).TitanMonthReport = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
