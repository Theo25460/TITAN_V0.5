/* TITAN · Le Camp de base : ce que les séances en direct rebâtissent. Il s'ouvre depuis le Carnet de l'Aventure et garde son adresse
   (/seance-live?vue=camp), ses règles et son serveur. La séance elle-même est dans en-direct.js.
   Ce fichier relance aussi les règlements restés en attente (titan_live_settle_v1) et dit ce qu'ils ont rapporté. */
(function () {
  "use strict";
  const V = () => window.TitanLiveVoies;
  const W = () => window.TitanLiveWorld;
  const owner = () => window.state?.user?.id || null;
  const settleKey = () => `titan_live_settle_v1:${owner()}`;
  const flagOn = () => window.titanFlags?.enabled?.("screens.live", false) === true;
  const ici = () => new URLSearchParams(location.search).get("vue") === "camp";

  // Le Camp vit dans l'Aventure : la page prend son espace avant de se dessiner.
  if (ici()) document.body.dataset.territory = "aventure";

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
        else if (data?.status === "settled" && !data.replay) if ((Number(data.essenceAmount) || 0) + (Number(data.eclats) || 0) > 0) UI().message({ texte: T("recu", { n: (Number(data.essenceAmount) || 0) + (Number(data.eclats) || 0) }) });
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
    if (!window.titanClient || !owner() || String(owner()).startsWith("guest_")) { worldError = "compte"; render(); return; }
    const id = owner();
    void loadConsequences().then(() => { if (owner() === id) render(); });
    let recu = null, echec = null;
    try {
      const { data, error } = await window.titanClient.rpc("titan_live_world_v1");
      if (error) throw error;
      recu = data;
    } catch (e) { echec = e?.message || "erreur"; }
    // La réponse demandée pour un autre compte ne se montre jamais.
    if (owner() !== id || window.titanAccountTransition?.active) return;
    if (recu) world = recu;
    worldError = echec;
    render();
  }
  async function buildOne(id) {
    const compte = owner(), parti = () => owner() !== compte || Boolean(window.titanAccountTransition?.active);
    try {
      const { data, error } = await window.titanClient.rpc("titan_live_build_v1", { p_building: id });
      if (parti()) return;
      if (error) throw error;
      world = data;
      UI().message({ texte: T("bati", { nom: T(`batiments.${id}.nom`) }) });
    } catch (e) {
      if (parti()) return;
      UI().message({ texte: T(/LIVE_NOT_ENOUGH/.test(e?.message || "") ? "pasAssez" : "echec") });
    }
    render();
  }

  /* ---------------- Ce qui se voit ---------------- */
  const UI = () => window.TitanUI, T = (cle, v) => UI().texte(`aventure.camp.${cle}`, v);
  const niveauDe = (id) => world.buildings[id] || 0;
  const reste = (plan) => Math.max(0, plan.useEclats - (world.wallet.eclats || 0));
  function render() {
    if (!root || !flagOn()) return;
    const actif = root.contains(document.activeElement) ? document.activeElement : null;
    const cle = actif && ["data-act", "data-camp-voir", "data-retour"].find((k) => actif.hasAttribute(k)), valeur = actif?.dataset.v;
    root.dataset.state = "camp";
    root.innerHTML = campHtml();
    // Le bouton touché revient sous le doigt ; s'il a disparu, le titre garde le clavier dans la page.
    if (cle) (root.querySelector(`[${cle}="${CSS.escape(actif.getAttribute(cle))}"]${valeur ? `[data-v="${CSS.escape(valeur)}"]` : ""}`) || root.querySelector("h1"))?.focus({ preventScroll: true });
    if (feuille?.d.open) { const corps = feuille.d.querySelector(".cr-feuille"), html = FEUILLES[feuille.nom](); if (corps.innerHTML !== html) corps.innerHTML = html; }
  }
  const tete = () => `<header class="asc-page-head fille">${UI().boutonIcone({ icone: "chevronLeft", nom: UI().texte("commun.retour"), href: "/adventure#carnet", attrs: { "data-retour": true } })}<h1 tabindex="-1">${UI().ecrire(T("titre"))}</h1></header>`;
  const retourHtml = () => window.TitanConsequencePanel?.campHtml(consequences) || "";
  const cordee = () => W().cordee({ days: world.days, voies: world.distinctVoies });
  /** Un bâtiment : son nom, ses cinq paliers, puis un bouton s'il se rebâtit maintenant, une phrase sinon. */
  function batiment(b) {
    const { ecrire, esc: e, bouton } = UI(), niveau = niveauDe(b.id), plan = W().buildPlan(b.id, niveau, world.wallet);
    const cout = plan ? [plan.useEssence ? T("part", { n: plan.useEssence, nom: T(`ressources.${plan.essence}`) }) : "", plan.useEclats ? T("part", { n: plan.useEclats, nom: T("ressources.eclats") }) : ""].filter(Boolean).join(", ") : "";
    return `<section class="cr-batiment" data-batiment="${e(b.id)}" data-niveau="${niveau}"><h3 class="t-ligne">${ecrire(T(`batiments.${b.id}.nom`))}</h3><span class="t-secondaire">${ecrire(W().LEVEL_NAMES[niveau])}</span>
      <span class="cr-paliers" role="img" aria-label="${e(T("palier", { n: niveau, de: W().MAX_LEVEL }))}">${Array.from({ length: W().MAX_LEVEL }, (_, i) => `<i${i < niveau ? ' class="fait"' : ""}></i>`).join("")}</span>
      <p class="t-secondaire">${ecrire(T(`batiments.${b.id}.texte`))}</p>
      ${!plan ? `<p class="t-secondaire" data-complet>${ecrire(T("complet"))}</p>` : plan.affordable ? `<p class="t-secondaire" data-cout>${ecrire(cout)}</p>${bouton({ libelle: T("rebatir"), genre: "second", attrs: { "data-act": "build", "data-v": b.id, "aria-label": T("rebatirNom", { nom: T(`batiments.${b.id}.nom`) }) } })}` : `<p class="t-secondaire" data-manque>${ecrire(T("manque", { n: reste(plan) }))}</p>`}</section>`;
  }
  function campHtml() {
    const { ecrire, rangee, icone } = UI(), page = (corps, attrs = "") => `${tete()}<div class="cr-camp"${attrs}>${corps}</div>`;
    if (worldError) return page(`<div class="vue-lac" aria-hidden="true"></div><p class="t-texte" role="status">${ecrire(worldError === "compte" ? T("compte") : T("erreur"))}</p>${UI().bouton({ libelle: UI().texte("commun.reessayer"), genre: "second", attrs: { "data-act": "reload-world" } })}${retourHtml()}`);
    if (!world) return page(UI().squelette({ nombre: 6 }), ' aria-busy="true"');
    const c = cordee(), dernier = c.chapters[c.chapters.length - 1], marches = Object.keys(V().VOIES).filter((id) => W().region(id, world.voies[id]).lands);
    const batiments = Object.values(W().BUILDINGS).map((b) => ({ b, plan: W().buildPlan(b.id, niveauDe(b.id), world.wallet) }));
    // Ce qui se rebâtit maintenant passe devant, puis ce qui est le plus proche.
    batiments.sort((x, y) => Number(Boolean(y.plan?.affordable)) - Number(Boolean(x.plan?.affordable)) || (x.plan ? reste(x.plan) : 1e9) - (y.plan ? reste(y.plan) : 1e9));
    const ligne = (nom, icn, titre, complement) => rangee({ visuel: `<span class="sp">${icone(icn)}</span>`, titre, complement, action: true, attrs: { "data-camp-voir": nom } });
    const eclats = [world.wallet.eclats, ...Object.values(world.wallet.essences || {})].reduce((t, x) => t + (Number(x) || 0), 0);
    return page(`<div class="cr-camp-tete"><img src="/assets/renaissance/aurora-small.webp" alt="" width="800" height="450" decoding="async"><h2 class="t-titre">${ecrire(dernier?.title || T("debut"))}</h2><p class="t-texte">${ecrire(dernier?.text || T("debutTexte"))}</p>${c.next ? `<p class="t-secondaire" data-suite>${ecrire(T("suite", { n: c.next - c.score }))}</p>` : ""}</div>
      ${retourHtml()}
      <section><h2 class="t-section">${ecrire(T("batir"))}</h2><p class="t-secondaire">${ecrire(T("aide"))}</p><div class="cr-batiments">${batiments.map((x) => batiment(x.b)).join("")}</div></section>
      <div data-lignes>${ligne("ressources", "sparkle", T("ressources.titre"), String(eclats))}${ligne("cordee", "mountain", T("cordee"), T("sur", { n: c.unlocked, de: c.of }))}${ligne("marches", "flag", T("marches"), String(marches.length))}${ligne("trouvailles", "star", T("trouvailles"), String(world.collection.length))}</div>`);
  }

  /* ---------------- Les feuilles ---------------- */
  let feuille = null;
  const FEUILLES = {
    ressources: () => ["eclats", ...Object.keys(V().ESSENCES)].map((id) => UI().rangee({ titre: T(`ressources.${id}`).replace(/^./, (x) => x.toLocaleUpperCase("fr-FR")), detail: id === "eclats" ? T("ressources.partout") : T(`batiments.${V().ESSENCES[id].building}.nom`), complement: String(Number(id === "eclats" ? world.wallet.eclats : world.wallet.essences[id]) || 0), attrs: { "data-ressource": id } })).join(""),
    cordee: () => { const c = cordee(); return c.chapters.length ? c.chapters.slice().reverse().map((ch) => `<article class="cr-histoire" data-recit-camp="${ch.index}"><h3 class="t-section">${UI().ecrire(ch.title)}</h3><p class="t-texte">${UI().ecrire(ch.text)}</p></article>`).join("") : `<p class="t-texte">${UI().ecrire(T("debutTexte"))}</p>`; },
    marches: () => {
      const vues = Object.keys(V().VOIES).map((id) => ({ id, r: W().region(id, world.voies[id]) })).filter((x) => x.r.lands);
      return vues.length ? vues.map(({ id, r }) => `<article class="cr-histoire" data-region="${UI().esc(id)}"><h3 class="t-section">${UI().ecrire(r.name)}</h3><p class="t-secondaire">${UI().ecrire(r.lands === r.of ? T(r.guardianReady ? "gardienLa" : "gardien", { nom: r.guardian }) : T("terres", { n: r.lands, de: r.of }))}</p>${W().arc(id, world.voies[id]).map((x) => `<p class="t-texte">${UI().ecrire(x.text)}</p>`).join("")}</article>`).join("") : `<p class="t-texte">${UI().ecrire(T("marchesVide"))}</p>`;
    },
    trouvailles: () => world.collection.map((k) => { const [voie, i] = k.split(":"), f = W().FINDS[voie]?.[Number(i)]; return f ? UI().rangee({ titre: f[0], detail: f[1].replace(/^Rare : (.)/, (_, x) => x.toLocaleUpperCase("fr-FR")), complement: Number(i) >= 4 ? T("rare") : "", attrs: { "data-trouvaille": k } }) : ""; }).join("") || `<p class="t-texte">${UI().ecrire(T("trouvaillesVide"))}</p>`,
  };
  function voir(nom) {
    if (!world) return;
    const d = UI().feuille({ titre: nom === "ressources" ? T("ressources.titre") : T(nom), contenu: `<div class="cr-feuille">${FEUILLES[nom]()}</div>`, espace: "aventure", surFermeture: () => { if (feuille?.d === d) feuille = null; } });
    d.classList.add("titan");
    d.dataset.feuille = nom;
    feuille = { nom, d };
  }

  function onClick(e) {
    const vue = e.target.closest("[data-camp-voir]");
    if (vue) return voir(vue.dataset.campVoir);
    const b = e.target.closest("[data-act]");
    if (!b || b.disabled) return;
    if (b.dataset.act === "build") { b.disabled = true; void buildOne(b.dataset.v); }
    if (b.dataset.act === "reload-world") { world = null; worldError = null; render(); root.querySelector("h1").focus({ preventScroll: true }); void loadWorld(); }
  }

  function boot() {
    if (booted || !window.state?.user || !flagOn()) return;
    booted = true;
    if (!ici()) return void flushSettlements();
    window.TitanSports.ensure();
    root = document.getElementById("live");
    if (!root) return;
    root.hidden = false;
    document.body.toggleAttribute("data-fille", true);
    root.removeEventListener("click", onClick);
    root.addEventListener("click", onClick);
    render();
    void flushSettlements().then(loadWorld);
  }

  window.addEventListener("titan:flags-updated", () => { if (booted) render(); else boot(); });
  window.addEventListener("titan:account-changing", () => { world = null; worldError = null; consequences = null; booted = false; feuille?.d.close(); if (root && ici()) root.innerHTML = `${tete()}<div class="cr-camp" aria-busy="true">${UI().squelette({ nombre: 6 })}</div>`; });
  window.addEventListener("titan:account-changed", boot);
  window.addEventListener("titan:history-updated", boot);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(boot, 0));
  else setTimeout(boot, 0);
})();
