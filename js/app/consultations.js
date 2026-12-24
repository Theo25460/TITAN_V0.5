/* « Voter pour la suite » (V11-57 : COM-F3, COM-F4 ; L7 : dans l'Aide). Un vote est une préférence, jamais une promesse : ni récompense, ni
   classement, ni date. Le résultat d'un vote s'affiche seulement après sa clôture. Visible seulement si le drapeau serveur
   screens.consultations est ouvert, pour un compte connecté. Chaque réponse est appliquée seulement si le compte, le client et l'époque sont
   encore ceux qui ont demandé.
   Deux endroits : l'Aide, quand la personne ouvre la rangée (js/app/assistance.js appelle monter) ; et, tant qu'elle existe, la zone #consultations
   de la Communauté, qui se remplit seule. */
(function () {
  "use strict";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const FLAG = "screens.consultations";
  const STATUS = { doing: "En chantier", planned: "Planifié", study: "À l’étude", wish: "Souhaité", shipped: "Livré" };
  const ORDER = ["doing", "planned", "study", "wish", "shipped"];
  const PANNE = "Les votes ne répondent pas. Réessaie dans un instant.";
  const MESSAGES = {
    NOT_ELIGIBLE: "Les votes s’ouvrent un jour après la création du compte.",
    VOTE_LIMIT_5: "Tu soutiens déjà cinq idées. Retires-en une pour en choisir une autre.",
    POLL_CLOSED: "Ce vote est terminé.",
    POLL_NOT_OPEN: "Ce vote n’est pas encore ouvert.",
    ITEM_SHIPPED: "Cette idée est déjà livrée.",
    RATE_LIMITED: "Beaucoup de votes en peu de temps. Réessaie dans un instant.",
  };

  let polls = null, roadmap = null, owner = null, flight = null, missing = false, busy = null, notice = "", failed = false;
  let root = null, aide = null; // aide : { compte, client } quand la page est l'Aide
  let link = null, epoch = 0, deconnecte = false;

  const context = () => aide ? { owner: deconnecte ? null : aide.compte, client: link, epoch }
    : { owner: window.state?.user?.id || null, client: window.titanClient || null, epoch: window.titanAccountTransition?.epoch };
  const same = (a, b) => a && b && a.owner === b.owner && a.client === b.client && a.epoch === b.epoch && !window.titanAccountTransition?.active;
  const guest = () => !context().owner || String(context().owner).startsWith("guest_");
  const on = () => !guest() && (Boolean(aide) || window.titanFlags?.enabled?.(FLAG, false) === true);

  function reset() { polls = null; roadmap = null; flight = null; missing = false; busy = null; notice = ""; failed = false; }
  function sync() {
    const id = guest() ? null : context().owner;
    if (id !== owner) { owner = id; reset(); }
  }
  const failure = (error) => MESSAGES[Object.keys(MESSAGES).find((k) => String(error?.message || "").includes(k))] || PANNE;

  /** L'Aide : la bibliothèque et la session, une fois, quand la personne ouvre les votes. */
  async function connecter() {
    if (link) return;
    const client = await aide.client();
    if (!client?.auth) throw Error("CLIENT");
    const { data } = await client.auth.getSession();
    if (data?.session?.user?.id !== aide.compte) deconnecte = true;
    link = client;
    client.auth.onAuthStateChange?.((event, session) => {
      const id = event === "SIGNED_OUT" ? null : session?.user?.id || null;
      if (id === aide.compte && !deconnecte) return;
      epoch++; deconnecte = true; owner = null; reset(); render();
    });
  }

  async function refresh() {
    if (flight) return flight;
    if (aide && !link) {
      flight = connecter().then(() => { flight = null; failed = false; return refresh(); }, () => { flight = null; failed = true; render(); });
      render();
      return flight;
    }
    sync();
    if (!root || guest() || missing || !on()) return render();
    if (!navigator.onLine) { failed = !polls && !roadmap; return render(); }
    const ask = context();
    flight = (async () => {
      try {
        const [p, r] = await Promise.all([ask.client.rpc("titan_polls_v1"), ask.client.rpc("titan_roadmap_v1")]);
        if (!same(ask, context())) return;
        const absent = (e) => e && (e.code === "PGRST202" || /Could not find/.test(e.message || ""));
        if (absent(p.error) || absent(r.error)) { missing = true; return; }
        if (p.error || r.error) { failed = true; return; }
        if (Array.isArray(p.data)) polls = p.data;
        if (Array.isArray(r.data)) roadmap = r.data;
        failed = false;
      } catch {
        if (same(ask, context())) failed = true;
      } finally { flight = null; if (same(ask, context())) render(); }
    })();
    render();
    return flight;
  }

  /** Un envoi à la fois : pendant l'envoi les boutons le disent (aria-disabled) sans perdre la place du clavier. */
  async function act(key, name, args) {
    sync();
    if (busy || guest()) return;
    const ask = context();
    busy = key; notice = ""; render();
    let message = "";
    try {
      const { error } = await ask.client.rpc(name, args);
      if (error) message = failure(error);
    } catch (error) { message = failure(error); }
    if (!same(ask, context())) { if (busy === key) busy = null; return; }
    busy = null;
    await refresh();
    if (same(ask, context())) { notice = message; render(); }
  }

  const when = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }); };
  const nombre = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

  function pollHtml(p) {
    const open = p.state === "open", options = p.options || [];
    const total = options.reduce((n, o) => n + (Number(o.votes) || 0), 0);
    const lignes = options.map((o) => {
      const mien = p.myVote === o.position;
      if (open) return `<label class="cs-option"><input type="radio" name="poll-${esc(p.id)}" value="${Number(o.position)}"${mien ? " checked" : ""}> <span>${esc(o.label)}</span></label>`;
      const voix = Number(o.votes) || 0, part = total ? Math.round((voix / total) * 100) : 0;
      return `<div class="cs-result"><p><span>${esc(o.label)}${mien ? " · ton vote" : ""}</span> <strong>${voix}</strong></p><span class="cs-part" aria-hidden="true"><span style="--p:${part}%"></span></span></div>`;
    }).join("");
    return `<article class="cs-poll" data-poll="${esc(p.id)}" data-state="${esc(p.state)}">
      <h3>${esc(p.title)}</h3>${p.detail ? `<p>${esc(p.detail)}</p>` : ""}
      ${open ? `<fieldset class="cs-options"${busy ? " disabled" : ""}><legend class="sr-only">${esc(p.title)}</legend>${lignes}</fieldset>
        <button type="button" class="asc-btn asc-btn-primary" data-poll-vote="${esc(p.id)}"${busy ? ' aria-disabled="true"' : ""}>${p.myVote ? "Changer mon vote" : "Voter"}</button>
        <p class="cs-note">Ouvert jusqu’au ${esc(when(p.closesAt))}. Le résultat s’affiche ensuite.</p>`
        : `<div class="cs-options">${lignes}</div><p class="cs-note">Terminé le ${esc(when(p.closesAt))}, ${nombre(total, "voix", "voix")} au total.</p>`}
    </article>`;
  }

  function itemHtml(i) {
    const votes = Number(i.votes) || 0;
    return `<li class="cs-item" data-item="${esc(i.id)}" data-status="${esc(i.status)}"><div><strong>${esc(i.title)}</strong>${i.detail ? `<span>${esc(i.detail)}</span>` : ""}
      <span class="cs-note">${esc(STATUS[i.status] || i.status)}, ${nombre(votes, "soutien", "soutiens")}</span></div>
      ${i.status === "shipped" ? "" : `<button type="button" class="asc-btn ${i.mine ? "asc-btn-primary" : "asc-btn-secondary"}" data-roadmap-vote="${esc(i.id)}" data-on="${i.mine ? "false" : "true"}" aria-pressed="${i.mine ? "true" : "false"}" aria-label="Soutenir ${esc(i.title)}"${busy ? ' aria-disabled="true"' : ""}>${i.mine ? "Soutenue" : "Soutenir"}</button>`}</li>`;
  }

  function corps() {
    if (aide && deconnecte) return `<p>Reconnecte-toi pour voter.</p><a class="asc-btn asc-btn-primary" href="/login?next=%2Fservice%23voter">Se connecter</a>`;
    if (!polls && !roadmap && !missing) {
      return failed ? `<p role="alert">${navigator.onLine ? PANNE : "Tu es hors ligne. Les votes demandent le réseau."}</p><button type="button" class="asc-btn asc-btn-secondary" data-cs-relire>Réessayer</button>` : '<p role="status">Lecture des votes…</p>';
    }
    const groups = ORDER.map((st) => (roadmap || []).filter((i) => i.status === st)).flat();
    if (!(polls || []).length && !groups.length) return "<p>Aucun vote en ce moment. Le prochain s’affichera ici.</p>";
    return `<p>Ton vote dit ta préférence. L’équipe décide ensuite.</p>
      ${notice ? `<p role="alert" data-cs-notice>${esc(notice)}</p>` : ""}
      ${(polls || []).length ? `<div class="cs-polls" data-polls>${polls.map(pollHtml).join("")}</div>` : ""}
      ${groups.length ? `<div data-roadmap><h3>Les idées</h3><p class="cs-note">Tu peux en soutenir cinq à la fois.</p><ul class="cs-items">${groups.map(itemHtml).join("")}</ul></div>` : ""}`;
  }

  function render() {
    if (!root) return;
    sync();
    // Dans la Communauté, la zone n'existe que lue ; dans l'Aide, la personne l'a ouverte : elle dit toujours où elle en est.
    if (!aide && (!on() || missing || (!polls && !roadmap))) { root.innerHTML = ""; root.hidden = true; return; }
    root.hidden = false;
    const tenu = root.contains(document.activeElement) ? document.activeElement : null, repere = tenu && ["pollVote", "roadmapVote", "csRelire"].find((k) => k in tenu.dataset);
    const choisis = [...root.querySelectorAll("input:checked")].map((i) => [i.name, i.value]);
    root.innerHTML = `<div class="pub-wrap cs-corps"><h2 id="cs-title" tabindex="-1">Voter pour la suite</h2>${corps()}</div>`;
    root.setAttribute("aria-busy", String(Boolean(flight || busy)));
    // Un choix pas encore envoyé et la place du clavier survivent à un nouveau dessin.
    for (const [nom, valeur] of choisis) { const i = root.querySelector(`input[name="${CSS.escape(nom)}"][value="${CSS.escape(valeur)}"]`); if (i) i.checked = true; }
    if (repere) {
      const attribut = repere.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), valeur = tenu.dataset[repere];
      (root.querySelector(`[data-${attribut}="${CSS.escape(valeur)}"]`) || root.querySelector("#cs-title")).focus({ preventScroll: true });
    }
  }

  document.addEventListener("click", (e) => {
    const bouton = root?.contains(e.target) ? e.target.closest("button") : null;
    if (!bouton) return;
    if ("csRelire" in bouton.dataset) { failed = false; missing = false; refresh(); return; }
    if (bouton.dataset.pollVote) {
      const id = bouton.dataset.pollVote, checked = root.querySelector(`[data-poll="${CSS.escape(id)}"] input:checked`);
      if (!checked) { notice = "Choisis une réponse avant de voter."; render(); return; }
      act(`poll:${id}`, "titan_poll_vote_v1", { p_poll: id, p_option: Number(checked.value) });
    } else if (bouton.dataset.roadmapVote) act(`item:${bouton.dataset.roadmapVote}`, "titan_roadmap_vote_v1", { p_item: bouton.dataset.roadmapVote, p_on: bouton.dataset.on === "true" });
  });
  window.addEventListener("titan:account-changing", () => { owner = null; reset(); render(); });
  window.addEventListener("titan:account-changed", () => { sync(); refresh(); });
  window.addEventListener("online", () => refresh());
  window.addEventListener("titan:flags-updated", () => refresh());

  /** L'Aide : la personne a ouvert la rangée. */
  function monter(zone, { compte, client }) {
    root = zone; aide = { compte, client };
    refresh();
    root.querySelector("#cs-title")?.focus({ preventScroll: true });
  }
  function boot() {
    root = document.getElementById("consultations");
    if (!root) return;
    root.hidden = true;
    setTimeout(refresh, 0);
  }
  window.TitanConsultations = { refresh, monter };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
