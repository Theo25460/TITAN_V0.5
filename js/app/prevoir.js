/* TITAN — Planning (/prevoir) : la semaine montrée (celle-ci, ou l'une des 25 d'avant, ?semaine=N) prévue et réalisée, son bilan, son
   ajustement et son bloc, comme dans l'application ; puis la semaine type, les blocs et la cadence. */
(function () {
  "use strict";
  const esc = (s) => window.titanEsc(s);
  const icon = (n, c) => window.titanIcon(n, c);
  const F = () => window.TitanFormat;
  const SP = () => window.TitanSports;
  const D = () => window.TitanData;
  const P = () => window.TitanProgress;
  const DAY = 86400000;
  const NAMES = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

  let root = null, account = null, dayDialog = null, compteVu = null;

  /* ---------- La semaine montrée ---------- */
  const LOIN = () => window.TitanWeekPlan.MAX_WEEKS - 1;
  let recul = Math.max(0, Math.trunc(Number(new URLSearchParams(location.search).get("semaine"))) || 0);
  const lundi = () => F().addDays(F().weekStart(), -7 * recul);
  /** « 9 au 15 novembre », « 30 novembre au 6 décembre ». */
  function nomSemaine() {
    const jour = (d) => (d.getDate() === 1 ? "1er" : String(d.getDate())), mois = (d) => d.toLocaleDateString("fr-FR", { month: "long" });
    const du = lundi(), au = F().addDays(du, 6);
    return `${jour(du)}${du.getMonth() === au.getMonth() ? "" : ` ${mois(du)}`} au ${jour(au)} ${mois(au)}`;
  }
  function garderSemaine(n) {
    recul = Math.min(LOIN(), Math.max(0, n));
    const q = new URLSearchParams(location.search);
    if (recul) q.set("semaine", String(recul)); else q.delete("semaine");
    history.replaceState(history.state, "", `${location.pathname}${q.size ? `?${q}` : ""}${location.hash}`);
  }
  function allerSemaine(n) {
    garderSemaine(n);
    render();
    root.querySelector("#pv-semaine")?.focus();
  }
  const bilan = () => (D().weekReview ? D().weekReview(lundi()) : null);
  /** Le bilan se montre quand il a quelque chose à dire : une semaine prévue, un choix déjà fait ou sa suite. */
  function bilanHtml(prevue) {
    const r = bilan();
    if (!r || !window.TitanWeekReviewView || !(r.actions.decided || r.followUp || (r.actions.open && prevue))) return "";
    return window.TitanWeekReviewView.html(r, { title: recul ? "Bilan et ajustement" : "Bilan de la semaine et ajustement" });
  }
  const blocHtml = () => `${window.TitanTrainingBlockView?.contextHtml(lundi()) || ""}${window.TitanBlockScenarioView?.contextHtml(lundi()) || ""}`;
  /** Une liste ouverte (séances sources, autres séances) le reste quand le carnet arrive et redessine la page. */
  function cleOuverte(d) {
    const hote = d.closest("[data-week-plan], [data-week-review], section");
    const noms = (el) => (el ? [...el.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `${a.name}=${a.value}`).join() : "");
    return `${noms(hote)}|${noms(d)}|${d.querySelector("summary")?.textContent.trim()}`;
  }
  function current(ctx) {
    return !!ctx && account === ctx && ctx.owner === D().owner() && ctx.data === D() && ctx.client === window.titanClient
      && ctx.epoch === window.titanAccountTransition?.epoch && !window.titanAccountTransition?.active;
  }
  function invalidate() {
    account = null;
    if (root) { root.innerHTML = '<p class="asc-small asc-muted">Synchronisation du compte…</p>'; root.setAttribute("aria-busy", "true"); }
    const dialog = dayDialog; dayDialog = null; if (dialog?.open) dialog.close();
  }
  function adopt() {
    if (current(account)) return account;
    invalidate();
    if (!D()?.owner() || window.titanAccountTransition?.active) return null;
    account = { owner: D().owner(), data: D(), client: window.titanClient, epoch: window.titanAccountTransition?.epoch };
    return account;
  }

  function daySelector(el) {
    if (!root?.contains(el) || !el.matches(".pv-day[data-day], .asc-row[data-day]")) return null;
    return `${el.classList.contains("pv-day") ? ".pv-day" : ".asc-row"}[data-day="${CSS.escape(el.dataset.day)}"]`;
  }
  function restoreDay(selector) {
    if (selector && document.activeElement === document.body && !document.querySelector("dialog[open]")) root.querySelector(selector)?.focus({ preventScroll: true });
  }

  function weekState() {
    const start = F().weekStart(new Date()).getTime();
    const todayIdx = (new Date().getDay() + 6) % 7;
    const logs = P().activeLogs(window.state?.history || []);
    // V1.7.2: this week as planned on Monday, with the athlete's moves and replacements (skipped occurrences leave the day free).
    const sports = D().weekPlanSports ? D().weekPlanSports() : null;
    // V1.7.4: in a training block, the planned minutes and note of a day are the block week's.
    const view = D().weekPlan ? D().weekPlan() : null;
    const base = view?.reference?.block ? D().plan().map((t, i) => { const o = view.occurrences.find((x) => x.index === i); return o ? { ...t, sport: o.planned.sport, minutes: o.planned.minutes, note: o.planned.note || "" } : { ...t, sport: null, minutes: null, note: "" }; }) : D().plan();
    return base.map((t, i) => {
      const p = sports ? { ...t, sport: sports[i], minutes: sports[i] === t.sport ? t.minutes : null, note: sports[i] === t.sport ? t.note : "" } : t;
      const date = new Date(start + i * DAY);
      const key = F().dateKey(date);
      const done = logs.filter((l) => F().dateKey(l.date) === key);
      const matched = p.sport ? done.some((l) => l.sport === p.sport || SP().familyOf(l.sport) === SP().familyOf(p.sport)) : false;
      const state = done.length ? (p.sport && !matched ? "other" : "done") : i < todayIdx ? (p.sport ? "missed" : "rest") : i === todayIdx ? "today" : "future";
      return { ...p, date, done, matched, state, isToday: i === todayIdx };
    });
  }

  function dayCard(d) {
    const fam = d.sport ? SP().familyOf(d.sport) : null;
    const doneLabel = d.done.length ? d.done.map((l) => SP().label(l.sport)).join(", ") : "";
    const words = d.state === "done" ? doneLabel : d.state === "other" ? `${doneLabel} à la place` : d.state === "missed" ? "Non réalisée" : d.state === "rest" ? "Repos" : d.isToday ? (d.sport ? "Aujourd’hui" : "Libre") : d.sport ? "À venir" : "Libre";
    const status = `${d.done.length ? icon("check") : ""}<span>${esc(words)}</span>`;
    return `<button type="button" class="pv-day" aria-labelledby="pv-date-${d.key} pv-description-${d.key}" data-day="${d.key}" data-state="${d.state}"${fam ? ` data-family="${esc(fam)}"` : ""} aria-label="${esc(`${NAMES[d.index]} : ${d.sport ? SP().label(d.sport) : "rien de prévu"}. ${words}`)}"${d.isToday ? ' data-today="true"' : ""}>
      <span class="pv-day-head" id="pv-date-${d.key}"><strong><span>${NAMES[d.index].slice(0, 1)}</span><span>${NAMES[d.index].slice(1, 3)}</span></strong><span class="asc-num">${d.date.getDate()}</span></span>
      <span hidden id="pv-description-${d.key}">${esc(d.date.toLocaleDateString("fr-FR", {month:"long"}))}, ${NAMES[d.index]}, ${d.sport ? esc(SP().label(d.sport)) : "rien de prévu"}. ${esc(words)}</span>
      <span class="pv-day-plan">${d.sport ? `${icon(SP().iconOf(d.sport))}<span>${esc(SP().label(d.sport))}${d.minutes ? `<small>${esc(F().duration(d.minutes))}</small>` : ""}</span>` : '<span class="asc-faint">—</span>'}</span>
      <span class="pv-day-status">${status}</span>
    </button>`;
  }

  function render() {
    if (!root) return;
    const focusedDay = current(account) ? daySelector(document.activeElement) : null;
    const focusedPause = current(account) && root.contains(document.activeElement) && document.activeElement.matches("[data-cadence-pause]");
    const ctx = adopt(); if (!ctx || !window.state?.user) return;
    const week = weekState();
    const type = D().plan();
    // L'adresse vaut pour le compte qui arrive ; un autre compte commence par sa semaine en cours.
    if (compteVu && compteVu !== ctx.owner && recul) garderSemaine(0);
    compteVu = ctx.owner;
    recul = Math.min(LOIN(), recul);
    const view = D().weekPlan ? D().weekPlan(lundi()) : null;
    const planned = week.filter((d) => d.sport).length;
    const { target, pauses } = D().cadenceSettings();
    const paused = pauses.includes(F().dateKey(F().weekStart()));
    const today = week.find((d) => d.isToday);
    const doneDays = week.filter((d) => d.done.length).length;
    const actif = document.activeElement;
    const semaineActive = !root.contains(actif) ? null : actif.id === "pv-semaine" ? "#pv-semaine" : actif.dataset?.semaine ? `[data-semaine="${actif.dataset.semaine}"]` : null;
    const ouvertes = new Set([...root.querySelectorAll("details[open]")].map(cleOuverte));
    const choix = `<div class="pv-choix" role="group" aria-label="Choisir la semaine">${recul < LOIN() ? `<button type="button" class="asc-btn asc-btn-ghost asc-btn-sm" data-semaine="avant">Semaine d’avant</button>` : ""}${recul ? `<button type="button" class="asc-btn asc-btn-ghost asc-btn-sm" data-semaine="apres">Semaine d’après</button>` : ""}${recul > 1 ? `<button type="button" class="asc-btn asc-btn-ghost asc-btn-sm" data-semaine="ici">Cette semaine</button>` : ""}</div>`;
    root.innerHTML = `
      ${recul ? `<section class="asc-section"><div class="asc-section-head"><h2 id="pv-semaine" tabindex="-1">${esc(nomSemaine())}</h2></div>${choix}
        ${view && window.TitanWeekPlanView ? window.TitanWeekPlanView.html(view, { title: "Prévu et réalisé cette semaine-là" }) : ""}</section>${bilanHtml(view?.occurrences.length)}${blocHtml()}` : `${today?.sport && !today.done.length ? `<section class="asc-slab pv-today"><p class="asc-eyebrow">Prévu aujourd’hui</p><h2 class="pv-today-title">${esc(SP().label(today.sport))}</h2><p class="asc-lead">${today.minutes ? `${esc(F().duration(today.minutes))}` : "Durée libre"}${today.note ? ` · ${esc(today.note)}` : ""}</p><div class="asc-row-flex"><a class="asc-btn asc-btn-primary" href="/training?sport=${encodeURIComponent(today.sport)}">${icon("plus")} Enregistrer cette séance</a></div></section>` : ""}
      <section class="asc-section"><div class="asc-section-head"><h2 id="pv-semaine" tabindex="-1">Cette semaine</h2><span class="asc-small asc-muted">${doneDays} jour${doneDays > 1 ? "s" : ""} actif${doneDays > 1 ? "s" : ""} · ${planned} prévu${planned > 1 ? "s" : ""}</span></div>
        ${planned ? "" : `<div class="sig-empty pv-none">${icon("calendar")}<h3>Aucune séance prévue</h3><p>Place une séance type sur un jour : l’Accueil te la rappellera ce jour-là. Rien n’est obligatoire, et un jour sauté ne coûte rien.</p><button type="button" class="asc-btn asc-btn-primary" data-day="${today?.key || week[0].key}" data-plan-first>${icon("plus")} Prévoir ${today ? "aujourd’hui" : "un jour"}</button></div>`}
        <div class="pv-week">${week.map(dayCard).join("")}</div>
        ${view && window.TitanWeekPlanView ? window.TitanWeekPlanView.html(view, { title: "Prévu et réalisé cette semaine" }) : ""}
        ${window.TitanWeekReviewView ? window.TitanWeekReviewView.adjustmentsHtml(F().dateKey(F().weekStart()), { title: "Ajustement de cette semaine" }) : ""}
        ${!paused && planned && planned < target ? `<p class="asc-note">${icon("info")}<span>Ta cadence vise ${target} jours actifs par semaine et ta semaine type en prévoit ${planned}. Les jours libres comptent aussi dès que tu bouges.</span></p>` : ""}
        ${choix}
      </section>
      ${bilanHtml(planned)}${blocHtml()}`}
      ${nextHtml()}
      <section class="asc-section"><div class="asc-section-head"><h2>Ta semaine type</h2><span class="asc-small asc-muted">Choisis un jour à modifier</span></div>
        <div class="asc-list">${type
          .map(
            (d) => `<button type="button" class="asc-row" data-day="${d.key}"><span class="asc-row-icon"${d.sport ? ` data-family="${esc(SP().familyOf(d.sport))}"` : ""}>${icon(d.sport ? SP().iconOf(d.sport) : "moon")}</span><span class="asc-row-main"><span class="asc-row-title">${NAMES[d.index]}</span><span class="asc-row-sub">${d.sport ? `${esc(SP().label(d.sport))}${d.minutes ? ` · ${esc(F().duration(d.minutes))}` : ""}${d.note ? ` · ${esc(d.note)}` : ""}` : "Repos ou libre"}</span></span>${icon("edit")}</button>`,
          )
          .join("")}</div>
        <p class="asc-small asc-faint pv-foot">Un repère, pas une obligation : une séance différente de celle prévue compte tout autant. Rien n’est perdu si un jour saute. Une modification faite en cours de semaine s’applique dès le lundi suivant : pour cette semaine, déplace, remplace ou écarte une séance prévue ci-dessus.</p>
      </section>
      ${window.TitanTrainingBlockView ? window.TitanTrainingBlockView.html() : ""}
      ${window.TitanBlockScenarioView ? window.TitanBlockScenarioView.html() : ""}
      <section class="asc-section" aria-labelledby="pv-cadence-title"><div class="asc-section-head"><h2 id="pv-cadence-title">${paused ? "Cadence en pause" : "Ma cadence"}</h2>
        <button type="button" class="asc-btn asc-btn-secondary asc-btn-sm" data-cadence-pause>${paused ? "Reprendre la cadence" : "Mettre la cadence en pause"}</button></div>
        <p class="asc-small asc-muted">La pause met de côté ton repère de jours actifs pour cette semaine. Ton journal et tes acquis restent accessibles.</p>
      </section>`;
    for (const d of ouvertes.size ? root.querySelectorAll("details") : []) if (ouvertes.has(cleOuverte(d))) d.open = true;
    root.setAttribute("aria-busy", "false");
    if (current(ctx) && semaineActive) (root.querySelector(semaineActive) || root.querySelector("#pv-semaine"))?.focus({ preventScroll: true });
    if (current(ctx)) restoreDay(focusedDay);
    if (focusedPause) root.querySelector("[data-cadence-pause]")?.focus({ preventScroll: true });
  }

  // V1.7.3: the week after this one, when a bilan chose an adjustment for it — its programme, the origin of the choice, its undo.
  function nextHtml() {
    const V = window.TitanWeekReviewView;
    if (!V) return "";
    const next = F().dateKey(F().addDays(F().weekStart(), 7));
    const list = V.adjustmentsHtml(next, { title: "La semaine prochaine" });
    return list ? list.replace("</section>", `${V.nextWeekHtml(next)}</section>`) : "";
  }

  // V1.7.2: say when an edit of the typical week takes effect.
  function appliesText(from) {
    // V1.7.4: during a training block, its weeks keep their programme; the typical week applies again after it.
    const live = window.TitanTrainingBlock && D().blocks ? D().blocks().find((v) => (v.state === "active" || v.state === "upcoming") && v.end >= (from || F().dateKey(F().weekStart()))) : null;
    const block = live ? ` Le bloc « ${live.title} » garde ses semaines jusqu’au ${new Date(`${live.end}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}.` : "";
    if (!from || from === F().dateKey(F().weekStart())) return block ? block.trim() : undefined;
    return `S’applique à partir du ${new Date(`${from}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}. Cette semaine garde son programme de départ.${block}`;
  }

  function openDay(key, opener) {
    if (!current(account)) { invalidate(); queue(); return; }
    const ctx = account;
    if (dayDialog?.open) return;
    const d = ctx.data.plan().find((x) => x.key === key);
    if (!d) return;
    const recents = [...new Set((window.state?.history || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date)).map((l) => l.sport))].filter((s) => window.SPORTS_CONFIG?.[s]).slice(0, 8);
    const quick = [...new Set([...recents, ...SP().POPULAR])].filter((s) => window.SPORTS_CONFIG?.[s]).slice(0, 12);
    let sport = d.sport;
    const form = document.createElement("form");
    form.className = "asc-stack";
    form.noValidate = true;
    const chips = () =>
      `<div class="seance-chips">${[...new Set([...(sport ? [sport] : []), ...quick])].map((s) => `<button type="button" class="seance-chip" data-pick="${esc(s)}" aria-pressed="${s === sport}">${esc(SP().label(s))}</button>`).join("")}</div>`;
    form.innerHTML = `
      <div class="seance-search"><label class="sr-only" for="pv-q">Rechercher un sport</label><span class="seance-search-icon">${icon("search")}</span><input id="pv-q" class="asc-input" type="search" autocomplete="off" placeholder="Rechercher un sport"></div>
      <div data-results></div>
      <div data-chips>${chips()}</div>
      <div class="asc-form-grid"><label class="asc-field"><span>Durée prévue <small class="asc-faint">facultatif, en minutes</small></span><input class="asc-input" type="number" inputmode="numeric" min="5" max="600" step="5" name="minutes" value="${esc(d.minutes || "")}"></label>
      <label class="asc-field"><span>Repère <small class="asc-faint">facultatif</small></span><input class="asc-input" name="note" maxlength="80" value="${esc(d.note)}" placeholder="Fractionné, sortie longue, haut du corps…"></label></div>
      <p class="asc-small jr-edit-error" id="pv-error" role="alert" hidden></p>
      <div class="asc-confirm-actions"><button type="button" class="asc-btn asc-btn-secondary" data-clear>${icon("moon")} Repos / libre</button><button type="submit" class="asc-btn asc-btn-primary">Enregistrer</button></div>`;
    const returnTo = daySelector(opener);
    const dialog = window.titanShell.sheet({ title: NAMES[d.index], eyebrow: "Semaine type", body: form, onClose: () => {
      if (dayDialog === dialog) dayDialog = null;
      if (current(ctx)) restoreDay(returnTo);
    } });
    dayDialog = dialog;
    const allowed = () => {
      if (!dialog.open || !dialog.isConnected || !form.isConnected || !dialog.contains(form)) return false;
      if (current(ctx)) return true;
      invalidate(); queue(); return false;
    };
    const search = form.querySelector("#pv-q");
    const duration = form.querySelector("[name=minutes]");
    const err = form.querySelector(".jr-edit-error");
    let invalidField = null;
    const clearError = () => {
      if (invalidField) {
        const ids = (invalidField.getAttribute("aria-describedby") || "").split(/\s+/).filter(id => id && id !== err.id);
        if (ids.length) invalidField.setAttribute("aria-describedby", ids.join(" ")); else invalidField.removeAttribute("aria-describedby");
        invalidField.removeAttribute("aria-invalid");
      }
      invalidField = null;
      err.textContent = "";
      err.hidden = true;
    };
    const showError = (field, text) => {
      clearError();
      invalidField = field;
      const ids = new Set((field.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean));
      ids.add(err.id);
      field.setAttribute("aria-describedby", [...ids].join(" "));
      field.setAttribute("aria-invalid", "true");
      err.textContent = text;
      err.hidden = false;
      field.focus();
    };
    form.addEventListener("input", (e) => {
      if (!allowed()) return;
      if (e.target === invalidField) clearError();
      if (e.target.id !== "pv-q") return;
      const q = e.target.value.trim();
      form.querySelector("[data-results]").innerHTML = q
        ? `<div class="asc-list">${SP()
            .search(q, { limit: 6 })
            .map((r) => `<button type="button" class="asc-row" data-pick="${esc(r.id)}"><span class="asc-row-main"><span class="asc-row-title">${esc(r.label)}</span><span class="asc-row-sub">${esc(SP().FAMILY_LABEL[r.family])}</span></span></button>`)
            .join("")}</div>`
        : "";
    });
    form.addEventListener("click", (e) => {
      if (!allowed()) return;
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.pick) {
        const hadFocus = document.activeElement === b;
        sport = b.dataset.pick;
        if (invalidField === search) clearError();
        form.querySelector("[data-chips]").innerHTML = chips();
        form.querySelector("[data-results]").innerHTML = "";
        form.querySelector("#pv-q").value = "";
        if (hadFocus) form.querySelector(`[data-chips] [data-pick="${CSS.escape(sport)}"]`)?.focus({ preventScroll: true });
        return;
      }
      if (b.hasAttribute("data-clear")) {
        const from = ctx.data.setPlanDay(key, null);
        dialog.close();
        if (!current(ctx)) return;
        window.titanShell.toast({ type: "ok", title: `${NAMES[d.index]} libre`, message: appliesText(from) });
      }
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!allowed()) return;
      clearError();
      if (!sport) return showError(search, "Choisis un sport, ou laisse ce jour libre.");
      const minutes = duration.value;
      if (duration.validity.badInput || (minutes && !(Number(minutes) >= 5 && Number(minutes) <= 600))) return showError(duration, "Une durée entre 5 minutes et 10 heures.");
      const from = ctx.data.setPlanDay(key, { sport, minutes, note: form.querySelector("[name=note]").value });
      dialog.close();
      if (!current(ctx)) return;
      window.titanShell.toast({ type: "ok", title: `${NAMES[d.index]} : ${SP().label(sport)}`, message: appliesText(from) });
    });
  }

  let booted = false;
  function start() {
    root = document.getElementById("prevoir");
    if (!root || !window.TitanSports) return;
    if (!booted) {
      booted = true;
      SP().ensure();
      window.TitanWeekPlanView?.bind(root, () => (current(account) && D().weekPlan ? D().weekPlan(lundi()) : null));
      window.TitanWeekReviewView?.bind(root, () => (current(account) ? bilan() : null), () => render());
      window.TitanTrainingBlockView?.bind(root);
      window.TitanBlockScenarioView?.bind(root);
      root.addEventListener("click", (e) => {
        if (e.target.closest("[data-cadence-pause]")) {
          if (current(account)) account.data.togglePause(F().dateKey(F().weekStart()));
          return;
        }
        if (e.target.closest("[data-occurrence-act], [data-review-undo], [data-block-act], [data-block-declare], [data-block-undeclare], [data-blocks], [data-sc-act], [data-scenarios]")) return;
        const s = e.target.closest("[data-semaine]");
        if (s) return allerSemaine(s.dataset.semaine === "avant" ? recul + 1 : s.dataset.semaine === "apres" ? recul - 1 : 0);
        const b = e.target.closest("[data-day]");
        if (b) openDay(b.dataset.day, b);
      });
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
  window.addEventListener("titan:history-updated", queue);
  window.addEventListener("titan:account-changing", invalidate);
  window.addEventListener("titan:account-changed", queue);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0));
  else setTimeout(start, 0);
})();
