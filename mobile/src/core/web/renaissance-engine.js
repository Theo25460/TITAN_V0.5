(function (root) {
  "use strict";
  const C = root.TitanCodex;
  // v300: same curve as the server (500 × L^1.3); TitanEffort is the single source when loaded.
  const levelRequirement = (level) =>
    root.TitanEffort?.levelRequirement(level) ??
    Math.round(500 * Math.pow(Math.max(1, Number(level) || 1), 1.3));
  const rank = (level) =>
    [...C.ranks].reverse().find((r) => level >= r.level) || C.ranks[0];
  const activeLogs = (logs, now = Date.now()) =>
    (logs || []).filter(
      (l) =>
        !l.archived_at &&
        Number.isFinite(new Date(l.date).getTime()) &&
        new Date(l.date).getTime() <= now,
    );
  // The day of a session and the active days follow the one rule of js/training-store.js.
  const clock = (l) => (root.TitanTraining?.at ? root.TitanTraining.at(l) : new Date(l.date));
  const dayOf = (l) => (root.TitanTraining?.dayOf ? root.TitanTraining.dayOf(l) : new Date(l.date).toLocaleDateString("sv-SE"));
  const activeDays = (list) => root.TitanTraining.activeDays(list, (l) => (root.TitanProgress?.minutesOf ? root.TitanProgress.minutesOf(l).minutes : root.TitanTraining.duration(l) ?? 15)); // 15 minutes: the estimate of js/core/effort.js
  function weeklyQuests(logs, goal = 3, now = new Date(), prefs = {}) {
    const start = new Date(now);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    start.setHours(0, 0, 0, 0);
    const week = activeLogs(logs, now.getTime()).filter(
      (l) => clock(l) >= start,
    );
    const days = activeDays(week).size;
    const noted = week.filter(
      (l) =>
        String(l.details?.note || l.details?.notes || "").trim().length >= 10,
    );
    const timed = week.filter(
      (l) =>
        root.TitanTraining?.duration(l) !== null &&
        root.TitanTraining?.duration(l) > 0,
    );
    const quests = [
      {
        id: "rhythm",
        name: "Un rythme à toi",
        text: `Ton repère choisi : ${goal} séances cette semaine.`,
        value: week.length,
        target: goal,
        unit: "séances",
        icon: "flag",
        href: "/training",
      },
      {
        id: "perspective",
        name: "Une trace qui compte",
        text: "Note un ressenti ou un repère à retrouver.",
        value: Math.min(1, noted.length),
        target: 1,
        unit: "séance annotée",
        icon: "journal",
        href: "/journal",
      },
      {
        id: "context",
        name: "Des données lisibles",
        text: "Renseigne la durée de deux séances pour mieux les comparer.",
        value: Math.min(2, timed.length),
        target: 2,
        unit: "durées renseignées",
        icon: "clock",
        href: "/journal",
      },
      {
        id: "return",
        name: "Le plaisir de revenir",
        text: "Pratique sur deux jours, à ton rythme.",
        value: Math.min(2, days),
        target: 2,
        unit: "jours actifs",
        icon: "leaf",
        href: "/training",
      },
    ];
    // Favorites opt into a suggestion. Other disciplines still fill the common
    // missions; previous complete weeks keep this personal target stable.
    const favorites = Array.isArray(prefs?.favoriteSports)
      ? [...new Set(prefs.favoriteSports.filter((s) => typeof s === "string" && s.trim()))] : [];
    if (favorites.length) {
      const since = new Date(start); since.setDate(since.getDate() - 28);
      const recent = activeLogs(logs, now.getTime()).filter((l) => clock(l) >= since && clock(l) < start);
      const counts = new Map(favorites.map((sport) => [sport, recent.filter((l) => l.sport === sport).length]));
      const sport = [...favorites].sort((a, b) => counts.get(b) - counts.get(a))[0];
      const target = Math.min(2, Math.max(1, Math.ceil(counts.get(sport) / 4)), Math.max(1, Math.floor(Number(goal)) || 1));
      const label = root.TitanSports?.label?.(sport) || root.SPORTS_CONFIG?.[sport]?.label || sport;
      quests.push({id: "sport-rhythm", sport, name: `Ton repère · ${label}`,
        text: `Facultatif : ${target} séance${target > 1 ? "s" : ""} de ${label}, selon tes envies. Les jours de repos ne retirent rien.`,
        value: Math.min(target, week.filter((l) => l.sport === sport).length), target,
        unit: target > 1 ? "séances" : "séance", icon: "leaf", href: "/training"});
    }
    return quests;
  }

  function weeklyQuestPaths(logs, goal, now, prefs = {}) {
    const journal = (logs || []).filter((l) => l?.sport && (!l.syncStatus || l.syncStatus === "confirmed"));
    const quests = weeklyQuests(journal, goal, now, prefs);
    const note = quests.find((q) => q.id === "perspective");
    const context = quests.find((q) => q.id === "context");
    if (prefs.cadencePaused) {
      return {
        main: note,
        alternatives: [context, { id: "rest", name: "Garder la pause", text: "Laisse la semaine ouverte à ton rythme.", href: "/prevoir" }],
        why: "Ton repère de jours actifs est en pause. Tu peux simplement garder une trace si tu en as envie.",
      };
    }
    const activeDays = quests.find((q) => q.id === "return");
    const favorite = quests.find((q) => q.id === "sport-rhythm");
    return favorite ? {
      main: { ...favorite, href: `/training?sport=${encodeURIComponent(favorite.sport)}` },
      alternatives: [activeDays, note],
      why: "Ce sport fait partie de tes favoris. Les deux autres pistes conviennent à toutes les disciplines.",
    } : {
      main: activeDays,
      alternatives: [note, context],
      why: "Ton journal permet de retrouver tes jours actifs, quels que soient les sports que tu pratiques.",
    };
  }
  // A receipt confirms rewards, but only fresh account-matched server evidence
  // explicitly naming the session can attribute a chapter contribution.
  function sessionImpact({logId, owner, status, rewardHeld = false, historical = false, snapshot, snapshotReady = false} = {}) {
    if (historical) return {state: "historical", text: "Séance ajoutée à ton historique. Consulte ton aventure pour son état confirmé."};
    const pending = {state: "pending", text: rewardHeld
      ? "Séance enregistrée. Son effet sur l’aventure attend la fin de la vérification."
      : "L’effet de cette séance sur l’aventure attend sa confirmation."};
    if (status !== "confirmed" || rewardHeld || !snapshotReady || !snapshot || snapshot.local || !owner || snapshot.owner !== owner || !logId) return pending;
    const active = (snapshot.campaigns || []).filter((c) => c.chapter > 0 && c.chapter <= 9);
    if (!active.length) return {state: "confirmed", text: "Aucun monde actif. Choisis un monde pour retrouver sa prochaine étape sportive."};
    const campaigns = active.filter((c) => c.evidence?.source_ids?.includes(logId));
    const campaign = campaigns.find((c) => c.id === snapshot.selected_world) || campaigns[0];
    if (!campaign) return {state: "confirmed", text: "Séance confirmée. L’état reçu n’attribue pas de nouvelle avancée de chapitre à cette séance. Consulte la prochaine étape de ton monde."};
    const days = Math.max(0, Math.min(Number(campaign.evidence.days) || 0, Number(campaign.target) || 0));
    const plural = campaign.target > 1 ? "s" : "";
    return {state: "confirmed", campaignId: campaign.id,
      text: `Cette séance compte dans le chapitre ${campaign.chapter} : ${days}/${campaign.target} jour${plural} actif${plural} confirmé${plural}.`};
  }
  /** Discovery estimate with the server rules: effort XP, 1800/day, nothing for history sessions. */
  function simulate(logs) {
    let xp = 0,
      level = 1;
    const daily = new Map();
    const E = root.TitanEffort;
    for (const l of activeLogs(logs)) {
      const created = new Date(l.created_at || Date.now()).getTime();
      if (E?.isHistorical(l.date, created)) continue;
      const day = dayOf(l);
      const reward = E
        ? E.effort({ sport: l.sport, profile: root.SPORTS_CONFIG?.[l.sport]?.balanceProfile, unit: l.unit, val: l.val, details: l.details }).xp
        : Math.floor((root.TitanTraining?.duration(l) || 15) * 10);
      daily.set(day, Math.min(E?.DAILY_XP_CAP || 1800, (daily.get(day) || 0) + reward));
    }
    for (const amount of daily.values()) xp += amount;
    while (xp >= levelRequirement(level) && level < 100) {
      xp -= levelRequirement(level);
      level++;
    }
    return { xp, level, next_level_xp: levelRequirement(level) };
  }
  const api = {
    levelRequirement,
    rank,
    activeLogs,
    weeklyQuests,
    weeklyQuestPaths,
    sessionImpact,
    simulate,
    snapshot: null,
    status: "loading",
    error: null,
  };
  root.TitanAdventure = api;
  if (typeof document === "undefined") return;
  const owner = () => root.state?.user?.id;
  const isGuest = (id) => String(id || "").startsWith("guest_");
  const key = (id) => `titan_adventure_v1:${id}`;
  let pending = null,
    sequence = 0,
    lastOwner = null;
  function readLocal(id) {
    try {
      const s = JSON.parse(localStorage.getItem(key(id)) || "null");
      return s?.owner === id ? s : null;
    } catch {
      return null;
    }
  }
  // Render the owner's last known character immediately; the next refresh still validates it.
  const cachedAtBoot = owner() ? readLocal(owner()) : null;
  if (cachedAtBoot) {
    api.snapshot = cachedAtBoot;
    api.status = "cached";
    lastOwner = cachedAtBoot.owner;
  }
  function guestSnapshot(id) {
    const saved = readLocal(id) || {};
    const history = activeLogs(root.state?.history);
    const campaigns = C.worlds.map((w) => {
      const old = saved.campaigns?.find((c) => c.id === w.id),
        chapter = old?.chapter || 0;
      const consumed = new Set(
        (saved.rewards || [])
          .filter((r) => r.world === w.id)
          .flatMap((r) => r.source_ids || []),
      );
      const eligible =
        chapter > 0 && chapter < 10
          ? history.filter(
              (l) =>
                !consumed.has(l.id) &&
                new Date(l.created_at || l.date) >= new Date(old.started_at) &&
                dayOf(l) >= dayOf({ ...l, date: old.started_at }) &&
                (old.route !== "journal" ||
                  String(l.details?.note || l.details?.notes || "").trim()
                    .length >= 10),
            )
          : [];
      const active = activeDays(eligible);
      const unique = [
        ...new Map(eligible.filter((l) => active.has(dayOf(l))).map((l) => [dayOf(l), l])).values(),
      ];
      // Guardian trial (chapter 9): 150 effort minutes, at most 90 counted per day.
      const effortByDay = new Map();
      for (const l of eligible) {
        const m = root.TitanProgress?.effortOf(l)?.effortMinutes || 0;
        effortByDay.set(dayOf(l), (effortByDay.get(dayOf(l)) || 0) + m);
      }
      const effort = Math.round([...effortByDay.values()].reduce((n, m) => n + Math.min(90, m), 0));
      return {
        id: w.id,
        tier: w.tier,
        chapter,
        route: old?.route || "rhythm",
        started_at: old?.started_at || null,
        target: w.chapters[chapter - 1]?.target || 0,
        effort_target: chapter === 9 ? 150 : 0,
        evidence: { days: unique.length, effort, source_ids: unique.map((l) => l.id) },
        completed_at: old?.completed_at || null,
      };
    });
    return {
      version: 1,
      owner: id,
      ...simulate(history),
      credits: 0,
      plus: false,
      avatar: saved.avatar || "scout",
      selected_world: saved.selected_world || "aube",
      revision: saved.revision || 0,
      rewards: saved.rewards || [],
      campaigns,
      generated_at: new Date().toISOString(),
      local: true,
    };
  }
  function publish(s, status = "ready") {
    if (s?.owner !== owner()) return;
    api.snapshot = s;
    api.status = status;
    api.error = null;
    lastOwner = s.owner;
    try {
      localStorage.setItem(key(s.owner), JSON.stringify(s));
    } catch {}
    root.dispatchEvent(new CustomEvent("titan:adventure-updated"));
  }
  async function rpc(name, params, id) {
    const session = (await root.titanClient?.auth.getSession())?.data?.session;
    if (session?.user?.id !== id || owner() !== id)
      throw new Error("AUTH_REQUIRED");
    const response = await (root.titanFetch || fetch)(
      `${root.TITAN_SUPABASE_URL}/rest/v1/rpc/${name}`,
      {
        method: "POST",
        headers: {
          apikey: root.TITAN_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(params),
        signal: AbortSignal.timeout(15000),
      },
    );
    // E4.1 (E1-17): a gateway or CDN error answers an HTML page; reading it as JSON threw « Unexpected token '<' ».
    const value = await response.json().catch(() => ({ message: response.ok ? "ADVENTURE_UNAVAILABLE" : null }));
    if (!response.ok || value?.message === "ADVENTURE_UNAVAILABLE") throw new Error(value.message || "ADVENTURE_UNAVAILABLE");
    if (owner() !== id) throw new Error("ACCOUNT_CHANGED");
    return value;
  }
  /** One currency: the village has just changed the balance of this account. The next read of the server still has the last word. */
  api.balance = function (credits) {
    const s = api.snapshot || readLocal(owner());
    if (!s || s.local || s.owner !== owner() || s.credits === credits) return;
    publish({ ...s, credits }, api.status === "loading" ? "cached" : api.status);
  };
  api.refresh = async function ({ force = false } = {}) {
    const id = owner();
    if (!id) return;
    if (lastOwner !== id) {
      api.snapshot = null;
      api.status = "loading";
      lastOwner = id;
    }
    if (isGuest(id)) {
      publish(guestSnapshot(id));
      return api.snapshot;
    }
    if (pending?.owner === id && !force) return pending.promise;
    const seq = ++sequence;
    const promise = (async () => {
      try {
        const s = await rpc("titan_adventure_snapshot", {}, id);
        if (seq === sequence) { publish(s); if (s?.owner === id) api.readAt = Date.now(); }
        return s;
      } catch (error) {
        if (owner() !== id || seq !== sequence) return;
        api.error = error.message;
        const cached = readLocal(id);
        if (cached) publish(cached, "cached");
        else {
          api.status = "error";
          root.dispatchEvent(new CustomEvent("titan:adventure-updated"));
        }
      } finally {
        if (pending?.sequence === seq) pending = null;
      }
    })();
    pending = { owner: id, sequence: seq, promise };
    return promise;
  };
  api.action = async function (action, params = {}) {
    const id = owner(),
      s = api.snapshot;
    if (!s || s.owner !== id) throw new Error("ADVENTURE_UNAVAILABLE");
    if (isGuest(id)) {
      const next = structuredClone(guestSnapshot(id));
      const c = next.campaigns.find((c) => c.id === params.world);
      if (action === "avatar") {
        const a = [...C.avatars, ...C.portraits].find((a) => a.id === params.avatar);
        if (!a || a.level > next.level) throw new Error("AVATAR_LOCKED");
        next.avatar = a.id;
      } else {
        if (!c) throw new Error("INVALID_WORLD");
        if (action === "start" && !c.chapter) {
          c.chapter = 1;
          c.target = C.worlds.find((w) => w.id === c.id).chapters[0].target;
          c.route = params.route || "rhythm";
          c.started_at = new Date().toISOString();
        }
        if (action === "claim") {
          if (c.chapter !== params.chapter || c.evidence.days < c.target)
            throw new Error("QUEST_INCOMPLETE");
          if ((c.effort_target || 0) > (c.evidence.effort || 0))
            throw new Error("GUARDIAN_EFFORT_INCOMPLETE");
          next.rewards.push({
            world: c.id,
            chapter: c.chapter,
            source_ids: c.evidence.source_ids,
            earned_at: new Date().toISOString(),
          });
          c.chapter++;
          c.started_at = new Date().toISOString();
          c.evidence = { days: 0, effort: 0, source_ids: [] };
          c.target =
            C.worlds.find((w) => w.id === c.id).chapters[c.chapter - 1]
              ?.target || 0;
          if (c.chapter === 10) c.completed_at = new Date().toISOString();
        }
        next.selected_world = c.id;
      }
      next.revision++;
      // A local action is only successful once it can survive a reload.
      try {
        localStorage.setItem(key(id), JSON.stringify(next));
      } catch {
        throw new Error("LOCAL_STORAGE_UNAVAILABLE");
      }
      publish(next);
      return next;
    }
    ++sequence; // discard an older in-flight snapshot when the mutation starts
    pending = null; // invalidated reads must not absorb a later normal refresh
    const next = await rpc(
      "titan_adventure_action",
      {
        p_action: action,
        p_world: params.world || null,
        p_route: params.route || "rhythm",
        p_avatar: params.avatar || null,
        p_revision: s.revision,
        p_chapter: params.chapter || null,
        p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      id,
    );
    // A read started while the action was pending can still carry the old revision.
    // Only a successful confirmation closes that read generation; errors leave it usable.
    ++sequence;
    pending = null;
    publish(next);
    return next;
  };
  api.message = (error) =>
    ({
      LOCAL_STORAGE_UNAVAILABLE:
        "Le stockage de cet appareil est indisponible. La modification n’a pas été enregistrée. Libère de l’espace puis réessaie.",
      ADVENTURE_CONFLICT:
        "Ta progression a changé sur un autre écran. Actualise puis réessaie.",
      TITAN_PLUS_REQUIRED:
        "Cette région n’est pas accessible pour le moment. Tes acquis sont conservés.",
      AUTH_REQUIRED: "Reconnecte-toi pour retrouver ta progression.",
      QUEST_INCOMPLETE: "La mission n’est pas encore terminée.",
      GUARDIAN_EFFORT_INCOMPLETE:
        "Le gardien attend encore de l’effort : consulte l’objectif affiché pour ce chapitre, 90 minutes au plus comptées par jour.",
      AVATAR_LOCKED: "Ce portrait se débloque à un prochain niveau.",
    })[error?.message] ||
    "La progression n’a pas pu être confirmée. Tes séances restent conservées. Réessaie dans un instant.";
  let refreshTimer;
  const schedule = () => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => api.refresh(), 150);
  };
  root.addEventListener("titan:history-updated", schedule);
  root.addEventListener("online", schedule);
  document.addEventListener("DOMContentLoaded", schedule);
  // D1 (backlog, E4.1 D1-07): coming back to the tab reads the snapshot again only when the one on screen is more than 5 minutes old;
  // a session saved, the network coming back or an action still refresh at once.
  const FRESH_MS = 5 * 60 * 1000;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    const fresh = api.readAt && Date.now() - api.readAt < FRESH_MS && api.snapshot?.owner === owner() && !isGuest(owner());
    if (!fresh) schedule();
  });
  schedule();
})(typeof window === "undefined" ? globalThis : window);
