/* TITAN · La saisie d'une séance structurée (mission N2, écrans HUMAN DESIGN III) : partir d'un modèle, d'une séance prévue ou d'une
   séance combinée, puis dire ce qui était prévu et ce qui a été fait. Le format est dans js/core/structure.js ; la saisie elle-même
   reste dans js/app/seance.js et js/app/seance-vues.js, qui n'appellent ce fichier que s'il y a une structure.
   Une cible n'est jamais une valeur : les cases restent vides tant que la personne ne l'a pas confirmée. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte } = UI;
  const St = () => root.TitanStructure, S_ = () => root.TitanSports, N = () => root.TitanNouvelle, V = () => root.TitanSaisie, F = () => root.TitanFormat;
  const t = (cle, v) => texte(`modeles.${cle}`, v);
  const TRANSITION = "transition";
  /** Les parties d'une épreuve connue, vides : la personne écrit les siennes. */
  const EPREUVES = { triathlon: ["swimming", TRANSITION, "cycling", TRANSITION, "running"], duathlon: ["running", TRANSITION, "cycling", TRANSITION, "running"], aquathlon: ["swimming", TRANSITION, "running"], swimrun: ["running", "swimming", "running"] };
  const DUREE = ["durH", "durM", "durS"], MESURES = [...DUREE, "distance", "meters"], SERIE = { weight: "", reps: "", rir: "", seconds: "" };
  const forme = (sport) => (sport === TRANSITION ? "" : S_().formOf(sport));
  const nom = (sport) => (sport === TRANSITION ? t("transition") : S_().label(sport));
  const num = (v) => { const n = v === null || v === undefined || String(v).trim() === "" ? NaN : Number(String(v).replace(",", ".")); return Number.isFinite(n) ? n : null; };
  const virgule = (v) => (v === null || v === undefined ? "" : String(v).replace(".", ","));
  const enDuree = (min) => { const s = Math.round((Number(min) || 0) * 60); return s > 0 ? { durH: String(Math.floor(s / 3600) || ""), durM: String(Math.floor((s % 3600) / 60)), durS: s % 60 ? String(s % 60) : "" } : { durH: "", durM: "", durS: "" }; };
  const minutes = (p) => { const total = (num(p.durH) || 0) * 60 + (num(p.durM) || 0) + (num(p.durS) || 0) / 60; return total > 0 ? Math.round(total * 100) / 100 : null; };
  const enChamps = (v) => ({ ...enDuree(v?.min), distance: virgule(v?.km), meters: virgule(v?.m) });
  const remplie = (e, s) => (num(e.kind === "hold" ? s.seconds : s.reps) || 0) > 0;
  const estEffort = (b) => b.kind === "effort";

  /* ---------- Ouvrir ---------- */
  const partieVide = (sport, plus = {}) => ({ sport, ...enChamps(null), ...plus });
  const enEffort = (remplir) => ({ sets, ...b }) => ({ ...b, sets: sets.map((x) => ({ plan: x.plan || x.done })), faite: remplir && sets.every((x) => x.done) });
  /** Le début d'une saisie. remplir : ce qui était déjà fait revient dans les cases (une séance refusée que l'on corrige). null : illisible. */
  function depuis(structure, { origine = "", titre = "", remplir = false } = {}) {
    const s = St().nettoyer(structure);
    if (!s) return null;
    const plusieurs = s.parts.length > 1;
    const exercises = s.parts.flatMap((p, k) => {
      const blocs = (p.blocks || []).filter((b) => !estEffort(b));
      return St().versSaisie(p).map((e, i) => ({ ...e, ...(plusieurs ? { partie: k } : {}), ...(remplir && blocs[i].swap ? { remplace: blocs[i].swap } : {}), sets: e.sets.map((x, j) => {
        const d = remplir ? blocs[i].sets[j]?.done : null;
        return d ? { ...x, weight: d.kg ?? "", reps: d.reps ?? "", rir: d.rir ?? "", seconds: d.s ?? "" } : x;
      }) }));
    });
    const efforts = (p) => (p.blocks || []).filter(estEffort).map(enEffort(remplir));
    const commun = { exercises, ...(titre ? { routine: titre } : {}), ...(origine || s.from ? { origine: origine || s.from } : {}) };
    if (!plusieurs) return { sport: s.parts[0].sport, ...commun, prevu: s.parts[0].plan || null, efforts: efforts(s.parts[0]) };
    const parties = s.parts.map((p) => ({ sport: p.sport, ...enChamps(remplir ? p.done : null), ...(p.plan ? { plan: p.plan } : {}), efforts: efforts(p) }));
    return suivre({ ...commun, parties, epreuve: St().epreuve(parties) });
  }
  /** Le sport de la séance suit ses parties. */
  function suivre(S) { S.sport = S.epreuve || S.parties.find((p) => p.sport !== TRANSITION)?.sport || S.sport; return S; }

  /* ---------- Plusieurs sports ---------- */
  const POUR_SEUL = ["prevu", "efforts"];
  const ecrit = (v) => String(v ?? "").trim() !== "";
  /** Ce que la séance oublie en s'ouvrant à plusieurs sports : « total » (les parties le remplacent), « detail » (cotations, valeur), ou rien. */
  function oublie(S) {
    if (EPREUVES[S.sport]) return MESURES.some((k) => ecrit(S[k])) || S.prevu || S.efforts?.length ? "total" : "";
    const c = S.climbing || {}, grimpe = forme(S.sport) === "climbing" && (Object.values(S.cotes || {}).some((n) => Number(n) > 0) || [c.attempts, c.successes, c.best].some(ecrit));
    return grimpe || ecrit(S.value) ? "detail" : "";
  }
  /** La séance devient sa première partie ; une épreuve dont on connaît les sports ouvre les siens. */
  function ouvrirParties(S) {
    const epreuve = St().MULTISPORT.includes(S.sport);
    if (S.parties || (epreuve && !EPREUVES[S.sport])) return S;
    if (epreuve) Object.assign(S, { epreuve: S.sport, parties: EPREUVES[S.sport].map((x) => partieVide(x)) });
    else {
      Object.assign(S, { epreuve: "", parties: [{ sport: S.sport, ...Object.fromEntries(MESURES.map((k) => [k, S[k] ?? ""])), ...(S.prevu ? { plan: S.prevu } : {}), efforts: S.efforts || [] }] });
      S.exercises.forEach((e) => { e.partie = 0; });
    }
    for (const k of [...MESURES, ...POUR_SEUL]) S[k] = MESURES.includes(k) ? "" : k === "efforts" ? [] : null;
    return S;
  }
  function ajouterSport(S, sport) {
    ouvrirParties(S);
    if (!S.parties || S.parties.length >= St().MAX.parts) return S;
    S.parties.push(partieVide(sport));
    return suivre(S);
  }
  /** Retire une partie et ses exercices. Seule, celle qui reste redevient une séance ordinaire. */
  function retirerPartie(S, k) {
    S.parties = S.parties.filter((_, i) => i !== k);
    S.exercises = S.exercises.filter((e) => (e.partie || 0) !== k).map((e) => ({ ...e, partie: (e.partie || 0) > k ? e.partie - 1 : e.partie || 0 }));
    const vraies = S.parties.filter((p) => p.sport !== TRANSITION);
    if (vraies.length > 1 || (S.epreuve && vraies.length)) return suivre(S);
    const seule = vraies[0] || null;
    S.exercises = seule ? S.exercises.filter((e) => S.parties[e.partie] === seule).map(({ partie: _, ...e }) => e) : [];
    if (seule) Object.assign(S, { sport: seule.sport, ...Object.fromEntries(MESURES.map((m) => [m, seule[m] ?? ""])), prevu: seule.plan || null, efforts: seule.efforts || [] });
    S.parties = null; S.epreuve = "";
    return S;
  }
  function monter(S, k) {
    if (!(k > 0) || !S.parties?.[k]) return S;
    const p = S.parties;
    [p[k - 1], p[k]] = [p[k], p[k - 1]];
    S.exercises.forEach((e) => { e.partie = e.partie === k ? k - 1 : e.partie === k - 1 ? k : e.partie; });
    return suivre(S);
  }

  /* ---------- Remplacer un exercice ---------- */
  /** Les séries déjà faites restent à l'ancien exercice, les autres passent au nouveau. La cible garde ses répétitions, pas ses kilos. */
  function remplacer(exercises, i, { name, ex = "", kind = "weighted" }) {
    const e = exercises[i], faites = e.sets.filter((s) => remplie(e, s)), autres = e.sets.filter((s) => !remplie(e, s)), memeCompte = (e.kind === "hold") === (kind === "hold");
    const cible = (s) => { if (!s.prevu || !memeCompte) return {}; const { kg: _, ...prevu } = s.prevu; return { prevu }; };
    const { ex: _, variant: __, faite: ___, remplace: avant, ...reste } = e, planifie = Boolean(avant) || e.sets.some((s) => s.prevu);
    const nouveau = { ...reste, name, variant: "", kind, ...(ex ? { ex } : {}), ...(planifie ? { remplace: avant || e.name } : {}), ouvert: true, sets: (autres.length ? autres : [{}]).map((s) => ({ ...SERIE, ...cible(s) })) };
    const suite = exercises.map((x) => ({ ...x, ouvert: false }));
    suite.splice(i, 1, ...(faites.length ? [{ ...e, ouvert: false, sets: faites }] : []), nouveau);
    return suite;
  }
  const aDesCibles = (e) => e.sets.some((s) => s.prevu);

  /* ---------- Enregistrer ---------- */
  const fait = (p) => ({ min: minutes(p), km: forme(p.sport) === "distance" ? num(p.distance) : null, m: forme(p.sport) === "swim" ? num(p.meters) : null });
  const enBlocs = (efforts) => (efforts || []).map(({ faite, ...b }) => ({ ...b, sets: b.sets.map((x) => ({ plan: x.plan, ...(faite ? { done: x.plan } : {}) })) }));
  const enParties = (S) => (S.parties || []).map((p) => ({ sport: p.sport, plan: p.plan, done: fait(p), efforts: enBlocs(p.efforts) }));
  /** Le journal les écrit dans l'ordre des parties, pour que chacun retrouve la sienne. */
  const enOrdre = (exercises) => [...exercises].sort((a, b) => (a.partie || 0) - (b.partie || 0));
  /** cochees : une série non cochée que la personne retire reste prévue, pas faite. */
  const exercicesDits = (S, cochees) => S.exercises.map((e) => (cochees ? { ...e, sets: e.sets.map((s) => (s.faite ? s : { ...SERIE, ...(s.prevu ? { prevu: s.prevu } : {}) })) } : e));
  const structure = (S, { cochees = false } = {}) => St().deSaisie({ sport: S.sport, exercices: exercicesDits(S, cochees), parties: S.parties ? enParties(S) : null, plan: S.prevu, efforts: enBlocs(S.efforts), origine: S.origine || "" });
  /** Ce que la séance ouverte devient en modèle : ce qui était prévu, sinon ce qui a été fait. */
  function enModele(S) {
    const cible = (e, s) => s.prevu || Object.fromEntries(Object.entries(e.kind === "hold" ? { s: num(s.seconds), kg: num(s.weight) } : { reps: num(s.reps), kg: num(s.weight) }).filter(([, v]) => v > 0));
    const exercices = S.exercises.filter((e) => String(e.name || "").trim()).map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, prevu: cible(e, s) })) }));
    return St().enModele(St().deSaisie({ sport: S.sport, exercices, parties: S.parties ? enParties(S) : null, plan: S.prevu || fait(S), efforts: enBlocs(S.efforts) }));
  }
  /** La ligne du journal d'une séance combinée, et ce qui l'empêche d'être enregistrée. */
  function combinee(S, { maxKm = 1000, maxKmh = 120 } = {}) {
    const erreurs = [], parts = enParties(S);
    S.parties.forEach((p, k) => {
      const champ = (m) => `parties.${k}.${m}`, f = parts[k].done;
      for (const m of MESURES) if (String(p[m] ?? "").trim() && !(Number(num(p[m]) ?? NaN) >= 0)) erreurs.push([texte("saisie.erreurs.nombre"), champ(m)]);
      if (!f.min && p.sport !== TRANSITION) erreurs.push([t("dureeSport"), champ("durM")]);
      else if (f.min > 1440) erreurs.push([texte("saisie.erreurs.jour"), champ("durH")]);
      for (const x of (f.m > 0 && root.TitanTraining?.measureIssues?.({ meters: f.m })) || []) erreurs.push([x.message, champ("meters")]);
      if (f.km > maxKm) erreurs.push([texte("saisie.erreurs.distanceMax", { n: F().number(maxKm) }), champ("distance")]);
      else if (f.km && f.min && f.km / (f.min / 60) > (root.TitanTraining?.maxKmhOf?.(p.sport) ?? maxKmh)) erreurs.push([texte("saisie.erreurs.vitesse"), champ("distance")]);
    });
    const c = St().composer(parts, S.epreuve || "");
    if (c.minutes > 1440 && !erreurs.length) erreurs.push([texte("saisie.erreurs.jour"), "parties.0.durH"]);
    // Une séance en minutes d'un sport de distance ne prétend pas à une distance : ses parties la disent.
    if (c.unit === "min" && forme(c.sport) === "distance") c.extras.distance_unknown = true;
    return { ...c, erreurs, parts };
  }

  /* ---------- Les mots ---------- */
  const horloge = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const direMesures = (v) => N().direMesures(v);
  /** « 8 à 60 kg », « 45 s » : une cible ou une série faite. */
  const direSerie = (v) => N().direSerie(v);
  /** « 3 × 8 à 60 kg, 1 × 6 à 70 kg, repos 1:30 ». */
  const direBloc = (b) => (estEffort(b) ? N().direEffort(b) : St().groupes(b).map((g) => `${g.n} × ${direSerie(g.plan)}`).join(", "));
  const direRepos = (b) => (b.rest > 0 ? t("reposDe", { v: horloge(b.rest) }) : "");

  /* ---------- L'écran ---------- */
  /** « Prévu : 8 km, 45 min » recopie la cible d'un toucher ; dès qu'une mesure est écrite, elle ne fait plus que la rappeler. */
  const puceprevu = (plan, k, S) => { const v = direMesures(plan), ecrite = ["durH", "durM", "durS", "distance", "meters"].some((c) => S[c]); return !v ? "" : ecrite ? `<p class="t-secondaire" data-rappel="${k ?? ""}" tabindex="-1">${ecrire(t("ditPrevu", { v }))}</p>` : `<div class="puces"><button type="button" class="puce ajout" data-act="comme-prevu"${k === null ? "" : ` data-i="${k}"`}>${UI.icone("copy")}<span>${ecrire(t("ditPrevu", { v }))}</span></button></div>`; };
  const efforts = (liste, chemin) => (liste?.length ? `<div class="efforts">${liste.map((b, j) => UI.interrupteur({ libelle: N().direEffort(b), detail: [t("commePrevu"), direRepos(b).toLocaleLowerCase("fr")].filter(Boolean).join(", "), coche: Boolean(b.faite), attrs: { "data-k": `${chemin}${j}.faite` } })).join("")}</div>` : "");
  function partie(p, k, m) {
    const f = forme(p.sport), id = `partie-${k}`, gris = p.plan ? enChamps(p.plan) : {}, transition = p.sport === TRANSITION;
    const champ = (cle, unite, clavier) => UI.champ({ id: `m-${id}-${cle}`, libelle: texte("saisie.distance"), valeur: virgule(p[cle]), gris: gris[cle] || "0", unite, clavier, attrs: { "data-k": `parties.${k}.${cle}`, enterkeyhint: "next" } });
    const temps = V().duree({ S: p, reference: gris }, { secondes: transition, prefixe: `parties.${k}.`, toujours: transition });
    return `<section class="partie" data-partie="${k}" aria-labelledby="${id}"><header>${transition ? `<span class="sp">${UI.icone("timer")}</span>` : UI.sport({ icone: S_().iconOf(p.sport), famille: S_().familyOf(p.sport) })}<h2 class="t-section" id="${id}" tabindex="-1">${ecrire(nom(p.sport))}</h2>
      ${k ? UI.boutonIcone({ icone: "up", nom: t("monter", { nom: nom(p.sport) }), attrs: { "data-act": "monter-partie", "data-i": k } }) : ""}${UI.boutonIcone({ icone: "trash", nom: t("retirerSport", { sport: nom(p.sport) }), attrs: { "data-act": "retirer-partie", "data-i": k } })}</header>
      ${f === "strength" || f === "bodyweight" ? V().exercices(m, f === "bodyweight", k) : ""}
      <div class="mesures">${f === "distance" ? champ("distance", "km") : f === "swim" ? champ("meters", "m", "numeric") : ""}${temps}</div>${puceprevu(p.plan, k, p)}${efforts(p.efforts, `parties.${k}.efforts.`)}</section>`;
  }
  const direTotal = (S) => { const v = direMesures(St().total(enParties(S))); return v ? ecrire(t("total", { v })) : ""; };
  const ajouts = (S) => `<div class="duo">${UI.bouton({ libelle: texte("commun.sport"), genre: "second", icone: "plus", attrs: { "data-act": "ajouter-sport", "aria-haspopup": "dialog", "aria-label": t("ajouterSport") } })}${S.parties?.length && S.parties[S.parties.length - 1].sport !== TRANSITION ? UI.bouton({ libelle: t("transition"), genre: "second", icone: "plus", attrs: { "data-act": "ajouter-transition", "aria-label": t("ajouterTransition") } }) : ""}</div>`;
  const parties = (m) => `<div class="parties">${m.S.parties.map((p, k) => partie(p, k, m)).join("")}</div>${ajouts(m.S)}<p class="t-ligne" data-total-parties aria-live="polite">${direTotal(m.S)}</p>`;
  /** Sous les mesures d'une séance d'un seul sport : ce qui était prévu, et les parties d'une épreuve sur demande. */
  function suite(m) {
    const S = m.S;
    if (S.parties) return "";
    return `${puceprevu(S.prevu, null, S)}${efforts(S.efforts, "efforts.")}${m.structure && EPREUVES[S.sport] ? UI.bouton({ libelle: t("detailler"), genre: "second", attrs: { "data-act": "detailler" } }) : ""}`;
  }

  const api = { TRANSITION, EPREUVES, depuis, oublie, enOrdre, ouvrirParties, ajouterSport, retirerPartie, monter, remplacer, aDesCibles, structure, enModele, combinee, minutes, enDuree, enChamps, enParties, direMesures, direSerie, direBloc, direRepos, direTotal, parties, suite, nom, esc };
  root.TitanSaisieStructure = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
