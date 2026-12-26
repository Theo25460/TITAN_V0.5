/* V1.7.2 — Planifié et réalisé: the occurrences of the personal typical week (« semaine type », QG › Prévoir) tied to the sessions
   that really happened, with the same rules and words on the website and in the Android app (copied unchanged by
   mobile/scripts/sync-web-core.mjs). Pure: it reads a schedule and a journal and returns new values; it never changes a session.

   Storage. Everything lives in game_state.user.schedule, the preference the server already copies (titan_save_profile_state,
   allowlist key « schedule »), next to the seven day keys the clients have always read (monday … sunday):
   - schedule.revisions  { "<Monday>": { days, at } , "_": { days, at } }  the typical week in force FROM that week. "_" is the plan
                          known when tracking started (before V1.7.2), so older weeks are said to be « reconstituted ».
   - schedule.weeks      { "<Monday>": { v, ref: { days, at, source }, occ: { "<Monday>/<0-6>": decision } } }  one record per week
                          that has a decision: the reference of the start of that week, then the athlete's decisions.
   A decision is { kind: "move" | "replace" | "skip" | "link" | "none" | "reset", day?, sport?, session?, at }. Keyed objects (never
   arrays) so the website's three-way preference merge and merge() below combine two devices' decisions occurrence by occurrence.

   - schedule.weeks[…].poses { "<Monday>/<0-6>": { sport, minutes, note, at, ne?, une?, sur? } }  HUMAN DESIGN III, L4: the sessions put
                          or changed by hand on one day of that week (js/core/prevision.js). They are also written in ref.days, which the
                          published clients read; this keyed copy is what two devices combine day by day. une: planned once, not every
                          week. ne: when it was first put there; sur: what was in this place before it.

   Identity. An occurrence is « <Monday of its week>/<index of its planned day> » (0 = Monday): two devices that never talked compute
   the same identity. Days are calendar dates (YYYY-MM-DD), never instants: a session belongs to the local day of the zone it was
   recorded in (details.timezone), so travelling or reading the week from another time zone moves nothing.

   Rules (RULES).
   - The reference of a week is the typical week in force on its Monday. Editing the typical week during a week applies from the next
     Monday; this week keeps its start and changes only by an explicit decision (move, replace, skip). A first plan, made in a week
     that had nothing planned, applies at once.
   - A session is tied to an occurrence when it is clear: same sport, same (effective) day, and exactly as many such sessions as such
     occurrences. A session already noted when another one is planned for that day by hand is not that other one. Two eligible sessions for one occurrence, or a session of another sport on that day, is a question for the athlete.
   - Each occurrence counts at most once in the gaps between planned and done: as planned (no gap), moved, replaced, skipped or
     missed. A session tied to an occurrence is never counted again as « en plus ». Its real measures are the journal's.
   - A paused week (cadence pause) shows what was planned and what was done, and counts no gap for what was not done. */
(function (root) {
  "use strict";

  const VERSION = 1;
  const MAX_WEEKS = 26;
  const DAY_KEYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
  const DAY_NAMES = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
  const KINDS = ["move", "replace", "skip", "link", "none", "reset"];
  const RULES = Object.freeze({
    reference: "Semaine type en vigueur le lundi ; une modification en cours de semaine s’applique le lundi suivant.",
    link: "Même sport, même jour, une seule séance par occurrence : sinon TITAN te demande de choisir.",
    gap: "Chaque séance prévue compte une seule fois.",
    pause: "Une semaine en pause ne compte aucun écart pour ce qui n’a pas été fait.",
  });

  const isKey = (k) => typeof k === "string" && /^\d{4}-\d{2}-\d{2}$/.test(k);
  const utc = (k) => Date.UTC(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10)));
  const keyOfUtc = (t) => new Date(t).toISOString().slice(0, 10);
  /** Calendar arithmetic on date keys (no clock, no zone). */
  const addDays = (k, n) => keyOfUtc(utc(k) + n * 86400000);
  const dayIndex = (k) => (new Date(utc(k)).getUTCDay() + 6) % 7;
  const weekOf = (k) => addDays(k, -dayIndex(k));
  const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 86400000);

  const fmt = {};
  function zoneValid(zone) {
    if (typeof zone !== "string" || !zone) return false;
    try {
      fmt[zone] = fmt[zone] || new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
      return true;
    } catch {
      return false;
    }
  }
  /** The calendar day of an instant in a zone (the device's when the zone is unknown). */
  function localKey(instant, zone) {
    const d = new Date(instant);
    if (!Number.isFinite(d.getTime())) return null;
    if (zoneValid(zone)) {
      const parts = fmt[zone].formatToParts(d);
      const get = (t) => parts.find((p) => p.type === t)?.value || "";
      const k = `${get("year")}-${get("month")}-${get("day")}`;
      if (isKey(k)) return k;
    }
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  /** The day of a session: the one rule of js/training-store.js (the zone it was recorded in, Paris when it is missing or unknown). */
  const sessionDay = (log) => (root.TitanTraining?.dayOf ? root.TitanTraining.dayOf(log) || null : localKey(log?.date, zoneValid(log?.details?.timezone) ? log.details.timezone : "Europe/Paris"));
  const sessionId = (log) => String(log?.client_event_id || log?.details?.client_event_id || log?.id || "");
  const counted = (log) => {
    const T = root.TitanTraining;
    if (T?.counted) return T.counted(log);
    return !!log && !log.archived_at && !log.is_suspicious && log.syncStatus !== "error";
  };
  const familyOf = (sport) => root.TitanSports?.familyOf?.(sport) || null;
  const known = (sport) => typeof sport === "string" && !!sport && (!root.SPORTS_CONFIG || !!root.SPORTS_CONFIG[sport] || !!root.TitanSports?.conf?.(sport));

  /** The seven days of a typical week, from schedule.monday … sunday (or a stored days array). */
  function normDay(d) {
    if (!d || typeof d !== "object" || !known(d.sport)) return null;
    const m = Number(d.minutes);
    return { sport: d.sport, minutes: m > 0 && m <= 600 ? Math.round(m) : null, note: String(d.note || "").slice(0, 80) };
  }
  function typeDays(schedule) {
    const s = schedule && typeof schedule === "object" ? schedule : {};
    return DAY_KEYS.map((k) => normDay(s[k]));
  }
  const storedDays = (days) => (Array.isArray(days) && days.length === 7 ? days.map(normDay) : null);
  const sameDays = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const planned = (days) => (days || []).some(Boolean);

  function revisions(schedule) {
    const r = schedule?.revisions;
    if (!r || typeof r !== "object" || Array.isArray(r)) return [];
    return Object.entries(r)
      .filter(([k, v]) => (k === "_" || isKey(k)) && storedDays(v?.days))
      .map(([k, v]) => ({ from: k === "_" ? null : k, days: storedDays(v.days), at: v.at || null }))
      .sort((a, b) => (a.from === null ? -1 : b.from === null ? 1 : a.from < b.from ? -1 : 1));
  }
  function record(schedule, week) {
    const r = schedule?.weeks?.[week];
    return r && typeof r === "object" ? r : null;
  }

  const PLACES = [0, 1, 2, 3, 4, 5, 6];
  const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  const stampOf = (v) => String(v?.at || "");
  const later = (x, y) => (!x ? y : !y ? x : stampOf(y) > stampOf(x) ? y : x);
  /** The decision that concerns the session of this place. pour: the session it was taken for (its ne); without it, one taken before the
      session was put there spoke of another one. */
  function decisionOf(rec, id) {
    const d = isObj(rec?.occ) ? rec.occ[id] : null, p = isObj(rec?.poses) ? rec.poses[id] : null;
    if (!d || d.kind === "reset") return null;
    return p?.ne && (d.pour ? d.pour !== p.ne : stampOf(d) < p.ne) ? null : d;
  }
  /** The days of a week with the sessions put by hand since `since` (when the programme read here was written). */
  function withPoses(r, rec, week, since) {
    if (!isObj(rec?.poses)) return r;
    const days = [...r.days];
    for (const i of PLACES) { const p = rec.poses[`${week}/${i}`]; if (isObj(p) && stampOf(p) >= String(since || "")) days[i] = normDay(p); }
    return { ...r, days };
  }
  /** The first place without a session, or whose session was taken out. -1: the week is full. */
  const freePlace = (days, rec, week) => PLACES.find((i) => !days[i] || decisionOf(rec, `${week}/${i}`)?.kind === "skip") ?? -1;

  /* V1.7.4 — Objectifs et blocs d’entraînement (js/core/training-block.js writes them). A block is a multi-week programme that takes
     the place of the typical week during its weeks. schedule.blocks { "<id>": { layouts: { "<Monday>": layout } … } }: a layout is the
     whole block (start Monday, weeks of seven days) in force FROM that Monday, or { removed: true } with the range it removes. The
     layout of a week is the most recent one (by its time) among those whose Monday is not after that week: a layout is always written
     for a Monday not before the week it is written in, so a week already begun or closed never sees a later change. */
  function blockAt(schedule, week) {
    const blocks = schedule?.blocks;
    if (!blocks || typeof blocks !== "object" || Array.isArray(blocks) || !isKey(week)) return null;
    let best = null;
    for (const [id, b] of Object.entries(blocks)) {
      const lays = b?.layouts && typeof b.layouts === "object" && !Array.isArray(b.layouts) ? b.layouts : null;
      if (!lays) continue;
      let pick = null;
      for (const [from, l] of Object.entries(lays)) {
        if (!isKey(from) || from > week || !l || typeof l !== "object") continue;
        if (!pick || String(l.at || "") > String(pick.l.at || "") || (String(l.at || "") === String(pick.l.at || "") && from > pick.from)) pick = { from, l };
      }
      if (!pick || !isKey(pick.l.start) || weekOf(pick.l.start) !== pick.l.start) continue;
      const count = pick.l.removed ? Number(pick.l.count) || 0 : Array.isArray(pick.l.weeks) ? pick.l.weeks.length : 0;
      const index = daysBetween(pick.l.start, week) / 7;
      if (!Number.isInteger(index) || index < 0 || index >= count) continue;
      const w = pick.l.removed ? null : pick.l.weeks[index];
      const days = pick.l.removed ? null : storedDays(w?.days);
      if (!pick.l.removed && !days) continue;
      const c = { id, index, from: pick.from, at: pick.l.at || null, removed: !!pick.l.removed, days, kind: w?.kind || null, label: w?.label || null, origin: pick.l.origin || null, ...(typeof pick.l.restores === "string" ? { restores: pick.l.restores } : {}) };
      if (!best || String(c.at || "") > String(best.at || "")) best = c;
    }
    return best;
  }

  /** The reference of a week: what was planned on its Monday. source: week (kept with the week's decisions), revision (typical week
      in force that Monday), type (the typical week, nothing changed since), reconstructed (a past week before tracking started),
      block (V1.7.4: the week of a training block). A block layout written after a week's kept reference (a week not begun yet when the
      block changed) wins over it; a block removed from that week gives the typical week back. */
  function reference(schedule, week, { current } = {}) {
    const rec = record(schedule, week);
    const kept = storedDays(rec?.ref?.days);
    const blk = blockAt(schedule, week);
    // E4.1 (V176-02): an undone scenario compares with the time of the plan it gave back, not with the time of the undo.
    const blkAt = blk && typeof blk.restores === "string" ? blk.restores : blk?.at;
    if (blk && (!kept || String(blkAt || "") > String(rec.ref.at || ""))) {
      if (!blk.removed) return withPoses({ days: blk.days, source: "block", at: blk.at, block: { id: blk.id, index: blk.index, from: blk.from, kind: blk.kind, label: blk.label } }, rec, week, blkAt);
      return withPoses(typeReference(schedule, week, current), rec, week, blkAt);
    }
    if (kept) return withPoses({ days: kept, source: "week", at: rec.ref.at || null, ...(rec.ref.block ? { block: rec.ref.block } : {}) }, rec, week, rec.ref.at);
    return typeReference(schedule, week, current);
  }
  function typeReference(schedule, week, current) {
    const live = typeDays(schedule);
    const revs = revisions(schedule);
    if (!revs.length) return { days: live, source: current && week < current ? "reconstructed" : "type", at: null };
    let pick = null;
    for (const r of revs) if (r.from === null || r.from <= week) pick = r;
    const latest = revs[revs.length - 1];
    // A client without V1.7.2 edited the typical week after the last revision: the live days are the plan from now on.
    if (current && week >= current && pick === latest && !sameDays(latest.days, live)) return { days: live, source: "type", at: null };
    if (!pick) return { days: revs[0].days, source: "reconstructed", at: null };
    return { days: pick.days, source: pick.from === null ? (current && week < current ? "reconstructed" : "type") : "revision", at: pick.at };
  }

  /** What a week holds before any session put or decision taken by hand: the programme's days, else the typical week in force then. */
  function baseDays(schedule, week, current) {
    const blk = blockAt(schedule, week);
    return blk && !blk.removed ? blk.days : typeReference(schedule, week, current).days;
  }

  const clone = (v) => JSON.parse(JSON.stringify(v ?? {}));

  /** Edit one day of the typical week. Returns { schedule, appliesFrom } — a new schedule; the input is not changed.
      from: the Monday it starts, when that is later than the rule below; a change already planned for a later Monday keeps its other days. */
  function editType(schedule, dayKey, value, { today, at = new Date().toISOString(), from } = {}) {
    if (!DAY_KEYS.includes(dayKey) || !isKey(today)) throw new Error("WEEK_PLAN_BAD_DAY");
    const current = weekOf(today);
    const before = reference(schedule, current, { current });
    const next = clone(schedule);
    const old = next[dayKey] || {};
    next[dayKey] = value?.sport
      ? { ...old, sport: value.sport, minutes: Number(value.minutes) > 0 ? Math.min(600, Math.round(Number(value.minutes))) : null, note: String(value.note || "").trim().slice(0, 80) }
      : { ...old, sport: null, minutes: null, note: "" };
    const revs = next.revisions && typeof next.revisions === "object" && !Array.isArray(next.revisions) ? next.revisions : {};
    if (!Object.keys(revs).length) revs._ = { days: typeDays(schedule), at };
    const rec = record(next, current);
    const decided = rec && Object.keys(rec.occ || {}).length > 0;
    // A first plan made in a week with nothing planned (and no decision) applies at once; otherwise from next Monday.
    const soonest = !planned(before.days) && !decided ? current : addDays(current, 7);
    const appliesFrom = isKey(from) && weekOf(from) === from && from > soonest ? from : soonest;
    const edited = typeDays(next)[DAY_KEYS.indexOf(dayKey)], withDay = (days) => days.map((d, i) => (i === DAY_KEYS.indexOf(dayKey) ? edited : d));
    const inForce = typeReference(schedule, appliesFrom, current).days;
    for (const k of Object.keys(revs)) if (k !== "_" && k > appliesFrom) revs[k] = { days: withDay(storedDays(revs[k]?.days) || inForce), at };
    revs[appliesFrom] = { days: withDay(inForce), at };
    next.revisions = revs;
    if (appliesFrom !== current && (!storedDays(rec?.ref?.days) || before.source !== "week")) {
      next.weeks = next.weeks && typeof next.weeks === "object" ? next.weeks : {};
      next.weeks[current] = { v: VERSION, ...(rec || {}), ref: { days: before.days, at, source: before.source, ...(before.block ? { block: before.block } : {}) }, occ: { ...(rec?.occ || {}) } };
    }
    return { schedule: prune(next, today), appliesFrom };
  }

  /** Record a decision on an occurrence. decision: { kind, day?, sport?, session? }. Returns a new schedule. */
  function decide(schedule, occurrenceId, decision, { today, at = new Date().toISOString() } = {}) {
    const m = /^(\d{4}-\d{2}-\d{2})\/([0-6])$/.exec(String(occurrenceId || ""));
    if (!m || !isKey(today) || !KINDS.includes(decision?.kind)) throw new Error("WEEK_PLAN_BAD_DECISION");
    const week = m[1];
    if (weekOf(week) !== week) throw new Error("WEEK_PLAN_BAD_DECISION");
    const current = weekOf(today);
    const ref = reference(schedule, week, { current });
    if (!ref.days[Number(m[2])]) throw new Error("WEEK_PLAN_NO_OCCURRENCE");
    const entry = { kind: decision.kind, at };
    if (decision.day !== undefined && decision.day !== null) {
      if (!isKey(decision.day) || weekOf(decision.day) !== week) throw new Error("WEEK_PLAN_OTHER_WEEK");
      entry.day = decision.day;
    }
    if (decision.kind === "move" && !entry.day) throw new Error("WEEK_PLAN_BAD_DECISION");
    if (decision.kind === "replace") {
      if (!known(decision.sport)) throw new Error("WEEK_PLAN_BAD_DECISION");
      entry.sport = decision.sport;
    }
    if (decision.kind === "link") {
      if (!decision.session) throw new Error("WEEK_PLAN_BAD_DECISION");
      entry.session = String(decision.session);
    }
    const next = clone(schedule);
    next.weeks = next.weeks && typeof next.weeks === "object" && !Array.isArray(next.weeks) ? next.weeks : {};
    const rec = record(next, week) || {}, put = rec.poses?.[occurrenceId];
    if (put?.ne && sameDays(normDay(put), ref.days[Number(m[2])])) entry.pour = put.ne;
    next.weeks[week] = {
      v: VERSION,
      ref: storedDays(rec.ref?.days) && ref.source === "week" ? rec.ref : { days: ref.days, at, source: ref.source, ...(ref.block ? { block: ref.block } : {}) },
      occ: { ...(rec.occ || {}), [occurrenceId]: entry },
      ...(rec.poses ? { poses: rec.poses } : {}),
    };
    return prune(next, today);
  }

  /** Keep the last MAX_WEEKS weeks of decisions, and the revisions those weeks and the next ones need. */
  function prune(schedule, today) {
    if (!isKey(today)) return schedule;
    const oldest = addDays(weekOf(today), -7 * (MAX_WEEKS - 1));
    if (schedule.weeks && typeof schedule.weeks === "object") for (const k of Object.keys(schedule.weeks)) if (!isKey(k) || k < oldest) delete schedule.weeks[k];
    if (schedule.revisions && typeof schedule.revisions === "object") {
      const dated = Object.keys(schedule.revisions).filter(isKey).sort();
      const keepFrom = dated.filter((k) => k <= oldest).pop();
      for (const k of dated) if (k < (keepFrom || oldest)) delete schedule.revisions[k];
    }
    return schedule;
  }

  /** Two devices' schedules: decisions and revisions are combined key by key, the most recent decision on an occurrence wins, the
      reference of a week is the first one kept. The typical week's days come from `remote` (the confirmed server copy). */
  function merge(local, remote) {
    const a = local && typeof local === "object" ? local : {};
    const b = remote && typeof remote === "object" ? remote : {};
    const out = { ...clone(a), ...clone(b) };
    const revs = { ...(a.revisions || {}) };
    for (const [k, v] of Object.entries(b.revisions || {})) revs[k] = later(revs[k], v);
    if (Object.keys(revs).length) out.revisions = clone(revs);
    const weeks = {};
    for (const k of new Set([...Object.keys(a.weeks || {}), ...Object.keys(b.weeks || {})])) {
      const x = a.weeks?.[k] || {}, y = b.weeks?.[k] || {};
      const ref = !x.ref ? y.ref : !y.ref ? x.ref : String(y.ref.at || "") < String(x.ref.at || "") ? y.ref : x.ref;
      const occ = { ...(x.occ || {}) };
      for (const [id, d] of Object.entries(y.occ || {})) occ[id] = later(occ[id], d);
      const poses = {};
      for (const id of new Set([...Object.keys(x.poses || {}), ...Object.keys(y.poses || {})])) poses[id] = later(x.poses?.[id], y.poses?.[id]);
      weeks[k] = { v: VERSION, ref: clone(ref), occ: clone(occ), ...(Object.keys(poses).length ? { poses: clone(poses) } : {}) };
    }
    if (Object.keys(weeks).length) out.weeks = weeks;
    // V1.7.3: the bilans' choices (js/core/week-review.js), week by week; the most recent change of a week (confirmation or undo) wins.
    if (a.reviews || b.reviews) {
      const stamp = (r) => String(r?.undone || r?.at || "");
      const ra = a.reviews && typeof a.reviews === "object" ? a.reviews : {}, rb = b.reviews && typeof b.reviews === "object" ? b.reviews : {};
      const reviews = {};
      for (const k of new Set([...Object.keys(ra), ...Object.keys(rb)])) reviews[k] = clone(!ra[k] ? rb[k] : !rb[k] ? ra[k] : stamp(rb[k]) > stamp(ra[k]) ? rb[k] : ra[k]);
      out.reviews = reviews;
    }
    // V1.7.4: training blocks, block by block — layouts Monday by Monday, milestones one by one, the change log entry by entry; on each
    // key the most recent write wins. The block's description (title, intent, goal) is the most recent one.
    if (a.blocks || b.blocks) out.blocks = mergeBlocks(a.blocks, b.blocks);
    // V1.7.6: the scenario drafts (js/core/block-scenario.js), scenario by scenario — variants, availabilities and the application,
    // the most recent write of each wins.
    if (a.scenarios || b.scenarios) out.scenarios = root.TitanBlockScenario ? root.TitanBlockScenario.merge(a.scenarios, b.scenarios) : { ...clone(a.scenarios || {}), ...clone(b.scenarios || {}) };
    for (const k of Object.keys(out.weeks || {})) if (out.weeks[k].poses) joinPoses(out, k, a.weeks?.[k], b.weeks?.[k]);
    return out;
  }

  /** Two devices put two different sessions in the same place of the week: the later one keeps it, the other takes a free place and keeps
      its day. A session taken out, or replaced knowingly, does not come back. Then ref.days says the same week to the published clients. */
  function joinPoses(out, week, x, y) {
    const rec = out.weeks[week];
    for (const i of PLACES) {
      const id = `${week}/${i}`, p = x?.poses?.[id], q = y?.poses?.[id];
      if (!p || !q || !p.ne || !q.ne || p.ne === q.ne) continue;
      const kept = later(p, q), [lost, side, mine] = kept === p ? [q, y, x] : [p, x, y], own = decisionOf(side, id);
      // The decision kept is the one of the session that stays, even when the other session's is more recent.
      if (rec.occ?.[id]?.pour && rec.occ[id].pour !== kept.ne) rec.occ = { ...rec.occ, [id]: clone(mine.occ?.[id] || { kind: "reset", at: kept.at }) };
      if (!lost.une || !lost.sport || own?.kind === "skip" || (kept.sur || []).includes(lost.ne)) continue;
      const place = freePlace(reference(out, week).days, rec, week);
      if (place < 0) continue;
      putPose(rec, week, place, { ...lost, at: kept.at }, own?.day || addDays(week, i));
    }
    const now = reference(out, week);
    if (now.source === "week") rec.ref = { ...rec.ref, days: clone(now.days) };
  }
  function putPose(rec, week, place, pose, day) {
    const id = `${week}/${place}`;
    rec.poses = { ...(rec.poses || {}), [id]: pose };
    if (day !== addDays(week, place)) rec.occ = { ...(rec.occ || {}), [id]: { kind: "move", at: pose.at, day, ...(pose.ne ? { pour: pose.ne } : {}) } };
    else if (rec.occ?.[id]) rec.occ = { ...rec.occ, [id]: { kind: "reset", at: pose.at } };
  }

  /** A programme was just written (js/core/training-block.js, js/core/block-scenario.js): the weeks to come keep what was put in them by
      hand. A session planned once stays on its day, in a free place when the programme takes its own; a session of the programme changed
      for one week stays changed as long as the programme did not change that day. A full week (seven sessions) keeps the programme's.
      decisions: a decision taken for a session of another sport does not fall on the programme's session that took its place. */
  function keepPoses(before, after, { today, at, decisions = false }) {
    const current = weekOf(today), weeks = Object.keys(before?.weeks || {}).filter((k) => isKey(k) && k >= current && isObj(before.weeks[k]));
    let next = after;
    const put = (week, rec) => { if (next === after) next = clone(after); next.weeks[week] = rec; };
    for (const week of weeks) {
      const old = before.weeks[week], had = reference(before, week, { current });
      const others = (days) => (decisions ? PLACES.map((i) => [`${week}/${i}`, i]).filter(([id, i]) => decisionOf(old, id) && days[i] && had.days[i]?.sport !== days[i].sport) : []).map(([id]) => [id, { kind: "reset", at }]);
      if (!isObj(old.poses)) {
        const gone = others(reference(after, week, { current }).days);
        if (gone.length) put(week, { ...clone(after.weeks[week]), occ: { ...clone(after.weeks[week].occ), ...Object.fromEntries(gone) } });
        continue;
      }
      const base0 = baseDays(before, week, current), base1 = baseDays(after, week, current);
      if (sameDays(base0, base1) && sameDays(had.days, reference(after, week, { current }).days)) continue;
      const mine = PLACES.map((i) => ({ i, id: `${week}/${i}`, pose: old.poses[`${week}/${i}`] })).filter((m) => had.days[m.i] && isObj(m.pose) && sameDays(normDay(m.pose), had.days[m.i]) && decisionOf(old, m.id)?.kind !== "skip");
      const changed = mine.filter((m) => !m.pose.une && !sameDays(normDay(m.pose), base0[m.i]) && sameDays(base0[m.i], base1[m.i])), once = mine.filter((m) => m.pose.une);
      const blk = blockAt(after, week), days = base1.map((d, i) => changed.find((m) => m.i === i)?.pose || d).map(normDay);
      const rec = { v: VERSION, ref: null, occ: { ...clone(old.occ), ...Object.fromEntries(others(base1)) }, poses: {} };
      for (const m of changed) rec.poses[m.id] = { ...m.pose, at };
      // A decision taken for a session put by hand leaves with it.
      for (const [id, d] of Object.entries(rec.occ)) if (d.pour && !rec.poses[id]) rec.occ[id] = { kind: "reset", at };
      for (const m of once) {
        const day = decisionOf(old, m.id)?.day || addDays(week, m.i);
        // The programme's session comes first in its place; the decision taken for the one planned once leaves with it.
        const stays = !base1[m.i];
        if (!stays) { rec.occ[m.id] = { kind: "reset", at }; }
        const place = stays ? m.i : freePlace(days.map((d, i) => d || (once.some((o) => o.i === i && !base1[i]) ? {} : null)), rec, week);
        if (place < 0) continue;
        days[place] = normDay(m.pose);
        putPose(rec, week, place, { ...m.pose, at }, day);
      }
      rec.ref = { days, at, source: blk && !blk.removed ? "block" : "revision", ...(blk && !blk.removed ? { block: { id: blk.id, index: blk.index, from: blk.from, kind: blk.kind, label: blk.label } } : {}) };
      put(week, rec);
    }
    return next;
  }

  function mergeBlocks(a, b) {
    const x = a && typeof a === "object" && !Array.isArray(a) ? a : {}, y = b && typeof b === "object" && !Array.isArray(b) ? b : {};
    const later = (p, q) => (!p ? q : !q ? p : String(q.at || "") > String(p.at || "") ? q : p);
    const keyed = (p, q) => {
      const o = { ...(p && typeof p === "object" ? p : {}) };
      for (const [k, v] of Object.entries(q && typeof q === "object" ? q : {})) o[k] = later(o[k], v);
      return o;
    };
    const out = {};
    for (const id of new Set([...Object.keys(x), ...Object.keys(y)])) {
      const p = x[id], q = y[id];
      if (!p || !q) { out[id] = clone(p || q); continue; }
      const meta = String(q.at || "") > String(p.at || "") ? q : p;
      out[id] = clone({ ...meta, created: p.created || q.created, layouts: keyed(p.layouts, q.layouts), milestones: keyed(p.milestones, q.milestones), log: keyed(p.log, q.log) });
    }
    return out;
  }

  /** The week as planned and as done. options: { week (any day key of the week; default today's), today (device day key, required),
      zone (reading zone; default the device's), pauses (cadence pauses, Monday keys) }. */
  function week(schedule, logs, { week: anyDay, today, zone, pauses = [] } = {}) {
    if (!isKey(today)) throw new Error("WEEK_PLAN_TODAY_REQUIRED");
    const current = weekOf(today);
    const w = weekOf(isKey(anyDay) ? anyDay : today);
    const to = addDays(w, 6);
    const ref = reference(schedule, w, { current });
    const rec = record(schedule, w);
    const paused = (pauses || []).some((p) => isKey(p) && weekOf(p) === w);

    const all = (logs || []).filter((l) => l && Number.isFinite(new Date(l.date).getTime()));
    const inWeek = [];
    const byId = new Map();
    const first = Date.parse(`${w}T00:00:00Z`) - 172800000, last = Date.parse(`${to}T00:00:00Z`) + 259200000;
    for (const l of all) {
      const id = sessionId(l);
      if (!id) continue;
      byId.set(id, l);
      // The instant first, two days wide around the week (no zone is further from UTC): the day of a session is only read near it.
      const t = new Date(l.date).getTime();
      if (t < first || t > last) continue;
      const day = sessionDay(l);
      if (day && day >= w && day <= to && counted(l)) inWeek.push({ id, log: l, day, sport: l.sport, time: new Date(l.date).getTime(), noted: Date.parse(l.created_at || l.date) });
    }
    inWeek.sort((x, y) => x.time - y.time || (x.id < y.id ? -1 : 1));

    // 1. The occurrences of the reference, with the decision kept for each.
    const occ = [], since = new Map();
    const known = (o, s) => since.has(o.id) && s.noted < since.get(o.id);
    ref.days.forEach((p, i) => {
      if (!p) return;
      const id = `${w}/${i}`;
      const raw = decisionOf(rec, id);
      const d = raw && KINDS.includes(raw.kind) ? raw : null;
      const day0 = addDays(w, i);
      const eff = { day: day0, sport: p.sport };
      if (d?.kind === "move" && isKey(d.day)) eff.day = d.day;
      if (d?.kind === "replace") { eff.sport = d.sport; if (isKey(d.day)) eff.day = d.day; }
      occ.push({ id, index: i, planned: { day: day0, sport: p.sport, minutes: p.minutes, note: p.note }, decision: d ? { kind: d.kind, at: d.at || null, ...(d.day ? { day: d.day } : {}), ...(d.sport ? { sport: d.sport } : {}), ...(d.session ? { session: d.session } : {}), ...(typeof d.origin === "string" ? { origin: d.origin } : {}) } : null, effective: eff, link: null, candidates: [], notice: null });
      // Put there by hand: a session already in the journal at that moment is not the one being planned.
      const put = rec?.poses?.[id];
      if (put?.ne && sameDays(normDay(put), p)) since.set(id, Date.parse(put.ne));
    });

    // 2. Ties the athlete chose. A tie whose session left the journal or the week is said, and the occurrence is open again.
    const taken = new Set();
    for (const o of occ) {
      if (o.decision?.kind !== "link") continue;
      const s = inWeek.find((x) => x.id === o.decision.session);
      if (s && !taken.has(s.id)) {
        o.link = { session: s.id, how: "manual" };
        taken.add(s.id);
      } else {
        const other = byId.get(o.decision.session), day = other ? sessionDay(other) : null;
        o.notice = !other ? "removed" : !counted(other) ? "not-counted" : day < w || day > to ? "other-week" : "taken";
      }
    }

    // 3. Clear ties: same sport, same effective day, as many sessions as occurrences.
    const open = occ.filter((o) => !o.link && o.decision?.kind !== "skip" && o.decision?.kind !== "none");
    const groups = new Map();
    for (const o of open) {
      const g = `${o.effective.day}|${o.effective.sport}`;
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(o);
    }
    for (const [g, list] of groups) {
      const [day, sport] = g.split("|");
      const free = inWeek.filter((s) => !taken.has(s.id) && s.day === day && s.sport === sport);
      const tie = (some, sessions) => {
        if (!sessions.length) return;
        if (sessions.length === some.length) some.forEach((o, i) => { const s = sessions[i]; if (s) { o.link = { session: s.id, how: "auto" }; taken.add(s.id); } });
        else for (const o of some) o.candidates = sessions.map((s) => s.id);
      };
      const early = free.filter((s) => list.some((o) => known(o, s)));
      if (!early.length) { tie(list, free); continue; }
      tie(list.filter((o) => !early.some((s) => known(o, s))), early);
      tie(list.filter((o) => early.some((s) => known(o, s))), free.filter((s) => !early.includes(s)));
    }
    // 4. Nothing of that sport, but a session of another sport that day: it may be a replacement or an extra — the athlete says.
    for (const o of open) {
      if (o.link || o.candidates.length) continue;
      const other = inWeek.filter((s) => !taken.has(s.id) && s.day === o.effective.day && !known(o, s));
      if (other.length) { o.candidates = other.map((s) => s.id); o.otherSport = true; }
    }

    // 5. State and the single gap of each occurrence.
    const facts = (id) => {
      const s = inWeek.find((x) => x.id === id);
      return s ? { id: s.id, day: s.day, sport: s.sport, log: s.log } : null;
    };
    for (const o of occ) {
      const s = o.link ? facts(o.link.session) : null;
      if (s) {
        o.actual = { day: s.day, sport: s.sport };
        o.status = "done";
        o.gap = s.sport !== o.planned.sport ? "replaced" : s.day !== o.planned.day ? "moved" : null;
      } else if (o.decision?.kind === "skip") {
        o.status = "skipped";
        o.gap = "skipped";
      } else if (o.candidates.length) {
        o.status = "ask";
        o.gap = null;
      } else {
        const past = o.effective.day < today;
        o.status = paused && (past || w < current) ? "paused" : past ? "missed" : o.effective.day === today ? "today" : "planned";
        o.gap = o.status === "missed" ? "missed" : o.status === "paused" ? null : o.decision?.kind === "move" ? "moved" : o.decision?.kind === "replace" ? "replaced" : null;
      }
      if (o.decision?.kind === "none" && o.status !== "done" && o.status !== "paused") o.declined = true;
    }

    const extra = inWeek.filter((s) => !taken.has(s.id)).map((s) => ({ id: s.id, day: s.day, sport: s.sport, ask: occ.some((o) => o.status === "ask" && o.candidates.includes(s.id)) }));
    const count = (pred) => occ.filter(pred).length;
    const summary = {
      planned: occ.length,
      done: count((o) => o.status === "done"),
      asPlanned: count((o) => o.status === "done" && !o.gap),
      moved: count((o) => o.gap === "moved"),
      replaced: count((o) => o.gap === "replaced"),
      skipped: count((o) => o.gap === "skipped"),
      missed: count((o) => o.gap === "missed"),
      toDecide: count((o) => o.status === "ask"),
      upcoming: count((o) => o.status === "planned" || o.status === "today"),
      extra: extra.filter((e) => !e.ask).length,
    };
    summary.gaps = summary.moved + summary.replaced + summary.skipped + summary.missed;
    const out = { version: VERSION, week: w, to, current: w === current, past: w < current, paused, reference: { source: ref.source, at: ref.at, days: ref.days, ...(ref.block ? { block: ref.block } : {}) }, occurrences: occ, extra, summary };
    out.signature = signature(out);
    return out;
  }

  function signature(v) {
    return [v.week, v.reference.source, ...v.occurrences.map((o) => `${o.id}:${o.status}:${o.gap || "-"}:${o.link?.session || ""}:${o.candidates.join("+")}`), ...v.extra.map((e) => `+${e.id}`)].join("|");
  }

  /** A JSON projection without the sessions themselves (parity between clients, tests). */
  function snapshot(v) {
    return {
      week: v.week, current: v.current, past: v.past, paused: v.paused,
      reference: { source: v.reference.source, days: v.reference.days.map((d) => (d ? d.sport : null)), ...(v.reference.block ? { block: { id: v.reference.block.id, index: v.reference.block.index } } : {}) },
      occurrences: v.occurrences.map((o) => ({ id: o.id, planned: { day: o.planned.day, sport: o.planned.sport }, decision: o.decision ? o.decision.kind : null, effective: o.effective, status: o.status, gap: o.gap, link: o.link, candidates: o.candidates, notice: o.notice, ...(o.actual ? { actual: o.actual } : {}) })),
      extra: v.extra, summary: v.summary, signature: v.signature,
    };
  }

  /** The words of an occurrence, the same on both clients. label(sport) gives the sport's name. */
  function describe(o, { label = (s) => s } = {}) {
    const dayName = (k) => DAY_NAMES[dayIndex(k)];
    const plan = `${label(o.planned.sport)} ${dayName(o.planned.day)}`;
    const notice = o.notice === "removed" ? "La séance reliée n’est plus dans le journal." : o.notice === "not-counted" ? "La séance reliée est en vérification ou retirée : elle ne compte pas pour l’instant." : o.notice === "other-week" ? "La séance reliée a changé de semaine." : o.notice === "taken" ? "La séance reliée l’est déjà à une autre occurrence." : null;
    let status;
    if (o.status === "done") {
      const how = o.link?.how === "manual" ? "reliée par toi" : "reliée automatiquement";
      status = o.gap === "replaced" ? `Remplacée par ${label(o.actual.sport)} ${dayName(o.actual.day)} (${how})` : o.gap === "moved" ? `Déplacée ${dayName(o.actual.day)}, faite (${how})` : `Faite (${how})`;
    } else if (o.status === "skipped") status = "Écartée";
    else if (o.status === "ask") status = o.otherSport ? "Une autre séance ce jour-là : remplacement ou séance en plus ?" : `${o.candidates.length} séances possibles : laquelle correspond ?`;
    else if (o.status === "paused") status = "Semaine en pause";
    else if (o.status === "missed") status = o.decision?.kind === "move" ? `Déplacée ${dayName(o.effective.day)}, pas de séance notée` : o.decision?.kind === "replace" ? `Remplacée par ${label(o.effective.sport)}, pas de séance notée` : "Pas de séance notée";
    else {
      const when = o.status === "today" ? "aujourd’hui" : dayName(o.effective.day);
      status = o.decision?.kind === "move" ? `Déplacée ${when}` : o.decision?.kind === "replace" ? `Remplacée par ${label(o.effective.sport)} ${when}` : o.status === "today" ? "Prévue aujourd’hui" : "À venir";
    }
    return { plan, status, notice, gap: o.gap === "moved" ? "Déplacée" : o.gap === "replaced" ? "Remplacée" : o.gap === "skipped" ? "Écartée" : o.gap === "missed" ? "Pas de séance notée" : null };
  }

  /** The week's bilan in one sentence: the start, the changes, the result. */
  function summarize(v) {
    const s = v.summary;
    if (!s.planned) return { start: "Rien n’était prévu cette semaine.", changes: "", result: s.extra ? `${s.extra} séance${s.extra > 1 ? "s" : ""} en plus.` : "" };
    const p = (n, one, many) => `${n} ${n > 1 ? many : one}`;
    const start = `Au départ : ${p(s.planned, "séance prévue", "séances prévues")}${v.reference.source === "reconstructed" ? " (programme reconstitué : la semaine est antérieure au suivi)" : ""}.`;
    const ch = [s.moved && p(s.moved, "déplacée", "déplacées"), s.replaced && p(s.replaced, "remplacée", "remplacées"), s.skipped && p(s.skipped, "écartée", "écartées")].filter(Boolean);
    const changes = ch.length ? `Changements : ${ch.join(", ")}.` : "Aucun changement de programme.";
    const parts = [`${p(s.done, "séance faite", "séances faites")} sur ${p(s.planned, "prévue", "prévues")}`];
    if (s.toDecide) parts.push(p(s.toDecide, "à confirmer", "à confirmer"));
    if (s.upcoming) parts.push(p(s.upcoming, "à venir", "à venir"));
    if (s.extra) parts.push(p(s.extra, "en plus", "en plus"));
    const result = `${parts.join(", ")}${v.paused ? " · semaine en pause" : ""}.`;
    return { start, changes, result };
  }

  const api = { VERSION, MAX_WEEKS, DAY_KEYS, DAY_NAMES, RULES, addDays, weekOf, dayIndex, daysBetween, localKey, sessionDay, sessionId, counted, typeDays, typeReference, storedDays, revisions, reference, blockAt, decisionOf, freePlace, editType, decide, keepPoses, merge, mergeBlocks, prune, week, snapshot, describe, summarize };
  root.TitanWeekPlan = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
