/* V1.6.2 — Rapprochement des séances, website side. The rules are shared with Android (js/core/session-match.js); this file only
   reads the server links (titan_session_matches_v1) and sends the athlete's reversible decision (titan_resolve_session_match_v1);
   js/app/seances.js and js/app/detail-seance.js show them. The server stays the authority: after a decision, the sessions it touched
   are read back from training_logs and placed in the local history, so totals, records and the journal change only when it says so. */
(function () {
  "use strict";
  const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const owner = () => window.state?.user?.id || "";
  const isGuest = () => !owner() || String(owner()).startsWith("guest_");
  const ERR = {
    MATCH_SOURCE_UNKNOWN: "Ce rapprochement date d’avant le détail des sources. Relance l’import depuis la source pour pouvoir le séparer.",
    MATCH_SESSION_GONE: "Ta séance d’origine est archivée : restaure-la d’abord pour y rattacher cet import.",
    MATCH_UNKNOWN: "Ce rapprochement n’existe plus dans ton compte. Recharge la page.",
    RATE_LIMITED: "Trop de décisions en peu de temps. Réessaie dans une heure.",
    TRAINING_RATE_LIMIT: "Trop de séances créées en peu de temps. Réessaie plus tard.",
  };
  const message = (error) => ERR[String(error?.message || "").trim()] || "La décision n’a pas été enregistrée. Réessaie dans un instant.";

  /* The account's recent links, once per history change (a row of the list says « À vérifier » or « 2 sources »). */
  let cache = { owner: "", at: 0, rows: null, pending: null };
  window.addEventListener("titan:account-changing", () => { cache = { owner: "", at: 0, rows: null, pending: null }; });
  async function recent() {
    if (isGuest() || !window.titanClient?.rpc || !navigator.onLine) return [];
    const me = owner();
    if (cache.owner === me && cache.rows && Date.now() - cache.at < 120000) return cache.rows;
    if (cache.owner === me && cache.pending) return cache.pending;
    const pending = Promise.resolve(window.titanClient.rpc("titan_session_matches_v1", {})).then(({ data, error }) => {
      if (error || !Array.isArray(data) || owner() !== me) return [];
      cache = { owner: me, at: Date.now(), rows: data, pending: null };
      return data;
    }).catch(() => []);
    cache = { owner: me, at: 0, rows: cache.owner === me ? cache.rows : null, pending };
    return pending;
  }
  const invalidate = () => { cache = { owner: "", at: 0, rows: null, pending: null }; };

  /** What the links already read say of a session: a question for the athlete, a separated session, or how many sources it has. */
  function etat(log, rows) {
    const mine = log?.id ? (rows || []).filter((r) => r.log_id === log.id || r.linked_log_id === log.id) : [];
    if (!mine.length) return null;
    if (mine.some((r) => r.needs_review)) return { kind: "review" };
    return mine.some((r) => r.status === "imported" && r.log_id === log.id) ? { kind: "split" } : { kind: "linked", sources: mine.length + 1 };
  }

  /** Read back the sessions a decision touched, place them in the local history (the server decides what counts). */
  async function refreshRows(ids, me) {
    const list = [...new Set(ids.filter((id) => id && UUID.test(String(id))))];
    if (!list.length) return;
    const { data } = await window.titanClient.from("training_logs").select("*").in("id", list).eq("user_id", me);
    if (owner() !== me || !Array.isArray(data)) return;
    for (const row of data) window.TitanSessions?.place?.({ ...row, cat: row.category || row.cat, syncStatus: "confirmed" });
    window.TitanQueue?.saveHistory?.(me, [...(window.state.history || []), ...(window.state.archivedHistory || [])]).catch(() => {});
    window.saveState?.();
    window.dispatchEvent(new CustomEvent("titan:history-updated"));
  }

  /** The athlete's decision, sent to the server, then read back. Reversible: the opposite action stays offered in the session. */
  async function decider(source, ref, decision) {
    const me = owner();
    if (!navigator.onLine) throw new Error("Hors ligne : ce choix demande une connexion.");
    const { data, error } = await Promise.resolve(window.titanClient.rpc("titan_resolve_session_match_v1", { p_source: source, p_external_id: ref, p_decision: decision })).catch((e) => ({ data: null, error: e }));
    if (owner() !== me) return null;
    if (error || !data) throw new Error(message(error));
    invalidate();
    await refreshRows([data.log_id, data.linked_log_id, data.split_log_id], me);
    return data;
  }

  window.TitanMatches = { recent, etat, invalidate, decider };
})();
