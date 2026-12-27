(function (root) {
  "use strict";
  const num = (value) =>
    value !== null &&
    value !== undefined &&
    String(value).trim() !== "" &&
    Number.isFinite(Number(value))
      ? Number(value)
      : null;
  // Records and trends read only sessions the server did not hold or refuse, with plausible measures (js/training-store.js).
  const counted = (l) => (root.TitanTraining?.counted ? root.TitanTraining.counted(l) : !l.archived_at);
  const plausible = (l) => (root.TitanTraining?.plausible ? root.TitanTraining.plausible(l) : true);
  const active = (logs, now = Date.now()) =>
    (logs || []).filter(
      (l) =>
        l &&
        counted(l) &&
        plausible(l) &&
        Number.isFinite(new Date(l.date).getTime()) &&
        new Date(l.date).getTime() <= now,
    );
  // The day of a session and the active days follow the one rule of js/training-store.js.
  const clock = (l) => (root.TitanTraining?.at ? root.TitanTraining.at(l) : new Date(l.date));
  const activeDays = (list) =>
    root.TitanTraining.activeDays(list, (l) => (root.TitanProgress?.minutesOf ? root.TitanProgress.minutesOf(l).minutes : root.TitanTraining.duration(l) ?? 15)); // 15 minutes: the estimate of js/core/effort.js
  function sets(ex) {
    if (Array.isArray(ex.setRows) && ex.setRows.length)
      return ex.setRows
        .map((s) => ({
          weight: num(s.weight),
          reps: num(s.reps),
          rir: num(s.rir),
        }))
        .filter((s) => s.weight !== null && s.weight >= 0 && s.reps > 0);
    const count = num(ex.sets),
      reps = num(ex.reps),
      weight = num(ex.weight);
    if (!(
      count > 0 &&
      count <= 30 &&
      reps > 0 &&
      weight !== null &&
      weight >= 0
    ))
      return [];
    return Array.from({ length: Math.floor(count) }, () => ({
      weight,
      reps,
      rir: num(ex.rir),
    }));
  }
  // V1.6.6: the same key, computed once per spelling (a five-year history repeats the same exercise names thousands of times).
  const exerciseKeys = new Map();
  function exerciseKey(ex) {
    const raw = `${ex.name}\u0000${ex.variant || ""}\u0000${ex.equipment || ""}`;
    let key = exerciseKeys.get(raw);
    if (key === undefined) {
      key = [ex.name, ex.variant || "", ex.equipment || ""]
        .map((v) =>
          // E4.1 (V171-07): accents do not make another exercise (« Developpe couche » = « Développé couché »), as on Android.
          String(v || "")
            .trim()
            .normalize("NFD")
            .replace(/\p{Diacritic}/gu, "")
            .toLocaleLowerCase("fr-FR"),
        )
        .join("|");
      if (exerciseKeys.size < 5000) exerciseKeys.set(raw, key);
    }
    return key;
  }
  /** À valeur égale, le record reste à la séance la plus ancienne : égaler n'est pas battre, et l'ordre de la liste ne décide de rien. */
  const earlier = (a, b) => {
    const gap = new Date(a.date).getTime() - new Date(b.date).getTime();
    return gap ? gap < 0 : String(a.id ?? "") < String(b.id ?? "");
  };
  /** La séance qui porte la plus haute valeur (la plus basse avec `lowest`), la plus ancienne si plusieurs l'ont atteinte. */
  const holder = (entries, valueOf, lowest = false) =>
    entries.reduce((a, b) => {
      const gap = valueOf(b) - valueOf(a);
      return gap === 0 ? (earlier(b, a) ? b : a) : gap > 0 !== lowest ? b : a;
    });
  /** F6 : les maintiens d'une séance, en secondes. Un exercice tenu avec un lest n'est pas le même que sans : une entrée par charge. */
  function tenues(l) {
    const out = [],
      x = l?.details?.extras || {},
      aide = x.assistance && x.assistance !== "Sans aide" ? String(x.assistance) : "",
      exercices = (Array.isArray(l?.details?.exercises) ? l.details.exercises : []).filter((e) => e?.name);
    for (const ex of exercices.filter((e) => e.kind === "hold")) {
      const par = new Map();
      for (const r of Array.isArray(ex.setRows) && ex.setRows.length ? ex.setRows : [ex]) {
        const s = num(r?.seconds),
          lest = Math.max(0, num(r?.weight) || 0);
        if (s > 0) par.set(lest, Math.max(par.get(lest) || 0, s));
      }
      for (const [lest, secondes] of par)
        out.push({ key: exerciseKey(ex), name: ex.name, lest, aide, secondes });
    }
    // Un gainage noté d'un seul chiffre, sans le détail des séries.
    if (!exercices.length && l?.sport === "plank" && num(x.hold_seconds) > 0)
      out.push({ key: "plank", name: root.TitanSports?.label?.("plank") || "Gainage", lest: Math.max(0, num(x.added_weight) || 0), aide, secondes: num(x.hold_seconds) });
    return out;
  }
  function strength(logs) {
    const map = new Map();
    for (const l of active(logs))
      for (const ex of l.details?.exercises || []) {
        const rows = sets(ex);
        if (!rows.length || !ex.name) continue;
        const key = exerciseKey(ex),
          group = map.get(key) || {
            key,
            name: ex.name,
            variant: ex.variant || ex.equipment || "",
            sessions: [],
            volume: 0,
            reps: 0,
            sets: 0,
            maxWeight: null,
            maxReps: null,
            bySession: new Map(),
          };
        const volume = rows.reduce((n, s) => n + s.weight * s.reps, 0),
          reps = rows.reduce((n, s) => n + s.reps, 0);
        // V1.6.6: the session's entry by identity or id in a map (it was a scan of every session of the exercise, quadratic).
        const previous = group.bySession.get(l) || (l.id ? group.bySession.get(`id:${l.id}`) : undefined);
        if (previous) {
          previous.volume += volume;
          previous.reps += reps;
          previous.sets += rows.length;
        } else {
          const entry = { log: l, volume, reps, sets: rows.length };
          group.sessions.push(entry);
          group.bySession.set(l, entry);
          if (l.id) group.bySession.set(`id:${l.id}`, entry);
        }
        group.volume += volume;
        group.reps += reps;
        group.sets += rows.length;
        for (const set of rows) {
          const holds = (best, value) =>
            !best ||
            value > best.value ||
            (value === best.value && best.log !== l && earlier(l, best.log));
          if (set.weight > 0 && holds(group.maxWeight, set.weight))
            group.maxWeight = { value: set.weight, reps: set.reps, log: l };
          if (holds(group.maxReps, set.reps))
            group.maxReps = { value: set.reps, weight: set.weight, log: l };
        }
        map.set(key, group);
      }
    // The lookup map stays internal: the groups have the shape they always had.
    return [...map.values()].map(({ bySession, ...group }) => group).sort(
      (a, b) =>
        b.sessions.length - a.sessions.length || a.name.localeCompare(b.name),
    );
  }
  function grade(value, system) {
    const text = String(value || "").trim();
    let match;
    if (system === "V-scale bloc") {
      match = /^V(B|\d{1,2})$/i.exec(text);
      return match
        ? {
            score: match[1].toUpperCase() === "B" ? -1 : Number(match[1]),
            label: text.toUpperCase(),
          }
        : null;
    }
    if (!["Français voie", "Fontainebleau bloc"].includes(system)) return null;
    match = /^([1-9])([abc])?(\+)?$/i.exec(text);
    if (!match) return null;
    if (Number(match[1]) >= 6 && !match[2]) return null;
    return {
      score:
        Number(match[1]) * 10 +
        (match[2] ? { a: 0, b: 3, c: 6 }[match[2].toLowerCase()] : 0) +
        (match[3] ? 1 : 0),
      label:
        system === "Fontainebleau bloc"
          ? text.toUpperCase()
          : text.toLowerCase(),
    };
  }
  function climbing(logs) {
    const map = new Map();
    for (const l of active(logs)) {
      const e = l.details?.extras || {},
        system = e.grade_system,
        done = grade(e.max_done, system);
      if (!system) continue;
      const key = [
        system,
        e.climbing_discipline || "",
        e.belay || "",
        e.location || "",
      ].join("|");
      const group = map.get(key) || {
        key,
        system,
        discipline: e.climbing_discipline || "",
        belay: e.belay || "",
        location: e.location || "",
        sessions: [],
        attempts: 0,
        successes: 0,
        attemptsMeasured: 0,
        successesMeasured: 0,
        best: null,
      };
      group.sessions.push(l);
      const attempts = num(e.attempts),
        successes = num(e.successful_routes);
      if (attempts !== null && attempts >= 0) {
        group.attempts += attempts;
        group.attemptsMeasured++;
      }
      if (successes !== null && successes >= 0) {
        group.successes += successes;
        group.successesMeasured++;
      }
      if (
        done &&
        (!group.best ||
          done.score > group.best.score ||
          (done.score === group.best.score && earlier(l, group.best.log)))
      )
        group.best = { ...done, log: l };
      map.set(key, group);
    }
    return [...map.values()];
  }
  const profil = (sport) =>
    root.SPORTS_CONFIG?.[sport]?.balanceProfile ||
    root.TitanSports?.profileOf?.(sport);
  const swims = (sport) => profil(sport) === "swimming";
  /** Les distances où un temps est un record, en kilomètres, par famille. Les repères d'avant restent pour tous : aucun record ne disparaît. */
  const REPERES = [1, 5, 10, 21.1, 42.2],
    PAR_FAMILLE = {
      cycling: [1, 5, 10, 21.1, 40, 42.2, 100],
      swimming: [0.1, 0.2, 0.4, 0.8, 1.5, 3, 5, 10],
    };
  const reperes = (sport) => PAR_FAMILLE[profil(sport)] || REPERES;
  /** « 10 km », et « 1 500 m » pour une nage. */
  const ecrit = (km, swim) =>
    `${(swim ? Math.round(km * 1000) : km).toLocaleString("fr-FR")} ${swim ? "m" : "km"}`;
  /** Ce qu'une marque pèse face à une autre du même record : un nombre, ou les points de sa cotation dans son échelle. */
  const points = (r) =>
    r.kind === "climbing"
      ? (grade(r.value, r.log?.details?.extras?.grade_system)?.score ?? -Infinity)
      : Number(r.value);
  /** Ce que la personne lit : un temps à la seconde, le reste comme TitanFormat l'écrit. */
  const written = (r) =>
    r.kind === "time"
      ? Math.round(Number(r.value) * 60)
      : r.kind === "climbing" || !root.TitanFormat?.recordValue
        ? r.value
        : root.TitanFormat.recordValue(r.unit, r.value);
  /** Le sens d'une marque : un temps, un tour ou un nombre de coups descend ; le reste monte. */
  const descend = (r) => r.kind === "time" || r.sens < 0;
  /** Une marque en bat une autre si elle est strictement meilleure, dans le sens du record, et si cela se voit : ce qui s'écrit pareil n'est
      pas battu. La même règle sert au résultat d'une séance, aux bilans, au Journal et à l'écran Records. */
  function beats(mark, before) {
    const now = points(mark),
      then = points(before);
    return (
      (descend(mark) ? now < then : now > then) &&
      written(mark) !== written(before)
    );
  }
  /* F6 : une distance refaite trois fois devient un repère personnel. La même distance à 1 % près, un dénivelé proche quand il est noté, et
     pour une nage la même nage dans le même bassin. Jamais pour un trajet, ni quand la pente ou le courant fait la vitesse. */
  const REFAITE = 3,
    PERSO_MAX = 5,
    SANS_BOUCLE = new Set(
      "velotaf alpine_skiing snowboard telemark_skiing freestyle_skiing rafting".split(" "),
    );
  const montee = (l) => num(l.details?.elevation) ?? num(l.details?.gpxStats?.ascent);
  const kmDe = (l, swim) => (Number(l.val) || 0) / (swim && l.unit === "m" ? 1000 : 1);
  const nageDe = (l, swim) =>
    swim ? `${l.details?.extras?.stroke || ""}|${l.details?.extras?.pool || ""}` : "";
  function memeBoucle(b, l, swim) {
    const km = kmDe(l, swim);
    if (!(Math.abs(km - b.km) <= b.km * 0.01) || nageDe(l, swim) !== b.nage) return false;
    const m = montee(l);
    return b.pente === null || m === null ? b.pente === m : Math.abs(m / km - b.pente) <= 20;
  }
  /** Les distances refaites de chaque sport : { [sport]: [{ km, pente, nage }] }, la plus refaite d'abord. */
  function distances(logs) {
    const par = new Map();
    for (const l of parties(active(logs, Infinity))) {
      const swim = swims(l.sport),
        km = kmDe(l, swim);
      if (!(l.unit === "km" || (swim && l.unit === "m")) || !(km >= (swim ? 0.05 : 0.5)) || SANS_BOUCLE.has(l.sport) || l.details?.extras?.distance_unknown || !(root.TitanTraining?.duration(l) > 0)) continue;
      if (reperes(l.sport).some((r) => Math.abs(km - r) <= r * 0.01)) continue;
      if (!par.has(l.sport)) par.set(l.sport, []);
      par.get(l.sport).push(l);
    }
    const out = {};
    for (const [sport, liste] of par) {
      const swim = swims(sport),
        boucles = [];
      for (const l of liste.sort((a, b) => (earlier(a, b) ? -1 : 1))) {
        const b = boucles.find((x) => memeBoucle(x, l, swim));
        if (b) b.n++;
        else {
          const km = Math.round(kmDe(l, swim) * (swim ? 1000 : 100)) / (swim ? 1000 : 100),
            m = montee(l);
          boucles.push({ km, pente: m === null ? null : m / km, nage: nageDe(l, swim), n: 1 });
        }
      }
      const vues = new Set();
      out[sport] = boucles
        .filter((b) => b.n >= REFAITE)
        .sort((a, b) => b.n - a.n)
        // Deux boucles de même longueur, l'une plate et l'autre non : la plus refaite porte le nom.
        .filter((b) => !vues.has(b.km) && vues.add(b.km))
        .slice(0, PERSO_MAX);
    }
    return out;
  }
  // N2 : la course d'un enchaînement est une course. Sans js/core/structure.js, le journal est lu tel quel.
  const parties = (logs) => root.TitanStructure?.detailler(logs) ?? logs;
  /** boucles : les distances refaites du carnet entier (distances), quand on ne lit qu'une partie de ce carnet. */
  function records(logs, sport = "all", now = Date.now(), { boucles = null } = {}) {
    const list = parties(
        active(logs, now instanceof Date ? now.getTime() : now),
      ).filter((l) => sport === "all" || l.sport === sport),
      bySport = new Map(),
      out = [];
    for (const l of list) {
      if (!bySport.has(l.sport)) bySport.set(l.sport, []);
      bySport.get(l.sport).push(l);
    }
    const refaites = boucles || distances(list);
    for (const [key, entries] of bySport) {
      // Une nage se mesure en mètres ; les autres sports de distance, en kilomètres.
      const swim = swims(key),
        size = (l) => Number(l.val) * (swim && l.unit === "km" ? 1000 : 1),
        far = entries.filter(
          (l) => (l.unit === "km" || (swim && l.unit === "m")) && num(l.val) > 0,
        );
      if (far.length) {
        const longest = holder(far, size);
        out.push({
          id: `distance:${key}`,
          kind: "distance",
          sport: key,
          label: "Plus longue distance",
          value: size(longest),
          unit: swim ? "m" : "km",
          log: longest,
          context:
            "Distance totale de la séance, selon la saisie ou le fichier importé.",
        });
        for (const km of reperes(key)) {
          const candidates = far.filter(
            (l) =>
              Math.abs(size(l) / (swim ? 1000 : 1) - km) <= km * 0.01 &&
              root.TitanTraining?.duration(l) > 0,
          );
          if (!candidates.length) continue;
          const best = holder(
            candidates,
            (l) => root.TitanTraining.duration(l),
            true,
          );
          out.push({
            id: `time:${key}:${km}`,
            kind: "time",
            sport: key,
            label: `Durée sur ${ecrit(km, swim)}`,
            value: root.TitanTraining.duration(best),
            unit: "min",
            log: best,
            context: `Séances dont la distance totale est à ±1 % de ${ecrit(km, swim)}. Ce n’est pas un temps de segment ${swim ? "ni de longueur" : "GPS"}.`,
          });
        }
        for (const boucle of refaites[key] || []) {
          const candidates = far.filter(
            (l) => root.TitanTraining?.duration(l) > 0 && memeBoucle(boucle, l, swim),
          );
          if (!candidates.length) continue;
          const best = holder(candidates, (l) => root.TitanTraining.duration(l), true),
            dite = root.TitanFormat?.markDistance?.(boucle.km, swim) || ecrit(boucle.km, swim);
          out.push({
            id: `time:${key}:${boucle.km}`,
            kind: "time",
            sport: key,
            label: `Durée sur ${dite}`,
            value: root.TitanTraining.duration(best),
            unit: "min",
            log: best,
            perso: true,
            context: `Une distance que tu as refaite au moins ${REFAITE} fois, à ±1 %, avec un dénivelé proche.`,
          });
        }
      }
      // Le dénivelé noté, ou celui du fichier : la même lecture que le résultat d'une séance.
      const climbed = (l) => num(l.details?.elevation) || num(l.details?.gpxStats?.ascent) || 0,
        high = entries.filter((l) => climbed(l) > 0);
      if (high.length) {
        const highest = holder(high, climbed);
        out.push({
          id: `elevation:${key}`,
          kind: "elevation",
          sport: key,
          label: "Plus grand dénivelé",
          value: climbed(highest),
          unit: "m",
          log: highest,
          context:
            "Dénivelé positif total de la séance, selon la saisie ou le fichier importé.",
        });
      }
      const timed = entries.filter((l) => root.TitanTraining?.duration(l) > 0);
      if (timed.length) {
        const longest = holder(timed, (l) => root.TitanTraining.duration(l));
        out.push({
          id: `duration:${key}`,
          kind: "duration",
          sport: key,
          label: "Plus longue durée enregistrée",
          value: root.TitanTraining.duration(longest),
          unit: "min",
          log: longest,
          context: "Un repère historique, pas une recommandation de durée.",
        });
      }
      // F6 : la mesure propre au sport, dans des conditions exactement identiques (js/core/repere.js).
      const mesures = new Map();
      if (root.TitanRepere)
        for (const l of entries)
          for (const m of l.partieDe ? [] : root.TitanRepere.marquesDe(l)) {
            const tenue = mesures.get(m.id),
              gap = tenue ? (m.valeur - tenue.m.valeur) * m.sens : 1;
            if (gap > 0 || (gap === 0 && earlier(l, tenue.log))) mesures.set(m.id, { m, log: l });
          }
      for (const { m, log } of mesures.values())
        out.push({
          id: m.id,
          kind: "mesure",
          sport: key,
          label: root.TitanRepere.nom(m),
          value: m.valeur,
          unit: m.unite,
          log,
          sens: m.sens,
          mesure: m.mesure,
          conditions: m.conditions,
          context: "La meilleure valeur notée, dans ces conditions exactes.",
        });
    }
    const tenus = new Map();
    for (const l of list)
      for (const t of tenues(l).filter((x) => !x.lest && !x.aide)) {
        const avant = tenus.get(t.key);
        if (!avant || t.secondes > avant.t.secondes || (t.secondes === avant.t.secondes && earlier(l, avant.log))) tenus.set(t.key, { t, log: l });
      }
    for (const { t, log } of tenus.values())
      out.push({
        id: `hold:${t.key}`,
        kind: "strength",
        sport: log.sport,
        label: t.name,
        value: t.secondes,
        unit: "s",
        log,
        context: "Plus longue tenue d’une série, sans lest ni aide.",
      });
    for (const ex of strength(list)) {
      if (ex.maxWeight)
        out.push({
          id: `weight:${ex.key}`,
          kind: "strength",
          sport: ex.maxWeight.log.sport,
          label: ex.name,
          value: ex.maxWeight.value,
          unit: "kg",
          log: ex.maxWeight.log,
          context: `Charge la plus élevée déclarée, réalisée sur ${ex.maxWeight.reps} répétitions.${ex.variant ? " Variante : " + ex.variant + "." : ""} Ce n’est pas un 1RM estimé.`,
        });
      else if (ex.maxReps)
        out.push({
          id: `reps:${ex.key}`,
          kind: "strength",
          sport: ex.maxReps.log.sport,
          label: ex.name,
          value: ex.maxReps.value,
          unit: "rép.",
          log: ex.maxReps.log,
          context:
            "Plus grand nombre de répétitions sur une série au poids du corps.",
        });
    }
    for (const c of climbing(list))
      if (c.best)
        out.push({
          id: `grade:${c.key}`,
          kind: "climbing",
          sport: c.best.log.sport,
          label: "Cotation réussie",
          value: c.best.label,
          unit: "",
          log: c.best.log,
          context:
            [c.system, c.discipline, c.belay, c.location]
              .filter(Boolean)
              .join(" · ") + ". Les systèmes de cotation restent séparés.",
        });
    return out;
  }
  function goalProgress(goal, logs, now = new Date()) {
    const from = new Date(`${goal.start_date}T00:00:00`),
      to = new Date(`${goal.end_date}T23:59:59.999`);
    // The instant first, two days wide around the goal (no two zones are further apart): a long journal is not read session by session.
    const near = (logs || []).filter((l) => {
      const t = l ? new Date(l.date).getTime() : NaN;
      return t >= from.getTime() - 172800000 && t <= to.getTime() + 172800000;
    });
    const sources = (
      goal.sport && goal.sport !== "all" ? parties : (l) => l
    )(active(near, now.getTime())).filter(
      (l) =>
        clock(l) >= from &&
        clock(l) <= to &&
        (!goal.sport || goal.sport === "all" || l.sport === goal.sport),
    );
    const km = root.TitanTraining.distanceKm;
    let value = 0,
      measured = 0;
    if (goal.metric === "sessions") {
      // Deux courses dans un duathlon font une séance.
      value = new Set(sources.map((l, i) => l.partieDe || i)).size;
      measured = value;
    } else if (goal.metric === "days") {
      value = activeDays(sources).size;
      measured = sources.length;
    } else if (goal.metric === "minutes") {
      const values = sources
        .map(root.TitanTraining.duration)
        .filter((n) => n !== null);
      value = values.reduce((a, b) => a + b, 0);
      measured = values.length;
    } else if (goal.metric === "distance") {
      const values = sources.map(km).filter((n) => n !== null);
      value = Math.round(values.reduce((a, b) => a + b, 0) * 1e6) / 1e6;
      measured = values.length;
    }
    const target = num(goal.target) || 1;
    const contributors =
      goal.metric === "minutes"
        ? sources.filter((l) => root.TitanTraining.duration(l) !== null)
        : goal.metric === "distance"
          ? sources.filter((l) => km(l) !== null)
          : sources;
    return {
      value,
      measured,
      sources,
      contributors,
      ratio: Math.min(1, value / target),
      complete: value >= target,
      ended: now > to,
      upcoming: now < from,
    };
  }
  function exerciseTrend(ex) {
    const loaded = ex?.volume > 0;
    return {
      unit: loaded ? "kg de volume" : "répétitions",
      points: (ex?.sessions || [])
        .slice()
        .sort((a, b) => new Date(a.log.date) - new Date(b.log.date))
        .slice(-20)
        .map((s) => ({ ...s, value: loaded ? s.volume : s.reps })),
    };
  }
  root.TitanInsights = {
    num,
    active,
    swims,
    sets,
    exerciseKey,
    tenues,
    strength,
    grade,
    climbing,
    records,
    distances,
    descend,
    points,
    beats,
    goalProgress,
    exerciseTrend,
  };
})(typeof window === "undefined" ? globalThis : window);
