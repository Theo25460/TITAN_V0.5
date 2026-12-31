/* TITAN · La page d'une séance, vivante (HUMAN DESIGN III, lot L3 : PRO-16 à PRO-23). Le contenu vient de js/app/fiche.js ; ici, ce qui se
   lit après coup (le tracé, les sources, les modifications), les actions du menu et ce qui attend un envoi. L'adresse, la liste et le
   retour sont dans js/app/seances.js. Une séance à la fois, dans une page au téléphone, dans un panneau sur un ordinateur. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, V = root.TitanProgres, K = root.TitanFiche;
  const { ecrire, texte } = UI;
  const D = (cle, v) => texte(`progres.fiche.${cle}`, v), O = (cle, v) => texte(`progres.source.${cle}`, v);
  const X = () => root.TitanSessions, F = () => root.TitanFormat;
  const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const logs = () => root.state?.history || [];
  const visiteur = () => String(root.state?.user?.id || "").startsWith("guest_");
  const envoi = (l) => root.TitanSyncState.describe({ log: l, item: enFile(l), guest: visiteur(), online: navigator.onLine });
  const enFile = (l) => (root.TitanQueue?.list?.() || []).find((i) => String(i.payload?.details?.client_event_id || "") === K.idOf(l)) || null;
  /** Une séance d'un visiteur se corrige sur l'appareil ; celle d'un compte, une fois arrivée dans ce compte. */
  const gardee = (l) => ["confirmed", "local"].includes(envoi(l).state);

  /** @type {any} ce qui est affiché : la séance, ce qui a été lu pour elle, ce que la page sait faire d'elle */
  let vue = null;
  const la = (v) => vue === v && v.encore();
  function quitter() { ranger(); vue = null; }

  /* ---------- Ce qui se lit après coup ---------- */
  const annonce = (l) => Boolean(l.details?.gps || l.details?.gpxStats) && navigator.onLine && !visiteur() && root.titanFlags?.enabled?.("screens.routes") !== false;
  async function rpc(nom, args) {
    try { const { data, error } = await root.titanClient.rpc(nom, args); return !error && Array.isArray(data) ? data : []; } catch { return []; }
  }
  async function lire(v) {
    const l = v.log, tour = ++v.tour, lisible = UUID.test(String(l.id)) && !visiteur() && envoi(l).state === "confirmed" && navigator.onLine && Boolean(root.titanClient?.rpc);
    const garder = (quoi) => (valeur) => { if (la(v) && v.tour === tour) { v[quoi] = valeur; dessiner(v); } };
    await Promise.all([
      Promise.resolve(root.TitanRoutes?.trace?.(l) ?? null).catch(() => null).then(garder("trace")),
      lisible ? rpc("titan_session_matches_v1", { p_log_id: l.id }).then((lignes) => garder("sources")(lignes.filter((r) => r.log_id === l.id || r.linked_log_id === l.id))).then(() => aCompleter(v, l)).then((vides) => garder("vides")(vides || null)) : null,
      lisible && Number(l.revision) > 1 ? rpc("titan_session_changes_v1", { p_log_id: l.id }).then(garder("modifications")) : null,
    ]);
    if (la(v) && v.tour === tour) { v.pret = true; v.hote.dataset.pret = "true"; }
  }

  /** R9 : ce qui manque à cette séance, demandé seulement quand une source réunie connaît une distance qu'elle n'a pas. */
  const aCompleter = (v, l) => (la(v) && root.TitanCompleter && root.TitanSessionMatch.facts(l)?.km === null && v.sources.some((r) => root.TitanSessionMatch.complementOf(["distance"], r) && !(r.needs_review && !r.decision)) ? root.TitanCompleter.manques(l) : null);

  /* ---------- L'écran ---------- */
  const comparables = (l) => (l.archived_at ? [] : root.TitanProgression?.comparables?.(l, logs())?.retained || []);
  function records(l) {
    if (l.archived_at || !gardee(l)) return [];
    // La même règle que le signe de la liste. Trois au plus.
    const dite = (r, v) => F().recordValue(r.unite, v), id = K.idOf(l);
    return root.TitanReponses.marques(logs(), { sport: l.sport }).filter((r) => K.idOf(r.log) === id).slice(0, 3).map((r) => ({ nom: r.nom, detail: r.avant ? D("avant", { valeur: dite(r, r.avant.valeur) }) : D("premier"), valeur: dite(r, r.valeur),
      href: `/records?sport=${encodeURIComponent(l.sport)}&record=${encodeURIComponent(r.id)}` }));
  }
  const partageable = (l) => !l.archived_at && l.syncStatus !== "error" && envoi(l).state !== "refused" && Boolean(root.TitanStory);
  /** Pas encore dans le compte : ce qui se passe, et l'action qui aide. Rien pour une séance arrivée, ni pour un visiteur. */
  function enAttente(l) {
    const e = envoi(l), item = enFile(l);
    if (["confirmed", "local"].includes(e.state)) return "";
    const refusee = e.state === "refused", cle = e.kind === "deferred" ? "deferred" : refusee ? e.kind : navigator.onLine ? "attente" : "horsLigne", motif = refusee ? item?.reason || l.syncReason : "";
    const inactif = (id) => (id === "send" && !navigator.onLine) || ((id === "correct" || id === "discard") && !item) || Boolean(vue?.occupe);
    return `<section class="pg-bloc pg-envoi" data-envoi><h3 class="t-ligne${refusee ? " alerte" : ""}">${ecrire(D(`envoiEtat.${e.state}`))}</h3><p class="t-texte">${ecrire(D(`envoiPhrase.${cle}`))}</p>${motif ? `<p class="t-texte">${ecrire(D("envoiMotif", { motif }))}</p>` : ""}
      <div>${e.actions.map((a) => UI.bouton({ libelle: D(`envoiGestes.${a.id}`), genre: a.id === "discard" ? "texte" : "second", inactif: inactif(a.id), attrs: { "data-envoi-action": a.id } })).join("")}</div></section>`;
  }
  const douteuses = (v) => v.sources.filter((r) => r.needs_review && !r.decision);
  function dessiner(v) {
    const { hote, log: l } = v, actif = document.activeElement, dedans = actif instanceof HTMLElement && hote.contains(actif) ? actif : null;
    const repere = ["data-action", "data-envoi-action", "data-verifier", "data-refaire", "data-garder-modele", "data-tous-km", "data-revoir", "data-trace"].find((a) => dedans?.hasAttribute(a));
    const attend = v.trace === undefined && annonce(l), t = v.trace || null;
    hote.dataset.fiche = K.idOf(l);
    hote.dataset.pret = String(v.pret);
    hote.classList.toggle("avec-trace", Boolean(t || attend));
    const gestes = `<div class="pg-actions">${partageable(l) ? UI.boutonIcone({ icone: "share", nom: D("partager"), attrs: { "data-action": "partager", "aria-haspopup": "dialog" } }) : ""}${UI.boutonIcone({ icone: "more", nom: texte("progres.menu"), attrs: { "data-action": "menu", "aria-haspopup": "dialog" } })}</div>`, surCarte = Boolean(t || attend);
    const html = `${surCarte ? gestes : ""}${K.corps(l, { logs: logs(), actions: surCarte ? "" : gestes, trace: t ? root.TitanRoutes.dessin(t.segs, D("dessin", { distance: F().distance(l.unit === "m" ? l.val / 1000 : l.val) })) : attend ? "attend" : null, points: t, parcours: Boolean(t), carte: Boolean(t?.doc) && root.TitanRoutes.carteOuverte?.() === true, revoir: v.survol === true, envoi: enAttente(l), verifier: douteuses(v).length > 0, records: records(l), large: root.matchMedia("(min-width: 1000px)").matches, origines: root.TitanCompleter?.provenance(l) || [] })}`;
    v.surTrace?.(Boolean(t || attend));
    // Rien n'a changé : la page reste telle quelle. Redessinée, elle retirait un bouton sous le doigt qui l'appuyait.
    if (v.ecrit === html) return;
    hote.innerHTML = v.ecrit = html;
    poserCarte(v);
    if (dedans) /** @type {HTMLElement | null} */ (repere ? hote.querySelector(`[${repere}="${CSS.escape(dedans.getAttribute(repere))}"]`) || hote.querySelector('[data-action="menu"]') : hote.querySelector("h2"))?.focus({ preventScroll: true });
  }
  /** N4 : le tracé coloré prend la place du dessin nu. Une page redessinée reprend le même plan : la carte ne se recharge pas. */
  function poserCarte(v) {
    const place = v.hote.querySelector("[data-plan]");
    if (!place) return;
    if (v.plan) return void place.replaceWith(v.plan.hote);
    void root.TitanRoutes.apercu(place, v.trace.doc, { sport: v.log.sport, nom: D("dessin", { distance: F().distance(v.log.unit === "m" ? v.log.val / 1000 : v.log.val) }), uni: true, marge: { top: 72, right: 28, bottom: 40, left: 28 } }).then((p) => {
      if (!p) return;
      if (!la(v) || v.plan || !place.isConnected) return p.detruire();
      v.plan = { ...p, hote: place };
      // Le survol n'est proposé qu'une fois la carte vraiment là : le bouton ne mène jamais nulle part.
void p.fond.then((oui) => { if (oui && la(v) && v.plan?.hote === place) { v.survol = true; dessiner(v); } });
    });
  }
  const ranger = () => { vue?.plan?.detruire(); if (vue) { vue.plan = null; vue.survol = false; } };
  /** Affiche une séance. encore() : le compte est toujours le même. ouvrir(id) : une autre séance. retour() : la liste. */
  function afficher(hote, log, { encore, ouvrir, retour, surTrace = null }) {
    const memeSeance = vue && vue.hote === hote && K.idOf(vue.log) === K.idOf(log);
    if (memeSeance) {
      const change = vue.log.revision !== log.revision || vue.log.syncStatus !== log.syncStatus || vue.log.id !== log.id;
      Object.assign(vue, { log, encore, ouvrir, retour, surTrace });
      dessiner(vue);
      if (change) void lire(vue);
      return;
    }
    ranger();
    const v = vue = { hote, log, encore, ouvrir, retour, surTrace, trace: undefined, sources: [], vides: null, modifications: [], pret: false, tour: 0, occupe: false };
    dessiner(v);
    // Les flèches passent vite d'une séance à l'autre : on ne lit que celle où l'on s'arrête.
    clearTimeout(attente);
    attente = root.setTimeout(() => { if (la(v)) void lire(v); }, memeHote === hote ? 150 : 0);
    memeHote = hote;
  }
  let attente = 0, memeHote = null;
  const rafraichir = () => { if (vue) dessiner(vue); };

  /* ---------- Les feuilles ---------- */
  /** Une feuille de la page : fermée, le curseur du clavier revient sur le menu si l'écran s'est redessiné entre-temps. */
  function feuille(v, options) {
    const d = UI.feuille({ ...options, surFermeture: () => setTimeout(() => { if (la(v) && !document.querySelector("dialog[open]") && document.activeElement === document.body) /** @type {HTMLElement | null} */ (v.hote.querySelector('[data-action="menu"]'))?.focus({ preventScroll: true }); }, 0) });
    d.classList.add("titan");
    return d;
  }
  function menu(v) {
    const l = v.log, garde = gardee(l), enLigne = navigator.onLine || visiteur(), semblables = comparables(l).length;
    const lignes = [
      garde && !l.archived_at && ["corriger", "edit", D("corriger"), "", enLigne],
      v.trace && ["parcours", "route", D("voirParcours"), "", true],
      semblables && ["comparables", "chart", D("comparables"), String(semblables), true],
      v.sources.length && ["sources", douteuses(v).length ? "alert" : "link", D(douteuses(v).length ? "aVerifier" : "sources"), "", true],
      v.modifications.length && ["modifications", "clock", D("modifications"), "", true],
      garde && ["archiver", l.archived_at ? "restore" : "archive", D(l.archived_at ? "restaurer" : "archiver"), "", enLigne],
      ["anomalie", "alert", D("anomalie"), "", true],
    ].filter(Boolean);
    const d = feuille(v, { titre: texte("progres.menu"), contenu: `<div>${lignes.map(([id, icone, titre, complement, possible]) => UI.rangee({ visuel: UI.icone(icone), titre, complement, detail: possible ? "" : D("connexion"), action: possible, chevron: false, attrs: { "data-menu": id } })).join("")}</div>` });
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("button[data-menu]") : null;
      if (!(b instanceof HTMLElement)) return;
      d.close();
      if (la(v)) agir(v, b.dataset.menu);
    });
  }
  function agir(v, quoi) {
    const l = v.log;
    if (quoi === "corriger") root.TitanCorriger.ouvrir(l, { encore: () => la(v) });
    else if (quoi === "parcours") { if (v.trace) void root.TitanRoutes.openLibrary({ routeId: v.trace.meta.id, sortie: v.trace.meta }); }
    else if (quoi === "comparables") semblables(v);
    else if (quoi === "sources") sources(v);
    else if (quoi === "modifications") modifications(v);
    else if (quoi === "archiver") void archiver(v);
    else if (quoi === "anomalie") signaler(l);
  }
  function semblables(v) {
    const d = feuille(v, { titre: D("comparables"), large: true, contenu: `<div>${comparables(v.log).map((c) => K.rangee(c.log, { dite: V.marque.jourLong(root.TitanTraining.at(c.log)) })).join("")}</div>` });
    d.addEventListener("click", (e) => {
      const a = e.target instanceof Element ? e.target.closest("[data-open]") : null;
      if (!(a instanceof HTMLElement) || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      d.close();
      if (la(v)) v.ouvrir(a.dataset.open);
    });
  }
  const quand = (iso) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(/\b0(?=\d:)/, "");
  const modifications = (v) => feuille(v, { titre: D("modifications"), contenu: `<div>${v.modifications.map((m) => UI.rangee({ titre: quand(m.at), detail: root.TitanLedger.changeLines(m.changes).join(", ") })).join("")}</div>` });

  /** Ce que dit chaque source, ce qui diffère, et le choix : une séance ou deux. Le compte décide et tout se défait. */
  function sources(v) {
    const doute = douteuses(v).length > 0, tous = [...logs(), ...(root.state?.archivedHistory || [])];
    const bloc = (r) => {
      const m = root.TitanSessionMatch.describe(r, v.log, tous), nom = root.TitanSessionMatch.SOURCES[r.source] || O("autre"), differe = new Set(m.divergences?.map((x) => x.field)), decision = (id, genre, libelle) => UI.bouton({ libelle, genre, inactif: !navigator.onLine, attrs: { "data-decision": id, "data-source": r.source, "data-externe": r.external_id } });
      const ligne = (champ, titre, de) => `<tr${differe.has(champ) ? " data-differe" : ""}><th scope="row">${ecrire(titre)}</th>${m.sources.map((s) => `<td>${ecrire(de(s) || "–")}</td>`).join("")}</tr>`;
      const table = m.sources.length > 1 ? `<table class="valeurs comparaison"><thead><tr><th scope="col"><span class="hors-ecran">${ecrire(O("mesure"))}</span></th>${m.sources.map((s) => `<th scope="col">${ecrire(s.label)}</th>`).join("")}</tr></thead><tbody>${ligne("start", O("debut"), (s) => s.at)}${ligne("duration", O("duree"), (s) => s.duration)}${ligne("distance", O("distance"), (s) => s.distance)}</tbody></table>` : "";
      const phrase = { review: "meme", linked: "reunies", split: "separees", imported: "importee", unknown: "ancienne" }[m.state];
      const montrees = (m.rows || []).filter((x) => x.shownOnly).map((x) => O("montree", { nom: x.label, source: nom }));
      const suite = [...m.reasons, ...montrees, ...(m.state !== "review" && root.TitanLedger.sourceLimit(r.source) ? [O("corrigerIci", { source: nom })] : [])];
      const boutons = m.state === "review" ? decision("same", "principal", O("oui")) + decision("distinct", "second", O("non")) : m.state === "linked" ? (root.TitanSessionMatch.complementOf(v.vides, r) ? UI.bouton({ libelle: texte("completer.ajouter"), genre: "principal", inactif: !navigator.onLine, attrs: { "data-completer": true, "data-source": r.source, "data-externe": r.external_id } }) : "") + decision("distinct", "second", O("separer")) : m.state === "split" ? decision("same", "second", O("reunir")) : "";
      return `<section class="pg-source"><p class="t-texte">${ecrire(O(phrase, { source: nom }))}</p>${table}${suite.map((x) => `<p class="t-secondaire">${ecrire(x)}</p>`).join("")}${(m.events || []).map((x) => `<p class="t-legende">${ecrire(`${x.at} : ${x.text}${x.by === "toi" ? " par toi" : ""}`)}</p>`).join("")}${boutons ? `<div class="question">${boutons}</div>` : ""}${boutons && !navigator.onLine ? `<p class="t-secondaire">${ecrire(D("connexion"))}</p>` : ""}</section>`;
    };
    const d = feuille(v, { titre: D(doute ? "aVerifier" : "sources"), large: true, contenu: `${v.sources.map(bloc).join("")}<p class="erreur-saisie" role="alert"></p>` });
    let occupe = false;
    d.addEventListener("click", async (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-decision], [data-completer]") : null;
      if (!(b instanceof HTMLElement) || occupe) return;
      const erreur = d.querySelector("[role=alert]"), tousLes = /** @type {NodeListOf<HTMLButtonElement>} */ (d.querySelectorAll("[data-decision], [data-completer]"));
      occupe = true; erreur.textContent = ""; d.setAttribute("aria-busy", "true"); tousLes.forEach((x) => { x.disabled = true; });
      try {
        const ajout = "completer" in b.dataset ? root.TitanSessionMatch.complementOf(v.vides, v.sources.find((r) => r.source === b.dataset.source && r.external_id === b.dataset.externe)) : null;
        if (ajout) { await root.TitanCompleter.remplir(v.log, ajout, b.dataset.externe); v.vides = null; }
        else await root.TitanMatches.decider(b.dataset.source, b.dataset.externe, b.dataset.decision);
        d.removeAttribute("aria-busy");
        if (!la(v)) return d.close();
        d.close();
        UI.message({ texte: ajout ? texte("completer.fait", { quoi: root.TitanCompleter.dire(ajout, v.log.sport) }) : O("fait") });
        void lire(v);
      } catch (faute) {
        erreur.textContent = UI.insecables(faute.message);
      } finally { occupe = false; d.removeAttribute("aria-busy"); tousLes.forEach((x) => { x.disabled = false; }); }
    });
  }

  /* ---------- Archiver, partager, signaler ---------- */
  /** Archiver se fait tout de suite et se défait dans le message. */
  async function archiver(v) {
    if (v.occupe) return;
    v.occupe = true;
    const l = v.log, restaure = Boolean(l.archived_at), rate = (faute) => UI.message({ texte: D("impossible", { motif: faute.message }) });
    try {
      const rang = await (restaure ? X().restore(l) : X().archive(l));
      if (!rang || !v.encore()) return;
      UI.message({ texte: D(restaure ? "restaureeFait" : "archiveeFait"), action: restaure ? null : { libelle: D("annuler"), faire: () => { if (v.encore()) X().restore(rang).then((r) => { if (r && v.encore()) UI.message({ texte: D("restaureeFait") }); }, rate); } } });
      if (!restaure && la(v)) v.retour();
    } catch (faute) { if (v.encore()) rate(faute); } finally { v.occupe = false; }
  }
  const image = (v) => root.TitanStory.open({ kind: "session", input: root.TitanStory.sessionInput(v.log) }, { isCurrent: () => la(v), route: root.TitanStory.routeOf(v.log) });
  /** Ses amis aussi, quand leur Fil sait montrer un tracé (F41) : la même règle qu'après la séance, trente jours au plus. */
  const auxAmis = (l) => root.titanFlags?.enabled?.("screens.traces_amis", false) === true && envoi(l).state === "confirmed" && !root.TitanEffort.isHistorical(l.date) && Boolean(root.TitanShare?.available());
  function partager(v) {
    if (!auxAmis(v.log)) return void image(v);
    root.TitanMoment.choisirPartage({ image: () => { if (la(v)) void image(v); }, amis: () => { if (la(v)) void root.TitanShare.open({ ...root.TitanShare.preparer(v.log), sport: v.log.sport, logId: v.log.id }); } });
  }
  /** L'assistance reçoit la séance déjà nommée, pour cette fois seulement (js/app/assistance.js la lit et l'efface). */
  function signaler(l) {
    try { sessionStorage.setItem("titan_signaler_seance", JSON.stringify({ compte: root.state.user.id, seance: `${root.TitanNouvelle?.titre(l) ?? root.TitanSports.label(l.sport)}, ${root.TitanTraining.at(l).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}`, reference: K.idOf(l) })); } catch { /* sans stockage, la personne la nommera */ }
    UI.quitter(() => location.assign("/service#help-contact"));
  }

  /* ---------- Pas encore dans le compte ---------- */
  async function envoyer(v) {
    if (v.occupe || !root.flushPendingTrainingLogs) return;
    v.occupe = true; dessiner(v);
    let phrase = "";
    try { const r = await root.flushPendingTrainingLogs({ retry: true }); phrase = r?.remaining ? texte("progres.envoi.incomplet") : texte("progres.envoi.parti", { n: Number(r?.sent) || 1 }); } catch { phrase = texte("progres.envoi.rate"); }
    v.occupe = false;
    if (v.encore()) UI.message({ texte: phrase });
    if (la(v)) dessiner(v);
  }
  async function retirer(v) {
    const l = v.log, item = enFile(l);
    if (!item || !await UI.demander({ titre: D("retirerTitre"), phrase: texte("progres.envoi.retirerPhrase"), oui: texte("progres.envoi.retirer"), non: texte("progres.envoi.garder"), danger: true }) || !la(v)) return;
    const compte = root.state.user.id;
    await root.TitanQueue.remove(item.key, compte);
    if (!v.encore()) return;
    root.state.history = logs().filter((x) => K.idOf(x) !== K.idOf(l));
    await root.TitanQueue.saveHistory(compte, [...root.state.history, ...(root.state.archivedHistory || [])]).catch(() => {});
    if (!v.encore()) return;
    v.retour();
    root.dispatchEvent(new CustomEvent("titan:history-updated"));
  }
  function gesteEnvoi(v, quoi) {
    const item = enFile(v.log), id = K.idOf(v.log);
    if (quoi === "send") void envoyer(v);
    else if (quoi === "export") void root.titanExportPending?.();
    else if (quoi === "discard") void retirer(v);
    else if (quoi === "correct" && item && root.TitanSyncState.replaceable(item)) X().duplicate({ ...item.payload, id, client_event_id: id }, { replaces: item.key });
  }

  /** N2 : ce qui a été fait devient un modèle, à relire avant de le garder. */
  async function garderModele(v) {
    if (v.occupe) return;
    v.occupe = true;
    try {
      await root.TitanNouvelle.outils();
      if (!la(v)) return;
      const St = root.TitanStructure, structure = St.enModele(St.lire(v.log));
      root.TitanMesModeles.garder({ structure, titre: v.log.details?.structure ? K.nommer(v.log) : "", fini: () => {} });
    } catch { if (v.encore()) UI.message({ texte: texte("modeles.refus.ouvrir") }); } finally { v.occupe = false; }
  }

  /** Un toucher dans la page. Rend true si c'était pour elle. @param {Element} cible */
  function toucher(cible) {
    const v = vue, b = cible.closest("[data-action], button[data-menu], [data-verifier], [data-refaire], [data-garder-modele], [data-tous-km], [data-envoi-action], [data-revoir]");
    if (!v || !(b instanceof HTMLElement) || !v.hote.contains(b)) return false;
    if (b.dataset.action === "partager") partager(v);
    else if (b.dataset.action === "menu") menu(v);
    else if (b.dataset.menu) agir(v, b.dataset.menu);
    else if ("revoir" in b.dataset) void root.TitanRoutes.revoir(v.trace.doc, { sport: v.log.sport, nom: K.nommer(v.log), encore: () => la(v) });
    else if ("verifier" in b.dataset) sources(v);
    else if ("refaire" in b.dataset) X().duplicate(v.log);
    else if ("garderModele" in b.dataset) void garderModele(v);
    else if ("tousKm" in b.dataset) feuille(v, { titre: D("kilometres"), contenu: K.dessinKm(K.kilometres(v.log, v.trace), root.TitanSports.familyOf(v.log.sport)) });
    else gesteEnvoi(v, b.dataset.envoiAction);
    return true;
  }

  // Les drapeaux du compte arrivent parfois juste après la fiche : un tracé cherché trop tôt se cherche de nouveau.
  root.addEventListener("titan:flags-updated", () => { if (vue && !vue.trace && la(vue)) void lire(vue); });

  root.TitanDetail = { afficher, quitter, rafraichir, toucher };
})(window);
