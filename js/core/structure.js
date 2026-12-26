/* TITAN · La séance structurée (mission N2). Un seul format pour un modèle, une séance prévue et une séance faite :
     { v: 1, from?, parts: [{ sport, plan?, done?, blocks?: [{ ex?, name, variant?, kind?, rest?, swap?, sets: [{ plan?, done? }] }] }] }
   plan : la cible ; done : ce qui a été fait. Une cible reste une cible tant que la personne ne l'a pas confirmée.
   - parts : les sports d'une séance combinée, transitions comprises (sport « transition »). Mesures d'une partie : min, km, m.
   - blocks : un exercice et ses séries (reps, kg, s, rir), ou un effort répété (kind « effort » : m ou s). rest : le repos, en secondes.
   - ex : l'exercice de la bibliothèque, ou « mine:<id> » pour un exercice à soi ; le nom est toujours gardé à côté. swap : l'exercice qu'il
     remplace, ce jour-là seulement. from : le modèle d'où vient la séance.
   La structure vit dans training_logs.details.structure, à côté des champs que les versions publiées lisent (exercises, val, duration), qui
   disent toujours ce qui est fait : une correction n'a donc rien à recopier ici. Une séance sans structure se lit « réalisé sans plan ».
   Le serveur contrôle le même format (private.titan_structure_ok). Module pur, partagé avec l'application. */
(function (root) {
  "use strict";
  const VERSION = 1, TRANSITION = "transition";
  const MAX = Object.freeze({ parts: 12, blocks: 30, sets: 30, totalSets: 300, octets: 24000, nom: 80, variante: 60 });
  const GENRES = ["weighted", "bodyweight", "hold", "effort"];
  /** Chaque mesure : son minimum, son maximum, un nombre entier ou non. */
  const PARTIE = { min: [0.01, 1440, false], km: [0.001, 1000, false], m: [1, 100000, true] };
  const SERIE = { reps: [1, 500, true], kg: [0, 1000, false], s: [1, 3600, true], rir: [0, 10, true], m: [1, 100000, true] };
  const SPORT = /^[a-z0-9_]{1,60}$/, UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, EX = /^(?:mine:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|[a-z0-9]+(?:-[a-z0-9]+)*)$/;

  const objet = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
  const liste = (v) => (Array.isArray(v) ? v : []);
  const copie = (v) => JSON.parse(JSON.stringify(v));
  const texte = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max).trim();
  const vide = (v) => v === null || v === undefined || String(v).trim() === "";
  const nombre = (v) => { const n = vide(v) ? NaN : Number(String(v).replace(",", ".")); return Number.isFinite(n) ? n : null; };
  const arrondi = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
  /** Comme les records et le journal : la casse, les accents et les espaces ne font pas un autre exercice. */
  const cle = (nom) => String(nom || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

  /* ---------- Une structure juste ---------- */
  const seulement = (o, cles) => objet(o) && Object.keys(o).every((k) => cles.includes(k));
  const mesures = (v, bornes) => objet(v) && Object.keys(v).length > 0 && Object.entries(v).every(([k, n]) => {
    const b = Object.prototype.hasOwnProperty.call(bornes, k) ? bornes[k] : null;
    return Boolean(b) && typeof n === "number" && Number.isFinite(n) && n >= b[0] && n <= b[1] && (!b[2] || Number.isInteger(n));
  });
  const nomJuste = (v, max) => typeof v === "string" && v.trim() !== "" && v.length <= max;
  const serieJuste = (s) => seulement(s, ["plan", "done"]) && Object.keys(s).length > 0 && Object.values(s).every((v) => mesures(v, SERIE));
  function blocJuste(b) {
    if (!seulement(b, ["ex", "name", "variant", "kind", "rest", "sets", "swap"]) || !nomJuste(b.name, MAX.nom)) return false;
    if ("ex" in b && !(typeof b.ex === "string" && b.ex.length <= 60 && EX.test(b.ex))) return false;
    if ("variant" in b && !nomJuste(b.variant, MAX.variante)) return false;
    if ("swap" in b && !nomJuste(b.swap, MAX.nom)) return false;
    if ("kind" in b && !GENRES.includes(b.kind)) return false;
    if ("rest" in b && !(Number.isInteger(b.rest) && b.rest >= 0 && b.rest <= 3600)) return false;
    return Array.isArray(b.sets) && b.sets.length > 0 && b.sets.length <= MAX.sets && b.sets.every(serieJuste);
  }
  function partieJuste(p) {
    if (!seulement(p, ["sport", "plan", "done", "blocks"]) || typeof p.sport !== "string" || !SPORT.test(p.sport)) return false;
    if (["plan", "done"].some((k) => k in p && !mesures(p[k], PARTIE))) return false;
    return !("blocks" in p) || (Array.isArray(p.blocks) && p.blocks.length > 0 && p.blocks.length <= MAX.blocks && p.blocks.every(blocJuste));
  }
  /** « Muscu, puis course » : dans un enchaînement, une partie peut n'avoir aucune cible. Seule, elle ne dirait rien. */
  const nue = (p) => !(p.plan || p.done || p.blocks);
  const enchaine = (parts) => parts.filter((p) => p?.sport !== TRANSITION).length > 1;
  const compterSeries = (parts) => parts.reduce((n, p) => n + liste(p?.blocks).reduce((m, b) => m + liste(b?.sets).length, 0), 0);
  function valide(s) {
    return seulement(s, ["v", "from", "parts"]) && s.v === VERSION && (!("from" in s) || (typeof s.from === "string" && UUID.test(s.from)))
      && Array.isArray(s.parts) && s.parts.length > 0 && s.parts.length <= MAX.parts && s.parts.every(partieJuste) && s.parts.some((p) => p.sport !== TRANSITION) && (enchaine(s.parts) || !s.parts.some(nue))
      && compterSeries(s.parts) <= MAX.totalSets && JSON.stringify(s).length <= MAX.octets;
  }

  /** Une mesure hors limite ne se corrige pas : elle s'en va, comme si elle n'avait pas été écrite. */
  function garder(v, bornes) {
    const o = {};
    for (const [k, [min, max, entier]] of Object.entries(bornes)) {
      const n = objet(v) ? nombre(v[k]) : null, x = n === null ? null : entier ? Math.round(n) : arrondi(n, 3);
      if (x !== null && x >= min && x <= max) o[k] = x;
    }
    return Object.keys(o).length ? o : null;
  }
  /** Une cible ou une série faite compte des répétitions, un temps ou une distance ; une charge seule ne dit rien. */
  const pleine = (v) => (v && (v.reps || v.s || v.m) ? v : null);
  const serie = (s) => { const plan = pleine(garder(s?.plan, SERIE)), done = pleine(garder(s?.done, SERIE)); return plan || done ? { ...(plan ? { plan } : {}), ...(done ? { done } : {}) } : null; };
  function bloc(b) {
    const name = texte(b?.name, MAX.nom), sets = liste(b?.sets).slice(0, MAX.sets).map(serie).filter(Boolean), rest = nombre(b?.rest), variant = texte(b?.variant, MAX.variante), swap = texte(b?.swap, MAX.nom);
    if (!name || !sets.length) return null;
    return {
      ...(typeof b.ex === "string" && b.ex.length <= 60 && EX.test(b.ex) ? { ex: b.ex } : {}), name, ...(variant ? { variant } : {}), ...(GENRES.includes(b.kind) ? { kind: b.kind } : {}),
      ...(rest !== null && rest >= 0 && rest <= 3600 ? { rest: Math.round(rest) } : {}), ...(swap ? { swap } : {}), sets,
    };
  }
  function partie(p) {
    if (!objet(p) || typeof p.sport !== "string" || !SPORT.test(p.sport)) return null;
    const plan = garder(p.plan, PARTIE), done = garder(p.done, PARTIE), blocks = liste(p.blocks).slice(0, MAX.blocks).map(bloc).filter(Boolean);
    return { sport: p.sport, ...(plan ? { plan } : {}), ...(done ? { done } : {}), ...(blocks.length ? { blocks } : {}) };
  }
  /** La même structure, sans ce que le format ne connaît pas ; null quand il ne reste rien à garder. */
  function nettoyer(s) {
    if (!objet(s) || s.v !== VERSION) return null;
    const lues = liste(s.parts).slice(0, MAX.parts).map(partie).filter(Boolean), parts = enchaine(lues) ? lues : lues.filter((p) => !nue(p));
    const n = { v: VERSION, ...(typeof s.from === "string" && UUID.test(s.from) ? { from: s.from } : {}), parts };
    return valide(n) ? n : null;
  }

  /* ---------- Lire une séance ---------- */
  const serieFaite = (r) => pleine(garder({ reps: r?.seconds ? null : r?.reps, kg: Number(r?.weight) > 0 ? r.weight : null, s: r?.seconds, rir: r?.rir }, SERIE));
  const blocFait = (e) => bloc({ name: e?.name, variant: e?.variant, kind: e?.kind, sets: liste(e?.setRows).map((r) => ({ done: serieFaite(r) })) });
  const minutesDe = (log) => { const d = nombre(log?.details?.duration) ?? nombre(log?.details?.val2); return d > 0 ? d : log?.unit === "min" ? nombre(log.val) : log?.unit === "h" ? nombre(log.val) * 60 : null; };

  /** Chaque exercice du journal rejoint le bloc qui porte son nom, une seule fois ; de deux blocs du même nom, celui qui a été fait.
      @returns {any[][][]} par partie, par bloc, puis ce qui n'a trouvé aucun bloc */
  function associer(parts, exercices) {
    const lies = parts.map((p) => liste(p.blocks).map(() => [])), autres = [];
    let places = parts.flatMap((p, k) => liste(p.blocks).map((b, i) => ({ k, i, nom: cle(b.name), fait: b.sets.some((s) => s.done), effort: b.kind === "effort" }))).filter((x) => !x.effort);
    for (const e of exercices) {
      const memes = places.filter((x) => x.nom === cle(e?.name)), la = memes.find((x) => x.fait) || memes[0];
      if (!la) { autres.push(e); continue; }
      places = places.filter((x) => x !== la);
      lies[la.k][la.i].push(e);
    }
    return [...lies, [autres]];
  }
  /** Le prévu vient de la structure, le fait des exercices de la séance : une correction se voit sans rien recopier. */
  function lire(log) {
    const d = log?.details || {}, exercices = liste(d.exercises), gardee = nettoyer(d.structure);
    if (!gardee) {
      const done = { min: minutesDe(log), km: log?.unit === "km" ? log.val : null, m: log?.unit === "m" ? log.val : null };
      const seule = partie({ sport: log?.sport, done, blocks: exercices.map(blocFait) });
      return { v: VERSION, parts: seule ? [seule] : [] };
    }
    const lies = associer(gardee.parts, exercices), autres = /** @type {any[]} */ (lies.pop()[0]).map(blocFait).filter(Boolean);
    const parts = gardee.parts.map((p, k) => (p.blocks ? { ...p, blocks: p.blocks.map((b, i) => {
      if (b.kind === "effort") return b;
      const faites = liste(lies[k][i][0]?.setRows).map(serieFaite), rangs = b.sets.flatMap((s, j) => (s.done ? [j] : []));
      // Une série sautée garde sa place : le journal n'écrit que les séries faites. Leur nombre a changé depuis ? L'ordre décide.
      const faite = rangs.length === faites.length ? (j) => faites[rangs.indexOf(j)] : (j) => faites[j];
      const sets = Array.from({ length: Math.max(b.sets.length, faites.length) }, (_, j) => serie({ plan: b.sets[j]?.plan, done: faite(j) })).filter(Boolean);
      return sets.length ? { ...b, sets } : null;
    }).filter(Boolean) } : p));
    if (autres.length) {
      const i = Math.max(0, parts.map((p) => Boolean(p.blocks)).lastIndexOf(true));
      parts[i] = { ...parts[i], blocks: [...liste(parts[i].blocks), ...autres] };
    }
    return { ...gardee, parts };
  }
  const series = (s) => liste(s?.parts).flatMap((p) => liste(p.blocks).flatMap((b) => b.sets));
  const aUnPlan = (s) => liste(s?.parts).some((p) => p.plan) || series(s).some((x) => x.plan);
  const estCombinee = (log) => liste(log?.details?.structure?.parts).filter((p) => p?.sport !== TRANSITION).length > 1;

  /** Prévu et fait, comptés à part. */
  function bilan(s) {
    const b = { prevues: 0, faites: 0, reps: 0, kilos: 0, repsPrevues: 0, kilosPrevus: 0 };
    for (const { plan, done } of series(s)) {
      if (plan) { b.prevues++; b.repsPrevues += plan.reps || 0; b.kilosPrevus += (plan.reps || 0) * (plan.kg || 0); }
      if (done) { b.faites++; b.reps += done.reps || 0; b.kilos += (done.reps || 0) * (done.kg || 0); }
    }
    return { ...b, kilos: arrondi(b.kilos), kilosPrevus: arrondi(b.kilosPrevus) };
  }
  const compter = (s) => ({
    parties: liste(s?.parts).filter((p) => p.sport !== TRANSITION).length, exercices: liste(s?.parts).reduce((n, p) => n + liste(p.blocks).length, 0), series: series(s).length,
    min: arrondi(liste(s?.parts).reduce((n, p) => n + ((p.done || p.plan)?.min || 0), 0)),
  });
  /** Les séries pareilles qui se suivent : 3 × 8 à 60 kg, puis 2 × 6 à 70 kg. */
  function groupes(b) {
    const sortie = [];
    for (const s of liste(b?.sets)) {
      const { rir: _, ...plan } = s.plan || s.done || {}, avant = sortie[sortie.length - 1];
      if (avant && JSON.stringify(avant.plan) === JSON.stringify(plan)) avant.n++; else sortie.push({ n: 1, plan });
    }
    return sortie;
  }

  /* ---------- La saisie ---------- */
  const SAISIE = { weight: "", reps: "", rir: "", seconds: "" };
  /** Les exercices d'une partie, prêts à être notés : la cible est à côté, les cases sont vides. */
  const versSaisie = (p) => liste(p?.blocks).filter((b) => b.kind !== "effort").map((b) => ({
    name: b.name, variant: b.variant || "", kind: b.kind || "weighted", ...(b.ex ? { ex: b.ex } : {}), ...(b.rest !== undefined ? { repos: b.rest } : {}),
    sets: b.sets.map((s) => ({ ...SAISIE, ...(s.plan ? { prevu: copie(s.plan) } : {}) })),
  }));
  function blocSaisi(e) {
    const tenu = e.kind === "hold";
    return bloc({ ex: e.ex, name: e.name, variant: e.variant, kind: e.kind || "weighted", rest: e.repos, swap: e.remplace, sets: liste(e.sets).map((s) => ({
      plan: s.prevu, done: { reps: tenu ? null : s.reps, kg: nombre(s.weight) > 0 ? s.weight : null, s: tenu ? s.seconds : null, rir: tenu ? null : s.rir },
    })) });
  }
  /** Ce que la saisie garde en plus de la séance. null : ni cible ni autre partie, la séance se lit déjà toute seule.
      parties : celles d'une séance combinée, { sport, done, plan, efforts }. Un exercice dit la sienne avec « partie ». */
  function deSaisie({ sport, exercices = [], parties = null, plan = null, efforts = [], origine = "" }) {
    const plusieurs = liste(parties).length > 1, seule = plusieurs ? null : liste(parties)[0], blocsDe = (k) => liste(exercices).filter((e) => !plusieurs || (e.partie || 0) === k).map(blocSaisi);
    const parts = plusieurs ? parties.map((p, k) => ({ sport: p.sport, plan: p.plan, done: p.done, blocks: [...blocsDe(k), ...liste(p.efforts)] })).filter((p) => p.sport !== TRANSITION || p.plan || p.done) : seule ? [{ sport: seule.sport, plan: seule.plan, done: seule.done, blocks: [...blocsDe(0), ...liste(seule.efforts)] }] : [{ sport, plan, blocks: [...blocsDe(0), ...liste(efforts)] }];
    const s = nettoyer({ v: VERSION, ...(origine ? { from: origine } : {}), parts });
    return s && (plusieurs || aUnPlan(s)) ? s : null;
  }
  /** Seulement des cibles : ce qui était prévu, sinon ce qui a été fait. Ni ressenti, ni remplacement d'un jour. */
  function enModele(s) {
    return nettoyer({ v: VERSION, parts: liste(s?.parts).map((p) => ({ sport: p.sport, plan: p.plan || p.done, blocks: liste(p.blocks).map(({ swap: _, ...b }) => ({ ...b, sets: b.sets.map((x) => ({ plan: x.plan || x.done })) })) })) });
  }

  /* ---------- Une séance combinée ---------- */
  /** La durée et la distance de l'ensemble, transitions comprises. */
  const total = (parts) => liste(parts).reduce((t, { done = {} }) => ({ min: arrondi(t.min + (done?.min || 0)), km: arrondi(t.km + (done?.km || 0) + (done?.m || 0) / 1000, 3) }), { min: 0, km: 0 });
  const NAGE = /swim/, VELO = /^(?:cycling|gravel|mountain_bike|cyclocross|para_cycling|handbike|velotaf)/, COURSE = /^(?:running|trail|treadmill|fell_running)/;
  const MULTISPORT = ["triathlon", "duathlon", "aquathlon", "swimrun", "adventure_racing", "modern_pentathlon", "obstacle_course"];
  const genre = (sport) => (sport === TRANSITION ? "" : NAGE.test(sport) && sport !== "swimrun" ? "n" : VELO.test(sport) ? "v" : COURSE.test(sport) ? "c" : "?");
  /** L'épreuve que ces parties racontent, comme à la lecture d'un fichier de montre (js/core/activity-file.js) ; vide sinon. */
  function epreuve(parts) {
    const suite = liste(parts).map((p) => genre(p.sport)).join("");
    return suite === "nvc" ? "triathlon" : suite === "cvc" ? "duathlon" : suite === "nc" || suite === "cnc" ? "aquathlon" : /^(?:(?:nc){2,}n?|(?:cn){2,}c?)$/.test(suite) ? "swimrun" : "";
  }
  /** La ligne du journal d'une séance combinée. Une épreuve compte ses kilomètres ; les autres prennent leur premier sport et des minutes,
      pour ne donner à personne une allure ou une distance qui n'est pas la sienne. choisi : l'épreuve choisie par la personne. */
  function composer(parts, choisi = "") {
    const vraies = liste(parts).filter((p) => p.sport !== TRANSITION), t = total(parts), nom = MULTISPORT.includes(choisi) ? choisi : epreuve(parts), km = nom && t.km > 0;
    const somme = (g, dire) => arrondi(vraies.filter((p) => genre(p.sport) === g).reduce((n, p) => n + dire(p.done || {}), 0), 3), enKm = (d) => (d.km || 0) + (d.m || 0) / 1000;
    const pauses = Math.round(liste(parts).filter((p) => p.sport === TRANSITION).reduce((n, p) => n + (p.done?.min || 0) * 60, 0));
    const extras = nom ? Object.fromEntries(Object.entries({ run_km: somme("c", enKm), bike_km: somme("v", enKm), swim_m: Math.round(somme("n", enKm) * 1000), transitions_s: pauses }).filter(([, v]) => v > 0)) : {};
    return { sport: nom || vraies[0]?.sport || "", val: km ? t.km : t.min, unit: km ? "km" : "min", minutes: t.min, extras };
  }
  const sportsDe = (log) => (estCombinee(log) ? [...new Set(log.details.structure.parts.map((p) => p.sport).filter((x) => x !== TRANSITION))] : [log?.sport]);
  /** Chaque partie comme une séance de son sport, pour les analyses. Le journal, les totaux et les jours lisent la séance entière. Son total
      a été corrigé depuis ? Chaque partie en garde sa part : les analyses ne comptent jamais plus que le journal. */
  function enSeances(log) {
    if (!estCombinee(log)) return [log];
    const s = lire(log), lies = associer(s.parts, liste(log.details.exercises)), dit = total(s.parts);
    const part = (vrai, somme) => (vrai > 0 && somme > 0 && Math.abs(vrai - somme) > 0.05 ? vrai / somme : 1);
    const temps = part(minutesDe(log), dit.min), route = log.unit === "km" && MULTISPORT.includes(log.sport) ? part(Number(log.val), dit.km) : 1;
    const ramener = (d = {}) => ({ min: arrondi((d.min || 0) * temps), km: arrondi((d.km || 0) * route, 3), m: Math.round((d.m || 0) * route) });
    return s.parts.flatMap((p, k) => {
      if (p.sport === TRANSITION) return [];
      const f = ramener(p.done), [val, unit] = f.km ? [f.km, "km"] : f.m ? [f.m, "m"] : [f.min || 0, "min"], exercises = lies[k].flat();
      return [{ ...log, id: `${log.id || log.client_event_id || ""}#${k}`, partieDe: log.id || log.client_event_id || "", sport: p.sport, val, unit, xp: 0,
        details: { ...(f.min ? { duration: f.min, val2: f.min } : {}), val1: val, ...(unit === "min" ? { unitOverride: "min" } : {}), ...(exercises.length ? { exercises } : {}), extras: {}, timezone: log.details.timezone, client_event_id: log.client_event_id || log.details.client_event_id } }];
    });
  }
  /** Le journal où chaque partie d'une séance combinée devient une séance de son sport. Un triathlon garde aussi sa ligne ; une séance
      nommée d'après sa première partie se lit partie par partie. Pour les analyses qui rangent par sport, jamais pour un total. */
  const detailler = (logs) => liste(logs).flatMap((l) => {
    if (!estCombinee(l)) return [l];
    const parties = enSeances(l);
    return parties.some((p) => p.sport === l.sport) ? parties : [l, ...parties];
  });
  /** Le journal où chaque minute compte dans un seul sport : une épreuve garde les siennes, les transitions vont au premier sport. */
  const partager = (logs) => liste(logs).flatMap((l) => {
    if (!estCombinee(l)) return [l];
    const parties = enSeances(l);
    if (!parties.some((p) => p.sport === l.sport)) return [l];
    const reste = arrondi((minutesDe(l) || 0) - parties.reduce((n, p) => n + (p.details.duration || 0), 0));
    return parties.map((p, k) => (k || !(reste > 0) ? p : { ...p, ...(p.unit === "min" ? { val: arrondi(p.val + reste) } : {}), details: { ...p.details, duration: arrondi((p.details.duration || 0) + reste), val2: arrondi((p.details.duration || 0) + reste) } }));
  });
  /** Les séances d'un sport, celles qui se trouvent dans une séance combinée comprises. Sans sport : le journal tel quel, sans aucune partie. */
  const duSport = (logs, sport) => (sport ? detailler(logs).filter((l) => l.sport === sport) : liste(logs));

  const api = { VERSION, TRANSITION, MAX, GENRES, cle, valide, nettoyer, lire, aUnPlan, estCombinee, bilan, compter, groupes, versSaisie, deSaisie, enModele, total, epreuve, composer, sportsDe, enSeances, detailler, partager, duSport, MULTISPORT };
  root.TitanStructure = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
