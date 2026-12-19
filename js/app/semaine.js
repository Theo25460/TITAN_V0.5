/* TITAN 300 — Progrès · Semaine: the weekly recap, then statistics that answer real questions. */
(function () {
  "use strict";
  const esc = (s) => window.titanEsc(s);
  const icon = (n, c) => window.titanIcon(n, c);
  // E4.1 (V166-05): while this device holds only part of the history, the figures say so, as the journal and the records do.
  const coverageNote = () => { const c = window.TitanHistoryWindow?.describe?.(window.titanHistoryCoverageOf?.(window.state?.user?.id), { online: navigator.onLine, loading: window.titanHistoryLoading === true }); return c ? `<p class="asc-note${c.tone === "warn" ? " warn" : ""}" data-coverage="${esc(c.state)}" role="status">${icon(navigator.onLine ? "cloud" : "offline")}<span>${esc(c.text)}</span></p>` : ""; };
  const F = () => window.TitanFormat;
  const P = () => window.TitanProgress;
  const Q = () => window.TitanQuestions;
  const SP = () => window.TitanSports;
  const D = () => window.TitanData;
  const DAY = 86400000;
  const DAYS = ["L", "M", "M", "J", "V", "S", "D"];

  let root = null;
  /* B2 SIM-11: the week, month and year chosen live in the address (?semaine=, ?mois=, ?annee=), so « Retour » from the journal
     opened on their sessions finds the same figures. « ?mois=1 » (the QG's link to last month) keeps its meaning. */
  const addressed = (key, max) => { const v = Number(new URLSearchParams(location.search).get(key)); return Number.isInteger(v) && v > 0 ? Math.min(max, v) : 0; };
  let offset = addressed("semaine", 520); // 0 = this week, 1 = last week…
  let goalsCache = [];
  let yearOffset = addressed("annee", 10); // V11-29: 0 = this year in progress, 1 = last year…
  let monthOffset = addressed("mois", 24); // 0 = this month in progress, 1 = last month…
  function keepAddress() {
    try {
      const params = new URLSearchParams(location.search);
      const wanted = [["semaine", offset], ["mois", monthOffset], ["annee", yearOffset]];
      // Only the three period keys are ever rewritten, and only when they changed: the rest of the address is left as typed.
      if (wanted.every(([key, value]) => (params.get(key) || "") === (value ? String(value) : ""))) return;
      for (const [key, value] of wanted) value ? params.set(key, String(value)) : params.delete(key);
      const search = params.toString();
      const next = `${location.pathname}${search ? `?${search}` : ""}${location.hash}`;
      if (next !== `${location.pathname}${location.search}${location.hash}`) history.replaceState(history.state, "", next);
    } catch {}
  }
  /** The sessions behind a figure, in the journal: the same days, both included (js/app/journal.js « ?du=&au= »). */
  const journalHref = (from, lastDay) => `/journal?du=${F().dateKey(from)}&au=${F().dateKey(lastDay)}`;
  /* B2 C2-08: the number on the link is the number of sessions the journal shows for those days: opened on a range, the journal reads
     every session of this device on them (archives apart), whatever its family or its state (a saved family or period does not apply,
     js/app/journal.js). The figures above count only the sessions that count (confirmed, or recorded on this device in discovery):
     when the journal shows more, the link says how many of them stay out of the figures. */
  function journalCount(from, lastDay) {
    const a = F().dateKey(from), b = F().dateKey(lastDay);
    return logs().filter((l) => {
      if (!l || !Number.isFinite(new Date(l.date).getTime())) return false;
      const k = F().dateKey(l.date);
      return k >= a && k <= b;
    }).length;
  }
  function sourcesLink(from, lastDay, n, what) {
    const shown = journalCount(from, lastDay);
    if (!shown) return "";
    const apart = Math.max(0, shown - (Number(n) || 0));
    return `<a class="asc-btn asc-btn-ghost asc-btn-sm" data-stat-sources href="${esc(journalHref(from, lastDay))}">${icon("journal")} Voir ${shown > 1 ? `les ${shown} séances` : "la séance"} ${esc(what)} dans le journal${apart ? `, dont ${apart} hors de ces chiffres` : ""}</a>`;
  }

  const logs = () => window.state?.history || [];
  const chapterLogs = () => P().weekChapterLogs(logs(), window.state?.user?.id);

  function recapFor(k) {
    const now = new Date();
    if (k === 0) return P().recap(chapterLogs(), { now, goals: goalsCache, current: true });
    // recap() describes the week before `now`: point `now` inside the week after the one we want.
    const anchor = F().addDays(F().weekStart(now), -(k - 1) * 7 + 1);
    return P().recap(chapterLogs(), { now: anchor, goals: goalsCache });
  }

  function firstWeekOffset() {
    const list = P().activeLogs(logs());
    if (!list.length) return 0;
    const first = Math.min(...list.map((l) => new Date(l.date).getTime()));
    return Math.max(0, Math.round((F().weekStart(new Date()).getTime() - F().weekStart(new Date(first)).getTime()) / (7 * DAY)));
  }

  function headline(r, settings) {
    const f = F();
    const paused = settings.pauses.includes(f.dateKey(r.from));
    const owner = window.state?.user?.id;
    const local = String(owner || "").startsWith("guest_");
    const chapter = P().weekChapter?.(logs(), { start: r.from, adventure: window.TitanAdventure?.snapshot, owner, paused }) || {
      sessions: r.week.sessions, activeDays: r.week.activeDays, next: { label: "Retrouver mon journal", href: "/journal" },
    };
    const { comparison, story } = chapter;
    // E4.1 (B3-21): the page is already titled « Ta semaine » and the range says which week: the block names only its chapter.
    const title = paused ? "Cadence en pause" : !chapter.sessions ? "Semaine calme" : "";
    const sessions = local ? f.plural(chapter.sessions, "séance enregistrée sur cet appareil", "séances enregistrées sur cet appareil") : f.plural(chapter.sessions, "séance confirmée", "séances confirmées");
    const text = chapter.sessions ? `${sessions} · ${f.plural(chapter.activeDays, "jour actif", "jours actifs")}.` : `Aucune séance ${local ? "enregistrée" : "confirmée"} sur cette période. Une semaine calme ne t’enlève rien.`;
    const measured = comparison ? `${comparison.label} · ${f.duration(comparison.minutes)} renseignées, contre ${f.duration(comparison.previousMinutes)} la semaine précédente${comparison.partial ? " au même moment" : ""}.` : "";
    const world = story && window.TitanCodex?.worlds.find((w) => w.id === story.world);
    return { title, text, measured, world, story, next: chapter.next, paused };
  }

  function perDay(r) {
    const from = r.from.getTime();
    const per = Array.from({ length: 7 }, () => ({ minutes: 0, sessions: 0 }));
    for (const l of P().activeLogs(chapterLogs())) {
      const t = new Date(l.date).getTime();
      if (t < from || t > r.to.getTime()) continue;
      const i = (new Date(l.date).getDay() + 6) % 7;
      per[i].minutes += P().minutesOf(l).minutes || 0;
      per[i].sessions++;
    }
    return per;
  }

  function dayStrip(r) {
    const per = perDay(r);
    const max = Math.max(60, ...per.map((d) => d.minutes));
    const today = offset === 0 ? (new Date().getDay() + 6) % 7 : -1;
    return `<div class="wk-daily"><p class="asc-small asc-muted">Durée par jour <span>(min)</span></p><div class="wk-days" role="list" aria-label="Minutes par jour">${per
      .map((d, i) => {
        const date = F().addDays(r.from, i);
        const label = `${date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric" })} : ${d.sessions ? `${d.sessions} séance${d.sessions > 1 ? "s" : ""}, ${F().duration(d.minutes)}` : "repos"}`;
        return `<div class="wk-day${i === today ? " is-today" : ""}${i > today && today >= 0 ? " is-future" : ""}" role="listitem" aria-label="${esc(label)}" title="${esc(label)}"><span class="wk-minutes" aria-hidden="true">${d.minutes ? esc(F().number(d.minutes, 1)) : ""}</span><span class="wk-bar"><span style="--h:${Math.round((d.minutes / max) * 100)}%"${d.sessions ? ' data-on="true"' : ""}></span></span><span class="wk-day-l">${DAYS[i]}</span></div>`;
      })
      .join("")}</div></div>`;
  }

  function heroHtml(r) {
    const settings = D().cadenceSettings();
    const h = headline(r, settings);
    const w = r.week;
    const max = firstWeekOffset();
    const range = offset === 0 ? "Cette semaine" : offset === 1 ? "La semaine dernière" : `Semaine du ${r.from.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}`;
    // The week of the recap carries its programme: sports × days, the usual week as dashed frames while the week is running.
    const V = window.TitanProgramView;
    const active = P().activeLogs(logs());
    const grid = V && window.TitanProgram && active.length
      ? V.week(active, { now: new Date(), start: r.from, plan: offset === 0 && D().weekPlanSports ? D().weekPlanSports() : null }) : null;
    return `<section class="wk-hero" aria-labelledby="wk-title">
      <div class="wk-hero-copy">
      <div class="wk-nav"><button type="button" class="asc-btn asc-btn-ghost asc-btn-icon" id="wk-previous" data-week="${offset + 1}" aria-label="Semaine précédente" ${offset >= Math.max(max, 1) ? "disabled" : ""}>${icon("chevronLeft")}</button>
        <div><p class="asc-eyebrow cy">${esc(range)}</p><p class="asc-small asc-muted">${esc(r.from.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }))} – ${esc(r.to.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }))}</p></div>
        <button type="button" class="asc-btn asc-btn-ghost asc-btn-icon" id="wk-next" data-week="${offset - 1}" aria-label="Semaine suivante" ${offset === 0 ? "disabled" : ""}>${icon("chevron")}</button></div>
      <h2 id="wk-title" class="wk-title" tabindex="-1">${esc(h.title || h.text)}</h2>
      ${h.title ? `<p class="asc-lead">${esc(h.text)}</p>` : ""}
      ${h.measured ? `<p class="asc-small asc-muted" data-week-comparison>${esc(h.measured)}</p>` : ""}
      ${h.world ? `<p class="asc-small" data-week-story>Chapitre ${h.story.chapter} validé · ${esc(h.world.name)}.</p>` : ""}
      ${h.next.href === "/journal" && w.sessions ? "" : `<a class="asc-btn asc-btn-ghost asc-btn-sm" href="${esc(h.next.href)}">${esc(h.next.label)}</a>`}
      <dl class="wk-stats">
        <div><dt>Jours actifs</dt><dd class="asc-num">${w.activeDays}${h.paused ? "" : `<small>/${settings.target}</small>`}</dd></div>
        <div><dt>Temps</dt><dd class="asc-num">${w.minutes ? esc(F().duration(w.minutes)) : `—<small class="wk-why" data-stat-missing>${w.sessions ? "durée non renseignée" : "aucune séance"}</small>`}</dd></div>
        ${w.distance ? `<div><dt>Distance</dt><dd class="asc-num">${esc(F().distance(w.distance))}</dd></div>` : `<div><dt>Séances</dt><dd class="asc-num">${w.sessions}</dd></div>`}
      </dl>
      <p class="asc-small asc-faint" data-stat-source>Du ${esc(r.from.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }))} au ${esc(r.to.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }))} · source : ${String(window.state?.user?.id || "").startsWith("guest_") ? "les séances de cet appareil" : "tes séances confirmées"}, archives exclues · jours actifs sur ta cadence de ${settings.target} par semaine.</p>
      ${sourcesLink(r.from, r.to, w.sessions, "de cette semaine")}
      </div>
      <div class="wk-hero-figure">
      ${dayStrip(r)}
      ${grid ? V.html(grid, { label: offset === 0 ? "Programme de la semaine" : `Programme de la semaine du ${r.from.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` }) : ""}
      ${w.estimatedMinutes ? `<p class="asc-small asc-faint">Dont ${esc(F().duration(w.estimatedMinutes))} estimées pour des séances sans durée.</p>` : ""}
      ${w.sessions && window.TitanCard ? `<button type="button" class="asc-btn asc-btn-ghost asc-btn-sm wk-card" data-week-card>${icon("share")} Image de ma semaine</button>` : ""}
      </div>
    </section>`;
  }

  // The rolling window is independent of the selected calendar week.
  function fieldFigures() {
    const since = Date.now() - 30 * 86400000;
    const recent = P().activeLogs(logs()).filter((l) => new Date(l.date).getTime() >= since);
    if (!recent.length) return "";
    const minutes = recent.reduce((sum, l) => sum + (P().minutesOf(l).minutes || 0), 0);
    const days = new Set(recent.map((l) => F().dateKey(l.date))).size;
    return `<section class="wk-rolling" aria-labelledby="wk-rolling-title">
      <h2 id="wk-rolling-title">30 derniers jours</h2>
      <dl id="wk-field" class="wk-stats" aria-labelledby="wk-rolling-title">
        <div><dt>Séances</dt><dd>${recent.length}</dd></div>
        <div><dt>Temps</dt><dd>${esc(F().hours ? F().hours(minutes) : F().duration(minutes))}</dd></div>
        <div><dt>Jours actifs</dt><dd>${days}</dd></div>
      </dl>
    </section>`;
  }

  /* The practice over a period, as a programme: sports × weeks. Twelve weeks on a phone, twenty-six where the screen has the width. */
  function programHtml() {
    const V = window.TitanProgramView;
    const active = P().activeLogs(logs());
    if (!V || !window.TitanProgram || !active.length) return "";
    const wide = V.span(active, { weeks: 26, maxRows: 6 });
    const narrow = V.span(active, { weeks: 12, maxRows: 5 });
    return `<section class="asc-section wk-program" aria-labelledby="wk-program-title">
      <div class="asc-section-head"><h2 id="wk-program-title">Mon programme</h2><span class="asc-small asc-muted"><span class="wk-program-wide">26 semaines</span><span class="wk-program-narrow">12 semaines</span></span></div>
      <div class="wk-program-wide">${V.html(wide, { label: "Mon programme des 26 dernières semaines" })}${V.legend(wide)}</div>
      <div class="wk-program-narrow">${V.html(narrow, { label: "Mon programme des 12 dernières semaines" })}${V.legend(narrow)}</div>
    </section>`;
  }

  function weekCard() {
    const r = recapFor(offset);
    const settings = D().cadenceSettings();
    const h = headline(r, settings);
    const w = r.week;
    window.TitanCard.open({
      kind: "week",
      eyebrow: `Semaine du ${r.from.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`,
      title: h.title,
      detail: h.text,
      stats: [["Jours actifs", h.paused ? String(w.activeDays) : `${w.activeDays}/${settings.target}`], ["Temps", w.minutes ? F().duration(w.minutes) : "—"], w.distance ? ["Distance", F().distance(w.distance)] : ["Séances", String(w.sessions)]],
      days: perDay(r).map((d) => d.minutes),
      name: window.TitanCard.userName(),
      filename: "titan-semaine",
    });
  }

  const periodReport = (period) => window.TitanMonthReport.build(logs(), { period, offset: period === "year" ? yearOffset : period === "week" ? offset : monthOffset, minutesOf: (l) => P().minutesOf(l), label: (s) => SP().label(s),
    recordsOf: (from, to) => P().newRecords(logs(), from, to).filter((r) => r.kind !== "duration"),
    adventureOf: (from, to) => window.TitanTitles ? window.TitanTitles.earned({ rewards: (window.TitanAdventure?.snapshot?.rewards || []).filter((r) => { const t = new Date(r.earned_at).getTime(); return t >= from && t < to; }), catalog: window.TitanCodex }) : [] });

  const monthReport = () => periodReport("month");

  /* V11-14 / V11-29: the free monthly and annual reports. Time is the common measure; each sport keeps its own volume. */
  function periodHtml(period = "month") {
    const Y = period === "year", off = Y ? yearOffset : monthOffset, id = Y ? "wk-year-title" : "wk-month-title", attr = Y ? "data-year" : "data-month";
    if (!window.TitanMonthReport || !P().activeLogs(logs()).length) return "";
    const m = periodReport(period);
    const d = window.TitanMonthReport.describe(m, { duration: (x) => F().duration(x) });
    const rows = m.sports.slice(0, 5).map((s) => `<div class="asc-row"><span class="asc-row-icon" data-family="${esc(SP().familyOf(s.sport))}">${icon(SP().iconOf(s.sport))}</span><span class="asc-row-main"><span class="asc-row-title">${esc(s.label)}</span><span class="asc-row-sub">${s.sessions} séance${s.sessions > 1 ? "s" : ""} · ${esc(F().duration(s.minutes))}${s.distanceKm ? ` · ${esc(F().distance(s.distanceKm))}` : ""}</span></span></div>`).join("");
    const highlights = monthHighlights(m);
    return `<section class="asc-section ${Y ? "wk-year" : "wk-month"}" aria-labelledby="${id}"><div class="asc-section-head"><h2 id="${id}" tabindex="-1">Bilan ${/^[ao]/i.test(m.label) ? "d’" : "de "}${esc(m.label)}</h2>
        <span class="asc-row-flex"><button type="button" class="asc-btn asc-btn-ghost asc-btn-sm" ${attr}="${off + 1}" aria-label="${Y ? "Année précédente" : "Mois précédent"}">${icon("chevron")}</button><button type="button" class="asc-btn asc-btn-ghost asc-btn-sm" ${attr}="${off - 1}" aria-label="${Y ? "Année suivante" : "Mois suivant"}" ${off === 0 ? "disabled" : ""}>${icon("chevron")}</button></span></div>
      <p class="asc-lead">${esc(d.title)} ${esc(d.text)}</p>
      ${m.sessions ? `<dl class="wk-stats"><div><dt>Séances</dt><dd class="asc-num">${m.sessions}</dd></div><div><dt>Jours actifs</dt><dd class="asc-num">${m.activeDays}</dd></div><div><dt>Temps</dt><dd class="asc-num">${m.minutes ? esc(F().duration(m.minutes)) : `—<small class="wk-why" data-stat-missing>durée non renseignée</small>`}</dd></div></dl>
        <details class="wk-breakdown" data-report="${period}"><summary id="wk-${period}-summary">Sports${highlights ? " et temps forts" : ""} ${Y ? "de l’année" : "du mois"}</summary>
          <div class="asc-list">${rows}</div>${highlights}
        </details>${sourcesLink(m.from, new Date(m.to.getTime() - 1), m.sessions, Y ? "de cette année" : "de ce mois")}` : ""}
      ${!m.sessions ? highlights : ""}
      ${d.notes.map((n) => `<p class="asc-small asc-faint">${esc(n)}</p>`).join("")}
      ${m.sessions && window.TitanCard ? `<button type="button" class="asc-btn asc-btn-ghost asc-btn-sm" ${Y ? "data-year-card" : "data-month-card"}>${icon("share")} Image de ${Y ? "mon année" : "mon mois"}</button>` : ""}
    </section>`;
  }

  /* COM-B8: the week by discipline and against the same days of the week before, same engine as the monthly report. Follows the week chosen above. */
  function weekHtml() {
    if (!window.TitanMonthReport || !P().activeLogs(logs()).length) return "";
    const m = periodReport("week");
    if (!m.sessions) return "";
    const d = window.TitanMonthReport.describe(m, { duration: (x) => F().duration(x) });
    const rows = m.sports.slice(0, 5).map((s) => `<div class="asc-row"><span class="asc-row-icon" data-family="${esc(SP().familyOf(s.sport))}">${icon(SP().iconOf(s.sport))}</span><span class="asc-row-main"><span class="asc-row-title">${esc(s.label)}</span><span class="asc-row-sub">${s.sessions} séance${s.sessions > 1 ? "s" : ""} · ${esc(F().duration(s.minutes))}${s.distanceKm ? ` · ${esc(F().distance(s.distanceKm))}` : ""}</span></span></div>`).join("");
    // The optional weekly quest only exists for the week in progress (the server computes it for now); older weeks say nothing about it.
    const pq = offset === 0 ? window.TitanPeriodicQuests?.get?.()?.week : null;
    const qd = pq && window.TitanPeriodicQuestText?.describe(pq, { sportLabel: (x) => SP().label(x) });
    const quest = qd ? `<p class="asc-small" data-week-quest>Quête de la semaine, facultative · ${esc(qd.title)} : <strong>${qd.value}/${qd.target}</strong> ${esc(qd.target > 1 ? qd.unit[1] : qd.unit[0])}${qd.state === "claimed" ? " · souvenir récupéré" : qd.state === "ready" ? " · terminée" : ""}</p>` : "";
    return `<section class="asc-section wk-weekly" data-week-detail aria-labelledby="wk-detail-title"><div class="asc-section-head"><h2 id="wk-detail-title">Par discipline</h2></div>
      <p class="asc-lead">${esc(d.text)}</p><div class="asc-list">${rows}</div>${quest}
      ${d.notes.map((n) => `<p class="asc-small asc-faint">${esc(n)}</p>`).join("")}</section>`;
  }

  function monthHighlights(m) {
    const items = [
      ...m.records.map((rec) => `<div class="asc-row"><span class="asc-row-icon am">${icon("star")}</span><span class="asc-row-main"><span class="asc-row-title">${esc(SP().label(rec.sport))} · ${esc(rec.label)}</span><span class="asc-row-sub">${esc(fmtRecord(rec))}${rec.previous ? ` · avant ${esc(fmtRecord(rec, rec.previous.value))}` : " · premier repère"}</span></span></div>`),
      ...m.adventure.map((t) => `<div class="asc-row"><span class="asc-row-icon">${icon("flag")}</span><span class="asc-row-main"><span class="asc-row-title">${esc(t.label)}</span><span class="asc-row-sub">Aventure · ${esc(t.detail)}</span></span></div>`),
    ];
    return items.length ? `<h3 class="asc-eyebrow">Temps forts</h3><div class="asc-list">${items.join("")}</div>` : "";
  }

  function periodCard(period = "month") {
    const m = periodReport(period);
    const d = window.TitanMonthReport.describe(m, { duration: (x) => F().duration(x) });
    window.TitanCard.open({
      kind: "week",
      eyebrow: `Bilan de ${m.label}`,
      title: d.title,
      detail: [d.text, ...d.notes.filter((n) => /estimées|record/.test(n))].join(" "),
      stats: [["Jours actifs", String(m.activeDays)], ["Temps", m.minutes ? F().duration(m.minutes) : "—"], m.distanceKm ? ["Distance", F().distance(m.distanceKm)] : ["Séances", String(m.sessions)]],
      name: window.TitanCard.userName(),
      filename: period === "year" ? "titan-annee" : "titan-mois",
    });
  }

  const monthCard = () => periodCard("month");

  function highlightsHtml(r) {
    const items = [];
    if (r.topSport && r.week.sessions) items.push(`<div class="asc-row"><span class="asc-row-icon" data-family="${esc(SP().familyOf(r.topSport.sport))}">${icon(SP().iconOf(r.topSport.sport))}</span><span class="asc-row-main"><span class="asc-row-title">${esc(r.topSport.label)}</span><span class="asc-row-sub">Ton sport de la semaine · ${r.topSport.sessions} séance${r.topSport.sessions > 1 ? "s" : ""}${r.topSport.minutes ? `, ${esc(F().duration(r.topSport.minutes))}` : ""}</span></span></div>`);
    for (const rec of r.records.filter((x) => x.kind !== "duration").slice(0, 4))
      items.push(`<a class="asc-row" href="/journal?session=${encodeURIComponent(window.TitanSessions?.idOf(rec.log) || rec.log.id)}"><span class="asc-row-icon am">${icon("star")}</span><span class="asc-row-main"><span class="asc-row-title">${esc(SP().label(rec.sport))} · ${esc(rec.label)}</span><span class="asc-row-sub">${esc(fmtRecord(rec))}${rec.previous ? ` · avant ${esc(fmtRecord(rec, rec.previous.value))}` : " · premier repère"}</span></span>${icon("chevron")}</a>`);
    for (const g of r.goals.slice(0, 3))
      items.push(`<a class="asc-row" href="/objectifs"><span class="asc-row-icon">${icon(g.completedThisWeek ? "check" : "flag")}</span><span class="asc-row-main"><span class="asc-row-title">${esc(g.goal.title)}</span><span class="asc-row-sub">${g.completedThisWeek ? "Objectif atteint cette semaine" : `${Math.round(g.ratio * 100)} % · +${esc(F().number(g.value - g.before, 1))} cette semaine`}</span></span>${icon("chevron")}</a>`);
    if (!items.length) return "";
    return `<section class="asc-section"><div class="asc-section-head"><h2>Ce qui a compté</h2></div><div class="asc-list">${items.join("")}</div></section>`;
  }

  const fmtRecord = (r, value = r.value) => F().recordValue(r.unit, value);

  /* ---------- Questions ---------- */
  function card(q, answer, body, basis) {
    return `<article class="wk-q"><h3>${esc(q)}</h3><p class="wk-answer">${answer}</p>${body}${basis ? `<p class="asc-small asc-faint wk-basis">${esc(basis)}</p>` : ""}</article>`;
  }

  function bars(values, { labels = [], highlightLast = true, format = (v) => v } = {}) {
    const max = Math.max(1, ...values);
    return `<div class="wk-chart" role="img" aria-label="${esc(values.map((v, i) => `${labels[i] || ""} ${format(v)}`).join(", "))}">${values
      .map((v, i) => `<span class="wk-col${highlightLast && i === values.length - 1 ? " is-last" : ""}"><span class="wk-col-bar" style="--h:${Math.round((v / max) * 100)}%"></span>${labels[i] ? `<span class="wk-col-l">${esc(labels[i])}</span>` : ""}</span>`)
      .join("")}</div>`;
  }

  function qVolume() {
    const series = Q().weeklySeries(logs(), { weeks: 12 });
    if (!series.some((w) => w.sessions)) return "";
    const t = Q().volumeTrend(series);
    const answer = !t
      ? "Encore quelques semaines et la tendance sera fiable : il en faut huit complètes."
      : t.direction === "up"
        ? `<strong>Oui.</strong> ${esc(F().duration(t.recent))} par semaine sur le dernier mois, contre ${esc(F().duration(t.before))} le mois d’avant.`
        : t.direction === "down"
          ? `<strong>Un peu moins.</strong> ${esc(F().duration(t.recent))} par semaine sur le dernier mois, contre ${esc(F().duration(t.before))} avant. Une baisse peut être voulue : récupération, saison, vie.`
          : t.direction === "new"
            ? "Tu as repris récemment : la comparaison démarre."
            : `<strong>Au même niveau.</strong> Autour de ${esc(F().duration(t.recent))} par semaine depuis deux mois.`;
    return card(
      "Est-ce que je m’entraîne plus qu’avant ?",
      answer,
      bars(
        series.map((w) => w.minutes),
        { labels: series.map((w, i) => (i % 3 === 0 || w.current ? w.start.toLocaleDateString("fr-FR", { day: "numeric", month: "numeric" }) : "")), format: (v) => F().duration(v) },
      ),
      "Minutes par semaine sur 12 semaines ; la dernière colonne est la semaine en cours.",
    );
  }

  function qShare() {
    const f = Q().familyShare(logs(), { days: 84 });
    if (!f.sessions) return "";
    const fam = f.families[0];
    const answer = `<strong>${esc(SP().FAMILY_LABEL[fam.id] || fam.id)}</strong> occupe ${Math.round(fam.share * 100)} % de ton temps sur 12 semaines${f.families.length > 1 ? `, puis ${esc((SP().FAMILY_LABEL[f.families[1].id] || f.families[1].id).toLowerCase())} (${Math.round(f.families[1].share * 100)} %)` : ""}.`;
    const stack = `<div class="wk-stack" role="img" aria-label="${esc(f.families.map((x) => `${SP().FAMILY_LABEL[x.id] || x.id} ${Math.round(x.share * 100)} %`).join(", "))}">${f.families.map((x) => `<span data-family="${esc(x.id)}" style="--w:${(x.share * 100).toFixed(1)}%"></span>`).join("")}</div>
      <ul class="wk-legend">${f.families.map((x) => `<li data-family="${esc(x.id)}"><i></i>${esc(SP().FAMILY_LABEL[x.id] || x.id)} <span class="asc-faint">${esc(F().duration(x.minutes))}</span></li>`).join("")}</ul>
      <ol class="wk-top">${f.sports.map((s) => `<li><span>${esc(s.label)}</span><span class="asc-muted asc-num">${s.sessions} · ${esc(F().duration(s.minutes))}</span></li>`).join("")}</ol>`;
    return card("Où va mon temps ?", answer, stack, "Temps déclaré ou estimé par famille de sports, 12 dernières semaines.");
  }

  /** A stable name for a <details>: its own data-* marker within the closest week or review section, else its summary text. */
  function openKeyOf(d) {
    const host = d.closest("[data-week-plan], [data-week-review], [data-review], section");
    const scope = host ? [...host.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `${a.name}=${a.value}`).join(",") : "";
    const own = [...d.attributes].filter((a) => a.name.startsWith("data-")).map((a) => a.name).join(",");
    return `${scope}|${own}|${d.querySelector("summary")?.textContent?.trim() || ""}`;
  }

  function qPace() {
    const p = Q().paceTrend(logs());
    if (!p || !p.points.length) return "";
    const label = SP().label(p.sport);
    // E4.1 (E1-R-03): a speed sport (cycling) speaks in km/h, never in min/km.
    const speed = p.mode === "speed";
    const fmtPace = speed ? (s) => `${(3600 / s).toFixed(1).replace(".", ",")}` : (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
    const unit = speed ? "km/h" : "/km", what = speed ? "vitesse médiane" : "allure médiane";
    const Cap = what[0].toUpperCase() + what.slice(1);
    // E4.1 (V171-04): the medians cover only outings comparable with the latest one (versioned rule), and the source says so.
    const scope = p.basis ? `sorties comparables à la dernière (≈ ${String(Math.round(p.basis.km * 10) / 10).replace(".", ",")} km, règle ${p.basis.version})` : "séances de 3 km et plus";
    if (!p.enough) return card(`Est-ce que j’avance en ${label.toLowerCase()} ?`, "Il faut au moins deux mois avec deux sorties de 3 km ou plus pour répondre sans se tromper.", "", `${Cap} mensuelle des ${scope}.`);
    const d = p.delta;
    const answer = Math.abs(d) < 3 ? `<strong>Stable</strong> : ${what} autour de ${fmtPace(p.last.pace)} ${unit}.` : d < 0 ? `<strong>Oui.</strong> Ta ${what} passe de ${fmtPace(p.first.pace)} à ${fmtPace(p.last.pace)} ${unit} (${p.first.label} → ${p.last.label}).` : `<strong>${speed ? "Vitesse plus basse" : "Allure plus lente"}</strong> : ${fmtPace(p.first.pace)} → ${fmtPace(p.last.pace)} ${unit}. Sorties plus longues, plus de dénivelé ou plus faciles ? Le contexte compte.`;
    const max = Math.max(...p.points.map((x) => x.pace));
    const min = Math.min(...p.points.map((x) => x.pace));
    // Faster = taller bar.
    const values = p.points.map((x) => (max === min ? 1 : 0.25 + (0.75 * (max - x.pace)) / (max - min)));
    return card(`Est-ce que j’avance en ${label.toLowerCase()} ?`, answer, bars(values, { labels: p.points.map((x) => x.label), format: (v) => "" }) + `<p class="asc-small asc-muted wk-values">${p.points.map((x) => `${esc(x.label)} ${fmtPace(x.pace)}${speed ? " km/h" : ""}`).join(" · ")}</p>`, `${Cap} par mois, ${scope}. Une barre plus haute est plus rapide.`);
  }

  function qStrength() {
    const s = Q().strengthTrend(logs());
    if (!s || !s.points.length) return "";
    const answer = !s.enough ? `Ton exercice le plus pratiqué est <strong>${esc(s.name)}</strong>. Encore un mois de données pour voir l’évolution.` : s.delta > 0 ? `<strong>Oui.</strong> ${esc(s.name)} : charge maximale de ${esc(F().number(s.points[0].weight))} à ${esc(F().number(s.points[s.points.length - 1].weight))} kg.` : s.delta === 0 ? `<strong>Stable</strong> sur ${esc(s.name)} : ${esc(F().number(s.points[0].weight))} kg. Répétitions et volume peuvent progresser sans changer la charge.` : `${esc(s.name)} : charge maximale en baisse (${esc(F().number(s.points[0].weight))} → ${esc(F().number(s.points[s.points.length - 1].weight))} kg). Cycle plus léger ou reprise ?`;
    return card("Est-ce que je deviens plus fort ?", answer, s.points.length ? bars(s.points.map((x) => x.weight), { labels: s.points.map((x) => x.label), format: (v) => `${v} kg` }) : "", `Charge la plus lourde déclarée par mois sur ${s.name}${s.variant ? ` (${s.variant})` : ""}. Ce n’est pas un 1RM estimé.`);
  }

  function qClimb() {
    const c = Q().climbingTrend(logs());
    if (!c || !c.points.length) return "";
    const last = c.points[c.points.length - 1];
    const answer = !c.enough ? `Meilleure réussite récente : <strong>${esc(last.grade)}</strong> (${esc(c.system)}).` : c.up ? `<strong>Oui.</strong> De ${esc(c.points[0].grade)} à ${esc(last.grade)} en ${esc(c.system)}.` : `Meilleure réussite stable autour de <strong>${esc(last.grade)}</strong> (${esc(c.system)}).`;
    return card("Est-ce que je grimpe plus dur ?", answer, `<ol class="wk-grades">${c.points.map((p) => `<li><span class="asc-faint">${esc(p.label)}</span><strong>${esc(p.grade)}</strong></li>`).join("")}</ol>`, "Meilleure cotation réussie par mois, comparée dans un seul système.");
  }

  /* Lot D (js/core/progression.js): every discipline, not only the main one, on the figure it progresses on; then the last four
     weeks against the four before, per discipline, in declared minutes (the unit all sports share). Estimates stay apart. */
  const PR = () => window.TitanProgression;
  function qDisciplines() {
    const rows = PR()?.disciplines?.(logs(), { weeks: 12 }) || [];
    const judged = rows.filter((r) => r.trend);
    if (!judged.length) return "";
    const enough = judged.filter((r) => r.trend.enough);
    const better = enough.filter((r) => r.trend.direction === "better");
    const answer = !enough.length
      ? "Encore quelques séances mesurées : il en faut deux dans chaque moitié des 12 semaines pour une discipline."
      : better.length
        ? `<strong>${esc(better.map((r) => r.label).join(", "))}</strong> ${better.length > 1 ? "progressent" : "progresse"} sur 12 semaines.`
        : "<strong>Stable</strong> : aucune discipline ne change au-delà de son seuil sur 12 semaines.";
    const val = (t, which) => PR().formatValue({ unit: t.unit, current: t[which], currentDisplay: t[`${which}Display`] });
    const list = `<ol class="wk-top">${judged.slice(0, 8).map((r) => `<li><span>${esc(r.label)} <small class="asc-faint">${esc(r.trend.label)}</small></span><span class="asc-muted asc-num">${r.trend.enough
      ? `${esc(val(r.trend, "before"))} → ${esc(val(r.trend, "after"))} · ${esc(PR().DIRECTION_TEXT[r.trend.direction] || "")}`
      : `${r.trend.sessions} séance${r.trend.sessions > 1 ? "s" : ""} mesurée${r.trend.sessions > 1 ? "s" : ""}`}</span></li>`).join("")}</ol>`;
    return card("Quelles disciplines progressent ?", answer, list, "Médiane des 6 premières semaines contre les 6 dernières (meilleure cotation pour l’escalade, meilleure série de l’exercice le plus pratiqué pour la force). Stable : écart sous 2 % pour une allure, 2,5 % pour une charge.");
  }
  function qPeriods() {
    const p = PR()?.periods?.(logs(), { days: 28 });
    if (!p || !p.current.sessions) return "";
    const d = p.delta;
    const answer = !d
      ? `${p.current.sessions} séance${p.current.sessions > 1 ? "s" : ""} en 4 semaines. Ton journal est plus récent que la période d’avant : pas de comparaison.`
      : `<strong>${d.activeDays > 0 ? "Plus régulier" : d.activeDays < 0 ? "Moins de jours actifs" : "Même régularité"}</strong> : ${p.current.activeDays} jour${p.current.activeDays > 1 ? "s" : ""} actif${p.current.activeDays > 1 ? "s" : ""} contre ${p.previous.activeDays}, ${esc(F().duration(p.current.minutes))} déclarées contre ${esc(F().duration(p.previous.minutes))}.`;
    const fmt = (x) => (x ? `${x.sessions} · ${x.minutes ? esc(F().duration(x.minutes)) : "durée non saisie"}${x.distanceKm ? ` · ${esc(F().distance(x.distanceKm))}` : ""}` : "—");
    const list = `<ol class="wk-top">${p.sports.slice(0, 8).map((x) => `<li><span>${esc(x.label)}</span><span class="asc-muted asc-num">${fmt(x.current)} <small class="asc-faint">avant ${fmt(x.previous)}</small></span></li>`).join("")}</ol>`;
    const basis = `28 derniers jours contre les 28 précédents, durées déclarées.${p.current.unmeasuredSessions ? ` ${p.current.unmeasuredSessions} séance${p.current.unmeasuredSessions > 1 ? "s" : ""} sans durée saisie (estimation TITAN : ${F().duration(p.current.estimatedMinutes)}, comptée à part).` : ""}`;
    return card("Ces 4 semaines par rapport aux 4 précédentes ?", answer, list, basis);
  }

  function qLoad() {
    const l = Q().load(logs());
    if (!l) return "";
    if (!l.enough)
      return card("Ma semaine est-elle plus chargée que d’habitude ?", "Renseigne ton ressenti (RPE) sur la plupart de tes séances : TITAN pourra comparer ta charge avec tes semaines habituelles.", "", "Charge = durée × ressenti. Il faut un ressenti sur au moins 60 % des séances.");
    const pct = Math.round(l.ratio * 100);
    const answer = l.level === "high" ? `<strong>Oui, nettement</strong> : ${pct} % de ta charge habituelle. Si la fatigue s’accumule, une journée plus calme aide à absorber le travail.` : l.level === "low" ? `<strong>Plus légère</strong> : ${pct} % de ta charge habituelle.` : `<strong>Dans ta zone habituelle</strong> : ${pct} % de ta moyenne des 4 semaines précédentes.`;
    return card("Ma semaine est-elle plus chargée que d’habitude ?", answer, `<div class="wk-gauge" role="img" aria-label="${pct} % de la charge habituelle"><span style="--p:${Math.min(100, Math.round((l.ratio / 2) * 100))}%"></span><i style="--p:50%"></i></div>`, "Durée × ressenti de la semaine en cours, comparée à la moyenne des 4 semaines précédentes. Repère d’entraînement, pas un avis médical.");
  }

  function qCadence() {
    const s = D().cadenceSettings();
    const c = P().cadence(logs(), { target: s.target, pauses: s.pauses });
    if (!c.lifetimeHeld && !c.currentDays) return "";
    const notches = c.weeks.map((w) => `<span class="asc-notch" data-state="${w.state}" style="--fill:${w.fill}%"></span>`).join("");
    return card("Combien de semaines ai-je tenues ?", `<strong>${c.held} sur ${c.window}</strong> ces 8 dernières semaines, ${c.lifetimeHeld} depuis le début.`, `<div class="asc-notches" aria-hidden="true">${notches}</div>`, `Une semaine est tenue avec ${s.target} jour${s.target > 1 ? "s" : ""} actif${s.target > 1 ? "s" : ""}. Les semaines en pause ne comptent pas.`);
  }

  /* V1.7.2 — the week chosen above as planned on its Monday, the changes and the result (js/app/week-plan-view.js). Decisions stay
     possible on the weeks kept (26), so a question left open can still be answered on the bilan. */
  const planView = () => (D().weekPlan ? D().weekPlan(recapFor(offset).from) : null);
  function planHtml() {
    const v = planView();
    if (!v || !window.TitanWeekPlanView || v.week < window.TitanWeekPlan.addDays(window.TitanWeekPlan.weekOf(F().dateKey(new Date())), -7 * (window.TitanWeekPlan.MAX_WEEKS - 1))) return "";
    return window.TitanWeekPlanView.html(v, { title: offset === 0 ? "Prévu et réalisé" : "Prévu et réalisé cette semaine-là" });
  }

  /* V1.7.3 — the bilan of the week chosen above: one observation and its source sessions, then a choice for the week after it
     (js/app/week-review-view.js). Older weeks are read only. */
  const reviewView = () => (D().weekReview ? D().weekReview(recapFor(offset).from) : null);
  function reviewHtml() {
    const r = reviewView();
    if (!r || !window.TitanWeekReviewView) return "";
    if (!r.actions.open && !r.actions.decided && !r.followUp) return "";
    return window.TitanWeekReviewView.html(r, { title: offset === 0 ? "Bilan de la semaine et ajustement" : "Bilan et ajustement" });
  }

  /* V1.7.4 — the training block of the week chosen above: its week of the block, the source and the effect of the changes that reach
     it, and its milestones (js/app/training-block-view.js). */
  function blockHtml() {
    if (!window.TitanTrainingBlockView) return "";
    // V1.7.6: the scenario applied on that week, read again at the bilan (js/app/block-scenario-view.js).
    return `${window.TitanTrainingBlockView.contextHtml(recapFor(offset).from)}${window.TitanBlockScenarioView ? window.TitanBlockScenarioView.contextHtml(recapFor(offset).from) : ""}`;
  }

  // These comparisons read the full journal. Only compute them for an open panel.
  function showTrends(panel) {
    if (!panel?.open || !panel.isConnected) return;
    const body = panel.querySelector(".wk-questions");
    if (!body.hasChildNodes()) body.innerHTML = [qVolume(), qShare(), qPeriods(), qPace(), qStrength(), qClimb(), qDisciplines(), qLoad(), qCadence()].filter(Boolean).join("");
  }

  function render() {
    if (!root) return;
    const active = document.activeElement;
    // E4.1: the month and year titles too — the goals read and journal refreshes re-render the page just after a change of period.
    const focusId = root.contains(active) && ["wk-title", "wk-previous", "wk-next", "wk-month-title", "wk-year-title", "da-title", "wk-to-month", "wk-to-year", "wk-to-analysis", "wk-trend-title", "wk-month-summary", "wk-year-summary"].includes(active.id) ? active.id : null;
    // V2.0 (A2): a re-render that lands just after a change of the V1.7.5 analysis controls (a refresh of the journal, a plan read)
    // used to drop the focus the control had just been given; the same control gets it back, whatever render redrew it.
    const analysisKey = root.contains(active) && active?.matches?.("[data-analysis] select, [data-analysis-discipline]")
      ? ["data-analysis-sport", "data-analysis-group", "data-analysis-weeks", "data-analysis-reference"].find((a) => active.hasAttribute(a))
        || (active.dataset.analysisDiscipline ? `data-analysis-discipline="${active.dataset.analysisDiscipline}"` : null)
      : null;
    // E4.1 (V173-05): the lists the athlete opened (sources of a review, extras of a week) stay open when the page redraws on the
    // arrival of the goals, the quests or a refreshed journal.
    const previousAnalysis = root.querySelector("[data-week-analysis]");
    const openKeys = new Set([...root.querySelectorAll("details[open]")].map(openKeyOf).filter(Boolean));
    const r = recapFor(offset);
    const any = P().activeLogs(logs()).length > 0;
    const analysis = any && window.TitanSports && window.TitanProgression &&
      window.TitanDisciplineAnalysis && window.TitanDisciplineAnalysisView?.html;
    // Render an expanded report before restoring its nested details and active control.
    const analysisBody = analysis && previousAnalysis?.open ? analysis() : "";
    const periods = any && window.TitanMonthReport;
    // The week and its programme, then the practice over the period, then the answers side by side, then the month and the year.
    root.innerHTML = `${coverageNote()}${analysis || periods ? `<nav class="wk-jump" aria-label="Analyses et bilans">
        ${analysis ? '<a id="wk-to-analysis" href="#da-title">Par discipline</a>' : ""}
        ${periods ? '<a id="wk-to-month" href="#wk-month-title">Bilan du mois</a><a id="wk-to-year" href="#wk-year-title">Bilan annuel</a>' : ""}
      </nav>` : ""}
      ${heroHtml(r)}
      ${fieldFigures()}
      ${planHtml(r)}
      ${reviewHtml()}
      ${blockHtml()}
      ${programHtml()}
      <div class="wk-cols">${weekHtml()}${highlightsHtml(r)}</div>
      ${any ? `<details class="wk-trends" data-week-trends><summary id="wk-trend-title">Tendances et comparaisons</summary><div class="wk-questions"></div></details>` : `<div class="asc-empty sig-empty"><h2>Tes statistiques répondront à de vraies questions</h2><p>Est-ce que je progresse ? Où va mon temps ? Ma semaine est-elle chargée ? Les réponses arrivent avec tes séances.</p><a class="asc-btn asc-btn-primary" href="/training">${icon("plus")} Enregistrer une séance</a></div>`}
      ${analysis ? `<details class="wk-analysis" data-week-analysis id="analyse-discipline"><summary id="da-title">Analyse par discipline</summary>${analysisBody}</details>` : ""}
      <div class="wk-cols wk-periods">${periodHtml("month")}${periodHtml("year")}</div>
      ${window.TitanStepsCard?.monthHtml?.() || ""}`;
    root.setAttribute("aria-busy", "false");
    if (openKeys.size) root.querySelectorAll("details").forEach((d) => { if (openKeys.has(openKeyOf(d))) d.open = true; });
    const report = root.querySelector("[data-week-analysis]");
    if (report) {
      report.addEventListener("toggle", () => {
        if (report.isConnected && report.open && !report.querySelector("[data-analysis]")) {
          report.insertAdjacentHTML("beforeend", analysis());
        }
      });
      if (!previousAnalysis && ["#da-title", "#analyse-discipline"].includes(location.hash)) revealAnalysis(true);
    }
    const trends = root.querySelector("[data-week-trends]");
    if (trends) {
      showTrends(trends);
      trends.addEventListener("toggle", () => showTrends(trends));
    }
    keepAddress();
    if (analysisKey) root.querySelector(`[${analysisKey}]`)?.focus({ preventScroll: true });
    if (focusId) {
      const target = document.getElementById(focusId);
      (target?.disabled ? root.querySelector("#wk-title") : target)?.focus({ preventScroll: true });
    }
  }

  async function loadGoals() {
    try {
      goalsCache = (await D().goals()) || [];
    } catch {
      goalsCache = [];
    }
    render();
  }

  function revealAnalysis(scroll) {
    const panel = root.querySelector("[data-week-analysis]");
    if (!panel) return;
    panel.open = true;
    if (scroll) panel.scrollIntoView({ block: "start" });
  }

  let booted = false;
  function start() {
    root = document.getElementById("semaine");
    if (!root || !window.state?.user || !window.TitanQuestions) return;
    if (!booted) {
      booted = true;
      SP().ensure();
      window.TitanPeriodicQuests?.refresh();
      window.TitanWeekPlanView?.bind(root, planView);
      window.TitanWeekReviewView?.bind(root, reviewView, () => render());
      // V1.7.5 — Analyse avancée par discipline (js/app/discipline-analysis-view.js).
      window.TitanDisciplineAnalysisView?.bind(root, () => render());
      window.addEventListener("hashchange", () => {
        if (["#da-title", "#analyse-discipline"].includes(location.hash)) revealAnalysis(true);
      });
      root.addEventListener("click", (e) => {
        if (e.target.closest("#wk-to-analysis") && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) revealAnalysis(false);
        if (e.target.closest("[data-week-card]")) return weekCard();
        if (e.target.closest("[data-month-card]")) return monthCard();
        if (e.target.closest("[data-year-card]")) return periodCard("year");
        const yb = e.target.closest("[data-year]");
        if (yb) {
          if (yb.disabled) return;
          yearOffset = Math.max(0, Math.min(10, Number(yb.dataset.year)));
          render();
          root.querySelector("#wk-year-title")?.focus({ preventScroll: true });
          return;
        }
        const mb = e.target.closest("[data-month]");
        if (mb) {
          if (mb.disabled) return;
          monthOffset = Math.max(0, Math.min(24, Number(mb.dataset.month)));
          render();
          root.querySelector("#wk-month-title")?.focus({ preventScroll: true });
          return;
        }
        const b = e.target.closest("[data-week]");
        if (!b || b.disabled) return;
        offset = Math.max(0, Number(b.dataset.week));
        render();
        root.querySelector(".wk-title")?.focus?.();
      });
      window.TitanAnalytics?.track("weekly_recap_viewed");
      loadGoals();
    }
    render();
  }
  let queued = false;
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      start();
    });
  };
  ["titan:history-updated", "titan:adventure-updated"].forEach((ev) => window.addEventListener(ev, queue));
  window.addEventListener("titan:steps-updated", queue);
  window.addEventListener("titan:periodic-quests-updated", queue);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0));
  else setTimeout(start, 0);
})();
