/* TITAN · Le Camp de base : ce que les séances en direct rebâtissent. Il vivait dans la page des séances en direct ; il garde son
   adresse (/seance-live?vue=camp), ses règles et son serveur jusqu'au Carnet (lot L6). La séance elle-même est dans en-direct.js.
   Ce fichier relance aussi les règlements restés en attente (titan_live_settle_v1) et dit ce qu'ils ont rapporté. */
(function () {
  "use strict";
  const esc = (s) => window.titanEsc ? window.titanEsc(s) : String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const V = () => window.TitanLiveVoies;
  const W = () => window.TitanLiveWorld;
  const owner = () => window.state?.user?.id || null;
  const settleKey = () => `titan_live_settle_v1:${owner()}`;
  const flagOn = () => window.titanFlags?.enabled?.("screens.live", false) === true;
  const ici = () => new URLSearchParams(location.search).get("vue") === "camp";

  let consequences = null, root = null, world = null, worldError = null, booted = false;
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch { return d; } };
  const write = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full */ } };

  /* ---------------- settlement and world ---------------- */
  async function flushSettlements() {
    const client = window.titanClient;
    if (!client || !owner() || String(owner()).startsWith("guest_")) return;
    const list = read(settleKey(), []);
    const keep = [];
    for (const p of list.slice(0, 10)) {
      try {
        const { data, error } = await client.rpc("titan_live_settle_v1", { p_event: p.eventId });
        // Any error (offline, expired session, LIVE switched off for a while…) keeps the entry: only a final server answer drops it,
        // and the 3-day window below bounds the retries. Dropping on error lost the world reward of a session recorded offline.
        if (error) { keep.push(p); continue; }
        if (data?.status === "held") keep.push(p);
        else if (data?.status === "settled" && !data.replay) window.showNotification?.("success", "Le monde a réagi", `+${data.essenceAmount} ${V().ESSENCES[data.essence]?.label || ""} · +${data.eclats} éclats`);
      } catch { keep.push(p); }
    }
    write(settleKey(), [...keep, ...list.slice(10)].filter((p) => Date.now() - p.addedAt < 3 * 86400000));
  }
  /* V1.5.2: the Camp is the return point of the Vallée. What the Veilleur's outcome opened is read from the adventure server,
     never from the LIVE world: it needs no coin, no find and no live session. */
  async function loadConsequences() {
    try { consequences = await window.TitanConsequencePanel?.load({ fresh: true }) || null; } catch { consequences = null; }
  }
  async function loadWorld() {
    if (!window.titanClient || !owner() || String(owner()).startsWith("guest_")) { worldError = "Le Camp de base demande un compte. Connecte-toi pour le retrouver."; render(); return; }
    void loadConsequences().then(() => { render(); });
    try {
      const { data, error } = await window.titanClient.rpc("titan_live_world_v1");
      if (error) throw error;
      world = data; worldError = null;
    } catch (e) { worldError = e?.message || "Camp indisponible"; }
    render();
  }
  async function buildOne(id) {
    try {
      const { data, error } = await window.titanClient.rpc("titan_live_build_v1", { p_building: id });
      if (error) throw error;
      world = data;
      window.showNotification?.("success", "Le camp s’agrandit", W().BUILDINGS[id].name);
    } catch (e) {
      window.showNotification?.("warn", "Construction impossible", /LIVE_NOT_ENOUGH/.test(e?.message || "") ? "Il manque des ressources : chaque séance en direct en rapporte." : "Réessaie dans un instant.");
    }
    render();
  }

  /* ---------------- rendering ---------------- */
  function render() {
    if (root && flagOn()) { root.dataset.state = "camp"; root.innerHTML = campHtml(); }
  }
  const stage = (svg, copy, attrs = "") => `<div class="live-stage"${attrs}>${svg}<div class="live-stage-copy">${copy}</div></div>`;
  /** The foot of the ascent. Geometry from the shared core (js/core/live-scene.js), colours from Ascension tokens. */
  function sceneSvg(v, c, ended = false, decorative = false) {
    const s = window.TitanLiveScene.scene({ beats: v.beats, planCount: v.planCount, echoBeats: v.echo ? v.echo.beats : null,
      goalRatio: v.goal ? v.goal.ratio : null, elan: v.elan, seed: c.sport, ended });
    const label = decorative ? "" : v.label;
    const t = s.traveller;
    return `<svg class="live-scene" data-family="${esc(c.family)}" viewBox="0 0 ${s.width} ${s.height}" ${decorative ? 'aria-hidden="true"' : `role="img" aria-label="${esc(label)}"`}>
      <defs><linearGradient id="live-sky" x1="0" y1="0" x2="0" y2="1"><stop class="live-sky-top" offset="0"/><stop class="live-sky-low" offset="1"/></linearGradient></defs>
      <rect class="live-sky" width="${s.width}" height="${s.height}"/>
      ${s.stars.map((p) => `<circle class="live-star" cx="${p.x}" cy="${p.y}" r="${p.r}"/>`).join("")}
      <circle class="live-disc-halo" cx="${s.sky.x}" cy="${s.sky.y}" r="${s.sky.r + 7}"/><circle class="live-disc" cx="${s.sky.x}" cy="${s.sky.y}" r="${s.sky.r}"/>
      ${s.ridges.map((d, i) => `<path class="live-ridge r${i + 1}" d="${d}"/>`).join("")}
      <path class="live-path" d="${s.trail}"/>${s.done ? `<path class="live-path-done" d="${s.done}"/>` : ""}
      <g class="live-summit${s.summit.reached ? " reached" : ""}"><path d="M${s.summit.x} ${s.summit.y} v-22"/><path class="live-flag" d="M${s.summit.x} ${s.summit.y - 22} l13 5 l-13 5 z"/></g>
      ${s.nodes.map((n) => `<circle class="live-node${n.lit ? " on" : ""}${n.next ? " next" : ""}" cx="${n.x}" cy="${n.y}" r="${n.lit ? 5 : n.next ? 4.5 : 3.2}"/>`).join("")}
      ${s.echo ? `<circle class="live-echo" cx="${s.echo.x}" cy="${s.echo.y}" r="10"/>` : ""}
      <path class="live-camp" d="M${s.camp.x - 7} ${s.camp.y + 4} l7 -11 l7 11 z"/>
      <g class="live-traveller"><circle cx="${t.x}" cy="${t.y}" r="9"/>${t.x === s.summit.x && t.y === s.summit.y ? "" : `<path d="M${t.x - 6} ${t.y - 13} l6 -6 l6 6"/><path class="second" d="M${t.x - 6} ${t.y - 20} l6 -6 l6 6"/>`}</g>
    </svg>`;
  }

  const retourHtml = () => window.TitanConsequencePanel?.campHtml(consequences) || "";
  function campHtml() {
    // The Camp is the foot of the same ascent: while it loads or when it cannot be read, the scene stays and says so.
    const campScene = (beats) => sceneSvg({ beats, planCount: 10, echo: null, goal: null, elan: { value: 0, max: 90 }, label: `La Cordée : ${beats} chapitre${beats > 1 ? "s" : ""} sur 10` }, { sport: "camp", family: "mobilite", voieName: "Le Camp de base" });
    if (worldError) return `<section class="live-flow live-campv">${stage(campScene(0), `<p class="asc-eyebrow cy">Le Camp de base</p><h1 class="asc-h1">Le camp ne répond pas</h1>`)}
      <div class="sig-empty"><h3>Rien n’est perdu</h3><p>${esc(/compte/.test(worldError) ? worldError : "Le Camp de base n’a pas pu être lu. Tes séances et ce que tu as bâti sont conservés.")}</p><button type="button" class="asc-btn asc-btn-secondary" data-act="reload-world">Réessayer</button></div>${retourHtml()}</section>`;
    if (!world) return `<section class="live-flow live-campv" aria-busy="true">${stage(campScene(0), `<p class="asc-eyebrow cy">Le Camp de base</p><h1 class="asc-h1">Le camp se prépare…</h1>`)}<div class="asc-skeleton live-skeleton"></div></section>`;
    const w = world;
    const cordee = W().cordee({ days: w.days, voies: w.distinctVoies });
    const res = [["Éclats", w.wallet.eclats, "eclats"], ...Object.values(V().ESSENCES).map((e) => [e.label, w.wallet.essences[e.id] || 0, e.family])];
    const pips = (n, of) => Array.from({ length: of }, (_, i) => `<i${i < n ? ' class="on"' : ""}></i>`).join("");
    return `<section class="live-flow live-campv">
      ${stage(campScene(cordee.unlocked), `<p class="asc-eyebrow cy">Le Camp de base</p><h1 class="asc-h1">${esc(cordee.unlocked ? cordee.chapters[cordee.chapters.length - 1].title : "Le camp sous la neige")}</h1>`)}
      <p class="live-signature">Tes séances en direct retressent la Cordée. Rien ne s’achète, rien ne se perd.</p>
      ${retourHtml()}
      <div class="live-res">${res.map(([l, n, f]) => `<div class="live-res-item" data-family="${esc(f)}"><span class="asc-small asc-muted">${esc(l)}</span><strong class="asc-num">${Number(n)}</strong></div>`).join("")}</div>
      <div class="live-camp-cols">
        <div class="live-block live-horizon"><h2 class="asc-h3">Ce qui vient</h2>${W().horizon(w).map((h) => `<div class="live-next${h.ready ? " ready" : ""}"><strong>${esc(h.title)}</strong><span class="asc-small asc-muted">${esc(h.text)}</span>${h.ready ? `<span class="sig-state is-worn">Prêt</span>` : ""}</div>`).join("")}<p class="asc-small asc-muted">Rien n’expire : ces repères avancent quand tu reviens, à ton rythme.</p></div>
        <div class="live-block"><h2 class="asc-h3">La Cordée · ${cordee.unlocked} / ${cordee.of}</h2>${cordee.chapters.length ? `<ol class="live-chapters" reversed>${cordee.chapters.slice().reverse().map((ch) => `<li class="live-chapter"><span class="live-chapter-n asc-num" aria-hidden="true">${ch.index}</span><div><strong><span class="sr-only">${ch.index}. </span>${esc(ch.title)}</strong><p class="asc-small asc-muted">${esc(ch.text)}</p></div></li>`).join("")}</ol>` : `<p class="asc-muted">Ta première séance en direct déblaie le seuil du camp.</p>`}</div>
      </div>
      <div class="live-block"><h2 class="asc-h3">Bâtiments</h2><div class="live-buildings">${Object.values(W().BUILDINGS).map((b) => {
        const level = w.buildings[b.id] || 0;
        const plan = W().buildPlan(b.id, level, w.wallet);
        const cost = plan ? `${plan.useEssence ? `${plan.useEssence} ${esc(V().ESSENCES[plan.essence]?.label || "")}` : ""}${plan.useEssence && plan.useEclats ? " + " : ""}${plan.useEclats ? `${plan.useEclats} éclats` : ""}` : "";
        // A level that cannot be paid yet is said as a sentence: no button that does nothing.
        return `<div class="sig-plate live-building${plan?.affordable ? " is-relief" : ""}" data-slot="camp/${esc(b.id)}-${level}"><div class="live-building-head"><strong>${esc(b.name)}</strong><span class="sig-state${level ? " is-owned" : " is-locked"}">${esc(W().LEVEL_NAMES[level])}</span></div>
          <span class="live-levels" role="img" aria-label="Niveau ${level} sur ${W().MAX_LEVEL}">${pips(level, W().MAX_LEVEL)}</span>
          <p class="asc-small asc-muted">${esc(b.text)}</p>
          ${!plan ? `<p class="asc-small">Niveau maximal</p>` : plan.affordable ? `<button type="button" class="asc-btn asc-btn-primary" data-act="build" data-v="${esc(b.id)}">Rebâtir · ${cost}</button>` : `<p class="asc-small live-cost">Niveau « ${esc(W().LEVEL_NAMES[level + 1])} » : ${cost}. Pas encore réunis.</p>`}</div>`;
      }).join("")}</div></div>
      <div class="live-block"><h2 class="asc-h3">Les Marches</h2><div class="live-marches">${Object.keys(V().VOIES).map((id) => { const r = W().region(id, w.voies[id]); if (!r.lands) return ""; const arc = W().arc(id, w.voies[id]); return `<div class="live-marche"><div class="live-building-head"><strong>${esc(r.name)}</strong><span class="asc-small asc-muted asc-num">${r.lands} / ${r.of} terres</span></div><span class="live-levels" aria-hidden="true">${pips(r.lands, r.of)}</span><p class="asc-small asc-muted">${esc(arc[arc.length - 1]?.text || "")}</p>${r.guardianReady ? `<p class="asc-small"><span class="sig-state is-rare">${esc(r.guardian)} t’attend</span></p>` : ""}</div>`; }).join("") || `<p class="asc-muted">Chaque sport pratiqué en direct révèle sa région.</p>`}</div></div>
      <div class="live-block"><h2 class="asc-h3">Trouvailles · ${w.collection.length}</h2><div class="live-finds-row">${w.collection.map((k) => { const [vo, i] = k.split(":"); const f = W().FINDS[vo]?.[Number(i)]; return f ? `<span class="sig-state${Number(i) >= 4 ? " is-rare" : ""}">${esc(f[0])}${Number(i) >= 4 ? " · rare" : ""}</span>` : ""; }).join("") || `<p class="asc-muted">Les trouvailles apparaissent au fil des séances. Explorer en montre un peu plus.</p>`}</div></div>
    </section>`;
  }

  function onClick(e) {
    const b = e.target.closest("[data-act]");
    if (!b || b.disabled) return;
    if (b.dataset.act === "build") void buildOne(b.dataset.v);
    if (b.dataset.act === "reload-world") { world = null; worldError = null; render(); void loadWorld(); }
    if (!root.contains(document.activeElement)) root.querySelector(`[data-act="${CSS.escape(b.dataset.act)}"]`)?.focus({ preventScroll: true });
  }

  function boot() {
    if (booted || !window.state?.user || !flagOn()) return;
    booted = true;
    if (!ici()) return void flushSettlements();
    window.TitanSports.ensure();
    root = document.getElementById("live");
    if (!root) return;
    root.hidden = false;
    root.addEventListener("click", onClick);
    render();
    void flushSettlements().then(loadWorld);
  }

  window.addEventListener("titan:flags-updated", () => { if (booted) render(); else boot(); });
  window.addEventListener("titan:account-changing", () => { world = null; worldError = null; consequences = null; booted = false; if (root) root.innerHTML = '<p class="asc-small asc-muted" role="status">Synchronisation du compte…</p>'; });
  window.addEventListener("titan:account-changed", boot);
  window.addEventListener("titan:history-updated", boot);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(boot, 0));
  else setTimeout(boot, 0);
})();
