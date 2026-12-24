/* TITAN 300 — Profil: who you are as an athlete (rank, mastery, DNA, collection, public card). Every setting lives in
   js/app/reglages.js (/reglages). Official values come from the server for accounts. */
(function () {
  "use strict";
  const esc = (s) => window.titanEsc(s);
  const icon = (n, c) => window.titanIcon(n, c);
  const F = () => window.TitanFormat;
  const E = () => window.TitanEffort;
  const P = () => window.TitanProgress;
  const SP = () => window.TitanSports;
  const D = () => window.TitanData;
  const C = () => window.TitanCodex;
  const A = () => window.TitanAdventure;
  const B = () => window.TitanSportBrowser;
  const MILESTONES = [1, 10, 25, 50, 100, 200, 365, 500, 1000];
  const HOURS = [10, 25, 50, 100, 250, 500, 1000];
  let root = null;
  let masteryNavigation = null;
  let avatarTask = null;
  let cardTask = null;
  let cardConfirmation = null;
  let card = null; // public card settings (server)
  let cardUnavailable = false; // the server does not offer public cards yet
  let titles = null; // expedition titles earned (server)
  let worn = null; // worn title {key,label} (server); null until read
  let wornTask = null; // a title change in flight
  let showcase = null; // showcase [{key,label}] (server, V11-23); null until read
  let showcaseTask = null;
  let pioneer = null; // Pionnier badge {granted, cohort} (server, V11-60); null until read
  const guest = () => D().isGuest();
  const BLOCKS = [
    ["name", "Mon nom affiché", "Sinon : « Athlète TITAN »."],
    ["level", "Mon niveau et mon rang", ""],
    ["totals", "Séances, temps et semaines actives", "Des totaux, jamais le détail des séances."],
    ["sports", "Mes sports et leur maîtrise", "Jusqu’à six sports, sans dates ni lieux."],
    ["titles", "Mes titres d’expédition et insignes", ""],
  ];
  const logs = () => window.state?.history || [];

  function heroHtml() {
    const pr = D().progression();
    const u = window.shellUser?.() || window.titanShell?.user?.() || {};
    const next = pr.nextRank;
    const pct = Math.round(Math.min(1, pr.xp / Math.max(1, pr.next)) * 100);
    // Who I am, on the chalk field of this space: the face, the name, the rank and its crest, and the XP towards the next level.
    return `<section class="pf-hero asc-on-field" aria-label="Mon identité">
      <div class="pf-id"><span class="pf-avatar"${u.frame ? ` data-frame="${esc(u.frame)}"` : ""}><img src="/assets/renaissance/${esc(u.avatar || "scout")}-s.webp" alt="" width="128" height="128"></span>
        <div class="pf-id-main"><h2 class="pf-name">${esc(guest() ? "Mode découverte" : window.state?.user?.name || "Athlète")}</h2><p class="pf-rank"><span class="pf-level-n">Niveau <strong class="asc-num">${pr.level}</strong></span> · ${esc(pr.rank.name)}</p>${wornName() ? `<p class="pf-title" data-pf-title>${icon("star")} ${esc(wornName())}</p>` : ""}${pioneer?.cohort ? `<p class="pf-title" data-pf-pioneer>${icon("flag")} Pionnier · ${esc(pioneer.cohort)}</p>` : ""}<p class="asc-small pf-since">${guest() ? "Tes séances restent sur cet appareil" : `Membre depuis ${esc(new Date(window.state?.user?.created_at || P().dna(logs()).first || Date.now()).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }))}`}</p></div>
        ${window.TitanCrest ? `<span class="pf-crest sig-object">${window.TitanCrest.svg(window.TitanCrest.rankIdOf(pr.level), 118)}</span>` : ""}</div>
      <div class="pf-level"><div class="pf-level-main">
        ${pr.guest || pr.confirmed ? `<span class="asc-ascent" role="progressbar" aria-label="Progression vers le niveau suivant" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="--p:${pct}%"></span></span>` : ""}
        <div class="asc-between"><p class="asc-small">${pr.guest || pr.confirmed ? `Vers le niveau ${pr.level + 1} · ` : "Progression en attente de synchronisation · "}${next ? `Prochain rang : ${esc(next.name)} au niveau ${next.level}` : "Rang le plus haut atteint"}${pr.estimated ? " · estimation du mode découverte" : ""}</p>${pr.guest || pr.confirmed ? `<span class="asc-small asc-num pf-xp">${pr.guest ? "≈ " : ""}${F().number(pr.xp)} / ${F().number(pr.next)} XP</span>` : ""}</div></div></div>
    </section>`;
  }

  /* My sports as my programme of the last eight weeks: which ones, how often. The figures themselves live in Progrès. */
  function sportsHtml() {
    const V = window.TitanProgramView;
    const list = P().activeLogs ? P().activeLogs(logs()) : logs();
    const grid = V && window.TitanProgram && list.length ? V.span(list, { weeks: 8, maxRows: 5 }) : null;
    return `<section class="pf-sports" aria-labelledby="pf-sports-title">
      <div class="asc-section-head"><h2 id="pf-sports-title">Mes sports</h2><a class="asc-link pf-sport-passport" href="/stats">Mon parcours sportif ${icon("chevron")}</a></div>
      ${grid && (grid.rows.length || grid.more) ? V.html(grid, { label: "Mes sports sur les 8 dernières semaines" }) : `<p class="asc-small asc-muted">Enregistre une séance : tes sports, tes records et ta maîtrise apparaîtront ici.</p>`}
    </section>`;
  }

  /* What the effort earned, one line each: the latest record (amber is the colour of records), the insignia, the credits. Each line
     leads to the page that holds the whole list, so nothing is repeated here. */
  function earnedHtml() {
    const s = A()?.snapshot;
    const mine = s && s.owner === window.state?.user?.id ? s : null;
    const recs = (window.TitanInsights?.records?.(logs(), "all", Date.now()) || []).filter((r) => r.log?.date);
    const marks = recs.filter((r) => r.kind !== "duration");
    const best = (marks.length ? marks : recs).slice().sort((a, b) => new Date(b.log.date) - new Date(a.log.date))[0];
    const worlds = window.TitanCodex?.worlds?.length || 4;
    const row = (href, name, tone, title, sub, value) => `<a class="pf-earned-row${tone ? " is-" + tone : ""}" href="${href}">${icon(name)}<span class="pf-earned-text"><strong>${title}</strong><small>${sub}</small></span>${value ? `<span class="pf-earned-value asc-num">${value}</span>` : ""}${icon("chevron")}</a>`;
    const lines = [
      best ? row("/records", "trophy", "record", `${esc(best.label)} · ${esc(SP().label(best.sport))}`, recs.length > 1 ? `et ${recs.length - 1} autre${recs.length > 2 ? "s" : ""} record${recs.length > 2 ? "s" : ""} dans ton livre` : "Ton record le plus récent", esc(F().recordValue(best.unit, best.value))) : "",
      mine ? row("/adventure", "medal", "", "Insignes d’aventure", "Un insigne par chapitre terminé", `${(mine.rewards || []).length}<small> / ${worlds * 9}</small>`) : "",
      mine && !guest() ? row("/boutique", "sparkle", "", "Crédits", "À dépenser à l’Atelier", esc(F().number(mine.credits || 0))) : "",
    ].join("");
    return lines ? `<nav class="pf-earned" aria-label="Ce que mon effort a gagné">${lines}</nav>` : "";
  }

  function masteryHtml() {
    const list = P().mastery(logs());
    const result = masteryNavigation.select(B().entries(list));
    return `<section class="asc-section" id="maitrise"><div class="asc-section-head"><h2>Maîtrise</h2><button type="button" class="asc-btn asc-btn-ghost asc-btn-sm" data-mastery-help>${icon("help")} Les paliers</button></div>
      ${masteryNavigation.controls()}
      <div class="pf-mastery">${result.items
        .map(
          (m) => `<div class="pf-mastery-row" data-family="${esc(m.family)}"><span class="jr-icon">${icon(SP().iconOf(m.sport))}</span>
        ${m.hasData ? `
        <span class="pf-mastery-main"><span class="asc-between"><strong>${esc(m.label)}</strong><span class="asc-small">${esc(m.name)} · ${m.level}/10</span></span>
        <span class="asc-ascent thin"><span style="--p:${Math.round(m.progress * 100)}%"></span></span>
        <span class="asc-small asc-faint">${esc(F().duration(m.minutes))} sur ${m.weeks} semaine${m.weeks > 1 ? "s" : ""}${m.next ? ` · ${esc(m.next.name)} : ${m.next.hours} h sur ${m.next.weeks} semaines` : ""}</span></span>` : `<span class="pf-mastery-main"><strong>${esc(m.label)}</strong><span class="asc-small asc-muted">Aucune pratique enregistrée. <a href="/training?sport=${encodeURIComponent(m.sport)}">Ajouter une séance</a></span></span>`}
        ${B().favoriteButton(m.sport, m.label)}</div>`,
        )
        .join("")}</div>${result.total ? "" : masteryNavigation.empty()}${masteryNavigation.footer()}</section>`;
  }

  function renderMastery() {
    const section = root?.querySelector("#maitrise");
    if (section) B().preserveFocus(() => { section.outerHTML = masteryHtml(); });
  }

  function dnaHtml() {
    const d = P().dna(logs());
    if (!d.enough)
      return `<section class="asc-section" id="adn"><div class="asc-section-head"><h2>ADN sportif</h2></div><p class="asc-small asc-muted">Ton ADN se dessine à partir de 5 séances : familles de sports, moment de la journée, jour favori, disciplines maîtrisées.</p></section>`;
    const slot = { matin: "du matin", midi: "de la pause de midi", "après-midi": "de l’après-midi", soir: "du soir" }[d.timeOfDay];
    return `<section class="asc-section" id="adn"><div class="asc-section-head"><h2>ADN sportif</h2>${window.TitanCard ? `<button type="button" class="asc-btn asc-btn-ghost asc-btn-sm" data-dna-card>${icon("share")} Image</button>` : `<span class="asc-small asc-muted">depuis le ${esc(new Date(d.first).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }))}</span>`}</div>
      <div class="pf-dna">
        <div class="wk-stack" role="img" aria-label="${esc(d.families.map((f) => `${f.label} ${Math.round(f.share * 100)} %`).join(", "))}">${d.families.map((f) => `<span data-family="${esc(f.id)}" style="--w:${(f.share * 100).toFixed(1)}%"></span>`).join("")}</div>
        <ul class="wk-legend">${d.families.map((f) => `<li data-family="${esc(f.id)}"><i></i>${esc(f.label)} ${Math.round(f.share * 100)} %</li>`).join("")}</ul>
        <dl class="pf-dna-facts">
          <div><dt>Séances</dt><dd class="asc-num">${F().number(d.sessions)}</dd></div>
          <div><dt>Temps</dt><dd class="asc-num">${esc(F().hours(d.minutes))}</dd></div>
          <div><dt>Semaines actives</dt><dd class="asc-num">${F().number(d.activeWeeks)}</dd></div>
          ${d.distance ? `<div><dt>Distance</dt><dd class="asc-num">${esc(F().distance(d.distance))}</dd></div>` : ""}
        </dl>
        <p class="pf-dna-line">${slot ? `Plutôt <strong>${esc(slot)}</strong>` : ""}${slot && d.favoriteDay ? ", " : ""}${d.favoriteDay ? `surtout le <strong>${esc(d.favoriteDay)}</strong>` : ""}. ${d.topSports.length ? `Tes piliers : ${d.topSports.map((s) => `<strong>${esc(s.label)}</strong>`).join(", ")}.` : ""}</p>
      </div></section>`;
  }

  /* Wear (or take off) one earned title. Same account/client/epoch guards as the public card write; the server checks ownership. */
  async function wearTitle(key) {
    if (wornTask || cardTask || !worn || !cardContextValid(bitsContext)) return false;
    const context = bitsContext;
    const job = { context, focus: key ? `[data-wear-title="${CSS.escape(key)}"]` : "[data-wear-title='']" };
    wornTask = job;
    render();
    try {
      const session = await readBitsSession(job);
      if (wornTask !== job || !bitsCurrent(job)) return false;
      const { data, error } = await context.client.rpc("titan_set_displayed_title", { p_key: key || null })
        .setHeader("Authorization", `Bearer ${session.access_token}`);
      if (wornTask !== job || !bitsCurrent(job)) return false;
      if (error) throw error;
      await readBitsSession(job);
      if (wornTask !== job || !bitsCurrent(job)) return false;
      worn = { key: data?.key || null, label: data?.label || null };
      return true;
    } catch (error) {
      if (wornTask === job && bitsCurrent(job)) throw error;
      return false;
    } finally {
      if (wornTask === job) {
        const current = bitsCurrent(job);
        wornTask = null;
        if (current) {
          const restoreFocus = job.focus && document.activeElement === document.body;
          render();
          if (restoreFocus && document.activeElement === document.body) root.querySelector(job.focus)?.focus({ preventScroll: true });
        }
      }
    }
  }
  const wornName = () => (worn?.key ? window.TitanTitles?.label(worn.key, { catalog: C(), serverLabel: worn.label }) : null);

  /* V11-23: up to three earned titles shown on the public card. Same account/client/epoch guards as wearing a title; the server checks ownership. */
  async function toggleShowcase(key) {
    if (showcaseTask || wornTask || cardTask || !showcase || !cardContextValid(bitsContext)) return false;
    const context = bitsContext;
    const keys = showcase.map((x) => x.key);
    const next = keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key].slice(0, 3);
    const job = { context, focus: `[data-showcase-toggle="${CSS.escape(key)}"]` };
    showcaseTask = job;
    render();
    try {
      const session = await readBitsSession(job);
      if (showcaseTask !== job || !bitsCurrent(job)) return false;
      const { data, error } = await context.client.rpc("titan_set_showcase_v1", { p_keys: next }).setHeader("Authorization", `Bearer ${session.access_token}`);
      if (showcaseTask !== job || !bitsCurrent(job)) return false;
      if (error) throw error;
      await readBitsSession(job);
      if (showcaseTask !== job || !bitsCurrent(job)) return false;
      showcase = (Array.isArray(data) ? data : []).filter((x) => x && typeof x.key === "string").map((x) => ({ key: x.key, label: x.label || null }));
      return true;
    } catch (error) {
      if (showcaseTask === job && bitsCurrent(job)) throw error;
      return false;
    } finally {
      if (showcaseTask === job) {
        const current = bitsCurrent(job);
        showcaseTask = null;
        if (current) {
          const restoreFocus = document.activeElement === document.body;
          render();
          if (restoreFocus && document.activeElement === document.body) root.querySelector(job.focus)?.focus({ preventScroll: true });
        }
      }
    }
  }

  function showcaseBlockHtml() {
    if (guest() || !showcase || !window.TitanTitles) return "";
    const options = window.TitanTitles.earned({ rewards: A()?.snapshot?.rewards || [], expeditionTitles: titles || [], catalog: C() });
    if (!options.length) return "";
    const picked = new Set(showcase.map((x) => x.key));
    const full = picked.size >= 3;
    return `<div class="pf-col-block" data-showcase-block><p class="asc-eyebrow">Vitrine</p>
      <p class="asc-small asc-muted">Choisis jusqu’à trois distinctions à montrer sur ta carte publique${card?.enabled ? "" : " (quand tu l’activeras)"} — ${picked.size} sur 3.</p>
      <ul class="pf-chips" aria-label="Distinctions de la vitrine">${options.map((t) => `<li class="pf-chip-choice"><button type="button" class="asc-btn asc-btn-secondary asc-btn-sm" data-showcase-toggle="${esc(t.key)}" aria-pressed="${picked.has(t.key)}" ${showcaseTask || (full && !picked.has(t.key)) ? "disabled" : ""}>${icon(t.source === "expedition" ? "mountain" : "star")} ${esc(t.label)}</button></li>`).join("")}</ul>
      <p class="asc-small asc-faint">Purement décoratif : aucune distinction ne donne d’XP ni de crédits.</p></div>`;
  }

  function titleBlockHtml() {
    if (guest() || !worn || !window.TitanTitles) return "";
    const options = window.TitanTitles.earned({ rewards: A()?.snapshot?.rewards || [], expeditionTitles: titles || [], catalog: C() });
    const name = wornName();
    return `<div class="pf-col-block" data-title-block><p class="asc-eyebrow">Titre porté</p>
      <p class="asc-small ${name ? "" : "asc-muted"}" data-worn-title>${name ? `Tu portes « ${esc(name)} », visible sur ton profil${card?.enabled ? " et ta carte publique (si les titres sont affichés)" : ""}.` : options.length ? "Aucun titre porté. Choisis-en un parmi ceux que tu as gagnés." : "Gagne un insigne d’aventure pour porter ton premier titre."}</p>
      ${options.length ? `<ul class="pf-chips" aria-label="Titres gagnés">${options.map((t) => `<li class="pf-chip-choice"><button type="button" class="asc-btn asc-btn-secondary asc-btn-sm" data-wear-title="${esc(t.key)}" aria-pressed="${worn.key === t.key}" ${wornTask ? "disabled" : ""}>${icon(t.source === "expedition" ? "mountain" : "star")} ${esc(t.label)}${worn.key === t.key ? " · porté" : ""}</button></li>`).join("")}</ul>
      ${worn.key ? `<button type="button" class="asc-btn asc-btn-ghost asc-btn-sm" data-wear-title="" ${wornTask ? "disabled" : ""}>Ne plus porter de titre</button>` : ""}` : ""}
      <p class="asc-small asc-faint">Un titre est purement décoratif : il ne donne ni XP ni crédits.</p></div>`;
  }

  /* V11-12: long efforts recognised on their own, cosmetic only (no XP, no credits). */
  function enduranceBlockHtml() {
    const h = window.TitanEndurance?.highlights(logs());
    if (!h || (!h.earned.length && !(h.bests.distanceKm > 0))) return "";
    return `<div class="pf-col-block" data-endurance-block><p class="asc-eyebrow">Exploits d’endurance</p>
      ${h.earned.length ? `<ul class="pf-chips">${h.earned.map((e) => `<li data-endurance="${esc(e.key)}">${icon(e.family === "elevation" ? "mountain" : e.family === "duration" ? "clock" : "route")} ${esc(e.label)}</li>`).join("")}</ul>` : ""}
      ${h.next.length ? `<p class="asc-small asc-faint">Prochain${h.next.length > 1 ? "s" : ""} : ${h.next.map((n) => esc(n.label)).join(" · ")}. Une seule sortie suffit, sans XP en plus : ce sont des souvenirs.</p>` : ""}
      ${h.earned.length && window.TitanCard ? `<button type="button" class="asc-btn asc-btn-ghost asc-btn-sm" data-endurance-card>${icon("share")} Image de mon plus bel exploit</button>` : ""}</div>`;
  }

  /* V11-12 follow-up: the best endurance exploit as a shareable card. One session only, no place, no route. */
  function enduranceCard() {
    const h = window.TitanEndurance?.highlights(logs());
    const best = h?.earned?.[0];
    if (!best || !window.TitanCard) return;
    window.TitanCard.open({
      kind: "record",
      eyebrow: "Exploit d’endurance",
      title: best.family === "elevation" ? "Dénivelé en une sortie" : best.family === "duration" ? "Durée en une sortie" : "Distance en une sortie",
      value: best.label,
      detail: h.bests.distanceKm > 0 ? `Plus longue sortie : ${F().distance(h.bests.distanceKm)}` : "",
      name: window.TitanCard.userName(),
      filename: "titan-exploit",
    });
  }

  function collectionHtml() {
    const s = A()?.snapshot;
    const rewards = (s?.rewards || []).slice().sort((a, b) => new Date(b.earned_at) - new Date(a.earned_at));
    const list = P().activeLogs(logs());
    const hours = list.reduce((n, l) => n + (P().minutesOf(l).minutes || 0), 0) / 60;
    const settings = D().cadenceSettings();
    const held = P().cadence(logs(), { target: settings.target, pauses: settings.pauses }).lifetimeHeld;
    const records = (window.TitanInsights?.records?.(logs(), "all", Date.now()) || []).filter((r) => r.kind !== "duration").length;
    const ms = MILESTONES.filter((m) => list.length >= m);
    const hs = HOURS.filter((h) => hours >= h);
    const nextM = MILESTONES.find((m) => list.length < m);
    const nextH = HOURS.find((h) => hours < h);
    const badge = (r) => {
      const w = C()?.worlds.find((x) => x.id === r.world);
      const ch = w?.chapters?.[r.chapter - 1];
      return w && ch ? `<li class="pf-item" style="--world:${w.color}"><span class="av-badge is-earned">${icon(["compass", "route", "journal", "leaf", "layers", "target", "bolt", "shield", "crown"][(r.chapter - 1) % 9])}<small>${String(r.chapter).padStart(2, "0")}</small></span><span><strong>${esc(ch.title)}</strong><small>${esc(w.name)}</small></span></li>` : "";
    };
    return `<section class="asc-section" id="collection"><div class="asc-section-head"><h2>Collection</h2><span class="asc-small asc-muted">${rewards.length + ms.length + hs.length} pièces · <a href="/boutique">Atelier</a></span></div>
      <div class="pf-collection">
        <div class="pf-col-block"><p class="asc-eyebrow">Insignes d’aventure</p>${rewards.length ? `<ul class="pf-items">${rewards.map(badge).join("")}</ul>` : `<p class="asc-small asc-muted">Allume ta première balise dans <a href="/adventure">l’Aventure</a>.</p>`}</div>
        ${titles?.length ? `<div class="pf-col-block"><p class="asc-eyebrow">Titres d’expédition</p><ul class="pf-chips">${titles.map((t) => `<li>${icon("mountain")} ${esc(t.title)} <small class="asc-faint">· ${esc(t.expedition)}</small></li>`).join("")}</ul></div>` : ""}
        ${titleBlockHtml()}
        ${showcaseBlockHtml()}
        ${enduranceBlockHtml()}
        <div class="pf-col-block"><p class="asc-eyebrow">Jalons</p><ul class="pf-chips">${ms.map((m) => `<li>${icon("flag")} ${m} séance${m > 1 ? "s" : ""}</li>`).join("")}${hs.map((h) => `<li>${icon("clock")} ${h} h</li>`).join("")}${held ? `<li>${icon("check")} ${held} semaine${held > 1 ? "s" : ""} tenue${held > 1 ? "s" : ""}</li>` : ""}${records ? `<li>${icon("star")} ${records} record${records > 1 ? "s" : ""}</li>` : ""}</ul>
          <p class="asc-small asc-faint">${nextM ? `Prochain jalon : ${nextM} séances (${nextM - list.length} à venir)` : ""}${nextM && nextH ? " · " : ""}${nextH ? `${nextH} h de pratique` : ""}</p></div>
      </div>
      <p class="asc-small asc-faint">La collection est cosmétique : elle raconte ton parcours sans donner d’XP ni de crédits.</p></section>`;
  }

  function avatarHtml() {
    const s = A()?.snapshot;
    const level = D().progression().level;
    const current = s?.avatar || "scout";
    const avatars = C()?.avatars || [];
    const tabAvatar = avatars.find(a => a.id === current && a.level <= level) || avatars.find(a => a.level <= level);
    return `<section class="asc-section" id="personnage"><div class="asc-section-head"><h2>Personnage</h2></div>
      <div class="pf-avatars" role="radiogroup" aria-label="Personnage">${avatars
        .map((a) => {
          const locked = a.level > level;
          return `<button type="button" class="pf-avatar-pick" role="radio" data-avatar="${a.id}" aria-checked="${a.id === current}" tabindex="${a.id === tabAvatar?.id ? 0 : -1}" ${locked ? 'aria-disabled="true"' : ""}><img src="/assets/renaissance/${a.id}-s.webp" alt="" width="96" height="96" loading="lazy"><strong>${esc(a.name)}</strong><small>${locked ? `Niveau ${a.level}` : esc(a.role)}</small></button>`;
        })
        .join("")}</div></section>`;
  }

  const METRICS = { sessions: "Séances", time: "De pratique", weeks: "Semaines tenues", favorite: "Sport le plus pratiqué" };
  const DEFAULT_METRICS = ["sessions", "time", "weeks"];
  const metricOwner = () => window.state?.user?.id || "discovery";
  const metricsKey = () => `titan_profile_metrics_v13_${metricOwner()}`;
  const validMetrics = value => Array.isArray(value) && value.length === 3 && new Set(value).size === 3
    && value.every(key => Object.hasOwn(METRICS, key));

  function metricChoices() {
    try {
      const choices = JSON.parse(localStorage.getItem(metricsKey()));
      if (validMetrics(choices)) return choices;
    } catch { /* storage may be unavailable */ }
    return DEFAULT_METRICS;
  }

  function passportStatsHtml() {
    const dna = P().dna(logs());
    const cadence = P().cadence(logs(), D().cadenceSettings());
    const values = {
      sessions: F().number(dna.sessions),
      time: F().hours(dna.minutes),
      weeks: F().number(cadence.lifetimeHeld),
      favorite: dna.topSports[0]?.label || "À découvrir",
    };
    return `<dl class="pf-passport-stats" aria-label="Mon sport en trois chiffres">${metricChoices().map(key =>
      `<div data-profile-metric="${key}"><dt>${METRICS[key]}</dt><dd>${esc(values[key])}</dd></div>`).join("")}</dl>`;
  }

  function identityHtml() {
    const choices = metricChoices();
    return `<section class="asc-section" id="identite"><div class="asc-section-head"><h2>Mon passeport</h2></div>
      <fieldset class="pf-metric-choices"><legend>Mes trois indicateurs</legend>
        <p class="asc-small asc-muted">Ces choix restent sur cet appareil, pour ce compte.</p>
        ${choices.map((key, slot) => `<label class="asc-field"><span>Indicateur ${slot + 1}</span>
          <select class="asc-input" data-profile-metric-slot="${slot}" data-profile-metric-owner="${esc(metricOwner())}">
            ${Object.entries(METRICS).filter(([id]) => id === key || !choices.includes(id)).map(([id, label]) =>
              `<option value="${id}"${id === key ? " selected" : ""}>${label}</option>`).join("")}
          </select></label>`).join("")}
      </fieldset></section>`;
  }

  const GROUP_ICONS = { identity: "user", sport: "run" };
  /* Les quatre rangées du Profil. Un réglage n'est jamais ici : la roue ouvre /reglages (L1, NAV-03). */
  function rangeesHtml() {
    const s = A()?.snapshot, mien = Boolean(s && !s.local && s.owner === window.state?.user?.id);
    const coach = window.titanShellNav?.estCoach?.(window.state?.user) === true;
    const plus = mien && s.plus === true;
    const rows = guest()
      ? [["shield", "Créer un compte", "/login?mode=signup&next=%2Faujourdhui"], ["lock", "J’ai déjà un compte", "/login?next=%2Faujourdhui"]]
      : [["shield", "Mon coach", "/coaching"], ...(coach ? [["group", "Espace coach", "/coaching?vue=coach"]] : []),
        ["sparkle", "Personnaliser", "/boutique", mien && Number.isFinite(s.credits) ? `${F().number(s.credits)} crédits` : ""],
        ["share", "Carte publique", "#public", card ? (card.enabled ? "Visible par lien" : "Désactivée") : ""],
        ["star", "TITAN+", plus ? "/boutique" : "/titan-plus", plus ? "Actif" : ""]];
    return `<nav class="asc-list pf-rangees" aria-label="Mon compte sportif">${rows.map(([glyph, label, href, valeur]) => `<a class="asc-row" href="${esc(href)}" data-profile-rangee="${esc(label)}"><span class="asc-row-icon">${icon(glyph)}</span><span class="asc-row-main"><span class="asc-row-title">${esc(label)}</span></span>${valeur ? `<span class="asc-small asc-muted">${esc(valeur)}</span>` : ""}${icon("chevron")}</a>`).join("")}</nav>`;
  }
  function profileGroup(id, title, subtitle, body, opened) {
    return `<details class="pf-passport-group" data-profile-group="${id}"${opened.has(id) ? " open" : ""}>
      <summary><i class="pf-group-icon" aria-hidden="true">${icon(GROUP_ICONS[id] || "dot")}</i><span><strong>${title}</strong><small>${subtitle}</small></span>${icon("chevron")}</summary>
      <div class="pf-group-body">${body}</div></details>`;
  }

  function publicHtml() {
    if (guest()) return "";
    if (!card) return `<section class="asc-section" id="public"><div class="asc-section-head"><h2>Profil public</h2></div><p class="asc-small asc-muted">${cardUnavailable ? "La carte d’athlète publique est momentanément indisponible." : !navigator.onLine ? "Disponible avec le réseau." : cardFailed || !window.titanClient ? "Profil public indisponible pour le moment. Réessaie plus tard." : "Chargement…"}</p>${cardUnavailable || cardFailed || !window.titanClient ? `<p class="asc-small asc-faint" data-profile-help="public">Toujours indisponible ? <a href="/service">Contacte l’Assistance</a>.</p>` : ""}</section>`;
    const url = card.slug ? `https://titan-app.fr/u/${card.slug}` : "";
    let qr = "";
    if (card.enabled && url && !window.qrcode) window.TitanCard?.loadQr().then((q) => q && render());
    if (card.enabled && url && window.qrcode) {
      const q = window.qrcode(0, "M");
      q.addData(url);
      q.make();
      qr = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    }
    return `<section class="asc-section" id="public"><div class="asc-section-head"><h2>Profil public</h2></div>
      <div class="pf-public" aria-busy="${Boolean(cardTask)}">
        <label class="pf-toggle"><input type="checkbox" role="switch" id="pf-card-enabled" data-card-enabled ${cardTask ? "disabled" : ""} ${card.enabled ? "checked" : ""}><span><strong>Une carte d’athlète accessible par lien</strong><small>Désactivée par défaut. Le lien est impossible à deviner ; pas de référencement dans les moteurs de recherche.</small></span></label>
        ${card.enabled ? `<div class="pf-public-share"><div class="pf-qr" role="img" aria-label="QR code de ton profil public">${qr}</div>
          <div class="asc-stack-sm"><input class="asc-input asc-num" readonly value="${esc(url)}" aria-label="Lien de ton profil public">
            <div class="asc-row-flex"><a class="asc-btn asc-btn-secondary asc-btn-sm" href="/u/${esc(card.slug)}" target="_blank" rel="noopener">${icon("eye")} Voir</a><button type="button" class="asc-btn asc-btn-ghost asc-btn-sm" data-card-copy>${icon("copy")} Copier</button><button type="button" class="asc-btn asc-btn-ghost asc-btn-sm" id="pf-card-relink" data-card-relink ${cardTask ? "disabled" : ""}>${icon("restore")} Nouveau lien</button></div></div></div>
        <fieldset class="pf-privacy"><legend class="seance-label">Ce que la carte montre</legend>${BLOCKS.map(([k, label, help]) => `<label class="pf-toggle"><input type="checkbox" role="switch" id="pf-card-show-${k}" data-card-show="${k}" ${cardTask ? "disabled" : ""} ${card.show?.[k] !== false ? "checked" : ""}><span><strong>${esc(label)}</strong>${help ? `<small>${esc(help)}</small>` : ""}</span></label>`).join("")}</fieldset>
        <p class="asc-small asc-faint">Jamais affichés : santé, poids, GPS, notes, dates et heures des séances, amis, guilde, e-mail.</p>` : ""}
      </div>${cardTask ? `<p class="asc-small asc-muted" role="status" data-card-progress>Enregistrement du profil public…</p>` : ""}</section>`;
  }

  const cardContextValid = context => bitsCurrent({ context });
  const cardMutationCurrent = job => cardTask === job && bitsCurrent(job);

  async function saveCard(enabled, show, relink = false, expected = bitsContext, focus = null) {
    if (cardTask || !card || !cardContextValid(expected)) return false;
    const job = { context: expected, focus };
    cardTask = job;
    render();
    try {
      const session = await readBitsSession(job);
      if (!cardMutationCurrent(job)) return false;
      const { data, error } = await expected.client.rpc("titan_public_card_save", { p_enabled: enabled, p_show: { ...(show || {}) }, p_new_link: relink })
        .setHeader("Authorization", `Bearer ${session.access_token}`);
      if (!cardMutationCurrent(job)) return false;
      if (error) throw error;
      await readBitsSession(job);
      if (!cardMutationCurrent(job)) return false;
      if (!data) throw new Error("PUBLIC_CARD_EMPTY_RESPONSE");
      card = data;
      window.TitanCard?.resetLink?.();
      return true;
    } catch (error) {
      if (cardMutationCurrent(job)) throw error;
      return false;
    } finally {
      // A response from A cannot release B's newer mutation or restore its old controls.
      if (cardTask === job) {
        const current = cardMutationCurrent(job);
        cardTask = null;
        if (current) {
          const restoreFocus = focus && document.activeElement === document.body;
          render();
          if (restoreFocus && document.activeElement === document.body) root.querySelector(focus)?.focus({ preventScroll: true });
        }
      }
    }
  }

  let bitsContext = null;
  let bitsTask = null;
  let cardFailed = false;
  const serverBitsContext = () => ({ owner: window.state?.user?.id, client: window.titanClient, epoch: window.titanAccountTransition?.epoch });
  const sameBitsContext = (a, b) => a && b && a.owner === b.owner && a.client === b.client && a.epoch === b.epoch;
  const bitsCurrent = job => job && job.context === bitsContext && sameBitsContext(job.context, serverBitsContext())
    && !window.titanAccountTransition?.active && !guest();

  function resetServerBits() {
    bitsContext = null;
    bitsTask = null;
    cardTask = null;
    cardConfirmation = null;
    card = null;
    titles = null;
    worn = null;
    wornTask = null;
    showcase = null;
    showcaseTask = null;
    pioneer = null;
    cardUnavailable = false;
    cardFailed = false;
  }

  function syncServerBits() {
    const next = serverBitsContext();
    if (!sameBitsContext(bitsContext, next)) {
      resetServerBits();
      bitsContext = next;
    }
  }

  async function readBitsSession(job) {
    const { data, error } = await job.context.client.auth.getSession();
    if (!bitsCurrent(job)) throw new Error("PROFILE_READ_CONTEXT_CHANGED");
    const session = data?.session;
    if (error || !session?.access_token || session.user?.id !== job.context.owner) throw new Error("PROFILE_READ_SESSION_CHANGED");
    return session;
  }

  async function loadServerBits() {
    if (bitsTask || card || cardUnavailable || guest() || !window.titanClient || !navigator.onLine || window.titanAccountTransition?.active) return;
    const job = { context: bitsContext };
    bitsTask = job;
    const within = p => {
      let timer;
      return Promise.race([p, new Promise((_, no) => { timer = setTimeout(() => no(new Error("timeout")), 8000); })]).finally(() => clearTimeout(timer));
    };
    try {
      const session = await readBitsSession(job);
      const rpc = name => within(job.context.client.rpc(name).setHeader("Authorization", `Bearer ${session.access_token}`));
      const [c, t] = await Promise.allSettled([rpc("titan_public_card_settings"), rpc("titan_expedition_titles")]);
      if (!bitsCurrent(job)) return;
      // The SDK can change session without a public transition while these reads are pending.
      await readBitsSession(job);
      const err = c.status === "fulfilled" ? c.value.error : c.reason;
      if (!err && c.value.data) card = c.value.data;
      else if (err?.code === "PGRST202" || /Could not find/.test(err?.message || "")) cardUnavailable = true;
      cardFailed = !card && !cardUnavailable;
      if (t.status === "fulfilled" && !t.value.error && Array.isArray(t.value.data)) titles = t.value.data;
      // The worn title is a separate, best-effort read on the same session: an older server simply shows no picker.
      try {
        const w = await within(job.context.client.rpc("titan_displayed_title").setHeader("Authorization", `Bearer ${session.access_token}`));
        if (!bitsCurrent(job)) return;
        await readBitsSession(job);
        if (bitsCurrent(job) && !w.error && w.data && typeof w.data === "object") worn = { key: w.data.key || null, label: w.data.label || null };
      } catch {}
      // The showcase is another best-effort read (V11-23): an older server simply shows no picker.
      try {
        const v = await within(job.context.client.rpc("titan_showcase_v1").setHeader("Authorization", `Bearer ${session.access_token}`));
        if (!bitsCurrent(job)) return;
        await readBitsSession(job);
        if (bitsCurrent(job) && !v.error && Array.isArray(v.data)) showcase = v.data.filter((x) => x && typeof x.key === "string").map((x) => ({ key: x.key, label: x.label || null }));
      } catch {}
      // The Pionnier badge (V11-60) is another best-effort read: an older server simply shows none.
      try {
        const v = await within(job.context.client.rpc("titan_pioneer_v1").setHeader("Authorization", `Bearer ${session.access_token}`));
        if (!bitsCurrent(job)) return;
        await readBitsSession(job);
        if (bitsCurrent(job) && !v.error && v.data && typeof v.data === "object") pioneer = v.data.granted === true ? { cohort: String(v.data.cohort || "").slice(0, 40) } : { cohort: null };
      } catch {}
    } catch {
      if (bitsCurrent(job)) cardFailed = true;
    } finally {
      // An old account's finally cannot release the next account's reads or repaint its state.
      if (bitsTask === job) {
        bitsTask = null;
        if (bitsCurrent(job)) render();
      }
    }
  }

  function dnaCard() {
    const d = P().dna(logs());
    window.TitanCard.open({
      kind: "dna",
      eyebrow: `ADN sportif · ${D().progression().rank.name}`,
      title: "Mon ADN sportif",
      families: d.families.map((f) => ({ id: f.id, label: f.label, share: f.share })),
      stats: [["Séances", F().number(d.sessions)], ["Temps", F().hours(d.minutes)], ["Semaines", F().number(d.activeWeeks)]],
      detail: d.topSports.length ? `Mes piliers : ${d.topSports.map((x) => x.label).join(", ")}.` : "",
      name: window.TitanCard.userName(),
      filename: "titan-adn",
    }).catch(() => window.titanShell.toast({ type: "warn", message: "L’image n’a pas pu être créée." }));
  }

  function revealSection(hash, scroll = false) {
    if (!hash?.startsWith("#") || !root) return;
    const target = document.getElementById(hash.slice(1));
    if (!target || !root.contains(target)) return;
    for (let group = target.closest("details"); group; group = group.parentElement.closest("details")) group.open = true;
    if (scroll) target.scrollIntoView();
  }

  /* Where a focused control without an id sits in the profile: its tag and stable attributes, its rank among the controls that share
     them, and the start of its label. Enough to find the same control in the redrawn page, and to give up if the page changed. */
  function focusPlace(el) {
    const stable = [...el.attributes].filter(a => a.name.startsWith("data-") || ["href", "name", "type", "role", "aria-label"].includes(a.name));
    const selector = el.tagName.toLowerCase() + stable.map(a => `[${a.name}="${a.value.replace(/["\\]/g, "\\$&")}"]`).join("");
    try {
      const index = [...root.querySelectorAll(selector)].indexOf(el);
      return index < 0 ? null : { selector, index, text: el.textContent.trim().slice(0, 60) };
    } catch (_) { return null; }
  }

  /* B2 R-18: the profile is drawn again on every history, queue, adventure and account event (about ten times while it loads). The
     redraw now changes only what differs from the page on screen: a node whose markup is identical stays the same node, so a link
     being read, measured or focused is never swapped under the reader. A form control whose state differs from its markup (a switch
     a failed save must put back) is still redrawn from the markup, as before. */
  const CONTROL = "input, select, textarea";
  function dirty(el) {
    if (el.nodeType !== 1) return false;
    const controls = el.matches(CONTROL) ? [el] : [...el.querySelectorAll(CONTROL)];
    return controls.some((c) => c.tagName === "SELECT" ? [...c.options].some((o) => o.selected !== o.defaultSelected)
      : c.type === "checkbox" || c.type === "radio" ? c.checked !== c.defaultChecked : c.value !== c.defaultValue);
  }
  function sameShell(a, b) {
    if (a.nodeType !== 1 || b.nodeType !== 1 || a.tagName !== b.tagName || a.matches(CONTROL) || a.attributes.length !== b.attributes.length) return false;
    for (const { name, value } of a.attributes) if (b.getAttribute(name) !== value) return false;
    return true;
  }
  function patchChildren(current, next) {
    const before = [...current.childNodes], after = [...next.childNodes];
    if (before.length !== after.length) return current.replaceChildren(...after);
    before.forEach((node, i) => {
      const wanted = after[i];
      if (node.isEqualNode(wanted) && !dirty(node)) return;
      if (node.nodeType === 3 && wanted.nodeType === 3) { node.nodeValue = wanted.nodeValue; return; }
      if (sameShell(node, wanted)) return patchChildren(node, wanted);
      node.replaceWith(wanted);
    });
  }
  function paint(html) {
    const template = document.createElement("template");
    template.innerHTML = html;
    patchChildren(root, template.content);
  }

  function render() {
    if (!root) return;
    // Capture focus at render time so a late avatar response cannot reclaim it.
    const focused = root.contains(document.activeElement) ? document.activeElement.closest('[role="radio"]') : null;
    const attribute = focused?.hasAttribute("data-avatar") ? "data-avatar" : null;
    const value = attribute ? focused.getAttribute(attribute) : null;
    const opened = new Set([...root.querySelectorAll("[data-profile-group][open]")].map(group => group.dataset.profileGroup));
    // Any other focused control of the profile (a link, a button, a section heading reached with Tab) is found again after the redraw:
    // a save that completes in the background must not send the keyboard back to the top of the page.
    const place = !attribute && root.contains(document.activeElement) && !document.activeElement.id ? focusPlace(document.activeElement) : null;
    // Short on purpose: identity, three figures, the programme, one line each for what was earned, then the groups. What Progrès
    // and Aventure already show is one tap away, not repeated; the career milestones live in « Mon identité ».
    B().preserveFocus(() => paint(`${heroHtml()}
      <div class="pf-body">${passportStatsHtml()}
      ${sportsHtml()}
      ${earnedHtml()}
      ${rangeesHtml()}
      <div class="pf-groups">
      ${profileGroup("identity", "Mon identité", "Personnage, titres, collection, jalons et profil public", `${identityHtml()}${avatarHtml()}<div data-profile-career></div>${collectionHtml()}${publicHtml()}`, opened)}
      ${profileGroup("sport", "Mon sport", "Favoris, objectifs et historique", `<nav class="pf-sport-links" aria-label="Mon sport"><a class="asc-btn asc-btn-secondary" href="/objectifs">Mes objectifs</a><a class="asc-btn asc-btn-secondary" href="/journal">Mon historique</a></nav>${masteryHtml()}${dnaHtml()}`, opened)}
      </div></div>`));
    window.TitanJourneyPanel?.mount(root.querySelector("[data-profile-career]"), "career");
    if (attribute && document.activeElement === document.body) {
      const next = [...root.querySelectorAll(`[role="radio"][${attribute}]`)].find(radio => radio.getAttribute(attribute) === value && radio.getAttribute("aria-disabled") !== "true");
      if (next) {
        next.closest('[role="radiogroup"]').querySelectorAll('[role="radio"]').forEach(radio => { radio.tabIndex = radio === next ? 0 : -1; });
        next.focus({ preventScroll: true });
      }
    }
    if (place && document.activeElement === document.body) {
      const again = root.querySelectorAll(place.selector)[place.index];
      if (again && again.textContent.trim().slice(0, 60) === place.text) again.focus({ preventScroll: true });
    }
    root.setAttribute("aria-busy", "false");
    if (location.hash && !root.dataset.scrolled) {
      root.dataset.scrolled = "1";
      revealSection(location.hash, true);
    }
  }

  const avatarContextCurrent = task => task && task.owner === window.state?.user?.id && task.client === window.titanClient
    && task.epoch === window.titanAccountTransition?.epoch && !window.titanAccountTransition?.active;

  async function selectAvatar(avatar) {
    if (avatarTask && !avatarContextCurrent(avatarTask)) avatarTask = null;
    if (window.titanAccountTransition?.active) return;
    if (avatarTask) {
      avatarTask.next = avatar;
      return;
    }
    const task = { owner: window.state?.user?.id, client: window.titanClient, epoch: window.titanAccountTransition?.epoch, next: avatar };
    avatarTask = task;
    try {
      // Keep the latest choice while one mutation is pending; the next action
      // then uses the confirmed revision through the existing adventure engine.
      while (task.next && avatarTask === task && avatarContextCurrent(task)) {
        const next = task.next;
        task.next = null;
        try {
          await A().action("avatar", { avatar: next });
          if (avatarTask !== task || !avatarContextCurrent(task)) return;
          window.titanShell.refresh();
          render();
        } catch (err) {
          if (avatarTask !== task || !avatarContextCurrent(task)) return;
          window.titanShell.toast({ type: "warn", message: A().message(err) });
        }
      }
    } finally {
      if (avatarTask === task) avatarTask = null;
    }
  }

  function onRadioKey(e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) return;
    const radio = e.target.closest('[role="radio"][data-avatar]');
    if (!radio || !root.contains(radio)) return;
    e.preventDefault();
    if (radio.disabled || radio.getAttribute("aria-disabled") === "true") return;
    if (e.key === " ") {
      if (radio.getAttribute("aria-checked") !== "true" || (radio.dataset.avatar && avatarContextCurrent(avatarTask))) radio.click();
      return;
    }
    const group = radio.closest('[role="radiogroup"]');
    const radios = [...group.querySelectorAll('[role="radio"]')].filter(button => !button.disabled && button.getAttribute("aria-disabled") !== "true");
    const direction = ["ArrowRight", "ArrowDown"].includes(e.key) ? 1 : -1;
    const next = radios[(radios.indexOf(radio) + direction + radios.length) % radios.length];
    group.querySelectorAll('[role="radio"]').forEach(button => { button.tabIndex = button === next ? 0 : -1; });
    next.focus();
    if (next.getAttribute("aria-checked") !== "true" || (next.dataset.avatar && avatarContextCurrent(avatarTask))) next.click();
  }

  function onRadioExit(e) {
    const group = e.target.closest('[role="radiogroup"]');
    if (!group || !root.contains(group) || group.contains(e.relatedTarget)) return;
    const radios = [...group.querySelectorAll('[role="radio"]')];
    const enabled = radios.filter(radio => !radio.disabled && radio.getAttribute("aria-disabled") !== "true");
    const entry = enabled.find(radio => radio.getAttribute("aria-checked") === "true") || enabled[0];
    radios.forEach(radio => { radio.tabIndex = radio === entry ? 0 : -1; });
  }

  function onClick(e) {
    const anchor = e.target.closest('a[href^="#"]');
    if (anchor) revealSection(anchor.getAttribute("href"));
    if (masteryNavigation.handle(e)) return renderMastery();
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.avatar) {
      if (b.getAttribute("aria-disabled") === "true") return window.titanShell.toast({ type: "info", title: "Personnage verrouillé", message: "Il se débloque avec les niveaux, jamais avec un achat." });
      return selectAvatar(b.dataset.avatar);
    }
    if (b.hasAttribute("data-mastery-help")) {
      const body = `<p class="asc-small asc-muted">La maîtrise demande du temps <strong>et</strong> de la régularité : les deux seuils doivent être atteints. Toutes les séances comptent, même historiques : elle décrit ton expérience, elle ne rapporte rien.</p><table class="pf-table"><thead><tr><th>Palier</th><th>Heures</th><th>Semaines</th></tr></thead><tbody>${P()
        .MASTERY.map((m) => `<tr><td>${m.level}. ${esc(m.name)}</td><td class="asc-num">${m.hours}</td><td class="asc-num">${m.weeks}</td></tr>`)
        .join("")}</tbody></table>`;
      return window.titanShell.sheet({ title: "Les paliers de maîtrise", eyebrow: "Maîtrise", body });
    }
    if (b.hasAttribute("data-dna-card")) return dnaCard();
    if (b.hasAttribute("data-endurance-card")) return enduranceCard();
    if (b.hasAttribute("data-card-copy"))
      return (navigator.clipboard?.writeText(`https://titan-app.fr/u/${card.slug}`) || Promise.reject()).then(
        () => window.titanShell.toast({ type: "ok", title: "Lien copié" }),
        () => window.titanShell.toast({ type: "warn", message: "Copie impossible : sélectionne le lien pour le copier." }),
      );
    if (b.hasAttribute("data-card-relink")) {
      if (cardTask || !card || !cardContextValid(bitsContext) || (cardConfirmation && bitsCurrent(cardConfirmation))) return;
      const confirmation = { context: bitsContext };
      cardConfirmation = confirmation;
      return window.titanShell.confirm({
        title: "Créer un nouveau lien ?",
        message: "L’ancien lien et les QR codes déjà partagés cesseront de fonctionner.",
        confirmLabel: "Nouveau lien",
        action: async () => {
          if (cardTask) throw new Error("Une modification est déjà en cours. Réessaie après sa confirmation.");
          try {
            const applied = await saveCard(null, null, true, confirmation.context);
            if (!applied) throw new Error("PUBLIC_CARD_CONTEXT_CHANGED");
          } catch (error) {
            throw new Error(error?.message === "PUBLIC_CARD_CONTEXT_CHANGED"
              ? "Le compte a changé. Ferme cette fenêtre, puis réessaie."
              : "Le changement de lien n’a pas pu être confirmé. Vérifie ton compte et ta connexion.");
          }
        },
      }).finally(() => { if (cardConfirmation === confirmation) cardConfirmation = null; });
    }
    if (b.dataset.showcaseToggle !== undefined) {
      return toggleShowcase(b.dataset.showcaseToggle)
        .catch((err) => {
          const m = String(err?.message || "");
          window.titanShell.toast({ type: "warn", message: m.includes("RATE_LIMITED") ? "Trop de changements de vitrine. Réessaie dans une heure." : m.includes("NOT_EARNED") ? "Cette distinction n’est pas encore gagnée." : "La vitrine n’a pas pu être modifiée. Réessaie." });
        });
    }
    if (b.dataset.wearTitle !== undefined) {
      const key = b.dataset.wearTitle;
      return wearTitle(key)
        .then(applied => applied && window.titanShell.toast({ type: "ok", title: key ? "Titre porté" : "Titre retiré", message: key ? `« ${wornName() || "Titre"} » apparaît sur ton profil.` : "Ton profil n’affiche plus de titre." }))
        .catch(err => {
          const m = String(err?.message || "");
          window.titanShell.toast({ type: "warn", message: m.includes("RATE_LIMITED") ? "Trop de changements de titre. Réessaie dans une heure." : m.includes("NOT_EARNED") ? "Ce titre n’est pas encore gagné." : err?.code === "PGRST202" || m.includes("Could not find") ? "Les titres sont momentanément indisponibles." : "Modification non confirmée. Vérifie ta connexion, puis réessaie." });
        });
    }
  }

  function onChange(e) {
    if (masteryNavigation.handle(e)) return renderMastery();
    const t = e.target;
    if (t.matches("[data-profile-metric-slot]")) {
      if (window.titanAccountTransition?.active || t.dataset.profileMetricOwner !== metricOwner()) return;
      const slot = Number(t.dataset.profileMetricSlot);
      const next = metricChoices().map((key, i) => i === slot ? t.value : key);
      if (!validMetrics(next)) return;
      try {
        localStorage.setItem(metricsKey(), JSON.stringify(next));
        render();
        root.querySelector(`[data-profile-metric-slot="${slot}"]`)?.focus({ preventScroll: true });
      } catch {
        window.titanShell.toast({ type: "warn", message: "Choix non enregistré. Réessaie avant de quitter cette page." });
      }
      return;
    }
    if (t.matches("[data-card-enabled]") || t.dataset.cardShow) {
      if (cardTask || !card || !cardContextValid(bitsContext)) { render(); return; }
      const context = bitsContext;
      const enabled = t.matches("[data-card-enabled]") ? t.checked : null;
      const show = t.dataset.cardShow ? { [t.dataset.cardShow]: t.checked } : {};
      const focus = enabled !== null ? "[data-card-enabled]" : `[data-card-show="${t.dataset.cardShow}"]`;
      return saveCard(enabled, show, false, context, focus)
        .then(applied => applied && cardContextValid(context) && enabled !== null && window.titanShell.toast({ type: "ok", title: enabled ? "Profil public activé" : "Profil public désactivé", message: enabled ? "Seuls ceux qui ont le lien peuvent le voir." : "Le lien ne mène plus nulle part." }))
        .catch(err => {
          if (!cardContextValid(context)) return;
          const m = String(err?.message || "");
          window.titanShell.toast({ type: "warn", message: err?.code === "PGRST202" || m.includes("Could not find") ? "Le profil public est momentanément indisponible." : "Modification non confirmée. Vérifie ta connexion, puis réessaie." });
        });
    }
  }

  let booted = false;
  function start() {
    root = document.getElementById("profil");
    if (!root || !window.state?.user || !window.TitanSports || !B()) return;
    syncServerBits();
    if (avatarTask && !avatarContextCurrent(avatarTask)) avatarTask = null;
    if (!booted) {
      booted = true;
      SP().ensure();
      masteryNavigation = B().create("mastery", { defaultSort: "mastery", sorts: [["mastery", "Maîtrise la plus élevée"], ["alphabetical", "Nom A–Z"], ["recent", "Pratique la plus récente"]] });
      root.addEventListener("click", onClick);
      root.addEventListener("keydown", onRadioKey);
      root.addEventListener("focusout", onRadioExit);
      root.addEventListener("change", onChange);
      root.addEventListener("input", (e) => { if (masteryNavigation.handle(e)) renderMastery(); });
      A()?.refresh?.();
    }
    render();
    loadServerBits();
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
  ["titan:account-changed", "titan:history-updated", "titan:adventure-updated", "titan:pending-changed"].forEach((ev) => window.addEventListener(ev, queue));
  window.addEventListener("hashchange", () => revealSection(location.hash, true));
  window.addEventListener("titan:account-changing", () => { avatarTask = null; resetServerBits(); render(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0));
  else setTimeout(start, 0);
})();
