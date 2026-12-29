/* TITAN · Un fichier de montre devient une séance (mission R9) : GPX, TCX ou FIT, lus sur l'appareil. Même code sur le site et dans
   l'application (mobile/scripts/sync-web-core.mjs). Pur : aucun envoi, aucun écran.
   Une partie est le résultat de js/core/gpx.js (distance, durée, dénivelé, profil) avec, en plus, le sport, les capteurs, le bassin et les
   séries. Ce que la montre a mesuré elle-même (distance, chrono, moyennes) passe avant ce qui se recalcule sur la trace.
   Un format se reconnaît à son contenu, jamais à son nom. Rien n'est inventé : une mesure absente reste absente. */
(function (root) {
  "use strict";
  const G = () => root.TitanGpx || (typeof require === "function" ? require("./gpx.js") : null);
  const TRACE = () => root.TitanTrace || (typeof require === "function" ? require("./trace.js") : null);
  const FIT = () => root.TitanFit || (typeof require === "function" ? require("./fit.js") : null);
  const rond = (v, n = 2) => Number(v.toFixed(n));
  const nombre = (v) => typeof v === "number" && Number.isFinite(v);
  const entre = (v, min, max) => (nombre(v) && v >= min && v <= max ? v : null);

  /* ---------- Les sports ----------
     Les mots des fichiers GPX et TCX, dans toutes les langues vues jusqu'ici, et les nombres de Strava. */
  const MOTS = [
    [/^(9|run|running|street_running|road_running|course.*|jogging|laufen)$/, "running"], [/^(trail|trail_run|trail_running)$/, "trail"], [/^(treadmill.*|indoor_running|virtual_run)$/, "treadmill"],
    [/^(1|ride|biking|cycling|bike|road_biking|road_cycling|cyclisme|velo|radfahren)$/, "cycling"], [/^(gravel|gravel_ride|gravel_cycling)$/, "gravel"], [/^(mtb|mountain_bike.*|mountain_biking|vtt)$/, "mountain_bike"],
    [/^(indoor_cycling|virtual_ride|indoor_biking)$/, "cycling_indoor"], [/^(4|hike|hiking|randonnee)$/, "hiking"], [/^(10|walk|walking|marche)$/, "walking"], [/^(kayak|kayaking)$/, "kayak"],
    [/^(nordic_walking|nordic_walk)$/, "nordic_walk"], [/^(backcountry_ski|ski_touring)$/, "ski_touring"], [/^(nordic_ski|cross_country_skiing)$/, "cross_country_skiing"], [/^(rowing)$/, "rowing"], [/^(snowshoe|snowshoeing)$/, "snowshoeing"],
    [/^(swim|swimming|lap_swimming|pool_swim.*|natation)$/, "swimming"], [/^(open_water.*)$/, "open_water_swimming"],
  ];
  const plier = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[\s-]+/g, "_");
  /** Le sport TITAN d'un mot écrit par une montre ou une application, ou rien. */
  function sportDuMot(mot) {
    const m = plier(mot || "");
    return m ? MOTS.find(([forme]) => forme.test(m))?.[1] || "" : "";
  }
  /** Le mot du sport d'un GPX : son premier <type>. */
  const motDuGpx = (texte) => /<type>\s*(?:<!\[CDATA\[)?([^<\]]{1,60})/i.exec(String(texte || ""))?.[1]?.trim() || "";

  /* Les numéros du format FIT : « sport » ou « sport:sous-sport », du plus précis au plus général. */
  const NUMEROS = {
    "1:1": "treadmill", "1:45": "treadmill", "1:3": "trail", 1: "running", "2:5": "spinning", "2:6": "cycling_indoor", "2:8": "mountain_bike", "2:9": "mountain_bike", "2:11": "cyclocross", "2:12": "handbike",
    "2:29": "bmx", "2:46": "gravel", "2:58": "cycling_indoor", "2:88": "handbike", 2: "cycling", 21: "cycling", "4:14": "rowing_machine", "4:15": "elliptical", "4:16": "stair_climbing", "4:20": "muscu_gym", "4:43": "yoga",
    "4:44": "pilates", "4:19": "stretching", "4:1": "treadmill", "4:6": "cycling_indoor", "4:70": "hiit", "4:73": "hiit", "4:74": "hiit", "4:75": "hiit", "4:68": "climbing", "4:69": "bouldering", 4: "fitness_class", "5:18": "open_water_swimming", 5: "swimming", 6: "basketball", 7: "football", 8: "tennis",
    9: "american_football", "10:20": "muscu_gym", "10:43": "yoga", "10:44": "pilates", "10:19": "stretching", "10:26": "fitness_class", "10:70": "hiit", "10:73": "hiit", "10:74": "hiit", "10:75": "hiit", 10: "fitness_class", "11:31": "race_walking", 11: "walking", "12:42": "cross_country_skiing",
    12: "cross_country_skiing", "13:37": "ski_touring", 13: "alpine_skiing", 14: "snowboard", "15:14": "rowing_machine", 15: "rowing", 16: "alpinism", 17: "hiking", 19: "kayak", 25: "golf", 30: "roller", "31:69": "bouldering", 31: "climbing", 32: "sailing", 35: "snowshoeing", 37: "paddle", 38: "surfing",
    41: "kayak", 43: "windsurf", 44: "kitesurf", 47: "boxing", 48: "stair_climbing", 49: "baseball", 53: "diving", 62: "hiit", "64:84": "pickleball", "64:85": "padel", "64:94": "squash", "64:95": "badminton", "64:97": "table_tennis", 71: "cricket", 72: "rugby", 74: "lacrosse", 75: "volleyball",
    80: "mma", 83: "dance", 84: "rope_jump",
  };
  const TRANSITION = 3;
  const sportDuNumero = (sport, sous) => NUMEROS[`${sport}:${sous}`] || NUMEROS[sport] || "";

  /* ---------- Les capteurs ---------- */
  const COURSE = new Set(["running", "trail", "treadmill", "sprint", "orienteering", "hurdles"]);
  /** Une montre compte souvent un seul pied : 85 foulées font 170 pas. Une cadence déjà en pas dépasse ces seuils. */
  const enPas = (sport, v) => (v < (COURSE.has(sport) ? 120 : 80) ? v * 2 : v);

  /** Les mesures d'une partie dans les champs de son sport : { avg_hr: "152" }. Seuls les champs que ce sport possède, dans leurs bornes. */
  function champs(sport, partie) {
    const S = root.TitanSports, m = partie?.mesures || {}, sortie = {};
    const contrat = S?.conf?.(sport)?.extraFields || [];
    const donner = (id, v, garder = (x) => String(Math.round(x))) => {
      const f = contrat.find((c) => c.id === id);
      if (!f || v === null || v === undefined || v === "") return;
      if (f.type === "select") { if ((f.options || []).includes(v)) sortie[id] = v; return; }
      if (nombre(v) && v > 0 && v >= Number(f.min ?? -Infinity) && v <= Number(f.max ?? Infinity)) sortie[id] = garder(v);
    };
    donner("avg_hr", m.hr);
    donner("max_hr", m.hrMax);
    donner("avg_power", m.power);
    donner("max_power", m.powerMax);
    donner("normalized_power", m.powerNormalized);
    if (m.cadence) {
      const unite = contrat.find((c) => c.id === "cadence")?.unit || "";
      donner("cadence", /pas|ppm/i.test(unite) ? enPas(sport, m.cadence) : m.cadence);
      donner("stroke_rate", partie.meters ? null : m.cadence);
    }
    donner("stroke_rate", m.strokeRate);
    donner("stroke", m.stroke);
    donner("swolf", m.swolf);
    if (S?.formOf?.(sport) !== "distance") donner("elevation", partie.ascent);
    for (const id of ["run_km", "swim_m", "bike_km", "transitions_s"]) donner(id, m[id], (v) => String(rond(v, id === "swim_m" || id === "transitions_s" ? 0 : 2)));
    return sortie;
  }

  /* ---------- Une partie, avec ou sans trace ---------- */
  const VIDE = {
    ok: true, error: "", points: 0, ignoredPoints: 0, filledAltitudes: 0, cleanPoints: 0, distanceKm: 0, kind: "recorded", routeType: "track", timing: "complete", movingMinutes: null, elapsedMinutes: null,
    pauseMinutes: null, ascent: null, descent: null, altitudeSource: "missing", start: null, sensors: { hr: null, cadence: null, power: null }, segmentCount: 0, longGaps: null, profile: [], previewSegments: [],
    previewMetrics: [], primaryClimb: null, pauses: null, splits: [], analysisVersion: "gpx-v2", decalage: null,
  };

  /** Les kilomètres d'une activité sans GPS, ou mesurés par la montre : d'après sa distance cumulée. */
  function kilometres(releves) {
    const cotes = [];
    let avant = null;
    for (const r of releves) {
      if (!nombre(r.distance) || !nombre(r.time)) continue;
      if (avant && r.distance < avant.distance) return [];
      if (avant && avant.segment === r.segment && r.time > avant.time) {
        const seconds = (r.time - avant.time) / 1000, distance = r.distance - avant.distance;
        cotes.push({ distance, seconds: seconds >= 300 && distance <= 25 ? 0 : seconds });
      } else if (avant && r.distance > avant.distance) cotes.push({ distance: r.distance - avant.distance, seconds: 0 });
      avant = r;
    }
    return cotes.length ? G().splitKilometres(cotes) : [];
  }

  /* ---------- Le décalage écrit par le fichier (mission F27) ----------
     Les minutes d'avance sur UTC, quand le fichier les écrit. « Z », +00:00 ou rien ne disent pas où la séance a eu lieu : beaucoup de montres
     écrivent UTC partout. Ce que ce décalage change est décidé dans js/core/fuseau.js. */
  function decalageDuTexte(texte) {
    const m = /T\d{2}:\d{2}:\d{2}(?:\.\d+)?([+-])(\d{2}):(\d{2})$/.exec(texte || "");
    return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) || null : null;
  }
  /** Une montre FIT écrit deux fois la fin de l'activité : en UTC et à sa propre heure. L'écart, au quart d'heure près, est son fuseau. */
  function decalageDeLaMontre(activites) {
    const a = activites.find((x) => nombre(x.time) && nombre(x.local)), n = a ? (a.local - a.time) / 60000 : 0, quart = Math.round(n / 15) * 15;
    return quart && Math.abs(n - quart) <= 1 && Math.abs(n) <= 840 ? quart : null;
  }

  /* ---------- Le tracé, quand on le demande (mission N3) ----------
     Les points déjà retenus par l'analyse, leurs mesures, les tours et les pauses. Ce qui n'est écrit nulle part n'est pas deviné : un trajet
     sans signal n'est pas une pause, un arrêt long sur place en est une (la règle de js/core/gpx.js). */
  const ARRET_S = 300, SUR_PLACE_M = 25;
  function pausesDe(bruts, ecrites) {
    const pauses = [...(ecrites || [])];
    bruts.forEach((p, i) => {
      const a = bruts[i - 1];
      if (!a || !nombre(a.time) || !nombre(p.time) || p.time <= a.time) return;
      const arret = a.segment !== p.segment ? !ecrites : p.time - a.time >= ARRET_S * 1000 && G().haversine(a, p) <= SUR_PLACE_M;
      if (arret && !pauses.some(([d, f]) => d < p.time && f > a.time)) pauses.push([a.time, p.time]);
    });
    return pauses.sort((x, y) => x[0] - y[0]);
  }
  /** Les tours d'un fichier : { start, end, manuel } devient { start, end, src }. Le dernier se ferme avec la séance : sa sorte est celle d'avant. */
  const toursDe = (tours) => tours.map((t, i) => {
    const suivant = tours[i + 1], sorte = t.ferme && i ? tours[i - 1] : t;
    return { start: t.start, end: suivant && suivant.start >= t.end && suivant.start - t.end <= 10000 ? suivant.start : t.end, src: sorte.manuel ? "manuel" : "auto" };
  });
  function traceDe(track, tours = [], pauses = null) {
    if (!track) return null;
    const segs = [];
    let avant = null;
    for (const p of track.points) { if (!avant || avant.segment !== p.segment) segs.push([]); segs[segs.length - 1].push({ ...p, t: p.time }); avant = p; }
    return TRACE().encoder({ segs, laps: toursDe(tours), pauses: pausesDe(track.raw, pauses) });
  }

  /** releves : tous les instants, { time, segment, lat?, lon?, ele?, hr?, cad?, power?, distance? }. montre : ce qu'elle a mesuré elle-même.
      garder : rend aussi le tracé, avec tours et pauses quand le fichier les écrit. */
  function partie({ format, sport, releves, montre = {}, garder = false, tours = [], pauses = null, points = releves.filter((r) => nombre(r.lat) && nombre(r.lon)), invalides = 0 }) {
    const trace = points.length > 1 ? G().analysePoints({ ok: true, error: "", points, invalidPoints: invalides, invalidTimes: 0, recording: true }, { keep: garder }) : null;
    // Une trace refusée (trop de points, trop de fragments) ne retire rien à ce que la montre a compté.
    const { track = null, ...lue } = trace?.ok ? trace : {};
    const r = { ...VIDE, ...lue, format, sport };
    if (garder) { r.trace = traceDe(track, tours, pauses); r.brut = { track, tours, pauses }; }
    const temps = releves.map((x) => x.time).filter(nombre), debut = montre.start ?? temps[0] ?? null, fin = temps[temps.length - 1] ?? null;
    // Sans chrono écrit (montre éteinte trop tôt) et sans trace, le temps est celui des relevés qui se suivent.
    const secondes = entre(montre.timer, 1, 7 * 86400) ?? (trace?.ok ? null : entre(suivi(releves), 1, 7 * 86400)), ecoule = entre(montre.elapsed, 1, 7 * 86400) ?? (debut !== null && fin !== null && fin > debut ? (fin - debut) / 1000 : null);
    const metres = entre(montre.distance, 1, 2e6) ?? (trace?.ok ? null : dernierMetre(releves));
    if (metres) r.distanceKm = rond(metres / 1000);
    if (secondes) { r.movingMinutes = rond(secondes / 60); r.kind = "recorded"; r.timing = "complete"; }
    if (ecoule) r.elapsedMinutes = rond(Math.max(ecoule, secondes || 0) / 60, 1);
    if (r.movingMinutes !== null && r.elapsedMinutes !== null) r.pauseMinutes = rond(Math.max(0, r.elapsedMinutes - r.movingMinutes), 1);
    if (secondes) r.longGaps = null; // Le chrono de la montre dit déjà ce qui était en pause.
    if (debut !== null) r.start = new Date(debut).toISOString();
    if (nombre(montre.ascent)) { r.ascent = Math.round(montre.ascent); r.descent = nombre(montre.descent) ? Math.round(montre.descent) : r.descent; if (r.altitudeSource === "missing") r.altitudeSource = "gpx_unverified"; }
    if (!r.points) r.points = r.cleanPoints = releves.length;
    if (metres) { const k = kilometres(releves); if (k.length) r.splits = k; }
    const calcul = G().sensors(releves.filter((x) => nombre(x.time)).map((x) => ({ lat: 0, lon: 0, ele: null, ...x })));
    r.sensors = calcul;
    r.mesures = {
      hr: entre(montre.hr, 25, 250) ?? calcul.hr?.avg ?? null, hrMax: entre(montre.hrMax, 25, 250) ?? calcul.hr?.max ?? null, cadence: entre(montre.cadence, 1, 254) ?? calcul.cadence?.avg ?? null,
      power: entre(montre.power, 1, 3000) ?? calcul.power?.avg ?? null, powerMax: entre(montre.powerMax, 1, 5000) ?? calcul.power?.max ?? null, powerNormalized: entre(montre.powerNormalized, 1, 3000),
    };
    return r;
  }
  const suivi = (releves) => releves.reduce((n, r, i) => { const a = releves[i - 1], s = a && a.segment === r.segment && nombre(a.time) && nombre(r.time) ? (r.time - a.time) / 1000 : 0; return s > 0 && s < 300 ? n + s : n; }, 0);
  const dernierMetre = (releves) => { for (let i = releves.length - 1; i >= 0; i--) if (nombre(releves[i].distance)) return entre(releves[i].distance, 1, 2e6); return null; };

  /* ---------- GPX ---------- */
  function lireGpx(texte, { maxChars, trace }) {
    const { track = null, ...r } = G().analyse(texte, { maxChars, keep: trace });
    if (!r.ok) return r;
    if (trace) r.trace = r.kind === "recorded" ? traceDe(track) : null;
    const s = r.sensors || {}, mot = motDuGpx(texte);
    // Le premier instant du tracé, pas celui de l'en-tête : un export y écrit parfois la date du jour.
    const debut = Math.max(0, texte.search(/<(?:[A-Za-z_][\w.-]*:)?trkpt\b/)), instant = /<(?:[A-Za-z_][\w.-]*:)?time>\s*([^<\s]{1,40})/.exec(texte.slice(debut, debut + 20000))?.[1];
    return { ...r, decalage: r.start ? decalageDuTexte(instant) : null, format: "gpx", sport: sportDuMot(mot), mot, mesures: { hr: s.hr?.avg ?? null, hrMax: s.hr?.max ?? null, cadence: s.cadence?.avg ?? null, power: s.power?.avg ?? null, powerMax: s.power?.max ?? null, powerNormalized: null } };
  }

  /* ---------- TCX ---------- */
  /** La montre s'est tue plus de vingt secondes et sa distance n'a pas suivi (moins de 0,4 m/s, le seuil d'arrêt de js/core/gpx.js) : le chrono
      était arrêté, même si la personne a changé de place. Sans distance, ou pour une séance sur place, rien n'est déduit. */
  const chronoArrete = (a, b) => Boolean(a) && nombre(a.distance) && nombre(b.distance) && b.distance > 0 && b.time - a.time > 20000 && (b.distance - a.distance) / ((b.time - a.time) / 1000) < 0.4;
  /** La durée d'un tour sans ses pauses. Garmin Connect écrit le temps de l'horloge, d'un départ à l'autre ; une montre écrit déjà son chrono,
      plus court que l'horloge : il ne se touche pas. */
  function chronoDuTour(tour, fin, silences) {
    const horloge = (fin - tour.debut) / 1000, pause = silences.reduce((n, [d, f]) => n + Math.max(0, Math.min(f, fin) - Math.max(d, tour.debut)) / 1000, 0);
    return pause && pause < tour.secondes && Math.abs(horloge - tour.secondes) <= 2 ? tour.secondes - pause : tour.secondes;
  }
  function lireTcx(source, garder) {
    const X = G().xml, non = (error) => ({ ok: false, error });
    if (/<!\s*(DOCTYPE|ENTITY)\b/i.test(source)) return non("illisible");
    const xml = X.nettoyer(source);
    if (!X.valide(xml, "TrainingCenterDatabase")) return non("illisible");
    const racine = /<((?:[A-Za-z_][\w.-]*:)?)TrainingCenterDatabase\b[^>]*>/.exec(xml), p = racine[1];
    const corps = racine[0].endsWith("/>") ? "" : xml.slice(racine.index + racine[0].length, xml.lastIndexOf(`</${p}TrainingCenterDatabase`));
    const enfants = (c, ...noms) => X.enfants(c, p, noms), texte = (c, nom) => X.valeur(c, p, nom);
    const chiffre = (t) => (t === undefined || t === "" || !Number.isFinite(Number(t)) ? null : Number(t));
    const activites = enfants(corps, "Activities");
    // Une épreuve à plusieurs sports range chaque activité sous <FirstSport> et <NextSport>.
    const liste = activites.flatMap((a) => enfants(a.body, "Activity", "MultiSportSession")).flatMap((a) => (a.name.endsWith("Activity") ? [a]
      : enfants(a.body, "FirstSport", "NextSport").flatMap((s) => enfants(s.body, "Transition").map((t) => ({ ...t, transition: true })).concat(enfants(s.body, "Activity")))));
    if (!liste.length) return non(enfants(corps, "Courses", "Workouts").length ? "pasUneSeance" : "vide");
    const parties = [], repos = [];
    for (const a of liste) {
      const tours = a.transition ? [a] : enfants(a.body, "Lap"), releves = [], marques = [], bilans = [], silences = [];
      let secondes = 0, metres = 0, battements = 0, poids = 0, battementsMax = null, segment = -1, invalides = 0;
      for (const tour of tours) {
        const s = chiffre(texte(tour.body, "TotalTimeSeconds")) || 0, fc = chiffre(texte(enfants(tour.body, "AverageHeartRateBpm")[0]?.body || "", "Value")), haut = chiffre(texte(enfants(tour.body, "MaximumHeartRateBpm")[0]?.body || "", "Value"));
        metres += chiffre(texte(tour.body, "DistanceMeters")) || 0;
        if (haut) battementsMax = Math.max(battementsMax || 0, haut);
        const premierReleve = releves.length;
        for (const piste of enfants(tour.body, "Track")) {
          let premier = true;
          for (const pt of enfants(piste.body, "Trackpoint")) {
            const time = X.instant(texte(pt.body, "Time"));
            if (!Number.isFinite(time)) { invalides++; continue; }
            // Un nouveau tour n'est pas une pause : la trace continue si elle reprend dans les dix secondes.
            const avant = releves[releves.length - 1];
            if (premier && (!avant || time - avant.time > 10000 || time < avant.time)) segment++;
            premier = false;
            const lieu = enfants(pt.body, "Position")[0]?.body || "", lat = chiffre(texte(lieu, "LatitudeDegrees")), lon = chiffre(texte(lieu, "LongitudeDegrees")), ele = entre(chiffre(texte(pt.body, "AltitudeMeters")), -500, 10000);
            const distance = chiffre(texte(pt.body, "DistanceMeters")) ?? undefined;
            if (chronoArrete(avant, { time, distance })) { silences.push([avant.time, time]); if (avant.segment === segment && silences.length < 150) segment++; }
            const ici = lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180, plus = pt.body.includes("xtensions") ? X.capteurs(enfants(pt.body, "Extensions")[0]?.body || "") : {};
            releves.push({ time, segment, ...(ici ? { lat, lon } : {}), ele, distance, hr: entre(chiffre(texte(enfants(pt.body, "HeartRateBpm")[0]?.body || "", "Value")), 25, 250), cad: entre(chiffre(texte(pt.body, "Cadence")), 0, 254) ?? plus.cad ?? null, power: plus.power ?? null });
          }
        }
        const depart = X.instant(/StartTime\s*=\s*["']([^"']+)["']/.exec(tour.attributes || "")?.[1]), un = releves[premierReleve], dernier = releves[releves.length - 1];
        bilans.push({ debut: Number.isFinite(depart) ? depart : un?.time, secondes: s, fc });
        if (un) marques.push({ start: Number.isFinite(depart) ? depart : un.time, end: dernier.time, manuel: texte(tour.body, "TriggerMethod") === "Manual" });
      }
      bilans.forEach((b, i) => {
        const s = chronoDuTour(b, bilans[i + 1]?.debut ?? releves[releves.length - 1]?.time, silences);
        secondes += s;
        if (b.fc && s) { battements += b.fc * s; poids += s; }
      });
      if (a.transition) { repos.push(secondes); continue; }
      if (!secondes && releves.length < 2) continue;
      const mot = /(?:^|\s)Sport\s*=\s*["']([^"']{1,60})["']/.exec(a.attributes)?.[1] || "", start = X.instant(texte(a.body, "Id"));
      const depart = X.instant(/StartTime\s*=\s*["']([^"']+)["']/.exec(tours[0]?.attributes || "")?.[1]);
      const ecrit = [/StartTime\s*=\s*["']([^"']+)["']/.exec(tours[0]?.attributes || "")?.[1], texte(a.body, "Id")].map((x) => decalageDuTexte(String(x || "").trim())).find(nombre);
      parties.push({ ...partie({ format: "tcx", sport: sportDuMot(mot), releves, invalides, garder, tours: marques, montre: { start: Number.isFinite(depart) ? depart : Number.isFinite(start) ? start : undefined, timer: secondes || null, distance: metres || null, hr: poids ? battements / poids : null, hrMax: battementsMax } }), decalage: ecrit ?? null, mot });
    }
    return parties.length ? { ok: true, error: "", format: "tcx", damaged: false, parties, repos } : non("vide");
  }

  /* ---------- FIT ---------- */
  const NAGES = ["Crawl", "Dos", "Brasse", "Papillon", "", "Mixte", "Quatre nages", "Quatre nages"];
  /** Les longueurs nagées : la cadence de bras et le SWOLF (secondes et mouvements d'une longueur). */
  function nage(s, longueurs) {
    const actives = longueurs.filter((l) => l.kind !== 0 && l.timer > 0 && l.strokes > 0);
    const temps = actives.reduce((n, l) => n + l.timer, 0), gestes = actives.reduce((n, l) => n + l.strokes, 0);
    const nages = [...new Set(longueurs.filter((l) => l.kind !== 0 && nombre(l.stroke) && NAGES[l.stroke]).map((l) => l.stroke))];
    return {
      strokeRate: temps ? (gestes / temps) * 60 : s.cadence || null, swolf: actives.length && s.pool ? (temps + gestes) / actives.length : null,
      stroke: NAGES[s.stroke] || (nages.length === 1 ? NAGES[nages[0]] : nages.length ? "Mixte" : ""),
    };
  }

  /* La musculation : la catégorie d'une série, puis les variantes les plus courantes. Les noms sont ceux que TITAN propose déjà, pour que
     « Dernière fois » et les records retrouvent l'exercice. Un exercice inconnu garde ses séries sous « Exercice 1 ». */
  const CATEGORIES = {
    0: "Développé couché", 1: "Mollets", 3: "Marche du fermier", 4: "Rotation du buste", 5: "Abdominaux", 6: "Crunch", 7: "Curl biceps", 8: "Soulevé de terre", 9: "Écarté", 10: "Hip thrust", 11: "Stabilité des hanches", 12: "Kettlebell swing",
    13: "Extension lombaire", 14: "Élévations latérales", 15: "Leg curl", 16: "Relevé de jambes", 17: "Fentes", 18: "Haltérophilie", 19: "Gainage", 20: "Pliométrie", 21: "Tractions", 22: "Pompes", 23: "Rowing", 24: "Développé militaire",
    25: "Stabilité des épaules", 26: "Shrug", 27: "Relevé de buste", 28: "Squat", 29: "Corps entier", 30: "Extension triceps", 37: "Élastique", 38: "Corde ondulatoire", 44: "Sandbag", 45: "Traîneau", 46: "Masse", 49: "Suspension", 50: "Pneu",
  };
  const VARIANTES = {
    "0:4": ["Développé couché", "Prise serrée"], "0:5": ["Développé couché", "Décliné, haltères"], "0:6": ["Développé couché", "Haltères"], "0:8": ["Développé couché", "Incliné"], "0:9": ["Développé couché", "Incliné, haltères"], "0:22": ["Développé couché", "Smith"],
    "7:16": ["Curl biceps", "Marteau"], "8:15": ["Soulevé de terre", "Sumo"], "8:23": ["Soulevé de terre", "Roumain"], "17:7": ["Fentes", "Bulgares"], "17:18": ["Fentes", "Bulgares, haltères"],
    "21:5": ["Tirage vertical", "Prise serrée"], "21:13": ["Tirage vertical"], "21:25": ["Tirage vertical", "Prise large"], "21:39": ["Tractions", "Supination"], "21:41": ["Tractions", "Supination, lestées"],
    "23:2": ["Rowing", "Haltères"], "23:5": ["Face pull"], "23:18": ["Tirage horizontal"], "23:28": ["Rowing", "Barre en T"], "23:33": ["Tirage horizontal", "Prise large"], "23:45": ["Rowing barre"],
    "24:1": ["Développé militaire", "Arnold"], "24:15": ["Développé militaire", "Haltères"], "28:0": ["Presse à cuisses"], "28:8": ["Squat", "Avant"], "28:9": ["Squat", "Hack"], "28:37": ["Squat", "Goblet"],
    "30:0": ["Dips", "Banc"], "30:2": ["Dips"], "30:40": ["Dips", "Lestés"], "14:17": ["Dips", "Anneaux"],
  };
  const AU_CORPS = new Set([5, 6, 16, 19, 21, 22, 27]), SANS_SERIE = new Set([2, 31, 32, 33, 34, 39, 41, 42, 47, 52, 53]);
  function series(sets) {
    const exercices = new Map();
    let sautees = 0;
    for (const s of sets) {
      if (s.kind === 0) continue;
      const categorie = nombre(s.category) && s.category < 65534 ? s.category : null, reps = entre(s.reps, 1, 1000), seconds = entre(s.duration, 1, 86400);
      if (SANS_SERIE.has(categorie) || (!reps && !seconds)) { sautees++; continue; }
      const [name, variant = ""] = VARIANTES[`${categorie}:${s.exercise}`] || [CATEGORIES[categorie] || "Exercice 1"];
      const weight = entre(s.weight, 0, 1000) || 0, kind = !reps || (categorie === 19 && !weight && s.reps <= 1) ? "hold" : weight || !AU_CORPS.has(categorie) ? "weighted" : "bodyweight";
      const cle = `${name}|${variant}|${kind}`, e = exercices.get(cle) || { name, variant, kind, sets: [] };
      if (e.sets.length >= 30 || (!exercices.has(cle) && exercices.size >= 30)) { sautees++; continue; }
      e.sets.push(kind === "hold" ? { weight: weight ? String(rond(weight, 1)) : "", reps: "", rir: "", seconds: String(Math.round(seconds)) } : { weight: weight ? String(rond(weight, 1)) : "", reps: String(Math.round(reps)), rir: "", seconds: "" });
      exercices.set(cle, e);
    }
    return { exercises: [...exercices.values()], sautees };
  }

  const DEMI_CERCLE = 180 / 2 ** 31;
  function lireFit(octets, garder) {
    const non = (error) => ({ ok: false, error }), lu = FIT().decode(octets);
    if (!lu.ok) return non(lu.error === "long" ? "tropLong" : "illisible");
    // Une activité vaut 4 ; un parcours, un entraînement ou les pas d'une journée ne sont pas des séances.
    const fichiers = lu.files.filter((f) => f.session.length || (f.record.length > 1 && (f.file[0]?.type ?? 4) === 4));
    if (!fichiers.length) return non(lu.files.some((f) => nombre(f.file[0]?.type) && f.file[0].type !== 4) ? "pasUneSeance" : "vide");
    const parties = [], repos = [];
    for (const f of fichiers) {
      const { releves, pauses } = coudre(f);
      const sessions = f.session.length ? f.session.slice().sort((a, b) => (a.start ?? 0) - (b.start ?? 0)) : [{}];
      sessions.forEach((s, i) => {
        const suivante = sessions[i + 1]?.start ?? Infinity, debut = i && nombre(s.start) ? s.start : -Infinity;
        const dedans = (t) => sessions.length === 1 || (nombre(t) && t >= debut && t < suivante);
        const secondes = s.timer || s.elapsed || 0;
        if (s.sport === TRANSITION) { repos.push(s.elapsed || secondes); return; }
        const miens = releves.filter((r) => dedans(r.time)), longueurs = f.length.filter((l) => dedans(l.start ?? l.time)), sets = f.set.filter((x) => dedans(x.start ?? x.time));
        const sport = sportDuNumero(s.sport, s.sub), nageur = s.sport === 5;
        // La distance cumulée repart de la première valeur de cette partie.
        const base = miens.find((r) => nombre(r.distance))?.distance || 0, ici = i && base ? miens.map((r) => (nombre(r.distance) ? { ...r, distance: r.distance - base } : r)) : miens;
        const actives = s.lengths || longueurs.filter((l) => l.kind === 1).length, metres = s.distance || (nageur && s.pool && actives ? s.pool * actives : null);
        // Une heure de début qui ne va pas avec la fin et la durée est fausse : le premier relevé la remplace.
        const fausse = nombre(s.start) && nombre(s.time) && s.elapsed && Math.abs(s.start + s.elapsed * 1000 - s.time) > 120000, premier = miens.find((x) => nombre(x.time))?.time;
        const start = fausse && nombre(premier) && Math.abs(premier + s.elapsed * 1000 - s.time) < 120000 ? premier : s.start;
        const montre = { start, timer: s.timer, elapsed: s.elapsed, distance: metres, hr: s.hr, hrMax: s.hrMax, cadence: nageur ? null : s.cadence, power: s.power, powerMax: s.powerMax, powerNormalized: s.powerNormalized, ascent: s.ascent, descent: s.descent };
        const tours = f.lap.filter((l) => nombre(l.start) && nombre(l.time) && dedans(l.start)).map((l) => ({ start: l.start, end: l.time, manuel: l.trigger === 0, ferme: l.trigger === 7 }));
        const r = partie({ format: "fit", sport, releves: ici, montre, garder, tours, pauses: f.event.some((e) => e.event === 0) ? pauses.filter(([d]) => dedans(d)) : null });
        if (!r.movingMinutes && !r.distanceKm) return;
        r.decalage = decalageDeLaMontre(f.activity);
        if (nageur) {
          // Un bassin de 25 ou de 50 m est un choix de l'écran ; un autre se lit dans la distance.
          Object.assign(r, { meters: Math.round(metres || r.distanceKm * 1000), pool: s.sub === 18 || !s.pool ? "open" : Math.round(s.pool) === 50 ? "50" : "25" });
          Object.assign(r.mesures, nage(s, longueurs));
        }
        const muscu = series(sets);
        if (muscu.exercises.length) r.exercises = muscu.exercises;
        if (sets.length) r.seriesSautees = muscu.sautees;
        parties.push(r);
      });
    }
    return parties.length ? { ok: true, error: "", format: "fit", damaged: lu.damaged, truncated: lu.truncated, parties, repos } : non("vide");
  }
  /** Les relevés d'un fichier FIT, et les arrêts du chrono. Un arrêt de plus de vingt secondes coupe la trace : on a pu se déplacer sans être mesuré. */
  function coudre(f) {
    const arrets = [], pauses = [];
    let arret = null;
    for (const e of f.event) {
      if (e.event !== 0 || !nombre(e.time)) continue;
      if ([1, 4, 8, 9].includes(e.kind)) arret ??= e.time;
      else if (e.kind === 0 && arret !== null) { if (e.time > arret) pauses.push([arret, e.time]); if (e.time - arret > 20000 && arrets.length < 150) arrets.push(e.time); arret = null; }
    }
    let segment = 0;
    const releves = f.record.map((r) => {
      while (segment < arrets.length && nombre(r.time) && r.time >= arrets[segment]) segment++;
      const lat = nombre(r.lat) ? r.lat * DEMI_CERCLE : null, lon = nombre(r.lon) ? r.lon * DEMI_CERCLE : null, ici = lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
      return { time: nombre(r.time) ? r.time : null, segment, ...(ici ? { lat, lon } : {}), ele: entre(r.altitudeFine ?? r.altitude, -500, 10000), distance: r.distance, hr: entre(r.hr, 25, 250), cad: entre(r.cadence, 0, 254), power: entre(r.power, 0, 3000) };
    });
    return { releves, pauses };
  }

  /* ---------- Une épreuve à plusieurs sports ---------- */
  const GENRES = { running: "course", trail: "course", treadmill: "course", swimming: "nage", open_water_swimming: "nage", cycling: "velo", gravel: "velo", mountain_bike: "velo", cycling_indoor: "velo", cyclocross: "velo" };
  /** L'épreuve entière en une séance (triathlon, duathlon, aquathlon, swimrun), ou rien si la suite des sports n'en est pas une. */
  function ensemble(parties, repos, garder) {
    const suite = parties.map((p) => GENRES[p.sport] || "?").join(" ");
    const sport = suite === "nage velo course" ? "triathlon" : suite === "course velo course" ? "duathlon" : suite === "nage course" || suite === "course nage course" ? "aquathlon" : /^(?:(?:nage course|course nage)(?: |$)){2,}(?:nage|course)?$/.test(suite) || /^course(?: nage course){2,}$/.test(suite) ? "swimrun" : "";
    if (!sport || parties.some((p) => !p.start || !p.distanceKm)) return null;
    const km = (genre) => parties.filter((p) => GENRES[p.sport] === genre).reduce((n, p) => n + p.distanceKm, 0), somme = (cle) => parties.reduce((n, p) => n + (p[cle] || 0), 0);
    const arrets = repos.reduce((n, s) => n + s, 0), premier = parties[0], dernier = parties[parties.length - 1], bougees = somme("movingMinutes");
    const fin = Date.parse(dernier.start) + (dernier.elapsedMinutes || dernier.movingMinutes || 0) * 60000, ecoule = (fin - Date.parse(premier.start)) / 60000;
    const moyenne = parties.filter((p) => p.mesures.hr && p.movingMinutes), poids = moyenne.reduce((n, p) => n + p.movingMinutes, 0);
    return {
      ...VIDE, format: premier.format, sport, distanceKm: rond(somme("distanceKm")), movingMinutes: rond(bougees + arrets / 60), elapsedMinutes: rond(Math.max(ecoule, bougees + arrets / 60), 1), pauseMinutes: rond(Math.max(0, ecoule - bougees - arrets / 60), 1),
      ascent: parties.some((p) => p.ascent !== null) ? somme("ascent") : null, descent: parties.some((p) => p.descent !== null) ? somme("descent") : null, start: premier.start, decalage: premier.decalage, points: somme("points"), cleanPoints: somme("cleanPoints"), ignoredPoints: somme("ignoredPoints"),
      previewSegments: parties.flatMap((p) => p.previewSegments || []).slice(0, 160), previewMetrics: parties.flatMap((p) => p.previewMetrics || []).slice(0, 160),
      ...(garder ? { trace: traceEntiere(parties) } : {}),
      mesures: { hr: poids ? moyenne.reduce((n, p) => n + p.mesures.hr * p.movingMinutes, 0) / poids : null, run_km: km("course") || null, bike_km: km("velo") || null, swim_m: parties.filter((p) => GENRES[p.sport] === "nage").reduce((n, p) => n + (p.meters || p.distanceKm * 1000), 0) || null, transitions_s: arrets || null },
    };
  }

  /** Le tracé de l'épreuve : celui de chaque sport, l'un après l'autre. Un changement de sport n'est pas une pause. */
  function traceEntiere(parties) {
    const avec = parties.map((p) => p.brut).filter((b) => b?.track);
    if (!avec.length) return null;
    const points = avec.flatMap((b, i) => b.track.points.map((p) => ({ ...p, segment: `${i}:${p.segment}` }))), pauses = avec.flatMap((b) => pausesDe(b.track.raw, b.pauses));
    return traceDe({ points, raw: [] }, avec.flatMap((b) => b.tours), pauses);
  }

  /* ---------- L'entrée ---------- */
  /** Un FIT se reconnaît à ses octets. Dit sans js/core/fit.js : le site ne charge ce lecteur que pour un tel fichier. */
  const estFit = (o) => o.length >= 14 && o[8] === 0x2e && o[9] === 0x46 && o[10] === 0x49 && o[11] === 0x54;
  function texteDe(octets) {
    const o = octets, utf16 = o[0] === 0xff && o[1] === 0xfe ? "utf-16le" : o[0] === 0xfe && o[1] === 0xff ? "utf-16be" : "";
    return new root.TextDecoder(utf16 || "utf-8").decode(o);
  }
  const LIMITE = 15 * 1024 * 1024;
  /** entree : les octets du fichier, ou son texte. maxChars : la limite de cet appareil. trace : rend aussi, dans chaque partie, le tracé prêt à
      être gardé (js/core/trace.js), ou null sans GPS ; sans cette option le tracé n'est pas rendu.
      Rend { ok, error, message, format, damaged, truncated, parties, ensemble }. truncated : la fin du fichier manque, ce qui est rendu est ce qui a pu être lu (F36). error est un mot (« zip », « tropLourd », « illisible »…) que l'écran traduit ; message est la phrase déjà écrite de js/core/gpx.js. */
  function lire(entree, { maxChars = LIMITE, trace = false } = {}) {
    const non = (error, message = "") => ({ ok: false, error, message, format: "", damaged: false, truncated: false, parties: [], ensemble: null });
    const octets = typeof entree === "string" ? null : entree instanceof Uint8Array ? entree : new Uint8Array(entree || 0);
    if ((octets ? octets.length : entree.length) > maxChars) return non("tropLourd");
    let lu;
    if (octets && estFit(octets)) lu = lireFit(octets, trace);
    else {
      if (octets && ((octets[0] === 0x50 && octets[1] === 0x4b) || (octets[0] === 0x1f && octets[1] === 0x8b))) return non("compresse");
      const texte = (octets ? texteDe(octets) : entree).replace(/^\uFEFF/, "");
      if (/<(?:[A-Za-z_][\w.-]*:)?TrainingCenterDatabase\b/.test(texte.slice(0, 4000))) lu = lireTcx(texte, trace);
      else {
        const r = lireGpx(texte, { maxChars, trace });
        if (!r.ok) return non(/<(?:[A-Za-z_][\w.-]*:)?gpx\b/i.test(texte.slice(0, 4000)) ? "gpx" : "format", r.error);
        lu = { ok: true, format: "gpx", damaged: false, parties: [r], repos: [] };
      }
    }
    if (!lu.ok) return non(lu.error);
    const tout = lu.parties.length > 1 ? ensemble(lu.parties, lu.repos, trace) : null;
    return { ok: true, error: "", message: "", format: lu.format, damaged: Boolean(lu.damaged), truncated: Boolean(lu.truncated), parties: lu.parties.map(({ brut, ...p }) => p), ensemble: tout };
  }

  const api = { lire, champs, estFit, sportDuMot, motDuGpx, sportDuNumero };
  root.TitanActivityFile = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
