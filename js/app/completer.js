/* Mission R9 — « Compléter la séance existante ». Deux sources racontent la même séance : au choix de la personne, la seconde remplit ce qui
   manque à celle du journal (distance, dénivelé, cardio moyen), et rien d'autre. Le compte dit ce qui est vide (titan_session_gaps_v1), écrit
   et garde la source de chaque valeur (titan_complete_session_v1, migration 20261226090100). Tant qu'il ne connaît pas ces fonctions, ou hors
   ligne, manques() rend null et le choix n'est pas proposé. Règles communes avec Android : js/core/session-match.js. */
(function (root) {
  "use strict";
  const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, ATTENTE = 1500;
  const M = () => root.TitanSessionMatch, F = () => root.TitanFormat;
  const T = (cle, valeurs) => root.TitanUI.texte(`completer.${cle}`, valeurs);
  const compte = () => ({ id: root.state?.user?.id || "", client: root.titanClient, epoch: root.titanAccountTransition?.epoch });
  const encore = (c) => c.id === (root.state?.user?.id || "") && c.client === root.titanClient && c.epoch === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active;
  const inconnue = (e) => e?.code === "PGRST202" || /Could not find the function/.test(e?.message || "");
  let absente = false;

  async function appeler(c, nom, params) {
    const { data } = await c.client.auth.getSession(), s = data?.session;
    if (!encore(c) || !s?.access_token || s.user?.id !== c.id) throw new Error("AUTH_REQUIRED");
    // R7 : la fréquence cardiaque ne part qu'avec l'accord du compte, quel que soit l'écran qui complète.
    if (params.p_values) {
      params = { ...params, p_values: await root.TitanAccordsCompte.ajoutPourEnvoi(params.p_values, s) };
      if (!encore(c)) throw new Error("AUTH_REQUIRED");
      if (!Object.keys(params.p_values).length) throw new Error("NOTHING_TO_COMPLETE");
    }
    const r = await c.client.rpc(nom, params).setHeader("Authorization", `Bearer ${s.access_token}`);
    if (!encore(c)) throw new Error("AUTH_REQUIRED");
    if (r.error) throw r.error;
    return r.data;
  }

  /** Ce qui est vide dans une séance du compte : ["distance", "elevation"…], ou null quand le choix ne peut pas être proposé. */
  async function manques(log) {
    const c = compte();
    if (absente || !UUID.test(String(log?.id)) || !c.id || String(c.id).startsWith("guest_") || (log.syncStatus && log.syncStatus !== "confirmed") || log.archived_at || !navigator.onLine || !c.client?.rpc) return null;
    try {
      const r = await Promise.race([appeler(c, "titan_session_gaps_v1", { p_id: log.id }), new Promise((ok) => { setTimeout(() => ok(null), ATTENTE); })]);
      return Array.isArray(r) ? r : null;
    } catch (e) {
      if (inconnue(e)) absente = true;
      return null;
    }
  }

  const FAUTES = { SESSION_VERSION_CONFLICT: "conflit", NOTHING_TO_COMPLETE: "rien", AUTH_REQUIRED: "compte", SESSION_NOT_FOUND: "absente", MATCH_UNKNOWN: "absente" };
  /** Remplit la séance, puis place la réponse du compte dans le journal de cet appareil. valeurs vient de TitanSessionMatch.complement. */
  async function remplir(log, valeurs, ref = null) {
    const c = compte();
    if (!navigator.onLine) throw new Error(T("fautes.horsLigne"));
    let data;
    try { data = await appeler(c, "titan_complete_session_v1", { p_id: log.id, p_revision: log.revision || 1, p_values: valeurs, p_ref: ref }); }
    catch (e) { throw new Error(T(`fautes.${FAUTES[String(e?.message || "").trim()] || "autre"}`)); }
    if (data?.id !== log.id || data.user_id !== c.id) throw new Error(T("fautes.autre"));
    const row = { ...data, cat: data.category || data.cat, syncStatus: "confirmed" };
    root.state.history = [...(root.state.history || []).filter((l) => l.id !== row.id), row];
    root.TitanQueue?.saveHistory?.(c.id, [...root.state.history, ...(root.state.archivedHistory || [])]).catch(() => {});
    root.TitanMatches?.invalidate?.();
    root.saveState?.();
    root.dispatchEvent(new CustomEvent("titan:history-updated"));
    return row;
  }

  /** « distance 10,02 km, dénivelé 122 m » : ce qui sera ajouté. Un bassin se lit en mètres. */
  function dire(valeurs, sport) {
    const ecrit = { distance: (v) => (root.TitanSports?.unitOf?.(sport) === "m" ? `${F().number(Math.round(v * 1000))} m` : F().distance(v)), elevation: (v) => `${F().number(Math.round(v))} m`, avg_hr: (v) => `${Math.round(v)} bpm` };
    return M().FILL.filter((f) => valeurs[f]).map((f) => `${T(`noms.${f}`)} ${ecrit[f](valeurs[f].value)}`).join(", ");
  }
  const nommer = (source) => (/^(gpx|fit|tcx)$/.test(source) ? T("fichier", { format: source.toUpperCase() }) : M().SOURCES[source] || "");
  /** « Complétée avec le fichier FIT : distance, dénivelé. » : une phrase par source. Ce que la personne a écrit elle-même ne se dit pas. */
  function provenance(log) {
    const par = {};
    for (const { field, source } of M()?.completed?.(log) || []) if (source !== "manual" && nommer(source)) (par[source] ||= []).push(T(`noms.${field}`));
    return Object.entries(par).map(([source, noms]) => T("avec", { source: nommer(source), quoi: noms.join(", ") }));
  }

  root.TitanCompleter = { manques, remplir, dire, provenance };
})(window);
