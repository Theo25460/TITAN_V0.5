/* TITAN · Les faits derrière l'écran Statistiques, les mêmes sur le site et dans l'application.
   Une période, un sport (ou tous), et jusqu'à trois réponses : de quoi tracer une courbe et écrire une phrase. Aucune formule ici :
   les sommes viennent de TitanProgress et de TitanCareer, les tendances de TitanQuestions et de TitanProgression, la grille de
   TitanProgram. Ce module n'écrit aucune phrase : le site parle français, l'application trois langues.

   Réponse : { id, forme, mesure, valeurs (une par tranche ou par séance), reperes, moyenne, tendance: { sens, recent, avant } | null }
   Une valeur absente est null, jamais zéro, quand rien n'a été mesuré. */
(function (root) {
  "use strict";
  const F = () => root.TitanFormat;
  const P = () => root.TitanProgress;
  const Q = () => root.TitanQuestions;
  const G = () => root.TitanProgression;
  const S = () => root.TitanSports;
  const I = () => root.TitanInsights;
  // N2 : une séance combinée se lit partie par partie (js/core/structure.js). Sans ce module, le journal est lu tel quel.
  const duSport_ = (logs, sport) => root.TitanStructure?.duSport(logs, sport) ?? logs.filter((l) => !sport || l.sport === sport);
  const sportsDe = (l) => root.TitanStructure?.sportsDe(l) ?? [l.sport];

  const PERIODES = ["4s", "3m", "6m", "1a", "tout"];
  const SEMAINES = { "4s": 4, "3m": 12, "6m": 26 };
  const SEUIL = 3; // séances du sport choisi avant de tracer une première courbe
  const POINTS = 16; // au-delà, une ligne se lit par tranche et non par séance
  const LIGNES = 4; // sports montrés dans le programme
  const REPERES = 20; // sorties essayées comme repère d'une courbe d'allure
  const FENETRE = 26; // semaines que TitanProgram sait dessiner
  const JOUR = 86400000;

  /** L'heure de la séance là où elle a été faite (js/training-store.js) : elle se compare aux jours et aux semaines du calendrier. */
  const quand = (l) => root.TitanTraining.at(l).getTime();
  const nombre = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  const arrondi = (v, d = 1) => (v === null || v === undefined ? null : Math.round(v * 10 ** d) / 10 ** d);
  const somme = (xs) => xs.reduce((a, b) => a + b, 0);
  const minutes = (l) => P().minutesOf(l).minutes || 0;
  const km = (l) => (l.unit === "km" && nombre(l.val) > 0 && !l.details?.extras?.distance_unknown ? Number(l.val) : 0);
  const metres = (l) => (l.unit === "m" && nombre(l.val) > 0 && !l.details?.extras?.distance_unknown ? Number(l.val) : 0);
  /** Les minutes d'une séance sans durée notée : une estimation, que l'écran annonce. */
  const estimee = (l) => { const m = P().minutesOf(l); return m.estimated ? m.minutes || 0 : 0; };
  const charge = (l) => somme([...G().exercisesOf(l).values()].map((e) => (e.loaded ? e.volume : 0)));
  const ressenti = (l) => nombre(l.details?.bio?.rpe ?? l.details?.rpe);

  /** Les tranches de la période, la plus ancienne d'abord. « Depuis le début » suit l'âge du carnet : semaines, mois, puis années. */
  function decoupe(periode, logs, now) {
    const debutMois = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1), out = [];
    const premier = logs.length ? new Date(Math.min(...logs.map(quand))) : now;
    const lundi = F().weekStart(now);
    let pas = "semaine", nb = SEMAINES[periode];
    if (periode === "1a") { pas = "mois"; nb = 12; }
    if (periode === "tout") {
      const sem = Math.round((lundi.getTime() - F().weekStart(premier).getTime()) / (7 * JOUR)) + 1;
      const mois = (now.getFullYear() - premier.getFullYear()) * 12 + now.getMonth() - premier.getMonth() + 1;
      if (sem <= FENETRE) nb = Math.max(4, sem);
      else if (mois <= 36) { pas = "mois"; nb = mois; }
      else { pas = "annee"; nb = now.getFullYear() - premier.getFullYear() + 1; }
    }
    for (let k = nb - 1; k >= 0; k--) {
      const debut = pas === "semaine" ? F().addDays(lundi, -7 * k) : pas === "mois" ? debutMois(now, -k) : new Date(now.getFullYear() - k, 0, 1);
      const fin = pas === "semaine" ? F().addDays(debut, 7) : pas === "mois" ? debutMois(debut, 1) : new Date(debut.getFullYear() + 1, 0, 1);
      out.push({ debut, fin, enCours: k === 0 });
    }
    return { pas, tranches: out };
  }

  const dans = (logs, t) => logs.filter((l) => quand(l) >= t.debut.getTime() && quand(l) < t.fin.getTime());

  /** Une somme par tranche. La tendance est celle des questions : quatre semaines complètes contre les quatre d'avant. */
  function volume(id, mesure, logs, valeurDe, { tranches, pas }, periode, tous, now) {
    const valeurs = tranches.map((t) => arrondi(somme(dans(logs, t).map(valeurDe)), mesure === "km" ? 1 : 0));
    // Les tranches d'avant la première séance du sport ne sont pas des semaines à zéro : il n'y avait pas encore de carnet.
    const premiere = tous.length ? Math.min(...tous.map(quand)) : Infinity;
    const completes = tranches.flatMap((t, k) => (!t.enCours && t.fin.getTime() > premiere ? [valeurs[k]] : []));
    let tendance = null;
    if (periode === "3m" || periode === "6m") {
      const serie = tranches.map((t, k) => ({ minutes: valeurs[k], sessions: dans(logs, t).length, current: t.enCours, apres: t.fin.getTime() > premiere })).filter((t) => t.apres);
      const v = Q().volumeTrend(serie);
      if (v && v.direction !== "new") tendance = { sens: { up: "plus", down: "moins", stable: "pareil" }[v.direction], recent: v.recent, avant: v.before };
      // Deux moyennes différentes arrondies au même kilomètre : la même règle, lue au dixième, pour que la phrase dise ce qui change.
      if (tendance && mesure === "km" && tendance.sens !== "pareil" && v.recent === v.before) {
        const dixiemes = Q().volumeTrend(serie.map((t) => ({ ...t, minutes: t.minutes * 10 })));
        Object.assign(tendance, { recent: dixiemes.recent / 10, avant: dixiemes.before / 10 });
      }
    }
    return { id, forme: "barres", mesure, valeurs, moyenne: tendance ? tendance.recent : completes.length ? arrondi(somme(completes) / completes.length, mesure === "km" ? 1 : 0) : null, tendance };
  }

  /** Une ligne : un point par séance, ou un par tranche quand il y en a trop. resume : comment lire une tranche (médiane ou meilleur). */
  function ligne(base, points, decoupage, resume) {
    const tries = points.slice().sort((a, b) => a.t - b.t);
    const parTranche = tries.length > POINTS || base.id === "cotation" || base.id === "ressenti";
    const lus = !parTranche ? tries : decoupage.tranches.flatMap((t) => {
      const ici = tries.filter((p) => p.t >= t.debut.getTime() && p.t < t.fin.getTime());
      if (!ici.length) return [];
      const v = resume(ici.map((p) => p.v));
      return [{ t: t.debut.getTime(), v, texte: ici.find((p) => p.v === v)?.texte }];
    });
    return { forme: "ligne", inverse: false, ...base, par: parTranche ? decoupage.pas : "seance", valeurs: lus.map((p) => arrondi(p.v, 3)), dates: lus.map((p) => new Date(p.t)), textes: lus.map((p) => p.texte ?? null), seances: tries.length };
  }

  const SENS = { better: "mieux", worse: "moins", stable: "pareil", neutral: "pareil" };
  function tendanceDe(logs, sport, decoupage, now) {
    const semaines = Math.max(4, Math.min(52, Math.round((now.getTime() - decoupage.tranches[0].debut.getTime()) / (7 * JOUR))));
    const t = G().disciplines(logs, { now, weeks: semaines }).find((d) => d.sport === sport)?.trend;
    return t?.enough ? { sens: SENS[t.direction] || "pareil", recent: t.after, avant: t.before, recentTexte: t.afterDisplay ?? null, avantTexte: t.beforeDisplay ?? null } : null;
  }

  /** Allure ou vitesse, sur les seules sorties que la règle de comparaison rapproche. Le repère est la dernière sortie qui ressemble
      à deux autres : une sortie longue, seule de son espèce, ne fait pas disparaître la courbe des sorties habituelles. */
  function allure(logs, sport, decoupage, now) {
    const mesurees = logs.map((l) => ({ l, f: G().figureOf(l) })).filter((p) => p.f && p.f.kind !== "duration").sort((a, b) => quand(b.l) - quand(a.l));
    const candidates = mesurees.map((p) => p.l);
    let points = [];
    for (const repere of mesurees.slice(0, REPERES)) {
      const gardees = new Set([repere.l, ...(G().comparables(repere.l, candidates)?.retained || []).map((r) => r.log)]);
      if (gardees.size > points.length) points = mesurees.filter((p) => gardees.has(p.l));
      if (points.length > 2) break;
    }
    if (points.length < 2) return null;
    const tailles = points.map((p) => p.f.size), f = points[0].f;
    return ligne({ id: "allure", mesure: f.unit, inverse: f.better === "lower", de: Math.min(...tailles), a: Math.max(...tailles), tendance: tendanceDe(points.map((p) => p.l), sport, decoupage, now) }, points.map((p) => ({ t: quand(p.l), v: p.f.value })), decoupage, Q().median);
  }

  /** La charge la plus lourde de l'exercice le plus fait. Un exercice au poids du corps se lit en répétitions, à part. */
  function force(logs, sport, decoupage, now) {
    const series = new Map();
    for (const l of logs) for (const e of G().exercisesOf(l).values()) {
      const cle = `${e.key}|${e.loaded ? "kg" : "reps"}`;
      if (!series.has(cle)) series.set(cle, { cle: e.key, nom: e.name, variante: e.variant, charge: e.loaded, points: [], seances: [] });
      const s = series.get(cle);
      s.points.push({ t: quand(l), v: e.loaded ? e.topWeight : e.reps });
      s.seances.push(l);
    }
    const s = [...series.values()].sort((a, b) => b.points.length - a.points.length)[0];
    if (!s || s.points.length < 2) return null;
    // La tendance se lit sur ce seul exercice : la règle commune, elle, suit le plus fait de sa propre fenêtre, qui peut en être un autre.
    const seul = s.seances.map((l) => ({ ...l, details: { ...l.details, exercises: l.details.exercises.filter((ex) => I().exerciseKey(ex) === s.cle) } }));
    return ligne({ id: "charge", mesure: s.charge ? "kg" : "reps", nom: s.nom, variante: s.variante || null, tendance: tendanceDe(seul, sport, decoupage, now) }, s.points, decoupage, (xs) => Math.max(...xs));
  }

  /** La meilleure cotation réussie, dans l'échelle et la discipline les plus utilisées : jamais deux échelles mêlées. La phrase dit la plus
      haute de la période ; elle « monte » quand elle a été atteinte pour la première fois dans la seconde moitié. */
  function cotation(logs, decoupage, now) {
    const parEchelle = new Map();
    for (const l of logs) {
      const f = G().figureOf(l);
      if (f?.kind !== "grade") continue;
      if (!parEchelle.has(f.context)) parEchelle.set(f.context, []);
      parEchelle.get(f.context).push({ t: quand(l), v: f.value, texte: f.display });
    }
    const [contexte, points] = [...parEchelle.entries()].sort((a, b) => b[1].length - a[1].length)[0] || [];
    if (!points || points.length < 2) return null;
    const r = ligne({ id: "cotation", mesure: "cotation", echelle: contexte.split("|")[0] }, points, decoupage, (xs) => Math.max(...xs));
    const haut = points.reduce((a, b) => (b.v > a.v || (b.v === a.v && b.t < a.t) ? b : a));
    const avant = points.filter((p) => p.t < haut.t).reduce((a, b) => (!a || b.v > a.v ? b : a), null);
    const milieu = (decoupage.tranches[0].debut.getTime() + now.getTime()) / 2, monte = !!avant && haut.t >= milieu;
    return { ...r, tendance: r.valeurs.length > 1 ? { sens: monte ? "mieux" : "pareil", recent: haut.v, avant: monte ? avant.v : haut.v, recentTexte: haut.texte, avantTexte: monte ? avant.texte : haut.texte } : null };
  }

  function effortRessenti(logs, decoupage) {
    const points = logs.flatMap((l) => (ressenti(l) === null ? [] : [{ t: quand(l), v: ressenti(l) }]));
    if (points.length < 2) return null;
    const r = ligne({ id: "ressenti", mesure: "sur10", tendance: null }, points, decoupage, Q().median);
    return r.valeurs.length > 1 ? r : null;
  }

  /** Une ligne par sport, une colonne par semaine : combien de semaines chacun a été tenu. Vingt-six semaines au plus, et aucune d'avant la
      première séance du carnet. dernieres : la période est plus longue que ce que la grille montre. */
  function programme(logs, sport, decoupage, now, premiere) {
    const semaines = decoupage.pas === "semaine" ? Math.min(FENETRE, decoupage.tranches.length) : FENETRE;
    const vecues = Math.round((F().weekStart(now).getTime() - F().weekStart(new Date(premiere)).getTime()) / (7 * JOUR)) + 1, sur = Math.max(1, Math.min(semaines, vecues));
    const options = { weeks: semaines, now, maxRows: 99, minutesOf: minutes, familyOf: S().familyOf, labelOf: S().label };
    const grille = root.TitanProgram.span(logs, options);
    if (!grille.rows.length) return null;
    const lignes = grille.rows.map((r) => ({ sport: r.sport, nom: r.label, famille: r.family, forces: r.cells.map((c) => c?.level || 0), actives: r.cells.filter(Boolean).length, sur, minutes: r.minutes, seances: r.sessions }));
    const mien = lignes.find((l) => l.sport === sport);
    const autre = sport ? lignes.filter((l) => l.sport !== sport).sort((a, b) => b.actives - a.actives || b.minutes - a.minutes)[0] || null : null;
    const montrees = mien ? [mien, ...lignes.filter((l) => l !== mien)] : lignes;
    return { id: "programme", forme: "programme", semaines, dernieres: decoupage.pas !== "semaine" && vecues > semaines, lignes: montrees.slice(0, LIGNES), autres: Math.max(0, montrees.length - LIGNES), autre, debuts: grille.columns.map((c) => c.key) };
  }

  /** Les tranches d'avant la première séance ne sont pas des semaines manquées : elles ne comptent pas. */
  function regularite(logs, { tranches, pas }, premiere) {
    const parTranche = tranches.map((t) => dans(logs, t)), actives = parTranche.filter((x) => x.length).length;
    return { id: "regularite", forme: "crete", mesure: "min", pas, valeurs: parTranche.map((x) => Math.round(somme(x.map(minutes)))), actives, sur: tranches.filter((t) => t.fin.getTime() > premiere).length };
  }

  function tempsParSport(logs, decoupage, now) {
    const jours = (now.getTime() - decoupage.tranches[0].debut.getTime()) / JOUR;
    const f = Q().familyShare(root.TitanStructure?.partager(logs) ?? logs, { now, days: jours });
    if (!f.total) return null;
    return { id: "temps", forme: "parts", mesure: "min", total: f.total, parts: f.sports.map((s) => ({ sport: s.sport, nom: s.label, famille: S().familyOf(s.sport), minutes: Math.round(s.minutes), seances: s.sessions, part: s.minutes / f.total })) };
  }

  /** Les totaux de la période. Ils viennent du module Carrière, sur les seules séances choisies. Le temps est la somme que tracent les
      courbes, estimations comprises (`estimees` dit combien) ; une estimation n'est jamais la plus longue séance. */
  function totaux(logs, now) {
    const c = root.TitanCareer.build(logs, { now, range: "all" });
    const longues = logs.map(km).filter((v) => v > 0);
    return {
      seances: c.totals.sessions, minutes: Math.round(somme(logs.map(minutes))), jours: c.totals.activeDays, sports: c.totals.sports,
      km: arrondi(c.distance.footKm + c.distance.bikeKm + c.distance.otherKm), metres: c.distance.swimMeters, denivele: c.elevation.meters,
      plusLongue: longues.length ? arrondi(Math.max(...longues), 2) : 0, plusLongTemps: Math.round(Math.max(0, ...logs.map((l) => (estimee(l) ? 0 : minutes(l))))),
      series: c.strength.sets, volume: c.strength.volumeKg, chargeMax: c.strength.heaviestKg,
    };
  }

  /** Les sports du carnet, le plus pratiqué d'abord. */
  function sports(logs, now = new Date()) {
    const par = new Map();
    for (const l of P().activeLogs(logs, now)) for (const sport of sportsDe(l)) par.set(sport, (par.get(sport) || 0) + 1);
    return [...par.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([sport, seances]) => ({ sport, seances, nom: S().label(sport), famille: S().familyOf(sport), forme: S().formOf(sport) }));
  }

  /** F6 : la réponse à « est-ce que je progresse ? », lue par js/core/repere.js sur un an, quelle que soit la période choisie. Une courbe,
      les derniers résultats, ou ce qui manque pour répondre. entiere : dire aussi ce qui manque. null : ce sport n'a rien à comparer. */
  function repereDe(logs, sport, now, entiere) {
    const x = root.TitanRepere?.pour(sport, logs, { now });
    if (!x || x.etat === "absent" || x.etat === "sans") return null;
    const base = { id: "repere", repere: x };
    if (x.mesure === "matchs" && x.derniers.length) return { ...base, forme: "bilan", resultats: x.derniers, dates: x.dates.map((t) => new Date(t)) };
    if (x.etat === "manque") return entiere ? { ...base, forme: "mot" } : null;
    const sens = { progresse: "mieux", baisse: "moins", stable: "pareil" }[x.etat];
    return { ...base, forme: "ligne", mesure: x.unite, par: "seance", inverse: x.sens < 0, dates: x.points.map((p) => new Date(p.t)), valeurs: x.points.map((p) => p.v), textes: x.points.map((p) => p.texte || null),
      tendance: { sens, recent: x.recent, avant: x.avant, recentTexte: x.recentTexte || null, avantTexte: x.avantTexte || null } };
  }

  /** @param {any[]} logs @param {{ sport?: string | null, periode?: string, now?: Date }} [options] */
  function construire(logs, { sport = null, periode = "3m", now = new Date() } = {}) {
    const p = PERIODES.includes(periode) ? periode : "3m";
    const tous = P().activeLogs(logs, now), duSport = duSport_(tous, sport);
    const decoupage = decoupe(p, duSport, now), debut = decoupage.tranches[0].debut.getTime();
    const ici = duSport.filter((l) => quand(l) >= debut), forme = sport ? S().formOf(sport) : null;
    const base = { sport: sport || null, forme, famille: sport ? S().familyOf(sport) : null, periode: p, pas: decoupage.pas, tranches: decoupage.tranches, seances: ici.length, manque: Math.max(0, SEUIL - duSport.length), periodeVide: duSport.length >= SEUIL && !ici.length, totaux: totaux(ici, now), estimees: Math.round(somme(ici.map(estimee))), reponses: [] };
    // Trop tôt pour une courbe : les premières séances, une par une, avec leur vraie durée.
    if (base.manque) return { ...base, premieres: ici.slice().sort((a, b) => quand(a) - quand(b)).map((l) => ({ date: new Date(l.date), minutes: Math.round(minutes(l)) })) };
    if (base.periodeVide) return base;
    const sommes = (id, mesure, de) => volume(id, mesure, ici, de, decoupage, p, duSport, now);
    const dansLaPeriode = tous.filter((l) => quand(l) >= debut), premiere = Math.min(...tous.map(quand));
    /** @type {any[]} */
    let reponses;
    if (!sport) reponses = [regularite(ici, decoupage, premiere), tempsParSport(ici, decoupage, now)];
    else if (forme === "strength" || forme === "bodyweight") reponses = [force(ici, sport, decoupage, now), ici.some((l) => charge(l) > 0) ? sommes("volume", "kg", charge) : sommes("temps", "min", minutes)];
    else if (forme === "climbing") reponses = [cotation(ici, decoupage, now), sommes("temps", "min", minutes)];
    else if (forme === "distance" && ici.some((l) => km(l) > 0)) reponses = [sommes("volume", "km", km), allure(ici, sport, decoupage, now)];
    else if (forme === "swim" && ici.some((l) => metres(l) > 0)) reponses = [sommes("volume", "m", metres), allure(ici, sport, decoupage, now)];
    else reponses = [sommes("temps", "min", minutes), effortRessenti(ici, decoupage)];
    // Une seule réponse sur les progrès : l'allure, la charge ou la cotation quand elles existent, sinon le repère du sport.
    const repere = sport && !reponses.some((r) => r && ["allure", "charge", "cotation"].includes(r.id)) ? repereDe(duSport, sport, now, forme === "practice") : null;
    base.reponses = [repere, ...reponses, programme(root.TitanStructure?.partager(dansLaPeriode) ?? dansLaPeriode, sport, decoupage, now, premiere)].filter(Boolean);
    return base;
  }

  /** ABO-04 : les dernières semaines entières face à autant d'avant, comme « Comparer » (titan_compare_periods, qui décide aussi de 4, 12 ou
      26). Les totaux sont ceux de l'écran, sur les mêmes séances. null : une autre période, ou un carnet commencé après.
      @param {any[]} logs @param {{ sport?: string | null, periode?: string, now?: Date }} [options] */
  function comparaison(logs, { sport = null, periode = "3m", now = new Date() } = {}) {
    const semaines = SEMAINES[periode], lundi = F().weekStart(now);
    if (!semaines) return null;
    const siens = duSport_(P().activeLogs(logs, now), sport), milieu = F().addDays(lundi, -7 * semaines), debut = F().addDays(milieu, -7 * semaines);
    if (!siens.some((l) => quand(l) < milieu.getTime())) return null;
    return { semaines, debut, recent: totaux(dans(siens, { debut: milieu, fin: lundi }), now), avant: totaux(dans(siens, { debut, fin: milieu }), now) };
  }

  /* ---------- Records ----------
     Les valeurs et leurs règles sont celles de TitanInsights.records. Ici : ce que chacune a battu, et quand. */
  const DISTANCES_ATTENDUES = [5, 10]; // les premières de la liste
  const RANG = { mesure: 0, time: 0, distance: 1, elevation: 2, strength: 0, climbing: 0, duration: 9 };

  /** Chaque fois qu'un record est tombé, la plus ancienne d'abord. Une séance se lit seule, puis se compare au meilleur d'avant (TitanInsights.beats). */
  function suites(logs, sport, now) {
    const par = new Map(), boucles = I().distances?.(logs);
    for (const l of logs.slice().sort((a, b) => quand(a) - quand(b))) for (const r of I().records([l], sport, now.getTime(), { boucles })) {
      const suite = par.get(r.id) || [], meilleur = suite.at(-1);
      if (meilleur && !I().beats(r, { ...r, value: meilleur.valeur, log: meilleur.log })) continue;
      suite.push({ valeur: r.value, points: I().points(r), date: new Date(l.date), log: l });
      par.set(r.id, suite);
    }
    return par;
  }

  /** Les records d'un sport : { liste, dernier, connues }. `connues` : sans les distances qui ne parlent qu'à la personne (une boucle refaite), pour l'écran Records. La date et la séance sont celles du jour où la marque est tombée, pas de la dernière à l'égaler. gain est un nombre strictement positif dans l'unité du record, ou null.
      @param {any[]} logs @param {{ sport: string, now?: Date }} options */
  function records(logs, { sport, now = new Date() }) {
    const siens = duSport_(P().activeLogs(logs, now), sport), par = suites(siens, sport, now);
    const liste = I().records(siens, sport, now.getTime()).map((r) => {
      const suite = par.get(r.id) || [], prise = suite.at(-1) || { date: new Date(r.log.date), log: r.log }, avant = suite.at(-2) || null, ecart = avant && r.kind !== "climbing" ? arrondi(Math.abs(Number(r.value) - Number(avant.valeur)), 4) : null;
      return { id: r.id, kind: r.kind, sport: r.sport, nom: r.label, km: r.kind === "time" ? Number(r.id.split(":")[2]) : null, unite: r.unit, valeur: r.value, contexte: r.context, log: prise.log, date: prise.date, avant, gain: ecart > 0 ? ecart : null, suite, ...(r.kind === "mesure" ? { sens: r.sens, mesure: r.mesure, conditions: r.conditions } : {}), ...(r.perso ? { perso: true } : {}) };
    });
    const rang = (r) => RANG[r.kind] + (r.km ? (DISTANCES_ATTENDUES.includes(r.km) ? 0 : 0.5) + r.km / 1000 : 0);
    liste.sort((a, b) => rang(a) - rang(b) || (b.date?.getTime() || 0) - (a.date?.getTime() || 0) || (a.id < b.id ? -1 : 1));
    const boucle = (r) => r.kind === "time" && r.perso;
    // En grand, seulement une marque qui compte (F39) : une distance connue, la plus longue sortie, une charge, une cotation. Un mètre de plus ou une boucle à soi reste une rangée ou une page.
    const battus = liste.filter((r) => !["duration", "elevation"].includes(r.kind) && !boucle(r) && r.avant).sort((a, b) => b.date.getTime() - a.date.getTime());
    return { liste, dernier: battus[0] || null, connues: liste.filter((r) => !boucle(r)) };
  }

  /** Les records qui se fêtent, pour le signe d'une rangée comme pour la fiche d'une séance : une marque qui en bat une autre, ou un premier temps,
      une première charge, une première cotation. Ni une première distance, ni un premier dénivelé, ni la durée. Chacun porte la séance où il est tombé. */
  const marques = (logs, options) => records(logs, options).liste.filter((r) => r.log && r.kind !== "duration" && (r.avant || (!r.perso && !["distance", "elevation", "mesure"].includes(r.kind))));

  /* ---------- Une séance face aux siennes ----------
     La sélection est celle de TitanProgression.comparables. On ne commente que ce qui progresse ou reste stable : sinon, null. */
  const SERIE_BATTUE = 3; // séances battues de suite avant de dire « la plus rapide depuis »
  const DERNIERES = 5;
  const moment = (r) => new Date(r.date);

  /** @param {any} log @param {any[]} logs @returns {any} */
  function seance(log, logs) {
    const choix = G()?.comparables(log, logs);
    if (!choix?.sample) return null;
    const forme = S().formOf(log.sport);
    if (forme === "strength" || forme === "bodyweight") {
      const gain = (G().compare(log, logs)?.items || []).find((i) => i.id.startsWith("top:") && i.direction === "better");
      if (!gain) return null;
      const siens = [...G().exercisesOf(log).values()].find((e) => `top:${e.key}` === gain.id), plusLourd = gain.current > gain.previous;
      return { id: plusLourd ? "charge" : "repetitions", nom: siens.name, ecart: arrondi(plusLourd ? gain.current - gain.previous : gain.currentReps - gain.previousReps, 2), unite: plusLourd ? "kg" : "reps", depuis: moment(choix.retained[0]) };
    }
    const f = G().figureOf(log), autres = choix.retained.filter((r) => r.figure && r.figure.kind === f.kind);
    if (f.kind === "duration" || !autres.length) return null;
    const mieux = (a, b) => (f.better === "lower" ? a < b : a > b);
    if (f.kind === "grade") {
      const haut = autres.reduce((a, b) => (b.figure.value > a.figure.value ? b : a));
      return mieux(f.value, haut.figure.value) ? { id: "cotation", valeur: f.display, avant: haut.figure.display } : null;
    }
    const arret = autres.findIndex((r) => !mieux(f.value, r.figure.value)), battues = arret < 0 ? autres.length : arret;
    if (battues >= SERIE_BATTUE) return { id: "meilleure", mesure: f.kind, sur: battues, toutes: arret < 0, depuis: moment(arret < 0 ? autres.at(-1) : autres[arret]) };
    const dernieres = autres.slice(0, DERNIERES), repere = Q().median(dernieres.map((r) => r.figure.value)), ecart = Math.abs(f.value - repere);
    if (dernieres.length < 2) return null;
    if (ecart / repere < G().THRESHOLD[f.kind]) return { id: "pareil", sens: "pareil", mesure: f.kind, sur: dernieres.length };
    return mieux(f.value, repere) ? { id: "mieux", sens: "mieux", mesure: f.kind, ecart: arrondi(ecart, 4), unite: f.unit, sur: dernieres.length } : null;
  }

  /* ---------- Les autres mesures ----------
     Une somme par tranche, avec les définitions de TitanCareer (dénivelé, séries) et de TitanTraining (charge = minutes × ressenti). */
  const denivele = (l) => root.TitanCareer.build([l], { range: "all" }).elevation.meters;
  const nbSeries = (l) => root.TitanCareer.build([l], { range: "all" }).strength.sets;
  const MESURES = {
    seances: ["seances", () => 1],
    temps: ["min", minutes],
    distance: ["km", (l) => km(l) + metres(l) / 1000],
    denivele: ["m", denivele],
    charge: ["charge", (l) => root.TitanTraining.load(l) || 0],
    series: ["series", nbSeries],
  };

  /** Une mesure en barres sur la période, ou null si elle n'existe pas. @param {any[]} logs @param {string} id @param {{ sport?: string | null, periode?: string, now?: Date }} [options] */
  function mesure(logs, id, { sport = null, periode = "3m", now = new Date() } = {}) {
    if (!Object.hasOwn(MESURES, id)) return null;
    const p = PERIODES.includes(periode) ? periode : "3m", siens = duSport_(P().activeLogs(logs, now), sport);
    const decoupage = decoupe(p, siens, now), ici = siens.filter((l) => quand(l) >= decoupage.tranches[0].debut.getTime()), [unite, de] = MESURES[id];
    return { ...volume(id, unite, ici, de, decoupage, p, siens, now), pas: decoupage.pas, tranches: decoupage.tranches, estimees: id === "temps" ? Math.round(somme(ici.map(estimee))) : 0 };
  }

  /** Les mesures qui ont au moins une valeur sur la période. */
  const mesures = (logs, options) => Object.keys(MESURES).filter((id) => mesure(logs, id, options).valeurs.some((v) => v > 0));

  const api = { PERIODES, SEUIL, MESURES: Object.keys(MESURES), construire, comparaison, sports, records, marques, seance, mesure, mesures };
  /** @type {any} */ (root).TitanReponses = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
