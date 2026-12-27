/* TITAN 300 — progression layers computed from the journal.
   Cadence (no streaks), mastery per discipline, weekly summaries and recap,
   TITAN DNA and the deterministic insight engine. Every output is explainable:
   numbers come with their sources and every insight carries its "why". */
(function (root) {
  "use strict";
  const DAY = 86400000;
  const F = () => root.TitanFormat;
  const E = () => root.TitanEffort;
  const T = () => root.TitanTraining;
  const I = () => root.TitanInsights;

  /* ---------- Sports and families ---------- */
  const FAMILIES = {
    endurance: { label: "Endurance", color: "--fam-endurance" },
    force: { label: "Force", color: "--fam-force" },
    technique: { label: "Technique", color: "--fam-technique" },
    jeu: { label: "Jeu & combat", color: "--fam-jeu" },
    mobilite: { label: "Mobilité", color: "--fam-mobilite" },
  };
  const PROFILE_FAMILY = {
    running: "endurance", trail: "endurance", mountain_endurance: "endurance", hiking: "endurance",
    cycling: "endurance", mtb: "endurance", swimming: "endurance", water: "endurance", glide: "endurance",
    mixed: "endurance", mixed_conditioning: "endurance", speed: "endurance", cardio: "endurance", endurance: "endurance",
    strength: "force", strength_max: "force", calisthenics: "force", force: "force",
    climbing: "technique", skill: "technique", precision: "technique", gym_skill: "technique", dance: "technique",
    team: "jeu", football: "jeu", rugby: "jeu", hockey_team: "jeu", contact_team: "jeu", racket: "jeu",
    racket_fast: "jeu", padel: "jeu", handball: "jeu", volleyball: "jeu",
    combat: "jeu", combat_grappling: "jeu", combat_striking: "jeu", combat_weapon: "jeu",
    mobility: "mobilite", mindbody: "mobilite",
  };

  function sportMeta(key) {
    const S = root.TitanSports;
    if (S) {
      const profile = S.profileOf(key);
      return { key, label: S.label(key), profile, family: S.familyOf(key), unit: S.unitOf(key), icon: "" };
    }
    const conf = root.SPORTS_CONFIG?.[key] || {};
    const profile = conf.balanceProfile || conf.balance_profile || conf.cat || "";
    return {
      key,
      label: conf.label || conf.name || String(key || "Séance").replace(/_/g, " "),
      profile,
      family: PROFILE_FAMILY[profile] || PROFILE_FAMILY[conf.cat] || "endurance",
      unit: conf.unit || "",
      icon: conf.icon || "",
    };
  }

  /* ---------- Journal helpers ---------- */
  function activeLogs(logs, now = Date.now()) {
    const t = now instanceof Date ? now.getTime() : now;
    // Sessions held for review or refused by the server are not progress (same rule as career and the month report).
    const counted = (l) => (T()?.counted ? T().counted(l) : !l.archived_at);
    return (logs || []).filter(
      (l) => l && counted(l) && Number.isFinite(new Date(l.date).getTime()) && new Date(l.date).getTime() <= t + 10 * 60000,
    );
  }

  /** The effort the server stored. A corrected session (revision above 1) is computed again from its corrected values, the corrected
      duration before the one of its file, and keeps the XP it was granted: same rule as private.titan_update_training_session (mission
      R4, 20261226040300), so the screens are right before and after that migration. */
  function effortOf(log) {
    const meta = sportMeta(log.sport), details = log.details || {}, fromServer = details.effort;
    const stored = Boolean(fromServer) && Number.isFinite(Number(fromServer.effort_minutes));
    if (stored && !(Number(log.revision) > 1)) {
      return {
        minutes: Number(fromServer.minutes ?? fromServer.effort_minutes),
        estimated: !!fromServer.estimated,
        effortMinutes: Number(fromServer.effort_minutes),
        xp: Number(fromServer.xp),
      };
    }
    const read = (d) => E().effort({ sport: log.sport, profile: meta.profile, unit: log.unit, val: log.val, details: d });
    const declared = T()?.declared?.(log), e = read(declared ? { ...details, gpxStats: undefined, val2: declared } : details);
    return { ...e, xp: stored ? Number(fromServer.xp) : read(details).xp };
  }

  /** Declared minutes when available, else the transparent estimate. */
  function minutesOf(log) {
    const declared = T()?.duration?.(log);
    if (declared !== null && declared !== undefined) return { minutes: declared, estimated: false };
    const e = effortOf(log);
    return { minutes: e.minutes, estimated: true };
  }

  const weekKey = (date) => F().dateKey(F().weekStart(date));
  /** The session's own clock and day (js/training-store.js): the zone it was recorded in, never the one of the device reading it. */
  const clock = (l) => (T()?.at ? T().at(l) : new Date(l.date));
  /** The active days of a list, as YYYY-MM-DD: ten minutes of practice in the day, all sports together. */
  const activeDays = (list) => T().activeDays(list, (l) => minutesOf(l).minutes);

  /* ---------- Cadence ---------- */
  /**
   * Weekly rhythm without streaks. A week is "held" when the chosen number of active days is reached.
   * Paused weeks leave the window instead of counting as missed.
   */
  function cadence(logs, { target = 3, pauses = [], now = new Date(), window = 8 } = {}) {
    const goal = Math.min(7, Math.max(1, Math.round(Number(target) || 3)));
    // A YYYY-MM-DD pause is a local calendar date, not UTC midnight.
    const paused = new Set((pauses || []).map((p) => weekKey(typeof p === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p) ? `${p}T12:00:00` : p)));
    const days = new Map();
    for (const day of activeDays(activeLogs(logs, now))) {
      const wk = weekKey(`${day}T12:00:00`);
      if (!days.has(wk)) days.set(wk, new Set());
      days.get(wk).add(day);
    }
    const current = F().weekStart(now);
    const weeks = [];
    let cursor = new Date(current);
    let guard = 0;
    while (weeks.length < window && guard < 60) {
      const key = F().dateKey(cursor);
      const isCurrent = cursor.getTime() === current.getTime();
      const active = days.get(key)?.size || 0;
      if (paused.has(key)) {
        weeks.push({ start: key, activeDays: active, state: "pause", fill: 0 });
      } else {
        const held = active >= goal;
        weeks.push({
          start: key,
          activeDays: active,
          state: held ? "held" : isCurrent ? "current" : active > 0 ? "partial" : "missed",
          fill: Math.round(Math.min(1, active / goal) * 100),
        });
      }
      // Calendar subtraction keeps the preceding Monday across DST changes.
      cursor.setDate(cursor.getDate() - 7);
      cursor.setHours(0, 0, 0, 0);
      cursor = F().weekStart(cursor);
      guard++;
    }
    weeks.reverse();
    const counted = weeks.filter((w) => w.state !== "pause");
    const held = counted.filter((w) => w.state === "held").length;
    let lifetimeHeld = 0;
    for (const [key, set] of days) if (set.size >= goal && !paused.has(key)) lifetimeHeld++;
    const thisWeek = weeks[weeks.length - 1];
    const currentPaused = paused.has(F().dateKey(current));
    const remaining = currentPaused ? 0 : Math.max(0, goal - (thisWeek?.activeDays || 0));
    // E4.1 (E1-R-07): a day already active cannot hold one more active day; the days left start tomorrow when today counts.
    const todayActive = days.get(F().dateKey(current))?.has?.(F().dateKey(new Date(now))) === true;
    const daysLeft = 7 - ((new Date(now).getDay() + 6) % 7) - (todayActive ? 1 : 0);
    return {
      target: goal,
      weeks,
      held,
      window: counted.length,
      lifetimeHeld,
      currentDays: thisWeek?.activeDays || 0,
      currentPaused,
      remaining,
      daysLeftInWeek: daysLeft,
      reachable: !currentPaused && remaining <= daysLeft,
    };
  }

  /* ---------- Mastery ---------- */
  const MASTERY = [
    { level: 1, name: "Découverte", hours: 0, weeks: 0 },
    { level: 2, name: "Initiation", hours: 2, weeks: 2 },
    { level: 3, name: "Pratique", hours: 6, weeks: 4 },
    { level: 4, name: "Régularité", hours: 12, weeks: 8 },
    { level: 5, name: "Solidité", hours: 20, weeks: 12 },
    { level: 6, name: "Expérience", hours: 32, weeks: 20 },
    { level: 7, name: "Expertise", hours: 50, weeks: 30 },
    { level: 8, name: "Maîtrise", hours: 75, weeks: 45 },
    { level: 9, name: "Excellence", hours: 110, weeks: 65 },
    { level: 10, name: "Référence", hours: 160, weeks: 90 },
  ];

  function masteryLevel(hours, weeks) {
    let current = MASTERY[0];
    for (const m of MASTERY) if (hours >= m.hours && weeks >= m.weeks) current = m;
    const next = MASTERY.find((m) => m.level === current.level + 1) || null;
    let progress = 1;
    if (next) {
      const ph = (hours - current.hours) / Math.max(0.01, next.hours - current.hours);
      const pw = (weeks - current.weeks) / Math.max(1, next.weeks - current.weeks);
      progress = Math.max(0, Math.min(1, Math.min(ph, pw)));
    }
    return { ...current, next, progress };
  }

  function mastery(logs, now = new Date()) {
    const map = new Map();
    for (const l of activeLogs(logs, now)) {
      const meta = sportMeta(l.sport);
      const g = map.get(l.sport) || { sport: l.sport, label: meta.label, family: meta.family, minutes: 0, estimatedMinutes: 0, sessions: 0, weeks: new Set(), last: null };
      const m = minutesOf(l);
      g.minutes += m.minutes || 0;
      if (m.estimated) g.estimatedMinutes += m.minutes || 0;
      g.sessions++;
      g.weeks.add(weekKey(clock(l)));
      if (!g.last || new Date(l.date) > new Date(g.last)) g.last = l.date;
      map.set(l.sport, g);
    }
    return [...map.values()]
      .map((g) => {
        const hours = g.minutes / 60;
        const lvl = masteryLevel(hours, g.weeks.size);
        return {
          sport: g.sport,
          label: g.label,
          family: g.family,
          sessions: g.sessions,
          minutes: Math.round(g.minutes),
          estimatedMinutes: Math.round(g.estimatedMinutes),
          hours: Math.round(hours * 10) / 10,
          weeks: g.weeks.size,
          last: g.last,
          level: lvl.level,
          name: lvl.name,
          next: lvl.next,
          progress: lvl.progress,
        };
      })
      .sort((a, b) => b.level - a.level || b.minutes - a.minutes);
  }

  /* ---------- Weeks ---------- */
  function summarize(list) {
    const out = { sessions: 0, activeDays: 0, minutes: 0, estimatedMinutes: 0, distance: 0, effortMinutes: 0, xp: 0, bySport: {} };
    for (const l of list) {
      out.sessions++;
      const m = minutesOf(l);
      out.minutes += m.minutes || 0;
      if (m.estimated) out.estimatedMinutes += m.minutes || 0;
      out.distance += T()?.distanceKm?.(l) || 0;
      out.effortMinutes += effortOf(l).effortMinutes || 0;
      out.xp += Number(l.xp) || 0;
      const s = (out.bySport[l.sport] = out.bySport[l.sport] || { sport: l.sport, label: sportMeta(l.sport).label, sessions: 0, minutes: 0 });
      s.sessions++;
      s.minutes += m.minutes || 0;
    }
    out.activeDays = activeDays(list).size;
    out.minutes = Math.round(out.minutes);
    out.estimatedMinutes = Math.round(out.estimatedMinutes);
    out.effortMinutes = Math.round(out.effortMinutes);
    out.distance = Math.round(out.distance * 10) / 10;
    return out;
  }

  function weekLogs(logs, start, now = new Date()) {
    const monday = F().weekStart(start);
    const from = monday.getTime();
    const to = F().addDays(monday, 7).getTime();
    return activeLogs(logs, now).filter((l) => {
      const t = clock(l).getTime();
      return t >= from && t < to;
    });
  }

  /** Records set in [from, to[, read from the journal as it stood at `to`: a mark beaten since still belongs to its period. Each one is
      either beaten (strictly better than the mark held before `from`, TitanInsights.beats) or a first mark (`first`): callers count
      them apart, a first mark beats nothing. `to` = Infinity keeps only the marks that still stand. */
  function newRecords(logs, from, to, now = Date.now()) {
    if (!I()?.records) return [];
    const at = now instanceof Date ? now.getTime() : now;
    const when = (l) => clock(l).getTime();
    const known = activeLogs(logs, at).filter((l) => when(l) < to);
    // F6 : une distance refaite trois fois se lit de la même façon avant et après, sinon la troisième ne battrait jamais les deux autres.
    const boucles = I().distances?.(known);
    const held = new Map(I().records(known.filter((l) => when(l) < from), "all", at, { boucles }).map((r) => [r.id, r]));
    const out = [];
    for (const r of I().records(known, "all", at, { boucles })) {
      const before = held.get(r.id) || null;
      if (when(r.log) < from || (before && !I().beats(r, before))) continue;
      out.push({ ...r, previous: before, first: !before });
    }
    return out.filter((r) => !r.first || r.kind === "strength" || r.kind === "climbing" || (r.kind === "time" && !r.perso));
  }

  /** Weekly recap: last completed week by default. */
  function recap(logs, { now = new Date(), goals = [], current = false } = {}) {
    const thisWeek = F().weekStart(now);
    const start = current ? thisWeek : F().addDays(thisWeek, -7);
    const from = F().weekStart(start).getTime();
    const to = F().addDays(start, 7).getTime();
    const week = summarize(weekLogs(logs, start, now));
    // For the week in progress, compare with the same elapsed part of previous weeks.
    const previous = [1, 2, 3, 4].map((k) => {
      const wFrom = F().addDays(start, -k * 7);
      const cutoff = current ? F().addDays(now, -k * 7).getTime() : F().addDays(wFrom, 7).getTime();
      return summarize(weekLogs(logs, wFrom, now).filter((l) => clock(l).getTime() <= cutoff));
    });
    const history = [1, 2, 3, 4].map((k) => summarize(weekLogs(logs, F().addDays(start, -k * 7), now)));
    // Weeks before the very first session are not "rest weeks": they are excluded from the baseline.
    const firstAt = Math.min(...activeLogs(logs, now).map((l) => clock(l).getTime()));
    const withData = previous.filter((_, i) => Number.isFinite(firstAt) && F().addDays(start, -i * 7).getTime() > firstAt);
    const avg = (key) => (withData.length ? withData.reduce((n, w) => n + w[key], 0) / withData.length : null);
    const baseline = { sessions: avg("sessions"), minutes: avg("minutes"), distance: avg("distance"), weeks: withData.length, partial: current };
    const top = Object.values(week.bySport).sort((a, b) => b.minutes - a.minutes || b.sessions - a.sessions)[0] || null;
    const records = newRecords(logs, from, to, now);
    const goalLines = (goals || [])
      .filter((g) => !g.archived_at && I()?.goalProgress)
      .map((g) => {
        const end = I().goalProgress(g, logs, new Date(to - 1));
        const startState = I().goalProgress(g, logs.filter((l) => clock(l).getTime() < from), new Date(from - 1));
        return { goal: g, value: end.value, before: startState.value, ratio: end.ratio, complete: end.complete, completedThisWeek: end.complete && !startState.complete };
      })
      .filter((g) => g.value > g.before);
    const best = Math.max(0, ...history.map((w) => w.minutes));
    return {
      from: new Date(from),
      to: new Date(to - 1),
      week,
      baseline,
      deltaMinutes: baseline.minutes === null ? null : week.minutes - baseline.minutes,
      deltaSessions: baseline.sessions === null ? null : week.sessions - baseline.sessions,
      topSport: top,
      records,
      goals: goalLines,
      bestOfRecentWeeks: week.minutes > 0 && week.minutes > best && history.filter((w) => w.sessions > 0).length >= 2,
      empty: week.sessions === 0,
    };
  }

  function weekChapterLogs(logs, owner) {
    const discovery = String(owner || "").startsWith("guest_");
    return logs.filter((l) => l?.sport && !l.is_suspicious
      && (!l.syncStatus || l.syncStatus === "confirmed" || (discovery && l.syncStatus === "local")));
  }

  /** A chapter tells only what is recorded. A comparison is based on the same sport and measured minutes. */
  function weekChapter(logs, { now = new Date(), start = now, adventure, owner, paused = false } = {}) {
    const f = F();
    const from = f.weekStart(start);
    const end = f.addDays(from, 7);
    const partial = weekKey(from) === weekKey(now);
    const inChapter = (date) => date >= from && date < end && date <= now;
    const journal = weekChapterLogs(activeLogs(logs, now), owner);
    const rows = journal.filter((l) => clock(l) >= from && clock(l) < end && new Date(l.date) <= now);
    const previousStart = f.addDays(from, -7);
    const previousCutoff = partial ? f.addDays(now, -7) : from;
    const previous = journal.filter((l) => {
      const date = clock(l);
      return date >= previousStart && date < from && date <= previousCutoff;
    });
    function measuredBySport(list) {
      const bySport = new Map();
      for (const l of list) {
        const total = bySport.get(l.sport) ?? 0;
        const minutes = T()?.duration(l);
        bySport.set(l.sport, Number.isFinite(minutes) ? total + minutes : NaN);
      }
      return bySport;
    }
    const earlier = measuredBySport(previous);
    const comparable = [...measuredBySport(rows)].filter(([sport, minutes]) => minutes > 0 && earlier.get(sport) > 0);
    const [sport, minutes] = comparable.sort((a, b) => b[1] - a[1])[0] || [];
    const comparison = sport ? { sport, label: sportMeta(sport).label, minutes, previousMinutes: earlier.get(sport), partial } : null;
    const story = owner && !String(owner).startsWith("guest_") && adventure?.owner === owner && !adventure.local && Array.isArray(adventure.rewards)
      ? adventure.rewards.filter((r) => r?.world && Number.isInteger(r.chapter) && r.chapter >= 1 && r.chapter <= 9 && inChapter(new Date(r.earned_at)))
        .sort((a, b) => new Date(b.earned_at) - new Date(a.earned_at))[0] || null
      : null;
    const next = paused && partial ? { label: "Voir ma cadence", href: "/prevoir" }
      : rows.length || !partial ? { label: "Retrouver mon journal", href: "/journal" }
        : { label: "Enregistrer une séance", href: "/training" };
    return { sessions: rows.length, activeDays: activeDays(rows).size, comparison, story, next };
  }

  /* ---------- TITAN DNA ---------- */
  function dna(logs, now = new Date()) {
    const list = activeLogs(logs, now);
    const total = summarize(list);
    const families = {};
    const slots = { matin: 0, midi: 0, "après-midi": 0, soir: 0 };
    const weekdays = [0, 0, 0, 0, 0, 0, 0];
    for (const l of list) {
      const meta = sportMeta(l.sport);
      const m = minutesOf(l).minutes || 0;
      families[meta.family] = (families[meta.family] || 0) + m;
      const d = clock(l);
      const h = d.getHours();
      if (!(h === 12 && d.getMinutes() === 0)) slots[h < 11 ? "matin" : h < 14 ? "midi" : h < 18 ? "après-midi" : "soir"] += 1;
      weekdays[(d.getDay() + 6) % 7] += 1;
    }
    const famTotal = Object.values(families).reduce((a, b) => a + b, 0) || 1;
    const familyShare = Object.entries(families)
      .map(([id, minutes]) => ({ id, label: FAMILIES[id]?.label || id, minutes: Math.round(minutes), share: minutes / famTotal }))
      .sort((a, b) => b.minutes - a.minutes);
    const slotEntries = Object.entries(slots).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
    const dayNames = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
    const favDay = weekdays.some((n) => n > 0) ? dayNames[weekdays.indexOf(Math.max(...weekdays))] : null;
    const weeks = new Set(list.map((l) => weekKey(clock(l))));
    const sorted = list.slice().sort((a, b) => new Date(a.date) - new Date(b.date));
    return {
      sessions: total.sessions,
      minutes: total.minutes,
      estimatedMinutes: total.estimatedMinutes,
      distance: total.distance,
      activeWeeks: weeks.size,
      first: sorted[0]?.date || null,
      families: familyShare,
      topSports: Object.values(total.bySport).sort((a, b) => b.minutes - a.minutes).slice(0, 3),
      timeOfDay: slotEntries.length ? slotEntries[0][0] : null,
      favoriteDay: favDay,
      masteries: mastery(list, now).slice(0, 4),
      enough: total.sessions >= 5,
    };
  }

  /* ---------- Insight engine ---------- */
  const MILESTONES_SESSIONS = [1, 10, 25, 50, 100, 150, 200, 300, 365, 500, 750, 1000];
  const MILESTONES_HOURS = [10, 25, 50, 100, 200, 300, 500, 1000];

  function insights({ logs = [], goals = [], now = new Date(), cadenceTarget = 3, pauses = [], adventure = null, pending = [], plan = null } = {}) {
    const f = F();
    const list = activeLogs(logs, now);
    const out = [];
    const nowT = new Date(now).getTime();
    const sorted = list.slice().sort((a, b) => new Date(b.date) - new Date(a.date));
    const last = sorted[0] || null;

    // Pending corrections come first: nothing may disappear silently.
    const broken = (pending || []).filter((p) => p.status === "error");
    if (broken.length)
      out.push({
        id: "sync-error",
        priority: 100,
        tone: "err",
        title: `${f.plural(broken.length, "séance attend", "séances attendent")} une correction`,
        text: "Le serveur a refusé l’envoi. Consulte le motif avant de réessayer.",
        why: "Le serveur a refusé ces enregistrements. Ils ne sont ni perdus ni synchronisés.",
        cta: { label: "Voir les séances", href: "/journal#attente" },
      });

    // Adventure chapter ready to be claimed.
    for (const c of adventure?.campaigns || []) {
      const days = Number(c.evidence?.days || 0);
      const effort = Number(c.evidence?.effort || 0);
      if (c.chapter >= 1 && c.chapter <= 9 && c.target > 0 && days >= c.target && effort >= (c.effort_target || 0))
        out.push({
          id: `chapter-${c.id}`,
          priority: 90,
          tone: "cy",
          title: c.chapter === 9 ? "Le gardien t’attend" : `Le chapitre ${c.chapter} est prêt`,
          text: "Tes séances ont ouvert la voie. Va découvrir la suite.",
          why: `${f.plural(days, "jour actif validé", "jours actifs validés")} pour ${c.target} demandé${c.target > 1 ? "s" : ""}.`,
          cta: { label: "Ouvrir l’aventure", href: `/adventure?world=${c.id}` },
        });
    }

    // Goals close to completion.
    for (const g of goals || []) {
      if (g.archived_at || !I()?.goalProgress) continue;
      const p = I().goalProgress(g, logs, now);
      if (p.complete || p.ended || p.upcoming || p.ratio < 0.7) continue;
      const left = Number(g.target) - p.value;
      const unit = { distance: "km", minutes: "min", sessions: "séance", days: "jour actif" }[g.metric] || "";
      const leftText =
        g.metric === "distance" ? f.distance(left) : g.metric === "minutes" ? f.duration(left) : f.plural(Math.ceil(left), unit, g.metric === "days" ? "jours actifs" : unit + "s");
      out.push({
        id: `goal-${g.id}`,
        priority: 80 + Math.round(p.ratio * 10),
        tone: "cy",
        title: `Encore ${leftText} pour « ${g.title} »`,
        text: `Tu es à ${Math.round(p.ratio * 100)} %.`,
        why: `Objectif jusqu’au ${new Date(`${g.end_date}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}, ${f.plural(p.contributors.length, "séance contributrice", "séances contributrices")}.`,
        cta: { label: "Voir l’objectif", href: "/objectifs" },
      });
    }

    // What the athlete planned for today, until a session of that day exists.
    if (plan?.sport) {
      const todayKey = f.dateKey(now);
      const doneToday = list.filter((l) => f.dateKey(clock(l)) === todayKey);
      if (!doneToday.length) {
        const label = sportMeta(plan.sport).label;
        const dayName = new Date(now).toLocaleDateString("fr-FR", { weekday: "long" });
        out.push({
          id: "plan-today",
          priority: 72,
          tone: "cy",
          eyebrow: "Prévu aujourd’hui",
          title: label,
          text: plan.minutes ? `${f.duration(plan.minutes)} prévues${plan.note ? ` · ${plan.note}` : ""}.` : plan.note || "Enregistre-la quand c’est fait, même plus courte que prévu.",
          why: plan.moved ? `Tu as placé ${label.toLowerCase()} ce ${dayName} dans ta semaine. Tu peux changer ce choix dans Séance › Prévoir.` : `Ta semaine type prévoit ${label.toLowerCase()} le ${dayName}. Tu peux la modifier dans Séance › Prévoir.`,
          cta: { label: "Enregistrer cette séance", href: `/training?sport=${encodeURIComponent(plan.sport)}` },
        });
      }
    }

    // Recent records (last 7 days).
    const recent = newRecords(logs, f.addDays(nowT, -7).getTime(), Infinity, nowT).filter((r) => !r.first);
    const fmtRecord = (r) => f.recordValue(r.unit, r.value);
    const RECORD_WEIGHT = { time: 78, mesure: 77, strength: 77, climbing: 77, distance: 74, duration: 55 };
    for (const r of recent.slice().sort((a, b) => (RECORD_WEIGHT[b.kind] || 60) - (RECORD_WEIGHT[a.kind] || 60)).slice(0, 2)) {
      const sport = sportMeta(r.sport).label;
      const label = r.kind === "duration" ? "plus longue séance" : r.kind === "strength" ? `${r.label} · ${r.unit === "s" ? "tenue" : "charge"}` : r.label.toLowerCase();
      out.push({
        id: `record-${r.id}`,
        priority: RECORD_WEIGHT[r.kind] || 60,
        tone: "am",
        eyebrow: "Nouveau record",
        title: `${sport} : ${label}`,
        value: fmtRecord(r),
        text: r.previous ? `${f.relativeDay(r.log.date, now).replace(/^./, (c) => c.toUpperCase())}. Précédent : ${fmtRecord(r.previous)}.` : `${f.relativeDay(r.log.date, now).replace(/^./, (c) => c.toUpperCase())}.`,
        why: r.previous ? `Précédent repère : ${fmtRecord(r.previous)}, ${f.relativeDay(r.previous.log.date, now)}. ${r.context}` : r.context,
        cta: { label: "Voir les records", href: "/records" },
      });
    }

    // Cadence: one day away from holding the week.
    const cad = cadence(logs, { target: cadenceTarget, pauses, now });
    if (cad.remaining > 0 && cad.reachable && cad.currentDays > 0)
      out.push({
        id: "cadence",
        priority: cad.remaining === 1 ? 70 : 40,
        tone: "cy",
        title: cad.remaining === 1 ? "Un jour actif de plus et ta semaine est tenue" : `Encore ${cad.remaining} jours actifs pour tenir ta semaine`,
        text: `${cad.currentDays}/${cad.target} cette semaine. Une séance courte compte autant qu’une longue.`,
        why: `Ta semaine type : ${cad.target} jours actifs. Il reste ${f.plural(cad.daysLeftInWeek, "jour", "jours")} cette semaine. Le repos ne fait jamais perdre de semaine déjà tenue.`,
        cta: { label: "Enregistrer une séance", href: "/training" },
      });

    // Return after a pause: welcome back, never blame.
    if (last) {
      const gap = f.daysSince(last.date, now);
      if (gap >= 10)
        out.push({
          id: "return",
          priority: 65,
          tone: "cy",
          title: "Content de te revoir",
          text: "Une séance de 20 minutes suffit pour reprendre le fil.",
          why: `Dernière séance ${f.relativeDay(last.date, now)} (${gap} jours). Tes niveaux, insignes et semaines tenues sont intacts.`,
          cta: { label: "Reprendre", href: "/training" },
        });
    }

    // Frequency trend over 14 days.
    const count = (from, to) => list.filter((l) => { const t = new Date(l.date).getTime(); return t >= from && t < to; }).length;
    const recent14 = count(nowT - 14 * DAY, nowT + DAY);
    const prev14 = count(nowT - 28 * DAY, nowT - 14 * DAY);
    if (prev14 >= 4 && recent14 >= prev14 * 1.5)
      out.push({
        id: "freq-up",
        priority: 35,
        tone: "cy",
        title: "Tu pratiques davantage",
        text: `${recent14} séances sur 14 jours, contre ${prev14} avant.`,
        why: "Comparaison des 14 derniers jours avec les 14 précédents.",
        cta: { label: "Voir l’évolution", href: "/stats" },
      });
    else if (prev14 >= 4 && recent14 <= prev14 * 0.5)
      out.push({
        id: "freq-down",
        priority: 30,
        tone: "info",
        title: "Rythme plus calme ces derniers jours",
        text: `${recent14} séance${recent14 > 1 ? "s" : ""} sur 14 jours, contre ${prev14} avant.`,
        why: "Comparaison des 14 derniers jours avec les 14 précédents. Une période plus calme peut être voulue : la cadence te laisse déclarer une pause.",
        cta: { label: "Voir l’évolution", href: "/stats" },
      });

    // A sport practised regularly, then left aside.
    const bySport = new Map();
    for (const l of list) {
      if (new Date(l.date).getTime() < nowT - 90 * DAY) continue;
      const g = bySport.get(l.sport) || { n: 0, last: 0 };
      g.n++;
      g.last = Math.max(g.last, new Date(l.date).getTime());
      bySport.set(l.sport, g);
    }
    for (const [sport, g] of bySport) {
      const gap = Math.floor((nowT - g.last) / DAY);
      if (g.n >= 4 && gap >= 21 && (!last || last.sport !== sport)) {
        out.push({
          id: `neglected-${sport}`,
          priority: 25,
          tone: "info",
          title: `${sportMeta(sport).label} : ${Math.floor(gap / 7)} semaines sans séance`,
          text: "Simple repère, pas un reproche.",
          why: `${g.n} séances sur les 90 derniers jours, la dernière ${f.relativeDay(g.last, now)}.`,
          cta: { label: "Voir l’historique", href: `/journal?sport=${encodeURIComponent(sport)}` },
        });
        break;
      }
    }

    // Milestones within reach.
    const nextSession = MILESTONES_SESSIONS.find((m) => m > list.length);
    if (nextSession && nextSession - list.length <= 2 && list.length >= 5)
      out.push({
        id: "milestone-sessions",
        priority: 45,
        tone: "am",
        title: nextSession - list.length === 1 ? `Ta prochaine séance sera la ${nextSession}e` : `Plus que ${nextSession - list.length} séances avant la ${nextSession}e`,
        text: "Un jalon de ta collection.",
        why: `${list.length} séances enregistrées depuis ton début.`,
        cta: { label: "Enregistrer une séance", href: "/training" },
      });
    const totalHours = summarize(list).minutes / 60;
    const nextHours = MILESTONES_HOURS.find((h) => h > totalHours);
    if (nextHours && nextHours - totalHours <= Math.max(1, nextHours * 0.04))
      out.push({
        id: "milestone-hours",
        priority: 44,
        tone: "am",
        title: `${f.duration((nextHours - totalHours) * 60)} avant ${nextHours} heures de pratique`,
        text: "Un jalon de ta collection.",
        why: `${f.number(totalHours, 1)} h de pratique cumulées (durées renseignées et estimées).`,
        cta: { label: "Voir mon profil", href: "/profile" },
      });

    // Mastery within reach.
    for (const m of mastery(list, now)) {
      if (m.next && m.progress >= 0.85) {
        const needH = Math.max(0, m.next.hours - m.hours);
        const needW = Math.max(0, m.next.weeks - m.weeks);
        out.push({
          id: `mastery-${m.sport}`,
          priority: 42,
          tone: "cy",
          title: `${m.label} : maîtrise ${m.next.level} en vue`,
          // E4.1 (E1-R-07): when what is left rounds to nothing, the sentence says so instead of « à  de pratique ».
          text: Math.round(needH * 60) < 1 && needW <= 0 ? `${m.next.name}, à ta prochaine séance.` : `${m.next.name}, à ${Math.round(needH * 60) >= 1 ? f.duration(needH * 60) : ""}${Math.round(needH * 60) >= 1 && needW > 0 ? " et " : ""}${needW > 0 ? f.plural(needW, "semaine", "semaines") : ""} de pratique.`,
          why: `La maîtrise mesure la pratique (heures et semaines), jamais la performance. Actuellement : ${f.number(m.hours, 1)} h sur ${m.weeks} semaines.`,
          cta: { label: "Voir mes maîtrises", href: "/profile#maitrise" },
        });
        break;
      }
    }

    // ACT06: progressive discovery. Each screen is introduced when it becomes concrete, only during the first weeks, and always last in line:
    // these never replace a real recommendation and never nag for ever.
    const first = sorted.length ? new Date(sorted[sorted.length - 1].date).getTime() : nowT;
    const early = nowT - first <= 60 * 86400000;
    if (early && list.length >= 3 && list.length < 40) {
      const found = I()?.records ? I().records(list, "all", nowT).filter((r) => r.kind !== "duration").length : 0;
      if (found > 0)
        out.push({ id: "discover-records", priority: 33, tone: "am", title: found > 1 ? `Tu as déjà ${found} records` : "Tu as déjà un record", text: "Chacun garde la séance qui l’a établi.", why: "Un record apparaît dès qu’une séance bat ta marque précédente pour la même mesure.", cta: { label: "Voir mes records", href: "/records" } });
    }
    if (early && list.length >= 5 && list.length < 40 && !(goals || []).length)
      out.push({ id: "discover-goals", priority: 32, tone: "cy", title: "Et si tu te fixais un objectif ?", text: "Une mesure, une période, une cible : TITAN suit ta progression.", why: "Les objectifs sont facultatifs ; ils montrent seulement si ton rythme actuel y mène.", cta: { label: "Créer un objectif", href: "/objectifs" } });
    if (early && list.length >= 8 && list.length < 40)
      out.push({ id: "discover-stats", priority: 31, tone: "cy", title: "Ta semaine répond à des questions", text: "Progresses-tu ? Où va ton temps ? Chaque réponse cite ses séances.", why: "Les statistiques deviennent utiles à partir d’une dizaine de séances.", cta: { label: "Voir Progrès", href: "/stats" } });

    return out.sort((a, b) => b.priority - a.priority);
  }

  /** B2 (SIM-04, REC-03): a draft is a draft once something was really entered — a measure, a note, a felt effort, an exercise or
      a set, a climbing count, an imported trace, a GPS or LIVE measure, or a started stopwatch. Opening a sport, the date and the
      defaults of the form (pool length, climbing system, an empty exercise row) are not a draft and never promise saved measures. */
  function draftHasContent(d, timer) {
    if (timer && (Number(timer.elapsed) > 0 || timer.started)) return true;
    if (!d || typeof d !== "object") return false;
    const filled = (v) => v !== null && v !== undefined && String(v).trim() !== "";
    if (["distance", "meters", "value", "durH", "durM", "durS", "elevation", "note"].some((k) => filled(d[k]))) return true;
    if (d.rpe !== null && d.rpe !== undefined && d.rpe !== "") return true;
    if (d.gpx || d.gpsRouteId || d.gps || d.live) return true;
    if (Array.isArray(d.exercises) && d.exercises.some((e) => e && (filled(e.name) || filled(e.variant) || (Array.isArray(e.sets) && e.sets.some((x) => x && ["weight", "reps", "rir", "seconds"].some((k) => filled(x[k]))))))) return true;
    // N2 : une partie d'une séance combinée, ou des répétitions cochées.
    const coche = (liste) => Array.isArray(liste) && liste.some((b) => b?.faite === true);
    if (coche(d.efforts) || (Array.isArray(d.parties) && d.parties.some((p) => p && (coche(p.efforts) || ["durH", "durM", "durS", "distance", "meters"].some((k) => filled(p[k])))))) return true;
    const c = d.climbing;
    if (c && ["attempts", "successes", "best"].some((k) => filled(c[k]))) return true;
    if (d.extras && typeof d.extras === "object" && Object.values(d.extras).some((v) => (Array.isArray(v) ? v.length > 0 : filled(v) && v !== false))) return true;
    return false;
  }

  /** The one thing that deserves attention now (QG hero). Priority (B2, SIM-04): a GPS outing still running or paused, an outing
      stopped but not yet saved, a real draft, then the sync, the plan and the rest. */
  function nextAction(ctx = {}) {
    const { draftSport, online = true, guest = false, historyAvailable = true } = ctx;
    const outing = ctx.outing && typeof ctx.outing === "object" && ctx.outing.sport ? ctx.outing : null;
    if (outing && (outing.status === "recording" || outing.status === "paused" || outing.status === "ended")) {
      const label = sportMeta(outing.sport).label.toLowerCase();
      const since = Number.isFinite(Number(outing.startedAt)) ? ` Commencée à ${F().time ? F().time(new Date(Number(outing.startedAt))) : ""}.` : "";
      if (outing.status === "ended")
        return { id: "outing-unsaved", tone: "cy", eyebrow: "À enregistrer", title: `Ta sortie de ${label} attend d’être enregistrée`, text: `Elle est arrêtée et gardée sur cet appareil, pas encore dans ton journal.${since}`, cta: { label: "Vérifier et enregistrer", href: `/sortie?sport=${encodeURIComponent(outing.sport)}` } };
      // `live`: the recording really runs now (Android background service). On the website the page holds the GPS: away from it,
      // a recording marked as running is not measuring, so it is never called « en cours » there.
      const state = outing.status === "paused" ? "est en pause" : outing.live ? "est en cours" : "n’est pas terminée";
      const text = outing.live && outing.status === "recording" ? `L’enregistrement GPS continue sur cet appareil.${since}` : `Elle est gardée sur cet appareil, pas encore dans ton journal.${since}`;
      return { id: "outing-active", tone: "cy", eyebrow: outing.status === "paused" ? "En pause" : outing.live ? "En cours" : "À reprendre", title: `Ta sortie de ${label} ${state}`, text, cta: { label: outing.live && outing.status === "recording" ? "Revenir à la sortie" : "Reprendre la sortie", href: `/sortie?sport=${encodeURIComponent(outing.sport)}` } };
    }
    const draft = ctx.draft && typeof ctx.draft === "object" && ctx.draft.sport ? ctx.draft : draftSport ? { sport: draftSport } : null;
    if (draft) {
      const f = F();
      const day = draft.date && f.longDate ? f.longDate(new Date(`${draft.date}T12:00:00`)) : "";
      const edited = Number(draft.updatedAt) > 0 && f.time ? f.time(new Date(Number(draft.updatedAt))) : "";
      return {
        id: "session-draft",
        tone: "cy",
        eyebrow: "À reprendre",
        title: `Ta séance de ${sportMeta(draft.sport).label.toLowerCase()} à terminer`,
        text: day || edited ? `Séance du ${day || "jour"}${edited ? `, modifiée à ${edited}` : ""}. Les mesures saisies sont gardées sur cet appareil, pas encore dans ton journal.` : "Retrouve les mesures déjà saisies sur cet appareil.",
        cta: { label: "Reprendre le brouillon", href: `/training?sport=${encodeURIComponent(draft.sport)}` },
        secondary: { label: "Écarter ce brouillon", action: "discard-draft" },
      };
    }
    const pending = guest ? [] : (ctx.pending || []);
    // B2 R-2 (B1 § 6.1, P0-2): the sport comes first. A ready chapter waits behind today's plan, a goal within reach, the active day
    // missing to hold the week and the return after a pause; it leads only when none of them applies (or before the first session,
    // in discovery, where the chapter itself is the next step).
    const found = insights({ ...ctx, pending });
    const forSport = ({ id }) => id.startsWith("goal-") || ["plan-today", "cadence", "return"].includes(id);
    const top = found.find(({ id }) => id === "sync-error") || found.find(forSport)
      || found.find(({ id }) => (online || guest) && id.startsWith("chapter-"));
    if (top?.id === "sync-error") return top;
    const waiting = pending.filter(({ status }) => status === "pending").length;
    if (waiting)
      return {
        id: "sync-pending",
        tone: "info",
        eyebrow: "Synchronisation",
        title: F().plural(waiting, "séance en attente d’envoi", "séances en attente d’envoi"),
        text: online ? "L’envoi reste à confirmer. Tes séances sont conservées sur cet appareil." : "Tes séances restent sur cet appareil et seront envoyées au retour de la connexion.",
        cta: { label: "Voir les séances en attente", href: "/journal#attente" },
      };
    if (top)
      return guest && top.id.startsWith("chapter-")
        ? { ...top, eyebrow: "Découverte", text: "Tu peux ouvrir la suite. Ta progression reste sur cet appareil." }
        : top;
    const now = ctx.now || new Date();
    const list = activeLogs(ctx.logs || [], now);
    if (!list.length && historyAvailable)
      return {
        id: "first",
        tone: "cy",
        title: "Ta première séance",
        text: "Choisis ton sport, note l’essentiel. TITAN s’occupe du reste : progression, repères et premier chapitre.",
        why: "Aucune séance enregistrée pour l’instant.",
        cta: { label: "Enregistrer ma première séance", href: "/training" },
      };
    const weekday = (new Date(now).getDay() + 6) % 7;
    const habit = new Map();
    for (const l of list) {
      if ((clock(l).getDay() + 6) % 7 !== weekday) continue;
      habit.set(l.sport, (habit.get(l.sport) || 0) + 1);
    }
    const [sport, n] = [...habit.entries()].sort((a, b) => b[1] - a[1])[0] || [];
    const dayName = new Date(now).toLocaleDateString("fr-FR", { weekday: "long" });
    return {
      id: "record",
      tone: "cy",
      title: sport && n >= 2 ? `Le ${dayName}, c’est souvent ${sportMeta(sport).label.toLowerCase()}` : "Note ta prochaine séance",
      text: "Choisis ton sport et ajoute les mesures que tu veux retrouver dans ton journal.",
      why: sport && n >= 2 ? `${n} séances de ${sportMeta(sport).label.toLowerCase()} un ${dayName} dans ton journal.` : "Ton journal grandit à chaque séance.",
      cta: { label: "Enregistrer une séance", href: sport && n >= 2 ? `/training?sport=${encodeURIComponent(sport)}` : "/training" },
    };
  }

  // Read the confirmed campaign snapshot; never grant rewards or infer server rules.
  function campaignProgress(c = {}) {
    const number = value => Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0;
    const chapter = number(c.chapter);
    if (!chapter || chapter >= 10) return { status: chapter >= 10 ? "complete" : "not_started", ready: false, percent: chapter >= 10 ? 100 : 0, objectives: [] };
    const objective = (id, value, target, label) => {
      target = number(target); value = Math.min(target, number(value));
      return { id, value, target, remaining: target - value, label, ratio: target > 0 ? value / target : 0 };
    };
    const objectives = [objective("days", c.evidence?.days, c.target, c.route === "journal" ? "jours avec une séance annotée" : "jours actifs")];
    // An absent effort_target is the legacy day-only contract, even at chapter nine.
    if (number(c.effort_target) > 0) objectives.push(objective("effort", c.evidence?.effort, c.effort_target, "min d’effort"));
    const ready = objectives.every(o => o.target > 0 && o.remaining === 0);
    return { status: ready ? "ready" : "active", ready, percent: Math.round(Math.min(...objectives.map(o => o.ratio)) * 100), objectives };
  }

  const api = {
    campaignProgress,
    FAMILIES,
    PROFILE_FAMILY,
    MASTERY,
    sportMeta,
    activeLogs,
    effortOf,
    minutesOf,
    cadence,
    masteryLevel,
    mastery,
    activeDays,
    summarize,
    weekLogs,
    newRecords,
    recap,
    weekChapterLogs,
    weekChapter,
    dna,
    insights,
    draftHasContent,
    nextAction,
  };
  root.TitanProgress = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
