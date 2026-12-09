/* TITAN 300 — statistics that answer questions. Pure functions over sessions; every answer says
   what it is based on, and stays silent when the data is too thin to say something true. */
(function (root) {
  "use strict";
  const DAY = 86400000;
  const F = () => root.TitanFormat;
  const P = () => root.TitanProgress;
  const T = () => root.TitanTraining;
  const I = () => root.TitanInsights;

  const median = (values) => {
    const v = values.slice().sort((a, b) => a - b);
    if (!v.length) return null;
    const mid = Math.floor(v.length / 2);
    return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
  };
  const monthKey = (d) => {
    const t = new Date(d);
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}`;
  };
  const monthLabel = (key) => new Date(key + "-15T12:00:00").toLocaleDateString("fr-FR", { month: "short" }).replace(".", "");

  /** Minutes, sessions and active days for the last `weeks` weeks (oldest first, current week last). */
  function weeklySeries(logs, { weeks = 12, now = new Date() } = {}) {
    const current = F().weekStart(now).getTime();
    const list = P().activeLogs(logs, now);
    const out = [];
    for (let k = weeks - 1; k >= 0; k--) {
      const monday = F().addDays(new Date(current), -k * 7);
      const from = monday.getTime();
      const to = F().addDays(monday, 7).getTime();
      const inWeek = list.filter((l) => {
        const t = new Date(l.date).getTime();
        return t >= from && t < to;
      });
      const s = P().summarize(inWeek);
      out.push({ start: new Date(from), minutes: s.minutes, sessions: s.sessions, activeDays: s.activeDays, current: k === 0 });
    }
    return out;
  }

  /** Recent 4 complete weeks against the 4 before; null until there is enough history. */
  function volumeTrend(series) {
    const done = series.filter((w) => !w.current);
    if (done.length < 8) return null;
    const recent = done.slice(-4);
    const before = done.slice(-8, -4);
    if (before.every((w) => w.sessions === 0)) return null;
    const avg = (arr) => arr.reduce((n, w) => n + w.minutes, 0) / arr.length;
    const r = avg(recent),
      b = avg(before);
    const ratio = b > 0 ? r / b : null;
    const direction = ratio === null ? "new" : ratio >= 1.1 ? "up" : ratio <= 0.9 ? "down" : "stable";
    return { recent: Math.round(r), before: Math.round(b), ratio, direction };
  }

  /** Monthly median pace (s/km) of the main distance sport, for sessions long enough to compare. */
  function paceTrend(logs, { now = new Date(), months = 6 } = {}) {
    const list = P().activeLogs(logs, now).filter((l) => l.unit === "km" && Number(l.val) >= 3 && T().duration(l) > 0);
    if (!list.length) return null;
    const counts = {};
    for (const l of list) counts[l.sport] = (counts[l.sport] || 0) + 1;
    const sport = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    const since = new Date(now);
    since.setMonth(since.getMonth() - months + 1, 1);
    since.setHours(0, 0, 0, 0);
    const byMonth = new Map();
    // E4.1 (E1-R-03): a sport measured in speed (cycling, skating…) is judged on plausible speeds (2 to 80 km/h), not on running paces:
    // a ride above 30 km/h is not a typo. The answer says « speed » for it.
    const mode = root.TitanSports?.paceMode?.(sport) === "speed" ? "speed" : "pace";
    const [fastest, slowest] = mode === "speed" ? [45, 1800] : [120, 1800];
    // E4.1 (V171-04): the monthly medians use only the outings the versioned comparison rule (TitanProgression, 2026.11-v1) finds
    // comparable with the latest one: same distance band and same route when known, never a 5 km mixed with a long outing.
    const plausible = (l) => { const pace = (T().duration(l) * 60) / Number(l.val); return pace >= fastest && pace <= slowest; };
    let mine = list.filter((x) => x.sport === sport && new Date(x.date) >= since && plausible(x));
    let basis = null;
    const C = root.TitanProgression;
    if (C?.comparables && mine.length > 1) {
      const latest = mine.reduce((a, b) => (new Date(b.date) > new Date(a.date) ? b : a));
      const c = C.comparables(latest, mine);
      if (c) {
        const keep = new Set([latest, ...c.retained.map((r) => r.log)]);
        mine = mine.filter((l) => keep.has(l));
        basis = { rule: c.rule.id, version: C.RULES_VERSION, km: Number(latest.val) };
      }
    }
    for (const l of mine) {
      const pace = (T().duration(l) * 60) / Number(l.val);
      if (pace < fastest || pace > slowest) continue; // outside these bounds: a typo
      const k = monthKey(l.date);
      if (!byMonth.has(k)) byMonth.set(k, []);
      byMonth.get(k).push(pace);
    }
    const points = [...byMonth.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([k, v]) => ({ month: k, label: monthLabel(k), pace: median(v), sessions: v.length }));
    const solid = points.filter((p) => p.sessions >= 2);
    if (solid.length < 2) return { sport, mode, basis, points, enough: false };
    const first = solid[0],
      last = solid[solid.length - 1];
    return { sport, mode, basis, points, enough: true, first, last, delta: last.pace - first.pace };
  }

  /** Most practised exercise: best working weight per month. */
  function strengthTrend(logs, { now = new Date(), months = 6 } = {}) {
    if (!I()?.strength) return null;
    const groups = I().strength(P().activeLogs(logs, now)).filter((g) => g.maxWeight && g.sessions.length >= 2);
    if (!groups.length) return null;
    const g = groups[0];
    const since = new Date(now);
    since.setMonth(since.getMonth() - months + 1, 1);
    since.setHours(0, 0, 0, 0);
    const byMonth = new Map();
    for (const s of g.sessions) {
      if (new Date(s.log.date) < since) continue;
      // E4.1 (E1-R-07): the group is name + variant + equipment (exerciseKey): a front squat never feeds the back squat's trend.
      const ex = (s.log.details?.exercises || []).filter((e) => e.name && (g.key ? I().exerciseKey(e) === g.key : e.name.trim().toLocaleLowerCase("fr-FR") === g.name.trim().toLocaleLowerCase("fr-FR")));
      const best = Math.max(0, ...ex.flatMap((e) => I().sets(e).map((r) => r.weight)));
      if (!(best > 0)) continue;
      const k = monthKey(s.log.date);
      byMonth.set(k, Math.max(byMonth.get(k) || 0, best));
    }
    const points = [...byMonth.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, v]) => ({ month: k, label: monthLabel(k), weight: v }));
    return { name: g.name, variant: g.variant, sessions: g.sessions.length, points, enough: points.length >= 2, delta: points.length >= 2 ? points[points.length - 1].weight - points[0].weight : null };
  }

  /** Best climbed grade per month, inside one grading system only. */
  function climbingTrend(logs, { now = new Date(), months = 6 } = {}) {
    if (!I()?.grade) return null;
    const list = P().activeLogs(logs, now).filter((l) => l.details?.extras?.max_done && l.details?.extras?.grade_system);
    if (!list.length) return null;
    const bySystem = {};
    for (const l of list) bySystem[l.details.extras.grade_system] = (bySystem[l.details.extras.grade_system] || 0) + 1;
    const system = Object.keys(bySystem).sort((a, b) => bySystem[b] - bySystem[a])[0];
    const since = new Date(now);
    since.setMonth(since.getMonth() - months + 1, 1);
    since.setHours(0, 0, 0, 0);
    const byMonth = new Map();
    for (const l of list.filter((x) => x.details.extras.grade_system === system && new Date(x.date) >= since)) {
      const g = I().grade(l.details.extras.max_done, system);
      if (!g) continue;
      const k = monthKey(l.date);
      const prev = byMonth.get(k);
      if (!prev || g.score > prev.score) byMonth.set(k, g);
    }
    const points = [...byMonth.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, g]) => ({ month: k, label: monthLabel(k), grade: g.label, score: g.score }));
    return { system, points, enough: points.length >= 2, up: points.length >= 2 && points[points.length - 1].score > points[0].score };
  }

  /** Training load (minutes × RPE) of the week against the 4 previous weeks. Needs RPE on most sessions. */
  function load(logs, { now = new Date() } = {}) {
    const list = P().activeLogs(logs, now);
    const current = F().weekStart(now).getTime();
    const weekLoad = (from) => {
      const to = F().addDays(new Date(from), 7).getTime();
      const inWeek = list.filter((l) => {
        const t = new Date(l.date).getTime();
        return t >= from && t < to;
      });
      const rated = inWeek.filter((l) => T().load(l) !== null);
      return { load: rated.reduce((n, l) => n + T().load(l), 0), sessions: inWeek.length, rated: rated.length };
    };
    const thisWeek = weekLoad(current);
    const previous = [1, 2, 3, 4].map((k) => weekLoad(F().addDays(new Date(current), -k * 7).getTime()));
    const sessions = previous.reduce((n, w) => n + w.sessions, 0) + thisWeek.sessions;
    const rated = previous.reduce((n, w) => n + w.rated, 0) + thisWeek.rated;
    if (sessions < 4 || rated / sessions < 0.6) return { enough: false, coverage: sessions ? rated / sessions : 0 };
    // E4.1 (E1-R-04): the base is the average of the weeks the journal really covers (a journal two weeks old is not divided by four),
    // and the week in progress is compared with the same share of a usual week (on Monday, one day's worth), never with full weeks.
    const firstDay = Math.min(...list.map((l) => new Date(l.date).getTime()).filter(Number.isFinite));
    const firstWeek = F().weekStart(new Date(firstDay)).getTime();
    const covered = [1, 2, 3, 4].filter((k) => F().addDays(new Date(current), -k * 7).getTime() >= firstWeek).length;
    if (!covered) return { enough: false, coverage: rated / sessions };
    const base = previous.slice(0, covered).reduce((n, w) => n + w.load, 0) / covered;
    if (!(base > 0)) return { enough: false, coverage: rated / sessions };
    const elapsed = Math.min(7, Math.max(1, Math.floor((new Date(now).getTime() - current) / DAY) + 1));
    const expected = (base * elapsed) / 7;
    const ratio = thisWeek.load / expected;
    return { enough: true, week: Math.round(thisWeek.load), base: Math.round(base), ratio, partial: elapsed < 7, weeks: covered, level: ratio > 1.5 ? "high" : ratio < 0.6 ? "low" : "usual" };
  }

  /** Where the time goes, by family, over a period. */
  function familyShare(logs, { now = new Date(), days = 84 } = {}) {
    const since = new Date(now).getTime() - days * DAY;
    const list = P().activeLogs(logs, now).filter((l) => new Date(l.date).getTime() >= since);
    const fam = {};
    const sports = {};
    let total = 0;
    for (const l of list) {
      const m = P().minutesOf(l).minutes || 0;
      const meta = P().sportMeta(l.sport);
      fam[meta.family] = (fam[meta.family] || 0) + m;
      sports[l.sport] = sports[l.sport] || { sport: l.sport, label: meta.label, minutes: 0, sessions: 0 };
      sports[l.sport].minutes += m;
      sports[l.sport].sessions++;
      total += m;
    }
    return {
      total: Math.round(total),
      sessions: list.length,
      families: Object.entries(fam)
        .map(([id, minutes]) => ({ id, minutes: Math.round(minutes), share: total ? minutes / total : 0 }))
        .sort((a, b) => b.minutes - a.minutes),
      sports: Object.values(sports).sort((a, b) => b.minutes - a.minutes).slice(0, 5),
    };
  }

  const api = { weeklySeries, volumeTrend, paceTrend, strengthTrend, climbingTrend, load, familyShare, median };
  root.TitanQuestions = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
