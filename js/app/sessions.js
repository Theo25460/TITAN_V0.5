/* TITAN 300 — operations on recorded sessions (find, correct, archive, restore, duplicate).
   Accounts go through the titan_update_training_session RPC (revision check, server-side validation);
   discovery sessions are rewritten in the device store. Corrections never change rewards already given. */
(function () {
  "use strict";
  const idOf = (l) => String(l?.client_event_id || l?.details?.client_event_id || l?.id || "");
  const all = () => [...(window.state?.history || []), ...(window.state?.archivedHistory || [])];
  const isGuest = () => String(window.state?.user?.id || "").startsWith("guest_");
  const accountContext = () => ({ owner: window.state?.user?.id, client: window.titanClient, epoch: window.titanAccountTransition?.epoch });
  const currentAccount = ({ owner, client, epoch }) => owner === window.state?.user?.id && client === window.titanClient
    && epoch === window.titanAccountTransition?.epoch && !window.titanAccountTransition?.active;
  const changedAccount = "Le compte a changé. Rouvre la séance depuis son journal.";

  function find(id) {
    const key = String(id || "");
    return all().find((l) => idOf(l) === key || String(l.id) === key) || null;
  }

  /** Source links can address sessions older than the bounded device history. No cache write.
      B2 C2-04: what was really searched is said with the answer, so a page never claims more than it checked:
      { log, checked: "device" | "account" } — "account" only when the server answered (archives included, by id or by the
      client_event_id that links often carry). Offline or without a client: an error with code "OFFLINE"; a server failure: "SERVER". */
  async function lookup(id) {
    const owner = window.state?.user?.id;
    const key = String(id || "");
    const local = find(key);
    if (local && (!local.user_id || local.user_id === owner)) return { log: local, checked: "device" };
    if (!owner || isGuest() || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(key)) return { log: null, checked: "device" };
    if (!navigator.onLine || !window.titanClient) throw Object.assign(new Error("Hors ligne : impossible de vérifier cette séance pour l’instant."), { code: "OFFLINE" });
    // The same read of training_logs as before, on the id; when no row has that id, one more read on the client_event_id that
    // links often carry (unique per owner: training_event_unique). Each answer is checked against the owner and the identifier.
    const read = async (col) => {
      const { data, error } = await window.titanClient.from("training_logs").select("*").eq(col, key).eq("user_id", owner).maybeSingle();
      if (window.state?.user?.id !== owner) return { moved: true };
      if (error) throw Object.assign(new Error("La séance n’a pas répondu. Réessaie dans un instant."), { code: "SERVER" });
      return { data };
    };
    let answer = await read("id");
    if (!answer.moved && !answer.data) answer = await read("client_event_id");
    if (answer.moved) return { log: null, checked: "device" };
    const data = answer.data;
    const row = data && data.user_id === owner && (String(data.id) === key || String(data.client_event_id || "") === key) ? data : null;
    return { log: row ? { ...row, cat: row.category || row.cat, syncStatus: "confirmed" } : null, checked: "account" };
  }
  async function resolve(id) {
    return (await lookup(id)).log;
  }

  function place(row) {
    const key = idOf(row);
    window.state.history = (window.state.history || []).filter((l) => idOf(l) !== key && l.id !== row.id);
    window.state.archivedHistory = (window.state.archivedHistory || []).filter((l) => idOf(l) !== key && l.id !== row.id);
    (row.archived_at ? window.state.archivedHistory : window.state.history).push(row);
  }

  function summarizeExercises(exercises) {
    return exercises.map((ex) => {
      const rows = ex.setRows.map((s) => ({ weight: Number(s.weight) || 0, reps: Math.max(1, Math.round(Number(s.reps) || 1)), rir: s.rir === null || s.rir === "" || s.rir === undefined ? null : Number(s.rir) }));
      return {
        ...ex,
        setRows: rows,
        sets: rows.length,
        totalReps: rows.reduce((n, s) => n + s.reps, 0),
        volume: rows.reduce((n, s) => n + s.weight * s.reps, 0),
        weight: Math.max(0, ...rows.map((s) => s.weight)),
      };
    });
  }

  function applyLocally(log, patch) {
    const row = { ...log, revision: (log.revision || 1) + 1, syncStatus: "local", details: { ...(log.details || {}) } };
    if ("val" in patch) {
      row.val = patch.val;
      row.details.val1 = patch.val;
    }
    if ("date" in patch) {
      row.date = patch.date;
      row.details.performedAt = patch.date;
    }
    if ("note" in patch) row.details.note = patch.note;
    if ("elevation" in patch) {
      if (patch.elevation === null) delete row.details.elevation;
      else row.details.elevation = patch.elevation;
    }
    if ("exercises" in patch) {
      row.details.exercises = summarizeExercises(patch.exercises);
      // N2 : à plusieurs sports, la ligne garde ses minutes ou ses kilomètres ; ses séries n'en sont qu'une partie.
      if (!window.TitanStructure?.estCombinee(log)) {
        const volume = row.details.exercises.reduce((n, ex) => n + ex.volume, 0);
        row.val = volume || row.details.exercises.reduce((n, ex) => n + ex.totalReps, 0);
        row.unit = volume ? "kg" : "reps";
        row.details.unitOverride = row.unit;
        row.details.val1 = row.val;
      }
    }
    if ("extras" in patch) row.details.extras = { ...(row.details.extras || {}), ...patch.extras };
    if ("duration" in patch) {
      row.details.duration = patch.duration;
      row.details.val2 = patch.duration;
      if (patch.duration === null && row.details.gpxStats) {
        row.details.gpxStats = { ...row.details.gpxStats };
        delete row.details.gpxStats.movingMinutes;
        delete row.details.gpxStats.durationSource;
      }
    }
    // The file keeps its measure; the duration that counts is the one just written.
    const file = row.details.gpxStats;
    if (patch.duration > 0 && file) {
      row.details.gpxStats = { ...file, durationSource: "declared" };
      if (Number(file.movingMinutes) === Number(patch.duration)) delete row.details.gpxStats.durationSource;
    }
    if ("archived" in patch) row.archived_at = patch.archived ? new Date().toISOString() : null;
    delete row.details.summary;
    return row;
  }

  const MESSAGES = {
    CONFLICT: "Cette séance a changé sur un autre appareil. Recharge le journal puis recommence.",
    SESSION_INVALID: "Une valeur n’est pas valide pour cette séance.",
    EXERCISES_INVALID: "Garde entre 1 et 30 exercices.",
    SETS_INVALID: "Chaque exercice garde entre 1 et 30 séries.",
    SET_INVALID: "Une série a une charge ou un nombre de répétitions invalide.",
    RIR_INVALID: "Le RIR va de 0 à 10, ou reste vide.",
    DURATION_INVALID: "La durée va de 1 minute à 24 heures.",
    EXTRAS_INVALID: "Une mesure du sport n’est pas valide.",
    ELEVATION_INVALID: "Le dénivelé va de 0 à 12 000 m, pour une séance mesurée en km.",
    PATCH_INVALID: "Le serveur n’accepte pas encore cette correction. Réessaie après sa prochaine mise à jour.",
    RATE_LIMITED: "Beaucoup de modifications en peu de temps. Réessaie dans un moment.",
    SESSION_MATCH_JOINED: "Cette séance a été réunie avec une autre : la restaurer la compterait deux fois. Ouvre « Sources » et choisis « Séparer en deux séances ».",
    TRAINING_RATE_LIMIT: "Beaucoup de séances ou de modifications en peu de temps. Réessaie dans un moment.",
  };
  function humanize(error) {
    const raw = String(error?.message || error || "");
    const code = Object.keys(MESSAGES).find((k) => raw.includes(k));
    return new Error(code ? MESSAGES[code] : raw || "Modification impossible pour le moment.");
  }

  async function update(log, patch) {
    const account = accountContext();
    const { owner, client } = account;
    if (!owner) throw new Error("Session indisponible.");
    if (!currentAccount(account) || (log.user_id && log.user_id !== owner)) throw new Error(changedAccount);
    if (isGuest()) {
      const row = applyLocally(log, patch);
      await window.TitanQueue.saveGuestSession(owner, row);
      if (!currentAccount(account)) return null;
      place(row);
      window.saveState?.();
      window.dispatchEvent(new CustomEvent("titan:history-updated"));
      return row;
    }
    if (log.syncStatus && log.syncStatus !== "confirmed")
      throw new Error("Cette séance attend encore la synchronisation. Elle est conservée sur cet appareil ; tu pourras la corriger une fois envoyée.");
    if (!navigator.onLine || !client) throw new Error("Hors ligne : la correction d’une séance déjà synchronisée demande une connexion.");
    const { data: auth, error: authError } = await client.auth.getSession();
    if (!currentAccount(account)) return null;
    const session = auth?.session;
    if (authError || !session?.access_token || session.user?.id !== owner) throw new Error(changedAccount);
    // R7 : sans accord enregistré, une donnée de santé peut s'effacer, jamais se poser.
    const envoi = await window.TitanAccordsCompte.patchPourEnvoi(patch, session);
    if (!currentAccount(account)) return null;
    const { data, error } = await client.rpc("titan_update_training_session", { p_id: log.id, p_revision: log.revision || 1, p_patch: envoi })
      .setHeader("Authorization", `Bearer ${session.access_token}`);
    if (!currentAccount(account)) return null;
    if (error) throw humanize(error);
    if (data?.user_id !== owner || data.id !== log.id) throw new Error("Le serveur n’a pas confirmé la modification. Recharge le journal, puis réessaie.");
    const row = { ...data, cat: data.category || data.cat, syncStatus: "confirmed" };
    place(row);
    window.TitanQueue.saveHistory(owner, [...window.state.history, ...window.state.archivedHistory]).catch(() => {
      if (currentAccount(account)) window.titanSetSyncStatus?.("error", "Cache hors ligne indisponible");
    });
    window.saveState?.();
    window.dispatchEvent(new CustomEvent("titan:history-updated"));
    return row;
  }

  const archive = (log) => update(log, { archived: true });
  const restore = (log) => update(log, { archived: false });

  /** « Refaire » opens the entry form prefilled. With { replaces }, it is « Corriger et renvoyer » of a refused session: the form keeps
      its date, time and note, and saving it replaces that refused entry (js/main.js logActivity). */
  function duplicate(log, { replaces = null } = {}) {
    try {
      sessionStorage.setItem("titan_duplicate_session", JSON.stringify({ ownerId: window.state.user.id, log, replaces }));
    } catch {}
    location.href = `/training?sport=${encodeURIComponent(log.sport)}`;
  }

  /** The previous active session of the same sport, for comparisons. */
  function previousOf(log) {
    const t = new Date(log.date).getTime();
    return (window.state?.history || [])
      .filter((l) => l.sport === log.sport && idOf(l) !== idOf(log) && !l.archived_at && new Date(l.date).getTime() < t)
      .sort((a, b) => new Date(b.date) - new Date(a.date))[0] || null;
  }

  window.TitanSessions = { idOf, find, lookup, resolve, update, archive, restore, duplicate, previousOf, applyLocally, humanize, place };
})();
